/* =========================================================================
   fase2/render/pixel-arte.js — o cenário em PIXEL ART
   -------------------------------------------------------------------------
   Liga no jogo a arte feita pixel a pixel em `fase2/arte/pixel/`:
     · montanhas  4 camadas de parallax por área (fundo, em espaço de tela)
     · chão       pedaços de 32x48 (superfície) e 32x32 (miolo), por tile
     · plataformas ilhas flutuantes de 64x48; na sala subterrânea, lajes
     · árvores    5 por área, plantadas no chão largo com ar em cima
     · itens      lixo (some com a pureza) e vida (nasce com ela)

   Escala fixa: 1 px de arte = 2 px de mundo, e o tile (32 px de mundo) tem
   16 px de arte. Tudo é desenhado com `imageSmoothingEnabled = false`.

   Cada arte existe em duas versões, poluída e restaurada; a pureza da sala
   faz a transição desenhando a restaurada por cima com alfa = pureza.

   Enquanto as imagens da área não carregaram (ou se alguma falhar), as
   funções devolvem `false` e o jogo usa o desenho antigo em código: a tela
   nunca fica vazia.
   ========================================================================= */

import { clamp01, hash2 } from '../core/mat.js';
import { SOLIDO, PLATAFORMA, PERIGO, VAZIO, AGUA } from '../mundo/terreno.js';
import { pertoDePerigo } from '../mundo/perigo.js';
import { forcaFogo, focoDeLuz, chamaDe } from './catastrofe.js';

const BASE = new URL('../arte/pixel/', import.meta.url).href;
const V = '?v=4';
const ESC = 2;            // px de mundo por px de arte
const T = 16;             // px de arte por tile

/* A área "ramos" não tem arte própria: usa a do dossel. */
const PASTA = { raizes: 'raizes', varzea: 'varzea', clareira: 'clareira', dossel: 'dossel', coracao: 'coracao' };
const ARVORES = {
  raizes: ['1-alta', '2-torta', '3-bifurcada', '4-sumauma', '5-jovem'],
  varzea: ['1-alta', '2-torta', '3-bifurcada', '4-sumauma', '5-buriti'],
  clareira: ['1-alta', '2-torta', '3-bifurcada', '4-sumauma', '5-jovem'],
  dossel: ['1-alta', '2-torta', '3-bifurcada', '4-sumauma', '5-emergente'],
  coracao: ['1-alta', '2-torta', '3-bifurcada', '4-sumauma', '5-ancestral'],
};
const AREA_ESPINHO = { raizes: 'raizes', varzea: 'varzea', clareira: 'clareira', dossel: 'dossel', coracao: 'coracao' };
/* Velocidade de cada camada de montanha (a 1 é a mais perto). */
const VEL = [0.58, 0.38, 0.22, 0.10];

/* ------------------------------------------------------------ carregador -- */

const _imgs = new Map();
/** Imagem pelo caminho relativo a `arte/pixel/`; `null` enquanto não carregou. */
function img(rel) {
  let e = _imgs.get(rel);
  if (!e) {
    e = { im: new Image(), ok: false, erro: false };
    e.im.decoding = 'async';
    e.im.onload = () => { e.ok = true; };
    // Falha (rede instável) não fica gravada: some do cache e tenta de novo
    // daqui a pouco, senão a peça ficava no desenho antigo até recarregar.
    e.im.onerror = () => {
      console.warn('[fase2] pixel art não carregou:', rel);
      setTimeout(() => _imgs.delete(rel), 2000);
    };
    e.im.src = BASE + rel + V;
    _imgs.set(rel, e);
  }
  return e.ok ? e.im : null;
}
function todas(lista) {
  const out = [];
  for (const r of lista) {
    const i = img(r);
    if (!i) return null;
    out.push(i);
  }
  return out;
}
const _jsons = new Map();
function json(rel) {
  let e = _jsons.get(rel);
  if (!e) {
    e = { dados: null };
    fetch(BASE + rel + V).then((r) => r.json()).then((d) => { e.dados = d; })
      .catch(() => {
        console.warn('[fase2] pixel art: json não carregou:', rel);
        setTimeout(() => _jsons.delete(rel), 2000);
      });
    _jsons.set(rel, e);
  }
  return e.dados;
}

export const pastaDe = (area) => PASTA[area] ?? (area === 'ramos' ? 'dossel' : 'raizes');

