import argparse
from functools import partial
from http.client import HTTPException
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoStore(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def handle(self):
        try:
            super().handle()
        except (ConnectionResetError, BrokenPipeError):
            # Browsers close idle keep-alive sockets when the tab exits.
            return

    def log_message(self, *a):
        pass

from pathlib import Path
from urllib.request import urlopen
import webbrowser


def main():
    parser = argparse.ArgumentParser(description="Serve Siren Chase on this computer.")
    parser.add_argument("--port", type=int, default=18466)
    parser.add_argument("--open", action="store_true")
    args = parser.parse_args()
    handler = partial(NoStore, directory=str(Path(__file__).resolve().parent))
    try:
        class TownServer(ThreadingHTTPServer):
            request_queue_size = 64
            allow_reuse_address = False
        server = TownServer(("127.0.0.1", args.port), handler)
    except OSError as error:
        if error.errno not in (48, 98, 10048):
            raise
        url = f"http://127.0.0.1:{args.port}/"
        try:
            with urlopen(url, timeout=2) as response:
                existing = b'name="application-name" content="siren-chase-v0.5"' in response.read(3000)
        except (OSError, HTTPException):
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

