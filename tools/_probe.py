"""مؤقت"""
import datetime as dt, sources as S, json, audit
C = json.load(open(S.DATA / "fs_comps.json")); S.SRC.mkdir(parents=True, exist_ok=True); t = dt.datetime.now(S.PRG).date()
days = [(t + dt.timedelta(n)).isoformat() for n in range(5, 8)]
for d in days:
    r = [m for m in S.fs_day(d, C) if m["fs_comp"].startswith("MEXICO")]
    for m in r: print("ROW", m["fs_comp"], "|", m["home"]["en"], "-", m["away"]["en"], m["dt"])
    if r: print("FACES", d, audit.faces(d, r))
