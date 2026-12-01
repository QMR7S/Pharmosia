#!/usr/bin/env python3
"""Local-only HTTP verifier adapter over a pre-protected Unix socket.

No TCP listener, no cloud credentials, no deployment. A trusted gateway must
provide exactly one Content-Length framed request and enforce a hard deadline.
"""
import json
import os
import re
import socketserver
import stat
import sys
import time
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from verify_object import verify, MIN_BYTES, MAX_BYTES, CHUNK_BYTES

class FramedBody:
    def __init__(self, source, connection, size, deadline):
        self.source, self.connection, self.remaining, self.deadline = source, connection, size, deadline

    def read(self, n):
        if not self.remaining:
            return b""
        left = self.deadline - time.monotonic()
        if left <= 0:
            raise TimeoutError("deadline")
        self.connection.settimeout(min(5, left))
        data = self.source.read1(min(n, self.remaining, CHUNK_BYTES))
        self.remaining -= len(data)
        return data

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"
    server_version = "PharmosiaVerifier"
    sys_version = ""

    def setup(self):
        super().setup()
        self.connection.settimeout(5)

    def log_message(self, *_):
        pass

    def address_string(self):
        return "local"

    def reply(self, status, value):
        self.close_connection = True
        payload = json.dumps(value, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(payload)

    def do_POST(self):
        self.close_connection = True
        invalid = {"error":"integrity_not_verified"}
        if self.path != "/verify":
            self.reply(404, invalid)
            return
        def single(name):
            values = self.headers.get_all(name) or []
            return values[0] if len(values) == 1 else None
        length, expected, digest = single("Content-Length"), single("X-Expected-Bytes"), single("X-Content-SHA256")
        if (single("Host") != "integrity.internal" or single("Content-Type") != "application/octet-stream"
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
            result = verify(FramedBody(self.rfile, self.connection, size, time.monotonic()+120), size, digest)
        except (OSError, ValueError):
            result = None
        self.reply(200 if result else 422, result or invalid)

class LocalServer(socketserver.UnixStreamServer):
    # Serial service: one verification request per process at a time.
    request_queue_size = 1

    def handle_error(self, *_):
        pass

def serve(path, handler=Handler):
    if os.geteuid() == 0:
        raise ValueError("non-root required")
    target = Path(path)
    parent = target.parent
    info = parent.stat()
    if not target.is_absolute() or parent.is_symlink() or not stat.S_ISDIR(info.st_mode) or info.st_uid != os.geteuid() or info.st_mode & 0o077:
        raise ValueError("socket parent must be an owner-only directory")
    # Never unlink a pre-existing endpoint, socket or arbitrary file.
    if os.path.lexists(target):
        raise ValueError("endpoint already exists")
    os.umask(0o077)
    with LocalServer(str(target), handler) as server:
        server.serve_forever()

if __name__ == "__main__":
    try:
        if len(sys.argv) != 2:
            raise ValueError()
        serve(sys.argv[1])
    except (ValueError, OSError):
        sys.exit(1)
