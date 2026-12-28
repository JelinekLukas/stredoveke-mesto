// Zvířata, která opravdu chodí. Každé má kostru: nohy se ohýbají v kloubech a kopyto stojí na zemi, dokud se nezvedne ke kroku.
// Pohyb se počítá v osách stavby, ke které zvíře patří. Natočení kostí jde do shaderu přes texturu, jeden řádek na zvíře.
import * as THREE from 'three';
import { KLOUBY } from './zvirata.js';
import { sit, rgb } from './zver.js';
import { kitMaterial, depthMat } from './mats.js';
import { send } from './cull.js';
import { TAU, clamp, lerp, rng } from './util.js';

export const NB = 25, TW = NB * 3 + 3;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wrap = a => a - TAU * Math.round(a / TAU), hyp = Math.hypot;
/* v = chůze a běh (m/s), f = kroků za sekundu při chůzi, st = jak dlouho je noha na zemi, zv = zdvih kopyta, le = o kolik klesne trup vleže, w = otáčení (rad/s),
   R = kruhy, kterými tělo zabírá místo [dopředu, poloměr], hl = kruh hlavy, boj = na kolik metrů se vyhne člověku, noc = čím tráví noc, den = váhy činností [pase se, jde, stojí, leží] */
const D = {
  krava: { v: [.78, 1.5], f: .62, st: .66, zv: .10, le: .50, w: .75, R: [[.50, .38], [-.10, .40], [-.70, .38]], hl: [1.15, .26], boj: .75, den: [6, 3, 2, .5], past: [9, 22], ku: .75, houpe: .018 },
  kun: { v: [1.0, 2.6], f: .72, st: .64, zv: .12, le: .70, w: .9, R: [[.50, .36], [-.10, .36], [-.65, .36]], hl: [1.2, .24], boj: .8, den: [6, 3, 3, .1], past: [8, 20], ku: .8, houpe: .022 },
  ovce: { v: [.62, 1.7], f: .95, st: .64, zv: .055, le: .30, w: 1.4, R: [[.24, .24], [-.22, .25]], hl: [.58, .13], boj: 1.0, den: [7, 3, 2, .5], past: [6, 16], ku: .8, houpe: .012 },
  prase: { v: [.60, 1.6], f: 1.15, st: .62, zv: .045, le: .165, w: 1.5, R: [[.22, .22], [-.24, .23]], hl: [.55, .13], boj: .9, den: [7, 3, 1, .5], past: [5, 13], ku: .8, houpe: .010 },
  slepice: { v: [.42, 1.9], f: 1.55, st: .60, zv: .045, le: .098, w: 5, R: [[0, .13]], hl: [.16, .05], boj: 1.5, den: [6, 5, 2, .3], past: [2, 6], ku: .55, houpe: .006, pt: 1 },
  holub: { v: [.24, .9], f: 1.9, st: .60, zv: .03, le: .098, w: 5, R: [[0, .11]], hl: [.13, .04], boj: 1.3, den: [6, 5, 3, 0], past: [2, 5], ku: .55, houpe: .004, pt: 1 },
  kachna: { v: [.30, .8], f: 1.4, st: .6, zv: .02, le: .098, w: 1.6, R: [[0, .16]], hl: [.20, .05], boj: 0, den: [2, 6, 3, 0], past: [2, 5], ku: .55, houpe: 0, pt: 1 },
};
D.kohout = { ...D.slepice, v: [.46, 1.9], f: 1.4, den: [4, 5, 5, 0] };

/* vleže: kam míří stehno, bérec, holeň a kopyto; přední nohy se složí pod hruď, zadní vedle břicha */
const LEZI = [[[.10, -.62, .22], [.05, -.42, .90], [-.10, -.10, -1], [-.05, -.10, -1]], [[.34, -.55, .95], [.12, -.34, -.90], [-.10, -.06, 1], [-.02, -.05, 1]]], SEDI = [[0, -.5, .5], [0, -.25, -1], [0, -.3, 1], [0, 0, 1]];
const K = {};
for (const k in KLOUBY) {
  const q = KLOUBY[k], d = q.dolu, d0 = D[k], G = (P, o, u) => { const N = [P[0], P[1], P[2], o], a = [], l = []; for (let i = 0; i < 3; i++) { const y = N[i + 1][1] - N[i][1], z = N[i + 1][2] - N[i][2]; a.push(Math.atan2(y, z)); l.push(hyp(y, z)); } return { N, a, l, u }; }, kn = P => P[P.length - 1];
  const K0 = G(q.krk, kn(q.krk), q.uhel), K1 = G(d.krk, kn(d.krk), d.uhel), nohy = q.nohy.map((P, i) => { const f = i < 2 && !d0.pt, o = P[4], n = q.nohy[i ^ 1][4], dir = [], len = []; for (let j = 0; j < 4; j++) { const v = [0, 1, 2].map(c => P[j + 1][c] - P[j][c]), l = hyp(...v); dir.push(v.map(c => c / l)); len.push(l); }
    const x = Math.sign(o[0]), lez = (d0.pt ? SEDI : LEZI[f ? 0 : 1]).map(v => { const l = hyp(...v); return [v[0] * x / l, v[1] / l, v[2] / l]; }), a = [P[2][1] - P[1][1], P[2][2] - P[1][2]], b = [P[3][1] - P[1][1], P[3][2] - P[1][2]];
    return { P, dir, len, lez, x, f, nx: o[0], nz: (o[2] + n[2]) / 2, oh: a[0] * b[1] - a[1] * b[0] > 0 ? 1 : -1, od: d0.pt ? i * .5 : [.25, .75, 0, .5][i], ob: .012 + P[3][1] * .28 }; });
  K[k] = { ...d0, K0, K1, nohy, ocas: q.ocas, usi: q.usi, cy: q.nohy[0][0][1], pata: .55 * hyp(nohy[0].nz - nohy[nohy.length - 1].nz, .3) };
}

