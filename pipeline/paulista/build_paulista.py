#!/usr/bin/env python3
"""Gera os dados do mapa "Réveillon na Paulista" no formato do FPV Minhocão.

Sem LiDAR: prédios do OpenStreetMap (caixas), avenida, ciclovia, palco, público e postes desenhados à mão.
Referencial: x = ao longo da Paulista (+ rumo ao Paraíso), y = perpendicular (+ lado Bela Vista), z = cima, metros.
Faixa reta: estação i = x - U0, coluna j = y + HALF.
Saída: um JSON com os blocos já em base64 (d-meta, d-mesh, d-spine, d-pts, d-lpj, d-lpb).
"""
import csv, gzip, base64, json, math, os, random, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
CSV = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "osm_buildings.csv")
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "paulista_data.json")
rnd = random.Random(2027)
S = float(os.environ.get("ESCALA", "2.0"))     # mundo maior em relação ao drone
HB = float(os.environ.get("ALTURA", "1.5"))    # prédios ainda mais altos em relação à avenida

U0, U1 = -270, 430
HALF = int(100 * S)
NS, NW = int((U1 - U0) * S) + 1, 2 * HALF + 1
HMIN = -10.0
RES = 2                      # mapa de tipos: 50 cm (no mundo já ampliado)
FRENTE, CALCADA = 23.0, 6.0  # fachadas a 23 m do eixo; calçadas de 6 m
PISTA = FRENTE - CALCADA     # borda da pista (17 m)
CANT = 3.0                   # meia largura do canteiro central
PRACA = (-245, -75)          # Praça do Ciclista (canteiro de 12 m)
CROSS = (-250, -67, 67, 250) # faixas de pedestre: Consolação, Bela Cintra, Haddock Lobo, Augusta
STAGE = dict(u0=-17.0, u1=0.0, hw=10.0, h=2.0)

q16 = lambda h: np.clip(np.round((np.asarray(h) - HMIN) / 0.01), 1, 65535).astype(np.uint16)

# ---------------- mapa de tipos (25 cm) ----------------
# 1 asfalto, 2 calçada, 3 praça, 4 grama, 5 lote, 6 faixa branca, 7 faixa amarela, 8 ciclovia (vermelha)
R, C = NS * RES, NW * RES
uu = (U0 * S + (np.arange(R) + 0.5) / RES - 0.5) / S
vv = ((np.arange(C) + 0.5) / RES - 0.5 - HALF) / S
U, V = np.meshgrid(uu, vv, indexing="ij")
A = np.abs(V)
T = np.full((R, C), 2, np.uint8)                    # calçada por padrão (fora da pista)
T[A < PISTA] = 1                                    # asfalto
inpraca = (U > PRACA[0]) & (U < PRACA[1])
cw = np.where(inpraca, 6.0, CANT)
T[A < cw] = 2                                       # canteiro
T[inpraca & (A < 6.0) & (A > 2.4)] = 3              # piso da praça
T[(inpraca) & (A > 3.2) & (A < 5.6) & (U < -190)] = 4   # gramado no trecho da Consolação
T[A < 2.0] = 8                                      # ciclovia
T[(A > 1.85) & (A < 2.05)] = 6                      # bordas brancas
T[(A < 0.07) & ((U % 6) < 3)] = 6                   # tracejado central
for lane in (3.5, 7.0, 10.5, 14.0):                 # divisórias de faixa, tracejadas
    off = np.where(inpraca, lane + 3.0, lane + CANT)
    m = (np.abs(A - off) < 0.08) & ((U % 9) < 4) & (off < PISTA - 1)
    T[m & (T == 1)] = 6
T[(np.abs(A - (PISTA - 0.35)) < 0.07) & (T == 1)] = 7   # linha amarela junto à guia
for cu in CROSS:                                    # zebra
    m = (np.abs(U - cu) < 2.0) & (A < PISTA) & (A > np.where(inpraca, 6.0, CANT)) & ((np.floor(A / 0.55) % 2) == 0)
    T[m] = 6

# ---------------- chão (1 m) ----------------
ui = U0 * S + np.arange(NS); vj = np.arange(NW) - HALF
UG, VG = np.meshgrid(ui / S, vj / S, indexing="ij")
AG = np.abs(VG)
ground = np.zeros((NS, NW))
ground[AG >= PISTA] = 0.15 * S
ground[(AG < np.where((UG > PRACA[0]) & (UG < PRACA[1]), 6.0, CANT))] = 0.15 * S

