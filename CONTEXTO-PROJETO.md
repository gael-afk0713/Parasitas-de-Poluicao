# Parasitas de Poluição — Contexto do Projeto

> Este arquivo existe pra dar contexto completo a uma sessão nova (inclusive
> em outro ambiente/chat) sobre o que é o jogo, o que já foi construído, como
> as coisas foram implementadas e quais as preferências de trabalho do autor.
> Se você é uma instância nova do Claude lendo isso: leia inteiro antes de
> mexer em qualquer arquivo.

## O jogo

Jogo em **HTML/CSS/JS puro**, sem frameworks, pra hospedar no **GitHub
Pages**. Tema: você é o CEO de uma empresa que cresce à custa da natureza
(desmatamento, poluição de rios, fábricas) até a empresa colapsar — a partir
daí o jogador vira o **"Guardião da Natureza"** e precisa restaurar o que foi
destruído. Essa segunda metade **existe**: é um metroidvania 2D em canvas, em
`fase2/` — ver a seção "FASE 2" mais abaixo e `fase2/ARQUITETURA.md`.

## Estrutura de arquivos

```
index.html              tela de menu + painéis (Como Jogar, Créditos, Novo Jogo)
style.css               TODO o CSS do jogo (menu + Fase 1, um arquivo só)
script.js               JS da tela de menu e dos painéis de index.html (type="module")
fase1.html              cena da Fase 1 (grid isométrico + HUD + construção)
fase1.js                JS da Fase 1 (grid, câmera/escala, construção de fábricas) (type="module")
firebase-config.js      chaves do projeto Firebase — vem com PLACEHOLDERS, precisa trocar
                          pelos valores reais (ver "Como configurar o Firebase" no fim deste arquivo)
firebase-init.js        initializeApp/getAuth/getFirestore uma vez, exporta auth/db
firestore.rules         regras de segurança do Firestore — colar manualmente no Console
                          (sem Firebase CLI/deploy configurado neste projeto)
manifest.webmanifest    instalar na tela inicial (Android/PC): nome, cores, ícones
imagens/
  icone/                  ícone do jogo: icone.svg é a FONTE (fábrica âmbar em estêncil
                            com uma folha no lugar da fumaça); os PNGs (180 iOS, 192/512
                            Android, 512 maskable com o desenho em 74%, favicon 32) e o
                            favicon.ico saem dele renderizados no navegador. Os três HTMLs
                            têm o mesmo bloco de <link rel="icon"/apple-touch-icon/manifest>
  fabrica-fundo.png       fundo da tela de menu (gerado com IA)
  mapa-fase1-clareira.jpg fundo original da Fase 1 (floresta + clareira + lagoa), 1024x572
  mapa-fase1-clareira-hd.jpg  mesma imagem, upscale local 2x (Lanczos+sharpen) — é a que
                              está em uso hoje no CSS, pra não ficar borrada em telas grandes
  usina-carvao.png         sprite isométrico da Usina de Carvão, PNG RGBA transparente, 644x740,
                              gerado com IA
  usina-agua.png            sprite da Usina de Água, PNG RGBA transparente, 414x1299 (torre estreita
                              e alta), gerado com IA a partir da descrição escrita pelo Claude
  madeireira.png             sprite da Madeireira, PNG RGBA transparente, 1342x677 (composição bem
                              larga: pilha de toras + galpão + tábuas lado a lado), gerado com IA
  refinaria-petroleo.png     sprite da Refinaria de Petróleo, PNG RGBA transparente, 900x789
                              (quase quadrado — sobe mais do que se espalha no chão), gerado com IA
  usina-eolica.png           sprite da Usina Eólica, PNG RGBA transparente, 474x1327 (torre estreita
                              e alta), gerado com IA
  estacao-tratamento.png     sprite da Estação de Tratamento, PNG RGBA transparente, 996x731 (dois
                              tanques lado a lado), gerado com IA
```

Todos os 6 sprites de construção hoje são PNGs de verdade (gerados com IA a
partir de descrições que o Claude escreveu, no mesmo estilo isométrico —
fundo transparente, sem sombra de chão, sem texto/marca d'água). Os SVGs
desenhados à mão que existiram como placeholder temporário (madeireira,
refinaria, água, eólica, tratamento) foram **removidos** do repositório
depois que a arte final chegou — não ficaram como fallback, pra não haver
dois arquivos por construção confundindo qual está em uso. O pipeline de
sprite/máscara (`criarSprite` em `fase1.js`) continua aceitando `.svg` sem
mudança de código nenhuma, caso alguma construção futura precise de novo de
um placeholder desenhado à mão antes da arte final ficar pronta.

Não existe build step, bundler nem `npm`/`node_modules` — é tudo
`<script>`/`<link>` direto, e o SDK do Firebase é importado via CDN
(gstatic) dentro dos próprios `script.js`/`fase1.js`, que por isso
precisam ser `<script type="module">`. `index.html` e `fase1.html`
carregam o **mesmo** `style.css`.

## Paleta e tipografia (usar em tudo daqui pra frente)

> A regra visual atual, completa e curta, está em **[DESIGN.md](DESIGN.md)**
> (tokens, as duas vozes tipográficas, regras de texto, HUDs, direção de arte
> da Fase 2, movimento). Esta seção guarda o histórico e os detalhes.

```css
--soot:#0b0906;        /* fundo escuro industrial */
--paper:#efe8d6;        /* texto claro principal */
--paper-dim:#9d947f;    /* texto secundário/apagado */
--amber:#d99a35;        /* cor de destaque (CTAs, bordas ativas, glow) */
--amber-dim:#8a5d1f;
--rust:#8a4a2f;          /* usada como "cor de erro/cancelar" no lugar de vermelho puro */
--moss-bright:#8fbf72;   /* usada como "cor de sucesso/confirmar" */
--agua:#5f97a6;          /* acento das construções de categoria "Usina" (água), contraste
                             de propósito com o âmbar/rust do carvão — só usado no sprite/
                             ícone da Usina de Água, a UI/chrome continua toda em âmbar */
--agua-dim:#3f7383;
--patina:#6fae93;        /* verde-pátina: o lado da floresta (botão da Fase 2) */
--fonte-marca:'Big Shoulders Stencil Display', 'Archivo', sans-serif;
--fonte-texto:'Archivo', system-ui, sans-serif;
```

**Identidade "estêncil industrial"** (escolhida pelo autor, aplicada com a
skill Frontend-Design — substitui a dupla Space Grotesk/JetBrains Mono, que
saiu do projeto inteiro):

- **Duas vozes.** O ESTÊNCIL (`--fonte-marca`, Big Shoulders Stencil Display
  800/900) é a empresa falando: o título do menu, o nome da empresa e os
  números grandes do HUD da Fase 1, os preços do catálogo. Ele **some na
  Fase 2** — a empresa caiu. Todo o resto é **Archivo** (`--fonte-texto`,
  eixo de largura 62–125 e peso 400–800; a Fase 2 carrega 300–800), em caixa
  normal, variando o tom pela largura (`font-stretch`): títulos de painel em
  800 a 112% ("papel timbrado"), itens de menu a 92%, a abertura da Fase 2
  em 300 a 125% (leve e largo, o avesso do estêncil).
- **Cor com significado**: âmbar = lucro (CTA principal, dinheiro); pátina
  = floresta. Nada de cor decorativa.
- **Sem chrome genérico**: nada de rótulo em CAIXA ALTA com espaçamento largo
  (eyebrow), fonte mono pra rótulo pequeno, ponto médio (`·`) juntando
  metadados, seta (`→`/`←`) em botão, cantos de "HUD" em moldura. O rótulo
  acima de título (`.painel-rotulo`) só existe quando diz algo que o título
  não diz (a categoria de uma construção, "Fase 1 completa").
- Foco de teclado sempre visível (`outline` de 2px em `--paper`), e o
  secundário (`.painel-voltar`) continua secundário no hover — clareia, não
  vira âmbar.
- Google Fonts linkado no `<head>` dos três HTMLs (menu e Fase 1 com o
  estêncil, Fase 2 só com Archivo).

## O que já está pronto

### `index.html` / `script.js` / `style.css` — Menu principal

- Tela de menu: título "Parasitas / de Poluição" em estêncil enorme no alto
  à esquerda ("de Poluição" na cor do lucro — na empresa, uma coisa é a
  outra), linha de apoio ("Faça a empresa crescer à custa da floresta.
  Quando ela cair, volte para consertar o que destruiu."), menu em Archivo
  caixa normal (**Novo jogo** em âmbar, **Fase 2: o Guardião** em pátina),
  fundo com respiração/parallax sutil pelo mouse e fuligem caindo. O único
  movimento de abertura é cada linha do título entrando como uma passada de
  spray (máscara de borda macia, `@keyframes borrifar`). Flash de power-on,
  raios girando, grão, flicker, moldura de cantos, status "Sistema
  Corporativo Online" e relógio do rodapé **saíram** (eram enfeite genérico
  de "HUD", não diziam nada sobre o jogo).
- **Continuar mostra qual save vai abrir** (linha de baixo, `#resumo-continuar`:
  "Save 2, Nortec Ind., R$ 48.250") — antes ele pegava o mais recente sem
  avisar. `atualizarResumoContinuar()` em `script.js` lê o próprio documento
  da conta no `onAuthStateChanged` (a mesma leitura que o Continuar já fazia)
  e usa `maisRecenteDe()`, o mesmo critério do Continuar e do botão da Fase 2.
- **Bug corrigido, não reintroduzir**: só `.campo input[type="text"]` tinha
  estilo, então os campos de e-mail e senha do login apareciam como barras
  brancas padrão do navegador. A regra agora é `.campo input` (cobre
  text/email/password), com `:-webkit-autofill` tratado.
- **Tela baixa** (celular deitado, notebook com zoom alto): com o título no
  alto, abaixo de ~510 px de altura "Como jogar" e "Créditos" saíam da tela
  sem rolagem (o body é `overflow:hidden`). `@media (max-height:560px)`
  compacta título/itens e deixa o `<main>` rolar; abaixo de 340 px a linha
  de apoio some. Esses blocos vêm DEPOIS do `@media (max-width:640px)` de
  propósito (tela estreita E baixa: o de altura tem que vencer).
- O resumo do Continuar se refaz ao fechar o painel Novo jogo (apagar ou
  editar save muda qual é o "mais recente"), e `carregarSavesConta()` descarta
  a leitura se a conta mudou no meio dela (logout de A + login de B — achado
  teórico do security-reviewer; hoje o próprio SDK já barraria).
- Navegação do menu por teclado (setas + Enter/Espaço nativo dos botões).
- Painel **Como Jogar** — lista estática de regras.
- Painel **Créditos**: Criadores (Gael Schaeppi de Oliveira, Filipe
  Quiroga Cardoso, Marcelo Caleffi Barbosa), Roteiro (Gael, Filipe e
  Marcelo), Imagens (ChatGPT e Gemini), Programação (Claude Code). Vários
  nomes num valor vão em `.creditos-nomes`, um por linha.
- Todos os painéis compartilham o padrão `.painel` / `.painel-conteudo` /
  `.painel-voltar` — abrir/fechar via classe `.aberto`, Escape fecha.
- Há um bloco `@media (prefers-reduced-motion: reduce)` que desliga as
  animações decorativas — **sempre atualizar esse bloco ao adicionar uma
  animação nova**, é convenção já estabelecida no projeto.

#### Contas de verdade (Firebase Authentication) + saves na nuvem (Firestore)

**Mudança grande nessa sessão: trocou o sistema local (usuário/senha só no
`localStorage`, sem verificação real) por Firebase de verdade** — plano
gratuito (Spark). Duas peças:

- **Firebase Authentication** (e-mail/senha) — conta de verdade, senha
  verificada pelo próprio Firebase (nunca passa pelo nosso código), dá pra
  entrar na mesma conta de qualquer navegador/dispositivo, e existe
  recuperação de senha de verdade (`sendPasswordResetEmail`) — resolve uma
  limitação que era documentada como "sem solução" nas fases anteriores.
- **Cloud Firestore** — os saves (que antes viviam em
  `localStorage['parasitas-saves-{usuario}']`) agora vivem num documento
  por conta: `usuarios/{uid}` (`uid` = ID único que o Firebase Auth dá pra
  cada conta), campo `saves` = mapa `{ "1": {...}|null, "2":..., "3":... }`.

**Arquivos novos, específicos do Firebase:**
```
firebase-config.js   as chaves do projeto Firebase (apiKey, authDomain, projectId
                      etc.) — client-side, NÃO é segredo (a segurança de
                      verdade vem das Regras do Firestore + do Auth, não de
                      esconder essas chaves). Vem com PLACEHOLDERS — sem
                      trocar pelos valores reais do projeto, login/saves não
                      funcionam. Ver "Como configurar o Firebase" no fim
                      deste arquivo.
firebase-init.js     initializeApp/getAuth/getFirestore uma vez só, exporta
                      `auth`/`db` prontos pra usar. Importa o SDK modular via
                      CDN (gstatic), pinado na versão 12.18.0 de propósito.
firestore.rules      regras de segurança — cada usuário só lê/escreve o
                      PRÓPRIO documento (usuarios/{uid}). Não é aplicado
                      automaticamente (sem Firebase CLI/deploy configurado
                      aqui) — copia manualmente pro Console, aba Regras.
```

`index.html` e `fase1.html` agora carregam `script.js`/`fase1.js` como
`<script type="module">` (precisa ser module pra usar `import`/`export`) —
**se algum dia voltar pra `<script>` comum, os imports do Firebase quebram
silenciosamente**, não esquecer disso.

`#painel-login` continua um `.painel` que bloqueia o menu até logar, mas
agora **nasce com a classe `aberto` já no HTML** (não só via JS) — como
`onAuthStateChanged` (a função que confirma se há sessão) é assíncrona,
tinha risco de o menu aparecer clicável por uma fração de segundo antes da
confirmação chegar; nascer já fechado (coberto pelo gate) elimina esse
flash. **Diferente dos outros painéis, o Escape global pula esse aqui de
propósito** (`document.querySelectorAll('.painel.aberto:not(#painel-login)')`).

- **Dois botões separados, "Entrar" e "Criar Conta"** (não é mais um
  formulário único que decide sozinho) — o Firebase Auth não expõe de
  forma confiável "esse e-mail já existe?" antes de tentar (proteção contra
  enumeração de e-mail, ligada por padrão em projetos novos), então
  adivinhar a intenção pelo código de erro seria frágil. O usuário escolhe
  explicitamente.
- **"Esqueci minha senha"** (`#btn-esqueci-senha`) chama
  `sendPasswordResetEmail(auth, email)` com o e-mail que estiver no campo.
- `ERROS_AUTH` traduz os códigos de erro mais comuns do Firebase Auth
  (`auth/invalid-credential`, `auth/email-already-in-use` etc.) pra
  mensagens em português — lista completa de códigos em
  https://firebase.google.com/docs/auth/admin/errors.
- `onAuthStateChanged(auth, callback)` é a fonte da verdade de "tá logado
  ou não" — dispara na carga da página (assim que o SDK confirma a sessão
  restaurada, se houver) e de novo a cada login/logout. Substitui o antigo
  `sessaoAtual()` síncrono.
- Indicador no rodapé (`#footer-conta`) mostra o **e-mail** da conta (não
  mais um "usuário" separado) + botão **Sair** (`signOut(auth)`).

#### Painel Novo Jogo — saves no Firestore

Os 3 slots persistem em `usuarios/{uid}.saves.{1,2,3}` no Firestore, mesmo
formato de antes (`{ slot, nomeSave, jogador, empresa, dificuldade,
criadoEm, atualizadoEm, progresso: null|{...} }`), só que na nuvem em vez
de `localStorage`. `salvarSlotConta(slot, dados)`/`apagarSlotConta(slot)`
usam `updateDoc` com caminho de campo (`` `saves.${slot}` ``) — grava/apaga
**só aquele slot**, nunca reescreve o documento inteiro nem afeta os
outros dois.

- `renderSlotAtual()` continua pré-preenchendo os campos, igual antes; os
  botões de slot mostram `.slot-sub` com "carregando..." enquanto o
  `getDoc` inicial não voltou, depois "vazio", "{empresa} · R$ X" ou
  "rascunho".
