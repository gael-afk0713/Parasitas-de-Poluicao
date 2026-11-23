"""Silhuetas dos parasitas novos (etapa 2 do redesenho, só forma + olho).

Uso:  python fase2/arte/silhuetas-parasitas.py
Grava fase2/arte/pixel/_previa/silhuetas-<bicho>.png e silhuetas-todas.png

Cada silhueta é desenhada com pontos colocados à mão numa célula de 64x64
(1 px de arte = 2 px de jogo), de perfil, virada pra direita, olho único.
Conceito: bicho da floresta tomado pela poluição. Inspiração de CLIMA nas
sombras do Abismo de Hollow Knight (silhueta preta simples, olho de luz,
corpo que se desfaz embaixo), sem copiar o desenho: aqui o corpo escorre
óleo, vira fumaça ou carrega lixo.
"""
import math
import os

from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, 'pixel', '_previa')
S = 64
PRETO = (10, 10, 14, 255)
OLHO = (244, 240, 230, 255)


class D:
    def __init__(self):
        self.im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def p(self, *pts):                      # polígono
        self.d.polygon(pts, fill=PRETO)

    def l(self, *pts, w=1):                 # traço (perna, fio, pingo)
        self.d.line(pts, fill=PRETO, width=w, joint='curve')

    def e(self, x0, y0, x1, y1):            # elipse
        self.d.ellipse((x0, y0, x1, y1), fill=PRETO)

    def px(self, x, y, c=PRETO):
        self.d.point((x, y), fill=c)

    def olho(self, x, y, w=2, h=2):
        self.d.rectangle((x, y, x + w - 1, y + h - 1), fill=OLHO)

    def pingo(self, x, y, L):               # escorrido + gota solta
        self.l((x, y), (x, y + L))
        self.px(x, y + L + 2)


# ------------------------------------------------ ERRANTE · lobo-guará de piche
def juba(g, base):
    """Crina eriçada na nuca e ombros (a marca do lobo-guará)."""
    for x, y, h in base:
        g.p((x - 1, y), (x, y - h), (x + 2, y))


def trapos(g, xs, y0):
    """Sacola rasgada pendurada no lombo como capa."""
    for i, x in enumerate(xs):
        L = 8 + (i * 5) % 6
        g.p((x, y0), (x + 3, y0), (x + 2, y0 + L), (x + 1, y0 + L - 2), (x, y0 + L + 1))


def errante_a():
    """Lobo-guará em pé: pernas de pau, orelhonas, focinho fino, capa de sacola."""
    g = D()
    g.p((15, 34), (18, 29), (30, 27), (38, 28), (42, 32), (40, 38), (30, 40), (19, 39))
    g.p((37, 30), (41, 22), (45, 18), (49, 20), (45, 31))
    juba(g, ((37, 29, 5), (39, 25, 6), (41, 22, 5), (43, 19, 3)))
    g.p((45, 17), (50, 16), (53, 18), (62, 22), (61, 24), (52, 24), (46, 22))
    g.p((44, 18), (42, 5), (49, 15))
    g.p((48, 17), (53, 5), (54, 18))
    for a, b, c in (((21, 37), (20, 48), (21, 59)), ((25, 38), (27, 48), (25, 59)),
                    ((36, 37), (37, 48), (37, 59)), ((39, 36), (41, 47), (41, 59))):
        g.l(a, b, c, w=2)
    g.p((16, 31), (10, 35), (8, 43), (11, 46), (14, 41), (17, 36))
    trapos(g, (20, 25, 30), 30)
    for x, L in ((34, 5), (38, 3)):
        g.pingo(x, 39, L)
    g.olho(53, 18)
    return g.im

def errante_b():
    """Rondando curvado: cabeça abaixo do lombo, crina toda em pé."""
    g = D()
    g.p((12, 36), (16, 29), (28, 25), (36, 27), (42, 32), (42, 38), (32, 41), (18, 40))
    g.p((38, 31), (46, 33), (50, 36), (46, 40), (40, 38))
    juba(g, ((32, 26, 6), (35, 27, 8), (38, 29, 8), (41, 31, 6), (44, 33, 4)))
    g.p((47, 33), (52, 33), (62, 39), (61, 41), (52, 41), (48, 39))
    g.p((47, 34), (45, 23), (51, 32))
    g.p((50, 34), (55, 23), (55, 35))
    for a, b, c in (((18, 38), (14, 48), (16, 59)), ((23, 40), (25, 50), (23, 59)),
                    ((37, 39), (40, 49), (39, 59)), ((41, 37), (46, 47), (47, 59))):
        g.l(a, b, c, w=2)
    g.p((13, 33), (6, 38), (3, 46), (7, 45), (12, 39))
    trapos(g, (17, 22, 27), 28)
    for x, L in ((31, 6), (35, 4)):
        g.pingo(x, 41, L)
    g.olho(54, 35)
    return g.im

