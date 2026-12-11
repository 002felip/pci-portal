-- AIP Goals — modelo de dados proposto (fase 1), versão 19/11/2026.
-- Proposta para validação com o time de dados (P-12). Testada em PostgreSQL 16 para gerar o DER, com tipos que têm
-- equivalente direto no Azure SQL do esquema IBP: integer = int, varchar(n), char(1), date, timestamp(0) = datetime2(0),
-- numeric = decimal, text (JSON) = nvarchar(max). Convenções do Schema IBP (21/10/2026): prefixo da aplicação nas
-- tabelas (como PM_), SG_ com 'S'/'N', DT_INI/DT_FIM, DS_COMENTARIO, CD_MATRICULA, DT_ATUALIZACAO, nomes PK_<TABELA>,
-- FK_<FILHA>_<PAI>, UQ_, CK_ e IX_<TABELA>_FK_<PAI> (índice de apoio em toda FK).
-- Padrão de nomes IBP: ID_ identificador, NM_ nome, DS_ descrição, DT_ data, NO_ número, CD_ código,
-- TP_ lista fixa, SG_ sim/não, QTDE_ quantidade, VL_ valor.
-- Pessoas: nome, e-mail, cargo, estado e cidade são lidos do MDM pela matrícula (CD_MATRICULA, como em IBP.USERS); o AIP guarda só a matrícula.
-- Desdobramento fixo em CEO → COO → BU (GG e GA fora no primeiro momento), 100 pts por site; os pontos herdados
-- ficam no AIP_CICLO e o nível é um código (CD_NIVEL) na meta. Unidades (Presidente › CEO › COO › BU) na unidade_organizacional (D-40); BU = nível 4.
-- Limites das regras (mínimo de caracteres no comentário, tamanho de anexo) ficam na aplicação, fora do banco.

-- ═══ CICLO ═══
create table aip_ciclo (
  id_ciclo integer generated always as identity constraint pk_aip_ciclo primary key,
  no_ano smallint not null,
  nm_ciclo varchar(100) not null,
  sg_status char(1) not null default 'S', -- S = ciclo aberto, N = fechado
  id_ciclo_origem integer constraint fk_aip_ciclo_aip_ciclo references aip_ciclo (id_ciclo),
  dt_criacao timestamp(0) not null default localtimestamp(0),
  cd_matricula_criacao varchar(20) not null,
  dt_fechamento timestamp(0),
  cd_matricula_fechamento varchar(20),
  -- Desdobramento CEO → COO → BU: cada site (e o CEO e o COO) fecha 100 pts; parte vem do resultado do nível acima
  qtde_pontos_herdados_coo smallint not null,
  qtde_pontos_herdados_bu smallint not null,
  constraint uq_aip_ciclo_ano unique (no_ano),
  constraint ck_aip_ciclo_herdados check (qtde_pontos_herdados_coo between 0 and 99 and qtde_pontos_herdados_bu between 0 and 99),
  constraint ck_aip_ciclo_ano check (no_ano between 2020 and 2100),
  constraint ck_aip_ciclo_status check (sg_status in ('S', 'N')),
  constraint ck_aip_ciclo_fechamento check ((sg_status = 'N') = (dt_fechamento is not null and cd_matricula_fechamento is not null))
);
-- Só um ciclo aberto por vez
create unique index uq_aip_ciclo_um_aberto on aip_ciclo (sg_status) where sg_status = 'S';

