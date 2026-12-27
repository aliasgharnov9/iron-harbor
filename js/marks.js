// What bullets and blades leave behind. Each material breaks in its own way: plaster bursts and shows the raw coat,
// wood splinters along the grain, metal is punched through with a bright rim, cloth tears. The marks have real depth.
const Marks = {
  N: 420, i: 0, n: 0,
  // cells of the sheet: which pictures belong to which material
  hole: { concrete: [0, 1, 2, 3], wood: [4, 5], metal: [6, 7], ground: [8, 9], sand: [10, 11] }, cut: { concrete: 12, ground: 12, wood: 13, metal: 14, sand: 15 },
  size: { concrete: [.17, .30], wood: [.12, .18], metal: [.07, .10], ground: [.16, .26], sand: [.08, .12] },
  sheet() {
    const C = 160, W = C * 4, A = new Uint8ClampedArray(W * W * 4), H = new Float32Array(W * W), G = new Uint8ClampedArray(W * W * 4), nz = (x, y, s) => noise3(x + 40, y + 40, s), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    for (let c = 0; c < 16; c++) for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
      const u = (i + .5) / C * 2 - 1, v = (j + .5) / C * 2 - 1, q = (Math.floor(c / 4) * C + j) * W + (c % 4) * C + i, s = c * 13.7, t = Math.atan2(v, u), r = Math.hypot(u, v), rim = nz(Math.cos(t) * 1.7, Math.sin(t) * 1.7, s), jag = nz(Math.cos(t) * 5, Math.sin(t) * 5, s + 3), f = nz(u * 11, v * 11, s + 5), g = nz(u * 28, v * 28, s + 7), edge = smooth(1, .9, Math.max(Math.abs(u), Math.abs(v))); let col = [0, 0, 0], a = 0, h = 0;
      if (c < 4 || c === 8 || c === 9) { // plaster or stone: a ragged burst, the raw coat inside, a deep hole, hair cracks and a ring of dust
        const st = c > 7, R = (st ? .50 : .60) * (.62 + .75 * rim) * (.80 + .42 * jag), k = r / R, in1 = smooth(1.04, .95, k), core = smooth(.155, .10, r * (1 + .5 * (f - .5))), raw = st ? [150, 141, 126] : [206, 197, 180], deep = st ? [84, 78, 70] : [142, 124, 104];
        col = mix(mix(deep, raw, smooth(.35, .92, k + (f - .5) * .5)), [74, 66, 58], smooth(.42, .22, r * (1 + .6 * (g - .5))) * .75).map(x => x * (.74 + .5 * g)); a = in1; h = in1 * (-.55 * smooth(1.05, .45, k + (f - .5) * .35)) + (g - .5) * .10 * in1 - core * .9; col = mix(col, [9, 8, 7], core);
        const n = 5 + c % 3, sp = (t / 6.2832 + .5) * n, cr = Math.abs(((sp + (nz(r * 4, Math.floor(sp), s) - .5) * .7) % 1 + 1) % 1 - .5) / n * r * 6.28, len = .55 + .38 * nz(Math.floor(sp), 3.3, s), ck = smooth(.018, .004, cr) * smooth(len, len - .2, r) * smooth(R * .8, R * 1.05, r) * (Math.floor(sp) % 2 ? .4 : .9); if (ck > .02 && in1 < .9) { col = mix([38, 34, 30], col, in1); a = Math.max(a, ck); h -= ck * .25; }
        const du = smooth(.95, .35, r + (f - .5) * .5) * (1 - in1) * .30; if (du > a) { col = [122, 112, 98]; a = du; }
      } else if (c < 6) { // wood: a dark hole and long pale splinters along the grain
        const w = Math.abs(u) * (2.0 - 1.2 * smooth(0, .8, Math.abs(v))), g1 = nz(u * 22, v * 1.6, s), k = Math.hypot(w, v * (1.0 + .5 * rim)), R = .74 * (.45 + 1.1 * g1), in1 = smooth(R * 1.1, R * .9, k), core = smooth(.20, .13, r * (1 + .4 * (f - .5))); col = mix([120, 80, 46], [206, 164, 112], smooth(.3, .7, g1)).map(x => x * (.75 + .5 * nz(u * 40, v * 3, s))); a = in1; h = in1 * (-.45 + .5 * (g1 - .5)) - core; col = mix(col, [10, 7, 5], core); const du = smooth(.55, .2, r) * .55 * (1 - in1); if (du > a) { col = [26, 18, 12]; a = du; }
      } else if (c < 8) { // metal: a clean dark hole, a bright torn lip, a shallow dent and burnt paint
        const R = .34 * (.92 + .22 * jag), core = smooth(R, R - .06, r), lip = smooth(.17, .02, Math.abs(r - R - .07) - .03 * jag), dent = smooth(.95, .3, r); col = mix([52, 48, 45], [198, 200, 204], lip * (.55 + .6 * g)); a = Math.max(lip, dent * .55 * (.5 + f)); h = lip * .45 - dent * .30 - core; col = mix(col, [6, 6, 6], core); a = Math.max(a, core);
      } else if (c < 12) { // sandbags and cloth: a small tear with loose threads
        const x = u * Math.cos(s) + v * Math.sin(s), y = v * Math.cos(s) - u * Math.sin(s), R = .5 * (.7 + .6 * jag), k = Math.hypot(x, y * 1.9) / R, in1 = smooth(1.05, .8, k); col = mix([18, 14, 9], [168, 146, 108], smooth(.5, 1, k)); a = in1; h = -in1 * .5;
      } else { // a knife: the cut runs along u, deep where the blade went in and shallow where it left
        const P = [[[214, 206, 190], [58, 51, 44], .20, .5], [[212, 172, 120], [44, 27, 15], .13, .7], [[226, 229, 232], [92, 92, 92], .055, .16], [[176, 156, 118], [16, 12, 8], .12, .6]][c - 12], bend = .10 * u * u - .05 + (nz(u * 2.2, 1, s) - .5) * .10, x = (u + 1) / 2, d = Math.abs(v - bend), wd = P[2] * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(x * 1.03), .72))), .75), chip = c === 12 ? 1 + 1.7 * Math.max(0, nz(u * 9, v > bend ? 2 : 5, s) - .42) * 2 : 1 + .6 * (nz(u * 14, v > bend ? 2 : 5, s) - .4), W1 = wd * chip, in1 = W1 > .004 ? smooth(W1, W1 * .72, d) : 0, core = W1 > .004 ? smooth(wd * .42, wd * .16, d) : 0;
        col = mix(P[0], P[1], core).map(v => v * (.8 + .4 * g)); a = in1; h = -in1 * P[3] * .55 - core * P[3]; if (c === 14) { const d2 = Math.abs(v - bend - .14 - .03 * u), s2 = smooth(.022, .006, d2) * smooth(.1, .3, x) * smooth(.8, .6, x) * .7; if (s2 > a) { a = s2; col = P[0]; } } else { const du = smooth(W1 * 2.6 + .04, W1, d) * smooth(0, .15, x) * smooth(1, .85, x) * .28 * (1 - in1); if (du > a) { a = du; col = [120, 110, 96]; } }
      }
      H[q] = h * edge; A[q * 4] = col[0]; A[q * 4 + 1] = col[1]; A[q * 4 + 2] = col[2]; A[q * 4 + 3] = 255 * clamp(a) * edge;
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const q = y * W + x, dx = (H[y * W + Math.min(W - 1, x + 1)] - H[y * W + Math.max(0, x - 1)]) * 5.5, dy = (H[Math.min(W - 1, y + 1) * W + x] - H[Math.max(0, y - 1) * W + x]) * 5.5, l = Math.hypot(dx, dy, 1); G[q * 4] = 127.5 - dx / l * 127.5; G[q * 4 + 1] = 127.5 - dy / l * 127.5; G[q * 4 + 2] = 127.5 + 127.5 / l; G[q * 4 + 3] = 255; }
    const tex = (D, srgb) => { const t = new THREE.DataTexture(D, W, W, THREE.RGBAFormat); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }; return { map: tex(A, true), normalMap: tex(G) };
  },
  init() {
    TEX.marks = this.sheet(); const m = mat({ tex: 'marks', kind: 'decal', rough: .95, metal: 0, matt: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); m.vertexColors = false; const base = m.onBeforeCompile;
    m.onBeforeCompile = s => { base(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float iCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\n { vec2 k=(clamp(uv,.012,.988)+vec2(mod(iCell,4.),floor(iCell/4.)))*.25; vMapUv=k; vNormalMapUv=k; }'); }; m.customProgramCacheKey = () => 'marks';
    const g = new THREE.PlaneGeometry(1, 1); this.cell = new THREE.InstancedBufferAttribute(new Float32Array(this.N), 1); g.setAttribute('iCell', this.cell); const o = this.mesh = new THREE.InstancedMesh(g, m, this.N); o.count = 0; o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 2; scene.add(o);
  },
  clear() { this.i = this.n = 0; if (this.mesh) this.mesh.count = 0; },
  put(p, n, x, w, h, cell) { // x: which way the picture's width runs
    const X = x.clone().addScaledVector(n, -x.dot(n)); if (X.lengthSq() < 1e-6) X.set(1, 0, 0).cross(n); X.normalize(); const Y = v3().crossVectors(n, X), k = this.i++ % this.N, m = new THREE.Matrix4().makeBasis(X.multiplyScalar(w), Y.multiplyScalar(h), n.clone()).setPosition(p.x + n.x * (.003 + k % 7 * .0004), p.y + n.y * (.003 + k % 7 * .0004), p.z + n.z * (.003 + k % 7 * .0004));
    this.mesh.setMatrixAt(k, m); this.cell.array[k] = cell; this.cell.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true; this.mesh.count = this.n = Math.min(this.N, Math.max(this.n, k + 1));
  },
  // The game stops bullets with plain boxes, but a scooter or a truck is not a box. Every small thing keeps a list of the triangles you really see, so a mark sits on its true surface.
  learn(root, list) {
    const S = list.filter(b => !b.barrel && b.mat !== 'ground' && Math.max(b.x1 - b.x0, b.z1 - b.z0) < 9 && (b.mat !== 'concrete' || (Math.max(b.x1 - b.x0, b.z1 - b.z0) < 5 && b.y1 - b.y0 < 4.5))), E = .16, skip = new Set([M.leaf, M.glass, M.water, M.lamp, M.soot]), grid = new Map(), out = S.map(() => []), key = (x, z) => (x + 512) * 1024 + z + 512, cell = v => Math.floor(v / 2);
    S.forEach((b, i) => { for (let x = cell(b.x0 - E); x <= cell(b.x1 + E); x++) for (let z = cell(b.z0 - E); z <= cell(b.z1 + E); z++) { const k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
    root.updateMatrixWorld(true); const m = new THREE.Matrix4(), v = v3(), seen = new Int32Array(S.length); let n = 0;
    root.traverse(o => {
      if (!o.isMesh || !o.geometry || skip.has(o.material)) return; const g = o.geometry, P = g.attributes.position, I = g.index, T = I ? I.count : P.count, W = new Float32Array(P.count * 3);
      for (let c = 0; c < (o.isInstancedMesh ? o.count : 1); c++) {
        m.copy(o.matrixWorld); if (o.isInstancedMesh) { const q = new THREE.Matrix4(); o.getMatrixAt(c, q); m.multiply(q); } for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
        for (let i = 0; i < T; i += 3) {
          const a = (I ? I.getX(i) : i) * 3, b = (I ? I.getX(i + 1) : i + 1) * 3, d = (I ? I.getX(i + 2) : i + 2) * 3, x0 = Math.min(W[a], W[b], W[d]), x1 = Math.max(W[a], W[b], W[d]), z0 = Math.min(W[a + 2], W[b + 2], W[d + 2]), z1 = Math.max(W[a + 2], W[b + 2], W[d + 2]); if (x1 - x0 > 60 || z1 - z0 > 60) continue; const y0 = Math.min(W[a + 1], W[b + 1], W[d + 1]), y1 = Math.max(W[a + 1], W[b + 1], W[d + 1]); n++;
          for (let X = cell(x0); X <= cell(x1); X++) for (let Z = cell(z0); Z <= cell(z1); Z++) { const L = grid.get(key(X, Z)); if (L) for (const k of L) { const q = S[k]; if (seen[k] === n || x1 < q.x0 - E || x0 > q.x1 + E || z1 < q.z0 - E || z0 > q.z1 + E || y1 < q.y0 - E || y0 > q.y1 + E) continue; seen[k] = n; const t = out[k]; for (const e of [a, b, d]) t.push(W[e], W[e + 1], W[e + 2]); } }
        }
      }
    });
    S.forEach((b, i) => { const T = b.tri = new Float32Array(out[i]), K = this.K, n = Math.ceil(T.length / K), Q = b.blk = new Float32Array(n * 6); // blocks of triangles that lie close together, each with its bounds
      for (let k = 0; k < n; k++) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let j = k * K, e = Math.min(T.length, j + K); j < e; j++) { const a = j % 3; if (T[j] < lo[a]) lo[a] = T[j]; if (T[j] > hi[a]) hi[a] = T[j]; } Q.set([...lo, ...hi], k * 6); } });
  },
  K: 9 * 24,
  // the first visible triangle of this thing along the line, seen from either side
  touch(b, o, d, max) {
    const T = b.tri, Q = b.blk, K = this.K, ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9); let best = max, at = -1;
    for (let k = 0, c = 0; c < Q.length; k += K, c += 6) {
      const a0 = (Q[c] - o.x) * ix, a1 = (Q[c + 3] - o.x) * ix, b0 = (Q[c + 1] - o.y) * iy, b1 = (Q[c + 4] - o.y) * iy, c0 = (Q[c + 2] - o.z) * iz, c1 = (Q[c + 5] - o.z) * iz, near = Math.max(Math.min(a0, a1), Math.min(b0, b1), Math.min(c0, c1)), out = Math.min(Math.max(a0, a1), Math.max(b0, b1), Math.max(c0, c1)); if (out < 0 || near > out + 1e-5 || near > best) continue;
      for (let i = k, e = Math.min(T.length, k + K); i < e; i += 9) {
      const ax = T[i], ay = T[i + 1], az = T[i + 2], ex = T[i + 3] - ax, ey = T[i + 4] - ay, ez = T[i + 5] - az, fx = T[i + 6] - ax, fy = T[i + 7] - ay, fz = T[i + 8] - az, px = d.y * fz - d.z * fy, py = d.z * fx - d.x * fz, pz = d.x * fy - d.y * fx, det = ex * px + ey * py + ez * pz; if (det > -1e-9 && det < 1e-9) continue;
      const sx = o.x - ax, sy = o.y - ay, sz = o.z - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, w = (d.x * qx + d.y * qy + d.z * qz) / det; if (w < 0 || u + w > 1) continue; const t = (fx * qx + fy * qy + fz * qz) / det; if (t > 0 && t < best) { best = t; at = i; }
    } }
    if (at < 0) return null; const e = v3(T[at + 3] - T[at], T[at + 4] - T[at + 1], T[at + 5] - T[at + 2]), f = v3(T[at + 6] - T[at], T[at + 7] - T[at + 1], T[at + 8] - T[at + 2]), n = e.cross(f).normalize(); if (n.dot(d) > 0) n.negate(); return { t: best, p: o.clone().addScaledVector(d, best), nx: n.x, ny: n.y, nz: n.z, box: b, mat: b.mat };
  },
  // the same line as the game's own, but it ends on what you see
  cast(o, d, reach) { const h = rayWorld(o.x, o.y, o.z, d.x, d.y, d.z, reach); return !h ? null : h.box?.tri ? this.touch(h.box, o, d, reach + .3) : { ...h }; },
  // is there still wall under this point? a mark never hangs over a corner
  on(p, n, x, y, r, box) { if (box?.tri) { const d = n.clone().negate(); for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (!this.touch(box, p.clone().addScaledVector(n, .03).addScaledVector(x, a).addScaledVector(y, b), d, .045)) return false; return true; } for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const h = rayWorld(p.x + n.x * .05 + x.x * a + y.x * b, p.y + n.y * .05 + x.y * a + y.y * b, p.z + n.z * .05 + x.z * a + y.z * b, -n.x, -n.y, -n.z, .08); if (!h) return false; } return true; },
  bullet(p, n, m, box, d) { // d: the way the bullet flew
    if (box?.tri) { d = d || n.clone().negate(); const h = this.touch(box, p.clone().addScaledVector(d, -.16), d, 1.6); if (!h) return; p = h.p; n = v3(h.nx, h.ny, h.nz); }
    const c = this.hole[m] || this.hole.concrete, S = this.size[m] || this.size.concrete, up = Math.abs(n.y) > .8 ? v3(1, 0, 0) : v3(0, 1, 0), x = v3().crossVectors(up, n).normalize(), y = v3().crossVectors(n, x); let s = rand(...S); for (let k = 0; k < 4 && !this.on(p, n, x, y, s * .36, box); k++) s *= .62;
    if (m !== 'wood') { const a = rand(0, 6.283), q = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); x.copy(q); } this.put(p, n, x, s, s, c[Math.floor(rand(0, c.length))]);
  },
  // from a to b on the wall, the way the blade went
  knife(a, b, n, m, stab) { const d = b.clone().sub(a), L = d.length(), c = this.cut[m] ?? 12, wide = m === 'metal' ? .085 : stab ? .075 : m === 'wood' ? .10 : .135; this.put(a.clone().addScaledVector(d, .5), n, d, Math.max(L, .07) * 1.04, wide, c); },
  // a swing seen from the eye: finds where the blade enters and leaves the wall; both ends must lie on the same face
  swing(o, d, reach, side, stab) {
    const h = this.cast(o, d, reach); if (!h || h.box?.barrel) return null; const n = v3(h.nx, h.ny, h.nz), R = v3().crossVectors(d, v3(0, 1, 0)).normalize(), U1 = v3().crossVectors(R, d); if (stab) { this.knife(h.p.clone().addScaledVector(U1, .045), h.p.clone().addScaledVector(U1, -.045), n, h.mat, true); return h; }
    const sl = rand(.22, .5) * side, w = v3().addScaledVector(R, side).addScaledVector(U1, -Math.abs(sl)); for (let half = rand(.17, .25); half > .03; half *= .6) { const E = [-1, 1].map(k => { const q = h.p.clone().addScaledVector(w, k * half).sub(o), l = q.length(); q.divideScalar(l); const e = this.cast(o, q, l * 1.35); return e && e.nx * n.x + e.ny * n.y + e.nz * n.z > .98 && Math.abs((e.p.x - h.p.x) * n.x + (e.p.y - h.p.y) * n.y + (e.p.z - h.p.z) * n.z) < .01 ? e.p : null; }); if (E[0] && E[1] && E[0].distanceTo(E[1]) < .75) { this.knife(E[0], E[1], n, h.mat); return h; } }
    this.knife(h.p.clone().addScaledVector(R, .03), h.p.clone().addScaledVector(R, -.03), n, h.mat, true); return h;
  },
};
