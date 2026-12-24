/* Free-flight multiplayer without a game server.
   One player's browser is the host: it gives a code, the others join over WebRTC, and the host passes everyone's
   position on. The public PeerJS server only introduces the devices. Each guest connects to the host alone, so guests
   never learn each other's address. Loaded by both maps; reads the simulator through window.__fpv. */
(() => {
  'use strict';
  const MAP = /paulista/i.test(location.pathname) ? 'paulista' : 'minhocao', MAPS = { minhocao: 'Minhocão', paulista: 'Paulista' };
  const PREFIX = 'fpv-minhocao-mp-', MAX = 8, HZ = 20, DELAY = 120, TRAIL = 4000, SILENT = 20000, V = 1;
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };   // STUN only: no relay server
  const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', SRI = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
  const COLORS = ['#ffb020', '#4cc3ff', '#b89bff', '#ff5ab0', '#39e08a', '#ff5a2a', '#2f6bff', '#f2f04a'], ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const $ = id => document.getElementById(id), now = () => performance.now();
  const clean = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16);

  /* ---------- interface ---------- */
  const css = document.createElement('style');
  css.textContent = `#mpP{right:10px;top:50px;width:min(330px,calc(100% - 20px));max-height:calc(100% - 60px);padding:12px 14px;z-index:5}
    #mpP input{font:600 16px/1.2 inherit;background:#11151b;color:var(--text);border:1px solid var(--line);border-radius:6px;padding:8px 9px;width:100%;min-width:0}
    #mpP .rw{display:flex;gap:6px;margin:8px 0} #mpP .code{font-size:30px;font-weight:700;letter-spacing:.05em;color:var(--accent);user-select:all;-webkit-user-select:all}
    #mpP li{display:flex;align-items:center;gap:8px;padding:5px 0;border-top:1px solid var(--line)} #mpP ul{list-style:none;margin:8px 0;padding:0} #mpP li span{flex:1;overflow-wrap:anywhere}
    #mpP i{flex:none;width:12px;height:12px;border-radius:3px} #mpP li button{padding:2px 8px}
    #mpT{position:fixed;left:50%;top:64px;transform:translateX(-50%);background:rgba(14,17,22,.88);border:1px solid var(--line);border-radius:8px;padding:6px 12px;pointer-events:none;opacity:0;transition:opacity .2s;z-index:6;max-width:90%}`;
  document.head.append(css);
  const btn = document.createElement('button'); btn.id = 'bMp'; btn.textContent = 'Multiplayer'; $('bMap').before(btn);
  const panel = document.createElement('div'); panel.id = 'mpP'; panel.className = 'panel'; document.body.append(panel);
  const toastEl = document.createElement('div'); toastEl.id = 'mpT'; toastEl.setAttribute('role', 'status'); document.body.append(toastEl);
  for (const t of ['keydown', 'keyup']) panel.addEventListener(t, e => e.stopPropagation());   // typing must not trigger the simulator's shortcuts
  panel.innerHTML = `<h2>Multiplayer</h2>
    <div id="mpOff"><div class="muted">Free flight with friends on ${MAPS[MAP]}. Up to ${MAX} drones.</div>
      <div class="rw"><input id="mpName" aria-label="Your name" placeholder="your name" maxlength="16" autocomplete="off" autocorrect="off" spellcheck="false"></div>
      <div class="rw"><button id="mpHost" class="primary" style="flex:1">Host a room</button></div>
      <div class="rw"><input id="mpCode" class="mono" aria-label="Room code" placeholder="CODE" maxlength="11" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase"><button id="mpJoin">Join</button></div></div>
    <div id="mpOn" hidden><div id="mpHostBox"><div class="muted">Send this code to your friends</div><div class="code mono" id="mpShow"></div><div class="rw"><button id="mpLink">Copy link</button><button id="mpNew">New code</button></div></div>
      <ul id="mpList"></ul><div class="muted" id="mpTip"></div><div class="rw"><button id="mpLeave">Leave room</button></div></div>
    <div id="mpMsg" role="status" style="margin-top:6px"></div>
    <div class="muted" style="margin-top:10px">The host can see every player's IP address, and players can see the host's. Play with people you trust.</div>`;
  btn.onclick = () => { panel.classList.toggle('open'); $('opts').classList.remove('open'); };
  $('bOpts').addEventListener('click', () => panel.classList.remove('open'));
  const say = (t, bad) => { $('mpMsg').textContent = t || ''; $('mpMsg').style.color = bad ? 'var(--bad)' : ''; };
  let toastT = 0; const toast = t => { toastEl.textContent = t; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.opacity = 0; }, 3000); };
  try { $('mpName').value = clean(localStorage.getItem('fpvsite.name')); } catch (e) {}

  /* ---------- state ---------- */
  let role = 'off', peer = null, code = '', me = 0, seq = 0, sendT = 0, tickT = 0, giveUp = 0, conn = null, chan = null, lastHost = 0, busy = false;
  const roster = new Map();   // id -> { name, color }
  const guests = new Map();   // host only: id -> { conn, chan, last, n, nT }
  const drones = new Map();   // id -> remote drone
  const olds = [];            // host only: earlier doors, closed to newcomers but still carrying their guests

  function loadLib() {
    if (window.Peer) return Promise.resolve();
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.onload = () => ok(); s.onerror = () => { s.remove(); no(new Error('lib')); }; document.head.append(s); });
  }
  function newCode() { let s = ''; while (s.length < 8) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) s += ABC[b % 31]; } return s; }
  const myName = () => { const n = clean($('mpName').value) || 'Pilot'; try { localStorage.setItem('fpvsite.name', n); } catch (e) {} return n; };
  const openChan = c => { const k = c.peerConnection.createDataChannel('pos', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }); k.binaryType = 'arraybuffer'; return k; };
  const push = (k, buf) => { if (k && k.readyState === 'open' && k.bufferedAmount < 8000) { try { k.send(buf); } catch (e) {} } };

  function leave(msg, bad) {
    const p = peer; peer = null; role = 'off'; busy = false; clearInterval(sendT); clearInterval(tickT); clearTimeout(giveUp);
    if (p) p.destroy(); while (olds.length) olds.pop().destroy(); for (const id of [...drones.keys()]) dropDrone(id);
    roster.clear(); guests.clear(); conn = chan = null; code = ''; ui(); say(msg, bad);
  }
  function ui() {
    const on = role !== 'off'; $('mpOff').hidden = on; $('mpOn').hidden = !on; $('mpHostBox').hidden = role !== 'host';
    btn.textContent = on ? 'Multiplayer ' + roster.size : 'Multiplayer'; btn.classList.toggle('primary', on);
    $('mpShow').textContent = code ? code.slice(0, 4) + '-' + code.slice(4) : '····';
    $('mpTip').textContent = role === 'host' ? 'You are the host: if you close this page, the room ends.' : '';
    const ul = $('mpList'); ul.textContent = '';
    for (const [id, r] of roster) {
      const li = document.createElement('li'), sw = document.createElement('i'), nm = document.createElement('span'); sw.style.background = r.color;
      nm.textContent = r.name + (id === me ? ' (you)' : id === 0 ? ' (host)' : ''); li.append(sw, nm);
      if (role === 'host' && id !== 0) { const b = document.createElement('button'); b.textContent = 'Remove'; b.onclick = () => kick(id); li.append(b); }
      ul.append(li);
    }
  }
  function begin() { clearInterval(sendT); clearInterval(tickT); sendT = setInterval(sendMine, 1000 / HZ); tickT = setInterval(tick, 2000); ui(); }

  /* ---------- host ---------- */
  async function host() {
    if (busy || role !== 'off') return; busy = true; say('Opening the room…');
    const name = myName(); try { await loadLib(); } catch (e) { busy = false; return say('Could not load the connection library. Are you online?', true); }
    if (!busy) return; role = 'host'; me = 0; roster.clear(); roster.set(0, { name, color: COLORS[0] }); listen(); begin();
  }
  function listen() {   // (re)opens the door with a new code; players already in stay in, because their link is direct
    const old = peer, c = newCode(), p = peer = new window.Peer(PREFIX + c, { config: ICE, debug: 0 }); if (old) { old.removeAllListeners && old.removeAllListeners('disconnected'); olds.push(old); old.disconnect(); }
    code = ''; ui();
    p.on('open', () => { if (peer !== p) return; code = c; say(''); ui(); });
    p.on('disconnected', () => { if (peer === p && !p.destroyed) setTimeout(() => { if (peer === p && p.disconnected && !p.destroyed) p.reconnect(); }, 2000); });
    p.on('error', e => { if (peer !== p) return; if (e.type === 'unavailable-id') return listen(); if (!code) say('Could not open the room (' + e.type + '). Try again.', true); });
    p.on('connection', k => { if (peer !== p || role !== 'host') return k.close(); k.on('open', () => admit(k)); });
  }
  function freeId() { for (let i = 1; i < MAX; i++) if (!roster.has(i)) return i; return -1; }
  function admit(k) {
    let id = -1; const guard = setTimeout(() => { if (id < 0) k.close(); }, 10000);
    k.on('data', m => {
      if (id >= 0 || !m || typeof m !== 'object' || m.t !== 'hi') return;   // the only thing a guest can say on this channel
      const no = why => { try { k.send({ t: 'no', why, map: MAP }); } catch (e) {} setTimeout(() => k.close(), 800); };
      if (m.v !== V) return no('version'); if (m.map !== MAP) return no('map'); const f = freeId(); if (f < 0) return no('full');
      clearTimeout(guard); id = f; const name = clean(m.name) || 'Pilot', g = { conn: k, chan: openChan(k), last: now(), n: 0, nT: now() };
      guests.set(id, g); roster.set(id, { name, color: COLORS[id] });
      g.chan.onmessage = e => {
        const t = now(); if (t - g.nT > 1000) { g.nT = t; g.n = 0; } if (++g.n > HZ * 3) return;   // flood guard
        const s = parse(e.data); if (!s) return; g.last = t;
        new DataView(e.data).setUint8(1, id);   // the host stamps the sender: nobody can speak for someone else
        place(id, s); for (const [o, h] of guests) if (o !== id) push(h.chan, e.data);
      };
      k.send({ t: 'in', id, map: MAP }); share(); toast(name + ' joined');
    });
    k.on('close', () => { clearTimeout(guard); if (id >= 0 && guests.has(id) && guests.get(id).conn === k) gone(id); });
  }
  function share() { const list = [...roster].map(([id, r]) => [id, r.name]); for (const g of guests.values()) { try { g.conn.send({ t: 'who', list }); } catch (e) {} } ui(); }
  function gone(id, how) { const r = roster.get(id); guests.delete(id); roster.delete(id); dropDrone(id); if (r) toast(r.name + (how || ' left')); share(); }
  function kick(id) { const g = guests.get(id); if (!g) return; try { g.conn.send({ t: 'out' }); } catch (e) {} setTimeout(() => g.conn.close(), 300); gone(id, ' was removed'); listen(); }   // new code, so they cannot walk back in

  /* ---------- guest ---------- */
  async function join() {
    if (busy || role !== 'off') return; const c = $('mpCode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 8) return say('The code has 8 characters.', true);
    busy = true; say('Joining…'); const name = myName();
    try { await loadLib(); } catch (e) { busy = false; return say('Could not load the connection library. Are you online?', true); }
    if (!busy) return; const p = peer = new window.Peer({ config: ICE, debug: 0 });
    giveUp = setTimeout(() => { if (peer === p) leave('No answer. Some networks, such as mobile data, block direct connections.', true); }, 20000);
    p.on('error', e => { if (peer !== p || role === 'guest') return; leave(e.type === 'peer-unavailable' ? 'Room not found. Check the code with the host.' : 'Could not connect (' + e.type + ').', true); });
    p.on('open', () => {
      if (peer !== p || conn) return; const k = conn = p.connect(PREFIX + c, { reliable: true });
      k.on('open', () => { if (peer === p) k.send({ t: 'hi', v: V, map: MAP, name }); });
      k.on('close', () => { if (peer === p) leave('The room has ended.', true); });
      k.on('data', m => {
        if (peer !== p || !m || typeof m !== 'object') return; lastHost = now();
        if (m.t === 'in' && role !== 'guest' && Number.isInteger(m.id) && m.id > 0 && m.id < MAX) {
          clearTimeout(giveUp); role = 'guest'; me = m.id; chan = openChan(k); say('');
          chan.onmessage = e => { lastHost = now(); const s = parse(e.data), id = s && new DataView(e.data).getUint8(1); if (s && id !== me && roster.has(id)) place(id, s); };
          begin(); toast('You are in');
        } else if (m.t === 'who' && role === 'guest' && Array.isArray(m.list)) {
          const seen = new Set(), first = !roster.size;
          for (const x of m.list.slice(0, MAX)) { if (!Array.isArray(x) || !Number.isInteger(x[0]) || x[0] < 0 || x[0] >= MAX) continue; const n = clean(x[1]) || 'Pilot'; seen.add(x[0]); if (!first && !roster.has(x[0])) toast(n + ' joined'); roster.set(x[0], { name: n, color: COLORS[x[0]] }); }
          for (const id of [...roster.keys()]) if (!seen.has(id)) { toast(roster.get(id).name + ' left'); roster.delete(id); dropDrone(id); } ui();
        } else if (m.t === 'out') leave('The host removed you from the room.', true);
        else if (m.t === 'no') {
          if (m.why === 'map' && MAPS[m.map] && m.map !== MAP) { leave('', false); const a = document.createElement('a'); a.href = m.map + '.html#room=' + c; a.style.color = 'var(--accent)'; a.textContent = 'This room is on ' + MAPS[m.map] + '. Go there'; $('mpMsg').append(a); }
          else leave(m.why === 'full' ? 'The room is full.' : 'The host has a different version. Reload both pages.', true);
        }
      });
    });
  }
  function tick() {
    if (role === 'host') { for (const [id, g] of guests) { if (now() - g.last > SILENT) { g.conn.close(); gone(id, ' lost connection'); } else { try { g.conn.send({ t: 'hb' }); } catch (e) {} } } }
    else if (role === 'guest' && now() - lastHost > SILENT) leave('Connection to the host was lost.', true);
  }

  /* ---------- positions: 40 bytes, [type, id, 0, 0, seq u32, time u32, x y z f32, qx qy qz qw f32] ---------- */
  function sendMine() {
    const f = window.__fpv; if (!f || role === 'off') return; const p = f.st.p, q = f.st.q, d = new DataView(new ArrayBuffer(40));
    d.setUint8(0, 10); d.setUint8(1, me); d.setUint32(4, ++seq); d.setUint32(8, now() >>> 0); [p.x, p.y, p.z, q.x, q.y, q.z, q.w].forEach((v, i) => d.setFloat32(12 + i * 4, v));
    if (role === 'host') for (const g of guests.values()) push(g.chan, d.buffer); else push(chan, d.buffer);
  }
  function parse(b) {
    if (!(b instanceof ArrayBuffer) || b.byteLength !== 40) return null; const d = new DataView(b); if (d.getUint8(0) !== 10) return null;
    const v = []; for (let i = 0; i < 7; i++) { const x = d.getFloat32(12 + i * 4); if (!Number.isFinite(x)) return null; v.push(x); }
    if (Math.abs(v[0]) > 1e5 || Math.abs(v[1]) > 1e5 || Math.abs(v[2]) > 1e5) return null; const l = Math.hypot(v[3], v[4], v[5], v[6]); if (l < .5 || l > 1.5) return null;
    return { seq: d.getUint32(4), t: d.getUint32(8), p: v.slice(0, 3), q: v.slice(3).map(x => x / l) };
  }

  /* ---------- the other drones ---------- */
  let T = null, world = null, S = 1;
  function ready() { if (T) return true; const f = window.__fpv; if (!f || !f.THREE) return false; T = f.THREE; world = f.world; S = f.scale || 1; return true; }
  function model(color) {
    // body frame: +x nose, +y left, +z up. Chunky on purpose, to read at a distance: coloured top with an antenna, dark
    // belly with a white cross, yellow nose, pale propellers in front and red ones at the back
    const g = new T.Group(), M = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: c, fog: false }, o)), add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    const top = M(color), dark = M('#10151e'), mid = M('#5a6780'), white = M('#ffffff'), red = M('#ff2d4f'), spin = [];
    add(new T.BoxGeometry(.8, .42, .14), top, 0, 0, .13); add(new T.BoxGeometry(.8, .42, .12), dark, 0, 0, 0);
    for (const s of [1, -1]) add(new T.BoxGeometry(.66, .1, .02), white, 0, 0, -.07).rotation.z = s * .5;
    add(new T.ConeGeometry(.2, .42, 4), M('#ffe03a'), .6, 0, .06).rotation.z = -Math.PI / 2;
    add(new T.BoxGeometry(.05, .05, .5), top, -.28, 0, .42); add(new T.SphereGeometry(.1, 8, 6), top, -.28, 0, .7);
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const c = x > 0 ? white : red, tint = x > 0 ? '#ffffff' : '#ff2d4f';
      add(new T.BoxGeometry(.8, .11, .08), mid, x * .3, y * .3, .04).rotation.z = Math.atan2(y, x);
      add(new T.CylinderGeometry(.07, .07, .18, 6), c, x * .58, y * .58, .12).rotation.x = Math.PI / 2;
      add(new T.CircleGeometry(.36, 20), M(tint, { side: T.DoubleSide, transparent: true, opacity: .35, depthWrite: false }), x * .58, y * .58, .21);
      add(new T.TorusGeometry(.36, .035, 5, 20), c, x * .58, y * .58, .21);
      spin.push(add(new T.BoxGeometry(.66, .08, .02), c, x * .58, y * .58, .22));
    }
    g.userData.spin = spin; return g;
  }
  function label(name, color) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.font = '700 60px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 12; x.lineJoin = 'round'; x.strokeStyle = '#07090f'; x.strokeText(name, 256, 48, 490); x.fillStyle = color; x.fillText(name, 256, 48, 490);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return new T.Mesh(new T.PlaneGeometry(3.2, .6), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }));
  }
  const NT = 90;
  function makeDrone(id) {
    const r = roster.get(id), g = model(r.color), l = label(r.name, r.color), geo = new T.BufferGeometry(), c = new T.Color(r.color);
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(NT * 6), 3)); geo.setAttribute('color', new T.BufferAttribute(new Float32Array(NT * 8), 4));
    const ix = []; for (let i = 0; i < NT - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(ix);
    const trail = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })); trail.frustumCulled = false; trail.renderOrder = 2; l.renderOrder = 3;
    world.add(g, l, trail); g.visible = l.visible = trail.visible = false;
    return { g, l, trail, c, snaps: [], off: null, seq: -1, pts: [], p: new T.Vector3(), q: new T.Quaternion(), name: r.name };
  }
  function dropDrone(id) { const d = drones.get(id); if (!d) return; drones.delete(id); for (const o of [d.g, d.l, d.trail]) { world.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); } }
  function place(id, s) {
    if (!ready() || !roster.has(id)) return; let d = drones.get(id); if (!d) drones.set(id, d = makeDrone(id));
    if (s.seq <= d.seq) { if (d.seq - s.seq < 1000) return; d.snaps.length = 0; d.off = null; } d.seq = s.seq;
    const o = now() - s.t; d.off = d.off === null || Math.abs(o - d.off) > 2000 ? o : o < d.off ? o : d.off + (o - d.off) * .01;   // sender clock -> our clock
    const last = d.snaps[d.snaps.length - 1]; if (last && Math.hypot(s.p[0] - last.p[0], s.p[1] - last.p[1], s.p[2] - last.p[2]) > 15 * S) { d.snaps.length = 0; d.pts.length = 0; }   // reset or new start point: jump, no streak
    d.snaps.push(s); if (d.snaps.length > 40) d.snaps.shift();
  }
  let qa, qb, va, vb, vc, prev = 0;
  function frame() {
    requestAnimationFrame(frame); if (!drones.size || !ready()) return;
    if (!qa) { qa = new T.Quaternion(); qb = new T.Quaternion(); va = new T.Vector3(); vb = new T.Vector3(); vc = new T.Vector3(); }
    const f = window.__fpv, eye = f.st.p, t = now(), dt = Math.min(.1, (t - prev) / 1000); prev = t;
    for (const d of drones.values()) {
      const at = t - d.off - DELAY, s = d.snaps; if (!s.length) continue; while (s.length > 2 && s[1].t <= at) s.shift();
      const a = s[0], b = s[1] || a, k = b === a ? 0 : Math.max(0, Math.min(1, (at - a.t) / Math.max(1, b.t - a.t)));
      d.p.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k); d.q.copy(qa.fromArray(a.q)).slerp(qb.fromArray(b.q), k);
      const dist = Math.max(.01, d.p.distanceTo(eye)), sc = S * Math.max(.8, Math.min(7, dist / (7 * S)));   // grows with distance so it stays readable
      d.g.visible = d.l.visible = d.trail.visible = true; d.g.position.copy(d.p); d.g.quaternion.copy(d.q); d.g.scale.setScalar(sc); d.g.userData.spin.forEach((m, i) => { m.rotation.z += (i % 3 ? 1 : -1) * dt * 28; });
      d.l.position.copy(d.p); d.l.position.z += 1.25 * sc; d.l.scale.setScalar(sc); vb.copy(eye).sub(d.l.position); vb.z = 0; if (vb.lengthSq() < 1e-6) vb.set(1, 0, 0); vb.normalize(); d.l.quaternion.setFromRotationMatrix(M4(vb));
      // trail
      const P = d.pts, z = P[P.length - 1]; if (!z || t - z.t > TRAIL / (NT - 2)) P.push({ t, x: d.p.x, y: d.p.y, z: d.p.z }); while (P.length && (t - P[0].t > TRAIL || P.length > NT - 1)) P.shift();
      const pos = d.trail.geometry.attributes.position.array, col = d.trail.geometry.attributes.color.array, n = P.length;
      for (let i = 0; i < NT; i++) {
        const e = P[Math.min(i, n - 1)] || d.p, h = i >= n - 1 ? d.p : P[i + 1], w = i >= n ? d.p : e, age = i >= n ? 0 : (t - e.t) / TRAIL;
        va.set(h.x - e.x, h.y - e.y, h.z - e.z); vb.set(eye.x - w.x, eye.y - w.y, eye.z - w.z); const D = vb.length(); vc.crossVectors(va, vb); if (vc.lengthSq() < 1e-9) vc.set(0, 0, 1); vc.normalize().multiplyScalar(Math.max(.05 * S, D * .0035) * (1 - age * .6));
        const o = i * 6; pos[o] = w.x + vc.x; pos[o + 1] = w.y + vc.y; pos[o + 2] = w.z + vc.z; pos[o + 3] = w.x - vc.x; pos[o + 4] = w.y - vc.y; pos[o + 5] = w.z - vc.z;
        const al = Math.max(0, 1 - age) * .75; for (const j of [i * 8, i * 8 + 4]) { col[j] = d.c.r; col[j + 1] = d.c.g; col[j + 2] = d.c.b; col[j + 3] = al; }
      }
      d.trail.geometry.attributes.position.needsUpdate = d.trail.geometry.attributes.color.needsUpdate = true;
    }
  }
  let m4 = null, ux, uz; function M4(n) { if (!m4) { m4 = new T.Matrix4(); ux = new T.Vector3(); uz = new T.Vector3(0, 0, 1); } ux.crossVectors(uz, n).normalize(); return m4.makeBasis(ux, uz, n); }   // upright sign facing the viewer
  requestAnimationFrame(frame);

  $('mpHost').onclick = host; $('mpJoin').onclick = join; $('mpNew').onclick = listen; $('mpLeave').onclick = () => leave('You left the room.');
  $('mpCode').onkeydown = e => { if (e.key === 'Enter') join(); };
  $('mpLink').onclick = async () => { if (!code) return; const u = location.origin + location.pathname + '#room=' + code; try { await navigator.clipboard.writeText(u); say('Link copied.'); } catch (e) { say(u); } };
  const m = /[#&]room=([A-Za-z0-9-]{8,9})/.exec(location.hash);   // invitation link: the code stays after the #, so it is never sent to the site
  if (m) { $('mpCode').value = m[1].toUpperCase(); panel.classList.add('open'); say('Type your name and tap Join.'); try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  window.__mp = { drones, roster };
})();
