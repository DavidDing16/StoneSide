"""Serve a static preview with no outbound feedback or analytics."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from io import BytesIO
from pathlib import Path
import re


class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Content-Security-Policy", "connect-src 'self'")
        if Path(self.translate_path(getattr(self, "path", ""))).suffix == ".mp3":
            self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def send_head(self):
        # Browsers need a byte range to seek to the final sequence. The
        # standard Python 3.12 file server always sends the entire track.
        path = Path(self.translate_path(self.path))
        match = re.fullmatch(r"bytes=([0-9]{0,16})-([0-9]{0,16})", self.headers.get("Range", ""))
        if (path.suffix != ".mp3" or not path.is_file() or not match
                or not any(match.groups()) or "If-Range" in self.headers):
            return super().send_head()
        size = path.stat().st_size
        first, last = match.groups()
        start = int(first) if first else max(0, size - int(last))
        end = min(int(last) + 1, size) if first and last else size
        if start >= end:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        with path.open("rb") as track:
            track.seek(start)
            data = track.read(end - start)
        self.send_response(206)
        self.send_header("Content-Type", "audio/mpeg")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Content-Range", f"bytes {start}-{end-1}/{size}")
        self.end_headers()
        return BytesIO(data)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 3000), partial(Preview, directory="out/cloud/site")).serve_forever()
