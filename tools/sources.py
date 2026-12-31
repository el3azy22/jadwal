#!/usr/bin/env python3
"""مصادر البيانات لدليل السهرة. كل مصدر يرجّع قائمة مباريات بصيغة موحّدة:
{"src","sid","league"(مفتاح config),"dt"(datetime بتوقيت الإمارات),"round","status"(NS/LIVE/FT/PST),"score",
 "home"/"away": {"key"(es:ID أو yk:الاسم أو apif:ID), "en","ar","logo"(رابط)}, "channels"(قناة من المصدر أو None)}
المصادر: ESPN (JSON عام، أوروبا + السعودية + الكؤوس)، يلا كورة (عربي: الإمارات + مصر + السعودية + القنوات)،
API-Football (اختياري، فقط لو الحساب فعّال)."""
import json, re, gzip, html, urllib.request, urllib.parse, datetime as dt, pathlib, hashlib
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parent
DATA = ROOT / "data"; SRC = DATA / "src"; SRC.mkdir(parents=True, exist_ok=True); (ROOT / "c").mkdir(exist_ok=True)
DXB = ZoneInfo("Asia/Dubai"); CAI = ZoneInfo("Africa/Cairo")
UA = {"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1", "Accept-Encoding": "gzip"}

MAX_TTL = None   # live.py يحطها 60 ثانية عشان النتيجة تكون من المصدر مباشرة
def get(url, headers=None, cache=None, ttl=1800, data=None):
    if MAX_TTL is not None: ttl = min(ttl, MAX_TTL)
    if cache and cache.exists() and (dt.datetime.now().timestamp() - cache.stat().st_mtime) < ttl:
        return cache.read_text()
    r = urllib.request.urlopen(urllib.request.Request(url, data=data, headers={**UA, **(headers or {})}), timeout=40)
    b = r.read()
    if r.headers.get("Content-Encoding") == "gzip": b = gzip.decompress(b)
    s = b.decode("utf-8", "ignore")
    if cache and not (s.startswith("{") and '"errors":{' in s.replace(" ", "")): cache.write_text(s)
    return s

def strip_ar(s):  # إزالة التطويل والمسافات الزائدة
    return re.sub(r"[\u0640]", "", s).strip()

# ---------- ESPN ----------
ESPN_STATUS = {"STATUS_SCHEDULED": "NS", "STATUS_FINAL": "FT", "STATUS_FULL_TIME": "FT", "STATUS_POSTPONED": "PST",
               "STATUS_CANCELED": "PST", "STATUS_IN_PROGRESS": "LIVE", "STATUS_HALFTIME": "LIVE", "STATUS_FIRST_HALF": "LIVE",
               "STATUS_SECOND_HALF": "LIVE", "STATUS_END_PERIOD": "LIVE", "STATUS_DELAYED": "NS", "STATUS_ABANDONED": "PST"}
ESPN_ROUND = {"final": "Final", "semifinals": "Semi-finals", "quarterfinals": "Quarter-finals", "round-of-16": "Round of 16",
              "round-of-32": "Round of 32", "league-phase": "League Phase", "group-stage": "Group Stage", "playoffs": "Play-offs"}

