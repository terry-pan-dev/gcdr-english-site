"""Serve the local review tool without exposing the repository."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

folder = Path(__file__).resolve().parent
files = {
    '/': (folder/'review.html','text/html; charset=utf-8'),
    '/draft': (folder/'draft.json','application/json'),
    '/audio': (folder.parents[1]/'public/assets/audio/great_compassion_mantra_HQ.mp3','audio/mpeg')
}


class Review(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in files:
            self.send_error(404)
            return
        path, mime = files[self.path]
        data = path.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    print('Open http://127.0.0.1:8782/',flush=True)
    ThreadingHTTPServer(('127.0.0.1',8782),Review).serve_forever()
