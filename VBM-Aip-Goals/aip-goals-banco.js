/**
 * AIP Goals — leitura e gravação no Azure SQL (schema PM, database/001_pm_criar_tabelas.sql).
 *
 * Devolve os MESMOS formatos que as telas já usam (ciclo, cards, Goal Card, versões, Action Log, configuração),
 * para o router (aip-goals-api.js) não mudar de regra conforme a fonte.
 *
 * Dependências injetadas:
 *   runQuery(sql, params)      consulta no banco do AIP (AIPGOALS_AZURE_SQL_DATABASE)
 *   transacao(fn)              fn(q) com q(sql, params) dentro de uma transação; commit no fim, rollback no erro
 * Parâmetros sempre como { nome: [tipoMssql, valor] }: nada da requisição é concatenado na SQL.
 *
 * Pessoas: o AIP guarda só a matrícula; nome, e-mail, cargo, estado e cidade vêm do MDM (CI.KZN_MDM_HIERARQUIA, a
 * mesma tabela do Kaizen), no banco do AIP. É por ele também que o e-mail do login vira matrícula.
 */
const sql = require('mssql');

const TAG = '[aip-goals]';
const DIAS_PARADO = 3;
const PESO_TOTAL = 100;
// Etapas de origem da jornada (D-55): mudam só de nome e não saem; o administrador acrescenta outras (até 8)
const ETAPAS_FIXAS = ['desdobramento', 'proposta', 'calibracao', 'oficial'];
// Atividade da janela (D-75): 'nivel3' → { atividade: 'nivel', nivel: 3 }; em branco → {} (a API aplica o padrão da etapa de origem)
function atividadeDe(cd) {
  const v = String(cd || '').trim();
  if (!v) return {};
  const m = /^nivel([1-9])$/.exec(v);
  return m ? { atividade: 'nivel', nivel: Number(m[1]) } : { atividade: v, nivel: null };
}
const codigoAtividade = (e) => (e.atividade === 'nivel' && e.nivel ? `nivel${Number(e.nivel)}` : ['cascata', 'proposta', 'nenhuma'].includes(e.atividade) ? e.atividade : null);
const ESTADO_DE = { RASCUNHO: 'rascunho', EM_APROVACAO: 'em_aprovacao', EM_REVISAO: 'em_revisao', APROVADO: 'aprovado' };
const GRUPO_DE = { CONTRIBUIDOR: 'contribuidor', APROVACAO: 'aprovacao', ADMIN: 'admin' };
const GRUPO_PARA = { contribuidor: 'CONTRIBUIDOR', aprovacao: 'APROVACAO', admin: 'ADMIN' };
const PAPEL_DE = { CONTRIBUIDOR: 'contribuidor', APROVACAO: 'aprovador', ADMIN: 'admin' };
const TITULO_RESULTADO = "COO's Scorecard Result";
const TTL = 10 * 60 * 1000;

const P = {
  int: (v) => [sql.Int, v == null ? null : Number(v)],
  sm: (v) => [sql.SmallInt, v == null ? null : Number(v)],
  dec: (v) => [sql.Decimal(6, 2), v == null ? null : Number(v)],
  vc: (v, n = 20) => [sql.VarChar(n), v == null ? null : String(v)],
  nv: (v, n = 4000) => [sql.NVarChar(n), v == null ? null : String(v)],
  max: (v) => [sql.NVarChar(sql.MAX), v == null ? null : String(v)],
  dt: (v) => [sql.Date, v == null ? null : v],
};
const json = (t, padrao = null) => { if (t == null || t === '') return padrao; try { return JSON.parse(t); } catch (e) { return padrao; } };
const pad2 = (n) => String(n).padStart(2, '0');
const isoData = (d) => (d instanceof Date ? `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}` : d ? String(d).slice(0, 10) : null);
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const IDENT = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/;
// Matrícula: numérica sem zeros à esquerda ('01181222' = '1181222'); com letra, em maiúsculas (como no Kaizen)
const chaveMat = (m) => { const t = String(m == null ? '' : m).trim(); return /^\d+$/.test(t) ? String(BigInt(t)) : t.toUpperCase(); };
// Igualdade de matrícula no SQL sem erro de conversão (TRY_CAST) e ignorando zeros à esquerda
const MAT_IGUAL = (a, b) => `(TRY_CAST(${a} AS BIGINT) = TRY_CAST(${b} AS BIGINT) OR CAST(${a} AS VARCHAR(30)) = CAST(${b} AS VARCHAR(30)))`;

