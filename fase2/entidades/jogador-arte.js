/* =========================================================================
   fase2/entidades/jogador-arte.js — desenho do Guardião
   -------------------------------------------------------------------------
   INSPIRAÇÃO: o Ori. Uma criatura-espírito pequena, PÁLIDA E LUMINOSA, de
   olhos grandes e escuros, orelhas longas caídas para trás, membros finos e
   cauda que acompanha o movimento com atraso.

   Inspiração, não cópia: o nosso é o que restou do CEO da Fase 1 depois que
   a empresa caiu — a forma humana se foi e sobrou isto. As marcas no corpo
   têm desenho de nervura de folha e ACENDEM conforme o mundo é restaurado,
   então o jogador lê o próprio progresso no personagem, sem HUD.

   Por que luminoso e claro num mundo escuro:
   1. Legibilidade. A floresta poluída é quase preta; um herói escuro sumiria
      nela. Claro sobre escuro é lido antes de qualquer outra coisa na tela.
   2. Ele é a única fonte de luz que se move — o mundo se ilumina em volta
      dele conforme anda, e é isso que faz o lugar parecer explorado em vez
      de apenas percorrido.
   3. Tematicamente: a coisa viva que sobrou dentro de um lugar morto.

   Regra de silhueta: a forma é SÓLIDA e simples, legível a 100 px. Todo o
   interesse mora no contorno, nos olhos e nas marcas. Detalhe interno em
   personagem pequeno vira sujeira.

   BICHO, NÃO MÁSCARA. Uma cabeça oval branca com dois olhos pretos e duas
   lâminas em pé por cima é o Cavaleiro do Hollow Knight — e era o que se lia
   de longe. O que tira o Guardião dessa sombra está todo no contorno:
     · focinho curto com nariz e dois tufos na bochecha: rosto de bicho;
     · orelhas em FOLHA, largas e caídas pra trás quase na horizontal (em pé
       elas liam como chifres), com nervura que acende com a restauração;
     · uma gola de folhas no pescoço, o mesmo desenho das folhas do HUD;
     · pernas de corço (jarrete pra trás) e patas claras que aparecem no chão
       escuro; uma folhinha na ponta da cauda.
   ========================================================================= */

import {
  TAU, clamp, clamp01, lerp, damp, easeOutCubic, easeOutQuad,
  rgba, misturarHex,
} from '../core/mat.js';
import { ESTADOS } from './jogador.js';
import { luzRadial } from '../render/renderizador.js';
import { SpriteGuardiao } from './jogador-sprite.js';
import { GuardiaoPixel } from '../render/pixel-arte.js';

/* ------------------------------------------------------------ proporções --
   Origem do desenho: PÉS do personagem, olhando para a direita, y negativo
   para cima. A caixa de colisão é 22×44; o desenho é maior de propósito
   (orelhas, cauda), pra dar presença sem punir o jogador com hitbox grande. */
const ALTURA_CORPO = 26;   // do chão ao topo da cabeça
const RAIO_CABECA = 9.5;
/* A cabeça ocupava 48% da figura (o Ori fica em ~33%) e o topo do tronco
   ficava ACIMA do queixo, então não havia pescoço: a faixa branca que sobrava
   dos lados do queixo lia como gola. Crânio a 80% e centro 1 px mais alto
   abrem 2 px de fresta, que é o que o olho lê como pescoço. */
const CY_CABECA = -35;     // centro da cabeça em relação aos pés

/* --------------------------------------------------------------- assinatura
   O Guardião era branco-esverdeado sobre um mundo cinza-esverdeado: a única
   coisa que o separava do fundo era o brilho. Isso funciona num quadro e
   falha em todos os outros — em sala clara ele some, em sala restaurada ele
   vira mais uma folha.

   Estas duas cores são as ÚNICAS do personagem que não saem do tema. Não
   mudam quando a área muda nem quando o mundo restaura, e nenhum outro
   elemento da cena as usa. É por isso que funcionam: numa paleta inteira de
   cinza-azulado frio, um âmbar quente de 9 px é reconhecível a qualquer
   distância, em qualquer sala, e pertence só a ele.

   Ficam na FAIXA DE CINTURA, que é também a fronteira entre o torso claro e
   as pernas escuras — o mesmo traço resolve a cor de assinatura e a leitura
   da divisão do corpo. */
const AMBAR = '#eaa24f';
const AMBAR_FUNDO = '#a8622a';
/* O verde das folhas do corpo (gola, ponta da cauda, nervura das orelhas) é o
   MESMO das folhas do HUD, misturado ao branco do corpo — bem apagado na mata
   suja e mais vivo conforme ela volta. O âmbar continua sendo a assinatura. */
const FOLHA_VIVA = '#a3d483';

