// ============ FIREBASE: AUTENTICAÇÃO + SAVES NA NUVEM ============
// Conta de verdade (Firebase Authentication, e-mail/senha) e saves
// persistidos no Firestore — substitui o sistema anterior, que era só um
// separador local por navegador (localStorage, sem verificação real).
// Precisa de firebase-config.js preenchido com as chaves do SEU projeto
// Firebase (ver CONTEXTO-PROJETO.md, seção "Como configurar o Firebase").
import { auth, db } from './firebase-init.js';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  onAuthStateChanged, signOut, sendPasswordResetEmail,
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js';
import {
  doc, getDoc, setDoc, updateDoc, deleteField,
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js';

const painelLogin = document.getElementById('painel-login');
const campoLoginEmail = document.getElementById('campo-login-email');
const campoLoginSenha = document.getElementById('campo-login-senha');
const statusLogin = document.getElementById('status-login');
const footerConta = document.getElementById('footer-conta');

let usuarioAtual = null; // objeto User do Firebase Auth, ou null se deslogado

function tremerPainelLogin() {
  const conteudo = painelLogin.querySelector('.painel-conteudo');
  conteudo.classList.remove('tremer');
  void conteudo.offsetWidth;
  conteudo.classList.add('tremer');
}
function mostrarStatusLogin(mensagem, sucesso) {
  statusLogin.textContent = mensagem;
  statusLogin.classList.add('visivel');
  statusLogin.classList.toggle('painel-status--sucesso', !!sucesso);
}
function abrirGateLogin() {
  painelLogin.classList.add('aberto');
  painelLogin.setAttribute('aria-hidden', 'false');
  campoLoginEmail.focus();
}
function fecharGateLogin() {
  painelLogin.classList.remove('aberto');
  painelLogin.setAttribute('aria-hidden', 'true');
}

function atualizarIndicadorConta() {
  if (!usuarioAtual) {
    footerConta.hidden = true;
    return;
  }
  footerConta.hidden = false;
  footerConta.textContent = '';
  const nomeEl = document.createElement('span');
  nomeEl.className = 'footer-conta-usuario';
  nomeEl.textContent = usuarioAtual.email;
  const botaoSair = document.createElement('button');
  botaoSair.className = 'footer-conta-sair';
  botaoSair.textContent = 'Sair';
  botaoSair.addEventListener('click', () => signOut(auth));
  footerConta.append(nomeEl, botaoSair);
}

// tradução das mensagens de erro mais comuns do Firebase Auth — lista
// completa de códigos em https://firebase.google.com/docs/auth/admin/errors
const ERROS_AUTH = {
  'auth/invalid-email': 'E-mail inválido.',
  'auth/missing-password': 'Preencha a senha.',
  'auth/weak-password': 'Senha fraca — use pelo menos 6 caracteres.',
  'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Tenta Entrar em vez de Criar Conta.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'Não existe conta com esse e-mail. Tenta Criar Conta.',
  'auth/too-many-requests': 'Muitas tentativas seguidas — espera um pouco e tenta de novo.',
  'auth/network-request-failed': 'Falha de rede — confere sua internet e tenta de novo.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Firebase ainda não configurado (firebase-config.js com placeholders).',
};
function mensagemErroAuth(erro) {
  return ERROS_AUTH[erro?.code] || 'Não deu pra completar. Tenta de novo.';
}

// documento Firestore da conta logada — cria com os 3 slots vazios se
// ainda não existir (ex: acabou de criar a conta agora)
async function garantirDocumentoConta(uid) {
  const ref = doc(db, 'usuarios', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, { criadoEm: Date.now(), saves: { 1: null, 2: null, 3: null } });
  }
}

document.getElementById('btn-entrar').addEventListener('click', async () => {
  const email = campoLoginEmail.value.trim();
  const senha = campoLoginSenha.value;
  if (!email || !senha) {
    mostrarStatusLogin('Preencha e-mail e senha.');
    tremerPainelLogin();
    return;
  }
  mostrarStatusLogin('Entrando...');
  try {
    await signInWithEmailAndPassword(auth, email, senha);
  } catch (erro) {
    mostrarStatusLogin(mensagemErroAuth(erro));
    tremerPainelLogin();
    campoLoginSenha.value = '';
    campoLoginSenha.focus();
  }
});

