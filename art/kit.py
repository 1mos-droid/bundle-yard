"""Shapes, materials and small props for the miniature yard. 1 unit is about a metre."""
import bpy, math, random
from mathutils import Vector, Matrix, Euler

def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
MATS={}
def mat(color,rough=.55,metal=0,emit=0,name=None,coat=0,bump=0,scale=30,noise=0,trans=0,sheen=0):
    key=(color,rough,metal,emit,coat,bump,scale,noise,trans,sheen)
    if key in MATS: return MATS[key]
    m=bpy.data.materials.new(name or str(color));m.use_nodes=True
    n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(color);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if coat: b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.15
    if sheen: b.inputs['Sheen Weight'].default_value=sheen
    if trans: b.inputs['Transmission Weight'].default_value=trans
    if emit: b.inputs['Emission Color'].default_value=lin(color);b.inputs['Emission Strength'].default_value=emit
    if bump or noise:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=scale;t.inputs['Detail'].default_value=6
        co=n.new('ShaderNodeTexCoord');l.new(co.outputs['Object'],t.inputs['Vector'])
        if bump:
            u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.05
            l.new(t.outputs[0],u.inputs['Height']);l.new(u.outputs[0],b.inputs['Normal'])
        if noise:
            r=n.new('ShaderNodeValToRGB');c=Vector(lin(color)[:3])
            r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.72
            r.color_ramp.elements[0].color=(*(c*(1-noise)),1);r.color_ramp.elements[1].color=(*[min(1,x*(1+noise)) for x in c],1)
            l.new(t.outputs[0],r.inputs[0]);l.new(r.outputs[0],b.inputs['Base Color'])
    MATS[key]=m;return m

PARENT=[None]
def add(me_or_ob,m,loc=(0,0,0),rot=(0,0,0),smooth=False,bevel=0,seg=3,name='o'):
    ob=me_or_ob if isinstance(me_or_ob,bpy.types.Object) else bpy.data.objects.new(name,me_or_ob)
    if ob.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(ob)
    ob.location=loc;ob.rotation_euler=rot
    if m is not None and hasattr(ob.data,'materials'):
        if not ob.data.materials: ob.data.materials.append(m)
        else: ob.data.materials[0]=m
    if smooth:
        for p in ob.data.polygons: p.use_smooth=True
    if bevel:
        b=ob.modifiers.new('b','BEVEL');b.width=bevel;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=math.radians(35);b.harden_normals=False
        for p in ob.data.polygons: p.use_smooth=True
        w=ob.modifiers.new('w','WEIGHTED_NORMAL');w.keep_sharp=True
    if PARENT[0]: ob.parent=PARENT[0]
    return ob
class group:
    """Everything made inside is moved, turned and scaled together."""
    def __init__(s,loc=(0,0,0),rot=0,scale=1,tilt=(0,0)):
        s.e=bpy.data.objects.new('g',None);bpy.context.scene.collection.objects.link(s.e)
        s.e.location=loc;s.e.rotation_euler=(tilt[0],tilt[1],rot);s.e.scale=(scale,)*3 if not isinstance(scale,tuple) else scale
    def __enter__(s): s.old=PARENT[0];s.e.parent=s.old;PARENT[0]=s.e;return s.e
    def __exit__(s,*a): PARENT[0]=s.old

def mesh(v,f): m=bpy.data.meshes.new('m');m.from_pydata(v,[],f);m.update();return m
def box(x,y,z,w,d,h,m,bevel=.03,rot=(0,0,0),seg=3):
    """x, y is the middle, z the bottom."""
    a,b=w/2,d/2;v=[(-a,-b,-h/2),(a,-b,-h/2),(a,b,-h/2),(-a,b,-h/2),(-a,-b,h/2),(a,-b,h/2),(a,b,h/2),(-a,b,h/2)]
    f=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    return add(mesh(v,f),m,(x,y,z+h/2),rot,bevel=min(bevel,min(w,d,h)*.48),seg=seg)
def lathe(profile,m,loc=(0,0,0),rot=(0,0,0),n=40,smooth=True,arc=1):
    v=[];f=[];k=len(profile);N=n if arc==1 else n+1
    for i in range(N):
        a=2*math.pi*arc*i/n
        for r,z in profile: v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(n):
        j=(i+1)%N
        for q in range(k-1): f.append((i*k+q,j*k+q,j*k+q+1,i*k+q+1))
    ob=add(mesh(v,f),m,loc,rot,smooth=False)
    if smooth:
        for p in ob.data.polygons: p.use_smooth=True
        e=ob.modifiers.new('e','EDGE_SPLIT');e.split_angle=math.radians(40)
    return ob
