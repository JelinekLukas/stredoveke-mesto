# Zvířata: kostra a svaly jako hladce spojené tvary (SDF) → jedna souvislá síť, barvy, zastínění, js/zvirata.js
# Použití: python3 zvirata.py [druh…]  (bez jména všechny a zápis do js/zvirata.js)
import numpy as np, sys, json, base64, gzip, pickle, os, trimesh
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
import fast_simplification as fs
from trimesh.ray.ray_pyembree import RayMeshIntersector as RR
H=os.path.dirname(os.path.abspath(__file__)); v=lambda *a:np.array(a,float)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
class S:
    """pole vzdáleností na mřížce; tvary se přidávají hladkým spojením"""
    def __init__(s,lo,hi,h): s.h=h; s.lo=v(*lo); s.ax=[np.arange(a,b,h,dtype=np.float32) for a,b in zip(lo,hi)]; s.f=np.full([len(a) for a in s.ax],9.,np.float32)
    def box(s,lo,hi):
        r=[slice(max(0,int((a-o)/s.h)-1),max(1,int((b-o)/s.h)+3)) for a,b,o in zip(lo,hi,s.lo)]; g=np.meshgrid(*[a[q] for a,q in zip(s.ax,r)],indexing='ij'); return tuple(r),g
    def put(s,r,d,k,op=1):
        a=s.f[r]
        if op>0: h=np.clip(.5+.5*(a-d)/k,0,1); s.f[r]=a*(1-h)+d*h-k*h*(1-h)
        else: h=np.clip(.5-.5*(a+d)/k,0,1); s.f[r]=a*(1-h)-d*h+k*h*(1-h)
    def bone(s,p,q,r0,r1,k=.05,sx=1.,op=1):
        """kužel se zaoblenými konci; sx zploští do strany"""
        p,q=v(*p),v(*q); m=max(r0,r1)*max(1,sx)+k+.03; r,(X,Y,Z)=s.box(np.minimum(p,q)-m,np.maximum(p,q)+m); cx=(p[0]+q[0])/2
        X=cx+(X-cx)/sx; p2,q2=p.copy(),q.copy(); p2[0]=cx+(p[0]-cx)/sx; q2[0]=cx+(q[0]-cx)/sx; d=q2-p2; L=d@d+1e-12; t=np.clip(((X-p2[0])*d[0]+(Y-p2[1])*d[1]+(Z-p2[2])*d[2])/L,0,1)
        e=np.sqrt((X-p2[0]-d[0]*t)**2+(Y-p2[1]-d[1]*t)**2+(Z-p2[2]-d[2]*t)**2)-(r0+(r1-r0)*t); s.put(r,(e*min(1,sx)).astype(np.float32),k,op)
    def path(s,P,R,k=.05,sx=1.):
        for i in range(len(P)-1): s.bone(P[i],P[i+1],R[i],R[i+1],k,sx)
    def ell(s,c,rad,k=.05,rot=None,op=1):
        c=v(*c); rad=v(*rad); m=rad.max()+k+.03; r,(X,Y,Z)=s.box(c-m,c+m); q=np.stack([X-c[0],Y-c[1],Z-c[2]],-1)
        if rot is not None: q=q@rot
        a=np.sqrt(((q/rad)**2).sum(-1)); b=np.sqrt(((q/rad**2)**2).sum(-1)); s.put(r,(a*(a-1)/(b+1e-9)).astype(np.float32),k,op)
    def mesh(s,g=None):
        f=s.f if g is None else s.f+g(*np.meshgrid(*s.ax,indexing='ij')); V,F,_,_=marching_cubes(f,0,spacing=(s.h,)*3); V=V+s.lo; t=trimesh.Trimesh(V,F[:,::-1],process=False)
        if t.volume<0: t.invert()
        c=t.split(only_watertight=False); return max(c,key=lambda q:len(q.faces))
def rotx(a): c,s=np.cos(a),np.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def rotz(a): c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def roty(a): c,s=np.cos(a),np.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def noise(P,f,seed=0):
    P=np.asarray(P)*f+seed*17.3; i=np.floor(P); q=P-i; q=q*q*(3-2*q); h=lambda a:(lambda x:x-np.floor(x))(np.sin(a@v(127.1,311.7,74.7))*43758.5453); o=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1): o=o+h(i+v(a,b,c))*(q[...,0] if a else 1-q[...,0])*(q[...,1] if b else 1-q[...,1])*(q[...,2] if c else 1-q[...,2])
    return o
