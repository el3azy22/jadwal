#!/usr/bin/env python3
"""شاشة «فريقي»: يبني data/fx.json = آخر المباريات والمباريات القادمة والترتيب لكل نادٍ في data/clubs.json.
المصادر: ESPN (جدول كل نادٍ بكل بطولاته + ترتيب الدوريات)، يلا كورة (دوري أدنوك والمصري وكؤوس مصر، 45 يوماً قادماً)،
Flashscore (كؤوس الإمارات ±7 أيام + ترتيب أدنوك والمصري).
يعمل تلقائياً من build.py بعد بناء اليوم (قرابة 15 ثانية). أي خلل هنا ما يوقف البناء، ويبقى fx.json السابق.
الصيغة: T الفرق {id:[اسم, شعار, لون]}، L البطولات {id:[اسم, شعار]}، M المباريات [وقت بالدقائق, بطولة, أرض, ضيف, حالة, نتيجة|0, ترجيح|0, 1 لو الوقت غير محدد]،
C الأندية {id:{n:[القادمة], l:[الأخيرة، الأحدث أولاً], s: مفتاح الترتيب}}، S الترتيب {مفتاح:[[id, لعب, له, عليه, نقاط]]}."""
import json, re, datetime as dt, pathlib, time, io
from concurrent.futures import ThreadPoolExecutor
import sources as S
import build as B

ROOT = pathlib.Path(__file__).resolve().parent; DATA = ROOT / "data"
NEXT, LAST = 5, 6
# بطولات ESPN ← مفتاح config أو fs_comps
SLUG = {"eng.1": "39", "esp.1": "140", "ita.1": "135", "ger.1": "78", "fra.1": "61", "ksa.1": "307", "uefa.champions": "2", "uefa.europa": "3",
        "eng.league_cup": "48", "esp.copa_del_rey": "143", "ita.coppa_italia": "137", "fifa.intercontinental_cup": "1168",
        **{k: "fs:" + v for k, v in {
            "por.1": "PORTUGAL: Liga Portugal", "ned.1": "NETHERLANDS: Eredivisie", "tur.1": "TURKEY: Super Lig", "jpn.1": "JAPAN: J1 League", "chn.1": "CHINA: Super League",
            "aus.1": "AUSTRALIA: A-League", "afc.champions": "ASIA: AFC Champions League Elite", "afc.champions_qual": "ASIA: AFC Champions League Elite", "afc.cup": "ASIA: AFC Champions League Two",
            "caf.champions": "AFRICA: CAF Champions League", "caf.confed": "AFRICA: CAF Confederation Cup", "uefa.europa.conf": "EUROPE: Conference League", "uefa.super_cup": "EUROPE: UEFA Super Cup",
            "ger.dfb_pokal": "GERMANY: DFB Pokal", "ger.super_cup": "GERMANY: Super Cup", "por.taca.portugal": "PORTUGAL: Taça de Portugal", "por.league_cup": "PORTUGAL: Taça da Liga", "por.super_cup": "PORTUGAL: Super Cup",
            "ksa.kings.cup": "SAUDI ARABIA: King's Cup", "ksa.super.cup": "SAUDI ARABIA: Super Cup", "ned.cup": "NETHERLANDS: KNVB Beker", "tur.cup": "TURKEY: Turkish Cup",
            "eng.fa": "ENGLAND: FA Cup", "eng.charity": "ENGLAND: Community Shield", "fra.coupe_de_france": "FRANCE: Coupe de France", "fra.super_cup": "FRANCE: Super Cup",
            "esp.super_cup": "SPAIN: Super Cup", "ita.super_cup": "ITALY: Super Cup", "fifa.cwc": "WORLD: Club World Cup"}.items()},
        "uefa.champions_qual": "2", "uefa.europa_qual": "3", "uefa.europa.conf_qual": "fs:EUROPE: Conference League"}
# أندية لها صفحة في ESPN بمعرّف غير موجود في alias.json
ES_ID = {"uae_ain": "7128", "uae_wasl": "8365", "uae_shababahli": "790", "uae_jazira": "8364", "uae_wahda": "7134",
         "yk:الأهلي": "10207", "yk:الزمالك": "8392", "yk:بيراميدز": "20220", "yk:زد": "132883"}
