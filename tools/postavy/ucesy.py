# účesy: hotové modely vlasů z MakeHuman (CC0) posazené na naše hlavy, společná textura a vousy z pramínků
from dily import *
import gzip
from PIL import Image
U=D+'ucesy/'
def pack(n):
    b=gzip.decompress(open(U+'hair_%s.pack'%n,'rb').read()); k=int.from_bytes(b[4:8],'little'); h=json.loads(b[8:8+k]); ty=lambda a:a['type'].replace('Array','').lower(); end=max(a['offset']+a['length']*np.dtype(ty(a)).itemsize for a in h['arrays']); o=len(b)-end
    return h['meta'],{a['name']:np.frombuffer(b,ty(a),a['length'],o+a['offset']) for a in h['arrays']}
# políčka společné textury (4 × 2): jméno → sloupec, řádek
TEX={'short02':(0,0),'short04':(1,0),'culturalibre_hair_02':(2,0),'toigo_blunt_bob':(3,0),'elvs_double_mh_braid':(1,1),'rehmanpolanski_hair_bun_brown':(2,1),'vousy':(3,1)}
CELL=512; PAD=.004
def bila(a,g=.135):
    """srovná světlost: pryč zapečené odlesky, zůstanou jen pramínky, takže barvu a lesk určí až hra"""
    from scipy.ndimage import gaussian_filter as G
    l=a[...,0].astype(float)/255; m=(a[...,1]>90).astype(float); s=len(l)/1024*22; w=G(m,s)+1e-4; b=G(l*m,s)/w; d=(l-b); sd=np.sqrt(G(d*d*m,s)/w); q=np.clip(d/np.maximum(sd,.035),-2.2,2.2); q=np.where(q<0,q*1.15,q*.85); lo=(b-(b*m).sum()/m.sum())
    return np.clip(.60+g*q+.22*lo,0,1)
def pramen(n=CELL,seed=5):
    """vlastní políčko pro vousy: svislé pramínky se zužujícími se konci; u kořene hustě, u konce řídce"""
    r=np.random.default_rng(seed); al=np.zeros((n,n)); lu=np.full((n,n),.35); y=np.arange(n)/n
    for i in range(1500):
        x0=r.uniform(0,n); a=r.uniform(-14,14); f=r.uniform(4,11); ph=r.uniform(0,6.3); le=np.clip(r.normal(.66,.19),.2,1.); b=r.uniform(.35,1.); w=r.uniform(.8,2.1); y0=max(0,r.normal(.05,.05))
        x=x0+a*y**1.5+3.*np.sin(y*f+ph)*y; ww=w*np.clip((le-y)/le,0,1)**.45*(y<le)*np.clip((y-y0)*40,0,1)
        for k in range(-3,4):
            xi=(np.floor(x).astype(int)+k)%n; d=np.abs(np.floor(x)+k+.5-x); c=np.clip(ww+.5-d,0,1); yi=np.arange(n); m=c>0; q=b*(1-.35*d/np.maximum(ww,.3)); lu[yi[m],xi[m]]=lu[yi[m],xi[m]]*(1-c[m])+q[m]*c[m]; al[yi[m],xi[m]]=np.maximum(al[yi[m],xi[m]],c[m])
    return np.clip(lu,0,1),al
def textura(out):
    A=np.zeros((2*CELL,4*CELL,2)); 
    for n,(cx,cy) in TEX.items():
        if n=='vousy': l,a=pramen()
        else:
            im=Image.open(U+'hair_%s_dye.png'%n).convert('LA'); q=np.array(im); l=bila(q,.075 if n[:4]=='elvs' else .115); a=q[...,1]/255.; 
            pre=np.stack([l*a,a],-1); pre=np.array([np.array(Image.fromarray((pre[...,i]*255).astype(np.uint8)).resize((CELL,CELL),Image.LANCZOS))/255. for i in(0,1)]); a=pre[1]; l=pre[0]/np.maximum(a,.02)
            # roztáhne světlost i pod průhledná místa, aby okraje pramínků nesvítily
            from scipy.ndimage import distance_transform_edt as E
            i=E(a<.35,return_distances=False,return_indices=True); l=l[i[0],i[1]]
        A[cy*CELL:(cy+1)*CELL,cx*CELL:(cx+1)*CELL]=np.stack([np.clip(l,0,1),np.clip(a,0,1)],-1)
    I=(A*255).round().astype(np.uint8); Image.merge('RGBA',[Image.fromarray(I[...,0])]*3+[Image.fromarray(I[...,1])]).save(out,'WEBP',quality=82,alpha_quality=80,method=6); return A
