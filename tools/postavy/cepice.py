# pokrývky hlavy šité podle skutečné hlavy: klobouky, čepice, kápě, roušky a čepce. Všechno má lem, tloušťku a záhyby.
from dily import *
from ucesy import line
from scipy.ndimage import gaussian_filter as G
from scipy.spatial import cKDTree as K
NU=48; TH=np.linspace(-np.pi,np.pi,NU+1); Z0=-.004
def cepice(R,fem,H,U_,S_):
    hs=R['u_pod_kratke' if not fem else 'u_pod_cop'][0][0]; E=np.vstack([S_.P[S_.P[:,1]>1.60],hs.P[hs.P[:,1]>1.64]]); top=S_.P[:,1].max()
    ny=np.array([-.26,1.,0])  # normála roviny okraje (naklonění dozadu) – výška nad ní se počítá jako y - line
    def obrys(h,w=.009):
        """poloměr hlavy i s vlasy ve výšce h nad okrajem čepice"""
        q=E[np.abs(E[:,1]-line(E)-h)<w]; a=np.arctan2(q[:,0],q[:,2]-Z0); r=np.hypot(q[:,0],q[:,2]-Z0); o=np.array([r[np.abs((a-t+np.pi)%(2*np.pi)-np.pi)<.18].max(initial=0) for t in TH[:-1]])
        if (o>0).sum()<8: return np.zeros(NU+1)
        g=o>0; o=np.interp(TH[:-1],TH[:-1][g],o[g],period=2*np.pi); f=np.fft.rfft(o); f[6:]=0; o=np.fft.irfft(f,NU); return np.r_[o,o[0]]
    hh=np.array([-.03,-.015,0,.015,.03,.045,.06,.07,.08]); OB=np.array([obrys(h) for h in hh]); ht=(top-1.685)
    def rh(h): # obrys lebky v libovolné výšce, k temeni se zavírá
        h=np.broadcast_to(h,(NU+1,)); o=np.array([np.interp(h[i],hh,OB[:,i]) for i in range(NU+1)]); t=np.clip((h-.055)/(ht-.055),0,1); r55=np.array([np.interp(.055,hh,OB[:,i]) for i in range(NU+1)]); return np.where(h>.055,r55*np.sqrt(np.clip(1-t*t,0,1)),o)
    s1,c1=np.sin(TH),np.cos(TH)
    def bod(r,h): x=s1*r; z=c1*r+Z0; return np.stack([x,1.674+.26*z+h,z],1)
    def plast(rings,uv=None,flip=False,cl=True):
        """plášť z prstenců (každý NU+1 bodů); normály hladké i přes šev"""
        P=np.array(rings); n=len(P); X=np.zeros((n*(NU+1),14)); X[:,:3]=P.reshape(-1,3); X[:,7]=1; d=np.linalg.norm(np.diff(P,axis=0),axis=2).mean(1); v=np.r_[0,np.cumsum(d)]
        for j in range(n): X[j*(NU+1):(j+1)*(NU+1),12]=(TH/(2*np.pi)+.5)*2*np.pi*.10; X[j*(NU+1):(j+1)*(NU+1),13]=v[j]
        T=[]
        for j in range(n-1):
            for i in range(NU): a,b,c,e=j*(NU+1)+i,j*(NU+1)+i+1,(j+1)*(NU+1)+i+1,(j+1)*(NU+1)+i; T+=[[a,b,c],[a,c,e]]
        T=np.array(T); m=M(X,T[:,::-1] if flip else T); ar=np.linalg.norm(np.cross(m.P[m.T[:,1]]-m.P[m.T[:,0]],m.P[m.T[:,2]]-m.P[m.T[:,0]]),axis=1); m.T=m.T[ar>1e-10]; N=m.nor().reshape(n,NU+1,3); s=N[:,0]+N[:,-1]; N[:,0]=N[:,-1]=s
        for j in range(n):
            if np.ptp(P[j],axis=0).max()<1e-6: N[j]=N[j].sum(0) if np.linalg.norm(N[j].sum(0))>1e-9 else [0,1,0]
        N=N.reshape(-1,3); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; return m,N
    def spoj(*L): m=join(*[a[0] for a in L]); return m,np.vstack([a[1] for a in L])
    def dej(name,mN,t,occ=.05,k=.75):
        m,N=mN
        if name in('satek','cepec','rouska','kapuce','kukla'): m.X[:,12:14]=0
        R['c_'+name]=[m,N,np.clip(ao(m,join(m,H),occ,40,k)*1.08,0,1.05),t]
    sum_=lambda seed,n=6,a=1.:(lambda r:sum(r.normal(0,1/(i+1))*np.sin(TH*(i+1)+r.uniform(0,6.3)) for i in range(n))*a)(np.random.default_rng(seed))
    ne=lambda x:np.asarray(x)*np.ones(NU+1)
    # --- klobouky s krempou
    def klobouk(vys,krempa,zved,dul=0.,zuz=.0,seed=1,tl=.0045,hrb=.0):
        """vys výška dýnka, krempa šířka podle úhlu, zved zvednutí okraje podle úhlu, dul prohnutí dýnka"""
        r0=rh(0.)+.0055; n1=sum_(seed,5,.0016); out=[]
        kr=[(1.,1.),(.985,1.)]; b=[]
        for t in np.linspace(1,0,8): b.append(bod(r0+.004*(t<.12)+krempa*t,zved*t**1.7+(n1*2.2*t)+(.004*np.exp(-(t/.10)**2))))
        dyn=[]
        for t in np.linspace(.04,1,13):
            h=vys*t; q=np.clip((t-.62)/.38,0,1); rr=np.maximum(rh(h)+.0055,(r0+.002)*(1-zuz*t))*np.sqrt(np.clip(1-q**2.4,0,1)); hh_=h-dul*np.exp(-(rr/.032)**2)*(np.abs(s1)<2)+n1*1.5*t*(rr>.002)
            if t==1: rr=ne(0.); hh_=ne(np.mean(hh_))
            dyn.append(bod(rr+n1*t*(rr>.002),hh_+hrb*np.exp(-((TH-0.)/.5)**2)*t*(1-q)))
        up=b+dyn; dn=[bod(r0*.985+krempa*t,zved*t**1.7+n1*2.2*t-tl) for t in np.linspace(1,0,6)]+[bod(r0*.97,ne(.012))]
        ed=[bod(r0+krempa+tl*.45,zved+n1*2.2-tl*.5)]; A=plast([dn[0]]+ed+up); B=plast(dn,flip=True); return spoj(A,B)
    if not fem:
        dej('slamak',klobouk(.100,ne(.095)+.012*np.cos(TH),ne(-.010)+.010*np.cos(2*TH),.006,.08,3),1500)
        dej('slamak2',klobouk(.100,ne(.060),ne(.004)+.012*np.cos(TH+2.4),.010,.10,5),1400)
        # lovecký klobouk: vpředu špička, vzadu ohrnutý
        fr=np.clip(np.cos(TH),0,1)**3; bk=np.clip(-np.cos(TH),0,1); sd=np.abs(np.sin(TH)); dej('lovec',klobouk(.128,.030+.075*fr+.006*bk,-.004*fr+.050*bk**.8+.034*sd,.0,.24,7,hrb=.012),1500)
        # pero k loveckému klobouku
        t=np.linspace(0,1,14); c0=np.array([.098,1.712,-.012]); c=c0+np.stack([.022*t+.012*t*t,.15*t-.03*t*t,-.14*t-.05*t**2],1); d=np.gradient(c,axis=0); w=np.array([.35,.55,.6]); w=np.cross(d,[1,.25,0]); w/=np.linalg.norm(w,axis=1)[:,None]; wd=.0135*np.sin(np.pi*np.clip(t*.93+.05,0,1))**.7*(.9+.18*np.sin(t*40)); X=np.zeros((42,14)); X[:14,:3]=c+w*wd[:,None]; X[14:28,:3]=c+[.0025,0,0]; X[28:,:3]=c-w*wd[:,None]; X[:,7]=1; X[:,12]=np.tile(t*.1,3); T=[]
        for j in(0,14):
            for i in range(13): T+=[[j+i,j+i+1,j+i+15],[j+i,j+i+15,j+i+14]]
        T=np.array(T); pe=M(np.vstack([X,X]),np.vstack([T,T[:,::-1]+42])); pe.X[42:,0]-=.0012; R['c_pero']=[pe,pe.nor(),np.r_[np.full(14,.9),np.full(14,.55),np.full(14,.9),np.full(14,.9),np.full(14,.55),np.full(14,.9)],90]
    # --- železné klobouky a přilby: hladké, s hřebenem, obrubou a nýty
    def prilba(vys,krempa,klop,spic,tl=.003,vel=.016,h0=-.006):
        r0=np.maximum(ne(rh(0.).mean())*.45+rh(0.)*.55,rh(0.)-.001)+vel; L=[]
        if krempa: # okraj s obrubou
            for o,h in((krempa-.001,-klop-.0035),(krempa+.0022,-klop-.0025),(krempa+.0025,-klop+.0015),(krempa-.001,-klop+.0030)): L.append(bod(r0+o,ne(h0+h)))
            for t in np.linspace(.85,0,6): L.append(bod(r0+krempa*t+.0004,ne(h0-klop*t**1.15)))
        else:
            for o,h in((-.002,-.002),(.0035,-.002),(.0042,.003),(.0036,.010),(.0008,.012)): L.append(bod(r0+o,ne(h0+h)))
        for t in np.linspace(.08,1,16):
            a_=t*np.pi/2; rr=r0*np.cos(a_)**(.62+.30*spic); h=vys*np.sin(a_)**(1.0-.18*spic)+.0055*np.exp(-(np.sin(TH)*rr/.010)**2)*np.sin(a_)**.5
            if t==1: rr=ne(0.); h=ne(vys+.0055)
            L.append(bod(rr,h0+h+(.012 if not krempa else 0)*(1-t)))
        n=len(L); din=[bod(np.maximum(r0-.004,0),ne(h0+.012)),bod(r0+(krempa-.002)*(1 if krempa else 0)-(0 if krempa else .003),ne(h0-klop-.0036 if krempa else h0-.0022))]; return plast(din+L)
    def nyty(vel,h,n,h0=-.006,vzd=0.,r_=.0042):
        r0=np.maximum(ne(rh(0.).mean())*.45+rh(0.)*.55,rh(0.)-.001)+vel+vzd; P=[];T=[];o=0
        for i in range(n):
            a=(i+.5)/n*2*np.pi-np.pi; rr=np.interp(a,TH,r0); c=np.array([np.sin(a)*rr,0,np.cos(a)*rr+Z0]); c[1]=1.674+.26*c[2]+h0+h; s=trimesh.creation.icosphere(1,r_); P.append(s.vertices+c); T.append(s.faces+o); o+=len(s.vertices)
        X=np.zeros((o,14)); X[:,:3]=np.vstack(P); X[:,7]=1; m=M(X,np.vstack(T)); return m,m.nor()
    if not fem or True:
        dej('zelezak',prilba(.108,.048,.026,.15),1300); dej('zelezak_nyty',nyty(.016,.010,14),14*80)
        dej('prilba',prilba(.128,0,0,.75,vel=.013),1000); dej('prilba_nyty',nyty(.013,.006,16,vzd=.003,r_=.0034),16*80)
    # nánosek: kovaný pásek od obruby před nos
        r0=np.maximum(ne(rh(0.).mean())*.45+rh(0.)*.55,rh(0.)-.001)+.013; zf=np.interp(0,TH,r0)+Z0; yf=1.668+.26*zf; H_=S_.P[np.abs(S_.P[:,0])<.012]; V_=[]
        for y,w,dz in((yf+.012,.0105,.004),(yf-.004,.0110,.0045),(yf-.030,.0100,.0050),(yf-.055,.0115,.0060),(1.600,.0135,.0065),(1.595,.0100,.0055)):
            zn=max(zf*.985 if y>yf-.02 else 0,np.max(H_[np.abs(H_[:,1]-y)<.008][:,2])+.006); V_+=[[-w,y,zn],[-w*.35,y,zn+dz*.75],[w*.35,y,zn+dz*.75],[w,y,zn],[0,y,zn-.0015]]
        V_=np.array(V_); V_[:,2]=np.maximum(V_[:,2],0); n=5; k=len(V_)//n; T=[]
        for i in range(k-1):
            for j in range(n): a,b=i*n+j,i*n+(j+1)%n; T+=[[a,a+n,b],[b,a+n,b+n]]
        T+=[[(k-1)*n,(k-1)*n+2,(k-1)*n+1],[(k-1)*n,(k-1)*n+3,(k-1)*n+2],[(k-1)*n,(k-1)*n+4,(k-1)*n+3]]
        X=np.zeros((len(V_),14)); X[:,:3]=V_; X[:,7]=1; m=M(X,np.array(T)); nn=m.nor()
        if nn[1::5,2].mean()<0: m=M(X,np.array(T)[:,::-1]); nn=m.nor()
        dej('prilba_nos',(m,nn),len(T)); print('prilba vpredu',zf,yf)
    # --- měkké čepice s ohrnutým lemem
    def cepicka(vys,pyt,lem,seed,sklon=0.,h0=-.004,puf=0.):
        """pyt = jak moc látka přepadá, lem = tloušťka ohrnutí, sklon = na kterou stranu padá"""
        r0=rh(h0)+.0045; n1=sum_(seed,7,.0018); fold=np.sin(TH*11+sum_(seed+1,3,1.2)); L=[]
        rim=[(-.0045,0.),(lem*.55,-.004),(lem,.006),(lem*1.05,.016),(lem*.75,.026),(.0015,.029)] if lem else [(-.0045,.001),(.0008,-.0008),(.0022,.002)]
        for o,h in rim: L.append(bod(r0+o+n1*.7*(o>0),h0+h+n1*(o>0)))
        b=.029 if lem else .003
        for t in np.linspace(.05,1,14):
            h=b+(vys-b)*t; q=np.clip((t-.45)/.55,0,1); rr=np.maximum(rh(h0+h)+.0048,(r0+puf*np.sin(np.pi*np.clip(t*1.15,0,1))**.8)*np.sqrt(np.clip(1-q**2.1,0,1))); z=(1-q)*np.minimum(t*5,1); rr=rr+z*(.0016*fold*(1-t)+n1*1.2); lift=n1*2*t
            if t==1: rr=ne(0.); lift=ne(0.)
            P=bod(rr,h0+h+lift); P[:,0]+=np.sin(sklon)*pyt*t*t; P[:,2]+=np.cos(sklon)*pyt*t*t; P[:,1]-=pyt*.35*t*t*(1+np.cos(TH-sklon))*.5*(rr>1e-5); L.append(P)
        return plast(L)
    dej('cepice',cepicka(.112,.030,.0085,21,2.3,puf=.006),1500); dej('kozena',cepicka(.098,.0,0.,41,0),1100)
    if not fem: # radní: vycpaný věnec, z něj přepadá látka
        r0=rh(.012)+.004; n1=sum_(51,4,.0015); L=[]
        for q in np.linspace(0,2*np.pi,13): tw=.0030*np.sin(TH*9+q*1.6); L.append(bod(r0+.020+(.025+tw)*np.cos(q)+n1,.022+(.024+tw)*np.sin(q)))
        ve=plast(L); cc=ve[0].P.reshape(13,NU+1,3).mean(0); cc=np.tile(cc,(13,1))
        if (ve[1]*(ve[0].P-cc)).sum()<0: ve[0].T=ve[0].T[:,::-1]; ve=(ve[0],-ve[1])
        cr=cepicka(.118,.045,0.,53,1.9,h0=.022,puf=.012); t=np.linspace(0,1,22); W=9; X=[];T=[] # šál visící ke klíční kosti
        for i,ti in enumerate(t):
            y=1.735-.30*ti; x0=.120+.022*np.sin(ti*2.6)-.01*ti; z0=-.004+.040*ti
            for j in range(W): e=j/(W-1)-.5; wd=.062+.034*ti; X.append([x0+.010*np.cos(e*13+ti*2)*(.4+ti),y+.004*np.cos(e*9),z0+e*wd])
        X=np.array(X); q=K(U_.P); 
        for _ in range(3): d,i=q.query(X); s=((X-U_.P[i])*U_.nor()[i]).sum(1); X=X+U_.nor()[i]*np.where(d<.06,np.clip(.010-s,0,.03),0)[:,None]
        Y=np.zeros((len(X),14)); Y[:,:3]=X; Y[:,7]=ss(1.42,1.55,X[:,1]); Y[:,12]=np.tile(np.linspace(0,.07,W),22); Y[:,13]=np.repeat(t*.33,W)
        for i in range(21):
            for j in range(W-1): a=i*W+j; T+=[[a,a+1,a+W+1],[a,a+W+1,a+W]]
        T=np.array(T); sm=M(Y,T); N=sm.nor(); Y2=Y.copy(); Y2[:,:3]-=N*.004; sa=M(np.vstack([Y,Y2]),np.vstack([T,T[:,::-1]+len(Y)])); dej('radni',spoj(ve,cr,(sa,np.vstack([N,-N]))),2100)
    # --- kápě, roušky a čepce: hladký obal hlavy z objemu, výřez pro obličej, lem
    r=.005; lo=np.array([-.24,1.28,-.30]); sh=(np.array([.24,1.86,.17])-lo)/r; sh=sh.astype(int); g3=np.stack(np.meshgrid(*[lo[k]+(np.arange(sh[k])+.5)*r for k in range(3)],indexing='ij'),-1); Q=g3.reshape(-1,3)
    def inside(m): d,j=K(m.P).query(Q,distance_upper_bound=.12); ok=np.isfinite(d); o=np.zeros(len(Q),bool); o[ok]=((Q[ok]-m.P[j[ok]])*m.nor()[j[ok]]).sum(1)<0; return o.reshape(sh)
    sk=inside(S_); sk&=(g3[...,1]>1.50); el=((g3-np.array([0,1.665,-.006]))/np.array([.074,.105,.098])); jadro=(el**2).sum(-1)<1; sk|=jadro; kr=(np.hypot(g3[...,0]/.062,(g3[...,2]+.006)/.066)<1)&(g3[...,1]<1.62)&(g3[...,1]>1.40); sk|=kr; vl=np.zeros(sh,bool); hv=R['u_ulizane' if not fem else 'u_drdol'][0][0]; i=((hv.P-lo)/r).astype(int); vl[i[:,0],i[:,1],i[:,2]]=1; from scipy.ndimage import binary_dilation as bd,distance_transform_edt as edt
    zad=(((g3-np.array([0,1.655,-.055]))/np.array(([.070,.080,.066] if not fem else [.074,.084,.072])))**2).sum(-1)<1
    def obal(maska,off,sig): d=(edt(~maska)-edt(maska))*r; return G(d,sig)-off
    from skimage.measure import marching_cubes as mc
    def zmesh(f):
        v,t,_,_=mc(f,0.); v=lo+(v+.5)*r; X=np.zeros((len(v),14)); X[:,:3]=v; X[:,7]=ss(1.46,1.58,v[:,1]); m=M(X,t[:,::-1]).clean(); N=m.nor(); c=np.array([0,1.62,0])
        if (N*(m.P-c)).sum()<0: m.T=m.T[:,::-1]
        return m
    def lemuj(m,sirka=.006,dovnitr=.010,zahni=.004,prilni=None):
        """okraj dostane zaoblený lem a kousek rubu"""
        e=np.vstack([m.T[:,[0,1]],m.T[:,[1,2]],m.T[:,[2,0]]]); u,ix,c=np.unique(np.sort(e,1),axis=0,return_index=True,return_counts=True); b=e[ix[c==1]]; m=m.copy()
        for _ in range(14):
            a_=np.zeros((len(m.X),3)); c_=np.zeros(len(m.X)); np.add.at(a_,b[:,0],m.P[b[:,1]]); np.add.at(a_,b[:,1],m.P[b[:,0]]); np.add.at(c_,b.ravel(),1); q=c_>0; m.X[q,:3]=m.P[q]*.4+.6*a_[q]/c_[q][:,None]
        if prilni is not None: # u obličeje látka přilehne ke kůži nebo k vlasům
            d_,j_=K(S_.P).query(m.P); n_=S_.nor()[j_]; s_=((m.P-S_.P[j_])*n_).sum(1); db=K(m.P[np.unique(b)]).query(m.P)[0]; w_=np.exp(-(db/.022)**2)*(m.P[:,1]>1.50); m.X[:,:3]-=n_*(np.maximum(s_-prilni,0)*w_)[:,None]; m.smooth(2,.4)
        N=m.nor(); v,inv=np.unique(b,return_inverse=True); inv=inv.reshape(-1,2); n=len(m.X); k=len(v)
        nb=np.zeros((n,3)); np.add.at(nb,m.T.ravel(),np.repeat(m.P[m.T].mean(1),3,0)); cn=np.bincount(m.T.ravel(),minlength=n)[:,None]; out=(m.P-nb/np.maximum(cn,1))[v]; out-=N[v]*(out*N[v]).sum(1)[:,None]; out/=np.linalg.norm(out,axis=1)[:,None]+1e-9
        rings=[]; 
        for a,b_ in((zahni*.6,.0022),(zahni,-.0006),(zahni*.5,-.0035),(-dovnitr,-sirka)): X=m.X[v].copy(); X[:,:3]+=out*a+N[v]*b_; rings.append(X)
        T=[m.T]; off=[v]+[n+i*k for i in range(4)]; ids=[v]+[np.arange(k)+n+i*k for i in range(4)]
        for i in range(4):
            A,B=ids[i],ids[i+1]; T.append(np.stack([A[inv[:,1]],A[inv[:,0]],B[inv[:,0]]],1)); T.append(np.stack([A[inv[:,1]],B[inv[:,0]],B[inv[:,1]]],1))
        q=M(np.vstack([m.X]+rings),np.vstack(T)); return q,q.nor()
    def obl(m,cy,ry,rx,p=2.4,dno=None):
        """výřez obličeje (ovál) – kladné = látka"""
        x,y,z=m.P.T; f=((np.abs(x)/rx)**p+(np.abs(y-cy)/ry)**p)**(1/p)-1; return np.where(z>.012,f*min(rx,ry),.05)
    def zaves(m,a,f,y0,y1): # svislé záhyby od y0 dolů
        x,y,z=m.P.T; an=np.arctan2(x,z+.02); w=ss(y0,y1,y); m.X[:,:3]+=m.nor()*((np.sin(an*f+1.3*np.sin(an*3))*a+.4*a*np.sin(an*f*2.1+2))*w)[:,None]; return m
    ram=inside(U_)&(g3[...,1]>1.30)&(g3[...,1]<1.50); by=1.53
    # kápě (muži) – špička vzadu
    def kapi(maska,off,sig,spic=None):
        f=obal(maska,off,sig)
        if spic is not None:
            for (a,b,ra,rb) in spic: a,b=np.array(a),np.array(b); ab=b-a; t=np.clip(((g3-a)@ab)/(ab@ab),0,1); d=np.linalg.norm(g3-(a+t[...,None]*ab),axis=-1)-(ra+(rb-ra)*t); k_=.045; h=np.clip(.5+.5*(d-f)/k_,0,1); f=d*(1-h)+f*h-k_*h*(1-h)
        return f
    base=sk|zad
    kon=np.hypot(g3[...,0]/1.05,g3[...,2]+.012)<np.interp(g3[...,1],[1.30,1.41,1.45,1.50,1.56,1.62],[.15,.122,.104,.086,.077,.068]); kon&=(g3[...,1]<1.62)
    spad=(np.hypot(g3[...,0]/1.0,(g3[...,2]+.030)/1.02)<np.interp(g3[...,1],[1.40,1.45,1.50,1.58,1.66,1.70],[.128,.108,.090,.083,.076,.05]))&(g3[...,1]<1.70)&(g3[...,1]>1.40); kon=kon|spad
    f=kapi(base|kon,.013,2.6,[([0,1.690,-.075],[.004,1.615,-.150],.040,.024),([.004,1.615,-.150],[.016,1.47,-.168],.024,.013)] if not fem else None); m=zmesh(f); m.smooth(4,.5); m=clip(m,np.minimum(obl(m,1.622,.093,.064 if fem else .068),m.P[:,1]-1.418)); m.smooth(3,.4); m,N=lemuj(m,prilni=.012); dej('kapuce',(m,N),1700,.06)
    # kroužková kukla těsně kolem hlavy
    f=obal(base|kon,.009,2.0); m=zmesh(f); m=clip(m,np.minimum(np.minimum(obl(m,1.618,.083,.060),m.P[:,1]-1.422),1.694+.26*m.P[:,2]-m.P[:,1])); m.smooth(3,.4); m,N=lemuj(m,.004,.006,.002,.006); dej('kukla',(m,N),1300)
    if fem:
        # věneček z lístků a kvítků, leží na vlasech
        hv=np.vstack([R[n][0][0].P for n in('u_dlouhe','u_cop')]); rg=np.random.default_rng(3); W={k:[] for k in('list','bily','rudy','stred')}
        def ob(a,h): d=np.array([np.sin(a),0,np.cos(a)]); q_=hv[(np.abs(hv[:,1]-(1.700+.12*hv[:,2]+h))<.010)]; aa=np.arctan2(q_[:,0],q_[:,2]-Z0); r_=np.hypot(q_[:,0],q_[:,2]-Z0)[np.abs((aa-a+np.pi)%(2*np.pi)-np.pi)<.12]; rr=np.percentile(r_,85) if len(r_) else .1; c_=np.array([d[0]*rr,0,d[2]*rr+Z0]); c_[1]=1.700+.12*c_[2]+h; return c_,d
        def platek(k,c_,n_,t_,l,w,zv): # jeden lístek nebo okvětní plátek
            b_=np.cross(n_,t_); V_=[c_,c_+t_*l*.45+b_*w+n_*zv*.6,c_+t_*l+n_*zv,c_+t_*l*.45-b_*w+n_*zv*.6,c_+t_*l*.5+n_*zv*.15]; W[k].append((np.array(V_),[[0,4,1],[1,4,2],[2,4,3],[3,4,0],[0,1,4],[1,2,4],[2,3,4],[3,0,4]]))
        for i in range(56): a=i/56*2*np.pi+rg.normal(0,.03); c_,d=ob(a,rg.normal(0,.004)); t_=np.cross([0,1,0],d)*(1 if i%2 else -1)+np.array([0,rg.normal(0,.55),0]); t_/=np.linalg.norm(t_); platek('list',c_+d*.002,d,t_,rg.uniform(.022,.032),.0062,rg.uniform(.004,.010))
        for i in range(17):
            a=i/17*2*np.pi+.1; c_,d=ob(a,rg.normal(.001,.003)); c_=c_+d*.007; u_=np.cross([0,1,0],d); v_=np.cross(d,u_); R_=.0125 if i%3 else .0155
            for k5 in range(5): f_=k5/5*2*np.pi+i; platek('rudy' if i%3==1 else 'bily',c_,d,u_*np.cos(f_)+v_*np.sin(f_),R_,.0062,.0035)
            ic=trimesh.creation.icosphere(1,.0042); W['stred'].append((ic.vertices+c_+d*.0022,ic.faces.tolist()))
        for k,L_ in W.items(): X=np.zeros((sum(len(a[0]) for a in L_),14)); X[:,:3]=np.vstack([a[0] for a in L_]); X[:,7]=1; o=np.cumsum([0]+[len(a[0]) for a in L_]); m=M(X,np.vstack([np.array(a[1])+o[i] for i,a in enumerate(L_)])); n_=X[:,:3]-np.array([0,1.68,Z0]); n_/=np.linalg.norm(n_,axis=1)[:,None]; R['c_venec_'+k]=[m,n_ if k!='stred' else m.nor(),np.full(len(X),.95),len(m.T)]
        # rouška: plátno přes temeno, padá na ramena, pod bradou podvika
        f=obal(sk|vl|kon,.0095,2.2); m=zmesh(f); m=clip(m,np.minimum(obl(m,1.628,.084,.0585),m.P[:,1]-1.452)); zaves(m,.0016,17,1.545,1.50); m.smooth(1,.3); pod=lemuj(m,.004,.008,.002,.004)
        zv=np.hypot(g3[...,0]/1.0,(g3[...,2]+.045)/.82)<np.interp(g3[...,1],[1.34,1.42,1.50,1.60,1.68],[.178,.150,.122,.104,.09]); zv&=(g3[...,1]<1.68); f=obal(sk|zad|vl|zv,.020,3.0); m=zmesh(f); x,y,z=m.P.T; cel=.040+.085*ss(1.62,1.76,y)-.085*ss(1.60,1.44,y)+.012*np.sin(y*46); m=clip(m,np.minimum(cel-z,y-(1.392-.014*np.sin(np.arctan2(x,-z-.03)*5)))); zaves(m,.0068,13,1.66,1.46); m.smooth(2,.4); sat=lemuj(m,.005,.010,.003); dej('rouska',spoj(pod,sat),2400,.06)
        # šátek uvázaný v týle
        f=obal(sk|vl|zad,.0105,2.4); m=zmesh(f); x,y,z=m.P.T; m=clip(m,y-(1.694-.012*np.cos(x*9)+(z-.09)*.66)); m=clip(m,m.P[:,1]-1.578); a=np.arctan2(m.P[:,1]-1.60,-m.P[:,2]); m.X[:,:3]+=m.nor()*(.0022*np.sin(np.arctan2(m.P[:,0],m.P[:,1]-1.60)*16+2*np.sin(m.P[:,2]*40))*ss(.0,-.09,m.P[:,2]))[:,None]; m.smooth(1,.3); sa=lemuj(m,.005,.009,.003,.014)
        ks=[]; ky=np.array([0,1.590,-.108]); 
        def kap(a,b,ra,rb,n=10,pl=.0): # pruh látky
            a,b=np.array(a),np.array(b); W=7; X=np.zeros((n*W,14)); d=(b-a)/np.linalg.norm(b-a); s_=np.cross(d,[0,0,1.]); s_/=np.linalg.norm(s_); n_=np.cross(s_,d); T=[]
            for i in range(n):
                t=i/(n-1)
                for j in range(W): e=j/(W-1)-.5; w=ra+(rb-ra)*t; X[i*W+j,:3]=a+(b-a)*t+s_*e*w*2+n_*(.006*np.cos(e*10+t*3)+.012*np.sin(t*3.1)); X[i*W+j,12]=e*w*2; X[i*W+j,13]=t*np.linalg.norm(b-a)
            for i in range(n-1):
                for j in range(W-1): c=i*W+j; T+=[[c,c+1,c+W+1],[c,c+W+1,c+W]]
            T=np.array(T); X[:,7]=ss(1.44,1.56,X[:,1]); q=M(X,T); N=q.nor(); X2=X.copy(); X2[:,:3]-=N*.0025; return M(np.vstack([X,X2]),np.vstack([T,T[:,::-1]+len(X)])),np.vstack([N,-N])
        uz=trimesh.creation.icosphere(2,1.); X=np.zeros((len(uz.vertices),14)); X[:,:3]=uz.vertices*[.021,.016,.015]*(1+.10*np.sin(uz.vertices[:,[0]]*9))+ky; X[:,7]=1; um=M(X,uz.faces); ks=[(um,um.nor()),kap(ky+[.006,0,0],[.045,1.475,-.150],.010,.024),kap(ky-[.006,0,0],[-.040,1.462,-.146],.010,.022)]; dej('satek',spoj(sa,*ks),1900)
    # plátěný čepec s tkanicí pod bradou (děti, staří, pod přilbu)
    f=obal(sk|zad,.0085,2.2); m=zmesh(f); x,y,z=m.P.T; m=clip(m,np.minimum(np.minimum(.066+.36*(y-1.655)+.02*np.cos(x*20)-z-.012,y-1.566+.30*(z+.02)),.05+0*y)); m.smooth(2,.4); ce=lemuj(m,.004,.007,.0025,.0045 if not fem else .012); L=[ce]
    t=np.linspace(-1,1,25); jx=.070*np.sin(t*np.pi/2)*(1.02); jy=1.508+.112*np.abs(t)**2.2; jz=.058-.040*np.abs(t)**1.6; c=np.stack([jx,jy,jz],1); q=K(S_.P)
    for _ in range(4): d,i=q.query(c); s=((c-S_.P[i])*S_.nor()[i]).sum(1); c=c+S_.nor()[i]*(.0022-s)[:,None]; c[1:-1]=(c[:-2]+2*c[1:-1]+c[2:])/4
    n_=S_.nor()[q.query(c)[1]]; d=np.gradient(c,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]; s_=np.cross(d,n_); X=np.zeros((50,14)); X[:25,:3]=c+s_*.0042+n_*.001; X[25:,:3]=c-s_*.0042+n_*.001; X[:,7]=1; T=[]
    for i in range(24): T+=[[i,i+1,i+26],[i,i+26,i+25]]
    tk=M(X,np.array(T)); 
    if (tk.nor()[:25]*n_).sum()<0: tk.T=tk.T[:,::-1]
    L.append((tk,np.vstack([n_,n_]))); dej('cepec',spoj(*L),1400)