YK_EXTRA = {"fs:EGYPT: Egypt Cup": {"src": {"yk": "3066"}}, "fs:EGYPT: League Cup": {"src": {"yk": "3055"}}}
FS_CUPS = ["UNITED ARAB EMIRATES: Presidents Cup", "UNITED ARAB EMIRATES: League Cup", "UNITED ARAB EMIRATES: Super Cup", "ASIA: Super Cup UAE / Qatar", "EGYPT: Super Cup"]
TABLES = ["ksa.1", "eng.1", "esp.1", "ita.1", "ger.1", "fra.1", "por.1", "ned.1", "tur.1"]
FS_TABLES = {"301": ("UNITED ARAB EMIRATES: UAE League", "Oz83V7KP/pASwGGyB"), "233": ("EGYPT: Premier League", "EHOOhYkm/jD0zriYA")}
ESN = {"STATUS_FINAL_PEN": "FT", "STATUS_FINAL_AET": "FT", "STATUS_OVERTIME": "LIVE", "STATUS_SHOOTOUT": "LIVE", **S.ESPN_STATUS}
NO_TEAM = re.compile(r"\bTBD\b|Winner|Loser|Runner|Place\b", re.I)

def espn_team(eid):
    """(مباريات النادي، نجح؟)"""
    out = []
    for q in ("?fixture=true", ""):
        try: ev = json.loads(S.get(f"https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/{eid}/schedule{q}", cache=S.SRC / f"ts_{eid}_{len(q)}.json", ttl=600)).get("events", [])
        except Exception: return [], False
        out += ev
    return out, True

def parse_espn(e, now):
    lid = SLUG.get(e["league"]["slug"])
    if not lid: return None
    c = e["competitions"][0]; ty = c["status"]["type"]
    st = ESN.get(ty["name"], "LIVE" if ty.get("state") == "in" else "FT" if ty.get("completed") else "NS")
    if st == "PST": return None
    t = dt.datetime.fromisoformat(e["date"].replace("Z", "+00:00")).astimezone(S.DXB)
    if st == "NS" and (now - t).total_seconds() > 4 * 3600: return None
    side = {x["homeAway"]: x for x in c["competitors"]}
    if len(side) != 2 or any(NO_TEAM.search(x["team"].get("displayName", "TBD")) for x in side.values()): return None
    def num(x, k):
        v = x.get(k)
        if isinstance(v, dict): v = v.get("value")
        return None if v is None else int(float(v))
    h, a = side["home"], side["away"]; sc = [num(h, "score"), num(a, "score")]; pn = [num(h, "shootoutScore"), num(a, "shootoutScore")]
    if st != "NS" and None in sc: return None
    team = lambda x: {"key": "es:" + x["team"]["id"], "en": x["team"]["displayName"], "sh": x["team"].get("shortDisplayName"), "ar": None, "logo": (x["team"].get("logos") or [{}])[0].get("href")}
    return {"id": "es" + e["id"], "league": lid, "dt": t, "status": st, "score": sc if st != "NS" else None, "pens": pn if None not in pn and ty["name"] == "STATUS_FINAL_PEN" else None,
            "tbd": e.get("timeValid") is False, "home": team(h), "away": team(a)}

def fs_table(url, comp, teams):
    s = S.get(f"https://www.flashscore.mobi/standings/{url}/", cache=S.SRC / f"tb_{url.replace('/', '_')}.html", ttl=600)
    rows = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", s, re.S):
        c = [re.sub(r"<[^>]+>", "", x).strip() for x in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if len(c) < 8 or not re.match(r"\d+\.?$", c[0]) or ":" not in c[6]: continue
        g = c[6].split(":"); rows.append([teams.canon({"key": "fs:" + c[1], "akey": f"fs:{comp}|{c[1]}"}), int(c[2]), int(g[0]), int(g[1]), int(c[7])])
    return rows

def club_color(fn, url):
    """لون الشعار لو الملف مب محلي: يُحمّل مؤقتاً في data/src"""
    if fn in B.COLOR_CACHE: return B.COLOR_CACHE[fn]
    if (B.CREST / fn).exists(): return B.crest_color(fn)
    if not url: return None
    keep = B.CREST
    try:
        tmp = S.SRC / "crest"; tmp.mkdir(exist_ok=True)
        import urllib.request
        (tmp / fn).write_bytes(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=10).read())
        B.CREST = tmp; return B.crest_color(fn)
    except Exception: return None
    finally: B.CREST = keep

