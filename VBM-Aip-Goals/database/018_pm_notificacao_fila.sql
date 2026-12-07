/* =====================================================================================================================
   AIP Goals — FILA DE NOTIFICAÇÃO PRONTA PARA O POWER AUTOMATE

   POR QUE ESTE SCRIPT EXISTE
     O 017 deixou a geração das notificações numa procedure, chamada por um Flow agendado. Este script muda para o
     mesmo desenho do Flow do Kaizen ("Notificação Kaizen"): a linha nasce no banco, já com tudo o que a mensagem
     precisa, e o Power Automate usa o gatilho "Quando um item é criado (V2)" direto na tabela. Sem agendamento,
     sem procedure no meio, sem o Flow precisar conhecer o modelo.

   O QUE MUDA
     1. PM.AIP_NOTIFICACAO ganha colunas achatadas (nome, e-mail, título, texto…), como a CI.KZN_TB_NOTIFICACAO do
        Kaizen. Todas aceitam nulo: nada existente quebra.
     2. PM.TG_AIP_EVENTO_NOTIFICA — gatilho AFTER INSERT no Action Log. Cada evento que interessa vira uma linha
        por destinatário, pronta para postar.
     3. PM.SP_AIP_NOTIFICACAO_GERAR (do 017) passa a preencher as mesmas colunas. Continua útil para recuperar o
        que ficou para trás se o gatilho estiver desligado.
     4. PM.VW_AIP_NOTIFICACAO_TEAMS passa a ler as colunas achatadas (nada de OUTER APPLY no MDM a cada consulta).

   O RISCO QUE VOCÊ PRECISA CONHECER
     O gatilho roda DENTRO da transação de quem escreveu o evento — ou seja, no caminho de quem está aprovando um
     card. Ele é todo LEFT JOIN, grava só em colunas que aceitam nulo e está dentro de TRY/CATCH, então uma falha
     é engolida e não derruba a aprovação. Ainda assim, se algum dia der problema, a saída é uma linha:

         DISABLE TRIGGER PM.TG_AIP_EVENTO_NOTIFICA ON PM.AIP_EVENTO_LOG;

     A aplicação volta ao normal na hora, e a fila pode ser alimentada pela procedure agendada do 017.

   ONDE RODAR: no banco que a aplicação usa, depois do 017. Idempotente.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO

/* ═══ 1. Colunas achatadas: o Flow lê a linha e posta, sem saber nada do modelo ═══ */
IF COL_LENGTH('PM.AIP_NOTIFICACAO', 'TP_NOTIFICACAO') IS NULL
  ALTER TABLE PM.AIP_NOTIFICACAO ADD
    TP_NOTIFICACAO     VARCHAR(40)    NULL,   -- a chave do Switch no Flow
    NM_DESTINO         NVARCHAR(200)  NULL,
    CD_EMAIL_DESTINO   NVARCHAR(200)  NULL,   -- vazio = recado de canal, sem @menção
    NM_AUTOR           NVARCHAR(200)  NULL,   -- quem fez a ação
    CD_GOAL_CARD       VARCHAR(20)    NULL,
    NO_META            SMALLINT       NULL,
    NM_META            NVARCHAR(200)  NULL,
    NM_UNIDADE         NVARCHAR(100)  NULL,
    NO_NIVEL           SMALLINT       NULL,
    NM_AREA_APROVADORA NVARCHAR(100)  NULL,
    NO_ANO             SMALLINT       NULL,
    DS_DETALHE         NVARCHAR(400)  NULL,   -- o comentário do evento
    DS_TITULO          NVARCHAR(300)  NULL,   -- primeira linha do cartão
    DS_TEXTO           NVARCHAR(600)  NULL;   -- corpo do cartão
GO

/* ═══ 2. O gatilho: evento do Action Log vira linha na fila ═══
   Set-based de propósito: a aprovação em lote grava vários eventos de uma vez. */
