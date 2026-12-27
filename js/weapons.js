// First-person weapons. Gun space: barrel points to -Z, origin at the top of the pistol grip.
const WEAPONS = {
  rifle: { name: 'MK18', ammo: '5.56 x 45 mm', key: 1, mag: 30, reserve: 180, max: 240, rpm: 800, dmg: 33, head: 2.4, spread: .012, adsSpread: .0012, kick: .021, adsKick: .010, reload: 2.1, auto: true, fov: 44, sight: .109, eye: -.155, hip: [.125, -.168, -.36], pellets: 1, range: 120, run: 5.6, snd: 'rifle' },
  shotgun: { name: 'M870', ammo: '12 gauge', key: 2, mag: 7, reserve: 35, max: 49, rpm: 72, dmg: 17, head: 1.5, spread: .042, adsSpread: .030, kick: .075, adsKick: .055, reload: .52, shell: true, auto: false, fov: 54, sight: .0725, eye: -.16, hip: [.125, -.155, -.36], pellets: 10, range: 45, run: 5.6, snd: 'shotgun' },
  pistol: { name: 'WALTHER P38', ammo: '9 x 19 mm', key: 3, mag: 8, reserve: 64, max: 96, rpm: 420, dmg: 42, head: 2.6, spread: .014, adsSpread: .0025, kick: .028, adsKick: .018, reload: 1.5, auto: false, fov: 56, sight: .0585, eye: -.36, hip: [.10, -.13, -.42], pellets: 1, range: 70, run: 6.1, snd: 'pistol' },
};
const GMAT = {}; let bodyMats = {};
function initGunMats() {
  GMAT.metal = mat({ tex: 'gun', kind: 'gun', metal: .9, rough: .60, ns: .6, envMapIntensity: 1.25 }); GMAT.metal.color.setScalar(1.6); GMAT.poly = mat({ tex: 'gun', kind: 'gunpoly', metal: 0, rough: .92, ns: 1.1 }); GMAT.steel = mat({ tex: 'gun', kind: 'gun', metal: 1, rough: .40, ns: .4, envMapIntensity: 1.35 }); GMAT.steel.color.setScalar(1.45); GMAT.wood = mat({ tex: 'gun', kind: 'gunwood', metal: 0, rough: .5, ns: .4, envMapIntensity: 1.2 }); GMAT.glass = new THREE.MeshStandardMaterial({ color: 0x335566, roughness: .02, metalness: .2, transparent: true, opacity: .10, envMapIntensity: 1.5, depthWrite: false });
}
const mkGun = () => ({ metal: new Builder(), poly: new Builder(), steel: new Builder(), wood: new Builder() });
function finish(b, parent) { for (const k in b) if (b[k].P.length) { const m = b[k].mesh(GMAT[k]); parent.add(m); } return parent; }
const BLK = 0x2b2c2f, POL = 0x1c1c1e, TAN = 0x4f4a40, STL = 0x8d8f94;
function rail(b, z0, z1, y, w = .0205) { const n = Math.floor(Math.abs(z1 - z0) / .01); b.add(rbox(w * .72, .005, Math.abs(z1 - z0), .001), mtx(0, y, (z0 + z1) / 2), BLK, 6); for (let i = 0; i < n; i++) b.add(prof([[-.0026, 0], [.0026, 0], [.0022, .0045], [-.0022, .0045]], w, .0006), mtx(0, y + .002, Math.min(z0, z1) + .005 + i * .01), BLK, 6); }
function rifleParts(simple) {
  const b = mkGun(), mag = mkGun(), bolt = mkGun(), m = b.metal, p = b.poly, s = b.steel;
  m.add(prof([[.058, .024], [.058, .062], [.05, .068], [-.148, .068], [-.152, .06], [-.152, .028], [-.13, .022]], .032, .003), null, BLK, 6); // upper
  m.add(prof([[.062, .026], [.066, .012], [.052, -.012], [.012, -.016], [-.046, -.016], [-.05, -.03], [-.122, -.034], [-.128, .0], [-.150, .008], [-.150, .026]], .027, .002), null, BLK, 6); // lower
  m.add(prof([[-.048, -.03], [-.052, -.048], [-.120, -.052], [-.124, -.03]], .031, .003), null, BLK, 6); // magwell lip
  if (!simple) {
    rail(m, .05, -.148, .0705); rail(m, -.156, -.468, .0705); s.add(rbox(.003, .017, .062, .001), mtx(.0165, .046, -.058), 0x3a3a3c, 6); m.add(rbox(.004, .004, .074, .001), mtx(.0178, .0345, -.058), BLK, 6); m.add(prof([[-.012, .034], [.006, .034], [.004, .054], [-.004, .054]], .008, .001), mtx(.017, 0, .0), BLK, 6); m.add(tubeZ(.0065, .0075, .022, 12), mtx(.0195, .05, .026, 0, .35, 0), BLK, 6);
    m.add(cylG(.0045, .0045, .006, 10), mtx(.0155, .006, -.05, 0, 0, Math.PI / 2), 0x3a3b3e, 6); m.add(cylG(.0035, .0035, .031, 10), mtx(0, .014, -.138, 0, 0, Math.PI / 2), 0x55565a, 6); m.add(cylG(.0035, .0035, .031, 10), mtx(0, .014, .048, 0, 0, Math.PI / 2), 0x55565a, 6); m.add(rbox(.005, .006, .024, .0015), mtx(-.0155, .009, .008, -.3), 0x3d3e42, 6); m.add(cylG(.005, .005, .006, 12), mtx(-.0145, .009, .018, 0, 0, Math.PI / 2), 0x3d3e42, 6); m.add(rbox(.004, .022, .009, .0015), mtx(-.0155, .008, -.052), 0x3d3e42, 6);
    p.add(rbox(.0004, .0065, .05, .0001), mtx(-.0140, -.004, -.088), 0x99917e, 6);
  }
  const oct = r => { const a = []; for (let i = 0; i < 8; i++) { const q = (i + .5) / 8 * 6.2832; a.push([Math.cos(q) * r, Math.sin(q) * r]); } return new THREE.Shape(a.map(q => new THREE.Vector2(...q))); };
  const hg = new THREE.ExtrudeGeometry(oct(.0275), { depth: .312, bevelEnabled: true, bevelSize: .0015, bevelThickness: .002, bevelSegments: 2 }); hg.translate(0, 0, -.156); m.add(hg, mtx(0, .044, -.312), TAN, 6);
  if (!simple) for (let i = 0; i < 6; i++) for (const a of [0, Math.PI, -Math.PI / 2, Math.PI / 4 * 5, Math.PI / 4 * 7]) p.add(rbox(.0012, .0075, .034, .0006), mtx(0, .044, -.19 - i * .048, 0, 0, a).multiply(mtx(.0268, 0, 0)), 0x070707, 6);
  s.add(tubeZ(.0088, .0088, .16, 18), mtx(0, .044, -.54), 0x3b3c40, 6); s.add(tubeZ(.0135, .0135, .012, 18), mtx(0, .044, -.476), 0x2b2c2f, 6); s.add(tubeZ(.0125, .0118, .054, 18), mtx(0, .044, -.63), 0x303135, 6);
  if (!simple) { for (let i = 0; i < 3; i++) for (const a of [0, Math.PI]) p.add(rbox(.004, .008, .009, .001), mtx(0, .044, -.614 - i * .015, 0, 0, a).multiply(mtx(.0113, 0, 0)), 0x040404); p.add(tubeZ(.0055, .0055, .002, 12), mtx(0, .044, -.6575), 0x020202);
    p.add(rbox(.026, .021, .062, .004), mtx(.0, .087, -.415), 0x2d2a24, 6); s.add(tubeZ(.006, .006, .004, 14), mtx(.007, .088, -.447), 0x331111, 6); s.add(tubeZ(.006, .006, .004, 14), mtx(-.007, .088, -.447), 0x111133, 6); }
  p.add(prof([[.0, -.012], [.042, -.012], [.050, -.028], [.074, -.108], [.070, -.116], [.036, -.114], [.022, -.062], [.008, -.036]], .029, .0095), null, POL, 7); if (!simple) for (let i = 0; i < 7; i++) p.add(rbox(.0275, .003, .024, .001), mtx(0, -.045 - i * .009, .040 + i * .0034, -.3), 0x121213, 7);
  m.add(prof([[.006, -.014], [.002, -.044], [-.044, -.044], [-.05, -.03], [-.046, -.03], [-.041, -.04], [-.001, -.04], [.003, -.014]], .012, .001), null, BLK, 6); s.add(prof([[-.022, -.012], [-.016, -.012], [-.018, -.024], [-.026, -.036], [-.029, -.035], [-.024, -.024]], .007, .001), null, 0x77787c, 6);
  m.add(tubeZ(.0148, .0148, .17, 20), mtx(0, .044, .143), BLK, 6); p.add(prof([[.108, .062], [.232, .064], [.238, .058], [.24, -.064], [.232, -.07], [.215, -.062], [.186, .008], [.112, .022]], .038, .0105), null, POL, 7); p.add(prof([[.238, .062], [.25, .06], [.252, -.066], [.24, -.07]], .035, .004), null, 0x0d0d0d, 7);
  if (!simple) { p.add(rbox(.036, .012, .06, .003), mtx(0, .036, .165), 0x111112, 7); m.add(prof([[.056, .058], [.078, .058], [.078, .067], [.056, .067]], .03, .002), null, 0x222326, 6); }
  // magazine: curved
  const c = [], d = []; for (let i = 0; i <= 8; i++) { const t = i / 8, y = -.03 - t * .145, o = -t * t * .030; c.push([-.056 + o, y]); d.push([-.117 + o, y + t * .012]); } mag.poly.add(prof([...c, ...d.reverse()], .0225, .003), null, 0x2a2824, 7); mag.poly.add(rbox(.027, .01, .072, .003), mtx(0, -.172, -.117, .32), 0x1d1c1a, 7); if (!simple) for (const y of [0, 1, 2]) mag.poly.add(rbox(.0245, .003, .05, .001), mtx(0, -.075 - y * .026, -.09 - y * .007, .1 + y * .08), 0x1d1c1a, 7);
  bolt.steel.add(rbox(.004, .012, .04, .001), mtx(.0163, .047, -.045), STL, 6);
  // holographic sight
  if (simple) m.add(rbox(.03, .045, .08, .006), mtx(0, .095, -.06), 0x1b1c1e, 6); else {
    m.add(rbox(.034, .018, .088, .003), mtx(0, .080, -.062), 0x1e1f22, 6); for (const q of [-1, 1]) m.add(prof([[-.098, .084], [-.03, .084], [-.036, .128], [-.044, .133], [-.09, .133], [-.096, .126]], .0032, .001), mtx(q * .0205, 0, 0), 0x1e1f22, 6); m.add(rbox(.044, .0035, .046, .0015), mtx(0, .1325, -.067), 0x1e1f22, 6); m.add(rbox(.04, .004, .068, .0015), mtx(0, .0885, -.063), 0x1e1f22, 6); s.add(cylG(.006, .006, .008, 14), mtx(.023, .079, -.04, 0, 0, Math.PI / 2), 0x55565a, 6); p.add(rbox(.02, .008, .004, .001), mtx(0, .080, -.0165), 0x0b0b0b);
  }
  return { b, mag, bolt };
}
let _reticle; function reticleTex() { if (_reticle) return _reticle; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = '#ff2a12'; x.shadowColor = '#ff2a12'; x.shadowBlur = 10; x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 84, 0, 7); x.stroke(); x.beginPath(); x.arc(128, 128, 5.5, 0, 7); x.fill(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; x.beginPath(); x.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); x.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); x.stroke(); } return _reticle = new THREE.CanvasTexture(c); }

