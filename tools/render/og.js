// صورة الرابط (1200×630) من صور الساعة نفسها: node render/og.js  ← a/og.jpg. الخطوط من fontsource في /tmp/ft
const {chromium}=require('playwright'),fs=require('fs'),R=__dirname+'/../',b=(f,t)=>`data:${t};base64,${fs.readFileSync(f).toString('base64')}`,F='/tmp/ft/node_modules/@fontsource/';
const ff=(n,fam,set,w)=>`@font-face{font-family:"${fam}";font-weight:${w};src:url(${b(`${F}${n}/files/${n}-${set}-${w}-normal.woff2`,'font/woff2')});${set==='arabic'?'unicode-range:U+0600-06FF,U+FE70-FEFF':''}}`;
(async()=>{const br=await chromium.launch(),p=await br.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
const im=n=>b(R+'a/'+n,'image/webp');
await p.setContent(`<html><style>${ff('alexandria','AL','arabic',700)}${ff('alexandria','AL','latin',700)}${ff('alexandria','AL','arabic',500)}${ff('alexandria','AL','latin',500)}${ff('playfair-display','PF','latin',600)}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;color:#fff;font-family:AL;background:radial-gradient(520px 520px at 300px 315px,#C4EAF8 0,#7DBFDB 52%,#7dbfdb00 100%),linear-gradient(100deg,#2A7DA1,#1B6081 45%,#0D3F58)}
#w{position:absolute;width:640px;height:640px;left:-20px;top:-5px}#w img.f{-webkit-mask:linear-gradient(to right,#000 94%,#0000 99.5%);mask:linear-gradient(to right,#000 94%,#0000 99.5%);position:absolute;width:120%;left:-10%;top:-32.5%}
#hub{position:absolute;inset:27.4%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#08293A}#hub b{font:600 88px/1 PF;font-variant-numeric:lining-nums}#hub span{font-size:27px;font-weight:700;margin-top:8px}
#g{position:absolute;inset:8%;border-radius:50%;background:linear-gradient(128deg,#fff0 18%,#ffffff40 31%,#ffffff14 40%,#fff0 41%,#fff0 62%,#ffffff1f 67%,#fff0 72%)}
#t{direction:rtl;position:absolute;right:64px;top:0;height:630px;width:500px;display:flex;flex-direction:column;justify-content:center}
h1{font-size:80px;line-height:1.22;letter-spacing:-1.5px}p{font-size:29px;line-height:1.6;font-weight:500;color:#DDF0F8;margin-top:18px}
#m{display:block;width:372px;margin:26px -18px 0 0}
</style><div id="w"><img class="f" src="${im('base.webp')}"><img class="f" src="${im('marks.webp')}"><div id="hub"><b>8:00</b><span>مساءً</span></div><div id="g"></div></div>
<div id="t"><h1>جدول<br>المباريات</h1><p>الموعد والقناة والمعلق<br>لكل مباريات اليوم</p><img id="m" src="${b(R+'a/platform.svg','image/svg+xml')}"></div></html>`);
await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);await p.screenshot({path:R+'a/og.jpg',type:'jpeg',quality:90});await br.close()})()
