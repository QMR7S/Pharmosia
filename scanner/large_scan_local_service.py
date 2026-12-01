#!/usr/bin/env python3
"""Source-only local scan transport. No TCP, cloud credentials, or public endpoint.
Run in separately supervised non-root networkless sandbox, with bounded tmpfs.
Trusted gateway must frame exactly one body and enforce an external hard deadline.
"""
import os
import re
import sys
import time
from integrity_local_service import Handler, FramedBody, serve
from scan_large import scan_stream, Rejected
from verify_object import MIN_BYTES, MAX_BYTES

class LargeScanHandler(Handler):
    server_version = "PharmosiaLargeScanner"

    def do_POST(self):
        self.close_connection = True
        invalid = {"error": "scan_not_verified"}
        if self.path != "/scan":
            self.reply(404, invalid)
            return
        def single(name):
            values = self.headers.get_all(name) or []
            return values[0] if len(values) == 1 else None
        length, expected, digest = single("Content-Length"), single("X-Expected-Bytes"), single("X-Content-SHA256")
        if (single("Host") != "large-scanner.internal" or single("Content-Type") != "application/octet-stream"
                or any(self.headers.get_all(h) for h in ("Transfer-Encoding", "Content-Encoding", "Expect"))
                or not isinstance(length, str) or not re.fullmatch(r"[1-9][0-9]{0,8}", length)
                or length != expected or not isinstance(digest, str) or not re.fullmatch(r"[a-f0-9]{64}", digest)):
            self.reply(400, invalid)
            return
        size = int(length)
        if not MIN_BYTES <= size <= MAX_BYTES:
            self.reply(413, invalid)
            return
        try:
            result = scan_stream(FramedBody(self.rfile, self.connection, size, time.monotonic()+120), size, digest)
        except (Rejected, OSError, ValueError):
            result = None
        self.reply(200 if result else 422, result or invalid)

if __name__ == "__main__":
    try:
        if os.geteuid() == 0 or len(sys.argv) != 2:
            raise ValueError()
        serve(sys.argv[1], LargeScanHandler)
    except (OSError, ValueError):
        sys.exit(1)
