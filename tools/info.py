#!/usr/bin/env python3
"""ملعب المباراة، والقناة والمعلق لكل مباراة، وشعار البطولة الناقص.
- القنوات والمعلقون: مقال «المشهد» اليومي «جدول مواعيد مباريات اليوم … والقنوات الناقلة والمعلقين» (يُنشر قرابة 8 صباحاً بتوقيت الإمارات)، نلقاه من خريطة أخبار الموقع.
- الملاعب وشعارات البطولات: 365scores (أسماء عربية).
يضيف لكل مباراة: com {قناة: معلق}، v الملعب. أي مصدر يتعطل: نكمل بالمتاح وبما انحفظ من التحديث السابق."""
import json, re, html, hashlib, pathlib, time, datetime as dt, difflib, urllib.parse, urllib.error
import sources as S
ROOT = pathlib.Path(__file__).resolve().parent; DATA = ROOT / "data"; CREST = ROOT / "c"
API = "https://webws.365scores.com/web/"; Q = "appTypeId=5&langId=27&timezoneName=Asia/Dubai&userCountryId=2"

def norm(s):
    s = re.sub(r"[ً-ْـ]", "", s or "").replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ة", "ه").replace("ى", "ي")
    s = s.replace("ج", "غ").replace("ك", "غ").replace("ق", "غ").replace("ث", "ت").replace("ڤ", "ف").replace("ذ", "د").replace("ز", "س").replace("ص", "س").replace("ؤ", "و").replace("ئ", "ي")
    return " ".join(re.sub(r"\b(نادي|اف سي|fc)\b|[-_.']", " ", s.lower()).split())
def sim(a, b):
    a, b = norm(a), norm(b)
    if a == b: return 1.0
    if min(len(a), len(b)) >= 4 and (a in b or b in a): return .92
    wa, wb = set(a.split()), set(b.split()); w = [x for x in wa & wb if len(x) > 3]
    return max(difflib.SequenceMatcher(None, a, b).ratio(), .8 if w else 0)
def pair(ours, theirs):
    """ours/theirs: [(مفتاح, دقيقة, أرض, ضيف)] ← {مفتاحنا: مفتاحهم}. نفس الوقت تقريباً، الأعلى تشابهاً أولاً، وكل مباراة مرة واحدة"""
    c = sorted(((sim(a[2], b[2]) + sim(a[3], b[3]), min(sim(a[2], b[2]), sim(a[3], b[3])), max(sim(a[2], b[2]), sim(a[3], b[3])), i, j)
                for i, a in enumerate(ours) for j, b in enumerate(theirs) if abs(a[1] - b[1]) <= 20), reverse=True)
    out, ui, uj = {}, set(), set()
    for tot, lo, hi, i, j in c:
        if i in ui or j in uj or not (tot >= 1.3 or hi >= .9): continue
        ui.add(i); uj.add(j); out[ours[i][0]] = theirs[j][0]
    return out

def channel(t):
    t = " ".join(t.replace("HD", " ").split())
    for pat, f in ((r"bein\s*(?:sports?)?\s*e?xtra\s*(\d)", "x%s"), (r"bein\s*(?:sports?)?\s*(\d)\b", "b%s"), (r"(?:ثمانية|thmanyah)\s*([123])\b", "t%s"), (r"(?:الكأس|alkass)\D{0,9}([1-9])\b", "k%s"),
                   (r"(?:أبو\s?ظبي|ad sports|abu dhabi)\D{0,12}([12])\b", "ad%s"), (r"(?:دبي|dubai)\D{0,12}([12])\b", "dx%s")):
        m = re.search(pat, t, re.I)
        if m: return f % m.group(1)
    for pat, c in ((r"شاهد|shahid", "shd"), (r"mbc\s*action|أكشن", "mba"), (r"on\s*sport\s*plus|أون\s*سبورت\s*بلس", "onp"), (r"on\s*sport\s*max", "onm"), (r"on\s*sport|أون", "on"), (r"عُ?مان", "om"), (r"الأردن", "jo"), (r"bein", "bn")):
        if re.search(pat, t, re.I): return c
    return ""

def article(day):
    """صفوف المقال: [(دقيقة من بداية اليوم، أرض، ضيف، [(نص القناة، المعلق)])]"""
    d = dt.date.fromisoformat(day); tags = {f"{d.day}-{d.month}-{d.year}", f"{d.day:02d}-{d.month:02d}-{d.year}"}
    try: sm = S.get("https://www.almashhad.com/news-sitemap.xml")
    except Exception as e: print("المعلقون: خريطة الأخبار", e); return []
    url = next((u for u, t in re.findall(r"<loc>([^<]+)</loc>.*?<news:title>(?:<!\[CDATA\[)?([^<\]]+)", sm, re.S) if "معلق" in t and "مباريات اليوم" in t and any(x in t for x in tags)), None)
    if not url: print("المعلقون: مقال", day, "ما نزل بعد"); return []
    try: pg = S.get(html.unescape(url))
    except Exception as e: print("المعلقون: المقال", e); return []
    out = []
    for tb in re.findall(r"<table.*?</table>", pg, re.S):
        rows = [[html.unescape(re.sub(r"<[^>]+>|\s+", " ", c)).strip() for c in re.findall(r"<t[dh].*?</t[dh]>", r, re.S)] for r in re.findall(r"<tr.*?</tr>", tb, re.S)]
        if len(rows) < 2: continue
        H = [" ".join(x.split()) for x in rows[0]]
        ix = {k: next((i for i, x in enumerate(H) if w in x), None) for k, w in (("m", "المباراة"), ("t", "الإمارات"), ("c", "القنا"), ("k", "المعلق"))}
        if ix["c"] is None: ix["c"] = next((i for i, x in enumerate(H) if "القنوات" in x or "القناة" in x), None)
        if None in (ix["m"], ix["t"], ix["c"]): continue
        for r in rows[1:]:
            if len(r) != len(H): continue
            nm = re.split(r"\s+[×xX]\s+|\s+-\s+", r[ix["m"]]); tm = re.search(r"(\d\d?):(\d\d)", r[ix["t"]])
            if len(nm) != 2 or not tm: continue
            mn = int(tm.group(1)) * 60 + int(tm.group(2)); mn += 1440 if mn < 180 else 0
            k = re.sub(r"^\(.*\)$", "", r[ix["k"]]).strip() if ix["k"] is not None else ""
            out.append((mn, nm[0].strip(), nm[1].strip(), r[ix["c"]], "" if "معلن" in k or "يحدد" in k or k in ("-", "–") else k))
    if not pg: print("المعلقون: «المشهد» رجّع صفحة فاضية (يصير من GitHub دايماً؛ مهمة «تصليح القنوات والمعلقين» تقرا المقال بدله)"); return out
    if not out: HEALTH.append(f"مقال المعلقين (المشهد) موجود وما قرينا منه شي ({pg.count('<table')} جدول، {len(pg)} حرف)")
    return out

def rows_kooora(pg):
    """جدول كووورة اليومي: [(دقيقة بتوقيت الإمارات، أرض، ضيف، [(نص القناة، المعلق)])]. المباراة على قناتين: الصف الثاني فيه القناة والمعلق بس"""
    out = []
    for tb in re.findall(r"<table.*?</table>", pg, re.S):
        rows = [[" ".join(html.unescape(re.sub(r"<[^>]+>", " ", c)).split()) for c in re.findall(r"<t[dh].*?</t[dh]>", r, re.S)] for r in re.findall(r"<tr.*?</tr>", tb, re.S)]
        if not rows or len(rows[0]) != 4 or "المباراة" not in rows[0][0] or "القنوات" not in rows[0][2] or "التعليق" not in rows[0][3]: continue
        cur = None
        for c in rows[1:]:
            if len(c) == 4:
                g = re.split(r"\s+[-–×]\s+", c[0]); t = re.search(r"(\d\d?):(\d\d)\s*الإمارات", c[1]); k = re.search(r"(\d\d?):(\d\d)\s*السعودية", c[1]); x = t or k; cur = None
                if len(g) != 2 or not x: continue
                mn = (int(x[1]) * 60 + int(x[2]) + (0 if t else 60)) % 1440; cur = (mn, g[0], g[1], []); out.append(cur)
            if cur and len(c) in (2, 4): cur[3].append((c[-2], c[-1] if known(c[-1]) else ""))
    return out
def kooora(day):
    d = dt.date.fromisoformat(day); nm = f"{d.day}-{MON[d.month - 1]}-{d.year}"
    sm = S.get("https://www.kooora.com/sitemap/google-news.xml", cache=S.SRC / "kooora_sm.xml", ttl=1500)
    u = next((u for u in re.findall(r"<loc>([^<]+)</loc>", sm) if re.search(rf"جدول-مباريات-اليوم-\D*{nm}-", urllib.parse.unquote(u))), None)
    if not u: print("كووورة: مقال", day, "ما نزل بعد"); return []
    r = rows_kooora(S.get(u, cache=S.SRC / f"kooora_{day}.html", ttl=1500))
    if not r: HEALTH.append("مقال كووورة موجود وما قرينا منه شي، يمكن شكله تغيّر")
    return r
def kooora_match(out, rows):
    """{المباراة: [(رمز القناة، المعلق)]}"""
    T = out["teams"]; ours = [(m["id"], m["mins"] % 1440, T[m["home"]]["ar"], T[m["away"]]["ar"]) for m in out["matches"]]
    hit = pair(ours, [(i, *r[:3]) for i, r in enumerate(rows)])
    return {k: [(c, n) for t, n in rows[i][3] if (c := ys_code(t, out))] for k, i in hit.items()}
