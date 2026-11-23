/* =========================================================================
   fase2/main.js — montagem e laço de desenho
   -------------------------------------------------------------------------
   Este arquivo só LIGA as peças. Nenhuma regra de jogo mora aqui: se você
   estiver prestes a escrever um `if` sobre vida, dano ou progressão neste
   arquivo, ele pertence a mundo/mundo.js ou a uma entidade.
   ========================================================================= */

import { clamp01 } from './core/mat.js';
import { Tela, Laco, Camera, Transicao } from './core/laco.js';
import { Entrada } from './core/entrada.js';
import { Renderizador, luzRadial, feixeLuz } from './render/renderizador.js';
import { Mundo } from './mundo/mundo.js';
import { ArteTerreno } from './render/terreno-arte.js';
import { validarRegistro } from './mundo/salas.js';
import {
  desenharParallax, desenharPrimeiroPlano, anguloLuzArea, desenharHorizonte,
} from './render/parallax.js';
import { desenharParticulas, desenharNevoa } from './render/particulas.js';
import { desenharSubsolo } from './render/subsolo.js';
// Cenário em pixel art: se as imagens não carregarem, vale o desenho em código.
import { desenharMontanhas, TerrenoPixel, desenharMolduraPixel } from './render/pixel-arte.js';
import * as parallaxModulo from './render/parallax.js';
import { nomeArea } from './render/paleta.js';
import { criarEntidade } from './entidades/catalogo.js';
import { desenharSufoco } from './entidades/perigos.js';
import { Hud } from './ui/hud.js';
import { TelaMapa } from './ui/mapa.js';
import { Audio } from './audio/audio.js';
import { Save } from './sistemas/save.js';
import { Efeitos } from './render/efeitos.js';
import { Paineis } from './ui/paineis.js';
import { Tutor } from './ui/tutor.js';

// Registram-se sozinhas ao serem importadas (ver `registrarSala`).
// A ORDEM é a ordem narrativa, e importa: `validarRegistro` reclama de
// ligação para sala ainda não registrada, então uma área não pode citar outra
// que venha depois — hoje todas as ligações apontam para frente, então a
// ordem narrativa e a ordem de carga coincidem.
import './mundo/salas-raizes.js';
import './mundo/salas-varzea.js';
import './mundo/salas-clareira.js';
import './mundo/salas-dossel.js';
import './mundo/salas-coracao.js';
import './mundo/salas-ramos.js';   // ramos, atalhos e trancas por habilidade

/* ---------------------------------------------------------------- montagem -- */

const canvas = document.getElementById('tela-fase2');
const tela = new Tela(canvas);
const camera = new Camera(tela.largura, tela.altura);
const entrada = new Entrada(window);
const render = new Renderizador(tela);
const transicao = new Transicao();
const audio = new Audio();

const laco = new Laco(passo, quadro);
const mundo = new Mundo(camera, laco, render);
const hud = new Hud(document.getElementById('hud-fase2'), mundo);
const mapa = new TelaMapa(mundo);
const efeitos = new Efeitos();
const tutor = new Tutor(mundo, hud);
let paineis = null;   // criado depois do `save`, de quem depende

mundo.fabricaEntidade = criarEntidade;
mundo._transicao = (cb) => transicao.cortar(cb, 0.3);
mundo.aoEvento = (ev) => { efeitoDeEvento(ev); audio.aoEvento(ev, mundo); tutor.aoEvento(ev); };
mundo.aoTrocarSala = (sala) => {
  efeitos.limpar();   // efeito de outra sala aparecendo na nova é o bug mais
                      // óbvio possível, e o mais fácil de esquecer
  hud.anunciarSala(sala, mundo);
  audio.trocarAmbiente(sala, mundo);
};

tela.aoRedimensionar = (w, h) => camera.redimensionar(w, h);
entrada.ligar();
entrada.ligarToque(document.getElementById('toque-fase2'));

// `validarRegistro` devolve { problemas, avisos }: PROBLEMA quebra o jogo
// (porta sem saída, sala inexistente, linha curta); AVISO é cheiro de autoria.
// Canais diferentes de propósito — misturar os dois ensina a ignorar a saída
// inteira, que é pior do que não ter verificador.
const { problemas, avisos } = validarRegistro();
if (problemas.length) console.error('[fase2] Problemas no mapa:\n' + problemas.join('\n'));
if (avisos.length) console.warn('[fase2] Avisos de mapa:\n' + avisos.join('\n'));

