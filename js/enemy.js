// Enemy soldiers: SDF-modelled skinned body, joint-position animation with IK, ragdoll deaths, tactical AI.
// The character faces +Z in local space; its left side is +X.
const J = ['pelvis', 'spine', 'neck', 'top', 'shL', 'elL', 'wrL', 'tiL', 'shR', 'elR', 'wrR', 'tiR', 'hiL', 'knL', 'anL', 'toL', 'hiR', 'knR', 'anR', 'toR'];
const BIND = { pelvis: [0, .98, 0], spine: [0, 1.12, 0], neck: [0, 1.50, -.01], top: [0, 1.78, .0], shL: [.185, 1.43, -.01], elL: [.385, 1.225, -.02], wrL: [.565, 1.045, 0], tiL: [.635, .975, .01], hiL: [.095, .94, 0], knL: [.11, .52, .015], anL: [.12, .10, -.02], toL: [.135, .035, .16] };
for (const k of Object.keys(BIND)) if (k.endsWith('L')) BIND[k.slice(0, -1) + 'R'] = [-BIND[k][0], BIND[k][1], BIND[k][2]];
const BONES = [['pelvis', 'spine'], ['spine', 'neck'], ['neck', 'top'], ['shL', 'elL'], ['elL', 'wrL'], ['wrL', 'tiL'], ['shR', 'elR'], ['elR', 'wrR'], ['wrR', 'tiR'], ['hiL', 'knL'], ['knL', 'anL'], ['anL', 'toL'], ['hiR', 'knR'], ['knR', 'anR'], ['anR', 'toR']];
const BRAD = [.13, .15, .1, .055, .045, .035, .055, .045, .035, .08, .06, .045, .08, .06, .045], BV = {}; for (const k in BIND) BV[k] = v3(...BIND[k]);
const dlen = (a, b) => BV[a].distanceTo(BV[b]), LEN = { ua: dlen('shL', 'elL'), fa: dlen('elL', 'wrL'), th: dlen('hiL', 'knL'), sh: dlen('knL', 'anL') };

