/* Textos da tela em português e inglês, registrados no Setup Dashboards
   (a engrenagem da barra é quem troca idioma, tema e formato numérico).
   O React se redesenha porque `useAmbiente` assina os eventos do VBMSetup. */

import { useSyncExternalStore } from 'react';

export const TEXTOS = {
  'pt-BR': {
    'cr.titulo': 'Metas e Entregas',
    'cr.sub': 'Planejamento do ciclo — arraste as entregas para repactuar prazos.',
    'cr.nova': 'Nova entrega',
    'cr.novoMarco': 'Novo marco',
    'cr.desfazer': 'Desfazer',
    'cr.refazer': 'Refazer',
    'cr.hoje': 'Hoje',
    'cr.exportar': 'Exportar JSON',
    'cr.restaurar': 'Restaurar exemplo',
    'cr.imprimir': 'Imprimir',
    'cr.telaCheia': 'Tela cheia',
    'cr.roadmap': 'Roadmap',
    'cr.gantt': 'Gantt',
    'cr.tabela': 'Tabela',
    'cr.busca': 'Buscar entrega, responsável…',
    'cr.situacao': 'Situação',
    'cr.todas': 'Todas',
    'cr.planejada': 'Planejada',
    'cr.andamento': 'Em andamento',
    'cr.risco': 'Em risco',
    'cr.concluida': 'Concluída',
    'cr.bu': 'Unidade',
    'cr.zoom': 'Escala',
    'cr.mes': 'Mês',
    'cr.trim': 'Trimestre',
    'cr.sem': 'Semestre',
    'cr.deps': 'Dependências',
    'cr.carga': 'Carga',
    'cr.critico': 'Caminho crítico',
    'cr.auto': 'Reposicionar sucessoras',
    'cr.total': 'Entregas no ciclo',
    'cr.concluidas': 'Concluídas',
    'cr.emRisco': 'Em risco ou atrasadas',
    'cr.avanco': 'Avanço médio',
    'cr.vazio': 'Nenhuma entrega atende aos filtros.',
    'cr.trilha': 'Trilha',
    'cr.responsavel': 'Responsável',
    'cr.inicio': 'Início',
    'cr.fim': 'Fim',
    'cr.dias': 'dias de duração',
    'cr.mudarInicio': 'Arraste para mudar a data de início',
    'cr.mudarFim': 'Arraste para mudar só a data de fim',
    'cr.progresso': 'Progresso',
    'cr.esforco': 'Pessoas alocadas',
    'cr.nota': 'Observação',
    'cr.marco': 'É um marco (data única)',
    'cr.salvar': 'Aplicar',
    'cr.excluir': 'Excluir',
    'cr.fechar': 'Fechar',
    'cr.editar': 'Editar entrega',
    'cr.antecessoras': 'Antecessoras',
    'cr.semAntecessora': 'Sem antecessoras.',
    'cr.ligarDica': 'Arraste o ponto da direita até outra entrega para criar uma dependência.',
    'cr.ciclo': 'Essa ligação criaria um ciclo de dependências.',
    'cr.movida': 'Entrega repactuada.',
    'cr.criadaMsg': 'Entrega criada — ajuste os dados na lateral.',
    'cr.excluida': 'Entrega excluída.',
    'cr.lotacao': 'Limite da equipe',
    'cr.pessoas': 'pessoas',
    'cr.mesesAbrev': 'm',
    'cr.periodo': 'Período',
    'cr.legenda': 'Legenda',
    'cr.planejado': 'Planejado',
    'cr.realizado': 'Realizado',
    'cr.atrasada': 'Atrasada',
    'cr.semDados': 'sem dados',
    'cr.atalhos': 'Arraste para repactuar · as pontas mudam início e fim · setas movem 1 dia (Alt: 1 semana) · Shift+setas mudam a duração · Delete exclui · Ctrl+Z desfaz',
    'cr.entregas': 'entregas',
    'cr.dica': 'Clique para abrir · arraste para mover',
  },
  en: {
    'cr.titulo': 'Goals & Deliverables',
    'cr.sub': 'Cycle planning — drag deliverables to reschedule.',
    'cr.nova': 'New deliverable',
    'cr.novoMarco': 'New milestone',
    'cr.desfazer': 'Undo',
    'cr.refazer': 'Redo',
    'cr.hoje': 'Today',
    'cr.exportar': 'Export JSON',
    'cr.restaurar': 'Reset sample',
    'cr.imprimir': 'Print',
    'cr.telaCheia': 'Full screen',
    'cr.roadmap': 'Roadmap',
    'cr.gantt': 'Gantt',
    'cr.tabela': 'Table',
    'cr.busca': 'Search deliverable, owner…',
    'cr.situacao': 'Status',
    'cr.todas': 'All',
    'cr.planejada': 'Planned',
    'cr.andamento': 'In progress',
    'cr.risco': 'At risk',
    'cr.concluida': 'Completed',
    'cr.bu': 'Business unit',
    'cr.zoom': 'Scale',
    'cr.mes': 'Month',
    'cr.trim': 'Quarter',
    'cr.sem': 'Half',
    'cr.deps': 'Dependencies',
    'cr.carga': 'Workload',
    'cr.critico': 'Critical path',
    'cr.auto': 'Reschedule successors',
    'cr.total': 'Deliverables in cycle',
    'cr.concluidas': 'Completed',
    'cr.emRisco': 'At risk or late',
    'cr.avanco': 'Average progress',
    'cr.vazio': 'No deliverable matches the filters.',
    'cr.trilha': 'Workstream',
    'cr.responsavel': 'Owner',
    'cr.inicio': 'Start',
    'cr.fim': 'End',
    'cr.dias': 'days long',
    'cr.mudarInicio': 'Drag to change the start date',
    'cr.mudarFim': 'Drag to change the end date only',
    'cr.progresso': 'Progress',
    'cr.esforco': 'People assigned',
    'cr.nota': 'Note',
    'cr.marco': 'This is a milestone (single date)',
    'cr.salvar': 'Apply',
    'cr.excluir': 'Delete',
    'cr.fechar': 'Close',
    'cr.editar': 'Edit deliverable',
    'cr.antecessoras': 'Predecessors',
    'cr.semAntecessora': 'No predecessors.',
    'cr.ligarDica': 'Drag the right handle onto another deliverable to create a dependency.',
    'cr.ciclo': 'That link would create a dependency cycle.',
    'cr.movida': 'Deliverable rescheduled.',
    'cr.criadaMsg': 'Deliverable created — fill in the details on the side.',
    'cr.excluida': 'Deliverable deleted.',
    'cr.lotacao': 'Team limit',
    'cr.pessoas': 'people',
    'cr.mesesAbrev': 'm',
    'cr.periodo': 'Period',
    'cr.legenda': 'Legend',
    'cr.planejado': 'Planned',
    'cr.realizado': 'Actual',
    'cr.atrasada': 'Late',
    'cr.semDados': 'no data',
    'cr.atalhos': 'Drag to reschedule · the edges change start and end · arrows move 1 day (Alt: 1 week) · Shift+arrows change duration · Delete removes · Ctrl+Z undoes',
    'cr.entregas': 'deliverables',
    'cr.dica': 'Click to open · drag to move',
  },
};

const ouvintes = new Set();
let pronto = false;

function iniciar() {
  if (pronto || !window.VBMSetup) return;
  pronto = true;
  window.VBMSetup.registrar(TEXTOS);
  ['idioma', 'numero', 'tema'].forEach((evt) =>
    window.VBMSetup.on(evt, () => ouvintes.forEach((fn) => fn())));
}
iniciar();

const assinar = (fn) => {
  iniciar();
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
};

const retrato = () => {
  const s = window.VBMSetup;
  return s ? s.idioma + '|' + s.numero + '|' + s.tema : 'pt-BR|pt-BR|white';
};

export function useAmbiente() {
  const chave = useSyncExternalStore(assinar, retrato, retrato);
  const [idioma, numero, tema] = chave.split('|');
  return { idioma, numero, tema, chave };
}

export function t(chave, vars) {
  if (window.VBMSetup) return window.VBMSetup.t(chave, vars);
  const dic = TEXTOS['pt-BR'];
  return dic[chave] || chave;
}
