import bpy,bmesh,math,random,numpy as np
from mathutils import Vector,Matrix,Euler,noise,Quaternion
FPS=24
TR=[]                       # (object, function of time) pairs, baked to keyframes so motion blur works
FOG=dict(col=(.09,.02,.10),a=9,b=42)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); TR.clear(); M.clear()
M={}
def mat(name,col,rough=.45,sss=0,em=0,emc=None,metal=0,coat=0,bump=0,bscale=6,var=None,alpha=None,objglow=None,fog=True,rim=0):
    if name in M: return M[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear()
    out=n.new('ShaderNodeOutputMaterial'); p=n.new('ShaderNodeBsdfPrincipled'); I=p.inputs
    I['Base Color'].default_value=(*col,1); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(1,.35,.25); I['Subsurface Scale'].default_value=.25
    if coat: I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.12
    if em: I['Emission Color'].default_value=(*(emc or col),1); I['Emission Strength'].default_value=em
    tc=n.new('ShaderNodeTexCoord')
    if var:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=var[1]; t.inputs['Detail'].default_value=6; t.inputs['Roughness'].default_value=.62; l.new(tc.outputs['Object'],t.inputs['Vector'])
        r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.68; r.color_ramp.elements[0].color=(*col,1); r.color_ramp.elements[1].color=(*var[0],1)
        l.new(t.outputs[0],r.inputs[0]); l.new(r.outputs[0],I['Base Color'])
    if bump:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=bscale; t.inputs['Detail'].default_value=8; l.new(tc.outputs['Object'],t.inputs['Vector'])
        b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.12; l.new(t.outputs[0],b.inputs['Height']); l.new(b.outputs[0],I['Normal'])
    if objglow:                                        # emission follows the object's own colour alpha
        o=n.new('ShaderNodeObjectInfo'); x=n.new('ShaderNodeMath'); x.operation='MULTIPLY'; x.inputs[1].default_value=objglow[1]; l.new(o.outputs['Alpha'],x.inputs[0]); l.new(x.outputs[0],I['Emission Strength']); I['Emission Color'].default_value=(*objglow[0],1)
    s=p.outputs[0]
    if rim:
        w=n.new('ShaderNodeLayerWeight'); w.inputs[0].default_value=.35; e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,.62,.8,1); x=n.new('ShaderNodeMath'); x.operation='MULTIPLY'; x.inputs[1].default_value=rim; l.new(w.outputs['Facing'],x.inputs[0]); l.new(x.outputs[0],e.inputs[1]); a=n.new('ShaderNodeAddShader'); l.new(s,a.inputs[0]); l.new(e.outputs[0],a.inputs[1]); s=a.outputs[0]
    if alpha is not None:                              # see-through in the middle, solid at the edge
        w=n.new('ShaderNodeLayerWeight'); w.inputs[0].default_value=.4; r=n.new('ShaderNodeMapRange'); r.inputs[1].default_value=.05; r.inputs[2].default_value=.75; r.inputs[3].default_value=alpha; r.inputs[4].default_value=.96; l.new(w.outputs['Facing'],r.inputs[0]); t=n.new('ShaderNodeBsdfTransparent'); x=n.new('ShaderNodeMixShader'); l.new(r.outputs[0],x.inputs[0]); l.new(t.outputs[0],x.inputs[1]); l.new(s,x.inputs[2]); s=x.outputs[0]; m.surface_render_method='BLENDED'; m.use_transparency_overlap=False
    if fog:
        c=n.new('ShaderNodeCameraData'); r=n.new('ShaderNodeMapRange'); r.inputs[1].default_value=FOG['a']; r.inputs[2].default_value=FOG['b']; r.inputs[4].default_value=.97; e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(*FOG['col'],1); x=n.new('ShaderNodeMixShader'); l.new(c.outputs['View Distance'],r.inputs[0]); l.new(r.outputs[0],x.inputs[0]); l.new(s,x.inputs[1]); l.new(e.outputs[0],x.inputs[2]); s=x.outputs[0]
    l.new(s,out.inputs[0]); M[name]=m; return m
