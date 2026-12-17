"""صور التصيير ← WebP للصفحة. التشغيل: python pack_img.py [مجلد الصور]"""
from PIL import Image
import os,sys,numpy as np
R=sys.argv[1] if len(sys.argv)>1 else '/tmp/r';O='/home/claude/dalil/a/'
for s,q in(('base',88),('marks',90),('disc',92),('hand',92)):
    i=Image.open(f'{R}/{s}.png').convert('RGBA')
    if s=='marks' and 'ice' not in R:   # الأرقام الذهبية أوضح على الميناء
        a=np.asarray(i).astype(float);h,w=a.shape[:2];y,x=np.mgrid[0:h,0:w];r=np.hypot(x-w/2,y-h/2)/(w/2.4);k=((r>.50)&(r<.632)&(a[...,:3].max(-1)>40));a[k,:3]=np.minimum(a[k,:3]*1.45+18,255);i=Image.fromarray(a.astype('uint8'),'RGBA')
    i.save(O+s+'.webp',quality=q,method=6,alpha_quality=92);print(s,i.size,os.path.getsize(O+s+'.webp')//1024,'KB')
