/* =====================================================================================================================
   AIP Goals — NOTIFICAÇÕES NO TEAMS (via Power Automate)

   O QUE ESTE SCRIPT CRIA
     1. TP_CANAL passa a aceitar 'TEAMS' (antes só 'EMAIL' e 'APP').
     2. PM.SP_AIP_NOTIFICACAO_GERAR       — lê o Action Log e cria as notificações pendentes (quem precisa saber).
     3. PM.VW_AIP_NOTIFICACAO_TEAMS       — o que o Flow lê: uma linha por aviso pendente, com título e texto prontos.
     4. PM.SP_AIP_NOTIFICACAO_MARCAR_ENVIADA — carimba DT_ENVIO depois que o Flow postou.
     5. Índice de apoio para a consulta do Flow.

   POR QUE A PROCEDURE EXISTE
     A aplicação NÃO escreve em PM.AIP_NOTIFICACAO — a tabela nasceu para um envio que nunca foi ligado. O que é
     gravado de verdade é PM.AIP_EVENTO_LOG, a cada submissão, decisão e mudança de ciclo. A procedure transforma
     evento em notificação, que é como a tabela foi desenhada. Nada no código da aplicação precisa mudar.

   QUEM RECEBE O QUÊ
     Card enviado para aprovação (SUBMISSAO)          → quem aprova no nível em que o card parou
     Aprovado e seguiu adiante (DECISAO)              → quem aprova no próximo nível
     Devolvido para ajuste (DECISAO)                  → os contribuidores da BU dona do card
     Aprovado em definitivo (DECISAO)                 → os contribuidores da BU dona do card
     Ciclo aberto, fechado ou reaberto                → aviso de canal, sem destinatário (matrícula '*')
     Quem causou o evento nunca é avisado do próprio ato.

     Para aprovação, o destinatário sai do estado ATUAL do card, não do que ele era quando o evento aconteceu. Se o
     card já andou (outra pessoa aprovou antes do Flow rodar), o aviso simplesmente não é gerado — melhor não avisar
     do que avisar quem não tem mais o que fazer. O próximo evento avisa o nível certo.

   ONDE RODAR: no DEV e no PRD, depois do prd/001_criar_banco_prd.sql. Idempotente: pode rodar quantas vezes quiser.
   Não altera dados e não apaga nada.

   O MDM (CI.KZN_MDM_HIERARQUIA) é quem dá nome e e-mail. Se a sua instalação usa outra tabela
   (AIPGOALS_MDM_TABELA no app.yaml), troque o nome nos dois OUTER APPLY da view.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO

/* ═══ 1. O canal TEAMS ═══ */
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_AIP_NOTIFICACAO_CANAL' AND parent_object_id = OBJECT_ID('PM.AIP_NOTIFICACAO'))
  ALTER TABLE PM.AIP_NOTIFICACAO DROP CONSTRAINT CK_AIP_NOTIFICACAO_CANAL;
GO
ALTER TABLE PM.AIP_NOTIFICACAO WITH CHECK
  ADD CONSTRAINT CK_AIP_NOTIFICACAO_CANAL CHECK (TP_CANAL IN ('EMAIL', 'APP', 'TEAMS'));
GO

/* ═══ 2. Índice: o Flow pergunta sempre a mesma coisa (pendentes do canal TEAMS) ═══ */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_AIP_NOTIFICACAO_PENDENTE' AND object_id = OBJECT_ID('PM.AIP_NOTIFICACAO'))
  CREATE INDEX IX_AIP_NOTIFICACAO_PENDENTE ON PM.AIP_NOTIFICACAO (TP_CANAL, DT_ENVIO) INCLUDE (ID_EVENTO, CD_MATRICULA_DESTINO);
GO

/* ═══ 3. Gerar as notificações pendentes a partir do Action Log ═══ */
CREATE OR ALTER PROCEDURE PM.SP_AIP_NOTIFICACAO_GERAR
  @DIAS INT = 7   -- só olha eventos recentes; evita ressuscitar histórico antigo se o Flow ficar parado
