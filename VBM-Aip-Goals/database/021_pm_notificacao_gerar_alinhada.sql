/* =====================================================================================================================
   AIP Goals — ALINHA A PROCEDURE DE RECUPERAÇÃO COM A APLICAÇÃO, E REPARA A FILA SEM CANAL

   DOIS PROBLEMAS, A MESMA ORIGEM

   1. PM.SP_AIP_NOTIFICACAO_GERAR nasceu no 018, antes do inglês (D-79) e antes do canal por BU (D-80). Ela ainda
      escreve em português e sem canal — ou seja, a via de recuperação produzia exatamente o defeito que ela
      deveria consertar. O corpo abaixo é o MESMO SQL que a aplicação usa em `enfileirarNotificacoes`, com a data
      no lugar da lista de eventos.

   2. Os avisos criados por uma versão da aplicação anterior ao D-80 ficaram com CD_CANAL_TEAMS nulo. O fluxo os
      descarta em silêncio, na condição "Tem canal". O bloco do fim recria essas linhas com o canal certo.

   POR QUE RECRIAR E NÃO SÓ ATUALIZAR: o gatilho do Power Automate é "Quando um item é criado". Ele já passou por
   aquelas linhas; preencher o canal nelas não faz o fluxo voltar atrás. Linha nova, sim, ele vê.

   ONDE RODAR: no banco da aplicação, depois do 020. Idempotente.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE PM.SP_AIP_NOTIFICACAO_GERAR
  @DIAS INT = 7
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @desde DATETIME2(0) = DATEADD(DAY, -ABS(@DIAS), SYSDATETIME());

;WITH ev AS (
      SELECT e.ID_EVENTO, e.TP_EVENTO, e.ID_CICLO, e.ID_GOAL_CARD, e.CD_MATRICULA,
             CAST(e.DS_COMENTARIO AS NVARCHAR(400)) AS DETALHE,
             CAST(e.DS_DEPOIS AS NVARCHAR(100)) COLLATE Latin1_General_CI_AI AS DEPOIS
      FROM PM.AIP_EVENTO_LOG e WHERE e.DT_EVENTO >= @desde
        AND e.TP_EVENTO IN ('SUBMISSAO', 'DECISAO', 'CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO')
    ),
    alvo AS (
      SELECT ev.ID_EVENTO, p.CD_MATRICULA AS DESTINO, 'Awaiting approval' AS TIPO
      FROM ev
      JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD AND gc.TP_ESTADO = 'EM_APROVACAO'
      JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'APROVACAO' AND p.SG_ATIVO = 'S'
                         AND p.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO
                         AND (p.ID_SITE IS NULL OR p.ID_SITE = gc.ID_SITE)
      WHERE ev.TP_EVENTO = 'SUBMISSAO'
         OR (ev.TP_EVENTO = 'DECISAO' AND ev.DEPOIS = N'Em aprovacao' COLLATE Latin1_General_CI_AI)
      UNION
      SELECT ev.ID_EVENTO, p.CD_MATRICULA,
             CASE WHEN ev.DEPOIS = N'Aprovado' COLLATE Latin1_General_CI_AI THEN 'Approved' ELSE 'Returned for changes' END
      FROM ev
      JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = ev.ID_GOAL_CARD
      JOIN PM.AIP_PAPEL p ON p.ID_CICLO = ev.ID_CICLO AND p.TP_GRUPO = 'CONTRIBUIDOR' AND p.SG_ATIVO = 'S'
                         AND p.ID_SITE = gc.ID_SITE
      WHERE ev.TP_EVENTO = 'DECISAO'
        AND ev.DEPOIS IN (N'Devolvido para ajuste' COLLATE Latin1_General_CI_AI, N'Aprovado' COLLATE Latin1_General_CI_AI)
      UNION
      SELECT ev.ID_EVENTO, '*',
             CASE ev.TP_EVENTO WHEN 'CICLO_ABERTO' THEN 'Cycle opened' WHEN 'CICLO_FECHADO' THEN 'Cycle closed' ELSE 'Cycle reopened' END
      FROM ev WHERE ev.TP_EVENTO IN ('CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO')
    )
    INSERT PM.AIP_NOTIFICACAO
      (ID_EVENTO, CD_MATRICULA_DESTINO, TP_CANAL, TP_NOTIFICACAO, NM_DESTINO, CD_EMAIL_DESTINO, NM_AUTOR,
       CD_GOAL_CARD, NO_META, NM_META, NM_UNIDADE, NO_NIVEL, NM_AREA_APROVADORA, NO_ANO, DS_DETALHE, DS_TITULO, DS_TEXTO,
       CD_EQUIPE_TEAMS, CD_CANAL_TEAMS)
    SELECT a.ID_EVENTO, a.DESTINO, 'TEAMS', a.TIPO,
      CASE WHEN a.DESTINO = '*' THEN N'' ELSE quem.NM_USUARIO END,
      CASE WHEN a.DESTINO = '*' THEN NULL ELSE quem.CD_EMAIL END,
      autor.NM_USUARIO,
      gc.CD_GOAL_CARD, m.NO_META, m.NM_TITULO, u.NM_UNIDADE_ORGANIZACIONAL, na.NO_NIVEL, na.NM_AREA_APROVADORA,
      c.NO_ANO, ev.DETALHE,
      CASE WHEN a.DESTINO = '*' THEN CONCAT(a.TIPO, N' · ', c.NM_CICLO)
           ELSE CONCAT(gc.CD_GOAL_CARD, N' · ', u.NM_UNIDADE_ORGANIZACIONAL, N' · goal ', m.NO_META) END,
      /* Submeter e "aprovado, segue adiante" chegam no mesmo TIPO, mas a frase é outra. */
      CASE
        WHEN ev.TP_EVENTO = 'SUBMISSAO'      THEN CONCAT(autor.NM_USUARIO, N' submitted this Goal Card. Waiting on level ', na.NO_NIVEL, N' (', na.NM_AREA_APROVADORA, N').')
        WHEN a.TIPO = 'Awaiting approval'    THEN CONCAT(N'Approved by ', autor.NM_USUARIO, N' at the previous level. Now waiting on level ', na.NO_NIVEL, N' (', na.NM_AREA_APROVADORA, N').')
        WHEN a.TIPO = 'Approved'             THEN CONCAT(N'Approved by ', autor.NM_USUARIO, N'. This is the official version.')
        WHEN a.TIPO = 'Returned for changes' THEN CONCAT(N'Returned by ', autor.NM_USUARIO, N' for changes.')
        ELSE CONCAT(autor.NM_USUARIO, N' — ', c.NM_CICLO) END,
      canal.CD_EQUIPE_TEAMS, canal.CD_CANAL_TEAMS
    FROM alvo a
    JOIN ev ON ev.ID_EVENTO = a.ID_EVENTO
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
    /* O canal da BU; na falta dele, o canal padrão (a linha de ID_UNIDADE nulo). O ORDER BY é o que faz o
       próprio vencer o padrão quando os dois existem. */
    OUTER APPLY (SELECT TOP (1) ct.CD_EQUIPE_TEAMS, ct.CD_CANAL_TEAMS
                 FROM PM.AIP_CANAL_TEAMS ct
                 WHERE ct.SG_ATIVO = 'S' AND (ct.ID_UNIDADE = gc.ID_SITE OR ct.ID_UNIDADE IS NULL)
                 ORDER BY CASE WHEN ct.ID_UNIDADE IS NULL THEN 1 ELSE 0 END) canal
    WHERE a.DESTINO <> ev.CD_MATRICULA
      AND NOT EXISTS (SELECT 1 FROM PM.AIP_NOTIFICACAO n
                      WHERE n.ID_EVENTO = a.ID_EVENTO AND n.CD_MATRICULA_DESTINO = a.DESTINO AND n.TP_CANAL = 'TEAMS');

  SELECT @@ROWCOUNT AS NOTIFICACOES_CRIADAS;
