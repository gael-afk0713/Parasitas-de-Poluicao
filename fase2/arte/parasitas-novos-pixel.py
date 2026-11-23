"""Os seis parasitas redesenhados PIXEL A PIXEL (estilo aprovado no errante).

Uso:  python fase2/arte/parasitas-novos-pixel.py
Grava fase2/arte/pixel/_previa/parasitas-novos.png (+ um sprite por bicho)

Regras do estilo (aprovadas no piloto do errante):
- bicho da floresta reconhecível, com o corpo mudado pela poluição;
- máscara desenhada à mão (trechos por linha, pontos, discos posicionados);
- luz de cima-esquerda, aro claro por dentro, anel preto por fora (regra fixa);
- olho único de lado; UMA cor de destaque por bicho, contida:
  errante e rastejante = reflexo de óleo, espreita = fumaça,
  cuspidor = gosma verde, estopim = brasa, tecelão = linha de pesca.
"""
import importlib.util
import os

import numpy as np
from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.abspath(__file__))
PREVIA = os.path.join(AQUI, 'pixel', '_previa')

COR = {
    'K': (4, 3, 6), '1': (11, 10, 15), '2': (20, 18, 27), '3': (32, 29, 42), '4': (62, 58, 80),
    'm': (0, 0, 0), 'W': (244, 240, 230), 'w': (170, 166, 150), 'T': (200, 196, 180),
    'r': (58, 42, 84), 's': (40, 32, 58),                    # óleo
    'f': (64, 64, 70), 'F': (96, 96, 102),                   # fumaça
    'G': (156, 196, 44), 'g': (84, 116, 22),                 # gosma
    'E': (255, 176, 64), 'e': (196, 76, 22),                 # brasa
    'L': (176, 178, 166), 'l': (120, 122, 112),              # linha de pesca
}


