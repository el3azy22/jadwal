#!/usr/bin/env python3
"""فحص قواعد القنوات والمعلقين بدون إنترنت: python3 tools/test_channels.py"""
import datetime as dt, info, channels
eq = lambda a, b: (_ for _ in ()).throw(AssertionError(f"{a} != {b}")) if a != b else None
M = info.merge
eq(M(["ad1", "dx1"], ["dx1", "ad2"], []), ["dx1", "ad2"])                 # رقم القناة تبدّل
eq(M(["ad1"], ["ad2"], [["ad1"]]), ["ad2"])                               # مقال الصبح قديم: ما يرجّع الرقم القديم
eq(M(["b1", "tod"], ["b2"], [], ("b1",)), ["b1", "tod"])                  # جدول beIN الرسمي أقوى
eq(M(["b1", "tod"], ["b2"], []), ["b2", "tod"])
eq(M(["t0"], ["t1", "t0"], []), ["t0", "t1"])
eq(M(["dx1"], ["dx1", "dx2"], []), ["dx1", "dx2"])                        # قناتين من نفس الشبكة: المصدر ذكر الثنتين
eq(M(["bn", "tod"], ["b4"], []), ["b4", "tod"])
eq(M(["b4", "tod"], ["bn"], []), ["b4", "tod"])
eq(M(["ma"], ["ma"], [["ma", "kw"]]), ["ma", "kw"])
eq(M(["jo"], [], []), ["jo"])                                             # المصدر ساكت: ما نمسح
eq(info.channel("On Sport Plus"), "onp"); eq(info.channel("On Sport Max"), "onm"); eq(info.channel("ON Sport"), "on")
P = info.ys_pick
rows = [("u1", "السويس بتروجيت", "الشرقية إنبي", 420), ("u2", "الجونة", "الأهلي", 540)]
eq(P([("a", 1140, "بتروجت", "إنبي")], rows, 720, True), {"a": "u1"})      # اسم مكتوب بشكل ثاني، نفس البطولة والوقت
eq(P([("a", 1300, "بتروجت", "إنبي")], rows, 720, True), {})               # وقت غير: ما نخمّن
eq(P([("a", 1140, "بتروجت", "إنبي")], rows, None, True), {})
# أندية بنفس الاسم في بلدين (31 ديسمبر: الاتحاد × الوطن الليبية خذت قنوات الاتحاد × التعاون السعودية)
LY = ("ly", 1050, "الاتحاد", "الوطن", "الدوري الليبي الممتاز", "2027-01-01"); SA = ("sa", 1260, "الاتحاد", "التعاون", "دوري روشن السعودي", "2026-12-31")
r6 = lambda u, h, a, mn, c, d: (u, h, a, mn, c, d); sa = lambda mn, c="7167": r6("usa", "الاتحاد", "التعاون", mn, c, "2026-12-31"); ly = lambda mn: r6("uly", "الاتحاد", "الوطن", mn, "999", "2027-01-01")
for off in (None, 60):
    for mn in (1200, None): eq(P([LY], [sa(mn)], off), {}); eq(P([LY], [sa(mn, "")], off), {}); eq(P([SA], [sa(mn)], off), {"sa": "usa"})