class Kus:
    """výsledné zvíře: díly (poloha, normála, trojúhelníky, barevné váhy, povrch)"""
    def __init__(s): s.L=[]; s.kost=None; s.q=None; s.R=[]
    def add(s,P,N,T,col,lay,hd=0): n=len(P); s.R.append(s.kost); s.L.append((np.asarray(P,float),np.asarray(N,float),np.asarray(T,int),np.broadcast_to(col,(n,3)).astype(float).copy(),np.full(n,lay),np.broadcast_to(hd,(n,)).astype(float).copy()))
    def body(s,t,target,colf,lay,hdf):
        P,T=fs.simplify(t.vertices.astype(np.float32),t.faces.astype(np.int32),target_count=target,agg=4); K=cKDTree(t.vertices); d,j=K.query(P,k=6); N=t.vertex_normals[j].mean(1); N/=np.linalg.norm(N,axis=1)[:,None]; s.add(P,N,T,colf(P,N),lay,hdf(P))
    def tube(s,P,R,n,col,lay,hd=0,sx=1.,cap=True):
        P=np.array(P,float); m=len(P); R=np.broadcast_to(R,(m,)); d=np.gradient(P,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]; X=[];N=[];T=[]; up=v(0,0,1) if abs(d[:,2]).mean()<.8 else v(0,1,0)
        for i in range(m):
            a=np.cross(up,d[i]); a/=np.linalg.norm(a)+1e-9; b=np.cross(d[i],a)
            for j in range(n): w=(j+.5)/n*2*np.pi; o=a*np.cos(w)*sx+b*np.sin(w); X.append(P[i]+o*R[i]); N.append(o/np.linalg.norm(o))
        for i in range(m-1):
            for j in range(n): a=i*n+j; b=i*n+(j+1)%n; T+=[[a,b,b+n],[a,b+n,a+n]]
        if cap:
            for i,g in((0,-1),(m-1,1)):
                c=len(X); X.append(P[i]); N.append(d[i]*g)
                for j in range(n): a=i*n+j; b=i*n+(j+1)%n; T.append([c,b,a] if g<0 else [c,a,b])
        X=np.array(X); T=np.array(T); fn=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); 
        if (fn*np.array(N)[T].sum(1)).sum()<0: T=T[:,::-1]
        s.add(X,N,T,col,lay,hd)
    def ball(s,c,r,col,lay,hd=0,sub=1,rot=None):
        t=trimesh.creation.icosphere(sub); q=t.vertices*np.broadcast_to(r,(3,)); n=t.vertices/np.broadcast_to(r,(3,)); n/=np.linalg.norm(n,axis=1)[:,None]
        if rot is not None: q=q@rot.T; n=n@rot.T
        s.add(q+v(*c),n,t.faces,col,lay,hd)
    def leaf(s,P,W,n,col,lay,hd=0,t=.004):
        """list, pero nebo ucho: střední čára P, šířka W, směr plochy n"""
        P=np.array(P,float); m=len(P); W=np.broadcast_to(W,(m,)); n=np.array(n,float); d=np.gradient(P,axis=0); X=[];N=[];T=[]
        for i in range(m):
            a=np.cross(d[i],n); a/=np.linalg.norm(a)+1e-9; u=np.cross(a,d[i]); u/=np.linalg.norm(u)+1e-9
            for o,h,nn in((a*W[i],0,a*.8+u*.4),(v(0,0,0),t,u),(-a*W[i],0,-a*.8+u*.4),(v(0,0,0),-t,-u)): X.append(P[i]+o+u*h); N.append(nn/np.linalg.norm(nn))
        for i in range(m-1):
            for j in range(4): a=i*4+j; b=i*4+(j+1)%4; T+=[[a,b,b+4],[a,b+4,a+4]]
        X=np.array(X); T=np.array(T); fn=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])
        if (fn*np.array(N)[T].sum(1)).sum()<0: T=T[:,::-1]
        s.add(X,N,T,col,lay,hd)
    def done(s,zem=True):
        o=0;P=[];N=[];T=[];C=[];L=[];W=[]
        for p,n,t,c,l,w in s.L: P.append(p);N.append(n);T.append(t+o);C.append(c);L.append(l);W.append(w); o+=len(p)
        P,N,T,C,L,W=np.vstack(P),np.vstack(N),np.vstack(T),np.vstack(C),np.concatenate(L),np.concatenate(W); X=P;F=T
        if zem: X=np.vstack([P,[[-5,0,-5],[5,0,-5],[5,0,5],[-5,0,5]]]); F=np.vstack([T,[[o,o+2,o+1],[o,o+3,o+2]]])
        r=RR(trimesh.Trimesh(X,F,process=False)); n=40; i=np.arange(n)+.5; ph=i*2.39996; c=np.sqrt(1-i/n); loc=np.stack([np.cos(ph)*np.sqrt(1-c*c),np.sin(ph)*np.sqrt(1-c*c),c],1)
        a=np.where(abs(N[:,[1]])<.9,[[0,1,0]],[[1,0,0]]); tx=np.cross(a,N); tx/=np.linalg.norm(tx,axis=1)[:,None]+1e-9; ty=np.cross(N,tx); hit=np.zeros(len(N)); D=.35
        for l in loc:
            d=tx*l[0]+ty*l[1]+N*l[2]; q=P+N*.004; lo,ir,_=r.intersects_location(q,d,multiple_hits=False); np.add.at(hit,ir,np.clip(1-np.linalg.norm(lo-q[ir],axis=1)/D,0,1))
        J,G=np.zeros((o,4),int),np.zeros((o,4)); a=0
        for (p,*_),k in zip(s.L,s.R): J[a:a+len(p)],G[a:a+len(p)]=vahy(p,s.q,k); a+=len(p)
        return dict(P=P,N=N,T=T,C=C,L=L,W=W,ao=1-.85*hit/n,J=J,G=G,q=kostra(s.q))
