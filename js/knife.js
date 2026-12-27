// The knife: a quick slash with the left button, a slow hard stab with the right one. A hit in the back kills.
const KNIFE = { slash: { t: .46, hit: .27, reach: 1.95, dmg: 70, fan: [-.34, -.17, 0, .17, .34] }, stab: { t: .95, hit: .30, reach: 2.1, dmg: 105, fan: [-.07, 0, .07] } };
WEAPONS.knife = { name: 'COMBAT KNIFE', melee: true, slot: 3, price: 0, mag: 1, reserve: 0, max: 0, rpm: 130, dmg: 70, head: 1, spread: .002, adsSpread: .002, kick: 0, adsKick: 0, reload: 1, auto: true, fov: 68, sight: .05, eye: -.36, hip: [.165, -.118, -.375], pellets: 1, range: 2, run: 6.6, snd: 'knife' };
HANDS.knife = [-.20, -.06, .02];
const Knife = {
  t: 1, kind: 'slash', n: 0, want: 0, done: true, spin: null,
  build(mk) {
    const o = mk('knife'), b = mkGun(), sp = this.spin = new THREE.Group(); o.muzzle = v3(0, .16, 0); o.eject = v3(); sp.position.set(0, -.060, .036); o.g.add(sp); const m = b.metal, s = b.steel, p = b.poly;
    s.add(prof([[.0125, .060], [.0125, .176], [.006, .204], [-.010, .232], [-.0135, .226], [-.0150, .200], [-.0150, .060]], .0042, .0006), null, 0x8d9094, 5); // blade, its sharpened edge and the groove
    s.add(prof([[-.0140, .066], [-.0140, .200], [-.0090, .2335], [-.0165, .2215], [-.0205, .196], [-.0205, .072]], .0016, .0005), null, 0xd4d7da, 5); for (const q of [-1, 1]) m.add(rbox(.0004, .092, .0050, .0001), mtx(q * .00225, .122, .0035), 0x3a3c40, 6);
    for (let i = 0; i < 9; i++) s.add(rbox(.0044, .0032, .0036, .0004), mtx(0, .076 + i * .0066, .0130, .6), 0x6f7276, 5);
    m.add(rbox(.0190, .0075, .0560, .0022), mtx(0, .0565, -.001), 0x26272a, 6); p.add(prof([[.0145, .053], [.0165, .030], [.0140, .008], [.0170, -.020], [.0150, -.050], [-.0130, -.050], [-.0150, -.024], [-.0120, .002], [-.0150, .028], [-.0135, .053]], .0215, .0050), null, 0x1b1c1c, 7);
    for (let i = 0; i < 8; i++) p.add(rbox(.0228, .0028, .0285, .0012), mtx(0, .040 - i * .0112, .0008), 0x101111, 7); m.add(rbox(.0205, .0110, .0310, .0026), mtx(0, -.0555, .0008), 0x2b2c2f, 6); m.add(cylG(.0036, .0036, .0212, 12), mtx(0, -.0555, .0008, 0, 0, Math.PI / 2), 0x090909, 6); finish(b, sp);
  },
  ready: P => P.alive && !P.gOn && P.gB < .25 && !P.next && P.sw > .66 && !Buy.open && !Team.frozen() && !Team.over && !(Net.overT > 0) && Game.state === 'play',
  ask() { this.want = .3; },
  tick(P, dt) {
    if (!WEAPONS[P.cur].melee || !P.alive || P.next) { this.t = 1; this.done = true; this.want = 0; this.turn(0); return; }
    this.want -= dt; if (this.t >= 1 && this.ready(P)) { if (this.want > 0) this.go(P, 'stab'); else if (Input.fire) this.go(P, 'slash'); }
    if (this.t < 1) { const K = KNIFE[this.kind]; this.t = Math.min(1, this.t + dt / K.t); if (!this.done && this.t >= K.hit) { this.done = true; this.strike(P, K); } }
    const S = Moves.S, k = this.t; this.turn(k < 1 ? (this.kind === 'stab' ? .95 : .62) * smooth(.12, .3, k) * smooth(1, .55, k) : S === RELOAD.knifeOut ? smooth(.16, .62, Moves.t) * 6.2832 : P.look > 0 ? (smooth(2.2, 1.65, P.look) + smooth(1.35, .8, P.look)) * 6.2832 : 0); // it is spun in the fingers when it comes out and when you look at it
  },
  turn(a) { if (this.spin) this.spin.rotation.x = -a; },
  go(P, k) { this.kind = k; this.t = 0; this.done = false; this.want = 0; this.n++; P.look = 0; P.trig = true; Moves.dT = 1; Audio3.play('swish', k === 'stab' ? .42 : .34, k === 'stab' ? .82 : rand(1, 1.14), null, .02); if (Net.on) { const f = camera.getWorldDirection(v3()); Net.push('s', 'knife', f.x, f.y, f.z); } },
  strike(P, K) {
    const o = camera.position.clone(), q = v3(); let best = null, wall = null; const side = this.n % 2 ? 1 : -1;
    for (const a of K.fan) { q.set(Math.sin(a), 0, -Math.cos(a)).applyQuaternion(camera.quaternion); const h = rayWorld(o.x, o.y, o.z, q.x, q.y, q.z, K.reach), t = h ? h.t : K.reach; if (h && (!wall || Math.abs(a) < .01)) wall = { h: { ...h }, d: q.clone() }; for (const e of Game.enemies) if (e.alive && !e.ally) { const r = e.hitTest(o, q, t); if (r && (!best || r.t < best.t)) best = { t: r.t, e: r.e, d: q.clone() }; } }
    if (best) {
      const e = best.e, back = Math.sin(e.yaw) * best.d.x + Math.cos(e.yaw) * best.d.z > .45 * Math.hypot(best.d.x, best.d.z), kill = e.damage(K.dmg * (back ? 3 : 1), best.d, 'torso', 4); FX.blood(o.addScaledVector(best.d, best.t), best.d); Game.hits++; hitmark(kill, back); Audio3.play('cut', .75, rand(.92, 1.08), null, .03); Audio3.play('thud', .35, 1.3); P.krx -= .010; P.kry += .008 * side; Moves.jv += 1.2; buzz(18); FX.shake = Math.max(FX.shake, .10);
    } else if (wall) { const h = wall.h, at = h.p; FX.impact(at, v3(h.nx, h.ny, h.nz), h.mat, h.box, true); Marks.swing(o, wall.d, K.reach + .1, side, this.kind === 'stab'); Audio3.play(h.mat === 'metal' ? 'metal' : 'scrape', h.mat === 'metal' ? .30 : .5, rand(.95, 1.25), at, .06); P.krx += .006; Moves.jv += 1.6; }
    Game.shots++; Team.noise(P.pos, P.team, 6);
  },
};
Object.assign(RELOAD, {
  // every gun is taken out in its own way: it swings up on its side, is made ready, then settles in front of you
  outLong: { gun: [[0, .06, -.30, .08, .75, .30, .55], [.24, -.045, .005, .01, .34, .52, -.30], [.38, -.045, .020, .015, .17, .30, -.10], [.50, -.035, .026, .045, .20, .26, .10], [.60, -.040, .014, -.006, .12, .22, .04], [.80, .004, -.010, -.008, -.035, -.02, -.05], [1, 0, 0, 0, 0, 0, 0]], L: [[0, 'low'], [.08, 'low'], [.36, 'rack'], [.57, 'rack'], [.80, 'hold']], bolt: [[0, 0, 0], [.40, 0, 0], [.49, 0, 1], [.535, 0, 1], [.565, 0, 0]], ev: [[.02, 'gear', .30, 1, 0], [.45, 'clack', .55, .95, .5], [.56, 'clack', .75, 1.3, 1.1], [.80, 'thud', .10, 2.3, .3]] },
  outPump: { gun: [[0, .06, -.30, .08, .75, .30, .55], [.26, -.04, .01, .01, .40, .48, -.35], [.40, -.035, .025, .01, .26, .32, -.20], [.50, -.03, .035, .05, .32, .28, -.16], [.62, -.035, .015, -.02, .18, .22, -.10], [.82, .004, -.010, -.006, -.03, -.02, .04], [1, 0, 0, 0, 0, 0, 0]], L: [[0, 'low'], [.06, 'low'], [.32, 'hold']], bolt: [[0, 0, 0], [.40, 0, 0], [.49, 0, 1], [.53, 0, 1], [.61, 0, 0]], ev: [[.02, 'gear', .30, .95, 0], [.46, 'clack', .75, .85, .8], [.60, 'clack', .85, 1.15, 1.2]] },
  outBolt: { gun: [[0, .06, -.31, .08, .80, .30, .50], [.22, -.05, .0, .01, .36, .50, -.34], [.36, -.035, .010, .02, .13, .20, .02], [.52, -.03, .008, .045, .13, .12, .16], [.70, -.02, .012, .005, .07, .07, .11], [.86, .003, -.008, -.004, -.02, -.01, -.03], [1, 0, 0, 0, 0, 0, 0]], L: [[0, 'low'], [.06, 'low'], [.30, 'hold']], R: [[.18, 'grip'], [.34, 'knob'], [.70, 'knob'], [.88, 'grip']], bolt: [[0, 0, 0], [.34, 0, 0], [.41, 1, 0], [.49, 1, 1], [.54, 1, 1], [.63, 1, 0], [.70, 0, 0]], ev: [[.02, 'gear', .30, .9, 0], [.42, 'clack', .55, 1, .5], [.50, 'clack', .65, .85, .7], [.62, 'clack', .75, 1.2, 1], [.70, 'click', .5, 1, .3]] },
  outPist: { gun: [[0, .04, -.24, .04, -.55, -.25, -.30], [.20, -.05, .015, -.05, .40, .36, -.36], [.36, -.045, .012, -.07, .24, .30, -.16], [.52, -.03, .010, -.05, .22, .22, .02], [.62, -.035, .002, -.08, .08, .16, -.02], [.82, .002, -.008, -.012, -.05, -.01, -.02], [1, 0, 0, 0, 0, 0, 0]], L: [[0, 'low'], [.06, 'low'], [.36, 'rack'], [.58, 'rack'], [.82, 'hold']], bolt: [[0, 0, 0], [.41, 0, 0], [.52, 0, 1.1], [.56, 0, 1.1], [.59, 0, 0]], ev: [[.02, 'gear', .22, 1.25, 0], [.48, 'clack', .5, 1.2, .4], [.585, 'clack', .7, 1.5, 1]] },
  knifeOut: { gun: [[0, .08, -.26, .06, -.5, 0, -.4], [.22, -.02, .035, -.02, .25, .30, .25], [.62, -.015, .030, -.02, .18, .18, .12], [.80, .0, -.010, 0, -.06, -.04, -.05], [1, 0, 0, 0, 0, 0, 0]], L: [[0, 'low'], [.25, 'low'], [.70, 'hold']], bolt: [[0, 0, 0]], ev: [[.02, 'gear', .18, 1.4, 0], [.10, 'draw', .34, 1, 0], [.64, 'thud', .12, 2.4, .5]] },
  slashA: { fast: 1, gun: [[0, 0, 0, 0, 0, 0, 0], [.17, .060, .055, .050, .35, -.45, -.50], [.36, -.150, .020, -.150, .22, .60, .55], [.50, -.260, -.050, -.090, .30, .95, .75], [.74, -.12, -.09, 0, .10, .40, .35], [1, 0, 0, 0, 0, 0, 0]] },
  slashB: { fast: 1, gun: [[0, 0, 0, 0, 0, 0, 0], [.18, -.230, .030, .010, .30, .95, .80], [.36, -.060, .035, -.170, .15, .20, .35], [.50, .080, -.020, -.080, .10, -.55, -.35], [.74, .05, -.07, 0, .05, -.25, -.20], [1, 0, 0, 0, 0, 0, 0]] },
  stab: { fast: 1, gun: [[0, 0, 0, 0, 0, 0, 0], [.17, .030, .050, .130, .20, -.12, -.20], [.23, .032, .052, .135, .18, -.12, -.20], [.31, -.120, .045, -.270, .02, .22, .05], [.44, -.118, .035, -.250, .00, .22, .10], [.68, -.03, -.06, .02, 0, .06, .05], [1, 0, 0, 0, 0, 0, 0]] },
});
