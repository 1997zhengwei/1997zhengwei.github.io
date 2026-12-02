import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen
import webbrowser


def main():
    parser = argparse.ArgumentParser(description="Serve the walking-tree game on your computer.")
    parser.add_argument("--port", type=int, default=9352)
    parser.add_argument("--open", action="store_true")
    args = parser.parse_args()
    handler = partial(SimpleHTTPRequestHandler, directory=str(Path(__file__).resolve().parent))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    except OSError as error:
        if error.errno not in (48, 98, 10048):
            raise
        url = f"http://127.0.0.1:{args.port}/"
        try:
            with urlopen(url, timeout=2) as response:
                head = response.read(3000)
                existing = (b'name="application-name" content="walking-tree-3d"' in head
                            and b'name="application-version" content="2.1.0"' in head)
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

