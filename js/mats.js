// Materiály: všechny textury sedí v jednom poli (sampler2DArray), takže celá
// budova i s vybavením je jediné vykreslení.
import * as THREE from 'three';

// jméno → velikost dlaždice v metrech
const LAYERS = { plaster: 2.6, timber: 1.3, planks: 1.4, rubble: 2.6, ashlar: 3.2, brick: 1.9, thatch: 3, tiles: 1.6, shingles: 1.5,
  cobble: 2.6, dirt: 3, grass: 2.4, litter: 2.2, rock: 6, gravel: 2, soil: 3, straw: 1.6, cloth: .5, iron: .8, plain: 1, bark: 1.4, rings: 1, wicker: 1.5, glass: .75,
  bridlice: 4, vapenec: 2.8, piskovec: 2.6, lomovy: 2.6, kvadry: 2.6, oprany: 3 };
export const NAMES = Object.keys(LAYERS);
// povrchy počítané přímo na grafické kartě: ostré i zblízka, souřadnice jsou v metrech
const PROC = ['forged', 'wood', 'crust', 'glaze', 'clay', 'rind', 'leather', 'weave', 'flesh', 'srst', 'vlna', 'peri', 'duziny', 'omitka', 'znak'], NT = NAMES.length;
export const LAYER = Object.fromEntries([...NAMES, ...PROC].map((n, i) => [n, i]));
export const SIZE = [...NAMES.map(n => LAYERS[n]), ...PROC.map(() => 1)];
/** P místo v tělese, T souřadnice po povrchu (y po délce), c odstín, N normála (vzhůru = y) → barva, drsnost, kovovost, reliéf v metrech */
const PM = /* glsl */`float pmR=.6,pmM=0.,pmH=0.,pmK=1.;
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=i.xy+i.z*vec2(37.,17.),b=a+vec2(37.,17.);
 return mix(mix(mix(h21(a),h21(a+vec2(1,0)),f.x),mix(h21(a+vec2(0,1)),h21(a+vec2(1,1)),f.x),f.y),mix(mix(h21(b),h21(b+vec2(1,0)),f.x),mix(h21(b+vec2(0,1)),h21(b+vec2(1,1)),f.x),f.y),f.z); }
vec3 pm(int k,vec3 P,vec2 T,vec3 c,vec3 N){ float fw=length(fwidth(P)),D=smoothstep(.007,.0012,fw),E=smoothstep(.0024,.0004,fw); vec3 a=c;
 if(k==0){ float b=smoothstep(.22,.72,dot(c,vec3(.333))),n=vn3(P*55.),d=mix(.5,vn3(P*190.),E),g=vn3(P*19.); float o=mix(.5,vn3(P*vec3(420.)),E); a=c*(.60+.30*n*D+.15*(1.-D)+.24*d+.16*o); a=mix(a,vec3(.040,.037,.035),(1.-b)*smoothstep(.40,.78,n*.40+g*.35+d*.28)*.62); a=mix(a,vec3(.17,.078,.034),(1.-b)*smoothstep(.58,.80,vn3(P*31.+9.)*.7+d*.3)*.40); float s=mix(.5,vn(T*vec2(1500.,70.)),E); a*=1.+b*.16*(s-.5); pmR=mix(.60,.27,b)+.16*(d-.5); pmM=mix(.45,.72,b); pmH=(1.-b)*vn3(P*80.)*.0017*D+b*s*.00006; }
 else if(k==1){ float w=vn(T*vec2(55.,4.)),g=vn(vec2(T.x*380.+w*4.,T.y*9.)),f=mix(.5,vn(vec2(T.x*1500.,T.y*34.)),E),p=smoothstep(.70,.9,vn(vec2(T.x*1000.,T.y*42.)))*E; g=mix(.5,g,D); a=c*(.60+.42*g+.20*f+.16*vn3(P*9.))*(1.-.38*p); a=mix(a,vec3(dot(a,vec3(.35,.5,.15))),.18); pmR=.66-.12*g; pmH=g*.0006*D+f*.00018-p*.0004; }
 else if(k==2){ float n=vn3(P*36.),d=mix(.5,vn3(P*120.),E),g=vn3(P*22.+3.); a=c*(.74+.34*n+.14*d); a=mix(a,a*vec3(.46,.33,.24),smoothstep(.56,.80,g)*.62); float fl=smoothstep(.30,.95,N.y)*smoothstep(.46,.80,vn3(P*68.)*.5+vn3(P*15.)*.5); a=mix(a,vec3(.66,.55,.40),fl*.42); pmR=.74+.12*fl-.10*d; pmH=(n*.0030+d*.0008)*D; }
 else if(k==3||k==4){ float r=mix(.5,vn(vec2(T.y*560.,3.)),D),n=vn3(P*13.),s=smoothstep(.70,.80,vn3(P*230.))*E; a=c*(.78+.30*n+.14*r)*(1.-.34*s); if(k==3){ pmR=.26+.22*vn3(P*27.); a*=mix(vec3(1.),vec3(1.12,1.04,.86),n); } else pmR=.86; pmH=(r*.0006+(k==4?vn3(P*110.)*.0005:0.))*D; }
 else if(k==5){ float n=vn3(P*27.),d=mix(.5,vn3(P*140.),E); a=c*(.80+.26*n+.10*d); a=mix(a,a*vec3(.72,.58,.42),smoothstep(.58,.8,vn3(P*16.+5.))*.6); pmR=.44+.18*n; pmH=(n*.0011+d*.0004)*D; }
 else if(k==6){ float n=vn3(P*22.),d=mix(.5,vn3(P*330.),E); a=c*(.62+.50*n+.20*d); pmR=.50+.18*n; pmH=(n*.0007*D+d*.0004*E); }
 else if(k==7){ float v=T.y/.0105,r=floor(v),u=T.x/.030+.5*r,fr=fract(v)*2.-1.,q=max(0.,1.-fr*fr),o=.5+.5*cos(6.2832*u); float id=h21(vec2(r,floor(u+.5))); vec3 f=c*(.30+.82*sqrt(q)*(.42+.58*o))*(.78+.40*id); a=mix(c*.66,f,D); pmR=.68; pmH=sqrt(q)*(.25+.75*o)*.0042*D; }
 else if(k==9){ float n=vn3(P*vec3(9.,5.,9.)),s=mix(.5,vn3(P*vec3(210.,38.,120.)),D),d=mix(.5,vn3(P*vec3(900.,150.,520.)),E); a=c*(.66+.28*n+.38*s+.20*d); pmR=.66+.14*s; pmH=(s*.0010*D+d*.0003*E); }
 else if(k==10){ float n=vn3(P*34.),s=mix(.5,vn3(P*96.+n*3.),D),d=mix(.5,vn3(P*vec3(420.,260.,420.)),E); a=c*(.58+.34*n+.36*s+.12*d); a=mix(a,a*vec3(.78,.68,.54),smoothstep(.45,.75,vn3(P*6.+2.))*.5); pmR=.95; pmH=(n*.0060+s*.0030)*D+d*.0005; }
 else if(k==11){ vec2 u=vec2(P.x+P.z,P.y)*vec2(62.,44.); u.x+=.5*floor(u.y); vec2 f=fract(u)-vec2(.5,1.); float q=length(f*vec2(1.1,.9)),s=mix(.5,smoothstep(1.,.55,q),D),d=mix(.5,vn3(P*vec3(700.,160.,700.)),E),n=vn3(P*30.); a=c*(.62+.30*n+.26*s+.18*d); pmR=.58; pmH=s*.0009*D; }
 else if(k==12){ float id=floor(T.x+.0005),f=fract(T.x+.0005),aa=max(.045,fwidth(T.x)*1.2),q=smoothstep(0.,aa,min(f,1.-f)),h=h21(vec2(id,7.)),w=mix(.5,vn(vec2(T.x*7.+id*13.,T.y*4.+id*5.)),D),s=mix(.5,vn(vec2(T.x*34.+id*3.,T.y*16.)),D),e=mix(.5,vn(vec2(T.x*110.,T.y*42.)),E); a=mix(vec3(dot(c,vec3(.35,.5,.15))),c,.80)*(.58+.32*h+.26*w+.22*s+.12*e)*mix(.36,1.,q); a=mix(a,a*vec3(.62,.60,.60),smoothstep(.55,.85,vn3(P*5.))*.55); pmR=.68-.10*w; pmH=(q*.0030+s*.0005)*D+e*.0002*E; }
 else if(k==13){ float n=vn3(P*1.3),m=vn3(P*vec3(4.,6.5,4.)),t=vn3(P*vec3(17.,9.,17.)),d=mix(.5,vn3(P*95.),D); a=c*vec3(.72,.655,.54)*(.74+.19*n+.13*m+.08*t+.08*d)*(1.-.34*smoothstep(1.05,.25,P.y+m*.35)*smoothstep(-.3,.2,P.y)); a=mix(a,a*vec3(.84,.74,.60),smoothstep(.52,.86,vn3(P*.9+4.)*.65+m*.35)*.75); pmR=.93; pmH=m*.008+t*.0016*D+d*.0006*D; }
 else { float n=vn3(P*24.),d=mix(.5,vn3(P*170.),E); a=c*(.72+.42*n+.12*d); pmR=.32+.22*n; pmH=n*.0010*D; }
 return a; }
vec3 bmp(vec3 e,vec3 N,float h){ vec3 a=dFdx(e),b=dFdy(e),r=cross(b,N),s=cross(N,a); float d=dot(a,r); vec3 v=abs(d)*N-sign(d)*(dFdx(h)*r+dFdy(h)*s); float l=dot(v,v); return l>1e-30?v*inversesqrt(l):N; }`;

