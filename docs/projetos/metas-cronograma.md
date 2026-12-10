# VBM Metas e Entregas (mockup do cronograma) — `/VBM-Metas-Cronograma/`

Protótipo navegável de planejamento de metas e entregas: balões de entrega por trilha, Gantt no
mesmo desenho do Portal e tabela, todos sobre a mesma linha do tempo.

> **É um mockup.** Não tem API, não tem banco e não grava nada no servidor. Os dados são fictícios
> (`src/dados.js`) e as alterações do usuário ficam só no navegador dele (`localStorage`, chave
> `vbm-cronograma-metas`). O botão **Restaurar exemplo** volta ao estado original.
>
> A tela **ainda não aparece na página inicial do Portal**: o acesso é pelo endereço direto.

## Endereço

```
https://<host-do-portal>/VBM-Metas-Cronograma/
```

Em desenvolvimento, com o Portal rodando na porta 8099: `http://localhost:8099/VBM-Metas-Cronograma/`.

## Arquivos

| Arquivo | O que é |
|---|---|
| `portal.js` | montagem no Portal: cache dos assets e bloqueio dos arquivos internos da pasta |
| `index.html` | página: barra superior do Setup Dashboards + `<main id="raiz">` + bundle |
| `assets/app.js` | **bundle React gerado** por `build.js` (não editar à mão) |
| `assets/css/lss.css`, `assets/css/setup-dashboards.css` | cópias verbatim do VBM Lean Six Sigma — tokens `--d-*`, cartões, abas e o Gantt `.gt` |
| `assets/css/poppins.css` | Poppins local (sem Google Fonts: a rede corporativa é fechada) |
| `assets/css/cronograma.css` | componentes próprios desta tela (`.cr-*`), só com tokens do Portal |
| `assets/js/setup-dashboards.js` | engrenagem: tema, idioma, formato numérico e usuário |
| `assets/images/vale-logo.svg` | logo do repositório |
| `src/` | fonte React (JSX), não servido |
| `build.js`, `package.json` | empacotamento (devDependencies: react, react-dom, esbuild) |

## Como alterar e publicar

```bash
cd VBM-Metas-Cronograma
npm install          # react, react-dom e esbuild (só em desenvolvimento)
npm run build        # gera assets/app.js
npm run dev          # igual, com sourcemap e sem minificar
```

Depois do build, **suba o `?v=` no `index.html`** (CSS e JS), senão o navegador do usuário continua
com o arquivo antigo — o `portal.js` guarda os assets por um ano quando vêm com `?v=`.

O Databricks App **não roda build no deploy**: o `assets/app.js` vai versionado no repositório,
como o `assets/app.js` do AIP Goals.

## Estrutura do código (`src/`)

| Arquivo | Responsabilidade |
|---|---|
| `index.jsx` | registra os textos no Setup Dashboards, traduz a barra e monta o React |
| `App.jsx` | título, indicadores, filtros, abas, atalhos de teclado e a gaveta |
| `estado.js` | reducer com histórico (desfazer/refazer), cascata das dependências, caminho crítico, carga e persistência |
| `useArrasto.js` | gesto de mover, redimensionar e ligar (pointer events + `requestAnimationFrame`) |
| `Roadmap.jsx` | balões por trilha, dependências em SVG, linha de hoje e faixa de carga |
| `Gantt.jsx` | o Gantt do Portal (classes `.gt`) com as barras arrastáveis |
| `Tabela.jsx` | a mesma lista em planilha, ordenável — caminho acessível sem arrasto |
| `Gaveta.jsx` | edição completa da entrega selecionada |
| `dados.js` | trilhas, pessoas e entregas fictícias; `LOTACAO` da faixa de carga |
| `util.js` | escala de tempo (mês absoluto), rótulos, cores por situação e distribuição em faixas |
| `i18n.js` | textos pt-BR/en e a ponte com o `VBMSetup` |

### Modelo de dados do protótipo

```js
{ id, titulo, trilha, responsavel, bu,
  inicio,      // dia absoluto, 0 = 01/01/2026 (BASE)
  dur,         // dias; 0 = marco (data única)
  situacao,    // planejada | andamento | risco | concluida
  progresso,   // 0..100
  deps: [],    // antecessoras (fim-para-início)
  esforco,     // pessoas alocadas, usado na faixa de carga
  marco, nota }
```

O tempo é sempre **dia absoluto em inteiro** (dias desde 01/01/2026): somar e comparar prazos no
meio do arrasto não passa por `Date` nem por fuso horário. O fim é o último dia da entrega,
inclusivo (`inicio + dur − 1`).

