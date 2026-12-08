"""Tiny static server with HTTP Range support for local video playback.

Run:  python serve.py 8000
Then open: http://127.0.0.1:8000/index.html

Python's built-in http.server ignores Range headers, which prevents browsers
from seeking large MP4 files to the exact PowerPoint trim boundaries.
"""
import os
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))


class RangeHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            return super().send_head()
        if not os.path.isfile(path):
            return super().send_head()

        file_size = os.path.getsize(path)
        range_header = self.headers.get("Range")
        match = re.match(r"bytes=(\d*)-(\d*)", range_header or "")

        if not match:
            return super().send_head()

        start_raw, end_raw = match.groups()
        if start_raw:
            start = int(start_raw)
            end = int(end_raw) if end_raw else file_size - 1
        else:
            # suffix range: last N bytes
            length = int(end_raw)
            start = max(0, file_size - length)
            end = file_size - 1

        end = min(end, file_size - 1)
        if start > end or start >= file_size:
            self.send_response(416)
            self.send_header("Content-Range", "bytes */%d" % file_size)
            self.end_headers()
            return None

        f = open(path, "rb")
        f.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, file_size))
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.end_headers()
        return _BoundedReader(f, end - start + 1)

    def end_headers(self):
        if "Accept-Ranges" not in self._headers_buffer_text():
            self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def _headers_buffer_text(self):
        return b"".join(getattr(self, "_headers_buffer", [])).decode("latin-1", "ignore")


class _BoundedReader:
    def __init__(self, file_obj, remaining):
        self.file = file_obj
        self.remaining = remaining

    def read(self, size=-1):
        if self.remaining <= 0:
            return b""
        if size < 0 or size > self.remaining:
            size = self.remaining
        data = self.file.read(size)
        self.remaining -= len(data)
        return data

    def close(self):
        self.file.close()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    host = sys.argv[2] if len(sys.argv) > 2 else "127.0.0.1"
    print("Serving %s" % ROOT)
    print("  Local:  http://127.0.0.1:%d/index.html" % port)
    if host == "0.0.0.0":
        print("  Network: use http://<your-LAN-IP>:%d/index.html from other devices" % port)
    ThreadingHTTPServer((host, port), RangeHandler).serve_forever()
