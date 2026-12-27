// The battlefield: scanned surfaces and objects (Poly Haven, CC0), rubble, blast marks, wrecks, fires and smoke.
const PROP = {}, PIC = {}, SURFACES = { plaster: 1, brick: 1, tile: 1, paving: 1, cobble: 1, debris: 1, tin: 1, burn: 0 };
async function loadWar() { // everything at once: most of the time is waiting for the files
  const jobs = [], own = f => jobs.push(f()); own(async () => { PIC.sky = await picture('war/sky.webp', false, false, false); });
  for (const [n, u] of [['gwood', 'tWood'], ['gsteel', 'tSteel']]) own(async () => { const t = await picture(`war/${n}.webp`, n === 'gwood', true); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; U[u].value = t; });
  for (const n in SURFACES) own(async () => { const [map, normalMap, orm] = await Promise.all([picture(`war/${n}.webp`, true, true), ...(SURFACES[n] ? [picture(`war/${n}_n.webp`, false, true), picture(`war/${n}_a.webp`, false, true)] : [])]); TEX[n] = { map, normalMap, orm }; });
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
function mark(m, w, h, i) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (u.getX(k) + i) / 3); B.soot.add(g, m, 0xffffff, -1); }

/* ---------- rubble ---------- */
const _chunk = [0, 1, 2].map(k => { const g = new THREE.DodecahedronGeometry(1, 0).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 100)), h = Math.abs(Math.sin(a[0] * 12.9 + a[1] * 78.2 + a[2] * 37.7 + k * 9)) % 1, q = .72 + .5 * h; p.setXYZ(i, p.getX(i) * q, p.getY(i) * q * .7, p.getZ(i) * q); } g.computeVertexNormals(); return g; });
function rubble(x, z, r = 1, h = .4, n = 40, y = 0) { // a heap of broken wall: big pieces in the middle, bricks and dust round it
  for (let i = 0; i < n; i++) { const a = srand(0, 6.283), d = Math.sqrt(srand()) * r, k = 1 - d / r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = y + h * k * srand(.35, 1), t = srand();
    if (t < .42) B.brick.add(bx3(.21, .07, .10), mtx(px, py + .03, pz, srand(-.7, .7), srand(0, 6), srand(-.6, .6)), tone(0xa8948a, .5, .95), 1.2); else { const s = srand(.05, .13) + k * srand(.02, .15); B.stone.add(_chunk[Math.floor(srand(0, 3))], mtx(px, py + s * .3, pz, srand(0, 6), srand(0, 6), srand(0, 6)).scale(v3(s * srand(.8, 1.5), s, s)), tone(0xa9a196, .55, 1.05), 1.1); } }
  for (let i = 0; i < n / 9; i++) { const a = srand(0, 6.283), d = r * srand(.5, 1.15); prop(_rocks[Math.floor(srand(0, 4))], x + Math.cos(a) * d, y - .015, z + Math.sin(a) * d, srand(0, 6), srand(.7, 1.5), tone(0xb8b0a6, .7, 1)); }
  if (h > .3) for (let i = 0; i < 3; i++) { const a = srand(0, 6.283), l = srand(.5, 1.1); beam('iron', [x + Math.cos(a) * r * .3, y + h * .3, z + Math.sin(a) * r * .3], [x + Math.cos(a) * (r * .3 + l * .6), y + h * .5 + l * .5, z + Math.sin(a) * (r * .3 + l * .6)], .008, 0x4a3024, 5); }
}
function brokenTop(x0, z0, x1, z1, h, fl = h) { // no roof left: a torn edge of wall, burnt rafters, sky behind the windows
  const T = .32, side = (ax, a0, a1, b) => { // a ragged edge: deep bites, a few tall stumps, bricks showing at the break
    let o = a0, H = srand(.8, 2.2), go = H; while (o < a1 - .02) { const w = Math.min(a1 - o, srand(.12, .34)); if (srand() < .13) go = srand() < .45 ? srand(0, .3) : srand(.5, 2.5); H = clamp(H + clamp(go - H, -.34, .34) * srand(.3, 1) + srand(-.07, .07), 0, 2.5); if (H > .06) { const at = y => ax === 'x' ? mtx(o + w / 2, y, b) : mtx(b, y, o + w / 2), t = tone(0xb9ab9b, .8, .95); B.wall.add(bx3(ax === 'x' ? w + .004 : T, H, ax === 'x' ? T : w + .004), at(h + H / 2), t, .25); B.brick.add(bx3(ax === 'x' ? w * .8 : T * .7, .075, ax === 'x' ? T * .7 : w * .8), at(h + H + .03), tone(0x9a8478, .6, 1), 1.2); } o += w; } };
  side('x', x0, x1, z0 + T / 2); side('x', x0, x1, z1 - T / 2); side('z', z0, z1, x0 + T / 2); side('z', z0, z1, x1 - T / 2); const X = x1 - x0 < z1 - z0, L = X ? z1 - z0 : x1 - x0, W = X ? x1 - x0 : z1 - z0;
  for (let i = 0; i < L / 1.1; i++) { if (srand() < .35) continue; const o = -L / 2 + .6 + i * 1.1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, l = W * srand(.35, .75), s = srand() > .5 ? 1 : -1, a = s * (W / 2 - .2), b = a - s * l, y0 = h + srand(.2, 1), y1 = h + srand(-.1, 1.9), J = srand(-.4, .4); beam('wood', X ? [cx + a, y0, cz + o] : [cx + o, y0, cz + a], X ? [cx + b, y1, cz + o + J] : [cx + o + J, y1, cz + b], .07, tone(0x2a221c, .7, 1.3), 5); }
  for (let i = 0; i < 4; i++) rubble(srand(x0 + 1, x1 - 1), srand(z0 + 1, z1 - 1), fl < h ? .8 : 1.1, fl < h ? .22 : .45, 14, fl);
}

