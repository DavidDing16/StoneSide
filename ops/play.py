"""Cold start the real 5D worker and play through the browser UI."""
import os
import re
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Content-Security-Policy", "connect-src 'self'")
        super().end_headers()


with ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory=sys.argv[1])) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    if len(sys.argv) == 3:
        assert re.fullmatch(r"https://[a-z0-9-]+[.]stoneside[.]pages[.]dev/?", sys.argv[2])
        url = sys.argv[2].rstrip("/") + "/"
    browser = pw.chromium.launch(executable_path=os.getenv("STONESIDE_BROWSER"))
    for width, height in [(1366, 900), (390, 844)]:
        mobile = width < 500
        page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=mobile, has_touch=mobile)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("response", lambda r: errors.append(r.url) if not r.ok else None)
        page.goto(url)
        assert page.evaluate("!reportUsage && startCfg.level==='human5'")
        role = 'ye' if mobile else 'snow'
        page.evaluate("""who => {
            opt.mute=true
            enter(newGame({n:19,mode:'go',who,color:1,two:false,level:'human5'}),'startB')
        }""", role)
        assert page.evaluate("comp()") == role
        # After 12 quiet seconds the dialog offers a retry while the worker
        # is still initializing. Only a dropped worker is a terminal failure.
        page.wait_for_function("readyRank || (!rankWorker && document.querySelector('#rankRetry:not([hidden])'))", timeout=120000)
        assert page.evaluate("readyRank && humanMode(game)"), page.locator(".rankLoad").inner_text()
        board = page.locator("#board")
        box = board.bounding_box()
        assert box["width"] > 300 and box["x"] >= -1 and box["x"] + box["width"] <= width + 1, box
        page.evaluate("tryPoint(72)")
        if mobile:
            page.locator(".moveConfirm").tap()
        page.wait_for_function("game.failed || (game.moves.length===2 && !busy)", timeout=30000)
        assert page.evaluate("""readyRank && humanMode(game) && moveNumber>0 && !game.failed &&
            game.moves[0]===72 && boardNow(game)[72]===1 && boardNow(game)[game.moves[1]]===2""")
        assert not errors, errors
        print(width, page.evaluate("[releaseVersion,loadSummary,...game.moves.map(i=>F.coord(19,i))]"))
        page.screenshot(path=f"out/cloud/play-{width}.png")
        page.close()
    browser.close()
    server.shutdown()
