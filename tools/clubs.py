#!/usr/bin/env python3
"""يبني data/clubs.json: كل أندية الدوريات الكبيرة مصنّفة حسب الدوري، لشاشة «فرقي».
كل نادي: n (الاسم العربي)، g (ملف الشعار في c/)، k (مفاتيح المطابقة: المعرّف المعياري + الاسم العربي والإنجليزي بعد التطبيع).
يُشغَّل مرة (أو أسبوعياً)؛ build.py يضيف مفاتيح المطابقة نفسها لكل فريق في today.json."""
import json, pathlib
import sources as S
import build as B

ROOT = pathlib.Path(__file__).resolve().parent
DATA = ROOT / "data"; CREST = ROOT / "c"
SECTIONS = [("ksa.1", "دوري روشن السعودي", "rsl"), ("eng.1", "الدوري الإنجليزي الممتاز", "lgx23"), ("esp.1", "الدوري الإسباني", "lgx15"),
            ("ita.1", "الدوري الإيطالي", "lgx12"), ("ger.1", "الدوري الألماني", "lgx10"), ("fra.1", "الدوري الفرنسي", "lgx9"),
            ("por.1", "الدوري البرتغالي", ""), ("ned.1", "الدوري الهولندي", ""), ("tur.1", "الدوري التركي", ""),
            ("afc.champions", "أندية آسيا (أبطال آسيا للنخبة)", "")]

CC = {"ksa.1": "saudi arabia", "eng.1": "england", "esp.1": "spain", "ita.1": "italy", "ger.1": "germany", "fra.1": "france",
      "por.1": "portugal", "ned.1": "netherlands", "tur.1": "turkey", "afc.champions": ""}

def finalize(out):
    """المفتاح المجرّد (بدون بلد) يبقى فقط للنادي اللي اسمه ما يتكرر في القائمة كلها — عشان النصر السعودي ما يختلط بالإماراتي"""
    cnt = {}
    for s in out:
        for c in s["c"]: cnt[B.norm_ar(c["n"])] = cnt.get(B.norm_ar(c["n"]), 0) + 1
    for s in out:
        for c in s["c"]: c["k"] = B.team_keys(c["id"], c["n"], c.pop("en", ""), c.pop("cc"), cnt[B.norm_ar(c["n"])] == 1)
    return out

def main():
    import sys
    S.HQ = "--hq" in sys.argv
    cfg = json.load(open(DATA / "config.json")); teams = B.Teams(cfg)
    out, seen = [], set()
    # دورينا
    uae = []
    for yk_name, (ar, logo, color) in json.load(open(DATA / "yk_teams.json")).items():
        cid = "uae_" + logo[4:-4]
        en = next((k for k, v in teams.ar_nm.items() if v == ar), "")
        uae.append({"n": ar, "g": logo, "id": cid, "en": en, "cc": "united arab emirates"}); seen.add(B.norm_ar(ar))
    out.append({"t": "دوري أدنوك للمحترفين", "l": "adn", "c": sorted(uae, key=lambda x: x["n"])})
    for slug, title, lg in SECTIONS:
        d = json.loads(S.get(f"https://site.api.espn.com/apis/site/v2/sports/soccer/{slug}/teams", cache=S.SRC / f"teams_{slug}.json", ttl=7 * 86400))
        rows = []
        for w in d["sports"][0]["leagues"][0]["teams"]:
            t = w["team"]; en = t["displayName"]
            ar = teams.ar_nm.get(en) or teams.ar_nm.get(t.get("shortDisplayName") or "")
            if not ar: continue
            if slug == "afc.champions" and B.norm_ar(ar) in seen: continue
            key = "es:" + t["id"]; cid = teams.alias.get(key, key)
            logo = S.logo_file(key, (t.get("logos") or [{}])[0].get("href"), CREST)
            if not logo: continue
            rows.append({"n": ar, "g": logo, "id": cid, "en": en, "cc": CC[slug]}); seen.add(B.norm_ar(ar))
        out.append({"t": title, "l": lg, "c": sorted(rows, key=lambda x: x["n"])})
    # الدوري المصري: قائمة محفوظة (data/eg_clubs.json) تكبر بأي نادٍ جديد يمر في الأيام المحفوظة
    ef = DATA / "eg_clubs.json"; eg = json.load(open(ef)) if ef.exists() else {}
    for f in sorted(DATA.glob("day_*.json")):
        d = json.load(open(f))
        for m in d["matches"]:
            if m["league"] != "233": continue
            for cid in (m["home"], m["away"]):
                t = d["teams"][cid]
                if t.get("logo") and t["ar"] not in eg: eg[t["ar"]] = {"n": t["ar"], "g": t["logo"], "id": cid}
    json.dump(eg, open(ef, "w"), ensure_ascii=False, indent=0)
    if eg: out.insert(2, {"t": "الدوري المصري الممتاز", "l": "epl", "c": [{**x, "cc": "egypt"} for x in sorted(eg.values(), key=lambda x: x["n"])]})
    finalize(out)
    json.dump(out, open(DATA / "clubs.json", "w"), ensure_ascii=False)
    print({s["t"]: len(s["c"]) for s in out})

if __name__ == "__main__": main()