def kooora_names(out, K):
    """معلق من كووورة لقناة عندنا وناقصها معلق. ما نبدل اسم من مصدر ثاني"""
    n = 0
    for m in out["matches"]:
        for c, k in K.get(m["id"], []):
            com = m.get("com") or {}
            if k and c in m["channels"] and not com.get(c) and who(k) not in {who(x) for x in com.values()}: m["com"] = {**com, c: k}; place(m); n += 1
    return n

def tied(k):
    """عمود المعلق في مقال «المشهد»: «محمد الشامسي (أبوظبي HD1) / عمر الطنيجي (دبي HD1)» ← ({القناة: المعلق}، [أسماء بلا قناة]).
    كنا ناخذ النص كله اسماً واحداً ونرميه إذا للمباراة أكثر من قناة، فضاع معلق دبي الرياضية (30 ديسمبر)"""
    com, names = {}, []
    for x in re.split(r"\s*(?:/|،|\+|\|)\s*", k or ""):
        g = re.match(r"([^()]+?)\s*\(([^()]+)\)$", x.strip()); n = (g.group(1) if g else x).strip(); c = ys_channel(g.group(2)) if g else ""
        if not known(n) or "(" in n: continue
        if c: com[c] = n
        else: names.append(n)
    return com, names

_G = {}
def en_names(day): return {g[s]["id"]: g[s]["name"] for g in games(day, 1)["games"] for s in ("homeCompetitor", "awayCompetitor")}
def games(day, lang=27):
    if (day, lang) not in _G: _G[(day, lang)] = _games(day, Q.replace("langId=27", f"langId={lang}"))
    return _G[(day, lang)]
def _games(day, Q):
    d = dt.date.fromisoformat(day); e = d + dt.timedelta(1)
    try: return json.loads(S.get(f"{API}games/allscores/?{Q}&sports=1&startDate={d:%d/%m/%Y}&endDate={e:%d/%m/%Y}&showOdds=false&onlyMajorGames=false&withTop=false"))
    except Exception as x: print("365 failed", x); return {"games": [], "competitions": []}
def venue(gid):
    try: v = json.loads(S.get(f"{API}game/?{Q}&gameId={gid}"))["game"].get("venue") or {}
    except Exception as x: print("365 venue", gid, x); return ""
    n = re.sub(r"\bارينا\b", "أرينا", (v.get("name") or "").strip())
    return clean(n) if re.search(r"[ء-ي]", n) else ""
VF = json.load(open(DATA / "venue_fix.json")) if (DATA / "venue_fix.json").exists() else {}   # أسماء ملاعب مصححة يدوياً
def clean(n):
    n = " ".join(n.split()); n = VF.get(n, n)
    return re.sub(r"\s+-\s+", "، ", re.sub(r"^ستاد ", "استاد ", n))
def from_details(day):
    """أسماء الملاعب المراجعة (data/ar_venues.json عبر details.py) لها الأولوية"""
    f = DATA / f"det_{day}.json"
    if not f.exists(): return
    det = json.load(open(f))
    for p in (DATA / f"day_{day}.json", DATA / "today.json"):
        if not p.exists(): continue
        d = json.load(open(p))
        if d.get("date") != day: continue
        for m in d["matches"]:
            v = (det.get(m["id"]) or {}).get("v")
            if v: m["v"] = v
        json.dump(d, open(p, "w"), ensure_ascii=False)
AN = DATA / "ar_names.json"
def arabic_names(out):
    """نادٍ جديد بلا اسم عربي: نأخذ اسمه العربي من 365 (نفس المعرّف في النسختين العربية والإنجليزية) ونحفظه"""
    from verify import en_sim
    T = out["teams"]; todo = [m for m in out["matches"] if any(not re.search("[ء-ي]", T[m[s]]["ar"]) for s in ("home", "away"))]
    if not todo: return
    EN = en_names(out["date"]); t0 = dt.datetime.fromisoformat(out["date"] + "T00:00:00+04:00"); names = json.load(open(AN)); n = 0
    sc = lambda t, c: max(sim(t["ar"], c["name"]) if re.search("[ء-ي]", t["ar"]) else 0, en_sim(t["k"] + [re.sub(r"\s*\(.*\)", "", t["ar"]).lower()], EN.get(c["id"], "-")))
    for m in todo:
        c = [(sc(T[m["home"]], g["homeCompetitor"]) + sc(T[m["away"]], g["awayCompetitor"]), min(sc(T[m["home"]], g["homeCompetitor"]), sc(T[m["away"]], g["awayCompetitor"])), i) for i, g in enumerate(games(out["date"])["games"])
             if abs((dt.datetime.fromisoformat(g["startTime"]) - t0).total_seconds() / 60 - m["mins"]) <= 180]
        if not c: continue
        tot, lo, i = max(c)
        if tot < 1.35 or lo < .55: continue   # .45 سمّى «Al Qwarah» الطليعة (27 ديسمبر)
        g = games(out["date"])["games"][i]
        for s in ("home", "away"):
            t, nm = T[m[s]], g[s + "Competitor"]["name"]
            if not re.search("[ء-ي]", t["ar"]) and re.search("[ء-ي]", nm): names[t["ar"]] = nm; t["ar"] = nm; n += 1
    json.dump(names, open(AN, "w"), ensure_ascii=False, indent=0)
    print("أسماء عربية جديدة من 365:", n)

def pieces365(day):
    """المعلقون من مقالات 365 «القنوات الناقلة لمباراة …» (تنزل قبل المباراة بيوم): [(أرض، ضيف، [المعلقون])]"""
    d = dt.date.fromisoformat(day); out = []
    try: sm = S.get("https://www.365scores.com/ar/news/magazine/post-sitemap1.xml", cache=S.SRC / "sm365.xml", ttl=2400)
    except Exception as e: print("مقالات 365:", e); return out
    since = (d - dt.timedelta(2)).isoformat(); n = 0
    for u, lm in re.findall(r"<loc>([^<]+)</loc>\s*<lastmod>([^<]+)", sm):
        name = urllib.parse.unquote(u).rstrip("/").split("/")[-1]
        if lm[:10] < since or not name.startswith("القنوات-الناقلة") or "اليوم" in name: continue
        n += 1
        if n > 40: break
        try: pg = S.get(urllib.parse.quote(urllib.parse.unquote(u), safe=":/"), cache=S.SRC / ("p" + re.sub(r"\W", "", lm)[:14] + str(abs(hash(name)) % 9999) + ".html"), ttl=86400)
        except Exception: continue
        kv = {}
        for r in re.findall(r"<tr.*?</tr>", pg, re.S):
            c = [" ".join(html.unescape(re.sub(r"<[^>]+>", " ", x)).split()) for x in re.findall(r"<t[dh].*?</t[dh]>", r, re.S)]
            if len(c) == 2: kv[c[0]] = c[1]
        g = re.split(r"\s+ضد\s+", kv.get("المباراة", "")); dm = re.search(r"(\d{1,2})\s+\S+\s+20\d\d", kv.get("التاريخ", ""))
        k = kv.get("المعلق", "")
        if len(g) != 2 or not dm or int(dm.group(1)) != d.day or not re.search("[ء-ي]{3}", k) or re.search("يعلن|يحدد|غير", k): continue
        out.append((g[0], g[1], [x.strip() for x in re.split(r"\s+[–-]\s+|،|/|\s+و(?=[ء-ي]+ [ء-ي]+$)", k) if x.strip()]))
    return out

MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
def code365(t, out):
    """قنوات 365 مكتوبة بالإنجليزي: نفس الرمز اللي يعطيه YSscores لنفس القناة. غير المعروفة نتركها"""
    for pat, ar in ((r"iraqi?\s+syriac", "العراقية السريانية"), (r"iraqi?\s+sport", "العراقية الرياضية"), (r"moroc", "الرياضية المغربية"), (r"algeria", "التلفزيون الجزائري"), (r"kuwait", "الكويت الرياضية"), (r"oman", "عمان الرياضية"), (r"jordan", "الأردن الرياضية")):
        if re.search(pat, t, re.I): return ys_code(ar, out)
    c = ys_channel(t) or ys_channel(re.sub(r"\([^)]*\)", " ", t))   # «قنوات ثمانية (Thmanyah)»: الاسم مكرر بالإنجليزي بين قوسين
    return c if c in out["channels"] else ""
def rows365(pg):
    """جداول مقال 365: [(أرض، ضيف، نص القناة)]. نعرف العمود من عنوانه، لأنهم يزيدون أعمدة (1 يناير: «البطولة» أول عمود).
    نعدّ من آخر الصف: لو عمود البطولة مدموج على كذا صف، الصفوف اللي تحته تنقص خانة من أولها"""
    res = []
    for tb in re.findall(r"<table.*?</table>", pg, re.S):
        gi = ci = None
        for tr in re.findall(r"<tr.*?</tr>", tb, re.S):
            c = [" ".join(html.unescape(re.sub(r"<[^>]+>", " ", x)).split()) for x in re.findall(r"<t[dh].*?</t[dh]>", tr, re.S)]
            if gi is None:
                a = [i for i, x in enumerate(c) if "المباراة" in x or "المباريات" in x]; b = [i for i, x in enumerate(c) if re.search("القناة|القنوات", x)]
                if a and b and a[0] != b[0]: gi, ci = a[0] - len(c), b[0] - len(c)
                continue
            if len(c) < max(-gi, -ci): continue
            g = re.split(r"\s+(?:ضد|[×xX])\s+", c[gi])   # من 30 ديسمبر يكتبونها «×»
            if len(g) == 2: res.append((g[0], g[1], c[ci]))
    return res
