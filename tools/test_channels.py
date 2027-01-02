#!/usr/bin/env python3
"""فحص قواعد القنوات والمعلقين بدون إنترنت: python3 tools/test_channels.py"""
import os, datetime as dt, info, channels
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
# الجداول الرسمية: عناوين وأوقات حقيقية من جدول دبي الرياضية (30 ديسمبر إلى 3 يناير) والكأس (1 يناير)
tt = info.title_teams
eq(tt("Al-Wasl vs Al-Nasr  UAE ADNOC Pro League 2026/27"), ("Al-Wasl", "Al-Nasr")); eq(tt("(Hatta vs Shabab Al-Ahli  ) UAE ADNOC Pro League 2026/27"), ("Hatta", "Shabab Al-Ahli"))
eq(tt("UAE Div.1 Football League 2026 – R15 - Thaid vs Bataeh"), ("Thaid", "Bataeh")); eq(tt("Gulf Champions League Al-Shabab (Oman) vs. Al-Duhail (Qatar)")[1], "Al-Duhail")
for x in ("Sharjah vs Al-Wasl (UAE Basketball League – R9)", "UAE Futsal League – R7 - Kalba vs Shabab Al-Ahli", "WASL BASKETBALL Al-Arabi (Qatar) × Al-Hikma (Lebanon)", "AMIR CUP Studio", "News"): eq(tt(x), None)
ms = lambda a: int(dt.datetime.fromisoformat(a + "+04:00").timestamp() * 1000)
dxj = lambda *r: json.dumps({"entries": [{"listings": [{"startTime": ms(a), "endTime": ms(b), "program": {"title": x}} for a, b, x in r]}]})
R = info.rows_dxb(dxj(("2026-12-30T16:55", "2026-12-30T18:55", "Shabab Al-Ahli vs Kalba (UAE ADNOC Pro League – R7)  2026/27"), ("2026-12-30T19:45", "2026-12-30T21:45", "Al-Jazira vs Bani Yas UAE ADNOC Pro League 2026/27"), ("2026-12-31T02:00", "2026-12-31T03:40", "Shabab Al-Ahli vs Kalba (UAE ADNOC Pro League – R7)  2026/27")), "dx1", "2026-12-30")
R += info.rows_dxb(dxj(("2026-12-30T16:40", "2026-12-30T18:35", "Corinthians vs Flamengo (Brazilian Football League – R8)"), ("2026-12-30T19:00", "2026-12-30T21:00", "Sharjah vs Al-Wasl (UAE Basketball League – R9)")), "dx2", "2026-12-30")
eq(R[0][:2], (1015, 1135)); ae = "@united arab emirates"
TO = {k: {"ar": k, "k": [e + ae]} for k, e in (("شباب الأهلي", "shabab ahli dubai"), ("كلباء", "ittihad kalba"), ("الوحدة", "wahda"), ("حتا", "hatta"), ("الجزيرة", "jazira"), ("بني ياس", "bani yas"))}
mo = lambda i, h, a, mn, ch, com=None, **k: {"id": i, "home": h, "away": a, "mins": mn, "status": "NS", "channels": ch, **({"com": com} if com else {}), **k}
def of(*M, rows=R, T=TO):
    so = info.official; info.official = lambda *a: rows; info.DIFFER.clear(); o = {"date": "2026-12-30", "teams": T, "matches": list(M), "channels": dict.fromkeys(["dx", "dx1", "dx2", "ad1", "k1", "k2", "k4"], 1)}
    try: info.apply_official(o); return [(m["channels"], m.get("com")) for m in o["matches"]], list(info.DIFFER)
    finally: info.official = so; info.DIFFER.clear()
