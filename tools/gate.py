#!/usr/bin/env python3
"""البوابة: آخر فحص قبل ما ينزل الجدول للناس (طلب إبراهيم 1 يناير 2027: «آلية واضحة وقوية … المعلومات صحيحة بدون اخطاء»).
deploy/run.py يمرر كل ملف يوم على check() قبل النسخ إلى data/. المعلومة المشكوك فيها تنحجز بروحها، وباقي الجدول ينزل عادي:
- صفحة ناقصة فجأة أو مكسورة ← تبقى آخر نسخة سليمة.
- قناة محلية على دوري دولة ثانية (ثمانية على الدوري الليبي) ← تنشال لين تتأكد في confirmed.json، أو ينضاف الحق في data/rights.json.
- نفس القناة أو نفس المعلق لمباراتين في نفس الوقت ← القناة تبقى باسم الشبكة بلا رقم، والمعلق ينشال من الثنتين.
- نفس المباراة مرتين ← تبقى اللي أكدتها مصادر أكثر.
- «انتهت» قبل ما يمديها تخلص ← ترجع لحالتها.
ما نخمّن هني ولا نضيف معلومة: نحجز بس. كل اللي انحجز ينكتب في status.json ← held، ومهمة الفحص تدور الصح له.
المؤكد (confirmed.json) وجداول القنوات الرسمية (g، ofc) ما ينلمس."""
import copy, json, pathlib, re
DATA = pathlib.Path(__file__).resolve().parent / "data"
def load(n, d):
    try: return json.load(open(DATA / n))
    except (OSError, ValueError): return d
HOME = {"t": "SAUDI ARABIA", "kw": "KUWAIT", "lby": "LIBYA", "ma": "MOROCCO", "dz": "ALGERIA", "jo": "JORDAN", "om": "OMAN", "k": "QATAR", "ad": "UNITED ARAB EMIRATES", "dx": "UNITED ARAB EMIRATES", "shj": "UNITED ARAB EMIRATES", "on": "EGYPT", "onp": "EGYPT", "onm": "EGYPT"}   # قناة محلية ← دولتها. beIN وشاهد وMBC للكل
ARAB = set(HOME.values()) | {"LIBYA", "TUNISIA", "IRAQ", "SYRIA", "LEBANON", "BAHRAIN", "SUDAN", "YEMEN", "PALESTINE", "MAURITANIA", "SOMALIA", "DJIBOUTI"}
GENERIC = {"b": "bn", "x": "bn", "ad": "ad", "dx": "dx", "k": "k", "t": "t0"}   # رقم مشكوك فيه ← اسم الشبكة
MATCH = 105   # أقصر وقت تاخذه مباراة كاملة مع الاستراحة
def net(c): return "b" if re.fullmatch(r"[bx]\d|bn", c) else re.sub(r"\d+$", "", c)
def who(n): return re.sub(r"[\sً-ْـ]", "", n or "").translate(str.maketrans("أإآةى", "اااهي"))
def country(lid, comps):
    """دولة البطولة المحلية، أو "" للدولية"""
    k = lid[3:] if lid.startswith("fs:") else next((k for k, c in comps.items() if k[0] != "_" and c[4] == lid), "")
    return k.split(":")[0]

def broken(d, prev, now):
    """سبب رفض الملف كله، أو "" لو سليم"""
    try:
        for m in d["matches"]:
            d["teams"][m["home"]]["ar"], d["teams"][m["away"]]["ar"], d["leagues"][m["league"]]["ar"]
            if any(c not in d["channels"] for c in m["channels"] if c != "na"): return "فيه قناة مب معرّفة"
            if not isinstance(m["mins"], int): return "فيه وقت مكسور"
    except (KeyError, TypeError) as e: return f"الملف مكسور ({e!r})"
    if prev and prev["date"] == d["date"]:
        a = [m for m in prev["matches"] if m["status"] == "NS" and m["mins"] > now]; n = len(d["matches"])
        if len(a) >= 4 and n < .6 * len(prev["matches"]): return f"المباريات نزلت فجأة من {len(prev['matches'])} إلى {n}"
    return ""