document.getElementById('btn-criar-conta').addEventListener('click', async () => {
  const email = campoLoginEmail.value.trim();
  const senha = campoLoginSenha.value;
  if (!email || !senha) {
    mostrarStatusLogin('Preencha e-mail e senha.');
    tremerPainelLogin();
    return;
  }
  mostrarStatusLogin('Criando conta...');
  try {
    const credencial = await createUserWithEmailAndPassword(auth, email, senha);
    await garantirDocumentoConta(credencial.user.uid);
  } catch (erro) {
    mostrarStatusLogin(mensagemErroAuth(erro));
    tremerPainelLogin();
  }
});

document.getElementById('btn-esqueci-senha').addEventListener('click', async () => {
  const email = campoLoginEmail.value.trim();
  if (!email) {
    mostrarStatusLogin('Digita seu e-mail ali em cima primeiro.');
    tremerPainelLogin();
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    mostrarStatusLogin('Link de redefinição enviado pro seu e-mail.', true);
  } catch (erro) {
    mostrarStatusLogin(mensagemErroAuth(erro));
    tremerPainelLogin();
  }
});

campoLoginSenha.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('btn-entrar').click();
});

// onAuthStateChanged é a fonte da verdade de "tá logado ou não" — dispara
// na carga da página (assim que o SDK restaura a sessão, se houver) e de
// novo a cada login/logout/criação de conta. O painel de login já nasce
// "aberto" no HTML (cobrindo a tela) pra nunca deixar o menu clicável
// antes desse primeiro disparo confirmar o estado real.
onAuthStateChanged(auth, (user) => {
  usuarioAtual = user;
  atualizarIndicadorConta();
  atualizarResumoContinuar();
  if (user) {
    campoLoginSenha.value = '';
    statusLogin.classList.remove('visivel');
    fecharGateLogin();
  } else {
    abrirGateLogin();
  }
});

