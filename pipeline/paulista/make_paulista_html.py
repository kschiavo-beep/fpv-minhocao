#!/usr/bin/env python3
"""Monta paulista.html a partir do minhocao.html do FPV Minhocão e põe o seletor de mapa nos dois.
Uso: python make_paulista_html.py <pasta do repositório> <paulista_data.json> <paulista_module.js>"""
import json, re, sys

repo, data_path, mod_path = sys.argv[1], sys.argv[2], sys.argv[3]
src = open(f"{repo}/minhocao.html", encoding="utf-8").read()
data = json.load(open(data_path))
mod = open(mod_path, encoding="utf-8").read()

def rep(s, old, new, count=1):
    n = s.count(old); assert n == count, f"esperado {count}x, achei {n}x: {old[:90]!r}"
    return s.replace(old, new)

BTN_OLD = '<div id="bar">\n'
def with_selector(s, label, href):
    import re as _re
    s = _re.sub(r'  <button id="bOther"[^\n]*\n', '', s)
    return rep(s, BTN_OLD, BTN_OLD + f'  <button id="bOther" onclick="location.href=\'{href}\'" title="Switch map">{label}</button>\n')

s = src
# blocos de dados
for bid, val in data.items():
    pat = re.compile(r'(<script type="application/(?:json|octet-stream)" id="' + bid + r'">)(.*?)(</script>)', re.S)
    assert len(pat.findall(s)) == 1, bid
    s = pat.sub(lambda m: m.group(1) + val + m.group(3), s)
