#!/usr/bin/env python3
"""مشغّل «جدول المباريات» (GitHub Actions) في مستودعه المستقل el3azy22/jadwal ← el3azy.com/jadwal. كل لفة: يقرر بناء كامل أو تحديث نتائج، وينسخ الناتج إلى data/.
الأماكن: الصفحة في جذر المستودع (index.html, a, c, data)، والأدوات في tools/ (فيها هذا الملف داخل deploy/). tools/c رابط رمزي إلى ../c.
البناء الكامل (المواعيد والقنوات والمعلقون، اليوم وغداً): 3:20 فجراً ثم كل ساعة من 6:05 صباحاً إلى 2:05 فجراً، وإعادة محاولة بعد 20 دقيقة لو فشل. غير ذلك: live.py وقت المباريات.
python3 deploy/run.py  ← لفة وحدة، تطبع CHANGED لو في شي ينرفع"""
import hashlib, json, os, pathlib, shutil, subprocess, sys, datetime as dt, filecmp
R = pathlib.Path(__file__).resolve().parents[1]; OUT = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else R.parent
TZ = dt.timezone(dt.timedelta(hours=4)); now = dt.datetime.now(TZ); day = (now - dt.timedelta(hours=3, minutes=20)).date()   # 3:20 لا 3:00: مصدر النتائج يتأخر دقايق لين يقلب على اليوم اليديد، فكانت مباريات أمس تدخل بتاريخ اليوم
ST = R / "data/run_state.json"; st = json.load(open(ST)) if ST.exists() else {}
def sh(*a): print("$", *a, flush=True); return subprocess.run([sys.executable, *a], cwd=R, timeout=900).returncode == 0
marks = [dt.datetime.combine(day, dt.time(3, 20), TZ)] + [dt.datetime.combine(day, dt.time(6, 5), TZ) + dt.timedelta(hours=h) for h in range(21)]   # كل ساعة من 6 الصبح لين 2 الفجر
last = max([x for x in marks if x <= now], default=marks[0]).isoformat()
tj = R / "data/today.json"; cur = json.load(open(tj))["date"] if tj.exists() else ""
# تصليح نزل على main: بناء كامل في نفس اللفة، ما ننطر الساعة الجاية (إبراهيم، 1 يناير: «المفروض نفس اللحظة»). next_wait.py يقطع الانتظار لنفس الملفات
from next_wait import BUILD
def stamp(): return hashlib.md5(b"".join((R.parent / f).read_bytes() for f in BUILD if (R.parent / f).exists())).hexdigest()
code = stamp(); fixed = st.get("code") != code
if fixed or (st.get("full") != last or cur != str(day)) and now.timestamp() - st.get("try", 0) > 1200:
    st["try"] = now.timestamp(); st["code"] = code   # مرة وحدة لكل تصليح، حتى لو تعثر البناء
    if sh("build.py", str(day), "--no-details"):
        st["full"] = last
        sh("build.py", str(day + dt.timedelta(1)), "--day-only", "--no-details")
        if st.get("yest") != str(day) and sh("build.py", str(day - dt.timedelta(1)), "--day-only", "--no-details"): st["yest"] = str(day)
        if st.get("ahead") != str(day):   # مرة في اليوم: نقارن الأيام الياية بمصدر ثاني
            try:
                if sh("audit.py", str(day)): st["ahead"] = str(day)
            except subprocess.TimeoutExpired: pass
    json.dump(st, open(ST, "w"))
    try: sh("app_teams.py")   # قائمة فرق التطبيق؛ لو تعثرت ما توقف الصفحة
    except subprocess.TimeoutExpired: pass
else:
    sh("live.py")
    try: sh("channels.py")   # القناة والمعلق للمباريات القريبة، كل لفة
    except subprocess.TimeoutExpired: pass
try: sh("watch.py")   # رابط صفحة المباراة في TOD وثمانية (تنقرا مرة في الساعة). تعثرها ما يأثر على شي
except subprocess.TimeoutExpired: pass
try:
    if st.get("players") != str(day) and cur and sh("players.py", str(day)): st["players"] = str(day); json.dump(st, open(ST, "w"))   # أسماء اللاعبين بالعربي للأهداف، مرة في اليوم
    sh("goals.py", str(day), str(OUT / "data"))
except subprocess.TimeoutExpired: pass
if st.get("code") != (code := stamp()): st["code"] = code; json.dump(st, open(ST, "w"))   # البناء نفسه يزيد على بعض هالملفات (أسماء وشعارات): هاي مب تصليح
# النسخ: الصفحة وبيانات ثلاثة أيام
(OUT / "data").mkdir(parents=True, exist_ok=True); ch = 0
keep = {"today.json", "teams.json", "players.json"} | {f"day_{day + dt.timedelta(n)}.json" for n in (-1, 1)}
# البوابة (gate.py): كل ملف يوم ينفحص قبل ما ينزل، والمشكوك فيه ينحجز. لو تعطلت هي نفسها ينزل الملف مثل ما هو وننبه
sys.path.insert(0, str(R)); import gate
held, one, sure, broke = [], [], 0, ""; G = st.setdefault("gate", {})
def through(n, a, b):
    """يرجع هل تغيّر شي عند الناس"""
    global broke, sure
    d = json.load(open(a)); prev = json.load(open(b)) if b.exists() else None; late = False
    at = (now - dt.datetime.fromisoformat(d["date"] + "T00:00:00+04:00")).total_seconds() / 60
    try:
        out, h = gate.check(d, prev, at)
        if any(x["rule"] == "file" for x in h):
            since = G.setdefault(n, now.timestamp()); late = now.timestamp() - since > 5400
            if late: out, h = gate.check(d, prev, at, late=True)
        else: G.pop(n, None)
        gone = G.setdefault("gone", {}); gone.update({x["id"]: [d["date"], x["text"]] for x in h if x["rule"] == "gone"})   # تختفي مرة وحدة، فنحفظها لآخر اليوم
        names = {f"{out['teams'][m['home']]['ar']} × {out['teams'][m['away']]['ar']}" for m in out["matches"]}
        for i in [i for i, (x, t) in gone.items() if x < str(day) or x == d["date"] and t.split(":")[0] in names]: del gone[i]
        if n != f"day_{day - dt.timedelta(1)}.json":
            held.extend(x for x in h if x["rule"] != "gone"); k, o = gate.trust(d, at); sure += k; one.extend(o)
    except Exception as e: out = d; broke = repr(e); print("gate: تعذّر", broke)
    s = json.dumps(out, ensure_ascii=False)
    if b.exists() and b.read_text() == s: return False
    t = b.with_suffix(".tmp"); t.write_text(s); os.replace(t, b); return True
