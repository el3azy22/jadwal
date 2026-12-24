"""ساعة «جدول المباريات» — مشهد Blender. التشغيل: python watch.py <layer> <pixels_per_case> <samples> <out.png>
الشكل المعتمد في الصفحة: VAR=ice LUX=b (ميناء عميق، 24 ديسمبر 2026)، والعقرب من hand.js. الخط /tmp/w/num.ttf هو Playfair Display 600
الطبقات: base (الساعة بدون علامات الساعات) / marks (العلامات والأرقام 12) / hand / disc / pillg / pilld / pillr"""
import bpy,sys,math,bmesh,os
from mathutils import Vector
# أشكال الساعة: VAR=steel / black / dress / ice
V=dict(
 steel=dict(metal=(.86,.88,.90),sat=(.78,.80,.83),brush=(.74,.76,.79),dial=((.015,.34,.225),(.010,.205,.135),(.002,.045,.030)),hub=(.003,.062,.043),reh=(.012,.10,.072),bezel='dome',band='links',idx=None,num=None),
 black=dict(metal=(.055,.058,.064),sat=(.05,.052,.058),brush=(.060,.063,.070),dial=((.050,.054,.060),(.026,.028,.032),(.006,.007,.008)),hub=(.010,.011,.013),reh=(.02,.02,.022),bezel='insert',band='links',idx=(.90,.92,.95),num=(.90,.92,.95)),
 dress=dict(metal=(.90,.91,.93),sat=(.84,.85,.88),brush=(.80,.82,.85),dial=((.88,.87,.84),(.84,.83,.80),(.66,.65,.62)),hub=(.80,.79,.76),reh=(.80,.80,.78),bezel='thin',band='leather',idx=(.02,.10,.075),num=(.02,.08,.06)),
 ice=dict(metal=(.88,.90,.93),sat=(.82,.85,.89),brush=(.66,.70,.76),dial=((.66,.88,.97),(.50,.78,.92),(.20,.47,.64)),hub=(.40,.68,.84),reh=(.55,.78,.89),bezel='fluted',band='links',idx=None,num=(.02,.07,.13)))[os.environ.get('VAR','steel')]
LUX=os.environ.get('LUX','b')
K=dict(
 a=dict(dial=((.60,.86,.96),(.42,.74,.90),(.13,.38,.55)),hub=(.36,.66,.84),reh=(.30,.55,.68),lobe=.30,ray=.38,gui=0,flute=.013),
 b=dict(dial=((.56,.85,.97),(.33,.68,.88),(.035,.17,.30)),hub=(.30,.62,.82),reh=(.05,.17,.27),lobe=.55,ray=.42,gui=0,flute=.015),
 c=dict(dial=((.62,.87,.96),(.40,.73,.89),(.06,.24,.38)),hub=(.34,.65,.83),reh=(.05,.17,.27),lobe=.40,ray=.10,gui=1,flute=.015))[LUX]
