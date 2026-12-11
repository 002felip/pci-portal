// Fonte do banco (aip-goals-banco.js) com um banco simulado: confere que as linhas das tabelas PM viram os formatos
// das telas e que as gravações mandam os parâmetros certos. Sem SQL Server: as consultas reais são conferidas no DEV.
const test = require('node:test');
const assert = require('node:assert');
const { criarFonteBanco } = require('../aip-goals-banco');
const { criarAipGoalsRouter, validarConfiguracao } = require('../aip-goals-api');

const HOJE = new Date(2026, 10, 24, 10, 0, 0);
const D = (s) => new Date(s + 'T00:00:00Z');
const CICLO = { ID_CICLO: 7, NO_ANO: 2027, NM_CICLO: 'AIP 2027', SG_STATUS: 'S',
  QTDE_PONTOS_HERDADOS_COO: 75, QTDE_PONTOS_HERDADOS_BU: 40 };
// Etapas da jornada (D-55): as 4 de origem e uma acrescentada pelo administrador
const E = (cd, pt, en, i, f) => ({ CD_ETAPA: cd, NM_ETAPA: pt, NM_ETAPA_EN: en, DT_INICIO: D(i), DT_FIM: D(f) });
const ETAPAS = [E('desdobramento', 'Desdobramento COO', 'COO cascade', '2026-11-02', '2026-11-20'), E('proposta', "Propostas BU's", 'BU proposals', '2026-11-20', '2026-12-18'),
  E('calibracao', 'Calibração e Aprovação', 'Calibration and Approval', '2026-12-18', '2027-01-15'), E('oficial', 'Goal Card oficial', 'Official Goal Card', '2027-01-15', '2027-01-29')];
const SITES = [{ ID_SITE: 11, NM_SITE: 'Salobo', NM_PAIS: 'Brasil', SG_ATIVA: 'S', NM_AREA: 'Diretoria Executiva', NM_RESPONSAVEL_AREA: 'Fernanda Lacerda', DS_EXCECAO: 'Força maior excluída.', SG_EXCECAO_VER: 'S' },
  { ID_SITE: 12, NM_SITE: 'VNL', NM_PAIS: 'Canadá', SG_ATIVA: 'S', NM_AREA: null, NM_RESPONSAVEL_AREA: null, DS_EXCECAO: null, SG_EXCECAO_VER: 'S' }];
// Unidades organizacionais (D-40): Presidente › CEO › COO › BUs (nível 4)
const U = (id, nome, nivel, pai, escopo) => ({ ID_UNIDADE_ORGANIZACIONAL: id, NM_UNIDADE_ORGANIZACIONAL: nome, NO_NIVEL_HIERARQUIA: nivel, ID_UNIDADE_PAI: pai, NM_ESCOPO_ATUACAO: escopo, NM_AREA: null, NM_RESPONSAVEL_AREA: null });
const UNIDADES = [U(1, 'Presidente', 1, null, 'Corporativo'), U(2, 'CEO VBM', 2, 1, 'Corporativo'), U(3, 'COO VBM', 3, 2, 'Corporativo'),
  U(11, 'Salobo', 4, 3, 'Brasil'), U(13, 'Sossego', 4, 3, 'Brasil'), U(12, 'VNL', 4, 3, 'Canadá'), U(21, 'GG Mina', 5, 11, 'Brasil')];
const PESSOAS = [{ MATRICULA: 'C1', NOME: 'Ana Ribeiro', EMAIL: 'ana@vale.com', CARGO: 'Analista' }, { MATRICULA: 'C4', NOME: null, EMAIL: 'carla.mendes@vale.com', CARGO: null }, { MATRICULA: 'D1', NOME: 'Fernanda Lacerda', EMAIL: 'fer@vale.com', CARGO: 'Diretora' },
  { MATRICULA: 'C2', NOME: 'Bruno Costa', EMAIL: 'bruno@vale.com', CARGO: 'Engenheiro' }];
const CAMPOS = { objective: 'Obj', formula: 'F', unit: '%', ruler: { min: 1, meta: 2, exc: 3 }, area: {}, evidence: 'Ev', exceptions: { bu: '' } };