class Bicho:
    def __init__(self, W, H):
        self.W, self.H = W, H
        self.m = np.zeros((H, W), bool)
        self.furos = []
        self.tintas = []

    # --- máscara
    def linhas(self, d):
        for y, trechos in d.items():
            for x0, x1 in trechos:
                if 0 <= y < self.H:
                    self.m[y, max(0, x0):min(self.W, x1 + 1)] = True

    def pontos(self, pts):
        for x, y in pts:
            if 0 <= x < self.W and 0 <= y < self.H:
                self.m[y, x] = True

    def disco(self, cx, cy, r, ry=None):
        ry = ry or r
        yy, xx = np.mgrid[0:self.H, 0:self.W] + .5
        self.m |= ((xx - cx) / r) ** 2 + ((yy - cy) / ry) ** 2 <= 1

    def traco(self, pts, w=2):
        im = Image.new('L', (self.W, self.H), 0)
        ImageDraw.Draw(im).line(pts, fill=255, width=w)
        self.m |= np.asarray(im) > 0

    def fiapo(self, pts, k='f'):
        im = Image.new('L', (self.W, self.H), 0)
        ImageDraw.Draw(im).line(pts, fill=255, width=1)
        ys, xs = np.where(np.asarray(im) > 0)
        self.tintas += [(x, y, k) for x, y in zip(xs, ys) if not self.m[y, x]]

    def furo(self, pts):                       # buracos (asa rasgada, malha)
        self.furos += pts

    # --- tinta por cima do sombreado
    def tinta(self, pts, k):
        self.tintas += [(x, y, k) for x, y in pts]

    def render(self):
        m = self.m.copy()
        for x, y in self.furos:
            m[y, x] = False
        H, W = m.shape
        img = np.zeros((H, W, 4), np.uint8)

        def pinta(x, y, k):
            if 0 <= x < W and 0 <= y < H:
                img[y, x, :3] = COR[k]
                img[y, x, 3] = 255

        viz = lambda y, x: 0 <= y < H and 0 <= x < W and m[y, x]
        for y in range(H):
            for x in range(W):
                if not m[y, x]:
                    continue
                if not viz(y - 1, x) or not viz(y, x - 1):
                    k = '4' if not viz(y - 1, x) else '3'
                elif not viz(y - 2, x) or not viz(y, x - 2):
                    k = '3'
                elif not viz(y + 1, x) or not viz(y, x + 1) or not viz(y + 2, x):
                    k = '1'
                else:
                    k = '2'
                pinta(x, y, k)
        for y in range(H):
            for x in range(W):
                if not m[y, x] and any(viz(y + dy, x + dx) for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    pinta(x, y, 'K')
        for x, y, k in self.tintas:
            pinta(x, y, k)
        return img

    def reflexo(self, x0, x1, desce=2, forte=(0, 99)):
        """Óleo: um traço contínuo logo abaixo do topo, onde a luz bate."""
        for x in range(x0, x1 + 1):
            col = np.where(self.m[:, x])[0]
            if len(col):
                y = col[0] + desce
                if self.m[min(y, self.H - 1), x]:
                    self.tinta([(x, y)], 'r' if forte[0] <= x <= forte[1] else 's')


# =========================================================== ESPREITA
def espreita():
    """Urubu de fumaça planando: asas em V com 'dedos', penas rasgadas,
    bico comprido rachado, a borda de trás das asas e a cauda viram fumaça."""
    b = Bicho(56, 40)
    b.linhas({
        1: [(8, 9), (32, 33)],
        2: [(5, 6), (8, 9), (32, 33), (35, 36)],
        3: [(5, 6), (8, 9), (11, 12), (32, 33), (35, 36), (38, 39)],
        4: [(5, 6), (8, 9), (11, 12), (14, 15), (32, 33), (35, 36), (38, 39)],
        5: [(5, 7), (8, 10), (11, 13), (14, 16), (31, 39)],
        6: [(6, 18), (31, 39)],
        7: [(7, 19), (31, 38)],
        8: [(8, 21), (30, 38)],
        9: [(9, 22), (30, 37)],
        10: [(10, 23), (30, 37)],
        11: [(11, 25), (30, 36)],
        12: [(12, 26), (30, 36)],
        13: [(13, 27), (30, 36)],
        14: [(14, 28), (30, 35)],
        15: [(15, 29), (31, 35)],
        16: [(16, 30), (31, 35)],
        17: [(17, 35)],
        18: [(18, 36)],
        19: [(19, 37), (39, 39)],
        20: [(18, 38), (41, 44)],
        21: [(16, 46)],
        22: [(12, 47)],
        23: [(8, 48)],
        24: [(6, 50)],
        25: [(6, 52)],
        26: [(7, 41), (43, 53)],
        27: [(9, 40), (44, 46), (51, 53)],
        28: [(12, 38), (52, 53)],
        29: [(16, 34), (52, 52)],
        30: [(20, 30)],
        31: [(23, 27)],
    })
    b.pontos([(25, 32), (25, 33), (25, 35), (37, 19), (38, 18), (40, 19)])      # pingo, penas do colar
    # asa podre: furos no meio das penas
    b.furo([(14, 9), (15, 9), (19, 12), (20, 12), (24, 15), (22, 13), (33, 9), (34, 12), (33, 13)])
    b.tinta([(x, 25) for x in range(46, 53)], 'm')                               # bico rachado
    # fumaça saindo da borda de trás e da cauda
    for pts, k in ((((6, 24), (3, 23), (0, 24)), 'F'), (((6, 26), (3, 27), (1, 26), (0, 27)), 'f'),
                   (((8, 28), (5, 30), (3, 30), (1, 32)), 'f'), (((11, 29), (9, 32), (7, 33)), 'F'),
                   (((7, 8), (4, 10), (3, 13), (1, 14)), 'f'), (((9, 13), (6, 15), (5, 18)), 'F'),
                   (((13, 17), (10, 19), (8, 21)), 'f'), (((30, 7), (28, 9), (27, 12)), 'f')):
        b.fiapo(list(pts), k)
    b.tinta([(44, 22), (45, 22), (44, 23)], 'W')
    b.tinta([(43, 23)], 'w')
    return b.render()


# =========================================================== CUSPIDOR
def cuspidor():
    """Sapo-cururu de esgoto, no jeito de sapo de pixel art: célula pequena,
    poucas formas grandes, olho numa bossa que fura a silhueta, boca reta e
    larga, coxa de trás num oval com o pé chato à frente. As verrugas viraram
    bocais de cano e a glândula atrás do olho vaza gosma."""
    b = Bicho(40, 30)
    b.linhas({
        2: [(12, 16)],
        3: [(13, 15)],
        4: [(13, 15), (18, 21)],
        5: [(13, 15), (19, 20), (27, 30)],
        6: [(13, 15), (19, 20), (26, 31)],
        7: [(13, 15), (19, 20), (22, 24), (25, 32)],
        8: [(10, 33)],
        9: [(8, 34)],
        10: [(6, 35)],
        11: [(5, 36)],
        12: [(4, 37)],
        13: [(4, 37)],
        14: [(3, 36)],
        15: [(3, 35)],
        16: [(3, 34)],
        17: [(3, 33)],
        18: [(3, 32)],
        19: [(3, 31)],
        20: [(3, 30)],
        21: [(3, 14), (17, 29)],
        22: [(3, 14), (25, 29)],
        23: [(3, 14), (25, 28)],
        24: [(4, 14), (25, 28)],
        25: [(4, 13), (24, 28)],
        26: [(3, 18), (24, 28)],
        27: [(2, 19), (23, 30)],
        28: [(2, 4), (6, 8), (10, 12), (14, 15), (17, 19), (22, 24), (26, 27), (29, 31)],
    })
    b.tinta([(13, 2), (14, 2), (15, 2), (19, 4), (20, 4)], 'm')                 # boca dos canos
    b.tinta([(5, 17), (6, 15), (8, 14), (11, 14), (13, 15), (14, 17), (15, 19), (15, 21)], '1')  # dobra da coxa
    b.tinta([(x, 13) for x in range(27, 38)], 'm')                             # boca reta e larga
    b.tinta([(16, 4), (16, 5), (16, 7), (21, 5), (21, 6), (21, 8), (23, 9), (23, 10), (23, 12),
             (37, 14), (37, 15), (37, 17), (21, 22), (21, 23), (21, 25)], 'G')
    b.tinta([(16, 6), (21, 7), (23, 11), (37, 16), (21, 24)], 'g')
    b.tinta([(28, 6), (29, 6), (28, 7)], 'W')
    b.tinta([(27, 7)], 'w')
    return b.render()


# ========================================================== RASTEJANTE
def rastejante():
    """Lagarta-mede-palmo de petróleo: gomos de óleo em arco, tampinhas e
    cacos no lugar dos espinhos, pinga do meio do arco, rastro de óleo."""
    b = Bicho(56, 26)
    for cx, cy, r in ((5, 21, 3.2), (9, 19.5, 3.6), (13, 17, 3.9), (17, 14, 4.1), (21, 12, 4.3),
                      (26, 11, 4.4), (31, 11.5, 4.4), (35, 13, 4.2), (39, 15.5, 4.0), (43, 18, 3.8)):
        b.disco(cx, cy, r)
    b.disco(47, 20, 3.9, 3.6)                                                   # cabeça
    b.linhas({24: [(3, 4), (7, 8), (43, 44), (47, 48)], 25: [(0, 9), (42, 49)]})  # patinhas + rastro
    for x, y in ((17, 9), (26, 6), (35, 8)):                                    # tampinhas em haste
        b.pontos([(x, y), (x, y - 1), (x, y - 2), (x - 1, y - 3), (x, y - 3), (x + 1, y - 3)])
    for x, y in ((21, 7), (31, 6), (39, 11)):                                   # cacos
        b.pontos([(x, y), (x, y - 1), (x + 1, y - 2), (x - 1, y)])
    b.pontos([(28, 16), (28, 17), (28, 19)])                                    # pinga do arco
    centros = [(5, 21), (9, 19.5), (13, 17), (17, 14), (21, 12), (26, 11), (31, 11.5), (35, 13), (39, 15.5), (43, 18)]
    for (x0, y0), (x1, y1) in zip(centros, centros[1:]):        # vinco entre gomos (em cima e embaixo)
        x = int((x0 + x1) / 2)
        col = np.where(b.m[:, x])[0]
        if len(col):
            b.furo([(x, col[0])])
            b.tinta([(x, col[-1])], 'K')
    b.reflexo(8, 42, desce=2, forte=(16, 34))
    b.tinta([(50, 22), (51, 22), (51, 21)], 'T')                                # mandíbula
    b.tinta([(48, 18), (49, 18), (48, 19)], 'W')
    b.tinta([(47, 19)], 'w')
    return b.render()


# ============================================================ ESTOPIM
def estopim():
    """Tatu de tambor: casco alto de placas de lata enferrujada com rebites,
    rachaduras em brasa entre as cintas, rabo comprido que é o pavio aceso."""
    b = Bicho(48, 36)
    b.disco(22, 27, 15, 19)                                                     # casco em arco
    b.m[28:, :] = False
    b.linhas({
        26: [(7, 37)], 27: [(7, 37)],
        28: [(8, 9), (11, 12), (14, 15), (17, 18), (20, 21), (23, 24), (26, 27), (29, 30), (33, 37)],  # saia serrilhada
        16: [(37, 39)], 17: [(36, 40)], 18: [(35, 41)], 19: [(34, 42)], 20: [(34, 43)],
        21: [(34, 44)], 22: [(35, 45)], 23: [(36, 46)], 24: [(37, 46)], 25: [(38, 47)], 26: [(42, 47)],
        27: [(44, 46)],
    })
    b.pontos([(37, 10), (37, 11), (38, 12), (37, 12), (38, 13), (37, 14), (38, 14), (37, 15),     # orelhas
              (40, 12), (40, 13), (41, 14), (40, 14), (41, 15), (40, 15), (41, 16)])
    for x0 in (11, 31):                                                         # patas com garras
        b.linhas({y: [(x0, x0 + 3)] for y in range(28, 34)})
        b.pontos([(x0 + k, 34) for k in range(5)] + [(x0 + 4, 35), (x0 + 2, 35)])
    b.traco([(8, 24), (4, 26), (2, 28), (1, 31)], w=2)                          # rabo afinando
    b.traco([(1, 31), (1, 33)], w=1)
    b.pontos([(0, 22), (1, 21), (1, 20)])
    b.traco([(2, 27), (1, 24), (1, 21)], w=1)                                   # pavio sobe
    for x in (15, 22, 29):                                                      # cintas com brasa
        col = np.where(b.m[:, x])[0]
        b.tinta([(x, y) for y in range(col[0] + 1, 27)], 'm')
        b.tinta([(x, col[0] + 5), (x, col[0] + 9)], 'e')
        b.tinta([(x, col[0] + 6)], 'E')
    b.tinta([(12, 18), (19, 12), (26, 12), (32, 17), (18, 22), (25, 20)], '4')  # rebites
    b.tinta([(1, 19), (0, 20), (2, 19)], 'E')
    b.tinta([(1, 20)], 'e')
    b.tinta([(40, 19), (41, 19), (40, 20)], 'W')
    b.tinta([(39, 20)], 'w')
    return b.render()


# ============================================================ TECELÃO
def tecelao():
    """Caranguejeira pendurada na linha de pesca: abdome peludo enrolado em
    rede, uma pata virou arame torto, outra é um toco pingando."""
    b = Bicho(40, 48)
    b.disco(20, 15, 7.5, 8.5)                                                   # abdome
    b.disco(20, 28.5, 5.5, 5)                                                   # cefalotórax
    b.linhas({22: [(18, 22)], 23: [(18, 22)]})
    for (ax, ay), (jx, jy), (px_, py_) in (((15, 25), (7, 15), (3, 25)), ((15, 27), (5, 22), (1, 33)),
                                           ((15, 30), (6, 30), (3, 41)), ((17, 32), (10, 37), (8, 46))):
        b.traco([(ax, ay), (jx, jy), (px_, py_)], w=2)                          # patas peludas (esq.)
    for (ax, ay), (jx, jy), (px_, py_) in (((25, 25), (33, 15), (37, 25)), ((25, 30), (34, 30), (37, 41)),
                                           ((23, 32), (30, 37), (32, 46))):
        b.traco([(ax, ay), (jx, jy), (px_, py_)], w=2)
    b.traco([(25, 27), (31, 21), (34, 24), (36, 22), (38, 30), (36, 33)], w=1)  # pata de arame
    b.traco([(18, 33), (17, 36)], w=2)                                          # quelíceras
    b.traco([(22, 33), (23, 36)], w=2)
    for x, y in ((12, 10), (11, 15), (13, 20), (28, 10), (29, 15), (27, 20), (6, 13), (4, 21), (34, 13),
                 (2, 32), (38, 40), (9, 45)):
        b.pontos([(x, y)])                                                      # pelos soltos
    b.furo([(16, 12), (20, 10), (24, 13), (18, 18), (22, 17)])                  # malha da rede
    b.tinta([(20, y) for y in range(0, 7)], 'L')                               # linha de pesca
    b.tinta([(14, 9), (15, 10), (16, 11), (17, 12), (24, 9), (23, 10), (22, 11), (21, 12),
             (13, 16), (14, 17), (26, 16), (25, 17)], 'l')                      # rede apertando o abdome
    b.tinta([(17, 37), (23, 37)], 'T')
    b.tinta([(22, 26), (23, 26), (22, 27)], 'W')
    b.tinta([(21, 27)], 'w')
    return b.render()


def errante():
    spec = importlib.util.spec_from_file_location('er', os.path.join(AQUI, 'parasita-errante-pixel.py'))
    er = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(er)
    return er.desenhar()


TODOS = [('Errante', errante), ('Espreita', espreita), ('Cuspidor', cuspidor),
         ('Rastejante', rastejante), ('Estopim', estopim), ('Tecelão', tecelao)]


def main():
    Z, pad, topo = 6, 14, 22
    blocos = []
    for nome, fn in TODOS:
        spr = Image.fromarray(fn())
        spr.save(os.path.join(PREVIA, f'parasita-novo-{nome.lower().replace("ã", "a")}.png'))
        w, h = spr.size
        bl = Image.new('RGBA', (pad * 3 + w * Z * 2 + w * 2 + 8, h * Z + topo + pad), (12, 12, 14, 255))
        dr = ImageDraw.Draw(bl)
        dr.text((pad, 5), nome, fill=(232, 228, 218, 255))
        for i, bg in enumerate(((22, 28, 34), (140, 150, 162))):
            cel = Image.new('RGBA', (w, h), bg + (255,))
            cel.alpha_composite(spr)
            bl.paste(cel.resize((w * Z, h * Z), Image.NEAREST), (pad + i * (w * Z + pad), topo))
        cel = Image.new('RGBA', (w, h), (22, 28, 34, 255))
        cel.alpha_composite(spr)
        bl.paste(cel.resize((w * 2, h * 2), Image.NEAREST), (pad * 3 + w * Z * 2 - 6, topo))
        blocos.append(bl)
    Wt = max(b.width for b in blocos)
    out = Image.new('RGBA', (Wt, sum(b.height for b in blocos)), (12, 12, 14, 255))
    y = 0
    for b in blocos:
        out.paste(b, (0, y))
        y += b.height
    out.save(os.path.join(PREVIA, 'parasitas-novos.png'))
    print('ok', out.size)


if __name__ == '__main__':
    main()