CREATE OR ALTER TRIGGER PM.TG_AIP_EVENTO_NOTIFICA
ON PM.AIP_EVENTO_LOG
AFTER INSERT
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM inserted WHERE TP_EVENTO IN ('SUBMISSAO', 'DECISAO', 'CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO'))
    RETURN;

  BEGIN TRY
    ;WITH ev AS (
      SELECT i.ID_EVENTO, i.TP_EVENTO, i.ID_CICLO, i.ID_GOAL_CARD, i.CD_MATRICULA,
             CAST(i.DS_COMENTARIO AS NVARCHAR(400)) AS DETALHE,
             CAST(i.DS_DEPOIS AS NVARCHAR(100)) COLLATE Latin1_General_CI_AI AS DEPOIS
      FROM inserted i
      WHERE i.TP_EVENTO IN ('SUBMISSAO', 'DECISAO', 'CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO')
    ),
    alvo AS (
      /* precisa aprovar: card enviado, ou aprovado num nível e seguiu para o próximo */
      SELECT ev.ID_EVENTO, p.CD_MATRICULA AS DESTINO, 'Aguardando aprovacao' AS TIPO
      FROM ev
      JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD AND gc.TP_ESTADO = 'EM_APROVACAO'
      JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'APROVACAO' AND p.SG_ATIVO = 'S'
                         AND p.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
                         AND (p.ID_SITE IS NULL OR p.ID_SITE = gc.ID_SITE)
      WHERE ev.TP_EVENTO = 'SUBMISSAO'
         OR (ev.TP_EVENTO = 'DECISAO' AND ev.DEPOIS = N'Em aprovacao' COLLATE Latin1_General_CI_AI)

      UNION   /* UNION, não UNION ALL: a mesma pessoa em dois papéis recebe um aviso só */

      /* devolvido ou aprovado em definitivo: os contribuidores da BU dona do card */
      SELECT ev.ID_EVENTO, p.CD_MATRICULA,
             CASE WHEN ev.DEPOIS = N'Aprovado' COLLATE Latin1_General_CI_AI THEN 'Aprovado' ELSE 'Devolvido para ajuste' END
      FROM ev
      JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD
      JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'CONTRIBUIDOR' AND p.SG_ATIVO = 'S'
                         AND p.ID_SITE = gc.ID_SITE
      WHERE ev.TP_EVENTO = 'DECISAO'
        AND ev.DEPOIS IN (N'Devolvido para ajuste' COLLATE Latin1_General_CI_AI, N'Aprovado' COLLATE Latin1_General_CI_AI)

      UNION

      /* ciclo: recado de canal, sem destinatário */
      SELECT ev.ID_EVENTO, '*',
             CASE ev.TP_EVENTO WHEN 'CICLO_ABERTO' THEN 'Ciclo aberto' WHEN 'CICLO_FECHADO' THEN 'Ciclo fechado' ELSE 'Ciclo reaberto' END
      FROM ev WHERE ev.TP_EVENTO IN ('CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO')
    )
    INSERT PM.AIP_NOTIFICACAO
      (ID_EVENTO, CD_MATRICULA_DESTINO, TP_CANAL, TP_NOTIFICACAO, NM_DESTINO, CD_EMAIL_DESTINO, NM_AUTOR,
       CD_GOAL_CARD, NO_META, NM_META, NM_UNIDADE, NO_NIVEL, NM_AREA_APROVADORA, NO_ANO, DS_DETALHE, DS_TITULO, DS_TEXTO)
    SELECT
      a.ID_EVENTO, a.DESTINO, 'TEAMS', a.TIPO,
      CASE WHEN a.DESTINO = '*' THEN N'' ELSE quem.NM_USUARIO END,
      CASE WHEN a.DESTINO = '*' THEN NULL ELSE quem.CD_EMAIL END,
      autor.NM_USUARIO,
      gc.CD_GOAL_CARD, m.NO_META, m.NM_TITULO, u.NM_UNIDADE_ORGANIZACIONAL, na.NO_NIVEL, na.NM_AREA_APROVADORA,
      c.NO_ANO, ev.DETALHE,
      CASE WHEN a.DESTINO = '*' THEN CONCAT(a.TIPO, N' · ', c.NM_CICLO)
           ELSE CONCAT(gc.CD_GOAL_CARD, N' · ', u.NM_UNIDADE_ORGANIZACIONAL, N' · meta ', m.NO_META) END,
      CASE a.TIPO
        WHEN 'Aguardando aprovacao'   THEN CONCAT(autor.NM_USUARIO, N' enviou para aprovação. Aguardando o nível ', na.NO_NIVEL, N' (', na.NM_AREA_APROVADORA, N').')
        WHEN 'Aprovado'               THEN CONCAT(N'Aprovado por ', autor.NM_USUARIO, N'. Esta é a versão oficial.')
        WHEN 'Devolvido para ajuste'  THEN CONCAT(N'Devolvido por ', autor.NM_USUARIO, N' para ajuste.')
        ELSE CONCAT(autor.NM_USUARIO, N' — ', c.NM_CICLO) END
    FROM alvo a
    JOIN ev ON ev.ID_EVENTO = a.ID_EVENTO
    JOIN PM.AIP_CICLO c ON c.ID_CICLO = ev.ID_CICLO
    LEFT JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD
    LEFT JOIN PM.AIP_META m ON m.ID_META = gc.ID_META
    LEFT JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = gc.ID_SITE
    LEFT JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
    /* OUTER APPLY, e não JOIN: o MDM pode ter mais de uma linha por matrícula e isso duplicaria o aviso.
       A matrícula é comparada pelo número, porque o MDM guarda com zeros à esquerda. */
    OUTER APPLY (SELECT TOP (1) h.NM_USUARIO, h.CD_EMAIL FROM CI.KZN_MDM_HIERARQUIA h
                 WHERE TRY_CAST(h.CD_MATRICULA AS BIGINT) = TRY_CAST(a.DESTINO AS BIGINT)
                    OR UPPER(LTRIM(RTRIM(CAST(h.CD_MATRICULA AS VARCHAR(20))))) = UPPER(a.DESTINO)) quem
    OUTER APPLY (SELECT TOP (1) h.NM_USUARIO FROM CI.KZN_MDM_HIERARQUIA h
                 WHERE TRY_CAST(h.CD_MATRICULA AS BIGINT) = TRY_CAST(ev.CD_MATRICULA AS BIGINT)
                    OR UPPER(LTRIM(RTRIM(CAST(h.CD_MATRICULA AS VARCHAR(20))))) = UPPER(ev.CD_MATRICULA)) autor
    WHERE a.DESTINO <> ev.CD_MATRICULA                    /* não avisa quem fez */
      AND NOT EXISTS (SELECT 1 FROM PM.AIP_NOTIFICACAO n
                      WHERE n.ID_EVENTO = a.ID_EVENTO AND n.CD_MATRICULA_DESTINO = a.DESTINO AND n.TP_CANAL = 'TEAMS');
  END TRY
  BEGIN CATCH
    /* Avisar é importante; aprovar é mais: a falha vira recado e a aprovação segue.
       Severidade 10 é aviso, não erro, e não aborta nada. Nada de WITH LOG aqui: escrever no log do SQL é
       privilégio de sysadmin, que no Azure SQL ninguém tem — com ele, o próprio CREATE TRIGGER falha (Msg 2778).
       O que não entrou na fila se recupera com a procedure do 017. */
    DECLARE @erro NVARCHAR(2000) = CONCAT(N'TG_AIP_EVENTO_NOTIFICA: ', ERROR_MESSAGE());
    RAISERROR(@erro, 10, 1);
  END CATCH
