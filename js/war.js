// The battlefield: scanned surfaces and objects (Poly Haven, CC0), rubble, blast marks, wrecks, fires and smoke.
const PROP = {}, SURFACES = { brick: 1, tile: 1, tin: 1, plaster: 1, cobble: 1, debris: 0 };
async function loadWar() { // everything at once: most of the time is waiting for the files
  const jobs = [], own = f => jobs.push(f()); 
  for (const [n, u] of [['gwood', 'tWood'], ['gsteel', 'tSteel']]) own(async () => { const t = await picture(`war/${n}.webp`, n === 'gwood', true); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; U[u].value = t; });
  for (const n in SURFACES) own(async () => { const [map, normalMap, orm] = await Promise.all([picture(`war/${n}.webp`, true, true), ...(SURFACES[n] ? [picture(`war/${n}_n.webp`, false, true), picture(`war/${n}_a.webp`, false, true)] : [])]); TEX[n] = { map, normalMap, orm }; if (n === 'plaster') for (const t of [map, normalMap, orm]) t.repeat.set(1.6, 1.6); if (n === 'cobble') { const t = U.tGrit.value = map.clone(); t.anisotropy = 2; t.needsUpdate = true; } if (n === 'debris') { map.anisotropy = 2; U.tDebris.value = map; } });
  own(async () => {
    const b = await new Response((await get('war/props.bin' + V)).body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(), h = new Uint32Array(b, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))), o = 4 + h, looks = {};
    await Promise.all([...new Set(Object.keys(H).map(k => k.split('/')[0] + (k.endsWith('_b') && /rifle/.test(k) ? '_b' : '')))].map(async k => { const [map, normalMap, orm] = await Promise.all(['', '_n', '_a'].map((e, i) => picture(`war/${k}${e}.webp`, !i, true, coarse(), false))); looks[k] = { map, normalMap, orm }; }));
    for (const [k, p] of Object.entries(H)) { const g = new THREE.BufferGeometry(), set = (n, T, at, c, norm) => g.setAttribute(n, new THREE.BufferAttribute(new T(b, o + at, p.n * c), c, norm)); set('position', Float32Array, p.p, 3); set('uv', Float32Array, p.u, 2); set('normal', Int8Array, p.m, 4, true); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o + p.x, p.i), 1)); g.computeBoundingSphere(); const l = k.split('/')[0] + (k.endsWith('_b') && /rifle/.test(k) ? '_b' : ''); TEX['p:' + l] = looks[l]; PROP[k] = { geo: g, lo: p.lo, hi: p.hi, tex: 'p:' + l }; }
  });
  await Promise.all(jobs);
}
const propMat = k => { const p = PROP[k]; if (!p.mat) { p.mat = mat({ tex: p.tex, metal: /rifle|pistol/.test(k) ? .9 : .6, rough: 1 }); p.mat.vertexColors = false; } return p.mat; };
let _put = {}; const _rocks = ['_a', '_b', '_c', '_d'].map(k => 'namaqualand_rocks_01/' + k);
function prop(k, x, y, z, ry = 0, s = 1, c = 0xffffff, rx = 0, rz = 0) { const m = mtx(x, y, z, rx, ry, rz); m.scale(typeof s === 'number' ? v3(s, s, s) : v3(...s)); if (k.startsWith('nama')) { const p = PROP[k]; m.multiply(mtx(-(p.lo[0] + p.hi[0]) / 2, 0, 0)); } (_put[k] ||= []).push([m, new THREE.Color(c)]); }
function flushProps() { for (const k in _put) for (const s of [1, -1]) { const L = _put[k].filter(([m]) => (m.elements[14] >= 0 ? 1 : -1) === s); if (!L.length) continue; const o = new THREE.InstancedMesh(PROP[k].geo, propMat(k), L.length); L.forEach(([m, c], i) => { o.setMatrixAt(i, m); o.setColorAt(i, c); }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); scene.add(o); } _put = {}; }

