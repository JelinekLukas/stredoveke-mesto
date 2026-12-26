// Padající sníh. Vločky se v shaderu točí dokola kolem místa pohledu.
import * as THREE from 'three';
import { G } from './mats.js';
import { rng } from './util.js';
export class Snow {
  constructor(scene, n = 3200) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), r = rng(4); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); this.k = { value: 0 }; this.c = { value: new THREE.Vector3() }; this.R = { value: 40 };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: G.uTime, uK: this.k, uC: this.c, uR: this.R, uNight: G.uNight }, vertexShader: `uniform float uTime,uK,uR; uniform vec3 uC; varying float vA; void main(){ vec3 s=vec3(2.*uR,1.3*uR,2.*uR); vec3 p=position*s; p.y-=uTime*(1.1+position.x)*1.5; p.x+=sin(uTime*.7+position.z*30.)*.7+uTime*.8; p.z+=cos(uTime*.6+position.x*30.)*.7; p=mod(p-uC+s*.5,s)-s*.5+uC; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(95./-mv.z,1.2,9.)*(.6+.7*position.y); vA=uK*smoothstep(1.,3.,-mv.z)*(1.-smoothstep(uR*.75,uR,length(p.xz-uC.xz))); }`, fragmentShader: `varying float vA; uniform float uNight; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.1,d)*vA*.85; if(a<.01) discard; gl_FragColor=vec4(vec3(mix(.92,.22,uNight)),a); }` })); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; scene.add(this.m);
  }
  update(tgt, dist, k) { this.k.value = k; this.m.visible = k > .02; this.R.value = Math.min(70, Math.max(16, dist * .7)); this.c.value.copy(tgt); this.c.value.y += this.R.value * .35; }
}
/** Déšť: šikmé čárky kolem místa pohledu. S vichřicí letí skoro vodorovně. */
export class Rain {
  constructor(scene, n = 2600) {
    const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 3), r = rng(8); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('off', new THREE.InstancedBufferAttribute(a, 3)); g.instanceCount = n; this.n = n; this.g = g;
    const V3 = () => ({ value: new THREE.Vector3() }); this.u = { uK: { value: 0 }, uR: { value: 40 }, uC: V3(), uO: V3(), uV: V3(), uNight: G.uNight };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec3 off; uniform float uK,uR; uniform vec3 uC,uO,uV; varying float vA; varying float vY; void main(){ vec3 s=vec3(2.*uR,1.3*uR,2.*uR); vec3 p=off*s+uO; p=mod(p-uC+s*.5,s)-s*.5+uC; vec3 d=normalize(uV); vec3 to=cameraPosition-p; float l=length(to); vec3 r=normalize(cross(d,to)); p+=r*position.x*max(.006,l*.0009)+d*position.y*(.55+uR*.012)*(.7+.6*off.x); vY=position.y; vA=uK*smoothstep(1.5,4.,l)*(1.-smoothstep(uR*.7,uR,length(p.xz-uC.xz)))*.42; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `varying float vA,vY; uniform float uNight; void main(){ float a=vA*sin(vY*3.1416); if(a<.01) discard; gl_FragColor=vec4(mix(vec3(.62,.68,.74),vec3(.16,.19,.25),uNight),a); }` })); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; scene.add(this.m);
  }
  update(dt, tgt, dist, k, storm) { this.m.visible = k > .02; if (!this.m.visible) return; const u = this.u; u.uK.value = Math.min(1, k * 1.3); u.uR.value = Math.min(80, Math.max(15, dist * .75)); u.uC.value.copy(tgt); u.uC.value.y += u.uR.value * .35; u.uV.value.set(1.6 + storm * 15, -21, .8 + storm * 6); u.uO.value.addScaledVector(u.uV.value, dt); this.g.instanceCount = Math.round(this.n * (.45 + .55 * Math.min(1, k))); }
}
/** Požár střechy: měkké plameny otočené ke kameře. Tvar dělá šum v shaderu. */
export class Flames {
  constructor(scene, n = 160) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('off', this.a); g.instanceCount = 0; this.n = n; this.g = g;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: G.uTime },
      vertexShader: `attribute vec4 off; varying vec2 vU; varying float vS; void main(){ vU=position.xy; vS=fract(off.x*.37+off.z*.71)*50.; vec4 c=modelMatrix*vec4(off.xyz,1.); vec3 to=normalize(cameraPosition-c.xyz); vec3 r=normalize(vec3(to.z,0.,-to.x)); c.xyz+=to*1.1+r*position.x*off.w*1.05+vec3(0.,position.y*off.w*1.5,0.); gl_Position=projectionMatrix*viewMatrix*c; }`,
      fragmentShader: `uniform float uTime; varying vec2 vU; varying float vS; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ float y=vU.y,t=uTime*1.7+vS; vec2 q=vec2(vU.x*4.,y*3.2-t*1.5); float a=n(q+vS)*.6+n(q*2.3+vS)*.4; float x=abs(vU.x+(a-.5)*.35*y)*2.; float w=(1.-y)*(.55+.45*sin(min(y*5.,1.57))); float f=smoothstep(0.,.5,w-x+(a-.45)*.75)*smoothstep(0.,.12,y)*smoothstep(1.,.65,y); if(f<.01) discard; vec3 c=mix(vec3(1.,.13,.015),vec3(1.,.55,.12),smoothstep(.25,.95,f*(1.15-y*.6))); gl_FragColor=vec4(c*f*.42,f); }` })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  /** L = [{x,y,z,s}] ve světě */
  set(L) { const k = Math.min(L.length, this.n); for (let i = 0; i < k; i++) this.a.setXYZW(i, L[i].x, L[i].y, L[i].z, L[i].s); this.a.needsUpdate = true; this.g.instanceCount = k; this.m.visible = k > 0; }
}
