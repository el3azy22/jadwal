"""سيرفر تجربة بدل Expo: يعطي التطبيق التعديل المكتوب في ملف state، ويسجل أي تعديل شغّال على الجهاز.
python3 -I server.py <مجلد التعديلات> <ملف state> <ملف السجل>
state: none | rollback | اسم مجلد طالع من expo export"""
import base64, hashlib, json, sys, uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT, STATE, LOG = (Path(x).resolve() for x in sys.argv[1:4])
URL, made = 'http://localhost:8099', {}
now = lambda: datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
uid = lambda name: str(uuid.uuid5(uuid.NAMESPACE_URL, name))

def asset(name, rel, ext=None):
    b = (ROOT / name / rel).read_bytes()
    a = {'hash': base64.urlsafe_b64encode(hashlib.sha256(b).digest()).decode().rstrip('='), 'key': hashlib.md5(b).hexdigest(),
         'contentType': 'application/octet-stream' if ext else 'application/javascript', 'url': f'{URL}/{name}/{rel}'}
    return {**a, 'fileExtension': f'.{ext}'} if ext else a

def part(state, runtime):
    at = made.setdefault(state, now())
    if state == 'rollback':
        return 'directive', {'type': 'rollBackToEmbedded', 'parameters': {'commitTime': at}}
    m = json.loads((ROOT / state / 'metadata.json').read_text())['fileMetadata']['ios']
    return 'manifest', {'id': uid(state), 'createdAt': at, 'runtimeVersion': runtime, 'launchAsset': asset(state, m['bundle']),
                        'assets': [asset(state, a['path'], a['ext']) for a in m['assets']], 'metadata': {}, 'extra': {}}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        h = self.headers
        if self.path != '/manifest':
            f = (ROOT / self.path.lstrip('/')).resolve()
            ok = ROOT in f.parents and f.is_file()
            return self.out(200 if ok else 404, 'application/octet-stream', f.read_bytes() if ok else b'')
        state = STATE.read_text().strip()
        with LOG.open('a') as f:
            f.write(json.dumps({'state': state, 'current': (h['Expo-Current-Update-ID'] or '').lower(), 'embedded': (h['Expo-Embedded-Update-ID'] or '').lower(),
                                'runtime': h['Expo-Runtime-Version'], 'channel': h['expo-channel-name'], 'error': (h['Expo-Fatal-Error'] or '')[:200]}) + '\n')
        if state == 'none': return self.out(204, None, b'')
        name, body = part(state, h['Expo-Runtime-Version'])
        b = f'--b\r\ncontent-disposition: form-data; name="{name}"\r\ncontent-type: application/json; charset=utf-8\r\n\r\n{json.dumps(body)}\r\n--b--\r\n'.encode()
        self.out(200, 'multipart/mixed; boundary=b', b)
    def out(self, code, kind, body):
        self.send_response(code)
        for k, v in {'expo-protocol-version': '1', 'expo-sfv-version': '0', 'cache-control': 'private, max-age=0', **({'content-type': kind, 'content-length': str(len(body))} if kind else {})}.items(): self.send_header(k, v)
        self.end_headers(); self.wfile.write(body)

if __name__ == '__main__': ThreadingHTTPServer(('127.0.0.1', 8099), H).serve_forever()