def build():
    t0 = time.time(); now = dt.datetime.now(S.DXB); S.HQ = False
    cfg = json.load(open(DATA / "config.json")); clubs = json.load(open(DATA / "clubs.json"))
    teams = B.Teams(cfg); L = B.league_table(cfg)
    club = {c["id"]: c for s in clubs for c in s["c"]}; sec = {c["id"]: i for i, s in enumerate(clubs) for c in s["c"]}
    old = json.load(open(DATA / "fx.json")) if (DATA / "fx.json").exists() else None
    for cid, e in ES_ID.items(): teams.alias["es:" + e] = cid
    es = {}
    for k, v in teams.alias.items():
        if k.startswith("es:") and v in club: es[v] = k[3:]
    for cid in club:
        if cid.startswith("es:"): es[cid] = cid[3:]
    es.update(ES_ID)
    rows, bad = {}, set()
    with ThreadPoolExecutor(12) as p:
        for cid, (ev, ok) in zip(es, p.map(espn_team, es.values())):
            if not ok: bad.add(cid)
            for e in ev:
                try: r = parse_espn(e, now)
                except Exception: r = None
                if r: rows[r["id"]] = r
        # دوري أدنوك والمصري وكؤوس مصر
        yl = {k: v for k, v in cfg["leagues"].items() if k in ("301", "233")}; yl.update(YK_EXTRA)
        today = now.date()
        yk_ok = True
        for ms in p.map(lambda n: S.yk_day((today + dt.timedelta(n)).isoformat(), yl), range(-34, 45, 2)):   # كل نداء يغطي يومين
            for m in ms: rows["yk" + m["sid"]] = m
    if not any(r["league"] == "301" for r in rows.values()): yk_ok = False
    comps = {c: B.COMPS[c] for c in FS_CUPS if c in B.COMPS}
    for n in range(-6, 8):
        for m in S.fs_day((today + dt.timedelta(n)).isoformat(), comps):
            c = comps[m["fs_comp"]]
            if not m.get("notime"): rows["fs" + m["sid"]] = {**m, "league": c[4] or "fs:" + m["fs_comp"]}
    # تجميع مباريات كل نادٍ ثم الاحتفاظ بالأقرب فقط
    by = {c: [] for c in club}
    for r in rows.values():
        if r["status"] == "PST" or (r["status"] == "NS" and (now - r["dt"]).total_seconds() > 4 * 3600) or r["league"] not in L: continue
        if r["status"] != "NS" and not r["score"]: continue
        r["h"], r["a"] = teams.canon(r["home"]), teams.canon(r["away"])
        for c in {r["h"], r["a"]}:
            if c in by: by[c].append(r)
    T, M, C, idx, miss = {}, [], {}, {}, {}
    def reg(cid, t, lid):
        if cid in T: return
        k = club.get(cid); ar = k["n"] if k else None
        if not ar and t.get("en") and t["en"] not in teams.ar_nm and t.get("sh") in teams.ar_nm: t = {**t, "en": t["sh"]}
        teams.register(cid, t, "" if lid.startswith("fs:") and lid[3:].split(":")[0] in B.INTL else lid); o = teams.out[cid]
        if not ar:
            ar = o["ar"]
            if not re.search(r"[؀-ۿ]", ar): miss[cid] = ar
        logo = (k and k["g"]) or o["logo"]
        T[cid] = [ar, logo, o["color"] or (club_color(logo, t.get("logo")) if logo else None)]
    def add(r):
        if id(r) in idx: return idx[id(r)]
        reg(r["h"], r["home"], r["league"]); reg(r["a"], r["away"], r["league"])
        M.append([int(r["dt"].timestamp() // 60), r["league"], r["h"], r["a"], r["status"], r["score"] or 0, r.get("pens") or 0, 1 if r.get("tbd") else 0])
        idx[id(r)] = len(M) - 1; return idx[id(r)]
    S_ = {}; pos = {}
    for slug in TABLES:
        try:
            d = json.loads(S.get(f"https://site.api.espn.com/apis/v2/sports/soccer/{slug}/standings", cache=S.SRC / f"tb_{slug}.json", ttl=600))
            for gi, g in enumerate(d.get("children") or [d]):
                tb = []
                for e in g["standings"]["entries"]:
                    st = {x["name"]: x.get("value") for x in e["stats"]}
                    tb.append([st.get("rank") or 99, teams.canon({"key": "es:" + e["team"]["id"]}), int(st["gamesPlayed"]), int(st["pointsFor"]), int(st["pointsAgainst"]), int(st["points"]), e["team"]])
                tb.sort(key=lambda x: x[0]); key = SLUG[slug] + (f"#{gi}" if gi else "")
                if not any(x[2] for x in tb): continue
                for x in tb: reg(x[1], {"key": "es:" + x[6]["id"], "en": x[6]["displayName"], "sh": x[6].get("shortDisplayName"), "logo": (x[6].get("logos") or [{}])[0].get("href")}, SLUG[slug]); pos[x[1]] = key
                S_[key] = [x[1:6] for x in tb]
        except Exception as e: print("ترتيب", slug, "تعذّر:", e)
    for lid, (comp, url) in FS_TABLES.items():
        for f in sorted(S.SRC.glob("fs_*.html"), reverse=True):   # رابط الترتيب يتغيّر كل موسم، فنأخذه من صفحة اليوم
            m = re.search(re.escape(comp) + r'\s*<a href="/standings/([^"]+?)/"', f.read_text())
            if m: url = m.group(1); break
        try:
            tb = fs_table(url, comp, teams)
            unk = [x[0] for x in tb if x[0] not in club]
            if unk: print("ترتيب", comp, "أندية غير معروفة:", unk)
            if tb and any(x[1] for x in tb) and not unk:
                for x in tb: reg(x[0], {"key": x[0], "ar": club[x[0]]["n"]}, lid); pos[x[0]] = lid
                S_[lid] = tb
        except Exception as e: print("ترتيب", comp, "تعذّر:", e)
    for cid in club:
        ms = sorted({id(r): r for r in by[cid]}.values(), key=lambda r: r["dt"])
        l = [r for r in ms if r["status"] == "FT"][-LAST:][::-1]; n = [r for r in ms if r["status"] != "FT"][:NEXT]
        k = club[cid]
        reg(cid, {"key": "es:" + es[cid] if cid in es else cid, "ar": k["n"], "logo": f"https://a.espncdn.com/i/teamlogos/soccer/500/{es[cid]}.png" if cid in es else None}, {0: "301", 2: "233"}.get(sec[cid], "39"))
        C[cid] = {"n": [add(r) for r in n], "l": [add(r) for r in l], **({"s": pos[cid]} if cid in pos else {})}
    empty = [club[c]["n"] for c in club if not C[c]["n"] and not C[c]["l"]]
    # لا نستبدل ملفاً كاملاً بملف ناقص
    if old and (len(bad) > 10 or not yk_ok or len(empty) > 20 + sum(1 for c in old["C"].values() if not c["n"] and not c["l"])):
        print(f"fx.json: المصدر ناقص (ESPN {len(bad)} نادٍ، يلا كورة {'تمام' if yk_ok else 'ناقص'})، نحتفظ بالنسخة السابقة"); return
    if old:
        for k, v in old["S"].items():   # ترتيب تعذّر هذه المرة: نبقي السابق
            if k not in S_ and all(x[0] in T or x[0] in old["T"] for x in v):
                S_[k] = v
                for x in v:
                    T.setdefault(x[0], old["T"][x[0]] if x[0] in old["T"] else T[x[0]])
                    if x[0] in C: C[x[0]].setdefault("s", k)
    used = {m[1] for m in M} | {k.split("#")[0] for k in S_}
    out = {"built": now.isoformat(timespec="minutes"), "T": T, "L": {k: [L[k]["ar"], L[k]["logo"]] for k in used}, "M": M, "C": C, "S": S_}
    json.dump(out, open(DATA / "fx.json", "w"), ensure_ascii=False, separators=(",", ":"))
    json.dump(B.COLOR_CACHE, open(DATA / "colors_auto.json", "w"), indent=0); json.dump(B.LOGO_MEM, open(DATA / "logo_mem.json", "w"), ensure_ascii=False, indent=0)
    if miss: print("فريقي — فرق بدون اسم عربي (أضفها إلى data/ar_names.json):", miss)
    if empty: print("فريقي — أندية بلا مباريات:", empty)
    nologo = [v[0] for v in T.values() if not v[1]]
    if nologo: print("فريقي — بلا شعار:", nologo)
    print(f"فريقي: {len(C)} نادٍ، {len(M)} مباراة، {len(S_)} جدول ترتيب، {time.time() - t0:.0f} ثانية، {(DATA / 'fx.json').stat().st_size // 1024} كيلوبايت")

if __name__ == "__main__": build()
