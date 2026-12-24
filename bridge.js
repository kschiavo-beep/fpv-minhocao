/* Wi-Fi bridge, simulator side.
   For devices that do not see the radio (e.g. an iPad with a DJI FPV Remote Controller 3): bridge.html runs on a
   computer that does see it and sends the sticks here over WebRTC. This file adds the "Wi-Fi bridge" box to the Radio
   panel and offers the remote radio as one more gamepad (window.fpvBridgePad), read by listPads() in the simulator. */
(() => {
  'use strict';
  const PREFIX = 'fpv-minhocao-rc-', STALE = 500, PAD_INDEX = 90;
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };   // STUN only: no relay server
  const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
  const SRI = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';

  let peer = null, conn = null, ch = null, state = 'off', lastSeq = -1, lastRx = 0, rtt = null, timer = 0, giveUp = 0, shown = false, noRadio = false;
  const pad = { index: PAD_INDEX, id: 'Wi-Fi bridge radio', connected: true, axes: [], buttons: [] };
  // null when there is no fresh data: the simulator then acts as if the radio was unplugged (throttle at zero)
  window.fpvBridgePad = () => state === 'on' && pad.axes.length && performance.now() - lastRx < STALE ? pad : null;

  const panel = document.querySelector('#calib .cols');
  if (!panel) return;
  const box = document.createElement('div');
  box.className = 'wiz'; box.id = 'bridgeBox';
  box.innerHTML = `<div><b>Wi-Fi bridge</b>: radio plugged into a computer. Open <span class="mono">bridge.html</span> there and type its code here.</div>
    <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
      <input id="brCode" class="mono" type="text" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" maxlength="11" placeholder="CODE" aria-label="Bridge code"
        style="width:150px;font-size:16px;letter-spacing:.1em;text-transform:uppercase;background:#11151b;color:var(--text);border:1px solid var(--line);border-radius:6px;padding:6px 8px">
      <button id="brGo" class="primary">Connect</button></div>
    <div id="brMsg" class="muted" role="status" style="margin-top:6px"></div>`;
  panel.before(box);
  const $ = id => document.getElementById(id), say = (t, bad) => { $('brMsg').textContent = t; $('brMsg').style.color = bad ? 'var(--bad)' : ''; };
  // the simulator has single-key shortcuts (R, C, Space...): typing the code must not trigger them
  for (const t of ['keydown', 'keyup']) $('brCode').addEventListener(t, e => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Enter') start(); });
  $('brGo').onclick = () => (state === 'off' ? start() : stop('Disconnected.'));

  const refresh = () => window.dispatchEvent(new Event('gamepadconnected'));   // makes the Radio panel list controllers again
  function setShown(v) { if (v !== shown) { shown = v; refresh(); } }

  function loadLib() {
    if (window.Peer) return Promise.resolve();
    return new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = LIB; s.integrity = SRI; s.crossOrigin = 'anonymous';
      s.onload = () => ok(); s.onerror = () => { s.remove(); no(new Error('lib')); };
      document.head.append(s);
    });
  }
  function stop(msg, bad) {
    state = 'off'; clearInterval(timer); clearTimeout(giveUp);
    const p = peer; peer = conn = ch = null; if (p) p.destroy();
    pad.axes = []; pad.buttons = []; rtt = null; setShown(false);
    $('brGo').textContent = 'Connect'; say(msg || '', bad);
  }
  async function start() {
    if (state !== 'off') return;
    const code = $('brCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 8) return say('The code has 8 characters.', true);
    state = 'connecting'; $('brGo').textContent = 'Cancel'; say('Connecting…');
    try { await loadLib(); } catch (e) { if (state === 'connecting') stop('Could not load the connection library. Is this device online?', true); return; }
    if (state !== 'connecting' || peer) return;
    const me = peer = new window.Peer({ config: ICE, debug: 0 });
    giveUp = setTimeout(() => { if (peer === me) stop('No answer. Both devices must be on the same Wi-Fi (not a guest network).', true); }, 20000);
    me.on('error', e => {
      if (peer !== me || state === 'on') return;
      stop(e.type === 'peer-unavailable' ? 'Code not found. Each code works once: check the one on the computer now.' : 'Could not connect (' + e.type + ').', true);
    });
    me.on('open', () => {
      if (peer !== me) return;
      conn = me.connect(PREFIX + code, { reliable: true });
      conn.on('open', () => { if (peer === me) opened(me); });
      conn.on('close', () => { if (peer === me) stop('The computer closed the connection.', true); });
    });
  }
  function opened(me) {
    // own channel without retransmission: a late stick position is worthless, only the newest one matters
    ch = conn.peerConnection.createDataChannel('sticks', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
    ch.binaryType = 'arraybuffer'; ch.onmessage = e => { if (peer === me) receive(e.data); };
    clearTimeout(giveUp); lastSeq = -1; lastRx = performance.now(); state = 'on'; noRadio = false;
    $('brGo').textContent = 'Disconnect'; $('brCode').value = '';
    timer = setInterval(tick, 500); tick();
  }
  function tick() {
    if (ch && ch.readyState === 'open') { const b = new DataView(new ArrayBuffer(9)); b.setUint8(0, 2); b.setFloat64(1, performance.now()); try { ch.send(b.buffer); } catch (e) {} }
    const quiet = performance.now() - lastRx;
    if (quiet > 8000) return stop('Connection lost. Get a new code on the computer.', true);
    setShown(!!window.fpvBridgePad());
    if (quiet > STALE) say('No signal from the computer. Keep bridge.html visible on its screen.', true);
    else if (noRadio) say('Connected, but the computer sees no radio. Plug it in and move a stick.', true);
    else say('Connected.' + (rtt === null ? '' : ' Round trip ' + Math.round(rtt) + ' ms.'));
  }
  function receive(buf) {
    if (!(buf instanceof ArrayBuffer) || buf.byteLength < 8) return;
    const d = new DataView(buf), type = d.getUint8(0);
    if (type === 2 && buf.byteLength === 9) { const r = performance.now() - d.getFloat64(1); if (r >= 0 && r < 10000) rtt = rtt === null ? r : rtt * 0.7 + r * 0.3; return; }
    if (type !== 1) return;
    const na = d.getUint8(1), nb = d.getUint8(2), seq = d.getUint32(4);
    if (na > 32 || nb > 64 || buf.byteLength !== 8 + na * 4 + nb || seq <= lastSeq) return;   // malformed or older than what we have
    lastSeq = seq; lastRx = performance.now(); noRadio = na === 0;
    const axes = new Array(na), buttons = new Array(nb);
    for (let i = 0; i < na; i++) { const v = d.getFloat32(8 + i * 4); axes[i] = Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0; }
    for (let i = 0; i < nb; i++) { const v = d.getUint8(8 + na * 4 + i); buttons[i] = { pressed: v > 127, touched: v > 0, value: v / 255 }; }
    pad.axes = axes; pad.buttons = buttons;
  }
})();
