"""تفاصيل المباريات من ESPN (لكل مباراة لها معرّف ESPN في ملف اليوم).
قبل: الملعب، آخر 5 مباريات، المواجهات المباشرة، الترتيب.
أثناء/بعد: الأهداف بالدقيقة وصانعها، الطرد، ركلات الجزاء، الاستحواذ، التسديدات، على المرمى، الركنيات.
يُكتب data/det_<date>.json — ما نكتب أي حقل ما له بيانات.
الاستخدام: python3 details.py 2026-12-16"""
import json, sys, datetime as dt, pathlib
import re
import sources as S
import names as N

R = pathlib.Path(__file__).parent
DATA = R / "data"
DC = S.SRC / "det"
DC.mkdir(parents=True, exist_ok=True)


# أماكن ESPN الثابتة لكل خطة: الخطوط من الدفاع للهجوم، وكل خط من اليسار لليمين (مؤكدة من 133 تشكيلة)
PLACES = {"4-4-2": "3 6 5 2/11 8 4 7/9 10", "4-3-3": "3 6 5 2/8 4 7/11 9 10", "4-2-3-1": "3 6 5 2/4 8/11 10 7/9", "4-1-4-1": "3 6 5 2/4/11 10 8 7/9",
          "4-4-1-1": "3 6 5 2/11 8 4 7/10/9", "4-3-2-1": "3 6 5 2/7 4 8/11 10/9", "4-1-3-2": "3 6 5 2/4/11 8 7/10 9", "3-4-2-1": "4 5 6/3 8 7 2/11 10/9",
          "3-4-3": "4 5 6/3 8 7 2/11 9 10", "3-5-2": "4 5 6/3 8 11 7 2/9 10", "3-4-1-2": "4 5 6/3 8 7 2/9/11 10", "3-1-4-2": "6 4 5/8/3 11 7 2/10 9",
          "5-3-2": "3 4 5 6 2/11 8 7/9 10", "5-4-1": "3 4 5 6 2/11 10 8 7/9"}
VEN = json.load(open(DATA / "ar_venues.json")) if (DATA / "ar_venues.json").exists() else {}


def yk_page(m):
    """أحداث المباراة وأسماء لاعبيها بالعربي من يلا كورة: {"ev": […], "pool": [[(رقم، اسم)], [...]]}"""
    r = {"ev": [], "pool": [[], []]}; sid = m.get("yk")
    if not sid: return r
    try:
        url = next((u.group(1) for f in S.SRC.glob("yk_*.html") for u in [re.search(r'href="([^"#]*/match/%s/[^"#]*)' % sid, f.read_text())] if u), None)
        if not url: return r
        h = S.get("https://www.yallakora.com" + url, cache=DC / f"yk{sid}.html", ttl=60)
        sq = S.get(f"https://www.yallakora.com/Match/Matchsquad2?matchID={sid}", cache=DC / f"yks{sid}.html", ttl=60, data=b"")
    except Exception as e:
        print("يلا كورة: صفحة المباراة تعذّرت", sid, e); return r
    r["pool"] = N.yk_pool(h, sq); cl = lambda t: " ".join(N.FIX.get(w, w) for w in re.sub("<[^>]+>", " ", t).split()).strip(" ()")
    for side, kind, mn, body in re.findall(r'<li class="(left|right) (\w+) ">\s*<div class="min">(.*?)</div>\s*<p class="description">(.*?)</p>', h, re.S):
        sd = 0 if side == "right" else 1; k = {"goal": "g", "yellowCard": "y", "redCard": "r", "sub": "sub"}.get(kind)
        if not k: continue
        inn, outt, ass = (re.search(r'class="%s">(.*?)</span>' % c, body, re.S) for c in ("subIn", "subOut", "assister"))
        p = cl(inn.group(1)) if k == "sub" and inn else cl(re.sub(r'<span class="assister">.*?</span>', "", body, flags=re.S))
        a = cl(outt.group(1)) if k == "sub" and outt else cl(ass.group(1)) if ass else ""
        if not p: continue
        e = {"m": cl(mn), "s": sd, "t": k, "p": p}
        if a: e["a"] = a
        r["ev"].append(e); r["pool"][sd] += [(None, q) for q in (p, a) if q]
    r["ev"].reverse()
    return r