LUM=None
def lum(uv):
    global LUM
    if LUM is None: LUM=textura(D+'vlasy.webp')
    h,w=LUM.shape[:2]; return LUM[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)]
def uces(n,PG,P0,k,wH,tex=None):
    """účes posazený na hlavu; vrací síť (švy textury rozdělené) a číslo původního bodu"""
    m,a=pack(n); r=a['refs'].reshape(-1,3); w=a['weights'].reshape(-1,3); o=a['offsets'].reshape(-1,3); sc=np.array([abs(P0[q[0],i]-P0[q[1],i])/q[2] for i,q in enumerate(m['scale'])]); p=(PG[r]*w[:,:,None]).sum(1)+o*sc*k
    fs_=a['faceSizes'].astype(int); fv=a['faceVerts'].astype(int); fu=a['faceUVs'].astype(int); uv=a['uvs'].reshape(-1,2); T=[]; o_=0
    for s in fs_:
        q=[(fv[o_+j],fu[o_+j]) for j in range(s)]; T+=[(q[0],q[j],q[j+1]) for j in range(1,s-1)]; o_+=s
    T=np.array(T); key=T[:,:,0]*(len(uv)+1)+T[:,:,1]; u,inv=np.unique(key,return_inverse=True); vi=u//(len(uv)+1); ui=u%(len(uv)+1); cx,cy=TEX[tex or n]; X=np.zeros((len(vi),14)); X[:,:3]=p[vi]; X[:,7]=np.clip((wH[r]*w).sum(1),0,1)[vi]; q=np.clip(uv[ui],PAD,1-PAD); X[:,12]=(cx+q[:,0])/4; X[:,13]=(cy+1-q[:,1])/2
    # hladké normály přes švy
    t=inv.reshape(-1,3); N=normals(p,vi[t])[vi]; return M(X,t),N,vi

line=lambda P:1.685+.26*P[:,2]      # spodní okraj čepic a klobouků
def shell_far(P,T,HP,HT,n,r=.0055,dil=1,keep=.012):
    """obal účesu pro pohled zdálky: objem vlasů spojený s hlavou, bez jednotlivých pramínků"""
    from skimage.measure import marching_cubes as mc; from scipy.ndimage import binary_dilation as bd,gaussian_filter as G; from scipy.spatial import cKDTree as K
    t=trimesh.Trimesh(P,T,process=False); q=trimesh.sample.sample_surface(t,60000,seed=3)[0]; lo=np.minimum(P.min(0),[-.1,1.45,-.12])-.03; hi=np.maximum(P.max(0),[.1,1.8,.12])+.03; sh=np.ceil((hi-lo)/r).astype(int)
    g=np.zeros(sh); i=((q-lo)/r).astype(int); g[i[:,0],i[:,1],i[:,2]]=1; g=bd(g,iterations=dil); G_=np.stack(np.meshgrid(*[lo[k]+(np.arange(sh[k])+.5)*r for k in range(3)],indexing='ij'),-1).reshape(-1,3); hm=trimesh.Trimesh(HP,HT,process=False); d,j=K(HP).query(G_); ins=((G_-HP[j])*normals(HP,HT)[j]).sum(1)<0; ins&=(G_[:,1]>1.52)&(d<.12); g=np.maximum(g,ins.reshape(sh)); g=G(g.astype(float),.9)
    v,f,_,_=mc(g,.42); v=lo+(v+.5)*r; f=f[:,::-1]; X=np.zeros((len(v),14)); X[:,:3]=v; m=M(X,f).clean(); m.smooth(4,.5); N=m.nor(); c=m.P-np.array([0,1.65,0])
    if (N*c).sum()<0: m.T=m.T[:,::-1]; N=-N
    m.X[:,13]=ss(.013,.007,K(q).query(m.P)[0]); m.X[:,:3]-=N*.0048; return m,N
