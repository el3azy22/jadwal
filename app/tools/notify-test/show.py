# يطبع الصور مصغرة في السجل (base64)، لأن ملفات GitHub ما تنفتح من كل مكان: python3 show.py <مجلد الصور>
import base64
import json
import pathlib
import subprocess
import sys
D = pathlib.Path(sys.argv[1])
names = {f.name: f.stem for f in D.glob('cases/*.png')}
m = D / 'manifest.json'
if m.exists():
    for t in json.loads(m.read_text()):
        for a in t['attachments']: names[a['exportedFileName']] = a['suggestedHumanReadableName'].split('_')[0]
for f in [*D.glob('cases/*.png'), *D.glob('*.png')]:
    o = D / 'x.jpg'
    subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '--resampleWidth', '640', str(f), '--out', str(o)], stdout=subprocess.DEVNULL)
    b = base64.b64encode(o.read_bytes()).decode()
    for i in range(0, len(b), 3000): print('IMG', names.get(f.name, f.stem), b[i:i + 3000])