def daily365(out):
    """مقال 365 «القنوات الناقلة لمباريات اليوم …»: كل قنوات كل مباراة [(أرض، ضيف، [الرموز]، هل عرفنا كل القنوات)]"""
    d = dt.date.fromisoformat(out["date"]); res = []
    sm = S.get("https://www.365scores.com/ar/news/magazine/post-sitemap1.xml", cache=S.SRC / "sm365.xml", ttl=2400)
    for u, lm in sorted(re.findall(r"<loc>([^<]+)</loc>\s*<lastmod>([^<]+)", sm), key=lambda x: x[1], reverse=True):
        name = urllib.parse.unquote(u)
        if lm[:10] < (d - dt.timedelta(1)).isoformat(): break
        if "القنوات-الناقلة-لمباريات-اليوم" not in name: continue
        pg = S.get(urllib.parse.quote(name, safe=":/"), cache=S.SRC / f"d365_{re.sub(chr(92) + 'D', '', lm)[:14]}.html", ttl=86400)
        h1 = " ".join(re.sub(r"<[^>]+>", " ", "".join(re.findall(r"<h1.*?</h1>", pg, re.S)[:1])).split())
        if not re.search(rf"\b{d.day} {MON[d.month - 1]} {d.year}", h1): continue
        for h, a, ch in rows365(pg):
            cs = [code365(x, out) for x in re.split(r"\s*(?:/|،|\+|\|)\s*", ch) if x]
            ok = [x for x in dict.fromkeys(cs) if x]
            if ok: res.append((h, a, ok, all(cs)))
        if not res: HEALTH.append("مقال قنوات 365 موجود وما قرينا منه شي، يمكن شكله تغيّر")
        break
    return res

def comp_logo(cid):
    n = f"cp{cid}"
    if S.has_crest(n + ".png", CREST): return n
    return n if S.fetch_crest(f"https://imagecache.365scores.com/image/upload/f_png,w_240,h_240,c_limit,q_auto:good,dpr_2/v1/Competitions/{cid}", CREST / (n + ".png")) else ""

def team_logo(cid):
    n = f"cm{cid}.png"
    if S.has_crest(n, CREST): return n
    return S.fetch_crest(f"https://imagecache.365scores.com/image/upload/f_png,w_250,h_250,c_limit,q_auto:good,dpr_2/v1/Competitors/{cid}", CREST / n)

# ---------- جدول بث beIN الرسمي (bein.com): القناة الدقيقة لكل مباراة قبل يوم وأكثر ----------
GURL = "https://www.bein.com/en/epg-ajax-template/?action=epg_fetch&category=sports&serviceidentity=bein.net&offset=00&mins=00&cdate=%s&language=AR&postid=25356&loadindex=0"
def gcode(img):
    """ملف صورة القناة ← رمزنا. القنوات الإنجليزية والفرنسية بديل فقط لو ما في قناة عربية"""
    for pat, f in ((r"SPORTS(\d)_ENGLISH", "e%s"), (r"SPORTS(\d)_FRENCH", "f%s"), (r"XTRA_?(?:Digital_)?0?(\d)", "x%s"), (r"SPORTS(\d)\d?(?:_DIGITAL|\.png)", "b%s")):
        m = re.search(pat, img, re.I)
        if m: return f % m.group(1)
    return ""
def guide(day):
    """[(بداية ونهاية بدقايق توقيت الإمارات، أرض، ضيف، الرمز)] للبث المباشر فقط. توقيت الجدول: الدوحة (+3)"""
    t0 = dt.datetime.fromisoformat(day); out = set()
    for n in (0, 1):
        d = (t0 + dt.timedelta(n)).strftime("%Y-%m-%d")
        try: h = S.get(GURL % d, cache=S.SRC / f"bein_{d}.html", ttl=3 * 3600)
        except Exception as e: print("جدول beIN تعذّر", d, e); continue
        for b in re.split(r"<div class='row no-gutter' id=channels_", h)[1:]:
            im = re.search(r"src='[^']*/([^/']+)'", b); c = gcode(im.group(1)) if im else ""
            if not c: continue
            for l in re.findall(r"<li live='1'.*?</li>", b, re.S):
                t = re.search(r"class=title>(.*?)</p>", l, re.S); w = re.search(r"data-start='(\d{4}-\d\d-\d\d \d\d:\d\d)[^']*' data-end='(\d{4}-\d\d-\d\d \d\d:\d\d)", l)
                x = re.match(r"(.+?)\s+vs?\.?\s+(.+?)\s+-\s+(.*)", html.unescape(t.group(1)).strip()) if t and w else None
                if not x or re.search(r"avant match|women|padel|u-?\d\d|basket|volley|handball", t.group(1), re.I): continue
                mn = [int((dt.datetime.fromisoformat(w.group(i)) - t0).total_seconds() / 60) + 60 for i in (1, 2)]
                out.add((mn[0], mn[1], x.group(1), x.group(2), c))
    return sorted(out)
def gmatch(M, T, G):
    from build import norm_en
    def r(keys, n):
        n = norm_en(n); best = 0
        for k in keys:
            k = k.split("@")[0]
            if not re.search("[a-z]", k) or re.match(r"(uae|api|yk|es|fs)[_:]", k): continue
            if k == n: return 1
            a, b = set(k.split()), set(n.split())
            v = .9 if min(len(k), len(n)) >= 4 and (k in n or n in k) else .85 if any(len(w) > 4 for w in a & b) else difflib.SequenceMatcher(None, k, n).ratio()
            best = max(best, v)
        return best
    res = {}
    for m in M:
        for mn, en, h, a, c in G:
            if not (m["mins"] - 200 <= mn <= m["mins"] + 10 and en >= m["mins"] + 90): continue   # البث يشمل المباراة كاملة (مع الاستوديو قبلها)
            u = [r(T[m["home"]]["k"], h), r(T[m["away"]]["k"], a)]; v = [r(T[m["home"]]["k"], a), r(T[m["away"]]["k"], h)]
            if any(sum(x) >= 1.5 or (max(x) >= .9 and min(x) >= .4) for x in (u, v)): res.setdefault(m["id"], set()).add(c)
    for k, v in res.items():
        ar = {c for c in v if c[0] in "bx"}; res[k] = sorted(ar or v)
    return res
bein = lambda c: bool(re.fullmatch(r"[bxef]\d|bn", c))
def apply_guide(out, old):
    M, T = out["matches"], out["teams"]; G = guide(out["date"]); READ["جدول beIN"] = len(G); g = gmatch(M, T, G); n = 0
    for m in M:
        cs = g.get(m["id"]) or (old.get(m["id"], {}).get("g") if not G else None)
        com = m.get("com") or {}; key = next(iter(com), None); m.pop("g", None)
        if cs:
            n += 1; m["g"] = cs; rest = [c for c in m["channels"] if not bein(c) and c not in ("na", "tod")]
            first = [key] if key in cs else []
            m["channels"] = first + [c for c in cs if c not in first] + rest + ["tod"]
            if key and bein(key) and key not in cs:   # رقم القناة تغيّر في الجدول الرسمي
                n0 = com.pop(key); m["com"] = com
                if len(cs) == 1: com[cs[0]] = n0
                place(m, (m.get("cm") or []) + [n0])
        elif not key and any(re.fullmatch(r"b\d", c) for c in m["channels"]) and not m.get("yc"):   # رقم افتراضي غير مؤكد: نكتب الشبكة فقط
            m["channels"] = ["bn"] + [c for c in m["channels"] if not re.fullmatch(r"b\d", c)]
    print(f"جدول beIN: {len(G)} بث مباشر، طابقنا {n} مباراة")

# ---------- الجداول الرسمية للكأس ودبي الرياضية: يكفي جدول القناة بروحه (إذن إبراهيم الدايم، 1 يناير 2027) ----------
ALKASS = "https://shoofapi.alkass.net/Mix/tv-guide-web.php?channel_name=%s"   # نفس اللي تقراه صفحة alkass.net/tvguide. اليوم الحالي بس، بتوقيت الدوحة
KAS = ("one", "two", "three", "four", "five", "six", "seven", "eight")
DUBAI = "https://d1vr1mlm6fadud.cloudfront.net/content/channels/%s?region=US&maxParentalRatings=18&language=en-US&platform=web&byListingTime=%d~%d"   # دليل دبي+ (dubaiplus.net/epg)، 72 ساعة بالكثير
DXB = {"dx1": 702096936067, "dx2": 702096936079}
SPLAY = "https://epg.aws.playco.com/api/v1.1/epg/category/events/a4f8f86fa35f4e6d918adcc3346be98e-sp?ts_start=%d&ts_end=%d&lang=en&pg=18&category=all&page=1&limit=10&pageNumberForCache=1&x-geo-country=AE"   # دليل STARZPLAY، المنصة الرسمية لأبوظبي الرياضية
SPC = {"admnadsports1": "ad1", "admnadsports2": "ad2"}
def rows_splay(s, day):
    t0 = dt.datetime.fromisoformat(day + "T00:00:00+04:00").timestamp()
    return [(int((e["tsStart"] - t0) / 60), int((e["tsEnd"] - t0) / 60), e["title"], SPC[c["slug"]]) for c in json.loads(s)["data"] if c.get("slug") in SPC for e in c["events"]]
def splay(day, ttl=3000):
    t0 = dt.datetime.fromisoformat(day + "T00:00:00+04:00"); out = []
    for h in (9, 17):   # الدليل يرد 18 ساعة بالكثير في كل طلب
        a = int(t0.timestamp()) + h * 3600
        try: out += rows_splay(S.get(SPLAY % (a, a + 12 * 3600), cache=S.SRC / f"sp_{day}_{h}.json", ttl=ttl), day)
        except Exception as e: print("دليل أبوظبي الرياضية تعذّر", repr(e))
    if not out and t0 < dt.datetime.now(t0.tzinfo) + dt.timedelta(days=2): HEALTH.append("دليل أبوظبي الرياضية ما انقرا")
    return sorted(set(out))