/** Começa a baixar o que a área usa (chamado ao entrar na sala). */
export function preCarregar(area) {
  const p = pastaDe(area);
  for (const v of ['poluido', 'restaurado']) {
    for (const n of PECAS_CHAO) img(`${p}/chao/${n}-${v}.png`);
  }
  for (const v of ['poluida', 'restaurada']) {
    for (let i = 1; i <= 4; i++) img(`${p}/montanhas/camada-${i}-${v}.png`);
    for (let i = 1; i <= 5; i++) img(`${p}/plataforma-${i}-${v}.png`);
    for (let i = 1; i <= 3; i++) img(`${p}/caverna-${i}-${v}.png`);
    for (const a of ARVORES[p]) img(`${p}/arvore-${a}-${v}.png`);
  }
  img('itens/lixo.png'); img('itens/vida.png');
  json('itens/lixo.json'); json('itens/vida.json');
}

/* ------------------------------------------------------------- montanhas -- */

/**
 * As 4 camadas de montanha no lugar do horizonte e do parallax vetorial.
 * Em espaço de tela; repetem na horizontal. Abaixo da última linha de cada
 * imagem, a própria linha é esticada até o fim da tela — nunca aparece céu
 * por baixo de uma montanha.
 * @returns {boolean} se desenhou
 */
export function desenharMontanhas(render, sala, mundo) {
  const p = pastaDe(sala.area);
  const pol = todas([1, 2, 3, 4].map((i) => `${p}/montanhas/camada-${i}-poluida.png`));
  const res = todas([1, 2, 3, 4].map((i) => `${p}/montanhas/camada-${i}-restaurada.png`));
  if (!pol || !res) return false;
  const pureza = clamp01(mundo.tema.pureza ?? 0);
  const cam = render.camera;
  render.camadaTela((ctx, tema, w, h) => {
    ctx.imageSmoothingEnabled = false;
    const S = ESC * cam.zoom;
    const largura = 256 * S, altura = 128 * S;
    // Quanto a câmera está acima do fundo da sala (0 = colada no chão).
    const alturaVista = cam.altura / cam.zoom;
    const subida = Math.max(0, (sala.alturaPx ?? sala.terreno.alturaPx) - alturaVista - cam.viewY);
    for (let k = 3; k >= 0; k--) {
      const v = VEL[k];
      // A base de cada camada: a mais perto fica mais embaixo na tela.
      const base = Math.round(h * (0.98 - k * 0.07) + subida * cam.zoom * v * 0.6);
      const topo = base - altura;
      let x0 = -((cam.viewX * cam.zoom * v) % largura);
      if (x0 > 0) x0 -= largura;
      x0 = Math.round(x0);
      for (const [im, a] of [[pol[k], 1], [res[k], pureza]]) {
        if (a < 0.01) continue;
        ctx.globalAlpha = a;
        for (let x = x0; x < w; x += largura) {
          ctx.drawImage(im, x, topo, largura, altura);
          if (base < h) ctx.drawImage(im, 0, 127, 256, 1, x, base - 1, largura, h - base + 2);
        }
      }
    }
    ctx.globalAlpha = 1;
  });
  return true;
}

/* -------------------------------------------------------- primeiro plano -- */

/**
 * A moldura da frente em pixel: galho pendendo de um canto do alto, moita
 * na borda de baixo e, onde a área queima, toco em brasa. Como a antiga, some
 * perto do Guardião (nunca o cobre) e troca de seca pra viva com a pureza.
 * @returns {boolean} se desenhou
 */
