# AIP Goals

Leva cada meta de AIP das BUs de VBM (Brasil, Canadá e International Refineries) do desdobramento do COO até o Goal Card
aprovado, versionado e rastreável, no lugar do PPT e do e-mail. Especificação funcional e técnica:
[`VBM-Aip-Goals/docs/ESPECIFICACAO-TECNICA.md`](../../VBM-Aip-Goals/docs/ESPECIFICACAO-TECNICA.md) e
[`VBM-Aip-Goals/docs/LEVANTAMENTO-REQUISITOS.md`](../../VBM-Aip-Goals/docs/LEVANTAMENTO-REQUISITOS.md).

- **Endereço:** `/VBM-Aip-Goals/`
- **Código:** `VBM-Aip-Goals/`
- **Acesso:** qualquer usuário autenticado (identidade pelo proxy) abre e lê o app, sem passar pela regra do Portal (`IBP.USERS`); só editar e aprovar dependem dos papéis. Papéis por BU e por ciclo na `PM.AIP_PAPEL`
- **Stack:** Node/Express (`aip-goals-api.js` + `aip-goals-banco.js`) + HTML/JS numa página única; Azure SQL, schema `PM`
- **Situação:** Início, Goals Matrix, T02, AIP Goals (T03), T04 Goal Card, T06 Versões, T07 Action Log e T11 Configuração do ciclo publicados (a T01 Minhas pendências foi retirada, D-14), ligados ao banco (`BDIBPBMSA_DEV`, schema `PM`); demais telas do catálogo em construção


## Modelo de acesso e aprovação (D-09, D-10 — 17/11/2026)

- **Aprovação por níveis cadastrados por ciclo (D-53)**, em ordem (ex.: área reguladora das metas, diretor das BUs, COO): qualquer aprovador do nível do card
  aprova ou devolve; só a aprovação do último nível é final. Devolvido, o card volta ao nível que pediu a correção.
- **Pontos focais** (grupo por BU): preenchem, submetem, recolhem e resubmetem os Goal Cards da BU.
- **Aprovadores**: decidem e veem todas as BUs (T02 Painel do ciclo).
- **Consulta**: só leitura (metas, Goal Cards, versões e Action Log); a API recusa escrita com 403.
- **Leitura aberta (D-11):** todos os usuários veem todos os dados de todas as BUs; a edição cabe só aos
  pontos focais da própria BU, conforme o cadastro no banco (`AIP_PAPEL`).
- **Regras ajustadas (D-12):** sem alerta de pendência parada (RN-14 retirada); soma dos pesos garantida na gravação
  (RN-16); card Aprovado reabre dentro da janela inicial do ciclo e, depois, só via Change Request (RN-17).
- **Edição pelo administrador (D-16):** o administrador edita os Goal Cards de todas as BUs, nas mesmas situações
  dos pontos focais.
- **Ajuste pendente no protótipo:** os dados de exemplo e a T02 ainda mostram dois níveis (Diretor da BU e P&CI/COO)
  e o alerta de pendência parada; a API ainda filtra a leitura por BU e a T03 mostra o alerta de soma dos pesos;
  passam às regras D-09 a D-12 na próxima entrega.

## Navegação e layout (D-17, D-19 — 17 e 18/11/2026)

- **Menu no topo:** Início, Goals Matrix, AIP Goals, Aprovações, Action Log e **Administração** (o Painel do ciclo está oculto: fora do menu
  e sem rota, mas mantido no código). Aprovações e Action Log: grupo de aprovação e administrador; Administração (configuração): só o administrador (D-28). Abre no clique,
  fecha ao escolher, ao clicar fora ou com Esc; fica destacado quando uma tela dele está aberta e some se o perfil
  não vê nenhuma das telas. No modo gaveta (até 1080 px), as telas aparecem recuadas sob o título.
- **Layout comum:** todas as telas, menos o Início, ocupam a largura da janela (`body.is-largo`) com margens
  fluidas; o topo sobe por trás da barra de vidro, então a foto começa no alto da tela; atualizar e tela cheia
  ficam no canto superior direito (`.topo-acoes`); os blocos usam cinza suave com borda leve. Sem a pílula
  "Dados de exemplo". Em tela cheia, a barra com o menu continua visível.
- **Dados sempre atuais:** toda leitura da API vai direto ao servidor (`cache: no-store` e marca de tempo na URL). Depois de
  qualquer gravação com sucesso, a página descarta o que guardou e recarrega o Início e a tela aberta, sem F5; aba com
  alteração ainda não salva não é sobrescrita. Ao voltar para a aba do navegador (no máximo a cada 30 s), também atualiza.
## Arquivos

| Arquivo | O que é | Público? |
|---|---|---|
| `index.html` | página única: só a marcação (890 linhas, 60 KB). O estilo e o script saíram para `assets/` em 04/12/2026 | sim |
| `assets/app.css` | todo o estilo da aplicação (tokens e componentes `vbm-design`, barra `setup-dashboards`, as telas e a camada `[RESPONSIVO]`), na ordem em que estava no `<style>` | sim |
| `assets/setup.js` | configuração que roda antes de tudo (`window.VBM_SETUP`, tema e idioma guardados), o que era o 1º `<script>` | sim |
| `assets/app.js` | a aplicação: uma IIFE com todas as telas, na ordem Utilitários/T01 · T02 · T03 · T13 · T04 · T11 · T07 · T06 · T14 · T12 · menu | sim |
| `assets/livro-pdf.js` | Export PDF (D-80): monta o livro 16:9 a partir dos dados lidos e abre a impressão; função `html()` pura, com teste |
| `assets/css/poppins.css` | Poppins local (faces embutidas) | sim |
| `assets/images/Fundo_VBM_2400x1145.webp` | fundo dos três minerais (Início, T02, T03 e T04 no tema escuro) | sim |
| `assets/images/Fundo_VBM_claro_2400x1145.webp` | versão clara do mesmo fundo (Início e T02 no tema claro) | sim |
| `portal.js` | montagem no Portal (pool próprio, health, router, bloqueio dos arquivos internos) | não |
| `aip-goals-api.js` | rotas e regras (mesmo router no Portal e no standalone) | não |
| `aip-goals-banco.js` | leitura e gravação no Azure SQL (schema `PM`), nos formatos das telas | não |
| `server.js` | app standalone para desenvolvimento (porta 8020) | não |
| `tests/` | testes `node --test` (API com a fonte de exemplo, fonte do banco com banco simulado, bloqueio de arquivos); os dados de exemplo ficam só aqui | não |
| `README.md` | documento da pasta (telas, estrutura, API, como rodar) | não |
| `database/` | migrações `000…016`, scripts de produção (`prd/`), DER (`der/`) e a ordem de ligação das telas (`README.md`) | não |
| `docs/` | especificação técnica e levantamento de requisitos (cópia do documento de especificação) | não |

