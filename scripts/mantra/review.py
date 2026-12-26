"""Serve the local review tool without exposing the repository."""
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

folder = Path(__file__).resolve().parent
files = {
    '/': (folder/'review.html','text/html; charset=utf-8'),
    '/draft': (folder/'draft.json','application/json'),
    '/audio': (folder.parents[1]/'public/assets/audio/great_compassion_mantra_HQ.mp3','audio/mpeg')
}


master = '--master-hua' in sys.argv
if master:
    files['/audio'] = (folder.parents[1]/'public/assets/audio/great_compassion_mantra_Master_Hua.mp3','audio/mpeg')


class Review(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in files:
            self.send_error(404)
            return
        path, mime = files[self.path]
        data = path.read_bytes()
        if master and self.path == '/draft':
            draft = json.loads(data)
            cuts = json.loads((folder.parents[1]/'src/data/GreatCompassionMasterHuaTimings.json').read_text())
            draft.update(recording=files['/audio'][0].name, check=[],
                         starts=[pair[0] for pair in cuts]+[cuts[-1][1]])
            data = json.dumps(draft).encode()
        self.send_response(200)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    port = 8784 if master else 8782
    print(f'Open http://127.0.0.1:{port}/',flush=True)
    ThreadingHTTPServer(('127.0.0.1',port),Review).serve_forever()