// Linha de baixo do "Continuar": qual save ele vai abrir (o mais recente da
// conta). Só leitura do próprio documento — o mesmo que o Continuar já lê.
async function atualizarResumoContinuar() {
  const resumo = document.getElementById('resumo-continuar');
  if (!resumo) return;
  // Esconder não basta: o texto da conta anterior ficaria no nó escondido.
  resumo.hidden = true;
  resumo.textContent = '';
  const uid = usuarioAtual?.uid;
  if (!uid) { atualizarBotaoFase2(null); return; }
  const saves = await carregarSavesConta();
  if (usuarioAtual?.uid !== uid) return;
  atualizarBotaoFase2(saves);
  const recente = maisRecenteDe(saves);
  if (!recente) return;
  const partes = [`Save ${recente.slot}`];
  if (recente.empresa) partes.push(recente.empresa);
  if (fase1Completa(recente)) partes.push('Fase 2');
  else if (recente.progresso) partes.push(formatarDinheiroSimples(recente.progresso.dinheiro));
  resumo.textContent = partes.join(', ');
  resumo.hidden = false;
}
function maisRecenteDe(saves) {
  const existentes = [1, 2, 3].map((n) => saves[n]).filter(Boolean);
  if (existentes.length === 0) return null;
  return existentes.sort((a, b) => (b.atualizadoEm || 0) - (a.atualizadoEm || 0))[0];
}
// A Fase 2 é a continuação de um save: só abre depois que a Fase 1 DELE
// terminou (vitória ou colapso). Mesma regra de `fase2/sistemas/save.js`.
function fase1Completa(save) {
  const p = save?.progresso;
  return !!(p && (p.vitoriaAlcancada || p.colapsada));
}
// Código escondido: digitar "guardiao" no menu libera a Fase 2 neste
// navegador, sem terminar a Fase 1 (só o botão da Fase 2; o Continuar segue
// a regra normal). Mesma chave lida por fase2/sistemas/save.js.
const CHAVE_CODIGO_FASE2 = 'parasitas-fase2-codigo';
function fase2PorCodigo() {
  try { return localStorage.getItem(CHAVE_CODIGO_FASE2) === '1'; } catch { return false; }
}
{
  const liberar = () => {
    try { localStorage.setItem(CHAVE_CODIGO_FASE2, '1'); } catch { /* aba anônima */ }
    const sub = document.getElementById('resumo-fase2');
    if (sub) { sub.textContent = 'Fase 2 desbloqueada!'; sub.hidden = false; }
    document.getElementById('btn-fase2')?.setAttribute('aria-disabled', 'false');
    setTimeout(atualizarResumoContinuar, 1500);
  };
  // Teclado: digitar a palavra em qualquer lugar do menu.
  let digitado = '';
  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key.length !== 1) return;
    digitado = (digitado + e.key.toLowerCase()).slice(-8);
    if (digitado === 'guardiao') liberar();
  });
  // Toque (iPad/celular, sem teclado): 5 toques seguidos no título abrem um
  // campo pra digitar o código. `pointerdown` (não `click`): no iPad toque
  // rápido vira zoom de duplo toque e o click some. Campo próprio, não
  // `prompt()`, que o Safari bloqueia em alguns modos.
  const normal = (t) => t.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const abrirCampo = () => {
    if (document.getElementById('campo-codigo')) return;
    const caixa = document.createElement('form');
    caixa.id = 'campo-codigo';
    caixa.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9999;'
      + 'display:flex;gap:8px;padding:14px;background:#15120e;border:1px solid #6b5a3a;border-radius:10px;'
      + 'box-shadow:0 10px 40px rgba(0,0,0,.6)';
    caixa.innerHTML = '<input type="text" autocomplete="off" autocapitalize="off" placeholder="Código"'
      + ' style="font-size:18px;padding:8px 10px;width:170px;border-radius:6px;border:1px solid #6b5a3a;background:#0b0a08;color:#efe8d6">'
      + '<button type="submit" style="font-size:16px;padding:8px 14px;border-radius:6px;border:0;background:#d99a35;color:#15120e;font-weight:700">OK</button>'
      + '<button type="button" aria-label="Fechar" style="font-size:16px;padding:8px 12px;border-radius:6px;border:0;background:#3a3226;color:#efe8d6">✕</button>';
    const campo = caixa.querySelector('input');
    caixa.querySelector('button[type=button]').addEventListener('click', () => caixa.remove());
    caixa.addEventListener('submit', (e) => {
      e.preventDefault();
      if (normal(campo.value) === 'guardiao') { liberar(); caixa.remove(); }
      else { campo.value = ''; campo.placeholder = 'Código errado'; }
    });
    document.body.appendChild(caixa);
    campo.focus();
  };
  let toques = 0, ultimo = 0;
  const titulo = document.querySelector('.titulo');
  if (titulo) {
    titulo.style.touchAction = 'manipulation';
    titulo.style.webkitUserSelect = 'none';
    titulo.style.userSelect = 'none';
    titulo.style.cursor = 'pointer';
    titulo.addEventListener('pointerdown', () => {
      const agora = Date.now();
      toques = agora - ultimo < 1000 ? toques + 1 : 1;
      ultimo = agora;
      if (toques < 5) return;
      toques = 0;
      abrirCampo();
    });
  }
}
// O save mais recente que já pode entrar na Fase 2.
function maisRecenteCompleto(saves) {
  const libera = (s) => fase1Completa(s) || (!!s && fase2PorCodigo());
  return maisRecenteDe(Object.fromEntries([1, 2, 3].map((n) => [n, libera(saves[n]) ? saves[n] : null])));
}
// O botão da Fase 2 diz qual save ele abre, ou o que falta pra liberar.
function atualizarBotaoFase2(saves) {
  const botao = document.getElementById('btn-fase2');
  const sub = document.getElementById('resumo-fase2');
  if (!botao || !sub) return;
  const completo = saves ? maisRecenteCompleto(saves) : null;
  botao.setAttribute('aria-disabled', completo ? 'false' : 'true');
  sub.textContent = completo
    ? [`Save ${completo.slot}`, completo.empresa].filter(Boolean).join(', ')
    : (fase2PorCodigo() ? 'Crie um save para jogar' : 'Termine a Fase 1 de um save para liberar');
  sub.hidden = false;
}
// A cópia da Fase 2 que fica neste navegador (ver fase2/sistemas/save.js).
// Recomeçar ou apagar o slot tem que levá-la junto, senão o save novo
// herdava a Fase 2 do anterior.
function limparFase2Local(uid, slot) {
  try { localStorage.removeItem(`fase2:progresso:${uid}:${slot}`); } catch { /* aba anônima */ }
}
// A ponte de `localStorage` que as duas fases leem. `criadoEm` vai junto
// pra Fase 2 saber se uma cópia local é deste jogo ou de um anterior.
function ativarSave(save) {
  localStorage.setItem('parasitas-save-ativo', JSON.stringify({
    uid: usuarioAtual.uid, slot: save.slot, nomeSave: save.nomeSave,
    jogador: save.jogador, empresa: save.empresa, dificuldade: save.dificuldade,
    criadoEm: save.criadoEm,
  }));
}

