// Checks the finished core.wasm: the world must stay in memory between calls.  Run: node check.mjs
import fs from 'fs';
const x = (await WebAssembly.instantiate(fs.readFileSync(new URL('core.wasm', import.meta.url)))).instance.exports; x.start();
const boxes = new Float32Array(x.memory.buffer, x.boxes(), 6), io = new Float32Array(x.memory.buffer, x.io(), 1024);
boxes.set([-1, 0, -1, 1, 2, 1]); x.setBoxes(1);
const first = x.ray(-3, 1, 0, 1, 0, 0, 50, 0), t = io[0], again = x.ray(-3, 1, 0, 1, 0, 0, 50, 0);
x.buildPaths(20, 0, 0); const n = x.findPath(-5, 0, 0, 5, 0, 0);
if (first !== 0 || again !== 0 || Math.abs(t - 2) > .001 || n < 2 || x.isOpen(0, 0, 0)) { console.log('FAILED', first, again, t, n); process.exit(1); }
console.log('core.wasm works');
