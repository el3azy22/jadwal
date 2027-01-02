#!/usr/bin/env python3
"""فحص البوابة بدون إنترنت: python3 tools/test_gate.py. كل غلطة صارت لها تجربة هني، عشان ما تتكرر"""
import copy, gate
eq = lambda a, b: (_ for _ in ()).throw(AssertionError(f"{a} != {b}")) if a != b else None
COMPS = {"SAUDI ARABIA: Saudi Professional League": ["دوري روشن السعودي", "arab", 0, 9, "307", 1], "LIBYA: Premier League": ["الدوري الليبي الممتاز", "arab", 0, 3, None, 1], "UNITED ARAB EMIRATES: UAE League": ["دوري أدنوك", "arab", 0, 9, "301", 1], "TUNISIA: Ligue Professionnelle 1": ["الرابطة التونسية", "arab", 0, 5, None, 1]}
LG = {"307": "دوري روشن السعودي", "fs:LIBYA: Premier League": "الدوري الليبي الممتاز", "301": "دوري أدنوك", "39": "الدوري الإنجليزي", "fs:TUNISIA: Ligue Professionnelle 1": "الرابطة التونسية"}
CH = {c: [n] for c, n in (("t0", "ثمانية"), ("t1", "ثمانية 1"), ("t2", "ثمانية 2"), ("ad", "أبوظبي الرياضية"), ("ad1", "أبوظبي الرياضية 1"), ("dx1", "دبي الرياضية 1"), ("b1", "beIN SPORTS 1"), ("bn", "beIN SPORTS"), ("k1", "الكأس 1"), ("tod", "TOD"), ("na", "—"))}
def m(i, lg, h, a, mins, ch, com=None, st="NS", sc=None, **k): return {"id": i, "league": lg, "home": h, "away": a, "mins": mins, "channels": list(ch), "status": st, "score": sc, "cf": 2, **({"com": com} if com else {}), **k}
def day(*M, date="2027-01-01"): return {"date": date, "teams": {x: {"ar": x.split("@")[0]} for g in M for x in (g["home"], g["away"])}, "leagues": {k: {"ar": v} for k, v in LG.items()}, "channels": CH, "matches": list(M)}
def go(d, prev=None, now=0, conf=None, rights=None, **k):
    raw = copy.deepcopy(d); o, h = gate.check(d, prev, now, conf or {}, rights or {}, COMPS, **k); eq(d, raw); return {x["id"]: x for x in o["matches"]}, [(x["rule"], x["id"]) for x in h]
