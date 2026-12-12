"""Serve a dedicated local login test. No credentials are read by this script."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
import webbrowser
root = Path(__file__).resolve().parent / "build"
if not (root / "index.html").is_file():
    raise SystemExit("Extract the complete preview archive before starting.")
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
server = ThreadingHTTPServer(("127.0.0.1", 4179), partial(Handler, directory=str(root)))
print("Local login test: http://127.0.0.1:4179/settings/")
webbrowser.open("http://127.0.0.1:4179/settings/")
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