eq(of(mo("a", "شباب الأهلي", "كلباء", 1015, ["na"])), ([(["dx1"], None)], []))                                                    # إعلان القناة يكفي بروحه
eq(of(mo("a", "كلباء", "شباب الأهلي", 1015, ["ad1", "dx"], {"dx": "عبدالحميد الجسمي"}, yc=1)), ([(["ad1", "dx1"], {"dx1": "عبدالحميد الجسمي"})], []))   # الشبكة بلا رقم تاخذ رقمها ومعلقها معها
x = of(mo("a", "شباب الأهلي", "كلباء", 1015, ["dx2"], yc=1)); eq((x[0], len(x[1])), ([(["dx2"], None)], 1))                       # مصدر ثاني يقول غيره: ما نبدل، ننبه
eq(of(mo("a", "شباب الأهلي", "كلباء", 1015, ["dx2"], yc=1, ofc=["dx2"])), ([(["dx1"], None)], []))                                # القناة نفسها غيّرت جدولها
x = of(mo("w", "الوحدة", "حتا", 1015, ["ad1", "dx"], yc=1)); eq((x[0], len(x[1])), ([(["ad1", "dx"], None)], 1))                   # خطأ 30 ديسمبر: كان ينصاد
eq(of(mo("w", "الوحدة", "حتا", 1015, ["ad1", "dx1"], yc=1), mo("a", "شباب الأهلي", "كلباء", 1015, ["na"]))[0], [(["ad1", "dx"], None), (["dx1"], None)])   # الرقم لصاحبه
eq(of(mo("a", "شباب الأهلي", "كلباء", 1100, ["na"]))[0], [(["na"], None)])                                                        # وقت غير: ما ناخذها
eq(of(mo("w", "الوحدة", "حتا", 1015, ["dx1"], yc=1), rows=[]), ([(["dx1"], None)], []))                                            # الجدول ما انقرا: ما نغيّر شي
K = [x for c in ("k1", "k4") for x in info.rows_kas(json.dumps([{"name": "AMIR CUP Studio", "start_time": "2027-01-01 15:45:00", "end_time": "2027-01-01 16:15:00"}, {"name": "AMIR CUP Mesaimeer VS Muaither", "start_time": "2027-01-01 16:15:00", "end_time": "2027-01-01 18:30:00"}, {"name": "AMIR CUP Al-Kharaitiyat VS AL-Waab", "start_time": "2027-01-01 19:00:00", "end_time": "2027-01-01 21:00:00"}]), c, "2027-01-01")]
TK = {k: {"ar": k, "k": [e + "@qatar"]} for k, e in (("معيذر", "muaither"), ("مسيمير", "mesaimeer"), ("الخريطيات", "kharitiyath"), ("الوعب", "waab"))}
eq(of(mo("a", "معيذر", "مسيمير", 1035, ["na"]), mo("b", "الخريطيات", "الوعب", 1200, ["na"]), rows=K, T=TK), ([(["k1"], None), (["k1"], None)], []))   # توقيت الدوحة، والأرض والضيف مقلوبين، والبث مكرر على 1 و4
so, sg = info.S.get, info.HEALTH[:]; info.HEALTH.clear(); info.S.get = lambda *a, **k: "{}"; eq(info.official(dt.datetime.now(Z).date().isoformat()), []); eq(len(info.HEALTH) >= 1, True); info.S.get = so; info.HEALTH[:] = sg   # تغيّر شكل الجدول: ينبهنا
info.CF.write_text(json.dumps({"a": {"channels": {"dx2": "محمد"}, "official": True, "src": ["u1"]}})); o = {"channels": {"dx2": 1}, "matches": [{"id": "a", "channels": ["na"]}]}; eq(info.confirmed(o), 1); eq((o["matches"][0]["channels"], o["matches"][0].get("com")), (["dx2"], None))   # جدول القناة يكفي للقناة، مب للمعلق
# دليل أبوظبي الرياضية (2 يناير): يكتب الدوري بلا أسماء الفرق، فنعرف المباراة من وقتها ومن الاستوديو قبلها
U = lambda i, mn, lg="301", ch=("na",), **k: {"id": i, "home": "h", "away": "w", "mins": mn, "status": "NS", "league": lg, "channels": list(ch), **k}
G = [(960, 1015, "Studio: ADNOC Pro League 2026-2027", "ad1"), (1015, 1135, "ADNOC Pro League 2026-2027", "ad1"), (1135, 1185, "Studio: ADNOC Pro League 2026-2027", "ad1"), (1185, 1305, "ADNOC Pro League 2026-2027", "ad1"),
     (960, 1015, "Studio: ADNOC Pro League 2026-2027", "ad2"), (1015, 1135, "ADNOC Pro League 2026-2027", "ad2"), (570, 690, "ADNOC Pro League 2026-2027", "ad1")]