eq(P([LY], [r6("usa", "الاتحاد", "الوطن", None, "7167", "2027-01-01")], 60), {})       # نفس الاسمين ونفس اليوم، بطولة ثانية
eq(P([LY], [r6("x", "الاتحاد", "الوطن", None, "999", "2026-12-31")], 60), {})          # نفس الاسمين، يوم ثاني
eq(P([LY, SA], [sa(None), ly(990)], 60), {"ly": "uly", "sa": "usa"}); eq(P([LY], [ly(990)]), {"ly": "uly"})
eq(P([LY[:4]], [sa(None)[:4]]), {})                                       # بلا وقت ولا بطولة: اسم قريب ما يكفي
eq(P([("l", 1440, "ليدز يونايتد", "إيفرتون", "الدوري الإنجليزي الممتاز", "2027-01-01")], [r6("u", "ليدز يونايتد", "إيفرتون", 1380, "6811", "2027-01-01")], 60), {"l": "u"})   # عقب نص الليل عندنا
H = '<span id="get_date" class="filtered-date" data-date="2027-01-01T12:00:00">' + "".join(f'<a href="https://www.ysscores.com/ar/championship/{c}/X" class="champ-title"></a><div class="mb-row-shell"><a href="https://www.ysscores.com/ar/match/{i}/x" home_name="أ" away_name="ب"><b class="match-date">04:30<i>م</i></b>' for c, i in ((7167, 1), (999, 2)))
sg = info.S.get; info.S.get = lambda *a, **k: H; eq([r[3:] for r in info.ys_list()], [(990, "7167", "2027-01-01"), (990, "999", "2027-01-01")]); info.S.get = sg
Z = dt.timezone(dt.timedelta(hours=4)); now = dt.datetime(2026, 12, 29, 20, 0, tzinfo=Z)
g = lambda i, mins, st="NS", ch=("jo",), com=None: {"id": i, "mins": mins, "status": st, "channels": list(ch), "com": com}
eq(channels.due({"date": "2026-12-29", "matches": [g("بعد ساعة", 1260, com={"jo": "x"}), g("بعد أربع", 1441), g("جارية ناقصة", 1140, "LIVE"), g("جارية كاملة", 1140, "LIVE", com={"jo": "x"}), g("خالصة", 1190, "FT")]}, now), {"بعد ساعة", "جارية ناقصة"})
eq(info.tied("محمد الشامسي (أبوظبي HD1) / عمر الطنيجي (دبي HD1)"), ({"ad1": "محمد الشامسي", "dx1": "عمر الطنيجي"}, []))
eq(info.tied("موسى عيد (الشارقة الرياضية 1)"), ({"shj": "موسى عيد"}, [])); eq(info.tied("نوفل باشي"), ({}, ["نوفل باشي"])); eq(info.tied("غير معلن (دبي HD1)"), ({}, [])); eq(info.tied(""), ({}, []))
def busy(a, b, votes, com=None):
    M = [{"id": "a", "mins": 1015, "channels": a, "com": com or {}}, {"id": "b", "mins": 1015, "channels": b}]; info.fix_busy(M, votes, {"ad": 1, "dx": 1}); return M[0]["channels"], M[0]["com"], M[1]["channels"]
