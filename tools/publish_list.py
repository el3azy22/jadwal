#!/usr/bin/env python3
"""قائمة الملفات للنشر: الصفحة، بيانات اليوم وأمس وباكر، قائمة الأندية، وكل شعار تستخدمه.
--data-only: بيانات اليوم فقط (للتحديث كل ساعة)."""
import json, pathlib, sys, datetime as dt
R = pathlib.Path(__file__).resolve().parent
d = json.load(open(R / "data/today.json"))
idx = set(json.load(open(R / "data/crests_index.json"))) if (R / "data/crests_index.json").exists() else set()
fx = R / "data/_none"   # شاشة «فريقي» انلغت: fx.json وclubs.json ما ينشرون
fx_logos = sorted({t[1] for t in json.load(open(fx))["T"].values() if t[1]}) if fx.exists() else []
import prune
rm = prune.old_days(d["date"]) + prune.old_crests()
print("REMOVE — مرّر هذي القائمة في remove مع نفس طلب النشر (حد الصفحة 512 ملف):", json.dumps(rm), file=sys.stderr)
idx = set(json.load(open(R / "data/crests_index.json"))) if (R / "data/crests_index.json").exists() else set()
if "--data-only" in sys.argv:
    names = sorted({t["logo"] for t in d["teams"].values() if t["logo"]} | {l["logo"] + ".png" for l in d["leagues"].values() if l["logo"]} | set(fx_logos))
    det = R / "data" / f"det_{d['date']}.json"
    new = [n for n in names if (R / "c" / n).exists() and n not in idx]
    over = len(idx) + len(new) - prune.MAX   # لا نتجاوز الحد أبداً: الزائد يظهر بحرفه الأول بدل الشعار
    if over > 0:
        names = [n for n in names if n not in new[-over:]]; print("شعارات ما انرسلت بسبب الحد:", new[-over:], file=sys.stderr)
    print(json.dumps([{"as": "data/today.json", "path": str(R / "data/today.json")}] +
                     [] +
                     ([{"as": "data/fx.json", "path": str(fx)}] if fx.exists() else []) +
                     [{"as": "c/" + n, "path": str(R / "c" / n)} for n in names if (R / "c" / n).exists() and n not in idx]))
    sys.exit()
day = dt.date.fromisoformat(d["date"])
days = [R / "data" / f"day_{(day + dt.timedelta(n)).isoformat()}.json" for n in (-1, 1)]
need = set(fx_logos)
for f in [R / "data/today.json"] + [x for x in days if x.exists()]:
    x = json.load(open(f))
    need |= {t["logo"] for t in x["teams"].values() if t["logo"]} | {l["logo"] + ".png" for l in x["leagues"].values() if l["logo"]}
cf = R / "data/_none"
if cf.exists():
    for s in json.load(open(cf)):
        if s["l"]: need.add(s["l"] + ".png")
        need |= {c["g"] for c in s["c"] if c["g"]}
files = [{"as": "index.html", "path": str(R / "index.html")}, {"as": "data/today.json", "path": str(R / "data/today.json")}]
files += [{"as": "a/" + n, "path": str(R / "a" / n)} for n in ("platform.svg", "og.jpg") if (R / "a" / n).exists()]
files += [{"as": "data/" + x.name, "path": str(x)} for x in days if x.exists()]
for n in (-1, 0, 1):   # تفاصيل المباريات لكل يوم
    x = R / "data" / f"det_{(day + dt.timedelta(n)).isoformat()}.json"
    pass   # det_*.json تستخدمه أدوات البناء فقط، الصفحة ما تقرأه
if fx.exists(): files.append({"as": "data/fx.json", "path": str(fx)})
if cf.exists(): files.append({"as": "data/clubs.json", "path": str(cf)})
idx = set(json.load(open(R / "data/crests_index.json"))) if (R / "data/crests_index.json").exists() else set()
files += [{"as": "c/" + n, "path": str(R / "c" / n)} for n in sorted(need) if (R / "c" / n).exists() and ("--all" in sys.argv or n not in idx)]
print(json.dumps(files))
