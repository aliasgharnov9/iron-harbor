// Team Deathmatch: two teams, a buy phase, money, computer players, scoreboard and the buy menu.
const TDM = { limit: 40, online: 25, buy: 14, size: 5, respawn: 4, kill: 500, head: 100, assist: 150, death: 300, start: 3000, cap: 9000 };
const SKILL = { easy: { react: .8, err: 2.3, dmg: .4 }, normal: { react: .5, err: 1.45, dmg: .6 }, hard: { react: .28, err: .85, dmg: .85 } };
const NAMES = ['Rook', 'Vega', 'Moss', 'Juno', 'Flint', 'Kira', 'Dune', 'Wren', 'Axel', 'Nova'];

class Bot extends Fighter {
  constructor(name, team) { super(name); this.name = name; this.team = team; this.k = this.d = 0; this.bot = true; }
  place() {
    const p = Team.spawnPoint(this.team); this.side(); const s = Team.score[0] + Team.score[1]; const early = s < 8, w = pick(early ? ['smg', 'smg', 'pistol', 'shotgun', 'auto9', 'scout'] : ['ak', 'ak', 'rifle', 'rifle', 'smg', 'pdw', 'dmr', 'autoshot', 'scout', 'lmg', ...(s > 25 ? ['titan'] : [])]);
    this.wpn = w; this.spawnAt(p); this.yaw = this.team ? 0 : Math.PI; Object.assign(this, { tgt: null, think: rand(0, .3), seen: 0, path: null, safe: 1, hide: 0, wait: 0, hear: 0, calm: 9, nade: rand(6, 20), fromMe: 0, strafe: 1, st: 0, mode: 1, last: null, resp: 0, stuck: 0, lp: p.clone(), mag: WEAPONS[w].mag });
  }
  cover(from) { // the closest free place that this enemy cannot see
    const e = eyeOf(from); let best = null, bs = 1e9; for (let i = 0; i < 18; i++) { const a = Math.random() * 6.283, r = rand(2, 9), x = this.pos.x + Math.cos(a) * r, z = this.pos.z + Math.sin(a) * r; if (Math.abs(x) > 33 || Math.abs(z) > 43 || !Core.open(x, z, this.pos.y)) continue; const q = Core.nearest(v3(x, this.pos.y, z)), s = r + rand(0, 1.5); if (s < bs && !losClear(e, v3(q.x, q.y + 1.4, q.z))) { bs = s; best = q; } }
    if (best) { this.path = findPath(this.pos, best) || []; this.pi = 0; this.hide = 3; } return !!best;
  }
  heard(p) { if (this.tgt || this.hear > 0 || this.hide > 0) return; this.hear = 1.6; if (this.up && this.path) { if (this.wait > 0) this.watch = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); return; } /* going to, or holding, a high place: turn to the noise, but stay */ this.last = p.clone().add(v3(rand(-2.5, 2.5), 0, rand(-2.5, 2.5))); this.lastSeen = 0; this.path = null; this.wait = 0; this.watch = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  goal() { // spread out: prefer places far from where team mates already are or are going
    const s = Team.sign(this.team), mates = Team.bots.filter(b => b !== this && b.alive && b.team === this.team); let best = null, bs = -1e9; for (const q of SPOTS) { if (q[1] * s >= 14 && !(q[2] > 2)) continue; const c = Math.min(16, ...mates.map(m => Math.hypot((m.to || m.pos).x - q[0], (m.to || m.pos).z - q[1]))), k = c + rand(0, 16) - Math.hypot(q[0] - this.pos.x, q[1] - this.pos.z) * .12 + (q[2] > 2 ? 1.5 : 0); if (k > bs) { bs = k; best = q; } }
    const w = best[2] ? .6 : 1.5; return this.to = v3(best[0] + rand(-w, w), best[2] || 0, best[1] + rand(-w, w));
  }
  lob(p) { // a grenade to where an enemy just hid
    const o = v3(this.pos.x, this.pos.y + 1.7, this.pos.z), dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), v = Math.sqrt(13 * d * d / Math.max(2, d - p.y + this.pos.y)) * .69; if (rayWorld(o.x, o.y, o.z, dx / d * .7, .7, dz / d * .7, 5)) return; this.nade = rand(18, 40); this.recoil = 1; Game.addNade(o.addScaledVector(v3(dx / d, 0, dz / d), .4), v3(dx / d * v, v, dz / d * v), this); Audio3.play('clack', .7, 1.7, this.pos);
  }
  look() { // nearest enemy that this soldier could really see
    const e = eyeOf(this), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); let best = null, bd = 85; for (const a of Team.foes(this.team)) { const dx = a.pos.x - e.x, dz = a.pos.z - e.z, d = Math.hypot(dx, dz) || 1; if (d > bd || (d > 9 && a !== this.tgt && a !== this.hitBy && (dx * fx + dz * fz) / d < .15)) continue; if (losClear(e, eyeOf(a))) { bd = d; best = a; } } return best;
  }
  update(dt) {
    if (this.rag) { super.update(dt); return; } if (!this.alive) return; const S = SKILL[Team.skill], W = WEAPONS[this.wpn], idle = Team.frozen(); this.safe -= dt; this.recoil = damp(this.recoil, 0, 18, dt); this.hurt = damp(this.hurt, 0, 6, dt); this.fire -= dt; this.st -= dt; this.lastSeen += dt; this.hear -= dt; this.nade -= dt; this.wait -= dt; this.calm += dt; if (this.calm > 5 && this.hp < 100) this.hp = Math.min(100, this.hp + 20 * dt); if (this.hide > 0 && ((this.hide -= dt) <= 0 || (this.path && this.pi >= this.path.length && this.fire <= .3 && this.hp > 45))) { this.hide = 0; this.path = null; }
    if ((this.think -= dt) <= 0) { this.think = rand(.16, .28); const t = idle ? null : this.look(); if (t !== this.tgt) this.seen = 0; this.tgt = t; if (t) { this.last = t.pos.clone(); this.lastSeen = 0; } }
    if (this.tgt && !this.tgt.alive) { this.tgt = null; this.seen = 0; } const T = this.tgt; if (T) this.seen += dt; let wx = 0, wz = 0, face = null;
    if (T && !idle && this.hide <= 0 && (this.fire > 1.1 || (this.hp < 38 && this.calm < .3 && Math.random() < dt * 6)) && Game.pathBudget-- > 0) this.cover(T); // reloading or badly hurt: get behind something
    if (T && !idle && this.hide <= 0) { // fight: step sideways, stop to shoot, keep the range the gun likes
      const dx = T.pos.x - this.pos.x, dz = T.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; face = Math.atan2(dx, dz); if (this.st <= 0) { this.st = rand(.45, 1.2); this.strafe = pick([-1, 1]); this.mode = Math.random() < (W.scope ? .25 : .55) ? 1 : 0; this.wantCrouch = !this.mode && d > 14 && Math.random() < .4 ? 1 : 0; }
      const near = W.pellets > 1 ? 7 : W.price < 2000 && !W.scope ? 14 : 34, f = d > near ? .8 : d < 4 ? -.7 : 0, sp = W.run * .62 * this.mode; if (sp) { wx = (dz / d * this.strafe + dx / d * f) * sp * .75; wz = (-dx / d * this.strafe + dz / d * f) * sp * .75; } if (!this.up || d < 22) { this.path = null; this.up = false; }
    } else if (!idle) {
      this.wantCrouch = 0; if (!this.path && Game.pathBudget-- > 0) { const go = this.last && this.lastSeen < 6 ? this.last : this.goal(); if (this.last && this.nade <= 0 && this.lastSeen > .5 && this.lastSeen < 4 && Team.skill !== 'easy') { const d = this.last.distanceTo(this.pos); if (d > 9 && d < 26) this.lob(this.last); } this.up = !this.last && go.y > 2; this.last = null; this.wait = -1; this.path = findPath(this.pos, go) || []; this.pi = 0; }
      const p = this.path && this.path[this.pi]; if (p) { const dx = p.x - this.pos.x, dz = p.z - this.pos.z, l = Math.hypot(dx, dz); if (l < .45 && Math.abs(p.y - this.pos.y) < 1.3) this.pi++; else { const sp = W.run * .86; wx = dx / l * sp; wz = dz / l * sp; face = Math.atan2(wx, wz); } } else if (this.path && this.hide <= 0) { if (this.wait < -.5 && this.wait > -90) { this.wait = this.up ? rand(5, 11) : rand(.6, 2.4); this.watch = Math.atan2(-this.pos.x * .4 + rand(-9, 9), -Team.sign(this.team) * 20 - this.pos.z * .3); } else if (this.wait <= 0) { this.path = null; this.up = false; this.wait = -99; } }
      if (this.wait > 0 && face === null) face = this.watch; // hold the corner for a moment before moving on
      if ((this.stuck += dt) > 1.3) { this.stuck = 0; if (this.lp.distanceTo(this.pos) < .5) this.path = null; this.lp.copy(this.pos); }
    }
    { const k = 1 - .4 * clamp(this.hurt * 1.6); wx *= k; wz *= k; } this.vx = damp(this.vx, wx, 8, dt); this.vz = damp(this.vz, wz, 8, dt); this.spd = Math.hypot(this.vx, this.vz); for (const e of Game.enemies) if (e !== this && e.alive) { const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d = Math.hypot(dx, dz); if (d < .8 && d > .01 && Math.abs(this.pos.y - e.pos.y) < 1.5) { this.pos.x += dx / d * dt * 1.6; this.pos.z += dz / d * dt * 1.6; } }
    Core.moveBody(this, !!T, dt); const s = Team.sign(this.team); if (Team.frozen()) this.pos.z = s * Math.max(BASE_Z + .4, this.pos.z * s);
    if (face === null) face = this.team ? 0 : Math.PI; const dy = ((face - this.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; this.yaw += dy * (1 - Math.exp(-(T ? 11 : 7) * dt)); this.crouch = damp(this.crouch, this.wantCrouch, 8, dt); this.aim = damp(this.aim, T || this.lastSeen < 1.5 ? 1 : .25, 10, dt);
    if (T) { const a = eyeOf(this), b = eyeOf(T); this.pitch = damp(this.pitch, Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)), 10, dt); if (this.seen > S.react && Math.abs(dy) < .22 && this.fire <= 0 && this.aim > .8 && !Team.over) this.shootAt(T, W, S); } else this.pitch = damp(this.pitch, 0, 5, dt);
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.pose(dt); this.world(); this.step += this.spd * dt; if (this.step > 2.1) { this.step = 0; if (this.spd > 3.3) Audio3.step(this.pos, .4, true); }
  }
  shootAt(T, W, S) {
    if (this.burst <= 0) this.burst = W.auto ? Math.floor(rand(3, 8)) : Math.floor(rand(1, 4)); this.burst--; this.mag--; Team.noise(this.pos, this.team); this.fire = Math.max(60 / W.rpm, W.auto ? 0 : .24) * rand(1, 1.15) + (this.burst <= 0 ? rand(.22, .6) : 0); if (this.mag <= 0) { this.mag = W.mag; this.fire = W.reload * (W.shell ? 4 : 1); }
    const o = eyeOf(this), head = Math.random() < .1, e = eyeOf(T); e.y -= head ? 0 : .38; const D = e.distanceTo(o), tv = T === Player ? Player.speed : T.spd, err = (.010 + (W.pellets > 1 ? .02 : 0) + Math.min(.02, tv * .0032) + (this.spd > 1.5 ? .013 : 0) + Math.max(0, .016 - this.seen * .010)) * S.err, d = e.clone().sub(o).divideScalar(D); for (const k of ['x', 'y', 'z']) d[k] += (rand(-1, 1) + rand(-1, 1)) * .5 * err * (k === 'y' ? .8 : 1.1); d.normalize();
    this.shotFx(this.wpn, d); const h = rayWorld(o.x, o.y, o.z, d.x, d.y, d.z, D + 1), t = (T.pos.x - o.x) * d.x + (T.pos.z - o.z) * d.z, hl = d.x * d.x + d.z * d.z, q = t / hl; if (q <= 0 || (h && h.t < q - .3)) return; const y = o.y + d.y * q, top = e.y + (head ? .16 : .54); if (Math.hypot(o.x + d.x * q - T.pos.x, o.z + d.z * q - T.pos.z) > .3 || y < T.pos.y || y > top) return;
    const hd = y > top - .3, n = W.dmg * PVP.dmg * (hd ? Math.min(W.head, 2.2) : 1) * clamp(1.25 - D / W.range, .35, 1) * (W.pellets > 1 ? W.pellets * clamp(1.15 - D / 16, .1, .8) : 1); T === Player ? Player.hurt(n * S.dmg, this.pos, { e: this, part: hd ? 'head' : 'torso', dir: d }) : T.damage(n, d, hd ? 'head' : 'torso', 4, this);
  }
  damage(n, dir, part, force = 4, by = Player) {
    if (!this.alive || this.safe > 0 || Team.frozen() || Team.over || by.team === this.team) return false; const q = by === Player ? n * PVP.dmg : n; if (by === Player) this.fromMe += Math.min(this.hp, q); this.calm = 0; this.flinch(dir, q, part); this.hp -= q; this.hurt = Math.min(1, this.hurt + n / 90); this.hitBy = by; if (!this.tgt) { this.last = by.pos.clone(); this.lastSeen = 0; this.path = null; this.think = Math.min(this.think, .12); }
    if (this.hp > 0) return false; this.die(dir, force, part === 'head'); this.resp = TDM.respawn + rand(0, 1); Team.kill(by, this, part); if (by !== Player && this.fromMe > 25 && by.team === Player.team) { Team.pay(TDM.assist); Medal.show('Assist', 0); } return true;
  }
}
const eyeOf = a => a === Player ? v3(a.pos.x, a.pos.y + a.eye - .06, a.pos.z) : v3(a.pos.x, a.pos.y + 1.6 - .5 * a.crouch, a.pos.z);