def ad_slots(M, rows):
    """دليل أبوظبي يكتب «ADNOC Pro League» بلا أسماء الفرق. المباراة المباشرة قبلها استوديو على نفس القناة وتبدا مع ضربة البداية.
    مباراة وحدة في هالوقت: هي اللي على القناة. مباراتين على قناتين: الثنتين على أبوظبي الرياضية بلا رقم، لأن الدليل ما يقول أي وحدة على أي قناة"""
    L = [m for m in M if m["league"] == "301" and m["status"] != "PST"]; out = {}
    studio = {(c, e) for a, e, t, c in rows if re.match(r"studio: adnoc pro league", t, re.I)}
    live = [(a, c) for a, e, t, c in rows if re.match(r"adnoc pro league(?! magazine)", t, re.I) and (c, a) in studio and e - a >= 90]
    for m in L:
        same = [o for o in L if abs(o["mins"] - m["mins"]) <= 20]; cs = sorted({c for a, c in live if abs(a - m["mins"]) <= 5})
        if len(same) == 1 and cs: out[m["id"]] = cs[0]
        elif len(same) > 1 and len(same) == len(cs): out[m["id"]] = "ad"
    return out
def apply_splay(out, ids=None, ttl=3000):
    """أبوظبي الرياضية للدوري الإماراتي. نضيف القناة بس، وما نبدل رقم عندنا من مصدر ثاني"""
    M, T = out["matches"], out["teams"]; todo = [m for m in M if m["league"] == "301" and m["status"] not in ("FT", "PST") and (ids is None or m["id"] in ids)]
    if not todo: return 0
    rows = splay(out["date"], ttl); slot = ad_slots(M, rows); n = 0
    for m in todo:
        for c in [slot.get(m["id"])]:
            have = [x for x in m["channels"] if c and net(x) == net(c)]
            if not c or c not in out["channels"] or c in have: continue
            if any(x != net(x) for x in have):
                if c != net(c): DIFFER.append(f"{T[m['home']]['ar']} × {T[m['away']]['ar']}: عندنا {'+'.join(have)} ودليل أبوظبي الرياضية {c}")
                continue
            m["channels"] = [c if x in have else x for x in m["channels"] if x != "na"] if have else [x for x in m["channels"] if x not in ("na", "tod")] + [c] + [x for x in m["channels"] if x == "tod"]
            if have and have[0] in (m.get("com") or {}): m["com"] = {c if k == have[0] else k: v for k, v in m["com"].items()}
            m["yc"] = 1; n += 1
    print(f"دليل أبوظبي الرياضية: {len(rows)} برنامج، طابقنا {len(slot)} مباراة، وتغيّر {n}")
    return n

NOTFOOT = r"basket|volley|hand\s?ball|futsal|rugby|women|ladies|girls|padel|tennis|\bu-?\d\d\b|youth|reserve|beach|highlight|magazine|studio|سيدات|سلة|طائرة|ملخص"
def rows_kas(s, code, day):
    """[(بداية، نهاية بدقايق الإمارات، العنوان، الرمز)]"""
    t0 = dt.datetime.fromisoformat(day); mn = lambda x: int((dt.datetime.fromisoformat(x[:19]) - t0).total_seconds() / 60) + 60
    return [(mn(x["start_time"]), mn(x["end_time"]), html.unescape(x.get("name") or ""), code) for x in json.loads(s)]
def rows_dxb(s, code, day):
    t0 = dt.datetime.fromisoformat(day + "T00:00:00+04:00").timestamp(); mn = lambda x: int((x / 1000 - t0) / 60)
    return [(mn(x["startTime"]), mn(x["endTime"]), x["program"]["title"], code) for x in json.loads(s)["entries"][0]["listings"]]
def official(day, ttl=3000):
    """كل برامج القنوات الرسمية في هاليوم. قناة ما انقرت أو تغيّر شكلها: ما ناخذ منها شي وينبهنا status.json"""
    now = dt.datetime.now(dt.timezone(dt.timedelta(hours=4))); t0 = dt.datetime.fromisoformat(day + "T00:00:00+04:00"); out = []; bad = []
    jobs = [(c, DUBAI % (i, t0.timestamp() * 1000, (t0.timestamp() + 30 * 3600) * 1000), rows_dxb) for c, i in DXB.items()] if t0 < now + dt.timedelta(days=2) else []
    if day == (now - dt.timedelta(hours=1)).date().isoformat(): jobs += [(f"k{i}", ALKASS % n, rows_kas) for i, n in enumerate(KAS, 1)]   # جدولهم لليوم بس: باكر ما نسأله
    for c, u, f in jobs:
        try: r = f(S.get(u, cache=S.SRC / f"of_{c}_{day}.json", ttl=ttl), c, day)
        except Exception as e: print("جدول رسمي تعذّر", c, repr(e)); r = []
        if r: out += r
        else: bad.append(c)
    for k, nm in (("dx", "دبي الرياضية"), ("k", "الكأس")):
        x = [c for c in bad if net(c) == k]
        if x: HEALTH.append(f"جدول {nm} الرسمي ما انقرا ({'، '.join(x)})")
    return out
def title_teams(t):
    """عنوان البرنامج ← (أرض، ضيف) بالإنجليزي، أو None إذا مب مباراة كرة قدم"""
    if re.search(NOTFOOT, t, re.I): return None
    x = re.split(r"\s+(?:vs?\.?|×|x)\s+", t, flags=re.I)
    if len(x) != 2: return None
    a = re.split(r"\s[-–]\s|[()]", re.sub(r"\((?:UAE|Qatar|Oman|KSA|Kuwait|Bahrain|Iraq|Saudi Arabia)\)", " ", x[0]))[-1]
    b = re.split(r"[()]|\bUAE\b|\s20\d\d|\s[-–]\s", x[1])[0]
    return (a.strip(), b.strip()) if a.strip() and b.strip() else None
def same_team(keys, name, left=True):
    """اسم الفريق في العنوان هو فريقنا؟ قبله ممكن يكون اسم البطولة («AMIR CUP Mesaimeer»)، فنقارن آخر الكلمات للأرض وأولها للضيف"""
    from build import norm_en
    w = norm_en(name).split(); cut = [" ".join(w[-i:] if left else w[:i]) for i in range(1, min(len(w), 4) + 1)]
    for k in {norm_en(k.split("@")[0]) for k in keys if "@" in k and re.match("[a-z]", k)}:
        if not k: continue
        if any(k == c or (min(len(k), len(c)) >= 5 and difflib.SequenceMatcher(None, k, c).ratio() >= .82) for c in cut): return True
        if w and len(" ".join(w)) >= 4 and set(w) <= set(k.split()): return True   # «Kalba» عندنا «ittihad kalba»
    return False
def off_match(M, T, rows, late=10):
    """{المباراة: [رموز القنوات]}. الفريقين لازم يتطابقون، والبرنامج يبدا مع المباراة (الإعادة وقتها غير) ويغطيها كاملة"""
    res = {}; R = [(a, b, tt, c) for a, b, t, c in rows if (tt := title_teams(t))]
    for m in M:
        H, A = T[m["home"]]["k"], T[m["away"]]["k"]
        for a, b, (x, y), c in R:
            if not (m["mins"] - 45 <= a <= m["mins"] + late and b >= m["mins"] + 90): continue
            if (same_team(H, x) and same_team(A, y, False)) or (same_team(A, x) and same_team(H, y, False)): res.setdefault(m["id"], set()).add(c)
    return {k: sorted(v) for k, v in res.items()}
def apply_official(out, ids=None, ttl=3000):
    """نحط القناة اللي أعلنتها في جدولها. لو عندنا من مصدر ثاني رقم غيره: ما نبدله، ونكتبه في DIFFER عشان ينسأل إبراهيم. يرجع عدد اللي تغيرت"""
    M, T = out["matches"], out["teams"]; todo = [m for m in M if m["status"] not in ("FT", "PST") and (ids is None or m["id"] in ids)]
    if not todo: return 0
    rows = official(out["date"], ttl); READ["جدول دبي والكأس"] = len(rows); hit = off_match(M, T, rows); near = off_match(M, T, rows, 60); n = 0
    nm = lambda m: f"{T[m['home']]['ar']} × {T[m['away']]['ar']}"
    for m in todo:
        b = (list(m["channels"]), dict(m.get("com") or {})); cs = hit.get(m["id"], [])
        for k in ("dx", "k"):
            o = [c for c in cs if net(c) == k and c in out["channels"]]; have = [c for c in m["channels"] if net(c) == k]; num = [c for c in have if c != k]
            if not o:
                # الجدول انقرا وقت المباراة وما فيه المباراة، واحنا كاتبين القناة
                on = {c for a, e, _, c in rows if net(c) == k and a <= m["mins"] + 45 < e}
                if have and m["status"] == "NS" and on >= (set(DXB) if k == "dx" else set(num) or {"k1"}) and m["id"] not in near: DIFFER.append(f"{nm(m)}: كاتبين {'+'.join(have)} وجدول القناة الرسمي ما فيه المباراة")
                continue
            if num and not set(num) & set(o):
                if m.get("yc") and not set(num) & set(m.get("ofc") or []):
                    DIFFER.append(f"{nm(m)}: عندنا {'+'.join(num)} وجدول القناة الرسمي {'+'.join(o)}"); continue
            new = [c for c in num if c in o] or (o[:1] if k == "k" else o)   # الكأس تكرر نفس البث على أكثر من قناة: نكتب الأولى
            if k == "dx": new = list(dict.fromkeys(new + o))
            i = m["channels"].index(have[0]) if have else None; com = dict(m.get("com") or {}); old = [com.pop(c) for c in have if c in com and c not in new]
            rest = [c for c in m["channels"] if c not in have and c != "na"]; i = len([c for c in rest if c != "tod"]) if i is None else i
            m["channels"] = rest[:i] + new + rest[i:]; m["yc"] = 1; m["ofc"] = [c for c in m.get("ofc") or [] if net(c) != k] + new
            if old and len(new) == 1 and new[0] not in com: com[new[0]] = old[0]
            elif old: m["com"] = com; place(m, (m.get("cm") or []) + old); com = m.get("com") or {}
            if com: m["com"] = com
            else: m.pop("com", None)
        n += b != (m["channels"], m.get("com") or {})
    for m in todo:   # رقم أعلنته القناة لمباراة، وكاتبينه لمباراة ثانية في نفس الوقت: الثانية تبقى باسم الشبكة بلا رقم
        for c in [c for c in m["channels"] if net(c) in ("dx", "k") and c != net(c) and c not in hit.get(m["id"], []) and net(c) in out["channels"]]:
            if any(c in hit.get(o["id"], []) and abs(o["mins"] - m["mins"]) < 105 for o in M if o is not m):
                m["channels"] = list(dict.fromkeys(net(c) if x == c else x for x in m["channels"])); n += 1
                if c in (m.get("com") or {}): m["com"] = {net(c) if x == c else x: v for x, v in m["com"].items()}
    print(f"الجداول الرسمية (دبي والكأس): {len(rows)} برنامج، طابقنا {len(hit)} مباراة، وتغيّر {n}")
    return n

