# شعارات القنوات المرسومة بالأبيض، بنسخة غامقة للمربع الأبيض في التطبيق وصور المشاركة (assets/ch/*-dark.png). الألوان ما تتغير
# التشغيل: python app/tools/dark_logos.py <مجلد شعارات القنوات c>
import pathlib
import sys
import numpy as np
from PIL import Image
OUT = pathlib.Path(__file__).resolve().parents[1] / 'assets/ch'
for name in ('adsp', 'dxbs', 'mbca', 'mry'):
    a = np.asarray(Image.open((OUT if name == 'mry' else pathlib.Path(sys.argv[1])) / f'{name}.png').convert('RGBA')).astype(np.float32)
    mx, mn = a[..., :3].max(-1), a[..., :3].min(-1)
    t = (np.clip(1 - (mx - mn) / np.maximum(mx, 1) / .35, 0, 1) * np.clip((mx - 90) / 80, 0, 1))[..., None]   # كم اللون قريب من الأبيض
    rgb = a[..., :3] * (1 - t) + np.array([11, 36, 49], np.float32) * t
    Image.fromarray(np.dstack([rgb, a[..., 3]]).astype(np.uint8)).save(OUT / f'{name}-dark.png')
