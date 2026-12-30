"""Quiet preview with enough capacity for the image-rich site.

    python scripts/preview_site.py              http://127.0.0.1:8010/, this computer only
    python scripts/preview_site.py 5173 ::      every address of this computer, like python -m http.server
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import contextlib
import re
import shutil
import socket
import sys

class PreviewHandler(SimpleHTTPRequestHandler):
    # Keeps the connection open between requests; every answer below states its length.
    protocol_version = 'HTTP/1.1'

    def send_head(self):
        # Video scrubbing needs byte ranges, including on the local preview.
        # SimpleHTTPRequestHandler otherwise advertises a non-seekable stream.
        self._range_remaining = None
        requested = self.headers.get('Range')
        path = Path(self.translate_path(self.path))
        if requested and path.is_file():
            match = re.fullmatch(r'bytes=(\d*)-(\d*)', requested.strip())
            size = path.stat().st_size
            if match and (match[1] or match[2]):
                start = int(match[1]) if match[1] else max(0, size - int(match[2]))
                end = min(size - 1, int(match[2])) if match[1] and match[2] else size - 1
                if start >= size or start > end:
                    self.send_response(416)
                    self.send_header('Content-Range', f'bytes */{size}')
                    self.send_header('Content-Length', '0')
                    self.end_headers()
                    return None
                source = path.open('rb')
                source.seek(start)
                self._range_remaining = end - start + 1
                self.send_response(206)
                self.send_header('Content-Type', self.guess_type(str(path)))
                self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
                self.send_header('Content-Length', str(self._range_remaining))
                self.end_headers()
                return source
        return super().send_head()

    def copyfile(self, source, outputfile):
        remaining = self._range_remaining
        if remaining is None:
            return shutil.copyfileobj(source, outputfile)
        while remaining:
            chunk = source.read(min(65536, remaining))
            if not chunk:
                break
            outputfile.write(chunk)
            remaining -= len(chunk)

    def log_message(self, *args):
        pass

    def end_headers(self):
        # The preview should always show the current workspace assets.
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

class PreviewServer(ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True

    def server_bind(self):
        # "localhost" can mean ::1 or 127.0.0.1; an IPv6 socket answers to both.
        if self.address_family == socket.AF_INET6:
            with contextlib.suppress(OSError):
                self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        super().server_bind()

if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    handler = partial(PreviewHandler, directory=str(root))
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8010
    address = sys.argv[2] if len(sys.argv) > 2 else '127.0.0.1'
    if ':' in address:
        PreviewServer.address_family = socket.AF_INET6
    with PreviewServer((address, port), handler) as server:
        server.serve_forever()
