"""أسماء اللاعبين بالعربي. الترتيب: data/ar_players.json (المعتمد يدوياً + المحفوظ) ← أسماء يلا كورة لنفس الفريق في نفس المباراة
← قاموس FotMob العربي (ملف عام، مطابقة محلية بالنطق) ← كتابة صوتية. الاسم ما يظهر بالإنجليزي أبداً.
data/ar_players.json: {"English name": ["الاسم", المصدر]} — m يدوي، y يلا كورة، f فوت موب، t كتابة صوتية (تحتاج مراجعة)."""
import json, re, math, unicodedata, difflib, collections, pathlib
import sources as S
R = pathlib.Path(__file__).resolve().parent
P = R / "data/ar_players.json"
MEM = json.load(open(P)) if P.exists() else {}

# ---------- النطق ----------
def ascii_(s):
    s = s.translate(str.maketrans({"ø": "o", "Ø": "O", "ł": "l", "Ł": "L", "đ": "d", "Đ": "D", "ı": "i", "ß": "ss", "æ": "e", "ð": "d", "þ": "th", "ñ": "ny", "ç": "s", "š": "sh", "Š": "Sh", "ž": "j", "č": "ch", "Č": "Ch", "ć": "ch", "ş": "sh", "ğ": ""}))
    s = unicodedata.normalize("NFKD", s); return "".join(c for c in s if not unicodedata.combining(c)).lower()
def en_tokens(s):
    s = re.sub(r"[’'`.]", "", ascii_(s)); s = re.sub(r"[-_]", " ", s); t = s.split(); o = []; i = 0
    while i < len(t):
        if t[i] in ("al", "el", "abdul", "abdel", "abd") and i + 1 < len(t):
            if t[i].startswith("abd"):
                j = i + 1
                if t[j] in ("al", "el", "ul") and j + 1 < len(t): j += 1
                o.append("abdul" + re.sub(r"^(al|el)", "", t[j]) if len(t[j]) > 4 else "abdul" + t[j]); i = j + 1; continue
            o.append("al" + t[i + 1]); i += 2; continue
        o.append(t[i]); i += 1
    return o
def ar_tokens(s):
    s = re.sub(r"[ً-ْـ]", "", s); t = re.sub(r"[-.'’]", " ", s).split(); o = []; i = 0
    while i < len(t):
        if t[i] == "عبد" and i + 1 < len(t): o.append("عبد " + t[i + 1]); i += 2; continue
        if t[i] == "آل" and i + 1 < len(t): o.append("آل " + t[i + 1]); i += 2; continue
        o.append(t[i]); i += 1
    return o
AR = dict(zip("اأإآبتثجحخدذرزسشصضطظعغفقكلمنهةوىيءئؤچپڤگ", ["a", "a", "i", "a", "b", "t", "t", "j", "h", "x", "d", "d", "r", "z", "s", "S", "s", "d", "t", "z", "", "g", "f", "k", "k", "l", "m", "n", "h", "a", "u", "a", "i", "", "i", "u", "S", "b", "f", "g"]))
def ar_ph(t): return re.sub(r"(.)\1", r"\1", "".join(AR.get(c, "") for c in t.replace("تش", "ش")))
EN_R = [("sch", "S"), ("tch", "S"), ("sh", "S"), ("ch", "S"), ("ph", "f"), ("th", "t"), ("kh", "x"), ("gh", "g"), ("dj", "j"), ("ck", "k"), ("qu", "k"), ("ou", "u"), ("oo", "u"), ("ee", "i"), ("ea", "i"), ("ae", "a"), ("x", "ks"), ("q", "k"), ("p", "b"), ("v", "f"), ("w", "u"), ("y", "i"), ("o", "u"), ("e", "i")]
def en_ph(t):
    t = re.sub(r"c(?=[eiy])", "s", t); t = re.sub(r"(?<![s])c(?!h)", "k", t)
    for a, b in EN_R: t = t.replace(a, b)
    return re.sub(r"(.)\1", r"\1", t)
def variants(t):
    v = {t}
    if "j" in t: v |= {t.replace("j", "kh"), t.replace("j", "y"), t.replace("j", "z")}
    if "ll" in t: v.add(t.replace("ll", "y"))
    if "g" in t: v.add(re.sub(r"g(?=[ei])", "kh", t))
    if "ch" in t: v.add(t.replace("ch", "k"))
    if "w" in t: v.add(t.replace("w", "v"))
    if "z" in t: v.add(t.replace("z", "s"))
    if "gn" in t: v.add(t.replace("gn", "ny"))
    if re.search(r"(t|s|x|d|z|ts)$", t) and len(t) > 4: v.add(re.sub(r"(ts|[tsxdz])$", "", t))
    if t.startswith("h"): v.add(t[1:])
    return v
