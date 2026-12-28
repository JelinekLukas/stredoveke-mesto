// Vegetace: stromy (dvě úrovně detailu), tráva kolem kamery, obilí.
import * as THREE from 'three';
import { send } from './cull.js';
import { G, patch, depthMat, LAYER } from './mats.js';
import { rng, TAU, lerp, clamp, sstep, fbm2 } from './util.js';
import { HALF, CELL, NI, baseHeight, nyni } from './world.js';
import { PUV } from './kraje.js';

const cell = (c, u, v) => [((c % 4) + .01 + u * .98) / 4, (Math.floor(c / 4) + .01 + v * .98) / 4], V = (x, y, z) => new THREE.Vector3(x, y, z);
class Leafy {
  constructor() { this.p = []; this.n = []; this.u = []; this.w = []; this.i = []; }
  v(p, n, uv, w) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(...uv); this.w.push(w[0], w[1], w[2]); return this.p.length / 3 - 1; }
  /** karta s listím: střed c, osy a,b (poloviční), normála od středu koruny */
  card(c, a, b, k, core, ao, sway, solid = 0) { const q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([s, t]) => { const p = c.clone().addScaledVector(a, s).addScaledVector(b, t), n = p.clone().sub(core).normalize(); return this.v(p, n, cell(k, (s + 1) / 2, (1 - t) / 2), [sway, ao, solid]); }); this.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  tube(pts, k, seg = 6) { let v = 0; const rows = pts.map(([p, r], i) => { const d = (pts[Math.min(i + 1, pts.length - 1)][0].clone().sub(pts[Math.max(i - 1, 0)][0])).normalize(), x = Math.abs(d.y) > .9 ? V(1, 0, 0).cross(d).normalize() : V(0, 1, 0).cross(d).normalize(), z = d.clone().cross(x); if (i) v = v ? 0 : 1; const o = []; for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)); o.push(this.v(p.clone().addScaledVector(n, r), n, cell(k, j / seg, v), [clamp(p.y / 26) * .5, .8, 1])); } return o; }); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j]; this.i.push(a, c, b, a, d, c, a, b, c, a, c, d); } }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('lw', new THREE.Float32BufferAttribute(this.w, 3)); g.setIndex(this.i); return g; }
}
function broadleaf(seed, hi, o) {
  const r = rng(seed), L = new Leafy(), H = o.h, tr = o.tr, pts = []; let x = 0, z = 0; const n = hi ? 7 : 3; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([V(x, t * H * .82 - .4, z), tr * (1 - t * .8) * (i === 0 ? 1.5 : 1)]); x += r.range(-.16, .16) * o.bend; z += r.range(-.16, .16) * o.bend; } L.tube(pts, o.bark, hi ? 8 : 5);
  const core = V(0, H * o.cy, 0), tips = [], nb = hi ? o.nb : 0; for (let i = 0; i < nb; i++) { const a = i * 2.4 + r() * .5, t = lerp(.34, .92, i / nb), y = H * .82 * t, R = o.R * Math.sqrt(1 - Math.pow((t - .45) / .62, 2)) * r.range(.6, .85), s = V(0, y - .4, 0), e = V(Math.cos(a) * R, y + R * o.up, Math.sin(a) * R), m = s.clone().lerp(e, .5).add(V(0, -.1 * R, 0)); L.tube([[s, tr * .42 * (1 - t * .5)], [m, tr * .24], [e, tr * .07]], o.bark, 5); tips.push(e); }
  const N = hi ? o.nc : o.lc; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, a = i * 2.39996 + seed, q = Math.sqrt(1 - y * y), k = Math.cbrt(r.range(.25, 1)), low = y < 0 ? .72 : 1, c = V(core.x + Math.cos(a) * q * o.R * k * r.range(.85, 1.1), core.y + y * o.Ry * k * low, core.z + Math.sin(a) * q * o.R * k * r.range(.85, 1.1)); const s = (hi ? o.cs : o.cs * 1.75) * r.range(.8, 1.2), nx = V(r.range(-1, 1), r.range(-.5, .9), r.range(-1, 1)).add(c.clone().sub(core).normalize().multiplyScalar(1.1)).normalize(), u = V(0, 1, 0).cross(nx).normalize(), v = nx.clone().cross(u), th = r() * TAU, A = u.clone().multiplyScalar(Math.cos(th)).addScaledVector(v, Math.sin(th)), B = nx.clone().cross(A); L.card(c, A.multiplyScalar(s), B.multiplyScalar(s), o.leaf, core.clone().add(V(0, -o.Ry * .35, 0)), lerp(.36, 1, clamp(k * .75 + (y + 1) * .16)), .4 + k * .6); }
  return L.build();
}
function spruce(seed, hi) {
  const r = rng(seed), L = new Leafy(), H = 17; L.tube([[V(0, -.4, 0), .34], [V(0, H * .5, 0), .2], [V(0, H * .97, 0), .03]], 12, hi ? 7 : 4); const C0 = V(0, H * .3, 0), nv = hi ? 4 : 3; for (let k = 0; k < nv; k++) { const a = k / nv * Math.PI + seed, X = V(Math.cos(a) * (hi ? 3.3 : 4.1), 0, Math.sin(a) * (hi ? 3.3 : 4.1)); L.card(V(0, H * .53, 0), X, V(0, H * .47, 0), 14, C0, hi ? .62 : .95, .3); } const tiers = hi ? 24 : 0;
  for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y = lerp(1.7, H * .975, Math.pow(t, .92)), R = lerp(3.9, .45, Math.pow(t, .85)) * r.range(.88, 1.1), n = hi ? Math.round(lerp(8, 4, t)) : 4, a0 = r() * TAU; for (let j = 0; j < n; j++) { const a = a0 + j / n * TAU + r.range(-.2, .2), dr = lerp(-.42, .25, t) + r.range(-.08, .08), dir = V(Math.cos(a), dr, Math.sin(a)).normalize(), sd = V(-Math.sin(a), r.range(-.15, .15), Math.cos(a)), l = R / 2, w = R * (hi ? .42 : .72); const c = V(0, y, 0).addScaledVector(dir, l), core = V(0, y - R * .8, 0), q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([s, k]) => { const p = c.clone().addScaledVector(dir, s * l).addScaledVector(sd, k * w); if (s > 0) p.y -= .10 * R; const nn = p.clone().sub(core).normalize(); return L.v(p, nn, cell(2, (s + 1) / 2, (1 - k) / 2), [.35 + .5 * (s > 0), s > 0 ? 1 : .42, 0]); }); L.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); const dn = sd.clone().multiplyScalar(.35).add(V(0, -1, 0)), hq = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([s, k]) => { const p = c.clone().addScaledVector(dir, s * l).addScaledVector(dn, k * w * .5), nn = p.clone().sub(core).normalize(); return L.v(p, nn, cell(2, (s + 1) / 2, .5 + k * .48), [.35 + .5 * (s > 0), s > 0 ? .92 : .4, 0]); }); L.i.push(hq[0], hq[1], hq[2], hq[0], hq[2], hq[3]); } }
  return L.build();
}
function bush(seed, hi) { const L = new Leafy(), r = rng(seed), core = V(0, .1, 0), n = hi ? 26 : 8; for (let i = 0; i < n; i++) { const a = i * 2.4, k = r.range(.4, 1), y = r.range(.3, 1.25), c = V(Math.cos(a) * k, y * (1.25 - k * .35), Math.sin(a) * k), nx = V(Math.cos(a) + r.range(-.6, .6), r.range(-.2, .8), Math.sin(a) + r.range(-.6, .6)).normalize(), u = V(0, 1, 0).cross(nx).normalize(), v = nx.clone().cross(u), s = (hi ? .62 : 1) * r.range(.8, 1.2); L.card(c, u.multiplyScalar(s), v.multiplyScalar(s), 3, core, lerp(.45, 1, y / 1.25), .7); } return L.build(); }
const OAK = { h: 11, tr: .42, bend: 2, cy: .64, R: 4.6, Ry: 3.9, nb: 9, nc: 84, lc: 24, cs: 1.55, up: .25, leaf: 0, bark: 7 }, BIR = { h: 13, tr: .2, bend: 1.4, cy: .62, R: 2.7, Ry: 4.9, nb: 9, nc: 70, lc: 20, cs: 1.2, up: .75, leaf: 1, bark: 8 };
export const SPECIES = ['Dub', 'Bříza', 'Smrk', 'Keř', 'Podzimní dub'];

