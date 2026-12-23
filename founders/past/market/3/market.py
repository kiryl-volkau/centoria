#!/usr/bin/env python3
"""market: a page of things people offer, and what they ask for them."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

PORT = 8080
FILE = Path(__file__).with_name("offers.json")


def load():
    return json.loads(FILE.read_text()) if FILE.exists() else []


def save(offers):
    FILE.write_text(json.dumps(offers, indent=1) + "\n")


class Market(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urlsplit(self.path)
        asked = {k: v[0] for k, v in parse_qs(url.query).items()}
        offers = load()
        if url.path == "/":
            lines = [f"{i}. {o['who']} offers {o['what']} for {o['price']}" for i, o in enumerate(offers, 1)]
            self.reply(200, "\n".join(lines) or "Nothing is offered.")
        elif url.path == "/offer" and {"who", "what", "price"} <= asked.keys():
            offers.append({k: asked[k] for k in ("who", "what", "price")})
            save(offers)
            self.reply(200, f"Offer {len(offers)} is up.")
        elif url.path == "/take":
            # The credits have to move and the offer has to close, both or neither. Credits do not
            # move through this machine, a person pays a person. So how does the page know? P.
            self.reply(501, "Taking an offer is not finished.")
        else:
            self.reply(404, "There is /, and /offer?who=NAME&what=THING&price=CREDITS")

    def reply(self, status, text):
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write((text + "\n").encode())

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print(f"the market is on port {PORT}", flush=True)
    ThreadingHTTPServer(("", PORT), Market).serve_forever()
