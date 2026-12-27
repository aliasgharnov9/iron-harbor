// Your own two hands. They are made here, not loaded: a glove shaped from round forms melted together, with a wrist, a sleeve and 15 finger joints.
// A pose says where the hand is on the gun; the fingers then close by themselves until they touch what they hold.
// Hand space (left hand): wrist at 0, fingers to -Z, back of the hand up (+Y), thumb to +X. The right hand is the same one mirrored.
const JOINT = [ // knuckle, direction, lengths and thickness of index, middle, ring and little finger, then the thumb
  { p: [.0285, .0000, -.094], d: [.10, -.10, -1], l: [.044, .027, .022], r: [.0112, .0100, .0092] }, { p: [.0080, .0035, -.098], d: [.015, -.10, -1], l: [.048, .031, .023], r: [.0114, .0103, .0094] },
  { p: [-.0130, .0020, -.093], d: [-.085, -.10, -1], l: [.044, .029, .022], r: [.0109, .0098, .0090] }, { p: [-.0320, -.0040, -.083], d: [-.21, -.10, -1], l: [.035, .021, .020], r: [.0098, .0088, .0082] },
  { p: [.0200, -.0100, -.022], d: [.62, -.24, -.80], l: [.043, .033, .026], r: [.0160, .0126, .0112] }];
