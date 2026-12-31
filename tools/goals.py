#!/usr/bin/env python3
"""الهدافون في بيانات اليوم وأمس، من سيرفر الأهداف (server/): python3 goals.py <اليوم> <مجلد البيانات المنشورة>
العنوان في data/push.json، وفاضي = مغلق. m["gl"] = [[الطرف، الاسم، الدقيقة، النوع]]، وما ينكتب إلا لو عدد الأهداف يطابق نتيجتنا، أو أقل والمباراة شغالة. لو السيرفر ما رد نبقي المنشور."""
import json, pathlib, sys, urllib.request, datetime as dt
DATA = pathlib.Path(__file__).resolve().parent / "data"
def fit(g, sc): return bool(g and sc) and [sum(x[0] == i for x in g) for i in (0, 1)] == list(sc)
def part(g, sc): return bool(g and sc) and all(sum(x[0] == i for x in g) <= sc[i] for i in (0, 1))
def put(d, new, old):
    """يرجع هل تغير شي"""
    ch = False
    for m in d["matches"]:
        gs = [new.get(m["id"], {}).get("g"), old.get(m["id"])]
        g = next((g for g in gs if fit(g, m.get("score"))), None)
        # النتيجة سبقت الهدافين والمباراة شغالة: نبقي اللي نعرفه لين يوصل الناقص
        if not g and m.get("status") == "LIVE": g = max((g for g in gs if part(g, m.get("score"))), key=len, default=None)
        if g != m.get("gl"):
            ch = True
            if g: m["gl"] = g
            else: m.pop("gl")
    return ch
def main(day, out):
    url = json.load(open(out / "push.json")).get("url") if (out / "push.json").exists() else ""
    if not url: return
    try:
        with urllib.request.urlopen(url + "/goals", timeout=15) as r: new = json.load(r)
    except Exception as e: print("goals:", e); new = {}
    y = str(dt.date.fromisoformat(day) - dt.timedelta(1))
    for f in ("today.json", f"day_{day}.json", f"day_{y}.json"):
        p = DATA / f; q = out / ("today.json" if f == f"day_{day}.json" else f)
        if not p.exists(): continue
        old = {m["id"]: m.get("gl") for m in json.load(open(q))["matches"]} if q.exists() else {}
        d = json.load(open(p))
        if put(d, new, old): json.dump(d, open(p, "w"), ensure_ascii=False)
if __name__ == "__main__": main(sys.argv[1], pathlib.Path(sys.argv[2]))
