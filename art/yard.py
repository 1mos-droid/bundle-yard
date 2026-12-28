import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
from days import *
import argparse
NET={'mtn':dict(a='#ffc000',b='#fff8e6',deep='#1d1d1f'),'telecel':dict(a='#e4001f',b='#fff6f2',deep='#8c0014'),
     'bigtime':dict(a='#1d3f9e',b='#eef3ff',deep='#0d1f5c'),'at':dict(a='#2f62e6',b='#eef3ff',deep='#e2203a'),'other':dict(a='#0f8a55',b='#f3fbf3',deep='#0a4d31')}

def kiosk(N):
    A=mat(N['a'],.42,coat=.25,bump=.06,scale=40);D=mat(N['deep'],.45,coat=.2);W=mat('#fbf7ee',.6);wood=mat('#b9804c',.65,bump=.25,scale=9,noise=.2);dark=mat('#3a2c25',.8)
    w,d,h=3.5,1.9,2.25;z0=.16
    box(0,0,0,w+.5,d+.6,z0,mat('#cfc8bd',.9,bump=.3,noise=.08),.03)
    # walls, with an opening at the front
    box(0,d/2-.04,z0,w,.08,h,A,.01);box(-w/2+.04,0,z0,.08,d,h,A,.01);box(w/2-.04,0,z0,.08,d,h,A,.01)
    box(0,-d/2+.04,z0,w,.08,.92,A,.01);box(0,-d/2+.04,z0+1.92,w,.08,h-1.92,A,.01);box(-w/2+.2,-d/2+.04,z0,.4,.08,h,A,.01);box(w/2-.42,-d/2+.04,z0,.84,.08,h,A,.01)
    # ribs, like a shipping container
    for i in range(24):
        x=-w/2+.1+i*(w-.2)/23
        box(x,-d/2-.012,z0+.05,.07,.04,.8,A,.012)
    for i in range(12):
        y=-d/2+.1+i*(d-.2)/11
        for s in (-1,1): box(s*(w/2+.012),y,z0+.05,.04,.075,h-.1,A,.012)
    for sx in (-1,1): box(sx*(w/2),-d/2,z0,.1,.1,h,D,.015);box(sx*(w/2),d/2,z0,.1,.1,h,D,.015)
    box(0,-d/2,z0,w,.1,.09,D,.015);box(0,-d/2,z0+h-.06,w+.1,.12,.09,D,.015)
    # door
    box(w/2-.42,-d/2-.02,z0+.02,.6,.05,1.88,D,.02);box(w/2-.42,-d/2-.05,z0+1.05,.44,.02,.7,mat('#fbf7ee',.5),.02);ball(w/2-.64,-d/2-.07,z0+.95,.03,mat('#e8d9a0',.3,.9),n=12)
    for i,c in enumerate(('#ffc400','#e4001f','#17358f','#2f62e6')): box(w/2-.55+ (i%2)*.26,-d/2-.065,z0+1.42-(i//2)*.28,.2,.012,.22,mat(c,.4),.01)
    # inside
    box(0,d/2-.12,z0+.0,w-.2,.03,h-.05,mat('#fff0d2',.8),.0);box(-.2,0,z0,w-.3,d-.2,.02,dark,0)
    for k,zz in enumerate((1.12,1.5,1.86)):
        box(-.4,d/2-.28,z0+zz-.02,2.4,.28,.03,wood,.005);R=random.Random(k+3)
        x=-1.5
        while x<.72:
            ww=R.uniform(.1,.2);hh=R.uniform(.16,.27);c=R.choice(['#ffc400','#e4001f','#17358f','#2f62e6','#fbf7ee','#1f9d63','#ff8a3d']);box(x+ww/2,d/2-.3,z0+zz+.01,ww,.12,hh,mat(c,.5),.012);x+=ww+R.uniform(.02,.06)
    light(-.4,-.15,z0+2.02,42,'#ffd9a0',.18);light(-1.1,0,z0+1.9,16,'#ffd9a0',.12);light(.4,0,z0+1.9,16,'#ffd9a0',.12)
    # counter
    box(-.42,-d/2-.17,z0+.9,2.5,.52,.07,wood,.02)
    for x in (-1.45,.6): tube([(x,-d/2-.02,z0+.55),(x,-d/2-.32,z0+.88)],.022,D,6)
    for i,x in enumerate((-1.2,-.98,-.76)):
        box(x,-d/2-.2,z0+.97,.13,.02,.25,mat('#17181a',.2,coat=1),.02,(-.25,0,0));box(x,-d/2-.213,z0+.985,.11,.012,.22,mat(('#ffc400','#e4001f','#2f62e6')[i],.2,emit=.7),.012,(-.25,0,0))
    cyl(.42,-d/2-.18,z0+.97,.075,.17,mat('#e9f3f1',.1,trans=.6),n=20);[ball(.42+.03*math.cos(a),-d/2-.18+.03*math.sin(a),z0+1.02+.03*a/3,.028,mat(c,.4),n=10) for a,c in ((0,'#e4001f'),(2,'#ffc400'),(4,'#1f9d63'),(5.5,'#ff8a3d'))]
    # awning, in stripes
    n=9;aw=2.75
    for i in range(n):
        x0=-.42-aw/2+i*aw/n;m=mat(N['a'] if i%2 else N['b'],.65)
        v=[];f=[];k=8
        for j in range(k+1):
            t=j/k;yy=-d/2-.02-1.0*t;zz=z0+2.12-.46*t-.1*math.sin(math.pi*t)*-.4;v+=[(x0,yy,zz),(x0+aw/n,yy,zz)]
        e=[(x0+aw/n*q/8,-d/2-1.03,z0+1.66-.13-.075*math.sin(math.pi*q/8)) for q in range(9)]
        b=len(v)
        for q in range(9): v+=[(x0+aw/n*q/8,-d/2-1.02,z0+1.66),e[q]]
        for j in range(k): f.append((2*j,2*j+1,2*j+3,2*j+2))
        for q in range(8): f.append((b+2*q,b+2*q+2,b+2*q+3,b+2*q+1))
        ob=add(mesh(v,f),m);s=ob.modifiers.new('s','SOLIDIFY');s.thickness=.016
    for x in (-.42-aw/2+.04,-.42+aw/2-.04): tube([(x,-d/2,z0+1.5),(x,-d/2-1.0,z0+1.66)],.017,mat('#d8dadb',.3,.9),6)
    # roof and its sign
    corrugated(w+.5,d+.55,mat('#c9ced1',.38,.75,bump=.05),(0,0,z0+h+.09),(.07,0,0),24,.03)
    box(0,-d/2+.1,z0+h+.17,3.1,.09,.62,D,.05);box(0,-d/2+.05,z0+h+.215,3.0,.03,.53,W,.035)
    for x in (-1.2,1.2): tube([(x,-d/2+.15,z0+h+.7),(x,.3,z0+h+.1)],.018,mat('#8d9296',.4,.8),6)
    # gas-pipe lamp over the counter
    for x in (-1.3,.45): tube([(x,-d/2,z0+h+.12),(x,-d/2-.3,z0+h+.24),(x,-d/2-.42,z0+h+.14)],.014,D,6)

def bale(x,y,z,N,rot=0,s=1,alt=False,seed=0):
    """A bundle: a wrapped block tied with rope, and a tag."""
    c=N['b'] if alt else N['a'];M=mat(c,.55,bump=.35,scale=5);rope=mat('#c99a5b' if not alt else N['a'],.8,bump=.6,scale=60)
    with group((x,y,z),rot,s):
        w,d,h=.62,.46,.36
        ob=box(0,0,0,w,d,h,M,.075,seg=5)
        for q in (-.15,.15):
            tube([(q,-d/2-.012,.05),(q,-d/2-.012,h-.05),(q,-d/2+.05,h+.012),(q,d/2-.05,h+.012),(q,d/2+.012,h-.05),(q,d/2+.012,.05)],.017,rope,8,smooth=False)
        tube([(-w/2-.012,0,.05),(-w/2-.012,0,h-.05),(-w/2+.05,0,h+.014),(w/2-.05,0,h+.014),(w/2+.012,0,h-.05),(w/2+.012,0,.05)],.017,rope,8,smooth=False)
        for a in (.6,2.4): tube([(0.15,0,h+.02),(.15+.09*math.cos(a),.09*math.sin(a),h+.1),(.15+.15*math.cos(a+.5),.15*math.sin(a+.5),h+.02)],.012,rope,6)
# position of each bundle in the order they arrive: back row first, then up
def pile(N,level):
    P=[(0,0,0,.1,0),(.72,.06,0,-.12,1),(-.7,.1,0,.18,1),(.36,.05,.37,.05,0),(-.34,.08,.37,-.12,0),(1.42,.0,0,.2,0),(0.0,.06,.74,.12,1),(1.06,.04,.37,-.1,1),(-1.38,.16,0,-.1,0),(.7,.05,.74,.02,0),(-1.02,.12,.37,.1,1),(.34,.06,1.11,-.08,0)]
    n={0:0,1:1,2:3,3:5,4:8,5:12}[level]
    for i,(x,y,z,r,a) in enumerate(P[:n]): bale(x,y,z,N,r,1,a)

PAL={'newyear':dict(a='#ff3f7d',b='#fff6e6',deep='#4d2fb3',page='#1d1750'),
 'constitution':dict(a='#f3b32a',b='#fff8e8',deep='#0e4a5c',page='#1f8195'),
 'independence':dict(a='#d2152a',b='#fcc916',deep='#17171a',page='#0c8f4e'),
 'eid':dict(a='#1fa38f',b='#fff3d6',deep='#0b3c4a',page='#17405f'),
 'easter':dict(a='#ffd34d',b='#fffaf0',deep='#6a37a6',page='#b48ae6'),
 'mayday':dict(a='#1c6fd1',b='#fff8ea',deep='#14315c',page='#ff7a35'),
 'republic':dict(a='#fcc916',b='#fff8e8',deep='#17171a',page='#d2203a'),
 'founders':dict(a='#0b7a43',b='#fff3dc',deep='#17171a',page='#e08a4a'),
 'farmers':dict(a='#e2472b',b='#fff6e2',deep='#7a3b1a',page='#9ccb4b'),
 'christmas':dict(a='#d2202c',b='#fff8ee',deep='#7d1018',page='#0f6a45')}
PILE=(.35,-2.35,0)
CROP=(.34,.78,.05,.41)
DARK={'newyear','eid','christmas'}
def yard(N,day='plain'):
    dark=day in DARK;kiosk(N)
    if dark:
        for x in (-1.0,0,1.0): light(x,-1.75,3.15,15,'#ffe2b0',.15);tube([(x,-.85,3.3),(x,-1.2,3.42),(x,-1.38,3.36)],.014,mat('#26262a',.5),6);lathe([(.0,.07),(.03,.06),(.09,0)],mat('#26262a',.5),(x,-1.42,3.28),n=14)
        light(-2.6,-2.6,2.6,60,'#ffcf94',.5);light(2.4,-3.2,2.4,55,'#ffcf94',.5)
    tip=mast(-3.0,1.3,4.7,'#e2362f','#f6f4ef')
    if day not in ('independence','founders','eid','farmers'): palm(2.75,.9,4.1,(.75,.1),4);palm(3.65,1.5,3.1,(.75,.25),7,.9)
    bush(-2.05,1.0,.42,3,'#ff5d8f');bush(2.25,1.05,.42,8,'#ff5d8f' if day!='eid' else None);bush(4.55,1.4,.38,11)
    R=random.Random(5)
    for x,y,s in ((-2.35,.9,1.2),(2.2,.65,1.3),(3.0,.3,1),(4.1,.9,1.2),(-3.8,.6,1.1),(-4.2,-1.2,.9),(4.55,-.9,1),(1.9,-1.1,.7),(-1.9,-.9,.7)): tuft(x,y,s,R.randrange(99))
    for x,y,r in ((-4.0,-.2,.16),(4.6,-1.9,.13),(4.75,-1.7,.08),(-3.95,.02,.09)): stone(x,y,r,int(x*10))
    goat(-1.5,-3.0,-.4,.9)
    if day not in ('farmers','constitution'): taxi(3.05,-1.35,.42,'#fbf9f3','#f58a1c',.92)
    if day in ('plain','newyear','easter','republic','christmas','independence','constitution','founders'):
        umbrella(-2.55,-1.35,N['a'],N['b'],2.3,1.12)
        box(-2.55,-1.35,.62,.72,.72,.045,mat('#fbf7ee',.5),.02);[tube([(-2.55+sx*.29,-1.35+sy*.29,.62),(-2.55+sx*.33,-1.35+sy*.33,0)],.022,mat('#fbf7ee',.5),6) for sx in (-1,1) for sy in (-1,1)]
        box(-2.7,-1.5,.668,.14,.24,.015,mat('#17181a',.2,coat=1),.012,(0,0,.3));cyl(-2.36,-1.3,.665,.04,.13,mat('#ff8a3d',.2,coat=1),n=16)
        chair(-3.2,-1.55,-1.9+math.pi,mat('#1f9d63',.45,coat=.3));chair(-1.95,-1.75,2.4+math.pi/2+1.6,mat('#2f62e6' if N['a']!='#2f62e6' else '#ffc400',.45,coat=.3))
    if day not in ('eid','mayday'): hen(-3.75,-2.35,2.6);hen(-3.4,-2.7,.7,.9,'#f3ede0')
    roofL,roofR,top=(-1.85,-1.12,2.62),(1.85,-1.12,2.62),(-3.0,1.2,4.2);far=(3.45,.9,3.3)
    if day=='newyear':
        firework(-.9,3.2,4.45,1.0,'#ffd23f',1,'#ffffff');firework(1.25,3.6,4.0,.72,'#ff5d9a',2,'#ffd23f');firework(-4.5,3,3.5,.6,'#5ad1ff',3,'#ffffff',26);firework(2.5,4,4.95,.55,'#8dff9a',5,'#ffffff',26)
        string_lights(top,roofL,.35,10);string_lights(roofR,far,.35,8);string_lights(roofL,roofR,.22,14,cols=('#ffd98a','#ff7ab0','#7ad7ff'))
        for i,(x,y,z,c) in enumerate(((1.35,-1.95,1.7,'#ffd23f'),(1.62,-1.8,2.05,'#ff3f7d'),(1.95,-1.95,1.72,'#6a5cff'))): balloon(x-.05,y,z,c,.2,(1.62,-1.75,.0))
        confetti(('#ffd23f','#ff3f7d','#5ad1ff','#ffffff','#8dff9a'),110)
    if day=='constitution':
        bookstand(3.0,-1.55,1.5);scales(4.45,-1.0,.95);swag(top,roofL,FLAG,11);swag(roofR,far,FLAG,8);ballot(-3.75,-2.95,.72)
    if day in ('independence','republic'):
        swag(top,roofL,FLAG,12);swag(roofL,roofR,FLAG+(INK,),16,.2)
    if day=='independence':
        gate(3.6,1.6,.98);flagpole(-3.95,.6,3.7,1.25,.15);swag(roofR,(4.7,1.2,3.0),FLAG,10);[flagpole(x,y,1.0,.42,.2,i) for i,(x,y) in enumerate(((-4.3,-2.2),(4.4,-2.45),(4.0,-2.75)))]
    if day=='republic':
        drum(-3.95,-2.95,.95,.3,RED,.2);drum(-3.25,-3.1,.7,.26,GREEN,.8);drum(4.1,-2.65,.85,.29,GREEN,.4);drum(4.65,-2.45,.6,.24,GOLD,.1)
        swag(roofR,far,FLAG,9);flagpole(4.35,.4,3.4,1.0,-.1);[rosette(x,-1.18,2.83,FLAG,.17) for x in (-1.62,1.62)]
    if day=='founders':
        mausoleum(3.7,2.0,1.0);swag(top,roofL,(INK,GOLD,GREEN,RED),11);flagpole(-3.95,.6,3.5,1.15,.15);[lily(x,y,.42,i,'#ffcf3f') for i,(x,y) in enumerate(((2.3,.1),(4.9,.2),(5.1,.5)))]
    if day=='eid':
        mosque(3.75,1.7,1.08);crescent(.3,3.0,4.35,.72,mat('#ffe3a0',.35,emit=2.2));[star3d(x,3.0,z,r,mat('#ffe9b5',.3,emit=3),h=.05) for x,z,r in ((1.55,4.75,.12),(1.75,4.0,.08),(-1.45,4.3,.1),(-4.2,4.4,.08),(2.6,4.85,.07),(4.4,4.6,.1))]
        string_lights(top,roofL,.3,9);string_lights(roofR,(3.6,1.5,2.95),.3,8)
        for i,(x,z,c) in enumerate(((-1.75,1.75,'#ff9d3c'),(1.62,1.72,'#ffc24d'))): lantern(x,-1.35,z,c,1.1,.75)
        tube([(-1.75,-1.0,2.62),(-1.75,-1.35,2.62)],.015,mat('#d9a441',.3,.8),6);tube([(1.62,-1.0,2.62),(1.62,-1.35,2.62)],.015,mat('#d9a441',.3,.8),6)
        with group((-3.0,-1.75,0),.12):
            box(0,0,0,2.1,1.35,.025,mat('#b3243a',.95,bump=.6,scale=60),.01);box(0,0,.012,1.85,1.12,.018,mat('#f0c25a',.95),.005);box(0,0,.018,1.7,.98,.018,mat('#14606a',.95,bump=.6,scale=60),.005);slab(star(.3,8,.7),.012,mat('#f0c25a',.9),(0,0,.034),bevel=.002)
            for x,y,c in ((-.72,.3,'#e2562b'),(.72,.32,'#f0c25a'),(-.66,-.36,'#1fa38f')): box(x,y,.036,.44,.38,.15,mat(c,.9,bump=.3),.07,(0,0,x),5)
            lathe([(0,0),(.2,0),(.3,.03),(.31,.045),(.2,.02),(0,.02)],mat('#e3b04b',.25,.9),(0,0,.045));[ball(.1*math.cos(i*1.1)*(1+i%2),.1*math.sin(i*1.1)*(1+i%2),.1+.02*(i%3),.04,mat('#5a2a17',.35,coat=.4),(1.4,1,1),(0,0,i),n=10) for i in range(11)]
            lathe([(0,0),(.07,0),(.1,.07),(.085,.16),(.035,.22),(.03,.26),(0,.3)],mat('#e3b04b',.2,.9),(.5,-.22,.045));[cyl(.28+.15*i,-.4,.045,.032,.075,mat('#bfeee2',.1,trans=.6),.038,14) for i in range(2)]
        for x,y,c in ((-4.25,-2.75,'#ff9d3c'),(4.4,-2.45,'#ffc24d')): lantern(x,y,.19,c,1.0,.02,5)
    if day=='easter':
        cross(4.75,-.15,.85);paraglider(-.75,2.6,4.55,'#ff5d5d','#fff6e6',.82,.35);paraglider(1.45,4.5,4.35,'#1fa38f','#ffd34d',.6,-.3);paraglider(-4.35,3.4,4.2,'#ff8a3d','#fff6e6',.55,.5)
        [lily(x,y,.48,i) for i,(x,y) in enumerate(((-4.3,-2.95),(-4.05,-3.1),(-3.95,-2.8),(4.35,-2.4),(4.65,-2.2),(4.1,-2.65),(2.0,-.95)))];swag(top,roofL,('#fffaf0','#ffd34d','#7b3fb0'),11);swag(roofR,far,('#fffaf0','#ffd34d','#7b3fb0'),8)
    if day=='mayday':
        ladder(-1.55,-1.3,2.75,.42,.12);wheelbarrow(-2.95,-1.75,.25,'#c9814f');tools(-3.55,-2.95);[cone(x,y,s) for x,y,s in ((-4.35,-2.1,1),(4.25,-2.45,1),(4.6,-2.1,.85))]
        hardhat(-1.62,-1.1,2.66,'#ffc83d',.5);hardhat(.1,-1.38,1.13,'#ffc83d',1.9);
        swag(top,roofL,('#ffd23f','#ffffff','#1c6fd1'),11);swag(roofR,far,('#ffd23f','#ffffff','#1c6fd1'),8)
        [box(-4.3+.44*(i%2)+.1*(i//2),-.95,.16*(i//2),.42,.2,.15,mat('#c0562f',.9,bump=.4),.012) for i in range(6)]
    if day=='farmers':
        tractor(3.1,-1.25,.38,.95);cocoa(3.6,1.4,1.12);[maize(x,y,h,i) for i,(x,y,h) in enumerate(((-4.4,.3,2.0),(-3.85,.75,2.3),(-4.55,.95,2.4),(-3.35,.2,1.9),(-2.55,.5,2.15),(-4.0,-.3,1.75)))]
        basket(-3.0,-1.85,(('#e8321f','#f04a2a'),.085),.4,.32);basket(-2.15,-1.65,(('#ff9d2e','#ffb03b'),.095),.38,.3);basket(-3.75,-1.55,(('#4f9a3a','#7ab648','#d8c23a'),.1),.36,.34)
        [yam(-2.75+dx,-2.55+dy,z,r) for dx,dy,z,r in ((0,0,.11,.1),(.05,.24,.11,-.05),(.02,.12,.29,.05))]
        [pod(x,y,.13,c,(math.pi/2,0,r),1.1) for x,y,c,r in ((4.55,-2.3,'#e8871e',.3),(4.85,-2.15,'#d8421c',1.2),(4.7,-2.55,'#f0a92c',2.2))];swag(top,roofL,('#ffc526','#fff6e2','#e2472b'),11)
    if day=='christmas':
        xmastree(-4.0,-.35,.82);
        with group((2.75,.9,0)): wrap_palm((.75,.1),4.1)
        string_lights(top,roofL,.35,12,cols=('#ff4d4d','#ffd23f','#4fd17c','#5aa9ff'));string_lights(roofR,far,.35,9,cols=('#ff4d4d','#ffd23f','#4fd17c','#5aa9ff'));string_lights(roofL,roofR,.2,18,cols=('#ff4d4d','#ffd23f','#4fd17c','#5aa9ff'))
        [gift(*g) for g in ((-4.15,-2.15,.5,.42,'#ffd23f','#d2152a',.2),(-3.75,-2.75,.4,.32,'#2f7fe6','#ffffff',-.3),(4.2,-2.6,.48,.4,'#d2152a','#ffd23f',.3),(4.7,-2.25,.34,.55,'#ffffff','#1c8a4a',-.2))]
        wreath(1.33,-1.05,1.1);[star3d(tip[0],tip[1]+q*.0,tip[2]+.12,.34,mat('#ffd23f',.3,emit=1.8),(math.pi/2,0,r)) for q,r in ((0,0),(1,math.pi/2))]

VIEW={'yard':((.25,-.2,2.2),22.6,12.5,-9,72,(1800,1200)),'road':((0,-.6,1.72),60,7,0,150,(2000,900)),'taxi':((0,-3.0,1.05),60,7,0,150,(560,430)),
 'store':((-.05,-.3,1.42),20,9,0,102,(1200,960)),'code':((.12,0,1.2),16,14,-24,142,(800,720)),'home':((.12,-.1,1.17),16,14,-24,140,(800,720)),'ride':((-.1,0,1.0),16,14,-24,118,(800,720)),'goat':((.12,0,.62),12,12,-22,100,(900,720))}
def camera(kind):
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);bpy.context.scene.collection.objects.link(o);bpy.context.scene.camera=o
    look,dist,el,az,c.lens,_=VIEW[kind];look=Vector(look)
    if kind in ('road','taxi'): c.type='ORTHO';c.ortho_scale=14.6 if kind=='road' else 14.6*560/2000
    e,a=math.radians(el),math.radians(az)
    o.location=look+Vector((dist*math.cos(e)*math.sin(a),-dist*math.cos(e)*math.cos(a),dist*math.sin(e)));o.rotation_euler=(look-o.location).to_track_quat('-Z','Y').to_euler();return o
def phone(x,y,h=2.7,rot=0,c='#17181b',screen='#fffdf7'):
    """A telephone as tall as a door. Its screen faces the viewer."""
    w=h*.5
    with group((x,y,0),rot,1,(-.1,0)):
        slab(rounded(w,h,h*.075),.17,mat(c,.25,.3,coat=.8),(0,.085,h/2),(math.pi/2,0,0),.035);slab(rounded(w*.92,h*.955,h*.055),.012,mat(screen,.25,emit=.35),(0,-.083,h/2),(math.pi/2,0,0),.003)
        slab(rounded(w*.26,.055,.027),.012,mat(c,.3),(0,-.094,h*.945),(math.pi/2,0,0),.002)
        for i in range(4): box(w*.24+i*.05,-.1,h*.9,.032,.012,.03+.026*i,mat(c,.4),.004)
        yield_=(w,h);return yield_
def on_phone(x,y,h,rot):
    return group((x,y,0),rot,1,(-.1,0))
def tick(x,z,r,c='#0f8a55'):
    lathe([(0,0),(r,0),(r,.03),(0,.03)],mat(c,.35,emit=.25),(x,-.1,z),(math.pi/2,0,0),40);tube([(x-r*.45,-.145,z+.0),(x-r*.1,-.145,z-r*.36),(x+r*.5,-.145,z+r*.38)],r*.12,mat('#ffffff',.4,emit=.4),8,smooth=False)
def rack(N,n=3):
    """Bundles tied to the roof of a taxi."""
    m=mat('#c8ccd0',.3,.9);[tube([(sx,-.5,1.3),(sx,.5,1.3)],.018,m,6) for sx in (-.35,0,.42)];[tube([(-.4,sy,1.3),(.47,sy,1.3)],.018,m,6) for sy in (-.5,.5)]
    P=[(-.2,-.02,1.32,0,0),(.38,.03,1.32,.05,1),(.08,0,1.67,-.06,0)];[bale(x,y,z,N,r,.95,a) for x,y,z,r,a in P[:n]]
def scene(kind,N):
    if kind=='road':
        with group((-4.75,.5,0)): kiosk(NET['other'])
        palm(-5.7,2.3,4.3,(.25,.1),4,.9);palm(3.4,1.6,3.6,(-.6,.2),7,.95);mast(-2.2,2.4,3.5,'#e2362f','#f6f4ef')
        phone(5.2,.2,3.1,0)
        with on_phone(5.2,.2,3.1,0): box(0,-.095,.5,1.0,.012,.24,mat('#0f8a55',.4),.004);box(0,-.095,.3,1.0,.012,.1,mat('#dcebe2',.5),.004);box(-.2,-.095,2.38,.6,.012,.14,mat('#17181b',.5),.004);box(-.25,-.095,2.2,.5,.012,.07,mat('#c9cfca',.5),.004)
        bush(3.95,.9,.42,8,'#ff5d8f');bush(6.55,.8,.4,3);bush(-2.45,.9,.4,3,'#ff5d8f');[tuft(x,y,1.2,i) for i,(x,y) in enumerate(((-6.9,-.8),(-1.6,.4),(-.4,1.0),(1.2,.6),(2.3,.2),(4.1,-.3),(6.6,-.4)))];[stone(x,y,r,i) for i,(x,y,r) in enumerate(((.4,.7,.15),(2.9,.6,.1),(-1.1,-.1,.09)))]
        goat(1.6,.35,.5,.95);hen(-.7,.1,2.6)
    if kind=='taxi':
        with group((0,-3.0,0),math.pi): taxi(0,0,0);rack(N)
    if kind=='store': kiosk(N);bush(-2.35,.4,.4,3,'#ff5d8f');bush(2.3,.3,.38,8);tuft(-2.0,-.8,1.1,2);tuft(2.15,-.7,1.1,5);stool(-1.55,-1.95,mat('#ffc83d',.45,coat=.3));bale(1.55,-1.75,0,NET['mtn'],.15);bale(1.6,-1.72,.37,NET['telecel'],-.08,.95)
    if kind=='code':
        phone(-.25,.2,2.5,.1)
        with on_phone(-.25,.2,2.5,.1): tick(0,1.72,.27);box(0,-.095,1.14,.7,.012,.13,mat('#17181b',.5),.004);box(0,-.095,.98,.5,.012,.07,mat('#c9cfca',.5),.004);box(0,-.095,.36,.92,.012,.24,mat('#ffc400',.4),.004)
        with group((.86,-.62,0),-.12,1,(-.16,0)):
            v=[];n=9
            for i in range(n+1): v.append((-.42+.84*i/n,.05 if i%2 else 0))
            pts=v+[(.42,1.32),(-.42,1.32)];slab(pts,.02,mat('#fffdf6',.7),(0,0,0),(math.pi/2,0,0),.003)
            for i,(w,h,z) in enumerate(((.5,.12,1.08),(.62,.045,.94),(.62,.045,.85),(.62,.045,.76))): box(0,-.026,z,w,.01,h,mat('#17181b' if i==0 else '#b9b4a8',.6),.002)
            R=random.Random(7);x=-.3
            while x<.28: q=R.choice((.02,.035,.05));box(x+q/2,-.026,.2,q,.01,.36,mat('#17181b',.6),0);x+=q+R.choice((.02,.03))
    if kind=='ride':
        with group((.05,0,0),-.32+math.pi): taxi(0,0,0,s=1);rack(NET['mtn'])
        [ball(-1.75-.24*i,.1*(-1)**i,.12+.05*i,.15-.035*i,mat('#fff6e4',.95),n=14) for i in range(3)]
    if kind=='home':
        phone(-.45,.35,2.5,.1)
        with on_phone(-.45,.35,2.5,.1):
            for i in range(4): slab(rounded(.15,.22+.2*i,.03),.03,mat('#0f8a55',.35,emit=.25),(-.33+.22*i,-.09,1.12+.1*i),(math.pi/2,0,0),.004)
            box(0,-.095,.78,.7,.012,.12,mat('#17181b',.5),.004)
        with group((.62,-.55,0)): [bale(x,y,z,NET[n],r,1,a) for x,y,z,n,r,a in ((-.36,0,0,'mtn',.1,0),(.36,.05,0,'telecel',-.12,0),(0,.02,.37,'at',.06,0))]
    if kind=='goat':
        goat(.35,0,-.15,1.75);W=mat('#17181b',.6)
        tube([(-.62,-.13,1.13),(-.72,-.16,.85),(-.95,-.2,.35),(-1.15,-.35,.03),(-.6,-.62,.03),(.1,-.7,.03),(.5,-.5,.03),(.9,-.75,.03),(1.35,-.62,.03),(1.62,-.5,.05)],.028,W,8);box(1.74,-.46,.0,.24,.17,.12,W,.03,(0,0,.3));[tube([(1.84,-.43+q,.06),(1.97,-.39+q,.06)],.014,mat('#c9a24a',.3,.9),6) for q in (-.045,.045)];tube([(-.62,-.13,1.13),(-.6,-.2,1.05)],.03,W,6);tuft(-.9,.4,1.5,2);tuft(1.4,.4,1.3,5);stone(1.25,-.25,.12,3);hen(-1.35,-.75,.6,1.25)
def lights(sun=3.8,sky=1.05,color='#fff1da',skycol='#f3f4ff',angle=5,az=-38,el=42):
    s=bpy.data.lights.new('sun','SUN');s.energy=sun;s.color=lin(color)[:3];s.angle=math.radians(angle)
    o=bpy.data.objects.new('sun',s);bpy.context.scene.collection.objects.link(o);e,a=math.radians(el),math.radians(az)
    o.rotation_euler=(-Vector((math.cos(e)*math.sin(a),-math.cos(e)*math.cos(a),math.sin(e)))).to_track_quat('-Z','Y').to_euler()
    w=bpy.data.worlds.new('w');w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=lin(skycol);w.node_tree.nodes['Background'].inputs[1].default_value=sky;bpy.context.scene.world=w
def ground():
    ob=add(mesh([(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)],[(0,1,2,3)]),mat('#ffffff',1));ob.is_shadow_catcher=True;return ob
def setup(w,h,samples):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.max_bounces=6;s.render.film_transparent=True
    s.render.resolution_x=w;s.render.resolution_y=h;s.view_settings.view_transform='Standard';s.view_settings.exposure=-.34;s.render.image_settings.color_mode='RGBA'
def corners(x0,x1,z0,z1,y):
    """Where the kiosk's sign is in the picture, in pixels. The page letters it."""
    from bpy_extras.object_utils import world_to_camera_view as f
    sc=bpy.context.scene;bpy.context.view_layer.update();r=sc.render
    return [(round(p.x*r.resolution_x,1),round((1-p.y)*r.resolution_y,1)) for p in (f(sc,sc.camera,Vector(q)) for q in ((x0,y,z1),(x1,y,z1),(x1,y,z0),(x0,y,z0)))]
def night(day):
    if day in DARK: lights({'newyear':.55,'eid':.9,'christmas':1.3}[day],{'newyear':.5,'eid':.6,'christmas':.62}[day],'#ffd9b0' if day=='christmas' else '#aebcff',{'newyear':'#7f86ff','eid':'#9fc0ff','christmas':'#d5e6ff'}[day],12)
    else: lights()
if __name__=='__main__':
    p=argparse.ArgumentParser(description='Draws one picture: plain, a holiday, or one of the others in VIEW.')
    p.add_argument('what');p.add_argument('out');p.add_argument('--net',default='mtn');p.add_argument('--pile',type=int,default=0);p.add_argument('--scale',type=float,default=1);p.add_argument('--samples',type=int,default=26)
    a=p.parse_args();bpy.ops.wm.read_factory_settings(use_empty=True)
    kind=a.what if a.what in VIEW and a.what!='yard' else 'yard';w,h=VIEW[kind][5];setup(round(w*a.scale),round(h*a.scale),a.samples)
    if a.pile:
        with group(PILE): pile(NET[a.net],a.pile)
    elif kind!='yard': scene(kind,NET[a.net] if kind!='store' else NET['other'])
    else: yard(PAL.get(a.what) or NET[a.net],a.what)
    ground();camera(kind);night(a.what)
    if kind in ('yard','store'): print('SIGN',corners(-1.5,1.5,.16+2.25+.215,.16+2.25+.215+.53,-.95+.035))
    if kind=='road': print('SIGN',corners(-4.75-1.5,-4.75+1.5,2.625,3.155,-.415))
    if a.pile:
        r=bpy.context.scene.render;r.use_border=r.use_crop_to_border=True;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=CROP
    bpy.context.scene.render.filepath=a.out;bpy.ops.render.render(write_still=True)