# Kosti: 0 trup, 1-3 krk, 4 hlava, 5-6 ocas, 7-8 uši (u ptáků křídla), 9+4*noha+díl (díl 0 shora až 3 kopyto)
KOSTI=25
def cara(P,a,b):
    '''nejbližší místo na úsečce a vzdálenost od ní'''
    d=b-a; t=np.clip((P-a)@d/(d@d),0,1); return t,np.linalg.norm(P-a-t[:,None]*d,axis=1)
def kostra(q):
    n=lambda p:[round(float(x),4) for x in p]; o=dict(krk=[n(p) for p in q['krk'][0]]+[n(q['o'])],uhel=q['uhel'],nos=q['nos'],nohy=[[n(p) for p in P] for _,_,P in q['_p']],ocas=[n(p) for p in q['ocas']],usi=[n(p) for p in q['usi']])
    if q.get('pase_'): k,(h,a)=q['pase_']; o['dolu']=dict(krk=[n(p) for p in k]+[n(h)],uhel=a)
    return o
def vahy(P,q,kost=None):
    '''váhy kostí pro body P; kost = díl, který patří celý jedné kosti'''
    n=len(P); W=np.zeros((n,KOSTI))
    if isinstance(kost,int): W[:,kost]=1
    elif kost=='ocas': a,b=q['ocas'][:2]; t=ss(b[1]+.12*(a[1]-b[1]),b[1]-.25*(a[1]-b[1]),P[:,1]); u=ss(-.03,.05,np.linalg.norm(P-v(*a),axis=1)); W[:,0]=1-u; W[:,5]=u*(1-t); W[:,6]=u*t
    else:
        K=[v(*p) for p in q['krk'][0]]+[v(*q['o'])]; r=list(q['krk'][1])+[q['krk'][1][-1]]; m=len(K)-1; D=[K[i+1]-K[i] for i in range(m)]; D=[d/np.linalg.norm(d) for d in D]
        ds=np.min([cara(P,K[i],K[i+1])[1]/(r[i]+(r[i+1]-r[i])*cara(P,K[i],K[i+1])[0]) for i in range(m)]+[cara(P,K[-1],K[-1]+q['Rm']@v(0,0,q['nos']))[1]/r[-1]],axis=0); near=1-ss(1.35,2.3,ds)
        t=[]
        for i in range(m+1):
            d=D[0] if i==0 else q['Rm']@v(0,0,1) if i==m else (D[i-1]+D[i])/np.linalg.norm(D[i-1]+D[i]); w=r[i]*(.95 if i==0 else .75 if i<m else .55); t.append(ss(-w*(.55 if i==0 else 1 if i<m else 1.7),w*(1.25 if i==0 else 1 if i<m else .25),(P-K[i])@d))
        t[0]=t[0]*near; c=np.ones(n); W[:,0]=1-t[0]; c=t[0]
        for i in range(1,m+1): b=min(i,3); W[:,b]+=c*(1-t[i]); c=c*t[i]
        W[:,4]+=c; h=t[m]*(1-ss(1.15*r[-1],1.75*r[-1],cara(P,K[-1],K[-1]+q['Rm']@v(0,0,q['nos']))[1])); W*=1-h[:,None]; W[:,4]+=h # týl a čelist drží s hlavou, i když se krk ohne
        for l,(s_,f,J) in enumerate(q['_p']):
            J=[v(*p) for p in J]; R=q['pol'][0 if f>0 else 1]; k=len(J)-1; best=np.full(n,9.); 
            for i in range(k): a,d=cara(P,J[i],J[i+1]); best=np.minimum(best,d/(R[i]+(R[i+1]-R[i])*a))
            jen=ss(J[1][1]+.25*(J[0][1]-J[1][1]),J[1][1]-.25*(J[1][1]-J[2][1]),P[:,1]); M=(1-ss(1.15+1.0*jen,1.95+2.2*jen,best))*ss(-.02,.45*abs(J[1][0]),P[:,0]*s_)*(1-ss(J[1][1],J[0][1]+R[0]*.9,P[:,1])*.92); M=np.where(P[:,1]<J[2][1],(best<4.5)*(P[:,0]*s_>0),M)
            u=np.ones(n); w=np.zeros((n,4))
            for i in range(1,4): d=J[i]-J[i-1]; d=d/np.linalg.norm(d); e=J[i+1]-J[i]; e=e/np.linalg.norm(e); d=(d+e)/np.linalg.norm(d+e); h=R[i]*(.95 if i<3 else .7); t_=ss(-h,h,(P-J[i])@d); w[:,i-1]=u*(1-t_); u=u*t_
            w[:,3]=u; W*=1-M[:,None]; W[:,9+4*l:13+4*l]+=w*M[:,None]
    j=np.argsort(-W,axis=1)[:,:4]; g=np.take_along_axis(W,j,1); g[g<.02]=0; return j,g/g.sum(1)[:,None]
