// Testes do módulo de dados do AIP Goals (node --test). Sem banco e sem rede.
// Rodar na pasta do AIP Goals: npm test
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const path = require('path');
const { criarFonteExemplo } = require('./fonte-exemplo');
const { agregarDesdobramento, validarNovoCiclo, criarAipGoalsRouter: criarRouter, diasUteisEntre, agregarMetas, camposObrigatorios, validarDecisao, modoDoCard } = require('../aip-goals-api');

// Router com a fonte de exemplo (papeisDe simula o perfil do usuário)
const criarAipGoalsRouter = ({ papeisDe, ...o } = {}) => criarRouter({ ...o, dados: criarFonteExemplo(papeisDe ? { papeisDe } : {}) });

// Segunda-feira, 16/11/2026
const HOJE = new Date(2026, 10, 16, 10, 0, 0);

async function servidor(router, montar) {
  const app = express();
  if (montar) montar(app); else app.use('/api', router);
  return new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
}
async function pedir(s, caminho, headers = {}) {
  const r = await fetch(`http://127.0.0.1:${s.address().port}${caminho}`, { headers });
  let corpo = null; try { corpo = await r.json(); } catch (e) { /* sem JSON */ }
  return { status: r.status, corpo, headers: r.headers };
}

test('diasUteisEntre ignora fins de semana e não conta o dia inicial', () => {
  assert.strictEqual(diasUteisEntre('2026-11-13', HOJE), 1); // sexta → segunda
  assert.strictEqual(diasUteisEntre('2026-11-09', HOJE), 5); // segunda anterior
  assert.strictEqual(diasUteisEntre('2026-11-16', HOJE), 0);
  assert.strictEqual(diasUteisEntre('2026-11-20', HOJE), 0); // futuro
});

test('GET /inicio exige a identidade do proxy (X-Forwarded-Email) e devolve ciclo e papéis', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    assert.strictEqual((await pedir(s, '/api/inicio')).status, 401);
    const com = await pedir(s, '/api/inicio', { 'X-Forwarded-Email': 'pessoa@vale.com' });
    assert.strictEqual(com.status, 200);
    assert.strictEqual(com.corpo.exemplo, true);
    assert.strictEqual(com.corpo.ciclo.etapas.length, 4);
    assert.ok(Array.isArray(com.corpo.usuario.papeis) && com.corpo.usuario.papeis.length > 0);
    assert.strictEqual((await pedir(s, '/api/pendencias', { 'X-Forwarded-Email': 'pessoa@vale.com' })).status, 404); // T01 retirada
  } finally { s.close(); }
});

test('router exige a fonte de dados e não traz dados de exemplo no app', () => {
  assert.throws(() => criarRouter({}), /dados/);
  const fs = require('fs');
  assert.ok(!fs.existsSync(path.join(__dirname, '..', 'dados-exemplo.js')), 'dados de exemplo ficam só em tests/');
});

test('portal.js: só index.html e assets/ são públicos; arquivos internos dão 404', async () => {
  const montar = require('../portal');
  const raiz = path.join(__dirname, '..');
  const s = await servidor(null, (app) => { montar(app); app.use('/VBM-Aip-Goals', express.static(raiz)); });
  try {
    for (const interno of ['portal.js', 'aip-goals-api.js', 'aip-goals-banco.js', 'tests/dados-exemplo.js', 'server.js', 'package.json', 'tests/aip-goals-api.test.js', 'assets/../portal.js']) {
      assert.strictEqual((await pedir(s, '/VBM-Aip-Goals/' + interno)).status, 404, interno);
    }
    const h = await pedir(s, '/VBM-Aip-Goals/api/health'); // sem banco configurado: unhealthy, sem o motivo
    assert.strictEqual(h.status, 503); assert.deepStrictEqual(h.corpo, { status: 'unhealthy' });
    const pag = await fetch(`http://127.0.0.1:${s.address().port}/VBM-Aip-Goals/index.html`);
    assert.strictEqual(pag.status, 200);
  } finally { s.close(); }
});

test('GET /painel: contagens batem com a lista de cards (CA-15) e o funil não cresce', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    const r = await pedir(s, '/api/painel', { 'X-Forwarded-Email': 'pessoa@vale.com' });
    assert.strictEqual(r.status, 200);
    const { cards, totais, porBu, funil, niveis } = r.corpo;
    assert.strictEqual(totais.total, cards.length);
    for (const e of ['rascunho', 'em_aprovacao', 'em_revisao', 'aprovado']) {
      assert.strictEqual(totais[e], cards.filter((c) => c.estado === e).length, e);
      assert.strictEqual(porBu.reduce((a, b) => a + b[e], 0), totais[e], 'matriz ' + e);
    }
    for (const linha of porBu) assert.strictEqual(linha.total, cards.filter((c) => c.bu.sigla === linha.bu.sigla).length, linha.bu.sigla);
    for (let i = 1; i < funil.length; i++) assert.ok(funil[i].n <= funil[i - 1].n, 'funil ' + funil[i].id);
    assert.strictEqual(niveis.reduce((a, n) => a + n.cards, 0), totais.em_aprovacao);
  } finally { s.close(); }
});

test('GET /painel: filtro País › BU validado e aplicado', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    const br = await pedir(s, '/api/painel?pais=' + encodeURIComponent('Brasil'), h);
    assert.ok(br.corpo.cards.length > 0 && br.corpo.cards.every((c) => c.bu.pais === 'Brasil'));
    const sal = await pedir(s, '/api/painel?pais=Brasil&bu=Salobo', h);
    assert.ok(sal.corpo.cards.every((c) => c.bu.sigla === 'Salobo'));
    assert.strictEqual((await pedir(s, '/api/painel?pais=Chile', h)).status, 400);
    assert.strictEqual((await pedir(s, '/api/painel?pais=Brasil&bu=VNL', h)).status, 400);
    assert.strictEqual((await pedir(s, '/api/painel')).status, 401);
  } finally { s.close(); }
});