## Arquitetura do front-end (refatoração de 04/12/2026)

A página era um arquivo só de 632 KB, com o estilo e a aplicação dentro do `index.html`. Agora:

```
index.html  (60 KB, só marcação)
 ├─ <link  href="assets/app.css?v=20261204">   linha 9, antes de tudo
 ├─ <script src="assets/setup.js?v=20261204">  penúltima linha do body
 └─ <script src="assets/app.js?v=20261204">    última linha do body
```

- **Mesma ordem de execução.** Os três blocos saíram byte a byte e foram substituídos no lugar exato onde estavam,
  então nada mudou de momento de carga: o CSS continua antes da primeira pintura e o `setup.js` continua antes do
  `app.js` (ele é quem cria `window.VBM_SETUP`, o tema e o idioma que o `app.js` já encontra prontos).
- **Cache.** O `portal.js` serve `assets/` com `Cache-Control: public, max-age=31536000, immutable` quando a URL tem
  `?v=` e `max-age=300` quando não tem. Assim o navegador baixa os 560 KB de estilo e script **uma vez** e, nas
  visitas seguintes, só o `index.html` (60 KB) volta pela rede. Para publicar uma versão nova, troque o `?v=` das
  três linhas do `index.html` — é o único lugar.
- **`[hidden]` numa regra só.** O arquivo tinha 32 regras `.x[hidden] { display: none }`, uma por componente, porque
  uma classe com `display:` vence o `[hidden] { display: none }` do navegador. No lugar delas há uma regra global no
  topo do `app.css`: `[hidden] { display: none !important; }`. Vale para os componentes que ainda vão existir — era
  essa a origem de dois defeitos já corrigidos (barra de aprovação em lote e pílula de contagem aparecendo vazias).
  Três regras foram mantidas de propósito, porque escondem o **vizinho ou o pai** de um elemento oculto
  (`.dd-alerta-linha:has(#ddAlerta[hidden])`, `.vista:has(> .acesso-bloqueio:not([hidden]))` e
  `body.is-largo .page:has(#vistaAprov:not([hidden]))`).
- **`url()` no CSS é relativo ao CSS.** As três imagens de fundo passaram de `url('assets/images/…')` para
  `url('images/…')`: dentro de `assets/app.css`, o caminho antigo apontaria para `assets/assets/images/`.
- **O `app.js` continua uma IIFE.** Não foi quebrado em módulos de propósito: as telas compartilham centenas de
  nomes pelo fechamento (estado do ciclo, helpers de formato, referências de elementos). Separar significaria
  promover todos eles a um namespace — muito risco de regressão para nenhum ganho de funcionamento. Em troca, o
  arquivo tem no cabeçalho o mapa das seções e cada seção começa com um comentário de bloco.

## Telas (vistas pelo hash)

| Vista | Tela | Situação |
|---|---|---|
| `#inicio` (padrão) | T00 Início: abertura do ciclo | publicada |
| `#desdobramento` | Goals Matrix: desdobramento CEO → COO → BUs | publicada |
| `#painel` | T02 Painel do ciclo (P&CI/COO e administrador) | publicada |
| `#metas` | T03 AIP Goals (recorte do usuário) | publicada |
| `#goal-card?card=` | T04 Goal Card (também em popup pela T03) | publicada |
| `#versoes?card=&de=&para=` | T06 Versões (pelos links do Goal Card e do Action Log) | publicada |
| `#action-log?bu=&meta=&secao=&tipo=&periodo=&card=` | T07 Action Log (item do menu) | publicada |
| `#configuracao?aba=` | T11 Administração, a configuração do ciclo (só o administrador) | publicada |
| `#aprovacoes` | T14 Aprovações (item do menu, grupo de aprovação e administrador) | pronta |

T05 (visão imprimível) e T08 (Ações) foram descontinuadas (D-20): saíram do menu e do catálogo, e qualquer
endereço fora da lista de vistas (como o antigo `#acoes`) volta ao Início.

### Início (abertura)

Tela de entrada em tela cheia, sobre a foto dos três minerais (versão clara no tema claro; original com
véu navy no escuro):

- **Assinatura:** "AIP Goals" com o ano do ciclo em numerais vazados e uma linha sobre o planejamento
  das metas de AIP do ano. Abaixo, os fatos do ciclo: etapa atual e prazo, data de publicação dos Goal
  Cards oficiais e o número de Business Units do ciclo. A abertura não mostra
  pendências pessoais.
- **Jornada do ciclo** na vertical, em vidro, à direita (no lugar do antigo índice; o acesso às telas é pelo menu do topo): as quatro janelas (Desdobramento do COO, Proposta da BU, Calibração e aprovação,
  Goal Card oficial) com datas e a etapa atual marcada por texto ("Etapa atual") e ponto. Vem de
  `ciclo.etapaAtual` e `ciclo.etapas[]` em `/inicio` (configuração do ciclo, T11).

A barra superior é de vidro em todas as telas (desfoque + fundo translúcido no tom do tema): claro com
logo e menu em navy, escuro com logo e menu em branco.

### T02 Painel do ciclo

Visão do ciclo para o grupo P&CI/COO e o administrador (AC-07; demais perfis recebem 403 e a tela mostra
"Painel restrito"). Filtro País › BU no endereço (`#painel?pais=&bu=`), com o Voltar do navegador.

- **Topo:** "Ciclo AIP" e, embaixo, o ano do ciclo em numerais vazados (modelo da abertura), sobre a foto dos
  minerais com véu no tom da página.