// uniformy sdílené všemi shadery
export const G = {
  uTime: { value: 0 }, uNight: { value: 0 }, uLit: { value: .6 }, uWind: { value: 1 },
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uFogCol: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() }, uFogDen: { value: 1 / 1900 },
  uCloud: { value: .5 }, uSnow: { value: 0 }, uFert: { value: 0 }, tFert: { value: null }, uNF: { value: 0 }, tCol: { value: null }, tHair: { value: null }, tNrm: { value: null },
  tErb: { value: null }, uTon: { value: new THREE.Vector3(1, 1, 1) }, uTok: { value: new THREE.Vector2(.12, -1) }, tSplat: { value: null }, tHeight: { value: null }, uCam: { value: new THREE.Vector3() },
};

export async function loadTextures(res, onProgress) {
  const n = NAMES.length, col = new Uint8Array(res * res * 4 * n), nrm = new Uint8Array(res * res * 4 * n);
  let done = 0; const total = n * 2 + 2;
  const img = async url => { const r = await fetch(url); if (!r.ok) throw new Error('Chybí textura ' + url); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  const cv = document.createElement('canvas'); cv.width = cv.height = res;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const jobs = NAMES.flatMap((name, i) => [['c', col], ['n', nrm]].map(async ([s, dst]) => {
    const b = await img(`textures/${name}_${s}.jpg`);
    cx.drawImage(b, 0, 0, res, res); dst.set(cx.getImageData(0, 0, res, res).data, i * res * res * 4); b.close(); onProgress(++done / total);
  }));
  const fol = img('textures/foliage.png').then(b => { onProgress(++done / total); return b; });
  const hair = img('textures/vlasy.webp').then(b => { onProgress(++done / total); return b; });
  await Promise.all(jobs);
  const mk = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, res, res, n);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  G.tCol.value = mk(col, true); G.tNrm.value = mk(nrm, false);
  const f = new THREE.Texture(await fol); f.colorSpace = THREE.SRGBColorSpace; f.flipY = false; f.anisotropy = 8; f.needsUpdate = true;
  G.foliage = f; const ht = G.tHair.value = new THREE.Texture(await hair); ht.flipY = false; ht.anisotropy = 8; ht.generateMipmaps = true; ht.minFilter = THREE.LinearMipmapLinearFilter; ht.needsUpdate = true;
}

