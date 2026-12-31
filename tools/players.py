#!/usr/bin/env python3
"""أسماء لاعبين فرق اليوم وباكر بالعربي، لإشعارات الأهداف (server/): python3 players.py <اليوم> ← data/players.json
مصدر الأهداف يعطي الاسم باللاتيني (R. Rabia)، و365 عندها قائمة كل فريق بالاسمين (rami-rabia ← رامي ربيعة). هني نكتب القائمة بس، والسيرفر يطابق ولو شك ما يكتب اسماً.
القوائم نحفظها 5 أيام في data/squads.json."""
import json, re, sys, datetime as dt
import sources as S, info, verify
DATA = S.DATA; F = DATA / "squads.json"

def ids(d):
    """{فريقنا: رقمه في 365} لمباريات اليوم"""
    day = d["date"]; t0 = dt.datetime.fromisoformat(day + "T00:00:00+04:00"); EN = info.en_names(day); rows = []
    for g in info.games(day)["games"]:
        h, a = g["homeCompetitor"], g["awayCompetitor"]; t = dt.datetime.fromisoformat(g["startTime"])
        for x, y in ((h, a), (a, h)): rows.append((t, [x["name"], EN.get(x["id"])], [y["name"], EN.get(y["id"])], (x["id"], y["id"])))
    out = {}
    for m in d["matches"]:
        r = verify.find(m, d["teams"], [x for x in rows if abs((x[0] - t0).total_seconds() / 60 - m["mins"]) <= 180], t0)
        if r: out[m["home"]], out[m["away"]] = r[1]
    return out
def famous(a):
    """الاسم المشهور. لاعب معروف بلقب من كلمة وحدة (juninho) أحياناً name فيه اسمه الرسمي «أنطونيو فالمور» واللقب في shortName. ولو shortName هو اسم العايلة بس نتم على الاسم"""
    n, s = " ".join(a["name"].split()), " ".join((a.get("shortName") or "").split())
    return s if s and "-" not in a["nameForURL"] and s != n.split()[-1] else n
def squad(cid):
    j = json.loads(S.get(f"{info.API}squads/?{info.Q}&competitors={cid}"))
    return [[a["nameForURL"], famous(a), *([a["jerseyNum"]] if (a.get("jerseyNum") or 0) > 0 else [])] for s in j.get("squads", []) for a in s["athletes"]
            if a.get("nameForURL") and a.get("position", {}).get("id") and re.search("[ء-ي]", a.get("name", ""))]   # position 0 = المدرب

def main(day):
    c = json.load(open(F)) if F.exists() else {}; now = dt.date.fromisoformat(day); out = {}
    for f in (DATA / "today.json", DATA / f"day_{now + dt.timedelta(1)}.json"):
        if not f.exists(): continue
        for k, cid in ids(json.load(open(f))).items():
            x = c.get(str(cid))
            if not x or (now - dt.date.fromisoformat(x["d"])).days >= 5:
                try: x = c[str(cid)] = {"d": day, "p": squad(cid)}
                except Exception as e: print("squad", k, cid, e)
            if x and x["p"]: out[k] = x["p"]
    c = {k: x for k, x in c.items() if (now - dt.date.fromisoformat(x["d"])).days < 12}
    json.dump(c, open(F, "w"), ensure_ascii=False, separators=(",", ":"))
    nt = json.load(open(DATA / "teams.json"))["nt"]
    json.dump({"date": day, "nt": nt, "p": out}, open(DATA / "players.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print("players:", len(out), "فريق،", sum(map(len, out.values())), "لاعب")
if __name__ == "__main__": main(sys.argv[1])