const Team = {
  score: [0, 0], bots: [], buyT: 0, over: 0, resp: 0, skill: 'normal', name: 'You', hudT: 0, balT: 0, walls: [],
  on: () => Game.mode === 'tdm', frozen() { return this.on() && this.buyT > 0; }, sign: t => t ? -1 : 1, inBase(p, t) { return p.z * this.sign(t) > BASE_Z - 1.5; }, limit: () => Net.on ? TDM.online : TDM.limit,
  foes(t) { const l = this.bots.filter(b => b.alive && b.team !== t); if (Player.alive && Player.team !== t && Net.safe <= 0) l.push(Player); return l; },
  spawnPoint(t) { const s = this.sign(t), L = [Player, ...Game.enemies].filter(e => e.alive); let best = null, bs = -99; for (let i = 0; i < 24; i++) { const q = Core.nearest(v3(rand(-23, 23), 0, s * rand(36, 42))), seen = L.some(e => e.team !== t && losClear(eyeOf(e), v3(q.x, 1.5, q.z))), d = Math.min(5, ...L.map(e => e.pos.distanceTo(q))) + rand(0, .5) - (seen ? 20 : 0); if (d > bs) { bs = d; best = q; } } return best; },
  noise(p, t, r = 38) { for (const b of this.bots) if (b.alive && b.team !== t && b.pos.distanceTo(p) < r * (Math.random() * .5 + .5)) b.heard(p); }, // shots and running give you away
  start() { // against the computer
    Player.team = 0; this.bots = []; const n = coarse() ? TDM.size - 1 : TDM.size; for (let i = 0; i < n * 2 - 1; i++) { const b = new Bot(NAMES[i], i < n - 1 ? 0 : 1); this.bots.push(b); Game.enemies.push(b); } this.match();
  },
  match() { Radio.reset(); Replay.reset(); this.score = [0, 0]; this.over = 0; Net.k = Net.d = 0; Player.k = Player.d = 0; Medal.reset(); Player.fresh(); for (const b of this.bots) { b.k = b.d = 0; b.place(); } this.spawnMe(); this.phase(); },
  phase() { this.buyT = TDM.buy; banner('Buy phase', 'Choose your weapons. First team to ' + this.limit() + ' kills wins'); Buy.show(); },
  spawnMe() { const p = this.spawnPoint(Player.team); Player.reset(); Player.pos.copy(p); Player.yaw = Player.team ? Math.PI : 0; Net.safe = 1.5; this.resp = 0; Post.damage = Post.hurt = 0; hudHealth(); hudMoney(); },
  pay(n) { Player.money = Math.min(TDM.cap, Player.money + n); hudMoney(n); },
  kill(by, v, part) {
    if (by) { this.score[by.team]++; by.k++; } v.d++; const mine = by === Player, n = a => a === Player ? this.name : a.name; Medal.row(by ? n(by) : '', n(v), part === 'blast' ? 'nade' : mine ? Player.cur : by?.wpn, part, mine || v === Player, by ? by.team === Player.team : v.team === Player.team);
    if (mine) { Radio.take(); Medal.kill(part); Replay.kill(v, part); this.pay(TDM.kill + (part === 'head' ? TDM.head : 0)); buzz(25); if (part === 'blast') { hitmark(true); Audio3.play('head', .6, .8); } } if (v !== Player && Math.random() < .4) Game.drop(v.pos); this.check();
  },
  died(by) { this.resp = TDM.respawn; this.pay(TDM.death); this.kill(by ? by.e : null, Player, by ? by.part : 'blast'); if (!this.over) banner(by ? 'Killed by ' + by.e.name : 'You blew yourself up', (by ? Medal.report(by.e.name, by.part === 'blast' ? 'nade' : by.e.wpn, by.e.fromMe) : '') + 'Back in ' + TDM.respawn + ' seconds. ' + (Input.touch ? 'Tap Buy to change weapons' : `Press ${Keys.label('KeyB')} to buy`)); },
  check() { if (Net.on || this.over) return; const w = this.score.findIndex(s => s >= this.limit()); if (w >= 0) this.finish(w); },
  finish(w) { this.over = 8; this.hudT = 0; Buy.hide(); banner(w === Player.team ? 'Victory' : 'Defeat', 'A new match starts in 8 seconds'); },
  tick(dt) {
    if (!this.on()) return; if (this.buyT > 0) { const o = this.buyT; this.buyT -= dt; if (Math.ceil(o) !== Math.ceil(this.buyT) && this.buyT < 3 && this.buyT > 0) Audio3.play('click', .5, 1.2); if (this.buyT <= 0) { Audio3.play('head', .5, .6); banner('Fight', 'First team to ' + this.limit() + ' kills wins'); } }
    for (const w of this.walls) w.visible = this.buyT > 0;
    if (!Net.on) {
      Net.safe -= dt; if (this.over > 0) { this.over -= dt; if (this.over <= 0) return this.match(); }
      for (const b of this.bots) if (!b.alive && !this.over && (b.resp -= dt) <= 0) b.place(); if (!Player.alive && !this.over && (this.resp -= dt) <= 0) this.spawnMe();
    } else if ((this.balT -= dt) <= 0) { // online: if one team has two more players, its last member moves over
      this.balT = 1.5; const c = [[], []]; c[Player.team].push(Net.id); for (const [id, p] of Net.peers) c[p.r.team].push(id); if (c[Player.team].length - c[1 - Player.team].length > 1 && c[Player.team].sort().at(-1) === Net.id) this.join(1 - Player.team, true);
    }
    if ((this.hudT -= dt) <= 0) { this.hudT = .2; this.hud(); }
  },
  join(t, moved) { Player.team = t; for (const p of Net.peers.values()) p.r.side(); if (moved) { Net.spawn(); banner('You changed sides', 'The teams are even again'); } Net.board(); },
  hud() {
    const m = Player.team; $('us').textContent = this.score[m]; $('them').textContent = this.score[1 - m]; $('goal').textContent = this.buyT > 0 ? Math.ceil(this.buyT) : 'First to ' + this.limit(); $('ts').classList.toggle('buying', this.buyT > 0);
    const sb = $('sb'), on = !!KEY.Tab || this.showSb || this.over > 0; sb.hidden = !on; document.body.classList.toggle('over', (Net.on ? Net.overT : this.over) > 0); if (!on) return; const L = Net.on ? [{ n: Net.name, k: Net.k, d: Net.d, t: m, me: 1 }, ...[...Net.peers.values()].map(p => ({ n: p.name, k: p.m === Net.m ? p.k : 0, d: p.m === Net.m ? p.d : 0, t: p.r.team }))] : [{ n: this.name, k: Player.k, d: Player.d, t: m, me: 1 }, ...this.bots.map(b => ({ n: b.name, k: b.k, d: b.d, t: b.team }))];
    sb.replaceChildren(...[m, 1 - m].map((t, i) => { const c = document.createElement('div'); c.className = i ? 'them' : 'us'; const row = (a, cl) => { const r = document.createElement('p'); r.className = cl; r.append(...a.map(x => { const s = document.createElement('span'); s.textContent = x; return s; })); return r; }; c.append(row([i ? 'Enemies' : 'Your team', 'Kills', 'Deaths'], 'h'), ...L.filter(x => x.t === t).sort((a, b) => b.k - a.k || a.d - b.d).map(x => row([x.n, x.k, x.d], x.me ? 'me' : ''))); return c; }));
  },
  init() { // the see-through barrier in front of each base during the buy phase
    this.skill = SKILL[store.get('skill', 'normal')] ? store.get('skill', 'normal') : 'normal'; for (const s of [1, -1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(68, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: U.time }, vertexShader: 'varying vec2 q; void main(){ q=uv*vec2(68.,5.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float time; varying vec2 q; void main(){ vec2 g=abs(fract(q*.8+vec2(q.y*.0,time*.15))-.5); float l=smoothstep(.46,.5,max(g.x,g.y)); float a=(.10+.5*l)*smoothstep(5.,1.,q.y)+smoothstep(.12,.0,q.y)*.6; gl_FragColor=vec4(vec3(.15,.85,1.)*1.2,a*.6); }' })); w.position.set(0, 2.5, s * BASE_Z); w.renderOrder = 23; w.visible = false; scene.add(w); this.walls.push(w); }
  }
};

