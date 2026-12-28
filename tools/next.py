#!/usr/bin/env python3
"""المباريات القادمة لكل فريق في التطبيق ← ../data/next.json (صفحة الفريق، طلب إبراهيم 28 ديسمبر 2026).
المصدر: صفحة كل فريق في YSscores (أقرب 10 مباريات من كل البطولات). الأرقام في data/ys_teams.json (معرّفنا ← رقمهم) وdata/ys_comps.json.
- الموعد مؤكد لو 365 قال نفس الوقت. 365 يأكد بس: ما نضيف منه مباراة ولا موعد. غير المؤكد عليه 1 في آخر الصف، والتطبيق يكتب يومه بدون وقت.
- ساعة صفحاتهم تتغير حسب مكان الجهاز، فنعرف الفرق من مباريات جدولنا. لو ما قدرنا نعرفه ما نكتب شي وتبقى النسخة القديمة.
- الملعب من صفحة المباراة، ونحفظه في data/ys_ven.json (رقم المباراة ← الاسم، فاضي = الموقع ما ذكره). ما نخمّن ملعب من اسم الأرض. كل تشغيل يقرا الجديد لين VMAX ثانية، ويعيد مباريات الأيام القريبة.
- فريق مب في ys_teams.json يتعلمه بروحه يوم يلعب (learn).
الصيغة: M: [[وقت البداية بالثواني، الأرض، الضيف، البطولة، 1 لو الوقت غير مؤكد، ورقم الملعب في V لو معروف]]، V: أسماء الملاعب، X: فرق ما وصلنا جدولها (مب نفس «ما عندها مباريات معلنة»)، والفريق = معرّفه في teams.json أو مفتاح في T.
python3 next.py   (يشغّله .github/workflows/next.yml مرتين في اليوم، بين 10 و35 دقيقة)"""
import collections, datetime as dt, html, json, re, sys, time, urllib.error
from concurrent.futures import ThreadPoolExecutor
import sources as S, info
import build as B
from zoneinfo import ZoneInfo
D = B.DATA; OUT = B.ROOT.parent / "data/next.json"; YS = "https://www.ysscores.com/ar/"; GAP = 1.0
PC = {"User-Agent": "Mozilla/5.0"}   # صفحة الجوال فيها أقرب 5 مباريات بس، وصفحة الكمبيوتر 10
SKIP = re.compile(r"تحت \d|سيدات|للناشئين|للشباب|U\d\d")
ROW = re.compile(r'<a\s[^>]*?/ar/match/(\d+)/[^>]*?home_name="([^"]*)"\s+away_name="([^"]*)"[^>]*?data-status="(\d+)"[^>]*?home_link="[^"]*/team/(\d+)/[^"]*"\s+away_link="[^"]*/team/(\d+)/[^>]*>(.*?)</a>', re.S)

# أعلام المنتخبات اللي مب في قوائم التطبيق (تطلع خصوم)
VMAX = 1500; VEN = D / "ys_ven.json"
VRE = re.compile(r'ملعب المباراة</div>\s*<div class="content">(.*?)</div>', re.S)
FLAG = {"أذربيجان": "AZ", "ألبانيا": "AL", "أندورا": "AD", "أندونيسيا": "ID", "أنغولا": "AO", "أوغندا": "UG", "أيرلندا": "IE", "إثيوبيا": "ET", "إفريقيا الوسطى": "CF", "البوسنة": "BA", "الدنمارك": "DK", "الصين": "CN", "الغابون": "GA", "الكونغو": "CG", "بنما": "PA", "بنين": "BJ", "بوتسوانا": "BW", "بوروندي": "BI", "تايلاند": "TH", "جبل طارق": "GI", "جنوب السودان": "SS", "روسيا": "RU", "زامبيا": "ZM", "سان مارينو": "SM", "سلوفاكيا": "SK", "سنغافورة": "SG", "طاجيكستان": "TJ", "غامبيا": "GM", "غينيا بيساو": "GW", "فنلندا": "FI", "فيتنام": "VN", "قرغيزستان": "KG", "كوريا الشمالية": "KP", "كوسوفو": "XK", "لاتفيا": "LV", "ليسوتو": "LS", "مالطا": "MT", "مدغشقر": "MG", "موزمبيق": "MZ", "مولدوفا": "MD", "ناميبيا": "NA"}

def rows(s):
    """مباريات لم تبدأ في صفحة فريق: [(رقم المباراة، يوم ووقت الصفحة، رقم الأرض، رقم الضيف، اسماهما، رقم البطولة، اسمها)]"""
    out = []
    for b in re.split(r'(?=<div class="matches-week-title)', s)[1:]:
        d = re.search(r'class="date">[^<]*?(\d\d)-(\d\d)-(\d{4})', b); c = re.search(r'/championship/(\d+)/[^"]*"\s+class="champ-title">.*?<b>([^<]*)', b, re.S)
        if not d or not c: continue
        for x in ROW.finditer(b):
            t = re.search(r'class="match-date">\s*(\d\d?):(\d\d)\s*<i[^>]*>\s*([صم])', x[7])
            if x[4] != "0" or not t: continue
            at = dt.datetime(int(d[3]), int(d[2]), int(d[1]), int(t[1]) % 12 + (12 if t[3] == "م" else 0), int(t[2]))
            out.append((x[1], at, x[5], x[6], html.unescape(x[2]).strip(), html.unescape(x[3]).strip(), c[1], html.unescape(c[2]).strip()))
    return out