export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.7; a*=.5; } return s; }
`;
// mlha s přísvitem slunce + stíny mraků, společné všem
const FOG_PARS = /* glsl */`
uniform vec3 uFogCol,uFogSun,uSun; uniform float uFogDen,uTime,uCloud,uNight,uSnow; varying vec3 vWPos;
vec3 aerial(vec3 c, vec3 wp){ vec3 v=wp-cameraPosition; float d=length(v); v/=d;
  float hf=exp(-max(0.,(wp.y+cameraPosition.y)*.5)/260.);
  float f=1.-exp(-pow(d*uFogDen*(.35+.65*hf),1.25));
  float s=pow(max(dot(v,uSun),0.),5.); return mix(c, mix(uFogCol,uFogSun,s*.75), f); }
`;
const CLOUDSH = /* glsl */`float cloudSh(vec3 w){ vec2 p=(w.xz+uSun.xz*(300./max(uSun.y,.25)))/260.+vec2(uTime*.012,uTime*.006);
  return mix(1., smoothstep(.62,.34,fbm(p)), .34*uCloud*(1.-uNight)); }`;

// listí: nejvýš 5. mipmapa (dál už by se míchaly sousední buňky atlasu) a zesílení alfy, ať koruny v dálce neřídnou
const LEAF = `vec2 mx=dFdx(vMapUv),my=dFdy(vMapUv); float ml=max(0.,.5*log2(max(dot(mx,mx),dot(my,my))*4194304.)); float mk=exp2(min(0.,4.5-ml)); mx*=mk; my*=mk; ml=min(ml,4.5); diffuseColor*=textureGrad(map,vMapUv,mx,my);\n`;
export function patch(mat, { vPars = '', vBegin = '', vNormal = '', fPars = '', fMap = '', fRough = '', fNormal = '', fEmis = '', fLight = '', fEnd = '', uniforms = {}, key, leaf }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWPos;\n' + vPars)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + vNormal)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vBegin)
      .replace('#include <fog_vertex>', `vec4 wp4=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wp4=instanceMatrix*wp4;