def odtlac(P,src,gap,ymax=1.52):
    """vlasy na zádech a ramenou leží na látce, ne v ní"""
    from scipy.spatial import cKDTree as K
    n=src.nor(); t=K(src.P); 
    for _ in range(4):
        d,i=t.query(P,k=6); s=((P[:,None]-src.P[i])*n[i]).sum(2); near=d[:,0]<.05; s=s.min(1); push=np.where(near&(P[:,1]<ymax),np.clip(gap-s,0,.03),0); P=P+n[i[:,0]]*push[:,None]
    return P
def ucesy(R,PG,P0,fem,H,U_,S_,fb=None,mu=None,go=None):
    top=P0[F['body']].reshape(-1,3)[:,1]; k=1.77/(top.max()-top.min()); out={}
    HT=H.T; HP=H.P
    from scipy.spatial import cKDTree as K
    def add(name,m,N,vi=None,far=(330,70),occ=None):
        A=ao(m,join(m,H) if occ is None else occ,.035,32,.75); A=np.clip(.35+.75*A,0,1.05)
        lod=[(m,N,A)]
        fm,fN=shell_far(m.P,m.T,HP,HT,0)
        w=K(m.P); j=w.query(fm.P)[1]; fm.X[:,7]=m.X[j,7]; fA=ao(fm,fm,.05,24,.7); L_=lum(m.X[:,12:14])[:,0]; fA=fA*np.clip(.72+.45*(L_[j]-.6),.5,1.)
        for t in far:
            t2=t
            for _ in range(5):
                q,n2,a2=simp_(fm,fN,fA,t2,3); g=q.T[q.X[q.T,13].mean(1)>.45]
                if len(g)>=t*.85: break
                t2=int(t2*1.35)
            u,i=np.unique(g,return_inverse=True); X=q.X[u]; X[:,12:14]=0; lod.append((M(X,i.reshape(-1,3)),n2[u],a2[u]))
        R[name]=lod
    def pod(m,N):
        """tatáž úprava pod čepici: nahoře přilehne k hlavě a nad okrajem končí"""
        m=m.copy(); d,j=K(S_.P).query(m.P); n0=S_.nor(); q=ss(-.045,-.012,m.P[:,1]-line(m.P)); base=S_.P[j]+n0[j]*.003; m.X[:,:3]=m.P*(1-q[:,None])+base*q[:,None]; f=line(m.P)+.016-m.P[:,1]; v=np.arange(len(m.X)); X=np.hstack([m.X,N]); mm=M(X,m.T); mm=clip_(mm,f); N2=mm.X[:,14:17]; N2/=np.linalg.norm(N2,axis=1)[:,None]+1e-9; return M(mm.X[:,:14],mm.T),N2
    def clip_(m,f):
        f=np.where(np.abs(f)<2e-4,2e-4,f); X=list(m.X); T=[]; E={}
        def mid(a,b):
            q=(min(a,b),max(a,b))
            if q not in E: a,b=q; t=f[a]/(f[a]-f[b]); E[q]=len(X); X.append(m.X[a]*(1-t)+m.X[b]*t)
            return E[q]
        for t in m.T:
            s=f[t]>0; n=s.sum()
            if n==3: T.append(list(t))
            elif n==1: i=int(np.argmax(s)); a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; T.append([a,mid(a,b),mid(a,c)])
            elif n==2: i=int(np.argmin(s)); a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; p,q=mid(a,b),mid(a,c); T+=[[p,b,c],[p,c,q]]
        return M(np.array(X),np.array(T)).clean()
    L=[('kratke','short02',None),('rozcuch','short04',None),('ulizane','culturalibre_hair_02',None),('paze','toigo_blunt_bob',None)] if not fem else [('dlouhe','long01','toigo_blunt_bob'),('cop','braid01','elvs_double_mh_braid'),('dvacopy','elvs_double_mh_braid',None),('drdol','rehmanpolanski_hair_bun_brown',None),('paze','toigo_blunt_bob',None)]
    for name,src,tex in L:
        m,N,vi=uces(src,PG,P0,k,wH,tex)
        if name=='drdol': # místo hotového drdolu stočený cop
            d_,j_=K(S_.P).query(m.P); z=~((((m.P-S_.P[j_])*S_.nor()[j_]).sum(1)>.016)&(m.P[:,2]<-.06)); m=M(np.hstack([m.X,N]),m.T).faces(z); N=m.X[:,14:17]; m=M(m.X[:,:14],m.T); t=np.linspace(0,1,64); an=t*2*np.pi*2.6; R_=.040*(1-t)**.8+.006; ax_=np.array([0,-.10,-1.]); ax_/=np.linalg.norm(ax_); e1=np.array([1.,0,0]); e2=np.cross(ax_,e1); hz=np.array([.0,1.668,-.106]); Xs=[];Ns_=[];Tt=[];o=0; cx,cy=TEX['toigo_blunt_bob']
            for s3 in range(3):
                ph=an*2.4+s3*2*np.pi/3; c=hz+np.outer(np.cos(an)*(R_+.005*np.sin(ph)),e1)+np.outer(np.sin(an)*(R_+.005*np.sin(ph)),e2)+np.outer(.026*t**1.4+.0055*np.cos(ph),ax_); d=np.gradient(c,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]; u1=np.cross(d,ax_); u1/=np.linalg.norm(u1,axis=1)[:,None]; u2=np.cross(d,u1); K8=7
                for q in range(K8+1):
                    f=q/K8*2*np.pi; nn=u1*np.cos(f)+u2*np.sin(f); X=np.zeros((64,14)); X[:,:3]=c+nn*(.0098*np.clip(1.25-t*.5,0,1))[:,None]; X[:,7]=1; X[:,12]=(cx+.1+.35*q/K8)/4; X[:,13]=(cy+.1+.7*((t*4)%1*.98))/2; Xs.append(X); Ns_.append(nn)
                for i in range(63):
                    for q in range(K8): a_,b_,c2,d2=o+q*64+i,o+(q+1)*64+i,o+(q+1)*64+i+1,o+q*64+i+1; Tt+=[[a_,b_,c2],[a_,c2,d2]]
                o+=(K8+1)*64
            m=join(m,M(np.vstack(Xs),np.array(Tt))); N=np.vstack([N]+Ns_)
        if m.P[:,1].min()<1.48: m.X[:,:3]=odtlac(m.P,U_,.010); 
        add('u_'+name,m,N)
        if name in(('kratke','paze') if not fem else ('dlouhe','cop')):
            p,pN=pod(m,N); add('u_pod_'+name,p,pN,far=(220,50))
        if name=='kratke': # tonzura
            q=m.P-np.array([0,1.60,-.012]); f=.62-q[:,1]/np.linalg.norm(q,axis=1); f=np.arccos(np.clip(1-(1-(q[:,1]/np.linalg.norm(q,axis=1))),-1,1))-.52+.03*np.sin(np.arctan2(q[:,0],q[:,2])*9); X=np.hstack([m.X,N]); mm=clip_(M(X,m.T),f*.1); N2=mm.X[:,14:17]; N2/=np.linalg.norm(N2,axis=1)[:,None]; add('u_tonzura',M(mm.X[:,:14],mm.T),N2)
    if fem: return
    # vousy: hustý podklad s řídkým okrajem a přes něj pramínky
    r=np.random.default_rng(11); Ns=S_.nor(); cx,cy=TEX['vousy']; V=lambda u,v:np.stack([(cx+np.clip(u,PAD,1-PAD))/4,(cy+np.clip(v,PAD,1-PAD))/2],1); tree=K(S_.P)
    def podklad(f,o,w=.012):
        g=ss(-.001,w,f); m=S_.copy(); m.X[:,8:12]=S_.X[:,8:12]; m.X[:,:3]+=Ns*((.0005+o*g)[:,None]); a=np.arctan2(m.P[:,0],m.P[:,2]+.02); m.X[:,12:14]=V((a*1.1+.5)%1 if 0 else np.clip(a*.42+.5,0,1),.97-.72*g**.7); m=clip(m,f+.0015); return m
    def pramy(f,n,smer,le,wd,lift,seg=3,fmin=.002):
        ok=np.where(f>fmin)[0]; P=S_.P; sel=[]; o=r.permutation(ok); mn=wd*.42
        for i in o:
            if all(((P[i]-P[j])**2).sum()>mn*mn for j in sel[-400:]): sel.append(i)
            if len(sel)>=n: break
        Xs=[];Ns_=[];T=[];c=0
        for i in sel:
            p=P[i].copy(); n0=Ns[i]; d=smer(p,n0); d=d-n0*(d@n0); d/=np.linalg.norm(d); d=d+n0*lift+r.normal(0,.10,3); d/=np.linalg.norm(d); l=le(p)*r.uniform(.75,1.2); s=np.cross(d,n0); s/=np.linalg.norm(s); u=r.uniform(.06,.90); h=p+n0*.001; W_=wd*r.uniform(.8,1.2)
            for q in range(seg+1):
                t=q/seg; ww=W_*(1-.55*t*t); nn=n0*.8+s*0; 
                for e in(-1,1): X=np.zeros(14); X[:3]=h+s*e*ww/2; X[7]=S_.X[i,7]; X[8:12]=S_.X[i,8:12]; X[12:14]=V(np.array([u+e*.045*(1-.4*t)]),np.array([.10+.86*t]))[0]; Xs.append(X); a=n0*.9+s*e*.45-np.array([0,.1,0]); Ns_.append(a/np.linalg.norm(a))
                if q<seg: T+=[[c,c+1,c+3],[c,c+3,c+2]]; c+=2
                g=np.array([0,-1.,0]); d=d*.80+g*.20+n0*-.06; d/=np.linalg.norm(d); h=h+d*l/seg; e_,j=tree.query(h); dd=(h-P[j])@Ns[j]; h=h+Ns[j]*max(0,.0025-dd)
            c+=2
        return M(np.array(Xs),np.array(T)),np.array(Ns_)
    dolu=lambda p,n:np.array([p[0]*1.2,-1.,.25]); kn=lambda p,n:np.array([np.sign(p[0])*(1.0+0*p[0]),-.55-6*abs(p[0]),0.])
    def vous(name,parts,far):
        b=[x[0] for x in parts]; m=join(*b); N=np.vstack([x[1] for x in parts]); A=np.clip(.42+.68*ao(m,join(m,H),.02,24,.8),0,1.05); lod=[(m,N,A)]
        s=join(*[x[0] for x in parts if len(x)>2]); sN=s.nor(); sA=np.full(len(s.X),.62)
        for t in far: lod.append(simp_(s,sN,sA,t))
        R[name]=lod
    B=podklad(fb,.004); K_=podklad(mu,.0035,.006); G=podklad(go,.004,.008)
    lb=lambda p:.014+.030*ss(1.575,1.525,p[1])*ss(.075,.02,abs(p[0])); y=S_.P[:,1]; ax=np.abs(S_.P[:,0])
    p1,n1=pramy(np.where(y>1.500,fb,-1),420,dolu,lb,.0115,.28); p2,n2=pramy(mu,46,kn,lambda p:.020,.0085,.30,3,.0006); p3,n3=pramy(go,95,dolu,lambda p:.030,.011,.25)
    vous('plnovous',[(B,B.nor(),1),(p1,n1),(K_,K_.nor(),1),(p2,n2)],(200,60)); vous('knir',[(K_,K_.nor(),1),(p2,n2)],(70,26)); vous('bradka',[(G,G.nor(),1),(p3,n3),(K_.copy(),K_.nor(),1),(p2.copy(),n2)],(140,44))
