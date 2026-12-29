import cv2, numpy as np
S='ph/'; O='hr/textures/'
def sav(k,col,nn):
    for suf,im in (('c',col),('n',nn[...,::-1])): cv2.imwrite(f'{O}{k}_{suf}.jpg',(np.clip(im,0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,86])
def norm(nr,arm,b=1):
    v=nr[...,::-1].astype(np.float32)/127.5-1; v[...,:2]*=b; v/=np.linalg.norm(v,axis=2,keepdims=True); o=v*.5+.5; o[...,2]=arm[...,1]/255.; return o
# jas = cílový průměrný jas L, ch = sytost, crop
for k,n,L,ch,con,b,cr in [('bridlice','roof_slates_03',40,.9,1.25,1.3,(104,1000)),('vapenec','white_sandstone_blocks_02',74,.55,1.0,1,None),('piskovec','yellow_stone_wall',66,.62,1.05,1,None),('lomovy','castle_wall_slates',56,.75,1.0,1,None),('kvadry','sandstone_blocks_08',70,.7,1.2,1,None),('oprany','plaster_stone_wall_01',74,.5,1.05,1.2,None)]:
    c,nr,arm=[cv2.imread(f'{S}{n}_{s}.jpg') for s in ('c','nor_gl','arm')]
    if cr:
        # výřez na celý počet řad
        g=cv2.cvtColor(c,cv2.COLOR_BGR2GRAY).astype(np.float32); p=g[80:].mean(1); p-=p.mean(); a=np.correlate(p,p,'full')[len(p)-1:]; per=np.argmax(a[20:60])+20; per2=np.argmax(a[per*20-20:per*20+20])+per*20-20; P=per2/20; m=int((1020-cr[0])//(2*P))*2*P; print(k,'řada',P,'řad',m/P); c,nr,arm=[cv2.resize(q[cr[0]:int(round(cr[0]+m))],(1024,1024),interpolation=cv2.INTER_AREA) for q in (c,nr,arm)]
    lab=cv2.cvtColor(c.astype(np.float32)/255,cv2.COLOR_BGR2LAB); M=lab.reshape(-1,3).mean(0); lab=(lab-M)*[con,ch,ch]+[L,M[1]*ch,M[2]*ch]; ao=arm[...,2:3].astype(np.float32)/255
    sav(k,cv2.cvtColor(lab.astype(np.float32),cv2.COLOR_LAB2BGR)*(.55+.45*ao),norm(nr,arm,b))
# sgrafito „psaníčka“: kosočtverce do obdélníkových polí, světlá omítka škrábaná do tmavé
N=1024; y,x=np.mgrid[0:N,0:N].astype(np.float32); cw,chh=N/4,N/8; row=np.floor(y/chh); xs=(x+(row%2)*cw/2)%cw/cw; ys=(y%chh)/chh
u=xs-.5; v=ys-.5; e=np.maximum(np.abs(u)*2,np.abs(v)*2); t=np.where(np.abs(u)>np.abs(v),np.where(u>0,.52,.74),np.where(v>0,.30,.97)); t=np.where((np.abs(np.abs(u)-np.abs(v))<.022)&(e>.08),.95,t) # čtyři strany jehlanu
rng=np.random.default_rng(3); no=cv2.GaussianBlur(rng.random((N,N)).astype(np.float32),(0,0),5); no=(no-no.mean())/no.std(); fi=cv2.GaussianBlur(rng.random((N,N)).astype(np.float32),(0,0),1.1); fi=(fi-fi.mean())/fi.std(); big=cv2.GaussianBlur(np.tile(rng.random((N,N)).astype(np.float32),(2,2)),(0,0),40)[N//2:N//2+N,N//2:N//2+N]; big=np.roll(big,(N//2,N//2),(0,1)); big=(big-big.mean())/big.std()
t=np.where(e>.92,.93,t); t=t+no*.02+fi*.025; w=np.clip((big*.6+no*.35-1.15)*3,0,1); t=t*(1-w)+.78*w
base=np.stack([t*.80,t*.90,t*.96],-1); dark=np.array([.42,.44,.46],np.float32); k=np.clip((t[...,None]-.3)/.65,0,1); col=dark*(1-k)+np.array([.74,.83,.88],np.float32)*k
h=cv2.GaussianBlur(np.where(e>.92,1,.6)+(t>.6)*.25,(0,0),1.2)+fi*.02; dx=np.roll(h,-1,1)-np.roll(h,1,1); dy=np.roll(h,-1,0)-np.roll(h,1,0); n=np.stack([-dx*.8,dy*.8,np.ones_like(dx)],-1); n/=np.linalg.norm(n,axis=2,keepdims=True); o=n*.5+.5; o[...,2]=.86
sav('sgrafito',col.astype(np.float32),o.astype(np.float32))
