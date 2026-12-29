# بيانات تجربة على جهاز GitHub: نفس مباريات 29 ديسمبر، والمواعيد على الساعة الحين (خالصة، جارية، ياية)
import datetime as dt, http.server, json, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent; ROOT = pathlib.Path(sys.argv[1]).resolve()
def day():
    d = json.loads((HERE / 'day.json').read_text()); now = dt.datetime.now(dt.timezone.utc)
    d['date'] = now.strftime('%Y-%m-%d'); d['built'] = now.isoformat(timespec='seconds')
    at = now.hour * 60 + now.minute + 240   # دقايق من نص الليل بتوقيت الإمارات
    for i, m in enumerate(d['matches']):
        m['mins'] = at + {'FT': -190, 'LIVE': -60, 'NS': 95}[m['status']] + i % 3 * 10
        if m['status'] == 'LIVE': m['mn'] = [46, int(now.timestamp())]
    return d
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a): super().__init__(*a, directory=str(ROOT))
    def do_GET(self):
        p = self.path.split('?')[0]
        if p == '/data/today.json':
            b = json.dumps(day(), ensure_ascii=False).encode(); self.send_response(200); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
        elif p.startswith('/data/day_'): self.send_error(404)
        else: super().do_GET()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', 8000), H).serve_forever()
