#!/usr/bin/env python3
"""قائمة «اختر فرقك» في التطبيق: يبني data/teams.json (اعتمدها إبراهيم 24 ديسمبر 2026).
الأقسام: الخليج، العرب، العالم، المنتخبات. والباقي (الهولندي والتركي وأي فريق مر في الجدول) يطلع بالبحث بس.
المصادر: data/clubs.json + data/app_seed.json (دوريات عربية ومنتخبات) + الفرق اللي مرت في ملفات الأيام (تتراكم في data/app_seen.json).
كل فريق: i المعرّف، n الاسم، g الشعار، c اللون، k مفاتيح المطابقة مع k في ملف اليوم، f رمز علم المنتخب، p=1 لو مبارياته ممكن ما تطلع كلها.
python3 app_teams.py   (يشغّله deploy/run.py بعد كل بناء كامل)"""
import json, glob, re, collections
import build as B

D = B.DATA
SFX = {"Tun": "tunisia", "Alg": "algeria", "Mar": "morocco", "Egy": "egypt", "Jor": "jordan", "Irq": "iraq", "Qat": "qatar", "Kuw": "kuwait", "Bhr": "bahrain", "Oma": "oman", "Uae": "united arab emirates", "Ksa": "saudi arabia"}   # «Esperance Tunis (Tun)» في البطولات القارية