def errante_c():
    """Derretendo: a frente ainda é lobo, a traseira já virou poça de óleo."""
    g = D()
    g.p((14, 54), (17, 40), (24, 31), (36, 28), (42, 32), (41, 40), (34, 50), (24, 56))
    g.p((37, 31), (41, 23), (45, 19), (49, 21), (45, 32))
    juba(g, ((37, 30, 5), (39, 26, 6), (41, 23, 5)))
    g.p((45, 18), (50, 17), (53, 19), (62, 23), (61, 25), (52, 25), (46, 23))
    g.p((44, 19), (42, 6), (49, 16))
    g.p((48, 18), (53, 6), (54, 19))
    g.l((37, 40), (38, 50), (38, 59), w=2)
    g.l((40, 38), (43, 48), (43, 59), w=2)
    g.p((2, 61), (6, 56), (16, 53), (28, 55), (36, 59), (37, 61))
    for x, y, L in ((18, 46, 5), (24, 52, 3), (30, 48, 7)):
        g.pingo(x, y, L)
    g.olho(53, 19)
    return g.im

# ------------------------------------------------- ESPREITA · urubu de fumaça
def espreita_a():
    """Planando: asas largas com 'dedos' que viram fumaça nas pontas."""
    g = D()
    g.p((24, 30), (32, 26), (42, 27), (46, 31), (40, 36), (28, 37))                   # corpo
    g.p((42, 28), (48, 24), (53, 25), (56, 29), (52, 30), (47, 30))                   # pescoço + cabeça
    g.p((54, 27), (59, 29), (56, 31))                                                  # bico curvo
    g.p((30, 28), (20, 18), (8, 14), (3, 16), (10, 20), (4, 22), (12, 25), (6, 28), (16, 30), (24, 32))  # asa trás
    g.p((36, 28), (44, 16), (52, 9), (58, 8), (52, 14), (58, 14), (50, 19), (55, 21), (44, 26))         # asa frente
    g.p((24, 33), (14, 38), (10, 43), (18, 40), (16, 46), (24, 38))                   # cauda
    for x, y in ((2, 13), (1, 19), (2, 25), (60, 6), (61, 12), (8, 46), (13, 49)):    # fiapos de fumaça
        g.e(x - 1, y - 1, x + 1, y + 1)
    g.olho(52, 26)
    return g.im


def espreita_b():
    """Quase só fumaça: corpo pequeno, asas em V que se desmancham, cauda de fuligem longa."""
    g = D()
    g.e(26, 28, 40, 38)
    g.p((37, 30), (44, 26), (49, 28), (50, 31), (44, 33))
    g.p((48, 29), (53, 31), (49, 32))
    g.p((28, 30), (18, 20), (12, 8), (16, 10), (18, 4), (21, 12), (26, 8), (26, 18), (33, 29))
    g.p((35, 29), (40, 16), (46, 6), (47, 12), (52, 8), (50, 18), (42, 30))
    for i, (x, y, r) in enumerate(((30, 41, 3), (27, 46, 3), (29, 51, 2), (25, 55, 2), (27, 59, 1))):
        g.e(x - r, y - r, x + r, y + r)
    for x, y in ((10, 5), (15, 1), (49, 4), (54, 6), (22, 58), (31, 62)):
        g.px(x, y)
    g.olho(45, 28)
    return g.im


def espreita_c():
    """Urubu pesado mergulhando: asas fechadas pra trás, rastro de fuligem."""
    g = D()
    g.p((14, 22), (24, 20), (36, 26), (46, 34), (50, 40), (44, 42), (32, 36), (18, 30))
    g.p((46, 36), (52, 40), (56, 46), (53, 47), (48, 43))
    g.p((54, 45), (58, 50), (54, 49))
    g.p((20, 21), (8, 10), (2, 8), (6, 14), (2, 16), (10, 20), (6, 24), (16, 26))
    g.p((28, 24), (22, 12), (18, 6), (26, 12), (26, 6), (32, 16), (34, 24))
    for x, y, r in ((10, 30, 2), (5, 34, 2), (2, 30, 1), (8, 38, 1), (14, 36, 1)):
        g.e(x - r, y - r, x + r, y + r)
    g.olho(50, 40)
    return g.im


