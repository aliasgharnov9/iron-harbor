// Voice chat between the people in a room.
// Your microphone is squeezed into tiny Opus packets and sent the same way as the game itself: over the direct link
// to a friend when there is one, otherwise through the relay, encrypted with the key made from the room code.
// Nothing is recorded, and the microphone is only opened after the player turns voice chat on.
const VRATE = 48000, VPACK = 4; // four 20 ms pieces per message
const micTap = `registerProcessor('mic', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(960); this.n = 0; } process(i) { const c = i[0][0]; if (c) for (let k = 0; k < c.length; k++) { this.b[this.n++] = c[k]; if (this.n === 960) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; } });`;
const b64 = u => btoa(String.fromCharCode(...u)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const Voice = {
  mic: false, busy: false, held: false, talking: false, hang: 0, seq: 0, pack: [], ears: new Map(), muted: new Set(), listT: 0,
  mode: 'hold', to: 'all', vol: 1,
  can: () => !hosted() && !!(window.AudioEncoder && window.AudioDecoder && navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode),
  say(t) { $('vnote').textContent = $('vnote2').textContent = t; },
  async start() { // asks for the microphone; must follow a click or a key
    if (this.mic || this.busy) return this.mic; if (!this.can()) { this.say('Voice chat does not work in this browser. Use the newest Chrome or Edge.'); return false; } this.busy = true; this.say('Choose Allow so your friends can hear you.'); this.show();
    let s, c; try {
      s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); c = new AudioContext({ sampleRate: VRATE }); await c.audioWorklet.addModule(URL.createObjectURL(new Blob([micTap], { type: 'text/javascript' })));
      const cfg = { codec: 'opus', sampleRate: VRATE, numberOfChannels: 1, bitrate: 20000 }, enc = new AudioEncoder({ output: k => { const u = new Uint8Array(k.byteLength); k.copyTo(u); this.out(u); }, error: e => { console.warn(e); this.stop(); this.say('Voice chat stopped working. Turn it on again.'); } }); enc.configure(cfg);
      const n = new AudioWorkletNode(c, 'mic', { numberOfOutputs: 0 }); n.port.onmessage = e => this.hear(e.data); c.createMediaStreamSource(s).connect(n); s.getAudioTracks()[0].onended = () => { if (this.stream === s) { this.stop(); this.say('The microphone was unplugged or blocked.'); } };
      Object.assign(this, { mic: true, stream: s, mc: c, enc, time: 0 }); this.say('');
    } catch (e) { s?.getTracks().forEach(t => t.stop()); c?.close().catch(() => { }); console.warn(e); this.say(e?.name === 'NotFoundError' ? 'No microphone was found. Plug one in and try again.' : e?.name === 'NotAllowedError' ? 'The microphone is blocked. Click the icon next to the web address, allow the microphone, then try again.' : 'The microphone could not be opened. Close other apps that use it and try again.'); }
    this.busy = false; this.show(); return this.mic;
  },
  stop() { if (!this.mic) return; this.mic = this.talking = false; this.stream.getTracks().forEach(t => t.stop()); this.mc.close().catch(() => { }); try { this.enc.close(); } catch { } this.enc = this.stream = this.mc = null; this.pack = []; this.show(); },
  hear(f) { // one 20 ms piece from the microphone
    if (!this.mic || !Net.on) { this.talking = false; return; } let e = 0; for (const x of f) e += x * x; e = Math.sqrt(e / f.length); this.floor = e < (this.floor ?? .01) ? lerp(this.floor ?? .01, e, .2) : Math.min(.02, (this.floor ?? .01) * 1.004);
    const want = this.mode === 'hold' ? this.held : e > Math.max(.008, this.floor * 2.6); if (want) this.hang = this.mode === 'hold' ? 6 : 22; else this.hang--; const on = this.hang > 0; if (!on) { if (this.talking) { this.talking = false; this.flush(); this.show(); } return; } if (!this.talking) { this.talking = true; this.show(); }
    const d = new AudioData({ format: 'f32', sampleRate: VRATE, numberOfFrames: f.length, numberOfChannels: 1, timestamp: this.time, data: f }); this.time += 20000; this.enc.encode(d); d.close();
  },
  out(u) { this.pack.push(b64(u)); if (this.pack.length >= VPACK) this.flush(); },
  flush() { if (!this.pack.length) return; const p = this.pack; this.pack = []; Net.link?.voice?.({ n: ++this.seq, t: this.to === 'team' && Game.mode === 'tdm' ? Player.team : -1, p }); },
  /* ---- the others ---- */
  take(id, a) { // untrusted: checked before it reaches the decoder
    const p = Net.peers.get(id), c = Audio3.ctx; if (!p || !c || !window.AudioDecoder || this.muted.has(id) || !a || typeof a.n !== 'number' || !Array.isArray(a.p) || a.p.length > 12 || a.p.some(x => typeof x !== 'string' || x.length > 900) || (typeof a.t === 'number' && a.t >= 0 && a.t !== Player.team && !(Radio.on > 0))) return;
    let E = this.ears.get(id); if (!E) { const g = c.createGain(); g.gain.value = this.vol; g.connect(this.bus(c)); E = { g, n: 0, at: 0, last: 0, ts: 0, bad: 0 }; this.ears.set(id, E); } if (a.n <= E.n && E.n - a.n < 500) return; E.n = a.n; // the same message can arrive over two relays
    if (!E.dec || E.dec.state === 'closed') { if (E.bad > 5) return; E.dec = new AudioDecoder({ output: d => this.speak(E, d), error: () => { E.bad++; } }); E.dec.configure({ codec: 'opus', sampleRate: VRATE, numberOfChannels: 1 }); }
    E.g.gain.value = this.vol; const tap = typeof a.t === 'number' && a.t >= 0 && a.t !== Player.team; if (tap !== !!E.tap) { E.tap = tap; E.g.disconnect(); E.g.connect(tap ? this.radio(c) : this.bus(c)); } E.last = performance.now(); try { for (const x of a.p) { E.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: E.ts, duration: 20000, data: unb64(x) })); E.ts += 20000; } } catch { E.bad++; }
  },
  bus(c) { if (this.out_) return this.out_; const k = c.createDynamicsCompressor(); k.threshold.value = -26; k.ratio.value = 4; const g = c.createGain(); g.gain.value = 1.7; k.connect(g).connect(c.destination); return this.out_ = k; },
  radio(c) { if (this.rad) return this.rad; const a = c.createBiquadFilter(), b = c.createBiquadFilter(), w = c.createWaveShaper(), k = new Float32Array(257); a.type = 'highpass'; a.frequency.value = 480; b.type = 'lowpass'; b.frequency.value = 2900; for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 3.2) * .7; w.curve = k; a.connect(b).connect(w).connect(this.bus(c)); return this.rad = a; }, // a captured radio sounds thin and rough
  speak(E, d) {
    const c = Audio3.ctx, b = c.createBuffer(1, d.numberOfFrames, d.sampleRate); d.copyTo(b.getChannelData(0), { planeIndex: 0, format: 'f32-planar' }); d.close(); const now = c.currentTime; if (E.at < now) E.at = now + .14; if (E.at > now + .7) return; // a little waiting time evens out the network
    const s = c.createBufferSource(); s.buffer = b; s.connect(E.g); s.start(E.at); E.at += b.duration; E.heard = (E.heard || 0) + 1;
  },
  speaking(id) { const E = this.ears.get(id); return !!E && performance.now() - E.last < 320; },
  drop(id) { const E = this.ears.get(id); if (!E) return; this.ears.delete(id); try { E.dec?.close(); } catch { } E.g.disconnect(); },
  leave() { for (const id of [...this.ears.keys()]) this.drop(id); this.muted.clear(); this.held = false; this.stop(); this.key = ''; this.show(); },
  mute(id) { this.muted.has(id) ? this.muted.delete(id) : (this.muted.add(id), this.drop(id)); this.key = ''; this.people(); },
  key: '',
  tick() { // names of whoever is talking, a sign over their head, and quieter game sound meanwhile
    if (performance.now() < this.listT) return; this.listT = performance.now() + 100; const L = []; if (Net.on) { if (this.talking) L.push(['You', 1]); for (const [id, p] of Net.peers) { const on = this.speaking(id); if (on) L.push([p.name, 0]); p.r.talk?.(on); } }
    const k = JSON.stringify(L); if (k !== this.lk) { this.lk = k; $('talk').replaceChildren(...L.map(([n, me]) => { const d = document.createElement('div'); d.innerHTML = MIC; d.append(n); if (me) d.className = 'mine'; return d; })); if (Audio3.master) Audio3.master.gain.setTargetAtTime(Audio3.vol * (L.some(x => !x[1]) ? .55 : 1), Audio3.ctx.currentTime, .08); }
    this.people();
  },
  people() { // the mute list in the pause menu
    const k = [...Net.peers].map(([i, p]) => i + p.name + this.muted.has(i)).join(); if (k === this.key) return; this.key = k; $('vlist').replaceChildren(...[...Net.peers].map(([i, p]) => { const b = document.createElement('button'); b.className = 'go alt'; b.textContent = (this.muted.has(i) ? 'Unmute ' : 'Mute ') + p.name; b.onclick = () => this.mute(i); return b; }));
  },
  show() {
    const can = this.can(), t = this.busy ? 'Waiting for the microphone' : this.mic ? 'Turn voice chat off' : 'Turn voice chat on'; $('von').textContent = $('von2').textContent = t; for (const b of [$('von'), $('von2')]) b.classList.toggle('lit', this.mic); document.body.classList.toggle('voice', can && Net.on); $('tmic').classList.toggle('lit', this.talking); $('tmic').classList.toggle('off', !this.mic);
    $('vtip').textContent = !this.mic ? `Press ${Keys.label('KeyV')} to talk to your friends` : this.mode === 'hold' ? `Hold ${Keys.label('KeyV')} to talk` : ''; $('vtip').hidden = !$('vtip').textContent || this.said;
  },
  press(on) { if (!Net.on || !this.can()) return; if (on && !this.mic) { this.start(); return; } if (on) { this.said = true; } this.held = on; this.show(); },
  bind() {
    this.mode = store.get('vmode', 'hold') === 'open' ? 'open' : 'hold'; this.to = store.get('vto', 'all') === 'team' ? 'team' : 'all'; this.vol = +store.get('vvol', 1);
    for (const i of ['von', 'von2']) $(i).onclick = () => { Audio3.init(); this.mic ? this.stop() : this.start(); };
    const sel = (i, k) => { $(i).value = this[k]; $(i).onchange = e => { this[k] = e.target.value; store.set('v' + k, this[k]); this.show(); }; }; sel('vmode', 'mode'); sel('vto', 'to'); $('vvol').value = this.vol; $('vvol').oninput = e => { this.vol = +e.target.value; store.set('vvol', this.vol); for (const E of this.ears.values()) E.g.gain.value = this.vol; };
    addEventListener('keyup', e => { if (Keys.of(e.code) === 'KeyV') this.press(false); }); addEventListener('blur', () => this.press(false));
    const m = $('tmic'), up = e => { e.stopPropagation(); this.press(false); }; m.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { m.setPointerCapture(e.pointerId); } catch { } this.press(true); }); m.addEventListener('pointerup', up); m.addEventListener('pointercancel', up); this.show();
  }
};
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M8.500 21h7"/></svg>';