def espn_day(day, leagues):
    """day: 'YYYY-MM-DD' (يوم ESPN بتوقيت UTC، نطلب اليوم واليوم اللي بعده ونفلتر بتوقيت الإمارات لاحقاً)"""
    inv = {v["src"]["es"]: k for k, v in leagues.items() if v.get("src", {}).get("es")}
    out = []
    for d in (dt.date.fromisoformat(day), dt.date.fromisoformat(day) - dt.timedelta(1)):
        url = f"https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates={d:%Y%m%d}&limit=500"
        try: s = get(url, cache=SRC / f"es_{d}.json")
        except Exception as e: print("ESPN failed", d, e); continue
        for e in json.loads(s).get("events", []):
            lid = inv.get(e["uid"].split("~")[1][2:])
            if not lid: continue
            t = dt.datetime.fromisoformat(e["date"].replace("Z", "+00:00")).astimezone(DXB)
            comp = e["competitions"][0]; cs = comp["competitors"]
            h = [c for c in cs if c["homeAway"] == "home"][0]; a = [c for c in cs if c["homeAway"] == "away"][0]
            st = ESPN_STATUS.get(e["status"]["type"]["name"], "NS")
            if st == "NS" and e["status"]["type"].get("state") == "in": st = "LIVE"   # وقت إضافي، ركلات ترجيح…
            if e["status"]["type"].get("completed"): st = "FT"
            sc = [int(h.get("score", 0) or 0), int(a.get("score", 0) or 0)] if st != "NS" else None
            rnd = ESPN_ROUND.get(e.get("season", {}).get("slug", ""), "")
            pens = [h.get("shootoutScore"), a.get("shootoutScore")]
            pens = [int(x) for x in pens] if None not in pens else None
            note = (comp.get("notes") or [{}])[0].get("headline", "")
            if not rnd and note: rnd = note
            out.append({"src": "es", "sid": e["id"], "league": lid, "dt": t, "round": rnd, "status": st, "score": sc, "pens": pens, "channels": None,
                        "home": {"key": "es:" + h["team"]["id"], "en": h["team"]["displayName"], "ar": None, "logo": h["team"].get("logo")},
                        "away": {"key": "es:" + a["team"]["id"], "en": a["team"]["displayName"], "ar": None, "logo": a["team"].get("logo")}})
    seen = set(); res = []
    for m in out:
        if m["sid"] in seen: continue
        seen.add(m["sid"]); res.append(m)
    return res

# ---------- يلا كورة ----------
YK_STATUS = {"لم تبدأ": "NS", "انتهت": "FT", "جارية": "LIVE", "مؤجلة": "PST", "ملغية": "PST"}
YK_CH = {"beIN SPORTS 1": "b1", "beIN SPORTS 2": "b2", "beIN SPORTS 3": "b3", "beIN SPORTS 4": "b4", "beIN SPORTS 5": "b5",
         "MBC Action": "mba", "Shahid": "shd", "ON Sport": "on", "ON Sport MAX": "on", "ON Sport PLUS": "on",
         "Thmanyah 1": "t1", "Thmanyah 2": "t2", "ثمانية 1": "t1", "ثمانية 2": "t2", "Abu Dhabi Sports 1": "ad1", "Abu Dhabi Sports 2": "ad2",
         "AD Sports 1": "ad1", "AD Sports 2": "ad2", "Dubai Sports 1": "dx1", "Dubai Sports 2": "dx2"}

def yk_day(day, leagues):
    inv = {v["src"]["yk"]: k for k, v in leagues.items() if v.get("src", {}).get("yk")}
    out = []
    for d in (dt.date.fromisoformat(day), dt.date.fromisoformat(day) + dt.timedelta(1)):   # مباريات بعد منتصف الليل تظهر في يوم القاهرة التالي
        url = f"https://www.yallakora.com/matches-center?date={d.month}/{d.day}/{d.year}"
        try: s = get(url, cache=SRC / f"yk_{d}.html")
        except Exception as e: print("Yallakora failed", d, e); continue
        blocks = re.split(r'<div class="(\d+) matchCard matchesList">', s)
        for tid, seg in zip(blocks[1::2], blocks[2::2]):
            lid = inv.get(tid)
            if not lid: continue
            for it in re.finditer(r'liveScoreMatchId="(\d+)"(.*?)<!-- Match Result -->(.*?)class="teams teamB">(.*?)</div>', seg, re.S):
                top, res, tb = it.group(2), it.group(3), it.group(4)
                A = re.search(r'<img src="([^"]+)"[^>]*alt="([^"]+)"', top); B = re.search(r'<img src="([^"]+)"[^>]*alt="([^"]+)"', tb)
                tm = re.search(r'class="time">(\d\d:\d\d)', res)
                if not (A and B and tm): continue
                t = dt.datetime.strptime(f"{d} {tm.group(1)}", "%Y-%m-%d %H:%M").replace(tzinfo=CAI).astimezone(DXB)
                ch = re.search(r'class="channel icon-channel">([^<]*)<', top); ch = strip_ar(ch.group(1)).replace("\u200e", "").strip() if ch else ""
                rnd = re.search(r'class="date">([^<]*)<', top); rnd = strip_ar(rnd.group(1)) if rnd else ""
                stt = re.search(r'class="matchStatus">\s*<span>([^<]*)</span>', top); stt = strip_ar(stt.group(1)) if stt else ""
                st = YK_STATUS.get(stt, "LIVE" if re.search(r"\d", stt) else "NS")
                scores = re.findall(r'class="score">([^<]*)<', res); sc = None
                if st != "NS" and len(scores) == 2 and scores[0].strip().isdigit(): sc = [int(scores[0]), int(scores[1])]
                def team(img, name):
                    nm = strip_ar(name)
                    return {"key": "yk:" + nm, "akey": f"yk:{tid}|{nm}", "en": None, "ar": nm, "logo": (None if "Generic" in img else img.replace("\\", "/"))}
                out.append({"src": "yk", "sid": it.group(1), "league": lid, "dt": t, "round": rnd, "status": st, "score": sc,
                            "channels": [YK_CH[ch]] if ch in YK_CH else None, "home": team(A.group(1), A.group(2)), "away": team(B.group(1), B.group(2))})
    seen = set(); res = []
    for m in out:
        if m["sid"] in seen: continue
        seen.add(m["sid"]); res.append(m)
    return res