const WINDV = `uniform float uWind; attribute vec3 lw; varying vec3 vLw; varying vec3 vVar;`, WINDB = `vLw=lw; vVar=vec3(.5);
#ifdef USE_INSTANCING
 vec3 ip=instanceMatrix[3].xyz; vVar=vec3(fract(ip.x*3.17),fract(ip.z*5.31),0.);
#else
 vec3 ip=vec3(0.);
#endif
 float wp=uTime*1.1+ip.x*.12+ip.z*.09; float g_=sin(wp)*.6+sin(wp*2.3+1.)*.4; float hh=max(position.y,0.);
 transformed.xz+=vec2(.9,.4)*(g_*uWind+(uWind-1.)*.9)*lw.x*hh*.010; transformed+=(.6+.4*uWind)*vec3(sin(uTime*3.1+position.y*2.+ip.x),sin(uTime*3.7+position.x*3.),cos(uTime*2.9+position.z*2.))*.035*lw.x*(1.-lw.z);`;
export function foliageMaterial(cut = .42) {
  const m = new THREE.MeshStandardMaterial({ map: G.foliage, alphaTest: cut, alphaToCoverage: true, roughness: .85, side: THREE.DoubleSide }); m.envMapIntensity = .8;
  return patch(m, { key: 'leaf' + cut, leaf: 1, vPars: WINDV, vBegin: WINDB, fPars: 'varying vec3 vLw,vVar; uniform float uNF;',
    fMap: `diffuseColor.a*=1.+ml*.26; diffuseColor.rgb*=(.24+.76*vLw.y)*mix(vec3(.80,.90,.78),vec3(1.22,1.10,.82),vVar.x)*(.9+.2*vVar.y); if(vLw.z>.5) diffuseColor.a=1.; else if(uSnow>.01) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.49,.57),uSnow*smoothstep(.55,1.15,vLw.y+(vn(vWPos.xz*1.7+vWPos.y)-.5)*.7)*.85); { float cd=length(vWPos-cameraPosition); diffuseColor.a*=smoothstep(uNF*.55,uNF,cd); if(cd<uNF&&h21(floor(gl_FragCoord.xy))>smoothstep(uNF*.55,uNF,cd)) discard; }`,
    fNormal: `normal=normalize(vNormal);`,
    fLight: `if(vLw.z<.5){
#if NUM_DIR_LIGHTS > 0
 float tr=pow(max(dot(normalize(vWPos-cameraPosition),uSun),0.),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.25,1.2,.5)*directionalLights[0].color*(tr*.35+.05)*vLw.y*cs_;
#endif
 } reflectedLight.directSpecular*=.25; reflectedLight.indirectSpecular*=.2; reflectedLight.indirectDiffuse*=mix(1.25,1.6,vLw.y)*mix(1.,.62,uSnow);` });
}
export const foliageDepth = () => depthMat(WINDV, WINDB, 'leafd', { map: G.foliage, alphaTest: .42, side: THREE.DoubleSide });