export function desenharMolduraPixel(render, mundo) {
  const sala = mundo.sala;
  const gal = folha('objetos/moldura-galho'), moi = folha('objetos/moldura-moita');
  const toco = folha('objetos/toco'), fogo = folha('objetos/fogo');
  if (!sala || !gal || !moi || !toco || !fogo) return false;
  const P = 1.34;
  const tempo = mundo.laco?.tempo ?? 0;
  const pureza = clamp01(mundo.tema.pureza ?? 0);
  const u = clamp01((pureza - 0.35) / 0.4);
  const viva = u * u * (3 - 2 * u);
  const sem = sala.def.semente ?? 7;
  const fogoForca = forcaFogo(sala.area, pureza);
  const fogos = [];
  render.camada(P, (ctx, tema, camera) => {
    ctx.imageSmoothingEnabled = false;
    const vw = camera.largura / camera.zoom, vh = camera.altura / camera.zoom;
    const esq = camera.viewX * P, yTopo = camera.viewY * P, yBase = yTopo + vh;
    const j = mundo.jogador;
    const refX = (j ? j.centroX : camera.viewX + vw / 2) * P;
    const alfaPorDist = (x) => clamp01((Math.abs(x - refX) - vw * 0.2) / (vw * 0.16));
    const E = Math.max(2, Math.round(vh * 0.34 / 112 * 2) / 2);   // escala do galho

    // Galhos: um por lado (um terço dos lados fica sem), entrando pela borda.
    for (const lado of [1, -1]) {
      if (hash2(sem, lado + 3, 907) > 0.67) continue;
      const x = lado > 0 ? esq : esq + vw;
      const al = alfaPorDist(x + lado * 96 * E * 0.3);
      const v = hash2(sem, lado, 911) < 0.5 ? 0 : 1;
      for (const [anim, a] of [['seco', 1 - viva], ['vivo', viva]]) {
        if (a * al < 0.02) continue;
        const an = gal.j.animacoes[anim];
        ctx.save();
        ctx.globalAlpha = a * al;
        ctx.translate(Math.round(x), Math.round(yTopo - 6));
        ctx.scale(lado, 1);
        ctx.drawImage(gal.im, v * 96, an.linha * 112, 96, 112, 0, 0, 96 * E, 112 * E);
        ctx.restore();
      }
    }

    // Moitas presas à base da tela, ancoradas no mundo (rolam com o parallax).
    const EM = 3, passo = 430;
    for (let x = Math.floor((esq - passo) / passo) * passo; x <= esq + vw + passo; x += passo) {
      const h = hash2(x, 811, 5);
      if (h > 0.7) continue;
      const px = x + (hash2(x, 813, 5) - 0.5) * passo * 0.4;
      const al = alfaPorDist(px);
      const v = h < 0.35 ? 0 : 1;
      for (const [anim, a] of [['seca', 1 - viva], ['viva', viva]]) {
        if (a * al < 0.02) continue;
        const an = moi.j.animacoes[anim];
        ctx.globalAlpha = a * al;
        ctx.drawImage(moi.im, v * 128, an.linha * 48, 128, 48,
          Math.round(px - 64 * EM), Math.round(yBase - 44 * EM), 128 * EM, 48 * EM);
      }
    }

    // Tocos em brasa, onde a área ainda queima.
    if (fogoForca > 0.05) {
      const linha = fogo.j.animacoes[linhaFogo(sala.area)].linha;
      for (let x = Math.floor((esq - 1150) / 1150) * 1150; x <= esq + vw + 1150; x += 1150) {
        const h = hash2(x, 877, 3);
        if (h > 0.6) continue;
        const px = Math.round(x + (hash2(x, 881, 3) - 0.5) * 575);
        const al = alfaPorDist(px);
        if (al < 0.04) continue;
        const ET = 3, EF = 2;
        ctx.globalAlpha = al;
        ctx.drawImage(toco.im, 0, 0, 40, 48, px - 20 * ET, yBase - 47 * ET, 40 * ET, 48 * ET);
        const q = Math.floor(tempo * 10 + h * 6) % 6;
        ctx.globalAlpha = al * fogoForca;
        // Chama menor que o toco, acesa DENTRO do topo quebrado.
        for (const dx of [-4, 3]) {
          ctx.drawImage(fogo.im, ((q + (dx > 0 ? 3 : 0)) % 6) * 16, linha * 24, 16, 24,
            px + dx * ET - 8 * EF, yBase - 34 * ET - 24 * EF, 16 * EF, 24 * EF);
        }
        fogos.push([px, yBase - 40 * ET, al * fogoForca]);
      }
    }
    ctx.globalAlpha = 1;
  });
  if (fogos.length) {
    const ch = chamaDe(sala.area);
    render.emissivo(P, (ctx) => {
      for (const [x, y, a] of fogos) focoDeLuz(ctx, x, y, 160, ch.meio, 0.35 * a);
    });
  }
  return true;
}

/* ---------------------------------------------------------------- terreno -- */

const PECAS_CHAO = ['borda-esq', 'borda-dir', 'meio-1', 'meio-2', 'meio-3',
  'preenchimento-1', 'preenchimento-2', 'preenchimento-3', 'preenchimento-esq', 'preenchimento-dir'];

/**
 * O terreno de UMA sala, pré-desenhado em resolução de arte: duas telas
 * (poluída e restaurada) montadas tile a tile uma vez, e depois só
 * escaladas a cada quadro.
 */
export class TerrenoPixel {
  constructor(terreno, area, subterranea = false, semente = 7) {
    this.terreno = terreno;
    this.pasta = pastaDe(area);
    this.subterranea = subterranea;
    this.semente = semente;
    this.telas = null;       // [poluída, restaurada]
    this.arvores = null;
    this.itens = null;
    preCarregar(area);
  }

  _solido(cx, cy) {
    const t = this.terreno;
    // Fora da grade conta como sólido (a parede continua além da borda).
    if (cx < 0 || cy < 0 || cx >= t.largura || cy >= t.altura) return true;
    return t.em(cx, cy) === SOLIDO;
  }
  _dentro(cx, cy) {
    const t = this.terreno;
    return cx >= 0 && cy >= 0 && cx < t.largura && cy < t.altura && t.em(cx, cy) === SOLIDO;
  }