-- ═══ ETAPAS DA JORNADA ═══
-- As 4 etapas de origem têm código fixo e só mudam de nome; o administrador pode acrescentar mais, até 8 (D-55). Datas em branco no ciclo recém-aberto (D-35)
create table aip_ciclo_etapa (
  id_ciclo_etapa integer generated always as identity constraint pk_aip_ciclo_etapa primary key,
  id_ciclo integer not null constraint fk_aip_ciclo_etapa_aip_ciclo references aip_ciclo (id_ciclo),
  no_ordem smallint not null,
  cd_etapa varchar(20) not null,
  nm_etapa varchar(100) not null,
  nm_etapa_en varchar(100) not null,
  dt_inicio date,
  dt_fim date,
  cd_atividade varchar(10),
  constraint uq_aip_ciclo_etapa_ordem unique (id_ciclo, no_ordem),
  constraint uq_aip_ciclo_etapa_cd unique (id_ciclo, cd_etapa),
  constraint ck_aip_ciclo_etapa_ordem check (no_ordem between 1 and 8),
  constraint ck_aip_ciclo_etapa_datas check (dt_inicio is null or dt_fim is null or dt_inicio < dt_fim),
  constraint ck_aip_ciclo_etapa_atividade check (cd_atividade is null or cd_atividade in ('cascata', 'proposta', 'nenhuma') or cd_atividade ~ '^nivel[1-9]$')
);


-- ═══ DESDOBRAMENTO ═══
-- Unidades organizacionais (D-40): nível 1 Presidente, 2 CEO, 3 COO, 4 BU; o pai é a unidade do nível acima. O AIP não usa a IBP.SITES.
create table unidade_organizacional (
  id_unidade_organizacional integer generated always as identity constraint pk_unidade_organizacional primary key,
  nm_unidade_organizacional varchar(100) not null constraint uq_unidade_organizacional_nome unique,
  no_nivel_hierarquia smallint not null constraint ck_unidade_organizacional_nivel check (no_nivel_hierarquia between 1 and 9),
  id_unidade_pai integer constraint fk_unidade_organizacional_pai references unidade_organizacional (id_unidade_organizacional),
  nm_area varchar(100),
  nm_responsavel_area varchar(150),
  nm_escopo_atuacao varchar(50) not null,
  cd_matricula varchar(20) not null,
  dt_atualizacao timestamp(0) not null default localtimestamp(0),
  constraint ck_unidade_organizacional_pai check ((no_nivel_hierarquia = 1) = (id_unidade_pai is null))
);


-- BU (unidade de nível 4) dentro de um ciclo: participa, área e responsável do ciclo, exceção e se ela aparece (telas Unidades e Exceções).
-- Não há tabela de nível ou de agrupamento: o desdobramento usa o próprio site (CEO e COO têm um peso só por meta, na AIP_META).
create table aip_ciclo_site (
  id_ciclo integer not null constraint fk_aip_ciclo_site_aip_ciclo references aip_ciclo (id_ciclo),
  id_site integer not null constraint fk_aip_ciclo_site_unidade references unidade_organizacional (id_unidade_organizacional),
  sg_ativa char(1) not null default 'S' constraint ck_aip_ciclo_site_sg_ativa check (sg_ativa in ('S', 'N')),
  -- Área e responsável neste ciclo (Area Responsible do Goal Card; mudam de um ciclo para outro) e exceção da BU: texto
  -- escolhido pelo administrador (não editável pela BU) e se aparece no Goal Card (olho).
  nm_area varchar(100),
  nm_responsavel_area varchar(150),
  ds_excecao varchar(4000),
  sg_excecao_ver char(1) not null default 'S' constraint ck_aip_ciclo_site_sg_excecao check (sg_excecao_ver in ('S', 'N')),
  constraint pk_aip_ciclo_site primary key (id_ciclo, id_site)
);

create table aip_meta (
  id_meta integer generated always as identity constraint pk_aip_meta primary key,
  id_ciclo integer not null constraint fk_aip_meta_aip_ciclo references aip_ciclo (id_ciclo),
  cd_nivel varchar(20) not null,
  no_meta smallint not null,
  no_ordem smallint,
  nm_titulo varchar(100) not null,
  tp_meta varchar(20) not null,
  tp_orientacao varchar(20) not null,
  id_meta_origem integer constraint fk_aip_meta_aip_meta references aip_meta (id_meta),
  vl_peso numeric(6,2), -- peso das metas do CEO e do COO (um valor só); as metas da BU têm um peso por site na AIP_META_PESO
  sg_ativa char(1) not null default 'S' constraint ck_aip_meta_sg_ativa check (sg_ativa in ('S', 'N')),
  constraint uq_aip_meta unique (id_ciclo, cd_nivel, no_meta),
  constraint ck_aip_meta_ordem check (no_ordem is null or no_ordem >= 0),
  constraint ck_aip_meta_nivel check (cd_nivel in ('CEO', 'COO', 'BU', 'N5', 'N6', 'N7', 'N8', 'N9')),
  constraint ck_aip_meta_peso_unico check ((cd_nivel in ('CEO', 'COO') and vl_peso is not null) or (cd_nivel = 'BU' and vl_peso is null) or (cd_nivel like 'N_' and (no_meta = 0 or vl_peso is null))),
  constraint ck_aip_meta_tipo check (tp_meta in ('FORMULA', 'MARCOS')),
  constraint ck_aip_meta_orientacao check (tp_orientacao in ('MAIOR', 'MENOR'))
);

