#!/usr/bin/env python3
"""تأكيد المواعيد (قرار إبراهيم 17 ديسمبر: المصادر لازم تكون موثوقة).
كل مباراة ينحسب لها تصويت: الجهة الرسمية = صوتان، وكل موقع = صوت. الموعد المعتمد = أعلى مجموعة متطابقة، ويكون «مؤكداً» لو مجموعها صوتان فأكثر.
- موعد معروض سابقاً ما يتغير إلا بموعد مؤكد. ولما يتغير: m["mv"] = الموعد القديم (تظهر علامة «تغيّر الموعد»).
- 365 توقيته يغلط وايد (ملاحظة إبراهيم 25 ديسمبر): يأكد موعداً قاله غيره، وما يرجّح موعداً على موعد ولا يلغي تأجيلاً بروحه.
- m["cf"] عدد الأصوات، m["of"]=1 لو أكدته جهة رسمية.
الرسمية: اتحاد الإمارات (uaefa.ae)، اليويفا، الدوري الإنجليزي، الدوري الفرنسي. المواقع: FotMob (صفحة البطولة)، 365، ESPN، Flashscore، يلا كورة.
FotMob: واجهته المباشرة مقفولة على البرامج فما نستخدمها، نقرأ صفحة البطولة العامة فقط. لو انقفلت نكمل بالباقي."""
import json, re, html, difflib, datetime as dt, pathlib, urllib.parse
import sources as S, info
DATA = S.DATA
FM = {"39": 47, "140": 87, "135": 55, "78": 54, "61": 53, "2": 42, "3": 73, "307": 536, "301": 538, "233": 519, "48": 133, "143": 138, "137": 141, "66": 134, "81": 209, "45": 132,
      "EUROPE: Conference League": 10216, "FRANCE: Coupe de France": 134, "ENGLAND: FA Cup": 132, "GERMANY: DFB Pokal": 209, "ASIA: AFC Champions League Elite": 525, "AFRICA: CAF Champions League": 526,
      "KUWAIT: Premier League": 529, "MOROCCO: Botola Pro": 530, "ALGERIA: Ligue 1": 516, "TUNISIA: Ligue Professionnelle 1": 544, "QATAR: QSL": 535, "QATAR: Stars League": 535, "SPAIN: Super Cup": 139}
OFF = {"ufa", "uefa", "pl", "l1"}
NAME = {"ufa": "اتحاد الإمارات", "uefa": "اليويفا", "pl": "الدوري الإنجليزي", "l1": "الدوري الفرنسي", "fm": "FotMob", "365": "365", "es": "ESPN", "fs": "Flashscore", "yk": "يلا كورة", "pin": "مثبّتة"}

def en_sim(keys, name):
    from build import norm_en
    n = norm_en(name); best = 0
    for k in keys:
        k = k.split("@")[0]
        if not re.search("[a-z]", k) or re.match(r"(uae|api|yk|es|fs|apif)[_:]", k): continue
        if k == n: return 1.0
        a, b = set(k.split()), set(n.split())
        v = .9 if min(len(k), len(n)) >= 4 and (k in n or n in k) else .85 if any(len(w) > 4 for w in a & b) else difflib.SequenceMatcher(None, k, n).ratio()
        best = max(best, v)
    return best
def who(t, names):
    """أعلى تشابه بين فريقنا وأي اسم من أسماء المصدر (عربي أو إنجليزي)"""
    return max([info.sim(t["ar"], n) if re.search("[ء-ي]", n) else en_sim(t["k"], n) for n in names if n] or [0])

def js(url, cache, ttl=2700): return json.loads(S.get(url, cache=S.SRC / cache, ttl=ttl))
def iso(s): return dt.datetime.fromisoformat(re.sub(r"\.\d+", "", s).replace("Z", "+00:00"))