# ---------- شعارات الأندية الحالية من 365scores (رقم النسخة يتغير مع كل شعار جديد، فالتحديث تلقائي) ----------
KEEP = json.load(open(DATA / "logo_keep.json")) if (DATA / "logo_keep.json").exists() else {}   # شعار معتمد يدوياً: معرّف الفريق ← ملف. له الأولوية دائماً
LV = DATA / "logo365.json"
FIXED = {k: v for k, v in (json.load(open(DATA / "logo_fix.json")) if (DATA / "logo_fix.json").exists() else {}).items() if "@" in k}   # الاسم@البلد ← شعار مراجَع بالعين
def fixed_crest(t): return next((FIXED[k] for k in t.get("k", []) if k in FIXED), "")
def crest365(key, g, cur):
    """شعار 365 إذا كان واضحاً (200 بكسل فأكثر) أو إذا كان شعارنا مختلفاً عنه. وإلا نبقى على شعارنا لأنه أوضح"""
    mem = json.load(open(LV)) if LV.exists() else {}; fn = f"cm{g['id']}v{g.get('imageVersion', 1)}.png"
    if fn in mem and (not mem[fn] or S.has_crest(fn, CREST)): return mem[fn]
    if not S.fetch_crest(f"https://imagecache.365scores.com/image/upload/f_png,w_250,h_250,c_limit,q_auto:good,dpr_2/v1/Competitors/{g['id']}", CREST / fn): return ""
    from PIL import Image, ImageChops, ImageStat
    def px(p):
        a = Image.open(p).convert("RGBA").resize((48, 48)); b = Image.new("RGBA", a.size, "white"); b.alpha_composite(a); return b.convert("RGB")
    use = max(Image.open(CREST / fn).size) >= 200 or not cur
    if not use and (CREST / cur).exists(): use = sum(ImageStat.Stat(ImageChops.difference(px(CREST / fn), px(CREST / cur))).mean) / 3 > 45
    if not use: (CREST / fn).unlink()
    mem[fn] = fn if use else ""; json.dump(mem, open(LV, "w"), indent=0); return mem[fn]

# ---------- كل معلق جنب قناته ----------
# المعلق ينكتب جنب قناة فقط إذا المصدر ذكر القناة معه، أو إذا ما للمباراة إلا قناة واحدة.
# غير ذلك ينكتب اسمه مرة وحدة للمباراة (cm) بلا تخمين.
def net(c): return "bein" if re.fullmatch(r"[bx]\d|bn", c) else re.sub(r"\d+$", "", c)
def who(n): return norm(n).replace(" ", "")   # «عبدالله» و«عبد الله» اسم واحد
def known(k): return bool(re.search(r"[ء-ي]{3}", k or "")) and not re.search(r"غير مدرج|غير محدد|غير معروف|يعلن|معلن|يحدد", k)
def place(m, names=None):
    names = [n for n in (names if names is not None else m.get("cm") or []) if known(n)]
    com = {c: n for c, n in (m.get("com") or {}).items() if known(n) and c not in ("na", "tod")}
    real = [c for c in m["channels"] if c not in ("na", "tod")]
    if len(names) == 1 and len(real) == 1 and not com: com = {real[0]: names[0]}
    left = [n for n in names if who(n) not in {who(x) for x in com.values()}]
    for k, v in (("com", com), ("cm", left)):
        if v: m[k] = v
        else: m.pop(k, None)


# ---------- YSscores: القناة والمعلق لكل مباراة (يغطي القنوات المحلية: عمان، الكويت، ثمانية…) ----------
YS = "https://www.ysscores.com/ar/"
YS_NAME = {k: v[0] for k, v in json.load(open(DATA / "ys_comps.json")).items() if k != "_note"}   # رقم البطولة عندهم ← اسمها عندنا
def ys_channel(t):
    t = re.sub(r"بي\s*[إا]ن\s*سبورتس?", "beIN SPORTS", t); t = re.sub(r"[إا]كسترا", "XTRA", t)
    c = channel(t)
    if c: return c
    if re.fullmatch(r"\s*(?:(?:قناة|قنوات|تطبيق|منصة)\s+)?(?:ثمانية|thmanyah)\s*", t, re.I): return "t0"   # «قنوات ثمانية» و«تطبيق ثمانية» هي ثمانية نفسها: مربع واحد
    for pat, c in ((r"الشارقة|sharjah", "shj"), (r"أبو\s?ظبي|abu dhabi", "ad"), (r"دبي|dubai", "dx"), (r"الكويت", "kw"), (r"المغربية", "ma"), (r"الجزائري", "dz")):
        if re.search(pat, t, re.I): return c
    return ""
def ys_code(t, out):
    """رمز القناة. قناة معلنة ما هي في قائمتنا تنضاف باسمها كما في المصدر، بدل ما تختفي وتطلع «لم تُعلن القناة»"""
    c = ys_channel(t); t = " ".join(re.sub(r"\bHD\b|\{[^}]*\}|\([^)]*سات\)", " ", t).split())   # «تمازيغت {8}» و«الوطنية 2 (يوتل سات)»: الرقم والقمر مب من اسم القناة
    if c: return c if c in out["channels"] else ""
    if len(t) < 3 or len(t) > 32 or re.search(r"غير|يعلن|معلن|يحدد|لا توجد|لا يوجد", t) or not re.search(r"[ء-يA-Za-z]{3}", t): return ""
    c = "z" + hashlib.md5(who(t).encode()).hexdigest()[:6]
    out["channels"].setdefault(c, [t, "", 0, {}, ""])
    return c
def ys_rows(s, comp="", day=None):
    """[(رابط، أرض، ضيف، دقيقة البداية بتوقيت الصفحة أو None للجارية والمنتهية، رقم البطولة، يوم الصفحة)]"""
    out = []; B = re.split(r'<div class="mb-row-shell">', s)
    for i, b in enumerate(B[1:]):
        comp = next(iter(re.findall(r'/championship/(\d+)/[^"]*"\s+class="champ-title"', B[i])[::-1]), comp)   # عنوان البطولة قبل مبارياتها
        x = re.search(r'<a\s[^>]*?href="(https://www\.ysscores\.com/ar/match/\d+/[^"]+?)"[^>]*?home_name="([^"]*)"\s+away_name="([^"]*)"', b)
        if not x: continue
        t = re.search(r'class="match-date">\s*(\d\d?):(\d\d)\s*(?:<i[^>]*>\s*([صم]))?', b)
        mn = (int(t.group(1)) % 12 + (12 if t.group(3) == "م" else 0)) * 60 + int(t.group(2)) if t and t.group(3) else None
        out.append((x.group(1), html.unescape(x.group(2)), html.unescape(x.group(3)), mn, comp, day))
    return out
def ys_same(o, r, off=None):
    """هل الصف ممكن يكون مباراتنا؟ نفس اليوم ونفس البطولة. نادي «الاتحاد» موجود في السعودية وليبيا ومصر…
    (31 ديسمبر: الاتحاد × الوطن الليبية باكر انربطت بالاتحاد × التعاون السعودية اليوم، وخذت قنواتها ومعلقينها).
    o[4:6]: بطولتنا ويومنا، r[4:6]: رقم البطولة ويوم الصفحة. اللي ما نعرفه ما نفحصه"""
    if len(o) < 6 or len(r) < 6: return True
    if YS_NAME.get(r[4], o[4]) != o[4]: return False
    if not r[5]: return True
    x = (dt.date.fromisoformat(o[5]) - dt.date.fromisoformat(r[5])).days * 1440 + o[1]   # دقايق من بداية يوم الصفحة بتوقيتنا
    if off is None: return -720 <= x < 2160   # ما نعرف توقيت الصفحة: أوسع فرق ممكن 12 ساعة
    f = off if off <= 720 else off - 1440; return f <= x < f + 1440
def ys_off(ours, rows):
    """فرق توقيت الصفحة عن الإمارات بالدقايق، من المباريات المتطابقة بالاسم. None: ما عرفناه"""
    df = [(o[1] - r[3]) % 1440 for o in ours for r in rows if r[3] is not None and sim(o[2], r[1]) + sim(o[3], r[2]) == 2 and ys_same(o, r)]
    return max(set(df), key=df.count) if df else None