  _pecas(variante) {
    const p = this.pasta;
    const lista = todas(PECAS_CHAO.map((n) => `${p}/chao/${n}-${variante}.png`));
    if (!lista) return null;
    return Object.fromEntries(PECAS_CHAO.map((n, i) => [n, lista[i]]));
  }

  _plataformas(variante) {
    const p = this.pasta;
    const nome = this.subterranea ? 'caverna' : 'plataforma';
    const n = this.subterranea ? 3 : 5;
    return todas(Array.from({ length: n }, (_, i) => `${p}/${nome}-${i + 1}-${variante}.png`));
  }

  /** Monta as duas telas. Devolve false se ainda falta imagem. */
  _montar() {
    const pol = this._pecas('poluido'), res = this._pecas('restaurado');
    const pp = this._plataformas('poluida'), pr = this._plataformas('restaurada');
    const esp = folha('objetos/espinhos');
    if (!pol || !res || !pp || !pr || !esp) return false;
    this.telas = [this._tela(pol, pp, esp), this._tela(res, pr, esp)];
    this.espinhosNaTela = true;
    return true;
  }

  _tela(pc, plats, esp) {
    const t = this.terreno;
    const c = document.createElement('canvas');
    // Uma faixa de T px a mais em cima: o capim da primeira linha sai do tile.
    c.width = t.largura * T;
    c.height = (t.altura + 1) * T;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const Y = (cy) => (cy + 1) * T;   // y de arte do topo do tile cy
    const h = (cx, cy, s) => hash2(cx, cy, this.semente + s);

    // 1 · miolo: todo tile sólido recebe um pedaço de preenchimento.
    for (let cy = 0; cy < t.altura; cy++) {
      for (let cx = 0; cx < t.largura; cx++) {
        if (!this._dentro(cx, cy)) continue;
        // O pedaço de 32x32 cobre 2x2 tiles: a posição na grade escolhe o quarto.
        const bloco = Math.floor(hash2(cx >> 1, cy >> 1, this.semente + 3) * 3) + 1;
        let im = pc[`preenchimento-${bloco}`];
        let sx = (cx & 1) * T;
        const sy = (cy & 1) * T;
        if (!this._solido(cx - 1, cy)) { im = pc['preenchimento-esq']; sx = 0; }
        else if (!this._solido(cx + 1, cy)) { im = pc['preenchimento-dir']; sx = T; }
        g.drawImage(im, sx, sy, T, T, cx * T, Y(cy), T, T);
        // Face de baixo (teto): uma linha escura fecha o bloco.
        if (!this._solido(cx, cy + 1)) {
          g.fillStyle = 'rgba(8,6,10,0.85)';
          g.fillRect(cx * T, Y(cy) + T - 1, T, 1);
          g.fillStyle = 'rgba(8,6,10,0.35)';
          g.fillRect(cx * T, Y(cy) + T - 2, T, 1);
        }
      }
    }

    // 2 · superfície: o pedaço de 32x48 tem a borda de capim na linha 16.
    for (let cy = 0; cy < t.altura; cy++) {
      for (let cx = 0; cx < t.largura; cx++) {
        if (!this._dentro(cx, cy) || this._solido(cx, cy - 1)) continue;
        let im, sx;
        if (!this._solido(cx - 1, cy)) { im = pc['borda-esq']; sx = 0; }
        else if (!this._solido(cx + 1, cy)) { im = pc['borda-dir']; sx = T; }
        else {
          // Pedaço escolhido por PAR de tiles, pra emendar as duas metades.
          const par = cx >> 1;
          im = pc[`meio-${Math.floor(hash2(par, cy, this.semente + 5) * 3) + 1}`];
          sx = (cx & 1) * T;
        }
        // Linhas 0-31: capim acima + o tile da superfície.
        g.drawImage(im, sx, 0, T, 32, cx * T, Y(cy) - T, T, 32);
        // Linhas 32-47: o tile de baixo, só se ele for sólido.
        if (this._dentro(cx, cy + 1)) g.drawImage(im, sx, 32, T, 16, cx * T, Y(cy) + T, T, 16);
      }
    }

    // 3 · plataformas (ilhas) / lajes de caverna.
    for (const f of this._faixasPlataforma()) {
      const n = f.cx1 - f.cx0 + 1;
      const im = plats[Math.floor(hash2(f.cx0, f.cy, this.semente + 9) * plats.length)];
      const x = f.cx0 * T, y = Y(f.cy) - 14, larg = n * T;
      if (n === 4) { g.drawImage(im, x, y); continue; }
      // Outras larguras: ponta esquerda + miolo repetido + ponta direita.
      const ponta = Math.min(24, larg / 2);
      g.drawImage(im, 0, 0, ponta, 48, x, y, ponta, 48);
      g.drawImage(im, 64 - ponta, 0, ponta, 48, x + larg - ponta, y, ponta, 48);
      for (let mx = x + ponta; mx < x + larg - ponta; mx += 16) {
        const w = Math.min(16, x + larg - ponta - mx);
        g.drawImage(im, 24, 0, w, 48, mx, y, w, 48);
      }
    }
    // 4 · espinhos (tiles de PERIGO): crescem da superfície em que encostam.
    if (esp) {
      const linha = esp.j.animacoes[AREA_ESPINHO[this.pasta] ?? 'raizes'].linha;
      for (let cy = 0; cy < t.altura; cy++) {
        for (let cx = 0; cx < t.largura; cx++) {
          if (t.em(cx, cy) !== PERIGO) continue;
          const abaixo = this._solido(cx, cy + 1) || t.em(cx, cy + 1) === PERIGO;
          const praBaixo = !abaixo && this._solido(cx, cy - 1);
          const v = Math.floor(hash2(cx, cy, this.semente + 41) * 3);
          g.save();
          g.translate(cx * T, Y(cy) + (praBaixo ? 0 : T));
          if (praBaixo) g.scale(1, -1);
          g.drawImage(esp.im, v * T, linha * T, T, T, 0, -T, T, T);
          g.restore();
        }
      }
    }
    return c;
  }