# ------------------------------------------------- CUSPIDOR · sapo-cururu de esgoto
def cuspidor_a():
    """Atarracado, verrugas de cano enferrujado nas costas."""
    g = D()
    g.p((10, 56), (12, 44), (20, 34), (32, 30), (44, 32), (52, 38), (56, 46), (54, 52), (44, 56))
    g.p((44, 34), (50, 30), (56, 32), (60, 38), (58, 44), (52, 44))                   # cabeça
    g.p((48, 32), (50, 27), (54, 27), (55, 31))                                        # bossa do olho
    for x, h in ((22, 8), (29, 11), (36, 7)):                                          # canos
        g.d.rectangle((x - 2, 32 - h, x + 2, 34), fill=PRETO)
        g.d.rectangle((x - 3, 32 - h, x + 3, 33 - h), fill=PRETO)
    g.p((40, 52), (46, 50), (52, 60), (40, 60))                                        # mão da frente
    g.p((10, 54), (20, 50), (24, 60), (6, 60))                                         # pata traseira
    g.p((48, 44), (56, 44), (54, 50), (48, 49))                                        # papo
    g.pingo(51, 50, 3)
    g.olho(52, 29)
    return g.im


def cuspidor_b():
    """Papo enorme e pendurado, cheio de gosma; cabeça grande."""
    g = D()
    g.p((8, 58), (10, 46), (18, 36), (30, 32), (42, 32), (50, 36), (52, 44), (46, 56))
    g.p((40, 30), (48, 24), (58, 26), (62, 32), (60, 38), (50, 40))
    g.p((50, 26), (52, 20), (57, 21), (57, 26))
    g.e(42, 38, 58, 54)                                                                # papo inflado
    for x, h in ((20, 7), (27, 9)):
        g.d.rectangle((x - 2, 34 - h, x + 2, 36), fill=PRETO)
    g.p((30, 31), (33, 25), (36, 31))
    g.p((44, 54), (50, 52), (56, 60), (42, 60))
    g.p((8, 56), (18, 52), (22, 60), (4, 60))
    for x, L in ((47, 3), (53, 5)):
        g.pingo(x, 54, L)
    g.olho(53, 22)
    return g.im


def cuspidor_c():
    """Mais alto, agachado nas patas; um cano grosso que vaza nas costas."""
    g = D()
    g.p((14, 50), (16, 38), (24, 28), (36, 24), (46, 28), (52, 36), (50, 46), (40, 52), (24, 54))
    g.p((44, 28), (52, 22), (60, 26), (62, 32), (56, 36), (48, 36))
    g.p((50, 24), (52, 18), (56, 19), (57, 24))
    g.d.rectangle((24, 10, 30, 30), fill=PRETO)                                        # cano grosso
    g.p((22, 10), (32, 10), (31, 7), (23, 7))
    g.l((22, 11), (19, 16), (18, 22))                                                  # vazamento
    g.px(18, 25)
    g.l((18, 48), (14, 54), (10, 60), w=3)
    g.l((26, 52), (30, 56), (34, 60), w=3)
    g.l((44, 48), (46, 54), (48, 60), w=3)
    g.p((6, 60), (14, 58), (16, 61), (4, 61))
    g.p((44, 60), (52, 58), (54, 61), (42, 61))
    g.olho(53, 21)
    return g.im


# ------------------------------------------------ RASTEJANTE · lagarta de petróleo
def tampinha(g, x, y, h):
    g.l((x, y), (x, y - h))
    g.l((x - 1, y - h), (x + 1, y - h))


def gomos(g, pts, r0, r1):
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        r = r0 + (r1 - r0) * i / max(1, n - 1)
        g.e(x - r, y - r, x + r, y + r)


def rastejante_a():
    """Mede-palmo: arco de gomos, tampinhas em hastes nos gomos do alto."""
    g = D()
    pts = [(6 + 46 * t, 56 - 18 * math.sin(math.pi * t)) for t in [i / 9 for i in range(10)]]
    gomos(g, pts, 3.5, 4.5)
    g.e(51, 49, 61, 59)
    for x, y in pts[2:8]:
        tampinha(g, x, y - 4, 4)
    for x, y in pts[:2] + pts[8:]:
        g.l((x, y + 3), (x, 61))
    g.olho(57, 52)
    return g.im

def rastejante_b():
    """Erguida em S pra ameaçar; espinhos de caco nas costas."""
    g = D()
    pts = [(4 + i * 4, 57) for i in range(6)]
    pts += [(26, 53), (29, 49), (31, 45), (32, 41), (33, 37), (35, 33), (38, 30), (41, 28), (45, 27)]
    gomos(g, pts, 3, 5)
    g.e(44, 21, 54, 31)
    for x, y in pts[1:-1]:
        g.p((x - 1, y - 3), (x - 1, y - 8), (x + 2, y - 3))
    g.olho(50, 24)
    return g.im