IV=lambda:mat('ivory',(.86,.79,.68),.34,sss=.08,coat=.5,bump=.03,bscale=30)
VI=lambda:mat('violet',(.13,.045,.42),.4,coat=.4)
GO=lambda:mat('gold',(1,.56,.13),.26,metal=.85)
DK=lambda:mat('dark',(.018,.014,.05),.5)
GL=lambda:mat('glass',(.012,.008,.04),.06,coat=1)
EY=lambda:mat('eye',(1,.72,.25),.4,em=1.9,emc=(1,.36,.02))
LA=lambda:mat('lamp',(1,.7,.3),.4,em=2.6,emc=(1,.33,.02))
RC=lambda:mat('red',(.62,.012,.02),.3,sss=.35,coat=.55,bump=.05,bscale=3,rim=.12)
BG=lambda:mat('germ',(.03,.42,.26),.38,sss=.25,coat=.6,bump=.5,bscale=9,var=((.25,.8,.18),4),rim=.0)
BH=lambda:mat('germhair',(.28,.85,.45),.5,em=.25)
WC=lambda:mat('white',(.80,.68,.86),.42,sss=.5,coat=.35,bump=.55,bscale=5,var=((.95,.86,.93),2.2),rim=.22)
WT=lambda:mat('whitethin',(.74,.60,.88),.36,sss=.3,coat=.5,bump=.22,bscale=4,alpha=.24,rim=.3)
WS=lambda:mat('whitesoft',(.76,.64,.88),.4,sss=.4,coat=.4,bump=.25,bscale=4,alpha=.62,rim=.25)
NU=lambda:mat('nucleus',(.24,.07,.55),.45,sss=.3,bump=.4,bscale=7,rim=.15)
TI=lambda:mat('tissue',(.27,.010,.035),.5,sss=.22,coat=.13,bump=.8,bscale=2.6,var=((.60,.06,.085),.55))
AB=lambda:mat('anti',(1,.40,.03),.3,sss=.05,coat=.7,em=.12,emc=(1,.4,.03))
def link(o,parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent=parent
    return o
def empty(parent=None,loc=(0,0,0)):
    o=link(bpy.data.objects.new('e',None),parent); o.location=loc; return o
def meshobj(bm,m,parent=None,loc=(0,0,0),rot=(0,0,0),sc=(1,1,1),smooth=True):
    me=bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free()
    for mm in (m if isinstance(m,list) else [m]): me.materials.append(mm)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=link(bpy.data.objects.new('o',me),parent); o.location=loc; o.rotation_euler=rot; o.scale=sc if hasattr(sc,'__len__') else (sc,)*3; return o
def ball(m,r=(1,1,1),loc=(0,0,0),parent=None,rot=(0,0,0),seg=40,pw=1):
    r=r if hasattr(r,'__len__') else (r,)*3; bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=1)
    for v in bm.verts:
        c=v.co; 
        if pw!=1: c=Vector([math.copysign(abs(x)**pw,x) for x in c])
        v.co=Vector((c.x*r[0],c.y*r[1],c.z*r[2]))
    return meshobj(bm,m,parent,loc,rot)
def capbm(bm,a,b,r,seg=14,r2=None,mi=0):
    a,b=Vector(a),Vector(b); d=b-a; L=d.length; q=d.to_track_quat('Z','Y'); r2=r if r2 is None else r2; rings=[]
    P=[(-r*math.cos(k*math.pi/10),r*math.sin(k*math.pi/10)) for k in range(6)]+[(L+r2*math.sin(k*math.pi/10),r2*math.cos(k*math.pi/10)) for k in range(6)]
    for z,rr in P: rings.append([bm.verts.new(a+q@Vector((max(rr,1e-4)*math.cos(i*2*math.pi/seg),max(rr,1e-4)*math.sin(i*2*math.pi/seg),z))) for i in range(seg)])
    for u,v in zip(rings,rings[1:]):
        for i in range(seg): bm.faces.new((u[i],u[(i+1)%seg],v[(i+1)%seg],v[i])).material_index=mi