test('GET /metas: soma dos pesos, peso por situação e alerta da RN-16', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    const sal = await pedir(s, '/api/metas?bu=Salobo', h);
    assert.strictEqual(sal.status, 200);
    const { metas, totais } = sal.corpo;
    assert.ok(metas.length > 0 && metas.every((m) => m.bu.sigla === 'Salobo'));
    assert.strictEqual(totais.pesoTotal, metas.reduce((t, m) => t + m.meta.peso, 0));
    assert.strictEqual(Object.values(totais.peso).reduce((a, b) => a + b, 0), totais.pesoTotal);
    assert.strictEqual(totais.pesoSubmetido, totais.pesoTotal - totais.peso.rascunho);
    assert.strictEqual(sal.corpo.alertaPesos, totais.pesoTotal !== totais.pesoEsperado);
    assert.strictEqual(sal.corpo.alertaPesos, false); // desdobramento de referência: 40 + 60 = 100
    // Soma diferente do total acende o alerta da RN-16
    const curta = agregarMetas([{ meta: { numero: 1, peso: 40 }, estado: 'rascunho' }, { meta: { numero: 2, peso: 55 }, estado: 'aprovado' }], 100, 3, HOJE);
    assert.strictEqual(curta.totais.pesoTotal, 95);
    assert.strictEqual(curta.alertaPesos, true);
  } finally { s.close(); }
});

test('GET /metas e /desdobramento: devolvem os níveis de aprovação (Legenda dinâmica, D-81)', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    for (const rota of ['/api/metas?bu=Salobo', '/api/desdobramento']) {
      const r = await pedir(s, rota, h);
      assert.strictEqual(r.status, 200);
      assert.ok(Array.isArray(r.corpo.niveis));
      assert.ok(r.corpo.niveis.every((n) => typeof n.no === 'number' && typeof n.nome === 'string'));
      assert.deepStrictEqual(r.corpo.niveis.map((n) => n.no), r.corpo.niveis.map((n) => n.no).sort((x, y) => x - y));
    }
  } finally { s.close(); }
});

test('GET /metas: leitura aberta a todas as BUs; abre na BU do contribuidor; BU inexistente responde 404', async () => {
  const pontoFocal = () => [{ papel: 'ponto_focal', bu: 'Salobo' }];
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: pontoFocal }));
  try {
    const h = { 'X-Forwarded-Email': 'focal@vale.com' };
    const padrao = await pedir(s, '/api/metas', h);
    assert.strictEqual(padrao.corpo.bu.sigla, 'Salobo');
    assert.strictEqual(padrao.corpo.bus.length, 7);
    assert.strictEqual((await pedir(s, '/api/metas?bu=VNL', h)).status, 200);
    assert.strictEqual((await pedir(s, '/api/metas?bu=Inexistente', h)).status, 404);
    assert.strictEqual((await pedir(s, '/api/painel', h)).status, 403); // painel é só do P&CI/COO
  } finally { s.close(); }
});

test('GET /desdobramento: matriz CEO → COO → BUs, totais por BU e situação de cada célula (CA-15)', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    const r = await pedir(s, '/api/desdobramento', h);
    assert.strictEqual(r.status, 200);
    const { scorecardCoo, bus, linhas, totais, parametros } = r.corpo;
    assert.strictEqual(scorecardCoo.reduce((t, m) => t + m.peso, 0), 100);
    assert.strictEqual(bus.length, 7);
    assert.ok(linhas[0].resultado && Object.values(linhas[0].celulas).every((c) => c.peso === parametros.pesoResultadoCoo));
    totais.forEach((t) => { assert.strictEqual(t.total, parametros.pesoTotal); assert.strictEqual(t.alerta, false); });
    // Cada célula aponta para o Goal Card da mesma BU e meta, com a situação do painel
    const painel = (await pedir(s, '/api/painel', h)).corpo.cards;
    linhas.forEach((l) => bus.forEach((b) => {
      const c = l.celulas[b.sigla]; if (!c) return;
      const card = painel.find((x) => x.card === c.card);
      assert.ok(card && card.bu.sigla === b.sigla && card.meta.numero === l.numero && card.estado === c.estado);
    }));
    // Metas do COO desdobradas para as BUs apontam para a meta de origem
    assert.deepStrictEqual(linhas.filter((l) => l.origem === '2027_05').map((l) => l.numero), [8, 9]);
    assert.strictEqual((await pedir(s, '/api/desdobramento')).status, 401);
  } finally { s.close(); }
});

test('GET /desdobramento: leitura aberta, todas as BUs para qualquer usuário (AC-05)', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'ponto_focal', bu: 'Salobo' }] }));
  try {
    const r = await pedir(s, '/api/desdobramento', { 'X-Forwarded-Email': 'focal@vale.com' });
    assert.strictEqual(r.corpo.bus.length, 7);
  } finally { s.close(); }
  const s2 = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [] }));
  try { assert.strictEqual((await pedir(s2, '/api/desdobramento', { 'X-Forwarded-Email': 'x@vale.com' })).status, 200); } finally { s2.close(); }
});