CL = {"b": "B", "f": "F", "t": "T", "d": "T", "s": "S", "S": "S", "z": "S", "j": "K", "g": "K", "k": "K", "x": "K", "l": "L", "m": "M", "n": "N", "r": "R"}
def skel(p): return re.sub(r"(.)\1", r"\1", "".join(CL.get(c, "") for c in p))
def sim(ep, ap):
    c = lambda x: re.sub("[aiuh]", "", x)
    return .5 * difflib.SequenceMatcher(None, ep, ap).ratio() + .5 * difflib.SequenceMatcher(None, c(ep), c(ap)).ratio() - (.12 if ep[:1] != ap[:1] and not (ep[:1] in "aiuh" and ap[:1] in "aiuh") else 0)
def tok_sim(et, at):
    ap = ar_ph(at); return max(sim(en_ph(v), ap) - (0 if v == et else .03) for v in variants(et))

COMMON = dict(x.split(' ', 1) for x in '''xabi تشابي|ximo تشيمو|jaume جاومي|james جيمس|jake جيك|giovanni جيوفاني|giacomo جاكومو|giorgio جيورجيو|giorgi جيورجي|gianluca جيانلوكا|luke لوك|joe جو|tyler تايلر|dwight دوايت|scott سكوت|tommaso توماسو|francesco فرانشيسكو|claudio كلاوديو|jordi جوردي|marcos ماركوس|marco ماركو|matteo ماتيو|mateo ماتيو|lorenzo لورينزو|umar عمر|george جورج|peter بيتر|andrea أندريا|jonathan جوناثان|felix فيليكس|jack جاك|harry هاري|kevin كيفن|ryan رايان|abubakar أبوبكر|guillem غييم|gerard جيرارد|abdullah عبدالله|abdallah عبدالله|abdulaziz عبدالعزيز|abdulrahman عبدالرحمن|abdulrhman عبدالرحمن|abderrahman عبدالرحمن|abdulmalik عبدالملك|abdulkarim عبدالكريم|abdulkareem عبدالكريم|abdulelah عبدالإله|abdulraouf عبدالرؤوف|abdulrazaq عبدالرزاق|abdulhamid عبدالحميد|abdulsalam عبدالسلام|abdulqader عبدالقادر|abdulmajeed عبدالمجيد|abdulmonam عبدالمنعم|abdulwahed عبدالواحد|alabdulmonam العبدالمنعم|alabdulwahed العبدالواحد|mohammed محمد|mohamed محمد|mohammad محمد|muhammad محمد|mohamad محمد|ahmed أحمد|ahmad أحمد|mahmoud محمود|mostafa مصطفى|mustafa مصطفى|moustafa مصطفى|ali علي|omar عمر|omer عمر|osama أسامة|hassan حسن|hussein حسين|hussain حسين|alhassan الحسن|alhussain الحسين|khalid خالد|khaled خالد|khalifa خليفة|sultan سلطان|salem سالم|saleh صالح|said سعيد|saeed سعيد|saad سعد|saud سعود|sami سامي|samir سمير|fahad فهد|fahd فهد|faisal فيصل|nasser ناصر|nawaf نواف|nader نادر|majed ماجد|hamad حمد|hamed حامد|hamdan حمدان|hameed حميد|hamza حمزة|ibrahim إبراهيم|ismail إسماعيل|islam إسلام|yousef يوسف|youssef يوسف|yusuf يوسف|yassin ياسين|yassine ياسين|yacine ياسين|yazan يزن|rakan راكان|rayan ريان|ramzi رمزي|mansour منصور|mansor منصور|marwan مروان|mourad مراد|murad مراد|mehdi مهدي|mahdi مهدي|hossam حسام|hussam حسام|haroune هارون|bilal بلال|badr بدر|bader بدر|turki تركي|talal طلال|tariq طارق|ziyad زياد|zakaria زكريا|anwar أنور|amir أمير|ayman أيمن|aiman أيمن|achraf أشرف|ashraf أشرف|munir منير|habib حبيب|danyal دانيال|malek مالك|abbas عباس|fawaz فواز|muntathir منتظر|alkhaibari الخيبري|khaibari خيبري|aldossari الدوسري|aldosari الدوسري|alshehri الشهري|alshahrani الشهراني|alghamdi الغامدي|alqahtani القحطاني|alharbi الحربي|aljarbi الجربي|alanazi العنزي|alenezi العنزي|alhammadi الحمادي|alhammami الحمامي|alhawsawi الهوساوي|hawsawi هوساوي|alnajei النجعي|alalawi العلوي|ala علاء|alaa علاء|abu أبو|bin بن|ibn بن|abdul عبد|mumin مؤمن|abdulmumin عبدالمؤمن|jose خوسيه|juan خوان|javier خافيير|javi خافي|xavi تشافي|xavier كزافييه|jorge خورخي|jaime خايمي|joaquin خواكين|julian خوليان|julio خوليو|jesus خيسوس|alejandro أليخاندرو|alexandro أليكساندرو|alex أليكس|oscar أوسكار|angel أنخيل|agustin أغوستين|ivan إيفان|pablo بابلو|pol بول|paul بول|pepe بيبي|raul راؤول|hector هيكتور|diego دييغو|miguel ميغيل|rodriguez رودريغيز|hernandez هيرنانديز|fernandez فيرنانديز|martinez مارتينيز|gonzalez غونزاليز|gomez غوميز|perez بيريز|sanchez سانشيز|lopez لوبيز|garcia غارسيا|jimenez خيمينيز|gutierrez غوتيريز|ramirez راميريز|alvarez ألفاريز|suarez سواريز|diaz دياز|munoz مونيوز|nunez نونييز|moreno مورينو|marin مارين|martin مارتين|torres توريس|ruiz رويز|leon ليون|castillo كاستيو|silva سيلفا|santos سانتوس|santiago سانتياغو|costa كوستا|pereira بيريرا|joao جواو|neves نيفيز|goncalo غونسالو|guedes غيديس|fabio فابيو|fabian فابيان|antonio أنطونيو|alberto ألبيرتو|carlos كارلوس|carles كارليس|daniel دانييل|david ديفيد|denis دينيس|francisco فرانسيسكو|federico فيديريكو|roberto روبيرتو|ricardo ريكاردو|roger روجر|mario ماريو|mariano ماريانو|marc مارك|marcelo مارسيلو|sergio سيرخيو|sergi سيرجي|hugo هوغو|unai أوناي|jon جون|john جون|josh جوش|iker إيكر|mikel ميكيل|lucas لوكاس|luka لوكا|lukas لوكاس|luis لويس|lluis لويس|thomas توماس|arthur آرثر|aitor أيتور|nicolas نيكولاس|adrian أدريان|adam آدم|ousmane عثمان|mamadou مامادو|pierre بيير|jean جان|michael مايكل|mohannad مهند|muhannad مهند|de دي|da دا|van فان|von فون|la لا|el ال|junior جونيور|jr جونيور|williams ويليامز|willian ويليان|quentin كوينتين|vladyslav فلاديسلاف|oleksandr أولكسندر|gabriel غابرييل|takefusa تاكيفوسا'''.split('|'))

