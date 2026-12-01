/* =====================================================================================================================
   AIP Goals — exceção por meta (D-62). Para bancos que já têm o 001 anterior (DEV/PRD); num banco novo o 001 já vem assim.
   Acrescenta a coluna DS_EXCECAO (vazia) em PM.AIP_GOAL_CARD: o texto próprio de uma meta numa unidade. Vazia = o card continua
   mostrando a exceção padrão da unidade (PM.AIP_CICLO_SITE), como antes. Não altera nem apaga nenhum dado. Pode repetir.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO
IF COL_LENGTH('PM.AIP_GOAL_CARD', 'DS_EXCECAO') IS NULL
  ALTER TABLE PM.AIP_GOAL_CARD ADD DS_EXCECAO NVARCHAR(2000) NULL;
GO
SELECT CASE WHEN COL_LENGTH('PM.AIP_GOAL_CARD', 'DS_EXCECAO') IS NULL THEN 'FALTA a coluna DS_EXCECAO' ELSE 'OK: PM.AIP_GOAL_CARD.DS_EXCECAO criada' END AS RESULTADO;