export class Forest {
  constructor(scene, world, q) {
    this.world = world; this.trees = []; this.q = q; const mat = foliageMaterial(), dm = foliageDepth(); this.kinds = [];
    const mk = [s => broadleaf(3, s, OAK), s => broadleaf(8, s, BIR), s => spruce(5, s), s => bush(4, s), s => broadleaf(12, s, { ...OAK, leaf: 11, R: 4.2, h: 10 })];
    for (const f of mk) { const G = [f(true), f(false)]; this.kinds.push([true, false, false].map((hi, l) => { const g = G[Math.min(l, 1)], cap = hi ? 1400 : 13000, m = new THREE.InstancedMesh(g, mat, cap); m.count = 0; m.customDepthMaterial = dm; m.castShadow = l < 2; m.receiveShadow = hi; m.frustumCulled = false; scene.add(m); return m; })); }
    this.geo = this.kinds.map(k => k[0].geometry); this.mat = mat; this.last = V(1e9, 0, 0); this.M = new THREE.Matrix4(); this.far = []; this.seedFar();
  }
  /** lesy mimo stavební oblast – jen kulisa, neukládají se */
  seedFar() { const r = rng(77), K = nyni(); let n = 0; this.far = []; this.dirty = true; for (let i = 0; i < 60000 && n < this.q.farTrees; i++) { const a = r() * TAU, R = HALF * .95 + Math.pow(r(), 1.35) * 880, x = Math.cos(a) * R, z = Math.sin(a) * R; if (Math.abs(x) < HALF + 3 && Math.abs(z) < HALF + 3) continue; const h = baseHeight(x, z); if (h < 3.2 || h > 190) continue; const f = K.daleko(x, z); if (f < -.06 + r() * .1) continue; const s = Math.hypot(baseHeight(x + 4, z) - h, baseHeight(x, z + 4) - h) / 4; if (s > .75) continue; this.far.push({ x, z, y: h, s: r.range(.75, 1.35), a: r() * TAU, sp: h > 45 || fbm2(x / 160, z / 160) > .02 ? 2 : r.pick([0, 0, 1, 4]) }); n++; } }
  /** přirozený les; pořadí stromů je číslo, podle kterého si uložená hra pamatuje pokácené. Proto se nejdřív osází původní čtverec a okraj až po něm. */
  static natural(world) {
    const K = nyni(), out = [], sad = (r, H, D) => { for (let gx = -H + 3; gx < H - 3; gx += 4.6) for (let gz = -H + 3; gz < H - 3; gz += 4.6) { const x = gx + r.range(-2, 2), z = gz + r.range(-2, 2); if (Math.abs(x) < D && Math.abs(z) < D) continue; const h = world.H(x, z); if (h < 1.5) continue; const castle = Math.hypot(x - K.hrad.x, z - K.hrad.z); if (K.les(x, z) < .10) { if (r() < .012 && castle > 62) out.push({ x, z, sp: r.pick([0, 1, 3, 3]), s: r.range(.7, 1.15), a: r() * TAU }); continue; } if (r() > .62) continue; if (world.slope(x, z) > .8) continue; const c = K.jehlici(x, z), sp = r() < .10 ? 3 : c > .1 ? 2 : c > -.12 ? r.pick([0, 0, 1]) : r.pick([0, 1, 4]); out.push({ x, z, sp, s: r.range(.72, 1.25), a: r() * TAU }); } };
    sad(rng(42), PUV, 0); sad(rng(43), HALF, PUV - 2); return out;
  }
  set(list) { this.trees = list; for (const t of list) { t.y = this.world.H(t.x, t.z); t.g ??= 1; } this.dirty = true; }
  /** Tři skupiny od každého druhu: blízké, daleké a daleké bez stínu. Strom mimo záběr se nekreslí, pokud do něj nevrhá stín. */
  update(cam, V) {
    if (!this.dirty && this.ver === V.ver) return; this.ver = V.ver; this.dirty = false; const near = this.q.treeLod ** 2, c = this.kinds.map(() => [0, 0, 0]), K = this.kinds, M = this.M;
    const put = t => {
      const k = t.s * t.g, h = 13 * k; if (!V.sees(t.x, t.y + h * .5, t.z, h * .75 + 1, h)) return; const n = c[t.sp], d = (t.x - cam.x) ** 2 + (t.z - cam.z) ** 2 + (t.y + 5 - cam.y) ** 2, l = d < near && n[0] < 1400 ? 0 : V.shade(t.x, t.y, t.z, 16) ? 1 : 2; if (n[l] >= 13000) return;
      if (!t.m || t.mk !== k || t.mf !== t.fall || t.my !== t.y) { t.mk = k; t.mf = t.fall; t.my = t.y; _e.set(t.fall || 0, t.a, 0, 'YXZ'); M.compose(_p.set(t.x, t.y, t.z), _q.setFromEuler(_e), _s.set(k, k * (.92 + ((t.a * 7) % 1) * .2), k)); t.m = new Float32Array(M.elements); }
      K[t.sp][l].instanceMatrix.array.set(t.m, n[l]++ * 16);
    };
    for (const t of this.trees) if (!t.hide) put(t); for (const t of this.far) put(t);
    K.forEach((k, i) => k.forEach((m, l) => { m.count = c[i][l]; m.visible = m.count > 0; if (m.count) send(m.instanceMatrix, m.count); }));
  }
}
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = V(), _s = V();