- **Jornada do ciclo:** as quatro etapas ("01 - Desdobramento COO", "02 - Propostas BU's", "03 - Calibração e
  Aprovação", "04 - Goal Card oficial") numa linha contínua preenchida até hoje, com o marcador "Hoje". Cada anel
  mostra o percentual do total do ciclo (metas desdobradas, submetidos, em aprovação, aprovados). Abaixo, o prazo
  discreto e o quantitativo curto ("27 de 41"; o texto completo fica no aria-label). A distância do anel ao texto de cima e ao de baixo
  é a mesma (`--p2-esp`). Números dos totais do servidor, seguindo o filtro País › BU.
- **Faixa de filtro:** País › BU. Atualizar e tela cheia ficam no canto superior direito do topo.
- **Situação por Business Unit:** matriz BU × situação agrupada por país, com barra de composição (cores de
  status + números na linha), total e paradas; a BU leva à T03 filtrada.
- **Funil do ciclo:** Goal Cards → submetidos → aprovados no nível 1 → aprovados, com a perda entre etapas.
- **Tempo em aprovação por nível:** por nível, mediana (ponto), mínimo–máximo (traço) e o limite de dias
  úteis da RN-14 (linha tracejada), com cards e paradas.
- **Cards parados há mais tempo:** os 6 com mais dias úteis acima do limite, com link para a fila de aprovação (T14).

Toda conta sai do servidor (`agregarPainel`) a partir da mesma lista de cards, então as contagens batem com a
lista de metas de cada BU (CA-15, coberto por teste).

### T03 Metas da BU

Metas de uma BU, no recorte do usuário (AC-04/AC-05): P&CI/COO e administrador escolhem qualquer BU; os demais,
só as dos seus papéis. BU no endereço (`#metas?bu=`), com o Voltar do navegador; a matriz da T02 leva direto à BU.

- **Topo** no modelo da T02: "AIP Goals" e, embaixo, o nome da BU em letras vazadas.
- **Jornada do ciclo** igual à da T02 (mesmo componente `jornadaHtml` e mesmo tamanho), na visão da BU: as quatro
  etapas com prazo, linha até hoje e, em cada anel, os Goal Cards da BU naquela etapa (ex.: "6 de 10").
- **Alerta da RN-16:** pílula âmbar "Soma dos pesos: n de 100 pts" quando a soma difere do total do desdobramento
  (nos dados de exemplo, todas as BUs somam 100, como no material de referência).
- **Tabela de metas:** número, título, tipo (fórmula ou marcos) e card; peso com barra curta em cascata (o cinza
  claro é o peso das metas anteriores e o trecho colorido, o da meta, na cor do status; todas somam o total);
  Status do fluxo de aprovação (ponto e rótulo, sem ícone e sem aviso de parada); Ponto focal responsável; Versão;
  Última atualização; Peso, Status, Versão e Última atualização centralizados; total de pesos no rodapé.
- **Abrir:** mostra o Goal Card (a própria vista T04, movida para um `<dialog>`) num popup grande, editável para
  quem pode editar; as setas e a lista trocam de meta sem fechar; X, Esc ou clique fora fecham e a lista se
  atualiza. Ctrl+clique abre a tela inteira.

### Export PDF (D-80)
Botão `#m3Pdf` ao lado do Refresh do **AIP Goals** abre o pop-up `#lvDlg` (BU atual ou todas as BUs). O app lê `GET /metas?bu=` de cada BU e `GET /goal-card?card=` de cada ficha (4 por vez; repete em 429) e `AipLivro.html()` (`assets/livro-pdf.js`, função pura testada em `tests/livro-pdf.test.js`) monta o livro 16:9: capa, resumo por BU (até 9 metas por página; mais que isso divide em partes iguais) e uma página por Goal Card. `AipLivro.imprimir()` abre a impressão num iframe oculto ("Salvar como PDF"). Só leitura, sem rota nem tabela nova; textos escapados (`esc`). Versão A4 fica para depois.

**Atualização (14/12/2026):** o PDF agora é gerado direto no navegador e baixado sem a janela de impressão. Cada página 16:9 (1280×720) é desenhada por `html2canvas` (`assets/vendor/html2canvas.min.js`, v1.4.1, carregado só na 1ª exportação) e `AipLivro.gerarPdf()` monta o PDF (páginas 960×540 pt, sem margem, cabeçalho ou rodapé). O pop-up traz o nome do arquivo sugerido (`AIP-<ano>-<BU>-Goal-book` ou `AIP-<ano>-All-BUs-Goal-book`), editável. Texto vira imagem (não selecionável). 10 páginas ≈ 3 s; 66 páginas (todas as BUs) ≈ 27 s e ≈ 18 MB.

**Legenda dinâmica no PDF (14/12/2026):** o livro usa as mesmas cores e a mesma legenda da tela (D-81): `/metas` devolve `niveis` e a etapa de cada nível dá o nome (`Pending · <etapa em inglês>`); com 0/1 nível, legenda de 4 itens como antes.

**Fonte padronizada nas fichas (14/12/2026):** todas as fichas do livro usam o mesmo tamanho de texto, o maior em que ~90% delas cabem (entre 6,4 e 8 pt). Só a ficha com texto acima disso reduz o necessário (mín. 5,2 pt); as demais mantêm o padrão, com mais espaço em branco.

**Tamanho do arquivo (15/12/2026):** as páginas são desenhadas a 2× (2560×1440) com JPEG a 76% (`AipLivro.opcoes`), em vez de 2× e 90%. Com os dados de exemplo, o livro de 66 páginas caiu de 17,9 MB para 11,6 MB (-35%). Testado e descartado: 1,5× e 70% (7,0 MB), que perdeu nitidez no material impresso.

### Legenda dinâmica (D-81)
Com 2+ níveis de aprovação (`niveis` em `/metas` e `/desdobramento`), a legenda da Goals Matrix e do AIP Goals ganha um item `Pending · <etapa>` por nível; helpers `dl*` em `assets/app.js`, regras `.dl` e tokens `--status-n3*` em `assets/app.css`. Níveis 1/2/3+ = laranja/azul/azul-escuro (#2626D1); In Review = vermelho. Com 0 ou 1 nível, tudo como antes. Painel não muda. Sem mudança de banco.

### Submit com pop-up de pendências (D-82)
O Submit/Resubmit do Goal Card fica sempre habilitado. `gcCliqueAcoes` consulta `gcPendencias()` (mesma regra de `gcObrigatorios`); se houver, abre `#pdDlg` com os nomes dos campos pendentes e o link "Ir ao campo" (`gcIrAoCampo`), em vez de abrir a confirmação. O aviso de rodapé "Submeter fica ativo..." foi removido. O servidor continua validando os obrigatórios.

### Reabertura volta ao último nível (D-83)
Em `submeter` (`aip-goals-banco.js`), quando o motivo é REABERTURA (card aprovado reaberto pela administração), o nível de entrada é o de maior `NO_NIVEL` com decisão em `AIP_DECISAO_NIVEL` na versão anterior; sem decisão, vale o 1º nível. Os demais fluxos não mudam.

### T04 Goal Card

`#goal-card?card=GC-ONP-05&secao=ruler` (ou o popup da T03). Ficha de cadastro da meta pelos **pontos focais** (D-13)
e pelo **administrador** (D-16): o servidor decide o modo — **edição** (pontos focais da BU ou administrador, Rascunho ou Em revisão) ou **leitura** (demais casos, com o motivo no
rodapé). A decisão do grupo de aprovação não acontece aqui: fica na **T14 Aprovações**.

- **Topo** no padrão da T02/T03: "Goal Card" com o número da meta vazado, título, pílula de situação, código e
  versão; linha do tempo do card (rascunho → submetido → em aprovação → decisão).
- **Ficha única** (modelo VBM "CARD"): rótulo à esquerda, valor ao centro e, quando houver comentário, o indicador
  à direita. Goal Title, peso, tipo e direção da meta vêm do desdobramento com cadeado; o texto padrão de exceções
  tem o selo "Padrão do ciclo".
- **Campos para preencher bem marcados:** campos da BU abertos com placeholder de orientação, \* de obrigatório,
  etiqueta "Obrigatório" e borda âmbar enquanto vazios; fórmula de cálculo em uma linha; legenda no rodapé.
- **Seletor de metas da BU** na faixa de filtro (lista e setas): todas as metas da BU na mesma página.
- **Envio no rodapé da ficha:** Salvar rascunho e Submeter, que só é liberado com os obrigatórios preenchidos
  (mesma regra do servidor, `camposObrigatorios`). Sem painel lateral e sem botão de tela cheia.
- **Comentários:** o campo com comentário mostra o indicador com o número; o clique abre um pop-up (`<dialog>`)
  só de leitura com as mensagens; um link com `secao` abre o pop-up do campo.
- **Escritas:** `POST /goal-card/submeter` valida no servidor (403 fora da BU, 409 fora da situação, 400 com os
  campos que faltam) e grava a nova versão (o card vai para Em aprovação). `POST /goal-card/decisao` é usado
  pela T14 (RN-06, RN-08, RN-09, RN-12).

### T06 Versões

`#versoes?card=GC-SOS-03&de=1&para=2`, aberta pelos links "Versões" do Goal Card (ao lado do modo, também no popup
da T03) e do Action Log. Todos os perfis leem; ninguém altera (§7.2).

- **Linha das versões** (v1 → v2…): motivo, autor, data e a decisão de cada uma, com o selo da oficial; o clique
  numa versão compara com a anterior.
- **Comparação:** de/para em listas, inverter, chave "Só o que mudou"; tabela campo · de · para nas 7 seções, com o
  valor antigo riscado e o novo em destaque, e a marca "Pedido de ajuste" nas seções devolvidas.
- **Casos:** versão única é mostrada inteira; rascunho explica que a v1 nasce na primeira submissão.
- Dados de `GET /versoes?card=` (`versoesExemplo`): snapshot imutável de cada versão.

### T14 Aprovações

`#aprovacoes?pais=&bu=&idade=&card=`, item do menu. **Grupo de aprovação e administrador** (AC-08, CA-19): para os
demais perfis o item não aparece no menu e a API responde 403 (a tela mostra a T12).

- **Topo** no padrão do Action Log (título "Aprovações", atualizar e tela cheia); **filtros** País › BU (`.unit`) e
  tempo na fila (qualquer, 3+ ou 5+ dias úteis), na URL.
- **Aprovar em massa** (D-76), acima da fila, no mesmo desenho do bloco de Exceptions da Administração (reaproveita as
  classes `.cf-*`): nível da unidade (CEO › COO › Business Unit…, só quando a fila tem mais de um), caixas por unidade
  com a contagem e "Marcar todos", "Aplicar a: todas as metas da unidade na fila / só as metas marcadas" (a lista de
  metas é vertical, uma por linha, com número e título) e um comentário opcional que vale para todos. Só **aprovar**:
  devolver exige seção marcada e comentário de cada uma, e continua card a card. O bloco só mostra o que a pessoa pode
  decidir (RN-12 e nível de direcionamento) e some quando não há nada. Confirmação antes de enviar, com a contagem por
  unidade. Rota `POST /aprovacoes/em-massa` (até 200 por chamada); a resposta diz quantos foram aprovados e quais foram
  **pulados**, com o motivo — card decidido por outra pessoa entre a abertura da tela e o clique não derruba o lote. Desde 03/12/2026 as opções abrem num **pop-up**: na fila fica só o botão.
- **Fila** à esquerda, fixa ao rolar: as fichas Em aprovação, das mais antigas para as mais novas, com BU, código,
  meta, versão, ponto focal, data de entrada e idade em dias úteis (âmbar a partir do limite `diasParado`); etiqueta
  "Resubmissão" (v2+) e "Você editou" quando o usuário editou ou submeteu o card (RN-12).
- **Análise** à direita: cabeçalho com situação, versão, peso, tipo, direção, quem submeteu e a idade, e links para
  o Goal Card, as Versões e o histórico no Action Log. Em resubmissão, aviso com as seções alteradas, que ficam
  destacadas e mostram o **antes** da versão anterior (RN-10, vem de `GET /versoes`).
- **Revisão por seção** (§4): cada uma das 7 seções recebe OK, Ajustar ou fica sem análise (segundo clique desfaz),
  com o progresso ("2 de 7 seções analisadas · 1 para ajustar") e o atalho "Marcar as não analisadas como OK".
- **Comentários por seção** (§7.3, RN-13): a thread da seção abre na própria linha, com o campo para publicar
  (`POST /goal-card/comentario`); o estado do card não muda.
- **Decisão** no rodapé: comentário com contador, Aprovar (`.btn`), Devolver (`.btn-sec`), confirmação no
  segundo clique em `role="alertdialog"`. Devolver exige uma seção Ajustar e comentário de 10+ caracteres (RN-08);
  a mesma regra no cliente e no servidor. Quem editou ou submeteu o card não vê os
  botões, só o aviso da RN-12.
- **Depois da decisão**, o card sai da fila (RN-06) e a próxima ficha abre ("21 restantes na fila"); com a fila
  vazia, "Fila concluída". Escritas validadas no servidor e gravadas no banco.

### T07 Action Log

`#action-log`, item do menu. Linha do tempo única e imutável do ciclo (§7.3).

- **Topo** só com o título, sem o ano e sem cartões de resumo; o total de eventos aparece ao lado de "Linha do tempo".
- **Filtros na URL:** Período (7 dias, 30 dias, ciclo), BU, Meta, Seção, Tipo e Goal Card (chip removível).
- **Linha do tempo** por dia: hora, ponto colorido pelo tipo (decisão pela cor do resultado), frase traduzível
  ("aprovou a v2…"), comentário citado, antes → depois, etiquetas BU/Meta/Seção que viram filtro e links para o
  Goal Card e as Versões. 40 por página, com "Mostrar mais".
- **Exportar:** CSV com BOM e `;` (abre direto no Excel), com os filtros aplicados.
- Dados de `GET /action-log` (`filtrarEventos`, `actionLogExemplo`); filtro inválido → 400 e a tela volta ao ciclo todo.

### T11 Configuração do ciclo

`#configuracao?aba=ciclo|bus|grupos|metas|parametros`, só o administrador (403 → T12). §7.1.

- **Topo** só com o título, sem o ano e sem cartões de resumo; a navegação é pelas abas.
- **Ciclo:** lista de ciclos (um aberto por vez), nome, texto padrão de exceções e as 4 janelas com início e fim
  (início padrão = fim da etapa anterior), dias úteis, etapa atual e ordem validada.
- **Unidades organizacionais:** ver o item abaixo (D-40 a D-42); substitui a antiga aba Business Units.
- **Cabeçalho do card:** "NOME DO SITE | Meta" no título (Goal Card e Aprovações); Aprovações usa o mesmo cabeçalho do
  Goal Card, sem trilha, setas e bloco da BU.
- **Aprovações:** ficha no formato do Goal Card, Versões e Histórico em popup, lápis de ajuste por item com comentário
  obrigatório e balão quando há comentário; só Aprovar ou Devolver (sem Negar, D-25). **Reabrir para edição** um card aprovado: só o administrador.
- **Exceções:** aba da Administração: escreve o texto, marca os sites e adiciona; tabela com a exceção de
  cada site, olho (aparece/riscado), lápis e ×. A BU não edita; as exceções próprias ficam no Goal Card.
- **Goal Card:** BU (site) em destaque no cabeçalho; Area Responsible não editável (área e responsável da unidade no ciclo,
  cadastrados em Unidades organizacionais).
- **Grupos:** inclusão pelo Novo usuário, com autopreenchimento do MDM (`CI.KZN_MDM_HIERARQUIA`, busca por nome, e-mail ou matrícula), filtros por grupo e BU, busca e remoção;
  o ciclo precisa de ao menos um aprovador e um administrador.
- **Metas e pesos por nível:** seletor CEO › COO › BU, com + e × para os níveis 5 a 9 da estrutura (D-43; 100 pts por unidade); matriz meta × unidade editável,
  linha "Resultado do nível acima" editável com os pontos herdados, nova meta e remoção; total por unidade e contador de pendências por nível. A soma de uma unidade nunca passa de 100 pts (o campo limita ao que cabe e o servidor recusa, D-33); abaixo do total aparece como aviso e Salvar continua liberado (gravação parcial, D-31; `somaPesosPorNivel`).
- **Parâmetros:** aba descontinuada (D-22); os pontos herdados se editam em Metas e pesos.
- **Ciclo:** barra do ciclo no cartão Identificação (lista, situação, Fechar, Reabrir e Abrir novo ciclo), resumo da jornada
  calculado das janelas, início editável em cada etapa (padrão: fim da anterior) e barra de salvar só com alterações; tela renomeada para Administração; lista de ciclos no campo Ano, um ciclo aberto por vez, Fechar, Reabrir e
  Abrir novo ciclo; janelas desativadas em ciclo fechado. Na linha de cada etapa, **De** e **até** formam um par
  (vão de 0,65rem entre eles) e a **Atividade** vem depois de um vão maior (1,75rem), para o período não se
  confundir com ela; os três campos têm a mesma altura e as datas, largura fixa, então as colunas das etapas
  ficam alinhadas uma embaixo da outra. Abrir novo ciclo: pop-up só com o ano (maior que o atual e sem ciclo); o ciclo nasce com a estrutura do anterior e janelas em branco, escolhidas na aba, com datas só no ano atual ou no seguinte (calendário limitado e validação na tela e no servidor, D-35). O calendário abre com um clique (D-32).
- **Grupos:** seções por grupo e BU com cards de pessoa e popup Novo usuário com busca no diretório (MDM).
- **Unidades organizacionais (D-40):** a aba Business Units virou Unidades organizacionais: estrutura (Presidente › CEO › COO) e as BUs (nível 4) agrupadas pelo escopo de atuação, com área e responsável do ciclo, pontos focais, metas, pontos, cards e "No AIP". Pop-up de unidade: nível e unidade pai (nível acima), nome com exemplo por nível, escopo em lista fixa, área e responsável (texto) preenchidos pela busca na hierarquia N<nível> do MDM (`GET /hierarquia?nivel=&q=`) e, para BU, participa do ciclo (D-41). Goal Cards para todos os níveis (CEO, COO, BU e N5+), listados na AIP Goals (D-44). Tabela `PM.UNIDADE_ORGANIZACIONAL`; o AIP não usa mais a `IBP.SITES` nem o MDM para o diretor.
- **Exceções por nível e por meta (D-62):** a aba Exceções tem seletor de nível (CEO, COO, BU e abaixo da BU) e a opção de aplicar o texto só a metas escolhidas; o Goal Card mostra o texto da meta ou, sem ele, o padrão da unidade. Banco: coluna `DS_EXCECAO` em `AIP_GOAL_CARD` (script `010_pm_excecao_por_meta.sql`).
- **Correção no 1º nível (D-61):** submetida, a ficha continua editável pelo ponto focal enquanto o 1º nível de aprovação não decidir; "Reenviar correção" gera nova versão e o card segue no 1º nível.
- **Etapas da jornada editáveis (D-55):** na aba Ciclo, nome de cada etapa em português e inglês, botão Nova etapa (no fim, até 8) e retirar só a acrescentada; as 4 de origem mantêm o código. A jornada de Início, Goals Matrix e AIP Goals se ajusta ao número de etapas; etapa acrescentada mostra só nome e prazo. Banco: `AIP_CICLO_ETAPA` (script `009_pm_etapas_ciclo.sql`).
- **Níveis de aprovação por ciclo (D-53):** nova aba Níveis de aprovação na Administração (código do nível, área responsável, tipos de unidade, ativo; novo nível, retirar só o último sem uso). O ciclo nasce com o nível 1; um novo ciclo copia os níveis e os aprovadores. Em Grupos, a Aprovação se divide por nível (e BU opcional) e o Novo usuário pede o nível. O card segue nível a nível (aprovar no último = versão oficial); devolvido, volta ao nível que pediu a correção. Aprovações mostra só o direcionado ao nível/BU do aprovador (admin vê tudo; fora do nível, a API responde 403). Goal Card (linha do tempo por nível), AIP Goals (Em aprovação · Nível N) e Action Log seguem os níveis. Banco: `AIP_NIVEL_APROVACAO`, `AIP_DECISAO_NIVEL`, `ID_NIVEL_APROVACAO` em papel e card (script `008_pm_niveis_aprovacao.sql`).
- **Rascunho só com edição (D-52):** a bolinha de Rascunho na linha do tempo do Goal Card e o status Rascunho só aparecem depois de uma edição salva; ficha vazia, mesmo salva, não vira rascunho.
- **Goal Card (D-51):** títulos dos campos traduzidos (pt-BR e en); só a orientação selecionada no título da meta; sem o selo "Obrigatório" e sem a legenda do rodapé; régua com Mínimo, Meta e Excepcional por extenso.
- **Resultado consolidado (D-50):** a meta nº 0 de cada unidade (resultado do nível acima) não tem ficha: sem Goal Card, sem olho nas telas, só o peso; o status é traço e vira Aprovado quando todas as outras metas da unidade estão aprovadas. Vale na AIP Goals e na matriz do Goals Matrix.
- **Status e ponto focal na AIP Goals (D-49):** o termo Contribuidor virou Ponto focal (Focal Point) em toda a aplicação; as colunas Status e Ponto focal são centralizadas; o card recém-criado, sem ação na ficha, mostra "—" no status e passa a Rascunho quando algo é salvo.
- **Dados atuais (D-34):** ferramenta colaborativa: a cada navegação entre telas, depois de qualquer gravação com sucesso e ao voltar à aba (máx. a cada 30 s) a tela busca o dado novo em segundo plano, sem aviso nem piscar; a Administração não sobrescreve edição sem salvar; depois de Salvar, a configuração é recarregada do banco.
- **Acesso:** leitura aberta a qualquer usuário do Portal; ponto focal edita só os cards da sua BU; aprovador edita e
  aprova todos (menus Aprovações e Action Log, sem Administração); administrador vê todas as telas. O perfil
  vem da `PM.AIP_PAPEL` (Administração › Grupos).
- **Modelo de dados:** DDL proposto, exemplos e DER em `VBM-Aip-Goals/database/der/` (12 tabelas do AIP mais a `UNIDADE_ORGANIZACIONAL`; a BU é a unidade de nível 4, não mais o site da IBP.SITES).
- **Pesos com decimais:** até 2 casas (ex.: 6,25), aceitos ao digitar (o campo só redesenha ao sair dele) e gravados em `VL_PESO decimal(6,2)`; somas arredondadas a 2 casas para fechar exatamente 100 (RN-16), na tela e no servidor.
- **Rodapé fixo:** o que mudou, o que impede gravar, Descartar e Salvar (grava só as abas alteradas). Sem histórico de últimas alterações na tela (fica no Action Log).
- Dados de `GET /configuracao`; escritas em `POST /configuracao/salvar` (`validarConfiguracao`, uma transação por aba, BUs gravadas primeiro) e `POST /configuracao/ciclo` (fechar, reabrir, abrir o próximo copiando BUs, grupos, metas e pesos). Nova unidade em pop-up na `PM.UNIDADE_ORGANIZACIONAL` (D-40). Diretor da BU com autopreenchimento do MDM. Ao salvar BUs, metas ou herdados, os Goal Cards que faltam são criados (`GC-<3 letras>-<nº>`).

### Desdobramento

`#desdobramento`, segundo item do menu. Visão executiva do desdobramento das metas:

- **CEO → COO · Scorecard do COO:** barra fina dos 100% na paleta executiva em degradê (uma cor por meta) e um card
  por meta do scorecard do COO, com peso, régua e a barra dos 100% com o trecho da meta em destaque; abaixo, um
  ponto por BU na cor da situação do Goal Card. O card selecionado fica em ênfase.
- **COO → Business Units:** matriz meta × BU agrupada por país, com o peso desdobrado e a situação do Goal Card em
  cada célula; legenda de status.
- **Clique na célula:** abre o Goal Card daquela meta na BU no mesmo popup da T03, mas fixo na meta clicada (sem
  seletor nem setas para trocar de meta, `.m3-dlg.is-fixo`); o servidor decide leitura ou edição (ponto focal da BU
  ou administrador, em Rascunho ou Devolvido). Ctrl+clique abre a tela inteira.
- **Versões e Histórico no popup:** os links do Goal Card trocam o conteúdo do mesmo popup pela T06 ou pela T07
  (filtrada pelo card, sem filtros de BU e meta), com o botão "← Goal Card" para voltar; o endereço da página não muda.
  Vale também para o popup da T03.
- **Popup sem barra de rolagem:** o card mantém o mesmo modelo da tela inteira; o popup só ajusta a escala do conteúdo
  à altura disponível (`dlgAjustar`, zoom proporcional, mínimo de 50%). Abaixo desse mínimo (telas muito baixas, como
  1280×590 ou 1024×700), a rolagem volta como último recurso. O Histórico, que é uma lista paginada, não é escalado.
- Dados de `GET /desdobramento` (`agregarDesdobramento`).

### T12 Sem acesso / não encontrado

Mesmo padrão da tela "Acesso não autorizado" do Portal PCI (`index.html` da raiz): cartão central em vidro sobre a
foto dos minerais, cadeado num quadrado vermelho suave, título "Acesso não autorizado", a mesma mensagem neutra em todas as telas
(não revela se o card existe) e os botões Voltar e a ação principal
(Início ou AIP Goals). Aparece na Goals Matrix, na T02, na T03 e na T04 quando a API responde 401, 403 ou 404;
o resto da vista sai de cena e o título recebe o foco (leitor de tela). Cores por token, nos dois temas.

### Dados

Tudo vem do schema `PM` (ver `VBM-Aip-Goals/database/README.md`, com a ordem de ligação das telas). O administrador
edita os Goal Cards de todas as BUs (D-16, AC-05); os pontos focais, só os da própria BU. As BUs são sites da
`PM.UNIDADE_ORGANIZACIONAL` (D-40; antes `IBP.SITES`, D-15) e o código do Goal Card usa 3 letras da BU (ex.: `GC-SAL-01`). Nomes de pessoas vêm da
MDM do Kaizen (`CI.KZN_MDM_HIERARQUIA`) pela matrícula: as telas mostram sempre o nome (sem `NM_USUARIO`, o nome sai do e-mail). Os dados de exemplo (estrutura do material de referência 2027) ficam só nos testes.

## Responsividade

Aplicação de **notebook e desktop** (1024px a 4K). Celular fica fora do escopo.

- **Largura total:** todas as telas, menos o Início, ocupam a largura da janela com margens fluidas.
- **Raiz fluida:** `html { font-size: clamp(1rem, 0.357vw + 0.643rem, 1.5rem) }` (16px até 1600px, 24px em
  3840px); layout em `rem`; barra com altura fluida (`--barra`).
- **Breakpoint estrutural:** 1080px (menu em gaveta, banner e abertura em uma coluna). Pouca altura
  (≤ 820px, notebook com escala de 125–150%) deixa a raiz em 13px (`0.8125rem`, o equivalente ao desktop a 100% no Windows a 150%): a aplicação toda fica
  um degrau menor (tudo é em `rem`), e o banner e a abertura ficam compactos.
  Nessa mesma faixa, os rótulos miúdos (cabeçalhos de tabela, selos, tags, datas da jornada, antes/depois do
  Log) têm piso de `0.75rem` (~9,8px), e as linhas da ficha do Goal Card ficam um pouco mais baixas.
- **Popup do Goal Card / Versões:** o conteúdo se ajusta à altura com zoom em JS (`dlgAjustar`) só até 85%
  (`DLG_ZOOM_MIN`); abaixo disso o popup rola na vertical, para o texto não ficar ilegível (no notebook a 150%
  o zoom chegava a 50%), e o seletor de meta deixa o `max(16px)` do iOS. O topo do popup é compacto: título e número vazado na mesma linha.
- **Cartão da fila por container query** (`@container fila`), pela largura do próprio cartão.
- **Vidro com degradação:** fundo opaco sem `backdrop-filter` ou com `prefers-reduced-transparency`.
- Conferido sem rolagem lateral em 1024, 1180, 1280×590, 1280×800, 1440, 1920, 2560 e 3840px e com zoom de 200%
  (960×540), nas cinco telas e nos dois temas (demonstração offline, 90 combinações).

## API (`/VBM-Aip-Goals/api`)

| Rota | O que faz |
|---|---|
| `GET /inicio` | T00: ciclo ativo (etapa, janelas, BUs) e papéis do usuário pelo `X-Forwarded-Email` (sem ele, 401) |
| `GET /painel?pais=&bu=` | T02: só P&CI/COO e administrador (403 para os demais). Filtro validado contra as BUs do ciclo (400 fora da lista). Devolve `ciclo`, `filtro`, `cards[]` (com `diasUteis` e `parada`), `totais`, `porBu[]`, `funil[]`, `niveis[]` e `parados[]` |
| `GET /metas?bu=` | T03: metas de uma BU no recorte do usuário (BU fora do recorte ou inexistente → 404; sem BU no recorte → 403). Devolve `ciclo`, `bu`, `bus[]` (recorte), `metas[]` (com `diasUteis` e `parada`), `totais` (quantidade e peso por situação, `pesoTotal`, `pesoEsperado`, `pesoSubmetido`) e `alertaPesos` (RN-16) |
| `GET /desdobramento` | Desdobramento: metas do scorecard do COO e matriz meta × BU com peso e situação do Goal Card |
| `GET /versoes?card=` | T06: versões do card (mais recente primeiro), com snapshot, decisão e a oficial |
| `GET /action-log?bu=&meta=&secao=&tipo=&periodo=&card=&pagina=&tudo=` | T07: eventos filtrados (40 por página; `tudo=1` para exportar), `porTipo` e opções dos filtros |
| `GET /configuracao` · `POST /configuracao/salvar` · `POST /configuracao/ciclo` · `GET /pessoas?q=` | T11: só o administrador; validação por aba e RN-16 no servidor; ciclo: `{ acao: fechar\|reabrir\|novo, ano }` (novo: ano maior que o atual, janelas em branco; `/configuracao/clonar` = novo); `GET /hierarquia?nivel=&q=` = área e responsável da hierarquia N do MDM (D-41) |
| `GET /goal-card?card=` | T04: Goal Card com `modo`, `secoes`, `obrigatorios[]`, `comentarios[]`, `linha[]` e `permissoes` |
| `POST /goal-card/rascunho` · `POST /goal-card/submeter` · `POST /goal-card/reabrir` · `POST /goal-card/decisao` | T04/T14: rascunho no banco; submeter cria a versão; decisão grava na versão e os ajustes viram comentários da seção; RN-12 pela matrícula |
| `GET /aprovacoes?pais=&bu=&idade=` | T14: só o grupo de aprovação (403 para os demais). Fila Em aprovação (mais antigos primeiro) com `idade`, `resubmissao` e `podeDecidir` (RN-12), e `total` sem filtro |
| `POST /goal-card/comentario` | T14: comentário ancorado a uma seção (só o grupo de aprovação; seção válida e texto de 1 a 2.000 caracteres); evento `COMENTARIO` |
| `GET /health` | `{ status }` (consulta a `PM.AIP_CICLO`; sem banco, 503) |
| `GET /ping` | diagnóstico sem banco |

## Variáveis

| Variável | Padrão | Uso |
|---|---|---|
| `AIPGOALS_AZURE_SQL_DATABASE` | `AZURE_SQL_DATABASE` | base da aplicação; no `app.yaml`, `BDIBPBMSA_DEV` (depois `BDIBPBMSA_PRD`) |
| `AIPGOALS_MDM_TABELA` | `CI.KZN_MDM_HIERARQUIA` | pessoas (login, nome, cargo); a mesma do Kaizen |
| `AIPGOALS_FUSO` | `America/Sao_Paulo` | fuso das datas e horas mostradas (o banco grava em UTC) |
| `AIPGOALS_EMAIL_LOCAL` | — | só no `server.js` com `NODE_ENV=development` fora do Databricks: simula o `X-Forwarded-Email` |

Servidor, porta e login do banco: `AZURE_SQL_SERVER`, `AZURE_SQL_PORT`, `AZURE_SQL_USER`, `AZURE_SQL_PASSWORD` (os do Portal).

## Rodar e testar

```bash
cd VBM-Aip-Goals && npm test
NODE_ENV=development AIPGOALS_EMAIL_LOCAL=voce@vale.com AIPGOALS_AZURE_SQL_DATABASE=BDIBPBMSA_DEV AZURE_SQL_SERVER=... AZURE_SQL_USER=... AZURE_SQL_PASSWORD=... node server.js
# http://localhost:8020/VBM-Aip-Goals/
```

## Pontos de atenção

- **Banco:** schema `PM` no `BDIBPBMSA_DEV` (migrações `000…016` em `database/`, na ordem do `database/README.md`).
  Para produção, rodar `database/prd/001_criar_banco_prd.sql` no `BDIBPBMSA_PRD` — ele já cria o banco na forma atual,
  sem precisar das migrações — e trocar `AIPGOALS_AZURE_SQL_DATABASE` no `app.yaml`.
- **Papéis:** `PM.AIP_PAPEL` do ciclo atual, pela matrícula do usuário no MDM (`CD_EMAIL` → `CD_MATRICULA`, sem zeros à esquerda) (AC-02, AC-03).
- **Primeira configuração:** todas as abas salvam sozinhas; Metas e pesos aceita soma incompleta (aviso da RN-16, D-31), nunca acima de 100 pts (D-33).
- **Documentos para os usuários-chave:** `VBM-Aip-Goals/docs/LEVANTAMENTO-REQUISITOS.html` e `ESPECIFICACAO-TECNICA.html` (padrão vbm-design, arquivo único, claro/escuro, busca nas tabelas). São gerados dos `.md` por `python3 VBM-Aip-Goals/docs/gerar-html.py` (precisa de `markdown` e `pillow`); edite o `.md` e gere de novo.
- **Janelas do ciclo (D-75):** cada janela tem uma Atividade (Cascade, Proposal, Nível N de aprovação ou Nenhuma) que define a contagem da jornada; script `014` antes do deploy.
- **Etapa atual e idioma (D-78):** a etapa atual é a primeira janela do ciclo que contém hoje (início em branco = fim da anterior), igual à Administração, mesmo com janelas começando no mesmo dia. O Setup da aplicação deixa ativo só o inglês (`assets/setup.js`: `IDIOMAS = ['en']`; opção Português desabilitada).
- **Ordem das metas (D-79):** `POST /metas/ordem` (só administrador, ciclo aberto) grava `PM.AIP_META.NO_ORDEM` (script `database/022_pm_ordem_metas.sql`, antes do deploy). As listas seguem `NO_ORDEM` (vazio = `NO_META`); a meta 0 fica sempre no topo. Alça de arrastar (e ↑ ↓) no AIP Goals e na Goals Matrix. Goals Matrix: metas do COO numa linha (tamanho por `cqi`) e colunas das BUs com largura igual (`table-layout: fixed`).
- **Action Log (D-74):** funil "onde as fichas estão" e linha do tempo Por Goal Card / Por evento.
- **A janela manda no fluxo (D-77, 03/12/2026):** a ordem e a existência dos níveis de aprovação saem das etapas
  cadastradas em Administração › Ciclo — cada etapa com atividade `nivel<N>` é a janela daquele nível. Nível sem
  janela não entra no fluxo, e a ordem é a das janelas (`NO_ORDEM`), não a numeração do cadastro de níveis. Goal
  Card, fila e linha do tempo mostram o **nome da etapa** ("1st Approval | P&CI and COO"), com o nível e as datas
  na dica. Sem mudança de banco: `AIP_CICLO_ETAPA.CD_ATIVIDADE` já guardava `nivel<N>`.
- **Fila só do próprio nível (03/12/2026):** quem tem papel de aprovação com nível cadastrado vê apenas os cards
  daquele nível; um papel sem nível (cadastro antigo) não abre mais a fila dos outros. Administrador continua
  acompanhando tudo, sem decidir.
- **Comentário do rodapé opcional ao devolver (03/12/2026):** o que ajustar já é escrito em cada seção marcada
  (RN-08 continua exigindo seção marcada e o comentário de cada uma). Se o comentário geral vier, ainda vale o
  tamanho mínimo.
- **Action Log diz o que mudou (03/12/2026):** a submissão grava no evento as seções alteradas em relação à versão
  anterior (`DS_ANTES`/`DS_DEPOIS`), e a tela mostra "v2 → v3 · Objetivo, Régua" com os nomes das seções.
- **Números com separador de milhar nos campos (03/12/2026):** a régua do Goal Card (mínimo, meta, excepcional)
  usa `type="text"` com `inputmode="decimal"`, não `type="number"` — o campo nativo recusa "2.000". Em foco mostra
  o número cru, para digitar; ao sair, formata no padrão das Configurações. O valor gravado é sempre o cru.
- **Aprovar em massa (D-76):** a T14 ganhou o bloco de aprovação em lote, no desenho do bloco de Exceptions. Só aprova;
  devolver segue card a card. Sem mudança de banco: grava as mesmas linhas da decisão individual, em conjunto
  (`POST /aprovacoes/em-massa` → `aprovarEmLote`, lotes de 50 por transação, UPDATEs e INSERTs em bloco).
- **Card na página inicial do Portal:** adicionado, logo depois do Kaizen (`index.html` da raiz, chave `portal.aipDesc`, ícone de alvo).
- **Comentário opcional também no banco (04/12/2026):** a devolução sem comentário de rodapé era aceita pelo código
  desde 03/12, mas o banco ainda a recusava por `CK_AIP_VERSAO_COMENTARIO` e `CK_AIP_DECISAO_NIVEL_COMENTARIO`. O
  script `016_pm_comentario_devolucao_opcional.sql` retira as duas restrições (e o `001`, o `prd/001`, o `der/schema.json`
  e o `der/modelo.sql` já saem sem elas). `CK_AIP_VERSAO_REVISAO` continua exigindo seção marcada com comentário (RN-08).
- **Scripts de produção (04/12/2026):** `database/prd/001_criar_banco_prd.sql` cria o banco inteiro do PRD (13 tabelas,
  restrições, índices, gatilho do log e a carga de topo). `database/prd/gerar_carga_administracao.sql` roda no DEV, só
  lê, e imprime o script de inserção de tudo o que está na Administração (unidades, janelas, níveis, sites do ciclo,
  metas, pesos e papéis) com as ligações resolvidas **por nome**; `database/prd/002_carga_administracao.sql` é onde essa
  saída é colada e gravada no PRD. Goal Cards, versões, decisões, Action Log e notificações não são copiados.
- **Contador e limite de 3.000 nos campos longos (04/12/2026):** Fórmula, Evidência e Exceções e considerações
  (texto próprio da BU) passam de 4.000/2.000/2.000 para **3.000 caracteres**, e os três mostram o contador
  "{n} de {t} caracteres" embaixo do campo, como o Objetivo já fazia. O número fica em dois lugares, que precisam
  andar juntos: `GC_LIMITE` (assets/app.js) e `LIMITES_CAMPO`/`MAX_EXCECAO_BU` (aip-goals-api.js) — a tela avisa e
  corta pelo `maxlength`, o servidor recusa. Sem mudança de banco: as seções vão num JSON `NVARCHAR(MAX)`. O texto
  padrão de exceções da Administração continua em 2.000 (`MAX_EXCECAO`): é outra tela e outra coluna.
- **Notificações no Teams (04/12/2026):** a aplicação nunca escreveu em `PM.AIP_NOTIFICACAO` — a tabela existia para
  um envio que não foi ligado. O `database/017_pm_notificacao_teams.sql` preenche essa lacuna **fora** do código:
  uma procedure transforma evento do Action Log em notificação, uma view entrega o aviso pronto e o Power Automate
  posta no canal. Passo a passo em `docs/projetos/aip-goals-notificacoes-teams.md`.
- **Refatoração do front-end (04/12/2026):** estilo e script fora do `index.html`, cache longo nos `assets/` e uma só
  regra de `[hidden]`. Sem mudança de funcionamento — ver a seção *Arquitetura do front-end*.