def ys_pick(ours, rows, off=None, league=False):
    """ours: [(مفتاح، دقيقة، أرض، ضيف)] ← {مفتاح: رابط}. كل رابط لمباراة وحدة. توقيت الصفحة يتغير حسب مكان الجهاز، فنعرف الفرق من المباريات المتطابقة بالاسم.
    اسمان متشابهان في دوريين (حطين × الطليعة في سوريا والسعودية): الوقت يفصل بينهما، وبلا وقت نتركهما.
    league: الصفحة صفحة نفس البطولة ونفس اليوم. يكفي اسم واحد واضح ونفس الوقت، لأن الفريق ما يلعب مباراتين مع بعض («بتروجت» عندهم «السويس بتروجيت»)"""
    c = [(sim(o[2], r[1]) + sim(o[3], r[2]), min(sim(o[2], r[1]), sim(o[3], r[2])), i, j) for i, o in enumerate(ours) for j, r in enumerate(rows)]
    if off is None: off = ys_off(ours, rows)
    sure = lambda o, r: len(o) > 5 and len(r) > 5 and YS_NAME.get(r[4]) == o[4]   # نفس البطولة أكيد
    c = [x for x in c if x[1] >= .65 and x[0] >= 1.65 and ys_same(ours[x[2]], rows[x[3]], off)]
    def late(i, j):
        if off is None or rows[j][3] is None: return None
        x = (ours[i][1] - rows[j][3] - off) % 1440; return min(x, 1440 - x)
    # بلا وقت وبلا بطولة معروفة: الاسمين لازم يكونون واضحين («الوطن» و«التعاون» تشابههم .67)
    c = sorted(((t, -(late(i, j) or 0), i, j) for t, lo, i, j in c if (late(i, j) or 0) <= 30 and (late(i, j) is not None or lo >= .8 or sure(ours[i], rows[j]))), reverse=True)
    out, ui, uj = {}, set(), set()
    for t, l, i, j in c:
        if i in ui or j in uj: continue
        if any(x[3] == j and x[2] != i and x[2] not in ui and x[:2] == (t, l) for x in c): uj.add(j); continue   # مباراتان بنفس التشابه والوقت: ما نخمّن
        ui.add(i); uj.add(j); out[ours[i][0]] = rows[j][0]
    if league and off is not None:
        near = lambda i, j: ys_same(ours[i], rows[j], off) and max(sim(ours[i][2], rows[j][1]), sim(ours[i][3], rows[j][2])) >= .9 and (late(i, j) if late(i, j) is not None else 99) <= 5
        for i in set(range(len(ours))) - ui:
            js = [j for j in range(len(rows)) if j not in uj and near(i, j)]
            if len(js) == 1 and sum(near(k, js[0]) for k in set(range(len(ours))) - ui) == 1: out[ours[i][0]] = rows[js[0]][0]
    return out
def ys_list():
    """مباريات اليوم من صفحة YSscores"""
    s = S.get(YS + "fixtures", cache=S.SRC / "ys_fixtures.html", ttl=600)
    x = re.search(r'id="get_date"[^>]*?data-date="(\d{4}-\d\d-\d\d)', s)
    return ys_rows(s, day=x and x.group(1))
def ys_league(path, day):
    """مباريات بطولة من صفحتها في YSscores: تغطي باكر وأمس بعد، وصفحة اليوم لليوم فقط. نأخذ مباريات اليوم المطلوب (وجاره، لأن توقيت الصفحة غير توقيتنا)"""
    s = S.get(YS + path, cache=S.SRC / ("ys_l" + re.sub(r"\D", "", path) + ".html"), ttl=3000); d = dt.date.fromisoformat(day); out = {}
    for b in re.split(r'(?=<div class="matches-week-title)', s)[1:]:
        x = re.search(r'class="date">[^<]*?(\d\d)-(\d\d)-(\d{4})', b)
        if x and abs((dt.date(int(x[3]), int(x[2]), int(x[1])) - d).days) <= 1: out.update({r[0]: r for r in ys_rows(b, path.split('/')[1], f"{x[3]}-{x[2]}-{x[1]}")})   # الجارية تنكتب مرتين في الصفحة
    return list(out.values())
def ys_paths(leagues):
    """بطولتنا ← صفحتها في YSscores، من data/ys_comps.json بالاسم"""
    ids = {v[0]: k for k, v in json.load(open(DATA / "ys_comps.json")).items() if k != "_note"}
    return {l: f"championship/{ids[x['ar']]}/x" for l, x in leagues.items() if x["ar"] in ids}
# بطولات قنواتها تختلف من مباراة لمباراة: القنوات من المصدر فقط. إذا ما ذكرها يطلع «لم تُعلن القناة» بلا قناة ثابتة
YS_ONLY = {"301": "championship/9468/UAE-Pro-League"}
def ys_info(url, ttl=3000):
    """[(نص القناة، المعلق)] من قسم «معلومات اللقاء»"""
    u = urllib.parse.quote(url, safe=":/%"); c = S.SRC / ("ys_" + re.sub(r"\D", "", url.split("/match/")[1].split("/")[0]) + ".html")
    fresh = c.exists() and time.time() - c.stat().st_mtime < ttl
    for k in range(2):
        try: p = S.get(u, cache=c, ttl=ttl); break
        except urllib.error.HTTPError as e:
            if e.code != 429 or k: raise
            time.sleep(20)   # الموقع يحد عدد الطلبات: ننطر ونعيد مرة وحدة
    if not fresh: time.sleep(1.5)   # محفوظة عندنا: ما طلبنا شي من الموقع
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", p, flags=re.S)
    t = [x.strip(" \u200f\u200e") for x in html.unescape(re.sub(r"<[^>]+>", "\n", t)).split("\n")]; t = [x for x in t if x]
    if "معلومات اللقاء" not in t: return []
    i = t.index("معلومات اللقاء") + 1; end = next((j for j in range(i, len(t)) if t[j] in ("المزيد", "البطولة")), i)
    b = t[i:end]
    if b[:2] == ["القناة", "المعلق"]: v = b[2:]; return [(v[j], v[j + 1]) for j in range(0, len(v) - 1, 2)]
    if b[:1] == ["القناة"]:
        ch = b[1] if len(b) > 1 else ""; k = b[3] if len(b) > 3 and b[2] == "المعلق" else ""
        return [(ch, k)]
    return []
def merge(chs, src, others, lock=()):
    """قنوات المباراة من كل المصادر مع بعض. اللي كانت عندنا واختفت من مصدر تبقى، إلا إذا مصدر ثاني قرأناه الحين ما يذكرها بعد.
    رقم القناة تبدّل عند المصدر (أبوظبي 1 ← أبوظبي 2): ناخذ اليديد ونشيل القديم. lock: قنوات من الجدول الرسمي ما يغيرها غيره"""
    moved = lambda c: c not in src and c not in lock and c not in ("tod", "shd") and any(net(x) == net(c) and x not in (net(x), "bn") for x in src)
    keep = [c for c in chs if c != "na" and not moved(c) and (c in src or c == "tod" or not others or any(c in o for o in others))]
    for c in [*src, *(c for o in others for c in o)]:
        if c in keep: continue
        same = [x for x in keep if net(x) == net(c) and x != "tod"]
        if same == ["bn"] and c != "bn": keep[keep.index("bn")] = c           # beIN عامة ← رقم القناة
        elif not same or (c != net(c) and c != "bn" and any(c in o and x in o for o in (src, *others) for x in same)): keep.append(c)   # قناة ثانية من نفس الشبكة: فقط إذا المصدر ذكر الثنتين
        # نفس الشبكة برقم ثاني: نثق بمصدرنا (جدول beIN الرسمي) وما نضيف
    if any(c[0] in "bx" for c in keep) or "tod" in keep: keep = [c for c in keep if c != "tod"] + ["tod"]   # المنصة بعد القنوات
    return keep or ["na"]
def fix_busy(M, votes, codes):
    """قناة وحدة ما تنقل مباراتين في نفس الوقت. إذا المصادر عطتنا نفس الرقم لثنتين، الرقم يبقى للمباراة اللي أكدته مصادر أكثر،
    والثانية ينكتب لها اسم الشبكة بلا رقم («دبي الرياضية») لين يتأكد رقمها، ومعلقها يبقى معها. تعادلوا: الثنتين بلا رقم. ما نخمّن.
    votes: {(المباراة، القناة): عدد المصادر}. (30 ديسمبر: «المشهد» حط دبي 1 للوحدة وحتا، وYSscores و365 حطوها لشباب الأهلي وكلباء)"""
    lose = set()
    for i, m in enumerate(M):
        for o in M[i + 1:]:
            if abs(o["mins"] - m["mins"]) >= 105: continue
            for c in set(m["channels"]) & set(o["channels"]):
                if not c[-1:].isdigit() or c[0] == "z" or net(c) == "bein" or net(c) not in codes: continue
                a, b = votes.get((m["id"], c), 0), votes.get((o["id"], c), 0)
                if a <= b: lose.add((m["id"], c))
                if b <= a: lose.add((o["id"], c))
    for m in M:
        for c in [c for c in m["channels"] if (m["id"], c) in lose]:
            m["channels"] = list(dict.fromkeys(net(c) if x == c else x for x in m["channels"]))
            if c in (m.get("com") or {}): m["com"] = {net(c) if x == c else x: n for x, n in m["com"].items()}
    return lose
DIFFER = []   # مصادر مختلفة على رقم القناة: يطلع في status.json، والمراقبة تدور الجواب قبل المباراة
def differ(M, T, by):
    """by: {المباراة: [قنوات كل مصدر]}. مصدرين سموا نفس الشبكة برقمين مختلفين، أو نفس الرقم انحط لمباراتين في نفس الوقت"""
    out = []; nm = lambda m: f"{T[m['home']]['ar']} × {T[m['away']]['ar']}"; num = lambda c: c[-1:].isdigit() and c[0] != "z" and net(c) != "t"
    for m in M:
        if m["status"] != "NS": continue
        S1 = [set(filter(num, o)) for o in by.get(m["id"], [])]
        for k in sorted({net(c) for o in S1 for c in o}):
            v = {frozenset(c for c in o if net(c) == k) for o in S1} - {frozenset()}
            if len(v) > 1 and not frozenset.intersection(*v): out.append(f"{nm(m)}: المصادر مختلفة على الرقم ({' / '.join(sorted('+'.join(sorted(x)) for x in v))})")
    for i, m in enumerate(M):
        for o in M[i + 1:]:
            if m["status"] == o["status"] == "NS" and abs(m["mins"] - o["mins"]) < 105:
                for c in sorted({c for x in by.get(m["id"], []) for c in x if num(c)} & {c for x in by.get(o["id"], []) for c in x if num(c)}): out.append(f"{nm(m)} و{nm(o)}: نفس القناة في نفس الوقت ({c})")
    return out
