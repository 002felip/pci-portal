/* Estado do cronograma: um reducer puro com histórico (desfazer/refazer),
   cascata das dependências e cálculo do caminho crítico.
   Nada de banco: o mockup guarda no navegador (localStorage) e sabe voltar
   para o exemplo original. */

import { ENTREGAS, TRILHAS, LOTACAO } from './dados.js';
import { MESES_H, N_DIAS, diaFim, hojeDia, limitar, novoId } from './util.js';

/* O que fica guardado no navegador é versionado. A versão 1 trabalhava em
   MESES (inicio 0..23, dur 1..6); a 2 trabalha em DIAS. Ler um estado da
   versão 1 como se fosse da 2 empilharia tudo na primeira semana de janeiro,
   então o que não for da versão corrente é descartado — a tela volta ao
   exemplo em vez de aparecer quebrada. */
export const VERSAO = 2;
export const CHAVE = 'vbm-cronograma-metas-v' + VERSAO;
const CHAVES_ANTIGAS = ['vbm-cronograma-metas'];
const TETO_HISTORICO = 60;

export const inicial = () => ({
  entregas: ENTREGAS.map((e) => ({ ...e, deps: [...e.deps] })),
  trilhas: TRILHAS.map((t) => ({ ...t })),
  auto: true, // reposicionar sucessoras ao mover uma entrega
  passado: [],
  futuro: [],
});

/* ── Dependências ───────────────────────────────────────────────────── */

export function ordemTopologica(entregas) {
  const porId = new Map(entregas.map((e) => [e.id, e]));
  const visto = new Set();
  const emPilha = new Set();
  const saida = [];
  const visitar = (id) => {
    if (visto.has(id) || emPilha.has(id)) return; // ciclo: ignora a volta
    emPilha.add(id);
    const e = porId.get(id);
    (e ? e.deps : []).forEach((d) => porId.has(d) && visitar(d));
    emPilha.delete(id);
    visto.add(id);
    saida.push(id);
  };
  entregas.forEach((e) => visitar(e.id));
  return saida.map((id) => porId.get(id)).filter(Boolean);
}

export function criaCiclo(entregas, de, para) {
  // ligar `de` → `para` fecha ciclo se `de` já depende (direta ou
  // indiretamente) de `para`.
  const porId = new Map(entregas.map((e) => [e.id, e]));
  const pilha = [de];
  const visto = new Set();
  while (pilha.length) {
    const id = pilha.pop();
    if (id === para) return true;
    if (visto.has(id)) continue;
    visto.add(id);
    const e = porId.get(id);
    (e ? e.deps : []).forEach((d) => pilha.push(d));
  }
  return false;
}

// Empurra sucessoras para que nenhuma comece antes do fim das antecessoras.
// Só empurra para a frente: folga existente é preservada.
function cascata(entregas, fixo) {
  const porId = new Map(entregas.map((e) => [e.id, { ...e }]));
  ordemTopologica(entregas).forEach((base) => {
    const e = porId.get(base.id);
    if (!e || !e.deps.length) return;
    let minimo = 0;
    e.deps.forEach((d) => {
      const p = porId.get(d);
      if (p) minimo = Math.max(minimo, p.inicio + Math.max(p.dur, 0));
    });
    if (e.id !== fixo && e.inicio < minimo) {
      e.inicio = limitar(minimo, 0, N_DIAS - Math.max(e.dur, 1));
    }
  });
  return entregas.map((e) => porId.get(e.id) || e);
}

/* ── Caminho crítico (cadeia mais longa em meses) ────────────────────── */

export function caminhoCritico(entregas) {
  const porId = new Map(entregas.map((e) => [e.id, e]));
  const peso = new Map(); // maior fim alcançável terminando nesta entrega
  const anterior = new Map();
  ordemTopologica(entregas).forEach((e) => {
    let melhor = Math.max(e.dur, 1);
    let dono = null;
    e.deps.forEach((d) => {
      if (!porId.has(d)) return;
      const cand = (peso.get(d) || 0) + Math.max(e.dur, 1);
      if (cand > melhor) { melhor = cand; dono = d; }
    });
    peso.set(e.id, melhor);
    anterior.set(e.id, dono);
  });
  let fim = null;
  peso.forEach((v, id) => { if (!fim || v > peso.get(fim)) fim = id; });
  const cadeia = new Set();
  let passo = fim;
  while (passo) { cadeia.add(passo); passo = anterior.get(passo); }
  return cadeia;
}

/* ── Cadeia de uma entrega (antecessoras + sucessoras) ───────────────── */

export function cadeiaDe(entregas, id) {
  const porId = new Map(entregas.map((e) => [e.id, e]));
  const marcados = new Set([id]);
  const atras = [id];
  while (atras.length) {
    const a = porId.get(atras.pop());
    (a ? a.deps : []).forEach((d) => { if (!marcados.has(d)) { marcados.add(d); atras.push(d); } });
  }
  let mudou = true;
  while (mudou) {
    mudou = false;
    entregas.forEach((e) => {
      if (!marcados.has(e.id) && e.deps.some((d) => marcados.has(d))) { marcados.add(e.id); mudou = true; }
    });
  }
  return marcados;
}

/* ── Derivados: carga por mês e indicadores ──────────────────────────── */

export function cargaPorMes(entregas) {
  return MESES_H.map((m) => {
    const fimMes = m.inicio + m.dias - 1;
    let soma = 0;
    entregas.forEach((e) => {
      if (e.situacao === 'concluida') return;
      if (e.inicio <= fimMes && diaFim(e.inicio, e.dur) >= m.inicio) soma += e.esforco || 0;
    });
    return soma;
  });
}

