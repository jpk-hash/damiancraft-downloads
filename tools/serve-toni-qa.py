"""Serve the docs securely on loopback for the two-browser party integration test."""
import argparse
import functools
import http.server
from pathlib import Path
import ssl
import subprocess
import tempfile

parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int, default=8797)
args = parser.parse_args()
docs = Path(__file__).resolve().parent.parent / 'docs'

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

with tempfile.TemporaryDirectory(prefix='toni-qa-') as temp:
    key, cert = Path(temp) / 'key.pem', Path(temp) / 'cert.pem'
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
                    '-keyout', str(key), '-out', str(cert), '-days', '2',
                    '-subj', '/CN=localhost'], check=True, capture_output=True)
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', args.port), functools.partial(Handler, directory=str(docs)))
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert, key)
    server.socket = context.wrap_socket(server.socket, server_side=True)
    print(f'TONI QA mirror: https://127.0.0.1:{args.port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