AS
BEGIN
  SET NOCOUNT ON;

  -- Acentos: comparar sem depender da codificação do arquivo nem da collation do banco.
  DECLARE @desde DATETIME2(0) = DATEADD(DAY, -ABS(@DIAS), SYSDATETIME());

  ;WITH ev AS (
    SELECT e.ID_EVENTO, e.TP_EVENTO, e.ID_CICLO, e.ID_GOAL_CARD, e.CD_MATRICULA,
           CAST(e.DS_DEPOIS AS NVARCHAR(100)) COLLATE Latin1_General_CI_AI AS DEPOIS
    FROM PM.AIP_EVENTO_LOG e
    WHERE e.DT_EVENTO >= @desde
      AND e.TP_EVENTO IN ('SUBMISSAO', 'DECISAO', 'CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO')
  ),
  alvo AS (
    -- (a) precisa aprovar: card enviado, ou aprovado num nível e seguiu para o próximo
    SELECT ev.ID_EVENTO, p.CD_MATRICULA AS DESTINO
    FROM ev
    JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD AND gc.TP_ESTADO = 'EM_APROVACAO'
    JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'APROVACAO' AND p.SG_ATIVO = 'S'
                       AND p.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
                       AND (p.ID_SITE IS NULL OR p.ID_SITE = gc.ID_SITE)
    WHERE ev.TP_EVENTO = 'SUBMISSAO'
       OR (ev.TP_EVENTO = 'DECISAO' AND ev.DEPOIS = N'Em aprovacao' COLLATE Latin1_General_CI_AI)

    UNION   -- UNION, não UNION ALL: a mesma pessoa em dois papéis recebe um aviso só

    -- (b) precisa corrigir, ou é a boa notícia: os contribuidores da BU dona do card
    SELECT ev.ID_EVENTO, p.CD_MATRICULA
    FROM ev
    JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD
    JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'CONTRIBUIDOR' AND p.SG_ATIVO = 'S'
                       AND p.ID_SITE = gc.ID_SITE
    WHERE ev.TP_EVENTO = 'DECISAO'
      AND ev.DEPOIS IN (N'Devolvido para ajuste' COLLATE Latin1_General_CI_AI, N'Aprovado' COLLATE Latin1_General_CI_AI)

    UNION

    -- (c) ciclo: ninguém em particular, é recado de canal
    SELECT ev.ID_EVENTO, '*' FROM ev WHERE ev.TP_EVENTO IN ('CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO')
  )
  INSERT PM.AIP_NOTIFICACAO (ID_EVENTO, CD_MATRICULA_DESTINO, TP_CANAL)
  SELECT a.ID_EVENTO, a.DESTINO, 'TEAMS'
  FROM alvo a
  JOIN ev ON ev.ID_EVENTO = a.ID_EVENTO
  WHERE a.DESTINO <> ev.CD_MATRICULA                       -- não avisa quem fez
    AND NOT EXISTS (SELECT 1 FROM PM.AIP_NOTIFICACAO n      -- idempotente: rodar de novo não duplica
                    WHERE n.ID_EVENTO = a.ID_EVENTO AND n.CD_MATRICULA_DESTINO = a.DESTINO AND n.TP_CANAL = 'TEAMS');

  SELECT @@ROWCOUNT AS NOTIFICACOES_CRIADAS;
END
GO

/* ═══ 4. O que o Flow lê ═══
   Uma linha por aviso pendente, com TITULO e TEXTO já montados: o Flow não precisa saber nada do modelo.
   EMAIL_DESTINO vazio = recado de canal, sem @menção. */