# ---------- قاموس FotMob (مطابقة محلية) ----------
class Dict:
    def __init__(s):
        s.full = collections.defaultdict(list); s.tok = collections.defaultdict(collections.Counter)
        try: d = json.loads(S.get("https://www.fotmob.com/api/translationmapping?locale=ar", cache=S.SRC / "fm_ar.json", ttl=7 * 86400))
        except Exception as e: print("قاموس الأسماء تعذّر:", e); return
        for v in (d.get("Participants") or {}).values():
            if not re.search("[ء-ي]", v) or re.search(r"[^؀-ۿ\s'’.\-]", v): continue
            ts = ar_tokens(v); sk = [skel(ar_ph(t)) for t in ts]
            for t, k in zip(ts, sk): s.tok[k][t] += 1
            s.full[tuple(sk)].append((v, ts))
    def find(s, name):
        ets = en_tokens(name)
        if not ets: return None, 0
        ks = [{skel(en_ph(v)) for v in variants(t)} for t in ets]
        if all(e in COMMON for e in ets): return " ".join(COMMON[e] for e in ets), 1
        # الاسم كامل موجود في القاموس
        import itertools
        best = (0, None)
        for combo in itertools.islice(itertools.product(*ks), 400):
            for v, ts in s.full.get(combo, []):
                if any(e in COMMON and difflib.SequenceMatcher(None, ar_ph(COMMON[e]), ar_ph(a)).ratio() < .85 for e, a in zip(ets, ts)): continue
                sc = [tok_sim(e, a) for e, a in zip(ets, ts)]; q = sum(sc) / len(sc)
                if min(sc) >= .8 and q > best[0]: best = (q, v)
        if best[0] >= (.9 if len(ets) > 1 else .92) and not (len(ets) == 1 and ets[0] in COMMON): return best[1], best[0]
        # تركيب من كلمات القاموس (أكثر إملاء شائع لنفس النطق)
        out = []; worst = 1
        for e, k in zip(ets, ks):
            if e in COMMON: out.append(COMMON[e]); continue
            c = [(tok_sim(e, a) + .03 * math.log(1 + n), tok_sim(e, a), a) for kk in k for a, n in s.tok.get(kk, {}).items()]
            c = max(c, default=(0, 0, None))
            if c[1] < .87: out.append(spell(e)); worst = min(worst, .5)
            else: out.append(c[2]); worst = min(worst, c[1])
        return " ".join(out), worst