// ------------------------------------------------------------ kostra: natočení kostí do pole O od místa o
const M3 = () => new Float32Array(9), _a = M3(), _b = M3(), _c = M3(), _h = M3();
const put = (O, o, b, m, p, q) => { o += b * 12; const [x, y, z] = q; for (let i = 0; i < 3; i++) { const a = m[i * 3], c = m[i * 3 + 1], e = m[i * 3 + 2]; O[o + i * 4] = a; O[o + i * 4 + 1] = c; O[o + i * 4 + 2] = e; O[o + i * 4 + 3] = p[i] - a * x - c * y - e * z; } };
/** otočení: nejdřív a kolem osy do strany, potom y do strany */
const yx = (m, y, a) => { const c = Math.cos(a), s = Math.sin(a), C = Math.cos(y), S = Math.sin(y); m[0] = C; m[1] = S * s; m[2] = S * c; m[3] = 0; m[4] = c; m[5] = -s; m[6] = -S; m[7] = C * s; m[8] = C * c; return m; };
const rz = (m, a) => { const c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = -s; m[2] = 0; m[3] = s; m[4] = c; m[5] = 0; m[6] = m[7] = 0; m[8] = 1; return m; };
const mul = (o, a, b) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
/** nejkratší otočení směru a do směru b */
const arc = (m, a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], k = 1 / Math.max(.05, 1 + c); m[0] = c + x * x * k; m[1] = x * y * k - z; m[2] = x * z * k + y; m[3] = x * y * k + z; m[4] = c + y * y * k; m[5] = y * z * k - x; m[6] = x * z * k - y; m[7] = y * z * k + x; m[8] = c + z * z * k; return m; };
const _P = [0, 1, 2, 3, 4].map(() => [0, 0, 0]), _d = [0, 0, 0], _N = [0, 0, 0], _q = [0, 0, 0];

export function pozice(a, O, o) {
  const S = a.S, c4 = Math.cos(4 * Math.PI * a.ph) * a.jde, lp = ss(0, .62, a.lez), lz = ss(.34, 1, a.lez), yp = -S.le * lp, yz = -S.le * lz, L = hyp(S.nohy[0].nz - S.nohy[S.nohy.length - 1].nz) || 1e9, sk = S.pt ? .05 * a.beh - .1 * a.pas * (1 - a.lez) + .02 * a.jde : Math.atan2(yz - yp, L) + .006 * c4;
  const dy = (yp + yz) / 2 - S.houpe * (.5 * a.jde + .6 * c4) + (S.pt ? 0 : .002 * Math.sin(a.dech)), cb = Math.cos(sk), sb = Math.sin(sk), cy = S.cy, hx = S.houpe * .7 * Math.sin(TAU * a.ph) * a.jde;
  const B = (p, t) => { const y = p[1] - cy, z = p[2]; t[0] = p[0] + hx; t[1] = cy + dy + y * cb - z * sb; t[2] = y * sb + z * cb; return t; }; yx(_a, 0, sk); put(O, o, 0, _a, B([0, cy, 0], _N), [0, cy, 0]);
  { // krk: tři díly a hlava; pas = 1 hlava dole u země
    const A = S.K0, Z = S.K1, g = a.pas, up = a.hl + (S.pt ? 0 : .035 * Math.cos(4 * Math.PI * a.ph + .9) * a.jde), sp = a.spi; B(A.N[0], _N); let yaw = 0; const posun = a.kyv * (1 - g); // ptáci drží hlavu na místě a tělo ji dohání
    for (let i = 0; i < 3; i++) { const t = lerp(A.a[i], Z.a[i], ss(0, 1, clamp(g * 1.25 - i * .125))) + up * [.35, .4, .25][i] - sk * (1 - g) * .4 - sp * [.25, .30, .2][i], l = lerp(A.l[i], Z.l[i], g); yaw += (a.hy * .30 + sp * a.spS * [.25, .5, .6][i]); yx(_b, yaw, A.a[i] - t); put(O, o, 1 + i, _b, _N, A.N[i]); const c = Math.cos(t); _N[0] += Math.sin(yaw) * c * l; _N[1] += Math.sin(t) * l; _N[2] += Math.cos(yaw) * c * l + posun * [.3, .4, .3][i]; }
    yaw += a.hy * .35 + sp * a.spS * .35; const u = lerp(A.u, Z.u, ss(0, 1, clamp(g * 1.3 - .3))) - up * .8 - sp * .1 - a.hl * .2; yx(_h, yaw, u - A.u); put(O, o, 4, _h, _N, A.N[3]);
    if (S.pt) for (const i of [0, 1]) { const w = a.mav * (i ? -1 : 1); B(S.usi[i], _q); mul(_c, _a, rz(_b, w)); put(O, o, 7 + i, _c, _q, S.usi[i]); }
    else for (const i of [0, 1]) { const p = S.usi[i], x = p[0] - A.N[3][0], y = p[1] - A.N[3][1], z = p[2] - A.N[3][2]; for (let r = 0; r < 3; r++) _q[r] = _N[r] + _h[r * 3] * x + _h[r * 3 + 1] * y + _h[r * 3 + 2] * z; const e = a.ucho[i]; mul(_c, _h, yx(_b, e * (i ? -1 : 1), -e * .5)); put(O, o, 7 + i, _c, _q, p); }
  }
  { // ocas
    const [p, q] = S.ocas; B(p, _N); const w = a.ocas, z = S.pt ? 0 : -.25 * a.lez; rz(_b, w * .5); mul(_c, yx(_c.slice(), 0, sk + z), _b); put(O, o, 5, _c, _N, p); const x = q[0] - p[0], y = q[1] - p[1], e = q[2] - p[2]; for (let r = 0; r < 3; r++) _q[r] = _N[r] + _c[r * 3] * x + _c[r * 3 + 1] * y + _c[r * 3 + 2] * e; rz(_b, w * 1.25); mul(_c, yx(_c.slice(), 0, z * .4 + .12 * a.jde * c4), _b); put(O, o, 6, _c, _q, q);
  }
  const ca = Math.cos(a.ry), sa = Math.sin(a.ry);
  for (let i = 0; i < S.nohy.length; i++) {
    const N = S.nohy[i], F = a.nohy[i], P = N.P, [A, E, C, H, T] = _P, ux = F.x - a.x, uz = F.z - a.z, fx = (ux * ca - uz * sa) / a.s, fz = (ux * sa + uz * ca) / a.s; B(P[0], A);
    T[0] = fx; T[1] = P[4][1] + F.y; T[2] = fz; const cf = Math.cos(F.oh), sf = Math.sin(F.oh), hy = P[3][1] - P[4][1], hz = P[3][2] - P[4][2]; H[0] = fx + P[3][0] - P[4][0]; H[1] = T[1] + cf * hy - sf * hz; H[2] = fz + sf * hy + cf * hz;
    const by = P[3][1] - P[0][1], bz = P[3][2] - P[0][2], ty = H[1] - A[1], tz = H[2] - A[2]; let al = Math.atan2(ty * bz - tz * by, ty * by + tz * bz) * S.ku; const ey = P[1][1] - P[0][1], ez = P[1][2] - P[0][2], l1 = N.len[1], l2 = N.len[2]; let d, ky, kz;
    for (let t = 0; t < 4; t++) { const c = Math.cos(al), s = Math.sin(al); E[1] = A[1] + ey * c + ez * s; E[2] = A[2] - ey * s + ez * c; ky = H[1] - E[1]; kz = H[2] - E[2]; d = hyp(ky, kz); if (d < (l1 + l2) * .998) break; al += (Math.atan2(ky * (E[2] - A[2]) - kz * (E[1] - A[1]), ky * (E[1] - A[1]) + kz * (E[2] - A[2]))) * .35; }
    const m = (l1 + l2) * .998; if (d > m) { const k = (d - m) / d; E[1] += ky * k; E[2] += kz * k; ky -= ky * k; kz -= kz * k; d = m; } // noha je natažená, zbytek dorovná plec
    d = Math.max(d, Math.abs(l1 - l2) + .01); const co = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), si = Math.sqrt(1 - co * co) * N.oh, jy = ky / d, jz = kz / d; C[1] = E[1] + l1 * (jy * co + jz * si); C[2] = E[2] + l1 * (jz * co - jy * si);
    const X = H[0] - P[3][0] - hx; A[0] = P[0][0] + hx; E[0] = P[1][0] + hx + X * .25; C[0] = P[2][0] + hx + X * .62; const w = N.f ? lp : lz; let px = A[0], py = A[1], pz = A[2];
    for (let j = 0; j < 4; j++) { const p = _P[j], q = _P[j + 1]; let x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], l = hyp(x, y, z) || 1; _d[0] = x / l; _d[1] = y / l; _d[2] = z / l; _N[0] = px; _N[1] = py; _N[2] = pz; let ll = l; if (w > 0) { const Z = N.lez[j]; x = lerp(_d[0], Z[0], w); y = lerp(_d[1], Z[1], w); z = lerp(_d[2], Z[2], w); l = hyp(x, y, z) || 1; _d[0] = x / l; _d[1] = y / l; _d[2] = z / l; ll = lerp(ll, N.len[j], w); }
      let nx = px + _d[0] * ll, ny = py + _d[1] * ll, nz = pz + _d[2] * ll; const zem = j < 1 ? 0 : N.ob; if (w > 0 && ny < zem * w) { ny = zem * w; x = nx - px; y = ny - py; z = nz - pz; l = hyp(x, y, z) || 1; _d[0] = x / l; _d[1] = y / l; _d[2] = z / l; }
      if (j === 3) { if (w < 1) { yx(_b, 0, F.oh); if (w > 0) { arc(_c, N.dir[3], _d); for (let r = 0; r < 9; r++) _b[r] = lerp(_b[r], _c[r], w); } } else arc(_b, N.dir[3], _d); } else arc(_b, N.dir[j], _d); put(O, o, 9 + i * 4 + j, _b, _N, P[j]); px = nx; py = ny; pz = nz; }
  }
}

