"""Errante redesenhado PIXEL A PIXEL (piloto do estilo novo dos parasitas).

Lobo-guará tomado pelo piche: pernas esticadas demais, crina virando
espinhos de óleo, focinho rachado numa boca comprida, barriga inchada
pingando, sacola plástica fundida no flanco e rabo virado corda de óleo.

O desenho é a máscara à mão (cada linha diz quais pixels são corpo); a luz
de cima-esquerda, o aro claro por dentro e o anel preto por fora saem de
regra fixa, igual em todo parasita.
"""
import os

import numpy as np
from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.abspath(__file__))
W, H = 56, 48

# corpo: linha -> trechos (x0, x1) inclusivos
CORPO = {
    0: [(40, 40), (48, 48)],
    1: [(40, 41), (47, 48)],
    2: [(40, 42), (46, 48)],
    3: [(40, 42), (46, 48)],
    4: [(41, 43), (45, 48)],
    5: [(41, 48)],
    6: [(41, 48)],
    7: [(40, 49)],
    8: [(40, 50)],
    9: [(39, 51)],
    10: [(39, 53)],
    11: [(39, 55)],
    12: [(40, 55)],
    13: [(40, 54)],
    14: [(39, 52)],
    15: [(37, 49)],
    16: [(36, 43)],
    17: [(35, 42)],
    18: [(34, 42)],
    19: [(32, 41)],
    20: [(18, 41)],
    21: [(14, 41)],
    22: [(9, 40)],
    23: [(8, 40)],
    24: [(7, 39)],
    25: [(6, 38)],
    26: [(6, 37)],
    27: [(5, 36)],
    28: [(5, 8), (12, 35)],
    29: [(5, 8), (13, 18), (21, 27), (30, 35)],
    30: [(5, 7), (14, 17), (19, 20), (22, 26), (29, 30), (31, 34)],
    31: [(5, 7), (14, 17), (19, 20), (23, 25), (29, 30), (31, 34)],
    32: [(6, 7), (14, 16), (19, 20), (29, 30), (32, 33)],
    33: [(6, 6), (14, 16), (19, 20), (29, 30), (32, 33)],
    34: [(13, 14), (19, 20), (29, 30), (32, 33)],
    35: [(12, 13), (19, 20), (29, 30), (32, 33)],
    36: [(12, 13), (19, 20), (29, 30), (32, 33)],
    37: [(11, 12), (19, 20), (29, 30), (32, 33)],
    38: [(11, 12), (19, 20), (29, 30), (32, 33)],
    39: [(11, 12), (18, 19), (29, 30), (32, 33)],
    40: [(11, 12), (18, 19), (29, 30), (32, 33)],
    41: [(12, 13), (18, 19), (28, 29), (33, 34)],
    42: [(12, 13), (18, 19), (28, 29), (33, 34)],
    43: [(12, 13), (18, 19), (28, 29), (33, 34)],
    44: [(12, 13), (18, 19), (28, 29), (33, 34)],
    45: [(12, 13), (18, 19), (28, 29), (33, 34)],
    46: [(12, 13), (18, 19), (28, 29), (33, 34)],
    47: [(12, 15), (18, 20), (28, 30), (33, 36)],
}
# crina: poucos espinhos grandes de piche, inclinados pra trás
for (x0, y0, alt) in ((39, 14, 5), (35, 16, 5), (31, 18, 4), (27, 19, 3)):
    for k in range(alt):
        x = x0 - round(k * 1.2)
        meia = 1 if k < alt - 2 else 0
        CORPO.setdefault(y0 - k, []).append((x - meia - (k < 2), x + meia))