CF = DATA / "confirmed.json"
def confirmed(out):
    """قناة أو معلق تأكدنا منه من مصدرين وكتبناه في data/confirmed.json: {معرّف المباراة: {"channels": {القناة: المعلق أو ""}, "src": [روابط]}}. أقوى من كل المصادر.
    "official": true: الرابط جدول القناة الناقلة نفسها، ويكفي بروحه للقناة (إذن إبراهيم 1 يناير 2027)
    "drop": [قنوات] تشيل قناة غلط ومعلقها (قناة مباراة ثانية دخلت على هذي)، لأن المصدر الساكت ما يمسح"""
    try: F = json.load(open(CF))
    except Exception as e: print("confirmed.json:", repr(e)); return 0
    n = 0
    for m in out["matches"]:
        x = F.get(m["id"]) or {}; bad = [c for c in x.get("drop") or [] if c in m["channels"]]
        if bad:
            com = {c: k for c, k in (m.get("com") or {}).items() if c not in bad}; m["channels"] = [c for c in m["channels"] if c not in bad] or ["na"]; n += 1
            if com: m["com"] = com
            else: m.pop("com", None)
            if m["channels"] == ["na"]: m.pop("yc", None); m.pop("cm", None)
        ch = {c: (k or "").strip() for c, k in (x.get("channels") or {}).items() if c in out["channels"] and c not in ("na", "tod")}
        solo = len(set(x.get("src") or [])) < 2
        if solo and not (x.get("official") and x.get("src")): continue   # جدول القناة الرسمي يكفي بروحه للقناة بس، مب للمعلق ولا الملعب
        if solo: x = {"channels": x.get("channels")}; ch = {c: (m.get("com") or {}).get(c, "") for c in ch}
        if x.get("v") and m.get("v") != x["v"]: m["v"] = x["v"]; n += 1   # ملعب مؤكد
        if not ch: continue
        b = (m["channels"], m.get("com")); com = {c: k for c, k in ch.items() if known(k)}
        m["channels"] = [*ch] + (["tod"] if "tod" in m["channels"] else []); m.pop("cm", None); m["yc"] = 1
        if com: m["com"] = com
        else: m.pop("com", None)
        n += b != (m["channels"], m.get("com"))
    return n
READ = {}   # كم صف قرينا من كل مصدر: المصدر اللي يسكت فجأة ينصاد (gate.silent)
HEALTH = []   # خلل في مصدر القنوات: يطلع في data/status.json عشان المراقبة تشوفه
def ys_apply(out, seen=None, extra=None, ids=None, ttl=3000):
    """كل القنوات الناقلة ومعلق كل قناة. نعيد القراءة كل ساعة لين تخلص المباراة، لأن المعلق والقناة يتغيرون في يومها.
    seen: قنوات كل مباراة من المصادر الثانية في هاللفة {المباراة: [قائمة القنوات]}
    extra: قنوات من مصدر ثاني قايمته ناقصة عندنا (فيها قناة ما عرفناها): نضيفها وما نمسح بسببها
    ids: مباريات بعينها بس (channels.py قبل بداية المباراة). يرجع عدد المباريات اللي تغيرت"""
    T = out["teams"]; M = out["matches"]; n = 0; url = {}; read = 0; seen = seen or {}; extra = extra or {}
    try: rows = ys_list()   # صفحة اليوم. لو طاحت نكمل بصفحات البطولات
    except Exception as e: rows = []; print("YSscores", repr(e))
    row = lambda m: (m["id"], m["mins"], T[m["home"]]["ar"], T[m["away"]]["ar"], out["leagues"][m["league"]]["ar"], out["date"]); off = ys_off([row(m) for m in M], rows)
    full = lambda m: m["status"] == "FT" and (r := [c for c in m["channels"] if c not in ("na", "tod")]) and all(c in (m.get("com") or {}) for c in r)
    url.update(ys_pick([row(m) for m in M], rows, off))   # الدوري الإماراتي بعد: في GitHub ما لقينا مبارياته من صفحة بطولته (30 ديسمبر)
    more = {}; paths = {**ys_paths(out["leagues"]), **YS_ONLY}   # اللي مب في صفحة اليوم (مباريات باكر كلها، واسم فريق مكتوب بشكل ثاني): من صفحة بطولتها
    for l in {m["league"] for m in M if m["id"] not in url and not full(m) and (ids is None or m["id"] in ids)}:
        if l not in paths: continue
        try: more[l] = ys_league(paths[l], out["date"])
        except Exception as e: print("YSscores", l, repr(e))
        if l in YS_ONLY and not more.get(l): print("YSscores: صفحة البطولة فاضية", paths[l])
    if off is None: off = next((o for l in more if (o := ys_off([row(m) for m in M if m["league"] == l], more[l])) is not None), None)
    for l in more: url.update(ys_pick([row(m) for m in M if m["league"] == l and m["id"] not in url], [r for r in more[l] if r[0] not in url.values()], off, True))
    if not rows and not more and M: HEALTH.append("مصدر القنوات والمعلقين (YSscores) ما يرد")
    got = {}
    for m in M:
        if m["id"] in url and (ids is None or m["id"] in ids) and not full(m):
            try: info = ys_info(url[m["id"]], ttl)
            except Exception as e: print("YSscores", url[m["id"]], repr(e)); continue
            read += bool(info); rd = [(ys_code(t, out), k.strip()) for t, k in info]; got[m["id"]] = [x for x in rd if x[0]]
    for m in M:
        if ids is not None and m["id"] not in ids: continue
        com = dict(m.get("com") or {})
        if full(m): continue
        rd = got.get(m["id"], [])
        src = list(dict.fromkeys(c for c, _ in rd)); others = seen.get(m["id"], [])
        more1 = extra.get(m["id"], [])
        if not src and not others and not more1: continue
        b = (list(m["channels"]), dict(com))
        had = m["channels"] if m.get("yc") or not src else [c for c in m["channels"] if c in ("tod", "shd")]   # القناة الثابتة للبطولة تخمين: أول ما المصدر يسمّي القناة ناخذ كلامه
        chs = merge(had, src, others, (m.get("g") or []) + (m.get("ofc") or [])) if src else had
        if src and not m.get("yc") and "shd" in chs and "mba" in chs: chs = [c for c in chs if c != "shd"] + ["shd"]
        if not src:   # المصدر الأول ساكت: نضيف من الثاني وما نمسح
            for o in others: chs = merge(chs, [c for c in o if c in chs or not any(net(x) == net(c) and x not in (net(x), "bn") for x in chs)], [])   # رقم عندنا من قبل ما يبدله مصدر ثاني بروحه (30 ديسمبر: 365 بدّل أبوظبي 1 و2 والمعلقين طاحوا)
        if more1: chs = merge(chs, more1, [])
        said = {c: k for c, k in rd if known(k)}
        lost = [] if said else [k for c, k in com.items() if c not in chs]
        com = {c: k for c, k in com.items() if c in chs and not (who(k) in {who(x) for x in said.values()} and who(said.get(c, "")) != who(k))}   # المصدر يذكره على قناة غير هذي
        com.update({c: k for c, k in said.items() if c in chs and who(com.get(c, "")) != who(k)})   # معلق جديد أو تبدّل
        m["yc"] = 1
        if (chs, com) != b:
            m["channels"] = chs
            if com: m["com"] = com; m.pop("cm", None)
            else: m.pop("com", None)
            if lost: place(m, (m.get("cm") or []) + lost)   # قناته تبدلت والمصدر ما ذكر المعلق مع اليديدة: اسمه يبقى للمباراة
            n += 1
    lost = [f"{T[m['home']]['ar']} × {T[m['away']]['ar']}" for m in M if m["league"] in YS_ONLY and m["status"] != "FT" and not got.get(m["id"]) and (ids is None or m["id"] in ids)]
    if lost and rows and ids is None: print("YSscores: مباريات إماراتية ما انقرت:", lost)
    votes = {}
    if ids is None: DIFFER.extend(differ(M, T, {m["id"]: [{c for c, _ in got.get(m["id"], [])}, *map(set, seen.get(m["id"], [])), set(m.get("ofc") or [])] for m in M}))
    for m in M:
        for o in [{c for c, _ in got.get(m["id"], [])}, *map(set, seen.get(m["id"], []))]:
            for c in o: votes[m["id"], c] = votes.get((m["id"], c), 0) + 1
    n += len(fix_busy(M, votes, out["channels"]))
    if ids is None:
        READ["YSscores"] = read
        for m in M:   # كم مصدر سمّى كل قناة (أو شبكتها)، لـgate.trust
            S1 = [{net(c) for c, _ in got.get(m["id"], [])}, *({net(c) for c in o} for o in (*seen.get(m["id"], []), extra.get(m["id"], [])))]
            m["cs"] = {c: sum(net(c) in o for o in S1) for c in m["channels"] if c not in ("na", "tod")}
    if ids is None and len(url) >= 4 and not read: HEALTH.append("صفحات القنوات والمعلقين في YSscores تغيّر شكلها، وما نقرا منها شي")
    print(f"YSscores: لقينا {len(url)} من {len(M)}، وقرينا قنوات {read}، وحدّثنا {n}")
    return n

