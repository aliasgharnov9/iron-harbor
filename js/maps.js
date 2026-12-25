// Maps: the port (survival, free-for-all) and Solana, a sunny coastal town built for two teams.
// Solana is the same after half a turn, so both teams get an equal map. Team 0 starts at +z, team 1 at -z.
const MAPS = { solana: { build: buildSolana, seed: [0, 40], gr: [.42, .35, .27] }, port: { build: buildWorld, seed: [0, 44], gr: [.15, .145, .14], wet: true } }; let MAP = null;
const BASE_Z = 33.5; // the line in front of each team's base
async function setMap(name, step = async () => { }) {
  const m = MAPS[name]; if (MAP === m) return;
  if (!m.root) {
    if (MAP) MAP.root.visible = false; boxes.length = barrels.length = 0; _seed = 7; const old = new Set(scene.children); groups.forEach(g => B[g] = new Builder()); m.build(); m.root = new THREE.Group(); for (const c of scene.children.filter(c => !old.has(c))) m.root.add(c); scene.add(m.root);
    m.ground = ground; m.boxes = boxes.slice(); m.barrels = barrels.slice(); m.mark = U.tMark.value; MAP = m; await bakeGI(step); m.gi = [U.giT.value, U.giO.value, U.giS.value];
  }
  useMap(name);
}
function useMap(name) {
  const m = MAPS[name]; for (const k in MAPS) if (MAPS[k].root) MAPS[k].root.visible = MAPS[k] === m; MAP = m; boxes.length = 0; boxes.push(...m.boxes); barrels.length = 0; barrels.push(...m.barrels);
  ground = m.ground; U.tMark.value = m.mark; [U.giT.value, U.giO.value, U.giS.value] = m.gi; if (FX.dm) { FX.di = 0; FX.dm.count = 0; } roomLights.forEach((l, i) => l.position.set(...m.lights[i])); buildNav();
}
const roomLights = [];
function buildLight() { // one sun and two room lights, shared by both maps so nothing has to be recompiled
  sun = new THREE.DirectionalLight(SUN_COL, 4.6); window.sun = sun; sun.position.copy(SUN).multiplyScalar(120); sun.castShadow = true; const s = sun.shadow.camera; s.left = -70; s.right = 70; s.top = 66; s.bottom = -66; s.near = 10; s.far = 230; sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; scene.add(sun, sun.target);
  for (let i = 0; i < 2; i++) { const p = new THREE.PointLight(0xffe6c4, 120, 24, 2); roomLights.push(p); scene.add(p); }
}