function criarFonteBanco({ runQuery, transacao, env = process.env } = {}) {
  if (typeof runQuery !== 'function' || typeof transacao !== 'function') throw new Error('criarFonteBanco: runQuery e transacao são obrigatórios');
  // Unidades organizacionais (D-40): PM.UNIDADE_ORGANIZACIONAL no lugar da IBP.SITES. A tabela derivada mantém os nomes que as
  // consultas usam (ID_SITE, NM_SITE e NM_PAIS = escopo de atuação); BU = unidade de nível 4.
  const NIVEL_BU = 4;
  // Nível de aprovação vale para o nível da unidade? (DS_NIVEIS_UNIDADE vazio = todos) (D-53)
  const NIVEL_APLICA = (a, un) => `(${a}.DS_NIVEIS_UNIDADE IS NULL OR ',' + ${a}.DS_NIVEIS_UNIDADE + ',' LIKE '%,' + CAST(${un} AS VARCHAR(3)) + ',%')`;

  /* A JANELA do ciclo manda no fluxo de aprovação (03/12/2026).
   *
   * Antes, a ordem e a existência dos níveis saíam de AIP_NIVEL_APROVACAO
   * (NO_NIVEL + SG_ATIVO). Agora saem das etapas cadastradas em
   * Administração > Ciclo: cada etapa cuja atividade é 'nivel<N>' é a janela
   * daquele nível. Nível sem janela não entra no fluxo, e a ordem é a das
   * janelas (NO_ORDEM) — é o calendário do ciclo que decide quem aprova antes
   * de quem, não a numeração do cadastro de níveis. */
  const JUNTA_JANELA = (a) => `JOIN PM.AIP_CICLO_ETAPA et ON et.ID_CICLO = ${a}.ID_CICLO
      AND et.CD_ATIVIDADE = 'nivel' + CAST(${a}.NO_NIVEL AS VARCHAR(2))`;
  const CAMPOS_JANELA = 'et.ID_CICLO_ETAPA, et.NO_ORDEM AS NO_ORDEM_ET, et.NM_ETAPA, et.DT_INICIO AS DT_INICIO_ET, et.DT_FIM AS DT_FIM_ET';
  /** Ordem da janela de um nível, para comparar "vem antes/depois". */
  const ORDEM_DA_JANELA = `(SELECT e2.NO_ORDEM FROM PM.AIP_CICLO_ETAPA e2
      WHERE e2.ID_CICLO = @ciclo AND e2.CD_ATIVIDADE = 'nivel' + CAST(@no AS VARCHAR(2)))`;
  /** A janela, como a tela a mostra: Goal Card e timeline usam ela no lugar do nível. */
  const janelaDe = (r) => (r && r.ID_CICLO_ETAPA ? { id: r.ID_CICLO_ETAPA, ordem: r.NO_ORDEM_ET, nome: String(r.NM_ETAPA || '').trim() || null, ini: isoDia(r.DT_INICIO_ET), fim: isoDia(r.DT_FIM_ET) } : null);
  const SITES = `(SELECT ID_UNIDADE_ORGANIZACIONAL AS ID_SITE, NM_UNIDADE_ORGANIZACIONAL AS NM_SITE, NM_ESCOPO_ATUACAO AS NM_PAIS,
    NO_NIVEL_HIERARQUIA, ID_UNIDADE_PAI, NM_AREA, NM_RESPONSAVEL_AREA FROM PM.UNIDADE_ORGANIZACIONAL)`;
  // Card que prende a BU no ciclo (contagem "Cards submetidos" e trava do Excluir): já submetido, de meta ativa e com peso
  // nesta BU. Card de meta removida, sem peso no site ou da meta nº 0 (resultado do COO, pontos herdados) não prende.
  const CARD_AMARRADO = `EXISTS (SELECT 1 FROM PM.AIP_GOAL_CARD_VERSAO v WHERE v.ID_GOAL_CARD = gc.ID_GOAL_CARD) AND m.SG_ATIVA = 'S'
    AND EXISTS (SELECT 1 FROM PM.AIP_META_PESO mp WHERE mp.ID_META = gc.ID_META AND mp.ID_SITE = gc.ID_SITE AND mp.VL_PESO > 0)`;
  // Ordem de apresentação em toda a aplicação (D-48): sites do Brasil, do Canadá, Reino Unido, Ásia, P&CI e Corporate Affairs
  const RANK_ESCOPO = { 'brasil': 1, 'canada': 2, 'reino unido': 3, 'uk': 3, 'asia': 4, 'jpn': 4, 'corporativo': 5, 'corporate': 5 };
  const rankUn = (nome, escopo) => { const n = semAcento(nome).toLowerCase(), e = semAcento(escopo).toLowerCase().trim();
    if (/p&ci|p & ci/.test(n)) return 50; if (/corporate affairs|corp affairs/.test(n)) return 60;
    // Dentro do escopo: Brasil = Salobo, Sossego, Onça Puma; Canadá = Ontario, VNL; as demais, por nome
    const sub = ['salobo', 'sossego', 'onca puma', 'ontario', 'vnl'].findIndex((k) => n.startsWith(k)) + 1;
    return (RANK_ESCOPO[e] || 4) * 10 + (sub ? (sub > 3 ? sub - 3 : sub) : 5); };
  const ordemUn = (a, b) => rankUn(a.nome, a.escopo) - rankUn(b.nome, b.escopo) || String(a.nome).localeCompare(String(b.nome));
  const chaveSite = (t) => semAcento(t).toLowerCase().replace(/\s+/g, ' ').trim();
  const NOME_SITE = (a) => `${a}.NM_SITE`;
  const FUSO = env.AIPGOALS_FUSO || 'America/Sao_Paulo';
  const fmtHora = new Intl.DateTimeFormat('sv-SE', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  // DATETIME2 do Azure SQL é UTC (SYSDATETIME): mostra no fuso da operação
  const isoHora = (d) => (d instanceof Date ? fmtHora.format(d).replace(' ', 'T') : d ? String(d) : null);
  const isoDia = (d) => (d instanceof Date ? isoHora(d).slice(0, 10) : isoData(d));

  // ── Pessoas (MDM: CI.KZN_MDM_HIERARQUIA, a mesma tabela do Kaizen, no banco do AIP) ──
  const MDM = String(env.AIPGOALS_MDM_TABELA || 'CI.KZN_MDM_HIERARQUIA');
  if (MDM.split('.').length !== 2 || !MDM.split('.').every((x) => IDENT.test(x))) throw new Error(`AIPGOALS_MDM_TABELA inválida: ${MDM}`);
  // Nome: NM_USUARIO; vazio, sai do e-mail (nome.sobrenome@vale.com → Nome Sobrenome), como no Kaizen
  const SEL_PESSOA = `LTRIM(RTRIM(CAST(CD_MATRICULA AS VARCHAR(20)))) AS MATRICULA, NM_USUARIO AS NOME, CD_EMAIL AS EMAIL, NM_POSICAO AS CARGO, NM_ESTADO AS ESTADO, NM_CIDADE AS CIDADE`;
  const nomeDoEmail = (e) => String(e || '').split('@')[0].split(/[._]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  const pessoaDe = (l) => ({ matricula: l.MATRICULA, nome: (l.NOME && String(l.NOME).trim()) || nomeDoEmail(l.EMAIL) || l.MATRICULA,
    email: l.EMAIL ? String(l.EMAIL).trim().toLowerCase() : '', cargo: l.CARGO ? String(l.CARGO).trim() : '', estado: l.ESTADO ? String(l.ESTADO).trim() : '', cidade: l.CIDADE ? String(l.CIDADE).trim() : '' });
  const cachePessoa = new Map(); // matrícula → { p, em }
  const cacheEmail = new Map();  // e-mail → { p, em }

  async function usuarioPorEmail(email) {
    const e = cacheEmail.get(email);
    if (e && Date.now() - e.em < TTL) return e.p;
    // Ativos primeiro; entre os tipos, o de menor ID (Vale antes de terceiro), como no Kaizen
    const r = await runQuery(`SELECT TOP (1) ${SEL_PESSOA} FROM ${MDM} WHERE CD_EMAIL = @email AND CD_MATRICULA IS NOT NULL
      ORDER BY CASE WHEN SG_ATIVO = 'A' THEN 0 ELSE 1 END, ID_TIPO_USUARIO`, { email: [sql.NVarChar(255), email] });
    const p = r.recordset[0] ? pessoaDe(r.recordset[0]) : null;
    if (p) { cacheEmail.set(email, { p, em: Date.now() }); cachePessoa.set(chaveMat(p.matricula), { p, em: Date.now() }); }
    return p;
  }
  async function pessoas(matriculas) {
    const mapa = new Map();
    const faltam = [...new Set(matriculas.filter(Boolean).map(chaveMat))].filter((m) => {
      const x = cachePessoa.get(m);
      if (x && Date.now() - x.em < TTL) { mapa.set(m, x.p); return false; }
      return true;
    });
    for (let i = 0; i < faltam.length; i += 400) {
      const parte = faltam.slice(i, i + 400), params = {};
      const num = parte.filter((m) => /^\d+$/.test(m)), txt = parte.filter((m) => !/^\d+$/.test(m));
      num.forEach((m, k) => { params['n' + k] = [sql.BigInt, m]; });
      txt.forEach((m, k) => { params['t' + k] = P.vc(m, 30); });
      const cond = [num.length ? `TRY_CAST(CD_MATRICULA AS BIGINT) IN (${num.map((m, k) => '@n' + k).join(', ')})` : null,
        txt.length ? `UPPER(LTRIM(RTRIM(CAST(CD_MATRICULA AS VARCHAR(30))))) IN (${txt.map((m, k) => '@t' + k).join(', ')})` : null].filter(Boolean).join(' OR ');
      try {
        const r = await runQuery(`SELECT ${SEL_PESSOA} FROM ${MDM} WHERE ${cond}
          ORDER BY CASE WHEN SG_ATIVO = 'A' THEN 1 ELSE 0 END, ID_TIPO_USUARIO DESC`, params);
        // Ordem crescente de preferência: a última linha de cada matrícula (ativa, menor tipo) é a que fica
        r.recordset.forEach((l) => { const p = pessoaDe(l), k = chaveMat(p.matricula); mapa.set(k, p); cachePessoa.set(k, { p, em: Date.now() }); });
      } catch (err) {
        console.error(`${TAG} nomes do MDM (${MDM}):`, err.message);
      }
    }
    return mapa;
  }
  const nomeDe = (mapa, m) => (m ? ((mapa.get(chaveMat(m)) || {}).nome || String(m)) : null);
  // Busca para o autopreenchimento (Novo usuário, diretor da BU): nome (começo de qualquer palavra), e-mail ou matrícula
  // Hierarquia do MDM para o cadastro de unidades (D-41): valores distintos de NM_HIERARQUIA_N<nível> (1 a 8), no formato
  // "<área> - <nome>" (ex.: "DIR, SOSSEGO OPS - VINICIUS MOREIRA ASSIS"): a área é o que vem antes do último " - ", o nome depois
  async function hierarquiaMdm(nivel, termo) {
    const n = Number(nivel);
    if (!Number.isInteger(n) || n < 1 || n > 8) return [];
    const col = `NM_HIERARQUIA_N${n}`, t = String(termo || '').trim().replace(/[%_[\]]/g, '');
    const r = await runQuery(`SELECT DISTINCT TOP (60) LTRIM(RTRIM(${col})) AS T FROM ${MDM}
      WHERE ${col} IS NOT NULL AND UPPER(LTRIM(RTRIM(${col}))) NOT IN ('', 'NULL', 'N.A', 'N/A', 'NA')${t ? ` AND ${col} LIKE @q` : ''}
      ORDER BY T`, t ? { q: [sql.NVarChar(255), '%' + t + '%'] } : {});
    return r.recordset.map((l) => {
      const texto = String(l.T), k = texto.lastIndexOf(' - ');
      return { texto, area: k > 0 ? texto.slice(0, k).trim() : '', responsavel: k > 0 ? texto.slice(k + 3).trim() : texto };
    });
  }
  async function buscarPessoas(termo) {
    const t = String(termo || '').trim().replace(/[%_[\]]/g, '');
    if (t.length < 2) return [];
    const r = await runQuery(`SELECT TOP (20) ${SEL_PESSOA} FROM ${MDM}
      WHERE SG_ATIVO = 'A' AND CD_MATRICULA IS NOT NULL
        AND (NM_USUARIO LIKE @ini OR NM_USUARIO LIKE @palavra OR CD_EMAIL LIKE @ini OR CAST(CD_MATRICULA AS VARCHAR(20)) LIKE @ini)
      ORDER BY CASE WHEN NM_USUARIO LIKE @ini THEN 0 ELSE 1 END, NM_USUARIO`,
    { ini: [sql.NVarChar(255), t + '%'], palavra: [sql.NVarChar(255), '% ' + t + '%'] });
    const vistos = new Set();
    return r.recordset.map(pessoaDe).filter((p) => !vistos.has(p.matricula) && vistos.add(p.matricula));
  }


  // ── Ciclo e sites ──
  async function cicloAtualLinha(q = runQuery) {
    // O aberto; sem aberto, o mais recente (a Administração precisa dele para reabrir ou abrir o próximo)
    const r = await q("SELECT TOP (1) * FROM PM.AIP_CICLO ORDER BY CASE WHEN SG_STATUS = 'S' THEN 0 ELSE 1 END, NO_ANO DESC");
    return r.recordset[0] || null;
  }
  async function sitesDoCiclo(idCiclo, q = runQuery) {
    const r = await q(`SELECT cs.ID_SITE, ${NOME_SITE('s')} AS NM_SITE, s.NM_PAIS, s.NO_NIVEL_HIERARQUIA, cs.SG_ATIVA, cs.NM_AREA, cs.NM_RESPONSAVEL_AREA, cs.DS_EXCECAO, cs.SG_EXCECAO_VER
      FROM PM.AIP_CICLO_SITE cs JOIN ${SITES} s ON s.ID_SITE = cs.ID_SITE
      WHERE cs.ID_CICLO = @ciclo ORDER BY s.NO_NIVEL_HIERARQUIA, s.NM_PAIS, s.NM_SITE`, { ciclo: P.int(idCiclo) });
    return r.recordset.map((l) => ({ id: l.ID_SITE, sigla: String(l.NM_SITE || l.ID_SITE).trim(), pais: String(l.NM_PAIS || '').trim(), nivel: Number(l.NO_NIVEL_HIERARQUIA) || NIVEL_BU, ativa: l.SG_ATIVA === 'S',
      area: l.NM_AREA || '', responsavel: l.NM_RESPONSAVEL_AREA || '', excecao: l.DS_EXCECAO || '', ver: l.SG_EXCECAO_VER === 'S' }))
      .sort((a, b) => a.nivel - b.nivel || ordemUn({ nome: a.sigla, escopo: a.pais }, { nome: b.sigla, escopo: b.pais }));
  }
  async function etapasDoCiclo(idCiclo, q = runQuery) {
    const r = await q('SELECT CD_ETAPA, NM_ETAPA, NM_ETAPA_EN, DT_INICIO, DT_FIM, CD_ATIVIDADE FROM PM.AIP_CICLO_ETAPA WHERE ID_CICLO = @ciclo ORDER BY NO_ORDEM', { ciclo: P.int(idCiclo) });
    return r.recordset.map((e) => ({ id: e.CD_ETAPA, nome: String(e.NM_ETAPA).trim(), nomeEn: String(e.NM_ETAPA_EN).trim(), fixa: ETAPAS_FIXAS.includes(e.CD_ETAPA), inicio: isoData(e.DT_INICIO), fim: isoData(e.DT_FIM),
      // Atividade da janela (D-75): cascata, proposta, nivelN (nível de aprovação) ou nenhuma; em branco = padrão pela etapa de origem
      ...atividadeDe(e.CD_ATIVIDADE) }));
  }
  function cicloObj(c, sites, hoje, etapas) {
    const h = isoData(new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())));
    // Etapa atual = a primeira janela que contém hoje (mesma regra da Administração: início em branco = fim da anterior).
    // Janelas que começam no mesmo dia não podem eleger a última: a Home divergia do cadastro. Fora de qualquer janela,
    // vale a última que já começou.
    const ini = (e, i) => e.inicio || (i > 0 ? etapas[i - 1].fim : null);
    const atual = etapas.find((e, i) => { const a = ini(e, i); return a && e.fim && a <= h && h <= e.fim; })
      || etapas.filter((e, i) => { const a = ini(e, i); return a && a <= h; }).pop();
    return { id: `AIP-${c.NO_ANO}`, idCiclo: c.ID_CICLO, nome: c.NM_CICLO, ano: c.NO_ANO, aberto: c.SG_STATUS === 'S',
      // Unidades no ciclo com Goal Card (D-44): BUs e, quando no desdobramento, CEO, COO e níveis abaixo da BU
      bus: sites.filter((s) => s.ativa).map((s) => ({ sigla: s.sigla, pais: s.pais, nivel: s.nivel })),
      etapaAtual: (atual || etapas[0] || {}).id || null, etapas };
  }
  async function cicloCompleto(hoje) {
    const c = await cicloAtualLinha();
    if (!c) return null;
    const sites = await sitesDoCiclo(c.ID_CICLO);
    const etapas = await etapasDoCiclo(c.ID_CICLO);
    return { linha: c, sites, ciclo: cicloObj(c, sites, hoje, etapas) };
  }

  // ── Contexto do usuário: matrícula, nome e papéis no ciclo atual ──
  async function contexto(email) {
    const pessoa = await usuarioPorEmail(email);
    if (!pessoa) return { papeis: [], quem: null, nome: email };
    const c = await cicloAtualLinha();
    if (!c) return { papeis: [], quem: pessoa.matricula, nome: pessoa.nome };
    const r = await runQuery(`SELECT p.TP_GRUPO, p.ID_NIVEL_APROVACAO, ${NOME_SITE('s')} AS NM_SITE FROM PM.AIP_PAPEL p LEFT JOIN ${SITES} s ON s.ID_SITE = p.ID_SITE
      WHERE p.ID_CICLO = @ciclo AND ${MAT_IGUAL('p.CD_MATRICULA', '@mat')} AND p.SG_ATIVO = 'S'`, { ciclo: P.int(c.ID_CICLO), mat: P.vc(pessoa.matricula, 30) });
    const papeis = r.recordset.map((l) => ({ papel: PAPEL_DE[l.TP_GRUPO], bu: l.TP_GRUPO === 'CONTRIBUIDOR' ? String(l.NM_SITE || '').trim() : null, grupo: GRUPO_DE[l.TP_GRUPO],
      // Aprovador: o nível em que aprova e, se limitado, a BU (D-53)
      ...(l.TP_GRUPO === 'APROVACAO' ? { nivel: l.ID_NIVEL_APROVACAO, unidade: l.NM_SITE ? String(l.NM_SITE).trim() : null } : {}) }));
    return { papeis, quem: pessoa.matricula, nome: pessoa.nome, idCiclo: c.ID_CICLO };
  }

  // ── Goal Cards do ciclo (T02, T03, T13, T14) ──
  const SQL_CARDS = `SELECT gc.ID_NIVEL_APROVACAO, na.NO_NIVEL AS NO_NIVEL_APROV, na.NM_AREA_APROVADORA, ${CAMPOS_JANELA}, gc.ID_GOAL_CARD, gc.CD_GOAL_CARD, gc.TP_ESTADO, CASE WHEN gc.DS_RASCUNHO IS NULL THEN 0 ELSE 1 END AS TEM_RASCUNHO, gc.CD_MATRICULA, gc.DT_ATUALIZACAO, gc.ID_SITE,
      m.NO_META, m.NO_ORDEM, m.CD_NIVEL AS CD_NIVEL_META, m.NM_TITULO, m.TP_META, m.TP_ORIENTACAO, m.ID_META_ORIGEM, ${NOME_SITE('s')} AS NM_SITE, s.NM_PAIS, s.NO_NIVEL_HIERARQUIA AS NO_NIVEL_UN,
      CASE WHEN m.CD_NIVEL IN ('CEO', 'COO') OR (m.NO_META = 0 AND m.CD_NIVEL <> 'BU') THEN m.VL_PESO WHEN m.NO_META = 0 THEN c.QTDE_PONTOS_HERDADOS_BU ELSE mp.VL_PESO END AS VL_PESO,
      v.NO_VERSAO, v.DT_VERSAO, v.CD_MATRICULA_AUTOR, v.DT_DECISAO
    FROM PM.AIP_GOAL_CARD gc
    JOIN PM.AIP_META m ON m.ID_META = gc.ID_META AND m.SG_ATIVA = 'S'
    JOIN PM.AIP_CICLO c ON c.ID_CICLO = m.ID_CICLO
    LEFT JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
    LEFT JOIN PM.AIP_CICLO_ETAPA et ON et.ID_CICLO = na.ID_CICLO AND et.CD_ATIVIDADE = 'nivel' + CAST(na.NO_NIVEL AS VARCHAR(2))
    JOIN PM.AIP_CICLO_SITE cs ON cs.ID_CICLO = c.ID_CICLO AND cs.ID_SITE = gc.ID_SITE AND cs.SG_ATIVA = 'S'
    JOIN ${SITES} s ON s.ID_SITE = gc.ID_SITE
    LEFT JOIN PM.AIP_META_PESO mp ON mp.ID_META = m.ID_META AND mp.ID_SITE = gc.ID_SITE
    OUTER APPLY (SELECT TOP (1) x.NO_VERSAO, x.DT_VERSAO, x.CD_MATRICULA_AUTOR, x.DT_DECISAO FROM PM.AIP_GOAL_CARD_VERSAO x
                 WHERE x.ID_GOAL_CARD = gc.ID_GOAL_CARD ORDER BY x.NO_VERSAO DESC) v
    WHERE c.ID_CICLO = @ciclo AND (CASE WHEN m.CD_NIVEL IN ('CEO', 'COO') OR (m.NO_META = 0 AND m.CD_NIVEL <> 'BU') THEN m.VL_PESO WHEN m.NO_META = 0 THEN c.QTDE_PONTOS_HERDADOS_BU ELSE mp.VL_PESO END) > 0`;
  function desdeDe(l) {
    const e = l.TP_ESTADO;
    if (e === 'EM_APROVACAO' && l.DT_VERSAO) return isoDia(l.DT_VERSAO);
    if ((e === 'EM_REVISAO' || e === 'APROVADO') && l.DT_DECISAO) return isoDia(l.DT_DECISAO);
    return isoDia(l.DT_ATUALIZACAO);
  }
  // Ordem de exibição da meta (D-79): a gravada pelo administrador; sem ela, o próprio número. A meta 0 (desdobrada) é sempre a primeira.
  const ordemDe = (l) => (l.NO_META === 0 ? 0 : l.NO_ORDEM != null ? Number(l.NO_ORDEM) : Number(l.NO_META));
  function cardDe(l, nomes) {
    const estado = ESTADO_DE[l.TP_ESTADO];
    return { card: l.CD_GOAL_CARD, id: l.ID_GOAL_CARD, bu: { sigla: String(l.NM_SITE).trim(), pais: String(l.NM_PAIS || '').trim() },
      meta: { numero: l.NO_META, nivel: l.CD_NIVEL_META || null, ordem: ordemDe(l), titulo: l.NO_META === 0 ? (l.NM_TITULO || TITULO_RESULTADO) : l.NM_TITULO, tipo: String(l.TP_META).toLowerCase(), peso: Number(l.VL_PESO) || 0, ...(l.NO_META === 0 ? { resultado: true } : {}), ...(l.ID_META_ORIGEM ? { cascata: true } : {}) },
      // Meta 0 fora da BU = resultado consolidado do nível acima: só peso, sem Goal Card para escrever ou ver
      ...(l.NO_META === 0 ? { consolidado: true } : {}),
      // Card recém-criado, ninguém mexeu na ficha (sem rascunho salvo e sem versão): a lista mostra "—" no lugar de Rascunho (D-49)
      ...(l.TP_ESTADO === 'RASCUNHO' && !l.TEM_RASCUNHO && !l.NO_VERSAO ? { semAlteracao: true } : {}),
      // Em aprovação ou devolvido: o nível em que o card aguarda ou parou (D-53)
      // A fila e as telas mostram a JANELA do ciclo, não o número do nível
      estado, nivelAprov: l.ID_NIVEL_APROVACAO && (estado === 'em_aprovacao' || estado === 'em_revisao') ? { id: l.ID_NIVEL_APROVACAO, no: l.NO_NIVEL_APROV, nome: l.NM_AREA_APROVADORA, janela: janelaDe(l) } : null,
      nivel: estado === 'em_aprovacao' && l.ID_NIVEL_APROVACAO ? { atual: l.NO_NIVEL_APROV, nome: l.NM_AREA_APROVADORA } : null,
      versao: l.NO_VERSAO || null, desde: desdeDe(l), contribuidor: nomeDe(nomes, l.CD_MATRICULA_AUTOR || null), nivelUn: Number(l.NO_NIVEL_UN) || NIVEL_BU,
      editores: l.CD_MATRICULA_AUTOR ? [l.CD_MATRICULA_AUTOR] : [] }; // RN-12 na fila de aprovação
  }
  async function painel(hoje) {
    const cc = await cicloCompleto(hoje);
    if (!cc) return null;
    const r = await runQuery(SQL_CARDS + ' ORDER BY s.NM_SITE, m.NO_META', { ciclo: P.int(cc.linha.ID_CICLO) });
    const nomes = await pessoas(r.recordset.map((l) => l.CD_MATRICULA_AUTOR));
    const cards = r.recordset.map((l) => cardDe(l, nomes));
    // Resultado consolidado (meta 0, D-50): sem ficha própria; fica Aprovado quando todas as metas da unidade que o compõem estão aprovadas
    const porUn = new Map();
    cards.forEach((c) => { if (!c.consolidado) { const k = c.bu.sigla; (porUn.get(k) || porUn.set(k, []).get(k)).push(c); } });
    cards.filter((c) => c.consolidado).forEach((c) => {
      const outras = porUn.get(c.bu.sigla) || [];
      c.estado = outras.length && outras.every((o) => o.estado === 'aprovado') ? 'aprovado' : 'rascunho';
      c.nivel = null;
    });
    // Níveis de aprovação do ciclo: base do progresso das janelas ligadas a um nível (D-75)
    const nv = await runQuery('SELECT NO_NIVEL, NM_AREA_APROVADORA, DS_NIVEIS_UNIDADE, SG_ATIVO FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @ciclo ORDER BY NO_NIVEL', { ciclo: P.int(cc.linha.ID_CICLO) });
    const niveisAprov = nv.recordset.map((n) => ({ no: n.NO_NIVEL, nome: String(n.NM_AREA_APROVADORA).trim(), unidades: n.DS_NIVEIS_UNIDADE ? String(n.DS_NIVEIS_UNIDADE).split(',').map(Number) : null, ativo: n.SG_ATIVO === 'S' }));
    return { ciclo: cc.ciclo, parametros: { diasParado: DIAS_PARADO, pesoTotal: PESO_TOTAL }, cards, niveisAprov };
  }

  // ── Metas do ciclo ──
  async function metasDoCiclo(idCiclo, q = runQuery) {
    const r = await q(`SELECT m.ID_META, m.CD_NIVEL, m.NO_META, m.NO_ORDEM, m.NM_TITULO, m.TP_META, m.TP_ORIENTACAO, m.VL_PESO, m.SG_ATIVA, m.ID_META_ORIGEM,
        o.NO_META AS NO_ORIGEM, o.CD_NIVEL AS NIVEL_ORIGEM
      FROM PM.AIP_META m LEFT JOIN PM.AIP_META o ON o.ID_META = m.ID_META_ORIGEM
      WHERE m.ID_CICLO = @ciclo ORDER BY m.CD_NIVEL, CASE WHEN m.NO_META = 0 THEN 0 ELSE COALESCE(m.NO_ORDEM, m.NO_META) END, m.NO_META`, { ciclo: P.int(idCiclo) });
    const pr = await q(`SELECT mp.ID_META, mp.ID_SITE, mp.VL_PESO FROM PM.AIP_META_PESO mp JOIN PM.AIP_META m ON m.ID_META = mp.ID_META WHERE m.ID_CICLO = @ciclo`, { ciclo: P.int(idCiclo) });
    return { metas: r.recordset, pesos: pr.recordset };
  }
  const codigoOrigem = (ano, no) => `${ano}_${pad2(no)}`;

  async function desdobramento(hoje) {
    const cc = await cicloCompleto(hoje);
    if (!cc) return null;
    const c = cc.linha, sigla = new Map(cc.sites.map((s) => [s.id, s.sigla]));
    const { metas, pesos } = await metasDoCiclo(c.ID_CICLO);
    const ativas = metas.filter((m) => m.SG_ATIVA === 'S');
    const bu = ativas.filter((m) => m.CD_NIVEL === 'BU' && m.NO_META > 0);
    const metasBu = bu.map((m) => ({ numero: m.NO_META, ordem: ordemDe(m), titulo: m.NM_TITULO, tipo: m.TP_META.toLowerCase(), nova: false,
      origem: m.NIVEL_ORIGEM === 'COO' ? codigoOrigem(c.NO_ANO, m.NO_ORIGEM) : null,
      pesos: Object.fromEntries(pesos.filter((p) => p.ID_META === m.ID_META && sigla.has(p.ID_SITE)).map((p) => [sigla.get(p.ID_SITE), Number(p.VL_PESO)])) }));
    // Código próprio do resultado do CEO (meta 0): o da meta 1 do COO é outro, e ids iguais selecionavam os dois cards juntos
    const scorecardCoo = [{ id: codigoOrigem(c.NO_ANO, 0), titulo: "CEO's Scorecard Result", peso: c.QTDE_PONTOS_HERDADOS_COO, resultado: true, compartilhada: [], metasBu: [] }]
      .concat(ativas.filter((m) => m.CD_NIVEL === 'COO' && m.NO_META > 0).map((m) => ({ id: codigoOrigem(c.NO_ANO, m.NO_META), titulo: m.NM_TITULO, peso: Number(m.VL_PESO) || 0, compartilhada: [],
        metasBu: bu.filter((b) => b.ID_META_ORIGEM === m.ID_META).map((b) => b.NO_META) })));
    return { ciclo: cc.ciclo, parametros: { pesoTotal: PESO_TOTAL, pesoResultadoCoo: c.QTDE_PONTOS_HERDADOS_BU }, scorecardCoo, metasBu };
  }

  // ── Goal Card (T04), Versões (T06) ──
  /* O que mudou de uma versão para a outra (03/12/2026).
   *
   * O Action Log mostrava só "resubmeteu como v3", sem dizer o que, de fato,
   * mudou. Aqui as seções das duas versões são comparadas e os nomes das que
   * mudaram vão para DS_ANTES/DS_DEPOIS do evento — a tela lê de lá. Compara
   * o JSON de cada seção: é o mesmo formato que a ficha grava. */
  const CAMPOS_SECAO = ['objective', 'formula', 'unit', 'ruler', 'area', 'evidence', 'exceptions'];
  function secoesQueMudaram(antes, depois) {
    if (!antes) return [];
    const igual = (a, b) => JSON.stringify(a == null ? '' : a) === JSON.stringify(b == null ? '' : b);
    return CAMPOS_SECAO.filter((k) => !igual(antes[k], depois[k]));
  }

  const secoesVazias = () => ({ objective: '', formula: '', unit: '', ruler: { min: '', meta: '', exc: '' }, area: { area: '', responsavel: '' }, evidence: '', exceptions: { padrao: '', bu: '' } });
  function mesclarSecoes(base, s) {
    const x = s || {};
    return { ...base, ...x, ruler: { ...base.ruler, ...(x.ruler || {}) }, area: { ...base.area, ...(x.area || {}) }, exceptions: { ...base.exceptions, ...(x.exceptions || {}) } };
  }
  async function lerCard(codigo, hoje) {
    const cc = await cicloCompleto(hoje);
    if (!cc) return null;
    const r = await runQuery(`SELECT gc.ID_GOAL_CARD, gc.CD_GOAL_CARD, gc.TP_ESTADO, gc.DS_RASCUNHO, gc.CD_MATRICULA, gc.DT_ATUALIZACAO, gc.ID_SITE, gc.NO_VERSAO_OFICIAL, gc.ID_NIVEL_APROVACAO, na.NO_NIVEL AS NO_NIVEL_APROV, na.NM_AREA_APROVADORA, s.NO_NIVEL_HIERARQUIA AS NO_NIVEL_UN,
        m.ID_META, m.NO_META, m.NM_TITULO, m.TP_META, m.TP_ORIENTACAO, ${NOME_SITE('s')} AS NM_SITE, s.NM_PAIS, cs.NM_AREA, cs.NM_RESPONSAVEL_AREA, cs.DS_EXCECAO, cs.SG_EXCECAO_VER, gc.DS_EXCECAO AS DS_EXCECAO_CARD,
        CASE WHEN m.CD_NIVEL IN ('CEO', 'COO') OR (m.NO_META = 0 AND m.CD_NIVEL <> 'BU') THEN m.VL_PESO WHEN m.NO_META = 0 THEN c.QTDE_PONTOS_HERDADOS_BU ELSE mp.VL_PESO END AS VL_PESO
      FROM PM.AIP_GOAL_CARD gc
      JOIN PM.AIP_META m ON m.ID_META = gc.ID_META
      JOIN PM.AIP_CICLO c ON c.ID_CICLO = m.ID_CICLO
      JOIN ${SITES} s ON s.ID_SITE = gc.ID_SITE
      LEFT JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
      LEFT JOIN PM.AIP_CICLO_SITE cs ON cs.ID_CICLO = c.ID_CICLO AND cs.ID_SITE = gc.ID_SITE
      LEFT JOIN PM.AIP_META_PESO mp ON mp.ID_META = m.ID_META AND mp.ID_SITE = gc.ID_SITE
      WHERE c.ID_CICLO = @ciclo AND gc.CD_GOAL_CARD = @cd`, { ciclo: P.int(cc.linha.ID_CICLO), cd: P.vc(codigo) });
    const l = r.recordset[0];
    if (!l) return null;
    const vr = await runQuery('SELECT * FROM PM.AIP_GOAL_CARD_VERSAO WHERE ID_GOAL_CARD = @id ORDER BY NO_VERSAO', { id: P.int(l.ID_GOAL_CARD) });
    const ev = await runQuery(`SELECT ID_EVENTO, DT_EVENTO, CD_MATRICULA, TP_GRUPO, CD_SECAO, DS_COMENTARIO, ID_EVENTO_PAI FROM PM.AIP_EVENTO_LOG
      WHERE ID_GOAL_CARD = @id AND TP_EVENTO = 'COMENTARIO' ORDER BY DT_EVENTO, ID_EVENTO`, { id: P.int(l.ID_GOAL_CARD) });
    const versoes = vr.recordset;
    // Fluxo de aprovação do card: níveis do ciclo que valem para o nível da unidade, com a decisão da última versão (D-53)
    const ultimaV = versoes[versoes.length - 1];
    const fluxoR = await runQuery(`SELECT na.ID_NIVEL_APROVACAO, na.NO_NIVEL, na.NM_AREA_APROVADORA, ${CAMPOS_JANELA}, d.TP_DECISAO, d.CD_MATRICULA_DECISAO, d.DT_DECISAO
      FROM PM.AIP_NIVEL_APROVACAO na ${JUNTA_JANELA('na')}
      LEFT JOIN PM.AIP_DECISAO_NIVEL d ON d.ID_NIVEL_APROVACAO = na.ID_NIVEL_APROVACAO AND d.ID_VERSAO = @ver
      WHERE na.ID_CICLO = @ciclo AND na.SG_ATIVO = 'S' AND ${NIVEL_APLICA('na', '@un')} ORDER BY et.NO_ORDEM`,
    { ciclo: P.int(cc.linha.ID_CICLO), ver: P.int(ultimaV ? ultimaV.ID_VERSAO : 0), un: P.int(l.NO_NIVEL_UN || NIVEL_BU) });
    const nomes = await pessoas([l.CD_MATRICULA].concat(fluxoR.recordset.map((f) => f.CD_MATRICULA_DECISAO)).concat(versoes.map((v) => v.CD_MATRICULA_AUTOR), versoes.map((v) => v.CD_MATRICULA_DECISAO), ev.recordset.map((e) => e.CD_MATRICULA)));
    return { cc, l, versoes, eventos: ev.recordset, nomes, fluxo: fluxoR.recordset };
  }
  function montarCard(x) {
    const { cc, l, versoes, eventos, nomes, fluxo } = x;
    const estado = ESTADO_DE[l.TP_ESTADO];
    const ultima = versoes[versoes.length - 1] || null;
    const fixas = { area: { area: l.NM_AREA || '', responsavel: l.NM_RESPONSAVEL_AREA || '' }, padrao: String(l.DS_EXCECAO_CARD || '').trim() ? l.DS_EXCECAO_CARD : l.SG_EXCECAO_VER === 'S' ? (l.DS_EXCECAO || '') : '' }; // D-62: texto da meta, senão o padrão da unidade
    const fixar = (s) => ({ ...s, area: fixas.area, exceptions: { ...s.exceptions, padrao: fixas.padrao } });
    const base = secoesVazias();
    const secoes = fixar(mesclarSecoes(base, json(l.DS_RASCUNHO) || (ultima ? json(ultima.DS_CAMPOS) : null)));
    const revisao = ultima ? json(ultima.DS_REVISAO_SECOES, {}) : {};
    const ajustar = estado === 'em_revisao' ? Object.keys((revisao && revisao.revisao) || {}).filter((k) => revisao.revisao[k] === 'ajustar') : [];
    let alteradasDesde = null;
    if (versoes.length > 1 && estado !== 'rascunho') {
      const a = json(versoes[versoes.length - 2].DS_CAMPOS, {}), b = json(ultima.DS_CAMPOS, {});
      alteradasDesde = { versao: versoes[versoes.length - 2].NO_VERSAO, secoes: Object.keys(base).filter((k) => JSON.stringify(a[k] || null) !== JSON.stringify(b[k] || null)) };
    }
    const com = (e) => ({ id: `EV-${e.ID_EVENTO}`, secao: e.CD_SECAO, autor: nomeDe(nomes, e.CD_MATRICULA), papel: PAPEL_DE[e.TP_GRUPO] || 'contribuidor', quando: isoDia(e.DT_EVENTO), texto: e.DS_COMENTARIO });
    const comentarios = eventos.filter((e) => !e.ID_EVENTO_PAI).map((e) => ({ ...com(e), respostas: eventos.filter((f) => f.ID_EVENTO_PAI === e.ID_EVENTO).map(com) }));
    const editores = [...new Set(versoes.map((v) => v.CD_MATRICULA_AUTOR).concat(l.DS_RASCUNHO ? [l.CD_MATRICULA] : []))];
    const desde = desdeDe({ TP_ESTADO: l.TP_ESTADO, DT_VERSAO: ultima && ultima.DT_VERSAO, DT_DECISAO: ultima && ultima.DT_DECISAO, DT_ATUALIZACAO: l.DT_ATUALIZACAO });
    return {
      ciclo: cc.ciclo, card: l.CD_GOAL_CARD, id: l.ID_GOAL_CARD, idCiclo: cc.linha.ID_CICLO, cicloAberto: cc.linha.SG_STATUS === 'S', idSite: l.ID_SITE, nivelUn: Number(l.NO_NIVEL_UN) || NIVEL_BU,
      // O card e a linha do tempo mostram a JANELA do ciclo (nome e datas),
      // não o número do nível: é a etapa cadastrada em Administração > Ciclo.
      nivelAprov: l.ID_NIVEL_APROVACAO && (estado === 'em_aprovacao' || estado === 'em_revisao')
        ? { id: l.ID_NIVEL_APROVACAO, no: l.NO_NIVEL_APROV, nome: l.NM_AREA_APROVADORA, janela: janelaDe((fluxo || []).find((f) => f.ID_NIVEL_APROVACAO === l.ID_NIVEL_APROVACAO)) } : null,
      niveisAprov: (fluxo || []).map((f) => ({ id: f.ID_NIVEL_APROVACAO, no: f.NO_NIVEL, nome: f.NM_AREA_APROVADORA, janela: janelaDe(f), decisao: f.TP_DECISAO ? (f.TP_DECISAO === 'APROVADO' ? 'aprovado' : 'devolvido') : null,
        quem: f.CD_MATRICULA_DECISAO ? nomeDe(nomes, f.CD_MATRICULA_DECISAO) : null, quando: f.DT_DECISAO ? isoDia(f.DT_DECISAO) : null })),
      // Recém-criado, sem nenhuma edição salva e sem versão: a linha do tempo não marca Rascunho (D-52)
      semAlteracao: l.TP_ESTADO === 'RASCUNHO' && !l.DS_RASCUNHO && !versoes.length,
      bu: { sigla: String(l.NM_SITE).trim(), pais: String(l.NM_PAIS || '').trim() },
      meta: { numero: l.NO_META, titulo: l.NO_META === 0 ? (l.NM_TITULO || TITULO_RESULTADO) : l.NM_TITULO, tipo: String(l.TP_META).toLowerCase(), peso: Number(l.VL_PESO) || 0, polaridade: String(l.TP_ORIENTACAO).toLowerCase() },
      estado, versao: ultima ? ultima.NO_VERSAO : null, desde,
      submetidoPor: estado === 'rascunho' || !ultima ? null : nomeDe(nomes, ultima.CD_MATRICULA_AUTOR),
      editores, secoes, ajustar, alteradasDesde, comentarios,
      _versoes: versoes, _nomes: nomes,
    };
  }
  async function goalCard(codigo, hoje) {
    const x = await lerCard(codigo, hoje);
    return x ? montarCard(x) : null;
  }
  async function versoes(codigo, hoje) {
    const gc = await goalCard(codigo, hoje);
    if (!gc) return null;
    const nomes = gc._nomes;
    const base = { ciclo: gc.ciclo, card: gc.card, bu: gc.bu, meta: gc.meta, estado: gc.estado, versaoAtual: gc.versao, contribuidor: gc.submetidoPor };
    const oficial = gc.estado === 'aprovado' ? gc.versao : null;
    const lista = gc._versoes.map((v) => {
      const rev = json(v.DS_REVISAO_SECOES, {}) || {};
      const marcadas = Object.keys(rev.revisao || {}).filter((k) => rev.revisao[k] === 'ajustar');
      return { versao: v.NO_VERSAO, quando: isoHora(v.DT_VERSAO), autor: nomeDe(nomes, v.CD_MATRICULA_AUTOR), motivo: String(v.TP_MOTIVO).toLowerCase(),
        secoes: mesclarSecoes(secoesVazias(), json(v.DS_CAMPOS, {})), oficial: v.NO_VERSAO === oficial,
        decisao: v.TP_DECISAO ? { tipo: v.TP_DECISAO === 'APROVADO' ? 'aprovar' : 'devolver', quem: nomeDe(nomes, v.CD_MATRICULA_DECISAO), quando: isoHora(v.DT_DECISAO), secoes: marcadas, comentario: v.DS_COMENTARIO_DECISAO || '' } : null };
    });
    return { ...base, versoes: lista.reverse(), oficial };
  }

  // ── Action Log (T07) ──
  // Papel mostrado (D-77): administrador só quando a ação usa o privilégio de administrador. Rascunho e envio são do ponto focal e
  // decisão é do grupo de aprovação; registros antigos gravados como ADMIN nesses tipos (a pessoa tinha os dois papéis) são corrigidos na leitura.
  const papelDoEvento = (e) => {
    if (!e.TP_GRUPO) return 'leitor';
    if (e.TP_GRUPO === 'ADMIN' && ['RASCUNHO', 'SUBMISSAO'].includes(e.TP_EVENTO)) return 'contribuidor';
    if (e.TP_GRUPO === 'ADMIN' && e.TP_EVENTO === 'DECISAO') return 'aprovador';
    return PAPEL_DE[e.TP_GRUPO];
  };
  async function actionLog(hoje) {
    const cc = await cicloCompleto(hoje);
    if (!cc) return null;
    const r = await runQuery(`SELECT TOP (5000) e.ID_EVENTO, e.TP_EVENTO, e.DT_EVENTO, e.CD_MATRICULA, e.TP_GRUPO, e.CD_SECAO, e.DS_COMENTARIO, e.DS_ANTES, e.DS_DEPOIS,
        gc.CD_GOAL_CARD, m.NO_META, m.NM_TITULO, ${NOME_SITE('s')} AS NM_SITE
      FROM PM.AIP_EVENTO_LOG e
      LEFT JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = e.ID_GOAL_CARD
      LEFT JOIN PM.AIP_META m ON m.ID_META = gc.ID_META
      LEFT JOIN ${SITES} s ON s.ID_SITE = gc.ID_SITE
      WHERE e.ID_CICLO = @ciclo ORDER BY e.DT_EVENTO DESC, e.ID_EVENTO DESC`, { ciclo: P.int(cc.linha.ID_CICLO) });
    const nomes = await pessoas(r.recordset.map((e) => e.CD_MATRICULA));
    const tipo = (t) => (/^CICLO_/.test(t) ? 'configuracao' : String(t).toLowerCase());
    const eventos = r.recordset.map((e) => {
      const v = /v(\d+)/.exec(e.DS_COMENTARIO || '');
      return { id: `EV-${String(e.ID_EVENTO).padStart(4, '0')}`, tipo: tipo(e.TP_EVENTO), quando: isoHora(e.DT_EVENTO), quem: nomeDe(nomes, e.CD_MATRICULA),
        papel: papelDoEvento(e), bu: e.NM_SITE ? String(e.NM_SITE).trim() : null,
        meta: e.NO_META != null ? { numero: e.NO_META, titulo: e.NO_META === 0 ? TITULO_RESULTADO : e.NM_TITULO } : null,
        card: e.CD_GOAL_CARD || null, secao: e.CD_SECAO || null, versao: (e.TP_EVENTO === 'SUBMISSAO' || e.TP_EVENTO === 'DECISAO') && v ? Number(v[1]) : null,
        detalhe: e.DS_COMENTARIO || '', antes: e.DS_ANTES, depois: e.DS_DEPOIS,
        ...(e.TP_EVENTO === 'DECISAO' ? { decisao: e.DS_DEPOIS === 'Aprovado' ? 'aprovar' : 'devolver' } : {}) };
    });
    const { metas } = await metasDoCiclo(cc.linha.ID_CICLO);
    const metasBu = metas.filter((m) => m.CD_NIVEL === 'BU' && m.SG_ATIVA === 'S').map((m) => ({ numero: m.NO_META, titulo: m.NO_META === 0 ? TITULO_RESULTADO : m.NM_TITULO }));
    return { ciclo: cc.ciclo, eventos, bus: cc.ciclo.bus, metas: metasBu };
  }

  // ── Configuração (T11) ──
  async function configuracao(hoje) {
    const cc = await cicloCompleto(hoje);
    if (!cc) return null;
    const c = cc.linha;
    const [ciclosR, papeisR, subR, sitesR, mt] = [
      await runQuery('SELECT NO_ANO, NM_CICLO, SG_STATUS FROM PM.AIP_CICLO ORDER BY NO_ANO DESC'),
      await runQuery(`SELECT p.CD_MATRICULA, p.TP_GRUPO, na.NO_NIVEL, ${NOME_SITE('s')} AS NM_SITE FROM PM.AIP_PAPEL p LEFT JOIN ${SITES} s ON s.ID_SITE = p.ID_SITE
        LEFT JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = p.ID_NIVEL_APROVACAO
        WHERE p.ID_CICLO = @ciclo AND p.SG_ATIVO = 'S' ORDER BY p.TP_GRUPO, na.NO_NIVEL, p.CD_MATRICULA`, { ciclo: P.int(c.ID_CICLO) }),
      await runQuery(`SELECT gc.ID_SITE, COUNT(*) AS N FROM PM.AIP_GOAL_CARD gc JOIN PM.AIP_META m ON m.ID_META = gc.ID_META
        WHERE m.ID_CICLO = @ciclo AND ${CARD_AMARRADO} GROUP BY gc.ID_SITE`, { ciclo: P.int(c.ID_CICLO) }),
      await runQuery('SELECT * FROM PM.UNIDADE_ORGANIZACIONAL ORDER BY NO_NIVEL_HIERARQUIA, NM_ESCOPO_ATUACAO, NM_UNIDADE_ORGANIZACIONAL'),
      await metasDoCiclo(c.ID_CICLO),
    ];
    const sub = new Map(subR.recordset.map((x) => [x.ID_SITE, x.N]));
    // Exceções por meta (D-62): cada card (meta × unidade, menos a meta 0) com o texto próprio, se houver
    const excCardsR = await runQuery(`SELECT gc.ID_GOAL_CARD, gc.ID_SITE, gc.DS_EXCECAO, m.NO_META, m.NM_TITULO FROM PM.AIP_GOAL_CARD gc
      JOIN PM.AIP_META m ON m.ID_META = gc.ID_META AND m.SG_ATIVA = 'S' WHERE m.ID_CICLO = @ciclo AND m.NO_META > 0 ORDER BY m.NO_META`, { ciclo: P.int(c.ID_CICLO) });
    const niveisR = await runQuery(`SELECT na.*, (SELECT COUNT(*) FROM PM.AIP_PAPEL p WHERE p.ID_NIVEL_APROVACAO = na.ID_NIVEL_APROVACAO AND p.SG_ATIVO = 'S') AS APROVADORES,
      (SELECT COUNT(*) FROM PM.AIP_GOAL_CARD gc WHERE gc.ID_NIVEL_APROVACAO = na.ID_NIVEL_APROVACAO AND gc.TP_ESTADO = 'EM_APROVACAO') AS AGUARDANDO,
      (SELECT COUNT(*) FROM PM.AIP_DECISAO_NIVEL d WHERE d.ID_NIVEL_APROVACAO = na.ID_NIVEL_APROVACAO) AS DECISOES
      FROM PM.AIP_NIVEL_APROVACAO na WHERE na.ID_CICLO = @ciclo ORDER BY na.NO_NIVEL`, { ciclo: P.int(c.ID_CICLO) });
    const nomes = await pessoas(papeisR.recordset.map((p) => p.CD_MATRICULA));
    const noCiclo = new Map(cc.sites.map((s) => [s.id, s]));
    const un = (u) => ({ id: u.ID_UNIDADE_ORGANIZACIONAL, nome: String(u.NM_UNIDADE_ORGANIZACIONAL).trim(), nivel: u.NO_NIVEL_HIERARQUIA, pai: u.ID_UNIDADE_PAI,
      escopo: String(u.NM_ESCOPO_ATUACAO || '').trim(), area: u.NM_AREA || '', responsavel: u.NM_RESPONSAVEL_AREA || '' });
    const sigla = new Map(cc.sites.map((s) => [s.id, s.sigla]));
    const nomeUn = new Map(sitesR.recordset.map((u) => [u.ID_UNIDADE_ORGANIZACIONAL, String(u.NM_UNIDADE_ORGANIZACIONAL).trim()]));
    const ativas = mt.metas.filter((m) => m.SG_ATIVA === 'S');
    // Níveis abaixo da BU no desdobramento (D-43): os que têm metas ativas no ciclo; a meta 0 guarda os pontos herdados
    const niveisN = [...new Set(ativas.filter((m) => /^N[5-9]$/.test(m.CD_NIVEL)).map((m) => m.CD_NIVEL))].sort();
    const pol = (m) => String(m.TP_ORIENTACAO).toLowerCase();
    const metasNivel = {
      ceo: ativas.filter((m) => m.CD_NIVEL === 'CEO' && m.NO_META > 0).map((m) => ({ numero: m.NO_META, titulo: m.NM_TITULO, tipo: m.TP_META.toLowerCase(), polaridade: pol(m), pesos: { CEO: Number(m.VL_PESO) || 0 } })),
      coo: ativas.filter((m) => m.CD_NIVEL === 'COO' && m.NO_META > 0).map((m) => ({ numero: m.NO_META, titulo: m.NM_TITULO, tipo: m.TP_META.toLowerCase(), polaridade: pol(m), pesos: { COO: Number(m.VL_PESO) || 0 } })),
      bu: ativas.filter((m) => m.CD_NIVEL === 'BU' && m.NO_META > 0).map((m) => ({ numero: m.NO_META, titulo: m.NM_TITULO, tipo: m.TP_META.toLowerCase(), polaridade: pol(m),
        origem: m.NIVEL_ORIGEM === 'COO' ? codigoOrigem(c.NO_ANO, m.NO_ORIGEM) : null, nova: false,
        pesos: Object.fromEntries(mt.pesos.filter((p) => p.ID_META === m.ID_META && sigla.has(p.ID_SITE)).map((p) => [sigla.get(p.ID_SITE), Number(p.VL_PESO)])) })),
    };
    niveisN.forEach((nv) => {
      metasNivel[nv.toLowerCase()] = ativas.filter((m) => m.CD_NIVEL === nv && m.NO_META > 0).map((m) => ({ numero: m.NO_META, titulo: m.NM_TITULO, tipo: m.TP_META.toLowerCase(), polaridade: pol(m), nova: false,
        pesos: Object.fromEntries(mt.pesos.filter((p) => p.ID_META === m.ID_META && nomeUn.has(p.ID_SITE)).map((p) => [nomeUn.get(p.ID_SITE), Number(p.VL_PESO)])) }));
    });
    const membros = papeisR.recordset.map((p) => {
      const pe = nomes.get(chaveMat(p.CD_MATRICULA)) || { nome: String(p.CD_MATRICULA), email: '', cargo: '', estado: '', cidade: '' };
      return { nome: pe.nome, matricula: String(p.CD_MATRICULA).trim(), email: pe.email, cargo: pe.cargo, estado: pe.estado, cidade: pe.cidade, grupo: GRUPO_DE[p.TP_GRUPO], bu: p.TP_GRUPO !== 'ADMIN' && p.NM_SITE ? String(p.NM_SITE).trim() : null,
        ...(p.TP_GRUPO === 'APROVACAO' ? { nivel: p.NO_NIVEL } : {}) };
    });
    return {
      ciclo: { ...cc.ciclo, status: c.SG_STATUS === 'S' ? 'aberto' : 'fechado', textoPadraoExcecoes: '' },
      ciclos: ciclosR.recordset.map((x) => ({ ano: x.NO_ANO, nome: x.NM_CICLO, aberto: x.SG_STATUS === 'S' })),
      // BUs = unidades de nível 4, com a participação no ciclo (área e responsável do ciclo; fora dele, os padrões da unidade)
      bus: sitesR.recordset.filter((u) => u.NO_NIVEL_HIERARQUIA === NIVEL_BU).map(un).sort(ordemUn).map((b) => { const c2 = noCiclo.get(b.id);
        return { ...b, sigla: b.nome, pais: b.escopo, ativa: !!(c2 && c2.ativa), area: c2 ? c2.area : b.area, responsavel: c2 ? c2.responsavel : b.responsavel, cardsSubmetidos: sub.get(b.id) || 0 }; }),
      // Estrutura: as demais unidades (Presidente, CEO, COO…)
      // cardsSubmetidos e noCiclo (D-64): CEO, COO e níveis abaixo da BU mostram os mesmos números das BUs; noCiclo = tem Goal Card neste ciclo
      org: sitesR.recordset.filter((u) => u.NO_NIVEL_HIERARQUIA !== NIVEL_BU).map((u) => ({ ...un(u), cardsSubmetidos: sub.get(u.ID_UNIDADE_ORGANIZACIONAL) || 0, noCiclo: !!(noCiclo.get(u.ID_UNIDADE_ORGANIZACIONAL) && noCiclo.get(u.ID_UNIDADE_ORGANIZACIONAL).ativa) })),
      // Níveis de aprovação do ciclo (D-53): código = ordem; unidades = níveis de unidade que passam por ele (vazio = todas)
      niveisAprov: niveisR.recordset.map((n) => ({ id: n.ID_NIVEL_APROVACAO, no: n.NO_NIVEL, nome: String(n.NM_AREA_APROVADORA).trim(), unidades: n.DS_NIVEIS_UNIDADE ? String(n.DS_NIVEIS_UNIDADE).split(',').map(Number) : null,
        ativo: n.SG_ATIVO === 'S', aprovadores: n.APROVADORES, aguardando: n.AGUARDANDO, decisoes: n.DECISOES })),
      membros, diretorio: [], // a busca de pessoas é por GET /pessoas?q= (MDM)
      // Exceções (D-62): CEO, COO, BUs e níveis abaixo da BU (o Presidente não tem Goal Card); por meta, o texto próprio do card
      excecoes: { bus: Object.fromEntries(cc.sites.filter((s) => s.nivel >= 2 && s.ativa).map((s) => [s.sigla, { texto: s.excecao, ver: s.ver, nivel: s.nivel }])),
        cards: excCardsR.recordset.filter((k) => sigla.has(k.ID_SITE) && cc.sites.some((s) => s.id === k.ID_SITE && s.ativa && s.nivel >= 2))
          .map((k) => ({ id: k.ID_GOAL_CARD, sigla: sigla.get(k.ID_SITE), numero: k.NO_META, titulo: String(k.NM_TITULO || '').trim(), texto: k.DS_EXCECAO || '' })) },
      niveis: [
        { id: 'ceo', nome: 'CEO', total: PESO_TOTAL, herdado: 0, ativo: true, fixo: true },
        { id: 'coo', nome: 'COO', total: PESO_TOTAL, herdado: c.QTDE_PONTOS_HERDADOS_COO, ativo: true, fixo: true },
        { id: 'bu', nome: 'Business Unit', total: PESO_TOTAL, herdado: c.QTDE_PONTOS_HERDADOS_BU, ativo: true, fixo: true },
      ].concat(niveisN.map((nv) => { const m0 = ativas.find((m) => m.CD_NIVEL === nv && m.NO_META === 0);
        return { id: nv.toLowerCase(), nome: `Nível ${nv.slice(1)}`, total: PESO_TOTAL, herdado: m0 ? Number(m0.VL_PESO) || 0 : 0, ativo: true, fixo: false }; })),
      unidades: [{ id: 'CEO', nivel: 'ceo', nome: 'CEO VBM', pai: null }, { id: 'COO', nivel: 'coo', nome: 'COO VBM', pai: 'CEO' }],
      metasNivel,
      parametros: [
        { id: 'minComentario', valor: 10, unidade: 'caracteres', min: 1, max: 500 },
        { id: 'anexoMb', valor: 25, unidade: 'MB', min: 1, max: 100 },
      ],
      _idCiclo: c.ID_CICLO, _aberto: c.SG_STATUS === 'S',
    };
  }

  // ── Gravações ──

  /* Fila de notificação (D-79). A aplicação escreve a notificação ela mesma, logo depois do evento e na mesma
     transação: se o evento não vale, o aviso não existe. Antes isso era um gatilho no banco — invisível para
     quem lê o código e rodando no caminho de quem aprova.

     Quem recebe: submissão e aprovação que seguiu adiante vão para quem aprova no nível em que o card está;
     devolução e aprovação final vão para os contribuidores da BU; evento de ciclo é recado de canal (matrícula
     '*', sem e-mail). Quem causou o evento nunca é avisado do próprio ato. O NOT EXISTS no fim deixa repetir a
     chamada sem duplicar.

     O texto sai em INGLÊS: o canal do Teams é compartilhado com as BUs de fora do Brasil. TP_NOTIFICACAO é a chave
     do Switch no Power Automate — mudar esses valores exige mudar os casos lá.

     DS_DETALHE é o comentário do evento, copiado do Action Log, e sai no idioma em que o Action Log grava.
     Traduzir isso mudaria o histórico que a tela T07 mostra, então fica para uma decisão à parte.

     Cada BU tem o seu canal no Teams (D-80). A notificação já nasce com a equipe e o canal, vindos de
     PM.AIP_CANAL_TEAMS: o Flow só obedece, e BU nova é uma linha na tabela em vez de um caso novo no fluxo. */
  const TIPOS_QUE_NOTIFICAM = ['SUBMISSAO', 'DECISAO', 'CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO'];

  const sqlEnfileirar = (lista) => `
    ;WITH ev AS (
      SELECT e.ID_EVENTO, e.TP_EVENTO, e.ID_CICLO, e.ID_GOAL_CARD, e.CD_MATRICULA,
             CAST(e.DS_COMENTARIO AS NVARCHAR(400)) AS DETALHE,
             CAST(e.DS_DEPOIS AS NVARCHAR(100)) COLLATE Latin1_General_CI_AI AS DEPOIS
      FROM PM.AIP_EVENTO_LOG e WHERE e.ID_EVENTO IN (${lista})
    ),
    alvo AS (
      SELECT ev.ID_EVENTO, p.CD_MATRICULA AS DESTINO, 'Awaiting approval' AS TIPO
      FROM ev
      JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD AND gc.TP_ESTADO = 'EM_APROVACAO'
      JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'APROVACAO' AND p.SG_ATIVO = 'S'
                         AND p.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
                         AND (p.ID_SITE IS NULL OR p.ID_SITE = gc.ID_SITE)
      WHERE ev.TP_EVENTO = 'SUBMISSAO'
         OR (ev.TP_EVENTO = 'DECISAO' AND ev.DEPOIS = N'Em aprovacao' COLLATE Latin1_General_CI_AI)
      UNION
      SELECT ev.ID_EVENTO, p.CD_MATRICULA,
             CASE WHEN ev.DEPOIS = N'Aprovado' COLLATE Latin1_General_CI_AI THEN 'Approved' ELSE 'Returned for changes' END
      FROM ev
      JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD
      JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'CONTRIBUIDOR' AND p.SG_ATIVO = 'S'
                         AND p.ID_SITE = gc.ID_SITE
      WHERE ev.TP_EVENTO = 'DECISAO'
        AND ev.DEPOIS IN (N'Devolvido para ajuste' COLLATE Latin1_General_CI_AI, N'Aprovado' COLLATE Latin1_General_CI_AI)
      UNION
      SELECT ev.ID_EVENTO, '*',
             CASE ev.TP_EVENTO WHEN 'CICLO_ABERTO' THEN 'Cycle opened' WHEN 'CICLO_FECHADO' THEN 'Cycle closed' ELSE 'Cycle reopened' END
      FROM ev WHERE ev.TP_EVENTO IN ('CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO')
    )
    INSERT PM.AIP_NOTIFICACAO
      (ID_EVENTO, CD_MATRICULA_DESTINO, TP_CANAL, TP_NOTIFICACAO, NM_DESTINO, CD_EMAIL_DESTINO, NM_AUTOR,
       CD_GOAL_CARD, NO_META, NM_META, NM_UNIDADE, NO_NIVEL, NM_AREA_APROVADORA, NO_ANO, DS_DETALHE, DS_TITULO, DS_TEXTO,
       CD_EQUIPE_TEAMS, CD_CANAL_TEAMS)
    SELECT a.ID_EVENTO, a.DESTINO, 'TEAMS', a.TIPO,
      CASE WHEN a.DESTINO = '*' THEN N'' ELSE quem.NM_USUARIO END,
      CASE WHEN a.DESTINO = '*' THEN NULL ELSE quem.CD_EMAIL END,
      autor.NM_USUARIO,
      gc.CD_GOAL_CARD, m.NO_META, m.NM_TITULO, u.NM_UNIDADE_ORGANIZACIONAL, na.NO_NIVEL, na.NM_AREA_APROVADORA,
      c.NO_ANO, ev.DETALHE,
      CASE WHEN a.DESTINO = '*' THEN CONCAT(a.TIPO, N' · ', c.NM_CICLO)
           ELSE CONCAT(gc.CD_GOAL_CARD, N' · ', u.NM_UNIDADE_ORGANIZACIONAL, N' · goal ', m.NO_META) END,
      /* Submeter e "aprovado, segue adiante" chegam no mesmo TIPO, mas a frase é outra. */
      CASE
        WHEN ev.TP_EVENTO = 'SUBMISSAO'      THEN CONCAT(autor.NM_USUARIO, N' submitted this Goal Card. Waiting on level ', na.NO_NIVEL, N' (', na.NM_AREA_APROVADORA, N').')
        WHEN a.TIPO = 'Awaiting approval'    THEN CONCAT(N'Approved by ', autor.NM_USUARIO, N' at the previous level. Now waiting on level ', na.NO_NIVEL, N' (', na.NM_AREA_APROVADORA, N').')
        WHEN a.TIPO = 'Approved'             THEN CONCAT(N'Approved by ', autor.NM_USUARIO, N'. This is the official version.')
        WHEN a.TIPO = 'Returned for changes' THEN CONCAT(N'Returned by ', autor.NM_USUARIO, N' for changes.')
        ELSE CONCAT(autor.NM_USUARIO, N' — ', c.NM_CICLO) END,
      canal.CD_EQUIPE_TEAMS, canal.CD_CANAL_TEAMS
    FROM alvo a
    JOIN ev ON ev.ID_EVENTO = a.ID_EVENTO
    JOIN PM.AIP_CICLO c ON c.ID_CICLO = ev.ID_CICLO
    LEFT JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD
    LEFT JOIN PM.AIP_META m ON m.ID_META = gc.ID_META
    LEFT JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = gc.ID_SITE
    LEFT JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
    OUTER APPLY (SELECT TOP (1) h.NM_USUARIO, h.CD_EMAIL FROM ${MDM} h
                 WHERE TRY_CAST(h.CD_MATRICULA AS BIGINT) = TRY_CAST(a.DESTINO AS BIGINT)
                    OR UPPER(LTRIM(RTRIM(CAST(h.CD_MATRICULA AS VARCHAR(20))))) = UPPER(a.DESTINO)) quem
    OUTER APPLY (SELECT TOP (1) h.NM_USUARIO FROM ${MDM} h
                 WHERE TRY_CAST(h.CD_MATRICULA AS BIGINT) = TRY_CAST(ev.CD_MATRICULA AS BIGINT)
                    OR UPPER(LTRIM(RTRIM(CAST(h.CD_MATRICULA AS VARCHAR(20))))) = UPPER(ev.CD_MATRICULA)) autor
    /* O canal da BU; na falta dele, o canal padrão (a linha de ID_UNIDADE nulo). O ORDER BY é o que faz o
       próprio vencer o padrão quando os dois existem. */
    OUTER APPLY (SELECT TOP (1) ct.CD_EQUIPE_TEAMS, ct.CD_CANAL_TEAMS
                 FROM PM.AIP_CANAL_TEAMS ct
                 WHERE ct.SG_ATIVO = 'S' AND (ct.ID_UNIDADE = gc.ID_SITE OR ct.ID_UNIDADE IS NULL)
                 ORDER BY CASE WHEN ct.ID_UNIDADE IS NULL THEN 1 ELSE 0 END) canal
    WHERE a.DESTINO <> ev.CD_MATRICULA
      AND NOT EXISTS (SELECT 1 FROM PM.AIP_NOTIFICACAO n
                      WHERE n.ID_EVENTO = a.ID_EVENTO AND n.CD_MATRICULA_DESTINO = a.DESTINO AND n.TP_CANAL = 'TEAMS');`;

  // Avisar é importante; gravar o evento é mais. Uma falha aqui não derruba a aprovação: fica no log do servidor.
  async function enfileirarNotificacoes(q, ids) {
    const lim = (ids || []).filter((n) => Number.isInteger(n) && n > 0);
    if (!lim.length) return 0;
    const par = {};
    lim.forEach((n, i) => { par[`ev${i}`] = P.int(n); });
    const lista = lim.map((_, i) => `@ev${i}`).join(', ');
    try {
      const r = await q(sqlEnfileirar(lista), par);
      return r.rowsAffected ? r.rowsAffected[0] : 0;
    } catch (e) {
      console.error('[aip-goals] fila de notificação:', e.message);
      return 0;
    }
  }

  async function evento(q, e) {
    const r = await q(`INSERT PM.AIP_EVENTO_LOG (ID_CICLO, TP_EVENTO, CD_MATRICULA, TP_GRUPO, ID_GOAL_CARD, CD_SECAO, DS_COMENTARIO, ID_EVENTO_PAI, DS_ANTES, DS_DEPOIS)
      VALUES (@ciclo, @tipo, @mat, @grupo, @card, @secao, @com, @pai, @antes, @depois); SELECT CAST(SCOPE_IDENTITY() AS INT) AS ID;`, {
      ciclo: P.int(e.ciclo), tipo: P.vc(e.tipo), mat: P.vc(e.quem), grupo: P.vc(e.grupo || null), card: P.int(e.card || null), secao: P.vc(e.secao || null),
      com: P.nv(e.comentario == null ? null : String(e.comentario).slice(0, 4000)), pai: P.int(e.pai || null), antes: P.max(e.antes == null ? null : e.antes), depois: P.max(e.depois == null ? null : e.depois) });
    const id = r.recordset[0].ID;
    if (TIPOS_QUE_NOTIFICAM.includes(e.tipo)) await enfileirarNotificacoes(q, [id]);
    return id;
  }
  // Grupo com que a pessoa agiu (D-77): o privilégio realmente usado na ação, não o "maior" que ela tem.
  // 'editar' (rascunho, envio) → ponto focal; 'decidir' → aprovação; sem ação (comentário, acesso negado) → aprovação, ponto focal e, por último, administrador.
  // Reabrir card e configurar o ciclo usam 'ADMIN' direto.
  const grupoDoUsuario = (papeis, acao) => {
    const tem = (...rs) => papeis.some((p) => rs.includes(p.papel));
    const g = { admin: tem('admin') && 'ADMIN', aprov: tem('aprovador', 'pci_coo') && 'APROVACAO', contrib: tem('contribuidor') && 'CONTRIBUIDOR' };
    const ordem = acao === 'editar' ? ['contrib', 'aprov', 'admin'] : acao === 'admin' ? ['admin', 'aprov', 'contrib'] : ['aprov', 'contrib', 'admin'];
    return ordem.map((k) => g[k]).find(Boolean) || null;
  };
  const conflito = (msg) => Object.assign(new Error(msg), { status: 409, codigo: 'ESTADO' });

  // Só conta como edição o que o usuário escreve (D-52): ficha toda vazia não vira rascunho
  const temEdicao = (s) => { const x = s || {}, r = x.ruler || {}, e = x.exceptions || {};
    return [x.objective, x.formula, x.unit, x.evidence, r.min, r.meta, r.exc, e.bu].some((v) => v != null && String(v).trim() !== ''); };
  async function salvarRascunho(card, secoes, quem, ctx) {
    const r = await runQuery(`UPDATE PM.AIP_GOAL_CARD SET DS_RASCUNHO = @ds, CD_MATRICULA = @mat, DT_ATUALIZACAO = SYSDATETIME()
      WHERE ID_GOAL_CARD = @id AND TP_ESTADO IN ('RASCUNHO', 'EM_REVISAO')`, { ds: P.max(temEdicao(secoes) ? JSON.stringify(secoes) : null), mat: P.vc(quem), id: P.int(card.id) });
    if (!r.rowsAffected[0]) throw conflito('O card não está em edição.');
    // Action Log (D-69): cada vez que o ponto focal salva a ficha como rascunho
    await evento(runQuery, { ciclo: card.idCiclo, tipo: 'RASCUNHO', quem, grupo: grupoDoUsuario((ctx && ctx.papeis) || [], 'editar'), card: card.id,
      comentario: temEdicao(secoes) ? 'salvou o rascunho' : 'limpou o rascunho (ficha vazia)' });
  }
  async function submeter(card, secoes, ctx) {
    return transacao(async (q) => {
      const v = await q('SELECT ISNULL(MAX(NO_VERSAO), 0) AS N FROM PM.AIP_GOAL_CARD_VERSAO WHERE ID_GOAL_CARD = @id', { id: P.int(card.id) });
      const n = v.recordset[0].N + 1;
      const corr = card.estado === 'em_aprovacao'; // correção antes da decisão do 1º nível (D-61): nova versão, o card continua no 1º nível
      const motivo = card.estado === 'em_revisao' || corr ? 'RESUBMISSAO' : n > 1 ? 'REABERTURA' : 'SUBMISSAO';
      // Nível em que o card entra (D-53): o primeiro nível ativo que vale para a unidade; devolvido, volta ao nível que pediu a correção
      // (ou ao primeiro nível seguinte, se aquele saiu do fluxo)
      let minNo = card.estado === 'em_revisao' && card.nivelAprov ? card.nivelAprov.no : 0;
      // Card aprovado e reaberto pela administração (D-83): ao reenviar, volta ao último nível que decidiu a versão anterior
      // (o que deu a aprovação final), sem refazer os níveis anteriores. Sem decisão registrada, entra pelo 1º nível como antes.
      if (motivo === 'REABERTURA') {
        const ult = await q(`SELECT TOP (1) na.NO_NIVEL FROM PM.AIP_DECISAO_NIVEL d
          JOIN PM.AIP_GOAL_CARD_VERSAO vv ON vv.ID_VERSAO = d.ID_VERSAO AND vv.ID_GOAL_CARD = @id AND vv.NO_VERSAO = @ant
          JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = d.ID_NIVEL_APROVACAO ORDER BY na.NO_NIVEL DESC`, { id: P.int(card.id), ant: P.sm(n - 1) });
        if (ult.recordset[0]) minNo = Number(ult.recordset[0].NO_NIVEL) || 0;
      }
      const alvo = await q(`SELECT TOP (1) na.ID_NIVEL_APROVACAO FROM PM.AIP_NIVEL_APROVACAO na ${JUNTA_JANELA('na')}
        WHERE na.ID_CICLO = @ciclo AND na.SG_ATIVO = 'S' AND ${NIVEL_APLICA('na', '@un')}
          AND (@no = 0 OR et.NO_ORDEM >= ${ORDEM_DA_JANELA}) ORDER BY et.NO_ORDEM`,
      { ciclo: P.int(card.idCiclo), no: P.int(minNo), un: P.int(card.nivelUn || NIVEL_BU) });
      if (!alvo.recordset[0]) throw conflito('Nenhuma janela de aprovação cadastrada para esta unidade neste ciclo. Peça ao administrador: em Administração > Ciclo, a etapa precisa ter a atividade "Nível N".');
      const u = await q(`UPDATE PM.AIP_GOAL_CARD SET TP_ESTADO = 'EM_APROVACAO', NO_VERSAO_OFICIAL = NULL, DS_RASCUNHO = NULL, ID_NIVEL_APROVACAO = @nivel, CD_MATRICULA = @mat, DT_ATUALIZACAO = SYSDATETIME()
        WHERE ID_GOAL_CARD = @id AND (TP_ESTADO IN ('RASCUNHO', 'EM_REVISAO')
          OR (@corr = 1 AND TP_ESTADO = 'EM_APROVACAO' AND (ID_NIVEL_APROVACAO = @atual OR (@atual IS NULL AND ID_NIVEL_APROVACAO IS NULL))))`,
      { id: P.int(card.id), mat: P.vc(ctx.quem), nivel: P.int(alvo.recordset[0].ID_NIVEL_APROVACAO), corr: P.int(corr ? 1 : 0), atual: P.int(card.nivelAprov ? card.nivelAprov.id : null) });
      if (!u.rowsAffected[0]) throw conflito(corr ? 'O 1º nível de aprovação acabou de analisar esta ficha: a correção não foi enviada.' : 'O card não está em edição.');
      await q(`INSERT PM.AIP_GOAL_CARD_VERSAO (ID_GOAL_CARD, NO_VERSAO, TP_MOTIVO, DS_CAMPOS, CD_MATRICULA_AUTOR) VALUES (@id, @n, @motivo, @ds, @mat)`,
        { id: P.int(card.id), n: P.sm(n), motivo: P.vc(motivo), ds: P.max(JSON.stringify(secoes)), mat: P.vc(ctx.quem) });
      // O que mudou em relação à versão anterior: vai no próprio evento, para
      // o Action Log poder dizer mais do que "resubmeteu como vN".
      const ant = n > 1 ? await q('SELECT TOP (1) DS_CAMPOS FROM PM.AIP_GOAL_CARD_VERSAO WHERE ID_GOAL_CARD = @id AND NO_VERSAO < @n ORDER BY NO_VERSAO DESC', { id: P.int(card.id), n: P.sm(n) }) : null;
      const mudou = secoesQueMudaram(ant && ant.recordset[0] ? json(ant.recordset[0].DS_CAMPOS, {}) : null, secoes);
      await evento(q, { ciclo: card.idCiclo, tipo: 'SUBMISSAO', quem: ctx.quem, grupo: grupoDoUsuario(ctx.papeis, 'editar'), card: card.id,
        comentario: corr ? `corrigiu e reenviou como v${n}, antes da decisão do 1º nível` : n > 1 ? `resubmeteu como v${n}` : 'submeteu a v1',
        antes: n > 1 ? `v${n - 1}` : null, depois: mudou.length ? `v${n}: ${mudou.join(', ')}` : `v${n}` });
      return { estado: 'em_aprovacao', versao: n };
    });
  }
  async function reabrir(card, ctx) {
    return transacao(async (q) => {
      const u = await q(`UPDATE PM.AIP_GOAL_CARD SET TP_ESTADO = 'RASCUNHO', NO_VERSAO_OFICIAL = NULL, ID_NIVEL_APROVACAO = NULL, CD_MATRICULA = @mat, DT_ATUALIZACAO = SYSDATETIME()
        WHERE ID_GOAL_CARD = @id AND TP_ESTADO = 'APROVADO'`, { id: P.int(card.id), mat: P.vc(ctx.quem) });
      if (!u.rowsAffected[0]) throw conflito('Só um card aprovado pode ser reaberto.');
      await evento(q, { ciclo: card.idCiclo, tipo: 'REABERTURA', quem: ctx.quem, grupo: 'ADMIN', card: card.id, comentario: `reabriu o card aprovado (v${card.versao})`, antes: 'Aprovado', depois: 'Rascunho' });
      return { estado: 'rascunho' };
    });
  }
  async function decidir(card, corpo, ctx) {
    const aprovar = corpo.decisao === 'aprovar';
    const revisao = corpo.revisao || {}, ajustes = corpo.ajustes || {};
    const marcadas = Object.keys(revisao).filter((k) => revisao[k] === 'ajustar');
    return transacao(async (q) => {
      const v = await q('SELECT TOP (1) ID_VERSAO, NO_VERSAO FROM PM.AIP_GOAL_CARD_VERSAO WHERE ID_GOAL_CARD = @id ORDER BY NO_VERSAO DESC', { id: P.int(card.id) });
      const ver = v.recordset[0];
      if (!ver) throw conflito('O card não tem versão submetida.');
      if (!card.nivelAprov) throw conflito('O card não está em um nível de aprovação.');
      const rev = P.max(JSON.stringify({ revisao, ajustes })), com = P.nv(String(corpo.comentario || '').trim() || null);
      // Decisão deste nível (D-53)
      await q(`INSERT PM.AIP_DECISAO_NIVEL (ID_VERSAO, ID_NIVEL_APROVACAO, TP_DECISAO, DS_COMENTARIO_DECISAO, DS_REVISAO_SECOES, CD_MATRICULA_DECISAO)
        VALUES (@idv, @nivel, @dec, @com, @rev, @mat)`, { idv: P.int(ver.ID_VERSAO), nivel: P.int(card.nivelAprov.id), dec: P.vc(aprovar ? 'APROVADO' : 'DEVOLVIDO'), com, rev, mat: P.vc(ctx.quem) });
      // Próximo nível ativo que vale para a unidade, depois deste
      let proximo = null;
      if (aprovar) {
        const pr = await q(`SELECT TOP (1) na.ID_NIVEL_APROVACAO, na.NM_AREA_APROVADORA, ${CAMPOS_JANELA} FROM PM.AIP_NIVEL_APROVACAO na ${JUNTA_JANELA('na')}
          WHERE na.ID_CICLO = @ciclo AND na.SG_ATIVO = 'S' AND et.NO_ORDEM > ${ORDEM_DA_JANELA} AND ${NIVEL_APLICA('na', '@un')} ORDER BY et.NO_ORDEM`,
        { ciclo: P.int(card.idCiclo), no: P.int(card.nivelAprov.no), un: P.int(card.nivelUn || NIVEL_BU) });
        proximo = pr.recordset[0] || null;
      }
      const final = !aprovar || !proximo; // devolveu, ou o último nível aprovou: fecha a versão
      if (final) {
        const d = await q(`UPDATE PM.AIP_GOAL_CARD_VERSAO SET TP_DECISAO = @dec, DS_COMENTARIO_DECISAO = @com, DS_REVISAO_SECOES = @rev, DT_DECISAO = SYSDATETIME(), CD_MATRICULA_DECISAO = @mat
          WHERE ID_VERSAO = @idv AND TP_DECISAO IS NULL`, { dec: P.vc(aprovar ? 'APROVADO' : 'DEVOLVIDO'), com, rev, mat: P.vc(ctx.quem), idv: P.int(ver.ID_VERSAO) });
        if (!d.rowsAffected[0]) throw conflito('Esta versão já foi decidida.');
      }
      const u = await q(`UPDATE PM.AIP_GOAL_CARD SET TP_ESTADO = @estado, NO_VERSAO_OFICIAL = @oficial, ID_NIVEL_APROVACAO = @nivel, DT_ATUALIZACAO = SYSDATETIME()
        WHERE ID_GOAL_CARD = @id AND TP_ESTADO = 'EM_APROVACAO'`,
      { estado: P.vc(!aprovar ? 'EM_REVISAO' : proximo ? 'EM_APROVACAO' : 'APROVADO'), oficial: P.sm(aprovar && !proximo ? ver.NO_VERSAO : null),
        nivel: P.int(!aprovar ? card.nivelAprov.id : proximo ? proximo.ID_NIVEL_APROVACAO : null), id: P.int(card.id) });
      if (!u.rowsAffected[0]) throw conflito('O card não está em aprovação.');
      const grupo = grupoDoUsuario(ctx.papeis, 'decidir'), area = card.nivelAprov.nome;
      const idDec = await evento(q, { ciclo: card.idCiclo, tipo: 'DECISAO', quem: ctx.quem, grupo, card: card.id, secao: marcadas[0] || null,
        comentario: aprovar ? (proximo ? `aprovou a v${ver.NO_VERSAO} no nível ${card.nivelAprov.no} (${area}); segue para ${proximo.NM_AREA_APROVADORA}` : `aprovou a v${ver.NO_VERSAO} no nível ${card.nivelAprov.no} (${area}); versão oficial`)
          : (String(corpo.comentario || '').trim() || `devolveu a v${ver.NO_VERSAO} para ajuste no nível ${card.nivelAprov.no} (${area})`),
        antes: 'Em aprovação', depois: aprovar ? (proximo ? 'Em aprovação' : 'Aprovado') : 'Devolvido para ajuste' });
      // O texto de cada item marcado para ajuste vira comentário da seção (o ponto focal vê no Goal Card)
      for (const s of marcadas) {
        const t = String(ajustes[s] || '').trim();
        if (t) await evento(q, { ciclo: card.idCiclo, tipo: 'COMENTARIO', quem: ctx.quem, grupo, card: card.id, secao: s, comentario: t.slice(0, 4000), pai: null, antes: null, depois: `decisão EV-${idDec}` });
      }
      return { estado: !aprovar ? 'em_revisao' : proximo ? 'em_aprovacao' : 'aprovado', proximoNivel: proximo ? proximo.NM_AREA_APROVADORA : null };
    });
  }
  // ── Aprovação em massa (T14) ──
  // Mesma decisão de decidir(), só que para vários cards de uma vez. O que
  // muda não é a regra, é a FORMA: em vez de 4 ou 5 idas ao banco por card,
  // cada lote faz um punhado de comandos em conjunto — a lista de cards entra
  // por uma tabela de parâmetros (IN (...)), não por um laço.
  //
  // Só APROVAR entra aqui. Devolver exige seção marcada e comentário de cada
  // uma, que é decisão card a card.
  const LOTE_APROVACAO = 50; // cards por transação: segura o bloqueio curto

  /** Lista de inteiros como parâmetros nomeados (@c0, @c1, …), para o IN.
   *  Nunca interpolar id direto no texto do SQL, mesmo vindo de número. */
  function listaInt(ids, prefixo) {
    const nomes = ids.map((_, i) => `@${prefixo}${i}`);
    const params = {};
    ids.forEach((v, i) => { params[`${prefixo}${i}`] = P.int(v); });
    return { sql: nomes.join(', '), params };
  }

  async function aprovarEmLote(cards, comentario, ctx) {
    const com = String(comentario || '').trim() || null;
    const grupo = grupoDoUsuario(ctx.papeis, 'decidir');
    const aprovados = [];
    // Card sem nível de aprovação (dado antigo) é pulado aqui, antes do lote:
    // decidir() recusa um desses, e um card assim não pode derrubar os outros.
    const pulados = cards.filter((c) => !c.nivelAprov).map((c) => ({ card: c.card, motivo: 'SEM_NIVEL' }));
    const fila = cards.filter((c) => c.nivelAprov);
    for (let i = 0; i < fila.length; i += LOTE_APROVACAO) {
      const lote = fila.slice(i, i + LOTE_APROVACAO);
      // eslint-disable-next-line no-await-in-loop
      const r = await aprovarUmLote(lote, com, grupo, ctx);
      aprovados.push(...r.aprovados);
      pulados.push(...r.pulados);
    }
    return { aprovados: aprovados.length, cards: aprovados, pulados };
  }

  async function aprovarUmLote(lote, com, grupo, ctx) {
    return transacao(async (q) => {
      const ids = lote.map((c) => c.id);
      const porId = new Map(lote.map((c) => [c.id, c]));
      const pulados = [];

      // 1) Última versão de cada card, numa consulta só
      const lv = listaInt(ids, 'c');
      const vs = await q(`SELECT v.ID_GOAL_CARD, v.ID_VERSAO, v.NO_VERSAO, v.TP_DECISAO
        FROM PM.AIP_GOAL_CARD_VERSAO v
        JOIN (SELECT ID_GOAL_CARD, MAX(NO_VERSAO) AS NO FROM PM.AIP_GOAL_CARD_VERSAO
               WHERE ID_GOAL_CARD IN (${lv.sql}) GROUP BY ID_GOAL_CARD) u
          ON u.ID_GOAL_CARD = v.ID_GOAL_CARD AND u.NO = v.NO_VERSAO`, lv.params);
      const versaoDe = new Map(vs.recordset.map((v) => [v.ID_GOAL_CARD, v]));

      // 2) Próximo nível ativo depois deste, por par (nível atual, nível da
      //    unidade). São poucos pares: uma consulta por par, não por card.
      const prox = new Map();
      for (const chave of new Set(lote.map((c) => `${c.nivelAprov.no}|${c.nivelUn || NIVEL_BU}`))) {
        const [no, un] = chave.split('|').map(Number);
        // eslint-disable-next-line no-await-in-loop
        const pr = await q(`SELECT TOP (1) na.ID_NIVEL_APROVACAO, na.NM_AREA_APROVADORA, ${CAMPOS_JANELA} FROM PM.AIP_NIVEL_APROVACAO na ${JUNTA_JANELA('na')}
          WHERE na.ID_CICLO = @ciclo AND na.SG_ATIVO = 'S' AND et.NO_ORDEM > ${ORDEM_DA_JANELA} AND ${NIVEL_APLICA('na', '@un')} ORDER BY et.NO_ORDEM`,
        { ciclo: P.int(ctx.idCiclo), no: P.int(no), un: P.int(un) });
        prox.set(chave, pr.recordset[0] || null);
      }

      // 3) Separa o que dá para aprovar agora. Versão já decidida por outra
      //    pessoa entre a abertura da tela e o clique vira "pulado", não erro:
      //    o lote inteiro não pode cair por causa de um card.
      const aptos = [];
      for (const c of lote) {
        const v = versaoDe.get(c.id);
        if (!v) { pulados.push({ card: c.card, motivo: 'SEM_VERSAO' }); continue; }
        if (v.TP_DECISAO) { pulados.push({ card: c.card, motivo: 'JA_DECIDIDO' }); continue; }
        aptos.push({ c, v, proximo: prox.get(`${c.nivelAprov.no}|${c.nivelUn || NIVEL_BU}`) || null });
      }
      if (!aptos.length) return { aprovados: [], pulados };

      // 4) Decisão deste nível (D-53): uma linha por card, num INSERT só
      const rev = JSON.stringify({ revisao: {}, ajustes: {} });
      const valores = [], pIns = {};
      aptos.forEach((a, i) => {
        valores.push(`(@v${i}, @n${i}, 'APROVADO', @com, @rev, @mat)`);
        pIns[`v${i}`] = P.int(a.v.ID_VERSAO);
        pIns[`n${i}`] = P.int(a.c.nivelAprov.id);
      });
      pIns.com = P.nv(com); pIns.rev = P.max(rev); pIns.mat = P.vc(ctx.quem);
      await q(`INSERT PM.AIP_DECISAO_NIVEL (ID_VERSAO, ID_NIVEL_APROVACAO, TP_DECISAO, DS_COMENTARIO_DECISAO, DS_REVISAO_SECOES, CD_MATRICULA_DECISAO)
        VALUES ${valores.join(', ')}`, pIns);

      // 5) Quem fecha a versão (último nível) e quem segue para o próximo
      const finais = aptos.filter((a) => !a.proximo);
      if (finais.length) {
        const lf = listaInt(finais.map((a) => a.v.ID_VERSAO), 'v');
        // O WHERE TP_DECISAO IS NULL é a mesma trava de decidir(): se alguém
        // decidiu no meio do caminho, a linha não casa e nada é sobrescrito.
        const d = await q(`UPDATE PM.AIP_GOAL_CARD_VERSAO SET TP_DECISAO = 'APROVADO', DS_COMENTARIO_DECISAO = @com,
            DS_REVISAO_SECOES = @rev, DT_DECISAO = SYSDATETIME(), CD_MATRICULA_DECISAO = @mat
          WHERE ID_VERSAO IN (${lf.sql}) AND TP_DECISAO IS NULL`,
        { ...lf.params, com: P.nv(com), rev: P.max(rev), mat: P.vc(ctx.quem) });
        if (d.rowsAffected[0] !== finais.length) throw conflito('Uma das versões foi decidida por outra pessoa. Atualize a fila e tente de novo.');
        // Versão oficial = a que foi aprovada; como o número varia por card,
        // sai do próprio registro (JOIN), sem um UPDATE por card.
        const lc = listaInt(finais.map((a) => a.c.id), 'g');
        const u = await q(`UPDATE g SET g.TP_ESTADO = 'APROVADO', g.NO_VERSAO_OFICIAL = v.NO_VERSAO, g.ID_NIVEL_APROVACAO = NULL, g.DT_ATUALIZACAO = SYSDATETIME()
          FROM PM.AIP_GOAL_CARD g JOIN PM.AIP_GOAL_CARD_VERSAO v ON v.ID_GOAL_CARD = g.ID_GOAL_CARD AND v.TP_DECISAO = 'APROVADO'
            AND v.NO_VERSAO = (SELECT MAX(NO_VERSAO) FROM PM.AIP_GOAL_CARD_VERSAO x WHERE x.ID_GOAL_CARD = g.ID_GOAL_CARD)
          WHERE g.ID_GOAL_CARD IN (${lc.sql}) AND g.TP_ESTADO = 'EM_APROVACAO'`, lc.params);
        if (u.rowsAffected[0] !== finais.length) throw conflito('Um dos cards saiu da aprovação. Atualize a fila e tente de novo.');
      }
      // Os que seguem: um UPDATE por nível de destino (são poucos)
      for (const idNivel of new Set(aptos.filter((a) => a.proximo).map((a) => a.proximo.ID_NIVEL_APROVACAO))) {
        const doNivel = aptos.filter((a) => a.proximo && a.proximo.ID_NIVEL_APROVACAO === idNivel);
        const ln = listaInt(doNivel.map((a) => a.c.id), 'g');
        // eslint-disable-next-line no-await-in-loop
        const u = await q(`UPDATE PM.AIP_GOAL_CARD SET ID_NIVEL_APROVACAO = @nivel, DT_ATUALIZACAO = SYSDATETIME()
          WHERE ID_GOAL_CARD IN (${ln.sql}) AND TP_ESTADO = 'EM_APROVACAO'`, { ...ln.params, nivel: P.int(idNivel) });
        if (u.rowsAffected[0] !== doNivel.length) throw conflito('Um dos cards saiu da aprovação. Atualize a fila e tente de novo.');
      }

      // 6) Action Log: uma linha por card, num INSERT só. Aqui não se usa o
      //    evento() porque ele devolve o ID de uma linha — e nada aqui precisa
      //    do ID (aprovar não gera comentário de seção).
      const ev = [], pEv = { ciclo: P.int(ctx.idCiclo), mat: P.vc(ctx.quem), grupo: P.vc(grupo || null) };
      aptos.forEach((a, i) => {
        const area = a.c.nivelAprov.nome;
        const texto = a.proximo
          ? `aprovou a v${a.v.NO_VERSAO} no nível ${a.c.nivelAprov.no} (${area}); segue para ${a.proximo.NM_AREA_APROVADORA}`
          : `aprovou a v${a.v.NO_VERSAO} no nível ${a.c.nivelAprov.no} (${area}); versão oficial`;
        ev.push(`(@ciclo, 'DECISAO', @mat, @grupo, @k${i}, NULL, @t${i}, NULL, @a${i}, @d${i})`);
        pEv[`k${i}`] = P.int(a.c.id);
        pEv[`t${i}`] = P.nv(`${texto}${com ? ' — ' + com : ''}`.slice(0, 4000));
        pEv[`a${i}`] = P.max('Em aprovação');
        pEv[`d${i}`] = P.max(a.proximo ? 'Em aprovação' : 'Aprovado');
      });
      // OUTPUT para saber os IDs: a fila de notificação precisa deles, e SCOPE_IDENTITY() só devolve o último.
      const gravados = await q(`DECLARE @novos TABLE (ID INT);
        INSERT PM.AIP_EVENTO_LOG (ID_CICLO, TP_EVENTO, CD_MATRICULA, TP_GRUPO, ID_GOAL_CARD, CD_SECAO, DS_COMENTARIO, ID_EVENTO_PAI, DS_ANTES, DS_DEPOIS)
        OUTPUT inserted.ID_EVENTO INTO @novos
        VALUES ${ev.join(', ')};
        SELECT ID FROM @novos;`, pEv);
      await enfileirarNotificacoes(q, (gravados.recordset || []).map((l) => l.ID));

      return { aprovados: aptos.map((a) => ({ card: a.c.card, estado: a.proximo ? 'em_aprovacao' : 'aprovado', proximoNivel: a.proximo ? a.proximo.NM_AREA_APROVADORA : null })), pulados };
    });
  }

  async function comentar(card, secao, texto, ctx) {
    const id = await transacao((q) => evento(q, { ciclo: card.idCiclo, tipo: 'COMENTARIO', quem: ctx.quem, grupo: grupoDoUsuario(ctx.papeis), card: card.id, secao, comentario: texto }));
    return { id: `EV-${id}`, secao, autor: ctx.nome, papel: 'aprovador', quando: isoDia(new Date()), texto, respostas: [] };
  }
  async function registrarNegado(ctx, detalhe) {
    if (!ctx || !ctx.quem || !ctx.idCiclo) return;
    await transacao((q) => evento(q, { ciclo: ctx.idCiclo, tipo: 'ACESSO_NEGADO', quem: ctx.quem, grupo: grupoDoUsuario(ctx.papeis), comentario: detalhe }));
  }

  // Código do Goal Card por site: GC-<3 letras>-<nº da meta>, único no ciclo
  function prefixos(nome) {
    const l = semAcento(nome).toUpperCase().replace(/[^A-Z]/g, '');
    const c = l.length >= 3 ? [l.slice(0, 3), l[0] + l[1] + l[l.length - 1], l[0] + l.slice(-2), l[0] + l[2] + l[l.length - 1]] : [(l + 'XX').slice(0, 2)];
    return [...new Set(c)];
  }
  // Cria os Goal Cards que faltam: um por site ativo × meta da BU com peso (e a meta nº 0, se houver pontos herdados)
  async function sincronizarCards(q, idCiclo, quem) {
    // Meta 0 ("resultado do nível acima") da BU e do COO; a do COO guarda em VL_PESO os pontos herdados do CEO (D-44)
    await q(`IF NOT EXISTS (SELECT 1 FROM PM.AIP_META WHERE ID_CICLO = @ciclo AND CD_NIVEL = 'BU' AND NO_META = 0)
      INSERT PM.AIP_META (ID_CICLO, CD_NIVEL, NO_META, NM_TITULO, TP_META, TP_ORIENTACAO) VALUES (@ciclo, 'BU', 0, @tit, 'FORMULA', 'MAIOR');
      IF EXISTS (SELECT 1 FROM PM.AIP_META WHERE ID_CICLO = @ciclo AND CD_NIVEL = 'COO' AND NO_META = 0)
        UPDATE m SET VL_PESO = c.QTDE_PONTOS_HERDADOS_COO, SG_ATIVA = 'S' FROM PM.AIP_META m JOIN PM.AIP_CICLO c ON c.ID_CICLO = m.ID_CICLO WHERE m.ID_CICLO = @ciclo AND m.CD_NIVEL = 'COO' AND m.NO_META = 0
      ELSE INSERT PM.AIP_META (ID_CICLO, CD_NIVEL, NO_META, NM_TITULO, TP_META, TP_ORIENTACAO, VL_PESO)
        SELECT @ciclo, 'COO', 0, @titCoo, 'FORMULA', 'MAIOR', QTDE_PONTOS_HERDADOS_COO FROM PM.AIP_CICLO WHERE ID_CICLO = @ciclo`,
    { ciclo: P.int(idCiclo), tit: P.nv(TITULO_RESULTADO, 100), titCoo: P.nv("CEO's Scorecard Result", 100) });
    // Unidades fora das BUs (CEO, COO e níveis abaixo da BU com metas no ciclo) entram no ciclo para receber Goal Cards
    await q(`INSERT PM.AIP_CICLO_SITE (ID_CICLO, ID_SITE, SG_ATIVA, NM_AREA, NM_RESPONSAVEL_AREA)
      SELECT @ciclo, u.ID_UNIDADE_ORGANIZACIONAL, 'S', u.NM_AREA, u.NM_RESPONSAVEL_AREA FROM PM.UNIDADE_ORGANIZACIONAL u
      WHERE u.NO_NIVEL_HIERARQUIA <> ${NIVEL_BU} AND u.NO_NIVEL_HIERARQUIA > 1
        AND EXISTS (SELECT 1 FROM PM.AIP_META m WHERE m.ID_CICLO = @ciclo AND m.SG_ATIVA = 'S' AND m.CD_NIVEL = CASE u.NO_NIVEL_HIERARQUIA WHEN 2 THEN 'CEO' WHEN 3 THEN 'COO' ELSE 'N' + CAST(u.NO_NIVEL_HIERARQUIA AS VARCHAR(2)) END)
        AND NOT EXISTS (SELECT 1 FROM PM.AIP_CICLO_SITE cs WHERE cs.ID_CICLO = @ciclo AND cs.ID_SITE = u.ID_UNIDADE_ORGANIZACIONAL)`, { ciclo: P.int(idCiclo) });
    // Cards que faltam: meta × unidade do mesmo nível com peso (CEO/COO: peso da meta; BU e N5+: peso por unidade; meta 0: pontos herdados)
    const faltam = await q(`SELECT m.ID_META, m.NO_META, cs.ID_SITE, ${NOME_SITE('s')} AS NM_SITE
      FROM PM.AIP_META m
      JOIN PM.AIP_CICLO c ON c.ID_CICLO = m.ID_CICLO
      JOIN PM.AIP_CICLO_SITE cs ON cs.ID_CICLO = m.ID_CICLO AND cs.SG_ATIVA = 'S'
      JOIN ${SITES} s ON s.ID_SITE = cs.ID_SITE
        AND s.NO_NIVEL_HIERARQUIA = CASE m.CD_NIVEL WHEN 'CEO' THEN 2 WHEN 'COO' THEN 3 WHEN 'BU' THEN ${NIVEL_BU} ELSE CAST(SUBSTRING(m.CD_NIVEL, 2, 1) AS INT) END
      LEFT JOIN PM.AIP_META_PESO mp ON mp.ID_META = m.ID_META AND mp.ID_SITE = cs.ID_SITE
      WHERE m.ID_CICLO = @ciclo AND m.SG_ATIVA = 'S' AND (CASE WHEN m.CD_NIVEL IN ('CEO', 'COO') OR (m.NO_META = 0 AND m.CD_NIVEL <> 'BU') THEN m.VL_PESO WHEN m.NO_META = 0 THEN c.QTDE_PONTOS_HERDADOS_BU ELSE mp.VL_PESO END) > 0
        AND NOT EXISTS (SELECT 1 FROM PM.AIP_GOAL_CARD gc WHERE gc.ID_META = m.ID_META AND gc.ID_SITE = cs.ID_SITE)`, { ciclo: P.int(idCiclo) });
    if (!faltam.recordset.length) return 0;
    const usados = await q(`SELECT gc.CD_GOAL_CARD, gc.ID_SITE FROM PM.AIP_GOAL_CARD gc JOIN PM.AIP_META m ON m.ID_META = gc.ID_META WHERE m.ID_CICLO = @ciclo`, { ciclo: P.int(idCiclo) });
    // Prefixo de cada site: o que ele já usa no ciclo, senão o primeiro livre
    const prefSite = new Map(), donoPref = new Map();
    usados.recordset.forEach((u) => { const pf = u.CD_GOAL_CARD.split('-')[1]; prefSite.set(u.ID_SITE, pf); donoPref.set(pf, u.ID_SITE); });
    for (const f of faltam.recordset) {
      if (!prefSite.has(f.ID_SITE)) {
        const pf = prefixos(f.NM_SITE).find((x) => !donoPref.has(x));
        if (!pf) throw new Error(`sem código livre de Goal Card para o site ${f.NM_SITE}`);
        prefSite.set(f.ID_SITE, pf); donoPref.set(pf, f.ID_SITE);
      }
      await q(`INSERT PM.AIP_GOAL_CARD (CD_GOAL_CARD, ID_META, ID_SITE, CD_MATRICULA) VALUES (@cd, @meta, @site, @mat)`,
        { cd: P.vc(`GC-${prefSite.get(f.ID_SITE)}-${pad2(f.NO_META)}`), meta: P.int(f.ID_META), site: P.int(f.ID_SITE), mat: P.vc(quem) });
    }
    return faltam.recordset.length;
  }

  async function siteIdsPorNome(q, nomes) {
    const r = await q('SELECT ID_UNIDADE_ORGANIZACIONAL AS ID_SITE, NM_UNIDADE_ORGANIZACIONAL AS NM_SITE FROM PM.UNIDADE_ORGANIZACIONAL');
    const mapa = new Map();
    r.recordset.forEach((s) => { const k = chaveSite(s.NM_SITE); if (!mapa.has(k)) mapa.set(k, s.ID_SITE); });
    return (nomes || []).map((n) => mapa.get(chaveSite(n)) || null);
  }

  // Grava uma aba da Administração (já validada pelo router). Devolve { erros } quando algo não existe no banco.
  async function salvarConfiguracao(aba, d, ctx, base) {
    if (!base._aberto) throw conflito('O ciclo está fechado: reabra-o para alterar.');
    const idCiclo = base._idCiclo;
    return transacao(async (q) => {
      let detalhe = '';
      if (aba === 'ciclo') {
        await q('UPDATE PM.AIP_CICLO SET NO_ANO = @ano, NM_CICLO = @nome WHERE ID_CICLO = @ciclo', { ano: P.sm(d.ano), nome: P.nv(String(d.nome).trim(), 100), ciclo: P.int(idCiclo) });
        // Etapas (D-55): nome em português e inglês, datas e as acrescentadas; só as acrescentadas saem, e só do fim da lista
        const et = d.etapas.map((e, i) => ({ no: i + 1, cd: ETAPAS_FIXAS.includes(e.id) ? e.id : `e${i + 1}`, ini: e.inicio || (d.etapas[i - 1] || {}).fim || null, fim: e.fim,
          nome: String(e.nome).trim().slice(0, 100), en: String(e.nomeEn || e.nome).trim().slice(0, 100), atv: codigoAtividade(e) }));
        await q(`DELETE FROM PM.AIP_CICLO_ETAPA WHERE ID_CICLO = @ciclo AND NO_ORDEM > @n AND CD_ETAPA NOT IN ('desdobramento', 'proposta', 'calibracao', 'oficial')`, { ciclo: P.int(idCiclo), n: P.sm(et.length) });
        for (const e of et) {
          await q(`IF EXISTS (SELECT 1 FROM PM.AIP_CICLO_ETAPA WHERE ID_CICLO = @ciclo AND NO_ORDEM = @no)
              UPDATE PM.AIP_CICLO_ETAPA SET NM_ETAPA = @nome, NM_ETAPA_EN = @en, DT_INICIO = @ini, DT_FIM = @fim, CD_ATIVIDADE = @atv WHERE ID_CICLO = @ciclo AND NO_ORDEM = @no
            ELSE INSERT PM.AIP_CICLO_ETAPA (ID_CICLO, NO_ORDEM, CD_ETAPA, NM_ETAPA, NM_ETAPA_EN, DT_INICIO, DT_FIM, CD_ATIVIDADE) VALUES (@ciclo, @no, @cd, @nome, @en, @ini, @fim, @atv)`,
          { ciclo: P.int(idCiclo), no: P.sm(e.no), cd: P.vc(e.cd, 20), nome: P.nv(e.nome, 100), en: P.nv(e.en, 100), ini: P.dt(e.ini), fim: P.dt(e.fim), atv: P.vc(e.atv, 10) });
        }
        detalhe = 'alterou o nome e as etapas do ciclo';
      }
      if (aba === 'parametros') {
        const nv = Object.fromEntries((d.niveis || []).map((n) => [n.id, Number(n.herdado) || 0]));
        await q('UPDATE PM.AIP_CICLO SET QTDE_PONTOS_HERDADOS_COO = @coo, QTDE_PONTOS_HERDADOS_BU = @bu WHERE ID_CICLO = @ciclo',
          { coo: P.sm(nv.coo != null ? nv.coo : base.niveis[1].herdado), bu: P.sm(nv.bu != null ? nv.bu : base.niveis[2].herdado), ciclo: P.int(idCiclo) });
        detalhe = `pontos herdados: COO ${nv.coo} · BU ${nv.bu}`;
      }
      if (aba === 'bus') {
        // Unidades organizacionais (D-40): estrutura (org) + BUs (nível 4). id = existente; chave = nova (o pai pode ser uma chave)
        const lista = (d.org || []).concat(d.bus || []);
        const existentes = (await q('SELECT ID_UNIDADE_ORGANIZACIONAL AS ID FROM PM.UNIDADE_ORGANIZACIONAL')).recordset.map((x) => Number(x.ID));
        const ficam = new Set(lista.filter((u) => u.id).map((u) => Number(u.id)));
        const sair = existentes.filter((id) => !ficam.has(id));
        // Excluir só unidade sem filhas que ficam e sem Goal Card submetido ou comentado; o resto (pesos, papéis, cards vazios) sai junto
        for (const id of sair) {
          const v = (await q(`SELECT
              (SELECT COUNT(*) FROM PM.UNIDADE_ORGANIZACIONAL f WHERE f.ID_UNIDADE_PAI = @id) AS FILHAS,
              (SELECT COUNT(*) FROM PM.AIP_GOAL_CARD gc WHERE gc.ID_SITE = @id AND (EXISTS (SELECT 1 FROM PM.AIP_GOAL_CARD_VERSAO v WHERE v.ID_GOAL_CARD = gc.ID_GOAL_CARD)
                 OR EXISTS (SELECT 1 FROM PM.AIP_EVENTO_LOG e WHERE e.ID_GOAL_CARD = gc.ID_GOAL_CARD))) AS CARDS`, { id: P.int(id) })).recordset[0];
          const filhasSaem = (await q('SELECT ID_UNIDADE_ORGANIZACIONAL AS ID FROM PM.UNIDADE_ORGANIZACIONAL WHERE ID_UNIDADE_PAI = @id', { id: P.int(id) })).recordset.every((x) => sair.includes(Number(x.ID)));
          if (v.CARDS || (v.FILHAS && !filhasSaem)) return { erros: [{ campo: 'bus', codigo: 'VINCULO', id }] };
        }
        // Grava em ordem de nível (o pai antes da filha); chave nova → id
        const idDe = new Map();
        const resolver = (p) => (p == null || p === '' ? null : typeof p === 'number' || /^\d+$/.test(String(p)) ? Number(p) : idDe.get(String(p)) || null);
        for (const u of lista.slice().sort((a, b) => Number(a.nivel) - Number(b.nivel))) {
          const prm = { nome: P.nv(String(u.sigla || u.nome).trim(), 100), nivel: P.sm(Number(u.nivel)), pai: P.int(resolver(u.pai)), area: P.nv(String(u.area || '').trim() || null, 100),
            resp: P.nv(String(u.responsavel || '').trim() || null, 150), escopo: P.nv(String(u.escopo || u.pais || '').trim(), 50), mat: P.vc(ctx.quem) };
          if (u.id) {
            await q(`UPDATE PM.UNIDADE_ORGANIZACIONAL SET NM_UNIDADE_ORGANIZACIONAL = @nome, NO_NIVEL_HIERARQUIA = @nivel, ID_UNIDADE_PAI = @pai, NM_AREA = @area,
                NM_RESPONSAVEL_AREA = @resp, NM_ESCOPO_ATUACAO = @escopo, CD_MATRICULA = @mat, DT_ATUALIZACAO = SYSDATETIME() WHERE ID_UNIDADE_ORGANIZACIONAL = @id`, { ...prm, id: P.int(u.id) });
            idDe.set(String(u.id), Number(u.id));
          } else {
            const r = await q(`INSERT PM.UNIDADE_ORGANIZACIONAL (NM_UNIDADE_ORGANIZACIONAL, NO_NIVEL_HIERARQUIA, ID_UNIDADE_PAI, NM_AREA, NM_RESPONSAVEL_AREA, NM_ESCOPO_ATUACAO, CD_MATRICULA)
              VALUES (@nome, @nivel, @pai, @area, @resp, @escopo, @mat); SELECT CAST(SCOPE_IDENTITY() AS INT) AS ID;`, prm);
            idDe.set(String(u.chave || u.nome), r.recordset[0].ID); u.id = r.recordset[0].ID;
          }
        }
        // Exclusões (filhas antes das mães): o que depende da unidade e não tem histórico sai junto
        for (const id of sair.slice().reverse()) {
          await q(`DELETE FROM PM.AIP_META_PESO WHERE ID_SITE = @id; DELETE FROM PM.AIP_PAPEL WHERE ID_SITE = @id;
            DELETE FROM PM.AIP_GOAL_CARD WHERE ID_SITE = @id; DELETE FROM PM.AIP_CICLO_SITE WHERE ID_SITE = @id;
            DELETE FROM PM.UNIDADE_ORGANIZACIONAL WHERE ID_UNIDADE_ORGANIZACIONAL = @id;`, { id: P.int(id) });
        }
        // Participação das BUs neste ciclo, com a área e o responsável do ciclo
        for (const b of d.bus || []) {
          const prm = { ciclo: P.int(idCiclo), site: P.int(b.id), ativa: P.vc(b.ativa ? 'S' : 'N', 1), area: P.nv(String(b.area || '').trim() || null, 100), resp: P.nv(String(b.responsavel || '').trim() || null, 150) };
          await q(`IF EXISTS (SELECT 1 FROM PM.AIP_CICLO_SITE WHERE ID_CICLO = @ciclo AND ID_SITE = @site)
              UPDATE PM.AIP_CICLO_SITE SET SG_ATIVA = @ativa, NM_AREA = @area, NM_RESPONSAVEL_AREA = @resp WHERE ID_CICLO = @ciclo AND ID_SITE = @site
            ELSE IF @ativa = 'S' INSERT PM.AIP_CICLO_SITE (ID_CICLO, ID_SITE, SG_ATIVA, NM_AREA, NM_RESPONSAVEL_AREA) VALUES (@ciclo, @site, @ativa, @area, @resp)`, prm);
        }
        // CEO, COO e níveis abaixo da BU também ativam e desativam no ciclo (D-66); o Presidente não tem Goal Card. Quem nunca esteve no ciclo e fica desativado não ganha linha
        for (const u of d.org || []) {
          if (!u.id || Number(u.nivel) < 2 || u.ativa == null) continue;
          const prm = { ciclo: P.int(idCiclo), site: P.int(u.id), ativa: P.vc(u.ativa ? 'S' : 'N', 1), area: P.nv(String(u.area || '').trim() || null, 100), resp: P.nv(String(u.responsavel || '').trim() || null, 150) };
          await q(`IF EXISTS (SELECT 1 FROM PM.AIP_CICLO_SITE WHERE ID_CICLO = @ciclo AND ID_SITE = @site)
              UPDATE PM.AIP_CICLO_SITE SET SG_ATIVA = @ativa WHERE ID_CICLO = @ciclo AND ID_SITE = @site
            ELSE IF @ativa = 'S' INSERT PM.AIP_CICLO_SITE (ID_CICLO, ID_SITE, SG_ATIVA, NM_AREA, NM_RESPONSAVEL_AREA) VALUES (@ciclo, @site, @ativa, @area, @resp)`, prm);
        }
        detalhe = `${lista.length} unidade(s); ${(d.bus || []).filter((b) => b.ativa).length} BU(s) ativas no ciclo`;
      }
      if (aba === 'excecoes') {
        const siglas = Object.keys(d.bus || {}), ids = await siteIdsPorNome(q, siglas);
        for (let i = 0; i < siglas.length; i++) {
          if (!ids[i]) continue;
          const v = d.bus[siglas[i]];
          await q('UPDATE PM.AIP_CICLO_SITE SET DS_EXCECAO = @txt, SG_EXCECAO_VER = @ver WHERE ID_CICLO = @ciclo AND ID_SITE = @site',
            { txt: P.nv(String(v.texto || '').trim() || null), ver: P.vc(v.ver === false ? 'N' : 'S', 1), ciclo: P.int(idCiclo), site: P.int(ids[i]) });
        }
        const antes = new Map(((base.excecoes || {}).cards || []).map((k) => [k.id, k.texto || '']));
        for (const k of d.cards || []) {
          if (!antes.has(k.id) || (antes.get(k.id) || '') === (k.texto || '')) continue;
          await q(`UPDATE gc SET gc.DS_EXCECAO = @txt FROM PM.AIP_GOAL_CARD gc JOIN PM.AIP_META m ON m.ID_META = gc.ID_META WHERE gc.ID_GOAL_CARD = @id AND m.ID_CICLO = @ciclo`,
            { txt: P.nv(String(k.texto || '').trim() || null, 2000), id: P.int(k.id), ciclo: P.int(idCiclo) });
        }
        detalhe = 'alterou as exceções e considerações das unidades e metas';
      }
      if (aba === 'niveis') {
        const lista = d.niveis || [];
        const atuais = (await q('SELECT ID_NIVEL_APROVACAO, NO_NIVEL FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @ciclo', { ciclo: P.int(idCiclo) })).recordset;
        const nos = new Set(lista.map((n) => Number(n.no)));
        // Nível que sai: só se não tiver decisão nem card esperando; os aprovadores dele saem junto
        for (const a of atuais.filter((x) => !nos.has(Number(x.NO_NIVEL)))) {
          const uso = (await q(`SELECT (SELECT COUNT(*) FROM PM.AIP_DECISAO_NIVEL WHERE ID_NIVEL_APROVACAO = @id) AS D, (SELECT COUNT(*) FROM PM.AIP_GOAL_CARD WHERE ID_NIVEL_APROVACAO = @id) AS C`, { id: P.int(a.ID_NIVEL_APROVACAO) })).recordset[0];
          if (uso.D || uso.C) return { erros: [{ campo: 'niveis', codigo: 'NIVEL_EM_USO', no: a.NO_NIVEL }] };
          await q('DELETE FROM PM.AIP_PAPEL WHERE ID_NIVEL_APROVACAO = @id; DELETE FROM PM.AIP_NIVEL_APROVACAO WHERE ID_NIVEL_APROVACAO = @id', { id: P.int(a.ID_NIVEL_APROVACAO) });
        }
        for (const n of lista) {
          const prm = { ciclo: P.int(idCiclo), no: P.sm(Number(n.no)), nome: P.nv(String(n.nome).trim(), 100), un: P.vc(Array.isArray(n.unidades) && n.unidades.length ? n.unidades.map(Number).sort().join(',') : null, 20), ativo: P.vc(n.ativo === false ? 'N' : 'S', 1), mat: P.vc(ctx.quem) };
          await q(`IF EXISTS (SELECT 1 FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @ciclo AND NO_NIVEL = @no)
              UPDATE PM.AIP_NIVEL_APROVACAO SET NM_AREA_APROVADORA = @nome, DS_NIVEIS_UNIDADE = @un, SG_ATIVO = @ativo, CD_MATRICULA = @mat, DT_ATUALIZACAO = SYSDATETIME() WHERE ID_CICLO = @ciclo AND NO_NIVEL = @no
            ELSE INSERT PM.AIP_NIVEL_APROVACAO (ID_CICLO, NO_NIVEL, NM_AREA_APROVADORA, DS_NIVEIS_UNIDADE, SG_ATIVO, CD_MATRICULA) VALUES (@ciclo, @no, @nome, @un, @ativo, @mat)`, prm);
        }
        detalhe = `${lista.length} nível(is) de aprovação`;
      }
      if (aba === 'grupos') {
        const siglas = [...new Set(d.membros.filter((m) => m.bu).map((m) => m.bu))], ids = await siteIdsPorNome(q, siglas);
        const idDe = new Map(siglas.map((s, i) => [s, ids[i]]));
        // Aprovação: o nível (pela ordem) e, se limitada, a BU; contribuidor: a BU; administrador: nada (D-53)
        const nivRows = (await q('SELECT ID_NIVEL_APROVACAO, NO_NIVEL FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @ciclo', { ciclo: P.int(idCiclo) })).recordset;
        const nivDe = new Map(nivRows.map((n) => [Number(n.NO_NIVEL), n.ID_NIVEL_APROVACAO]));
        const novos = d.membros.map((m) => ({ mat: String(m.matricula).trim(), grupo: GRUPO_PARA[m.grupo], site: m.grupo === 'admin' ? null : (m.bu ? idDe.get(m.bu) || null : null), nivel: m.grupo === 'aprovacao' ? nivDe.get(Number(m.nivel)) || null : null }));
        if (novos.some((m) => m.grupo === 'CONTRIBUIDOR' && !m.site)) return { erros: [{ campo: 'membros', codigo: 'BU' }] };
        if (novos.some((m) => m.grupo === 'APROVACAO' && !m.nivel)) return { erros: [{ campo: 'membros', codigo: 'NIVEL_APROVACAO' }] };
        const chave = (m) => `${m.mat}|${m.grupo}|${m.site || ''}|${m.nivel || ''}`;
        const atuais = await q('SELECT ID_PAPEL, CD_MATRICULA, TP_GRUPO, ID_SITE, ID_NIVEL_APROVACAO, SG_ATIVO FROM PM.AIP_PAPEL WHERE ID_CICLO = @ciclo', { ciclo: P.int(idCiclo) });
        const existe = new Map(atuais.recordset.map((p) => [chave({ mat: String(p.CD_MATRICULA).trim(), grupo: p.TP_GRUPO, site: p.ID_SITE, nivel: p.ID_NIVEL_APROVACAO }), p]));
        const quero = new Set(novos.map(chave));
        let inc = 0, exc = 0;
        for (const m of novos) {
          const p = existe.get(chave(m));
          if (!p) { await q('INSERT PM.AIP_PAPEL (ID_CICLO, CD_MATRICULA, TP_GRUPO, ID_SITE, ID_NIVEL_APROVACAO) VALUES (@ciclo, @mat, @grupo, @site, @nivel)', { ciclo: P.int(idCiclo), mat: P.vc(m.mat), grupo: P.vc(m.grupo), site: P.int(m.site), nivel: P.int(m.nivel) }); inc++; }
          else if (p.SG_ATIVO !== 'S') { await q("UPDATE PM.AIP_PAPEL SET SG_ATIVO = 'S', DT_ATUALIZACAO = SYSDATETIME() WHERE ID_PAPEL = @id", { id: P.int(p.ID_PAPEL) }); inc++; }
        }
        for (const [k, p] of existe) {
          if (p.SG_ATIVO === 'S' && !quero.has(k)) { await q("UPDATE PM.AIP_PAPEL SET SG_ATIVO = 'N', DT_ATUALIZACAO = SYSDATETIME() WHERE ID_PAPEL = @id", { id: P.int(p.ID_PAPEL) }); exc++; }
        }
        detalhe = `grupos: ${inc} inclusão(ões), ${exc} remoção(ões)`;
      }
      if (aba === 'metas') {
        // Unidades com peso por unidade: BUs e as dos níveis abaixo (N5+, D-43)
        const busMetas = (d.bus && d.bus.length ? d.bus : base.bus).map((b) => b.sigla).concat((d.org || base.org || []).map((u) => u.nome));
        const ids = await siteIdsPorNome(q, busMetas);
        const siteDe = new Map(busMetas.map((b, i) => [b, ids[i]]));
        const { metas } = await metasDoCiclo(idCiclo, q);
        const cooPorCodigo = new Map(metas.filter((m) => m.CD_NIVEL === 'COO' && m.NO_META > 0).map((m) => [codigoOrigem(base.ciclo.ano, m.NO_META), m.ID_META]));
        const niveisN = Object.keys(d.metasNivel || {}).filter((k) => /^n[5-9]$/.test(k));
        const porUnidade = (nv) => nv === 'bu' || /^n[5-9]$/.test(nv);
        for (const nivel of ['ceo', 'coo', 'bu'].concat(niveisN)) {
          const NV = nivel.toUpperCase(), lista = (d.metasNivel || {})[nivel] || [];
          const vistos = new Set();
          for (const m of lista) {
            const numero = Number(m.numero);
            if (!Number.isInteger(numero) || numero < 1 || numero > 999 || vistos.has(numero)) continue;
            vistos.add(numero);
            const peso = porUnidade(nivel) ? null : Number((m.pesos || {})[NV]) || 0;
            const atual = metas.find((x) => x.CD_NIVEL === NV && x.NO_META === numero);
            const origem = nivel === 'bu' ? (m.origem ? cooPorCodigo.get(m.origem) || null : atual ? atual.ID_META_ORIGEM : null) : null;
            const prm = { ciclo: P.int(idCiclo), nivel: P.vc(NV), no: P.sm(numero), tit: P.nv(String(m.titulo).trim().slice(0, 100), 100),
              tipo: P.vc(m.tipo === 'marcos' ? 'MARCOS' : 'FORMULA'), ori: P.vc(m.polaridade === 'menor' ? 'MENOR' : 'MAIOR'), peso: P.dec(peso), origem: P.int(origem) };
            let idMeta;
            if (atual) {
              await q(`UPDATE PM.AIP_META SET NM_TITULO = @tit, TP_META = @tipo, TP_ORIENTACAO = @ori, VL_PESO = @peso, ID_META_ORIGEM = @origem, SG_ATIVA = 'S'
                WHERE ID_CICLO = @ciclo AND CD_NIVEL = @nivel AND NO_META = @no`, prm);
              idMeta = atual.ID_META;
            } else {
              const r = await q(`INSERT PM.AIP_META (ID_CICLO, CD_NIVEL, NO_META, NM_TITULO, TP_META, TP_ORIENTACAO, VL_PESO, ID_META_ORIGEM)
                VALUES (@ciclo, @nivel, @no, @tit, @tipo, @ori, @peso, @origem); SELECT CAST(SCOPE_IDENTITY() AS INT) AS ID;`, prm);
              idMeta = r.recordset[0].ID;
            }
            if (porUnidade(nivel)) {
              await q('DELETE FROM PM.AIP_META_PESO WHERE ID_META = @id', { id: P.int(idMeta) });
              for (const [sigla, v] of Object.entries(m.pesos || {})) {
                if (Number(v) > 0 && siteDe.get(sigla)) await q('INSERT PM.AIP_META_PESO (ID_META, ID_SITE, VL_PESO) VALUES (@id, @site, @peso)', { id: P.int(idMeta), site: P.int(siteDe.get(sigla)), peso: P.dec(v) });
              }
            }
          }
          // Metas que saíram da tela ficam inativas (o histórico e os Goal Cards continuam no banco)
          for (const x of metas.filter((x) => x.CD_NIVEL === NV && x.NO_META > 0 && x.SG_ATIVA === 'S' && !vistos.has(x.NO_META))) {
            await q("UPDATE PM.AIP_META SET SG_ATIVA = 'N' WHERE ID_META = @id", { id: P.int(x.ID_META) });
          }
          // Nível N5+: a meta 0 ("Resultado do nível acima") guarda os pontos herdados
          if (/^n[5-9]$/.test(nivel)) {
            const herd = Number(((d.niveis || []).find((n) => n.id === nivel) || {}).herdado) || 0;
            await q(`IF EXISTS (SELECT 1 FROM PM.AIP_META WHERE ID_CICLO = @ciclo AND CD_NIVEL = @nivel AND NO_META = 0)
                UPDATE PM.AIP_META SET VL_PESO = @peso, SG_ATIVA = 'S' WHERE ID_CICLO = @ciclo AND CD_NIVEL = @nivel AND NO_META = 0
              ELSE INSERT PM.AIP_META (ID_CICLO, CD_NIVEL, NO_META, NM_TITULO, TP_META, TP_ORIENTACAO, VL_PESO) VALUES (@ciclo, @nivel, 0, @tit, 'FORMULA', 'MAIOR', @peso)`,
            { ciclo: P.int(idCiclo), nivel: P.vc(NV), peso: P.dec(herd), tit: P.nv(NV === 'N5' ? 'BU Result' : `Level ${Number(NV.slice(1)) - 1} Result`, 100) });
          }
        }
        // Nível retirado do desdobramento (×): todas as metas dele ficam inativas (o histórico continua no banco)
        for (const nv of [...new Set(metas.filter((x) => /^N[5-9]$/.test(x.CD_NIVEL) && x.SG_ATIVA === 'S').map((x) => x.CD_NIVEL))].filter((nv) => !niveisN.includes(nv.toLowerCase()))) {
          await q("UPDATE PM.AIP_META SET SG_ATIVA = 'N' WHERE ID_CICLO = @ciclo AND CD_NIVEL = @nivel", { ciclo: P.int(idCiclo), nivel: P.vc(nv) });
        }
        detalhe = 'alterou as metas e os pesos';
      }
      if (['bus', 'metas', 'parametros'].includes(aba)) await sincronizarCards(q, idCiclo, ctx.quem);
      await evento(q, { ciclo: idCiclo, tipo: 'CONFIGURACAO', quem: ctx.quem, grupo: 'ADMIN', secao: aba, comentario: detalhe });
      console.log(`${TAG} configuração gravada: aba ${aba}, ciclo ${idCiclo}, ${detalhe} (por ${ctx.quem})`);
      return { ok: true };
    });
  }

  // Ordem das metas de um nível (D-79): o administrador arrasta na Goals Matrix ou no AIP Goals; vale para todos.
  // numeros = todas as metas ativas do nível (menos a 0, que fica sempre no topo), na ordem nova.
  async function ordenarMetas(nivel, numeros, ctx) {
    return transacao(async (q) => {
      const r = await q("SELECT ID_META, NO_META FROM PM.AIP_META WHERE ID_CICLO = @ciclo AND CD_NIVEL = @nivel AND SG_ATIVA = 'S' AND NO_META > 0",
        { ciclo: P.int(ctx.idCiclo), nivel: P.vc(nivel, 20) });
      const atuais = r.recordset.map((m) => m.NO_META).sort((a, b) => a - b);
      if (atuais.length !== numeros.length || [...numeros].sort((a, b) => a - b).some((n, i) => n !== atuais[i])) return { erro: 'METAS' };
      for (let i = 0; i < numeros.length; i++) {
        await q('UPDATE PM.AIP_META SET NO_ORDEM = @ordem WHERE ID_CICLO = @ciclo AND CD_NIVEL = @nivel AND NO_META = @no',
          { ordem: P.sm(i + 1), ciclo: P.int(ctx.idCiclo), nivel: P.vc(nivel, 20), no: P.sm(numeros[i]) });
      }
      await evento(q, { ciclo: ctx.idCiclo, tipo: 'CONFIGURACAO', quem: ctx.quem, grupo: 'ADMIN', secao: 'metas', comentario: `reordenou as metas (${nivel}): ${numeros.join(', ')}` });
      console.log(`${TAG} ordem das metas ${nivel} no ciclo ${ctx.idCiclo}: ${numeros.join(', ')} (por ${ctx.quem})`);
      return { ok: true };
    });
  }

  // Fechar, reabrir ou abrir um novo ciclo no ano escolhido (cópia do atual: BUs, grupos, metas e pesos; datas no novo ano)
  async function acaoCiclo(acao, ano, ctx, etapas) {
    return transacao(async (q) => {
      const aberto = (await q("SELECT ID_CICLO FROM PM.AIP_CICLO WHERE SG_STATUS = 'S'")).recordset[0];
      if (acao === 'fechar') {
        const u = await q(`UPDATE PM.AIP_CICLO SET SG_STATUS = 'N', DT_FECHAMENTO = SYSDATETIME(), CD_MATRICULA_FECHAMENTO = @mat WHERE NO_ANO = @ano AND SG_STATUS = 'S';
          SELECT ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = @ano;`, { mat: P.vc(ctx.quem), ano: P.sm(ano) });
        if (!u.rowsAffected[0]) throw conflito('Esse ciclo não está aberto.');
        await evento(q, { ciclo: u.recordset[0].ID_CICLO, tipo: 'CICLO_FECHADO', quem: ctx.quem, grupo: 'ADMIN', secao: 'ciclo', comentario: 'fechou o ciclo', antes: 'Aberto', depois: 'Fechado' });
        return { ok: true };
      }
      if (aberto) throw conflito('Já existe um ciclo aberto: feche-o antes.');
      if (acao === 'reabrir') {
        const u = await q(`UPDATE PM.AIP_CICLO SET SG_STATUS = 'S', DT_FECHAMENTO = NULL, CD_MATRICULA_FECHAMENTO = NULL WHERE NO_ANO = @ano AND SG_STATUS = 'N';
          SELECT ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = @ano;`, { ano: P.sm(ano) });
        if (!u.rowsAffected[0]) throw conflito('Ciclo não encontrado.');
        await evento(q, { ciclo: u.recordset[0].ID_CICLO, tipo: 'CICLO_REABERTO', quem: ctx.quem, grupo: 'ADMIN', secao: 'ciclo', comentario: 'reabriu o ciclo', antes: 'Fechado', depois: 'Aberto' });
        return { ok: true };
      }
      // novo
      const atual = await cicloAtualLinha(q);
      if (!atual) throw conflito('Nenhum ciclo para copiar.');
      // Ano escolhido pelo administrador (maior que o atual, validado na API)
      const novoAno = Number.isInteger(ano) ? ano : atual.NO_ANO + 1;
      if ((await q('SELECT 1 AS X FROM PM.AIP_CICLO WHERE NO_ANO = @ano', { ano: P.sm(novoAno) })).recordset.length) throw conflito(`Já existe o ciclo AIP ${novoAno}.`);
      const r = await q(`INSERT PM.AIP_CICLO (NO_ANO, NM_CICLO, SG_STATUS, ID_CICLO_ORIGEM, CD_MATRICULA_CRIACAO, QTDE_PONTOS_HERDADOS_COO, QTDE_PONTOS_HERDADOS_BU)
        SELECT @ano, @nome, 'S', ID_CICLO, @mat, QTDE_PONTOS_HERDADOS_COO, QTDE_PONTOS_HERDADOS_BU
        FROM PM.AIP_CICLO WHERE ID_CICLO = @origem; SELECT CAST(SCOPE_IDENTITY() AS INT) AS ID;`,
      { ano: P.sm(novoAno), nome: P.nv(`AIP ${novoAno}`, 100), mat: P.vc(ctx.quem), origem: P.int(atual.ID_CICLO) });
      const novo = r.recordset[0].ID, prm = { novo: P.int(novo), origem: P.int(atual.ID_CICLO) };
      // Etapas do ciclo anterior (ordem e nomes, inclusive as acrescentadas); datas em branco (o administrador escolhe na aba Ciclo, D-35)
      // ou, se vierem do pop-up, as escolhidas (a 2ª etapa começa no fim da 1ª)
      await q(`INSERT PM.AIP_CICLO_ETAPA (ID_CICLO, NO_ORDEM, CD_ETAPA, NM_ETAPA, NM_ETAPA_EN, CD_ATIVIDADE)
        SELECT @novo, NO_ORDEM, CD_ETAPA, NM_ETAPA, NM_ETAPA_EN, CD_ATIVIDADE FROM PM.AIP_CICLO_ETAPA WHERE ID_CICLO = @origem`, prm);
      if (etapas && etapas.length) {
        for (let i = 0; i < etapas.length; i++) {
          await q('UPDATE PM.AIP_CICLO_ETAPA SET DT_INICIO = @ini, DT_FIM = @fim WHERE ID_CICLO = @novo AND NO_ORDEM = @no',
            { novo: P.int(novo), no: P.sm(i + 1), ini: P.dt(i === 0 ? etapas[i].inicio : etapas[i - 1].fim), fim: P.dt(etapas[i].fim) });
        }
      }
      await q(`INSERT PM.AIP_CICLO_SITE (ID_CICLO, ID_SITE, SG_ATIVA, NM_AREA, NM_RESPONSAVEL_AREA, DS_EXCECAO, SG_EXCECAO_VER)
        SELECT @novo, ID_SITE, SG_ATIVA, NM_AREA, NM_RESPONSAVEL_AREA, DS_EXCECAO, SG_EXCECAO_VER FROM PM.AIP_CICLO_SITE WHERE ID_CICLO = @origem`, prm);
      await q(`INSERT PM.AIP_NIVEL_APROVACAO (ID_CICLO, NO_NIVEL, NM_AREA_APROVADORA, DS_NIVEIS_UNIDADE, SG_ATIVO, CD_MATRICULA)
        SELECT @novo, NO_NIVEL, NM_AREA_APROVADORA, DS_NIVEIS_UNIDADE, SG_ATIVO, @mat FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @origem`, { ...prm, mat: P.vc(ctx.quem) });
      await q(`INSERT PM.AIP_PAPEL (ID_CICLO, CD_MATRICULA, TP_GRUPO, ID_SITE, ID_NIVEL_APROVACAO)
        SELECT @novo, p.CD_MATRICULA, p.TP_GRUPO, p.ID_SITE, nn.ID_NIVEL_APROVACAO FROM PM.AIP_PAPEL p
        LEFT JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = p.ID_NIVEL_APROVACAO
        LEFT JOIN PM.AIP_NIVEL_APROVACAO nn ON nn.ID_CICLO = @novo AND nn.NO_NIVEL = na.NO_NIVEL
        WHERE p.ID_CICLO = @origem AND p.SG_ATIVO = 'S'`, prm);
      await q(`INSERT PM.AIP_META (ID_CICLO, CD_NIVEL, NO_META, NO_ORDEM, NM_TITULO, TP_META, TP_ORIENTACAO, VL_PESO)
        SELECT @novo, CD_NIVEL, NO_META, NO_ORDEM, NM_TITULO, TP_META, TP_ORIENTACAO, VL_PESO FROM PM.AIP_META WHERE ID_CICLO = @origem AND SG_ATIVA = 'S'`, prm);
      // Origem (meta do COO) refeita entre as metas do novo ciclo, pelo nível e número
      await q(`UPDATE n SET n.ID_META_ORIGEM = nn.ID_META
        FROM PM.AIP_META n
        JOIN PM.AIP_META a ON a.ID_CICLO = @origem AND a.CD_NIVEL = n.CD_NIVEL AND a.NO_META = n.NO_META
        JOIN PM.AIP_META ao ON ao.ID_META = a.ID_META_ORIGEM
        JOIN PM.AIP_META nn ON nn.ID_CICLO = @novo AND nn.CD_NIVEL = ao.CD_NIVEL AND nn.NO_META = ao.NO_META
        WHERE n.ID_CICLO = @novo`, prm);
      await q(`INSERT PM.AIP_META_PESO (ID_META, ID_SITE, VL_PESO)
        SELECT n.ID_META, mp.ID_SITE, mp.VL_PESO
        FROM PM.AIP_META_PESO mp
        JOIN PM.AIP_META a ON a.ID_META = mp.ID_META AND a.ID_CICLO = @origem
        JOIN PM.AIP_META n ON n.ID_CICLO = @novo AND n.CD_NIVEL = a.CD_NIVEL AND n.NO_META = a.NO_META`, prm);
      await sincronizarCards(q, novo, ctx.quem);
      await evento(q, { ciclo: novo, tipo: 'CICLO_ABERTO', quem: ctx.quem, grupo: 'ADMIN', secao: 'ciclo', comentario: `abriu o ciclo a partir do ${atual.NM_CICLO}`, antes: null, depois: 'Aberto' });
      return { ok: true, novoCiclo: { id: `AIP-${novoAno}`, nome: `AIP ${novoAno}`, ano: novoAno } };
    });
  }

  return {
    fonte: 'banco', exemplo: false,
    // Fluxo de aprovação (D-74): dados brutos para o funil e a trilha de cada ficha — níveis do ciclo, versões, decisões por nível e primeiro/último rascunho
    fluxoAprovacao: async (hoje) => {
      const cc = await cicloCompleto(hoje); if (!cc) return null;
      const prm = { ciclo: P.int(cc.linha.ID_CICLO) };
      const [nv, vs, ds, rs] = [
        await runQuery('SELECT NO_NIVEL, NM_AREA_APROVADORA, DS_NIVEIS_UNIDADE FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @ciclo AND SG_ATIVO = \'S\' ORDER BY NO_NIVEL', prm),
        await runQuery(`SELECT gc.CD_GOAL_CARD, v.NO_VERSAO, v.TP_MOTIVO, v.DT_VERSAO, v.CD_MATRICULA_AUTOR FROM PM.AIP_GOAL_CARD_VERSAO v
          JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = v.ID_GOAL_CARD JOIN PM.AIP_META m ON m.ID_META = gc.ID_META WHERE m.ID_CICLO = @ciclo ORDER BY gc.CD_GOAL_CARD, v.NO_VERSAO`, prm),
        await runQuery(`SELECT gc.CD_GOAL_CARD, v.NO_VERSAO, na.NO_NIVEL, na.NM_AREA_APROVADORA, d.TP_DECISAO, d.DT_DECISAO, d.CD_MATRICULA_DECISAO, d.DS_COMENTARIO_DECISAO
          FROM PM.AIP_DECISAO_NIVEL d JOIN PM.AIP_GOAL_CARD_VERSAO v ON v.ID_VERSAO = d.ID_VERSAO JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = v.ID_GOAL_CARD
          JOIN PM.AIP_META m ON m.ID_META = gc.ID_META JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = d.ID_NIVEL_APROVACAO WHERE m.ID_CICLO = @ciclo ORDER BY gc.CD_GOAL_CARD, v.NO_VERSAO, na.NO_NIVEL`, prm),
        await runQuery(`SELECT gc.CD_GOAL_CARD, MIN(e.DT_EVENTO) AS DT_PRIMEIRO, MAX(e.DT_EVENTO) AS DT_ULTIMO FROM PM.AIP_EVENTO_LOG e JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = e.ID_GOAL_CARD
          WHERE e.ID_CICLO = @ciclo AND e.TP_EVENTO = 'RASCUNHO' GROUP BY gc.CD_GOAL_CARD`, prm),
      ];
      const nomes = await pessoas(vs.recordset.map((x) => x.CD_MATRICULA_AUTOR).concat(ds.recordset.map((x) => x.CD_MATRICULA_DECISAO)));
      return {
        niveis: nv.recordset.map((n) => ({ no: n.NO_NIVEL, nome: String(n.NM_AREA_APROVADORA).trim(), unidades: n.DS_NIVEIS_UNIDADE ? String(n.DS_NIVEIS_UNIDADE).split(',').map(Number) : null })),
        versoes: vs.recordset.map((v) => ({ card: v.CD_GOAL_CARD, no: v.NO_VERSAO, motivo: String(v.TP_MOTIVO || '').toLowerCase(), quando: isoHora(v.DT_VERSAO), quem: nomeDe(nomes, v.CD_MATRICULA_AUTOR) })),
        decisoes: ds.recordset.map((d) => ({ card: d.CD_GOAL_CARD, versao: d.NO_VERSAO, nivel: { no: d.NO_NIVEL, nome: String(d.NM_AREA_APROVADORA).trim() }, decisao: d.TP_DECISAO === 'APROVADO' ? 'aprovado' : 'devolvido',
          quando: isoHora(d.DT_DECISAO), quem: nomeDe(nomes, d.CD_MATRICULA_DECISAO), comentario: d.DS_COMENTARIO_DECISAO || '' })),
        rascunhos: rs.recordset.map((r) => ({ card: r.CD_GOAL_CARD, primeiro: isoHora(r.DT_PRIMEIRO), ultimo: isoHora(r.DT_ULTIMO) })),
      };
    },
    // Marca barata do que mudou no ciclo (D-68): última atualização dos cards, último evento do log e quantos cards esperam aprovação;
    // as telas abertas consultam de tempos em tempos e se atualizam sozinhas quando ela muda
    sinal: async () => {
      const r = await runQuery(`SELECT CONVERT(VARCHAR(30), (SELECT MAX(DT_ATUALIZACAO) FROM PM.AIP_GOAL_CARD), 126) AS C, (SELECT MAX(ID_EVENTO) FROM PM.AIP_EVENTO_LOG) AS E,
        (SELECT COUNT(*) FROM PM.AIP_GOAL_CARD WHERE TP_ESTADO = 'EM_APROVACAO') AS P, (SELECT COUNT(*) FROM PM.AIP_GOAL_CARD) AS T`);
      const x = r.recordset[0] || {};
      return [x.C, x.E, x.P, x.T].join('|');
    },
    contexto, ciclo: async (hoje) => { const cc = await cicloCompleto(hoje); return cc ? cc.ciclo : null; },
    painel, desdobramento, goalCard, versoes, actionLog, configuracao,
    buscarPessoas, hierarquiaMdm, salvarRascunho, submeter, reabrir, decidir, aprovarEmLote, comentar, registrarNegado, salvarConfiguracao, ordenarMetas, acaoCiclo,
    _sql: { SQL_CARDS }, // exposto para o teste de sintaxe
  };
}

module.exports = { criarFonteBanco };