- **Diferente da versão local antiga: os campos NÃO gravam a cada tecla
  digitada.** O Firestore tem cota diária de escrita mesmo no plano
  gratuito (bem generosa, mas não infinita como o `localStorage" era) —
  gravar a cada tecla gastaria ela rápido demais à toa. Os campos só
  atualizam um objeto em memória (`atualizarCampoSlotEmMemoria`); a
  gravação de verdade acontece no `blur` de cada campo (quando o jogador
  sai dele) e sempre ao clicar Começar (garantia final).
- **Começar decide entre continuar ou recomeçar** — lógica idêntica à
  versão anterior (`snapshotSlotAtual` comparado aos campos atuais).
  Escreve `localStorage['parasitas-save-ativo']` com `{uid, slot, nomeSave,
  jogador, empresa, dificuldade}` (**`uid` no lugar do antigo `usuario`** —
  é a ponte que `fase1.js` usa pra montar a referência do documento
  Firestore) e redireciona. Essa chave em si CONTINUA no `localStorage` de
  propósito — é só "qual save está ativo agora", efêmero, não é dado que
  precise sobreviver a trocar de navegador.
- **Botão "Continuar"** — mesma lógica de pegar o save de `atualizadoEm`
  mais recente, agora lendo do Firestore (`carregarSavesConta()`, async).
- **Apagar save** (`.slot-apagar`, um botão por slot, ícone de lixeira):
  primeiro clique arma a confirmação (fica vermelho/`--rust` por 4s,
  `slot-apagar--confirmando`), segundo clique dentro da janela apaga de
  verdade (`apagarSlotConta`, `deleteField()` no Firestore). Sem `confirm()`
  nativo do navegador, pra combinar com o resto da UI custom do jogo.

### `fase1.html` / `fase1.js` — Fase 1 (grid + construção)

**Fundo e câmera:** a imagem de fundo é um `<div class="fase1-bg">` com
`background-size:contain` (era `cover` até essa mudança — `cover` cortava a
imagem em telas com proporção bem diferente da imagem original, tipo
monitores ultrawide ou notebooks comuns; `contain` sempre mostra a imagem
inteira, sobrando faixa no `--soot` dos lados ou em cima/embaixo quando a
proporção não bate, mas nunca corta nem estica). Como o grid é desenhado por
JS (não é parte da imagem), existe uma função `imagemParaTela(ponto)` que
replica exatamente a mesma matemática do `background-size:contain` (escala =
`min(vw/IMG_W, vh/IMG_H)`, depois centraliza) pra converter qualquer ponto do
**espaço da imagem original** (1024x572) pro **pixel de tela atual**. Isso é
usado em tudo: grid, sprites de construção, cálculo de célula sob o cursor.
Se a janela for redimensionada, tudo reflui corretamente porque nada depende
de posição absoluta fixa — só de `window.innerWidth/innerHeight`
recalculados. **Se algum dia trocar de `contain` pra `cover` no CSS de
novo, tem que trocar `min` por `max` em `imagemParaTela`, `celulaMaisProxima`
e `escalaAtual` juntos — os três têm que usar a mesma fórmula.**

**Grid isométrico:** desenhado num `<canvas id="grid-fase1">` por cima do
fundo (não redesenha a imagem, só traça linhas). Constantes em `fase1.js`:

```js
GRID_N = 12          // células por lado (12x12 = 144 células)
TILE_W = 80           // largura do tile no espaço da imagem (não em tela)
TILE_H = 40            // altura do tile (proporção 2:1, isométrico clássico)
GRID_CENTER_X = 512    // centro do grid no espaço da imagem
GRID_CENTER_Y = 280
```

Projeção isométrica matemática pura (**sem** `transform` 3D de CSS):

```
x = (coluna - linha) * (TILE_W / 2)
y = (coluna + linha) * (TILE_H / 2)
```

`pontoDaGrade(col, row)` calcula isso pra um ponto de rede (lattice) do
grid; `pontoNaTela(col, row)` já devolve em pixel de tela. O grid vai de
`(0,0)` a `(GRID_N, GRID_N)` em pontos de rede, formando `GRID_N × GRID_N`
células. O contorno é claro/branco com halo escuro por baixo (pra
contrastar com a imagem colorida) — **não tem mais borda âmbar externa**,
foi removida a pedido do usuário.

**Célula sob o cursor:** `celulaMaisProxima(mx, my)` faz o caminho inverso
(de pixel de tela pra `{col, row}`) invertendo a mesma matemática. Sempre
clampa pro grid (`0` a `GRID_N-1`), então mesmo o cursor fora do grid faz
snap pra célula válida mais próxima.

**Pegada multi-célula (footprint):** cada construção ocupa `celulasCol` x
`celulasRow` células (não necessariamente 1x1 — a Usina de Carvão é 1x2, a
Usina de Água é 1x1). `centroFootprintNaTela(col, row, colSpan, rowSpan)`
devolve o centro na tela de toda a pegada (generaliza o antigo
`centroCelulaNaTela`, que só existia pra 1x1) — usado só pra elementos de
UI que devem ficar "no meio" da pegada (barra de Confirmar/Cancelar,
número flutuante de ganho).

**Ancoragem do SPRITE usa uma função PRÓPRIA, `baseFootprintNaTela`**
(diferente de `centroFootprintNaTela`, que é só pra UI) — histórico de
quatro tentativas nessa decisão, documentado aqui pra não repetir nenhuma
das erradas. `posicionarInstancia` define `left`/`top`/`width` do wrapper
do sprite, com `transform:translate(-50%,-100%)` no CSS ancorando a BASE
do sprite (borda inferior da imagem) no ponto dado por
`baseFootprintNaTela(col, row, colSpan, rowSpan)` — o meio do lado do
losango da pegada mais próximo do jogador, mais LONGO dos dois (ver
Tentativa 3 abaixo pra entender por que "mais longo" importa).

- **Tentativa 1 (ancoragem no centro geométrico, `centroFootprintNaTela`):**
  deixa a metade "da frente" do losango — do centro até o vértice mais
  próximo do jogador — sem nenhum pixel de sprite em cima, mesmo essas
  células estando ocupadas/reservadas. Numa pegada pequena (1x1, 2x1) o
  efeito é sutil; numa pegada maior (3x1, como a Madeireira) vira uma
  faixa grande de "chão vazio" na frente da construção. Medido: gap de
  17,5px (1x1) a 35px (3x1) entre a base do sprite e a ponta do losango,
  numa tela de teste 1400x500.
- **Tentativa 2 (ancoragem no vértice, X do centro + Y do vértice):** pra
  cobrir a pegada inteira, uma versão anterior trocou o Y pro vértice do
  losango mais próximo do jogador (`pontoNaTela(col+colSpan,
  row+rowSpan).y`), mantendo o X do centro — função então chamada
  `baseFootprintNaTela`, mas com essa fórmula errada (hoje sobrescrita).
  Isso resolveu o "chão vazio" mas causou um bug pior, PROVADO
  geometricamente: pra pegadas não-quadradas (colSpan != rowSpan, ou
  seja, quase todas as construções do jogo), o ponto (X do centro, Y do
  vértice) não pertence ao mesmo ponto do contorno real do losango — cai
  literalmente FORA da forma, ao sul dela. Isso empurra o sprite inteiro
  além da própria pegada, "invadindo" a linha de células seguinte.
- **Tentativa 3 (`pontoNaTela(col+colSpan/2, row+rowSpan)` sem condição):**
  combina X e Y do MESMO ponto da grade (ao contrário da tentativa 2, que
  misturava X de um ponto com Y de outro) — o ponto médio do lado do
  losango mais próximo do jogador. Reduz o gap da tentativa 1 pela metade
  (17,5px→8,7px na Usina de Água; 35px→26,2px na Madeireira), sem reabrir
  o vazamento lateral da tentativa 2 — testado com 2 Madeireiras vizinhas
  lado a lado, overlap idêntico ao que já existia com centro puro (14px,
  pré-existente). **Bug**: o losango tem DOIS lados "da frente" (esquerda-
  frente e direita-frente); essa fórmula sempre usa o esquerda-frente, que
  só é o lado LONGO quando `colSpan >= rowSpan` (2x1, 3x1, 1x1 — todas as
  pegadas testadas até então). Quando a Usina de Carvão virou 1x2
  (`rowSpan > colSpan`, pra corrigir a orientação), esse lado passou a ser
  o CURTO — perto demais do vértice (largura quase zero) — e o sprite
  (que sempre mede a mesma largura, baseada só em `colSpan+rowSpan`, não
  na orientação) vazou quase inteiro pra fora da pegada de um lado.
  Medido: sprite de meia-largura 51 ancorado num ponto onde a pegada só
  tinha 40 de largura local — span do sprite `[-111,-9]` contra a pegada
  real (o vértice esquerdo sozinho já está em -80).
- **Tentativa 4 (escolha condicional de lado, sem cuidar de qual célula
  específica):** usa `rowSpan <= colSpan` pra decidir qual lado é o mais
  longo — `pontoNaTela(col+colSpan/2, row+rowSpan)` quando a pegada é mais
  larga que funda (ou quadrada), `pontoNaTela(col+colSpan, row+rowSpan/2)`
  (o lado direita-frente) quando é mais funda que larga. Verificado que a
  fórmula alternativa aplicada à Usina de Carvão 1x2 dá exatamente o mesmo
  formato de span (`[-51,51]`, centralizado) que já estava aceito no caso
  2x1 antigo — por simetria, não era um ajuste ad-hoc. **Bug** (achado
  testando com o jogo de verdade, não só matemática): usar EXATAMENTE a
  metade do lado comprido (`colSpan/2` ou `rowSpan/2`) é um problema
  quando esse span é PAR — a metade exata cai bem em cima da fronteira
  entre duas células, e como o sprite só existe ACIMA do ponto de
  ancoragem (nada dele fica "abaixo"), a célula da frente fica
  **completamente vazia de sprite** (0%, não um degradê). Pra spans
  ÍMPARES (3, como a Madeireira) isso não acontecia por acaso: metade de 3
  é 1,5, no MEIO de uma célula, não na fronteira — dando cobertura gradual
  em vez de tudo-ou-nada. A Usina de Carvão 1x2 tem span comprido par
  (rowSpan=2, metade=1) — bateu direto na fronteira, célula da frente 100%
  vazia (visível e reportado pelo autor testando ao vivo: "a célula azul
  mal tem pixels da construção"). O 2x1 antigo tinha o mesmo problema
  (colSpan=2 também par) — só não foi tão notado porque a célula vazia
  ficava do lado (menos "flutuante" visualmente que ficar embaixo de uma
  chaminé alta).
- **Estado atual (meio de uma CÉLULA específica, não do span inteiro):**
  troca `colSpan/2`/`rowSpan/2` por `Math.floor(span/2) + 0.5` — sempre o
  meio de uma célula, nunca uma fronteira exata, então nunca deixa uma
  célula 100% vazia, pra span par ou ímpar. Pra spans ímpares (3) dá
  exatamente o mesmo valor de antes (sem regressão na Madeireira,
  verificado: posição idêntica antes/depois). Continua em cima da mesma
  aresta (só muda ONDE ao longo dela), então continua dentro do contorno
  real da pegada — sem reabrir o vazamento lateral. Verificado nos 3 casos
  afetados hoje (Usina de Carvão 1x2, Estação de Tratamento 2x1): os
  centros das duas células da pegada caem dentro da bounding box do
  sprite renderizado, testado com o jogo de verdade rodando (não só a
  fórmula isolada). **Ainda não zera o gap por completo** — zerar
  exigiria ancorar no vértice puro, que é a tentativa 2 que vaza.
  Resolver os dois problemas por completo exigiria o sprite variar de
  largura conforme a profundidade (tampo mais estreito perto da ponta),
  não só mover um ponto de ancoragem fixo — fora do escopo por enquanto.

**Z-index dinâmico por profundidade no grid:** cada `.fabrica-instancia`
tem `z-index:2` fixo só como fallback no CSS — `posicionarInstancia`
sempre sobrescreve com `wrapper.style.zIndex = 2 + profundidade`, onde
`profundidade = (col+colSpan) + (row+rowSpan)` (a mesma soma usada no
vértice do losango mais próximo do jogador, como proxy de "quão pra
frente" a construção está no grid — quanto maior, mais em cima ela
desenha). Sem isso, o navegador desempata pela ordem de criação no DOM
(quem foi construído por último sempre fica em cima), o que fica visualmente
errado sempre que uma construção mais "funda" no grid é colocada depois de
uma mais "rasa". Faixa alcançada num grid 12x12: ~2 a ~28 — por isso a UI
da Fase 1 (HUD, painéis, botões) foi renumerada pra 40+ em `style.css`,
garantindo que sempre fique visível por cima de qualquer construção.

`larguraImagemParaFootprint(colSpan, rowSpan)` calcula a largura-ALVO do
sprite a partir do contorno do losango isométrico da pegada
(`(colSpan+rowSpan)*(TILE_W/2)`), com uma margem de 15% pra dentro — o
sprite é um retângulo, a pegada é um losango, sem essa folga os cantos do
retângulo escapam visualmente da pegada. Essa largura-alvo sozinha **não**
é o tamanho final usado — ver `tamanhoRenderizado()` logo abaixo dela no
código, que ajusta esse alvo pela proporção real de cada imagem.
`footprintOcupado`/
`marcarFootprintOcupado` conferem/marcam **todas** as células da pegada em
`celulasOcupadas` (um `Set` de chaves `"col,row"`), não só uma.
`clampFootprint` desliza a pegada pra dentro do grid se o cursor estiver
perto da borda, garantindo que ela sempre caiba inteira.

**HUD** (`.hud-fase1`, topo da tela): quatro blocos — **Empresa** (vem do
save ativo, ou "—" se abrir a página direto sem passar pelo Novo Jogo),
**Caixa** (dinheiro, formatado em `pt-BR` via `toLocaleString`, começa em
`R$ 5.000` — pulsa em `--moss-bright` por um instante toda vez que rende
dinheiro num tick, classe `.pulso-ganho`), **Fábricas** (`totalFabricas`,
contador de TODAS as construções — começa em `0` e é sempre igual a
`instanciasConstruidas.length`, incrementado ao confirmar uma construção e
decrementado ao vender uma. **Bug já corrigido, não reintroduzir**: até
essa correção o contador começava em `1` — pensado como "a fábrica inicial
da empresa" que não tem sprite no grid — e por isso mostrava sempre um a
mais do que o número real de construções no grid; com o recurso de venda
isso ficou visivelmente errado (vender a única construção ainda mostrava
`1` em vez de `0`). `restaurarProgresso()` recalcula esse valor a partir do
array de instâncias reconstruído, em vez de confiar no número salvo — isso
autocorrige saves antigos que ainda carregavam a contagem inflada) e
**Poluição** (total acumulado,
puramente informativo/atmosférico por enquanto — muda de cor conforme a
gravidade via `data-nivel` no `.hud-stat--poluicao`: `normal` até 500,
`atencao` até 1500, `critico` depois disso; cruzar o `critico` dispara um
toast único de aviso narrativo, ver abaixo).

**Atualização — HUD como livro-caixa da empresa (identidade estêncil):** o
nome da empresa vem pintado em estêncil, sem rótulo (`.hud-empresa`); Caixa,
Poluição e Construções são números grandes em estêncil com rótulo em
Archivo. Embaixo da Caixa, uma barra até `META_DINHEIRO`
(`#hud-barra-caixa`); embaixo da Poluição, um **trilho de 0 até o
COLAPSO** (`#hud-barra-poluicao`, até `LIMIAR_COLAPSO`) com um risco na
meta (75%, `META_POLUICAO`) e o trecho depois dela em ferrugem — é a
história da fase numa linha só: você precisa chegar no risco, e logo depois
dele a empresa quebra. A meta de poluição e o colapso **não aparecem em
texto** (out/2026, pedido do autor: devem ser segredo) — o
`#hud-meta-poluicao` ("meta 15 mil, colapso em 20 mil") saiu de novo, não
reintroduzir. Ícones de fábrica/poluição do HUD
saíram (repetiam o rótulo). **`META_DINHEIRO`/`META_POLUICAO`/
`LIMIAR_COLAPSO` subiram pra antes de `let dinheiro`**: as barras são
desenhadas já na carga (`atualizarHudDinheiro()` roda na avaliação do
módulo) e `const` lido antes da declaração é `ReferenceError` (TDZ) — não
mova de volta pra seção "META DE VITÓRIA".

**Toast (`#boas-vindas`, reaproveitado):** a função genérica `mostrarToast(...conteudo)`
troca o conteúdo do elemento e reinicia a transição — é usada tanto pra
"Bem-vindo(a), {jogador}..." ao carregar a fase (se existe save ativo) quanto
pro aviso de poluição crítica. Não crie um segundo elemento de toast pra
uma mensagem nova; reaproveite `mostrarToast`.

**Atualização — "Construir":** o botão e a gaveta se chamam **Construir**
(a gaveta tem Usinas também, não só fábricas), e a gaveta virou um
**catálogo** em linhas agrupadas por categoria — `renderizarCartasFabricas()`
insere um `<h3 class="lista-fabricas-grupo">` ("Fábricas"/"Usinas",
`GRUPOS_CONSTRUCAO`) quando a categoria muda, em vez de repetir o rótulo
em cada cartão; preço em estêncil. O texto abaixo descreve a versão
original.

**Botão "Fábricas"** (fixo embaixo, centro) abre um painel-gaveta
(`.painel-fabricas`, sobe de baixo). **Os cards não são mais HTML
hardcoded** — `renderizarCartasFabricas()` gera um `<button class="carta-fabrica">`
pra cada entrada de `FABRICAS` (ícone via `ICONES_CONSTRUCAO[config.icone]`,
nome, categoria, descrição; o preço é preenchido depois por
`atualizarCartasFabricas()`). Adicionar uma construção nova é só adicionar
uma entrada em `FABRICAS` — não mexe em `fase1.html`. Os clicks nos cards
usam **delegação de evento** no container `#lista-fabricas` (não
`querySelectorAll(...).forEach(...)`), porque os cards não existem no DOM
no momento em que o script começa a rodar. O card fica `disabled`
automaticamente se o saldo não for suficiente pro preço **atual** daquele
tipo (ver escala de preço abaixo).

**Fluxo de construção completo** (estado controlado por `estadoConstrucao`,
objeto global em `fase1.js`):

1. Clicar no card fecha o painel e chama `iniciarColocacao(tipo)`, que cria
   um `<div class="fabrica-instancia fabrica-instancia--fantasma">`
   (`position:fixed`, `pointer-events:none`, `transform:translate(-50%,-100%)`
   — âncora é o **centro-inferior** da pegada, não de uma célula) contendo o
   `<img>` do sprite (opacity 0.5 via CSS, aceita `.png` ou `.svg`) mais uma
   `<div class="fabrica-tinta">` usada só pro flash de confirmar/cancelar.
2. **Controle unificado por Pointer Events** (`pointermove`/`pointerdown`/
   `pointerup` — não mouse e touch separados): `pointermove` no `window`
   chama `reposicionarFantasma(x, y)` continuamente (cobre hover de mouse E
   arrastar o dedo no toque), que acha a pegada mais próxima do cursor
   (já clampada pro grid) e reposiciona o wrapper ali (`posicionarInstancia`).
   Se alguma célula da pegada já está ocupada, o sprite fica acinzentado
   (`filter:grayscale(...)`) como aviso. Um único código funciona pra
   mouse, toque e caneta ao mesmo tempo — importante em dispositivo híbrido
   (notebook touchscreen, tablet com mouse), onde dois sistemas separados
   já causaram bug de conflito antes.
3. `pointerdown`/`pointerup` no `window` (**só são anexados depois de um
   `setTimeout(…, 0)`**, pra não capturar o mesmo evento que abriu a
   colocação) chamam `aoPressionarDurantePlacement`/`aoSoltarDurantePlacement`:
   no `pointerup`, se a pegada atual estiver ocupada, ignora (não trava);
   senão, chama `travarColocacao()` — sprite fica opaco, aparecem os botões
   flutuantes **Confirmar**/**Cancelar** (reaproveitam `.painel-confirmar`/
   `.painel-voltar`). `aoSoltarDurantePlacement` chama `e.preventDefault()`
   pra evitar o click de compatibilidade que alguns navegadores disparam
   logo após um toque, que senão acertaria o botão Confirmar assim que ele
   aparece embaixo do dedo. Pelo mesmo motivo, os `click` listeners dos
   botões Confirmar/Cancelar só são ligados um tick depois de criados.
4. **Confirmar:** aplica `.fabrica-tinta--sucesso` (pisca `--moss-bright`
   via `mask-image` recortada no formato exato do sprite), desconta o
   **preço travado no início da colocação** (`estadoConstrucao.precoCompra`,
   não o `config.custo` cru — ver escala de preço abaixo) do `dinheiro`,
   incrementa `totalFabricas` e `quantidadePorTipo[tipo]`, marca todas as
   células da pegada em `celulasOcupadas`, guarda a instância (com `tipo`!)
   em `instanciasConstruidas` (array, é a fonte de verdade pro tick de
   economia E pra reposicionar tudo em resize).
5. **Cancelar:** aplica `.fabrica-tinta--erro` (pisca `--rust`), remove o
   sprite depois da animação, nada é descontado.
6. **Escape** a qualquer momento cancela silenciosamente
   (`abortarColocacao`, sem flash) e fecha o painel de fábricas se estiver
   aberto.
7. Enquanto há uma colocação em andamento (fantasma ou travada), o botão
   "Fábricas" fica `disabled` — não dá pra abrir o menu de novo no meio do
   processo.

**Bug já corrigido (pra não reintroduzir):** o objeto `estadoConstrucao`
precisa ter `larguraImagem` **direto nele** (não só dentro de
`estadoConstrucao.config.larguraImagem`), porque `posicionarInstancia` lê
`instancia.larguraImagem` diretamente. Sem isso, o cálculo vira `NaN`, o
`style.width` é rejeitado silenciosamente pelo navegador, e o sprite cai num
tamanho "auto" instável que parecia mudar de tamanho conforme a posição na
tela. A correção está em `iniciarColocacao()`.

**Rotação:** já existiu (tecla R + botão "Girar", trocava 2x1 por 1x2) e foi
**removida a pedido do usuário** — a pegada da Usina de Carvão é fixa hoje.
Ficou fixa em 2x1 por um tempo, mas isso era a orientação ERRADA pro
desenho real do sprite (os dois prédios com chaminé ficam um atrás do
outro no eixo de profundidade, não lado a lado) — corrigido pra 1x2. A
infraestrutura de pegada multi-célula continua toda lá; reintroduzir
rotação seria só voltar a trocar `colSpan`/`rowSpan` num botão/tecla, igual
antes.

### Economia: escala de preço, tick, adjacência

**Escala de preço por unidade repetida** (genérica, vale pra qualquer
entrada de `FABRICAS`): cada unidade adicional da MESMA construção custa
15% a mais que a anterior — preço da unidade N = `custo` base ×
`MULTIPLICADOR_CUSTO_REPETIDO^(N-1)`, calculado em `precoAtual(tipo)` a
partir de `quantidadePorTipo[tipo]`. O preço é **travado no momento em que
a colocação começa** (`estadoConstrucao.precoCompra`), não recalculado no
confirmar — evita cobrar um valor diferente do que apareceu no card.

**Tick de economia** (`tickEconomia()`, `setInterval` a cada
`TICK_ECONOMIA_MS` = 3000ms): itera **por instância construída**
(`instanciasConstruidas`), não por tipo/quantidade agregado — isso é
necessário porque o bônus de adjacência é por construção específica, não
por tipo. Pra cada instância: calcula o ganho efetivo
(`calcularGanhoInstancia`), soma no `dinheiro`, soma a poluição base
(`config.poluicaoPorTick`, sem bônus — o bônus de adjacência só afeta
ganho, não poluição) no `poluicaoTotal`, e mostra um número flutuante
(`mostrarNumeroFlutuante`, `.numero-flutuante`, sobe e some em ~1.15s) com
o valor já bonificado sobre a construção.

**Bônus de adjacência** (`bonusAdjacencia` na config de uma construção —
hoje só a Usina de Água tem, `0.20` = +20%): `footprintsVizinhos(a, b)`
detecta se duas pegadas são vizinhas **ortogonais** (compartilham uma
aresta — diagonal não conta, foi escolha deliberada porque diagonal em
grid isométrico é visualmente confuso pro jogador). `calcularGanhoInstancia`
soma o `bonusAdjacencia` de CADA vizinha que tiver essa propriedade e
aplica o total ao `ganhoPorTick` da instância, com teto em
`BONUS_ADJACENCIA_MAX` (0.60 = +60%) pra impedir cercar uma fábrica de
usinas de água pra ganho descontrolado. O sistema é genérico: qualquer
construção futura com `bonusAdjacencia` funciona igual, sem código novo.

**Redução de poluição por adjacência** (`reducaoPoluicaoAdjacencia` na
config — hoje só a Usina Eólica tem, `0.25` = -25%): espelha o mecanismo
acima, mas em vez de bonificar o ganho da vizinha, reduz a poluição/tick
dela. `calcularPoluicaoInstancia(instancia)` soma o `reducaoPoluicaoAdjacencia`
de cada vizinha ortogonal que tiver essa propriedade, aplica com teto em
`REDUCAO_ADJACENCIA_MAX` (0.50 = -50%) sobre o `poluicaoPorTick` **antes**
de aplicar o `multPoluicao` da dificuldade. É o mecanismo oposto e
simétrico ao bônus de ganho — dá pra rodear uma fábrica suja de eólicas pra
mitigar (não eliminar) o dano ambiental dela, sem tocar no ganho.

**Redução global de poluição** (`reducaoGlobalPorTick` na config — hoje só
a Estação de Tratamento tem, `20`): diferente dos dois mecanismos acima,
**não é por adjacência** — é um valor fixo abatido uma vez por tick do
`poluicaoTotal` do jogo inteiro, não importa onde a construção está no
grid. Somado em `tickEconomia` (`reducaoGlobalDoTick`) e aplicado depois de
somar toda a poluição do tick, sempre travado em `Math.max(0, ...)` pra não
deixar `poluicaoTotal` negativo. Deliberadamente **não passa pelo
`multPoluicao` da dificuldade** — a eficácia absoluta da Estação é
constante em qualquer dificuldade, então ela fica proporcionalmente mais
fraca contra o ritmo mais rápido de poluição do Expert (empurra o jogador a
construir mais de uma se estiver jogando no nível difícil). A Estação não
rende dinheiro nenhum (`ganhoPorTick: 0`) — é puramente uma ferramenta de
mitigação, o preço dela compete por espaço no orçamento contra construções
que rendem.

**Valores atuais** (preço/ganho/poluição continuam nos valores ORIGINAIS
— uma tentativa anterior escalou tudo ~16,7x/2,5x junto com as metas
novas, rejeitada pelo autor: só as METAS deviam ter mudado, não o preço/
ganho de cada construção; ver seção "Rebalanceamento econômico + neblina
de poluição" mais abaixo pro histórico completo):

| Construção | categoria | pegada | custo base | ganho/tick | poluição/tick | mecanismo especial |
|---|---|---|---|---|---|---|
| Usina de Carvão | Fábrica | 1x2 | R$ 4.500 | R$ 225 | 15 | — |
| Madeireira | Fábrica | 3x1 | R$ 3.500 | R$ 160 | 8 | mais barata, rende menos, polui menos que o carvão |
| Refinaria de Petróleo | Fábrica | 2x2 | R$ 12.000 | R$ 600 | 48 | a mais lucrativa E a mais suja — ganho/poluição é o pior da lista |
| Usina de Água | Usina | 1x1 | R$ 3.000 | R$ 100 | 2 | `bonusAdjacencia` +20%/vizinha (teto 60%), `aumentoPoluicaoAdjacencia` +20%/vizinha (teto 50%) |
| Usina Eólica | Usina | 1x1 | R$ 2.500 | R$ 60 | 1 | `reducaoPoluicaoAdjacencia` -25%/vizinha (teto 50%), `penalidadeGanhoAdjacencia` -20%/vizinha (piso -40%) |
| Estação de Tratamento | Usina | 2x1 | R$ 9.000 | R$ 0 | 0 | `reducaoGlobalPorTick` -12 (fixo, jogo inteiro, todo tick), `penalidadeGanhoAdjacencia` -20%/vizinha (piso -40%) |

As pegadas de Madeireira/Refinaria/Estação foram ajustadas depois que a
arte final (PNG) chegou, substituindo os chutes originais feitos em cima
dos placeholders SVG: a regra usada foi "pegada elongada (ex: 3x1) pra
desenho bem espalhado na horizontal, pegada compacta (ex: 2x2) pra desenho
quase quadrado (sobe mais do que se espalha)". A largura-ALVO derivada da
pegada (`celulasCol + celulasRow`, ver `larguraImagemParaFootprint`)
define **qual formato de célula é reservado no grid**, não de qual dos
dois é maior (2x2 vs 3x1 vs 1x3, todas somam 4, reservam formas
diferentes de célula mas pedem a mesma largura-alvo).

**Bug real corrigido nessa passada (não reintroduzir): a largura-alvo da
pegada sozinha NÃO é o tamanho final do sprite.** Antes dessa correção, o
código usava `larguraImagemParaFootprint(...)` direto como
`instancia.larguraImagem`, e a altura ficava inteiramente por conta do
`height:auto` do CSS — ou seja, a altura final era sempre
`larguraAlvo × (alturaNaturalDoPNG / larguraNaturalDoPNG)`, sem NENHUM
teto. Isso é inofensivo pra imagens com proporção parecida com a da Usina
de Carvão (h/w ≈ 0.87–1.15), mas quebra completamente pra proporções
extremas: a Usina de Água (414×1299px, h/w ≈ 3.14) numa pegada 1x1 virava
uma torre gigantesca (~213 de altura, quase o dobro da Usina de Carvão),
enquanto a Madeireira (1342×677px, h/w ≈ 0.50) numa pegada larga ficava
achatada e pequena demais pro tanto de grid que reservava.

A correção é `tamanhoRenderizado(config, colSpan, rowSpan)` (em
`fase1.js`, logo abaixo de `larguraImagemParaFootprint`): calcula a altura
que a largura-alvo implicaria (mantendo a proporção REAL do arquivo, via
`config.larguraImagemPx`/`alturaImagemPx` — dimensões nativas de cada PNG,
guardadas direto em `FABRICAS`) e, se essa altura estourar
`ALTURA_MAX_SPRITE` (`TILE_H * 3.75` = 150, calibrado olhando as 6
construções lado a lado), reduz a LARGURA proporcionalmente até a altura
caber no teto — efeito "contain" dentro de uma caixa
largura-da-pegada×altura-máxima, nunca estica a imagem, só encolhe quando
a proporção pede. Isso é por que a Usina de Água/Eólica hoje renderizam
mais ESTREITAS que a largura-alvo da pegada 1x1 sugeriria (a torre não
precisa preencher a célula inteira, só precisa ter uma altura razoável) —
é o comportamento correto, não um bug. `tamanhoRenderizado` recebe
`colSpan`/`rowSpan` À PARTE (não lê de `config.celulasCol/celulasRow`)
porque uma instância restaurada de um save antigo pode ter sido construída
sob uma pegada diferente da que `FABRICAS` define hoje pro mesmo tipo —
ver `restaurarProgresso`.

Caixa inicial do jogador: R$ 5.000. Filosofia: a primeira construção deve
consumir a maior parte do caixa inicial (decisão pesada) mas se pagar em
~1 minuto de jogo (não travar o ritmo). As 4 construções novas foram
desenhadas pra dar variedade de arquétipo (barata/suja, cara/agressiva,
suporte de ganho, suporte de limpeza local, suporte de limpeza global) em
vez de só "mais uma fábrica com número diferente" — o objetivo era reduzir
a monotonia relatada pelo jogador ("só comprar fábrica e deixar farmar").

### Destaque da própria pegada + adjacência no grid (durante a colocação)

Enquanto uma colocação está em andamento, o grid destaca com preenchimento
colorido do losango isométrico das células (`preencherCelula`/
`preencherFootprint` em `fase1.js`), em duas camadas:

**1. A pegada do próprio fantasma** (`desenharFootprintFantasma()`) —
âmbar (`--amber`) se as células estão livres (dá pra confirmar ali),
ferrugem (`--rust`) se alguma célula já está ocupada (mesma cor usada em
"cancelar" no resto do jogo) — mostra exatamente quais células vão virar
aquela construção, sem precisar adivinhar pelos limites do sprite
(sprites têm folga/transparência ao redor do desenho, então o contorno
visual do PNG não corresponde exatamente ao contorno da pegada).

**2. Adjacência** (`desenharDestaquesAdjacencia()`) — verde (família do
`--moss-bright`) pra efeito de ganho, azul (família do `--agua`) pra
efeito de redução de poluição:

- **Sempre** que há uma colocação ativa: os quadrados de construções JÁ
  existentes que hoje dão/recebem efeito de adjacência umas das outras
  (a "rede" atual), num tom mais fraco (`COR_DESTAQUE_*_EXISTENTE`) — puramente
  informativo, não depende do que está sendo colocado.
- **Só se** a construção sendo colocada tiver ela mesma `bonusAdjacencia`
  ou `reducaoPoluicaoAdjacencia`: os quadrados das vizinhas que ela vai
  afetar SE for confirmada na posição atual do fantasma, num tom mais
  forte (`COR_DESTAQUE_*_FANTASMA`) com contorno — o jogador vê o efeito
  antes de confirmar, não precisa adivinhar ou confirmar-e-conferir.

As duas camadas são chamadas juntas por `redesenharCena()` (grid base +
pegada do fantasma + adjacência, nessa ordem — a pegada fica "por baixo",
a adjacência por cima) sempre que a célula sob o fantasma muda
(`reposicionarFantasma`, com uma checagem de "mudou de célula" pra não
redesenhar o canvas inteiro a cada pixel de movimento do mouse) e ao
encerrar qualquer colocação (`encerrarEstadoConstrucao`, que redesenha sem
destaques já que `estadoConstrucao` volta a `null`). **A função de desenho
da grade original, `desenharGrid()`, continua chamada sozinha (sem
destaques) na pintura inicial da página e no listener de resize do topo
do arquivo** — nesse ponto do carregamento
`FABRICAS`/`instanciasConstruidas`/`estadoConstrucao` ainda não existem
(TDZ), então nem `desenharFootprintFantasma()` nem
`desenharDestaquesAdjacencia()` podem ser chamadas ali; `redesenharCena()`
fica
definida perto de `reposicionarFantasma`, não lá no topo.

### Dificuldade, fiscalização, meta de vitória e colapso

A dificuldade escolhida no Novo Jogo (`saveAtivoInfo.dificuldade`) **era
capturada e nunca usada** — agora alimenta uma tabela de multiplicadores,
`DIFICULDADES` (`configDificuldade()` lê a do save ativo, cai pra 'Médio'
se faltar/for desconhecida):

| Dificuldade | ganho | poluição | multa | intenção |
|---|---|---|---|---|
| Iniciante | 1.0x | 0.65x | 0.6x | mais seguro, ritmo normal |
| Médio | 1.0x | 1.0x | 1.0x | padrão |
| Expert | 1.3x | 1.5x | 1.5x | cresce mais rápido, mas colapsa mais rápido também |

`multGanho` entra em `calcularGanhoInstancia` (depois do bônus de
adjacência); `multPoluicao` entra no acúmulo de `poluicaoTotal` dentro de
`tickEconomia`; `multMulta` entra na fiscalização abaixo. Isso também dá um
motivo estratégico real pra Usina de Água: ela é a ferramenta pra crescer
sem escalar a poluição na mesma proporção, especialmente relevante no
Expert.

**Fiscalização ambiental** (`aplicarFiscalizacao()`, `setInterval` a cada
`FISCALIZACAO_INTERVALO_MS` = 25000ms): se `poluicaoTotal > 0`, desconta
`multa = round(poluicaoTotal * FATOR_MULTA(0.3) * multMulta)` do `dinheiro`
(nunca deixa negativo, `Math.max(0, ...)`), pulsa a Caixa em `--rust`
(`.pulso-multa`, mesma ideia do `.pulso-ganho` mas pra multa) e mostra
toast via `mostrarToast`. Como `poluicaoTotal` nunca diminui, a multa cresce
ao longo da partida — é intencional, cria uma rampa de pressão que fica
pesada perto do limiar de colapso.

**Meta de vitória / colapso** (`verificarFimDeJogo()`, chamada no fim de
todo `tickEconomia`): `META_DINHEIRO` = 1.500.000, `META_POLUICAO` =
15.000, `LIMIAR_COLAPSO` = 20.000 — ver seção "Rebalanceamento econômico +
neblina de poluição" mais abaixo pro histórico completo (por que a
vitória passou a exigir as DUAS metas, não só dinheiro). São **iguais nas
três dificuldades** — só a VELOCIDADE de chegar neles muda (via os
multiplicadores acima), não os alvos. Colapso é checado antes da vitória
(se poluição já bateu LIMIAR_COLAPSO, colapso ganha mesmo que dinheiro já
tenha batido a meta no mesmo tick — o tema do jogo é que o crescimento
insustentável cobra a conta). `jogoEncerrado` (`null` |
`'colapso'` | `'vitoria'`) trava novas construções
(`iniciarColocacao`/`btnFabricas.disabled`) e mostra uma tela cheia
(`#tela-vitoria` / `#tela-colapso`, reaproveitam o padrão `.painel`) com
estatísticas da partida e um link "Voltar ao Menu". **Isso não é a Fase 2
de verdade** — as duas telas dizem explicitamente que o "Guardião da
Natureza" ainda não existe, é só o gancho narrativo onde a Fase 1 termina
por enquanto.

### Autosave e restauração de progresso (Firestore)

O progresso da Fase 1 vive **dentro do mesmo documento** da conta no
Firestore (`usuarios/{uid}.saves.{slot}.progresso`), não numa coleção
separada — mesmo formato de dados de antes, só que gravado/lido via
`updateDoc`/`getDoc` em vez de `localStorage`:

```js
progresso: {
  dinheiro, poluicaoTotal, totalFabricas, quantidadePorTipo,
  instancias: [{ tipo, col, row, colSpan, rowSpan, precoCompra, investimentoTotal, nivelUpgrade }],
  tempoJogadoSegundos, colapsada, vitoriaAlcancada,
}
```

- `refContaAtiva()` só devolve uma referência de documento válida se **três
  coisas baterem ao mesmo tempo**: existe `saveAtivoInfo.uid`/`.slot`
  (veio do menu), existe `usuarioAutenticado` (o Firebase confirmou a
  sessão via `onAuthStateChanged`) e os dois `uid` são iguais (a sessão
  ativa é da MESMA conta dona do save — evita, por exemplo, gravar no
  documento de outra conta se alguém trocar de sessão numa aba já aberta
  em `fase1.html`). Sem isso tudo batendo, salvar/restaurar é um no-op
  silencioso — mesmo comportamento gracioso de antes pra quem abre
  `fase1.html` direto, sem vir do menu.
- **`salvarProgresso()` agora é assíncrona** (`updateDoc` devolve uma
  Promise) e só escreve o que mudou daquele slot
  (`` `saves.${slot}.progresso` ``/`` `saves.${slot}.atualizadoEm` ``, não
  o documento inteiro). Chamada: a cada `tickEconomia` (3s), depois de
  `confirmarConstrucao`/venda/melhoria, e num listener de `beforeunload`
  (melhor esforço — diferente do `localStorage` síncrono de antes, o
  navegador pode matar a aba antes dessa escrita assíncrona terminar; o
  autosave a cada tick é quem garante a maior parte da cobertura agora).
  **`ultimoProgressoSalvo`** guarda um `JSON.stringify` do último progresso
  gravado — se o próximo tick calcular exatamente o mesmo valor, a escrita
  é pulada. Isso existe porque, diferente do `localStorage` (grátis e
  ilimitado), o Firestore tem cota diária de escrita mesmo no plano
  gratuito — sem essa checagem, cada tick escreveria de novo mesmo sem
  nada ter mudado (ex: só a Estação de Tratamento sem nenhuma outra
  construção, ou o jogo parado na tela de configurações).
- `restaurarProgresso()` roda **uma vez** (guardado por
  `progressoJaRestaurado`, pra não duplicar instâncias se
  `onAuthStateChanged` disparar mais de uma vez), chamada de dentro do
  callback do `onAuthStateChanged` — não mais uma chamada direta no fim do
  arquivo, porque agora depende de uma confirmação assíncrona da sessão.
  O resto da lógica de reconstrução (recriar sprites, aplicar
  `--travada --construida`, mostrar tela de fim se `colapsada`/
  `vitoriaAlcancada`) é idêntica à versão anterior.
- `tempoJogadoSegundos` acumula corretamente entre sessões:
  `tempoJogadoAcumulado` (vem do progresso restaurado) +
  `Date.now() - inicioSessaoMs` (tempo da sessão atual), calculado em
  `segundosJogados()`.

### Gerenciar construção (clicar numa já construída): vender e melhorar

Clicar em qualquer construção **já construída** no grid (`--construida`, não
durante a colocação) abre `#painel-instancia` com as estatísticas atuais
dela (rende/tick, polui/tick, nível de melhoria) e dois botões:

- **Melhorar** — paga pra subir o nível da instância (até
  `NIVEL_UPGRADE_MAX` = 3 níveis), cada nível aplicando
  `multiplicadorUpgrade(instancia)` = `1 + nivel × MULT_UPGRADE_GANHO`
  (25% por nível, então nível 3 = +75%) sobre a **métrica principal** dela.
  Pra quem rende dinheiro (`ganhoPorTick > 0`), a métrica é o ganho — ver
  `calcularGanhoInstancia`. Pra quem não rende mas tem
  `reducaoGlobalPorTick` (só a Estação de Tratamento hoje), a métrica é a
  limpeza — ver o cálculo em `tickEconomia`. **A poluição/tick escala
  pelo mesmo multiplicador** (`calcularPoluicaoInstancia`) — de propósito:
  rende mais, também polui mais, mantendo a tensão central do jogo em vez
  de virar um upgrade "de graça". Custo do próximo upgrade
  (`custoProximoUpgrade`): primeiro nível custa 50% do preço-base da
  construção, cada nível seguinte NA MESMA instância custa 30% a mais que
  o anterior (`FATOR_CUSTO_UPGRADE` × `MULT_CUSTO_UPGRADE_REPETIDO^nivel`)
  — mesma lógica de escalonamento do preço por unidade repetida
  (`precoAtual`), só que por instância em vez de por tipo.
- **Vender** — remove a construção do grid, libera as células dela
  (`desmarcarFootprintOcupado`, pra dar pra construir ali de novo),
  decrementa `totalFabricas`/`quantidadePorTipo[tipo]` (então o **próximo**
  da mesma linha volta a ficar mais barato, já que a escala de preço é por
  quantidade possuída) e devolve `FATOR_VENDA` (70%) do que foi **investido
  de verdade** na instância — `instancia.investimentoTotal`, que é o preço
  de compra somado a todo upgrade pago nela, não o preço-base cru. Vender
  não devolve o valor cheio de propósito: comprar-e-vender em loop sempre
  perde 30%, então nunca vira uma forma grátis de resetar o escalonamento
  de preço ou farmar dinheiro.

Cada instância guarda `precoCompra`, `investimentoTotal` e `nivelUpgrade` —
todos persistidos no save (`progresso.instancias[].{precoCompra,
investimentoTotal,nivelUpgrade}`) e restaurados em `restaurarProgresso`
(com fallback pro preço-base em saves antigos, de antes desse recurso
existir, que não têm esses campos). O clique só funciona em construções
`--construida` (`.fabrica-instancia--construida{pointer-events:auto;
cursor:pointer;}` — o resto continua `pointer-events:none` de propósito,
pra não disputar com o fluxo de arrastar/soltar da colocação), e só abre o
painel se não houver colocação em andamento nem o jogo já ter terminado
(`abrirPainelInstancia` checa `estadoConstrucao`/`jogoEncerrado`). Fica
mais uma camada na cadeia do Esc, a mais interna de todas (fecha antes até
das Configurações — ver seção abaixo).

### Painel de Configurações (Esc / botão de engrenagem)

**Atualização — virou o painel "Pausado" e PAUSA de verdade.** O rótulo
dizia "Pausado", mas a economia (`tickEconomia`) e a fiscalização
(`aplicarFiscalizacao`) continuavam rodando por trás — dava pra levar multa
com o jogo "pausado". Agora, com o painel aberto (`jogoPausado()`), o tick
que cair é **ADIADO** pro fim da pausa (`ticksAdiados`, executados em
`fecharPainelConfig`), nunca descartado: uma primeira versão só dava
`return`, e pausar 1 s em volta dos 25 s pulava a multa sem perder renda
(achado do code-reviewer). E `segundosJogados()` desconta o tempo pausado
(`pausadoTotalMs`/`pausaInicioMs`), senão o "Tempo jogado" das telas de fim
contava a pausa. O botão de engrenagem virou um ícone de **pausa** (o painel nunca
teve configuração nenhuma) com `aria-label="Pausar"`; botões "Voltar ao
menu", "Sair da conta" (antes "Sair da Sessão") e "Continuar jogando". O
resto desta seção continua valendo.

`#painel-config` (mesmo padrão `.painel`/`.painel-conteudo` dos outros) é
acessível de duas formas equivalentes: a tecla **Esc** ou o botão de
engrenagem fixo no canto superior direito (`#btn-config`) — o botão existe
porque não há tecla Esc em celular/tablet. De dentro dele: **Salvar agora**
(chama `salvarProgresso()` fora do ciclo normal do tick e mostra confirmação
em `#status-config`), **Voltar ao Menu** (salva e redireciona pra
`index.html` sem encerrar a sessão) e **Sair da Sessão** (salva, remove
`parasitas-sessao` do `localStorage` e redireciona — volta a pedir login).

**Esc é "em camadas"**, não abre o painel de configurações incondicionalmente:
```js
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || jogoEncerrado) return;
  if (painelInstancia.classList.contains('aberto')) { fecharPainelInstancia(); return; }
  if (painelConfig.classList.contains('aberto')) { fecharPainelConfig(); return; }
  const haAlgoParaFechar = painelFabricas.classList.contains('aberto') || estadoConstrucao !== null;
  if (haAlgoParaFechar) { fecharPainelFabricas(); abortarColocacao(); return; }
  abrirPainelConfig();
});
```
Ordem de prioridade, do mais "por cima" pro mais "por baixo": painel de
gerenciar construção (`#painel-instancia`) → Configurações → painel de
Fábricas/colocação em andamento → (nada mais aberto) abre Configurações.
Cada Esc só fecha UMA camada, nunca duas de uma vez. Fica desabilitado
inteiramente se `jogoEncerrado` (não faz sentido pausar numa tela de fim de
jogo). **Se algum painel novo for adicionado no futuro, ele precisa entrar
nessa cadeia de prioridade antes do `abrirPainelConfig()` final**, senão Esc
vai pular direto pras Configurações em vez de fechar o painel novo.

### HUD responsivo (mobile)

**Atualização:** com o HUD-livro-caixa, o bloco mobile (ainda no FINAL do
`style.css`, pelo mesmo motivo de especificidade explicado abaixo) passou a
ser um grid — nome da empresa na primeira linha inteira, Caixa/Poluição/
Construções dividindo a segunda, barras a 100% da coluna, metas escondidas.

`.hud-fase1` não tinha nenhuma regra de responsividade — com o botão de
engrenagem novo no canto e nomes de empresa mais longos, em telas estreitas
(testado em iPhone 13, 390px) o botão sobrepunha a Caixa e as estatísticas
de Fábricas/Poluição saíam inteiramente da tela. As regras de correção
ficam no **final do arquivo `style.css`, de propósito** (não dentro do
`@media (max-width:640px)` original lá no topo, que cobre só `index.html`):
como a regra de mobile e a regra "base" de `.hud-fase1`/`.hud-stat` têm a
mesma especificidade CSS, a que vem **depois** no arquivo vence o empate —
colocar o bloco mobile antes das regras base (erro cometido e corrigido
nessa sessão) faz ele ser silenciosamente ignorado em qualquer largura de
tela. **Se mexer em `.hud-fase1`/`.hud-stat*` de novo, lembrar que existe
uma segunda definição pra mobile lá embaixo no arquivo.** A correção
também precisou de `min-width:0` no `.hud-stat--empresa` e no
`.hud-stat-texto` dele — sem isso, o `max-width`/`text-overflow:ellipsis`
do nome da empresa não tem efeito nenhum dentro de um item flex, é um
detalhe clássico (e não óbvio) do modelo de flexbox.

## Fluxo de dados entre telas

**A sessão em si (login) é gerenciada pelo próprio Firebase Authentication**
— o SDK guarda o token de sessão sozinho (IndexedDB do navegador) e
`onAuthStateChanged` é como cada página descobre se há alguém logado; não
tem mais `localStorage['parasitas-sessao']`/`['parasitas-contas']` (isso
era do sistema local antigo, removido).

Continua existindo **uma ponte em `localStorage` entre `index.html` e
`fase1.html`** — só essa, e só porque é informação efêmera de sessão de
navegação (não precisa sobreviver a trocar de navegador, então não faz
sentido pagar uma leitura Firestore só pra isso):

**`parasitas-save-ativo`** — qual save está em uso agora:
```json
{ "uid": "AbC123...", "slot": 1, "nomeSave": "...", "jogador": "...", "empresa": "...", "dificuldade": "Iniciante" }
```
Escrito por `script.js` (Começar ou Continuar) com o `uid` do Firebase Auth
(não mais um "usuário" local); lido por `fase1.js` (`lerSaveAtivo()`,
guardado em `saveAtivoInfo`) ao carregar a Fase 1. Se não existir (ex:
abrir `fase1.html` direto), a página cai em valores padrão sem quebrar —
só não autosalva nem restaura nada. **Os dados de verdade (os 3 slots, com
`progresso` de cada um) vivem no Firestore** (`usuarios/{uid}`, ver seções
acima), não mais no `localStorage`.

### Rebalanceamento econômico + neblina de poluição

Mudança de design deliberada: o objetivo da Fase 1 deixou de ser "crescer
evitando poluir" e passou a ser "crescer MUITO, o que exige poluir MUITO"
— reforça a mensagem central do jogo (a lógica perversa que levou a
empresa a esse ponto), não é só um reajuste de números.

**Novas metas**: `META_DINHEIRO` = 1.500.000 (era 90.000),
`META_POLUICAO` = 15.000 (nova), `LIMIAR_COLAPSO` = 20.000 (era 6.000).
`verificarFimDeJogo()` agora exige as DUAS metas pra vitória
(`dinheiro >= META_DINHEIRO && poluicaoTotal >= META_POLUICAO`), não só
dinheiro — não dá pra vencer sem ter poluído bastante.

**Bug real corrigido nessa passada, não repetir: só as METAS deviam
subir, não o preço/ganho/poluição de cada construção nem o dinheiro
inicial.** Uma primeira tentativa escalou TUDO junto (~16,7x
ganho/custo, ~2,5x poluição, dinheiro inicial 5.000→83.000), validado por
simulação numérica (script Python fora do repo) antes de aplicar e
mostrado ao autor pra revisão — mas o autor só tinha pedido que as DUAS
METAS subissem, não a tabela de preço/ganho de cada construção. Revertido
por completo: `custo`/`ganhoPorTick`/`poluicaoPorTick` de todas as 6
construções e `dinheiro` inicial voltaram aos valores originais (ver
tabela "Valores atuais" acima) — só `META_DINHEIRO`/`META_POLUICAO`/
`LIMIAR_COLAPSO` continuam nos valores novos. Consequência aceita
conscientemente pelo autor: com o ganho original (bem menor), bater
R$1.500.000 numa sessão demora bem mais que os ~10-15min de antes — não é
um problema a resolver, é a escolha de design confirmada.

**`penalidadeGanhoAdjacencia`** (mecânica nova, mesmo padrão de
`bonusAdjacencia`/`reducaoPoluicaoAdjacencia` — ver `calcularGanhoInstancia`
em `fase1.js`): fração NEGATIVA de ganho que uma construção tira de CADA
vizinha ortogonal, com piso em `PENALIDADE_ADJACENCIA_MAX` = -0.40 (não
deixa cair mais que 40% só por vizinhança). Aplicado na Usina Eólica
(-20%, era -10%) e na Estação de Tratamento (-20%) — as duas construções
que já reduziam poluição de outras agora também atrapalham o ganho de
quem produz do lado, de propósito: "ser do bem" tem custo real, não é só
benefício de graça. **Essa mecânica NÃO foi revertida** junto com os
números (não era o que o autor estava reclamando) — continua ativa com
os valores de preço/ganho originais. Testado com o jogo de verdade
(Playwright, fluxo real de colocação): Usina de Carvão isolada rende
R$225/tick; com uma Usina Eólica vizinha, cai pra R$180/tick (×0,80, bate
com a conta do -20% atual).

**Segunda rodada de ajuste nas usinas "auxiliares"** (pedido do autor,
depois da reversão dos números): a meta de dinheiro subiu de propósito
pra empurrar o jogador a maximizar ganho e se importar menos com
poluição — junto disso, as ferramentas de mitigação precisavam ficar
menos "óbvias de usar em excesso":
- **Usina Eólica**: `penalidadeGanhoAdjacencia` de -10% pra -20% —
  cercar uma fábrica de Eólicas agora dói bem mais no ganho (e, como o
  efeito vale pra QUALQUER vizinha incluindo outras Eólicas, também
  desincentiva empilhar muitas delas juntas).
- **Usina de Água**: ganhou `aumentoPoluicaoAdjacencia` = 0.20 (mecânica
  nova, espelho de `reducaoPoluicaoAdjacencia` — ver
  `calcularPoluicaoInstancia`, teto em `AUMENTO_POLUICAO_ADJACENCIA_MAX`
  = 0.50). Antes só dava bônus de ganho (`bonusAdjacencia` +20%) sem
  nenhuma desvantagem; agora turbina ganho E poluição das vizinhas na
  mesma proporção — o bônus deixa de ser "de graça".
- **Estação de Tratamento**: `custo` de R$5.000 pra R$9.000 (quase o
  dobro) e `reducaoGlobalPorTick` de 20 pra 12 (40% menos eficaz) — mais
  cara e limpa menos por tick, sem mexer no `penalidadeGanhoAdjacencia`
  (continua -20%, não foi repedido).

**Neblina de poluição** (feedback visual ambiental, por ESTÁGIOS — não
partícula-por-unidade, com meta em 15.000 isso quebraria performance):
reaproveita o MESMO mecanismo de partículas caindo do menu principal
(`.fuligem`/`.particula`, já existente em `style.css`/`script.js`), só
trocando quantidade/opacidade/velocidade por estágio, controlado por
`ESTAGIOS_NEBLINA` em `fase1.js` e `atualizarNeblinaPoluicao()` (chamada
de dentro de `atualizarHudPoluicao()`, só remonta as partículas quando o
ESTÁGIO muda de verdade, não a cada tick):

| Estágio | Faixa de poluição | Partículas | Opacidade | Velocidade de queda |
|---|---|---|---|---|
| 0 | 0 – 3.749 | 0 | — | — |
| 1 | 3.750 – 7.499 | 8 | 0,15–0,30 | 14–20s |
| 2 | 7.500 – 11.249 | 18 | 0,30–0,45 | 9–14s |
| 3 | 11.250+ | 30 (teto, nunca mais) | 0,40–0,60 | 5–9s |

Além das partículas, `.neblina-filtro` (novo elemento em `fase1.html`, CSS
em `style.css`) é uma camada de gradiente com opacidade crescente por
estágio (10%/22%/38%) — no estágio 3 ela também troca pra
`mix-blend-mode:saturation` com uma cor neutra (`--paper-dim`), dessaturando
a cena inteira (fundo + grid + construções) por baixo dela sem precisar
aplicar `filter` em cada elemento separado. `LIMIAR_POLUICAO_ATENCAO`/
`CRITICO` (cor do número no HUD) foram realinhados pros mesmos cortes
(3.750/11.250), pra HUD e neblina concordarem sobre "o que é grave".
Z-index em 34-35: acima de todas as construções (faixa dinâmica ~2-30),
abaixo da UI da Fase 1 (40+) — cobre a cena sem tapar HUD/painéis.
`.particula` já está coberto pelo bloco `@media (prefers-reduced-motion)`
existente (a regra não é específica do menu, pega qualquer `.particula`);
adicionei `.neblina-filtro{transition:none}` no mesmo bloco pra cobrir a
transição de opacidade nova.

**Atualização — partículas com mais variedade + meta de poluição saiu do
HUD**: o usuário achou os pontinhos originais "sem graça". Em vez de mexer
em `.particula`/`.fuligem` (compartilhada com o menu — mudar ali mudaria a
fuligem do `index.html` também, sem pedido pra isso), criei uma classe nova
só da Fase 1: `.particula-fumaca` (blob borrado com gradiente radial,
`filter:blur`, cresce de escala e rotaciona caindo — `@keyframes
cair-fumaca`, direção oposta ao `cair` original pra dar mais sensação de
dispersão). Em `atualizarNeblinaPoluicao()`, 1 a cada 3 partículas geradas
agora é um blob de fumaça em vez de ponto — mistura os dois tipos em todos
os estágios. No estágio 3 (crítico) a fumaça troca pra
`.particula-fumaca--critica`, com um gradiente puxando pro `--rust`
(mesma cor de aviso/perigo usada em outros lugares do jogo), reforçando que
aquele é o estágio mais grave. Bloco `prefers-reduced-motion` ganhou
`.particula-fumaca{animation:none;opacity:0.3;transform:none}` junto.
Também removi o `<span id="hud-meta-poluicao">` do HUD (mostrava "meta
15.000" embaixo do número de Poluição) — o HUD de Poluição agora só mostra
o valor atual, sem meta visível; a meta de Caixa (`hud-meta`, "meta R$
1.500.000") continua normalmente, não foi pedido pra tirar essa.

**Atualização — paradoxo da dificuldade + custo de manutenção**: o autor
notou que aumentar a dificuldade parecia deixar o jogo MAIS fácil. Causa:
`DIFICULDADES.Expert` tinha `multGanho: 1.3` — Expert rendia 30% mais
dinheiro por tick que o Médio nas MESMAS construções, e esse bônus de
renda mais que compensava o `multPoluicao`/`multMulta` mais altos (o
jogador chegava em `META_DINHEIRO` mais rápido, com menos tempo de
exposição à poluição, logo com MENOS risco de colapso que um jogador no
Médio). Fix: `multGanho` do Expert voltou pra `1.0`, igual às outras
dificuldades — agora `DIFICULDADES` só escala risco (velocidade de
poluição + severidade de multa), nunca dá vantagem de dinheiro. Testado
numericamente (10 Madeireiras, mesmo save): Médio e Expert renderam
exatamente o mesmo dinheiro por tick (R$1.482 líquido de manutenção),
mas o Expert acumulou 120 de poluição contra 80 do Médio no mesmo tick —
exatamente a proporção 1.5x esperada de `multPoluicao`, sem nenhum atalho
de renda escondendo o risco.

Além do fix, o autor pediu uma mecânica geral pra desincentivar "spamar"
construções sem pensar (o preço de compra e a poluição já desincentivavam
um pouco, mas empilhar construção idêntica virava sempre a jogada ótima
depois que o preço subia — ver `MULTIPLICADOR_CUSTO_REPETIDO`). Nova
seção "CUSTO DE MANUTENÇÃO" em `fase1.js`, logo antes de
`mostrarNumeroFlutuante`: cada construção cobra uma manutenção por tick
(`TICK_ECONOMIA_MS`, mesmo tick do ganho/poluição), e o custo POR
construção cresce com o tamanho da base — 2% a mais por construção além
da primeira (`MANUTENCAO_CRESCIMENTO_POR_CONSTRUCAO = 0.02`), sobre uma
base de `MANUTENCAO_BASE = 10`:

```
fator = 1 + 0.02 × (totalConstruções − 1)
manutençãoDoTick = round(totalConstruções × 10 × fator)
```

Com poucas construções o efeito é quase imperceptível (5 construções ≈
R$58/tick), mas numa base grande vira uma fatia real da receita (40
construções ≈ R$712/tick, ~9-10% do ganho bruto típico) — sem impedir
espalhar o grid, só tira a vantagem de "spam sem pensar" ser sempre
estritamente melhor que investir em upgrade/adjacência. Deduzido junto do
ganho em `tickEconomia()` (`dinheiro = Math.max(0, dinheiro + ganhoDoTick
- manutencaoDoTick)`), sem número flutuante por construção (com dezenas de
construções isso poluiria a tela de números) — só reflete no valor da
Caixa no HUD.

Ambas as mudanças foram propostas ao autor com números/mecânica explicados
antes de codar (via pergunta de múltipla escolha) — ele escolheu tirar o
`multGanho` do Expert e adicionar o custo de manutenção; as outras opções
apresentadas (multa escalada por tempo na zona crítica, fiscalização com
horário incerto, janela mais apertada só no Expert) ficam como ideias
futuras se o jogo ainda precisar de mais dificuldade depois de testado.

## FASE 2 — "O Guardião" (metroidvania)

A segunda metade do jogo, que este documento descrevia como "ainda não
construída", **existe agora**. É um metroidvania 2D em canvas, na mesma stack
do resto (HTML/CSS/JS puro, módulos ES direto no navegador, sem build step,
sem npm). Tudo mora em `fase2/`, mais `fase2.html` e `fase2.css` na raiz.

**Leia `fase2/ARQUITETURA.md` antes de mexer em qualquer coisa dela** — tem os
contratos, a paleta, como rodar e testar, e a direção de arte.

### Como chegar nela

**A Fase 2 é a continuação de um save** (out/2026, pedido do autor): só abre
depois que a Fase 1 DAQUELE save terminou (`progresso.vitoriaAlcancada` ou
`progresso.colapsada`), e o progresso dela mora no mesmo slot.

- Botão **"Fase 2: o Guardião"** no menu: abre o save mais recente com a
  Fase 1 terminada (`maisRecenteCompleto` em `script.js`) e diz qual na linha
  de baixo (`#resumo-fase2`). Sem nenhum, fica `aria-disabled` e a linha diz
  "Termine a Fase 1 de um save para liberar".
- **Continuar** (e Começar num save que continua) vai direto pra
  `fase2.html` quando a Fase 1 do save já terminou.
- As telas de fim da Fase 1 levam pra Fase 2; o link ESPERA o
  `salvarProgresso()` (a Fase 2 confere o fim na nuvem, e sair no mesmo
  instante cortava a escrita).
- `fase2.html` sem save ativo, ou com a Fase 1 do slot em aberto, volta pro
  menu (`Save.bloqueado`, conferido em `main.js`). `?debug` pula a trava.
- **Recomeçar um slot (Começar com dados novos) ou apagar** zera a Fase 2
  dele: o slot ganha `criadoEm` novo e `progressoFase2: null`, e a cópia
  local (`fase2:progresso:{uid}:{slot}`) é apagada. Em outro navegador a
  cópia velha é descartada porque foi gravada antes do `criadoEm` do slot
  (`daGeracao` em `save.js`). Antes, a cópia local vencia a nuvem vazia e
  todo save novo abria a mesma Fase 2. E Começar com os MESMOS dados
  apagava o `progressoFase2` da nuvem (o objeto do slot era montado sem ele).

### Direção de arte (corrigida pelo autor a meio caminho)

As referências são **inspiração, não gabarito**. Comparar com Hollow Knight
serve pra medir nível de acabamento, nunca pra chegar perto do visual dele.

- O lugar é uma **FLORESTA destruída e poluída**, restaurada aos poucos. Não é
  caverna, não é fábrica. Uma primeira versão virou gruta por causa de
  estalactites no primeiro plano — o plano mais próximo é o que mais define o
  lugar, porque é o mais perto e o mais escuro.
- O **Guardião é inspirado no Ori**: criatura-espírito pequena, pálida e
  luminosa, olhos grandes escuros, duas orelhas longas varridas pra trás,
  cauda com inércia. É a principal fonte de luz móvel do jogo.
  **Bicho, não máscara** (revisão pedida pelo autor): cabeça oval branca com
  dois olhos pretos e duas lâminas em pé lia como o Cavaleiro do Hollow
  Knight. Hoje: focinho curto com nariz e dois tufos na bochecha; orelhas em
  FOLHA, largas e deitadas pra trás, com nervura que acende com a
  restauração; gola de folhas no pescoço e folhinha na ponta da cauda (o
  verde `FOLHA_VIVA`, o mesmo das folhas do HUD); pernas de corço (jarrete
  pra trás) com pata clara, que aparece em chão escuro; golpe com contorno
  escuro e folhas arrancadas. **Não reintroduzir**: o sinal da mola das
  orelhas era invertido (correr e a investida as erguiam, "murchas"
  subiam) — a convenção está documentada em `_passoOrelhas`. E no ar as
  pernas usavam `3 * fase`/`5 * fase` com `fase = faseAndar`, que cresce sem
  limite: depois de alguns segundos de corrida, pular desenhava a perna como
  uma linha de 100–400 px (bug antigo, achado pelo code-reviewer). No ar a
  pose agora é fixa (frente recolhida, trás esticada).
- **O Guardião agora é SPRITE** (out/2026, pedido do autor): uma folha de 24
  quadros gerada no ChatGPT (prompt com a grade 6x4 e a pose de cada célula,
  sem foto de referência, pra não sair cópia do desenho em código), aprovada
  com ressalvas pelo `design-reviewer`. Ela é bípede, como o desenho em
  código (o autor vetou bicho de quatro patas). Pipeline:
  - `fase2/arte/preparar-guardiao.py` lê a folha original e grava o atlas
    `guardiao.png`. Precisa existir porque **a IA não respeita a grade
    pedida**: os pés da linha 1 caíam na célula da linha 2, e cortar por 256
    px decepava pés. O script acha cada quadro pelas faixas vazias, apaga a
    névoa de brilho (55% da folha tinha alfa 1..49, que virava neblina verde
    sobre o jogo), tira folhinhas soltas e o arco do golpe (o código já os
    desenha), e alinha tudo num PIVÔ comum: pé no chão nos quadros de chão,
    centro dos pixels ESCUROS do corpo em x (o centro de massa puxava pro
    rastro da investida). Folha nova → rodar o script e copiar as constantes
    impressas pra `CELULA` em `jogador-sprite.js`.
  - `jogador-sprite.js` escolhe o quadro pelo estado do `Jogador` (corrida
    1→2→3→2, sem o `corrida4`, que quebrava o ritmo; agachado na aterrissagem
    pesada; cambalhota girando no salto duplo, detectada pela queda de
    `saltosRestantes` no ar). `ArteJogador.desenhar` usa o sprite quando ele
    carregou e cai no desenho em código antes disso ou se a imagem falhar
    (`mundo.arteJogador.usarSprite = false` no `?debug` compara os dois).
  - Ficou em código: arco do golpe, onda do Canto, passe de luz, squash
    (pela metade, porque o sprite já tem a pose). Saíram os fantasmas da
    investida: cópias do sprite em alfa baixo liam como fumaça cinza.
  - Perdido com a troca (pendência, decidir com o autor): floração das
    nervuras com a restauração, piscar, cauda/orelhas com mola e a tinta do
    tema no corpo.
- Os **parasitas são inspirados na Sombra do Hollow Knight**: vulto preto
  encapuzado, fendas brancas no lugar de rosto, tentáculos saindo só da metade
  DE CIMA (em 360° leem como aranha), manto esfarrapado dissolvendo em fumaça.
- **Os parasitas agora são SPRITE** (out/2026, pedido do autor): um desenho
  por espécie gerado na Cloudflare Workers AI (skill `gemini-image`), recortado
  em `fase2/arte/parasitas/<espécie>.png`. A IA da Cloudflare não aceita
  imagem de referência e NÃO repete a criatura entre quadros (uma folha de 24
  poses do Guardião saiu com 45 quadros, quase todos iguais, e outro bicho —
  descartada); por isso a animação não vem da IA:
  - `fase2/arte/preparar-parasitas.py` escurece o corpo (é um buraco no
    mundo), tira a cor (as rachaduras laranja do Estopim acendiam sempre, e
    luz no parasita é só telégrafo), corta o fio do Tecelão e o pavio do
    Estopim (e recorta ele na esfera, sem tampa e com as rachaduras
    alisadas), apaga os canos do Cuspidor (abertura morfológica na metade de
    cima — liam como bule/máquina), engorda o Tecelão (lia como antena a
    1x), pinta a fenda que faltava no Estopim, e gera 6 quadros por
    DEFORMAÇÃO (manto ondulando, respiração, onda do rastejar, pêndulo).
    Grava o atlas `fase2/arte/parasitas.png` e imprime as constantes de
    `ESPECIES` em `entidades/parasitas-sprite.js`.
  - Em código continuam: telégrafo (o corpo incha 18%, 30% no Estopim, a fenda e a luz
    acendem), a fenda por cima do sprite com tamanho MÍNIMO (a da IA tinha
    menos de 2 px em várias espécies), piscada, flash branco de dano com a
    fenda escura, rastro, auréola, morte, fio do Tecelão. Contorno claro =
    silhueta branca deslocada 1 px em 8 direções a 0,24 de alfa. Atlas
    regerado → subir o `?v` do PNG em `parasitas-sprite.js`.
  - O espelho usa `dirSuave`: na virada o corpo afina até o perfil e abre
    do outro lado. Pivô no pé (quem anda) ou no centro (quem flutua); o
    Rastejante tem `_pivoSprite` próprio, na superfície em que está grudado.
  - `__fase2` não expõe o módulo; pra comparar com o desenho em código, no
    console: `(await import('/fase2/entidades/parasitas-sprite.js'))
    .SPRITES_PARASITAS.ativo = false`.
- **Contraste invertido** entre herói e inimigo: ele é claro sobre escuro, eles
  são buracos pretos com pontos de luz. Numa tela escura os dois continuam
  legíveis e nunca se confundem.
- **Restaurar não CLAREIA a cena** — deixa o mundo LUMINOSO. Floresta viva à
  noite, não floresta de dia. É o que mantém o jogo sombrio (pedido do autor) e
  ainda dá o salto emocional, porque o salto vem de contraste e cor.

### Estrutura

```
fase2/
  ARQUITETURA.md        contratos e direção de arte — leia primeiro
  main.js               só LIGA as peças; nenhuma regra de jogo mora nele
  dev-servidor.py       servidor local sem cache (ver abaixo)
  verificar-mapas.mjs   valida o mapa fora do navegador
  core/    mat.js (matemática/cor/ruído) · entrada.js · laco.js (passo fixo,
           hitstop, câmera, tela com DPR)
  mundo/   terreno.js · salas.js · mundo.js · salas-{raizes,varzea,clareira,
           dossel,coracao,ramos}.js
  render/  paleta.js · renderizador.js · parallax.js · terreno-arte.js ·
           particulas.js · efeitos.js · subsolo.js · silhuetas.js
  entidades/ jogador.js · jogador-arte.js · jogador-sprite.js · catalogo.js ·
             parasitas.js · parasitas-sprite.js · chefes.js · projeteis.js
  arte/    guardiao-folha-original.png (folha 6x4 gerada no ChatGPT) ·
           preparar-guardiao.py (recorta/alinha) · guardiao.png (atlas usado) ·
           parasitas/ (um recorte por espécie, IA) · preparar-parasitas.py ·
           parasitas.png (atlas animado)
  ui/      hud.js · mapa.js · paineis.js · toque/ (SVGs da Kenney, CC0)
  audio/   audio.js · musica.js (progressão, motivo, arpejo — ver acima)
  sistemas/ save.js
```

### Música, portas e subsolo (out/2026, pedido do autor)

- **Música reescrita** (`audio/musica.js`, "melhore essa música"). Antes era
  UM acorde aberto parado pra sempre, em dente-de-serra/quadrada cru a 55 Hz
  (lia como zumbido), com notas sorteadas por cima. Agora cada área tem
  progressão de 4 acordes (um por compasso; menor i–VI–III–VII, Coração
  i–iv–VI–v, Dossel maior), pad quente (dois dente-de-serra desafinados ±7
  cents por nota, num passa-baixa por voz), MOTIVO melódico composto por
  área em frases de 2 compassos (a pureza decide com que frequência aparece),
  arpejo dedilhado com eco de colcheia pontuada que cresce com a pureza, e no
  combate bumbo macio + chimbal; chefe com baixo em colcheias. A interface
  (`iniciar`, `parar`, `definirEstado`) não mudou. Volume medido igual ao da
  versão antiga (RMS offline ~0,035 suja, ~0,047 restaurada).
  Pra ouvir sem jogar: renderizar num `OfflineAudioContext` chamando
  `_tocarPasso` na mão (o agendador usa `setInterval`, que não avança
  offline) e `suspend()` pra trocar o estado no meio.
- **Portas sem abertura** (o autor: "dá pra passar mas não tem abertura").
  19 portas ficavam DENTRO da sala com parede entre elas e a borda: o jogador
  encostava numa parede desenhada fechada e trocava de sala. Corrigido nos
  mapas (caminho aberto até a borda, portas laterais com 2 tiles de altura,
  portas verticais que boiavam no ar movidas pro teto/chão — a do `dossel-03`
  agora fica no teto, o jogador chega caindo de lá). `verificar-mapas.mjs`
  acusa porta com parede na frente (erro) e porta de 1 tile na borda (aviso).
- **Fundo de subsolo**: A Fenda (`raizes-04`), O Canal Fundo (`varzea-08`) e
  O Depósito (`clareira-08`) ficam embaixo da terra e mostravam céu, sol e
  incêndio. Agora `subterranea: true` troca céu + horizonte + parallax por
  `render/subsolo.js`, e tira aves e a moldura de galho (`main.js`).
- **Silhueta do Canva no subsolo** (pedido do autor: "faça alguns elementos
  do fundo usando o criador de imagens do Canva; se ficar ruim, cancele").
  Imagem colorida não segue a paleta interpolada nem a restauração, então o
  Canva gera SILHUETA PRETA sobre branco, `fase2/arte/preparar-subsolo.py`
  vira máscara (branco + alfa) e `subsolo.js` tinge com a cor do tema em
  tempo de jogo (`tingir`, cache por cor). Ficou o emaranhado de raízes
  (`fase2/arte/subsolo/raizes.png`, plano 0,62, com o fungo pousado em pontos
  sorteados dentro da silhueta). Um monte de pedras também foi gerado e o
  `design-reviewer` mandou CANCELAR: lia como ovos e sujava a faixa do chão.
  Como baixar do Canva em resolução cheia: a API só devolve miniatura (200
  px) e a URL é assinada (mudar o tamanho dá 403); o caminho é pôr a mídia
  numa página do tamanho dela num design (`edit-design` → `insert_fill`),
  salvar e `export-design` em PNG. Isso deixa um design "Página técnica em
  branco" na conta do autor.

### Cenário por IA no Sub-bosque (out/2026, pedido do autor)

Árvores do fundo, ruínas da empresa e moldura da frente, só na área `raizes`
por enquanto ("depois te peço outras áreas"), como SILHUETA TINGIDA:
- 8 silhuetas pretas geradas na Cloudflare (skill `gemini-image`, uma por
  imagem — todas acertaram de primeira com o prompt "flat solid pure black
  silhouette ... pure flat white background"), fontes em
  `fase2/arte/cenario/fontes/`. `fase2/arte/preparar-cenario.py` vira máscara
  (branco + alfa), ENGORDA galhos finos antes de reduzir (fio de 1-2 px
  virava risco cinza serrilhado) e corta a laje preta da base das ruínas.
- `render/silhuetas.js` carrega e tinge (cache por cor arredondada a passo
  8; sai só a mais antiga). O subsolo usa o mesmo módulo.
- `parallax.js`: forma `silhuetaIA` (dado de camada como as outras).
  Árvores: `imgs` mortas e `vivas` com copa, trocadas por degradê de pureza
  que só começa a 0,35 (restaurar troca FORMA). Ruínas: `umaPorSala` — o
  plano distante quase não anda, e uma grade fixa deixava a maioria das
  salas sem ruína nenhuma; agora é uma por sala, sorteada pela semente, em
  3 de cada 4 salas, contra o fogo do horizonte. Não se curam.
- Moldura (`MOLDURA.raizes.ia`, `desenharMolduraIA`): galho morto/vivo
  ENTRANDO PELA BORDA da tela (o toco da imagem é cortado na borda do
  arquivo; solto no mundo ele aparecia cortado no meio do quadro), um por
  lado, sorteado pela sala; faixa de moita baixa e afundada. Mesma máscara
  de alfa por distância ao Guardião da moldura procedural.
- Revisado pelo `design-reviewer` (ajustes aplicados). Pra outra área: gerar
  as silhuetas dela, rodar o script, acrescentar `silhuetaIA` nas camadas
  dela em `CAMADAS` e `ia` na `MOLDURA` dela.
- **Várzea** (segunda área, mesmo esquema, silhuetas geradas no CANVA — fonte
  `.png`; o script aceita jpg ou png): buritis mortos (desfolhados) → buritis
  com copa em dois planos, o de perto ANTES da `agua` pra lâmina cobrir o
  pé; o CANO de esgoto da empresa como marco (`umaPorSala`, não se cura);
  moldura com juncos secos → vivos e faixa de aguapé. Junco nasce do chão,
  então a moldura ganhou `ia.topoNaBase`: a imagem do "topo" entra pelos
  cantos DE BAIXO, com o pivô do balanço no pé.
- **Clareira, Dossel e Coração** (mesmo esquema, Canva): troncos queimados
  → árvores jovens e a FÁBRICA caída (Clareira); a última sumaúma seca →
  copa cheia e a MÁQUINA de desmate (Dossel); árvores inchadas de bolhas →
  floridas e o LIXÃO tóxico (Coração). Molduras: viga com cabos → viga com
  trepadeira; galho com bromélias secas → vivas; tentáculo pingando →
  trepadeira florida. Base: escombros, raízes no chão, bolhas — no Coração
  a base também sara (`ia.baseViva`, faixa de bolhas vira moita).
- `umaPorSala` centrava o marco em `largura·p/2` e esquecia `+ vw/2·(1-p)`:
  ele caía perto da borda esquerda e quase nunca aparecia. Corrigido.
- Marco atrás de morro só lê se passar da linha do horizonte (silhueta só
  lê contra luz): a fábrica precisou de altura ~0,75 da tela.
- **Chão** (`render/chao.js`, atlas `fase2/arte/chao/` por
  `preparar-chao.py`): lixo e folhas caídas do Canva nas arestas pisáveis,
  em montes. Lixo some com a pureza; folha esverdeia. Desenhado depois das
  plataformas e ANTES dos perigos (espinho lê limpo). A inclinação da
  aresta é normalizada pra (-90°, 90°) — metade dos contornos corre da
  direita pra esquerda e a peça saía de cabeça pra baixo, enterrada.
- **Bichos parados** (`render/bichos.js`, criado e desenhado por
  `fauna.js`; atlas `fase2/arte/bichos/` por `preparar-bichos.py`, que acha
  as peças por componente conexo e corta o galho dos pendurados): URUBUS
  pousados na sala suja (saem cedo com a pureza; nenhum no Coração sujo,
  que é silêncio) e, na restaurada, a fauna que volta — tucano, arara,
  macaco, tatu, quati, sapo, coruja, jabuti, cutia no chão; preguiça,
  macaco-aranha, morcego, cobra e bugio pendurados do teto. Tom MÉDIO do
  terreno, nunca preto (preto com olho é parasita). Somem quando o Guardião
  chega perto. Lixo, folha e bicho evitam a vizinhança de espinho.
- **Traços soltos no fundo** (o autor reclamou de "traços aleatórios"). Eram
  quatro coisas diferentes: `galhos` com o galho escondido (acima da tela, ou
  atrás da `folhagem` de um plano mais perto) e só os galhinhos à vista, longos
  e quase retos, agora curtos, finos na proporção do galho e omitidos quando o
  galho está acima da tela; o `juncoAlto` pendurado no céu da Várzea (saiu da
  moldura); os `cabos` em arco na Clareira e a raiz solitária no Coração
  (saíram das camadas). No subsolo: frestas entre os estratos, que terminavam
  retos e deixavam lentes escuras horizontais (a base agora passa da onda da
  faixa seguinte), e as raízes em código, que se cruzavam como espetos (saíram;
  ficou o emaranhado do Canva). Regra: traço de fundo precisa estar visivelmente
  preso a alguma coisa.
- Canva: o `generate-image` só devolve miniatura de 200 px. A resolução
  cheia sai colocando cada imagem (`insert_fill`) numa página do tamanho
  exato no design técnico "Página técnica em branco" e exportando em PNG.

### Repaginada em pixel art (nov/2026, cenário NO JOGO; monstros ainda fora)

O autor quer migrar o visual da Fase 2 pra pixel art. Em 23/11/2026 o
cenário entrou no jogo (`fase2/render/pixel-arte.js`): montanhas, chão,
plataformas/cavernas, árvores, itens do chão, Guardião e animais. **Parasitas
e chefes ainda NÃO** (os parasitas estão sendo redesenhados, ver abaixo).
Tudo sai de código:
`python fase2/arte/preparar-pixel.py` (cores lidas de `render/paleta.js`).
- **Grade fixa**: 1 px de arte = 2 px do jogo (tile = 16 px de arte).
  Árvore 64x96 (4x6 tiles); plataforma 64x48 (4x3 tiles) com o chão pisável
  na linha y=14 — o que fica acima é grama/flor, decorativo.
- Por área: **5 árvores** (alta, torta, bifurcada, sumaúma + uma própria:
  jovem, buriti, emergente, ancestral), **5 ilhas de terra** (referência do
  autor: terra em torrões, pedras, pontas pendentes; cada área com solo,
  inclusões e formas próprias) e **3 lajes de caverna** (pedra angular com
  estalactites). Arquivos `<area>/arvore-N-*`, `plataforma-N-*`,
  `caverna-N-*` (`-poluida`/`-restaurada`) e folhas `arvores.png`,
  `plataformas.png`, `cavernas.png` (linha 0 poluída, 1 restaurada).
  Prévias ampliadas em `_previa/`.
- Regras que o autor fixou: mesma forma/semente nos dois estados; a TERRA
  (e a pedra) de baixo é idêntica poluída e restaurada; **nenhuma vegetação
  antes da restauração** — poluído só tem terra seca e a sujeira da área
  (cinza, óleo, brasa, pó, gosma); restaurado ganha capa de grama com franja,
  samambaia/junco/bromélia/broto, cipó e flor (caverna: musgo e fios de
  musgo). Formas naturais, nada liso e reto.
- **Paleta única** (pedido do autor): árvore usa a MESMA família das ilhas e
  do chão — casca `CASCA` (marrom-quente das raízes/galhos) e copa no verde
  da capa de grama (`grama_rampa`). Poluída: mesma casca acinzentada com a
  cor da área (`cores_arvore`); Clareira continua carbonizada.
- **Chão em pedaços** (`<area>/chao/`, folhas `chao.png` e
  `chao-preenchimento.png`): pra sortear a ordem e mudar o tamanho à vontade.
  Topo 32x48 (2x3 tiles, superfície na linha 16 = linha do tile): `borda-esq`,
  `meio-1..3`, `borda-dir`. Preenchimento 32x32 pra empilhar embaixo:
  `preenchimento-1..3`, `-esq`, `-dir`. Encaixe sem costura porque a textura
  da terra é PERIÓDICA (Voronoi num toro de 32 px) e tudo que não é periódico
  (pedra, planta, bicho, sujeira) fica longe da borda do pedaço; o
  escurecimento de profundidade estabiliza na linha 40, que é o valor que o
  preenchimento mantém. Preenchimento tem 3 variações porque um só repetido
  formava grade de pedras. Restaurado: capim, flores e bichos por área
  (caramujo/cogumelo, sapo/aguapé/junco, borboleta/joaninha/broto,
  besouro/bromélia, vaga-lume/cogumelo que brilha); poluído: nada vivo.
- **Montanhas de fundo** (`<area>/montanhas/camada-N-*.png`, 256x128,
  emendáveis nas laterais): 4 camadas por área, 1 = perto .. 4 = longe. A
  longe sobe no céu, perde contraste, tufo e tons, e mistura com a `bruma` do
  tema puxada pro AZUL; névoa sobe do pé em faixas. A frente é a MAIS ESCURA
  (`ESCURO`) — a primeira versão saiu com a escada de valor invertida (o erro
  nº 1 da ARQUITETURA). Picos desenhados de trás pra frente, cada pixel com um
  dono, pra emenda entre morros seguir a encosta (com uma reta vertical por
  vale parecia painel). Restaurado = floresta em tufos; poluído = rocha
  facetada + extras por área (cinza; várzea com lâmina d'água oleosa/limpa e
  morros redondos; linha de fogo abafada e fumaça na clareira; corte raso no
  dossel; veios e cacos tóxicos no coração).
  Restaurado tem árvores soltas na encosta e furando a crista (14% floridas,
  tons de copa sorteados por tufo; buriti na várzea); poluído, árvores mortas.
- **Teste de parallax** (`fase2/arte/pixel/_previa/parallax.html`, abrir pelo
  `fase2-dev`): céu do tema + as 4 camadas + chão sorteado + personagem
  provisório. Velocidades em relação ao chão: camada 4 10%, 3 22%, 2 38%,
  1 58%. É o ponto de partida dos números quando isso entrar no jogo.
- **Guardião em pixel art** (`python fase2/arte/preparar-pixel-guardiao.py`,
  importa os auxiliares do `preparar-pixel.py`): o modelo de IA foi só
  referência de identidade. Aqui ele é um ESQUELETO de juntas (coxa, canela,
  braço, as duas folhas, cauda de cipó) e cada pose é um punhado de ângulos,
  então a forma não muda de quadro pra quadro. Célula 40x40, pivô no pé
  (20, 37); quadros de chão assentados pelo pixel mais baixo. 17 animações /
  49 quadros, uma por estado de `jogador.js` + ataque no ar, salto da parede,
  aterrissar: atlas `pixel/guardiao/guardiao.png` + `guardiao.json` (linha,
  quadros, fps, repete). Visualizador animado em `_previa/guardiao.html`; o
  `parallax.html` já usa o Guardião correndo/parado. Efeitos que o jogo
  desenha em código (arco do golpe, onda do canto) NÃO vão no sprite, como
  já era com a folha de IA; só rastro curto da investida e brilho do canto.
- **Parasitas** (`preparar-pixel-parasitas.py` -> `pixel/parasitas/<especie>`
  .png/.json): Errante, Espreita, Cuspidor, Rastejante, Estopim e Tecelão,
  cada um com andar/flutuar/rastejar/rolar, ataque (preparar, golpe,
  recuo), dano e morte (dissolve em fumaça de baixo pra cima, olho apaga por
  último); Cuspidor tem mirar/cuspir, Estopim pavio/explosão, Tecelão
  descer/subir. Leitura da ARQUITETURA: buraco preto + olho branco, uma
  máscara só por bicho, aro claro por dentro e anel preto por fora (a prévia
  testa contra fundo escuro E claro).
- **Animais** (`preparar-pixel-bichos.py` -> `pixel/bichos/`): quadrúpedes
  por esqueleto (veado, capivara, tamanduá, quati, tatu: correr, andar,
  pastar, deitado), aves por parâmetro (ave pousada genérica, urubu, tucano,
  arara, coruja, beija-flor: pousado, bicar, asas, decolar, voar) e avulsos
  (sapo, tartaruga, preguiça, macaco, morcego, cobra).
- **Elementos do chão** (`preparar-pixel-itens.py` -> `pixel/itens/lixo` e
  `vida`): 12 + 12 itens em célula 32x24, base na última linha. A ordem é
  CASADA: o item N do lixo e o N da vida ocupam o mesmo lugar, pra restaurar
  trocar lixo por planta no mesmo ponto. Sacola, tambor, samambaia e flores
  têm quadros.
- **Chefes** (`preparar-pixel-chefes.py` -> `pixel/chefes/`), poses tiradas
  dos estados de `entidades/chefes.js` (telégrafo do vão, flash de dano e luz
  continuam em código):
  - Mãe Afogada (112x80, pivô embaixo no meio): massa escura com 9 tentáculos
    em leque, 7 fendas brancas em arco, algas e uma tira de sacola presas.
    Animações: espera, emergir, cuspir (rasgo de gosma), mergulho, ressurgir
    (respingo), ninhada (filhote brota das costas), dano, morte.
  - Máquina (84x80, pivô no chão, virada pra direita): caldeira de metal
    enferrujado MAIS CLARO que o chão, chaminé, apito, três rodas com biela,
    fornalha acesa, válvulas que acendem com a pressão, infecção preta com
    UMA fenda de olho. Animações: espera, apito (telégrafo), investida,
    atordoada, salto, vapor, dano, morte (chaminé e rodas se soltam).
  - Coração (128x128, pivô no centro): massa roxa em lobos com fissuras
    magenta, tubos de ferro fundidos, cristais e 10 veias até a borda com
    nódulos que acendem no batimento. Animações: bater (toque duplo), anel
    (incha e solta onda), lança, transição (convulsão, cristais crescem),
    dano, morte (racha e desfaz em cacos).
- `_previa/animacoes.html` roda todas as animações de chefes, parasitas e
  animais.
- **Como entrou no jogo** (`render/pixel-arte.js`, ligado em `main.js`):
  - Montanhas: as 4 camadas em espaço de tela (velocidades .58/.38/.22/.10),
    repetidas na horizontal; a última linha de cada imagem é esticada até o
    pé da tela. Substituem `desenharHorizonte` + `desenharParallax`; a poça
    de luz e os feixes (`desenharBrilhoDeFundo`, `desenharRaios`) continuam.
    Sala subterrânea segue com `desenharSubsolo`.
  - Terreno: `TerrenoPixel` monta, uma vez por sala, duas telas em resolução
    de arte (poluída e restaurada) tile a tile: miolo com `preenchimento-*`
    (esq/dir nas paredes), superfície com fatias de 16 px dos pedaços
    `meio-*`/`borda-*` (linha 16 do pedaço = topo do tile), plataformas com as
    ilhas (4 tiles = uma ilha inteira; outras larguras = pontas + miolo
    repetido), sala subterrânea com `caverna-*`. A pureza faz o crossfade.
    Os espinhos (`objetos/espinhos`, uma linha por área) são assados na
    mesma tela: apontam pra cima no chão e pra baixo no teto. Com o terreno
    em pixel, `Decor` e o lixo/folhas do Canva (`chao.js`) não são desenhados.
  - Água: `TerrenoPixel.desenharAgua` — corpo por tile em 3 faixas de
    profundidade (contada da superfície da coluna), risco de correnteza,
    lâmina animada suja/limpa na superfície e lixo (some) / vitória-régia
    (nasce) boiando. Tile vazio com água em cima ou dos dois lados (objeto
    posto dentro d'água) conta como água.
  - Sala subterrânea: `TerrenoPixel.desenharSubsolo` (terra da área em
    parallax escurecida + `objetos/raizes-subsolo` seca/viva).
  - Primeiro plano: `desenharMolduraPixel` (galho do topo, moita na base,
    toco em brasa onde a área queima) no lugar de `desenharPrimeiroPlano`.
  - Árvores: em chão de 3 tiles de largura com 5 de ar em cima, longe de
    perigo, atrás do terreno. Itens: lixo some com a pureza, vida nasce.
  - Guardião: `GuardiaoPixel` (prioridade sobre a folha por IA, que vira
    reserva); a pose sai do mesmo `SpriteGuardiao.quadro(j)` e vira o nome da
    animação; o golpe usa o progresso real do ataque.
  - Animais: `Bichos` (urubus, fauna da restaurada, pendurados), as aves de
    `Fauna` e o bicho ferido usam `pixel/bichos`.
  - Objetos e perigos (`python fase2/arte/preparar-pixel-objetos.py` ->
    `pixel/objetos/`, prévia em `_previa/objetos.png`): semente, salvamento,
    altar + emblema, fonte, fragmento, lápide, portão (quadro pela abertura),
    barreira (corpo + borda), fogo (laranja / química no Coração), galho que
    cai, fumaça, bicho preso (tora, piche, arame, anel de fogo). Desenho via
    `desenharObjeto` / `desenharBicho` / `desenharSprite`.
  - Continua em código: parasitas, chefes e os projéteis deles; céu, névoa,
    partículas e o brilho de aviso embaixo do galho.
  - Tudo cai pro desenho antigo enquanto as imagens não carregam (falha de
    rede não fica gravada: o carregador tenta de novo em 2 s).
    `fase2.html?antigo` força o cenário antigo, pra comparar.
- **Parasitas redesenhados (em andamento, fora do jogo)**: estilo novo pixel
  a pixel (máscara à mão + regra fixa de luz, um olho de lado, uma cor de
  acento por bicho). Errante aprovado (`arte/parasita-errante-pixel.py`);
  os outros cinco em `arte/parasitas-novos-pixel.py`, em revisão.

### Decisões que custaram caro e não devem ser refeitas

- **Terreno: grade de tiles pra COLISÃO, contorno orgânico pra DESENHO.** A
  física é de grade (rápida, previsível, editável em ASCII) e a silhueta vem de
  marching squares por arestas → fundir colineares → reamostrar → ruído →
  Chaikin. Colidir contra polígonos suavizados traz bug de canto e jitter por
  nada.
  - Douglas-Peucker + Catmull-Rom foi tentado e **descartado**: o RDP com
    tolerância de ~9px destruía plataformas de 4 tiles (viravam lentes) e o
    Catmull-Rom fazia overshoot nos cantos, desenhando chão fora da colisão.
    Chaikin é convexo por construção — a curva nunca escapa da forma.
  - `Terreno.em()` devolve SÓLIDO fora do mapa de propósito (impede sair
    voando da sala), mas o extrator de contorno usa `_solidoVisual()`, que não
    faz isso. **Não unifique as duas**: com a mesma regra, a fileira da borda
    não gera aresta, o contorno externo some e o preenchimento sai INVERTIDO
    (a caverna vira rocha).
  - Em junção diagonal saem duas arestas do mesmo vértice; a escolha é pela
    curva mais fechada à direita. Escolher qualquer uma funde contornos num
    laço em oito e desenha uma faixa diagonal atravessando a sala.
- **Física do jogador derivada de intenção**, não de números mágicos:
  `ALTURA_PULO` e `TEMPO_APICE` são as constantes; gravidade e velocidade
  saem de `2h/t²` e `2h/t`. Mexa nas de cima, nunca nas derivadas.
  Medido no navegador: pulo 99px (3,09 tiles de 32px), ápice 0,342s, corrida
  232px/s, investida ~95px. **Essa é a régua de todo vão de todo mapa.**
- **Plataforma de mão única: só é chão pra quem NÃO está subindo.**
  `terreno.noChao` usa uma faixa de tolerância de 2 px sob os pés; sem olhar
  `vy`, quem atravessava a plataforma de baixo pra cima "pousava" no meio do
  pulo em ~15% das passagens (recarregava pulo duplo e investida, ligava o
  coyote — dava pra pular de novo do nada — e soltava poeira/som de
  aterrissagem). E `sobrePlataforma` (que decide se baixo + pular DESCE) vem
  de `terreno.apoiadoEmPlataforma`, não do quadro em que o `mover` encaixa os
  pés: parado em cima, os pés afundam < 1 px por quadro e o encaixe só volta a
  cada ~4 quadros — com a flag só daí, baixo + pular virava pulo comum quase
  sempre.
- **Plataforma, perigo e água precisam de passe de desenho PRÓPRIO** —
  `contornos()` só extrai fronteira de tiles sólidos. Sem eles, existiam na
  colisão e não na tela (o jogador pisava no ar e morria em espinho
  invisível). A face de cima da plataforma é o elemento mais claro da cena
  depois do Guardião: legibilidade de affordance vence sutileza de atmosfera.
- **Patrulha vira pela COLISÃO, não pelo quanto andou.** O teste antigo
  ("andou menos que 60% do passo") falhava encostado numa parede: o encaixe
  da colisão empurra o corpo até 0,8 px pra trás, em valor absoluto isso
  contava como movimento, e o Errante (e o andador de `catalogo.js`) ficava
  tremendo na parede pra sempre (achado testando no `raizes-02`). Hoje usa
  `paredeDir`/`paredeEsq` do retorno de `terreno.mover`.
- **`projeteis.js` tem assinaturas NÃO uniformes** (herdado de um subagente):
  `new PocaAcida(x, y, {largura, duracao})` é POSICIONAL e usa `largura`, não
  `raio`; `new OndaChoque({x, y, dir, alcance})` viaja numa direção só;
  `new Explosao({x, y, raio})` expande em círculo. Estão anotadas no topo de
  `chefes.js`.

### Mundo

30 salas em 5 áreas, todas alcançáveis, escritas em ASCII (ver
`LEGENDA_OBJETOS` em `mundo/salas.js` — conjunto **congelado**).

| área | identidade de layout | altar |
|---|---|---|
| Sub-bosque Cinzento | horizontal e apertado, aula muda | Salto Duplo |
| Várzea Afogada | baixa e alagada, água lenta | Investida |
| A Clareira Queimada | RETILÍNEA — é a ruína da fábrica da Fase 1 | Canto |
| Dossel Cinéreo | vertical e aberto | Agarre, Planeio |
| O Coração | orgânica e fechada; não dá habilidade, cobra todas | — |

Trancas são **geometria** sempre que possível (um vão de 4 tiles já exige
Salto Duplo sem precisar de porta). `mundo/salas-ramos.js` adiciona ramos
verticais, uma tranca por habilidade duas áreas adiante e um atalho que fecha
o primeiro ciclo do mapa — foram acrescentados depois que a tela de mapa
mostrou que o mundo era uma linha reta.

**Rode `node fase2/verificar-mapas.mjs` sempre que mexer num mapa.** Ele checa
comprimento de linha (o parser completa com `.` em SILÊNCIO, e linha curta vira
buraco na borda da sala), porta sem ligação, ligação pra sala inexistente,
altar/chefe/portão sem definição, e alcançabilidade. Erro de mapa em
metroidvania só aparece jogando, e aparece tarde.

**Espaço do corpo (checagem nova do verificador):** o grafo de portas não sabe
se, DENTRO da sala, dá pra ir de uma porta à outra — e por isso deixou passar
dois bugs do `varzea-03` desde o mapa original: a saída `>` estava na fileira
d'água de baixo, numa poça fechada por piso sólido (a Várzea inteira terminava
ali, e ela é caminho obrigatório), e o salvamento `S` estava num "tronco oco"
com entrada de 1 tile de altura (o Guardião tem 44 px). Agora o verificador
inunda, a partir da chegada de cada porta, as células onde cabe o corpo (1
coluna × 2 fileiras livres, ignorando pulo/gravidade, portão e barreira contam
como passagem) e acusa PROBLEMA se as portas não se comunicam por dentro ou se
altar/semente/salvamento/fragmento/fonte/bicho preso fica num bolsão fechado.
Altura de pulo NÃO entra nessa checagem: isso foi conferido à parte, com uma
simulação da física real do Guardião (busca por manobras, habilidades ganhas
na ordem dos altares). Duas armadilhas de simulação, as duas cometidas e
corrigidas: (1) o pulo tem altura variável, e "soltar" o botão no quadro
errado corta o pulo duplo — uma versão fazia isso e acusou o altar do Planeio
inalcançável, quando ele se alcança (subida da `dossel-04` conferida degrau
por degrau); (2) simular o Guardião invulnerável faz ele andar por cima de
poço de espinho como se fosse chão — espinho/escória tem que MATAR a
tentativa, senão nenhuma trava de habilidade aparece.
Resultado (outubro/2026, depois das correções do `varzea-03`): sem habilidade
nenhuma chega-se a 8 salas e só ao altar do Salto Duplo; com o Salto Duplo,
às 30 salas e a todos os altares; e os 46 objetos (altares, sementes,
salvamentos, fragmentos, fontes, bichos presos, chefes) são alcançáveis.

### Sistemas

- **Pureza** — uma variável 0..1 por sala dirige cor, flora, densidade de
  partícula, filtro do áudio e floração do Guardião de uma vez só. É o que faz
  a restauração parecer causal em vez de um contador subindo num canto.
- **Save** — `usuarios/{uid}.saves.{slot}.progressoFase2`, campo próprio pra
  não arriscar o `progresso` da Fase 1 do mesmo slot. Grava em MOMENTOS
  (checkpoint, habilidade, semente, fragmento, chefe morto), nunca em laço —
  cota diária do Firestore. Sem sessão (só com `?debug`, fora disso volta
  pro menu) roda igual, só não salva na nuvem.
  **Semente colhida = sala restaurada, sempre**: `aplicarSave` põe a pureza
  da sala de cada semente em 1. Havia saves com a semente aberta e o cenário
  destruído — uma restauração nova (Canto em outra sala logo depois de
  colher) SUBSTITUÍA a da semente no meio, e a sala ficava parada ali. Agora
  `_concluirRestauracao` termina a anterior antes de outra começar, e
  `entrarNaSala` recalcula o tema (com o laço pausado na abertura, a sala
  restaurada aparecia suja até o primeiro passo).
- **Trilha** — sintetizada, agendada por lookahead (setTimeout tem jitter que
  destrói ritmo). A pureza abre o filtro: 354 Hz numa sala poluída, 2337 Hz na
  mesma sala restaurada.
- **Mapa** — layout DERIVADO do grafo de portas por BFS + passe de separação.
  Mexer numa sala nunca exige lembrar de mexer no mapa.
- **HUD — o ramo** (`ui/hud.js`). Era uma fila de máscaras no canto, a
  assinatura do Hollow Knight; agora a vida é um **galho que brota da borda**
  da tela, uma folha por ponto de vida. A folha se solta e cai secando no
  quadro do golpe (as máscaras estouravam ~0,8 s atrasadas por causa de uma
  vida "exibida" amortecida), se abre de novo ao curar e acinzenta com a
  fumaça (`j.sufoco`). Na ponta, um **broto** enche um quarto por fragmento
  (`FRAGMENTOS_POR_VIDA`) e no quarto vira folha nova. Embaixo, a **linha da
  área**: quantos parasitas ainda "seguram a semente" — aparece ao entrar
  numa sala, quando o número muda e quando a semente recusa, e fica fixa só
  quando a semente está livre (usa `mundo.sementeDaArea()`, novo, com cache
  limpo em `ativarSemente`/`aplicarSave`). **Uma área pode ter mais de uma
  semente** — o Sub-bosque tem duas (`raizes-01` e `raizes-03`):
  `sementeDaArea` devolve `{ total, pendentes, sala, colhida }` e `colhida`
  só é verdade com todas colhidas; HUD e mapa têm plural. Avisos em **dois canais** (título
  no alto, sussurro embaixo) com prioridade e fila — antes qualquer
  `anunciar` apagava o que estava na tela; `chave` faz nomes de sala se
  substituírem. O relógio do HUD **congela** na pausa, no mapa e na tela de
  abertura (`hud.desenhar(dt, tema, bloqueado)`). Sussurro nunca cai em
  cima da barra do chefe; no toque, barra e avisos sobem (a base é dos
  polegares). Margem segura do celular lida por uma sonda com `padding:
  env(safe-area-inset-*)`. Movimento reduzido: a folha apaga no lugar em vez
  de cair, e não há balanço.
- **Controles de toque com arte da Kenney** (out/2026, pedido do autor): os
  botões de `#toque-fase2` usam o pacote "Mobile Controls" (CC0, estilo A,
  cinza-escuro), baixado de kenney.nl. Só as peças usadas foram copiadas pra
  `fase2/ui/toque/` (com a licença), e os ícones foram recoloridos de branco
  puro pro `--paper`. A forma é o `background` do `<button data-acao>` e o
  ícone é um `<img>` com `pointer-events:none`: o toque tem que cair no
  botão, porque `entrada.ligarToque` acha a ação por `closest('[data-acao]')`
  e captura o ponteiro no alvo. A peça de direção da Kenney só tem um
  triângulo de 4 px, que sumia no escuro, por isso as setas levam o ícone de
  seta girado. O pacote não tem ícone de mapa, então o mapa usa a mira.
  Bug antigo corrigido junto: `.toque-mini`/`.toque-baixo` vinham ANTES de
  `.toque-botao` com a mesma especificidade e perdiam, então pausa, mapa e o
  botão de baixo saíam com 62 px em vez de 44/50.

### Rodar e testar

```bash
python fase2/dev-servidor.py 8766
```

`http://127.0.0.1:8766/fase2.html?debug` expõe `window.__fase2`.

**Use esse servidor, não `python -m http.server`**: o padrão responde 304 pra
módulo ES recém-editado e o navegador roda a versão antiga — o sintoma é um
`does not provide an export named X` apontando pra um export que existe.

Em painel de navegador automatizado o `requestAnimationFrame` costuma não
disparar. Não conclua que travou: avance o passo fixo na mão, que é teste
melhor de qualquer jeito (determinístico, sem flakiness de timing) — receita
completa em `fase2/ARQUITETURA.md`.

## Preferências de fluxo de trabalho do autor

- **Editar arquivos existentes de forma pontual** (tipo find & replace) —
  nunca reescrever um arquivo inteiro do zero, a não ser que a mudança
  peça explicitamente uma reestruturação grande.
- Antes de decisões de design/dimensionamento ambíguas (ex: tamanho do
  grid), **propor opções e perguntar antes de codar**, não assumir.
- Sempre **testar no navegador de verdade** antes de dizer que terminou —
  esse projeto tem histórico de rodar `python -m http.server` numa porta
  local, abrir no browser da ferramenta, clicar/testar o fluxo inteiro e
  checar o console por erros antes de reportar como pronto.
- Reaproveitar paleta/tipografia/classes já existentes em vez de inventar
  estilo novo (ex: os botões Confirmar/Cancelar da construção reaproveitam
  `.painel-confirmar`/`.painel-voltar` já usadas nos outros painéis).

## Automações do Claude Code (`.claude/`) e do Codex (`.codex/`, `.agents/`)

Configuradas via o skill `claude-automation-recommender` (plugin
`claude-code-setup`). Se algum desses arquivos não existir mais, foi
removido intencionalmente — não recriar sem pedir.

**Arquivos de instrução** (mantenha os pares em sincronia ao mudar regra):
`CLAUDE.md` (Claude Code) e `AGENTS.md` (Codex) têm o MESMO conteúdo, só o
nome da ferramenta muda; `DESIGN.md` é o sistema de design; este arquivo é o
contexto completo; `fase2/ARQUITETURA.md`, os contratos da Fase 2. As skills
existem em `.claude/skills/` e espelhadas em `.agents/skills/`; os hooks em
`.claude/hooks/` e espelhados em `.codex/hooks/` (`.codex/hooks.json`); os
revisores em `.claude/agents/` e `.codex/agents/*.toml`.

- **Skills** (`.claude/skills/`):
  - `testar-fluxo` — roteiro de teste manual completo (subir o
    `fase2/dev-servidor.py`, Menu → Novo Jogo → Fase 1 → construção →
    Fase 2, telas de celular e baixa, checar console). Invocável pelo
    usuário (`/testar-fluxo`) ou pelo Claude.
  - `atualizar-contexto` — instrui o Claude a manter este próprio arquivo
    (`CONTEXTO-PROJETO.md`) atualizado depois de mudanças relevantes, sem
    precisar ser pedido. Só o Claude invoca (`user-invocable: false`).
- **Hooks** (`.claude/settings.json`, scripts em `.claude/hooks/*.py`):
  - `PostToolUse` em Edit/Write de `style.css` (→ `?v` igual nos TRÊS
    HTMLs), `script.js`, `fase1.js`, `fase2.css`, `fase2/main.js` → lembrete
    do cache-busting; em qualquer outro `.js` de `fase2/` → lembrete de subir
    o `?v` do `main.js` e chamar função nova de outro módulo com `?.`.
  - `PreToolUse` em Edit/Write de `firestore.rules` → força confirmação
    extra antes de aplicar (arquivo que controla segurança de dados reais
    de usuário).
- **Subagents** (`.claude/agents/`):
  - `code-reviewer` — revisão de lógica antes de push, atenção especial à
    matemática isométrica/economia/estado de construção de `fase1.js`.
  - `security-reviewer` — revisão focada só em `firestore.rules`,
    `firebase-config.js` e no fluxo de login/senha de `script.js`.

## O que falta / próximos passos possíveis

- **Venda e melhoria por instância** (clicar numa construção do grid) só
  afeta a métrica principal dela (ganho, ou a redução global da Estação de
  Tratamento) — não escala `bonusAdjacencia`/`reducaoPoluicaoAdjacencia`/
  `penalidadeGanhoAdjacencia` (os efeitos que uma construção dá às
  vizinhas, positivos ou negativos). Foi decisão deliberada
  pra não empilhar upgrade com adjacência de forma difícil de comunicar no
  card/painel, mas é um ponto de rebalanceamento possível se upgrade em
  Usina de Água/Eólica parecer fraco perto de melhorar uma Fábrica.
- Rotação de pegada (2x1 ↔ 1x2) já existiu e foi removida a pedido do
  usuário — a infraestrutura de pegada multi-célula continua, reintroduzir
  é reversível (ver seção "Rotação" acima).
- **Poluição afeta o jogo de verdade**: multa periódica proporcional
  (fiscalização), e cruzar `LIMIAR_COLAPSO` termina a partida. As duas telas
  de fim da Fase 1 agora levam pra Fase 2, que existe (ver a seção "FASE 2").
  O que falta lá é playtesting humano de balanceamento, texto de lore nas
  lápides, e áudio/idioma nas opções.
- **Contas de verdade (Firebase Auth) + saves na nuvem (Firestore) + apagar
  save já funcionam** (login obrigatório com e-mail/senha real,
  recuperação de senha por e-mail, 3 slots reais por conta sincronizados
  entre dispositivos, progresso da Fase 1 salvo e restaurado, botão de
  apagar por slot com confirmação em duas etapas). Isso substitui o
  sistema local antigo (removido). `firebase-config.js` já está preenchido
  com as chaves reais do projeto `parasitas-de-poluicao` (Authentication
  com E-mail/senha ativado, Firestore criado com as regras de
  `firestore.rules` publicadas).
  - **Validação em duas camadas** (o sandbox de testes automatizados desta
    sessão bloqueia o navegador controlado por Playwright de alcançar o
    CDN do Firebase, `gstatic.com` — `curl` alcança por uma rota de rede
    diferente, mas o Chromium do sandbox não):
    1. **Lógica do app**: criei localmente 3 módulos-stub (deletados
       depois, nunca commitados) que imitam a API real do SDK guardando
       dados em `localStorage` em vez de bater na rede, troquei os
       `import` de `script.js`/`fase1.js` pra apontar pra eles
       temporariamente, e rodei o fluxo completo num navegador de verdade:
       criar conta, e-mail duplicado, senha errada, esqueci senha, criar
       save, construir uma fábrica, autosave real, voltar pro menu e ver o
       slot refletir o progresso, apagar save, sair da sessão (rodapé E
       painel de Configurações), recarregar um save existente e ver a
       construção reaparecer no grid — tudo passou.
    2. **Projeto Firebase real**: sem conseguir abrir o navegador contra
       ele, chamei as APIs REST do Firebase direto via `curl` (que tem
       acesso de rede de verdade) usando as chaves reais: criei uma conta
       de teste via `identitytoolkit.googleapis.com` (confirma que
       Authentication + E-mail/senha estão ativados), escrevi no
       PRÓPRIO documento Firestore autenticado (sucesso) e tentei escrever
       no documento de outra conta (barrado com `PERMISSION_DENIED` —
       confirma que as Regras publicadas estão funcionando de verdade, não
       só "coladas mas inativas"), e apaguei a conta/documento de teste
       depois, sem deixar lixo no projeto.
  - Antes disso, também confirmei via `curl` que todas as funções
    importadas (`createUserWithEmailAndPassword`, `onAuthStateChanged`,
    `updateDoc`, `deleteField` etc.) existem de verdade no arquivo real do
    SDK na versão pinada (12.18.0).
  - **O que ainda não foi testado**: o fluxo completo dentro do JOGO em si
    (não via API crua) contra o projeto real, porque isso exige um
    navegador de verdade (não o Playwright sandboxed) — o autor testando
    no próprio iPad/navegador é o próximo passo. A lógica em si (camada 1)
    e a infraestrutura Firebase em si (camada 2) já foram validadas
    separadamente; só falta ver as duas juntas rodando de verdade.
  - **Pegadinha de teste descoberta nessa sessão, não é bug do jogo**: no
    Playwright desse sandbox, `page.waitForURL(...)` e os listeners de
    `console`/`pageerror` **não funcionam** depois de uma navegação
    disparada via `window.location.href` de dentro de um `<script
    type="module">` (o botão Começar, "Voltar ao Menu", "Sair da Sessão"
    fazem isso) — a URL muda, mas o Playwright para de "ver" a página nova
    (parece que travou, sem erro nenhum). Confirmado que **não é bug real**
    comparando com `page.goto()` direto pra mesma URL com os mesmos dados
    em `localStorage`: funciona perfeitamente, título atualiza, tudo certo.
    Workaround usado nos testes: depois de uma navegação dessas, dar
    `await page.reload()` — reestabelece o rastreamento do Playwright sem
    perder nada (o jogo já carregou o progresso real do Firestore, um
    reload só re-executa o mesmo carregamento). Um navegador de verdade
    (fora do Playwright) nunca teve esse problema.
  - Sem exportar/importar save manualmente (hoje não faz falta, já que os
    saves sincronizam sozinhos entre dispositivos pela nuvem).
  - Sem deleção de CONTA (só de save/slot individual) — apagar a conta
    inteira do Firebase Auth não foi pedido nem implementado.
- ~~4 construções novas usavam sprites SVG placeholder~~ — **resolvido**: o
  autor gerou a arte final via IA a partir das descrições de prompt e
  mandou os PNGs, já trocados em `FABRICAS` e commitados; os SVGs foram
  removidos do repositório (ver seção de imagens no topo do arquivo).
- Valores de balanceamento (multiplicadores de dificuldade, `FATOR_MULTA`,
  `FISCALIZACAO_INTERVALO_MS`, `META_DINHEIRO` = 1.500.000, `META_POLUICAO`
  = 15.000, `LIMIAR_COLAPSO` = 20.000, custo/ganho/poluição das 6
  construções) são ajustados por raciocínio + simulação numérica (script
  Python fora do repo, testando estratégias "guloso" vs "constrói e
  deixa acumular") + automação de navegador — não por playtesting humano
  longo. Vale jogar de verdade pra sentir o ritmo e ajustar se ainda
  estiver monótono ou rápido
  demais.
- **Trancas de habilidade fracas depois do Salto Duplo (decisão de design
  pendente, perguntar ao autor)**: a simulação de progressão mostra que, com
  só o Salto Duplo, todas as 30 salas e todos os altares já são alcançáveis —
  o vão de espinhos do `varzea-03` que o comentário diz que "SÓ a investida
  vence" se cruza com pulo + pulo duplo (alcance horizontal ~7 tiles contra 6
  de vão), e portões/barreiras não isolam nenhuma sala nem objeto. Não é trava
  (o jogo fica mais permissivo, não impossível), mas a ordem pensada das áreas
  não é garantida. Apertar exige mexer em mapas — não foi feito sem perguntar.
- Painel "Pausado" da Fase 1 (Esc / botão de pausa) cobre salvar/menu/sair — não
  tem ainda opções de áudio, idioma, ou dificuldade-em-tempo-real (a
  dificuldade é fixada na criação do save, não muda depois).
- **Cache dos módulos da Fase 2**: só `fase2/main.js` tem `?v=N` em
  `fase2.html`; os outros módulos (`ui/hud.js`, `entidades/*`...) são
  importados sem versão, e o GitHub Pages guarda cache por ~10 min — logo
  depois de um deploy o navegador pode misturar módulo novo com velho. As
  mudanças até aqui foram feitas compatíveis nos dois sentidos, mas a
  solução de verdade é um import map em `fase2.html` mapeando cada módulo
  pra uma URL versionada (import map remapeia URL relativa também, não só
  especificador "nu").

## Como configurar o Firebase

**Já feito nessa sessão** — projeto `parasitas-de-poluicao` criado,
Authentication (E-mail/senha) ativado, Firestore criado com as regras de
`firestore.rules` publicadas, `firebase-config.js` preenchido com as
chaves reais. Validado direto via API (`curl`): criar conta funciona,
escrever no próprio documento funciona, escrever no documento de outra
conta é barrado pelas regras. Passo a passo abaixo fica de referência —
útil se precisar recriar o projeto do zero algum dia, ou se outra pessoa
for rodar o jogo com a própria conta Firebase separada. Tudo no plano
**gratuito (Spark)**, não pede cartão de crédito.

1. Acesse **https://console.firebase.google.com**, entre com uma conta
   Google, clique em **"Adicionar projeto"**. Dê um nome (ex:
   `parasitas-de-poluicao`), pode desativar o Google Analytics (não é
   usado aqui) e criar o projeto.
2. No menu lateral, **Build → Authentication → Get started**. Na aba
   "Sign-in method", escolha **"E-mail/senha"** e ative a primeira opção
   ("Email/Password"). Salvar.
3. No menu lateral, **Build → Firestore Database → Create database**.
   Escolha um local (qualquer região próxima serve) e comece em
   **modo de produção** (não "modo de teste" — as regras de segurança do
   passo 5 cuidam do acesso). Criar.
4. No menu lateral, clique na engrenagem ⚙ ao lado de "Project Overview" →
   **Project settings**. Na aba "General", role até "Your apps", clique no
   ícone **`</>`** (Web) pra registrar um app novo. Dê um apelido
   qualquer (ex: `web`), **não** precisa marcar Firebase Hosting. Depois de
   criar, o Firebase mostra um bloco `const firebaseConfig = { ... }` —
   **é exatamente esse objeto que preciso** (apiKey, authDomain,
   projectId, storageBucket, messagingSenderId, appId).
5. Ainda no Console: **Firestore Database → aba Regras** → apague o que
   estiver lá e cole o conteúdo do arquivo `firestore.rules` deste
   repositório → **Publicar**. Sem isso, o Firestore fica com as regras
   padrão restritivas de "modo de produção" e ninguém consegue ler/escrever
   nada, nem o dono da conta.
6. Me manda o objeto `firebaseConfig` do passo 4 (pode colar aqui no chat
   — como já foi explicado em `firebase-config.js`, essas chaves não são
   segredo, a segurança real está nas Regras do passo 5) que eu preencho
   `firebase-config.js` e testo o fluxo completo (criar conta, logar,
   salvar, restaurar, apagar save) num navegador de verdade antes de
   confirmar que está tudo funcionando.

Depois de configurado, o app do Firebase criado no passo 4 já é o único
que esse projeto precisa — não é necessário repetir os passos 1–4 de novo
pra nada (Authentication e Firestore são serviços do PROJETO, não do app
web individual).
