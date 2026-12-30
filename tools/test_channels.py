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
import json, tempfile, pathlib
info.CF = pathlib.Path(tempfile.mkdtemp()) / "c.json"; o = {"channels": {"dx1": 1, "dx2": 1, "ad1": 1}, "matches": [{"id": "a", "channels": ["ad1", "dx"], "com": {"ad1": "سالم علي"}}]}
info.CF.write_text(json.dumps({"a": {"channels": {"dx2": "محمد"}, "src": ["u1"]}})); eq(info.confirmed(o), 0)                        # مصدر واحد ما يكفي
info.CF.write_text(json.dumps({"a": {"channels": {"ad1": "سالم علي", "dx2": "محمد"}, "src": ["u1", "u2"]}})); eq(info.confirmed(o), 1); eq(o["matches"][0]["com"], {"ad1": "سالم علي", "dx2": "محمد"}); eq(info.confirmed(o), 0)
sv = (info.ys_list, info.ys_league); info.ys_list = lambda: []; info.ys_league = lambda *a: []
o = {"date": "2026-12-30", "leagues": {"301": {"ar": "x"}}, "teams": T, "channels": {"ad1": 1, "ad2": 1, "dx1": 1}, "matches": [{**n("a"), "league": "301", "yc": 1, "channels": ["ad1"], "com": {"ad1": "محمد"}}]}
info.ys_apply(o, {"a": [["ad2", "dx1"]]}); eq((o["matches"][0]["channels"], o["matches"][0]["com"]), (["ad1", "dx1"], {"ad1": "محمد"}))   # المصدر الأول ساكت
si = info.ys_info; info.ys_list = lambda: [("u", "أ", "ب", 955)]; info.ys_info = lambda u, t=0: [("أبو ظبي الرياضية 1", "محمد الشامسي")]
o["matches"][0].update(channels=["na"]); [o["matches"][0].pop(k, None) for k in ("com", "yc")]; info.ys_apply(o, {}); eq(o["matches"][0].get("com"), {"ad1": "محمد الشامسي"}); info.ys_info = si   # الدوري الإماراتي من صفحة اليوم
info.ys_list, info.ys_league = sv; info.HEALTH.clear()
print("OK")
