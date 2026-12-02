/* =====================================================================================================================
   AIP Goals — o escopo de atuação "Ásia" passa a se chamar "JPN" (D-67). Só troca o valor gravado nas unidades
   (PM.UNIDADE_ORGANIZACIONAL.NM_ESCOPO_ATUACAO); não altera mais nada. Pode repetir: sem "Ásia", não faz nada.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO
UPDATE PM.UNIDADE_ORGANIZACIONAL SET NM_ESCOPO_ATUACAO = N'JPN', DT_ATUALIZACAO = SYSDATETIME()
WHERE NM_ESCOPO_ATUACAO IN (N'Ásia', N'Asia');
GO
SELECT NM_ESCOPO_ATUACAO, COUNT(*) AS UNIDADES FROM PM.UNIDADE_ORGANIZACIONAL GROUP BY NM_ESCOPO_ATUACAO ORDER BY NM_ESCOPO_ATUACAO;
