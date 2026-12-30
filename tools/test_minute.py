#!/usr/bin/env python3
"""فحص دقيقة المباراة والوقت الضايع بدون إنترنت: python3 tools/test_minute.py"""
import sources as S
eq = lambda a, b: (_ for _ in ()).throw(AssertionError(f"{a} != {b}")) if a != b else None
def play(reads):
    """[(دقيقة القراءة, نص المصدر)] ← آخر mn"""
    mn = None
    for t, tm in reads: mn = S.extra(S.minute(tm, t * 60), mn)
    return mn
now = lambda mn, t: (mn[0], mn[2] + t - mn[1] // 60) if len(mn) > 2 else mn[0]   # اللي يكتبه التطبيق عند الدقيقة t
eq(now(play([(100, "87'"), (105, "90+")]), 105), (90, 2))
eq(now(play([(100, "87'"), (105, "90+"), (110, "90+")]), 110), (90, 7))
eq(now(play([(100, "43'"), (105, "45+'")]), 105), (45, 3))
eq(now(play([(100, "90'"), (103, "90+")]), 103), (90, 3))
eq(play([(105, "90+")]), [90, 104 * 60])                      # ما في قراءة قبلها: بدون رقم
eq(play([(105, "90+"), (110, "90+")]), [90, 109 * 60])        # ولا نبدأ العد من نص الوقت الضايع
eq(play([(80, "70'"), (105, "90+")]), [90, 104 * 60])         # قراءة قديمة
eq(play([(100, "88'"), (105, "Half Time")]), [0, 105 * 60])
eq(play([(100, "50'")]), [50, 6000])
eq(play([(100, "89'"), (100.5, "90+")])[2], 0)
import added
def g(mn, disp, n=None):
    m = {"status": "LIVE", "mn": mn}; added.put(m, {"gameTimeDisplay": disp, **({"addedTime": n} if n else {})}, 6000); return m["mn"]
eq(g([45, 5940, 1], "45+3'", 6.0), [45, 5940, 2, 6])          # 45+3 من 6، مثل بريزبن × بيرث 30 ديسمبر
eq(g([44, 6000], "45+1'"), [45, 5940, 0])                     # بعده ما أعلن
eq(g([45, 5940, 1, 6], "45+3'"), [45, 5940, 2, 6])
eq(g([90, 5940], "45+3'", 6.0), [90, 5940])
eq(g([90, 5940], "90'", None), [90, 5940])
eq(S.extra([90, 6240, 1], [90, 5940, 2, 6]), [90, 6240, 7, 6])
eq([added.near({"status": "LIVE", "mn": x}) for x in ([44, 0], [50, 0], [0, 0], [90, 0])], [True, False, False, True])
print("OK")
