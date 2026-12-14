"""Local preview without caching, so rapid same-second edits stay visible."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

class PreviewHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        # HTTP Last-Modified has whole-second precision; rapid agent edits do not.
        for name in ("If-Modified-Since", "If-None-Match"):
            if name in self.headers:
                del self.headers[name]
        return super().send_head()

    def log_message(self, format, *args):
        # Keep an unattended preview from filling its background output pipe.
        if len(args) > 1 and str(args[1]).startswith(("4", "5")):
            super().log_message(format, *args)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()

if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    handler = partial(PreviewHandler, directory=str(root))
    print("Flight preview: http://127.0.0.1:4177/", flush=True)
    try:
        ThreadingHTTPServer(("127.0.0.1", 4177), handler).serve_forever()
    except KeyboardInterrupt:
        pass