#endif
 vWPos=(modelMatrix*wp4).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE + FOG_PARS + CLOUDSH + fPars)
      .replace('#include <map_fragment>', (leaf ? LEAF : '#include <map_fragment>\n') + fMap)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + fRough)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + fNormal)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + fEmis)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nfloat cs_=cloudSh(vWPos); reflectedLight.directDiffuse*=cs_; reflectedLight.directSpecular*=cs_;\n' + fLight)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=aerial(gl_FragColor.rgb,vWPos);\n' + fEnd);
  };
  mat.customProgramCacheKey = () => key;
  mat.fog = false;
  return mat;
}
export const depthMat = (vPars, vBegin, key, extra) => {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...extra });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, G); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;\n' + vPars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vBegin); };
  m.customProgramCacheKey = () => key; return m;
};

const TBN = /* glsl */`mat3 tbnOf(vec3 e,vec3 N,vec2 uv){ vec3 q0=dFdx(e),q1=dFdy(e); vec2 s0=dFdx(uv),s1=dFdy(uv);
 vec3 a=cross(q1,N),b=cross(N,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)); float k=d==0.?0.:inversesqrt(d); return mat3(T*k,B*k,N); }`;

/** Materiál staveb, rekvizit i lidí. limbs=true přidá animaci končetin. */
export function kitMaterial({ ghost = false, limbs = '', key = 'kit' } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: ghost, side: THREE.FrontSide });
  const u = ghost ? { uGhost: { value: new THREE.Color(.3, 1, .4) } } : {};
  m.userData.u = u;
  return patch(m, {
    key: key + (ghost ? 'g' : ''), uniforms: u,
    vPars: `${limbs ? '\n#define tuv uv\n' : 'attribute vec2 tuv; '}attribute vec3 tint; attribute vec4 mat; ${limbs ? '' : 'varying vec3 vP; '}varying vec2 vT; varying vec3 vC; flat varying vec4 vM; varying float vLY; flat varying float vSeed;\n` + (limbs?.pars || ''),
    vNormal: limbs?.normal || `float zn_=mat.x>${LAYER.znak}.-.5&&mat.w>.5?mat.w/250.:0.,zf_=0.; /* vlajka: vzdálenost od žerdi, čím dál, tím víc vlaje */
if(zn_>0.){ float s0=0.;
#ifdef USE_INSTANCING
 s0=fract(sin(dot(floor(instanceMatrix[3].xz*4.),vec2(12.9898,78.233)))*43758.5453);
#endif
 zf_=zn_*7.5-uTime*3.6+s0*40.; float kz=(cos(zf_)*7.5*.11*zn_+sin(zf_)*.11)/2.3; objectNormal=normalize(objectNormal+vec3(-kz*sign(objectNormal.z)*1.6,0.,0.)); }`,
    vBegin: `${limbs ? '' : 'vP=position; '}vT=tuv; vC=tint*2.; vM=mat; vLY=position.y; vSeed=0.;
#ifdef USE_INSTANCING
 vSeed=fract(sin(dot(floor(instanceMatrix[3].xz*4.),vec2(12.9898,78.233)))*43758.5453);
#endif
` + (limbs?.begin || `if(zn_>0.){ transformed.z+=sin(zf_)*.11*zn_+sin(zf_*.43+1.)*.10*zn_*zn_; transformed.y+=sin(zf_*.7+position.y*1.5)*.035*zn_; }
if(mat.z>2.5){ float g3=smoothstep(-.25,.45,sin(uTime*.45+mat.y*.7+vSeed*40.)); transformed.y-=mat.w/250.*g3*(.96+.04*sin(uTime*5.+mat.y)); }`),
    fPars: `${limbs ? '' : 'varying vec3 vP; '}uniform highp sampler2DArray tCol,tNrm; uniform sampler2D tErb; uniform float uLit; varying vec2 vT; varying vec3 vC; flat varying vec4 vM; varying float vLY; flat varying float vSeed;` + (ghost ? 'uniform vec3 uGhost;' : '') + (limbs?.fpars || '') + TBN + PM + 'float voda_=0.;\n',
    fMap: `int LA=int(vM.x+.5); vec3 tc=vec3(vT,vM.x); vec3 al=texture(tCol,tc).rgb*vC;
 if(LA==${LAYER.znak}){ /* látka s obrazem znaku */ float vl=.5+.5*sin(vT.x*2600.)*sin(vT.y*2600.),fz=smoothstep(.0012,.0003,length(fwidth(vT))); al=texture(tErb,vT).rgb*vC*mix(.95,.86+.18*vl,fz); pmR=.86; pmH=0.; }
 else if(LA>=${NT}) al=pm(LA-${NT},vP,vT,${limbs?.barva || 'vC'},inverseTransformDirection(normalize(vNormal),viewMatrix)); else {
 ${limbs ? `if(LA==${LAYER.iron}){ vec3 st=vC*vec3(.115,.122,.13); al=mix(al,st*(.8+.4*dot(al,vec3(1.))/max(.001,dot(vC*vec3(.36),vec3(1.)))),.86); }
 ${limbs.face}` : `vec2 mq=vWPos.xz+vWPos.y*.7; float mac=fbm(mq*.55);
 if(LA==${LAYER.plaster}){ /* hladká omítka, místy opadaná až na hrubé jádro */ bool sv=vM.y>.5; vec3 pp=sv?vec3(vWPos.x,vP.y,vWPos.z):vP+vSeed*37.; pmK=smoothstep(.60,.68,vn3(pp*.75)*.62+vn3(pp*2.7)*.28+vn3(pp*9.)*.10); vec3 om=pm(13,sv?pp:vP+vec3(vSeed*37.,0.,0.),vT,vC,vec3(0.,0.,1.))*.98; al=mix(om,al*.86,pmK); vec3 pc=sv?vec3(1.05,1.01,.94):vSeed<.3?vec3(1.06,1.03,.98):vSeed<.55?vec3(1.04,.94,.78):vSeed<.75?vec3(1.05,.88,.76):vec3(.93,.95,.9); al*=pc; }
 if(LA==${LAYER.straw}){ float sl=dot(al,vec3(.35,.5,.15)); al=mix(vec3(sl)*vec3(1.10,.98,.76),al,.5); }
 voda_=LA==${LAYER.glass}&&vM.z<.5?smoothstep(.93,.97,inverseTransformDirection(normalize(vNormal),viewMatrix).y):0.; /* vodorovné sklo = hladina v korytě, studni, kašně a jezírku */
 if(voda_>0.) al=mix(al,vC*vec3(.075,.125,.135),voda_);
 al*=.82+.36*mac;
 al*=mix(1.,.97+.1*(vSeed-.5),step(${LAYER.thatch}.-.5,vM.x)*step(vM.x,${LAYER.shingles}.+.5)*2.);
 float gr=smoothstep(1.1,0.,vLY+(mac-.5)*1.3)*step(vM.z,.5); al=mix(al,al*vec3(.60,.55,.46)+vec3(.012,.012,.004),gr*.75);
 if(uSnow>.01){ float roofL=step(${LAYER.thatch}.-.5,vM.x)*step(vM.x,${LAYER.shingles}.+.5); bool wallL=LA==${LAYER.ashlar}||LA==${LAYER.rubble}||LA==${LAYER.wicker}||LA==${LAYER.straw}||LA==${LAYER.rock}; if(roofL>.5||wallL){ vec3 wn=inverseTransformDirection(normalize(vNormal),viewMatrix); float sn=smoothstep(.12,.55,wn.y+(mac-.5)*.5)*smoothstep(0.,.75,uSnow+(mac-.5)*.5); al=mix(al,vec3(.56,.61,.69)*(.86+.28*mac),sn*(roofL>.5?.93:.8)); } }`} }
 diffuseColor.rgb=al;`,
    fRough: `vec4 nr_=texture(tNrm,tc); roughnessFactor=mix(nr_.b,.10,voda_); if(LA==${LAYER.iron}) metalnessFactor_=.75; if(LA>=${NT}){ roughnessFactor=pmR; metalnessFactor_=pmM; } else {${limbs ? ` if(vK.x>7.5) roughnessFactor=.50; else if(vK.x>6.5&&LA==${LAYER.iron}){ roughnessFactor=.27+.12*vn(vP.xy*18.+vP.zz*11.); metalnessFactor_=.88; } else if(vK.x>5.5){ roughnessFactor=.46; metalnessFactor_=LA==${LAYER.iron}?.55:.2; } else if(vK.x>4.5) roughnessFactor=.12; else if(vK.x>3.5) roughnessFactor=.52; else if(vK.x>2.5) roughnessFactor=.58;` : ''} }`,
    fNormal: `if(LA>=${NT}) normal=bmp(-vViewPosition,normal,pmH); else { vec3 mn=vec3(nr_.xy*2.-1.,0.); mn.y=-mn.y;${limbs ? '' : ` if(LA==${LAYER.plaster}) mn.xy*=mix(.10,1.,pmK); mn.xy*=1.-voda_;`}${limbs ? ' if(vK.x>2.5) mn.xy*=vK.x>7.5?0.:vK.x>6.5?.06:vK.x>4.5?0.:vK.x>3.5?.5:.3;' : ''} mn.z=sqrt(max(0.,1.-dot(mn.xy,mn.xy))); normal=normalize(tbnOf(-vViewPosition,normal,vT)*mn);${limbs ? '' : ` if(voda_>.5){ vec2 w_=vWPos.xz; float t_=uTime; normal=bmp(-vViewPosition,normal,(sin(w_.x*9.+w_.y*4.+t_*1.7)+sin(w_.y*11.-w_.x*5.+t_*2.1)+sin((w_.x+w_.y)*17.-t_*2.9)*.5)*.0011*smoothstep(.09,.02,fwidth(w_.x)+fwidth(w_.y))); }`}${limbs ? `
 if(LA==${LAYER.cloth}&&vK.x<2.5){ /* drobné pomačkání látky */ float hb=(vn(vec2(vP.x*34.+vP.z*27.,vP.y*13.+vP.x*9.))*.6+vn(vec2(vP.x*61.-vP.z*48.,vP.y*47.))*.28)*.0062; normal=bmp(-vViewPosition,normal,hb*smoothstep(.02,.004,fwidth(vP.x)+fwidth(vP.y))); }` : ''} }`,
    fEmis: `if(vM.y>.5){ float gl=vM.y/255.;
  if(vM.z>.5&&vM.z<1.5){ float fl=.75+.25*sin(uTime*11.+vWPos.x*7.)*sin(uTime*7.3+vWPos.z*9.); totalEmissiveRadiance+=al*gl*fl*9.; }
  else if(vM.z>1.5&&vM.z<2.5){ float r=h21(vec2(floor(vM.w),floor(vSeed*997.))); float on=step(r,uLit)*uNight; float fl=.9+.1*sin(uTime*5.+r*40.);
    totalEmissiveRadiance+=vec3(1.,.50,.17)*gl*on*fl*2.1*(.35+al*5.); } }`,
    fLight: limbs ? 'if(vK.x>2.5&&vK.x<3.5) reflectedLight.indirectDiffuse+=reflectedLight.directDiffuse*vec3(.10,.02,.0)+diffuseColor.rgb*vec3(.035,.012,.006);' : '',
    fEnd: ghost ? `gl_FragColor=vec4(mix(gl_FragColor.rgb,uGhost,.42),.82);` : '',
  });
}
// roughness 'metalnessFactor' vzniká až po roughnessmap_fragment, proto malý trik:
const _p = THREE.ShaderChunk.metalnessmap_fragment;
THREE.ShaderChunk.roughnessmap_fragment = 'float metalnessFactor_=-1.;\n' + THREE.ShaderChunk.roughnessmap_fragment;
THREE.ShaderChunk.metalnessmap_fragment = _p + '\nif(metalnessFactor_>=0.) metalnessFactor=metalnessFactor_;\n';