eq(info.ad_slots([U("a", 1015), U("b", 1015), U("c", 1185), U("d", 570)], G), {"a": "ad", "b": "ad", "c": "ad1"})      # ما نخمّن الرقم، والإعادة الصبح بلا استوديو ما تنحسب
eq(info.ad_slots([U("a", 1015), U("b", 1015), U("x", 1015)], G), {}); eq(info.ad_slots([U("a", 1015), U("b", 1015)], G[:4]), {})   # ثلاث مباريات أو قناة وحدة لمباراتين: ما نعرف أي وحدة
def sp(*M, rows=G, T=T):
    so = info.splay; info.splay = lambda *a: rows; info.DIFFER.clear(); o = {"date": "2027-01-02", "teams": T, "matches": list(M), "channels": dict.fromkeys(["ad", "ad1", "ad2", "dx1"], 1)}
    try: info.apply_splay(o); return [m["channels"] for m in o["matches"]], len(info.DIFFER)
    finally: info.splay = so; info.DIFFER.clear()
eq(sp(U("a", 1015, ch=["ad2"]), U("b", 1015, ch=["dx1"]), U("c", 1185, ch=["ad"])), ([["ad2"], ["dx1", "ad"], ["ad1"]], 0)); eq(sp(U("c", 1185, ch=["ad2"])), ([["ad2"]], 1))   # رقم من مصدر ثاني ما ينتبدل، وينبهنا
# الترتيب: وقت المصدر الأول غلط (20:00) فما نعرف القناة، وعقب ما يتصلح (19:45) نعرفها
eq(sp(U("c", 1200, ch=["dx1"])), ([["dx1"]], 0)); src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "verify.py"), encoding="utf-8").read(); assert src.index('m["mins"] = int(new)') < src.index("info.after_times(out)") < src.index("# تنبيهات")
_s = info.splay; info.splay = lambda *a: G; o = {"date": "2027-01-02", "teams": T, "matches": [U("c", 1185, ch=["dx1"])], "channels": {"ad1": 1, "dx1": 1}}; info.after_times(o); info.splay = _s; eq(o["matches"][0]["channels"], ["dx1", "ad1"])
# 2 يناير: «الوطنية 2 (يوتل سات)» للمرسى و«الوطنية 2» للباجي في نفس الوقت، وكنا نكتبهم نفس القناة
o = {"channels": {}}; tn, eu = info.ys_code("الوطنية 2", o), info.ys_code("الوطنية 2 (يوتل سات)", o); assert tn != eu
eq([o["channels"][c][0] for c in (tn, eu)], ["الوطنية 2", "الوطنية 2 (يوتل سات)"]); eq(info.ys_code(o["channels"][eu][0], o), eu); eq(info.ys_code("الوطنية 2 (نايل سات)", o), tn)
eq(info.one_sat([tn, eu], [eu], o), [eu]); eq(info.one_sat([tn, eu], [tn], o), [tn]); eq(info.one_sat([tn, eu], [tn, eu], o), [tn, eu]); eq(info.one_sat([tn, "na"], [], o), [tn, "na"])
_l, _i = info.ys_list, info.ys_info; info.ys_list = lambda: [("u", "المرسى", "الملعب التونسي", 1020)]; info.ys_info = lambda u, t=0: [("الوطنية 2 (يوتل سات)", "غير مدرج")]
o.update(date="2027-01-02", teams={"h": {"ar": "المرسى"}, "a": {"ar": "الملعب التونسي"}}, leagues={"l": {"ar": "دوري تجربة"}}, matches=[{"id": "m", "mins": 1020, "home": "h", "away": "a", "league": "l", "status": "NS", "channels": [tn], "yc": 1}])
info.ys_apply(o, {"m": [[tn]]}); eq(o["matches"][0]["channels"], [eu]); info.ys_list, info.ys_info = _l, _i   # القديمة المحفوظة تتبدل بروحها
# إبراهيم، 1 يناير: «اعرض كل المباريات حتى لو القنوات مب معلنة». 5 مباريات سورية بدت 4:00 وما طلعت إلا 4:10 لأن قناتها ما كانت معروفة
import build
fd, pd, others = build.S.fs_day, build.S.pinned_day, (build.S.yk_day, build.S.espn_day)
N = ["SYRIA: Premier League", "ENGLAND: Championship", "KUWAIT: Division 1", "ENGLAND: Premier League", "JORDAN: Division 9"]
build.S.fs_day = lambda *a, **k: [{"fs_comp": c} for c in N]; build.S.pinned_day = lambda *a: []; build.S.yk_day = build.S.espn_day = lambda *a: []
L = build.league_table({"leagues": build.CFG_L, "fs_channels": {"KUWAIT": ["kw"]}}); eq([m["fs_comp"] for m in build.collect("2027-01-01", L, None)[-1]], N)
eq(L["fs:KUWAIT: Division 1"]["channels"], ["na"])   # وما نخمّن قناة الدولة على الدرجة الأولى
# إبراهيم، 1 يناير: «ماننقل الا الدوريات والبطولات والكووس الي تخص الفريق الاول»، و«هي شيله» لدوري الدرجة الثانية السعودي
import json, tempfile, pathlib, audit
PG = "".join(f'<h4>{c}</h4><span>17:00</span>{t} <a href="/match/m{i}/?s=2" class="sched">-:-</a><br />' for i, (c, t) in enumerate([
    ("SAUDI ARABIA: Division 2", "Al Ain - Wej"), ("SAUDI ARABIA: Division 2 - Play Offs", "Al Ain - Wej"), ("SAUDI ARABIA: Division 1", "Al Oruba - Abha"), ("EGYPT: U21 League", "A - B"), ("EGYPT: Reserve League", "A - B"),
    ("WORLD: Friendly International", "Spain U21 - Italy U21"), ("WORLD: Friendly International", "Spain W - Italy W"), ("WORLD: Friendly International", "Spain - Italy"), ("ASIA: Olympic Games", "Iraq - Japan"), ("ARGENTINA: Liga Profesional", "Boca Juniors - River Plate")]))
