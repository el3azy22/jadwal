// يوصل تعديل صغير للي عندهم التطبيق بدون نسخة في المتجر (Expo Update). ما يرسل إلا اللي مكتوب في ota/run.txt، بعد موافقة إبراهيم.
// السطر الأول الأمر، الثاني رقم النسخة اللي في المتجر، الثالث شو تغيّر:
//   off       ما يسوي شي
//   check     يفحص ويبني بس، وما يرسل
//   send 10   يرسل التعديل لـ 10% من الناس (send 100 = للكل)
//   share 50  يرفع نسبة آخر تعديل
//   status    يقرا بس: شو يستلم الجوال الحين، وكم جهاز نزّله
//   undo      يرجع الكل للنسخة اللي نزلت من المتجر
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 26 });
/** كل اللي يدخل في الجزء الثابت من التطبيق. لو تغيّر منه شي لازم نسخة متجر، وإلا يتعطل التطبيق عند الناس */
const NATIVE = ['app.json', 'eas.json', 'package.json', 'package-lock.json', 'plugins', 'modules', 'targets'];
const stop = m => { throw new Error(m); };

function parse(txt) {
  const [cmd = '', version = '', ...rest] = txt.split('\n').map(x => x.trim()), [mode, n] = cmd.split(/\s+/), pct = Number(n);
  if (!['off', 'check', 'send', 'share', 'status', 'undo'].includes(mode)) stop(`unknown command: ${cmd}`);
  if (['send', 'share'].includes(mode) && !(Number.isInteger(pct) && pct >= 1 && pct <= 100)) stop('the share must be a whole number from 1 to 100');
  if (mode !== 'off' && !/^\d+\.\d+\.\d+$/.test(version)) stop('line 2 must be the store version, such as 1.0.4');
  const note = rest.join(' ').trim();
  if (mode === 'send' && !note) stop('line 3 must say what changed');
  return { mode, pct, version, note };
}
/** يقارن بآخر نسخة انبنت (آخر تغيير في whats-new.txt) */
function guard(version) {
  const app = JSON.parse(read('app.json')).expo.version;
  if (app !== version) stop(`the code here is ${app}, not ${version}`);
  const base = run('git', ['log', '-1', '--format=%H', '--', 'whats-new.txt']).trim();
  if (!base) stop('no store build found in the history');
  const diff = run('git', ['diff', '--name-only', '--relative', base, 'HEAD', '--', ...NATIVE]).trim().split('\n').filter(Boolean);
  if (diff.length) stop(`needs a store version, ${diff.length} fixed files changed since the last build: ${diff.slice(0, 6).join(', ')}`);
  console.log(`Safe to send: nothing native changed since ${base.slice(0, 8)}`);
}
function latest(version) {
  const out = JSON.parse(run('eas', ['update:list', '--branch', 'production', '--runtime-version', version, '--limit', '1', '--json', '--non-interactive']));
  return out.currentPage?.[0]?.group ?? stop(`nothing was sent to ${version} yet`);
}
/** يسأل خدمة Expo نفس سؤال الجوال */
async function status(version) {
  const { updates } = JSON.parse(read('app.json')).expo;
  const r = await fetch(updates.url, { headers: { accept: 'multipart/mixed,application/expo+json,application/json', 'expo-protocol-version': '1', 'expo-platform': 'ios', 'expo-runtime-version': version, 'expo-channel-name': 'production' } });
  const t = await r.text(), m = t.match(/\{.*\}/)?.[0], j = m ? JSON.parse(m) : {};
  console.log('PHONE GETS', r.status, r.headers.get('content-type')?.split(';')[0], j.type ?? j.id ?? t.slice(0, 300), j.createdAt ?? '', j.runtimeVersion ?? '', `${j.assets?.length ?? 0} files`);
  if (j.launchAsset) { const a = await fetch(j.launchAsset.url), b = Buffer.from(await a.arrayBuffer()); console.log('CODE FILE', a.status, b.length, 'has the trial line:', b.includes(Buffer.from('وصل التعديل', 'utf16le')) || b.includes('وصل التعديل')); }
  console.log('DEVICES', run('eas', ['update:insights', latest(version), '--json', '--non-interactive']).slice(0, 3000));
}
function main() {
  const { mode, pct, version, note } = parse(read('ota/run.txt'));
  if (mode === 'off') return console.log('Nothing to do');
  if (mode === 'check' || mode === 'send') {
    guard(version);
    run('npx', ['expo', 'export', '--platform', 'ios', '--output-dir', 'dist']);
    if (mode === 'check') return console.log('Checked, nothing was sent');
    run('eas', ['update', '--channel', 'production', '--platform', 'ios', '--environment', 'production', '--skip-bundler', '--input-dir', 'dist', '--message', note,
      ...(pct < 100 ? ['--rollout-percentage', String(pct)] : []), '--json', '--non-interactive']);
    return console.log(`Sent to ${pct}% of ${version}`);
  }
  if (mode === 'share') { run('eas', ['update:edit', latest(version), '--rollout-percentage', String(pct), '--json', '--non-interactive']); return console.log(`Now at ${pct}% of ${version}`); }
  if (mode === 'status') return status(version);
  run('eas', ['update:roll-back-to-embedded', '--channel', 'production', '--runtime-version', version, '--platform', 'ios', '--force-end-active-rollout', '--message', note || 'undo', '--json', '--non-interactive']);
  console.log(`${version} is back to the store version`);
}
if (require.main === module) (async () => main())().catch(e => { console.error(`::error::${e.message.split('\n').join('%0A')}`); process.exit(1); });
module.exports = { parse };