  _faixasPlataforma() {
    const t = this.terreno, out = [];
    for (let cy = 0; cy < t.altura; cy++) {
      let ini = -1;
      for (let cx = 0; cx <= t.largura; cx++) {
        const eh = cx < t.largura && t.em(cx, cy) === PLATAFORMA;
        if (eh && ini < 0) ini = cx;
        if (!eh && ini >= 0) { out.push({ cx0: ini, cx1: cx - 1, cy }); ini = -1; }
      }
    }
    return out;
  }

  /** Chão + plataformas. @returns {boolean} se desenhou */
  desenhar(ctx, tema) {
    if (!this.telas && !this._montar()) return false;
    const pureza = clamp01(tema.pureza ?? 0);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const [p, r] = this.telas;
    const w = p.width * ESC, h = p.height * ESC;
    if (pureza < 0.99) ctx.drawImage(p, 0, -T * ESC, w, h);
    if (pureza > 0.01) {
      ctx.globalAlpha = pureza;
      ctx.drawImage(r, 0, -T * ESC, w, h);
    }
    ctx.restore();
    return true;
  }

  /* ------------------------------------------------------------ árvores -- */

  _planejarArvores() {
    const t = this.terreno, out = [];
    if (this.subterranea) return out;
    let ultimo = -99;
    for (let cy = 6; cy < t.altura; cy++) {
      for (let cx = 1; cx < t.largura - 1; cx++) {
        // Chão com 3 tiles de largura e 5 de ar em cima, longe de perigo.
        let ok = true;
        for (let dx = -1; dx <= 1 && ok; dx++) {
          if (!this._dentro(cx + dx, cy)) ok = false;
          for (let dy = 1; dy <= 5 && ok; dy++) if (t.em(cx + dx, cy - dy) !== VAZIO) ok = false;
        }
        if (!ok || pertoDePerigo(t, (cx + 0.5) * t.tile, cy * t.tile)) continue;
        if (hash2(cx, cy, this.semente + 21) > 0.16) continue;
        if (Math.abs(cx - ultimo) < 7 && out.length && out[out.length - 1].cy === cy) continue;
        ultimo = cx;
        out.push({ cx, cy, tipo: Math.floor(hash2(cx, cy, this.semente + 23) * 5),
          esp: hash2(cx, cy, this.semente + 25) < 0.5 ? -1 : 1 });
      }
    }
    return out;
  }