# bolhas de piche estufando o lombo
for (cx, cy, r) in ((20, 19, 2.2), (24, 18.5, 1.6), (16, 20, 1.2)):
    for y in range(int(cy - r) - 1, int(cy + r) + 2):
        for x in range(int(cx - r) - 1, int(cx + r) + 2):
            if (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= r * r:
                CORPO.setdefault(y, []).append((x, x))
# a pata de trás derrete: a perna afina e escorre numa poça
for y in range(41, 48):
    CORPO[y] = [t for t in CORPO[y] if t[0] > 14]
CORPO[41].append((12, 12)); CORPO[42].append((12, 12)); CORPO[43].append((12, 12))
CORPO[44].append((11, 12)); CORPO[45].append((10, 13))
CORPO[46].append((7, 15)); CORPO[47].append((5, 17))
PINGOS = [(48, 16), (48, 17), (48, 19), (24, 32), (24, 33), (24, 35), (26, 32), (26, 34), (6, 35)]

OLHO = [(44, 9), (45, 9), (44, 10), (45, 10), (46, 10)]
BOCA = [(x, 13) for x in range(46, 55)]
DENTES = [(48, 14), (51, 14)]
SACOLA = {22: (20, 22), 23: (19, 24), 24: (19, 26), 25: (20, 26), 26: (22, 25), 27: (23, 23)}
TRAPOS = [(27, 30), (27, 31), (28, 32), (21, 30), (21, 31)]
OLEO = {(16, 21): 'p', (17, 21): 'g', (21, 20): 'g', (22, 20): 'y', (33, 19): 'p', (34, 19): 'g',
        (38, 16): 'y', (39, 16): 'p', (10, 23): 'g', (11, 23): 'p', (19, 17): 'g', (20, 17): 'p',
        (23, 17): 'y', (8, 46): 'p', (9, 46): 'g', (10, 46): 'y'}

C = {
    'K': (4, 3, 6), '1': (11, 10, 15), '2': (20, 18, 27), '3': (32, 29, 42), '4': (62, 58, 80),
    'm': (0, 0, 0), 'W': (244, 240, 230), 'w': (170, 166, 150), 'T': (200, 196, 180),
    'b': (138, 144, 134), 'B': (184, 188, 176),
    'r': (58, 42, 84), 's': (40, 32, 58),
}


def desenhar():
    m = np.zeros((H, W), bool)
    for y, trechos in CORPO.items():
        for x0, x1 in trechos:
            m[y, x0:x1 + 1] = True
    for x, y in PINGOS:
        m[y, x] = True
    img = np.zeros((H, W, 4), np.uint8)

    def tinta(x, y, k):
        img[y, x, :3] = C[k]
        img[y, x, 3] = 255

    viz = lambda y, x: 0 <= y < H and 0 <= x < W and m[y, x]
    for y in range(H):
        for x in range(W):
            if not m[y, x]:
                continue
            cima, esq = viz(y - 1, x), viz(y, x - 1)
            baixo, dir_ = viz(y + 1, x), viz(y, x + 1)
            if not cima or not esq:
                k = '4' if not cima else '3'         # aro: luz de cima-esquerda
            elif not viz(y - 2, x) or not viz(y, x - 2):
                k = '3'
            elif not baixo or not dir_ or not viz(y + 2, x):
                k = '1'                              # sombra embaixo/direita
            else:
                k = '2'
            tinta(x, y, k)
    # anel escuro por fora
    for y in range(H):
        for x in range(W):
            if not m[y, x] and any(viz(y + dy, x + dx) for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                tinta(x, y, 'K')
    # reflexo de óleo: UM traço contínuo logo abaixo do topo das costas,
    # escuro, que só aparece onde a luz bate (lombo entre a cauda e a crina)
    for x in range(13, 31):
        col = np.where(m[:, x])[0]
        if len(col) == 0:
            continue
        y = col[0] + 2
        if m[y, x]:
            tinta(x, y, 'r' if 16 <= x <= 27 else 's')
    for x, y in BOCA:
        tinta(x, y, 'm')
    for x, y in DENTES:
        tinta(x, y, 'T')
    for x, y in OLHO:
        tinta(x, y, 'W')
    tinta(43, 10, 'w')
    return img


def main():
    spr = desenhar()
    Z, pad = 8, 12
    sprite = Image.fromarray(spr)
    out = Image.new('RGBA', (pad * 4 + W * Z * 2 + W * 2 + 20, H * Z + pad * 2), (12, 12, 14, 255))
    for i, bg in enumerate(((22, 28, 34), (140, 150, 162))):
        cel = Image.new('RGBA', (W, H), bg + (255,))
        cel.alpha_composite(sprite)
        out.paste(cel.resize((W * Z, H * Z), Image.NEAREST), (pad + i * (W * Z + pad), pad))
    # tamanho real no jogo (1 px de arte = 2 px de tela)
    cel = Image.new('RGBA', (W, H), (22, 28, 34, 255))
    cel.alpha_composite(sprite)
    out.paste(cel.resize((W * 2, H * 2), Image.NEAREST), (pad * 3 + W * Z * 2, pad))
    ImageDraw.Draw(out).text((pad * 3 + W * Z * 2, pad + H * 2 + 6), 'tamanho no jogo', fill=(150, 146, 136, 255))
    os.makedirs(os.path.join(AQUI, 'pixel', '_previa'), exist_ok=True)
    out.save(os.path.join(AQUI, 'pixel', '_previa', 'errante-novo.png'))
    sprite.save(os.path.join(AQUI, 'pixel', '_previa', 'errante-novo-sprite.png'))
    print('ok')


if __name__ == '__main__':
    main()
