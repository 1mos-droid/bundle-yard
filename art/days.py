from kit import *
RED,GOLD,GREEN,INK='#d2152a','#fcc916','#0b7a43','#17171a'
FLAG=(RED,GOLD,GREEN)
def flag(x,y,z,w=1.1,h=.74,rot=0,wave=.07,seed=0):
    """The flag of Ghana, on a breeze."""
    with group((x,y,z),rot):
        n=24
        def P(u,v,o=0): return (u*w,wave*math.sin(u*6.5+seed)*u**.5+o,-v*h-.05*u*math.sin(u*3))
        for k,c in enumerate(FLAG):
            v=[];f=[]
            for i in range(n+1): v+=[P(i/n,k/3),P(i/n,(k+1)/3)]
            for i in range(n): f.append((2*i,2*i+1,2*i+3,2*i+2))
            ob=add(mesh(v,f),mat(c,.7),smooth=True);s=ob.modifiers.new('s','SOLIDIFY');s.thickness=.01
        for o in (-.012,.012): add(mesh([P(.5+a/w*.9,.5-b/h*.9,o) for a,b in star(h*.17)],[tuple(range(10))]),mat(INK,.6))
def flagpole(x,y,h=4.2,w=1.5,rot=.1,seed=0):
    cyl(x,y,0,.17,.12,mat('#d9d4ca',.8));cyl(x,y,0,.032,h,mat('#e9e9e6',.35,.3),.024,16);ball(x,y,h+.03,.06,mat(GOLD,.25,.6),n=14);flag(x+.03,y,h-.05,w,w*.67,rot,.09,seed)
def star3d(x,y,z,R_,m,rot=(math.pi/2,0,0),h=.08): return slab(star(R_),h,m,(x,y,z),rot,.012)
def swag(p,q,cols,n=12,sag=.28): bunting(p,q,sag,n,cols)
def confetti(cols,n=70,seed=1,area=(-4.4,4.8,-3.2,-.9)):
    R=random.Random(seed)
    for i in range(n): box(R.uniform(*area[:2]),R.uniform(*area[2:]),.004,.07,.035,.005,mat(cols[i%len(cols)],.5),.001,(R.uniform(-.2,.2),R.uniform(-.2,.2),R.random()*3),1)
def balloon(x,y,z,c,r=.23,tie=(0,0,0)):
    ball(x,y,z,r,mat(c,.18,coat=.6),(1,1,1.18));lathe([(.03,0),(0,.05)],mat(c,.3),(x,y,z-r*1.18-.04),n=10);tube([(x,y,z-r*1.2),((x+tie[0])/2+.05,(y+tie[1])/2,(z+tie[2])/2),tie],.005,mat('#f4f4f0',.6),4)
def firework(x,y,z,r,c,seed,c2=None,rays=34):
    R=random.Random(seed)
    for i in range(rays):
        u=2*(i+.5)/rays-1;a=i*2.39996+R.random()*.2;q=math.sqrt(1-u*u);d=Vector((q*math.cos(a),q*math.sin(a),u));L=r*R.uniform(.82,1.05)
        g=lambda t:(x+d.x*L*t,y+d.y*L*t,z+d.z*L*t-.16*r*t*t)
        tube([g(.28),g(.62),g(.9)],.011*r,mat(c,.4,emit=1.6),4,.028*r);p=g(1);ball(*p,.045*r,mat(c2 or c,.4,emit=3),n=8)
def drum(x,y,h,r,c,seed=0,tilt=0):
    W=mat('#7a4526',.55,bump=.3,scale=10,noise=.25);sk=mat('#f2e2c4',.7)
    with group((x,y,0),seed,1,(tilt,0)):
        lathe([(0,0),(r*.62,0),(r*.55,h*.18),(r*.62,h*.36),(r*.98,h*.62),(r,h*.86),(r*.93,h)],mat(c,.45,coat=.3));lathe([(r*.93,h),(r*.9,h+.03),(0,h+.035)],sk);lathe([(r*1.0,h*.93),(r*1.03,h*.96),(r*.97,h*1.0),(r*.9,h*.98)],W)
        for i in range(8):
            a=i*math.pi/4;cyl(r*1.02*math.cos(a),r*1.02*math.sin(a),h*.8,.022,.13,W,.014,10);tube([(r*.96*math.cos(a),r*.96*math.sin(a),h*.97),(r*1.04*math.cos(a+.39),r*1.04*math.sin(a+.39),h*.68),(r*.96*math.cos(a+.785),r*.96*math.sin(a+.785),h*.97)],.009,sk,4,smooth=False)
        lathe([(r*.6,h*.3),(r*.66,h*.34),(r*.62,h*.4)],mat(GOLD,.4))
