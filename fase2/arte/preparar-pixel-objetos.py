"""Pixel art dos OBJETOS e PERIGOS da Fase 2 (o que ainda era vetor).

    python fase2/arte/preparar-pixel-objetos.py

Sai em `fase2/arte/pixel/objetos/<nome>.png` + `.json`, no mesmo formato dos
bichos: `celula [l, a]`, `pivo [x, y]`, `escala 2` e `animacoes` (linha,
quadros, fps, repete). Prévia em `pixel/_previa/objetos.png`.

Regra de luz igual à dos parasitas e do cenário: luz de cima-esquerda, aro
claro onde o vizinho de cima falta, sombra embaixo/direita, anel escuro por
fora. Tudo é desenhado aqui em código (máscara + regra), sem IA.

Peças: espinhos (5 áreas), fogo (laranja e química), galho em chamas, toco
queimado, fumaça tóxica, semente, ponto de salvamento, altar e emblema,
fonte, fragmento, lápide, portão de raízes, barreira (corpo e borda), as três
prisões do bicho preso (tora, piche, arame), a moldura do primeiro plano
(galho e moita, seca e viva), raízes do subsolo e a lâmina d'água.
"""
import json
import math
import os

import numpy as np
from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, 'pixel', 'objetos')


# ----------------------------------------------------------------- base --

def tela(h, w):
    return np.zeros((h, w, 4), np.uint8)


def mascara(h, w):
    return np.zeros((h, w), bool)


def disco(m, cx, cy, rx, ry=None):
    ry = rx if ry is None else ry
    h, w = m.shape
    for y in range(max(0, int(cy - ry) - 1), min(h, int(cy + ry) + 2)):
        for x in range(max(0, int(cx - rx) - 1), min(w, int(cx + rx) + 2)):
            if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1:
                m[y, x] = True


def elipse_girada(m, cx, cy, rx, ry, ang):
    h, w = m.shape
    c, s = math.cos(ang), math.sin(ang)
    R = max(rx, ry) + 1
    for y in range(max(0, int(cy - R)), min(h, int(cy + R) + 1)):
        for x in range(max(0, int(cx - R)), min(w, int(cx + R) + 1)):
            dx, dy = x + .5 - cx, y + .5 - cy
            u, v = dx * c + dy * s, -dx * s + dy * c
            if (u / rx) ** 2 + (v / ry) ** 2 <= 1:
                m[y, x] = True


def traco(m, pts, r0, r1=None):
    """Traço grosso por uma polilinha, raio interpolado de r0 a r1."""
    r1 = r0 if r1 is None else r1
    tot = sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)) or 1
    acc = 0
    for i in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        L = max(1, int(math.dist(pts[i], pts[i + 1]) * 2))
        for k in range(L + 1):
            u = k / L
            r = r0 + (r1 - r0) * (acc + u * math.dist(pts[i], pts[i + 1])) / tot
            disco(m, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, max(.5, r))
        acc += math.dist(pts[i], pts[i + 1])