for n in sorted(keep):
    a, b = R / "data" / n, OUT / "data" / n
    if a.exists() and n not in ("teams.json", "players.json"): ch += through(n, a, b); continue
    if a.exists() and not (b.exists() and filecmp.cmp(a, b, False)): shutil.copyfile(a, b); ch += 1
for f in (OUT / "data").glob("day_*.json"):
    if f.name not in keep: f.unlink(); ch += 1
# حالة التحديث: تقرأها مهمة المراقبة وتنبه إبراهيم وقت الحاجة فقط
al = []; df = []; RL = R / "data/reads.json"; rl = json.load(open(RL)) if RL.exists() else {}
for d in (day, day + dt.timedelta(1)):
    f = R / f"data/status_{d}.json"
    if f.exists(): x = json.load(open(f)); al += x["alerts"]; df += [f"{d} {y}" for y in x.get("differ", [])]
    if f.exists() and d == day:
        for s, k in x.get("reads", {}).items(): z = rl.setdefault(s, {}); z[str(d)] = max(k, z.get(str(d), 0))
rl = {s: {k: v for k, v in z.items() if k >= str(day - dt.timedelta(7))} for s, z in rl.items()}; RL.write_text(json.dumps(rl, ensure_ascii=False))
if now.hour >= 16: al += gate.silent(rl, str(day))   # المقالات تنزل لين الظهر
if broke: al.append("البوابة تعطلت والجدول نزل بدون فحصها: " + broke)
al += [x["text"] for x in held if x["rule"] == "file"] + [t for _, t in G.get("gone", {}).values()]
json.dump(st, open(ST, "w"))
if (R / "data/status_ahead.json").exists(): al += json.load(open(R / "data/status_ahead.json"))["alerts"]
if cur and st.get("ahead", "") < str(day - dt.timedelta(1)): al.append("مقارنة الأيام الياية بالمصدر الثاني ما اشتغلت")
nx = OUT / "data/next.json"   # تكتبه next.yml مرتين في اليوم
if nx.exists() and now - dt.datetime.fromisoformat(json.load(open(nx))["built"]) > dt.timedelta(hours=40): al.append("مباريات الفرق القادمة ما تحدثت من يومين")
built = json.load(open(OUT / "data/today.json")) if (OUT / "data/today.json").exists() else {}
if st.get("full") != last: al.append("آخر بناء كامل فشل")
al = list(dict.fromkeys(al))   # نفس التنبيه من اليوم وباكر مرة وحدة
gaps = {"no_channel": [], "no_commentator": [], "one_missing": [], "no_number": [], "differ": []}   # مباريات اليوم وباكر اللي ما بدت وناقصها قناة أو معلق
for n in ("today.json", f"day_{day + dt.timedelta(1)}.json"):
    if not (OUT / "data" / n).exists(): continue
    d = json.load(open(OUT / "data" / n))
    for m in d["matches"]:
        k = "no_channel" if not [c for c in m["channels"] if c not in ("na", "tod")] else "no_commentator" if not (m.get("com") or m.get("cm")) else ""
        if m["status"] != "NS": continue
        C = [c for c in m["channels"] if c not in ("na", "tod")]; nm = lambda c: d["channels"][c][0]; t = f"{m['id']} | {d['date']} {m['mins'] // 60 % 24:02d}:{m['mins'] % 60:02d} {d['teams'][m['home']]['ar']} × {d['teams'][m['away']]['ar']}"
        if k: gaps[k].append(t)
        if m.get("com") and any(c not in m["com"] for c in C): gaps["one_missing"].append(t + " | " + "، ".join(nm(c) for c in C if c not in m["com"]))   # قناة لها معلق وقناة ثانية بلا معلق
        if any(c in ("ad", "dx", "bn") for c in C): gaps["no_number"].append(t + " | " + "، ".join(nm(c) for c in C if c in ("ad", "dx", "bn")))
gaps["differ"] = df
(OUT / "data/status.json").write_text(json.dumps({"date": built.get("date"), "built": built.get("built"), "matches": len(built.get("matches", [])), "alerts": al, "held": held, "sure": sure, "one_source": one, "gaps": gaps}, ensure_ascii=False))
for f in (R / "data").glob("status_*.json"):
    if f.stem[7:] < str(day): f.unlink()
print("CHANGED" if ch else "SAME")