def cap(m,a,b,r,parent=None,r2=None,seg=20):
    bm=bmesh.new(); capbm(bm,a,b,r,seg,r2); return meshobj(bm,m,parent)
def torus(m,R,r,loc=(0,0,0),rot=(0,0,0),parent=None,sc=1,seg=56):
    bm=bmesh.new(); v=[[bm.verts.new(((R+r*math.cos(j*math.pi/6))*math.cos(i*2*math.pi/seg),(R+r*math.cos(j*math.pi/6))*math.sin(i*2*math.pi/seg),r*math.sin(j*math.pi/6))) for j in range(12)] for i in range(seg)]
    for i in range(seg):
        for j in range(12): bm.faces.new((v[i][j],v[(i+1)%seg][j],v[(i+1)%seg][(j+1)%12],v[i][(j+1)%12]))
    return meshobj(bm,m,parent,loc,rot,sc)
def box(m,s,loc=(0,0,0),rot=(0,0,0),parent=None,bev=.06):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]))
    bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(s)*.45),segments=4,profile=.5,affect='EDGES'); return meshobj(bm,m,parent,loc,rot)
def cyl(m,r,h,loc=(0,0,0),rot=(0,0,0),parent=None,seg=40,bev=.03):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r,depth=h)
    e=[x for x in bm.edges if abs(x.verts[0].co.z-x.verts[1].co.z)<1e-5]; bmesh.ops.bevel(bm,geom=e,offset=bev,segments=3,profile=.5,affect='EDGES'); return meshobj(bm,m,parent,loc,rot)
def light(kind,loc,to,power,col,size=3,parent=None):
    d=bpy.data.lights.new('l',kind); d.energy=power; d.color=col
    if kind=='AREA': d.size=size
    else: d.shadow_soft_size=size
    o=link(bpy.data.objects.new('l',d),parent); o.location=loc
    if to is not None: o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return o
def lantern(parent,loc=(0,0,0),s=1,power=60):
    e=empty(parent,loc); e.scale=(s,)*3
    torus(GO(),.1,.018,(0,0,0),(math.pi/2,0,0),e,seg=24); cyl(GO(),.17,.06,(0,0,-.13),parent=e); cyl(GO(),.19,.07,(0,0,-.62),parent=e); ball(LA(),(.13,.13,.2),(0,0,-.37),e,seg=24)
    for i in range(4): a=i*math.pi/2+.78; cap(GO(),(.155*math.cos(a),.155*math.sin(a),-.15),(.155*math.cos(a),.155*math.sin(a),-.6),.014,e,seg=8)
    if power: light('POINT',(0,0,-.37),None,power,(1,.55,.2),.12,e)
    return e