def cyl(x,y,z,r,h,m,r2=None,n=32,rot=(0,0,0),bevel=.015):
    r2=r if r2 is None else r2;b=min(bevel,r*.4,h*.4)
    return lathe([(0,0),(r-b,0),(r,b),(r2,h-b),(max(r2-b,0),h),(0,h)],m,(x,y,z),rot,n)
def ball(x,y,z,r,m,sq=(1,1,1),rot=(0,0,0),n=24):
    ob=lathe([(r*math.sin(math.pi*i/14),-r*math.cos(math.pi*i/14)) for i in range(15)],m,(x,y,z),rot,n);ob.scale=sq;return ob
def tube(pts,r,m,n=8,r2=None,smooth=True):
    """A pipe through points. It can get thinner towards its end."""
    c=bpy.data.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=max(1,n//4);c.use_fill_caps=True
    s=c.splines.new('NURBS' if smooth and len(pts)>2 else 'POLY');s.points.add(len(pts)-1)
    for i,p in enumerate(pts): s.points[i].co=(*p,1);s.points[i].radius=1 if r2 is None else 1+(r2/r-1)*i/(len(pts)-1)
    if s.type=='NURBS': s.use_endpoint_u=True;s.order_u=min(4,len(pts));c.resolution_u=8
    ob=bpy.data.objects.new('t',c);return add(ob,m)
def slab(pts,h,m,loc=(0,0,0),rot=(0,0,0),bevel=.02):
    """A flat shape in x, y, pulled up to a height."""
    k=len(pts);v=[(x,y,0) for x,y in pts]+[(x,y,h) for x,y in pts]
    f=[tuple(range(k))[::-1],tuple(range(k,2*k))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
    return add(mesh(v,f),m,loc,rot,bevel=bevel,seg=2)
def rounded(w,d,r,n=8):
    p=[]
    for cx,cy,a0 in ((w/2-r,d/2-r,0),(-w/2+r,d/2-r,90),(-w/2+r,-d/2+r,180),(w/2-r,-d/2+r,270)):
        p+=[(cx+r*math.cos(math.radians(a0+90*i/n)),cy+r*math.sin(math.radians(a0+90*i/n))) for i in range(n+1)]
    return p
def star(R,k=5,i=.42,rot=90): return [((R if j%2==0 else R*i)*math.cos(math.radians(rot+j*180/k)),(R if j%2==0 else R*i)*math.sin(math.radians(rot+j*180/k))) for j in range(2*k)]
STANDING=(math.pi/2,0,0)
def text(s,size,m,loc,rot=STANDING,depth=.012,font=None,align='CENTER'):
    c=bpy.data.curves.new('txt','FONT');c.body=s;c.size=size;c.extrude=depth;c.align_x=align;c.align_y='CENTER'
    if font: c.font=bpy.data.fonts.load(font,check_existing=True)
    return add(bpy.data.objects.new('txt',c),m,loc,rot)
def light(x,y,z,power,color='#ffc37a',r=.08):
    d=bpy.data.lights.new('l','POINT');d.energy=power;d.color=lin(color)[:3];d.shadow_soft_size=r
    return add(bpy.data.objects.new('l',d),None,(x,y,z))

# ---- props ----
def corrugated(w,d,m,loc,rot=(0,0,0),waves=22,h=.035,t=.015):
    v=[];f=[];n=waves*8
    for i in range(n+1):
        x=-w/2+w*i/n;z=h*math.sin(2*math.pi*waves*i/n)
        v+=[(x,-d/2,z),(x,d/2,z)]
    for i in range(n): f.append((2*i,2*i+2,2*i+3,2*i+1))
    ob=add(mesh(v,f),m,loc,rot,smooth=True);s=ob.modifiers.new('s','SOLIDIFY');s.thickness=t;return ob
def palm(x,y,h=4.6,lean=(.9,.2),seed=1,s=1):
    R=random.Random(seed);bark=mat('#a58463',.9,bump=.5,scale=14,noise=.25);leafs=[mat(c,.5,noise=.15,scale=3) for c in ('#3f9142','#57a645','#2f7d3c')]
    with group((x,y,0),R.random()*0,s):
        pts=[(lean[0]*(t**1.8),lean[1]*(t**1.8),h*t) for t in [i/9 for i in range(10)]]
        tube(pts,.15,bark,12,.085);lathe([(0,0),(.26,0),(.2,.18),(.13,.4),(0,.4)],bark)
        for i in range(1,18):
            t=i/18;lathe([(.0,0),(.155-.06*t,0),(.165-.06*t,.02),(.0,.04)],bark,(lean[0]*t**1.8,lean[1]*t**1.8,h*t),n=14)
        tx,ty=lean;c=mat('#7a4a25',.5)
        for i in range(5): a=i*1.26;ball(tx+.17*math.cos(a),ty+.17*math.sin(a),h-.12,.125,c,n=16)
        N=13
        for i in range(N):
            a=2*math.pi*i/N+R.uniform(-.12,.12);L=R.uniform(1.55,1.95);up=R.uniform(.25,.75) if i%2 else R.uniform(.05,.35);drop=R.uniform(1.0,1.5)
            frond(tx,ty,h,a,L,up,drop,leafs[i%3],R)
def frond(x,y,z,a,L,up,drop,m,R):
    v=[];f=[];n=22;ca,sa=math.cos(a),math.sin(a)
    sp=[]
    for i in range(n+1):
        t=i/n;r=L*(t-.12*t*t);zz=up*math.sin(t*1.9)*.9-drop*t**2.6*.75
        sp.append((r,zz))
    tube([(x+r*ca,y+r*sa,z+q) for r,q in sp[::3]+[sp[-1]]],.022,m,6,.006)
    for i in range(2,n):
        t=i/n;r,q=sp[i];w=.62*math.sin(math.pi*min(1,t*.86+.12))**.8*L/1.8
        for sd in (-1,1):
            r2=r+.24*L/1.8;q2=q-w*(.42+.3*t)
            b=len(v);wd=.045
            for (rr,ss,zz) in ((r-wd,0,q),(r+wd,0,q),((r+r2)/2+wd,sd*w*.55,q+.02-w*.12),(r2,sd*w,q2),((r+r2)/2-wd,sd*w*.55,q+.0-w*.12)):
                v.append((x+rr*ca-ss*sa,y+rr*sa+ss*ca,z+zz))
            f.append((b,b+1,b+2,b+3,b+4))
    ob=add(mesh(v,f),m,smooth=False);s=ob.modifiers.new('s','SOLIDIFY');s.thickness=.008
def tuft(x,y,s=1,seed=0,cols=('#6aa84a','#4f9440','#86b955')):
    R=random.Random(seed*97+int(x*50)+int(y*70));v=[];f=[]
    for i in range(16):
        a=R.random()*6.28;r=R.random()*.1*s;h=R.uniform(.12,.3)*s;l=R.uniform(.04,.16)*s;w=.016*s
        px,py=x+r*math.cos(a),y+r*math.sin(a);b=len(v);dx,dy=-math.sin(a)*w,math.cos(a)*w
        v+=[(px-dx,py-dy,0),(px+dx,py+dy,0),(px+dx*.6+l*.4*math.cos(a),py+dy*.6+l*.4*math.sin(a),h*.65),(px+l*math.cos(a),py+l*math.sin(a),h)];f.append((b,b+1,b+2,b+3))
    add(mesh(v,f),mat(cols[R.randrange(len(cols))],.7))
def bush(x,y,r=.35,seed=2,flower=None,col='#3f8a3c'):
    R=random.Random(seed);m=mat(col,.75,bump=.9,scale=12,noise=.35)
    for i in range(9):
        a=R.random()*6.28;d=R.random()*r*.75;s=R.uniform(.45,.75)*r
        ball(x+d*math.cos(a),y+d*math.sin(a),s*.8+R.random()*r*.5,s,m,n=14)
    if flower:
        for i in range(11):
            a=R.random()*6.28;e=R.uniform(.2,1.2);q=r*1.12
            ball(x+q*math.cos(a)*math.cos(e)*1.05,y+q*math.sin(a)*math.cos(e)*1.05,r*.65+q*math.sin(e)*.8,.045,mat(flower,.5),n=10)
def stone(x,y,r,seed=0): 
    R=random.Random(seed);ball(x,y,r*.35,r,mat('#b9ab98',.9,bump=.5,scale=6,noise=.12),(1,R.uniform(.7,1),.62),(0,0,R.random()*3),n=9)
def chair(x,y,rot,m,s=1):
    with group((x,y,0),rot,s):
        for sx in (-1,1):
            tube([(sx*.25,-.24,0),(sx*.2,-.18,.42)],.025,m,6);tube([(sx*.25,.26,0),(sx*.2,.18,.42),(sx*.21,.24,.6),(sx*.2,.32,.86)],.025,m,6)
            tube([(sx*.21,-.2,.42),(sx*.26,-.2,.62),(sx*.26,.0,.65),(sx*.21,.24,.64)],.022,m,6)
        box(0,0,.4,.46,.44,.035,m,.015)
        for i in range(5): box(-.15+i*.075,.27,.5,.045,.02,.34,m,.008,(-.22,0,0))
        box(0,.33,.82,.44,.03,.09,m,.012,(-.22,0,0))
def stool(x,y,m,h=.4): cyl(x,y,h-.05,.19,.05,m);[tube([(x+.17*math.cos(a),y+.17*math.sin(a),0),(x+.11*math.cos(a),y+.11*math.sin(a),h-.04)],.022,m,6) for a in (.8,2.37,3.94,5.5)]
def umbrella(x,y,a,b,h=2.35,R=1.15,tilt=(.08,-.1)):
    steel=mat('#d8dadb',.3,.9)
    with group((x,y,0),.2,1,tilt):
        cyl(0,0,0,.028,h+.12,steel,n=12);ball(0,0,h+.13,.04,mat(b,.4),n=12)
        k=8
        for i in range(k):
            v=[];f=[];n=8;q=6;a0=2*math.pi*i/k;a1=2*math.pi*(i+1)/k
            for j in range(n+1):
                t=j/n;r=R*math.sin(t*1.25)/math.sin(1.25);z=h-.52*(1-math.cos(t*1.25))/(1-math.cos(1.25))
                for e in range(q+1):
                    u=e/q;an=a0+(a1-a0)*u;sag=1-.055*math.sin(math.pi*u)*t
                    v.append((r*sag*math.cos(an),r*sag*math.sin(an),z-.03*math.sin(math.pi*u)*t*0))
            for j in range(n):
                for e in range(q): o=j*(q+1)+e;f.append((o,o+1,o+q+2,o+q+1))
            # valance
            bz=len(v)
            for e in range(q+1):
                x0,y0,z0=v[n*(q+1)+e];v+=[(x0,y0,z0),(x0*1.01,y0*1.01,z0-.17-.035*math.sin(math.pi*e/q))]
            for e in range(q): f.append((bz+2*e,bz+2*e+2,bz+2*e+3,bz+2*e+1))
            ob=add(mesh(v,f),mat(a if i%2 else b,.6,sheen=.2),smooth=True);s=ob.modifiers.new('s','SOLIDIFY');s.thickness=.012
        cyl(0,0,0,.2,.1,mat('#8d8f90',.8),n=20)
def mast(x,y,h=6.2,a='#e2362f',b='#f6f4ef',w=.62):
    n=9;T=.13
    def at(t,i): r=(w*(1-t)+T*t)/2*1.414;an=math.pi/4+i*math.pi/2;return (x+r*math.cos(an),y+r*math.sin(an),.12+h*t)
    box(x,y,0,w+.35,w+.35,.13,mat('#b9b6b0',.9,bump=.3),.03)
    for s in range(n):
        m=mat(a if s%2==0 else b,.45,.1);t0,t1=s/n,(s+1)/n
        for i in range(4):
            tube([at(t0,i),at(t1,i)],.027,m,6);tube([at(t1,i),at(t1,i+1)],.017,m,6);tube([at(t0,i),at(t1,i+1)],.013,m,6);tube([at(t0,i+1),at(t1,i)],.013,m,6)
    W=mat('#f4f4f2',.35);g=mat('#9aa0a4',.4,.6)
    for lv,k in ((.985,3),(.86,3)):
        for i in range(k):
            an=2*math.pi*i/k+.3+lv;rr=.27;box(x+rr*math.cos(an),y+rr*math.sin(an),.12+h*lv-.36,.055,.15,.62,W,.02,(0,0,an));tube([(x,y,h*lv),(x+rr*math.cos(an),y+rr*math.sin(an),h*lv)],.014,g,6)
    for z,an,rr in ((.68,-2.3,.19),(.6,-1.0,.15)):
        lathe([(0,0),(rr*.6,.02),(rr,.08),(rr,.11),(rr*.6,.045),(0,.025)],W,(x+.24*math.cos(an),y+.24*math.sin(an),h*z),(math.pi/2,0,an+math.pi/2))
    cyl(x,y,.12+h,.012,.5,g,n=8);ball(x,y,h+.64,.05,mat('#ff3b30',.3,emit=4),n=12)
    return (x,y,h+.64)
def taxi(x,y,rot,body='#f3f1ea',wing='#f59a1c',s=1):
    """An Accra taxi: any colour you like, with orange corners."""
    M=mat(body,.25,coat=.8);F=mat(wing,.28,coat=.8);G=mat('#1d2a33',.08,coat=1);K=mat('#1b1b1d',.8);C=mat('#d5d8da',.25,.9)
    with group((x,y,0),rot,s):
        L,W=2.7,1.3
        prof=[(-1.33,.32),(-1.35,.62),(-1.27,.74),(-.72,.82),(-.38,1.24),(.52,1.27),(.98,.86),(1.27,.8),(1.35,.6),(1.33,.32)]
        def side(pts,w,m,bv=.05): 
            k=len(pts);v=[(px,-w/2,pz) for px,pz in pts]+[(px,w/2,pz) for px,pz in pts]
            f=[tuple(range(k)),tuple(range(k,2*k))[::-1]]+[(i+k,(i+1)%k+k,(i+1)%k,i) for i in range(k)];return add(mesh(v,f),m,bevel=bv,seg=4)
        side(prof,W,M,.07)
        # orange corners
        side([(-1.365,.33),(-1.375,.62),(-1.28,.755),(-.76,.83),(-.72,.33)],W+.012,F,.07);side([(.76,.33),(.8,.9),(.98,.875),(1.285,.815),(1.37,.6),(1.36,.33)],W+.012,F,.07)
        # glass
        side([(-.6,.86),(-.33,1.19),(-.02,1.205),(-.02,.86)],W+.02,G,.015);side([(.05,.86),(.05,1.205),(.47,1.215),(.8,.89)],W+.02,G,.015)
        for a,b,z0,z1 in ((-.75,-.42,.86,1.2),(.95,.56,.9,1.22)):
            v=[(a,-.52,z0),(a,.52,z0),(b,.45,z1),(b,-.45,z1)];d=-.015 if a<0 else .015;add(mesh([(p[0]+d,p[1],p[2]+.012) for p in v],[(0,1,2,3)]),G)
        for px in (-.86,.86):
            for sy in (-1,1):
                cyl(px,sy*(W/2-.1),.27,.0001,.0001,K,n=6)
                lathe([(0,-.1),(.2,-.1),(.27,-.075),(.27,.075),(.2,.1),(0,.1)],K,(px,sy*(W/2-.06),.27),(math.pi/2,0,0),28);lathe([(0,0),(.15,0),(.15,.015),(.05,.035),(0,.035)],C,(px,sy*(W/2+.042),.27),(math.pi/2 if sy<0 else -math.pi/2,0,0),20)
        for sx,c,e in ((-1.36,'#fff6dc',.6),(1.355,'#d8261c',.3)):
            for sy in (-1,1): box(sx,sy*.44,.54,.04,.24,.12,mat(c,.2,emit=e),.02)
        for sx in (-1.38,1.38): box(sx,0,.32,.07,W-.06,.11,K,.03)
        box(-1.375,0,.47,.02,.34,.09,mat('#fdfdf8',.5),.01)
        box(.05,0,1.265,.17,.5,.13,mat('#ffd23f',.35,emit=.5),.03);[tube([(-.18,sy*(W/2+.06),.9),(-.5,sy*(W/2+.1),.93)],.045,F,8) for sy in (-1,1)]
def goat(x,y,rot,s=1,body='#f1ebe0',patch='#8a5a3a',horns=True):
    B=mat(body,.85,bump=.3,scale=25);P=mat(patch,.85,bump=.3,scale=25);D=mat('#2a211c',.6)
    with group((x,y,0),rot,s):
        ball(0,0,.44,.2,B,(1.55,.88,.92));ball(.12,0,.47,.195,P,(1.0,.9,.92))
        for sx in (-.2,.21):
            for sy in (-.09,.09): tube([(sx,sy,.38),(sx+.01,sy,.2),(sx,sy,.05)],.036,B,8,.026);cyl(sx,sy,0,.032,.06,D,n=10)
        tube([(-.24,0,.5),(-.36,0,.64),(-.42,0,.72)],.085,B,10,.065);ball(-.46,0,.76,.09,B,(1.25,.8,.88),(0,.45,0));ball(-.55,0,.7,.052,P,(1.1,.9,.85))
        for sy in (-1,1):
            ball(-.41,sy*.1,.77,.05,P,(.5,1.5,.6),(sy*.5,0,0));ball(-.505,sy*.063,.785,.013,D,n=8)
            if horns: tube([(-.42,sy*.035,.83),(-.38,sy*.05,.93),(-.29,sy*.065,.97)],.02,mat('#5b4a3a',.6),8,.007)
        tube([(.3,0,.5),(.37,0,.57),(.39,0,.52)],.025,P,6,.012);tube([(-.53,0,.66),(-.54,0,.57)],.014,B,6,.004)
def hen(x,y,rot,s=1,c='#c2592b'):
    B=mat(c,.8,bump=.4);W=mat('#6b2c17',.8);R_=mat('#e0291f',.5);Y=mat('#f0a92c',.5)
    with group((x,y,0),rot,s):
        ball(0,0,.17,.11,B,(1.3,.9,.95),(0,-.25,0));tube([(-.09,0,.2),(-.15,0,.29),(-.16,0,.33)],.05,B,8,.035);ball(-.165,0,.345,.042,B)
        for i in range(4): tube([(.1,0,.2),(.18+.01*i,(i-1.5)*.02,.29+.015*i),(.25,(i-1.5)*.04,.27+.02*i)],.018,W,6,.006)
        for i in range(3): ball(-.18+.022*i,0,.392,.016,R_,(1,.5,1.2),n=8)
        lathe([(.016,0),(0,.05)],Y,(-.2,0,.343),(0,-math.pi/2,0),8);ball(-.195,0,.315,.012,R_,n=8)
        for sy in (-1,1): tube([(0,sy*.04,.08),(0,sy*.04,.005),(-.05,sy*.045,.005)],.008,Y,6)
def crate(x,y,z,m,w=.42,d=.3,h=.24,rot=0):
    with group((x,y,z),rot):
        for i in range(3): 
            for sy in (-1,1): box(0,sy*d/2,i*h/3+.01,w,.02,h/3-.025,m,.006)
            for sx in (-1,1): box(sx*w/2,0,i*h/3+.01,.02,d,h/3-.025,m,.006)
        box(0,0,0,w,d,.02,m,.004);[box(sx*(w/2-.015),sy*(d/2-.015),0,.03,.03,h,m,.005) for sx in (-1,1) for sy in (-1,1)]
def string_lights(p,q,sag,n,on=True,cols=('#ffd98a',),strength=2.6,r=.045):
    pts=[tuple(p[i]+(q[i]-p[i])*t-(4*sag*t*(1-t) if i==2 else 0) for i in range(3)) for t in [j/16 for j in range(17)]]
    tube(pts,.009,mat('#2a2a2a',.7),6)
    for j in range(n):
        t=(j+.5)/n;P=[p[i]+(q[i]-p[i])*t-(4*sag*t*(1-t) if i==2 else 0) for i in range(3)];c=cols[j%len(cols)]
        ball(P[0],P[1],P[2]-.06,r,mat(c,.3,emit=strength if on else .15),(1,1,1.2),n=12);cyl(P[0],P[1],P[2]-.03,.02,.035,mat('#2a2a2a',.7),n=8)
def bunting(p,q,sag,n,cols,w=.17,h=.2):
    pts=[tuple(p[i]+(q[i]-p[i])*t-(4*sag*t*(1-t) if i==2 else 0) for i in range(3)) for t in [j/16 for j in range(17)]];tube(pts,.008,mat('#f5f5f0',.7),6)
    D=Vector((q[0]-p[0],q[1]-p[1],0)).normalized()
    for j in range(n):
        t=(j+.5)/n;P=Vector([p[i]+(q[i]-p[i])*t-(4*sag*t*(1-t) if i==2 else 0) for i in range(3)])
        v=[P-D*w/2,P+D*w/2,P+Vector((0,0,-h))+Vector((-D.y,D.x,0))*.03*(1 if j%2 else -1)]
        ob=add(mesh([tuple(a) for a in v],[(0,1,2)]),mat(cols[j%len(cols)],.7));s=ob.modifiers.new('s','SOLIDIFY');s.thickness=.008
