#!/usr/bin/env python3
"""الصفحة حدها 512 ملف. يحسب الملفات القديمة اللي تنحذف مع النشر (وسيط remove في publish_files):
أيام وتفاصيل أقدم من أمس + شعارات ما يستخدمها أي ملف حالي (فقط لو زاد العدد عن CAP). الحذف الزائد ما يضر: المسار غير الموجود يُتجاهل."""
import json, re, glob, pathlib, datetime as dt
R = pathlib.Path(__file__).resolve().parent; D = R / "data"; CAP = 440; MAX = 490

def used():
    use = set(re.findall(r"[\w-]+\.png", (R / "index.html").read_text()))
    def walk(o):
        if isinstance(o, dict): [walk(v) for v in o.values()]
        elif isinstance(o, list): [walk(v) for v in o]
        elif isinstance(o, str) and len(o) < 40 and re.fullmatch(r"[\w-]+", o): use.add(o + ".png")
        elif isinstance(o, str) and o.endswith(".png"): use.add(o)
    for p in [D / n for n in ("today.json", "config.json", "yk_teams.json", "teams.json")] + [pathlib.Path(p) for p in glob.glob(str(D / "day_*.json"))]:
        if p.exists(): walk(json.load(open(p)))
    return use

def old_days(today):
    d = dt.date.fromisoformat(today)
    return [f"data/{k}_{(d - dt.timedelta(n)).isoformat()}.json" for n in range(2, 14) for k in ("day", "det")]

def old_crests(force=False):
    f = D / "crests_index.json"; idx = set(json.load(open(f))) if f.exists() else set()
    if len(idx) <= CAP and not force: return []
    gone = sorted(idx - used()); gone = gone if force else gone[:len(idx) - CAP]   # نشيل الزايد فقط، الباقي ينفع لمباريات قادمة
    json.dump(sorted(idx - set(gone)), open(f, "w"))
    return ["c/" + x for x in gone]
