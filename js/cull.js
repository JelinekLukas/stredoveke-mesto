// Co se vůbec musí kreslit: předměty v záběru kamery a ty, jejichž stín do záběru dopadá.
import * as THREE from 'three';

export class View {
  constructor() { this.P = new Float32Array(24); this.M = new THREE.Matrix4(); this.last = new Float32Array(16); this.F = new THREE.Frustum(); this.D = new THREE.Vector3(0, -2, 0); this.sx = this.sz = 0; this.ver = 0; this.rt = new THREE.Vector3(); this.up = new THREE.Vector3(); this.c = new THREE.Vector3(); this.r = 1e9; }
  /** Přečte kameru a slunce. ver se změní, jen když se záběr nebo stíny opravdu pohnuly. */
  set(cam, sunDir, target, r) {
    cam.updateMatrixWorld(); this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const e = this.M.elements; let ch = 0; for (let i = 0; i < 16; i++) if (Math.abs(e[i] - this.last[i]) > 1e-4 * Math.max(1, Math.abs(e[i]))) { ch = 1; break; }
    if (this.D.distanceToSquared(sunDir) > 1e-4) { ch = 1; this.D.copy(sunDir); const k = 1.25 / Math.max(.07, sunDir.y); this.sx = -sunDir.x * k; this.sz = -sunDir.z * k; this.rt.crossVectors(_y, sunDir).normalize(); this.up.crossVectors(sunDir, this.rt); }
    if (Math.abs(r - this.r) > .5 || this.c.distanceToSquared(target) > 9) { ch = 1; this.r = r; this.c.copy(target); } if (!ch) return; this.last.set(e); this.F.setFromProjectionMatrix(this.M); this.F.planes.forEach((p, i) => { this.P[i * 4] = p.normal.x; this.P[i * 4 + 1] = p.normal.y; this.P[i * 4 + 2] = p.normal.z; this.P[i * 4 + 3] = p.constant; }); this.ver++;
  }
  /** je vidět koule o poloměru r, nebo stín předmětu vysokého h? */
  sees(x, y, z, r, h) { const P = this.P, a = Math.min(160, h * Math.hypot(this.sx, this.sz)), q = Math.hypot(this.sx, this.sz) || 1, u = this.sx / q * a, v = this.sz / q * a; for (let i = 0; i < 24; i += 4) { const d = P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3], s = P[i] * u + P[i + 2] * v; if ((s > 0 ? d + s : d) < -r) return false; } return true; }
  /** leží místo v oblasti, kterou pokrývá stínová mapa? */
  shade(x, y, z, m) { const a = x - this.c.x, b = y - this.c.y, c = z - this.c.z, r = this.r + m; return Math.abs(a * this.rt.x + b * this.rt.y + c * this.rt.z) < r && Math.abs(a * this.up.x + b * this.up.y + c * this.up.z) < r; }
}
const _y = new THREE.Vector3(0, 1, 0);
/** pošle do grafické karty jen použitou část pole */
export const send = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; };
