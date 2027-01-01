#!/usr/bin/env python3
"""مقارنة جدولنا بمصدر ثاني مستقل (طلب إبراهيم 27 ديسمبر، بعد ما ضاعت مباراة النصر والوصل: عنوان البطولة في Flashscore ما طابق اسمها عندنا فانرمت بدون تنبيه).
- missing: مباراة في 365 من بطولة نعرضها (data/comps365.json) ومب عندنا ← تنبيه.
- headings: بطولة دولية في صفحة Flashscore ما تطابق أي بطولة عندنا ومب في data/fs_ignore.json ← تنبيه.
build.py يشغلها لليوم وباكر في كل بناء، و`python3 audit.py <اليوم>` للأيام من 2 إلى 6 مرة في اليوم ← data/status_ahead.json.
365 هني يكشف الناقص بس: ما نضيف منه مباراة ولا موعد."""
import datetime as dt, html, json, re, sys
import sources as S, info, verify
DATA = S.DATA
load = lambda n: json.load(open(DATA / n))
COMPS = load("fs_comps.json"); C365 = load("comps365.json"); IGNORE = load("fs_ignore.json")
NAME = {**{"fs:" + k: c[0] for k, c in COMPS.items() if k[0] != "_"}, **{c[4]: c[0] for k, c in COMPS.items() if k[0] != "_" and c[4]}}   # بطولتنا ← اسمها الموحّد
OUTSIDE = re.compile(r"سيدات|تحت \d|\(س\)|مؤجل|ملغ|لغي|يحدد|الفائز")

def page(day):
    f = S.SRC / f"fs_{day}.html"; return f.read_text() if f.exists() else ""
def headings(day):
    """بطولات دولية في الصفحة ما نعرفها. البطولات العربية المحلية الجديدة تظهر بروحها وينبّه عنها build.py"""
    out = set()
    for h in re.findall(r"<h4>([^<]+)", page(day)):
        h = html.unescape(h).strip(); c = S.fs_comp(h, COMPS)
        if h.split(":")[0] in S.FS_INTL and c not in COMPS and not S.FS_EXCLUDE.search(h) and not any(h.startswith(x) for x in IGNORE["skip"]): out.add(h)
    return sorted(out)

def missing(T, M, day):
    """T, M: فرقنا ومبارياتنا، وmins من بداية اليوم. ترجع المباريات الناقصة: «أ–ب (البطولة، الوقت حسب 365)»"""
    t0 = dt.datetime.fromisoformat(day + "T00:00:00+04:00"); EN = info.en_names(day); left, out = list(M), []
    rows = []
    for g in info.games(day)["games"]:
        h, a = g["homeCompetitor"], g["awayCompetitor"]; key = C365.get(str(g["competitionId"])); t = dt.datetime.fromisoformat(g["startTime"])
        if key and 180 <= (t - t0).total_seconds() / 60 < 1620 and not OUTSIDE.search(" ".join((h["name"], a["name"], g.get("statusText") or ""))):
            rows.append((t, [h["name"], EN.get(h["id"])], [a["name"], EN.get(a["id"])], COMPS[key][0]))
    busy = set()   # فرق لقينا مباراتها في هاليوم
    def take(ok):
        """الأقرب أول: «النجم الساحلي–ساقية الداير» كانت تاخذ مباراة «نجم المتلوي–ساقية الداير» وتطلع الثانية ناقصة (27 ديسمبر)"""
        c = sorted(((s, -i, -j) for i, r in enumerate(rows) for j, m in enumerate(left) if (s := ok(m, r))), reverse=True); ui, uj = set(), set()
        for s, i, j in c:
            if i in ui or j in uj: continue
            ui.add(i); uj.add(j); r, m = rows[-i], left[-j]
            if abs((r[0] - t0).total_seconds() / 60 - m["mins"]) <= 720: busy.update((r[1][0], r[2][0]))
        rows[:] = [r for i, r in enumerate(rows) if -i not in ui]; left[:] = [m for j, m in enumerate(left) if -j not in uj]
    row = lambda r, flip=0: [(r[0], r[1 + flip], r[2 - flip], {})]
    def near(m, r):
        """درجة التشابه، و365 يقلب الأرض والضيف أحياناً. كلمة مشتركة في الاسمين بس («الرياضي»، «النجم» = .8) ما تكفي"""
        s = max([verify.who(T[m["home"]], x[1]) + verify.who(T[m["away"]], x[2]) - abs((r[0] - t0).total_seconds() / 60 - m["mins"]) / 6000
                    for f in (0, 1) for x in row(r, f) if verify.find(m, T, [x], t0)] or [0])
        return s if s > 1.6 else 0
    take(near)
    take(lambda m, r: NAME.get(m["league"]) == r[3] and abs((r[0] - t0).total_seconds() / 60 - m["mins"]) <= 5)   # نفس البطولة والوقت والاسم مكتوب بشكل ثاني
    # فريق مباراته الثانية في نفس اليوم موجودة عندنا: ما يلعب مرتين، وهاي موعد مبدئي في 365 لمباراة مؤجلة
    return [f"{r[1][0]}–{r[2][0]} ({r[3]}، {r[0]:%H:%M})" for r in rows if not busy & {r[1][0], r[2][0]}]

