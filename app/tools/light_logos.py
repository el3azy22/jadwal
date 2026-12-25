# شعارات القنوات الغامقة بنسخة بيضا للشريحة الموحدة في صورة المشاركة (assets/ch/*-light.png)، مكبرة وحروفها حادة
# التشغيل: python app/tools/light_logos.py <مجلد شعارات القنوات c>
import pathlib
import sys
import numpy as np
from PIL import Image
OUT = pathlib.Path(__file__).resolve().parents[1] / 'assets/ch'
def up(ch, f, soft):                                                    # تكبير ناعم ثم حافة حادة
    a = np.asarray(ch.resize((ch.width * f, ch.height * f), Image.LANCZOS)).astype(np.float32) / 255
    return np.clip((a - .5) * soft + .5, 0, 1)
for name, f in (('kas', 4), ('shd', 4), ('ons', 4), ('thm', 2), ('dz', 2)):
    m = Image.open((OUT if name == 'dz' else pathlib.Path(sys.argv[1])) / f'{name}.png').convert('RGBA')
    p = np.asarray(m).astype(np.float32); a = up(m.getchannel('A'), f, 2.2)
    sat = p[..., :3].max(-1) - p[..., :3].min(-1); keep = np.where((sat > 90) & (p[..., 3] > 128), 255, 0) if name in ('shd', 'ons') else np.zeros(sat.shape)
    k = up(Image.fromarray(keep.astype(np.uint8)), f, 3)[..., None]      # الملون يبقى بلونه: مثلث ON ونقاط شاهد
    rgb = np.asarray(m.convert('RGB').resize((m.width * f, m.height * f), Image.LANCZOS)).astype(np.float32)
    rgb = rgb * k + 255 * (1 - k)
    if name == 'ons':                                                    # كلمة ON داخل المثلث تبقى غامقة
        x = np.arange(m.width * f)[None, :]; src = np.asarray(m.convert('L').resize((m.width * f, m.height * f), Image.LANCZOS)).astype(np.float32)
        ink = np.clip((120 - src) / 60, 0, 1) * (x < 57 * f); base = np.array([190, 242, 32], np.float32); left = x < 57 * f
        rgb = np.where(left[..., None], base * (1 - ink[..., None]) + np.array([11, 36, 49]) * ink[..., None], 255)
    Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8)).save(OUT / f'{name}-light.png')
