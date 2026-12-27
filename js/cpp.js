// The bridge to the C++ core (cpp/*.hpp, built into cpp/core.wasm). The rules of the game run there: collisions, movement,
// spray patterns, bullets through walls, hit boxes and path finding. This file only passes numbers to it and back.
const GUN_ID = { ak: 0, rifle: 1, smg: 2, pdw: 3, lmg: 4, auto9: 5 }, POWER = { rifle: 1, ak: 1.1, dmr: 1.2, lmg: 1.1, scout: 1.35, titan: 1.8, smg: .7, pdw: .7, shotgun: .45, autoshot: .45, magnum: .9 };
const PARTS = [null, 'head', 'torso', 'torso', 'leg', 'arm'], BELLY = 3, MATS = { wood: 1, metal: 2, ground: 3 }, BODY = ['neck', 'top', 'pelvis', 'spine', 'hiL', 'knL', 'anL', 'shL', 'elL', 'wrL', 'hiR', 'knR', 'anR', 'shR', 'elR', 'wrR'];
const Core = {
  x: null, io: null, bx: null, n: -1, sig: 0,
  async load() {
    const r = await fetch('cpp/core.wasm?v=12'); if (!r.ok) throw new Error('missing cpp/core.wasm');
    const x = this.x = (await WebAssembly.instantiate(await r.arrayBuffer())).instance.exports, m = x.memory.buffer; x.start(); this.io = new Float32Array(m, x.io(), 1024); this.bx = new Float32Array(m, x.boxes(), x.maxBoxes() * 6); x.seed(Math.random() * 4294967295 >>> 0);
  },
  // the C++ side keeps its own copy of the boxes; send it again when something appeared or blew up
  sync() {
    let s = boxes.length; for (const b of barrels) s = s * 2 % 1e9 + (b.box.off ? 1 : 0); if (s === this.sig && this.n === boxes.length) return; this.sig = s; this.n = boxes.length; if (this.n > this.bx.length / 6) throw new Error('too many boxes on this map');
    for (let i = 0, o = 0; i < this.n; i++, o += 6) { const b = boxes[i], k = b.off ? [0, -99, 0, 0, -99, 0] : [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1]; for (let j = 0; j < 6; j++) this.bx[o + j] = k[j]; } this.x.setBoxes(this.n);
  },
  put(i, v) { const a = this.io; a[i] = v.x; a[i + 1] = v.y; a[i + 2] = v.z; }, get(i, v = v3()) { const a = this.io; return v.set(a[i], a[i + 1], a[i + 2]); },
  open(x, z, y = 0) { return !!this.x.isOpen(x, y, z); }, // can somebody stand here?
  nearest(p) { return this.x.nearestOpen(p.x, p.y, p.z) ? this.get(0) : p.clone(); },
  movePlayer(P, wx, wz, wish, jump, side, gate, dt) {
    this.sync(); const a = this.io; this.put(0, P.pos); this.put(3, P.vel); a[6] = P.ground ? 1 : 0; this.x.movePlayer(wx, wz, wish, P.top, jump ? 1 : 0, P.crouch ? 1 : 0, side, gate, dt);
    this.get(0, P.pos); this.get(3, P.vel); P.ground = a[6] > 0; return a[7];
  },
  moveBody(e, careful, dt) { this.sync(); this.put(0, e.pos); this.io[3] = e.vy || 0; this.x.moveBody(e.vx, e.vz, careful ? 1 : 0, dt); this.get(0, e.pos); e.vy = this.io[3]; }
};
const _hit = { t: 0, nx: 0, ny: 0, nz: 0, box: null, p: null };
function rayWorld(ox, oy, oz, dx, dy, dz, max = 200, skipGround = false) {
  Core.sync(); const k = Core.x.ray(ox, oy, oz, dx, dy, dz, max, skipGround ? 1 : 0); if (k === -2) return null; const a = Core.io, t = a[0];
  _hit.t = t; _hit.i = k; _hit.nx = a[1]; _hit.ny = a[2]; _hit.nz = a[3]; _hit.box = k < 0 ? null : boxes[k]; _hit.mat = k < 0 ? 'ground' : _hit.box.mat; _hit.p = v3(ox + dx * t, oy + dy * t, oz + dz * t); return _hit;
}
const losClear = (a, b) => { const d = b.clone().sub(a), l = d.length(); d.divideScalar(l); Core.sync(); return Core.x.ray(a.x, a.y, a.z, d.x, d.y, d.z, l - .05, 1) === -2; };
function buildNav() { Core.sync(); const [x, z] = MAP.seed; Core.x.buildPaths(x, 0, z); }
function findPath(a, b) { Core.sync(); const n = Core.x.findPath(a.x, a.y, a.z, b.x, b.y, b.z); return n < 0 ? null : Array.from({ length: n }, (_, i) => Core.get(i * 3)); }
// every automatic gun climbs the same way each time, so a spray can be learned and pulled down
function spray(k, i) { const w = WEAPONS[k]; if (!w.auto || w.pellets > 1) return [rand(.92, 1.08), rand(-.2, .2)]; Core.x.spray(GUN_ID[k] ?? 0, i); return [Core.io[0], Core.io[1]]; }
// where a bullet comes out of the thing it hit, what it reaches next, and how much of its damage is left
function pierce(h, o, d, gun) { if (!h?.box || h.box.barrel) return null; const a = Core.io; return Core.x.pierce(h.i, h.t, o.x, o.y, o.z, d.x, d.y, d.z, MATS[h.mat] || 0, POWER[gun] || .6) ? { a: a[0], b: a[1], k: a[2] } : null; }
function rayBody(w, scale, o, d, max) { BODY.forEach((k, i) => Core.put(100 + i * 3, w[k])); const p = Core.x.rayBody(o.x, o.y, o.z, d.x, d.y, d.z, scale, max); return p ? { t: Core.io[0], part: PARTS[p], belly: p === BELLY } : null; }