LY = "fs:LIBYA: Premier League"; TN = "fs:TUNISIA: Ligue Professionnelle 1"
# 1 يناير: قناتين سعوديات ومعلقينهم على الاتحاد × الوطن الليبية
x, h = go(day(m("ly", LY, "الاتحاد", "الوطن", 1050, ["t1", "t0"], {"t1": "خالد", "t0": "مشاري"}), m("sa", "307", "نيوم", "الأهلي", 1080, ["t2"], {"t2": "خالد"})))
eq((x["ly"]["channels"], "com" in x["ly"], x["sa"]["com"]), (["na"], False, {"t2": "خالد"})); eq(h, [("rights", "ly")] * 2)
eq(go(day(m("tn", TN, "أ", "ب", 900, ["k1"])), rights={"الرابطة التونسية": ["k"]})[1], [])                       # حق معروف
eq(go(day(m("tn", TN, "أ", "ب", 900, ["k1"])), conf={"tn": {"channels": {"k1": ""}}})[1], [])                     # مؤكدة بيدنا
eq(go(day(m("tn", TN, "أ", "ب", 900, ["k1"], ofc=["k1"])))[1], [])                                                # من جدول القناة نفسها
eq(go(day(m("e", "39", "أ", "ب", 900, ["b1", "tod"]), m("ly", LY, "ج", "د", 900, ["bn"])))[1], [])                # الشبكات العربية العامة ما تنمنع
# 23 ديسمبر: أبوظبي 1 لمباراتين في نفس الوقت
x, h = go(day(m("a", "301", "حتا", "يونايتد", 1000, ["ad1"], {"ad1": "س"}), m("b", "301", "كلباء", "بني ياس", 1015, ["ad1"], {"ad1": "ص"})))
eq((x["a"]["channels"], x["a"]["com"], x["b"]["channels"]), (["ad"], {"ad": "س"}, ["ad"])); eq(len(h), 2)
x, h = go(day(m("a", "301", "حتا", "يونايتد", 1000, ["ad1"], ofc=["ad1"]), m("b", "301", "كلباء", "بني ياس", 1015, ["ad1"]))); eq((x["a"]["channels"], x["b"]["channels"]), (["ad1"], ["ad"]))   # الرقم لصاحبه
eq(go(day(m("a", "301", "حتا", "يونايتد", 1000, ["ad1"]), m("b", "301", "كلباء", "بني ياس", 1180, ["ad1"])))[1], [])   # ورا بعض: عادي
# 25 ديسمبر: نفس المعلق لمباراتين
x, h = go(day(m("a", "301", "أ", "ب", 900, ["ad1"], {"ad1": "عبد الله"}), m("b", "39", "ج", "د", 930, ["b1"], {"b1": "عبدالله"}))); eq(("com" in x["a"], "com" in x["b"], x["a"]["channels"]), (False, False, ["ad1"]))
# 19 ديسمبر: «انتهت» قبل ما تبدا. 20 ديسمبر: «انتهت» بعد 52 دقيقة
x, h = go(day(m("a", "39", "أ", "ب", 1100, ["b1"], st="FT", sc=[2, 0])), now=185); eq((x["a"]["status"], x["a"]["score"], h), ("NS", None, [("early", "a")]))
x, h = go(day(m("a", "39", "أ", "ب", 1100, ["b1"], st="FT", sc=[0, 3])), now=1152); eq((x["a"]["status"], x["a"]["score"]), ("LIVE", [0, 3]))
eq(go(day(m("a", "39", "أ", "ب", 1100, ["b1"], st="FT", sc=[0, 3])), now=1206)[1], [])
# 2 يناير: الظفرة × عجمان مرتين
x, h = go(day(m("a", "301", "الظفرة", "عجمان", 1015, ["na"], cf=4), m("b", "301", "الظفرة", "عجمان", 1200, ["na"], cf=1))); eq((list(x), h), (["a"], [("twice", "b")]))
# المصادر طاحت: ما ينزل جدول فاضي ولا ناقص
P = day(*[m(str(i), "39", f"أ{i}", f"ب{i}", 900 + i, ["na"]) for i in range(10)])
eq([(len(x), h[0][0]) for x, h in (go(day(), P), go(day(), P, late=True), go(day(*P["matches"][:3]), P), go(day(*P["matches"][:3]), P, late=True))], [(10, "file"), (10, "file"), (10, "file"), (3, "file")])
bad = day(m("a", "39", "أ", "ب", 900, ["zz"])); eq(len(go(bad, P)[0]), 10)
eq(go(day(), {**P, "date": "2026-12-31"})[0], {})                                                                 # يوم يديد بلا مباريات: عادي
eq(go(day(*P["matches"][:9]), P)[1], [("gone", "9")]); eq(go(day(*P["matches"][:9]), P, now=1000)[1], [])
eq("cs" in go(day(m("a", "39", "أ", "ب", 900, ["b1"], cs={"b1": 1})))[0]["a"], False)
# التأكيد، والمصدر الساكت (1 يناير: مقال 365 زاد عموداً وطلع فاضي)
n, one = gate.trust(day(m("a", "39", "أ", "ب", 900, ["b1", "tod"], cs={"b1": 2}), m("b", "39", "ج", "د", 900, ["b1"], cs={"b1": 1}), m("c", "39", "ه", "و", 900, ["b1"], g=["b1"]), m("d", "39", "ز", "ح", 900, ["na"])), 0, {}); eq((n, len(one)), (2, 1))
L = {"أ": {"2026-12-28": 9, "2026-12-29": 7, "2026-12-30": 8, "2027-01-01": 0}, "ب": {"2026-12-28": 0, "2026-12-29": 0, "2026-12-30": 0, "2027-01-01": 0}}; eq(len(gate.silent(L, "2027-01-01")), 1)
# 2 يناير 2027: كأس الرابطة البرتغالية مكتوبة في المصدر «League Cup»، فانرمى نصف النهائي. وبطولات ثانية بنفس الاسم ما تختلط
import json, sources as S
C = json.load(open(S.DATA / "fs_comps.json"))
eq([S.fs_comp(h, C) for h in ("PORTUGAL: League Cup", "PORTUGAL: Liga Portugal 2", "EGYPT: League Cup", "ASIA: AFC Champions League - League phase", "WORLD: FIFA Arab Cup")],
   ["PORTUGAL: Taça da Liga", "PORTUGAL: Liga Portugal 2", "EGYPT: League Cup", "ASIA: AFC Champions League Elite", "WORLD: Arab Cup"])
# الدوري المكسيكي: «Liga MX - Clausura». والدرجات الأقل ما تدخل معاه
eq([S.fs_comp(h, C) for h in ("MEXICO: Liga MX - Clausura", "MEXICO: Liga MX - Apertura - Play Offs", "MEXICO: Liga Premier Serie A", "MEXICO: Primera Premier", "SPAIN: Primera RFEF - Group 1")],
   ["MEXICO: Liga MX", "MEXICO: Liga MX", "MEXICO: Liga Premier Serie A", "MEXICO: Primera Premier", "SPAIN: Primera RFEF - Group 1"])
print("OK")