def enrich(out, prev):
    """يعدّل ملف اليوم في مكانه. prev: نسخة اليوم السابقة (نحافظ على ما عرفناه منها)"""
    T = out["teams"]; day = out["date"]; M = out["matches"]; old = {m["id"]: m for m in (prev or {}).get("matches", [])}
    LG = DATA / "comp_logo.json"; CL = json.load(open(LG)) if LG.exists() else {}
    try: arabic_names(out)
    except Exception as e: print("الأسماء العربية:", repr(e))
    for c, x in (prev or {}).get("channels", {}).items():
        if c[0] == "z" and not (n := ys_code(x[0], out)): out["channels"].setdefault(c, x)   # قنوات انضافت من المصدر في لفة سابقة
        elif c[0] == "z" and n != c:   # اسم محفوظ قبل التنظيف («تمازيغت {8}»): ينضم لنفس القناة بدل ما تطلع مرتين
            for m in old.values():
                m["channels"] = list(dict.fromkeys(n if k == c else k for k in m["channels"]))
                if c in m.get("com", {}): m["com"].setdefault(n, m["com"][c]); del m["com"][c]
    seen, extra = {}, {}
    for m in M:
        o = old.get(m["id"], {})
        if o.get("cm"): m["cm"] = o["cm"]
        if o.get("g"): m["g"] = o["g"]
        if o.get("ofc"): m["ofc"] = o["ofc"]
        if o.get("v"): m["v"] = clean(o["v"])
        if m["league"] in YS_ONLY and not o.get("yc"): o = {}   # نسخة قديمة بقنوات ثابتة: ما نحملها
        if o.get("com"): m["com"] = {c: n for c, n in o["com"].items() if known(n)}; m["channels"] = o["channels"]
        if o.get("yc") and o["channels"] != ["na"]: m["yc"] = 1; m["channels"] = o["channels"]
        place(m)
    ours = [(m["id"], m["mins"], T[m["home"]]["ar"], T[m["away"]]["ar"]) for m in M]; by = {m["id"]: m for m in M}
    rows = article(day); READ["مقال المشهد"] = len(rows); hit = pair(ours, [(i, r[0], r[1], r[2]) for i, r in enumerate(rows)])
    for mid, i in hit.items():
        m = by[mid]; _, _, _, ch, k = rows[i]; cs = []
        for part in re.split(r"\s*(?:/|،|\+|\||\bو(?=bein))\s*", ch, flags=re.I):
            c = ys_channel(part)
            if c and c in out["channels"] and c not in cs: cs.append(c)
        if cs:
            if cs[0] == "shd" and "mba" in m["channels"]: cs = [c for c in m["channels"] if c != "tod"]
            seen.setdefault(mid, []).append(cs)
            if m.get("yc"): m["channels"] = merge(m["channels"], cs, [])   # قنوات أكدها مصدر ثاني قبل: نضيف وما نمسح
            else: m["channels"] = cs + (["tod"] if any(c[0] in "bx" for c in cs) else [])
            m["yc"] = 1
        one = len([c for c in m["channels"] if c not in ("na", "tod")]) == 1
        said, names = tied(k); said = {(c if c in m["channels"] else net(c)): n for c, n in said.items() if c in m["channels"] or net(c) in m["channels"]}   # «دبي الرياضية» بلا رقم: نفس الشبكة
        if said: m["com"] = {**(m.get("com") or {}), **said}; place(m, [])   # المصدر ربط كل معلق بقناته
        if names and one and not said: m.pop("com", None)
        if names and not said and (one or not m.get("com")): place(m, names)   # عدة قنوات ومعلق واحد: ما نخمّن قناته، ولا نزاحم اسماً عرفنا قناته
    miss = [r[1] + " × " + r[2] for i, r in enumerate(rows) if i not in hit.values()]
    print(f"المعلقون: {sum(1 for m in M if m.get('com'))} من {len(M)}" + (f"، صفوف بلا مطابقة: {miss}" if miss else ""))
    try:
        nc = [m for m in M if not m.get("com")]; P = pieces365(day) if nc else []; k = 0
        for m in nc:
            h, a = T[m["home"]]["ar"], T[m["away"]]["ar"]
            p = next((p for p in P if min(sim(h, p[0]), sim(a, p[1])) >= .75 or min(sim(h, p[1]), sim(a, p[0])) >= .75), None)
            if not p: continue
            k += 1
            place(m, p[2])
        print(f"معلقون من المصدر الثاني: {k}")
    except Exception as e: print("معلقو 365:", repr(e))
    try:
        D = daily365(out); READ["مقال قنوات 365"] = len(D); k = 0; ids = {}
        for flip in (0, 1):   # 365 يقلب الأرض والضيف أحياناً
            rw = [(i, *(r[1::-1] if flip else r[:2]), None) for i, r in enumerate(D) if i not in ids.values()]
            ids.update({m: i for m, i in ys_pick([o for o in ours if o[0] not in ids], rw).items()})
        for mid, i in ids.items():
            seen.setdefault(mid, []).append(D[i][2]) if D[i][3] else extra.setdefault(mid, []).extend(D[i][2]); k += 1
        print(f"قنوات 365: {k} من {len(D)}")
    except Exception as e: print("قنوات 365:", repr(e))
    K = {}
    try:
        K = kooora_match(out, kooora(day))
        for mid, v in K.items():
            if v: extra.setdefault(mid, []).extend(c for c, _ in v if c not in by[mid]["channels"] and not any((net(x) == net(c) and x != net(x)) or x[:2] == c[:2] == "on" for x in by[mid]["channels"]))   # «أون سبورت» عندنا و«بلس» عندهم: ما نكرر الشبكة
        print("كووورة:", len(K), "مباراة")
    except Exception as e: print("كووورة:", repr(e))
    try: ys_apply(out, seen, extra)
    except Exception as e: print("YSscores:", repr(e)); HEALTH.append("قراءة القنوات والمعلقين تعطّلت")
    try: apply_guide(out, old)
    except Exception as e: print("جدول beIN:", repr(e))
    try: apply_splay(out)
    except Exception as e: print("دليل أبوظبي:", repr(e)); HEALTH.append("قراءة دليل أبوظبي الرياضية تعطّلت")
    try: print("معلقين من كووورة:", kooora_names(out, K))
    except Exception as e: print("معلقين كووورة:", repr(e))
    try: apply_official(out)
    except Exception as e: print("الجداول الرسمية:", repr(e)); HEALTH.append("قراءة الجداول الرسمية للقنوات تعطّلت")
    confirmed(out)
    need = [m for m in M if not m.get("v")]; nol = {m["league"] for m in M if not out["leagues"][m["league"]]["logo"]}
    for l in list(nol):
        if CL.get(l) and (not CL[l].startswith("cp") or comp_logo(CL[l][2:])): out["leagues"][l]["logo"] = CL[l]; nol.discard(l)   # اسم محفوظ بلا ملف: ينزل الحين
    blank = {k for k, t in T.items() if not t["logo"]}   # نادٍ بلا شعار من المصادر الثانية
    if True:
        G = games(day); t0 = dt.datetime.fromisoformat(day + "T00:00:00+04:00")
        th = [(g, (dt.datetime.fromisoformat(g["startTime"]) - t0).total_seconds() / 60, g["homeCompetitor"]["name"], g["awayCompetitor"]["name"]) for g in G["games"] if not re.search(r"سيدات|تحت \d", g["homeCompetitor"]["name"])]
        pr = pair(ours, [(i, x[1], x[2], x[3]) for i, x in enumerate(th)])
        for mid, i in pr.items():
            m, g = by[mid], th[i][0]
            for sd in ("home", "away"):
                k = m[sd]
                if k in KEEP or k.startswith("uae_") or fixed_crest(T[k]): continue
                fn = crest365(k, g[sd + "Competitor"], T[k]["logo"]) if sim(T[k]["ar"], g[sd + "Competitor"]["name"]) >= .6 or (sim(T[k]["ar"], g[sd + "Competitor"]["name"]) >= .4 and sim(T[m["away" if sd == "home" else "home"]]["ar"], g[("away" if sd == "home" else "home") + "Competitor"]["name"]) >= .9) else ""
                if fn and fn != T[k]["logo"]: T[k]["logo"] = fn; blank.discard(k)
            for sd in ("home", "away"):
                if m[sd] in blank and sim(T[m[sd]]["ar"], g[sd + "Competitor"]["name"]) >= .6:
                    fn = team_logo(g[sd + "Competitor"]["id"])
                    if fn:
                        T[m[sd]]["logo"] = fn; T[m[sd]]["color"] = T[m[sd]]["color"] or g[sd + "Competitor"].get("color"); blank.discard(m[sd])
                        fx = DATA / "logo_fix.json"; F = json.load(open(fx)) if fx.exists() else {}; F[m[sd]] = fn; json.dump(F, open(fx, "w"), ensure_ascii=False, indent=0)
            if m["league"] in nol:
                fn = comp_logo(g["competitionId"])
                if fn: CL[m["league"]] = fn; out["leagues"][m["league"]]["logo"] = fn; nol.discard(m["league"])
            if not m.get("v"):
                v = venue(g["id"])
                if v: m["v"] = v
        for k, t in T.items():
            fn = fixed_crest(t) or KEEP.get(k)
            if fn and fn != t["logo"]: t["logo"], t["color"] = fn, None
            if fn: blank.discard(k)
            if t["logo"] and not t.get("color"):   # الشعار تغيّر بعد build.py: لونه من الشعار نفسه
                import build
                t["color"] = build.crest_color(t["logo"])
        json.dump(CL, open(LG, "w"), ensure_ascii=False, indent=0)
    if blank: print("أندية بلا شعار:", [T[k]["ar"] for k in blank])
    print(f"الملاعب: {sum(1 for m in M if m.get('v'))} من {len(M)}" + (f"، بطولات بلا شعار: {[out['leagues'][l]['ar'] for l in nol]}" if nol else ""))
