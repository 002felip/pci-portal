/**
 * AIP Goals — rotas de dados como MÓDULO.
 *
 * Mesmo contrato das outras aplicações do Portal: os dois pontos de entrada
 * (portal.js, dentro do Portal; server.js, standalone) montam ESTE router, e
 * cada um injeta o seu `runQuery`.
 * Contrato: `runQuery(sql, params?)` devolve algo com `.recordset` (pacote
 * `mssql`); `params` é `{ nome: [tipoMssql, valor] }` e cada entrada vira
 * `request.input` — nada da requisição é concatenado na SQL.
 *
 * FONTE DOS DADOS: injetada em `dados`. No app (portal.js e server.js), aip-goals-banco.js lê e grava no schema PM
 * do Azure SQL (database/001_pm_criar_tabelas.sql). Os dados de exemplo ficam só nos testes (tests/fonte-exemplo.js).
 *
 * Identidade: SOMENTE o X-Forwarded-Email do proxy do Databricks Apps.
 *
 * Rotas:
 *   GET /ping          diagnóstico sem banco
 *   GET /inicio        T00 — ciclo ativo e papéis do usuário: { ciclo, usuario: { papeis[] }, atualizadoEm, exemplo }
 *   GET /painel?pais=&bu=   T02 — Painel do ciclo (só P&CI/COO e administrador, AC-07):
 *                      { ciclo, parametros, filtro, cards[], totais, porBu[], funil[], niveis[], parados[] }
 *                      Tudo calculado aqui a partir de `cards` (CA-15: as contagens batem com a lista).
 *   GET /metas?bu=     T03 — Metas da BU no recorte do usuário (AC-04/AC-05: BU fora do recorte → 404):
 *                      { ciclo, bu, bus[], parametros, metas[], totais, alertaPesos }
 *                      `totais` traz quantidade e peso por situação; `alertaPesos` = soma ≠ total (RN-16).
 *   GET /desdobramento T13 — Desdobramento CEO → COO → BUs no recorte do usuário:
 *                      { ciclo, parametros, scorecardCoo[], bus[], linhas[], totais[] }
 *                      Cada célula da matriz traz peso e a situação do Goal Card da BU naquela meta.
 *   GET  /goal-card?card=   T04 — Goal Card (leitura aberta a todos, AC-05/AC-07):
 *                      { card, bu, meta, estado, versao, secoes, obrigatorios[], comentarios[], linha[], modo, permissoes }
 *                      `modo` sai do grupo do usuário e da situação: edicao (contribuidor da BU, Rascunho/Em revisão)
 *                      ou leitura. A T04 não tem decisão: ela fica na fila de aprovação (T14).
 *   POST /goal-card/rascunho  { card, secoes }   grava o rascunho (mesmas permissões da edição)
 *   POST /goal-card/submeter  { card, secoes }   campos obrigatórios no servidor (RN-03); só contribuidor da BU (AC-04)
 *   POST /goal-card/reabrir   { card }           só o administrador; card aprovado volta a Rascunho
 *   POST /goal-card/decisao   { card, decisao, comentario, revisao }   RN-06, RN-08, RN-09, RN-12 (usada pela fila de aprovação, T14)
 *   POST /goal-card/comentario { card, secao, texto }   comentário ancorado a uma seção (§7.3, RN-13); só o grupo de aprovação, na T14
 *   POST /aprovacoes/em-massa { cards[], comentario }   aprova de uma vez os cards marcados na fila (T14);
 *                      mesmas travas da decisão individual, card a card: o que não passa é PULADO, com o motivo
 *   GET  /configuracao · POST /configuracao/salvar { aba, dados } · POST /configuracao/ciclo { acao, ano }   T11, só admin
 *   GET  /pessoas?q=   busca no MDM (CI.KZN_MDM_HIERARQUIA) para o autopreenchimento; só admin
 *   GET  /aprovacoes?pais=&bu=&idade=   T14 — fila do grupo de aprovação (AC-08: demais perfis, 403):
 *                      { ciclo, parametros, filtro, itens[], total }
 *                      `itens` = cards Em aprovação, os mais antigos primeiro, com a idade em dias úteis,
 *                      se é resubmissão, o nível da unidade e se o usuário pode decidir (RN-12).
 */
const express = require('express');

const TAG = '[aip-goals]';
// Limite de pedidos por usuário por minuto (proteção contra abuso; a navegação normal fica muito abaixo)
const LIMITE_POR_MINUTO = 240;
// Pontos com até 2 casas decimais (6,25): somas arredondadas para fechar exatamente o total
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const ESTADOS = ['rascunho', 'em_aprovacao', 'em_revisao', 'aprovado']; // sem Negado: a decisão só aprova ou devolve

// Dias úteis (seg–sex) entre duas datas AAAA-MM-DD, sem contar o dia inicial.
function diasUteisEntre(inicioIso, fim) {
  const [a, m, d] = String(inicioIso).split('-').map(Number);
  const ini = new Date(a, m - 1, d);
  const ate = new Date(fim.getFullYear(), fim.getMonth(), fim.getDate());
  if (!(ini < ate)) return 0;
  let n = 0;
  for (const x = new Date(ini); x < ate;) {
    x.setDate(x.getDate() + 1);
    if (x.getDay() !== 0 && x.getDay() !== 6) n++;
  }
  return n;
}