class Guard:                                           # our own character: a small round night guard, faces -Y
    def __init__(s,parent=None,loc=(0,0,0),rz=0,sc=1,lamp=True,power=60,col=None):
        s.root=empty(parent,loc); s.root.rotation_euler=(0,0,rz); s.root.scale=(sc,)*3; s.body=empty(s.root,(0,0,.62)); B=s.body; acc=col or VI()
        ball(IV(),(.5,.45,.54),(0,0,.28),B,pw=.9); torus(DK(),.47,.022,(0,0,.1),(0,0,0),B,(1,.9,1)); torus(acc,.33,.12,(0,0,.77),(.05,0,0),B,(1.05,1,.85))
        cap(acc,(.2,.3,.74),(.46,.62,.42),.1,B,.15); cyl(GO(),.13,.05,(0,-.43,.32),(math.pi/2,0,0),B); ball(LA(),(.075,.04,.075),(0,-.462,.32),B,seg=20)
        box(acc,(.46,.26,.5),(0,.46,.34),(0,0,0),B,.09); cyl(GO(),.07,.36,(-.13,.6,.38),(0,0,0),B); cyl(GO(),.07,.36,(.13,.6,.38),(0,0,0),B)
        for x in(-.33,.33): ball(GO(),.03,(x,-.32,.52),B,seg=12); ball(GO(),.03,(x,-.35,.06),B,seg=12)
        s.head=empty(B,(0,0,.86)); H=s.head
        ball(IV(),(.66,.6,.56),(0,0,.44),H,pw=.8); ball(GL(),(.53,.3,.4),(0,-.37,.42),H,pw=.78); torus(GO(),1,.035,(0,-.44,.42),(math.pi/2,0,0),H,(.545,.415,1),seg=80)
        for x in(-1,1): cyl(acc,.2,.13,(x*.67,0,.44),(0,math.pi/2,0),H); cyl(GO(),.11,.17,(x*.68,0,.44),(0,math.pi/2,0),H)
        ball(acc,(.09,.5,.12),(0,.05,.97),H); ball(GO(),.07,(0,-.36,1.03),H,seg=16)
        s.eyes=[ball(EY(),(.075,.03,.125),(x,-.665,.43),H,seg=24) for x in(-.18,.18)]
        s.arm=[];s.fore=[]
        for x in(-1,1):
            a=empty(B,(x*.5,0,.52)); ball(IV(),.17,(0,0,0),a,seg=24); cap(IV(),(0,0,-.05),(0,0,-.3),.115,a,.12); torus(acc,.12,.03,(0,0,-.24),(0,0,0),a,seg=28)
            f=empty(a,(0,0,-.36)); ball(DK(),.115,(0,0,0),f,seg=20); cap(IV(),(0,0,-.05),(0,0,-.24),.12,f,.135); torus(GO(),.13,.025,(0,0,-.24),(0,0,0),f,seg=28); ball(acc,(.15,.15,.16),(0,0,-.37),f,seg=24); cap(acc,(0,-.1,-.32),(0,-.17,-.4),.05,f)
            s.arm.append(a); s.fore.append(f)
        s.leg=[]
        for x in(-1,1):
            g=empty(s.root,(x*.22,0,.56)); cap(DK(),(0,0,0),(0,0,-.2),.13,g); ball(IV(),(.19,.27,.16),(0,-.06,-.4),g,pw=.8); torus(acc,.145,.035,(0,0,-.26),(0,0,0),g,seg=28); s.leg.append(g)
        s.lamp=lantern(s.fore[1],(0,-.02,-.42),1,power) if lamp else None
    def pose(s,t,la=(0,.25,0),lf=(-.4,0,0),ra=(0,-.25,0),rf=(-.4,0,0),head=(0,0,0),lean=(0,0,0),bob=.02,blink=(1.2,),sit=0):
        s.body.location.z=.62+bob*math.sin(t*4.2); s.body.rotation_euler=lean; s.head.rotation_euler=(head[0]+.02*math.sin(t*2.1),head[1]+.025*math.sin(t*1.7),head[2])
        s.arm[0].rotation_euler=la; s.fore[0].rotation_euler=lf; s.arm[1].rotation_euler=ra; s.fore[1].rotation_euler=rf
        for g in s.leg: g.rotation_euler=(-sit,0,0)
        k=min([1]+[abs(t-b)/.09 for b in blink]); 
        for e in s.eyes: e.scale=(1,1,max(.08,min(1,k)))
        if s.lamp:                                     # lamp hangs straight down
            q=(s.arm[1].rotation_euler.to_matrix()@s.fore[1].rotation_euler.to_matrix()); s.lamp.rotation_euler=(q.inverted()@Euler((.07*math.sin(t*3),.09*math.sin(t*2.4),0)).to_matrix()).to_euler()
    def objs(s): return [s.root,s.body,s.head,*s.arm,*s.fore,*s.leg,*s.eyes]+([s.lamp] if s.lamp else [])