def rastejante_c():
    """Comprida e baixa, deixa poça de óleo atrás; gomos bem marcados."""
    g = D()
    g.p((0, 61), (2, 58), (12, 57), (20, 58), (30, 61))                                # poça/rastro
    for i, x in enumerate(range(14, 58, 6)):
        r = 5 if i < 6 else 4
        g.e(x - r, 59 - r * 2 + (i % 2), x + r, 60)
    g.p((54, 50), (61, 50), (63, 56), (58, 58))
    for x in range(14, 54, 6):
        g.p((x - 1, 51), (x, 44 - (x % 4)), (x + 1, 51))
    g.olho(58, 52)
    return g.im


# ------------------------------------------------------ ESTOPIM · tatu de tambor
def estopim_a():
    """Tatu-bola: casco em domo com faixas, patinhas escondidas, rabo-pavio."""
    g = D()
    g.e(12, 30, 48, 66)                                    # domo (metade de baixo cortada)
    g.d.rectangle((0, 56, 63, 63), fill=(0, 0, 0, 0))
    for x in (24, 30, 36):                                 # faixas do casco (talhos)
        g.l((x, 31), (x, 34), w=1) if False else None
        g.px(x, 31, (0, 0, 0, 0)); g.px(x, 32, (0, 0, 0, 0))
    g.p((44, 46), (52, 44), (58, 47), (54, 51), (46, 54))  # cabeça pontuda com escudo
    g.p((48, 45), (49, 40), (51, 45))                      # orelha
    for x in (16, 22, 38, 44):
        g.d.rectangle((x, 56, x + 2, 59), fill=PRETO)
    g.p((13, 50), (7, 49), (3, 46), (8, 47), (13, 47))     # rabo afinando
    g.l((3, 46), (2, 41), (4, 37))                         # pavio
    g.d.rectangle((3, 34, 5, 36), fill=PRETO)
    g.olho(52, 46)
    return g.im

def estopim_b():
    """Tatu-galinha comprido: focinho e orelhas longas, rabo comprido que é o pavio."""
    g = D()
    g.e(10, 36, 46, 72)
    g.d.rectangle((0, 55, 63, 63), fill=(0, 0, 0, 0))
    for x in range(16, 42, 5):
        g.px(x, 37, (0, 0, 0, 0)); g.px(x, 38, (0, 0, 0, 0))
    g.p((42, 46), (50, 45), (63, 50), (52, 53), (44, 54))
    g.p((45, 46), (44, 38), (48, 45))
    g.p((47, 46), (49, 39), (50, 46))
    for x in (14, 20, 36, 42):
        g.d.rectangle((x, 55, x + 2, 59), fill=PRETO)
    g.l((11, 50), (5, 49), (1, 45), (1, 38))
    g.d.rectangle((0, 35, 2, 37), fill=PRETO)
    g.olho(50, 47)
    return g.im

def estopim_c():
    """Casco de tambor: aros e rebites, patas curtas, pavio enrolado sobre as costas."""
    g = D()
    g.d.rounded_rectangle((12, 32, 46, 57), radius=9, fill=PRETO)
    for y in (38, 50):                                     # aros do tambor (talhos na borda)
        g.px(12, y, (0, 0, 0, 0)); g.px(13, y, (0, 0, 0, 0))
        g.px(46, y, (0, 0, 0, 0)); g.px(45, y, (0, 0, 0, 0))
    g.p((44, 46), (52, 44), (58, 47), (54, 51), (46, 54))
    g.p((48, 45), (49, 40), (51, 45))
    for x in (16, 24, 34, 40):
        g.d.rectangle((x, 57, x + 2, 59), fill=PRETO)
    g.l((13, 44), (7, 40), (8, 30), (16, 25), (24, 26))
    g.d.rectangle((24, 24, 26, 26), fill=PRETO)
    g.olho(52, 46)
    return g.im

