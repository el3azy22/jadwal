#!/usr/bin/env python3
"""رابط صفحة المباراة نفسها في TOD وثمانية: python3 watch.py
يكتب m["w"] = {"TOD": "https://..."} في مباريات اليوم وباكر، والتطبيق يفتحه من مربع القناة. ما لقينا رابطها = ينفتح رابط المنصة العام من config.json (watch).
الربط ما فيه تخمين: الفريقين بترتيبهم، واليوم (TOD) أو اليوم والدقيقة (ثمانية)، ولو طابقت صفحتين نترك الثنتين. الأوقات في الصفحات على توقيت اللي يفتحها، فما نعتمد على الساعة.
أي خلل هني ما يوقف الجدول: تبقى الروابط المحفوظة في data/watch.json."""
import datetime as dt, difflib, html, json, re
import build as B, info, sources as S

PAGES = {"TOD": ["https://www.tod.tv/ar/sports"], "ثمانية": ["https://app.thmanyah.com/"]}
MONTH = {m: i + 1 for i, m in enumerate("يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر".split())}
MEM = B.DATA / "watch.json"
ON = {"TOD": lambda c: c == "tod" or re.fullmatch(r"[bx]\d|bn", c), "ثمانية": lambda c: re.fullmatch(r"t\d", c)}
text = lambda h: html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", h)))

def rows_tod(s):
    """[(الرابط، [أسماء الأرض]، [أسماء الضيف]، اليوم، None)]. كرة القدم بس، والبطاقة اللي ما عليها تاريخ ما ناخذها"""
    R = {}
    for a, body in re.findall(r"<a\s([^>]*)>(.*?)</a>", s, re.S):
        u = re.search(r'href="(?:https://www\.tod\.tv)?(/ar/sports/football/(?!watch/)[^"?#]*/([^/"?#]+)-vs-([^/"?#]+)-\d{5,9})["?#]', a); t = re.search(r'aria-label="([^"]*)"', a)
        d = re.search(r"(?<!\d)(\d{1,2}) (" + "|".join(MONTH) + r") (20\d\d)", text(body))
        if not u or not d: continue
        ar = re.split(r"\s+ضد\s+", html.unescape(t[1]).strip()) if t else []; ar = ar if len(ar) == 2 else ["", ""]
        R["https://www.tod.tv" + u[1]] = ([ar[0], u[2].replace("-", " ")], [ar[1], u[3].replace("-", " ")], dt.date(int(d[3]), MONTH[d[2]], int(d[1])), None)
    return [(k, *v) for k, v in R.items()]
def rows_thm(s, today):
    """«أبها ضد الفتح. مباراة قادمة. اليوم | 7:50 ص.» — نقبل بطاقات اليوم بس"""
    R = {}
    for u, body in re.findall(r'<a\s[^>]*href="(?:https://app\.thmanyah\.com)?(/match/[A-Za-z0-9]+)["?][^>]*>(.*?)</a>', s, re.S):
        m = re.match(r"\s*([^.|]+?) ضد ([^.|]+?)\. .*?اليوم \| \d{1,2}:(\d\d)", text(body))
        if m: R["https://app.thmanyah.com" + u] = ([m[1]], [m[2]], today, int(m[3]))
    return [(k, *v) for k, v in R.items()]

def same(keys, names):
    """اسم الفريق عندهم هو فريقنا؟ بالعربي أو بالإنجليزي"""
    ks = {k.split("@")[0] for k in keys}
    for n in filter(None, names):
        ar = bool(re.search("[ء-ي]", n)); f = info.norm if ar else B.norm_en; x = f(n)
        for k in ks:
            if bool(re.search("[ء-ي]", k)) != ar or not ar and not re.search("[a-z]{3}", k): continue
            y = f(k)
            if x and y and (x == y or min(len(x), len(y)) >= 5 and difflib.SequenceMatcher(None, x, y).ratio() >= .85): return True
    return False
def match(d, name, rows):
    """{المباراة: الرابط}. رابط واحد لكل مباراة ومباراة وحدة لكل رابط، وغيره نتركه"""
    day = dt.date.fromisoformat(d["date"]); T = d["teams"]; hit = {}
    for m in d["matches"]:
        if not any(ON[name](c) for c in m["channels"]): continue
        on = day + dt.timedelta(days=m["mins"] // 1440); H, A = ([*T[m[s]]["k"], T[m[s]]["ar"]] for s in ("home", "away"))
        us = [u for u, h, a, t, mn in rows if abs((t - on).days) <= 1 and (mn is None or min((mn - m["mins"]) % 60, (m["mins"] - mn) % 60) <= 10) and same(H, h) and same(A, a)]
        if len(us) == 1: hit[m["id"]] = us[0]
    return {i: u for i, u in hit.items() if list(hit.values()).count(u) == 1}

def rows(name, today):
    R = []
    for n, u in enumerate(PAGES[name]):
        s = S.get(u, cache=B.DATA / "src" / f"watch_{'tod' if name == 'TOD' else 'thm'}{n}.html", ttl=3000)
        R += rows_tod(s) if name == "TOD" else rows_thm(s, today)
    return R
def put(d, mem):
    """يكتب الروابط في المباريات، ويرجع هل تغيّر شي"""
    ch = False
    for m in d["matches"]:
        w = mem.get(m["id"])
        if (m.get("w") or None) != (w or None):
            ch = True
            if w: m["w"] = w
            else: m.pop("w", None)
    return ch
def main(now=None):
    now = now or dt.datetime.now(B.TZ); f = B.DATA / "today.json"; d0 = json.load(open(f)); day = dt.date.fromisoformat(d0["date"])
    D = [(d0, [f, B.DATA / f"day_{day}.json"])]; g = B.DATA / f"day_{day + dt.timedelta(1)}.json"
    if g.exists(): D.append((json.load(open(g)), [g]))
    mem = json.load(open(MEM)) if MEM.exists() else {}; old = json.dumps(mem, sort_keys=True); ids = {m["id"] for d, _ in D for m in d["matches"]}
    mem = {i: w for i, w in mem.items() if i in ids}
    for name in PAGES:
        try: R = rows(name, now.date())
        except Exception as e: print(f"watch: {name} تعذّر", repr(e)); continue
        n = 0
        for d, _ in D:
            for i, u in match(d, name, R).items(): mem.setdefault(i, {})[name] = u; n += 1
        print(f"watch: {name} {len(R)} صفحة، {n} مباراة عندنا")
    if json.dumps(mem, sort_keys=True) != old: MEM.write_text(json.dumps(mem, ensure_ascii=False, indent=0, sort_keys=True))
    for d, ps in D:
        if put(d, mem):
            for p in ps: json.dump(d, open(p, "w"), ensure_ascii=False)
if __name__ == "__main__": main()
