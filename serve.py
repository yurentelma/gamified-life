"""Servidor local do Gamified Life.
Uso: python serve.py   ->  abre http://localhost:7700
Mantém sempre a porta 7700: os dados da app ficam ligados a este endereço."""
import http.server, socketserver, webbrowser

PORT = 7700

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass

Handler.extensions_map.update({'.js': 'text/javascript', '.json': 'application/json',
                               '.webmanifest': 'application/manifest+json'})
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('127.0.0.1', PORT), Handler) as server:
    print(f'Gamified Life a correr em http://localhost:{PORT}  (Ctrl+C para parar)')
    webbrowser.open(f'http://localhost:{PORT}/index.html')
    server.serve_forever()