def sombrear(img, m, pal, contorno=True):
    """A regra fixa de luz. `pal` = cores 'K', '1'..'4'."""
    h, w = m.shape
    viz = lambda y, x: 0 <= y < h and 0 <= x < w and m[y, x]
    for y in range(h):
        for x in range(w):
            if not m[y, x]:
                continue
            cima, esq = viz(y - 1, x), viz(y, x - 1)
            if not cima or not esq:
                k = '4' if not cima else '3'
            elif not viz(y - 2, x) or not viz(y, x - 2):
                k = '3'
            elif not viz(y + 1, x) or not viz(y, x + 1) or not viz(y + 2, x):
                k = '1'
            else:
                k = '2'
            pinta(img, x, y, pal[k])
    if contorno:
        for y in range(h):
            for x in range(w):
                if not m[y, x] and any(viz(y + dy, x + dx) for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    pinta(img, x, y, pal['K'])


def pinta(img, x, y, cor, a=255):
    h, w = img.shape[:2]
    if 0 <= x < w and 0 <= y < h:
        img[y, x, :3] = cor[:3]
        img[y, x, 3] = a


def rampa(*cores):
    return {'K': cores[0], '1': cores[1], '2': cores[2], '3': cores[3], '4': cores[4]}


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16


def salvar(nome, quadros_por_linha, cel, pivo, animacoes, extra=None):
    """`quadros_por_linha`: lista de linhas, cada uma lista de imagens (cel)."""
    W, H = cel
    n = max(len(l) for l in quadros_por_linha)
    folha = tela(H * len(quadros_por_linha), W * n)
    for i, linha in enumerate(quadros_por_linha):
        for j, q in enumerate(linha):
            folha[i * H:(i + 1) * H, j * W:(j + 1) * W] = q
    os.makedirs(SAIDA, exist_ok=True)
    Image.fromarray(folha).save(os.path.join(SAIDA, nome + '.png'))
    dados = {'celula': [W, H], 'pivo': list(pivo), 'escala': 2, 'animacoes': animacoes}
    if extra:
        dados.update(extra)
    with open(os.path.join(SAIDA, nome + '.json'), 'w', encoding='utf-8') as f:
        json.dump(dados, f, ensure_ascii=False, indent=1)
    return folha


def anims(*defs):
    """('nome', quadros, fps, repete) por linha, na ordem."""
    return {d[0]: {'linha': i, 'quadros': d[1], 'fps': d[2], 'repete': d[3]} for i, d in enumerate(defs)}


# ------------------------------------------------------------ espinhos --

AREAS = ['raizes', 'varzea', 'clareira', 'dossel', 'coracao']
PAL_ESPINHO = {
    # escória enferrujada, piche esverdeado, carvão em brasa, sucata, cristal
    'raizes': (rampa((10, 7, 7), (40, 26, 22), (70, 44, 34), (106, 68, 50), (150, 102, 74)), (206, 126, 78)),
    # escória metálica com ponta ácida: verde-acinzentado lia como capim
    'varzea': (rampa((5, 5, 7), (32, 32, 38), (56, 56, 64), (86, 86, 96), (128, 128, 138)), (200, 214, 110)),
    'clareira': (rampa((8, 5, 4), (24, 16, 13), (44, 30, 24), (70, 46, 36), (104, 68, 50)), (244, 124, 52)),
    'dossel': (rampa((9, 7, 6), (38, 28, 22), (72, 48, 34), (112, 72, 46), (154, 104, 66)), (206, 160, 104)),
    'coracao': (rampa((14, 4, 18), (44, 14, 54), (84, 30, 100), (134, 62, 156), (194, 124, 214)), (255, 196, 250)),
}


def espinho_tile(rng, pal, ponta):
    img = tela(16, 16)
    m = mascara(16, 16)
    pontas = []
    for i in range(3):
        cx = 2.5 + i * 5.2 + rng.uniform(-.8, .8)
        alt = 6 + (rng.random() ** 1.6) * 9
        larg = rng.uniform(1.6, 2.6)
        incl = rng.uniform(-2.2, 2.2)
        for k in range(int(alt) + 1):
            p = k / alt
            meia = larg * (1 - p) ** 0.9
            x = cx + incl * p * p
            y = 15 - k
            for xx in range(int(math.floor(x - meia)), int(math.ceil(x + meia)) + 1):
                if 0 <= xx < 16 and abs(xx + .5 - x) <= meia + .35:
                    m[y, xx] = True
        pontas.append((round(cx + incl), 15 - int(alt)))
    # Contorno escuro: separa o espinho do chão e diz "objeto", não "mato".
    sombrear(img, m, pal, contorno=True)
    for x, y in pontas:
        for dy in range(2):
            if 0 <= y + dy < 16 and 0 <= x < 16 and m[y + dy, x]:
                pinta(img, x, y + dy, ponta)
    return img


def espinhos():
    linhas = []
    for a in AREAS:
        pal, ponta = PAL_ESPINHO[a]
        rng = np.random.default_rng(AREAS.index(a) * 7 + 3)
        linhas.append([espinho_tile(rng, pal, ponta) for _ in range(3)])
    return salvar('espinhos', linhas, (16, 16), (8, 16),
                  anims(*[(a, 3, 0, False) for a in AREAS]),
                  {'nota': 'cada linha = uma área; os 3 quadros são VARIANTES, não animação'})


# ---------------------------------------------------------------- fogo --

CHAMAS = {
    'laranja': {'nucleo': (255, 241, 196), 'meio': (255, 156, 58), 'borda': (216, 67, 26),
                'escuro': (120, 30, 14), 'brasa': (255, 106, 36)},
    'quimica': {'nucleo': (255, 244, 253), 'meio': (255, 79, 200), 'borda': (138, 42, 224),
                'escuro': (64, 18, 110), 'brasa': (184, 255, 74)},
}


def chama(W, H, f, n, ch, linguas, seed=0, base=1.0):
    """Um quadro de fogo: línguas que sobem e chicoteiam, cor pela profundidade."""
    img = tela(H, W)
    t = f / n * math.tau
    alt = np.zeros(W)
    for i, (cx, a0, larg) in enumerate(linguas):
        a = a0 * base * (1 + .22 * math.sin(t + i * 2.1) + .1 * math.sin(2 * t + i))
        for x in range(W):
            d = (x + .5 - cx) / larg
            if abs(d) < 1:
                alt[x] = max(alt[x], a * (1 - d * d) ** .8)
    for x in range(W):
        for yb in range(int(alt[x]) + 1):
            if yb >= alt[x]:
                break
            # A ponta da língua chicoteia de lado conforme sobe.
            desl = round(math.sin(t * 1 + yb * .45 + seed) * (yb / max(1, alt[x])) * 1.6)
            xx = x + desl
            y = H - 1 - yb
            if not (0 <= xx < W and 0 <= y < H):
                continue
            prof = alt[x] - yb
            if yb == 0:
                c = ch['borda'] if alt[x] > 4 else ch['escuro']
            elif yb < alt[x] * .45 and prof > 3 and alt[x] > alt.max() * .62:
                c = ch['nucleo']
            elif prof > 2.2:
                c = ch['meio']
            elif prof > 1:
                c = ch['borda']
            else:
                c = ch['escuro']
            pinta(img, xx, y, c)
    # faíscas soltas acima
    rng = np.random.default_rng(seed * 31 + f)
    for _ in range(2):
        x = int(rng.integers(2, W - 2))
        y = int(H - alt.max() - 1 - rng.integers(0, 4))
        if 0 <= y < H:
            pinta(img, x, y, ch['brasa'])
    return img


def fogo():
    linhas = []
    for nome in ('laranja', 'quimica'):
        ch = CHAMAS[nome]
        larg = 1.25 if nome == 'quimica' else 1.0
        linguas = [(5, 12, 2.9 * larg), (8.5, 20, 3.6 * larg), (11.5, 14, 2.9 * larg)]
        if nome == 'quimica':
            linguas = [(x, a * .75, l) for x, a, l in linguas]
        linhas.append([chama(16, 24, f, 6, ch, linguas, seed=3) for f in range(6)])
    return salvar('fogo', linhas, (16, 24), (8, 24), anims(('laranja', 6, 10, True), ('quimica', 6, 10, True)))


# ------------------------------------------------- galho e toco queimado --

CARVAO = rampa((6, 4, 4), (18, 12, 10), (32, 22, 18), (50, 34, 28), (76, 52, 40))


def galho():
    W, H = 20, 44
    img = tela(H, W)
    m = mascara(H, W)
    traco(m, [(9, 43), (8.5, 30), (9.5, 16), (8, 4)], 3.4, 2.2)
    traco(m, [(10, 20), (14, 14), (17, 11)], 1.6, 1)        # galho quebrado
    traco(m, [(8, 30), (4, 25)], 1.3, .8)
    disco(m, 8, 3, 2.2)
    sombrear(img, m, CARVAO)
    brasa = CHAMAS['laranja']['brasa']
    for (x, y) in ((8, 36), (9, 35), (9, 34), (10, 27), (8, 22), (9, 21), (9, 12), (8, 11), (14, 15)):
        if m[y, x]:
            pinta(img, x, y, brasa)
    return salvar('galho', [[img]], (W, H), (9, 43), anims(('caindo', 1, 0, False)))


def toco():
    W, H = 40, 48
    img = tela(H, W)
    m = mascara(H, W)
    for y in range(14, 48):
        meia = 7 + (y - 14) * .12 + (5 if y > 42 else 0) * ((y - 42) / 6)
        for x in range(W):
            if abs(x + .5 - 20) <= meia:
                m[y, x] = True
    # topo quebrado em lascas
    for x, top in ((14, 10), (17, 6), (20, 12), (23, 4), (26, 11)):
        traco(m, [(x, 16), (x + .5, top)], 1.6, .6)
    # raízes
    traco(m, [(13, 44), (6, 47)], 2, 1)
    traco(m, [(27, 44), (35, 47)], 2, 1)
    sombrear(img, m, CARVAO)
    brasa = CHAMAS['laranja']['brasa']
    rng = np.random.default_rng(5)
    for _ in range(26):
        x, y = int(rng.integers(12, 29)), int(rng.integers(14, 46))
        if m[y, x] and m[y, x - 1] and m[y, x + 1]:
            pinta(img, x, y, brasa)
            if m[y + 1, x]:
                pinta(img, x, y + 1, (200, 60, 20))
    return salvar('toco', [[img]], (W, H), (20, 47), anims(('queimando', 1, 0, False)))


# ---------------------------------------------------------- fumaça --

def fumaca():
    linhas = []
    cores = [(30, 32, 20), (44, 48, 28), (62, 68, 38)]
    for v in range(3):
        rng = np.random.default_rng(40 + v)
        bolhas = [(rng.uniform(12, 28), rng.uniform(10, 22), rng.uniform(6, 11)) for _ in range(5)]
        linha = []
        for f in range(2):
            img = tela(32, 40)
            for y in range(32):
                for x in range(40):
                    d = 0
                    for (bx, by, r) in bolhas:
                        bx2 = bx + math.sin(f * math.pi + by) * .8
                        q = 1 - math.hypot(x + .5 - bx2, (y + .5 - by) * 1.15) / r
                        d = max(d, q)
                    if d <= 0:
                        continue
                    lim = BAYER[y % 4, x % 4]
                    if d * 1.6 < lim:
                        continue
                    c = cores[0] if d > .55 else cores[1] if d > .28 else cores[2]
                    pinta(img, x, y, c)
            linha.append(img)
        linhas.append(linha)
    return salvar('fumaca', linhas, (40, 32), (20, 16),
                  anims(('a', 2, 1, True), ('b', 2, 1, True), ('c', 2, 1, True)))


# ------------------------------------------------------------ semente --

def semente_quadro(k, brilho):
    """k: 0 fechada .. 1 aberta."""
    W = H = 24
    img = tela(H, W)
    cx, cy = 12, 12
    escura = rampa((6, 10, 8), (22, 34, 24), (36, 54, 36), (56, 80, 50), (84, 112, 70))
    viva = rampa((8, 22, 14), (40, 104, 62), (66, 150, 84), (110, 196, 112), (176, 236, 150))
    pal = {c: tuple(int(escura[c][i] + (viva[c][i] - escura[c][i]) * k) for i in range(3)) for c in escura}
    n = 6
    ordem = sorted(range(n), key=lambda i: math.sin(i / n * math.tau + .3))
    for i in ordem:
        a = i / n * math.tau + .3
        dist = 2 + 5 * k
        m = mascara(H, W)
        elipse_girada(m, cx + math.sin(a) * dist, cy - math.cos(a) * dist,
                      3.6 - .4 * k, 6.5 + 1.5 * k, a)
        sombrear(img, m, pal)
    # miolo
    m = mascara(H, W)
    disco(m, cx, cy, 2.6 - .6 * k + .4)
    nucleo = rampa((40, 34, 10), (196, 160, 60), (240, 210, 110), (255, 236, 160), (255, 250, 220))
    sombrear(img, m, nucleo)
    # costura acesa da cápsula fechada (some ao abrir)
    if k < .5:
        cor = (150, 230, 140) if brilho else (96, 170, 100)
        for y in range(5, 20):
            if img[y, cx, 3] and (y % 3 != 0):
                pinta(img, cx, y, cor)
    return img


def semente():
    fechada = [semente_quadro(0, b) for b in (False, True)]
    abrindo = [semente_quadro(k, True) for k in (.2, .45, .7, .9)]
    aberta = [semente_quadro(1, b) for b in (False, True)]
    return salvar('semente', [fechada, abrindo, aberta], (24, 24), (12, 12),
                  anims(('fechada', 2, 2, True), ('abrindo', 4, 6, False), ('aberta', 2, 2, True)))


# --------------------------------------------------- ponto de salvamento --

RAIZ = rampa((8, 6, 5), (36, 26, 18), (58, 42, 28), (86, 62, 40), (124, 92, 60))


def salvamento_quadro(ativo, f):
    W, H = 20, 28
    img = tela(H, W)
    m = mascara(H, W)
    # duas raízes torcidas subindo e se fechando em gota
    for lado in (-1, 1):
        pts = [(10 + lado * (1.5 + 3.2 * math.sin((27 - y) / 25 * math.pi)), y) for y in range(27, 1, -2)]
        traco(m, pts, 2.4, 1.3)
    disco(m, 10, 10, 4.4, 5.6)
    traco(m, [(6, 25), (2, 27)], 1.4, .8)
    traco(m, [(14, 25), (18, 27)], 1.4, .8)
    sombrear(img, m, RAIZ)
    # sulcos das raízes
    for y in range(6, 26, 3):
        x = 10 + round(math.sin(y * .7) * 2)
        if m[y, x]:
            pinta(img, x, y, RAIZ['1'])
    if ativo:
        p = [0, 1, 2, 1][f]
        luz = [(170, 210, 110), (210, 240, 150), (245, 255, 200)]
        for (x, y) in ((10, 9), (9, 10), (10, 10), (11, 10), (10, 11)):
            pinta(img, x, y, luz[2] if (x, y) == (10, 10) else luz[min(2, p + 1)])
        if p:
            for (x, y) in ((10, 7), (8, 10), (12, 10), (10, 13)):
                pinta(img, x, y, luz[p - 1])
        for y in range(14, 26, 2):  # veia acesa descendo
            x = 10 + round(math.sin(y * .7) * 2)
            if m[y, x]:
                pinta(img, x, y, luz[0])
    else:
        for (x, y) in ((10, 10), (9, 10), (10, 11)):
            pinta(img, x, y, (46, 54, 40))
    return img


def salvamento():
    return salvar('salvamento', [[salvamento_quadro(False, 0)], [salvamento_quadro(True, f) for f in range(4)]],
                  (20, 28), (10, 27), anims(('inativo', 1, 0, False), ('ativo', 4, 6, True)))


# --------------------------------------------------------------- altar --

PEDRA = rampa((8, 8, 10), (38, 40, 46), (60, 62, 70), (88, 90, 98), (128, 130, 136))
MUSGO = (70, 96, 52)


def altar():
    W, H = 28, 30
    img = tela(H, W)
    m = mascara(H, W)
    for y in range(6, 30):
        meia = 8 + (y - 6) * .18
        if y < 9:
            meia = 11       # laje do topo
        for x in range(W):
            if abs(x + .5 - 14) <= meia:
                m[y, x] = True
    m[9, :] &= False
    for x in range(W):
        if abs(x + .5 - 14) <= 9.5:
            m[9, x] = True
    sombrear(img, m, PEDRA)
    # entalhe: espiral simples
    for (x, y) in ((13, 15), (14, 15), (15, 16), (15, 17), (14, 18), (13, 18), (12, 17), (12, 16),
                   (14, 13), (16, 14), (17, 16), (17, 18), (16, 20), (14, 21), (12, 21)):
        pinta(img, x, y, PEDRA['1'])
    for (x, y) in ((4, 8), (5, 8), (6, 7), (21, 8), (22, 7), (7, 28), (6, 27), (20, 29), (21, 28)):
        if img[y, x, 3]:
            pinta(img, x, y, MUSGO)
    folha_altar = img

    def emblema(ang, aceso):
        e = tela(14, 14)
        pal = (rampa((60, 30, 6), (196, 130, 40), (236, 176, 70), (255, 214, 120), (255, 244, 200)) if aceso
               else rampa((10, 10, 12), (44, 44, 50), (60, 60, 68), (78, 78, 86), (98, 98, 106)))
        for i in range(3):
            a = ang + i * math.tau / 3
            mm = mascara(14, 14)
            elipse_girada(mm, 7 + math.sin(a) * 3.4, 7 - math.cos(a) * 3.4, 1.9, 3.6, a)
            sombrear(e, mm, pal)
        return e
    emb = [[emblema(f / 4 * math.tau / 3, True) for f in range(4)],
           [emblema(f / 4 * math.tau / 3, False) for f in range(4)]]
    salvar('altar', [[folha_altar]], (W, H), (14, 29), anims(('pedra', 1, 0, False)))
    return salvar('emblema', emb, (14, 14), (7, 7), anims(('aceso', 4, 8, True), ('apagado', 4, 3, True)))


# --------------------------------------------------------------- fonte --

def fonte():
    q = []
    for f in range(4):
        img = tela(14, 12)
        m = mascara(14, 12)
        disco(m, 6, 8, 3.6, 3.8)
        for y in range(2, 6):            # bico da gota
            meia = (y - 1) * .7
            for x in range(12):
                if abs(x + .5 - 6) <= meia:
                    m[y, x] = True
        sombrear(img, m, rampa((10, 40, 34), (40, 130, 112), (90, 200, 168), (160, 240, 210), (230, 255, 244)))
        s = [(4, 7), (7, 6), (8, 9), (5, 10)][f]
        pinta(img, *s, (255, 255, 255))
        q.append(img)
    return salvar('fonte', [q], (12, 14), (6, 8), anims(('brilho', 4, 6, True)))


# ----------------------------------------------------------- fragmento --

def fragmento():
    q = []
    pal = rampa((40, 28, 12), (176, 130, 60), (226, 182, 96), (250, 224, 150), (255, 252, 226))
    for f in range(6):
        img = tela(16, 12)
        a = f / 6 * math.pi
        meia = 4.2 * abs(math.cos(a)) + .9
        m = mascara(16, 12)
        for y in range(1, 15):
            p = 1 - abs(y - 7.5) / 6.8
            if p <= 0:
                continue
            for x in range(12):
                if abs(x + .5 - 6) <= meia * p:
                    m[y, x] = True
        sombrear(img, m, pal)
        # faceta: metade escura que troca de lado com o giro
        lado = 1 if math.cos(a) > 0 else -1
        for y in range(16):
            for x in range(12):
                if m[y, x] and img[y, x, 3] and (x - 6) * lado > 0 and pal['4'] != tuple(img[y, x, :3]):
                    if 3 < y < 13:
                        pinta(img, x, y, pal['1'])
        q.append(img)
    return salvar('fragmento', [q], (12, 16), (6, 8), anims(('girar', 6, 8, True)))


# -------------------------------------------------------------- lápide --

def lapide():
    linhas = []
    for aceso in (False, True):
        W, H = 16, 22
        img = tela(H, W)
        m = mascara(H, W)
        for y in range(3, 22):
            meia = 5.5 + (y - 3) * .06
            for x in range(W):
                if abs(x + .5 - 8) <= meia:
                    m[y, x] = True
        disco(m, 8, 7, 5.6, 5.2)
        sombrear(img, m, PEDRA)
        for (x, y) in ((11, 6), (12, 7), (12, 8), (11, 9)):   # rachadura
            pinta(img, x, y, PEDRA['1'])
        cor = (220, 240, 170) if aceso else PEDRA['1']
        for i, (x0, x1) in enumerate(((5, 11), (5, 10), (5, 9))):
            for x in range(x0, x1):
                pinta(img, x, 10 + i * 3, cor)
        for (x, y) in ((3, 20), (4, 20), (4, 19), (12, 20), (13, 20), (3, 13)):
            pinta(img, x, y, MUSGO)
        linhas.append([img])
    return salvar('lapide', linhas, (16, 22), (8, 21), anims(('apagada', 1, 0, False), ('acesa', 1, 0, False)))


# -------------------------------------------------------------- portão --

def portao():
    q = []
    W, H = 16, 48
    for f in range(6):
        a = f / 5
        img = tela(H, W)
        m = mascara(H, W)
        topo_vis = 0
        fundo = H - 1 - a * (H - 6)              # as raízes recolhem pra cima
        for i in range(5):
            x0 = 2 + i * 3
            pts = []
            for y in range(0, int(fundo) + 1, 3):
                pts.append((x0 + math.sin(y * .22 + i * 1.7) * 2.2 * (1 - a), y))
            if len(pts) > 1:
                traco(m, pts, 1.5 - .3 * (i % 2), (1.1 - .3 * (i % 2)) * (1 - a * .6))
        for y in range(6, int(fundo), 12):        # amarras
            if y < fundo - 2:
                traco(m, [(2, y), (8, y + 2), (14, y)], .9)
        sombrear(img, m, RAIZ)
        q.append(img)
    return salvar('portao', [q], (16, 48), (8, 0), anims(('abrir', 6, 0, False)))


# ------------------------------------------------------------ barreira --

CARNE = rampa((4, 2, 6), (22, 12, 28), (36, 20, 44), (54, 30, 64), (80, 44, 90))


def barreira():
    corpos, bordas = [], []
    for v in range(3):
        rng = np.random.default_rng(90 + v)
        lob = [(12 + rng.uniform(-3, 3), 12 + rng.uniform(-3, 3), rng.uniform(5, 8)) for _ in range(5)]
        lc, lb = [], []
        for f in range(2):
            m = mascara(24, 24)
            disco(m, 12, 12, 9.2 + f * .5)
            for (x, y, r) in lob:
                disco(m, x, y, r + f * .4)
            img = tela(24, 24)
            # Corpo SEM luz própria: textura chapada com manchas. Com a regra
            # de luz cada célula ganhava aro e sombra, e a parede lia como
            # bolhas encostadas; chapada, as vizinhas se fundem numa massa.
            for y in range(24):
                for x in range(24):
                    if m[y, x]:
                        n = (math.sin(x * 1.7 + y * .9 + v) + math.sin(x * .6 - y * 1.3 + f)) * .5
                        k = '3' if n > .55 else '1' if n < -.6 else '2'
                        pinta(img, x, y, CARNE[k])
            # veias
            for k in range(3):
                a = rng.uniform(0, math.tau)
                x, y = 12.0, 12.0
                for s in range(7):
                    a += rng.uniform(-.6, .6)
                    x += math.cos(a); y += math.sin(a)
                    xi, yi = int(x), int(y)
                    if 0 <= xi < 24 and 0 <= yi < 24 and m[yi, xi]:
                        pinta(img, xi, yi, (96, 40, 100))
            # núcleo
            for (x, y) in ((11, 11), (12, 11), (11, 12), (12, 12), (13, 12)):
                pinta(img, x, y, (10, 4, 12))
            pinta(img, 11, 11, (255, 96, 206) if f else (200, 70, 170))
            lc.append(img)
            # borda: anel de 1 px por fora, acento
            b = tela(24, 24)
            for y in range(24):
                for x in range(24):
                    if not m[y, x] and any(0 <= y + dy < 24 and 0 <= x + dx < 24 and m[y + dy, x + dx]
                                           for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                        pinta(b, x, y, (214, 80, 186))
            lb.append(b)
        corpos.append(lc)
        bordas.append(lb)
    salvar('barreira-borda', bordas, (24, 24), (12, 12), anims(*[(f'v{i}', 2, 1, True) for i in range(3)]))
    return salvar('barreira', corpos, (24, 24), (12, 12), anims(*[(f'v{i}', 2, 1, True) for i in range(3)]))


# ------------------------------------------------------------- prisões --

def prisoes():
    # tora carbonizada
    W, H = 64, 16
    tora = tela(H, W)
    m = mascara(H, W)
    traco(m, [(4, 9), (60, 7)], 5, 4.4)
    disco(m, 60, 7, 4.2, 4.6)
    sombrear(tora, m, CARVAO)
    for x0, x1 in ((14, 26), (34, 46)):
        for x in range(x0, x1):
            y = 8 + round(math.sin(x * .6))
            pinta(tora, x, y, CHAMAS['laranja']['brasa'])
    for (x, y) in ((60, 7), (59, 6), (61, 8), (60, 8)):
        pinta(tora, x, y, (66, 46, 34))      # anel do corte
    salvar('tora', [[tora]], (W, H), (32, 13), anims(('tora', 1, 0, False)))
    # piche
    W, H = 72, 12
    pi = tela(H, W)
    m = mascara(H, W)
    for x in range(W):
        u = (x + .5) / W
        alt = 9 * math.sin(u * math.pi) ** .6 + math.sin(u * 9) * 1.2
        for y in range(H - 1, H - 1 - int(alt) - 1, -1):
            if y >= 0:
                m[y, x] = True
    sombrear(pi, m, rampa((2, 2, 3), (8, 8, 10), (14, 14, 16), (22, 22, 26), (40, 44, 48)))
    for x in range(20, 40):
        col = np.where(m[:, x])[0]
        if len(col):
            pinta(pi, x, col[0] + 1, (120, 140, 138))
    salvar('piche', [[pi]], (W, H), (36, 11), anims(('piche', 1, 0, False)))
    # arame farpado
    W, H = 68, 26
    ar = tela(H, W)
    cor, sombra = (170, 176, 180), (70, 74, 78)
    for i in range(3):
        y0 = 20 - i * 7
        for x in range(2, W - 2):
            y = y0 + round(math.sin(x * .21 + i) * 2.4)
            pinta(ar, x, y + 1, sombra)
            pinta(ar, x, y, cor)
        for x in range(8, W - 4, 11):
            y = y0 + round(math.sin(x * .21 + i) * 2.4)
            for d in (-1, 1):
                pinta(ar, x + d, y + d, cor)
                pinta(ar, x + d, y - d, cor)
    salvar('arame', [[ar]], (W, H), (34, 24), anims(('arame', 1, 0, False)))


# ------------------------------------------------ moldura do primeiro plano --

SILH_SECA = rampa((3, 3, 4), (8, 8, 10), (12, 12, 14), (17, 17, 19), (26, 25, 26))
SILH_VIVA = rampa((2, 5, 3), (6, 14, 9), (9, 20, 12), (13, 28, 17), (22, 42, 26))
FOLHA = rampa((2, 6, 3), (10, 26, 14), (16, 38, 20), (24, 52, 28), (36, 70, 38))


def galho_moldura(vivo, seed):
    """Galho que ENTRA pela borda esquerda da tela, pendendo do alto."""
    W, H = 96, 112
    img = tela(H, W)
    rng = np.random.default_rng(seed)
    m = mascara(H, W)
    pontas = []

    def ramo(x, y, ang, comp, r, prof):
        pts = [(x, y)]
        for s in range(int(comp / 4)):
            ang += rng.uniform(-.18, .18) + .03
            x += math.cos(ang) * 4
            y += math.sin(ang) * 4
            pts.append((x, y))
        traco(m, pts, r, max(.6, r * .45))
        if prof < 3:
            for _ in range(2 if prof < 2 else 1):
                k = int(rng.integers(len(pts) // 3, len(pts)))
                px, py = pts[k]
                ramo(px, py, ang + rng.choice([-1, 1]) * rng.uniform(.5, 1.0), comp * .55, r * .55, prof + 1)
        pontas.append(pts[-1])
    ramo(-2, 10, .35, 90, 5.5, 0)
    ramo(-2, 2, .05, 60, 3.6, 1)
    sombrear(img, m, SILH_VIVA if vivo else SILH_SECA)
    if vivo:
        for (x, y) in pontas:
            mm = mascara(H, W)
            for _ in range(5):
                disco(mm, x + rng.uniform(-6, 6), y + rng.uniform(-3, 7), rng.uniform(3, 5.5), rng.uniform(2.5, 4))
            sombrear(img, mm, FOLHA)
    else:
        for (x, y) in pontas:          # gravetos secos espetados
            mm = mascara(H, W)
            traco(mm, [(x, y), (x + rng.uniform(-4, 4), y + rng.uniform(3, 8))], .7, .5)
            sombrear(img, mm, SILH_SECA, contorno=False)
    return img


def moita_moldura(vivo, seed):
    """Faixa de moita que nasce da borda de BAIXO da tela."""
    W, H = 128, 48
    img = tela(H, W)
    rng = np.random.default_rng(seed)
    m = mascara(H, W)
    for x in range(0, W, 9):
        disco(m, x + rng.uniform(-3, 3), 44 - rng.uniform(0, 12), rng.uniform(8, 14), rng.uniform(6, 11))
    for x in range(0, W):
        for y in range(40, H):
            m[y, x] = True
    # bordas laterais somem aos poucos
    for x in range(W):
        corte = int(48 - 48 * min(1, min(x, W - 1 - x) / 22) ** .6)
        m[:corte, x] = False
    sombrear(img, m, FOLHA if vivo else SILH_SECA, contorno=False)
    # capim / gravetos por cima
    for _ in range(24):
        x = int(rng.integers(8, W - 8))
        col = np.where(m[:, x])[0]
        if not len(col):
            continue
        y = col[0]
        mm = mascara(H, W)
        traco(mm, [(x, y + 1), (x + rng.uniform(-3, 3), y - rng.uniform(3, 8))], .8, .5)
        sombrear(img, mm, FOLHA if vivo else SILH_SECA, contorno=False)
    return img


def moldura():
    galhos = [[galho_moldura(False, s) for s in (1, 2)], [galho_moldura(True, s) for s in (1, 2)]]
    moitas = [[moita_moldura(False, s) for s in (3, 4)], [moita_moldura(True, s) for s in (3, 4)]]
    salvar('moldura-galho', galhos, (96, 112), (0, 0), anims(('seco', 2, 0, False), ('vivo', 2, 0, False)))
    return salvar('moldura-moita', moitas, (128, 48), (64, 47), anims(('seca', 2, 0, False), ('viva', 2, 0, False)))


# --------------------------------------------------------- raízes do subsolo --

def raizes_subsolo():
    linhas = []
    for viva in (False, True):
        W, H = 128, 56
        img = tela(H, W)
        rng = np.random.default_rng(77)
        m = mascara(H, W)
        pontas = []
        for i in range(9):
            x = 6 + i * 14 + rng.uniform(-4, 4)
            pts = [(x, -2)]
            y = -2
            L = rng.uniform(20, 54)
            while y < L:
                y += 3
                x += rng.uniform(-1.6, 1.6)
                pts.append((x, y))
            traco(m, pts, rng.uniform(1.6, 2.8), .6)
            pontas += pts[3::4]
        sombrear(img, m, rampa((4, 3, 3), (14, 10, 8), (22, 16, 12), (32, 24, 18), (46, 34, 26)))
        if viva:
            for (x, y) in pontas[::2]:
                xi, yi = int(x) + 1, int(y)
                pinta(img, xi, yi, (150, 240, 170))
                pinta(img, xi + 1, yi, (90, 180, 120))
        linhas.append([img])
    return salvar('raizes-subsolo', linhas, (128, 56), (0, 0), anims(('seca', 1, 0, False), ('viva', 1, 0, False)))


# ------------------------------------------------------------- água --

def agua():
    """Lâmina da superfície: 32 px que repetem, 4 quadros de onda."""
    linhas = []
    for limpa in (False, True):
        crista = (150, 210, 214) if limpa else (118, 128, 92)
        brilho = (226, 250, 246) if limpa else (176, 180, 140)
        sob = (70, 140, 150) if limpa else (62, 70, 48)
        q = []
        for f in range(4):
            img = tela(6, 32)
            for x in range(32):
                y = 1 + round(math.sin((x / 32 + f / 4) * math.tau) * .8 + math.sin((x / 16 - f / 4) * math.tau) * .5)
                pinta(img, x, y, crista)
                pinta(img, x, y + 1, sob)
                pinta(img, x, y + 2, sob, 120)
                if (x + f * 5) % 13 == 0:
                    pinta(img, x, y, brilho)
                    pinta(img, x + 1, y, brilho)
            q.append(img)
        linhas.append(q)
    return salvar('agua', linhas, (32, 6), (0, 1), anims(('suja', 4, 5, True), ('limpa', 4, 5, True)))


# ------------------------------------------------------------ prévia --

def previa(folhas):
    Z = 3
    pad = 10
    larg = max(f.shape[1] for _, f in folhas) * Z + pad * 2 + 160
    alt = sum(f.shape[0] * Z + pad for _, f in folhas) + pad
    out = Image.new('RGBA', (larg, alt), (24, 28, 32, 255))
    d = ImageDraw.Draw(out)
    y = pad
    for nome, f in folhas:
        im = Image.fromarray(f).resize((f.shape[1] * Z, f.shape[0] * Z), Image.NEAREST)
        fundo = Image.new('RGBA', im.size, (52, 58, 64, 255))
        fundo.alpha_composite(im)
        out.paste(fundo, (160, y))
        d.text((pad, y + 4), nome, fill=(220, 220, 210, 255))
        y += f.shape[0] * Z + pad
    os.makedirs(os.path.join(AQUI, 'pixel', '_previa'), exist_ok=True)
    out.save(os.path.join(AQUI, 'pixel', '_previa', 'objetos.png'))


def main():
    folhas = []
    folhas.append(('espinhos', espinhos()))
    folhas.append(('fogo', fogo()))
    folhas.append(('galho', galho()))
    folhas.append(('toco', toco()))
    folhas.append(('fumaca', fumaca()))
    folhas.append(('semente', semente()))
    folhas.append(('salvamento', salvamento()))
    folhas.append(('altar+emblema', altar()))
    folhas.append(('fonte', fonte()))
    folhas.append(('fragmento', fragmento()))
    folhas.append(('lapide', lapide()))
    folhas.append(('portao', portao()))
    folhas.append(('barreira', barreira()))
    prisoes()
    for n in ('tora', 'piche', 'arame', 'altar', 'barreira-borda', 'moldura-galho'):
        pass
    folhas.append(('moldura', moldura()))
    folhas.append(('raizes subsolo', raizes_subsolo()))
    folhas.append(('agua', agua()))
    for n in ('tora', 'piche', 'arame', 'altar', 'barreira-borda', 'moldura-galho'):
        folhas.append((n, np.array(Image.open(os.path.join(SAIDA, n + '.png')).convert('RGBA'))))
    previa(folhas)
    print('ok', len(folhas))


if __name__ == '__main__':
    main()
