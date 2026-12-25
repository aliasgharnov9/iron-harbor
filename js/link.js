// How players reach each other outside Claude.
// Everyone in a room meets on public message relays, which work behind any home router or phone network.
// Each pair of players also tries to open a direct link; when that works it is used because it is faster.
// Everything sent through a relay is encrypted with a key made from the room code. No player "hosts" the room.
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const utf = new TextEncoder(), unutf = new TextDecoder(), rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijklmnopqrstuvwxyz012345'[b & 31]).join('');

class Relay { // the few parts of the MQTT 3.1.1 protocol that are needed
  constructor(url, topic, onData, onUp) { Object.assign(this, { url, topic, onData, onUp, up: false, dead: false, tries: 0 }); this.open(); }
  open() {
    if (this.dead) return; clearTimeout(this.again); let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return this.lost(); } ws.binaryType = 'arraybuffer'; let buf = new Uint8Array(0); const S = s => { const b = utf.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    ws.onopen = () => this.packet(0x10, [...S('MQTT'), 4, 2, 0, 40, ...S('ih' + rid(14))]);
    ws.onmessage = e => { const d = new Uint8Array(e.data), n = new Uint8Array(buf.length + d.length); n.set(buf); n.set(d, buf.length); buf = n; for (;;) { let i = 1, len = 0, m = 1, b; do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * m; m *= 128; } while (b & 128 && i < 5); if (buf.length < i + len) return; this.read(buf[0], buf.slice(i, i + len), S); buf = buf.slice(i + len); } };
    ws.onclose = ws.onerror = () => { if (this.ws === ws) this.lost(); };
  }
  read(h, d, S) { const k = h >> 4; if (k === 2) { if (d[1]) return this.ws.close(); this.packet(0x82, [0, 1, ...S(this.topic), 0]); } else if (k === 9) { this.up = true; this.tries = 0; clearInterval(this.ping); this.ping = setInterval(() => this.packet(0xC0, []), 25000); this.onUp(); } else if (k === 3) { const n = (d[0] << 8) + d[1]; this.onData(d.slice(2 + n)); } }
  packet(h, body) { if (this.ws?.readyState !== 1) return; const L = [], n = body.length; let x = n; do { let b = x % 128; x = Math.floor(x / 128); if (x) b |= 128; L.push(b); } while (x); const o = new Uint8Array(1 + L.length + n); o[0] = h; o.set(L, 1); o.set(body, 1 + L.length); this.ws.send(o); }
  publish(bytes) { if (!this.up || this.ws.bufferedAmount > 40000) return; const t = utf.encode(this.topic), b = new Uint8Array(2 + t.length + bytes.length); b[0] = t.length >> 8; b[1] = t.length & 255; b.set(t, 2); b.set(bytes, 2 + t.length); this.packet(0x30, b); }
  lost() { this.up = false; const w = this.ws; this.ws = null; clearInterval(this.ping); try { w?.close(); } catch { } if (!this.dead) { clearTimeout(this.again); this.again = setTimeout(() => this.open(), Math.min(8000, 600 * 2 ** this.tries++)); } }
  wake() { if (!this.dead && !this.ws) { this.tries = 0; this.open(); } }
  close() { this.dead = true; this.lost(); clearTimeout(this.again); }
}

async function roomKeys(code) { // slow on purpose, so codes cannot be guessed quickly from the relay traffic
  if (!crypto.subtle) throw new Error('Online play needs a secure page. Open the game from its https link'); const k = await crypto.subtle.importKey('raw', utf.encode('iron-harbor/' + code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf.encode('iron-harbor-room-v3'), iterations: 150000 }, k, 384));
  return { key: await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), topic: 'ironharbor3/' + Array.from(b.slice(32), x => x.toString(16).padStart(2, '0')).join('') };
}

