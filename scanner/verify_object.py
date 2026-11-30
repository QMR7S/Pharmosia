#!/usr/bin/env python3
"""Source-only bounded streaming SHA-256 verifier. Not a malware/codec verdict."""
import hashlib
import hmac
import json
import re
import sys

MIN_BYTES = 8 * 1024 * 1024 + 1
MAX_BYTES = 512 * 1024 * 1024
CHUNK_BYTES = 1024 * 1024

def verify(stream, expected_bytes, expected_digest):
    if type(expected_bytes) is not int or not MIN_BYTES <= expected_bytes <= MAX_BYTES:
        return None
    if not isinstance(expected_digest, str) or not re.fullmatch(r"[a-f0-9]{64}", expected_digest):
        return None
    digest = hashlib.sha256()
    remaining = expected_bytes
    while remaining:
        block = stream.read(min(CHUNK_BYTES, remaining))
        if not isinstance(block, bytes) or not block or len(block) > remaining:
            return None
        digest.update(block)
        remaining -= len(block)
    if stream.read(1) != b"":
        return None
    actual = digest.hexdigest()
    if not hmac.compare_digest(actual, expected_digest):
        return None
    return {"bytes": expected_bytes, "sha256": actual, "integrity_verified": True}

def main():
    try:
        if len(sys.argv) != 3 or not re.fullmatch(r"[0-9]{1,9}", sys.argv[1]):
            raise ValueError()
        result = verify(sys.stdin.buffer, int(sys.argv[1]), sys.argv[2])
        if result is None:
            raise ValueError()
        print(json.dumps(result, separators=(",", ":")))
        return 0
    except (ValueError, OSError):
        print('{"error":"integrity_not_verified"}')
        return 1

if __name__ == "__main__":
    sys.exit(main())