# كل دالة ترجع [(وقت، [أسماء الأرض]، [أسماء الضيف]، معلومات)]
def ufa(day):
    out = []
    for g in js("https://www.uaefa.ae/api/matches?lang=ar", "ufa.json")["matches"]:
        c = g["attributes"]["competition"]
        if re.search(r"سنة|عام|الصالات|السيدات|الثانية|الثالثة", c): continue
        for i in g["items"]:
            m = re.match(r"(\d{4}-\d\d-\d\d) (\d+):(\d\d) (ص|م)", i.get("time") or "")
            if not m: continue
            t = dt.datetime.fromisoformat(m.group(1)).replace(hour=int(m.group(2)) % 12 + (12 if m.group(4) == "م" else 0), minute=int(m.group(3)), tzinfo=S.DXB)
            pg = i.get("playground") or ""
            f = lambda n: [re.sub(r"\s*-\s*قطر|\s+دبي$", "", n)]
            out.append((t, f(i["club1"]), f(i["club2"]), {"comp": c.strip(), "v": i.get("playground_shortname", ""), "novote": "قطر" in pg}))   # مباريات قطر: الاتحاد مرة يكتبها بتوقيت الدوحة ومرة بالإمارات، فما نحسب صوته
    return out
def uefa(day):
    d = dt.date.fromisoformat(day)
    r = js(f"https://match.uefa.com/v5/matches?fromDate={d}&toDate={d + dt.timedelta(1)}&limit=100&offset=0&order=ASC", f"uefa_{day}.json")
    nm = lambda t: [t.get("internationalName"), ((t.get("translations") or {}).get("displayName") or {}).get("AR")]
    return [(iso(x["kickOffTime"]["dateTime"]), nm(x["homeTeam"]), nm(x["awayTeam"]), {"pst": x.get("status") in ("POSTPONED", "CANCELED")}) for x in r if x.get("kickOffTime", {}).get("dateTime")]
def pl(day):
    out = []
    for pg in range(3):
        r = js(f"https://footballapi.pulselive.com/football/fixtures?comps=1&pageSize=40&page={pg}&statuses=U,L&sort=asc", f"pl_{pg}.json")
        for x in r["content"]:
            if x.get("kickoff", {}).get("millis"): out.append((dt.datetime.fromtimestamp(x["kickoff"]["millis"] / 1000, dt.timezone.utc), [x["teams"][0]["team"]["name"]], [x["teams"][1]["team"]["name"]], {}))
        if out and out[-1][0].date() > dt.date.fromisoformat(day) + dt.timedelta(2): break
    return out
def l1(day, week):
    y = int(day[:4]) - (day[5:7] < "07"); nm = lambda t: [v for v in (t.get("clubIdentity") or {}).values() if isinstance(v, str) and " " + v == " " + v.strip() and not v.startswith(("http", "#"))]
    return [(iso(x["date"]), nm(x["home"]), nm(x["away"]), {}) for x in js(f"https://ma-api.ligue1.fr/championship-matches/championship/1/game-week/{week}?season={y}", f"l1_{week}.json")["matches"]]
def fotmob(lid):
    s = S.get(f"https://www.fotmob.com/leagues/{lid}/fixtures", cache=S.SRC / f"fm_{lid}.html", ttl=2700)
    a = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', s, re.S).group(1))["props"]["pageProps"]["fixtures"]["allMatches"]
    return [(iso(x["status"]["utcTime"]), [x["home"]["name"]], [x["away"]["name"]], {"round": x.get("round"), "pst": bool(x["status"].get("cancelled"))}) for x in a if x["status"].get("utcTime")]

def find(m, T, rows, t0):
    """أقرب مباراة لنفس الفريقين خلال 4 أيام (عشان نمسك المؤجلة ليوم ثاني)"""
    best = None
    for r in rows:
        mins = (r[0] - t0).total_seconds() / 60
        if abs(mins - m["mins"]) > 5760: continue
        h, a = who(T[m["home"]], r[1]), who(T[m["away"]], r[2])
        if not ((h + a >= 1.5 and min(h, a) >= .55) or (max(h, a) >= .9 and abs(mins - m["mins"]) <= 5)): continue
        sc = h + a - abs(mins - m["mins"]) / 6000
        if best is None or sc > best[0]: best = (sc, mins, r[3])
    return best and best[1:]

