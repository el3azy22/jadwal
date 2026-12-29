# شعارات صغيرة داخل إضافة الإشعار (targets/notify/crests): كل فريق ينختار، وفرق الأيام اللي عندنا، والقنوات.
# الإضافة تفتح بسرعة وبدون نت، واللي ما نلقاه فيها تنزله من الموقع. شغله قبل كل نسخة: python app/tools/notify_crests.py
import json
import pathlib
from PIL import Image
R = pathlib.Path(__file__).resolve().parents[2]
O = R / 'app/targets/notify/crests'
f = json.loads((R / 'data/teams.json').read_text())
teams = {c.get('g') for s in f['sections'] for l in s['lists'] for c in l['c']} | {e.get('g') for e in f['extra']}
chans = set()
for p in [R / 'data/today.json', *(R / 'data').glob('day_*.json')]:
    d = json.loads(p.read_text())
    teams |= {d['teams'][m[k]].get('logo') for m in d['matches'] for k in ('home', 'away')}
    chans |= {f'{x[1]}.png' for x in d['channels'].values() if x[1]}
O.mkdir(exist_ok=True)
n = 0
for x in O.glob('*.webp'): x.unlink()
for name, box in [*((t, (176, 184)) for t in sorted(filter(None, teams))), *((c, (300, 96)) for c in sorted(chans))]:
    if not (R / 'c' / name).exists(): print('missing', name); continue
    im = Image.open(R / 'c' / name).convert('RGBA'); im.thumbnail(box, Image.LANCZOS)
    im.save(O / (pathlib.Path(name).stem + '.webp'), quality=86, method=4); n += 1
print(n, sum(x.stat().st_size for x in O.iterdir()) / 1e6, 'MB')