def ours():
    """مباريات جدولنا لليوم وباكر: [(وقت البداية بتوقيت الإمارات، معرّف الأرض، معرّف الضيف)] بمعرّفات teams.json"""
    F = B.load("teams.json", {}); own, dup = {}, set()
    for t in every(F):
        for k in {t["i"], *t["k"]}:
            if own.setdefault(k, t["i"]) != t["i"]: dup.add(k)
    out = []
    for f in {D / "today.json", *D.glob("day_*.json")}:
        d = json.load(open(f)); t0 = dt.datetime.fromisoformat(d["date"])
        for m in d["matches"]:
            if m["league"] in F["nt"]: continue   # منتخب وناديان ممكن لهم نفس الاسم
            a, b = (own.get(m[s]) or next((own[k] for k in d["teams"][m[s]]["k"] if k in own and k not in dup), None) for s in ("home", "away"))
            if m["status"] == "NS": out.append((t0 + dt.timedelta(minutes=m["mins"]), a, b, d["teams"][m["home"]]["ar"], d["teams"][m["away"]]["ar"]))
    return out
def every(F): return [t for s in F["sections"] for l in s["lists"] for t in l["c"]] + F["extra"]

def shift(got, mine, ids):
    """كم نزيد على وقت الصفحة عشان يصير بتوقيت الإمارات"""
    at = {(ids.get(a), ids.get(b)): t for t, a, b, *_ in mine if a and b}
    df = collections.Counter((at[(h, a)] - t) for _, t, h, a, *_ in got.values() if (h, a) in at and abs((at[(h, a)] - t).total_seconds()) <= 16 * 3600)
    if not df: return None
    v, n = df.most_common(1)[0]
    return v if n >= 3 and n >= .7 * sum(df.values()) else None

def zone(off, now):
    """توقيت الصفحة منطقة فيها توقيت صيفي (طلعت لوس أنجلوس): فرق اليوم ما ينفع لمباراة عقب مارس"""
    for z in ("America/Los_Angeles", "UTC", "America/New_York", "America/Chicago", "Europe/Berlin", "Asia/Riyadh", "Asia/Dubai"):
        z = ZoneInfo(z)
        if S.DXB.utcoffset(now) - z.utcoffset(now) == off: return z
    return dt.timezone(S.DXB.utcoffset(now) - off)

def learn(mine, ids):
    """فريق ما عندنا رقمه: من صفحة مباريات اليوم، لو خصمه معروف ومطابق واسمه قريب"""
    try: s = S.get(YS + "fixtures", cache=S.SRC / "ys_fixtures.html", ttl=600)
    except Exception as e: print("YSscores اليوم:", repr(e)[:90]); return 0
    n = 0; inv = set(ids.values())
    for x in ROW.finditer(s):
        for _, a, b, an, bn in mine:
            for me, opp, i, j, nm, on in ((a, b, x[5], x[6], x[2], an), (b, a, x[6], x[5], x[3], bn)):
                if me and opp and me not in ids and ids.get(opp) == j and i not in inv and info.sim(on, html.unescape(nm)) >= .6: ids[me] = i; inv.add(i); n += 1; print("تعلّمنا", on, "=", nm, i)
    return n

def games365(days):
    """مباريات 365 في هالأيام. الموقع يقص الرد الطويل، فنطلب يوم بيوم"""
    def one(d):
        try: return [(dt.datetime.fromisoformat(g["startTime"]).astimezone(S.DXB).replace(tzinfo=None), g["homeCompetitor"]["name"], g["awayCompetitor"]["name"]) for g in json.loads(S.get(f"{info.API}games/allscores/?{info.Q}&sports=1&startDate={d:%d/%m/%Y}&endDate={d:%d/%m/%Y}&showOdds=false&onlyMajorGames=false&withTop=false")).get("games", [])]
        except Exception as e: print("365", d, repr(e)[:90]); return []
    with ThreadPoolExecutor(4) as x: return [g for r in x.map(one, sorted(days)) for g in r]

def stadiums(ms, now, sec=VMAX):
    """اسم الملعب لكل مباراة، الأقرب أول. ms: [(رقم المباراة، وقتها بتوقيت الإمارات)]"""
    old = B.load("ys_ven.json", {}); V = {i: old[i] for i, _ in ms if i in old}; end = time.time() + sec; bad = n = 0
    for i, t in ms:
        if i in V and t - now > dt.timedelta(days=3): continue
        if time.time() > end or bad > 20: break
        try: x = VRE.search(S.get(f"{YS}match/{i}/x", PC)); V[i] = info.clean(html.unescape(re.sub(r"<[^>]+>", "", x[1]))) if x else ""; n += 1
        except Exception as e:
            bad += 1
            if getattr(e, "code", 0) == 429: time.sleep(30)   # الموقع يحد عدد الطلبات
        time.sleep(GAP)
    print("ملاعب: قرينا", n, "فشل", bad, "معروفة", sum(map(bool, V.values())), "من", len(ms))
    VEN.write_text(json.dumps(dict(sorted(V.items())), ensure_ascii=False, indent=0)); return V

