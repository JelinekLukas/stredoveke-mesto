// Obloha, slunce, měsíc, mraky a osvětlení podle denní doby.
import * as THREE from 'three';
import { G, NOISE } from './mats.js';
import { lerp, sstep, clamp } from './util.js';

const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
// hodina, zenit, obzor, slunce (barva), síla slunce, síla okolního světla
const K = [
  [0, C('#0a1330', .30), C('#1b2742', .32), C('#8fa8e0'), 1.15, 1.75],
  [4.8, C('#0d1836', .34), C('#27324c', .4), C('#8fa8e0'), 1.0, 1.75],
  [5.9, C('#46608f', .9), C('#dcb8a0', .95), C('#ffc090'), 1.2, 1.6],
  [7.2, C('#4a72ab', .9), C('#e6d2b8', 1.05), C('#ffd8ac'), 4.2, 1.5],
  [9.5, C('#3a6bb0', 1.0), C('#c6d6e4', 1.1), C('#fff0dc'), 4.6, 1.25],
  [14, C('#3568b0', 1.0), C('#c2d4e4', 1.12), C('#fff3e2'), 4.8, 1.3],
  [17.3, C('#4a74b0', 1.1), C('#e0d6c8', 1.15), C('#ffecd0'), 4.8, 1.45],
  [19, C('#5a76ad', 1.15), C('#ecccb2', 1.15), C('#ffd2a0'), 5.2, 1.9],
  [20.1, C('#3c4f80', .85), C('#c99a8c', .8), C('#ffb488'), 1.6, 2.0],
  [21.3, C('#0d1734', .32), C('#202b48', .36), C('#8fa8e0'), 1.0, 1.75],
  [24, C('#0a1330', .30), C('#1b2742', .32), C('#8fa8e0'), 1.15, 1.75],
];