def gift(x,y,w,h,c,rb,rot=0):
    with group((x,y,0),rot):
        box(0,0,0,w,w,h,mat(c,.45,coat=.2),.02);box(0,0,h-.04,w+.05,w+.05,.09,mat(c,.45,coat=.2),.02);r=mat(rb,.35,coat=.4)
        box(0,0,-.001,.08,w+.012,h+.055,r,.004);box(0,0,-.001,w+.012,.08,h+.055,r,.004)
        for a in (0,math.pi/2,math.pi,-math.pi/2): tube([(0,0,h+.06),(.13*math.cos(a+.3),.13*math.sin(a+.3),h+.2),(.2*math.cos(a),.2*math.sin(a),h+.12),(.12*math.cos(a-.3),.12*math.sin(a-.3),h+.07),(0,0,h+.06)],.022,r,6)
def lantern(x,y,z,c,s=1,hang=.5,power=6):
    M=mat('#d9a441',.3,.85);G=mat(c,.35,emit=2.6)
    with group((x,y,z),.3,s):
        tube([(0,0,.42),(0,0,.42+hang/s)],.008,M,4);lathe([(0,.42),(.03,.4),(.05,.36),(.16,.27),(.17,.25)],M,n=8,smooth=False);lathe([(.13,.25),(.17,.12),(.13,-.02)],G,n=8,smooth=False);lathe([(.14,-.02),(.15,-.05),(.07,-.1),(.02,-.18),(0,-.19)],M,n=8,smooth=False)
        for i in range(8):
            a=i*math.pi/4;tube([(.135*math.cos(a),.135*math.sin(a),.25),(.178*math.cos(a),.178*math.sin(a),.12),(.135*math.cos(a),.135*math.sin(a),-.02)],.009,M,4,smooth=False)
        light(0,0,.1,power,c,.12)
def crescent(x,y,z,R_,m):
    n=48;v=[];f=[];T=.09
    for i in range(n+1):
        t=math.radians(42+276*i/n);u=i/n;w=.46*math.sin(math.pi*u)**.8+.004
        o=(R_*math.cos(t),R_*math.sin(t));q=(o[0]+w*R_,o[1]*(1-.16*math.sin(math.pi*u)))
        for px,pz in (o,q): v+=[(px,-T,pz),(px,T,pz)]
    for i in range(n):
        b=4*i;f+=[(b,b+2,b+6,b+4),(b+1,b+5,b+7,b+3),(b,b+4,b+5,b+1),(b+2,b+3,b+7,b+6)]
    add(mesh(v,f),m,(x,y,z),(0,-.35,0))
def mosque(x,y,s=1):
    """Mud and timber, as at Larabanga."""
    W=mat('#f7f1e6',.9,bump=.5,scale=5);K=mat('#2b2623',.8);T=mat('#5a3a25',.8)
    with group((x,y,0),-.12,s):
        box(0,0,0,2.7,1.5,1.15,W,.12,seg=5)
        def cone(cx,cy,r,h,sticks=3):
            lathe([(0,0),(r,0),(r*.92,h*.3),(r*.6,h*.72),(r*.3,h*.95),(.0,h)],W,(cx,cy,0),n=24)
            for k in range(sticks):
                z=h*(.36+.19*k);rr=r*(1.0-.23*k)
                for i in range(6): a=i*math.pi/3+k*.5;tube([(cx+rr*.5*math.cos(a),cy+rr*.5*math.sin(a),z),(cx+(rr+.13)*math.cos(a),cy+(rr+.13)*math.sin(a),z)],.02,T,5)
        for cx in (-1.35,-.62,.62,1.35): cone(cx,-.75,.24,1.55,2)
        cone(-.1,.25,.62,2.7,4);cone(1.25,.5,.36,1.9,3)
        for cx in (-.98,.98): box(cx,-.79,.0,.3,.1,.62,K,.05)
        box(0,-.8,0,.5,.12,.82,K,.06)
        for i in range(11): box(-1.2+i*.24,-.775,.96,.1,.03,.1,K,.005,(0,math.pi/4,0))
