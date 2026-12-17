#!/usr/bin/env python3
"""يجهّز مستودع الصفحة المستقل: python3 deploy/setup.py <مجلد المستودع>
قبله: نزّل كل ملفات a/ و c/ من الصفحة المنشورة (read_file بدفعات 32 ملف) داخل هذا المجلد بنفس المسارات."""
import sys, shutil, pathlib, json, os
K = pathlib.Path(__file__).resolve().parents[1]; D = pathlib.Path(sys.argv[1]).resolve(); T = D / "tools"
idx = json.load(open(K / "data/crests_index.json")); miss = [x for x in idx if not (K / "c" / x).exists()] + [x for x in ("base.webp", "marks.webp", "disc.webp", "hand.webp", "platform.svg", "og.jpg") if not (K / "a" / x).exists()]
if miss: sys.exit(f"ملفات ناقصة ({len(miss)}) نزّلها أول: {miss[:40]}")
T.mkdir(parents=True, exist_ok=True)
for x in K.iterdir():
    if x.name in ("a", "c", "kit", "kit.json", "index.html", "secure", "__pycache__"): continue
    if x.is_dir(): shutil.copytree(x, T / x.name, dirs_exist_ok=True, ignore=shutil.ignore_patterns("src", "__pycache__", "status_*", "run_state.json", "det_*"))
    else: shutil.copy2(x, T / x.name)
for d in ("a", "c"): shutil.copytree(K / d, D / d, dirs_exist_ok=True)
shutil.copy2(K / "index.html", D / "index.html"); (T / "index.html").write_text((K / "index.html").read_text())
if not (T / "c").is_symlink(): os.symlink("../c", T / "c")
(D / ".nojekyll").write_text(""); (D / ".gitignore").write_text("tools/data/src/\ntools/secure/\n__pycache__/\n")
w = D / ".github/workflows"; w.mkdir(parents=True, exist_ok=True); shutil.copy2(K / "deploy/jadwal.yml", w / "jadwal.yml")
(D / "README.md").write_text("# جدول المباريات\nel3azy.com/jadwal — الشرح والقواعد في tools/RUNBOOK.md\n")
print("جاهز:", D, "ملفات:", sum(1 for p in D.rglob("*") if p.is_file()))