def run(out, prev, now=None):
    T, M = out["teams"], out["matches"]; day = out["date"]; t0 = dt.datetime.fromisoformat(day + "T00:00:00+04:00"); now = now or dt.datetime.now(t0.tzinfo)
    old = {m["id"]: m for m in (prev or {}).get("matches", [])} if (prev or {}).get("date") == day else {}
    SRC, log, down = {}, [], []
    # نفس المباراة مرتين باسمين مختلفين (ليدز / ليدز يونايتد): نبقي اللي عندها مصادر أكثر
    for a in list(M):
        for b in list(M):
            if a is b or a not in M or b not in M or a["league"] != b["league"] or abs(a["mins"] - b["mins"]) > 10: continue
            h = 1 if a["home"] == b["home"] else info.sim(T[a["home"]]["ar"], T[b["home"]]["ar"]); w = 1 if a["away"] == b["away"] else info.sim(T[a["away"]]["ar"], T[b["away"]]["ar"])
            if h + w >= 1.9 and min(h, w) >= .9:
                x = min((a, b), key=lambda m: (len(m.get("_ts", {})), m is a)); y = b if x is a else a
                for k, v in x.get("_ts", {}).items(): y.setdefault("_ts", {}).setdefault(k, v)
                for k in ("com", "cm", "v", "g"):
                    if x.get(k) and not y.get(k): y[k] = x[k]
                M.remove(x); log.append("تكرار انشال: " + T[x["home"]]["ar"] + "–" + T[x["away"]]["ar"])
    def load(k, f, *a):
        if (k, a) not in SRC:
            try: SRC[(k, a)] = f(*a)
            except Exception as e: SRC[(k, a)] = []; down.append(NAME[k]); print("مصدر تعذّر:", NAME[k], repr(e)[:90])
        return SRC[(k, a)]
    EN = info.en_names(day)
    g365 = [(dt.datetime.fromisoformat(g["startTime"]), [g["homeCompetitor"]["name"], EN.get(g["homeCompetitor"]["id"])], [g["awayCompetitor"]["name"], EN.get(g["awayCompetitor"]["id"])], {"pst": "مؤجل" in (g.get("statusText") or "") or "ملغ" in (g.get("statusText") or ""), "comp": g["competitionDisplayName"]})
            for g in info.games(day)["games"] if not re.search(r"سيدات|تحت \d", g["homeCompetitor"]["name"])]
    if not g365: down.append("365")
    for m in M:
        lid = m["league"]; comp = lid[3:] if lid.startswith("fs:") else lid; V = dict(m.pop("_ts", {})); pst = []; meta = {}
        fid = FM.get(comp); cand = [("365", g365)]
        if fid: cand.append(("fm", load("fm", fotmob, fid)))
        if lid in ("301", "302", "304") or "UNITED ARAB" in comp or "Super Cup UAE" in comp: cand.append(("ufa", load("ufa", ufa, day)))
        if lid in ("2", "3") or comp.startswith("EUROPE:"): cand.append(("uefa", load("uefa", uefa, day)))
        if lid == "39": cand.append(("pl", load("pl", pl, day)))
        for k, rows in cand:
            r = find(m, T, rows, t0)
            if not r: continue
            meta[k] = r[1]
            if r[1].get("novote"): continue
            if r[1].get("pst"): pst.append(k)
            else: V[k] = round(r[0])
        if lid == "61" and meta.get("fm", {}).get("round"):
            r = find(m, T, load("l1", l1, day, meta["fm"]["round"]), t0)
            if r: V["l1"] = round(r[0])
        groups = {}
        for k, v in V.items():
            g = next((x for x in groups if abs(x - v) <= 2), v); groups.setdefault(g, []).append(k)
        w = lambda ks: sum(2 if k in OFF else 1 for k in ks); p = old.get(m["id"])
        shown = p["mins"] if p else m["mins"]
        best = max(groups, key=lambda g: (w([k for k in groups[g] if k != "365"]), w(groups[g]), abs(g - shown) <= 2, any(k in OFF for k in groups[g]))) if groups else m["mins"]
        ks = groups.get(best, []); m["cf"] = w(ks)
        if any(k in OFF for k in ks): m["of"] = 1
        nm = f'{T[m["home"]]["ar"]}–{T[m["away"]]["ar"]}'
        if len(groups) > 1: log.append(f"{nm}: " + " / ".join(f"{int(g) // 60 % 24}:{int(g) % 60:02d} ({'، '.join(NAME[k] for k in x)})" for g, x in groups.items()))
        new = best if m["cf"] >= 2 else shown
        if not 180 <= new < 1620:   # انتقلت ليوم ثاني
            if m["status"] == "NS" and m["cf"] >= 2: m["status"] = "PST"; log.append(nm + ": انتقلت ليوم ثاني")
            new = shown
        m["mins"] = int(new)
        if p and m["status"] in ("NS", "LIVE"):
            first = p.get("mv", p["mins"])
            if abs(first - m["mins"]) >= 5 and (p.get("cf", 0) >= 2 or "mv" in p): m["mv"] = first
        if p and m["status"] == "FT" and "mv" in p: m["mv"] = p["mv"]
        if m["status"] == "PST" and not pst and any(k in V and 180 <= V[k] < 1620 for k in ("fm", "ufa", "uefa", "pl", "l1")): m["status"] = "NS"; log.append(nm + ": مصدر واحد قال مؤجلة والباقي ينفي")
        elif m["status"] == "NS" and len(pst) >= 2: m["status"] = "PST"; log.append(nm + ": مؤجلة")
        # الاسم الرسمي للكؤوس الإماراتية القطرية الأربعة، والملعب الرسمي
        u = meta.get("ufa")
        if u:
            if "Super Cup UAE" in comp: out["leagues"][lid]["ar"] = re.sub(r"\s*\(.*\)", "", u["comp"]).strip() + " الإماراتي القطري"
            if u.get("v"): m["v"] = info.clean(u["v"])
    # مباراة كانت معروضة ومؤكدة واختفت من المصادر: نبقيها «مؤجلة» بدل ما تختفي، فقط لو المصادر شغالة
    ids = {m["id"] for m in M}; gone = cfg_gone(old, ids, now, t0)
    if gone and not down:
        for m in gone:
            if m["home"] in prev["teams"] and not find(m, prev["teams"], g365, t0):
                for s in ("home", "away"): T.setdefault(m[s], prev["teams"][m[s]])
                out["leagues"].setdefault(m["league"], prev["leagues"][m["league"]]); m["status"] = "PST"; M.append(m); log.append("اختفت من المصادر: " + m["id"])
    one = [f'{T[m["home"]]["ar"]}–{T[m["away"]]["ar"]}' for m in M if m["cf"] < 2] if M else []
    print(f"المواعيد: مؤكدة {len(M) - len(one)} من {len(M)}، منها رسمي {sum(1 for m in M if m.get('of'))}" + (f"، مصدر واحد: {one}" if one else "") + (f"\nاختلافات: {log}" if log else ""))
    info.after_times(out)
    # تنبيهات: مصدر طايح، أو مباراة كبيرة باقي عليها أقل من 4 ساعات بلا قناة
    al = [f"المصدر {x} ما يرد" for x in dict.fromkeys(down)]
    lat = [t["ar"] for m in M for t in (T[m["home"]], T[m["away"]]) if not re.search("[ء-ي]", t["ar"])]
    if lat: print("أسماء بلا عربي:", lat)
    for m in M:
        left = m["mins"] - (now - t0).total_seconds() / 60
        if m["power"] >= 6 and 0 < left < 240 and m["channels"] == ["na"]: al.append(f'{T[m["home"]]["ar"]}–{T[m["away"]]["ar"]} بلا قناة')
    return al
def cfg_gone(old, ids, now, t0): return [dict(m) for i, m in old.items() if i not in ids and m.get("cf", 0) >= 2 and m["status"] == "NS" and m["mins"] > (now - t0).total_seconds() / 60 + 30]