/* ---------- marks: blasts, soot over windows, bullet holes ---------- */
function sootTex() {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 512; const x = c.getContext('2d'), im = x.createImageData(1536, 512), D = im.data;
  for (let j = 0; j < 512; j++) for (let i = 0; i < 1024; i++) { const u = (i % 512) / 256 - 1, v = j / 256 - 1, q = (j * 1536 + i) * 4; let a; if (i < 512) { const r = Math.hypot(u, v), t = Math.atan2(v, u), n = noise3(Math.cos(t) * 5 + 9, Math.sin(t) * 5 + 9, r * 1.2), m = noise3(u * 7 + 9, v * 7 + 9, 2); a = smooth(.95, .15, r + (n - .5) * .75) * (.55 + .7 * m); } else { const h = (1 - v) / 2, w = .42 + .45 * h, n = noise3(u * 3 + 5, h * 5 + 3, 7), m = noise3(u * 9 + 5, h * 4 + 3, 1); a = smooth(1, .3, Math.abs(u) / w + (n - .5) * .7) * smooth(1, .15, h + (m - .5) * .3) * smooth(0, .04, h); } D[q] = D[q + 1] = D[q + 2] = 16 + 14 * a; D[q + 3] = 235 * clamp(a) * smooth(1, .9, Math.abs(u)) * smooth(1, .9, Math.abs(v) * (i < 512 ? 1 : .9)); }
  x.putImageData(im, 0, 0); let seed = 5; const r = (a, b) => { seed = (seed * 16807) % 2147483647; return a + seed / 2147483647 * (b - a); }; for (let k = 0; k < 26; k++) { const X = 1024 + 256 + r(-1, 1) * r(20, 215), Y = 256 + r(-1, 1) * r(20, 215), q = r(5, 13); const p = (R, col, n) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < n; i++) { const t = i / n * 6.283, w = R * r(.7, 1.25); x.lineTo(X + Math.cos(t) * w, Y + Math.sin(t) * w); } x.fill(); }; p(q * 2.1, 'rgba(205,196,180,.55)', 11); p(q * 1.45, 'rgba(120,108,94,.9)', 10); p(q * .7, 'rgba(18,16,14,1)', 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function mark(m, w, h, i) { if (MAPNEW === 'solana' && (i !== 2 || srand() < .55)) return; // the town is lived in: a few bullet holes, no soot
  const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (u.getX(k) + i) / 3); B.soot.add(g, m, 0xffffff, -1); }

