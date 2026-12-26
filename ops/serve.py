"""Serve a static preview with no outbound feedback or analytics."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial


class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Content-Security-Policy", "connect-src 'self'")
        super().end_headers()


ThreadingHTTPServer(("0.0.0.0", 3000), partial(Preview, directory="out/cloud/site")).serve_forever()