mundo.entrarNaSala('raizes-01');
laco.iniciar();

/* ----------------------------------------------------------------- save -- */
// A restauração é assíncrona (o Firebase confirma a sessão pela rede), então o
// jogo já começa jogável na sala inicial e o save TROCA a sala se houver
// progresso. É o mesmo padrão da Fase 1 — nunca deixar a tela esperando a rede.
const save = new Save(mundo);
/* A Fase 2 continua um save que terminou a Fase 1 — o menu e as telas de fim
   da Fase 1 são as portas. Sem save ativo (abriu `fase2.html` direto) ou com
   a Fase 1 dele em aberto, volta pro menu. `?debug` pula a trava, pra testar. */
const DEPURANDO = new URLSearchParams(location.search).has('debug');
if (!DEPURANDO && !(save.info?.uid && save.info?.slot)) location.replace('index.html');
paineis = new Paineis(mundo, laco, {
  aoSalvar: (motivo) => save.salvar(motivo),
  resultadoSave: () => save.ultimoResultado,
});
paineis.ligarSom(audio);
save.iniciar()
  .catch(() => false)
  .then((restaurou) => {
    if (save.bloqueado && !DEPURANDO) { location.replace('index.html'); return; }
    // Sempre: mesmo com uma carga que falhou, o jogo continua salvando.
    save.ligarGatilhos();
    tutor.aplicarSave(mundo.dicasVistas);
    /* O mundo guarda a lista no save; o tutor é quem sabe o conteúdo dela.
       Este gancho mantém as duas em dia sem o mundo precisar conhecer o tutor.

       O `set` NÃO é opcional: `Mundo.aplicarSave` faz `this.dicasVistas = ...`,
       e uma propriedade só com `get` lança TypeError em módulo ES (que é
       sempre strict). Como o gancho só é instalado DEPOIS que `save.iniciar()`
       resolve, a primeira carga passava e qualquer carga posterior — outro
       slot, ou o mesmo save recarregado — estourava. */
    Object.defineProperty(mundo, 'dicasVistas', {
      get: () => tutor.paraSave(),
      set: (v) => tutor.aplicarSave(v),
      configurable: true,
    });
    if (restaurou) hud.anunciar('Continuando', save.estado, 2.8, 'sussurro');
  })
  .catch(() => { /* `iniciar` já degrada sozinho; nada a fazer aqui */ });

/* -------------------------------------------------------------- abertura -- */
// O laço já roda por trás da tela de abertura (a cena aparece viva assim que
// o overlay some, sem um frame preto). Só a ENTRADA fica bloqueada até lá.
const abertura = document.getElementById('abertura-fase2');
laco.pausado = true;

document.getElementById('btn-comecar-fase2')?.addEventListener('click', () => {
  abertura.classList.add('escondida');
  laco.pausado = false;
  audio.liberar?.();
  entrada.limparTudo();   // o clique/tecla que abriu não deve virar uma ação
  canvas.focus?.();
});

/* Cursor some enquanto se joga no teclado e volta ao mexer o mouse. */
let timerCursor = null;
window.addEventListener('pointermove', () => {
  document.body.classList.remove('cursor-oculto');
  clearTimeout(timerCursor);
  timerCursor = setTimeout(() => document.body.classList.add('cursor-oculto'), 1800);
});

/* Respeita a preferência do sistema: sem shake, sem aberração, sem flash forte. */
const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (movimentoReduzido) {
  camera.sacudir = () => {};
  render.sacudirCor = () => {};
  render.piscar = (cor, v) => { render.flash.cor = cor; render.flash.valor = Math.min(v, 0.12); };
  // O HUD ganhou tremor na perda de máscara e pulso de i-frame a 26 Hz —
  // ambos entram na regra, e o pulso rápido é também questão de fotossensi-
  // bilidade, não só de preferência.
  hud.movimentoReduzido = true;
  // Fogo, fumaça, manadas e bandos continuam na tela — eles SÃO a informação
  // de que o lugar está sofrendo —, mas a um terço da velocidade.
  render.movimentoReduzido = true;
}

/* -------------------------------------------------------------------- passo -- */