_g, _d, _s = build.S.get, build.S.DATA, build.S.SRC; tmp = pathlib.Path(tempfile.mkdtemp()); (tmp / "fs_2027-01-02.html").write_text(PG); build.S.get = lambda *a, **k: PG; build.S.DATA = build.S.SRC = tmp
FC = json.load(open(build.DATA / "fs_comps.json")); r = fd("2027-01-02", FC, dt.date(2027, 1, 1), build.ARAB_PREFIXES)
eq([(m["fs_comp"], m["home"]["en"]) for m in r], [("SAUDI ARABIA: Division 1", "Al Oruba"), ("WORLD: Friendly International", "Spain"), ("ARGENTINA: Liga Profesional", "Boca Juniors")])
for k, c in audit.C365.items(): assert k[0] == "_" or c in FC, c   # بطولة في 365 مفتاحها مب عندنا توقف المقارنة كلها
# إبراهيم، 1 يناير: «ليش في اندية شعاراتها ناقصة». التنبيه يطلع قبل يوم المباراة
eq(audit.bare([{"ar": "Al Safa", "logo": ""}, {"ar": "الوحدة", "logo": "x.png"}, {"ar": "كيهيدي", "logo": ""}], " يوم 2027-01-04"), ["أندية اسمها بالإنجليزي يوم 2027-01-04، أضفها في ar_names.json: Al Safa", "أندية بلا شعار يوم 2027-01-04، أضف شعارها في logo_fix.json: Al Safa، كيهيدي"])
eq(audit.bare([{"ar": "الوحدة", "logo": "x.png"}], ""), [])
build.S.pinned_day = lambda *a: []; build.S.espn_logo = build.S.fl_logo = build.S.wiki_logo = lambda *a, **k: ""; _gm = info.games, info.en_names; info.games = lambda *a: {"games": []}; info.en_names = lambda *a: {}
f = audit.faces("2027-01-02", r); assert all("يوم 2027-01-02" in x for x in f), f; print("الأيام الياية:", f)
info.games, info.en_names = _gm; build.S.get, build.S.DATA, build.S.SRC = _g, _d, _s
build.S.fs_day, build.S.pinned_day, (build.S.yk_day, build.S.espn_day) = fd, pd, others
print("OK")
