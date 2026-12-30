import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
def s0():
    FOG.update(col=(.075,.014,.085),a=8,b=34); rig((0,0,1.5)); ground(lambda x,y:folds(x,y,1.6)-5+.012*max(0,y)**2,90,260,(0,14,0)); cells(34,((-9,14),(5,22),(-3,10)),(.7,1.5)); specks(50,((-4,4),(-3,8),(-1,5)))
    b=boat(None,(0,0,0),.35); g=Guard(b,(0,-.1,-.18),-.3); r=germ(None,(4,8,3.4),.8,3); n=redcell(None,(0,0,0),1)
    def f(t):
        b.location=(.05*math.sin(t*1.1),0,.1*math.sin(t*1.7)); b.rotation_euler=(.03*math.sin(t*1.5),.05*math.sin(t*1.2),.35)
        k=ease(t,.9,1.6); g.pose(t,la=(0,.35,0),ra=(-.35-1.25*k,-.35,-.1*k),rf=(-.35+.1*k,0,0),head=(-.02-.1*k,.1*k,.55*k-.1),blink=(.6,2.6),lean=(-.03*k,0,.1*k))
        r.location=(4.4-1.5*t*.55,7.5,3.3+.2*math.sin(t*2)); r.rotation_euler=(t*.5,.3,2.6+.2*math.sin(t)); spin(r,t)
        n.location=(-2.6+1.9*t,-3.9,3.6-.5*t); n.rotation_euler=(.9+t*.5,.6+t*.4,0)
    TR.append(([b,*g.objs(),r,bpy.data.objects[r['tail']],n],f)); n.scale=(.62,)*3
    Cam(lambda t:(.35-.25*t*.3,-7.6+.32*t,2.0),lambda t:(0,0,1.0),45,1.6,lambda t:(0,-.5,1.8))
def s1():
    FOG.update(col=(.07,.012,.08),a=14,b=46); rig((0,0,2),1.25)
    def h(x,y):
        w=1.9+.5*noise.noise((y*.5,3,0))+.25*noise.noise((y*1.7,1,0)); d=math.hypot(x/w,y/4.6); z=folds(x,y,.75); lip=1.0*math.exp(-((d-1.12)/.2)**2)*(1+.4*noise.noise((x*1.8,y*1.8,2))); return z+lip-(5.5*(1-min(1,max(0,(d-.55)/.45))**2) if d<1 else 0)
    ground(h,46,420); specks(40,((-5,5),(-6,5),(0,6)))
    R=random.Random(4); 
    for i in range(17):
        e=germ(None,(0,0,0),R.uniform(.42,.66),i+1,R.uniform(1.1,1.8),hair=80); p=(R.uniform(-1.5,1.5),R.uniform(-3.4,3.2)); a=[R.uniform(0,6) for _ in range(3)]; d=i*.17-1.1; z1=R.uniform(-.7,.5); w=R.uniform(-1.5,1.5)
        def f(t,e=e,p=p,a=a,d=d,z1=z1,w=w):
            k=max(0,t-d); q=min(1,k/1.5); q=1-(1-q)**2; e.location=(p[0]*(1.9-.9*q),p[1]*(1.35-.35*q),9*(1-q)+z1+.12*math.sin(t*2+w)); e.rotation_euler=[x+w*(q*2+t*.12) for x in a]; spin(e,t)
        TR.append(([e,bpy.data.objects[e['tail']]],f))
    for i,(x,y,rz,s) in enumerate(((-2.75,2.5,.75,.6),(2.15,-2.5,-.7,.6))):
        b=boat(None,(x,y,2),rz,s); g=Guard(b,(0,-.1,-.18),-.3 if i==0 else .3)
        def f(t,b=b,g=g,x=x,y=y,i=i): b.location=(x,y,1.75+.1*math.sin(t*1.8+i)); b.rotation_euler[1]=.05*math.sin(t*1.3+i); u=ease(t,.8+.3*i,1.3+.3*i); g.pose(t,la=(-2.3*u,.3,0),lf=(-.3,0,0),ra=(-.9,-.2,0),head=(.25,0,.2*math.sin(t*2)),blink=(1.5+i*.4,))
        TR.append(([b,*g.objs()],f))
    Cam(lambda t:(1.1-.35*t,-9.6+.35*t,13.2-.5*t),lambda t:(0,-.75,0),44,2.8,lambda t:(0,0,1))
