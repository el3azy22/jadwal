# يطبع وين طاحت الإضافة من تقرير النظام (.ips): سطر لكل خطوة
import glob, json, os
for f in sorted(glob.glob(os.path.expanduser('~/Library/Logs/DiagnosticReports/Notify*.ips')))[-2:]:
    d = json.loads(open(f).read().split('\n', 1)[1])
    im = d.get('usedImages', [])
    print('CRASH', os.path.basename(f), json.dumps({k: d.get(k) for k in ('exception', 'termination', 'asi', 'osVersion', 'uptime')}, ensure_ascii=False)[:1500])
    k = d.get('faultingThread', 0)
    t = d['threads'][k]
    print('CRASH thread', k, t.get('queue'), t.get('name'))
    for x in t.get('frames', [])[:45]:
        n = im[x['imageIndex']].get('name') if x.get('imageIndex', -1) < len(im) else '?'
        print('CRASH  ', n, x.get('symbol', hex(x.get('imageOffset', 0))), x.get('sourceFile', ''), x.get('sourceLine', ''))
    for x in d.get('lastExceptionBacktrace', [])[:25]:
        print('CRASH e', im[x['imageIndex']].get('name'), x.get('symbol'))