create table aip_meta_peso (
  id_meta integer not null constraint fk_aip_meta_peso_aip_meta references aip_meta (id_meta),
  id_site integer not null constraint fk_aip_meta_peso_unidade references unidade_organizacional (id_unidade_organizacional),
  vl_peso numeric(6,2) not null,
  constraint pk_aip_meta_peso primary key (id_meta, id_site),
  constraint ck_aip_peso check (vl_peso > 0)
);

-- ═══ NÍVEIS DE APROVAÇÃO POR CICLO ═══
-- O card passa por eles em ordem (1, 2, 3…); a decisão de cada nível fica em aip_decisao_nivel
create table aip_nivel_aprovacao (
  id_nivel_aprovacao integer generated always as identity constraint pk_aip_nivel_aprovacao primary key,
  id_ciclo integer not null constraint fk_aip_nivel_aprovacao_aip_ciclo references aip_ciclo (id_ciclo),
  no_nivel smallint not null,
  nm_area_aprovadora varchar(100) not null,
  ds_niveis_unidade varchar(20),
  sg_ativo char(1) not null default 'S',
  cd_matricula varchar(20) not null,
  dt_atualizacao timestamp(0) not null default localtimestamp(0),
  constraint uq_aip_nivel_aprovacao unique (id_ciclo, no_nivel),
  constraint ck_aip_nivel_aprovacao_no check (no_nivel between 1 and 20),
  constraint ck_aip_nivel_aprovacao_ativo check (sg_ativo in ('S', 'N'))
);

-- ═══ PESSOAS ═══
create table aip_papel (
  id_papel integer generated always as identity constraint pk_aip_papel primary key,
  id_ciclo integer not null constraint fk_aip_papel_aip_ciclo references aip_ciclo (id_ciclo),
  cd_matricula varchar(20) not null,
  tp_grupo varchar(20) not null,
  id_site integer constraint fk_aip_papel_unidade references unidade_organizacional (id_unidade_organizacional),
  id_nivel_aprovacao integer constraint fk_aip_papel_aip_nivel_aprovacao references aip_nivel_aprovacao (id_nivel_aprovacao),
  sg_ativo char(1) not null default 'S' constraint ck_aip_papel_sg_ativo check (sg_ativo in ('S', 'N')),
  dt_atualizacao timestamp(0) not null default localtimestamp(0),
  constraint ck_aip_papel_grupo check (tp_grupo in ('CONTRIBUIDOR', 'APROVACAO', 'ADMIN')),
  constraint ck_aip_papel_bu check (tp_grupo <> 'ADMIN' or id_site is null),
  constraint ck_aip_papel_site check (tp_grupo <> 'CONTRIBUIDOR' or id_site is not null),
  constraint ck_aip_papel_nivel check ((tp_grupo = 'APROVACAO') = (id_nivel_aprovacao is not null))
);
create unique index uq_aip_papel_sem_bu on aip_papel (id_ciclo, cd_matricula, tp_grupo, id_nivel_aprovacao) where id_site is null;
create unique index uq_aip_papel_bu on aip_papel (id_ciclo, cd_matricula, tp_grupo, id_nivel_aprovacao, id_site) where id_site is not null;