# ---------- API-Football (اختياري) ----------
APIF_STATUS = {"NS": "NS", "TBD": "NS", "FT": "FT", "AET": "FT", "PEN": "FT", "PST": "PST", "CANC": "PST", "ABD": "PST", "AWD": "FT", "WO": "FT"}
def apif_day(day, leagues, key):
    out = []; note = ""
    for d in (day, (dt.date.fromisoformat(day) + dt.timedelta(1)).isoformat()):
        cache = DATA / f"fx_{d}.json"; j = None
        try:
            s = get(f"https://v3.football.api-sports.io/fixtures?date={d}&timezone=Asia/Dubai", headers={"x-apisports-key": key}, cache=cache)
            j = json.loads(s)
            if j.get("errors"):
                note = str(j["errors"]); j = None
        except Exception as e: note = str(e)
        if j is None:
            if cache.exists():
                try: j = json.loads(cache.read_text()); note += " (نستخدم نسخة محفوظة قديمة)"
                except Exception: j = None
            if j is None or j.get("errors"): continue
        for f in j["response"]:
            lid = str(f["league"]["id"])
            if lid not in leagues: continue
            t = dt.datetime.fromisoformat(f["fixture"]["date"]).astimezone(DXB); st = APIF_STATUS.get(f["fixture"]["status"]["short"], "LIVE")
            g = f["goals"]
            out.append({"src": "apif", "sid": str(f["fixture"]["id"]), "league": lid, "dt": t, "round": f["league"].get("round") or "", "status": st,
                        "score": [g["home"], g["away"]] if g["home"] is not None else None, "channels": None,
                        "home": {"key": "apif:" + str(f["teams"]["home"]["id"]), "en": f["teams"]["home"]["name"], "ar": None, "logo": f["teams"]["home"]["logo"]},
                        "away": {"key": "apif:" + str(f["teams"]["away"]["id"]), "en": f["teams"]["away"]["name"], "ar": None, "logo": f["teams"]["away"]["logo"]}})
    if note: print("API-Football:", note)
    return out

_IDX = None
def has_crest(name, crest_dir=None):
    """الشعار موجود محلياً أو منشور سابقاً في الصفحة (data/crests_index.json) — الجلسات المجدولة تبدأ بدون مجلد c/ كامل"""
    global _IDX
    if _IDX is None:
        f = DATA / "crests_index.json"
        _IDX = set(json.load(open(f))) if f.exists() else set()
    return name in _IDX or ((crest_dir or ROOT / "c") / name).exists()

def logo_file(key, url, crest_dir):
    """يحمّل شعار المصدر مرة واحدة إلى c/ ويرجّع اسم الملف."""
    if not url: return ""
    name = re.sub(r"[^a-z0-9]", "", key.split(":")[0]) + hashlib.md5(key.encode()).hexdigest()[:8] + ".png"
    out = crest_dir / name
    if has_crest(name, crest_dir) and not (HQ and out.exists() and _small(out)): return name
    return fetch_crest(url, out) or (name if out.exists() else "")

