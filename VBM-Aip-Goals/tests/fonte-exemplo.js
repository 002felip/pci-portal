/**
 * Fonte de dados de EXEMPLO, só para os testes automáticos (o app usa aip-goals-banco.js).
 * Mesmo contrato da fonte do banco; as gravações são validadas pelo router e respondidas como simulação.
 */
const ex = require('./dados-exemplo');

// papeisDe(email, hoje) → papéis do usuário; padrão: os do usuário de demonstração (contribuidor de Salobo e admin)
function criarFonteExemplo({ papeisDe = (email, hoje) => ex.pendenciasExemplo(hoje).usuario.papeis } = {}) {
  const painel = (hoje) => {
    const base = ex.painelExemplo(hoje);
    // Editores de cada card (RN-12 na fila de aprovação)
    base.cards.forEach((c) => { const g = ex.goalCardExemplo(c.card, hoje); c.editores = g ? g.editores : []; });
    base.niveisAprov = ex.configuracaoExemplo(hoje).niveisAprov.map((n) => ({ no: n.no, nome: n.nome, unidades: n.unidades, ativo: n.ativo }));
    return base;
  };
  return {
    fonte: 'exemplo', exemplo: true,
    contexto: async (email, hoje) => ({ papeis: papeisDe(email, hoje) || [], quem: 'Usuário Demonstração', nome: 'Usuário Demonstração' }),
    ciclo: async (hoje) => ex.cicloExemplo(hoje),
    painel: async (hoje) => painel(hoje),
    desdobramento: async (hoje) => ex.desdobramentoExemplo(hoje),
    goalCard: async (codigo, hoje) => ex.goalCardExemplo(codigo, hoje),
    versoes: async (codigo, hoje) => ex.versoesExemplo(codigo, hoje),
    actionLog: async (hoje) => ex.actionLogExemplo(hoje),
    // Fluxo de aprovação (exemplo): um nível; cards enviados ganham a versão, e os aprovados a decisão
    fluxoAprovacao: async (hoje) => {
      const base = painel(hoje), iso = (d) => `${d}T10:00:00`;
      const env = base.cards.filter((c) => c.estado !== 'rascunho' && !c.consolidado);
      return { niveis: [{ no: 1, nome: 'Grupo de aprovação', unidades: null }],
        versoes: env.map((c) => ({ card: c.card, no: c.versao || 1, motivo: 'submissao', quando: iso(c.desde), quem: c.contribuidor || '' })),
        decisoes: env.filter((c) => c.estado === 'aprovado' || c.estado === 'em_revisao').map((c) => ({ card: c.card, versao: c.versao || 1, nivel: { no: 1, nome: 'Grupo de aprovação' }, decisao: c.estado === 'aprovado' ? 'aprovado' : 'devolvido', quando: iso(c.desde), quem: 'Gabriela Lima', comentario: c.estado === 'aprovado' ? '' : 'Ajustar a régua' })),
        rascunhos: [] };
    },
    configuracao: async (hoje) => ex.configuracaoExemplo(hoje),
    salvarRascunho: async () => ({ simulado: true }),
    submeter: async (card) => ({ simulado: true, estado: 'em_aprovacao', versao: (card.versao || 0) + 1 }),
    reabrir: async () => ({ simulado: true, estado: 'rascunho' }),
    decidir: async (card, corpo) => ({ simulado: true, estado: { aprovar: 'aprovado', devolver: 'em_revisao' }[corpo.decisao] }),
    // Aprovação em massa (T14): a rota já peneirou estado, nível e RN-12; aqui
    // todos passam, como no simulado da decisão individual.
    aprovarEmLote: async (cards) => ({ aprovados: cards.length, cards: cards.map((c) => ({ card: c.card, estado: 'aprovado', proximoNivel: null })), pulados: [] }),
    comentar: async (card, secao, texto, ctx) => ({ id: `${card.card}-n${Date.now()}`, secao, autor: ctx.nome, papel: 'aprovador', quando: new Date().toISOString().slice(0, 10), texto, respostas: [] }),
    salvarConfiguracao: async () => ({ simulado: true }),
    ordenarMetas: async () => ({ simulado: true }),
    acaoCiclo: async (acao) => ({ simulado: true, ...(acao === 'novo' ? { novoCiclo: { id: 'AIP-2028', nome: 'AIP 2028', ano: 2028 } } : {}) }),
  };
}

module.exports = { criarFonteExemplo };