# textos
s = rep(s, re.search(r"<title>[^<]*</title>", s).group(0), "<title>FPV Paulista · Réveillon</title>")
s = rep(s, "<h2>FPV · Minhocão, São Paulo</h2>", "<h2>FPV · Réveillon na Paulista, São Paulo</h2>")
s = rep(s, "Loading the PMSP LiDAR point cloud…", "Loading Avenida Paulista…")
s = rep(s, "cfg.spawn.map === 'minhocao'", "cfg.spawn.map === 'paulista'")
s = rep(s, "name: 'custom', map: 'minhocao'", "name: 'custom', map: 'paulista'")
s = rep(s, "'Minhocão, near Praça Roosevelt'", "'Paulista, in front of the stage'")
# ciclovia vermelha: camada nova de textura (tipo 8 no mapa de tipos)
s = rep(s, "facShed: 17, plaster: 18 };", "facShed: 17, plaster: 18, bike: 19 };")
s = rep(s, "const TS = 64, NL = 19;", "const TS = 64, NL = 20;")
s = rep(s, "    case TL.facShed:", "    case TL.bike: fill(172, 50, 46, 14); for (let i = 0; i < 70; i++) { const x = R() * TS | 0, y = R() * TS | 0; set(x, y, 196, 70, 64); } break;\n    case TL.facShed:")
s = rep(s, "} else if (t > 6.5) { layer = 6.0; sc = 1.0; }", "} else if (t > 7.5) { layer = ${TL.bike}.0; sc = 2.0; } else if (t > 6.5) { layer = 6.0; sc = 1.0; }")
# sem balões (o confete não acompanha a escala): N = 0, sem tela de vitória, sem contador
s = rep(s, "R = rng32(777), N = 150, list = [];", "R = rng32(777), N = 0, list = [];")
s = rep(s, "if (alive === 0 && !won)", "if (alive === 0 && list.length && !won)")
s = rep(s, "  document.body.append(hud);\n", "  document.body.append(hud); if (!N) hud.style.display = 'none';\n")
# noite de réveillon
s = rep(s, "const SKY = new THREE.Color('#a9bccb');", "const SKY = new THREE.Color('#0c1230');")
s = rep(s, "scene.add(new THREE.HemisphereLight(0xe4edf5, 0x5d554a, 1.5));", "scene.add(new THREE.HemisphereLight(0x8a98cc, 0x2a2622, 0.9));")
s = rep(s, "const sun = new THREE.DirectionalLight(0xfff3e0, 2.0);", "const sun = new THREE.DirectionalLight(0x9fb0ff, 0.55);")
s = rep(s, "uSunCol: { value: new THREE.Color(0xfff3e0) },", "uSunCol: { value: new THREE.Color(0x56628c) },")
s = rep(s, "uSky: { value: new THREE.Color(0xe4edf5) }, uGnd: { value: new THREE.Color(0x5d554a) }", "uSky: { value: new THREE.Color(0x4a5890) }, uGnd: { value: new THREE.Color(0x2a2420) }")
# janelas acesas à noite (vidro da textura vira luz, por janela)
s = rep(s, "       vec3 c;\n       if (vKind < 0.5 && vUV.y > vBlank)", "       vec3 c; float lit = 0.0; vec2 fwT = fwidth(vec2(vUV.x / vGrid.x, vUV.y / vGrid.y));\n       if (vKind < 0.5 && vUV.y > vBlank)")
s = rep(s, "         c = mix(tx.rgb, tx.rgb * vTint * 1.15, tx.a);\n", "         c = mix(tx.rgb, tx.rgb * vTint * 1.15, tx.a);\n         if (vUV.y > 3.6) { vec2 cc = vec2(vUV.x / vGrid.x, fy); float far = smoothstep(0.2, 0.7, max(fwT.x, fwT.y));\n           ivec2 ce = ivec2(floor(cc)) + 4096; uint hh = uint(ce.x) * 1973u + uint(ce.y) * 9277u + uint(floor(vTint.r * 255.0 + 0.5)) * 26699u + uint(floor(vTint.g * 255.0 + 0.5)) * 7919u; hh = (hh ^ (hh >> 13u)) * 1274126177u; hh ^= hh >> 16u; float hs = float(hh & 1023u) / 1023.0;\n           float gl = 1.0 - tx.a, on = hs < 0.22 ? 1.0 : 0.0; vec3 lc = mix(vec3(1.0, 0.74, 0.42), vec3(0.62, 0.74, 0.92), step(0.17, hs)) * (0.3 + hs * 1.6);\n           float w = mix(on * gl, 0.12, far); lc = mix(lc, vec3(0.62, 0.5, 0.36), far); c *= 1.0 - 0.6 * gl * (1.0 - on) * (1.0 - far); c = mix(c, lc, w); lit = w; }\n")
s = rep(s, "       gl_FragColor = vec4(lightIt(c, normalize(vN)), 1.0);", "       gl_FragColor = vec4(mix(lightIt(c, normalize(vN)), c, lit), 1.0);")
# física na escala do mapa: o mundo é S vezes maior, então gravidade e empuxo sobem S vezes e o arrasto quadrático cai S vezes
# (as velocidades e acelerações ficam proporcionais ao cenário, como um drone de verdade numa avenida de verdade)
s = rep(s, "const G = 9.81;", "const PS = (LPJ.paulista && LPJ.paulista.S) || 1, G = 9.81 * PS;")
s = rep(s, "_f.addScaledVector(st.v, -cfg.dragLin - cfg.dragQuad * sp);", "_f.addScaledVector(st.v, -cfg.dragLin - cfg.dragQuad / PS * sp);")
s = rep(s, "if (imp > 3 && st.crashT <= 0.6) crash(`Hit at", "if (imp > 3 * PS && st.crashT <= 0.6) crash(`Hit at", 2)
s = rep(s, "if (st.v.length() < 2.5 && _up.z > 0.8 && st.v.z <= 0.5)", "if (st.v.length() < 2.5 * PS && _up.z > 0.8 && st.v.z <= 0.5 * PS)")
# mais precisão de profundidade de longe (menos faces piscando)
s = rep(s, "new THREE.PerspectiveCamera(90, innerWidth / innerHeight, 0.05, 3000);", "new THREE.PerspectiveCamera(90, innerWidth / innerHeight, 0.2, 3000);")
# luz projetada: palco e telas de LED, postes de rua e de estádio, e o clarão de cada fogo iluminam chão e fachadas
s = rep(s, "function lpMaterial(vtx, frag, extra) {", """const PL_N = 12, PLV = Array.from({ length: PL_N }, () => new THREE.Vector4(0, 0, -1e5, 1)), PCV = Array.from({ length: PL_N }, () => new THREE.Color(0, 0, 0));
const LPP = LPJ.paulista || { S: 1, pista: 17 }, LAMPU = new THREE.Vector4(-250 * LPP.S, 30 * LPP.S, (LPP.pista + 0.6) * LPP.S, 8 * LPP.S), POSTU = new THREE.Vector4(-250 * LPP.S, 40 * LPP.S, 0, 16.2 * LPP.S);
function lpMaterial(vtx, frag, extra) {""")
s = rep(s, "uSky: { value: new THREE.Color(0x4a5890) }, uGnd: { value: new THREE.Color(0x2a2420) } }, extra || {});",
           "uSky: { value: new THREE.Color(0x4a5890) }, uGnd: { value: new THREE.Color(0x2a2420) }, uPL: { value: PLV }, uPC: { value: PCV }, uLamp: { value: LAMPU }, uPost: { value: POSTU }, uLS: { value: LPP.S } }, extra || {});")