export class ArteJogador {
  constructor() {
    /** Cauda: cadeia de molas que segue o corpo com atraso crescente. */
    this.cauda = Array.from({ length: 7 }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }));
    this.caudaIniciada = false;

    /** Orelhas: duas molas angulares, com inércia própria. */
    this.orelhas = [{ ang: 0, vel: 0 }, { ang: 0, vel: 0 }];

    this.floracao = 0;          // 0..1 — quanto as marcas acenderam
    this._floracaoAlvo = 0;

    this.piscar = 0;
    this._proxPiscada = 2.5;

    this.rastro = [];           // cópias fantasma da investida
    this.respiro = 0;

    /* Arte por IA (`jogador-sprite.js`). Enquanto ela não carrega — ou com
       `usarSprite = false` no ?debug, pra comparar — vale o desenho em
       código abaixo. As molas de cauda e orelha continuam rodando nos dois
       casos: são baratas e mantêm a troca instantânea. */
    this.sprite = new SpriteGuardiao();
    this.usarSprite = true;
    /* Pixel art (`arte/pixel/guardiao/`) tem prioridade sobre a folha por IA;
       se ela não carregar, vale a folha, e sem as duas, o desenho em código. */
    this.pixel = new GuardiaoPixel();
    this.usarPixel = true;
  }

  /** `v` 0..1 = pureza média do mundo. Sobe devagar, de propósito. */
  definirFloracao(v) { this._floracaoAlvo = clamp01(v); }

  /* ===================================================================== */

  atualizar(dt, j) {
    // As molas (cauda, orelhas) divergem com passo grande — um engasgo de
    // poucos FPS virava NaN no desenho. Integra em passos de no máximo 1/30.
    dt = Math.min(dt, 1 / 30);
    this.respiro += dt;
    this.floracao = damp(this.floracao, this._floracaoAlvo, 0.9, dt);

    this._passoCauda(dt, j);
    this._passoOrelhas(dt, j);
    this.sprite.atualizar(dt, j);
    this.pixel.avancar(dt);

    // Piscada: intervalo irregular, senão vira metrônomo.
    this._proxPiscada -= dt;
    if (this._proxPiscada <= 0) {
      this.piscar = 0.11;
      this._proxPiscada = 1.8 + Math.random() * 4.2;
    }
    if (this.piscar > 0) this.piscar -= dt;

    // Rastro da investida.
    if (j.estado === ESTADOS.INVESTIDA) {
      this.rastro.push({ x: j.centroX, y: j.pesY, t: 0.26, dir: j.direcao });
    }
    for (let i = this.rastro.length - 1; i >= 0; i--) {
      this.rastro[i].t -= dt;
      if (this.rastro[i].t <= 0) this.rastro.splice(i, 1);
    }
  }

  _passoCauda(dt, j) {
    // A cauda nasce na base das costas e vive em coordenadas de MUNDO —
    // simular no espaço local faria ela girar junto com o corpo ao virar,
    // que é exatamente o oposto de inércia.
    // A âncora estava em `pesY - 16`, o meio da barriga: a cauda saía do
    // PEITO, na horizontal, e lia como braço ou muleta. Base da coluna.
    const ancoraX = j.centroX - j.direcao * 6;
    const ancoraY = j.pesY - 11;

    if (!this.caudaIniciada) {
      for (const s of this.cauda) { s.x = ancoraX; s.y = ancoraY; }
      this.caudaIniciada = true;
    }

    /* O elo 0 é CRAVADO na âncora. Com ele preso só por mola, o deslocamento
       de equilíbrio deixava a cauda descolar do corpo — a 232 px/s ela nascia
       4,5 px longe das costas e lia como objeto solto, não como parte do
       personagem. */
    this.cauda[0].x = ancoraX;
    this.cauda[0].y = ancoraY;
    let alvoX = ancoraX, alvoY = ancoraY;
    const n = this.cauda.length;
    for (let i = 1; i < n; i++) {
      const s = this.cauda[i];
      const f = i / (n - 1);
      /* Mola bem mais macia. Com rigidez 420 o deslocamento de equilíbrio de
         cada elo era de 0,1 px na base: o viés que devia curvar a cauda em C
         era, na prática, código morto — a cauda ficava reta nos dois extremos
         (um toco de 3 px parada, um espeto de 24 px correndo). */
      const rigidez = lerp(240, 70, f);
      const amort = lerp(13, 7, f);

      // O viés entra ANTES da mola: assim ela persegue a curva enviesada, que
      // é o que faz o arco aparecer em repouso.
      alvoY -= lerp(1.9, 0.5, f);
      alvoX -= j.direcao * lerp(1.0, 0.25, f);

      /* CURVA DE REPOUSO. Antes eram mola sem comprimento de repouso + peso
         340: o equilíbrio era "pendurada reta pra baixo" e qualquer
         perturbação virava "esticada reta pra fora" — reta nos dois extremos,
         e cauda em repouso NUNCA é reta. Um empuxo que cancela boa parte do
         peso, mais viés pra cima e pra trás, dá um arco em C: sobe por trás e
         cai na ponta. */
      s.vx += (alvoX - s.x) * rigidez * dt;
      s.vy += (alvoY - s.y) * rigidez * dt;
      s.vy += (340 - lerp(300, 190, f)) * dt;
      // `vx -= j.vx * k` não é arrasto, é aceleração proporcional à
      // velocidade: fazia a cauda liderar ou atrasar de forma inconsistente.
      // A inércia de verdade já vem da âncora se mover e a corrente atrasar.
      s.vy -= j.vy * 0.42 * dt;
      s.vx = damp(s.vx, 0, 1 / amort, dt);
      s.vy = damp(s.vy, 0, 1 / amort, dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      // Trava de comprimento: cada elo não se afasta mais que L do anterior.
      const L = 2.5;
      const dx = s.x - alvoX, dy = s.y - alvoY;
      const d = Math.hypot(dx, dy);
      if (d > L) { s.x = alvoX + (dx / d) * L; s.y = alvoY + (dy / d) * L; }

      alvoX = s.x; alvoY = s.y;
    }
  }

  _passoOrelhas(dt, j) {
    // Ângulo-alvo por estado. As orelhas são o rosto do personagem: elas
    // dizem o que ele está sentindo antes de qualquer outra parte.
    /* CONVENÇÃO (o sinal estava invertido): `ang` SOMA no ângulo de desenho,
       e ângulo menor = orelha mais deitada. Negativo = o vento deita (ou
       murcha, abaixo da horizontal); positivo = ergue. Antes correr e a
       investida erguiam as orelhas em vez de deitar, e "murchas" subiam. */
    let alvo;
    switch (j.estado) {
      case ESTADOS.PULANDO:   alvo = -0.22; break;   // o vento da subida deita
      case ESTADOS.CAINDO:    alvo = 0.22; break;    // na queda elas sobem
      case ESTADOS.INVESTIDA: alvo = -0.42; break;   // coladas de tanto vento
      case ESTADOS.PLANEIO:   alvo = 0.32; break;    // abertas, pegando ar
      case ESTADOS.ATORDOADO: alvo = -0.6; break;    // murchas, caídas
      case ESTADOS.MORTO:     alvo = -0.75; break;
      case ESTADOS.CANTO:     alvo = 0.2; break;     // erguidas: escutando
      case ESTADOS.CORRENDO:  alvo = -0.12 - Math.abs(j.vx) / 232 * 0.16; break;
      default:                alvo = 0; break;
    }
    for (let i = 0; i < 2; i++) {
      const o = this.orelhas[i];
      // Mola com amortecimento: overshoot leve dá o balanço de orelha.
      const rigidez = 150, amort = 11;
      // A orelha de trás reage um pouco depois da da frente.
      const atraso = i === 0 ? 1 : 0.82;
      o.vel += (alvo - o.ang) * rigidez * atraso * dt;
      o.vel -= o.vel * amort * dt;
      o.ang += o.vel * dt;
      // Balanço passivo da corrida.
      if (j.noChao) o.ang += Math.sin(j.faseAndar * 2 + i) * 0.004;
    }
  }

  /* ===================================================================== */

  /**
   * @param {CanvasRenderingContext2D} ctx  já no espaço do mundo
   * @param {import('./jogador.js').Jogador} j
   * @param {import('../render/paleta.js').Tema} tema
   */
  desenhar(ctx, j, tema) {
    if (this.usarPixel && this.pixel.pronto) {
      this._desenharPixel(ctx, j, tema);
      return;
    }
    if (this.usarSprite && this.sprite.pronto) {
      this._desenharSprite(ctx, j, tema);
      return;
    }
    const cores = this._cores(tema);

    // Rastro da investida — atrás de tudo, some rápido.
    for (const r of this.rastro) {
      const a = clamp01(r.t / 0.26);
      ctx.save();
      ctx.globalAlpha = a * 0.3;
      ctx.translate(r.x, r.y);
      ctx.scale(r.dir, 1);
      ctx.fillStyle = cores.claro;
      this._silhuetaSimples(ctx, 1 + (1 - a) * 0.3);
      ctx.restore();
    }

    if (!j.visivel) return;

    // O Canto vai ATRÁS do corpo: é uma onda saindo dele, não uma casca
    // desenhada por cima.
    this._canto(ctx, j, tema);

    // A cauda é desenhada em MUNDO (é onde ela é simulada), antes do corpo.
    this._cauda(ctx, j, cores);

    const pose = this._pose(j);

    /* BOB. `esticar/achatar` só disparam em pulo, aterrissagem e investida: o
       quadril ficava cravado o tempo todo e os pés pedalavam, que é a
       definição de deslizar. Dois picos por ciclo de passada. */
    const ampCorrida = j.estado === ESTADOS.CORRENDO
      ? clamp(Math.abs(j.vx) / 232, 0, 1) : 0;
    const bob = Math.abs(Math.sin(j.faseAndar)) * 1.8 * ampCorrida;

    ctx.save();
    ctx.translate(j.centroX, j.pesY - bob);
    ctx.rotate(j.inclinacao + pose.tombo);
    ctx.scale(j.direcao * j.esticar, j.achatar);

    this._pernas(ctx, j, cores, pose);
    this._corpo(ctx, j, cores, tema, pose);
    this._bracos(ctx, j, cores, pose);
    this._cabeca(ctx, j, cores, tema, pose);

    ctx.restore();

    this._ataque(ctx, j, tema);
  }

  /** O Guardião em pixel art: o estado escolhe a animação do atlas. */
  _desenharPixel(ctx, j, tema) {
    if (!j.visivel) return;
    this._canto(ctx, j, tema);
    // A escolha da pose é a mesma da folha antiga; aqui ela só vira o nome
    // de uma animação do atlas em pixel.
    const nome = this.sprite.quadro(j).nome;
    let anim = 'parado', quadro = null;
    if (nome === 'morte') anim = 'morte';
    else if (nome === 'dano') anim = 'dano';
    else if (nome.startsWith('canto')) anim = 'canto';
    else if (nome === 'investida') anim = 'investida';
    else if (nome.startsWith('ataque')) {
      // Quadro pelo progresso REAL do golpe, não pelo relógio.
      anim = j.noChao ? 'ataque' : 'ataque-ar';
      const t = clamp01(1 - j.ataqueRestante / 0.22);
      const n = anim === 'ataque' ? 4 : 3;
      quadro = { linha: anim === 'ataque' ? 8 : 9, q: Math.min(n - 1, Math.floor(t * n)) };
    } else if (nome === 'parede') anim = 'parede';
    else if (nome === 'planeio') anim = 'planeio';
    else if (nome === 'saltoDuplo') anim = 'salto-duplo';
    else if (nome === 'saltoParede') anim = 'salto-parede';
    else if (nome === 'subindo') anim = 'subindo';
    else if (nome === 'apice') anim = 'apice';
    else if (nome === 'caindo') anim = 'caindo';
    else if (nome === 'agachado') anim = 'aterrissar';
    else if (nome.startsWith('corrida')) anim = 'correndo';

    let dir = j.direcao;
    if (anim === 'parede' && j.naParede) dir = j.naParede;
    const sx = 1 + (j.esticar - 1) * 0.35;
    const sy = 1 + (j.achatar - 1) * 0.35;
    const rot = anim === 'investida' || anim === 'salto-duplo' ? 0 : j.inclinacao * 0.4;
    this.pixel.desenhar(ctx, anim, j.centroX, j.pesY, { dir, sx, sy, rot, quadro });

    this._ataque(ctx, j, tema);
  }

  /** O mesmo `desenhar`, com a folha de sprites no lugar do corpo. */
  _desenharSprite(ctx, j, tema) {
    /* Sem os fantasmas da investida: o quadro dela já traz o rastro de luz,
       e cópias do sprite em alfa baixo saíam como fumaça cinza (os membros
       escuros dominam a cópia translúcida). O brilho do rastro continua no
       passe de luz (`desenharLuz`). */

    if (!j.visivel) return;

    this._canto(ctx, j, tema);

    const q = this.sprite.quadro(j);
    // Na parede o quadro olha PRA parede (desenhado com ela à direita); no
    // pulo da parede ele foi desenhado olhando pra esquerda.
    let dir = j.direcao;
    if (q.nome === 'parede' && j.naParede) dir = j.naParede;
    if (q.espelhado) dir = -dir;

    /* Squash/stretch e inclinação continuam vindo da física, mas pela
       metade: o sprite já tem a pose (o corpo inclinado na corrida, esticado
       no pulo), e o valor inteiro somava as duas e deformava o desenho. */
    // Na cambalhota, sem squash: escala desigual seguida da rotação do giro
    // cisalhava a bolinha (o salto duplo começa com esticar 1,34).
    const gira = q.nome === 'saltoDuplo';
    const sx = gira ? 1 : 1 + (j.esticar - 1) * 0.5;
    const sy = gira ? 1 : 1 + (j.achatar - 1) * 0.5;
    const rot = q.nome === 'investida' || q.nome === 'saltoDuplo' ? 0 : j.inclinacao * 0.5;
    this.sprite.desenhar(ctx, q.nome, j.centroX, j.pesY, { dir, sx, sy, rot, giro: q.giro ?? 0 });

    this._ataque(ctx, j, tema);
  }

  /**
   * A POSE de cada estado.
   *
   * Sem isto, correr, pular, cair e ficar parado desenhavam praticamente a
   * mesma figura — só o ciclo das pernas mudava, e num personagem de 44 px
   * isso é invisível. Um jogo de plataforma se lê pela SILHUETA do estado: o
   * jogador precisa saber que está subindo, caindo ou correndo pelo formato,
   * não pelo que a física está fazendo por baixo.
   *
   * Os quatro parâmetros que mudam a silhueta, e o que cada um comunica:
   *   tombo    inclinação do corpo inteiro — direção e urgência
   *   cabecaY  cabeça mais alta (leve) ou enfiada nos ombros (impacto)
   *   cabecaX  cabeça à frente = ímpeto; atrás = recuo/queda
   *   encolhe  o quanto as pernas se recolhem
   */
  _pose(j) {
    const p = { tombo: 0, cabecaX: 0, cabecaY: 0, encolhe: 0, bracos: 0 };
    switch (j.estado) {
      case ESTADOS.CORRENDO:
        // Inclina PRA FRENTE. É a leitura mais forte de "estou indo".
        p.tombo = 0.13;
        p.cabecaX = 2.2; p.cabecaY = 0.8; p.bracos = 1;
        break;
      case ESTADOS.PULANDO:
        // Arqueia pra trás e recolhe as pernas: corpo em vírgula subindo.
        p.tombo = -0.1;
        p.cabecaX = -1; p.cabecaY = -1.6; p.encolhe = 1; p.bracos = -0.7;
        break;
      case ESTADOS.CAINDO:
        // Pernas descem e os braços sobem — silhueta oposta à do pulo.
        p.tombo = 0.06;
        p.cabecaX = 0.5; p.cabecaY = 1.2; p.encolhe = -0.5; p.bracos = -1.2;
        break;
      case ESTADOS.PLANEIO:
        // Aberto, quase deitado no ar.
        p.tombo = -0.22; p.cabecaY = -0.8; p.encolhe = 0.3; p.bracos = -1.6;
        break;
      case ESTADOS.INVESTIDA:
        // Esticado na horizontal, cabeça bem à frente.
        p.tombo = 0.3; p.cabecaX = 4; p.cabecaY = 2; p.encolhe = 1.3; p.bracos = 1.5;
        break;
      case ESTADOS.PAREDE:
        p.tombo = -0.08; p.cabecaX = -1.5; p.encolhe = 0.6;
        break;
      case ESTADOS.ATORDOADO:
        // Cabeça pra trás, corpo cedendo — leitura clara de "levei dano".
        p.tombo = -0.26; p.cabecaX = -3; p.cabecaY = 1.5; p.bracos = -1.4;
        break;
      case ESTADOS.CANTO:
        // Peito aberto, cabeça pra cima: postura de quem canta.
        p.tombo = -0.06; p.cabecaY = -2.2; p.bracos = -1.8;
        break;
      case ESTADOS.MORTO:
        p.tombo = -0.5; p.cabecaY = 3; p.encolhe = -1;
        break;
      default:
        break;
    }
    return p;
  }

  /** Uma paleta derivada do tema — o personagem esfria junto com a área. */
  _cores(tema) {
    // Base quase branca, levemente tingida pela luz dominante da área: é o
    // que integra o personagem à cena em vez de deixá-lo como adesivo.
    const claro = misturarHex('#f4f8f6', tema.luz, 0.22);
    return {
      claro,
      meio: misturarHex(claro, tema.ceuBase, 0.30),
      sombra: misturarHex(claro, tema.ceuTopo, 0.58),
      escuro: tema.ceuTopo,
      marca: tema.crista,
      acento: tema.acento,
      // Únicos valores do personagem que NÃO vêm do tema — ver `AMBAR`.
      ambar: AMBAR,
      ambarFundo: AMBAR_FUNDO,
    };
  }

  /** Contorno tosco usado só pelo rastro fantasma. */
  _silhuetaSimples(ctx, escala) {
    ctx.beginPath();
    ctx.ellipse(0, -16 * escala, 9 * escala, 15 * escala, 0, 0, TAU);
    ctx.fill();
  }

  _cauda(ctx, j, cores) {
    const pts = this.cauda;
    const n = pts.length;

    /* FORMA PREENCHIDA, não polilinha com `stroke`.
       Desenhada em segmentos de espessura decrescente, cada junção deixava um
       degrau visível — e a ponta terminava num tufo de 3,4 × 2,6, ou seja
       CINCO vezes mais grossa que o traço que chegava nela. Era um pirulito.
       Aqui a cauda é um contorno único, base 2,8 afinando até 0,3. */
    // Fina e mais apagada que o corpo: em velocidade a cauda estica reta, e
    // com base grossa e branca ela virava uma lâmina do tamanho do
    // personagem, competindo com a cabeça pela atenção.
    const perfil = (t) => 2.4 * Math.pow(1 - t, 0.7) + 0.25;
    const normal = (i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      return [-dy / l, dx / l];
    };

    const traçar = (escala) => {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const w = perfil(i / (n - 1)) * escala;
        const [nx, ny] = normal(i);
        const x = pts[i].x + nx * w, y = pts[i].y + ny * w;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      // Ponta em folha: alonga um pouco na direção do último segmento.
      const u = pts[n - 1], v = pts[n - 2];
      const dx = u.x - v.x, dy = u.y - v.y;
      const l = Math.hypot(dx, dy) || 1;
      ctx.lineTo(u.x + (dx / l) * 3.2, u.y + (dy / l) * 3.2);
      for (let i = n - 1; i >= 0; i--) {
        const w = perfil(i / (n - 1)) * escala;
        const [nx, ny] = normal(i);
        ctx.lineTo(pts[i].x - nx * w, pts[i].y - ny * w);
      }
      ctx.closePath();
    };

    // Brilho difuso por baixo, matéria sólida em cima.
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = cores.meio;
    traçar(1.3);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Mais apagada que orelha e cabeça: quase branca, a cauda virava a
    // terceira lâmina clara irradiando do personagem.
    ctx.fillStyle = misturarHex(cores.meio, cores.sombra, 0.55);
    traçar(1);
    ctx.fill();

    // Folhinha na ponta, na direção do último elo: a cauda termina em broto,
    // não em fio — e é o detalhe que diz "planta" a qualquer distância.
    const u = pts[n - 1], v = pts[n - 3] ?? pts[0];
    const ang = Math.atan2(u.y - v.y, u.x - v.x);
    this._folhinha(ctx, u.x, u.y, ang, 1.1, misturarHex(cores.claro, FOLHA_VIVA, 0.4 + this.floracao * 0.4),
      rgba(cores.escuro, 0.45));
    ctx.restore();
  }

  /** Folha pequena (pecíolo na origem, apontando para `ang`). Mesma forma das
   *  folhas do HUD — o ramo da tela e o corpo do Guardião falam a mesma língua. */
  _folhinha(ctx, x, y, ang, esc, cor, contorno = null) {
    const L = 6.2 * esc, W = 2.6 * esc;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(L * 0.42, -W * 1.05, L, 0);
    ctx.quadraticCurveTo(L * 0.5, W * 0.95, 0, 0);
    ctx.closePath();
    ctx.fillStyle = cor;
    ctx.fill();
    if (contorno) {
      ctx.strokeStyle = contorno;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  _pernas(ctx, j, cores, pose = {}) {
    const noAr = !j.noChao;
    const correndo = j.estado === ESTADOS.CORRENDO;
    const amp = correndo ? clamp(Math.abs(j.vx) / 232, 0, 1) : 0;

    ctx.lineCap = 'round';
    /* MEMBROS ESCUROS. Eram canos cinza-CLARO sobre um corpo claro: contraste
       zero, nenhuma informação de forma. O truque que Ori, Rayman e Hollow
       Knight compartilham é o oposto — torso e cabeça claros, membros finos e
       ESCUROS. Trocar só a cor já muda o personagem inteiro. */
    /* ...mas membro escuro só funciona sobre fundo CLARO. Medido na sala de
       abertura: perna em ~#2b3540 sobre terreno em ~#252c37 — sete níveis de
       luminância de diferença, ou seja, invisível. O personagem lia como um
       torso flutuando.

       A saída não é clarear a perna (isso desfaz o contraste com o torso e a
       traz de volta pro macarrão cinza): é dar CONTORNO. Perna escura com um
       fio de luz em volta lê sobre qualquer fundo, claro ou escuro. */
    const pernaClara = misturarHex(cores.sombra, cores.escuro, 0.72);
    const pernaEscura = misturarHex(cores.sombra, cores.escuro, 0.9);
    // Fraco de propósito: a 0,5 o fio virava um CASULO cinza em volta da
    // perna e o membro escuro sumia dentro dele — o oposto do efeito.
    const halo = rgba(cores.meio, 0.3);

    const perna = (dxQuadril, fase, atras) => {
      ctx.save();
      ctx.globalAlpha = atras ? 0.8 : 1;
      ctx.strokeStyle = atras ? pernaEscura : pernaClara;

      let joelhoX, joelhoY, peX, peY;
      if (noAr) {
        // No ar as pernas recolhem — silhueta compacta lê muito melhor em
        // pulo do que pernas esticadas. `encolhe` da pose reforça a diferença
        // entre SUBIR (recolhido) e CAIR (estendido), que é a leitura que o
        // jogador usa pra saber em que parte do arco ele está.
        const recolhe = clamp01(0.4 - j.vy / 900 + (pose.encolhe ?? 0) * 0.45);
        /* Perna da frente recolhida à frente, a de trás esticada pra trás:
           silhueta de salto. **Bug corrigido, não reintroduzir**: era
           `3 * fase` e `5 * fase`, com `fase` = `faseAndar`, que CRESCE SEM
           LIMITE — depois de alguns segundos de corrida a perna no ar virava
           uma linha de 100+ px (e 400+ px com mais corrida acumulada). */
        joelhoX = dxQuadril + (atras ? -1.5 : 2.6);
        joelhoY = -9 + recolhe * 2;
        peX = dxQuadril + (atras ? -4 : 1.2);
        peY = -3 - recolhe * 3;
      } else {
        // Ciclo de passada: o pé desenha uma elipse achatada, o joelho
        // acompanha a meio caminho. Simples e suficiente nessa escala.
        const s = Math.sin(fase), c = Math.cos(fase);
        peX = dxQuadril + s * 7 * amp;
        peY = -Math.max(0, c) * 5 * amp;
        // Jarrete pra TRÁS (perna de corço): o joelho recua do eixo
        // quadril-pé. Perna reta, de cano, é perna de boneco.
        joelhoX = dxQuadril + s * 3.5 * amp - 1.5;
        joelhoY = -6 - Math.max(0, c) * 2 * amp;
        /* CONTRAPPOSTO parado. Com `amp = 0` as duas pernas viravam tubos
           verticais idênticos — pose de soldado, o oposto de apelo. O offset
           de quadril sozinho não resolvia: o joelho e o pé é que precisam
           discordar. */
        if (amp < 0.02) {
          joelhoY = atras ? -5.5 : -6.8;
          joelhoX = dxQuadril + (atras ? -2.2 : -1.0);
          peX = dxQuadril + (atras ? -1.2 : 1.2);
        }
      }

      // Coxa grossa, canela fina: espessura constante lê como macarrão.
      const coxa = new Path2D();
      coxa.moveTo(dxQuadril, -13);
      coxa.quadraticCurveTo((dxQuadril + joelhoX) / 2, (joelhoY - 13) / 2 - 2,
        joelhoX, joelhoY);
      const canela = new Path2D();
      canela.moveTo(joelhoX, joelhoY);
      canela.quadraticCurveTo(joelhoX + (peX - joelhoX) * 0.4,
        joelhoY + (peY - joelhoY) * 0.6, peX, peY);

      const corDentro = atras ? pernaEscura : pernaClara;
      // Passada 1: o fio de luz, mesmo traçado 1,6 px mais largo. Só na
      // perna da frente: nas duas viraria um contorno de adesivo.
      if (!atras) {
        ctx.strokeStyle = halo;
        ctx.lineWidth = 5.9; ctx.stroke(coxa);
        ctx.lineWidth = 3.7; ctx.stroke(canela);
      }
      // Passada 2: o membro.
      ctx.strokeStyle = corDentro;
      ctx.lineWidth = 4.8; ctx.stroke(coxa);
      ctx.lineWidth = 2.6; ctx.stroke(canela);

      /* Pé: gota apontando pra frente, não bola. Menos é mais nessa escala.
         E SEM fio de luz: o pé fica sempre no chão, onde a sombra de contato
         já separa o personagem do plano. Com o fio, os dois pés viravam dois
         anéis claros sobrepostos e o resultado lia como um decalque oval sob
         o herói — foi exatamente o que apareceu na primeira captura. */
      /* PATA CLARA. Pé escuro sobre chão escuro some — o personagem
         parecia andar sobre dois palitos. A pata da frente é clara (lê em
         qualquer piso); a de trás fica em meio-tom, senão as duas viram um
         par de faróis. */
      ctx.fillStyle = atras ? misturarHex(cores.meio, cores.escuro, 0.45) : cores.meio;
      ctx.beginPath();
      ctx.ellipse(peX + 1.2, peY - 0.2, 3.4, 1.7, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    };

    // Assimetria em repouso: dois pés em ±3,5, verticais e simétricos, é pose
    // de soldado — o oposto de apelo. O de trás recua, o da frente adianta.
    perna(-5.2, j.faseAndar + Math.PI, true);
    perna(2.4, j.faseAndar, false);
  }

  _corpo(ctx, j, cores, tema, pose = {}) {
    // ±0,5 px é sub-pixel a 1x, ou seja, o personagem parado era uma estátua.
    const respiro = Math.sin(this.respiro * 1.9) * 1.2;

    // Tronco: gota invertida, ombros estreitos, quadril arredondado.
    //
    // O gradiente vai de BRANCO puro no alto até a cor de sombra embaixo, e
    // não de `claro` a `meio` como antes: com pouca diferença entre as duas
    // pontas o corpo virava um borrão cinza sem volume — parecia marshmallow.
    // A faixa larga de valor é o que dá forma de corpo a uma silhueta chapada.
    /* CINTURA. O tronco tinha meia-largura ~7,4 no MEIO da altura contra 9,5
       da cabeça: duas formas de largura parecida empilhadas, tocando-se
       justamente nos pontos mais largos das duas — a definição literal de
       boneco de neve. Sem pinça não existe RITMO (grosso→fino→grosso), e é o
       ritmo que faz uma forma parecer viva.

       Peito 5,6 · cintura 3,9 · quadril 5,2 → peito 11,2 contra cabeça 21,
       razão 0,53, que é a faixa do Ori. E o topo desceu de −30 pra −27, o que
       abre uma fresta que o olho lê como pescoço. */
    /* ESTRUTURA DE VALOR. O topo do tronco era `#ffffff` — o mesmo branco
       puro do miolo da cabeça. Com dois brancos iguais encostados, cabeça e
       torso viram uma mancha só e o olho não tem onde pousar: um personagem
       precisa de UM ponto mais claro, e esse ponto é o rosto. Aqui o tronco
       começa em `claro` e cai até `sombra`, o que deixa três zonas de valor
       no corpo — rosto (mais claro), torso (médio), membros (escuro) — em
       vez de uma rampa contínua sem hierarquia. */
    const g = ctx.createLinearGradient(0, -28, 0, -8);
    g.addColorStop(0, cores.claro);
    g.addColorStop(0.42, misturarHex(cores.claro, cores.meio, 0.55));
    g.addColorStop(1, cores.sombra);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -27 - respiro);
    ctx.bezierCurveTo(-2.4, -27, -5.6, -25.5, -5.6, -22);   // ombro
    ctx.bezierCurveTo(-5.6, -19, -3.9, -18.5, -3.9, -17);   // cintura
    ctx.bezierCurveTo(-3.9, -14.5, -5.2, -13, -5.2, -11);   // quadril
    ctx.bezierCurveTo(-4.4, -8.6, 4.4, -8.6, 5.2, -11);
    ctx.bezierCurveTo(5.2, -13, 3.9, -14.5, 3.9, -17);
    ctx.bezierCurveTo(3.9, -18.5, 5.6, -19, 5.6, -22);
    ctx.bezierCurveTo(5.6, -25.5, 2.4, -27, 0, -27 - respiro);
    ctx.closePath();
    ctx.fill();

    /* Luz de borda: era `#ffffff` a 0,5 num corpo QUE JÁ É BRANCO — pintava
       branco sobre branco e não fazia nada. Na cor da luz da área ela vira
       rebote do ambiente, integra o personagem à cena, e ainda muda de cor
       quando o mundo restaura. */
    /* A luz de borda continuava traçada sobre a silhueta ANTIGA: com a pinça
       nova, a borda do tronco na cintura está em x = −3,9, e esta curva
       passava por −5,6. Sobrava ~1,7 px de linha dourada boiando no vazio ao
       lado do corpo — a coisa mais saturada do personagem, no lado da sombra,
       lendo como alça ou bug de render. Redesenhada sobre os pontos reais,
       mais fina, com menos croma e bem menos alfa. */
    ctx.save();
    ctx.strokeStyle = rgba(misturarHex(tema.luz, '#ffffff', 0.55), 0.32);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-5.2, -11.2);
    ctx.bezierCurveTo(-4.6, -15.5, -4.0, -17.5, -4.0, -19);
    ctx.bezierCurveTo(-4.4, -23, -3.2, -26.2, 0, -27 - respiro);
    ctx.stroke();
    // Aresta escura do lado de dentro — o "core shadow" que faz a forma virar.
    ctx.strokeStyle = rgba(cores.escuro, 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(5.2, -11.5);
    ctx.bezierCurveTo(4.4, -18, 4.8, -25, 1.6, -26.6);
    ctx.stroke();
    ctx.restore();

    this._faixa(ctx, j, cores, respiro);

    // Sombra projetada da cabeça no peito: separa cabeça de corpo na hora.
    ctx.save();
    ctx.strokeStyle = rgba(cores.escuro, 0.3);
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3.8, -26);
    ctx.quadraticCurveTo(0, -24.2, 3.8, -26);
    ctx.stroke();
    ctx.restore();

    /* GOLA DE FOLHAS no pescoço. A junção cabeça-tronco era uma linha limpa
       entre dois brancos — exatamente a leitura de máscara apoiada num corpo.
       Três folhas viradas pra baixo quebram essa linha, e esverdeiam conforme
       o mundo volta (a mesma `floracao` das nervuras). */
    {
      const verde = misturarHex(cores.claro, FOLHA_VIVA, 0.4 + this.floracao * 0.4);
      const contorno = rgba(cores.escuro, 0.4);
      this._folhinha(ctx, -4.6, -26.4, 2.2, 0.9, misturarHex(verde, cores.sombra, 0.35), contorno);
      this._folhinha(ctx, -1.2, -25.8, 1.75, 1, verde, contorno);
      this._folhinha(ctx, 2.6, -25.9, 1.2, 0.95, verde, contorno);
    }

    // Marcas de nervura de folha — o medidor de restauração vestido no corpo.
    const f = this.floracao;
    if (f > 0.02) {
      ctx.save();
      ctx.globalAlpha = 0.25 + f * 0.75;
      ctx.strokeStyle = cores.marca;
      ctx.lineWidth = 1;
      ctx.lineCap = 'round';
      // Nervura central.
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(0, -13);
      ctx.stroke();
      // Nervuras laterais, abrindo de baixo pra cima conforme floresce.
      const pares = Math.round(lerp(1, 4, f));
      for (let i = 0; i < pares; i++) {
        const y = -15 - i * 3.4;
        const largura = lerp(1.5, 4.2, f) * (1 - i * 0.13);
        for (const lado of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.quadraticCurveTo(lado * largura * 0.7, y - 0.4, lado * largura, y - 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  /**
   * A faixa de cintura — a marca de assinatura do Guardião.
   *
   * Três coisas de uma vez, e é por isso que ela paga o custo:
   *   - é a única cor QUENTE do personagem e da cena;
   *   - cai exatamente na cintura, onde o torso claro encontra as pernas
   *     escuras, e transforma um degradê difuso numa divisão nítida;
   *   - a ponta solta pende de um lado só, o que dá ao personagem uma
   *     assimetria fixa: ele passa a ter um "lado" reconhecível, coisa que
   *     uma silhueta espelhada nunca tem.
   *
   * A ponta atrasa em relação ao corpo (mesma ideia da cauda, sem o custo de
   * um sistema de molas): balança com a corrida e sobe na queda.
   */
  _faixa(ctx, j, cores, respiro) {
    const yC = -14.4 + respiro * 0.25;
    ctx.save();

    /* Ponta solta, de um lado só, DESENHADA PRIMEIRO pra passar por trás da
       banda. O atraso vem da velocidade horizontal e da vertical: correndo
       ela fica pra trás, caindo ela sobe. */
    const arrasto = clamp(-j.vx / 240, -1.2, 1.2);
    const sobe = clamp(j.vy / 700, -0.9, 0.9);
    const bal = Math.sin(this.respiro * 2.4) * 0.5 + Math.sin(j.faseAndar) * 0.9;
    const px = -4.1 + arrasto * 3.4 + bal * 0.7;
    const py = yC + 7.2 - sobe * 3.4;
    ctx.fillStyle = cores.ambarFundo;
    ctx.beginPath();
    ctx.moveTo(-4.2, yC - 0.6);
    ctx.quadraticCurveTo(px + 1.6, yC + 3.2, px, py);
    ctx.quadraticCurveTo(px + 2.6, yC + 3.4, -2.4, yC + 1.4);
    ctx.closePath();
    ctx.fill();

    // Banda: uma fita estreita atravessando o quadril, levemente inclinada.
    // Reta demais lê como cinto de segurança; a inclinação é o que faz pano.
    ctx.fillStyle = cores.ambar;
    ctx.beginPath();
    ctx.moveTo(-4.4, yC - 1.3);
    ctx.quadraticCurveTo(0, yC + 0.4, 4.4, yC - 2.2);
    ctx.lineTo(4.4, yC + 0.2);
    ctx.quadraticCurveTo(0, yC + 2.8, -4.4, yC + 1.2);
    ctx.closePath();
    ctx.fill();

    // Aresta escura embaixo: sem ela a faixa lê como adesivo, não como pano.
    ctx.strokeStyle = rgba(cores.ambarFundo, 0.8);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-4.4, yC + 1.2);
    ctx.quadraticCurveTo(0, yC + 2.8, 4.4, yC + 0.2);
    ctx.stroke();

    ctx.restore();
  }

  _bracos(ctx, j, cores, pose = {}) {
    const atacando = j.ataqueRestante > 0;
    const t = atacando ? 1 - j.ataqueRestante / 0.22 : 0;
    const balanco = (j.noChao ? Math.sin(j.faseAndar + Math.PI) * 3 : -2)
      + (pose.bracos ?? 0) * 3.5;

    ctx.lineCap = 'round';
    ctx.lineWidth = 2.8;

    /* Os braços iam de (±5,−25) a (±7,−16), e a borda do tronco naquela
       altura é ±5,6: estavam desenhados DENTRO da silhueta do corpo e na cor
       do corpo. Por isso o personagem parecia não ter braços — e por isso a
       cauda era lida como braço. Precisa sobrar membro pra FORA da silhueta,
       e escuro. */
    const bracoClaro = misturarHex(cores.sombra, cores.escuro, 0.5);
    const bracoEscuro = misturarHex(cores.sombra, cores.escuro, 0.72);
    ctx.lineWidth = 1.8;

    // Braço de trás.
    ctx.strokeStyle = bracoEscuro;
    ctx.beginPath();
    ctx.moveTo(-5.5, -26.5);
    ctx.quadraticCurveTo(-10, -22 + balanco * 0.3, -10.5, -18 + balanco * 0.4);
    ctx.stroke();
    // Mão: um ponto em meio-tom no fim do braço. Sem ela o braço escuro
    // termina no vazio e lê como risco, não como membro.
    ctx.fillStyle = misturarHex(cores.meio, cores.escuro, 0.45);
    ctx.beginPath();
    ctx.arc(-10.5, -18 + balanco * 0.4, 1.3, 0, TAU);
    ctx.fill();

    // Braço da frente — durante o ataque acompanha o arco do golpe.
    ctx.strokeStyle = bracoClaro;
    ctx.beginPath();
    if (atacando) {
      // Antecipação (recuo) nos primeiros 22%, depois o golpe.
      const ang = t < 0.22
        ? lerp(-0.4, -1.25, easeOutQuad(t / 0.22))
        : lerp(-1.25, 1.05, easeOutCubic((t - 0.22) / 0.78));
      ctx.save();
      ctx.translate(5, -24);
      ctx.rotate(ang);
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(1.5, 5, 1, 10);
      ctx.stroke();
      ctx.fillStyle = cores.meio;
      ctx.beginPath();
      ctx.arc(1, 10, 1.45, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.moveTo(5.5, -26.5);
      ctx.quadraticCurveTo(10, -22 - balanco * 0.3, 10.5, -18 - balanco * 0.4);
      ctx.stroke();
      ctx.fillStyle = cores.meio;
      ctx.beginPath();
      ctx.arc(10.5, -18 - balanco * 0.4, 1.45, 0, TAU);
      ctx.fill();
    }
  }

  _cabeca(ctx, j, cores, tema, pose = {}) {
    // Em CONTRAFASE com o tronco: a cabeça atrasando o corpo é o que dá peso.
    const flutuar = Math.sin(this.respiro * 1.9 + Math.PI * 0.65) * 0.9;
    const cy = CY_CABECA + flutuar + (pose.cabecaY ?? 0);
    const cxOff = pose.cabecaX ?? 0;

    ctx.save();
    ctx.translate(cxOff, 0);
    this._orelhas(ctx, cy, cores);

    /* CRÂNIO EM GOTA INVERTIDA.
       Media 19 × 18,5 — um círculo. Círculo com dois ovais escuros no meio é
       emoji fantasma: não sobra expressão possível, e a forma não diz nem pra
       que lado a criatura está olhando. Aqui o alto é largo (10,5 de
       meia-largura em cy−4) e o queixo afina pra 4,5 em cy+8, empurrado 2 pra
       FRENTE — vira crânio grande com focinho curto, e a direção do olhar sai
       de graça da silhueta. */
    /* O miolo do degradê era `#ffffff` puro: sob um feixe de luz o rosto
       estourava e os olhos boiavam num borrão branco. Um branco já tingido
       segura a forma mesmo com o bloom por cima. */
    const g = ctx.createRadialGradient(-2, cy - 4, 1, 0, cy, RAIO_CABECA * 1.5);
    g.addColorStop(0, misturarHex('#ffffff', cores.claro, 0.4));
    g.addColorStop(0.5, cores.claro);
    g.addColorStop(1, cores.meio);
    ctx.fillStyle = g;
    /* FOCINHO E TUFOS. A gota sozinha, com dois olhos, era uma máscara. Um
       focinho curto à frente (com nariz) e dois tufos de pelo apontando pra
       trás no queixo transformam o contorno em cara de bicho — e a direção
       do olhar sai ainda mais clara da silhueta. */
    ctx.beginPath();
    ctx.moveTo(-8.4, cy - 3.2);
    ctx.bezierCurveTo(-8.4, cy - 10, 8.0, cy - 10.2, 8.7, cy - 3.6);    // crânio
    ctx.bezierCurveTo(9.3, cy - 1.8, 11.4, cy - 0.2, 11.3, cy + 1.6);   // ponte do focinho
    ctx.bezierCurveTo(11.2, cy + 3.2, 9.6, cy + 4.0, 8.3, cy + 4.2);    // ponta
    ctx.bezierCurveTo(7.2, cy + 6.0, 5.0, cy + 7.5, 2.6, cy + 7.5);     // queixo
    ctx.bezierCurveTo(0.2, cy + 7.5, -2.6, cy + 6.8, -4.1, cy + 5.8);   // mandíbula
    ctx.lineTo(-7.4, cy + 7.6);                                          // tufo 1
    ctx.lineTo(-6.3, cy + 4.7);
    ctx.lineTo(-9.4, cy + 5.0);                                          // tufo 2
    ctx.bezierCurveTo(-8.7, cy + 2.4, -8.4, cy + 0.6, -8.4, cy - 3.2);  // nuca
    ctx.closePath();
    ctx.fill();

    // Nariz: o ponto mais escuro do rosto depois dos olhos.
    ctx.fillStyle = misturarHex(cores.escuro, '#000000', 0.2);
    ctx.beginPath();
    ctx.ellipse(10.5, cy + 1.0, 1.2, 0.9, 0.3, 0, TAU);
    ctx.fill();

    // Sombra própria sob a nuca: é a aresta escura que faz a bola virar
    // volume. Sem nenhuma, o degradê sozinho lê como airbrush.
    ctx.save();
    ctx.strokeStyle = rgba(cores.escuro, 0.22);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7.7, cy - 1.6);
    ctx.quadraticCurveTo(-6.9, cy + 3.2, -4, cy + 5.1);
    ctx.stroke();
    ctx.restore();

    this._olhos(ctx, cy, cores, j);
    ctx.restore();
  }

  _orelhas(ctx, cy, cores) {
    // Duas orelhas longas, varridas pra trás, ABERTAS EM V. A de trás é mais
    // escura e menor — dá volume sem precisar de sombreado.
    //
    // Sobre o ângulo, que já saiu errado uma vez: o desenho olha para +x, e
    // uma rotação θ leva o eixo local +y (onde a orelha é traçada) para
    // (−sen θ, cos θ). Para a orelha subir e ir para TRÁS é preciso
    // −sen θ < 0 e cos θ < 0, ou seja θ entre π/2 e π. Com θ ≈ −2,05 as duas
    // apontavam para a FRENTE e, por ficarem quase no mesmo ângulo, se
    // fundiam numa lâmina só.
    // Ângulos BEM separados. Com 2,12 e 2,62 as duas se sobrepunham quase
    // inteiras e o resultado lia como uma lâmina só com dois tons — o
    // personagem parecia ter um chifre, não orelhas. A separação precisa ser
    // grande o bastante pra sobreviver a 44 px de altura na tela.
    /* 1,92 e 2,78 davam 20° e 69° acima da horizontal: um leque de 49°, ou
       seja uma pá deitada e uma antena em pé — não um PAR. Um par de
       apêndices só lê como par quando são quase paralelos; o que separa os
       dois é VALOR e profundidade, não ângulo. (A versão anterior a essa
       tinha o problema oposto e se fundia numa lâmina só; a correção foi na
       direção errada.) 2,30 e 2,55 = 42° e 56°, leque de 14°. */
    /* Segunda tentativa. Com [2.30, 2.55] o leque fechou pra 14°, mas ninguém
       checou onde as PONTAS caíam: a 2,73 px uma da outra, com bases a 7,9 px
       — um V que FECHA, ou seja, uma peça só com um entalhe. Um par lê como
       par quando as pontas ficam pelo menos tão separadas quanto as bases.
       Mesmo ângulo pras duas e comprimentos diferentes resolve, e de quebra
       encurta a orelha, que tinha metade do tamanho do corpo. */
    /* Terceira volta, e esta muda a natureza delas: a 2,34 (44° acima da
       horizontal) duas orelhas estreitas e claras liam como os CHIFRES do
       Cavaleiro do Hollow Knight. Agora são FOLHAS: largas na barriga,
       deitadas pra trás e com nervura, varridas como no Ori. A barriga da
       folha puxa a ponta pra cima, então o eixo fica baixo (1,8 ≈ 13°; a de
       trás um pouco mais erguida pra o par não se fundir): o que se VÊ fica
       em torno de 25°. */
    const BASE_ANG = [1.8, 2.2];
    for (let i = 1; i >= 0; i--) {
      const o = this.orelhas[i];
      const atras = i === 1;
      const comprimento = atras ? 16 : 19.5;
      const largura = atras ? 3.8 : 5;
      ctx.save();
      // Bases afastadas na horizontal também, não só no ângulo: é o que dá o
      // "V" visto de três quartos em vez de duas linhas saindo do mesmo ponto.
      // A separação vem das bases e da altura, não do ângulo.
      ctx.translate(atras ? -7.5 : 0.5, cy - (atras ? 6 : 7.5));
      // `ang` soma em θ (ver a convenção em `_passoOrelhas`).
      // A orelha de trás varre um pouco MAIS que a da frente: a diferença de
      // amplitude é o que faz o par parecer dois apêndices independentes em
      // vez de uma peça rígida girando.
      ctx.rotate(BASE_ANG[i] + o.ang * (atras ? 1.15 : 1));
      // A de trás era `cores.sombra` — cinza médio, claro demais: lia como
      // um SEGUNDO objeto brigando com a da frente em vez de profundidade.
      ctx.fillStyle = atras
        ? misturarHex(cores.sombra, cores.escuro, 0.62)
        : misturarHex(cores.claro, FOLHA_VIVA, 0.1 + this.floracao * 0.15);
      ctx.beginPath();
      ctx.moveTo(-largura * 0.5, 0);
      // Barriga de um lado e ponta CAÍDA: com os controles quase alinhados a
      // orelha saía reta e lia como lâmina de faca.
      ctx.bezierCurveTo(
        -largura, comprimento * 0.45,
        -largura * 0.9, comprimento * 0.88,
        -largura * 0.6, comprimento
      );
      /* Volta pela aresta EXTERNA, e a da frente traz um ENTALHE a ~62% do
         comprimento — uma mordida velha que nunca fechou.

         Está no contorno de propósito. A primeira versão cortava com
         `destination-out`, que não recorta a orelha: recorta o CANVAS, ou
         seja, abriria um buraco na floresta atrás dela. Entalhe é forma, e
         forma se resolve no traçado.

         É pequeno: não muda a silhueta de longe, mas de perto é a diferença
         entre uma forma gerada e uma forma que viveu alguma coisa — e, junto
         com a ponta da faixa, dá ao Guardião uma assimetria que sobrevive ao
         espelhamento da direção. */
      ctx.quadraticCurveTo(largura * 0.55, comprimento * 0.86,
        largura * 0.74, comprimento * 0.70);
      if (!atras) {
        ctx.lineTo(largura * 0.12, comprimento * 0.645);
        ctx.lineTo(largura * 0.80, comprimento * 0.56);
      }
      ctx.quadraticCurveTo(largura * 0.92, comprimento * 0.30, largura * 0.5, 0);
      ctx.closePath();
      ctx.fill();
      /* NERVURA no lugar do interior escuro. A mancha escura dentro de uma
         orelha estreita era o que fazia dela uma lâmina; a nervura (central
         e dois pares de laterais) faz dela uma folha, e acende com a
         restauração junto com as marcas do corpo. */
      if (!atras) {
        ctx.strokeStyle = rgba(misturarHex(cores.marca, cores.sombra, 0.35), 0.45 + this.floracao * 0.45);
        ctx.lineWidth = 0.75;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, comprimento * 0.06);
        ctx.quadraticCurveTo(-largura * 0.16, comprimento * 0.5, -largura * 0.5, comprimento * 0.9);
        for (const v of [0.34, 0.58]) {
          const y = comprimento * v, x = -largura * 0.16 * v * 1.6;
          ctx.moveTo(x, y);
          ctx.lineTo(x - largura * 0.42, y + comprimento * 0.08);
          ctx.moveTo(x, y);
          ctx.lineTo(x + largura * 0.36, y + comprimento * 0.06);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _olhos(ctx, cy, cores, j) {
    // Olhos grandes e escuros com um ponto de luz — é o traço que mais
    // carrega expressão, e o que mais lembra o Ori. Ficam adiantados na
    // direção do olhar.
    const abertura = this.piscar > 0 ? 0.12
      : j.estado === ESTADOS.ATORDOADO ? 0.35
      : j.estado === ESTADOS.MORTO ? 0.06
      : j.estado === ESTADOS.INVESTIDA ? 0.72   // semicerrados na velocidade
      : 1;

    /* Os olhos estavam no MEIO EXATO da cabeça (cy − 0,5), redondos e com
       rotação de 3°: as três coisas que, somadas, produzem exatamente uma
       expressão — nenhuma. Sobem pro terço superior, ganham inclinação de
       verdade e o de trás encolhe bem mais: diferença grande de tamanho é o
       que vende três-quartos. */
    const CY_OLHO = cy - 2.1;
    /* Olho escuro com um fundo de VERDE (não o vazio preto da máscara) e um
       pouco menor que antes: com o focinho, o rosto não precisa ser só olho. */
    const corOlho = misturarHex(cores.escuro, cores.marca, 0.16);
    const olho = (dx, escala, giro) => {
      ctx.fillStyle = corOlho;
      ctx.beginPath();
      ctx.ellipse(dx, CY_OLHO, 2.7 * escala, 4.0 * escala * abertura, giro, 0, TAU);
      ctx.fill();
      if (abertura > 0.5 && escala > 0.8) {
        // Reflexo grande em cima e um menor embaixo: olho molhado, vivo.
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(dx + 0.9, CY_OLHO - 0.6, 0.75, 0.85, 0, 0, TAU);
        ctx.fill();
        ctx.globalAlpha *= 0.6;
        ctx.beginPath();
        ctx.arc(dx - 0.7, CY_OLHO + 1.6, 0.4, 0, TAU);
        ctx.fill();
        ctx.globalAlpha /= 0.6;
      }
    };

    // O VÃO entre as duas amêndoas é metade do reconhecimento do rosto: sem
    // ele os dois viram uma máscara escura só, ainda mais com a sobrancelha
    // logo acima.
    olho(-2.6, 0.64, 0.22);   // olho de trás: bem menor, dá perspectiva de 3/4
    olho(3.4, 1, -0.30);

    /* SOBRANCELHA. Uma massa escura acompanhando o topo dos dois olhos. É a
       mudança de uma linha que tira o rosto de "vazio" e põe um olhar nele —
       sem ela não existe emoção possível num rosto de 19 px. */
    if (abertura > 0.35) {
      ctx.save();
      ctx.strokeStyle = rgba(cores.escuro, 0.55);
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4.6, CY_OLHO - 2.7);
      ctx.quadraticCurveTo(0, CY_OLHO - 4.5, 5.2, CY_OLHO - 3.1);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * O CANTO — a onda que restaura.
   *
   * Existia só no passe emissivo. O passe emissivo é multiplicado por
   * `brilhoBloom`, que numa área poluída vale 0.22: a habilidade central do
   * jogo, a que dá nome à mecânica inteira, saía com ~9% de alfa espalhados
   * num borrão e literalmente não aparecia na tela. Aqui ela é desenhada na
   * CENA, e o emissivo continua existindo só para o glow por cima.
   *
   * O anel não é um círculo perfeito: oito lóbulos lentos deformam o raio, e
   * é isso que faz a onda ler como coisa viva em vez de efeito de shader.
   */
  _canto(ctx, j, tema) {
    if (j.cantoRestante <= 0) return;
    const p = clamp01(j.progressoCanto);
    const raio = easeOutCubic(p) * j.raioCanto;
    const forca = Math.sin(p * Math.PI);
    const cx = j.centroX, cy = j.centroY;

    const anel = (r, larg, alfa, cor) => {
      if (r <= 1 || alfa <= 0.004) return;
      ctx.beginPath();
      const N = 44;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU;
        const rr = r * (1 + 0.045 * Math.sin(a * 8 + this.respiro * 1.4)
          + 0.03 * Math.sin(a * 3 - this.respiro));
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(cor, alfa);
      ctx.lineWidth = larg;
      ctx.lineJoin = 'round';
      ctx.stroke();
    };

    ctx.save();
    // Miolo lavado: o que a onda já alcançou fica um tom mais claro. É a
    // leitura de "isto aqui já foi tocado", e some junto com a onda.
    const g = ctx.createRadialGradient(cx, cy, raio * 0.2, cx, cy, raio);
    g.addColorStop(0, rgba(tema.crista, 0));
    g.addColorStop(0.72, rgba(tema.crista, forca * 0.05));
    g.addColorStop(1, rgba(tema.crista, forca * 0.16));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, raio, 0, TAU);
    ctx.fill();

    anel(raio, lerp(9, 2, p), forca * 0.85, misturarHex('#ffffff', tema.crista, 0.35));
    anel(raio * 0.82, lerp(5, 1.2, p), forca * 0.4, tema.crista);
    anel(raio * 0.6, lerp(3, 0.8, p), forca * 0.2, tema.crista);
    ctx.restore();
  }

  /**
   * O CRESCENTE do golpe, em coordenadas locais (origem no eixo do arco, já
   * espelhado pela direção). Grossa no meio e afinando pras duas pontas: é o
   * afilamento que faz ler como um corte varrendo o ar. Um `arc()` com
   * `lineWidth` constante — que era o que havia aqui — tem espessura igual do
   * começo ao fim e lê como um pedaço de aro.
   *
   * @param {number} k     0..1, progresso do golpe
   * @param {number} escala engrossa/afina o crescente inteiro
   */
  _crescente(ctx, k, escala = 1) {
    const ang0 = lerp(-1.85, -1.0, k);
    const ang1 = lerp(-1.15, 1.6, k);
    const rMed = lerp(20, 31, k);
    const esp = lerp(12, 4, k) * escala;
    const N = 16;

    ctx.beginPath();
    for (let i = 0; i <= N; i++) {          // borda de fora, ida
      const u = i / N;
      const ang = lerp(ang0, ang1, u);
      const r = rMed + esp * 0.5 * Math.sin(u * Math.PI) ** 0.6;
      const x = Math.cos(ang) * r, y = Math.sin(ang) * r;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let i = N; i >= 0; i--) {          // borda de dentro, volta
      const u = i / N;
      const ang = lerp(ang0, ang1, u);
      const r = rMed - esp * 0.5 * Math.sin(u * Math.PI) ** 0.6;
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    return { ang0, ang1, rMed, esp };
  }

  _ataque(ctx, j, tema) {
    if (j.ataqueRestante <= 0) return;
    const t = 1 - j.ataqueRestante / 0.22;
    if (t < 0.18) return;   // antecipação: nada visível ainda
    const k = (t - 0.18) / 0.82;
    const a = Math.sin(clamp01(k) * Math.PI);

    ctx.save();
    ctx.translate(j.centroX + j.direcao * 20, j.centroY - 4);
    ctx.scale(j.direcao, 1);

    // 1 · esteira: dois crescentes maiores e apagados, atrasados no tempo.
    //     É o que dá VELOCIDADE ao golpe — sem eles o corte aparece e some
    //     no mesmo lugar, e o olho não vê movimento nenhum.
    ctx.fillStyle = misturarHex(tema.crista, tema.luz, 0.4);
    for (const [atraso, alfa, esc] of [[0.20, 0.16, 1.5], [0.10, 0.26, 1.2]]) {
      const kk = k - atraso;
      if (kk <= 0) continue;
      ctx.globalAlpha = a * alfa;
      this._crescente(ctx, kk, esc);
      ctx.fill();
    }

    // 2 · o corte: massa clara com a borda de fora acesa.
    ctx.globalAlpha = a * 0.95;
    const g = ctx.createLinearGradient(0, -30, 0, 30);
    g.addColorStop(0, misturarHex('#ffffff', tema.crista, 0.15));
    g.addColorStop(1, misturarHex(tema.crista, tema.luz, 0.55));
    ctx.fillStyle = g;
    const c = this._crescente(ctx, k);
    ctx.fill();
    /* Contorno escuro fino: sobre céu claro ou dentro de um feixe de luz o
       corte claro sumia no fundo claro. Com a borda, lê em qualquer sala. */
    ctx.strokeStyle = rgba(misturarHex(tema.ceuTopo, '#000000', 0.3), 0.42);
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Folhas arrancadas pelo corte, soltando da borda de fora: o golpe do
    // Guardião é vento de mata, não lâmina.
    if (k > 0.25) {
      const cor = misturarHex(tema.crista, '#ffffff', 0.25);
      for (const [u, dr, giro] of [[0.35, 4, 0.6], [0.62, 7, -0.4], [0.86, 5, 1.1]]) {
        const ang = lerp(c.ang0, c.ang1, u) - (k - 0.25) * 0.5;
        const r = c.rMed + c.esp * 0.5 + dr * (0.5 + k);
        this._folhinha(ctx, Math.cos(ang) * r, Math.sin(ang) * r, ang + Math.PI / 2 + giro * k, 0.8, cor);
      }
    }

    ctx.globalAlpha = a;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, c.rMed + c.esp * 0.42, c.ang0 + 0.12, c.ang1 - 0.12);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------------------------------------------------------------------
     PASSE EMISSIVO — o personagem é a lanterna do jogo.
     --------------------------------------------------------------------- */

  desenharLuz(ctx, j, tema) {
    if (!j.visivel) return;
    const cy = j.pesY + CY_CABECA;

    // 1. Halo grande e fraco: é o que ILUMINA A CENA em volta dele. Sem
    //    isso, andar num lugar escuro não muda nada e o mundo parece um
    //    quadro de fundo, não um lugar em que se está.
    /* O halo caiu de 0,34 para 0,24 e o núcleo de 0,55 para 0,40 quando a
       paleta subiu de valor: com `luz` mais clara e `brilhoBloom` maior, o
       herói estourava numa bola branca e a própria silhueta dele — que é o
       que o jogador precisa ler — sumia dentro do próprio brilho. */
    /* O halo é compensado pelo BLOOM da área. Sem isso, numa área restaurada
       (brilhoBloom 0,72 contra 0,34 da poluída) o mesmo alfa vira o dobro de
       luz na tela, e o herói — que já é a coisa mais clara — estoura numa
       bola branca justamente na hora em que o jogador deveria estar vendo o
       mundo voltar a ter cor. */
    const raioBase = lerp(120, 190, this.floracao);
    const compensa = lerp(1, 0.58, clamp01(tema.brilhoBloom ?? 0.3));
    luzRadial(ctx, j.centroX, j.centroY - 6, raioBase, tema.luz,
      (0.24 + this.floracao * 0.2 + j.brilho * 0.25) * compensa);

    /* 2. Núcleo quente e pequeno: mantém o corpo nítido dentro do halo.
       Centrado em −10 com raio 26 ele cobria exatamente a faixa dos joelhos
       aos pés, e lavava de volta pra cinza médio as pernas que `_pernas`
       calcula escuras — o passe de luz desfazendo o trabalho do desenho. */
    luzRadial(ctx, j.centroX, j.centroY - 18, 24, '#ffffff', 0.18 * compensa);

    // 3. Marcas acesas.
    if (this.floracao > 0.05) {
      luzRadial(ctx, j.centroX, j.pesY - 20, 30 * this.floracao,
        tema.crista, this.floracao * 0.65);
    }

    // 4. Ações.
    if (j.ataqueRestante > 0) {
      const t = 1 - j.ataqueRestante / 0.22;
      const a = Math.sin(clamp01(t) * Math.PI);
      // O bloom segue a FORMA do corte, não uma bola no lugar dele: um halo
      // redondo apaga justamente o afilamento que dá leitura ao golpe.
      if (t > 0.18) {
        ctx.save();
        ctx.translate(j.centroX + j.direcao * 20, j.centroY - 4);
        ctx.scale(j.direcao, 1);
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = misturarHex('#ffffff', tema.crista, 0.35);
        this._crescente(ctx, (t - 0.18) / 0.82, 1.35);
        ctx.fill();
        ctx.restore();
      }
      luzRadial(ctx, j.centroX + j.direcao * 26, j.centroY - 4, 30,
        misturarHex('#ffffff', tema.crista, 0.4), a * 0.55);
    }
    if (j.estado === ESTADOS.INVESTIDA) {
      luzRadial(ctx, j.centroX, j.centroY, 52, tema.acento, 0.8);
      for (const r of this.rastro) {
        const a = clamp01(r.t / 0.26);
        luzRadial(ctx, r.x, r.y - 22, 26 * a, tema.luz, a * 0.5);
      }
    }

    // 5. O Canto: onda que se expande junto com o efeito real de restauração.
    if (j.cantoRestante > 0) {
      const p = j.progressoCanto;
      const raio = easeOutCubic(p) * j.raioCanto;
      const forca = Math.sin(p * Math.PI);
      ctx.save();
      ctx.strokeStyle = rgba(tema.crista, forca * 0.9);
      ctx.lineWidth = lerp(10, 1.5, p);
      ctx.beginPath();
      ctx.arc(j.centroX, j.centroY, raio, 0, TAU);
      ctx.stroke();
      ctx.restore();
      luzRadial(ctx, j.centroX, j.centroY, raio * 0.75, tema.acento, forca * 0.6);
    }
  }
}
