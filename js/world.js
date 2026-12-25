// The port: containers, warehouse, crane, props, colliders, baked bounce light, navigation grid.
const HALF = 52, boxes = [], barrels = []; let M = {}, sun, ground, B = {};
const groups = ['paint', 'steel', 'dark', 'conc', 'wood', 'cloth', 'rubber', 'glass', 'lamp', 'plaster', 'leaf', 'wall', 'stone', 'tile', 'gloss', 'iron', 'sign', 'awn', 'water', 'brick', 'tin', 'soot'];

function solid(cx, cy, cz, sx, sy, sz, color = 0x777777, mat = 'metal', extra) {
  const c = new THREE.Color(color), b = { x0: cx - sx / 2, x1: cx + sx / 2, y0: cy - sy / 2, y1: cy + sy / 2, z0: cz - sz / 2, z1: cz + sz / 2, r: c.r, g: c.g, b: c.b, mat, ...extra }; boxes.push(b); return b;
}
const _hit = { t: 0, nx: 0, ny: 0, nz: 0, box: null, p: null };
function rayWorld(ox, oy, oz, dx, dy, dz, max = 200, skipGround = false) {
  let best = max, box = null, ax = 0, sg = 0; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]; if (b.off) continue;
    let a = (b.x0 - ox) * ix, c = (b.x1 - ox) * ix, n = a < c ? a : c, f = a < c ? c : a, k = 0;
    a = (b.y0 - oy) * iy; c = (b.y1 - oy) * iy; let m = a < c ? a : c, g = a < c ? c : a; if (m > n) { n = m; k = 1; } if (g < f) f = g;
    a = (b.z0 - oz) * iz; c = (b.z1 - oz) * iz; m = a < c ? a : c; g = a < c ? c : a; if (m > n) { n = m; k = 2; } if (g < f) f = g;
    if (n <= f && n > 0 && n < best) { best = n; box = b; ax = k; }
  }
  let gr = false; if (!skipGround && dy < 0) { const t = -oy * iy; if (t > 0 && t < best) { best = t; box = null; gr = true; } }
  if (!box && !gr) return null;
  _hit.t = best; _hit.box = box; _hit.nx = ax === 0 && box ? -Math.sign(dx) : 0; _hit.ny = gr ? 1 : (ax === 1 && box ? -Math.sign(dy) : 0); _hit.nz = ax === 2 && box ? -Math.sign(dz) : 0;
  _hit.p = v3(ox + dx * best, oy + dy * best, oz + dz * best); _hit.mat = gr ? 'ground' : box.mat; return _hit;
}
const losClear = (a, b) => { const d = b.clone().sub(a), l = d.length(); d.divideScalar(l); return !rayWorld(a.x, a.y, a.z, d.x, d.y, d.z, l - .05, true); };

