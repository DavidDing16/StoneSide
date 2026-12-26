"""Run the original portrait assertions when Cloud forbids file: navigation."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
from playwright.sync_api import Page

navigate = Page.goto
source = Path("out/留一手.html").resolve(strict=True)


def offline(self, url, **options):
    assert url == source.as_uri()
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(source.parent))) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        address = f"http://127.0.0.1:{http.server_port}/{url.split('/')[-1]}"
        # Permit just the single HTML response. Leave the context offline for all interactions.
        self.route("**/*", lambda r: r.continue_() if r.request.url == address else r.abort())
        self.context.set_offline(False)
        try:
            return navigate(self, address, **options)
        finally:
            self.context.set_offline(True)
            http.shutdown()


Page.goto = offline
run_path("tests/portraits.py", run_name="__main__")
