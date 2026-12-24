// عقرب الساعة (فضي بطرف أحمر): node render/hand.js  ← /tmp/r/hand.png
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:90,height:387}});
await p.setContent(`<style>*{margin:0}</style><svg width="90" height="387" style="display:block"><defs>
<linearGradient id="l" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".5" stop-color="#dfe8ef"/><stop offset="1" stop-color="#f8fbfd"/></linearGradient>
<linearGradient id="d" x2="0" y2="1"><stop stop-color="#5d7382"/><stop offset=".45" stop-color="#93a6b3"/><stop offset="1" stop-color="#4d6373"/></linearGradient>
<linearGradient id="r1" x2="0" y2="1"><stop stop-color="#ff7a62"/><stop offset="1" stop-color="#ee4a33"/></linearGradient><linearGradient id="r2" x2="0" y2="1"><stop stop-color="#d93622"/><stop offset="1" stop-color="#b32413"/></linearGradient></defs>
<path d="M45 168H28.500L35 357H45z" fill="url(#l)"/><path d="M45 168H61.500L55 357H45z" fill="url(#d)"/>
<path d="M45 52L28 168H45z" fill="url(#r1)"/><path d="M45 52L62 168H45z" fill="url(#r2)"/>
<path d="M28.500 168h33" stroke="#fff" stroke-width="3"/><path d="M28.500 168L35 357M61.500 168L55 357" stroke="#3d5363" stroke-width="1.2" opacity=".55"/></svg>`);
await p.screenshot({path:'/tmp/r/hand.png',omitBackground:true});await b.close()})()
