#!/usr/bin/env python3
"""دليل السهرة: يبني data/today.json لمباريات اليوم (بتوقيت الإمارات) + نتائج أمس من عدة مصادر.
الاستخدام: python3 build.py [YYYY-MM-DD]   (الافتراضي: اليوم بتوقيت الإمارات)
المصادر (sources.py): يلا كورة (عربي + قنوات) ← ESPN (عالمي) ← API-Football لو الحساب فعّال. لا يحتاج مفتاحاً.
الشعارات تُحمّل مرة واحدة وتُخزّن في c/. أسماء الفرق العربية: data/ar_teams.json + data/ar_names.json + data/yk_teams.json."""
import json, sys, re, datetime as dt, pathlib, difflib, unicodedata
import sources as S

ROOT = pathlib.Path(__file__).resolve().parent
DATA = ROOT / "data"; CREST = ROOT / "c"
TZ = S.DXB

def load(name, default):
    p = DATA / name
    return json.load(open(p)) if p.exists() else default

def env_key():
    p = ROOT / "secure" / ".env"
    if not p.exists(): return None
    for line in p.read_text().splitlines():
        if line.startswith("APIFOOTBALL_KEY="): return line.split("=", 1)[1].strip()

def norm_en(s):
    s = unicodedata.normalize("NFKD", s or ""); s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    for k, v in ABBR.items(): s = re.sub(r"\b" + re.escape(k) + r"(?=\s|$)", v, s)
    return " ".join(re.sub(r"\b(al|fc|cf|sc|afc|cd|ud|cp|club|de|real|deportivo|city|rotterdam)\b|[-_.']", " ", s).split())
def norm_ar(s):
    s = re.sub(r"[ً-ْـ]", "", s or "")
    return s.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ة", "ه").replace("ى", "ي").strip()

INTL = {"WORLD", "EUROPE", "ASIA", "AFRICA", "SOUTH AMERICA", "NORTH & CENTRAL AMERICA"}
def country(lid):
    """بلد البطولة المحلية (saudi arabia…) أو "" للبطولات الدولية — يميّز النصر السعودي عن الإماراتي عن العُماني"""
    comp = lid[3:] if lid.startswith("fs:") else next((k for k, c in COMPS.items() if not k.startswith("_") and c[4] == lid), "")
    cc = comp.split(":")[0]
    return "" if cc in INTL else cc.lower()
SFX = {"Uae": "united arab emirates", "Sau": "saudi arabia", "Qat": "qatar", "Kuw": "kuwait", "Bhr": "bahrain", "Oma": "oman", "Yem": "yemen", "Irq": "iraq", "Jor": "jordan", "Syr": "syria", "Lbn": "lebanon", "Lib": "lebanon", "Ple": "palestine",
       "Egy": "egypt", "Mar": "morocco", "Alg": "algeria", "Tun": "tunisia", "Lby": "libya", "Sud": "sudan"}
def club_of(en, league):
    """«Al Nasr (Uae)» في بطولات آسيا والخليج والعرب والعالم ← (Al Nasr، united arab emirates): نفس النادي اللي في دوريه، باسمه وشعاره ومفتاحه في «فرقي»"""
    x = re.match(r"(.+) \((\w{3})\)$", en or "")
    return (x[1], SFX.get(x[2], "")) if x and re.match(r"(fs:(ASIA|WORLD):|1168$)", league) else (en, "")   # غير العربي: نشيل اللاحقة من الاسم بس
def team_keys(cid, ar, en, cc, plain):
    """مفاتيح مطابقة «فرقي»: المعرّف + الاسم@البلد، والاسم المجرّد فقط إذا ما يلتبس"""
    names = {norm_ar(ar) if ar else "", norm_en(en) if en else ""} - {""}
    return sorted({cid} | ({n + "@" + cc for n in names} if cc else set()) | (names if plain else set()))

