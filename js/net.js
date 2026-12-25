// Online rooms: everyone fights everyone.
// Each player repeatedly sends ONE small state object: where they are, their score, and a ring of recent
// events (shots, hits, grenades, deaths). A lost message does no harm because the next one repeats the ring.
// You are the authority on your own health; the shooter decides what they hit.
const SHARE_URL = 'https://claude.ai/artifact/UMx28ZL2z23kuKduNMCNda';
const PVP = { limit: 15, max: 8, dmg: .72, respawn: 4, sendMs: 50, delay: 120, ring: 28 };
const hosted = () => !!(window.claude && typeof window.claude.use === 'function');
const num = (v, lo, hi, d = 0) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const cleanName = s => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14) || 'Player';
const cleanCode = s => String(s ?? '').toLowerCase().replace(/^.*room-/, '').replace(/[^a-z0-9]/g, '').slice(0, 5);
const newCode = () => Array.from({ length: 5 }, () => pick([...'abcdefghjkmnpqrstuvwxyz23456789'])).join('');
const wait = (p, ms, msg) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(msg)), ms))]);

/* ---------- link 1: the live room built into the hosted page ---------- */
async function claudeLink(code, create, cb) {
  const no = 'Online rooms are not available in this view. Sign in to Claude, and ask the owner of the game to invite you to it';
  const room = await wait(window.claude.use('room'), 15000, no); if (!room) throw new Error(no);
  const r = await room.join('ih-' + code); let dead = false; const end = e => { if (!dead) { dead = true; cb.end(e?.code === 'revoked' ? 'Your access to the game changed' : 'The connection to the room was lost'); } };
  const id = await wait(new Promise(ok => {
    r.onPeers(ch => {
      const me = ch.peers.find(p => p.sameTab); if (me) ok(me.peer);
      for (const p of [...ch.joined, ...ch.updated]) if (!p.sameTab && p.kind === 'viewer' && p.presence.s) cb.state(p.peer, p.presence.s); for (const p of ch.left) cb.leave(p.peer);
    }, end);
  }), 10000, 'The room did not answer. Try again');
  return { id, send: s => { r.presence({ s }).catch(() => { }); }, close: () => { dead = true; r.leave().catch(() => { }); } };
}
/* ---------- link 2: direct PC-to-PC, for copies that run outside Claude ---------- */
async function directLink(code, create, cb) {
  if (!window.Peer) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the online part. Check your internet connection')); document.head.append(s); });
  const HOST = 'iron-harbor-room-' + code, words = { 'peer-unavailable': 'No room with that code. Ask your friend to create it first', 'unavailable-id': 'That room code is in use. Create a new one', 'browser-incompatible': 'This browser cannot connect to other players' };
  const peer = create ? new Peer(HOST) : new Peer(); let closed = false, up = false; const quit = m => { if (!closed) { closed = true; peer.destroy(); cb.end(m); } };
  const failed = new Promise((_, no) => peer.on('error', e => { const m = words[e.type] || 'Could not reach the online service. Try again'; if (!up) { closed = true; peer.destroy(); no(new Error(m)); } })); failed.catch(() => { });
  const id = await wait(Promise.race([new Promise(ok => peer.on('open', ok)), failed]), 15000, 'Could not reach the online service. Try again');
  if (create) { // the player who creates the room passes everyone's state along
    const cs = new Map(); peer.on('connection', c => { c.on('open', () => { if (cs.size >= PVP.max - 1) { c.send({ full: 1 }); setTimeout(() => c.close(), 500); return; } cs.set(c.peer, { c, s: null }); }); c.on('data', s => { const x = cs.get(c.peer); if (x && s && typeof s === 'object') { x.s = s; cb.state(c.peer, s); } }); c.on('close', () => { if (cs.delete(c.peer)) cb.leave(c.peer); }); });
    peer.on('disconnected', () => { if (!closed) peer.reconnect(); }); up = true;
    return { id, send: s => { const ids = [id, ...cs.keys()]; for (const [to, x] of cs) { if (!x.c.open || (x.c.dataChannel?.bufferedAmount || 0) > 60000) continue; x.c.send({ ids }); x.c.send({ i: id, s }); for (const [k, y] of cs) if (k !== to && y.s) x.c.send({ i: k, s: y.s }); } }, close: () => { closed = true; peer.destroy(); } };
  }
  const c = peer.connect(HOST, { serialization: 'json', reliable: false }); const known = new Set();
  c.on('data', d => { if (d?.full) return quit('That room is full'); if (Array.isArray(d?.ids)) { const now = new Set(d.ids); for (const k of known) if (!now.has(k)) { known.delete(k); cb.leave(k); } } else if (typeof d?.i === 'string' && d.i !== id && d.s) { known.add(d.i); cb.state(d.i, d.s); } });
  await wait(Promise.race([new Promise(ok => c.on('open', ok)), failed]), 20000, 'Could not connect to that player. One of your networks may block direct play'); up = true; c.on('close', () => quit('The player who created the room left'));
  return { id, send: s => { if (c.open && (c.dataChannel?.bufferedAmount || 0) < 60000) c.send(s); }, close: () => { closed = true; peer.destroy(); } };
}

