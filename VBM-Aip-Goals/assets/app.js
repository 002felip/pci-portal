/* VBM AIP Goals — código da aplicação
 *
 * Saiu de dentro do <script> do index.html em 04/12/2026, junto com o CSS.
 * Continua sendo UMA função isolada (IIFE): as telas compartilham estado por
 * fechamento, e separá-las em módulos exigiria promover centenas de nomes a
 * um objeto global — risco grande para ganho nenhum. O que mudou foi o
 * empacotamento: arquivo próprio, guardado pelo navegador e com índice.
 *
 * Mapa do arquivo, na ordem em que aparece (procure pelos marcadores ══):
 *   Utilitários e T01 Início · T02 Painel do ciclo · T03 Metas da BU
 *   T13 Desdobramento · T04 Goal Card · T11 Configuração (Administração)
 *   T07 Action Log · T06 Versões · T14 Aprovações (+ aprovação em massa)
 *   T12 Sem acesso · menu do topo
 *
 * Regras que valem em todo o arquivo:
 *   - Todo texto visível passa pelo dicionário (S.t) e todo número por S.fmt,
 *     que seguem idioma e formato escolhidos nas Configurações.
 *   - Nada vindo do servidor entra na página sem esc().
 *   - Validação aqui é conveniência; quem decide é o servidor
 *     (aip-goals-api.js), que repete todas as regras.
 */
/* ═══ AIP Goals — telas da aplicação (T00 Início, T02 Painel do ciclo, T03 Metas da BU, T04 Goal Card) ═══
   Dados: cada tela tem a sua rota em aip-goals-api.js (api/inicio, api/painel, api/metas, api/goal-card).
   As regras (recorte, idade, campos obrigatórios) vêm prontas do servidor; a tela só exibe.
   Vistas pelo hash (#inicio, #painel, #metas, #goal-card…), como as outras telas do Portal. */
(function () {
  'use strict';
  var S = window.VBMSetup;
  // Pontos com decimais: até 2 casas, só quando houver (6 · 6,25 · 6,5)
  function r2(v) { return Math.round((Number(v) || 0) * 100) / 100; }
  function fpts(v) { var x = r2(v); return S.fmt(x, x === Math.round(x) ? 0 : (Math.round(x * 10) === x * 10 ? 1 : 2)); }
  var $ = function (id) { return document.getElementById(id); };
  var TIMEOUT_MS = 75000;

  S.registrar({
    'pt-BR': {
      'p2.linha': 'Linha do tempo do ciclo', 'p2.hoje': 'Hoje · {d}',
      'p2.linhaResumo': '{e} em andamento — {n} dias úteis para o fim da janela e {o} até a publicação dos Goal Cards oficiais.',
      'p2.ph.concluida': 'Concluída', 'p2.ph.proxima': 'Próxima', 'p2.ph.restam': '{n} dias úteis restantes', 'p2.ph.resta1': '1 dia útil restante',
      'p2.ph.desdobramentoRot': 'metas', 'p2.ph.desdobramentoDet': 'Metas e pesos cadastrados para {b} Business Units',
      'p2.ph.propostaRot': 'submetidos', 'p2.ph.propostaDet': '{s} de {t} Goal Cards submetidos<br>{r} em rascunho · {v} devolvidos para ajuste', 'p2.ph.propostaDet1': '{s} de {t} Goal Cards submetidos<br>{r} em rascunho · {v} devolvido para ajuste',
      'p2.ph.calibracaoRot': 'em aprovação', 'p2.ph.calibracaoDet': '{a} com o Diretor da BU · {b} com P&CI/COO',
      'p2.ph.paradas': '{n} paradas há mais de {l} dias úteis', 'p2.ph.parada1': '1 parada há mais de {l} dias úteis',
      'p2.ph.oficialRot': 'aprovados', 'p2.ph.oficialDet': '{a} de {t} Goal Cards aprovados<br>{g} negados · {c} a concluir',
      'ord.alca': 'Arrastar para reordenar a meta {n} (ou use as setas ↑ ↓)', 'ord.ok': 'Ordem das metas salva para todos', 'ord.erro': 'Não foi possível salvar a ordem das metas.',
      'm3.titulo': "AIP Goals", 'm3.aneisAria': 'Jornada do ciclo · Goal Cards da BU por etapa', 'dl.pend': 'Em aprovação', 'lv.exportar': 'Exportar PDF', 'lv.titulo': 'Exportar PDF', 'lv.texto': 'Livro em 16:9 com a capa do ciclo, o resumo das metas e uma página por Goal Card. Só leitura: nada é alterado.', 'lv.escopo': 'Escopo do PDF', 'lv.atualBu': 'BU atual · {b}', 'lv.atualTxt': 'Resumo e fichas da BU que está na tela', 'lv.todas': 'Todas as BUs', 'lv.todasTxt': '{n} BUs · pode levar alguns instantes', 'lv.gerar': 'Gerar PDF', 'lv.lendo': 'Lendo os Goal Cards: {i} de {n}…', 'lv.montando': 'Montando o PDF: página {i} de {n}…', 'lv.nome': 'Nome do arquivo', 'lv.pronto': 'PDF gerado: confira a pasta de downloads.', 'lv.erro': 'Não foi possível gerar o PDF. Tente novamente.',
      'm3.atualizar': 'Atualizar metas', 'm3.lista': 'Metas do desdobramento',
      'm3.caption': 'Metas da Business Unit com peso, status, ponto focal, versão e última atualização', 'm3.colPeso': 'Peso (pts)', 'm3.colStatus': 'Status', 'm3.colContrib': 'Ponto focal', 'm3.colAtualizacao': 'Última atualização', 'm3.colNivel': 'Nível', 'm3.colDesde': 'Na situação desde',
      'm3.erroTit': 'Não foi possível carregar as metas', 'm3.semAcessoTit': 'Sem Business Unit no seu recorte',
      'm3.semAcessoTxt': 'Seu usuário não tem papel em nenhuma BU do ciclo ativo, ou a BU pedida não está no seu recorte.',
      'm3.a.distribuido': 'Peso distribuído', 'm3.a.submetido': 'Peso submetido', 'm3.a.aprovacao': 'Peso em aprovação', 'm3.a.aprovado': 'Peso aprovado',
      'm3.pts': '{n} de {t} pts', 'm3.metas': '{n} metas', 'm3.meta1': '1 meta', 'm3.alerta': 'Soma dos pesos: {n} de {t} pts — revisar com o administrador do ciclo', 'm3.semBu': 'Nenhuma BU no ciclo ainda. O administrador inclui as BUs em Administração › Business Units.',
      'm3.tipo.formula': 'Por fórmula', 'm3.tipo.marcos': 'Por marcos', 'm3.total': 'Total', 'm3.abrir': 'Abrir',
      'm3.anelAria': '{e}: {p} ({q}), {m}',
      'p2.eyebrow': 'Planejamento anual', 'p2.vis': 'Exibir:', 'p2.visAbs': 'Números absolutos', 'p2.visPct': 'Percentual do total', 'p2.prazo': 'prazo', 'p2.doTotalCurto': 'do total',
      'p2.et.desdobramento': 'Desdobramento COO', 'p2.et.proposta': "Propostas BU's", 'p2.et.calibracao': 'Calibração e Aprovação', 'p2.et.oficial': 'Goal Card oficial',
      'p2.qt': '{n} de {t}', 'p2.qtFull': '{n} de {t} {r}', 'p2.q.desdobramento': 'metas desdobradas', 'p2.q.proposta': 'Goal Cards submetidos', 'p2.q.calibracao': 'Goal Cards em aprovação', 'p2.q.oficial': 'Goal Cards aprovados',
      'p2.f2.concluida': 'Concluída', 'p2.f2.restam': 'faltam {n} dias úteis', 'p2.f2.resta1': 'falta 1 dia útil', 'p2.f2.rascunho': '{n} em rascunho',
      'p2.f2.paradas': '{n} paradas', 'p2.f2.parada1': '1 parada', 'p2.f2.semParadas': 'sem paradas', 'p2.f2.negados': '{n} negados', 'p2.f2.bus': '{n} BUs',
      'p2.titulo': 'Ciclo AIP', 'p2.tituloAba': 'Painel do ciclo', 'p2.sub': 'Situação dos Goal Cards por Business Unit e tempo em cada nível de aprovação.',
      'p2.agenda': 'Agenda do ciclo', 'p2.atualizar': 'Atualizar painel', 'p2.kpisAria': 'Indicadores do ciclo',
      'p2.k.total': 'Goal Cards', 'p2.k.submetidos': 'Submetidos', 'p2.k.aprovado': 'Aprovados', 'p2.k.em_aprovacao': 'Em aprovação', 'p2.k.em_revisao': 'Em revisão', 'p2.k.negado': 'Negados',
      'p2.s.total': 'no ciclo, {b} BUs', 'p2.s.submetidos': '{p} do total', 'p2.s.aprovado': '{p} do total', 'p2.s.em_aprovacao': '{n} paradas', 'p2.s.em_revisao': 'devolvidos às BUs', 'p2.s.negado': 'fora do ciclo',
      'p2.matriz': 'Situação por Business Unit', 'p2.matrizCap': 'Goal Cards por Business Unit e situação', 'p2.composicao': 'Composição', 'chip.paradaPl': 'Paradas', 'p2.totalGeral': 'Total',
      'p2.funil': 'Funil do ciclo', 'p2.f.cards': 'Goal Cards', 'p2.f.submetidos': 'Submetidos', 'p2.f.nivel1': 'Aprovados no nível 1', 'p2.f.aprovados': 'Aprovados',
      'p2.doTotal': '{p} do total', 'p2.perda': '−{n} ({p}) não seguiram', 'p2.funilAria': 'Funil: {lista}.',
      'p2.tempo': 'Tempo em aprovação por nível', 'p2.tempoNota': 'em dias úteis no nível atual', 'p2.cards': '{n} cards', 'p2.card1': '1 card',
      'p2.nivelRes': 'mediana <b>{m}</b> · máx. <b>{x}</b> · <b>{p}</b> paradas', 'p2.semCards': 'Nenhum card neste nível.',
      'p2.leg.mediana': 'Mediana', 'p2.leg.faixa': 'Mínimo–máximo', 'p2.leg.limite': 'Limite de {n} dias úteis',
      'p2.tempoAria': 'Tempo em aprovação: {lista}. Limite de {n} dias úteis.', 'p2.dias': '{n} dias úteis', 'p2.dia': '1 dia útil',
      'p2.parados': 'Cards parados há mais tempo', 'p2.semParados': 'Nenhum card parado acima do limite.', 'p2.abrir': 'Abrir',
      'p2.erroTit': 'Não foi possível carregar o painel', 'p2.semAcessoTit': 'Painel restrito ao grupo P&CI/COO',
      'p2.semAcessoTxt': 'O Painel do ciclo é visível para o grupo de aprovação final e para o administrador do ciclo.',
      'p2.ag.proposta': 'Proposta da BU', 'p2.ag.calibracao': 'Calibração e aprovação', 'p2.ag.oficial': 'Goal Cards oficiais', 'p2.ag.atual': 'atual',
      'nav.menu': 'Telas do AIP Goals', 'nav.abrir': 'Abrir menu', 'nav.menuCurto': 'Menu', 'nav.ciclo': 'Ciclo', 'nav.inicio': 'Início', 'nav.pendencias': 'Minhas pendências',
      'ini.sub': 'Definição, aprovação e registro das metas de AIP das Business Units.',
      'ini.cta': 'Ver minhas pendências', 'ini.numerosAria': 'Sua situação no ciclo', 'ini.nPend': 'Pendências com você', 'ini.nPrazo': 'Próximo prazo', 'ini.semPrazo': 'Sem prazo', 'ini.abrir': 'Abrir',
      'ini.dPend': 'Goal Cards a preencher ou decidir, comentários e ações sob sua responsabilidade.', 'ini.dPainel': 'Situação dos Goal Cards por BU e tempo em cada nível de aprovação.',
      'ini.dMetas': 'Metas do desdobramento com peso, tipo, status e versão.', 'ini.dLog': 'Registro de submissões, decisões e comentários do ciclo.',
      'ini.dAcoes': 'Ações atribuídas no ciclo, com responsável e prazo.', 'ini.dConfig': 'Janelas do ciclo, BUs, pessoas, metas, pesos e rota de aprovação.',
      'ab.eyebrow': 'Planejamento anual', 'ab.lead': 'Planejamento das metas de AIP 2027 das Business Units de VBM no Brasil, no Canadá e nas International Refineries.',
      'ab.fEtapa': 'Etapa atual', 'ab.fOficial': 'Goal Cards oficiais', 'ab.fOficialSub': 'versão aprovada de cada meta', 'ab.noCiclo': 'no ciclo {a}', 'ab.busAria': 'Business Units do ciclo',
      'ab.indice': 'Acessar', 'ab.jornada': 'Jornada do ciclo', 'ab.emDia': 'Você está em dia neste ciclo.',
      'ab.alerta': '{n} paradas ou atrasadas', 'ab.alerta1': '1 parada ou atrasada', 'ab.proximo': 'Próximo prazo',
      'ab.ate': 'até {d}', 'ab.encerrada': 'encerrada em {d}', 'ab.publicacao': 'publicação em {d}', 'ab.atual': 'Etapa atual', 'ab.concluida': 'concluída',
      'et.desdobramento': 'Desdobramento do COO', 'et.desdobramento.quem': 'Metas e pesos por BU · Administrador',
      'et.proposta': 'Proposta da BU', 'et.proposta.quem': 'Goal Cards preenchidos · Pontos focais',
      'et.calibracao': 'Calibração e aprovação', 'et.calibracao.quem': 'Diretor da BU · Grupo P&CI/COO',
      'et.oficial': 'Goal Card oficial', 'et.oficial.quem': 'Versão aprovada e travada', 'nav.painel': 'Painel do ciclo',
      'nav.metas': "AIP Goals", 'nav.registro': 'Registro', 'nav.config': 'Configuração', 'nav.admin': 'Administração', 't12.voltar': 'Voltar', 't12.tit': 'Acesso não autorizado', 't12.txt': 'Seu usuário não está habilitado para acessar esta tela do AIP Goals. Entre em contato com o administrador do sistema.', 't12.inicio': 'Ir para o Início',
      'ui.telaCheia': 'Tela cheia',
      't01.titulo': 'Minhas pendências', 't01.sub': 'Cards a preencher, decisões, comentários sem resposta e ações atribuídas a você.', 't01.resumo': 'Resumo da fila',
      't01.exemplo': 'Dados de exemplo — modelo de dados em validação (P-12)', 't01.desatualizado': 'Dados desatualizados — exibindo a última leitura',
      't01.atualizar': 'Atualizar lista', 't01.resumoAria': 'Filtrar por tipo de pendência', 't01.filtrando': 'Filtrando',
      't01.alertaTit': 'Paradas ou atrasadas', 't01.alertaRodape': 'mais de {n} dias úteis no nível ou prazo vencido',
      't01.fila': 'Fila de pendências', 't01.caption': 'Pendências do ciclo, uma por linha', 't01.total': '{n} de {t} pendências', 't01.total1': '{n} de {t} pendência',
      't01.atualizado': 'Última atualização {d}', 't01.atualizada': 'Lista atualizada.',
      'tipo.preencher': 'Preencher Goal Card', 'tipo.decidir': 'Decisão pendente', 'tipo.comentario': 'Comentário sem resposta', 'tipo.acao': 'Ação atribuída',
      'tipo.preencher.plural': 'A preencher', 'tipo.decidir.plural': 'Decisões', 'tipo.comentario.plural': 'Comentários sem resposta', 'tipo.acao.plural': 'Ações atribuídas',
      'tipo.preencher.rodape': 'Goal Cards em rascunho ou devolvidos', 'tipo.decidir.rodape': 'Aprovar ou devolver',
      'tipo.comentario.rodape': 'Sem resposta sua', 'tipo.acao.rodape': 'Atribuídas a você',
      'btn.preencher': 'Preencher', 'btn.ajustar': 'Ajustar', 'btn.decidir': 'Analisar', 'btn.comentario': 'Responder', 'btn.acao': 'Ver ação',
      'est.rascunho': 'Rascunho', 'est.em_aprovacao': 'Em aprovação', 'est.em_revisao': 'Em revisão', 'est.aprovado': 'Aprovado', 'est.negado': 'Negado',
      'nivel': 'Nível {a} de {t} · {n}', 'versao': 'v{n}', 'semVersao': 'sem versão submetida', 'lbl.card': 'Card', 'lbl.versao': 'Versão',
      'idade.hoje': 'Hoje', 'idade.dias': '{n} dias úteis', 'idade.dia': '1 dia útil',
      'chip.parada': 'Parada', 'chip.atrasada': 'Atrasada', 'prazo.sem': 'Sem prazo', 'prazo.vence': 'vence {d}', 'prazo.venceu': 'venceu {d}',
      'f.pais': 'País', 'f.todos': 'Todos', 'f.todas': 'Todas', 'f.ordenar': 'Ordenar por:', 'f.urgencia': 'Urgência', 'f.prazo': 'Prazo', 'f.idade': 'Idade',
      'f.soAlerta': 'Só paradas ou atrasadas:',
      'col.pendencia': 'Pendência', 'col.meta': 'Meta', 'col.situacao': 'Situação', 'col.prazo': 'Prazo', 'col.idade': 'Idade', 'col.acao': 'Ação',
      'est.vazioTit': 'Nenhuma pendência', 'est.vazioTxt': 'Você está em dia neste ciclo. Novas pendências aparecem aqui e chegam por e-mail.',
      'est.filtroTit': 'Nada com estes filtros', 'est.limpar': 'Limpar filtros',
      'est.erroTit': 'Não foi possível carregar as pendências', 'est.tentar': 'Tentar de novo',
      'est.erroRede': 'Sem resposta do servidor. Verifique a conexão e tente de novo.', 'est.erroTempo': 'O servidor demorou mais que o esperado.',
      'est.erroLimite': 'Muitos pedidos em sequência. Aguarde um minuto.', 'est.erroGeral': 'Tente de novo em instantes. Se continuar, avise o administrador do ciclo.',
      'est.semAcessoTit': 'Sem acesso ao AIP Goals', 'est.semAcessoTxt': 'Seu usuário não tem papel no ciclo ativo. Fale com o administrador do ciclo (P&CI).',
      'est.construcaoTit': 'Tela em construção', 'est.construcaoTxt': 'Esta tela faz parte do MVP e ainda não foi publicada.',
      'est.voltar': 'Voltar para o início',
      'gc.linhaAria': "Linha do tempo do Goal Card", 'gc.exemplo': "Dados de exemplo — ações validadas e simuladas, nada é gravado (P-12)", 'gc.bu.edicao': "Editando a BU", 'gc.bu.analise': "Analisando a BU", 'gc.bu.leitura': "Visualizando a BU", 'gc.erroTit': "Não foi possível carregar o Goal Card", 'gc.naoEncontradoTit': "Goal Card não encontrado", 'gc.naoEncontradoTxt': "O endereço não corresponde a um Goal Card do ciclo ativo, ou seu usuário não tem papel no ciclo.", 'gc.irMetas': "Ir para AIP Goals", 'gc.voltar': "AIP Goals · {b}", 'gc.modo.edicao': "Edição — pontos focais da BU", 'gc.modo.analise': "Análise — grupo de aprovação", 'gc.modo.leitura': "Somente leitura", 'gc.pol.maior': "Maior é melhor", 'gc.pol.menor': "Menor é melhor", 'gc.grupoAprov': "Grupo de aprovação (nível único)", 'gc.passo.rascunho': "Rascunho", 'gc.passo.submetido': "Submetido", 'gc.passo.em_aprovacao': "Em aprovação", 'gc.passo.aprovado': "Aprovado", 'gc.passo.negado': "Negado", 'gc.passo.em_revisao': "Devolvido para ajuste", 'gc.peso': "Peso", 'gc.origem': "Origem", 'gc.desdobramento': "Desdobramento do COO (somente leitura)", 'gc.ajustar': "Ajustar", 'gc.alterada': "Alterada desde a v{v}", 'gc.completa': "Completa", 'gc.pendente': "Obrigatório", 'gc.revisaoAria': "Revisão da seção {s}", 'gc.rev.ok': "OK", 'gc.rev.ajustar': "Ajustar", 'gc.com1': "1 comentário", 'gc.coms': "{n} comentários", 'gc.semCom': "Comentar", 'gc.naoPreenchido': "Não preenchido", 'gc.caracteres': "{n} caracteres", 'gc.caracteresDe': "{n} de {t} caracteres", 'gc.regua.min': "Mínimo", 'gc.regua.meta': "Meta", 'gc.regua.exc': "Excepcional", 'gc.area': "Área", 'gc.responsavel': "Responsável", 'gc.textoPadrao': "Texto definido pela administração (não editável)", 'gc.excecoesBu': "Exceções da BU", 'gc.papel.aprovador': "Grupo de aprovação", 'gc.papel.contribuidor': "Ponto focal", 'gc.novoCom': "Escreva um comentário nesta seção", 'gc.publicar': "Publicar", 'gc.semPermCom': "O grupo de consulta não comenta.", 'gc.obrigatorios': "Campos obrigatórios", 'gc.deObrig': "de {t} preenchidos", 'gc.faltam': "Falta preencher:", 'gc.de': "de {t} itens", 'gc.salvoLocal': "Salvo às {h} neste navegador", 'gc.semAlteracao': "Sem alterações", 'pd.tit': 'Ainda não dá para submeter — {n} campos obrigatórios pendentes', 'pd.tit1': 'Ainda não dá para submeter — 1 campo obrigatório pendente', 'pd.txt': 'Preencha os campos abaixo e submeta de novo. O rascunho fica como está.', 'pd.ir': 'Ir ao campo', 'pd.agora': 'Preencher agora', 'pd.fechar': 'Fechar', 'gc.decisao': "Decisão", 'gc.decisaoSub': "Marque cada seção como OK ou Ajustar. A decisão do grupo é final.", 'gc.semAnalise': "sem análise", 'gc.alteradasResumo': "Alteradas desde a v{v}: {l}", 'gc.comentario': "Comentário da decisão", 'gc.minimo': "Mínimo de {n} caracteres para devolver ou negar", 'gc.erro.comentario': "Escreva um comentário com pelo menos {n} caracteres.", 'gc.erro.secaoAjustar': "Para devolver, marque ao menos uma seção como Ajustar.", 'gc.erro.obrigatorios': "Há campos obrigatórios sem preencher.", 'gc.acao.submeter': "Submeter", 'gc.acao.reabrir': "Reabrir para edição", 'gc.conf.reabrir.tit': "Reabrir o Goal Card aprovado?", 'gc.conf.reabrir.txt': "O card volta para Rascunho e pode ser editado e submetido de novo; a v{v} aprovada continua no histórico.", 'gc.feito.reabrir': "Goal Card reaberto para edição", 'gc.leitura.aprovadoAdmin': "Versão oficial aprovada. Como administrador, você pode reabrir o card para edição.", 'gc.erro.ajusteSemComentario': "Escreva o comentário de cada item marcado para ajuste.", 'gc.erro.aprovarComAjuste': "Há itens marcados para ajuste: devolva o card ou desmarque os itens.", 'ap.ajustarItem': "Marcar para ajuste", 'ap.ajusteDe': "Ajuste · {s}", 'ap.ajObrig': "Escreva o que precisa ser ajustado para marcar o item.", 'ap.ajRemover': "Remover marcação", 'ap.ajSalvar': "Salvar ajuste", 'ap.ajPendente': "Ajuste sem texto", 'ap.ajTxt': "O que precisa ser ajustado", 'ap.ajPh': "Explique o ajuste esperado neste item", 'ap.nMarcadas': "{n} item(ns) marcado(s) para ajuste", 'ap.marqueAjuste': "Use o lápis para marcar os itens que precisam de ajuste", 'gc.acao.aprovar': "Aprovar", 'gc.acao.devolver': "Devolver", 'gc.acao.negar': "Negar", 'gc.confirmar': "Confirmar", 'gc.cancelar': "Cancelar", 'gc.conf.submeter.tit': "Submeter o Goal Card?", 'gc.conf.submeter.txt': "Gera a versão v{v} e envia ao grupo de aprovação.", 'gc.conf.aprovar.tit': "Aprovar o Goal Card?", 'gc.conf.aprovar.txt': "A v{v} vira a versão oficial e o card fica travado.", 'gc.conf.devolver.tit': "Devolver para ajuste?", 'gc.conf.devolver.txt': "O card volta aos pontos focais nas seções marcadas Ajustar.", 'gc.conf.negar.tit': "Negar a meta?", 'gc.conf.negar.txt': "A meta não será usada no ciclo. Só o administrador reabre.", 'gc.feito.submeter': "Goal Card submetido", 'gc.feito.aprovar': "Goal Card aprovado", 'gc.feito.devolver': "Goal Card devolvido", 'gc.feito.negar': "Meta negada", 'gc.resumo': "Resumo", 'gc.somenteLeitura': "Somente leitura", 'gc.submetidoPor': "Submetido por", 'gc.rn12': "Você editou ou submeteu este card: a decisão fica com os demais membros do grupo (RN-12).", 'gc.leituraDica': "Edição e envio só pelos pontos focais da BU; os aprovadores só aprovam ou devolvem.", 'gc.selo.desdobramento': 'Desdobramento', 'gc.selo.ciclo': 'Definido pela administração', 'gc.polaridade': 'Direção da meta', 'gc.leg.travado': 'Vem do desdobramento ou do ciclo (somente leitura)', 'gc.leg.bu': 'Preenchido pela BU', 'gc.leg.obrig': 'obrigatório', 'gc.meta': 'Meta:', 'gc.ant': 'Meta anterior', 'gc.prox': 'Próxima meta', 'gc.acao.salvar': 'Salvar rascunho', 'gc.salvoToast': 'Rascunho salvo', 'gc.verComs': '{n} comentário(s) em {s} — ver', 'gc.comsDe': 'Comentários · {s}', 'gc.fechar': 'Fechar', 'gc.leitura.rascunho': 'Rascunho: só os pontos focais da BU editam.', 'gc.leitura.em_revisao': 'Devolvido para ajuste: só os pontos focais da BU editam.', 'gc.leitura.em_aprovacao': 'Em aprovação: a decisão é feita pelo grupo de aprovação, na fila de aprovação.', 'gc.leitura.aprovado': 'Versão oficial: travada (reabertura só na janela inicial do ciclo, RN-17).', 'gc.leitura.negado': 'Meta negada: só o administrador reabre.', 'gc.ph.ruler.min': 'Mínimo', 'gc.ph.ruler.meta': 'Meta', 'gc.ph.ruler.exc': 'Excepcional', 'gc.ph.objective': 'Descreva o que a meta quer alcançar', 'gc.ph.formula': 'Ex.: produção realizada ÷ produção orçada', 'gc.ph.area.area': 'Área responsável', 'gc.ph.area.responsavel': 'Nome do responsável', 'gc.ph.evidence': 'Documento ou relatório que comprova o resultado', 'gc.ph.exceptions.bu': 'Exceções específicas da BU (opcional)', 'nav.aprovacoes': 'Aprovações', 'tela.aprovacoes': 'Aprovações', "gc.voce": "Você", 'gc.comPublicado': "Comentário publicado", 'ap.titulo': 'Aprovações', 'ap.atualizar': 'Atualizar fila', 'ap.idade': 'Na fila há:', 'ap.idade.todas': 'Qualquer tempo', 'ap.idade.3': '3+ dias úteis', 'ap.idade.5': '5+ dias úteis', 'ap.fila': 'Fila de aprovação', 'ap.filaSub': 'Os mais antigos primeiro · qualquer membro do grupo decide (RN-06)', 'ap.erroTit': 'Não foi possível carregar a fila de aprovação', 'ap.vazioTit': 'Nenhum Goal Card aguardando decisão', 'ap.vazioTxt': 'Quando uma BU submeter um Goal Card, ele aparece aqui.', 'ap.vazioFiltroTxt': 'Nada na fila com este filtro. Troque a BU ou o tempo na fila.', 'ap.dias': '{n} d', 'ap.diasFull': 'Na fila há {n} dias úteis', 'ap.hoje': 'hoje', 'ap.resub': 'Resubmissão', 'ap.voceEditou': 'Você editou', 'ap.rn12Curto': 'Você editou ou submeteu este card: decide outro membro do grupo (RN-12)', 'ap.selecione': 'Selecione um Goal Card na fila para analisar.', 'ap.carregando': 'Carregando o Goal Card…', 'ap.erroCard': 'Não foi possível carregar este Goal Card.', 'ap.abrirCard': 'Abrir Goal Card', 'ap.historico': 'Histórico', 'ap.progresso': '{n} de {t} seções analisadas', 'ap.nAjustar': '{n} para ajustar', 'ap.antes': 'Antes (v{v})', 'ap.alteradas': 'Alteradas desde a v{v}: {l}. As seções alteradas estão destacadas.', 'ap.semAlteracao': 'Primeira submissão (v1): não há versão anterior para comparar.', 'ap.secaoRev': 'Revisão de {s}', 'ap.comentar': 'Comentar', 'ap.comentarSecao': 'Comentar em {s}', 'ap.novoCom': 'Comentário nesta seção (visível para a BU)', 'ap.publicar': 'Publicar', 'ap.cancelar': 'Cancelar', 'ap.comentOpcional': 'Opcional: o que ajustar você já escreve em cada seção marcada', 'ap.confirmarDev': 'Confirmar devolução', 'ap.decisaoTit': 'Decisão do grupo de aprovação', 'ap.decisaoSub': 'Itens sem o lápis marcado são aprovados. Devolver exige ao menos um item marcado para ajuste, com o comentário de cada um, e o comentário da decisão. A decisão é final (nível único).', 'ap.restantes': '{n} restantes na fila', 'ap.restante1': '1 restante na fila', 'ap.filaVazia': 'Fila concluída', 'ap.submetidoPor': 'Submetido por {p}', 'ap.desde': 'desde {d}', 'ap.peso': '{n} pts', 'ap.marcarTodas': 'Marcar as não analisadas como OK', 'ap.limpar': 'Limpar revisão',
      /* Aprovação em massa (T14): mesmo desenho do bloco de Exceptions */
      'ap.massaBotao': 'Aprovar em massa', 'ap.massaBotaoDica': 'Abrir as opções e aprovar de uma vez os {n} Goal Card(s) que aguardam a sua decisão', 'ap.massaBotaoVazio': 'Nenhum Goal Card aguardando a sua decisão agora', 'ap.massaTit': 'Aprovar em massa',
      'ap.massaAjuda': 'Escolha o nível, marque as unidades e aprove: vale para todas as metas da unidade que estão na fila ou só para as metas marcadas. Devolver continua sendo feito card a card, na ficha.',
      'ap.massaNivelAria': 'Nível da unidade',
      'ap.massaUnidades': 'Unidades na fila',
      'ap.massaFila': '{n} na fila que você pode decidir',
      'ap.massaTodasMetas': 'Todas as metas da unidade na fila',
      'ap.massaSoMetas': 'Só as metas marcadas',
      'ap.massaSemMetas': 'Nenhuma meta das unidades marcadas está na fila.',
      'ap.massaComentario': 'Comentário da aprovação',
      'ap.massaComentarioPh': 'Vale para todos os Goal Cards aprovados agora (aparece no Action Log).',
      'ap.massaAprovar': 'Aprovar os marcados ({n})',
      'ap.massaEnviando': 'Aprovando…',
      'ap.massaMarcados': 'Goal Card(s) marcado(s)',
      'ap.massaMarqueAlgo': 'Marque ao menos uma unidade.',
      'ap.massaMarqueMeta': 'Marque ao menos uma meta.',
      'ap.massaMetasN': '{n} meta(s) na fila das unidades marcadas',
      'ap.massaConfTit': 'Aprovar {n} Goal Card(s)?',
      'ap.massaConfTxt': 'A decisão é final neste nível: cada card segue para o próximo nível de aprovação ou vira versão oficial.',
      'ap.massaConfN': '{n} Goal Card(s)',
      'ap.massaConfOk': 'Aprovar os {n}',
      'ap.massaOkTit': '{n} Goal Card(s) aprovado(s)',
      'ap.massaPulados': '{n} não entrou(ram):',
      'ap.massaMot.estado': 'saiu da aprovação',
      'ap.massaMot.ja_decidido': 'já decidido',
      'ap.massaMot.nivel': 'é de outro nível',
      'ap.massaMot.rn12': 'você editou ou submeteu (RN-12)',
      'ap.massaMot.sem_nivel': 'sem nível de aprovação',
      'ap.massaMot.sem_versao': 'sem versão submetida',
      'ap.massaMot.nao_encontrado': 'não encontrado na fila',
      'ap.massaMot.outro': 'não pôde ser aprovado',

      'nav.desdobramento': 'Goals Matrix', 'tela.desdobramento': 'Goals Matrix', 'ini.dDesd': 'Do scorecard do COO às metas e pesos de cada Business Unit.',
      'dd.titulo': 'Goals Matrix', 'dd.nivel1': 'Scorecard do COO', 'dd.atualizar': 'Atualizar desdobramento', 'dd.matriz': 'Desdobramento para as Business Units',
      'dd.exemplo': 'Dados de exemplo — estrutura do material de referência 2027 (draft); situação dos cards simulada',
      'dd.caption': 'Peso de cada meta por Business Unit e situação do Goal Card', 'dd.erroTit': 'Não foi possível carregar o desdobramento',
      'dd.barraAria': 'Composição do scorecard do COO: {l}', 'dd.resultadoCeo': 'Resultado do scorecard do CEO', 'dd.compartilhada': 'Compartilhada com {l}',
      'dd.min': 'Mín.', 'dd.alvo': 'Alvo', 'dd.exc': 'Excep.', 'dd.paraBu': 'Meta da BU #{n}', 'dd.paraBus': 'Metas da BU #{n}', 'dd.paraTodas': '{p}% de cada BU como resultado do COO',
      'dd.grupoResultado': 'Resultado do scorecard do COO', 'dd.grupoEspecificas': 'Metas específicas da BU', 'dd.nova': 'Nova',
      'dd.meta': 'Meta',
      'dd.total': 'Total', 'dd.aprovado': 'Peso aprovado', 'dd.ptsDe': '{n} de {t}', 'dd.celula': '{b} · {m}: {p} pts · {e}', 'dd.semCard': 'sem Goal Card',
      'dd.filtrar': 'Destacar as metas da BU que vêm de {m}', 'dd.limpar': 'Mostrar todas as metas',
      'dd.alerta': 'Soma dos pesos diferente de {t} pts em {l} — revisar com o administrador do ciclo', 'dd.badgeTodas': '{p}% de cada BU', 'dd.doScorecard': 'do scorecard do COO', 'dd.doScorecardCeo': 'do scorecard do CEO', 'dd.baseBus': 'Base do resultado do COO em {n} BUs', 'dd.aprovados': '{a} de {t} aprovados', 'dd.emAprov': '{n} em aprovação', 'dd.irBu': 'Abrir as metas de {b}',
      'tela.painel': 'Painel do ciclo', 'tela.metas': "AIP Goals", 'tela.action-log': 'Action Log', 'tela.acoes': 'Ações',
      'tela.configuracao': 'Administração', 'tela.goal-card': 'Goal Card', 'cf.e.ano': "Informe um ano entre 2020 e 2100.", 'cf.anoMudou': "Ano alterado (era {a}); confira também o nome e as janelas do ciclo.", 'cf.e.tituloN': "A meta {n} do nível {l} precisa de título.", 'cf.e.nivelNome': "Todo nível precisa de nome.", 'cf.e.nivelTotal': "{l}: o total por unidade vai de 1 a 1000 pts.", 'cf.e.nivelHerdado': "{l}: os pontos herdados precisam ficar entre 0 e o total (o primeiro nível não herda).", 'cf.e.salto': "A GA só fica ativa com a GG ativa: o desdobramento não pula nível.", 'cf.e.buNome': "Informe o nome da BU.", 'cf.e.buSite': "A BU precisa ser um site cadastrado na IBP.SITES: escolha um nome da lista.", 'cf.buSite': "Site (IBP.SITES)", 'cf.buEscolha': "Escolha o site", 'cf.buSemSite': "Todos os sites da IBP.SITES já estão no ciclo", 'cf.e.buDup': "Já existe uma BU chamada {b}.", 'cf.e.buPais': "Informe o país ou a região da BU.", 'cf.buNome': "Nome da BU", 'cf.buPais': "País ou região", 'cf.antes': "antes: {b}", 'cf.ok': "Concluir", 'cf.editar': "Editar", 'cf.editarBu': "Editar {b}", 'cf.excluir': "Excluir", 'cf.naoExclui': "Tem {n} Goal Card(s) submetido(s): não pode ser excluída; tire do ciclo", 'cf.excluirBu': "Excluir {b}", 'cf.novaBuTit': "Nova Business Unit", 'cf.buNomePh': "Ex.: Voisey's Bay", 'cf.buPaisPh': "Ex.: Canadá", 'cf.busCiclo': "As alterações valem para o ciclo {c}, o ciclo aberto que você está configurando.", 'cf.novaBu': "Nova unidade", 'cf.cardsSub': "Cards submetidos", 'cf.noCicloN': "No ciclo {c}", 'cf.nivelAria': "Nível do desdobramento", 'cf.paiBu': "Business Unit:", 'cf.paiGg': "Gerência Geral:", 'cf.resultadoDe': "Resultado do {l}", 'cf.herdadoTxt': "Pontos herdados do nível acima (Parâmetros)", 'cf.remMeta': "Remover a meta", 'cf.remMetaAria': "Remover a meta {n}", 'cf.totalUn': "Total por unidade (precisa fechar {t} pts)", 'cf.metasAjudaN': "Cada unidade do nível {l} precisa somar {t} pts: {h} pts vêm do resultado do {a}; o restante se distribui entre as metas deste nível.", 'cf.metasAjudaTopo': "Cada unidade do nível {l} precisa somar {t} pts, distribuídos entre as metas deste nível.", 'cf.addMeta': "Nova meta em {l}", 'cf.rn16N': "{n} unidade(s) ainda não fecham o total (RN-16). Você pode salvar assim e terminar depois.", 'cf.nivelNomeAria': "Nome do nível {n}", 'cf.nivelTotalAria': "Total de pontos por unidade em {l}", 'cf.nivelHerdadoAria': "Pontos que {l} herda de {a}", 'cf.obrigatorio': "Obrigatório", 'cf.opcional': "Opcional", 'cf.herdadoEdit': "Pontos herdados do nível acima (editável)", 'cf.nivelAtivoAria': "{l} no desdobramento", 'cf.inativo': "Fora", 'cf.niveisTit': "Níveis do desdobramento de pontos", 'cf.niveisAjuda': "O desdobramento desce do CEO até a Gerência de Área. Em cada nível, toda unidade fecha o total de pontos: uma parte vem do resultado do nível acima e o restante vai para as metas do nível (aba Metas e pesos).", 'cf.nivel': "Nível", 'cf.unidades': "Unidades", 'cf.totalPts': "Total por unidade", 'cf.herdadoPts': "Herdado do nível acima", 'cf.livrePts': "Para as metas do nível", 'cf.noDesdob': "No desdobramento", 'cf.limitesTit': "Limites das regras", 'cf.metaRemovida': "Meta {n} sai ao salvar", 'cf.buIncluida': "{b} entra no ciclo ao salvar", 'cf.diretorAuto': "Diretor de {b} preenchido pelo MDM: {d}. Você pode trocar em Editar.", 'cf.excluirTit': "Excluir a BU {b}?", 'cf.excluirTxt': "A BU não tem Goal Card submetido. Ao salvar, sai também:", 'cf.excluirPessoas': "{n} pessoa(s) dos grupos desta BU", 'cf.excluirPesos': "Os pesos das metas desta BU", 'cf.excluirGg': "{n} Gerência(s) Geral(is) e as GAs ligadas a elas", 'cf.excluirOk': "Excluir BU", 'cf.buExcluida': "{b} sai ao salvar", 'vs.titulo': "Versões", 'vs.linhaAria': "Versões do Goal Card", 'vs.atualizar': "Atualizar versões", 'vs.comparar': "Comparar:", 'vs.origem': "Versão de origem", 'vs.trocar': "Inverter as versões", 'vs.destino': "Versão de destino", 'vs.exibir': "Exibir:", 'vs.soMudou': "Só o que mudou", 'vs.verLog': "Histórico no Action Log", 'vs.erroTit': "Não foi possível carregar as versões", 'vs.oficialN': "Oficial: v{n}", 'vs.oficial': "Oficial", 'vs.semTit': "Ainda sem versão", 'vs.semTxt': "Este card está em rascunho: a v1 nasce na primeira submissão.", 'vs.semDica': "Rascunho não gera versão; cada submissão, resubmissão ou CR aprovado gera uma versão imutável.", 'vs.abrirCard': "Abrir o Goal Card", 'vs.semLinha': "sem versão submetida", 'vs.dec.aprovar': "Aprovada", 'vs.dec.devolver': "Devolvida para ajuste", 'vs.dec.negar': "Negada", 'vs.dec.pendente': "Aguardando decisão do grupo de aprovação", 'vs.noAria': "Versão {v}: {m}. {d}", 'vs.mot.submissao': "Submissão", 'vs.mot.resubmissao': "Resubmissão", 'vs.mot.reabertura': "Reabertura", 'vs.mot.cr': "Change Request", 'vs.de': "De", 'vs.para': "Para", 'vs.unicaTit': "v{v} · única versão", 'vs.unicaTxt': "A comparação aparece a partir da segunda submissão.", 'vs.campo': "Campo", 'vs.notaPend': "v{v} aguarda a decisão do grupo de aprovação.", 'vs.mudou1': "1 campo alterado", 'vs.mudou': "{n} campos alterados", 'vs.igual1': "1 igual", 'vs.iguais': "{n} iguais", 'vs.nadaMudou': "Nenhum campo mudou entre as duas versões", 'vs.caption': "Comparação da v{a} com a v{b}", 'vs.alterado': "Alterado", 'vs.pedido': "Pedido de ajuste", 'vs.verIguais': "Mostrar também os {n} campos iguais", 'vs.link1': "1 versão", 'vs.link': "{n} versões", 'vs.historico': "Histórico", 'tela.versoes': "Versões", 'lg.resumoAria': "Eventos por tipo", 'lg.exportar': "Exportar para Excel", 'lg.atualizar': "Atualizar Action Log", 'lg.periodo': "Período:", 'lg.meta': "Meta:", 'lg.secao': "Seção:", 'lg.tipo': "Tipo:", 'lg.linha': "Linha do tempo", 'lg.imutavel': "Registro imutável: nenhum evento pode ser editado ou apagado", 'lg.erroTit': "Não foi possível carregar o Action Log", 'lg.f.submeteu': "submeteu a v{v}", 'lg.f.resubmeteu': "resubmeteu como v{v}", 'lg.f.recolheu': "recolheu a submissão", 'lg.f.aprovar': "aprovou a v{v}, que vira a versão oficial", 'lg.f.devolver': "devolveu a v{v} para ajuste", 'lg.f.negar': "negou a meta (v{v})", 'lg.f.reabriu': "reabriu o card na janela inicial do ciclo (RN-17)", 'lg.f.comentou': "comentou na seção {s}", 'lg.hoje': "Hoje", 'lg.ontem': "Ontem", 'lg.r.todos': "Eventos", 'lg.r.decSub': "aprovar, devolver ou negar", 'lg.r.negSub': "tentativas bloqueadas", 'lg.r.cfgSub': "mudanças na T11", 'lg.r.comSub': "do grupo de aprovação", 'lg.r.subSub': "inclui resubmissões", 'lg.tp.submissao': "Submissão", 'lg.tp.recolhimento': "Recolhimento", 'lg.tp.decisao': "Decisão", 'lg.tp.reabertura': "Reabertura", 'lg.tp.comentario': "Comentário", 'lg.tp.configuracao': "Configuração", 'lg.tp.acesso_negado': "Acesso negado", 'lg.per.7': "7 dias", 'lg.per.30': "30 dias", 'lg.per.ciclo': "Ciclo todo", 'lg.todasMetas': "Todas as metas", 'lg.todasSecoes': "Todas as seções", 'lg.todosTipos': "Todos os tipos", 'lg.tirarCard': "Tirar o filtro do Goal Card", 'lg.limpar': "Limpar filtros", 'lg.vazioTit': "Nenhum evento neste recorte", 'lg.vazioTxt': "Amplie o período ou tire algum filtro.", 'lg.antesDepois': "Valor antes e depois", 'lg.antes': "Antes", 'lg.depois': "Depois", 'lg.metaN': "Meta {n}", 'lg.versoes': "Versões", 'lg.papel.contribuidor': "Ponto focal", 'lg.papel.aprovador': "Grupo de aprovação", 'lg.papel.consulta': "Consulta", 'lg.papel.leitor': "Leitura", 'lg.papel.admin': "Administrador", 'lg.mais': "Mostrar mais {n} (faltam {t})", 'lg.col.quando': "Quando", 'lg.col.tipo': "Tipo", 'lg.col.quem': "Quem", 'lg.col.papel': "Papel", 'lg.col.bu': "BU", 'lg.col.meta': "Meta", 'lg.col.card': "Goal Card", 'lg.col.secao': "Seção", 'lg.col.versao': "Versão", 'lg.col.detalhe': "Detalhe", 'lg.col.antes': "Antes", 'lg.col.depois': "Depois", 'lg.exportado': "{n} eventos exportados", 'lg.erroExportar': "Não foi possível exportar.", 'cf.eyebrow': "Configuração do ciclo", 'cf.titulo': "Administração", 'cf.resumoAria': "Resumo da configuração do ciclo", 'cf.atualizar': "Atualizar configuração", 'cf.secao': "Seção:", 'cf.clonar': "Novo ciclo a partir deste", 'cf.clonarAno': "Criar AIP {a} a partir deste", 'cf.clonarOk': "Criar ciclo", 'cf.descartar': "Descartar", 'cf.salvar': "Salvar alterações", 'cf.salvando': "Salvando…", 'cf.erroTit': "Não foi possível carregar a configuração", 'cf.aba.ciclo': "Ciclo", 'cf.aba.bus': "Unidades organizacionais", 'cf.aba.niveis': "Níveis de aprovação", 'cf.sub.niveis': "Etapas de aprovação do ciclo, na ordem em que cada card passa. Quem decide cada nível é cadastrado em Grupos.", 'cf.niv.tit': "Níveis de aprovação do ciclo", 'cf.niv.ajuda': "O código segue a ordem do fluxo: o card submetido vai ao nível 1 e, aprovado, segue ao próximo nível que atende ao seu tipo de unidade. Ao ser devolvido, volta ao mesmo nível quando for submetido de novo. Cards já aprovados não refazem níveis novos.", 'cf.niv.codigo': "Código do nível", 'cf.niv.area': "Área responsável pela aprovação", 'cf.niv.areaPh': "Ex.: Área reguladora das metas", 'cf.niv.un': "Unidades que passam por este nível", 'cf.niv.aprov': "Aprovadores", 'cf.niv.aguard': "Cards aguardando", 'cf.niv.situacao': "Situação", 'cf.niv.un1': "CEO", 'cf.niv.un2': "COO", 'cf.niv.un3': "Business Units", 'cf.niv.un4': "Abaixo da BU", 'cf.niv.nivelN': "Nível {n}", 'cf.niv.novo': "Novo nível", 'cf.niv.rem': "Retirar o nível {n}", 'cf.niv.removido': "Nível {n} retirado (salve para gravar).", 'cf.niv.emUso': "Em uso: há cards aguardando ou decisões registradas neste nível", 'cf.niv.ativoAria': "Nível {n} ativo", 'cf.niv.semAprov': "Ninguém cadastrado neste nível.", 'cf.nivelAprov': "Nível de aprovação", 'cf.e.nivNome': "Informe a área responsável do nível {n}.", 'cf.e.nivUn': "Marque ao menos um tipo de unidade no nível {n}.", 'cf.e.semNivel': "Nenhum nível de aprovação ativo: ninguém conseguirá submeter cards.", 'cf.e.nivInexistente': "{n} está em um nível de aprovação que não existe mais; escolha outro ou remova.", 'gc.nivDevolvido': "Devolvido", 'ap.aguardaJanela': "Aguardando a decisão da etapa {e}: {a}.", 'ap.aguardaNivel': "Aguardando a decisão do nível {n}: {a}.", 'dd.naoIniciado': "Sem edição", 'cf.etapaN': "Etapa {n}", 'cf.e.etNome': "Informe o nome da etapa {n}.", 'cf.etNomePt': "Nome da etapa (português)", 'cf.etNomeEn': "Stage name (English)", 'cf.novaEtapa': "Nova etapa", 'cf.remEtapa': "Retirar a etapa {n}", 'cf.etapaRemovida': "Etapa retirada (salve para gravar).", 'cf.etEditar': "Editar o nome da etapa {n}", 'cf.etDlgTit': "Nome da etapa {n}", 'cf.etSalvar': "Salvar", 'p2.qf.1': "metas cascateadas", 'p2.qf.2': "metas enviadas", 'p2.qf.nivel': "metas aprovadas em {a}", 'cf.atv': "Atividade", 'cf.atv.cascata': "Cascade (desdobramento)", 'cf.atv.proposta': "Proposal (cards enviados)", 'cf.atv.nivel': "Nível {n} · {a}", 'cf.atv.off': "desligado", 'cf.atv.nenhuma': "Nenhuma (só prazo)", 'cf.e.atvDup': "{e}: esta atividade já está em outra janela.", 'cf.e.atvNivel': "{e}: o nível de aprovação escolhido não existe mais.", 'p2.qf.3': "metas aprovadas no nível 1", 'p2.qf.4': "metas aprovadas no último nível", 'gc.acao.reenviar': "Reenviar correção", 'gc.correcaoDica': "A ficha está no 1º nível de aprovação e ainda não foi analisada: você pode corrigir e reenviar (gera uma nova versão). Depois que o 1º nível aprovar ou devolver, a edição fecha.", 'cf.excNivelAria': "Nível das unidades", 'cf.excAplicarA': "Aplicar a:", 'cf.excTodasMetas': "Todas as metas da unidade (texto padrão)", 'cf.excSoMetas': "Só as metas marcadas", 'cf.excSemMetas': "Nenhuma meta com Goal Card nas unidades marcadas.", 'cf.excEditarMeta': "Editar a exceção · {b} · {n}", 'cf.excAplicadoMetas': "Texto aplicado a {n} meta(s). Salve para gravar.", 'cf.excNadaMetas': "As metas marcadas já têm texto próprio: edite pelo lápis.", 'cf.excMetaPadrao': "A meta volta a usar o texto padrão da unidade. Salve para gravar.", 'cf.excUnTodasComTexto': "As metas das unidades marcadas já têm exceção própria: edite pela busca abaixo.", 'cf.excMarqueUn': "Marque as unidades acima para ver as metas delas.", 'cf.excBuscaPh': "Pesquisar unidade ou meta", 'cf.excBuscaVazia': "Nenhuma unidade ou meta encontrada.", 'cf.excMetasN': "{n} meta(s) sem exceção própria nas unidades marcadas", 'cf.excEmTodas': "em todas as unidades marcadas", 'cf.excAbrir': "Mostrar as metas com exceção própria", 'cf.excFechar': "Esconder as metas com exceção própria", 'cf.excMetas1': "1 meta com exceção própria", 'cf.excMetasProprias': "{n} metas com exceção própria", 'lg.tp.rascunho': "Rascunho", 'lg.f.rascunho': "salvou o rascunho", 'nav.pendentes': "{n} aguardando a sua decisão", 'gc.entendi': "Entendi", 'gc.feito.corrigir': "Correção reenviada", 'gc.okSubmeter': "A versão {v} foi enviada e aguarda a aprovação.", 'gc.okCorrecao': "A correção foi enviada como versão {v}; a ficha continua aguardando o 1º nível de aprovação.", 'gc.okReabrir': "O card voltou para Rascunho e pode ser editado pelo ponto focal.", 'gc.okAprovadoFinal': "Aprovado no último nível: esta é a versão oficial.", 'gc.okSegue': "Aprovado neste nível; segue para {a}.", 'gc.okDevolvido': "A ficha voltou ao ponto focal para ajuste e, ao ser reenviada, retorna a este nível.", 'ap.adminSoVe': "O administrador acompanha a fila, mas não aprova nem devolve: a decisão é dos aprovadores do nível.", 'lg.nSel': "{n} selecionados", 'lg.f.aprovar0': "aprovou, e a versão vira a oficial", 'lg.f.devolver0': "devolveu para ajuste", 'lg.fluxoTit': "Fluxo de aprovação · onde as fichas estão", 'lg.visao.ficha': "Por Goal Card", 'lg.visao.evento': "Por evento", 'lg.et.rascunho': "Rascunho", 'lg.et.submetido': "Submetido", 'lg.et.aprovado': "Aprovado", 'lg.et.rascunhoSub': "com edição salva", 'lg.et.submetidoSub': "já enviados", 'lg.et.aprovadoSub': "versão oficial", 'lg.et.aguardando': "aguardando", 'lg.gargalo': "gargalo · {n} parado(s)", 'lg.devolvidasN': "{n} devolvida(s)", 'lg.menos1d': "menos de 1 dia", 'lg.nDias': "{n} d", 'lg.p.rascunho': "Rascunho", 'lg.p.submetido': "Submetido v{v}", 'lg.p.reenviado': "Reenviado v{v}", 'lg.p.reaberto': "Reaberto", 'lg.p.devolvido': "Devolvido · Nível {n}", 'lg.p.corrigir': "Correção do ponto focal", 'lg.p.aprovado': "Aprovado", 'lg.p.aguardaApr': "Aprovação", 'lg.p.aguardaHa': "aguardando há {d}", 'lg.p.oficial': "versão oficial", 'lg.paradaHa': "parada há {d} dias úteis · {n}", 'lg.semFichas': "Nenhuma ficha neste recorte.", 'lg.notaFluxo': "O fluxo e as fichas respeitam os filtros de Business Unit e Meta; Período, Seção e Tipo valem para a visão Por evento.", 'lg.maisFichas': "Ver mais {n} de {t} fichas", 'lg.d.tit': "Dados completos do evento", 'lg.d.evento': "Evento", 'lg.d.quando': "Data e hora", 'lg.d.autor': "Realizado por", 'lg.d.card': "Goal Card", 'lg.d.meta': "Meta", 'lg.d.versao': "Versão", 'lg.d.nivel': "Nível de aprovação", 'lg.d.nivelTxt': "Nível {n} · {a}", 'lg.d.secao': "Seção", 'lg.d.mudanca': "Situação / alteração", 'lg.d.registro': "Registro", 'cf.aba.grupos': "Grupos", 'cf.aba.metas': "Metas e pesos", 'cf.aba.parametros': "Parâmetros", 'cf.sub.ciclo': "Nome, janelas da jornada e texto padrão de exceções", 'cf.sub.bus': "Presidente › CEO › COO › BUs: cadastro das unidades e participação das BUs no ciclo aberto", 'cf.sub.grupos': "Quem preenche, quem aprova e quem consulta", 'cf.sub.metas': "Metas e pesos de cada nível do desdobramento: CEO, COO e BU (100 pts por unidade)", 'cf.sub.parametros': "Níveis do desdobramento de pontos", 'cf.marcaErro': "Alterada, com pendência", 'cf.marcaAlt': "Alterada, não salva", 'cf.r.bus': "Business Units ativas", 'cf.r.busSub': "em {p} regiões", 'cf.r.pessoas': "Pessoas nos grupos", 'cf.r.pessoasSub': "{a} no grupo de aprovação", 'cf.r.metas': "Metas", 'cf.r.metasSub': "{n} novas neste ciclo", 'cf.r.pontos': "BUs com {t} pts", 'cf.r.pontosOk': "Todas fecham o total (RN-16)", 'cf.r.pontosPend': "{n} com soma diferente do total", 'cf.r.oficial': "Goal Cards oficiais", 'cf.r.etapa': "Etapa atual: {e}", 'cf.e.nome': "Informe o nome do ciclo.", 'cf.e.data': "Informe a data de {e}.", 'cf.e.ordem': "{e} precisa terminar depois da etapa anterior.", 'cf.e.titulo': "A meta {n} precisa de título.", 'cf.e.soma': "{b} soma {s} de {t} pts.", 'cf.e.excesso': "A soma da unidade não pode passar de {t} pts: o peso foi limitado a {c}.", 'cf.e.somaMax': "{b} soma {s} pts e passa do total de {t}: reduza algum peso.", 'cf.e.semAprov': "Ainda não há ninguém no grupo de aprovação: as fichas submetidas só serão decididas depois que alguém for incluído.", 'cf.e.semAdmin': "O ciclo precisa de ao menos um administrador.", 'cf.e.faixa': "{p}: use um valor entre {a} e {b}.", 'cf.e.semBu': "Nenhuma BU ativa no ciclo: inclua as BUs antes de distribuir as metas.", 'cf.e.matVazia': "Informe a matrícula ou escolha a pessoa na lista.", 'cf.e.matNao': "A matrícula {m} não está no cadastro de usuários do Portal.", 'cf.e.jaNoGrupo': "{n} já está neste grupo.", 'cf.e.rn16Srv': "O servidor recusou: há BU com soma de pesos diferente do total (RN-16).", 'cf.e.salvar': "Não foi possível salvar. Revise as pendências e tente de novo.", 'cf.e.clonar': "Não foi possível criar o novo ciclo.", 'cf.de': "De", 'cf.ate': "até", 'cf.du1': "1 dia útil", 'cf.du': "{n} dias úteis", 'cf.ident': "Identificação", 'cf.ano': "Ano", 'cf.situacao': "Situação", 'cf.aberto': "Aberto", 'cf.fechado': "Fechado", 'cf.fechar': "Fechar ciclo", 'ap.eyebrow': "Ciclo AIP", 'cf.aba.excecoes': "Exceções", 'cf.sub.excecoes': "Exceptions and Considerations: texto por site, não editável pela BU", 'cf.excSalvarSite': 'Salvar', 'cf.excJaTem': 'Este site já tem texto: altere pelo lápis da tabela', 'cf.excTit': "Texto da exceção", 'cf.excAjuda': "Escolha o nível, escreva o texto, marque as unidades e adicione: vale para todas as metas da unidade ou só para as metas marcadas. A BU não edita. Cada unidade e cada meta podem ter um texto diferente.", 'cf.excPh': "Ex.: variações de carga de concentrado de terceiros ficam fora do resultado.", 'cf.excSites': "Sites", 'cf.excTodos': "Marcar todos", 'cf.excNenhum': "Desmarcar todos", 'cf.excAdicionar': "Adicionar aos sites marcados", 'cf.excAplicado': "Texto adicionado a {n} site(s). Salve para gravar.", 'cf.excPorBu': "Exceção em uso em cada site", 'cf.excSite': "Site", 'cf.excSem': "Sem exceção", 'cf.excRemover': "Remover a exceção", 'cf.excEditarBu': "Editar a exceção de {b}", 'cf.excOcultar': "Ocultar o texto nos Goal Cards de {b}", 'cf.excMostrar': "Mostrar o texto nos Goal Cards de {b}", 'cf.excBusAjuda': "O texto aparece nos Goal Cards das BUs marcadas ({n} de {t}).", 'cf.excAparece': "Aparece", 'cf.excNaoAparece': "Não aparece", 'cf.excBuNoCard': "As exceções próprias de cada BU são preenchidas pela BU no Goal Card.", 'cf.excNoCiclo': "O texto de exceções e considerações dos Goal Cards fica na aba", 'cf.excPadraoTit': "Texto padrão do ciclo", 'cf.excPadraoAjuda': "Aparece na seção Exceptions and Considerations dos Goal Cards das BUs escolhidas ao lado; a BU não edita.", 'cf.excAplicarTit': "Aplicar um texto às BUs", 'cf.excAplicarAjuda': "Escreva o texto, marque as BUs e aplique. Cada BU pode ter um texto diferente.", 'cf.excNovoPh': "Ex.: variações de carga de concentrado de terceiros ficam fora do resultado.", 'cf.excTodas': "Marcar todas", 'cf.excNenhuma': "Desmarcar todas", 'cf.excAplicar': "Aplicar às BUs marcadas", 'cf.excAplicado': "Texto aplicado a {n} BU(s). Salve para gravar.", 'cf.excEmUso': "Exceptions and Considerations", 'cf.excPropria': "Próprio da BU", 'cf.excPadrao': "Padrão do ciclo", 'cf.excEditarBu': "Editar o texto de {b}", 'cf.excUsarPadrao': "Usar o padrão do ciclo", 'cf.e.excTam': "Texto de exceções com mais de 2.000 caracteres.", 'cf.diretorBu': "Diretor da BU", 'cf.dirPh': "Escolha o site para preencher", 'cf.buSiteRot': "Site", 'cf.un.nome': "Nome da unidade", 'gc.nome.titulo': "Título da meta", 'gc.nome.objective': "Objetivo / Meta", 'gc.nome.formula': "Fórmula de cálculo", 'gc.nome.unit': "Unidade de medida", 'gc.nome.ruler': "Régua", 'gc.nome.area': "Responsável da área", 'gc.nome.evidence': "Evidência", 'gc.nome.exceptions': "Exceções e considerações", 'm3.consolidado': "Resultado do nível acima · sem Goal Card próprio", 'cf.nivAdd': "Adicionar o nível {n} ao desdobramento", 'cf.nivSem': "Não há unidades de nível {n} em Unidades organizacionais", 'cf.nivRem': "Retirar {l} do desdobramento", 'cf.nivRemTxt': "As {n} meta(s) deste nível ficam inativas ao salvar (o histórico continua no banco).", 'cf.nivRemOk': "Retirar nível", 'cf.nivOk': "Nível {n} adicionado: cadastre as metas e salve", 'cf.e.srv.PAI': "Não foi possível salvar: há unidade sem a unidade pai do nível acima. Edite-a e escolha o pai.", 'cf.e.srv.NIVEL1': "Não foi possível salvar: só pode haver uma unidade de nível 1.", 'cf.e.srv.VINCULO': "Não foi possível salvar: a unidade excluída tem unidades abaixo ou Goal Card submetido.", 'cf.e.srv.DUPLICADA': "Não foi possível salvar: há duas unidades com o mesmo nome.", 'cf.e.srv.NIVEL': "Não foi possível salvar: nível inválido.", 'cf.un.unidade': "Unidade", 'cf.un.nomeAjuda1': "Como a unidade aparece nas telas. Ex.: Presidente", 'cf.un.nomeAjuda2': "Como a unidade aparece nas telas. Ex.: CEO VBM", 'cf.un.nomeAjuda3': "Como a unidade aparece nas telas. Ex.: COO VBM", 'cf.un.nomeAjuda4': "Nome da BU nas telas e no código do Goal Card. Ex.: Salobo, Ontario", 'cf.un.nomeAjuda5': "Como a unidade aparece nas telas", 'cf.un.escopoEscolha': "Escolha o escopo", 'cf.un.mdmRot': "Área e responsável · hierarquia N{n} do MDM", 'cf.un.mdmPh': "Buscar na hierarquia N{n} (área ou nome) para preencher", 'cf.un.mdmBusca': "Buscar no MDM", 'cf.esc.Corporativo': "Corporativo", 'cf.esc.Brasil': "Brasil", 'cf.esc.Canadá': "Canadá", 'cf.esc.Ásia': "JPN", 'cf.esc.JPN': "JPN", 'cf.esc.Reino Unido': "Reino Unido", 'cf.un.nivel': "Nível", 'cf.un.pai': "Unidade pai", 'cf.un.escopo': "Escopo de atuação", 'cf.un.area': "Área", 'cf.un.resp': "Responsável da área", 'cf.un.areaResp': "Responsável · Área", 'cf.un.estrutura': "Estrutura", 'cf.un.semEstrutura': "Nenhuma unidade acima das BUs: cadastre Presidente, CEO e COO.", 'cf.un.temFilha': "Tem unidades abaixo: exclua ou mova antes", 'cf.un.nivelN': "Nível {n}", 'cf.un.paiEscolha': "Escolha a unidade pai", 'cf.un.editar': "Editar unidade", 'cf.un.nova': "Nova unidade organizacional", 'cf.un.participa': "Participa do ciclo {c}", 'cf.un.ePai': "Escolha a unidade pai (nível acima).", 'cf.un.eUmPresidente': "Só pode haver uma unidade de nível 1.", 'cf.un.eEscopo': "Informe o escopo de atuação.", 'cf.un.ok': "{u} pronta: salve para gravar", 'cf.dirAjuda': "Preenchido pelo MDM (hierarquia N4) ao escolher o site. Você pode trocar.", 'cf.dirBuscando': "Buscando o diretor no MDM…", 'cf.dirSemMdm': "Sem diretor no MDM para este site: digite o nome", 'gc.site': "BU · Site", 'gc.selo.cadastro': "Cadastro da BU", 'cf.cicloSel': "Ciclo", 'cf.janelasDe': "Janelas do {c}", 'cf.jornadaResumo': "Jornada de {a} a {b} · {n} dias úteis", 'cf.jornadaVazia': "Preencha as datas das etapas para ver a jornada.", 'cf.etapaAtualN': "etapa atual: {e}", 'cf.iniPadrao': "Data padrão: o fim da etapa anterior. Altere se a etapa começar em outra data.", 'cf.e.iniOrdem': "{e}: o início não pode ser antes do início da etapa anterior.", 'cf.reabrir': "Reabrir ciclo", 'cf.reabrirTit': "Reabrir o {n}?", 'cf.reabrirTxt': "O ciclo volta a ser o ciclo aberto e suas janelas voltam a ser editáveis. Só pode haver um ciclo aberto.", 'cf.reabrirOk': "Reabrir ciclo", 'cf.novoCiclo': "Abrir novo ciclo", 'cf.soUmAberto': "Só pode haver um ciclo aberto: feche o ciclo atual antes de abrir outro.", 'cf.fecharTit': "Fechar o {n}?", 'cf.fecharTxt': "O ciclo passa a somente leitura. Só pode haver um ciclo aberto: depois de fechar, abra um novo ciclo para continuar.", 'cf.fecharOk': "Fechar ciclo", 'cf.cicloFechado': "{c} fechado", 'cf.cicloAberto': "{c} aberto", 'cf.janelasFechado': "Ciclo fechado: as janelas ficam somente para consulta.", 'cf.nome': "Nome do ciclo", 'cf.texto': "Texto padrão de exceções", 'cf.textoAjuda': "Aparece em todos os Goal Cards, na seção Exceptions and Considerations; a BU não edita.", 'cf.janelas': "Janelas do ciclo", 'cf.janelasAjuda': "As datas definem a jornada mostrada no Início, no Painel e nas Metas da BU. Cada etapa começa quando a anterior termina.", 'cf.g.todos': "Todos", 'cf.g.contribuidor': "Pontos focais", 'cf.g.aprovacao': "Aprovação", 'cf.g.consulta': "Consulta", 'cf.g.admin': "Administradores", 'cf.g1.contribuidor': "Ponto focal", 'cf.g1.aprovacao': "Grupo de aprovação", 'cf.g1.consulta': "Consulta", 'cf.g1.admin': "Administrador", 'cf.ativaAria': "{b} no ciclo {c}", 'cf.ativa': "Ativa", 'cf.inativa': "Fora", 'cf.verMetas': "Metas", 'cf.pontos': "Pontos", 'cf.noCiclo': "No ciclo", 'cf.busAjuda': "Fora do ciclo: a BU fica no cadastro, mas não recebe Goal Cards nem notificações e sai das somas de pontos. Excluir só é possível para unidade sem Goal Card submetido nem unidades abaixo.", 'cf.somaDe': "{s} de {t}", 'cf.todasBus': "Todas as BUs", 'cf.remover': "Remover {n} de {g}", 'cf.removerCurto': "Remover do grupo", 'cf.semPessoas': "Nenhuma pessoa com esse filtro.", 'cf.addTit': "Incluir pessoa num grupo", 'cf.novoUsuario': "Novo usuário", 'cf.usrTit': "Adicionar usuário", 'cf.usrSalvar': "Salvar usuário", 'cf.buscarPor': "Buscar por", 'cf.porNome': "Nome", 'cf.porEmail': "E-mail", 'cf.min2': "Digite ao menos 2 caracteres…", 'cf.nomeCompleto': "Nome completo", 'cf.cargo': "Cargo", 'cf.estado': "Estado", 'cf.cidade': "Cidade", 'cf.nUsuarios': "{n} usuários", 'cf.n1Usuario': "1 usuário", 'cf.matricula': "Matrícula", 'cf.matriculaPh': "Matrícula ou nome", 'cf.grupo': "Grupo", 'cf.adicionar': "Incluir", 'cf.buscaPh': "Buscar por nome, matrícula ou e-mail", 'cf.pessoa': "Pessoa", 'cf.tipo': "Tipo", 'cf.cooFixo': "Vem do desdobramento do COO", 'cf.tituloAria': "Título da meta {n}", 'cf.nova': "Nova", 'cf.pesoAria': "Peso da meta {n} em {b}", 'cf.totalBu': "Total por BU (precisa fechar {t} pts)", 'cf.metasAjuda': "Cada BU ativa precisa somar {t} pts. {c} pts vêm do resultado do scorecard do COO; o restante se distribui entre as metas específicas.", 'cf.rn16': "{n} BU(s) ainda não fecham o total. O servidor só grava quando todas fecham (RN-16).", 'cf.par.pesoTotal': "Total de pontos por BU", 'cf.par.pesoResultadoCoo': "Pontos do resultado do COO", 'cf.par.minComentario': "Mínimo de caracteres no comentário", 'cf.par.anexoMb': "Tamanho máximo de anexo", 'cf.parTxt.pesoTotal': "Soma que cada BU precisa fechar para gravar as metas (RN-16).", 'cf.parTxt.pesoResultadoCoo': "Parte de cada BU ligada ao resultado do scorecard do COO.", 'cf.parTxt.minComentario': "Exigido para devolver ou negar um Goal Card (RN-08, RN-09).", 'cf.parTxt.anexoMb': "Por arquivo, para Change Requests e evidências (fases 2 e 3).", 'cf.un.pts': "pts", 'cf.un.caracteres': "caracteres", 'cf.un.MB': "MB", 'cf.faixa': "Entre {a} e {b}", 'cf.paramAjuda': "Os limites ficam no banco (AIP_PARAMETRO); a interface nunca os fixa no código.", 'cf.tudoSalvo': "Tudo salvo", 'cf.pendente': "Pendência em: {a}.", 'cf.naoSalvas': "Alterações não salvas em: {a}", 'cf.ultimas': "Últimas alterações", 'cf.verLog': "Ver tudo no Action Log", 'cf.removido': "{n} sai do grupo ao salvar", 'cf.incluido': "{n} entra como {g} ao salvar", 'cf.descartado': "Alterações descartadas", 'cf.salvo': "Configuração salva", 'cf.dlgTit': "Criar o ciclo AIP {a}?", 'cf.dlgTitAno': "Abrir novo ciclo", 'cf.dlgAno': "Ano do ciclo", 'cf.dlgIni': "Início do ciclo", 'cf.dlgFim': "Fim · {e}", 'cf.dlgTxt3': "O novo ciclo nasce com a estrutura do atual (BUs, grupos, metas e pesos) e com as janelas em branco. Escolha o ano:", 'cf.dlgDepois': "escolha as datas das janelas e salve", 'cf.e.periodo': "{e}: as datas devem estar em {a} ou {b}.", 'cf.dlgSemAno': "Não há ano disponível para um novo ciclo.", 'cf.dlgEVazio': "Preencha todas as datas das janelas.", 'cf.dlgEPeriodo': "As datas devem estar em {a} ou {b}.", 'cf.dlgEOrdem': "O fim de {e} deve ser depois do início.", 'cf.dlgTxt': "O novo ciclo nasce com a estrutura do {c}:", 'cf.dlgBus': "{n} Business Units", 'cf.dlgPessoas': "{n} pessoas nos grupos", 'cf.dlgMetas': "{n} metas com os pesos atuais", 'cf.dlgJanelas': "Janelas em branco, para você definir", 'cf.clonado': "{c} criado"
    },
    en: {
      'p2.linha': 'Cycle timeline', 'p2.hoje': 'Today · {d}',
      'p2.linhaResumo': '{e} in progress — {n} business days to the window close and {o} to the official Goal Cards.',
      'p2.ph.concluida': 'Done', 'p2.ph.proxima': 'Next', 'p2.ph.restam': '{n} business days left', 'p2.ph.resta1': '1 business day left',
      'p2.ph.desdobramentoRot': 'goals', 'p2.ph.desdobramentoDet': 'Goals and weights set for {b} Business Units',
      'p2.ph.propostaRot': 'submitted', 'p2.ph.propostaDet': '{s} of {t} Goal Cards submitted<br>{r} in draft · {v} returned for adjustment', 'p2.ph.propostaDet1': '{s} of {t} Goal Cards submitted<br>{r} in draft · {v} returned for adjustment',
      'p2.ph.calibracaoRot': 'pending approval', 'p2.ph.calibracaoDet': '{a} with the BU Director · {b} with P&CI/COO',
      'p2.ph.paradas': '{n} stalled for more than {l} business days', 'p2.ph.parada1': '1 stalled for more than {l} business days',
      'p2.ph.oficialRot': 'approved', 'p2.ph.oficialDet': '{a} of {t} Goal Cards approved<br>{g} denied · {c} to complete',
      'ord.alca': 'Drag to reorder goal {n} (or use the ↑ ↓ keys)', 'ord.ok': 'Goal order saved for everyone', 'ord.erro': 'Could not save the goal order.',
      'm3.titulo': "AIP Goals", 'm3.aneisAria': 'Cycle journey · BU Goal Cards by stage', 'dl.pend': 'Pending', 'lv.exportar': 'Export PDF', 'lv.titulo': 'Export PDF', 'lv.texto': '16:9 book with the cycle cover, the goals summary and one page per Goal Card. Read only: nothing is changed.', 'lv.escopo': 'PDF scope', 'lv.atualBu': 'Current BU · {b}', 'lv.atualTxt': 'Summary and cards of the BU on screen', 'lv.todas': 'All BUs', 'lv.todasTxt': '{n} BUs · may take a few moments', 'lv.gerar': 'Generate PDF', 'lv.lendo': 'Reading Goal Cards: {i} of {n}…', 'lv.montando': 'Building the PDF: page {i} of {n}…', 'lv.nome': 'File name', 'lv.pronto': 'PDF generated: check your downloads folder.', 'lv.erro': 'Could not generate the PDF. Please try again.',
      'm3.atualizar': 'Refresh goals', 'm3.lista': 'Cascaded goals',
      'm3.caption': 'Business Unit goals with weight, status, focal point, version and last update', 'm3.colPeso': 'Weight (pts)', 'm3.colStatus': 'Status', 'm3.colContrib': 'Focal Point', 'm3.colAtualizacao': 'Last update', 'm3.colNivel': 'Level', 'm3.colDesde': 'In status since',
      'm3.erroTit': 'Could not load the goals', 'm3.semAcessoTit': 'No Business Unit in your scope',
      'm3.semAcessoTxt': 'Your user has no role in any BU of the active cycle, or the requested BU is outside your scope.',
      'm3.a.distribuido': 'Weight assigned', 'm3.a.submetido': 'Weight submitted', 'm3.a.aprovacao': 'Weight pending approval', 'm3.a.aprovado': 'Weight approved',
      'm3.pts': '{n} of {t} pts', 'm3.metas': '{n} goals', 'm3.meta1': '1 goal', 'm3.alerta': 'Sum of weights: {n} of {t} pts — review with the cycle administrator', 'm3.semBu': 'No BU in the cycle yet. The administrator adds the BUs in Administration › Business Units.',
      'm3.tipo.formula': 'Formula-based', 'm3.tipo.marcos': 'Milestone-based', 'm3.total': 'Total', 'm3.abrir': 'Open',
      'm3.anelAria': '{e}: {p} ({q}), {m}',
      'p2.eyebrow': 'Annual planning', 'p2.vis': 'Show:', 'p2.visAbs': 'Absolute numbers', 'p2.visPct': 'Percent of total', 'p2.prazo': 'due', 'p2.doTotalCurto': 'of total',
      'p2.et.desdobramento': 'COO cascade', 'p2.et.proposta': 'BU proposals', 'p2.et.calibracao': 'Calibration and Approval', 'p2.et.oficial': 'Official Goal Card',
      'p2.qt': '{n} of {t}', 'p2.qtFull': '{n} of {t} {r}', 'p2.q.desdobramento': 'cascaded goals', 'p2.q.proposta': 'Goal Cards submitted', 'p2.q.calibracao': 'Goal Cards pending approval', 'p2.q.oficial': 'Goal Cards approved',
      'p2.f2.concluida': 'Done', 'p2.f2.restam': '{n} business days left', 'p2.f2.resta1': '1 business day left', 'p2.f2.rascunho': '{n} in draft',
      'p2.f2.paradas': '{n} stalled', 'p2.f2.parada1': '1 stalled', 'p2.f2.semParadas': 'none stalled', 'p2.f2.negados': '{n} denied', 'p2.f2.bus': '{n} BUs',
      'p2.titulo': 'AIP Cycle', 'p2.tituloAba': 'Cycle dashboard', 'p2.sub': 'Goal Card status by Business Unit and time at each approval level.',
      'p2.agenda': 'Cycle agenda', 'p2.atualizar': 'Refresh dashboard', 'p2.kpisAria': 'Cycle indicators',
      'p2.k.total': 'Goal Cards', 'p2.k.submetidos': 'Submitted', 'p2.k.aprovado': 'Approved', 'p2.k.em_aprovacao': 'Pending approval', 'p2.k.em_revisao': 'In Review', 'p2.k.negado': 'Denied',
      'p2.s.total': 'in the cycle, {b} BUs', 'p2.s.submetidos': '{p} of total', 'p2.s.aprovado': '{p} of total', 'p2.s.em_aprovacao': '{n} stalled', 'p2.s.em_revisao': 'returned to BUs', 'p2.s.negado': 'out of the cycle',
      'p2.matriz': 'Status by Business Unit', 'p2.matrizCap': 'Goal Cards by Business Unit and status', 'p2.composicao': 'Breakdown', 'chip.paradaPl': 'Stalled', 'p2.totalGeral': 'Total',
      'p2.funil': 'Cycle funnel', 'p2.f.cards': 'Goal Cards', 'p2.f.submetidos': 'Submitted', 'p2.f.nivel1': 'Approved at level 1', 'p2.f.aprovados': 'Approved',
      'p2.doTotal': '{p} of total', 'p2.perda': '−{n} ({p}) did not move on', 'p2.funilAria': 'Funnel: {lista}.',
      'p2.tempo': 'Time in approval by level', 'p2.tempoNota': 'business days at the current level', 'p2.cards': '{n} cards', 'p2.card1': '1 card',
      'p2.nivelRes': 'median <b>{m}</b> · max <b>{x}</b> · <b>{p}</b> stalled', 'p2.semCards': 'No cards at this level.',
      'p2.leg.mediana': 'Median', 'p2.leg.faixa': 'Min–max', 'p2.leg.limite': '{n}-business-day limit',
      'p2.tempoAria': 'Time in approval: {lista}. Limit of {n} business days.', 'p2.dias': '{n} business days', 'p2.dia': '1 business day',
      'p2.parados': 'Longest stalled cards', 'p2.semParados': 'No card stalled above the limit.', 'p2.abrir': 'Open',
      'p2.erroTit': 'Could not load the dashboard', 'p2.semAcessoTit': 'Dashboard restricted to the P&CI/COO group',
      'p2.semAcessoTxt': 'The cycle dashboard is visible to the final approval group and the cycle administrator.',
      'p2.ag.proposta': 'BU proposal', 'p2.ag.calibracao': 'Calibration and approval', 'p2.ag.oficial': 'Official Goal Cards', 'p2.ag.atual': 'current',
      'nav.menu': 'AIP Goals screens', 'nav.abrir': 'Open menu', 'nav.menuCurto': 'Menu', 'nav.ciclo': 'Cycle', 'nav.inicio': 'Home', 'nav.pendencias': 'My pending items',
      'ini.sub': 'Setting, approval and record of the AIP goals of the Business Units.',
      'ini.cta': 'View my pending items', 'ini.numerosAria': 'Your status in the cycle', 'ini.nPend': 'Pending with you', 'ini.nPrazo': 'Next due date', 'ini.semPrazo': 'No due date', 'ini.abrir': 'Open',
      'ini.dPend': 'Goal Cards to fill in or decide, comments and actions under your responsibility.', 'ini.dPainel': 'Goal Card status by BU and time at each approval level.',
      'ini.dMetas': 'Cascaded goals with weight, type, status and version.', 'ini.dLog': 'Record of submissions, decisions and comments in the cycle.',
      'ini.dAcoes': 'Actions assigned in the cycle, with owner and due date.', 'ini.dConfig': 'Cycle windows, BUs, people, goals, weights and approval route.',
      'ab.eyebrow': 'Annual planning', 'ab.lead': 'Planning of the 2027 AIP goals for the VBM Business Units in Brazil, Canada and the International Refineries.',
      'ab.fEtapa': 'Current stage', 'ab.fOficial': 'Official Goal Cards', 'ab.fOficialSub': 'approved version of each goal', 'ab.noCiclo': 'in the {a} cycle', 'ab.busAria': 'Business Units in the cycle',
      'ab.indice': 'Go to', 'ab.jornada': 'Cycle journey', 'ab.emDia': 'You are up to date in this cycle.',
      'ab.alerta': '{n} stalled or overdue', 'ab.alerta1': '1 stalled or overdue', 'ab.proximo': 'Next due date',
      'ab.ate': 'until {d}', 'ab.encerrada': 'closed on {d}', 'ab.publicacao': 'published on {d}', 'ab.atual': 'Current stage', 'ab.concluida': 'done',
      'et.desdobramento': 'COO cascade', 'et.desdobramento.quem': 'Goals and weights per BU · Administrator',
      'et.proposta': 'BU proposal', 'et.proposta.quem': 'Goal Cards filled in · Focal points',
      'et.calibracao': 'Calibration and approval', 'et.calibracao.quem': 'BU Director · P&CI/COO group',
      'et.oficial': 'Official Goal Card', 'et.oficial.quem': 'Approved and locked version', 'nav.painel': 'Cycle dashboard',
      'nav.metas': "AIP Goals", 'nav.registro': 'Records', 'nav.config': 'Settings', 'nav.admin': 'Administration', 't12.voltar': 'Back', 't12.tit': 'Access not authorized', 't12.txt': 'Your user is not enabled to access this AIP Goals screen. Contact the system administrator.', 't12.inicio': 'Go to Home',
      'ui.telaCheia': 'Full screen',
      't01.titulo': 'My pending items', 't01.sub': 'Cards to fill in, decisions, unanswered comments and actions assigned to you.', 't01.resumo': 'Queue summary',
      't01.exemplo': 'Sample data — data model under validation (P-12)', 't01.desatualizado': 'Outdated data — showing the last reading',
      't01.atualizar': 'Refresh list', 't01.resumoAria': 'Filter by pending item type', 't01.filtrando': 'Filtering',
      't01.alertaTit': 'Stalled or overdue', 't01.alertaRodape': 'over {n} business days at the level or past due',
      't01.fila': 'Pending queue', 't01.caption': 'Pending items in the cycle, one per row', 't01.total': '{n} of {t} pending items', 't01.total1': '{n} of {t} pending item',
      't01.atualizado': 'Last updated {d}', 't01.atualizada': 'List refreshed.',
      'tipo.preencher': 'Fill in Goal Card', 'tipo.decidir': 'Pending decision', 'tipo.comentario': 'Unanswered comment', 'tipo.acao': 'Assigned action',
      'tipo.preencher.plural': 'To fill in', 'tipo.decidir.plural': 'Decisions', 'tipo.comentario.plural': 'Unanswered comments', 'tipo.acao.plural': 'Assigned actions',
      'tipo.preencher.rodape': 'Goal Cards in draft or returned', 'tipo.decidir.rodape': 'Approve, return or deny',
      'tipo.comentario.rodape': 'Awaiting your reply', 'tipo.acao.rodape': 'Assigned to you',
      'btn.preencher': 'Fill in', 'btn.ajustar': 'Adjust', 'btn.decidir': 'Review', 'btn.comentario': 'Reply', 'btn.acao': 'View action',
      'est.rascunho': 'Draft', 'est.em_aprovacao': 'Pending approval', 'est.em_revisao': 'In Review', 'est.aprovado': 'Approved', 'est.negado': 'Denied',
      'nivel': 'Level {a} of {t} · {n}', 'versao': 'v{n}', 'semVersao': 'not submitted yet', 'lbl.card': 'Card', 'lbl.versao': 'Version',
      'idade.hoje': 'Today', 'idade.dias': '{n} business days', 'idade.dia': '1 business day',
      'chip.parada': 'Stalled', 'chip.atrasada': 'Overdue', 'prazo.sem': 'No due date', 'prazo.vence': 'due {d}', 'prazo.venceu': 'was due {d}',
      'f.pais': 'Country', 'f.todos': 'All', 'f.todas': 'All', 'f.ordenar': 'Sort by:', 'f.urgencia': 'Urgency', 'f.prazo': 'Due date', 'f.idade': 'Age',
      'f.soAlerta': 'Stalled or overdue only:',
      'col.pendencia': 'Pending item', 'col.meta': 'Goal', 'col.situacao': 'Status', 'col.prazo': 'Due date', 'col.idade': 'Age', 'col.acao': 'Action',
      'est.vazioTit': 'No pending items', 'est.vazioTxt': 'You are up to date in this cycle. New items show up here and arrive by e-mail.',
      'est.filtroTit': 'Nothing matches these filters', 'est.limpar': 'Clear filters',
      'est.erroTit': 'Could not load your pending items', 'est.tentar': 'Try again',
      'est.erroRede': 'No response from the server. Check your connection and try again.', 'est.erroTempo': 'The server took longer than expected.',
      'est.erroLimite': 'Too many requests in a row. Wait a minute.', 'est.erroGeral': 'Try again shortly. If it persists, contact the cycle administrator.',
      'est.semAcessoTit': 'No access to AIP Goals', 'est.semAcessoTxt': 'Your user has no role in the active cycle. Contact the cycle administrator (P&CI).',
      'est.construcaoTit': 'Screen under construction', 'est.construcaoTxt': 'This screen is part of the MVP and has not been published yet.',
      'est.voltar': 'Back to home',
      'gc.linhaAria': "Goal Card timeline", 'gc.exemplo': "Sample data — actions validated and simulated, nothing is saved (P-12)", 'gc.bu.edicao': "Editing BU", 'gc.bu.analise': "Reviewing BU", 'gc.bu.leitura': "Viewing BU", 'gc.erroTit': "Could not load the Goal Card", 'gc.naoEncontradoTit': "Goal Card not found", 'gc.naoEncontradoTxt': "The address does not match a Goal Card of the active cycle, or your user has no role in the cycle.", 'gc.irMetas': "Go to AIP Goals", 'gc.voltar': "AIP Goals · {b}", 'gc.modo.edicao': "Editing — BU focal points", 'gc.modo.analise': "Review — approval group", 'gc.modo.leitura': "Read only", 'gc.pol.maior': "Higher is better", 'gc.pol.menor': "Lower is better", 'gc.grupoAprov': "Approval group (single level)", 'gc.passo.rascunho': "Draft", 'gc.passo.submetido': "Submitted", 'gc.passo.em_aprovacao': "Pending approval", 'gc.passo.aprovado': "Approved", 'gc.passo.negado': "Denied", 'gc.passo.em_revisao': "Returned for changes", 'gc.peso': "Weight", 'gc.origem': "Source", 'gc.desdobramento': "COO cascade (read only)", 'gc.ajustar': "Adjust", 'gc.alterada': "Changed since v{v}", 'gc.completa': "Complete", 'gc.pendente': "Required", 'gc.revisaoAria': "Review of section {s}", 'gc.rev.ok': "OK", 'gc.rev.ajustar': "Adjust", 'gc.com1': "1 comment", 'gc.coms': "{n} comments", 'gc.semCom': "Comment", 'gc.naoPreenchido': "Not filled in", 'gc.caracteres': "{n} characters", 'gc.caracteresDe': "{n} of {t} characters", 'gc.regua.min': "Minimum", 'gc.regua.meta': "Target", 'gc.regua.exc': "Exceptional", 'gc.area': "Area", 'gc.responsavel': "Owner", 'gc.textoPadrao': "Text set by the administration (not editable)", 'gc.excecoesBu': "BU exceptions", 'gc.papel.aprovador': "Approval group", 'gc.papel.contribuidor': "Focal Point", 'gc.novoCom': "Write a comment on this section", 'gc.publicar': "Post", 'gc.semPermCom': "The read-only group does not comment.", 'gc.obrigatorios': "Required fields", 'gc.deObrig': "of {t} filled in", 'gc.faltam': "Still to fill in:", 'gc.de': "of {t} items", 'gc.salvoLocal': "Saved at {h} in this browser", 'gc.semAlteracao': "No changes", 'pd.tit': "Can't submit yet — {n} required fields pending", 'pd.tit1': "Can't submit yet — 1 required field pending", 'pd.txt': 'Fill in the fields below and submit again. Your draft is kept as it is.', 'pd.ir': 'Go to field', 'pd.agora': 'Fill in now', 'pd.fechar': 'Close', 'gc.decisao': "Decision", 'gc.decisaoSub': "Mark each section as OK or Adjust. The group decision is final.", 'gc.semAnalise': "not reviewed", 'gc.alteradasResumo': "Changed since v{v}: {l}", 'gc.comentario': "Decision comment", 'gc.minimo': "At least {n} characters to return or deny", 'gc.erro.comentario': "Write a comment with at least {n} characters.", 'gc.erro.secaoAjustar': "To return, mark at least one section as Adjust.", 'gc.erro.obrigatorios': "There are required fields not filled in.", 'gc.acao.submeter': "Submit", 'gc.acao.reabrir': "Reopen for editing", 'gc.conf.reabrir.tit': "Reopen the approved Goal Card?", 'gc.conf.reabrir.txt': "The card goes back to Draft and can be edited and submitted again; the approved v{v} stays in the history.", 'gc.feito.reabrir': "Goal Card reopened for editing", 'gc.leitura.aprovadoAdmin': "Approved official version. As administrator, you can reopen the card for editing.", 'gc.erro.ajusteSemComentario': "Write the comment for each item marked for adjustment.", 'gc.erro.aprovarComAjuste': "Some items are marked for adjustment: return the card or unmark them.", 'ap.ajustarItem': "Mark for adjustment", 'ap.ajusteDe': "Adjustment · {s}", 'ap.ajObrig': "Write what needs adjusting to mark the item.", 'ap.ajRemover': "Remove mark", 'ap.ajSalvar': "Save adjustment", 'ap.ajPendente': "Adjustment without text", 'ap.ajTxt': "What needs to be adjusted", 'ap.ajPh': "Explain the expected adjustment for this item", 'ap.nMarcadas': "{n} item(s) marked for adjustment", 'ap.marqueAjuste': "Use the pencil to mark the items that need adjustment", 'gc.acao.aprovar': "Approve", 'gc.acao.devolver': "Return", 'gc.acao.negar': "Deny", 'gc.confirmar': "Confirm", 'gc.cancelar': "Cancel", 'gc.conf.submeter.tit': "Submit the Goal Card?", 'gc.conf.submeter.txt': "Creates version v{v} and sends it to the approval group.", 'gc.conf.aprovar.tit': "Approve the Goal Card?", 'gc.conf.aprovar.txt': "v{v} becomes the official version and the card is locked.", 'gc.conf.devolver.tit': "Return for changes?", 'gc.conf.devolver.txt': "The card goes back to the focal points on the sections marked Adjust.", 'gc.conf.negar.tit': "Deny the goal?", 'gc.conf.negar.txt': "The goal will not be used in the cycle. Only the administrator can reopen it.", 'gc.feito.submeter': "Goal Card submitted", 'gc.feito.aprovar': "Goal Card approved", 'gc.feito.devolver': "Goal Card returned", 'gc.feito.negar': "Goal denied", 'gc.resumo': "Summary", 'gc.somenteLeitura': "Read only", 'gc.submetidoPor': "Submitted by", 'gc.rn12': "You edited or submitted this card: the decision stays with the other group members (RN-12).", 'gc.leituraDica': "Only BU focal points edit and submit; approvers only approve or return.", 'gc.selo.desdobramento': 'Cascade', 'gc.selo.ciclo': 'Set by the administration', 'gc.polaridade': 'Goal direction', 'gc.leg.travado': 'Comes from the cascade or the cycle (read only)', 'gc.leg.bu': 'Filled in by the BU', 'gc.leg.obrig': 'required', 'gc.meta': 'Goal:', 'gc.ant': 'Previous goal', 'gc.prox': 'Next goal', 'gc.acao.salvar': 'Save draft', 'gc.salvoToast': 'Draft saved', 'gc.verComs': '{n} comment(s) on {s} — view', 'gc.comsDe': 'Comments · {s}', 'gc.fechar': 'Close', 'gc.leitura.rascunho': 'Draft: only the BU focal points edit.', 'gc.leitura.em_revisao': 'Returned for changes: only the BU focal points edit.', 'gc.leitura.em_aprovacao': 'Pending approval: the approval group decides in the approval queue.', 'gc.leitura.aprovado': 'Official version: locked (reopening only in the initial cycle window, RN-17).', 'gc.leitura.negado': 'Goal denied: only the administrator reopens.', 'gc.ph.ruler.min': 'Minimum', 'gc.ph.ruler.meta': 'Target', 'gc.ph.ruler.exc': 'Exceptional', 'gc.ph.objective': 'Describe what the goal aims to achieve', 'gc.ph.formula': 'E.g. actual production ÷ budgeted production', 'gc.ph.area.area': 'Responsible area', 'gc.ph.area.responsavel': 'Owner name', 'gc.ph.evidence': 'Document or report that proves the result', 'gc.ph.exceptions.bu': 'BU-specific exceptions (optional)', 'nav.aprovacoes': 'Approvals', 'tela.aprovacoes': 'Approvals', "gc.voce": "You", 'gc.comPublicado': "Comment posted", 'ap.titulo': 'Approvals', 'ap.atualizar': 'Refresh queue', 'ap.idade': 'In the queue for:', 'ap.idade.todas': 'Any time', 'ap.idade.3': '3+ business days', 'ap.idade.5': '5+ business days', 'ap.fila': 'Approval queue', 'ap.filaSub': 'Oldest first · any group member decides (RN-06)', 'ap.erroTit': 'Could not load the approval queue', 'ap.vazioTit': 'No Goal Card waiting for a decision', 'ap.vazioTxt': 'When a BU submits a Goal Card, it shows up here.', 'ap.vazioFiltroTxt': 'Nothing in the queue with this filter. Change the BU or the time in the queue.', 'ap.dias': '{n} d', 'ap.diasFull': 'In the queue for {n} business days', 'ap.hoje': 'today', 'ap.resub': 'Resubmission', 'ap.voceEditou': 'You edited', 'ap.rn12Curto': 'You edited or submitted this card: another group member decides (RN-12)', 'ap.selecione': 'Select a Goal Card in the queue to review.', 'ap.carregando': 'Loading the Goal Card…', 'ap.erroCard': 'Could not load this Goal Card.', 'ap.abrirCard': 'Open Goal Card', 'ap.historico': 'History', 'ap.progresso': '{n} of {t} sections reviewed', 'ap.nAjustar': '{n} to adjust', 'ap.antes': 'Before (v{v})', 'ap.alteradas': 'Changed since v{v}: {l}. Changed sections are highlighted.', 'ap.semAlteracao': 'First submission (v1): there is no previous version to compare.', 'ap.secaoRev': 'Review of {s}', 'ap.comentar': 'Comment', 'ap.comentarSecao': 'Comment on {s}', 'ap.novoCom': 'Comment on this section (visible to the BU)', 'ap.publicar': 'Post', 'ap.cancelar': 'Cancel', 'ap.comentOpcional': 'Optional: what to fix is already written on each ticked section', 'ap.confirmarDev': 'Confirm return', 'ap.decisaoTit': 'Approval group decision', 'ap.decisaoSub': 'Items without the pencil are approved. Returning needs at least one item marked for adjustment, with its comment, plus the decision comment. The decision is final (single level).', 'ap.restantes': '{n} left in the queue', 'ap.restante1': '1 left in the queue', 'ap.filaVazia': 'Queue completed', 'ap.submetidoPor': 'Submitted by {p}', 'ap.desde': 'since {d}', 'ap.peso': '{n} pts', 'ap.marcarTodas': 'Mark unreviewed sections as OK', 'ap.limpar': 'Clear review',
      'ap.massaBotao': 'Bulk approve', 'ap.massaBotaoDica': 'Open the options and approve at once the {n} Goal Card(s) waiting for your decision', 'ap.massaBotaoVazio': 'No Goal Card waiting for your decision right now', 'ap.massaTit': 'Bulk approve',
      'ap.massaAjuda': 'Pick the level, tick the units and approve: it applies to every goal of the unit in the queue, or only to the ticked goals. Returning a card is still done one by one, on the card itself.',
      'ap.massaNivelAria': 'Unit level',
      'ap.massaUnidades': 'Units in the queue',
      'ap.massaFila': '{n} in the queue you can decide',
      'ap.massaTodasMetas': 'All goals of the unit in the queue',
      'ap.massaSoMetas': 'Only the ticked goals',
      'ap.massaSemMetas': 'No goal of the ticked units is in the queue.',
      'ap.massaComentario': 'Approval comment',
      'ap.massaComentarioPh': 'Applies to every Goal Card approved now (it shows in the Action Log).',
      'ap.massaAprovar': 'Approve ticked ({n})',
      'ap.massaEnviando': 'Approving…',
      'ap.massaMarcados': 'Goal Card(s) ticked',
      'ap.massaMarqueAlgo': 'Tick at least one unit.',
      'ap.massaMarqueMeta': 'Tick at least one goal.',
      'ap.massaMetasN': '{n} goal(s) in the queue for the ticked units',
      'ap.massaConfTit': 'Approve {n} Goal Card(s)?',
      'ap.massaConfTxt': 'The decision is final at this level: each card moves to the next approval level or becomes the official version.',
      'ap.massaConfN': '{n} Goal Card(s)',
      'ap.massaConfOk': 'Approve the {n}',
      'ap.massaOkTit': '{n} Goal Card(s) approved',
      'ap.massaPulados': '{n} did not go through:',
      'ap.massaMot.estado': 'left the approval queue',
      'ap.massaMot.ja_decidido': 'already decided',
      'ap.massaMot.nivel': 'belongs to another level',
      'ap.massaMot.rn12': 'you edited or submitted it (RN-12)',
      'ap.massaMot.sem_nivel': 'no approval level',
      'ap.massaMot.sem_versao': 'no submitted version',
      'ap.massaMot.nao_encontrado': 'not found in the queue',
      'ap.massaMot.outro': 'could not be approved',

      'nav.desdobramento': 'Goals Matrix', 'tela.desdobramento': 'Goals Matrix', 'ini.dDesd': 'From the COO scorecard to the goals and weights of each Business Unit.',
      'dd.titulo': 'Goals Matrix', 'dd.nivel1': 'COO scorecard', 'dd.atualizar': 'Refresh cascade', 'dd.matriz': 'Cascade to the Business Units',
      'dd.exemplo': 'Sample data — structure from the 2027 reference material (draft); card status simulated',
      'dd.caption': 'Weight of each goal by Business Unit and Goal Card status', 'dd.erroTit': 'Could not load the cascade',
      'dd.barraAria': 'COO scorecard composition: {l}', 'dd.resultadoCeo': 'CEO scorecard result', 'dd.compartilhada': 'Shared with {l}',
      'dd.min': 'Min', 'dd.alvo': 'Target', 'dd.exc': 'Except.', 'dd.paraBu': 'BU goal #{n}', 'dd.paraBus': 'BU goals #{n}', 'dd.paraTodas': '{p}% of each BU as the COO result',
      'dd.grupoResultado': 'COO scorecard result', 'dd.grupoEspecificas': 'BU-specific goals', 'dd.nova': 'New',
      'dd.meta': 'Goal',
      'dd.total': 'Total', 'dd.aprovado': 'Weight approved', 'dd.ptsDe': '{n} of {t}', 'dd.celula': '{b} · {m}: {p} pts · {e}', 'dd.semCard': 'no Goal Card',
      'dd.filtrar': 'Highlight the BU goals that come from {m}', 'dd.limpar': 'Show all goals',
      'dd.alerta': 'Sum of weights differs from {t} pts in {l} — review with the cycle administrator', 'dd.badgeTodas': '{p}% of each BU', 'dd.doScorecard': 'of the COO scorecard', 'dd.doScorecardCeo': 'of the CEO scorecard', 'dd.baseBus': 'Basis of the COO result in {n} BUs', 'dd.aprovados': '{a} of {t} approved', 'dd.emAprov': '{n} pending approval', 'dd.irBu': 'Open the goals of {b}',
      'tela.painel': 'Cycle dashboard', 'tela.metas': "AIP Goals", 'tela.action-log': 'Action Log', 'tela.acoes': 'Actions',
      'tela.configuracao': 'Administration', 'tela.goal-card': 'Goal Card', 'cf.e.ano': "Enter a year between 2020 and 2100.", 'cf.anoMudou': "Year changed (was {a}); also check the cycle name and windows.", 'cf.e.tituloN': "Goal {n} at level {l} needs a title.", 'cf.e.nivelNome': "Every level needs a name.", 'cf.e.nivelTotal': "{l}: the total per unit ranges from 1 to 1000 pts.", 'cf.e.nivelHerdado': "{l}: inherited points must be between 0 and the total (the first level inherits none).", 'cf.e.salto': "GA can only be active with GG active: the cascade does not skip levels.", 'cf.e.buNome': "Enter the BU name.", 'cf.e.buSite': "The BU must be a site registered in IBP.SITES: pick a name from the list.", 'cf.buSite': "Site (IBP.SITES)", 'cf.buEscolha': "Choose the site", 'cf.buSemSite': "Every IBP.SITES site is already in the cycle", 'cf.e.buDup': "A BU named {b} already exists.", 'cf.e.buPais': "Enter the BU country or region.", 'cf.buNome': "BU name", 'cf.buPais': "Country or region", 'cf.antes': "was: {b}", 'cf.ok': "Done", 'cf.editar': "Edit", 'cf.editarBu': "Edit {b}", 'cf.excluir': "Delete", 'cf.naoExclui': "Has {n} submitted Goal Card(s): cannot be deleted; take it out of the cycle", 'cf.excluirBu': "Delete {b}", 'cf.novaBuTit': "New Business Unit", 'cf.buNomePh': "E.g. Voisey's Bay", 'cf.buPaisPh': "E.g. Canada", 'cf.busCiclo': "Changes apply to {c}, the open cycle you are configuring.", 'cf.novaBu': "New unit", 'cf.cardsSub': "Submitted cards", 'cf.noCicloN': "In {c}", 'cf.nivelAria': "Cascade level", 'cf.paiBu': "Business Unit:", 'cf.paiGg': "General Management:", 'cf.resultadoDe': "{l} result", 'cf.herdadoTxt': "Points inherited from the level above (Parameters)", 'cf.remMeta': "Remove the goal", 'cf.remMetaAria': "Remove goal {n}", 'cf.totalUn': "Total per unit (must close {t} pts)", 'cf.metasAjudaN': "Each {l} unit must add up to {t} pts: {h} pts come from the {a} result; the rest is split across this level goals.", 'cf.metasAjudaTopo': "Each {l} unit must add up to {t} pts, split across this level goals.", 'cf.addMeta': "New goal in {l}", 'cf.rn16N': "{n} unit(s) do not close the total yet (RN-16). You can save now and finish later.", 'cf.nivelNomeAria': "Name of level {n}", 'cf.nivelTotalAria': "Total points per unit in {l}", 'cf.nivelHerdadoAria': "Points {l} inherits from {a}", 'cf.obrigatorio': "Required", 'cf.opcional': "Optional", 'cf.herdadoEdit': "Points inherited from the level above (editable)", 'cf.nivelAtivoAria': "{l} in the cascade", 'cf.inativo': "Off", 'cf.niveisTit': "Point cascade levels", 'cf.niveisAjuda': "The cascade goes from the CEO down to Area Management. At each level every unit closes the total points: part comes from the level above result and the rest goes to the level goals (Goals and weights tab).", 'cf.nivel': "Level", 'cf.unidades': "Units", 'cf.totalPts': "Total per unit", 'cf.herdadoPts': "Inherited from above", 'cf.livrePts': "For this level goals", 'cf.noDesdob': "In the cascade", 'cf.limitesTit': "Rule limits", 'cf.metaRemovida': "Goal {n} is removed when you save", 'cf.buIncluida': "{b} joins the cycle when you save", 'cf.diretorAuto': "Director of {b} filled from the MDM: {d}. You can change it in Edit.", 'cf.excluirTit': "Delete BU {b}?", 'cf.excluirTxt': "The BU has no submitted Goal Card. When you save, these also go:", 'cf.excluirPessoas': "{n} people in this BU groups", 'cf.excluirPesos': "This BU goal weights", 'cf.excluirGg': "{n} General Management unit(s) and their Area units", 'cf.excluirOk': "Delete BU", 'cf.buExcluida': "{b} is removed when you save", 'vs.titulo': "Versions", 'vs.linhaAria': "Goal Card versions", 'vs.atualizar': "Refresh versions", 'vs.comparar': "Compare:", 'vs.origem': "From version", 'vs.trocar': "Swap versions", 'vs.destino': "To version", 'vs.exibir': "Show:", 'vs.soMudou': "Only what changed", 'vs.verLog': "History in the Action Log", 'vs.erroTit': "Could not load the versions", 'vs.oficialN': "Official: v{n}", 'vs.oficial': "Official", 'vs.semTit': "No version yet", 'vs.semTxt': "This card is a draft: v1 is created on the first submission.", 'vs.semDica': "Drafts do not create versions; each submission, resubmission or approved CR creates an immutable version.", 'vs.abrirCard': "Open the Goal Card", 'vs.semLinha': "no submitted version", 'vs.dec.aprovar': "Approved", 'vs.dec.devolver': "Returned for changes", 'vs.dec.negar': "Denied", 'vs.dec.pendente': "Awaiting the approval group decision", 'vs.noAria': "Version {v}: {m}. {d}", 'vs.mot.submissao': "Submission", 'vs.mot.resubmissao': "Resubmission", 'vs.mot.reabertura': "Reopening", 'vs.mot.cr': "Change Request", 'vs.de': "From", 'vs.para': "To", 'vs.unicaTit': "v{v} · only version", 'vs.unicaTxt': "The comparison appears from the second submission on.", 'vs.campo': "Field", 'vs.notaPend': "v{v} awaits the approval group decision.", 'vs.mudou1': "1 field changed", 'vs.mudou': "{n} fields changed", 'vs.igual1': "1 unchanged", 'vs.iguais': "{n} unchanged", 'vs.nadaMudou': "No field changed between the two versions", 'vs.caption': "Comparison of v{a} with v{b}", 'vs.alterado': "Changed", 'vs.pedido': "Change requested", 'vs.verIguais': "Also show the {n} unchanged fields", 'vs.link1': "1 version", 'vs.link': "{n} versions", 'vs.historico': "History", 'tela.versoes': "Versions", 'lg.resumoAria': "Events by type", 'lg.exportar': "Export to Excel", 'lg.atualizar': "Refresh Action Log", 'lg.periodo': "Period:", 'lg.meta': "Goal:", 'lg.secao': "Section:", 'lg.tipo': "Type:", 'lg.linha': "Timeline", 'lg.imutavel': "Immutable record: no event can be edited or deleted", 'lg.erroTit': "Could not load the Action Log", 'lg.f.submeteu': "submitted v{v}", 'lg.f.resubmeteu': "resubmitted as v{v}", 'lg.f.recolheu': "withdrew the submission", 'lg.f.aprovar': "approved v{v}, now the official version", 'lg.f.devolver': "returned v{v} for changes", 'lg.f.negar': "denied the goal (v{v})", 'lg.f.reabriu': "reopened the card in the initial cycle window (RN-17)", 'lg.f.comentou': "commented on {s}", 'lg.hoje': "Today", 'lg.ontem': "Yesterday", 'lg.r.todos': "Events", 'lg.r.decSub': "approve, return or deny", 'lg.r.negSub': "blocked attempts", 'lg.r.cfgSub': "changes in T11", 'lg.r.comSub': "from the approval group", 'lg.r.subSub': "includes resubmissions", 'lg.tp.submissao': "Submission", 'lg.tp.recolhimento': "Withdrawal", 'lg.tp.decisao': "Decision", 'lg.tp.reabertura': "Reopening", 'lg.tp.comentario': "Comment", 'lg.tp.configuracao': "Settings", 'lg.tp.acesso_negado': "Access denied", 'lg.per.7': "7 days", 'lg.per.30': "30 days", 'lg.per.ciclo': "Whole cycle", 'lg.todasMetas': "All goals", 'lg.todasSecoes': "All sections", 'lg.todosTipos': "All types", 'lg.tirarCard': "Remove the Goal Card filter", 'lg.limpar': "Clear filters", 'lg.vazioTit': "No events in this view", 'lg.vazioTxt': "Widen the period or remove a filter.", 'lg.antesDepois': "Value before and after", 'lg.antes': "Before", 'lg.depois': "After", 'lg.metaN': "Goal {n}", 'lg.versoes': "Versions", 'lg.papel.contribuidor': "Focal Point", 'lg.papel.aprovador': "Approval group", 'lg.papel.consulta': "Read-only", 'lg.papel.leitor': "Read-only", 'lg.papel.admin': "Administrator", 'lg.mais': "Show {n} more ({t} left)", 'lg.col.quando': "When", 'lg.col.tipo': "Type", 'lg.col.quem': "Who", 'lg.col.papel': "Role", 'lg.col.bu': "BU", 'lg.col.meta': "Goal", 'lg.col.card': "Goal Card", 'lg.col.secao': "Section", 'lg.col.versao': "Version", 'lg.col.detalhe': "Detail", 'lg.col.antes': "Before", 'lg.col.depois': "After", 'lg.exportado': "{n} events exported", 'lg.erroExportar': "Could not export.", 'cf.eyebrow': "Cycle settings", 'cf.titulo': "Administration", 'cf.resumoAria': "Cycle settings summary", 'cf.atualizar': "Refresh settings", 'cf.secao': "Section:", 'cf.clonar': "New cycle from this one", 'cf.clonarAno': "Create AIP {a} from this one", 'cf.clonarOk': "Create cycle", 'cf.descartar': "Discard", 'cf.salvar': "Save changes", 'cf.salvando': "Saving…", 'cf.erroTit': "Could not load the settings", 'cf.aba.ciclo': "Cycle", 'cf.aba.bus': "Organizational units", 'cf.aba.niveis': "Approval levels", 'cf.sub.niveis': "Cycle approval steps, in the order each card goes through. Who decides each level is set in Groups.", 'cf.niv.tit': "Cycle approval levels", 'cf.niv.ajuda': "The code follows the flow order: a submitted card goes to level 1 and, once approved, moves to the next level that fits its unit type. When returned, it goes back to the same level after resubmission. Already approved cards do not redo new levels.", 'cf.niv.codigo': "Level code", 'cf.niv.area': "Area responsible for approval", 'cf.niv.areaPh': "E.g.: Goals regulatory area", 'cf.niv.un': "Units that go through this level", 'cf.niv.aprov': "Approvers", 'cf.niv.aguard': "Cards waiting", 'cf.niv.situacao': "Status", 'cf.niv.un1': "CEO", 'cf.niv.un2': "COO", 'cf.niv.un3': "Business Units", 'cf.niv.un4': "Below the BU", 'cf.niv.nivelN': "Level {n}", 'cf.niv.novo': "New level", 'cf.niv.rem': "Remove level {n}", 'cf.niv.removido': "Level {n} removed (save to apply).", 'cf.niv.emUso': "In use: cards waiting or decisions recorded at this level", 'cf.niv.ativoAria': "Level {n} active", 'cf.niv.semAprov': "No one registered at this level.", 'cf.nivelAprov': "Approval level", 'cf.e.nivNome': "Enter the responsible area for level {n}.", 'cf.e.nivUn': "Select at least one unit type for level {n}.", 'cf.e.semNivel': "No active approval level: nobody will be able to submit cards.", 'cf.e.nivInexistente': "{n} is in an approval level that no longer exists; pick another or remove.", 'gc.nivDevolvido': "Returned", 'ap.aguardaJanela': "Waiting for the decision of stage {e}: {a}.", 'ap.aguardaNivel': "Waiting for the decision of level {n}: {a}.", 'dd.naoIniciado': "Not edited", 'cf.etapaN': "Stage {n}", 'cf.e.etNome': "Enter the name of stage {n}.", 'cf.etNomePt': "Stage name (Portuguese)", 'cf.etNomeEn': "Stage name (English)", 'cf.novaEtapa': "New stage", 'cf.remEtapa': "Remove stage {n}", 'cf.etapaRemovida': "Stage removed (save to apply).", 'cf.etEditar': "Edit the name of stage {n}", 'cf.etDlgTit': "Name of stage {n}", 'cf.etSalvar': "Save", 'p2.qf.1': "goals cascaded", 'p2.qf.2': "goals submitted", 'p2.qf.nivel': "goals approved at {a}", 'cf.atv': "Activity", 'cf.atv.cascata': "Cascade", 'cf.atv.proposta': "Proposal (cards submitted)", 'cf.atv.nivel': "Level {n} · {a}", 'cf.atv.off': "off", 'cf.atv.nenhuma': "None (deadline only)", 'cf.e.atvDup': "{e}: this activity is already in another window.", 'cf.e.atvNivel': "{e}: the selected approval level no longer exists.", 'p2.qf.3': "goals approved at level 1", 'p2.qf.4': "goals approved at the last level", 'gc.acao.reenviar': "Resend correction", 'gc.correcaoDica': "The card is at the 1st approval level and has not been reviewed yet: you can correct and resend it (a new version is created). Once the 1st level approves or returns it, editing closes.", 'cf.excNivelAria': "Unit level", 'cf.excAplicarA': "Apply to:", 'cf.excTodasMetas': "All goals of the unit (standard text)", 'cf.excSoMetas': "Only the ticked goals", 'cf.excSemMetas': "No goal with a Goal Card in the ticked units.", 'cf.excEditarMeta': "Edit exception · {b} · {n}", 'cf.excAplicadoMetas': "Text applied to {n} goal(s). Save to keep it.", 'cf.excNadaMetas': "The ticked goals already have their own text: edit with the pencil.", 'cf.excMetaPadrao': "The goal goes back to the unit's standard text. Save to keep it.", 'cf.excUnTodasComTexto': "The goals of the ticked units already have their own exception: edit them with the search below.", 'cf.excMarqueUn': "Tick the units above to see their goals.", 'cf.excBuscaPh': "Search unit or goal", 'cf.excBuscaVazia': "No unit or goal found.", 'cf.excMetasN': "{n} goal(s) without their own exception in the ticked units", 'cf.excEmTodas': "in all ticked units", 'cf.excAbrir': "Show goals with their own exception", 'cf.excFechar': "Hide goals with their own exception", 'cf.excMetas1': "1 goal with its own exception", 'cf.excMetasProprias': "{n} goals with their own exception", 'lg.tp.rascunho': "Draft", 'lg.f.rascunho': "saved the draft", 'nav.pendentes': "{n} waiting for your decision", 'gc.entendi': "Got it", 'gc.feito.corrigir': "Correction resent", 'gc.okSubmeter': "Version {v} was sent and is waiting for approval.", 'gc.okCorrecao': "The correction was sent as version {v}; the card is still waiting for the 1st approval level.", 'gc.okReabrir': "The card went back to Draft and can be edited by the focal point.", 'gc.okAprovadoFinal': "Approved at the last level: this is the official version.", 'gc.okSegue': "Approved at this level; it moves on to {a}.", 'gc.okDevolvido': "The card went back to the focal point for adjustment and, once resent, returns to this level.", 'ap.adminSoVe': "The administrator follows the queue but does not approve or return: the decision belongs to the level's approvers.", 'lg.nSel': "{n} selected", 'lg.f.aprovar0': "approved, now the official version", 'lg.f.devolver0': "returned for changes", 'lg.fluxoTit': "Approval flow · where the cards are", 'lg.visao.ficha': "By Goal Card", 'lg.visao.evento': "By event", 'lg.et.rascunho': "Draft", 'lg.et.submetido': "Submitted", 'lg.et.aprovado': "Approved", 'lg.et.rascunhoSub': "with saved edits", 'lg.et.submetidoSub': "already sent", 'lg.et.aprovadoSub': "official version", 'lg.et.aguardando': "waiting", 'lg.gargalo': "bottleneck · {n} stuck", 'lg.devolvidasN': "{n} returned", 'lg.menos1d': "under 1 day", 'lg.nDias': "{n} d", 'lg.p.rascunho': "Draft", 'lg.p.submetido': "Submitted v{v}", 'lg.p.reenviado': "Resent v{v}", 'lg.p.reaberto': "Reopened", 'lg.p.devolvido': "Returned · Level {n}", 'lg.p.corrigir': "Focal point correction", 'lg.p.aprovado': "Approved", 'lg.p.aguardaApr': "Approval", 'lg.p.aguardaHa': "waiting for {d}", 'lg.p.oficial': "official version", 'lg.paradaHa': "stuck for {d} business days · {n}", 'lg.semFichas': "No card in this selection.", 'lg.notaFluxo': "The flow and the cards follow the Business Unit and Goal filters; Period, Section and Type apply to the By event view.", 'lg.maisFichas': "Show {n} more of {t} cards", 'lg.d.tit': "Full event data", 'lg.d.evento': "Event", 'lg.d.quando': "Date and time", 'lg.d.autor': "Done by", 'lg.d.card': "Goal Card", 'lg.d.meta': "Goal", 'lg.d.versao': "Version", 'lg.d.nivel': "Approval level", 'lg.d.nivelTxt': "Level {n} · {a}", 'lg.d.secao': "Section", 'lg.d.mudanca': "Status / change", 'lg.d.registro': "Record", 'cf.aba.grupos': "Groups", 'cf.aba.metas': "Goals and weights", 'cf.aba.parametros': "Parameters", 'cf.sub.ciclo': "Name, journey windows and standard exceptions text", 'cf.sub.bus': "President › CEO › COO › BUs: units and BU participation in the open cycle", 'cf.sub.grupos': "Who fills in, who approves and who reads", 'cf.sub.metas': "Goals and weights for each cascade level: CEO, COO and BU (100 pts per unit)", 'cf.sub.parametros': "Point cascade levels", 'cf.marcaErro': "Changed, with an issue", 'cf.marcaAlt': "Changed, not saved", 'cf.r.bus': "Active Business Units", 'cf.r.busSub': "in {p} regions", 'cf.r.pessoas': "People in groups", 'cf.r.pessoasSub': "{a} in the approval group", 'cf.r.metas': "Goals", 'cf.r.metasSub': "{n} new this cycle", 'cf.r.pontos': "BUs at {t} pts", 'cf.r.pontosOk': "All close the total (RN-16)", 'cf.r.pontosPend': "{n} with a sum different from the total", 'cf.r.oficial': "Official Goal Cards", 'cf.r.etapa': "Current stage: {e}", 'cf.e.nome': "Enter the cycle name.", 'cf.e.data': "Enter the date for {e}.", 'cf.e.ordem': "{e} must end after the previous stage.", 'cf.e.titulo': "Goal {n} needs a title.", 'cf.e.soma': "{b} adds up to {s} of {t} pts.", 'cf.e.excesso': "A unit cannot add up to more than {t} pts: the weight was capped at {c}.", 'cf.e.somaMax': "{b} adds up to {s} pts, above the total of {t}: lower a weight.", 'cf.e.semAprov': "No one in the approval group yet: submitted cards can only be decided once someone is added.", 'cf.e.semAdmin': "The cycle needs at least one administrator.", 'cf.e.faixa': "{p}: use a value between {a} and {b}.", 'cf.e.semBu': "No active BU in the cycle: add the BUs before distributing the goals.", 'cf.e.matVazia': "Enter the employee ID or pick the person from the list.", 'cf.e.matNao': "Employee ID {m} is not in the Portal user directory.", 'cf.e.jaNoGrupo': "{n} is already in this group.", 'cf.e.rn16Srv': "The server refused: a BU has a weight sum different from the total (RN-16).", 'cf.e.salvar': "Could not save. Review the issues and try again.", 'cf.e.clonar': "Could not create the new cycle.", 'cf.de': "From", 'cf.ate': "to", 'cf.du1': "1 business day", 'cf.du': "{n} business days", 'cf.ident': "Identification", 'cf.ano': "Year", 'cf.situacao': "Status", 'cf.aberto': "Open", 'cf.fechado': "Closed", 'cf.fechar': "Close cycle", 'ap.eyebrow': "AIP cycle", 'cf.aba.excecoes': "Exceptions", 'cf.sub.excecoes': "Exceptions and Considerations: text per site, not editable by the BU", 'cf.excSalvarSite': 'Save', 'cf.excJaTem': 'This site already has a text: change it with the pencil in the table', 'cf.excTit': "Exception text", 'cf.excAjuda': "Pick the level, write the text, tick the units and add: it applies to all goals of the unit or only to the ticked goals. The BU cannot edit it. Each unit and each goal can have a different text.", 'cf.excPh': "E.g. third-party concentrate feed variations are excluded from the result.", 'cf.excSites': "Sites", 'cf.excTodos': "Tick all", 'cf.excNenhum': "Untick all", 'cf.excAdicionar': "Add to ticked sites", 'cf.excAplicado': "Text added to {n} site(s). Save to keep it.", 'cf.excPorBu': "Exception in use at each site", 'cf.excSite': "Site", 'cf.excSem': "No exception", 'cf.excRemover': "Remove the exception", 'cf.excEditarBu': "Edit the {b} exception", 'cf.excOcultar': "Hide the text on {b} Goal Cards", 'cf.excMostrar': "Show the text on {b} Goal Cards", 'cf.excBusAjuda': "The text is shown on the Goal Cards of the ticked BUs ({n} of {t}).", 'cf.excAparece': "Shown", 'cf.excNaoAparece': "Not shown", 'cf.excBuNoCard': "Each BU fills in its own exceptions on the Goal Card.", 'cf.excNoCiclo': "The Goal Card exceptions and considerations text is in the tab", 'cf.excPadraoTit': "Cycle default text", 'cf.excPadraoAjuda': "Shown in the Exceptions and Considerations section of the Goal Cards of the BUs chosen alongside; the BU does not edit it.", 'cf.excAplicarTit': "Apply a text to BUs", 'cf.excAplicarAjuda': "Write the text, tick the BUs and apply. Each BU can have a different text.", 'cf.excNovoPh': "E.g. third-party concentrate feed variations are excluded from the result.", 'cf.excTodas': "Tick all", 'cf.excNenhuma': "Untick all", 'cf.excAplicar': "Apply to ticked BUs", 'cf.excAplicado': "Text applied to {n} BU(s). Save to keep it.", 'cf.excEmUso': "Exceptions and Considerations", 'cf.excPropria': "BU's own", 'cf.excPadrao': "Cycle default", 'cf.excEditarBu': "Edit {b} text", 'cf.excUsarPadrao': "Use the cycle default", 'cf.e.excTam': "Exceptions text over 2,000 characters.", 'cf.diretorBu': "BU director", 'cf.dirPh': "Pick the site to fill in", 'cf.buSiteRot': "Site", 'cf.un.nome': "Unit name", 'gc.nome.titulo': "Goal Title", 'gc.nome.objective': "Objective / Goal", 'gc.nome.formula': "Calculation Formula", 'gc.nome.unit': "Unit of Measurement", 'gc.nome.ruler': "Ruler", 'gc.nome.area': "Area Responsible", 'gc.nome.evidence': "Evidence", 'gc.nome.exceptions': "Exceptions and Considerations", 'm3.consolidado': "Result of the level above · no Goal Card of its own", 'gc.unid.Meses': "Months", 'gc.unid.Data': "Date", 'cf.nivAdd': "Add level {n} to the cascade", 'cf.nivSem': "No level {n} units in Organizational units", 'cf.nivRem': "Remove {l} from the cascade", 'cf.nivRemTxt': "The {n} goal(s) of this level become inactive when you save (history stays in the database).", 'cf.nivRemOk': "Remove level", 'cf.nivOk': "Level {n} added: add the goals and save", 'cf.e.srv.PAI': "Could not save: a unit has no parent at the level above. Edit it and pick the parent.", 'cf.e.srv.NIVEL1': "Could not save: there can be only one level 1 unit.", 'cf.e.srv.VINCULO': "Could not save: the deleted unit has units below or a submitted Goal Card.", 'cf.e.srv.DUPLICADA': "Could not save: two units have the same name.", 'cf.e.srv.NIVEL': "Could not save: invalid level.", 'cf.un.unidade': "Unit", 'cf.un.nomeAjuda1': "How the unit shows on screens. E.g.: President", 'cf.un.nomeAjuda2': "How the unit shows on screens. E.g.: CEO VBM", 'cf.un.nomeAjuda3': "How the unit shows on screens. E.g.: COO VBM", 'cf.un.nomeAjuda4': "BU name on screens and in the Goal Card code. E.g.: Salobo, Ontario", 'cf.un.nomeAjuda5': "How the unit shows on screens", 'cf.un.escopoEscolha': "Pick the scope", 'cf.un.mdmRot': "Area and owner · MDM hierarchy N{n}", 'cf.un.mdmPh': "Search hierarchy N{n} (area or name) to fill in", 'cf.un.mdmBusca': "Search the MDM", 'cf.esc.Corporativo': "Corporate", 'cf.esc.Brasil': "Brazil", 'cf.esc.Canadá': "Canada", 'cf.esc.Ásia': "JPN", 'cf.esc.JPN': "JPN", 'cf.esc.Reino Unido': "UK", 'cf.un.nivel': "Level", 'cf.un.pai': "Parent unit", 'cf.un.escopo': "Scope", 'cf.un.area': "Area", 'cf.un.resp': "Area owner", 'cf.un.areaResp': "Owner · Area", 'cf.un.estrutura': "Structure", 'cf.un.semEstrutura': "No unit above the BUs: add President, CEO and COO.", 'cf.un.temFilha': "Has units below: delete or move them first", 'cf.un.nivelN': "Level {n}", 'cf.un.paiEscolha': "Pick the parent unit", 'cf.un.editar': "Edit unit", 'cf.un.nova': "New organizational unit", 'cf.un.participa': "Takes part in {c}", 'cf.un.ePai': "Pick the parent unit (level above).", 'cf.un.eUmPresidente': "There can be only one level 1 unit.", 'cf.un.eEscopo': "Enter the scope.", 'cf.un.ok': "{u} ready: save to record", 'cf.dirAjuda': "Filled from the MDM (hierarchy N4) when you pick the site. You can change it.", 'cf.dirBuscando': "Looking up the director in the MDM…", 'cf.dirSemMdm': "No director in the MDM for this site: type the name", 'gc.site': "BU · Site", 'gc.selo.cadastro': "BU record", 'cf.cicloSel': "Cycle", 'cf.janelasDe': "{c} windows", 'cf.jornadaResumo': "Journey from {a} to {b} · {n} business days", 'cf.jornadaVazia': "Fill in the stage dates to see the journey.", 'cf.etapaAtualN': "current stage: {e}", 'cf.iniPadrao': "Default date: the end of the previous stage. Change it if the stage starts on another date.", 'cf.e.iniOrdem': "{e}: the start cannot be before the start of the previous stage.", 'cf.reabrir': "Reopen cycle", 'cf.reabrirTit': "Reopen {n}?", 'cf.reabrirTxt': "The cycle becomes the open cycle again and its windows become editable. Only one cycle can be open.", 'cf.reabrirOk': "Reopen cycle", 'cf.novoCiclo': "Open new cycle", 'cf.soUmAberto': "Only one cycle can be open: close the current cycle before opening another.", 'cf.fecharTit': "Close {n}?", 'cf.fecharTxt': "The cycle becomes read-only. Only one cycle can be open: after closing, open a new cycle to continue.", 'cf.fecharOk': "Close cycle", 'cf.cicloFechado': "{c} closed", 'cf.cicloAberto': "{c} opened", 'cf.janelasFechado': "Closed cycle: the windows are for reference only.", 'cf.nome': "Cycle name", 'cf.texto': "Standard exceptions text", 'cf.textoAjuda': "Shown on every Goal Card, in Exceptions and Considerations; BUs cannot edit it.", 'cf.janelas': "Cycle windows", 'cf.janelasAjuda': "The dates drive the journey shown on Home, the Cycle dashboard and BU goals. Each stage starts when the previous one ends.", 'cf.g.todos': "All", 'cf.g.contribuidor': "Focal Points", 'cf.g.aprovacao': "Approval", 'cf.g.consulta': "Read-only", 'cf.g.admin': "Administrators", 'cf.g1.contribuidor': "Focal Point", 'cf.g1.aprovacao': "Approval group", 'cf.g1.consulta': "Read-only", 'cf.g1.admin': "Administrator", 'cf.ativaAria': "{b} in cycle {c}", 'cf.ativa': "Active", 'cf.inativa': "Out", 'cf.verMetas': "Goals", 'cf.pontos': "Points", 'cf.noCiclo': "In cycle", 'cf.busAjuda': "Out of the cycle: the BU stays registered but receives no Goal Cards or notifications and leaves the point sums. Only a BU with no submitted Goal Card can be deleted.", 'cf.somaDe': "{s} of {t}", 'cf.todasBus': "All BUs", 'cf.remover': "Remove {n} from {g}", 'cf.removerCurto': "Remove from group", 'cf.semPessoas': "No one matches this filter.", 'cf.addTit': "Add a person to a group", 'cf.novoUsuario': "New user", 'cf.usrTit': "Add user", 'cf.usrSalvar': "Save user", 'cf.buscarPor': "Search by", 'cf.porNome': "Name", 'cf.porEmail': "E-mail", 'cf.min2': "Type at least 2 characters…", 'cf.nomeCompleto': "Full name", 'cf.cargo': "Job title", 'cf.estado': "State", 'cf.cidade': "City", 'cf.nUsuarios': "{n} users", 'cf.n1Usuario': "1 user", 'cf.matricula': "Employee ID", 'cf.matriculaPh': "Employee ID or name", 'cf.grupo': "Group", 'cf.adicionar': "Add", 'cf.buscaPh': "Search by name, ID or e-mail", 'cf.pessoa': "Person", 'cf.tipo': "Type", 'cf.cooFixo': "Comes from the COO cascade", 'cf.tituloAria': "Title of goal {n}", 'cf.nova': "New", 'cf.pesoAria': "Weight of goal {n} in {b}", 'cf.totalBu': "Total per BU (must close {t} pts)", 'cf.metasAjuda': "Each active BU must add up to {t} pts. {c} pts come from the COO scorecard result; the rest is split across the specific goals.", 'cf.rn16': "{n} BU(s) do not close the total yet. The server only saves when all of them do (RN-16).", 'cf.par.pesoTotal': "Total points per BU", 'cf.par.pesoResultadoCoo': "COO result points", 'cf.par.minComentario': "Minimum comment length", 'cf.par.anexoMb': "Maximum attachment size", 'cf.parTxt.pesoTotal': "Sum each BU must close to save its goals (RN-16).", 'cf.parTxt.pesoResultadoCoo': "Share of each BU tied to the COO scorecard result.", 'cf.parTxt.minComentario': "Required to return or deny a Goal Card (RN-08, RN-09).", 'cf.parTxt.anexoMb': "Per file, for Change Requests and evidence (phases 2 and 3).", 'cf.un.pts': "pts", 'cf.un.caracteres': "characters", 'cf.un.MB': "MB", 'cf.faixa': "Between {a} and {b}", 'cf.paramAjuda': "Limits live in the database (AIP_PARAMETRO); the interface never hard-codes them.", 'cf.tudoSalvo': "All saved", 'cf.pendente': "Issue in: {a}.", 'cf.naoSalvas': "Unsaved changes in: {a}", 'cf.ultimas': "Latest changes", 'cf.verLog': "See all in the Action Log", 'cf.removido': "{n} leaves the group when you save", 'cf.incluido': "{n} joins as {g} when you save", 'cf.descartado': "Changes discarded", 'cf.salvo': "Settings saved", 'cf.dlgTit': "Create the AIP {a} cycle?", 'cf.dlgTitAno': "Open new cycle", 'cf.dlgAno': "Cycle year", 'cf.dlgIni': "Cycle start", 'cf.dlgFim': "End · {e}", 'cf.dlgTxt3': "The new cycle starts with the current structure (BUs, groups, goals and weights) and blank windows. Pick the year:", 'cf.dlgDepois': "pick the window dates and save", 'cf.e.periodo': "{e}: dates must be in {a} or {b}.", 'cf.dlgSemAno': "No year available for a new cycle.", 'cf.dlgEVazio': "Fill in all window dates.", 'cf.dlgEPeriodo': "Dates must be in {a} or {b}.", 'cf.dlgEOrdem': "The end of {e} must be after its start.", 'cf.dlgTxt': "The new cycle starts with the structure of {c}:", 'cf.dlgBus': "{n} Business Units", 'cf.dlgPessoas': "{n} people in groups", 'cf.dlgMetas': "{n} goals with the current weights", 'cf.dlgJanelas': "Blank windows for you to set", 'cf.clonado': "{c} created"
    }
  });

  S.traduzir(); // textos fixos da tela (data-i18n) já no idioma escolhido

  // ── Utilitários ──
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function ico(id) { return '<svg class="ico" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function dataCurta(isoTxt) {
    if (!isoTxt) return '—';
    var p = String(isoTxt).split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    return d.toLocaleDateString(S.idioma === 'en' ? 'en-US' : 'pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
  }
  var toastTimer = null;
  // Aviso de sucesso em pop-up (D-72): mesmo estilo dos pop-ups da ficha; fecha no "x", Esc ou sozinho em 3 s
  var okTimer = null;
  function avisoSucesso(titulo, texto) {
    var d = $('okDlg'); if (!d) return toast(titulo);
    $('okDlgTit').textContent = titulo; $('okDlgTxt').textContent = texto || ''; $('okDlgTxt').hidden = !texto;
    // Aviso não bloqueante (sem escurecer a tela): some sozinho em 3 s; o "x" ou Esc fecham antes
    if (!d.open) { if (d.show) d.show(); else d.setAttribute('open', ''); }
    clearTimeout(okTimer); okTimer = setTimeout(function () { if (d.open) d.close(); }, 3000);
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#okDlgOk')) { var d = $('okDlg'); if (d && d.close) d.close(); } });
  document.addEventListener('keydown', function (e) { var d = $('okDlg'); if (e.key === 'Escape' && d && d.open) d.close(); });
  function toast(msg, erro) {
    var t = $('toast');
    t.textContent = msg; t.classList.toggle('is-err', !!erro); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }

  // ── Início: ciclo ativo e papéis do usuário (api/inicio) ──
  var dados = null;
  function carregar() {
    return fetch('api/inicio', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { dados = j; renderTudo(); })
      .catch(function (err) { console.error('[aip-goals] inicio:', err); });
  }
  function renderTudo() {
    if (!dados) return; renderAbertura(); aplicarPerfis(); renderPendentes();
    // Papéis chegaram depois das metas (aberto direto no AIP Goals ou na Goals Matrix): redesenha para mostrar as alças de ordem (D-79)
    if (souAdmin()) { if (m3.dados && !$('vistaMetas').hidden) m3Render(); if (dd.dados && !$('vistaDesdobramento').hidden) ddRender(); }
  }
  // Menu Aprovações (D-70): quantos cards esperam a decisão do usuário
  function renderPendentes() {
    var el = $('navAprov'); if (!el) return;
    var n = Number(dados && dados.pendentesAprovacao) || 0;
    el.hidden = n < 1; el.textContent = n > 99 ? '99+' : String(n);
    el.setAttribute('title', S.t('nav.pendentes', { n: n })); el.setAttribute('aria-label', S.t('nav.pendentes', { n: n }));
  }

  // ── Início: estado do usuário e jornada do ciclo ──
  // Nome da etapa no idioma da tela (D-55); sem nome gravado, o texto padrão da etapa de origem
  function etNome(e) { if (!e) return ''; var n = S.idioma === 'en' ? (e.nomeEn || e.nome) : e.nome; return n || S.t('p2.et.' + e.id); }
  function etIndice(c, id) { var l = (c.etapas || []); for (var i = 0; i < l.length; i++) if (l[i].id === id) return i; return -1; }
  function dataLonga(isoTxt) {
    if (!isoTxt) return '—';
    var p = String(isoTxt).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(S.idioma === 'en' ? 'en-US' : 'pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function renderAbertura() {
    var c = (dados && dados.ciclo) || {};
    if (c.ano) $('abAno').textContent = String(c.ano);
    $('jornadaCiclo').textContent = c.nome ? ' · ' + c.nome : '';
    var ets = c.etapas || [], atual = etIndice(c, c.etapaAtual);
    var porId = {}; ets.forEach(function (e) { porId[e.id] = e; });
    // Fatos do ciclo: etapa aberta, publicação dos Goal Cards oficiais e BUs por país
    var etAtual = porId[c.etapaAtual] || {};
    $('fEtapa').textContent = atual >= 0 ? etNome(etAtual) : '—';
    $('fEtapaPrazo').textContent = etAtual.fim ? S.t('ab.ate', { d: dataCurta(etAtual.fim) }) : '';
    $('fOficial').textContent = porId.oficial && porId.oficial.fim ? dataLonga(porId.oficial.fim) : '—';
    var bus = (c.bus || []).filter(function (b) { return b.nivel == null || b.nivel === 4; }); // só as BUs (nível 4)
    $('fBus').textContent = bus.length ? S.fmt(bus.length, 0) : '—';
    $('fBusSub').textContent = c.ano ? S.t('ab.noCiclo', { a: c.ano }) : '';
    $('jornada').innerHTML = ets.map(function (e, i) {
      var id = e.id;
      var est = atual < 0 ? '' : i < atual ? ' is-feita' : i === atual ? ' is-atual' : '';
      var data = e.fim ? esc(S.t(i < atual ? 'ab.encerrada' : id === 'oficial' ? 'ab.publicacao' : 'ab.ate', { d: dataCurta(e.fim) })) : '';
      var tag = i === atual ? '<span class="etapa-tag">' + esc(S.t('ab.atual')) + '</span>' : i < atual ? '<span class="etapa-ok">✓ ' + esc(S.t('ab.concluida')) + '</span>' : '';
      return '<li class="etapa' + est + '"' + (i === atual ? ' aria-current="step"' : '') + '>' +
        '<span class="etapa-nome">' + esc(etNome(e)) + '</span>' +
        '<span class="etapa-quem">' + esc(e.fixa === false ? '' : S.t('et.' + id + '.quem') === 'et.' + id + '.quem' ? '' : S.t('et.' + id + '.quem')) + '</span>' +
        '<span class="etapa-data">' + data + tag + '</span></li>';
    }).join('');
  }

  // Menu e cartões do início: cada perfil vê só o que pode usar (§6.4)
  function aplicarPerfis() {
    var papeis = ((dados && dados.usuario && dados.usuario.papeis) || []).map(function (p) { return p.papel; });
    document.querySelectorAll('[data-perfis]').forEach(function (a) {
      var pode = (a.getAttribute('data-perfis') || '').split(' ');
      a.hidden = !(pode.indexOf('todos') >= 0 || pode.some(function (p) { return papeis.indexOf(p) >= 0; }));
    });
  }

  document.querySelectorAll('[data-tela-cheia]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    });
  });

  // ══ T02 · Painel do ciclo ══
  // Dados: GET api/painel?pais=&bu= — totais, matriz, funil e tempos calculados no servidor a partir dos cards (CA-15).
  // Filtro País › BU no hash (#painel?pais=&bu=): o Voltar do navegador volta com o mesmo filtro.
  var p2 = { dados: null, cache: {}, filtro: { pais: '', bu: '' }, carregando: null };
  var EST_ORDEM = ['rascunho', 'em_aprovacao', 'em_revisao', 'aprovado'];
  // ── Legenda dinâmica (D-81): com 2+ níveis de aprovação, "Em aprovação" ganha uma cor por nível (1 laranja, 2 azul, 3+ roxo)
  // e "Em revisão" passa a vermelho. Com 0 ou 1 nível a legenda é a de sempre. Só AIP Goals e Goals Matrix (classe .dl na vista).
  var dl = { niveis: [], ciclo: null };
  function dlLer(d) { dl.niveis = (d && d.niveis) || []; dl.ciclo = (d && d.ciclo) || null; }
  function dlAtiva() { return dl.niveis.length > 1; }
  function dlPos(no) { for (var i = 0; i < dl.niveis.length; i++) if (dl.niveis[i].no === no) return i; return -1; }
  function dlNv(no) { var i = dlPos(no); return dlAtiva() && i >= 0 ? ' nv' + Math.min(i + 1, 3) : ''; }
  // Cor do cartão/ficha na etapa de aprovação em que está (vazio fora de "em aprovação" ou sem legenda dinâmica)
  function dlNvDe(estado, nivelNo) { return estado === 'em_aprovacao' && nivelNo != null ? dlNv(nivelNo) : ''; }
  function dlRotulo(n) {
    var et = ((dl.ciclo || {}).etapas || []).filter(function (e) { return e.atividade === 'nivel' && Number(e.nivel) === n.no; })[0];
    return S.t('dl.pend') + ' · ' + (et ? etNome(et) : n.nome);
  }
  function dlLegenda() {
    var li = function (cls, txt) { return '<li><span class="swatch p2-seg-' + cls + '"></span>' + esc(txt) + '</li>'; };
    if (!dlAtiva()) return EST_ORDEM.map(function (e) { return li(e, S.t('est.' + e)); }).join('');
    return li('rascunho', S.t('est.rascunho')) +
      dl.niveis.map(function (n, i) { return li('em_aprovacao nv' + Math.min(i + 1, 3), dlRotulo(n)); }).join('') +
      li('em_revisao', S.t('est.em_revisao')) + li('aprovado', S.t('est.aprovado'));
  }
  function pct(v) { return v == null ? '—' : S.fmt(v * 100, 0) + '%'; }
  function p2LerFiltro() {
    var q = new URLSearchParams((location.hash.split('?')[1]) || '');
    p2.filtro = { pais: q.get('pais') || '', bu: q.get('bu') || '' };
  }
  function p2GravarFiltro() {
    var q = new URLSearchParams();
    if (p2.filtro.pais) q.set('pais', p2.filtro.pais);
    if (p2.filtro.bu) q.set('bu', p2.filtro.bu);
    var alvo = '#painel' + (q.toString() ? '?' + q.toString() : '');
    if (location.hash !== alvo) history.pushState(null, '', location.pathname + location.search + alvo);
  }
  function p2Estado(qual) {
    $('p2Corpo').hidden = qual !== 'ok';
    $('p2Erro').hidden = qual !== 'erro';
    $('p2SemAcesso').hidden = qual !== 'acesso';
  }
  function p2Carregar(fresco) {
    var chave = p2.filtro.pais + '|' + p2.filtro.bu;
    if (p2.cache[chave] && fresco !== true) { p2.dados = p2.cache[chave]; p2Render(); if (fresco !== 'sil') return Promise.resolve(); } // 'sil': mostra o que tem e atualiza por baixo
    var q = new URLSearchParams();
    if (p2.filtro.pais) q.set('pais', p2.filtro.pais);
    if (p2.filtro.bu) q.set('bu', p2.filtro.bu);
    if (fresco) q.set('fresco', '1');
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    $('p2Corpo').setAttribute('aria-busy', 'true');
    return fetch('api/painel' + (q.toString() ? '?' + q.toString() : ''), { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (r.status === 401 || r.status === 403) { var e = new Error('acesso'); e.tipo = 'acesso'; throw e; }
        if (r.status === 400) { p2.filtro = { pais: '', bu: '' }; p2GravarFiltro(); var f = new Error('filtro'); f.tipo = 'filtro'; throw f; }
        if (r.status === 429) { var l = new Error('limite'); l.tipo = 'limite'; throw l; }
        if (!r.ok) { var g = new Error('http ' + r.status); g.tipo = 'geral'; throw g; }
        return r.json();
      })
      .then(function (j) { p2.cache[chave] = j; p2.dados = j; if (fresco === true) toast(S.t('t01.atualizada')); p2Render(); })
      .catch(function (err) {
        if (fresco === 'sil' && p2.dados) return; // falha ao atualizar em segundo plano: mantém o que já está na tela
        // Erro de código (não de rede) vai para o console; a tela mostra a mensagem genérica
        if (!err.tipo && err.name !== 'AbortError' && !(err instanceof TypeError && /fetch/i.test(err.message))) console.error('[aip-goals] painel:', err);
        var tipo = err.tipo || (err.name === 'AbortError' ? 'tempo' : 'rede');
        if (tipo === 'filtro') return p2Carregar(false);
        if (tipo === 'acesso') return p2Estado('acesso');
        $('p2ErroTxt').textContent = S.t({ tempo: 'est.erroTempo', limite: 'est.erroLimite', rede: 'est.erroRede' }[tipo] || 'est.erroGeral');
        p2Estado('erro');
      })
      .then(function () { clearTimeout(timer); $('p2Corpo').removeAttribute('aria-busy'); });
  }

  function p2Render() {
    var d = p2.dados; if (!d) return;
    p2Estado('ok');
    var c = d.ciclo || {}, t = d.totais || {}, lim = (d.parametros || {}).diasParado || 3;
    if (c.ano) $('p2Ano').textContent = String(c.ano);
    $('p2Desatualizado').hidden = !d.desatualizado;
    $('p2Atualizado').textContent = d.atualizadoEm ? S.t('t01.atualizado', { d: S.dataHora(new Date(d.atualizadoEm)) }) : '';

    p2RenderLinha(d);

    // Legenda da composição (cor + rótulo)
    $('p2Legenda').innerHTML = EST_ORDEM.map(function (e) { return '<li><span class="swatch p2-seg-' + e + '"></span>' + esc(S.t('est.' + e)) + '</li>'; }).join('');

    // Matriz BU × situação, agrupada por país
    var linhas = [], paisAtual = null;
    (d.porBu || []).forEach(function (l) {
      if (l.bu.pais !== paisAtual) { paisAtual = l.bu.pais; linhas.push('<tr class="p2-pais"><td colspan="9">' + esc(cfEscopoNome(paisAtual)) + '</td></tr>'); }
      var barra = EST_ORDEM.filter(function (e) { return l[e]; }).map(function (e) {
        return '<span class="p2-seg-' + e + '" style="width:' + (l[e] / l.total * 100).toFixed(2) + '%" title="' + esc(S.t('est.' + e) + ': ' + S.fmt(l[e], 0)) + '"></span>';
      }).join('');
      var rotulo = l.bu.sigla + ': ' + EST_ORDEM.map(function (e) { return S.t('est.' + e) + ' ' + l[e]; }).join(', ');
      linhas.push('<tr><th scope="row" class="p2-bu"><a href="#metas?bu=' + encodeURIComponent(l.bu.sigla) + '">' + esc(l.bu.sigla) + '</a></th>' +
        '<td><div class="p2-barra" role="img" aria-label="' + esc(rotulo) + '">' + barra + '</div></td>' +
        EST_ORDEM.map(function (e) { return '<td class="num' + (l[e] ? '' : ' zero') + '">' + S.fmt(l[e], 0) + '</td>'; }).join('') +
        '<td class="num"><b>' + S.fmt(l.total, 0) + '</b></td>' +
        '<td class="num">' + (l.paradas ? '<span class="p2-parada-n">' + S.fmt(l.paradas, 0) + '</span>' : '<span class="zero">0</span>') + '</td></tr>');
    });
    $('p2Linhas').innerHTML = linhas.join('');
    $('p2Rodape').innerHTML = '<tr><td>' + esc(S.t('p2.totalGeral')) + '</td><td></td>' +
      EST_ORDEM.map(function (e) { return '<td class="num">' + S.fmt(t[e] || 0, 0) + '</td>'; }).join('') +
      '<td class="num">' + S.fmt(t.total || 0, 0) + '</td><td class="num">' + S.fmt(t.paradas || 0, 0) + '</td></tr>';

    // Funil
    var f = d.funil || [], base = (f[0] && f[0].n) || 0;
    $('p2Funil').innerHTML = f.map(function (e, i) {
      var perda = i > 0 ? f[i - 1].n - e.n : 0;
      return (i > 0 ? '<li class="p2-perda" aria-hidden="true">' + esc(S.t('p2.perda', { n: S.fmt(perda, 0), p: pct(f[i - 1].n ? perda / f[i - 1].n : null) })) + '</li>' : '') +
        '<li class="p2-etapa"><span class="p2-etapa-rot">' + esc(S.t('p2.f.' + e.id)) + '</span>' +
        '<span class="p2-etapa-trilho"><span class="p2-etapa-barra" style="display:block;width:' + (base ? e.n / base * 100 : 0).toFixed(2) + '%"></span></span>' +
        '<span class="p2-etapa-val">' + S.fmt(e.n, 0) + '<small>' + esc(S.t('p2.doTotal', { p: pct(base ? e.n / base : null) })) + '</small></span></li>';
    }).join('');
    $('p2Funil').setAttribute('aria-label', S.t('p2.funilAria', { lista: f.map(function (e) { return S.t('p2.f.' + e.id) + ' ' + e.n; }).join(', ') }));

    // Tempo por nível: escala comum aos dois níveis
    var niveis = d.niveis || [];
    var maxEscala = Math.max(lim + 2, Math.max.apply(null, niveis.map(function (n) { return n.max || 0; })) + 1);
    var pos = function (v) { return (v / maxEscala * 100).toFixed(2) + '%'; };
    $('p2TempoNota').textContent = S.t('p2.tempoNota');
    $('p2Tempo').innerHTML = niveis.map(function (n) {
      var cab = '<div class="p2-nivel-cab"><span class="p2-nivel-nome">' + esc(S.t('nivel', { a: S.fmt(n.nivel, 0), t: S.fmt(2, 0), n: n.nome })) +
        ' <small>· ' + esc(S.t(n.cards === 1 ? 'p2.card1' : 'p2.cards', { n: S.fmt(n.cards, 0) })) + '</small></span>' +
        (n.cards ? '<span class="p2-nivel-resumo">' + S.t('p2.nivelRes', { m: esc(S.fmt(n.mediana, n.mediana % 1 ? 1 : 0)), x: esc(S.fmt(n.max, 0)), p: esc(S.fmt(n.paradas, 0)) }) + '</span>' : '') + '</div>';
      if (!n.cards) return '<div>' + cab + '<p class="p2-sem">' + esc(S.t('p2.semCards')) + '</p></div>';
      return '<div>' + cab + '<div class="p2-escala">' +
        '<span class="p2-faixa" style="left:' + pos(n.min) + ';width:calc(' + pos(n.max - n.min) + ' + 2px)"></span>' +
        '<span class="p2-limite" style="left:' + pos(lim) + '"></span>' +
        '<span class="p2-mediana" style="left:' + pos(n.mediana) + '"></span></div>' +
        '<div class="p2-eixo"><span>0</span><span>' + esc(S.fmt(Math.round(maxEscala / 2), 0)) + '</span><span>' + esc(S.t('p2.dias', { n: S.fmt(maxEscala, 0) })) + '</span></div></div>';
    }).join('') +
      '<ul class="p2-tempo-leg"><li><span class="p2-leg-ponto"></span>' + esc(S.t('p2.leg.mediana')) + '</li><li><span class="p2-leg-faixa"></span>' + esc(S.t('p2.leg.faixa')) +
      '</li><li><span class="p2-leg-limite"></span>' + esc(S.t('p2.leg.limite', { n: S.fmt(lim, 0) })) + '</li></ul>';
    $('p2Tempo').setAttribute('aria-label', S.t('p2.tempoAria', { n: lim, lista: niveis.map(function (n) {
      return S.t('nivel', { a: n.nivel, t: 2, n: n.nome }) + ': ' + n.cards + (n.cards ? ', mediana ' + n.mediana + ', máx. ' + n.max + ', ' + n.paradas + ' paradas' : '');
    }).join('; ') }));

    // Cards parados há mais tempo
    var par = d.parados || [];
    $('p2ParadosCont').textContent = S.fmt(t.paradas || 0, 0); $('p2ParadosCont').hidden = !t.paradas;
    $('p2ParadosVazio').hidden = par.length > 0;
    $('p2Parados').innerHTML = par.map(function (cd) {
      var link = '#aprovacoes?card=' + encodeURIComponent(cd.card); // decisão na fila de aprovação (T14)
      return '<li class="p2-parado"><div><p class="p2-parado-tit"><span class="num">#' + esc(cd.meta.numero) + '</span> ' + esc(cd.meta.titulo) + '</p>' +
        '<p class="p2-parado-det"><b>' + esc(cd.bu.sigla) + '</b> · ' + esc(cd.card) + ' · ' + esc(S.t('nivel', { a: S.fmt(cd.nivel.atual, 0), t: S.fmt(cd.nivel.total, 0), n: cd.nivel.nome })) + '</p></div>' +
        '<div class="p2-parado-dir"><span class="chip-parada">' + ico('i-clock') + esc(S.t(cd.diasUteis === 1 ? 'p2.dia' : 'p2.dias', { n: S.fmt(cd.diasUteis, 0) })) + '</span>' +
        '<a class="btn btn-sec" href="' + esc(link) + '" aria-label="' + esc(S.t('p2.abrir') + ': ' + cd.bu.sigla + ' #' + cd.meta.numero + ' ' + cd.meta.titulo) + '">' + esc(S.t('p2.abrir')) + ico('i-arrow') + '</a></div></li>';
    }).join('');
    p2RenderUnidade();
  }

  // Linha do tempo do ciclo: trilho proporcional às janelas, "Hoje" e um cartão de resultado por fase.
  // Os números vêm de `totais`/`niveis` do servidor (mesma lista de cards, CA-15) e seguem o filtro País › BU.
  function dataDe(isoTxt) { var p = String(isoTxt).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function diasUteisAte(isoTxt) {
    var hoje = new Date(); hoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    var fim = dataDe(isoTxt), n = 0;
    for (var x = new Date(hoje); x < fim;) { x.setDate(x.getDate() + 1); if (x.getDay() !== 0 && x.getDay() !== 6) n++; }
    return n;
  }
  // Anel de progresso (SVG próprio): valor principal em v1 e, se houver, uma segunda parte em v2.
  function anel(p1, p2) {
    var R = 52, C = 2 * Math.PI * R, a = Math.max(0, Math.min(1, p1 || 0)), b = Math.max(0, Math.min(1 - a, p2 || 0));
    var arco = function (cls, frac, desloc) {
      return frac > 0 ? '<circle class="' + cls + '" cx="60" cy="60" r="' + R + '" stroke-dasharray="' + (frac * C).toFixed(1) + ' ' + C.toFixed(1) + '" stroke-dashoffset="' + (-desloc * C).toFixed(1) + '"/>' : '';
    };
    return '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="trilho" cx="60" cy="60" r="' + R + '"/>' + arco('v1', a, 0) + arco('v2', b, a) + '</svg>';
  }
  function p2RenderLinha(d) {
    var t = d.totais || {}, niv = d.niveis || [];
    $('p2Fases').innerHTML = jornadaHtml(d.ciclo || {}, t.total || 0, { progresso: d.progresso, submetidos: t.submetidos || 0, n1: (niv[0] || {}).cards || 0, n2: (niv[1] || {}).cards || 0, aprovado: t.aprovado || 0 });
  }
  // Jornada do ciclo (anéis por etapa, linha até hoje): a mesma visão no Painel (todas as BUs) e na T03 (uma BU)
  function jornadaHtml(c, total, n) {
    var ets = c.etapas || [];
    if (!ets.length) return '';
    var atual = etIndice(c, c.etapaAtual), nEt = ets.length;
    var hoje = new Date(); hoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    var hojeIso = hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0');

    // Quantitativo de cada etapa (dos totais do servidor, CA-15); o anel mostra a fração do total do ciclo
    var fr = function (v) { return total ? v / total : 0; };
    var q = {
      desdobramento: { n: total, t: total, anel: anel(1), rot: S.t('p2.q.desdobramento') },
      proposta: { n: n.submetidos, t: total, anel: anel(fr(n.submetidos)), rot: S.t('p2.q.proposta') },
      calibracao: { n: n.n1 + n.n2, t: total, anel: anel(fr(n.n1), fr(n.n2)), rot: S.t('p2.q.calibracao') },
      oficial: { n: n.aprovado, t: total, anel: anel(fr(n.aprovado)), rot: S.t('p2.q.oficial') }
    };
    // AIP Goals (uma unidade): cada fase tem a sua regra — cascata, cadastro, aprovação no nível 1 e aprovação no último nível; sem metas a contar, mostra traço
    if (n.fases) ['desdobramento', 'proposta', 'calibracao', 'oficial'].forEach(function (id, i) {
      var f = n.fases[i];
      q[id] = f.t ? { n: f.n, t: f.t, anel: anel(f.n / f.t), rot: S.t('p2.qf.' + (i + 1)) } : { n: null, t: 0, anel: anel(0), rot: '' };
    });
    var html = ets.map(function (e, i) {
      // Atividade da janela (D-75): o servidor conta por atividade (cascata, proposta, nível N); sem atividade, só nome e prazo
      var pg = n.progresso && n.progresso[i];
      var k = pg ? (pg.n == null ? { n: null, t: 0, anel: anel(0), rot: '' } : { n: pg.n, t: pg.t, anel: anel(pg.t ? pg.n / pg.t : 0), rot: pg.atividade === 'cascata' ? S.t('p2.qf.1') : pg.atividade === 'proposta' ? S.t('p2.qf.2') : S.t('p2.qf.nivel', { a: pg.nome || pg.nivel }) })
        : q[e.id] || { n: null, t: 0, anel: anel(0), rot: '' };
      var est = i < atual ? 'is-feita' : i === atual ? 'is-atual' : 'is-futura';
      var num = k.n == null ? '—' : pct(k.t ? k.n / k.t : 0);
      // Quantitativo sob a data: "27 de 41 Goal Cards submetidos"
      var qt = k.n == null ? '' : esc(S.t('p2.qt', { n: S.fmt(k.n, 0), t: S.fmt(k.t, 0) }));
      var rotulo = etNome(e) + ': ' + num + (k.n == null ? '' : ', ' + S.t('p2.qtFull', { n: S.fmt(k.n, 0), t: S.fmt(k.t, 0), r: k.rot })) + ', ' + S.t('p2.prazo') + ' ' + dataCurta(e.fim) +
        (i === atual ? ', ' + S.t('ab.atual') : i < atual ? ', ' + S.t('p2.ph.concluida') : '');
      return '<li class="p2-et ' + est + '"' + (i === atual ? ' aria-current="step"' : '') + ' aria-label="' + esc(rotulo) + '">' +
        '<p class="p2-et-n" title="' + esc(String(i + 1).padStart(2, '0') + ' - ' + etNome(e)) + '"><b>' + String(i + 1).padStart(2, '0') + '</b> - ' + esc(etNome(e)) + '</p>' +
        '<div class="p2-anel" aria-hidden="true">' + k.anel + '<div class="p2-anel-txt"><strong>' + esc(num) + '</strong></div></div>' +
        '<p class="p2-et-data" aria-hidden="true">' + esc(dataCurta(e.fim)) + '</p>' +
        '<p class="p2-et-det" aria-hidden="true">' + qt + '</p></li>';
    }).join('');

    // Linha até hoje: etapas igualmente espaçadas; dentro da etapa atual, a posição segue a data
    var frac = 0, etAtual = ets[atual];
    if (etAtual) {
      var a0 = atual === 0 ? dataDe(ets[0].inicio || ets[0].fim) : dataDe(ets[atual - 1].fim), a1 = dataDe(etAtual.fim);
      frac = Math.max(0, Math.min(1, (hoje - a0) / Math.max(1, a1 - a0)));
    }
    var meio = 50 / nEt, passo = 100 / nEt, pos = atual <= 0 ? meio : meio + passo * (atual - 1) + passo * frac;
    html += '<span class="p2-progresso" aria-hidden="true" style="width:' + (pos - meio).toFixed(2) + '%"></span>' +
      '<span class="p2-hoje" aria-hidden="true" style="left:' + pos.toFixed(2) + '%"><span>' + esc(S.t('p2.hoje', { d: dataCurta(hojeIso) })) + '</span></span>';
    setTimeout(function () {
      // Mais de 4 etapas: anéis, títulos e números reduzem juntos; com menos de 4 nada aumenta (fator máximo 1)
      var k = Math.max(0.5, Math.min(1, 4 / nEt)).toFixed(3);
      document.querySelectorAll('.p2-jornada').forEach(function (el) {
        el.style.setProperty('--p2-n', nEt);
        var tr = el.closest('.p2-trilha'); if (tr) { tr.style.setProperty('--p2-k', k); tr.classList.toggle('is-denso', nEt > 4); }
      });
      ajustarHoje();
    }, 0);
    return html;
  }

  // Seletor País › BU do painel (mesmo componente da T01; opções = BUs do ciclo)
  function p2RenderUnidade() {
    var c = (p2.dados && p2.dados.ciclo) || {}, porPais = {};
    (c.bus || []).forEach(function (b) { (porPais[b.pais] = porPais[b.pais] || []).push(b.sigla); });
    var f = p2.filtro;
    $('p2UnitPais').textContent = f.pais ? cfEscopoNome(f.pais) : S.t('f.todos');
    $('p2UnitSep').hidden = !f.pais;
    $('p2UnitSite').textContent = f.pais ? (f.bu || S.t('f.todas')) : '';
    $('p2Paises').innerHTML = [''].concat(Object.keys(porPais)).map(function (pz) {
      return '<button type="button" data-pais="' + esc(pz) + '" aria-pressed="' + (pz === f.pais) + '">' + esc(pz ? cfEscopoNome(pz) : S.t('f.todos')) + '</button>';
    }).join('');
    $('p2Bus').innerHTML = f.pais ? [''].concat(porPais[f.pais] || []).map(function (b) {
      return '<button type="button" data-bu="' + esc(b) + '" aria-pressed="' + (b === f.bu) + '">' + esc(b || S.t('f.todas')) + '</button>';
    }).join('') : '';
  }
  function p2AbrirUnidade(sim) {
    $('p2UnitPop').hidden = !sim; $('p2UnitTrigger').setAttribute('aria-expanded', String(sim));
    if (sim) { var x = $('p2UnitPop').querySelector('[aria-pressed="true"]') || $('p2UnitPop').querySelector('button'); if (x) x.focus(); }
  }
  $('p2UnitTrigger').addEventListener('click', function () { p2AbrirUnidade($('p2UnitPop').hidden); });
  $('p2Paises').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    p2.filtro = { pais: b.getAttribute('data-pais'), bu: '' };
    p2GravarFiltro(); p2RenderUnidade(); p2Carregar(false);
    if (!p2.filtro.pais) { p2AbrirUnidade(false); $('p2UnitTrigger').focus(); } else { var x = $('p2Bus').querySelector('button'); if (x) x.focus(); }
  });
  $('p2Bus').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    p2.filtro.bu = b.getAttribute('data-bu');
    p2GravarFiltro(); p2RenderUnidade(); p2Carregar(false);
    p2AbrirUnidade(false); $('p2UnitTrigger').focus();
  });
  document.addEventListener('click', function (e) { if (e.target.isConnected && !$('p2UnitPop').hidden && !$('p2Unit').contains(e.target)) p2AbrirUnidade(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('p2UnitPop').hidden) { p2AbrirUnidade(false); $('p2UnitTrigger').focus(); } });
  $('p2Atualizar').addEventListener('click', function () { p2.cache = {}; p2Carregar(true); });
  $('p2Tentar').addEventListener('click', function () { p2Carregar(true); });

  // ══ T03 · Metas da BU ══
  // Dados: GET api/metas?bu= — recorte, soma e peso por situação calculados no servidor (AC-04/AC-05, RN-16).
  // BU no hash (#metas?bu=): o Voltar do navegador volta com a mesma BU.
  var m3 = { dados: null, cache: {}, bu: '', pais: '' };
  // A BU da URL; sem ela, a última BU navegada (guardada no navegador)
  function m3LerFiltro() { m3.bu = new URLSearchParams((location.hash.split('?')[1]) || '').get('bu') || m3Lembrada() || ''; }
  function m3Lembrada() { try { return localStorage.getItem('aip-m3-bu'); } catch (e) { return null; } }
  function m3GravarFiltro() {
    var alvo = '#metas' + (m3.bu ? '?bu=' + encodeURIComponent(m3.bu) : '');
    if (location.hash !== alvo) history.pushState(null, '', location.pathname + location.search + alvo);
  }
  function m3Estado(qual) {
    $('m3Corpo').hidden = qual !== 'ok'; $('m3Erro').hidden = qual !== 'erro'; $('m3SemAcesso').hidden = qual !== 'acesso';
    $('m3Aneis').parentNode.hidden = qual !== 'ok';
  }
  // ── Ordem das metas (D-79): o administrador arrasta (ou usa ↑ ↓ na alça) no AIP Goals e na Goals Matrix; vale para todos.
  // A meta 0 (desdobrada do nível acima) não tem alça e fica sempre no topo.
  function souAdmin() { return ((dados && dados.usuario && dados.usuario.papeis) || []).some(function (p) { return p.papel === 'admin'; }); }
  function ordAlca(numero) {
    var rot = S.t('ord.alca', { n: numero });
    return '<button type="button" class="ord-alca" draggable="true" aria-label="' + esc(rot) + '" title="' + esc(rot) + '">' + ico('i-grip') + '</button>';
  }
  function ordLista(tbody) { return Array.prototype.map.call(tbody.querySelectorAll('tr[data-ord]'), function (tr) { return Number(tr.getAttribute('data-ord')); }); }
  function ordSalvar(nivel, numeros) {
    return fetch('api/metas/ordem', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ nivel: nivel, numeros: numeros }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || S.t('ord.erro')); return j; }); })
      .then(function () { toast(S.t('ord.ok')); }, function (e) { toast((e && e.message) || S.t('ord.erro'), true); })
      .then(function () { m3.cache = {}; if (!$('vistaMetas').hidden) m3Carregar('sil'); dd.dados = null; if (!$('vistaDesdobramento').hidden) ddCarregar('sil'); });
  }
  // Liga arrastar e teclado num tbody: só as linhas com data-ord se movem, entre si; ao soltar, grava a ordem nova
  function ordLigar(tbody, nivelDe) {
    if (tbody.getAttribute('data-ord-ligado')) return;
    tbody.setAttribute('data-ord-ligado', '1');
    var arrastada = null, antes = null, timer = null;
    var gravar = function () {
      var nova = ordLista(tbody);
      if (antes && nova.join() !== antes.join()) ordSalvar(nivelDe(), nova);
      antes = null;
    };
    tbody.addEventListener('dragstart', function (e) {
      var al = e.target.closest && e.target.closest('.ord-alca'); if (!al) return;
      arrastada = al.closest('tr'); antes = ordLista(tbody);
      arrastada.classList.add('is-arrastando');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', arrastada.getAttribute('data-ord')); e.dataTransfer.setDragImage(arrastada, 24, 20); } catch (x) { /* navegador sem suporte */ }
    });
    tbody.addEventListener('dragover', function (e) {
      if (!arrastada) return;
      var alvo = e.target.closest && e.target.closest('tr[data-ord]');
      e.preventDefault(); e.dataTransfer.dropEffect = 'move';
      if (!alvo || alvo === arrastada || alvo.parentNode !== tbody) return;
      var r = alvo.getBoundingClientRect();
      tbody.insertBefore(arrastada, e.clientY > r.top + r.height / 2 ? alvo.nextSibling : alvo);
    });
    tbody.addEventListener('drop', function (e) { if (arrastada) e.preventDefault(); });
    tbody.addEventListener('dragend', function () {
      if (!arrastada) return;
      arrastada.classList.remove('is-arrastando'); var al = arrastada.querySelector('.ord-alca'); arrastada = null;
      gravar(); if (al) al.focus();
    });
    tbody.addEventListener('keydown', function (e) {
      var al = e.target.closest && e.target.closest('.ord-alca'); if (!al || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      var tr = al.closest('tr'), viz = tr;
      do { viz = e.key === 'ArrowUp' ? viz.previousElementSibling : viz.nextElementSibling; } while (viz && !viz.hasAttribute('data-ord'));
      if (!viz) return;
      if (!antes) antes = ordLista(tbody);
      tbody.insertBefore(tr, e.key === 'ArrowUp' ? viz : viz.nextSibling);
      al.focus();
      clearTimeout(timer); timer = setTimeout(gravar, 700); // várias setas seguidas = uma gravação
    });
  }

  function m3Carregar(fresco) {
    var chave = m3.bu || '*';
    if (m3.cache[chave] && fresco !== true) { m3.dados = m3.cache[chave]; m3Render(); if (fresco !== 'sil') return Promise.resolve(); }
    var q = new URLSearchParams();
    if (m3.bu) q.set('bu', m3.bu);
    if (fresco) q.set('fresco', '1');
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch('api/metas' + (q.toString() ? '?' + q.toString() : ''), { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (r.status === 401 || r.status === 403 || r.status === 404) { var e = new Error('acesso'); e.tipo = 'acesso'; throw e; }
        if (r.status === 429) { var l = new Error('limite'); l.tipo = 'limite'; throw l; }
        if (!r.ok) { var g = new Error('http ' + r.status); g.tipo = 'geral'; throw g; }
        return r.json();
      })
      .then(function (j) { if (!j.bu) { $('m3ErroTxt').textContent = S.t('m3.semBu'); return m3Estado('erro'); } m3.cache[chave] = j; m3.cache[j.bu.sigla] = j; m3.dados = j; if (fresco === true) toast(S.t('t01.atualizada')); m3Render(); })
      .catch(function (err) {
        if (fresco === 'sil' && m3.dados) return;
        if (!err.tipo && err.name !== 'AbortError' && !(err instanceof TypeError && /fetch/i.test(err.message))) console.error('[aip-goals] metas:', err);
        var tipo = err.tipo || (err.name === 'AbortError' ? 'tempo' : 'rede');
        if (tipo === 'acesso') return m3Estado('acesso');
        $('m3ErroTxt').textContent = S.t({ tempo: 'est.erroTempo', limite: 'est.erroLimite', rede: 'est.erroRede' }[tipo] || 'est.erroGeral');
        m3Estado('erro');
      })
      .then(function () { clearTimeout(timer); });
  }
  function m3Render() {
    var d = m3.dados; if (!d) return;
    m3Estado('ok');
    dlLer(d); $('vistaMetas').classList.toggle('dl', dlAtiva());
    var c = d.ciclo || {}, t = d.totais || {}, esp = t.pesoEsperado || 100;
    m3.bu = d.bu.sigla; m3.pais = d.bu.pais; try { localStorage.setItem('aip-m3-bu', m3.bu); } catch (e) { /* só nesta sessão */ }
    $('m3Ciclo').textContent = c.nome ? S.t('nav.ciclo') + ' ' + c.nome : '';
    $('m3Bu').textContent = d.bu.sigla;
    $('m3Atualizado').textContent = d.atualizadoEm ? S.t('t01.atualizado', { d: S.dataHora(new Date(d.atualizadoEm)) }) : '';
    // RN-16: soma dos pesos diferente do total do desdobramento
    $('m3AlertaPesos').hidden = !d.alertaPesos;
    $('m3AlertaTxt').textContent = S.t('m3.alerta', { n: fpts(t.pesoTotal || 0), t: fpts(esp) });

    // Jornada do ciclo na visão da BU (mesmo modelo do Painel): cards da BU por etapa
    var fr = function (v) { return esp ? v / esp : 0; }, qn = t.qtd || {};
    // Fases: 1 cascata do nível acima (meta 0 e metas desdobradas); 2 outras metas com ficha cadastrada (edição salva ou submetida); 3 outras metas aprovadas no nível 1; 4 outras metas aprovadas no último nível
    var mt = d.metas || [], casc = mt.filter(function (x) { return x.consolidado || (x.meta && x.meta.cascata); }), outras = mt.filter(function (x) { return !(x.consolidado || (x.meta && x.meta.cascata)); });
    var contar = function (fn) { return outras.filter(fn).length; };
    $('m3Aneis').innerHTML = jornadaHtml(c, t.metas || 0, { progresso: d.progresso, fases: [
      { n: casc.length, t: Math.max(casc.length, 1) },
      { n: contar(function (x) { return x.estado !== 'rascunho' || !x.semAlteracao; }), t: outras.length }, // ficha cadastrada: rascunho com edição salva ou já submetida
      { n: contar(function (x) { return x.estado === 'aprovado' || (x.estado === 'em_aprovacao' && x.nivelAprov && x.nivelAprov.no > 1); }), t: outras.length },
      { n: contar(function (x) { return x.estado === 'aprovado'; }), t: outras.length }] });

    // Tabela de metas
    // Parcelas do peso: uma coluna vertical, de cima para baixo, uma parcela por meta (altura proporcional ao peso), separadas e na cor do status
    var metas = d.metas || [];
    $('m3Cont').textContent = S.fmt(metas.length, 0); $('m3Cont').hidden = !metas.length;
    // Mesma legenda da Goals Matrix (rascunho, em aprovação, em revisão, aprovado)
    $('m3Legenda').innerHTML = dlLegenda();
    // Parcelas do peso (cada linha mostra as parcelas até ela, de cima para baixo): uma por meta, separadas, na cor do status; a da própria linha em destaque
    var parcelas = function (k) {
      var resto = 0;
      var h = metas.map(function (x, n) {
        if (n > k) { resto += x.meta.peso || 0.5; return ''; }
        return '<span class="m3-parcela p2-seg-' + esc(x.estado) + dlNvDe(x.estado, x.nivelAprov && x.nivelAprov.no) + '" style="flex-grow:' + (x.meta.peso || 0.5) + '"></span>';
      }).join('');
      return '<span class="m3-parcelas" aria-hidden="true">' + h + (resto ? '<span class="m3-parcela is-vazia" style="flex-grow:' + resto + '"></span>' : '') + '</span>';
    };
    var m3Fixa = function (x) { return x.consolidado || x.meta.numero === 0; }; // meta 0 (desdobrada) não se move
    var m3Ord = souAdmin() && metas.filter(function (x) { return !m3Fixa(x); }).length > 1;
    $('m3Linhas').innerHTML = metas.map(function (m, k) {
      var link = '#goal-card?card=' + encodeURIComponent(m.card);
      // Resultado consolidado do nível acima (CEO, COO, N5+): só o peso, sem Goal Card para escrever ou ver (D-48)
      if (m.consolidado) return '<tr class="m3-consolidado"><td class="num">' + esc(m.meta.numero) + '</td><td><span class="m3-meta-tit">' + esc(m.meta.titulo) + '</span><span class="m3-meta-tipo">' + esc(S.t('m3.consolidado')) + '</span></td>' +
        '<td class="m3-centro"><span class="m3-peso"><b>' + esc(fpts(m.meta.peso)) + '</b>' + parcelas(k) + '</span></td>' +
        // Status: Aprovado só quando todas as metas que compõem o resultado estão aprovadas; senão traço (D-50)
        '<td class="m3-centro">' + (m.estado === 'aprovado' ? '<span class="st st-aprovado">' + esc(S.t('est.aprovado')) + '</span>' : '—') + '</td><td class="m3-centro">—</td><td class="m3-centro">—</td><td class="m3-centro">—</td><td class="m3-acao m3-centro"></td></tr>';
      var ordM = m3Ord && !m3Fixa(m);
      return '<tr' + (ordM ? ' data-ord="' + esc(m.meta.numero) + '"' : '') + '>' +
        '<td class="num">' + (ordM ? ordAlca(m.meta.numero) : '') + esc(m.meta.numero) + '</td>' +
        '<td><a class="m3-meta-link" data-card="' + esc(m.card) + '" href="' + esc(link) + '"><span class="m3-meta-tit">' + esc(m.meta.titulo) + '</span><span class="m3-meta-tipo">' + esc(S.t('m3.tipo.' + m.meta.tipo)) + ' · ' + esc(m.card) + '</span></a></td>' +
        '<td class="m3-centro"><span class="m3-peso"><b>' + esc(fpts(m.meta.peso)) + '</b>' + parcelas(k) + '</span></td>' +
        '<td class="m3-centro">' + (m.semAlteracao ? '—' : '<span class="st st-' + esc(m.estado) + dlNvDe(m.estado, m.nivelAprov && m.nivelAprov.no) + '"' + (m.nivelAprov ? ' title="' + esc(m.nivelAprov.nome) + '"' : '') + '>' + esc(S.t('est.' + m.estado) + (m.nivelAprov && m.estado === 'em_aprovacao' ? ' · ' + m.nivelAprov.nome : '')) + '</span>') + '</td>' +
        '<td class="m3-centro">' + esc(m.contribuidor || '—') + '</td>' +
        '<td class="m3-centro">' + (m.versao ? esc(S.t('versao', { n: S.fmt(m.versao, 0) })) : '—') + '</td>' +
        '<td class="m3-centro">' + esc(dataCurta(m.desde)) + '</td>' +
        '<td class="m3-acao m3-centro"><a class="dash-acao" data-card="' + esc(m.card) + '" href="' + esc(link) + '" aria-label="' + esc(S.t('m3.abrir') + ': #' + m.meta.numero + ' ' + m.meta.titulo) + '" title="' + esc(S.t('m3.abrir')) + '">' + ico('i-eye') + '</a></td></tr>';
    }).join('');
    $('m3Rodape').innerHTML = '<tr><td></td><td>' + esc(S.t('m3.total')) + '</td><td class="m3-centro"><span class="m3-peso"><b' + (d.alertaPesos ? ' class="m3-alerta"' : '') + '>' +
      esc(fpts(t.pesoTotal || 0)) + '</b><span>/ ' + esc(fpts(esp)) + '</span></span></td><td colspan="5"></td></tr>';
    if (m3Ord) ordLigar($('m3Linhas'), function () { var x = ((m3.dados || {}).metas || []).filter(function (y) { return !y.consolidado && y.meta.numero !== 0; })[0]; return (x && x.meta.nivel) || 'BU'; });
    m3RenderUnidade();
  }
  // Seletor País › BU com as BUs do recorte do usuário (sempre uma BU escolhida)
  function m3RenderUnidade() {
    var bus = (m3.dados && m3.dados.bus) || [], porPais = {};
    bus.forEach(function (b) { (porPais[b.pais] = porPais[b.pais] || []).push(b.sigla); });
    $('m3UnitPais').textContent = cfEscopoNome(m3.pais); $('m3UnitSite').textContent = m3.bu;
    $('m3Paises').innerHTML = Object.keys(porPais).map(function (pz) { return '<button type="button" data-pais="' + esc(pz) + '" aria-pressed="' + (pz === m3.pais) + '">' + esc(cfEscopoNome(pz)) + '</button>'; }).join('');
    $('m3Bus').innerHTML = (porPais[m3.pais] || []).map(function (b) { return '<button type="button" data-bu="' + esc(b) + '" aria-pressed="' + (b === m3.bu) + '">' + esc(b) + '</button>'; }).join('');
  }
  function m3AbrirUnidade(sim) {
    $('m3UnitPop').hidden = !sim; $('m3UnitTrigger').setAttribute('aria-expanded', String(sim));
    if (sim) { var x = $('m3UnitPop').querySelector('[aria-pressed="true"]') || $('m3UnitPop').querySelector('button'); if (x) x.focus(); }
  }
  $('m3UnitTrigger').addEventListener('click', function () { m3AbrirUnidade($('m3UnitPop').hidden); });
  $('m3Paises').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    m3.pais = b.getAttribute('data-pais'); m3RenderUnidade();
    var x = $('m3Bus').querySelector('button'); if (x) x.focus();
  });
  $('m3Bus').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    m3.bu = b.getAttribute('data-bu'); m3GravarFiltro(); m3Carregar(false);
    m3AbrirUnidade(false); $('m3UnitTrigger').focus();
  });
  document.addEventListener('click', function (e) { if (e.target.isConnected && !$('m3UnitPop').hidden && !$('m3Unit').contains(e.target)) m3AbrirUnidade(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('m3UnitPop').hidden) { m3AbrirUnidade(false); $('m3UnitTrigger').focus(); } });
  $('m3Atualizar').addEventListener('click', function () { m3.cache = {}; m3Carregar(true); });

  // ══ Export PDF (AIP Goals) ══
  // Livro 16:9 (capa, resumo da BU, uma página por Goal Card). Só leitura: usa api/metas e api/goal-card, que já respeitam as
  // permissões de quem está logado, e monta o documento no navegador (assets/livro-pdf.js); a impressão sai por "Salvar como PDF".
  var lv = { ocupado: false };
  function lvGet(url, tentativa) {
    return fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin' }).then(function (r) {
      if (r.status === 429 && (tentativa || 0) < 3) return new Promise(function (ok) { setTimeout(ok, 2500); }).then(function () { return lvGet(url, (tentativa || 0) + 1); });
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    });
  }
  function lvAbrir() {
    if (!m3.dados) return;
    $('lvAtual').textContent = S.t('lv.atualBu', { b: m3.bu });
    $('lvTodasTxt').textContent = S.t('lv.todasTxt', { n: S.fmt(((m3.dados.bus || []).length), 0) });
    $('lvProg').hidden = true; $('lvGerar').disabled = false;
    $('lvDlg').querySelector('input[value="atual"]').checked = true;
    lvSugerir();
    $('lvDlg').showModal();
  }
  // Nome sugerido: AIP-<ano>-<BU>-Goal-book (ou All-BUs); o usuário pode editar antes de gerar
  function lvSlug(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function lvSugerir() {
    var todas = $('lvDlg').querySelector('input[name="lvEsc"]:checked').value === 'todas';
    var ano = (m3.dados && m3.dados.ciclo && m3.dados.ciclo.ano) || '';
    $('lvNome').value = ['AIP', ano, todas ? 'All-BUs' : lvSlug(m3.bu), 'Goal-book'].filter(Boolean).join('-');
  }
  function lvNomeArquivo() {
    var n = lvSlug($('lvNome').value.replace(/\.pdf$/i, '')) || 'AIP-Goal-book';
    return n + '.pdf';
  }
  function lvLogo() {
    var s = document.querySelector('#topnav svg'); if (!s) return '';
    return s.outerHTML.replace(/ width="71" height="28"/, ' class="logo"').replace(/fill="white"/g, 'fill="currentColor"');
  }
  function lvGerar() {
    if (lv.ocupado) return;
    var todas = $('lvDlg').querySelector('input[name="lvEsc"]:checked').value === 'todas';
    var siglas = todas ? ((m3.dados && m3.dados.bus) || []).map(function (b) { return b.sigla; }) : [m3.bu];
    if (!siglas.length) return;
    lv.ocupado = true; $('lvGerar').disabled = true;
    var prog = $('lvProg'), feitos = 0, total = 0;
    var texto = function (k, p) { prog.hidden = false; prog.textContent = S.t(k, p); };
    texto('lv.lendo', { i: 0, n: '…' });
    var ciclo = null, niveis = null, blocos = [];
    // BU a BU (na ordem do seletor); dentro de cada uma, 4 Goal Cards por vez
    siglas.reduce(function (cadeia, sigla) {
      return cadeia.then(function () { return lvGet('api/metas?bu=' + encodeURIComponent(sigla)); }).then(function (m) {
        ciclo = ciclo || m.ciclo; niveis = niveis || m.niveis;
        var lista = (m.metas || []).filter(function (x) { return !x.consolidado && x.meta.numero !== 0; }), cards = {}, prox = 0;
        total += lista.length;
        var trabalho = function () {
          if (prox >= lista.length) return Promise.resolve();
          var x = lista[prox++];
          return lvGet('api/goal-card?card=' + encodeURIComponent(x.card)).then(function (d) { cards[x.card] = d; feitos++; texto('lv.lendo', { i: S.fmt(feitos, 0), n: S.fmt(total, 0) }); return trabalho(); });
        };
        return Promise.all([trabalho(), trabalho(), trabalho(), trabalho()]).then(function () { blocos.push({ bu: m.bu, metas: m.metas || [], cards: cards }); });
      });
    }, Promise.resolve()).then(function () {
      var nome = lvNomeArquivo();
      texto('lv.montando', { i: 0, n: '…' });
      var doc = AipLivro.html({ ciclo: ciclo, niveis: niveis || [], bus: blocos, logo: lvLogo(), base: document.baseURI });
      return AipLivro.gerarPdf(doc, nome.replace(/\.pdf$/, '').replace(/-/g, ' '), function (i, n) { texto('lv.montando', { i: S.fmt(i, 0), n: S.fmt(n, 0) }); })
        .then(function (blob) { AipLivro.baixar(blob, nome); });
    }).then(function () {
      $('lvDlg').close(); toast(S.t('lv.pronto'));
    }, function (err) {
      console.error('[aip-goals] export pdf:', err);
      texto('lv.erro'); toast(S.t('lv.erro'), true);
    }).then(function () { lv.ocupado = false; $('lvGerar').disabled = false; });
  }
  $('m3Pdf').addEventListener('click', lvAbrir);
  $('lvGerar').addEventListener('click', lvGerar);
  $('lvDlg').querySelectorAll('input[name="lvEsc"]').forEach(function (r) { r.addEventListener('change', lvSugerir); });
  $('lvCancelar').addEventListener('click', function () { if (!lv.ocupado) $('lvDlg').close(); });
  $('lvFechar').addEventListener('click', function () { if (!lv.ocupado) $('lvDlg').close(); });
  $('lvDlg').addEventListener('cancel', function (e) { if (lv.ocupado) e.preventDefault(); });
  // Abrir: o Goal Card abre num popup grande, já pronto para editar (a vista T04 é movida para dentro dele)
  var m3Vaga = document.createComment('vista T04');
  // origem 'dd' (Desdobramento): o popup mostra só a meta clicada, sem trocar de meta; edição só para quem pode editar (servidor)
  var m3Origem = '';
  function m3AbrirCard(card, origem) {
    m3Origem = origem || 'metas';
    $('m3Dlg').classList.toggle('is-fixo', m3Origem === 'dd');
    var v = $('vistaGoalCard');
    if (!m3Vaga.parentNode) v.parentNode.insertBefore(m3Vaga, v);
    $('m3DlgCorpo').appendChild(v); v.hidden = false;
    gc.card = card; gc.secao = ''; gcCarregar();
    $('m3Dlg').showModal(); $('m3Dlg').scrollTop = 0;
  }
  $('m3Linhas').addEventListener('click', function (e) {
    var a = e.target.closest('a[data-card]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || !$('m3Dlg').showModal) return; // Ctrl+clique: abre a tela inteira
    e.preventDefault(); m3AbrirCard(a.getAttribute('data-card'));
  });
  // Dentro do popup, Versões (T06) e Histórico (T07, filtrado pelo card) trocam o conteúdo do mesmo popup;
  // o botão Voltar retorna ao Goal Card. As vistas voltam ao lugar quando o popup fecha.
  var dlgVagas = {};
  function dlgMover(id) {
    var v = $(id);
    if (!dlgVagas[id]) { dlgVagas[id] = document.createComment(id); v.parentNode.insertBefore(dlgVagas[id], v); }
    if (v.parentNode !== $('m3DlgCorpo')) $('m3DlgCorpo').appendChild(v);
  }
  var DLG_ZOOM_MIN = 0.85;
  // Abre Versões ou Histórico em um popup próprio, sobre o popup do Goal Card
  function dlgAberto() { return $('m3Dlg').open || $('m3Sub').open; }
  function dlgVer(qual) {
    var sub = $('m3Sub'), corpo = $('m3SubCorpo');
    if (qual === 'card') { sub.close(); return; }
    ['vistaVersoes', 'vistaLog'].forEach(function (id) { if ($(id).parentNode === corpo) $(id).hidden = true; });
    var id = qual === 'versoes' ? 'vistaVersoes' : 'vistaLog';
    if (!dlgVagas[id]) { dlgVagas[id] = document.createComment(id); $(id).parentNode.insertBefore(dlgVagas[id], $(id)); }
    corpo.appendChild($(id)); $(id).hidden = false; $(id).style.zoom = '';
    if (qual === 'versoes') { vs.card = gc.card; vs.a = null; vs.b = null; vs.so = true; vsCarregar(false); }
    else { lg.f = { periodo: 'ciclo', bu: '', meta: '', secao: '', tipo: '', card: gc.card }; lgCarregar(false); }
    if (!sub.open) sub.showModal();
    sub.scrollTop = 0; dlgAjustar();
  }
  // Ajusta o conteúdo do popup à altura disponível: mede sem escala e aplica zoom, com mínimo de 85% (DLG_ZOOM_MIN).
  // O Histórico (lista longa, paginada) não é escalado: rola normalmente.
  function dlgFit(dlg, corpo, ids) {
    if (!dlg.open) return;
    ids.forEach(function (id) { if ($(id).parentNode === corpo) $(id).style.zoom = ''; });
    var v = ids.map($).filter(function (x) { return x.parentNode === corpo && !x.hidden; })[0];
    if (!v) return;
    var topo = v.getBoundingClientRect().top - dlg.getBoundingClientRect().top + dlg.scrollTop;
    var livre = dlg.clientHeight - topo - 16, alto = v.scrollHeight;
    var z = alto > livre ? Math.max(DLG_ZOOM_MIN, livre / alto) : 1;
    for (var i = 0; i < 4 && z > DLG_ZOOM_MIN; i++) {
      v.style.zoom = String(Math.floor(z * 1000) / 1000);
      var sobra = dlg.scrollHeight - dlg.clientHeight;
      if (sobra <= 1) break;
      z = Math.max(DLG_ZOOM_MIN, z * (dlg.clientHeight - topo * z - 16) / (dlg.scrollHeight - topo * z - 16));
    }
    v.style.zoom = z < 1 ? String(Math.floor(z * 1000) / 1000) : '';
  }
  function dlgAjustar() { dlgFit($('m3Dlg'), $('m3DlgCorpo'), ['vistaGoalCard']); dlgFit($('m3Sub'), $('m3SubCorpo'), ['vistaVersoes']); }
  var dlgTimer = null;
  window.addEventListener('resize', function () { clearTimeout(dlgTimer); dlgTimer = setTimeout(dlgAjustar, 120); });
  $('m3SubFechar').addEventListener('click', function () { $('m3Sub').close(); });
  $('m3Sub').addEventListener('click', function (e) { if (e.target === this) this.close(); });
  $('m3Sub').addEventListener('close', function () {
    Object.keys(dlgVagas).forEach(function (id) { var x = $(id); x.hidden = true; x.style.zoom = ''; dlgVagas[id].parentNode.insertBefore(x, dlgVagas[id]); });
  });
  $('gcVersoes').addEventListener('click', function (e) { if ($('m3Dlg').open) { e.preventDefault(); dlgVer('versoes'); } });
  $('gcHistorico').addEventListener('click', function (e) { if ($('m3Dlg').open) { e.preventDefault(); dlgVer('log'); } });
  $('vsLog').addEventListener('click', function (e) { if (dlgAberto()) { e.preventDefault(); dlgVer('log'); } });
  $('lgLista').addEventListener('click', function (e) {
    var a = e.target.closest('a.lg-link'); if (!a || !dlgAberto()) return;
    e.preventDefault(); dlgVer(a.getAttribute('href').indexOf('#versoes') === 0 ? 'versoes' : 'card');
  });
  $('m3DlgFechar').addEventListener('click', function () { $('m3Dlg').close(); });
  $('m3Dlg').addEventListener('click', function (e) { if (e.target === this) this.close(); }); // clique fora do popup
  $('m3Dlg').addEventListener('close', function () {
    var v = $('vistaGoalCard'); v.hidden = true;
    if (m3Vaga.parentNode) m3Vaga.parentNode.insertBefore(v, m3Vaga);
    if ($('m3Sub').open) $('m3Sub').close();
    if (m3Origem === 'metas') m3Carregar(true); // a lista volta atualizada
    $('m3Dlg').classList.remove('is-fixo'); m3Origem = '';
  });
  // Desdobramento: o clique na célula meta × BU abre o Goal Card daquela BU no popup (Ctrl+clique abre a tela inteira)
  $('ddCorpo').addEventListener('click', function (e) {
    var a = e.target.closest('a[data-card]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || !$('m3Dlg').showModal) return;
    e.preventDefault(); m3AbrirCard(a.getAttribute('data-card'), 'dd');
  });
  $('m3Tentar').addEventListener('click', function () { m3Carregar(true); });

  // ═══ T13 · Desdobramento (CEO → COO → BUs) ═══
  // Dados: GET api/desdobramento. Nível 1 no topo (scorecard do COO, com fios até cada meta);
  // nível 2 na matriz (peso por BU; a cor da bolha é a situação do Goal Card daquela meta na BU).
  var dd = { dados: null, sel: '' };
  function ddEstado(qual) {
    $('ddCorpo').hidden = qual !== 'ok'; $('ddErro').hidden = qual !== 'erro'; $('ddSemAcesso').hidden = qual !== 'acesso';
    $('ddCoo').parentNode.hidden = qual !== 'ok';
  }
  function ddCarregar(fresco) {
    if (dd.dados && fresco !== true) { ddRender(); if (fresco !== 'sil') return Promise.resolve(); }
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch('api/desdobramento' + (fresco ? '?fresco=1' : ''), { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (r.status === 401 || r.status === 403 || r.status === 404) { var e = new Error('acesso'); e.tipo = 'acesso'; throw e; }
        if (r.status === 429) { var l = new Error('limite'); l.tipo = 'limite'; throw l; }
        if (!r.ok) { var g = new Error('http ' + r.status); g.tipo = 'geral'; throw g; }
        return r.json();
      })
      .then(function (j) { dd.dados = j; if (fresco === true) toast(S.t('t01.atualizada')); ddRender(); })
      .catch(function (err) {
        if (fresco === 'sil' && dd.dados) return;
        if (!err.tipo && err.name !== 'AbortError' && !(err instanceof TypeError && /fetch/i.test(err.message))) console.error('[aip-goals] desdobramento:', err);
        var tipo = err.tipo || (err.name === 'AbortError' ? 'tempo' : 'rede');
        if (tipo === 'acesso') return ddEstado('acesso');
        $('ddErroTxt').textContent = S.t({ tempo: 'est.erroTempo', limite: 'est.erroLimite', rede: 'est.erroRede' }[tipo] || 'est.erroGeral');
        ddEstado('erro');
      })
      .then(function () { clearTimeout(timer); });
  }
  function ddPct(v) { return S.fmt(v, v % 1 ? 1 : 0) + '%'; }
  function ddLista(nums) { return nums.length < 2 ? String(nums[0]) : nums.slice(0, -1).join(', ') + ' ' + (S.idioma === 'en' ? 'and' : 'e') + ' ' + nums[nums.length - 1]; }
  function ddRender() {
    var d = dd.dados; if (!d) return;
    ddEstado('ok');
    var c = d.ciclo || {}, par = d.parametros || {}, sc = d.scorecardCoo || [], bus = d.bus || [], linhas = d.linhas || [], tot = d.totais || [];
    dlLer(d); $('vistaDesdobramento').classList.toggle('dl', dlAtiva());
    $('ddCiclo').textContent = c.nome ? S.t('nav.ciclo') + ' ' + c.nome : '';
    $('ddAno').textContent = c.ano || '';
    $('ddAtualizado').textContent = d.atualizadoEm ? S.t('t01.atualizado', { d: S.dataHora(new Date(d.atualizadoEm)) }) : '';

    // Cards das metas do COO: a barra dos 100% com a fatia da meta em ênfase e a evolução dos Goal Cards que ela gerou nas BUs
    var resId = (sc.filter(function (m) { return m.resultado; })[0] || {}).id;
    $('ddCoo').style.setProperty('--dd-n', Math.max(1, sc.length));
    $('ddCoo').innerHTML = sc.map(function (m) {
      var alvo = m.resultado ? linhas.filter(function (l) { return l.resultado; }) : linhas.filter(function (l) { return (m.metasBu || []).indexOf(l.numero) >= 0; });
      var cels = [];
      alvo.forEach(function (l) { bus.forEach(function (b) { var x = l.celulas[b.sigla]; if (x) cels.push({ bu: b.sigla, n: l.numero, x: x }); }); });
      var aprov = cels.filter(function (c) { return c.x.estado === 'aprovado'; }).length;
      var emAprov = cels.filter(function (c) { return c.x.estado === 'em_aprovacao'; }).length;
      var nBus = cels.map(function (c) { return c.bu; }).filter(function (v, k, a) { return a.indexOf(v) === k; }).length;
      var badge = m.resultado ? S.t('dd.badgeTodas', { p: fpts(par.pesoResultadoCoo || 0) })
        : S.t((m.metasBu || []).length > 1 ? 'dd.paraBus' : 'dd.paraBu', { n: ddLista((m.metasBu || []).map(String)) });
      var sub = m.resultado ? S.t('dd.resultadoCeo') : S.t('dd.compartilhada', { l: (m.compartilhada || []).join(' · ') });
      var f = m.faixas || {};
      var faixas = m.resultado ? ''
        : '<span class="dd-card-faixas"><span>' + esc(S.t('dd.min')) + ' <b>' + esc(f.min || '—') + '</b></span><span>' + esc(S.t('dd.alvo')) + ' <b>' + esc(f.alvo || '—') + '</b></span><span>' + esc(S.t('dd.exc')) + ' <b>' + esc(f.excepcional || '—') + '</b></span></span>';
      // Barra do card = situação dos Goal Cards que a meta gerou nas BUs: um trecho por card, na cor do status
      // (ordem: aprovado, em aprovação, em revisão, rascunho, sem card), no lugar das bolinhas
      var ORD = ['aprovado', 'em_aprovacao', 'em_revisao', 'rascunho', ''];
      var GRUPOS = []; ORD.forEach(function (est) { if (est === 'em_aprovacao' && dlAtiva()) dl.niveis.forEach(function (n) { GRUPOS.push({ est: est, nivel: n.no }); }); else GRUPOS.push({ est: est }); });
      // Um trecho por situação, com a largura igual à parte dos 100% do peso da meta nas BUs (soma dos pts dos cards naquela situação ÷ soma total)
      var totPeso = cels.reduce(function (t, c) { return t + (Number(c.x.peso) || 0); }, 0);
      var stSegs = GRUPOS.map(function (g) {
        var est = g.est, grupo = cels.filter(function (c) { return (c.x.estado || '') === est && (g.nivel == null || c.x.nivel === g.nivel); }), pts = grupo.reduce(function (t, c) { return t + (Number(c.x.peso) || 0); }, 0);
        if (!grupo.length || !totPeso) return '';
        var nome = est ? S.t('est.' + est) : S.t(grupo[0].x.card ? 'dd.naoIniciado' : 'dd.semCard'), pc = Math.round(pts / totPeso * 1000) / 10;
        return '<span class="dd-st' + (est ? ' p2-seg-' + est + dlNvDe(est, g.nivel) : '') + '" style="flex-grow:' + pts + '" title="' + esc(nome + ': ' + S.fmt(pc, 1) + '% · ' + S.t('p2.qt', { n: S.fmt(grupo.length, 0), t: S.fmt(cels.length, 0) })) + '"></span>';
      }).join('') || '<span class="dd-st"></span>';
      var rod = S.t('dd.aprovados', { a: S.fmt(aprov, 0), t: S.fmt(cels.length, 0) }), rod2 = emAprov ? S.t('dd.emAprov', { n: S.fmt(emAprov, 0) }) : '';
      // Borda do card = situação da meta na legenda de validações (mesmas cores das bolinhas da matriz): aprovado quando todos os cards aprovaram;
      // senão a etapa mais adiantada em andamento (em aprovação, em revisão ou rascunho); sem nenhuma ficha cadastrada, borda neutra
      var comEst = cels.filter(function (c) { return c.x.estado; }), agg = '';
      if (comEst.length) agg = comEst.length === cels.length && comEst.every(function (c) { return c.x.estado === 'aprovado'; }) ? 'aprovado'
        : comEst.some(function (c) { return c.x.estado === 'em_aprovacao'; }) ? 'em_aprovacao' : comEst.some(function (c) { return c.x.estado === 'em_revisao'; }) ? 'em_revisao' : 'rascunho';
      var aggNv = agg === 'em_aprovacao' ? dlNvDe(agg, Math.max.apply(null, comEst.filter(function (c) { return c.x.estado === 'em_aprovacao' && c.x.nivel != null; }).map(function (c) { return c.x.nivel; }).concat([-1])) || null) : '';
      return '<li class="dd-meta"><button type="button" class="dd-card' + (m.resultado ? ' is-resultado' : '') + (agg ? ' dd-card-st-' + agg + aggNv : '') + '" data-id="' + esc(m.id) + '" aria-pressed="' + (dd.sel === m.id) + '"' +
        ' aria-label="' + esc(m.id + ' ' + m.titulo + ', ' + ddPct(m.peso) + '. ' + rod + (rod2 ? ', ' + rod2 : '') + '. ' + S.t('dd.filtrar', { m: m.id })) + '">' +
        '<span class="dd-card-tit">' + esc(m.titulo) + '</span>' +
        '<span class="dd-card-num"><b>' + esc(ddPct(m.peso)) + '</b><span>' + esc(S.t(m.resultado ? 'dd.doScorecardCeo' : 'dd.doScorecard')) + '</span></span>' +
        '<span class="dd-card-barra dd-card-status" aria-hidden="true">' + stSegs + '</span>' +
        (faixas ? '<span class="dd-card-rod">' + faixas + '</span>' : '') +
        '</button></li>';
    }).join('');

    // Nível 2 — matriz meta × BU, agrupada por país
    var paises = [];
    bus.forEach(function (b) { var u = paises[paises.length - 1]; if (u && u.pais === b.pais) u.n++; else paises.push({ pais: b.pais, n: 1 }); });
    $('ddCab').innerHTML = '<tr class="dd-cab-pais"><th scope="col" rowspan="2">' + esc(S.t('dd.meta')) + '</th>' +
      paises.map(function (p) { return '<th scope="colgroup" colspan="' + p.n + '">' + esc(cfEscopoNome(p.pais)) + '</th>'; }).join('') + '</tr>' +
      '<tr>' + bus.map(function (b) {
        return '<th scope="col" class="dd-col-bu"><a href="#metas?bu=' + encodeURIComponent(b.sigla) + '" title="' + esc(S.t('dd.irBu', { b: b.sigla })) + '">' + esc(b.sigla) + '</a></th>';
      }).join('') + '</tr>';
    var maxPeso = Math.max.apply(null, linhas.reduce(function (a, l) { return a.concat(bus.map(function (b) { return l.celulas[b.sigla] ? l.celulas[b.sigla].peso : 0; })); }, [1]));
    var nCols = bus.length + 1;
    var linhaHtml = function (l) {
      var tags = ''; // sem selos "Nova" nem código COO ao lado do título da meta
      var apagada = dd.sel && !(l.origem === dd.sel || (l.resultado && dd.sel === resId));
      var ord = ddOrd && !l.resultado;
      return '<tr class="dd-linha' + (apagada ? ' is-apagada' : '') + (dd.sel && !apagada ? ' is-acesa' : '') + '"' + (ord ? ' data-ord="' + esc(l.numero) + '"' : '') + '>' +
        '<th scope="row" class="dd-meta-cel"><span class="dd-meta-in">' + (ord ? ordAlca(l.numero) : '') + '<span class="dd-n">' + (l.resultado ? '—' : esc(l.numero)) + '</span><span class="dd-meta-nome">' + esc(l.titulo) + '</span>' + tags + '</span></th>' +
        bus.map(function (b) {
          var x = l.celulas[b.sigla];
          if (!x) return '<td class="dd-cel"><span class="dd-vazio" aria-hidden="true">–</span></td>';
          var est = x.estado ? S.t('est.' + x.estado) : S.t(x.card ? 'dd.naoIniciado' : 'dd.semCard');
          var k = Math.max(0, Math.min(1, (x.peso - 5) / Math.max(1, maxPeso - 5)));
          var rot = S.t('dd.celula', { b: b.sigla, m: l.titulo, p: fpts(x.peso), e: est }) + (x.card ? ' · ' + x.card : '');
          var conteudo = '<span class="dd-bolha' + (x.estado ? ' dd-st-' + esc(x.estado) + dlNvDe(x.estado, x.nivel) : '') + '" style="--k:' + k.toFixed(3) + '">' + esc(fpts(x.peso)) + '</span>';
          return '<td class="dd-cel">' + (x.card ? '<a href="#goal-card?card=' + encodeURIComponent(x.card) + '" data-card="' + esc(x.card) + '" title="' + esc(rot) + '" aria-label="' + esc(rot) + '">' + conteudo + '</a>' : '<span title="' + esc(rot) + '">' + conteudo + '</span>') + '</td>';
        }).join('') + '</tr>';
    };
    var res = linhas.filter(function (l) { return l.resultado; }), esp = linhas.filter(function (l) { return !l.resultado; });
    var ddOrd = souAdmin() && esp.length > 1;
    var somaEsp = function (sig) { return esp.reduce(function (t, l) { return t + (l.celulas[sig] ? l.celulas[sig].peso : 0); }, 0); };
    var grupo = function (rot, valores) { return '<tr class="p2-pais dd-grupo"><td>' + esc(rot) + '</td>' + valores.map(function (v) { return '<td class="dd-cel">' + esc(v) + '</td>'; }).join('') + '</tr>'; };
    $('ddLinhas').innerHTML =
      grupo(S.t('dd.grupoResultado'), bus.map(function (b) { return fpts(par.pesoResultadoCoo || 0) + '%'; })) + res.map(linhaHtml).join('') +
      grupo(S.t('dd.grupoEspecificas'), bus.map(function (b) { return fpts(somaEsp(b.sigla)) + '%'; })) + esp.map(linhaHtml).join('');
    if (ddOrd) ordLigar($('ddLinhas'), function () { return 'BU'; });
    var pt = par.pesoTotal || 100;
    $('ddRodape').innerHTML = '<tr><th scope="row">' + esc(S.t('dd.total')) + '</th>' + tot.map(function (t) {
      return '<td class="dd-cel"><span class="dd-total' + (t.alerta ? ' is-alerta' : '') + '">' + ico(t.alerta ? 'i-alert' : 'i-st-aprovado') + esc(S.fmt(t.total, 0)) + '</span></td>';
    }).join('') + '</tr>' +
      '<tr class="dd-aprov"><th scope="row">' + esc(S.t('dd.aprovado')) + '</th>' + tot.map(function (t) {
        return '<td class="dd-cel"><span class="dd-aprov-barra" aria-hidden="true"><span style="width:' + (t.aprovado / pt * 100).toFixed(1) + '%"></span></span><span class="dd-aprov-n">' + esc(S.t('dd.ptsDe', { n: S.fmt(t.aprovado, 0), t: S.fmt(pt, 0) })) + '</span></td>';
      }).join('') + '</tr>';
    $('ddLinhas').parentNode.style.setProperty('--dd-cols', nCols);

    $('ddLegenda').innerHTML = dlLegenda();
    var alertas = tot.filter(function (t) { return t.alerta; }).map(function (t) { return t.bu; });
    $('ddAlerta').hidden = !alertas.length;
    $('ddAlertaTxt').textContent = alertas.length ? S.t('dd.alerta', { t: S.fmt(pt, 0), l: alertas.join(', ') }) : '';
  }
  function ddSelecionar(id) { dd.sel = dd.sel === id ? '' : id; ddRender(); }
  $('ddCoo').addEventListener('click', function (e) { var b = e.target.closest('.dd-card'); if (b) ddSelecionar(b.getAttribute('data-id')); });
  $('ddLinhas').addEventListener('click', function (e) { var b = e.target.closest('.dd-tag-origem'); if (b) ddSelecionar(b.getAttribute('data-id')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dd.sel && !$('vistaDesdobramento').hidden) ddSelecionar(dd.sel); });
  $('ddAtualizar').addEventListener('click', function () { ddCarregar(true); });
  $('ddTentar').addEventListener('click', function () { ddCarregar(true); });

  // ═══ T04 · Goal Card ═══
  // Dados: GET api/goal-card?card=. O servidor decide o modo pelo grupo do usuário e pela situação do card:
  // edicao (pontos focais da BU ou administrador) ou leitura (todos os demais). A decisão fica na fila de aprovação (T14).
  // A pré-checagem roda aqui e no servidor; as escritas são validadas e gravadas no servidor.
  var GC_SECOES = ['objective', 'formula', 'unit', 'ruler', 'area', 'evidence', 'exceptions'];
  // Títulos dos campos do Goal Card, no idioma da tela (D-51)
  var GC_NOMES = {};
  ['objective', 'formula', 'unit', 'ruler', 'area', 'evidence', 'exceptions'].forEach(function (k) { Object.defineProperty(GC_NOMES, k, { enumerable: true, get: function () { return S.t('gc.nome.' + k); } }); });
  var GC_UNIDADES = ['US$', 'US$ M', 'US$ B', '%', 'Milestones', 'Points', 'Meses', 'Data', 't', 'Kt', 'Mt', 'Mtpa'];
  // Valores antigos gravados nos cards passam para a unidade equivalente da lista (dias saiu da lista)
  function gcUnidNorm(e) { if (e && e.unit === 'nº de marcos') e.unit = 'Milestones'; return e; }
  var gc = { dados: null, card: '', secao: '', edit: null, revisao: {}, abertos: {}, confirma: '', erros: [], salvo: null, timer: null, enviando: false };
  function gcLerParams() {
    var q = new URLSearchParams((location.hash.split('?')[1]) || '');
    gc.card = q.get('card') || ''; gc.secao = q.get('secao') || '';
  }
  function gcEstado(qual) {
    $('gcCorpo').hidden = qual !== 'ok'; $('gcErro').hidden = qual !== 'erro'; $('gcSemAcesso').hidden = qual !== 'acesso';
    $('gcLinha').parentNode.hidden = qual !== 'ok';
  }
  // Falha de acesso ao Goal Card: 401/403 = sem acesso; 400/404 = card não encontrado. Mostra o código HTTP para facilitar o suporte.
  function gcAcesso(http) {
    var nf = http === 400 || http === 404;
    $('gcAcTit').textContent = S.t(nf ? 'gc.naoEncontradoTit' : 't12.tit');
    $('gcAcTxt').textContent = S.t(nf ? 'gc.naoEncontradoTxt' : 't12.txt');
    $('gcAcCod').hidden = !http; $('gcAcCod').textContent = http ? 'HTTP ' + http + (gc.card ? ' · ' + gc.card : '') : '';
    gcEstado('acesso');
  }
  function gcCarregar() {
    if (!gc.card) return gcAcesso(0);
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch('api/goal-card?card=' + encodeURIComponent(gc.card), { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (r.status === 400 || r.status === 401 || r.status === 403 || r.status === 404) { var e = new Error('acesso'); e.tipo = 'acesso'; e.http = r.status; throw e; }
        if (r.status === 429) { var l = new Error('limite'); l.tipo = 'limite'; throw l; }
        if (!r.ok) { var g = new Error('http ' + r.status); g.tipo = 'geral'; throw g; }
        return r.json();
      })
      .then(function (j) {
        gc.dados = j; gc.revisao = {}; gc.confirma = ''; gc.erros = [];
        gc.edit = gcUnidNorm(JSON.parse(JSON.stringify(j.secoes)));
        if (j.modo === 'edicao') { try { var r = sessionStorage.getItem('aip-gc-' + j.card); if (r) { gc.edit = gcUnidNorm(JSON.parse(r)); gc.salvo = 'local'; } } catch (e) {} }
        gcRender();
      })
      .catch(function (err) {
        if (!err.tipo && err.name !== 'AbortError' && !(err instanceof TypeError && /fetch/i.test(err.message))) console.error('[aip-goals] goal-card:', err);
        var tipo = err.tipo || (err.name === 'AbortError' ? 'tempo' : 'rede');
        if (tipo === 'acesso') return gcAcesso(err.http || 0);
        $('gcErroTxt').textContent = S.t({ tempo: 'est.erroTempo', limite: 'est.erroLimite', rede: 'est.erroRede' }[tipo] || 'est.erroGeral');
        gcEstado('erro');
      })
      .then(function () { clearTimeout(timer); });
  }
  // Campos obrigatórios (§5) — mesma regra do servidor (aip-goals-api.js: camposObrigatorios)
  var GC_OBRIGATORIOS = ['objective', 'formula', 'unit', 'ruler', 'area', 'evidence'];
  function gcObrigatorios(s) {
    s = s || {}; var r = s.ruler || {}, a = s.area || {};
    var vazio = function (v) { return v == null || String(v).trim() === ''; };
    var ok = { objective: !vazio(s.objective), formula: !vazio(s.formula), unit: !vazio(s.unit),
      ruler: !['min', 'meta', 'exc'].some(function (k) { return vazio(r[k]); }), area: !vazio(a.area) && !vazio(a.responsavel), evidence: !vazio(s.evidence) };
    return GC_OBRIGATORIOS.map(function (id) { return { id: id, ok: ok[id] }; });
  }
  // Pop-up de pendências: o Submit fica sempre habilitado; com campo obrigatório vazio, lista só os nomes dos campos
  function gcPendencias() { return gcObrigatorios(gc.edit).filter(function (x) { return !x.ok; }).map(function (x) { return x.id; }); }
  function gcAbrirPendencias() {
    var ids = gcPendencias(); if (!ids.length) return;
    $('pdTit').textContent = ids.length === 1 ? S.t('pd.tit1') : S.t('pd.tit', { n: S.fmt(ids.length, 0) });
    $('pdLista').innerHTML = ids.map(function (id) {
      return '<li><button type="button" class="pd-item" data-pd="' + esc(id) + '"><b>' + esc(GC_NOMES[id] || id) + '</b><span class="pd-ir">' + esc(S.t('pd.ir')) + ' →</span></button></li>';
    }).join('');
    $('pdDlg').setAttribute('data-primeiro', ids[0]);
    $('pdDlg').showModal();
  }
  function gcIrAoCampo(id) {
    $('pdDlg').close();
    var alvo = document.getElementById('gcSec-' + id); if (!alvo) return;
    alvo.scrollIntoView({ block: 'center', behavior: 'smooth' });
    var f = alvo.querySelector('textarea, input, button[data-unid]'); if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 250);
  }
  $('pdLista').addEventListener('click', function (e) { var b = e.target.closest('[data-pd]'); if (b) gcIrAoCampo(b.getAttribute('data-pd')); });
  $('pdAgora').addEventListener('click', function () { gcIrAoCampo($('pdDlg').getAttribute('data-primeiro')); });
  $('pdFechar').addEventListener('click', function () { $('pdDlg').close(); });
  $('pdX').addEventListener('click', function () { $('pdDlg').close(); });
  function gcSecaoOk(id, obr) { var x = obr.filter(function (o) { return o.id === id; })[0]; return !x || x.ok; }
  function gcRender() {
    var d = gc.dados; if (!d) return;
    gcEstado('ok');
    var c = d.ciclo || {}, m = d.meta;
    $('gcCiclo').textContent = c.nome ? S.t('nav.ciclo') + ' ' + c.nome : '';
    $('gcNum').textContent = m.numero ? String(m.numero).padStart(2, '0') : 'COO';
    $('gcTitulo').innerHTML = gcTituloSite(d.bu, m.titulo);
    $('gcSite').hidden = true;
    $('gcChips').hidden = true;
    $('gcVoltar').href = '#metas?bu=' + encodeURIComponent(d.bu.sigla);
    $('gcVoltarTxt').textContent = S.t('gc.voltar', { b: d.bu.sigla });
    var modo = d.modo;
    // Versões (T06) e histórico do card no Action Log (T07)
    $('gcVersoes').href = '#versoes?card=' + encodeURIComponent(d.card); $('gcVersoes').hidden = !d.versao;
    $('gcVersoesTxt').textContent = S.t(d.versao === 1 ? 'vs.link1' : 'vs.link', { n: d.versao || 0 });
    $('gcHistorico').href = '#action-log?card=' + encodeURIComponent(d.card);
    gcRenderLinha(d);
    var pre = gcObrigatorios(gc.edit);
    $('gcSecoes').innerHTML = gcFicha(d, pre);
    gcRenderSeletor(d);
    gcRenderLado();
    if ($('m3Dlg').open) { requestAnimationFrame(dlgAjustar); setTimeout(dlgAjustar, 350); }
    if (gc.secao) { var sec = gc.secao, alvo = document.getElementById('gcSec-' + sec); gc.secao = ''; if (alvo) setTimeout(function () { alvo.scrollIntoView({ block: 'center' }); gcAbrirComentarios(sec); }, 50); }
  }
  function gcRenderLinha(d) {
    // Uma única linha do tempo: uma coluna por passo (Rascunho, Submetido, cada nível de aprovação, Aprovado)
    $('gcLinha').style.setProperty('--gc-n', Math.max((d.linha || []).length, 1));
    $('gcLinha').innerHTML = (d.linha || []).map(function (e) {
      var det = e.id === 'submetido' && e.feito ? [e.versao ? S.t('versao', { n: S.fmt(e.versao, 0) }) : '', dataCurta(e.quando), e.quem || ''].filter(Boolean).join(' · ')
        : e.id === 'nivel' ? (e.devolvido ? S.t('gc.nivDevolvido') + ' · ' : '') + [e.quando ? dataCurta(e.quando) : '', e.quem || ''].filter(Boolean).join(' · ')
        : e.id === 'em_aprovacao' ? S.t('gc.grupoAprov') : e.quando ? dataCurta(e.quando) : '';
      var rot = e.id === 'nivel' ? S.t('cf.niv.nivelN', { n: e.nivel }) + ' · ' + e.nome : S.t('gc.passo.' + e.id);
      return '<li class="gc-passo' + (e.atual ? ' is-atual' : e.feito ? ' is-feito' : '') + (e.devolvido ? ' is-devolvido' : '') + '"><span class="gc-passo-ponto" aria-hidden="true"></span>' +
        '<span class="gc-passo-rot">' + esc(rot) + '</span><span class="gc-passo-det">' + esc(det) + '</span></li>';
    }).join('');
  }
  // Ficha única do Goal Card (modelo VBM "CARD": rótulo à esquerda, valor à direita, ações e comentários por campo).
  // Campos com cadeado vêm do desdobramento ou do ciclo (somente leitura para a BU, RN-02); campos abertos são da BU.
    // NOME DO SITE | Meta: a BU em destaque antes do título da meta (Goal Card e Aprovações)
  function gcTituloSite(bu, titulo) { return (bu ? '<span class="gc-site-nome">' + esc(bu.sigla) + '</span><span class="gc-site-sep" aria-hidden="true">|</span>' : '') + esc(titulo); }
  function gcSelo(chave) { return '<span class="gc-selo">' + ico('i-lock') + esc(S.t('gc.selo.' + chave)) + '</span>'; }
  function gcFicha(d, pre) {
    var m = d.meta;
    var pol = '<div class="gc-pol" role="group" aria-label="' + esc(S.t('gc.polaridade')) + '">' +  [m.polaridade === 'menor' ? 'menor' : 'maior'].map(function (p) {
      return '<span class="gc-pol-op' + (m.polaridade === p ? ' is-on' : '') + '" aria-current="' + (m.polaridade === p) + '">' + (p === 'menor' ? '↓ ' : '↑ ') + esc(S.t('gc.pol.' + p)) + '</span>';
    }).join('') + '</div>';
    var cab = '<div class="gc-f-linha gc-f-meta"><div class="gc-f-rot"><span class="gc-f-nome">' + esc(S.t('gc.nome.titulo')) + '</span></div>' +
      '<div class="gc-f-val"><p class="gc-f-titulo">' + esc(m.titulo) + '</p><div class="gc-f-meta-info"><span class="gc-chip"><b>' + esc(fpts(m.peso)) + '</b> pts</span>' +
      '<span class="gc-chip">' + esc(S.t('m3.tipo.' + m.tipo)) + '</span>' + pol + '</div></div><div class="gc-f-acoes">' +
      // Modo da ficha (edição ou somente leitura) no canto da linha do título
      '<span class="pill-info gc-f-modo" id="gcModo">' + ico(d.modo === 'edicao' ? 'i-pen' : 'i-lock') + '<span>' + esc(S.t('gc.modo.' + d.modo)) + '</span></span></div></div>';
    // Na edição, Salvar rascunho e Submeter ficam no rodapé da ficha (sem painel lateral)
    var envio = '<div class="gc-f-envio" id="gcEnvio" aria-live="polite"></div>';
    return '<section class="gc-ficha" aria-label="Goal Card">' + cab + GC_SECOES.map(function (id, i) { return gcSecaoHtml(d, id, i, pre); }).join('') + envio + '</section>';
  }
  function gcSecaoHtml(d, id, i, pre) {
    var edita = d.modo === 'edicao';
    var coms = (d.comentarios || []).filter(function (k) { return k.secao === id; });
    var ajustar = (d.ajustar || []).indexOf(id) >= 0, alterada = d.alteradasDesde && d.alteradasDesde.secoes.indexOf(id) >= 0;
    var ok = gcSecaoOk(id, pre);
    var nCom = coms.reduce(function (t, k) { return t + 1 + (k.respostas || []).length; }, 0);
    var chips = (ajustar ? '<span class="chip-parada">' + ico('i-st-em_revisao') + esc(S.t('gc.ajustar')) + '</span>' : '') +
      (alterada ? '<span class="gc-chip gc-chip-info">' + esc(S.t('gc.alterada', { v: S.fmt(d.alteradasDesde.versao, 0) })) + '</span>' : '') +
      '';
    // Comentários: só aparece quando existe algum; o clique abre um pop-up com as mensagens (somente leitura)
    var comBtn = nCom ? '<button type="button" class="gc-com-btn tem" data-com="' + id + '" aria-haspopup="dialog" aria-label="' + esc(S.t('gc.verComs', { n: S.fmt(nCom, 0), s: GC_NOMES[id] })) + '">' + ico('i-comment') + '<span>' + S.fmt(nCom, 0) + '</span></button>' : '';
    return '<div class="gc-f-linha' + (ajustar && edita ? ' is-ajustar' : '') + (edita ? ' is-edita' : '') + '" id="gcSec-' + id + '" role="group" aria-labelledby="gcSecTit-' + id + '">' +
      '<div class="gc-f-rot"><span class="gc-f-nome" id="gcSecTit-' + id + '">' + esc(GC_NOMES[id]) + (GC_OBRIGATORIOS.indexOf(id) >= 0 && edita ? '<b class="gc-obrig" aria-hidden="true">*</b>' : '') + '</span>' +
      (id === 'exceptions' ? gcSelo('ciclo') : id === 'area' ? gcSelo('cadastro') : '') + '<span class="chips">' + chips + '</span></div>' +
      '<div class="gc-f-val">' + gcConteudo(d, id, edita) + '</div>' +
      '<div class="gc-f-acoes">' + comBtn + '</div></div>';
  }
  // Limite de caracteres por campo do Goal Card (o mesmo do servidor, LIMITES_CAMPO)
  /* Tamanho máximo de cada campo de texto do Goal Card. O mesmo número está em
     LIMITES_CAMPO (aip-goals-api.js): a tela avisa, o servidor recusa.
     04/12/2026: Fórmula, Evidência e Exceções passam a 3.000 caracteres. */
  var GC_LIMITE = { objective: 500, formula: 3000, evidence: 3000, 'exceptions.bu': 3000 };
  function gcContador(id, v) { var lim = GC_LIMITE[id], n = String(v || '').length; return '<span class="gc-cont" data-cont="' + id + '">' + esc(S.t(lim ? 'gc.caracteresDe' : 'gc.caracteres', { n: S.fmt(n, 0), t: S.fmt(lim || 0, 0) })) + '</span>'; }
  /* Número no formato das Configurações (1.234,56 ou 1,234.56).
     Guardar continua sendo o número cru: estas duas funções só traduzem
     entre o que a pessoa vê e o que vai para gc.edit. */
  function gcNumFmt(v) {
    if (v == null || v === '') return '';
    var n = gcNumCru(v);
    if (n === '' || isNaN(Number(n))) return String(v);
    var casas = (String(n).split('.')[1] || '').length;
    return S.fmt(Number(n), Math.min(casas, 4));
  }
  /** O que a pessoa digitou, de volta a número cru ("2.000,5" → "2000.5"). */
  function gcNumCru(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    // Tira tudo que não é dígito, sinal ou separador, e trata o ÚLTIMO
    // separador como decimal: serve para os dois formatos, sem depender de
    // qual está escolhido (texto colado de outro lugar também entra).
    s = s.replace(/[^0-9.,+-]/g, '');
    var ult = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    var dec = ult >= 0 && s.length - ult - 1 > 0 && s.length - ult - 1 < 3 ? ult : -1;
    var inteiro = (dec >= 0 ? s.slice(0, dec) : s).replace(/[.,]/g, '');
    return dec >= 0 ? inteiro + '.' + s.slice(dec + 1).replace(/[.,]/g, '') : inteiro;
  }
  function gcCampo(id, valor, rot, tipo) {
    var ph = S.t('gc.ph.' + id) !== 'gc.ph.' + id ? ' placeholder="' + esc(S.t('gc.ph.' + id)) + '"' : '';
    var obrig = GC_OBRIGATORIOS.indexOf(id.split('.')[0]) >= 0 && id !== 'exceptions.bu' ? ' aria-required="true"' : '';
    var lim = GC_LIMITE[id] ? ' maxlength="' + GC_LIMITE[id] + '"' : '';
    return tipo === 'area' ? '<textarea class="gc-in gc-auto" data-campo="' + id + '" rows="' + (id === 'formula' ? 2 : 3) + '" aria-label="' + esc(rot) + '"' + ph + obrig + lim + '>' + esc(valor || '') + '</textarea>'
      : tipo === 'number'
        ? '<input class="gc-in" data-campo="' + id + '" data-num="1" inputmode="decimal" value="' + esc(gcNumFmt(valor)) + '" aria-label="' + esc(rot) + '"' + ph + obrig + '>'
        : '<input class="gc-in" data-campo="' + id + '" value="' + esc(valor == null ? '' : valor) + '" aria-label="' + esc(rot) + '"' + ph + obrig + (tipo ? ' type="' + tipo + '"' : '') + '>';
  }
  function gcConteudo(d, id, edita) {
    var s = gc.edit, m = d.meta, nome = GC_NOMES[id];
    var texto = function (v) { return v ? '<p class="gc-texto">' + esc(v) + '</p>' : '<p class="gc-vazio">' + esc(S.t('gc.naoPreenchido')) + '</p>'; };
    if (id === 'objective') return edita ? gcCampo('objective', s.objective, nome, 'area') + gcContador('objective', s.objective) : texto(s.objective);
    // Memória de cálculo: texto que cresce com o conteúdo (metas por marcos têm a lista de marcos)
    if (id === 'formula') return edita ? gcCampo('formula', s.formula, nome, 'area') + gcContador('formula', s.formula) : texto(s.formula);
    if (id === 'unit') {
      if (!edita) return texto(s.unit);
      return '<div class="seg" role="group" aria-label="' + esc(nome) + '">' + GC_UNIDADES.map(function (u) { return '<button type="button" data-unid="' + esc(u) + '" aria-pressed="' + (s.unit === u) + '">' + esc(S.t('gc.unid.' + u) === 'gc.unid.' + u ? u : S.t('gc.unid.' + u)) + '</button>'; }).join('') + '</div>';
    }
    if (id === 'ruler') {
      var r = s.ruler || {};
      var col = function (k) { return '<div class="gc-regua-col"><span class="gc-rot">' + esc(S.t('gc.regua.' + k)) + '</span>' + (edita ? gcCampo('ruler.' + k, r[k], S.t('gc.regua.' + k), 'number') : '<b>' + esc(r[k] == null || r[k] === '' ? '—' : S.fmt(Number(r[k]), Number(r[k]) % 1 ? 1 : 0)) + '</b>') + '</div>'; };
      return '<div class="gc-regua">' + col('min') + col('meta') + col('exc') + '</div><p class="gc-regua-nota">' + esc(S.t('gc.pol.' + m.polaridade)) + (s.unit ? ' · ' + esc(s.unit) : '') + '</p>';
    }
    if (id === 'area') {
      var a = s.area || {};
      // Não editável: Diretoria Executiva e o diretor da BU, do cadastro da BU (Administração › Business Units)
      return '<div class="gc-duas"><div><span class="gc-rot">' + esc(S.t('gc.area')) + '</span>' + texto(a.area) + '</div>' +
        '<div><span class="gc-rot">' + esc(S.t('gc.responsavel')) + '</span>' + texto(a.responsavel) + '</div></div>';
    }
    if (id === 'evidence') return edita ? gcCampo('evidence', s.evidence, nome, 'area') + gcContador('evidence', s.evidence) : texto(s.evidence);
    var e = s.exceptions || {};
    return (e.padrao ? '<p class="gc-padrao"><span class="gc-rot">' + esc(S.t('gc.textoPadrao')) + '</span>' + esc(e.padrao) + '</p>' : '') +
      '<span class="gc-rot">' + esc(S.t('gc.excecoesBu')) + '</span>' +
      (edita ? gcCampo('exceptions.bu', e.bu, S.t('gc.excecoesBu'), 'area') + gcContador('exceptions.bu', e.bu) : texto(e.bu));
  }
  function gcAbrirComentarios(id) {
    var d = gc.dados, coms = (d.comentarios || []).filter(function (k) { return k.secao === id; });
    if (!coms.length) return;
    var item = function (k) { return '<li><p class="gc-com-cab"><b>' + esc(k.autor) + '</b> · ' + esc(S.t('gc.papel.' + k.papel)) + ' · ' + esc(dataCurta(k.quando)) + '</p><p class="gc-com-txt">' + esc(k.texto) + '</p>' +
      ((k.respostas || []).length ? '<ul class="gc-com-resp">' + k.respostas.map(item).join('') + '</ul>' : '') + '</li>'; };
    $('gcDlgTit').textContent = S.t('gc.comsDe', { s: GC_NOMES[id] });
    $('gcDlgLista').innerHTML = coms.map(item).join('');
    var dlg = $('gcDlg'); gc.dlgOrigem = document.activeElement;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    $('gcDlgFechar').focus();
  }
  function gcFecharComentarios() {
    var dlg = $('gcDlg'); if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  }
  $('gcDlgFechar').addEventListener('click', gcFecharComentarios);
  $('gcDlg').addEventListener('click', function (e) { if (e.target === this) gcFecharComentarios(); }); // clique fora fecha
  $('gcDlg').addEventListener('close', function () { if (gc.dlgOrigem && gc.dlgOrigem.focus) gc.dlgOrigem.focus(); });
  // Sem painel lateral: o rodapé da ficha tem o envio (edição) ou o motivo da leitura
  function gcRenderLado() {
    var d = gc.dados, alvo = $('gcEnvio');
    $('gcLado').hidden = true; $('gcLado').innerHTML = ''; $('gcCorpo').classList.add('is-unica');
    if (!alvo) return;
    if (d.modo === 'edicao') {
      var obr = gcObrigatorios(gc.edit), tudo = obr.every(function (x) { return x.ok; });
      alvo.innerHTML = '<div class="gc-f-envio-txt"><p class="gc-salvo">' + esc(gc.salvo ? S.t('gc.salvoLocal', { h: gc.salvo === 'local' ? '' : gc.salvo }) : S.t('gc.semAlteracao')) + '</p>' +
        (gc.erros.indexOf('obrigatorios') >= 0 ? '<p class="gc-erro" role="alert">' + ico('i-alert') + esc(S.t('gc.erro.obrigatorios')) + '</p>' : '') + '</div>' +
        (d.correcao ? '<p class="gc-dica gc-correcao">' + ico('i-pen') + esc(S.t('gc.correcaoDica')) + '</p>' : '') +
        // Correção no 1º nível (D-61): sem rascunho no servidor (os aprovadores veem a versão enviada); o envio gera a nova versão
        '<div class="gc-f-envio-acoes">' + gcBotoes(d.correcao ? [{ id: 'submeter', cls: 'btn', rot: 'gc.acao.reenviar' }] : [{ id: 'salvar', cls: 'btn btn-sec' }, { id: 'submeter', cls: 'btn' }]) + '</div>';
    } else {
      alvo.innerHTML = '<div class="gc-f-envio-txt"><span class="pill-info">' + ico('i-lock') + '<span>' + esc(S.t('gc.somenteLeitura')) + '</span></span>' +
        '<p class="gc-dica">' + esc(S.t(d.permissoes && d.permissoes.reabrir ? 'gc.leitura.aprovadoAdmin' : 'gc.leitura.' + d.estado)) + '</p></div>' +
        (d.permissoes && d.permissoes.reabrir ? '<div class="gc-f-envio-acoes">' + gcBotoes([{ id: 'reabrir', cls: 'btn btn-sec' }]) + '</div>' : '');
    }
  }
  function gcBotoes(lista) {
    var conf = gc.confirma;
    return '<div class="gc-acoes">' + lista.map(function (b) {
      return '<button type="button" class="' + b.cls + '" data-acao="' + b.id + '"' + (b.off || gc.enviando ? ' disabled' : '') + '>' + esc(S.t(b.rot || 'gc.acao.' + b.id)) + '</button>';
    }).join('') + '</div>' + (conf ? '<div class="gc-confirma" role="alertdialog" aria-labelledby="gcConfTit" aria-describedby="gcConfTxt">' +
      '<p class="gc-confirma-tit" id="gcConfTit">' + esc(S.t('gc.conf.' + conf + '.tit')) + '</p><p class="gc-confirma-txt" id="gcConfTxt">' + esc(S.t('gc.conf.' + conf + '.txt', { v: S.fmt((gc.dados.versao || 0) + (conf === 'submeter' ? 1 : 0), 0) })) + '</p>' +
      '<div class="gc-acoes"><button type="button" class="btn" data-confirmar="' + conf + '">' + esc(S.t('gc.confirmar')) + '</button><button type="button" class="btn btn-sec" data-cancelar>' + esc(S.t('gc.cancelar')) + '</button></div></div>' : '');
  }
  function gcEnviar(acao) {
    if (acao === 'reabrir') return gcReabrir();
    var d = gc.dados, corpo = { card: d.card };
    corpo.secoes = gc.edit; // a T04 só submete; a decisão fica na fila de aprovação (T14)
    gc.enviando = true; gcRenderLado();
    return fetch('api/goal-card/submeter', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'same-origin', body: JSON.stringify(corpo) })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (x) {
        gc.enviando = false; gc.confirma = '';
        if (x.status === 400) { gc.erros = x.j.erros || (x.j.pendentes ? ['obrigatorios'] : []); gcRenderLado(); return; }
        if (x.status !== 200) { toast(x.j.error || S.t('est.erroGeral'), true); gcRenderLado(); return; }
        gc.erros = [];
        try { sessionStorage.removeItem('aip-gc-' + d.card); } catch (e) {}
        avisoSucesso(S.t(d.correcao ? 'gc.feito.corrigir' : 'gc.feito.' + acao), S.t(d.correcao ? 'gc.okCorrecao' : 'gc.okSubmeter', { v: S.fmt(x.j.versao || d.versao || 1, 0) }));
        d.estado = x.j.estado; if (x.j.versao) d.versao = x.j.versao; d.modo = 'leitura'; d.permissoes = Object.assign({}, d.permissoes, { editar: false, decidir: false });
        d.linha = d.linha.map(function (e) { return Object.assign({}, e); });
        gcRender();
      })
      .catch(function () { gc.enviando = false; toast(S.t('est.erroRede'), true); gcRenderLado(); });
  }
  // Administrador reabre um card aprovado: volta para Rascunho e fica editável
  function gcReabrir() {
    var d = gc.dados; gc.enviando = true; gcRenderLado();
    return fetch('api/goal-card/reabrir', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ card: d.card }) })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (x) {
        gc.enviando = false; gc.confirma = '';
        if (x.status !== 200) { toast(x.j.error || S.t('est.erroGeral'), true); gcRenderLado(); return; }
        avisoSucesso(S.t('gc.feito.reabrir'), S.t('gc.okReabrir'));
        d.estado = x.j.estado; d.modo = 'edicao'; d.permissoes = Object.assign({}, d.permissoes, { editar: true, reabrir: false });
        gc.edit = gcUnidNorm(JSON.parse(JSON.stringify(d.secoes))); gcRender();
      })
      .catch(function () { gc.enviando = false; toast(S.t('est.erroRede'), true); gcRenderLado(); });
  }
  // Salvar rascunho: grava no banco (PM.AIP_GOAL_CARD.DS_RASCUNHO); a cópia do navegador continua como proteção
  function gcSalvarBanco() {
    var d = gc.dados; clearTimeout(gc.timer);
    try { sessionStorage.setItem('aip-gc-' + d.card, JSON.stringify(gc.edit)); } catch (e) {}
    gc.enviando = true; gcRenderLado();
    return fetch('api/goal-card/rascunho', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ card: d.card, secoes: gc.edit }) })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (x) {
        gc.enviando = false;
        if (x.status !== 200) { toast(x.j.error || S.t('est.erroGeral'), true); gcRenderLado(); return; }
        try { sessionStorage.removeItem('aip-gc-' + d.card); } catch (e) {}
        var hh = new Date(); gc.salvo = String(hh.getHours()).padStart(2, '0') + ':' + String(hh.getMinutes()).padStart(2, '0');
        d.secoes = JSON.parse(JSON.stringify(gc.edit)); toast(S.t('gc.salvoToast'));
        // Rascunho só passa a valer quando há edição salva (D-52): atualiza a bolinha da linha do tempo
        var tem = [d.secoes.objective, d.secoes.formula, d.secoes.unit, d.secoes.evidence, (d.secoes.ruler || {}).min, (d.secoes.ruler || {}).meta, (d.secoes.ruler || {}).exc, (d.secoes.exceptions || {}).bu].some(function (v) { return v != null && String(v).trim() !== ''; });
        d.semAlteracao = !tem; if (d.linha && d.linha[0]) { d.linha = d.linha.map(function (e, i) { return i === 0 ? Object.assign({}, e, { feito: tem }) : e; }); gcRenderLinha(d); }
        gcRenderLado();
      })
      .catch(function () { gc.enviando = false; toast(S.t('est.erroRede'), true); gcRenderLado(); });
  }
  function gcSalvarLocal() {
    clearTimeout(gc.timer);
    gc.timer = setTimeout(function () {
      try { sessionStorage.setItem('aip-gc-' + gc.dados.card, JSON.stringify(gc.edit)); } catch (e) {}
      var h = new Date(); gc.salvo = String(h.getHours()).padStart(2, '0') + ':' + String(h.getMinutes()).padStart(2, '0');
      var el = document.querySelector('#vistaGoalCard .gc-salvo'); if (el) el.textContent = S.t('gc.salvoLocal', { h: gc.salvo });
    }, 700);
  }
  function gcAplicarCampo(campo, valor) {
    var p = campo.split('.'), s = gc.edit;
    if (p.length === 2) { s[p[0]] = s[p[0]] || {}; s[p[0]][p[1]] = valor; }
    else s[p[0]] = valor;
  }
  // Em foco, o campo numérico mostra o número cru (dá para digitar e usar as
  // setas); ao sair, volta formatado.
  $('gcSecoes').addEventListener('focusin', function (e) {
    if (e.target.hasAttribute && e.target.hasAttribute('data-num')) e.target.value = gcNumCru(e.target.value);
  });
  $('gcSecoes').addEventListener('focusout', function (e) {
    if (e.target.hasAttribute && e.target.hasAttribute('data-num')) e.target.value = gcNumFmt(e.target.value);
  });
  $('gcSecoes').addEventListener('input', function (e) {
    var c = e.target.getAttribute('data-campo'); if (!c || !gc.dados || gc.dados.modo !== 'edicao') return;
    gcAplicarCampo(c, e.target.hasAttribute('data-num') ? gcNumCru(e.target.value) : e.target.value);
    // Navegador sem field-sizing: o campo cresce pelo conteúdo aqui
    if (e.target.classList.contains('gc-auto') && !(window.CSS && CSS.supports && CSS.supports('field-sizing', 'content'))) { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight + 2, 384) + 'px'; }
    if (GC_LIMITE[c]) { var k = e.target.parentNode.querySelector('[data-cont="' + c + '"]'); if (k) k.textContent = S.t('gc.caracteresDe', { n: S.fmt(e.target.value.length, 0), t: S.fmt(GC_LIMITE[c], 0) }); }
    // Atualiza só os indicadores (o campo em edição não é redesenhado, para não perder o foco)
    var obr = gcObrigatorios(gc.edit);
    GC_SECOES.forEach(function (id) { var el = document.querySelector('#gcSec-' + id + ' .gc-pre'); if (el) el.hidden = gcSecaoOk(id, obr); });
    gc.confirma = ''; gcRenderLado(); gcSalvarLocal();
  });
  $('gcSecoes').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !gc.dados) return;
    if (b.hasAttribute('data-unid')) { gc.edit.unit = b.getAttribute('data-unid'); gcRender(); gcSalvarLocal(); return; }
    if (b.hasAttribute('data-com')) { gcAbrirComentarios(b.getAttribute('data-com')); }
  });
  $('gcLado').addEventListener('input', function (e) {
    if (e.target.id !== 'gcComentario') return;
    gc.comentario = e.target.value;
    var n = e.target.value.trim().length, min = gc.dados.parametros.minComentario;
    $('gcComCont').textContent = n >= min ? S.t('gc.caracteres', { n: S.fmt(n, 0) }) : S.t('gc.minimo', { n: S.fmt(min, 0) });
  });
  function gcCliqueAcoes(e) {
    var b = e.target.closest('button'); if (!b || !gc.dados) return;
    if (b.hasAttribute('data-acao')) {
      var a = b.getAttribute('data-acao');
      if (a === 'salvar') { gcSalvarBanco(); return; }
      if (a === 'submeter' && gcPendencias().length) { gcAbrirPendencias(); return; }
      gc.confirma = a; gcRenderLado();
      var c = document.querySelector('#vistaGoalCard [data-confirmar]'); if (c) c.focus();
      return;
    }
    if (b.hasAttribute('data-confirmar')) { gcEnviar(b.getAttribute('data-confirmar')); return; }
    if (b.hasAttribute('data-cancelar')) { gc.confirma = ''; gcRenderLado(); var v = document.querySelector('#vistaGoalCard [data-acao]'); if (v) v.focus(); }
  }
  $('gcLado').addEventListener('click', gcCliqueAcoes);
  $('gcSecoes').addEventListener('click', function (e) { if (e.target.closest('#gcEnvio')) gcCliqueAcoes(e); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && gc.confirma && !$('vistaGoalCard').hidden) { gc.confirma = ''; gcRenderLado(); } });

  // Seletor de metas da BU: cadastro de todas as metas na mesma página (lista de api/metas)
  var gcListas = {};
  function gcRenderSeletor(d) {
    var bu = d.bu.sigla, lista = gcListas[bu];
    var pinta = function (l) {
      $('gcSel').innerHTML = l.map(function (x) { return '<option value="' + esc(x.card) + '"' + (x.card === d.card ? ' selected' : '') + '>' + esc((x.meta.numero ? String(x.meta.numero).padStart(2, '0') : 'COO') + ' · ' + x.meta.titulo + ' — ' + S.t('est.' + x.estado)) + '</option>'; }).join('');
      var k = l.map(function (x) { return x.card; }).indexOf(d.card);
      $('gcAnt').disabled = k <= 0; $('gcProx').disabled = k < 0 || k >= l.length - 1;
      $('gcAnt').setAttribute('data-card', k > 0 ? l[k - 1].card : ''); $('gcProx').setAttribute('data-card', k >= 0 && k < l.length - 1 ? l[k + 1].card : '');
    };
    if (lista) return pinta(lista);
    $('gcSel').innerHTML = '<option>' + esc(d.card) + '</option>';
    fetch('api/metas?bu=' + encodeURIComponent(bu), { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      // a lista não leva a meta 0 (resultado consolidado, sem Goal Card)
      .then(function (j) { if (j && j.metas) { gcListas[bu] = j.metas.filter(function (x) { return !x.consolidado; }); if (gc.dados && gc.dados.bu.sigla === bu) pinta(gcListas[bu]); } })
      .catch(function () {});
  }
  function gcIrPara(card) {
    if (!card || card === gc.card || $('m3Dlg').classList.contains('is-fixo')) return; // popup do Desdobramento: meta fixa
    if ($('m3Dlg').open) { gc.card = card; gc.secao = ''; return gcCarregar(); } // dentro do popup da T03: troca a meta sem sair
    location.hash = '#goal-card?card=' + encodeURIComponent(card);
  }
  $('gcSel').addEventListener('change', function () { gcIrPara(this.value); });
  $('gcAnt').addEventListener('click', function () { gcIrPara(this.getAttribute('data-card')); });
  $('gcProx').addEventListener('click', function () { gcIrPara(this.getAttribute('data-card')); });
  $('gcTentar').addEventListener('click', function () { gcCarregar(); });

  // ═══ T11 · Configuração do ciclo (só o administrador, §7.1) ═══
  // Dados: GET api/configuracao. Cada aba guarda as edições em memória (cf.edit) e compara com o original (cf.orig);
  // "Salvar alterações" grava só as abas alteradas (POST api/configuracao/salvar), e o servidor repete as validações
  // (RN-16: a soma dos pesos de cada BU fecha o total). Aba na URL (#configuracao?aba=metas).
  var CF_ABAS = ['ciclo', 'metas', 'excecoes', 'niveis', 'grupos', 'bus']; // Parâmetros descontinuada: CEO, COO e BU fixos, 100 pts; herdado editado em Metas e pesos
  var CF_GRUPOS = ['contribuidor', 'aprovacao', 'admin'];
  var cf = { base: null, orig: null, edit: null, aba: 'ciclo', grupo: 'todos', bu: '', busca: '', erros: [], salvando: false, nivel: 'bu', pai: '', buEdit: -1, buNova: false, dlgAcao: null, ciclos: [], ver: 0 };
  var CF_NIVEIS = ['ceo', 'coo', 'bu', 'n5', 'n6', 'n7', 'n8', 'n9', 'gg', 'ga'];
  var cfCopia = function (o) { return JSON.parse(JSON.stringify(o)); };
  function cfLerAba() { var a = new URLSearchParams((location.hash.split('?')[1]) || '').get('aba'); cf.aba = CF_ABAS.indexOf(a) >= 0 ? a : 'ciclo'; }
  function cfGravarAba() {
    var alvo = '#configuracao?aba=' + cf.aba;
    if (location.hash !== alvo) history.replaceState(null, '', location.pathname + location.search + alvo);
  }
  function cfEstado(qual) {
    $('cfCorpo').hidden = qual !== 'ok'; $('cfErro').hidden = qual !== 'erro'; $('cfSemAcesso').hidden = qual !== 'acesso';
    $('cfFaixa').hidden = qual !== 'ok';
  }
  // Partes editáveis de cada aba (o que vai ao servidor)
  function cfPartes(b) {
    return {
      ciclo: { ano: b.ciclo.ano, nome: b.ciclo.nome, etapas: b.ciclo.etapas.map(function (e) { return { id: e.id, nome: e.nome || S.t('p2.et.' + e.id), nomeEn: e.nomeEn || e.nome || S.t('p2.et.' + e.id), fixa: e.fixa !== false && ['desdobramento', 'proposta', 'calibracao', 'oficial'].indexOf(e.id) >= 0, inicio: e.inicio || null, fim: e.fim, atividade: cfAtvPadrao(e, b.niveisAprov).atividade, nivel: cfAtvPadrao(e, b.niveisAprov).nivel }; }), texto: b.ciclo.textoPadraoExcecoes },
      // Unidades organizacionais (D-40): estrutura (Presidente, CEO, COO…) e BUs (nível 4, com a participação no ciclo)
      bus: { org: cfCopia(b.org || []), bus: b.bus.map(function (x) { return { id: x.id, sigla: x.sigla, nome: x.sigla, nivel: 4, pai: x.pai, pais: x.pais, escopo: x.pais, area: x.area || '', responsavel: x.responsavel || '', ativa: x.ativa !== false, origem: x.sigla, cardsSubmetidos: x.cardsSubmetidos || 0 }; }) },
      excecoes: cfCopia(b.excecoes || { bus: {} }),
      // Níveis de aprovação do ciclo (D-53): código = ordem; unidades = níveis de unidade que passam por ele (null = todas)
      niveis: { niveis: (b.niveisAprov || []).map(function (n) { return { id: n.id, no: n.no, nome: n.nome, unidades: n.unidades, ativo: n.ativo !== false, aguardando: n.aguardando || 0, decisoes: n.decisoes || 0 }; }) },
      grupos: { membros: b.membros.map(function (m) { var r = { nome: m.nome, matricula: m.matricula, email: m.email, cargo: m.cargo, grupo: m.grupo, bu: m.bu }; if (m.grupo === 'aprovacao') r.nivel = m.nivel; return r; }) },
      metas: { metasNivel: cfCopia(b.metasNivel), unidades: cfCopia(b.unidades) },
      parametros: { parametros: b.parametros.map(function (p) { return { id: p.id, valor: p.valor }; }), niveis: cfCopia(b.niveis) }
    };
  }
  // O que vai ao servidor por aba (metas leva também níveis, unidades e BUs, para a soma por nível)
  function cfPayload(a) {
    if (a === 'bus') return { org: cf.edit.bus.org.map(function (u) { return { id: u.id, chave: u.chave, nome: u.nome, nivel: u.nivel, pai: u.pai, escopo: u.escopo, area: u.area, responsavel: u.responsavel, ativa: Number(u.nivel) >= 2 && u.id != null ? !!u.noCiclo : undefined }; }),
      bus: cf.edit.bus.bus.map(function (b) { return { id: b.id, chave: b.chave, nome: b.sigla, sigla: b.sigla, nivel: 4, pai: b.pai, escopo: b.pais, pais: b.pais, area: b.area, responsavel: b.responsavel, ativa: b.ativa }; }) };
    if (a === 'metas') return { metasNivel: cf.edit.metas.metasNivel, unidades: cf.edit.metas.unidades, niveis: cf.edit.parametros.niveis, bus: cf.edit.bus.bus, org: cf.edit.bus.org };
    if (a === 'niveis') return { niveis: cf.edit.niveis.niveis.map(function (n) { return { no: n.no, nome: n.nome, unidades: n.unidades, ativo: n.ativo }; }) };
    return cf.edit[a];
  }
  function cfAlterada(aba) { return cf.orig && JSON.stringify(cf.edit[aba]) !== JSON.stringify(cf.orig[aba]); }
  function cfNivel(id) { return cf.edit.parametros.niveis.filter(function (n) { return n.id === id; })[0]; }
  function cfNiveisAtivos() { return cf.edit.parametros.niveis.filter(function (n) { return n.ativo; }); }
  function cfBusAtivas() { return cf.edit.bus.bus.filter(function (b) { return b.ativa; }); }
  // Unidades ativas de um nível (mesma regra do servidor, unidadesAtivas)
  function cfUnidades(nivel) {
    var busOn = cfBusAtivas().map(function (b) { return b.sigla; }), un = cf.edit.metas.unidades;
    if (nivel === 'bu') return busOn.map(function (b) { return { id: b, nome: b, nivel: 'bu', pai: 'COO' }; });
    // Níveis abaixo da BU (D-43): as unidades de nível 5 a 9 da estrutura
    if (/^n[5-9]$/.test(nivel)) return cf.edit.bus.org.filter(function (u) { return Number(u.nivel) === Number(nivel.slice(1)); }).map(function (u) { return { id: u.nome, nome: u.nome, nivel: nivel }; });
    var gg = un.filter(function (u) { return u.nivel === 'gg' && busOn.indexOf(u.pai) >= 0; });
    if (nivel === 'gg') return gg;
    if (nivel === 'ga') return un.filter(function (u) { return u.nivel === 'ga' && gg.some(function (g) { return g.id === u.pai; }); });
    return un.filter(function (u) { return u.nivel === nivel; });
  }
  function cfSomas(nivel) {
    var n = cfNivel(nivel), metas = cf.edit.metas.metasNivel[nivel] || [];
    return cfUnidades(nivel).map(function (u) {
      return { id: u.id, nome: u.nome, pai: u.pai, total: Number(n.total), soma: r2(Number(n.herdado || 0) + metas.reduce(function (t, m) { return t + (Number(m.pesos[u.id]) || 0); }, 0)) };
    });
  }
  // Mesmas regras do servidor (validarConfiguracao), para mostrar o motivo antes de gravar
  // Só o que impede gravar (a soma de 100 pts da RN-16 é aviso: dá para salvar parcial e terminar depois)
  function cfBloq(aba) { return cfValidar(aba).filter(function (x) { return !x.aviso; }); }
  // Atividade da janela (D-75): sem escolha gravada, desdobramento → cascata, proposta → proposta, calibração → 1º nível ativo, oficial → último nível ativo
  function cfAtvPadrao(e, niveis) {
    if (e.atividade) return { atividade: e.atividade, nivel: e.atividade === 'nivel' ? Number(e.nivel) || null : null };
    var at = (niveis || []).filter(function (n) { return n.ativo !== false; }).map(function (n) { return n.no; });
    if (e.id === 'desdobramento') return { atividade: 'cascata', nivel: null };
    if (e.id === 'proposta') return { atividade: 'proposta', nivel: null };
    if (e.id === 'calibracao' && at.length) return { atividade: 'nivel', nivel: Math.min.apply(null, at) };
    if (e.id === 'oficial' && at.length > 1) return { atividade: 'nivel', nivel: Math.max.apply(null, at) };
    return { atividade: 'nenhuma', nivel: null };
  }
  function cfAtvChave(e) { return e.atividade === 'nivel' ? 'nivel:' + e.nivel : (e.atividade || 'nenhuma'); }
  function cfValidar(aba) {
    var e = [], d = cf.edit[aba];
    if (aba === 'ciclo') {
      var ano = Number(d.ano);
      if (!(ano >= 2020 && ano <= 2100 && Math.floor(ano) === ano)) e.push({ campo: 'ano', msg: S.t('cf.e.ano') });
      if (!String(d.nome || '').trim()) e.push({ campo: 'nome', msg: S.t('cf.e.nome') });
      var iniAnt = null;
      d.etapas.forEach(function (x, i) {
        if (!String(x.nome || '').trim()) e.push({ campo: 'etnome' + i, msg: S.t('cf.e.etNome', { n: i + 1 }) });
        var ini = cfIniEtapa(d.etapas, i), nm = etNome(x) || S.t('cf.etapaN', { n: i + 1 }), ha = new Date().getFullYear(), fora = function (v) { return v && [ha, ha + 1].indexOf(Number(String(v).slice(0, 4))) < 0; };
        if (fora(ini)) e.push({ campo: 'ini' + i, msg: S.t('cf.e.periodo', { e: nm, a: ha, b: ha + 1 }) });
        if (fora(x.fim)) e.push({ campo: 'fim' + i, msg: S.t('cf.e.periodo', { e: nm, a: ha, b: ha + 1 }) });
        if (!ini) e.push({ campo: 'ini' + i, msg: S.t('cf.e.data', { e: nm }) });
        else if (iniAnt && ini < iniAnt) e.push({ campo: 'ini' + i, msg: S.t('cf.e.iniOrdem', { e: nm }) });
        if (!x.fim) e.push({ campo: 'fim' + i, msg: S.t('cf.e.data', { e: nm }) });
        else if (ini && x.fim <= ini) e.push({ campo: 'fim' + i, msg: S.t('cf.e.ordem', { e: nm }) });
        iniAnt = ini || iniAnt;
        // Atividade (D-75): nível que ainda existe e cada atividade em uma janela só (menos "nenhuma")
        var ch = cfAtvChave(x), nivs = (cf.edit.niveis || {}).niveis || [];
        if (x.atividade === 'nivel' && !nivs.some(function (n) { return n.no === Number(x.nivel); })) e.push({ campo: 'atv' + i, msg: S.t('cf.e.atvNivel', { e: nm }) });
        else if (ch !== 'nenhuma' && d.etapas.slice(0, i).some(function (y) { return cfAtvChave(y) === ch; })) e.push({ campo: 'atv' + i, msg: S.t('cf.e.atvDup', { e: nm }) });
      });
    }
    if (aba === 'excecoes') {
      Object.keys(d.bus).forEach(function (k) { if (String(d.bus[k].texto || '').length > 2000) e.push({ campo: 'exc-' + k, msg: S.t('cf.e.excTam') }); });
      (d.cards || []).forEach(function (k) { if (String(k.texto || '').length > 2000) e.push({ campo: 'exc-card-' + k.id, msg: S.t('cf.e.excTam') }); });
    }
    if (aba === 'metas') {
      cfNiveisAtivos().forEach(function (n) {
        (d.metasNivel[n.id] || []).forEach(function (m, i) { if (!String(m.titulo || '').trim()) e.push({ campo: 'titulo-' + n.id + '-' + i, nivel: n.id, msg: S.t('cf.e.tituloN', { n: m.numero, l: n.nome }) }); });
        cfSomas(n.id).forEach(function (x) { if (x.soma > x.total) e.push({ campo: 'soma-' + n.id + '-' + x.id, nivel: n.id, msg: S.t('cf.e.somaMax', { b: x.nome, s: fpts(x.soma), t: S.fmt(x.total, 0) }) }); else if (x.soma !== x.total) e.push({ campo: 'soma-' + n.id + '-' + x.id, nivel: n.id, aviso: true, msg: S.t('cf.e.soma', { b: x.nome, s: fpts(x.soma), t: S.fmt(x.total, 0) }) }); });
      });
    }
    if (aba === 'niveis') {
      d.niveis.forEach(function (n, i) {
        if (!String(n.nome || '').trim()) e.push({ campo: 'nv-nome-' + i, msg: S.t('cf.e.nivNome', { n: n.no }) });
        if (n.unidades && !n.unidades.length) e.push({ campo: 'nv-un-' + i, msg: S.t('cf.e.nivUn', { n: n.no }) });
      });
      if (!d.niveis.some(function (n) { return n.ativo; })) e.push({ campo: 'niveis', aviso: true, msg: S.t('cf.e.semNivel') });
    }
    if (aba === 'grupos') {
      var nosAp = cf.edit.niveis.niveis.map(function (n) { return Number(n.no); });
      d.membros.forEach(function (m) { if (m.grupo === 'aprovacao' && nosAp.indexOf(Number(m.nivel)) < 0) e.push({ campo: 'membros', msg: S.t('cf.e.nivInexistente', { n: m.nome }) }); });
      if (!d.membros.some(function (m) { return m.grupo === 'aprovacao'; })) e.push({ campo: 'membros', aviso: true, msg: S.t('cf.e.semAprov') }); // aviso: pode salvar sem aprovadores (D-45)
      if (!d.membros.some(function (m) { return m.grupo === 'admin'; })) e.push({ campo: 'membros', msg: S.t('cf.e.semAdmin') });
    }
    if (aba === 'parametros') {
      d.parametros.forEach(function (p) {
        var ref = cf.base.parametros.filter(function (x) { return x.id === p.id; })[0], v = Number(p.valor);
        if (!ref || !isFinite(v) || String(p.valor).trim() === '' || v < ref.min || v > ref.max) e.push({ campo: 'par-' + p.id, msg: S.t('cf.e.faixa', { p: S.t('cf.par.' + p.id), a: ref.min, b: ref.max }) });
      });
      d.niveis.forEach(function (n, i) {
        if (!String(n.nome || '').trim()) e.push({ campo: 'niv-nome-' + n.id, msg: S.t('cf.e.nivelNome') });
        var t = Number(n.total), h = Number(n.herdado);
        if (!(t >= 1 && t <= 1000)) e.push({ campo: 'niv-total-' + n.id, msg: S.t('cf.e.nivelTotal', { l: n.nome }) });
        if (!(h >= 0 && h < t) || (i === 0 && h !== 0)) e.push({ campo: 'niv-herdado-' + n.id, msg: S.t('cf.e.nivelHerdado', { l: n.nome }) });
      });
      var gg = cfNivelDe(d.niveis, 'gg'), ga = cfNivelDe(d.niveis, 'ga');
      if (ga && ga.ativo && gg && !gg.ativo) e.push({ campo: 'niv-ativo-ga', msg: S.t('cf.e.salto') });
    }
    if (aba === 'bus') {
      // Sem BU ativa é só aviso: o administrador pode excluir todas e salvar (D-39)
      if (!d.bus.some(function (b) { return b.ativa; })) e.push({ campo: 'bus', aviso: true, msg: S.t('cf.e.semBu') });
      var vistos = {};
      (d.org || []).forEach(function (u) { vistos[String(u.nome || '').trim().toLowerCase()] = 1; });
      d.bus.forEach(function (b, i) {
        var k = String(b.sigla || '').trim().toLowerCase();
        if (!k) e.push({ campo: 'bu-nome-' + i, msg: S.t('cf.e.buNome') });
        else if (vistos[k]) e.push({ campo: 'bu-nome-' + i, msg: S.t('cf.e.buDup', { b: b.sigla }) });
        vistos[k] = 1;
        if (!String(b.pais || '').trim()) e.push({ campo: 'bu-pais-' + i, msg: S.t('cf.e.buPais') });
      });
    }
    return e;
  }
  function cfNivelDe(lista, id) { return lista.filter(function (n) { return n.id === id; })[0]; }
  function cfCarregar(fresco, silencioso) {
    if (cf.base && fresco !== true) {
      if (fresco !== 'sil') return Promise.resolve(cfRender());
      if (CF_ABAS.concat(['parametros']).some(cfAlterada)) return Promise.resolve(); // há edição sem salvar: não sobrescreve
      cfRender();
    }
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch('api/configuracao' + (fresco ? '?fresco=1' : ''), { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (r.status === 401 || r.status === 403 || r.status === 404) { var e = new Error('acesso'); e.tipo = 'acesso'; throw e; }
        if (r.status === 429) { var l = new Error('limite'); l.tipo = 'limite'; throw l; }
        if (!r.ok) { var g = new Error('http ' + r.status); g.tipo = 'geral'; throw g; }
        return r.json();
      })
      .then(function (j) {
        cf.base = j; cf.orig = cfPartes(j); cf.edit = cfCopia(cf.orig); cf.erros = [];
        cf.ciclos = (j.ciclos || [{ ano: j.ciclo.ano, nome: j.ciclo.nome, aberto: true }, { ano: j.ciclo.ano - 1, nome: 'AIP ' + (j.ciclo.ano - 1), aberto: false }]).map(function (c) { return { ano: c.ano, nome: c.nome, aberto: !!c.aberto }; }); cf.ver = j.ciclo.ano;
        if (fresco === true && !silencioso) toast(S.t('t01.atualizada'));
        cfRender();
      })
      .catch(function (err) {
        if (fresco === 'sil' && cf.base) return;
        if (!err.tipo && err.name !== 'AbortError' && !(err instanceof TypeError && /fetch/i.test(err.message))) console.error('[aip-goals] configuracao:', err);
        var tipo = err.tipo || (err.name === 'AbortError' ? 'tempo' : 'rede');
        if (tipo === 'acesso') return cfEstado('acesso');
        $('cfErroTxt').textContent = S.t({ tempo: 'est.erroTempo', limite: 'est.erroLimite', rede: 'est.erroRede' }[tipo] || 'est.erroGeral');
        cfEstado('erro');
      })
      .then(function () { clearTimeout(timer); });
  }
  function cfRender() {
    if (!cf.base || cf.renderizando) return; // evita redesenho aninhado (o campo em edição perde o foco ao ser trocado)
    cf.renderizando = true;
    try { cfRenderInterno(); } finally { cf.renderizando = false; }
  }
  function cfRenderInterno() {
    cfEstado('ok');
    var cv = cfCicloVer();
    var temAberto = cf.ciclos.some(function (c) { return c.aberto; });
    var htmlAbas = CF_ABAS.map(function (a) {
      var alt = cfAlterada(a), err = alt && cfBloq(a).length;
      return '<button type="button" role="tab" id="cfTab-' + a + '" aria-selected="' + (a === cf.aba) + '" aria-pressed="' + (a === cf.aba) + '" data-aba="' + a + '">' +
        esc(S.t('cf.aba.' + a)) + (alt ? '<span class="cf-tab-marca' + (err ? ' is-err' : '') + '" title="' + esc(S.t(err ? 'cf.marcaErro' : 'cf.marcaAlt')) + '"></span>' : '') + '</button>';
    }).join('');
    // Só troca os botões das abas se mudaram: trocá-los no meio de um clique (campo perdendo o foco) engolia o clique na aba
    if ($('cfAbas').getAttribute('data-aba-atual') === cf.aba && $('cfAbas').children.length === CF_ABAS.length) cfMarcarAbas();
    else { $('cfAbas').innerHTML = htmlAbas; $('cfAbas').setAttribute('data-aba-atual', cf.aba); }
    $('cfAbaTit').textContent = S.t('cf.aba.' + cf.aba);
    $('cfAbaSub').textContent = S.t('cf.sub.' + cf.aba);
    var foco = document.activeElement && document.activeElement.id, ae = document.activeElement, ini = null, fim = null;
    try { if (ae && (ae.type === 'text' || ae.type === 'search')) { ini = ae.selectionStart; fim = ae.selectionEnd; } } catch (e0) {}
    $('cfConteudo').innerHTML = ({ ciclo: cfHtmlCiclo, bus: cfHtmlBus, grupos: cfHtmlGrupos, niveis: cfHtmlNiveis, metas: cfHtmlMetas, parametros: cfHtmlParametros, excecoes: cfHtmlExcecoes })[cf.aba]();
    // Mantém foco e cursor do campo em edição: texto e busca voltam à mesma posição; número (que não aceita posição) vai ao fim, para digitar da esquerda para a direita
    if (foco && $(foco) && $('cfConteudo').contains($(foco))) {
      var el = $(foco); el.focus();
      try {
        if (el.type === 'text' || el.type === 'search') { var n = el.value.length; el.setSelectionRange(ini == null ? n : Math.min(ini, n), fim == null ? n : Math.min(fim, n)); }
        else if (el.type === 'number') { var v = el.value; el.type = 'text'; el.setSelectionRange(v.length, v.length); el.type = 'number'; }
      } catch (e1) {}
    }
    cfRenderRodape();
  }
  function cfErroDe(campo) { var x = cf.erros.filter(function (e) { return e.campo === campo; })[0]; return x ? x.msg : ''; }
  function cfCicloVer() { return cf.ciclos.filter(function (c) { return c.ano === cf.ver; })[0] || cf.ciclos[0] || { ano: cf.ver, nome: '', aberto: true }; }
  function cfAnoIso(iso, dy) { return iso ? String(Number(iso.slice(0, 4)) + dy) + iso.slice(4) : iso; }
  // Início efetivo de uma etapa: a data informada ou, por padrão, o fim da etapa anterior
  function cfMinMax() { var h = new Date().getFullYear(); return ' min="' + h + '-01-01" max="' + (h + 1) + '-12-31"'; }
  function cfIniEtapa(et, i) { return et[i].inicio || (i > 0 ? et[i - 1].fim : null); }
  function cfHtmlCiclo() {
    var cv = cfCicloVer(), fechado = !cv.aberto, dy = cv.ano - cf.base.ciclo.ano;
    var d = cf.edit.ciclo;
    // Ciclo fechado: só consulta (dados de exemplo derivados do ciclo carregado); janelas desativadas
    if (fechado) d = { ano: cv.ano, nome: cv.nome, texto: d.texto, etapas: d.etapas.map(function (e) { return Object.assign({}, e, { inicio: cfAnoIso(e.inicio, dy), fim: cfAnoIso(e.fim, dy) }); }) };
    var dis = fechado ? ' disabled' : '', et = d.etapas;
    cf.erros = cfValidar('ciclo');
    // Etapa atual calculada pelas datas (muda na hora em que as datas mudam)
    var hojeIso = new Date().toISOString().slice(0, 10), atual = null;
    if (!fechado) et.forEach(function (e, i) { var a = cfIniEtapa(et, i); if (!atual && a && e.fim && hojeIso >= a && hojeIso <= e.fim) atual = e.id; });
    var jan = et.map(function (e, i) {
      var ini = cfIniEtapa(et, i), padrao = i > 0 && !e.inicio;
      var dur = ini && e.fim && e.fim > ini ? diasUteisEntreIso(ini, e.fim) : null;
      var erroF = cfErroDe('fim' + i), erroI = cfErroDe('ini' + i), erroN = cfErroDe('etnome' + i), erroA = cfErroDe('atv' + i), ultima = i === et.length - 1;
      // Combo da atividade (D-75): Cascade, Proposal, cada nível de aprovação cadastrado ou nenhuma
      var nivs = (cf.edit.niveis || {}).niveis || [], chave = cfAtvChave(e);
      var opts = [['cascata', S.t('cf.atv.cascata')], ['proposta', S.t('cf.atv.proposta')]].concat(nivs.map(function (n) { return ['nivel:' + n.no, S.t('cf.atv.nivel', { n: n.no, a: n.nome || '' }) + (n.ativo === false ? ' · ' + S.t('cf.atv.off') : '')]; })).concat([['nenhuma', S.t('cf.atv.nenhuma')]]);
      if (e.atividade === 'nivel' && !nivs.some(function (n) { return n.no === Number(e.nivel); })) opts.splice(2, 0, [chave, S.t('cf.atv.nivel', { n: e.nivel, a: '?' })]);
      var atvSel = '<label class="cf-jan-atv"><span>' + esc(S.t('cf.atv')) + '</span><select class="cf-in" data-cf="atv" data-i="' + i + '" id="cfAtv' + i + '"' + dis + (erroA ? ' aria-invalid="true"' : '') + '>' +
        opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === chave ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
      return '<li class="cf-jan' + (e.id === atual ? ' is-atual' : '') + ((erroF || erroI || erroN || erroA) ? ' is-err' : '') + '">' +
        '<span class="cf-jan-n" aria-hidden="true">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<div class="cf-jan-corpo"><div class="cf-jan-nomes"><p class="cf-jan-tit">' + esc(etNome(e)) + '</p>' +
          (e.id === atual ? '<span class="cf-jan-atual">' + esc(S.t('ab.atual')) + '</span>' : '') +
          (!fechado ? '<button type="button" class="dash-acao cf-jan-edit" data-et-edit="' + i + '" aria-haspopup="dialog" title="' + esc(S.t('cf.etEditar', { n: i + 1 })) + '" aria-label="' + esc(S.t('cf.etEditar', { n: i + 1 })) + '">' + ico('i-pen') + '</button>' : '') +
          (!fechado && ultima && !e.fixa ? '<button type="button" class="dash-acao cf-rem cf-jan-rem" data-et-rem="' + i + '" title="' + esc(S.t('cf.remEtapa', { n: i + 1 })) + '" aria-label="' + esc(S.t('cf.remEtapa', { n: i + 1 })) + '">' + ico('i-x') + '</button>' : '') + '</div>' +
        '<div class="cf-jan-datas">' +
          // De e até são um par (o período da etapa): ficam juntos, e a
          // Atividade — que é outra coisa — entra depois de um respiro maior
          '<div class="cf-jan-par">' +
            '<label><span>' + esc(S.t('cf.de')) + '</span><input type="date" class="cf-in' + (padrao ? ' is-padrao' : '') + '" data-cf="ini" data-i="' + i + '" id="cfIni' + i + '" value="' + esc(ini || '') + '"' + cfMinMax() + dis + (erroI ? ' aria-invalid="true"' : '') + (padrao ? ' title="' + esc(S.t('cf.iniPadrao')) + '"' : '') + '></label>' +
            '<label><span>' + esc(S.t('cf.ate')) + '</span><input type="date" class="cf-in" data-cf="fim" data-i="' + i + '" id="cfFim' + i + '" value="' + esc(e.fim || '') + '"' + cfMinMax() + dis + (erroF ? ' aria-invalid="true"' : '') + '></label>' +
          '</div>' +
          atvSel +
          '<span class="cf-jan-dur">' + (dur != null ? esc(S.t(dur === 1 ? 'cf.du1' : 'cf.du', { n: dur })) : '') + '</span>' +
        '</div>' + ((erroF || erroI || erroN || erroA) ? '<p class="cf-erro">' + esc(erroI || erroF || erroN || erroA) + '</p>' : '') + '</div></li>';
    }).join('');
    // Resumo da jornada no cartão de identificação: liga os dois cartões
    var iniJ = cfIniEtapa(et, 0), fimJ = et[et.length - 1].fim;
    var resumo = iniJ && fimJ && fimJ > iniJ ? S.t('cf.jornadaResumo', { a: dataCurta(iniJ), b: dataCurta(fimJ), n: diasUteisEntreIso(iniJ, fimJ) }) + (atual ? ' · ' + S.t('cf.etapaAtualN', { e: etNome(et.filter(function (x) { return x.id === atual; })[0]) }) : '') : S.t('cf.jornadaVazia');
    var temAberto = cf.ciclos.some(function (c) { return c.aberto; });
    var acoes = (cv.aberto
        ? '<button type="button" class="btn btn-sec cf-btn-fechar" id="cfFechar">' + ico('i-lock') + esc(S.t('cf.fechar')) + '</button>'
        : '<button type="button" class="btn btn-sec" id="cfReabrir"' + (temAberto ? ' disabled' : '') + '>' + esc(S.t('cf.reabrir')) + '</button>') +
      '<button type="button" class="btn' + (temAberto ? ' btn-sec' : '') + '" id="cfNovo"' + (temAberto ? ' disabled' : '') + '>+ ' + esc(S.t('cf.novoCiclo')) + '</button>';
    var eNome = cfErroDe('nome');
    return '<div class="cf-grid2">' +
      '<div class="cf-card"><h4 class="cf-card-tit">' + esc(S.t('cf.ident')) + '</h4>' +
        '<div class="cf-ciclo-barra">' +
          '<label class="cf-campo"><span class="cf-rot">' + esc(S.t('cf.cicloSel')) + '</span><select class="cf-in" id="cfAnoSel">' + cf.ciclos.slice().sort(function (a, b) { return b.ano - a.ano; }).map(function (c) { return '<option value="' + c.ano + '"' + (c.ano === cf.ver ? ' selected' : '') + '>' + esc(c.nome) + ' · ' + esc(S.t(c.aberto ? 'cf.aberto' : 'cf.fechado')) + '</option>'; }).join('') + '</select></label>' +
          '<span class="cf-situ' + (fechado ? ' is-fechado' : '') + '">' + esc(S.t(fechado ? 'cf.fechado' : 'cf.aberto')) + '</span>' +
          '<div class="cf-ciclo-acoes">' + acoes + '</div>' +
          (temAberto ? '<p class="cf-ajuda cf-ciclo-dica">' + ico('i-alert') + esc(S.t('cf.soUmAberto')) + '</p>' : '') +
        '</div>' +
        '<p class="cf-jornada">' + ico('i-history') + '<span>' + esc(resumo) + '</span></p>' +
        '<div class="cf-campos">' +
        '<label class="cf-campo cf-largo"><span class="cf-rot">' + esc(S.t('cf.nome')) + ' <b class="gc-obrig">*</b></span><input class="cf-in" id="cfNome" data-cf="nome" value="' + esc(d.nome) + '" maxlength="40"' + dis + (eNome ? ' aria-invalid="true"' : '') + '>' + (eNome ? '<span class="cf-erro">' + esc(eNome) + '</span>' : '') + '</label>' +
      '</div></div>' +
      '<div class="cf-card' + (fechado ? ' is-desativado' : '') + '"' + (fechado ? ' aria-disabled="true"' : '') + '><h4 class="cf-card-tit">' + esc(S.t('cf.janelasDe', { c: d.nome || cv.nome })) + '</h4><p class="cf-ajuda">' + esc(S.t(fechado ? 'cf.janelasFechado' : 'cf.janelasAjuda')) + '</p><ol class="cf-janelas">' + jan + '</ol>' + (fechado || et.length >= 8 ? '' : '<button type="button" class="btn btn-sec cf-add-etapa" id="cfEtAdd">' + ico('i-pen') + esc(S.t('cf.novaEtapa')) + '</button>') + '</div>' +
    '</div>';
  }
  // Exceptions and Considerations: o administrador escreve o texto, marca os sites e adiciona; cada site pode ter o seu texto
  // (ex.: um para os do Brasil, outro para os do Canadá e outro para International Refineries). A BU não edita; o olho mostra se aparece.
  // Exceções (D-62): por nível (CEO, COO, Business Unit e abaixo da BU), texto padrão da unidade e, se quiser, texto próprio por meta
  function cfExcNiveis() { var ns = []; Object.keys(cf.edit.excecoes.bus).forEach(function (k) { var n = Number(cf.edit.excecoes.bus[k].nivel || 4); if (ns.indexOf(n) < 0) ns.push(n); }); return ns.sort(function (a, b) { return a - b; }); }
  function cfExcNivelNome(n) { return n === 2 ? 'CEO' : n === 3 ? 'COO' : n === 4 ? 'Business Unit' : ((cfNivel('n' + n) || {}).nome || S.t('cf.un.nivelN', { n: n })); }
  function cfExcUnidades(n) {
    var ex = cf.edit.excecoes;
    if (n === 4) return cfBusAtivas().filter(function (b) { return ex.bus[b.sigla]; }).map(function (b) { return { sigla: b.sigla, pais: b.pais }; });
    return Object.keys(ex.bus).filter(function (k) { return Number(ex.bus[k].nivel || 4) === n; }).sort().map(function (k) { return { sigla: k, pais: '' }; });
  }
  function cfExcCards() { return cf.edit.excecoes.cards || []; }
  function cfHtmlExcecoes() {
    var ex = cf.edit.excecoes, niveis = cfExcNiveis();
    if (niveis.indexOf(cf.excNivel) < 0) cf.excNivel = niveis.indexOf(4) >= 0 ? 4 : niveis[0];
    var bus = cfExcUnidades(cf.excNivel), sel = cf.excSel = cf.excSel || {}, modo = cf.excModo || 'todas', mSel = cf.excMetas = cf.excMetas || {};
    cf.erros = cfValidar('excecoes');
    // Texto padrão: "Adicionar" só vale para unidades sem texto (quem já tem muda pelo lápis); por meta, qualquer unidade
    var temTxt = function (sg) { return !!String((ex.bus[sg] || {}).texto || '').trim(); };
    if (modo === 'todas') bus.forEach(function (b) { if (temTxt(b.sigla)) delete sel[b.sigla]; });
    var livres = modo === 'todas' ? bus.filter(function (b) { return !temTxt(b.sigla); }) : bus;
    var todos = livres.length && livres.every(function (b) { return sel[b.sigla]; });
    var segNiv = niveis.length > 1 ? '<div class="seg cf-niveis cf-exc-niveis" role="group" aria-label="' + esc(S.t('cf.excNivelAria')) + '">' + niveis.map(function (n) {
      return '<button type="button" data-exc-nivel="' + n + '" aria-pressed="' + (n === cf.excNivel) + '">' + esc(cfExcNivelNome(n)) + '</button>';
    }).join('<span class="cf-niv-seta" aria-hidden="true">›</span>') + '</div>' : '';
    var grupos = bus.map(function (b) { var t = modo === 'todas' && temTxt(b.sigla); return '<label class="cf-exc-bu' + (t ? ' is-off' : '') + '"' + (t ? ' title="' + esc(S.t('cf.excJaTem')) + '"' : '') + '><input type="checkbox" data-exc-sel="' + esc(b.sigla) + '"' + (sel[b.sigla] ? ' checked' : '') + (t ? ' disabled' : '') + '> ' + esc(b.sigla) + '</label>'; }).join('') +
      '<button type="button" class="cf-link" id="cfExcTodos">' + esc(S.t(todos ? 'cf.excNenhum' : 'cf.excTodos')) + '</button>';
    // Metas das unidades marcadas (D-63): uma lista vertical única, uma meta por linha (número e título), sem separar por unidade;
    // só as metas que ainda têm alguma unidade sem exceção própria (as que já têm saem daqui e são achadas na busca abaixo)
    var marcadas = bus.filter(function (b) { return sel[b.sigla]; });
    var semTxt = function (k) { return !String(k.texto || '').trim(); };
    var porMeta = {};
    cfExcCards().forEach(function (k) { if (!sel[k.sigla] || !semTxt(k)) return; var m = porMeta[k.numero] = porMeta[k.numero] || { numero: k.numero, titulo: k.titulo, uns: [] }; m.uns.push(k.sigla); });
    var listaMetas = Object.keys(porMeta).map(function (n) { return porMeta[n]; }).sort(function (a, b) { return a.numero - b.numero; });
    var todasM = listaMetas.length && listaMetas.every(function (m) { return mSel[m.numero]; });
    var gruposMetas = listaMetas.length ? '<div class="cf-exc-mcab"><span>' + esc(S.t('cf.excMetasN', { n: listaMetas.length })) + '</span><button type="button" class="cf-link" id="cfExcMetasTodas">' + esc(S.t(todasM ? 'cf.excNenhum' : 'cf.excTodos')) + '</button></div>' +
      '<ul class="cf-exc-mlista">' + listaMetas.map(function (m) {
        return '<li><label><input type="checkbox" data-exc-meta="' + m.numero + '"' + (mSel[m.numero] ? ' checked' : '') + '><span class="cf-exc-n">' + esc(String(m.numero).padStart(2, '0')) + '</span><span class="cf-exc-mtit">' + esc(m.titulo) + '</span>' +
          (marcadas.length > 1 ? '<small class="cf-exc-muns">' + esc(m.uns.length === marcadas.length ? S.t('cf.excEmTodas') : m.uns.join(', ')) + '</small>' : '') + '</label></li>';
      }).join('') + '</ul>' : '<p class="cf-mudo">' + esc(S.t('cf.excUnTodasComTexto')) + '</p>';
    var modoHtml = '<div class="cf-exc-modo" role="radiogroup" aria-label="' + esc(S.t('cf.excAplicarA')) + '"><span class="cf-rot">' + esc(S.t('cf.excAplicarA')) + '</span>' +
      ['todas', 'metas'].map(function (v) { return '<label><input type="radio" name="cfExcModo" value="' + v + '"' + (modo === v ? ' checked' : '') + '> ' + esc(S.t(v === 'todas' ? 'cf.excTodasMetas' : 'cf.excSoMetas')) + '</label>'; }).join('') + '</div>' +
      (modo === 'metas' ? '<div class="cf-exc-metas" role="group" aria-label="' + esc(S.t('cf.excSoMetas')) + '">' + (marcadas.length ? gruposMetas : '<p class="cf-mudo">' + esc(S.t('cf.excMarqueUn')) + '</p>') + '</div>' : '');
    // Busca na lista em uso: unidade, número ou título da meta (as metas com texto próprio saem da seleção acima e são editadas aqui)
    var qb = String(cf.excBusca || '').trim().toLowerCase(), casa = function (t) { return !qb || String(t).toLowerCase().indexOf(qb) >= 0; };
    var linhas = bus.map(function (b) {
      var v = ex.bus[b.sigla] || { texto: '', ver: true }, tem = !!String(v.texto || '').trim();
      var proprias = cfExcCards().filter(function (k) { return k.sigla === b.sigla && String(k.texto || '').trim(); });
      var unCasa = casa(b.sigla);
      if (qb && !unCasa) proprias = proprias.filter(function (k) { return casa(String(k.numero).padStart(2, '0') + ' ' + k.titulo + ' ' + k.texto); });
      if (qb && !unCasa && !proprias.length) return '';
      // Abre e fecha as metas com texto próprio da unidade (fechado por padrão; na busca, aberto)
      var aberto = !!qb || !!(cf.excAberto || {})[b.sigla];
      var tog = proprias.length ? '<button type="button" class="cf-exc-tog" data-exc-tog="' + esc(b.sigla) + '" aria-expanded="' + aberto + '" title="' + esc(S.t(aberto ? 'cf.excFechar' : 'cf.excAbrir')) + '" aria-label="' + esc(S.t(aberto ? 'cf.excFechar' : 'cf.excAbrir') + ' · ' + b.sigla) + '">' + ico('i-chev') + '</button>' : '<span class="cf-exc-tog-vazio"></span>';
      return '<tr><th scope="row" class="cf-bu"><span class="cf-exc-un">' + tog + '<span><span class="cf-bu-nome">' + esc(b.sigla) + '</span><small class="cf-bu-antes">' + esc(b.pais ? cfEscopoNome(b.pais) : '') + '</small>' +
          (proprias.length ? '<small class="cf-exc-qtd">' + esc(S.t(proprias.length === 1 ? 'cf.excMetas1' : 'cf.excMetasProprias', { n: proprias.length })) + '</small>' : '') + '</span></span></th>' +
        '<td>' + (tem ? '<p class="cf-exc-txt">' + esc(v.texto) + '</p>' : '<span class="cf-mudo">' + esc(S.t('cf.excSem')) + '</span>') + '</td>' +
        '<td class="m3-acao"><span class="cf-acoes-bu">' + (!tem ? '' :
        '<button type="button" class="dash-acao" data-exc-editar="' + esc(b.sigla) + '" title="' + esc(S.t('cf.editar')) + '" aria-label="' + esc(S.t('cf.excEditarBu', { b: b.sigla })) + '">' + ico('i-pen') + '</button>' +
        ('<button type="button" class="dash-acao cf-excluir" data-exc-limpar="' + esc(b.sigla) + '" title="' + esc(S.t('cf.excRemover')) + '" aria-label="' + esc(S.t('cf.excRemover') + ' · ' + b.sigla) + '">' + ico('i-x') + '</button>')) + '</span></td></tr>' +
        // Metas com texto próprio, logo abaixo da unidade (quando aberta)
        (aberto ? proprias : []).map(function (k) {
          var rot = String(k.numero).padStart(2, '0') + ' · ' + k.titulo;
          return '<tr class="cf-exc-meta-linha"><th scope="row" class="cf-bu"><span class="cf-exc-meta-nome">↳ ' + esc(rot) + '</span></th><td><p class="cf-exc-txt">' + esc(k.texto) + '</p></td>' +
            '<td class="m3-acao"><span class="cf-acoes-bu"><button type="button" class="dash-acao" data-exc-card-editar="' + k.id + '" title="' + esc(S.t('cf.editar')) + '" aria-label="' + esc(S.t('cf.excEditarMeta', { b: b.sigla, n: rot })) + '">' + ico('i-pen') + '</button>' +
            '<button type="button" class="dash-acao cf-excluir" data-exc-card-limpar="' + k.id + '" title="' + esc(S.t('cf.excRemover')) + '" aria-label="' + esc(S.t('cf.excRemover') + ' · ' + b.sigla + ' · ' + rot) + '">' + ico('i-x') + '</button></span></td></tr>';
        }).join('');
    }).join('');
    return '<div class="cf-card"><h4 class="cf-card-tit">' + esc(S.t('cf.excTit')) + '</h4><p class="cf-ajuda">' + esc(S.t('cf.excAjuda')) + '</p>' + segNiv +
        '<textarea class="cf-in" id="cfExcTexto" data-cf="exc-texto" rows="3" maxlength="2000" placeholder="' + esc(S.t('cf.excPh')) + '" aria-label="' + esc(S.t('cf.excTit')) + '">' + esc(cf.excTexto || '') + '</textarea>' +
        '<div class="cf-exc-sites" role="group" aria-label="' + esc(S.t('cf.excSites')) + '">' + grupos + '</div>' + modoHtml +
        '<button type="button" class="btn cf-add-meta" id="cfExcAdicionar" disabled>' + ico('i-pen') + esc(S.t('cf.excAdicionar')) + '</button></div>' +
      '<div class="cf-exc-uso-cab"><h4 class="cf-card-tit cf-sub-tit">' + esc(S.t('cf.excPorBu')) + '</h4>' +
        '<input class="cf-in cf-busca cf-exc-busca" id="cfExcBusca" type="search" placeholder="' + esc(S.t('cf.excBuscaPh')) + '" value="' + esc(cf.excBusca || '') + '" aria-label="' + esc(S.t('cf.excBuscaPh')) + '"></div>' +
      '<div class="p2-tabela-wrap"><table class="p2-tabela cf-tabela cf-tab-exc"><caption class="sr-only">' + esc(S.t('cf.excPorBu')) + '</caption><thead><tr><th scope="col">' + esc(S.t('cf.excSite')) + '</th><th scope="col">' + esc(S.t('cf.excEmUso')) + '</th><th scope="col"><span class="sr-only">' + esc(S.t('col.acao')) + '</span></th></tr></thead><tbody>' + (linhas || '<tr><td colspan="3" class="cf-mudo">' + esc(S.t('cf.excBuscaVazia')) + '</td></tr>') + '</tbody></table></div>' +
      (cf.erros.length ? '<p class="cf-erro">' + esc(cf.erros[0].msg) + '</p>' : '') + '<p class="cf-ajuda">' + ico('i-pen') + esc(S.t('cf.excBuNoCard')) + '</p>';
  }
  function cfExcBotao() { var b = $('cfExcAdicionar'); if (b) b.disabled = !String(cf.excTexto || '').trim() || !Object.keys(cf.excSel || {}).some(function (k) { return cf.excSel[k]; }) || ((cf.excModo || 'todas') === 'metas' && !Object.keys(cf.excMetas || {}).some(function (k) { return cf.excMetas[k]; })); }
  function diasUteisEntreIso(a, b) {
    var d = dataDe(a), f = dataDe(b), n = 0;
    while (d < f) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) n++; }
    return n;
  }
  function cfHtmlBus() {
    cf.erros = cfValidar('bus');
    var mem = cf.edit.grupos.membros, metasBu = cf.edit.metas.metasNivel.bu || [], somas = {}, nBu = cfNivel('bu');
    cfSomas('bu').forEach(function (x) { somas[x.id] = x.soma; });
    var paises = []; cf.edit.bus.bus.forEach(function (b) { if (b.pais && paises.indexOf(b.pais) < 0) paises.push(b.pais); });
    var dl = '<datalist id="cfPaises">' + paises.map(function (p) { return '<option value="' + esc(p) + '">'; }).join('') + '</datalist>';
    // Mesmo padrão da estrutura (D-42): uma tabela só, BUs ordenadas por escopo e nome, com a coluna Escopo
    var ordemBu = cf.edit.bus.bus.map(function (b, i) { return { b: b, i: i }; }).sort(function (x, y) { return cfRankUn(x.b.sigla, x.b.pais) - cfRankUn(y.b.sigla, y.b.pais) || String(x.b.sigla).localeCompare(String(y.b.sigla)); });
    var linhas = [ordemBu].map(function (lista) {
      return lista.map(function (x) {
        var b = x.b, i = x.i, s = somas[b.sigla], editando = false;
        var nC = mem.filter(function (m) { return m.grupo === 'contribuidor' && m.bu === b.sigla; }).length;
        var nM = metasBu.filter(function (m) { return Number(m.pesos[b.sigla]) > 0; }).length;
        var eN = cfErroDe('bu-nome-' + i), eP = cfErroDe('bu-pais-' + i);
        var nome = editando ? '<input class="cf-in cf-bu-in" id="cfBuNome' + i + '" data-cf-bu="' + i + '" data-campo="sigla" value="' + esc(b.sigla) + '" maxlength="40"' + (eN ? ' aria-invalid="true"' : '') + ' aria-label="' + esc(S.t('cf.buNome')) + '">'
          : '<span class="cf-un-nivel">' + esc(cfNivelNome(4)) + '</span><span class="cf-bu-nome">' + esc(b.sigla) + '</span>' + (!b.origem ? '<span class="cf-nova">' + esc(S.t('cf.nova')) + '</span>' : '') + (b.origem && b.origem !== b.sigla ? '<small class="cf-bu-antes">' + esc(S.t('cf.antes', { b: b.origem })) + '</small>' : '');
        var podeExcluir = !(b.cardsSubmetidos > 0);
        var acoes = editando
          ? '<button type="button" class="btn cf-mini" data-bu-ok="' + i + '">' + esc(S.t('cf.ok')) + '</button>'
          : '<button type="button" class="dash-acao" data-bu-editar="' + i + '" title="' + esc(S.t('cf.editar')) + '" aria-label="' + esc(S.t('cf.editarBu', { b: b.sigla })) + '">' + ico('i-pen') + '</button>' +
            '<button type="button" class="dash-acao cf-excluir" data-bu-excluir="' + i + '"' + (podeExcluir ? '' : ' disabled') + ' title="' + esc(podeExcluir ? S.t('cf.excluir') : S.t('cf.naoExclui', { n: b.cardsSubmetidos })) + '" aria-label="' + esc(S.t('cf.excluirBu', { b: b.sigla })) + '">' + ico('i-x') + '</button>';
        var dir = (b.area || b.responsavel) ? '<span class="cf-area-resp">' + esc(b.responsavel || '—') + (b.area ? '<small>' + esc(b.area) + '</small>' : '') + '</span>' : '<span class="cf-mudo">—</span>';
        return '<tr' + (b.ativa ? '' : ' class="is-inativa"') + '><th scope="row" class="cf-bu">' + nome + ((eN || eP) ? '<span class="cf-erro">' + esc(eN || eP) + '</span>' : '') + '</th><td>' + esc(b.pais ? cfEscopoNome(b.pais) : '—') + '</td><td>' + dir + '</td>' +
          '<td class="m3-centro"><button type="button" class="cf-link" data-ir-grupo="contribuidor" data-bu="' + esc(b.sigla) + '">' + nC + '</button></td>' +
          '<td class="m3-centro">' + nM + '</td>' +
          '<td class="m3-centro">' + (b.ativa ? cfPillSoma(s, Number(nBu.total)) : '<span class="cf-mudo">—</span>') + '</td>' +
          '<td class="m3-centro">' + (b.cardsSubmetidos || 0) + '</td>' +
          '<td class="m3-centro"><button type="button" class="switch" role="switch" aria-checked="' + b.ativa + '" data-cf-ativa="' + i + '" aria-label="' + esc(S.t('cf.ativaAria', { b: b.sigla, c: cf.edit.ciclo.nome })) + '"><span class="switch-track"><span class="switch-thumb"></span></span><span class="switch-label">' + esc(S.t(b.ativa ? 'cf.ativa' : 'cf.inativa')) + '</span></button></td>' +
          '<td class="m3-acao"><span class="cf-acoes-bu">' + acoes + '</span></td></tr>';
      }).join('');
    }).join('');
    // Estrutura (D-40): Presidente › CEO › COO (e níveis acima das BUs), em ordem de nível
    var org = cf.edit.bus.org.slice().sort(function (a, b) { return a.nivel - b.nivel; });
    var temFilha = function (u) { return cfTodasUn().some(function (x) { return x.pai != null && String(x.pai) === cfChaveUn(u); }); };
    var traco = '<td class="m3-centro"><span class="cf-mudo">—</span></td>';
    // CEO, COO e níveis abaixo da BU (D-64): mesmas colunas das BUs; o Presidente não tem Goal Card (traços)
    var colunasOrg = function (u) {
      if (Number(u.nivel) < 2 || !cfNivel(u.nivel === 2 ? 'ceo' : u.nivel === 3 ? 'coo' : 'n' + u.nivel)) return traco + traco + traco + traco + traco;
      var idN = u.nivel === 2 ? 'ceo' : u.nivel === 3 ? 'coo' : 'n' + u.nivel, key = u.nivel === 2 ? 'CEO' : u.nivel === 3 ? 'COO' : u.nome;
      var nC = mem.filter(function (m) { return m.grupo === 'contribuidor' && m.bu === u.nome; }).length;
      var nM = (cf.edit.metas.metasNivel[idN] || []).filter(function (m) { return Number(m.pesos[key]) > 0; }).length;
      var sm = cfSomas(idN).filter(function (x) { return x.id === key; })[0];
      return '<td class="m3-centro"><button type="button" class="cf-link" data-ir-grupo="contribuidor" data-bu="' + esc(u.nome) + '">' + nC + '</button></td>' +
        '<td class="m3-centro">' + nM + '</td>' +
        '<td class="m3-centro">' + (sm ? cfPillSoma(sm.soma, sm.total) : '<span class="cf-mudo">—</span>') + '</td>' +
        '<td class="m3-centro">' + (u.cardsSubmetidos || 0) + '</td>' +
        '<td class="m3-centro"><button type="button" class="switch" role="switch" aria-checked="' + !!u.noCiclo + '" data-cf-org-ativa="' + esc(cfChaveUn(u)) + '" aria-label="' + esc(S.t('cf.ativaAria', { b: u.nome, c: cf.edit.ciclo.nome })) + '"><span class="switch-track"><span class="switch-thumb"></span></span><span class="switch-label">' + esc(S.t(u.noCiclo ? 'cf.ativa' : 'cf.inativa')) + '</span></button></td>';
    };
    var estrutura = org.map(function (u) {
      var k = cfChaveUn(u), fx = temFilha(u);
      return '<tr class="cf-un-org"><th scope="row" class="cf-bu"><span class="cf-un-nivel">' + esc(cfNivelNome(u.nivel)) + '</span><span class="cf-bu-nome">' + esc(u.nome) + '</span>' + (u.id == null ? '<span class="cf-nova">' + esc(S.t('cf.nova')) + '</span>' : '') + '</th>' +
        '<td>' + esc(u.escopo ? cfEscopoNome(u.escopo) : '—') + '</td>' +
        '<td>' + ((u.area || u.responsavel) ? '<span class="cf-area-resp">' + esc(u.responsavel || '—') + (u.area ? '<small>' + esc(u.area) + '</small>' : '') + '</span>' : '<span class="cf-mudo">—</span>') + '</td>' +
        colunasOrg(u) +
        '<td class="m3-acao"><span class="cf-acoes-bu"><button type="button" class="dash-acao" data-un-editar="' + esc(k) + '" title="' + esc(S.t('cf.editar')) + '" aria-label="' + esc(S.t('cf.editarBu', { b: u.nome })) + '">' + ico('i-pen') + '</button>' +
        '<button type="button" class="dash-acao cf-excluir" data-un-excluir="' + esc(k) + '"' + (fx ? ' disabled' : '') + ' title="' + esc(S.t(fx ? 'cf.un.temFilha' : 'cf.excluir')) + '" aria-label="' + esc(S.t('cf.excluirBu', { b: u.nome })) + '">' + ico('i-x') + '</button></span></td></tr>';
    }).join('');
    return '<div class="cf-barra-bu"><p class="cf-ajuda">' + ico('i-target') + esc(S.t('cf.busCiclo', { c: cf.edit.ciclo.nome })) + '</p>' +
        '<button type="button" class="btn" id="cfNovaBu">' + esc(S.t('cf.novaBu')) + '</button></div>' + dl +
      '<div class="p2-tabela-wrap"><table class="p2-tabela cf-tabela cf-tab-bus"><caption class="sr-only">' + esc(S.t('cf.aba.bus')) + '</caption><thead><tr>' +
      '<th scope="col">' + esc(S.t('cf.un.unidade')) + '</th><th scope="col">' + esc(S.t('cf.un.escopo')) + '</th><th scope="col">' + esc(S.t('cf.un.areaResp')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.g.contribuidor')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.r.metas')) + '</th>' +
      '<th scope="col" class="m3-centro">' + esc(S.t('cf.pontos')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.cardsSub')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.noCicloN', { c: cf.edit.ciclo.nome })) + '</th><th scope="col"><span class="sr-only">' + esc(S.t('col.acao')) + '</span></th></tr></thead><tbody>' + estrutura + linhas + '</tbody></table></div>' +
      '<p class="cf-ajuda">' + esc(S.t('cf.busAjuda')) + '</p>' + (cf.erros.length ? '<p class="cf-erro">' + esc(cf.erros[0].msg) + '</p>' : '');
  }
  // Unidades com Goal Card (D-64): CEO, COO e níveis abaixo da BU que estão no ciclo, e as BUs; usadas nos pontos focais
  function cfUnsCard() {
    var est = (cf.edit.bus.org || []).filter(function (u) { return Number(u.nivel) >= 2 && u.noCiclo; }).sort(function (a, b) { return a.nivel - b.nivel; })
      .map(function (u) { return { sigla: u.nome, pais: u.escopo || '' }; });
    return est.concat(cf.edit.bus.bus);
  }
  function cfPillSoma(s, total) {
    return s === total ? '<span class="cf-soma is-ok">' + ico('i-st-aprovado') + esc(fpts(s)) + '</span>'
      : '<span class="cf-soma is-pend">' + esc(S.t('cf.somaDe', { s: fpts(s), t: S.fmt(total, 0) })) + '</span>';
  }
  // ── Níveis de aprovação do ciclo (D-53) ──
  var CF_UN_GRUPOS = [[2], [3], [4], [5, 6, 7, 8, 9]]; // CEO · COO · BU · abaixo da BU (o Presidente não passa por aprovação)
  function cfNvTemUn(n, g) { return !n.unidades || g.every(function (x) { return n.unidades.indexOf(x) >= 0; }); }
  function cfNvQtdAprov(n) { return cf.edit.grupos.membros.filter(function (m) { return m.grupo === 'aprovacao' && Number(m.nivel) === Number(n.no); }).length; }
  function cfHtmlNiveis() {
    cf.erros = cfValidar('niveis');
    var nvs = cf.edit.niveis.niveis;
    var linhas = nvs.map(function (n, i) {
      var eNome = cfErroDe('nv-nome-' + i), eUn = cfErroDe('nv-un-' + i), ultimo = i === nvs.length - 1, usado = (n.aguardando || 0) + (n.decisoes || 0) > 0, qa = cfNvQtdAprov(n);
      var un = CF_UN_GRUPOS.map(function (g, k) { return '<label class="cf-nv-un"><input type="checkbox" data-nv-un="' + i + '" data-g="' + k + '"' + (cfNvTemUn(n, g) ? ' checked' : '') + '> ' + esc(S.t('cf.niv.un' + (k + 1))) + '</label>'; }).join('');
      return '<tr' + (n.ativo ? '' : ' class="is-inativa"') + '><td class="cf-niv-n"><span class="cf-jan-n">' + n.no + '</span></td>' +
        '<td><input class="cf-in" id="cfNvNome' + i + '" data-nv-nome="' + i + '" value="' + esc(n.nome) + '" maxlength="100" placeholder="' + esc(S.t('cf.niv.areaPh')) + '"' + (eNome ? ' aria-invalid="true"' : '') + ' aria-label="' + esc(S.t('cf.niv.area') + ' · ' + S.t('cf.niv.nivelN', { n: n.no })) + '"></td>' +
        '<td' + (eUn ? ' class="is-erro"' : '') + '><div class="cf-nv-uns">' + un + '</div></td>' +
        '<td class="m3-centro">' + qa + '</td>' +
        '<td class="m3-centro">' + (n.aguardando || 0) + '</td>' +
        '<td class="m3-centro"><button type="button" class="switch" role="switch" aria-checked="' + n.ativo + '" data-nv-ativo="' + i + '" aria-label="' + esc(S.t('cf.niv.ativoAria', { n: n.no })) + '"><span class="switch-track"><span class="switch-thumb"></span></span><span class="switch-label">' + esc(S.t(n.ativo ? 'cf.ativa' : 'cf.inativo')) + '</span></button></td>' +
        '<td class="m3-acao">' + (ultimo && nvs.length > 1 ? '<button type="button" class="dash-acao cf-rem" data-nv-rem="' + i + '"' + (usado ? ' disabled' : '') + ' title="' + esc(usado ? S.t('cf.niv.emUso') : S.t('cf.niv.rem', { n: n.no })) + '" aria-label="' + esc(S.t('cf.niv.rem', { n: n.no })) + '">' + ico('i-x') + '</button>' : '') + '</td></tr>';
    }).join('');
    var erros = cf.erros.filter(function (x) { return !x.aviso; });
    return '<div class="cf-card"><h4 class="cf-card-tit">' + ico('i-sliders') + esc(S.t('cf.niv.tit')) + '</h4><p class="cf-ajuda">' + esc(S.t('cf.niv.ajuda')) + '</p>' +
      '<div class="p2-tabela-wrap"><table class="p2-tabela cf-tabela cf-tab-nv"><caption class="sr-only">' + esc(S.t('cf.aba.niveis')) + '</caption><thead><tr><th scope="col">' + esc(S.t('cf.niv.codigo')) + '</th><th scope="col">' + esc(S.t('cf.niv.area')) + '</th><th scope="col">' + esc(S.t('cf.niv.un')) + '</th>' +
      '<th scope="col" class="m3-centro">' + esc(S.t('cf.niv.aprov')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.niv.aguard')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.niv.situacao')) + '</th><th scope="col"><span class="sr-only">' + esc(S.t('col.acao')) + '</span></th></tr></thead><tbody>' + linhas + '</tbody></table></div>' +
      '<button type="button" class="btn btn-sec cf-add-meta" id="cfNvAdd">' + ico('i-pen') + esc(S.t('cf.niv.novo')) + '</button>' +
      (erros.length ? '<p class="cf-erro">' + esc(erros.map(function (x) { return x.msg; }).join(' ')) + '</p>' : '') + '</div>';
  }
  function cfHtmlGrupos() {
    cf.erros = cfValidar('grupos');
    var mem = cf.edit.grupos.membros, bus = cfUnsCard();
    var cont = { todos: mem.length }; CF_GRUPOS.forEach(function (g) { cont[g] = mem.filter(function (m) { return m.grupo === g; }).length; });
    var q = cf.busca.trim().toLowerCase();
    var lista = mem.map(function (m, i) { return { m: m, i: i }; }).filter(function (x) {
      return (cf.grupo === 'todos' || x.m.grupo === cf.grupo) && (!cf.bu || x.m.bu === cf.bu) &&
        (!q || (x.m.nome + ' ' + x.m.matricula + ' ' + x.m.email).toLowerCase().indexOf(q) >= 0);
    });
    var ordem = { aprovacao: 0, admin: 1, contribuidor: 2 };
    lista.sort(function (a, b) { return ordem[a.m.grupo] - ordem[b.m.grupo] || String(a.m.bu || '').localeCompare(String(b.m.bu || '')) || a.m.nome.localeCompare(b.m.nome); });
    var segs = ['todos'].concat(CF_GRUPOS).map(function (g) {
      return '<button type="button" aria-pressed="' + (cf.grupo === g) + '" data-cf-grupo="' + g + '">' + esc(S.t('cf.g.' + g)) + ' <span class="cf-cont">' + cont[g] + '</span></button>';
    }).join('');
    var opBu = '<option value="">' + esc(S.t('cf.todasBus')) + '</option>' + bus.map(function (b) { return '<option' + (cf.bu === b.sigla ? ' selected' : '') + '>' + esc(b.sigla) + '</option>'; }).join('');
    // Seções no padrão dos Aprovadores do Kaizen: Aprovação, Administração e uma seção por BU (pontos focais e consulta)
    var secs = [];
    // Aprovação: uma seção por nível do ciclo (mostra o nível vazio quando não há filtro); admin logo depois
    var nvs = cf.edit.niveis.niveis, mostraVazio = !q && !cf.bu && (cf.grupo === 'todos' || cf.grupo === 'aprovacao');
    nvs.forEach(function (n) {
      var it = lista.filter(function (x) { return x.m.grupo === 'aprovacao' && Number(x.m.nivel) === Number(n.no); });
      if (it.length || mostraVazio) secs.push({ tit: S.t('cf.niv.nivelN', { n: n.no }) + ' · ' + (n.nome || '—'), it: it, vazio: true });
    });
    var sem = lista.filter(function (x) { return x.m.grupo === 'aprovacao' && !nvs.some(function (n) { return Number(n.no) === Number(x.m.nivel); }); });
    if (sem.length) secs.push({ tit: S.t('cf.g.aprovacao'), it: sem });
    var ad = lista.filter(function (x) { return x.m.grupo === 'admin'; }); if (ad.length) secs.push({ tit: S.t('cf.g.admin'), it: ad });
    bus.forEach(function (b) { var it = lista.filter(function (x) { return x.m.bu === b.sigla && x.m.grupo === 'contribuidor'; }); if (it.length) secs.push({ tit: b.sigla, sub: cfEscopoNome(b.pais), it: it, porBu: true }); });
    var card = function (x, porBu) {
      var m = x.m;
      return '<div class="cf-usr"><span class="cf-usr-ini" aria-hidden="true">' + esc(iniciais(m.nome)) + '</span><span class="cf-usr-txt"><b>' + esc(m.nome) + '</b><small>' + esc(m.email) + '</small>' +
        '<small class="cf-usr-cargo">' + esc(m.cargo || m.matricula) + '</small>' + (m.grupo === 'aprovacao' ? '<span class="cf-chip cf-g-aprovacao">' + esc(m.bu || S.t('cf.todasBus')) + '</span>' : '') + (porBu ? '<span class="cf-chip cf-g-' + m.grupo + '">' + esc(S.t('cf.g1.' + m.grupo)) + '</span>' : '') + '</span>' +
        '<button type="button" class="dash-acao cf-rem" data-cf-rem="' + x.i + '" aria-label="' + esc(S.t('cf.remover', { n: m.nome, g: S.t('cf.g1.' + m.grupo) })) + '" title="' + esc(S.t('cf.removerCurto')) + '">' + ico('i-x') + '</button></div>';
    };
    var grade = secs.map(function (sc) {
      return '<section class="cf-gr-sec"><header class="cf-gr-cab"><h4>' + esc(sc.tit) + (sc.sub ? ' <small>' + esc(sc.sub) + '</small>' : '') + '</h4><span class="cf-gr-cont">' + esc(S.t(sc.it.length === 1 ? 'cf.n1Usuario' : 'cf.nUsuarios', { n: sc.it.length })) + '</span></header>' +
        '<div class="cf-gr-cards">' + (sc.it.length ? sc.it.map(function (x) { return card(x, sc.porBu); }).join('') : '<p class="cf-vazio">' + esc(S.t('cf.niv.semAprov')) + '</p>') + '</div></section>';
    }).join('') || '<p class="cf-vazio">' + esc(S.t('cf.semPessoas')) + '</p>';
    return '<div class="cf-filtros"><div class="seg" role="group" aria-label="' + esc(S.t('cf.grupo')) + '">' + segs + '</div>' +
        '<select class="cf-in cf-sel-bu" id="cfFiltroBu" aria-label="Business Unit">' + opBu + '</select>' +
        '<input class="cf-in cf-busca" id="cfBusca" type="search" placeholder="' + esc(S.t('cf.buscaPh')) + '" value="' + esc(cf.busca) + '" aria-label="' + esc(S.t('cf.buscaPh')) + '">' +
        '<button type="button" class="btn btn-sec cf-novo-usr" id="cfNovoUsr">' + ico('i-pen') + esc(S.t('cf.novoUsuario')) + '</button></div>' +
      '<div class="cf-gr-grade">' + grade + '</div>' +
      (cf.erros.length ? '<p class="cf-erro">' + esc(cf.erros.map(function (e) { return e.msg; }).join(' ')) + '</p>' : '');
  }
  function iniciais(n) { var p = String(n).split(/\s+/); return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
  function cfHtmlMetas() {
    cf.erros = cfValidar('metas');
    // Metas e pesos: só CEO, COO e BU (GG e GA saem desta aba)
    var ativos = cfNiveisAtivos().filter(function (n) { return n.id !== 'gg' && n.id !== 'ga'; });
    if (!ativos.some(function (n) { return n.id === cf.nivel; })) cf.nivel = 'bu';
    var nv = cfNivel(cf.nivel), idx = CF_NIVEIS.indexOf(cf.nivel), acima = cfNivel(CF_NIVEIS[idx - 1]);
    // GG e GA mostram as unidades de uma BU (GG) ou de uma GG (GA): seletor da unidade-mãe
    var pais = cf.nivel === 'gg' ? cfUnidades('bu') : cf.nivel === 'ga' ? cfUnidades('gg') : null;
    if (pais && !pais.some(function (p) { return p.id === cf.pai; })) cf.pai = pais.length ? pais[0].id : '';
    var unids = cfUnidades(cf.nivel).filter(function (u) { return !pais || u.pai === cf.pai; });
    var somas = {}; cfSomas(cf.nivel).forEach(function (x) { somas[x.id] = x; });
    var pendNivel = {}; cf.erros.forEach(function (e) { if (e.nivel) pendNivel[e.nivel] = (pendNivel[e.nivel] || 0) + 1; });
    // + adiciona o próximo nível da estrutura (unidades de nível 5 a 9); × retira o último nível adicionado (D-43)
    var ultimo = ativos[ativos.length - 1], nUlt = /^n[5-9]$/.test(ultimo.id) ? Number(ultimo.id.slice(1)) : 4, prox = nUlt + 1;
    var temProx = prox <= 9 && cf.edit.bus.org.some(function (u) { return Number(u.nivel) === prox; });
    var seg = '<div class="cf-niveis-wrap"><div class="seg cf-niveis" role="group" aria-label="' + esc(S.t('cf.nivelAria')) + '">' + ativos.map(function (n) {
      return '<button type="button" data-cf-nivel="' + n.id + '" aria-pressed="' + (n.id === cf.nivel) + '">' + esc(n.nome) + (pendNivel[n.id] ? ' <span class="cf-cont is-err">' + pendNivel[n.id] + '</span>' : '') + '</button>';
    }).join('<span class="cf-niv-seta" aria-hidden="true">›</span>') + '</div>' +
      (/^n[5-9]$/.test(ultimo.id) ? '<button type="button" class="dash-acao cf-niv-rem" data-cf-niv-rem="' + ultimo.id + '" title="' + esc(S.t('cf.nivRem', { l: ultimo.nome })) + '" aria-label="' + esc(S.t('cf.nivRem', { l: ultimo.nome })) + '">' + ico('i-x') + '</button>' : '') +
      '<button type="button" class="dash-acao cf-niv-add" data-cf-niv-add="' + prox + '"' + (temProx ? '' : ' disabled') + ' title="' + esc(temProx ? S.t('cf.nivAdd', { n: prox }) : S.t('cf.nivSem', { n: prox })) + '" aria-label="' + esc(S.t('cf.nivAdd', { n: prox })) + '"><span aria-hidden="true">+</span></button></div>';
    var selPai = pais ? '<label class="cf-campo cf-pai"><span class="cf-rot">' + esc(S.t(cf.nivel === 'gg' ? 'cf.paiBu' : 'cf.paiGg')) + '</span><select class="cf-in" id="cfPai">' +
      pais.map(function (p) { var pend = cfSomas(cf.nivel).some(function (x) { return x.pai === p.id && x.soma !== x.total; }); return '<option value="' + esc(p.id) + '"' + (p.id === cf.pai ? ' selected' : '') + '>' + esc(p.nome) + (pend ? ' ⚠' : '') + '</option>'; }).join('') + '</select></label>' : '';
    var lista = cf.edit.metas.metasNivel[cf.nivel] || [];
    var cab = '<tr><th scope="col" class="num">#</th><th scope="col">' + esc(S.t('col.meta')) + '</th><th scope="col">' + esc(S.t('cf.tipo')) + '</th><th scope="col">' + esc(S.t('gc.polaridade')) + '</th>' +
      unids.map(function (u) { return '<th scope="col" class="m3-centro cf-col-bu">' + esc(u.nome) + '</th>'; }).join('') + '<th scope="col"><span class="sr-only">' + esc(S.t('col.acao')) + '</span></th></tr>';
    var herdado = Number(nv.herdado || 0);
    // A linha herdada fica sempre na tela (mesmo zerada) em todo nível abaixo do topo
    var linhaHerd = acima ? '<tr class="cf-linha-coo"><td class="num">0</td><td><span class="m3-meta-tit">' + esc(S.t('cf.resultadoDe', { l: acima ? acima.nome : '' })) + '</span><span class="m3-meta-tipo">' + ico('i-pen') + esc(S.t('cf.herdadoEdit')) + '</span></td>' +
      '<td>' + esc(S.t('m3.tipo.formula')) + '</td><td>↑ ' + esc(S.t('gc.pol.maior')) + '</td>' + unids.map(function (u, k) { return '<td class="m3-centro"><input class="cf-in cf-peso" type="number" min="0" max="' + (Number(nv.total) - 1) + '" id="cfHerM' + k + '" data-cf-niv="' + cf.edit.parametros.niveis.indexOf(nv) + '" data-campo="herdado" value="' + esc(herdado) + '" aria-label="' + esc(S.t('cf.herdadoEdit') + ' · ' + u.nome) + '"></td>'; }).join('') + '<td></td></tr>' : '';
    var linhas = lista.map(function (m, i) {
      var eT = cfErroDe('titulo-' + cf.nivel + '-' + i);
      return '<tr><td class="num">' + esc(m.numero) + '</td>' +
        '<td><input class="cf-in cf-tit" data-cf-meta="' + i + '" data-campo="titulo" id="cfTit' + cf.nivel + i + '" value="' + esc(m.titulo) + '" maxlength="80"' + (eT ? ' aria-invalid="true"' : '') + ' aria-label="' + esc(S.t('cf.tituloAria', { n: m.numero })) + '">' + '</td>' +
        '<td><select class="cf-in cf-mini-sel" data-cf-meta="' + i + '" data-campo="tipo" id="cfTipo' + cf.nivel + i + '" aria-label="' + esc(S.t('cf.tipo')) + '">' + ['formula', 'marcos'].map(function (t) { return '<option value="' + t + '"' + (m.tipo === t ? ' selected' : '') + '>' + esc(S.t('m3.tipo.' + t)) + '</option>'; }).join('') + '</select></td>' +
        '<td><select class="cf-in cf-mini-sel" data-cf-meta="' + i + '" data-campo="polaridade" id="cfPol' + cf.nivel + i + '" aria-label="' + esc(S.t('gc.polaridade')) + '">' + ['maior', 'menor'].map(function (p) { return '<option value="' + p + '"' + (m.polaridade === p ? ' selected' : '') + '>' + (p === 'maior' ? '↑ ' : '↓ ') + esc(S.t('gc.pol.' + p)) + '</option>'; }).join('') + '</select></td>' +
        unids.map(function (u) {
          var v = m.pesos[u.id];
          return '<td class="m3-centro"><input class="cf-in cf-peso" type="number" min="0" max="' + nv.total + '" step="0.01" inputmode="decimal" data-cf-meta="' + i + '" data-campo="peso" data-un="' + esc(u.id) + '" id="cfP' + cf.nivel + i + '-' + esc(u.id.replace(/\W/g, '')) + '" value="' + (v == null || v === 0 ? '' : esc(v)) + '" placeholder="0" aria-label="' + esc(S.t('cf.pesoAria', { n: m.numero, b: u.nome })) + '"></td>';
        }).join('') +
        '<td class="m3-acao"><button type="button" class="dash-acao cf-rem" data-cf-meta-rem="' + i + '" title="' + esc(S.t('cf.remMeta')) + '" aria-label="' + esc(S.t('cf.remMetaAria', { n: m.numero })) + '">' + ico('i-x') + '</button></td></tr>';
    }).join('');
    var rod = '<tr class="cf-total"><td></td><th scope="row" colspan="3">' + esc(S.t('cf.totalUn', { t: S.fmt(Number(nv.total), 0) })) + '</th>' + unids.map(function (u) { return '<td class="m3-centro" data-tot-un="' + esc(u.id) + '">' + cfPillSoma(somas[u.id] ? somas[u.id].soma : herdado, Number(nv.total)) + '</td>'; }).join('') + '<td></td></tr>';
    var pend = cf.erros.filter(function (e) { return e.campo.indexOf('soma-') === 0; });
    return '<div class="cf-metas-topo">' + seg + selPai + '</div>' +
      '<p class="cf-ajuda cf-metas-ajuda">' + ico('i-target') + esc(herdado ? S.t('cf.metasAjudaN', { l: nv.nome, t: S.fmt(Number(nv.total), 0), h: S.fmt(herdado, 0), a: acima ? acima.nome : '' }) : S.t('cf.metasAjudaTopo', { l: nv.nome, t: S.fmt(Number(nv.total), 0) })) + '</p>' +
      '<div class="p2-tabela-wrap"><table class="p2-tabela cf-tabela cf-tab-metas"><caption class="sr-only">' + esc(S.t('cf.aba.metas') + ' · ' + nv.nome) + '</caption><thead>' + cab + '</thead><tbody>' + linhaHerd + linhas + '</tbody><tfoot>' + rod + '</tfoot></table></div>' +
      '<button type="button" class="btn btn-sec cf-add-meta" id="cfAddMeta">' + ico('i-pen') + esc(S.t('cf.addMeta', { l: nv.nome })) + '</button>' +
      (pend.length ? '<p class="cf-aviso" role="status">' + ico('i-alert') + esc(S.t('cf.rn16N', { n: pend.length })) + ' <span>' + esc(pend.slice(0, 3).map(function (e) { return e.msg; }).join(' ')) + '</span></p>' : '');
  }
  function cfHtmlParametros() {
    cf.erros = cfValidar('parametros');
    var niveis = cf.edit.parametros.niveis;
    var linhas = niveis.map(function (n, i) {
      var acima = niveis[i - 1], eNo = cfErroDe('niv-nome-' + n.id), eT = cfErroDe('niv-total-' + n.id), eH = cfErroDe('niv-herdado-' + n.id);
      var nUn = n.id === 'bu' ? cfBusAtivas().length : cf.edit.metas.unidades.filter(function (u) { return u.nivel === n.id; }).length;
      return '<tr' + (n.ativo ? '' : ' class="is-inativa"') + '><td class="cf-niv-n"><span class="cf-jan-n">' + (i + 1) + '</span></td>' +
        '<td><input class="cf-in" id="cfNivNome' + i + '" data-cf-niv="' + i + '" data-campo="nome" value="' + esc(n.nome) + '" maxlength="40"' + (eNo ? ' aria-invalid="true"' : '') + ' aria-label="' + esc(S.t('cf.nivelNomeAria', { n: i + 1 })) + '"></td>' +
        '<td class="m3-centro">' + nUn + '</td>' +
        '<td class="m3-centro"><input class="cf-in cf-peso" type="number" min="1" max="1000" id="cfNivTot' + i + '" data-cf-niv="' + i + '" data-campo="total" value="' + esc(n.total) + '"' + (eT ? ' aria-invalid="true"' : '') + ' aria-label="' + esc(S.t('cf.nivelTotalAria', { l: n.nome })) + '"></td>' +
        '<td class="m3-centro">' + (i === 0 ? '<span class="cf-mudo">—</span>' : '<input class="cf-in cf-peso" type="number" min="0" max="' + (Number(n.total) - 1) + '" id="cfNivHer' + i + '" data-cf-niv="' + i + '" data-campo="herdado" value="' + esc(n.herdado) + '"' + (eH ? ' aria-invalid="true"' : '') + ' aria-label="' + esc(S.t('cf.nivelHerdadoAria', { l: n.nome, a: acima.nome })) + '">') + '</td>' +
        '<td class="m3-centro cf-livre">' + esc(S.fmt(Number(n.total) - Number(n.herdado || 0), 0)) + '</td>' +
        '<td class="m3-centro"><div class="cf-obrig"><div class="seg" role="group" aria-label="' + esc(S.t('cf.noDesdob') + ': ' + n.nome) + '">' +
          '<button type="button" data-cf-niv-obrig="' + i + '" data-v="1" aria-pressed="' + !!n.fixo + '">' + esc(S.t('cf.obrigatorio')) + '</button>' +
          '<button type="button" data-cf-niv-obrig="' + i + '" data-v="0" aria-pressed="' + !n.fixo + '">' + esc(S.t('cf.opcional')) + '</button></div>' +
          (n.fixo ? '' : '<button type="button" class="switch" role="switch" aria-checked="' + n.ativo + '" data-cf-niv-ativo="' + i + '" aria-label="' + esc(S.t('cf.nivelAtivoAria', { l: n.nome })) + '"><span class="switch-track"><span class="switch-thumb"></span></span><span class="switch-label">' + esc(S.t(n.ativo ? 'cf.ativa' : 'cf.inativo')) + '</span></button>') + '</div></td></tr>';
    }).join('');
    var erroNiv = cf.erros.filter(function (e) { return e.campo.indexOf('niv-') === 0; });
    return '<div class="cf-card"><h4 class="cf-card-tit">' + ico('i-sliders') + esc(S.t('cf.niveisTit')) + '</h4><p class="cf-ajuda">' + esc(S.t('cf.niveisAjuda')) + '</p>' +
        '<div class="p2-tabela-wrap"><table class="p2-tabela cf-tabela cf-tab-niveis"><caption class="sr-only">' + esc(S.t('cf.niveisTit')) + '</caption><thead><tr><th scope="col">#</th><th scope="col">' + esc(S.t('cf.nivel')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.unidades')) + '</th>' +
        '<th scope="col" class="m3-centro">' + esc(S.t('cf.totalPts')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.herdadoPts')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.livrePts')) + '</th><th scope="col" class="m3-centro">' + esc(S.t('cf.noDesdob')) + '</th></tr></thead><tbody>' + linhas + '</tbody></table></div>' +
        (erroNiv.length ? '<p class="cf-erro">' + esc(erroNiv.map(function (e) { return e.msg; }).join(' ')) + '</p>' : '') + '</div>';
  }
  // Abas a gravar: as alteradas e, se níveis ou BUs mudaram, também Metas e pesos (a soma por unidade depende deles)
  function cfAbasGravar() {
    // O herdado editado em Metas e pesos é gravado em parametros (aba descontinuada, mas ainda gravável)
    var alt = CF_ABAS.concat(['parametros']).filter(cfAlterada);
    if ((alt.indexOf('parametros') >= 0 || alt.indexOf('bus') >= 0) && alt.indexOf('metas') < 0) alt.push('metas');
    // Ordem de gravação: as BUs primeiro (pesos, exceções e pontos focais dependem delas), depois os pontos herdados
    var ordem = ['bus', 'parametros', 'ciclo', 'niveis', 'metas', 'excecoes', 'grupos'];
    return alt.sort(function (a, b) { return ordem.indexOf(a) - ordem.indexOf(b); });
  }
  function cfRenderRodape() {
    var alt = cfAbasGravar(), comErro = alt.filter(function (a) { return cfBloq(a).length; });
    var st = $('cfStatus');
    st.classList.toggle('is-alt', alt.length > 0); st.classList.toggle('is-err', comErro.length > 0);
    st.innerHTML = !alt.length ? ico('i-st-aprovado') + esc(S.t('cf.tudoSalvo'))
      : comErro.length ? ico('i-alert') + esc(S.t('cf.pendente', { a: comErro.map(function (a) { return S.t('cf.aba.' + a); }).join(', ') })) + ' <span>' + esc(cfBloq(comErro[0])[0].msg) + '</span>'
      : ico('i-pen') + esc(S.t('cf.naoSalvas', { a: alt.map(function (a) { return S.t('cf.aba.' + a); }).join(', ') }));
    $('cfRodape').classList.toggle('is-alt', alt.length > 0); $('cfRodape').querySelector('.cf-rodape-acoes').hidden = false;
    $('cfDescartar').disabled = !alt.length || cf.salvando;
    $('cfSalvar').disabled = !alt.length || comErro.length > 0 || cf.salvando;
    $('cfSalvar').textContent = S.t(cf.salvando ? 'cf.salvando' : 'cf.salvar');
  }
  function cfIrAba(a) { if (CF_ABAS.indexOf(a) < 0) return; cf.aba = a; cfGravarAba(); cfRender(); var t = $('cfTab-' + a); if (t) t.focus(); }
  // Edições: um único ouvinte por tipo, no contêiner da aba
  $('cfAbas').addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (b) cfIrAba(b.getAttribute('data-aba')); });
  $('cfAbas').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var i = CF_ABAS.indexOf(cf.aba) + (e.key === 'ArrowRight' ? 1 : -1);
    cfIrAba(CF_ABAS[(i + CF_ABAS.length) % CF_ABAS.length]); e.preventDefault();
  });
  // Redesenha ao sair do campo de data; se o foco vai para outro campo de data (ex.: o ícone do calendário), espera: redesenhar ali perdia o 1º clique
  $('cfConteudo').addEventListener('focusout', function (e) { if (cf.pesoPendente && e.target.matches && e.target.matches('[data-campo="peso"]')) { cf.pesoPendente = false; var rel = e.relatedTarget && e.relatedTarget.id; cfRender(); if (rel && $(rel)) $(rel).focus(); } });
  // Total de cada coluna de peso, sem redesenhar a tabela (o campo em edição mantém o que foi digitado)
  function cfAtualizarTotaisPeso() {
    cfSomas(cf.nivel).forEach(function (x) {
      document.querySelectorAll('#cfConteudo .cf-total td[data-tot-un]').forEach(function (td) { if (td.getAttribute('data-tot-un') === x.id) td.innerHTML = cfPillSoma(x.soma, x.total); });
    });
  }
  $('cfConteudo').addEventListener('focusout', function (e) { if (cf.dataPendente && e.target.type === 'date' && !(e.relatedTarget && e.relatedTarget.type === 'date')) { cf.dataPendente = false; cfRender(); } });
  $('cfConteudo').addEventListener('input', function (e) {
    var t = e.target, d = cf.edit;
    if (t.matches('[data-cf="ano"]')) d.ciclo.ano = t.value === '' ? '' : Number(t.value);
    else if (t.matches('[data-cf="nome"]')) d.ciclo.nome = t.value;
    else if (t.matches('[data-cf="texto"]')) d.ciclo.texto = t.value;
    else if (t.matches('[data-cf="exc-texto"]')) { cf.excTexto = t.value; cfExcBotao(); return; }
    else if (t.matches('[data-cf="ini"]')) d.ciclo.etapas[Number(t.getAttribute('data-i'))].inicio = t.value || null;
    else if (t.matches('[data-cf="fim"]')) {
      var et = d.ciclo.etapas, k = Number(t.getAttribute('data-i')), velho = et[k].fim;
      et[k].fim = t.value || null;
      // a próxima etapa começa no fim desta, a menos que o usuário tenha escolhido outra data
      if (et[k + 1] && et[k + 1].inicio === velho) et[k + 1].inicio = null;
    }
    else if (t.matches('[data-cf-meta]')) {
      var m = d.metas.metasNivel[cf.nivel][Number(t.getAttribute('data-cf-meta'))], campo = t.getAttribute('data-campo');
      if (campo === 'peso') {
        // Digitando um decimal ("6," ou "6."): valor ainda incompleto, espera a próxima tecla
        if (t.validity && t.validity.badInput) return;
        var v = t.value === '' ? 0 : r2(t.value), un = t.getAttribute('data-un'); // até 2 casas decimais
        // Não deixa a soma da unidade passar do total (100 pts): limita ao que ainda cabe; abaixo de 100 continua valendo
        var sm = cfSomas(cf.nivel).filter(function (x) { return x.id === un; })[0];
        if (sm) { var cabe = r2(Math.max(0, sm.total - (sm.soma - (Number(m.pesos[un]) || 0)))); if (v > cabe) { v = cabe; toast(S.t('cf.e.excesso', { t: S.fmt(sm.total, 0), c: fpts(cabe) }), true); } }
        if (v) m.pesos[t.getAttribute('data-un')] = v; else delete m.pesos[t.getAttribute('data-un')]; }
      else m[campo] = t.value;
    } else if (t.matches('[data-cf-niv]')) {
      var nv = d.parametros.niveis[Number(t.getAttribute('data-cf-niv'))], cn = t.getAttribute('data-campo');
      nv[cn] = cn === 'nome' ? t.value : (t.value === '' ? '' : Number(t.value));
    } else if (t.matches('[data-cf-bu]')) {
      cfRenomearBu(Number(t.getAttribute('data-cf-bu')), t.getAttribute('data-campo'), t.value);
      cfRenderRodape(); cfMarcarAbas(); return;
    } else if (t.matches('[data-cf-par]')) d.parametros.parametros[Number(t.getAttribute('data-cf-par'))].valor = t.value === '' ? '' : Number(t.value);
    else if (t.id === 'cfBusca') { cf.busca = t.value; }
    else if (t.id === 'cfAddMat') { cf.novaMat = t.value; return; }
    else return;
    // Data digitada: atualiza só o rodapé e as marcas; o redesenho (resumo, durações, datas padrão) vem ao sair do campo
    if (t.type === 'date') { cf.dataPendente = true; cfRenderRodape(); cfMarcarAbas(); return; }
    // Peso: não redesenha a cada tecla (perderia a vírgula decimal); atualiza o total da coluna e o rodapé, e redesenha ao sair do campo
    if (t.matches('[data-campo="peso"]')) { cf.pesoPendente = true; cfAtualizarTotaisPeso(); cfRenderRodape(); cfMarcarAbas(); return; }
    // Texto livre não redesenha a aba a cada tecla (mantém o cursor); números e datas, sim
    if (t.matches('[data-cf="nome"], [data-cf="texto"], [data-cf="exc-padrao"], [data-campo="titulo"], [data-cf-niv][data-campo="nome"]')) { cfRenderRodape(); cfMarcarAbas(); return; }
    cfRender();
  });
  function cfMarcarAbas() {
    CF_ABAS.forEach(function (a) {
      var b = $('cfTab-' + a); if (!b) return;
      var alt = cfAlterada(a), err = alt && cfBloq(a).length, m = b.querySelector('.cf-tab-marca');
      if (!alt && m) m.remove();
      if (alt) { if (!m) { m = document.createElement('span'); b.appendChild(m); } m.className = 'cf-tab-marca' + (err ? ' is-err' : ''); }
    });
  }
  $('cfConteudo').addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'cfFiltroBu') { cf.bu = t.value; cfRender(); }
    else if (t.getAttribute('data-cf') === 'atv') { var ej = cf.edit.ciclo.etapas[Number(t.getAttribute('data-i'))], vv = t.value.split(':'); ej.atividade = vv[0]; ej.nivel = vv[1] ? Number(vv[1]) : null; cfRender(); }
    else if (t.id === 'cfAddGrupo') { cf.novoGrupo = t.value; cfRender(); }
    else if (t.id === 'cfAddBu') { cf.novaBu = t.value; }
    else if (t.id === 'cfPai') { cf.pai = t.value; cfRender(); }
    else if (t.hasAttribute('data-exc-sel')) { cf.excSel[t.getAttribute('data-exc-sel')] = t.checked; if ((cf.excModo || 'todas') === 'metas') cfRender(); else cfExcBotao(); }
    else if (t.name === 'cfExcModo') { cf.excModo = t.value; cf.excMetas = {}; cfRender(); cfExcBotao(); }
    else if (t.hasAttribute('data-exc-meta')) { cf.excMetas[t.getAttribute('data-exc-meta')] = t.checked; cfExcBotao(); }
    else if (t.matches('[data-campo="titulo"], [data-cf="nome"], [data-cf="texto"], [data-cf="exc-padrao"], [data-cf-niv][data-campo="nome"]')) setTimeout(cfRender, 0); // depois que o foco chega ao próximo campo (Tab segue a linha)
  });
  $('cfConteudo').addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    var d = cf.edit;
    if (t.hasAttribute('data-cf-org-ativa')) { var uo = d.bus.org.filter(function (x) { return cfChaveUn(x) === t.getAttribute('data-cf-org-ativa'); })[0]; if (uo) { uo.noCiclo = !uo.noCiclo; cfRender(); } }
    else if (t.hasAttribute('data-cf-ativa')) { var b = d.bus.bus[Number(t.getAttribute('data-cf-ativa'))]; b.ativa = !b.ativa; cfRender(); }
    else if (t.hasAttribute('data-cf-grupo')) { cf.grupo = t.getAttribute('data-cf-grupo'); cfRender(); }
    else if (t.hasAttribute('data-ir-grupo')) { cf.grupo = t.getAttribute('data-ir-grupo'); cf.bu = t.getAttribute('data-bu'); cfIrAba('grupos'); }
    else if (t.hasAttribute('data-cf-rem')) {
      var i = Number(t.getAttribute('data-cf-rem')), m = d.grupos.membros[i];
      d.grupos.membros.splice(i, 1); cfRender(); toast(S.t('cf.removido', { n: m.nome }));
    }
    else if (t.hasAttribute('data-cf-nivel')) { cf.nivel = t.getAttribute('data-cf-nivel'); cf.pai = ''; cfRender(); }
    else if (t.hasAttribute('data-cf-niv-add')) {
      var nn = Number(t.getAttribute('data-cf-niv-add')), idn = 'n' + nn;
      if (!cfNivel(idn)) d.parametros.niveis.push({ id: idn, nome: S.t('cf.un.nivelN', { n: nn }), total: 100, herdado: 0, ativo: true, fixo: false });
      else cfNivel(idn).ativo = true;
      if (!d.metas.metasNivel[idn]) d.metas.metasNivel[idn] = [];
      cf.nivel = idn; cfRender(); toast(S.t('cf.nivOk', { n: nn }));
    }
    else if (t.hasAttribute('data-cf-niv-rem')) {
      var ir = t.getAttribute('data-cf-niv-rem'), nvr = cfNivel(ir), nm = (d.metas.metasNivel[ir] || []).length;
      var tirar = function () { d.parametros.niveis = d.parametros.niveis.filter(function (x) { return x.id !== ir; }); delete d.metas.metasNivel[ir]; cf.nivel = 'bu'; cfRender(); };
      if (!nm) { tirar(); return; }
      $('cfDlgTit').textContent = S.t('cf.nivRem', { l: nvr.nome }); $('cfDlgTxt').textContent = S.t('cf.nivRemTxt', { n: nm }); $('cfDlgLista').innerHTML = '';
      $('cfDlgOk').textContent = S.t('cf.nivRemOk'); cf.dlgAcao = function () { $('cfDlg').close(); cf.dlgAcao = null; tirar(); };
      $('cfDlg').showModal(); $('cfDlgCancelar').focus();
    }
    else if (t.hasAttribute('data-cf-niv-obrig')) { var no = d.parametros.niveis[Number(t.getAttribute('data-cf-niv-obrig'))]; no.fixo = t.getAttribute('data-v') === '1'; if (no.fixo) no.ativo = true; cfRender(); }
    else if (t.hasAttribute('data-cf-niv-ativo')) { var nv = d.parametros.niveis[Number(t.getAttribute('data-cf-niv-ativo'))]; nv.ativo = !nv.ativo; cfRender(); }
    else if (t.id === 'cfAddMeta') {
      var lst = d.metas.metasNivel[cf.nivel] = d.metas.metasNivel[cf.nivel] || [];
      var num = lst.reduce(function (mx, m) { return Math.max(mx, Number(m.numero) || 0); }, 0) + 1;
      lst.push({ numero: num, titulo: '', tipo: 'formula', polaridade: 'maior', nova: true, pesos: {} });
      cfRender(); var nt = $('cfTit' + cf.nivel + (lst.length - 1)); if (nt) nt.focus();
    } else if (t.hasAttribute('data-cf-meta-rem')) {
      var lm = d.metas.metasNivel[cf.nivel], im = Number(t.getAttribute('data-cf-meta-rem')), mm = lm[im];
      lm.splice(im, 1); cfRender(); toast(S.t('cf.metaRemovida', { n: mm.numero }));
    } else if (t.id === 'cfNovaBu') { cfUnAbrir(null); }
    else if (t.hasAttribute('data-un-editar')) { cfUnAbrir(cfTodasUn().filter(function (u) { return cfChaveUn(u) === t.getAttribute('data-un-editar'); })[0]); }
    else if (t.hasAttribute('data-un-excluir')) { var ku = t.getAttribute('data-un-excluir'); cf.edit.bus.org = cf.edit.bus.org.filter(function (u) { return cfChaveUn(u) !== ku; }); cfRender(); }
    else if (t.hasAttribute('data-bu-editar')) cfUnAbrir(cf.edit.bus.bus[Number(t.getAttribute('data-bu-editar'))]);
    else if (t.hasAttribute('data-bu-ok')) { cf.buEdit = -1; cfRender(); }
    else if (t.hasAttribute('data-bu-excluir')) cfPedirExclusao(Number(t.getAttribute('data-bu-excluir')));
  });
  // Exceções: busca na lista em uso
  $('cfConteudo').addEventListener('input', function (e) { if (e.target.id === 'cfExcBusca') { cf.excBusca = e.target.value; cfRender(); } });
  // Etapas da jornada (D-55): nome em português e inglês editado em pop-up; nova etapa no fim e retirar só a acrescentada (última)
  var etEdit = -1;
  function etAbrir(i) {
    var x = cf.edit.ciclo.etapas[i]; etEdit = i;
    $('cfEtDlgTit').textContent = S.t('cf.etDlgTit', { n: i + 1 });
    $('cfEtDlgPt').value = x.nome || ''; $('cfEtDlgEn').value = x.nomeEn || ''; $('cfEtDlgErro').textContent = '';
    $('cfEtDlg').showModal(); $('cfEtDlgPt').focus(); $('cfEtDlgPt').select();
  }
  $('cfEtDlgCancelar').addEventListener('click', function () { $('cfEtDlg').close(); });
  $('cfEtDlgOk').addEventListener('click', function () {
    var pt = $('cfEtDlgPt').value.trim(), en = $('cfEtDlgEn').value.trim();
    if (!pt) { $('cfEtDlgErro').textContent = S.t('cf.e.etNome', { n: etEdit + 1 }); $('cfEtDlgPt').focus(); return; }
    var x = cf.edit.ciclo.etapas[etEdit]; x.nome = pt; x.nomeEn = en || pt;
    $('cfEtDlg').close(); cfRender();
  });
  $('cfEtDlg').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('cfEtDlgOk').click(); } });
  $('cfConteudo').addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    var l = cf.edit.ciclo.etapas;
    if (t.id === 'cfEtAdd') {
      var n = l.length + 1; if (n > 8) return;
      l.push({ id: 'e' + n, nome: S.t('cf.etapaN', { n: n }), nomeEn: S.idioma === 'en' ? S.t('cf.etapaN', { n: n }) : 'Stage ' + n, fixa: false, inicio: null, fim: '' });
      cfRender(); etAbrir(l.length - 1);
    } else if (t.hasAttribute('data-et-edit')) etAbrir(Number(t.getAttribute('data-et-edit')));
    else if (t.hasAttribute('data-et-rem')) { l.pop(); cfRender(); toast(S.t('cf.etapaRemovida')); }
  });
  // Níveis de aprovação: nome, unidades, situação, novo e retirar (só o último)
  $('cfConteudo').addEventListener('input', function (e) {
    var t = e.target; if (!t.hasAttribute('data-nv-nome')) return;
    cf.edit.niveis.niveis[Number(t.getAttribute('data-nv-nome'))].nome = t.value; cfMarcarAbas(); cfRenderRodape();
  });
  $('cfConteudo').addEventListener('change', function (e) {
    var t = e.target, l = cf.edit.niveis.niveis;
    if (t.hasAttribute('data-nv-nome')) { setTimeout(cfRender, 0); return; }
    if (!t.hasAttribute('data-nv-un')) return;
    var n = l[Number(t.getAttribute('data-nv-un'))], marc = {};
    CF_UN_GRUPOS.forEach(function (g, k) { marc[k] = k === Number(t.getAttribute('data-g')) ? t.checked : cfNvTemUn(n, g); });
    var us = []; CF_UN_GRUPOS.forEach(function (g, k) { if (marc[k]) us = us.concat(g); });
    n.unidades = us.length === 8 ? null : us; cfRender(); // os quatro tipos marcados = todos (vazio)
  });
  $('cfConteudo').addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    var l = cf.edit.niveis.niveis;
    if (t.id === 'cfNvAdd') { l.push({ no: l.length + 1, nome: '', unidades: null, ativo: true, aguardando: 0, decisoes: 0 }); cfRender(); var f = $('cfNvNome' + (l.length - 1)); if (f) f.focus(); }
    else if (t.hasAttribute('data-nv-ativo')) { var n = l[Number(t.getAttribute('data-nv-ativo'))]; n.ativo = !n.ativo; cfRender(); }
    else if (t.hasAttribute('data-nv-rem') && !t.disabled) {
      var r = l.pop(); cf.edit.grupos.membros = cf.edit.grupos.membros.filter(function (m) { return !(m.grupo === 'aprovacao' && Number(m.nivel) === Number(r.no)); }); cfRender(); toast(S.t('cf.niv.removido', { n: r.no }));
    }
  });
  // ── Unidades organizacionais (D-40): pop-up para nova unidade ou edição; BU = nível 4 ──
  var NIVEIS_UN = ['Presidente', 'CEO', 'COO', 'BU'];
  function cfNivelNome(n) { return NIVEIS_UN[Number(n) - 1] || S.t('cf.un.nivelN', { n: n }); }
  function cfTodasUn() { return cf.edit.bus.org.concat(cf.edit.bus.bus.map(function (b) { b.nome = b.sigla; b.nivel = 4; b.escopo = b.pais; return b; })); }
  function cfChaveUn(u) { return String(u.id != null ? u.id : u.chave); }
  // Escopos fixos (valor gravado em português; texto no idioma da tela)
  var ESCOPOS_UN = ['Corporativo', 'Brasil', 'Canadá', 'JPN', 'Reino Unido'];
  // Ordem de apresentação (D-48): Brasil, Canadá, Reino Unido, Ásia, P&CI e Corporate Affairs
  function cfRankUn(nome, escopo) {
    var n = String(nome || '').toLowerCase(), e = String(escopo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    if (/p&ci|p & ci/.test(n)) return 50; if (/corporate affairs|corp affairs/.test(n)) return 60;
    var sub = ['salobo', 'sossego', 'onca puma', 'ontario', 'vnl'].map(function (k) { return n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').indexOf(k) === 0; }).indexOf(true) + 1; // Brasil: Salobo, Sossego, Onça Puma; Canadá: Ontario, VNL
    return ({ brasil: 1, canada: 2, 'reino unido': 3, uk: 3, asia: 4, jpn: 4, corporativo: 5, corporate: 5 }[e] || 4) * 10 + (sub ? (sub > 3 ? sub - 3 : sub) : 5);
  }
  function cfEscopoNome(x) { var k = 'cf.esc.' + x, t = S.t(k); return t && t !== k ? t : x; }
  function cfUnMdmRotulo(nivel) {
    $('cfUnMdmRot').textContent = S.t('cf.un.mdmRot', { n: nivel });
    $('cfUnMdm').placeholder = S.t('cf.un.mdmPh', { n: nivel });
    $('cfUnNomeAjuda').textContent = S.t('cf.un.nomeAjuda' + Math.min(nivel, 5));
  }
  var unMdmTimer = null, unMdmSeq = 0;
  function cfUnMdmBuscar() {
    clearTimeout(unMdmTimer);
    var nivel = Number($('cfUnNivel').value), q = $('cfUnMdm').value.trim(), seq = ++unMdmSeq;
    var achado = (cf.unMdm || []).filter(function (x) { return x.texto === q; })[0];
    if (achado) { $('cfUnArea').value = achado.area; $('cfUnResp').value = achado.responsavel; return; }
    unMdmTimer = setTimeout(function () {
      fetch('api/hierarquia?nivel=' + nivel + '&q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : { itens: [] }; })
        .then(function (j) { if (seq !== unMdmSeq) return; cf.unMdm = j.itens || []; $('cfUnMdmLista').innerHTML = cf.unMdm.map(function (x) { return '<option value="' + esc(x.texto) + '">'; }).join(''); })
        .catch(function () {});
    }, 250);
  }
  $('cfUnMdm').addEventListener('input', cfUnMdmBuscar);
  function cfUnPais(nivel) {
    var ops = cfTodasUn().filter(function (x) { return Number(x.nivel) === nivel - 1 && x !== cf.unEdit; });
    $('cfUnPai').disabled = nivel === 1;
    $('cfUnPai').innerHTML = nivel === 1 ? '<option value="">—</option>' : '<option value="">' + esc(S.t('cf.un.paiEscolha')) + '</option>' + ops.map(function (x) { return '<option value="' + esc(cfChaveUn(x)) + '">' + esc(x.nome) + '</option>'; }).join('');
    $('cfUnCicloRot').hidden = nivel !== 4;
    cfUnMdmRotulo(nivel);
  }
  function cfUnAbrir(u) {
    cf.unEdit = u || null;
    var nivel = u ? Number(u.nivel) : 4, todos = cfTodasUn(), esc2 = [];
    todos.forEach(function (x) { if (x.escopo && esc2.indexOf(x.escopo) < 0) esc2.push(x.escopo); });
    $('cfBuDlgTit').textContent = S.t(u ? 'cf.un.editar' : 'cf.un.nova'); $('cfBuDlgSub').textContent = S.t('nav.ciclo') + ' ' + cf.edit.ciclo.nome;
    $('cfUnNivel').innerHTML = [1, 2, 3, 4, 5, 6].map(function (n) { return '<option value="' + n + '"' + (n === nivel ? ' selected' : '') + '>' + n + ' · ' + esc(cfNivelNome(n)) + '</option>'; }).join('');
    cfUnPais(nivel);
    $('cfUnPai').value = u && u.pai != null ? String(u.pai) : (function () { var p = todos.filter(function (x) { return Number(x.nivel) === nivel - 1; }); return p.length === 1 ? cfChaveUn(p[0]) : ''; })();
    var escs = ESCOPOS_UN.slice(); esc2.forEach(function (x) { if (escs.indexOf(x) < 0) escs.push(x); });
    $('cfUnEscopo').innerHTML = '<option value="">' + esc(S.t('cf.un.escopoEscolha')) + '</option>' + escs.map(function (x) { return '<option value="' + esc(x) + '">' + esc(cfEscopoNome(x)) + '</option>'; }).join('');
    $('cfUnNome').value = u ? u.nome : ''; $('cfUnEscopo').value = u ? (u.escopo || '') : (nivel === 4 ? '' : 'Corporativo');
    $('cfUnMdm').value = ''; cf.unMdm = []; $('cfUnMdmLista').innerHTML = ''; cfUnMdmBuscar(); $('cfUnArea').value = u ? (u.area || '') : ''; $('cfUnResp').value = u ? (u.responsavel || '') : '';
    $('cfUnCiclo').checked = u ? u.ativa !== false : true; $('cfUnCicloTxt').textContent = S.t('cf.un.participa', { c: cf.edit.ciclo.nome });
    $('cfUnErro').textContent = '';
    $('cfBuDlg').showModal(); (u ? $('cfUnNome') : $('cfUnNivel')).focus();
  }
  $('cfUnNivel').addEventListener('change', function () { cfUnPais(Number(this.value)); $('cfUnMdm').value = ''; cf.unMdm = []; cfUnMdmBuscar(); if (Number(this.value) < 4 && !$('cfUnEscopo').value) $('cfUnEscopo').value = 'Corporativo'; });
  ['cfUnCancelar', 'cfBuFechar'].forEach(function (id) { $(id).addEventListener('click', function () { $('cfBuDlg').close(); }); });
  $('cfUnOk').addEventListener('click', function () {
    var u = cf.unEdit, d = cf.edit.bus, nome = $('cfUnNome').value.trim(), nivel = Number($('cfUnNivel').value), paiK = $('cfUnPai').value, escopo = $('cfUnEscopo').value.trim();
    var erro = !nome ? S.t('cf.e.buNome') : cfTodasUn().some(function (x) { return x !== u && String(x.nome || '').trim().toLowerCase() === nome.toLowerCase(); }) ? S.t('cf.e.buDup', { b: nome })
      : nivel > 1 && !paiK ? S.t('cf.un.ePai') : nivel === 1 && cfTodasUn().some(function (x) { return x !== u && Number(x.nivel) === 1; }) ? S.t('cf.un.eUmPresidente') : !escopo ? S.t('cf.un.eEscopo') : '';
    if (erro) { $('cfUnErro').textContent = erro; return; }
    var pai = nivel === 1 ? null : (/^\d+$/.test(paiK) ? Number(paiK) : paiK);
    if (!u) u = { chave: 'n' + Date.now(), cardsSubmetidos: 0, origem: null };
    var naBu = d.bus.indexOf(u) >= 0;
    if (naBu && u.sigla !== nome) cfRenomearBu(d.bus.indexOf(u), 'sigla', nome);
    u.nome = nome; u.nivel = nivel; u.pai = pai; u.escopo = escopo; u.area = $('cfUnArea').value.trim(); u.responsavel = $('cfUnResp').value.trim();
    if (nivel === 4) {
      u.sigla = nome; u.pais = escopo; u.ativa = $('cfUnCiclo').checked;
      d.org = d.org.filter(function (x) { return x !== u; }); if (!naBu) d.bus.push(u);
    } else {
      if (naBu) d.bus.splice(d.bus.indexOf(u), 1);
      if (d.org.indexOf(u) < 0) d.org.push(u);
    }
    $('cfBuDlg').close(); cfRender(); toast(S.t('cf.un.ok', { u: nome }));
  });
  function cfRenomearBu(i, campo, valor) {
    var b = cf.edit.bus.bus[i];
    if (campo === 'pais' || campo === 'diretor') { b[campo] = valor; return; }
    var antigo = b.sigla; b.sigla = valor;
    (cf.edit.metas.metasNivel.bu || []).forEach(function (m) { if (antigo in m.pesos) { m.pesos[valor] = m.pesos[antigo]; delete m.pesos[antigo]; } });
    cf.edit.grupos.membros.forEach(function (m) { if (m.bu === antigo) m.bu = valor; });
    cf.edit.metas.unidades.forEach(function (u) { if (u.nivel === 'gg' && u.pai === antigo) u.pai = valor; });
  }
  // Excluir: só BU sem Goal Card submetido; confirmação no segundo clique, em diálogo
  function cfPedirExclusao(i) {
    var b = cf.edit.bus.bus[i];
    if (b.cardsSubmetidos > 0) return;
    var gg = cf.edit.metas.unidades.filter(function (u) { return u.nivel === 'gg' && u.pai === b.sigla; });
    var nP = cf.edit.grupos.membros.filter(function (m) { return m.bu === b.sigla; }).length;
    $('cfDlgTit').textContent = S.t('cf.excluirTit', { b: b.sigla });
    $('cfDlgTxt').textContent = S.t('cf.excluirTxt');
    $('cfDlgLista').innerHTML = [S.t('cf.excluirPessoas', { n: nP }), S.t('cf.excluirPesos'), S.t('cf.excluirGg', { n: gg.length })]
      .map(function (t) { return '<li>' + ico('i-x') + esc(t) + '</li>'; }).join('');
    $('cfDlgOk').textContent = S.t('cf.excluirOk');
    cf.dlgAcao = function () {
      var sig = b.sigla, d = cf.edit, ggIds = gg.map(function (u) { return u.id; });
      var gaIds = d.metas.unidades.filter(function (u) { return u.nivel === 'ga' && ggIds.indexOf(u.pai) >= 0; }).map(function (u) { return u.id; });
      d.bus.bus.splice(d.bus.bus.indexOf(b), 1);
      d.grupos.membros = d.grupos.membros.filter(function (m) { return m.bu !== sig; });
      d.metas.unidades = d.metas.unidades.filter(function (u) { return ggIds.indexOf(u.id) < 0 && gaIds.indexOf(u.id) < 0; });
      Object.keys(d.metas.metasNivel).forEach(function (k) { d.metas.metasNivel[k].forEach(function (m) { [sig].concat(ggIds, gaIds).forEach(function (id) { delete m.pesos[id]; }); }); });
      $('cfDlg').close(); cfRender(); toast(S.t('cf.buExcluida', { b: sig }));
    };
    $('cfDlg').showModal(); $('cfDlgCancelar').focus();
  }
  // Popup de cadastro: busca no diretório (MDM) por nome ou e-mail (mín. 2 caracteres), preenche os dados e escolhe grupo e BU
  var usr = { por: 'nome', q: '', p: null, g: 'contribuidor', bu: '', nivel: 1 };
  function cfUsrRender() {
    var bus = cfUnsCard(), q = usr.q.trim().toLowerCase(), precisaBu = usr.g === 'contribuidor';
    if (precisaBu && !usr.bu && bus.length) usr.bu = bus[0].sigla;
    // Sugestões do MDM (CI.KZN_MDM_HIERARQUIA), buscadas no servidor enquanto digita
    var sug = q.length >= 2 && !usr.p ? (usr.sug || []).filter(function (p) { return (usr.por === 'nome' ? p.nome : p.email).toLowerCase().indexOf(q) >= 0 || p.matricula.indexOf(q) === 0; }).slice(0, 8) : [];
    var ro = function (rot, v, larg) { return '<label class="cf-campo' + (larg ? ' cf-largo' : '') + '"><span class="cf-rot">' + esc(rot) + '</span><input class="cf-in" readonly tabindex="-1" value="' + esc(v || '') + '"></label>'; };
    var p = usr.p || {};
    $('cfUsrForm').innerHTML = '<div class="cf-usr-por" role="radiogroup"><span class="cf-rot">' + esc(S.t('cf.buscarPor')) + '</span>' +
        ['nome', 'email'].map(function (k) { return '<label><input type="radio" name="cfUsrPor" value="' + k + '"' + (usr.por === k ? ' checked' : '') + '> ' + esc(S.t(k === 'nome' ? 'cf.porNome' : 'cf.porEmail')) + '</label>'; }).join('') + '</div>' +
      '<label class="cf-campo cf-largo cf-usr-busca"><span class="cf-rot">' + esc(S.t(usr.por === 'nome' ? 'cf.porNome' : 'cf.porEmail')) + '</span><input class="cf-in" id="cfUsrQ" autocomplete="off" placeholder="' + esc(S.t('cf.min2')) + '" value="' + esc(usr.q) + '">' +
        (sug.length ? '<ul class="cf-usr-sug" role="listbox">' + sug.map(function (x) { return '<li role="option" tabindex="0" data-mat="' + esc(x.matricula) + '"><b>' + esc(x.nome) + '</b><small>' + esc(x.email) + ' · ' + esc(x.cargo || '') + '</small></li>'; }).join('') + '</ul>' : '') + '</label>' +
      '<div class="cf-usr-grade">' + ro(S.t('cf.nomeCompleto'), p.nome) + ro(S.t('cf.matricula'), p.matricula) + ro('E-mail', p.email) + ro(S.t('cf.cargo'), p.cargo) + ro(S.t('cf.estado'), p.estado) + ro(S.t('cf.cidade'), p.cidade) +
        '<label class="cf-campo"><span class="cf-rot">' + esc(S.t('cf.grupo')) + '</span><select class="cf-in" id="cfUsrG">' + CF_GRUPOS.map(function (g) { return '<option value="' + g + '"' + (g === usr.g ? ' selected' : '') + '>' + esc(S.t('cf.g1.' + g)) + '</option>'; }).join('') + '</select></label>' +
        (usr.g === 'aprovacao' ? '<label class="cf-campo"><span class="cf-rot">' + esc(S.t('cf.nivelAprov')) + '</span><select class="cf-in" id="cfUsrNv">' + cf.edit.niveis.niveis.map(function (n) { return '<option value="' + n.no + '"' + (Number(usr.nivel) === Number(n.no) ? ' selected' : '') + '>' + esc(S.t('cf.niv.nivelN', { n: n.no }) + ' · ' + n.nome) + '</option>'; }).join('') + '</select></label>' : '') +
        '<label class="cf-campo"><span class="cf-rot">Business Unit</span><select class="cf-in" id="cfUsrBu"' + (usr.g === 'admin' ? ' disabled' : '') + '>' + (usr.g === 'admin' ? '<option>' + esc(S.t('cf.todasBus')) + '</option>' : (usr.g === 'aprovacao' ? '<option value="">' + esc(S.t('cf.todasBus')) + '</option>' : '') + bus.map(function (b) { return '<option' + (usr.bu === b.sigla ? ' selected' : '') + '>' + esc(b.sigla) + '</option>'; }).join('')) + '</select></label></div>' +
      '<p class="cf-erro" id="cfUsrErro" role="alert"></p>';
    $('cfUsrOk').disabled = !usr.p;
  }
  $('cfExcDlgCancelar').addEventListener('click', function () { $('cfExcDlg').close(); });
  $('cfExcDlgOk').addEventListener('click', function () {
    var k = cf.excDlgSite, txt = $('cfExcDlgTxt').value.trim(); if (!k || !txt) return;
    var ex = cf.edit.excecoes;
    if (String(k).indexOf('card:') === 0) { var kc = (ex.cards || []).filter(function (x) { return 'card:' + x.id === k; })[0]; if (kc) kc.texto = txt; }
    else ex.bus[k] = Object.assign({ ver: true }, ex.bus[k], { texto: txt });
    $('cfExcDlg').close(); cfRender(); // alteração fica pendente até "Salvar alterações" no rodapé
  });
  $('cfExcDlgTxt').addEventListener('input', function () { $('cfExcDlgOk').disabled = !this.value.trim(); });
  // Busca de pessoas no MDM (GET api/pessoas?q=), com espera de 250 ms entre teclas
  var pessoasTimer = null, pessoasSeq = 0;
  function buscarPessoas(q, fn) {
    clearTimeout(pessoasTimer);
    if (String(q).trim().length < 2) return fn([]);
    var seq = ++pessoasSeq;
    pessoasTimer = setTimeout(function () {
      fetch('api/pessoas?q=' + encodeURIComponent(String(q).trim()), { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : { pessoas: [] }; })
        .then(function (j) { if (seq === pessoasSeq) fn(j.pessoas || []); })
        .catch(function () { if (seq === pessoasSeq) fn([]); });
    }, 250);
  }
  function cfUsrAbrir() { usr = { por: 'nome', q: '', p: null, sug: [], g: 'contribuidor', bu: cf.bu || '', nivel: 1 }; cfUsrRender(); $('cfUsrDlg').showModal(); $('cfUsrQ').focus(); }
  $('cfConteudo').addEventListener('click', function (e) { if (e.target.closest('#cfNovoUsr')) cfUsrAbrir(); });
  // Exceções: aplicar um texto às BUs escolhidas, editar o de uma BU, voltar ao padrão
  $('cfConteudo').addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t || cf.aba !== 'excecoes') { var ir = e.target.closest('[data-ir-aba]'); if (ir) cfIrAba(ir.getAttribute('data-ir-aba')); return; }
    var ex = cf.edit.excecoes;
    var cur = function (sg) { if (!ex.bus[sg]) ex.bus[sg] = { texto: '', ver: true }; return ex.bus[sg]; };
    var cardDe = function (id) { return (ex.cards || []).filter(function (k) { return String(k.id) === String(id); })[0]; };
    if (t.id === 'cfExcAdicionar') {
      var txt = String(cf.excTexto || '').trim();
      if ((cf.excModo || 'todas') === 'metas') {
        // Por meta (D-62): o texto vai para os cards das unidades e metas marcadas que ainda não têm texto próprio
        var alvoC = (ex.cards || []).filter(function (k) { return cf.excSel[k.sigla] && cf.excMetas[k.numero] && !String(k.texto || '').trim(); });
        if (!txt || !alvoC.length) { toast(S.t('cf.excNadaMetas'), true); return; }
        alvoC.forEach(function (k) { k.texto = txt; }); cf.excTexto = ''; cf.excSel = {}; cf.excMetas = {}; cfRender(); toast(S.t('cf.excAplicadoMetas', { n: alvoC.length }));
        return;
      }
      var alvo = Object.keys(cf.excSel).filter(function (k) { return cf.excSel[k] && !String((ex.bus[k] || {}).texto || '').trim(); });
      if (!txt || !alvo.length) return;
      alvo.forEach(function (k) { cur(k).texto = txt; cur(k).ver = true; }); cf.excTexto = ''; cf.excSel = {}; cfRender(); toast(S.t('cf.excAplicado', { n: alvo.length }));
    } else if (t.id === 'cfExcTodos') {
      var uns = cfExcUnidades(cf.excNivel).filter(function (b) { return (cf.excModo || 'todas') === 'metas' || !String((ex.bus[b.sigla] || {}).texto || '').trim(); });
      var todos = uns.every(function (b) { return cf.excSel[b.sigla]; });
      uns.forEach(function (b) { cf.excSel[b.sigla] = !todos; }); cfRender(); cfExcBotao();
    } else if (t.id === 'cfExcMetasTodas') {
      var ns = (ex.cards || []).filter(function (k) { return cf.excSel[k.sigla] && !String(k.texto || '').trim(); }).map(function (k) { return k.numero; });
      var tod = ns.every(function (n) { return cf.excMetas[n]; }); ns.forEach(function (n) { cf.excMetas[n] = !tod; }); cfRender(); cfExcBotao();
    } else if (t.hasAttribute('data-exc-tog')) { var ug = t.getAttribute('data-exc-tog'); cf.excAberto = cf.excAberto || {}; cf.excAberto[ug] = !cf.excAberto[ug]; cfRender(); var tb = $('cfConteudo').querySelector('[data-exc-tog="' + ug + '"]'); if (tb) tb.focus(); }
    else if (t.hasAttribute('data-exc-nivel')) { cf.excNivel = Number(t.getAttribute('data-exc-nivel')); cf.excSel = {}; cf.excMetas = {}; cfRender(); }
    else if (t.hasAttribute('data-exc-card-editar')) {
      var kc = cardDe(t.getAttribute('data-exc-card-editar')); if (!kc) return; cf.excDlgSite = 'card:' + kc.id;
      $('cfExcDlgTit').textContent = S.t('cf.excEditarMeta', { b: kc.sigla, n: String(kc.numero).padStart(2, '0') + ' · ' + kc.titulo });
      $('cfExcDlgTxt').value = kc.texto || ''; $('cfExcDlgOk').disabled = !kc.texto; $('cfExcDlg').showModal(); $('cfExcDlgTxt').focus();
    }
    else if (t.hasAttribute('data-exc-card-limpar')) { var kl = cardDe(t.getAttribute('data-exc-card-limpar')); if (kl) { kl.texto = ''; cfRender(); toast(S.t('cf.excMetaPadrao')); } } else if (t.hasAttribute('data-exc-ver')) { var sg = t.getAttribute('data-exc-ver'); cur(sg).ver = !cur(sg).ver; cfRender(); var o = $('cfConteudo').querySelector('[data-exc-ver="' + sg + '"]'); if (o) o.focus(); }
    else if (t.hasAttribute('data-exc-editar')) {
      var k = t.getAttribute('data-exc-editar'); cf.excDlgSite = k;
      $('cfExcDlgTit').textContent = S.t('cf.excEditarBu', { b: k });
      $('cfExcDlgTxt').value = (ex.bus[k] && ex.bus[k].texto) || '';
      $('cfExcDlg').showModal(); $('cfExcDlgTxt').focus();
    }
    else if (t.hasAttribute('data-exc-limpar')) { cur(t.getAttribute('data-exc-limpar')).texto = ''; cfRender(); }
  });
  $('cfUsrForm').addEventListener('input', function (e) {
    if (e.target.id === 'cfUsrQ') {
      usr.q = e.target.value; usr.p = null;
      var redesenhar = function () { var el = $('cfUsrQ'), pos = el ? el.selectionStart : 0; cfUsrRender(); $('cfUsrQ').focus(); $('cfUsrQ').setSelectionRange(pos, pos); };
      redesenhar();
      buscarPessoas(usr.q, function (l) { if (!usr.p) { usr.sug = l; redesenhar(); } });
    }
  });
  $('cfUsrForm').addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'cfUsrPor') { usr.por = t.value; usr.q = ''; usr.p = null; cfUsrRender(); $('cfUsrQ').focus(); }
    else if (t.id === 'cfUsrG') { usr.g = t.value; usr.bu = ''; cfUsrRender(); }
    else if (t.id === 'cfUsrNv') usr.nivel = Number(t.value);
    else if (t.id === 'cfUsrBu') usr.bu = t.value;
  });
  function cfUsrEscolher(li) { usr.p = (usr.sug || []).filter(function (x) { return x.matricula === li.getAttribute('data-mat'); })[0] || null; if (usr.p) usr.q = usr.por === 'nome' ? usr.p.nome : usr.p.email; cfUsrRender(); }
  $('cfUsrForm').addEventListener('click', function (e) { var li = e.target.closest('[data-mat]'); if (li) cfUsrEscolher(li); });
  $('cfUsrForm').addEventListener('keydown', function (e) { var li = e.target.closest('[data-mat]'); if (li && e.key === 'Enter') { e.preventDefault(); cfUsrEscolher(li); } });
  ['cfUsrFechar', 'cfUsrCancelar'].forEach(function (id) { $(id).addEventListener('click', function () { $('cfUsrDlg').close(); }); });
  $('cfUsrOk').addEventListener('click', function () {
    var p = usr.p, g = usr.g, bu = g === 'admin' ? null : (usr.bu || null), nv = g === 'aprovacao' ? Number(usr.nivel) || 1 : undefined;
    if (!p) return;
    if (cf.edit.grupos.membros.some(function (m) { return m.matricula === p.matricula && m.grupo === g && (m.bu || null) === bu && (g !== 'aprovacao' || Number(m.nivel) === nv); })) { $('cfUsrErro').textContent = S.t('cf.e.jaNoGrupo', { n: p.nome }); return; }
    var novo = { nome: p.nome, matricula: p.matricula, email: p.email, cargo: p.cargo, grupo: g, bu: bu }; if (nv) novo.nivel = nv; cf.edit.grupos.membros.push(novo);
    $('cfUsrDlg').close(); cf.grupo = 'todos'; cf.busca = ''; cfRender();
    toast(S.t('cf.incluido', { n: p.nome, g: S.t('cf.g1.' + g) + (nv ? ' · ' + S.t('cf.niv.nivelN', { n: nv }) : '') + (bu ? ' · ' + bu : '') }));
  });
  $('cfDescartar').addEventListener('click', function () { cf.edit = cfCopia(cf.orig); cfRender(); toast(S.t('cf.descartado')); });
  $('cfSalvar').addEventListener('click', function () {
    var abas = cfAbasGravar();
    if (!abas.length || cf.salvando) return;
    cf.salvando = true; cfRenderRodape();
    abas.reduce(function (p, a) {
      return p.then(function () {
        return fetch('api/configuracao/salvar', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ aba: a, dados: cfPayload(a) }) })
          .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error('salvar'); e.j = j; e.aba = a; throw e; } return j; }); });
      });
    }, Promise.resolve())
      .then(function () { cf.orig = cfCopia(cf.edit); toast(S.t('cf.salvo', { n: abas.length })); return cfCarregar(true, true); })
      .catch(function (err) {
        console.error('[aip-goals] configuracao/salvar:', err.j || err);
        if (err.aba) cf.aba = err.aba;
        // Motivo do servidor quando conhecido (ex.: unidade sem pai, vínculo que impede excluir)
        var e0 = err.j && (err.j.erros || [])[0], kSrv = e0 ? 'cf.e.srv.' + e0.codigo : '', tSrv = kSrv ? S.t(kSrv) : '';
        if (tSrv && tSrv !== kSrv) { toast(tSrv, true); return; }
        toast(err.j && err.j.codigo === 'RN16' ? S.t('cf.e.rn16Srv') : err.j && (err.j.erros || []).some(function (x) { return x.codigo === 'SITE'; }) ? S.t('cf.e.buSite') : (err.j && err.j.codigo === 'ESTADO' && err.j.error) || S.t('cf.e.salvar'), true);
      })
      .then(function () { cf.salvando = false; cfGravarAba(); cfRender(); });
  });
  $('cfTentar').addEventListener('click', function () { cfCarregar(true); });
  // Ciclo: escolher o ciclo a consultar, fechar manualmente e abrir um novo (só um ciclo aberto por vez; gravado no banco)
  function cfAcaoCiclo(acao, ano, msgOk) {
    $('cfDlgOk').disabled = true;
    fetch('api/configuracao/ciclo', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ acao: acao, ano: ano }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw j; return j; }); })
      .then(function () { cf.dlgAcao = null; $('cfDlg').close(); toast(msgOk); return cfCarregar(true); })
      .catch(function (err) { console.error('[aip-goals] configuracao/ciclo:', err); toast((err && err.error) || S.t('cf.e.salvar'), true); })
      .then(function () { $('cfDlgOk').disabled = false; });
  }
  $('cfConteudo').addEventListener('change', function (e) { if (e.target.id === 'cfAnoSel') { cf.ver = Number(e.target.value); cfRender(); } });
  function cfAoClicar(id, fn) { $('cfConteudo').addEventListener('click', function (e) { var b = e.target.closest('#' + id); if (b && !b.disabled) fn(e); }); }
  cfAoClicar('cfFechar', function () {
    var v = cfCicloVer(); if (!v.aberto) return;
    $('cfDlgTit').textContent = S.t('cf.fecharTit', { n: v.nome }); $('cfDlgTxt').textContent = S.t('cf.fecharTxt'); $('cfDlgLista').innerHTML = '';
    $('cfDlgOk').textContent = S.t('cf.fecharOk');
    cf.dlgAcao = function () { cfAcaoCiclo('fechar', v.ano, S.t('cf.cicloFechado', { c: v.nome })); };
    $('cfDlg').showModal(); $('cfDlgCancelar').focus();
  });
  cfAoClicar('cfReabrir', function () {
    var v = cfCicloVer(); if (v.aberto || cf.ciclos.some(function (c) { return c.aberto; })) return;
    $('cfDlgTit').textContent = S.t('cf.reabrirTit', { n: v.nome }); $('cfDlgTxt').textContent = S.t('cf.reabrirTxt'); $('cfDlgLista').innerHTML = '';
    $('cfDlgOk').textContent = S.t('cf.reabrirOk');
    cf.dlgAcao = function () { cfAcaoCiclo('reabrir', v.ano, S.t('cf.cicloAberto', { c: v.nome })); };
    $('cfDlg').showModal(); $('cfDlgCancelar').focus();
  });
  cfAoClicar('cfNovo', function () {
    if (cf.ciclos.some(function (c) { return c.aberto; })) return;
    // Pop-up só com o ano (maior que o atual e sem ciclo); as janelas nascem em branco e são escolhidas na aba Ciclo (D-35)
    var b = cf.base, usados = cf.ciclos.map(function (c) { return c.ano; }), h = new Date().getFullYear(), anos = [];
    for (var y = h + 1; y <= h + 6; y++) if (usados.indexOf(y) < 0) anos.push(y);
    if (!anos.length) { toast(S.t('cf.dlgSemAno'), true); return; }
    $('cfDlgTit').textContent = S.t('cf.dlgTitAno'); $('cfDlgTxt').textContent = S.t('cf.dlgTxt3');
    $('cfDlgLista').innerHTML = '<li class="cf-dlg-ano"><label for="cfNovoAno">' + esc(S.t('cf.dlgAno')) + '</label> <select class="cf-in" id="cfNovoAno">' + anos.map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('') + '</select></li>' +
      '<li>' + ico('i-st-aprovado') + esc(S.t('cf.dlgBus', { n: b.bus.length })) + '</li>';
    $('cfDlgOk').textContent = S.t('cf.clonarOk');
    cf.dlgAcao = function () { var a = Number($('cfNovoAno').value); cfAcaoCiclo('novo', a, S.t('cf.cicloAberto', { c: 'AIP ' + a }) + ' · ' + S.t('cf.dlgDepois')); };
    $('cfDlg').showModal(); $('cfNovoAno').focus();
  });
  $('cfDlgCancelar').addEventListener('click', function () { $('cfDlg').close(); });
  $('cfDlgOk').addEventListener('click', function () {
    if (cf.dlgAcao) return cf.dlgAcao();
    $('cfDlgOk').disabled = true;
    fetch('api/configuracao/clonar', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: '{}' })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw j; return j; }); })
      .then(function (j) { $('cfDlg').close(); toast(S.t('cf.clonado', { c: j.novoCiclo.nome })); })
      .catch(function (err) { console.error('[aip-goals] configuracao/clonar:', err); toast(S.t('cf.e.clonar'), true); })
      .then(function () { $('cfDlgOk').disabled = false; });
  });

  // ═══ T07 · Action Log (§7.3) ═══
  // Dados: GET api/action-log com os filtros da URL; 40 eventos por página ("Mostrar mais" acrescenta a próxima).
  // Exportar: pede o recorte inteiro (tudo=1) e gera um CSV (abre no Excel), com os filtros aplicados.
  var LG_TIPOS = ['rascunho', 'submissao', 'decisao', 'comentario', 'recolhimento', 'reabertura', 'configuracao', 'acesso_negado'];
  var LG_ICO = { rascunho: 'i-pen', submissao: 'i-arrow', recolhimento: 'i-history', decisao: 'i-decide', reabertura: 'i-history', comentario: 'i-comment', configuracao: 'i-sliders', acesso_negado: 'i-lock' };
  var lg = { visao: 'ficha', fichasN: 20, mselAberto: '', dados: null, eventos: [], f: { periodo: 'ciclo', bu: '', meta: '', secao: '', tipo: '', card: '' }, carregando: false };
  function lgLerFiltro() {
    var q = new URLSearchParams((location.hash.split('?')[1]) || '');
    ['bu', 'meta', 'secao', 'tipo', 'card'].forEach(function (k) { lg.f[k] = q.get(k) || ''; });
    lg.f.periodo = q.get('periodo') || 'ciclo';
  }
  function lgGravarFiltro() {
    if (dlgAberto()) return; // dentro do popup do Goal Card o endereço não muda
    var q = new URLSearchParams();
    Object.keys(lg.f).forEach(function (k) { if (lg.f[k] && !(k === 'periodo' && lg.f[k] === 'ciclo')) q.set(k, lg.f[k]); });
    var alvo = '#action-log' + (q.toString() ? '?' + q.toString() : '');
    if (location.hash !== alvo) history.pushState(null, '', location.pathname + location.search + alvo);
  }
  function lgEstado(qual) {
    $('lgCorpo').hidden = qual !== 'ok'; $('lgErro').hidden = qual !== 'erro'; $('lgSemAcesso').hidden = qual !== 'acesso';
    $('lgFiltros').hidden = qual !== 'ok';
  }
  function lgQuery(extra) {
    var q = new URLSearchParams();
    Object.keys(lg.f).forEach(function (k) { if (lg.f[k]) q.set(k, lg.f[k]); });
    Object.keys(extra || {}).forEach(function (k) { q.set(k, extra[k]); });
    return 'api/action-log?' + q.toString();
  }
  function lgBuscar(extra) {
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch(lgQuery(extra), { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        clearTimeout(timer);
        if (r.status === 400) { var f = new Error('filtro'); f.tipo = 'filtro'; throw f; }
        if (r.status === 401 || r.status === 403 || r.status === 404) { var e = new Error('acesso'); e.tipo = 'acesso'; throw e; }
        if (r.status === 429) { var l = new Error('limite'); l.tipo = 'limite'; throw l; }
        if (!r.ok) { var g = new Error('http ' + r.status); g.tipo = 'geral'; throw g; }
        return r.json();
      });
  }
  function lgCarregar(fresco) {
    lg.carregando = true;
    return lgBuscar(fresco ? { fresco: '1' } : null)
      .then(function (j) { lg.dados = j; lg.eventos = j.eventos; if (fresco === true) toast(S.t('t01.atualizada')); lgRender(); })
      .catch(function (err) {
        if (fresco === 'sil' && lg.dados) return;
        if (!err.tipo && err.name !== 'AbortError' && !(err instanceof TypeError && /fetch/i.test(err.message))) console.error('[aip-goals] action-log:', err);
        var tipo = err.tipo || (err.name === 'AbortError' ? 'tempo' : 'rede');
        // Filtro inválido na URL: volta ao ciclo inteiro, sem filtros
        if (tipo === 'filtro') { lg.f = { periodo: 'ciclo', bu: '', meta: '', secao: '', tipo: '', card: '' }; lgGravarFiltro(); return lgCarregar(false); }
        if (tipo === 'acesso') return lgEstado('acesso');
        $('lgErroTxt').textContent = S.t({ tempo: 'est.erroTempo', limite: 'est.erroLimite', rede: 'est.erroRede' }[tipo] || 'est.erroGeral');
        lgEstado('erro');
      })
      .then(function () { lg.carregando = false; });
  }
  function lgNomeSecao(s) { return GC_NOMES[s] || S.t('cf.aba.' + s); }
  // Frase do evento montada na tela (traduzível); o texto livre (comentário, detalhe de configuração) vem do registro
  function lgFrase(e) {
    var v = e.versao;
    if (e.tipo === 'submissao') return S.t(v > 1 ? 'lg.f.resubmeteu' : 'lg.f.submeteu', { v: v });
    if (e.tipo === 'rascunho') return lgTxt(e.detalhe) || S.t('lg.f.rascunho');
    if (e.tipo === 'recolhimento') return S.t('lg.f.recolheu');
    if (e.tipo === 'decisao') return v ? S.t('lg.f.' + e.decisao, { v: v }) : S.t('lg.f.' + e.decisao + '0'); // sem a versão no registro (comentário livre do aprovador): frase sem número
    if (e.tipo === 'reabertura') return S.t('lg.f.reabriu');
    if (e.tipo === 'comentario') return S.t('lg.f.comentou', { s: lgNomeSecao(e.secao) });
    return lgTxt(e.detalhe);
  }
  function lgClasse(e) { return e.tipo === 'decisao' ? 'lg-t-' + e.decisao : 'lg-t-' + e.tipo; }
  function lgDia(isoDia) {
    var hoje = new Date(), d = dataDe(isoDia);
    var diff = Math.round((new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - d) / 86400000);
    if (diff === 0) return S.t('lg.hoje');
    if (diff === 1) return S.t('lg.ontem');
    return d.toLocaleDateString(S.idioma === 'en' ? 'en-US' : 'pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  }
  function lgRender() {
    var d = lg.dados; if (!d) return;
    lgEstado('ok');
    // Filtros
    $('lgPeriodo').innerHTML = ['7', '30', 'ciclo'].map(function (p) { return '<button type="button" data-periodo="' + p + '" aria-pressed="' + (lg.f.periodo === p) + '">' + esc(S.t('lg.per.' + p)) + '</button>'; }).join('');
    // BU, Meta, Seção e Tipo: seleção múltipla (D-73)
    lgMsel('lgBu', 'bu', S.t('cf.todasBus'), [{ itens: d.opcoes.bus.map(function (b) { return { v: b.sigla, t: b.sigla }; }) }]);
    lgMsel('lgMeta', 'meta', S.t('lg.todasMetas'), [{ itens: d.opcoes.metas.map(function (m) { return { v: String(m.numero), t: String(m.numero).padStart(2, '0') + ' · ' + m.titulo }; }) }]);
    lgMsel('lgSecao', 'secao', S.t('lg.todasSecoes'), [{ rot: 'Goal Card', itens: GC_SECOES.map(function (x) { return { v: x, t: GC_NOMES[x] }; }) }, { rot: S.t('cf.titulo'), itens: CF_ABAS.map(function (x) { return { v: x, t: S.t('cf.aba.' + x) }; }) }]);
    lgMsel('lgTipo', 'tipo', S.t('lg.todosTipos'), [{ itens: LG_TIPOS.map(function (t) { return { v: t, t: S.t('lg.tp.' + t) }; }) }]);
    var ativos = ['bu', 'meta', 'secao', 'tipo', 'card'].filter(function (k) { return lg.f[k]; });
    $('lgAtivos').innerHTML = (lg.f.card ? '<span class="lg-chip-card">Goal Card ' + esc(lg.f.card) + ' <button type="button" data-limpar="card" aria-label="' + esc(S.t('lg.tirarCard')) + '">' + ico('i-x') + '</button></span>' : '') +
      (ativos.length || lg.f.periodo !== 'ciclo' ? '<button type="button" class="cf-link" data-limpar="tudo">' + esc(S.t('lg.limpar')) + '</button>' : '');
    var mc = lg.f.card && gc.dados && gc.dados.card === lg.f.card ? gc.dados.meta : null;
    $('lgMetaCard').hidden = !mc;
    if (mc) $('lgMetaCard').textContent = String(mc.numero).padStart(2, '0') + ' · ' + mc.titulo;
    $('lgCont').textContent = S.fmt(d.total, 0); $('lgCont').hidden = false;
    $('lgAtualizado').textContent = d.atualizadoEm ? S.t('t01.atualizado', { d: S.dataHora(new Date(d.atualizadoEm)) }) : '';
    lgRenderFluxo();
    lgRenderLista();
  }
  // Fluxo de aprovação (D-74): funil por etapa/nível e, na visão "Por Goal Card", a trilha de cada ficha
  function lgNivelNome(n) { return S.t('cf.niv.nivelN', { n: n.no }) + ' · ' + n.nome; }
  function lgDiasTxt(x) { return x == null ? '' : x < 1 ? S.t('lg.menos1d') : S.t('lg.nDias', { n: S.fmt(Math.round(x * 10) / 10, 1) }); }
  function lgRenderFluxo() {
    var fl = lg.dados && lg.dados.fluxo, usa = !!fl && !lg.f.card;
    $('lgFluxo').hidden = !usa; $('lgVisao').hidden = !usa;
    if (!usa) { lg.visaoEf = 'evento'; $('lgFichas').hidden = true; $('lgLista').hidden = false; return; }
    lg.visaoEf = lg.visao;
    $('lgVisao').innerHTML = ['ficha', 'evento'].map(function (v) { return '<button type="button" data-visao="' + v + '" aria-pressed="' + (lg.visao === v) + '">' + esc(S.t('lg.visao.' + v)) + '</button>'; }).join('');
    $('lgFunil').innerHTML = fl.etapas.map(function (e, i) {
      var nome = e.id === 'nivel' ? lgNivelNome(e.nivel) : S.t('lg.et.' + e.id), sub = '', cls = e.id === 'aprovado' ? ' is-fim' : e.parados ? ' is-gargalo' : '';
      if (e.id === 'rascunho') sub = S.t('lg.et.rascunhoSub'); else if (e.id === 'submetido') sub = S.t('lg.et.submetidoSub'); else if (e.id === 'aprovado') sub = S.t('lg.et.aprovadoSub');
      else sub = S.t('lg.et.aguardando') + (e.medio != null ? ' · ⌀ ' + lgDiasTxt(e.medio) : '');
      return '<li class="lg-fn' + cls + '"><h4>' + esc(nome) + '</h4><b>' + S.fmt(e.n, 0) + '</b><small>' + esc(sub) + '</small>' +
        (e.parados ? '<em>' + ico('i-alert') + esc(S.t('lg.gargalo', { n: e.parados })) + '</em>' : '') +
        (e.devolvidas ? '<small class="lg-fn-dev">↩ ' + esc(S.t('lg.devolvidasN', { n: e.devolvidas })) + '</small>' : '') + '</li>';
    }).join('');
    var ef = lg.visao === 'ficha';
    $('lgFichas').hidden = !ef; $('lgLista').hidden = ef; $('lgMais').hidden = ef ? true : $('lgMais').hidden;
    $('lgCont').textContent = S.fmt(ef ? fl.fichas.length : lg.dados.total, 0);
    if (ef) lgRenderFichas();
  }
  function lgPasso(p) {
    var rot, det = [];
    if (p.rot === 'rascunho') rot = S.t('lg.p.rascunho');
    else if (p.rot === 'submetido') rot = S.t('lg.p.submetido', { v: p.versao });
    else if (p.rot === 'reenviado') rot = S.t('lg.p.reenviado', { v: p.versao });
    else if (p.rot === 'reaberto') rot = S.t('lg.p.reaberto');
    else if (p.rot === 'nivel' || p.rot === 'aguarda') rot = p.nivel ? lgNivelNome(p.nivel) : S.t('lg.p.aguardaApr');
    else if (p.rot === 'devolvido') rot = S.t('lg.p.devolvido', { n: p.nivel.no });
    else if (p.rot === 'corrigir') rot = S.t('lg.p.corrigir');
    else rot = S.t('lg.p.aprovado');
    if (p.rot === 'aguarda') det.push(S.t('lg.p.aguardaHa', { d: lgDiasTxt(p.dias) || S.t('lg.menos1d') }));
    else if (p.rot === 'corrigir') det.push(S.t('lg.p.aguardaHa', { d: lgDiasTxt(p.dias) || S.t('lg.menos1d') }));
    else if (p.rot === 'aprovado' && p.est === 'ok') det.push(S.t('lg.p.oficial'));
    else if (p.quando) { det.push(dataCurta(String(p.quando).slice(0, 10)) + (p.quem ? ' · ' + String(p.quem).split(' ')[0] : '')); if ((p.rot === 'nivel') && p.dias != null) det.push('(' + lgDiasTxt(p.dias) + ')'); }
    return { rot: rot, det: det.join(' ') };
  }
  function lgRenderFichas() {
    var fl = lg.dados.fluxo, lista = fl.fichas, n = lg.fichasN;
    if (!lista.length) { $('lgFichas').innerHTML = '<p class="lg-fichas-vazio">' + esc(S.t('lg.semFichas')) + '</p>'; return; }
    $('lgFichas').innerHTML = '<p class="lg-fichas-nota">' + esc(S.t('lg.notaFluxo')) + '</p>' + lista.slice(0, n).map(function (f) {
      var passos = f.trilha.map(function (p) {
        var t = lgPasso(p);
        return '<li class="lg-pa is-' + p.est + (p.rot === 'aprovado' && p.est === 'ok' ? ' is-fim' : '') + '"><i aria-hidden="true"></i><b>' + esc(t.rot) + '</b><span>' + esc(t.det) + '</span></li>';
      }).join('');
      var alerta = f.parado ? '<span class="lg-alerta">' + ico('i-clock') + esc(S.t('lg.paradaHa', { d: f.paradoDias, n: f.nivel ? lgNivelNome(f.nivel) : '' }).replace(/ · $/, '')) + '</span>' : '';
      var estado = f.estado === 'rascunho' && f.semAlteracao ? '' : '<span class="st st-' + f.estado + '">' + esc(S.t('est.' + f.estado)) + '</span>';
      return '<article class="lg-ficha"><header><b>' + esc(String(f.meta.numero).padStart(2, '0') + ' · ' + f.meta.titulo) + '</b><code>' + esc(f.card) + ' · ' + esc(f.bu) + '</code>' + estado + alerta +
        '<span class="lg-ficha-dir">' + (f.versao ? esc(S.t('versao', { n: f.versao })) + ' · ' : '') + esc(f.pontoFocal || '') +
        ' <a class="lg-link" href="#goal-card?card=' + encodeURIComponent(f.card) + '">' + esc(f.card) + ' ' + ico('i-arrow') + '</a></span></header>' +
        '<ol class="lg-trilha" style="--n:' + f.trilha.length + '">' + passos + '</ol></article>';
    }).join('') + (lista.length > n ? '<div class="lg-mais"><button type="button" class="btn btn-sec" id="lgMaisFichas">' + esc(S.t('lg.maisFichas', { n: Math.min(20, lista.length - n), t: lista.length - n })) + '</button></div>' : '');
  }
  $('lgVisao').addEventListener('click', function (e) { var b = e.target.closest('[data-visao]'); if (b) { lg.visao = b.getAttribute('data-visao'); lgRenderFluxo(); lgRenderLista(); } });
  $('lgFichas').addEventListener('click', function (e) { if (e.target.closest('#lgMaisFichas')) { lg.fichasN += 20; lgRenderFichas(); } });
  // Textos gravados pelo servidor em português (estado antes/depois e descrição das configurações): traduzidos para o inglês na tela
  var LG_EN = [[/^alterou o nome e as etapas do ciclo$/, 'changed the cycle name and stages'], [/^(\d+) nível\(is\) de aprovação$/, '$1 approval level(s)'], [/^alterou as exceções e considerações das unidades e metas$/, 'changed the exceptions and considerations of units and goals'], [/^salvou o rascunho$/, 'saved the draft'], [/^limpou o rascunho \(ficha vazia\)$/, 'cleared the draft (empty card)'], [/^Em aprovação$/, 'In approval'], [/^Aprovado$/, 'Approved'], [/^Devolvido para ajuste$/, 'Returned for adjustment'], [/^Rascunho$/, 'Draft'],
    [/^Em revisão$/, 'Under review'], [/^Aberto$/, 'Open'], [/^Fechado$/, 'Closed'], [/^Administrador$/, 'Administrator'],
    [/^alterou o nome e as datas do ciclo$/, 'changed the cycle name and dates'], [/^alterou as metas e os pesos$/, 'changed the goals and weights'],
    [/^alterou as exceções e considerações dos sites$/, 'changed the exceptions and considerations'], [/^pontos herdados: (.*)$/, 'inherited points: $1'],
    [/^(\d+) unidade\(s\); (\d+) BU\(s\) ativas no ciclo$/, '$1 unit(s); $2 active BU(s) in the cycle'], [/^grupos: (\d+) inclusão\(ões\), (\d+) remoção\(ões\)$/, 'groups: $1 added, $2 removed'],
    [/^fechou o ciclo$/, 'closed the cycle'], [/^reabriu o ciclo$/, 'reopened the cycle'], [/^abriu o ciclo a partir do (.*)$/, 'opened the cycle from $1'],
    [/^abriu o ciclo \(carga inicial\)$/, 'opened the cycle (initial load)'], [/^reabriu o card aprovado \((v\d+)\)$/, 'reopened the approved card ($1)'],
    [/^tentou comentar (\S+) sem ser do grupo de aprovação$/, 'tried to comment on $1 without being in the approval group'], [/^tentou decidir (\S+) sem ser do grupo de aprovação$/, 'tried to decide $1 without being in the approval group'],
    [/^tentou reabrir (\S+) sem ser administrador$/, 'tried to reopen $1 without being an administrator'], [/^tentou salvar o rascunho de (\S+) sem ser (?:contribuidor|ponto focal) da BU$/, 'tried to save the draft of $1 without being a BU focal point'],
    [/^tentou submeter (\S+) sem ser (?:contribuidor|ponto focal) da BU$/, 'tried to submit $1 without being a BU focal point'], [/^tentou editar um Goal Card de (.+) sem ser (?:contribuidor|ponto focal) da BU$/, 'tried to edit a $1 Goal Card without being a BU focal point']];
  function lgTxt(v) {
    if (v == null || S.idioma !== 'en') return v;
    var t = String(v);
    for (var i = 0; i < LG_EN.length; i++) if (LG_EN[i][0].test(t)) return t.replace(LG_EN[i][0], LG_EN[i][1]);
    return t;
  }
  /* "v3: objective, ruler" → "v3 · Objetivo, Régua" (03/12/2026).
     A submissão grava no evento as SEÇÕES que mudaram em relação à versão
     anterior; aqui as chaves viram os nomes que a ficha usa, no idioma da
     tela. Qualquer outro texto passa direto por lgTxt. */
  function lgDiffTxt(v) {
    if (v == null) return v;
    var m = /^v(\d+): (.+)$/.exec(String(v));
    if (!m) return lgTxt(v);
    return 'v' + m[1] + ' · ' + m[2].split(', ').map(lgNomeSecao).join(', ');
  }
  function lgRenderLista() {
    var d = lg.dados, dia = '', html = '';
    if (!lg.eventos.length) html = '<div class="estado"><svg class="ico" aria-hidden="true"><use href="#i-history"/></svg><p class="estado-tit">' + esc(S.t('lg.vazioTit')) + '</p><p class="estado-txt">' + esc(S.t('lg.vazioTxt')) + '</p></div>';
    lg.eventos.forEach(function (e) {
      var dd = e.quando.slice(0, 10);
      if (dd !== dia) { if (dia) html += '</ol>'; dia = dd; html += '<h4 class="lg-dia">' + esc(lgDia(dd)) + '</h4><ol class="lg-dia-lista">'; }
      var livre = e.tipo === 'comentario' ? '<blockquote class="lg-citacao">' + esc(e.detalhe) + '</blockquote>' : '';
      var diff = e.antes != null || e.depois != null ? '<div class="lg-diff" aria-label="' + esc(S.t('lg.antesDepois')) + '"><span class="lg-antes"><small>' + esc(S.t('lg.antes')) + '</small>' + esc(e.antes == null ? '—' : lgDiffTxt(e.antes)) + '</span>' + ico('i-arrow') + '<span class="lg-depois"><small>' + esc(S.t('lg.depois')) + '</small>' + esc(e.depois == null ? '—' : lgDiffTxt(e.depois)) + '</span></div>' : '';
      var chips = [];
      // Dados completos do evento (By event): quem, quando, onde, qual versão e o texto integral registrado
      var dt = new Date(String(e.quando).replace(' ', 'T'));
      var quando = isNaN(dt) ? e.quando : dt.toLocaleDateString(S.idioma === 'en' ? 'en-US' : 'pt-BR') + ' ' + dt.toLocaleTimeString(S.idioma === 'en' ? 'en-US' : 'pt-BR', { hour12: false });
      var linhas = [[S.t('lg.d.evento'), '<code>' + esc(e.id || '—') + '</code>'], [S.t('lg.d.quando'), esc(quando)], [S.t('lg.d.autor'), esc(e.quem) + ' · ' + esc(S.t('lg.papel.' + e.papel))]];
      if (e.card) linhas.push([S.t('lg.d.card'), '<code>' + esc(e.card) + '</code>' + (e.bu ? ' · ' + esc(e.bu) : '')]);
      if (e.meta) linhas.push([S.t('lg.d.meta'), esc(String(e.meta.numero).padStart(2, '0') + ' · ' + e.meta.titulo)]);
      if (e.versao) linhas.push([S.t('lg.d.versao'), 'v' + esc(e.versao)]);
      var nv = /n[ií]vel (\d+) \(([^)]+)\)/i.exec(e.detalhe || '');
      if (nv) linhas.push([S.t('lg.d.nivel'), esc(S.t('lg.d.nivelTxt', { n: nv[1], a: nv[2] }))]);
      if (e.secao) linhas.push([S.t('lg.d.secao'), esc(lgNomeSecao(e.secao))]);
      if (e.antes != null || e.depois != null) linhas.push([S.t('lg.d.mudanca'), esc(e.antes == null ? '—' : lgDiffTxt(e.antes)) + ' → ' + esc(e.depois == null ? '—' : lgDiffTxt(e.depois))]);
      if (e.detalhe && e.tipo !== 'comentario') linhas.push([S.t('lg.d.registro'), esc(lgTxt(e.detalhe)), 1]);
      var det = '<dl class="lg-det" aria-label="' + esc(S.t('lg.d.tit')) + '">' + linhas.map(function (l) { return '<div' + (l[2] ? ' class="lg-det-larga"' : '') + '><dt>' + esc(l[0]) + '</dt><dd>' + l[1] + '</dd></div>'; }).join('') + '</dl>';
      if (e.bu) chips.push('<button type="button" class="lg-chip" data-filtro="bu" data-valor="' + esc(e.bu) + '">' + esc(e.bu) + '</button>');
      if (e.meta) chips.push('<button type="button" class="lg-chip" data-filtro="meta" data-valor="' + esc(e.meta.numero) + '">' + esc(S.t('lg.metaN', { n: String(e.meta.numero).padStart(2, '0') })) + ' · ' + esc(e.meta.titulo) + '</button>');
      if (e.secao) chips.push('<button type="button" class="lg-chip" data-filtro="secao" data-valor="' + esc(e.secao) + '">' + esc(lgNomeSecao(e.secao)) + '</button>');
      var links = e.card ? '<a class="lg-link" href="#goal-card?card=' + encodeURIComponent(e.card) + '">' + esc(e.card) + ico('i-arrow') + '</a>' +
        (e.versao ? '<a class="lg-link" href="#versoes?card=' + encodeURIComponent(e.card) + '">' + esc(S.t('lg.versoes')) + '</a>' : '') : '';
      html += '<li class="lg-ev ' + lgClasse(e) + '"><time class="lg-hora" datetime="' + esc(e.quando) + '">' + esc(e.quando.slice(11, 16)) + '</time>' +
        '<span class="lg-ponto" aria-hidden="true">' + ico(LG_ICO[e.tipo]) + '</span>' +
        '<div class="lg-ev-corpo"><p class="lg-ev-txt"><b>' + esc(e.quem) + '</b> <span class="lg-papel">' + esc(S.t('lg.papel.' + e.papel)) + '</span> ' + esc(lgFrase(e)) +
          ' <span class="lg-tipo">' + esc(S.t('lg.tp.' + e.tipo)) + '</span></p>' + livre + diff + det +
          '<div class="lg-meta">' + chips.join('') + '<span class="lg-links">' + links + '</span></div></div></li>';
    });
    if (dia) html += '</ol>';
    $('lgLista').innerHTML = html;
    var resta = d.total - lg.eventos.length;
    $('lgMais').hidden = resta <= 0;
    $('lgMais').textContent = S.t('lg.mais', { n: Math.min(40, resta), t: S.fmt(resta, 0) });
    if (lg.visaoEf === 'ficha' && lg.visao === 'ficha') $('lgMais').hidden = true;
  }
  // Lista suspensa de seleção múltipla: resumo no botão, caixas de marcação na lista, "Limpar"; o valor guardado é a lista separada por vírgula
  function lgMsel(id, k, todosRot, grupos) {
    var el = $(id), sel = lg.f[k] ? lg.f[k].split(',') : [], todos = [];
    grupos.forEach(function (g) { todos = todos.concat(g.itens); });
    var nomes = todos.filter(function (x) { return sel.indexOf(x.v) >= 0; }).map(function (x) { return x.t; });
    var resumo = !nomes.length ? todosRot : nomes.length === 1 ? nomes[0] : S.t('lg.nSel', { n: nomes.length });
    var aberto = lg.mselAberto === k;
    el.innerHTML = '<button type="button" class="cf-in lg-sel msel-btn' + (nomes.length ? ' is-ativo' : '') + '" data-msel="' + k + '" aria-haspopup="true" aria-expanded="' + aberto + '"><span>' + esc(resumo) + '</span>' + ico('i-chev') + '</button>' +
      '<div class="msel-pop" role="group" aria-label="' + esc(resumo) + '"' + (aberto ? '' : ' hidden') + '>' + grupos.map(function (g) {
        return (g.rot ? '<p class="msel-grupo">' + esc(g.rot) + '</p>' : '') + g.itens.map(function (x) { return '<label class="msel-op"><input type="checkbox" value="' + esc(x.v) + '"' + (sel.indexOf(x.v) >= 0 ? ' checked' : '') + '><span>' + esc(x.t) + '</span></label>'; }).join('');
      }).join('') + '<div class="msel-acoes"><button type="button" class="cf-link" data-msel-limpar="' + k + '"' + (nomes.length ? '' : ' disabled') + '>' + esc(S.t('lg.limpar')) + '</button></div></div>';
  }
  document.addEventListener('click', function (e) {
    var lb = e.target.closest && e.target.closest('[data-msel]');
    if (lb) { var k = lb.getAttribute('data-msel'); lg.mselAberto = lg.mselAberto === k ? '' : k; lgRender(); return; }
    var cl = e.target.closest && e.target.closest('[data-msel-limpar]');
    if (cl) { lg.mselAberto = cl.getAttribute('data-msel-limpar'); lgMudar(lg.mselAberto, ''); return; }
    if (lg.mselAberto && !(e.target.closest && e.target.closest('.msel'))) { lg.mselAberto = ''; if (lg.dados) lgRender(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lg.mselAberto) { lg.mselAberto = ''; if (lg.dados) lgRender(); } });
  document.addEventListener('change', function (e) {
    var pop = e.target.closest && e.target.closest('.msel-pop'); if (!pop) return;
    var box = pop.parentNode, k = box.getAttribute('data-k');
    var v = [].slice.call(pop.querySelectorAll('input:checked')).map(function (i) { return i.value; });
    lg.mselAberto = k; lgMudar(k, v.join(','));
  });
  function lgMudar(k, v) { lg.f[k] = v; lgGravarFiltro(); lgCarregar(false); }
  $('lgPeriodo').addEventListener('click', function (e) { var b = e.target.closest('[data-periodo]'); if (b) lgMudar('periodo', b.getAttribute('data-periodo')); });
  $('lgAtivos').addEventListener('click', function (e) {
    var b = e.target.closest('[data-limpar]'); if (!b) return;
    if (b.getAttribute('data-limpar') === 'card') return lgMudar('card', '');
    lg.f = { periodo: 'ciclo', bu: '', meta: '', secao: '', tipo: '', card: dlgAberto() ? lg.f.card : '' }; lgGravarFiltro(); lgCarregar(false);
  });
  $('lgLista').addEventListener('click', function (e) { var b = e.target.closest('[data-filtro]'); if (b) lgMudar(b.getAttribute('data-filtro'), b.getAttribute('data-valor')); });
  $('lgMais').addEventListener('click', function () {
    var b = this; b.disabled = true;
    lgBuscar({ pagina: String(lg.dados.pagina + 1) })
      .then(function (j) { lg.dados.pagina = j.pagina; lg.eventos = lg.eventos.concat(j.eventos); lgRenderLista(); })
      .catch(function () { toast(S.t('est.erroGeral'), true); })
      .then(function () { b.disabled = false; });
  });
  $('lgAtualizar').addEventListener('click', function () { lgCarregar(true); });
  $('lgTentar').addEventListener('click', function () { lgCarregar(true); });
  // Exportar: CSV com BOM e separador ";" (abre direto no Excel em pt-BR), com os filtros aplicados
  $('lgExportar').addEventListener('click', function () {
    var b = this; b.disabled = true;
    lgBuscar({ tudo: '1' }).then(function (j) {
      var col = ['quando', 'tipo', 'quem', 'papel', 'bu', 'meta', 'card', 'secao', 'versao', 'detalhe', 'antes', 'depois'];
      var cel = function (v) { v = v == null ? '' : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var linhas = [col.map(function (c) { return S.t('lg.col.' + c); }).join(';')].concat(j.eventos.map(function (e) {
        return [e.quando.replace('T', ' ').slice(0, 16), S.t('lg.tp.' + e.tipo), e.quem, S.t('lg.papel.' + e.papel), e.bu, e.meta ? e.meta.numero + ' · ' + e.meta.titulo : '', e.card, e.secao ? lgNomeSecao(e.secao) : '', e.versao ? 'v' + e.versao : '',
          e.tipo === 'comentario' ? e.detalhe : e.tipo === 'configuracao' || e.tipo === 'acesso_negado' ? lgTxt(e.detalhe) : lgFrase(e), lgDiffTxt(e.antes), lgDiffTxt(e.depois)].map(cel).join(';');
      }));
      var blob = new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'action-log-' + j.ciclo.id + '-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      toast(S.t('lg.exportado', { n: S.fmt(j.eventos.length, 0) }));
    }).catch(function () { toast(S.t('lg.erroExportar'), true); }).then(function () { b.disabled = false; });
  });

  // ═══ T06 · Versões (§7.2) ═══
  // Dados: GET api/versoes?card=. A tela lista as versões (mais recente primeiro) e compara duas, campo a campo,
  // na ordem das 7 seções do Goal Card. Por padrão compara a última com a anterior e mostra só o que mudou.
  var vs = { dados: null, card: '', a: null, b: null, so: true };
  function vsLerParams() {
    var q = new URLSearchParams((location.hash.split('?')[1]) || '');
    vs.card = q.get('card') || ''; vs.a = Number(q.get('de')) || null; vs.b = Number(q.get('para')) || null;
  }
  function vsGravar() {
    if (dlgAberto()) return; // dentro do popup do Goal Card o endereço não muda
    var q = new URLSearchParams(); q.set('card', vs.card);
    if (vs.dados && vs.dados.versoes.length > 1) { q.set('de', vs.a); q.set('para', vs.b); }
    var alvo = '#versoes?' + q.toString();
    if (location.hash !== alvo) history.replaceState(null, '', location.pathname + location.search + alvo);
  }
  function vsEstado(qual) {
    $('vsCorpo').hidden = qual !== 'ok'; $('vsErro').hidden = qual !== 'erro'; $('vsSemAcesso').hidden = qual !== 'acesso';
    $('vsLinha').parentNode.hidden = qual !== 'ok'; $('vsFiltros').hidden = qual !== 'ok';
  }
  function vsCarregar(fresco) {
    if (!vs.card) return vsEstado('acesso');
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch('api/versoes?card=' + encodeURIComponent(vs.card) + (fresco ? '&fresco=1' : ''), { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (r.status === 400 || r.status === 401 || r.status === 403 || r.status === 404) { var e = new Error('acesso'); e.tipo = 'acesso'; throw e; }
        if (r.status === 429) { var l = new Error('limite'); l.tipo = 'limite'; throw l; }
        if (!r.ok) { var g = new Error('http ' + r.status); g.tipo = 'geral'; throw g; }
        return r.json();
      })
      .then(function (j) {
        vs.dados = j;
        var ns = j.versoes.map(function (v) { return v.versao; });
        if (ns.indexOf(vs.b) < 0) vs.b = ns[0] || null;
        if (ns.indexOf(vs.a) < 0 || vs.a === vs.b) vs.a = ns.filter(function (n) { return n !== vs.b; })[0] || null;
        if (fresco === true) toast(S.t('t01.atualizada'));
        vsGravar(); vsRender();
      })
      .catch(function (err) {
        if (!err.tipo && err.name !== 'AbortError' && !(err instanceof TypeError && /fetch/i.test(err.message))) console.error('[aip-goals] versoes:', err);
        var tipo = err.tipo || (err.name === 'AbortError' ? 'tempo' : 'rede');
        if (tipo === 'acesso') return vsEstado('acesso');
        $('vsErroTxt').textContent = S.t({ tempo: 'est.erroTempo', limite: 'est.erroLimite', rede: 'est.erroRede' }[tipo] || 'est.erroGeral');
        vsEstado('erro');
      })
      .then(function () { clearTimeout(timer); });
  }
  // Valor de cada campo em texto (para comparar e exibir)
  function vsCampos(sec) {
    var r = sec.ruler || {}, a = sec.area || {}, x = sec.exceptions || {};
    return [
      { id: 'objective', v: sec.objective },
      { id: 'formula', v: sec.formula },
      { id: 'unit', v: sec.unit },
      { id: 'ruler', v: S.t('gc.regua.min') + ' ' + (r.min == null ? '—' : r.min) + ' · ' + S.t('gc.regua.meta') + ' ' + (r.meta == null ? '—' : r.meta) + ' · ' + S.t('gc.regua.exc') + ' ' + (r.exc == null ? '—' : r.exc) },
      { id: 'area', v: (a.area || '—') + ' · ' + (a.responsavel || '—') },
      { id: 'evidence', v: sec.evidence },
      { id: 'exceptions', v: x.bu || '', padrao: x.padrao }
    ];
  }
  function vsVersao(n) { return vs.dados.versoes.filter(function (v) { return v.versao === n; })[0]; }
  function vsDataHora(isoTxt) { return dataCurta(isoTxt.slice(0, 10)) + ' · ' + isoTxt.slice(11, 16); }
  function vsRender() {
    var d = vs.dados; if (!d) return;
    vsEstado('ok');
    var m = d.meta;
    $('vsCiclo').textContent = (d.ciclo.nome ? S.t('nav.ciclo') + ' ' + d.ciclo.nome : '') + ' · ' + d.bu.sigla;
    $('vsNum').textContent = m.numero ? String(m.numero).padStart(2, '0') : 'COO';
    $('vsTitulo').textContent = m.titulo;
    $('vsChips').innerHTML = '<span class="st st-' + esc(d.estado) + '">' + ico('i-st-' + d.estado) + esc(S.t('est.' + d.estado)) + '</span><span class="gc-chip">' + esc(d.card) + '</span>' +
      (d.oficial ? '<span class="vs-selo">' + ico('i-st-aprovado') + esc(S.t('vs.oficialN', { n: d.oficial })) + '</span>' : '');
    $('vsVoltar').href = '#goal-card?card=' + encodeURIComponent(d.card);
    $('vsVoltarTxt').textContent = 'Goal Card ' + d.card;
    $('vsLog').href = '#action-log?card=' + encodeURIComponent(d.card);
    vsRenderLinha(); vsRenderSeletor();
    var ns = d.versoes.map(function (v) { return v.versao; });
    var op = function (sel) { return ns.map(function (n) { return '<option value="' + n + '"' + (n === sel ? ' selected' : '') + '>v' + n + (vsVersao(n).oficial ? ' · ' + S.t('vs.oficial') : '') + '</option>'; }).join(''); };
    $('vsA').innerHTML = op(vs.a); $('vsB').innerHTML = op(vs.b);
    $('vsComparar').hidden = ns.length < 2;
    $('vsSo').parentNode.hidden = ns.length < 2;
    $('vsSo').setAttribute('aria-checked', String(vs.so));
    $('vsAtualizado').textContent = d.atualizadoEm ? S.t('t01.atualizado', { d: S.dataHora(new Date(d.atualizadoEm)) }) : '';
    if (!ns.length) {
      $('vsTitComp').textContent = S.t('vs.semTit'); $('vsResumo').textContent = '';
      $('vsConteudo').innerHTML = '<div class="estado"><svg class="ico" aria-hidden="true"><use href="#i-pen"/></svg><p class="estado-tit">' + esc(S.t('vs.semTxt')) + '</p>' +
        '<p class="estado-txt">' + esc(S.t('vs.semDica')) + '</p><a class="btn btn-sec" href="#goal-card?card=' + encodeURIComponent(d.card) + '">' + esc(S.t('vs.abrirCard')) + '</a></div>';
      return;
    }
    if (ns.length === 1) { vsRenderUnica(vsVersao(ns[0])); if ($('m3Dlg').open) requestAnimationFrame(dlgAjustar); return; }
    vsRenderComparacao(vsVersao(vs.a), vsVersao(vs.b));
    if ($('m3Dlg').open) requestAnimationFrame(dlgAjustar);
  }
  function vsRenderLinha() {
    var d = vs.dados, lista = d.versoes.slice().reverse();
    if (!lista.length) { $('vsLinha').innerHTML = '<li class="vs-no is-vazio"><span class="vs-no-ponto" aria-hidden="true"></span><span class="vs-no-v">' + esc(S.t('est.rascunho')) + '</span><span class="vs-no-txt">' + esc(S.t('vs.semLinha')) + '</span></li>'; return; }
    $('vsLinha').innerHTML = lista.map(function (v) {
      var dec = v.decisao, sel = v.versao === vs.a ? ' is-a' : v.versao === vs.b ? ' is-b' : '';
      var decTxt = dec ? S.t('vs.dec.' + dec.tipo) + ' · ' + dec.quem + ' · ' + vsDataHora(dec.quando) : S.t('vs.dec.pendente');
      return '<li class="vs-no' + sel + (v.oficial ? ' is-oficial' : '') + ' vs-d-' + (dec ? dec.tipo : 'pendente') + '">' +
        '<button type="button" class="vs-no-btn" data-v="' + v.versao + '" aria-label="' + esc(S.t('vs.noAria', { v: v.versao, m: S.t('vs.mot.' + v.motivo), d: decTxt })) + '">' +
        '<span class="vs-no-ponto" aria-hidden="true">' + ico(dec ? (dec.tipo === 'aprovar' ? 'i-st-aprovado' : dec.tipo === 'negar' ? 'i-st-negado' : 'i-history') : 'i-clock') + '</span>' +
        '<span class="vs-no-v">v' + v.versao + (v.oficial ? ' <em>' + esc(S.t('vs.oficial')) + '</em>' : '') + (sel ? ' <i class="vs-tag">' + (sel === ' is-a' ? S.t('vs.de') : S.t('vs.para')) + '</i>' : '') + '</span>' +
        '<span class="vs-no-txt">' + esc(S.t('vs.mot.' + v.motivo)) + ' · ' + esc(v.autor) + ' · ' + esc(vsDataHora(v.quando)) + '</span>' +
        '<span class="vs-no-dec">' + esc(decTxt) + '</span></button></li>';
    }).join('');
  }
  function vsRenderUnica(v) {
    $('vsTitComp').textContent = S.t('vs.unicaTit', { v: v.versao });
    $('vsResumo').textContent = S.t('vs.unicaTxt');
    $('vsConteudo').innerHTML = '<div class="p2-tabela-wrap"><table class="p2-tabela vs-tabela vs-unica"><caption class="sr-only">v' + v.versao + '</caption><thead><tr><th scope="col">' + esc(S.t('vs.campo')) + '</th><th scope="col">v' + v.versao + '</th></tr></thead><tbody>' +
      vsCampos(v.secoes).map(function (c) { return '<tr><th scope="row">' + esc(GC_NOMES[c.id]) + '</th><td>' + vsValor(c) + '</td></tr>'; }).join('') + '</tbody></table></div>' + vsDecisaoHtml(v);
  }
  function vsValor(c) { return '<span class="vs-v">' + (c.v ? esc(c.v) : '<span class="cf-mudo">' + esc(S.t('gc.naoPreenchido')) + '</span>') + '</span>' + (c.padrao ? '<span class="vs-padrao">' + ico('i-lock') + esc(S.t('gc.selo.ciclo')) + ': ' + esc(c.padrao) + '</span>' : ''); }
  function vsDecisaoHtml(v) {
    var dec = v.decisao; if (!dec) return '<p class="vs-nota">' + ico('i-clock') + esc(S.t('vs.notaPend', { v: v.versao })) + '</p>';
    return '<p class="vs-nota vs-d-' + dec.tipo + '">' + ico(dec.tipo === 'aprovar' ? 'i-st-aprovado' : dec.tipo === 'negar' ? 'i-st-negado' : 'i-history') +
      '<span><b>' + esc(S.t('vs.dec.' + dec.tipo)) + '</b> · ' + esc(dec.quem) + ' · ' + esc(vsDataHora(dec.quando)) + (dec.comentario ? '<q>' + esc(dec.comentario) + '</q>' : '') + '</span></p>';
  }
  function vsRenderComparacao(va, vb) {
    var ca = vsCampos(va.secoes), cb = vsCampos(vb.secoes);
    var linhas = ca.map(function (a, i) { return { id: a.id, a: a, b: cb[i], mudou: String(a.v || '') !== String(cb[i].v || '') }; });
    var mudaram = linhas.filter(function (l) { return l.mudou; }).length, iguais = linhas.length - mudaram;
    $('vsTitComp').textContent = 'v' + va.versao + ' → v' + vb.versao;
    $('vsResumo').innerHTML = mudaram ? '<span class="vs-n-mudou">' + esc(S.t(mudaram === 1 ? 'vs.mudou1' : 'vs.mudou', { n: mudaram })) + '</span> · ' + esc(S.t(iguais === 1 ? 'vs.igual1' : 'vs.iguais', { n: iguais })) : esc(S.t('vs.nadaMudou'));
    var visiveis = vs.so && mudaram ? linhas.filter(function (l) { return l.mudou; }) : linhas;
    var cabA = 'v' + va.versao + (va.oficial ? ' · ' + S.t('vs.oficial') : ''), cabB = 'v' + vb.versao + (vb.oficial ? ' · ' + S.t('vs.oficial') : '');
    $('vsConteudo').innerHTML = '<div class="p2-tabela-wrap"><table class="p2-tabela vs-tabela"><caption class="sr-only">' + esc(S.t('vs.caption', { a: va.versao, b: vb.versao })) + '</caption><thead><tr>' +
      '<th scope="col">' + esc(S.t('vs.campo')) + '</th><th scope="col"><span class="vs-tag">' + esc(S.t('vs.de')) + '</span> ' + esc(cabA) + '<small>' + esc(vsDataHora(va.quando)) + '</small></th>' +
      '<th scope="col"><span class="vs-tag is-b">' + esc(S.t('vs.para')) + '</span> ' + esc(cabB) + '<small>' + esc(vsDataHora(vb.quando)) + '</small></th></tr></thead><tbody>' +
      visiveis.map(function (l) {
        var revis = va.decisao && (va.decisao.secoes || []).indexOf(l.id) >= 0;
        return '<tr class="' + (l.mudou ? 'is-mudou' : 'is-igual') + '"><th scope="row">' + esc(GC_NOMES[l.id]) +
          (l.mudou ? '<span class="vs-flag">' + esc(S.t('vs.alterado')) + '</span>' : '') + (revis ? '<span class="vs-flag is-ajustar">' + esc(S.t('vs.pedido')) + '</span>' : '') + '</th>' +
          '<td class="vs-a">' + vsValor(l.a) + '</td><td class="vs-b">' + vsValor(l.b) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (vs.so && mudaram && iguais ? '<button type="button" class="cf-link vs-ver-iguais" id="vsVerIguais">' + esc(S.t('vs.verIguais', { n: iguais })) + '</button>' : '') +
      '<div class="vs-decisoes">' + vsDecisaoHtml(va) + vsDecisaoHtml(vb) + '</div>';
  }
  // Seletor das metas da BU (mesma lista do Goal Card)
  function vsRenderSeletor() {
    var d = vs.dados, bu = d.bu.sigla, lista = gcListas[bu];
    var pinta = function (l) {
      $('vsSel').innerHTML = l.map(function (x) { return '<option value="' + esc(x.card) + '"' + (x.card === d.card ? ' selected' : '') + '>' + esc((x.meta.numero ? String(x.meta.numero).padStart(2, '0') : 'COO') + ' · ' + x.meta.titulo + (x.versao ? ' — v' + x.versao : ' — ' + S.t('est.rascunho'))) + '</option>'; }).join('');
      var k = l.map(function (x) { return x.card; }).indexOf(d.card);
      $('vsAnt').disabled = k <= 0; $('vsProx').disabled = k < 0 || k >= l.length - 1;
      $('vsAnt').setAttribute('data-card', k > 0 ? l[k - 1].card : ''); $('vsProx').setAttribute('data-card', k >= 0 && k < l.length - 1 ? l[k + 1].card : '');
    };
    if (lista) return pinta(lista);
    $('vsSel').innerHTML = '<option>' + esc(d.card) + '</option>';
    fetch('api/metas?bu=' + encodeURIComponent(bu), { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.metas) { gcListas[bu] = j.metas; if (vs.dados && vs.dados.bu.sigla === bu) pinta(j.metas); } })
      .catch(function () {});
  }
  function vsIrPara(card) { if (card && card !== vs.card) location.hash = '#versoes?card=' + encodeURIComponent(card); }
  $('vsSel').addEventListener('change', function () { vsIrPara(this.value); });
  $('vsAnt').addEventListener('click', function () { vsIrPara(this.getAttribute('data-card')); });
  $('vsProx').addEventListener('click', function () { vsIrPara(this.getAttribute('data-card')); });
  $('vsA').addEventListener('change', function () { vs.a = Number(this.value); if (vs.a === vs.b) vs.b = vs.dados.versoes.map(function (v) { return v.versao; }).filter(function (n) { return n !== vs.a; })[0]; vsGravar(); vsRender(); });
  $('vsB').addEventListener('change', function () { vs.b = Number(this.value); if (vs.a === vs.b) vs.a = vs.dados.versoes.map(function (v) { return v.versao; }).filter(function (n) { return n !== vs.b; })[0]; vsGravar(); vsRender(); });
  $('vsTrocar').addEventListener('click', function () { var t = vs.a; vs.a = vs.b; vs.b = t; vsGravar(); vsRender(); });
  $('vsSo').addEventListener('click', function () { vs.so = !vs.so; vsRender(); });
  $('vsConteudo').addEventListener('click', function (e) { if (e.target.closest('#vsVerIguais')) { vs.so = false; vsRender(); } });
  // Clique numa versão da linha: vira o "para"; a anterior a ela vira o "de"
  $('vsLinha').addEventListener('click', function (e) {
    var b = e.target.closest('[data-v]'); if (!b || !vs.dados || vs.dados.versoes.length < 2) return;
    var n = Number(b.getAttribute('data-v')), ns = vs.dados.versoes.map(function (v) { return v.versao; });
    if (n === vs.b) return;
    vs.b = n; vs.a = ns.filter(function (x) { return x < n; })[0] || ns.filter(function (x) { return x !== n; })[0];
    vsGravar(); vsRender();
  });
  $('vsAtualizar').addEventListener('click', function () { vsCarregar(true); });
  $('vsTentar').addEventListener('click', function () { vsCarregar(true); });

  // ═══ T14 · Aprovações (só o grupo de aprovação, AC-08) ═══
  // Dados: GET api/aprovacoes?pais=&bu=&idade= (fila Em aprovação, mais antigos primeiro) e, para a ficha em análise,
  // GET api/goal-card?card= e, nas resubmissões, GET api/versoes?card= (o "antes" de cada seção alterada, RN-10).
  // Revisão por seção (OK / Ajustar / sem análise), comentário por seção (POST api/goal-card/comentario, RN-13) e
  // decisão Aprovar / Devolver / Negar com confirmação no segundo clique (POST api/goal-card/decisao: RN-06, RN-08, RN-09, RN-12).
  // Estado na URL (#aprovacoes?pais=&bu=&idade=&card=). Escritas validadas e gravadas no servidor.
  var AP_IDADES = ['todas', '3', '5'];
  var ap = { dados: null, filtro: { pais: '', bu: '', idade: 'todas' }, sel: '', card: null, antes: null, carregandoCard: false, erroCard: false,
    revisao: {}, abertos: {}, rascunhos: {}, comentario: '', confirma: '', erros: [], enviando: false, decididos: {}, pedido: 0,
    // Aprovação em massa: nível escolhido, unidades marcadas, modo (todas as
    // metas da unidade ou só as marcadas), metas marcadas e o comentário único.
    massa: { nivel: null, un: {}, modo: 'todas', metas: {}, comentario: '', enviando: false, pulados: [] } };
  function apLerFiltro() {
    var q = new URLSearchParams((location.hash.split('?')[1]) || '');
    var idade = q.get('idade') || 'todas';
    ap.filtro = { pais: q.get('pais') || '', bu: q.get('bu') || '', idade: AP_IDADES.indexOf(idade) >= 0 ? idade : 'todas' };
    var c = q.get('card') || '';
    if (c && c !== ap.sel) { ap.sel = c; ap.card = null; }
  }
  function apGravar() {
    var q = new URLSearchParams();
    if (ap.filtro.pais) q.set('pais', ap.filtro.pais);
    if (ap.filtro.bu) q.set('bu', ap.filtro.bu);
    if (ap.filtro.idade !== 'todas') q.set('idade', ap.filtro.idade);
    if (ap.sel) q.set('card', ap.sel);
    var alvo = '#aprovacoes' + (q.toString() ? '?' + q.toString() : '');
    if (location.hash !== alvo) history.replaceState(null, '', location.pathname + location.search + alvo);
  }
  function apEstado(qual) {
    $('apCorpo').hidden = qual !== 'ok'; $('apErro').hidden = qual !== 'erro'; $('apSemAcesso').hidden = qual !== 'acesso';
    document.querySelector('#vistaAprov .ap-filtros').hidden = qual === 'acesso';
  }
  function apBuscar(url) {
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        clearTimeout(timer);
        if (r.status === 400 || r.status === 401 || r.status === 403 || r.status === 404) { var e = new Error('acesso'); e.tipo = 'acesso'; throw e; }
        if (r.status === 429) { var l = new Error('limite'); l.tipo = 'limite'; throw l; }
        if (!r.ok) { var g = new Error('http ' + r.status); g.tipo = 'geral'; throw g; }
        return r.json();
      }, function (err) { clearTimeout(timer); throw err; });
  }
  function apCarregar(fresco) {
    var f = ap.filtro, q = new URLSearchParams();
    if (f.pais) q.set('pais', f.pais); if (f.bu) q.set('bu', f.bu); if (f.idade !== 'todas') q.set('idade', f.idade);
    return apBuscar('api/aprovacoes' + (q.toString() ? '?' + q.toString() : ''))
      .then(function (j) { ap.dados = j; if (fresco === true) { ap.decididos = {}; toast(S.t('t01.atualizada')); } apRender(); })
      .catch(function (err) {
        if (fresco === 'sil' && ap.dados) return;
        if (!err.tipo && err.name !== 'AbortError' && !(err instanceof TypeError && /fetch/i.test(err.message))) console.error('[aip-goals] aprovacoes:', err);
        var tipo = err.tipo || (err.name === 'AbortError' ? 'tempo' : 'rede');
        if (tipo === 'acesso') return apEstado('acesso');
        $('apErroTxt').textContent = S.t({ tempo: 'est.erroTempo', limite: 'est.erroLimite', rede: 'est.erroRede' }[tipo] || 'est.erroGeral');
        apEstado('erro');
      });
  }
  // Fila sem os cards já decididos nesta sessão (RN-06: a decisão tira o card da fila do grupo)
  function apItens() { return ((ap.dados && ap.dados.itens) || []).filter(function (it) { return !ap.decididos[it.card]; }); }
  function apItem(card) { return apItens().filter(function (it) { return it.card === card; })[0]; }
  /* A JANELA do ciclo no lugar do número do nível (03/12/2026).
     O fluxo é definido pelas etapas cadastradas em Administração > Ciclo, e é
     o nome da etapa que as pessoas reconhecem ("1st Approval | P&CI and COO"),
     não "Nível 1". Sem janela cadastrada (dado antigo), cai no nível. */
  function apJanelaNome(n) {
    return n && n.janela && n.janela.nome ? n.janela.nome : S.t('cf.niv.nivelN', { n: n ? n.no : '' });
  }
  function apJanelaDica(n) {
    if (!n) return '';
    var j = n.janela, partes = [n.nome];
    if (j && (j.ini || j.fim)) partes.push(S.t('cf.de') + ' ' + dataCurta(j.ini) + ' ' + S.t('cf.ate') + ' ' + dataCurta(j.fim));
    if (j && j.nome) partes.push(S.t('cf.niv.nivelN', { n: n.no }));
    return partes.filter(Boolean).join(' · ');
  }
  function apRender() {
    var d = ap.dados; if (!d) return;
    apEstado('ok');
    apRenderUnidade(); apRenderIdade(); apRenderMassa();
    var itens = apItens();
    // Card do endereço fora da fila filtrada (ou já decidido): abre o primeiro da fila
    if (!apItem(ap.sel)) { ap.sel = itens.length ? itens[0].card : ''; ap.card = null; }
    var par = d.parametros || {};
    $('apCont').textContent = S.fmt(itens.length, 0);
    $('apFilaSub').textContent = S.t('ap.filaSub');
    $('apLista').innerHTML = itens.map(function (it) {
      var m = it.meta, parado = it.idade >= (par.diasParado || 3);
      var info = [esc(S.t('versao', { n: S.fmt(it.versao || 1, 0) })), it.contribuidor ? esc(it.contribuidor) : '', esc(S.t('ap.desde', { d: dataCurta(it.desde) }))].filter(Boolean).join(' · ');
      return '<li><button type="button" class="ap-item" data-card="' + esc(it.card) + '" aria-current="' + (it.card === ap.sel) + '">' +
        '<span class="ap-item-bu">' + esc(it.bu.sigla) + ' <span>· ' + esc(it.card) + '</span></span>' +
        '<span class="ap-idade' + (parado ? ' is-parado' : '') + '" title="' + esc(S.t('ap.diasFull', { n: S.fmt(it.idade, 0) })) + '">' + ico('i-clock') + '<span aria-hidden="true">' + esc(it.idade ? S.t('ap.dias', { n: S.fmt(it.idade, 0) }) : S.t('ap.hoje')) + '</span><span class="sr-only">' + esc(S.t('ap.diasFull', { n: S.fmt(it.idade, 0) })) + '</span></span>' +
        '<p class="ap-item-tit">' + esc((m.numero ? String(m.numero).padStart(2, '0') : 'COO') + ' · ' + m.titulo) + '</p>' +
        '<span class="ap-item-info">' + info +
          (it.nivelAprov ? '<span class="ap-tag is-nivel" title="' + esc(apJanelaDica(it.nivelAprov)) + '">' + esc(apJanelaNome(it.nivelAprov)) + '</span>' : '') +
          (it.resubmissao ? '<span class="ap-tag is-resub">' + esc(S.t('ap.resub')) + '</span>' : '') +
          (!it.podeDecidir ? '<span class="ap-tag is-rn12" title="' + esc(S.t('ap.rn12Curto')) + '">' + ico('i-lock') + esc(S.t('ap.voceEditou')) + '</span>' : '') +
        '</span></button></li>';
    }).join('');
    var semFiltro = !ap.filtro.pais && !ap.filtro.bu && ap.filtro.idade === 'todas';
    $('apVazio').hidden = itens.length > 0; $('apLista').hidden = !itens.length;
    $('apVazioTit').textContent = S.t(Object.keys(ap.decididos).length && !itens.length ? 'ap.filaVazia' : 'ap.vazioTit');
    $('apVazioTxt').textContent = S.t(semFiltro ? 'ap.vazioTxt' : 'ap.vazioFiltroTxt');
    $('apAtualizado').textContent = d.atualizadoEm ? S.t('t01.atualizado', { d: S.dataHora(new Date(d.atualizadoEm)) }) : '';
    apGravar();
    if (ap.sel && (!ap.card || ap.card.card !== ap.sel) && !ap.carregandoCard) apAbrir(ap.sel); else apRenderFicha();
  }
  // ── Aprovação em massa (T14) ──
  // Mesmo desenho do bloco de Exceptions da Administração: escolhe o nível,
  // marca as unidades e aprova — de uma vez para todas as metas da unidade que
  // estão na fila, ou só para as metas marcadas.
  //
  // Só aprova. Devolver continua card a card, na ficha: exige seção marcada
  // para ajuste e o comentário de cada uma.
  //
  // A fila já diz, por card, se a pessoa pode decidir (RN-12 e nível de
  // direcionamento). O que ela não pode decidir nem aparece aqui para marcar.
  function apMassaItens() { return apItens().filter(function (it) { return it.podeDecidir; }); }
  function apMassaNiveis() {
    var ns = {};
    apMassaItens().forEach(function (it) { ns[it.nivelUn || 4] = true; });
    return Object.keys(ns).map(Number).sort(function (a, b) { return a - b; });
  }
  function apMassaUnidades(n) {
    var vistas = {}, saida = [];
    apMassaItens().forEach(function (it) {
      if ((it.nivelUn || 4) !== n || vistas[it.bu.sigla]) return;
      vistas[it.bu.sigla] = true; saida.push({ sigla: it.bu.sigla, pais: it.bu.pais || '' });
    });
    return saida.sort(function (a, b) { return String(a.sigla).localeCompare(String(b.sigla)); });
  }
  /** Os cards que o botão vai aprovar, com a marcação de agora. */
  function apMassaEscolhidos() {
    var m = ap.massa;
    return apMassaItens().filter(function (it) {
      if ((it.nivelUn || 4) !== m.nivel || !m.un[it.bu.sigla]) return false;
      return m.modo === 'todas' || !!m.metas[it.meta.numero];
    });
  }
  /** A barra na tela: um botão que abre o pop-up e, ao lado, o que sobrou da
   *  última aprovação em massa (quantos foram, quantos ficaram de fora). */
  function apRenderMassa() {
    var m = ap.massa, barra = $('apMassa'), niveis = apMassaNiveis();
    // O botão aparece para quem decide SEMPRE, inclusive com a fila vazia:
    // escondê-lo fazia o recurso sumir sem explicação, e quem nunca viu a
    // fila cheia não descobria que ele existe. Sem nada para aprovar, ele
    // fica desligado e o texto ao lado diz por quê. Quem não decide (o
    // administrador, por exemplo) continua sem ver.
    if (!ap.dados || !ap.dados.decisor) { barra.hidden = true; m.un = {}; m.metas = {}; if (apMassaAberto()) apMassaFechar(); return; }
    barra.hidden = false;
    var quantos = apMassaItens().length;
    var pil = $('apMassaN');
    pil.textContent = S.fmt(quantos, 0);
    pil.hidden = !quantos;
    $('apMassaAbrir').disabled = !quantos;
    $('apMassaAbrir').setAttribute('title', S.t(quantos ? 'ap.massaBotaoDica' : 'ap.massaBotaoVazio', { n: S.fmt(quantos, 0) }));
    $('apMassaResumo').textContent = quantos
      ? S.t('ap.massaFila', { n: S.fmt(quantos, 0) }) + (m.pulados.length ? ' · ' + S.t('ap.massaPulados', { n: S.fmt(m.pulados.length, 0) }) : '')
      : S.t('ap.massaBotaoVazio');
    if (!niveis.length) { m.un = {}; m.metas = {}; if (apMassaAberto()) apMassaFechar(); return; }
    if (!apMassaAberto()) return;
    apRenderMassaDlg();
  }
  function apMassaAberto() { return $('apMassaDlg').hasAttribute('open'); }
  function apMassaAbrir() {
    var m = ap.massa;
    m.pulados = [];
    ap.massaOrigem = document.activeElement;
    var d = $('apMassaDlg');
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    apRenderMassaDlg();
    var p = $('apMassaCard').querySelector('input, button'); if (p) p.focus();
  }
  function apMassaFechar() {
    var d = $('apMassaDlg');
    if (d.close) d.close(); else d.removeAttribute('open');
    if (ap.massaOrigem && ap.massaOrigem.focus) ap.massaOrigem.focus();
  }
  function apRenderMassaDlg() {
    var m = ap.massa, niveis = apMassaNiveis();
    if (!niveis.length) { apMassaFechar(); return; }
    if (niveis.indexOf(m.nivel) < 0) { m.nivel = niveis.indexOf(4) >= 0 ? 4 : niveis[0]; m.un = {}; m.metas = {}; }
    var uns = apMassaUnidades(m.nivel);
    // Unidade que saiu da fila (decidida, filtrada) não fica marcada no escuro
    Object.keys(m.un).forEach(function (k) { if (!uns.some(function (u) { return u.sigla === k; })) delete m.un[k]; });
    var todas = uns.length && uns.every(function (u) { return m.un[u.sigla]; });

    var segNiv = niveis.length > 1 ? '<div class="seg cf-niveis cf-exc-niveis" role="group" aria-label="' + esc(S.t('ap.massaNivelAria')) + '">' + niveis.map(function (n) {
      return '<button type="button" data-ap-massa-nivel="' + n + '" aria-pressed="' + (n === m.nivel) + '">' + esc(cfExcNivelNome(n)) + '</button>';
    }).join('<span class="cf-niv-seta" aria-hidden="true">›</span>') + '</div>' : '';

    var marcadas = uns.filter(function (u) { return m.un[u.sigla]; });
    var caixas = uns.map(function (u) {
      var n = apMassaItens().filter(function (it) { return (it.nivelUn || 4) === m.nivel && it.bu.sigla === u.sigla; }).length;
      return '<label class="cf-exc-bu"><input type="checkbox" data-ap-massa-un="' + esc(u.sigla) + '"' + (m.un[u.sigla] ? ' checked' : '') + '> ' +
        esc(u.sigla) + ' <small class="cf-exc-qtd">' + esc(S.fmt(n, 0)) + '</small></label>';
    }).join('') + '<button type="button" class="cf-link" id="apMassaTodas">' + esc(S.t(todas ? 'cf.excNenhum' : 'cf.excTodos')) + '</button>';

    // Metas das unidades marcadas, uma por linha (número e título), como no
    // bloco de Exceptions: uma lista só, sem repetir por unidade.
    var porMeta = {};
    apMassaItens().forEach(function (it) {
      if ((it.nivelUn || 4) !== m.nivel || !m.un[it.bu.sigla]) return;
      var k = porMeta[it.meta.numero] = porMeta[it.meta.numero] || { numero: it.meta.numero, titulo: it.meta.titulo, uns: [] };
      if (k.uns.indexOf(it.bu.sigla) < 0) k.uns.push(it.bu.sigla);
    });
    var listaMetas = Object.keys(porMeta).map(function (k) { return porMeta[k]; }).sort(function (a, b) { return a.numero - b.numero; });
    Object.keys(m.metas).forEach(function (k) { if (!porMeta[k]) delete m.metas[k]; });
    var todasM = listaMetas.length && listaMetas.every(function (x) { return m.metas[x.numero]; });
    var htmlMetas = listaMetas.length ? '<div class="cf-exc-mcab"><span>' + esc(S.t('ap.massaMetasN', { n: S.fmt(listaMetas.length, 0) })) + '</span>' +
        '<button type="button" class="cf-link" id="apMassaMetasTodas">' + esc(S.t(todasM ? 'cf.excNenhum' : 'cf.excTodos')) + '</button></div>' +
        '<ul class="cf-exc-mlista">' + listaMetas.map(function (x) {
          return '<li><label><input type="checkbox" data-ap-massa-meta="' + x.numero + '"' + (m.metas[x.numero] ? ' checked' : '') + '>' +
            '<span class="cf-exc-n">' + esc(String(x.numero).padStart(2, '0')) + '</span><span class="cf-exc-mtit">' + esc(x.titulo) + '</span>' +
            (marcadas.length > 1 ? '<small class="cf-exc-muns">' + esc(x.uns.length === marcadas.length ? S.t('cf.excEmTodas') : x.uns.join(', ')) + '</small>' : '') + '</label></li>';
        }).join('') + '</ul>'
      : '<p class="cf-mudo">' + esc(S.t('ap.massaSemMetas')) + '</p>';

    var modoHtml = '<div class="cf-exc-modo" role="radiogroup" aria-label="' + esc(S.t('cf.excAplicarA')) + '"><span class="cf-rot">' + esc(S.t('cf.excAplicarA')) + '</span>' +
      ['todas', 'metas'].map(function (v) {
        return '<label><input type="radio" name="apMassaModo" value="' + v + '"' + (m.modo === v ? ' checked' : '') + '> ' + esc(S.t(v === 'todas' ? 'ap.massaTodasMetas' : 'ap.massaSoMetas')) + '</label>';
      }).join('') + '</div>' +
      (m.modo === 'metas' ? '<div class="cf-exc-metas" role="group" aria-label="' + esc(S.t('ap.massaSoMetas')) + '">' +
        (marcadas.length ? htmlMetas : '<p class="cf-mudo">' + esc(S.t('cf.excMarqueUn')) + '</p>') + '</div>' : '');

    var n = apMassaEscolhidos().length;
    var pulados = m.pulados.length ? '<p class="ap-massa-pulados">' + ico('i-alert') + esc(S.t('ap.massaPulados', { n: S.fmt(m.pulados.length, 0) }) + ' ' +
      m.pulados.slice(0, 6).map(function (p) { return p.card + ' (' + S.t('ap.massaMot.' + String(p.motivo || 'outro').toLowerCase()) + ')'; }).join(', ')) + '</p>' : '';

    $('apMassaCard').innerHTML =
      '<div class="ap-massa-cab"><h3 class="cf-card-tit" id="apMassaTit">' + ico('i-st-aprovado') + esc(S.t('ap.massaTit')) + '</h3>' +
        '<span class="ap-massa-conta">' + esc(S.t('ap.massaFila', { n: S.fmt(apMassaItens().length, 0) })) + '</span></div>' +
      '<p class="cf-ajuda">' + esc(S.t('ap.massaAjuda')) + '</p>' + segNiv +
      '<div class="cf-exc-sites" role="group" aria-label="' + esc(S.t('ap.massaUnidades')) + '">' + caixas + '</div>' + modoHtml +
      '<label class="cf-campo ap-massa-coment"><span class="cf-rot">' + esc(S.t('ap.massaComentario')) + ' <small class="cf-mudo">' + esc(S.t('cf.opcional')) + '</small></span>' +
        '<textarea class="cf-in" id="apMassaComent" rows="2" maxlength="2000" placeholder="' + esc(S.t('ap.massaComentarioPh')) + '">' + esc(m.comentario) + '</textarea></label>' +
      '<div class="ap-massa-acoes">' +
        '<button type="button" class="btn" id="apMassaAprovar"' + (n && !m.enviando ? '' : ' disabled') + '>' + ico('i-st-aprovado') +
          esc(m.enviando ? S.t('ap.massaEnviando') : S.t('ap.massaAprovar', { n: S.fmt(n, 0) })) + '</button>' +
        '<button type="button" class="btn btn-sec" id="apMassaFechar">' + esc(S.t('gc.cancelar')) + '</button>' +
        '<span class="ap-massa-conta">' + (n ? '<b>' + esc(S.fmt(n, 0)) + '</b> ' + esc(S.t('ap.massaMarcados'))
          : esc(S.t(marcadas.length && m.modo === 'metas' ? 'ap.massaMarqueMeta' : 'ap.massaMarqueAlgo'))) + '</span>' +
      '</div>' + pulados;
  }
  // Confirmação antes de aprovar em massa: a decisão é final, e aqui ela vale
  // para vários cards de uma vez.
  function apMassaConfirmar() {
    var escolhidos = apMassaEscolhidos(); if (!escolhidos.length || ap.massa.enviando) return;
    var porUn = {};
    escolhidos.forEach(function (it) { porUn[it.bu.sigla] = (porUn[it.bu.sigla] || 0) + 1; });
    $('apDlgTit').textContent = S.t('ap.massaConfTit', { n: S.fmt(escolhidos.length, 0) });
    $('apDlgCorpo').innerHTML = '<p class="cf-ajuda">' + esc(S.t('ap.massaConfTxt')) + '</p>' +
      '<ul class="gc-com-lista">' + Object.keys(porUn).sort().map(function (u) {
        return '<li><p class="gc-com-cab"><b>' + esc(u) + '</b> · ' + esc(S.t('ap.massaConfN', { n: S.fmt(porUn[u], 0) })) + '</p></li>';
      }).join('') + '</ul>' +
      '<div class="ap-dlg-acoes"><button type="button" class="btn btn-sec" data-ap-dlg-cancelar>' + esc(S.t('gc.cancelar')) + '</button>' +
      '<button type="button" class="btn" data-ap-massa-ok>' + esc(S.t('ap.massaConfOk', { n: S.fmt(escolhidos.length, 0) })) + '</button></div>';
    ap.dlgId = ''; ap.dlgOrigem = document.activeElement;
    var dlg = $('apDlg'); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    var ok = $('apDlgCorpo').querySelector('[data-ap-massa-ok]'); if (ok) ok.focus();
  }
  function apMassaEnviar() {
    var escolhidos = apMassaEscolhidos(); if (!escolhidos.length || ap.massa.enviando) return;
    ap.massa.enviando = true; ap.massa.pulados = []; apRenderMassa();
    fetch('api/aprovacoes/em-massa', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ cards: escolhidos.map(function (it) { return it.card; }), comentario: ap.massa.comentario.trim() }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (x) {
        ap.massa.enviando = false;
        if (x.status !== 200) { toast(x.j.error || S.t('est.erroGeral'), true); apRenderMassa(); return; }
        // Os aprovados saem da fila (RN-06), como na decisão individual
        (x.j.cards || []).forEach(function (c) { ap.decididos[c.card] = 'aprovar'; });
        ap.massa.pulados = x.j.pulados || [];
        ap.massa.un = {}; ap.massa.metas = {}; ap.massa.comentario = '';
        apMassaFechar();
        var rest = apItens();
        avisoSucesso(S.t('ap.massaOkTit', { n: S.fmt(x.j.aprovados || 0, 0) }),
          (rest.length ? (rest.length === 1 ? S.t('ap.restante1') : S.t('ap.restantes', { n: S.fmt(rest.length, 0) })) : S.t('ap.filaVazia')) +
          (ap.massa.pulados.length ? ' ' + S.t('ap.massaPulados', { n: S.fmt(ap.massa.pulados.length, 0) }) : ''));
        if (!apItem(ap.sel)) { ap.sel = rest.length ? rest[0].card : ''; ap.card = null; }
        apRender();
      })
      .catch(function () { ap.massa.enviando = false; toast(S.t('est.erroRede'), true); apRenderMassa(); });
  }
  $('apMassaAbrir').addEventListener('click', apMassaAbrir);
  $('apMassaDlg').addEventListener('cancel', function (e) { e.preventDefault(); apMassaFechar(); });
  $('apMassaCard').addEventListener('click', function (e) {
    var m = ap.massa, t = e.target;
    if (t.id === 'apMassaTodas') {
      var uns = apMassaUnidades(m.nivel), todas = uns.length && uns.every(function (u) { return m.un[u.sigla]; });
      m.un = {}; if (!todas) uns.forEach(function (u) { m.un[u.sigla] = true; });
      m.metas = {}; apRenderMassa(); return;
    }
    if (t.id === 'apMassaMetasTodas') {
      var cx = $('apMassaCard').querySelectorAll('[data-ap-massa-meta]');
      var todasM = cx.length && Array.prototype.every.call(cx, function (c) { return m.metas[c.getAttribute('data-ap-massa-meta')]; });
      m.metas = {}; if (!todasM) Array.prototype.forEach.call(cx, function (c) { m.metas[c.getAttribute('data-ap-massa-meta')] = true; });
      apRenderMassa(); return;
    }
    if (t.id === 'apMassaAprovar') { apMassaConfirmar(); return; }
    if (t.id === 'apMassaFechar') { apMassaFechar(); return; }
    var bn = t.closest ? t.closest('[data-ap-massa-nivel]') : null;
    if (bn) { m.nivel = Number(bn.getAttribute('data-ap-massa-nivel')); m.un = {}; m.metas = {}; apRenderMassa(); }
  });
  $('apMassaCard').addEventListener('change', function (e) {
    var m = ap.massa, t = e.target;
    if (t.hasAttribute('data-ap-massa-un')) { var u = t.getAttribute('data-ap-massa-un'); if (t.checked) m.un[u] = true; else delete m.un[u]; m.metas = {}; apRenderMassa(); return; }
    if (t.hasAttribute('data-ap-massa-meta')) { var k = t.getAttribute('data-ap-massa-meta'); if (t.checked) m.metas[k] = true; else delete m.metas[k]; apRenderMassa(); return; }
    if (t.name === 'apMassaModo') { m.modo = t.value; apRenderMassa(); }
  });
  // O comentário não redesenha o bloco a cada tecla: perderia o cursor
  $('apMassaCard').addEventListener('input', function (e) {
    if (e.target.id === 'apMassaComent') ap.massa.comentario = e.target.value;
  });
  function apRenderIdade() {
    $('apIdade').innerHTML = AP_IDADES.map(function (k) { return '<button type="button" data-idade="' + k + '" aria-pressed="' + (ap.filtro.idade === k) + '">' + esc(S.t('ap.idade.' + k)) + '</button>'; }).join('');
  }
  // Seletor País › BU (mesmo componente do Painel; opções = BUs do ciclo)
  function apRenderUnidade() {
    var c = (ap.dados && ap.dados.ciclo) || {}, porPais = {}, f = ap.filtro;
    (c.bus || []).forEach(function (b) { (porPais[b.pais] = porPais[b.pais] || []).push(b.sigla); });
    $('apUnitPais').textContent = f.pais ? cfEscopoNome(f.pais) : S.t('f.todos');
    $('apUnitSep').hidden = !f.pais;
    $('apUnitSite').textContent = f.pais ? (f.bu || S.t('f.todas')) : '';
    $('apPaises').innerHTML = [''].concat(Object.keys(porPais)).map(function (pz) { return '<button type="button" data-pais="' + esc(pz) + '" aria-pressed="' + (pz === f.pais) + '">' + esc(pz ? cfEscopoNome(pz) : S.t('f.todos')) + '</button>'; }).join('');
    $('apBus').innerHTML = f.pais ? [''].concat(porPais[f.pais] || []).map(function (b) { return '<button type="button" data-bu="' + esc(b) + '" aria-pressed="' + (b === f.bu) + '">' + esc(b || S.t('f.todas')) + '</button>'; }).join('') : '';
  }
  function apAbrirUnidade(sim) {
    $('apUnitPop').hidden = !sim; $('apUnitTrigger').setAttribute('aria-expanded', String(sim));
    if (sim) { var x = $('apUnitPop').querySelector('[aria-pressed="true"]') || $('apUnitPop').querySelector('button'); if (x) x.focus(); }
  }
  function apTrocarFiltro() { ap.sel = ''; ap.card = null; apGravar(); apCarregar(false); }
  $('apUnitTrigger').addEventListener('click', function () { apAbrirUnidade($('apUnitPop').hidden); });
  $('apPaises').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    ap.filtro.pais = b.getAttribute('data-pais'); ap.filtro.bu = '';
    apRenderUnidade(); apTrocarFiltro();
    if (!ap.filtro.pais) { apAbrirUnidade(false); $('apUnitTrigger').focus(); } else { var x = $('apBus').querySelector('button'); if (x) x.focus(); }
  });
  $('apBus').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    ap.filtro.bu = b.getAttribute('data-bu');
    apAbrirUnidade(false); $('apUnitTrigger').focus(); apTrocarFiltro();
  });
  document.addEventListener('click', function (e) { if (e.target.isConnected && !$('apUnitPop').hidden && !$('apUnit').contains(e.target)) apAbrirUnidade(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('apUnitPop').hidden) { apAbrirUnidade(false); $('apUnitTrigger').focus(); } });
  $('apIdade').addEventListener('click', function (e) { var b = e.target.closest('[data-idade]'); if (!b || b.getAttribute('data-idade') === ap.filtro.idade) return; ap.filtro.idade = b.getAttribute('data-idade'); apTrocarFiltro(); });
  $('apLista').addEventListener('click', function (e) {
    var b = e.target.closest('[data-card]'); if (!b) return;
    var c = b.getAttribute('data-card'); if (c === ap.sel && ap.card) return;
    ap.sel = c; apAbrir(c);
    document.querySelectorAll('#apLista .ap-item').forEach(function (x) { x.setAttribute('aria-current', String(x.getAttribute('data-card') === c)); });
    apGravar();
    if (window.matchMedia('(max-width: 1080px)').matches) $('apAnalise').scrollIntoView({ block: 'start' });
  });
  // Ficha em análise: Goal Card e, se for resubmissão, a versão anterior (o "antes" das seções alteradas)
  function apAbrir(card) {
    var n = ++ap.pedido;
    ap.card = null; ap.antes = null; ap.erroCard = false; ap.carregandoCard = true;
    ap.revisao = {}; ap.abertos = {}; ap.rascunhos = {}; ap.ajustes = {}; ap.devolvendo = false; ap.comentario = ''; ap.confirma = ''; ap.erros = [];
    apRenderFicha();
    apBuscar('api/goal-card?card=' + encodeURIComponent(card))
      .then(function (j) {
        if (n !== ap.pedido) return null;
        ap.card = j;
        return j.versao > 1 ? apBuscar('api/versoes?card=' + encodeURIComponent(card)).catch(function () { return null; }) : null;
      })
      .then(function (v) {
        if (n !== ap.pedido) return;
        if (v && v.versoes && ap.card) {
          var ant = v.versoes.filter(function (x) { return x.versao === ap.card.versao - 1; })[0];
          ap.antes = ant ? { versao: ant.versao, secoes: ant.secoes } : null;
        }
        ap.carregandoCard = false; apRenderFicha();
      })
      .catch(function (err) {
        if (n !== ap.pedido) return;
        if (!err.tipo && err.name !== 'AbortError' && !(err instanceof TypeError && /fetch/i.test(err.message))) console.error('[aip-goals] aprovacoes card:', err);
        ap.carregandoCard = false; ap.erroCard = true; apRenderFicha();
      });
  }
  // Valor de uma seção em texto (para o "antes"), no mesmo formato da comparação da T06
  function apTexto(sec, id) { var c = vsCampos(sec || {}).filter(function (x) { return x.id === id; })[0]; return c ? (c.v || '') : ''; }
  function apValor(d, id) {
    var s = d.secoes || {}, m = d.meta;
    var texto = function (v) { return v ? '<p class="gc-texto">' + esc(v) + '</p>' : '<p class="gc-vazio">' + esc(S.t('gc.naoPreenchido')) + '</p>'; };
    if (id === 'ruler') {
      var r = s.ruler || {};
      var col = function (k) { return '<div class="gc-regua-col"><span class="gc-rot">' + esc(S.t('gc.regua.' + k)) + '</span><b>' + esc(r[k] == null || r[k] === '' ? '—' : S.fmt(Number(r[k]), Number(r[k]) % 1 ? 1 : 0)) + '</b></div>'; };
      return '<div class="gc-regua">' + col('min') + col('meta') + col('exc') + '</div><p class="gc-regua-nota">' + esc(S.t('gc.pol.' + m.polaridade)) + (s.unit ? ' · ' + esc(s.unit) : '') + '</p>';
    }
    if (id === 'area') {
      var a = s.area || {};
      return '<div class="gc-duas"><div><span class="gc-rot">' + esc(S.t('gc.area')) + '</span>' + texto(a.area) + '</div><div><span class="gc-rot">' + esc(S.t('gc.responsavel')) + '</span>' + texto(a.responsavel) + '</div></div>';
    }
    if (id === 'exceptions') {
      var e = s.exceptions || {};
      return (e.padrao ? '<p class="gc-padrao"><span class="gc-rot">' + esc(S.t('gc.textoPadrao')) + '</span>' + esc(e.padrao) + '</p>' : '') + '<span class="gc-rot">' + esc(S.t('gc.excecoesBu')) + '</span>' + texto(e.bu);
    }
    return texto(s[id]);
  }
  function apComentarios(d, id) {
    var coms = (d.comentarios || []).filter(function (k) { return k.secao === id; });
    var item = function (k) { return '<li><p class="gc-com-cab"><b>' + esc(k.autor) + '</b> · ' + esc(S.t('gc.papel.' + k.papel)) + ' · ' + esc(dataCurta(k.quando)) + '</p><p class="gc-com-txt">' + esc(k.texto) + '</p>' +
      ((k.respostas || []).length ? '<ul class="gc-com-resp">' + k.respostas.map(item).join('') + '</ul>' : '') + '</li>'; };
    var max = (ap.dados && ap.dados.parametros && ap.dados.parametros.maxComentario) || 2000;
    return '<div class="ap-coms" id="apComs-' + id + '"' + (ap.abertos[id] ? '' : ' hidden') + '>' +
      (coms.length ? '<ul class="gc-com-lista">' + coms.map(item).join('') + '</ul>' : '') +
      '<div class="ap-com-novo"><label class="sr-only" for="apComTxt-' + id + '">' + esc(S.t('ap.novoCom')) + '</label>' +
      '<textarea class="cf-in" id="apComTxt-' + id + '" data-com-txt="' + id + '" rows="2" maxlength="' + max + '" placeholder="' + esc(S.t('ap.novoCom')) + '">' + esc(ap.rascunhos[id] || '') + '</textarea>' +
      '<div class="gc-acoes"><button type="button" class="btn btn-sec" data-com-cancelar="' + id + '">' + esc(S.t('ap.cancelar')) + '</button><button type="button" class="btn" data-com-publicar="' + id + '"' + ((ap.rascunhos[id] || '').trim() ? '' : ' disabled') + '>' + esc(S.t('ap.publicar')) + '</button></div></div></div>';
  }
  function apRenderFicha() {
    var alvo = $('apFicha');
    if (!ap.sel) { alvo.innerHTML = apItens().length ? '<div class="estado"><p class="estado-txt">' + esc(S.t('ap.selecione')) + '</p></div>' : ''; return; }
    if (ap.carregandoCard && !ap.card) { alvo.innerHTML = '<div class="estado" aria-busy="true"><p class="estado-txt">' + esc(S.t('ap.carregando')) + '</p></div>'; return; }
    if (ap.erroCard || !ap.card) { alvo.innerHTML = '<div class="estado estado-erro"><p class="estado-tit">' + esc(S.t('ap.erroCard')) + '</p><button type="button" class="btn" data-ap-tentar>' + esc(S.t('est.tentar')) + '</button></div>'; return; }
    var d = ap.card, m = d.meta, it = apItem(d.card) || {}, pode = it.podeDecidir !== false && d.estado === 'em_aprovacao';
    var alt = (d.alteradasDesde && d.alteradasDesde.secoes) || [];
    var nomes = alt.map(function (id) { return GC_NOMES[id]; }).join(', ');
    var revs = GC_SECOES.map(function (id) { return ap.revisao[id]; }), nOk = revs.filter(function (v) { return v === 'ok'; }).length, nAj = revs.filter(function (v) { return v === 'ajustar'; }).length, t = GC_SECOES.length;
    var cab = '<header class="ap-cab ap-cab-gc"><div class="ap-cab-txt">' +
      '<p class="ab-eyebrow">Vale Base Metals<span class="ab-ponto" aria-hidden="true"></span>' + esc(d.ciclo && d.ciclo.nome ? S.t('nav.ciclo') + ' ' + d.ciclo.nome : '') + '</p>' +
      '<h3 class="p2-titulo ap-tit" id="apTitCard" tabindex="-1"><span class="ab-nome">Goal Card</span><span class="ab-ano">' + esc(m.numero ? String(m.numero).padStart(2, '0') : 'COO') + '</span></h3>' +
      '<p class="gc-meta-tit">' + gcTituloSite(d.bu, m.titulo) + '</p>' +
      '<div class="ap-cab-links">' +
      (d.versao ? '<button type="button" class="btn btn-sec cf-mini gc-link" data-ap-vs>' + ico('i-history') + esc(S.t(d.versao === 1 ? 'vs.link1' : 'vs.link', { n: d.versao })) + '</button>' : '') +
      '<button type="button" class="btn btn-sec cf-mini gc-link" data-ap-log>' + ico('i-tasks') + esc(S.t('vs.historico')) + '</button></div></div></header>';
    // As versões e o que mudou aparecem só no botão Versões (popup); aqui fica só o aviso da RN-12
    var aviso = (it.nivelAprov ? '<p class="ap-aviso is-nivel" role="note">' + ico('i-clock') + '<span>' + esc(S.t('ap.aguardaJanela', { e: apJanelaNome(it.nivelAprov), a: it.nivelAprov.nome })) + '</span></p>' : '') + (!pode ? '<p class="ap-aviso is-rn12" role="note">' + ico('i-lock') + '<span>' + esc(S.t(((dados && dados.usuario && dados.usuario.papeis) || []).some(function (r) { return r.papel === 'aprovador' || r.papel === 'pci_coo'; }) ? 'gc.rn12' : 'ap.adminSoVe')) + '</span></p>' : '');
    var nMarc = GC_SECOES.filter(function (id) { return ap.revisao[id] === 'ajustar'; }).length;
    var prog = pode ? '<p class="ap-prog-txt">' + ico('i-pen') + esc(nMarc ? S.t('ap.nMarcadas', { n: S.fmt(nMarc, 0) }) : S.t('ap.marqueAjuste')) + '</p>' : '';
    var linhas = GC_SECOES.map(function (id) {
      var rv = ap.revisao[id] || '', mudou = alt.indexOf(id) >= 0;
      var coms = (d.comentarios || []).filter(function (k) { return k.secao === id; });
      var nCom = coms.reduce(function (s2, k) { return s2 + 1 + (k.respostas || []).length; }, 0);
      var antes = null;
      var chips = '';
      // Ações do item: lápis = marcar para ajuste (exige comentário); balão = há comentário na seção (sem texto)
      var temExc = id !== 'exceptions' || !!(((d.secoes || d.campos || {}).exceptions || {}).bu || '').toString().trim();
      var rev = '<div class="ap-rev">' + (pode && temExc ? '<button type="button" class="ap-aj-btn" data-ajustar="' + id + '" aria-haspopup="dialog" aria-pressed="' + (rv === 'ajustar') + '" title="' + esc(S.t('ap.ajustarItem')) + '" aria-label="' + esc(S.t('ap.ajustarItem') + ': ' + GC_NOMES[id]) + '">' + ico('i-pen') + '</button>' : '') +
        (nCom ? '<button type="button" class="gc-com-btn tem ap-com-ic" data-com-abrir="' + id + '" aria-haspopup="dialog" title="' + esc(S.t('gc.verComs', { n: S.fmt(nCom, 0), s: GC_NOMES[id] })) + '" aria-label="' + esc(S.t('gc.verComs', { n: S.fmt(nCom, 0), s: GC_NOMES[id] })) + '">' + ico('i-comment') + '</button>' : '') + '</div>';
      // Ajuste marcado: resumo curto sob o item (o texto completo abre no popup do lápis)
      var aj = rv === 'ajustar' ? '<p class="ap-aj-resumo">' + ico('i-pen') + '<span>' + esc((ap.ajustes[id] || '').trim() || S.t('ap.ajPendente')) + '</span></p>' : '';
      var lista = '';
      return '<div class="gc-f-linha' + (rv === 'ok' ? ' is-rev-ok' : rv === 'ajustar' ? ' is-rev-ajustar' : '') + '" id="apSec-' + id + '" role="group" aria-labelledby="apSecTit-' + id + '">' +
        '<div class="gc-f-rot"><span class="gc-f-nome" id="apSecTit-' + id + '">' + esc(GC_NOMES[id]) + '</span>' + (id === 'exceptions' ? gcSelo('ciclo') : '') + '<span class="chips">' + chips + '</span></div>' +
        '<div class="gc-f-val">' + apValor(d, id) + (antes != null ? '<p class="ap-antes"><b>' + esc(S.t('ap.antes', { v: S.fmt(ap.antes.versao, 0) })) + '</b><del>' + esc(antes || S.t('gc.naoPreenchido')) + '</del></p>' : '') + '</div>' +
        '<div class="gc-f-acoes">' + rev + '</div>' + aj + lista + '</div>';
    }).join('');
    var dec = '';
    if (pode) {
      var min = (ap.dados.parametros && ap.dados.parametros.minComentario) || 10, n = ap.comentario.trim().length;
      var erros = ap.erros.map(function (e) { return '<p class="gc-erro" role="alert">' + ico('i-alert') + esc(S.t('gc.erro.' + e, { n: S.fmt(min, 0) })) + '</p>'; }).join('');
      var conf = ap.confirma;
      // Botões à direita; o comentário só aparece ao devolver (aprovar não pede comentário)
      var btns = ap.devolvendo
        ? '<button type="button" class="btn" data-decidir="devolver"' + (ap.enviando ? ' disabled' : '') + '>' + esc(S.t('ap.confirmarDev')) + '</button><button type="button" class="btn btn-sec" data-ap-dev-cancelar>' + esc(S.t('gc.cancelar')) + '</button>'
        : '<button type="button" class="btn" data-decidir="aprovar"' + (ap.enviando ? ' disabled' : '') + '>' + esc(S.t('gc.acao.aprovar')) + '</button><button type="button" class="btn btn-sec" data-decidir="devolver"' + (ap.enviando ? ' disabled' : '') + '>' + esc(S.t('gc.acao.devolver')) + '</button>';
      dec = '<div class="ap-decisao">' +
        (ap.devolvendo ? '<div class="ap-decisao-txt"><label for="apComentario">' + esc(S.t('gc.comentario')) + ' <small class="cf-mudo">' + esc(S.t('cf.opcional')) + '</small></label><textarea class="cf-in" id="apComentario" rows="3" maxlength="' + ((ap.dados.parametros && ap.dados.parametros.maxComentario) || 2000) + '" aria-describedby="apComCont">' + esc(ap.comentario) + '</textarea>' +
          '<span class="ap-cont" id="apComCont">' + esc(!n ? S.t('ap.comentOpcional') : n >= min ? S.t('gc.caracteres', { n: S.fmt(n, 0) }) : S.t('gc.minimo', { n: S.fmt(min, 0) })) + '</span></div>' : '') +
        erros + '<div class="ap-decisao-acoes"><div class="gc-acoes">' + btns + '</div>' +
        (conf ? '<div class="gc-confirma" role="alertdialog" aria-labelledby="apConfTit" aria-describedby="apConfTxt"><p class="gc-confirma-tit" id="apConfTit">' + esc(S.t('gc.conf.' + conf + '.tit')) + '</p>' +
          '<p class="gc-confirma-txt" id="apConfTxt">' + esc(S.t('gc.conf.' + conf + '.txt', { v: S.fmt(d.versao || 1, 0) })) + '</p>' +
          '<div class="gc-acoes"><button type="button" class="btn" data-ap-confirmar="' + conf + '"' + (ap.enviando ? ' disabled' : '') + '>' + esc(S.t('gc.confirmar')) + '</button><button type="button" class="btn btn-sec" data-ap-cancelar>' + esc(S.t('gc.cancelar')) + '</button></div></div>' : '') +
        '</div></div>';
    }
    alvo.innerHTML = '<article class="gc-ficha ap-ficha" aria-label="Goal Card ' + esc(d.card) + '">' + cab + aviso + prog + '<div class="ap-secoes">' + linhas + '</div>' + dec + '</article>';
  }
  // Validação local (mesma regra do servidor, validarDecisao): Devolver = comentário + uma seção Ajustar; Negar = comentário
  function apValidar(acao) {
    var min = (ap.dados.parametros && ap.dados.parametros.minComentario) || 10, txt = ap.comentario.trim(), e = [];
    if (acao === 'devolver' && txt.length < min) e.push('comentario');
    var marc = GC_SECOES.filter(function (id) { return ap.revisao[id] === 'ajustar'; });
    if (acao === 'devolver' && !marc.length) e.push('secaoAjustar');
    if (acao === 'devolver' && marc.some(function (id) { return !(ap.ajustes[id] || '').trim(); })) e.push('ajusteSemComentario');
    if (acao === 'aprovar' && marc.length) e.push('aprovarComAjuste');
    return e;
  }
  function apFocar(sel) { var x = $('apFicha').querySelector(sel); if (x) x.focus(); }
  function apDecidir(acao) {
    var d = ap.card; if (!d || ap.enviando) return;
    ap.enviando = true; apRenderFicha();
    var revisao = {}, ajustes = {}; GC_SECOES.forEach(function (id) { revisao[id] = ap.revisao[id] === 'ajustar' ? 'ajustar' : 'ok'; if (revisao[id] === 'ajustar') ajustes[id] = (ap.ajustes[id] || '').trim(); });
    fetch('api/goal-card/decisao', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ card: d.card, decisao: acao, comentario: ap.comentario.trim(), revisao: revisao, ajustes: ajustes }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (x) {
        ap.enviando = false; ap.confirma = '';
        if (x.status === 400) { ap.erros = x.j.erros || []; apRenderFicha(); apFocar('#apComentario'); return; }
        if (x.status !== 200) { toast(x.j.error || S.t('est.erroGeral'), true); apRenderFicha(); return; }
        // Decidido: sai da fila (RN-06) e abre a próxima ficha ("3 restantes"); fila vazia → volta à lista
        ap.decididos[d.card] = acao;
        var rest = apItens();
        var proxTxt = acao === 'aprovar' ? (x.j.estado === 'aprovado' ? S.t('gc.okAprovadoFinal') : x.j.proximoNivel ? S.t('gc.okSegue', { a: x.j.proximoNivel }) : '') : S.t('gc.okDevolvido');
        avisoSucesso(S.t('gc.feito.' + acao), (proxTxt ? proxTxt + ' ' : '') + (rest.length ? (rest.length === 1 ? S.t('ap.restante1') : S.t('ap.restantes', { n: S.fmt(rest.length, 0) })) : S.t('ap.filaVazia')));
        ap.sel = rest.length ? rest[0].card : ''; ap.card = null;
        apRender();
        setTimeout(function () { var h = $('apTitCard'); if (h) h.focus({ preventScroll: true }); else $('apTitFila').scrollIntoView({ block: 'nearest' }); }, 60);
      })
      .catch(function () { ap.enviando = false; toast(S.t('est.erroRede'), true); apRenderFicha(); });
  }
  // Popup do lápis: texto do ajuste (obrigatório) para o item; "Remover marcação" desfaz
  function apAbrirAjuste(id) {
    var marcado = ap.revisao[id] === 'ajustar', dlg = $('apDlg');
    $('apDlgTit').textContent = S.t('ap.ajusteDe', { s: GC_NOMES[id] });
    $('apDlgCorpo').innerHTML = '<label class="ap-dlg-rot" for="apDlgTxt">' + esc(S.t('ap.ajTxt')) + ' <b class="gc-obrig">*</b></label>' +
      '<textarea class="cf-in" id="apDlgTxt" rows="4" maxlength="2000" placeholder="' + esc(S.t('ap.ajPh')) + '">' + esc(ap.ajustes[id] || '') + '</textarea>' +
      '<p class="gc-erro" id="apDlgErro" role="alert" hidden>' + ico('i-alert') + esc(S.t('ap.ajObrig')) + '</p>' +
      '<div class="ap-dlg-acoes">' + (marcado ? '<button type="button" class="btn btn-sec ap-dlg-rem" data-ap-dlg-rem>' + esc(S.t('ap.ajRemover')) + '</button>' : '') +
      '<button type="button" class="btn btn-sec" data-ap-dlg-cancelar>' + esc(S.t('gc.cancelar')) + '</button><button type="button" class="btn" data-ap-dlg-ok>' + esc(S.t('ap.ajSalvar')) + '</button></div>';
    ap.dlgId = id; ap.dlgOrigem = document.activeElement;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    $('apDlgTxt').focus();
  }
  // Popup do balão: comentários do item, somente leitura (mesmo desenho do Goal Card)
  function apAbrirComentarios(id) {
    var coms = ((ap.card && ap.card.comentarios) || []).filter(function (k) { return k.secao === id; }); if (!coms.length) return;
    var item = function (k) { return '<li><p class="gc-com-cab"><b>' + esc(k.autor) + '</b> · ' + esc(S.t('gc.papel.' + k.papel)) + ' · ' + esc(dataCurta(k.quando)) + '</p><p class="gc-com-txt">' + esc(k.texto) + '</p>' +
      ((k.respostas || []).length ? '<ul class="gc-com-resp">' + k.respostas.map(item).join('') + '</ul>' : '') + '</li>'; };
    $('apDlgTit').textContent = S.t('gc.comsDe', { s: GC_NOMES[id] });
    $('apDlgCorpo').innerHTML = '<ul class="gc-com-lista">' + coms.map(item).join('') + '</ul>';
    ap.dlgId = id; ap.dlgOrigem = document.activeElement;
    var dlg = $('apDlg'); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    $('apDlgFechar').focus();
  }
  function apFecharDlg() { var d = $('apDlg'); if (d.close) d.close(); else d.removeAttribute('open'); }
  $('apDlgFechar').addEventListener('click', apFecharDlg);
  $('apDlg').addEventListener('click', function (e) { if (e.target === this) apFecharDlg(); });
  $('apDlg').addEventListener('close', function () { if (ap.dlgOrigem && document.contains(ap.dlgOrigem) && ap.dlgOrigem.focus) ap.dlgOrigem.focus(); });
  $('apDlgCorpo').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var id = ap.dlgId;
    if (b.hasAttribute('data-ap-dlg-cancelar')) { apFecharDlg(); return; }
    if (b.hasAttribute('data-ap-massa-ok')) { apFecharDlg(); apMassaEnviar(); return; }
    if (b.hasAttribute('data-ap-dlg-rem')) { ap.revisao[id] = ''; delete ap.ajustes[id]; ap.confirma = ''; apFecharDlg(); apRenderFicha(); return; }
    if (b.hasAttribute('data-ap-dlg-ok')) {
      var txt = $('apDlgTxt').value.trim();
      if (!txt) { $('apDlgErro').hidden = false; $('apDlgTxt').setAttribute('aria-invalid', 'true'); $('apDlgTxt').focus(); return; }
      ap.revisao[id] = 'ajustar'; ap.ajustes[id] = txt; ap.confirma = ''; ap.erros = ap.erros.filter(function (x) { return x !== 'ajusteSemComentario' && x !== 'aprovarComAjuste' && x !== 'secaoAjustar'; });
      apFecharDlg(); apRenderFicha();
    }
  });
  function apPublicar(id) {
    var d = ap.card, txt = (ap.rascunhos[id] || '').trim(); if (!d || !txt) return;
    fetch('api/goal-card/comentario', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ card: d.card, secao: id, texto: txt }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (x) {
        if (x.status !== 200) { toast(x.j.error || S.t('est.erroGeral'), true); return; }
        // Simulação: o comentário entra na lista da seção só nesta tela (RN-13: o estado do card não muda)
        var c = x.j.comentario || { secao: id, autor: S.t('gc.voce'), papel: 'aprovador', quando: new Date().toISOString().slice(0, 10), texto: txt, respostas: [] };
        if (c.autor === 'Usuário Demonstração') c.autor = S.t('gc.voce');
        d.comentarios = (d.comentarios || []).concat([c]); ap.rascunhos[id] = '';
        toast(S.t('gc.comPublicado')); apRenderFicha(); apFocar('[data-com-abrir="' + id + '"]');
      })
      .catch(function () { toast(S.t('est.erroRede'), true); });
  }
  $('apFicha').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !ap.card) { if (b && b.hasAttribute('data-ap-tentar') && ap.sel) apAbrir(ap.sel); return; }
    if (b.hasAttribute('data-ap-vs') || b.hasAttribute('data-ap-log')) { gc.card = ap.card.card; dlgVer(b.hasAttribute('data-ap-vs') ? 'versoes' : 'log'); return; }
    if (b.hasAttribute('data-ajustar')) { apAbrirAjuste(b.getAttribute('data-ajustar')); return; }
    if (b.hasAttribute('data-rev')) {
      var sec = b.getAttribute('data-sec'), k = b.getAttribute('data-rev');
      ap.revisao[sec] = ap.revisao[sec] === k ? '' : k; // segundo clique na mesma opção volta a "sem análise"
      ap.confirma = ''; ap.erros = ap.erros.filter(function (x) { return x !== 'secaoAjustar' || !GC_SECOES.some(function (i) { return ap.revisao[i] === 'ajustar'; }); });
      apRenderFicha(); apFocar('[data-rev="' + k + '"][data-sec="' + sec + '"]'); return;
    }
    if (b.hasAttribute('data-rev-todas')) { GC_SECOES.forEach(function (id) { if (!ap.revisao[id]) ap.revisao[id] = 'ok'; }); apRenderFicha(); apFocar('[data-rev-limpar]'); return; }
    if (b.hasAttribute('data-rev-limpar')) { ap.revisao = {}; ap.confirma = ''; apRenderFicha(); apFocar('[data-rev-todas]'); return; }
    if (b.hasAttribute('data-com-abrir')) { apAbrirComentarios(b.getAttribute('data-com-abrir')); return; }
    if (b.hasAttribute('data-com-publicar')) { apPublicar(b.getAttribute('data-com-publicar')); return; }
    if (b.hasAttribute('data-decidir')) {
      var a = b.getAttribute('data-decidir');
      if (a === 'devolver' && !ap.devolvendo) { ap.devolvendo = true; ap.erros = []; ap.confirma = ''; apRenderFicha(); apFocar('#apComentario'); return; }
      var erros = apValidar(a);
      if (a === 'devolver' && !erros.length) { ap.erros = []; apDecidir('devolver'); return; } // Devolver + Confirmar devolução = segundo clique
      ap.erros = erros; ap.confirma = erros.length ? '' : a; apRenderFicha();
      apFocar(erros.length ? (erros[0] === 'comentario' ? '#apComentario' : erros[0] === 'ajusteSemComentario' ? '[data-aj-txt][aria-invalid="true"]' : '[data-ajustar]') : '[data-ap-confirmar]'); return;
    }
    if (b.hasAttribute('data-ap-dev-cancelar')) { ap.devolvendo = false; ap.erros = []; apRenderFicha(); apFocar('[data-decidir="devolver"]'); return; }
    if (b.hasAttribute('data-ap-confirmar')) { apDecidir(b.getAttribute('data-ap-confirmar')); return; }
    if (b.hasAttribute('data-ap-cancelar')) { var v = ap.confirma; ap.confirma = ''; apRenderFicha(); apFocar('[data-decidir="' + v + '"]'); }
  });
  $('apFicha').addEventListener('input', function (e) {
    if (e.target.id === 'apComentario') {
      ap.comentario = e.target.value; ap.confirma = '';
      var min = (ap.dados.parametros && ap.dados.parametros.minComentario) || 10, n = e.target.value.trim().length;
      $('apComCont').textContent = !n ? S.t('ap.comentOpcional') : n >= min ? S.t('gc.caracteres', { n: S.fmt(n, 0) }) : S.t('gc.minimo', { n: S.fmt(min, 0) });
      var cf = $('apFicha').querySelector('.ap-decisao .gc-confirma'); if (cf) cf.remove();
      return;
    }
    var sec = e.target.getAttribute('data-com-txt');
    if (sec) { ap.rascunhos[sec] = e.target.value; var p = $('apFicha').querySelector('[data-com-publicar="' + sec + '"]'); if (p) p.disabled = !e.target.value.trim(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ap.confirma && !$('vistaAprov').hidden) { var v = ap.confirma; ap.confirma = ''; apRenderFicha(); apFocar('[data-decidir="' + v + '"]'); } });
  $('apAtualizar').addEventListener('click', function () { ap.card = null; apCarregar(true); });
  $('apTentar').addEventListener('click', function () { apCarregar(false); });

  // ── T12 · Sem acesso: Voltar volta à tela anterior (ou ao Início); ao aparecer, o título recebe o foco ──
  document.querySelectorAll('.acesso-bloqueio').forEach(function (sec) {
    sec.querySelector('[data-voltar]').addEventListener('click', function () { if (history.length > 1) history.back(); else location.hash = '#inicio'; });
    new MutationObserver(function () { if (!sec.hidden) { var h = sec.querySelector('h2'); if (h) h.focus({ preventScroll: true }); } }).observe(sec, { attributes: true, attributeFilter: ['hidden'] });
  });

  // ── Menu no topo: no celular/tablet vira gaveta (botão de menu) ──
  function abrirMenu(sim) {
    $('topMenu').classList.toggle('is-aberto', sim);
    $('topMenuBtn').setAttribute('aria-expanded', String(sim));
    if (sim) { var f = $('topMenu').querySelector('.topnav-menu-link:not([hidden])'); if (f) f.focus(); }
  }
  $('topMenuBtn').addEventListener('click', function () { abrirMenu(!$('topMenu').classList.contains('is-aberto')); });
  $('topMenu').addEventListener('click', function (e) { if (e.target.closest('a')) abrirMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('topMenu').classList.contains('is-aberto')) { abrirMenu(false); $('topMenuBtn').focus(); } });
  document.addEventListener('click', function (e) { if ($('topMenu').classList.contains('is-aberto') && !e.target.closest('#topMenu, #topMenuBtn')) abrirMenu(false); });

  // "Hoje" na jornada: se a marca cai em cima de um anel, sobe para a borda do anel (não cobre o percentual)
  function ajustarHoje() {
    document.querySelectorAll('.p2-hoje').forEach(function (h) {
      var pai = h.parentElement; if (!pai || !h.offsetParent) return;
      h.classList.remove('is-sobre-anel');
      var r = h.getBoundingClientRect(), x = r.left + r.width / 2;
      var sobre = Array.prototype.some.call(pai.querySelectorAll('.p2-anel'), function (a) { var b = a.getBoundingClientRect(); return x >= b.left - 4 && x <= b.right + 4; });
      h.classList.toggle('is-sobre-anel', sobre);
    });
  }
  window.addEventListener('resize', function () { clearTimeout(ajustarHoje.t); ajustarHoje.t = setTimeout(ajustarHoje, 150); });

  // ── Vistas pelo hash ──
  var VISTAS = ['inicio', 'desdobramento', 'metas', 'goal-card', 'versoes', 'aprovacoes', 'action-log', 'configuracao'];
  function rota() {
    if ($('m3Sub').open) $('m3Sub').close();
    if ($('m3Dlg').open) $('m3Dlg').close(); // link de dentro do popup do Goal Card (ex.: Versões) leva para outra tela
    var h = (location.hash || '#inicio').slice(1).split('?')[0] || 'inicio';
    // Endereço fora do catálogo (ex.: telas descontinuadas, como T05 e T08 — D-20) volta ao Início
    if (VISTAS.indexOf(h) < 0) { location.replace('#inicio'); return; }
    var pronta = h === 'aprovacoes' || h === 'inicio' || h === 'painel' || h === 'metas' || h === 'desdobramento' || h === 'goal-card' || h === 'configuracao' || h === 'action-log' || h === 'versoes';
    $('vistaInicio').hidden = h !== 'inicio';
    document.body.classList.toggle('is-inicio', h === 'inicio');
    document.body.classList.toggle('is-largo', h !== 'inicio'); // todas as telas ocupam a largura da janela
    $('vistaPainel').hidden = h !== 'painel';
    $('vistaMetas').hidden = h !== 'metas';
    $('vistaDesdobramento').hidden = h !== 'desdobramento';
    $('vistaGoalCard').hidden = h !== 'goal-card';
    $('vistaConfig').hidden = h !== 'configuracao';
    $('vistaLog').hidden = h !== 'action-log';
    $('vistaVersoes').hidden = h !== 'versoes';
    $('vistaAprov').hidden = h !== 'aprovacoes';
    $('vistaConstrucao').hidden = pronta;
    // Ferramenta colaborativa: a cada navegação mostra o que já tem e busca o dado atual em segundo plano ('sil'); lg, vs, ap e gc já buscam sempre
    if (h === 'painel') { p2LerFiltro(); p2RenderUnidade(); p2Carregar('sil'); }
    if (h === 'metas') { m3LerFiltro(); m3Carregar('sil'); }
    if (h === 'desdobramento') ddCarregar('sil');
    if (h === 'goal-card') { gcLerParams(); gcCarregar(); }
    if (h === 'configuracao') { cfLerAba(); cfCarregar('sil'); }
    if (h === 'inicio' && !rotaInicial) carregar();
    if (h === 'action-log') { lgLerFiltro(); lgCarregar(false); }
    if (h === 'versoes') { vsLerParams(); vsCarregar(false); }
    if (h === 'aprovacoes') { apLerFiltro(); apCarregar(false); }
    var nome = h === 'inicio' ? '' : h === 'painel' ? S.t('p2.tituloAba') : h === 'metas' ? S.t('m3.titulo') : h === 'desdobramento' ? S.t('tela.desdobramento') : h === 'goal-card' ? 'Goal Card' + (gc.card ? ' · ' + gc.card : '') : h === 'configuracao' ? S.t('cf.titulo') : h === 'action-log' ? 'Action Log' : h === 'versoes' ? S.t('vs.titulo') + (vs.card ? ' · ' + vs.card : '') : h === 'aprovacoes' ? S.t('ap.titulo') : (S.t('tela.' + h) !== 'tela.' + h ? S.t('tela.' + h) : h);
    if (!pronta) $('titConstr').textContent = nome;
    document.title = 'AIP Goals' + (nome ? ' · ' + nome : '');
    document.querySelectorAll('.topnav-menu-link').forEach(function (a) {
      if (a.getAttribute('data-tela') === h) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
    setTimeout(ajustarHoje, 60);
  }
  window.addEventListener('hashchange', rota);

  // ── Dados sempre atuais (vários usuários ao mesmo tempo) ──
  // 1) Toda leitura da API vai direto ao servidor: sem cache do navegador nem do proxy (cache: 'no-store' + marca de tempo).
  // 2) Depois de qualquer gravação (POST em api/) com sucesso: descarta tudo o que está guardado na página, recarrega o
  //    Início (datas, etapa, BUs e menu) e a tela aberta, sem precisar do F5. Edição ainda não salva nunca é sobrescrita.
  // 3) Ao voltar para a aba do navegador (no máximo a cada 30 s): atualiza a tela aberta em segundo plano.
  function invalidarDados() { p2.cache = {}; m3.cache = {}; dd.dados = null; }
  function atualizarVisivel() {
    var h = (location.hash || '#inicio').slice(1).split('?')[0] || 'inicio';
    if (h === 'painel') p2Carregar('sil');
    else if (h === 'metas') m3Carregar('sil');
    else if (h === 'desdobramento') ddCarregar('sil');
    else if (h === 'configuracao') cfCarregar('sil'); // não sobrescreve aba com alteração sem salvar
    else if (h === 'action-log') lgCarregar('sil');
    else if (h === 'aprovacoes') apCarregar('sil');
    else if (h === 'versoes') vsCarregar(false);
    // goal-card: o formulário em edição não é substituído; ele mesmo atualiza o estado depois de submeter ou reabrir
  }
  function atualizarTudo() { sinalMarca = null; invalidarDados(); carregar(); atualizarVisivel(); }
  // Vários usuários ao mesmo tempo (D-68): a cada 20 s, com a aba visível, consulta a marca do servidor; se outro usuário submeteu,
  // decidiu ou mudou a configuração, a tela aberta se atualiza sozinha (edição ainda não salva nunca é sobrescrita)
  var sinalMarca = null;
  function conferirSinal() {
    if (document.visibilityState !== 'visible') return;
    fetch('api/sinal', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j) return;
        var antes = sinalMarca; sinalMarca = j.marca;
        if (antes !== null && antes !== j.marca) { var m = sinalMarca; invalidarDados(); carregar(); atualizarVisivel(); sinalMarca = m; }
      }).catch(function () {});
  }
  setInterval(conferirSinal, 20000);
  setTimeout(conferirSinal, 3000);
  var fetchOrig = window.fetch.bind(window), atualizaTimer = null, ultimaVolta = 0;
  window.fetch = function (url, opcoes) {
    var u = String(url), ehApi = u.indexOf('api/') === 0, post = !!(opcoes && String(opcoes.method).toUpperCase() === 'POST');
    if (ehApi && !post) {
      u += (u.indexOf('?') >= 0 ? '&' : '?') + '_=' + Date.now();
      opcoes = Object.assign({}, opcoes || {}, { cache: 'no-store' });
    }
    var p = fetchOrig(ehApi && !post ? u : url, opcoes);
    if (ehApi && post) {
      p.then(function (r) {
        if (!r.ok) return;
        clearTimeout(atualizaTimer);
        // Espera a gravação seguinte (a Administração grava uma aba por vez) e a própria tela se redesenhar
        atualizaTimer = setTimeout(function () { if (cf.salvando) { atualizaTimer = setTimeout(atualizarTudo, 800); return; } atualizarTudo(); }, 600);
      }, function () {});
    }
    return p;
  };
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || Date.now() - ultimaVolta < 30000) return;
    ultimaVolta = Date.now(); atualizarTudo();
  });

  // Idioma, formato e tema redesenham o que o JS monta
  S.on('idioma', function () { rota(); if (dados) renderTudo(); if (p2.dados) p2Render(); if (m3.dados) m3Render(); if (dd.dados) ddRender(); if (gc.dados) gcRender(); if (cf.base) cfRender(); if (lg.dados) lgRender(); if (vs.dados) vsRender(); if (ap.dados && !$('vistaAprov').hidden) apRender(); });
  S.on('numero', function () { if (dados) renderTudo(); if (p2.dados) p2Render(); if (m3.dados) m3Render(); if (dd.dados) ddRender(); if (gc.dados) gcRender(); if (cf.base) cfRender(); if (lg.dados) lgRender(); if (vs.dados) vsRender();  if (ap.dados && !$('vistaAprov').hidden) apRender(); });

  var rotaInicial = true; rota(); rotaInicial = false;
  carregar();
})();