  /** Árvores, ATRÁS do terreno. */
  desenharArvores(ctx, tema, camera) {
    const nomes = ARVORES[this.pasta];
    const pol = todas(nomes.map((n) => `${this.pasta}/arvore-${n}-poluida.png`));
    const res = todas(nomes.map((n) => `${this.pasta}/arvore-${n}-restaurada.png`));
    if (!pol || !res) return false;
    this.arvores ??= this._planejarArvores();
    const pureza = clamp01(tema.pureza ?? 0);
    const v = camera.areaVisivel?.(200);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const a of this.arvores) {
      const x = (a.cx + 0.5) * this.terreno.tile, y = a.cy * this.terreno.tile + 4;
      if (v && (x < v.x - 80 || x > v.x + v.largura + 80)) continue;
      ctx.save();
      ctx.translate(Math.round(x), y);
      ctx.scale(a.esp, 1);
      for (const [lista, al] of [[pol, 1], [res, pureza]]) {
        if (al < 0.01) continue;
        ctx.globalAlpha = al;
        ctx.drawImage(lista[a.tipo], -64, -192, 128, 192);
      }
      ctx.restore();
    }
    ctx.restore();
    return true;
  }

  /* --------------------------------------------------------------- água -- */

  /**
   * Água em pixel: corpo em faixas de cor por profundidade (sem degradê
   * liso), lâmina animada na superfície e o que boia nela — lixo na sala
   * suja, vitória-régia na restaurada. Vai DEPOIS das entidades (submerge).
   */
  desenharAgua(ctx, tema, camera, tempo = 0) {
    const lam = folha('objetos/agua');
    const aL = img('itens/lixo.png'), aV = img('itens/vida.png');
    const jL = json('itens/lixo.json'), jV = json('itens/vida.json');
    if (!lam || !aL || !aV || !jL || !jV) return false;
    const t = this.terreno, tl = t.tile;
    const pureza = clamp01(tema.pureza ?? 0);
    const v = camera.areaVisivel?.(64) ?? { x: 0, y: 0, largura: t.larguraPx, altura: t.alturaPx };
    const cx0 = Math.max(0, Math.floor(v.x / tl)), cx1 = Math.min(t.largura - 1, Math.ceil((v.x + v.largura) / tl));
    const cy0 = Math.max(0, Math.floor(v.y / tl)), cy1 = Math.min(t.altura - 1, Math.ceil((v.y + v.altura) / tl));
    const mistura = (a, b) => a.map((c, i) => Math.round(c + (b[i] - c) * pureza));
    // Suja: verde-lodo escuro e quase opaca; limpa: azul-esverdeada e clara.
    const tons = [mistura([42, 50, 30], [52, 124, 130]), mistura([30, 37, 22], [38, 96, 110]),
      mistura([20, 25, 15], [28, 72, 92])];
    const alfas = [0.78 - 0.16 * pureza, 0.84 - 0.16 * pureza, 0.9 - 0.16 * pureza];
    /* Objeto posto dentro d'água (semente, fragmento...) ocupa o tile como
       VAZIO no mapa: sem isto ficava um buraco quadrado na água. Vazio com
       água em cima, ou dos dois lados, conta como água. */
    const ehAgua = (x, y) => {
      const k = t.em(x, y);
      if (k === AGUA) return true;
      return k === VAZIO && (t.em(x, y - 1) === AGUA
        || (t.em(x - 1, y) === AGUA && t.em(x + 1, y) === AGUA));
    };
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        if (!ehAgua(cx, cy)) continue;
        // Profundidade contada da SUPERFÍCIE da coluna. Coluna sem ar em cima
        // (debaixo de rocha ou de plataforma: canal alagado) é toda funda.
        let topo = cy;
        while (topo > 0 && ehAgua(cx, topo - 1)) topo--;
        const prof = t.em(cx, topo - 1) === VAZIO ? Math.min(2, cy - topo) : 2;
        const [r, gg, b] = tons[prof];
        ctx.fillStyle = `rgba(${r},${gg},${b},${alfas[prof]})`;
        ctx.fillRect(cx * tl, cy * tl, tl, tl);
        // Um risco de correnteza por tile, andando devagar (textura em pixel).
        const h = hash2(cx, cy, this.semente + 71);
        const dx = Math.floor(((tempo * (6 + h * 8) + h * 32) % tl) / ESC) * ESC;
        ctx.fillStyle = `rgba(${r + 22},${gg + 24},${b + 18},${alfas[prof] * 0.8})`;
        ctx.fillRect(cx * tl + dx, cy * tl + 6 + Math.floor(h * 10) * 2, Math.min(8, tl - dx), 2);
      }
    }
    // lâmina + o que boia
    const boiaLixo = ['garrafa-pet', 'sacola', 'isopor', 'galao'].map((n) => jL.itens[n]).filter(Boolean);
    const regia = jV.itens['vitoria-regia'];
    const f = Math.floor(tempo * 5);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        if (!ehAgua(cx, cy) || ehAgua(cx, cy - 1) || t.em(cx, cy - 1) !== VAZIO) continue;
        const x = cx * tl, y = cy * tl;
        for (const [anim, a] of [['suja', 1 - pureza], ['limpa', pureza]]) {
          if (a < 0.02) continue;
          const an = lam.j.animacoes[anim];
          ctx.globalAlpha = a;
          ctx.drawImage(lam.im, (f % an.quadros) * 32 + (cx & 1) * 16, an.linha * 6, 16, 6, x, y - 2 * ESC, tl, 12);
        }
        const h = hash2(cx, cy, this.semente + 61);
        if (h < 0.14) {
          const lixo = h < 0.08;
          const d = lixo ? boiaLixo[Math.floor(h * 1000) % boiaLixo.length] : regia;
          const al = lixo ? clamp01(1 - pureza / 0.5) : clamp01((pureza - 0.4) / 0.4);
          if (d && al > 0.02) {
            const j = lixo ? jL : jV;
            const [cw, ch] = j.celula, [px, py] = j.pivo;
            const bob = Math.round(Math.sin(tempo * 1.3 + h * 50));
            ctx.globalAlpha = al;
            ctx.drawImage(lixo ? aL : aV, 0, d.linha * ch, cw, ch,
              x + tl / 2 - px * ESC, y + 6 + bob * 2 - py * ESC, cw * ESC, ch * ESC);
          }
        }
      }
    }
    ctx.restore();
    return true;
  }

  /* ------------------------------------------------------------ subsolo -- */

  /**
   * Fundo da sala embaixo da terra: a própria terra da área (os pedaços de
   * preenchimento do chão), escurecida e com parallax, e raízes penduradas
   * do teto — que ganham fungo aceso com a pureza.
   */
  desenharSubsolo(render, sala, mundo) {
    const p = this.pasta;
    const pc = todas([1, 2, 3].map((i) => `${p}/chao/preenchimento-${i}-poluido.png`));
    const rz = folha('objetos/raizes-subsolo');
    if (!pc || !rz) return false;
    const pureza = clamp01(mundo.tema.pureza ?? 0);
    const P = 0.6;
    render.camada(P, (ctx, tema, camera) => {
      ctx.imageSmoothingEnabled = false;
      const vw = camera.largura / camera.zoom, vh = camera.altura / camera.zoom;
      const x0 = camera.viewX * P, y0 = camera.viewY * P;
      const L = 32 * ESC;
      for (let y = Math.floor(y0 / L) * L; y < y0 + vh; y += L) {
        for (let x = Math.floor(x0 / L) * L; x < x0 + vw; x += L) {
          const i = Math.floor(hash2(x / L, y / L, 913) * 3);
          ctx.drawImage(pc[i], x, y, L, L);
        }
      }
      ctx.fillStyle = 'rgba(6,5,8,0.66)';
      ctx.fillRect(x0 - 2, y0 - 2, vw + 4, vh + 4);
      const RL = 128 * ESC;
      for (let x = Math.floor(x0 / RL) * RL; x < x0 + vw; x += RL) {
        for (const [anim, a] of [['seca', 1 - pureza], ['viva', pureza]]) {
          if (a < 0.02) continue;
          const an = rz.j.animacoes[anim];
          ctx.globalAlpha = a * 0.9;
          ctx.drawImage(rz.im, 0, an.linha * 56, 128, 56, x, 0, RL, 56 * ESC);
        }
      }
      ctx.globalAlpha = 1;
    });
    return true;
  }

  /* -------------------------------------------------------------- itens -- */

  _planejarItens(nLixo, nVida) {
    const t = this.terreno, out = [];
    for (let cy = 1; cy < t.altura; cy++) {
      for (let cx = 0; cx < t.largura; cx++) {
        if (!this._dentro(cx, cy) || t.em(cx, cy - 1) !== VAZIO) continue;
        const h = hash2(cx, cy, this.semente + 31);
        if (h > 0.3) continue;
        const x = (cx + 0.3 + hash2(cx, cy, this.semente + 33) * 0.4) * t.tile;
        const y = cy * t.tile;
        if (pertoDePerigo(t, x, y)) continue;
        const lixo = h < 0.15;
        out.push({ x, y, lixo, h,
          tipo: Math.floor(hash2(cx, cy, this.semente + 35) * (lixo ? nLixo : nVida)),
          esp: hash2(cx, cy, this.semente + 37) < 0.5 ? -1 : 1 });
      }
    }
    return out;
  }

  /** Lixo e vida no chão, por cima do terreno. */
  desenharItens(ctx, tema, camera, tempo = 0) {
    const aL = img('itens/lixo.png'), aV = img('itens/vida.png');
    const jL = json('itens/lixo.json'), jV = json('itens/vida.json');
    if (!aL || !aV || !jL || !jV) return false;
    const lL = Object.values(jL.itens), lV = Object.values(jV.itens);
    this.itens ??= this._planejarItens(lL.length, lV.length);
    const pureza = clamp01(tema.pureza ?? 0);
    const v = camera.areaVisivel?.(80);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const it of this.itens) {
      if (v && (it.x < v.x - 40 || it.x > v.x + v.largura + 40)) continue;
      // O lixo some aos poucos (o de h baixo por último); a vida nasce.
      const a = it.lixo ? clamp01(1 - (pureza - it.h * 2) / 0.35) : clamp01((pureza - 0.25 - it.h) / 0.3);
      if (a < 0.02) continue;
      const j = it.lixo ? jL : jV;
      const d = (it.lixo ? lL : lV)[it.tipo];
      const [cw, ch] = j.celula, [px, py] = j.pivo;
      const q = d.quadros > 1 ? Math.floor(tempo * (d.fps || 1) + it.h * 7) % d.quadros : 0;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(Math.round(it.x), it.y + 2);
      ctx.scale(it.esp, 1);
      ctx.drawImage(it.lixo ? aL : aV, q * cw, d.linha * ch, cw, ch, -px * ESC, -py * ESC, cw * ESC, ch * ESC);
      ctx.restore();
    }
    ctx.restore();
    return true;
  }
}