/* ---------- kill feed, medals and the report after a death ---------- */
const SKULL = '<svg viewBox="0 0 24 24" aria-label="headshot"><path d="M12 2a8.500 8.500 0 0 0-8.500 8.500c0 3 1.400 5 3.500 6.300V20h10v-3.200c2.100-1.300 3.500-3.300 3.500-6.300A8.500 8.500 0 0 0 12 2zM8.500 13a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm7 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/></svg>';
const Medal = {
  n: 0, last: -9, run: 0, got: {},
  reset() { this.n = this.run = 0; this.last = -9; this.got = {}; $('medal').className = ''; },
  took(name, n) { const g = this.got[name] ||= { n: 0, hits: 0 }; g.n += n; g.hits++; },
  report(name, w, dealt = 0) { const g = this.got[name] || { n: 0, hits: 0 }; this.reset(); return `${g.hits} ${g.hits === 1 ? 'hit' : 'hits'} for ${Math.round(g.n)} with ${w === 'nade' ? 'a grenade' : WEAPONS[w]?.name || 'a gun'}. You dealt ${Math.round(dealt)}. `; },
  kill(part) { const t = Game.time; this.run = t - this.last < 5 ? this.run + 1 : 1; this.last = t; this.n++; this.show(['', part === 'head' ? 'Headshot' : part === 'blast' ? 'Blast kill' : 'Kill', 'Double kill', 'Triple kill', 'Quadra kill'][this.run] || 'Unstoppable', this.run, part === 'head'); Audio3.play('bell', part === 'head' ? .62 : .5, [1, 1.122, 1.26, 1.498, 1.682, 2][Math.min(this.run - 1, 5)], null, .16); Audio3.play('knock', .5, 1, null, 0); },
  show(t, n, head) { const m = $('medal'), k = Math.min(n, 5), P = (r, a) => (50 + r * Math.sin(a)).toFixed(1) + ' ' + (50 - r * Math.cos(a)).toFixed(1); // the harbour badge: an anchor or a skull, with a mark for each kill in a row
    m.firstElementChild.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="rg" cx="50" cy="50" r="40"/><path class="pl" d="M50 14 81 32V68L50 86 19 68V32z"/><g class="in">${head ? '<path fill-rule="evenodd" transform="translate(23 22) scale(2.25)" d="M12 2a8.500 8.500 0 0 0-8.500 8.500c0 3 1.400 5 3.500 6.300V20h10v-3.200c2.100-1.300 3.500-3.300 3.500-6.300A8.500 8.500 0 0 0 12 2zM8.500 13a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm7 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/>' : '<path fill-rule="evenodd" d="M50 25a6.500 6.500 0 0 0-2.700 12.400V41H39v5h8.300v20.300C39.500 65 34 59.500 32.600 53l4 1.600L31 44l-5 11 3.200-.8C31 65.500 39.500 73 50 75c10.500-2 19-9.500 20.800-20.800l3.200.8-5-11-5.600 10.600 4-1.600C66 59.500 60.500 65 52.700 66.300V46H61v-5h-8.300v-3.600A6.500 6.500 0 0 0 50 25zm0 4a2.600 2.600 0 1 1 0 5.200 2.600 2.600 0 0 1 0-5.200z"/>'}</g>${[0, 1, 2, 3, 4].map(i => { const a = (i - 2) * .56 - .23, e = a + .46; return `<path class="pip${i < k ? ' l' : ''}${i === k - 1 ? ' n' : ''}" d="M${P(48, a)}A48 48 0 0 1 ${P(48, e)}"/>`; }).join('')}</svg>`; m.children[1].textContent = t; m.className = ''; void m.offsetWidth; m.className = 'on' + (head ? ' head' : ''); },
  row(a, b, w, part, me, us) { // killer, gun, victim
    const d = document.createElement('div'), s = (t, c) => { const e = document.createElement('span'); e.textContent = t; e.className = c; return e; }; d.className = 'kr' + (me ? ' me' : ''); if (a) d.append(s(a, us ? 'us' : 'them')); const P = gunPics(); if (P[w]) { const i = document.createElement('img'); i.src = P[w]; i.alt = WEAPONS[w]?.name || 'grenade'; d.append(i); } if (part === 'head') d.insertAdjacentHTML('beforeend', SKULL); d.append(s(b, a ? us ? 'them' : 'us' : us ? 'us' : 'them')); $('feed').prepend(d); while ($('feed').children.length > 5) $('feed').lastChild.remove(); setTimeout(() => d.remove(), 6000);
  }
};

/* ---------- buying ---------- */
function hudMoney(n) { const t = '$' + Player.money.toLocaleString('en-US'); $('money').textContent = $('bmoney').textContent = t; $('arm').textContent = Player.armor ? Math.ceil(Player.armor) : ''; $('hp').classList.toggle('armored', Player.armor > 0); if (n > 0) { const d = $('gain'); d.textContent = '+$' + n; d.className = ''; void d.offsetWidth; d.className = 'on'; } if (Buy.open) Buy.draw(); }
const Buy = {
  open: false, back: {}, focus: null,
  can() { if (Game.state !== 'play') return false; const m = Game.mode; if (m === 'tdm') return !Team.over && !(Net.overT > 0) && (Team.buyT > 0 || !Player.alive || Team.inBase(Player.pos, Player.team)); if (m === 'ffa') return Net.overT <= 0 && (!Player.alive || Player.age < 12); return Player.alive && Game.left <= 0 && !Game.queue.length; },
  show() { if (this.open || !this.can()) return; this.open = true; Player.putAway(); Input.release?.(); for (const k in KEY) KEY[k] = false; Input.fire = Input.ads = false; document.body.dataset.buy = '1'; document.exitPointerLock?.(); this.build(); this.draw(); Mouse.note(); },
  hide(grab = true) { if (!this.open) return; this.open = false; delete document.body.dataset.buy; Player.trig = true; if (grab && Game.state === 'play') Mouse.grab(); Mouse.note(); },
  toggle() { this.open ? this.hide() : this.show(); },
  build() {
    if (this.els) return; this.els = {}; const P = gunPics(), card = (k, name, price) => { const b = document.createElement('button'), i = document.createElement(P[k] ? 'img' : 'i'), n = document.createElement('span'), c = document.createElement('b'); if (P[k]) { i.src = P[k]; i.alt = ''; } else i.className = 'shield ' + k; n.textContent = name; c.textContent = price ? '$' + price.toLocaleString('en-US') : 'Free'; b.append(i, n, c); b.className = 'it'; b.onclick = () => this.pick(k); b.onpointerenter = b.onfocus = () => { this.focus = k; this.info(); }; this.els[k] = b; return b; }, col = list => { const d = document.createElement('div'); d.className = 'col'; for (const c of list) { const h = document.createElement('h3'); h.textContent = c; d.append(h, ...Object.keys(WEAPONS).filter(k => WEAPONS[k].cat === c).sort((a, b) => WEAPONS[a].price - WEAPONS[b].price).map(k => card(k, WEAPONS[k].name, WEAPONS[k].price))); } return d; };
    const g = document.createElement('div'); g.className = 'col'; const h = document.createElement('h3'); h.textContent = 'Equipment'; g.append(h, ...Object.keys(GEAR).map(k => card(k, GEAR[k].name, GEAR[k].price))); $('shop').replaceChildren(...CATS.map(col), g);
  },
  owned(k) { return k === 'nade' ? Player.nades >= 4 : GEAR[k] ? Player.armor >= GEAR[k].armor : Player.prim === k || Player.sec === k; },
  // what a click would do: price to pay after giving back anything bought in this same visit
  cost(k) { const s = GEAR[k] ? (k === 'nade' ? 'nade' : 'armor') : WEAPONS[k].slot === 1 ? 'prim' : 'sec', r = this.back[s]; return { s, r, price: (GEAR[k] || WEAPONS[k]).price - (r && s !== 'nade' ? r.paid : 0) }; },
  pick(k) {
    if (!this.can()) return; const P = Player, { s, r, price } = this.cost(k), p = (GEAR[k] || WEAPONS[k]).price;
    if (s !== 'nade' && r && r.k === k) { P[s] = r.was; P.money += r.paid; delete this.back[s]; if (s !== 'armor') this.equip(s, r.was); Audio3.play('click', .6, .7); hudAmmo(); hudMoney(); return; } // a second click gives it back
    if (this.owned(k) || price > P.money) { Audio3.play('dry', .5); return; } P.money -= price; Audio3.play('clack', .7, 1.1); if (s === 'nade') P.nades++; else { this.back[s] = { k, paid: p, was: r ? r.was : P[s] }; P[s] = s === 'armor' ? GEAR[k].armor : k; if (s !== 'armor') this.equip(s, k); } hudAmmo(); hudMoney();
  },
  equip(s, k) { const P = Player; if (k) P.ammo[k] = { mag: WEAPONS[k].mag, res: WEAPONS[k].reserve }; P.rel = 0; P.next = null; P.cur = k || P.prim || P.sec; P.sw = 0; P.pumpT = 1; P.show(); Moves.start(); },
  info() { const k = this.focus, w = WEAPONS[k], e = $('binfo'); if (!w) { e.textContent = GEAR[k]?.info || (Input.touch ? 'Tap an item to buy it. Tap' : 'Click an item to buy it. Click') + ' it again to give it back.'; return; } const S = [['Ammunition', w.ammo], ['Damage', w.dmg * w.pellets], ['Shots a minute', w.rpm], ['Magazine', w.mag], ['Running speed', Math.round(w.run / 6.1 * 100) + '%']]; e.replaceChildren(...S.map(([a, b]) => { const s = document.createElement('span'), q = document.createElement('b'); q.textContent = b; s.append(a + ' ', q); return s; })); },
  draw() { for (const k in this.els) { const b = this.els[k], { r, s, price } = this.cost(k), own = this.owned(k); b.classList.toggle('own', own); b.classList.toggle('poor', !own && price > Player.money); b.lastChild.textContent = k === 'nade' ? '$300, have ' + Player.nades : own ? (r && r.k === k ? 'Give back' : 'Yours') : (GEAR[k] || WEAPONS[k]).price ? '$' + (GEAR[k] || WEAPONS[k]).price.toLocaleString('en-US') : 'Free'; b.setAttribute('aria-pressed', own); } this.info(); },
  tick() { const c = this.can(); if (!c) { this.back = {}; if (this.open) this.hide(); } const t = c && !this.open; if (t !== this.tip) { this.tip = t; document.body.classList.toggle('canbuy', t); } if (this.open) $('btime').textContent = Game.mode === 'wave' ? 'Next wave in ' + Math.max(0, Math.ceil(Game.inter)) : Team.buyT > 0 ? 'Fight starts in ' + Math.ceil(Team.buyT) : !Player.alive ? 'You are back soon' : ''; }
};
