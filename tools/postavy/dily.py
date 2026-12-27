# díly postav: hlava, ruce, oblečení, vlasy, vousy; tři úrovně podrobnosti
from zaklad import *
import fast_simplification as fs, trimesh, sys
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
rng=np.random.default_rng(7)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def sel(names_,): return sum(W[:,idx[n]] for n in names_)
ARM=[n for s in'LR' for n in desc('upperarm01.'+s)]; FORE=[n for s in'LR' for n in desc('lowerarm01.'+s)]; LEG=[n for s in'LR' for n in desc('upperleg01.'+s)]; SHIN=[n for s in'LR' for n in desc('lowerleg01.'+s)]
wH=sel(desc('head'))+.75*W[:,idx['neck03']]+.42*W[:,idx['neck02']]+.12*W[:,idx['neck01']]
wA,wE,wL,wK=sel(ARM),sel(FORE),sel(LEG),sel(SHIN)
class M:
    """síť s vlastnostmi: 0-2 poloha, 3 paže, 4 loket, 5 noha, 6 koleno, 7 hlava, 8-10 posun výrazu, 11 druh výrazu, 12-13 uv"""
    def __init__(s,X,T): s.X=X; s.T=np.asarray(T,int)
    def copy(s): return M(s.X.copy(),s.T.copy())
    @property
    def P(s): return s.X[:,:3]
    def clean(s):
        u,inv=np.unique(s.T,return_inverse=True); s.X=s.X[u]; s.T=inv.reshape(-1,3); return s
    def faces(s,mask): s.T=s.T[mask[s.T].all(1)]; return s.clean()
    def nor(s): return normals(s.P,s.T)
    def adj(s):
        n=len(s.X); e=np.vstack([s.T[:,[0,1]],s.T[:,[1,2]],s.T[:,[2,0]]]); e=np.vstack([e,e[:,::-1]]); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)).tocsr(); A.data[:]=1; return A
    def border(s):
        e=np.sort(np.vstack([s.T[:,[0,1]],s.T[:,[1,2]],s.T[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); b=np.zeros(len(s.X),bool); b[u[c==1].ravel()]=True; return b
    def smooth(s,it,k=.5,mask=None,keep=False):
        A=s.adj(); d=np.maximum(1,np.asarray(A.sum(1)).ravel()); b=s.border(); m=(1. if mask is None else mask)*k*np.where(b,0,1); m=np.broadcast_to(m,(len(s.X),))[:,None]
        for _ in range(it):
            s.X[:,:3]+=m*((A@s.P)/d[:,None]-s.P)
            if keep: s.X[:,:3]-=m*1.02*((A@s.P)/d[:,None]-s.P)
        return s
    def push(s,o,n=None): s.X[:,:3]+=(s.nor() if n is None else n)*np.broadcast_to(o,(len(s.X),))[:,None]; return s
    def loop(s):
        T=s.T; n=len(s.X); E=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); op=np.concatenate([T[:,2],T[:,0],T[:,1]]); q=np.sort(E,1); u,inv,c=np.unique(q,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel()
        so=np.zeros((len(u),s.X.shape[1])); np.add.at(so,inv,s.X[op]); a=s.X[u[:,0]]+s.X[u[:,1]]; mid=np.where((c==2)[:,None],a*.375+so*.125,a*.5)
        A=s.adj(); d=np.asarray(A.sum(1)).ravel(); b=s.border(); be=np.where(d>3,3/(8*np.maximum(d,1)),3/16); V_=s.X*(1-d*be)[:,None]+(A@s.X)*be[:,None]
        bu=u[c==1]; sb=np.zeros_like(s.X); np.add.at(sb,bu[:,0],s.X[bu[:,1]]); np.add.at(sb,bu[:,1],s.X[bu[:,0]]); cb=np.bincount(bu.ravel(),minlength=n)[:,None]; V_[b]=s.X[b]*.75+(sb/np.maximum(cb,1))[b]*.25; V_[:,11]=s.X[:,11]; mid[:,11]=s.X[u[:,0],11]
        m=n+inv.reshape(3,-1).T; T2=np.vstack([np.stack([T[:,0],m[:,0],m[:,2]],1),np.stack([T[:,1],m[:,1],m[:,0]],1),np.stack([T[:,2],m[:,2],m[:,1]],1),m]); return M(np.vstack([V_,mid]),T2)
def part(P,P1,faces,mor=None):
    X=np.zeros((len(P),14)); X[:,:3]=P; X[:,3]=wA; X[:,4]=wE; X[:,5]=wL; X[:,6]=wK; X[:,7]=np.clip(wH,0,1)
    if mor is not None: X[:,8:12]=mor
    return M(X,tri(faces)).clean()
def ao(m,occ,dist=.12,n=48,k=1.):
    t=trimesh.Trimesh(occ.P,occ.T,process=False); from trimesh.ray.ray_pyembree import RayMeshIntersector as R
    r=R(t); N=m.nor(); i=np.arange(n)+.5; ph=i*2.39996; c=np.sqrt(1-i/n); loc=np.stack([np.cos(ph)*np.sqrt(1-c*c),np.sin(ph)*np.sqrt(1-c*c),c],1)
    a=np.where(abs(N[:,[1]])<.9,[[0,1,0]],[[1,0,0]]); tx=np.cross(a,N); tx/=np.linalg.norm(tx,axis=1)[:,None]+1e-9; ty=np.cross(N,tx); hit=np.zeros(len(N))
    for l in loc:
        d=tx*l[0]+ty*l[1]+N*l[2]; o=m.P+N*.0015; loc_,ir,_=r.intersects_location(o,d,multiple_hits=False); dd=np.linalg.norm(loc_-o[ir],axis=1); np.add.at(hit,ir,np.clip(1-dd/dist,0,1))
    return 1-k*hit/n
def join(*L):
    X=[];T=[];o=0
    for m in L: X.append(m.X); T.append(m.T+o); o+=len(m.X)
    return M(np.vstack(X),np.vstack(T))
def simp_(m,N_,ao_,target,agg=5):
    """zjednodušení se zachováním vlastností: nový vrchol bere vše z nejbližšího původního"""
    if target>=len(m.T): return m.copy(),N_,ao_
    b=m.border(); P,T,col=fs.simplify(m.P.astype(np.float32),m.T.astype(np.int32),target_count=int(target),agg=agg,return_collapses=True); P2,T2,mp=fs.replay_simplification(m.P.astype(np.float32),m.T.astype(np.int32),col)
    X=np.zeros((len(P2),m.X.shape[1])); NN=np.zeros((len(P2),3)); A=np.zeros(len(P2)); d=np.linalg.norm(m.P-P2[mp],axis=1); best=np.full(len(P2),1e9); who=np.zeros(len(P2),int)
    o=np.argsort(-d); who[mp[o]]=o; cnt=np.zeros(len(P2)); np.add.at(cnt,mp,1); w=1/(d+1e-4); sw=np.zeros(len(P2)); np.add.at(sw,mp,w); np.add.at(X,mp,m.X*w[:,None]); X/=np.maximum(sw,1e-9)[:,None]; np.add.at(NN,mp,N_*w[:,None]); np.add.at(A,mp,ao_*w); A/=np.maximum(sw,1e-9); X[:,:3]=P2; X[:,11]=m.X[who,11]; l=np.linalg.norm(NN,axis=1); NN/=np.where(l>0,l,1)[:,None]; r=M(X,T2); u,inv=np.unique(r.T,return_inverse=True); r.X=r.X[u]; r.T=inv.reshape(-1,3); return r,NN[u],A[u]
def boxuv(m,N_,off=(0,0)):
    """uv v metrech: válcově podle převládajícího směru, švy rozdělí vrcholy"""
    c=np.cross(m.P[m.T[:,1]]-m.P[m.T[:,0]],m.P[m.T[:,2]]-m.P[m.T[:,0]]); ax=np.where(abs(c[:,0])>abs(c[:,2])*1.15,1,0); ax=np.where(abs(c[:,1])>1.6*np.maximum(abs(c[:,0]),abs(c[:,2])),2,ax); key=m.T*3+ax[:,None]; u,inv=np.unique(key,return_inverse=True); v=u//3; a=u%3; X=m.X[v].copy(); P=X[:,:3]
    X[:,12]=np.where(a==0,P[:,0],np.where(a==1,P[:,2]+.31,P[:,0]))+off[0]; X[:,13]=np.where(a==2,P[:,2],-P[:,1])+off[1]; return M(X,inv.reshape(-1,3)),N_[v],v

def clip(m,f):
    """uřízne tvar přesně podle křivky f=0 (nechá f>0), takže okraj není zubatý"""
    f=np.where(np.abs(f)<2e-4,2e-4,f); X=list(m.X); T=[]; E={}
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in E: a,b=k; t=f[a]/(f[a]-f[b]); E[k]=len(X); X.append(m.X[a]*(1-t)+m.X[b]*t)
        return E[k]
    for t in m.T:
        s=f[t]>0; n=s.sum()
        if n==3: T.append(list(t))
        elif n==1: i=int(np.argmax(s)); a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; T.append([a,mid(a,b),mid(a,c)])
        elif n==2: i=int(np.argmin(s)); a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; p,q=mid(a,b),mid(a,c); T+=[[p,b,c],[p,c,q]]
    X=np.array(X); T=np.array(T); u,inv=np.unique(T,return_inverse=True); X=X[u]; X[:,11]=np.round(X[:,11]); return M(X,inv.reshape(-1,3))
def over(m,src,C,gap,ang=.10,mask=None):
    """vytlačí skořápku tak, aby nic ze src (třeba uši) neprolezlo"""
    from scipy.spatial import cKDTree as K
    a=src-C; ra=np.linalg.norm(a,axis=1); t=K(a/ra[:,None]); q=m.P-C; r=np.linalg.norm(q,axis=1); d=q/r[:,None]; I=t.query_ball_point(d,ang); need=np.array([ra[i].max() if len(i) else 0 for i in I])+gap; k=np.maximum(1,need/r)
    if mask is not None: k=1+(k-1)*mask
    m.X[:,:3]=C+q*k[:,None]; return m

def simp(m,N_,ao_,target,agg=5):
    """zjednodušení, které drží tvar okrajů: okraj dostane dočasnou stěnu, ta se pak zase odřízne"""
    if target>=len(m.T): return m.copy(),N_,ao_
    e=np.vstack([m.T[:,[0,1]],m.T[:,[1,2]],m.T[:,[2,0]]]); u,i,c=np.unique(np.sort(e,1),axis=0,return_index=True,return_counts=True); b=e[i[c==1]]
    if not len(b): return simp_(m,N_,ao_,target,agg)
    n=len(m.X); v,inv=np.unique(b,return_inverse=True); inv=inv.reshape(-1,2); X=m.X[v].copy(); X[:,:3]+=N_[v]*.25; X[:,11]=0; W=[[b_[1],b_[0],n+i_[0]] for b_,i_ in zip(b,inv)]+[[b_[1],n+i_[0],n+i_[1]] for b_,i_ in zip(b,inv)]
    mm=M(np.vstack([np.hstack([m.X,np.zeros((n,1))]),np.hstack([X,np.ones((len(v),1))])]),np.vstack([m.T,np.array(W)])); 
    extra=0
    for _ in range(4):
        r,N,A=simp_(mm,np.vstack([N_,N_[v]]),np.concatenate([ao_,ao_[v]]),target+extra,agg); w=r.X[:,14]>.02; k=~w[r.T].any(1); got=k.sum()
        if got>=target*.94: break
        extra+=int(target-got)
    T=r.T[k]; q,inv=np.unique(T,return_inverse=True); return M(r.X[q][:,:14],inv.reshape(-1,3)),N[q],A[q]