function passo(dt) {
  entrada.atualizar(dt);
  if (laco.pausado || mapa.aberta || paineis?.bloqueiaJogo) return;

  mundo.atualizar(dt, entrada);
  tutor.atualizar(dt);
}

/* Pausa e mapa são lidos no QUADRO, não no passo: com o jogo pausado o laço
   nem chama `passo`, então quem abria a pausa ali nunca mais conseguia
   fechá-la pelo teclado. */
function interfaceDoQuadro() {
  const bloqueado = laco.pausado || mapa.aberta || paineis?.bloqueiaJogo;
  // Parado, ninguém chama `entrada.atualizar` — lê o gamepad (Start) daqui.
  if (bloqueado) entrada.atualizar(0);
  // Mapa: Tab alterna. Enquanto aberto o mundo congela — em jogo de
  // atmosfera, consultar o mapa é uma pausa narrativa, não um risco.
  if (entrada.consumirUI('mapa') && !paineis?.aberto) mapa.alternar();
  if (entrada.consumirUI('pausa')) {
    if (mapa.aberta) mapa.fechar();
    else paineis?.alternarPausa();
  }
}

/* ------------------------------------------------------------- pixel art -- */

/* `?antigo` na URL volta pro cenário desenhado em código (pra comparar). */
const usarPixelArte = !new URLSearchParams(location.search).has('antigo');
const pixelDaSala = { sala: null, arte: null };

/** Poça de luz + montanhas em pixel + feixes. false = imagens não prontas. */
function desenharMontanhasPixel(sala) {
  const p = parallaxModulo;
  p.desenharBrilhoDeFundo?.(render, sala, mundo);
  if (!desenharMontanhas(render, sala, mundo)) {
    // Ainda carregando: o parallax antigo desenha (o brilho dele repete,
    // mas é só nos primeiros quadros).
    return false;
  }
  p.desenharRaios?.(render, sala, mundo);
  return true;
}

/* ------------------------------------------------------------------ quadro -- */