CREATE OR ALTER VIEW PM.VW_AIP_NOTIFICACAO_TEAMS AS
SELECT
  n.ID_NOTIFICACAO,
  n.CD_MATRICULA_DESTINO,
  CASE WHEN n.CD_MATRICULA_DESTINO = '*' THEN NULL ELSE quem.CD_EMAIL END  AS EMAIL_DESTINO,
  CASE WHEN n.CD_MATRICULA_DESTINO = '*' THEN N'' ELSE quem.NM_USUARIO END AS NOME_DESTINO,
  e.TP_EVENTO,
  e.DT_EVENTO,
  CAST(e.DS_DEPOIS AS NVARCHAR(100))  AS SITUACAO,
  autor.NM_USUARIO                    AS AUTOR,
  CAST(e.DS_COMENTARIO AS NVARCHAR(400)) AS DETALHE,
  gc.CD_GOAL_CARD,
  m.NO_META,
  m.NM_TITULO                         AS META,
  u.NM_UNIDADE_ORGANIZACIONAL         AS UNIDADE,
  na.NO_NIVEL,
  na.NM_AREA_APROVADORA,
  c.NO_ANO,
  c.NM_CICLO,
  CASE
    WHEN e.TP_EVENTO = 'CICLO_ABERTO'   THEN CONCAT(N'Ciclo ', c.NO_ANO, N' aberto')
    WHEN e.TP_EVENTO = 'CICLO_FECHADO'  THEN CONCAT(N'Ciclo ', c.NO_ANO, N' fechado')
    WHEN e.TP_EVENTO = 'CICLO_REABERTO' THEN CONCAT(N'Ciclo ', c.NO_ANO, N' reaberto')
    ELSE CONCAT(gc.CD_GOAL_CARD, N' · ', u.NM_UNIDADE_ORGANIZACIONAL, N' · meta ', m.NO_META)
  END AS TITULO,
  CASE
    WHEN e.TP_EVENTO IN ('CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO')
      THEN CONCAT(autor.NM_USUARIO, N' — ', c.NM_CICLO)
    WHEN e.TP_EVENTO = 'SUBMISSAO'
      THEN CONCAT(autor.NM_USUARIO, N' enviou para aprovação. Aguardando o nível ', na.NO_NIVEL, N' (', na.NM_AREA_APROVADORA, N').')
    WHEN e.TP_EVENTO = 'DECISAO' AND CAST(e.DS_DEPOIS AS NVARCHAR(100)) COLLATE Latin1_General_CI_AI = N'Em aprovacao' COLLATE Latin1_General_CI_AI
      THEN CONCAT(N'Aprovado por ', autor.NM_USUARIO, N'. Agora aguarda o nível ', na.NO_NIVEL, N' (', na.NM_AREA_APROVADORA, N').')
    WHEN e.TP_EVENTO = 'DECISAO' AND CAST(e.DS_DEPOIS AS NVARCHAR(100)) COLLATE Latin1_General_CI_AI = N'Aprovado' COLLATE Latin1_General_CI_AI
      THEN CONCAT(N'Aprovado por ', autor.NM_USUARIO, N'. Esta é a versão oficial.')
    ELSE CONCAT(N'Devolvido por ', autor.NM_USUARIO, N' para ajuste.')
  END AS TEXTO
FROM PM.AIP_NOTIFICACAO n
JOIN PM.AIP_EVENTO_LOG e ON e.ID_EVENTO = n.ID_EVENTO
JOIN PM.AIP_CICLO c      ON c.ID_CICLO  = e.ID_CICLO
LEFT JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = e.ID_GOAL_CARD
LEFT JOIN PM.AIP_META m       ON m.ID_META = gc.ID_META
LEFT JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = gc.ID_SITE
LEFT JOIN PM.AIP_NIVEL_APROVACAO na   ON na.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
-- OUTER APPLY, e não JOIN: o MDM pode ter mais de uma linha por matrícula e isso duplicaria o aviso.
-- A matrícula é comparada pelo número (o MDM guarda com zeros à esquerda) e, se não for numérica, pelo texto.
OUTER APPLY (SELECT TOP (1) h.NM_USUARIO, h.CD_EMAIL FROM CI.KZN_MDM_HIERARQUIA h
             WHERE TRY_CAST(h.CD_MATRICULA AS BIGINT) = TRY_CAST(n.CD_MATRICULA_DESTINO AS BIGINT)
                OR UPPER(LTRIM(RTRIM(CAST(h.CD_MATRICULA AS VARCHAR(20))))) = UPPER(n.CD_MATRICULA_DESTINO)) quem
