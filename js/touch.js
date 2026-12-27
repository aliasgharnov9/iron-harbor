// Phone controls: floating stick, drag to look (also while firing), buttons, gyroscope and light aim assist.
Object.assign(Input, { gx: 0, gy: 0, run: false, lock: false, lookOn: false, gyro: store.get('gyro', 'always'), gsens: +store.get('gsens', 1.2), assist: store.get('assist', '1') === '1' });
const coarse = () => matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
function setTouch(on) { if (Input.touch === on) return; Input.touch = on; document.body.classList.toggle('touch', on); $('alone').textContent = on ? 'Waiting for players. Tap pause to invite.' : 'Waiting for players. Press Esc to invite.'; if (Player.ammo.rifle) hudAmmo(); }
const buzz = ms => { if (Input.touch) try { navigator.vibrate?.(ms); } catch { } };

/* ---------- gyroscope ---------- */
const Gyro = {
  on: false, seen: false, last: 0, denied: false,
  // Must be called from a tap: iPhones only show the motion permission question then.
  async start() {
    if (this.on || Input.gyro === 'off' || !Input.touch) return; const D = window.DeviceMotionEvent; if (!D) return this.say('This browser has no motion sensor support.');
    try { if (typeof D.requestPermission === 'function' && await D.requestPermission() !== 'granted') { this.denied = true; return this.say('Motion access was refused. Close the browser completely, open the game again and choose Allow.'); } } catch { return this.say('Tap a gyroscope option to allow motion access.'); }
    if (this.on) return; this.on = true; this.denied = false; addEventListener('devicemotion', e => this.move(e)); setTimeout(() => { this.say(this.seen ? '' : 'No motion sensor data is arriving from this phone.'); }, 2500);
  },
  say(t) { $('gnote').textContent = t; },
  move(e) {
    const r = e.rotationRate; if (!r || r.alpha === null || !isFinite(r.alpha)) return; this.seen = true; const t = e.timeStamp || performance.now(), dt = Math.min((t - this.last) / 1000, .05); this.last = t; if (!(dt > 0) || Game.state !== 'play') return;
    if (Input.gyro === 'off' || (Input.gyro === 'aim' && !Input.ads)) return;
    // alpha and beta are degrees per second around the phone's own x and y axes; turn them to match how the screen is held
    const a = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), x = c * r.alpha - s * r.beta, y = s * r.alpha + c * r.beta, k = dt * Math.PI / 180;
    const soft = v => Math.abs(v) < .6 ? 0 : v - Math.sign(v) * .6; Input.gx += soft(y) * k; Input.gy += soft(x) * k; // ignores hand tremor below 0.6 degrees per second
  },
  apply() { const w = WEAPONS[Player.cur], k = Input.gsens * lerp(1, clamp(Player.sight() / 60, w.zoom ? .28 : .5, 1), Player.ads); if (Player.alive) { Player.yaw += Input.gx * k; Player.pitch = clamp(Player.pitch + Input.gy * k, -1.5, 1.5); } Input.gx = Input.gy = 0; }
};

