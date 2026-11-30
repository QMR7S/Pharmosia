import hashlib
import io
import json
import subprocess
import unittest
from pathlib import Path
from scan import CLAM, PROBE, DECODE, Rejected
from scan_large import scan_stream, VERSION
from verify_object import MIN_BYTES, MAX_BYTES, CHUNK_BYTES
from test_scan import PROFILE

class BoundedStream(io.BytesIO):
    def read(self, n=-1):
        if not 0 < n <= CHUNK_BYTES:
            raise AssertionError("unbounded read")
        return super().read(n)

class LargeScan(unittest.TestCase):
    def setUp(self):
        self.data = b"x" * MIN_BYTES
        self.digest = hashlib.sha256(self.data).hexdigest()
        self.calls = []
        self.failure = None

    def runner(self, argv, timeout, workdir):
        self.calls.append(argv[0])
        if argv[0] == CLAM:
            if self.failure == "limit":
                return subprocess.CompletedProcess(argv, 1, b"limit reached", b"")
            return subprocess.CompletedProcess(argv, 0, (argv[-1]+": OK\n").encode(), b"warning" if self.failure=="warning" else b"")
        if argv[0] == PROBE:
            p = json.loads(json.dumps(PROFILE))
            if self.failure == "profile":
                p["format"]["duration"] = "901"
            return subprocess.CompletedProcess(argv, 0, json.dumps(p).encode(), b"")
        if self.failure == "changed":
            with open(argv[argv.index("-i")+1], "r+b") as f:
                f.write(b"y")
        return subprocess.CompletedProcess(argv, 1 if self.failure=="decode" else 0, b"", b"")

    def test_exact_stream_and_profile(self):
        v = scan_stream(BoundedStream(self.data), len(self.data), self.digest, self.runner)
        self.assertEqual(self.calls,[CLAM,PROBE,DECODE])
        self.assertEqual(v,{"bytes":len(self.data),"sha256":self.digest,"scanner_version":VERSION,
                           "malware_clean":True,"codec_profile":"h264-aac","container_valid":True})

    def test_reject_size_hash_and_truncation_before_tools(self):
        for data,n,digest in [(self.data,MAX_BYTES+1,self.digest),(self.data,len(self.data),"0"*64),
                              (self.data[:-1],len(self.data),self.digest),(self.data+b"x",len(self.data),self.digest)]:
            with self.assertRaises(Rejected):
                scan_stream(BoundedStream(data),n,digest,self.runner)
        self.assertEqual(self.calls,[])

    def test_reject_skipped_warned_bad_profile_decode_or_changed_bytes(self):
        for failure in ("limit","warning","profile","decode","changed"):
            self.failure=failure
            with self.assertRaises(Rejected):
                scan_stream(BoundedStream(self.data),len(self.data),self.digest,self.runner)

if __name__ == "__main__":
    unittest.main()