def fits(names):
    """توازن حجم الشعار داخل القرص (نفس حساب الصفحة، لكن جاهز للتطبيق): [التكبير، إزاحة س٪، إزاحة ص٪]"""
    from PIL import Image
    N = 64; f = B.load("app_fit.json", {}); src = B.DATA / "app_fit.json"
    for g in sorted(names):
        if g in f or not (B.CREST / g).exists(): continue
        try: im = Image.open(B.CREST / g).convert("RGBA")
        except OSError: continue
        r = min(N / im.width, N / im.height); w, h = max(1, round(im.width * r)), max(1, round(im.height * r))
        c = Image.new("L", (N, N)); c.paste(im.getchannel("A").resize((w, h)), ((N - w) // 2, (N - h) // 2)); a = c.tobytes()
        P = [(i % N, i // N) for i, v in enumerate(a) if v > 60]
        if not P: continue
        xs, ys = [x for x, _ in P], [y for _, y in P]; cx, cy = (min(xs) + max(xs) + 1) / 2, (min(ys) + max(ys) + 1) / 2
        R = max(((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2) ** .5 for x, y in P)
        k = min((.46 * N * N / len(P)) ** .5, .455 * N / R); f[g] = [round(k, 3), round((N / 2 - cx) / N * 100 * k, 1), round((N / 2 - cy) / N * 100 * k, 1)]
    json.dump(f, open(src, "w"), sort_keys=True, separators=(",", ":"))
    return {g: f[g] for g in sorted(names) if g in f}

def whites(names):
    """شعارات البطولات البيضاء ما تبان على المربع الأبيض، فالتطبيق يحطها على خلفية غامقة"""
    from PIL import Image
    out = []
    for g in sorted(names):
        p = B.CREST / (g + ".png")
        if not p.exists(): continue
        px = Image.open(p).convert("RGBA").resize((40, 40)).tobytes(); v = [px[i:i + 3] for i in range(0, len(px), 4) if px[i + 3] > 100]
        if v and sum(min(c) > 225 for c in v) / len(v) > .7 and len(v) < 1300: out.append(g)
    return out

def main():
    clubs = B.load("clubs.json", []); seed = B.load("app_seed.json", {}); seen = B.load("app_seen.json", {})
    yk = {v[1]: v[2] for v in B.load("yk_teams.json", {}).values()}; fix = B.load("logo_fix.json", {})
    # 1) الفرق اللي مرت في الجدول
    for p in sorted(glob.glob(str(D / "day_*.json"))) + [str(D / "today.json")]:
        try: d = json.load(open(p))
        except (OSError, ValueError): continue
        for m in d["matches"]:
            lg = d["leagues"][m["league"]]; home = B.country(m["league"])
            if m["league"] in seed["nt_leagues"]: continue
            for c in (m["home"], m["away"]):
                x = re.search(r"\((\w{3})\)$", c); cc = home or (SFX.get(x[1], "") if x else "")
                t = d["teams"][c]
                if [t["ar"], home] in seed["wrong"]: continue   # اسم عربي غلط في المصدر
                o = seen.setdefault(c + ("|" + cc if cc else ""), {"n": t["ar"], "g": "", "k": [], "l": "", "cc": "", "p": 1})
                o["n"] = t["ar"]; o["g"] = t.get("logo") or o["g"]; o["c"] = t.get("color") or o.get("c"); o["k"] = sorted(set(o["k"]) | set(t["k"]))
                if cc: o["cc"] = cc
                if home and not lg["cup"]: o["l"], o["in"] = lg["ar"], 1
                elif not o["l"]: o["l"] = lg["ar"]
                if lg.get("post", 1): o["p"] = 0 if (home and not lg["cup"]) else o["p"]
    json.dump(seen, open(D / "app_seen.json", "w"), ensure_ascii=False, sort_keys=True, indent=0)
    # الاسم@البلد ← كل المعرّفات اللي جا بها هالنادي (كل مصدر يسميه بطريقته)
    same = {(B.norm_ar(a), cc): B.norm_ar(b) for cc, m in seed["same"].items() for a, b in m.items()}
    byname = collections.defaultdict(list)
    for c, o in seen.items():
        if o["cc"]: x = B.norm_ar(o["n"]); byname[(same.get((x, o["cc"]), x), o["cc"])].append((c.split("|")[0], o))

    def crest(g): return g if g and (B.CREST / g).exists() else ""
    def team(ar, cc, cid="", g="", k=()):
        ss = byname.get((B.norm_ar(ar), cc), [])
        fx = crest(fix.get(B.norm_ar(ar) + "@" + cc, "")); g = fx or crest(fix.get(cid, "")) or next((o["g"] for _, o in reversed(ss) if crest(o["g"])), "") or crest(g) or crest(B.LOGO_MEM.get(B.norm_ar(ar) + "@" + cc, ""))
        k = set(k) | ({B.norm_ar(ar) + "@" + cc} if cc else set()) | ({cid} - {""})
        for c, o in ss: k |= {c} | {x for x in o["k"] if "@" in x or ":" in x or "(" in x}
        i = cid or f"{B.norm_ar(ar)}@{cc}"; own = "" if g else crest(seed["crests"].get(i, "")); g = g or own   # أندية ما مرت في الجدول بعد: شعارها من seed
        t = {"i": i, "n": ar, "g": g, "k": sorted(k)}
        o = ss[-1][1] if ss else None
        col = (B.crest_color(fx) if fx else None) or (o or {}).get("c") or yk.get(g) or (B.crest_color(g) if g else None)
        if col: t["c"] = col
        return t

    old = {s["t"]: s["c"] for s in clubs}
    def from_old(t, cc, skip=()): return [team(x["n"], cc, x["id"], x["g"], x["k"]) for x in old.get(t, []) if B.norm_ar(x["n"]) not in skip]
    out = []
    for sec in seed["sections"]:
        lists = []
        for l in sec["lists"]:
            if "old" in l: c = from_old(l["old"], l["cc"], {B.norm_ar(x) for x in l.get("skip", [])})
            elif l.get("nt"): c = [{"i": "nt:" + f, "n": n, "f": f, "k": sorted({B.norm_ar(a) for a in [n]} | {B.norm_en(e) for e in ens})} for f, n, *ens in l["nt"]]
            else:
                # قائمة الموسم من seed، وأي نادٍ جديد يمر في نفس الدوري ينضاف بروحه
                n = list(l["c"]); have = {B.norm_ar(x) for x in n}
                for o in seen.values():
                    x = B.norm_ar(o["n"]); x = same.get((x, o["cc"]), x)
                    if o["cc"] == l["cc"] and o["l"] == l["s"] and x not in have: n.append(o["n"]); have.add(x)
                c = [team(x, l["cc"]) for x in n]
            lists.append({"t": l["t"], "s": l["s"], "c": sorted(c, key=lambda x: B.norm_ar(x["n"])) if not l.get("nt") else c})
        out.append({"id": sec["id"], "t": sec["t"], "lists": lists})
    # 2) المفتاح المجرّد (بلا بلد) يبقى فقط للاسم اللي ما يتكرر، عشان النصر السعودي ما يختلط بغيره
    clubs_ = [t for s in out if s["id"] != "nt" for l in s["lists"] for t in l["c"]]
    cnt = collections.Counter(B.norm_ar(t["n"]) for t in clubs_)
    for o in byname:
        if not any(B.norm_ar(t["n"]) == o[0] and any(k.endswith("@" + o[1]) for k in t["k"]) for t in clubs_): cnt[o[0]] += 1
    cl_id = lambda t: t["i"] if "@" not in t["i"] else ""
    owner = collections.Counter(k for t in clubs_ for k in t["k"])
    for t in clubs_:
        x = B.norm_ar(t["n"]); t["k"] = [k for k in t["k"] if k == cl_id(t) or owner[k] == 1 and ("@" in k or ":" in k or "(" in k or cnt[x] == 1)]
        if cnt[x] == 1: t["k"] = sorted(set(t["k"]) | {x})
    keys = {k for t in clubs_ for k in t["k"]}
    # 3) الباقي بالبحث
    extra = []
    for t, cc in seed["search"].items():
        for x in from_old(t, cc): 
            if not set(x["k"]) & keys: extra.append({**x, "l": t, "p": 1}); keys |= set(x["k"])
    for c, o in sorted(seen.items(), key=lambda x: x[1]["n"]):
        c = c.split("|")[0]
        if {x for x in o["k"] if "@" in x or "(" in x} & keys or not o["cc"] and c in keys or B.norm_ar(o["n"]) in keys or (same.get((B.norm_ar(o["n"]), o["cc"])) or B.norm_ar(o["n"])) + "@" + o["cc"] in keys: continue
        k = [x for x in o["k"] if ("@" in x or ":" in x or "(" in x or x == c) and x not in keys]
        fx = crest(fix.get(B.norm_ar(o["n"]) + "@" + o["cc"], "")); g = fx or crest(o["g"]) or crest(seed["crests"].get(c, "")); col = (B.crest_color(fx) if fx else None) or o.get("c") or (B.crest_color(g) if g else None)
        extra.append({"i": c, "n": o["n"], "g": g, "k": k, "l": o["l"], **({"p": 1} if o["p"] else {}), **({"c": col} if col else {})}); keys |= set(k)
    lgs = set()
    logos = {t["g"] for t in clubs_ + extra} | {o["g"] for o in seen.values()}
    for p in glob.glob(str(D / "day_*.json")) + [str(D / "today.json")]:
        try: d = json.load(open(p)); logos |= {t.get("logo") for t in d["teams"].values()}; lgs |= {l.get("logo") for l in d["leagues"].values()}
        except (OSError, ValueError): pass
    res = {"fit": fits(logos - {"", None}), "dark": whites(lgs - {"", None}), "sections": out, "extra": extra, "nt": seed["nt_leagues"]}
    json.dump(res, open(D / "teams.json", "w"), ensure_ascii=False, separators=(",", ":"))
    for s in out: print(s["t"], [(l["t"], len(l["c"]), sum(not x.get("g") and not x.get("f") for x in l["c"])) for l in s["lists"]])
    print("بالبحث:", len(extra))

if __name__ == "__main__": main()
