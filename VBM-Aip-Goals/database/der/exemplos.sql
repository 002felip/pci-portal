-- Dados de exemplo do DER (fictícios): uma história só, gravada num banco de TESTE para passar por todas as regras.
-- AIP 2026 fechado; AIP 2027 aberto, criado a partir dele. Ontario recebeu a meta 04 de volta para ajuste; Onça Puma já tem a 04 aprovada.
insert into aip_ciclo (no_ano, nm_ciclo, sg_status, id_ciclo_origem, dt_criacao, cd_matricula_criacao, dt_fechamento, cd_matricula_fechamento, qtde_pontos_herdados_coo, qtde_pontos_herdados_bu) values
 (2026, 'AIP 2026', 'N', null, '2025-09-15 09:00-03', 'C410644', '2026-01-30 18:00-03', 'C410644', 75, 40),
 (2027, 'AIP 2027', 'S', 1, '2026-09-20 10:30-03', 'C410644', null, null, 75, 40);

insert into aip_ciclo_etapa (id_ciclo, no_ordem, cd_etapa, nm_etapa, nm_etapa_en, dt_inicio, dt_fim) values
 (1, 1, 'desdobramento', 'Desdobramento COO', 'COO cascade', '2025-10-01', '2025-10-30'),
 (1, 2, 'proposta', 'Propostas BU''s', 'BU proposals', '2025-10-30', '2025-12-02'),
 (1, 3, 'calibracao', 'Calibração e Aprovação', 'Calibration and Approval', '2025-12-02', '2025-12-16'),
 (1, 4, 'oficial', 'Goal Card oficial', 'Official Goal Card', '2025-12-16', '2025-12-23'),
 (2, 1, 'desdobramento', 'Desdobramento COO', 'COO cascade', '2026-10-01', '2026-10-29'),
 (2, 2, 'proposta', 'Propostas BU''s', 'BU proposals', '2026-10-29', '2026-12-01'),
 (2, 3, 'calibracao', 'Calibração e Aprovação', 'Calibration and Approval', '2026-12-03', '2026-12-15'),
 (2, 4, 'oficial', 'Goal Card oficial', 'Official Goal Card', '2026-12-15', '2026-12-22'),
 (2, 5, 'e5', 'Revisão final', 'Final review', '2026-12-22', '2027-01-12');

insert into unidade_organizacional (nm_unidade_organizacional, no_nivel_hierarquia, id_unidade_pai, nm_area, nm_responsavel_area, nm_escopo_atuacao, cd_matricula) values
 ('Presidente', 1, null, null, null, 'Corporativo', 'C410644'),
 ('CEO VBM', 2, 1, null, null, 'Corporativo', 'C410644'),
 ('COO VBM', 3, 2, 'Operações', null, 'Corporativo', 'C410644'),
 ('Onça Puma', 4, 3, 'Diretoria Executiva', 'Kilma Cunha', 'Brasil', 'C410644'),
 ('Ontario', 4, 3, 'Diretoria Executiva', 'Gordon Gilpin', 'Canadá', 'C410644');

insert into aip_ciclo_site (id_ciclo, id_site, sg_ativa, nm_area, nm_responsavel_area, ds_excecao, sg_excecao_ver) values
 (2, 4, 'S', 'Diretoria Executiva', 'Kilma Cunha', 'Força maior, mudanças regulatórias brasileiras (ANM, IBAMA) e decisões de portfólio aprovadas pelo COO ficam fora do resultado.', 'S'),
 (2, 5, 'S', 'Diretoria Executiva', 'Gordon Gilpin', 'Força maior, mudanças regulatórias provinciais do Canadá e decisões de portfólio aprovadas pelo COO ficam fora do resultado.', 'N');

insert into aip_meta (id_ciclo, cd_nivel, no_meta, nm_titulo, tp_meta, tp_orientacao, id_meta_origem, sg_ativa, vl_peso) values
 (2, 'COO', 2, 'Strengthen a Culture of Chronic Unease', 'FORMULA', 'MAIOR', null, 'S', 5),
 (2, 'BU', 4, 'BU Adherence to Production Budget', 'FORMULA', 'MAIOR', null, 'S', null),
 (2, 'BU', 5, 'BU Chronic Unease', 'FORMULA', 'MAIOR', 1, 'S', null);

insert into aip_meta_peso (id_meta, id_site, vl_peso) values (2, 4, 10), (2, 5, 10), (3, 5, 5);

insert into aip_nivel_aprovacao (id_ciclo, no_nivel, nm_area_aprovadora, ds_niveis_unidade, sg_ativo, cd_matricula, dt_atualizacao) values
 (2, 1, 'Área reguladora das metas', null, 'S', 'C410644', '2026-10-01 09:00-03'),
 (2, 2, 'Diretor das Business Units', '4', 'S', 'C410644', '2026-10-01 09:05-03'),
 (2, 3, 'Diretor COO', '4', 'S', 'C410644', '2026-10-01 09:10-03');