function quadro(alpha, dtReal) {
  interfaceDoQuadro();
  transicao.atualizar(dtReal);
  mundo.atualizarApresentacao(dtReal, laco.pausado || mapa.aberta || !!paineis?.bloqueiaJogo);
  audio.atualizar(dtReal, mundo);

  const tema = mundo.tema;
  const sala = mundo.sala;
  if (!sala) return;

  render.iniciarFrame(tema, camera);

  // Sala embaixo da terra: fundo de terra e raízes no lugar de céu,
  // horizonte e parallax de floresta (ver render/subsolo.js).
  const subterranea = !!sala.def.subterranea;
  // O terreno em pixel art é montado uma vez por sala (ver render/pixel-arte.js).
  if (pixelDaSala.sala !== sala) {
    pixelDaSala.sala = sala;
    pixelDaSala.arte = usarPixelArte
      ? new TerrenoPixel(sala.terreno, sala.area, subterranea, sala.def.semente ?? 7) : null;
  }
  const px = pixelDaSala.arte;
  if (subterranea) {
    if (!px?.desenharSubsolo(render, sala, mundo)) desenharSubsolo(render, sala, mundo);
  } else if (px && desenharMontanhasPixel(sala)) {
    // montanhas em pixel no lugar do horizonte e das camadas vetoriais
  } else {
    // 1 · céu
    render.desenharCeu(sala.altura, laco.tempo, anguloLuzArea(sala.area));
    // 1b · a silhueta recortada contra o clarão — sem ela o céu é só degradê.
    desenharHorizonte(render, sala, mundo);

    // 2-5 · parallax + luz volumétrica
    desenharParallax(render, sala, mundo);
  }

  // 6 · decoração de fundo colada ao terreno
  render.camada(1, (ctx) => {
    for (const e of mundo.entidades) e.desenharFundo?.(ctx, tema, camera);
  });

  // 7 · terreno (inclui plataformas e perigos)
  let terrenoPixel = false;
  render.camada(1, (ctx) => {
    if (px) {
      px.desenharArvores(ctx, tema, camera);   // árvores ATRÁS do chão
      terrenoPixel = px.desenhar(ctx, tema);
    }
    if (terrenoPixel) {
      px.desenharItens(ctx, tema, camera, laco.tempo);
      // Espinhos já vêm na tela pré-desenhada do terreno em pixel.
      if (!px.espinhosNaTela) mundo.arteTerreno.desenharPerigos(ctx, tema, camera);
    } else {
      mundo.arteTerreno.desenhar(ctx, tema, camera, laco.tempo, sala.area);
    }
  });
  render.emissivo(1, (ctx) => {
    if (!terrenoPixel) mundo.arteTerreno.desenharLuz(ctx, tema);
    mundo.arteTerreno.desenharLuzEspeciais(ctx, tema, camera, laco.tempo);
  });

  // 7b · decoração de chão — depois do terreno, antes das entidades: ela
  //      pertence ao cenário, não deve tapar inimigo nem jogador.
  //      (Com o terreno em pixel, os itens de pixel art fazem esse papel.)
  if (!terrenoPixel) {
    render.camada(1, (ctx) => mundo.decor.desenhar(ctx, tema));
    render.emissivo(1, (ctx) => mundo.decor.desenharLuz(ctx, tema));
  }
  // 7c · as aves pousadas nas bordas — reagem ao jogador (ver render/fauna.js)
  // (embaixo da terra não tem ave pousada)
  if (!subterranea) render.camada(1, (ctx) => mundo.fauna?.desenhar(ctx, tema, laco.tempo, render.movimentoReduzido));

  /* 8 · SOMBRAS DE CONTATO, e só depois as entidades.
     Sem elas, personagem e criatura ficam colados POR CIMA do plano em vez de
     apoiados nele — é o detalhe mais barato que existe e o que mais separa
     "colagem" de "lugar". Vão numa passada própria, antes de tudo que é
     entidade, senão a sombra de um cairia por cima do corpo do outro. */
  render.camada(1, (ctx) => {
    const t = mundo.sala.terreno;
    const sombraDe = (cx, pes, largura, forca) => {
      /* Nem toda entidade tem centro: poça, onda de choque e explosão vivem
         em coordenadas próprias. Sem este teste, `alturaAteChao(NaN, y)` cai
         no ramo "fora do mapa é sólido" e devolve um número finito — a
         chamada só quebra lá na frente, montando um gradiente com NaN. */
      if (!Number.isFinite(cx) || !Number.isFinite(pes)) return;
      const d = t.alturaAteChao(cx, pes + 1, 6);
      /* `alturaAteChao` devolve NEGATIVO quando o ponto de partida já está
         dentro de sólido — o que acontece fora dos limites da sala, porque lá
         fora `em()` responde SOLIDO de propósito. Negativo é finito, então o
         `isFinite` sozinho deixava passar uma elipse de opacidade máxima
         boiando até um tile acima dos pés. */
      if (!Number.isFinite(d) || d < 0) return;
      ArteTerreno.contato(ctx, tema, cx, pes + d, largura, clamp01(d / 90), forca);
    };
    for (const e of mundo.entidades) {
      /* Quem tem sombra é quem tem CORPO apoiado, e o teste disso é ter
         altura e não flutuar. `perigoso` não serve para isso: projétil é
         perigoso e não tem corpo (todo tiro inimigo arrastava uma mancha pelo
         chão), e a Mãe Afogada liga e desliga `perigoso` durante o mergulho,
         o que fazia a sombra piscar num quadro só, sem relação com estar ou
         não apoiada. */
      if (e.altura === undefined || e.gravidade === false || e.morta) continue;
      // Durante a dissolução o corpo continua na tela: a sombra tem que sumir
      // JUNTO com ele, não no primeiro quadro da morte.
      sombraDe(e.centroX, e.y + e.altura, (e.largura ?? 26) * 0.9,
        1 - clamp01(e.morrendo ?? 0));
    }
    const j = mundo.jogador;
    if (j.visivel) sombraDe(j.centroX, j.pesY, 26, 1);
  });

  render.camada(1, (ctx) => {
    for (const e of mundo.entidades) e.desenhar?.(ctx, tema, camera);
    mundo.arteJogador.desenhar(ctx, mundo.jogador, tema);
  });
  render.emissivo(1, (ctx) => {
    for (const e of mundo.entidades) e.desenharLuz?.(ctx, tema, camera);
    mundo.arteJogador.desenharLuz(ctx, mundo.jogador, tema);
    for (const l of sala.luzes) {
      if (l.feixe) feixeLuz(ctx, l.x, l.y, sala.altura, 130, l.angulo ?? 0, tema.luz, l.intensidade ?? 1);
      else luzRadial(ctx, l.x, l.y, l.raio, tema.luz, l.intensidade ?? 1);
    }
  });

  // 8a · o que fica POR CIMA de entidades e do Guardião (fumaça tóxica: ela
  //      esconde o que está dentro dela, esse é o perigo)
  render.camada(1, (ctx) => {
    for (const e of mundo.entidades) e.desenharSobre?.(ctx, tema, camera);
  });

  // 8b · efeitos de impacto, na frente das entidades
  render.camada(1, (ctx) => efeitos.desenhar(ctx, tema, camera));
  render.emissivo(1, (ctx) => efeitos.desenharLuz(ctx, tema, camera));

  // 9 · água — DEPOIS das entidades, de propósito: quem entra nela precisa
  //     aparecer submerso, e isso só acontece com a lâmina por cima.
  // Movimento reduzido: a lâmina e o que boia nela andam a 1/3, como o resto.
  render.camada(1, (ctx) => {
    const tAgua = render.movimentoReduzido ? laco.tempo * 0.33 : laco.tempo;
    if (!(terrenoPixel && px.desenharAgua(ctx, tema, camera, tAgua))) {
      mundo.arteTerreno.desenharAgua(ctx, tema, camera, tAgua);
    }
  });

  // 10 · névoa rasteira + partículas
  desenharNevoa(render, mundo);
  desenharParticulas(render, mundo);

  // 11 · primeiro plano
  render.camada(1.28, (ctx) => {
    for (const e of mundo.entidades) e.desenharFrente?.(ctx, tema, camera);
  });
  // A moldura de galho e folha é de floresta aberta; embaixo da terra quem
  // faz a profundidade são as raízes do subsolo.
  if (!subterranea && !(px && desenharMolduraPixel(render, mundo))) desenharPrimeiroPlano(render, mundo);

  // 12 · composição
  render.finalizar(dtReal);

  /* Efeitos colados na tela (vinheta de dano, sufoco), antes da transição.
     Vão DIRETO na tela final: `render.camadaTela` desenha no buffer da cena,
     que o `finalizar` acima já copiou pra tela — desenhado ali depois disso,
     nada chegava a aparecer (a vinheta de dano estava invisível desde sempre). */
  {
    const saida = tela.ctx;
    saida.save();
    saida.setTransform(tela.dpr, 0, 0, tela.dpr, 0, 0);
    efeitos.desenharTela(saida, tema, tela.largura, tela.altura);
    // A visão fecha conforme o Guardião respira a fumaça.
    desenharSufoco(saida, tela.largura, tela.altura, mundo.jogador.sufoco);
    saida.restore();
  }

  transicao.desenhar(tela.ctx, tela.largura, tela.altura);
  efeitos.atualizar(dtReal);
  mapa.atualizar(dtReal);
  // Pausa, mapa e abertura congelam o relógio do HUD (avisos não vencem
  // enquanto ninguém está olhando).
  hud.desenhar(dtReal, tema, laco.pausado || mapa.aberta || !!paineis?.bloqueiaJogo);
  if (mapa.visivel) {
    const ctxHud = hud.ctx;
    if (ctxHud) mapa.desenhar(ctxHud, hud.larguraCss, hud.alturaCss, tema);
  }
}