def alerts(day, T, M, when=""):
    if not page(day): return [f"المصدر Flashscore ما يرد{when}، والمقارنة ما اشتغلت"]   # بدونه تطلع كل المباريات «ناقصة»
    return [f"مباراة ناقصة{when}: {x}" for x in missing(T, M, day)] + [f"بطولة في المصدر ما تطابق أي بطولة عندنا: {x}" for x in headings(day)]

def run(out):
    """اليوم أو باكر من build.py. نضيف مباريات اليومين اللي حواليه عشان موعد 365 الغلط ما يطلع لنا مباراة «ناقصة» وهي عندنا"""
    T, M = dict(out["teams"]), list(out["matches"]); d = dt.date.fromisoformat(out["date"])
    for n in (-1, 1):
        f = DATA / f"day_{d + dt.timedelta(n)}.json"
        if f.exists():
            o = json.load(open(f)); T = {**o["teams"], **T}; M += [{**m, "mins": m["mins"] + 1440 * n} for m in o["matches"]]
    n = [m[s] for m in out["matches"] for s in ("home", "away")]
    return alerts(out["date"], T, M) + [f"{out['teams'][x]['ar']} عنده مباراتين في نفس اليوم، يمكن ناديين انحسبوا واحد (alias.json)" for x in dict.fromkeys(n) if n.count(x) > 1]

def bare(T, when):
    """أندية بلا اسم عربي أو بلا شعار. طلب إبراهيم (1 يناير 2027): «ليش في أندية شعاراتها ناقصة»، فننبه قبل ما توصل للناس. ما نحط شعار نادي ثاني"""
    en = [t["ar"] for t in T if not re.search("[ء-ي]", t["ar"])]; no = [t["ar"] for t in T if not t["logo"]]
    return ([f"أندية اسمها بالإنجليزي{when}، أضفها في ar_names.json: " + "، ".join(en)] if en else []) + ([f"أندية بلا شعار{when}، أضف شعارها في logo_fix.json: " + "، ".join(no)] if no else [])

def faces(day, rows):
    """أسماء وشعارات أندية يوم جاي بنفس طريق البناء نفسه (build.register وبعدها 365)، فاللي يطلع هني ناقص بيطلع ناقص للناس"""
    import build
    cfg = load("config.json"); S.HQ = False; T = build.Teams(cfg); M = []; t0 = dt.datetime.fromisoformat(day + "T00:00:00+04:00")
    for m in rows:
        mins = (m["dt"] - t0).total_seconds() / 60
        if not 180 <= mins < 1620: continue
        c = COMPS.get(m["fs_comp"]); lg = c[4] if c and c[4] in cfg["leagues"] else "fs:" + m["fs_comp"]; ids = [T.canon(m[s]) for s in ("home", "away")]
        for i, s in zip(ids, ("home", "away")): T.register(i, m[s], lg)
        M.append({"home": ids[0], "away": ids[1], "mins": mins, "league": lg})
    info.arabic_names({"date": day, "teams": T.out, "matches": M}); info.crests365({"date": day, "teams": T.out, "matches": M})
    return bare(T.out.values(), f" يوم {day}")

def ahead(day):
    """الأيام الياية من صفحات Flashscore بس، قبل ما ينبني لها جدول. نجمع الأسبوع كله أول: 365 يحط تاريخاً مبدئياً لجولات ما تحدد يومها، وfind تلقى المباراة ولو كانت بعدها بيوم أو يومين"""
    import build
    ar = load("ar_names.json"); al = []; T, W, F = {}, [], []; d0 = dt.date.fromisoformat(day)
    for n in range(0, 8):
        x = (d0 + dt.timedelta(n)).isoformat(); fs = S.fs_day(x, COMPS)
        F += S.fs_day(x, COMPS, open_prefixes=build.ARAB_PREFIXES) + S.pinned_day(x, [fs])
        for m in fs + S.pinned_day(x, [fs]):
            for s in ("home", "away"):
                en = build.club_of(m[s]["en"], "fs:" + m["fs_comp"])[0]; T[m[s]["key"]] = {"ar": ar.get(en) or ar.get(m[s]["en"]) or "", "k": [build.norm_en(en)]}
            W.append({"home": m["home"]["key"], "away": m["away"]["key"], "league": "fs:" + m["fs_comp"], "dt": m["dt"]})
    for n in range(2, 7):
        d = (d0 + dt.timedelta(n)).isoformat(); t0 = dt.datetime.fromisoformat(d + "T00:00:00+04:00")
        x = alerts(d, T, [{**m, "mins": (m["dt"] - t0).total_seconds() / 60} for m in W], f" يوم {d}"); al += x; print(d, "تنبيهات", x)
        try: x = faces(d, F); al += x; print(d, "أسماء وشعارات", x)
        except Exception as e: print("faces: تعذّر", repr(e)); al.append("فحص أسماء وشعارات الأندية الياية تعطّل")
    return al

if __name__ == "__main__":
    day = sys.argv[1]
    json.dump({"date": day, "alerts": list(dict.fromkeys(ahead(day)))}, open(DATA / "status_ahead.json", "w"), ensure_ascii=False)
