#!/usr/bin/env python3
"""Offline large-file candidate. Requires an external non-root, networkless sandbox."""
import hashlib
import hmac
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from scan import CLAM, PROBE, DECODE, Rejected, exact_profile, run_tool
from verify_object import MIN_BYTES, MAX_BYTES, CHUNK_BYTES, verify

VERSION = "pharmosia-large-scanner-v1"
LARGE_SCRATCH_FILE_LIMIT = 768 * 1024 * 1024

def run_large_tool(argv, timeout, workdir):
    return run_tool(argv, timeout, workdir, scratch_file_limit=LARGE_SCRATCH_FILE_LIMIT)

def scan_stream(stream, expected_bytes, expected_digest, run=run_large_tool):
    if type(expected_bytes) is not int or not MIN_BYTES <= expected_bytes <= MAX_BYTES or not isinstance(expected_digest, str) or not re.fullmatch(r"[a-f0-9]{64}", expected_digest):
        raise Rejected("invalid_input")
    with tempfile.TemporaryDirectory(prefix="pharmosia-large-") as workdir:
        path = str(Path(workdir) / "input.mp4")
        digest = hashlib.sha256()
        remaining = expected_bytes
        with open(path, "xb") as target:
            while remaining:
                block = stream.read(min(CHUNK_BYTES, remaining))
                if not isinstance(block, bytes) or not block or len(block) > remaining:
                    raise Rejected("length_mismatch")
                target.write(block)
                digest.update(block)
                remaining -= len(block)
            if stream.read(1) != b"" or not hmac.compare_digest(digest.hexdigest(), expected_digest):
                raise Rejected("integrity_mismatch")
        av = run([CLAM, "--no-summary", "--fail-if-cvd-older-than=2",
                  "--alert-exceeds-max=yes", "--alert-encrypted=yes", "--max-filesize=512M",
                  "--max-scansize=768M", "--max-files=1000", "--max-recursion=8",
                  "--max-scantime=0", path], 120, workdir)
        if av.returncode != 0 or av.stderr.strip() or av.stdout.strip() != (path + ": OK").encode():
            raise Rejected("antivirus_not_verified")
        input_flags = ["-protocol_whitelist", "file", "-f", "mov", "-enable_drefs", "0", "-use_absolute_path", "0"]
        probe = run([PROBE, "-v", "error", *input_flags, "-show_entries",
                     "format=duration,format_name:stream=codec_type,codec_name,width,height,pix_fmt,channels,sample_rate,avg_frame_rate:stream_disposition=attached_pic",
                     "-of", "json", path], 15, workdir)
        if probe.returncode != 0 or probe.stderr.strip() or not exact_profile(probe.stdout):
            raise Rejected("codec_not_verified")
        decoded = run([DECODE, "-v", "error", "-nostdin", "-xerror", "-err_detect", "explode",
                       "-threads", "1", "-filter_threads", "1", "-filter_complex_threads", "1",
                       *input_flags, "-i", path, "-map", "0:v:0", "-map", "0:a:0", "-f", "null", "-"], 600, workdir)
        if decoded.returncode != 0 or decoded.stderr.strip() or decoded.stdout.strip():
            raise Rejected("decode_not_verified")
        with open(path, "rb") as source:
            if verify(source, expected_bytes, expected_digest) is None:
                raise Rejected("input_changed")
    return {"bytes": expected_bytes, "sha256": expected_digest, "scanner_version": VERSION,
            "malware_clean": True, "codec_profile": "h264-aac", "container_valid": True}

def main():
    try:
        if os.geteuid() == 0 or len(sys.argv) != 3 or not re.fullmatch(r"[0-9]{1,9}", sys.argv[1]):
            raise Rejected("runtime_not_allowed")
        print(json.dumps(scan_stream(sys.stdin.buffer, int(sys.argv[1]), sys.argv[2]), separators=(",", ":")))
        return 0
    except (Rejected, OSError, ValueError):
        print('{"error":"scan_not_verified"}')
        return 1

if __name__ == "__main__":
    sys.exit(main())