// gera partículas de fuligem caindo, densidade contida
const campo = document.getElementById('fuligem');
const total = window.innerWidth < 640 ? 8 : 14;

for (let i = 0; i < total; i++) {
  const p = document.createElement('div');
  p.className = 'particula';
  const dur = 9 + Math.random() * 10;
  const delay = Math.random() * 10;
  const size = 2 + Math.random() * 2;
  p.style.left = Math.random() * 100 + 'vw';
  p.style.width = size + 'px';
  p.style.height = size + 'px';
  p.style.animationDuration = dur + 's';
  p.style.animationDelay = '-' + delay + 's';
  p.style.opacity = (0.15 + Math.random() * 0.25).toFixed(2);
  campo.appendChild(p);
}

const reduzMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// parallax sutil do fundo seguindo o mouse
const bgEl = document.querySelector('.bg');
if (bgEl && !reduzMovimento) {
  let alvoX = 0, alvoY = 0, atualX = 0, atualY = 0;
  window.addEventListener('mousemove', (e) => {
    alvoX = (e.clientX / window.innerWidth - 0.5) * 2;
    alvoY = (e.clientY / window.innerHeight - 0.5) * 2;
  });
  (function animarParallax() {
    atualX += (alvoX - atualX) * 0.04;
    atualY += (alvoY - atualY) * 0.04;
    bgEl.style.backgroundPosition = `calc(50% - ${(atualX * 1.4).toFixed(2)}%) calc(38% - ${(atualY * 1).toFixed(2)}%)`;
    requestAnimationFrame(animarParallax);
  })();
}

// navegação do menu por teclado (setas + Enter/Espaço nativos do botão)
const itensMenu = Array.from(document.querySelectorAll('nav.menu .item'));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  if (document.querySelector('.painel.aberto')) return;
  e.preventDefault();
  const atual = itensMenu.indexOf(document.activeElement);
  let proximo;
  if (atual === -1) {
    proximo = e.key === 'ArrowDown' ? 0 : itensMenu.length - 1;
  } else {
    const delta = e.key === 'ArrowDown' ? 1 : -1;
    proximo = (atual + delta + itensMenu.length) % itensMenu.length;
  }
  itensMenu[proximo].focus();
});

// feedback de clique nos botões do menu
document.querySelectorAll('.item').forEach((botao) => {
  botao.addEventListener('click', () => {
    botao.classList.remove('clicado');
    // força reflow pra permitir reiniciar a animação em cliques seguidos
    void botao.offsetWidth;
    botao.classList.add('clicado');
    setTimeout(() => botao.classList.remove('clicado'), 220);
  });
});

// abrir / fechar painéis (Como Jogar, Créditos)
function abrirPainel(id) {
  const painel = document.getElementById(id);
  if (!painel) return;
  painel.classList.add('aberto');
  painel.setAttribute('aria-hidden', 'false');
}
function fecharPainel(id) {
  const painel = document.getElementById(id);
  if (!painel) return;
  painel.classList.remove('aberto');
  painel.setAttribute('aria-hidden', 'true');
  // No Novo jogo dá pra apagar ou editar saves — o que muda qual é o "mais
  // recente". Sem isto a linha do Continuar seguia mostrando o save antigo.
  if (id === 'painel-novo-jogo') atualizarResumoContinuar();
}

document.getElementById('btn-como-jogar').addEventListener('click', () => {
  setTimeout(() => abrirPainel('painel-como-jogar'), 150);
});
document.getElementById('btn-creditos').addEventListener('click', () => {
  setTimeout(() => abrirPainel('painel-creditos'), 150);
});
document.getElementById('btn-novo-jogo').addEventListener('click', () => {
  setTimeout(() => abrirPainel('painel-novo-jogo'), 150);
});

document.querySelectorAll('.painel-voltar').forEach((botao) => {
  if (!botao.dataset.fechar) return; // "Criar Conta" reaproveita a classe mas não fecha nada
  botao.addEventListener('click', () => fecharPainel(botao.dataset.fechar));
});