/* ── Reducer ─────────────────────────────────────────────────────────── */

const comHistorico = (est, entregas, fixo) => ({
  ...est,
  entregas: est.auto ? cascata(entregas, fixo) : entregas,
  passado: [...est.passado, est.entregas].slice(-TETO_HISTORICO),
  futuro: [],
});

export function reducer(est, acao) {
  switch (acao.tipo) {
    case 'mover': {
      const entregas = est.entregas.map((e) =>
        e.id === acao.id
          ? { ...e, inicio: limitar(acao.inicio, 0, N_DIAS - Math.max(e.dur, 1)), trilha: acao.trilha || e.trilha }
          : e);
      return comHistorico(est, entregas, acao.id);
    }
    case 'redimensionar': {
      const entregas = est.entregas.map((e) => {
        if (e.id !== acao.id) return e;
        const dur = limitar(acao.dur, e.marco ? 0 : 1, N_DIAS);
        return { ...e, inicio: limitar(acao.inicio, 0, N_DIAS - Math.max(dur, 1)), dur };
      });
      return comHistorico(est, entregas, acao.id);
    }
    case 'editar': {
      const entregas = est.entregas.map((e) => {
        if (e.id !== acao.id) return e;
        const novo = { ...e, ...acao.campos };
        novo.marco = !!novo.marco;
        novo.dur = novo.marco ? 0 : limitar(Number(novo.dur) || 1, 1, N_DIAS);
        novo.inicio = limitar(Number(novo.inicio) || 0, 0, N_DIAS - Math.max(novo.dur, 1));
        novo.progresso = limitar(Number(novo.progresso) || 0, 0, 100);
        novo.esforco = limitar(Number(novo.esforco) || 0, 0, 40);
        if (novo.situacao === 'concluida') novo.progresso = 100;
        return novo;
      });
      return comHistorico(est, entregas, acao.id);
    }
    case 'criar': {
      const nova = {
        id: novoId('e'),
        titulo: acao.titulo || 'Nova entrega',
        trilha: acao.trilha || est.trilhas[0].id,
        responsavel: acao.responsavel || '',
        bu: acao.bu || '',
        inicio: limitar(acao.inicio != null ? acao.inicio : hojeDia(), 0, N_DIAS - 1),
        dur: acao.marco ? 0 : limitar(acao.dur || 60, 1, N_DIAS),
        situacao: 'planejada',
        progresso: 0,
        deps: [],
        esforco: 1,
        marco: !!acao.marco,
        nota: '',
      };
      return { ...comHistorico(est, [...est.entregas, nova], nova.id), criada: nova.id };
    }
    case 'excluir': {
      const entregas = est.entregas
        .filter((e) => e.id !== acao.id)
        .map((e) => (e.deps.includes(acao.id) ? { ...e, deps: e.deps.filter((d) => d !== acao.id) } : e));
      return comHistorico(est, entregas, null);
    }
    case 'ligar': {
      if (acao.de === acao.para) return est;
      if (criaCiclo(est.entregas, acao.de, acao.para)) return { ...est, aviso: 'ciclo' };
      const entregas = est.entregas.map((e) =>
        e.id === acao.para && !e.deps.includes(acao.de) ? { ...e, deps: [...e.deps, acao.de] } : e);
      if (entregas === est.entregas) return est;
      return comHistorico(est, entregas, acao.de);
    }
    case 'desligar': {
      const entregas = est.entregas.map((e) =>
        e.id === acao.para ? { ...e, deps: e.deps.filter((d) => d !== acao.de) } : e);
      return comHistorico(est, entregas, null);
    }
    case 'auto':
      return { ...est, auto: !!acao.valor };
    case 'desfazer': {
      if (!est.passado.length) return est;
      const anterior = est.passado[est.passado.length - 1];
      return { ...est, entregas: anterior, passado: est.passado.slice(0, -1), futuro: [est.entregas, ...est.futuro] };
    }
    case 'refazer': {
      if (!est.futuro.length) return est;
      return {
        ...est,
        entregas: est.futuro[0],
        passado: [...est.passado, est.entregas],
        futuro: est.futuro.slice(1),
      };
    }
    case 'restaurar':
      return { ...inicial(), auto: est.auto };
    case 'carregar':
      return { ...inicial(), ...acao.estado, passado: [], futuro: [] };
    case 'limparAviso':
      return est.aviso || est.criada ? { ...est, aviso: null, criada: null } : est;
    default:
      return est;
  }
}

export function salvar(est) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({
      versao: VERSAO, entregas: est.entregas, trilhas: est.trilhas, auto: est.auto,
    }));
  } catch (err) { /* navegador sem armazenamento: o mockup segue na memória */ }
}

export function recuperar() {
  try {
    CHAVES_ANTIGAS.forEach((k) => localStorage.removeItem(k));
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    const dados = JSON.parse(bruto);
    if (!dados || dados.versao !== VERSAO) return null;
    if (!Array.isArray(dados.entregas) || !dados.entregas.length) return null;
    // Uma entrega sem início ou sem duração em dia inteiro não é desta versão.
    const valido = dados.entregas.every(
      (e) => e && typeof e.inicio === 'number' && typeof e.dur === 'number' && e.inicio >= 0,
    );
    return valido ? dados : null;
  } catch (err) {
    return null;
  }
}

export { LOTACAO };
