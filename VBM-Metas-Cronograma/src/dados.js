/* Dados fictícios, só para demonstrar o funcionamento do mockup.
   Nada aqui vem de banco: trilhas, pessoas e entregas são inventadas.
   Mês em índice relativo a MES_BASE (0 = jan/2026). */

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

const e = (id, titulo, trilha, responsavel, bu, inicio, dur, situacao, progresso, deps, esforco, nota) =>
  ({ id, titulo, trilha, responsavel, bu, inicio, dur, situacao, progresso, deps, esforco, marco: dur === 0, nota: nota || '' });

export const ENTREGAS = [
  // ── Governança ──
  e('g1', 'Política corporativa de dados', 'gov', 'Ana Prado', 'Corporativo', 0, 3, 'concluida', 100, [], 2, 'Aprovada no comitê de janeiro.'),
  e('g2', 'Comitê de dados em operação', 'gov', 'Ana Prado', 'Corporativo', 3, 2, 'concluida', 100, ['g1'], 1, ''),
  e('g3', 'Matriz de donos de domínio', 'gov', 'Bruno Vieira', 'Ferrosos', 5, 4, 'concluida', 100, ['g2'], 2, 'Dez domínios com dono formal.'),
  e('g4', 'Norma de classificação de informação', 'gov', 'Carla Monteiro', 'Corporativo', 9, 3, 'risco', 25, ['g3'], 2, 'Depende de parecer jurídico.'),
  e('g5', 'Auditoria de conformidade', 'gov', 'Ana Prado', 'Corporativo', 14, 0, 'planejada', 0, ['g4'], 1, 'Marco de auditoria externa.'),
  e('g6', 'Revisão anual da política', 'gov', 'Ana Prado', 'Corporativo', 18, 3, 'planejada', 0, ['g5'], 1, ''),

  // ── Plataforma ──
  e('p1', 'Lakehouse corporativo — fundação', 'plat', 'Diego Rocha', 'Corporativo', 1, 5, 'concluida', 100, [], 4, ''),
  e('p2', 'Ingestão dos sistemas de mina', 'plat', 'Diego Rocha', 'Ferrosos', 6, 4, 'concluida', 100, ['p1'], 3, ''),
  e('p3', 'Ingestão da cadeia logística', 'plat', 'Felipe Araújo', 'Logística', 9, 4, 'andamento', 55, ['p1'], 3, 'Três fontes de onze em homologação.'),
  e('p4', 'Camada semântica de indicadores', 'plat', 'Felipe Araújo', 'Corporativo', 13, 5, 'planejada', 0, ['p2', 'p3'], 3, ''),
  e('p5', 'Go-live da camada semântica', 'plat', 'Felipe Araújo', 'Corporativo', 18, 0, 'planejada', 0, ['p4'], 1, 'Marco de entrada em produção.'),
  e('p6', 'Desligamento dos extratores antigos', 'plat', 'Diego Rocha', 'Corporativo', 19, 4, 'planejada', 0, ['p5'], 2, ''),

  // ── Qualidade e catálogo ──
  e('q1', 'Catálogo de dados — piloto', 'qual', 'Elisa Tavares', 'Ferrosos', 6, 4, 'concluida', 100, ['p1'], 2, ''),
  e('q2', 'Catálogo — expansão a todas as BUs', 'qual', 'Elisa Tavares', 'Corporativo', 10, 5, 'andamento', 35, ['q1', 'g3'], 3, ''),
  e('q3', 'Régua de qualidade nos domínios críticos', 'qual', 'Gisele Nunes', 'Metais Básicos', 15, 4, 'planejada', 0, ['q2'], 3, 'Equipe compartilhada com a ingestão.'),
  e('q4', 'Painel de qualidade publicado', 'qual', 'Gisele Nunes', 'Corporativo', 19, 3, 'planejada', 0, ['q3'], 2, ''),

  // ── Pessoas ──
  e('c1', 'Trilha de formação em dados', 'pess', 'Henrique Lobo', 'Corporativo', 2, 4, 'concluida', 100, [], 2, ''),
  e('c2', 'Rede de guardiões por site', 'pess', 'Henrique Lobo', 'Ferrosos', 6, 5, 'risco', 70, ['c1'], 2, 'Dois sites sem guardião indicado — prazo vencido.'),
  e('c3', 'Certificação dos guardiões', 'pess', 'Carla Monteiro', 'Corporativo', 11, 4, 'planejada', 0, ['c2'], 2, ''),
  e('c4', 'Pesquisa de maturidade de dados', 'pess', 'Henrique Lobo', 'Corporativo', 15, 2, 'planejada', 0, ['c3'], 1, ''),

  // ── Valor ──
  e('v1', 'Caso de uso — previsão de demanda', 'val', 'Bruno Vieira', 'Logística', 13, 5, 'planejada', 0, ['p3'], 4, ''),
  e('v2', 'Caso de uso — perdas de processo', 'val', 'Gisele Nunes', 'Metais Básicos', 19, 3, 'planejada', 0, ['p4', 'q3'], 4, ''),
  e('v3', 'Valor capturado auditado', 'val', 'Ana Prado', 'Corporativo', 22, 2, 'planejada', 0, ['v1', 'v2'], 2, ''),
];

export const LOTACAO = 9; // pessoas disponíveis por mês (faixa de carga)