// ============ PAINEL NOVO JOGO — saves na nuvem (Firestore) ============
// os 3 slots vivem em usuarios/{uid}.saves.{1,2,3} no Firestore — cada
// slot é gravado/lido individualmente (não o documento inteiro), tanto
// pra ser mais barato de cota gratuita quanto pra nunca sobrescrever os
// outros dois slots sem querer
function dadosVaziosSlot() {
  return { nomeSave: '', jogador: '', empresa: '', dificuldade: 'Iniciante' };
}
function docContaAtual() {
  return usuarioAtual ? doc(db, 'usuarios', usuarioAtual.uid) : null;
}
async function carregarSavesConta() {
  const ref = docContaAtual();
  if (!ref) return { 1: null, 2: null, 3: null };
  const uid = usuarioAtual.uid;
  try {
    const snap = await getDoc(ref);
    // Trocou de conta durante a leitura (saiu de A e entrou em B): o que
    // voltou é de A e não pode aparecer nem ser usado na sessão de B.
    if (usuarioAtual?.uid !== uid) return { 1: null, 2: null, 3: null };
    const dados = snap.data()?.saves || {};
    return { 1: dados[1] || null, 2: dados[2] || null, 3: dados[3] || null };
  } catch {
    return { 1: null, 2: null, 3: null };
  }
}
async function salvarSlotConta(slot, dadosSlot) {
  const ref = docContaAtual();
  if (!ref) return;
  await updateDoc(ref, { [`saves.${slot}`]: dadosSlot });
}
async function apagarSlotConta(slot) {
  const ref = docContaAtual();
  if (!ref) return;
  await updateDoc(ref, { [`saves.${slot}`]: deleteField() });
}
function formatarDinheiroSimples(valor) {
  return 'R$ ' + Math.round(valor || 0).toLocaleString('pt-BR');
}

let savesConta = { 1: null, 2: null, 3: null };
let slotAtual = 1;
let snapshotSlotAtual = null; // config do save no momento em que o slot foi escolhido
let carregandoSaves = false;

const campoNomeSave = document.getElementById('campo-nome-save');
const campoJogador = document.getElementById('campo-nome-jogador');
const campoEmpresa = document.getElementById('campo-nome-empresa');
const statusNovoJogo = document.getElementById('status-novo-jogo');

function atualizarRotulosSlots() {
  document.querySelectorAll('.slot').forEach((botao) => {
    const slot = Number(botao.dataset.slot);
    const salvo = savesConta[slot];
    const sub = botao.querySelector('.slot-sub');
    if (!sub) return;
    if (carregandoSaves) { sub.textContent = 'carregando...'; return; }
    if (!salvo) sub.textContent = 'vazio';
    else if (salvo.progresso) sub.textContent = `${salvo.empresa}, ${formatarDinheiroSimples(salvo.progresso.dinheiro)}`;
    else sub.textContent = salvo.empresa || 'rascunho';
  });
}

function renderSlotAtual() {
  const salvo = savesConta[slotAtual];
  const dados = salvo || dadosVaziosSlot();
  campoNomeSave.value = dados.nomeSave;
  campoJogador.value = dados.jogador;
  campoEmpresa.value = dados.empresa;

  document.querySelectorAll('.dificuldade').forEach((botao) => {
    botao.classList.toggle('dificuldade-ativa', botao.dataset.dificuldade === dados.dificuldade);
  });

  snapshotSlotAtual = salvo
    ? { nomeSave: salvo.nomeSave, jogador: salvo.jogador, empresa: salvo.empresa, dificuldade: salvo.dificuldade }
    : null;

  statusNovoJogo.textContent = '';
  statusNovoJogo.classList.remove('visivel', 'painel-status--sucesso');
  atualizarRotulosSlots();
}

// recarrega os saves da conta atual (da nuvem) e volta pro slot 1 toda
// vez que o painel Novo Jogo abre — evita mostrar dado de outra sessão
// antiga e sempre reflete o estado mais recente (útil se o jogador jogou
// em outro dispositivo)
document.getElementById('btn-novo-jogo').addEventListener('click', async () => {
  slotAtual = 1;
  document.querySelectorAll('.slot').forEach((s) => s.classList.toggle('slot-ativo', Number(s.dataset.slot) === 1));
  carregandoSaves = true;
  atualizarRotulosSlots();
  savesConta = await carregarSavesConta();
  carregandoSaves = false;
  renderSlotAtual();
});