END
GO

/* ═══ REPARO ═══ avisos que nasceram sem canal, ainda não enviados ═══
   Primeiro recria com o canal; depois marca os velhos como enviados, para não ficarem pendurados na fila. */
BEGIN TRANSACTION;

INSERT PM.AIP_NOTIFICACAO
  (ID_EVENTO, CD_MATRICULA_DESTINO, TP_CANAL, TP_NOTIFICACAO, NM_DESTINO, CD_EMAIL_DESTINO, NM_AUTOR,
   CD_GOAL_CARD, NO_META, NM_META, NM_UNIDADE, NO_NIVEL, NM_AREA_APROVADORA, NO_ANO, DS_DETALHE, DS_TITULO, DS_TEXTO,
   CD_EQUIPE_TEAMS, CD_CANAL_TEAMS)
SELECT
  n.ID_EVENTO, n.CD_MATRICULA_DESTINO, n.TP_CANAL, n.TP_NOTIFICACAO, n.NM_DESTINO, n.CD_EMAIL_DESTINO, n.NM_AUTOR,
  n.CD_GOAL_CARD, n.NO_META, n.NM_META, n.NM_UNIDADE, n.NO_NIVEL, n.NM_AREA_APROVADORA, n.NO_ANO, n.DS_DETALHE,
  n.DS_TITULO, n.DS_TEXTO, canal.CD_EQUIPE_TEAMS, canal.CD_CANAL_TEAMS