/* ---------- cover, made of what an army leaves behind; the caller adds the collision box ---------- */
let _sack; const sack = () => { if (!_sack) { _sack = new THREE.SphereGeometry(1, 8, 6); const p = _sack.attributes.position, f = a => Math.sign(a) * Math.pow(Math.abs(a), .55); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)) * .275, f(p.getY(i)) * .085 * (1 - .35 * p.getX(i) ** 4), f(p.getZ(i)) * .17 * (1 - .3 * p.getX(i) ** 4)); _sack.computeVertexNormals(); } return _sack; };
function bagWall(x, z, w, d, h) { // sandbags round the outside, closed on top
  const n = Math.round(h / .145); for (let r = 0; r < n; r++) { const run = (ax, len, b) => { const c = Math.max(1, Math.round(len / .52)), q = len / c; for (let i = 0; i < c; i++) { const o = -len / 2 + (i + .5) * q + (r % 2 ? q * .22 : -q * .22) * (i && i < c - 1 ? 1 : .3); B.cloth.add(sack(), mtx(ax ? x + o : x + b, .08 + r * .145, ax ? z + b : z + o, srand(-.07, .07), (ax ? 0 : Math.PI / 2) + srand(-.13, .13), srand(-.05, .05)), tone(0x857860, .5, .95), 2); } };
    for (const s of [-1, 1]) { run(1, w, s * (d / 2 - .17)); if (d > .75) run(0, d - .5, s * (w / 2 - .17)); } if (r === n - 1 && d > .7) for (let b = -d / 2 + .45; b < d / 2 - .3; b += .3) run(1, w - .3, b); }
}
function blastWall(x, z, w, d, h) { // concrete barriers set end to end, with rubble between
  const X = w > d, L = Math.max(w, d), n = Math.max(1, Math.round(L / 1.55)), q = L / n, D = Math.min(w, d); for (let i = 0; i < n; i++) { const o = -L / 2 + (i + .5) * q; prop('concrete_road_barrier', x + (X ? o : srand(-.03, .03)), 0, z + (X ? srand(-.03, .03) : o), (X ? 0 : Math.PI / 2) + (srand() > .5 ? Math.PI : 0) + srand(-.03, .03), [q / 1.56, h / .80, D / .64], tone(0xffffff, .72, 1.05)); }
}
let _tw; function tWall(x, z, n, ax, h = 3.1) { // tall concrete blast walls set side by side, as at a checkpoint
  if (!_tw) { const s = new THREE.Shape([[-.55, 0], [.55, 0], [.55, .16], [.20, .42], [.12, .62], [.09, 1], [-.09, 1], [-.12, .62], [-.20, .42], [-.55, .16]].map(([a, b]) => new THREE.Vector2(a, b > .5 ? b : b))); _tw = new THREE.ExtrudeGeometry(s, { depth: 1.46, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1 }); _tw.translate(0, 0, -.73); const p = _tw.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y < .5 ? y : .42 + (y - .42) / .58 * (h - .42)); } _tw.computeVertexNormals(); }
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.5, X = ax === 'x', m = mtx(x + (X ? o : srand(-.05, .05)), 0, z + (X ? srand(-.05, .05) : o), srand(-.012, .012), (X ? Math.PI / 2 : 0) + srand(-.02, .02), srand(-.012, .012)); B.conc.add(_tw, m, tone(0xcfc8ba, .82, 1.05), .5); for (const q of [-.4, .4]) beam('iron', v3(0, h - .01, q).applyMatrix4(m).toArray(), v3(0, h + .13, q).applyMatrix4(m).toArray(), .014, 0x4a3024, 5); if (srand() > .45) mark(m.clone().multiply(mtx(srand() > .5 ? .125 : -.125, srand(1.2, 2.3), 0, 0, Math.PI / 2, 0)), 1.3, 1.3, 2); }
  const X = ax === 'x', L = n * 1.5; solid(x, h / 2, z, X ? L : .32, h, X ? .32 : L, 0xb8b0a2, 'concrete'); solid(x, .25, z, X ? L : 1.1, .5, X ? 1.1 : L, 0xb8b0a2, 'concrete');
}
function crates(x, z, w, d, h, ry = 0) { // boxes stacked to fill a space
  const X = w >= d, L = X ? w : d, D = X ? d : w, nl = Math.max(1, Math.round(L / 1.24)), nd = Math.max(1, Math.round(D / .52)), nh = Math.max(1, Math.round(h / .46)), G = mtx(x, 0, z, 0, ry, 0);
  for (let k = 0; k < nh; k++) for (let i = 0; i < nl; i++) for (let j = 0; j < nd; j++) { const a = -L / 2 + (i + .5) * L / nl, b = -D / 2 + (j + .5) * D / nd, p = v3(X ? a : b, k * h / nh, X ? b : a).applyMatrix4(G); prop('wooden_military_crate', p.x, p.y, p.z, ry + (X ? 0 : Math.PI / 2) + (srand() > .5 ? Math.PI : 0), [L / nl / 1.25, h / nh / .464, D / nd / .53], tone(0xd2d8b4, .7, 1)); }
}
function wreck(x, z, dir) { // a burnt-out car
  car(x, z, dir, tone(0x5a4236, .7, 1)); for (let i = 0; i < 2; i++) mark(mtx(x + srand(-.3, .3), .02 + i * .004, z + srand(-.5, .5), -Math.PI / 2, 0, srand(0, 6)), 6, 6.5, 0); rubble(x + 1.15, z + dir * 1.5, .5, .1, 9); rubble(x - 1.1, z - dir * 1.2, .5, .1, 9);
}
function covered(x, z, dir) { prop('covered_car', x, 0, z, dir > 0 ? 0 : Math.PI, [.97, .97, .93], 0xb8b0a4); solid(x, .5, z, 1.8, 1, 4, 0x8a8478); solid(x, 1.2, z - dir * .1, 1.5, .5, 2.2, 0x8a8478); }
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
