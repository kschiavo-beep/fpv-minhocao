/* ================= Réveillon na Paulista: palco, LED, torres, postes e público ================= */
if (LPJ.paulista) {
  const PJ = LPJ.paulista, S = PJ.stage, PG = new THREE.Group(); PG.scale.setScalar(PJ.S || 1); lpGroup.add(PG);   // palco e público desenhados em escala de projeto
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const addBox = (x0, x1, y0, y1, z0, z1, mat) => { const m = new THREE.Mesh(boxG, mat); m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); PG.add(m); return m; };
  const dark = new THREE.MeshLambertMaterial({ color: 0x25272c }), truss = new THREE.MeshLambertMaterial({ map: TEX.concrete, color: 0x9aa0a8 });
  // painel de LED: espiral em pixels e texto na fonte bitmap do jogo
  function ledTex(w, h, text, sc, seed) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    g.fillStyle = '#0a0614'; g.fillRect(0, 0, w, h);
    const R = rng32(seed), cx = w / 2, cy = h / 2, P = 8;
    for (let y = 0; y < h; y += P) for (let x = 0; x < w; x += P) {
      const a = Math.atan2(y - cy, x - cx), d = Math.hypot(x - cx, y - cy), k = Math.sin(a * 6 + d / 22);
      g.fillStyle = k > 0.35 ? '#ff2d9a' : (k < -0.35 ? '#2f6bff' : '#5a1aa8'); if (R() < 0.08) g.fillStyle = '#ffffff';
      g.fillRect(x + 1, y + 1, P - 2, P - 2);
    }
    if (text) textBlock(g, text, w * 0.06, h * 0.5 - 4.5 * sc, w * 0.88, sc, '#fff6d0', { shadow: '#ff2d9a' });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; ALLTEX.push(t); return t;
  }
  // plano vertical virado para +x (público); texto lido da avenida
  const ledPlane = (tex, w, h, x, y, z, back) => {
    const g = new THREE.PlaneGeometry(w, h); g.rotateX(Math.PI / 2); g.rotateZ(back ? -Math.PI / 2 : Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide, fog: true })); m.position.set(x, y, z); PG.add(m); return m;
  };
  // palco: plataforma, parede de fundo com LED, torres laterais, treliça, neon e refletores
  addBox(S.u0, S.u1, -S.hw, S.hw, 0, S.h, dark);
  addBox(S.u0, S.u0 + 1, -S.hw - 1, S.hw + 1, 0, 13, dark);
  ledPlane(ledTex(640, 320, 'FELIZ 2027', 9, 11), 20, 10.5, S.u0 + 1.03, 0, 7.75);
  for (const sg of [1, -1]) {
    addBox(-9.5, -6.5, sg * 11, sg * 15, 0, 14, dark);
    ledPlane(ledTex(128, 384, '', 4, 20 + sg), 4, 12, -6.47, sg * 13, 7.6);
    for (const ux of [S.u1 - 0.5, S.u0 + 0.5]) addBox(ux - 0.3, ux + 0.3, sg * 11.2, sg * 11.8, S.h, 15.5, truss);
    addBox(S.u0, S.u1, sg * 11.2, sg * 11.8, 15.2, 15.8, truss);
  }
  for (const ux of [S.u1 - 0.5, (S.u0 + S.u1) / 2, S.u0 + 0.5]) addBox(ux - 0.3, ux + 0.3, -11.8, 11.8, 15.2, 15.8, truss);
  const neon = [new THREE.MeshBasicMaterial({ color: 0xff3fae }), new THREE.MeshBasicMaterial({ color: 0x3f8cff })];
  for (let k = 0; k < 10; k++) addBox(S.u1 - 0.12, S.u1 + 0.04, -9.5 + k * 2, -8.3 + k * 2, S.h - 0.25, S.h - 0.05, neon[k % 2]);
  const spot = new THREE.MeshBasicMaterial({ color: 0xfff1b0 });
  for (const yy of [-9, -3, 3, 9]) addBox(-1.0, -0.4, yy - 0.3, yy + 0.3, 14.6, 15.1, spot);
  // torres de vídeo no canteiro, com "2027" dos dois lados
  const tTex = ledTex(256, 152, '2027', 7, 33);
  for (const u of PJ.towers) {
    addBox(u - 0.4, u + 0.4, -0.4, 0.4, 0.15, 8.2, truss); addBox(u - 0.35, u + 0.35, -3.4, 3.4, 8.0, 12.0, dark);
    ledPlane(tTex, 6.4, 3.8, u + 0.37, 0, 10.0); ledPlane(tTex, 6.4, 3.8, u - 0.37, 0, 10.0, true);
  }
  // postes de estádio no eixo da ciclovia e postes de rua nas calçadas
  const pole = new THREE.MeshLambertMaterial({ color: 0x8c9198 }), lampM = new THREE.MeshBasicMaterial({ color: 0xfff4c8 });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), zA = new THREE.Vector3(0, 0, 1);
  const inst = (geo, mat, list, fn) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => { fn(it); mtx.compose(pv, q, sc); m.setMatrixAt(i, mtx); }); PG.add(m); return m; };
  q.identity();
  inst(cyl, pole, PJ.posts, u => { sc.set(0.22, 0.22, 16); pv.set(u, 0, 0.15 + 8); });
  inst(boxG, dark, PJ.posts, u => { sc.set(0.7, 2.6, 1.0); pv.set(u, 0, 16.2); });
  inst(boxG, lampM, PJ.posts.flatMap(u => [[u + 0.36, 0], [u - 0.36, 0]]), ([x]) => { sc.set(0.04, 2.3, 0.75); pv.set(x, 0, 16.2); });
  const lampPos = PJ.lamps.flatMap(u => [[u, PJ.pista + 0.6, -1], [u, -PJ.pista - 0.6, 1]]);
  inst(cyl, pole, lampPos, ([x, y]) => { sc.set(0.12, 0.12, 8); pv.set(x, y, 0.15 + 4); });
  inst(boxG, lampM, lampPos, ([x, y, sg]) => { sc.set(0.5, 1.4, 0.25); pv.set(x, y + sg * 0.8, 8.1); });
  // público: corpo prismático colorido e cabeça, de frente para o palco (a maioria de branco, como no réveillon)
  const COLS = ['#f4f4f0', '#ff3b3b', '#2f6bff', '#ffd23f', '#2fbf71', '#ff7ab6', '#8b5cf6', '#2a2d33'];
  const body = new THREE.CylinderGeometry(0.21, 0.26, 1.35, 6).rotateX(Math.PI / 2).translate(0, 0, 0.675);
  const head = new THREE.IcosahedronGeometry(0.15, 0).translate(0, 0, 1.55);
  const bm = new THREE.InstancedMesh(body, new THREE.MeshLambertMaterial({ flatShading: true }), PJ.crowd.length);
  const hm2 = new THREE.InstancedMesh(head, new THREE.MeshLambertMaterial({ color: 0xc89a78, flatShading: true }), PJ.crowd.length);
  const cc = new THREE.Color();
  PJ.crowd.forEach(([x, y, z0, yaw, ci, k], i) => {
    q.setFromAxisAngle(zA, THREE.MathUtils.degToRad(yaw)); sc.set(k, k, k); pv.set(x, y, z0); mtx.compose(pv, q, sc);
    bm.setMatrixAt(i, mtx); hm2.setMatrixAt(i, mtx); cc.set(COLS[ci]); bm.setColorAt(i, cc);
  });
  PG.add(bm, hm2);
  applyTexFilter();

  /* ---------- fogos de artifício: sobem de trás do palco, estouram acima dos prédios e alguns rente ao skyline ---------- */
  const F = PJ.fw, MAXP = 8000;
  const fPos = new Float32Array(MAXP * 3), fCol = new Float32Array(MAXP * 3), fVel = new Float32Array(MAXP * 3), fBase = new Float32Array(MAXP * 3);
  const fLife = new Float32Array(MAXP), fMax = new Float32Array(MAXP), fDrag = new Float32Array(MAXP), fGrav = new Float32Array(MAXP), fTw = new Float32Array(MAXP);
  for (let i = 0; i < MAXP; i++) fPos[i * 3 + 2] = -1e4;
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3)); fGeo.setAttribute('color', new THREE.BufferAttribute(fCol, 3));
  const spr = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.85)'); gr.addColorStop(0.6, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const fMat = new THREE.PointsMaterial({ size: 4.2 * (PJ.S || 1), map: spr, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true });
  const fPts = new THREE.Points(fGeo, fMat); fPts.frustumCulled = false; lpGroup.add(fPts);
  let fNext = 0; const shells = [];
  const PAL = [[1, .25, .45], [1, .82, .25], [.35, .6, 1], [.4, 1, .55], [1, .45, 1], [1, .55, .15], [.75, .5, 1], [.3, 1, 1], [1, 1, 1], [1, .3, .2]];
  const fr = Math.random;
  function spark(x, y, z, vx, vy, vz, c, life, drag, grav, tw) {
    const i = fNext, o = i * 3; fNext = (fNext + 1) % MAXP;
    fPos[o] = x; fPos[o + 1] = y; fPos[o + 2] = z; fVel[o] = vx; fVel[o + 1] = vy; fVel[o + 2] = vz;
    fBase[o] = c[0]; fBase[o + 1] = c[1]; fBase[o + 2] = c[2]; fLife[i] = fMax[i] = life; fDrag[i] = drag; fGrav[i] = grav; fTw[i] = tw;
  }
  function launch() {
    const skyline = fr() < 0.3;   // ~30% estoura rente ao topo dos prédios, sobre as fachadas
    // todos saem do mesmo ponto, logo atrás do palco, e se abrem em leque no céu
    const LX = (S.u0 - 30) * (PJ.S || 1), x0 = LX + (fr() - 0.5) * 8, y0 = (fr() - 0.5) * 8;
    let tx = LX - 40 + (fr() - 0.5) * 220, ty = (fr() - 0.5) * 2 * F.yw * 1.4, tz = F.skyline * 0.95 + fr() * (F.top * 1.2 - F.skyline * 0.95);
    if (skyline) { const sg = fr() < 0.5 ? 1 : -1; ty = sg * (F.front + 10 + fr() * 60); tx = LX + 20 + fr() * 200; tz = F.skyline * (0.82 + fr() * 0.28); }
    const T = 2.4 + fr() * 1.2, g = 9.8;
    shells.push({ x: x0, y: y0, z: 2, vx: (tx - x0) / T, vy: (ty - y0) / T, vz: (tz - 2) / T + 0.5 * g * T, t: T, kind: Math.floor(fr() * 5),
      c1: PAL[Math.floor(fr() * PAL.length)], c2: PAL[Math.floor(fr() * PAL.length)], R: (skyline ? 0.8 : 1) * (55 + fr() * 50) });
  }
  function explode(sh) {
    const { x, y, z, kind, c1, c2, R } = sh, n = kind === 3 ? 55 : 115;
    const ax = fr() * 6.28, tilt = fr() * 1.2;
    for (let k = 0; k < n; k++) {
      let dx, dy, dz;
      if (kind === 1) { const a = k / n * 6.28; dx = Math.cos(a); dy = Math.sin(a) * Math.cos(tilt); dz = Math.sin(a) * Math.sin(tilt); }   // anel
      else { const u = fr() * 2 - 1, a = fr() * 6.28, r = Math.sqrt(1 - u * u); dx = r * Math.cos(a); dy = r * Math.sin(a); dz = u; }
      const sp = R * (kind === 1 ? 1 : (0.75 + fr() * 0.3)), col = (kind === 2 && k % 2) ? c2 : c1;
      if (kind === 3) spark(x, y, z, dx * sp * 0.7, dy * sp * 0.7, dz * sp * 0.7, [1, .72, .3], 3.6 + fr(), 0.9, 6.5, 0);   // salgueiro dourado
      else spark(x, y, z, dx * sp, dy * sp, dz * sp, col, 1.8 + fr() * 0.9, 1.6, 9, kind === 4 ? 1 : 0);   // peônia, anel, duas cores, crisântemo cintilante
    }
    for (let k = 0; k < 10; k++) spark(x, y, z, (fr() - .5) * 8, (fr() - .5) * 8, (fr() - .5) * 8, [1, 1, .9], 0.25, 0, 0, 0);   // clarão
    boom(Math.hypot(x - st.p.x, y - st.p.y, z - st.p.z));
    burstLight(x, y, z, c1);
  }
  let fx = null, nextLaunch = 0, fLast = performance.now();
  function boom(d) {   // estrondo curto, mais fraco e atrasado com a distância (som a 343 m/s)
    try { if (!fx) fx = new (window.AudioContext || window.webkitAudioContext)(); if (fx.state !== 'running') return;
      const len = 0.9, b = fx.createBuffer(1, fx.sampleRate * len, fx.sampleRate), dd = b.getChannelData(0);
      for (let i = 0; i < dd.length; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / dd.length, 3);
      const n = fx.createBufferSource(), lp = fx.createBiquadFilter(), gn = fx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 500;
      gn.gain.value = Math.min(0.5, 120 / (d + 60)); n.buffer = b; n.connect(lp).connect(gn).connect(fx.destination); n.start(fx.currentTime + d / 343);
    } catch (e) {}
  }
  addEventListener('pointerdown', () => { try { fx = fx || new (window.AudioContext || window.webkitAudioContext)(); fx.resume(); } catch (e) {} });
  addEventListener('keydown', () => { try { fx = fx || new (window.AudioContext || window.webkitAudioContext)(); fx.resume(); } catch (e) {} });
  /* ---------- noite: céu em degradê, estrelas, lua e canhões de luz do palco ---------- */
  {
    const skyG = new THREE.SphereGeometry(2500, 32, 16);
    const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vD; void main(){ float h = vD.y; vec3 hor = vec3(0.22, 0.13, 0.32), mid = vec3(0.05, 0.07, 0.2), top = vec3(0.01, 0.015, 0.06);\n' +
        ' vec3 c = h < 0.18 ? mix(hor, mid, smoothstep(-0.05, 0.18, h)) : mix(mid, top, smoothstep(0.18, 0.75, h)); gl_FragColor = vec4(c, 1.0);\n #include <colorspace_fragment>\n }' });
    const skyGrp = new THREE.Group(); scene.add(skyGrp); const sky = new THREE.Mesh(skyG, skyM); sky.renderOrder = -10; skyGrp.add(sky);
    const NSt = 2600, sp = new Float32Array(NSt * 3), scol = new Float32Array(NSt * 3);
    for (let i = 0; i < NSt; i++) { const u = 0.08 + Math.random() * 0.92, a = Math.random() * 6.28, r = Math.sqrt(1 - u * u), b = 0.6 + Math.random() * 0.6;
      sp[i * 3] = r * Math.cos(a) * 2350; sp[i * 3 + 1] = u * 2350; sp[i * 3 + 2] = r * Math.sin(a) * 2350; scol[i * 3] = b; scol[i * 3 + 1] = b; scol[i * 3 + 2] = b * (0.9 + Math.random() * 0.2); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(scol, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true, map: spr, blending: THREE.AdditiveBlending }));
    stars.renderOrder = -9; skyGrp.add(stars);
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: spr, color: 0xfff6dd, fog: false, depthWrite: false }));
    moon.scale.set(120, 120, 1); moon.position.set(900, 1250, -1800); moon.renderOrder = -8; skyGrp.add(moon);
    window.__fpvSky = skyGrp;
  }
  const beams = [];
  {
    const bg = new THREE.CylinderGeometry(22, 0.6, 520, 20, 1, true).translate(0, 260, 0).rotateX(Math.PI / 2);   // abre para cima (+z)
    const BC = [0x7fb2ff, 0xff7ad9, 0xffffff, 0x9d7bff, 0x7fffd4, 0xffd27f];
    for (let k = 0; k < 6; k++) {
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uC: { value: new THREE.Color(BC[k]) } },
        vertexShader: 'varying float vH; void main(){ vH = position.z / 520.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 uC; varying float vH; void main(){ gl_FragColor = vec4(uC * 0.16 * pow(1.0 - vH, 1.6), 1.0); }' });
      const b = new THREE.Mesh(bg, m); const sS = PJ.S || 1;
      b.position.set((S.u0 + 1.5) * sS, (-9 + k * 3.6) * sS, 15.4 * sS); b.frustumCulled = false; lpGroup.add(b); beams.push({ b, ph: k * 1.1, sp: 0.25 + k * 0.05 });
    }
  }
  /* luzes fixas do palco (para chão/fachadas) e luzes de verdade para público, postes e árvores */
  { const sS = PJ.S || 1;
    PLV[0].set((S.u0 + 4) * sS, 0, 7 * sS, 130 * sS); PCV[0].setRGB(4.2, 1.1, 2.8);
    PLV[1].set(-5 * sS, 13 * sS, 8 * sS, 70 * sS); PCV[1].setRGB(1.1, 1.8, 4.2);
    PLV[2].set(-5 * sS, -13 * sS, 8 * sS, 70 * sS); PCV[2].setRGB(1.1, 1.8, 4.2);
  }
  const stageL = new THREE.PointLight(0xff5ab4, 900, 140 * (PJ.S || 1), 1.2); stageL.position.set((S.u0 + 6) * (PJ.S || 1), 0, 10 * (PJ.S || 1)); lpGroup.add(stageL);
  const flashL = new THREE.PointLight(0xffffff, 0, 1400, 0); lpGroup.add(flashL);
  let plNext = 3; const plLife = new Float32Array(PL_N), plBase = PCV.map(c => c.clone());
  function burstLight(x, y, z, c) { const i = plNext; plNext = plNext + 1 >= PL_N ? 3 : plNext + 1; PLV[i].set(x, y, z, 650); plBase[i].setRGB(c[0], c[1], c[2]).multiplyScalar(2.6); plLife[i] = 1;
    flashL.position.set(x, y, z); flashL.color.setRGB(c[0], c[1], c[2]); flashL.intensity = 2.5; }
  window.__fwTick = () => {
    const now = performance.now(), dt = Math.min(0.05, (now - fLast) / 1000), t = now / 1000; fLast = now;
    fPts.visible = cfg.view === 'lowpoly' || cfg.view === 'mesh' || cfg.view === 'both';
    if (window.__fpvSky) window.__fpvSky.position.copy(camera.position);
    for (const bm of beams) { bm.b.rotation.set(Math.sin(t * bm.sp + bm.ph) * 0.45 - 0.25, Math.cos(t * bm.sp * 0.8 + bm.ph) * 0.35, 0); }
    for (let i = 3; i < PL_N; i++) { if (plLife[i] > 0) { plLife[i] = Math.max(0, plLife[i] - dt / 1.3); PCV[i].copy(plBase[i]).multiplyScalar(plLife[i] * plLife[i]); } else PCV[i].setRGB(0, 0, 0); }
    flashL.intensity *= Math.exp(-dt * 3.2);
    if (paused) return;
    nextLaunch -= dt;
    if (nextLaunch <= 0) { const salvo = fr() < 0.25 ? 3 + Math.floor(fr() * 3) : 1; for (let k = 0; k < salvo; k++) launch(); nextLaunch = 0.45 + fr() * 1.1; }
    for (let k = shells.length - 1; k >= 0; k--) {
      const sh = shells[k]; sh.t -= dt; sh.vz -= 9.8 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.z += sh.vz * dt;
      spark(sh.x, sh.y, sh.z, (fr() - .5) * 3, (fr() - .5) * 3, -4, [1, .75, .4], 0.6 + fr() * 0.4, 1, 3, 0);   // rastro
      if (sh.t <= 0) { explode(sh); shells.splice(k, 1); }
    }
    for (let i = 0; i < MAXP; i++) {
      if (fLife[i] <= 0) continue; const o = i * 3;
      fLife[i] -= dt; if (fLife[i] <= 0) { fPos[o + 2] = -1e4; fCol[o] = fCol[o + 1] = fCol[o + 2] = 0; continue; }
      const dr = Math.exp(-fDrag[i] * dt); fVel[o] *= dr; fVel[o + 1] *= dr; fVel[o + 2] = fVel[o + 2] * dr - fGrav[i] * dt;
      fPos[o] += fVel[o] * dt; fPos[o + 1] += fVel[o + 1] * dt; fPos[o + 2] += fVel[o + 2] * dt;
      let a = fLife[i] / fMax[i]; a = a * a * 1.6; if (fTw[i] && Math.sin(t * 40 + i) > 0.2) a *= 0.15;
      fCol[o] = fBase[o] * a; fCol[o + 1] = fBase[o + 1] * a; fCol[o + 2] = fBase[o + 2] * a;
    }
    fGeo.attributes.position.needsUpdate = true; fGeo.attributes.color.needsUpdate = true;
  };
}
