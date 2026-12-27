# يخبز صور الساعة: القاعدة بتلاشي الأطراف، والعلامات 12 قطعة (كل ساعة بروحها). شغله بعد أي تغيير في صور ساعة الصفحة
from PIL import Image, ImageDraw, ImageChops
import math
import pathlib
R0=pathlib.Path(__file__).resolve().parents[2]; A=str(R0/'a')+'/'; O=str(R0/'app/assets/watch')+'/'
b=Image.open(A+'base.webp').convert('RGBA'); W,H=b.size; print(W,H,Image.open(A+'marks.webp').size,Image.open(A+'hand.webp').size,Image.open(A+'disc.webp').size)
def ramp(n,stops):
    o=[]
    for i in range(n):
        p=(i+.5)/n*100
        for (x0,v0),(x1,v1) in zip(stops,stops[1:]):
            if x0<=p<=x1: o.append(int(255*(v0+(v1-v0)*((p-x0)/(x1-x0) if x1>x0 else 0)))); break
    return o
v=Image.new('L',(1,H)); v.putdata(ramp(H,[(0,0),(11.6,0),(14,1),(83,1),(92,0),(100,0)])); v=v.resize((W,H))
h=Image.new('L',(W,1)); h.putdata(ramp(W,[(0,0),(5,1),(95.3,1),(100,0)])); h=h.resize((W,H))
b.putalpha(ImageChops.multiply(b.getchannel('A'),ImageChops.multiply(v,h))); b.save(O+'base.webp',quality=88,method=6)
m=Image.open(A+'marks.webp').convert('RGBA'); w,hh=m.size; s=w/1.2; cx=.1*s+s/2; cy=.325*s+s/2
for i in range(12):
    k=Image.new('L',(w*2,hh*2)); R=3*w
    p=[(cx*2,cy*2)]+[(cx*2+R*math.sin(math.radians(a)),cy*2-R*math.cos(math.radians(a))) for a in range(i*30-15,i*30+16,5)]
    ImageDraw.Draw(k).polygon(p,fill=255); k=k.resize((w,hh))
    o=m.copy(); o.putalpha(ImageChops.multiply(m.getchannel('A'),k)); o.save(O+f'm{i}.webp',quality=88,method=6); print(i,o.getbbox())
for f in('hand','disc'): Image.open(A+f+'.webp').save(O+f+'.webp',quality=92,method=6)
Image.open(A+'me.webp').save(str(R0/'app/assets/me.webp'),quality=92)