def s2():
    FOG.update(col=(.08,.014,.085),a=10,b=36); rig((0,0,1.2),.85); H=lambda x,y:folds(x,y,.45,3)-.25-.35*math.exp(-(x*x+y*y)/7)+.016*max(0,y-3)**2; ground(H,60,300); cells(16,((-7,11),(9,20),(4,13)),(.7,1.4),v=(-.6,0,.05)); specks(40,((-4,4),(-3,8),(0,5)))
    pad=empty(None,(0,0,H(0,0)+.12)); cyl(VI(),1.75,.22,(0,0,0),parent=pad,seg=72,bev=.06); torus(GO(),1.72,.06,(0,0,.1),parent=pad,seg=90); cyl(IV(),1.5,.06,(0,0,.12),parent=pad,seg=72)
    post=empty(pad,(.72,-.1,.15)); cyl(GO(),.2,.95,(0,0,.45),parent=post); cyl(VI(),.36,.16,(0,0,.98),parent=post); torus(GO(),.33,.04,(0,0,1.06),parent=post); btn=ball(mat('btn',(1,.25,.12),.35,em=1.5,emc=(1,.12,.02)),(.25,.25,.16),(0,0,1.08),post)
    g=Guard(pad,(-.35,.1,.15),.35,1,lamp=False); T=1.15; m=mat('dome',(.72,.2,.3),.38,sss=.4,coat=.6,bump=.3,bscale=5,objglow=((1,.27,.03),1.25),rim=.12); R=random.Random(8); D=[]
    for i in range(60):
        a=i*2.4; r=2.7+.62*math.sqrt(i)*1.35; x,y=r*math.cos(a),r*math.sin(a)
        if y<-4.6: continue
        q=R.uniform(.55,.95); o=ball(m,(q,q,q*.62),(x,y,H(x,y)+.12),seg=28); o['glow']=1; D.append((o,r,q))
    rm=mat('ring',(1,.6,.2),.5,em=2.4,emc=(1,.33,.03),fog=False); RG=[torus(rm,1,.022,(0,0,.42),seg=120) for _ in range(3)]
    def f(t):
        k=ease(t,.35,.85); d=ease(t,.98,T); u=ease(t,T+.1,T+.6); g.pose(t,la=(0,.35,0),ra=(-2.5*k+1.45*d+.75*u,-.22-.3*u,.12*k*(1-u)),rf=(-.5+.42*d*(1-u),0,0),head=(.12*d-.25*u,0,.3*k-.5*u*math.sin((t-T)*2.2)),lean=(.16*d*(1-u),0,.12),blink=(.5,2.5)); btn.scale=(1,1,1-.5*d*(1-.6*u))
        for j,r in enumerate(RG): x=max(0,t-T-j*.55); r.scale=(.4+4.6*x,)*2+(1+2*x,) if x>0 else (.001,)*3
        for o,r,q in D:
            v=0
            for j in range(3): x=t-T-j*.55-r/4.6; v=max(v,math.exp(-x*2.1) if x>0 else 0)
            o.color=(1,1,1,v); o.scale=(1+.07*v,)*2+(1+.3*v,)
    TR.append(([*g.objs(),btn,*RG,*[d[0] for d in D]],f))
    Cam(lambda t:(1.9-.9*ease(t,0,3.5),-6.6-1.3*ease(t,1.1,3.5),2.7+1.5*ease(t,1.1,3.5)),lambda t:(.1,.2,.72),42,2.2,lambda t:(-.2,-.4,1.6))