-- ═══ GOAL CARD ═══
create table aip_goal_card (
  id_goal_card integer generated always as identity constraint pk_aip_goal_card primary key,
  cd_goal_card varchar(20) not null,
  id_meta integer not null constraint fk_aip_goal_card_aip_meta references aip_meta (id_meta),
  id_site integer not null constraint fk_aip_goal_card_unidade references unidade_organizacional (id_unidade_organizacional),
  tp_estado varchar(20) not null default 'RASCUNHO',
  no_versao_oficial smallint,
  id_nivel_aprovacao integer constraint fk_aip_goal_card_aip_nivel_aprovacao references aip_nivel_aprovacao (id_nivel_aprovacao),
  ds_rascunho text,
  ds_excecao varchar(2000),
  cd_matricula varchar(20) not null,
  dt_atualizacao timestamp(0) not null default localtimestamp(0),
  constraint uq_aip_goal_card_cd unique (cd_goal_card),
  constraint uq_aip_goal_card unique (id_meta, id_site),
  constraint ck_aip_goal_card_estado check (tp_estado in ('RASCUNHO', 'EM_APROVACAO', 'EM_REVISAO', 'APROVADO')),
  constraint ck_aip_goal_card_oficial check ((tp_estado = 'APROVADO') = (no_versao_oficial is not null))
);

create table aip_goal_card_versao (
  id_versao integer generated always as identity constraint pk_aip_goal_card_versao primary key,
  id_goal_card integer not null constraint fk_aip_goal_card_versao_aip_goal_card references aip_goal_card (id_goal_card),
  no_versao smallint not null,
  tp_motivo varchar(20) not null,
  ds_campos text not null,
  dt_versao timestamp(0) not null default localtimestamp(0),
  cd_matricula_autor varchar(20) not null,
  -- Resultado final da versão (aprovada no último nível ou devolvida em algum nível): gravado uma única vez; cada nível decide em aip_decisao_nivel
  tp_decisao varchar(20),
  ds_comentario_decisao varchar(4000),
  ds_revisao_secoes text,
  dt_decisao timestamp(0),
  cd_matricula_decisao varchar(20),
  constraint uq_aip_versao unique (id_goal_card, no_versao),
  constraint ck_aip_versao_motivo check (tp_motivo in ('SUBMISSAO', 'RESUBMISSAO', 'REABERTURA')),
  constraint ck_aip_versao_decisao check (tp_decisao in ('APROVADO', 'DEVOLVIDO')),
  constraint ck_aip_versao_decidida check ((tp_decisao is null) = (dt_decisao is null) and (tp_decisao is null) = (cd_matricula_decisao is null)),
  -- devolver NÃO exige o comentário geral (03/12/2026): o que ajustar é escrito em cada seção marcada, e são essas
  -- seções que a regra ck_aip_versao_revisao torna obrigatórias
  constraint ck_aip_versao_revisao check ((tp_decisao is null) = (ds_revisao_secoes is null))
);

-- Decisão de cada nível de aprovação sobre uma versão
create table aip_decisao_nivel (
  id_versao integer not null constraint fk_aip_decisao_nivel_aip_goal_card_versao references aip_goal_card_versao (id_versao),
  id_nivel_aprovacao integer not null constraint fk_aip_decisao_nivel_aip_nivel_aprovacao references aip_nivel_aprovacao (id_nivel_aprovacao),
  tp_decisao varchar(20) not null,
  ds_comentario_decisao varchar(4000),
  ds_revisao_secoes text,
  cd_matricula_decisao varchar(20) not null,
  dt_decisao timestamp(0) not null default localtimestamp(0),
  constraint pk_aip_decisao_nivel primary key (id_versao, id_nivel_aprovacao),
  constraint ck_aip_decisao_nivel_tipo check (tp_decisao in ('APROVADO', 'DEVOLVIDO'))
  -- sem regra de comentário: o comentário geral da devolução é opcional (ver aip_goal_card_versao)
);