/* ------------------------------------------------------------------ efeitos -- */

function efeitoDeEvento(ev) {
  const j = mundo.jogador;
  const tema = mundo.tema;
  switch (ev.tipo) {
    case 'pulo':
      mundo.emitir(j.pesX, j.pesY, ev.variante === 'duplo' ? 12 : 5, {
        angulo: Math.PI / 2, espalhamento: 1.6, velMin: 30, velMax: 110, g: 160,
        cor: ev.variante === 'duplo' ? tema.acento : tema.particula,
        brilha: ev.variante === 'duplo',
      });
      break;
    /* A semente recusou porque a área ainda tem parasita.
       O aviso diz o NÚMERO: "ainda tem" manda o jogador procurar sem saber o
       tamanho da tarefa, e um contador que só desce transforma a recusa em
       objetivo. Peso `sussurro` porque isso vai acontecer várias vezes e não
       merece o mesmo tratamento de tela cheia que destravar uma habilidade. */
    case 'sementeTrancada':
      // O peso `sussurro` desenha só o SUBTÍTULO, então ele precisa carregar
      // a mensagem inteira — título sozinho aqui não apareceria na tela.
      hud.anunciar(null,
        ev.faltam === 1
          ? 'A semente não abre: 1 parasita ainda respira na área'
          : `A semente não abre: ${ev.faltam} parasitas ainda respiram na área`,
        3, 'sussurro');
      // `?.`: os módulos da Fase 2 não têm `?v=` próprio, e por alguns minutos
      // depois de um deploy um hud.js antigo (sem este método) pode vir do cache.
      hud.mostrarArea?.(5);
      mundo.emitir(ev.x, ev.y, 14, {
        velMin: 30, velMax: 120, g: 120, vidaMin: 0.3, vidaMax: 0.8,
        cor: tema.particula, arrasto: 0.4,
      });
      camera.sacudir(0.12);
      break;
    case 'areaLimpa':
      hud.anunciar('A área silenciou', 'a semente pode ser colhida', 3.4, 'marco');
      render.piscar(tema.crista, 0.3);
      break;
    case 'habilidade':
      hud.anunciarHabilidade(ev.habilidade);
      render.piscar(tema.crista, 0.55);
      laco.definirEscalaTempo(0.3, 0.15);
      setTimeout(() => laco.definirEscalaTempo(1, 0.8), 800);
      break;
    case 'aterrissar': {
      efeitos.aterrissagem(ev.x, ev.y, ev.impacto);
      // Em área restaurada o impacto levanta FOLHAS além da poeira — o mesmo
      // gesto conta coisas diferentes conforme o mundo revive.
      if ((tema.pureza ?? 0) > 0.35 && ev.impacto > 0.2) {
        efeitos.folhas(ev.x, ev.y, { n: Math.round(3 + ev.impacto * 7) });
      }
      if (ev.impacto > 0.45) { camera.sacudir(ev.impacto * 0.3); camera.recuar(0, ev.impacto * 7); }
      break;
    }
    case 'investida':
      mundo.emitir(j.centroX, j.centroY, 12, {
        angulo: ev.direcao > 0 ? Math.PI : 0, espalhamento: 0.8,
        velMin: 80, velMax: 260, g: 20, cor: tema.acento, brilha: true,
      });
      camera.recuar(-ev.direcao * 9, 0);
      break;
    case 'acerto':
      efeitos.impacto(j.centroX + ev.direcao * 34, j.centroY - 4, ev.direcao);
      break;
    case 'dano':
      render.piscar('#ff5a4a', 0.42);
      render.sacudirCor(0.9);
      camera.sacudir(0.6);
      laco.congelar(0.09);
      efeitos.vinhetaDano();
      efeitos.faiscas(j.centroX, j.centroY, { n: 16, cor: 'rust', forca: 1.2 });
      break;
    case 'morte':
      paineis?.mostrarMorte();
      efeitos.dissolucao(j.centroX, j.centroY);
      efeitos.vinhetaDano({ intensidade: 1.4, dur: 1.6 });
      render.piscar('#ffffff', 0.7);
      laco.congelar(0.16);
      camera.sacudir(1);
      break;
    case 'inimigoMorto':
      efeitos.dissolucao(ev.x, ev.y, { escala: 0.6 });
      break;
    case 'barreiraQuebrada':
      efeitos.anelChoque(ev.x, ev.y, { raio: 46, cor: 'crista' });
      break;
    case 'canto':
      efeitos.ondaCanto(j.centroX, j.centroY, { raio: ev.raio ?? 190 });
      render.piscar(tema.crista, 0.22);
      break;
    case 'fragmento':
      // Fragmento é ganho pequeno e frequente: sussurro na base da tela, não
      // um título de 30 px no meio, com o mesmo peso de destravar habilidade.
      // O broto na ponta do ramo (HUD) enche um quarto por fragmento; no
      // quarto ele vira folha — o aviso usa a mesma imagem.
      hud.anunciar(
        ev.subiuVida ? 'Folha nova' : 'Fragmento',
        ev.subiuVida ? 'o ramo cresceu: sua vida máxima subiu' : `faltam ${ev.faltam} para a próxima folha`,
        2.6, ev.subiuVida ? 'marco' : 'sussurro'
      );
      render.piscar(tema.crista, 0.3);
      break;
    case 'chefeFase':
      render.sacudirCor(0.8);
      break;
    case 'chefeMorto':
      hud.anunciar(ev.nome, 'silenciado', 4, 'marco');
      laco.definirEscalaTempo(0.25, 0.2);
      setTimeout(() => laco.definirEscalaTempo(1, 1.4), 1600);
      // O Coração é o último: derrubá-lo encerra o jogo. Com folga pra a
      // animação de morte dele terminar antes da tela aparecer.
      if (ev.nome === 'O Coração') setTimeout(() => paineis?.mostrarFim(), 3200);
      break;
    /* --- a catástrofe no plano do jogo (entidades/perigos.js) --- */
    case 'bichoPreso':
      hud.anunciar(null, ev.temCanto
        ? 'Ele está preso: cante perto dele'
        : 'Ele está preso. Um canto que acalmasse a mata poderia soltá-lo.',
      3.4, 'sussurro');
      break;
    case 'bichoSalvo':
      hud.anunciar('Solto', 'ele deixou algo pra trás', 2.8, 'sussurro');
      render.piscar(tema.crista, 0.3);
      efeitos.anelChoque(ev.x, ev.y - 20, { raio: 70, cor: 'crista' });
      break;
    case 'troncoCaiu': {
      // Tremor proporcional à distância: longe, só se ouve.
      const d = Math.hypot(j.centroX - ev.x, j.centroY - ev.y);
      if (d < 700) camera.sacudir(0.3 * (1 - d / 700));
      break;
    }
    case 'fumacaToxica':
      // Uma vez por sessão basta: a vinheta fechando já diz o resto.
      if (!efeitoDeEvento._fumacaAvisada) {
        efeitoDeEvento._fumacaAvisada = true;
        hud.anunciar(null, 'A fumaça sufoca. Ela se alimenta dos parasitas da área', 3.4, 'sussurro');
      }
      break;
    case 'fogoApagado':
      efeitos.anelChoque(ev.x, ev.y - 10, { raio: 30, cor: 'crista' });
      break;
    case 'portaoTrancado':
      hud.anunciar('Trancado', 'pede algo que você ainda não sabe fazer', 2.2, 'sussurro');
      break;
    case 'lore':
      if (ev.texto) hud.anunciar('', ev.texto, 4.5, 'sussurro');
      break;
    case 'semente': {
      /* O momento central do jogo: uma sala inteira volta a ter cor. A cor
         sobe sozinha em 2,6 s, mas sem um EVENTO na tela a virada acontecia
         em silêncio visual — dava pra restaurar uma sala e nem perceber.
         Três ondas de raios diferentes, escalonadas no tempo, varrem a sala
         a partir da semente, e o nome restaurado da área é anunciado. */
      const ox = ev.x ?? j.centroX, oy = ev.y ?? j.centroY;
      const alcance = Math.max(mundo.sala?.largura ?? 900, mundo.sala?.altura ?? 700);
      efeitos.ondaCanto(ox, oy, { raio: alcance * 0.55 });
      setTimeout(() => efeitos.ondaCanto(ox, oy, { raio: alcance * 0.85 }), 220);
      setTimeout(() => efeitos.ondaCanto(ox, oy, { raio: alcance * 1.15 }), 520);
      mundo.emitir(ox, oy, 60, {
        velMin: 40, velMax: 380, g: -60, vidaMin: 1.2, vidaMax: 2.8,
        cor: tema.crista, brilha: true, arrasto: 0.6,
      });
      render.piscar(tema.acento, 0.5);
      camera.sacudir(0.3);
      laco.definirEscalaTempo(0.35, 0.2);
      setTimeout(() => laco.definirEscalaTempo(1, 0.7), 900);
      setTimeout(() => hud.anunciar(nomeArea(ev.area, 1), 'a raiz respondeu', 3.6, 'marco'), 1400);
      break;
    }
  }
}

/* ------------------------------------------------------------------ debug --- */

if (new URLSearchParams(location.search).has('debug')) {
  window.__fase2 = { mundo, camera, laco, render, entrada, tela, audio, hud, mapa, save, efeitos, paineis, tutor, passo, quadro };
  console.info('[fase2] modo debug: window.__fase2 disponível');
}