/* ---------------------------------------------------------------- bichos -- */

/**
 * Folha de sprites `arte/pixel/<rel>.png` + `.json`: `{ im, j }` ou null
 * enquanto não carregou.
 */
export function folha(rel) {
  const im = img(`${rel}.png`);
  const j = json(`${rel}.json`);
  return im && j ? { im, j } : null;
}

/**
 * Desenha um quadro de uma folha com o pivô em (x, y).
 * `quadro` fixa o quadro; senão ele sai de `tempo` × fps da animação.
 * @returns {boolean} false se a folha ainda não carregou (o chamador usa o
 *   desenho antigo)
 */
export function desenharSprite(ctx, rel, anim, x, y, tempo = 0,
  { esp = 1, alfa = 1, fase = 0, escala = 1, quadro = null, rot = 0, sx = 1, sy = 1 } = {}) {
  const b = folha(rel);
  if (!b) return false;
  if (alfa <= 0.005) return true;
  const a = b.j.animacoes[anim] ?? Object.values(b.j.animacoes)[0];
  const [cw, ch] = b.j.celula, [px, py] = b.j.pivo;
  let q = quadro ?? (a.quadros > 1 ? Math.floor(tempo * (a.fps || 1) + fase) : 0);
  q = a.repete === false && quadro == null ? Math.min(a.quadros - 1, q) : ((q % a.quadros) + a.quadros) % a.quadros;
  const e = ESC * escala;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha *= alfa;
  ctx.translate(Math.round(x), Math.round(y));
  if (rot) ctx.rotate(rot);
  ctx.scale(esp * sx, sy);
  ctx.drawImage(b.im, q * cw, a.linha * ch, cw, ch, -px * e, -py * e, cw * e, ch * e);
  ctx.restore();
  return true;
}