document.querySelectorAll('.slot').forEach((botao) => {
  botao.addEventListener('click', () => {
    slotAtual = Number(botao.dataset.slot);
    document.querySelectorAll('.slot').forEach((s) => s.classList.toggle('slot-ativo', s === botao));
    renderSlotAtual();
  });
});

// os campos NÃO gravam na nuvem a cada tecla digitada (diferente da
// versão local antiga) — isso gastaria a cota gratuita de escrita do
// Firestore muito rápido. Só atualizam o estado em memória; a gravação de
// verdade acontece quando o campo perde o foco (blur) e sempre ao clicar
// Começar, que é a garantia final de que nada fica sem salvar
function valorAtualDoSlot() {
  if (!savesConta[slotAtual]) {
    savesConta[slotAtual] = { slot: slotAtual, ...dadosVaziosSlot(), progresso: null, criadoEm: Date.now() };
  }
  return savesConta[slotAtual];
}
function atualizarCampoSlotEmMemoria(campo, valor) {
  valorAtualDoSlot()[campo] = valor;
  atualizarRotulosSlots();
}
async function persistirSlotAtual() {
  const dadosSlot = savesConta[slotAtual];
  if (!dadosSlot) return;
  dadosSlot.atualizadoEm = Date.now();
  try {
    await salvarSlotConta(slotAtual, dadosSlot);
  } catch {
    mostrarStatus('Não deu pra salvar na nuvem agora — confere sua internet.', false);
  }
}

campoNomeSave.addEventListener('input', () => atualizarCampoSlotEmMemoria('nomeSave', campoNomeSave.value));
campoJogador.addEventListener('input', () => atualizarCampoSlotEmMemoria('jogador', campoJogador.value));
campoEmpresa.addEventListener('input', () => atualizarCampoSlotEmMemoria('empresa', campoEmpresa.value));
[campoNomeSave, campoJogador, campoEmpresa].forEach((campo) => campo.addEventListener('blur', persistirSlotAtual));

document.querySelectorAll('.dificuldade').forEach((botao) => {
  botao.addEventListener('click', () => {
    atualizarCampoSlotEmMemoria('dificuldade', botao.dataset.dificuldade);
    document.querySelectorAll('.dificuldade').forEach((d) => d.classList.toggle('dificuldade-ativa', d === botao));
    persistirSlotAtual();
  });
});

function mostrarStatus(mensagem, sucesso) {
  statusNovoJogo.textContent = mensagem;
  statusNovoJogo.classList.add('visivel');
  statusNovoJogo.classList.toggle('painel-status--sucesso', !!sucesso);
}

document.getElementById('btn-comecar').addEventListener('click', async () => {
  const nomeSave = campoNomeSave.value.trim();
  const jogador = campoJogador.value.trim();
  const empresa = campoEmpresa.value.trim();
  const dificuldade = document.querySelector('.dificuldade-ativa')?.dataset.dificuldade || 'Iniciante';

  if (!nomeSave || !jogador || !empresa) {
    mostrarStatus('Preencha todos os campos antes de começar.', false);
    const conteudo = document.querySelector('#painel-novo-jogo .painel-conteudo');
    conteudo.classList.remove('tremer');
    void conteudo.offsetWidth;
    conteudo.classList.add('tremer');
    return;
  }

  // só continua o progresso salvo se os dados batem com o que já estava
  // naquele slot — mudar nome/empresa/dificuldade conta como recomeçar
  const salvoAnterior = savesConta[slotAtual];
  const mesmaConfiguracao = snapshotSlotAtual
    && snapshotSlotAtual.nomeSave === nomeSave
    && snapshotSlotAtual.jogador === jogador
    && snapshotSlotAtual.empresa === empresa
    && snapshotSlotAtual.dificuldade === dificuldade;
  const continuando = mesmaConfiguracao && salvoAnterior && !!salvoAnterior.progresso;

  // Recomeçar é um jogo NOVO: `criadoEm` novo e sem Fase 2. Continuar
  // carrega a Fase 2 junto — antes ela sumia da nuvem aqui.
  savesConta[slotAtual] = {
    slot: slotAtual, nomeSave, jogador, empresa, dificuldade,
    criadoEm: continuando ? (salvoAnterior.criadoEm ?? null) : Date.now(),
    atualizadoEm: Date.now(),
    progresso: continuando ? salvoAnterior.progresso : null,
    progressoFase2: continuando ? (salvoAnterior.progressoFase2 ?? null) : null,
  };

  mostrarStatus('Salvando na nuvem...', true);
  try {
    await salvarSlotConta(slotAtual, savesConta[slotAtual]);
  } catch {
    mostrarStatus('Não deu pra salvar na nuvem — confere sua internet e tenta de novo.', false);
    return;
  }

  if (!continuando) limparFase2Local(usuarioAtual.uid, slotAtual);
  mostrarStatus(continuando ? 'Continuando de onde você parou...' : 'Save criado! Preparando a Fase 1...', true);
  ativarSave(savesConta[slotAtual]);
  const destino = fase1Completa(savesConta[slotAtual]) ? 'fase2.html' : 'fase1.html';
  setTimeout(() => {
    window.location.href = destino;
  }, 900);
});