/* ---------- town pieces ---------- */
const COOL = [0x2f86c9, 0x3fb5ad, 0xf4f0e6, 0x6cc3e0, 0x3b63b8, 0x8fd6c2], WARM = [0xe4573d, 0xf2a02e, 0xf7e2bd, 0xee8262, 0xd8456a, 0xf5c944], SHUT = [0x1f5fa8, 0x15807a, 0xc23a2a, 0xe08a1e, 0x2f8a4a, 0x7a3f9a];
const bx3 = (w, h, d) => new THREE.BoxGeometry(w, h, d), sp = a => a[Math.floor(srand(0, a.length))];
function wallP(x0, z0, x1, z1, y0, y1, c) { const w = x1 - x0, h = y1 - y0, d = z1 - z0; B.plaster.add(rbox(w, h, d, .03), mtx((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, .25); solid((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, h, d, c, 'concrete'); }
function awning(m, y, w, d, c) { const n = Math.max(3, Math.round(w / .42)) | 1, q = w / n; for (let i = 0; i < n; i++) { const k = m.clone().multiply(mtx(-w / 2 + (i + .5) * q, y, 0)), col = i % 2 ? 0xfaf6ec : c; B.cloth.add(bx3(q, .03, d * 1.07), k.clone().multiply(mtx(0, -d * .18, d / 2, .36, 0, 0)), col, 1); B.cloth.add(bx3(q, .22, .025), k.clone().multiply(mtx(0, -d * .36 - .11, d)), col, 1); } }
let _bush; function bush(x, y, z, r, c = 0x3f9a3a, fl) {
  if (!_bush) { _bush = new THREE.IcosahedronGeometry(1, 2); const p = _bush.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = .78 + .5 * noise3(X * 3 + 5, Y * 3 + 5, Z * 3 + 5); p.setXYZ(i, X * k, Y * k, Z * k); _bush.attributes.normal.setXYZ(i, X, Y, Z); } }
  B.leaf.add(_bush, mtx(x, y, z, 0, srand(0, 6), 0, r), new THREE.Color(c).multiplyScalar(srand(.75, 1.15))); if (fl) for (let i = 0; i < 9; i++) { const a = srand(0, 6.28), e = srand(.1, 1.3); B.leaf.add(new THREE.OctahedronGeometry(r * .17), mtx(x + Math.cos(a) * Math.cos(e) * r * .95, y + Math.sin(e) * r * .95, z + Math.sin(a) * Math.cos(e) * r * .95, srand(0, 3), srand(0, 3)), fl); }
}
function house(x0, z0, x1, z1, h, col, { y = 0, f = '', shut = sp(SHUT), shop = 0 } = {}) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, C = new THREE.Color(col); B.plaster.add(rbox(w, h - y, d, .04), mtx(cx, (h + y) / 2, cz), C, .25); if (!y) B.plaster.add(bx3(w + .1, .75, d + .1), mtx(cx, .375, cz), C.clone().multiplyScalar(.55), .25);
  B.plaster.add(rbox(w + .34, .24, d + .34, .03), mtx(cx, h - .1, cz), 0xf7f2e6, .25); B.plaster.add(rbox(w + .6, .14, d + .6, .03), mtx(cx, h + .08, cz), 0xc4552e, .4); B.plaster.add(rbox(.8, 1.1, .8, .03), mtx(cx + srand(-.3, .3) * w, h + .6, cz + srand(-.3, .3) * d), C.clone().multiplyScalar(.85), .25); solid(cx, (h + y) / 2, cz, w, h - y, d, col, 'concrete');
  for (const k of f) { // windows, doors and awnings on the sides people can see; local +z points outwards
    const X = k === 'e' || k === 'w', L = X ? d : w, m0 = k === 's' ? mtx(cx, 0, z1) : k === 'n' ? mtx(cx, 0, z0, 0, Math.PI, 0) : k === 'e' ? mtx(x1, 0, cz, 0, Math.PI / 2, 0) : mtx(x0, 0, cz, 0, -Math.PI / 2, 0), n = Math.max(1, Math.floor(L / 2.7)), q = L / n, door = Math.floor(srand(0, n)), at = (X, Y, Z, rx = 0) => m0.clone().multiply(mtx(X, Y, Z, rx));
    for (let i = 0; i < n; i++) for (let fl = y ? 1 : 0; 1.75 + fl * 2.9 < h - .9; fl++) {
      const X = -L / 2 + (i + .5) * q, Y = 1.75 + fl * 2.9; if (!fl && i === door) { B.wood.add(bx3(1.15, 2.3, .09), at(X, 1.15, .03), shut, .8); B.plaster.add(bx3(1.45, .16, .14), at(X, 2.4, .04), 0xf7f2e6); for (const s of [-1, 1]) B.plaster.add(bx3(.15, 2.35, .14), at(X + s * .66, 1.17, .04), 0xf7f2e6); B.steel.add(new THREE.SphereGeometry(.045, 8, 6), at(X + .42, 1.1, .1), 0xe0b64a); continue; }
      B.plaster.add(bx3(1.16, 1.42, .1), at(X, Y, .02), 0xf7f2e6); B.glass.add(bx3(.96, 1.22, .11), at(X, Y, .025), 0x2a5670); B.plaster.add(bx3(.05, 1.22, .13), at(X, Y, .025), 0xf7f2e6); B.plaster.add(bx3(1.34, .09, .24), at(X, Y - .74, .1), 0xf7f2e6); if (q > 2.3) for (const s of [-1, 1]) { B.wood.add(bx3(.46, 1.36, .05), at(X + s * .84, Y, .045), shut, .8); }
      if (fl && srand() > .55) { const v = v3(X, Y - .62, .24).applyMatrix4(m0); B.wood.add(bx3(1.1, .2, .24), at(X, Y - .68, .22), 0x9a5a34, .8); for (const o of [-.32, 0, .32]) { const v = v3(X + o, Y - .5, .24).applyMatrix4(m0); bush(v.x, v.y, v.z, .19, 0x3f9a3a, sp([0xff5a8a, 0xffd23a, 0xff7a3a, 0xf4f0ff])); } }
      else if (shop && !fl) awning(at(X, 0, .05), 3.05, Math.min(q - .2, 2.4), 1, shut);
    }
  }
}
let _frond; function palm(x, z, h = 6) {
  if (!_frond) { const P = [], n = 9; for (let i = 0; i < n; i++) for (const s of [1, -1]) { const e = t => [t * 2.5 * (1 - .12 * t), .55 * Math.sin(t * 2.2) - 1.55 * t * t, 0], w = t => .34 * Math.sin(Math.PI * Math.min(1, t * .92 + .08)) * (i % 2 ? .78 : 1), a = e(i / n), b = e((i + 1) / n), wa = w(i / n) * s, wb = w((i + 1) / n) * s, D = .35; const A = [a[0], a[1], 0], C = [b[0], b[1], 0], A2 = [a[0] + .1, a[1] - Math.abs(wa) * D, wa], C2 = [b[0] + .1, b[1] - Math.abs(wb) * D, wb]; s > 0 ? P.push(...A, ...A2, ...C2, ...A, ...C2, ...C) : P.push(...A, ...C2, ...A2, ...A, ...C, ...C2); } _frond = new THREE.BufferGeometry(); _frond.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); _frond.computeVertexNormals(); }
  const lx = srand(-.5, .5), lz = srand(-.5, .5); for (let i = 0; i < 9; i++) { const t = i / 9; B.wood.add(cylG(.17 - t * .05, .22 - t * .05, h / 9 + .05, 9), mtx(x + lx * t * t, h * (t + .055), z + lz * t * t), i % 2 ? 0xa98a5c : 0x8f7248, 1); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) B.leaf.add(_frond, mtx(x + lx, h + .05, z + lz, 0, i * .698 + r * .35, r ? .5 : .02, r ? .8 : 1), new THREE.Color(r ? 0x6cc23e : 0x3f9f35).multiplyScalar(srand(.85, 1.15))); B.leaf.add(new THREE.IcosahedronGeometry(.3, 1), mtx(x + lx, h, z + lz), 0x7a5a2a);
  B.conc.add(cylG(.75, .85, .5, 14), mtx(x, .25, z), 0xf4ead6, .4); bush(x + .3, .55, z, .4, 0x4fae3f, 0xffc93a); bush(x - .3, .55, z + .1, .36, 0x3f9a3a, 0xff5a8a); solid(x, .25, z, 1.4, .5, 1.4, 0xd8ccb4, 'concrete'); solid(x, h / 2, z, .42, h, .42, 0x8f7248, 'wood');
}
function planter(x, z, w, d, c = 0xf4ead6, h = .95) { B.plaster.add(rbox(w, h, d, .05), mtx(x, h / 2, z), c, .3); B.plaster.add(rbox(w + .14, .1, d + .14, .03), mtx(x, h, z), 0xc4552e, .4); const L = Math.max(w, d), n = Math.round(L / .5); for (let i = 0; i < n; i++) { const o = -L / 2 + (i + .5) * L / n; bush(x + (w > d ? o : 0), h + .12, z + (w > d ? 0 : o), .32, 0x46a53c, i % 2 ? sp([0xff4f7d, 0xffd23a, 0xffffff, 0xff8a2a]) : 0); } solid(x, (h + .25) / 2, z, w, h + .25, d, c, 'concrete'); }
function stall(x, z, along, c, dir = 1) {
  const m = mtx(x, 0, z, 0, along === 'x' ? (dir > 0 ? 0 : Math.PI) : dir * Math.PI / 2, 0), at = (...a) => m.clone().multiply(mtx(...a)); B.wood.add(rbox(2.8, .1, 1.1, .02), at(0, .92, 0), 0xc58f52, .8); B.wood.add(bx3(2.7, .84, .06), at(0, .45, .48), c, .8); for (const s of [-1, 1]) { B.wood.add(bx3(.06, .84, 1), at(s * 1.33, .45, 0), c, .8); for (const q of [-.5, .5]) B.wood.add(bx3(.08, 2.5, .08), at(s * 1.36, 1.25, q), 0xe8d2a4, .8); }
  awning(at(0, 0, -.62), 2.72, 3, 1.5, c); const FR = [0xff8a1e, 0xe0322a, 0x6cc23e, 0xffd23a, 0x8a3fb0]; for (let i = 0; i < 4; i++) { const X = -1.02 + i * .68, fc = FR[(i + Math.floor(x + z + 99)) % 5]; B.wood.add(bx3(.6, .1, .8), at(X, 1.02, 0, .12), 0xa8733c, .8); for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) B.leaf.add(new THREE.IcosahedronGeometry(.085, 1), at(X - .18 + a * .18, 1.12, -.28 + b * .185), fc); } solid(x, .55, z, along === 'x' ? 2.8 : 1.1, 1.1, along === 'x' ? 1.1 : 2.8, 0xb07a3c, 'wood');
}
function car(x, z, dir, col) { // small hatchback along z
  const G = mtx(x, 0, z, 0, dir > 0 ? 0 : Math.PI, 0), at = (...a) => G.clone().multiply(mtx(...a)); B.paint.add(prof([[-1.95, .32], [1.9, .32], [1.98, .5], [1.92, .78], [1.0, .95], [-1.75, 1.0], [-1.98, .85]], 1.74, .07), at(), col, .24); B.paint.add(prof([[.95, .92], [.35, 1.42], [-1.35, 1.46], [-1.78, .95]], 1.5, .07), at(), col, .24);
  B.glass.add(prof([[.86, .97], [.36, 1.36], [-1.3, 1.39], [-1.62, .99]], 1.55, .01), at(), 0x1c3a4a, 1); B.glass.add(bx3(1.3, .5, .02), at(0, 1.17, .69, -.88), 0x1c3a4a, 1); for (const s of [1, -1]) { for (const w of [1.22, -1.22]) tire(...v3(s * .8, .33, w).applyMatrix4(G).toArray(), .33, .2); B.lamp.add(rbox(.32, .15, .05, .03), at(s * .6, .7, 1.95), 0xfff4d8); B.paint.add(rbox(.3, .14, .05, .03), at(s * .62, .78, -1.98), 0xd02018); } B.dark.add(rbox(1.7, .2, .16, .04), at(0, .42, 1.95), 0x33363a); B.dark.add(rbox(1.7, .2, .16, .04), at(0, .42, -1.98), 0x33363a);
  solid(x, .5, z, 1.8, 1, 4, col); solid(x, 1.2, z - dir * .45, 1.55, .5, 2.1, col);
}
function bunting(x0, x1, z, y) { const C = [0xff4b3a, 0xffd23a, 0x2fa8e0, 0x4fc04a, 0xff7ab0], n = Math.round((x1 - x0) / .55); for (let i = 0; i < n; i++) { const t = (i + .5) / n, Y = y - Math.sin(Math.PI * t) * .9, X = lerp(x0, x1, t), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.19, 0, 0, 0, -.46, 0, .19, 0, 0]), 3)); g.computeVertexNormals(); B.leaf.add(g, mtx(X, Y, z, .1, 0, 0), C[i % 5]); B.dark.add(bx3(.57, .012, .012), mtx(X, Y, z, 0, 0, -Math.cos(Math.PI * t) * .9 * Math.PI / (x1 - x0)), 0x444444); } }