def check(d, prev, now, conf=None, rights=None, comps=None, late=False):
    """d: الملف اليديد، prev: اللي عند الناس الحين، now: الدقايق من بداية يوم الملف. ترجع (الملف اللي ينزل، [اللي انحجز]).
    late: النقص مستمر من ساعة ونص، يعني مقصود مب عطل لحظي: ننزله وننبه (18 ديسمبر: قانون العرض نزّل المباريات من 46 إلى 20). صفر مباريات ما ينزل أبداً"""
    conf = load("confirmed.json", {}) if conf is None else conf; rights = load("rights.json", {}) if rights is None else rights; comps = load("fs_comps.json", {}) if comps is None else comps
    bad = broken(d, prev, now); drops = bad.startswith("المباريات نزلت") and len(d["matches"]) > 0
    if bad and not (drops and late): return (prev if prev and prev["date"] == d["date"] else d), [{"rule": "file", "id": d.get("date", ""), "text": f"{bad}، فبقينا على آخر نسخة سليمة" if prev and prev["date"] == d["date"] else bad}]
    d = copy.deepcopy(d); d["matches"] = [{k: v for k, v in m.items() if k != "cs"} for m in d["matches"]]; T, L = d["teams"], d["leagues"]; held = [{"rule": "file", "id": d["date"], "text": bad}] if bad else []
    nm = lambda m: f"{T[m['home']]['ar']} × {T[m['away']]['ar']}"; cn = lambda c: d["channels"][c][0]
    def hold(rule, m, text): held.append({"rule": rule, "id": m["id"], "text": f"{nm(m)}: {text}"})
    sure = lambda m, c: c in (conf.get(m["id"], {}).get("channels") or {}) or c in (m.get("g") or []) or c in (m.get("ofc") or [])
    def drop(m, c, to=None):
        com = m.get("com") or {}; k = com.pop(c, None)
        m["channels"] = list(dict.fromkeys(x for x in (to if x == c else x for x in m["channels"]) if x))
        if to and k: com.setdefault(to, k)
        if not [x for x in m["channels"] if x not in ("na", "tod")]: m["channels"] = ["na"]; m.pop("yc", None); m.pop("cm", None)
        if com: m["com"] = com
        else: m.pop("com", None)
    # نفس المباراة مرتين
    seen = {}
    for m in sorted(d["matches"], key=lambda m: -m.get("cf", 0)):
        k = (m["league"], who(T[m["home"]]["ar"]), who(T[m["away"]]["ar"]))
        if k in seen: d["matches"].remove(m); hold("twice", m, f"طلعت مرتين ({m['mins'] // 60 % 24}:{m['mins'] % 60:02d})، وبقت اللي أكدتها مصادر أكثر ({seen[k]['mins'] // 60 % 24}:{seen[k]['mins'] % 60:02d})")
        else: seen[k] = m
    M = d["matches"]; old = {m["id"]: m for m in (prev or {}).get("matches", [])} if prev and prev["date"] == d["date"] else {}
    for m in M:
        # «انتهت» قبل وقتها
        if m["status"] == "FT" and now < m["mins"] + 95:
            hold("early", m, f"المصدر كاتب «انتهت» و{'ما بدت' if now < m['mins'] else f'ما مر عليها إلا {int(now - m['mins'])} دقيقة'}")
            if now < m["mins"]: m["status"], m["score"] = "NS", None
            else: m["status"] = "LIVE"
            m.pop("pens", None)
        # قناة محلية على دوري دولة ثانية
        cc = country(m["league"], comps)
        for c in [c for c in m["channels"] if cc in ARAB and HOME.get(net(c), cc) != cc]:
            if net(c) in rights.get(L[m["league"]]["ar"], []) or sure(m, c): continue
            drop(m, c); hold("rights", m, f"{cn(c)} ما نعرف لها حق في {L[m['league']]['ar']}")
    for i, a in enumerate(M):
        for b in M[i + 1:]:
            if abs(a["mins"] - b["mins"]) >= MATCH or "PST" in (a["status"], b["status"]): continue
            # نفس القناة لمباراتين
            for c in [c for c in a["channels"] if c in b["channels"] and re.fullmatch(r"(?:b|x|ad|dx|k|t)[1-9]", c)]:
                lose = [m for m in (a, b) if not sure(m, c)]
                if len(lose) == 1 or not (sure(a, c) and sure(b, c)):
                    g = GENERIC[re.sub(r"\d", "", c)]
                    for m in lose: drop(m, c, g if g in d["channels"] else None); hold("busy", m, f"{cn(c)} مكتوبة لمباراتين في نفس الوقت")
            # نفس المعلق لمباراتين
            for w in {who(x) for x in (a.get("com") or {}).values()} & {who(x) for x in (b.get("com") or {}).values()}:
                for m in (a, b):
                    if w in {who(x) for x in (conf.get(m["id"], {}).get("channels") or {}).values()}: continue
                    n = next(x for x in m["com"].values() if who(x) == w); m["com"] = {c: x for c, x in m["com"].items() if who(x) != w}
                    if not m["com"]: del m["com"]
                    hold("voice", m, f"المعلق {n} مكتوب لمباراتين في نفس الوقت")
    for i, m in old.items():   # ما نرجعها بروحنا: ممكن تأجلت أو تبدل معرّفها
        if m["status"] == "NS" and m["mins"] > now and m.get("cf", 0) >= 2 and not any(m["league"].startswith("fs:" + x) for x in comps.get("_hidden", [])):
            t = [prev["teams"][m[s]]["ar"] for s in ("home", "away")]
            if not any({T[x["home"]]["ar"], T[x["away"]]["ar"]} & set(t) for x in M): held.append({"rule": "gone", "id": i, "text": f"{t[0]} × {t[1]}: كانت معروضة ومؤكدة واختفت"})
    return d, held