// ------------------------------------------------------------ chůze: noha stojí na místě, dokud na ni nepřijde řada
/** postaví nohy pod tělo */
export function postav(a) { const c = Math.cos(a.ry), s = Math.sin(a.ry); a.nohy = a.S.nohy.map(N => { const x = N.P[4][0] * a.s, z = N.P[4][2] * a.s; return { x: a.x + x * c + z * s, z: a.z - x * s + z * c, y: 0, oh: 0, sv: 0, fx: 0, fz: 0 }; }); }
export function krok(a, v, w, dt) {
  const S = a.S, q = Math.abs(v) / a.s + Math.abs(w) * S.pata, c = Math.cos(a.ry), s = Math.sin(a.ry); let off = 0, e0 = 0; for (let i = 0; i < S.nohy.length; i++) { const N = S.nohy[i], F = a.nohy[i], x = N.nx * a.s, z = N.nz * a.s; if (F.sv) off = 1; else { const d = hyp(a.x + x * c + z * s - F.x, a.z - x * s + z * c - F.z) / a.s; e0 = Math.max(e0, d / (S.cy * .5)); if (d > (S.pt ? .035 : .16)) off = 1; } } a.tah = e0; // jak daleko zůstala noha za tělem
  const jde = q > .01 || off, be = S.v[0], r = S.f * Math.sqrt(clamp(q / be, .30, 6)) * (1 + 2.5 * clamp(e0 - .75, 0, 1.2)), st = lerp(S.st, S.st - .14, a.beh); a.jde += ((jde ? clamp(.35 + q / be) : 0) - a.jde) * Math.min(1, dt * 5); if (!jde) return; a.ph = (a.ph + r * dt) % 1; a.tempo = r;
  for (let i = 0; i < S.nohy.length; i++) {
    const N = S.nohy[i], F = a.nohy[i], sw = 1 - st, f = (a.ph - N.od + 2) % 1; if (f >= sw) { if (F.sv) { F.sv = 0; F.x = F.tx; F.z = F.tz; F.y = 0; F.oh = 0; } continue; }
    if (!F.sv) { if (f > sw * .5) continue; F.sv = 1; F.fx = F.x; F.fz = F.z; } const e = f / sw, tr = (sw - f) / r, h = a.ry + w * (tr + st * .4 / r), C = Math.cos(h), Z = Math.sin(h), x = N.nx * a.s, z = N.nz * a.s + v / r * st * .5; F.tx = a.x + s * v * tr + x * C + z * Z; F.tz = a.z + c * v * tr - x * Z + z * C;
    const k = e * e * (3 - 2 * e); F.x = lerp(F.fx, F.tx, k); F.z = lerp(F.fz, F.tz, k); const m = clamp(.45 + q / be * .6, .45, 1.6); F.y = S.zv * m * Math.sin(Math.PI * Math.pow(e, .8)); F.oh = (S.pt ? 1.1 : .95) * Math.min(1, m) * Math.sin(Math.PI * clamp(e * 1.25)) * (1 - e * .5);
  }
}