FROM PM.AIP_NOTIFICACAO n
JOIN PM.AIP_EVENTO_LOG e ON e.ID_EVENTO = n.ID_EVENTO
LEFT JOIN PM.AIP_GOAL_CARD gc ON gc.ID_GOAL_CARD = e.ID_GOAL_CARD
OUTER APPLY (SELECT TOP (1) ct.CD_EQUIPE_TEAMS, ct.CD_CANAL_TEAMS
             FROM PM.AIP_CANAL_TEAMS ct
             WHERE ct.SG_ATIVO = 'S' AND (ct.ID_UNIDADE = gc.ID_SITE OR ct.ID_UNIDADE IS NULL)
             ORDER BY CASE WHEN ct.ID_UNIDADE IS NULL THEN 1 ELSE 0 END) canal
WHERE n.TP_CANAL = 'TEAMS' AND n.DT_ENVIO IS NULL AND n.CD_CANAL_TEAMS IS NULL
  AND canal.CD_CANAL_TEAMS IS NOT NULL;

UPDATE PM.AIP_NOTIFICACAO SET DT_ENVIO = SYSDATETIME()
WHERE TP_CANAL = 'TEAMS' AND DT_ENVIO IS NULL AND CD_CANAL_TEAMS IS NULL;

COMMIT;

/* ═══ CONFERÊNCIA ═══ */
SELECT 'ainda sem canal na fila' AS ITEM, COUNT(*) AS QTDE
FROM PM.AIP_NOTIFICACAO WHERE TP_CANAL = 'TEAMS' AND DT_ENVIO IS NULL AND CD_CANAL_TEAMS IS NULL
UNION ALL SELECT 'esperando o fluxo, com canal', COUNT(*)
FROM PM.AIP_NOTIFICACAO WHERE TP_CANAL = 'TEAMS' AND DT_ENVIO IS NULL AND CD_CANAL_TEAMS IS NOT NULL;

SELECT TOP (20) ID_NOTIFICACAO, TP_NOTIFICACAO, NM_UNIDADE, NM_DESTINO, CD_CANAL_TEAMS
FROM PM.AIP_NOTIFICACAO WHERE DT_ENVIO IS NULL ORDER BY ID_NOTIFICACAO DESC;

/* Se "ainda sem canal" ficar > 0, a BU daquelas linhas não tem canal nem padrão em PM.AIP_CANAL_TEAMS:
   corrija o 020 e rode este bloco de novo. */