# ---------------- prédios (OSM, caixas) ----------------
WALLS = ["#8f9396", "#a7a39a", "#b9b2a4", "#6f767d", "#c9c3b6", "#7d8790", "#9aa3a8", "#d1c7b4", "#5f666e", "#b7aa95"]
ROOFS = ["#9a9da0", "#a5a9ae", "#8e8a84", "#b0aca4"]
def ext_v(w, d, yaw):
    a = math.radians(yaw); return abs(w * math.sin(a)) / 2 + abs(d * math.cos(a)) / 2
buildings = []
for r in csv.DictReader(open(CSV)):
    u, v, w, d, yaw, h = (float(r[k]) for k in ("u", "v", "w", "d", "yaw", "h"))
    if w * d < 100 or h < 6 or abs(v) > HALF / S + 40: continue
    if abs(v) - ext_v(w, d, yaw) < FRENTE:
        if abs(v) - ext_v(w, d, (yaw + 90) % 180) >= FRENTE: yaw = (yaw + 90) % 180
        else:
            e = ext_v(w, d, yaw); far = abs(v) + e
            if far - FRENTE < 6: continue
            ne = (far - FRENTE) / 2; v = math.copysign(FRENTE + ne, v)
            if abs(math.cos(math.radians(yaw))) > 0.7: d = 2 * ne
            else: w = 2 * ne
    fr = abs(v) - ext_v(w, d, yaw)
    if fr < FRENTE + 18:   # encosta no alinhamento, com recuo pequeno e diferente para cada prédio (evita faces coplanares piscando)
        jit = (len(buildings) % 7) * 0.22 / S
        v = math.copysign(abs(v) - (fr - FRENTE) + jit, v); fr = FRENTE + jit
    if fr < FRENTE + 22: h = max(h * 1.2, rnd.uniform(55, 115))
    elif fr < FRENTE + 67: h = max(h * 1.1, rnd.uniform(30, 70))
    else: h = max(h, rnd.uniform(15, 40))
    nm = r["name"]
    h *= HB
    if nm == "Conjunto Nacional": h = 14
    if nm == "Conjunto Nacional bloco": h = 95 * HB
    u, v, w, d, h = u * S, v * S, w * S, d * S, h * S
    w += (len(buildings) % 5) * 0.13; d += (len(buildings) % 3) * 0.11; h += (len(buildings) % 4) * 0.37
    a = math.radians(yaw); e1 = (math.cos(a), math.sin(a)); e2 = (-math.sin(a), math.cos(a))
    pts = []
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):     # anti-horário
        pts.append([round(u + e1[0] * sx * w / 2 + e2[0] * sy * d / 2, 2), round(v + e1[1] * sx * w / 2 + e2[1] * sy * d / 2, 2)])
    ar = sum(pts[i][0] * pts[(i + 1) % 4][1] - pts[(i + 1) % 4][0] * pts[i][1] for i in range(4))
    if ar < 0: pts.reverse()
    s = 2 if h > 60 else (1 if h > 25 else 0)
    buildings.append({"p": pts, "b": 0.15 * S, "t": round(h, 2), "s": s, "rf": 0, "w": rnd.choice(WALLS), "r": rnd.choice(ROOFS),
                      "fl": int(h // (3.1 * S)), "id": len(buildings) + 1, "g": [round(rnd.choice([2.6, 3.0, 3.4]), 1), 3.1], "sh": None, "mf": 0, "em": []})

front_tops = sorted(b["t"] for b in buildings if min(abs(p[1]) for p in b["p"]) < (FRENTE + 3) * S)
FW = {"x0": (STAGE["u0"] - 150) * S, "x1": (STAGE["u0"] - 22) * S, "yw": 22 * S, "front": FRENTE * S,
      "skyline": round(front_tops[len(front_tops) // 2], 1), "top": round(max(b["t"] for b in buildings), 1)}
print("fogos:", FW)
# ---------------- grade de colisão (50 cm) e malha "mesh" ----------------
W2 = NW * 2
bld = np.zeros((NS * 2, W2), np.float32)
ub = U0 * S + np.arange(NS * 2) / 2.0 - 0.25
vb = np.arange(W2) / 2.0 - 0.25 - HALF
UB, VB = np.meshgrid(ub, vb, indexing="ij")
def raster_poly(pts, top, grid=bld, UX=UB, VY=VB):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    m = (UX >= min(xs)) & (UX <= max(xs)) & (VY >= min(ys)) & (VY <= max(ys))
    idx = np.nonzero(m)
    if not len(idx[0]): return
    px, py = UX[idx], VY[idx]; inside = np.zeros(len(px), bool)
    n = len(pts)
    for i in range(n):
        x0, y0 = pts[i]; x1, y1 = pts[(i + 1) % n]
        c = ((y0 > py) != (y1 > py)) & (px < (x1 - x0) * (py - y0) / ((y1 - y0) or 1e-9) + x0)
        inside ^= c
    sel = (idx[0][inside], idx[1][inside])
    grid[sel] = np.maximum(grid[sel], top)
def raster_box(u0, u1, v0, v1, top): raster_poly([[u0 * S, v0 * S], [u1 * S, v0 * S], [u1 * S, v1 * S], [u0 * S, v1 * S]], top * S)
for b in buildings: raster_poly(b["p"], b["t"])
# palco: plataforma, parede de LED, torres laterais
su0, su1, shw = STAGE["u0"], STAGE["u1"], STAGE["hw"]
raster_box(su0, su1, -shw, shw, STAGE["h"])
raster_box(su0, su0 + 1.0, -shw - 1, shw + 1, 13.0)
for sg in (1, -1): raster_box(-9.5, -6.5, sg * 11, sg * 15, 14.0)
for sg in (1, -1):
    for ux in (su1 - 0.5, su0 + 0.5): raster_box(ux - 0.3, ux + 0.3, sg * 11.2, sg * 11.8, 15.5)

# torres de vídeo e postes de estádio no canteiro
TOWERS = [60, 150, 240, 330]
posts = [u for u in range(-250, 431, 40) if not (-22 < u < 6) and all(abs(u - t) > 8 for t in TOWERS)]
# torres de vídeo: o poste colide até a base da tela; a tela é uma "laje" suspensa (dá para passar por baixo)
DT = np.zeros((NS, NW), np.uint16); DB = DT.copy()
for u in TOWERS:
    raster_box(u - 0.4, u + 0.4, -0.4, 0.4, 8.2)
    i0, i1 = int(np.floor((u - 0.45) * S - U0 * S)), int(np.ceil((u + 0.45) * S - U0 * S))
    j0, j1 = int(np.floor(-3.5 * S + HALF)), int(np.ceil(3.5 * S + HALF))
    DT[i0:i1 + 1, j0:j1 + 1] = q16(12.0 * S); DB[i0:i1 + 1, j0:j1 + 1] = q16(8.0 * S)
for u in posts: raster_box(u - 0.25, u + 0.25, -0.25, 0.25, 16.0)
lamps = [u for u in range(-250, 431, 30)]
for u in lamps:
    for sg in (1, -1): raster_box(u - 0.15, u + 0.15, sg * (PISTA + 0.6) - 0.15, sg * (PISTA + 0.6) + 0.15, 8.0)

# ---------------- árvores (só nas calçadas e num trecho da praça) ----------------
trees = []
for u in range(-235, 431, 20):
    if any(abs(u - x) < 9 for x in CROSS) or any(abs(u - x) < 4 for x in lamps): continue
    for sg in (1, -1):
        if rnd.random() < 0.7:
            r_, h_ = rnd.uniform(2.2, 3.2), rnd.uniform(7, 10)
            trees.append([u + rnd.uniform(-2, 2), sg * (PISTA + 1.4), 0.15, round(r_, 2), round(h_, 2), rnd.choice([0, 2]), 60 + rnd.randint(0, 20), 100 + rnd.randint(0, 25), 50 + rnd.randint(0, 15)])
for (tu, tv) in ((-236, 4.0), (-229, -4.6), (-222, 4.8), (-214, -3.8), (-207, 4.2), (-199, -4.9), (-232, -3.6), (-203, 3.4)):
    trees.append([tu, tv, 0.15, 2.6, 8.5, 0, 64, 108, 56])
trees = [[round(t[0] * S, 2), round(t[1] * S, 2), round(t[2] * S, 2), round(t[3] * S, 2), round(t[4] * S, 2)] + t[5:] for t in trees]

# ---------------- público: só na frente do palco, nunca na ciclovia ----------------
crowd = []
tries = 0
NPESSOAS = int(os.environ.get("PESSOAS", "9000"))
while len(crowd) < NPESSOAS and tries < NPESSOAS * 30:
    tries += 1
    u = 2.5 + min(425, rnd.expovariate(1 / 90)); v = rnd.choice((1, -1)) * rnd.uniform(3.4, FRENTE - 0.6)
    if abs(abs(v) - (PISTA + 0.6)) < 0.8 and min(abs(u - l) for l in lamps) < 1.2: continue
    if abs(abs(v) - (PISTA + 1.4)) < 1.0 and any(abs(u * S - t[0]) < 2.4 and abs(v * S - t[1]) < 2.0 for t in trees): continue
    z0 = 0.15 if abs(v) > PISTA else 0.0
    k = rnd.uniform(0.92, 1.08)
    col = rnd.choice([0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7])
    crowd.append([round(u, 2), round(v, 2), z0, round(rnd.uniform(-50, 50) + 180, 1), col, round(k, 3)])
for (u, v, z0, yw, c, k) in crowd:
    i, j = int((u * S - U0 * S + 0.5) * 2), int((v * S + HALF + 0.5) * 2)
    for di in (0, 1):
        for dj in (0, 1):
            if 0 <= i + di < NS * 2 and 0 <= j + dj < W2: bld[i + di, j + dj] = max(bld[i + di, j + dj], (z0 + 1.75 * k) * S)

# ---------------- mesh (1 m), cores e pontos ----------------
hmesh = ground.copy()
b1 = bld.reshape(NS, 2, NW, 2).max(axis=(1, 3))
hmesh = np.maximum(hmesh, b1)
TYPE_RGB = {1: (70, 72, 76), 2: (178, 174, 166), 3: (150, 108, 90), 4: (84, 128, 56), 5: (160, 158, 150), 6: (228, 228, 222), 7: (226, 184, 44), 8: (176, 52, 48)}
t1 = T.reshape(NS, RES, NW, RES)[:, RES // 2, :, RES // 2]
rgb = np.zeros((NS, NW, 3), np.uint8)
for k, c in TYPE_RGB.items(): rgb[t1 == k] = c
roofc = np.array([140, 142, 145], np.uint8)
rgb[b1 > 0.3] = roofc
# pontos: amostra da superfície
NP = 100000
pi = np.random.default_rng(7).integers(0, NS, NP); pj = np.random.default_rng(8).integers(0, NW, NP)
jit = np.random.default_rng(9).random((NP, 2)) - 0.5
px = ui[pi] + jit[:, 0]; py = vj[pj] + jit[:, 1]; pz = hmesh[pi, pj]
pc = rgb[pi, pj]
mn = np.array([px.min(), py.min(), pz.min()]); mx = np.array([px.max(), py.max(), pz.max()])
step = (mx - mn) / 65535
pq = np.round((np.stack([px, py, pz], 1) - mn) / step).astype(np.uint16)

# ---------------- empacotar ----------------
def b64gz(bts): return base64.b64encode(gzip.compress(bts, 9)).decode()
mesh_bytes = q16(hmesh).tobytes() + rgb.tobytes()
spine = np.zeros((NS, 5), np.float32); spine[:, 0] = ui; spine[:, 3] = 1.0
pts_bytes = pq.tobytes() + pc.astype(np.uint8).tobytes()
G = q16(ground)
BL = np.where(bld > 0.05, q16(bld), 0).astype(np.uint16)
parts, layout, ofs = [], {}, 0
for name, arr in (("ground", G), ("dtop", DT), ("dbot", DB), ("bld", BL), ("type", T)):
    bts = arr.tobytes(); layout[name] = {"ofs": ofs, "len": len(bts), "dtype": str(arr.dtype), "shape": list(arr.shape)}; parts.append(bts); ofs += len(bts)
lpj = {"hmin": HMIN, "res": RES, "layout": layout, "deckT": 1.5, "ribbons": [], "pillars": [], "buildings": buildings, "trees": trees,
       "types": {"1": "asphalt", "2": "sidewalk", "3": "plaza", "4": "grass", "5": "lot", "6": "mark white", "7": "mark yellow", "8": "bike lane"},
       "paulista": {"S": S, "stage": STAGE, "towers": TOWERS, "posts": posts, "lamps": lamps, "pista": PISTA, "crowd": crowd, "fw": FW}}
meta = {"map": "paulista",
        "origin": {"crs": "local", "x": 0, "y": 0, "z": 0, "axes": "x = ao longo da Paulista (+ Paraíso), y = lado Bela Vista, z = cima (m)",
                   "count_full": int(NP), "note": "Réveillon na Avenida Paulista: prédios do OpenStreetMap em caixas, avenida e palco desenhados; sem LiDAR"},
        "spawn": {"name": "Paulista, em frente ao palco", "x": 45.0 * S, "y": 0.0, "z": 0.15 * S + 4.5, "yaw_deg": 180.0},
        "strip": {"ns": NS, "nw": NW, "half": HALF, "hmin": HMIN, "layout": "mesh: uint16 altura ns*nw, depois uint8 rgb; spine: float32 [x,y,nx,ny,off]*ns"},
        "pts": {"count": int(NP), "min": mn.tolist(), "step": step.tolist()}}
out = {"d-meta": json.dumps(meta, ensure_ascii=False), "d-mesh": b64gz(mesh_bytes), "d-spine": b64gz(spine.tobytes()), "d-pts": b64gz(pts_bytes),
       "d-lpj": b64gz(json.dumps(lpj, separators=(",", ":")).encode()), "d-lpb": b64gz(b"".join(parts))}
json.dump(out, open(OUT, "w"))
print(f"{len(buildings)} prédios, {len(trees)} árvores, {len(crowd)} pessoas, {len(posts)} postes; blocos:",
      {k: len(v) for k, v in out.items()})