def gate(x,y,s=1):
    """The Black Star Gate in Accra."""
    C=mat('#efe7d8',.8,bump=.15,scale=8);K=mat(INK,.35,coat=.5)
    with group((x,y,0),-.1,s):
        box(0,0,0,3.4,1.2,.12,mat('#cbbfae',.9),.03)
        for sx in (-1,1):
            for sy in (-.3,.3): box(sx*1.05,sy,.12,.5,.26,2.05,C,.02)
            box(sx*1.05,0,.12,.34,.5,2.05,mat('#d8ccb8',.85),.01)
        box(0,0,2.15,2.9,1.0,.2,C,.03);box(0,0,2.35,2.6,.86,.42,C,.03);box(0,-.45,2.42,2.2,.02,.28,mat('#d8ccb8',.8),.005)
        text('AD 1957',.24,K,(0,-.47,2.555),depth=.02);box(0,0,2.77,2.8,.96,.14,C,.02);box(0,0,2.91,.9,.6,.16,C,.02)
        for r in (0,math.pi/2): star3d(0 if not r else -.05,.05 if not r else 0,3.52,.55,K,(math.pi/2,0,r),.1)
def mausoleum(x,y,s=1):
    M=mat('#dcd9d2',.35,bump=.05,noise=.08,scale=3,coat=.3)
    with group((x,y,0),.15,s):
        lathe([(0,0),(2.0,0),(2.0,.1),(1.75,.1),(1.75,.2),(1.5,.2),(1.5,.3),(0,.3)],mat('#c9c4ba',.8),n=48)
        n=20
        for k in range(4):
            v=[];f=[]
            for i in range(n+1):
                t=i/n;z=.3+3.3*t;w=.34+.95*(1-t)**3.2;d=.34+.62*(1-t)**2.4
                v+=[(-w*.62,-d,z),(w*.62,-d,z),(w*.45,-d*.45,z),(-w*.45,-d*.45,z)]
            for i in range(n):
                for q in range(4): f.append((4*i+q,4*i+(q+1)%4,4*i+4+(q+1)%4,4*i+4+q))
            f.append((4*n,4*n+1,4*n+2,4*n+3));add(mesh(v,f),M,rot=(0,0,k*math.pi/2),bevel=.02)
            a=k*math.pi/2;box(1.02*math.sin(a)*1,-1.02*math.cos(a)*1,.3,.5,.1,1.05,mat('#2a2724',.6),.05,(0,0,a))
        box(0,0,3.6,.62,.62,.12,M,.02);star3d(0,.05,4.05,.36,mat(INK,.35,coat=.5),h=.1)
