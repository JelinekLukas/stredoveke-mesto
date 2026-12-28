// Vlastní postprocess: HDR scéna → zastínění koutů (SSAO) → záře → filmová křivka.
import * as THREE from 'three';
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

const clamp01 = v => Math.max(0, Math.min(1, v));

export class Post {
  constructor(r, q) {
    this.r = r; this.q = q; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false;
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.ao = mk(`varying vec2 vUv; uniform highp sampler2D tD; uniform mat4 uP,uIP; uniform vec2 uR; uniform float uRad;
vec3 vp(vec2 u){ float d=texture2D(tD,u).x; vec4 p=uIP*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }
void main(){ vec3 p=vp(vUv); if(-p.z>420.){ gl_FragColor=vec4(1.); return; }
 vec2 e=1./uR; vec3 a=vp(vUv+vec2(e.x,0.))-p,a2=p-vp(vUv-vec2(e.x,0.)),b=vp(vUv+vec2(0.,e.y))-p,b2=p-vp(vUv-vec2(0.,e.y));
 vec3 n=normalize(cross(abs(a.z)<abs(a2.z)?a:a2,abs(b.z)<abs(b2.z)?b:b2));
 float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; float occ=0.;
 float R=uRad*clamp(-p.z/45.,.55,3.); float sr=R*uP[1][1]*.5/-p.z; sr=min(sr,.16);
 for(int i=0;i<14;i++){ float t=(float(i)+.5)/14.; float an=ph+float(i)*2.39996; vec2 o=vec2(cos(an)*uR.y/uR.x,sin(an))*sr*sqrt(t);
  vec3 v=vp(vUv+o)-p; float l=length(v); occ+=max(0.,dot(v/l,n)-.09)*smoothstep(R*1.6,R*.2,l); }
 float k=clamp(1.-occ/14.*2.0,.12,1.); gl_FragColor=vec4(vec3(mix(k,1.,smoothstep(220.,420.,-p.z))),1.); }`,
      { tD: { value: null }, uP: { value: new THREE.Matrix4() }, uIP: { value: new THREE.Matrix4() }, uR: { value: new THREE.Vector2() }, uRad: { value: .9 } });
    this.bright = mk(`varying vec2 vUv; uniform sampler2D tS; uniform vec2 uE; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c+=min(texture2D(tS,vUv+vec2(x,y)*uE).rgb,vec3(20.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.15,2.6,l),1.); }`, { tS: { value: null }, uE: { value: new THREE.Vector2() } });
    this.blur = mk(`varying vec2 vUv; uniform sampler2D tS; uniform vec2 uE; void main(){ vec4 c=texture2D(tS,vUv)*.2270; c+=(texture2D(tS,vUv+uE*1.3846)+texture2D(tS,vUv-uE*1.3846))*.3162; c+=(texture2D(tS,vUv+uE*3.2308)+texture2D(tS,vUv-uE*3.2308))*.0703; gl_FragColor=c; }`, { tS: { value: null }, uE: { value: new THREE.Vector2() } });
    this.comp = mk(`varying vec2 vUv; uniform sampler2D tS,tA,tB0,tB1,tB2; uniform highp sampler2D tD; uniform vec2 uE,uPx,uZ; uniform float uAO,uExp,uNight,uDof,uFoc,uRad;
float lz(vec2 u){ float d=texture2D(tD,u).x*2.-1.; return uZ.y/(d+uZ.x); }
vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
void main(){ vec3 c=min(texture2D(tS,vUv).rgb,vec3(40.)); if(!(c.r+c.g+c.b>=0.)) c=vec3(0.); float a=1.;
 { vec3 s1=texture2D(tS,vUv+vec2(uPx.x,0.)).rgb,s2=texture2D(tS,vUv-vec2(uPx.x,0.)).rgb,s3=texture2D(tS,vUv+vec2(0.,uPx.y)).rgb,s4=texture2D(tS,vUv-vec2(0.,uPx.y)).rgb; vec3 lo=min(c,min(min(s1,s2),min(s3,s4))),hi=max(c,max(max(s1,s2),max(s3,s4))); c=clamp(c+(c-(s1+s2+s3+s4)*.25)*.55,lo,hi); } // jemné doostření bez světlých obrysů
 if(uDof>.01){ float z=lz(vUv),k=smoothstep(uFoc*1.35+1.5,uFoc*5.+14.,z)*uDof; if(k>.02){ vec3 S=c; float w=1.,ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; for(int i=0;i<20;i++){ float t=sqrt((float(i)+.5)/20.),an=ph+float(i)*2.39996; vec2 u=vUv+vec2(cos(an),sin(an))*uPx*t*k*uRad; float q=smoothstep(uFoc*1.2+.8,uFoc*1.35+1.6,lz(u)); S+=min(texture2D(tS,u).rgb,vec3(8.))*q; w+=q; } c=S/w; } } // zblízka lehce rozostřené pozadí if(uAO>.5){ a=0.; for(int x=-1;x<=2;x++) for(int y=-1;y<=2;y++) a+=texture2D(tA,vUv+(vec2(x,y)-.5)*uE).r; a/=16.; }
 c*=vec3(a); c+=texture2D(tB0,vUv).rgb*.10+texture2D(tB1,vUv).rgb*.10+texture2D(tB2,vUv).rgb*.12;
 c=aces(c*uExp); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.07-.27*uNight); c=mix(c,c*c*(3.-2.*c),.24*(1.-uNight)); c*=mix(vec3(.965,.995,1.045),vec3(1.03,1.005,.955),smoothstep(.05,.55,l)); // teplá světla, chladnější stíny

 vec2 q=vUv-.5; c*=1.-dot(q,q)*.42; c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`,
      { tS: { value: null }, tA: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uZ: { value: new THREE.Vector2() }, uDof: { value: 0 }, uFoc: { value: 10 }, uRad: { value: 6 }, uE: { value: new THREE.Vector2() }, uAO: { value: 1 }, uExp: { value: 1.12 }, uNight: { value: 0 } });
  }
  size(w, h) {
    this.free(); const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.q.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); this.aoT = new THREE.WebGLRenderTarget(hw, hh, { depthBuffer: false });
    this.b = [4, 8, 16].map(k => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(w / k), Math.ceil(h / k), half)));
  }
  free() { if (!this.main) return; this.main.depthTexture.dispose(); this.main.dispose(); this.aoT.dispose(); this.b.flat().forEach(t => t.dispose()); }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.quad, this.cam); }
  render(scene, cam, night, low = 0, dist = 99) {
    const r = this.r; r.setRenderTarget(this.main); r.render(scene, cam);
    if (this.q.ao) { const u = this.ao.uniforms; u.tD.value = this.main.depthTexture; u.uP.value.copy(cam.projectionMatrix); u.uIP.value.copy(cam.projectionMatrixInverse); u.uR.value.set(this.aoT.width, this.aoT.height); this.pass(this.ao, this.aoT); }
    let src = this.main.texture, w = this.main.width, h = this.main.height;
    this.b.forEach(([a, b], i) => {
      if (i === 0) { const u = this.bright.uniforms; u.tS.value = src; u.uE.value.set(1 / w, 1 / h); this.pass(this.bright, a); }
      const u = this.blur.uniforms; u.tS.value = i === 0 ? a.texture : src; u.uE.value.set(1 / a.width, 0); this.pass(this.blur, b);
      u.tS.value = b.texture; u.uE.value.set(0, 1 / a.height); this.pass(this.blur, a); src = a.texture;
    });
    const u = this.comp.uniforms; u.tS.value = this.main.texture; u.tA.value = this.aoT.texture; this.b.forEach((p, i) => u['tB' + i].value = p[0].texture);
    u.uE.value.set(1 / this.aoT.width, 1 / this.aoT.height); u.uAO.value = this.q.ao ? 1 : 0; u.uNight.value = night; u.tD.value = this.main.depthTexture; u.uPx.value.set(1 / w, 1 / h); { const n = cam.near, f = cam.far; u.uZ.value.set(-(f + n) / (f - n), -2 * f * n / (f - n)); } u.uDof.value = this.q.ao ? clamp01((15 - dist) / 8) : 0; u.uFoc.value = dist; u.uRad.value = h / 125; u.uExp.value = 1.2 + night * 1.9 + low * .35; this.pass(this.comp, null);
  }
}