END
GO

/* ═══ 3. A procedure do 017 preenche as mesmas colunas (recuperação, se o gatilho estiver desligado) ═══ */
CREATE OR ALTER PROCEDURE PM.SP_AIP_NOTIFICACAO_GERAR
  @DIAS INT = 7
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @desde DATETIME2(0) = DATEADD(DAY, -ABS(@DIAS), SYSDATETIME());

  /* Mesma regra do gatilho, só que olhando para trás no Action Log em vez de para a linha recém-inserida. */
  SELECT e.ID_EVENTO, e.TP_EVENTO, e.ID_CICLO, e.ID_GOAL_CARD, e.CD_MATRICULA,
         CAST(e.DS_COMENTARIO AS NVARCHAR(400)) AS DETALHE,
         CAST(e.DS_DEPOIS AS NVARCHAR(100)) COLLATE Latin1_General_CI_AI AS DEPOIS
  INTO #ev
  FROM PM.AIP_EVENTO_LOG e
  WHERE e.DT_EVENTO >= @desde
    AND e.TP_EVENTO IN ('SUBMISSAO', 'DECISAO', 'CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO');

  ;WITH alvo AS (
    SELECT ev.ID_EVENTO, p.CD_MATRICULA AS DESTINO, 'Aguardando aprovacao' AS TIPO
    FROM #ev ev
    JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD AND gc.TP_ESTADO = 'EM_APROVACAO'
    JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'APROVACAO' AND p.SG_ATIVO = 'S'
                       AND p.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
                       AND (p.ID_SITE IS NULL OR p.ID_SITE = gc.ID_SITE)
    WHERE ev.TP_EVENTO = 'SUBMISSAO'
       OR (ev.TP_EVENTO = 'DECISAO' AND ev.DEPOIS = N'Em aprovacao' COLLATE Latin1_General_CI_AI)
    UNION
    SELECT ev.ID_EVENTO, p.CD_MATRICULA,
           CASE WHEN ev.DEPOIS = N'Aprovado' COLLATE Latin1_General_CI_AI THEN 'Aprovado' ELSE 'Devolvido para ajuste' END
    FROM #ev ev
    JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD
    JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'CONTRIBUIDOR' AND p.SG_ATIVO = 'S'
                       AND p.ID_SITE = gc.ID_SITE
    WHERE ev.TP_EVENTO = 'DECISAO'
      AND ev.DEPOIS IN (N'Devolvido para ajuste' COLLATE Latin1_General_CI_AI, N'Aprovado' COLLATE Latin1_General_CI_AI)
    UNION
    SELECT ev.ID_EVENTO, '*',
           CASE ev.TP_EVENTO WHEN 'CICLO_ABERTO' THEN 'Ciclo aberto' WHEN 'CICLO_FECHADO' THEN 'Ciclo fechado' ELSE 'Ciclo reaberto' END
    FROM #ev ev WHERE ev.TP_EVENTO IN ('CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO')
  )
  INSERT PM.AIP_NOTIFICACAO
    (ID_EVENTO, CD_MATRICULA_DESTINO, TP_CANAL, TP_NOTIFICACAO, NM_DESTINO, CD_EMAIL_DESTINO, NM_AUTOR,
     CD_GOAL_CARD, NO_META, NM_META, NM_UNIDADE, NO_NIVEL, NM_AREA_APROVADORA, NO_ANO, DS_DETALHE, DS_TITULO, DS_TEXTO)
  SELECT
    a.ID_EVENTO, a.DESTINO, 'TEAMS', a.TIPO,
    CASE WHEN a.DESTINO = '*' THEN N'' ELSE quem.NM_USUARIO END,
    CASE WHEN a.DESTINO = '*' THEN NULL ELSE quem.CD_EMAIL END,
    autor.NM_USUARIO,
    gc.CD_GOAL_CARD, m.NO_META, m.NM_TITULO, u.NM_UNIDADE_ORGANIZACIONAL, na.NO_NIVEL, na.NM_AREA_APROVADORA,
    c.NO_ANO, ev.DETALHE,
    CASE WHEN a.DESTINO = '*' THEN CONCAT(a.TIPO, N' · ', c.NM_CICLO)
         ELSE CONCAT(gc.CD_GOAL_CARD, N' · ', u.NM_UNIDADE_ORGANIZACIONAL, N' · meta ', m.NO_META) END,
    CASE a.TIPO
      WHEN 'Aguardando aprovacao'   THEN CONCAT(autor.NM_USUARIO, N' enviou para aprovação. Aguardando o nível ', na.NO_NIVEL, N' (', na.NM_AREA_APROVADORA, N').')
      WHEN 'Aprovado'               THEN CONCAT(N'Aprovado por ', autor.NM_USUARIO, N'. Esta é a versão oficial.')
      WHEN 'Devolvido para ajuste'  THEN CONCAT(N'Devolvido por ', autor.NM_USUARIO, N' para ajuste.')
      ELSE CONCAT(autor.NM_USUARIO, N' — ', c.NM_CICLO) END
  FROM alvo a
  JOIN #ev ev ON ev.ID_EVENTO = a.ID_EVENTO
  JOIN PM.AIP_CICLO c ON c.ID_CICLO = ev.ID_CICLO
  LEFT JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD
  LEFT JOIN PM.AIP_META m ON m.ID_META = gc.ID_META
  LEFT JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = gc.ID_SITE
  LEFT JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
  OUTER APPLY (SELECT TOP (1) h.NM_USUARIO, h.CD_EMAIL FROM CI.KZN_MDM_HIERARQUIA h
               WHERE TRY_CAST(h.CD_MATRICULA AS BIGINT) = TRY_CAST(a.DESTINO AS BIGINT)
                  OR UPPER(LTRIM(RTRIM(CAST(h.CD_MATRICULA AS VARCHAR(20))))) = UPPER(a.DESTINO)) quem
  OUTER APPLY (SELECT TOP (1) h.NM_USUARIO FROM CI.KZN_MDM_HIERARQUIA h
               WHERE TRY_CAST(h.CD_MATRICULA AS BIGINT) = TRY_CAST(ev.CD_MATRICULA AS BIGINT)
                  OR UPPER(LTRIM(RTRIM(CAST(h.CD_MATRICULA AS VARCHAR(20))))) = UPPER(ev.CD_MATRICULA)) autor
  WHERE a.DESTINO <> ev.CD_MATRICULA
    AND NOT EXISTS (SELECT 1 FROM PM.AIP_NOTIFICACAO n
                    WHERE n.ID_EVENTO = a.ID_EVENTO AND n.CD_MATRICULA_DESTINO = a.DESTINO AND n.TP_CANAL = 'TEAMS');

  SELECT @@ROWCOUNT AS NOTIFICACOES_CRIADAS;
  DROP TABLE #ev;
