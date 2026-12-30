#!/usr/bin/env python3
"""الوقت الضايع اللي أعلنه الحكم، من 365 (طلب واحد لكل المباريات، وبس لو عندنا مباراة عند نهاية شوط).
m["mn"] = [90, الوقت, كم مر من الوقت الضايع, كم أعلن الحكم]. المباراة اللي ما نلقاها أو ما أُعلن وقتها تبقى مثل ما هي."""
import re, datetime as dt
import info, verify
ENDS = (45, 90, 105, 120)
def near(m): return m["status"] == "LIVE" and bool(m.get("mn")) and any(e - 2 <= m["mn"][0] <= e for e in ENDS)
def put(m, g, at):
    x = re.match(r"(\d+)\+(\d+)", g.get("gameTimeDisplay") or "")
    if not x or int(x[1]) not in ENDS or abs(m["mn"][0] - int(x[1])) > 2: return   # شوط ثاني = مب نفس اللحظة
    n = int(g.get("addedTime") or 0) or (m["mn"][3] if len(m["mn"]) > 3 else 0)
    m["mn"] = [int(x[1]), at - 60, int(x[2]) - 1] + ([n] if 0 < n <= 30 else [])
def run(d, now):
    L = [m for m in d["matches"] if near(m)]
    if not L: return
    t0 = dt.datetime.fromisoformat(d["date"] + "T00:00:00+04:00"); EN = info.en_names(d["date"])
    rows = [(dt.datetime.fromisoformat(g["startTime"]), [h["name"], EN.get(h["id"])], [a["name"], EN.get(a["id"])], g)
            for g in info.games(d["date"])["games"] if g["statusGroup"] == 3 for h, a in [(g["homeCompetitor"], g["awayCompetitor"])]]
    for m in L:
        r = verify.find(m, d["teams"], [x for x in rows if abs((x[0] - t0).total_seconds() / 60 - m["mins"]) <= 180], t0)
        if r: put(m, r[1], int(now.timestamp()))
