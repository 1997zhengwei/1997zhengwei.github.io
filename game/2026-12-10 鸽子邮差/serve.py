import argparse
from pathlib import Path
from functools import partial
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

    def do_POST(self):
        # dev only: tools/shot.js posts a JPEG data URL here to save a screenshot into tools/shots/
        import base64, re
        from urllib.parse import urlparse, parse_qs
        u = urlparse(self.path)
        name = (parse_qs(u.query).get('name') or [''])[0]
        if u.path != '/__shot' or not re.fullmatch(r'[\w-]{1,60}', name):
            self.send_error(404)
            return
        n = int(self.headers.get('Content-Length') or 0)
        data = self.rfile.read(n).decode('ascii', 'ignore')
        raw = base64.b64decode(data.split(',', 1)[-1])
        out = Path(__file__).resolve().parent / 'tools' / 'shots' / (name + '.jpg')
        out.write_bytes(raw)
        self.send_response(200)
        self.send_header('Content-Length', '2')
        self.end_headers()
        self.wfile.write(b'ok')

from urllib.request import urlopen
import webbrowser


def main():
    parser = argparse.ArgumentParser(description="Serve the Pigeon Post game on your computer.")
    parser.add_argument("--port", type=int, default=9620)
    parser.add_argument("--open", action="store_true")
    args = parser.parse_args()
    handler = partial(NoStore, directory=str(Path(__file__).resolve().parent))
    try:
        class TownServer(ThreadingHTTPServer):
            request_queue_size = 64
        server = TownServer(("127.0.0.1", args.port), handler)
    except OSError as error:
        if error.errno not in (48, 98, 10048):
            raise
        url = f"http://127.0.0.1:{args.port}/"
        try:
            with urlopen(url, timeout=2) as response:
                existing = b'name="application-name" content="pigeon-post"' in response.read(3000)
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