def s3():
    FOG.update(col=(.08,.014,.09),a=11,b=40); rig((0,0,2),1.5); H=lambda x,y:folds(x,y*.8,.5,6)-.3+.05*max(0,abs(x)-3.4)**2; g0=ground(H,80,300,(0,14,0)); cells(16,((-7,11),(9,20),(4,13)),(.7,1.4),v=(-.6,0,.05)); specks(40,((-4,4),(-3,9),(0,6)),v=(.1,-1,.1))
    R=random.Random(2); L=[(0,0,1.45),(-2.7,2.6,1.25),(2.7,3.2,1.35),(-.9,5.4,1.3),(1.9,7.6,1.4),(-3.3,7.4,1.3),(-.6,10.5,1.5),(3.7,11,1.3),(-3.9,13,1.5)]
    for i,(x,y,s) in enumerate(L):
        o=blob(WS(),s,i,sub=5,amp=.3)
        def f(t,o=o,x=x,y=y,s=s,i=i): 
            h=abs(math.sin(t*4.1+i*1.3)); o.location=(x+.12*math.sin(t*2+i),y-1.5*t*(1+.06*(i%3))+.9,s*.86+.32*h); o.rotation_euler=(1.05*t+i,.12*math.sin(t+i),i*1.1 if i else .4); o.scale=(s*(1.06-.08*h),s*(1.06-.08*h),s*(.92+.12*h)); wob(o,t+i,1.5)
        TR.append(([o],f))
    b=empty(None); g=Guard(b,(0,0,0),.1,.95)
    def f(t): h=abs(math.sin(t*4.1)); b.location=(0,.85-1.5*t,2.42+.36*h); b.rotation_euler=(.12*math.sin(t*4.1),.06*math.sin(t*2.6),.12*math.sin(t*1.4)); g.pose(t,la=(-1.65-.12*math.sin(t*8),.12,0),lf=(-.05,0,0),ra=(-.25,-2.25-.12*math.sin(t*4),0),rf=(-.1,0,0),head=(.05,0,.12*math.sin(t*2)),lean=(.1,0,0),blink=(1.7,),bob=.03)
    TR.append(([b,*g.objs()],f))
    for i,(x,y) in enumerate(((-.95,-2.7),(1.0,-3.7))):
        e=germ(None,(x,y,.9),.55,i+20)
        def f(t,e=e,x=x,y=y,i=i): e.location=(x*(1+.09*t),y-1.7*t,.85+.1*math.sin(t*5+i)); e.rotation_euler=(t*2,.1,1.57+.25*math.sin(t*4+i)); spin(e,t,12)
        TR.append(([e,bpy.data.objects[e['tail']]],f))
    Cam(lambda t:(1.5-.35*t,-9.4-1.3*t,2.5),lambda t:(0,0-1.4*t,1.75),42,2.4,lambda t:(0,-1.5*t-.4,2.9))
def s4():
    FOG.update(col=(.075,.014,.09),a=10,b=34); rig((0,0,1.5),1.25); ground(lambda x,y:folds(x,y,.6,9)-1.9+.02*max(0,y)**2,70,280,(0,6,0)); cells(16,((-7,11),(9,20),(4,13)),(.7,1.4),v=(-.6,0,.05)); specks(40,((-4,4),(-3,6),(-1,5))); ax=Vector((.75,-.5,.42)).normalized()
    def cup(d): a=d.angle(ax); return d*(1+.85*math.exp(-((a-.72)/.24)**2)-.42*math.exp(-(a/.42)**2))
    def shut(d): a=d.angle(ax); return d*(1+.42*math.exp(-(a/.75)**2))
    o=blob(WT(),1.55,3,loc=(-.75,.2,1.2),sub=7,keys={'cup':cup,'shut':shut},amp=.13); c=Vector((-.75,.2,1.2)); e=germ(None,(0,0,0),.72,5,1.3,.5,150)
    def f(t):
        wob(o,t,1,.2); k=o.data.shape_keys.key_blocks; a=ease(t,.35,1.35); b=ease(t,1.55,2.15); z=ease(t,2.5,3.6); k['cup'].value=a*(1-b); k['shut'].value=b*(1-z); s=1.55*(1+.05*math.sin(max(0,t-2.1)*9)*math.exp(-max(0,t-2.1)*2.2)*(t>2.1)); o.scale=(s,)*3; o.rotation_euler=(0,0,0)
        d=5.2*(1-ease(t,-.8,1.5))+1.75*ease(t,-.8,1.5); d=d+(.52-d)*ease(t,1.75,2.9); e.location=c+ax*d+Vector((0,-.35*ease(t,1.75,2.9),.06*math.sin(t*3))); e.rotation_euler=(t*.8,.35+.25*math.sin(t*(5 if t<2 else 2)),2.5+.18*math.sin(t*6)); q=.72*(1-.22*ease(t,2.4,3.8)); e.scale=(q,)*3; spin(e,t,6); u=1-.8*ease(t,1.7,2.6); bpy.data.objects[e['tail']].scale=(u,)*3
    TR.append(([o,e,bpy.data.objects[e['tail']]],f))
    b=boat(None,(2.5,4.2,2.9),0,.7); g=Guard(b,(0,-.1,-.18),-.4)
    def f2(t): b.location=(1.45,4.6,2.55+.1*math.sin(t*2)); b.rotation_euler=(0,.05*math.sin(t*1.6),-.4); y=ease(t,2.0,2.35); g.pose(t,la=(-2.7*y,.3,0),ra=(-.6-1.9*y,-.3,0),head=(.12-.2*y,0,-.3),blink=(1.,),bob=.02+.05*y)
    TR.append(([b,*g.objs()],f2))
    Cam(lambda t:(1.9-.45*t,-9.0+.3*t,2.8),lambda t:(.15,0,.95),44,2.4,lambda t:(.2,-1.1,1.6))