lg_of = {}
class Teams:
    def __init__(s, cfg):
        s.alias = load("alias.json", {}); s.ar_id = load("ar_teams.json", {}); s.ar_nm = load("ar_names.json", {})
        s.yk = load("yk_teams.json", {}); s.yk_ar = {v[0]: k for k, v in s.yk.items()}; s.lmap = load("logo_map.json", {}); s.cfg = cfg; s.out = {}; s.missing = {}; s.new_alias = False
    def canon(s, t):
        k = t["key"]
        if k.startswith("apif:"): return k[5:]
        if t.get("akey") in s.alias: return s.alias[t["akey"]]
        if k in s.alias: return s.alias[k]
        if k.startswith("yk:") and k[3:] in s.yk: return "uae_" + s.yk[k[3:]][1][4:-4]
        # نادي من Flashscore اسمه العربي يطابق نادي إماراتي: نربطه بالإماراتي فقط لو البطولة مب دوري دولة عربية ثانية
        # (الجزيرة الكويتي كان ياخذ شعار الجزيرة الإماراتي، 17 ديسمبر)
        cc = (t.get("akey") or "")[3:].split("|")[0].split(":")[0]
        en, tc = club_of(t.get("en"), "fs:" + cc + ":")
        if tc == "united arab emirates" and s.ar_nm.get(en) in s.yk_ar: return "uae_" + s.yk[s.yk_ar[s.ar_nm[en]]][1][4:-4]
        if tc:   # نفس معرّف النادي في دوري بلده، عشان لونه المعتمد وشعاره
            own = {v for x, v in s.alias.items() if x.startswith("fs:" + tc.upper() + ":") and x.endswith("|" + en)}
            if len(own) == 1: return own.pop()
        if k.startswith("fs:") and s.ar_nm.get(k[3:]) in s.yk_ar and cc not in ARAB_PREFIXES - {"UNITED ARAB EMIRATES"}: return "uae_" + s.yk[s.yk_ar[s.ar_nm[k[3:]]]][1][4:-4]
        return k
    def register(s, cid, t, league=""):
        lg_of[cid] = league; base, tc = club_of(t.get("en"), league); cc = country(league) or tc
        if cid in s.out:
            o = s.out[cid]; o["k"] = sorted(set(o["k"]) | set(team_keys(cid, o["ar"], t.get("en"), cc, not cc)))
            if not s.out[cid]["ar"] and t.get("ar"): s.out[cid]["ar"] = t["ar"]
            return
        ar = s.ar_id.get(cid) or s.ar_nm.get(base) or s.ar_nm.get(t.get("en"))
        if ar and tc: ar = s.cfg["names"].get("fs:" + base) or s.cfg["names"].get(ar) or ar
        if not ar and t["key"].startswith("yk:"): ar = s.yk.get(t["key"][3:], [None])[0] or t["ar"]
        if not ar and t.get("ar"): ar = t["ar"]
        if not ar: ar = base or cid; s.missing[cid] = base or t.get("ar")
        logo = ""
        fixed = LOGO_FIX.get(norm_ar(ar) + "@" + cc) or LOGO_FIX.get(cid, "")   # شعار مصحّح يدوياً (data/logo_fix.json) له الأولوية المطلقة، و«الاسم@البلد» قبل المعرّف: «Al Arabi» معرّف واحد لنادي الكويت ونادي قطر
        if S.has_crest(fixed or "-"): logo = fixed
        elif cid.startswith("uae_"): logo = cid + ".png"
        mk = norm_ar(ar) + "@" + cc   # آخر شعار معتمد للفريق له الأولوية (أعلى جودة وصلنا لها)
        if not logo: logo = next((LOGO_MEM[k] for k in ((mk,) if cc.upper() in ARAB_PREFIXES - {"UNITED ARAB EMIRATES"} else (mk, norm_ar(ar) + "@")) if S.has_crest(LOGO_MEM.get(k) or "-")), "")   # نادي عربي من دولة ثانية ما ياخذ شعار نادي بنفس الاسم
        if not logo and t.get("logo"): logo = S.logo_file(t["key"], t.get("logo"), CREST)
        if not logo and cid in s.lmap and S.has_crest(s.lmap[cid] + ".png"): logo = s.lmap[cid] + ".png"
        if not logo and S.has_crest(f"api{cid}.png"): logo = f"api{cid}.png"
        if logo and S.is_placeholder(CREST / logo): logo = ""
        if not logo and t.get("en") and league.startswith("fs:EUROPE"): logo = S.euro_logo(t["en"], CREST)
        if not logo and t.get("en"): logo = S.espn_logo(t["en"], CREST, DATA / "espn_logo.json")
        if not logo and t.get("en"): logo = S.fl_logo(S.fl_country(league), t["en"], CREST, DATA / "fl_logo.json")
        if not logo and t.get("en"): logo = S.wiki_logo(t["en"], CREST, DATA / "wiki_logo.json")
        if S.HQ and not fixed and logo and (CREST / logo).exists() and S._small(CREST / logo) and t.get("en"):
            better = S.espn_logo(t["en"], CREST, DATA / "espn_logo.json", force=True)
            if not better or S._small(CREST / better): better = S.fl_logo(S.fl_country(lg_of.get(cid, "")), t["en"], CREST, DATA / "fl_logo.json") or better
            if not better or S._small(CREST / better): better = S.wiki_logo(t["en"], CREST, DATA / "wiki_logo.json", force=True) or better
            if better and not S._small(CREST / better): logo = better
        if logo: LOGO_MEM[mk] = logo
        color = s.cfg["colors"].get(cid) or (s.yk.get(t["key"][3:], [None, None, None])[2] if t["key"].startswith("yk:") else None) or (s.yk[s.yk_ar[ar]][2] if cid.startswith("uae_") and ar in s.yk_ar else None)
        if logo and cid not in s.cfg["colors"] and not (color and in_crest(color, logo)): color = crest_color(logo) or color   # لون الفريق لازم يكون من ألوان شعاره
        en = t.get("en") or next((k for k, v in s.ar_nm.items() if v == ar), "")
        s.out[cid] = {"ar": ar, "logo": logo, "color": color,
                      "k": team_keys(cid, ar, base if tc else en, cc, not cc)}