def boat(parent=None,loc=(0,0,0),rz=0,sc=1,power=40):
    e=empty(parent,loc); e.rotation_euler=(0,0,rz); e.scale=(sc,)*3
    bm=bmesh.new(); N=48;K=12;R=[]
    for k in range(K+1):
        a=k/K*math.pi/2; R.append([bm.verts.new((.98*math.cos(a)*math.cos(i*2*math.pi/N),1.65*math.cos(a)*math.sin(i*2*math.pi/N)*(1+.12*math.sin(i*2*math.pi/N)**2),-.62*math.sin(a)**.8+.24*abs(math.sin(i*2*math.pi/N))**4*math.cos(a))) for i in range(N)])
    for u,v in zip(R,R[1:]):
        for i in range(N): bm.faces.new((u[i],v[i],v[(i+1)%N],u[(i+1)%N]))
    o=meshobj(bm,VI(),e); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.09; m.offset=1
    rim=bmesh.new()
    for i in range(N):
        f=lambda i:(1.0*math.cos(i*2*math.pi/N),1.68*math.sin(i*2*math.pi/N)*(1+.12*math.sin(i*2*math.pi/N)**2),.03+.24*abs(math.sin(i*2*math.pi/N))**4); capbm(rim,f(i),f(i+1),.07,10)
    meshobj(rim,GO(),e); box(IV(),(1.45,2.2,.07),(0,0,-.2),parent=e)
    for y in(-.8,-.4,0,.4,.8): box(DK(),(1.4,.02,.02),(0,y,-.16),parent=e,bev=.004)
    for x in(-1,1):
        for y in(-.7,0,.7): ball(LA(),(.03,.08,.05),(x*(.93-.12*abs(y)),y,-.2),e,seg=12)
    cap(GO(),(0,1.6,.2),(0,1.75,1.9),.035,e); cap(GO(),(0,1.75,1.9),(0,1.35,2.05),.03,e); lantern(e,(0,1.35,1.98),1.1,power); return e
def redcell(parent=None,loc=(0,0,0),sc=1):
    bm=bmesh.new(); N=48;K=22; rows=[]
    for k in range(K+1):
        a=-math.pi/2+math.pi*k/K; r=math.cos(a); z=math.sin(a)*(.18+.62*r*r-.42*r**4); rows.append([bm.verts.new((max(r,1e-3)*math.cos(i*2*math.pi/N),max(r,1e-3)*math.sin(i*2*math.pi/N),z*.75)) for i in range(N)])
    for u,v in zip(rows,rows[1:]):
        for i in range(N): bm.faces.new((u[i],u[(i+1)%N],v[(i+1)%N],v[i]))
    return meshobj(bm,RC(),parent,loc,(0,0,0),sc)
def germ(parent=None,loc=(0,0,0),sc=1,seed=1,L=1.5,r=.5,hair=130):
    R=random.Random(seed); e=empty(parent,loc); e.scale=(sc,)*3; bm=bmesh.new(); capbm(bm,(-L/2,0,0),(L/2,0,0),r,48); bmesh.ops.subdivide_edges(bm,edges=[x for x in bm.edges if x.calc_length()>L*.7],cuts=16)
    for v in bm.verts: v.co*=1+.07*noise.noise(v.co*2.2+Vector((seed*7.1,0,0))); v.co.z+=.12*math.sin(v.co.x*1.3+seed)
    meshobj(bm,BG(),e); h=bmesh.new()
    for i in range(hair):
        x=R.uniform(-L/2-r*.8,L/2+r*.8); a=R.uniform(0,6.283); k=max(-L/2,min(L/2,x)); rr=math.sqrt(max(.01,r*r-(x-k)**2)); d=Vector((x-k,rr*math.cos(a),rr*math.sin(a))).normalized(); p=Vector((k,0,.12*math.sin(k*1.3+seed)))+d*r*.96; q=p+(d+Vector([R.uniform(-.35,.35) for _ in range(3)])).normalized()*R.uniform(.12,.3); capbm(h,p,q,.017,6,.008)
    meshobj(h,BH(),e); s=empty(e,(-L/2-r*.8,0,0)); f=bmesh.new()
    for j in range(4):
        P=[Vector((-.12*i,(.05+.018*i)*math.sin(i*.55+j*1.6)+.12*(j-1.5)*i*.09,(.05+.018*i)*math.cos(i*.55+j*1.6))) for i in range(17)]
        for a,b in zip(P,P[1:]): capbm(f,a,b,.022,6)
    meshobj(f,BH(),s); e['tail']=s.name; return e