-- ═══ LOG, COMENTÁRIOS E AVISOS ═══
-- Comentários do Goal Card são eventos COMENTARIO do log (com resposta em ID_EVENTO_PAI): imutáveis como o resto do log
create table aip_evento_log (
  id_evento integer generated always as identity constraint pk_aip_evento_log primary key,
  id_ciclo integer not null constraint fk_aip_evento_log_aip_ciclo references aip_ciclo (id_ciclo),
  tp_evento varchar(20) not null,
  dt_evento timestamp(0) not null default localtimestamp(0),
  cd_matricula varchar(20) not null,
  tp_grupo varchar(20),
  id_goal_card integer constraint fk_aip_evento_log_aip_goal_card references aip_goal_card (id_goal_card),
  cd_secao varchar(20),
  ds_comentario varchar(4000),
  id_evento_pai integer constraint fk_aip_evento_log_aip_evento_log references aip_evento_log (id_evento),
  ds_antes text,
  ds_depois text,
  constraint ck_aip_evento_comentario check (tp_evento <> 'COMENTARIO' or (ds_comentario is not null and id_goal_card is not null and cd_secao is not null)),
  constraint ck_aip_evento_tipo check (tp_evento in ('RASCUNHO', 'SUBMISSAO', 'RECOLHIMENTO', 'DECISAO', 'REABERTURA', 'COMENTARIO', 'CONFIGURACAO', 'CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO', 'ACESSO_NEGADO'))
);
-- Registro imutável: nenhum evento pode ser editado ou apagado
create function aip_evento_imutavel() returns trigger language plpgsql as $$
begin raise exception 'AIP_EVENTO_LOG é imutável'; end $$;
create trigger tg_aip_evento_imutavel before update or delete on aip_evento_log for each row execute function aip_evento_imutavel();

create table aip_notificacao (
  id_notificacao integer generated always as identity constraint pk_aip_notificacao primary key,
  id_evento integer not null constraint fk_aip_notificacao_aip_evento_log references aip_evento_log (id_evento),
  cd_matricula_destino varchar(20) not null,
  tp_canal varchar(20) not null,
  dt_envio timestamp(0),
  dt_leitura timestamp(0),
  constraint ck_aip_notificacao_canal check (tp_canal in ('EMAIL', 'APP')),
  constraint ck_aip_notificacao_leitura check (dt_leitura is null or dt_envio is not null)
);

-- Índices de apoio das FKs (FK sem índice na filha é um dos alertas do relatório do Schema IBP)
create index ix_aip_ciclo_fk_aip_ciclo on aip_ciclo (id_ciclo_origem);
create index ix_aip_ciclo_site_fk_sites on aip_ciclo_site (id_site);
create index ix_aip_meta_fk_aip_meta on aip_meta (id_meta_origem);
create index ix_aip_meta_peso_fk_sites on aip_meta_peso (id_site);
create index ix_aip_papel_fk_aip_ciclo on aip_papel (id_ciclo);
create index ix_aip_ciclo_etapa_fk_aip_ciclo on aip_ciclo_etapa (id_ciclo);
create index ix_aip_papel_fk_sites on aip_papel (id_site);
create index ix_aip_papel_fk_aip_nivel_aprovacao on aip_papel (id_nivel_aprovacao);
create index ix_aip_goal_card_fk_aip_nivel_aprovacao on aip_goal_card (id_nivel_aprovacao);
create index ix_aip_nivel_aprovacao_fk_aip_ciclo on aip_nivel_aprovacao (id_ciclo);
create index ix_aip_decisao_nivel_fk_aip_nivel_aprovacao on aip_decisao_nivel (id_nivel_aprovacao);
create index ix_aip_goal_card_fk_sites on aip_goal_card (id_site);
create index ix_aip_evento_log_fk_aip_ciclo on aip_evento_log (id_ciclo);
create index ix_aip_evento_log_fk_aip_goal_card on aip_evento_log (id_goal_card);
create index ix_aip_evento_log_fk_aip_evento_log on aip_evento_log (id_evento_pai);
create index ix_aip_notificacao_fk_aip_evento_log on aip_notificacao (id_evento);
create index ix_unidade_organizacional_fk_pai on unidade_organizacional (id_unidade_pai);
