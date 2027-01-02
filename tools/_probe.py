"""مؤقت"""
import sources as S, json, audit
C = json.load(open(S.DATA / "fs_comps.json")); S.SRC.mkdir(parents=True, exist_ok=True)
rows = [m for d in ("2027-01-05", "2027-01-06") for m in S.fs_day(d, C) if "Liga" in m["fs_comp"] and "PORTUGAL" in m["fs_comp"]]
for m in rows: print("ROW", m["fs_comp"], m["home"]["en"], m["away"]["en"], m["dt"])
for d in ("2027-01-05", "2027-01-06"): print("FACES", d, audit.faces(d, rows))
print("AHEAD", [x for x in audit.ahead("2027-01-02") if "البرتغالية" in x or "تعطّل" in x])