/* ---------- props ---------- */
const CCOL = [0x8c2b1b, 0x1d3f66, 0x1f6f68, 0xb9571a, 0x868b8a, 0x2f5a3a, 0xb3a37e, 0x5d1f24, 0x27507a]; const LOGOS = [];
function logoTex(name, sub, col) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.fillStyle = col; x.font = '800 150px "Saira Condensed", Arial Narrow, sans-serif'; x.textBaseline = 'middle'; x.fillText(name, 40, 118);
  x.font = '600 34px "Saira Condensed", Arial Narrow, sans-serif'; x.fillText(sub, 46, 214); x.textAlign = 'right'; x.fillText(`${name.slice(0, 3)}U ${Math.floor(srand(100000, 999999))} ${Math.floor(srand(0, 9))}`, 990, 36); x.fillText('22G1   MAX GROSS 30,480 KG', 990, 224);
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { x.globalAlpha = srand(.1, .6); x.fillRect(srand(0, 1024), srand(0, 256), srand(1, 7), srand(1, 22)); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
}
const _cont = new Map();
window.rboxHi = rbox;
function containerGeo(L, lo = false) {
  const key = L + (lo ? 'lo' : ''); if (_cont.has(key)) return _cont.get(key); const rbox = lo ? (w, h, d) => new THREE.BoxGeometry(w, h, d) : window.rboxHi;
  const W = 2.44, H = 2.59, b = new Builder(), k = new Builder(), T = .11, hs = [];
  for (const s of [1, -1]) {
    b.add(corr(L - .3, H - .34), mtx(0, .03, s * (W / 2 - .035), 0, s > 0 ? 0 : Math.PI, 0), 0xffffff);
    b.add(rbox(L - .2, .16, .1, .012), mtx(0, -H / 2 + .1, s * (W / 2 - .05))); b.add(rbox(L - .2, .1, .08, .012), mtx(0, H / 2 - .06, s * (W / 2 - .04)));
    for (const e of [1, -1]) { b.add(rbox(T + .05, H - .04, T + .03, .012), mtx(e * (L / 2 - .08), 0, s * (W / 2 - .07))); for (const v of [1, -1]) k.add(rbox(.18, .13, .17, .012), mtx(e * (L / 2 - .09), v * (H / 2 - .065), s * (W / 2 - .085))); }
  }
  b.add(corr(W - .3, H - .34), mtx(-L / 2 + .04, .02, 0, 0, -Math.PI / 2, 0)); // far end
  for (const e of [1, -1]) { b.add(rbox(.1, .14, W - .2, .012), mtx(e * (L / 2 - .05), -H / 2 + .08, 0)); b.add(rbox(.1, .12, W - .2, .012), mtx(e * (L / 2 - .05), H / 2 - .07, 0)); }
  b.add(corr(L - .1, W - .1, .02, .5), mtx(0, H / 2 - .015, 0, -Math.PI / 2, 0, 0), 0xb8b8b8);
  for (const s of [1, -1]) { // doors
    const dz = s * .565; b.add(rbox(.05, H - .36, 1.07, .01), mtx(L / 2 - .07, 0, dz)); for (let i = 0; i < 4; i++) b.add(rbox(.045, .38, .88, .018), mtx(L / 2 - .045, -.84 + i * .56, dz));
    for (const o of [-.27, .27]) { k.add(cylG(.017, .017, H - .2, lo ? 4 : 8), mtx(L / 2 + .012, 0, dz + o), 0x9a9a92); if (!lo) for (const y of [-1.0, -.3, .45, 1.05]) k.add(rbox(.05, .07, .1, .008), mtx(L / 2 - .002, y, dz + o), 0x77776f); if (!lo) k.add(rbox(.02, .035, .36, .006), mtx(L / 2 + .035, -.32, dz + o + .1, .1, 0, 0), 0xa9a9a0); }
    for (const y of [-.95, -.35, .35, .95]) k.add(rbox(.07, .12, .05, .008), mtx(L / 2 - .02, y, s * (W / 2 - .06)), 0x66665f);
  }
  const lg = corr(L - .3, H - .34), p = lg.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / (L - .3) + .5; uv[i * 2 + 1] = p.getY(i) / (H - .34) + .5; } lg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const r = { body: b.geometry(), kit: k.geometry(), logo: lg }; _cont.set(key, r); return r;
}
function container(x, z, along, L, n = 1, y0 = 0) { // along: 'x' | 'z'
  for (let i = 0; i < n; i++) {
    const g = containerGeo(L, i > 0 || Math.abs(x) > HALF || Math.abs(z) > HALF), c = new THREE.Color(CCOL[Math.floor(srand(0, CCOL.length))]).multiplyScalar(srand(.75, 1.05)), jx = i ? srand(-.12, .12) : 0, jz = i ? srand(-.06, .06) : 0, rot = (along === 'x' ? 0 : Math.PI / 2) + (srand() > .5 ? Math.PI : 0), m = mtx(x + jx, y0 + 1.295 + i * 2.6, z + jz, 0, rot, 0);
    B.paint.add(g.body, m, c, .24); B.steel.add(g.kit, m, 0x8a8680, .7);
    if (srand() > .22) { const L0 = LOGOS[Math.floor(srand(0, LOGOS.length))]; for (const s of [0, Math.PI]) { const b = L0.b; b.add(g.logo, m.clone().multiply(mtx(0, .03, (s ? -1 : 1) * 1.187, 0, s, 0)), 0xffffff, -1); } }
    solid(x + jx, y0 + 1.295 + i * 2.6, z + jz, along === 'x' ? L : 2.44, 2.59, along === 'x' ? 2.44 : L, c);
  }
}
function crate(x, z, s = 1, y = 0, ry = 0) { const n = s > .75 ? 2 : 1; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const p = v3(0, y + k * s / n, (j - .5) * s / 2).applyMatrix4(mtx(0, 0, 0, 0, ry, 0)); prop('wooden_military_crate', x + p.x, p.y, z + p.z, ry + (srand() > .5 ? Math.PI : 0), [s / 1.25, s / n / .464, s / 2 / .53], tone(0xd2d8b4, .7, 1)); } const e = s * (ry ? 1.12 : 1); solid(x, y + s / 2, z, e, s, e, 0x8a6a45, 'wood'); }
function pallet(x, z, y = 0, ry = 0) { const m = mtx(x, y, z, 0, ry, 0); for (let i = 0; i < 7; i++) B.wood.add(rbox(.11, .02, 1, .004), m.clone().multiply(mtx(-.52 + i * .173, .13, 0)), 0xb59c78, 1.7, true); for (const k of [-.45, 0, .45]) { B.wood.add(rbox(1.15, .02, .1, .004), m.clone().multiply(mtx(0, .11, k)), 0xa08a68, 1.7); for (const i of [-.5, 0, .5]) B.wood.add(rbox(.12, .09, .1, .004), m.clone().multiply(mtx(i, .055, k)), 0x907a5a, 1.7); } }
const jersey = prof([[-.3, 0], [.3, 0], [.3, .08], [.18, .33], [.1, .86], [-.1, .86], [-.18, .33], [-.3, .08]], 2.4, .015);
function barrier(x, z, along = 'x') { B.conc.add(jersey, mtx(x, 0, z, 0, along === 'x' ? 0 : Math.PI / 2, srand(-.01, .01)), new THREE.Color(1, 1, 1).multiplyScalar(srand(.8, 1.1)), .4); solid(x, .43, z, along === 'x' ? 2.4 : .5, .86, along === 'x' ? .5 : 2.4, 0x99958c, 'concrete'); }
let _bag; function sandbags(x, z, along = 'x', len = 2.4, rows = 4) {
  if (!_bag) { _bag = new THREE.SphereGeometry(1, 12, 8); const p = _bag.attributes.position; for (let i = 0; i < p.count; i++) { const f = a => Math.sign(a) * Math.pow(Math.abs(a), .55); p.setXYZ(i, f(p.getX(i)) * .262, f(p.getY(i)) * .082 * (1 - .35 * p.getX(i) ** 4), f(p.getZ(i)) * .17 * (1 - .3 * p.getX(i) ** 4)); } _bag.computeVertexNormals(); }
  for (let r = 0; r < rows; r++) for (let q = 0; q < 2 - (r > 2); q++) for (let i = 0; i <= len / .52; i++) { const o = -len / 2 + .25 + i * .52 + (r % 2) * .24; if (o > len / 2) continue; const w = (q - .5 * (1 - (r > 2))) * .3, X = along === 'x'; B.cloth.add(_bag, mtx(x + (X ? o : w), .08 + r * .145, z + (X ? w : o), srand(-.06, .06), (X ? 0 : Math.PI / 2) + srand(-.12, .12), srand(-.05, .05)), new THREE.Color(0x9a8763).multiplyScalar(srand(.7, 1.05)), 2); }
  const h = rows * .15; solid(x, h / 2, z, along === 'x' ? len : .62, h, along === 'x' ? .62 : len, 0x8a7a5a, 'sand');
}
function tire(x, y, z, r = .5, w = .28, axis = 'x', hub = true) {
  const a = axis === 'x' ? mtx(x, y, z, 0, 0, Math.PI / 2) : axis === 'z' ? mtx(x, y, z, Math.PI / 2, 0, 0) : mtx(x, y, z); const pr = [[.55, -.5], [.9, -.5], [.98, -.38], [1, -.2], [1, .2], [.98, .38], [.9, .5], [.55, .5], [.55, -.5]].map(p => new THREE.Vector2(p[0] * r, p[1] * w)); B.rubber.add(new THREE.LatheGeometry(pr, 28), a, 0x262524, 2);
  for (let i = 0; i < 28; i++) { const q = i / 28 * 6.283; for (const s of [-1, 1]) B.rubber.add(rbox(.03, w * .42, r * .13, .004), a.clone().multiply(mtx(Math.cos(q) * r, s * w * .24, Math.sin(q) * r, 0, -q, 0)), 0x1c1b1b, 2); }
  if (hub) { B.steel.add(cylG(r * .56, r * .56, w * .55, 20), a, 0x8f8d88, 1); B.steel.add(cylG(r * .2, r * .24, w * .9, 12), a, 0x77736c, 1); for (let i = 0; i < 8; i++) { const q = i / 8 * 6.283; B.steel.add(cylG(.018, .018, w * .66, 6), a.clone().multiply(mtx(Math.cos(q) * r * .36, 0, Math.sin(q) * r * .36)), 0x55524d); } }
}
function truck(x, z, dir, col) { // cargo truck along z, dir = +1/-1
  const G = mtx(x, 0, z, 0, dir > 0 ? 0 : Math.PI, 0), at = m => G.clone().multiply(m), c = new THREE.Color(col);
  const cab = prof([[1.7, .75], [3.62, .75], [3.7, 1.0], [3.68, 1.75], [3.38, 2.75], [3.2, 2.86], [1.85, 2.9], [1.7, 2.8]], 2.3, .06); B.paint.add(cab, at(mtx()), c, .24);
  B.glass.add(rbox(1.98, .86, .03, .05), at(mtx(0, 2.28, 3.565, -.292, 0, 0)), 0x141a1e, 1); for (const s of [1, -1]) {
    B.glass.add(prof([[2.15, 1.85], [3.42, 1.85], [3.2, 2.62], [2.15, 2.62]], .02, .004), at(mtx(s * 1.145, 0, 0)), 0x141a1e, 1); B.dark.add(rbox(.02, 1.75, .015, .004), at(mtx(s * 1.153, 1.75, 2.02)), 0x222222); B.dark.add(rbox(.03, .04, .18, .01), at(mtx(s * 1.17, 1.55, 2.25)), 0x222222);
    B.dark.add(rbox(.1, .42, .22, .03), at(mtx(s * 1.38, 2.2, 3.5)), 0x1a1a1a); B.dark.add(rbox(.3, .03, .03, .01), at(mtx(s * 1.24, 2.36, 3.45)), 0x1a1a1a); B.dark.add(rbox(.34, .2, .05, .04), at(mtx(s * .82, 1.02, 3.71)), 0x7a7568); B.dark.add(rbox(.42, .28, .04, .04), at(mtx(s * .82, 1.02, 3.695)), 0x151515);
    B.steel.add(cylG(.28, .28, 1.0, 18), at(mtx(s * .85, .78, .7, Math.PI / 2, 0, 0)), 0x9b9a96, 1); B.dark.add(rbox(.6, .06, .5, .02), at(mtx(s * .92, .5, 2.55)), 0x202020); B.dark.add(rbox(.5, .5, .02, .01), at(mtx(s * .85, .62, -3.5)), 0x111111);
    for (const w of [2.75, -1.75, -2.85]) tire(...v3(s * .98, .5, w).applyMatrix4(G).toArray(), .5, .3); B.dark.add(rbox(.12, .24, 7.0, .02), at(mtx(s * .42, .82, 0)), 0x1b1b1b);
  }
  B.dark.add(rbox(1.5, .5, .05, .02), at(mtx(0, 1.25, 3.7)), 0x181818); for (let i = 0; i < 6; i++) B.steel.add(rbox(1.42, .025, .03, .006), at(mtx(0, 1.06 + i * .078, 3.73)), 0x707070); B.dark.add(rbox(2.36, .32, .24, .05), at(mtx(0, .66, 3.68)), 0x2a2a2a);
  B.steel.add(cylG(.07, .07, 2.0, 12), at(mtx(1.02, 2.1, 1.52)), 0xb0b0aa); B.wood.add(rbox(2.4, .1, 5.0, .01), at(mtx(0, 1.05, -1.05)), 0x8a7452, .8);
  for (const s of [1, -1]) { for (let i = 0; i < 3; i++) B.wood.add(rbox(.04, .2, 5, .008), at(mtx(s * 1.2, 1.28 + i * .24, -1.05)), 0x7d6b50, .8); for (let i = 0; i < 5; i++) B.dark.add(rbox(.05, .85, .06, .008), at(mtx(s * 1.235, 1.45, -3.45 + i * 1.2)), 0x2a2a28); } for (let i = 0; i < 3; i++) B.wood.add(rbox(2.4, .2, .04, .008), at(mtx(0, 1.28 + i * .24, -3.55)), 0x7d6b50, .8);
  solid(x, 1.75, z + dir * 2.7, 2.35, 2.3, 2.05, col); solid(x, 1.4, z - dir * 1.05, 2.45, 1.0, 5.1, 0x6d5c42, 'wood'); solid(x, .45, z + dir * .3, 2.2, .9, 6.6, 0x222222);
}
function barrel(x, z, red = true) {
  const c = red ? 0xa81f12 : 0x2b4c66, m = new THREE.Mesh(PROP.Barrel_01.geo, red ? (PROP.Barrel_01.red ||= (() => { const q = mat({ tex: 'p:Barrel_01', metal: .5, rough: 1, color: 0xa08880 }); q.vertexColors = false; return q; })()) : (PROP.Barrel_01.dull ||= (() => { const q = mat({ tex: 'p:Barrel_01', metal: .5, rough: 1, color: 0x6a7078 }); q.vertexColors = false; return q; })())); m.castShadow = m.receiveShadow = true; m.position.set(x, 0, z); m.rotation.y = srand(0, 6); scene.add(m); const s = solid(x, .44, z, .54, .88, .54, c, 'metal'); const o = { mesh: m, box: s, red, hp: 45, x, z }; s.barrel = red ? o : null; barrels.push(o);
}
function lamp(x, z, ry) { B.steel.add(cylG(.09, .17, 11, 12), mtx(x, 5.5, z), 0x8f918f, .5); B.conc.add(cylG(.4, .45, .7, 16), mtx(x, .35, z), 0xffffff, .4); const m = mtx(x, 11, z, 0, ry, 0); B.steel.add(rbox(2.2, .1, .1, .01), m, 0x8f918f); for (const k of [-.8, 0, .8]) { B.dark.add(rbox(.55, .4, .22, .03), m.clone().multiply(mtx(k, .22, .1, .55, 0, 0)), 0x333333); B.lamp.add(rbox(.47, .32, .02, .01), m.clone().multiply(mtx(k, .165, .208, .55, 0, 0)), 0xfff0d0); } solid(x, .35, z, .8, .7, .8, 0x999999, 'concrete'); solid(x, 6, z, .3, 11, .3); }