def one_yk(m):
    """مباراة بلا معرّف ESPN (الدوري الإماراتي والمصري): الأحداث من يلا كورة بشرط تطابق الأهداف مع النتيجة"""
    ev = yk_page(m)["ev"] if m["status"] in ("LIVE", "FT") else []
    sc = m.get("score")
    if not ev or not sc or [sum(e["t"] == "g" and e["s"] == i for e in ev) for i in (0, 1)] != sc: return None
    return {"ev": ev}


def summary(eid, status):
    # المنتهية تُخزّن طويلاً، القادمة 20 دقيقة (التشكيلة تنزل قبلها بساعة)، الجارية بدون كاش تقريباً
    ttl = {"FT": 30 * 86400, "NS": 1200, "PST": 6 * 3600}.get(status, 60)
    s = S.get(f"https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event={eid}", cache=DC / f"{eid}.json", ttl=ttl)
    return json.loads(s)


def side_of(team_id, home_id):
    return 0 if str(team_id) == str(home_id) else 1


def one(m):
    d = summary(m["es"], m["status"])
    comp = (d.get("header", {}).get("competitions") or [{}])[0]
    cs = comp.get("competitors", [])
    home = next((c for c in cs if c.get("homeAway") == "home"), None)
    if not home: return None
    hid = home["team"]["id"]
    tid = [hid, next((c["team"]["id"] for c in cs if c.get("homeAway") == "away"), None)]
    out = {}

    v = d.get("gameInfo", {}).get("venue", {})
    if v.get("fullName"):
        if v["fullName"] in VEN: out["v"] = VEN[v["fullName"]]
        else: print("ملعب بدون اسم عربي (أضفه في data/ar_venues.json):", v["fullName"], "—", v.get("address", {}).get("city") or "")

    # آخر 5 مباريات لكل فريق (الأحدث أولاً كما ترجعها ESPN)
    form = [None, None]
    for t in d.get("lastFiveGames", []):
        r = [e.get("gameResult") for e in t.get("events", []) if e.get("gameResult") in ("W", "D", "L")]
        if r: form[side_of(t["team"]["id"], hid)] = "".join(r[:5])
    if any(form): out["f"] = form

    # المواجهات المباشرة السابقة (من غير مباراة اليوم)
    h2h = []
    for ser in d.get("seasonseries", []):
        for e in ser.get("events", []):
            if str(e.get("id")) == str(m["es"]) or not e.get("statusType", {}).get("completed"): continue
            c = e.get("competitors", [])
            try:
                hh = next(x for x in c if x["homeAway"] == "home"); aa = next(x for x in c if x["homeAway"] == "away")
                h2h.append({"d": e["date"][:10], "h": side_of(hh["team"]["id"], hid), "s": [int(hh["score"]), int(aa["score"])]})
            except (StopIteration, KeyError, ValueError, TypeError):
                continue
    if h2h:
        h2h.sort(key=lambda x: x["d"], reverse=True)
        w = [0, 0, 0]   # فوز صاحب الأرض اليوم، تعادل، فوز الضيف اليوم
        for g in h2h:
            mine = g["s"][0] if g["h"] == 0 else g["s"][1]; theirs = g["s"][1] if g["h"] == 0 else g["s"][0]
            w[0 if mine > theirs else 1 if mine == theirs else 2] += 1
        out["h2h"] = {"w": w, "last": h2h[:5]}

    # الترتيب في الدوري
    pos = [None, None]
    for g in d.get("standings", {}).get("groups", []):
        for e in g.get("standings", {}).get("entries", []):
            st = {x["name"]: x.get("displayValue") for x in e.get("stats", [])}
            for i, t in enumerate(tid):
                if str(e.get("id") or e.get("team_id") or "") == str(t) or e.get("team") == (home["team"]["displayName"] if i == 0 else None):
                    pos[i] = {"r": st.get("rank"), "p": st.get("points"), "g": st.get("gamesPlayed")}
            # ESPN ترجع اسم الفريق فقط أحياناً
            for i, c in enumerate([home] + [x for x in cs if x.get("homeAway") == "away"]):
                if pos[i] is None and e.get("team") in (c["team"].get("displayName"), c["team"].get("name")):
                    pos[i] = {"r": st.get("rank"), "p": st.get("points"), "g": st.get("gamesPlayed")}
    if all(p and p.get("r") for p in pos): out["pos"] = pos

    # أسماء الفريقين من يلا كورة (فقط لو فيه اسم ما نعرفه)
    ath = [p["athlete"]["displayName"] for r in d.get("rosters", []) for p in r.get("roster", [])] + \
          [p["athlete"]["displayName"] for k in d.get("keyEvents", []) for p in k.get("participants", []) if p.get("athlete", {}).get("displayName")]
    pool = yk_page(m)["pool"] if any(N.MEM.get(x, ["", "t"])[1] == "t" for x in ath) else [[], []]
    num = {p["athlete"]["displayName"]: p.get("jersey") for r in d.get("rosters", []) for p in r.get("roster", [])}
    nm = lambda en, side: N.ar_name(en, num.get(en), pool[side])

    # أحداث المباراة: g هدف، pen جزاء، og في مرماه، y صفراء، r حمراء، pm جزاء ضائع، sub تبديل (p الداخل، a الخارج)
    ev = []
    for k in d.get("keyEvents", []):
        ty = (k.get("type", {}).get("text") or "").lower()
        ppl = [p.get("athlete", {}).get("displayName") for p in k.get("participants", []) if p.get("athlete", {}).get("displayName")]
        tm = k.get("team", {}).get("id")
        if tm is None or not ppl or k.get("shootout"): continue
        kind = "og" if "own goal" in ty else "pen" if "penalty - scored" in ty else "pm" if "penalty - missed" in ty or "penalty - saved" in ty else \
               "g" if k.get("scoringPlay") or ty.startswith("goal") else "r" if "red card" in ty or "second yellow" in ty else "y" if "yellow" in ty else "sub" if "substitution" in ty else None
        if not kind: continue
        sd = side_of(tm, hid); e = {"m": ((k.get("clock") or {}).get("displayValue") or "").replace("'", ""), "s": sd, "t": kind, "p": nm(ppl[0], sd)}
        if kind in ("g", "sub") and len(ppl) > 1: e["a"] = nm(ppl[1], sd)
        ev.append(e)
    # التفاصيل أحدث من ملف اليوم: المباراة الجارية تأخذ نتيجتها من نفس المصدر حتى لا يختلف الشريط عن النتيجة
    if m["status"] == "LIVE" and m.get("score"):
        try: now = [int(next(c for c in cs if c.get("homeAway") == w)["score"]) for w in ("home", "away")]
        except (StopIteration, KeyError, TypeError, ValueError): now = None
        if now and sum(now) > sum(m["score"]): m["score"] = now
    sc = m.get("score"); tot = lambda: [sum(e["t"] in ("g", "pen", "og") and e["s"] == i for e in ev) for i in (0, 1)]
    if sc and tot() != sc:   # بعض المباريات تنسب الهدف العكسي لفريق اللاعب: نقلبه فقط لو صار المجموع مطابقاً للنتيجة
        for e in ev: e["s"] ^= e["t"] == "og"
        if tot() != sc:
            for e in ev: e["s"] ^= e["t"] == "og"
    if ev: out["ev"] = ev

    # التشكيلة: f الخطة، x الأساسيون [رقم، اسم، خط 0-5، ترتيب من اليسار -2..2]، b البدلاء [رقم، اسم]
    lu = [None, None]
    for r in d.get("rosters", []):
        st11 = [p for p in r.get("roster", []) if p.get("starter")]
        if len(st11) != 11: continue
        i = side_of(r["team"]["id"], hid); x = []
        slot = {q: (ln, n) for ln, g in enumerate(["1"] + PLACES[r["formation"]].split("/")) for n, q in enumerate(g.split())} if r.get("formation") in PLACES else {}
        if sorted(slot) != sorted(str(p.get("formationPlace")) for p in st11): slot = {}
        if not slot and len({p.get("position", {}).get("abbreviation") for p in st11}) < 6: continue   # مراكز عامة بلا أماكن: ننتظر التفاصيل
        for p in st11:
            if slot: line, o = slot[p.get("formationPlace")]
            else:
                ab = (p.get("position", {}).get("abbreviation") or "").upper(); c, _, sfx = ab.partition("-")
                line = 0 if c == "G" else 1 if c in ("B", "CB", "CD", "LB", "RB", "SW") else 2 if c in ("DM", "LDM", "RDM", "WB", "LWB", "RWB") else 4 if c in ("AM", "LAM", "RAM") else 5 if c[-1:] == "F" or c in ("S", "ST", "LW", "RW", "W") else 3
                if c in ("LWB", "RWB"): line = 1
                o = {"L": -1, "R": 1}.get(sfx, -2 if len(c) > 1 and c[0] == "L" else 2 if len(c) > 1 and c[0] == "R" else 0)
            x.append([p.get("jersey") or "", nm(p["athlete"]["displayName"], i), line, o])
        if sum(q[2] == 0 for q in x) != 1: continue
        lu[i] = {"f": r.get("formation") or "", "x": sorted(x, key=lambda q: (q[2], q[3])),
                 "b": [[p.get("jersey") or "", nm(p["athlete"]["displayName"], i)] for p in r["roster"] if not p.get("starter")]}
    if all(lu): out["lu"] = lu

    # إحصاءات (بس لما تبدأ المباراة)
    if m["status"] in ("LIVE", "HT", "FT"):
        keys = {"possessionPct": "pos", "totalShots": "sh", "shotsOnTarget": "sot", "wonCorners": "cor", "foulsCommitted": "fl", "saves": "sv", "offsides": "of", "effectiveTackles": "tk"}
        st = {}
        for t in d.get("boxscore", {}).get("teams", []):
            i = side_of(t["team"]["id"], hid)
            for x in t.get("statistics", []):
                if x.get("name") in keys:
                    try: val = float(x["displayValue"])
                    except (ValueError, TypeError): continue
                    st.setdefault(keys[x["name"]], [None, None])[i] = round(val) if keys[x["name"]] != "pos" else round(val)
            q = {x.get("name"): x.get("displayValue") for x in t.get("statistics", [])}   # دقة التمرير من العدد الفعلي (النسبة الجاهزة مقرّبة)
            try:
                if float(q["totalPasses"]) > 0: st.setdefault("pp", [None, None])[i] = round(100 * float(q["accuratePasses"]) / float(q["totalPasses"]))
            except (KeyError, TypeError, ValueError): pass
        st = {k: v for k, v in st.items() if None not in v and sum(v) > 0}
        if st: out["st"] = st

    return out or None


def build(day):
    p = DATA / f"day_{day}.json"
    if not p.exists(): return {}
    d = json.load(open(p))
    old = DATA / f"det_{day}.json"
    res = json.load(open(old)) if old.exists() else {}
    n = 0
    for m in d.get("matches", []):
        if not m.get("es") and not m.get("yk"): continue
        try:
            x = one(m) if m.get("es") else one_yk(m)
            if x: res[m["id"]] = x; n += 1
        except Exception as e:
            print("details failed", m["id"], e)
    json.dump(d, open(p, "w"), ensure_ascii=False)
    T = DATA / "today.json"
    if T.exists() and json.load(open(T)).get("date") == day: json.dump(d, open(T, "w"), ensure_ascii=False)
    N.keep()
    t = sorted(k for k, v in N.MEM.items() if v[1] == "t")
    if t: print("أسماء لاعبين تحتاج مراجعة (data/ar_players.json):", {k: N.MEM[k][0] for k in t})
    json.dump(res, open(old, "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"تفاصيل {day}: {n} مباراة")
    return res


if __name__ == "__main__":
    for a in sys.argv[1:] or [dt.date.today().isoformat()]:
        build(a)