FUR,HLADKE,VLNA,PERI,ROH=0,1,2,3,4  # povrchy
B0,B1,B2=v(1,0,0),v(0,1,0),v(0,0,1) # barvy: srst, druhá barva (břicho, skvrny), tmavá (kopyta, nos, hříva)
def lit(r,g,b): return v(-r,-g,-b) # pevná barva
NOHA=[(1,1),(-1,1),(1,-1),(-1,-1)]
def ctvernozec(sp,poza,h):
    q=dict(sp); q.update(sp.get(poza,{})); e=S(q['lo'],q['hi'],h); K=q.get('k',.07)
    for a in q['trup']: e.bone(*a[:4],k=K,sx=a[4] if len(a)>4 else 1)
    for a in q['svaly']:
        for s in(1,-1): m=lambda p:(p[0]*s,p[1],p[2]); e.bone(m(a[0]),m(a[1]),a[2],a[3],k=a[4] if len(a)>4 else K)
    e.path(*q['krk'][:2],k=K,sx=q['krk'][2])
    for x in q.get('navic',[]): e.bone(*x[:4],k=x[5],sx=x[4])
    # hlava ve vlastních osách: z od týlu k nosu, y nahoru
    o,a=v(*q['hlava'][0]),q['hlava'][1]; Rm=rotx(a); w=lambda p:tuple(o+Rm@v(*p))
    for a_ in q['lebka']: e.bone(w(a_[0]),w(a_[1]),a_[2],a_[3],k=a_[5] if len(a_)>5 else .035,sx=a_[4])
    for a_ in q['lebka2']:
        for s in(1,-1): e.bone(w((a_[0][0]*s,)+a_[0][1:]),w((a_[1][0]*s,)+a_[1][1:]),a_[2],a_[3],k=a_[4])
    for c,r_ in q.get('dulky',[]):
        for s in(1,-1): e.ell(w((c[0]*s,c[1],c[2])),(r_,r_,r_),k=.014,op=-1)
    for (s,f),dz in zip(NOHA,q['krok']):
        L=q['predni'] if f>0 else q['zadni']; n=len(L); P=[(s*p[0],p[1],p[2]+dz*(1-max(0,min(1,(p[1]-.02)/(L[0][1]))))) for p,_,_ in L]
        for i in range(n-1): e.bone(P[i],P[i+1],L[i][1],L[i+1][1],k=L[i][2])
        for i in range(1,n-1):
            if len(L[i])>2 and L[i][1]: pass
        for j in q['klouby'][0 if f>0 else 1]: e.ell(P[j[0]],(j[1],j[1]*1.12,j[1]*1.05),k=.03)
        q.setdefault('_p',[]).append((s,f,P))
    q['w']=w; q['Rm']=Rm; q['o']=o; q['e']=e; q['uhel']=a; q['pase_']=(sp['pase']['krk'][0],sp['pase']['hlava']); q['pol']=[[p[1] for p in q[n]] for n in('predni','zadni')]; q['usi']=[(0,0,0)]*2; return q