def s5():
    FOG.update(col=(.06,.016,.1),a=11,b=36); rig((0,0,2),1.1); ground(lambda x,y:folds(x,y,.6,12)-1.3+.03*max(0,y)**2,70,280,(0,6,0)); cells(16,((-7,11),(9,20),(4,13)),(.7,1.4),v=(-.6,0,.05)); specks(40,((-4,4),(-3,6),(-1,6)))
    o=blob(mat('bcell',(.30,.12,.66),.4,sss=.45,coat=.5,bump=.4,bscale=5,var=((.52,.26,.85),2.5),rim=.3),1.9,7,loc=(.35,2.0,3.35),nuc=False,amp=.12); R=random.Random(6)
    for i in range(70):
        d=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(); a=anti(o,.11); a.location=d*1.13; a.rotation_euler=(-d).to_track_quat('Z','Y').to_euler()
    deck=empty(None,(0,.2,-.35)); box(VI(),(4.6,2.6,.25),(0,0,0),parent=deck,bev=.1); box(IV(),(4.3,2.3,.06),(0,0,.14),parent=deck); 
    for x in(-1.6,-.55,.55,1.6): box(LA(),(.5,.03,.05),(x,-1.31,0),parent=deck,bev=.01)
    for x in(-2.2,2.2): 
        for y in(-1.1,1.1): cap(GO(),(x,y,.1),(x,y,.75),.035,deck)
        cap(GO(),(x,-1.1,.72),(x,1.1,.72),.028,deck)
    ma=empty(deck,(.75,.55,.15)); cyl(GO(),.62,.35,(0,0,2.05),parent=ma,bev=.08); cyl(VI(),.5,1.2,(0,0,1.3),parent=ma,bev=.08); torus(GO(),.5,.05,(0,0,1.75),parent=ma); torus(GO(),.5,.05,(0,0,.85),parent=ma); box(VI(),(1.3,1.0,.75),(0,0,.38),parent=ma,bev=.12)
    cap(GO(),(0,-.45,1.05),(0,-1.0,.95),.27,ma,.36,28); cyl(DK(),.31,.05,(0,-1.27,.89),(1.39,0,0),ma); win=ball(LA(),(.2,.06,.28),(0,-.49,1.45),ma)
    wh=empty(ma,(-.62,-.1,1.25)); torus(GO(),.4,.045,(0,0,0),(0,math.pi/2,0),wh); 
    for i in range(3): cap(GO(),(0,-.4*math.cos(i*1.047),-.4*math.sin(i*1.047)),(0,.4*math.cos(i*1.047),.4*math.sin(i*1.047)),.028,wh)
    g=Guard(deck,(-.72,.35,.17),1.05,1,lamp=False); A=[anti(None,.3) for _ in range(26)]
    def f(t):
        wh.rotation_euler=(-t*3.4,0,0); q=t*3.4; g.pose(t,la=(-1.2+.38*math.sin(q),-.1,0),lf=(-.45+.2*math.cos(q),0,0),ra=(-1.2+.38*math.sin(q),.1,0),rf=(-.45+.2*math.cos(q),0,0),head=(.05,0,-.75*ease(t,1.6,2.1)),lean=(.1+.07*math.sin(q),0,0),blink=(1.,2.7),bob=.03); wob(o,t,1.2); s=1.9*(1+.02*math.sin(t*6.8)); o.scale=(s,)*3; o.rotation_euler=(.1*math.sin(t),0,.12*t); win.scale=(1+.15*math.sin(t*6.8),)*3
        for i,a in enumerate(A):
            x=t-(i*.16-.5); 
            if x<=0: a.scale=(.001,)*3; a.location=(.75,-.5,.7); continue
            z=(i*37%10)/10-.5; a.location=(.75+(.35+z*1.3)*x,-.55-1.75*x,.68+(1.25+.8*abs(z))*x-.42*x*x); a.rotation_euler=(x*2.1+i,x*1.6+i*2,x+i); a.scale=(.27*min(1,x/.25),)*3
    TR.append(([wh,*g.objs(),*A,o,win],f))
    Cam(lambda t:(-1.5+.35*t,-8.8+.25*t,2.3),lambda t:(.1,.3,1.5),40,2.4,lambda t:(0,-.2,1.2))