// ── T04 Goal Card ──
async function enviar(s, caminho, corpo, h) {
  const r = await fetch(`http://127.0.0.1:${s.address().port}${caminho}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(corpo) });
  return { status: r.status, corpo: await r.json() };
}

test('camposObrigatorios e validarDecisao: envio bloqueado sem os obrigatórios, RN-08 e RN-09', () => {
  const ok = { objective: 'Meta', formula: 'a ÷ b', unit: '%', ruler: { min: 1, meta: 2, exc: 3 }, area: { area: 'A', responsavel: 'B' }, evidence: 'Relatório' };
  assert.ok(camposObrigatorios(ok).every((x) => x.ok));
  assert.strictEqual(camposObrigatorios(ok).length, 6); // exceções da BU não são obrigatórias
  const falta = camposObrigatorios({ ...ok, ruler: { min: 1, meta: '', exc: 3 }, area: { area: 'A', responsavel: ' ' } });
  assert.deepStrictEqual(falta.filter((x) => !x.ok).map((x) => x.id), ['ruler', 'area']);
  assert.deepStrictEqual(validarDecisao({ decisao: 'aprovar' }), []);
  assert.deepStrictEqual(validarDecisao({ decisao: 'devolver', comentario: 'curto', revisao: { ruler: 'ok' } }), ['comentario', 'secaoAjustar']);
  assert.deepStrictEqual(validarDecisao({ decisao: 'negar', comentario: 'Meta fora do desdobramento' }), ['decisao']); // Negar não existe no modelo
});

test('GET /goal-card: ficha do contribuidor (edição) ou leitura, campos obrigatórios', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    const analise = await pedir(s, '/api/goal-card?card=GC-VNL-04', h); // VNL: o usuário de demonstração não é ponto focal de lá (D-71): só lê
    assert.strictEqual(analise.status, 200);
    assert.deepStrictEqual([analise.corpo.modo, !!analise.corpo.correcao], ['leitura', false]);
    assert.strictEqual(analise.corpo.obrigatorios.length, 6);
    const edicao = await pedir(s, '/api/goal-card?card=GC-SAL-09', h); // rascunho de BU do contribuidor
    assert.strictEqual(edicao.corpo.modo, 'edicao');
    assert.strictEqual((await pedir(s, '/api/goal-card?card=GC-XX', h)).status, 400);
    assert.strictEqual((await pedir(s, '/api/goal-card?card=GC-ZZZ-99', h)).status, 404);
  } finally { s.close(); }
  const leitor = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [] }));
  try {
    const h = { 'X-Forwarded-Email': 'leitor@vale.com' };
    const r = await pedir(leitor, '/api/goal-card?card=GC-VNL-04', h);
    assert.strictEqual(r.corpo.modo, 'leitura'); // sem papel: lê todas as BUs, sem editar nem decidir
    assert.strictEqual((await enviar(leitor, '/api/goal-card/decisao', { card: 'GC-VNL-04', decisao: 'aprovar' }, h)).status, 403);
    assert.strictEqual((await enviar(leitor, '/api/goal-card/submeter', { card: 'GC-SAL-09', secoes: {} }, h)).status, 403);
  } finally { leitor.close(); }
});

test('POST /goal-card: submissão bloqueada sem campos obrigatórios e decisão validada (simulação)', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    const card = (await pedir(s, '/api/goal-card?card=GC-SAL-09', h)).corpo;
    const vazio = await enviar(s, '/api/goal-card/submeter', { card: 'GC-SAL-09', secoes: { ...card.secoes, evidence: '' } }, h);
    assert.strictEqual(vazio.status, 400);
    assert.ok(vazio.corpo.pendentes.includes('evidence'));
    const sub = await enviar(s, '/api/goal-card/submeter', { card: 'GC-SAL-09', secoes: { ...card.secoes, area: { area: 'Projects', responsavel: 'X' }, evidence: 'Relatório' } }, h);
    assert.strictEqual(sub.status, 200); assert.strictEqual(sub.corpo.simulado, true);
    assert.strictEqual((await enviar(s, '/api/goal-card/submeter', { card: 'GC-VNL-04', secoes: {} }, h)).status, 403); // só o ponto focal da unidade submete (D-71)
    // O administrador não aprova nem devolve (D-73); quem decide é o aprovador
    assert.strictEqual((await enviar(s, '/api/goal-card/decisao', { card: 'GC-VNL-04', decisao: 'aprovar' }, h)).status, 403);
  } finally { s.close(); }
  const sa = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'aprovador', nivel: null, unidade: null }] }));
  try {
    const h = { 'X-Forwarded-Email': 'aprovador@vale.com' };
    const dev = await enviar(sa, '/api/goal-card/decisao', { card: 'GC-VNL-04', decisao: 'devolver', comentario: 'ok', revisao: {} }, h);
    assert.strictEqual(dev.status, 400); assert.deepStrictEqual(dev.corpo.erros, ['comentario', 'secaoAjustar']);
    const apr = await enviar(sa, '/api/goal-card/decisao', { card: 'GC-VNL-04', decisao: 'aprovar' }, h);
    assert.strictEqual(apr.corpo.estado, 'aprovado');
  } finally { sa.close(); }
});

test('Edição: só o ponto focal da própria BU; administrador e aprovadores não editam fichas (D-71)', async () => {
  const rascunho = (bu) => ({ bu: { sigla: bu }, estado: 'rascunho' });
  const contrib = [{ papel: 'contribuidor', bu: 'Salobo' }], admin = [{ papel: 'admin', bu: null }];
  assert.strictEqual(modoDoCard(rascunho('Salobo'), contrib), 'edicao');
  assert.strictEqual(modoDoCard(rascunho('VNL'), contrib), 'leitura');
  for (const bu of ['Onça Puma', 'Salobo', 'Sossego', 'Ontario', 'VNL', 'Clydach', 'Matsusaka']) assert.strictEqual(modoDoCard(rascunho(bu), admin.concat([{ papel: 'aprovador', nivel: 1 }])), 'leitura');
  assert.strictEqual(modoDoCard({ bu: { sigla: 'VNL' }, estado: 'aprovado' }, admin), 'leitura'); // travado: só reabertura (RN-17)
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => contrib }));
  try { assert.strictEqual((await enviar(s, '/api/goal-card/submeter', { card: 'GC-VNL-04', secoes: {} }, { 'X-Forwarded-Email': 'c@vale.com' })).status, 403); } finally { s.close(); }
});

test('T11 Configuração: só o administrador; RN-16 por nível (CEO → BU); ano, janelas e BUs validados', async () => {
  const { validarConfiguracao, somaPesosPorNivel } = require('../aip-goals-api');
  const { configuracaoExemplo } = require('./dados-exemplo');
  const base = configuracaoExemplo(HOJE);
  const somas = somaPesosPorNivel(base.metasNivel, base.niveis, base.unidades, base.bus);
  assert.ok(somas.length > 7 && somas.every((x) => x.soma === x.total)); // exemplo fecha 100 em todos os níveis
  assert.deepStrictEqual([...new Set(somas.map((x) => x.nivel))], ['ceo', 'coo', 'bu']); // GG e GA fora no primeiro momento
  const metasNivel = JSON.parse(JSON.stringify(base.metasNivel)); metasNivel.bu[0].pesos.Salobo = 10;
  const e = validarConfiguracao('metas', { metasNivel }, base);
  assert.deepStrictEqual(e.filter((x) => x.codigo === 'RN16').map((x) => [x.nivel, x.unidade, x.soma]), [['bu', 'Salobo', 105]]);
  // Herdado da BU sobe para 50: todas as BUs passam do total
  const niveis = base.niveis.map((n) => (n.id === 'bu' ? { ...n, herdado: 50 } : n));
  assert.strictEqual(validarConfiguracao('metas', { metasNivel: base.metasNivel, niveis }, base).filter((x) => x.nivel === 'bu').length, 7);
  assert.ok(validarConfiguracao('parametros', { parametros: base.parametros, niveis: base.niveis.map((n) => (n.id === 'bu' ? { ...n, ativo: false } : n)) }, base).some((x) => x.codigo === 'FIXO'));
  const etapas = base.ciclo.etapas.map((x) => ({ ...x })); etapas[2].fim = etapas[1].fim;
  assert.ok(validarConfiguracao('ciclo', { ano: 2027, nome: 'AIP', etapas }, base).some((x) => x.codigo === 'ORDEM'));
  assert.ok(validarConfiguracao('ciclo', { ano: 1999, nome: 'AIP', etapas: base.ciclo.etapas }, base).some((x) => x.codigo === 'ANO'));
  assert.ok(validarConfiguracao('grupos', { membros: [{ matricula: 'C1234', grupo: 'contribuidor', bu: 'X' }] }, base).some((x) => x.codigo === 'BU'));
  // BUs: nova BU entra; BU com Goal Card submetido não pode ser excluída; nome duplicado é recusado
  const bus = base.bus.map((b) => ({ ...b, origem: b.sigla }));
  assert.deepStrictEqual(validarConfiguracao('bus', { bus: bus.concat([{ sigla: "Voisey's Bay", pais: 'Canadá', ativa: true, origem: null }]) }, base), []);
  assert.ok(validarConfiguracao('bus', { bus: bus.slice(1) }, base).some((x) => x.codigo === 'BU_COM_CARDS' && x.bu === bus[0].sigla));
  assert.ok(validarConfiguracao('bus', { bus: bus.concat([{ sigla: 'salobo', pais: 'Brasil', ativa: true }]) }, base).some((x) => x.codigo === 'DUPLICADA'));
  const admin = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'admin', bu: null }] }));
  const contrib = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'contribuidor', bu: 'Salobo' }] }));
  try {
    const h = { 'X-Forwarded-Email': 'a@vale.com' };
    assert.strictEqual((await pedir(admin, '/api/configuracao', h)).status, 200);
    assert.strictEqual((await pedir(contrib, '/api/configuracao', h)).status, 403);
    const r = await enviar(admin, '/api/configuracao/salvar', { aba: 'metas', dados: { metasNivel } }, h);
    assert.strictEqual(r.status, 400); assert.strictEqual(r.corpo.codigo, 'RN16'); // soma acima do total (Salobo 105) bloqueia
    const parcial = JSON.parse(JSON.stringify(metasNivel)); parcial.bu.forEach((m) => { Object.keys(m.pesos).forEach((k) => { m.pesos[k] = 1; }); });
    assert.strictEqual((await enviar(admin, '/api/configuracao/salvar', { aba: 'metas', dados: { metasNivel: parcial } }, h)).status, 200); // abaixo do total é só aviso: grava parcial
    assert.strictEqual((await enviar(admin, '/api/configuracao/salvar', { aba: 'metas', dados: { metasNivel: base.metasNivel } }, h)).corpo.simulado, true);
    assert.strictEqual((await enviar(contrib, '/api/configuracao/salvar', { aba: 'metas', dados: { metasNivel: base.metasNivel } }, h)).status, 403);
  } finally { admin.close(); contrib.close(); }
});

test('T07 Action Log: geral só do administrador; histórico de um card aberto a todos; filtros validados; paginação de 40', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'admin', bu: null }] }));
  const sem = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [] }));
  try {
    const h = { 'X-Forwarded-Email': 'c@vale.com' };
    const todos = await pedir(s, '/api/action-log', h);
    assert.strictEqual(todos.status, 200);
    assert.strictEqual(todos.corpo.eventos.length, Math.min(40, todos.corpo.total));
    const dec = await pedir(s, '/api/action-log?tipo=decisao&bu=Salobo', h);
    assert.ok(dec.corpo.eventos.every((e) => e.tipo === 'decisao' && e.bu === 'Salobo'));
    assert.strictEqual(dec.corpo.porTipo.decisao, dec.corpo.total);
    assert.ok(dec.corpo.totalSemTipo >= dec.corpo.total);
    const tudo = await pedir(s, '/api/action-log?tudo=1', h);
    assert.strictEqual(tudo.corpo.eventos.length, todos.corpo.total);
    assert.ok(tudo.corpo.eventos.every((e, i, l) => i === 0 || l[i - 1].quando >= e.quando)); // mais recente primeiro
    assert.strictEqual((await pedir(s, '/api/action-log?tipo=xx', h)).status, 400);
    assert.strictEqual((await pedir(s, '/api/action-log?bu=Marte', h)).status, 400);
    assert.strictEqual((await pedir(sem, '/api/action-log', h)).status, 403);
    assert.strictEqual((await pedir(sem, '/api/action-log?card=GC-SAL-04', h)).status, 200);
  } finally { s.close(); sem.close(); }
});

test('T06 Versões: rascunho sem versão; versões mais recentes primeiro; oficial = última aprovada; leitura para todos', async () => {
  const { painelExemplo } = require('./dados-exemplo');
  const cards = painelExemplo(HOJE).cards;
  const aprovadoV2 = cards.find((c) => c.estado === 'aprovado' && c.versao > 1) || cards.find((c) => c.versao > 1);
  const rascunho = cards.find((c) => c.estado === 'rascunho');
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [] }));
  try {
    const h = { 'X-Forwarded-Email': 'c@vale.com' };
    const r = await pedir(s, '/api/versoes?card=' + aprovadoV2.card, h);
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(r.corpo.versoes.map((v) => v.versao), [aprovadoV2.versao, 1]);
    assert.strictEqual(r.corpo.versoes[1].decisao.tipo, 'devolver');
    if (aprovadoV2.estado === 'aprovado') assert.strictEqual(r.corpo.oficial, aprovadoV2.versao);
    assert.strictEqual(r.corpo.versoes.filter((v) => v.oficial).length, aprovadoV2.estado === 'aprovado' ? 1 : 0);
    assert.deepStrictEqual((await pedir(s, '/api/versoes?card=' + rascunho.card, h)).corpo.versoes, []);
    assert.strictEqual((await pedir(s, '/api/versoes?card=GC-ZZZ-99', h)).status, 404);
    assert.strictEqual((await pedir(s, '/api/versoes?card=x', h)).status, 400);
  } finally { s.close(); }
});

test('POST /aprovacoes/em-massa (T14): aprova os marcados e pula o que não passa nas travas', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'aprovador', nivel: null, unidade: null }, { papel: 'contribuidor', bu: 'Salobo' }] }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    const fila = (await pedir(s, '/api/aprovacoes', h)).corpo.itens;
    const podem = fila.filter((it) => it.podeDecidir).map((it) => it.card);
    const naoPode = fila.filter((it) => !it.podeDecidir).map((it) => it.card); // Salobo: RN-12
    assert.ok(podem.length && naoPode.length, 'a fila de exemplo precisa ter dos dois tipos');

    // Sem identidade, 401; sem lista, 400
    assert.strictEqual((await enviar(s, '/api/aprovacoes/em-massa', { cards: podem })).status, 401);
    assert.strictEqual((await enviar(s, '/api/aprovacoes/em-massa', { cards: [] }, h)).status, 400);
    // Código fora do formato não vira consulta: cai no mesmo 400 de lista vazia
    assert.strictEqual((await enviar(s, '/api/aprovacoes/em-massa', { cards: ["GC-X'; DROP TABLE--"] }, h)).status, 400);

    // O que a pessoa pode decidir é aprovado; o resto é pulado COM o motivo,
    // em vez de derrubar o lote inteiro
    const r = await enviar(s, '/api/aprovacoes/em-massa', { cards: podem.concat(naoPode, ['GC-ZZZ-99']), comentario: 'Alinhado em comitê' }, h);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.corpo.aprovados, podem.length);
    assert.deepStrictEqual(r.corpo.cards.map((c) => c.card).sort(), podem.slice().sort());
    const motivos = {};
    r.corpo.pulados.forEach((p) => { motivos[p.card] = p.motivo; });
    naoPode.forEach((c) => assert.strictEqual(motivos[c], 'RN12'));
    assert.strictEqual(motivos['GC-ZZZ-99'], 'NAO_ENCONTRADO');

    // Teto por chamada
    // 201 códigos DISTINTOS (a rota tira os repetidos antes de contar)
    const muitos = [];
    ['VNL', 'SAL', 'ONC'].forEach((p) => { for (let i = 0; i < 100 && muitos.length < 201; i++) muitos.push(`GC-${p}-${String(i).padStart(2, '0')}`); });
    assert.strictEqual((await enviar(s, '/api/aprovacoes/em-massa', { cards: muitos }, h)).corpo.codigo, 'LOTE');
  } finally { s.close(); }

  // Quem não aprova não usa a rota (AC-08)
  const outros = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'contribuidor', bu: 'Salobo' }] }));
  try {
    assert.strictEqual((await enviar(outros, '/api/aprovacoes/em-massa', { cards: ['GC-VNL-04'] }, { 'X-Forwarded-Email': 'contrib@vale.com' })).status, 403);
  } finally { outros.close(); }
});

test('GET /aprovacoes (T14): só o grupo de aprovação; fila Em aprovação com filtros e RN-12', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'aprovador', nivel: null, unidade: null }, { papel: 'contribuidor', bu: 'Salobo' }] }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    assert.strictEqual((await pedir(s, '/api/aprovacoes')).status, 401);
    const r = await pedir(s, '/api/aprovacoes', h);
    assert.strictEqual(r.status, 200);
    assert.ok(r.corpo.itens.length > 0 && r.corpo.itens.length === r.corpo.total);
    // mais antigos primeiro
    r.corpo.itens.forEach((it, i, l) => { if (i) assert.ok(l[i - 1].idade >= it.idade); });
    // aprovador que também é ponto focal em Salobo: em Salobo, onde edita, não decide (RN-12); nas demais, sim
    assert.ok(r.corpo.itens.filter((it) => it.bu.sigla === 'Salobo').every((it) => it.podeDecidir === false));
    assert.ok(r.corpo.itens.filter((it) => it.bu.sigla !== 'Salobo').every((it) => it.podeDecidir === true));
    const bu = await pedir(s, '/api/aprovacoes?bu=VNL', h);
    assert.ok(bu.corpo.itens.length && bu.corpo.itens.every((it) => it.bu.sigla === 'VNL'));
    const velhos = await pedir(s, '/api/aprovacoes?idade=5', h);
    assert.ok(velhos.corpo.itens.every((it) => it.idade >= 5));
    assert.strictEqual((await pedir(s, '/api/aprovacoes?idade=99', h)).corpo.filtro.idade, 'todas');
  } finally { s.close(); }
  const outros = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'contribuidor', bu: 'Salobo' }] }));
  try {
    const h = { 'X-Forwarded-Email': 'contrib@vale.com' };
    assert.strictEqual((await pedir(outros, '/api/aprovacoes', h)).status, 403); // AC-08, CA-19
    assert.strictEqual((await enviar(outros, '/api/goal-card/comentario', { card: 'GC-VNL-04', secao: 'ruler', texto: 'Rever a régua' }, h)).status, 403);
  } finally { outros.close(); }
});

test('POST /goal-card/comentario: seção válida e texto obrigatório (simulação, RN-13)', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    const ok = await enviar(s, '/api/goal-card/comentario', { card: 'GC-VNL-04', secao: 'ruler', texto: 'Rever a régua com o orçamento.' }, h);
    assert.strictEqual(ok.status, 200); assert.strictEqual(ok.corpo.simulado, true); assert.strictEqual(ok.corpo.comentario.secao, 'ruler');
    assert.strictEqual((await enviar(s, '/api/goal-card/comentario', { card: 'GC-VNL-04', secao: 'xyz', texto: 'a' }, h)).status, 400);
    assert.strictEqual((await enviar(s, '/api/goal-card/comentario', { card: 'GC-VNL-04', secao: 'ruler', texto: '   ' }, h)).status, 400);
  } finally { s.close(); }
});

test('Novo ciclo: ano maior que o atual e datas das janelas no ano atual ou no seguinte, em ordem', () => {
  const hoje = new Date(2026, 10, 25), ok = [{ inicio: '2026-12-01', fim: '2026-12-10' }, { inicio: null, fim: '2026-12-20' }, { inicio: null, fim: '2027-01-10' }, { inicio: null, fim: '2027-01-20' }];
  assert.deepStrictEqual(validarNovoCiclo(2029, ok, hoje), []);
  assert.ok(validarNovoCiclo(2026, ok, hoje).some((e) => e.codigo === 'ANO'));
  assert.ok(validarNovoCiclo(2029, [{ inicio: '', fim: '' }, ...ok.slice(1)], hoje).some((e) => e.codigo === 'DATA'));
  assert.ok(validarNovoCiclo(2029, [{ inicio: '2028-01-01', fim: '2028-02-01' }, ...ok.slice(1)], hoje).some((e) => e.codigo === 'PERIODO'));
  assert.ok(validarNovoCiclo(2029, [{ inicio: '2026-12-10', fim: '2026-12-01' }, ...ok.slice(1)], hoje).some((e) => e.codigo === 'ORDEM'));
  assert.ok(validarNovoCiclo(2029, ok.slice(0, 3), hoje).some((e) => e.codigo === 'ETAPAS'));
  assert.deepStrictEqual(validarNovoCiclo(2029, undefined, hoje), []); // pop-up só com o ano: janelas em branco
});

test('pesos com decimais: 6,25 × 4 + 75 herdados fecham 100 (RN-16), sem erro de arredondamento', () => {
  const { somaPesosPorNivel } = require('../aip-goals-api');
  const niveis = [{ id: 'coo', total: 100, herdado: 75, ativo: true }];
  const metas = { coo: [6.25, 6.25, 6.25, 6.25].map((p, i) => ({ numero: i + 1, pesos: { COO: p } })) };
  assert.deepStrictEqual(somaPesosPorNivel(metas, niveis, [{ id: 'COO', nivel: 'coo', nome: 'COO VBM' }], []).map((x) => x.soma), [100]);
  const terco = { coo: [8.33, 8.33, 8.34].map((p, i) => ({ numero: i + 1, pesos: { COO: p } })) };
  assert.strictEqual(somaPesosPorNivel(terco, niveis, [{ id: 'COO', nivel: 'coo', nome: 'COO VBM' }], [])[0].soma, 100);
});

test('Goal Card: objetivo até 500 caracteres; fórmula, evidência e exceções da BU até 3.000 (04/12/2026)', () => {
  const { camposLongos } = require('../aip-goals-api');
  const noLimite = { objective: 'a'.repeat(500), formula: 'm'.repeat(3000), evidence: 'e'.repeat(3000), exceptions: { bu: 'x'.repeat(3000) } };
  assert.deepStrictEqual(camposLongos(noLimite), []);
  assert.deepStrictEqual(
    camposLongos({ objective: 'a'.repeat(501), formula: 'm'.repeat(3001), evidence: 'e'.repeat(3001), exceptions: { bu: 'x'.repeat(3001) } }),
    ['objective', 'formula', 'evidence', 'exceptions']);
});

test('COO AIP: a meta 0 (resultado consolidado) não tem card e só aparece Aprovado quando as metas que a compõem estão aprovadas', () => {
  const base = { parametros: { pesoTotal: 100, pesoResultadoCoo: 40 }, metasBu: [{ numero: 1, titulo: 'M1', tipo: 'formula', pesos: { Salobo: 60 } }] };
  const bus = [{ sigla: 'Salobo', pais: 'Brasil' }];
  const cards = (est0) => [{ card: 'GC-SAL-00', bu: { sigla: 'Salobo' }, meta: { numero: 0 }, estado: est0, consolidado: true }, { card: 'GC-SAL-01', bu: { sigla: 'Salobo' }, meta: { numero: 1 }, estado: 'aprovado' }];
  const pend = agregarDesdobramento(base, cards('rascunho'), bus).linhas[0].celulas.Salobo;
  assert.deepStrictEqual([pend.estado, pend.card], [null, null]);
  const ok = agregarDesdobramento(base, cards('aprovado'), bus).linhas[0].celulas.Salobo;
  assert.deepStrictEqual([ok.estado, ok.card], ['aprovado', null]);
});

test('Linha do tempo do Goal Card: a bolinha de Rascunho só fica marcada quando há edição salva', () => {
  const { linhaDoCard } = require('../aip-goals-api');
  assert.strictEqual(linhaDoCard({ estado: 'rascunho', semAlteracao: true })[0].feito, false);
  assert.strictEqual(linhaDoCard({ estado: 'rascunho', semAlteracao: false })[0].feito, true);
  assert.strictEqual(linhaDoCard({ estado: 'em_aprovacao' })[0].feito, true);
});

test('níveis de aprovação (D-53): a fila mostra só o que é direcionado ao nível do aprovador; admin vê tudo', () => {
  const { direcionadoA, filaAprovacao, linhaDoCard, validarConfiguracao } = require('../aip-goals-api');
  const card = (nivelId, sigla = 'Salobo') => ({ card: 'GC-' + nivelId, estado: 'em_aprovacao', bu: { sigla, pais: 'Brasil' }, meta: {}, versao: 1, desde: new Date('2027-01-04T12:00:00Z'), nivelAprov: { id: nivelId, no: nivelId, nome: 'N' + nivelId } });
  const n1 = { papel: 'aprovador', nivel: 1, unidade: null }, n2 = { papel: 'aprovador', nivel: 2, unidade: 'Sossego' };
  assert.ok(direcionadoA(card(1), [n1]));
  assert.ok(!direcionadoA(card(2), [n1]), 'nível 1 não decide card parado no nível 2');
  assert.ok(!direcionadoA(card(2, 'Salobo'), [n2]), 'aprovador limitado a uma BU não decide outra');
  assert.ok(direcionadoA(card(2, 'Sossego'), [n2]));
  assert.ok(direcionadoA(card(2), [{ papel: 'admin' }]));
  const f = filaAprovacao([card(1), card(2)], {}, new Date('2027-01-10T12:00:00Z'), () => true, (c) => direcionadoA(c, [n1]));
  assert.deepStrictEqual(f.itens.map((i) => i.card), ['GC-1']);
  // Linha do tempo: um passo por nível do ciclo, o atual marcado
  const l = linhaDoCard({ estado: 'em_aprovacao', versao: 1, nivelAprov: { id: 2 }, niveisAprov: [{ id: 1, no: 1, nome: 'A', decisao: 'aprovado' }, { id: 2, no: 2, nome: 'B' }] });
  assert.deepStrictEqual(l.filter((e) => e.id === 'nivel').map((e) => [e.nivel, e.feito, !!e.atual]), [[1, true, false], [2, false, true]]);
  // Validação: níveis em sequência, nome obrigatório, aprovador só em nível existente
  const base = { bus: [], niveisAprov: [{ no: 1 }] };
  const cod = (e) => e.map((x) => x.codigo);
  assert.deepStrictEqual(cod(validarConfiguracao('niveis', { niveis: [{ no: 1, nome: 'A' }, { no: 3, nome: '' }] }, base)).sort(), ['ORDEM', 'OBRIGATORIO'].sort());
  assert.ok(cod(validarConfiguracao('grupos', { membros: [{ matricula: 'ABCD', grupo: 'aprovacao', nivel: 5 }] }, base)).includes('NIVEL_APROVACAO'));
});

test('etapas da jornada (D-55): 4 de origem em ordem, até 8, nome obrigatório', () => {
  const { validarConfiguracao, validarNovoCiclo } = require('../aip-goals-api');
  const base = { ciclo: { etapas: [] }, bus: [] };
  const fixas = ['desdobramento', 'proposta', 'calibracao', 'oficial'].map((id, i) => ({ id, nome: 'E' + i, nomeEn: 'S' + i, inicio: i === 0 ? '2026-12-01' : null, fim: `2026-12-${String(10 + i * 5).padStart(2, '0')}` }));
  const cod = (e) => e.map((x) => x.codigo);
  const hoje = new Date('2026-11-30T12:00:00Z');
  const ok = (et) => validarConfiguracao('ciclo', { ano: 2027, nome: 'AIP', etapas: et }, base, hoje);
  assert.deepStrictEqual(cod(ok(fixas)).filter((c) => c === 'ETAPAS' || c === 'OBRIGATORIO'), []);
  assert.deepStrictEqual(cod(ok(fixas.concat({ id: 'e5', nome: 'Revisão', nomeEn: 'Review', inicio: null, fim: '2027-01-10' }))).filter((c) => c === 'ETAPAS' || c === 'OBRIGATORIO'), []);
  assert.ok(cod(ok(fixas.slice(0, 3))).includes('ETAPAS')); // as de origem não saem
  assert.ok(cod(ok(fixas.concat(Array.from({ length: 5 }, (_, i) => ({ id: 'e' + (i + 5), nome: 'X', inicio: null, fim: '2027-01-10' }))))).includes('ETAPAS')); // máximo 8
  assert.ok(cod(ok(fixas.map((e, i) => (i === 1 ? { ...e, nome: ' ' } : e)))).includes('OBRIGATORIO'));
  assert.ok(!cod(validarNovoCiclo(2027, null, hoje)).includes('ETAPAS'));
});

test('correção antes da decisão do 1º nível (D-61): edita só enquanto o card está no 1º nível do fluxo', () => {
  const { corrigivelNoNivel1, modoDoCard } = require('../aip-goals-api');
  const fluxo = [{ id: 10, no: 1 }, { id: 11, no: 2 }];
  const card = (estado, nivel) => ({ estado, bu: { sigla: 'Salobo' }, nivelAprov: nivel ? { id: nivel, no: nivel - 9 } : null, niveisAprov: fluxo });
  assert.ok(corrigivelNoNivel1(card('em_aprovacao', 10)));
  assert.ok(!corrigivelNoNivel1(card('em_aprovacao', 11)), 'no 2º nível o 1º já aprovou: não edita');
  assert.ok(!corrigivelNoNivel1(card('aprovado', null)));
  // Unidade que não passa pelo nível 1: o 1º nível do fluxo dela é o que vale
  assert.ok(corrigivelNoNivel1({ estado: 'em_aprovacao', nivelAprov: { id: 11, no: 2 }, niveisAprov: [{ id: 11, no: 2 }] }));
  const pf = [{ papel: 'contribuidor', bu: 'Salobo' }];
  assert.deepStrictEqual([modoDoCard(card('em_aprovacao', 10), pf), modoDoCard(card('em_aprovacao', 11), pf), modoDoCard(card('em_aprovacao', 10), [])], ['edicao', 'leitura', 'leitura']);
});

test('GET /sinal: exige identidade e devolve a marca de mudanças (D-68)', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    assert.strictEqual((await pedir(s, '/api/sinal')).status, 401);
    const r = await pedir(s, '/api/sinal', { 'X-Forwarded-Email': 'pessoa@vale.com' });
    assert.strictEqual(r.status, 200); assert.strictEqual(typeof r.corpo.marca, 'string');
  } finally { s.close(); }
});

test('GET /inicio: aprovador recebe quantos cards esperam a decisão dele para o menu (D-70)', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'aprovador', nivel: null, unidade: null }] }));
  try {
    const r = await pedir(s, '/api/inicio', { 'X-Forwarded-Email': 'pessoa@vale.com' });
    assert.strictEqual(r.status, 200);
    assert.ok(Number.isInteger(r.corpo.pendentesAprovacao) && r.corpo.pendentesAprovacao >= 0);
    const fila = await pedir(s, '/api/aprovacoes', { 'X-Forwarded-Email': 'pessoa@vale.com' });
    assert.strictEqual(r.corpo.pendentesAprovacao, fila.corpo.itens.filter((i) => i.podeDecidir).length); // o número do menu é o da fila que o usuário decide
    // O administrador acompanha a fila, mas não decide: selo zerado (D-73)
    const adm = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'admin', bu: null }] }));
    try { assert.strictEqual((await pedir(adm, '/api/inicio', { 'X-Forwarded-Email': 'a@vale.com' })).corpo.pendentesAprovacao, 0); } finally { adm.close(); }
  } finally { s.close(); }
});

test('Action Log: filtros aceitam vários valores separados por vírgula (D-73)', async () => {
  const s = await servidor(criarAipGoalsRouter({ agora: () => HOJE }));
  try {
    const h = { 'X-Forwarded-Email': 'pessoa@vale.com' };
    const um = await pedir(s, '/api/action-log?tipo=submissao', h), dois = await pedir(s, '/api/action-log?tipo=submissao,decisao', h), dec = await pedir(s, '/api/action-log?tipo=decisao', h);
    assert.strictEqual(dois.status, 200);
    assert.ok(dois.corpo.eventos.every((e) => ['submissao', 'decisao'].includes(e.tipo)));
    assert.strictEqual(dois.corpo.total, um.corpo.total + dec.corpo.total);
    assert.strictEqual((await pedir(s, '/api/action-log?tipo=submissao,inexistente', h)).status, 400);
    const bus = await pedir(s, '/api/action-log?bu=Salobo,VNL', h);
    assert.ok(bus.corpo.eventos.length && bus.corpo.eventos.every((e) => ['Salobo', 'VNL'].includes(e.bu)));
  } finally { s.close(); }
});

test('Action Log: fluxo de aprovação (D-74) — funil por etapa e trilha de cada ficha', async () => {
  const { montarFluxo } = require('../aip-goals-api');
  const hoje = new Date('2026-12-10T12:00:00Z');
  const niveis = [{ no: 1, nome: 'P&CI' }, { no: 2, nome: 'DIR BUs' }];
  const card = (codigo, estado, extra = {}) => ({ card: codigo, estado, bu: { sigla: 'Salobo' }, meta: { numero: 1, titulo: 'M' }, versao: 1, desde: '2026-12-01', contribuidor: 'Elisa', ...extra });
  const cards = [card('GC-SAL-01', 'em_aprovacao', { nivelAprov: { no: 2, nome: 'DIR BUs' } }), card('GC-SAL-02', 'aprovado'), card('GC-SAL-03', 'rascunho'), card('GC-SAL-04', 'em_aprovacao', { nivelAprov: { no: 1, nome: 'P&CI' }, desde: '2026-12-09' })];
  const raw = { niveis, rascunhos: [], versoes: ['GC-SAL-01', 'GC-SAL-02', 'GC-SAL-04'].map((c) => ({ card: c, no: 1, motivo: 'submissao', quando: '2026-11-30T09:00:00', quem: 'Elisa' })),
    decisoes: [{ card: 'GC-SAL-01', versao: 1, nivel: niveis[0], decisao: 'aprovado', quando: '2026-12-01T09:00:00', quem: 'Gabriela', comentario: '' }] };
  const f = montarFluxo(cards, raw, {}, hoje, 5);
  assert.deepStrictEqual(f.etapas.map((e) => [e.id, e.nivel ? e.nivel.no : null, e.n]), [['rascunho', null, 1], ['submetido', null, 3], ['nivel', 1, 1], ['nivel', 2, 1], ['aprovado', null, 1]]);
  assert.strictEqual(f.etapas[3].parados, 1); // GC-SAL-01 está no nível 2 desde 01/12 (6 dias úteis) > 5
  assert.strictEqual(f.etapas[2].medio, 1); // o nível 1 levou 1 dia
  const f1 = f.fichas.find((x) => x.card === 'GC-SAL-01');
  assert.deepStrictEqual(f1.trilha.map((p) => [p.rot, p.est]), [['submetido', 'ok'], ['nivel', 'ok'], ['aguarda', 'atual'], ['aprovado', 'futuro']]);
  assert.strictEqual(f.fichas[0].card, 'GC-SAL-01'); // parada primeiro
  assert.deepStrictEqual(montarFluxo(cards, raw, { bu: 'VNL' }, hoje, 5).fichas, []); // filtro por BU
});

test('Janelas do ciclo ligadas a atividades (D-75): cascata, proposta (só enviados) e níveis de aprovação', () => {
  const { progressoEtapas, atividadePadrao, validarConfiguracao } = require('../aip-goals-api');
  const niveis = [{ no: 1, nome: 'P&CI', unidades: [2, 3, 4], ativo: true }, { no: 2, nome: 'HR and ExCo', unidades: [4], ativo: true }, { no: 3, nome: 'DIR COO', unidades: [4], ativo: false }];
  const C = (estado, extra = {}) => ({ estado, meta: { numero: 1 }, nivelUn: 4, ...extra });
  const cards = [
    { estado: 'rascunho', consolidado: true, meta: { numero: 0 } }, C('aprovado', { meta: { numero: 2, cascata: true } }),
    C('rascunho'), C('rascunho', { semAlteracao: true }), C('em_aprovacao', { nivelAprov: { no: 1 } }),
    C('em_revisao', { nivelAprov: { no: 2 } }), C('em_aprovacao', { nivelAprov: { no: 2 } }), C('aprovado'), C('aprovado', { nivelUn: 3 }),
  ];
  // Padrão das etapas de origem: calibração → primeiro nível ativo, oficial → último nível ativo
  assert.deepEqual(atividadePadrao({ id: 'oficial' }, niveis), { atividade: 'nivel', nivel: 2 });
  assert.deepEqual(atividadePadrao({ id: 'e5' }, niveis), { atividade: 'nenhuma', nivel: null });
  const etapas = [{ id: 'desdobramento' }, { id: 'proposta' }, { id: 'calibracao' }, { id: 'oficial' }, { id: 'e5', atividade: 'nivel', nivel: 3 }, { id: 'e6', atividade: 'nenhuma' }];
  const p = progressoEtapas(cards, etapas, niveis).map((x) => [x.atividade, x.nivel, x.n, x.t]);
  assert.deepEqual(p, [
    ['cascata', null, 2, 2],
    ['proposta', null, 5, 7], // rascunho (com ou sem edição) não conta como enviado
    ['nivel', 1, 4, 7], // aprovadas no nível 1 ou além (a devolvida no nível 2 já passou do 1)
    ['nivel', 2, 1, 6], // só unidades que passam pelo nível 2 (a do COO fica fora)
    ['nivel', 3, 1, 6], // ficha aprovada já passou por todos os níveis
    ['nenhuma', null, null, 0],
  ]);
  assert.equal(progressoEtapas(cards, etapas, niveis)[4].inativo, true);
  // Validação: nível inexistente e atividade repetida
  const et = (lista) => ({ ano: 2026, nome: 'AIP', etapas: ['desdobramento', 'proposta', 'calibracao', 'oficial'].map((id, i) => ({ id, nome: id, inicio: `2026-0${i + 1}-01`, fim: `2026-0${i + 1}-20`, ...(lista[i] || {}) })) });
  const base = { niveisAprov: niveis };
  const hoje = new Date('2026-01-10');
  assert.deepEqual(validarConfiguracao('ciclo', et([{ atividade: 'cascata' }, { atividade: 'proposta' }, { atividade: 'nivel', nivel: 1 }, { atividade: 'nivel', nivel: 2 }]), base, hoje), []);
  assert.ok(validarConfiguracao('ciclo', et([{}, {}, { atividade: 'nivel', nivel: 1 }, { atividade: 'nivel', nivel: 1 }]), base, hoje).some((e) => e.codigo === 'ATIVIDADE_DUP'));
  assert.ok(validarConfiguracao('ciclo', et([{}, {}, { atividade: 'nivel', nivel: 7 }]), base, hoje).some((e) => e.codigo === 'ATIVIDADE'));
});

test('ordem das metas (D-79): meta 0 sempre primeiro; validação do pedido; só o administrador grava', async () => {
  const { ordemMeta, validarOrdem } = require('../aip-goals-api');
  const lista = [{ meta: { numero: 2, ordem: 1 } }, { meta: { numero: 0 } }, { meta: { numero: 1, ordem: 2 } }, { meta: { numero: 3 } }];
  assert.deepStrictEqual(agregarMetas(lista, 100, 3, HOJE).metas.map((c) => c.meta.numero), [0, 2, 1, 3]);
  assert.strictEqual(ordemMeta({ numero: 0, ordem: 9 }), -1);
  assert.deepStrictEqual(validarOrdem({ nivel: 'bu', numeros: [3, 1] }), { nivel: 'BU', numeros: [3, 1] });
  for (const ruim of [{ nivel: 'BU', numeros: [0, 1] }, { nivel: 'BU', numeros: [1, 1] }, { nivel: 'X', numeros: [1] }, { nivel: 'BU', numeros: [] }, { nivel: 'BU', numeros: ['1'] }]) assert.strictEqual(validarOrdem(ruim), null);
  const admin = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'admin' }] }));
  const focal = await servidor(criarAipGoalsRouter({ agora: () => HOJE, papeisDe: () => [{ papel: 'ponto_focal', bu: 'Salobo' }] }));
  try {
    const h = { 'X-Forwarded-Email': 'a@vale.com' };
    assert.strictEqual((await enviar(admin, '/api/metas/ordem', { nivel: 'BU', numeros: [2, 1] }, h)).status, 200);
    assert.strictEqual((await enviar(admin, '/api/metas/ordem', { nivel: 'BU', numeros: [0, 1] }, h)).status, 400);
    assert.strictEqual((await enviar(focal, '/api/metas/ordem', { nivel: 'BU', numeros: [2, 1] }, h)).status, 403);
  } finally { admin.close(); focal.close(); }
});