LOGO_FIX = load("logo_fix.json", {})
LOGO_MEM = load("logo_mem.json", {})   # آخر شعار معروف لكل فريق (الاسم@البلد) — يغطي غياب أي مصدر
COLOR_CACHE = load("colors_auto.json", {})
def _hue(r, g, b):
    import colorsys
    h, l, _ = colorsys.rgb_to_hls(r / 255, g / 255, b / 255); hi = max(r, g, b); sat = (hi - min(r, g, b)) / max(1, hi)
    return None if l > .88 or l < .09 or sat < .3 else (int(((h * 360 + 15) % 360) // 30), sat * (hi / 255) ** .5)
def crest_hues(fn):
    """ألوان الشعار مجمّعة حسب درجتها (بدون الأبيض والأسود والرمادي)"""
    from PIL import Image
    B = {}
    for r, g, b, a in Image.open(CREST / fn).convert("RGBA").resize((64, 64)).getdata():
        h = _hue(r, g, b) if a >= 200 else None
        if h: B.setdefault(h[0], []).append((h[1], r, g, b))
    return B
def in_crest(col, fn):
    """هل اللون من ألوان الشعار؟ (درجته أو الجارة، وتغطي جزءاً واضحاً). اللون المحايد أو الشعار غير الموجود: نبقيه"""
    h = _hue(*(int(col[i:i + 2], 16) for i in (1, 3, 5)))
    if not h or not (CREST / fn).exists(): return True
    try: B = crest_hues(fn)
    except Exception as e: print("color failed", fn, e); return True
    n = sum(map(len, B.values()))
    return n < 40 or sum(len(B.get((h[0] + d) % 12, ())) for d in (-1, 0, 1)) >= .1 * n
def crest_color(fn):
    """اللون الغالب في الشعار بدرجته القوية (وسيط أقوى 60%، مب المعدل الباهت)"""
    if COLOR_CACHE.get(fn): return COLOR_CACHE[fn]
    if not (CREST / fn).exists(): return None   # منشور سابقاً لكن مب محلياً: لا نخزّن نتيجة فاضية
    col = None
    try:
        q = max(crest_hues(fn).values(), key=lambda v: sum(x[0] for x in v), default=[])
        if len(q) >= 40:
            q = sorted(q, reverse=True)[:max(20, int(len(q) * .6))]
            col = "#%02X%02X%02X" % tuple(sorted(x[i] for x in q)[len(q) // 2] for i in (1, 2, 3))
    except Exception as e: print("color failed", fn, e)
    COLOR_CACHE[fn] = col
    return col

def sim_pair(a, b, teams):
    """تشابه فريقين بين مصدرين: نقارن العربي بالعربي والإنجليزي بالإنجليزي بعد ترجمة كل طرف عبر القواميس"""
    def names(t):
        cid = teams.canon(t)
        ar = t.get("ar") or teams.ar_id.get(cid) or teams.ar_nm.get(t.get("en") or "") or (teams.yk.get(t["key"][3:], [None])[0] if t["key"].startswith("yk:") else None)
        en = t.get("en") or next((k for k, v in teams.ar_nm.items() if v == ar), None)
        return {norm_ar(ar) if ar else ""} - {""}, {norm_en(en) if en else ""} - {""}
    (a1, e1), (a2, e2) = names(a), names(b)
    def r(i, j):
        if len(i) >= 3 and len(j) >= 3 and (i in j or j in i): return 0.9
        return difflib.SequenceMatcher(None, i, j).ratio()
    return max([r(i, j) for i in a1 for j in a2] + [r(i, j) for i in e1 for j in e2], default=0)

ABBR = {"dep.": "deportivo", "a coruna": "la coruna", "psg": "paris saint germain", "man utd": "manchester united", "man city": "manchester city", "fcr": "", "reddis": "reus",
        "atl.": "atletico", "ath.": "athletic"}
SRC_PFX = ("yk:", "es:", "fs:")
def merge(lists, teams):
    """يدمج مباريات المصادر: نفس البطولة + وقت انطلاق متقارب (حتى ساعتين) + نفس الفريقين (بالمعرّف أو بتشابه الأسماء).
    المصادر الأولى في القائمة لها الأولوية في الوقت والأسماء والقنوات، ويتعلّم أسماء الفرق الجديدة في alias.json."""
    rows = []
    for lst in lists:
        for m in lst:
            h, a = teams.canon(m["home"]), teams.canon(m["away"])
            best = None
            for r in rows:
                if r["league"] != m["league"] or r["sids"].get(m["src"], m["sid"]) != m["sid"]: continue   # نفس المصدر ما يكتب المباراة مرتين: الوداد–حسنية أكادير انحسبت وداد تمارة–طنجة وضاعت (27 ديسمبر)
                same = h == r["h"] and a == r["a"] and not h.startswith(SRC_PFX) and not a.startswith(SRC_PFX)   # نفس الفريقين بالمعرّف: مباراة وحدة ولو الوقت مختلف بين المصادر (الظفرة × عجمان طلعت مرتين، 1 يناير)، وverify يختار الوقت
                if not m.get("notime") and abs((r["dt"] - m["dt"]).total_seconds()) > (43200 if same else 7200): continue
                sh, sa = sim_pair(m["home"], r["mh"], teams), sim_pair(m["away"], r["ma"], teams)
                if h == r["h"] and not h.startswith(SRC_PFX): sh = 1.0
                elif not h.startswith(SRC_PFX) and not r["h"].startswith(SRC_PFX): sh = 0.0   # معرّفان حقيقيان مختلفان = فريقان مختلفان
                if a == r["a"] and not a.startswith(SRC_PFX): sa = 1.0
                elif not a.startswith(SRC_PFX) and not r["a"].startswith(SRC_PFX): sa = 0.0
                close = abs((r["dt"] - m["dt"]).total_seconds()) <= 1200 or m.get("notime")
                if (sh >= 0.7 and sa >= 0.7) or sh + sa >= 1.55 or (close and max(sh, sa) >= 0.85 and min(sh, sa) >= 0.3) or (close and max(sh, sa) >= 0.99):
                    score = sh + sa - abs((r["dt"] - m["dt"]).total_seconds()) / 36000
                    if best is None or score > best[0]: best = (score, r, sh, sa)
            hit = best[1] if best else None
            if not hit and m.get("notime"): continue   # مباراة جارية بلا وقت ولا مصدر ثاني: نتجاهلها
            if hit:
                for side, cid, t, ok in (("h", h, m["home"], best[2] >= 0.7), ("a", a, m["away"], best[3] >= 0.7)):
                    if ok and hit[side].startswith(SRC_PFX) and not cid.startswith(SRC_PFX):
                        teams.alias[hit["m" + side].get("akey") or hit["m" + side]["key"]] = cid; teams.new_alias = True; hit[side] = cid
                    elif ok and cid != hit[side] and cid.startswith(SRC_PFX) and (not hit[side].startswith(SRC_PFX) or cid.startswith("fs:")):
                        teams.alias[t.get("akey") or t["key"]] = hit[side]; teams.new_alias = True
                    if not hit["m" + side].get("ar") and t.get("ar"): hit["m" + side]["ar"] = t["ar"]
                    if not hit["m" + side].get("en") and t.get("en"): hit["m" + side]["en"] = t["en"]
                    if t.get("logo") and (not hit["m" + side].get("logo") or "espncdn" in t["logo"]): hit["m" + side]["logo"] = t["logo"]; hit["m" + side]["key"] = t["key"] if "espncdn" in t["logo"] else hit["m" + side]["key"]
                if m["status"] != "NS" and (hit["status"] == "NS" or m["score"]) and not (hit["status"] == "FT" and m["status"] == "LIVE"):
                    hit["status"], hit["score"] = m["status"], m["score"] or hit["score"]   # المنتهية ما ترجع جارية
                if m.get("mn"): hit["mn"] = m["mn"]
                if m.get("pens"): hit["pens"] = m["pens"]; hit["reg"] = m["score"]          # بعض المصادر تضيف ركلات الترجيح للنتيجة
                if not hit["round"] and m["round"]: hit["round"] = m["round"]
                if not hit["channels"] and m["channels"]: hit["channels"] = m["channels"]
                hit["srcs"].append(m["src"])
                if not m.get("notime"): hit["dts"].setdefault(m["src"], m["dt"])
                hit["sids"].setdefault(m["src"], m["sid"])
            else:
                rows.append({"league": m["league"], "dt": m["dt"], "h": h, "a": a, "mh": dict(m["home"]), "ma": dict(m["away"]),
                             "round": m["round"], "status": m["status"], "score": m["score"], "channels": m["channels"], "pens": m.get("pens"), "mn": m.get("mn"), "reg": m["score"] if m.get("pens") else None, "src": m["src"], "srcs": [m["src"]], "sids": {m["src"]: m["sid"]}, "dts": {} if m.get("notime") else {m["src"]: m["dt"]}})
    return rows

RND_AR = [(r"\bfinal\b|النهائي$", "Final"), (r"semi|نصف", "Semi-finals"), (r"quarter|ربع", "Quarter-finals"), (r"round of 16|دور الـ ?16|ثمن", "Round of 16"), (r"round of 32|دور الـ ?32", "Round of 32")]
def round_key(r):
    for pat, k in RND_AR:
        if re.search(pat, r or "", re.I) and not ("Semi" in k and re.search(r"final$", r or "", re.I) and "نصف" not in (r or "")):
            if k == "Final" and re.search(r"semi|نصف|quarter|ربع", r or "", re.I): continue
            return k
    return r or ""

def why(lg, rnd, ids, cfg):
    b = [w for w in ids if w >= 0.8]   # ids: وزن كل فريق
    if lg["cup"]:
        if rnd == "Final": return "نهائي يُحسم من مباراة واحدة."
        if rnd == "Semi-finals": return "نصف نهائي: الفائز إلى المباراة النهائية."
        if rnd == "Quarter-finals": return "ربع نهائي بنظام خروج المغلوب."
        return "مباراة إقصائية بنظام خروج المغلوب."
    if len(b) == 2: return "مواجهة بين فريقين من الكبار."
    if b: return "فريق من الكبار في مباراة دوري."
    return "مباراة في الدوري."

COMPS = load("fs_comps.json", {}); CFG_L = json.load(open(DATA / "config.json"))["leagues"]
ARAB_PREFIXES = {k.split(":")[0] for k, c in COMPS.items() if not k.startswith("_") and c[1] == "arab"} - {"ASIA", "AFRICA", "WORLD", "EUROPE"}
NEW_COMPS = set()   # بطولات عربية ظهرت وما لها اسم عربي في fs_comps.json
def collect(day, L, key):
    lists = [S.yk_day(day, CFG_L), S.espn_day(day, CFG_L)]
    if key:
        ap = S.apif_day(day, L, key)
        if ap: lists.append(ap)
    # قرار إبراهيم 17 ديسمبر: كل بطولات الرجال العربية تظهر (حتى post=0)، وبطولة عربية اسمها مب في fs_comps.json تظهر باسم مؤقت وتنبّه.
    # العالمي يظل منتقى: post=1 فقط.
    fs = []
    for m in S.fs_day(day, COMPS, open_prefixes=ARAB_PREFIXES):
        c = COMPS.get(m["fs_comp"])
        if c is None:
            c = COMPS[m["fs_comp"]] = [m["fs_comp"].split(":", 1)[1].strip(), "arab", int(bool(re.search(r"Cup|Shield", m["fs_comp"], re.I))), 3.0, None, 1]
            NEW_COMPS.add(m["fs_comp"])
            L["fs:" + m["fs_comp"]] = {"ar": c[0], "logo": "", "group": "arab", "cup": c[2], "weight": c[3], "channels": ["na"], "post": 1}
        if c[5] or c[1] == "arab": fs.append(m)
    fs += S.pinned_day(day, [fs])
    for m in fs:
        c = COMPS[m["fs_comp"]]
        m["league"] = c[4] if c[4] and c[4] in L else "fs:" + m["fs_comp"]
    lists.append(fs)
    return lists

def league_table(cfg):
    """جدول البطولات الموحّد: بطولات config (بقنواتها) + بطولات Flashscore الأخرى"""
    L = {}
    for k, v in cfg["leagues"].items():
        L[k] = {"ar": v["ar"], "logo": v["logo"], "group": v["group"], "cup": v["cup"], "weight": v["weight"], "channels": v["channels"], "post": v.get("post", 1)}
    for comp, c in COMPS.items():
        if comp.startswith("_"): continue
        if c[4] and c[4] in L: continue
        L["fs:" + comp] = {"ar": c[0], "logo": "", "group": c[1], "cup": c[2], "weight": c[3], "channels": next((v for p, v in cfg.get("fs_channels", {}).items() if comp.startswith(p) and (c[5] or ":" in p)), ["na"]), "post": c[5]}
    return L

def drop_minor(out, cfg):
    """الأدوار الأولى من كؤوس الدول الأوروبية: نعرض فقط مباراة فيها فريق معروف ومنقولة على قناة (أو فيها فريق من الكبار)"""
    T = out["teams"]; kn = {norm_ar(x) for x in cfg["known_clubs"]}; gone = []
    for m in list(out["matches"]):
        cc = country(m["league"]); ks = [T[m[x]]["k"] for x in ("home", "away")]
        if cc not in ("spain", "france", "italy", "germany", "england") or not out["leagues"][m["league"]]["cup"] or m["round"] in ("Final", "Semi-finals", "Quarter-finals"): continue
        if any(max([cfg["big"].get(m[x], 0)] + [cfg["big_names"].get(k, 0) for k in T[m[x]]["k"]]) >= .5 for x in ("home", "away")): continue
        if any(norm_ar(T[m[x]]["ar"]) in kn for x in ("home", "away")) and m["channels"] != ["na"]: continue
        out["matches"].remove(m); gone.append(T[m["home"]]["ar"] + "–" + T[m["away"]]["ar"])
    if gone:
        us = {m[x] for m in out["matches"] for x in ("home", "away")}; out["teams"] = {k: v for k, v in T.items() if k in us}
        ul = {m["league"] for m in out["matches"]}; out["leagues"] = {k: v for k, v in out["leagues"].items() if k in ul}
        print("مباريات كأس مبكرة ما نعرضها:", "، ".join(gone))

def main():
    cfg = json.load(open(DATA / "config.json")); L = league_table(cfg); key = env_key()
    args = [x for x in sys.argv[1:] if not x.startswith("--")]
    day_only = "--day-only" in sys.argv
    S.HQ = "--no-hq" not in sys.argv   # جودة عالية افتراضياً: أي شعار صغير يُستبدل بنسخة أوضح
    today = args[0] if args else dt.datetime.now(TZ).strftime("%Y-%m-%d")
    d0 = dt.date.fromisoformat(today); d1 = d0 + dt.timedelta(1); dm = (d0 - dt.timedelta(1)).isoformat()
    teams = Teams(cfg)
    merged = merge(collect(today, L, key), teams)
    rows = []
    for r in merged:
        t = r["dt"]; day = t.date()
        if day == d0 and t.hour < 3: continue        # ما قبل 3 فجراً يخص سهرة أمس
        if day == d1 and t.hour >= 3: continue       # الغد بعد 3 فجراً مب من السهرة
        if day not in (d0, d1): continue
        mins = (t.hour + (24 if day == d1 else 0)) * 60 + t.minute
        ids = [r["h"], r["a"]]
        for cid, tm in zip(ids, (r["mh"], r["ma"])): teams.register(cid, tm, r["league"])
        lg = L[r["league"]]
        bg = [max([cfg["big"].get(c, 0)] + [cfg["big_names"].get(k, 0) for k in teams.out[c]["k"]]) for c in ids]
        if r.get("pens") and r["reg"]: r["score"] = r["reg"]
        power = lg["weight"] + 1.2 * max(bg) + 0.8 * min(bg)
        rk = round_key(r["round"])
        if lg["cup"]: power += {"Final": 1.0, "Semi-finals": 0.5, "Quarter-finals": 0.5}.get(rk, 0)
        power = round(min(power, 9.9), 1)
        mid = f"{r['league']}-{t:%Y%m%d}-{ids[0]}-{ids[1]}"
        extra = [c for c in lg["channels"] if c in ("tod", "shd") and c not in (r["channels"] or [])]
        ch = cfg["overrides"].get(mid) or ((r["channels"] + extra) if r["channels"] else lg["channels"])
        rows.append({"id": mid, "home": ids[0], "away": ids[1], "league": r["league"], "mins": mins, "round": rk or r["round"],
                     "channels": ch, **({"yc": 1} if r["channels"] else {}), "power": power, "status": r["status"], "score": r["score"], "why": why(lg, rk, bg, cfg), **({"pens": r["pens"]} if r.get("pens") and r["status"] == "FT" else {}), **({"mn": r["mn"]} if r.get("mn") and r["status"] == "LIVE" else {}), "_ts": {k: round((v - dt.datetime.combine(d0, dt.time(), TZ)).total_seconds() / 60) for k, v in r["dts"].items()}, "src": "+".join(r["srcs"]), "es": r["sids"].get("es"), "yk": r["sids"].get("yk")})
    rows.sort(key=lambda r: (-r["power"], r["mins"]))
    used = {r["league"] for r in rows}
    yest = []
    for r in merge(collect(dm, L, key), teams):
        if r["status"] == "FT" and r["score"]:
            yest.append({"id": f"{r['league']}-{r['dt']:%Y%m%d}-{r['h']}-{r['a']}", "score": r["score"], "status": "FT"})
    out = {"date": today, "built": dt.datetime.now(TZ).isoformat(timespec="minutes"), "teams": teams.out,
           "leagues": {k: {"ar": v["ar"], "logo": v["logo"], "group": v["group"], "cup": v["cup"], "post": v["post"]} for k, v in L.items() if k in used},
           "channels": cfg["channels"], "watch": {k: v for k, v in cfg.get("watch", {}).items() if k[0] != "_"}, "providers": cfg["providers"], "matches": rows, "yesterday": yest}
    try:   # الملعب والمعلق والقناة الدقيقة (info.py). أي خلل هنا ما يوقف التحديث
        import info
        pf = DATA / f"day_{today}.json"; tf = DATA / "today.json"; prev = json.load(open(pf)) if pf.exists() else None
        if tf.exists():
            tj = json.load(open(tf)); prev = tj if tj.get("date") == today else prev
        info.enrich(out, prev)
    except Exception as e: print("info: تعذّر", repr(e))
    # قانون العرض (إبراهيم 17 ديسمبر):
    # 1) بطولة معروفة = بطولة في config.json أو في fs_comps.json وعليها post=1 -> مبارياتها كلها تنعرض حتى بدون قناة.
    # 2) أي بطولة ثانية (post=0 أو بطولة جديدة مب مسجلة) -> تنعرض مبارياتها بس إذا لها قناة ناقلة معروفة.
    def known(lg):
        return not lg.startswith("fs:") or (out["leagues"].get(lg, {}).get("post") and lg[3:] not in NEW_COMPS)
    gone = [m for m in out["matches"] if not known(m["league"]) and not [c for c in m["channels"] if c != "na"]]
    if gone:
        out["matches"] = [m for m in out["matches"] if m not in gone]
        us = {m[x] for m in out["matches"] for x in ("home", "away")}; out["teams"] = {k: v for k, v in out["teams"].items() if k in us}
        ul = {m["league"] for m in out["matches"]}; out["leagues"] = {k: v for k, v in out["leagues"].items() if k in ul}
        print("مباريات بدون قناة معروفة ما نعرضها:", len(gone))
    alerts = []; health = []; differ = []; reads = {}
    try: health, differ, reads = info.HEALTH, info.DIFFER, info.READ
    except NameError: health = ["قراءة القنوات والمعلقين تعطّلت"]
    try:
        import verify
        alerts = verify.run(out, prev)
    except Exception as e: print("verify: تعذّر", repr(e)); alerts = ["تأكيد المواعيد تعطّل"]
    try:
        import audit
        alerts += audit.run(out)   # مباراة ناقصة عندنا، أو بطولة ما طابقت اسمها
    except Exception as e: print("audit: تعذّر", repr(e)); alerts.append("مقارنة الجدول بالمصدر الثاني تعطّلت")
    alerts += health
    alerts += [f"بطولة عربية جديدة تظهر باسم إنجليزي، أضف اسمها العربي في fs_comps.json: {c}" for c in sorted(NEW_COMPS) if any(m["league"] == "fs:" + c for m in out["matches"])]
    for m in out["matches"]: m.pop("_ts", None)
    out["matches"].sort(key=lambda m: (-m["power"], m["mins"]))
    json.dump({"date": today, "built": out["built"], "n": len(out["matches"]), "alerts": alerts, "differ": list(dict.fromkeys(differ)), "reads": reads}, open(DATA / f"status_{today}.json", "w"), ensure_ascii=False)
    drop_minor(out, cfg)
    for k, t in out["teams"].items(): t["ar"] = cfg["names"].get(k) or cfg["names"].get(t["ar"]) or t["ar"]   # الاسم المعتمد في الصفحة
    if not day_only: json.dump(out, open(DATA / "today.json", "w"), ensure_ascii=False)
    json.dump(out, open(DATA / f"day_{today}.json", "w"), ensure_ascii=False)
    json.dump(COLOR_CACHE, open(DATA / "colors_auto.json", "w"), indent=0)
    json.dump(LOGO_MEM, open(DATA / "logo_mem.json", "w"), ensure_ascii=False, indent=0)
    if teams.new_alias: json.dump(teams.alias, open(DATA / "alias.json", "w"), ensure_ascii=False, indent=0)
    if teams.missing:
        (DATA / "missing_ar.json").write_text(json.dumps(teams.missing, ensure_ascii=False, indent=1))
        print("أندية بدون اسم عربي:", teams.missing)
    srcs = {}
    for r in rows: srcs[r["src"]] = srcs.get(r["src"], 0) + 1
    print(f"{today}: {len(rows)} مباراة {srcs}، {len(yest)} نتيجة أمس")
    if "--no-details" not in sys.argv:
        import details
        details.build(str(today))
        try:
            import info; info.from_details(str(today))
        except Exception as e: print("info venues:", repr(e))
    if "--clubs" in sys.argv:   # شاشة «فريقي»: الخلل هنا ما يوقف تحديث اليوم
        try:
            import clubfx
            clubfx.build()
        except Exception as e: print("فريقي: تعذّر التحديث، تبقى النسخة السابقة:", repr(e))

if __name__ == "__main__": main()