// T02 — agregados do Painel do ciclo, a partir da lista de Goal Cards já filtrada.
// Funil: Goal Cards → submetidos (saíram do rascunho) → passaram do nível 1 → aprovados.
function agregarPainel(cards, ordemBus, limite, hoje = new Date()) {
  const comIdade = cards.map((c) => {
    const diasUteis = c.desde ? diasUteisEntre(c.desde, hoje) : 0;
    return { ...c, diasUteis, parada: c.estado === 'em_aprovacao' && diasUteis > limite };
  });
  const porEstado = (lista) => Object.fromEntries(ESTADOS.map((e) => [e, lista.filter((c) => c.estado === e).length]));
  const total = comIdade.length;
  const est = porEstado(comIdade);
  const submetidos = total - est.rascunho;
  const passaramNivel1 = est.aprovado + comIdade.filter((c) => c.estado === 'em_aprovacao' && c.nivel && c.nivel.atual > 1).length;
  const totais = { total, ...est, submetidos, aprovadosPct: total ? est.aprovado / total : null, paradas: comIdade.filter((c) => c.parada).length };
  const porBu = ordemBus
    .map((b) => { const l = comIdade.filter((c) => c.bu.sigla === b.sigla); return { bu: b, total: l.length, ...porEstado(l), paradas: l.filter((c) => c.parada).length }; })
    .filter((x) => x.total > 0);
  const funil = [
    { id: 'cards', n: total }, { id: 'submetidos', n: submetidos },
    { id: 'nivel1', n: passaramNivel1 }, { id: 'aprovados', n: est.aprovado },
  ];
  const mediana = (v) => { if (!v.length) return null; const o = [...v].sort((a, b) => a - b); const m = Math.floor(o.length / 2); return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
  const emAprov = comIdade.filter((c) => c.estado === 'em_aprovacao' && c.nivel);
  const niveis = [1, 2].map((n) => {
    const l = emAprov.filter((c) => c.nivel.atual === n); const d = l.map((c) => c.diasUteis);
    return { nivel: n, nome: n === 1 ? 'Diretor da BU' : 'P&CI/COO', cards: l.length, mediana: mediana(d),
      min: d.length ? Math.min(...d) : null, max: d.length ? Math.max(...d) : null, paradas: l.filter((c) => c.parada).length };
  });
  const parados = emAprov.filter((c) => c.parada).sort((a, b) => b.diasUteis - a.diasUteis).slice(0, 6);
  return { cards: comIdade, totais, porBu, funil, niveis, parados };
}

// D-75 — atividade de cada janela do ciclo: cascata, proposta, nível N de aprovação ou nenhuma.
// Sem escolha gravada vale o padrão da etapa de origem: desdobramento → cascata, proposta → proposta,
// calibração → 1º nível ativo e oficial → último nível ativo (se houver mais de um); etapas acrescentadas → nenhuma.
function atividadePadrao(e, niveis) {
  if (e.atividade) return { atividade: e.atividade, nivel: e.atividade === 'nivel' ? Number(e.nivel) || null : null };
  const ativos = (niveis || []).filter((n) => n.ativo !== false).map((n) => n.no);
  if (e.id === 'desdobramento') return { atividade: 'cascata', nivel: null };
  if (e.id === 'proposta') return { atividade: 'proposta', nivel: null };
  if (e.id === 'calibracao' && ativos.length) return { atividade: 'nivel', nivel: Math.min(...ativos) };
  if (e.id === 'oficial' && ativos.length > 1) return { atividade: 'nivel', nivel: Math.max(...ativos) }; // com um nível só, ele já está na calibração
  return { atividade: 'nenhuma', nivel: null };
}
// Progresso de cada janela no recorte de cards (Home e AIP Goals): { atividade, nivel, n, t } ou n = null (sem contagem).
// Cascata: metas cascateadas do nível acima (meta 0 e desdobradas). Demais contas usam as outras metas:
// proposta = enviadas (saíram do rascunho) ÷ cadastradas; nível N = aprovadas no nível N (ou já além dele) ÷ as que passam por ele.
function progressoEtapas(cards, etapas, niveis) {
  const casc = cards.filter((c) => c.consolidado || (c.meta && c.meta.cascata));
  const outras = cards.filter((c) => !(c.consolidado || (c.meta && c.meta.cascata)));
  return (etapas || []).map((e) => {
    const a = atividadePadrao(e, niveis), r = { atividade: a.atividade, nivel: a.nivel, n: null, t: 0 };
    if (a.atividade === 'cascata') { r.n = casc.length; r.t = Math.max(casc.length, 1); return r; }
    if (a.atividade === 'proposta') { r.t = outras.length; r.n = r.t ? outras.filter((c) => c.estado !== 'rascunho').length : null; return r; }
    if (a.atividade === 'nivel') {
      const nv = (niveis || []).find((n) => n.no === a.nivel);
      if (!nv) { r.inexistente = true; return r; }
      r.nome = nv.nome; if (nv.ativo === false) r.inativo = true;
      const passa = outras.filter((c) => !nv.unidades || !nv.unidades.length || nv.unidades.includes(c.nivelUn || 4));
      r.t = passa.length;
      r.n = r.t ? passa.filter((c) => c.estado === 'aprovado' || (c.nivelAprov && c.nivelAprov.no > a.nivel)).length : null;
    }
    return r;
  });
}

// T03 — metas de uma BU: quantidade e peso por situação, soma dos pesos e alerta da RN-16.
// Ordem de exibição das metas (D-79): a gravada pelo administrador; sem ela, o número. A meta 0 (desdobrada do nível acima) é sempre a primeira.
const ordemMeta = (m) => (m.numero === 0 ? -1 : m.ordem != null ? Number(m.ordem) : Number(m.numero));
// Ordem nova pedida pelo administrador: nível válido e números inteiros, sem repetição e sem a meta 0
const NIVEIS_META = ['CEO', 'COO', 'BU', 'N5', 'N6', 'N7', 'N8', 'N9'];
function validarOrdem(corpo) {
  const nivel = String((corpo || {}).nivel || '').toUpperCase(), numeros = (corpo || {}).numeros;
  if (!NIVEIS_META.includes(nivel) || !Array.isArray(numeros) || !numeros.length || numeros.length > 60) return null;
  if (!numeros.every((n) => Number.isInteger(n) && n > 0 && n < 1000) || new Set(numeros).size !== numeros.length) return null;
  return { nivel, numeros };
}

function agregarMetas(cards, pesoEsperado, limite, hoje = new Date()) {
  const metas = cards
    .map((c) => {
      const diasUteis = c.desde ? diasUteisEntre(c.desde, hoje) : 0;
      return { ...c, diasUteis, parada: c.estado === 'em_aprovacao' && diasUteis > limite };
    })
    .sort((a, b) => ordemMeta(a.meta) - ordemMeta(b.meta) || a.meta.numero - b.meta.numero);
  const soma = (l) => r2(l.reduce((t, c) => t + (Number(c.meta.peso) || 0), 0));
  const peso = Object.fromEntries(ESTADOS.map((e) => [e, soma(metas.filter((c) => c.estado === e))]));
  const qtd = Object.fromEntries(ESTADOS.map((e) => [e, metas.filter((c) => c.estado === e).length]));
  const pesoTotal = soma(metas);
  return {
    metas,
    totais: { metas: metas.length, pesoTotal, pesoEsperado, pesoSubmetido: r2(pesoTotal - peso.rascunho), peso, qtd },
    alertaPesos: pesoTotal !== pesoEsperado,
  };
}

// T13 — matriz do desdobramento: uma linha por meta (resultado do COO + específicas), uma coluna por BU do recorte.
// Cada célula leva o peso desdobrado e a situação do Goal Card correspondente; totais por BU validam a RN-16.
// Níveis de aprovação do ciclo, em ordem (Legenda dinâmica): só número e nome da área aprovadora
const niveisDe = (base) => ((base && base.niveisAprov) || []).map((n) => ({ no: n.no, nome: n.nome })).sort((a, b) => a.no - b.no);

function agregarDesdobramento(base, cards, bus) {
  const pesoTotal = Number(base.parametros.pesoTotal) || 100;
  const resultado = Number(base.parametros.pesoResultadoCoo) || 0;
  const cardDe = (sigla, numero) => cards.find((c) => c.bu.sigla === sigla && c.meta.numero === numero);
  const celula = (sigla, numero, peso) => {
    if (!peso) return null;
    const c = cardDe(sigla, numero);
    // Resultado consolidado (meta 0): sem Goal Card, estado só quando aprovado (D-50)
    // Rascunho só vale com edição salva (D-52): card recém-criado, sem alteração, fica sem status (cinza vazio)
    const semStatus = !c || (c.consolidado && c.estado !== 'aprovado') || (c.estado === 'rascunho' && c.semAlteracao);
    return { peso, estado: semStatus ? null : c.estado, card: c && !c.consolidado ? c.card : null, nivel: !semStatus && c.estado === 'em_aprovacao' && c.nivelAprov ? c.nivelAprov.no : null };
  };
  const linhas = [{ numero: 0, titulo: "COO's Scorecard Result", tipo: 'formula', resultado: true, origem: null, nova: false,
    celulas: Object.fromEntries(bus.map((b) => [b.sigla, celula(b.sigla, 0, resultado)])) }]
    .concat(base.metasBu
      .map((m) => ({ numero: m.numero, ordem: m.ordem != null ? m.ordem : m.numero, titulo: m.titulo, tipo: m.tipo, resultado: false, origem: m.origem || null, nova: !!m.nova,
        celulas: Object.fromEntries(bus.map((b) => [b.sigla, celula(b.sigla, m.numero, m.pesos[b.sigla])])) }))
      .filter((l) => Object.values(l.celulas).some(Boolean))
      .sort((a, b) => ordemMeta(a) - ordemMeta(b) || a.numero - b.numero));
  const totais = bus.map((b) => {
    const especificas = r2(linhas.filter((l) => !l.resultado).reduce((t, l) => t + (l.celulas[b.sigla] ? l.celulas[b.sigla].peso : 0), 0));
    const aprovado = r2(linhas.reduce((t, l) => t + (l.celulas[b.sigla] && l.celulas[b.sigla].estado === 'aprovado' ? l.celulas[b.sigla].peso : 0), 0));
    const total = r2(resultado + especificas);
    return { bu: b.sigla, resultado, especificas, total, aprovado, alerta: total !== pesoTotal };
  });
  return { linhas, totais };
}

// ── T04 Goal Card ──
// Regra de acesso: qualquer usuário do Portal lê tudo; contribuidor edita os cards da sua BU; aprovador edita e aprova
// todos os cards (sem telas administrativas); administrador tem todas as telas. Papéis antigos dos exemplos são mapeados.
const ehAprovador = (papeis) => papeis.some((p) => ['aprovador', 'pci_coo', 'admin'].includes(p.papel)); // vê a fila e comenta (o administrador só acompanha)
// Quem decide (D-73): só aprovador cadastrado em algum nível (e o COO do P&CI); o administrador não aprova nem devolve, só reabre card aprovado
const ehDecisor = (papeis) => papeis.some((p) => ['aprovador', 'pci_coo'].includes(p.papel));
const contribuidorDe = (papeis, sigla) => papeis.some((p) => ['contribuidor', 'ponto_focal'].includes(p.papel) && p.bu === sigla);
// Edição (AC-05): contribuidor da BU do card, aprovador ou administrador
const ehAdmin = (papeis) => papeis.some((p) => p.papel === 'admin');
// Aprovação por nível (D-53): o card aguarda em um nível; decide quem aprova nesse nível (e, se limitado, naquela BU). O administrador vê e decide
// em qualquer nível. Sem nível no card (dados antigos/exemplos), qualquer aprovador.
function direcionadoA(card, papeis) {
  if (papeis.some((p) => p.papel === 'admin' || p.papel === 'pci_coo')) return true;
  const n = card.nivelAprov;
  if (!n) return ehAprovador(papeis);
  // Quem aprova vê SÓ a fila do próprio nível (03/12/2026): tendo um papel de
  // aprovação com nível cadastrado, é ele que vale — um papel sem nível (de
  // cadastro antigo) não abre a fila dos outros níveis. Sem nenhum papel com
  // nível, continua valendo o papel solto, senão a pessoa ficaria sem fila.
  const meus = papeis.filter((p) => p.papel === 'aprovador');
  const comNivel = meus.filter((p) => p.nivel != null);
  const valem = comNivel.length ? comNivel : meus;
  return valem.some((p) => (p.nivel == null || p.nivel === n.id) && (p.unidade == null || p.unidade === card.bu.sigla));
}
// Só o ponto focal da unidade edita e submete (D-71); aprovadores e administrador não editam fichas: aprovam, devolvem, comentam e (administrador) reabrem
const podeEditar = (papeis, sigla) => contribuidorDe(papeis, sigla);
const LIMITE_COMENTARIO = 10; // RN-08/RN-09 (limite definido na aplicação)
const MAX_COMENTARIO = 2000;  // tamanho máximo de um comentário de seção
const MAX_LOTE_APROVACAO = 200; // Goal Cards por chamada da aprovação em massa (T14)
const SECOES_CARD = ['objective', 'formula', 'unit', 'ruler', 'area', 'evidence', 'exceptions'];
const IDADES = ['todas', '3', '5']; // filtro de idade da T14: todas, há 3+ ou 5+ dias úteis na fila

// T14 Aprovações: fila do grupo de aprovação a partir da lista de cards (mesma fonte do Painel, CA-15)
function filaAprovacao(cards, filtro, hoje, podeDecidirCard, direciona) {
  const f = filtro || {};
  const min = f.idade && f.idade !== 'todas' ? Number(f.idade) : 0;
  const pend = cards.filter((c) => c.estado === 'em_aprovacao' && !c.consolidado && (!direciona || direciona(c)));
  const itens = pend
    .filter((c) => (!f.pais || c.bu.pais === f.pais) && (!f.bu || c.bu.sigla === f.bu))
    .map((c) => ({ card: c.card, bu: c.bu, meta: c.meta, versao: c.versao, desde: c.desde, idade: diasUteisEntre(c.desde, hoje),
      resubmissao: (c.versao || 0) > 1, contribuidor: c.contribuidor || null, nivelAprov: c.nivelAprov || null,
      // Nível da UNIDADE na hierarquia (4 = BU): a aprovação em massa agrupa a fila por ele, como o bloco de Exceptions
      nivelUn: c.nivelUn || null, podeDecidir: podeDecidirCard(c) }))
    .filter((it) => it.idade >= min)
    .sort((a, b) => b.idade - a.idade || a.card.localeCompare(b.card));
  return { itens, total: pend.length };
}

// Tamanho máximo de cada campo de texto do Goal Card (o mesmo da tela, GC_LIMITE)
const LIMITES_CAMPO = { objective: 500, formula: 3000, evidence: 3000 };
const MAX_EXCECAO_BU = 3000;  // "Exceções e considerações", texto próprio da BU (vai no JSON das seções)
function camposLongos(secoes) {
  const s = secoes || {}, l = Object.keys(LIMITES_CAMPO).filter((k) => String(s[k] == null ? '' : s[k]).length > LIMITES_CAMPO[k]);
  if (String(((s.exceptions || {}).bu) || '').length > MAX_EXCECAO_BU) l.push('exceptions');
  return l;
}
// Campos obrigatórios (§5): Submeter fica bloqueado enquanto algum estiver vazio (cliente e servidor).
const OBRIGATORIOS = ['objective', 'formula', 'unit', 'ruler', 'area', 'evidence'];
function camposObrigatorios(secoes) {
  const s = secoes || {}, r = s.ruler || {}, a = s.area || {};
  const vazio = (v) => v == null || String(v).trim() === '';
  const ok = {
    objective: !vazio(s.objective), formula: !vazio(s.formula), unit: !vazio(s.unit),
    ruler: !['min', 'meta', 'exc'].some((k) => vazio(r[k])), area: !vazio(a.area) && !vazio(a.responsavel), evidence: !vazio(s.evidence),
  };
  return OBRIGATORIOS.map((id) => ({ id, ok: ok[id] }));
}

// Decisão do grupo de aprovação (D-09): Devolver exige ao menos uma seção marcada para Ajustar, com o comentário de cada uma (RN-08).
// O comentário geral do rodapé é opcional desde 03/12/2026; se vier, vale o tamanho mínimo.
function validarDecisao({ decisao, comentario, revisao, ajustes } = {}) {
  const erros = [];
  const marcadas = Object.keys(revisao || {}).filter((k) => revisao[k] === 'ajustar');
  if (!['aprovar', 'devolver'].includes(decisao)) erros.push('decisao');
  const txt = String(comentario || '').trim();
  // O comentário geral do rodapé é OPCIONAL ao devolver (03/12/2026): quem
  // devolve já escreve o que precisa ser ajustado em cada seção marcada, e
  // exigir o texto de novo no rodapé só repetia o trabalho. Quando vier, ainda
  // precisa dizer alguma coisa — texto de uma ou duas letras não é comentário.
  if (decisao === 'devolver' && txt && txt.length < LIMITE_COMENTARIO) erros.push('comentario');
  if (decisao === 'devolver' && !marcadas.length) erros.push('secaoAjustar');
  // Cada item marcado para ajuste exige o seu comentário; aprovar não combina com item marcado para ajuste
  if (decisao === 'devolver' && marcadas.some((k) => !String((ajustes || {})[k] || '').trim())) erros.push('ajusteSemComentario');
  if (decisao === 'aprovar' && marcadas.length) erros.push('aprovarComAjuste');
  return erros;
}

// T04 é a ficha dos contribuidores: edição (contribuidor da BU, Rascunho ou Em revisão) ou leitura (demais casos).
// A decisão do grupo de aprovação acontece em outra tela (fila de aprovação, T14).
// Correção antes da primeira análise (D-61): submetido e ainda no 1º nível do fluxo do card, sem decisão, o card volta a ser editável;
// depois que o 1º nível aprova ou devolve, a edição fecha (nos níveis seguintes, só por devolução)
function corrigivelNoNivel1(card) {
  if (card.estado !== 'em_aprovacao') return false;
  const n = card.nivelAprov;
  if (!n) return true; // sem níveis cadastrados (fluxo de nível único): ainda sem decisão
  const fluxo = card.niveisAprov || [];
  return fluxo.length ? fluxo[0].id === n.id : n.no === 1;
}
function modoDoCard(card, papeis) {
  return podeEditar(papeis, card.bu.sigla) && (card.estado === 'rascunho' || card.estado === 'em_revisao' || corrigivelNoNivel1(card)) ? 'edicao' : 'leitura';
}
// Quem pode decidir (fila de aprovação): grupo de aprovação, card Em aprovação, sem ter editado ou submetido o card (RN-12)
function podeDecidir(card, papeis, nomeUsuario) {
  const editou = podeEditar(papeis, card.bu.sigla) && (card.editores || []).includes(nomeUsuario);
  return ehDecisor(papeis) && card.estado === 'em_aprovacao' && !editou && direcionadoA(card, papeis);
}

// Linha do tempo do card: rascunho → submissão (vN) → decisão
function linhaDoCard(card) {
  const ev = [{ id: 'rascunho', feito: !card.semAlteracao, quando: null }]; // a bolinha de Rascunho só fica marcada com edição salva (D-52)
  const sub = card.estado !== 'rascunho';
  ev.push({ id: 'submetido', feito: sub, quando: sub ? card.desde : null, versao: card.versao, quem: card.submetidoPor });
  const decidido = ['aprovado', 'negado', 'em_revisao'].includes(card.estado);
  // Um passo por nível de aprovação do ciclo que vale para a unidade (D-53); sem níveis cadastrados, o passo único de antes
  const niveis = card.niveisAprov || [];
  if (niveis.length) {
    niveis.forEach((n) => ev.push({ id: 'nivel', nivel: n.no, nome: n.nome, feito: n.decisao === 'aprovado', devolvido: n.decisao === 'devolvido', quem: n.quem, quando: n.quando,
      atual: card.estado === 'em_aprovacao' && !!card.nivelAprov && card.nivelAprov.id === n.id }));
  } else ev.push({ id: 'em_aprovacao', feito: sub, atual: card.estado === 'em_aprovacao' });
  ev.push({ id: card.estado === 'negado' ? 'negado' : card.estado === 'em_revisao' ? 'em_revisao' : 'aprovado', feito: card.estado === 'aprovado', quando: card.estado === 'aprovado' ? card.desde : null });
  return ev;
}

// ── T11 Configuração do ciclo (só o administrador, §7.1) ──
const ABAS_CONFIG = ['ciclo', 'bus', 'niveis', 'grupos', 'metas', 'parametros', 'excecoes'];
const MAX_EXCECAO = 2000; // tamanho máximo de um texto de exceções e considerações
const GRUPOS = ['contribuidor', 'aprovacao', 'admin'];
const dataValida = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(v));
// Unidades ativas de cada nível: CEO e COO (unidades), BUs ativas, GG das BUs ativas e GA dessas GG
function unidadesAtivas(nivel, unidades, bus, org) {
  // Níveis abaixo da BU (D-43): as unidades de nível 5 a 9 da estrutura (PM.UNIDADE_ORGANIZACIONAL)
  if (/^n[5-9]$/.test(nivel)) return (org || []).filter((u) => Number(u.nivel) === Number(nivel.slice(1))).map((u) => ({ id: u.nome, nome: u.nome, nivel }));
  const busOn = (bus || []).filter((b) => b.ativa !== false).map((b) => b.sigla);
  if (nivel === 'bu') return busOn.map((b) => ({ id: b, nome: b, nivel: 'bu' }));
  const gg = (unidades || []).filter((u) => u.nivel === 'gg' && busOn.includes(u.pai));
  if (nivel === 'gg') return gg;
  if (nivel === 'ga') return (unidades || []).filter((u) => u.nivel === 'ga' && gg.some((g) => g.id === u.pai));
  return (unidades || []).filter((u) => u.nivel === nivel);
}
// Soma por unidade de cada nível ativo: pontos herdados do nível acima + pesos das metas do nível (RN-16: fecha o total)
function somaPesosPorNivel(metasNivel, niveis, unidades, bus, org) {
  const r = [];
  (niveis || []).filter((n) => n.ativo).forEach((n) => {
    unidadesAtivas(n.id, unidades, bus, org).forEach((u) => {
      const soma = r2(Number(n.herdado || 0) + ((metasNivel || {})[n.id] || []).reduce((t, m) => t + (Number((m.pesos || {})[u.id]) || 0), 0));
      r.push({ nivel: n.id, unidade: u.id, nome: u.nome, soma, total: Number(n.total) });
    });
  });
  return r;
}
// Novo ciclo: ano maior que o ano atual. As janelas nascem em branco e são preenchidas na aba Ciclo; se vierem
// etapas, valem as mesmas regras de lá (no ano atual ou no seguinte e em ordem). Devolve a lista de erros (vazia = pode criar).
const ETAPAS_FIXAS = ['desdobramento', 'proposta', 'calibracao', 'oficial']; // etapas de origem (D-55): só mudam de nome
const MAX_ETAPAS = 8;
function validarNovoCiclo(ano, etapas, hoje) {
  const erros = [], atual = hoje.getFullYear();
  if (!Number.isInteger(ano) || ano <= atual || ano > 2100) erros.push({ campo: 'ano', codigo: 'ANO' });
  if (etapas == null) return erros;
  const et = Array.isArray(etapas) ? etapas : [];
  if (et.length < 4 || et.length > MAX_ETAPAS) return erros.concat({ campo: 'etapas', codigo: 'ETAPAS' });
  const noPeriodo = (v) => dataValida(v) && [atual, atual + 1].includes(Number(String(v).slice(0, 4)));
  let ant = null;
  et.forEach((e, i) => {
    const ini = i === 0 ? e.inicio : ant;
    if (!noPeriodo(ini)) erros.push({ campo: `etapas.${i}.inicio`, codigo: dataValida(ini) ? 'PERIODO' : 'DATA' });
    if (!noPeriodo(e.fim)) erros.push({ campo: `etapas.${i}.fim`, codigo: dataValida(e.fim) ? 'PERIODO' : 'DATA' });
    else if (dataValida(ini) && e.fim <= ini) erros.push({ campo: `etapas.${i}.fim`, codigo: 'ORDEM' });
    ant = e.fim;
  });
  return erros;
}
// Valida uma aba da configuração; devolve a lista de erros ({ campo, codigo, ... }) — vazia = pode gravar.
function validarConfiguracao(aba, dados, base, hoje = new Date()) {
  const erros = [];
  const d = dados || {};
  if (!ABAS_CONFIG.includes(aba)) return [{ campo: 'aba', codigo: 'ABA' }];
  if (aba === 'ciclo') {
    const ano = Number(d.ano);
    if (!Number.isInteger(ano) || ano < 2020 || ano > 2100) erros.push({ campo: 'ano', codigo: 'ANO' });
    if (!String(d.nome || '').trim()) erros.push({ campo: 'nome', codigo: 'OBRIGATORIO' });
    const et = Array.isArray(d.etapas) ? d.etapas : [];
    // Etapas (D-55): as 4 de origem, na ordem, e até 8 no total; cada uma com nome em português (e inglês, opcional)
    if (et.length < 4 || et.length > MAX_ETAPAS) erros.push({ campo: 'etapas', codigo: 'ETAPAS' });
    else if (!ETAPAS_FIXAS.every((id, i) => et[i] && et[i].id === id)) erros.push({ campo: 'etapas', codigo: 'ETAPAS' });
    et.forEach((e, i) => {
      if (!String(e.nome || '').trim()) erros.push({ campo: `etapas.${i}.nome`, codigo: 'OBRIGATORIO' });
      else if (String(e.nome).length > 100 || String(e.nomeEn || '').length > 100) erros.push({ campo: `etapas.${i}.nome`, codigo: 'TAMANHO' });
    });
    // Atividade (D-75): cascata, proposta, nível cadastrado ou nenhuma; cada atividade (menos "nenhuma") em uma janela só
    const usadas = new Set(), nos = ((base && base.niveisAprov) || []).map((n) => n.no).concat(((d && d.niveis) || []).map((n) => Number(n.no)));
    et.forEach((e, i) => {
      if (e.atividade == null || e.atividade === '') return;
      const ok = ['cascata', 'proposta', 'nenhuma'].includes(e.atividade) || (e.atividade === 'nivel' && nos.includes(Number(e.nivel)));
      if (!ok) { erros.push({ campo: `etapas.${i}.atividade`, codigo: 'ATIVIDADE' }); return; }
      const k = e.atividade === 'nivel' ? `nivel${Number(e.nivel)}` : e.atividade;
      if (k !== 'nenhuma' && usadas.has(k)) erros.push({ campo: `etapas.${i}.atividade`, codigo: 'ATIVIDADE_DUP' });
      usadas.add(k);
    });
    // Cada etapa tem início (padrão: fim da etapa anterior) e fim depois do início; os inícios seguem a ordem das etapas
    let iniAnt = null;
    et.forEach((e, i) => {
      const ini = e.inicio || (i > 0 ? et[i - 1].fim : null);
      // Datas das janelas: só no ano atual ou no seguinte (D-35)
      const fora = (v) => dataValida(v) && ![hoje.getFullYear(), hoje.getFullYear() + 1].includes(Number(String(v).slice(0, 4)));
      if (fora(ini)) erros.push({ campo: `etapas.${i}.inicio`, codigo: 'PERIODO' });
      if (fora(e.fim)) erros.push({ campo: `etapas.${i}.fim`, codigo: 'PERIODO' });
      if (!dataValida(ini)) erros.push({ campo: `etapas.${i}.inicio`, codigo: 'DATA' });
      else if (iniAnt && ini < iniAnt) erros.push({ campo: `etapas.${i}.inicio`, codigo: 'ORDEM' });
      if (!dataValida(e.fim)) erros.push({ campo: `etapas.${i}.fim`, codigo: 'DATA' });
      else if (dataValida(ini) && e.fim <= ini) erros.push({ campo: `etapas.${i}.fim`, codigo: 'ORDEM' });
      if (dataValida(ini)) iniAnt = ini;
    });
  }
  if (aba === 'metas') {
    const niveis = d.niveis || base.niveis, unidades = d.unidades || base.unidades, bus = d.bus || base.bus;
    Object.entries(d.metasNivel || {}).forEach(([nivel, lista]) => (lista || []).forEach((m, i) => {
      if (!String(m.titulo || '').trim()) erros.push({ campo: `metas.${nivel}.${i}.titulo`, codigo: 'OBRIGATORIO' });
      Object.values(m.pesos || {}).forEach((p) => { if (!(Number(p) >= 0 && Number(p) <= 1000)) erros.push({ campo: `metas.${nivel}.${i}.pesos`, codigo: 'PESO' }); });
    }));
    somaPesosPorNivel(d.metasNivel, niveis, unidades, bus, d.org || base.org).filter((x) => x.soma !== x.total)
      .forEach((x) => erros.push({ campo: 'pesos', codigo: 'RN16', aviso: x.soma < x.total, nivel: x.nivel, unidade: x.unidade, soma: x.soma, total: x.total })); // abaixo do total é aviso (grava parcial); acima do total bloqueia
  }
  // Níveis de aprovação do ciclo (D-53): ordem 1..N sem buracos, nome obrigatório, níveis de unidade 1 a 9
  if (aba === 'niveis') {
    const lista = d.niveis || [];
    lista.forEach((n, i) => {
      if (!String(n.nome || '').trim()) erros.push({ campo: `niveis.${i}.nome`, codigo: 'OBRIGATORIO' });
      else if (String(n.nome).length > 100) erros.push({ campo: `niveis.${i}.nome`, codigo: 'TAMANHO' });
      if (Number(n.no) !== i + 1) erros.push({ campo: `niveis.${i}.no`, codigo: 'ORDEM' });
      if (n.unidades != null && !(Array.isArray(n.unidades) && n.unidades.every((u) => Number.isInteger(Number(u)) && u >= 1 && u <= 9))) erros.push({ campo: `niveis.${i}.unidades`, codigo: 'UNIDADES' });
    });
    if (!lista.some((n) => n.ativo !== false)) erros.push({ campo: 'niveis', codigo: 'SEM_NIVEL', aviso: true }); // sem nível ativo, ninguém submete
  }
  if (aba === 'grupos') {
    // Ponto focal também em CEO, COO e níveis abaixo da BU (D-64): os nomes da estrutura valem, menos o Presidente
    const siglas = base.bus.map((b) => b.sigla).concat((d.bus || []).map((b) => b.sigla), (base.org || []).filter((u) => Number(u.nivel) >= 2).map((u) => u.nome));
    (d.membros || []).forEach((m, i) => {
      if (!/^[A-Za-z0-9]{4,12}$/.test(String(m.matricula || ''))) erros.push({ campo: `membros.${i}.matricula`, codigo: 'MATRICULA' });
      if (!GRUPOS.includes(m.grupo)) erros.push({ campo: `membros.${i}.grupo`, codigo: 'GRUPO' });
      const precisaBu = m.grupo === 'contribuidor';
      if (precisaBu && !siglas.includes(m.bu)) erros.push({ campo: `membros.${i}.bu`, codigo: 'BU' });
      // Aprovação: o nível é obrigatório e precisa existir no ciclo (D-53); a BU é opcional (vazio = todas)
      if (m.grupo === 'aprovacao') {
        const nos = (base.niveisAprov || []).map((n) => n.no).concat((d.niveis || []).map((n) => Number(n.no)));
        if (!nos.includes(Number(m.nivel))) erros.push({ campo: `membros.${i}.nivel`, codigo: 'NIVEL_APROVACAO' });
        if (m.bu && !siglas.includes(m.bu)) erros.push({ campo: `membros.${i}.bu`, codigo: 'BU' });
      }
    });
    if (!(d.membros || []).some((m) => m.grupo === 'aprovacao')) erros.push({ campo: 'membros', codigo: 'SEM_APROVADOR', aviso: true }); // pode salvar sem aprovadores (D-45)
    if (!(d.membros || []).some((m) => m.grupo === 'admin')) erros.push({ campo: 'membros', codigo: 'SEM_ADMIN' });
  }
  if (aba === 'parametros') {
    (d.parametros || []).forEach((p, i) => {
      const ref = base.parametros.find((x) => x.id === p.id);
      const v = Number(p.valor);
      if (!ref || !Number.isFinite(v) || v < ref.min || v > ref.max) erros.push({ campo: `parametros.${i}`, codigo: 'FAIXA', id: p.id });
    });
    (d.niveis || []).forEach((n, i) => {
      const ref = base.niveis.find((x) => x.id === n.id);
      if (!ref) return erros.push({ campo: `niveis.${i}`, codigo: 'NIVEL' });
      if (!String(n.nome || '').trim()) erros.push({ campo: `niveis.${i}.nome`, codigo: 'OBRIGATORIO' });
      const t = Number(n.total), h = Number(n.herdado);
      if (!Number.isFinite(t) || t < 1 || t > 1000) erros.push({ campo: `niveis.${i}.total`, codigo: 'FAIXA' });
      if (!Number.isFinite(h) || h < 0 || h >= t || (i === 0 && h !== 0)) erros.push({ campo: `niveis.${i}.herdado`, codigo: 'FAIXA' });
      if (n.fixo && !n.ativo) erros.push({ campo: `niveis.${i}.ativo`, codigo: 'FIXO' });
    });
    // GA só fica ativo com a GG ativa (o desdobramento não pula nível)
    const nv = Object.fromEntries((d.niveis || []).map((n) => [n.id, n]));
    if (nv.ga && nv.ga.ativo && nv.gg && !nv.gg.ativo) erros.push({ campo: 'niveis.ga.ativo', codigo: 'SALTO' });
  }
  // Exceções e considerações: texto por site (não editável pela BU) e se aparece no Goal Card
  if (aba === 'excecoes') {
    // Texto por site (só sites do cadastro): até MAX_EXCECAO caracteres e se aparece no Goal Card
    // Unidades e cards aceitos: os que o servidor devolveu na configuração (CEO, COO, BUs e abaixo da BU; D-62)
    const unidadesOk = Object.keys((base.excecoes || {}).bus || {}).concat(base.bus.map((b) => b.sigla));
    const cardsOk = new Set(((base.excecoes || {}).cards || []).map((k) => k.id));
    (d.cards || []).forEach((k, i) => {
      if (!k || !cardsOk.has(k.id)) erros.push({ campo: `cards.${i}`, codigo: 'CARD' });
      else if (String(k.texto || '').length > MAX_EXCECAO) erros.push({ campo: `cards.${i}.texto`, codigo: 'TAMANHO' });
    });
    Object.entries(d.bus || {}).forEach(([sigla, v]) => {
      if (!unidadesOk.includes(sigla) || !v || typeof v.ver !== 'boolean') erros.push({ campo: `bus.${sigla}`, codigo: 'BU' });
      else if (String(v.texto || '').length > MAX_EXCECAO) erros.push({ campo: `bus.${sigla}.texto`, codigo: 'TAMANHO' });
    });
  }
  if (aba === 'bus') {
    const bus = d.bus || [];
    if (!bus.some((b) => b.ativa)) erros.push({ campo: 'bus', codigo: 'SEM_BU', aviso: true }); // pode salvar sem BU (D-39)
    const vistos = new Set();
    bus.forEach((b, i) => {
      const nome = String(b.sigla || '').trim();
      if (!nome) erros.push({ campo: `bus.${i}.sigla`, codigo: 'OBRIGATORIO' });
      else if (vistos.has(nome.toLowerCase())) erros.push({ campo: `bus.${i}.sigla`, codigo: 'DUPLICADA' });
      vistos.add(nome.toLowerCase());
      if (!String(b.escopo || b.pais || '').trim()) erros.push({ campo: `bus.${i}.pais`, codigo: 'OBRIGATORIO' });
    });
    // Exclusão: só BU sem Goal Card submetido no ciclo (com card, tira-se do ciclo)
    base.bus.filter((o) => o.cardsSubmetidos > 0 && !bus.some((b) => (b.id != null && b.id === o.id) || (b.origem || b.sigla) === o.sigla))
      .forEach((o) => erros.push({ campo: 'bus', codigo: 'BU_COM_CARDS', bu: o.sigla }));
    // Unidades organizacionais (D-40): nível 1 a 9 (1 Presidente, 2 CEO, 3 COO, 4 BU), um só nível 1, pai no nível de cima, nomes únicos
    if (d.org) {
      const todas = d.org.concat(bus.map((b) => ({ ...b, nivel: b.nivel == null ? 4 : b.nivel, nome: b.nome || b.sigla })));
      const chave = (u) => String(u.id != null ? u.id : u.chave);
      const porChave = new Map(todas.map((u) => [chave(u), u]));
      const nomes = new Set();
      todas.forEach((u) => {
        const n = Number(u.nivel), nome = String(u.nome || '').trim(), pai = u.pai == null || u.pai === '' ? null : porChave.get(String(u.pai));
        if (!Number.isInteger(n) || n < 1 || n > 9) erros.push({ campo: `unidade.${chave(u)}.nivel`, codigo: 'NIVEL' });
        else if (n === 1 ? u.pai != null && u.pai !== '' : !pai || Number(pai.nivel) !== n - 1) erros.push({ campo: `unidade.${chave(u)}.pai`, codigo: 'PAI' });
        if (!nome) erros.push({ campo: `unidade.${chave(u)}.nome`, codigo: 'OBRIGATORIO' });
        else if (nomes.has(nome.toLowerCase())) erros.push({ campo: `unidade.${chave(u)}.nome`, codigo: 'DUPLICADA' });
        nomes.add(nome.toLowerCase());
        if (!String(u.escopo || u.pais || '').trim()) erros.push({ campo: `unidade.${chave(u)}.escopo`, codigo: 'OBRIGATORIO' });
      });
      if (todas.filter((u) => Number(u.nivel) === 1).length > 1) erros.push({ campo: 'unidade', codigo: 'NIVEL1' });
    }
  }
  return erros;
}

