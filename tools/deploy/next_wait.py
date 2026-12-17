#!/usr/bin/env python3
"""كم ثانية ننطر قبل اللفة الجاية (قرار إبراهيم 17 ديسمبر):
- وقت المباريات (مباراة بدت وما خلصت): كل 5 دقايق. غير ذلك: كل 10.
- لفة زيادة بعد بداية كل مباراة بدقيقتين، عشان تطلع النتيجة 0-0 أول ما تبدا.
python3 tools/deploy/next_wait.py <وقت بداية اللفة بالثواني>"""
import json, sys, pathlib, time, datetime as dt
t = int(sys.argv[1]); now = time.time()
try:
    d = json.load(open(pathlib.Path(__file__).resolve().parents[2] / "data/today.json"))
    t0 = dt.datetime.fromisoformat(d["date"] + "T00:00:00+04:00").timestamp()
    ms = [m for m in d["matches"] if m.get("status") not in ("FT", "PST")]
    ko = [t0 + m["mins"] * 60 for m in ms]
except Exception:
    ko = []
play = any(0 <= now - k <= 150 * 60 for k in ko)
target = t + (300 if play else 600)
target = min([target] + [k + 120 for k in ko if now < k + 120 < target])
print(max(30, int(target - now)))
