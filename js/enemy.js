// Enemy soldiers: SDF-modelled skinned body, joint-position animation with IK, ragdoll deaths, tactical AI.
// The character faces +Z in local space; its left side is +X.
const J = ['pelvis', 'spine', 'neck', 'top', 'shL', 'elL', 'wrL', 'tiL', 'shR', 'elR', 'wrR', 'tiR', 'hiL', 'knL', 'anL', 'toL', 'hiR', 'knR', 'anR', 'toR'];
const BIND = { pelvis: [0, .935, 0], spine: [0, 1.10, -.005], neck: [0, 1.50, -.012], top: [0, 1.80, .02], shL: [.21, 1.428, -.025], elL: [.416, 1.23, -.019], wrL: [.588, 1.046, .081], tiL: [.646, .977, .111], hiL: [.088, .895, 0], knL: [.109, .497, .016], anL: [.117, .102, -.015], toL: [.151, .03, .15] };
for (const k of Object.keys(BIND)) if (k.endsWith('L')) BIND[k.slice(0, -1) + 'R'] = [-BIND[k][0], BIND[k][1], BIND[k][2]];
const BONES = [['pelvis', 'spine'], ['spine', 'neck'], ['neck', 'top'], ['shL', 'elL'], ['elL', 'wrL'], ['wrL', 'tiL'], ['shR', 'elR'], ['elR', 'wrR'], ['wrR', 'tiR'], ['hiL', 'knL'], ['knL', 'anL'], ['anL', 'toL'], ['hiR', 'knR'], ['knR', 'anR'], ['anR', 'toR']];
const BRAD = [.13, .15, .1, .055, .045, .035, .055, .045, .035, .08, .06, .045, .08, .06, .045], BV = {}; for (const k in BIND) BV[k] = v3(...BIND[k]);
const dlen = (a, b) => BV[a].distanceTo(BV[b]), LEN = { ua: dlen('shL', 'elL'), fa: dlen('elL', 'wrL'), th: dlen('hiL', 'knL'), sh: dlen('knL', 'anL') };