**O mês não trava nada.** Uma entrega pode começar no dia 14 de um mês e terminar no dia 2 de
outro; a régua de meses desenhada ao fundo é só guia visual, com larguras diferentes (28 a 31
dias). Em `dados.js` as datas são escritas como no calendário (`2026-10-05`) e viram dia absoluto
na carga.

## Cabe na tela (sem rolagem)

A página ocupa a altura da janela e **não rola**: quem se ajusta é o cronograma.

- O quadro é medido (`ResizeObserver`) e o **pixel por dia** sai dele:
  `(largura do quadro − coluna das trilhas − 18 px) / 730`. Os dois anos inteiros ficam à vista,
  sem rolagem lateral.
- A **altura da faixa** é o que sobra, dividido pelo número de faixas de todas as trilhas, entre
  30 px e 72 px. Abaixo de 46 px o balão entra em modo compacto: título, situação e prazo na mesma
  linha.
- Mudou o tamanho da janela, entrou em **tela cheia** (botão no topo; a barra superior sai de cena)
  ou abriu a gaveta de edição (a página encolhe no lugar de ficar escondida atrás dela) — o
  cronograma se refaz sozinho.
- Se as entregas se empilharem a ponto de não caber nem com a faixa mínima (tela muito baixa, como
  um notebook a 150 %), a faixa para de encolher e aí sim o quadro rola na vertical.
- A tela não tem título próprio nem cartões de resumo: o nome vem da barra superior do Portal e o
  espaço todo é do cronograma.
- No celular a página volta a rolar normalmente: nada caberia numa tela de 390 px.

O Gantt tem linha por entrega, então com muitas entregas ele rola na vertical dentro do cartão,
como qualquer Gantt — as linhas foram encurtadas para caber o máximo possível.

## O que a tela faz

- **Arrastar** o balão move a entrega. Como a escala é em dias e cada pixel vale menos de meio dia,
  o cartão acompanha o cursor sem tranco, sem encaixar em mês nenhum; uma etiqueta mostra as datas
  mudando enquanto se arrasta. Arrastar na vertical muda de trilha.
- **Ponta esquerda** muda só a data de início; **ponta direita**, só a data de fim. O **ponto azul
  fora da borda direita** cria uma dependência no balão de destino (ligações circulares são
  recusadas com aviso).
- Na gaveta, **Início** e **Fim** são campos de data: mudar o início leva o fim junto (a duração
  não muda); mudar o fim mexe só na duração.
- **Reposicionar sucessoras** (ligado por padrão) empurra quem depende da entrega movida, sem nunca
  puxar ninguém para trás — a folga existente é preservada.
- **Caminho crítico** (cadeia mais longa) em azul mais forte; **linha de hoje** tracejada.
- **Faixa de carga** soma as pessoas alocadas por mês e fica âmbar/vermelha acima do limite da equipe.
- **Desfazer/refazer** (Ctrl+Z / Ctrl+Shift+Z); setas movem a entrega selecionada um dia por vez
  (com Alt, uma semana), Shift+setas mudam a duração, Delete exclui.
- **Escala** mês / trimestre / semestre, filtros por situação, unidade e busca.
- **Exportar JSON**, **Tela cheia** e **Imprimir** (CSS de impressão esconde barra, filtros e gaveta).
- **Dependências**, **Carga** e **Reposicionar sucessoras** ficam no cabeçalho do cartão, porque
  controlam a vista e não filtram os dados.

## Design

Segue a skill `vbm-design` e a `setup-dashboards`: nenhuma cor fora de token, Poppins local, tema
claro/escuro pela engrenagem, textos fixos com `data-i18n` (pt-BR/en), foco visível, alvos de 44 px
no toque e `prefers-reduced-motion` respeitado. O Gantt usa as mesmas classes `.gt` do VBM Lean Six
Sigma para a tela não destoar do resto do Portal.

Responsividade no padrão da skill `ajuste-responsividade`: 390 px, notebook a 125–150 % (~1280×600),
1440, 1920 e acima — sem rolagem lateral da página em nenhum tamanho.

## Quando virar aplicação de verdade

O `portal.js` já está no molde das outras aplicações: basta montar a API em
`BASE + '/api'` (como o AIP Goals faz) e trocar `src/dados.js` por chamadas ao servidor. O resto do
código não conhece a origem dos dados — tudo passa pelo reducer de `estado.js`.