def spin(e,t,k=7): bpy.data.objects[e['tail']].rotation_euler=(t*k,.12*math.sin(t*9),.12*math.cos(t*8))
def blob(m,sc=1,seed=0,parent=None,loc=(0,0,0),sub=6,keys=None,amp=.2,nuc=True):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1); o=meshobj(bm,m,parent,loc); o.scale=(sc,)*3; S=Vector((seed*11.3,seed*3.7,0)); me=o.data; base=[v.co.copy() for v in me.vertices]
    f=lambda d,k:1+amp*noise.noise(d*1.5+S+Vector((0,0,k*5.3)))+amp*.5*noise.noise(d*2.6+S+Vector((0,0,k*3.1)))+amp*.05*noise.noise(d*7+S)
    o.shape_key_add(name='b')
    for v,d in zip(o.data.shape_keys.key_blocks[0].data,base): v.co=d*f(d,0)
    for k in(1,2,3):
        s=o.shape_key_add(name=f'w{k}')
        for v,d in zip(s.data,base): v.co=d*f(d,k)
    for n,g in(keys or {}).items():
        s=o.shape_key_add(name=n)
        for v,d in zip(s.data,base): v.co=g(d)*f(d,0)
    if nuc:
        for a,b,c,r in((-.32,.1,.12,.32),(.02,-.12,.26,.3),(.3,.12,-.02,.31)): ball(NU(),r,(a,b,c),o,seg=28)
    return o
def wob(o,t,k=1.0,w=.33):
    b=o.data.shape_keys.key_blocks
    for i in(1,2,3): b[f'w{i}'].value=w*(.5+.5*math.sin(t*k*(1.6+.5*i)+i*2.1))
def anti(parent=None,sc=1):
    bm=bmesh.new(); capbm(bm,(0,0,.15),(0,0,1),.125,14)
    for x in(-1,1): capbm(bm,(x*.1,0,.02),(x*.58,0,-.52),.125,14); capbm(bm,(x*.3,0,.1),(x*.76,0,-.4),.085,12,mi=1)
    capbm(bm,(.0,.12,.3),(0,.12,.95),.07,10,mi=1); return meshobj(bm,[AB(),IV()],parent,sc=sc)
def ground(fn,size=60,n=300,loc=(0,0,0),m=None):
    x=np.linspace(-1,1,n); x=np.sign(x)*np.abs(x)**1.7*size/2; V=[(float(a),float(b),fn(float(a),float(b))) for b in x for a in x]; F=[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(n-1) for i in range(n-1)]
    me=bpy.data.meshes.new('g'); me.from_pydata(V,[],F); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.materials.append(m or TI()); o=link(bpy.data.objects.new('g',me)); o.location=loc; return o
def folds(x,y,a=1,s=0): 
    p=Vector((x*.22,y*.22,s)); return a*(1.1*noise.noise(p)+.55*(1-abs(noise.noise(p*2.3))*2)+.16*noise.noise(p*7)+.05*noise.noise(p*19))
def specks(n,box_,seed=3,r=.015,v=(.15,0,.08)):
    R=random.Random(seed); m=mat('speck',(1,.6,.3),.5,em=2.2,emc=(1,.45,.12),fog=False)
    for i in range(n):
        p=[R.uniform(*b) for b in box_]; o=ball(m,r*R.uniform(.5,1.5),p,seg=8); q=R.uniform(0,6)
        TR.append(([o],lambda t,o=o,p=p,q=q: setattr(o,'location',(p[0]+v[0]*t+.15*math.sin(t+q),p[1]+v[1]*t,p[2]+v[2]*t+.12*math.sin(t*1.3+q)))))