def hlavove(q):
    a,b=v(*q['krk'][0][0]),q['w']((0,0,q['nos'])); d=b-a; L=d@d; return lambda P:np.clip(((P-a)@d)/L,0,1)
def kopyta(K,q,r,hy,klin=0):
    K.q=q
    for l,(s,f,P) in enumerate(q['_p']):
        c=v(*P[-1]); K.kost=12+4*l
        for g in((-1,1) if klin else (0,)): K.tube([(c[0]+g*r*.42,0.001,c[2]+r*.18),(c[0]+g*r*.40,hy*.5,c[2]+r*.06),(c[0]+g*r*.36,hy,c[2]-r*.10)],[r*(.70 if klin else 1.12),r*(.62 if klin else 1.0),r*(.52 if klin else .86)],8 if klin else 11,B2,ROH)
    K.kost=None
def oci(K,q,c,r,hd=1):
    K.kost=4
    for s in(1,-1): K.ball(q['w']((c[0]*s,c[1],c[2])),(r,r,r),lit(.030,.018,.012),HLADKE,hd,2)
    K.kost=None
def ucho(K,q,c,smer,L,W,hd=1,col=B0,mis=.0):
    for s in(1,-1):
        i=0 if s>0 else 1; p=v(*q['w']((c[0]*s,c[1],c[2]))); q['usi'][i]=tuple(p); K.kost=7+i; d=q['Rm']@v(smer[0]*s,smer[1],smer[2]); d/=np.linalg.norm(d); n=q['Rm']@v(.25*s,.35,.9) if mis==0 else q['Rm']@v(*(mis[0]*s,)+mis[1:]); t=np.linspace(0,1,6); K.leaf([p+d*L*x-v(0,1,0)*L*.10*x*x for x in t],W*np.interp(t,np.linspace(0,1,7),[.45,.80,1,.98,.80,.48,.06]),n,col,FUR,hd,W*.22)
    K.kost=None
def povrch(t):
    """(bod, výška) → bod vytlačený nad povrch těla"""
    kd=cKDTree(t.vertices); N=t.vertex_normals
    def f(p,h,lep=False): j=kd.query(p)[1]; n=N[j]; a=(p-t.vertices[j])@n; return p+n*(h-a) if lep or a<h else p
    return f
def prameny(K,kor,delka,n,r,col,rng,smer=v(0,-1,0),hd=0,mav=.25,sv=None,m=5,n3=0):
    """hříva a ocas: zužující se prameny; kor(t) → bod a směr odsazení"""
    for i in range(n):
        t=(i+rng.random())/n; p,o=kor(t); l=delka(t)*rng.uniform(.75,1.08); d=smer+o*.9+rng.normal(0,mav*.35,3); P=[p]
        for j in range(m): d=d*.72+smer*.28+rng.normal(0,.05,3); d/=np.linalg.norm(d); P.append(P[-1]+d*l/m if sv is None else sv(P[-1]+d*l/m,r*(.7+.5*rng.random())))
        h=hd(p) if callable(hd) else hd; K.tube(P,r*np.interp(np.linspace(0,1,m+1),[0,.17,.33,.5,.67,.83,1],[.55,1,1.05,.95,.75,.45,.08])*rng.uniform(.8,1.2),3,col,FUR,h,1.0,False)