/** Trsy trávy, které se v shaderu „přelévají“ kolem místa pohledu. */
export class Grass {
  constructor(scene, count) {
    this.R = { value: 46 }; this.C = { value: new THREE.Vector2() }; const L = new Leafy(), up = V(0, 1, 0); for (const a of [0, 1.05, 2.1]) { const A = V(Math.cos(a) * .5, 0, Math.sin(a) * .5), q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([s, t]) => L.v(V(A.x * s, t, A.z * s), up, cell(4, (s + 1) / 2, 1 - t), [t, lerp(.8, 1.15, t), 0])); L.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    const g = new THREE.InstancedBufferGeometry(); const b = L.build(); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setIndex(b.index); const r = rng(9), off = new Float32Array(count * 4); for (let i = 0; i < count; i++) off.set([r(), r(), r(), r()], i * 4); g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = count;
    const m = new THREE.MeshStandardMaterial({ map: G.foliage, alphaTest: .4, alphaToCoverage: true, roughness: .9, side: THREE.DoubleSide }); m.envMapIntensity = .7;
    patch(m, { key: 'grass', leaf: 1, uniforms: { uR: this.R, uC: this.C }, vPars: `uniform float uWind; attribute vec3 lw; attribute vec4 off; uniform float uR; uniform vec2 uC; uniform float uSnow; uniform sampler2D tSplat,tHeight; varying vec3 vLw; varying float vFl; varying vec2 vPp;`,
      vBegin: `vLw=lw; float far=step(.52,fract(off.w*53.7)),Rr=uR*mix(1.,2.5,far); vec2 P=(off.xy*2.-1.)*Rr; P=mod(P-uC+Rr,2.*Rr)-Rr+uC; float dd=length(P-uC)/Rr; vec2 hu=((P+${HALF}.)/${CELL}.+.5)/${NI + 1}.; float hy=texture2D(tHeight,hu).r; vec2 hs=vec2(texture2D(tHeight,hu+vec2(${(1 / (NI + 1)).toFixed(6)},0.)).r,texture2D(tHeight,hu+vec2(0.,${(1 / (NI + 1)).toFixed(6)})).r)-hy; vec4 sp=texture2D(tSplat,(P+${HALF}.)/${HALF * 2}.);
 float k=smoothstep(0.,.35,1.-dd-.55*fract(off.w*17.3+off.x*9.1))*(1.-smoothstep(.22,.5,max(max(sp.r,sp.g),sp.b)))*smoothstep(1.1,1.7,hy)*(1.-smoothstep(.62,.95,length(hs)/${CELL}.))*(1.-.55*sp.a)*step(max(abs(P.x),abs(P.y)),${HALF - 4}.); float sz=mix(.22,.62,off.z*off.z)*k*(1.-uSnow*.35)*step(uSnow*.95,fract(off.w*7.31+off.z*3.7)); vFl=step(.93,off.w); vPp=P;
 float an=off.w*40.; mat2 ro=mat2(cos(an),sin(an),-sin(an),cos(an)); transformed.xz=ro*position.xz*(.45+.55*off.z)*step(.02,k)*mix(.85,1.25,far)*(1.-uSnow*.62); transformed.y=position.y*sz; float w=sin(uTime*1.7+P.x*.35+P.y*.22)*.6+sin(uTime*3.1+P.x*.9)*.25; transformed.xz+=vec2(.13,.06)*(w*uWind+(uWind-1.)*.8)*lw.x*sz*1.6; transformed+=vec3(P.x,hy-.03,P.y);`,
      vNormal: `objectNormal=vec3(0.,1.,0.);`, fPars: 'uniform vec3 uTon; varying vec3 vLw; varying float vFl; varying vec2 vPp;',
      fMap: `if(vFl>.5){ vec4 fc=textureGrad(map,vMapUv+vec2(.25,.5),mx,my); diffuseColor=fc; } diffuseColor.a*=1.+ml*.18; diffuseColor.a*=smoothstep(-.02,.30,vLw.x+(vn(vPp*9.+vMapUv*60.)-.5)*.22); float n1=fbm(vPp/38.),n2=fbm(vPp/4.3+31.); diffuseColor.rgb*=mix(1.16,vLw.y*1.25,.75)*1.06*mix(vec3(.80,.84,.62),vec3(1.10,1.10,.80),smoothstep(.25,.72,n1)); diffuseColor.rgb*=mix(vec3(1.),vec3(1.32,1.16,.72),smoothstep(.55,.8,n2)*.6); diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.88)*uTon; if(uSnow>.01) diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.56,.60,.68),vec3(.25,.215,.15),smoothstep(.25,.85,vLw.x)),uSnow*.95);`,
      fNormal: `normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);`, fLight: 'reflectedLight.directSpecular*=0.; reflectedLight.indirectSpecular*=.1; reflectedLight.indirectDiffuse*=mix(1.55,1.,uSnow);' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  update(target, dist) { this.mesh.visible = dist < 95; this.R.value = clamp(dist * .85, 20, 60); this.C.value.set(target.x, target.z); }
}

/** Obilí na polích – jedna instancovaná síť pro všechna pole. */
export class Crops {
  constructor(scene) { const L = new Leafy(), up = V(0, 1, 0); for (const a of [0, 1.57]) { const A = V(Math.cos(a) * .42, 0, Math.sin(a) * .42), q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([s, t]) => L.v(V(A.x * s, t, A.z * s), up, cell(5, (s + 1) / 2, 1 - t), [t * 3, lerp(.7, 1.2, t), 0])); L.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); } this.m = new THREE.InstancedMesh(L.build(), foliageMaterial(.35), 26000); this.m.count = 0; this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(26000 * 3), 3); scene.add(this.m); }
  /** fields: [{x,z,ry,w,d,growth,cut}] */
  update(fields, H) {
    let n = 0; const M = new THREE.Matrix4(), c = new THREE.Color(), g0 = new THREE.Color(.62, 1.02, .42), g1 = new THREE.Color(1.08, 1, .9); for (const f of fields) { const r = rng(Math.round(f.x * 31 + f.z * 17) + 5), co = Math.cos(f.ry), si = Math.sin(f.ry); if (f.growth < .06) continue; c.lerpColors(g0, g1, sstep(.6, .95, f.growth)); for (let v = -f.d / 2 + .6; v < f.d / 2 - .4; v += .6) for (let u = -f.w / 2 + .5; u < f.w / 2 - .3; u += .52) { const a = r() * 6, k = r.range(.85, 1.15), ju = r.range(-.1, .1), jv = r.range(-.07, .07); if (n >= 26000 || (u + f.w / 2) / f.w < f.cut) continue; const lx = u + ju, lz = v + jv, x = f.x + lx * co + lz * si, z = f.z - lx * si + lz * co, h = lerp(.12, 1.12, Math.pow(f.growth, .8)) * k; M.makeRotationY(a).scale(new THREE.Vector3(.95, h, .95)).setPosition(x, H(x, z), z); this.m.setMatrixAt(n, M); this.m.setColorAt(n++, c); } }
    this.m.count = n; this.m.visible = n > 0; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true;
  }
}
