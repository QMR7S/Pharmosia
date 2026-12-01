import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path
from scan import CLAM, PROBE, DECODE, LIMIT, VERSION, LOG_LIMIT, SCRATCH_FILE_LIMIT, Rejected, scan_bytes, run_tool

PROFILE = {"format": {"duration": "1.0", "format_name": "mov,mp4,m4a,3gp,3g2,mj2"},
           "streams": [{"codec_type": "video", "codec_name": "h264", "pix_fmt": "yuv420p",
                        "width": 320, "height": 240, "avg_frame_rate": "25/1", "disposition": {"attached_pic": 0}},
                       {"codec_type": "audio", "codec_name": "aac", "channels": 1, "sample_rate": "44100"}]}

class ScanContract(unittest.TestCase):
    def setUp(self):
        self.data = b"synthetic contract fixture" * 4
        self.digest = hashlib.sha256(self.data).hexdigest()
        self.calls = []
        self.failure = None

    def runner(self, argv, timeout, workdir):
        self.calls.append(argv[0])
        if argv[0] == CLAM:
            if self.failure == "av_missing":
                raise OSError("missing executable")
            stdout = (argv[-1] + ": OK\n").encode()
            if self.failure == "av_skipped":
                stdout = b""
            return subprocess.CompletedProcess(argv, 1 if self.failure == "malware" else 0, stdout,
                                               b"warning" if self.failure == "av_warning" else b"")
        if argv[0] == PROBE:
            p = json.loads(json.dumps(PROFILE))
            if self.failure == "codec":
                p["streams"][0]["codec_name"] = "hevc"
            if self.failure == "duration":
                p["format"]["duration"] = "NaN"
            return subprocess.CompletedProcess(argv, 0, json.dumps(p).encode(), b"")
        return subprocess.CompletedProcess(argv, 1 if self.failure == "decode" else 0, b"", b"")

    def test_contract_success(self):
        v = scan_bytes(self.data, self.digest, self.runner)
        self.assertEqual(self.calls, [CLAM, PROBE, DECODE])
        self.assertEqual(v["sha256"], self.digest)
        self.assertEqual(v["scanner_version"], VERSION)
        self.assertTrue(v["malware_clean"])

    def test_hash_and_size_fail_before_tools(self):
        for data, digest in [(self.data, "0"*64), (b"x"*31, self.digest), (b"x"*(LIMIT+1), self.digest)]:
            with self.assertRaises(Rejected):
                scan_bytes(data, digest, self.runner)
        self.assertEqual(self.calls, [])

    def test_failed_or_skipped_scan_never_clean(self):
        for failure in ("av_skipped", "av_warning", "malware", "codec", "duration", "decode"):
            self.failure = failure
            with self.assertRaises(Rejected):
                scan_bytes(self.data, self.digest, self.runner)
        self.failure = "av_missing"
        with self.assertRaises(OSError):
            scan_bytes(self.data, self.digest, self.runner)

    def test_subprocess_capture_and_independent_scratch_limit(self):
        with tempfile.TemporaryDirectory() as d, patch("scan.CLAM", sys.executable):
            r = run_tool([sys.executable, "-c",
                          "import resource,sys; print(resource.getrlimit(resource.RLIMIT_FSIZE)[0]); print('err',file=sys.stderr)"], 5, d)
            self.assertEqual(r.returncode, 0)
            self.assertEqual(int(r.stdout), SCRATCH_FILE_LIMIT)
            self.assertEqual(r.stderr, b"err\n")

    def test_large_scratch_limit_is_explicit_and_small_default_unchanged(self):
        with tempfile.TemporaryDirectory() as d, patch("scan.CLAM", sys.executable):
            r = run_tool([sys.executable, "-c", "import resource; print(resource.getrlimit(resource.RLIMIT_FSIZE)[0])"], 5, d, scratch_file_limit=768*1024*1024)
            self.assertEqual(r.returncode, 0)
            self.assertEqual(int(r.stdout), 768*1024*1024)

    def test_subprocess_output_limit_each_pipe(self):
        with tempfile.TemporaryDirectory() as d, patch("scan.CLAM", sys.executable):
            for fd in (1, 2):
                with self.subTest(fd=fd), self.assertRaisesRegex(Rejected, "tool_output_limit"):
                    run_tool([sys.executable, "-c", f"import os; os.write({fd}, b'x'*{LOG_LIMIT});"], 5, d)

    def test_subprocess_timeout(self):
        with tempfile.TemporaryDirectory() as d, patch("scan.CLAM", sys.executable):
            with self.assertRaisesRegex(Rejected, "tool_timeout"):
                run_tool([sys.executable, "-c", "import time; time.sleep(10)"], 0.2, d)

    @unittest.skipUnless(Path(PROBE).is_file() and Path(DECODE).is_file(), "FFmpeg executables unavailable")
    def test_real_ffmpeg_with_mock_antivirus_only(self):
        # Actual generated media and real decoder; antivirus is explicitly simulated in this test.
        with tempfile.TemporaryDirectory() as d:
            p = str(Path(d) / "sample.mp4")
            subprocess.run([DECODE, "-v", "error", "-nostdin", "-f", "lavfi", "-i", "color=c=black:s=160x120:r=25",
                            "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=44100", "-t", "1",
                            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart",
                            "-threads", "1", "-y", p], check=True, timeout=15, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
            data = Path(p).read_bytes()
        def run(argv, timeout, workdir):
            if argv[0] == CLAM:
                return subprocess.CompletedProcess(argv, 0, (argv[-1] + ": OK\n").encode(), b"")
            return run_tool(argv, timeout, workdir)
        result = scan_bytes(data, hashlib.sha256(data).hexdigest(), run)
        self.assertEqual(result["codec_profile"], "h264-aac")

if __name__ == "__main__":
    unittest.main()