def s6():
    FOG.update(col=(.06,.014,.09),a=9,b=32); rig((0,0,1.4),1.05); ground(lambda x,y:folds(x,y,.7,15)-2.6+.025*max(0,y)**2,70,260,(0,6,0)); cells(16,((-7,11),(9,20),(4,13)),(.7,1.4),v=(-.6,0,.05)); specks(40,((-4,4),(-3,6),(-1,5))); L,r=2.5,.85; e=germ(None,(0,0,1.45),1,9,L,r,240); R=random.Random(12); A=[]
    for i in range(46):
        x=R.uniform(-L/2-r*.75,L/2+r*.75); th=R.uniform(-2.7,2.7)-math.pi/2; k=max(-L/2,min(L/2,x)); rr=math.sqrt(r*r-(x-k)**2); d=Vector((x-k,rr*math.cos(th),rr*math.sin(th))).normalized(); p=Vector((k,0,.12*math.sin(k*1.3+9)))+d*(r+.27); a=anti(e,.4); q=d.to_track_quat('Z','Y')@Quaternion((0,0,1),R.uniform(0,3)); A.append((a,p,d,q,.25+i*.052+R.uniform(0,.1),R))
    S=[(R.uniform(-4,4),R.uniform(-1,1),R.uniform(1.5,4)) for _ in A]
    def f(t):
        e.location=(0,0,1.45+.08*math.sin(t*1.8)); k=1-.75*ease(t,1,3); e.scale=(1,1,1); e.rotation_euler=(.16*math.sin(t*2.6)*k+.1,.32+.12*math.sin(t*4.4)*k,.32+.22*math.sin(t*3.4)*k+.12*t); spin(e,t,9*k)
        for (a,p,d,q,t0,_),s in zip(A,S):
            u=max(0,min(1,(t-t0)/.75)); v=1-(1-u)**3; far=p+d*4.2+Vector((s[0]*.5,s[1],s[2]*.4)); a.location=far.lerp(p,v); a.rotation_euler=(q@Quaternion((1,.4,.2),(1-v)*4)).to_euler(); b=.4*(min(1,u*6) if u>0 else .001)*(1+.35*math.exp(-((t-t0-.78)/.07)**2)); a.scale=(b,)*3
    TR.append(([e,bpy.data.objects[e['tail']],*[a[0] for a in A]],f))
    for i,(x,y,z) in enumerate(((-2.0,4.2,4.0),(2.0,5.0,3.5))):
        b=boat(None,(x,y,z),.6-1.2*i,.62); g=Guard(b,(0,-.1,-.18),.1)
        def f3(t,b=b,g=g,z=z,i=i): b.location[2]=z+.1*math.sin(t*2+i); b.rotation_euler[1]=.05*math.sin(t*1.5+i); g.pose(t,la=(-1.7,.1,0),lf=(-.1,0,0),ra=(-.8,-.3,0),head=(.1,0,0),blink=(1.4+i,))
        TR.append(([b,*g.objs()],f3))
    Cam(lambda t:(1.9-.5*t,-10.6+.4*t,2.5),lambda t:(0,0,1.0),44,2.4,lambda t:(0,-.9,1.5))
