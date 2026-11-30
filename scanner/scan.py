#!/usr/bin/env python3
"""Source-only single-file scan worker. Not an HTTP service or a deployed scanner."""
import hashlib
import hmac
import json
import math
import os
import re
import resource
import selectors
import signal
import subprocess
import sys
import tempfile
import time
from fractions import Fraction
from pathlib import Path

VERSION = "pharmosia-scanner-v1"
LIMIT = 8 * 1024 * 1024
LOG_LIMIT = 128 * 1024
SCRATCH_FILE_LIMIT = 64 * 1024 * 1024
CLAM = "/usr/bin/clamscan"
PROBE = "/usr/bin/ffprobe"
DECODE = "/usr/bin/ffmpeg"

class Rejected(Exception):
    pass

def child_limits(scratch_file_limit=SCRATCH_FILE_LIMIT):
    # Supplement, not replace, external container/cgroup isolation.
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    resource.setrlimit(resource.RLIMIT_FSIZE, (scratch_file_limit, scratch_file_limit))
    resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))

def run_tool(argv, timeout, workdir, *, scratch_file_limit=SCRATCH_FILE_LIMIT):
    if argv[0] not in (CLAM, PROBE, DECODE):
        raise Rejected("tool_not_allowed")
    # The scanner needs scratch files up to its configured scan size. Limit
    # diagnostic output independently, using pipes rather than scratch files.
    proc = subprocess.Popen(
        argv, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        cwd=workdir, env={"PATH": "/usr/bin:/bin", "LC_ALL": "C", "HOME": workdir, "TMPDIR": workdir},
        start_new_session=True, preexec_fn=lambda: child_limits(scratch_file_limit),
    )
    deadline = time.monotonic() + timeout
    output = [bytearray(), bytearray()]
    try:
        with selectors.DefaultSelector() as sel:
            sel.register(proc.stdout, selectors.EVENT_READ, 0)
            sel.register(proc.stderr, selectors.EVENT_READ, 1)
            while sel.get_map():
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise Rejected("tool_timeout")
                for key, _ in sel.select(remaining):
                    chunk = os.read(key.fileobj.fileno(), 8192)
                    if not chunk:
                        sel.unregister(key.fileobj)
                        continue
                    target = output[key.data]
                    if len(target) + len(chunk) >= LOG_LIMIT:
                        raise Rejected("tool_output_limit")
                    target.extend(chunk)
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise Rejected("tool_timeout")
        try:
            code = proc.wait(timeout=remaining)
        except subprocess.TimeoutExpired as exc:
            raise Rejected("tool_timeout") from exc
        return subprocess.CompletedProcess(argv, code, bytes(output[0]), bytes(output[1]))
    finally:
        # Even if the direct child has exited, terminate remaining children in
        # its process group. External sandbox supervision is still mandatory.
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        proc.wait()
        proc.stdout.close()
        proc.stderr.close()

def exact_profile(data):
    try:
        p = json.loads(data)
        fmt = p["format"]
        duration = float(fmt["duration"])
        if not math.isfinite(duration) or not 0 < duration <= 900:
            return False
        if "mp4" not in fmt["format_name"].split(","):
            return False
        streams = p["streams"]
        if not isinstance(streams, list) or len(streams) != 2:
            return False
        v, a = [s for s in streams if s["codec_type"] == "video"], [s for s in streams if s["codec_type"] == "audio"]
        if len(v) != 1 or len(a) != 1:
            return False
        v, a = v[0], a[0]
        fps = Fraction(v["avg_frame_rate"])
        return (
            v["codec_name"] == "h264" and v["pix_fmt"] == "yuv420p"
            and v["disposition"]["attached_pic"] == 0
            and 1 <= int(v["width"]) <= 1920 and 1 <= int(v["height"]) <= 1080
            and 0 < fps <= 60 and a["codec_name"] == "aac"
            and 1 <= int(a["channels"]) <= 2 and 22050 <= int(a["sample_rate"]) <= 48000
        )
    except (ValueError, KeyError, TypeError, ZeroDivisionError, OverflowError, AttributeError):
        return False

def scan_bytes(data, expected, run=run_tool):
    """No clean verdict on malformed input, missing tools, scan warnings or incomplete decode."""
    if not isinstance(data, bytes) or not 32 <= len(data) <= LIMIT or not isinstance(expected, str) or not re.fullmatch(r"[a-f0-9]{64}", expected):
        raise Rejected("invalid_input")
    digest = hashlib.sha256(data).hexdigest()
    if not hmac.compare_digest(digest, expected):
        raise Rejected("hash_mismatch")
    with tempfile.TemporaryDirectory(prefix="pharmosia-scan-") as workdir:
        path = str(Path(workdir) / "input.mp4")
        with open(path, "xb") as f:
            f.write(data)
        # Disable the scanner's internal time-skip behavior; enforce wall-clock timeout externally.
        av = run([CLAM, "--no-summary", "--fail-if-cvd-older-than=2", "--alert-exceeds-max=yes",
                  "--alert-encrypted=yes", "--max-filesize=8M", "--max-scansize=64M",
                  "--max-files=1000", "--max-recursion=8", "--max-scantime=0", path], 12, workdir)
        if av.returncode != 0 or av.stderr.strip() or av.stdout.strip() != (path + ": OK").encode():
            raise Rejected("antivirus_not_verified")
        input_flags = ["-protocol_whitelist", "file", "-f", "mov", "-enable_drefs", "0", "-use_absolute_path", "0"]
        probe = run([PROBE, "-v", "error", *input_flags, "-show_entries",
                     "format=duration,format_name:stream=codec_type,codec_name,width,height,pix_fmt,channels,sample_rate,avg_frame_rate:stream_disposition=attached_pic",
                     "-of", "json", path], 4, workdir)
        if probe.returncode != 0 or probe.stderr.strip() or not exact_profile(probe.stdout):
            raise Rejected("codec_not_verified")
        decoded = run([DECODE, "-v", "error", "-nostdin", "-xerror", "-err_detect", "explode",
                       "-threads", "1", "-filter_threads", "1", "-filter_complex_threads", "1",
                       *input_flags, "-i", path, "-map", "0:v:0", "-map", "0:a:0", "-f", "null", "-"], 10, workdir)
        if decoded.returncode != 0 or decoded.stderr.strip() or decoded.stdout.strip():
            raise Rejected("decode_not_verified")
        if hashlib.sha256(Path(path).read_bytes()).hexdigest() != digest:
            raise Rejected("input_changed")
    return {"sha256": digest, "scanner_version": VERSION, "malware_clean": True,
            "codec_profile": "h264-aac", "container_valid": True}

def main():
    # This program must execute in a dedicated non-root, network-disabled sandbox with
    # read-only binaries/signature DB, no credentials, and bounded CPU/memory/tmpfs.
    try:
        if os.geteuid() == 0 or len(sys.argv) != 2:
            raise Rejected("runtime_not_allowed")
        data = sys.stdin.buffer.read(LIMIT + 1)
        result = scan_bytes(data, sys.argv[1])
        print(json.dumps(result, separators=(",", ":")))
        return 0
    except (Rejected, OSError, subprocess.SubprocessError):
        # Do not expose paths, media metadata, scanner output or untrusted strings.
        print('{"error":"scan_not_verified"}')
        return 1

if __name__ == "__main__":
    sys.exit(main())