def main():
    now = dt.datetime.now(S.DXB).replace(tzinfo=None); F = B.load("teams.json", {}); T = {t["i"]: t for t in every(F)}
    mf = D / "ys_teams.json"; ids = json.load(open(mf)); mine = ours()
    if learn(mine, ids): mf.write_text(json.dumps(dict(sorted(ids.items())), ensure_ascii=False, indent=0))
    comps = {k: v[0] for k, v in B.load("ys_comps.json", {}).items() if k != "_note"}
    got, bad, X = {}, 0, [i for i in T if i not in ids]
    for i, y in ids.items():
        if i not in T: continue
        for k in range(2):
            try: s = S.get(f"{YS}team/{y}/x", PC, cache=S.SRC / f"ys_t{y}.html", ttl=6 * 3600); break
            except urllib.error.HTTPError as e:
                if e.code != 429 or k: s = ""; bad += 1; break
                time.sleep(30)   # الموقع يحد عدد الطلبات
            except Exception: s = ""; bad += 1; break
        if not s: X.append(i)
        for r in rows(s): got[r[0]] = r
        if "--cached" not in sys.argv: time.sleep(GAP)
    print("فرق", len(ids), "ما ردت", bad, "مباريات", len(got))
    if bad > .1 * len(ids): sys.exit("صفحات وايد ما ردت: نخلي النسخة القديمة")
    off = shift(got, mine, ids)
    if off is None: sys.exit("ما عرفنا توقيت الصفحة: نخلي النسخة القديمة")
    z = zone(off, now); print("فرق التوقيت", off, z)
    inv = {y: i for i, y in ids.items()}; M, TT, L = [], {}, {}
    ms = [(t.replace(tzinfo=z).astimezone(S.DXB).replace(tzinfo=None), h, a, hn, an, c, cn, i) for i, t, h, a, hn, an, c, cn in got.values()]
    ms = sorted(m for m in ms if m[0] > now - dt.timedelta(hours=3) and not any(SKIP.search(x) for x in (m[3], m[4], m[6])))
    by = collections.defaultdict(list)
    for t, h, a in games365({m[0].date() for m in ms}): by[t].append((h, a))
    def sure(m):
        n = lambda y, x: {x, T[inv[y]]["n"]} if inv.get(y) in T else {x}
        H, A = n(m[1], m[3]), n(m[2], m[4]); s = lambda X, z: max(info.sim(x, z) for x in X)
        return any(max(min(s(H, h), s(A, a)), min(s(H, a), s(A, h))) >= .6 for d in range(-5, 6) for h, a in by.get(m[0] + dt.timedelta(minutes=d), ()))
    def team(y, n, nt):
        if inv.get(y) in T: return inv[y]
        TT["y" + y] = {"n": n, **({"f": FLAG[n]} if n in FLAG and nt else {})}; return "y" + y
    ven = stadiums([(m[7], m[0]) for m in ms], now); VL = {}
    nat = lambda m: any(inv.get(x, "").startswith("nt:") for x in m[1:3])   # نادي ممكن اسمه اسم دولة
    def tail(ok, v):
        t = [0 if ok else 1, *([VL.setdefault(info.VF.get(v, v), len(VL))] if v else [])]
        return t if any(t) or v else []
    for m in ms:
        L[m[5]] = comps.get(m[5], m[6])
        M.append([int(m[0].replace(tzinfo=S.DXB).timestamp()), team(m[1], m[3], nat(m)), team(m[2], m[4], nat(m)), m[5], *tail(sure(m), ven.get(m[7]))])
    has = {x for m in M for x in m[1:3]}
    print("مؤكدة", sum(not any(m[4:5]) for m in M), "من", len(M)); print("بلا مباريات:", [t["n"] for i, t in T.items() if i not in has])
    for s in F["sections"]: print(s["t"], [(l["t"], sum(t["i"] in has for t in l["c"]), len(l["c"])) for l in s["lists"]])
    print("بالبحث", "ما وصلنا جدولها", len(X), sum(t["i"] in has for t in F["extra"]), len(F["extra"]))
    old = len(json.load(open(OUT))["M"]) if OUT.exists() else 0
    if len(M) < .4 * old: sys.exit(f"المباريات نزلت من {old} إلى {len(M)}: نخلي النسخة القديمة")
    OUT.write_text(json.dumps({"built": now.strftime("%Y-%m-%dT%H:%M+04:00"), "L": L, "T": TT, "V": list(VL), "M": M, "X": X}, ensure_ascii=False, separators=(",", ":")))

if __name__ == "__main__": main()