function crane(bld, x, z, s = 1, col = 0xd08a18, far = false) {
  const g = far ? 'dark' : 'paint', q = mtx(x, 0, z, 0, 0, 0, s), add = (w, h, d, px, py, pz, rx = 0, rz = 0) => bld[g].add(far ? new THREE.BoxGeometry(w, h, d) : rbox(w, h, d, .03), q.clone().multiply(mtx(px, py, pz, rx, 0, rz)), col, .5);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { add(.8, 20, .8, a * 6, 10.4, b * 7); add(2.6, .9, .9, a * 6, .9, b * 7); if (!far) for (const w of [-.8, .8]) bld.steel.add(cylG(.32, .32, .3, 16), q.clone().multiply(mtx(a * 6 + w, .34, b * 7, Math.PI / 2, 0, 0)), 0x555049); }
  for (const a of [-1, 1]) { add(.6, .9, 14, a * 6, 20.4, 0); add(.5, .6, 14, a * 6, 8, 0); add(.35, .35, 18, a * 6, 14.2, 0, .73); add(.9, 1.3, 46, a * 1.7, 21.6, -6); } for (const b of [-7, 7]) { add(12, .9, .7, 0, 20.4, b); } for (let i = 0; i < 12; i++) add(3.4, .25, .25, 0, 21.6, -28 + i * 4);
  add(.5, 11, .5, -1.7, 27, 6); add(.5, 11, .5, 1.7, 27, 6); add(3.9, .5, .5, 0, 32.4, 6); for (const a of [-1.7, 1.7]) { add(.14, .14, 32, a, 27.2, -8.6, -.34); add(.14, .14, 18, a, 27, 12, .75); }
  add(3.6, 2.6, 4, 0, 23.6, 10); add(2, 2, 2.4, 0, 19.4, -10); if (!far) { for (const a of [-1, 1]) for (const b of [-1, 1]) bld.dark.add(cylG(.03, .03, 9, 6), q.clone().multiply(mtx(a * .8, 14.5, -10 + b * .8)), 0x111111); add(6.1, .4, 2.4, 0, 10, -10); }
}
function warehouse() { // x -46..-18, z -47..-25, doors on the south and east
  const X0 = -46, X1 = -18, Z0 = -47, Z1 = -25, H = 8, c = 0x7f8f92, d = .3;
  const wall = (x, z, len, along, y0 = 0, y1 = H) => {
    const h = y1 - y0, X = along === 'x'; if (y0 === 0) { B.conc.add(rbox(X ? len : d + .1, 1.1, X ? d + .1 : len, .02), mtx(x, .55, z), 0xffffff, .35); }
    const b = y0 === 0 ? 1.1 : y0, hh = y1 - b; for (const s of [0, 1]) B.paint.add(corr(len, hh, .04, .22), mtx(x + (X ? 0 : (s ? -d / 2 : d / 2)), b + hh / 2, z + (X ? (s ? -d / 2 : d / 2) : 0), 0, (X ? 0 : Math.PI / 2) + s * Math.PI, 0), s ? 0x9aa09c : c, .2); solid(x, y0 + h / 2, z, X ? len : d, h, X ? d : len, c);
  };
  wall((X0 + X1) / 2, Z0, 28, 'x'); wall(X0, (Z0 + Z1) / 2, 22, 'z'); wall(-41.5, Z1, 9, 'x'); wall(-23.5, Z1, 11, 'x'); wall(-33, Z1, 8, 'x', 5, H); wall(X1, -42, 10, 'z'); wall(X1, -28, 6, 'z'); wall(X1, -34, 6, 'z', 4.4, H);
  for (const [x, w] of [[-37, 0], [-29, 0]]) B.steel.add(rbox(.2, 5, .45, .02), mtx(x, 2.5, Z1), 0xc79a1c); B.steel.add(rbox(8.2, .25, .45, .02), mtx(-33, 5, Z1), 0xc79a1c);
  for (let i = 0; i < 8; i++) { const z = Z0 + 1.375 + i * 2.75; if (i === 2 || i === 5) { for (const [x, w] of [[-43.5, 5], [-32, 8], [-20.5, 5]]) { B.steel.add(rbox(w, .15, 2.75, .02), mtx(x, H, z), 0x8a8a86, .4); solid(x, H, z, w, .15, 2.75, 0x777777); } } else { B.steel.add(rbox(28.6, .15, 2.76, .02), mtx(-32, H, z), 0x8a8a86, .4); solid(-32, H, z, 28.6, .15, 2.75, 0x777777); } }
  for (let i = 0; i < 5; i++) { const x = X0 + 2 + i * 6; B.steel.add(rbox(.12, .5, 21.6, .02), mtx(x, 7.55, -36), 0x6a4a3a, .5); for (const z of [-46.6, -25.4]) { B.steel.add(rbox(.25, 7.8, .25, .02), mtx(x, 3.9, z), 0x6a4a3a, .5); } }
  for (const x of [-39, -25]) for (const z of [-40, -31]) { B.dark.add(rbox(1.5, .08, .22, .02), mtx(x, 5.6, z), 0x333333); B.lamp.add(rbox(1.4, .03, .16, .01), mtx(x, 5.55, z), 0xfff4e0); B.dark.add(cylG(.01, .01, 1.9, 5), mtx(x, 6.55, z), 0x222222); }
  for (const x of [-44, -40.4]) { for (const y of [.15, 1.7, 3.2]) { B.wood.add(rbox(1.2, .06, 8, .01), mtx(x, y, -40), 0x9c8866, .8); } for (const z of [-44, -40, -36]) for (const s of [-.58, .58]) B.paint.add(rbox(.09, 4.2, .09, .01), mtx(x + s, 2.1, z), 0x2450a0); solid(x, 1.9, -40, 1.25, 3.8, 8, 0x6a5a48, 'wood'); for (let i = 0; i < 9; i++) { const y = [.18, 1.73, 3.23][i % 3], w = srand(.6, 1); B.wood.add(rbox(w, srand(.5, 1.0), srand(.7, 1.1), .01), mtx(x + srand(-.1, .1), y + .4, -43.3 + i * .85), 0xb79a70, .8); } }
}
function initMats() {
  TEX.sign = { map: signTex() }; TEX.soot = { map: sootTex() };
  M = { paint: mat({ tex: 'paint', grime: .75, metal: .55, ns: .9 }), steel: mat({ tex: 'metal', grime: .5, metal: .85 }), dark: mat({ tex: 'gun', color: 0xffffff, metal: .25, rough: 1 }), conc: mat({ tex: 'concrete', grime: .8 }), wood: mat({ tex: 'wood', grime: .35 }), cloth: mat({ tex: 'cloth' }), rubber: mat({ tex: 'gun', metal: 0, rough: 1.2 }), glass: mat({ tex: null, color: 0xffffff, rough: .06, metal: .3, envMapIntensity: 1.6 }), plaster: mat({ tex: 'plaster', metal: 0 }), leaf: mat({ tex: null, rough: .85, metal: 0, side: THREE.DoubleSide }), lamp: mat({ tex: null, rough: .2, metal: 0, emissive: 0xffe2b0, emissiveIntensity: 1.6 }),
    soot: mat({ tex: 'soot', kind: 'decal', rough: 1, metal: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), brick: mat({ tex: 'brick', metal: 0 }), tin: mat({ tex: 'tin', metal: .5, grime: .6 }),
    wall: mat({ tex: 'plaster', metal: 0, kind: 'wall', ns: 1.2 }), stone: mat({ tex: 'stone', metal: 0, ns: 1, grime: .7, color: 0xd8d4cc }), tile: mat({ tex: 'tile', metal: 0, ns: 1.2, side: THREE.DoubleSide }), gloss: mat({ tex: null, rough: .34, metal: 0, envMapIntensity: .9 }), iron: mat({ tex: null, rough: .5, metal: .4 }), sign: mat({ tex: 'sign', rough: .6, metal: 0 }), awn: mat({ tex: null, rough: .9, metal: 0, side: THREE.DoubleSide }), water: mat({ tex: null, rough: .05, metal: .1, envMapIntensity: 1.5, transparent: true, opacity: .82 }) };
  M.wood.color.setScalar(1.7); M.wall.color.setRGB(1.28, 1.36, 1.42); M.tile.color.setScalar(.75); M.wall.userData.u = { tBrick: { value: TEX.brick.map } };
}
function buildWorld() {
  [['PORTLINE', 'WORLDWIDE CONTAINER SERVICE', '#e9e6dc'], ['NORDHAV', 'SHIPPING & LOGISTICS', '#f0ede4'], ['MERIDIA', 'OCEAN FREIGHT', '#e8d9a8'], ['KESTREL', 'INTERMODAL', '#dfe6ea']].forEach(a => LOGOS.push({ m: logoTex(...a), b: new Builder() }));
  const c = container; // the yard, laid out by hand: [x, z, axis, length, stack]
  [[15.5, 17, 'x', 12.2, 2], [29, 17, 'x', 12.2, 3], [13, 24, 'x', 6.1, 1], [24, 24.5, 'x', 12.2, 2], [41, 22, 'z', 12.2, 2], [12.5, 32, 'z', 12.2, 2], [22, 32.5, 'x', 12.2, 1], [22, 35.2, 'x', 12.2, 2], [35.5, 33, 'x', 6.1, 1], [35, 41, 'x', 12.2, 2], [17, 43.5, 'x', 6.1, 1], [47, 38, 'z', 12.2, 3],
    [-11, 19, 'z', 12.2, 2], [-18, 16.5, 'z', 6.1, 1], [-26, 17, 'x', 12.2, 3], [-40, 17, 'x', 12.2, 2], [-20.5, 26, 'x', 12.2, 1], [-34, 25, 'z', 12.2, 2], [-45.5, 29, 'z', 12.2, 2], [-12, 34, 'x', 12.2, 2], [-26, 34, 'x', 12.2, 2], [-22, 43, 'x', 12.2, 1], [-38, 40, 'x', 12.2, 3],
    [-11.5, -4, 'z', 12.2, 1], [-24, -2, 'x', 12.2, 2], [-24, -9, 'x', 6.1, 1], [-38, -4, 'z', 12.2, 3], [-46.5, -8, 'z', 12.2, 2], [12, -3, 'z', 12.2, 2], [20, -6, 'x', 6.1, 1], [23.5, 1.2, 'x', 12.2, 1], [44, -2, 'z', 12.2, 2], [-10.5, -30, 'z', 12.2, 2], [-9.5, -42, 'x', 6.1, 1], [11, -28, 'z', 6.1, 1], [14.5, -40, 'x', 12.2, 2], [44, -32, 'z', 12.2, 3], [3, -47, 'x', 12.2, 2], [0, -24, 'x', 6.1, 1]].forEach(a => c(...a));
  // backdrop stacks outside the wall
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = srand(66, 84); c(Math.cos(a) * r, Math.sin(a) * r, srand() > .5 ? 'x' : 'z', 12.2, Math.floor(srand(2, 6))); }
  warehouse(); crane(B, 30, -22, 1); for (const a of [-1, 1]) for (const b of [-1, 1]) { solid(30 + a * 6, 10, -22 + b * 7, .8, 20, .8, 0xd08a18); solid(30 + a * 6, .8, -22 + b * 7, 2.6, 1.4, .9, 0xd08a18); }
  for (const z of [-15, -29]) for (const s of [-1, 1]) B.steel.add(rbox(44, .05, .07, .01), mtx(28, .012, z + s * .08), 0x8a6a55, 1); // rails
  truck(-3.2, 9, 1, 0x5c6a4a); truck(33, 7.5, -1, 0x9a9b95); truck(-28, -19, 1, 0x32506b);
  [[2.4, 21], [5, 20.4], [-1.5, -6], [1, -6.2], [6.2, -14], [-4, -15], [8, 9], [17, 9.5], [-14, 8], [-31, 8.5], [38, -9], [22, -13]].forEach(p => barrier(p[0], p[1], 'x')); [[6.5, 30], [-5.5, 28], [-1, 2], [26, 11], [-20, 7], [20, -34], [-3, -33], [4.5, -36]].forEach(p => barrier(p[0], p[1], 'z'));
  sandbags(0, 33, 'x', 3.2, 5); sandbags(4, 4, 'x', 2.8, 5); sandbags(-7, -17, 'z', 2.8, 5); sandbags(5, -20, 'x', 3, 6); sandbags(-33, -21, 'x', 3.2, 5); sandbags(18, 5.5, 'z', 2.6, 5); sandbags(38, 12, 'x', 3, 5); sandbags(-28, 10, 'z', 2.4, 5); sandbags(-36, -30, 'x', 3, 5);
  [[-6.6, 38.5, 1.1], [-7.4, 39.8, .8], [7.5, 38, 1.1], [7.8, 36.8, .8], [8.4, 12.5, 1.1], [-16, 11.5, 1.1], [-16.2, 10.2, .85], [-5.5, -9, 1.1], [3.5, -10.5, 1], [16, -16, 1.1], [17.3, -15.6, .9], [33, -4, 1.1], [34.2, -3.8, .8], [-33, 2, 1.1], [-26, -33, 1.2], [-24.6, -33.2, 1], [-25, -43, 1.2], [-23.6, -42.6, 1], [-34, -44, 1.2], [29, 28.5, 1.1], [30, 29.5, .8], [-31, 30, 1.1], [38, -40, 1.2], [27, -42, 1], [-41, 10, 1.1]].forEach((p, i) => crate(p[0], p[1], p[2], 0, i % 3 === 1 ? .22 : 0)); crate(-6.65, 38.5, .7, 1.1, 0); crate(-26, -33, .8, 1.2, 0); crate(16, -16, .75, 1.1, 0);
  [[-3, 40, 0, .3], [-3, 40, .14, .1], [-3.05, 40, .28, .5], [9, 28, 0, .8], [-30, -28.5, 0, .2], [24, -10, 0, 1.2], [24, -10, .14, 1.0], [-8, -10.5, 0, .4], [40, 14.5, 0, 0]].forEach(p => pallet(p[0], p[1], p[2], p[3]));
  [[3.2, 26.5, 0], [3.2, 26.5, 1], [3.2, 26.5, 2], [4.0, 27.2, 0], [-17, -12, 0], [-17, -12, 1], [-16, -12.6, 0], [36, -13, 0], [36, -13, 1]].forEach(p => tire(p[0], .14 + p[2] * .27, p[1], .5, .27, 'y', false)); solid(3.2, .4, 26.5, .85, .8, .85, 0x222222, 'sand'); solid(-17, .28, -12, .85, .55, .85, 0x222222, 'sand');
  [[-1.6, 27], [-2.3, 27.3], [9.3, 5], [9.6, 5.8], [-8, 11], [6.8, -5], [2.4, -17], [-15, -20], [-35, -34], [-21.5, -36], [21, -22], [21.6, -22.6], [38, 4], [-30, 6.2], [28, 20.4], [-9, -22.5], [35, -30], [-17, 30], [-40, -16]].forEach((p, i) => barrel(p[0], p[1], i % 5 !== 1));
  [[-7.5, 14.5, 2.4], [8, -9, -.8], [-21, -22.5, .8], [37, 27, 2.6], [-41, 34.5, .5], [36, -46, -.5]].forEach(p => lamp(...p));
  for (const [x, z, r] of [[23, -47, 0]]) { }
  // perimeter wall with barbed wire
  for (const [ax, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) { for (let i = 0; i < 26; i++) { const p = -50 + i * 4, X = ax === 'x'; B.conc.add(rbox(X ? 3.97 : .28, 3.6, X ? .28 : 3.97, .02), mtx(X ? p : s * HALF, 1.8, X ? s * HALF : p), new THREE.Color(1, 1, 1).multiplyScalar(srand(.75, 1.05)), .333); B.steel.add(cylG(.025, .025, .8, 6), mtx(X ? p : s * HALF, 3.95, X ? s * HALF : p), 0x777777); } for (const y of [3.8, 4.0, 4.2, 4.33]) B.dark.add(new THREE.BoxGeometry(ax === 'x' ? 104 : .012, .012, ax === 'x' ? .012 : 104), mtx(ax === 'x' ? 0 : s * HALF, y, ax === 'x' ? s * HALF : 0), 0x555555); solid(ax === 'x' ? 0 : s * HALF, 3, ax === 'x' ? s * HALF : 0, ax === 'x' ? 105 : .3, 6, ax === 'x' ? .3 : 105, 0x99958c, 'concrete', { wall: 1 }); }
  // distance: cranes, sheds, stacks, a moored ship
  const F = { dark: new Builder() }; crane(F, -95, -120, 1.7, 0x5a4a44, true); crane(F, -40, -160, 1.7, 0x48566a, true); crane(F, 40, -150, 1.8, 0x5a4a44, true); crane(F, 120, -80, 1.6, 0x48566a, true); crane(F, -140, 20, 1.6, 0x5a4a44, true);
  const bx = (w, h, d, x, z, c = 0x4a4d52, y = 0) => F.dark.add(new THREE.BoxGeometry(w, h, d), mtx(x, y + h / 2, z), c, .1); bx(150, 14, 24, 20, -210, 0x3a2220); bx(18, 26, 20, 80, -210, 0x9a968c, 14); for (let i = 0; i < 40; i++) bx(12, srand(8, 24), 5, -45 + (i % 9) * 13, -205 + (i % 3) * 5, CCOL[i % 9], 10);
  for (let i = 0; i < 34; i++) { const a = srand(0, 6.283), r = srand(130, 330); bx(srand(18, 50), srand(9, 34), srand(16, 40), Math.cos(a) * r, Math.sin(a) * r, [0x5a5650, 0x4c5258, 0x655a50][i % 3]); } for (const [x, z] of [[-190, 60], [-180, 75], [170, 120], [60, 220]]) F.dark.add(cylG(3, 4.5, 70, 14), mtx(x, 35, z), 0x7a6a62, .1);
  for (const [x, z] of [[100, 40], [112, 60], [96, 66]]) F.dark.add(cylG(9, 9, 13, 28), mtx(x, 6.5, z), 0x8f8c84, .1);
  scene.add(F.dark.mesh(M.dark, false, false));
  for (const g of groups) if (B[g].P.length) scene.add(B[g].mesh(M[g], g !== 'lamp' && g !== 'soot')); flushProps(); LOGOS.forEach(l => { if (l.b.P.length) { const m = l.b.mesh(l.m, false); m.renderOrder = 1; scene.add(m); } });

  // painted ground markings
  const cv = document.createElement('canvas'); cv.width = cv.height = 2048; const x = cv.getContext('2d'), K = 2048 / 112; x.scale(K, K); x.translate(56, 56); x.lineWidth = .14; x.strokeStyle = '#c9971c'; x.fillStyle = '#d8d4c6';
  const L = (a, b, d, e) => { x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); }; L(-7.6, -50, -7.6, 50); L(8.3, -50, 8.3, 50); L(-50, 13, -7.6, 13); L(8.3, 13, 50, 13); L(-50, -12, -7.6, -12); L(8.3, -11, 50, -11);
  x.strokeStyle = '#d8d4c6'; for (let i = -48; i < 48; i += 4) L(.4, i, .4, i + 1.9); for (let i = 0; i < 9; i++) x.fillRect(-6.5 + i * 1.6, 13.8, .8, 2.6); x.font = '700 2.6px "Saira Condensed", Arial'; x.textAlign = 'center'; [['BAY 04', 3.6, 40], ['BAY 03', -3.4, -2], ['SLOW', 4.6, 9], ['KEEP CLEAR', -33, -22.6], ['DOCK 7', 28, 13.3]].forEach(t => x.fillText(...t));
  x.fillStyle = '#c9971c'; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(-37 + i * .6, -24.6); x.lineTo(-36.7 + i * .6, -24.6); x.lineTo(-37.1 + i * .6, -23.6); x.lineTo(-37.4 + i * .6, -23.6); x.fill(); }
  const mt = new THREE.CanvasTexture(cv); mt.flipY = false; mt.anisotropy = 8; mt.colorSpace = THREE.SRGBColorSpace; U.tMark.value = mt;
  const gg = new THREE.PlaneGeometry(700, 700, 1, 1).rotateX(-Math.PI / 2), uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, gg.attributes.position.getX(i) / 4, gg.attributes.position.getZ(i) / 4);
  const gm = mat({ tex: 'ground', kind: 'ground', ns: .7 }); gm.vertexColors = false; ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; scene.add(ground);

  MAPS.port.lights = [[-39, 5.2, -36], [-25, 5.2, -36]];
}