/* ---------- rubble ---------- */
const _chunk = [0, 1, 2].map(k => { const g = new THREE.DodecahedronGeometry(1, 0).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 100)), h = Math.abs(Math.sin(a[0] * 12.9 + a[1] * 78.2 + a[2] * 37.7 + k * 9)) % 1, q = .72 + .5 * h; p.setXYZ(i, p.getX(i) * q, p.getY(i) * q * .7, p.getZ(i) * q); } g.computeVertexNormals(); return g; });
function rubble(x, z, r = 1, h = .4, n = 40, y = 0) { // a heap of broken wall: big pieces in the middle, bricks and dust round it
  if (MAPNEW === 'solana') return;
  for (let i = 0; i < n; i++) { const a = srand(0, 6.283), d = Math.sqrt(srand()) * r, k = 1 - d / r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = y + h * k * srand(.35, 1), t = srand();
    if (t < .42) B.brick.add(bx3(.21, .07, .10), mtx(px, py + .03, pz, srand(-.7, .7), srand(0, 6), srand(-.6, .6)), tone(0xa8948a, .5, .95), 1.2); else { const s = srand(.05, .13) + k * srand(.02, .15); B.stone.add(_chunk[Math.floor(srand(0, 3))], mtx(px, py + s * .3, pz, srand(0, 6), srand(0, 6), srand(0, 6)).scale(v3(s * srand(.8, 1.5), s, s)), tone(0xa9a196, .55, 1.05), 1.1); } }
  for (let i = 0; i < n / 9; i++) { const a = srand(0, 6.283), d = r * srand(.5, 1.15); prop(_rocks[Math.floor(srand(0, 4))], x + Math.cos(a) * d, y - .015, z + Math.sin(a) * d, srand(0, 6), srand(.7, 1.5), tone(0xb8b0a6, .7, 1)); }
  if (h > .3) for (let i = 0; i < 3; i++) { const a = srand(0, 6.283), l = srand(.5, 1.1); beam('iron', [x + Math.cos(a) * r * .3, y + h * .3, z + Math.sin(a) * r * .3], [x + Math.cos(a) * (r * .3 + l * .6), y + h * .5 + l * .5, z + Math.sin(a) * (r * .3 + l * .6)], .008, 0x4a3024, 5); }
}
function pergola(x0, z0, x1, z1, h) { // an open room on top of a house: a low stone edge, beams across, climbing plants for shade
  const C = 0xf0e4cc, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0; for (const s of [-1, 1]) { B.wall.add(bx3(W, .34, .4), mtx(cx, h + .17, cz + s * (D / 2 - .2)), C, .25); B.wall.add(bx3(.4, .34, D), mtx(cx + s * (W / 2 - .2), h + .17, cz), C, .25); B.stone.add(rbox(W + .16, .10, .56, .015), mtx(cx, h + .38, cz + s * (D / 2 - .2)), STONE, .6); B.stone.add(rbox(.56, .10, D + .16, .015), mtx(cx + s * (W / 2 - .2), h + .38, cz), STONE, .6); }
  const n = Math.round(D / 1.15); for (let i = 1; i < n; i++) B.wood.add(rbox(W + .5, .17, .12, .012), mtx(cx, h + .52, z0 + i * D / n), tone(0x9a7048, .85, 1.1), .9); for (let i = 1; i < 6; i++) B.wood.add(rbox(.09, .10, D + .4, .01), mtx(x0 + i * W / 6, h + .65, cz), tone(0xa67c50, .85, 1.1), .9);
  for (let i = 0; i < 26; i++) { const e = srand() < .6, X = e ? srand(x0 + .5, x1 - .5) : (srand() > .5 ? x0 + .4 : x1 - .4), Z = e ? (srand() > .5 ? z0 + srand(.3, 1.8) : z1 - srand(.3, 1.8)) : srand(z0 + .5, z1 - .5); leaves(X, h + .74, Z, srand(.5, .9), .16, srand(.5, .9), 60, .075, sp([0x4c7a35, 0x5b8638, 0x3b6a33]), i % 3 ? null : 0xc2477f); }
}
const brokenTop = pergola;

