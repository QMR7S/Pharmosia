import hashlib
import http.client
import json
import socket
import tempfile
import threading
import unittest
from pathlib import Path
from integrity_local_service import LocalServer, Handler
from verify_object import MIN_BYTES

class UnixHTTP(http.client.HTTPConnection):
    def __init__(self, path):
        super().__init__("integrity.internal", timeout=10)
        self.path = path
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(self.timeout)
        self.sock.connect(self.path)

class LocalVerifierTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.path = str(Path(self.dir.name)/"verify.sock")
        self.server = LocalServer(self.path, Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.data = b"x"*MIN_BYTES
        self.digest = hashlib.sha256(self.data).hexdigest()

    def tearDown(self):
        self.server.shutdown()
        self.thread.join(timeout=5)
        self.server.server_close()
        self.dir.cleanup()

    def request(self, data, digest, path="/verify", extra=None, send_body=True):
        headers={"Content-Type":"application/octet-stream","X-Expected-Bytes":str(len(data)),
                 "X-Content-SHA256":digest}
        headers.update(extra or {})
        con=UnixHTTP(self.path)
        try:
            if send_body:
                con.request("POST",path,body=data,headers=headers)
            else:
                # Invalid requests are denied from headers alone. Do not race a body
                # write against the server closing its connection after rejection.
                headers["Content-Length"]=str(len(data))
                con.request("POST",path,headers=headers)
            res=con.getresponse()
            return res.status,json.loads(res.read())
        finally:
            con.close()

    def test_exact_stream_verified_and_wrong_hash_rejected(self):
        status,body=self.request(self.data,self.digest)
        self.assertEqual(status,200)
        self.assertEqual(body,{"bytes":len(self.data),"sha256":self.digest,"integrity_verified":True})
        status,body=self.request(self.data,"0"*64)
        self.assertEqual(status,422)
        self.assertEqual(body,{"error":"integrity_not_verified"})

    def test_invalid_framing_and_path_denied(self):
        for extra in ({"X-Expected-Bytes":"2"},{"Content-Encoding":"gzip"},{"Transfer-Encoding":"chunked"},
                      {"Content-Type":"video/mp4"},{"Host":"not-internal"},{"Expect":"100-continue"}):
            with self.subTest(extra=extra):
                self.assertEqual(self.request(b"x","a"*64,extra=extra,send_body=False)[0],400)
        self.assertEqual(self.request(b"x","a"*64,send_body=False)[0],413)
        self.assertEqual(self.request(b"x","a"*64,path="/other",send_body=False)[0],404)
        con=UnixHTTP(self.path)
        try:
            con.putrequest("POST","/verify")
            for k,v in [("Content-Type","application/octet-stream"),("Content-Length","1"),
                        ("Content-Length","2"),("X-Expected-Bytes","1"),("X-Content-SHA256","a"*64)]:
                con.putheader(k,v)
            con.endheaders()
            self.assertEqual(con.getresponse().status,400)
        finally:
            con.close()

if __name__=="__main__":
    unittest.main()