VSE=dict(krava=('krava','stoj'),kun=('kun','stoj'),ovce=('ovce','stoj'),prase=('prase','stoj'),slepice=('slepice','stoj'),kohout=('kohout','stoj'),kachna=('kachna','stoj'),holub=('holub','stoj'))
def vyrob(n):
    import druhy; d,p=VSE[n]; K=druhy.ptak(d,p) if d in('slepice','kohout','kachna','holub') else getattr(druhy,d)(p); return K.done()
def uloz(cil):
    """js/zvirata.js: poloha 1/8000 m, normála, povrch, barva (váhy tří barev, nebo pevná barva), zastínění, váha hlavy, čtyři kosti a jejich váhy"""
    import gzip; H_={}; bv=bi=b''; nv=ni=0
    def dal(r,k=.17):
        # hrubá podoba do dálky: vlastnosti bodů se vezmou z nejbližšího původního bodu
        P,T=fs.simplify(r['P'].astype(np.float32),r['T'].astype(np.int32),target_count=max(220,int(len(r['T'])*k)),agg=5); j=cKDTree(r['P']).query(P)[1]; o={a:r[a][j] for a in('N','C','L','W','ao','J','G')}; return dict(P=P,T=T,**o)
    R_={n:pickle.load(open(f'{H}/data/{n}.pkl','rb')) for n in VSE}; R_.update({n+'~':dal(r) for n,r in list(R_.items())})
    for n,r in R_.items():
        m=len(r['P']); a=np.zeros(m,dtype=[('p','<i2',3),('n','i1',3),('l','u1'),('c','u1',3),('k','u1'),('a','u1'),('w','u1'),('j','u1',4),('g','u1',4)]); a['p']=np.clip(np.round(r['P']*8000),-32767,32767); a['n']=np.round(r['N']*127); a['l']=r['L']; f=r['C'].min(1)<0
        a['c']=np.where(f[:,None],np.sqrt(np.abs(r['C'])),np.clip(r['C'],0,1))*255+.5; a['k']=f; a['a']=np.clip(r['ao'],0,1)*255; a['w']=np.clip(r['W'],0,1)*255+.5; a['j']=r['J']; g=np.floor(r['G']*255+.5).astype(int); g[:,0]+=255-g.sum(1); a['g']=g; t=r['T'].astype('<u2').ravel(); H_[n]=[nv,m,ni,len(t)]; bv+=a.tobytes(); bi+=t.tobytes(); nv+=m; ni+=len(t)
    z=base64.b64encode(gzip.compress(bv+bi,9,mtime=0)).decode()
    open(cil,'w').write('// Modely zvířat. Soubor vyrábí tools/zvirata/zvirata.py, ručně se neupravuje.\nexport const DILY = '+json.dumps(H_,separators=(',',':'))+';\n/** klouby pro pohyb: krk až k hlavě, sklon hlavy, nohy shora ke kopytu, ocas, uši; dolu = krk při pasení */\nexport const KLOUBY = '+json.dumps({n:R_[n]['q'] for n in VSE},separators=(',',':'))+';\nconst Z = "'+z+'";\nconst b = atob(Z), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);\nexport const DATA = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream(\'gzip\'))).arrayBuffer()), POCET = '+str(nv)+';\n'); print(nv,ni//3,len(z))
if __name__=='__main__':
    os.makedirs(H+'/data',exist_ok=True); chci=sys.argv[1:] or list(VSE)
    from multiprocessing import Pool
    with Pool(3) as p: R=p.map(vyrob,chci)
    for n,r in zip(chci,R): pickle.dump(r,open(f'{H}/data/{n}.pkl','wb')); print(n,len(r['P']),len(r['T']),np.round(r['P'].min(0),2),np.round(r['P'].max(0),2))
    uloz(H+'/../../js/zvirata.js')