/* ---------- gloved hands ---------- */
// Your own arms: the scanned soldier's hands and sleeves (chars/arms, made by tools/soldiers.js), turned at the wrist to hold each gun.
const ARMS = {};
async function loadArms() {
  const [b, map, normalMap] = await Promise.all([get('chars/arms.bin' + V).then(r => new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), picture('chars/arms.webp', true), picture('chars/arms_n.webp')]);
  const n = new Uint32Array(b, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; for (const s of ['L', 'R']) { const h = H[s]; h.V = new Float32Array(b, o, h.n * 9); o += h.n * 36; h.I = new Uint32Array(b, o, h.i); o += h.i * 4; ARMS[s] = h; } ARMS.map = map; ARMS.normalMap = normalMap;
}
// c = middle of what is held, f = from wrist to knuckles, s = out of the back of the hand, e = towards the elbow
function hand(side, c, f, s, e, r = .032, d = .088) {
  const A = ARMS[side], q0 = basisQ(v3(...A.f), v3(side === 'L' ? .76 : -.76, .64, .02), new THREE.Quaternion()), Q = basisQ(v3(...f), v3(...s), new THREE.Quaternion()).multiply(q0.invert()), S = v3(...s).addScaledVector(v3(...f).normalize(), -v3(...s).dot(v3(...f).normalize())).normalize();
  const W = v3(...c).addScaledVector(v3(...f).normalize(), -d).addScaledVector(S, r), QA = new THREE.Quaternion().setFromUnitVectors(v3(...A.e).normalize().applyQuaternion(Q), v3(...e).sub(W).normalize()).multiply(Q);
  const P = new Float32Array(A.n * 3), N = new Float32Array(A.n * 3), T = new Float32Array(A.n * 2), a = v3(), b = v3(); for (let i = 0; i < A.n; i++) { const o = i * 9, k = A.V[o + 8]; a.fromArray(A.V, o); b.copy(a).applyQuaternion(QA).lerp(a.applyQuaternion(Q), k).add(W).toArray(P, i * 3); a.fromArray(A.V, o + 3); b.copy(a).applyQuaternion(QA).lerp(a.applyQuaternion(Q), k).normalize().toArray(N, i * 3); T[i * 2] = A.V[o + 6]; T[i * 2 + 1] = A.V[o + 7]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); const J = new Uint8Array(A.n * 4), Y = new Float32Array(A.n * 4); for (let i = 0; i < A.n; i++) { J[i * 4 + 1] = 1; Y[i * 4] = A.V[i * 9 + 8]; Y[i * 4 + 1] = 1 - Y[i * 4]; } g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(Y, 4)); g.userData = { wrist: W, elbow: v3(...e) }; g.setIndex(new THREE.BufferAttribute(A.I, 1)); return g;
}
// The hand stays on the gun; the forearm turns at the wrist so its other end always goes back to the player's body.
function armMesh(geo, mat) { const m = new THREE.SkinnedMesh(geo, mat), b = [new THREE.Bone(), new THREE.Bone()]; for (const x of b) x.matrixAutoUpdate = x.matrixWorldAutoUpdate = false; m.bindMode = 'detached'; m.bind(new THREE.Skeleton(b, [new THREE.Matrix4(), new THREE.Matrix4()]), new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
const _w = new THREE.Vector3(), _d0 = new THREE.Vector3(), _d1 = new THREE.Vector3(), _aq = new THREE.Quaternion(), _iq = new THREE.Quaternion(), _t1 = new THREE.Matrix4();
function reach(G, home) {
  const g = G.g; _iq.copy(g.quaternion).invert(); for (const s of [G.left, G.right]) { const m = s?.children[0]; if (!m?.isSkinnedMesh) continue; const { wrist, elbow } = m.geometry.userData, ox = s.position.x + m.position.x, oy = s.position.y + m.position.y, oz = s.position.z + m.position.z;
    _d0.copy(elbow).sub(wrist); _w.set(wrist.x + ox, wrist.y + oy, wrist.z + oz).applyQuaternion(g.quaternion).add(g.position); // the wrist as seen by the eye
    _d1.set(elbow.x + m.position.x + lerp(home[0], g.position.x, .55), elbow.y + m.position.y + lerp(home[1], g.position.y, .55), elbow.z + m.position.z + lerp(home[2], g.position.z, .55)).sub(_w).applyQuaternion(_iq); _aq.setFromUnitVectors(_d0.normalize(), _d1.normalize()); m.skeleton.bones[1].matrixWorld.makeTranslation(wrist.x, wrist.y, wrist.z).multiply(_t1.makeRotationFromQuaternion(_aq)).multiply(_t1.makeTranslation(-wrist.x, -wrist.y, -wrist.z)); }
}
const GRIPR = ['R', [.001, -.060, .040], [-.10, -.27, -.955], [1, 0, -.05], [.14, -.24, .42], .030];
function bodyMat(cam, gear = 0xffffff) { const m = mat({ kind: 'body', color: 0xffffff, rough: 1, metal: 0 }); m.userData.u = { camoA: { value: new THREE.Color(cam[0]) }, camoB: { value: new THREE.Color(cam[1]) }, camoC: { value: new THREE.Color(cam[2]) }, gear: { value: new THREE.Color(gear) } }; return m; }

function nadeModel() { // fragmentation grenade: ribbed body, fuse, safety lever and pin
  const b = mkGun(), l = mkGun(), p = mkGun(), G = 0x4b5433, D = 0x343b24; b.poly.add(new THREE.SphereGeometry(.031, 28, 20).scale(1, 1.18, 1), null, G, 7);
  for (let i = 0; i < 8; i++) for (let k = -2; k < 3; k++) { const a = i / 8 * 6.2832 + .2, y = k * .0125, r = .0318 * Math.sqrt(Math.max(0, 1 - (y / .0366) ** 2)); b.poly.add(rbox(.0175 * r / .0318, .0098, .006, .0018), mtx(Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0), k === 1 ? 0x8d7a2e : k % 2 ? G : D, 7); }
  b.steel.add(cylG(.0115, .013, .010, 18), mtx(0, .039, 0), 0x77786f, 6); b.steel.add(cylG(.0085, .0085, .012, 16), mtx(0, .049, 0), 0x8b8c84, 6); b.steel.add(rbox(.013, .007, .02, .002), mtx(0, .056, .003), 0x80817a, 6);
  l.steel.add(rbox(.011, .0022, .026, .001), mtx(0, .0605, .012), 0x6b6f52, 6); l.steel.add(rbox(.011, .052, .0022, .001), mtx(0, .036, .034, .22), 0x6b6f52, 6);
  p.steel.add(cylG(.0012, .0012, .022, 8), mtx(-.004, .053, 0, 0, 0, Math.PI / 2), 0xb9bab4, 6); p.steel.add(new THREE.TorusGeometry(.0105, .0013, 8, 24), mtx(-.024, .051, 0, 0, .5, 0), 0xc8c9c2, 6);
  const g = new THREE.Group(), lever = finish(l, new THREE.Group()), pin = finish(p, new THREE.Group()); finish(b, g); g.add(lever, pin); return { g, lever, pin };
}
const VM = { root: null, guns: {} };
async function buildWeapons(step) {
  initGunMats(); VM.root = new THREE.Group(); camera.add(VM.root); const arm = mat({ kind: 'arm', color: 0xffffff, rough: .92, metal: 0, envMapIntensity: .8 }); arm.map = ARMS.map; arm.normalMap = ARMS.normalMap; arm.vertexColors = false; arm.normalScale.set(1.3, 1.3); const add = (g, geo) => { const m = armMesh(geo, arm); g.add(m); return m; };
  const mk = n => { const g = new THREE.Group(), o = { g, left: new THREE.Group(), right: new THREE.Group(), mag: new THREE.Group(), bolt: new THREE.Group() }; g.add(o.left, o.right, o.mag, o.bolt); g.visible = false; VM.root.add(g); return VM.guns[n] = o; };
  { // rifle
    const o = mk('rifle'), r = rifleParts(false); finish(r.b, o.g); finish(r.mag, o.mag); finish(r.bolt, o.bolt); o.muzzle = v3(0, .044, -.68); o.eject = v3(.03, .05, -.05);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(.04, .042), GMAT.glass); gl.position.set(0, .110, -.075); o.g.add(gl); const rt = new THREE.Mesh(new THREE.PlaneGeometry(.0095, .0095), new THREE.MeshBasicMaterial({ map: reticleTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(3, 3, 3), fog: false })); rt.position.set(0, .109, -.078); o.g.add(rt); o.ret = rt;
    add(o.right, hand(...GRIPR)); await step();
    add(o.left, hand('L', [0, .036, -.33], [.80, .50, -.26], [-.50, -.86, 0], [-.20, -.34, .10], .041)); await step();
  }
  { // shotgun
    const o = mk('shotgun'), b = mkGun(), pump = mkGun(); o.muzzle = v3(0, .044, -.70); o.eject = v3(.03, .04, -.06);
    b.metal.add(prof([[.06, .058], [-.13, .062], [-.145, .054], [-.145, .0], [-.12, -.014], [.02, -.016], [.05, .0], [.066, .03]], .031, .004), null, 0x26272a, 6); b.steel.add(tubeZ(.0125, .0118, .56, 22), mtx(0, .044, -.42), 0x34353a, 6); b.steel.add(tubeZ(.0122, .0122, .42, 22), mtx(0, .014, -.35), 0x2a2b2f, 6); b.steel.add(tubeZ(.0140, .0130, .02, 22), mtx(0, .014, -.565), 0x3b3c41, 6); b.metal.add(rbox(.012, .05, .016, .003), mtx(0, .030, -.54), BLK, 6); b.poly.add(tubeZ(.0092, .0092, .002, 14), mtx(0, .044, -.7005), 0x020202);
    b.steel.add(cylG(.0022, .0028, .010, 10), mtx(0, .061, -.685), 0xc0a060, 6); rail(b.metal, .04, -.12, .0615, .016); b.metal.add(rbox(.004, .008, .006, .001), mtx(-.006, .069, .03), BLK, 6); b.metal.add(rbox(.004, .008, .006, .001), mtx(.006, .069, .03), BLK, 6); b.steel.add(rbox(.003, .02, .07, .001), mtx(.0158, .036, -.06), 0x55565c, 6);
    b.metal.add(prof([[.01, -.014], [.004, -.044], [-.044, -.044], [-.052, -.014], [-.047, -.014], [-.04, -.04], [0, -.04], [.005, -.014]], .012, .001), null, BLK, 6); b.steel.add(prof([[-.022, -.012], [-.016, -.012], [-.018, -.024], [-.026, -.036], [-.029, -.035], [-.024, -.024]], .007, .001), null, 0x88898c, 6);
    b.poly.add(prof([[.0, -.012], [.05, .0], [.052, -.024], [.074, -.104], [.070, -.112], [.036, -.110], [.022, -.062], [.008, -.036]], .030, .0095), null, POL, 7); b.poly.add(prof([[.05, .05], [.075, .056], [.25, .046], [.256, -.07], [.24, -.078], [.10, .004], [.05, .0]], .038, .0125), null, POL, 7); b.poly.add(prof([[.254, .048], [.27, .046], [.272, -.076], [.254, -.078]], .036, .005), null, 0x3a1712, 7);
    for (let i = 0; i < 5; i++) { b.poly.add(tubeZ(.0095, .0095, .05, 12), mtx(-.028, .044 - i * .0, -.02 - i * .0225, Math.PI / 2, 0, 0), 0x3f0f0b, 7); b.steel.add(tubeZ(.0102, .0102, .012, 12), mtx(-.028, .02, -.02 - i * .0225, Math.PI / 2, 0, 0), 0x7a6236, 6); } b.poly.add(rbox(.006, .03, .12, .002), mtx(-.0185, .038, -.065), 0x151515, 7);
    pump.poly.add(tubeZ(.0225, .0225, .15, 24), mtx(0, .014, -.345), POL, 7); for (let i = 0; i < 10; i++) pump.poly.add(tubeZ(.0242, .0242, .007, 24), mtx(0, .014, -.285 - i * .0135), 0x141415, 7); finish(b, o.g); finish(pump, o.bolt); o.pump = true;
    add(o.right, hand(...GRIPR)); await step(); add(o.left, hand('L', [0, .012, -.335], [.80, .50, -.26], [-.50, -.86, 0], [-.20, -.36, .10], .039)); await step();
  }
  { // pistol
    const o = mk('pistol'), b = mkGun(), sl = mkGun(), mg = mkGun(); o.muzzle = v3(0, .040, -.20); o.eject = v3(.02, .05, -.03);
    sl.metal.add(prof([[.034, .022], [.036, .05], [.03, .056], [-.150, .056], [-.156, .048], [-.156, .024], [-.15, .022]], .0255, .003), null, 0x2e2f33, 6); for (let i = 0; i < 7; i++) sl.metal.add(rbox(.0265, .022, .0018, .0005), mtx(0, .038, .024 - i * .0045, .18), 0x141416, 6); sl.steel.add(rbox(.003, .011, .032, .001), mtx(.0125, .047, -.045), STL, 6); sl.steel.add(tubeZ(.0062, .0062, .008, 16), mtx(0, .040, -.156), 0x6a6b70, 6); sl.poly.add(tubeZ(.0042, .0042, .002, 12), mtx(0, .040, -.1605), 0x020202);
    sl.metal.add(rbox(.0045, .0085, .006, .001), mtx(0, .0605, -.146), 0x1a1a1b, 6); for (const q of [-1, 1]) { sl.metal.add(rbox(.0055, .0095, .007, .001), mtx(q * .0062, .061, .022), 0x1a1a1b, 6); } finish(sl, o.bolt); const dot = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2.2, .7) }); for (const [x, z] of [[0, -.1425], [-.0062, .026], [.0062, .026]]) { const d = new THREE.Mesh(new THREE.CircleGeometry(.0013, 12), dot); d.position.set(x, .0625, z); o.bolt.add(d); }
    b.metal.add(prof([[.036, .022], [-.142, .022], [-.142, .004], [-.05, .001], [-.046, -.010], [.03, -.010], [.046, .012]], .0235, .002), null, 0x25262a, 6); b.poly.add(prof([[-.012, -.006], [.032, -.006], [.044, -.03], [.058, -.098], [.054, -.106], [.006, -.102], [-.004, -.05]], .0285, .006), null, 0x17171a, 7); b.metal.add(prof([[-.008, -.008], [-.012, -.036], [-.052, -.034], [-.056, .002], [-.052, .002], [-.048, -.03], [-.016, -.032], [-.012, -.008]], .011, .001), null, 0x25262a, 6); b.steel.add(prof([[-.030, .0], [-.024, .0], [-.024, -.014], [-.031, -.026], [-.034, -.024], [-.030, -.012]], .007, .001), null, 0x66676b, 6); b.steel.add(prof([[.03, .03], [.044, .036], [.048, .046], [.04, .048], [.034, .04]], .007, .001), null, 0x66676b, 6);
    mg.poly.add(prof([[.0, -.03], [.03, -.03], [.052, -.108], [.05, -.114], [.006, -.110]], .022, .002), null, 0x111112, 7); finish(b, o.g); finish(mg, o.mag);
    add(o.right, hand('R', [.001, -.059, .024], [-.06, -.02, -.998], [1, 0, -.05], [.14, -.30, .40], .032)); await step(); add(o.left, hand('L', [-.006, -.080, .006], [.42, .10, -.90], [-.62, -.78, -.12], [-.24, -.30, .34], .052, .082)); await step();
  }
  { // grenade: its own pair of hands
    const n = nadeModel(), g = new THREE.Group(), left = new THREE.Group(); g.add(n.g, left); g.visible = false; VM.root.add(g); VM.nade = { g, left, ...{ body: n.g, lever: n.lever, pin: n.pin } }; VM.nadeModel = n.g.clone(); VM.nadeModel.traverse(o => { o.castShadow = o.isMesh; });
    add(g, hand('R', [0, -.004, 0], [-.15, .35, -.92], [1, .1, .1], [.15, -.24, .38], .042)); await step(); add(left, hand('L', [-.040, .046, .004], [.75, .35, -.55], [-.4, .9, 0], [-.26, -.22, .32], .026, .11)); await step();
  }
  buildArmoury(mk); realGuns(); detailedGuns(); stamps(); await step();
  VM.simpleRifle = (() => { const g = new THREE.Group(), r = rifleParts(true); for (const k of ['metal', 'poly', 'steel']) { const B0 = r.b[k]; for (const s of [r.mag, r.bolt]) { B0.P.push(...s[k].P); B0.N.push(...s[k].N); B0.U.push(...s[k].U); B0.C.push(...s[k].C); } } return finish(r.b, g); })();
}