/** Atalho dos bichos (`arte/pixel/bichos/<nome>`). */
export function desenharBicho(ctx, nome, anim, x, y, tempo, op = {}) {
  return desenharSprite(ctx, `bichos/${nome}`, anim, x, y, tempo, op);
}

/** Objetos e perigos (`arte/pixel/objetos/<nome>`). */
export function desenharObjeto(ctx, nome, anim, x, y, tempo, op = {}) {
  return desenharSprite(ctx, `objetos/${nome}`, anim, x, y, tempo, op);
}

/** Linha do fogo da área: o Coração queima em química. */
export const linhaFogo = (area) => (area === 'coracao' ? 'quimica' : 'laranja');

/* -------------------------------------------------------------- guardião -- */

/**
 * O Guardião em pixel art (atlas `guardiao/guardiao.png`, célula 40, pivô
 * 20,37). Mesma interface do `SpriteGuardiao` antigo: `pronto`, `quadro(j)`
 * e `desenhar(ctx, nome, x, y, opções)`.
 */
export class GuardiaoPixel {
  constructor() {
    this._t = 0;
    this._anim = 'parado';
    this._desde = 0;
  }
  get pronto() { return !!(img('guardiao/guardiao.png') && json('guardiao/guardiao.json')); }

  /** O relógio da animação (chamado com o dt do quadro). */
  avancar(dt) { this._t += dt; }

  /** Troca de animação zera o relógio dela; devolve o quadro da vez. */
  quadroDe(anim) {
    const j = json('guardiao/guardiao.json');
    const a = j.animacoes[anim] ?? j.animacoes.parado;
    if (anim !== this._anim) { this._anim = anim; this._desde = this._t; }
    const passado = (this._t - this._desde) * (a.fps || 1);
    const q = a.repete ? Math.floor(passado) % a.quadros : Math.min(a.quadros - 1, Math.floor(passado));
    return { linha: a.linha, q };
  }

  desenhar(ctx, anim, x, y, { dir = 1, sx = 1, sy = 1, rot = 0, alfa = 1, quadro = null } = {}) {
    const im = img('guardiao/guardiao.png');
    const j = json('guardiao/guardiao.json');
    if (!im || !j) return false;
    const { linha, q } = quadro ?? this.quadroDe(anim);
    const c = j.celula, [px, py] = j.pivo;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha *= clamp01(alfa);
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(rot);
    ctx.scale(dir * sx * ESC, sy * ESC);
    ctx.drawImage(im, q * c, linha * c, c, c, -px, -py, c, c);
    ctx.restore();
    return true;
  }
}