// Fluxo de aprovação do Action Log (D-74): funil do que está em cada etapa e a trilha de cada ficha (rascunho → versões → decisões por nível → aprovado).
// `cards` vêm do painel; `raw` da fonte (níveis, versões, decisões, rascunhos); filtro por BU e meta (listas).
const ESTADO_ORDEM = { em_aprovacao: 0, em_revisao: 1, rascunho: 2, aprovado: 3 };
function montarFluxo(cards, raw, f, hoje, limiteDias) {
  const listaF = (v) => String(v || '').split(',').filter(Boolean);
  const bus = listaF(f.bu), metas = listaF(f.meta), niveis = (raw && raw.niveis) || [];
  const dias = (a, b) => Math.max(0, Math.round(((new Date(b) - new Date(a)) / 86400000) * 10) / 10);
  const fichas = [], medias = {};
  cards.filter((c) => !c.consolidado && (!bus.length || bus.includes(c.bu.sigla)) && (!metas.length || metas.includes(String(c.meta.numero)))).forEach((c) => {
    const vs = raw.versoes.filter((v) => v.card === c.card), ds = raw.decisoes.filter((d) => d.card === c.card), rs = raw.rascunhos.find((r) => r.card === c.card);
    const trilha = [];
    let ant = null;
    const passo = (p) => { trilha.push(p); if (p.quando) ant = p.quando; };
    if (rs) passo({ id: 'rascunho', rot: 'rascunho', quando: rs.primeiro, quem: c.contribuidor || '', est: 'ok' });
    vs.forEach((v) => {
      passo({ id: 'v' + v.no, rot: v.no === 1 ? 'submetido' : v.motivo === 'reabertura' ? 'reaberto' : 'reenviado', versao: v.no, quando: v.quando, quem: v.quem, est: 'ok', dias: ant ? dias(ant, v.quando) : null });
      ds.filter((d) => d.versao === v.no).sort((a, b) => a.nivel.no - b.nivel.no).forEach((d) => {
        const dd = ant ? dias(ant, d.quando) : null;
        if (d.decisao === 'aprovado' && dd != null) (medias[d.nivel.no] = medias[d.nivel.no] || []).push(dd);
        passo({ id: `d${v.no}n${d.nivel.no}`, rot: d.decisao === 'aprovado' ? 'nivel' : 'devolvido', nivel: d.nivel, versao: v.no, quando: d.quando, quem: d.quem, est: d.decisao === 'aprovado' ? 'ok' : 'dev', dias: dd, comentario: d.decisao === 'devolvido' ? d.comentario : '' });
      });
    });
    let paradoDias = 0;
    const desde = c.desde ? `${c.desde}T00:00:00` : ant;
    if (c.estado === 'em_aprovacao') {
      const atual = c.nivelAprov ? c.nivelAprov.no : null;
      const restam = niveis.filter((n) => atual == null || n.no >= atual);
      restam.forEach((n, i) => {
        if (i === 0) { paradoDias = diasUteisEntre(c.desde || String(desde).slice(0, 10), hoje); passo({ id: 'n' + n.no, rot: 'aguarda', nivel: { no: n.no, nome: n.nome }, est: 'atual', dias: dias(desde, hoje) }); }
        else trilha.push({ id: 'n' + n.no, rot: 'nivel', nivel: { no: n.no, nome: n.nome }, est: 'futuro' });
      });
      if (!restam.length) trilha.push({ id: 'aguarda', rot: 'aguarda', est: 'atual', dias: dias(desde, hoje) });
      trilha.push({ id: 'aprovado', rot: 'aprovado', est: 'futuro' });
    } else if (c.estado === 'em_revisao') trilha.push({ id: 'corrigir', rot: 'corrigir', est: 'atual', dias: dias(desde, hoje) });
    else if (c.estado === 'aprovado') trilha.push({ id: 'aprovado', rot: 'aprovado', est: 'ok', quando: desde, versao: c.versao });
    else if (!trilha.length) trilha.push({ id: 'rascunho', rot: 'rascunho', est: c.semAlteracao ? 'futuro' : 'atual', quem: c.contribuidor || '' });
    fichas.push({ card: c.card, bu: c.bu.sigla, meta: { numero: c.meta.numero, titulo: c.meta.titulo }, estado: c.estado, semAlteracao: !!c.semAlteracao, versao: c.versao, pontoFocal: c.contribuidor || '', nivel: c.nivelAprov || null,
      parado: c.estado === 'em_aprovacao' && paradoDias > limiteDias, paradoDias, trilha });
  });
  const cont = (fn) => fichas.filter(fn).length;
  const etapas = [
    { id: 'rascunho', n: cont((x) => x.estado === 'rascunho' && !x.semAlteracao) },
    { id: 'submetido', n: cont((x) => x.estado !== 'rascunho') },
    ...niveis.map((n) => ({ id: 'nivel', nivel: n, n: cont((x) => x.estado === 'em_aprovacao' && x.nivel && x.nivel.no === n.no), devolvidas: cont((x) => x.estado === 'em_revisao' && x.nivel && x.nivel.no === n.no),
      parados: cont((x) => x.parado && x.nivel && x.nivel.no === n.no), medio: medias[n.no] ? Math.round(medias[n.no].reduce((t, v) => t + v, 0) / medias[n.no].length * 10) / 10 : null })),
    { id: 'aprovado', n: cont((x) => x.estado === 'aprovado') },
  ];
  fichas.sort((a, b) => (b.parado - a.parado) || (ESTADO_ORDEM[a.estado] - ESTADO_ORDEM[b.estado]) || (b.paradoDias - a.paradoDias) || a.card.localeCompare(b.card));
  return { etapas, fichas, limiteDias };
}

