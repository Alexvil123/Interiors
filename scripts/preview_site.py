"""Quiet local-only preview with enough capacity for the image-rich site."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

class PreviewHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        # The preview should always show the current workspace assets.
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

class PreviewServer(ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True

if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    handler = partial(PreviewHandler, directory=str(root))
    with PreviewServer(('127.0.0.1', 8010), handler) as server:
        server.serve_forever()