END
GO

/* ═══ 4. A view agora é só leitura das colunas achatadas ═══
   Serve para conferir à mão. O Flow não precisa dela: o gatilho "Quando um item é criado" já traz tudo. */
CREATE OR ALTER VIEW PM.VW_AIP_NOTIFICACAO_TEAMS AS
SELECT n.ID_NOTIFICACAO, n.TP_NOTIFICACAO, n.NM_DESTINO, n.CD_EMAIL_DESTINO, n.NM_AUTOR,
       n.CD_GOAL_CARD, n.NO_META, n.NM_META, n.NM_UNIDADE, n.NO_NIVEL, n.NM_AREA_APROVADORA, n.NO_ANO,
       n.DS_DETALHE, n.DS_TITULO, n.DS_TEXTO, e.DT_EVENTO
FROM PM.AIP_NOTIFICACAO n
JOIN PM.AIP_EVENTO_LOG e ON e.ID_EVENTO = n.ID_EVENTO
WHERE n.TP_CANAL = 'TEAMS' AND n.DT_ENVIO IS NULL;
GO

/* ═══ PERMISSÃO DO POWER AUTOMATE ═══
   Com o gatilho "Quando um item é criado (V2)", o conector lê a TABELA (precisa de SELECT nela) e carimba o envio.

-- CREATE USER [automate_aip] FROM LOGIN [automate_aip];
-- GRANT SELECT ON PM.AIP_NOTIFICACAO                     TO [automate_aip];
-- GRANT EXECUTE ON PM.SP_AIP_NOTIFICACAO_MARCAR_ENVIADA  TO [automate_aip];
-- GRANT EXECUTE ON PM.SP_AIP_NOTIFICACAO_GERAR           TO [automate_aip];   -- só se for usar a recuperação
   ═══ */