HQ = False          # build.py --hq: يعيد تحميل أي شعار محلي أصغر من 400 بكسل من نسخة عالية الجودة
CREST_PX = 512
def _small(p):
    try:
        from PIL import Image
        return max(Image.open(p).size) < 400
    except Exception: return True

def hq_url(url):
    """أعلى جودة متوفرة من المصدر: يلا كورة 120 → 500، ESPN 500 كما هو"""
    url = url.replace("\\", "/")
    return urllib.parse.quote(re.sub(r"/iosteams/\d+/", "/iosteams/500/", url), safe=":/?&=%+,()'")

def fetch_crest(url, out):
    """يحمّل الشعار بأعلى جودة، يشيل الخلفية البيضاء من صور JPG، ويحفظه PNG حتى 512 بكسل"""
    try:
        from PIL import Image, ImageDraw; import io
        data = None
        for u in dict.fromkeys((hq_url(url), urllib.parse.quote(url.replace("\\", "/"), safe=":/?&=%+,()'"))):
            try:
                data = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "JadwalFixtures/1.0" if "wikimedia" in u else "Mozilla/5.0"}), timeout=30).read(); break
            except Exception: continue
        if not data: return ""
        im = Image.open(io.BytesIO(data)).convert("RGBA")
        W, H = im.size
        for c in [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)]:
            px = im.getpixel(c)
            if px[3] > 0 and min(px[:3]) > 225: ImageDraw.floodfill(im, c, (255, 255, 255, 0), thresh=40)
        bb = im.getbbox(); im = im.crop(bb) if bb else im
        im.thumbnail((CREST_PX, CREST_PX), Image.LANCZOS); im.save(out, optimize=False)
        return out.name
    except Exception as e:
        print("logo failed", getattr(out, "name", out), e); return ""

# ---------- Flashscore (النسخة الخفيفة flashscore.mobi — كل البطولات) ----------
PRG = ZoneInfo("Europe/Prague")   # أوقات الصفحة بتوقيت أوروبا الوسطى، ويومها يبدأ 03:00 بتوقيت الإمارات (نفس نافذة السهرة)
FS_EXCLUDE = re.compile(r"\bW\b|Women|\bU\d\d\b|U-\d\d|Reserve|Primavera|Youth|Junior|Development|Premier League 2|Next Gen|Fall Season|Amateur", re.I)

# أسماء بطولات في Flashscore تختلف عن مفاتيحنا في fs_comps.json (صفحات مؤرشفة من ديسمبر 2025 ويونيو وأكتوبر وديسمبر 2026)
FS_SAME = {"ASIA: AFC Champions League": "ASIA: AFC Champions League Elite", "ASIA: AFC Champions League 2": "ASIA: AFC Champions League Two",
           "WORLD: FIFA Arab Cup": "WORLD: Arab Cup", "WORLD: FIFA Club World Cup": "WORLD: Club World Cup"}
FS_INTL = ("ASIA", "AFRICA", "WORLD", "EUROPE", "SOUTH AMERICA", "NORTH & CENTRAL AMERICA")
def fs_comp(head, comps):
    """عنوان البطولة في الصفحة ← مفتاحها عندنا. البطولات الدولية يضيف لها الموقع المرحلة («- League phase»، «- League A»، «- Play Offs»)،
    فنشيلها من الآخر لين نلقى بطولتنا. التصفيات بطولة مستقلة: ما تنحسب من البطولة نفسها، إلا تمهيدي دوري أبطال آسيا"""
    name = html.unescape(head).strip(); pre = name.split(":")[0]
    if name in comps or pre not in FS_INTL: return name
    p = name.replace(": World Championship", ": World Cup").split(" - ")
    while p:
        k = " - ".join(p); k = FS_SAME.get(k, k)
        if k in comps and ("Qualification" not in name or "Qualification" in k or k.startswith("ASIA: AFC Champions League")): return k
        p.pop()
    return name