const _g = new THREE.Color();
export class Sky {
  constructor(renderer, scene, shadowSize) {
    this.scene = scene;
    this.u = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uStars: { value: 0 }, uTime: G.uTime, uCloud: G.uCloud, uDisc: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.u,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: NOISE + `varying vec3 vD; uniform vec3 uZen,uHor,uSunC,uSunDir; uniform float uTime,uStars,uCloud,uDisc;
float f5(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.7; a*=.5; } return s; }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float mu=max(dot(d,uSunDir),0.);
 vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.75,y),.55));
 c+=uSunC*(pow(mu,6.)*.13*(1.-y)+pow(mu,60.)*.22+pow(mu,900.)*1.2)*step(-.12,uSunDir.y);
 if(uStars>.01&&d.y>0.){ vec2 g=vec2(atan(d.z,d.x)*90.,asin(d.y)*90.); float h=h21(floor(g)); float s=smoothstep(.35,.0,length(fract(g)-.5))*step(.985,h); c+=s*uStars*vec3(.9,.95,1.)*(h-.98)*50.; }
 if(d.y>.015){ vec2 p=d.xz/(d.y+.10)*.95+vec2(uTime*.0035,uTime*.0018);
  float n=f5(p*1.1); float cov=smoothstep(.60-.18*uCloud,.86-.12*uCloud,n+.06);
  float n2=f5(p*1.1+uSunDir.xz*.16); float li=clamp(.62+(n-n2)*2.6,.12,1.25);
  vec3 cc=mix(uHor*.62+uZen*.32,uSunC*.34+uHor*.78,li); cc+=uSunC*pow(mu,8.)*.35*(1.-cov*.6);
  c=mix(c,cc,cov*smoothstep(.015,.16,d.y)*.92); }
 float disc=smoothstep(.99955,.9998,dot(d,uSunDir)); c+=uSunC*disc*mix(2.,14.,1.-uStars)*uDisc;
 gl_FragColor=vec4(c,1.); }` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
    scene.add(this.mesh);
    this.envScene = new THREE.Scene(); const m2 = new THREE.Mesh(this.mesh.geometry, mat); m2.frustumCulled = false; m2.scale.setScalar(50); this.envScene.add(m2);
    // spodní polokoule = odraz světla od trávy
    this.ground = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 8, 0, 7, Math.PI * .5, Math.PI * .5), new THREE.MeshBasicMaterial({ side: THREE.BackSide })); this.envScene.add(this.ground);
    this.pm = new THREE.PMREMGenerator(renderer); this.lastEnv = -99;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(shadowSize, shadowSize); s.bias = -.0004; s.normalBias = .06; s.radius = 2.2;
    s.camera.near = 1; s.camera.far = 900; scene.add(this.sun, this.sun.target);
    this.hour = 9;
  }
  set(hour) {
    this.hour = hour; const i = Math.max(0, K.findIndex(k => k[0] > hour) - 1), a = K[i], b = K[i + 1], t = (hour - a[0]) / (b[0] - a[0]), u = this.u;
    u.uZen.value.lerpColors(a[1], b[1], t); u.uHor.value.lerpColors(a[2], b[2], t); u.uSunC.value.lerpColors(a[3], b[3], t);
    const gl = this.gloom || 0; if (gl) { const h = u.uHor.value, L = (h.r * .3 + h.g * .5 + h.b * .2) * (1 - gl * .42); u.uZen.value.lerp(_g.setRGB(.72 * L, .8 * L, .92 * L), gl * .92); h.lerp(_g.setRGB(.9 * L, .96 * L, L), gl * .92); u.uSunC.value.multiplyScalar(1 - gl * .82); } G.uCloud.value = .5 + gl * 1.5;
    const day = hour > 5.3 && hour < 20.6, p = day ? (hour - 5.3) / 15.3 : ((hour + 24 - 20.6) % 24) / 8.7;
    const el = Math.sin(p * Math.PI) * (day ? .98 : .8) + .035, az = lerp(-1.75, 1.75, p) + .55;
    const D = u.uSunDir.value.set(Math.sin(az) * -Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    const edge = day ? sstep(0, .03, p) * sstep(1, .97, p) : sstep(0, .08, p) * sstep(1, .92, p);
    this.sun.color.copy(u.uSunC.value).multiplyScalar(1 / (1 - gl * .82)); this.sun.intensity = lerp(a[4], b[4], t) * edge * (1 - gl * .72);
    this.ambient = lerp(a[5], b[5], t);
    const n = 1 - sstep(5.2, 6.6, hour) * sstep(20.6, 19, hour); G.uNight.value = n; u.uStars.value = sstep(.75, 1, n);
    G.uLit.value = hour > 18 ? lerp(.85, .15, sstep(20.5, 24, hour)) : hour < 4.5 ? .07 : .5;
    G.uSun.value.copy(D); G.uFogCol.value.copy(u.uHor.value).lerp(u.uZen.value, .22).multiplyScalar(.92);
    G.uFogSun.value.copy(u.uSunC.value).multiplyScalar(.42 * (1 - n * .8)).add(G.uFogCol.value);
    this.ground.material.color.copy(u.uHor.value).multiply(new THREE.Color('#6b7142')).multiplyScalar(.75);
  }
  /** Prostředí pro odrazy; přepočítává se jen při znatelné změně času. */
  updateEnv() {
    let dh = Math.abs(this.hour - this.lastEnv); if (dh < .2) return;
    this.lastEnv = this.hour; this.u.uDisc.value = 0; const t = this.pm.fromScene(this.envScene, 0, .1, 100); this.u.uDisc.value = 1;
    this.scene.environment = t.texture; this.old?.dispose(); this.old = t; this.scene.environmentIntensity = this.ambient;
  }
  /** Stínová mapa se drží kolem místa, kam se hráč dívá. */
  follow(target, dist) {
    const r = clamp(dist * 1.05, 26, 330), s = this.sun.shadow, c = s.camera;
    if (Math.abs(c.right - r) > r * .04) { c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); s.normalBias = r * .0011 + .01; }
    const texel = 2 * c.right / s.mapSize.x, D = G.uSun.value;
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), D).normalize(), up = new THREE.Vector3().crossVectors(D, right);
    const a = Math.round(target.dot(right) / texel) * texel, b = Math.round(target.dot(up) / texel) * texel, d = target.dot(D);
    const q = new THREE.Vector3().addScaledVector(right, a).addScaledVector(up, b).addScaledVector(D, d);
    this.sun.target.position.copy(q); this.sun.position.copy(q).addScaledVector(D, 450); this.sun.target.updateMatrixWorld();
  }
}