eq(busy(["ad1", "dx1"], ["ad2", "dx1"], {("a", "dx1"): 1, ("b", "dx1"): 2}, {"dx1": "x"}), (["ad1", "dx"], {"dx": "x"}, ["ad2", "dx1"]))   # الأكثر تأكيداً ياخذ الرقم
eq(busy(["dx1"], ["dx1"], {}), (["dx"], {}, ["dx"]))                      # تعادل: بلا رقم
eq(busy(["ad1"], ["ad2"], {}), (["ad1"], {}, ["ad2"])); eq(busy(["on"], ["on"], {}), (["on"], {}, ["on"]))
T = {"h": {"ar": "أ"}, "w": {"ar": "ب"}}; n = lambda i: {"id": i, "home": "h", "away": "w", "mins": 1015, "status": "NS"}
eq(len(info.differ([n("a"), n("b")], T, {"a": [{"ad1"}, {"ad1", "dx1"}], "b": [{"dx1"}, {"dx2"}]})), 2)   # رقمين لنفس المباراة، ورقم لمباراتين
eq(info.differ([n("a")], T, {"a": [{"ad1"}, {"ad1", "dx1"}, set()]}), [])
# مقال قنوات 365: نفس اليوم بأشكال الجدول اللي شفناها، والعمود نعرفه من عنوانه
tb = lambda *r: "<table>" + "".join("<tr>" + "".join(f"<td>{x}</td>" for x in c) + "</tr>" for c in r) + "</table>"
eq(info.rows365(tb(["المباراة", "التوقيت", "القناة الناقلة"], ["الاتحاد ضد التعاون", "07:00", "Thmanyah"])), [("الاتحاد", "التعاون", "Thmanyah")])
eq(info.rows365(tb(["المباراة", "الموعد", "القناة"], ["الميناء × الشرطة", "03:30", "Iraqi Sport HD"])), [("الميناء", "الشرطة", "Iraqi Sport HD")])
J = tb(["البطولة", "المباراة", "الموعد (بتوقيت القاهرة – EET )", "القناة الناقلة"], ["الدوري السعودي", "أبها × الفتح", "02:50", "قنوات ثمانية (Thmanyah)"], ["نيوم × الأهلي", "04:00", "ثمانية 2 (Thmanyah 2)"], ["كأس مصر", "الأهلي × بتروجت", "05:00", "أون سبورت 1 (ON Sport 1)"], ["الدوري الإنجليزي", "ليدز × إيفرتون", "10:00", "بي إن سبورتس 1 (beIN Sports HD 1)"])   # 1 يناير، والصف الثاني بطولته مدموجة
eq(info.rows365(J)[:2], [("أبها", "الفتح", "قنوات ثمانية (Thmanyah)"), ("نيوم", "الأهلي", "ثمانية 2 (Thmanyah 2)")])
eq(info.rows365(tb(["المباراة", "القناة", "المعلق"], ["أ × ب", "ثمانية 1", "فلان"])), [("أ", "ب", "ثمانية 1")]); eq(info.rows365(tb(["الفريق", "النقاط"], ["أ × ب", "3"])), [])
sg = info.S.get; U = "https://www.365scores.com/ar/news/magazine/القنوات-الناقلة-لمباريات-اليوم-الجمع-58/"
def art(t): info.S.get = lambda u, **k: f"<loc>{U}</loc><lastmod>2027-01-01T08:45:04+00:00" if "sitemap" in u else f"<h1>القنوات الناقلة لمباريات اليوم الجمعة 1 يناير 2027</h1>{t}"; info.HEALTH.clear(); return info.daily365({"date": "2027-01-01", "channels": dict.fromkeys(["t0", "t2", "on", "b1"], 1)})
eq([(x[2], x[3]) for x in art(J)], [(["t0"], True), (["t2"], True), (["on"], True), (["b1"], True)]); eq(info.HEALTH, [])
eq(art("<p>شكل يديد</p>"), []); eq(len(info.HEALTH), 1); info.S.get = sg   # لو تغيّر مرة ثانية ينبهنا
import json, tempfile, pathlib
info.CF = pathlib.Path(tempfile.mkdtemp()) / "c.json"; o = {"channels": {"dx1": 1, "dx2": 1, "ad1": 1}, "matches": [{"id": "a", "channels": ["ad1", "dx"], "com": {"ad1": "سالم علي"}}]}
info.CF.write_text(json.dumps({"a": {"channels": {"dx2": "محمد"}, "src": ["u1"]}})); eq(info.confirmed(o), 0)                        # مصدر واحد ما يكفي
info.CF.write_text(json.dumps({"a": {"channels": {"ad1": "سالم علي", "dx2": "محمد"}, "src": ["u1", "u2"]}})); eq(info.confirmed(o), 1); eq(o["matches"][0]["com"], {"ad1": "سالم علي", "dx2": "محمد"}); eq(info.confirmed(o), 0)
d = lambda ch, com: {"channels": {"t0": 1, "t1": 1, "jo": 1}, "matches": [{"id": "a", "channels": ch, "com": com, "yc": 1}]}
info.CF.write_text(json.dumps({"a": {"drop": ["t1", "t0"], "src": ["u1", "u2"]}})); o = d(["t1", "t0"], {"t1": "س", "t0": "ص"}); eq(info.confirmed(o), 1); eq(o["matches"][0], {"id": "a", "channels": ["na"]}); eq(info.confirmed(o), 0)   # نشيل قناة غلط
o = d(["t1", "jo"], {"t1": "س", "jo": "ص"}); info.confirmed(o); eq((o["matches"][0]["channels"], o["matches"][0]["com"]), (["jo"], {"jo": "ص"}))
sv = (info.ys_list, info.ys_league); info.ys_list = lambda: []; info.ys_league = lambda *a: []
o = {"date": "2026-12-30", "leagues": {"301": {"ar": "x"}}, "teams": T, "channels": {"ad1": 1, "ad2": 1, "dx1": 1}, "matches": [{**n("a"), "league": "301", "yc": 1, "channels": ["ad1"], "com": {"ad1": "محمد"}}]}
info.ys_apply(o, {"a": [["ad2", "dx1"]]}); eq((o["matches"][0]["channels"], o["matches"][0]["com"]), (["ad1", "dx1"], {"ad1": "محمد"}))   # المصدر الأول ساكت
si = info.ys_info; info.ys_list = lambda: [("u", "أ", "ب", 955)]; info.ys_info = lambda u, t=0: [("أبو ظبي الرياضية 1", "محمد الشامسي")]
o["matches"][0].update(channels=["na"]); [o["matches"][0].pop(k, None) for k in ("com", "yc")]; info.ys_apply(o, {}); eq(o["matches"][0].get("com"), {"ad1": "محمد الشامسي"}); info.ys_info = si   # الدوري الإماراتي من صفحة اليوم
info.ys_list, info.ys_league = sv; info.HEALTH.clear()
print("OK")