async function openLink(code, create, cb) {
  const id = rid(12), { key, topic } = await roomKeys(code), peers = new Map(), born = performance.now(); let closed = false, q = 0, lastRelay = 0, lastSweep = born, firstPeer; const gone = new Set(); // late messages must not bring back someone who left
  const met = new Promise(ok => firstPeer = ok);
  const post = async o => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf.encode(JSON.stringify({ i: id, ...o })))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); for (const r of relays) r.publish(b); };
  const drop = i => { const p = peers.get(i); if (!p) return; peers.delete(i); clearTimeout(p.timer); p.pc?.close(); cb.leave(i); };
  const take = (o, direct) => {
    if (closed || !o || typeof o.i !== 'string' || !/^[a-z0-5]{12}$/.test(o.i) || o.i === id || (direct && direct !== o.i)) return; if (gone.has(o.i)) return; if (o.bye) { gone.add(o.i); return drop(o.i); } let p = peers.get(o.i);
    if (!p) { if (peers.size >= PVP.max - 1) { if (performance.now() - born < 5000) { closed = true; shut(); cb.end('That room is full'); } return; } p = { q: 0, tries: 0, up: false }; peers.set(o.i, p); firstPeer(); lastRelay = 0; if (id < o.i) p.timer = setTimeout(() => dial(o.i, p), 300); }
    p.seen = performance.now(); if (o.d && o.to === id) signal(o.i, p, o).catch(() => { }); if (o.s && typeof o.q === 'number' && o.q > p.q) { p.q = o.q; cb.state(o.i, o.s); } if (o.a) cb.voice?.(o.i, o.a);
  };
  // direct links: the relay carries one offer and one answer, each with all its network addresses inside
  const make = (i, p) => { p.pc?.close(); p.up = false; const pc = p.pc = new RTCPeerConnection({ iceServers: ICE }); pc.onconnectionstatechange = () => { if (p.pc === pc && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) p.up = false; }; return pc; };
  const wire = (i, p, dc) => { p.dc = dc; dc.onopen = () => { if (p.dc === dc) p.up = true; }; dc.onclose = () => { if (p.dc === dc) p.up = false; }; dc.onmessage = e => { try { if (e.data.length < 20000) take(JSON.parse(e.data), i); } catch { } }; };
  const settled = pc => new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok()); setTimeout(ok, 2500); });
  const dial = async (i, p) => { if (closed || peers.get(i) !== p || p.up || p.tries >= 3 || !window.RTCPeerConnection) return; const n = ++p.tries; p.timer = setTimeout(() => dial(i, p), 12000); try { const pc = make(i, p); p.n = n; wire(i, p, pc.createDataChannel('g', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); await settled(pc); if (p.pc === pc) post({ to: i, n, d: { type: 'offer', sdp: pc.localDescription.sdp } }); } catch { } };
  const signal = async (i, p, o) => {
    if (typeof o.d.sdp !== 'string') return; if (o.d.type === 'offer') { if (p.n === o.n) return; p.n = o.n; const pc = make(i, p); pc.ondatachannel = e => wire(i, p, e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: o.d.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await settled(pc); if (p.pc === pc) post({ to: i, n: o.n, d: { type: 'answer', sdp: pc.localDescription.sdp } }); }
    else if (o.d.type === 'answer' && o.n === p.n && p.pc?.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: o.d.sdp });
  };
  let ready; const up = new Promise(ok => ready = ok), relays = RELAYS.map(u => new Relay(u, topic, async b => { try { if (b.length > 24000) return; take(JSON.parse(unutf.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))))); } catch { } }, () => { lastRelay = 0; ready(); }));
  const wake = () => { if (!document.hidden) for (const r of relays) r.wake(); }; document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  const shut = () => { document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); removeEventListener('pagehide', bye); for (const p of peers.values()) { clearTimeout(p.timer); p.pc?.close(); } for (const r of relays) r.close(); }, bye = () => { for (const p of peers.values()) if (p.up) try { p.dc.send(JSON.stringify({ i: id, bye: 1 })); } catch { } }; addEventListener('pagehide', bye);
  const link = {
    id, peers, relays, empty: false,
    send(s, now) {
      if (closed) return; const t = performance.now(); if (t - lastSweep > 3000) for (const p of peers.values()) p.seen = t; lastSweep = t; for (const [i, p] of [...peers]) if (t - p.seen > 8000) drop(i); // after this page itself slept, give the others time to be heard
      const o = { q: ++q, s }; let far = 0, text = ''; for (const p of peers.values()) if (p.up && p.dc.readyState === 'open') { if (p.dc.bufferedAmount < 40000) p.dc.send(text ||= JSON.stringify({ i: id, ...o })); } else far++;
      if ((now && far) || t - lastRelay >= (far ? 75 : peers.size ? 1200 : 500)) { lastRelay = t; post(o).catch(() => { }); }
    },
    voice(a) { if (closed) return; let far = 0, text = ''; for (const p of peers.values()) if (p.up && p.dc.readyState === 'open') { if (p.dc.bufferedAmount < 40000) p.dc.send(text ||= JSON.stringify({ i: id, a })); } else far++; if (far) post({ a }).catch(() => { }); },
    close() { if (closed) return; closed = true; bye(); post({ bye: 1 }).catch(() => { }).finally(() => setTimeout(shut, 250)); }
  };
  try { await wait(up, 15000, 'Could not reach the online service. Check your internet connection and try again'); if (!create) { await Promise.race([met, new Promise(ok => setTimeout(ok, 5000))]); link.empty = !peers.size; } if (closed) throw new Error('That room is full'); } catch (e) { closed = true; shut(); throw e; } return link;
}
