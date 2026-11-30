import hashlib
import json
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch
from integrity_local_service import LocalServer
from test_integrity_local_service import UnixHTTP
from large_scan_local_service import LargeScanHandler
from scan_large import Rejected, VERSION
from verify_object import MIN_BYTES, verify

class LargeScanSocketTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.path = str(Path(self.dir.name)/"scan.sock")
        self.server = LocalServer(self.path, LargeScanHandler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.data = b"x"*MIN_BYTES
        self.digest = hashlib.sha256(self.data).hexdigest()

    def tearDown(self):
        self.server.shutdown()
        self.thread.join(timeout=5)
        self.server.server_close()
        self.dir.cleanup()

    def request(self, data, digest, path="/scan", extra=None, send=True):
        headers={"Host":"large-scanner.internal","Content-Type":"application/octet-stream",
                 "X-Expected-Bytes":str(len(data)),"X-Content-SHA256":digest}
        headers.update(extra or {})
        con=UnixHTTP(self.path)
        try:
            if send:
                con.request("POST",path,body=data,headers=headers)
            else:
                headers["Content-Length"]=str(len(data))
                con.request("POST",path,headers=headers)
            res=con.getresponse()
            return res.status,json.loads(res.read())
        finally:
            con.close()

    def test_exact_framing_with_mock_scanner(self):
        # Actual Unix transport + SHA verification, mocked malware and codec verdict.
        def scan(source,size,digest):
            if not verify(source,size,digest):
                raise Rejected("integrity_mismatch")
            return {"bytes":size,"sha256":digest,"scanner_version":VERSION,
                    "malware_clean":True,"codec_profile":"h264-aac","container_valid":True}
        with patch("large_scan_local_service.scan_stream",side_effect=scan):
            self.assertEqual(self.request(self.data,self.digest)[0],200)
            self.assertEqual(self.request(self.data,"0"*64),(422,{"error":"scan_not_verified"}))

    def test_invalid_framing_denied_before_scan(self):
        with patch("large_scan_local_service.scan_stream") as scanner:
            for extra in ({"Host":"wrong"},{"Content-Encoding":"gzip"},{"Transfer-Encoding":"chunked"},
                          {"Expect":"100-continue"},{"X-Expected-Bytes":"2"},{"Content-Type":"video/mp4"}):
                self.assertEqual(self.request(b"x","a"*64,extra=extra,send=False)[0],400)
            self.assertEqual(self.request(b"x","a"*64,send=False)[0],413)
            self.assertEqual(self.request(b"x","a"*64,path="/verify",send=False)[0],404)
            scanner.assert_not_called()

if __name__=="__main__":
    unittest.main()