def minute(tm, at):
    """عنوان المباراة الجارية في Flashscore ← [الدقيقة، وقت القراءة بالثواني]، والدقيقة 0 = استراحة. الصفحة والتطبيق يكملون العد منها. وأي كلام ثاني (وقت إضافي، ركلات) = None"""
    tm = html.unescape(tm).strip()
    if re.search(r"half.?time|^HT$|^break", tm, re.I): return [0, at]
    x = re.match(r"(\d{1,3})\s*(?:\+\s*\d*)?\s*['’′]?$", tm)
    if x and 0 < int(x[1]) <= 120: return [int(x[1]), at - 60, 1] if "+" in tm else [int(x[1]), at]   # 45+ كأنها 45 من دقيقة، فتنكتب 45+. والثالث علامة لـextra
    print("Flashscore: دقيقة ما نعرفها:", tm); return None

def extra(new, old):
    """المصدر يكتب 45+ و90+ بدون رقم. نحسب كم مر من الوقت الضايع من آخر دقيقة قريناها في نفس الشوط، ونحطه ثالثاً: [90, الوقت, 2] = 90+2 في هذيك اللحظة.
    ما عندنا قراءة قريبة قبلها = بدون رقم. النسخ القديمة من التطبيق (1.0.2 وقبل) تقرا أول رقمين بس وتكتب 90+"""
    b, at = new[:2]
    if b not in (45, 90, 105, 120): return [b, at]
    if not new[2:]: return [b, at, 0]                    # 90 بالضبط. new[2] = المصدر كاتب «+»
    if not old or not b - 15 < old[0] <= b or (old[0] == b and len(old) < 3) or not -60 <= at - old[1] <= 900: return [b, at]
    return [b, at, max(0, round((at - old[1]) / 60) + (old[2] if len(old) > 2 else old[0] - b))] + (old[3:4] if old[0] == b else [])

def fs_day(day, comps, today=None, open_prefixes=()):
    """day: 'YYYY-MM-DD' (يوم بتوقيت أوروبا الوسطى = نافذة السهرة بتوقيت الإمارات). comps: data/fs_comps.json
    open_prefixes: دول (مثل "IRAQ") تنقبل كل بطولاتها حتى لو الاسم مب في comps — البطولات العربية ما تضيع لو Flashscore غيّر الاسم"""
    today = today or dt.datetime.now(PRG).date()
    off = (dt.date.fromisoformat(day) - today).days
    if abs(off) > 7: return []
    try: s = get(f"https://www.flashscore.mobi/?d={off}", cache=SRC / f"fs_{day}.html", ttl=900)
    except Exception as e: print("Flashscore failed", e); return []
    at = int((SRC / f"fs_{day}.html").stat().st_mtime)
    s = re.sub(r'<img[^>]*class="rcard[^>]*>', "", s)   # صورة الكرت الأحمر بين أسماء الفرق كانت تُسقط المباراة
    out = []
    kf = DATA / "fs_kick.json"
    global KICK
    KICK = json.load(open(kf)) if kf.exists() else {}
    for h, seg in zip(re.findall(r"<h4>([^<]+)", s), re.split(r"<h4>[^<]+", s)[1:]):
        comp = fs_comp(h, comps)
        if (comp not in comps and comp.split(":")[0] not in open_prefixes) or FS_EXCLUDE.search(html.unescape(h)): continue
        for it in re.finditer(r'<span(?: class="(\w+)")?>([^<]*)</span>([^<]+?) <a href="/match/(\w+)/[^"]*" class="(\w+)">([^<]*)</a>', seg):
            cls, tm, names, mid, st_cls, sc = it.groups()
            if " - " not in names: continue
            home, away = names.rsplit(" - ", 1) if names.count(" - ") > 1 else names.split(" - ")
            home, away = home.strip(), away.strip()
            if FS_EXCLUDE.search(home) or FS_EXCLUDE.search(away): continue   # منتخبات الشباب والسيدات
            if re.match(r"\d\d:\d\d$", tm): KICK[mid] = tm
            if KICK.get(mid):   # المباريات الجارية تظهر بالدقيقة بدل الوقت، فنرجع لوقتها المحفوظ من آخر جلب
                t = dt.datetime.strptime(f"{day} {KICK[mid]}", "%Y-%m-%d %H:%M").replace(tzinfo=PRG).astimezone(DXB)
            else:
                t = None
            st = {"sched": "NS", "fin": "FT", "live": "LIVE"}.get(st_cls, "NS")
            if st == "NS" and re.search(r"Postp|Cancel|Abandon", tm, re.I): st = "PST"
            m = re.match(r"(\d+)-(\d+)", sc.replace("&nbsp;", "").strip()); score = [int(m.group(1)), int(m.group(2))] if m and st != "NS" else None
            if t is None:
                if st == "NS": continue  # بدون وقت ولا نتيجة
                t = dt.datetime.strptime(f"{day} 12:00", "%Y-%m-%d %H:%M").replace(tzinfo=PRG).astimezone(DXB)
            out.append({"notime": not KICK.get(mid), "src": "fs", "sid": mid, "league": "fs:" + comp, "fs_comp": comp, "dt": t, "round": "", "status": st, "score": score, "mn": minute(tm, at) if st == "LIVE" else None, "channels": None,
                        "home": {"key": "fs:" + home, "akey": f"fs:{comp}|{home}", "en": home, "ar": None, "logo": None},
                        "away": {"key": "fs:" + away, "akey": f"fs:{comp}|{away}", "en": away, "ar": None, "logo": None}})
    json.dump(KICK, open(kf, "w"))
    if any(m["status"] == "FT" and not m["notime"] and m["dt"] > dt.datetime.now(DXB) for m in out):   # مباراة «منتهية» قبل موعدها: الموقع بعده عارض يوم ثاني
        print("Flashscore: الصفحة ليوم ثاني، ما نستخدمها", day); (SRC / f"fs_{day}.html").unlink(missing_ok=True); return []
    return out
