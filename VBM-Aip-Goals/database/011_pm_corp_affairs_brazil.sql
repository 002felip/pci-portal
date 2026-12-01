/* =====================================================================================================================
   AIP Goals — renomeia a unidade "Corporate affairs" para "Corp Affairs Brazil" (pedido de 01/12/2026). Só troca o nome:
   o código da unidade (ID), os Goal Cards (inclusive os códigos GC-…), papéis, pesos e exceções continuam ligados a ela.
   Pode repetir: se o nome já foi trocado, não faz nada.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO
UPDATE PM.UNIDADE_ORGANIZACIONAL SET NM_UNIDADE_ORGANIZACIONAL = N'Corp Affairs Brazil', DT_ATUALIZACAO = SYSDATETIME()
WHERE LTRIM(RTRIM(NM_UNIDADE_ORGANIZACIONAL)) = N'Corporate affairs';
GO
SELECT ID_UNIDADE_ORGANIZACIONAL, NM_UNIDADE_ORGANIZACIONAL, NO_NIVEL_HIERARQUIA FROM PM.UNIDADE_ORGANIZACIONAL
WHERE NM_UNIDADE_ORGANIZACIONAL LIKE N'%Affairs%';