// ---- apagar save: primeiro clique arma a confirmação (fica vermelho
// por alguns segundos), segundo clique dentro da janela apaga de
// verdade. Sem confirm() nativo, pra combinar com o resto da UI do jogo. ----
let apagarArmadoSlot = null;
let timerApagarArmado = null;
function desarmarApagar(botao, slot) {
  botao.classList.remove('slot-apagar--confirmando');
  botao.setAttribute('aria-label', `Apagar Save ${slot}`);
  apagarArmadoSlot = null;
}
document.querySelectorAll('.slot-apagar').forEach((botao) => {
  botao.addEventListener('click', async (e) => {
    e.stopPropagation(); // não deixa o clique também selecionar o slot por baixo
    const slot = Number(botao.dataset.slot);

    if (apagarArmadoSlot !== slot) {
      apagarArmadoSlot = slot;
      botao.classList.add('slot-apagar--confirmando');
      botao.setAttribute('aria-label', `Confirmar apagar Save ${slot}`);
      clearTimeout(timerApagarArmado);
      timerApagarArmado = setTimeout(() => desarmarApagar(botao, slot), 4000);
      return;
    }

    clearTimeout(timerApagarArmado);
    desarmarApagar(botao, slot);
    try {
      await apagarSlotConta(slot);
    } catch {
      mostrarStatus('Não deu pra apagar agora — confere sua internet.', false);
      return;
    }
    savesConta[slot] = null;
    limparFase2Local(usuarioAtual.uid, slot);
    if (slot === slotAtual) renderSlotAtual();
    else atualizarRotulosSlots();
    mostrarStatus(`Save ${slot} apagado.`, true);
  });
});

// ---- botão "Continuar": pega o save mais recente da conta logada ----
document.getElementById('btn-continuar').addEventListener('click', async () => {
  if (!usuarioAtual) { abrirGateLogin(); return; }
  const saves = await carregarSavesConta();
  const maisRecente = maisRecenteDe(saves);
  if (!maisRecente) {
    // sem nenhum save ainda: manda pro Novo Jogo em vez de não fazer nada
    document.getElementById('btn-novo-jogo').click();
    setTimeout(() => mostrarStatus('Nenhum save ainda. Crie um para começar.', false), 260);
    return;
  }
  ativarSave(maisRecente);
  // Fase 1 terminada: o save continua na Fase 2.
  window.location.href = fase1Completa(maisRecente) ? 'fase2.html' : 'fase1.html';
});

/* ---------------------------------------------------------------------------
   Fase 2 — o save mais recente que JÁ terminou a Fase 1.
   A Fase 2 lê `parasitas-save-ativo` igual à Fase 1 e guarda o progresso dela
   num campo próprio do mesmo slot (`progressoFase2`): cada save tem a sua.
   Sem nenhum save com a Fase 1 terminada, o botão fica trancado.
--------------------------------------------------------------------------- */
document.getElementById('btn-fase2')?.addEventListener('click', async () => {
  if (!usuarioAtual) { abrirGateLogin(); return; }
  const saves = await carregarSavesConta();
  atualizarBotaoFase2(saves);
  const maisRecente = maisRecenteCompleto(saves);
  if (!maisRecente) return;
  ativarSave(maisRecente);
  window.location.href = 'fase2.html';
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    // exceto o gate de login: não dá pra escapar dele sem entrar
    document.querySelectorAll('.painel.aberto:not(#painel-login)').forEach((p) => fecharPainel(p.id));
  }
});