KICK = {}

# ---------- مباريات مؤكدة مثبّتة (data/pinned.json) ----------
YS_ST = {"0": "NS", "3": "LIVE", "4": "FT", "14": "PST"}
def pinned_day(day, lists=()):
    """مباراة أكدناها من مصدرين ويمكن مصدرنا الأساسي ما يكتبها. ما تنضاف لو أي مصدر (lists) عنده الفريقين في نفس البطولة، بأي وقت.
    صفحة البطولة في YSscores تعطي النتيجة والحالة، ولو قالت إنها في يوم ثاني ما نعرضها. لو الصفحة ما ردت نعتمد الموعد المثبّت"""
    f = DATA / "pinned.json"; out = []
    for p in json.load(open(f)) if f.exists() else []:
        if p["date"] != day: continue
        if any(m.get("fs_comp") == p["league"] and {m["home"]["en"], m["away"]["en"]} == {p["home"], p["away"]} for l in lists for m in l): continue
        st, sc = "NS", None
        try:
            s = get("https://www.ysscores.com/ar/" + p["ys"], cache=SRC / ("ys_l" + re.sub(r"\D", "", p["ys"]) + ".html"), ttl=3000)
            i = s.find(f'/ar/match/{p["match"]}/')
            if i >= 0:
                d = re.findall(r'class="date">[^<]*?(\d{4}-\d\d-\d\d|\d\d-\d\d-\d{4})', s[:i]); d = d[-1] if d else day
                if (d if d[4] == "-" else "-".join(reversed(d.split("-")))) != day: print("مثبّتة انتقلت ليوم ثاني:", p["home"], p["away"], d); continue
                b = s[i:].split('class="mb-row-shell"')[0]; x = re.search(r'data-status="(\d+)"', b); st = YS_ST.get(x[1], "NS") if x else "NS"
                r = re.findall(r'(?:first|second)-team-result[^">]*">\s*(\d+)\s*<', b)
                if st in ("LIVE", "FT") and len(r) == 2: sc = [int(r[0]), int(r[1])]
        except Exception as e: print("مثبّتة: YSscores ما رد", repr(e)[:90])
        t = lambda n: {"key": "fs:" + n, "akey": f"fs:{p['league']}|{n}", "en": n, "ar": None, "logo": None}
        out.append({"src": "pin", "sid": p["match"], "league": "fs:" + p["league"], "fs_comp": p["league"], "dt": dt.datetime.fromisoformat(f"{day}T{p['time']}:00+04:00").astimezone(DXB),
                    "round": "", "status": st, "score": sc, "channels": None, "home": t(p["home"]), "away": t(p["away"])})
    return out

