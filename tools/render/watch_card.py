# مشهد ساعة بطاقة المشاركة: نفس ساعة الصفحة (watch.py) بميناء أزرق غامق وبدون حلقة المركز. التشغيل: python watch_card.py base 600 48 out.png
import re,os,sys
os.environ['VAR']='ice';os.environ['LUX']='b'
s=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'watch.py')).read()
s=s.replace("b=dict(dial=((.56,.85,.97),(.33,.68,.88),(.035,.17,.30)),hub=(.30,.62,.82)","b=dict(dial=((.045,.190,.290),(.020,.095,.160),(.003,.016,.030)),hub=(.03,.12,.19)")
s=s.replace("if L=='base':","if True:",1).replace("if L=='marks':","if True:",1)
s=s.replace("x,y=pol(a,.565);text(str(i or 12),x,y,.122,DZ+.004,NUM)","pass").replace("    catcher(DZ)\n","")
# بدون حلقة المركز: ميناء صافي للنتيجة
s=re.sub(r"\n    lathe\('hr'.*","",s);s=re.sub(r"\n    lathe\('hub'.*","",s)
s=s.replace("bg.inputs[1].default_value=1.0","bg.inputs[1].default_value=.55")
s=s.replace("baton(a,.715,off,.0165,.078)","baton(a,.735,off,.0165,.062)")
exec(compile(s,'w','exec'))