const SKIN = [{ c: 0x4a4d3c, r: .95, camo: 1 }, { c: 0x4c4d42, r: .9 }, { c: 0x2a2a2c, r: .72, weave: .5 }, { c: 0x55584a, r: .62, weave: .25 }, { c: 0x34332f, r: .95 }, { c: 0x3a1a06, r: .06, weave: 0 }, { c: 0x5d5d4e, r: .85 }];
function soldierGeometry(heavy) {
  const s = new SDF(), b = BIND; // helmet first so it can be carved
  s.ell([0, 1.688, -.006], [.122, .108, .142], 3, .001, 2); s.cut([0, 1.56, .10], [.2, .105, .095], .01); s.cut([0, 1.50, 0], [.2, .10, .2], .01); s.ell([0, 1.655, .0], [.088, .10, .10], 4, .001, 2);
  s.box([0, 1.735, .128], [.022, .022, .012], .004, 2, .003, 2); for (const q of [1, -1]) { s.box([q * .118, 1.695, -.01], [.008, .012, .05], .004, 2, .003, 2); s.box([q * .105, 1.628, .0], [.022, .040, .030], .014, 2, .004, 2); }
  s.ell([0, 1.61, .035], [.074, .085, .078], 4, .02, 2); s.box([0, 1.658, .094], [.076, .034, .022], .018, 2, .004, 2); s.box([0, 1.658, .106], [.066, .025, .020], .018, 5, .001, 2);
  s.box([0, 1.578, .100], [.038, .034, .028], .016, 1, .012, 2); for (const q of [1, -1]) s.cap([q * .040, 1.568, .095], [q * .070, 1.560, .115], .025, .025, 2, .004, 2);
  s.cap([0, 1.42, -.01], [0, 1.56, .0], .062, .06, 4, .02); s.ell([0, 1.475, .0], [.105, .042, .095], 0, .02);
  s.ell([0, 1.28, -.002], [.172, .23, .112], 0, .03); s.ell([0, 1.08, 0], [.148, .14, .108], 0, .05); s.ell([0, .97, -.005], [.158, .11, .118], 0, .05); s.cap(b.shL, b.shR, .066, .066, 0, .05);
  for (const L of [1, -1]) {
    const k = L > 0 ? 'L' : 'R', p = n => b[n + k], m = (x, y, z) => [L * x, y, z];
    s.cap(p('hi'), p('kn'), .088, .066, 0, .04); s.cap(p('kn'), m(.115, .2, -.012), .068, .066, 0, .02); s.ell(m(.115, .215, -.012), [.075, .055, .076], 0, .03);
    s.cap(m(.117, .22, -.018), m(.12, .09, -.02), .052, .050, 2, .006); s.cap(m(.118, .055, -.055), m(.134, .045, .130), .043, .040, 2, .02); s.box(m(.127, .014, .035), [.047, .014, .140], .012, 2, .003); s.cap(m(.12, .09, -.01), m(.13, .06, .09), .046, .038, 2, .02);
    s.box(m(.112, .515, .072), [.05, .068, .020], .018, 1, .006, L > 0 ? 10 : 13); s.box(m(.112, .515, .088), [.034, .046, .010], .009, 2, .004, L > 0 ? 10 : 13); s.box(m(.11, .515, .0), [.074, .014, .072], .02, 1, .004);
    s.cap(p('sh'), p('el'), .064, .054, 0, .03); s.cap(p('el'), p('wr'), .055, .042, 0, .02); s.box(m(.392, 1.212, -.052), [.035, .045, .016], .014, 1, .006, L > 0 ? 4 : 7, [0, 0, L * .75]);
    s.cap(p('wr'), p('ti'), .036, .034, 2, .008); s.ell(m(.628, .985, .01), [.040, .045, .046], 2, .015); s.cap(m(.59, 1.03, .03), m(.625, 1.0, .055), .014, .012, 2, .01);
    s.box(m(.118, 1.40, .01), [.030, .075, .112], .02, 1, .01, 1); // straps
  }
  s.box([0, 1.02, 0], [.166, .024, .124], .022, 1, .006, 0); s.box([.175, .99, .02], [.030, .065, .050], .010, 1, .004, 0); s.box([.12, .985, -.12], [.055, .06, .030], .010, 1, .004, 0); s.box([-.06, .99, -.125], [.05, .055, .028], .010, 1, .004, 0);
  s.box([-.195, .80, .01], [.026, .085, .045], .010, 2, .004, 12); s.box([-.185, .80, .01], [.012, .012, .085], .006, 1, .003, 12); // holster
  s.box([0, 1.265, .100], [.138, .160, .024], .016, 1, .006, 1); s.box([0, 1.265, -.108], [.140, .165, .024], .016, 1, .006, 1); s.box([0, 1.20, 0], [.178, .070, .112], .03, 1, .008, 1);
  for (const x of [-.088, 0, .088]) { s.box([x, 1.165, .143], [.036, .062, .020], .008, 1, .003, 1); s.box([x, 1.215, .150], [.037, .020, .018], .006, 6, .002, 1); }
  s.box([.085, 1.335, .135], [.030, .048, .018], .007, 2, .003, 1); s.cap([.105, 1.38, .135], [.125, 1.60, .115], .005, .004, 2, .002, 1); s.box([-.06, 1.355, .130], [.045, .022, .008], .004, 6, .002, 1);
  s.box([0, 1.31, -.175], [.118, .135, .050], .03, 1, .006, 1); s.box([0, 1.255, -.232], [.082, .07, .016], .014, 1, .004, 1); s.cap([-.10, 1.45, -.19], [.10, 1.45, -.19], .034, .034, 0, .004, 1);
  if (heavy) { for (const q of [1, -1]) { const B1 = q > 0 ? 3 : 6; s.box([q * .245, 1.405, -.01], [.055, .078, .078], .025, 3, .004, B1, [0, 0, q * .5]); s.box([q * .115, .74, .078], [.066, .115, .016], .015, 3, .004, q > 0 ? 9 : 12); s.box([q * .118, .33, .062], [.052, .115, .016], .015, 3, .004, q > 0 ? 10 : 13); } s.box([0, 1.275, .15], [.125, .135, .026], .022, 3, .004, 1); s.box([0, 1.50, .085], [.095, .045, .02], .018, 3, .004, 1); s.box([0, .93, .115], [.07, .085, .014], .013, 3, .004, 0); }
  s.fold = .011; s.foldScale = 15;
  const g = s.mesh([-.76, -.02, -.32], [.76, 1.86, .26], .0125, SKIN), P = g.attributes.position, n = P.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), fx = g.userData.bone, q = v3(), ab = v3(), ap = v3();
  for (let i = 0; i < n; i++) {
    if (fx[i] >= 0) { si[i * 4] = fx[i]; sw[i * 4] = 1; continue; } q.fromBufferAttribute(P, i);
    const d = BONES.map(([a, c], j) => { ab.copy(BV[c]).sub(BV[a]); ap.copy(q).sub(BV[a]); const t = clamp(ap.dot(ab) / ab.lengthSq()); return [ap.addScaledVector(ab, -t).length() / BRAD[j], j]; }).sort((a, c) => a[0] - c[0]).slice(0, 4), m = d[0][0]; let W = 0; const w = d.map(x => { const e = Math.exp(-(x[0] - m) / .20); W += e; return e; });
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = d[k][1]; sw[i * 4 + k] = w[k] / W; }
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g;
}
const ETYPES = {
  rifleman: { hp: 100, speed: 3.6, burst: [3, 6], rate: .115, dmg: 7, acc: 1, range: [9, 26], score: 100, cam: [0xd0402c, 0x8a2218, 0xf07a52], gear: 0xffffff },
  rusher: { hp: 85, speed: 5.4, burst: [4, 8], rate: .085, dmg: 5, acc: 1.5, range: [4, 12], score: 120, cam: [0xe89a1c, 0xa85e10, 0xffd060], gear: 0xb0b4c0 },
  heavy: { hp: 340, speed: 2.3, burst: [10, 18], rate: .095, dmg: 7, acc: 1.35, range: [7, 20], score: 300, cam: [0x8a3fb0, 0x54206e, 0xc07ae0], gear: 0x9a8a78, heavy: true },
};
const EG = {}; async function buildEnemies(step) { EG.std = soldierGeometry(false); await step(); EG.heavy = soldierGeometry(true); await step(); for (const k in ETYPES) ETYPES[k].mat = bodyMat(ETYPES[k].cam, ETYPES[k].gear); }

