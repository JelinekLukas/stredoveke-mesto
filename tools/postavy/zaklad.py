# společné: načtení těla, tvary, póza
import json,os,numpy as np
D=os.environ.get('POSTAVY_DATA',os.path.dirname(os.path.abspath(__file__))+'/data')+'/'  # stažená data, viz stahni.sh
V=[];F={};c=None
for l in open(D+'base.obj'):
    if l[:2]=='v ': V.append([float(x) for x in l.split()[1:4]])
    elif l[0]=='g': c=l.split()[1]
    elif l[0]=='f': F.setdefault(c,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
V=np.array(V)
def tgt(n):
    o=np.zeros_like(V)
    for l in open(D+'t/'+n+'.target'):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); o[int(a[0])]=[float(x) for x in a[1:4]]
    return o
S=json.load(open(D+'default.mhskel')); B=S['bones']; W0=json.load(open(D+'default_weights.mhw'))['weights']
names=list(B); idx={n:i for i,n in enumerate(names)}
W=np.zeros((len(V),len(names)))
for n,L in W0.items():
    for v,w in L: W[int(v),idx[n]]=w
s=W.sum(1); W[s>0]/=s[s>0][:,None]; W[s==0,idx['root']]=1
def joints(P): return {k:P[v].mean(0) for k,v in S['joints'].items()}
def rot(ax,a):
    ax=np.array(ax,float); ax/=np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def between(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b
    if np.linalg.norm(v)<1e-9: return np.eye(3)
    return rot(v,np.arctan2(np.linalg.norm(v),c))
def aff(R,p,q): return R,q-R@p      # x -> R x + t, bod p do q
def desc(n):
    o={n}; k=0
    while k!=len(o): k=len(o); o|={m for m in names if B[m]['parent'] in o}
    return list(o)
def order():
    o=[]; 
    def go(n):
        o.append(n)
        for m in names:
            if B[m]['parent']==n: go(m)
    go('root'); return o
ORD=order()
def shape(fem,mus=.35,ideal=.6):
    P=V.copy(); g='female' if fem else 'male'
    P+=tgt('caucasian-%s-young'%g)+tgt('universal-%s-young-averagemuscle-averageweight'%g)*(1 if fem else 1-mus)
    if not fem: P+=mus*tgt('universal-male-young-maxmuscle-averageweight')
    P+=ideal*tgt(g+'-young-averagemuscle-averageweight-idealproportions'); return P
HX=[.235,.205]
def pose(P0,fem,grip):
    """klidová póza hry; grip 1 = sevřená pěst kolem násady podél osy z, 0 = uvolněná dlaň"""
    J=joints(P0); H=lambda n:J[n+'____head']; T=lambda n:J[n+'____tail']
    top=P0[F['body']].reshape(-1,3)[:,1]; k=1.77/(top.max()-top.min()); y0=top.min(); P=(P0-[0,y0,0])*k; J={a:(b-[0,y0,0])*k for a,b in J.items()}
    z0=(H('upperarm01.L')[2]+H('upperleg01.L')[2])/2; P=P-[0,0,z0]; J={a:b-[0,0,z0] for a,b in J.items()}
    G={}
    for n in ORD:
        p=B[n]['parent']; G[n]=G[p] if p else (np.eye(3),np.zeros(3))
        side=1 if n.endswith('.L') else -1; b=n[:-2] if n[-2:] in('.L','.R') else n; X=lambda v:np.array([side*v[0],v[1],v[2]])
        at=lambda q:G[p][0]@q+G[p][1]
        hx=HX[fem]; sh=lambda:at(H('upperarm01.'+n[-1]))
        if b in('upperarm01','upperarm02'):
            a,e=H('upperarm01.'+n[-1]),H('lowerarm01.'+n[-1]); s_=G['shoulder01.'+n[-1]]; A=s_[0]@a+s_[1]; TA=np.array([side*[.186,.162][fem],1.40,0]); TE=X([hx-.022,1.12,-.004])
            R=between(e-a,TE-TA); l=np.linalg.norm(TE-TA)/np.linalg.norm(e-a); u=(e-a)/np.linalg.norm(e-a); M=R@(np.eye(3)+(l-1)*np.outer(u,u)); G[n]=aff(M,a,TA)
        elif b in('lowerarm01','lowerarm02','wrist'):
            e,w=H('lowerarm01.'+n[-1]),H('wrist.'+n[-1]); TE=X([hx-.022,1.12,-.004]); TW=X([hx+.012,.905,.004])
            f=(H('finger3-1.'+n[-1])+H('finger4-1.'+n[-1]))/2-w; kn=H('finger2-1.'+n[-1])-H('finger5-1.'+n[-1]); f/=np.linalg.norm(f); kn-=f*(kn@f); kn/=np.linalg.norm(kn)
            A=np.stack([f,kn,np.cross(f,kn)],1); tf=np.array([side*-.03,-1,0]); tf/=np.linalg.norm(tf); tk=np.array([0,0,1.]); tk-=tf*(tk@tf); C=np.stack([tf,tk,np.cross(tf,tk)],1); Rh=C@A.T
            R=between(w-e,TW-TE); ln=np.linalg.norm(TW-TE)/np.linalg.norm(w-e); u=(w-e)/np.linalg.norm(w-e)
            tw=R.T@Rh; # zbytkové zkroucení kolem předloktí
            r=R@u; v0=R@kn; v1=tk; v0-=r*(v0@r); v1=v1-r*(v1@r); an=np.arctan2(np.cross(v0,v1)@r,v0@v1); q={'lowerarm01':.25,'lowerarm02':.75,'wrist':1}[b]
            if b=='wrist': G[n]=aff(Rh,w,TW)
            else: G[n]=aff(rot(r,an*q)@R@(np.eye(3)+(ln-1)*np.outer(u,u)),e,TE)
        elif b in('clavicle','shoulder01'):
            if b=='clavicle':
                a,e=H(n),H('upperarm01.'+n[-1]); A=at(a); E_=at(e); TA=np.array([side*[.186,.162][fem],1.40,0]); R=between(E_-A,TA-A); l=np.linalg.norm(TA-A)/np.linalg.norm(E_-A); u=(E_-A)/np.linalg.norm(E_-A); M=R@(np.eye(3)+(l-1)*np.outer(u,u)); G[n]=(M@G[p][0],M@(G[p][1]-A)+A)
        elif b.startswith('finger'):
            f,j=int(b[6]),int(b[8]); h=H(n)
            if f==1: a=({1:[.25,.55,.1],2:.55,3:.6} if grip else {1:[.05,.12,0],2:.2,3:.2})[j]; Q=rot([0,1,0],-side*a[1])@rot([1,0,0],a[0])@rot([0,0,1],-side*a[2]) if j==1 else rot(np.array([side*.35,.75,-.3])*1.0,-side*a)
            else: a=({1:1.05,2:1.5,3:.95} if grip else {1:.28+.05*f,2:.42,3:.25})[j]; Q=rot([0,0,1],-side*a)
            M,t=G[p]; G[n]=(Q@M,Q@(-at(h))+at(h)+Q@t)
        elif b in('upperleg01','upperleg02'):
            a,e=H('upperleg01.'+n[-1]),H('lowerleg01.'+n[-1]); lx=.08 if fem else .095; TA=X([abs(a[0]),.92,0]); TE=X([lx,.48,.0]); R=between(e-a,TE-TA); l=np.linalg.norm(TE-TA)/np.linalg.norm(e-a); u=(e-a)/np.linalg.norm(e-a); G[n]=aff(R@(np.eye(3)+(l-1)*np.outer(u,u)),a,TA)
        elif b in('lowerleg01','lowerleg02'):
            e,w=H('lowerleg01.'+n[-1]),H('foot.'+n[-1]); lx=.08 if fem else .095; TE=X([lx,.48,0]); TW=X([lx,.075,-.03]); R=between(w-e,TW-TE); l=np.linalg.norm(TW-TE)/np.linalg.norm(w-e); u=(w-e)/np.linalg.norm(w-e); G[n]=aff(R@(np.eye(3)+(l-1)*np.outer(u,u)),e,TE)
        elif b=='foot': lx=.08 if fem else .095; G[n]=aff(rot([0,1,0],side*.12),H(n),X([lx,H(n)[1],-.03]))
        elif b=='root':
            # trup: výška kyčlí a ramen podle hry
            h0=H('upperleg01.L')[1]; s0=H('upperarm01.L')[1]; q=(1.40-.92)/(s0-h0); G[n]=(np.diag([1,q,1]),np.array([0,.92-h0*q,0]))
        elif b in('neck01','head'):
            M,t=G[p]; 
            if b=='head': G[n]=aff(np.eye(3),H(n),at(H(n)))
    if grip=='J': return {n:(G[n][0]@H(n)+G[n][1]) for n in names},J
    out=np.zeros_like(P)
    for i,n in enumerate(names):
        w=W[:,i]; m=w>0
        if m.any(): R,t=G[n]; out[m]+=w[m][:,None]*(P[m]@R.T+t)
    top=out[np.unique(F['body'])][:,1].max(); return out
def tri(q): return [t for f in q for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])] if len(q[0])==4 else q
def normals(P,T):
    T=np.asarray(T); n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); o=np.zeros_like(P)
    for i in range(3): np.add.at(o,T[:,i],n)
    l=np.linalg.norm(o,axis=1); return o/np.where(l>0,l,1)[:,None]
