import os
from dotenv import load_dotenv

load_dotenv()
os.environ["LOCAL"] = "true"
os.environ.setdefault("MOCK_AI", "true")
import app
from http.server import HTTPServer, BaseHTTPRequestHandler


class Handler(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        fn = {
            "generatePlan": app.generatePlan,
            "analyzeChatChange": app.analyzeChatChange,
            "analyzeVideoLink": app.analyzeVideoLink,
        }.get(self.path.split("/")[-1])
        if not fn:
            return self.send_error(404)
        res = fn(dict(body=self.rfile.read(int(self.headers["Content-Length"]))), None)
        self.send_response(res["statusCode"])
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(res["body"].encode())


HTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