const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _a = v3(), _b = v3(), _c = v3(), UP = v3(0, 1, 0);
const basisQ = (x, y, out) => { const X = _a.copy(x).normalize(), Z = _b.crossVectors(X, y).normalize(), Y = _c.crossVectors(Z, X); return out.setFromRotationMatrix(_m4.makeBasis(X, Y, Z)); };
function ik(a, t, l1, l2, hint, mid) { // two-bone IK, returns the middle joint; clamps t
  const d = v3().subVectors(t, a); let L = d.length(); const mx = (l1 + l2) * .998; if (L > mx) { d.multiplyScalar(mx / L); t.copy(a).add(d); L = mx; } d.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0)), n = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(); return mid.copy(a).addScaledVector(d, x).addScaledVector(n, h);
}
const STICKS = [['shL', 'shR'], ['hiL', 'hiR'], ['shL', 'hiL'], ['shR', 'hiR'], ['shL', 'hiR'], ['shR', 'hiL'], ['neck', 'shL'], ['neck', 'shR'], ['neck', 'pelvis'], ['pelvis', 'hiL'], ['pelvis', 'hiR'], ['spine', 'pelvis'], ['spine', 'neck'], ['neck', 'top'], ['shL', 'elL'], ['elL', 'wrL'], ['shR', 'elR'], ['elR', 'wrR'], ['wrL', 'tiL'], ['wrR', 'tiR'], ['hiL', 'knL'], ['knL', 'anL'], ['hiR', 'knR'], ['knR', 'anR'], ['anL', 'toL'], ['anR', 'toR'], ['knL', 'toL'], ['knR', 'toR']].map(([a, b]) => [a, b, dlen(a, b), 0]);
for (const [a, b, d] of [['top', 'shL', .3], ['top', 'shR', .3], ['hiL', 'anL', .5], ['hiR', 'anR', .5], ['shL', 'wrL', .25], ['shR', 'wrR', .25], ['knL', 'knR', .15], ['elL', 'hiL', .16], ['elR', 'hiR', .16], ['elL', 'elR', .34], ['anL', 'anR', .13], ['shL', 'knL', .5], ['shR', 'knR', .5]]) STICKS.push([a, b, d, 1]);
const RADJ = { top: .11, neck: .1, shL: .1, shR: .1, spine: .13, pelvis: .13, hiL: .11, hiR: .11 };