import time
WIKI_BUDGET = [40]
def wiki_logo(name, crest_dir, cache_file, force=False):
    """شعار من ويكيبيديا لفريق ما له شعار من المصادر الأخرى. data/wiki_titles.json: اسم الفريق → عنوان صفحته (للأسماء الملتبسة).
    يُحفظ في c/wk<hash>.png ويُسجَّل في data/wiki_logo.json"""
    cache = json.load(open(cache_file)) if cache_file.exists() else {}
    if name in cache and cache[name] and not has_crest(cache[name], crest_dir): cache.pop(name)   # محفوظ بالاسم لكن ملفه مب منشور
    if name in cache and not (force and cache[name] and (crest_dir / cache[name]).exists() and _small(crest_dir / cache[name])): return cache[name]
    if WIKI_BUDGET[0] <= 0: return ""
    tf = DATA / "wiki_titles.json"; title = (json.load(open(tf)) if tf.exists() else {}).get(name)
    WIKI_BUDGET[0] -= 1; time.sleep(1); fn = ""
    try:
        q = "titles=" + urllib.parse.quote(title) if title else "generator=search&gsrlimit=1&gsrsearch=" + urllib.parse.quote(name + " football club")
        r = json.loads(get("https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages&piprop=thumbnail|name&pithumbsize=512&pilicense=any&" + q,
                           headers={"User-Agent": "JadwalFixtures/1.0"}))
        p = next(iter(r.get("query", {}).get("pages", {"": {}}).values())); src = (p.get("thumbnail") or {}).get("source")
        words = [w for w in re.findall(r"\w{3,}", name.lower()) if w not in ("club", "city", "real", "sporting", "united")]
        sure = title or (any(w in p.get("title", "").lower() for w in words) and re.search(r"logo|crest|badge|escudo|\bfc\b", p.get("pageimage", ""), re.I))
        if src and sure: fn = logo_file("wk:" + name, src, crest_dir)   # بدون تأكد نتركه بلا شعار بدل شعار غلط
        if src and sure and not fn: return ""                           # فشل تحميل: نعيد المحاولة المرة الجاية
    except Exception as e:
        print("wiki logo failed", name, e)
        if "429" in str(e): WIKI_BUDGET[0] = 0
        return ""
    cache[name] = fn; json.dump(cache, open(cache_file, "w"), ensure_ascii=False, indent=0)
    return fn

_EURO = None
def euro_logo(name, crest_dir):
    """شعار نادٍ من قائمة المشاركين في بطولات الاتحاد الأوروبي — يمنع التباس الأسماء (هارتس/لوغانو/غنت)"""
    global _EURO
    if _EURO is None:
        _EURO = []
        for lg in ("uefa.champions", "uefa.europa", "uefa.europa.conf"):
            try: _EURO += [x["team"] for x in json.loads(get(f"https://site.api.espn.com/apis/site/v2/sports/soccer/{lg}/teams?limit=200"))["sports"][0]["leagues"][0]["teams"]]
            except Exception as e: print("euro teams failed", lg, e)
    a = name.lower(); wa = set(re.findall(r"\w+", a))
    hit = [t for t in _EURO if t.get("logos") and (a == t["displayName"].lower() or wa <= set(re.findall(r"\w+", t["displayName"].lower())))]
    ids = {t["id"]: t for t in hit}
    if len(ids) != 1: return ""
    t = next(iter(ids.values())); return logo_file("es:" + t["id"], t["logos"][0]["href"], crest_dir)