# ----------------------------------------------- TECELÃO · caranguejeira de rede
def tecelao_a():
    """Caranguejeira peluda pendurada: abdome redondo em cima, patas dobradas."""
    g = D()
    g.l((32, 0), (32, 16))                                                              # linha de pesca
    g.e(24, 14, 40, 32)                                                                 # abdome
    g.e(26, 30, 38, 42)                                                                 # cefalotórax
    for s in (-1, 1):
        for i, (a, b, c) in enumerate((((4, 32), (14, 24), (16, 34)), ((5, 36), (16, 32), (18, 44)),
                                       ((5, 38), (14, 42), (14, 52)), ((4, 40), (10, 50), (8, 58)))):
            x0 = 32 + s * a[0]
            g.l((x0, a[1]), (32 + s * b[0], b[1]), (32 + s * c[0], c[1]), w=2)
    for x, y in ((24, 18), (40, 20), (23, 26), (41, 28), (30, 13), (35, 13)):          # pelos de fio
        g.px(x + (1 if x > 32 else -1), y)
    g.olho(34, 37)
    return g.im


def tecelao_b():
    """Patas de arame longas e angulosas, corpo pequeno: parece um móbile torto."""
    g = D()
    g.l((32, 0), (32, 22))
    g.e(28, 20, 36, 30)
    g.e(28, 28, 36, 36)
    for s in (-1, 1):
        for a, b, c in (((3, 24), (22, 10), (28, 28)), ((3, 28), (24, 22), (30, 40)),
                        ((3, 31), (20, 38), (24, 54)), ((3, 34), (14, 44), (12, 60))):
            g.l((32 + s * a[0], a[1]), (32 + s * b[0], b[1]), (32 + s * c[0], c[1]))
            g.px(32 + s * b[0], b[1] - 1)                                               # "joelho" de arame
    g.olho(33, 31)
    return g.im


def tecelao_c():
    """Enrolada na rede de pesca com lixo preso; pendura de cabeça pra baixo."""
    g = D()
    g.l((30, 0), (31, 10), (32, 14))
    g.p((22, 14), (40, 12), (44, 22), (42, 34), (34, 40), (24, 36), (20, 26))           # trouxa de rede
    for (x, y) in ((24, 18), (30, 16), (36, 18), (40, 24), (26, 28), (34, 30)):
        g.px(x, y, (0, 0, 0, 0))                                                         # furos da malha
    g.p((40, 26), (48, 24), (50, 30), (44, 32))                                          # garrafa presa
    g.e(28, 36, 38, 46)
    for s in (-1, 1):
        for a, b, c in (((4, 38), (12, 34), (16, 44)), ((4, 41), (14, 44), (14, 54)), ((3, 44), (8, 52), (6, 60))):
            g.l((33 + s * a[0], a[1]), (33 + s * b[0], b[1]), (33 + s * c[0], c[1]), w=2)
    for x in (24, 28, 38):                                                               # fiapos soltos
        g.l((x, 36), (x - 1, 40))
    g.olho(35, 41)
    return g.im


BICHOS = [
    ('errante', 'Errante · lobo-guará de piche', (errante_a, errante_b, errante_c)),
    ('espreita', 'Espreita · urubu de fumaça', (espreita_a, espreita_b, espreita_c)),
    ('cuspidor', 'Cuspidor · sapo-cururu de esgoto', (cuspidor_a, cuspidor_b, cuspidor_c)),
    ('rastejante', 'Rastejante · lagarta de petróleo', (rastejante_a, rastejante_b, rastejante_c)),
    ('estopim', 'Estopim · tatu de tambor', (estopim_a, estopim_b, estopim_c)),
    ('tecelao', 'Tecelão · caranguejeira de rede', (tecelao_a, tecelao_b, tecelao_c)),
]


def main():
    Z, pad, topo = 6, 10, 26
    linhas = []
    for nome, titulo, fns in BICHOS:
        W = 3 * (S * Z + pad) + pad
        im = Image.new('RGBA', (W, S * Z + pad + topo), (12, 12, 14, 255))
        dr = ImageDraw.Draw(im)
        dr.text((pad, 6), titulo, fill=(232, 228, 218, 255))
        for i, fn in enumerate(fns):
            cel = Image.new('RGBA', (S, S), (150, 160, 172, 255))                       # fundo claro: teste de silhueta
            cel.alpha_composite(fn())
            x = pad + i * (S * Z + pad)
            im.paste(cel.resize((S * Z, S * Z), Image.NEAREST), (x, topo))
            dr.text((x + 6, topo + 6), 'ABC'[i], fill=(20, 20, 24, 255))
        im.save(os.path.join(SAIDA, f'silhuetas-{nome}.png'))
        linhas.append(im)
    tudo = Image.new('RGBA', (linhas[0].width, sum(l.height for l in linhas)), (12, 12, 14, 255))
    y = 0
    for l in linhas:
        tudo.paste(l, (0, y))
        y += l.height
    tudo.save(os.path.join(SAIDA, 'silhuetas-todas.png'))
    print('ok', tudo.size)


if __name__ == '__main__':
    main()
