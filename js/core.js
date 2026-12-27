// Shared helpers: maths, geometry building, and a small SDF -> mesh converter
// used for organic shapes (soldiers, gloved hands).
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
let _seed = 7;
const srand = (a = 0, b = 1) => { // seeded: the map is the same every time
  _seed = (_seed + 0x6D2B79F5) | 0; let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a);
};
const mtx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(s, s, s));

const SUN = v3(-0.46, 0.68, -0.57).normalize(); // direction towards the sun
const SUN_COL = new THREE.Color(1.0, 0.92, 0.78);

/* ---------- merged geometry builder ---------- */
class Builder {
  constructor() { this.P = []; this.N = []; this.U = []; this.C = []; }
  add(geo, m, color = 0xffffff, uv = 0.5, swap = false) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, n = g.attributes.normal, c = new THREE.Color(color);
    const a = v3(), b = v3(), nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
    const gc = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i);
      if (m) { a.applyMatrix4(m); b.applyMatrix3(nm).normalize(); }
      this.P.push(a.x, a.y, a.z); this.N.push(b.x, b.y, b.z);
      if (gc) this.C.push(gc.getX(i) * c.r, gc.getY(i) * c.g, gc.getZ(i) * c.b); else this.C.push(c.r, c.g, c.b);
      if (uv === -1) { const u = g.attributes.uv; this.U.push(u.getX(i), u.getY(i)); continue; }
      const X = Math.abs(b.x), Y = Math.abs(b.y), Z = Math.abs(b.z); let s, t;
      if (Y > X && Y > Z) { s = a.x; t = a.z; } else if (X > Z) { s = a.z; t = a.y; } else { s = a.x; t = a.y; }
      if (swap) this.U.push(t * uv, s * uv); else this.U.push(s * uv, t * uv);
    }
    return this;
  }
  geometry(slim = false) { // slim: directions and colours in one byte each, for the big static pieces
    // points that are the same in every way are stored once: the graphics card then has far less to work out
    const g = new THREE.BufferGeometry(), n = this.P.length / 3, src = [[this.P, 3], [this.N, 3], [this.U, 2], [this.C, 3]], D = new Float32Array(n * 11), I = new Int32Array(D.buffer), ix = new Uint32Array(n); let size = 1; while (size < n * 2) size *= 2; const tab = new Int32Array(size).fill(-1); let m = 0;
    for (let i = 0; i < n; i++) {
      let o = m * 11; const s = o; for (const [a, k] of src) for (let q = 0; q < k; q++) D[o++] = Math.round(a[i * k + q] * 32768) / 32768 + 0; let h = 17; for (let q = 0; q < 11; q++) { h = Math.imul(h ^ I[s + q], 0x9E3779B1); h ^= h >>> 15; }
      let p = h & (size - 1); for (; ;) { const e = tab[p]; if (e < 0) { tab[p] = m; ix[i] = m++; break; } let same = true; for (let q = 0; q < 11; q++) if (I[e * 11 + q] !== I[s + q]) { same = false; break; } if (same) { ix[i] = e; break; } p = (p + 1) & (size - 1); }
    }
    let at = 0; for (const [name, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const nr = name === 'normal', by = slim && (nr || name === 'color'), K = by ? 4 : k, a = by ? nr ? new Int8Array(m * 4) : new Uint8Array(m * 4) : new Float32Array(m * k); for (let i = 0; i < m; i++) for (let q = 0; q < k; q++) { const v = D[i * 11 + at + q]; a[i * K + q] = by ? nr ? Math.round(v * 127) : Math.min(255, Math.round(v * 255)) : v; } at += k; g.setAttribute(name, new THREE.BufferAttribute(a, K, by)); }
    g.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(ix) : ix, 1)); g.computeBoundingSphere(); return g;
  }
  mesh(mat, cast = true, recv = true, slim = false) {
    const m = new THREE.Mesh(this.geometry(slim), mat); m.castShadow = cast; m.receiveShadow = recv; return m;
  }
}
const _bc = new Map();
function rbox(w, h, d, r = 0.01, seg = 1) { // rounded box: soft edges catch highlights
  const k = [w, h, d, r, seg].join(); if (!_bc.has(k)) _bc.set(k, new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w * .49, h * .49, d * .49)));
  return _bc.get(k);
}
const cylG = (r1, r2, h, n = 16, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
const tubeZ = (r1, r2, len, n = 18) => cylG(r1, r2, len, n).rotateX(Math.PI / 2); // cylinder along Z
function prof(pts, w, bevel = 0.0015) { // side profile [z,y] extruded across X
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(w - 2 * bevel, 1e-4), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: bevel >= .005 ? 5 : 2, bevelOffset: -bevel });
  g.translate(0, 0, -(w - 2 * bevel) / 2); g.rotateY(-Math.PI / 2); return bevel >= .005 ? soften(g) : g;
}
function soften(g, c = .72) { // round shoulders shade smoothly, real corners stay sharp
  if (g.index) g = g.toNonIndexed(); const P = g.attributes.position, N = g.attributes.normal, M = new Map(), key = i => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`, K = []; for (let i = 0; i < P.count; i++) { const k = K[i] = key(i); (M.get(k) || M.set(k, []).get(k)).push([N.getX(i), N.getY(i), N.getZ(i)]); }
  for (let i = 0; i < P.count; i++) { const n = [N.getX(i), N.getY(i), N.getZ(i)], s = [0, 0, 0]; for (const q of M.get(K[i])) if (q[0] * n[0] + q[1] * n[1] + q[2] * n[2] > c) { s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; } const l = Math.hypot(...s) || 1; (g.userData.n ||= new Float32Array(P.count * 3)).set([s[0] / l, s[1] / l, s[2] / l], i * 3); } N.array.set(g.userData.n); g.userData = {}; return g;
}
function corr(L, H, dep = 0.036, per = 0.28) { // corrugated steel sheet, faces +Z, centred
  const xs = [], n = Math.max(1, Math.round(L / per)), q = L / n;
  for (let i = 0; i < n; i++) { const x = -L / 2 + i * q; xs.push([x, 0], [x + q * .27, 0], [x + q * .5, -dep], [x + q * .77, -dep]); }
  xs.push([L / 2, 0]);
  const P = []; for (let i = 0; i < xs.length - 1; i++) {
    const [a, za] = xs[i], [b, zb] = xs[i + 1], h = H / 2;
    P.push(a, -h, za, b, -h, zb, b, h, zb, a, -h, za, b, h, zb, a, h, za);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return g;
}

/* ---------- signed distance modelling ---------- */
const _h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  return lerp(lerp(lerp(_h3(i, j, k), _h3(i + 1, j, k), a), lerp(_h3(i, j + 1, k), _h3(i + 1, j + 1, k), a), b),
    lerp(lerp(_h3(i, j, k + 1), _h3(i + 1, j, k + 1), a), lerp(_h3(i, j + 1, k + 1), _h3(i + 1, j + 1, k + 1), a), b), c);
}
class SDF {
  constructor() { this.p = []; this.fold = 0; this.foldScale = 18; this.m = 0; this.b = -1; }
  cap(a, b, ra, rb, m = 0, k = .02, bone = -1) { this.p.push({ t: 0, a, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ra, rb, m, k, bone }); return this; }
  ell(c, r, m = 0, k = .02, bone = -1) { this.p.push({ t: 1, c, r, m, k, bone }); return this; }
  box(c, h, r, m = 0, k = .004, bone = -1, rot) {
    const q = rot ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)).invert() : null;
    this.p.push({ t: 2, c, h: h.map(x => Math.max(x - r, .0005)), r, m, k, bone, q: q && new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)).elements }); return this;
  }
  cut(c, h, r = .005) { this.p.push({ t: 2, c, h: h.map(x => x - r), r, sub: 1 }); return this; }
  eval(x, y, z) {
    let D = 1e3, best = 1e3;
    for (const p of this.p) {
      let d;
      if (p.t === 0) {
        const X = x - p.a[0], Y = y - p.a[1], Z = z - p.a[2], e = p.d;
        const h = clamp((X * e[0] + Y * e[1] + Z * e[2]) / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2] + 1e-9));
        d = Math.hypot(X - e[0] * h, Y - e[1] * h, Z - e[2] * h) - (p.ra + (p.rb - p.ra) * h);
      } else if (p.t === 1) {
        const X = x - p.c[0], Y = y - p.c[1], Z = z - p.c[2], r = p.r;
        const k0 = Math.hypot(X / r[0], Y / r[1], Z / r[2]), k1 = Math.hypot(X / (r[0] * r[0]), Y / (r[1] * r[1]), Z / (r[2] * r[2]));
        d = k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
      } else {
        let X = x - p.c[0], Y = y - p.c[1], Z = z - p.c[2];
        if (p.q) { const q = p.q, a = q[0] * X + q[3] * Y + q[6] * Z, b = q[1] * X + q[4] * Y + q[7] * Z; Z = q[2] * X + q[5] * Y + q[8] * Z; X = a; Y = b; }
        X = Math.abs(X) - p.h[0]; Y = Math.abs(Y) - p.h[1]; Z = Math.abs(Z) - p.h[2];
        d = Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - p.r;
      }
      if (p.sub) { D = Math.max(D, -d); best = Math.max(best, -d); continue; }
      if (d < best) { best = d; this.m = p.m; this.b = p.bone; }
      const h = Math.max(p.k - Math.abs(D - d), 0) / p.k; D = Math.min(D, d) - h * h * p.k * .25;
    }
    if (this.fold && this.m === 0 && D < .05) {
      const s = this.foldScale; // cloth wrinkles
      const n = noise3(x * s, y * s * 1.7, z * s) + .5 * noise3(x * s * 2.3 + 9, y * s * 3.4, z * s * 2.3); D += (Math.abs(n - .75) * 2 - .5) * this.fold;
    }
    return D;
  }
  // naive surface nets
  mesh(lo, hi, res, mats) {
    const nx = Math.ceil((hi[0] - lo[0]) / res) + 1, ny = Math.ceil((hi[1] - lo[1]) / res) + 1, nz = Math.ceil((hi[2] - lo[2]) / res) + 1;
    const val = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), B = 6, every = this.p, lists = new Map(), bid = (i, j, k) => ((i / B) | 0) + 4096 * (((j / B) | 0) + 4096 * ((k / B) | 0)), one = new SDF(), pad = res * B * 1.1;
    // in each small block only the shapes that can reach it are worked out
    const only = (x, y, z, c) => every.filter(p => { if (p.sub) return true; one.p = [p]; return one.eval(x, y, z) * (p.t === 1 ? .6 : 1) < c + pad * 2 + p.k + this.fold; });
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const c = this.eval(lo[0] + (i + B / 2) * res, lo[1] + (j + B / 2) * res, lo[2] + (k + B / 2) * res), skip = Math.abs(c) > res * B * 1.35;
      if (!skip) { const cx = lo[0] + (i + B / 2) * res, cy = lo[1] + (j + B / 2) * res, cz = lo[2] + (k + B / 2) * res; lists.set(bid(i, j, k), this.p = only(cx, cy, cz, c)); }
      for (let z = k; z < Math.min(k + B, nz); z++) for (let y = j; y < Math.min(j + B, ny); y++) for (let x = i; x < Math.min(i + B, nx); x++)
        val[id(x, y, z)] = skip ? c : this.eval(lo[0] + x * res, lo[1] + y * res, lo[2] + z * res);
      this.p = every;
    }
    const cell = new Int32Array(val.length).fill(-1), P = [], I = [], from = [];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let sx = 0, sy = 0, sz = 0, n = 0;
      const e = (a, b, c, d, f, g) => { const u = val[id(i + a, j + b, k + c)], w = val[id(i + d, j + f, k + g)]; if ((u < 0) !== (w < 0)) { const t = u / (u - w); sx += a + (d - a) * t; sy += b + (f - b) * t; sz += c + (g - c) * t; n++; } };
      e(0,0,0,1,0,0); e(0,1,0,1,1,0); e(0,0,1,1,0,1); e(0,1,1,1,1,1); e(0,0,0,0,1,0); e(1,0,0,1,1,0); e(0,0,1,0,1,1); e(1,0,1,1,1,1); e(0,0,0,0,0,1); e(1,0,0,1,0,1); e(0,1,0,0,1,1); e(1,1,0,1,1,1);
      if (n) { cell[id(i, j, k)] = P.length / 3; from.push(lists.get(bid(i, j, k)) || every); P.push(lo[0] + (i + sx / n) * res, lo[1] + (j + sy / n) * res, lo[2] + (k + sz / n) * res); }
    }
    const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const u = val[id(i, j, k)] < 0, C = (x, y, z) => cell[id(i + x, j + y, k + z)];
      if (u !== (val[id(i + 1, j, k)] < 0)) quad(C(0,0,0), C(0,-1,0), C(0,-1,-1), C(0,0,-1), u);
      if (u !== (val[id(i, j + 1, k)] < 0)) quad(C(0,0,0), C(0,0,-1), C(-1,0,-1), C(-1,0,0), u);
      if (u !== (val[id(i, j, k + 1)] < 0)) quad(C(0,0,0), C(-1,0,0), C(-1,-1,0), C(0,-1,0), u);
    }
    const n = P.length / 3, N = new Float32Array(n * 3), Col = new Float32Array(n * 3), M = new Float32Array(n * 3), bone = new Int8Array(n), c = new THREE.Color(), e = res * .6;
    for (let i = 0; i < n; i++) {
      let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; this.p = from[i];
      let gx = this.eval(x + e, y, z) - this.eval(x - e, y, z), gy = this.eval(x, y + e, z) - this.eval(x, y - e, z), gz = this.eval(x, y, z + e) - this.eval(x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      const d = clamp(this.eval(x, y, z), -res * .5, res * .5), mt = mats[this.m]; bone[i] = this.b;
      P[i * 3] -= gx * d; P[i * 3 + 1] -= gy * d; P[i * 3 + 2] -= gz * d;
      N.set([gx, gy, gz], i * 3); c.set(mt.c); Col.set([c.r, c.g, c.b], i * 3); M.set([mt.r, mt.camo || 0, mt.weave ?? 1], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(Col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 3)); g.setIndex(I);
    g.computeBoundingSphere(); g.userData.bone = bone; return g;
  }
}