// ── T07 Action Log (§7.3): filtros BU, Meta, Seção, Tipo, Período e Goal Card; leitura aberta a quem tem papel no ciclo ──
const TIPOS_EVENTO = ['rascunho', 'submissao', 'recolhimento', 'decisao', 'reabertura', 'comentario', 'configuracao', 'acesso_negado'];
const SECOES_LOG = ['objective', 'formula', 'unit', 'ruler', 'area', 'evidence', 'exceptions', 'ciclo', 'bus', 'grupos', 'metas', 'parametros'];
const PERIODOS = ['7', '30', 'ciclo'];
// Valida o filtro (valor fora da lista → erro) e devolve os eventos que passam; `porTipo` ignora o filtro de tipo,
// para os cartões do topo mostrarem quanto há de cada tipo no recorte atual.
function filtrarEventos(eventos, q, hoje, metas, bus) {
  // BU, Meta, Seção e Tipo aceitam vários valores, separados por vírgula (D-73)
  const lista = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  const f = { bu: lista(q.bu).join(','), meta: lista(q.meta).join(','), secao: lista(q.secao).join(','), tipo: lista(q.tipo).join(','), periodo: String(q.periodo || 'ciclo'), card: String(q.card || '') };
  const L = { bu: lista(f.bu), meta: lista(f.meta), secao: lista(f.secao), tipo: lista(f.tipo) };
  const erros = [];
  if (L.bu.some((x) => !bus.some((b) => b.sigla === x))) erros.push('bu');
  if (L.meta.some((x) => !metas.some((m) => String(m.numero) === x))) erros.push('meta');
  if (L.secao.some((x) => !SECOES_LOG.includes(x))) erros.push('secao');
  if (L.tipo.some((x) => !TIPOS_EVENTO.includes(x))) erros.push('tipo');
  if (!PERIODOS.includes(f.periodo)) erros.push('periodo');
  if (f.card && !/^GC-[A-Z]{2,3}-\d{2}$/.test(f.card)) erros.push('card');
  if (erros.length) return { erros };
  let limite = '';
  if (f.periodo !== 'ciclo') {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - Number(f.periodo) + 1);
    limite = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const semTipo = eventos.filter((e) => (!L.bu.length || L.bu.includes(e.bu)) && (!L.meta.length || (e.meta && L.meta.includes(String(e.meta.numero)))) &&
    (!L.secao.length || L.secao.includes(e.secao)) && (!limite || e.quando.slice(0, 10) >= limite) && (!f.card || e.card === f.card));
  const porTipo = Object.fromEntries(TIPOS_EVENTO.map((t) => [t, semTipo.filter((e) => e.tipo === t).length]));
  return { filtro: f, lista: L.tipo.length ? semTipo.filter((e) => L.tipo.includes(e.tipo)) : semTipo, porTipo, totalSemTipo: semTipo.length };
}

