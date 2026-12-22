"""Quiet local-only preview with enough capacity for the image-rich site."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import shutil

class PreviewHandler(SimpleHTTPRequestHandler):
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

if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    handler = partial(PreviewHandler, directory=str(root))
    with PreviewServer(('127.0.0.1', 8010), handler) as server:
        server.serve_forever()
