#!/usr/bin/env python3
"""تحديث النتائج والحالة فقط (سريع، بدون شعارات ولا ملاعب ولا قنوات): python3 live.py
يشتغل كل ~10 دقايق وقت المباريات. لو ما في مباراة جارية أو قريبة يطلع بدون أي كتابة.
قواعد: المنتهية ما ترجع جارية، والنتيجة المعروفة ما تنمسح، ولا تنضاف مباراة جديدة (هذا شغل build.py)."""
import json, sys, datetime as dt
import sources as S, build as B

def due(d, now):
    t0 = dt.datetime.fromisoformat(d["date"] + "T00:00:00+04:00")
    return [m for m in d["matches"] if m["status"] not in ("FT", "PST") and -5 <= (now - t0).total_seconds() / 60 - m["mins"] <= 240]

def main(now=None):
    f = B.DATA / "today.json"; d = json.load(open(f)); now = now or dt.datetime.now(B.TZ)
    w = due(d, now)
    if not w: print("live: ما في مباراة جارية"); return False
    S.MAX_TTL = 60
    cfg = json.load(open(B.DATA / "config.json")); L = B.league_table(cfg); teams = B.Teams(cfg)
    rows = [r for r in B.merge(B.collect(d["date"], L, None), teams)]
    t0 = dt.datetime.fromisoformat(d["date"] + "T00:00:00+04:00"); n = 0; miss = []
    for m in d["matches"]:
        c = [r for r in rows if r["league"] == m["league"] and (m["home"] == r["h"] or m["away"] == r["a"] or any(v and v == m.get(k) for k, v in (("es", r["sids"].get("es")), ("yk", r["sids"].get("yk")))))
             and abs((r["dt"] - t0).total_seconds() / 60 - m["mins"]) <= 180]
        if not c:
            if m in w: miss.append(m["id"])
            continue
        r = max(c, key=lambda r: (m["home"] == r["h"]) + (m["away"] == r["a"])); b = (m["status"], m.get("score"), m.get("pens"))
        sc = r["reg"] if r.get("pens") and r["reg"] else r["score"]
        if m["status"] == "FT" and r["status"] != "FT": continue
        if r["status"] == "NS" and m["status"] != "NS": continue
        m["status"] = r["status"]; m["score"] = sc or m.get("score")
        if r.get("mn") and m["status"] == "LIVE": m["mn"] = S.extra(r["mn"], m.get("mn"))
        else: m.pop("mn", None)
        if r.get("pens") and r["status"] == "FT": m["pens"] = r["pens"]
        n += b != (m["status"], m.get("score"), m.get("pens"))
    try:
        import added; added.run(d, now)   # كم دقيقة أعلن الحكم
    except Exception as e: print("added:", repr(e))
    d["built"] = now.isoformat(timespec="minutes")
    for p in (f, B.DATA / f"day_{d['date']}.json"): json.dump(d, open(p, "w"), ensure_ascii=False)
    print(f"live: {len(w)} مباراة في وقتها، تغيّر {n}" + (f"، بلا مصدر الآن: {miss}" if miss else "")); return True

if __name__ == "__main__": main()