const veTodas = (papeis) => papeis.some((p) => p.papel === 'pci_coo' || p.papel === 'admin');
const ACOES_CICLO = ['fechar', 'reabrir', 'novo'];
// Campos internos da fonte (começam com _) não vão para o navegador
const publico = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !k.startsWith('_')));

/**
 * dados: fonte injetada — criarFonteBanco (aip-goals-banco.js, a do app) ou a de exemplo dos testes
 * (tests/fonte-exemplo.js). Contrato: contexto(email) → { papeis, quem, nome }; painel, desdobramento, goalCard,
 * versoes, actionLog, configuracao (leituras; null = não há ciclo); salvarRascunho, submeter, reabrir, decidir,
 * comentar, salvarConfiguracao, acaoCiclo, registrarNegado (gravações).
 */
function criarAipGoalsRouter({ dados, agora = () => new Date() } = {}) {
  if (!dados || typeof dados.contexto !== 'function') throw new Error('criarAipGoalsRouter: `dados` é obrigatório (fonte do banco ou de exemplo)');
  const router = express.Router();
  const marca = () => ({ exemplo: !!dados.exemplo, desatualizado: false });

  // Limite de pedidos por usuário (X-Forwarded-Email do proxy; sem ele, o IP) por minuto
  const contagem = new Map();
  let janela = Date.now();
  router.use((req, res, next) => {
    if (Date.now() - janela > 60000) { contagem.clear(); janela = Date.now(); }
    const quem = String(req.get('X-Forwarded-Email') || req.ip || '').toLowerCase();
    const n = (contagem.get(quem) || 0) + 1;
    contagem.set(quem, n);
    if (n > LIMITE_POR_MINUTO) return res.status(429).json({ error: 'Muitos pedidos. Tente de novo em um minuto.', codigo: 'LIMITE' });
    next();
  });

  router.get('/ping', (req, res) => res.json({ ok: true, fonte: dados.fonte || 'banco' }));

  // Identidade SOMENTE do proxy (AC-01); contexto = papéis do usuário no ciclo atual e a matrícula (RN-12)
  async function contexto(req, res) {
    const email = String(req.get('X-Forwarded-Email') || '').trim().toLowerCase();
    if (!email) { res.status(401).json({ error: 'Usuário não identificado.', codigo: 'SEM_IDENTIDADE' }); return null; }
    const hoje = agora();
    const c = await dados.contexto(email, hoje);
    return { email, hoje, papeis: c.papeis || [], quem: c.quem || null, nome: c.nome || email, idCiclo: c.idCiclo };
  }
  const semCiclo = (res) => res.status(409).json({ error: 'Nenhum ciclo cadastrado. Rode a carga inicial (database/002_pm_carga_inicial.sql).', codigo: 'SEM_CICLO' });
  // Acesso negado vira evento do Action Log (T12); falha ao registrar não muda a resposta
  const negar = (res, ctx, msg, detalhe, codigo = 'SEM_ACESSO') => {
    if (dados.registrarNegado) Promise.resolve().then(() => dados.registrarNegado(ctx, detalhe)).catch((err) => console.error(`${TAG} acesso negado (log):`, err.message));
    return res.status(403).json({ error: msg, codigo });
  };
  // Erro: conflito de estado (409) passa a mensagem; o resto fica só no log
  const falha = (res, rota, err, msg) => {
    if (err && err.status === 409) return res.status(409).json({ error: err.message, codigo: err.codigo || 'ESTADO' });
    console.error(`${TAG} ${rota}:`, err && err.message);
    return res.status(500).json({ error: msg, codigo: 'ERRO' });
  };

  // T00 Início: ciclo atual (etapa, janelas, BUs) e os papéis do usuário para o menu (AC-02)
  // Marca do que mudou (D-68): a tela de cada usuário consulta e se atualiza quando outro usuário submete, decide ou muda a configuração
  router.get('/sinal', async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      res.json({ marca: typeof dados.sinal === 'function' ? await dados.sinal() : '' });
    } catch (err) { falha(res, '/sinal', err, 'Não foi possível consultar as mudanças.'); }
  });

  router.get('/inicio', async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const ciclo = await dados.ciclo(ctx.hoje);
      // Menu Aprovações (D-70): quantos cards esperam a decisão deste usuário (os do nível e da BU dele)
      let pendentes = null;
      if (ciclo && ehAprovador(ctx.papeis)) {
        const base = await dados.painel(ctx.hoje);
        pendentes = base ? filaAprovacao(base.cards, {}, ctx.hoje, (c) => podeDecidir({ ...c, editores: c.editores || [] }, ctx.papeis, ctx.quem), (c) => direcionadoA(c, ctx.papeis)).itens.filter((i) => i.podeDecidir).length : 0;
      }
      res.json({ ciclo, usuario: { papeis: ctx.papeis, nome: ctx.nome }, pendentesAprovacao: pendentes, atualizadoEm: ctx.hoje.toISOString(), ...marca() });
    } catch (err) { falha(res, '/inicio', err, 'Não foi possível carregar o início.'); }
  });

  router.get('/painel', async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      // O Painel é do grupo P&CI/COO e do administrador (AC-07); demais perfis, 403.
      if (!veTodas(ctx.papeis)) return res.status(403).json({ error: 'Sem acesso a esta tela.', codigo: 'SEM_ACESSO' });
      const base = await dados.painel(ctx.hoje); if (!base) return semCiclo(res);
      const limite = Number(base.parametros.diasParado) || 3;
      const pais = String(req.query.pais || ''), bu = String(req.query.bu || '');
      const paises = [...new Set(base.ciclo.bus.map((b) => b.pais))];
      if (pais && !paises.includes(pais)) return res.status(400).json({ error: 'País inválido.', codigo: 'FILTRO' });
      if (bu && !base.ciclo.bus.some((b) => b.sigla === bu && (!pais || b.pais === pais))) return res.status(400).json({ error: 'BU inválida.', codigo: 'FILTRO' });
      const filtrados = base.cards.filter((c) => (!pais || c.bu.pais === pais) && (!bu || c.bu.sigla === bu));
      const ordem = base.ciclo.bus.filter((b) => (!pais || b.pais === pais) && (!bu || b.sigla === bu));
      res.json({ ciclo: base.ciclo, parametros: { diasParado: limite }, filtro: { pais, bu }, ...agregarPainel(filtrados, ordem, limite, ctx.hoje), progresso: progressoEtapas(filtrados, base.ciclo.etapas, base.niveisAprov), atualizadoEm: ctx.hoje.toISOString(), ...marca() });
    } catch (err) { falha(res, '/painel', err, 'Não foi possível carregar o painel.'); }
  });

  router.get('/metas', async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const base = await dados.painel(ctx.hoje); if (!base) return semCiclo(res);
      // Leitura aberta (AC-05): todas as BUs; sem ?bu=, abre na BU do contribuidor
      const bus = base.ciclo.bus;
      const limite = Number(base.parametros.diasParado) || 3, pesoTotal = Number(base.parametros.pesoTotal) || 100;
      if (!bus.length) return res.json({ ciclo: base.ciclo, bu: null, bus, parametros: { diasParado: limite, pesoTotal }, ...agregarMetas([], pesoTotal, limite, ctx.hoje), atualizadoEm: ctx.hoje.toISOString(), ...marca() });
      const minha = ctx.papeis.find((p) => p.bu && bus.some((b) => b.sigla === p.bu));
      const sigla = String(req.query.bu || (minha ? minha.bu : bus[0].sigla));
      const bu = bus.find((b) => b.sigla === sigla);
      if (!bu) return res.status(404).json({ error: 'Não encontrado.', codigo: 'NAO_ENCONTRADO' });
      const daBu = base.cards.filter((c) => c.bu.sigla === bu.sigla), ag = agregarMetas(daBu, pesoTotal, limite, ctx.hoje);
      res.json({ ciclo: base.ciclo, bu, bus, niveis: niveisDe(base), parametros: { diasParado: limite, pesoTotal: ag.totais.pesoEsperado }, ...ag, progresso: progressoEtapas(daBu, base.ciclo.etapas, base.niveisAprov), atualizadoEm: ctx.hoje.toISOString(), ...marca() });
    } catch (err) { falha(res, '/metas', err, 'Não foi possível carregar as metas.'); }
  });

  router.get('/desdobramento', async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const base = await dados.desdobramento(ctx.hoje); if (!base) return semCiclo(res);
      const bus = base.ciclo.bus.filter((b) => b.nivel == null || b.nivel === 4); // Goals Matrix: só as BUs (nível 4); leitura aberta (AC-05)
      const painel = await dados.painel(ctx.hoje), cards = painel.cards.filter((c) => bus.some((b) => b.sigla === c.bu.sigla));
      res.json({ ciclo: base.ciclo, niveis: niveisDe(painel), parametros: base.parametros, scorecardCoo: base.scorecardCoo, bus, ...agregarDesdobramento(base, cards, bus), atualizadoEm: ctx.hoje.toISOString(), ...marca() });
    } catch (err) { falha(res, '/desdobramento', err, 'Não foi possível carregar o desdobramento.'); }
  });

  // ── T04 Goal Card ──
  async function lerCard(req, res, hoje) {
    const codigo = String((req.query && req.query.card) || (req.body && req.body.card) || '');
    if (!/^GC-[A-Z]{2,3}-\d{2}$/.test(codigo)) { res.status(400).json({ error: 'Card inválido.', codigo: 'PARAMETRO' }); return null; }
    const card = await dados.goalCard(codigo, hoje);
    // A meta nº 0 (resultado do nível acima) não tem Goal Card próprio: não se vê, não se escreve, não se decide (D-50)
    if (!card || (card.meta && card.meta.resultado)) { res.status(404).json({ error: 'Não encontrado.', codigo: 'NAO_ENCONTRADO' }); return null; }
    return card;
  }

  router.get('/goal-card', async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const card = await lerCard(req, res, ctx.hoje); if (!card) return; // leitura aberta (AC-07)
      const modo = modoDoCard(card, ctx.papeis);
      res.json({ ...publico(card), modo, obrigatorios: camposObrigatorios(card.secoes), linha: linhaDoCard(card),
        correcao: modo === 'edicao' && card.estado === 'em_aprovacao', // D-61: corrigir e reenviar antes da decisão do 1º nível
        permissoes: { editar: modo === 'edicao', reabrir: ehAdmin(ctx.papeis) && card.estado === 'aprovado' },
        parametros: { minComentario: LIMITE_COMENTARIO }, atualizadoEm: ctx.hoje.toISOString(), ...marca() });
    } catch (err) { falha(res, '/goal-card', err, 'Não foi possível carregar o Goal Card.'); }
  });

  // Rascunho gravado no banco (Salvar rascunho): mesmas permissões da edição
  router.post('/goal-card/rascunho', express.json({ limit: '100kb' }), async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const card = await lerCard(req, res, ctx.hoje); if (!card) return;
      if (!podeEditar(ctx.papeis, card.bu.sigla)) return negar(res, ctx, 'Sem permissão para editar esta BU.', `tentou salvar o rascunho de ${card.card} sem ser ponto focal da BU`);
      if (!['rascunho', 'em_revisao'].includes(card.estado)) return res.status(409).json({ error: 'O card não está em edição.', codigo: 'ESTADO' });
      const secoes = { ...(req.body.secoes || {}), area: card.secoes.area };
      const longos = camposLongos(secoes);
      if (longos.length) return res.status(400).json({ error: 'Texto longo demais.', codigo: 'TAMANHO', campos: longos });
      await dados.salvarRascunho(card, secoes, ctx.quem, ctx);
      res.json({ ok: true });
    } catch (err) { falha(res, '/goal-card/rascunho', err, 'Não foi possível salvar o rascunho.'); }
  });

  router.post('/goal-card/submeter', express.json({ limit: '100kb' }), async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const card = await lerCard(req, res, ctx.hoje); if (!card) return;
      // Escrita: contribuidor da BU, aprovador ou administrador (AC-04, AC-05)
      if (!podeEditar(ctx.papeis, card.bu.sigla)) return negar(res, ctx, 'Sem permissão para editar esta BU.', `tentou submeter ${card.card} sem ser ponto focal da BU`);
      // Em aprovação, só antes da decisão do 1º nível (D-61)
      if (!['rascunho', 'em_revisao'].includes(card.estado) && !corrigivelNoNivel1(card)) return res.status(409).json({ error: card.estado === 'em_aprovacao' ? 'O 1º nível de aprovação já analisou esta ficha: a correção só é possível se ela for devolvida.' : 'O card não está em edição.', codigo: 'ESTADO' });
      // Área responsável não é editável: vale a do cadastro da BU
      const secoes = { ...(req.body.secoes || {}), area: card.secoes.area };
      const longos = camposLongos(secoes);
      if (longos.length) return res.status(400).json({ error: 'Texto longo demais.', codigo: 'TAMANHO', campos: longos });
      const pend = camposObrigatorios(secoes).filter((x) => !x.ok).map((x) => x.id);
      if (pend.length) return res.status(400).json({ error: 'Campos obrigatórios sem preencher.', codigo: 'OBRIGATORIOS', pendentes: pend });
      const r = await dados.submeter(card, secoes, ctx);
      res.json({ ok: true, ...r });
    } catch (err) { falha(res, '/goal-card/submeter', err, 'Não foi possível submeter.'); }
  });

  // Reabrir um card aprovado: só o administrador; o card volta para Rascunho
  router.post('/goal-card/reabrir', express.json({ limit: '10kb' }), async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const card = await lerCard(req, res, ctx.hoje); if (!card) return;
      if (!ehAdmin(ctx.papeis)) return negar(res, ctx, 'Só o administrador reabre um card aprovado.', `tentou reabrir ${card.card} sem ser administrador`);
      if (card.estado !== 'aprovado') return res.status(409).json({ error: 'Só um card aprovado pode ser reaberto.', codigo: 'ESTADO' });
      const r = await dados.reabrir(card, ctx);
      res.json({ ok: true, ...r });
    } catch (err) { falha(res, '/goal-card/reabrir', err, 'Não foi possível reabrir o Goal Card.'); }
  });

  router.post('/goal-card/decisao', express.json({ limit: '100kb' }), async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const card = await lerCard(req, res, ctx.hoje); if (!card) return;
      if (!ehDecisor(ctx.papeis)) return negar(res, ctx, 'Decisão restrita aos aprovadores.', `tentou decidir ${card.card} sem ser aprovador (o administrador não aprova)`);
      if (card.estado !== 'em_aprovacao') return res.status(409).json({ error: 'O card não está em aprovação.', codigo: 'ESTADO' });
      if (!direcionadoA(card, ctx.papeis)) return negar(res, ctx, 'Este card aguarda a aprovação de outro nível.', `tentou decidir ${card.card} fora do seu nível de aprovação`);
      if (!podeDecidir(card, ctx.papeis, ctx.quem)) return res.status(403).json({ error: 'Quem editou ou submeteu o card não decide (RN-12).', codigo: 'RN12' });
      const erros = validarDecisao(req.body);
      if (erros.length) return res.status(400).json({ error: 'Decisão incompleta.', codigo: 'VALIDACAO', erros });
      const r = await dados.decidir(card, req.body, ctx);
      res.json({ ok: true, ...r });
    } catch (err) { falha(res, '/goal-card/decisao', err, 'Não foi possível registrar a decisão.'); }
  });

  // Aprovação em massa (T14): aprova de uma vez os cards marcados na fila.
  //
  // Só APROVAR. Devolver exige seção marcada para ajuste e o comentário de
  // cada uma — isso é decisão card a card, na ficha.
  //
  // Cada card passa pelas MESMAS travas de /goal-card/decisao (estado, nível
  // de direcionamento e RN-12). A diferença é o que acontece quando um card
  // não passa: aqui ele é PULADO e a resposta diz por quê, em vez de derrubar
  // o lote inteiro — numa fila de dezenas, um card decidido por outra pessoa
  // no meio do caminho não pode anular o trabalho todo.
  //
  // Os cards saem de dados.painel(), a mesma fonte da fila (e já em cache):
  // nada de uma leitura de ficha por card.
  router.post('/aprovacoes/em-massa', express.json({ limit: '50kb' }), async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      if (!ehDecisor(ctx.papeis)) return negar(res, ctx, 'Decisão restrita aos aprovadores.', 'tentou aprovar em massa sem ser aprovador');
      const pedidos = [...new Set((Array.isArray(req.body.cards) ? req.body.cards : []).map(String))].filter((c) => /^GC-[A-Z]{2,3}-\d{2}$/.test(c));
      if (!pedidos.length) return res.status(400).json({ error: 'Nenhum Goal Card marcado.', codigo: 'VALIDACAO', erros: ['cards'] });
      if (pedidos.length > MAX_LOTE_APROVACAO) return res.status(400).json({ error: `São aceitos no máximo ${MAX_LOTE_APROVACAO} Goal Cards por vez.`, codigo: 'LOTE' });
      const comentario = String(req.body.comentario || '').trim().slice(0, MAX_COMENTARIO);
      const base = await dados.painel(ctx.hoje); if (!base) return semCiclo(res);
      const porCodigo = new Map(base.cards.map((c) => [c.card, c]));

      const aptos = [], pulados = [];
      for (const cod of pedidos) {
        const c = porCodigo.get(cod);
        if (!c || c.consolidado) { pulados.push({ card: cod, motivo: 'NAO_ENCONTRADO' }); continue; }
        if (c.estado !== 'em_aprovacao') { pulados.push({ card: cod, motivo: 'ESTADO' }); continue; }
        if (!direcionadoA(c, ctx.papeis)) { pulados.push({ card: cod, motivo: 'NIVEL' }); continue; }
        if (!podeDecidir({ ...c, editores: c.editores || [] }, ctx.papeis, ctx.quem)) { pulados.push({ card: cod, motivo: 'RN12' }); continue; }
        aptos.push(c);
      }
      if (!aptos.length) return res.json({ ok: true, aprovados: 0, cards: [], pulados });

      const r = await dados.aprovarEmLote(aptos, comentario, ctx);
      res.json({ ok: true, aprovados: r.aprovados, cards: r.cards, pulados: pulados.concat(r.pulados || []), ...(dados.exemplo ? { simulado: true } : {}) });
    } catch (err) { falha(res, '/aprovacoes/em-massa', err, 'Não foi possível aprovar os Goal Cards marcados.'); }
  });

  // Comentário ancorado a uma seção (§7.3, RN-13): feito na T14 pelo grupo de aprovação; não muda o estado do card.
  router.post('/goal-card/comentario', express.json({ limit: '20kb' }), async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const card = await lerCard(req, res, ctx.hoje); if (!card) return;
      if (!ehAprovador(ctx.papeis)) return negar(res, ctx, 'Comentário restrito ao grupo de aprovação.', `tentou comentar ${card.card} sem ser do grupo de aprovação`);
      const secao = String(req.body.secao || ''), texto = String(req.body.texto || '').trim();
      if (!SECOES_CARD.includes(secao)) return res.status(400).json({ error: 'Seção inválida.', codigo: 'VALIDACAO', erros: ['secao'] });
      if (!texto || texto.length > MAX_COMENTARIO) return res.status(400).json({ error: 'Comentário vazio ou longo demais.', codigo: 'VALIDACAO', erros: ['texto'] });
      const comentario = await dados.comentar(card, secao, texto, ctx);
      res.json({ ok: true, comentario, ...(dados.exemplo ? { simulado: true } : {}) });
    } catch (err) { falha(res, '/goal-card/comentario', err, 'Não foi possível publicar o comentário.'); }
  });

  // T14 Aprovações: fila do grupo de aprovação (AC-08, CA-19). Demais perfis: 403 (a tela mostra a T12).
  router.get('/aprovacoes', async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      if (!ehAprovador(ctx.papeis)) return res.status(403).json({ error: 'Sem acesso a esta tela.', codigo: 'SEM_ACESSO' });
      const base = await dados.painel(ctx.hoje); if (!base) return semCiclo(res);
      const filtro = { pais: String(req.query.pais || ''), bu: String(req.query.bu || ''), idade: IDADES.includes(String(req.query.idade)) ? String(req.query.idade) : 'todas' };
      if (filtro.pais && !base.ciclo.bus.some((b) => b.pais === filtro.pais)) filtro.pais = '';
      if (filtro.bu && !base.ciclo.bus.some((b) => b.sigla === filtro.bu && (!filtro.pais || b.pais === filtro.pais))) filtro.bu = '';
      // Na fila, RN-12 pelo autor da versão em aprovação (a decisão confere todos os editores do card)
      const decide = (c) => podeDecidir({ ...c, editores: c.editores || [] }, ctx.papeis, ctx.quem);
      // decisor: quem decide de verdade (o administrador acompanha, mas não
      // aprova). A tela usa isso para mostrar o botão de aprovar em massa
      // mesmo com a fila vazia — desligado, mas visível.
      res.json({ ciclo: base.ciclo, niveis: niveisDe(base), decisor: ehDecisor(ctx.papeis), parametros: { diasParado: base.parametros.diasParado, minComentario: LIMITE_COMENTARIO, maxComentario: MAX_COMENTARIO },
        filtro, ...filaAprovacao(base.cards, filtro, ctx.hoje, decide, (c) => direcionadoA(c, ctx.papeis)), atualizadoEm: ctx.hoje.toISOString(), ...marca() });
    } catch (err) { falha(res, '/aprovacoes', err, 'Não foi possível carregar a fila de aprovação.'); }
  });

  // T11 Configuração do ciclo: leitura e gravação só do administrador (§7.1); demais perfis, 403 (T12).
  async function exigirAdmin(req, res, registrar) {
    const ctx = await contexto(req, res); if (!ctx) return null;
    if (!ehAdmin(ctx.papeis)) {
      if (registrar) negar(res, ctx, 'Sem acesso a esta tela.', 'tentou alterar a Administração sem ser administrador');
      else res.status(403).json({ error: 'Sem acesso a esta tela.', codigo: 'SEM_ACESSO' });
      return null;
    }
    return ctx;
  }
  router.get('/configuracao', async (req, res) => {
    try {
      const ctx = await exigirAdmin(req, res); if (!ctx) return;
      const base = await dados.configuracao(ctx.hoje); if (!base) return semCiclo(res);
      res.json({ ...publico(base), somas: somaPesosPorNivel(base.metasNivel, base.niveis, base.unidades, base.bus, base.org), atualizadoEm: ctx.hoje.toISOString(), ...marca() });
    } catch (err) { falha(res, '/configuracao', err, 'Não foi possível carregar a configuração.'); }
  });
  // Autopreenchimento de pessoas (Novo usuário, diretor da BU): MDM, só o administrador
  // Cadastro de unidades: área e responsável da hierarquia do MDM (NM_HIERARQUIA_N<nivel>), só o administrador
  router.get('/hierarquia', async (req, res) => {
    try {
      const ctx = await exigirAdmin(req, res); if (!ctx) return;
      res.json({ itens: dados.hierarquiaMdm ? await dados.hierarquiaMdm(Number(req.query.nivel), String(req.query.q || '').slice(0, 80)) : [] });
    } catch (err) { falha(res, '/hierarquia', err, 'Não foi possível buscar a hierarquia.'); }
  });
  router.get('/pessoas', async (req, res) => {
    try {
      const ctx = await exigirAdmin(req, res); if (!ctx) return;
      res.json({ pessoas: dados.buscarPessoas ? await dados.buscarPessoas(String(req.query.q || '').slice(0, 80)) : [] });
    } catch (err) { falha(res, '/pessoas', err, 'Não foi possível buscar as pessoas.'); }
  });
  router.post('/configuracao/salvar', express.json({ limit: '200kb' }), async (req, res) => {
    try {
      const ctx = await exigirAdmin(req, res, true); if (!ctx) return;
      const base = await dados.configuracao(ctx.hoje); if (!base) return semCiclo(res);
      const { aba, dados: d } = req.body || {};
      const erros = validarConfiguracao(aba, d, base, ctx.hoje).filter((e) => !e.aviso); // RN-16: abaixo do total é aviso (salva parcial); acima do total bloqueia
      if (erros.length) return res.status(400).json({ error: 'Configuração com pendências.', codigo: erros.some((e) => e.codigo === 'RN16') ? 'RN16' : 'VALIDACAO', erros });
      const r = await dados.salvarConfiguracao(aba, d, ctx, base);
      if (r && r.erros) return res.status(400).json({ error: 'Configuração com pendências.', codigo: 'VALIDACAO', erros: r.erros });
      res.json({ ok: true, aba, ...(r && r.simulado ? { simulado: true } : {}), evento: { tipo: 'configuracao', quem: ctx.email, quando: ctx.hoje.toISOString() } });
    } catch (err) { falha(res, '/configuracao/salvar', err, 'Não foi possível salvar a configuração.'); }
  });
  // Ordem das metas (D-79): só o administrador reordena; vale para todos (Goals Matrix e AIP Goals). A meta 0 não entra
  router.post('/metas/ordem', express.json({ limit: '10kb' }), async (req, res) => {
    try {
      const ctx = await exigirAdmin(req, res, true); if (!ctx) return;
      const pedido = validarOrdem(req.body);
      if (!pedido) return res.status(400).json({ error: 'Ordem inválida.', codigo: 'PARAMETRO' });
      const base = await dados.painel(ctx.hoje); if (!base) return semCiclo(res);
      if (base.ciclo.aberto === false) return res.status(409).json({ error: 'Ciclo fechado: a ordem não pode mudar.', codigo: 'CICLO_FECHADO' });
      const r = await dados.ordenarMetas(pedido.nivel, pedido.numeros, ctx);
      if (r && r.erro) return res.status(400).json({ error: 'A lista não corresponde às metas do nível.', codigo: 'PARAMETRO' });
      res.json({ ok: true, ...(r && r.simulado ? { simulado: true } : {}) });
    } catch (err) { falha(res, '/metas/ordem', err, 'Não foi possível gravar a ordem das metas.'); }
  });
  // Ciclo: fechar, reabrir ou abrir o próximo (só um aberto por vez)
  router.post('/configuracao/ciclo', express.json({ limit: '10kb' }), async (req, res) => {
    try {
      const ctx = await exigirAdmin(req, res, true); if (!ctx) return;
      const acao = String((req.body || {}).acao || ''), ano = Number((req.body || {}).ano);
      if (!ACOES_CICLO.includes(acao) || ((acao !== 'novo' || (req.body || {}).ano != null) && !(Number.isInteger(ano) && ano >= 2020 && ano <= 2100))) return res.status(400).json({ error: 'Ação inválida.', codigo: 'VALIDACAO' });
      const etapas = (req.body || {}).etapas;
      if (acao === 'novo' && (req.body || {}).ano != null) {
        const erros = validarNovoCiclo(ano, etapas, ctx.hoje);
        if (erros.length) return res.status(400).json({ error: 'Novo ciclo com pendências.', codigo: 'VALIDACAO', erros });
      }
      const r = await dados.acaoCiclo(acao, ano, ctx, etapas);
      res.json({ ok: true, ...r });
    } catch (err) { falha(res, '/configuracao/ciclo', err, 'Não foi possível alterar o ciclo.'); }
  });
  router.post('/configuracao/clonar', express.json({ limit: '10kb' }), async (req, res) => {
    try {
      const ctx = await exigirAdmin(req, res, true); if (!ctx) return;
      const r = await dados.acaoCiclo('novo', null, ctx);
      res.json({ ok: true, ...r });
    } catch (err) { falha(res, '/configuracao/clonar', err, 'Não foi possível criar o novo ciclo.'); }
  });

  // T07 Action Log: paginado (40 por página) ou completo para exportar (tudo=1)
  router.get('/action-log', async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      // Histórico de um card (popup): aberto a todos. Action Log geral: aprovador e administrador.
      if (!req.query.card && !ehAprovador(ctx.papeis)) return res.status(403).json({ error: 'Sem acesso a esta tela.', codigo: 'SEM_ACESSO' });
      const base = await dados.actionLog(ctx.hoje); if (!base) return semCiclo(res);
      const r = filtrarEventos(base.eventos, req.query, ctx.hoje, base.metas, base.bus);
      if (r.erros) return res.status(400).json({ error: 'Filtro inválido.', codigo: 'FILTRO', erros: r.erros });
      const tamanho = 40, total = r.lista.length;
      const pagina = Math.max(1, Math.min(Math.ceil(total / tamanho) || 1, parseInt(req.query.pagina, 10) || 1));
      const eventos = req.query.tudo === '1' ? r.lista : r.lista.slice((pagina - 1) * tamanho, pagina * tamanho);
      // Fluxo de aprovação (D-74): funil e trilha por ficha, só no Action Log geral e se a fonte oferece os dados
      let fluxo = null;
      if (!req.query.card && typeof dados.fluxoAprovacao === 'function') {
        const [pn, raw] = [await dados.painel(ctx.hoje), await dados.fluxoAprovacao(ctx.hoje)];
        if (pn && raw) fluxo = montarFluxo(pn.cards, raw, r.filtro, ctx.hoje, Number(pn.parametros.diasParado) || 5);
      }
      res.json({ ciclo: base.ciclo, filtro: r.filtro, fluxo, eventos, total, pagina, paginas: Math.ceil(total / tamanho) || 1, porTipo: r.porTipo, totalSemTipo: r.totalSemTipo,
        opcoes: { bus: base.bus, metas: base.metas, secoes: SECOES_LOG, tipos: TIPOS_EVENTO }, atualizadoEm: ctx.hoje.toISOString(), ...marca() });
    } catch (err) { falha(res, '/action-log', err, 'Não foi possível carregar o Action Log.'); }
  });

  // T06 Versões (§7.2): leitura aberta; ninguém altera. Rascunho não tem versão (lista vazia).
  router.get('/versoes', async (req, res) => {
    try {
      const ctx = await contexto(req, res); if (!ctx) return;
      const codigo = String(req.query.card || '');
      if (!/^GC-[A-Z]{2,3}-\d{2}$/.test(codigo)) return res.status(400).json({ error: 'Goal Card inválido.', codigo: 'CARD' });
      const v = await dados.versoes(codigo, ctx.hoje);
      if (!v) return res.status(404).json({ error: 'Goal Card não encontrado.', codigo: 'NAO_ENCONTRADO' });
      res.json({ ...publico(v), atualizadoEm: ctx.hoje.toISOString(), ...marca() });
    } catch (err) { falha(res, '/versoes', err, 'Não foi possível carregar as versões.'); }
  });

  return router;
}

module.exports = { validarOrdem, ordemMeta, progressoEtapas, atividadePadrao, montarFluxo, ehDecisor, corrigivelNoNivel1, direcionadoA, validarConfiguracao, LIMITES_CAMPO, camposLongos, validarNovoCiclo, filaAprovacao, IDADES, MAX_COMENTARIO, criarAipGoalsRouter, camposObrigatorios, validarDecisao, modoDoCard, podeDecidir, linhaDoCard, ehAprovador, contribuidorDe, ehAdmin, podeEditar, OBRIGATORIOS, LIMITE_COMENTARIO, agregarPainel, agregarMetas, agregarDesdobramento, diasUteisEntre, ESTADOS, validarConfiguracao, somaPesosPorNivel, unidadesAtivas, ABAS_CONFIG, GRUPOS, dataValida, filtrarEventos, TIPOS_EVENTO, SECOES_LOG, PERIODOS };