/* ---------- aim assist: slows the view over a visible target and helps gently while aiming ---------- */
const Assist = {
  slow: 1,
  update(dt) {
    this.slow = 1; if (!Input.touch || !Input.assist || !Player.alive) return; const e = camera.position; let best = null, bd = .13; for (const n of Game.enemies) if (n.alive && n.used && !n.ally) {
      const y = n.pos.y + lerp(1.28, .8, n.crouch), x = n.pos.x - e.x, z = n.pos.z - e.z, h = Math.hypot(x, z); if (h > 45 || h < .5) continue; let dy = Math.atan2(-x, -z) - Player.yaw; dy = ((dy + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; const dp = Math.atan2(y - e.y, h) - Player.pitch, d = Math.hypot(dy, dp); if (d < bd && losClear(e, v3(n.pos.x, y, n.pos.z))) { bd = d; best = [dy, dp, h]; }
    } if (!best) return; const near = 1 - bd / .13; this.slow = lerp(1, .55, near); if (Input.ads || Input.fire) { const k = Math.min(1, dt * 3.2) * near; Player.yaw += best[0] * k; Player.pitch = clamp(Player.pitch + best[1] * k * .7, -1.5, 1.5); }
  }
};

/* ---------- full screen, sideways, screen stays on ---------- */
let wake = null;
async function goMobile() {
  if (!Input.touch) return; Gyro.start(); try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { } try { await screen.orientation.lock('landscape'); } catch { } try { wake = await navigator.wakeLock?.request('screen'); } catch { }
}
const sideways = () => !Input.touch || innerWidth >= innerHeight;

/* ---------- controls ---------- */
function bindTouch() {
  const T = $('touch'), stick = $('stick'), knob = $('knob'), R = 56; let jid = null, jx = 0, jy = 0; const looks = new Map();
  addEventListener('pointerdown', e => setTouch(e.pointerType !== 'mouse'), { capture: true, passive: true });
  const look = e => { const p = looks.get(e.pointerId); if (!p) return; const k = 2.5 * Assist.slow; Input.dx += (e.clientX - p[0]) * k; Input.dy += (e.clientY - p[1]) * k; p[0] = e.clientX; p[1] = e.clientY; };
  const rest = () => { jid = null; Input.mx = 0; Input.mz = Input.lock ? -1 : 0; Input.run = Input.lock; stick.style.transform = ''; knob.style.transform = ''; stick.classList.remove('on'); };
  Input.release = () => { Input.lock = false; rest(); looks.clear(); Input.fire = Input.ads = false; Input.gx = Input.gy = 0; };
  T.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return; e.preventDefault(); try { T.setPointerCapture(e.pointerId); } catch { }
    if (e.clientX < innerWidth * .42 && jid === null) { Input.lock = false; jid = e.pointerId; const b = stick.getBoundingClientRect(), m = R + 14; jx = Math.max(m, e.clientX); jy = Math.min(innerHeight - m, e.clientY); stick.style.transform = `translate(${jx - b.left - b.width / 2}px,${jy - b.top - b.height / 2}px)`; stick.classList.add('on'); } else looks.set(e.pointerId, [e.clientX, e.clientY]);
  });
  T.addEventListener('pointermove', e => {
    if (e.pointerId === jid) { let x = e.clientX - jx, y = e.clientY - jy; const l = Math.hypot(x, y) || 1, c = Math.min(l, R), n = l < 7 ? 0 : c / R; Input.mx = x / l * n; Input.mz = y / l * n; Input.run = y < 0 && l > R * 1.12 && Math.abs(x) < -y * 1.2; Input.lock = Input.run && l > R * 2.1; stick.classList.toggle('run', Input.run); stick.classList.toggle('lock', Input.lock); knob.style.transform = `translate(${x / l * c}px,${y / l * c}px)`; } else look(e);
  });
  const up = e => { if (e.pointerId === jid) rest(); looks.delete(e.pointerId); }; for (const k of ['pointerup', 'pointercancel']) T.addEventListener(k, up);
  // every button on the right can also be dragged to turn the view, so one thumb can fire and aim together
  const btn = (id, down, release, drag = true) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { } b.classList.add('hit'); if (drag) looks.set(e.pointerId, [e.clientX, e.clientY]); down(); }); b.addEventListener('pointermove', e => { e.stopPropagation(); look(e); }); const end = e => { e.stopPropagation(); b.classList.remove('hit'); looks.delete(e.pointerId); release?.(); }; b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); };
  let held = 0; const fire = () => { held++; Input.fire = true; buzz(8); }, stop = () => { held = Math.max(0, held - 1); if (!held) Input.fire = false; }; btn('tfire', fire, stop); btn('tfire2', fire, stop); btn('tads', () => { (WEAPONS[Player.cur].zoom || WEAPONS[Player.cur].melee) && !Player.gOn ? Player.aim(true) : Input.ads = !Input.ads; }); btn('tjump', () => { KEY.Space = true; }, () => { KEY.Space = false; }); btn('tcrouch', () => { Player.crouch = !Player.crouch; Input.lock = false; if (jid === null) rest(); });
  btn('trel', () => Player.reload()); btn('tnade', () => Player.pickNade()); btn('tradio', () => Radio.use(), null, false); btn('tpause', () => Game.pause(), null, false); btn('tgyro', () => setGyro(Input.gyro === 'off' ? store.get('gyroOn', 'always') : 'off', true), null, false);
  for (const k of ['prim', 'sec', 'knife']) { const b = document.createElement('button'), n = document.createElement('span'), a = document.createElement('b'); b.id = 'slot-' + k; b.append(n, a); $('slots').append(b); btn(b.id, () => Player.switchTo(k === 'knife' ? k : Player[k]), null, false); } $('tbuy').onclick = () => Buy.show();
  // settings
  $('gyro').value = Input.gyro; $('gyro').onchange = e => setGyro(e.target.value); $('gsens').value = Input.gsens; $('gsens').oninput = e => { Input.gsens = +e.target.value; store.set('gsens', Input.gsens); }; $('assist').checked = Input.assist; $('assist').onchange = e => { Input.assist = e.target.checked; store.set('assist', Input.assist ? '1' : '0'); };
  setGyro(Input.gyro); document.addEventListener('visibilitychange', () => { if (!document.hidden && Input.touch && Game.state !== 'menu') navigator.wakeLock?.request('screen').then(w => wake = w, () => { }); });
}
function setGyro(v, tell) { if (!['off', 'aim', 'always'].includes(v)) v = 'always'; Input.gyro = v; Input.gx = Input.gy = 0; store.set('gyro', v); if (v !== 'off') store.set('gyroOn', v); $('gyro').value = v; $('tgyro').classList.toggle('lit', v !== 'off'); $('tgyro').setAttribute('aria-pressed', v !== 'off'); if (tell) $('hint').textContent = v === 'off' ? 'Gyroscope off' : v === 'aim' ? 'Gyroscope on while aiming' : 'Gyroscope on'; if (tell) setTimeout(hudAmmo, 1300); Gyro.start(); }
function touchHud() { // lights up what is active
  if (!Input.touch || !$('slots').children.length) return; const P = Player; $('tcrouch').classList.toggle('lit', P.crouch); $('tads').classList.toggle('lit', Input.ads); $('trel').classList.toggle('lit', !!P.rel); $('trel').classList.toggle('need', !P.rel && P.ammo[P.cur].mag <= WEAPONS[P.cur].mag * .25 && P.ammo[P.cur].res > 0); $('stick').classList.toggle('lock', Input.lock); $('tnade').lastElementChild.textContent = P.nades; $('tnade').classList.toggle('lit', P.gOn);
  for (const s of ['prim', 'sec', 'knife']) { const b = $('slot-' + s), k = s === 'knife' ? s : P[s]; b.hidden = !k; if (!k) continue; b.classList.toggle('lit', !P.gOn && k === (P.next || P.cur)); b.firstChild.textContent = s === 'knife' ? 'KNIFE' : WEAPONS[k].name; b.lastChild.textContent = s === 'knife' ? '' : P.ammo[k].mag + ' / ' + P.ammo[k].res; }
}
