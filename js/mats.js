// Materiály: všechny textury sedí v jednom poli (sampler2DArray), takže celá
// budova i s vybavením je jediné vykreslení.
import * as THREE from 'three';

// jméno → velikost dlaždice v metrech
const LAYERS = { plaster: 2.6, timber: 1.3, planks: 1.4, rubble: 2.6, ashlar: 3.2, brick: 1.9, thatch: 3, tiles: 1.6, shingles: 1.5,
  cobble: 2.6, dirt: 3, grass: 2.4, litter: 2.2, rock: 6, gravel: 2, soil: 3, straw: 1.6, cloth: .5, iron: .8, plain: 1, bark: 1.4, rings: 1, wicker: 1.5, glass: .75 };
export const NAMES = Object.keys(LAYERS);
export const LAYER = Object.fromEntries(NAMES.map((n, i) => [n, i]));
export const SIZE = NAMES.map(n => LAYERS[n]);

// uniformy sdílené všemi shadery
export const G = {
  uTime: { value: 0 }, uNight: { value: 0 }, uLit: { value: .6 }, uWind: { value: 1 },
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uFogCol: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() }, uFogDen: { value: 1 / 1900 },
  uCloud: { value: .5 }, uSnow: { value: 0 }, uFert: { value: 0 }, tFert: { value: null }, uNF: { value: 0 }, tCol: { value: null }, tNrm: { value: null },
  tSplat: { value: null }, tHeight: { value: null }, uCam: { value: new THREE.Vector3() },
};

export async function loadTextures(res, onProgress) {
  const n = NAMES.length, col = new Uint8Array(res * res * 4 * n), nrm = new Uint8Array(res * res * 4 * n);
  let done = 0; const total = n * 2 + 1;
  const img = async url => { const r = await fetch(url); if (!r.ok) throw new Error('Chybí textura ' + url); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  const cv = document.createElement('canvas'); cv.width = cv.height = res;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const jobs = NAMES.flatMap((name, i) => [['c', col], ['n', nrm]].map(async ([s, dst]) => {
    const b = await img(`textures/${name}_${s}.jpg`);
    cx.drawImage(b, 0, 0, res, res); dst.set(cx.getImageData(0, 0, res, res).data, i * res * res * 4); b.close(); onProgress(++done / total);
  }));
  const fol = img('textures/foliage.png').then(b => { onProgress(++done / total); return b; });
  await Promise.all(jobs);
  const mk = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, res, res, n);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  G.tCol.value = mk(col, true); G.tNrm.value = mk(nrm, false);
  const f = new THREE.Texture(await fol); f.colorSpace = THREE.SRGBColorSpace; f.flipY = false; f.anisotropy = 8; f.needsUpdate = true;
  G.foliage = f;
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
    vPars: `${limbs ? '\n#define tuv uv\n' : 'attribute vec2 tuv; '}attribute vec3 tint; attribute vec4 mat; varying vec2 vT; varying vec3 vC; flat varying vec4 vM; varying float vLY; flat varying float vSeed;\n` + (limbs?.pars || ''),
    vNormal: limbs?.normal || '',
    vBegin: `vT=tuv; vC=tint*2.; vM=mat; vLY=position.y; vSeed=0.;
#ifdef USE_INSTANCING
 vSeed=fract(sin(dot(floor(instanceMatrix[3].xz*4.),vec2(12.9898,78.233)))*43758.5453);
#endif
` + (limbs?.begin || `if(mat.z>2.5){ float g3=smoothstep(-.25,.45,sin(uTime*.45+mat.y*.7+vSeed*40.)); transformed.y-=mat.w/250.*g3*(.96+.04*sin(uTime*5.+mat.y)); }`),
    fPars: `uniform highp sampler2DArray tCol,tNrm; uniform float uLit; varying vec2 vT; varying vec3 vC; flat varying vec4 vM; varying float vLY; flat varying float vSeed;` + (ghost ? 'uniform vec3 uGhost;' : '') + (limbs?.fpars || '') + TBN,
    fMap: `int LA=int(vM.x+.5); vec3 tc=vec3(vT,vM.x); vec3 al=texture(tCol,tc).rgb*vC;
 ${limbs ? `if(LA==${LAYER.iron}){ vec3 st=vC*vec3(.115,.122,.13); al=mix(al,st*(.8+.4*dot(al,vec3(1.))/max(.001,dot(vC*vec3(.36),vec3(1.)))),.86); }
 ${limbs.face}` : `vec2 mq=vWPos.xz+vWPos.y*.7; float mac=fbm(mq*.55);
 if(LA==${LAYER.plaster}){ vec3 pc=vSeed<.3?vec3(1.06,1.03,.98):vSeed<.55?vec3(1.04,.94,.78):vSeed<.75?vec3(1.05,.88,.76):vec3(.93,.95,.9); al*=pc; }
 al*=.82+.36*mac;
 al*=mix(1.,.97+.1*(vSeed-.5),step(${LAYER.thatch}.-.5,vM.x)*step(vM.x,${LAYER.shingles}.+.5)*2.);
 float gr=smoothstep(1.1,0.,vLY+(mac-.5)*1.3)*step(vM.z,.5); al=mix(al,al*vec3(.60,.55,.46)+vec3(.012,.012,.004),gr*.75);
 if(uSnow>.01){ float roofL=step(${LAYER.thatch}.-.5,vM.x)*step(vM.x,${LAYER.shingles}.+.5); bool wallL=LA==${LAYER.ashlar}||LA==${LAYER.rubble}||LA==${LAYER.wicker}||LA==${LAYER.straw}||LA==${LAYER.rock}; if(roofL>.5||wallL){ vec3 wn=inverseTransformDirection(normalize(vNormal),viewMatrix); float sn=smoothstep(.12,.55,wn.y+(mac-.5)*.5)*smoothstep(0.,.75,uSnow+(mac-.5)*.5); al=mix(al,vec3(.56,.61,.69)*(.86+.28*mac),sn*(roofL>.5?.93:.8)); } }`}
 diffuseColor.rgb=al;`,
    fRough: `vec4 nr_=texture(tNrm,tc); roughnessFactor=nr_.b; if(LA==${LAYER.iron}) metalnessFactor_=.75;${limbs ? ` if(vK.x>6.5&&LA==${LAYER.iron}){ roughnessFactor=.27+.12*vn(vP.xy*18.+vP.zz*11.); metalnessFactor_=.88; } else if(vK.x>5.5){ roughnessFactor=.46; metalnessFactor_=LA==${LAYER.iron}?.55:.2; } else if(vK.x>4.5) roughnessFactor=.12; else if(vK.x>3.5) roughnessFactor=.52; else if(vK.x>2.5) roughnessFactor=.58;` : ''}`,
    fNormal: `{ vec3 mn=vec3(nr_.xy*2.-1.,0.); mn.y=-mn.y;${limbs ? ' if(vK.x>2.5) mn.xy*=vK.x>6.5?.06:vK.x>4.5?0.:vK.x>3.5?.5:.3;' : ''} mn.z=sqrt(max(0.,1.-dot(mn.xy,mn.xy))); normal=normalize(tbnOf(-vViewPosition,normal,vT)*mn); }`,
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
