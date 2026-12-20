import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


class NoStore(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def handle(self):
        try:
            super().handle()
        except (ConnectionResetError, BrokenPipeError):
            return

    def log_message(self, *a):
        pass


def main():
    parser = argparse.ArgumentParser(description="Serve 圣诞一巴掌抢豪车 locally.")
    parser.add_argument("--port", type=int, default=9780)
    parser.add_argument("--open", action="store_true")
    args = parser.parse_args()
    handler = partial(NoStore, directory=str(Path(__file__).resolve().parent))

    class Server(ThreadingHTTPServer):
        request_queue_size = 64

    try:
        server = Server(("127.0.0.1", args.port), handler)
    except OSError as error:
        if error.errno not in (48, 98, 10048):
            raise
        url = f"http://127.0.0.1:{args.port}/"
        print("already running:", url, flush=True)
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
