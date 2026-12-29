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
print("OK")