_D = None
def dic():
    global _D
    if _D is None: _D = Dict()
    return _D

# ---------- كتابة صوتية ----------
SP = [("sch", "ش"), ("tch", "تش"), ("sh", "ش"), ("ch", "تش"), ("kh", "خ"), ("gh", "غ"), ("th", "ث"), ("ph", "ف"), ("ck", "ك"), ("qu", "ك"), ("ou", "و"), ("oo", "و"), ("ee", "ي"), ("ai", "اي"), ("ei", "اي"), ("x", "كس")]
SL = dict(zip("abcdefghijklmnopqrstuvwyz", ["ا", "ب", "ك", "د", "ي", "ف", "غ", "ه", "ي", "ج", "ك", "ل", "م", "ن", "و", "ب", "ك", "ر", "س", "ت", "و", "ف", "و", "ي", "ز"]))
def spell(t):
    t = ascii_(t); pre = ""
    if t.startswith("al") and len(t) > 5: pre, t = "ال", t[2:]
    t = re.sub(r"(.)\1", r"\1", t); t = re.sub(r"c(?=[eiy])", "s", t); t = re.sub(r"(?<=[a-z])e(?=[a-z])", "", t) if len(t) > 4 else t
    t = re.sub(r"e$", "", t) if len(t) > 3 else t
    for a, b in SP: t = t.replace(a, b)
    o = "".join(SL.get(c, c) for c in t)
    return pre + re.sub(r"^ا?(?=[وي])", "إ" if o[:1] == "ي" and t[:1] in "ei" else "أ" if t[:1] in "ou" else "", o)

# تصحيح إملاء شائع في يلا كورة
FIX = {'على': 'علي', 'انس': 'أنس', 'أدم': 'آدم', 'ادم': 'آدم', 'ارنولد': 'أرنولد', 'احمد': 'أحمد', 'ابراهيم': 'إبراهيم', 'اسلام': 'إسلام', 'ايمن': 'أيمن', 'اشرف': 'أشرف', 'اسامة': 'أسامة', 'مصطفي': 'مصطفى', 'ايبا': 'إيبا'}
# ---------- يلا كورة ----------
def yk_pool(h, squad):
    """أسماء كل فريق من صفحة المباراة: [صاحب الأرض, الضيف] قوائم (رقم القميص أو None، الاسم)"""
    pool = [[], []]
    for side in (0, 1):
        for blk in re.findall(r'<div class="team%s form.*?(?=<div class="team[AB] form|<div class="squadMedium|$)' % "AB"[side], squad, re.S)[:1]:
            for n, p in re.findall(r'class="number">\s*(\d+)\s*</p>\s*<p class="playerName">([^<]+)<', blk): pool[side].append((n if n != "0" else None, " ".join(FIX.get(w, w) for w in p.split())))
    return pool

def ar_name(en, jersey=None, pool=()):
    """الاسم العربي + المصدر. pool: أسماء الفريق من يلا كورة."""
    if en in MEM and MEM[en][1] != "t": return MEM[en][0]
    ets = en_tokens(en); best = (0, None)
    v, q = dic().find(en)
    if q >= .93 and len(ets) > 1: MEM[en] = [v, "f"]; return v
    for n, p in pool:
        ts = ar_tokens(p)
        sc = [max(tok_sim(e, a) for a in ts) for e in ets]; sc2 = [max(tok_sim(e, a) for e in ets) for a in ts]
        q = min(sum(sc) / len(sc), sum(sc2) / len(sc2)) if len(ets) == len(ts) else .9 * (sum(sc) / len(sc) + sum(sc2) / len(sc2)) / 2
        if n and jersey and n == str(jersey): q += .2
        if q > best[0]: best = (q, p)
    if best[0] >= .8: MEM[en] = [best[1], "y"]; return best[1]
    MEM[en] = [v, "f" if q >= .8 else "t"]
    return v

def keep(): json.dump(dict(sorted(MEM.items())), open(P, "w"), ensure_ascii=False, indent=0)