def cells(n,box_,sc=(.6,1.3),seed=5,v=(-.8,0,.1)):
    R=random.Random(seed); src=redcell(); src.hide_render=True
    for i in range(n):
        o=link(src.copy()); o.hide_render=False; k=R.uniform(*sc); o.scale=(k,)*3; p=[R.uniform(*b) for b in box_]; a=[R.uniform(0,6) for _ in range(3)]; w=[R.uniform(-.7,.7) for _ in range(3)]; u=R.uniform(.7,1.4)
        def f(t,o=o,p=p,a=a,w=w,u=u): o.location=(p[0]+v[0]*u*t,p[1]+v[1]*u*t,p[2]+v[2]*u*t); o.rotation_euler=[x+y*t for x,y in zip(a,w)]
        TR.append(([o],f))
class Cam:
    def __init__(s,pos,to,lens=50,f=2.0,focus=None):
        d=bpy.data.cameras.new('c'); s.o=link(bpy.data.objects.new('c',d)); d.lens=lens; d.sensor_fit='VERTICAL'; d.sensor_height=36; d.dof.use_dof=True; d.dof.aperture_fstop=f; d.clip_end=200; bpy.context.scene.camera=s.o; s.prev=None
        def fn(t):
            p,q=Vector(pos(t)),Vector(to(t)); p+=Vector((noise.noise((t*.6,0,1)),noise.noise((t*.6,5,1)),noise.noise((t*.6,9,1))))*.05
            s.o.location=p; e=(q-p).to_track_quat('-Z','Y').to_euler('XYZ',s.prev) if s.prev else (q-p).to_track_quat('-Z','Y').to_euler(); s.prev=e.copy(); s.o.rotation_euler=e; d.dof.focus_distance=(Vector(focus(t))-p).length if focus else (q-p).length
        TR.append(([s.o],fn,d))
def ease(t,a,b): x=max(0,min(1,(t-a)/(b-a))); return x*x*(3-2*x)
def pop(t,a,d=.35): x=max(0,min(1,(t-a)/d)); return 0 if x==0 else 1+2.7*(x-1)**3+1.7*(x-1)**2
def mix(a,b,k): return tuple(x+(y-x)*k for x,y in zip(a,b))
def bake(dur):
    sc=bpy.context.scene; n=round(dur*FPS); sc.render.fps=FPS; sc.frame_start=0; sc.frame_end=n-1
    for f in range(-1,n+1):
        t=f/FPS
        for r in TR: r[1](t)
        for r in TR:
            for o in r[0]:
                o.keyframe_insert('location',frame=f); o.keyframe_insert('rotation_euler',frame=f); o.keyframe_insert('scale',frame=f)
                if o.get('glow') is not None: o.keyframe_insert('color',frame=f)
                if o.type=='MESH' and o.data.shape_keys:
                    for k in o.data.shape_keys.key_blocks[1:]: k.keyframe_insert('value',frame=f)
            if len(r)>2: r[2].dof.keyframe_insert('focus_distance',frame=f)
def setup(w,h,samples=32,world=(.05,.012,.07),blur=True):
    s=bpy.context.scene; s.render.engine='BLENDER_EEVEE'; s.render.resolution_x=w; s.render.resolution_y=h; s.eevee.taa_render_samples=samples; s.render.use_motion_blur=blur; s.render.motion_blur_shutter=.45
    for k,v in(('use_raytracing',True),('use_shadows',True)):
        if hasattr(s.eevee,k): setattr(s.eevee,k,v)
    W=bpy.data.worlds.new('w'); s.world=W; W.use_nodes=True; b=W.node_tree.nodes.get('Background') or W.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value=(*world,1); b.inputs[1].default_value=1
    s.view_settings.view_transform='AgX'; 
    try: s.view_settings.look='AgX - Medium High Contrast'
    except Exception as e: print(e)
    s.render.image_settings.file_format='JPEG'; s.render.image_settings.quality=96
def rig(at=(0,0,1),k=1,key=(1,.78,.62),rim=(.62,.4,1)):
    x,y,z=at; light('AREA',(x-5,y-6,z+7),at,900*k,key,4); light('AREA',(x+6,y+5,z+5),at,1300*k,rim,4); light('AREA',(x-5,y+6,z+2),at,500*k,(1,.25,.4),5); light('AREA',(x+5,y-7,z+1),at,160*k,(.7,.6,1),6)