s = rep(s, "    vec3 lightIt(vec3 alb, vec3 n) {", """    uniform vec4 uPL[${PL_N}]; uniform vec3 uPC[${PL_N}]; uniform vec4 uLamp, uPost; uniform float uLS;
    float pool(vec3 p, vec3 n, float x0, float per, float ly, float h, float R) { float xm = mod(p.x - x0, per); float dx = min(xm, per - xm); vec3 d = vec3(dx, abs(abs(p.y) - ly), h - p.z);
      float r = length(d); return pow(max(1.0 - r / R, 0.0), 2.0) * (0.3 + 0.7 * max(n.z, 0.0)); }
    vec3 pLights(vec3 p, vec3 n) { vec3 a = vec3(0.0);
      for (int i = 0; i < ${PL_N}; i++) { if (uPC[i].r + uPC[i].g + uPC[i].b < 0.02) continue; vec3 d = uPL[i].xyz - p; if (dot(d, d) > uPL[i].w * uPL[i].w) continue; float r = length(d); float at = pow(max(1.0 - r / uPL[i].w, 0.0), 2.0); a += uPC[i] * at * (0.35 + 0.65 * max(dot(n, d / max(r, 1e-3)), 0.0)); }
      if (p.x > uLamp.x - 20.0) { a += vec3(1.0, 0.72, 0.42) * 3.2 * pool(p, n, uLamp.x, uLamp.y, uLamp.z, uLamp.w, 22.0 * uLS); a += vec3(0.75, 0.82, 1.0) * 2.4 * pool(p, n, uPost.x, uPost.y, 0.0, uPost.w, 36.0 * uLS); }
      return a; }
    vec3 lightIt(vec3 alb, vec3 n) {""")
s = rep(s, "       gl_FragColor = vec4(lightIt(alb, normalize(vN)), 1.0);", "       gl_FragColor = vec4(lightIt(alb, normalize(vN)) + alb * pLights(vPos, normalize(vN)), 1.0);")
s = rep(s, "       gl_FragColor = vec4(mix(lightIt(c, normalize(vN)), c, lit), 1.0);", "       gl_FragColor = vec4(mix(lightIt(c, normalize(vN)) + c * pLights(vPos, normalize(vN)), c, lit), 1.0);")
# fogos no laço de desenho
if "  lpBal(); renderView();" in s: s = rep(s, "  lpBal(); renderView();", "  lpBal(); if (window.__fwTick) window.__fwTick(); renderView();")
else: s = rep(s, "  lpBal(); renderer.render(scene, camera);", "  lpBal(); if (window.__fwTick) window.__fwTick(); renderer.render(scene, camera);")
# módulo do palco/público antes da colisão
s = rep(s, "/* ---------- colisão low-poly ---------- */", mod + "\n/* ---------- colisão low-poly ---------- */")
s = rep(s, "Map data: PMSP LiDAR · GeoSampa (PMSP) · © OpenStreetMap contributors · Facade colours from Mapillary images (CC-BY-SA) · Wall paintings are made up · Elis tribute illustration made with an image AI", "Buildings: © OpenStreetMap contributors (ODbL) · avenue, stage and crowd drawn by hand, not to scale")
s = with_selector(s, "Minhocão", "minhocao.html")
open(f"{repo}/paulista.html", "w", encoding="utf-8").write(s)

idx = with_selector(src, "Réveillon Paulista", "paulista.html")
open(f"{repo}/minhocao.html", "w", encoding="utf-8").write(idx)
print("ok", len(s), len(idx))
