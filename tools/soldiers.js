// Makes chars/*: node tools/soldiers.js <folder with people/ from Microsoft Rocketbox>. Needs playwright-core and Chrome; textures must first be saved as .tga.png
const { chromium } = require(process.env.PW || 'playwright-core'), http = require('http'), fs = require('fs'), path = require('path'), A = process.argv[2], OUT = path.join(__dirname, '..', 'chars');
const foe = { foe: 1, vest: 'Military_Male_03' }, LIST = {
  army1: { from: 'Military_Male_03' }, army2: { from: 'Military_Male_04' }, army3: { from: 'Military_Male_01' },
  foe1: { from: 'Male_Adult_20', ...foe, mask: 1, cloth: [.055, .055, .06], kit: [.50, .42, .28], wear: [.85, .82, .78] }, foe2: { from: 'Male_Adult_11', ...foe, mask: 1, cloth: [.20, .19, .13], kit: [.17, .17, .16], wear: [.9, .88, .8] },
  foe3: { from: 'Male_Adult_18', ...foe, mask: 2, cloth: [.10, .10, .11], kit: [.34, .34, .22], wear: [.72, .70, .66] }, foe4: { from: 'Male_Adult_07', ...foe, mask: 1, cloth: [.13, .10, .08], kit: [.44, .37, .25], wear: [.8, .8, .76] } };
(async () => {
  const want = process.argv.slice(3), sv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/assets/') ? path.join(A, u.slice(8)) : path.join(__dirname, u); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', f.endsWith('html') ? 'text/html' : f.endsWith('png') ? 'image/png' : 'application/octet-stream'); r.end(b); }); }).listen(8303, '127.0.0.1');
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto('http://127.0.0.1:8303/soldiers.html'); await p.waitForFunction('window.ok'); fs.mkdirSync(OUT, { recursive: true });
  const files = Object.fromEntries(fs.readdirSync(path.join(A, 'people')).map(n => [n, fs.readdirSync(path.join(A, 'people', n))]));
  for (const [k, o] of Object.entries(LIST)) { if (want.length && !want.includes(k)) continue; try { const r = await p.evaluate(o => make(o), { ...o, files }); for (const [e, x] of [['bin', '.bin'], ['col', '.webp'], ['nor', '_n.webp']]) fs.writeFileSync(path.join(OUT, k + x), Buffer.from(r[e], 'base64')); console.log(k, r.n, 'corners', r.tris, 'triangles', ['.bin', '.webp', '_n.webp'].map(x => fs.statSync(path.join(OUT, k + x)).size >> 10).join(' '), 'KB'); } catch (e) { console.log('FAIL', k, e.message.slice(0, 300)); } }
  await b.close(); sv.close();
})();