insert into aip_papel (id_ciclo, cd_matricula, tp_grupo, id_site, id_nivel_aprovacao, sg_ativo, dt_atualizacao) values
 (2, 'C410385', 'CONTRIBUIDOR', 5, null, 'S', '2026-10-02 08:40-03'),
 (2, 'C410459', 'APROVACAO', null, 1, 'S', '2026-10-02 08:45-03'),
 (2, 'C410500', 'APROVACAO', 4, 2, 'S', '2026-10-02 08:50-03'),
 (2, 'C410644', 'ADMIN', null, null, 'S', '2026-09-20 10:30-03');

insert into aip_goal_card (cd_goal_card, id_meta, id_site, tp_estado, no_versao_oficial, id_nivel_aprovacao, ds_rascunho, cd_matricula, dt_atualizacao) values
 ('GC-ONT-04', 2, 5, 'EM_REVISAO', null, 1, '{"unit": "%", "ruler": {"min": 95, "meta": 100, "exc": 105}}', 'C410459', '2026-11-18 15:20-03'),
 ('GC-ONP-04', 2, 4, 'APROVADO', 1, null, null, 'C410459', '2026-11-10 11:00-03'),
 ('GC-ONT-05', 3, 5, 'RASCUNHO', null, null, '{"objective": "Embed chronic unease as a leadership routine", "unit": "nº de marcos"}', 'C410385', '2026-11-19 10:12-03');

insert into aip_goal_card_versao (id_goal_card, no_versao, tp_motivo, ds_campos, dt_versao, cd_matricula_autor, tp_decisao, ds_comentario_decisao, ds_revisao_secoes, dt_decisao, cd_matricula_decisao) values
 (1, 1, 'SUBMISSAO', '{"objective": "Deliver the production budget for the year", "unit": "t", "ruler": {"min": 95, "meta": 100, "exc": 105}}', '2026-11-13 09:40-03', 'C410385',
  'DEVOLVIDO', 'Use the same unit as the COO scorecard (%).', '{"OBJECTIVE": "OK", "UNIT": "AJUSTAR", "RULER": "AJUSTAR"}', '2026-11-18 15:20-03', 'C410459'),
 (2, 1, 'SUBMISSAO', '{"objective": "Deliver the production budget for the year", "unit": "%", "ruler": {"min": 95, "meta": 100, "exc": 105}}', '2026-11-05 16:10-03', 'C410200',
  'APROVADO', null, '{"OBJECTIVE": "OK", "UNIT": "OK", "RULER": "OK"}', '2026-11-10 11:00-03', 'C410459');

insert into aip_decisao_nivel (id_versao, id_nivel_aprovacao, tp_decisao, ds_comentario_decisao, ds_revisao_secoes, cd_matricula_decisao, dt_decisao) values
 (1, 1, 'DEVOLVIDO', 'Use the same unit as the COO scorecard (%).', '{"OBJECTIVE": "OK", "UNIT": "AJUSTAR", "RULER": "AJUSTAR"}', 'C410459', '2026-11-18 15:20-03'),
 (2, 1, 'APROVADO', null, '{"OBJECTIVE": "OK", "UNIT": "OK", "RULER": "OK"}', 'C410459', '2026-11-08 10:00-03'),
 (2, 2, 'APROVADO', null, '{"OBJECTIVE": "OK", "UNIT": "OK", "RULER": "OK"}', 'C410500', '2026-11-10 11:00-03');

insert into aip_evento_log (id_ciclo, tp_evento, dt_evento, cd_matricula, tp_grupo, id_goal_card, cd_secao, ds_comentario, id_evento_pai, ds_antes, ds_depois) values
 (1, 'CICLO_FECHADO', '2026-01-30 18:00-03', 'C410644', 'ADMIN', null, null, null, null, '{"status": "ABERTO"}', '{"status": "FECHADO"}'),
 (2, 'SUBMISSAO', '2026-11-13 09:40-03', 'C410385', 'CONTRIBUIDOR', 1, null, null, null, null, '{"versao": 1}'),
 (2, 'COMENTARIO', '2026-11-17 11:27-03', 'C410459', 'APROVACAO', 1, 'UNIT', 'Use the same unit as the COO scorecard (%).', null, null, null),
 (2, 'DECISAO', '2026-11-18 15:20-03', 'C410459', 'APROVACAO', 1, null, 'Use the same unit as the COO scorecard (%).', null, '{"estado": "EM_APROVACAO"}', '{"estado": "EM_REVISAO"}'),
 (2, 'COMENTARIO', '2026-11-19 09:05-03', 'C410385', 'CONTRIBUIDOR', 1, 'UNIT', 'Ajustado para %, conforme o scorecard do COO.', 3, null, null);

insert into aip_notificacao (id_evento, cd_matricula_destino, tp_canal, dt_envio, dt_leitura) values
 (4, 'C410385', 'EMAIL', '2026-11-18 15:21-03', '2026-11-18 16:02-03'),
 (4, 'C410385', 'APP', '2026-11-18 15:21-03', null);
update aip_ciclo_etapa set cd_atividade = case cd_etapa when 'desdobramento' then 'cascata' when 'proposta' then 'proposta' when 'calibracao' then 'nivel1' when 'oficial' then 'nivel2' else 'nenhuma' end;