OUTER APPLY (SELECT TOP (1) h.NM_USUARIO FROM CI.KZN_MDM_HIERARQUIA h
             WHERE TRY_CAST(h.CD_MATRICULA AS BIGINT) = TRY_CAST(e.CD_MATRICULA AS BIGINT)
                OR UPPER(LTRIM(RTRIM(CAST(h.CD_MATRICULA AS VARCHAR(20))))) = UPPER(e.CD_MATRICULA)) autor
WHERE n.TP_CANAL = 'TEAMS' AND n.DT_ENVIO IS NULL;
GO

/* ═══ 5. Carimbar como enviada ═══ */
CREATE OR ALTER PROCEDURE PM.SP_AIP_NOTIFICACAO_MARCAR_ENVIADA
  @ID_NOTIFICACAO INT
AS
BEGIN
  SET NOCOUNT ON;
  UPDATE PM.AIP_NOTIFICACAO SET DT_ENVIO = SYSDATETIME()
  WHERE ID_NOTIFICACAO = @ID_NOTIFICACAO AND DT_ENVIO IS NULL;
  SELECT @@ROWCOUNT AS MARCADAS;   -- 0 = já estava marcada (o Flow tentou duas vezes); não é erro
END
GO

/* ═══ PERMISSÃO DO POWER AUTOMATE ═══
   O conector entra com um login só dele, que precisa de bem pouco: executar as duas procedures e ler a view.
   Troque o nome e tire o comentário.

-- CREATE USER [automate_aip] FROM LOGIN [automate_aip];
-- GRANT EXECUTE ON PM.SP_AIP_NOTIFICACAO_GERAR           TO [automate_aip];
-- GRANT EXECUTE ON PM.SP_AIP_NOTIFICACAO_MARCAR_ENVIADA  TO [automate_aip];
-- GRANT SELECT  ON PM.VW_AIP_NOTIFICACAO_TEAMS           TO [automate_aip];
   ═══ */

/* ═══ CONFERÊNCIA ═══
   Objetos criados e quanto o Action Log tem de material. Nada é gerado aqui de propósito: a primeira geração deve
   ser feita por você, com os olhos abertos. */
SELECT 'procedure gerar'  AS OBJETO, CASE WHEN OBJECT_ID('PM.SP_AIP_NOTIFICACAO_GERAR') IS NULL THEN 'FALTOU' ELSE 'ok' END AS SITUACAO
UNION ALL SELECT 'procedure marcar', CASE WHEN OBJECT_ID('PM.SP_AIP_NOTIFICACAO_MARCAR_ENVIADA') IS NULL THEN 'FALTOU' ELSE 'ok' END
UNION ALL SELECT 'view do Flow',     CASE WHEN OBJECT_ID('PM.VW_AIP_NOTIFICACAO_TEAMS') IS NULL THEN 'FALTOU' ELSE 'ok' END
UNION ALL SELECT 'eventos notificáveis nos últimos 7 dias',
  CAST(COUNT(*) AS VARCHAR(10)) FROM PM.AIP_EVENTO_LOG
  WHERE DT_EVENTO >= DATEADD(DAY, -7, SYSDATETIME())
    AND TP_EVENTO IN ('SUBMISSAO', 'DECISAO', 'CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO');

/* PRIMEIRA GERAÇÃO — rode à mão, uma vez, antes de ligar o Flow.
   Comece com @DIAS = 1: se o Action Log tiver semanas de histórico, um @DIAS grande enfileira tudo de uma vez e
   o canal leva a enxurrada no primeiro disparo. Veja o que saiu na view antes de ligar a automação.

-- EXEC PM.SP_AIP_NOTIFICACAO_GERAR @DIAS = 1;
-- SELECT * FROM PM.VW_AIP_NOTIFICACAO_TEAMS ORDER BY ID_NOTIFICACAO;

   Enfileirou demais e quer começar do zero? Isto descarta os pendentes sem postar nada:
-- UPDATE PM.AIP_NOTIFICACAO SET DT_ENVIO = SYSDATETIME() WHERE TP_CANAL = 'TEAMS' AND DT_ENVIO IS NULL;
*/