/* ---------- the soldiers: real scanned people from Microsoft Rocketbox, packed by tools/soldiers.js ---------- */
const AGENTS = {}, ARMY = ['army1', 'army2', 'army3'], FOES = ['foe1', 'foe2', 'foe3', 'foe4'], V = '?v=8';
async function agentGeo(name) {
  const b = await new Response((await get('chars/' + name + '.bin' + V)).body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(), [n, k] = new Uint32Array(b, 0, 2), g = new THREE.BufferGeometry(); let o = 8;
  const f = (T, c, nm, norm) => { const a = new T(b, o, n * c); o += a.byteLength; if (nm) g.setAttribute(nm, new THREE.BufferAttribute(a, c, norm)); return a; }, q = f(Int16Array, 4), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) P[i * 3 + c] = q[i * 4 + c] / 16000;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); f(Uint16Array, 2, 'uv', true); f(Int8Array, 4, 'normal', true); f(Uint8Array, 4, 'skinIndex', false); f(Uint8Array, 4, 'skinWeight', true); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o, k), 1)); g.boundingSphere = new THREE.Sphere(v3(0, .9, 0), 1.3); return g;
}
async function get(u) { for (let i = 0; ; i++) try { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r; } catch (e) { if (i > 2) throw e; await new Promise(r => setTimeout(r, 400 * (i + 1))); } }
async function picture(u, srgb, rep, half = coarse(), flip = true) { // half size on phones
  const bl = await (await get(u + V)).blob(); let im = await createImageBitmap(bl, { imageOrientation: flip ? 'flipY' : 'from-image', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); if (half && im.width > 600) { const i2 = await createImageBitmap(im, { resizeWidth: im.width >> 1, resizeHeight: im.height >> 1, resizeQuality: 'high' }); im.close(); im = i2; }
  const t = new THREE.Texture(im); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const agentMat = name => AGENTS[name].mat;
const ETYPES = {
  rifleman: { hp: 100, speed: 3.6, burst: [3, 6], rate: .115, dmg: 7, acc: 1, range: [9, 26], score: 100, look: 'foe1' },
  rusher: { hp: 85, speed: 5.4, burst: [4, 8], rate: .085, dmg: 5, acc: 1.5, range: [4, 12], score: 120, look: 'foe3' },
  heavy: { hp: 340, speed: 2.3, burst: [10, 18], rate: .095, dmg: 7, acc: 1.35, range: [7, 20], score: 300, look: 'foe4', heavy: true },
};
async function loadPeople() { await Promise.all([...ARMY, ...FOES].map(async k => { const [geo, map, normalMap] = await Promise.all([agentGeo(k), picture(`chars/${k}.webp`, true), picture(`chars/${k}_n.webp`)]); AGENTS[k] = { geo, map, normalMap }; })); }
function buildEnemies() {
  for (const k in AGENTS) { const A = AGENTS[k], m = A.mat = mat({ kind: 'soldier', color: 0xffffff, rough: .86, metal: 0, envMapIntensity: .7 }); m.map = A.map; m.normalMap = A.normalMap; m.vertexColors = false; m.normalScale.set(1.1, 1.1); }
  Enemy.shade = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
}

const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _a = v3(), _b = v3(), _c = v3(), UP = v3(0, 1, 0);
const basisQ = (x, y, out) => { const X = _a.copy(x).normalize(), Z = _b.crossVectors(X, y).normalize(), Y = _c.crossVectors(Z, X); return out.setFromRotationMatrix(_m4.makeBasis(X, Y, Z)); };
function ik(a, t, l1, l2, hint, mid) { // two-bone IK, returns the middle joint; clamps t
  const d = v3().subVectors(t, a); let L = d.length(); const mx = (l1 + l2) * .998; if (L > mx) { d.multiplyScalar(mx / L); t.copy(a).add(d); L = mx; } d.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0)), n = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(); return mid.copy(a).addScaledVector(d, x).addScaledVector(n, h);
}
// the hands as they were scanned: along the fingers, and out of the back of the hand
const _hand = [1, -1].map(s => basisQ(v3(s * .058, -.069, .030), v3(s * .76, .64, .02), new THREE.Quaternion()).invert());
const STICKS = [['shL', 'shR'], ['hiL', 'hiR'], ['shL', 'hiL'], ['shR', 'hiR'], ['shL', 'hiR'], ['shR', 'hiL'], ['neck', 'shL'], ['neck', 'shR'], ['neck', 'pelvis'], ['pelvis', 'hiL'], ['pelvis', 'hiR'], ['spine', 'pelvis'], ['spine', 'neck'], ['neck', 'top'], ['shL', 'elL'], ['elL', 'wrL'], ['shR', 'elR'], ['elR', 'wrR'], ['wrL', 'tiL'], ['wrR', 'tiR'], ['hiL', 'knL'], ['knL', 'anL'], ['hiR', 'knR'], ['knR', 'anR'], ['anL', 'toL'], ['anR', 'toR'], ['knL', 'toL'], ['knR', 'toR']].map(([a, b]) => [a, b, dlen(a, b), 0]);
for (const [a, b, d] of [['top', 'shL', .3], ['top', 'shR', .3], ['hiL', 'anL', .5], ['hiR', 'anR', .5], ['shL', 'wrL', .25], ['shR', 'wrR', .25], ['knL', 'knR', .15], ['elL', 'hiL', .16], ['elR', 'hiR', .16], ['elL', 'elR', .34], ['anL', 'anR', .13], ['shL', 'knL', .5], ['shR', 'knR', .5]]) STICKS.push([a, b, d, 1]);
const RADJ = { top: .11, neck: .1, shL: .1, shR: .1, spine: .13, pelvis: .13, hiL: .11, hiR: .11 };

