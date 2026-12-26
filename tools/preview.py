"""Serve only the generated public directory. Never expose the working tree."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import webbrowser

if __name__=='__main__':
    folder=Path(__file__).resolve().parent/'site'
    if not (folder/'index.html').is_file():raise SystemExit('Missing site/index.html')
    class Preview(ThreadingHTTPServer):
        allow_reuse_address=False
        allow_reuse_port=False
    with Preview(('127.0.0.1',18767),partial(SimpleHTTPRequestHandler,directory=str(folder))) as server:
        # Refresh only the page after a local rebuild. Keep saves and cached models on the same origin.
        stamp=(folder/'index.html').stat().st_mtime_ns
        url=f'http://127.0.0.1:18767/?build={stamp}'
        print('留一手 0.5.0 ·',url,'关闭窗口即可停止网页预览。')
        webbrowser.open(url)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
