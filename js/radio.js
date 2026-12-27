// Captured radios: the thing only this game does. Kill an enemy and you hold their radio. Use it, and for eight seconds
// you hear what their team says: computer players call out where they are, and online you hear the real voices of the
// other team, even when they talk to "only my team". They are warned, so they can keep quiet, or lie to you.
const RADIO = { max: 2, time: 8 };
const placeOf = p => { const a = Math.abs(p.x), n = p.z < 0 ? 'north' : 'south'; const own = p.x * p.z > 0; if (p.y > 2.6 && Math.abs(p.z) < 30) return a < 9 ? `the ${n} bridge` : own ? `the ${n} upstairs room` : `the ${n} roof`; if (a < 8 && Math.abs(p.z) < 8) return 'the fountain'; if (a > 12 && a < 17.2 && Math.abs(p.z) < 2.8) return `the ${p.x > 0 ? 'east' : 'west'} market`; if (Math.abs(p.z) > 33) return p.z > 0 ? 'the south base' : 'the north base'; if (a < 8) return 'the ' + n + ' end of the main street'; return `the ${p.x > 0 ? 'east' : 'west'} side` + (Math.abs(p.z) < 8 ? ' of the square' : ', ' + n); };
const Radio = {
  n: 0, on: 0, leak: 0, next: 0, pings: [], used: 0,
  live: () => Game.mode === 'tdm' && Game.state !== 'menu',
  reset() { this.n = 0; this.on = this.leak = 0; this.pings = []; this.hiss(false); $('radio').replaceChildren(); this.hud(true); },
  take() { if (!this.live()) return; if (this.n < RADIO.max) { this.n++; if (!this.used) banner2(Input.touch ? 'You took a radio. Tap the radio button to listen to the enemy' : `You took a radio. Press ${Keys.label('KeyT')} to listen to the enemy`); } this.hud(true); },
  use() {
    if (!this.live() || !Player.alive || this.on > 0 || Team.over) return; if (Team.frozen() || !this.n) { banner2(this.n ? 'Wait for the fight to start' : 'Kill an enemy to take a radio'); return; }
    this.n--; this.used++; this.on = RADIO.time; this.next = .5; this.last = ''; this.hiss(true); Audio3.play('squelch', .5); $('tip2').hidden = true; if (Net.on) { Net.push('r', Player.team); Net.send(true); } this.line('', 'Listening to the enemy radio'); this.hud(true);
  },
  heard(team) { if (!this.live() || team === Player.team) return; this.leak = RADIO.time; Audio3.play('squelch', .4, .8); banner2('The enemy took one of your radios. They can hear your team for 8 seconds'); }, // the other side of it
  line(who, t) { const d = document.createElement('p'), b = document.createElement('b'); if (who) { b.textContent = who; d.append(b); } d.append(t); $('radio').append(d); while ($('radio').children.length > (Input.touch ? 2 : 3)) $('radio').firstChild.remove(); setTimeout(() => d.remove(), 4200); },
  ping(p) { this.pings.push({ x: p.x, z: p.z, t: 3.2 }); },
  call() { // one message from somebody on the other team, with the place they said it from
    const L = Game.enemies.filter(e => e.alive && !e.ally && (e.name || Net.on)); if (!L.length) return this.line('', 'Only noise'); const pool = L.filter(e => (e.name) !== this.last), e = pick(pool.length ? pool : L), at = placeOf(e.pos); this.last = e.name; this.ping(e.pos);
    if (Net.on) return this.line('', `Signal from ${at}`); const W = WEAPONS[e.wpn], to = e.to && placeOf(e.to);
    const t = e.tgt ? pick([`Contact! I'm at ${at}`, `Shooting at them from ${at}`]) : e.hide > 0 ? `Pinned down at ${at}` : e.hp < 55 ? `I'm hit. Falling back near ${at}` : W?.scope && e.wait > 0 ? `Watching from ${at}` : e.path && to && to !== at ? pick([`Leaving ${at}, going to ${to}`, `Moving to ${to}`]) : pick([`Holding ${at}`, `Nobody here at ${at}`]);
    this.line(e.name, t); Audio3.play('chat', .30, rand(.92, 1.1));
  },
  hiss(on) { const c = Audio3.ctx; if (!c || !!this.src === on) return; if (!on) { const g = this.hg; g.gain.setTargetAtTime(0, c.currentTime, .05); const s = this.src; this.src = null; s.stop(c.currentTime + .4); return; } const s = this.src = c.createBufferSource(), f = c.createBiquadFilter(), g = this.hg = c.createGain(); s.buffer = Audio3.buf.hiss; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .8; g.gain.value = .035; s.connect(f).connect(g).connect(Audio3.master); s.start(); },
  tick(dt) {
    if (this.leak > 0) this.leak -= dt; for (const p of this.pings) p.t -= dt; this.pings = this.pings.filter(p => p.t > 0);
    if (this.on > 0) { this.on -= dt; if ((this.next -= dt) <= 0) { this.next = rand(1.25, 1.8); this.call(); } if (this.on <= 0 || !this.live() || Team.over) { this.on = 0; this.hiss(false); Audio3.play('squelch', .4, .8); this.hud(true); } } if ((this.ht = (this.ht || 0) - dt) <= 0) { this.ht = .1; this.hud(); }
  },
  hud(all) {
    const v = this.live() && (this.n > 0 || this.on > 0), r = $('rad'), k = [v, this.n, this.on > 0].join(); r.style.setProperty('--k', this.on > 0 ? this.on / RADIO.time : 1); if (k === this.key && !all) return; this.key = k; r.hidden = !v; r.classList.toggle('on', this.on > 0); r.lastElementChild.textContent = this.on > 0 ? 'Listening' : `${Keys.label('KeyT')}  Listen in` + (this.n > 1 ? '  x' + this.n : ''); $('tradio').hidden = !v; $('tradio').classList.toggle('lit', this.on > 0); $('tradio').lastElementChild.textContent = this.n;
  },
  draw(x, k) { for (const p of this.pings) { const a = clamp(p.t / 1.2), q = 1 - (p.t * 1.4 % 1); x.strokeStyle = `rgba(255,190,70,${a})`; x.fillStyle = x.strokeStyle; let dx = (p.x - Player.pos.x) * k, dz = (p.z - Player.pos.z) * k; const l = Math.hypot(dx, dz), m = 76; if (l > m) { dx *= m / l; dz *= m / l; } const X = Player.pos.x * k + dx, Z = Player.pos.z * k + dz; x.lineWidth = 1.6; x.beginPath(); x.arc(X, Z, 3, 0, 7); x.fill(); x.beginPath(); x.arc(X, Z, 4 + q * 9, 0, 7); x.stroke(); } }
};
let _b2; const banner2 = t => { const e = $('tip2'); e.textContent = t; e.hidden = false; clearTimeout(_b2); _b2 = setTimeout(() => { e.hidden = true; }, 4200); };
