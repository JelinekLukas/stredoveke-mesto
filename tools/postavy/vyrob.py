from dily import *
from ucesy import ucesy
from cepice import cepice
import time,struct,base64
LIP=[5342,474,5337,7272,302]  # body obrysu rtů v síti MakeHuman
def NK(P,k=1.):
    return np.where(P[:,1]>1.36,np.hypot(P[:,0]/(.080*k),(P[:,2]-.004)/np.where(P[:,2]>0,.089*k,.080*k))-1,1)*.08
def hlad(m,it=16): # vyhladí samotný okraj látky
    e=np.vstack([m.T[:,[0,1]],m.T[:,[1,2]],m.T[:,[2,0]]]); u,ix,c=np.unique(np.sort(e,1),axis=0,return_index=True,return_counts=True); b=e[ix[c==1]]
    for _ in range(it):
        a_=np.zeros((len(m.X),3)); c_=np.zeros(len(m.X)); np.add.at(a_,b[:,0],m.P[b[:,1]]); np.add.at(a_,b[:,1],m.P[b[:,0]]); np.add.at(c_,b.ravel(),1); q=c_>0; m.X[q,:3]=m.P[q]*.5+.5*a_[q]/c_[q][:,None]
def DN(P): return np.sqrt((.85*P[:,0])**2+(P[:,1]-1.47)**2+(.5*P[:,2])**2)
def build(fem):
    R={}  # jméno -> [M,normály,ao] v plné podrobnosti, cíle trojúhelníků
    P0=shape(fem); P0=P0+.30*tgt('mouth-corner-puller'); PG=pose(P0,fem,1); PR=pose(P0,fem,0); lx=.08 if fem else .095
    def d_(n,q=1): return pose(P0+q*sum(tgt(a) for a in n),fem,1)-PG
    bl=d_(['eye-left-closure','eye-right-closure']); mo=d_(['mouth-open'],.42)
    mor=np.zeros((len(V),4)); hi=PG[:,1]>1.622; mor[:,:3]=np.where(hi[:,None],bl,mo); mor[:,3]=np.where(np.linalg.norm(mor[:,:3],axis=1)>1e-6,np.where(hi,1,2),0)
    hand=(np.abs(PG[:,0])>.15)&(PG[:,1]<.97)&(wE>.5); mor[hand,:3]=(PR-PG)[hand]; mor[hand,3]=np.where(PG[hand,0]>0,3,4)
    HS=np.array([0,-.012,-.016]); sh=np.clip(wH,0,1)[:,None]*HS; PG=PG+sh; 
    B_=np.array(F['body']); c=PG[B_].mean(1)
    # hlava a krk; vnitřek úst a nosu pryč podle viditelnosti
    H=part(PG,None,B_[(c[:,1]>1.352)&(np.abs(c[:,0])<.125)],mor); 
    t=trimesh.Trimesh(H.P,H.T,process=False); N=H.nor(); vis=np.zeros(len(N),bool)
    from trimesh.ray.ray_pyembree import RayMeshIntersector as RR
    r=RR(t); rs=rng.normal(size=(160,3)); rs/=np.linalg.norm(rs,axis=1)[:,None]
    fc=H.P[H.T].mean(1); fn=np.cross(H.P[H.T[:,1]]-H.P[H.T[:,0]],H.P[H.T[:,2]]-H.P[H.T[:,0]]); fn/=np.linalg.norm(fn,axis=1)[:,None]; seen=np.zeros(len(fc))
    for d in rs:
        if d[1]<-.75: continue
        q=(fn@d)>.05; o=fc[q]+fn[q]*2e-4; h=r.intersects_any(o,np.repeat(d[None],len(o),0)); seen[np.where(q)[0][~h]]+=1
    lips=(fc[:,1]>1.545)&(fc[:,1]<1.60)&(np.abs(fc[:,0])<.035); keep=(seen>1)|((~lips)&(fc[:,2]<.11)); 
    H.T=H.T[keep]; H.clean(); 
    # největší souvislá část
    from scipy.sparse.csgraph import connected_components as cc
    n_,lab=cc(H.adj()); big=np.bincount(lab).argmax(); H.faces(lab==big)
    eyeC=PG[np.unique(F['helper-l-eye'])].mean(0); R['eyeC']=eyeC; R['usta']=[PG[q].tolist() for q in (LIP or LIP.extend([int(np.argmin(((PG-np.array(a))**2).sum(1))) for a in((0,1.5773,.138),(0,1.568,.134),(0,1.555,.131),(.0265,1.568,.118),(0,1.594,.1535))]) or LIP)]
    E=part(PG,None,F['helper-l-eye']+F['helper-r-eye'],None); E.X[:,7]=1
    H=clip(H,np.where(H.P[:,1]<1.50,np.where(H.P[:,1]>1.362,.007-NK(H.P),-.05),.05)) # kůže končí hned pod okrajem výstřihu
    HN=H.nor(); H.X[:,:3]-=HN*(.015*ss(-.012,.004,-0+np.where(H.P[:,1]<1.50,np.where(H.P[:,1]>1.36,NK(H.P),.08),-1)))[:,None]; HN=H.nor(); R['hlava']=[H,HN,ao(H,join(H,E),.07,64,.9),3400]; R['oci']=[E,E.nor(),1-.55*ss(.0,.012,E.P[:,1]-(eyeC[1]-.001)),110]
    hnd=part(PG,None,B_[(wE[B_].mean(1)>.5)&(np.abs(c[:,0])>.15)&(c[:,1]<.955)&(c[:,1]>.6)],mor); hnd.X[:,3]=1; hnd.X[:,4]=1; R['ruce']=[hnd,hnd.nor(),ao(hnd,hnd,.05,48,.7),1500]
    # halena: volnější, vyhlazené tělo, záhyby u lokte, v podpaží a nad páskem
    T_=np.array(F['helper-tights']); ct=PG[T_].mean(1); arm=wA[T_].mean(1)>.05
    U=part(PG,None,T_[((ct[:,1]>.86)|(arm))&(ct[:,1]<1.545)&((wL[T_].mean(1)<.3)|arm)&~((np.abs(ct[:,0])>.15)&(ct[:,1]<.90))]); U.X[:,5:8]=0; U=U.loop()
    tors=1-ss(.0,.35,U.X[:,3]); U.smooth(26 if not fem else 9,.5,tors); U.smooth(5,.5); 
    if not fem: U=U.loop()
    else: U=U.loop()
    U.smooth(4,.5); P=U.P; N=U.nor(); x,y,z=P.T; a=np.arctan2(x,z); w1,w2=U.X[:,3],U.X[:,4]; tors=1-ss(0,.4,w1); cuff=ss(.935,.915,y)*w2
    off=np.where(True,.008+.006*(1-tors)*ss(1.40,1.2,y)+.006*np.exp(-((y-1.10)/.05)**2)*(1-tors)-.006*ss(.97,.935,y)*(1-tors)*(1-cuff),0)+tors*(.004+.012*np.exp(-((y-1.045)/.045)**2)*(1 if not fem else .55))
    s_=np.sign(x); arma=np.arctan2(x-s_*HX[fem]*.95,z)
    fo=(1-tors)*(np.exp(-((y-1.12)/.075)**2)*.0042*np.sin(y*165+2.2*np.sin(arma+s_*.6))+np.exp(-((y-.965)/.04)**2)*.0028*np.sin(y*230+1.6*np.cos(arma))+np.exp(-((y-1.29)/.07)**2)*.0022*np.sin(y*105+3*np.sin(arma)))
    fo+=tors*(np.exp(-((y-1.0)/.055)**2)*.0050*np.sin(a*11+1.3*np.sin(a*3)+y*8)+np.exp(-((y-1.13)/.09)**2)*.0024*np.sin(a*6+y*34+np.sin(a*2)*2)+.0022*np.exp(-((np.abs(x)-.15)/.05)**2-((y-1.25)/.07)**2)*np.sin((y+np.abs(x))*150))
    U.push(off+fo*1.8,N); U.smooth(1,.35); U0=U; U=clip(U,NK(U.P,1.07)); w1=U.X[:,3]; tors=1-ss(0,.4,w1)
    kl=ss(1.475,1.50,U.P[:,1])*tors; U.X[:,:3]+=0; R['halena']=[U,U.nor(),None,2600]
    body=join(U)
    # obrys pasu a boků pro sukni a pásek
    full=part(PG,None,T_); ang=np.linspace(-np.pi,np.pi,73)[:-1]
    def contour(y0,src,h=.02,need=None):
        q=(np.abs(src.P[:,1]-y0)<h)&(src.X[:,3]<.05); A=np.arctan2(src.P[q,0],src.P[q,2]); r_=np.hypot(src.P[q,0],src.P[q,2]); o=np.array([ (r_[np.abs((A-b+np.pi)%(2*np.pi)-np.pi)<.16].max(initial=0)) for b in ang]); g=o>0; o=np.interp(ang,ang[g],o[g],period=2*np.pi); f=np.fft.rfft(o); f[7:]=0; return np.fft.irfft(f,72)
    waist=contour(.975,U); per=lambda r,b:np.interp(((b+np.pi)%(2*np.pi))-np.pi,ang,r,period=2*np.pi)
    cs=[(y0,contour(y0,full,.03)) for y0 in(.985,.93,.89,.85,.81,.77,.72)]; mx=np.maximum.accumulate(np.array([c_[1] for c_ in cs]),0); cs=[(c_[0],mx[i]) for i,c_ in enumerate(cs)]
    def skirt(y1,flare,pl,amp,extra=0,hip=.0,a0=-np.pi,a1=np.pi,y0=.985,hem=.008,grid=((72,8),(36,5),(14,2))):
        """sukně: v bocích podle těla, dolů splývá v záhybech; vrací tři podrobnosti"""
        def surf(b,yj,):
            v=(y0-yj)/(y0-y1); need=np.zeros(len(b))
            for i in range(len(b)): need[i]=np.interp(-yj[i],[-c_[0] for c_ in cs],[per(c_[1],b[i:i+1])[0] for c_ in cs])+.018
            r0=per(waist,b)+.006; g=ss(0,.17,y0-yj); r=np.maximum(r0*(1-g)+need*g,r0)+flare*np.maximum(0,y0-.12-yj)**.85+extra+hip*g
            ph=1.7*np.sin(b*2+.5)+.9*np.sin(b*5); r=r+amp*ss(.01,.25,y0-yj)*(.35+.95*v)*(np.sin(b*pl+ph+v*.8)+.35*np.sin(b*pl*2+ph*1.7))
            return np.stack([np.sin(b)*r,yj+hem*ss(.12,0,yj-y1)*np.sin(b*5+1),np.cos(b)*r],1)
        cl=abs(a1-a0-2*np.pi)<1e-6; out=[]
        for na,ny in grid:
            b=np.linspace(a0,a1,na+1); b=b[:-1] if cl else b; v=np.linspace(0,1,ny+1)**1.15; B2=np.tile(b,ny+1); Y=np.repeat(y0+(y1-y0)*v,len(b)); p=surf(B2,Y); e=.004; du=surf(B2+e,Y)-surf(B2-e,Y); dv=surf(B2,np.maximum(Y-e,y1))-surf(B2,np.minimum(Y+e,y0)); N=np.cross(dv,du); N/=np.linalg.norm(N,axis=1)[:,None]
            X=np.zeros((len(p),14)); X[:,:3]=p; n=len(b); T=[]
            for j in range(ny):
                for i in range(n if cl else n-1): k=(i+1)%n; p_,q,r2,s2=j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i; T+=[[p_,s2,r2],[p_,r2,q]]
            rr=np.hypot(p[:,0],p[:,2]); av=np.array([rr[abs(Y-yy)<1e-6].mean() for yy in Y]); A=np.clip(.80+(rr-av)/amp*.16,.45,1.05)*(.72+.28*ss(0,.05,y0-Y)); out.append((M(X,T),N,A))
        return out
    def under(L,h):
        o=[]
        for m,N,A in L[:2]:
            y=m.P[:,1]; ys=np.unique(np.round(y,3)); t=m.copy(); t.X[:,:3]-=N*.003; lo_=y.min(); k=y<lo_+h; keep=np.where(k)[0]; f=k[t.T].all(1); t.T=t.T[f][:,::-1]; u,inv=np.unique(t.T,return_inverse=True); t.X=t.X[u]; t.T=inv.reshape(-1,3); o.append((t,-N[u],A[u]*.45))
        return o+[None]
    SK={'sukne':skirt(.065,.075,13,.015,0,.006) if fem else skirt(.63,.13,11,.009,0,.004,grid=((66,5),(33,3),(12,1)))}
    if not fem: SK['roba']=skirt(.05,.085,12,.013,.022,.006)
    for n_ in SK: R[n_]=SK[n_]; R[n_+'_rub']=under(SK[n_],.45 if n_=='roba' or fem else .25)
    sk0=SK['sukne'][0][0]
    # pásek
    def ring(y0,h,o,na=48,src=None):
        b=np.linspace(-np.pi,np.pi,na+1)[:-1]; pr=[(-h/2,0),(-h/2,o),(h/2,o),(h/2,0)]; X=np.zeros((4*na,14)); r0=per(waist,b)+(.014 if fem else .010)
        for j,(dy,do) in enumerate(pr): X[j*na:(j+1)*na,0]=np.sin(b)*(r0+do); X[j*na:(j+1)*na,2]=np.cos(b)*(r0+do); X[j*na:(j+1)*na,1]=y0+dy
        T=[]
        for j in range(3):
            for i in range(na): k=(i+1)%na; p,q,r2,s2=j*na+i,j*na+k,(j+1)*na+k,(j+1)*na+i; T+=[[p,q,r2],[p,r2,s2]]
        return M(X,T)
    k=ring(.972,.042 if not fem else .034,.007); N=k.nor(); N[:, 1]*=.5; R['pas']=[k,N,np.ones(len(k.X)),288]; R['pasR']=float(per(waist,np.array([0.]))[0]+.017); R['pasS']=[float(per(waist,np.array([q]))[0]+.017) for q in(0.,.6,1.2,1.57)]
    # nohavice a boty
    L=part(PG,None,T_[(ct[:,1]<.99)&(wA[T_].mean(1)<.05)&(ct[:,1]>.10)]); L.X[:,3]=L.X[:,4]=0; L=L.loop(); L.smooth(6,.5); P=L.P; y=P[:,1]; N=L.nor(); la=np.arctan2(np.abs(P[:,0])-lx,P[:,2]); kn=np.exp(-((y-.48)/.07)**2)
    L.push(.009+.004*kn+.0038*kn*np.sin(y*150+2*np.sin(la))+.004*np.exp(-((y-.335)/.035)**2)*(1+np.sin(y*210+1.5*np.cos(la)))+.002*np.exp(-((y-.8)/.08)**2)*np.sin(y*95+2*la),N); 
    if fem: L.faces(L.P[:,1]>.10)
    else: L.faces(L.P[:,1]>.27)
    R['nohavice']=[L,L.nor(),ao(L,L,.08,40,.8),900 if not fem else 420]
    top=.33 if not fem else .135; Bt=part(PG,None,T_[ct[:,1]<top+.02]); Bt.X[:,3]=Bt.X[:,4]=0; Bt.X[:,5]=Bt.X[:,6]=1; Bt=Bt.loop(); Bt.smooth(14,.5,ss(.16,.05,Bt.P[:,1])*.9+.1); P=Bt.P; y=P[:,1]; Bt.push(.013+.004*ss(.25,.32,y)*(not fem)+.0035*np.exp(-((y-.115)/.04)**2)*np.sin(y*170+P[:,2]*20),Bt.nor()); Bt.X[:,1]=np.maximum(Bt.X[:,1],.004); Bt.faces(Bt.P[:,1]<top); R['boty']=[Bt,Bt.nor(),ao(Bt,Bt,.05,40,.7)*(.7+.3*ss(.0,.03,Bt.P[:,1])),620 if not fem else 360]
    # vlasy a vousy ze skutečného tvaru hlavy
    S_=H.copy(); S_.X[:,8:12]=0; S_=S_.loop(); C=np.array([0,1.655,.0]); q=S_.P-C; az=np.abs(np.arctan2(q[:,0],q[:,2])); N0=S_.nor(); y=S_.P[:,1]
    line=np.interp(az,[0,.45,.8,1.05,1.25,1.45,1.65,1.95,2.3,3.15],[1.697,1.695,1.682,1.655,1.640,1.668,1.675,1.62,1.585,1.572] if not fem else [1.704,1.697,1.677,1.650,1.632,1.655,1.665,1.61,1.56,1.545])
    f=y-line;
    def shell(m,f,o,N,nz=0,fr=0,it=2,cut=-.004):
        g=ss(-.004,.024,f); m=m.copy(); X0=m.P.copy(); az=np.arctan2(q[:,0],q[:,2]); n1=nz*np.sin(az*fr+3*np.sin(y*40))+nz*.6*np.sin(az*fr*2.3+y*90); m.X[:,:3]+=N*((-.003+(o+.003+n1)*g)[:,None]); over(m,S_.P,C,.0095,ang=.07,mask=hm_*g); return clip(m,f+.003)
    hm_=np.maximum(ss(1.668,1.69,y),ss(2.0,2.25,az))
    # hladší normála, aby uši neudělaly hrboly
    Sm=S_.copy(); Sm.smooth(40,.5,ss(1.572,1.60,y)*ss(.75,1.1,az)); Sh=S_.copy(); wsm=ss(.9,1.2,az)*ss(1.61,1.64,y); Sh.X[:,:3]=S_.P*(1-wsm[:,None])+Sm.P*wsm[:,None]; Ns=Sh.nor()
    x,y,z=S_.P.T; ax=np.abs(x); 
    if not fem:
        chk=np.interp(ax,[0,.012,.03,.045,.06,.075,.09],[1.553,1.556,1.572,1.588,1.606,1.628,1.655]); jaw=y-np.interp(z,[.0,.05,.09,.13],[1.545,1.525,1.512,1.505]); fb=np.minimum(np.minimum(chk-y,jaw),(z-.034)*1.3); mu=np.minimum(np.minimum(y-(1.5765-.30*ax-3.5*ax*ax),(1.5955-.26*ax-6*ax*ax)-y),(.037-ax)*.6); mu=np.where(z>.09,mu*2.2,-1)
        go=np.minimum(np.minimum(np.minimum(.030-ax,1.5535-y),y-1.505),z-.05)
    else: fb=mu=go=None
    ucesy(R,PG,P0,fem,H,U0,S_,fb,mu,go)
    cepice(R,fem,H,U0,S_)
    # skořápky z haleny: límec kápě, zástěra, kabát
    def fromU(mask,o,it=0):
        m=U.copy(); n=m.nor(); m.X[:,:3]+=n*np.broadcast_to(o,(len(m.X),))[:,None]; m.faces(mask); 
        if it: m.smooth(it,.5)
        return m
    x,y,z=U.P.T; w1=U.X[:,3]; aU=np.arctan2(x,z); 
    def LEM(na=64):
        """lem výstřihu: hladký pásek z obrysů, žádné zuby"""
        th=np.linspace(-np.pi,np.pi,na+1)[:-1]
        def obrys(kk):
            f=NK(U0.P,kk); f[U0.P[:,1]<=1.36]=1; e=np.vstack([U0.T[:,[0,1]],U0.T[:,[1,2]],U0.T[:,[2,0]]]); e=e[(f[e[:,0]]>0)!=(f[e[:,1]]>0)]; e=e[(U0.P[e][:,:,1]>1.365).all(1)]; t=(f[e[:,0]]/(f[e[:,0]]-f[e[:,1]]))[:,None]; n=U0.nor(); p=U0.P[e[:,0]]*(1-t)+U0.P[e[:,1]]*t; nn=n[e[:,0]]*(1-t)+n[e[:,1]]*t; a=np.arctan2(p[:,0],p[:,2]-.004); o=np.argsort(a); Q=np.hstack([p,nn])[o]; a=a[o]; Z=np.stack([np.interp(th,a,Q[:,i],period=2*np.pi) for i in range(6)],1); F_=np.fft.rfft(Z,axis=0); F_[15:]=0; Z=np.fft.irfft(F_,na,axis=0); Z[:,3:]/=np.linalg.norm(Z[:,3:],axis=1)[:,None]; return Z[:,:3],Z[:,3:]
        b_,n2=obrys(1.17); c_,n3=obrys(1.08); a=c_+(c_-b_)*.75; n1=n3; R_=[b_+n2*.0005,b_*.92+c_*.08+n2*.0050,c_+n3*.0072,a*.85+c_*.15+n1*.0068,a+n1*.0030,a-n1*.0080]; X=np.zeros((len(R_)*na,14)); X[:,:3]=np.vstack(R_); T=[]
        for j in range(len(R_)-1):
            for i in range(na): q=(i+1)%na; T+=[[j*na+i,j*na+q,(j+1)*na+q],[j*na+i,(j+1)*na+q,(j+1)*na+i]]
        m=M(X,T); m.X[:,3]=0
        if (m.nor()[na*2:na*3]*n3).sum()<0: m.T=m.T[:,::-1]
        return m
    a0_=np.arctan2(U0.P[:,0],U0.P[:,2]); lim=U0.copy(); lim.X[:,:3]+=U0.nor()*.018; lim=clip(lim,np.minimum(.205-.020*np.abs(np.sin(a0_*4))-np.sqrt((1.06*U0.P[:,0])**2+(U0.P[:,1]-1.47)**2+(.5*U0.P[:,2])**2),np.minimum(NK(U0.P,.93),1.541-U0.P[:,1]))); hlad(lim); lim.smooth(3,.4); R['plastik']=[lim,lim.nor(),ao(lim,lim,.03,32,.6),1500]
    hw=np.interp(y,[.97,1.30],[.135,.095]); zt=U.copy(); zt.X[:,:3]+=U.nor()*.007; zt=clip(zt,np.minimum(np.minimum((z-.02),hw-np.abs(x)),np.minimum(y-.96,1.315-y+.006*np.cos(x*30)))); zt.smooth(3,.4); R['zastera_h']=[zt,zt.nor(),np.ones(len(zt.X)),260]
    R['zastera_d']=skirt(.42 if not fem else .20,.13 if not fem else .075,11 if not fem else 13,.007,.004 if not fem else .012,.010,-1.02,1.02,hem=0,grid=((22,7),(11,4),(5,2)))
    kb=fromU((w1<.5)|(y>.9),.014,4); R['kabat']=[kb,kb.nor(),None,1500]
    R['kabat_d']=skirt(.60 if not fem else .55,.13,11,.004,.012,.008,grid=((44,5),(24,3),(12,1)))
    lc=U0.copy(); lc.X[:,:3]+=U0.nor()*.014; lc=clip(lc,np.minimum(.142-DN(U0.P),NK(U0.P,1.05))); hlad(lc); lc.smooth(3,.4); R['limec']=[lc,lc.nor(),ao(lc,lc,.03,32,.6),900]; lm=LEM()
    ky=U0.copy(); wk=U0.X[:,3]; ky.smooth(30,.5,1-ss(.3,.6,wk)); n=ky.nor(); x,y_,z=ky.P.T; ky.X[:,:3]+=n*(.020+.010*np.exp(-(x/.016)**2)*(z>0)*ss(.98,1.05,y_)*ss(1.44,1.36,y_)+.006*ss(1.02,.985,y_))[:,None]; from scipy.spatial import cKDTree as KQ; sel=wk<.36; un=U0.nor()[sel]; up_=U0.P[sel]; qt=KQ(up_)
    for _ in range(6):
        d_,i_=qt.query(ky.P,k=12); kn_=ky.nor(); dd=((ky.P[:,None]-up_[i_])*un[i_]).sum(2); ok=((un[i_]*kn_[:,None]).sum(2)>.5)&(d_<.06); lack=np.where(ok,np.clip((.028 if fem else .027)-dd,0,.02),0).max(1); ky.X[:,:3]+=kn_*lack[:,None]; ky.smooth(2,.35)
    ky.X[:,:3]+=ky.nor()*(.004+.014*ss(1.12,1.02,ky.P[:,1]))[:,None]; ky.smooth(14,.5,ss(1.40,1.25,ky.P[:,1]))
    ky=clip(ky,np.minimum(np.minimum((.33-wk)*.2,y_-(1.010 if not fem else 1.002)),NK(U0.P,1.12))); ky.X[:,3]=0; ky.X[:,4]=0; b=ky.border(); ky.X[b,:3]+=ky.nor()[b]*.005; R['kyrys']=[ky,ky.nor(),ao(ky,ky,.04,32,.6),1100]
    R['lem']=[lm,lm.nor(),np.ones(len(lm.X)),640]
    for n_ in('halena','kabat'):
        m=R[n_][0]; R[n_][2]=ao(m,m,.05,40,.9)
    return R
if __name__=='__main__':
    t0=time.time(); fem=int(sys.argv[1]); R=build(fem); meta={k:R.pop(k) for k in('eyeC','pasR','pasS','usta')}; print(meta)
    import pickle; pickle.dump((R,meta),open(D+'r%d.pkl'%fem,'wb')); print(fem,time.time()-t0,{k:(len(v[0].T),v[3]) for k,v in R.items() if isinstance(v,list) and len(v)==4})
