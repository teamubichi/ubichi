"""Serve ubichi locally with the browser isolation headers required by Wine.
Usage: python3 gex/serve.py [--port 5173]
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        if Path(urlsplit(self.path).path).suffix in {'.html', '.js', '.mjs', '.css', '.json'} or urlsplit(self.path).path.endswith('/'):
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()
    def log_message(self, *_args):
        pass
class Server(ThreadingHTTPServer):
    daemon_threads = True
    def handle_error(self, _request, _address):
        pass
if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=5173)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    print(f'ubichi: http://localhost:{args.port}', flush=True)
    Server(('127.0.0.1', args.port), partial(Handler, directory=str(root))).serve_forever()