/* ---------- cover, made of what an army leaves behind; the caller adds the collision box ---------- */
let _sack; const sack = () => { if (!_sack) { _sack = new THREE.SphereGeometry(1, 8, 6); const p = _sack.attributes.position, f = a => Math.sign(a) * Math.pow(Math.abs(a), .55); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)) * .275, f(p.getY(i)) * .085 * (1 - .35 * p.getX(i) ** 4), f(p.getZ(i)) * .17 * (1 - .3 * p.getX(i) ** 4)); _sack.computeVertexNormals(); } return _sack; };
function bagWall(x, z, w, d, h) { // sandbags round the outside, closed on top
  const n = Math.round(h / .145); for (let r = 0; r < n; r++) { const run = (ax, len, b) => { const c = Math.max(1, Math.round(len / .52)), q = len / c; for (let i = 0; i < c; i++) { const o = -len / 2 + (i + .5) * q + (r % 2 ? q * .22 : -q * .22) * (i && i < c - 1 ? 1 : .3); B.cloth.add(sack(), mtx(ax ? x + o : x + b, .08 + r * .145, ax ? z + b : z + o, srand(-.07, .07), (ax ? 0 : Math.PI / 2) + srand(-.13, .13), srand(-.05, .05)), tone(0x857860, .5, .95), 2); } };
    for (const s of [-1, 1]) { run(1, w, s * (d / 2 - .17)); if (d > .75) run(0, d - .5, s * (w / 2 - .17)); } if (r === n - 1 && d > .7) for (let b = -d / 2 + .45; b < d / 2 - .3; b += .3) run(1, w - .3, b); }
}
function blastWall(x, z, w, d, h) { // concrete barriers set end to end, with rubble between
  const X = w > d, L = Math.max(w, d), n = Math.max(1, Math.round(L / 1.55)), q = L / n, D = Math.min(w, d); for (let i = 0; i < n; i++) { const o = -L / 2 + (i + .5) * q; prop('concrete_road_barrier', x + (X ? o : srand(-.03, .03)), 0, z + (X ? srand(-.03, .03) : o), (X ? 0 : Math.PI / 2) + (srand() > .5 ? Math.PI : 0) + srand(-.03, .03), [q / 1.56, h / .80, D / .64], tone(0xffffff, .72, 1.05)); }
}
function tWall(x, z, n, ax, h = 3.1) { // a tall garden wall with a stone cap and a flower bed along its foot
  const X = ax === 'x', L = n * 1.5, at = (a, y, b) => X ? mtx(x + a, y, z + b) : mtx(x + b, y, z + a, 0, Math.PI / 2, 0), put = (g, w, hh, d, a, y, b, c, uv = .6) => B[g].add(rbox(w, hh, d, .02), at(a, y, b), c, uv); put('wall', L, h, .30, 0, h / 2, 0, 0xf5e8cf, .25); put('stone', L + .2, .12, .5, 0, h + .05, 0, STONE);
  for (const s of [-1, 1]) { put('stone', .42, h + .2, .46, s * (L / 2 - .2), h / 2 + .1, 0, tone(STONE, .92, 1)); put('stone', .56, .12, .60, s * (L / 2 - .2), h + .24, 0, STONE); B.stone.add(new THREE.SphereGeometry(.19, 14, 10), at(s * (L / 2 - .2), h + .46, 0), STONE, .6); put('stone', L, .42, .10, 0, .21, s * .5, tone(STONE, .88, .98)); put('stone', .10, .42, .4, -L / 2 + .05, .21, s * .33, STONE); put('stone', .10, .42, .4, L / 2 - .05, .21, s * .33, STONE); put('dark', L - .1, .04, .4, 0, .38, s * .33, 0x3a2a1c, 1);
    for (let i = 0, k = Math.round(L / .42); i < k; i++) { const p = v3((i + .5) * L / k - L / 2, .5, s * .33).applyMatrix4(at(0, 0, 0)); bush(p.x, p.y, p.z, srand(.17, .23), sp([0x4c7a35, 0x628a40, 0x3b6a33]), sp([0xd8446e, 0xf0bd45, 0xf6f0ff])); } ivy(at(srand(-1, 1), .4, s * .15).multiply(mtx(0, 0, 0, 0, s > 0 ? 0 : Math.PI, 0)), L * .62, h - .3, 560, 0xc2477f); }
  solid(x, h / 2, z, X ? L : .32, h, X ? .32 : L, 0xe8dcc4, 'concrete'); solid(x, .25, z, X ? L : 1.1, .5, X ? 1.1 : L, 0xe8dcc4, 'concrete');
}
function crates(x, z, w, d, h, ry = 0) { // boxes stacked to fill a space
  const X = w >= d, L = X ? w : d, D = X ? d : w, nl = Math.max(1, Math.round(L / 1.24)), nd = Math.max(1, Math.round(D / .52)), nh = Math.max(1, Math.round(h / .46)), G = mtx(x, 0, z, 0, ry, 0);
  for (let k = 0; k < nh; k++) for (let i = 0; i < nl; i++) for (let j = 0; j < nd; j++) { const a = -L / 2 + (i + .5) * L / nl, b = -D / 2 + (j + .5) * D / nd, p = v3(X ? a : b, k * h / nh, X ? b : a).applyMatrix4(G); prop('wooden_military_crate', p.x, p.y, p.z, ry + (X ? 0 : Math.PI / 2) + (srand() > .5 ? Math.PI : 0), [L / nl / 1.25, h / nh / .464, D / nd / .53], tone(0xd2d8b4, .7, 1)); }
}
function wreck(x, z, dir) { // a burnt-out car
  if (MAPNEW === 'solana') return covered(x, z, dir); car(x, z, dir, tone(0x5a4236, .7, 1)); for (let i = 0; i < 2; i++) mark(mtx(x + srand(-.3, .3), .02 + i * .004, z + srand(-.5, .5), -Math.PI / 2, 0, srand(0, 6)), 6, 6.5, 0); rubble(x + 1.15, z + dir * 1.5, .5, .1, 9); rubble(x - 1.1, z - dir * 1.2, .5, .1, 9);
}
function covered(x, z, dir) { prop('covered_car', x, 0, z, dir > 0 ? 0 : Math.PI, [.97, .97, .93], dir > 0 ? new THREE.Color(5.2, 4.9, 4.2) : new THREE.Color(3.1, 3.7, 3.0)); solid(x, .5, z, 1.8, 1, 4, 0x8a8478); solid(x, 1.2, z - dir * .1, 1.5, .5, 2.2, 0x8a8478); }
const Smoke = { // columns of smoke over the town and small fires on the wrecks
  t: 0,
  update(dt) {
    const L = MAP?.fires; if (!L || dt > .2) return; const ph = coarse() ? .45 : 1;
    for (const f of L) { const d = Math.hypot(f.x - camera.position.x, f.z - camera.position.z); f.s = (f.s || 0) + dt * (f.big ? 1.5 : 2.6) * ph; f.f = (f.f || 0) + dt * (d < 45 && !f.big ? 44 * ph : 0);
      while (f.s > 1) { f.s--; const b = f.big, g = b ? rand(.045, .10) : rand(.07, .13); FX.add({ x: f.x + rand(-.4, .4) * (b ? 4 : 1), y: f.y + (b ? 0 : .5), z: f.z + rand(-.4, .4) * (b ? 4 : 1), vx: rand(.35, .8) * (b ? 2.2 : 1), vy: b ? rand(3.2, 4.6) : rand(1.1, 1.7), vz: rand(-.2, .3), s: b ? 3.2 : .3, gs: b ? 1.5 : .45, r: g, gr: g * .97, b: g * .93, a: b ? .8 : .42, life: b ? rand(11, 14) : rand(3.4, 5), vr: rand(-.12, .12), fin: .1 }); }
      while (f.f > 1) { f.f--; FX.add({ x: f.x + rand(-.45, .45) * f.k, y: f.y + rand(-.05, .15), z: f.z + rand(-.45, .45) * f.k, vy: rand(1.1, 2.6), vx: rand(-.15, .4), vz: rand(-.2, .2), s: rand(.10, .24) * f.k, gs: -.10, st: rand(1.5, 2.4), tile: 0, r: 7, gr: 2.7, b: .6, add: .92, a: .95, life: rand(.25, .7) }); if (Math.random() < .05) FX.add({ x: f.x, y: f.y + .4, z: f.z, vx: rand(-.4, .8), vy: rand(1, 2.4), vz: rand(-.5, .5), g: -.2, s: .012, r: 12, gr: 4, b: .8, add: 1, life: rand(1, 2.2) }); } }
  }
};

/* ---------- the two scanned guns take the place of the drawn ones ---------- */
function realGuns() { // the scans point along +x; in the game the barrel points to -z
  const put = (g, k, y, z) => { const m = new THREE.Mesh(PROP[k].geo, propMat(k)); m.rotation.y = Math.PI / 2; m.position.set(0, y, z); m.castShadow = m.receiveShadow = true; g.add(m); }, bare = g => { for (const c of [...g.children]) if (c.isMesh) g.remove(c); };
  { const o = VM.guns.pistol, K = 'service_pistol'; bare(o.g); bare(o.bolt); put(o.g, K, -.022, .002); put(o.bolt, K + '/move', -.022, .002); o.muzzle.set(0, .038, -.19); }
  { const o = VM.guns.scout, K = 'bolt_action_rifle_7_62', y = -.030, z = -.300; bare(o.g); bare(o.bolt); bare(o.mag); put(o.g, K, y, z); put(o.g, K + '/main_b', y, z); put(o.bolt, K + '/move', y, z); o.muzzle.set(0, .022, -.91); }
}