const Hands = {
  L: null, R: null, poses: {}, mix: { L: null, R: null },
  /* ---- shape ---- */
  joints() { // rest places of all joints, and the axis each finger bends round
    this.J = JOINT.map((f, i) => { const d = v3(...f.d).normalize(), P = [v3(...f.p)]; for (const l of f.l) P.push(P.at(-1).clone().addScaledVector(d, l)); const to = i < 4 ? v3(0, -1, 0) : v3(-.78, -.62, -.1), ax = v3().crossVectors(d, to).normalize(); return { P, d, ax, r: f.r }; });
  },
  sdf(x, y, z, info) {
    const J = this.J, cap = (a, b, r1, r2) => { const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, px = x - a.x, py = y - a.y, pz = z - a.z, h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(r1, r2, h); }, mn = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, ell = (cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c); return (k - 1) * Math.min(rx, ry, rz); };
    let palm = 9; for (let i = 0; i < 4; i++) palm = mn(palm, cap(this.root[i], J[i].P[0], .0150, .0122), .016); palm = mn(palm, ell(.022, -.012, -.046, .020, .015, .034), .012); palm = mn(palm, ell(-.024, -.010, -.042, .015, .014, .032), .012);
    const w = Math.hypot(x / .0295, y / .0215) - 1, wr = Math.max(w * .0225, z - .075) + Math.max(0, -z - .002) * .55; palm = mn(palm, wr, .024);
    let f = 9, who = -1, second = 9; for (let i = 0; i < 5; i++) { const { P, r } = J[i]; let d = cap(P[0], P[1], r[0], r[1] * 1.03); d = mn(d, cap(P[1], P[2], r[1] * 1.03, r[2]), .003); d = mn(d, cap(P[2], P[3], r[2], r[2] * .86), .003); for (let q = 1; q < 3; q++) { const g = Math.hypot(x - P[q].x, y - P[q].y, z - P[q].z); d += .0007 * Math.max(0, 1 - Math.abs(g - r[q]) / .006) * Math.sin(((z - P[q].z)) * 1500); } if (d < f) { second = f; f = d; who = i; } else if (d < second) second = d; }
    let d = mn(palm, f, who === 4 ? .015 : .0055), m = 0, k = 0; const over = (q, n) => { const w = smooth(.0011, -.0006, q - d); if (w > .02) { m = n; k = w; } }; // the leather, then what is sewn on it
    if (f - second < 0 && y < 0) d = mn(d, second, .0012);
    // hard knuckle guard with a ridge over every knuckle, soft pads on the backs of the fingers, strap with a buckle round the wrist
    let g = 9; for (let i = 0; i < 4; i++) { const a = J[i].P[0]; g = mn(g, ell(a.x, a.y + .0088, a.z + .004, .0125, .0068, .0155), .005); } over(g, 1); d = mn(d, g, .0016);
    for (let i = 0; i < 4; i++) { const { P, r } = J[i], c = P[0].x * .4 + P[1].x * .6, cy = P[0].y * .4 + P[1].y * .6, cz = P[0].z * .4 + P[1].z * .6, q = ell(c, cy + r[0] * .72, cz, r[0] * .68, .0046, .0125); over(q, 2); d = mn(d, q, .0014); }
    const st = Math.max((Math.hypot(x / .0322, y / .0243) - 1) * .025, Math.abs(z - .010) - .0095); over(st, 3); d = Math.min(d, st); const tab = Math.max(Math.abs(x + .004) - .013, Math.abs(y - .0245) - .0024, Math.abs(z - .010) - .0075) - .001; over(tab, 1); d = Math.min(d, tab);
    if (info) { info.m = m; info.k = k; info.who = who; info.f = f; info.palm = palm; } return d;
  },
  glove() { // surface nets: one point in every small cube the surface passes through, sitting exactly on the surface
    const S = coarse() ? .0034 : .0027, X0 = -.062, Y0 = -.062, Z0 = -.212, nx = Math.ceil(.158 / S), ny = Math.ceil(.104 / S), nz = Math.ceil(.294 / S), D = new Float32Array(nx * ny * nz).fill(9), at = (i, j, k) => i + nx * (j + ny * k), B = 4;
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const d = this.sdf(X0 + (i + 1.5) * S, Y0 + (j + 1.5) * S, Z0 + (k + 1.5) * S); if (Math.abs(d) > S * 4.6) { for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) D[at(a, b, c)] = d; continue; } for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) D[at(a, b, c)] = this.sdf(X0 + a * S, Y0 + b * S, Z0 + c * S); }
    const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = []; const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const c = []; let s = 0; for (let q = 0; q < 8; q++) { const d = D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; c.push(d); if (d < 0) s++; } if (!s || s === 8) continue; let n = 0, x = 0, y = 0, z = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); n++; } id[at(i, j, k)] = P.length / 3; P.push(X0 + (i + x / n) * S, Y0 + (j + y / n) * S, Z0 + (k + z / n) * S); }
    const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = D[at(i, j, k)] < 0; if (s !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s); if (s !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s); if (s !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s); }
    return { P, I };
  },
  // bones: 0 hand, 1-3 index ... 13-15 thumb, 16 forearm
  weigh(p, inf, out) {
    const J = this.J, W = {}; const add = (b, w) => { if (w > .001) W[b] = (W[b] || 0) + w; }, fw = smooth(-.010, .034, p.z); add(16, fw); let rest = 1 - fw; const i = inf.who, { P, d, r } = J[i], q = v3().copy(p).sub(P[0]), t = q.dot(d), L1 = P[1].distanceTo(P[0]), L2 = L1 + P[2].distanceTo(P[1]);
    let on = i < 4 ? smooth(-.009, .010, t) * smooth(.012, .004, inf.f) : smooth(.013, .001, inf.f) * smooth(-.004, .020, t); if (i < 4 && t > .010) on = Math.max(on, smooth(.006, .002, inf.f)); add(0, rest * (1 - on)); rest *= on; const a = smooth(L1 - r[1] * .75, L1 + r[1] * .75, t), b = smooth(L2 - r[2] * .7, L2 + r[2] * .7, t), k = 1 + i * 3; add(k, rest * (1 - a)); add(k + 1, rest * a * (1 - b)); add(k + 2, rest * a * b);
    const e = Object.entries(W).sort((x, y) => y[1] - x[1]).slice(0, 4), s = e.reduce((n, x) => n + x[1], 0); for (let n = 0; n < 4; n++) { out.J.push(e[n] ? +e[n][0] : 0); out.W.push(e[n] ? e[n][1] / s : 0); }
  },
  build() {
    this.joints(); this.root = [[.014, 0, -.010], [.004, .001, -.010], [-.006, 0, -.010], [-.015, -.002, -.010]].map(a => v3(...a)); const { P, I } = this.glove(), N = [], C = [], A = [], o = { J: [], W: [] }, p = v3(), inf = {}, e = .0009, n = P.length / 3, c = new THREE.Color(), K = [0x6b5a3e, 0x17181a, 0x222324, 0x1b1c1d].map(x => new THREE.Color(x)), back = new THREE.Color(0x3c3f34);
    for (let i = 0; i < n; i++) {
      p.fromArray(P, i * 3); const g = v3(this.sdf(p.x + e, p.y, p.z) - this.sdf(p.x - e, p.y, p.z), this.sdf(p.x, p.y + e, p.z) - this.sdf(p.x, p.y - e, p.z), this.sdf(p.x, p.y, p.z + e) - this.sdf(p.x, p.y, p.z - e)).normalize(); N.push(g.x, g.y, g.z); this.sdf(p.x, p.y, p.z, inf); this.weigh(p, inf, o);
      c.copy(K[0]); { const top = smooth(-.05, .18, g.y + (noise3(p.x * 60, p.y * 60, p.z * 60) - .5) * .06), seam = Math.exp(-(((g.y - .06) / .07) ** 2)); c.lerp(back, top); c.multiplyScalar(1 - .42 * seam); const tip = smooth(.030, .0, Math.min(...this.J.map(j => j.P[3].distanceTo(p)))); c.multiplyScalar(1 - .22 * tip); c.multiplyScalar(.80 + .4 * noise3(p.x * 45 + 7, p.y * 45, p.z * 45)); } if (inf.m) c.lerp(K[inf.m], inf.k); if (inf.k < .5) inf.m = 0;
      C.push(c.r, c.g, c.b); A.push(inf.m === 1 ? .72 : inf.m ? .8 : .74, 0, inf.m === 1 ? .12 : inf.m === 2 ? .6 : g.y > .1 ? 1.25 : .7);
    }
    // sleeve: a tube of cloth with a stitched hem and folds that bunch up at the wrist
    const U_ = 56, V_ = 70, b0 = n; const ring = (u, v) => { const a = u / U_ * 6.28318, z = v < 4 ? .031 - (v === 0 ? -.014 : v === 1 ? .001 : v === 2 ? .0045 : .0015) : lerp(.036, .40, (v - 4) / (V_ - 5)), hem = v < 2 ? -.0050 : z < .052 ? .0014 : 0, t = smooth(.03, .30, z), ca = Math.cos(a), sa = Math.sin(a), f = Math.pow(noise3(ca * 1.5 + 5, sa * 1.5, z * 34), 1) - .5, h = noise3(ca * 2.6, sa * 2.6 + 3, z * 60 + ca * 2) - .5, fold = (f * .015 + h * .0055) * smooth(.030, .075, z) * lerp(1.15, .75, t), rx = lerp(.0385, .055, t) + hem + fold, ry = lerp(.0318, .052, t) + hem + fold; return v3(ca * rx, sa * ry - .001 - z * .02, z); };
    for (let v = 0; v < V_; v++) for (let u = 0; u < U_; u++) { const q = ring(u, v), t = v < 4 ? ring(u, v + 1).sub(ring(u, Math.max(0, v - 1))) : ring(u, v + .5).sub(ring(u, v - .5)), s = ring(u + .5, v).sub(ring(u - .5, v)), g = s.cross(t).normalize(); P.push(q.x, q.y, q.z); N.push(g.x, g.y, g.z); const st = v < 2 ? .30 : 1; C.push(st, st, st); A.push(.94, 1, 1); const fw = smooth(-.010, .034, q.z); o.J.push(16, 0, 0, 0); o.W.push(fw, 1 - fw, 0, 0); if (v) { const a = b0 + v * U_ + u, b = b0 + v * U_ + (u + 1) % U_; I.push(a, a - U_, b, b, a - U_, b - U_); } }
    const M = bodyMat([0x74735c, 0x4a4d3a, 0x9a9478]); M.envMapIntensity = .7;
    for (const s of ['L', 'R']) {
      const f = s === 'L' ? 1 : -1, g = new THREE.BufferGeometry(), flip = a => { const b = new Float32Array(a); if (f < 0) for (let i = 0; i < b.length; i += 3) b[i] = -b[i]; return b; }; g.setAttribute('position', new THREE.BufferAttribute(flip(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(flip(N), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(A), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(o.J), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(o.W), 4));
      let ix = I; if (f < 0) { ix = I.slice(); for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
      const B = Array.from({ length: 17 }, () => { const x = new THREE.Bone(); x.matrixAutoUpdate = x.matrixWorldAutoUpdate = false; return x; }), m = new THREE.SkinnedMesh(g, M); m.bindMode = 'detached'; m.bind(new THREE.Skeleton(B, B.map(() => new THREE.Matrix4())), new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; VM.root.add(m); this[s] = { m, B, f, out: { p: v3(), q: new THREE.Quaternion(), a: new Float32Array(20) }, last: null, fade: 0 };
    }
  },
  /* ---- posing ---- */
  // finger angles a: for each finger [sideways, 1st, 2nd, 3rd joint]; writes the 16 hand bones for a left hand standing at 0
  bend(a, M) { const J = this.J; for (let i = 0; i < 5; i++) { const { P, ax } = J[i]; let pm = null; for (let j = 0; j < 3; j++) { const k = i * 3 + j, m = M[k]; _hq.setFromAxisAngle(ax, a[i * 4 + 1 + j]); if (!j) _hq.premultiply(_hr.setFromAxisAngle(i < 4 ? _hy : _hz, a[i * 4])); m.makeRotationFromQuaternion(_hq); _hv.copy(P[j]).applyQuaternion(_hq); m.setPosition(P[j].x - _hv.x, P[j].y - _hv.y, P[j].z - _hv.z); if (pm) m.premultiply(pm); pm = m; } } return M; },
  // c = middle of the thing held, f = wrist to knuckles, s = out of the back of the hand, box = [centre, half size, tilt round x], o: r = palm height, d = how far out on the hand, max/open/fix = finger limits
  pose(side, c, f, s, box, o = {}) {
    const m = side === 'R' ? -1 : 1, F = v3(...f).normalize(), Y = v3(...s); Y.addScaledVector(F, -Y.dot(F)).normalize(); const X = v3().crossVectors(Y, F.clone().negate()), q = new THREE.Quaternion().setFromRotationMatrix(_hm.makeBasis(X, Y, F.clone().negate())), p = v3(...c).addScaledVector(F, -(o.d ?? .080)).addScaledVector(Y, o.r ?? .040), a = new Float32Array(20), [bc, bh, bt = 0] = box, M = this.tmp ||= Array.from({ length: 15 }, () => new THREE.Matrix4()), ct = Math.cos(-bt), st = Math.sin(-bt);
    const dist = w => { let x = Math.abs(w.x - bc[0]) - bh[0], y0 = w.y - bc[1], z0 = w.z - bc[2], y = Math.abs(y0 * ct - z0 * st) - bh[1], z = Math.abs(y0 * st + z0 * ct) - bh[2]; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(0, Math.max(x, y, z)); };
    a[0] = o.spread ?? 0; a[4] = 0; a[8] = 0; a[12] = -(o.spread ?? 0); a[16] = o.opp ?? -.35; const stop = Array.from({ length: 5 }, () => 0), cap = o.max || [1.45, 1.75, 1.2], tc = o.tmax || [.55, .7, .8]; const T = v3();
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) a[i * 4 + 1 + j] = i < 4 ? (o.open ?? 0) : (o.topen ?? -.25) * (j ? 0 : 1);
    for (let n = 0; n < 60; n++) { let moved = false; for (let i = 0; i < 5; i++) for (let j = stop[i]; j < 3; j++) { const lim = i < 4 ? cap[j] : tc[j]; if (a[i * 4 + 1 + j] < lim) { a[i * 4 + 1 + j] += .032 * (i < 4 ? [1, 1.05, .75][j] : 1); moved = true; } } if (!moved) break; this.bend(a, M);
      for (let i = 0; i < 5; i++) for (let j = 2; j >= stop[i]; j--) { const { P, r } = this.J[i]; let hit = false; for (const u of [.35, .7, 1]) { T.lerpVectors(P[j], P[j + 1], u).applyMatrix4(M[i * 3 + j]); T.x *= m; T.applyQuaternion(q).add(p); if (dist(T) < r[j] * .90) { hit = true; break; } } if (hit) { stop[i] = j + 1; break; } } }
    for (const i in o.fix || {}) for (let j = 0; j < 4; j++) if (o.fix[i][j] != null) a[i * 4 + j] = o.fix[i][j]; return { p, q, a };
  },
  // puts one hand where the pose says (already in the eye's space) and turns the forearm back to the elbow
  place(h, elbow) {
    const { B, f, out } = h, M = this.tmp ||= Array.from({ length: 15 }, () => new THREE.Matrix4()); this.bend(out.a, M); _hm.compose(out.p, out.q, _one); B[0].matrixWorld.copy(_hm); for (let i = 0; i < 15; i++) { const w = B[i + 1].matrixWorld.copy(M[i]); if (f < 0) for (const e of [1, 2, 4, 8, 12]) w.elements[e] = -w.elements[e]; w.premultiply(_hm); }
    _hv.set(0, 0, 1).applyQuaternion(out.q); _hu.copy(elbow).sub(out.p).normalize(); _hq.setFromUnitVectors(_hv, _hu); const ang = 2 * Math.acos(clamp(Math.abs(_hq.w))); if (ang > 1.15) _hq.slerp(_hr.identity(), 1 - 1.15 / ang); B[16].matrixWorld.compose(out.p, _hq.multiply(out.q), _one);
  }
};
const _hq = new THREE.Quaternion(), _hr = new THREE.Quaternion(), _hv = new THREE.Vector3(), _hu = new THREE.Vector3(), _hm = new THREE.Matrix4(), _hy = new THREE.Vector3(0, 1, 0), _hz = new THREE.Vector3(0, 0, 1), _one = new THREE.Vector3(1, 1, 1);