def espn_logo(name, crest_dir, cache_file, force=False):
    """بحث ESPN عن الفريق لجلب شعاره (أسرع من ويكيبيديا وبلا حدود). يُحفظ في data/espn_logo.json"""
    cache = json.load(open(cache_file)) if cache_file.exists() else {}
    if name in cache and cache[name] and not has_crest(cache[name], crest_dir): cache.pop(name)
    if name in cache and not (force and (not cache[name] or _small(crest_dir / cache[name]))): return cache[name]
    if force and name in cache and not cache[name] and cache.get("_tried_" + name): return ""
    cache["_tried_" + name] = 1
    fn = ""
    try:
        d = json.loads(get(f"https://site.web.api.espn.com/apis/common/v3/search?query={urllib.parse.quote(name)}&limit=8"))
        import difflib
        best = None
        for it in d.get("items", []):
            if it.get("type") != "team" or it.get("sport") != "soccer" or not it.get("logos"): continue
            href = it["logos"][0].get("href", "")
            if "/countries/" in href or "flag" in href.lower(): continue  # منتخب/علم دولة، مب نادي
            a, b = name.lower(), it["displayName"].lower()
            wa, wb = set(re.findall(r"\w+", a)), set(re.findall(r"\w+", b))
            sc = 1.0 if a == b else 0.9 if (len(a) >= 3 and (wa <= wb or wb <= wa)) else difflib.SequenceMatcher(None, a, b).ratio()
            if best is None or sc > best[0]: best = (sc, it)
        if best and best[0] >= 0.6:
            fn = logo_file("es:" + best[1]["id"], best[1]["logos"][0]["href"], crest_dir)
    except Exception as e:
        print("espn logo failed", name, e)
    cache[name] = fn; json.dump(cache, open(cache_file, "w"), ensure_ascii=False, indent=0)
    return fn

# ---------- football-logos.cc (شعارات 700 بكسل شفافة، حسب الدولة) ----------
FL_COUNTRY = {"307": "saudi-arabia", "308": "saudi-arabia", "233": "egypt", "726": "oman", "863": "jordan", "143": "spain", "137": "italy",
              "48": "england", "39": "england", "140": "spain", "135": "italy", "78": "germany", "61": "france"}
def fl_country(league):
    if league in FL_COUNTRY: return FL_COUNTRY[league]
    if league.startswith("fs:"):
        c = league[3:].split(":")[0].strip().lower()
        if c in ("europe", "world", "asia", "africa", "south america"): return None
        return c.replace(" ", "-")
    return None

def fl_logo(country, name, crest_dir, cache_file):
    if not country or not name: return ""
    cache = json.load(open(cache_file)) if cache_file.exists() else {}
    k = country + "|" + name
    if k in cache and (not cache[k] or has_crest(cache[k], crest_dir)): return cache[k]
    fn = ""
    try:
        idx = get(f"https://football-logos.cc/{country}/", cache=SRC / f"fl_{country}.html", ttl=14 * 86400)
        slugs = sorted(set(re.findall(rf'href="/{country}/([a-z0-9-]+)/"', idx)))
        import difflib, unicodedata
        def n(s):
            s = unicodedata.normalize("NFKD", s); s = "".join(c for c in s if not unicodedata.combining(c)).lower()
            return " ".join(re.sub(r"\b(al|fc|sc|cf|club|saudi|ud|cd)\b|[-_.']", " ", s).split())
        a = n(name); best = None
        for sl in slugs:
            if "national" in sl or "league" in sl or "federation" in sl or "cup" in sl: continue
            b = n(sl.replace("-", " "))
            sc = 1.0 if a == b else 0.9 if (len(a) >= 4 and (a in b or b in a)) else difflib.SequenceMatcher(None, a, b).ratio()
            if best is None or sc > best[0]: best = (sc, sl)
        if best and best[0] >= 0.75:
            page = get(f"https://football-logos.cc/{country}/{best[1]}/")
            m = re.search(rf'https://assets\.football-logos\.cc/logos/{country}/700x700/{best[1]}\.[0-9a-f]+\.png', page)
            if m: fn = logo_file("fl:" + country + "/" + best[1], m.group(0), crest_dir)
    except Exception as e:
        print("fl logo failed", name, e)
    cache[k] = fn; json.dump(cache, open(cache_file, "w"), ensure_ascii=False, indent=0)
    return fn

PLACEHOLDER_MD5 = {"e39374590f19d21d3d43b8332f45d5ab"}   # صورة "image not available" من API-Football
def is_placeholder(p):
    try: return hashlib.md5(open(p, "rb").read()).hexdigest() in PLACEHOLDER_MD5
    except Exception: return False
