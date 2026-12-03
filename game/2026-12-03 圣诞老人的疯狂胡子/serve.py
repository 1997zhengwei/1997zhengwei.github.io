import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoStore(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass

from pathlib import Path
from urllib.request import urlopen
import webbrowser


def main():
    parser = argparse.ArgumentParser(description="Serve the santa-beard-3d game on your computer.")
    parser.add_argument("--port", type=int, default=9375)
    parser.add_argument("--open", action="store_true")
    args = parser.parse_args()
    handler = partial(NoStore, directory=str(Path(__file__).resolve().parent))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    except OSError as error:
        if error.errno not in (48, 98, 10048):
            raise
        url = f"http://127.0.0.1:{args.port}/"
        try:
            with urlopen(url, timeout=2) as response:
                existing = b'name="application-name" content="santa-beard-3d"' in response.read(3000)
        except OSError:
            existing = False
        if not existing:
            parser.exit(1, f"Port {args.port} is in use. Close the other server or choose --port.\n")
        print(url, flush=True)
        if args.open:
            webbrowser.open(url)
        return
    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(url, flush=True)
        if args.open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()