/* ---------- baked sky visibility + one sun bounce in a 3D probe grid ---------- */
async function bakeGI(step) {
  const phone = coarse(), S = phone ? 2 : 1.5, SY = phone ? 1.8 : 1.4, N = phone ? 57 : 76, NY = phone ? 7 : 9, ox = -57, oy = -.3, D = new Float32Array(N * N * NY * 4), ok = new Uint8Array(N * N * NY), up = [], dn = [];
  for (let i = 0; i < 14; i++) { const y = Math.sqrt((i + .5) / 14), a = i * 2.39996, r = Math.sqrt(1 - y * y); up.push([Math.cos(a) * r, y, Math.sin(a) * r]); } for (let i = 0; i < 10; i++) { const y = -.85 + i * .13, a = i * 2.39996, r = Math.sqrt(1 - y * y); dn.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const near = boxes.filter(b => !b.barrel), inside = (x, y, z) => near.some(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1);
  // the same test as rayWorld, but on a flat list of numbers: this runs hundreds of thousands of times
  const L = boxes.filter(b => !b.off), nb = L.length, F = new Float64Array(nb * 6); L.forEach((b, i) => F.set([b.x0, b.x1, b.y0, b.y1, b.z0, b.z1], i * 6)); let hb = -1, ha = 0;
  const cast = (ox, oy, oz, dx, dy, dz, max, any) => {
    let best = max; hb = -1; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    for (let e = 0, o = 0; e < nb; e++, o += 6) {
      let a = (F[o] - ox) * ix, c = (F[o + 1] - ox) * ix, n = a < c ? a : c, f = a < c ? c : a, k = 0; if (f < 0 || n > best) continue;
      a = (F[o + 4] - oz) * iz; c = (F[o + 5] - oz) * iz; let m = a < c ? a : c, g = a < c ? c : a; if (m > n) { n = m; k = 2; } if (g < f) f = g; if (n > f) continue;
      a = (F[o + 2] - oy) * iy; c = (F[o + 3] - oy) * iy; m = a < c ? a : c; g = a < c ? c : a; if (m > n) { n = m; k = 1; } if (g < f) f = g;
      if (n <= f && n > 0 && n < best) { best = n; hb = e; ha = k; if (any) return best; }
    } return best;
  };
  for (let k = 0; k < N; k++) {
    for (let j = 0; j < NY; j++) for (let i = 0; i < N; i++) {
      const x = ox + (i + .5) * S, y = Math.max(.12, oy + (j + .5) * SY), z = ox + (k + .5) * S, q = i + N * (j + NY * k); if (inside(x, y, z)) continue; ok[q] = 1; let vis = 0, r = 0, g = 0, b = 0;
      const bounce = (d, w) => { let t = cast(x, y, z, d[0], d[1], d[2], 40), B = hb < 0 ? null : L[hb], ax = ha; if (d[1] < 0 && -y / d[1] < t) { t = -y / d[1]; B = null; ax = 1; } else if (!B) return false; const s = -Math.sign(d[ax]), nx = ax === 0 ? s : 0, ny = ax === 1 ? s : 0, nz = ax === 2 ? s : 0, nl = Math.max(0, nx * SUN.x + ny * SUN.y + nz * SUN.z), c = B ? [B.r, B.g, B.b] : MAP.gr; let l = .10; if (nl > 0) { cast(x + d[0] * t + nx * .03, y + d[1] * t + ny * .03, z + d[2] * t + nz * .03, SUN.x, SUN.y, SUN.z, 70, true); if (hb < 0) l += nl * 2.6; } r += c[0] * l * w; g += c[1] * l * .93 * w; b += c[2] * l * .82 * w; return true; };
      for (const d of up) if (!bounce(d, 1)) vis++; for (const d of dn) bounce(d, 1); D[q * 4] = r / 24; D[q * 4 + 1] = g / 24; D[q * 4 + 2] = b / 24; D[q * 4 + 3] = vis / 14;
    } if (k % 5 === 0) await step(k / N);
  }
  for (let pass = 0; pass < 2; pass++) { const o2 = ok.slice(); for (let k = 0; k < N; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < N; i++) { const q = i + N * (j + NY * k); if (o2[q]) continue; let n = 0; const s = [0, 0, 0, 0]; for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const I = i + a, J = j + b, K = k + c; if (I < 0 || J < 0 || K < 0 || I >= N || J >= NY || K >= N) continue; const p = I + N * (J + NY * K); if (!o2[p]) continue; n++; for (let e = 0; e < 4; e++) s[e] += D[p * 4 + e]; } if (n) { ok[q] = 1; for (let e = 0; e < 4; e++) D[q * 4 + e] = s[e] / n; } } }
  const half = new Uint16Array(D.length); for (let i = 0; i < D.length; i++) half[i] = THREE.DataUtils.toHalfFloat(D[i]); const t = new THREE.Data3DTexture(half, N, NY, N); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.giT.value = t; U.giO.value = v3(ox, oy, ox); U.giS.value = v3(N * S, NY * SY, N * S);
}