// A bright line around every enemy, about three pixels wide at any distance. Walls still hide it.
const Hull = {
  mat: null, colors: { red: [3, .12, .10], yellow: [2.6, 2.1, .05], purple: [1.9, .15, 3] },
  init() { const m = this.mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n mvPosition.xyz-=normalize(transformedNormal)*clamp(-mvPosition.z*.0078/projectionMatrix[1][1],.004,.07); gl_Position=projectionMatrix*mvPosition; vec4 bk=projectionMatrix*(mvPosition-vec4(0.,0.,.35,0.)); gl_Position.z=bk.z/bk.w*gl_Position.w;'); }; this.set(store.get('line', 'red')); },
  set(k) { if (!this.colors[k]) k = 'red'; this.name = k; this.mat.color.setRGB(...this.colors[k]); }
};
class Enemy {
  constructor(heavy) {
    this.root = new THREE.Group(); scene.add(this.root); this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }); const g = heavy ? EG.heavy : EG.std; this.heavy = heavy;
    this.mesh = new THREE.SkinnedMesh(g, ETYPES.rifleman.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.bones.forEach(b => this.mesh.add(b)); const inv = BONES.map(([a]) => new THREE.Matrix4().makeTranslation(...BIND[a].map(x => -x)));
    this.mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4()); this.root.add(this.mesh); this.hull = new THREE.SkinnedMesh(g, Hull.mat); this.hull.frustumCulled = false; this.hull.bind(this.mesh.skeleton, new THREE.Matrix4()); this.root.add(this.hull); this.gun = VM.simpleRifle.clone(); this.gun.scale.setScalar(1.12); this.root.add(this.gun);
    this.j = {}; for (const k of J) this.j[k] = v3(); this.w = {}; for (const k of J) this.w[k] = v3(); this.alive = false; this.used = false; this.root.visible = false;
  }
  spawn(type, p) {
    const T = this.T = ETYPES[type]; this.type = type; this.hull.visible = true; this.mesh.material = T.mat; this.hp = T.hp * (1 + (Game.wave - 1) * .04); this.pos = p.clone(); this.yaw = Math.random() * 6.28; this.used = this.alive = true; this.root.visible = true; this.root.scale.setScalar(type === 'heavy' ? 1.08 : rand(.97, 1.03));
    Object.assign(this, { ph: rand(0, 6), spd: 0, vx: 0, vz: 0, crouch: 0, wantCrouch: 0, aim: 0, pitch: 0, path: null, pi: 0, state: 'move', t: rand(0, .4), fire: 0, burst: 0, seen: 0, lastSeen: 9, recoil: 0, hurt: 0, rag: null, dead: 0, step: 0, los: false, losT: rand(0, .2), flash: 0, stag: 0 });
    this.gun.visible = true; this.gun.position.set(0, 0, 0); this.gun.scale.setScalar(1.12); this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw, 0);
  }
  /* ---- animation: produce joint positions, then orient flat bones from them ---- */
  pose(dt) {
    const j = this.j, c = this.crouch, s = this.spd, run = clamp(s / 5), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), lx = this.vx * cy - this.vz * sy, lz = this.vx * sy + this.vz * cy, l = Math.hypot(lx, lz) || 1, mx = lx / l, mz = lz / l, mv = clamp(s / 1.2);
    this.ph += dt * (s > .1 ? 3.2 + s * 1.45 : 0); const ph = this.ph, A = Math.min(.12 + s * .085, .46) * mv, t = Game.time, br = Math.sin(t * 1.7 + this.ph) * .004, aim = this.aim, bob = Math.abs(Math.sin(ph)) * .035 * mv, hurt = this.hurt;
    const py = .955 - .40 * c - .045 * run - .02 + bob; j.pelvis.set(Math.sin(ph) * .015 * mv, py, -.03 * c); const lean = .07 + run * .20 * (mz > .3 ? 1 : .3) + c * .10 - hurt * .30, tw = -.42 * aim - .1, up = v3(Math.sin(ph) * .02 * mv, Math.cos(lean), Math.sin(lean));
    j.spine.copy(j.pelvis).addScaledVector(up, .14); j.neck.copy(j.spine).addScaledVector(up, .38 + br); const X = v3(Math.cos(tw), 0, -Math.sin(tw)); X.addScaledVector(up, -X.dot(up)).normalize(); const Z = v3().crossVectors(X, up);
    for (const L of [1, -1]) {
      const k = L > 0 ? 'L' : 'R', hp = v3(L * .095, -.04, 0), f = ph + (L > 0 ? 0 : Math.PI); j['hi' + k].copy(j.pelvis).add(hp); j['sh' + k].copy(j.neck).addScaledVector(X, L * .185).addScaledVector(up, -.07);
      const st = L > 0 ? .17 + .16 * c : -.17 - .20 * c, swing = Math.cos(f) * A, lift = Math.max(0, -Math.sin(f)) * (.07 + .16 * run) * mv, an = j['an' + k].set(L * (.13 + .03 * c) + mx * swing, .10 + lift + (L < 0 ? .06 * c * (1 - mv) : 0), st * (1 - mv) + mz * swing);
      ik(j['hi' + k], an, LEN.th, LEN.sh, v3(L * .22, .1, 1), j['kn' + k]); const tp = lift * 2.4 + (L < 0 ? .5 * c * (1 - mv) : 0); j['to' + k].set(an.x + L * .03, an.y - .065 - Math.sin(tp) * .12, an.z + Math.cos(tp) * .17);
    }
    // weapon: shouldered when aiming, carried low otherwise
    const pit = this.pitch * aim - .55 * (1 - aim) + this.recoil * .05, yw = lerp(-.75, 0, aim) * -1, G = this.gun; G.position.copy(j.neck).addScaledVector(v3(lerp(-.02, -.115, aim), 0, 0), 1); G.position.y += lerp(-.33, -.085, aim) + Math.sin(ph * 2) * .012 * mv; G.position.z += lerp(.20, .285, aim) - this.recoil * .035; if (hurt > 0) G.position.y -= hurt * .1;
    G.rotation.set(pit, Math.PI + yw, lerp(.35, 0, aim), 'YXZ'); G.updateMatrix(); const at = (x, y, z) => v3(x, y, z).applyMatrix4(G.matrix);
    j.wrR.copy(at(.015, -.072, .085)); j.wrL.copy(at(...(this.hold || [-.02, -.012, -.23]))); ik(j.shR, j.wrR, LEN.ua, LEN.fa, v3(-.75, -1, -.2), j.elR); ik(j.shL, j.wrL, LEN.ua, LEN.fa, v3(.55, -1, 0), j.elL); j.tiR.copy(j.wrR).add(at(0, -.05, .0).sub(at(.015, -.072, .085)).setLength(.1)); j.tiL.copy(j.wrL).add(at(.0, .035, -.32).sub(at(-.02, -.012, -.23)).setLength(.1));
    j.top.copy(j.neck).add(v3(-.03 * aim, .28 * Math.cos(.05 + .1 * aim), .02 + .04 * aim)); this.orient(X, up, v3(1, 0, 0), aim);
  }
  orient(X, up, face, aim = 0) {
    const j = this.j, qC = basisQ(X, up, new THREE.Quaternion()), qP = basisQ(v3().subVectors(j.hiL, j.hiR), up, new THREE.Quaternion()), qH = face ? new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.pitch * .8 * aim + .04, 0, -.10 * aim)) : null, Q = [];
    BONES.forEach(([a, b], i) => {
      const par = i === 0 ? null : i < 3 ? qC : (i === 3 || i === 6) ? qC : (i === 9 || i === 12) ? qP : Q[i - 1]; let q = new THREE.Quaternion(); if (i === 0) q.copy(qP); else if (i === 1) q.copy(qC); else if (i === 2 && qH) q.copy(qH); else { _a.copy(BV[b]).sub(BV[a]).normalize().applyQuaternion(par); _b.copy(j[b]).sub(j[a]).normalize(); q.setFromUnitVectors(_a, _b).multiply(par); }
      Q[i] = q; this.bones[i].matrix.compose(j[a], q, _c.set(1, 1, 1)); this.bones[i].matrixWorldNeedsUpdate = true;
    });
  }
  world() { this.root.updateMatrixWorld(true); for (const k of J) this.w[k].copy(this.j[k]).applyMatrix4(this.root.matrixWorld); }
  muzzle() { return v3(0, .044, -.68).applyMatrix4(this.gun.matrixWorld); }

  /* ---- ragdoll ---- */
  die(dir, force, head) {
    this.alive = false; this.hull.visible = false; this.dead = 0; this.world(); const r = this.rag = { p: {}, o: {}, still: 0 }, s = this.root.scale.x; for (const k of J) { const p = r.p[k] = this.w[k].clone(), hi = p.y / 1.8, f = force * (head ? (k === 'top' || k === 'neck' ? 1.6 : .35) : .35 + hi * .75); r.o[k] = p.clone().sub(v3(this.vx * .016 + dir.x * f * .016 + rand(-.004, .004), Math.max(dir.y, -.1) * f * .010, this.vz * .016 + dir.z * f * .016 + rand(-.004, .004))); } r.s = s;
    const m = this.gun.matrixWorld.clone(); this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0); this.root.scale.setScalar(1); this.root.updateMatrixWorld(true); m.decompose(this.gun.position, this.gun.quaternion, this.gun.scale); r.gv = v3(dir.x * 1.2 + rand(-.5, .5), 1.6, dir.z * 1.2 + rand(-.5, .5)); r.gw = rand(-3, 3); r.acc = 0; this.ragStep(.016);
  }
  ragStep(dt) {
    const r = this.rag; r.acc = Math.min(r.acc + dt, .05); let mvd = 0;
    while (r.acc >= 1 / 60) {
      r.acc -= 1 / 60; if (r.still > 40) break; mvd = 0;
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
  damage(n, dir, part, force = 4) {
    if (!this.alive) return false; this.hp -= n; this.hurt = Math.min(1, this.hurt + n / 90); this.lastSeen = 0; if (this.hp <= 0) { this.die(dir, force, part === 'head'); Game.onKill(this, part); return true; } if (!this.heavy && n > 30 && Math.random() < .4) { this.stag = .28; this.burst = 0; } if (this.state === 'shoot' && Math.random() < .35) this.t = 0; return false;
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
    FX.muzzle(m, d, .8, false); Audio3.shot('enemy', m); const h = rayWorld(m.x, m.y, m.z, d.x, d.y, d.z, 120), tw = h ? h.t : 120, hh = h && { p: h.p, n: v3(h.nx, h.ny, h.nz), mat: h.mat, box: h.box }; // player as a capsule
    const o = v3(Player.pos.x, Player.pos.y + .2, Player.pos.z), tca = (o.x - m.x) * d.x + (o.z - m.z) * d.z, hl = Math.hypot(d.x, d.z), T = tca / (hl * hl), cx = m.x + d.x * T - o.x, cz = m.z + d.z * T - o.z, y = m.y + d.y * T; if (T > 0 && T < tw && Math.hypot(cx, cz) < .30 && y > Player.pos.y && y < Player.pos.y + Player.eye + .15) { FX.tracer(m, m.clone().addScaledVector(d, T)); Player.hurt(this.T.dmg * rand(.8, 1.2), this.pos); return; }
    const e = m.clone().addScaledVector(d, tw); FX.tracer(m, e); if (hh) FX.impact(hh.p, hh.n, hh.mat, hh.box); if (T > 0 && T < tw && Math.hypot(cx, cz) < 1.6) Audio3.whiz(cx, cz);
  }
}
function pushOut(p, b, r) { // circle vs box in XZ
  const nx = clamp(p.x, b.x0, b.x1), nz = clamp(p.z, b.z0, b.z1), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d >= r) return false; if (d > 1e-5) { p.x = nx + dx / d * r; p.z = nz + dz / d * r; return true; }
  const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...e); if (m === e[0]) p.x = b.x0 - r; else if (m === e[1]) p.x = b.x1 + r; else if (m === e[2]) p.z = b.z0 - r; else p.z = b.z1 + r; return true;
}
