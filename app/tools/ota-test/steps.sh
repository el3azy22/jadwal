#!/bin/bash
# يمر على حياة التعديل كاملة على آيفون تجريبي: يوصل، ثم تعديل خربان، ثم رجوع لنسخة المتجر
# steps.sh <id الجهاز> <مجلد التعديلات> <مجلد النتائج>
set -euo pipefail
id=$1 ups=$2 out=$3 app=ae.el3azy.jadwal here=$(cd "$(dirname "$0")" && pwd)
slow=1; [ "$(uname -m)" = arm64 ] || slow=2
mkdir -p "$out"; log=$out/log.jsonl; state=$out/state; : >"$log"; echo none >"$state"
python3 -I "$here/server.py" "$ups" "$state" "$log" & server=$!
trap 'kill $server 2>/dev/null || true' EXIT
open_app() { xcrun simctl terminate "$id" $app 2>/dev/null || true; sleep 2; xcrun simctl launch "$id" $app >/dev/null || true; sleep $(( ${1:-20} * slow )); }
shot() { xcrun simctl io "$id" screenshot "$out/$1.png" >/dev/null 2>&1; }
# وين شغّال الحين: embedded أو اسم التعديل، من آخر طلب وصل السيرفر
want() { python3 -I - "$log" "$1" "$2" <<'P'
import json, sys, uuid
r = [json.loads(x) for x in open(sys.argv[1])]
if not r: sys.exit(f'FAIL {sys.argv[3]}: the app never asked for updates')
last, name = r[-1], sys.argv[2]
exp = last['embedded'] if name == 'embedded' else str(uuid.uuid5(uuid.NAMESPACE_URL, name))
ok = last['current'] == exp
print('PASS' if ok else 'FAIL', sys.argv[3], '| runtime', last['runtime'], '| channel', last['channel'], '|', last['error'] or 'no error')
sys.exit(0 if ok else 1)
P
}
open_app 40; shot 1-store; want embedded 'first launch runs the store version'
echo good >"$state"; open_app; open_app; shot 2-good; want good 'second launch runs the update'
echo bad >"$state"; open_app; open_app; open_app; shot 3-after-bad; want good 'a crashing update falls back to the last good one'
# نقرا القايمة كاملة أول: grep -q يسكر الأنبوب بدري فيطلع فشل كاذب. والرقم أول السطر يعني إن التطبيق شغّال
apps=$(xcrun simctl spawn "$id" launchctl list)
grep -qE "^[0-9]+[[:space:]].*$app" <<<"$apps" && echo 'PASS the app is open after the crashing update' || { echo 'FAIL the app is closed'; grep "$app" <<<"$apps" || true; exit 1; }
echo rollback >"$state"; open_app; open_app; shot 4-undo; want embedded 'undo returns to the store version'
