// Snímek modelu mimo obrazovku: obrázky na kartách staveb a živý náhled v návrháři věže.
import * as THREE from 'three';
import { G } from './mats.js';

let S = null; const RT = new Map();
/** Vyfotí skupinu grp do obrázku W×H. o.dir = směr ke kameře, o.k = vzdálenost v násobcích poloměru, o.box = na co se dívat, o.ss = kolikrát jemněji kreslit */
export function vyfot(g, grp, W, H, o = {}) {
  if (!S) { S = new THREE.Scene(); S.environmentIntensity = 1; const l = S.svetlo = new THREE.DirectionalLight(0xfff0dc, 4.2); l.position.set(-3, 5, 4); S.add(l); S.cam = new THREE.PerspectiveCamera(24, 1, 1, 400); }
  const r = g.r, ss = o.ss || 2, key = W * ss + 'x' + H * ss; let rt = RT.get(key); if (!rt) { if (RT.size > 6) { const [k, t] = RT.entries().next().value; t.dispose(); RT.delete(k); } RT.set(key, rt = new THREE.WebGLRenderTarget(W * ss, H * ss, { type: THREE.HalfFloatType })); }
  S.environment = g.scene.environment; S.add(grp); let bx = o.box; if (!bx) { bx = new THREE.Box3().setFromObject(grp); bx.min.y = Math.max(bx.min.y, 0); } const c = bx.getCenter(new THREE.Vector3()), R = bx.getSize(new THREE.Vector3()).length() / 2 * (o.k || 3.9), d = o.dir || [.55, .42, .85], C = S.cam; C.aspect = W / H; C.updateProjectionMatrix(); C.position.set(c.x + d[0] * R, c.y + d[1] * R, c.z + d[2] * R); C.lookAt(c); C.updateMatrixWorld();
  const y = o.yaw || 0; S.svetlo.position.set(-3 * Math.cos(y) + 4 * Math.sin(y), 5, 3 * Math.sin(y) + 4 * Math.cos(y)); // při otáčení svítí světlo pořád zpoza hráče
  const fc = G.uFogDen.value, sn = G.uSnow.value; G.uFogDen.value = G.uSnow.value = 0; const cl = new THREE.Color(); r.getClearColor(cl); const ca = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(rt); r.clear(); r.render(S, C); const b = new Uint16Array(W * H * ss * ss * 4); r.readRenderTargetPixels(rt, 0, 0, W * ss, H * ss, b); r.setRenderTarget(null); r.setClearColor(cl, ca); G.uFogDen.value = fc; G.uSnow.value = sn; S.remove(grp);
  const im = new ImageData(W, H), f = THREE.DataUtils.fromHalfFloat, n = ss * ss, q = [0, 0, 0, 0]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { q[0] = q[1] = q[2] = q[3] = 0; for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { const k = (((H - 1 - y) * ss + j) * W * ss + x * ss + i) * 4; for (let e = 0; e < 4; e++) q[e] += f(b[k + e]) / n; } const t = (y * W + x) * 4, a = Math.min(1, q[3]); for (let k = 0; k < 3; k++) { const v = (a ? q[k] / a : 0) * .8, e = v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14); im.data[t + k] = 255 * Math.pow(Math.min(1, e), 1 / 2.2); } im.data[t + 3] = a * 255; } return im;
}