// ------------------------------------------------------------ shader
const PARS = /* glsl */`attribute vec4 kost,vaha; attribute float radek; uniform highp sampler2D tKosti; mat4 kst;
mat4 kosti(){ int r=int(radek+.5); mat4 m=mat4(0.); for(int i=0;i<4;i++){ float w=i==0?vaha.x:i==1?vaha.y:i==2?vaha.z:vaha.w; if(w<.004) continue; int b=int((i==0?kost.x:i==1?kost.y:i==2?kost.z:kost.w)+.5)*3; vec4 a=texelFetch(tKosti,ivec2(b,r),0),c=texelFetch(tKosti,ivec2(b+1,r),0),d=texelFetch(tKosti,ivec2(b+2,r),0); m+=w*mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.); } return m; }
`;
const VAR = 'varying vec3 vP; flat varying vec4 vK; varying vec4 vS; flat varying vec4 vF;\n';
const LIMBS = { pars: PARS + VAR, normal: 'kst=kosti(); objectNormal=normalize(mat3(kst)*objectNormal);', begin: `int rr=int(radek+.5); vec4 b0=texelFetch(tKosti,ivec2(${NB * 3},rr),0),b1=texelFetch(tKosti,ivec2(${NB * 3 + 1},rr),0),b2=texelFetch(tKosti,ivec2(${NB * 3 + 2},rr),0);
 vP=position; vM=vec4(mat.x,0.,3.,0.); vK=vec4(0.); vS=vec4(0.); vF=vec4(b1.xyz,b0.w); if(mat.y>.5) vC=tint; else { vC=b0.xyz*tint.x+b1.xyz*tint.y+b2.xyz*tint.z; vS=vec4(b0.xyz*tint.x,b1.w*tint.x); } transformed=(kst*vec4(position,1.)).xyz;`, fpars: VAR + `float vn3(vec3 p);
/* skvrny druhé barvy: ostrý okraj jako u strakatého dobytka */
vec3 srstBarva(vec3 c){ if(vS.w<.02) return c; vec3 q=vP*vec3(2.3,2.0,1.9)*(1.+1.1*step(vS.w,.85))+vF.w*41.; float n=vn3(q)*.74+vn3(q*3.1+5.)*.19+vn3(q*11.)*.07; float t=smoothstep(.485,.515,n)*min(1.,vS.w/max(.05,max(vS.x,max(vS.y,vS.z)))); float a=dot(vS.xyz,vec3(1.)); return mix(c,c-vS.xyz+vF.xyz*vS.w,smoothstep(.485,.515,n)); }
`, face: '', barva: 'srstBarva(vC)' };