function buildSolana() {
  const pal = z => sp(z > 0 ? COOL : WARM), box2 = (s, x0, z0, x1, z1) => s > 0 ? [x0, z0, x1, z1] : [-x1, -z1, -x0, -z0], face = (s, f) => s > 0 ? f : [...f].map(c => ({ n: 's', s: 'n', e: 'w', w: 'e' })[c]).join('');
  for (let i = 0; i < 9; i++) { const z0 = -46 + i * 10.23, z1 = z0 + 10.23, zc = (z0 + z1) / 2; for (const s of [-1, 1]) house(...(s > 0 ? [34, z0, 41, z1] : [-41, z0, -34, z1]), srand(6.6, 10.5), pal(zc + srand(-6, 6)), { f: s > 0 ? 'w' : 'e', shop: srand() > .5 }); }
  for (let i = 0; i < 7; i++) { const x0 = -34 + i * 9.715, x1 = x0 + 9.715; house(x0, 44, x1, 51, srand(7, 10.5), sp(COOL), { f: 'n', shop: i % 2 }); house(x0, -51, x1, -44, srand(7, 10.5), sp(WARM), { f: 's', shop: i % 2 }); }
  for (const s of [1, -1]) {
    const X = x => x * s, W = (x0, z0, x1, z1, y0, y1, c) => { const b = box2(s, x0, z0, x1, z1); wallP(...b, y0, y1, c); }, cw = s > 0 ? 0x8ed4ea : 0xffc27a, c2 = s > 0 ? 0x2f86c9 : 0xe4573d, P = s > 0 ? COOL : WARM;
    house(...box2(s, -20, 10, -9, 17.4), 7.2, P[1], { f: face(s, 'nsew'), shop: 1 }); house(...box2(s, -20, 20.6, -9, 28), 8.6, P[2], { f: face(s, 'nsew') });
    // the walk-through house: three doors and a window, a room upstairs that nobody can enter
    const c = P[5], H = 3.6; W(9, 9, 9.4, 16, 0, H, c); W(9, 18.6, 9.4, 27, 0, H, c); W(9, 16, 9.4, 18.6, 2.5, H, c); W(19.6, 9, 20, 11.2, 0, H, c); W(19.6, 13.8, 20, 20, 0, H, c); W(19.6, 11.2, 20, 13.8, 2.5, H, c); W(19.6, 20, 20, 23, 0, 1.05, c); W(19.6, 20, 20, 23, 2.4, H, c); W(19.6, 23, 20, 27, 0, H, c); W(9.4, 9, 13, 9.4, 0, H, c); W(15.6, 9, 19.6, 9.4, 0, H, c); W(13, 9, 15.6, 9.4, 2.5, H, c); W(9.4, 26.6, 19.6, 27, 0, H, c);
    house(...box2(s, 8.9, 8.9, 20.1, 27.1), 7.6, c, { y: H, f: face(s, 'nsew') }); W(12.6, 19.5, 16.4, 19.8, 0, 1.15, 0xf7f2e6); crate(X(17.6), 24.6 * s, 1.1); crate(X(11), 25 * s, 1.1); crate(X(11), 25 * s, .7, 1.1); B.lamp.add(rbox(1.2, .05, .3, .02), mtx(X(14.5), 3.56, 18 * s), 0xfff4e0);
    house(...box2(s, 12.2, -2.6, 17, 2.6), 4.6, P[0], { f: face(s, 'nsew'), shop: 1 }); // kiosks beside the plaza
    W(-4.6, 31.4, 4.6, 32, 0, 3.1, cw); W(-31, 31.4, -24.4, 32, 0, 3.1, cw); W(24.4, 31.4, 31, 32, 0, 3.1, cw); for (const [a, b] of [[-4.6, 4.6], [-31, -24.4], [24.4, 31]]) B.plaster.add(rbox(b - a + .2, .14, .8, .03), mtx(X((a + b) / 2), 3.15, 31.7 * s), 0xc4552e, .4);
    // terrace with steps: the sniper's spot
    W(26.4, 17, 33.9, 24, 0, 1.6, 0xf4ead6); for (let i = 0; i < 3; i++) W(27.4, 24 + i * .55, 30.6, 24.55 + i * .55, 0, 1.2 - i * .4, 0xe6d6b8); W(26.4, 17, 29.4, 17.3, 1.6, 2.5, c2); W(31.6, 17, 33.9, 17.3, 1.6, 2.5, c2); W(26.4, 17.3, 26.7, 20.4, 1.6, 2.5, c2);
    car(X(-3.6), 20.5 * s, s, P[3]); truck(X(-29.5), 8.5 * s, s, s > 0 ? 0x2f6fc0 : 0xe07a1c); car(X(22.8), 29 * s, -s, P[4]);
    planter(X(4.6), 14.6 * s, 3.2, 1); planter(X(-5.6), 11 * s, 1, 3); planter(X(4.4), 26 * s, 3.4, 1); planter(X(-27.4), 19 * s, 4, 1); planter(X(22.8), 8.2 * s, 1, 3.2); planter(X(-22.4), 26.5 * s, 3, 1); planter(X(-6.2), 5.2 * s, 2.6, .9); planter(X(22), 0, 1, 3);
    stall(X(-24), 3.5 * s, 'z', 0xe0453a, s); stall(X(30.6), 5.4 * s, 'x', 0x2f9fd8, -s); stall(X(-31.6), 25 * s, 'z', 0x3fae5a, s); stall(X(7), 6.8 * s, 'x', 0xf2a02e, -s);
    crate(X(-31.5), 15.6 * s, 1.1); crate(X(-30.3), 15.9 * s, .8); crate(X(24.6), 13.8 * s, 1.1); crate(X(-7.8), 24.6 * s, 1.1); crate(X(-7.8), 24.6 * s, .7, 1.1); crate(X(7.8), 21 * s, 1.1); crate(X(-24.4), -4.6 * s, 1); crate(X(32.6), 11.5 * s, 1.2);
    for (const [x, z] of [[-21.4, 8.6], [25.4, 25.6], [-14.6, 19], [7.9, 11.2], [-32.6, 29], [33, 28.6]]) barrel(X(x), z * s);
    palm(X(6.4), 3.4 * s, 6.6); palm(X(-20.9), 33 * s, 6); palm(X(20.9), 33 * s, 6.4); palm(X(32.4), 14 * s, 5.4); palm(X(-8), 38 * s, 6.8); palm(X(9), 38.6 * s, 5.8); palm(X(-32.6), 36.4 * s, 6.2);
    bunting(-9, 9, 13 * s, 5.8); bunting(-9, 9, 23.5 * s, 6); bunting(-34, -20, 14 * s, 6); bunting(20, 34, -24 * s, 6);
    B.cloth.add(bx3(68, .012, 9.8), mtx(0, .004, 38.8 * s), s > 0 ? 0x7fc0dc : 0xeb9a72, .5); B.plaster.add(bx3(68, .014, .3), mtx(0, .008, BASE_Z * s), 0xffffff); // each base has its own ground colour
  }
  // fountain in the middle
  B.conc.add(cylG(2.5, 2.6, .8, 28), mtx(0, .4, 0), 0xfaf0dc, .4); B.glass.add(cylG(2.2, 2.2, .02, 28), mtx(0, .805, 0), 0x2fb4d8); B.conc.add(cylG(.3, .45, 1.9, 16), mtx(0, 1.7, 0), 0xfaf0dc, .4); B.conc.add(cylG(1.1, .3, .35, 24), mtx(0, 2.5, 0), 0xfaf0dc, .4); B.glass.add(cylG(1, 1, .02, 20), mtx(0, 2.68, 0), 0x2fb4d8); B.conc.add(new THREE.SphereGeometry(.28, 16, 12), mtx(0, 2.9, 0), 0xf2a02e, .4); B.plaster.add(new THREE.CylinderGeometry(4.4, 4.4, .016, 40), mtx(0, .008, 0), 0x3fa9b8, .5); B.plaster.add(new THREE.CylinderGeometry(3.7, 3.7, .024, 40), mtx(0, .012, 0), 0xf7ecd4, .5); solid(0, .4, 0, 4.4, .8, 4.4, 0xd8ccb4, 'concrete'); solid(0, 1.8, 0, .9, 2.4, .9, 0xd8ccb4, 'concrete');
  // the town and hills beyond
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + srand(-.05, .05), r = srand(66, 118), x = Math.cos(a) * r, z = Math.sin(a) * r, w = srand(8, 14), h = srand(7, 17); B.plaster.add(bx3(w, h, w), mtx(x, h / 2, z), sp(z > 0 ? COOL : WARM), .2); B.plaster.add(bx3(w + 1, .6, w + 1), mtx(x, h, z), 0xc4552e, .2); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = srand(210, 300), q = srand(50, 85); B.leaf.add(new THREE.SphereGeometry(1, 20, 12), mtx(Math.cos(a) * r, -q * .45, Math.sin(a) * r, 0, 0, 0, q), new THREE.Color(0x5da04a).multiplyScalar(srand(.7, 1.1))); }
  for (const g of groups) if (B[g].P.length) scene.add(B[g].mesh(M[g], g !== 'lamp'));
  const gg = new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), uv = gg.attributes.uv, p = gg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); const gm = mat({ tex: 'paving', metal: 0 }); gm.vertexColors = false; ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; scene.add(ground);
  MAPS.solana.lights = [[14.5, 3, 18], [-14.5, 3, -18]];
}
const SPOTS = [[-27, 0], [27, 0], [0, 12], [0, -12], [-14.5, 19], [14.5, -19], [14.5, 16], [-14.5, -16], [-26, 22], [26, -22], [23.5, 18], [-23.5, -18], [-7, 0], [8, 0], [0, 28.5], [0, -28.5], [-14, 5.5], [14, -5.5], [-22, 30], [22, -30], [24, 29.5], [-24, -29.5]];
