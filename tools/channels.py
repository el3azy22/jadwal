#!/usr/bin/env python3
"""القنوات والمعلقون للمباريات القريبة بس: python3 channels.py
يشتغل كل لفة (5 إلى 10 دقايق) بين البناءات الكاملة، لأن القناة والمعلق يتبدلون في آخر الساعات (طلب إبراهيم 29 ديسمبر: «بقوة وأول بأول»).
- مباراة تبدا خلال 3 ساعات، أو بدت من أقل من 20 دقيقة.
- مباراة جارية وبعدها ناقصها قناة أو معلق.
الباقي يكفيه البناء الكامل كل ساعة. القواعد نفسها في info.py: ما نخمّن شي."""
import json, datetime as dt
import build as B, info

lacks = lambda m: not [c for c in m["channels"] if c not in ("na", "tod")] or not (m.get("com") or m.get("cm"))
def due(d, now):
    t0 = dt.datetime.fromisoformat(d["date"] + "T00:00:00+04:00"); out = set()
    for m in d["matches"]:
        x = (now - t0).total_seconds() / 60 - m["mins"]   # كم دقيقة من بدايتها
        if m["status"] not in ("FT", "PST") and (-180 <= x <= 20 or 20 < x <= 150 and lacks(m)): out.add(m["id"])
    return out

def main(now=None):
    f = B.DATA / "today.json"; d = json.load(open(f)); now = now or dt.datetime.now(B.TZ); ids = due(d, now)
    if not ids: print("channels: ما في مباراة قريبة"); return 0
    n = info.ys_apply(d, ids=ids, ttl=480) + info.apply_splay(d, ids, 1200) + info.apply_official(d, ids, 1200) + info.confirmed(d)
    if n:
        d["built"] = now.isoformat(timespec="minutes")
        for p in (f, B.DATA / f"day_{d['date']}.json"): json.dump(d, open(p, "w"), ensure_ascii=False)
    print(f"channels: {len(ids)} مباراة قريبة، تغيّر {n}"); return n

if __name__ == "__main__": main()