/* ═══ CONFERÊNCIA ═══ */
SELECT 'colunas achatadas' AS ITEM, CASE WHEN COL_LENGTH('PM.AIP_NOTIFICACAO', 'DS_TEXTO') IS NULL THEN 'FALTOU' ELSE 'ok' END AS SITUACAO
UNION ALL SELECT 'gatilho na fila', CASE WHEN OBJECT_ID('PM.TG_AIP_EVENTO_NOTIFICA') IS NULL THEN 'FALTOU' ELSE 'ok' END
UNION ALL SELECT 'gatilho ligado', CASE WHEN EXISTS (SELECT 1 FROM sys.triggers WHERE name = 'TG_AIP_EVENTO_NOTIFICA' AND is_disabled = 0) THEN 'ok' ELSE 'DESLIGADO' END
UNION ALL SELECT 'na fila, aguardando envio', CAST(COUNT(*) AS VARCHAR(10)) FROM PM.AIP_NOTIFICACAO WHERE TP_CANAL = 'TEAMS' AND DT_ENVIO IS NULL;

/* A partir daqui a fila se alimenta sozinha: a próxima submissão ou decisão já cria a linha.
   Para trazer o que ficou para trás:   EXEC PM.SP_AIP_NOTIFICACAO_GERAR @DIAS = 1;
   Para esvaziar sem postar nada:       UPDATE PM.AIP_NOTIFICACAO SET DT_ENVIO = SYSDATETIME() WHERE TP_CANAL = 'TEAMS' AND DT_ENVIO IS NULL;
   Para desligar o gatilho:             DISABLE TRIGGER PM.TG_AIP_EVENTO_NOTIFICA ON PM.AIP_EVENTO_LOG; */
