// Your best shot of the match, shown at the end as a slow-motion film: the camera follows the bullet. It can be saved as a video.
// While you play, the last seconds of everybody's movement are kept 30 times a second. A good kill copies them; at the end stand-ins act them out again.
const RATE = 30, KEEP = 140, SEATS = 16, SIZE = 15 * 16 + 32 + 2, ME = 10; // for each soldier: 15 bones, body and gun as matrices, then visible and alive
const Replay = {
  ring: [], n: 0, t: 0, best: null, wait: null, on: false, cast: [], me: null, file: null, rec: null, shown: false,
  live: () => Game.state === 'play' && (Game.mode === 'tdm' || Game.mode === 'ffa'),
  reset() { this.best = this.wait = null; this.shown = false; if (this.on) this.stop(); },

  /* ---- keeping the last seconds ---- */
  seat(e) { if (e.seat !== undefined) return e.seat; const used = new Set(Game.enemies.map(x => x.seat)); for (let i = 0; i < SEATS; i++) if (!used.has(i)) return e.seat = i; return -1; },
  keep(dt) {
    if ((this.t -= dt) > 0) return; this.t = Math.max(this.t + 1 / RATE, 0); const f = this.ring[this.n % KEEP] ||= { a: new Float32Array(SEATS * SIZE), p: new Float32Array(ME), t: 0 }, a = f.a, P = Player; f.t = Game.time; this.n++;
    for (let i = 0; i < SEATS; i++) a[i * SIZE + SIZE - 2] = 0;
    for (const e of Game.enemies) { if (!e.root.visible || !(e instanceof Fighter)) continue; const s = this.seat(e); if (s < 0) continue; let o = s * SIZE; for (const b of e.bones) { a.set(b.matrix.elements, o); o += 16; } e.root.updateMatrix(); a.set(e.root.matrix.elements, o); e.gun.updateMatrix(); a.set(e.gun.matrix.elements, o + 16); a[o + 32] = 1; a[o + 33] = e.alive ? 1 : 0; }
    f.p.set([P.pos.x, P.pos.y, P.pos.z, P.yaw, P.pitch, clamp((1.66 - P.eye) / .64), P.vel.x, P.vel.z, P.alive ? 1 : 0, P.ground ? 1 : 0]);
    if (this.wait && Game.time > this.wait.t + 1.7) this.cut();
  },
  // every kill gets points; only the best one is kept
  kill(v, part) {
    if (part === 'blast' || Player.gOn || WEAPONS[Player.cur].melee) return; const w = Player.cur, d = v.pos.distanceTo(Player.pos), s = 60 + (part === 'head' ? 45 : 0) + Math.min(d, 60) * 1.3 + Math.min(Medal.run, 5) * 28 + (WEAPONS[w].bolt ? 30 : 0) + (Player.ground ? 0 : 25);
    if (d < 4 || s <= Math.max(this.best?.s || 0, this.wait?.s || 0)) return; if (this.wait && Game.time - this.wait.t > .4) this.cut();
    const who = Game.enemies.filter(e => e instanceof Fighter && e.root.visible && this.seat(e) >= 0).map(e => ({ s: e.seat, look: e.agent, w: e.wpn, k: e.root.scale.x })); this.wait = { s, w, d, part, run: Medal.run, seat: this.seat(v), who, name: v.name || v.tagged, t: Game.time };
  },
  cut() { const c = this.wait; this.wait = null; if (!c) return; c.f = []; for (let i = Math.max(0, this.n - KEEP); i < this.n; i++) { const f = this.ring[i % KEEP]; if (f.t > c.t - 1.7 && f.t < c.t + 1.75) c.f.push({ a: f.a.slice(), p: f.p.slice(), t: f.t - c.t }); } if (c.f.length > 20 && c.f[0].t < -.5) this.best = c; },

  /* ---- playing it ---- */
  actor(i) { if (this.cast[i]) return this.cast[i]; const r = new Fighter('', i); r.sp.visible = false; r.hull.visible = false; r.used = r.alive = false; return this.cast[i] = r; },
  start() {
    if (this.wait) this.cut(); const c = this.best; if (!c || this.on) return false; this.on = true; this.shown = true; this.c = c; this.p = 0; this.i = 0; this.stage = 0;
    this.me ||= this.actor(SEATS); const m = this.me; m.dress(ARMY[1]); m.arm(c.w); Object.assign(m, { alive: true, aim: 1, crouch: 0, recoil: 0, hurt: 0, ph: 0, spd: 0, vx: 0, vz: 0, rag: null }); this.pose(-1.1, 0); this.path();
    if (!this.bullet) this.props(); const b = document.body; b.classList.add('film'); $('ftitle').textContent = ['', c.part === 'head' ? 'Headshot' : 'Clean hit', 'Double kill', 'Triple kill', 'Quadra kill'][Math.min(c.run, 4)] || 'Unstoppable'; $('fsub').textContent = `${WEAPONS[c.w].name}, ${Math.round(c.d)} metres`; Audio3.duck(.12, this.len, .3); Post.fresh = true; this.film(); return true;
  },
  stop() { if (!this.on) return; this.on = false; document.body.classList.remove('film'); this.hide(); if (this.rec?.state === 'recording') this.rec.stop(); if (Audio3.world) Audio3.duck(1, 0, .1); camera.fov = 68; camera.up.set(0, 1, 0); camera.updateProjectionMatrix(); Post.fresh = true; this.tip(); },
  hide() { for (const r of this.cast) if (r) r.root.visible = false; if (this.bullet) this.bullet.visible = this.trail.visible = false; },
  props() { // a copper jacketed bullet, larger than life, and the streak of disturbed air behind it
    const p = [[0, .5], [.032, .46], [.066, .36], [.092, .22], [.105, .06], [.105, -.36], [.088, -.5], [0, -.5]].map(([r, y]) => new THREE.Vector2(r, y)), g = new THREE.LatheGeometry(p, 28), m = new THREE.MeshStandardMaterial({ color: 0xc27a45, metalness: 1, roughness: .24, envMapIntensity: 1.6 }); g.rotateX(Math.PI / 2); this.bullet = new THREE.Group(); const b = new THREE.Mesh(g, m); this.bullet.add(b); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(.022, .004, .30), new THREE.MeshStandardMaterial({ color: 0x7a4a2c, metalness: 1, roughness: .55 })), a = i / 6 * 6.2832; c.position.set(Math.cos(a) * .1035, Math.sin(a) * .1035, -.16); c.rotation.set(0, 0, a + Math.PI / 2); c.rotateY(.12); b.add(c); } this.spin = b; this.bullet.scale.setScalar(.13); // b carries the marks of the rifling
    this.trail = new THREE.Mesh(new THREE.CylinderGeometry(1, .15, 1, 18, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: U.time }, vertexShader: 'varying vec2 q; varying float e; void main(){ q=uv; vec4 p=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); e=abs(dot(n,normalize(-p.xyz))); gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform float time; varying vec2 q; varying float e; void main(){ float r=.65+.35*sin(q.x*38.+q.y*60.-time*9.); gl_FragColor=vec4(vec3(1.25,1.2,1.12),smoothstep(.0,.9,q.y)*(1.-e)*r*.62); }' })); this.trail.frustumCulled = false; this.trail.renderOrder = 20; scene.add(this.bullet, this.trail);
  },
  // puts everybody where they were at second t of the clip (0 = the hit)
  pose(t, dt) {
    const F = this.c.f; let i = 1; while (i < F.length - 1 && F[i].t < t) i++; const A = F[i - 1], B = F[i], k = clamp((t - A.t) / Math.max(1e-4, B.t - A.t)), mix = (o, m) => { const e = m.elements; for (let q = 0; q < 16; q++) e[q] = A.a[o + q] + (B.a[o + q] - A.a[o + q]) * k; };
    for (const w of this.c.who) {
      const r = this.actor(w.s); let o = w.s * SIZE; const vis = A.a[o + SIZE - 2] && B.a[o + SIZE - 2]; r.root.visible = !!vis; if (!vis) continue; if (r.agent !== w.look) r.dress(w.look); r.arm(w.w); r.hull.visible = r.sp.visible = false; if (A.a[o + SIZE - 1] !== B.a[o + SIZE - 1]) { for (let q = 0; q < SIZE; q++) A.a[o + q] = B.a[o + q]; } // the step from alive to falling changes the frame of reference
      for (const b of r.bones) { mix(o, b.matrix); b.matrixWorldNeedsUpdate = true; o += 16; } mix(o, _m4); _m4.decompose(r.root.position, r.root.quaternion, r.root.scale); mix(o + 16, _m4); _m4.decompose(r.gun.position, r.gun.quaternion, r.gun.scale); r.root.updateMatrixWorld(true);
    }
    const m = this.me, L = j => lerp(A.p[j], B.p[j], k); m.pos = v3(L(0), L(1), L(2)); m.yaw = L(3) + Math.PI; m.pitch = L(4); m.crouch = L(5); m.vx = L(6); m.vz = L(7); m.spd = Math.hypot(m.vx, m.vz); m.recoil = damp(m.recoil, 0, 12, dt); m.root.visible = true; m.sp.visible = m.hull.visible = false; m.root.position.copy(m.pos); m.root.rotation.set(0, m.yaw, 0); m.pose(dt); m.world(); m.root.updateMatrixWorld(true);
  },
  path() { // from the end of the barrel to the place that was hit
    const m = this.me, c = this.c, t = c.f.findIndex(f => f.t >= 0); this.pose(c.f[Math.max(1, t) - 1].t, 0); const v = this.actor(c.seat), b = v.bones[c.part === 'head' ? 2 : 1]; this.to = v3(0, c.part === 'head' ? .13 : .2, 0).applyMatrix4(b.matrixWorld); this.from = VM.guns[c.w].muzzle.clone().applyMatrix4(m.gun.matrixWorld); this.dir = this.to.clone().sub(this.from); this.L = this.dir.length(); this.dir.normalize(); this.side = v3().crossVectors(this.dir, UP).normalize();
    this.fly = clamp(.95 + this.L * .016, 1.1, 1.7); this.len = 1.1 + this.fly + 2.1; const s = [1, -1].map(q => { const h = rayWorld(this.to.x, this.to.y, this.to.z, this.side.x * q, .05, this.side.z * q, 4); return h ? h.t : 4; }); this.q = s[0] >= s[1] ? 1 : -1;
  },
  clear(a, b, r = .25) { const d = b.clone().sub(a), L = d.length(); if (L < 1e-3) return b; d.divideScalar(L); const h = rayWorld(a.x, a.y, a.z, d.x, d.y, d.z, L + r); if (h) b.copy(a).addScaledVector(d, Math.max(.12, h.t - r)); return b; }, // the camera never goes into a wall
  look(p, at, fov, roll = 0) { camera.position.copy(p); camera.up.set(0, 1, 0); camera.lookAt(at); camera.rotateZ(roll); if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); },
  // after the live game has moved: the stand-ins and the film camera take over the picture
  frame(dt) {
    this.p += dt; const p = this.p, A = 1.1, B = A + this.fly, m = this.me, D = this.dir; let rate = 1; if (p >= this.len) { this.stop(); return; }
    if (p < A) { // over the shoulder, coming closer
      const k = p / A; this.pose(lerp(-1.1, -.034, k), dt); const e = m.w.neck, a = v3(0, .1, 0).add(e); this.look(this.clear(a, a.clone().addScaledVector(D, -lerp(1.75, .95, k * k)).addScaledVector(this.side, this.q * lerp(.75, .42, k)).add(v3(0, lerp(.30, .12, k), 0))), this.from.clone().addScaledVector(D, 5), lerp(52, 44, k), -.03 * this.q); this.bullet.visible = this.trail.visible = false;
    } else if (p < B) { // behind the bullet
      if (this.stage < 1) { this.stage = 1; m.recoil = 1; Post.fresh = true; FX.muzzle(this.from.clone().addScaledVector(D, -.12), D, .45, false); const r = SHOTS[this.c.w], k = r && r[0] + 1; Audio3.play(Audio3.buf[k] ? k : 'sniper', 1.1, .5, null, .5); Audio3.play('whiz', .8, .17, null, .4); }
      const x = (p - A) / this.fly, k = x < .22 ? x * x * 1.1 : lerp(.053, 1, Math.pow((x - .22) / .78, 1.55)), s = Math.min(this.L * k, this.L - .05), b = this.from.clone().addScaledVector(D, s); rate = .12; this.pose(-.034 + .03 * x, dt * .1); this.bullet.visible = this.trail.visible = true; this.bullet.position.copy(b); this.bullet.lookAt(b.clone().add(D)); this.spin.rotation.z += dt * 26; const tl = Math.min(s, 3.2) + .01; this.trail.position.copy(b); this.trail.quaternion.copy(this.bullet.quaternion); this.trail.scale.set(.075, .075, tl);
      const back = lerp(.26, .62, smooth(0, .5, x)), a = lerp(1.15, .30, smooth(.0, .6, x)) * this.q, c = b.clone().addScaledVector(D, -back * Math.cos(a)).addScaledVector(this.side, back * Math.sin(a)).add(v3(0, lerp(.02, .11, x), 0)); this.look(c, b.clone().addScaledVector(D, lerp(.1, 2.5, smooth(.1, .5, x))), lerp(48, 66, smooth(.2, .8, x)), lerp(.16, 0, x) * this.q);
    } else { // the hit: slow, then back to normal speed
      if (this.stage < 2) { this.stage = 2; Post.fresh = true; this.bullet.visible = this.trail.visible = false; FX.blood(this.to, D); Audio3.play('thud', 1.3, .55, null, .5); Audio3.play(this.c.part === 'head' ? 'head' : 'hit', .5, .7, null, .3); }
      const y = p - B, T = 2.1, t = y < .75 ? y * .22 : .165 + (y - .75) * lerp(.22, 1, smooth(.75, 1.25, y)); rate = y < .75 ? .22 : lerp(.22, 1, smooth(.75, 1.25, y)); this.pose(Math.max(.001, t), dt * rate); const k = y / T, a = lerp(.95, 1.75, k) * this.q, r = lerp(1.7, 2.5, smooth(0, 1, k)), at = this.to.clone().lerp(v3(0, .12, 0).applyMatrix4(this.actor(this.c.seat).bones[1].matrixWorld), smooth(.05, .4, k)); this.look(this.clear(this.to, this.to.clone().addScaledVector(D, -Math.cos(a) * r).addScaledVector(this.side, Math.sin(a) * r).add(v3(0, lerp(.05, .35, k), 0))), at, lerp(42, 48, k), .035 * this.q);
    }
    this.rate = rate; $('fbar').style.transform = `scaleX(${p / this.len})`;
  },
  // called for every picture of the game: decides when the film starts, and swaps the soldiers for their stand-ins while it runs
  before(dt) {
    if (!this.live()) { if (this.on) this.stop(); return; } const o = Net.on ? Net.overT : Team.over; if (o > 0 && dt) { if (!this.shown && o < 7.3) { this.shown = true; this.start(); } } else if (this.on) this.stop(); else if (dt) { if (this.shown) this.reset(); this.keep(dt); }
    if (!this.warm && dt && Audio3.ctx && !this.on) { this.warm = 1; this.p = 0; this.warmT = .8; this.film(); } else if (this.warm === 1 && ((this.warmT -= dt) <= 0 || this.on)) { this.warm = 2; if (!this.on && this.rec?.state === 'recording') this.rec.stop(); }
    if (this.on) { this.off = Game.enemies.filter(e => e.root.visible); for (const e of this.off) e.root.visible = false; VM.root.visible = false; Post.ads = Post.damage = Post.hurt = 0; this.frame(dt); }
  },
  after() { if (this.off) { for (const e of this.off) e.root.visible = true; this.off = null; } if ((this.on || this.warm === 1) && this.cv) this.draw(); },

  /* ---- the video ---- */
  // a browser's first recording after loading comes out without its picture, and so does one made within seconds of it. So a short one is made and thrown away when play begins (warm)
  film() {
    this.file = null; const T = window.MediaRecorder && ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!T) return;
    try {
      const c = this.cv = document.createElement('canvas'), big = !coarse(), r = clamp(innerWidth / innerHeight, .5, 2.2), h = big ? 720 : 540; c.height = h; c.width = Math.round(h * r / 2) * 2; this.cx = c.getContext('2d', { alpha: false }); const s = c.captureStream(30), a = Audio3.ctx; let d = null; if (a) { d = a.createMediaStreamDestination(); Audio3.master.connect(d); s.addTrack(d.stream.getAudioTracks()[0]); } // the game's sounds only: voices of friends are never recorded
      const R = this.rec = new MediaRecorder(s, { mimeType: T, videoBitsPerSecond: big ? 9e6 : 5e6 }), L = []; R.ondataavailable = e => e.data.size && L.push(e.data); R.onstop = () => { s.getTracks().forEach(t => t.stop()); try { if (d) Audio3.master.disconnect(d); } catch { } if (this.cv === c) this.cv = null; if (this.rec === R && this.p > this.len * .9 && L.reduce((n, b) => n + b.size, 0) > 3e5) { this.file = new File(L, 'iron-harbor-best-shot.' + (T.includes('mp4') ? 'mp4' : 'webm'), { type: T.split(';')[0] }); this.tip(); } }; R.start();
    } catch { this.cv = null; this.rec = null; }
  },
  draw() {
    const x = this.cx, W = this.cv.width, H = this.cv.height, b = Math.round(H * .09), f = (s, w) => `${w} ${Math.round(H * s)}px "Saira Condensed","Arial Narrow",sans-serif`; x.drawImage(renderer.domElement, 0, 0, W, H); x.fillStyle = '#000'; x.fillRect(0, 0, W, b); x.fillRect(0, H - b, W, b); x.textBaseline = 'middle'; x.fillStyle = '#f3efe6'; x.textAlign = 'left'; x.font = f(.052, 800); x.fillText($('ftitle').textContent, H * .04, H - b / 2); const w = x.measureText($('ftitle').textContent).width; x.font = f(.034, 600); x.fillStyle = '#f1c46b'; x.fillText($('fsub').textContent, H * .04 + w + H * .025, H - b / 2); x.textAlign = 'right'; x.fillStyle = '#f3efe6'; x.font = f(.04, 800); x.fillText('Iron Harbor', W - H * .04, b / 2); x.font = f(.028, 600); x.fillStyle = '#c9c4b8'; x.fillText(location.host.endsWith('github.io') ? location.host + location.pathname.replace(/\/$/, '') : '', W - H * .04, H - b / 2);
  },
  tip() { const e = $('clip'); e.hidden = !this.file; if (!this.file) return; e.textContent = Input.touch ? 'Share your best shot' : 'Press K to save your best shot as a video'; $('pclip').hidden = false; clearTimeout(this.tt); this.tt = setTimeout(() => e.hidden = true, 16000); },
  async save() {
    const f = this.file; if (!f) return; $('clip').hidden = true; if (Input.touch && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: 'Iron Harbor', text: 'My best shot in Iron Harbor' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); if (Game.state === 'play') Net.say('Video saved to your downloads');
  },
  bind() { $('clip').onclick = $('pclip').onclick = () => this.save(); addEventListener('keydown', e => { if (e.repeat || Keys.wait) return; if (this.on && e.code === 'Space') this.stop(); else if (e.code === 'KeyK' && !Keys.rev.KeyK && this.file && (Game.state === 'play' || Game.state === 'pause')) this.save(); }); }
};