function bancoSimulado(papeis = [{ TP_GRUPO: 'ADMIN', NM_SITE: null }]) {
  const log = [];
  const rs = (recordset, rowsAffected = [recordset.length || 1]) => ({ recordset, rowsAffected });
  const responder = (sql, p = {}) => {
    log.push({ sql, p });
    if (/SELECT DISTINCT TOP \(60\) LTRIM\(RTRIM\(NM_HIERARQUIA_N4\)\)/.test(sql)) return rs([{ T: 'DIR, SOSSEGO OPS - VINICIUS MOREIRA ASSIS' }, { T: 'SEM SEPARADOR' }]);
    if (/AS FILHAS/.test(sql)) return rs([{ FILHAS: UNIDADES.filter((u) => u.ID_UNIDADE_PAI === p.id[1]).length, CARDS: p.id[1] === 11 ? 1 : 0 }]);
    if (/FROM sys\.columns/.test(sql)) return rs([{ N: global.AIP_DATAS_OBRIGATORIAS || 0 }]);
    if (/SELECT ID_META, NO_META FROM PM\.AIP_META WHERE ID_CICLO = @ciclo AND CD_NIVEL = @nivel/.test(sql)) return rs([{ ID_META: 101, NO_META: 1 }, { ID_META: 102, NO_META: 2 }, { ID_META: 103, NO_META: 3 }]);
    if (/FROM CI\.KZN_MDM_HIERARQUIA WHERE CD_EMAIL = @email/.test(sql)) return rs(PESSOAS.filter((x) => x.EMAIL === p.email[1]));
    if (/NM_USUARIO LIKE @ini/.test(sql)) return rs(PESSOAS.filter((x) => (x.NOME || '').startsWith(p.ini[1].slice(0, -1))));
    if (/= @nome COLLATE/.test(sql)) return rs(PESSOAS.filter((x) => x.NOME === p.nome[1]));
    if (/FROM CI\.KZN_MDM_HIERARQUIA/.test(sql)) return rs(PESSOAS);
    if (/FROM PM\.AIP_CICLO ORDER BY CASE/.test(sql)) return rs([CICLO]);
    if (/SELECT NO_ANO, NM_CICLO, SG_STATUS FROM PM\.AIP_CICLO/.test(sql)) return rs([{ NO_ANO: 2027, NM_CICLO: 'AIP 2027', SG_STATUS: 'S' }, { NO_ANO: 2026, NM_CICLO: 'AIP 2026', SG_STATUS: 'N' }]);
    if (/FROM PM\.AIP_CICLO_SITE cs JOIN/.test(sql)) return rs(SITES);
    if (/TRY_CAST\(p\.CD_MATRICULA AS BIGINT\) = TRY_CAST\(@mat/.test(sql)) return rs(papeis);
    if (/FROM PM\.AIP_PAPEL p LEFT JOIN/.test(sql)) return rs([{ CD_MATRICULA: 'C1', TP_GRUPO: 'ADMIN', NM_SITE: null }, { CD_MATRICULA: 'C2', TP_GRUPO: 'CONTRIBUIDOR', NM_SITE: 'Salobo' }]);
    if (/OUTER APPLY/.test(sql)) return rs([
      { ID_GOAL_CARD: 1, CD_GOAL_CARD: 'GC-SAL-00', TP_ESTADO: 'RASCUNHO', TEM_RASCUNHO: 0, CD_MATRICULA: 'C1', DT_ATUALIZACAO: new Date('2026-11-23T13:00:00Z'), ID_SITE: 11, NO_META: 0, NM_TITULO: "COO's Scorecard Result", TP_META: 'FORMULA', TP_ORIENTACAO: 'MAIOR', NM_SITE: 'Salobo', NM_PAIS: 'Brasil', VL_PESO: 40, NO_VERSAO: null },
      { ID_GOAL_CARD: 2, CD_GOAL_CARD: 'GC-SAL-01', TP_ESTADO: 'EM_APROVACAO', ID_NIVEL_APROVACAO: 1, NO_NIVEL_APROV: 1, NM_AREA_APROVADORA: 'Área reguladora das metas', NO_NIVEL_UN: 4, CD_MATRICULA: 'C2', DT_ATUALIZACAO: new Date('2026-11-20T13:00:00Z'), ID_SITE: 11, NO_META: 1, NM_TITULO: 'BU Working Capital', TP_META: 'FORMULA', TP_ORIENTACAO: 'MENOR', NM_SITE: 'Salobo', NM_PAIS: 'Brasil', VL_PESO: 60, NO_VERSAO: 2, DT_VERSAO: new Date('2026-11-18T12:00:00Z'), CD_MATRICULA_AUTOR: 'C2', DT_DECISAO: null },
    ]);
    if (/FROM PM\.AIP_META m LEFT JOIN PM\.AIP_META o/.test(sql)) return rs([
      { ID_META: 100, CD_NIVEL: 'BU', NO_META: 0, NM_TITULO: "COO's Scorecard Result", TP_META: 'FORMULA', TP_ORIENTACAO: 'MAIOR', VL_PESO: null, SG_ATIVA: 'S' },
      { ID_META: 101, CD_NIVEL: 'BU', NO_META: 1, NM_TITULO: 'BU Working Capital', TP_META: 'FORMULA', TP_ORIENTACAO: 'MENOR', VL_PESO: null, SG_ATIVA: 'S', ID_META_ORIGEM: 201, NO_ORIGEM: 2, NIVEL_ORIGEM: 'COO' },
      { ID_META: 201, CD_NIVEL: 'COO', NO_META: 2, NM_TITULO: 'Chronic Unease', TP_META: 'FORMULA', TP_ORIENTACAO: 'MAIOR', VL_PESO: 25, SG_ATIVA: 'S' },
      { ID_META: 301, CD_NIVEL: 'CEO', NO_META: 1, NM_TITULO: 'Safety', TP_META: 'FORMULA', TP_ORIENTACAO: 'MAIOR', VL_PESO: 100, SG_ATIVA: 'S' },
    ]);
    if (/SELECT mp\.ID_META, mp\.ID_SITE, mp\.VL_PESO/.test(sql)) return rs([{ ID_META: 101, ID_SITE: 11, VL_PESO: 60 }, { ID_META: 101, ID_SITE: 12, VL_PESO: 60 }]);
    if (/gc\.CD_GOAL_CARD = @cd/.test(sql)) return rs(p.cd[1] === 'GC-SAL-01' ? [{ ID_GOAL_CARD: 2, CD_GOAL_CARD: 'GC-SAL-01', TP_ESTADO: 'EM_APROVACAO', ID_NIVEL_APROVACAO: 1, NO_NIVEL_APROV: 1, NM_AREA_APROVADORA: 'Área reguladora das metas', NO_NIVEL_UN: 4, DS_RASCUNHO: null, CD_MATRICULA: 'C2', DT_ATUALIZACAO: new Date('2026-11-20T13:00:00Z'), ID_SITE: 11,
      ID_META: 101, NO_META: 1, NM_TITULO: 'BU Working Capital', TP_META: 'FORMULA', TP_ORIENTACAO: 'MENOR', NM_SITE: 'Salobo', NM_PAIS: 'Brasil', NM_AREA: 'Diretoria Executiva', NM_RESPONSAVEL_AREA: 'Fernanda Lacerda', DS_EXCECAO: 'Força maior excluída.', DS_EXCECAO_CARD: global.AIP_EXC_CARD || null, SG_EXCECAO_VER: 'S', VL_PESO: 60 }] : []);
    if (/FROM PM\.AIP_GOAL_CARD_VERSAO WHERE ID_GOAL_CARD = @id ORDER BY NO_VERSAO$/.test(sql)) return rs([
      { ID_VERSAO: 1, NO_VERSAO: 1, TP_MOTIVO: 'SUBMISSAO', DS_CAMPOS: JSON.stringify({ ...CAMPOS, formula: 'F0' }), DT_VERSAO: new Date('2026-11-10T12:00:00Z'), CD_MATRICULA_AUTOR: 'C2',
        TP_DECISAO: 'DEVOLVIDO', DS_COMENTARIO_DECISAO: 'Ajustar a fórmula', DS_REVISAO_SECOES: JSON.stringify({ revisao: { formula: 'ajustar' }, ajustes: { formula: 'x' } }), DT_DECISAO: new Date('2026-11-12T12:00:00Z'), CD_MATRICULA_DECISAO: 'C1' },
      { ID_VERSAO: 2, NO_VERSAO: 2, TP_MOTIVO: 'RESUBMISSAO', DS_CAMPOS: JSON.stringify(CAMPOS), DT_VERSAO: new Date('2026-11-18T12:00:00Z'), CD_MATRICULA_AUTOR: 'C2' }]);
    if (/TP_EVENTO = 'COMENTARIO' ORDER BY/.test(sql)) return rs([{ ID_EVENTO: 5, DT_EVENTO: new Date('2026-11-12T12:00:00Z'), CD_MATRICULA: 'C1', TP_GRUPO: 'ADMIN', CD_SECAO: 'formula', DS_COMENTARIO: 'x', ID_EVENTO_PAI: null },
      { ID_EVENTO: 6, DT_EVENTO: new Date('2026-11-13T12:00:00Z'), CD_MATRICULA: 'C2', TP_GRUPO: 'CONTRIBUIDOR', CD_SECAO: 'formula', DS_COMENTARIO: 'ok', ID_EVENTO_PAI: 5 }]);
    if (/FROM PM\.AIP_EVENTO_LOG e/.test(sql)) return rs([{ ID_EVENTO: 9, TP_EVENTO: 'SUBMISSAO', DT_EVENTO: new Date('2026-11-18T12:00:00Z'), CD_MATRICULA: 'C2', TP_GRUPO: 'CONTRIBUIDOR', CD_SECAO: null, DS_COMENTARIO: 'resubmeteu como v2', CD_GOAL_CARD: 'GC-SAL-01', NO_META: 1, NM_TITULO: 'BU Working Capital', NM_SITE: 'Salobo' },
      { ID_EVENTO: 1, TP_EVENTO: 'CICLO_ABERTO', DT_EVENTO: new Date('2026-11-02T12:00:00Z'), CD_MATRICULA: 'C1', TP_GRUPO: 'ADMIN', CD_SECAO: 'ciclo', DS_COMENTARIO: 'abriu', DS_DEPOIS: 'Aberto' }]);
    if (/FROM PM\.AIP_CICLO_ETAPA WHERE ID_CICLO = @ciclo ORDER BY NO_ORDEM/.test(sql)) return rs(ETAPAS);
    if (/SELECT NO_NIVEL, NM_AREA_APROVADORA, DS_NIVEIS_UNIDADE, SG_ATIVO FROM PM\.AIP_NIVEL_APROVACAO/.test(sql)) return rs([{ NO_NIVEL: 1, NM_AREA_APROVADORA: 'P&CI', DS_NIVEIS_UNIDADE: null, SG_ATIVO: 'S' }, { NO_NIVEL: 2, NM_AREA_APROVADORA: 'HR', DS_NIVEIS_UNIDADE: '4', SG_ATIVO: 'S' }]);
    // Fluxo de aprovação (D-74): um card com v1 devolvida no nível 1 e v2 aprovada no nível 1
    if (/SELECT NO_NIVEL, NM_AREA_APROVADORA, DS_NIVEIS_UNIDADE FROM/.test(sql)) return rs([{ NO_NIVEL: 1, NM_AREA_APROVADORA: 'Área reguladora das metas', DS_NIVEIS_UNIDADE: null }]);
    if (/SELECT gc\.CD_GOAL_CARD, v\.NO_VERSAO, v\.TP_MOTIVO/.test(sql)) return rs([{ CD_GOAL_CARD: 'GC-SAL-01', NO_VERSAO: 1, TP_MOTIVO: 'SUBMISSAO', DT_VERSAO: new Date('2026-11-10T12:00:00Z'), CD_MATRICULA_AUTOR: 'C2' }, { CD_GOAL_CARD: 'GC-SAL-01', NO_VERSAO: 2, TP_MOTIVO: 'RESUBMISSAO', DT_VERSAO: new Date('2026-11-18T12:00:00Z'), CD_MATRICULA_AUTOR: 'C2' }]);
    if (/FROM PM\.AIP_DECISAO_NIVEL d JOIN PM\.AIP_GOAL_CARD_VERSAO v/.test(sql)) return rs([{ CD_GOAL_CARD: 'GC-SAL-01', NO_VERSAO: 1, NO_NIVEL: 1, NM_AREA_APROVADORA: 'Área reguladora das metas', TP_DECISAO: 'DEVOLVIDO', DT_DECISAO: new Date('2026-11-12T12:00:00Z'), CD_MATRICULA_DECISAO: 'C1', DS_COMENTARIO_DECISAO: 'Ajustar a fórmula' }]);
    if (/TP_EVENTO = 'RASCUNHO' GROUP BY/.test(sql)) return rs([{ CD_GOAL_CARD: 'GC-SAL-01', DT_PRIMEIRO: new Date('2026-11-09T12:00:00Z'), DT_ULTIMO: new Date('2026-11-17T12:00:00Z') }]);
    if (/AS C, \(SELECT MAX\(ID_EVENTO\)/.test(sql)) return rs([{ C: '2026-12-02T10:00:00', E: 77, P: 3, T: 40 }]);
    // Exceção por meta (D-62): cards da meta 1 em Salobo (com texto próprio) e em VNL
    if (/SELECT gc\.ID_GOAL_CARD, gc\.ID_SITE, gc\.DS_EXCECAO, m\.NO_META/.test(sql)) return rs([{ ID_GOAL_CARD: 2, ID_SITE: 11, DS_EXCECAO: 'Só nesta meta', NO_META: 1, NM_TITULO: 'BU Working Capital' }, { ID_GOAL_CARD: 5, ID_SITE: 12, DS_EXCECAO: null, NO_META: 1, NM_TITULO: 'BU Working Capital' }]);
    // Níveis de aprovação do ciclo (D-53): um único nível, a Área reguladora das metas
    if (/SELECT na\.\*, \(SELECT COUNT/.test(sql)) return rs([{ ID_NIVEL_APROVACAO: 1, NO_NIVEL: 1, NM_AREA_APROVADORA: 'Área reguladora das metas', DS_NIVEIS_UNIDADE: null, SG_ATIVO: 'S', APROVADORES: 1, AGUARDANDO: 1, DECISOES: 0 }]);
    if (/SELECT na\.ID_NIVEL_APROVACAO, na\.NO_NIVEL, na\.NM_AREA_APROVADORA, et\./.test(sql)) return rs([{ ID_NIVEL_APROVACAO: 1, NO_NIVEL: 1, NM_AREA_APROVADORA: 'Área reguladora das metas', ID_CICLO_ETAPA: 3, NO_ORDEM_ET: 3, NM_ETAPA: '1st Approval | P&CI and COO', DT_INICIO_ET: new Date('2026-12-07T00:00:00Z'), DT_FIM_ET: new Date('2026-12-15T00:00:00Z'), TP_DECISAO: null }]);
    // Versão anterior, para o evento de submissão dizer o que mudou (03/12/2026)
    if (/SELECT TOP \(1\) DS_CAMPOS FROM PM\.AIP_GOAL_CARD_VERSAO/.test(sql)) return rs([{ DS_CAMPOS: JSON.stringify({ objective: 'antigo', formula: 'f' }) }]);
    if (/SELECT TOP \(1\) na\.ID_NIVEL_APROVACAO FROM/.test(sql)) return rs([{ ID_NIVEL_APROVACAO: 1 }]);
    if (/SELECT TOP \(1\) na\.ID_NIVEL_APROVACAO, na\.NM_AREA_APROVADORA/.test(sql)) return rs([]); // não há nível seguinte: a aprovação é final
    if (/SELECT ID_NIVEL_APROVACAO, NO_NIVEL FROM PM\.AIP_NIVEL_APROVACAO WHERE ID_CICLO/.test(sql)) return rs([{ ID_NIVEL_APROVACAO: 1, NO_NIVEL: 1 }]);
    if (/COUNT\(\*\) AS N/.test(sql)) return rs([{ ID_SITE: 11, N: 1 }]);
    if (/^SELECT \* FROM PM\.UNIDADE_ORGANIZACIONAL/.test(sql)) return rs(UNIDADES);
    if (/^SELECT ID_UNIDADE_ORGANIZACIONAL AS ID_SITE, NM_UNIDADE_ORGANIZACIONAL AS NM_SITE FROM PM\.UNIDADE_ORGANIZACIONAL$/.test(sql)) return rs(UNIDADES.map((u) => ({ ID_SITE: u.ID_UNIDADE_ORGANIZACIONAL, NM_SITE: u.NM_UNIDADE_ORGANIZACIONAL })));
    if (/^SELECT ID_UNIDADE_ORGANIZACIONAL AS ID FROM PM\.UNIDADE_ORGANIZACIONAL$/.test(sql)) return rs(UNIDADES.map((u) => ({ ID: u.ID_UNIDADE_ORGANIZACIONAL })));
    if (/WHERE ID_UNIDADE_PAI = @id$/.test(sql)) return rs(UNIDADES.filter((u) => u.ID_UNIDADE_PAI === p.id[1]).map((u) => ({ ID: u.ID_UNIDADE_ORGANIZACIONAL })));
    if (/ISNULL\(MAX\(NO_VERSAO\)/.test(sql)) return rs([{ N: 2 }]);
    if (/SELECT TOP \(1\) ID_VERSAO, NO_VERSAO/.test(sql)) return rs([{ ID_VERSAO: 2, NO_VERSAO: 2 }]);
    if (/SELECT ID_CICLO FROM PM\.AIP_CICLO WHERE SG_STATUS = 'S'/.test(sql)) return rs([]);
    if (/SELECT 1 AS X FROM PM\.AIP_CICLO WHERE NO_ANO = @ano/.test(sql)) return rs(p.ano[1] === 2027 ? [{ X: 1 }] : []);
    if (/SCOPE_IDENTITY/.test(sql)) return rs([{ ID: 999 }], [1, 1]);
    if (/SELECT ID_PAPEL/.test(sql)) return rs([{ ID_PAPEL: 1, CD_MATRICULA: 'C1', TP_GRUPO: 'ADMIN', ID_SITE: null, SG_ATIVO: 'S' }, { ID_PAPEL: 2, CD_MATRICULA: 'C2', TP_GRUPO: 'CONTRIBUIDOR', ID_SITE: 11, SG_ATIVO: 'S' }]);
    if (/SELECT ID_SITE FROM PM\.AIP_CICLO_SITE/.test(sql)) return rs([{ ID_SITE: 11 }, { ID_SITE: 12 }]);
    if (/SELECT m\.ID_META, m\.NO_META, cs\.ID_SITE, s\.NM_SITE/.test(sql)) return rs([{ ID_META: 101, NO_META: 1, ID_SITE: 13, NM_SITE: 'Sossego' }, { ID_META: 100, NO_META: 0, ID_SITE: 13, NM_SITE: 'Sossego' }]);
    if (/SELECT gc\.CD_GOAL_CARD, gc\.ID_SITE/.test(sql)) return rs([{ CD_GOAL_CARD: 'GC-SAL-01', ID_SITE: 11 }, { CD_GOAL_CARD: 'GC-SOL-01', ID_SITE: 99 }]);
    if (/^\s*(UPDATE|INSERT|DELETE|IF)/.test(sql)) return rs([], [1]);
    throw new Error('consulta sem resposta simulada: ' + sql.slice(0, 120));
  };
  const runQuery = async (s, p) => responder(s, p);
  const transacao = async (fn) => fn(runQuery);
  return { log, fonte: criarFonteBanco({ runQuery, transacao, env: {} }) };
}

test('banco: contexto pelo MDM (CI.KZN_MDM_HIERARQUIA), ciclo atual com etapa do dia e BUs ativas', async () => {
  const { fonte } = bancoSimulado([{ TP_GRUPO: 'CONTRIBUIDOR', NM_SITE: 'Salobo' }, { TP_GRUPO: 'APROVACAO', NM_SITE: null }]);
  const ctx = await fonte.contexto('ana@vale.com', HOJE);
  assert.strictEqual(ctx.quem, 'C1');
  assert.deepStrictEqual(ctx.papeis.map((p) => [p.papel, p.bu]), [['contribuidor', 'Salobo'], ['aprovador', null]]);
  assert.deepStrictEqual((await fonte.contexto('ninguem@vale.com', HOJE)).papeis, []);
  // Autopreenchimento: busca no MDM; sem NM_USUARIO, o nome sai do e-mail (nunca a matrícula)
  assert.deepStrictEqual((await fonte.buscarPessoas('Ana')).map((x) => x.nome), ['Ana Ribeiro']);
  assert.deepStrictEqual(await fonte.buscarPessoas('a'), []);
  // Cadastro de unidades: área e responsável da hierarquia N<nível> do MDM ("<área> - <nome>")
  assert.deepStrictEqual(await fonte.hierarquiaMdm(4, 'sos'), [{ texto: 'DIR, SOSSEGO OPS - VINICIUS MOREIRA ASSIS', area: 'DIR, SOSSEGO OPS', responsavel: 'VINICIUS MOREIRA ASSIS' }, { texto: 'SEM SEPARADOR', area: '', responsavel: 'SEM SEPARADOR' }]);
  assert.deepStrictEqual(await fonte.hierarquiaMdm(9), []);
  const nomes = await fonte.configuracao(HOJE);
  assert.ok(nomes.membros.every((m) => m.nome && m.nome !== m.matricula));
  const c = await fonte.ciclo(HOJE);
  assert.strictEqual(c.etapaAtual, 'proposta');
  assert.deepStrictEqual(c.bus, [{ sigla: 'Salobo', pais: 'Brasil', nivel: 4 }, { sigla: 'VNL', pais: 'Canadá', nivel: 4 }]);
  assert.strictEqual(c.etapas[3].fim, '2027-01-29');
});

test('banco: painel, Goal Card (rascunho/versões/comentários) e Versões no formato das telas', async () => {
  const { fonte } = bancoSimulado();
  const p = await fonte.painel(HOJE);
  assert.strictEqual(p.cards.length, 2);
  // Card recém-criado (sem rascunho salvo e sem versão): a lista mostra "—" no status; com ação na ficha ou versão, o status normal (D-49)
  assert.deepStrictEqual(p.cards.map((c) => !!c.semAlteracao), [true, false]);
  // Meta 0 = resultado consolidado (D-50): sem ficha própria; só vira Aprovado quando todas as metas da unidade estão aprovadas
  assert.strictEqual(p.cards[0].consolidado, true);
  assert.notStrictEqual(p.cards[0].estado, 'aprovado');
  assert.deepStrictEqual(p.cards[0].meta, { numero: 0, nivel: null, ordem: 0, titulo: "COO's Scorecard Result", tipo: 'formula', peso: 40, resultado: true });
  assert.strictEqual(p.cards[1].estado, 'em_aprovacao');
  assert.strictEqual(p.cards[1].desde, '2026-11-18');
  assert.strictEqual(p.cards[1].contribuidor, 'Bruno Costa');
  const gc = await fonte.goalCard('GC-SAL-01', HOJE);
  assert.strictEqual(gc.versao, 2);
  assert.deepStrictEqual(gc.secoes.area, { area: 'Diretoria Executiva', responsavel: 'Fernanda Lacerda' });
  assert.strictEqual(gc.secoes.exceptions.padrao, 'Força maior excluída.');
  // Texto próprio da meta (D-62) vale no lugar do padrão da unidade
  global.AIP_EXC_CARD = 'Só nesta meta';
  assert.strictEqual((await fonte.goalCard('GC-SAL-01', HOJE)).secoes.exceptions.padrao, 'Só nesta meta');
  global.AIP_EXC_CARD = null;
  assert.deepStrictEqual(gc.alteradasDesde, { versao: 1, secoes: ['formula'] });
  assert.strictEqual(gc.comentarios.length, 1);
  assert.strictEqual(gc.comentarios[0].respostas[0].autor, 'Bruno Costa');
  assert.deepStrictEqual(gc.editores, ['C2']);
  assert.strictEqual(await fonte.goalCard('GC-XXX-01', HOJE), null);
  const v = await fonte.versoes('GC-SAL-01', HOJE);
  assert.deepStrictEqual(v.versoes.map((x) => x.versao), [2, 1]);
  assert.deepStrictEqual(v.versoes[1].decisao.secoes, ['formula']);
  assert.strictEqual(v.versoes[1].decisao.tipo, 'devolver');
});

test('banco: desdobramento, Action Log e configuração', async () => {
  const { fonte } = bancoSimulado();
  const d = await fonte.desdobramento(HOJE);
  assert.strictEqual(d.parametros.pesoResultadoCoo, 40);
  assert.deepStrictEqual(d.scorecardCoo.map((m) => [m.id, m.peso]), [['2027_00', 75], ['2027_02', 25]]);
  assert.strictEqual(new Set(d.scorecardCoo.map((m) => m.id)).size, d.scorecardCoo.length); // ids únicos: o card do resultado do CEO não pode ter o código de uma meta do COO
  assert.deepStrictEqual(d.scorecardCoo[1].metasBu, [1]);
  assert.deepStrictEqual(d.metasBu[0].pesos, { Salobo: 60, VNL: 60 });
  const lg = await fonte.actionLog(HOJE);
  assert.deepStrictEqual(lg.eventos.map((e) => [e.tipo, e.versao]), [['submissao', 2], ['configuracao', null]]);
  assert.strictEqual(lg.eventos[0].quando, '2026-11-18T09:00:00'); // UTC → horário de Brasília
  const cf = await fonte.configuracao(HOJE);
  assert.deepStrictEqual(cf.niveis.map((n) => n.herdado), [0, 75, 40]);
  assert.deepStrictEqual(cf.membros.map((m) => [m.nome, m.grupo, m.bu]), [['Ana Ribeiro', 'admin', null], ['Bruno Costa', 'contribuidor', 'Salobo']]);
  // BUs = unidades de nível 4 com a participação no ciclo (área e responsável do ciclo); estrutura = os demais níveis
  assert.deepStrictEqual(cf.bus.map((b) => [b.sigla, b.pais, b.ativa, b.responsavel, b.cardsSubmetidos]), [['Salobo', 'Brasil', true, 'Fernanda Lacerda', 1], ['Sossego', 'Brasil', false, '', 0], ['VNL', 'Canadá', true, '', 0]]);
  assert.deepStrictEqual(cf.org.map((u) => [u.nome, u.nivel, u.pai]), [['Presidente', 1, null], ['CEO VBM', 2, 1], ['COO VBM', 3, 2], ['GG Mina', 5, 11]]);
  assert.strictEqual(cf.metasNivel.bu[0].origem, '2027_02');
  // A configuração do banco passa pela mesma validação do servidor (RN-16: BU = 40 herdados + 60)
  assert.deepStrictEqual(validarConfiguracao('metas', { metasNivel: cf.metasNivel }, cf).filter((e) => e.codigo === 'RN16' && e.nivel === 'bu'), []);
});

test('banco: gravações — submeter, decidir (ajustes viram comentários), grupos e novos Goal Cards', async () => {
  const { fonte, log } = bancoSimulado();
  const ctx = { quem: 'C1', nome: 'Ana Ribeiro', papeis: [{ papel: 'admin' }] };
  const gc = await fonte.goalCard('GC-SAL-01', HOJE);
  log.length = 0;
  assert.deepStrictEqual(await fonte.submeter({ ...gc, estado: 'em_revisao' }, CAMPOS, ctx), { estado: 'em_aprovacao', versao: 3 });
  assert.ok(log.some((x) => /INSERT PM\.AIP_GOAL_CARD_VERSAO/.test(x.sql) && x.p.motivo[1] === 'RESUBMISSAO'));
  log.length = 0;
  await fonte.decidir(gc, { decisao: 'devolver', comentario: 'Rever a régua', revisao: { ruler: 'ajustar', unit: 'ok' }, ajustes: { ruler: 'Mínimo perto da meta' } }, ctx);
  const ev = log.filter((x) => /INSERT PM\.AIP_EVENTO_LOG/.test(x.sql)).map((x) => [x.p.tipo[1], x.p.secao[1]]);
  assert.deepStrictEqual(ev, [['DECISAO', 'ruler'], ['COMENTARIO', 'ruler']]);
  log.length = 0;
  const base = await fonte.configuracao(HOJE);
  await fonte.salvarConfiguracao('grupos', { membros: [{ matricula: 'C1', grupo: 'admin', bu: null }, { matricula: 'C3', grupo: 'aprovacao', bu: null, nivel: 1 }] }, ctx, base);
  assert.ok(log.some((x) => /INSERT PM\.AIP_PAPEL/.test(x.sql) && x.p.mat[1] === 'C3' && x.p.grupo[1] === 'APROVACAO' && x.p.nivel[1] === 1));
  assert.ok(log.some((x) => /SG_ATIVO = 'N'/.test(x.sql) && x.p.id[1] === 2)); // C2 saiu do grupo
  log.length = 0;
  // Rascunho só com edição salva (D-52): ficha toda vazia grava DS_RASCUNHO nulo; com texto, grava
  log.length = 0;
  await fonte.salvarRascunho(gc, { objective: '', formula: ' ', unit: '', evidence: '', ruler: { min: '', meta: '', exc: '' }, exceptions: { bu: '' } }, 'C1', ctx);
  assert.strictEqual(log.find((x) => /UPDATE PM\.AIP_GOAL_CARD SET DS_RASCUNHO/.test(x.sql)).p.ds[1], null);
  assert.deepStrictEqual(log.filter((x) => /INSERT PM\.AIP_EVENTO_LOG/.test(x.sql)).map((x) => x.p.com[1]), ['limpou o rascunho (ficha vazia)']);
  log.length = 0;
  await fonte.salvarRascunho(gc, { objective: 'Meta X', ruler: {}, exceptions: {} }, 'C1', ctx);
  assert.ok(String(log.find((x) => /UPDATE PM\.AIP_GOAL_CARD SET DS_RASCUNHO/.test(x.sql)).p.ds[1]).includes('Meta X'));
  // Action Log (D-69): salvar o rascunho gera evento RASCUNHO
  const evR = log.filter((x) => /INSERT PM\.AIP_EVENTO_LOG/.test(x.sql)).map((x) => [x.p.tipo[1], x.p.com[1]]);
  assert.deepStrictEqual(evR, [['RASCUNHO', 'salvou o rascunho']]);
  // Unidades (D-40): Sossego entra no ciclo com área e responsável, VNL é excluída (sem histórico), Manitoba é nova
  const org = base.org, bu = (id) => base.bus.find((b) => b.id === id);
  await fonte.salvarConfiguracao('bus', { org, bus: [{ ...bu(11) }, { ...bu(13), ativa: true, area: 'Operações', responsavel: 'Ana Ribeiro' },
    { chave: 'n1', nome: 'Manitoba', sigla: 'Manitoba', nivel: 4, pai: 3, escopo: 'Canadá', ativa: true }] }, ctx, base);
  const cards = log.filter((x) => /INSERT PM\.AIP_GOAL_CARD \(/.test(x.sql)).map((x) => x.p.cd[1]);
  assert.deepStrictEqual(cards, ['GC-SOS-01', 'GC-SOS-00']); // código de 3 letras livre no ciclo
  assert.ok(log.some((x) => /DELETE FROM PM\.UNIDADE_ORGANIZACIONAL/.test(x.sql) && x.p.id[1] === 12)); // VNL excluída
  assert.ok(log.some((x) => /INSERT PM\.AIP_CICLO_SITE/.test(x.sql) && x.p.site[1] === 13 && x.p.area[1] === 'Operações' && x.p.resp[1] === 'Ana Ribeiro'));
  assert.ok(log.some((x) => /INSERT PM\.UNIDADE_ORGANIZACIONAL/.test(x.sql) && x.p.nome[1] === 'Manitoba' && x.p.pai[1] === 3));
  // Nível 5 no desdobramento (D-43): metas N5 com peso por unidade e a meta 0 com os pontos herdados
  log.length = 0;
  await fonte.salvarConfiguracao('metas', { metasNivel: { ...base.metasNivel, n5: [{ numero: 1, titulo: 'Meta GG', tipo: 'formula', polaridade: 'maior', pesos: { 'GG Mina': 30 } }] },
    niveis: base.niveis.concat({ id: 'n5', nome: 'Nível 5', total: 100, herdado: 70, ativo: true, fixo: false }), bus: base.bus, org }, ctx, base);
  assert.ok(log.some((x) => /INSERT PM\.AIP_META \(/.test(x.sql) && x.p.nivel && x.p.nivel[1] === 'N5' && x.p.peso[1] === null));
  assert.ok(log.some((x) => /INSERT PM\.AIP_META_PESO/.test(x.sql) && x.p.site[1] === 21 && x.p.peso[1] === 30));
  assert.ok(log.some((x) => /CD_NIVEL = @nivel AND NO_META = 0/.test(x.sql) && x.p.nivel[1] === 'N5' && x.p.peso[1] === 70));
  // CEO e COO entram e saem do ciclo como as BUs (D-66); o Presidente não tem Goal Card e o servidor ignora o campo
  log.length = 0;
  await fonte.salvarConfiguracao('bus', { org: org.map((u) => (u.nivel === 2 ? { ...u, ativa: false } : u.nivel === 3 ? { ...u, ativa: true } : { ...u, ativa: u.nivel === 1 ? false : undefined })), bus: base.bus }, ctx, base);
  const part = log.filter((x) => /AIP_CICLO_SITE/.test(x.sql) && x.p.ativa && x.p.site && org.some((u) => u.id === x.p.site[1])).map((x) => [x.p.site[1], x.p.ativa[1]]);
  assert.deepStrictEqual(part, [[2, 'N'], [3, 'S']]);
  // Unidade com Goal Card submetido não pode ser excluída
  const r = await fonte.salvarConfiguracao('bus', { org, bus: [bu(13), bu(12)] }, ctx, base);
  assert.strictEqual(r.erros[0].codigo, 'VINCULO');
  // Novo ciclo: ano e datas escolhidos na tela (a 2ª etapa começa no fim da 1ª); ano que já tem ciclo é recusado
  log.length = 0;
  await fonte.acaoCiclo('novo', 2030, ctx, [{ inicio: '2026-12-01', fim: '2026-12-10' }, { inicio: null, fim: '2026-12-20' }, { inicio: null, fim: '2027-01-10' }, { inicio: null, fim: '2027-01-20' }]);
  const ins = log.find((x) => /INSERT PM\.AIP_CICLO \(NO_ANO/.test(x.sql));
  assert.deepStrictEqual([ins.p.ano[1], ins.p.nome[1]], [2030, 'AIP 2030']);
  const dts = log.filter((x) => /UPDATE PM\.AIP_CICLO_ETAPA SET DT_INICIO/.test(x.sql)).map((x) => [x.p.no[1], x.p.ini[1], x.p.fim[1]]);
  assert.deepStrictEqual([dts[1], dts[3]], [[2, '2026-12-10', '2026-12-20'], [4, '2027-01-10', '2027-01-20']]);
  assert.ok(log.some((x) => /INSERT PM\.AIP_CICLO_ETAPA/.test(x.sql))); // nomes e ordem copiados do ciclo anterior
  // Sem etapas (pop-up só com o ano): janelas em branco, escolhidas depois na aba Ciclo
  log.length = 0;
  await fonte.acaoCiclo('novo', 2031, ctx);
  assert.ok(log.some((x) => /INSERT PM\.AIP_CICLO_ETAPA/.test(x.sql)) && !log.some((x) => /UPDATE PM\.AIP_CICLO_ETAPA SET DT_INICIO/.test(x.sql)));
  await assert.rejects(fonte.acaoCiclo('novo', 2027, ctx), /Já existe o ciclo AIP 2027/);
});

test('banco: a própria aplicação enfileira a notificação (D-79), na mesma transação do evento', async () => {
  const { fonte, log } = bancoSimulado();
  const ctx = { quem: 'C1', nome: 'Ana Ribeiro', papeis: [{ papel: 'admin' }] };
  const gc = await fonte.goalCard('GC-SAL-01', HOJE);

  // Submissão notifica: o INSERT na fila sai logo depois do evento, com o ID dele.
  log.length = 0;
  await fonte.submeter({ ...gc, estado: 'em_revisao' }, CAMPOS, ctx);
  const i = log.findIndex((x) => /INSERT PM\.AIP_EVENTO_LOG/.test(x.sql));
  const j = log.findIndex((x) => /INSERT PM\.AIP_NOTIFICACAO/.test(x.sql));
  assert.ok(i >= 0 && j > i, 'a fila é escrita depois do evento');
  assert.ok(/TP_CANAL/.test(log[j].sql) && /'TEAMS'/.test(log[j].sql));

  // Comentário não notifica: a fila só olha submissão, decisão e eventos de ciclo.
  log.length = 0;
  await fonte.comentar(gc, 'ruler', 'Ficou claro assim?', ctx);
  assert.ok(log.some((x) => /INSERT PM\.AIP_EVENTO_LOG/.test(x.sql)));
  assert.ok(!log.some((x) => /INSERT PM\.AIP_NOTIFICACAO/.test(x.sql)));
});

test('banco: etapas da jornada (D-55) — leitura com nomes em dois idiomas e gravação com etapa acrescentada', async () => {
  const { fonte, log } = bancoSimulado();
  const ctx = { quem: 'C1', nome: 'Ana Ribeiro', papeis: [{ papel: 'admin' }] };
  const base = await fonte.configuracao(HOJE);
  assert.deepStrictEqual(base.ciclo.etapas.map((e) => [e.id, e.nome, e.nomeEn, e.fixa]).slice(0, 2), [['desdobramento', 'Desdobramento COO', 'COO cascade', true], ['proposta', "Propostas BU's", 'BU proposals', true]]);
  // Unidades da estrutura levam os mesmos números das BUs (D-64): cards submetidos e se estão no ciclo
  assert.ok(base.org.length && base.org.every((u) => typeof u.cardsSubmetidos === 'number' && typeof u.noCiclo === 'boolean'));
  // Renomeia a 1ª e acrescenta a 5ª: as 4 de origem mantêm o código, a nova ganha e5
  log.length = 0;
  const et = base.ciclo.etapas.map((e) => ({ id: e.id, nome: e.nome, nomeEn: e.nomeEn, inicio: e.inicio, fim: e.fim }));
  et[0].nome = 'Cascata COO'; et[0].nomeEn = 'COO cascading';
  et.push({ id: 'e5', nome: 'Revisão final', nomeEn: 'Final review', inicio: null, fim: '2027-02-12' });
  await fonte.salvarConfiguracao('ciclo', { ano: 2027, nome: 'AIP 2027', etapas: et }, ctx, base);
  const gr = log.filter((x) => /AIP_CICLO_ETAPA/.test(x.sql) && x.p.no && x.p.nome).map((x) => [x.p.no[1], x.p.cd[1], x.p.nome[1], x.p.en[1], x.p.ini[1]]);
  assert.deepStrictEqual([gr[0], gr[4]], [[1, 'desdobramento', 'Cascata COO', 'COO cascading', '2026-11-02'], [5, 'e5', 'Revisão final', 'Final review', '2027-01-29']]);
});

test('router com a fonte do banco: sem identidade 401; sem ciclo 409; respostas sem exemplo', async () => {
  const { fonte } = bancoSimulado();
  const express = require('express');
  const app = express();
  app.use('/api', criarAipGoalsRouter({ dados: fonte, agora: () => HOJE }));
  const s = await new Promise((ok) => { const x = app.listen(0, () => ok(x)); });
  const url = `http://127.0.0.1:${s.address().port}/api`;
  try {
    assert.strictEqual((await fetch(url + '/inicio')).status, 401);
    const r = await (await fetch(url + '/inicio', { headers: { 'X-Forwarded-Email': 'ana@vale.com' } })).json();
    assert.strictEqual(r.exemplo, false);
    assert.strictEqual(r.ciclo.nome, 'AIP 2027');
    const cf = await fetch(url + '/configuracao', { headers: { 'X-Forwarded-Email': 'ana@vale.com' } });
    assert.strictEqual(cf.status, 200);
    const j = await cf.json();
    assert.ok(!Object.keys(j).some((k) => k.startsWith('_')), 'campos internos não saem');
  } finally { s.close(); }
  const vazio = criarAipGoalsRouter({ dados: { ...fonte, painel: async () => null }, agora: () => HOJE });
  const app2 = express(); app2.use('/api', vazio);
  const s2 = await new Promise((ok) => { const x = app2.listen(0, () => ok(x)); });
  try {
    const r = await fetch(`http://127.0.0.1:${s2.address().port}/api/metas`, { headers: { 'X-Forwarded-Email': 'ana@vale.com' } });
    assert.strictEqual(r.status, 409);
    assert.strictEqual((await r.json()).codigo, 'SEM_CICLO');
  } finally { s2.close(); }
});

test('banco: níveis de aprovação por ciclo (D-53) — leitura, gravação e decisão no nível do card', async () => {
  const { fonte, log } = bancoSimulado();
  const ctx = { quem: 'C1', nome: 'Ana Ribeiro', papeis: [{ papel: 'admin' }] };
  const base = await fonte.configuracao(HOJE);
  assert.deepStrictEqual(base.niveisAprov.map((n) => [n.no, n.nome, n.unidades, n.ativo, n.aprovadores, n.aguardando]), [[1, 'Área reguladora das metas', null, true, 1, 1]]);
  // O Goal Card em aprovação mostra o nível em que aguarda e um passo por nível do fluxo
  const gc = await fonte.goalCard('GC-SAL-01', HOJE);
  assert.deepStrictEqual([gc.nivelAprov.no, gc.nivelAprov.nome], [1, 'Área reguladora das metas']);
  assert.strictEqual(gc.niveisAprov.length, 1);
  // Exceções (aba Administração): só as BUs (nível 4) vão e voltam; CEO, COO e unidades abaixo da BU, que também têm Goal Card, ficam de fora e não derrubam a validação
  const nomesExc = Object.keys(base.excecoes.bus);
  assert.ok(nomesExc.length && nomesExc.every((n) => base.bus.some((b) => b.sigla === n)));
  assert.deepStrictEqual(validarConfiguracao('excecoes', base.excecoes, base), []);
  // Exceção por meta (D-62): os cards vêm com o texto próprio; só o que mudou é gravado no card
  assert.deepStrictEqual(base.excecoes.cards.map((k) => [k.id, k.sigla, k.numero, k.texto]), [[2, 'Salobo', 1, 'Só nesta meta'], [5, 'VNL', 1, '']]);
  log.length = 0;
  const exc = JSON.parse(JSON.stringify(base.excecoes)); exc.cards[1].texto = 'Texto da meta 1 em VNL';
  assert.deepStrictEqual(validarConfiguracao('excecoes', exc, base), []);
  assert.ok(validarConfiguracao('excecoes', { bus: {}, cards: [{ id: 999, texto: 'x' }] }, base).some((e) => e.codigo === 'CARD')); // card de fora do ciclo
  await fonte.salvarConfiguracao('excecoes', exc, ctx, base);
  const upCards = log.filter((x) => /SET gc\.DS_EXCECAO = @txt/.test(x.sql)).map((x) => [x.p.id[1], x.p.txt[1]]);
  assert.deepStrictEqual(upCards, [[5, 'Texto da meta 1 em VNL']]);
  // Gravar níveis: o nível 1 é atualizado e o 2 entra, limitado às BUs (unidade nível 4)
  log.length = 0;
  await fonte.salvarConfiguracao('niveis', { niveis: [{ no: 1, nome: 'Área reguladora das metas', unidades: null, ativo: true }, { no: 2, nome: 'Diretor COO', unidades: [4], ativo: true }] }, ctx, base);
  const gravados = log.filter((x) => /AIP_NIVEL_APROVACAO/.test(x.sql) && x.p.no).map((x) => [x.p.no[1], x.p.nome[1], x.p.un[1]]);
  assert.deepStrictEqual(gravados, [[1, 'Área reguladora das metas', null], [2, 'Diretor COO', '4']]);
  // Correção antes da decisão do 1º nível (D-61): nova versão (RESUBMISSAO), o card continua em aprovação no 1º nível
  log.length = 0;
  assert.deepStrictEqual(await fonte.submeter(gc, CAMPOS, ctx), { estado: 'em_aprovacao', versao: 3 });
  const up = log.find((x) => /UPDATE PM\.AIP_GOAL_CARD SET TP_ESTADO = 'EM_APROVACAO'/.test(x.sql));
  assert.deepStrictEqual([up.p.corr[1], up.p.atual[1], up.p.nivel[1]], [1, 1, 1]);
  assert.ok(log.some((x) => /INSERT PM\.AIP_GOAL_CARD_VERSAO/.test(x.sql) && x.p.motivo[1] === 'RESUBMISSAO'));
  // Aprovar no último nível fecha a versão (aprovada) e libera o card do nível
  log.length = 0;
  const r = await fonte.decidir(gc, { decisao: 'aprovar' }, ctx);
  assert.strictEqual(r.estado, 'aprovado');
  assert.ok(log.some((x) => /INSERT PM\.AIP_DECISAO_NIVEL/.test(x.sql) && x.p.dec[1] === 'APROVADO' && x.p.nivel[1] === 1));
  assert.ok(log.some((x) => /SET TP_DECISAO = @dec/.test(x.sql) && x.p.dec[1] === 'APROVADO')); // última decisão: versão oficial
});

test('banco: marca do que mudou para atualizar as telas dos outros usuários (D-68)', async () => {
  const { fonte } = bancoSimulado();
  assert.strictEqual(await fonte.sinal(), '2026-12-02T10:00:00|77|3|40');
});

test('banco: dados do fluxo de aprovação — níveis, versões, decisões por nível e rascunhos (D-74)', async () => {
  const { fonte } = bancoSimulado();
  const f = await fonte.fluxoAprovacao(HOJE);
  assert.deepStrictEqual(f.niveis.map((n) => [n.no, n.nome]), [[1, 'Área reguladora das metas']]);
  assert.deepStrictEqual(f.versoes.map((v) => [v.card, v.no, v.motivo]), [['GC-SAL-01', 1, 'submissao'], ['GC-SAL-01', 2, 'resubmissao']]);
  assert.deepStrictEqual(f.decisoes.map((d) => [d.versao, d.nivel.no, d.decisao, d.comentario]), [[1, 1, 'devolvido', 'Ajustar a fórmula']]);
  assert.strictEqual(f.rascunhos[0].card, 'GC-SAL-01');
});

test('banco: etapa atual = primeira janela que contém hoje (mesma regra da Administração), mesmo com janelas começando no mesmo dia', async () => {
  const copia = ETAPAS.map((e) => ({ ...e }));
  try {
    const dia = (s) => new Date(`${s}T10:00:00`);
    const set = (i, ini, fim) => { ETAPAS[i].DT_INICIO = new Date(`${ini}T00:00:00Z`); ETAPAS[i].DT_FIM = new Date(`${fim}T00:00:00Z`); };
    set(0, '2026-11-30', '2026-12-04'); set(1, '2026-12-07', '2026-12-11'); set(2, '2026-12-07', '2026-12-15'); set(3, '2026-12-17', '2027-02-19');
    const { fonte } = bancoSimulado();
    assert.strictEqual((await fonte.ciclo(dia('2026-12-07'))).etapaAtual, ETAPAS[1].CD_ETAPA); // Proposal e 1ª aprovação começam juntas: vale a primeira
    assert.strictEqual((await fonte.ciclo(dia('2026-12-14'))).etapaAtual, ETAPAS[2].CD_ETAPA);
    assert.strictEqual((await fonte.ciclo(dia('2026-12-16'))).etapaAtual, ETAPAS[2].CD_ETAPA); // entre janelas: a última que já começou
  } finally { ETAPAS.forEach((e, i) => Object.assign(e, copia[i])); }
});

test('banco: ordem das metas (D-79) grava NO_ORDEM 1..n na ordem pedida e recusa lista que não é a do nível', async () => {
  const { fonte, log } = bancoSimulado();
  const ctx = { quem: 'C1', idCiclo: 7 };
  assert.deepStrictEqual(await fonte.ordenarMetas('BU', [3, 1, 2], ctx), { ok: true });
  const ups = log.filter((x) => /UPDATE PM\.AIP_META SET NO_ORDEM/.test(x.sql)).map((x) => [x.p.no[1], x.p.ordem[1], x.p.nivel[1]]);
  assert.deepStrictEqual(ups, [[3, 1, 'BU'], [1, 2, 'BU'], [2, 3, 'BU']]);
  assert.ok(log.some((x) => /INSERT PM\.AIP_EVENTO_LOG/.test(x.sql) && x.p.secao && x.p.secao[1] === 'metas'));
  assert.deepStrictEqual(await fonte.ordenarMetas('BU', [1, 2], ctx), { erro: 'METAS' });
  assert.deepStrictEqual(await fonte.ordenarMetas('BU', [1, 2, 4], ctx), { erro: 'METAS' });
});