def s7():
    FOG.update(col=(.05,.018,.11),a=9,b=32); rig((0,0,1.3),.62,key=(1,.72,.5)); ground(lambda x,y:folds(x,y+6,.5,18)*(1-math.exp(-(x*x+(y+6)**2)/7))-.01+.03*max(0,y+4)**2,70,280,(0,6,0)); specks(60,((-4,4),(-3,6),(0,5)),v=(.03,0,.12)); cells(12,((-8,8),(9,18),(4,11)),(.7,1.2),v=(-.25,0,.05))
    o=blob(mat('mem',(.34,.16,.70),.38,sss=.45,coat=.5,bump=.35,bscale=5,var=((.62,.36,.92),2.5),rim=.4),1.35,4,loc=(1.0,1.5,1.2),nuc=False,amp=.1); light('POINT',(1.0,.2,2.7),None,45,(.7,.45,1),.4)
    fr=empty(None,(1.0,.02,1.35)); box(GO(),(1.2,.1,1.0),(0,0,0),parent=fr,bev=.05); box(DK(),(1.04,.06,.84),(0,-.04,0),parent=fr,bev=.02); w=germ(fr,(.04,-.16,0),.27,5,1.3,.5,90); None
    g=Guard(None,(-.75,-.1,0),.35,1)
    def f(t):
        wob(o,t,.8); s=1.35*(1+.02*math.sin(t*2.2)); o.scale=(s,)*3; k=pop(t,.35,.5); fr.scale=(max(.001,k),)*3; fr.rotation_euler=(0,.22*math.exp(-max(0,t-.4)*1.8)*math.sin(t*7),-.12); w.rotation_euler=(t*.5,.3,.2); spin(w,t,3)
        y=ease(t,1.0,1.7); n=ease(t,2.4,2.7); g.pose(t,la=(-.4*(1-y),.3,0),ra=(-.5-1.0*y,-.3,.2*y),rf=(-.3-.2*y,0,0),head=(-.02+.13*math.sin((t-2.4)*9)*n*(t<3.1),.06*y,.75*y*(1-n)+.0-.15*n),blink=(.6,2.45,3.4))
    TR.append(([o,fr,w,bpy.data.objects[w['tail']],*g.objs()],f))
    Cam(lambda t:(.35,-6.9-.42*t,2.0+.1*t),lambda t:(.12,.2,.95),42,2.0,lambda t:(-.5,-.6,1.5))
DUR=[3.5,3.5,3.5,3.5,4.0,4.0,4.0,4.0]
if __name__=='__main__':
    a=sys.argv[sys.argv.index('--')+1:]; i=int(a[0]); mode=a[1]; W,H,N=[int(x) for x in a[2].split('x')]
    import time; T=time.time(); reset(); setup(W,H,N,blur=mode!='nob'); globals()[f's{i}'](); bake(DUR[i]); s=bpy.context.scene; print('BUILT',i,round(time.time()-T,1),len(bpy.data.objects))
    if mode=='all':
        s.render.filepath=f'//'; os.makedirs(f'f{i}',exist_ok=True); s.render.filepath=os.path.abspath(f'f{i}')+'/'; s.render.use_overwrite=False; s.render.use_placeholder=False; 
        if len(a)>3: s.frame_start=int(a[3]); s.frame_end=min(s.frame_end,int(a[4]))
        bpy.ops.render.render(animation=True)
    else:
        for x in a[3].split(','):
            T=time.time(); s.frame_set(round(float(x)*FPS)); s.render.filepath=os.path.abspath(f't/{i}-{x}.jpg'); bpy.ops.render.render(write_still=True); print('FRAME',i,x,round(time.time()-T,1))
