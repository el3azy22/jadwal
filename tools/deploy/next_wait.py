#!/usr/bin/env python3
"""كم ثانية ننطر قبل اللفة الجاية (قرار إبراهيم 17 ديسمبر):
- وقت المباريات (مباراة بدت وما خلصت): كل 5 دقايق. غير ذلك: كل 10.
- لفة زيادة بعد بداية كل مباراة بدقيقتين، عشان تطلع النتيجة 0-0 أول ما تبدا.
- تصليح نزل على main في ملفات البناء (BUILD): نقطع الانتظار، وrun.py يبني الجدول كله على طول (إبراهيم، 1 يناير).
python3 tools/deploy/next_wait.py <وقت بداية اللفة بالثواني>   ← ينطر بروحه ويفحص main كل 20 ثانية، ويطبع الباقي (0)"""
import json, sys, pathlib, subprocess, time, datetime as dt
BUILD = ["tools/" + f for f in ("build.py", "sources.py", "verify.py", "info.py", "audit.py", "channels.py", "gate.py", "watch.py",
    # الملفات اللي نعدلها بيدنا وتأثر على الجدول. ملف يديد من هالنوع ينضاف هني
    "data/pinned.json", "data/confirmed.json", "data/rights.json", "data/config.json", "data/fs_comps.json", "data/comps365.json", "data/fs_ignore.json", "data/ys_comps.json", "data/alias.json", "data/ar_names.json",
    "data/logo_fix.json", "data/logo_keep.json", "data/comp_logo.json", "data/venue_fix.json")]
def changed():
    root = pathlib.Path(__file__).resolve().parents[2]; g = lambda *a: subprocess.run(["git", *a], cwd=root, timeout=30, capture_output=True).returncode
    try: return g("fetch", "-q", "origin", "main") == 0 and g("diff", "--quiet", "HEAD", "FETCH_HEAD", "--", *BUILD) == 1
    except Exception: return False
def main():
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
    end = time.time() + max(30, int(target - now))
    while time.time() < end and not changed(): time.sleep(max(0, min(20, end - time.time())))
    print(0)
if __name__ == "__main__": main()