def trust(d, now, conf=None):
    """كم مباراة باجية قناتها مؤكدة (جدول القناة نفسها أو مصدرين)، وأيهم على مصدر واحد: مهمة الفحص تأكدها قبل البداية"""
    conf = load("confirmed.json", {}) if conf is None else conf; n, one = 0, []
    for m in d["matches"]:
        C = [c for c in m["channels"] if c not in ("na", "tod")]
        if m["status"] != "NS" or m["mins"] < now or not C: continue
        bad = [c for c in C if not (c in (conf.get(m["id"], {}).get("channels") or {}) or c in (m.get("g") or []) or c in (m.get("ofc") or []) or (m.get("cs") or {}).get(c, 0) >= 2)]
        if bad: one.append(f"{m['id']} | {d['date']} {m['mins'] // 60 % 24:02d}:{m['mins'] % 60:02d} {d['teams'][m['home']]['ar']} × {d['teams'][m['away']]['ar']} | " + "، ".join(d["channels"][c][0] for c in bad))
        else: n += 1
    return n, one

def silent(log, day):
    """مصدر ساكت: اليوم ما قرينا منه شي وهو في العادة يعطينا. log: {المصدر: {اليوم: أكثر شي قريناه}}. المصدر اللي دايماً فاضي ما ينبّه"""
    out = []
    for s, x in log.items():
        p = sorted(v for k, v in x.items() if k < day)
        if x.get(day) == 0 and len(p) >= 3 and p[len(p) // 2] >= 3: out.append(f"المصدر «{s}» ما قرينا منه شي اليوم، وفي العادة يعطينا {p[len(p) // 2]}. يمكن شكله تغيّر")
    return out
