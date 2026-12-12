"""Serve a dedicated local login test. No credentials are read by this script."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
import webbrowser

root = Path(__file__).resolve().parent / "build"
if not (root / "index.html").is_file():
    raise SystemExit("Extract the complete preview archive before starting.")

class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        original = Path(super().translate_path(path))
        # adapter-static may emit settings.html rather than settings/index.html.
        # Resolve only an existing HTML file for an extensionless route.
        if not original.exists() and not original.suffix:
            candidate = original.with_suffix(".html")
            if candidate.is_file():
                return str(candidate)
        return str(original)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 4179), partial(Handler, directory=str(root)))
    print("Local login test: http://127.0.0.1:4179/", flush=True)
    webbrowser.open("http://127.0.0.1:4179/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
