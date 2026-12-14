// Export PDF (livro 16:9): o documento sai só dos dados lidos, escapa texto e respeita a ordem das metas.
const test = require('node:test');
const assert = require('node:assert');
const { html } = require('../assets/livro-pdf.js');

const ciclo = { ano: 2027, etapaAtual: 'calibracao', etapas: [
  { id: 'desdobramento', nome: 'Cascata', nomeEn: 'AIP Guidelines Cascade', fim: '2026-12-04' },
  { id: 'proposta', nome: 'Proposta', nomeEn: 'Goals Proposal', fim: '2026-12-11' },
  { id: 'calibracao', nome: '1ª aprovação', nomeEn: '1st Approval | P&CI and COO', fim: '2026-12-15' },
  { id: 'oficial', nome: 'Final', nomeEn: 'Final Approval | ExCO and HR', fim: '2027-02-19' }] };
const metas = [
  { card: 'GC-COR-00', consolidado: true, estado: 'aprovado', meta: { numero: 0, titulo: 'COO’s Scorecard Result', peso: 40, tipo: 'formula' } },
  { card: 'GC-COR-07', estado: 'rascunho', semAlteracao: true, meta: { numero: 7, titulo: 'BU <b>Culture</b>', peso: 5, tipo: 'formula' } },
  { card: 'GC-COR-18', estado: 'em_aprovacao', nivelAprov: { no: 2, nome: 'HR and ExCo' }, versao: 2, contribuidor: 'Fulano', desde: '2026-12-11', meta: { numero: 18, titulo: 'Licensing', peso: 20, tipo: 'formula' } }];
const secoes = { objective: 'Advance <licensing>', formula: 'Deliver:\n1. A\n2. B', unit: 'Milestones', ruler: { min: 2, meta: 4, exc: 5 }, area: { area: 'DIR', responsavel: 'JOSE' }, evidence: '', exceptions: { padrao: 'Padrão', bu: '' } };
const card = (n, t) => ({ bu: { sigla: 'Corp. Affairs Brazil' }, meta: { numero: n, titulo: t, peso: 5, tipo: 'formula', polaridade: 'maior' }, secoes });
const doc = html({ ciclo, logo: '<svg class="logo"></svg>', bus: [{ bu: { sigla: 'Corp. Affairs Brazil' }, metas, cards: { 'GC-COR-07': card(7, 'BU <b>Culture</b>'), 'GC-COR-18': card(18, 'Licensing') } }] });

test('capa, resumo e uma ficha por meta com Goal Card (a meta 0 não tem ficha)', () => {
  assert.equal((doc.match(/<section class="pg/g) || []).length, 4); // capa + resumo + 2 fichas
  assert.match(doc, /AIP Goals<\/h1><div class="ano">2027/);
  assert.match(doc, /Closed Dec 04/); assert.match(doc, /Until Dec 15 · current stage/); assert.match(doc, /Until Feb 19, 2027/);
  assert.doesNotMatch(doc, /Goal Card <span>00/);
});
test('ordem das metas preservada e situação com o nome do nível', () => {
  assert.ok(doc.indexOf('COO’s Scorecard Result') < doc.indexOf('Licensing'));
  assert.match(doc, /Pending approval · HR and ExCo/); assert.match(doc, /Draft/);
});
test('texto vindo do banco é escapado e campos vazios ficam "Not filled in"', () => {
  assert.doesNotMatch(doc, /<b>Culture<\/b>/); assert.match(doc, /BU &lt;b&gt;Culture&lt;\/b&gt;/);
  assert.match(doc, /Advance &lt;licensing&gt;/); assert.match(doc, /Not filled in/);
});
test('várias BUs: uma capa só, resumo e fichas de cada BU', () => {
  const dois = html({ ciclo, bus: [{ bu: { sigla: 'A' }, metas: metas.slice(2), cards: { 'GC-COR-18': card(18, 'x') } }, { bu: { sigla: 'B' }, metas: metas.slice(2), cards: { 'GC-COR-18': card(18, 'y') } }] });
  assert.equal((dois.match(/class="pg capa"/g) || []).length, 1); assert.equal((dois.match(/<section class="pg/g) || []).length, 5);
});

test('legenda dinâmica: com 2+ níveis cada nível tem cor e nome; com 1 nível fica como antes', () => {
  const b = [{ bu: { sigla: 'A' }, metas, cards: {} }];
  const um = html({ ciclo, niveis: [{ no: 1, nome: 'X' }], bus: b });
  assert.ok(um.includes('Pending approval') && !um.includes('st-n2"'));
  const dois = html({ ciclo, niveis: [{ no: 1, nome: 'P&CI and COO' }, { no: 2, nome: 'HR and ExCo' }], bus: b });
  assert.ok(dois.includes('Pending · P&amp;CI and COO') && dois.includes('Pending · HR and ExCo'));
  assert.ok(dois.includes('class="st st-n2"')); // meta em aprovação no nível 2
  assert.ok(!dois.includes('>Pending approval</span><span'));
});