// A bright line around every enemy, about three pixels wide at any distance. Walls still hide it.
const Hull = {
  mat: null, colors: { red: [2.1, .10, .08], yellow: [2.6, 2.1, .05], purple: [1.9, .15, 3], off: [0, 0, 0] },
  init() { const m = this.mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n mvPosition.xyz-=normalize(transformedNormal)*clamp(-mvPosition.z*.0027/projectionMatrix[1][1],.002,.05); gl_Position=projectionMatrix*mvPosition; vec4 bk=projectionMatrix*(mvPosition-vec4(0.,0.,.35,0.)); gl_Position.z=bk.z/bk.w*gl_Position.w;'); }; this.set(store.get('line', 'red')); },
  set(k) { if (!this.colors[k]) k = 'red'; this.name = k; this.mat.color.setRGB(...this.colors[k]); this.mat.visible = k !== 'off'; }
};
class Enemy {
  constructor(heavy) {
    this.root = new THREE.Group(); scene.add(this.root); this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }); this.agent = heavy ? 'foe4' : 'foe1'; const g = AGENTS[this.agent].geo; this.heavy = heavy;
    this.mesh = new THREE.SkinnedMesh(g, agentMat(this.agent)); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.bones.forEach(b => this.mesh.add(b)); const inv = BONES.map(([a]) => new THREE.Matrix4().makeTranslation(...BIND[a].map(x => -x)));
    this.mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4()); this.root.add(this.mesh); this.hull = new THREE.SkinnedMesh(g, Hull.mat); this.hull.frustumCulled = false; this.hull.bind(this.mesh.skeleton, new THREE.Matrix4()); this.root.add(this.hull); this.shade = new THREE.SkinnedMesh(g, Enemy.shade); this.shade.frustumCulled = false; this.shade.castShadow = true; this.shade.bind(this.mesh.skeleton, new THREE.Matrix4()); this.root.add(this.shade); this.gun = VM.simpleRifle.clone(); this.gun.scale.setScalar(1.12); this.root.add(this.gun);
    this.j = {}; for (const k of J) this.j[k] = v3(); this.w = {}; for (const k of J) this.w[k] = v3(); this.alive = false; this.used = false; this.root.visible = false;
  }
  dress(look) { const A = AGENTS[look]; this.agent = look; this.mesh.material = A.mat; this.mesh.geometry = this.hull.geometry = this.shade.geometry = A.geo; }
  detail() { // nothing at all when off screen
    const c = this.rag ? this.rag.p.pelvis : this.root.position, d = v3().subVectors(c, camera.position), l = d.length(); _a.set(0, 0, -1).applyQuaternion(camera.quaternion); const seen = l < 4 || d.dot(_a) > l * .28; this.mesh.visible = seen;
  }
  spawn(type, p) {
    const T = this.T = ETYPES[type]; this.type = type; this.hull.visible = true; this.dress(type === 'rifleman' ? pick(FOES) : T.look); this.hp = T.hp * (1 + (Game.wave - 1) * .04); this.pos = p.clone(); this.yaw = Math.random() * 6.28; this.used = this.alive = true; this.root.visible = true; this.root.scale.setScalar(type === 'heavy' ? 1.08 : rand(.97, 1.03));
    Object.assign(this, { ph: rand(0, 6), spd: 0, vx: 0, vz: 0, crouch: 0, wantCrouch: 0, aim: 0, pitch: 0, path: null, pi: 0, state: 'move', t: rand(0, .4), fire: 0, burst: 0, seen: 0, lastSeen: 9, recoil: 0, hurt: 0, rag: null, dead: 0, step: 0, los: false, losT: rand(0, .2), flash: 0, stag: 0 });
    this.gun.visible = true; this.gun.position.set(0, 0, 0); this.gun.scale.setScalar(1.12); this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw, 0);
  }
  /* ---- animation: produce joint positions, then orient flat bones from them ---- */
  pose(dt) {
    const j = this.j, c = this.crouch, s = this.spd, run = clamp(s / 5), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), lx = this.vx * cy - this.vz * sy, lz = this.vx * sy + this.vz * cy, l = Math.hypot(lx, lz) || 1, mx = lx / l, mz = lz / l, mv = clamp(s / 1.2);
    const D = .60 - .19 * run, rate = s > .1 ? Math.max(4.8 + s * 1.05, s * D * 6.283 / 1.10) : 0; this.ph += dt * rate; const ph = this.ph, A = rate ? Math.min(.56, s * D * 3.1416 / rate) * mv : 0, V = this.lv ||= v3(), ax = this.la ||= v3(); /* D = part of a step the foot is planted; the step is as long as the ground covered, so feet do not slide */ if (dt > 0) { ax.x = damp(ax.x, clamp((this.vx - V.x) / dt, -14, 14), 6, dt); ax.z = damp(ax.z, clamp((this.vz - V.z) / dt, -14, 14), 6, dt); } V.set(this.vx, 0, this.vz); const alx = (ax.x * cy - ax.z * sy) * .014, alz = (ax.x * sy + ax.z * cy) * .014, hipY = clamp(mz >= -.2 ? mx : -mx, -1, 1) * .55 * mv + Math.sin(ph) * .14 * mv, t = Game.time, br = Math.sin(t * 1.7 + this.ph) * .004, aim = this.aim, bob = (.5 - .5 * Math.cos(2 * ph - 6.283 * D)) * (.022 + .030 * run) * mv, hurt = this.hurt;
    const py = .912 - .38 * c - .045 * run - .02 + bob; j.pelvis.set(-Math.sin(ph) * .022 * mv * (1 - run * .5) + Math.sin(t * .6 + (this.seed ??= rand(0, 6.28))) * .012 * (1 - mv), py, -.03 * c); const lean = .07 + run * .20 * (mz > .3 ? 1 : .3) + c * .10 - hurt * .10, F = this.fl ||= v3(), tw = -.42 * aim - .1 + F.x * .5 - Math.sin(ph) * .10 * mv, up = v3(-Math.sin(ph) * .018 * mv + F.x * .55 + alx + mx * .06 * run, Math.cos(lean), Math.sin(lean) + F.z * .6 + alz); up.normalize(); F.multiplyScalar(Math.exp(-7 * dt));
    j.spine.copy(j.pelvis).addScaledVector(up, .165); j.neck.copy(j.spine).addScaledVector(up, .40 + br); const X = v3(Math.cos(tw), 0, -Math.sin(tw)); X.addScaledVector(up, -X.dot(up)).normalize(); const Z = v3().crossVectors(X, up);
    for (const L of [1, -1]) {
      const k = L > 0 ? 'L' : 'R', hp = v3(L * .088 * Math.cos(hipY), -.04 + L * Math.sin(ph) * .012 * mv, -L * .088 * Math.sin(hipY)), f = ph + (L > 0 ? 0 : Math.PI); j['hi' + k].copy(j.pelvis).add(hp); j['sh' + k].copy(j.neck).addScaledVector(X, L * .200).addScaledVector(up, -.072);
      const st = L > 0 ? .17 + .16 * c : -.17 - .20 * c, u = ((f / 6.283) % 1 + 1) % 1, on = u < D, w = on ? u / D : (u - D) / (1 - D), sw = w * w * (3 - 2 * w), swing = on ? A * (1 - 2 * w) : A * (2 * sw - 1), roll = (on ? smooth(.62, 1, w) * .5 : (1 - smooth(0, .5, w)) * .5) * mv, lift = (on ? roll * .10 : Math.sin(w * 3.1416) * (.07 + .22 * run) * (1.25 - .5 * w) + roll * .10) * mv, an = j['an' + k].set(L * (.13 + .03 * c) + mx * swing, .10 + lift + (L < 0 ? .06 * c * (1 - mv) : 0), st * (1 - mv) + mz * swing);
      ik(j['hi' + k], an, LEN.th, LEN.sh, v3(L * .22 + Math.sin(hipY), .1, Math.cos(hipY)), j['kn' + k]); const tp = roll * 1.7 + (on ? 0 : Math.sin(w * 3.1416) * .75 * run - smooth(.7, 1, w) * .22) * mv + (L < 0 ? .5 * c * (1 - mv) : 0); j['to' + k].set(an.x + L * .03 + Math.sin(hipY) * .15 * Math.cos(tp), an.y - .065 - Math.sin(tp) * .12, an.z + Math.cos(tp) * Math.cos(hipY) * .17);
    }
    // weapon: shouldered when aiming, carried low otherwise
    const pit = this.pitch * aim - .55 * (1 - aim) + this.recoil * .05, yw = lerp(-.75, 0, aim) * -1, G = this.gun; G.position.copy(j.neck).addScaledVector(v3(lerp(-.02, -.115, aim), 0, 0), 1); G.position.y += lerp(-.33, -.085, aim) + Math.sin(ph * 2 - 1) * (.007 + .010 * run) * mv + br * 1.4; G.position.x += Math.sin(ph - .6) * .012 * mv; G.position.z += lerp(.20, .285, aim) - this.recoil * .035; if (hurt > 0) G.position.y -= hurt * .1;
    G.rotation.set(pit, Math.PI + yw, lerp(.35, 0, aim), 'YXZ'); G.updateMatrix(); const at = (x, y, z) => v3(x, y, z).applyMatrix4(G.matrix);
    j.wrR.copy(at(.015, -.072, .085)); j.wrL.copy(at(...(this.hold || [-.036, -.024, -.18]))); ik(j.shR, j.wrR, LEN.ua, LEN.fa, v3(-.75, -1, -.2), j.elR); ik(j.shL, j.wrL, LEN.ua, LEN.fa, v3(.55, -1, 0), j.elL); j.tiR.copy(j.wrR).add(at(0, -.05, .0).sub(at(.015, -.072, .085)).setLength(.1)); j.tiL.copy(j.wrL).add(at(.0, .035, -.32).sub(at(-.02, -.012, -.23)).setLength(.1));
    j.top.copy(j.neck).add(v3(-.03 * aim, .28 * Math.cos(.05 + .1 * aim), .02 + .04 * aim)); this.grip = G.quaternion; this.orient(X, up, v3(Math.cos(hipY), 0, -Math.sin(hipY)), aim);
  }
  orient(X, up, face, aim = 0) {
    const j = this.j, qC = basisQ(X, up, new THREE.Quaternion()), qP = basisQ(v3().subVectors(j.hiL, j.hiR), up, new THREE.Quaternion()), qH = face ? new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.pitch * .8 * aim + .04, 0, -.10 * aim)) : null, Q = [];
    BONES.forEach(([a, b], i) => {
      const par = i === 0 ? null : i < 3 ? qC : (i === 3 || i === 6) ? qC : (i === 9 || i === 12) ? qP : Q[i - 1]; let q = new THREE.Quaternion(); if (i === 0) q.copy(qP); else if (i === 1) q.copy(qC); else if (i === 2 && qH) q.copy(qH); else { _a.copy(BV[b]).sub(BV[a]).normalize().applyQuaternion(par); _b.copy(j[b]).sub(j[a]).normalize(); q.setFromUnitVectors(_a, _b).multiply(par); }
      if (face && (i === 5 || i === 8)) { // closed hands turn with the gun: right on the pistol grip, left under the barrel
        const L = i === 5, P = WEAPONS[this.wpn]?.pist, F = L ? v3(P ? .3 : .42, .15, -1) : v3(-.12, -.10, -1), S = L ? (P ? v3(-1, -.35, 0) : v3(-.55, -1, -.1)) : v3(1, .1, 0); F.applyQuaternion(this.grip); S.applyQuaternion(this.grip); q.copy(basisQ(F, S, new THREE.Quaternion())).multiply(_hand[L ? 0 : 1]);
      }
      Q[i] = q; this.bones[i].matrix.compose(j[a], q, _c.set(1, 1, 1)); this.bones[i].matrixWorldNeedsUpdate = true;
    });
  }
  world() { this.root.updateMatrixWorld(true); for (const k of J) this.w[k].copy(this.j[k]).applyMatrix4(this.root.matrixWorld); }
  muzzle() { return v3(0, .044, -.68).applyMatrix4(this.gun.matrixWorld); }

  /* ---- ragdoll ---- */
  die(dir, force, head) {
    this.alive = false; this.hull.visible = false; this.dead = 0; if (force < 9) force *= .5; this.world(); const r = this.rag = { p: {}, o: {}, still: 0 }, s = this.root.scale.x; for (const k of J) { const p = r.p[k] = this.w[k].clone(), hi = p.y / 1.8, f = force * (head ? (k === 'top' || k === 'neck' ? 1.6 : .35) : .35 + hi * .75); r.o[k] = p.clone().sub(v3(this.vx * .016 + dir.x * f * .016 + rand(-.004, .004), Math.max(dir.y, -.1) * f * .010, this.vz * .016 + dir.z * f * .016 + rand(-.004, .004))); } r.s = s;
    const m = this.gun.matrixWorld.clone(); this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0); this.root.scale.setScalar(1); this.root.updateMatrixWorld(true); m.decompose(this.gun.position, this.gun.quaternion, this.gun.scale); r.gv = v3(dir.x * 1.2 + rand(-.5, .5), 1.6, dir.z * 1.2 + rand(-.5, .5)); r.gw = rand(-3, 3); r.acc = 0; this.ragStep(.016);
  }
  ragStep(dt) {
    const r = this.rag; r.acc = Math.min(r.acc + dt, .05); let mvd = 0;
    while (r.acc >= 1 / 60) {
      r.acc -= 1 / 60; if (r.still > 40) break; mvd = 0; r.n = (r.n || 0) + 1; const limp = r.n < 26 ? .10 * (1 - r.n / 26) : 0; if (limp) for (const [a, b] of [['neck', 'pelvis'], ['hiL', 'anL'], ['hiR', 'anR']]) { const A = r.p[a], C = r.p[b], mx = (A.x - C.x) * limp, mz = (A.z - C.z) * limp; r.o[a].y -= .0045 * limp * 10; A.x -= mx * .5; A.z -= mz * .5; } // the legs give way first
      for (const k of J) { const p = r.p[k], o = r.o[k], vx = (p.x - o.x) * .985, vy = (p.y - o.y) * .985, vz = (p.z - o.z) * .985; o.copy(p); p.x += vx; p.y += vy - 9.8 / 3600; p.z += vz; mvd = Math.max(mvd, Math.abs(vx) + Math.abs(vy) + Math.abs(vz)); }
      for (let it = 0; it < 9; it++) {
        for (const [a, b, d0, mn] of STICKS) { const A = r.p[a], C = r.p[b], dx = C.x - A.x, dy = C.y - A.y, dz = C.z - A.z, L = Math.hypot(dx, dy, dz) || 1e-5, d = d0 * r.s; if (mn && L > d) continue; const f = (L - d) / L * .5; A.x += dx * f; A.y += dy * f; A.z += dz * f; C.x -= dx * f; C.y -= dy * f; C.z -= dz * f; }
        for (const k of J) { const p = r.p[k], o = r.o[k], R = RADJ[k] || .055; if (p.y < R) { p.y = R; o.x = lerp(o.x, p.x, .35); o.z = lerp(o.z, p.z, .35); } if (it % 3 === 0) for (const b of boxes) { if (b.off || p.x < b.x0 - R || p.x > b.x1 + R || p.z < b.z0 - R || p.z > b.z1 + R || p.y > b.y1 + R || p.y < b.y0 - R) continue; const e = [p.x - b.x0 + R, b.x1 + R - p.x, p.z - b.z0 + R, b.z1 + R - p.z, b.y1 + R - p.y], m = Math.min(...e); if (m === e[4]) p.y += m; else if (m === e[0]) p.x -= m; else if (m === e[1]) p.x += m; else if (m === e[2]) p.z -= m; else p.z += m; } }
      }
      r.still = mvd < .003 ? r.still + 1 : 0; if (this.dead > 5) r.still = 99;
    }
    for (const k of J) this.j[k].copy(r.p[k]); const j = this.j, up = v3().subVectors(j.neck, _a.copy(j.hiL).add(j.hiR).multiplyScalar(.5)).normalize(); this.orient(v3().subVectors(j.shL, j.shR), up.clone(), null);
    const G = this.gun; if (G.position.y > .05) { r.gv.y -= 9.8 * dt; G.position.addScaledVector(r.gv, dt); G.rotateX(r.gw * dt); G.rotateZ(r.gw * .6 * dt); if (G.position.y <= .05) { G.position.y = .05; const y = new THREE.Euler().setFromQuaternion(G.quaternion, 'YXZ').y; G.rotation.set(0, y, Math.PI / 2, 'YXZ'); Audio3.metal(G.position); } }
  }

  hitTest(o, d, max) { // ray vs body capsules
    let best = null; const t1 = v3(), w = this.w, cap = (a, b, r, part) => { const u = v3().subVectors(b, a), v = v3().subVectors(o, a), A = u.dot(u), B = u.dot(d), D = u.dot(v), E = d.dot(v), den = A - B * B; let sc = den < 1e-6 ? 0 : clamp((D - B * E) / den), t = B * sc - E; if (t < 0) return; t1.copy(o).addScaledVector(d, t); sc = clamp(v3().subVectors(t1, a).dot(u) / A); const q = v3().copy(a).addScaledVector(u, sc); t = v3().subVectors(q, o).dot(d); if (t < 0) return; t1.copy(o).addScaledVector(d, t); const ds = t1.distanceTo(q); if (ds < r) { const T = t - Math.sqrt(r * r - ds * ds) * .8; if (T < max && (!best || T < best.t)) best = { t: T, part, e: this }; } };
    if (v3().subVectors(this.pos, o).cross(d).length() > 2.6) return null; const h = w.neck.clone().lerp(w.top, .3), k = this.root.scale.x; cap(h, w.top.clone().lerp(w.neck, .15), .125 * k, 'head'); cap(w.pelvis, w.neck.clone().lerp(w.spine, .12), .20 * k, 'torso'); for (const s of 'LR') { cap(w['hi' + s], w['kn' + s], .095, 'leg'); cap(w['kn' + s], w['an' + s], .075, 'leg'); cap(w['sh' + s], w['el' + s], .065, 'arm'); cap(w['el' + s], w['wr' + s], .055, 'arm'); } return best;
  }
  flinch(d, n) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = Math.min(.5, n * .009); (this.fl ||= v3()).x += (d.x * c - d.z * s) * k; this.fl.z += (d.x * s + d.z * c) * k; this.fl.clampLength(0, .6); }
  damage(n, dir, part, force = 4) {
    if (!this.alive) return false; this.flinch(dir, n); this.hp -= n; this.hurt = Math.min(1, this.hurt + n / 90); this.lastSeen = 0; if (this.hp <= 0) { this.die(dir, force, part === 'head'); Game.onKill(this, part); return true; } if (!this.heavy && n > 30 && Math.random() < .4) { this.stag = .28; this.burst = 0; } if (this.state === 'shoot' && Math.random() < .35) this.t = 0; return false;
  }

  /* ---- AI ---- */
  chooseSpot() {
    const T = this.T, P = Player.pos; let best = null, bs = -1e9; const eye = v3(P.x, P.y + Player.eye, P.z);
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, r = rand(T.range[0], T.range[1]), p = v3(P.x + Math.cos(a) * r, 0, P.z + Math.sin(a) * r); if (Math.abs(p.x) > 50 || Math.abs(p.z) > 50) continue; const ni = navI(p.x, p.z); if (nav[ni]) continue; const vis = losClear(v3(p.x, 1.5, p.z), eye), low = losClear(v3(p.x, .7, p.z), eye); let s = -this.pos.distanceTo(p) * .55 + rand(0, 5); if (vis) s += 14; if (vis && !low) s += 9; for (const e of Game.enemies) if (e !== this && e.alive && e.pos.distanceTo(p) < 4) s -= 9; if (s > bs) { bs = s; best = p; best.cover = vis && !low; } }
    return best || P.clone();
  }
  update(dt) {
    if (this.rag) { this.dead += dt; this.ragStep(dt); if (this.dead > 14) { this.root.position.y -= dt * .25; } if (this.dead > 17) { this.used = false; this.root.visible = false; } return; }
    const P = Player.pos, eye = v3(P.x, P.y + Player.eye - .12, P.z), T = this.T, me = v3(this.pos.x, 1.55 - .45 * this.crouch, this.pos.z), dist = Math.hypot(P.x - this.pos.x, P.z - this.pos.z); this.t -= dt; this.losT -= dt; this.lastSeen += dt; this.stag -= dt; this.recoil = damp(this.recoil, 0, 18, dt); this.hurt = damp(this.hurt, 0, 6, dt);
    if (this.losT <= 0) { this.losT = .18; this.los = Player.alive && dist < 60 && losClear(me, eye); } if (this.los) { this.lastSeen = 0; this.seen += dt; } else this.seen = Math.max(0, this.seen - dt * 2);
    let sp = 0, face = null;
    if (this.state === 'move') {
      if (!this.path) { if (Game.pathBudget-- > 0) { this.goal = Player.alive ? this.chooseSpot() : this.pos.clone().add(v3(rand(-8, 8), 0, rand(-8, 8))); this.path = findPath(this.pos, this.goal) || []; this.pi = 0; this.t = 7; } }
      else if (this.pi >= this.path.length || this.t < 0) { this.path = null; this.state = 'shoot'; this.t = rand(1.6, 3.8); this.wantCrouch = !this.goal.cover && Math.random() < .4 ? 1 : 0; if (this.type === 'rusher') this.t *= .6; }
      else { const w = this.path[this.pi], dx = w.x - this.pos.x, dz = w.z - this.pos.z, l = Math.hypot(dx, dz); if (l < .35) this.pi++; else { sp = T.speed * (this.los && this.type !== 'rusher' ? .72 : 1); const a = 1 - Math.exp(-7 * dt); this.vx = lerp(this.vx, dx / l * sp, a); this.vz = lerp(this.vz, dz / l * sp, a); if (!this.los) face = Math.atan2(this.vx, this.vz); } if (this.los && this.seen > .5 && dist < T.range[1] && Math.random() < dt * .5) { this.path = null; this.state = 'shoot'; this.t = rand(1, 2.4); this.wantCrouch = Math.random() < .35 ? 1 : 0; } } if (this.state === 'move') this.wantCrouch = 0;
    } else { if (this.t < 0 || (this.lastSeen > 1.6 && this.t < 2)) { this.state = 'move'; this.path = null; } }
    if (sp === 0 || this.stag > 0) { this.vx = damp(this.vx, 0, 9, dt); this.vz = damp(this.vz, 0, 9, dt); } this.spd = Math.hypot(this.vx, this.vz);
    for (const e of Game.enemies) if (e !== this && e.alive) { const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d = Math.hypot(dx, dz); if (d < .8 && d > .01) { this.pos.x += dx / d * dt * 1.5; this.pos.z += dz / d * dt * 1.5; } }
    this.pos.x += this.vx * dt; this.pos.z += this.vz * dt; for (const b of boxes) if (!b.off && b.y0 < 1.6 && b.y1 > .3) pushOut(this.pos, b, .3);
    if (face === null) face = Math.atan2(P.x - this.pos.x, P.z - this.pos.z); let dy = ((face - this.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; this.yaw += dy * (1 - Math.exp(-8 * dt)); this.crouch = damp(this.crouch, this.wantCrouch, 7, dt); const wa = this.los || this.lastSeen < 2.5 ? 1 : 0; this.aim = damp(this.aim, wa, 8, dt); this.pitch = damp(this.pitch, Math.atan2(eye.y - me.y, dist), 8, dt);
    // shooting
    this.fire -= dt; const react = this.type === 'rusher' ? .35 : .6;
    if (this.los && this.aim > .85 && Math.abs(dy) < .3 && this.seen > react && this.stag <= 0 && Player.alive && this.fire <= 0) { if (this.burst <= 0) this.burst = Math.floor(rand(...T.burst)); this.burst--; this.fire = this.burst <= 0 ? rand(.55, 1.4) * Math.max(.6, 1 - Game.wave * .03) : T.rate; this.shoot(eye, dist); }
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.pose(dt); this.world(); this.step += this.spd * dt; if (this.step > 1.55) { this.step = 0; Audio3.step(this.pos, .35, this.spd > 3); }
  }
  shoot(eye, dist) {
    this.recoil = 1; const m = this.muzzle(), mv = clamp(Player.speed / 6), sp = (.018 + .022 * mv + (this.spd > .5 ? .02 : 0) + Math.max(0, .03 - this.seen * .012)) * this.T.acc, d = eye.clone().sub(m).normalize(); d.x += (rand(-1, 1) + rand(-1, 1)) * sp * .7; d.y += (rand(-1, 1) + rand(-1, 1)) * sp * .6; d.z += (rand(-1, 1) + rand(-1, 1)) * sp * .7; d.normalize();
    FX.muzzle(m, d, .8, false); Audio3.shot('enemy', m, SHOTS[this.wpn] ? this.wpn : 'ak'); const h = rayWorld(m.x, m.y, m.z, d.x, d.y, d.z, 120), tw = h ? h.t : 120, hh = h && { p: h.p, n: v3(h.nx, h.ny, h.nz), mat: h.mat, box: h.box }; // player as a capsule
    const o = v3(Player.pos.x, Player.pos.y + .2, Player.pos.z), tca = (o.x - m.x) * d.x + (o.z - m.z) * d.z, hl = Math.hypot(d.x, d.z), T = tca / (hl * hl), cx = m.x + d.x * T - o.x, cz = m.z + d.z * T - o.z, y = m.y + d.y * T; if (T > 0 && T < tw && Math.hypot(cx, cz) < .30 && y > Player.pos.y && y < Player.pos.y + Player.eye + .15) { FX.tracer(m, m.clone().addScaledVector(d, T)); Player.hurt(this.T.dmg * rand(.8, 1.2), this.pos); return; }
    const e = m.clone().addScaledVector(d, tw); FX.tracer(m, e); if (hh) FX.impact(hh.p, hh.n, hh.mat, hh.box); if (T > 0 && T < tw && Math.hypot(cx, cz) < 1.6) Audio3.whiz(cx, cz);
  }
}
function pushOut(p, b, r) { // circle vs box in XZ
  const nx = clamp(p.x, b.x0, b.x1), nz = clamp(p.z, b.z0, b.z1), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d >= r) return false; if (d > 1e-5) { p.x = nx + dx / d * r; p.z = nz + dz / d * r; return true; }
  const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...e); if (m === e[0]) p.x = b.x0 - r; else if (m === e[1]) p.x = b.x1 + r; else if (m === e[2]) p.z = b.z0 - r; else p.z = b.z1 + r; return true;
}
