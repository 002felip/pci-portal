/* Dados fictícios, só para demonstrar o funcionamento do mockup.
   Nada aqui vem de banco: trilhas, pessoas e entregas são inventadas.
   As datas são escritas como no calendário (AAAA-MM-DD) e viram DIA ABSOLUTO
   na carga; o fim é o último dia da entrega, inclusivo. Repare que elas
   começam e terminam no meio do mês — é assim que o cronograma trabalha. */

import { emDia } from './util.js';

export const TRILHAS = [
  { id: 'gov', nome: 'Governança de Dados', cor: 'var(--ano-0)' },
  { id: 'plat', nome: 'Plataforma e Integração', cor: 'var(--ano-1)' },
  { id: 'qual', nome: 'Qualidade e Catálogo', cor: 'var(--c-cl)' },
  { id: 'pess', nome: 'Pessoas e Cultura', cor: 'var(--ano-2)' },
  { id: 'val', nome: 'Captura de Valor', cor: 'var(--ano-3)' },
];

export const BUS = ['Ferrosos', 'Metais Básicos', 'Corporativo', 'Logística'];

export const RESPONSAVEIS = [
  'Ana Prado', 'Bruno Vieira', 'Carla Monteiro', 'Diego Rocha',
  'Elisa Tavares', 'Felipe Araújo', 'Gisele Nunes', 'Henrique Lobo',
];

// fim = null ⇒ marco (data única).
const e = (id, titulo, trilha, responsavel, bu, ini, fim, situacao, progresso, deps, esforco, nota) => {
  const inicio = emDia(ini);
  return {
    id,
    titulo,
    trilha,
    responsavel,
    bu,
    inicio,
    dur: fim ? emDia(fim) - inicio + 1 : 0,
    marco: !fim,
    situacao,
    progresso,
    deps,
    esforco,
    nota: nota || '',
  };
};

export const ENTREGAS = [
  // ── Governança ──
  e('g1', 'Política corporativa de dados', 'gov', 'Ana Prado', 'Corporativo', '2026-01-12', '2026-03-31', 'concluida', 100, [], 2, 'Aprovada no comitê de março.'),
  e('g2', 'Comitê de dados em operação', 'gov', 'Ana Prado', 'Corporativo', '2026-04-01', '2026-05-20', 'concluida', 100, ['g1'], 1, ''),
  e('g3', 'Matriz de donos de domínio', 'gov', 'Bruno Vieira', 'Ferrosos', '2026-05-21', '2026-09-18', 'concluida', 100, ['g2'], 2, 'Dez domínios com dono formal.'),
  e('g4', 'Norma de classificação de informação', 'gov', 'Carla Monteiro', 'Corporativo', '2026-09-21', '2026-12-18', 'risco', 25, ['g3'], 2, 'Depende de parecer jurídico.'),
  e('g5', 'Auditoria de conformidade', 'gov', 'Ana Prado', 'Corporativo', '2027-03-10', null, 'planejada', 0, ['g4'], 1, 'Marco de auditoria externa.'),
  e('g6', 'Revisão anual da política', 'gov', 'Ana Prado', 'Corporativo', '2027-07-05', '2027-09-30', 'planejada', 0, ['g5'], 1, ''),

  // ── Plataforma ──
  e('p1', 'Lakehouse corporativo — fundação', 'plat', 'Diego Rocha', 'Corporativo', '2026-02-02', '2026-06-30', 'concluida', 100, [], 4, ''),
  e('p2', 'Ingestão dos sistemas de mina', 'plat', 'Diego Rocha', 'Ferrosos', '2026-07-01', '2026-10-23', 'concluida', 100, ['p1'], 3, ''),
  e('p3', 'Ingestão da cadeia logística', 'plat', 'Felipe Araújo', 'Logística', '2026-10-05', '2027-02-12', 'andamento', 55, ['p1'], 3, 'Três fontes de onze em homologação.'),
  e('p4', 'Camada semântica de indicadores', 'plat', 'Felipe Araújo', 'Corporativo', '2027-02-15', '2027-07-16', 'planejada', 0, ['p2', 'p3'], 3, ''),
  e('p5', 'Go-live da camada semântica', 'plat', 'Felipe Araújo', 'Corporativo', '2027-07-19', null, 'planejada', 0, ['p4'], 1, 'Marco de entrada em produção.'),
  e('p6', 'Desligamento dos extratores antigos', 'plat', 'Diego Rocha', 'Corporativo', '2027-08-02', '2027-11-30', 'planejada', 0, ['p5'], 2, ''),

  // ── Qualidade e catálogo ──
  e('q1', 'Catálogo de dados — piloto', 'qual', 'Elisa Tavares', 'Ferrosos', '2026-07-06', '2026-10-30', 'concluida', 100, ['p1'], 2, ''),
  e('q2', 'Catálogo — expansão a todas as BUs', 'qual', 'Elisa Tavares', 'Corporativo', '2026-11-03', '2027-03-31', 'andamento', 35, ['q1', 'g3'], 3, ''),
  e('q3', 'Régua de qualidade nos domínios críticos', 'qual', 'Gisele Nunes', 'Metais Básicos', '2027-04-05', '2027-07-30', 'planejada', 0, ['q2'], 3, 'Equipe compartilhada com a ingestão.'),
  e('q4', 'Painel de qualidade publicado', 'qual', 'Gisele Nunes', 'Corporativo', '2027-08-02', '2027-10-29', 'planejada', 0, ['q3'], 2, ''),

  // ── Pessoas ──
  e('c1', 'Trilha de formação em dados', 'pess', 'Henrique Lobo', 'Corporativo', '2026-03-02', '2026-06-30', 'concluida', 100, [], 2, ''),
  e('c2', 'Rede de guardiões por site', 'pess', 'Henrique Lobo', 'Ferrosos', '2026-07-01', '2026-11-30', 'risco', 70, ['c1'], 2, 'Dois sites sem guardião indicado — prazo vencido.'),
  e('c3', 'Certificação dos guardiões', 'pess', 'Carla Monteiro', 'Corporativo', '2026-12-01', '2027-03-31', 'planejada', 0, ['c2'], 2, ''),
  e('c4', 'Pesquisa de maturidade de dados', 'pess', 'Henrique Lobo', 'Corporativo', '2027-04-01', '2027-05-31', 'planejada', 0, ['c3'], 1, ''),

  // ── Valor ──
  e('v1', 'Caso de uso — previsão de demanda', 'val', 'Bruno Vieira', 'Logística', '2027-02-15', '2027-07-15', 'planejada', 0, ['p3'], 4, ''),
  e('v2', 'Caso de uso — perdas de processo', 'val', 'Gisele Nunes', 'Metais Básicos', '2027-08-02', '2027-10-29', 'planejada', 0, ['p4', 'q3'], 4, ''),
  e('v3', 'Valor capturado auditado', 'val', 'Ana Prado', 'Corporativo', '2027-11-01', '2027-12-22', 'planejada', 0, ['v1', 'v2'], 2, ''),
];

export const LOTACAO = 9; // pessoas disponíveis por mês (faixa de carga)
