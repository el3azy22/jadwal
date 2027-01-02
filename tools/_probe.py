"""مؤقت: يطبع عناوين البطولات اللي ما تطابق مفاتيحنا من الدول اللي نعرضها"""
import datetime as dt, html, json, re, sources as S
C = json.load(open(S.DATA / "fs_comps.json")); pres = {k.split(":")[0] for k in C if k[0] != "_"}; seen = {}
S.SRC.mkdir(parents=True, exist_ok=True)
for n in range(0, 8):
    d = (dt.datetime.now(S.PRG).date() + dt.timedelta(n)).isoformat(); r = S.fs_day(d, C); s = (S.SRC / f"fs_{d}.html").read_text()
    for h, seg in zip(re.findall(r"<h4>([^<]+)", s), re.split(r"<h4>[^<]+", s)[1:]):
        h = html.unescape(h).strip()
        if h.startswith("PORTUGAL"): print("PT", d, repr(h), h in C, re.sub(r"<[^>]+>", " ", seg)[:300])
        if h.split(":")[0] in pres and S.fs_comp(h, C) not in C and not S.FS_EXCLUDE.search(h): seen.setdefault(h, []).append(d)
    print(d, len(r))
for h, v in sorted(seen.items()): print("UNMATCHED", h, v)