const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), _Q = new THREE.Quaternion(), _S = new THREE.Vector3();
const DAL = { slepice: 26, kohout: 26, kachna: 26, holub: 26, ovce: 38, prase: 38 }, KAM = { slepice: 170, kohout: 170, kachna: 150, holub: 130 };
/** zvíře mimo ohradu (kůň pod jezdcem); jeho polohu řídí volající */
export const herec = (k, b, id = 0) => ({ k, S: K[k], S0: K[k], s: 1, x: 0, z: 0, y0: 0, y: 0, ry: 0, b: b.map(rgb), sk: 0, sd: (id * .618) % 1, O: null, ph: 0, jde: 0, beh: 0, pas: 0, lez: 0, hl: 0, hy: 0, spi: 0, spS: 1, kyv: 0, mav: 0, ocas: 0, ucho: [0, 0], dech: 0 });
export class Stado {
  constructor(scene, game) {
    this.g = game; this.sk = new Map(); this.r = rng(77); this.H = 0; this.tex = { value: null }; this.grow(64); this.mat = kitMaterial({ limbs: LIMBS, key: 'zver' }); const old = this.mat.onBeforeCompile; this.mat.onBeforeCompile = s => { old(s); s.uniforms.tKosti = this.tex; };
    this.dm = depthMat(PARS, 'transformed=(kosti()*vec4(position,1.)).xyz;', 'zverd'); const od = this.dm.onBeforeCompile; this.dm.onBeforeCompile = s => { od(s); s.uniforms.tKosti = this.tex; }; this.M = {}; this.scene = scene; this.n = 0;
  }
  grow(h) { this.tex.value?.dispose(); this.H = h; this.O = new Float32Array(TW * h * 4); const t = this.tex.value = new THREE.DataTexture(this.O, TW, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; }
  mesh(k, n) { let m = this.M[k]; if (m && n < m.instanceMatrix.count) return m; const c = m ? m.instanceMatrix.count * 2 : 24, g = m ? m.geometry : sit(k), old = m; if (old) { this.scene.remove(old); old.dispose(); } m = new THREE.InstancedMesh(g, this.mat, c); g.setAttribute('radek', m.rad = new THREE.InstancedBufferAttribute(new Float32Array(c), 1)); m.rad.setUsage(THREE.DynamicDrawUsage); if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.rad.array.set(old.rad.array); } m.customDepthMaterial = this.dm; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.n = old ? old.n : 0; this.scene.add(m); return this.M[k] = m; }
  /** po každé změně staveb: nové ohrady dostanou zvířata, zbourané o ně přijdou */
  sync(blds) {
    const T = new Set(); for (const b of blds) { const p = b.proto; if (!p.zv?.length && !p.zvIn?.length || b.pr < 1) continue; T.add(b); const G = this.sk.get(b); if (G && G.p === p && G.x === b.x && G.z === b.z && G.ry === b.ry) continue; this.sk.set(b, this.zaloz(b)); } for (const b of this.sk.keys()) if (!T.has(b)) this.sk.delete(b);
  }
  zaloz(b) {
    const p = b.proto, G = { b, p, x: b.x, z: b.z, ry: b.ry, L: [], P: p.ohrady || [], lide: [], tl: 0, m: b.m || this.g.matrix(b, new THREE.Matrix4()).clone(), pauza: 99 }; for (const q of G.P) if (!q.sp) { q.sp = 1; q.ob = [...q.ob || [], ...p.spots.filter(s => s.out && s.x > q.r[0] && s.x < q.r[2] && s.z > q.r[1] && s.z < q.r[3]).map(s => [s.x, s.z, .4, .4])]; } /* místa, kde pracují lidé */ const add = (z, uv) => { z.m.decompose(_v, _Q, _S); const e = _l.makeRotationFromQuaternion(_Q).elements, S = K[z.k], r = this.r, a = { k: z.k, S, s: _S.x, x: _v.x, z: _v.z, y0: _v.y, ry: Math.atan2(e[8], e[10]), b: z.b, sk: z.sk, sd: z.sd, uv, G, ph: r(), jde: 0, beh: 0, pas: 0, pasC: 0, lez: 0, lezC: 0, hl: 0, hlC: 0, hy: 0, hyC: 0, spi: 0, spiC: 0, spS: r() < .5 ? -1 : 1, kyv: 0, mav: 0, mavT: 0, ocas: 0, ocT: r() * 5, ucho: [0, 0], ucT: [r() * 6, r() * 6], dech: r() * 6, t: r() * 4, m: 'stoj', v: 0, w: 0, cil: null, blok: 0, uv0: _v.x };
      a.O = uv || _v.y > .3 ? null : G.P.find(q => a.x > q.r[0] && a.x < q.r[2] && a.z > q.r[1] && a.z < q.r[3] && (!q.jen || q.jen === a.k)) || null; a.y = a.y0; postav(a); G.L.push(a); }; for (const z of p.zv) add(z, 0); for (const z of p.zvIn) add(z, 1); return G;
  }
  // -------------------------------------------------------- místo
  /** o kolik zvíře zasahuje mimo ohradu, do překážek a do ostatních (0 = v pořádku) */
  tisk(a, x, z, ry, i0 = 0) {
    const S = a.S, O = a.O, s = a.s, sx = Math.sin(ry), cz = Math.cos(ry); let P = 0; for (let i = i0; i <= S.R.length; i++) {
      const hl = i === S.R.length, [o, r0] = hl ? S.hl : S.R[i], r = r0 * s, px = x + sx * o * s, pz = z + cz * o * s; if (O.c) P += Math.max(0, hyp(px - O.c[0], pz - O.c[1]) + r - O.c[2]); else { const e = hl ? -.12 : 0; P += Math.max(0, O.r[0] - px + r + e) + Math.max(0, px + r + e - O.r[2]) + Math.max(0, O.r[1] - pz + r + e) + Math.max(0, pz + r + e - O.r[3]); }
      if (!hl) for (const q of O.ob || []) { const dx = Math.abs(px - q[0]) - q[2] / 2, dz = Math.abs(pz - q[1]) - q[3] / 2, d = dx > 0 && dz > 0 ? hyp(dx, dz) : Math.max(dx, dz); if (d < r) P += r - d; }
      if (O.volne && !this.volno(a.G, px, pz)) P += .5;
      for (const c of a.G.L) { if (c === a || c.uv || !c.O || c.skryt) continue; const w = Math.max(...c.S.R.map(q => Math.abs(q[0]) + q[1]), c.S.hl[0] + .2) * c.s; if (hyp(c.x - px, c.z - pz) > w + r) continue; const S2 = Math.sin(c.ry), C2 = Math.cos(c.ry); for (let j = 0; j <= c.S.R.length; j++) { const h2 = j === c.S.R.length; if (hl && h2) continue; const [o2, r2] = h2 ? c.S.hl : c.S.R[j], d = hyp(c.x + S2 * o2 * c.s - px, c.z + C2 * o2 * c.s - pz) - r - r2 * c.s; if (d < 0) P -= d; } }
    } return P;
  }
  /** volně chodící zvíře: mimo stavby, vodu a prudké svahy */
  volno(G, x, z) { const c = Math.cos(G.ry), s = Math.sin(G.ry), X = G.x + x * c + z * s, Z = G.z - x * s + z * c, g = this.g; return g.nav.free(X, Z) && Math.abs(g.world.H(X, Z) - G.b.y) < 1.6; }
  /** projde rovně z místa do cíle? */
  cesta(a, x, z) { const d = hyp(x - a.x, z - a.z), h = Math.atan2(x - a.x, z - a.z), n = Math.ceil(d / .35), t0 = this.tisk(a, a.x, a.z, a.ry) + .02; for (let i = 1; i <= n; i++) if ((i / n * d > a.S.cy * a.s * 1.1 || i === n) && this.tisk(a, lerp(a.x, x, i / n), lerp(a.z, z, i / n), h) > (d < .9 * a.s ? t0 : .02)) return false; return true; } // těsně u sebe se nekontroluje, tam hlídá každý krok hyb()
  misto(a, r0, r1, od) { const O = a.O, r = this.r; for (let i = 0; i < 12; i++) { let x, z; const h = od != null ? od + r.range(-.9, .9) * (1 + i * .2) : a.ry + r.range(-1, 1) * (.6 + i * .45), d = r.range(r0, r1); x = a.x + Math.sin(h) * d; z = a.z + Math.cos(h) * d; if (O.r) { x = clamp(x, O.r[0] + .2, O.r[2] - .2); z = clamp(z, O.r[1] + .2, O.r[3] - .2); } if (hyp(x - a.x, z - a.z) > r0 * .6 && this.cesta(a, x, z)) return { x, z }; } return null; }
  jdi(a, c, beh = 0, pak = null) { a.m = 'jde'; a.cil = c; a.bez = beh; a.pak = pak; a.t = 1 + hyp(c.x - a.x, c.z - a.z) / a.S.v[beh] / a.s * 1.8 + 3; a.lezC = a.spiC = 0; a.blok = 0; }
  // -------------------------------------------------------- co bude zvíře dělat
  rozmysli(a, noc) {
    const S = a.S, r = this.r, pt = S.pt; a.cil = null; a.hyC = 0; a.hlC = 0; a.spiC = 0;
    if (noc && a.k !== 'kachna') { a.pasC = 0; if (a.O?.noc && !a.noc) { const n = a.O.noc, k = { x: n[0], z: n[1] }; if (hyp(k.x - a.x, k.z - a.z) < .5) { a.skryt = 1; a.m = 'spi'; a.t = 5; return; } a.m = 'jde'; this.jdi(a, k); a.domu = 1; return; } a.m = 'spi'; a.t = r.range(9, 25); a.lezC = a.O && a.k !== 'kun' || (a.k === 'kun' && a.O && a.sd < .4) || (pt && a.y0 < .3) ? 1 : 0; a.spiC = r() < .7 ? 1 : 0; if (a.k === 'kun' && !a.lezC) { a.spiC = 0; a.pasC = .34; } return; }
    if (a.skryt) { if (r() < .6) { a.t = r.range(1, 6); return; } a.skryt = 0; a.domu = 0; } a.lezC = 0; a.domu = 0;
    const W = S.den, w = [W[0], a.O ? W[1] : 0, W[2], a.O && a.lez < .5 ? W[3] : 0]; if (pt && a.O && a.G.lide.some(q => q.sype)) w[0] *= 4; let q = r() * w.reduce((x, y) => x + y), i = 0; while ((q -= w[i]) > 0 && i < 3) i++;
    if (i === 0) { const f = pt && a.O && a.G.lide.find(q => q.sype); /* slepice se sbíhají k tomu, kdo sype zrní */ if (f && hyp(f.x - a.x, f.z - a.z) > 1.3) { const h = r() * TAU, c = { x: f.x + Math.sin(h) * r.range(.55, 1.1), z: f.z + Math.cos(h) * r.range(.55, 1.1) }; if (this.tisk(a, c.x, c.z, a.ry) < .02) return this.jdi(a, c, r() < .5 ? 1 : 0); } if (a.O?.zlab && r() < .3) { const z = r.pick(a.O.zlab); if (!z[3] || z[3] === a.k) { const c = { x: z[0], z: z[1], ry: z[2] }; if (hyp(c.x - a.x, c.z - a.z) < .3 || this.cesta(a, c.x, c.z)) return this.jdi(a, c, 0, 'zlab'); } } a.m = 'pase'; a.pasC = a.am ? .5 : 1; a.t = r.range(...S.past); a.kr = r.range(1, 4); }
    else if (i === 1) { a.pasC = a.k === 'prase' && r() < .6 ? .92 : 0; const c = this.misto(a, pt ? .5 : S.R.length > 2 ? 2 : 1, pt ? 3.5 : 7) || this.misto(a, .4, 2); if (c) this.jdi(a, c); else { a.m = 'stoj'; a.t = r.range(1, 3); } }
    else if (i === 2) { a.m = 'stoj'; a.pasC = 0; a.t = r.range(2, pt ? 4 : 9); a.hyC = r.range(-.8, .8); a.hlC = r.range(-.05, .2); if (a.k === 'kohout' && r() < .35) { a.hlC = .75; a.hyC = 0; a.t = 2.2; a.mavT = .7; } }
    else { a.m = 'lezi'; a.pasC = 0; a.lezC = 1; a.t = r.range(22, 60); a.hyC = r.range(-.5, .5); }
  }
  /** člověk je moc blízko */
  uhni(a, p, d) {
    const S = a.S, r = this.r; if (!a.O || a.m === 'utek' || a.skryt || a.O.c) return; if (a.lez > .3 && d > .35) return; const od = Math.atan2(a.x - p.x, a.z - p.z), pt = S.pt, c = this.misto(a, pt ? .9 : .6, pt ? 2.4 : 1.6, od); a.lezC = 0; a.spiC = 0; if (!c) { if (a.cil) { a.cil = null; a.m = 'stoj'; a.t = 1.2; } return; } if (a.lez > .1) { a.t = Math.min(a.t, .2); return; } a.pasC = 0; if (pt && d < .75) a.mavT = .6; const domu = a.domu; this.jdi(a, c, pt || a.k === 'ovce' || a.k === 'prase' ? 1 : 0); a.domu = domu; a.m = 'utek';
  }
  hyb(a, dt, noc) {
    const S = a.S, r = this.r; a.t -= dt; let v = 0, w = 0;
    if (a.O && a.S.boj && !a.skryt) { let bl = 9, bp = null; for (const p of a.G.lide) { let d = 9; for (const [o, R] of S.R) d = Math.min(d, hyp(a.x + Math.sin(a.ry) * o * a.s - p.x, a.z + Math.cos(a.ry) * o * a.s - p.z) - R * a.s - .22); if (d < bl) { bl = d; bp = p; } } if (bp) { if (bl < (bp.klid ? .25 : S.boj)) this.uhni(a, bp, bl); else if (bl < 4 && a.m === 'stoj' && !S.pt) a.hyC = clamp(wrap(Math.atan2(bp.x - a.x, bp.z - a.z) - a.ry) * .6, -.9, .9); } }
    if (a.t <= 0 || (a.m === 'spi' && !noc && a.t > 6)) this.rozmysli(a, noc); else if (noc && a.m !== 'spi' && a.m !== 'utek' && !a.domu && a.k !== 'kachna' && a.t > 8) a.t = r.range(0, 8);
    if (a.m === 'pase' && a.O && !noc) { a.kr -= dt; if (a.kr < 0) { a.kr = r.range(S.pt ? .8 : 3, S.pt ? 2.4 : 8); const h = a.ry + r.range(-.7, .7), d = S.pt ? r.range(.1, .35) : r.range(.35, .8) * a.s, x = a.x + Math.sin(h) * d, z = a.z + Math.cos(h) * d; a.cil = this.cesta(a, x, z) ? { x, z } : null; if (!a.cil && r() < .5) { const c = this.misto(a, .45, 2.4); if (c) a.cil = c; else if (!S.pt) { a.cou = 1.2; a.couw = r.range(-.8, .8); } } } }
    if (a.cil && a.lez < .06) {
      const dx = a.cil.x - a.x, dz = a.cil.z - a.z, d = hyp(dx, dz), bl = a.m === 'pase', near = d < (S.pt ? .05 : .10); let e = near ? (a.cil.ry != null ? wrap(a.cil.ry - a.ry) : 0) : wrap(Math.atan2(dx, dz) - a.ry); if (near && Math.abs(e) < .06) { a.cil = null; if (a.pak === 'zlab') { a.m = 'pase'; a.pasC = S.pt ? 1 : .72; a.t = r.range(8, 20); a.kr = 99; a.pak = null; } else if (!bl) { a.t = 0; } }
      else { const W = S.w * (a.bez && !bl ? 1.8 : 1), V = S.v[bl ? 0 : a.bez || 0] * a.s * (bl ? .42 : a.pasC > .5 && !S.pt ? .5 : 1); w = clamp(e * 2.4, -W, W); if (!near) v = V * clamp(1.25 - Math.abs(e) * 1.1, 0, 1) * clamp(d * (S.pt ? 6 : 2.2), .25, 1); if (d < .45 && Math.abs(e) > .9 && !near) { v = 0; if (d < .2) { a.cil.x = a.x; a.cil.z = a.z; } } }
    }
    if (a.cou > 0 && a.lez < .06) { a.cou -= dt; v = -.32 * S.v[0] * a.s; w = a.couw * S.w; } { const k = clamp(2.1 - (a.tah || 0) * 1.1); v *= k; w *= k; } a.v += clamp(v - a.v, -dt * 2.4 * a.S.v[1], dt * 1.6 * a.S.v[1]); a.w += clamp(w - a.w, -dt * 6 * S.w, dt * 6 * S.w); if (!a.cil && !(a.cou > 0)) { a.w *= Math.exp(-dt * 9); if (Math.abs(a.v) < .02) a.v = 0; if (Math.abs(a.w) < .01) a.w = 0; }
    if (a.v || a.w) {
      const ry = a.ry + a.w * dt, x = a.x + Math.sin(ry) * a.v * dt, z = a.z + Math.cos(ry) * a.v * dt, t0 = a.O ? this.tisk(a, a.x, a.z, a.ry) : 0, ok = (X, Z, H) => !a.O || a.domu || this.tisk(a, X, Z, H) <= Math.max(t0 - 1e-4, 0) + 1e-4; if (ok(x, z, ry)) { a.x = x; a.z = z; a.ry = ry; a.blok = 0; } else if (a.v && ok(a.x + Math.sin(a.ry) * a.v * dt, a.z + Math.cos(a.ry) * a.v * dt, a.ry)) { a.x += Math.sin(a.ry) * a.v * dt; a.z += Math.cos(a.ry) * a.v * dt; a.w = 0; } else if (a.w && ok(a.x, a.z, ry)) { a.ry = ry; a.v = 0; a.blok += dt * .5; } else { a.v = a.w = 0; a.blok += dt; a.cou = 0; } if (a.blok > .6) { a.blok = 0; if (!S.pt) { a.cou = 1.6; a.couw = r.range(-.5, .5); } a.cil = null; a.t = Math.min(a.t, r.range(.2, 1.5)); if (a.m === 'utek') a.m = 'stoj'; }
    }
    a.beh += ((a.v > S.v[0] * a.s * 1.25 ? 1 : 0) - a.beh) * Math.min(1, dt * 6); if (S.pt && a.k === 'kachna') this.plav(a, dt); else krok(a, a.v, a.w, dt); this.drobnosti(a, dt);
  }
  /** kachna plave: nohy jsou pod vodou a tělo se pohupuje */
  plav(a, dt) { a.jde = 0; postav(a); a.y = a.y0 + .006 * Math.sin(a.dech * 1.7); if (!a.cil && !a.v) a.ry += Math.sin(a.dech * .21) * dt * .12; }
  drobnosti(a, dt) {
    const S = a.S, r = this.r, e = (k, c, q) => { a[k] += (c - a[k]) * Math.min(1, dt * q); }; a.dech += dt * (S.pt ? 3 : 1.5); a.lez = clamp(a.lez + clamp(a.lezC - a.lez, -dt / (S.pt ? .8 : 2.8), dt / (S.pt ? .8 : 2.8)));
    let pc = a.pasC * (1 - a.lez), hy = a.hyC, q = S.pt ? 7 : 1.9; if (a.m === 'pase') { a.kl = (a.kl ?? r.range(1, 3)) - dt; if (S.pt) { if (a.kl < 0) a.kl = r.range(.22, .7) * (r() < .15 ? 4 : 1); const u = a.kl; pc = a.cil ? .15 : u > .9 ? .05 : u < .16 ? 1 : .62; q = 16; } else { if (a.kl < -r.range(2.5, 5)) { a.kl = r.range(7, 16); a.zv = a.kl; } if (a.kl < 0 && !a.cil) { pc *= .25; hy = Math.sin(a.dech * .4) * .5; } else { hy = Math.sin(a.dech * .55 + a.sd * 9) * .22; pc *= .96 + .04 * Math.sin(a.dech * 5); } } } else if (a.m === 'jde' && a.k === 'prase' && a.pasC > .5) hy = Math.sin(a.dech * 1.6) * .25;
    e('pas', pc, q); e('hy', hy + (a.cil ? clamp(a.w * .35, -.4, .4) : 0), S.pt ? 8 : 2); e('hl', a.hlC - .10 * a.beh * (S.pt ? 1 : 0), S.pt ? 6 : 1.6); e('spi', a.spiC * ss(.8, 1, a.lez), .9);
    if (S.pt) { const f = (a.ph * 2) % 1, L = clamp(a.v / a.s / (2 * (a.tempo || 1)), 0, .075), h = f < .72 ? lerp(.5, -.5, f / .72) : lerp(-.5, .5, ss(.72, 1, f)); a.kyv += (h * L * a.jde - a.kyv) * Math.min(1, dt * 30); a.mavT = Math.max(0, a.mavT - dt); e('mav', a.mavT > 0 ? .75 + .6 * Math.sin(a.dech * 13) : 0, 18); a.ocas = 0; return; }
    a.ocT -= dt; if (a.ocT < 0) { a.ocT = r.range(2, 9); a.ocS = r.range(.35, .9) * (r() < .5 ? -1 : 1); a.ocF = 0; } a.ocF = (a.ocF ?? 9) + dt; const oc = a.ocF < 1.6 ? a.ocS * Math.sin(a.ocF * 3.93) * Math.exp(-a.ocF * .5) : 0; e('ocas', oc + .05 * Math.sin(TAU * a.ph) * a.jde + .025 * Math.sin(a.dech * .7), 7); for (const i of [0, 1]) { a.ucT[i] -= dt; if (a.ucT[i] < 0) a.ucT[i] = r.range(1.5, 7); const u = a.ucT[i]; a.ucho[i] = u < .28 ? .5 * Math.sin(u / .28 * Math.PI) : 0; }
  }
  /** po dlouhé době mimo záběr nebo po načtení hry: rovnou podoba, která k hodině patří */
  srovnej(G, noc) { for (const a of G.L) { a.cil = null; a.v = a.w = 0; a.skryt = 0; a.t = 0; a.domu = 0; if (noc && a.O?.noc) { a.x = a.O.noc[0]; a.z = a.O.noc[1]; } else if (!noc && a.O?.noc && a.m === 'spi') { const c = this.misto(a, .6, 3, 0); if (c) { a.x = c.x; a.z = c.z; } } this.rozmysli(a, noc); if (a.cil && this.r() < .7) { a.t = this.r.range(0, 2); a.cil = null; a.m = 'stoj'; } a.lez = a.lezC; a.pas = a.pasC; postav(a); } }
  /** zvíře volně na pastvě pod myší: klik na něj vybere stavbu, ke které patří */
  trefa(ray) { let o = null; const e = ray.origin, d = ray.direction; for (const G of this.sk.values()) if (G.vis && G.P[0]?.volne) { const c = Math.cos(G.ry), s = Math.sin(G.ry); for (const a of G.L) { if (a.skryt) continue; const R = Math.max(.2, a.S.cy * .62) * a.s, x = G.x + a.x * c + a.z * s - e.x, y = G.b.y + a.y + R - e.y, z = G.z - a.x * s + a.z * c - e.z, t = x * d.x + y * d.y + z * d.z; if (t > 0 && hyp(x - d.x * t, y - d.y * t, z - d.z * t) < R * 1.1 && (!o || t < o.t)) o = { b: G.b, t: t - R }; } } return o; }
  // -------------------------------------------------------- každý snímek
  update(dt, hour, V, volni = [], pryc) {
    const C = this.g.cam.position, noc = hour > 20.7 || hour < 5.3, N = []; for (const m of Object.values(this.M)) m.n = 0; let n = 0; this.krm = 0;
    for (const G of this.sk.values()) {
      const b = G.b, d = hyp(b.x - C.x, b.y - C.y, b.z - C.z); G.d = d; const see = V.sees(b.x, b.y + 1, b.z, hyp(b.def.w, b.def.d) * .5 + (G.P[0]?.volne || 0) + 2, 2); G.vis = see; if (d > 230 || !see && d > 60) { G.pauza += dt; continue; } if (G.pauza > 12) this.srovnej(G, noc); G.pauza = 0;
      G.tl -= dt; if (G.tl <= 0 && dt > 0) { G.tl = .15; G.lide.length = 0; const c = Math.cos(b.ry), s = Math.sin(b.ry), R = hyp(b.def.w, b.def.d) * .5 + (G.P[0]?.volne || 0) + 2; for (const p of this.g.people.list) { const x = p.x - b.x, z = p.z - b.z; if (Math.abs(x) < R && Math.abs(z) < R && !(p.in && p.in !== b)) G.lide.push({ x: x * c - z * s, z: x * s + z * c, klid: p.st !== 'walk', sype: p.st !== 'walk' && p.pose === 'feed' && !p.ff }); } }
      const vn = b.open != null || b.def.open; for (let t = dt; t > 1e-5; t -= .06) for (const a of G.L) if (!a.skryt || a.t < .06) this.hyb(a, Math.min(t, .06), noc); else a.t -= Math.min(t, .06);
      let ven = pryc && b.id === 'staje' ? pryc(b) : 0; if (see) for (const a of G.L) if (ven > 0 && a.k === 'kun') ven--; else if (!a.skryt && (!a.uv || vn) && d < (KAM[a.k] || 1e9)) N.push(a);
    }
    for (const a of volni) N.push(a);
    if (N.length > this.H) { let h = this.H; while (h < N.length) h *= 2; this.grow(Math.min(h, 4096)); } const O = this.O;
    for (const a of N) { if (n >= this.H) break; const G = a.G, b = G.b, o = n * TW * 4; if (a.O?.volne) { const c = Math.cos(b.ry), s = Math.sin(b.ry); a.y = this.g.world.H(b.x + a.x * c + a.z * s, b.z - a.x * s + a.z * c) - b.y; } pozice(a, O, o); O.set([...a.b[0], a.sd, ...a.b[1], a.sk, ...a.b[2], 0], o + NB * 12); _l.makeRotationY(a.ry); const e = _l.elements; for (let i = 0; i < 11; i++) e[i] *= a.s; e[12] = a.x; e[13] = a.y; e[14] = a.z; _m.multiplyMatrices(b.m || G.m, _l);
      const w = _m.elements, d = hyp(w[12] - C.x, w[13] - C.y, w[14] - C.z), k = a.k + (d > (DAL[a.k] || 48) ? '~' : ''), m = this.mesh(k, (this.M[k]?.n || 0)), i = m.n++; m.instanceMatrix.array.set(w, i * 16); m.rad.array[i] = n; if (volni.length && a.m0) { a.radek = n; (a.mat ||= new Float32Array(16)).set(w); } n++; }
    this.n = n; for (const m of Object.values(this.M)) { m.count = m.n; m.visible = m.n > 0; if (m.n) { send(m.instanceMatrix, m.n); send(m.rad, m.n); } } if (n) this.tex.value.needsUpdate = true;
  }
}
