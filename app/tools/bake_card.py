# يخبز خلفية بطاقة المشاركة (assets/watch/card.jpg، 2160×3840، 9:16 وتنقص من تحت على قد المحتوى): الساعة على أزرق التطبيق، والأطراف تتلاشى تحت الاسم والقنوات
# التشغيل: python tools/render/watch_card.py base 840 64 /tmp/card.png ثم python app/tools/bake_card.py /tmp/card.png
import pathlib
import sys
import numpy as np
from PIL import Image
W, H, K = 2160, 3840, 6
R, CX, CY = 140 * K, 180 * K, 248 * K   # نفس مقاسات ShareCard
def hx(c): return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
def ramp(y, stops): return np.interp(y, [s[0] for s in stops], [s[1] for s in stops])
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); d = np.hypot(X - CX, Y - CY) / K; y = Y / K
bg = hx('#3C93B8') + (hx('#1A5F7E') - hx('#3C93B8')) * np.clip((d - 104) / 130, 0, 1)[..., None]
w = Image.open(sys.argv[1]).convert('RGBA'); s = R / (w.width / 2.4); w = w.resize((round(w.width * s), round(w.height * s)), Image.LANCZOS)
im = Image.fromarray(bg.astype(np.uint8)).convert('RGBA'); l = Image.new('RGBA', (W, H)); l.paste(w, (CX - w.width // 2, CY - w.height // 2)); im.alpha_composite(l)
a = np.asarray(im.convert('RGB')).astype(np.float32)
for c, k in ((hx('#0A3147'), .30 * ramp(d, [(80, 1), (107, 0)])),                              # هدوء خلف النتيجة
             (hx('#1B6484'), ramp(y, [(0, 1), (88, .97), (102, .25), (114, 0)])),                            # خلف الاسم
             (hx('#114A65'), ramp(y, [(376, 0), (400, .93), (410, 1)]))):                       # خلف القنوات
    a += (c - a) * k[..., None]
a += (hx('#0D3E56') - a) * ramp(y, [(410, 0), (640, 1)])[..., None]
a += np.random.default_rng(1).normal(0, 1.1, (H, W, 1))
out = pathlib.Path(__file__).resolve().parents[1] / 'assets/watch/card.jpg'
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(out, quality=90); print(out, out.stat().st_size)