/* ---------- navigation: A* on a 1 m grid ---------- */
const NG = 104, nav = new Uint8Array(NG * NG), navI = (x, z) => clamp(Math.floor(x + HALF), 0, NG - 1) + NG * clamp(Math.floor(z + HALF), 0, NG - 1), navP = i => v3(i % NG - HALF + .5, 0, Math.floor(i / NG) - HALF + .5);
function buildNav() {
  nav.fill(0); for (const b of boxes) { if (b.off || b.y0 > 1.7 || b.y1 < .3) continue; const r = .42; for (let z = Math.max(0, Math.floor(b.z0 - r + HALF)); z <= Math.min(NG - 1, b.z1 + r + HALF); z++) for (let x = Math.max(0, Math.floor(b.x0 - r + HALF)); x <= Math.min(NG - 1, b.x1 + r + HALF); x++) { const cx = x - HALF + .5, cz = z - HALF + .5; if (cx > b.x0 - r && cx < b.x1 + r && cz > b.z0 - r && cz < b.z1 + r) nav[x + NG * z] = 1; } }
  const s = navI(...MAP.seed), q = [s], seen = new Uint8Array(NG * NG); seen[s] = 1; while (q.length) { const c = q.pop(); for (const d of [1, -1, NG, -NG]) { const n = c + d; if (n >= 0 && n < NG * NG && !seen[n] && !nav[n]) { seen[n] = 1; q.push(n); } } } for (let i = 0; i < nav.length; i++) if (!seen[i]) nav[i] = 1; // drop unreachable pockets
}
function freeCell(p) { let i = navI(p.x, p.z); if (!nav[i]) return i; for (let r = 1; r < 6; r++) for (let a = 0; a < 16; a++) { i = navI(p.x + Math.cos(a * .393) * r, p.z + Math.sin(a * .393) * r); if (!nav[i]) return i; } return i; }
const _g = new Float32Array(NG * NG), _from = new Int32Array(NG * NG);
function findPath(a, b) {
  const s = freeCell(a), e = freeCell(b); if (s === e) return [navP(e)]; _g.fill(1e9); _from.fill(-1); const ex = e % NG, ez = Math.floor(e / NG), h = i => Math.hypot(i % NG - ex, Math.floor(i / NG) - ez), H = [[h(s), s]]; _g[s] = 0; let it = 0;
  const push = x => { H.push(x); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return t; };
  while (H.length && it++ < 9000) {
    const [, c] = pop(); if (c === e) break; const x = c % NG, z = Math.floor(c / NG); for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= NG || Z >= NG) continue; const n = X + NG * Z; if (nav[n] || (dx && dz && (nav[x + NG * Z] || nav[X + NG * z]))) continue; const g = _g[c] + Math.hypot(dx, dz); if (g < _g[n]) { _g[n] = g; _from[n] = c; push([g + h(n), n]); } }
  }
  if (_from[e] < 0) return null; const o = []; for (let c = e; c !== s && c >= 0; c = _from[c]) o.push(c); o.reverse(); const P = o.map(navP), clear = (p, q) => { const l = p.distanceTo(q), n = Math.ceil(l * 2.5); for (let i = 1; i <= n; i++) { const t = i / n; if (nav[navI(lerp(p.x, q.x, t), lerp(p.z, q.z, t))]) return false; } return true; };
  const out = []; let cur = navP(s), i = 0; while (i < P.length) { let j = Math.min(P.length - 1, i + 14); while (j > i && !clear(cur, P[j])) j--; out.push(P[j]); cur = P[j]; i = j + 1; } return out;
}
