# 别把圣诞树压歪了 v3 本地试玩服务器（禁缓存，仅本机）
import http.server, functools, os, sys
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 9862
ROOT = os.path.dirname(os.path.abspath(__file__))
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *a):
        pass
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=ROOT)).serve_forever()
