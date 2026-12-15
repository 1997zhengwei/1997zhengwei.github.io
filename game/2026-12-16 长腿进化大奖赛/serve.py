import os,sys,webbrowser
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
os.chdir(os.path.dirname(os.path.abspath(__file__)))
class Game(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs':'text/javascript','.js':'text/javascript'}
    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        super().end_headers()
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv)>1 and sys.argv[1].isdigit() else 18487),Game)
url=f'http://127.0.0.1:{server.server_port}/'
print(url,flush=True)
if '--open' in sys.argv: webbrowser.open(url)
server.serve_forever()
