#!/usr/bin/env python3
"""يحزم أدوات البناء والبيانات (بدون الشعارات والكاش) في kit/kit.json — يُنشر داخل الصفحة، والمهام المجدولة تستعيده:
   python3 -c "import json,os;k=json.load(open('kit.json'));[os.makedirs(os.path.dirname(p) or '.',exist_ok=True) or open(p,'w').write(c) for p,c in k.items()]"
"""
import json, pathlib, glob
R = pathlib.Path(__file__).resolve().parent
files = ["build.py", "sources.py", "details.py", "names.py", "clubs.py", "clubfx.py", "prune.py", "info.py", "live.py", "verify.py", "deploy/run.py", "deploy/setup.py", "deploy/jadwal.yml", "render/og.js", "publish_list.py", "pack.py", "RUNBOOK.md", "render/watch.py", "render/pack_img.py", "render/variants_preview.js", "index.html",
         "data/config.json", "data/ar_teams.json", "data/ar_names.json", "data/ar_players.json", "data/ar_venues.json", "data/yk_teams.json", "data/logo_map.json", "data/logo_fix.json", "data/logo_keep.json", "data/logo365.json", "data/comp_logo.json", "data/venue_fix.json", "data/alias.json",
         "data/fs_comps.json", "data/colors_auto.json", "data/espn_logo.json", "data/fs_kick.json", "data/crests_index.json",
         "data/clubs.json", "data/wiki_logo.json", "data/fl_logo.json", "data/wiki_titles.json", "data/logo_mem.json", "data/eg_clubs.json", "data/today.json"] + sorted(p[len(str(R)) + 1:] for p in glob.glob(str(R / "data/day_*.json")))[-3:]
# الشعارات المحلية تكون انتشرت قبل التحزيم، فنضيفها للفهرس
idx_f = R / "data/crests_index.json"
idx = set(json.load(open(idx_f))) if idx_f.exists() else set()
if (R / "c").exists(): idx |= {p.name for p in (R / "c").glob("*.png")}
json.dump(sorted(idx), open(idx_f, "w"))
kit = {f: (R / f).read_text() for f in files if (R / f).exists()}
(R / "kit").mkdir(exist_ok=True)
json.dump(kit, open(R / "kit/kit.json", "w"), ensure_ascii=False)
print("kit/kit.json", len(kit), "files", (R / "kit/kit.json").stat().st_size // 1024, "KB")