def paraglider(x,y,z,c1,c2,s=1,rot=.3):
    with group((x,y,z),rot,s,(.05,.12)):
        n=14
        for i in range(n):
            t0,t1=[-1.15+2.3*(i+q)/n for q in (0,1)];v=[]
            for t in (t0,t1):
                q=1-.45*abs(t/1.15)**2
                for yy,zz in ((-.34*q,0),(-.2*q,.1),(.1*q,.09),(.42*q,0)): v.append((1.35*math.sin(t),yy,.95*math.cos(t)+zz))
            add(mesh(v,[(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]),mat(c1 if (i//2)%2 else c2,.5),smooth=False)
        L=mat('#f4f1ea',.6)
        for t in (-1.05,-.7,-.35,0,.35,.7,1.05):
            for yy in (-.2,.25): tube([(1.35*math.sin(t),yy,.95*math.cos(t)),((.07 if t>0 else -.07),0,-.75)],.005,L,4,smooth=False)
        skin=mat('#6b4028',.6);suit=mat('#23324a',.7)
        ball(0,-.02,-.62,.085,mat(c1,.3,coat=.5),n=14);ball(0,0,-.84,.12,suit,(1,.8,1.35),n=14);box(0,.1,-1.0,.24,.2,.26,mat(c2,.6),.05)
        for sx in (-1,1): tube([(sx*.07,-.03,-.95),(sx*.08,-.3,-.96),(sx*.08,-.36,-1.16)],.045,suit,6);tube([(sx*.1,0,-.76),(sx*.2,-.05,-.6),(sx*.12,0,-.45)],.03,skin,6)
def lily(x,y,h=.55,seed=0,c='#fffdf6'):
    R=random.Random(seed);g=mat('#3e8a45',.6)
    for k in range(3):
        a=R.random()*6.28;tx,ty=x+.13*math.cos(a+k*2),y+.13*math.sin(a+k*2);H=h*R.uniform(.75,1.1);tube([(x,y,0),((x+tx)/2,(y+ty)/2,H*.6),(tx,ty,H)],.014,g,6)
        lathe([(.012,0),(.035,.06),(.065,.13),(.13,.19),(.12,.192),(.05,.13),(0,.05)],mat(c,.5),(tx,ty,H),(R.uniform(.3,.9),0,a),12);tube([(tx,ty,H+.05),(tx+.0,ty-.06,H+.17)],.012,mat('#f5b81d',.5),5)
        v=[];b=R.random()*6.28;v=[(x,y,.02),(x+.12*math.cos(b)-.04*math.sin(b),y+.12*math.sin(b)+.04*math.cos(b),.2),(x+.27*math.cos(b),y+.27*math.sin(b),.24),(x+.12*math.cos(b)+.04*math.sin(b),y+.12*math.sin(b)-.04*math.cos(b),.2)];add(mesh(v,[(0,1,2,3)]),g)
def cross(x,y,s=1):
    W=mat('#8a5a34',.75,bump=.4,scale=8,noise=.25);P=mat('#7b3fb0',.75);
    with group((x,y,0),-.12,s):
        lathe([(0,.32),(.5,.27),(.95,.1),(1.1,0)],mat('#6fae4c',.9,bump=.6,scale=9,noise=.25),n=32);box(0,0,.2,.2,.18,2.6,W,.025);box(0,0,1.95,1.45,.17,.2,W,.025)
        pts=[(-.72,2.2),(-.5,2.17),(-.25,1.92),(0,1.86),(.25,1.92),(.5,2.17),(.72,2.2)]
        for o in (0,.05,.1): tube([(px,-.13-o*.5,pz-o) for px,pz in pts],.05,P,8)
        for sx in (-1,1):
            v=[];f=[]
            for i in range(9): t=i/8;v+=[(sx*(.56+.03*math.sin(t*5)),-.14-.02*math.sin(t*7),2.18-1.0*t),(sx*(.78+.05*t),-.13+.03*math.sin(t*6),2.18-1.0*t)]
            for i in range(8): f.append((2*i,2*i+1,2*i+3,2*i+2))
            ob=add(mesh(v,f),P,smooth=True);q=ob.modifiers.new('s','SOLIDIFY');q.thickness=.015
def cone(x,y,s=1):
    O=mat('#ff5a1f',.5);W=mat('#fdfaf2',.5)
    with group((x,y,0),.3,s): box(0,0,0,.42,.42,.04,O,.015);lathe([(.155,.04),(.115,.23)],O);lathe([(.117,.23),(.085,.38)],W);lathe([(.085,.38),(.032,.64),(.0,.645)],O)
def hardhat(x,y,z,c,rot=0,s=1):
    M=mat(c,.3,coat=.6)
    with group((x,y,z),rot,s): lathe([(.2,.0),(.195,.08),(.16,.16),(.08,.205),(0,.21)],M,n=28);lathe([(0,.0),(.24,0),(.25,.012),(.2,.03)],M,n=28);box(-.02,0,.02,.34,.05,.2,M,.02);box(-.22,0,.0,.12,.26,.018,M,.008)
def wheelbarrow(x,y,rot,load):
    M=mat('#1f9d63',.4,coat=.4);K=mat('#222326',.7);W=mat('#c98f55',.6)
    with group((x,y,0),rot):
        v=[(-.32,-.22,.33),(.3,-.22,.33),(.3,.22,.33),(-.32,.22,.33),(-.55,-.36,.66),(.42,-.36,.62),(.42,.36,.62),(-.55,.36,.66)];ob=add(mesh(v,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]),M);q=ob.modifiers.new('s','SOLIDIFY');q.thickness=.025
        lathe([(.0,-.05),(.13,-.05),(.2,-.03),(.2,.03),(.13,.05),(0,.05)],K,(-.62,0,.2),(math.pi/2,0,0),24)
        for sy in (-1,1): tube([(-.62,sy*.09,.2),(.0,sy*.2,.31),(.95,sy*.29,.56)],.024,W,6);tube([(.32,sy*.22,.36),(.42,sy*.22,0)],.022,K,6);cyl(.9,sy*.285,.54,.032,.16,K,n=10,rot=(0,1.32,0))
        ball(-.06,0,.56,.4,mat(load,.95,bump=.9,scale=14,noise=.2),(1,.8,.42));tube([(.05,.05,.55),(.0,-.02,1.35)],.02,W,6);tube([(-.1,-.02,1.37),(.1,-.02,1.35)],.022,W,6)
def ladder(x,y,h,lean,rot=0,c='#ffc83d'):
    M=mat(c,.4,.1)
    with group((x,y,0),rot):
        for sx in (-.22,.22): tube([(sx,0,0),(sx*.85,lean,h)],.03,M,6)
        for i in range(1,int(h/.3)): t=i*.3/h;tube([(-.22*(1-.15*t),lean*t,h*t),(.22*(1-.15*t),lean*t,h*t)],.018,M,6)
def tools(x,y):
    W=mat('#c98f55',.6);K=mat('#5b6167',.35,.8)
    box(x,y,0,.62,.32,.3,mat('#e4312b',.4,coat=.4),.03);box(x,y,.3,.64,.34,.05,mat('#b71f1b',.4,coat=.4),.02);tube([(x-.17,y,.35),(x-.15,y,.47),(x+.15,y,.47),(x+.17,y,.35)],.02,K,6)
    with group((x-.62,y-.25,.05),.7): tube([(0,0,0),(.55,0,0)],.024,W,6);box(-.02,0,-.05,.09,.3,.1,K,.015)
    with group((x+.15,y-.42,.02),-.35): tube([(-.25,0,0),(.22,0,0)],.028,K,8);[box(sx*.28,0,-.02,.13,.13,.045,K,.015) for sx in (-1,1)]
def bookstand(x,y,s=1):
    W=mat('#8d5a34',.6,bump=.2,scale=9,noise=.2);P=mat('#fffaf0',.75);C=mat('#0b7a43',.5,coat=.3)
    with group((x,y,0),-.15,s):
        cyl(0,0,0,.42,.1,W);cyl(0,0,.1,.1,.75,W,.08);
        with group((0,0,.98),0,1,(.95,0)):
            for sx in (-1,1):
                box(sx*.47,0,-.05,.96,1.25,.05,C,.015);v=[];f=[];n=10
                for i in range(n+1):
                    t=i/n;z=.05+.1*math.sin(math.pi*min(1,t*1.15))**.7*(1-t*.5);v+=[(sx*.9*t,-.57,z),(sx*.9*t,.57,z)]
                for i in range(n): f.append((2*i,2*i+1,2*i+3,2*i+2))
                b=len(v);v+=[(p[0],p[1],0) for p in v];
                for i in range(n): f+=[(2*i,2*i+2,b+2*i+2,b+2*i),(2*i+1,2*i+3,b+2*i+3,b+2*i+1)]
                f.append((2*n,2*n+1,b+2*n+1,b+2*n));add(mesh(v,f),P)
                for k in range(9 if sx>0 else 6): box(sx*.48,(.38 if sx>0 else .1)-k*.1,.115,.58 if k%4!=3 else .36,.028,.012,mat('#6d675e',.8),.002,(0,sx*.06,0))
            slab(star(.17),.02,mat(INK,.4),(-.47,.36,.12));tube([(0,.6,.07),(.02,-.4,.1),(.05,-.85,-.05)],.022,mat(RED,.5),5)
def ballot(x,y,s=1):
    B=mat('#fdfaf2',.5);
    with group((x,y,0),.25,s): box(0,0,0,.72,.6,.68,mat('#dff0ff',.1,trans=.55),.03);[box((k%3-1)*.17,((k*7)%3-1)*.12,.02+.045*k,.24,.16,.012,B,.002,(.2,.1*k,k)) for k in range(9)];box(0,0,.68,.78,.66,.09,mat(GREEN,.4,coat=.3),.03);box(0,0,.765,.34,.05,.012,mat(INK,.6),.002);box(.02,0,.72,.26,.012,.3,B,.003,(0,.12,.05))
def scales(x,y,s=1):
    M=mat('#e0ac3a',.25,.9)
    with group((x,y,0),-.2,s):
        cyl(0,0,0,.34,.09,M);cyl(0,0,.09,.045,1.75,M,.035);ball(0,0,1.9,.08,M);tube([(-.72,0,1.66),(-.35,0,1.76),(0,0,1.74),(.35,0,1.76),(.72,0,1.66)],.03,M,8)
        for sx in (-1,1):
            for a in (0,2.09,4.19): tube([(sx*.72,0,1.66),(sx*.72+.27*math.cos(a),.27*math.sin(a),1.0)],.007,M,4)
            lathe([(0,-.1),(.17,-.07),(.29,0),(.3,.01),(.16,-.05),(0,-.08)],M,(sx*.72,0,1.0))
def maize(x,y,h=2.0,seed=0):
    R=random.Random(seed);G=[mat(c,.55,noise=.12,scale=3) for c in ('#4c9a3b','#66b04a')];tube([(x,y,0),(x+.02,y,h*.6),(x+R.uniform(-.08,.08),y,h)],.035,G[0],8,.018)
    for i in range(8):
        z=h*(.12+.1*i);a=i*2.6+R.random();L=R.uniform(.55,.8);v=[];f=[];n=9
        for k in range(n+1):
            t=k/n;r=L*t;zz=z+.42*math.sin(t*2.3)*L-.42*t*t*L;w=.06*math.sin(math.pi*min(1,t*.85+.15));dx,dy=-math.sin(a)*w,math.cos(a)*w;v+=[(x+r*math.cos(a)-dx,y+r*math.sin(a)-dy,zz+.02),(x+r*math.cos(a),y+r*math.sin(a),zz),(x+r*math.cos(a)+dx,y+r*math.sin(a)+dy,zz+.02)]
        for k in range(n): f+=[(3*k,3*k+1,3*k+4,3*k+3),(3*k+1,3*k+2,3*k+5,3*k+4)]
        add(mesh(v,f),G[i%2],smooth=True)
    for k in range(5): a=k*1.25;tube([(x,y,h),(x+.05*math.cos(a),y+.05*math.sin(a),h+.2),(x+.16*math.cos(a),y+.16*math.sin(a),h+.3)],.012,mat('#e3c469',.8),4)
    for z,a in ((h*.42,-1.2),(h*.55,-2.3)): corn(x+.1*math.cos(a),y+.1*math.sin(a),z,(-.45,0,a+math.pi/2),1.15)
def corn(x,y,z,rot,s=1):
    with group((x,y,z),rot[2],s,(rot[0],rot[1])):
        lathe([(0,0),(.05,.01),(.066,.1),(.06,.22),(.035,.31),(0,.33)],mat('#ffc526',.45,bump=1,scale=75));[lathe([(.0,-.02),(.062,.0),(.082,.09),(.055,.2),(.01,.24)],mat('#8fc25a',.7),rot=(0,0,a),arc=.22,n=10) for a in (0,2.1,4.2)]
def cocoa(x,y,s=1,seed=2):
    R=random.Random(seed);B=mat('#6f5140',.9,bump=.6,scale=12);G=[mat(c,.5,noise=.15,scale=3) for c in ('#2f7a38','#3f9142','#56a34a')]
    with group((x,y,0),0,s):
        br=[[(0,0,0),(.05,0,.9),(-.05,.0,1.7),(-.5,0,2.5)],[(-.02,0,1.3),(.35,.05,1.9),(.75,.1,2.4)],[(-.04,0,1.6),(.05,.3,2.2),(.1,.35,2.8)]]
        for b,r in zip(br,(.13,.085,.075)): tube(b,r,B,10,r*.55)
        for i in range(190):
            a=R.random()*6.28;e=R.uniform(-.35,1.3);r=R.uniform(.75,1.15);cx,cy,cz=.05+r*1.15*math.cos(a)*math.cos(e),.1+r*.95*math.sin(a)*math.cos(e),2.5+r*.72*math.sin(e)
            L=R.uniform(.45,.68);v=[(0,0,0),(.12,.4*L,.02),(.1,.75*L,-.03),(0,L,-.1),(-.1,.75*L,-.03),(-.12,.4*L,.02)];add(mesh(v,[(0,1,2,3,4,5)]),G[i%3],(cx,cy,cz),(R.uniform(-1.1,-.1),R.uniform(-.4,.4),a-math.pi/2))
        for z,a,c in ((.75,-1.3,'#e8871e'),(1.05,-2.1,'#d8421c'),(1.2,-.6,'#f0a92c'),(1.5,-1.6,'#e8871e'),(1.72,-2.6,'#d8421c')): pod(.14*math.cos(a),.14*math.sin(a),z,c)
def pod(x,y,z,c,rot=(0,0,0),s=1):
    m=mat(c,.45,noise=.2,scale=5);v=[];f=[];n=20;k=12
    for i in range(k+1):
        t=i/k;r=.115*math.sin(math.pi*t)**.75*(1.05-.35*t)
        for j in range(n): a=2*math.pi*j/n;q=r*(1+.1*math.cos(5*a));v.append((q*math.cos(a),q*math.sin(a),.02-.4*t))
    for i in range(k):
        for j in range(n): f.append((i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n))
    with group((x,y,z),rot[2],s,(rot[0],rot[1])): add(mesh(v,f),m,smooth=True)
def basket(x,y,fill,r=.34,h=.3,seed=0):
    R=random.Random(seed);W=mat('#c79a5b',.8,bump=1,scale=45,noise=.2);lathe([(0,0),(r*.72,0),(r*.95,h*.7),(r,h),(r*.93,h),(r*.86,h*.7),(0,h*.55)],W,(x,y,0));lathe([(r*.97,h-.03),(r*1.06,h),(r*.97,h+.03),(r*.9,h)],W,(x,y,0))
    for i in range(20): a=i*2.4;q=r*.8*math.sqrt(i/20);ball(x+q*math.cos(a),y+q*math.sin(a),h*.86+(1-(q/r)**2)*.16,fill[1],mat(fill[0][i%len(fill[0])],.35,coat=.3),n=14)
def tractor(x,y,rot,s=1,c='#1c6fd1'):
    M=mat(c,.3,coat=.6);K=mat('#1d1d1f',.85,bump=.3);Y=mat('#ffc526',.35,coat=.4);S_=mat('#b9bec2',.35,.8)
    def wheel(px,py,r,w):
        lathe([(0,-w/2),(r*.7,-w/2),(r*.97,-w*.4),(r,0),(r*.97,w*.4),(r*.7,w/2),(0,w/2)],K,(px,py,r),(math.pi/2,0,0),36)
        for i in range(16):
            a=i*math.pi/8;[box(px+r*math.cos(a),py+q*w*.24,r+r*math.sin(a)-.03,.075,w*.5,.06,K,.01,(0,-a,q*.5)) for q in (-1,1)]
        for q in (-1,1): lathe([(0,0),(r*.55,0),(r*.6,.02),(r*.52,.04),(r*.2,.02),(.0,.05)],Y,(px,py+q*w/2,r),(-q*math.pi/2,0,0),24)
    with group((x,y,0),rot,s):
        box(-.55,0,.55,1.25,.6,.55,M,.1,seg=5);box(-1.17,0,.6,.05,.5,.42,mat('#26282b',.5),.02);[box(-1.2,sy*.17,.86,.03,.12,.1,mat('#fff4d0',.2,emit=1),.02) for sy in (-1,1)]
        box(.42,0,.5,.95,.75,.3,M,.05);cyl(-.75,.16,1.08,.035,.55,S_,n=12)
        for sy in (-1,1): box(.55,sy*.5,1.02,.95,.3,.07,M,.03);wheel(.55,sy*.58,.55,.3);wheel(-.85,sy*.45,.32,.2)
        box(.6,0,.92,.42,.45,.1,K,.04);box(.8,0,1.0,.1,.45,.42,K,.04);tube([(.02,0,1.0),(.2,0,1.28)],.025,K,6);lathe([(.15,-.015),(.17,0),(.15,.015),(.13,0),(.15,-.015)],K,(.2,0,1.3),(0,.6,0),24)
        for sx,sy in ((.0,-.4),(.0,.4),(1.0,-.4),(1.0,.4)): tube([(sx,sy,.9),(sx+.02,sy,2.0)],.028,K,6)
        box(.5,0,2.0,1.3,1.0,.07,Y,.03)
def yam(x,y,z,rot,L=.5): ball(x,y,z,.11,mat('#8a6446',.95,bump=.9,scale=16,noise=.2),(L/.22,1,1),(0,0,rot))
def xmastree(x,y,s=1):
    G=[mat(c,.7,bump=.8,scale=14,noise=.3) for c in ('#1c6b3a','#26804a')];R=random.Random(4);C=['#ff3b3b','#ffd23f','#4fa8ff','#ff8ad1','#ffffff']
    with group((x,y,0),0,s):
        cyl(0,0,0,.12,.4,mat('#6f4a2f',.9));cyl(0,0,0,.34,.3,mat('#c8202c',.45,coat=.4),.4)
        for k in range(5):
            z=.35+.55*k;r=1.05-.19*k;n=40;v=[];f=[]
            for i in range(n): a=2*math.pi*i/n;q=r*(1+.1*math.cos(10*a));v.append((q*math.cos(a),q*math.sin(a),z-.07*math.cos(10*a)))
            v.append((0,0,z+.95-.06*k));v.append((0,0,z+.08))
            for i in range(n): f+=[(i,(i+1)%n,n),((i+1)%n,i,n+1)]
            add(mesh(v,f),G[k%2],smooth=False)
            for i in range(10): a=i*.628+.31*k;q=r*.97;ball(q*math.cos(a),q*math.sin(a),z-.02,.062,mat(C[(i+k)%5],.2,coat=.7,emit=1.2 if (i+k)%2 else 0),n=12)
        for r in (0,math.pi/2): star3d(0,.03 if not r else 0,3.55,.26,mat('#ffd23f',.3,emit=3),(math.pi/2,0,r),.06)
def wrap_palm(lean,h,turns=9,cols=('#ff4d4d','#ffd23f','#4fd17c','#5aa9ff')):
    n=54;P=[]
    for i in range(n):
        t=.05+.86*i/n;a=2*math.pi*turns*i/n;r=.17-.06*t;P.append((lean[0]*t**1.8+r*math.cos(a),lean[1]*t**1.8+r*math.sin(a),h*t))
    tube(P,.008,mat('#1f3d2a',.8),4);[ball(*p,.036,mat(cols[i%len(cols)],.3,emit=2.4),n=8) for i,p in enumerate(P)]
def wreath(x,y,z,r=.24):
    G=mat('#1f7a40',.8,bump=1,scale=30,noise=.3);[ball(x+r*math.cos(a),y,z+r*math.sin(a),.075,G,n=10) for a in [i*math.pi/9 for i in range(18)]];[ball(x+r*math.cos(a),y-.075,z+r*math.sin(a),.03,mat('#ff3b3b',.2,coat=.6),n=10) for a in [i*1.05 for i in range(6)]]
    for sx in (-1,1): tube([(x,y-.07,z-r),(x+sx*.12,y-.1,z-r+.07),(x+sx*.13,y-.1,z-r-.06),(x,y-.07,z-r)],.025,mat('#d2152a',.4),6)
def rosette(x,y,z,cols,r=.2):
    for i,c in enumerate(cols): lathe([(0,0),(r*(1-.28*i),0),(r*(1-.28*i),.02),(0,.03)],mat(c,.6),(x,y-.02*i,z),(math.pi/2,0,0),24,smooth=False)
    for sx in (-1,1): add(mesh([(x+sx*.02,y+.005,z-r*.7),(x+sx*.1,y+.005,z-r*.7),(x+sx*.17,y-.01,z-r*2.2),(x+sx*.06,y-.01,z-r*2.1)],[(0,1,2,3)]),mat(cols[0],.6))
