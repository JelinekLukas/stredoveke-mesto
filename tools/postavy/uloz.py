
# uloží díly postav pro hru: js/telo.js
from dily import *
import pickle,json,base64,struct,sys
LODS=[1.,.30,.085]; VOUS={'plnovous','knir','bradka'}; vlas=lambda n:n[:2]=='u_' or n in VOUS; HEAD={'hlava','oci'}
def hairuv(m,N):
    c=np.array([0,1.665,.0]); f=m.P[m.T].mean(1)-c; a=np.arctan2(m.P[:,0],m.P[:,2]-c[2]); at=a[m.T]; wrap=(at.max(1)-at.min(1))>np.pi; key=m.T*2+(wrap[:,None]&(at<0)); u,inv=np.unique(key,return_inverse=True); v=u//2; X=m.X[v].copy(); aa=a[v]+2*np.pi*(u%2); q=X[:,:3]-c; X[:,12]=aa*.1; X[:,13]=np.arccos(np.clip(q[:,1]/np.linalg.norm(q,axis=1),-1,1))*.1; return M(X,inv.reshape(-1,3)),N[v],v
out={}; info={}
for fem in(0,1):
    R,meta=pickle.load(open(D+'r%d.pkl'%fem,'rb')); info[fem]=dict(usta=[[round(x,4) for x in q] for q in meta['usta']],oko=[round(float(x),4) for x in meta['eyeC']],pas=[round(x,4) for x in meta['pasS']])
    for li,k in enumerate(LODS):
        bv=b'';bi=b'';hd={};nv=0;ni=0
        for n,q in R.items():
            if len(q)==3 and not isinstance(q[0],M):
                if q[li] is None: continue
                m,N,A=q[li]
            else:
                m,N,A,t=q; 
                if n=='pas': 
                    if li: 
                        # hrubší pásek: každý druhý sloupec
                        st=2*li; na=48; keep=[j*na+i for j in range(4) for i in range(0,na,st)]; w=na//st; T=[]
                        for j in range(3):
                            for i in range(w): kk=(i+1)%w; T+=[[j*w+i,j*w+kk,(j+1)*w+kk],[j*w+i,(j+1)*w+kk,(j+1)*w+i]]
                        m=M(m.X[keep],T); N=N[keep]; A=A[keep]
                else:
                    kk=k*(1 if li==0 or n not in('hlava',) else 1.15 if li==1 else 1.0); m,N,A=(simp_ if li==2 else simp)(m,N,A,max(24,t*kk))
            m,N,v=(m,N,np.arange(len(m.X))) if vlas(n) and li==0 else (hairuv if vlas(n) else (lambda m,N:(m,N,np.arange(len(m.X)))) if n[:2]=='c_' and np.ptp(m.X[:,12:14])>1e-6 else boxuv)(m,N); A=A[v]; X=m.X; p=np.clip(np.round(X[:,:3]*15000),-32767,32767).astype('<i2'); nn=np.clip(np.round(N*127),-127,127).astype('i1'); uv=np.clip(np.round(X[:,12:14]*(32000 if vlas(n) and li==0 else 8000)),-32767,32767).astype('<i2')
            if n in HEAD or vlas(n) or n[:2]=='c_': ch=np.full(len(X),9); w1,w2=X[:,7],0*X[:,7]
            elif n=='ruce': ch=np.where(X[:,0]>0,6,5); w1=w2=np.ones(len(X))
            elif n in('nohavice','boty'): ch=np.where(X[:,0]>0,2,1); w1,w2=X[:,5],X[:,6]
            else: ch=np.where(X[:,3]>.004,np.where(X[:,0]>0,6,5),0); w1,w2=X[:,3],X[:,4]
            mt=np.round(X[:,11]); md=np.clip(np.round(X[:,8:11]/.11*127),-127,127); md[mt==0]=0; mo=np.concatenate([md,mt[:,None]],1).astype('i1')
            rec=np.zeros(len(X),dtype=[('p','<i2',3),('uv','<i2',2),('n','i1',3),('c','u1'),('w','u1',2),('a','u1'),('z','u1'),('m','i1',4)]); rec['p']=p; rec['uv']=uv; rec['n']=nn; rec['c']=ch; rec['w'][:,0]=np.round(np.clip(w1,0,1)*255); rec['w'][:,1]=np.round(np.clip(w2,0,1)*255); rec['a']=np.round(np.clip(A,0,1.2)*200); rec['m']=mo
            ix=m.T.astype('<u2').ravel(); hd[n]=[nv,len(X),ni,len(ix)]; nv+=len(X); ni+=len(ix); bv+=rec.tobytes(); bi+=ix.tobytes()
        out['%d%d'%(fem,li)]=dict(h=hd,n=nv,b=base64.b64encode(__import__('gzip').compress(bv+bi,9,mtime=0)).decode()); print(fem,li,nv,ni//3,len(bv+bi),rec.dtype.itemsize)
import gzip
Z={k:v.pop('b') for k,v in out.items()}
js="// Tělo, vlasy a oblečení postav. Soubor vyrábí tools/postavy, ručně se neupravuje.\n// Základ těla: MakeHuman base mesh a targets, CC0; účesy: MakeHuman a jeho komunita (Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski), CC0. makehumancommunity.org\nexport const INFO = "+json.dumps(info)+";\nexport const TELO = "+json.dumps(out,separators=(',',':'))+";\nconst Z = "+json.dumps(Z,separators=(',',':'))+";\n// data jsou zabalená, rozbalí se jednou při načtení hry\nawait Promise.all(Object.keys(Z).map(async k => { const b = atob(Z[k]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); TELO[k].b = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); Z[k] = 0; }));\n"
open(sys.argv[1],'w').write(js); print(len(js))
import shutil; shutil.copy(D+'vlasy.webp',sys.argv[2])