if os.environ.get("VAR")=="ice":V.update(dial=K['dial'],hub=K['hub'],reh=K['reh'])
L,PX,SP,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=SP;S.cycles.use_denoising=True;S.cycles.max_bounces=6;S.cycles.use_adaptive_sampling=True;S.cycles.adaptive_threshold=.02
S.render.film_transparent=True;S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
S.view_settings.view_transform='Khronos PBR Neutral'
S.view_settings.exposure=0
# إضاءة استوديو
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;N=W.node_tree;bg=N.nodes['Background'];env=N.nodes.new('ShaderNodeTexEnvironment')
env.image=bpy.data.images.load(bpy.utils.resource_path('LOCAL')+'/datafiles/studiolights/world/studio.exr');mp=N.nodes.new('ShaderNodeMapping');tc=N.nodes.new('ShaderNodeTexCoord')
mp.inputs['Rotation'].default_value=(0,0,math.radians(35));N.links.new(tc.outputs['Generated'],mp.inputs[0]);N.links.new(mp.outputs[0],env.inputs[0]);N.links.new(env.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1.0
def area(loc,size,e,col=(1,1,1),sy=None):
    d=bpy.data.lights.new('a','AREA');d.energy=e;d.size=size;d.color=col
    if sy:d.shape='RECTANGLE';d.size_y=sy
    o=bpy.data.objects.new('a',d);o.location=loc;o.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
area((-2.2,2.8,3.6),1.5,120,(1,.98,.95),1.0);area((2.6,-2.6,3.2),1.0,48,(1,.95,.88),1.4);area((3.6,1.2,1.8),.35,22,(1,1,1),3.4);area((-3.6,-1.0,1.8),.35,18,(1,1,1),3.4)
# سقف ضوئي متدرج فوق الكاميرا: ينعكس على المعدن المستوي
def roof():
    me=bpy.data.meshes.new('rf');q=7;me.from_pydata([(-q,-q,7),(q,-q,7),(q,q,7),(-q,q,7)],[],[(0,1,2,3)]);o=bpy.data.objects.new('rf',me);S.collection.objects.link(o)
    m=bpy.data.materials.new('rf');m.use_nodes=True;t=m.node_tree;t.nodes.clear();e=t.nodes.new('ShaderNodeEmission');u=t.nodes.new('ShaderNodeOutputMaterial');c=t.nodes.new('ShaderNodeTexCoord');p=t.nodes.new('ShaderNodeMapping');w=t.nodes.new('ShaderNodeTexWave');w.wave_profile='SIN';w.inputs['Scale'].default_value=.075;w.inputs['Distortion'].default_value=1.2;w.inputs['Detail'].default_value=0;p.inputs['Rotation'].default_value=(0,0,.62);k=t.nodes.new('ShaderNodeMapRange');k.inputs[3].default_value=.12;k.inputs[4].default_value=1.12
    t.links.new(c.outputs['Object'],p.inputs[0]);t.links.new(p.outputs[0],w.inputs['Vector']);t.links.new(w.outputs[1],k.inputs[0]);t.links.new(k.outputs[0],e.inputs[1]);t.links.new(e.outputs[0],u.inputs[0]);me.materials.append(m)
roof()
if os.environ.get('VAR')=='ice':   # جدار ضوئي ناعم حول الساعة: يفتّح انعكاسات البلاتين ويمنع السواد الحاد
    n=96;me=bpy.data.meshes.new('wl');me.from_pydata([(6*math.sin(2*math.pi*i/n),6*math.cos(2*math.pi*i/n),z) for i in range(n) for z in(-.35,6.8)],[],[(i*2,i*2+1,((i+1)%n)*2+1,((i+1)%n)*2) for i in range(n)]);o=bpy.data.objects.new('wl',me);S.collection.objects.link(o)
    m=bpy.data.materials.new('wl');m.use_nodes=True;t=m.node_tree;t.nodes.clear();e=t.nodes.new('ShaderNodeEmission');u=t.nodes.new('ShaderNodeOutputMaterial');c=t.nodes.new('ShaderNodeTexCoord');x=t.nodes.new('ShaderNodeSeparateXYZ');a=t.nodes.new('ShaderNodeMath');a.operation='ARCTAN2';b=t.nodes.new('ShaderNodeMath');b.operation='MULTIPLY';b.inputs[1].default_value=3;q=t.nodes.new('ShaderNodeMath');q.operation='SINE';q.use_clamp=False;k=t.nodes.new('ShaderNodeMapRange');k.inputs[1].default_value=-.55;k.inputs[2].default_value=.35;k.interpolation_type='SMOOTHSTEP';k.inputs[3].default_value=.17;k.inputs[4].default_value=1.50;e.inputs[0].default_value=(.93,.97,1,1)
    t.links.new(c.outputs['Object'],x.inputs[0]);t.links.new(x.outputs[0],a.inputs[0]);t.links.new(x.outputs[1],a.inputs[1]);t.links.new(a.outputs[0],b.inputs[0]);t.links.new(b.outputs[0],q.inputs[0]);t.links.new(q.outputs[0],k.inputs[0]);t.links.new(k.outputs[0],e.inputs[1]);t.links.new(e.outputs[0],u.inputs[0]);me.materials.append(m)
def floor():
    me=bpy.data.meshes.new('fl');q=6;me.from_pydata([(-q,-q,-.5),(q,-q,-.5),(q,q,-.5),(-q,q,-.5)],[],[(0,1,2,3)]);o=bpy.data.objects.new('fl',me);S.collection.objects.link(o)
    m=bpy.data.materials.new('fl');m.use_nodes=True;t=m.node_tree;t.nodes.clear();e=t.nodes.new('ShaderNodeEmission');u=t.nodes.new('ShaderNodeOutputMaterial');e.inputs[0].default_value=(.42,.58,.70,1);e.inputs[1].default_value=.34;t.links.new(e.outputs[0],u.inputs[0]);me.materials.append(m)
    o.visible_camera=False;o.visible_diffuse=False;o.visible_shadow=False
floor()
def mat(name,col,metal=0,rough=.4,**k):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
    for a,v in k.items():b.inputs[a.replace('_',' ')].default_value=v
    return m
def noise_bump(m,scale,st,dist=.01,stretch=None,detail=6):
    t=m.node_tree;b=t.nodes['Principled BSDF'];n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;u=t.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=st;u.inputs['Distance'].default_value=dist
    c=t.nodes.new('ShaderNodeTexCoord');t.links.new(c.outputs['Object'],n.inputs['Vector']);t.links.new(n.outputs[0],u.inputs['Height']);t.links.new(u.outputs[0],b.inputs['Normal']);return n,u
GOLD=mat('gold',V['metal'],1,.10 if V['metal'][0]>.3 else .16);SAT=mat('satin',V['sat'],1,.30);IDX=mat('idx',V['idx'],1 if V['idx'][0]>.3 else .3,.12,Coat_Weight=.6) if V['idx'] else GOLD;NUM=mat('num',V['num'],1 if V['num'][0]>.3 else 0,.2) if V['num'] else GOLD;DARK=mat('dark',(.10,.14,.17),.6,.45)
PIP=mat('pip',(.86,.94,1),0,.4,Emission_Color=(.8,.93,1,1),Emission_Strength=.25);IDX=mat('idx2',(.93,.95,.98),.72,.16);EN=mat('enamel',(.002,.085,.060),0,.30,Coat_Weight=.55,Coat_Roughness=.05)
PORC=mat('porc',(.93,.92,.90),0,.25,Coat_Weight=1,Coat_Roughness=.05)
RED=mat('red',(.72,.035,.02),0,.25,Coat_Weight=1,Coat_Roughness=.04)
INK=mat('ink',(.004,.035,.028),0,.25,Coat_Weight=1,Coat_Roughness=.04)
def obj(name,v,f,m,smooth=False):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(name,me);S.collection.objects.link(o);me.materials.append(m)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    return o
def lathe(name,prof,m,n=360,smooth=True,fn=None):
    v=[];f=[];k=len(prof)
    for i in range(n):
        a=2*math.pi*i/n
        for j,(r,z) in enumerate(prof):
            zz=z+(fn(a,j,r) if fn else 0);v.append((r*math.sin(a),r*math.cos(a),zz))
    for i in range(n):
        for j in range(k-1):
            a,b=i*k+j,((i+1)%n)*k+j;f.append((a,a+1,b+1,b))
    return obj(name,v,f,m,smooth)
def rnd(prof,r=.01,seg=5):
    """يدوّر زوايا المقطع"""
    out=[prof[0]]
    for i in range(1,len(prof)-1):
        p0,p,p1=map(Vector,(prof[i-1],prof[i],prof[i+1]));d0=(p0-p);d1=(p1-p);q=min(r,d0.length*.45,d1.length*.45);a=p+d0.normalized()*q;b=p+d1.normalized()*q
        for s in range(seg+1):
            t=s/seg;out.append(tuple((1-t)**2*a+2*t*(1-t)*p+t*t*b))
    return out+[prof[-1]]
def box(cx,cy,cz,sx,sy,sz,rot,m,bev=.006,facet=False):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:v.co=Vector((v.co.x*sx,v.co.y*sy,v.co.z*sz))
    me=bpy.data.meshes.new('b');bm.to_mesh(me);bm.free();o=bpy.data.objects.new('b',me);S.collection.objects.link(o);me.materials.append(m)
    if bev:
        d=o.modifiers.new('b','BEVEL');d.width=bev;d.segments=1 if facet else 4;d.limit_method='NONE'
    o.rotation_euler=(0,0,rot);o.location=(cx,cy,cz);return o
def catcher(z,size=8,hole=None):
    o=obj('c',[(-size,-size,z),(size,-size,z),(size,size,z),(-size,size,z)],[(0,1,2,3)],mat('cm',(.02,.2,.16),0,.6));o.is_shadow_catcher=True;o.visible_glossy=False;o.visible_diffuse=False;return o
DZ=-.035
def pol(a,r):return r*math.sin(a),r*math.cos(a)
def brushed(name,ax='y',rough=.30):
    m=mat(name,V['brush'],1,rough,Anisotropic=.6);t=m.node_tree;b=t.nodes['Principled BSDF'];c=t.nodes.new('ShaderNodeTexCoord');p=t.nodes.new('ShaderNodeMapping');p.inputs['Scale'].default_value=(260,2.2,2.2) if ax=='y' else (2.2,260,2.2)
    n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1;n.inputs['Detail'].default_value=3;u=t.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=.10;u.inputs['Distance'].default_value=.002;k=t.nodes.new('ShaderNodeMapRange');k.inputs[3].default_value=rough-.07;k.inputs[4].default_value=rough+.09
    t.links.new(c.outputs['Object'],p.inputs[0]);t.links.new(p.outputs[0],n.inputs['Vector']);t.links.new(n.outputs[0],u.inputs['Height']);t.links.new(u.outputs[0],b.inputs['Normal']);t.links.new(n.outputs[0],k.inputs[0]);t.links.new(k.outputs[0],b.inputs['Roughness']);return m
def prism(P,z0,ztop,m,bev=.016,seg=4):
    """مضلع P مرفوع، السطح العلوي z=ztop(x,y)"""
    n=len(P);v=[(x,y,z0) for x,y in P]+[(x,y,ztop(x,y)) for x,y in P];f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    o=obj('p',v,f,m);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free()
    d=o.modifiers.new('b','BEVEL');d.width=bev;d.segments=seg;d.limit_method='ANGLE';d.angle_limit=.6;d.harden_normals=False
    for q in o.data.polygons:q.use_smooth=True
    o.modifiers.new('w','WEIGHTED_NORMAL');return o
if L=='base':
    BR=brushed('br')
    # العلبة: حافة مسننة ناعمة ثم إطار مصقول مقبب ثم درجة مصقولة
    def coin(a,j,r):return 0
    n=1440;pr=[(1.0,-.20),(1.0,-.09)];v=[];f=[]
    for i in range(n):
        a=2*math.pi*i/n;rr=.992+.006*math.cos(a*180)
        for r0,z in pr:v.append((rr*math.sin(a),rr*math.cos(a),z))
    for i in range(n):a,b=i*2,((i+1)%n)*2;f.append((a,a+1,b+1,b))
    obj('coin',v,f,GOLD)
    lathe('flange',rnd([(1.0,-.09),(1.0,-.075),(.985,-.070),(.975,-.070)],.004),GOLD,512)
    N=26;dome=[(.972-.085*(j/N),-.072+.092*math.sin(math.pi*(.10+.86*j/N)/1.02)) for j in range(N+1)]
    if V['bezel']=='thin':
        lathe('bezel',[(.972-.085*(j/N),-.072+.060*math.sin(math.pi*(.10+.86*j/N)/1.02)) for j in range(N+1)],GOLD,512)
    elif V['bezel']=='fluted':
        nf=120;lathe('rimo',rnd([(.976,-.072),(.974,-.040),(.962,-.032),(.956,-.050)],.006),GOLD,512)
        lathe('bezel',[(.962,-.046),(.957,-.030),(.905,.012),(.900,.004)],GOLD,nf*2,False,lambda a,j,r:-[.2,1,1,.2][j]*K['flute']*(round(a*nf/math.pi)%2))
        lathe('rimi',rnd([(.904,-.02),(.903,.014),(.892,.019),(.884,.012),(.882,-.02)],.005),GOLD,512)
    elif V['bezel']=='insert':
        lathe('bo',rnd([(.975,-.070),(.972,-.020),(.962,-.006),(.950,-.010)],.006),GOLD,512)
        CER=mat('cer',(.012,.013,.015),0,.12,Coat_Weight=1,Coat_Roughness=.02);lathe('ins',[(.950,-.010),(.920,.004),(.890,.014),(.884,.006)],CER,512)
        W_=mat('wm',(.86,.88,.90),0,.35)
        for i in range(60):
            a=math.radians(i*6);big=i%5==0;x,y=pol(a,.918);o=box(x,y,.006,.0095 if big else .0048,.044 if big else .022,.006,-a,W_,0)
    else: lathe('bezel',dome,GOLD,512)
    lathe('step',rnd([(.888,.000),(.886,.016),(.874,.018),(.866,.010),(.858,-.030)],.004),SAT,512)
    # الحلقة الداخلية المائلة (rehaut) بتدريج الدقائق
    lathe('rehaut',[(.860,-.012),(.838,-.075)],mat('reh',V['reh'],.6,.30,Coat_Weight=.6),512)
    DZ=-.076
    # ميناء زمردي شعاعي مدخّن الأطراف
    D=mat('dial',(.01,.20,.135),1,.34,Anisotropic=.9,Coat_Weight=1,Coat_Roughness=.02);t=D.node_tree;b=t.nodes['Principled BSDF'];tg=t.nodes.new('ShaderNodeTangent');tg.direction_type='RADIAL';tg.axis='Z';t.links.new(tg.outputs[0],b.inputs['Tangent']);b.inputs['Anisotropic Rotation'].default_value=.25
    c=t.nodes.new('ShaderNodeTexCoord');ln=t.nodes.new('ShaderNodeVectorMath');ln.operation='LENGTH';rp=t.nodes.new('ShaderNodeValToRGB');e=rp.color_ramp.elements;e[0].position=.40;e[0].color=(*V['dial'][0],1);e[1].position=.875;e[1].color=(*V['dial'][2],1);q=e.new(.735);q.color=(*V['dial'][1],1)
    t.links.new(c.outputs['Object'],ln.inputs[0]);t.links.new(ln.outputs['Value'],rp.inputs[0])
    # خطوط شعاعية دقيقة جداً
    sx=t.nodes.new('ShaderNodeSeparateXYZ');at=t.nodes.new('ShaderNodeMath');at.operation='ARCTAN2';ns=t.nodes.new('ShaderNodeTexNoise');ns.noise_dimensions='1D';ns.inputs['Scale'].default_value=95;ns.inputs['Detail'].default_value=4;mx=t.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.55;mr=t.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=.3;mr.inputs[2].default_value=.7;mr.inputs[3].default_value=1-K['ray'];mr.inputs[4].default_value=1+K['ray']*.7
    t.links.new(c.outputs['Object'],sx.inputs[0]);t.links.new(sx.outputs[0],at.inputs[0]);t.links.new(sx.outputs[1],at.inputs[1]);t.links.new(at.outputs[0],ns.inputs['W']);t.links.new(ns.outputs[0],mr.inputs[0]);t.links.new(rp.outputs[0],mx.inputs[6]);t.links.new(mr.outputs[0],mx.inputs[7]);lb=t.nodes.new('ShaderNodeMath');lb.operation='MULTIPLY_ADD';lb.inputs[1].default_value=2;lb.inputs[2].default_value=math.radians(90);sn=t.nodes.new('ShaderNodeMath');sn.operation='SINE';lr=t.nodes.new('ShaderNodeMapRange');lr.interpolation_type='SMOOTHERSTEP';lr.inputs[1].default_value=-1;lr.inputs[3].default_value=1-K['lobe']*.55;lr.inputs[4].default_value=1+K['lobe']*.45
    lb.inputs[2].default_value=math.radians(90+80);t.links.new(at.outputs[0],lb.inputs[0]);t.links.new(lb.outputs[0],sn.inputs[0]);t.links.new(sn.outputs[0],lr.inputs[0]);m2=t.nodes.new('ShaderNodeMix');m2.data_type='RGBA';m2.blend_type='MULTIPLY';m2.inputs[0].default_value=1;m2.clamp_result=False;t.links.new(mx.outputs[2],m2.inputs[6]);t.links.new(lr.outputs[0],m2.inputs[7]);t.links.new(m2.outputs[2],b.inputs['Base Color'])
    b.inputs['Metallic'].default_value=.55;b.inputs['Coat Weight'].default_value=.35
    if K['gui']:
        def M(op,*q):
            n=t.nodes.new('ShaderNodeMath');n.operation=op
            for i_,x in enumerate(q):
                if hasattr(x,'links'):t.links.new(x,n.inputs[i_])
                else:n.inputs[i_].default_value=x
            return n.outputs[0]
        rr=ln.outputs['Value'];A=at.outputs[0]
        w1=M('SINE',M('ADD',M('MULTIPLY',A,72),M('MULTIPLY',rr,95)));w2=M('SINE',M('SUBTRACT',M('MULTIPLY',A,72),M('MULTIPLY',rr,95)))
        hh=M('ABSOLUTE',M('MULTIPLY',w1,w2));bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.55;bp.inputs['Distance'].default_value=.004;t.links.new(hh,bp.inputs['Height']);t.links.new(bp.outputs[0],b.inputs['Normal'])
        m3=t.nodes.new('ShaderNodeMix');m3.data_type='RGBA';m3.blend_type='MULTIPLY';m3.inputs[0].default_value=1;m3.clamp_result=False;cr=t.nodes.new('ShaderNodeMapRange');cr.inputs[3].default_value=.80;cr.inputs[4].default_value=1.10;t.links.new(hh,cr.inputs[0]);t.links.new(m2.outputs[2],m3.inputs[6]);t.links.new(cr.outputs[0],m3.inputs[7]);t.links.new(m3.outputs[2],b.inputs['Base Color'])
    lathe('dial',[(.842,DZ),(.6,DZ),(.3,DZ),(.001,DZ)],D,512)
    for i in range(60):
        a=math.radians(i*6);big=i%5==0;x,y=pol(a,.818);box(x,y,DZ+.001,.008 if big else .0038,.030 if big else .020,.004,-a,NUM if LUX=='a' else PIP,0)
    # المركز: حلقة مصقولة ونقش غيوشيه دائري
    lathe('hr',rnd([(.486,DZ),(.485,-.040),(.474,-.030),(.462,-.034),(.456,-.085)],.005),GOLD,512)
    EN2=mat('en2',V['hub'],.85,.30,Coat_Weight=1,Coat_Roughness=.02)
    lathe('hub',[(.459-.459*j/520,-.068+.0010*math.cos((.459-.459*j/520)*420)) for j in range(520)]+[(.0004,-.068)],EN2,360)
    # التاج
    v=[];f=[];n=30*8;xs=[(.99,.55),(1.004,.92),(1.018,1),(1.070,1),(1.082,.93),(1.085,.86),(1.087,0)]
    for i in range(n):
        a=2*math.pi*i/n;rr=.082*(1-.055*(.5+.5*math.cos(a*30)))
        for x,sc in xs:v.append((x,rr*sc*math.cos(a),-.135+rr*sc*math.sin(a)))
    k=len(xs)
    for i in range(n):
        for j in range(k-1):a,b=i*k+j,((i+1)%n)*k+j;f.append((a,b,b+1,a+1))
    obj('crown',v,f,GOLD)
    # واقي التاج والعروات المنسابة: سطح مفرشى وحافة مصقولة
    def lugtop(x,y):
        t=max(0,(abs(y)-.62)/.62);return -.070-.165*t**1.9
    def bez(p0,p1,p2,p3,n=14):return [tuple((1-t)**3*a+3*t*(1-t)**2*b+3*t*t*(1-t)*c+t**3*d for a,b,c,d in zip(p0,p1,p2,p3)) for t in [i/n for i in range(n+1)]]
    for qx in(-1,1):
        for qy in(-1,1):
            outl=bez((.751,.660),(.742,.810),(.682,.965),(.634,1.165));P=outl+bez((.634,1.165),(.626,1.205),(.596,1.222),(.560,1.215),6)[1:]+[(.505,1.195),(.470,1.16),(.470,.70)]
            P=[(qx*x,qy*y) for x,y in P]
            # السطح يُقسم إلى شرائح حتى ينحني
            nY=26;ys=[.66+(.56)*i/nY for i in range(nY+1)];vv=[];ff=[]
            def xo(y):
                pts=[(abs(a),abs(b)) for a,b in P[:21]]
                for (x0,y0),(x1,y1) in zip(pts,pts[1:]):
                    if y0<=y<=y1 or y1<=y<=y0:return x0+(x1-x0)*((y-y0)/(y1-y0) if y1!=y0 else 0)
                return pts[-1][0]
            nX=10
            for y in ys:
                o_=xo(min(y,1.214));i_=.470+max(0,(y-1.15)/.07)**2*.05
                o_=max(o_,i_+.02)
                for h in range(nX+1):
                    u=h/nX;x=i_+(o_-i_)*u;e_=min(u,1-u)*(o_-i_);ch=max(0,1-e_/.030)
                    vv.append((qx*x,qy*y,lugtop(x,y)-.020*ch**1.5-max(0,(y-1.17)/.05)**2*.035-(.16 if math.hypot(x,y)<.93 else 0)))
            for a_ in range(nY):
                for h in range(nX):
                    p=a_*(nX+1)+h;g=(p,p+1,p+nX+2,p+nX+1);ff.append(g if qx*qy>0 else g[::-1])
            o=obj('lug',vv,ff,BR,True);o.data.materials.append(GOLD)
            for p in o.data.polygons:
                if p.index%nX in(0,nX-1) or p.index//nX>=nY-2:p.material_index=1
            so=o.modifiers.new('s','SOLIDIFY');so.thickness=.16;so.offset=-1 if True else 1
    # السوار: وصلات ثلاثية، الوسط مصقول والأطراف مفرشاة
    def arc(y):return -.135-.16*max(0,(y-.95)/.9)**1.7
    def link(cx,cy,w,h,m,hump,sy):
        nx,ny=14,12;v=[];f=[]
        for j in range(ny+1):
            for i in range(nx+1):
                u=-1+2*i/nx;w2=-1+2*j/ny;
                eu=max(0,(abs(u)-.80)/.20);ew=max(0,(abs(w2)-.70)/.30)
                v.append((cx+u*w/2,sy*(cy+w2*h/2),arc(cy)+hump*(1-u*u)-.030*eu**2.2-.034*ew**2.2))
        for j in range(ny):
            for i in range(nx):
                p=j*(nx+1)+i;g=(p,p+1,p+nx+2,p+nx+1);f.append(g if sy>0 else g[::-1])
        o=obj('lk',v,f,m,True);sd=o.modifiers.new('s','SUBSURF');sd.levels=sd.render_levels=1
    if V['band']=='links':
        for sy in(-1,1):
            bed=[(-.45,.80),(.45,.80),(.40,2.1),(-.40,2.1)];obj('bed',[(x,sy*y,arc(y)-.055) for x,y in bed],[(0,1,2,3) if sy>0 else (3,2,1,0)],DARK)
            y=.96;k=0
            while y<2.05:
                W_=.458-.030*(y-.95);h=.150
                link(0,y+.075,W_*.80,h-.004,GOLD,.022,sy)
                for e in(-1,1):link(e*W_*.715,y,W_*.585,h-.004,BR,.006,sy)
                y+=.152
    else:
        LE=mat('leather',(.018,.020,.022),0,.40,Coat_Weight=.15,Coat_Roughness=.35);noise_bump(LE,60,.35,.006,detail=8);TH=mat('thread',(.06,.065,.07),0,.7)
        for sy in(-1,1):
            v=[];f=[];nx,ny=60,50;HW=.44
            for j_ in range(ny+1):
                y=.84+j_/ny*1.15
                for i_ in range(nx+1):
                    u=-1+2*i_/nx;q=abs(u);v.append((HW*u*(1-.05*(y-.84)),sy*y,arc(y)+.045*math.cos(u*math.pi/2)**.8-.010*math.exp(-((q-.86)/.018)**2)-max(0,(q-.94)/.06)**2*.05))
            for j_ in range(ny):
                for i_ in range(nx):
                    p=j_*(nx+1)+i_;g=(p,p+1,p+nx+2,p+nx+1);f.append(g if sy>0 else g[::-1])
            obj('strap',v,f,LE,True);y=1.0
            while y<2.0:
                for e in(-1,1):box(e*HW*.86*(1-.05*(y-.84)),sy*y,arc(y)+.008,.009,.034,.008,0,TH,.003)
                y+=.050
    catcher(-.36)
def text(s,x,y,size,z,m):
    c=bpy.data.curves.new('t','FONT');c.body=s;c.font=bpy.data.fonts.load('/tmp/w/num.ttf');c.size=size;c.extrude=.004;c.bevel_depth=.0012;c.align_x='CENTER';c.align_y='CENTER';o=bpy.data.objects.new('t',c);o.location=(x,y,z);S.collection.objects.link(o);c.materials.append(m)
if L=='marks':
    DZ=-.076
    def baton(a,r,off,w,l):
        # مؤشر ذهبي بسطحين مائلين
        h=.0085;w=w*.95;v=[(-w,-l,0),(w,-l,0),(w,l,0),(-w,l,0),(0,-l+w*.9,h),(0,l-w*.9,h)];o=obj('bt',v,[(0,1,4),(1,2,5,4),(2,3,5),(3,0,4,5)],IDX);x,y=pol(a,r);o.location=(x+off*math.cos(a),y-off*math.sin(a),DZ+.004);o.rotation_euler=(0,0,-a)
    for i in range(12):
        a=math.radians(i*30)
        for off in ((-.026,.026) if i==0 else (0,)):baton(a,.715,off,.0165,.078)
        x,y=pol(a,.565);text(str(i or 12),x,y,.122,DZ+.004,NUM)
    catcher(DZ)
VX,VY=1.2,1.65
if L=='hand':
    SAT.node_tree.nodes['Principled BSDF']
    def dau(P,ridge,m,z=0):
        n=len(P);v=[(x,y-.672,z) for x,y in P]+[(0,ridge[0]-.672,z+.022),(0,ridge[1]-.672,z+.022)];mid=[i for i,(x,y) in enumerate(P) if x==0]
        return v
    v=[(-.013,.49,0),(.013,.49,0),(.021,.70,0),(-.021,.70,0),(0,.49,.0045),(0,.70,.007)];o=obj('h1',[(x,y-.672,z) for x,y,z in v],[(0,4,5,3)[::-1],(4,1,2,5)[::-1]],GOLD)
    v=[(-.021,.70,0),(.021,.70,0),(0,.83,0),(0,.70,.007)];o=obj('h2',[(x,y-.672,z) for x,y,z in v],[(0,3,2)[::-1],(3,1,2)[::-1]],RED);VX,VY=.05,.215
if L=='disc':
    lathe('r',rnd([(1.0,-.1),(1.0,.02),(.97,.07),(.94,.07),(.915,.02)],.02),GOLD);lathe('p',[(.925-.925*j/40,.02+.035*(1-(1-j/40)**2)) for j in range(40)]+[(.001,.055)],PORC,256)
    VX,VY=1.03,1.03
if L.startswith('pill'):
    M={'g':EN,'d':INK,'r':RED}[L[4]]
    def pill(hx,hy,z0,z1,m,bv):
        n=40;pts=[(hx-hy+hy*math.sin(t),hy*math.cos(t)) for t in [math.pi*i/n for i in range(n+1)]]+[(-(hx-hy)-hy*math.sin(t),-hy*math.cos(t)) for t in [math.pi*i/n for i in range(n+1)]];k=len(pts)
        o=obj('pl',[(x,y,z0) for x,y in pts]+[(x,y,z1) for x,y in pts],[tuple(range(k,2*k))[::-1]]+[(i,(i+1)%k,(i+1)%k+k,i+k)[::-1] for i in range(k)],m)
        bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();d=o.modifiers.new('b','BEVEL');d.width=bv;d.segments=6;d.limit_method='ANGLE';d.angle_limit=.6
        for p in o.data.polygons:p.use_smooth=True
        o.modifiers.new('w','WEIGHTED_NORMAL')
    pill(1.0,.40,-.1,.05,GOLD,.05);pill(.94,.34,0,.09,M,.05);VX,VY=1.03,.43
c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=2*max(VX,VY);o=bpy.data.objects.new('c',c);o.location=(0,0,5);S.collection.objects.link(o);S.camera=o
S.render.resolution_x=round(PX*VX);S.render.resolution_y=round(PX*VY);S.render.filepath=OUT;bpy.ops.render.render(write_still=True)