/* ---------- another player's body in your game ---------- */
const LOOKS = [[0x7a4a3a, 0x4a2a22, 0xa87860], [0x3f5f86, 0x263c58, 0x7d9bc0], [0x5f7a3c, 0x3a4c26, 0x9cb070], [0x8a7440, 0x574722, 0xc0a868], [0x6a4a7a, 0x40294c, 0x9c7cae], [0x3a7a74, 0x22504c, 0x78b4ac], [0x8a8c90, 0x55585c, 0xc4c6ca], [0x5a5148, 0x342e28, 0x8c8072]];
const HOLD = { rifle: [-.02, -.012, -.23], shotgun: [-.015, -.012, -.33], pistol: [-.02, -.06, .06] };
class Remote extends Enemy {
  constructor(name, look) {
    super(false); this.bmat = bodyMat(LOOKS[look % LOOKS.length], 0xd8d8d8); this.guns = { rifle: this.gun };
    for (const k of ['shotgun', 'pistol']) { const g = VM.guns[k].g.clone(); g.remove(g.children[0], g.children[0 + 1]); g.position.set(0, 0, 0); g.visible = false; g.traverse(o => { o.castShadow = o.isMesh; }); this.root.add(g); this.guns[k] = g; }
    this.wpn = 'rifle'; this.buf = []; this.tag(name);
  }
  tag(name) { const c = document.createElement('canvas'); c.width = 256; c.height = 56; const x = c.getContext('2d'); x.font = '700 40px "Saira Condensed", Arial Narrow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(name, 128, 29); x.fillStyle = '#ffb199'; x.fillText(name, 128, 29); if (this.sp) { this.sp.material.map.dispose(); this.sp.material.dispose(); this.root.remove(this.sp); } this.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, fog: false })); this.sp.scale.set(.95, .208, 1); this.sp.position.y = 2.06; this.sp.renderOrder = 21; this.root.add(this.sp); }
  arm(k) { if (!this.guns[k]) k = 'rifle'; if (this.wpn !== k || !this.gun.visible) { for (const n in this.guns) this.guns[n].visible = n === k; this.gun = this.guns[k]; this.gun.scale.setScalar(1.12); this.hold = HOLD[k]; this.wpn = k; } }
  spawnAt(p) { this.spawn('rifleman', p); this.mesh.material = this.bmat; this.root.scale.setScalar(1); for (const k in this.guns) this.guns[k].visible = false; this.arm(this.wpn); this.sp.visible = true; this.buf.length = 0; this.fire = -9; this.hp = 100; }
  push(s) { const t = performance.now(), p = s.p; this.buf.push({ t, x: num(p[0], -52, 52), y: num(p[1], -1, 30), z: num(p[2], -52, 52), yaw: num(p[3], -1e4, 1e4), pit: num(p[4], -1.6, 1.6), c: p[5] ? 1 : 0, vx: num(p[6], -12, 12), vz: num(p[7], -12, 12), run: p[8] ? 1 : 0 }); if (this.buf.length > 24) this.buf.shift(); }
  damage(n, dir, part) { if (!this.alive) return false; Net.hit(this, n, dir, part); return false; } // the hit is sent to the player who owns this body
  die(dir, f, head) { super.die(dir, f, head); this.sp.visible = false; }
  update(dt) {
    if (this.rag) return super.update(dt); if (!this.alive || !this.buf.length) return; const t = performance.now() - PVP.delay, B = this.buf; while (B.length > 2 && B[1].t <= t) B.shift(); const a = B[0], b = B[1] || a, k = b === a ? 1 : clamp((t - a.t) / (b.t - a.t || 1));
    const far = Math.hypot(b.x - a.x, b.z - a.z) > 5; this.pos.set(lerp(a.x, b.x, far ? 1 : k), lerp(a.y, b.y, far ? 1 : k), lerp(a.z, b.z, far ? 1 : k)); const dy = ((b.yaw - a.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; this.yaw = a.yaw + dy * k + Math.PI; this.pitch = lerp(a.pit, b.pit, k);
    this.vx = lerp(a.vx, b.vx, k); this.vz = lerp(a.vz, b.vz, k); this.spd = Math.hypot(this.vx, this.vz); this.crouch = damp(this.crouch, b.c, 12, dt); this.aim = damp(this.aim, b.run ? 0 : 1, 10, dt); this.recoil = damp(this.recoil, 0, 18, dt); this.hurt = damp(this.hurt, 0, 6, dt); this.fire -= dt;
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.pose(dt); this.world(); this.step += this.spd * dt; if (this.step > 1.7 && this.pos.y < .05) { this.step = 0; Audio3.step(this.pos, .5, this.spd > 5); }
  }
  shotFx(w, d) {
    if (!this.alive) return; this.recoil = 1; this.fire = 1.6; const g = VM.guns[w] || VM.guns.rifle; this.gun.updateWorldMatrix(true, false); const m = g.muzzle.clone().applyMatrix4(this.gun.matrixWorld); FX.muzzle(m, d, w === 'shotgun' ? 1.3 : .8, false); Audio3.play(WEAPONS[w].snd, 1, rand(.94, 1.06), m, .3);
    const o = v3(this.pos.x, this.pos.y + lerp(1.66, 1.02, this.crouch), this.pos.z); for (let i = 0; i < (w === 'shotgun' ? 4 : 1); i++) { const q = d.clone(); if (i) q.add(v3(rand(-.03, .03), rand(-.03, .03), rand(-.03, .03))).normalize(); const h = rayWorld(o.x, o.y, o.z, q.x, q.y, q.z, 140), end = h ? h.p : o.clone().addScaledVector(q, 140); FX.tracer(m, end); if (h) FX.impact(h.p, v3(h.nx, h.ny, h.nz), h.mat, h.box); const u = v3().subVectors(camera.position, o), al = u.dot(q); if (!i && al > 2 && al < o.distanceTo(end) && u.addScaledVector(q, -al).length() < 1.6) Audio3.whiz(); }
  }
  remove() { scene.remove(this.root); this.sp.material.map.dispose(); this.sp.material.dispose(); this.bmat.dispose(); this.used = this.alive = false; }
}

/* ---------- the match ---------- */
const Net = {
  on: false, link: null, code: '', id: '', peers: new Map(), ev: [], eid: 1, k: 0, d: 0, m: 1, life: 1, name: 'Player', pend: new Map(), t: 0, safe: 0, resp: 0, overT: 0, by: null, looks: 0, busy: false,
  async open(code, create) {
    if (this.busy || this.on) return; this.busy = true; this.name = cleanName($('nick').value); $('nick').value = this.name; document.body.dataset.sheet = 'online'; goMobile(); store.set('name', this.name); code = cleanCode(code); note(create ? 'Creating the room' : 'Joining room ' + code.toUpperCase()); Audio3.init();
    try {
      if (code.length !== 5) throw new Error('A room code has 5 letters or numbers'); this.code = code; const early = []; let live = false; const cb = { state: (i, s) => live ? this.state(i, s) : early.push([i, s]), leave: i => this.leftPeer(i), end: m => { if (this.on) this.leave(m); } };
      this.link = await (hosted() ? claudeLink : directLink)(code, create, cb); this.id = this.link.id; Object.assign(this, { on: true, k: 0, d: 0, m: 1, life: this.life + 1, ev: [], overT: 0, resp: 0, by: null }); this.peers.clear(); this.pend.clear(); live = true; Game.startPvp(); for (const e of early) this.state(...e);
      this.spawn(); this.send(true); try { location.hash = 'room-' + code; } catch { } note(''); $('rcode').textContent = code.toUpperCase(); $('prcode').textContent = code.toUpperCase(); banner('Room ' + code.toUpperCase(), 'First to ' + PVP.limit + ' kills wins'); this.board();
    } catch (e) { console.warn(e); note((e?.message || 'Could not connect') + '.'); this.link?.close(); this.link = null; } finally { this.busy = false; }
  },
  leave(msg = '') { if (!this.on) return; this.on = false; this.link?.close(); this.link = null; for (const p of this.peers.values()) { p.r.remove(); } Game.enemies = Game.enemies.filter(e => !(e instanceof Remote)); this.peers.clear(); Game.toMenu(); $('code').value = this.code.toUpperCase(); if (msg) document.body.dataset.sheet = 'online'; note(msg ? msg + '.' : ''); },
  push(type, ...a) { this.ev.push([this.eid++, type, ...a.map(x => typeof x === 'number' ? Math.round(x * 1000) / 1000 : x)]); if (this.ev.length > PVP.ring) this.ev.shift(); },
  hit(r, n, dir, part) { const h = this.pend.get(r.nid) || { n: 0, part, dir }; h.n += n * PVP.dmg; if (part === 'head') h.part = 'head'; h.dir = dir.clone(); this.pend.set(r.nid, h); },
  send(now) {
    if (!this.on || !this.link) return; for (const [id, h] of this.pend) { const p = this.peers.get(id); if (p) this.push('h', id, p.life, h.n, ['head', 'blast'].indexOf(h.part) + 1, h.dir.x, h.dir.y, h.dir.z); } this.pend.clear();
    const t = performance.now(); if (!now && t - this.t < PVP.sendMs) return; this.t = t; const P = Player, r = x => Math.round(x * 1000) / 1000;
    this.link.send({ v: 1, n: this.name, p: [r(P.pos.x), r(P.pos.y), r(P.pos.z), r(P.yaw), r(P.pitch + P.rx), P.crouch ? 1 : 0, r(P.vel.x), r(P.vel.z), P.sprint ? 1 : 0], w: P.cur, a: P.alive ? 1 : 0, l: this.life, k: this.k, d: this.d, m: this.m, e: this.ev.slice() });
  },
  state(id, s) { // untrusted input from another player: every field is checked
    if (!this.on || !s || s.v !== 1 || !Array.isArray(s.p)) return; const ev = (Array.isArray(s.e) ? s.e : []).slice(-PVP.ring).filter(e => Array.isArray(e) && typeof e[0] === 'number' && isFinite(e[0])); let p = this.peers.get(id);
    if (!p) { if (this.peers.size >= PVP.max - 1) return; const n = cleanName(s.n), r = new Remote(n, this.looks++); r.nid = id; Game.enemies.push(r); p = { r, name: n, last: ev.reduce((a, e) => Math.max(a, e[0]), 0), life: -1, k: 0, d: 0, m: 0 }; this.peers.set(id, p); this.say(n + ' joined'); }
    const life = num(s.l, 0, 1e9); p.k = num(s.k, 0, 999) | 0; p.d = num(s.d, 0, 9999) | 0; p.m = num(s.m, 1, 1e6, 1) | 0; if (p.m > this.m && p.m - this.m < 1000) this.newMatch(p.m);
    if (life !== p.life && s.a) { p.life = life; p.r.wpn = WEAPONS[s.w] ? s.w : 'rifle'; p.r.spawnAt(v3(num(s.p[0], -52, 52), 0, num(s.p[2], -52, 52))); } if (p.r.alive) { p.r.push(s); p.r.arm(WEAPONS[s.w] ? s.w : 'rifle'); }
    for (const e of ev) if (e[0] > p.last) { p.last = e[0]; this.event(id, p, e); } if (!s.a && p.r.alive && life === p.life) p.r.die(v3(0, 0, 1), 2, false); this.board();
  },
  event(id, p, e) {
    const D = i => { const d = v3(num(e[i], -1, 1), num(e[i + 1], -1, 1), num(e[i + 2], -1, 1)); return d.lengthSq() > .01 ? d.normalize() : v3(0, 0, -1); };
    if (e[1] === 's' && WEAPONS[e[2]]) p.r.shotFx(e[2], D(3));
    else if (e[1] === 'h' && e[2] === this.id && e[3] === this.life && Player.alive && this.safe <= 0 && this.overT <= 0) { this.by = { id, name: p.name, part: num(e[5], 0, 2) | 0, dir: D(6) }; Player.hurt(num(e[4], 0, 260), p.r.pos); this.by = null; this.send(true); }
    else if (e[1] === 'g') Game.addNade(v3(num(e[2], -52, 52), num(e[3], 0, 30), num(e[4], -52, 52)), v3(num(e[5], -40, 40), num(e[6], -40, 40), num(e[7], -40, 40)), false);
    else if (e[1] === 'b') { const b = barrels[e[2] | 0]; if (b && b.red && !b.gone) { b.fuse = .001; b.own = false; } }
    else if (e[1] === 'k') { if (p.r.alive) p.r.die(D(4), e[3] === 2 ? 9 : 4, e[3] === 1); Game.drop(p.r.pos); this.killed(e[2], id, p.name, e[3]); }
  },
  killed(killer, victimId, victim, part) {
    const mine = killer === this.id && victimId !== this.id, who = mine ? this.name : this.peers.get(killer)?.name; this.say(!who || killer === victimId ? victim + ' blew themselves up' : `${who} ${part === 1 ? 'headshot' : part === 2 ? 'blew up' : 'killed'} ${victim}`, mine);
    if (mine && this.overT <= 0) { buzz(25); this.k++; hitmark(true, part === 1); Audio3.play('head', .6, .8); this.send(true); this.board(); }
  },
  died() { const b = this.by, part = b ? b.part : 2, d = b ? b.dir : v3(0, 0, 1); this.d++; this.push('k', b ? b.id : this.id, part, d.x, d.y, d.z); this.resp = PVP.respawn; this.killed(b ? b.id : this.id, this.id, this.name, part); banner(b ? 'Killed by ' + b.name : 'You blew yourself up', 'Back in ' + PVP.respawn + ' seconds'); this.send(true); },
  spawn() {
    let best = v3(0, 0, 44), bs = -1; const R = [...this.peers.values()].filter(p => p.r.alive).map(p => p.r); for (let i = 0; i < 50; i++) { const q = v3(rand(-49, 49), 0, rand(-49, 49)), n = navI(q.x, q.z); if (nav[n]) continue; const c = navP(n); let s = R.length ? Math.min(45, ...R.map(r => r.pos.distanceTo(c))) : rand(1, 30); for (const r of R) if (losClear(v3(c.x, 1.6, c.z), v3(r.pos.x, 1.6, r.pos.z))) s -= 18; if (s > bs) { bs = s; best = c; } }
    Player.reset(); Player.pos.copy(best); Player.yaw = Math.atan2(best.x, best.z); this.life++; this.safe = 1.5; this.resp = 0; this.pend.clear(); Post.damage = Post.hurt = 0; hudHealth();
  },
  newMatch(m) { this.m = m; this.k = this.d = 0; this.overT = 0; if (Game.state !== 'menu') { this.spawn(); banner('New match', 'First to ' + PVP.limit + ' kills wins'); } this.board(); },
  say(t, mine) { const d = document.createElement('div'); d.textContent = t; if (mine) d.className = 'mine'; $('feed').prepend(d); while ($('feed').children.length > 5) $('feed').lastChild.remove(); setTimeout(() => d.remove(), 5000); },
  board() {
    const L = [{ n: this.name, k: this.k, d: this.d, me: 1 }]; for (const p of this.peers.values()) L.push({ n: p.name, k: p.m === this.m ? p.k : 0, d: p.m === this.m ? p.d : 0 }); L.sort((a, b) => b.k - a.k || a.d - b.d); const key = JSON.stringify(L); if (key !== this.bk) { this.bk = key; $('board').replaceChildren(...L.map(x => { const r = document.createElement('div'); if (x.me) r.className = 'me'; for (const v of [x.n, x.k, x.d]) { const s = document.createElement('span'); s.textContent = v; r.append(s); } return r; })); } $('alone').hidden = L.length > 1;
    if (this.overT <= 0 && L[0].k >= PVP.limit) { this.overT = 8; banner(L[0].me ? 'You win' : L[0].n + ' wins', 'A new match starts in 8 seconds'); }
  },
  leftPeer(id) { const p = this.peers.get(id); if (!p) return; p.r.remove(); Game.enemies = Game.enemies.filter(e => e !== p.r); this.peers.delete(id); this.say(p.name + ' left'); this.board(); },
  tick(dt) { if (!this.on) return; this.safe -= dt; if (this.overT > 0) { this.overT -= dt; if (this.overT <= 0) this.newMatch(this.m + 1); } if (!Player.alive && this.resp > 0) { this.resp -= dt; if (this.resp <= 0) this.spawn(); } this.send(false); },
  link_() { return hosted() ? SHARE_URL + '#room-' + this.code : /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) ? location.href.split('#')[0] + '#room-' + this.code : ''; }
};
function note(t) { $('note').textContent = t; }
function bindNet() {
  $('nick').value = store.get('name', ''); const h = cleanCode(/room-/.test(location.hash) ? location.hash : ''); const invite = c => { document.body.dataset.sheet = 'online'; $('create').classList.add('alt'); $('code').value = c.toUpperCase(); $('join').classList.remove('alt'); $('join').textContent = 'Join room ' + c.toUpperCase(); note('You were invited to room ' + c.toUpperCase() + '. Type your name and join.'); }; if (h.length === 5) invite(h); addEventListener('hashchange', () => { const c = cleanCode(/room-/.test(location.hash) ? location.hash : ''); if (c.length === 5 && !Net.on) invite(c); });
  $('create').onclick = () => Net.open(newCode(), true); $('join').onclick = () => Net.open($('code').value, false); $('code').onkeydown = e => { if (e.key === 'Enter') Net.open($('code').value, false); }; $('leave').onclick = () => Net.leave();
  $('copy').onclick = async () => { const l = Net.link_(), t = l || Net.code.toUpperCase(); if (Input.touch && l && navigator.share) { try { await navigator.share({ title: 'Iron Harbor', text: 'Join my room in Iron Harbor', url: l }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(t); $('copied').textContent = l ? 'Link copied. Send it to your friends.' : 'Code copied. Your friends type it in the game.'; } catch { $('copied').textContent = 'Send this to your friends: ' + t; } };
}
