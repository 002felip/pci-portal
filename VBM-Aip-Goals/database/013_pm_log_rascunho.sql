/* =====================================================================================================================
   AIP Goals — o Action Log passa a registrar o rascunho (D-69). Acrescenta 'RASCUNHO' à lista de tipos de evento
   (CK_AIP_EVENTO_TIPO) de PM.AIP_EVENTO_LOG. Não altera nem apaga nenhum registro. Pode repetir.
   Rode ANTES do deploy: sem isso, "Salvar rascunho" falha ao gravar o evento.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_AIP_EVENTO_TIPO' AND parent_object_id = OBJECT_ID('PM.AIP_EVENTO_LOG') AND definition LIKE '%RASCUNHO%')
BEGIN
  IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_AIP_EVENTO_TIPO' AND parent_object_id = OBJECT_ID('PM.AIP_EVENTO_LOG'))
    ALTER TABLE PM.AIP_EVENTO_LOG DROP CONSTRAINT CK_AIP_EVENTO_TIPO;
  ALTER TABLE PM.AIP_EVENTO_LOG ADD CONSTRAINT CK_AIP_EVENTO_TIPO CHECK (TP_EVENTO IN ('RASCUNHO', 'SUBMISSAO', 'RECOLHIMENTO', 'DECISAO', 'REABERTURA', 'COMENTARIO', 'CONFIGURACAO', 'CICLO_ABERTO', 'CICLO_FECHADO', 'CICLO_REABERTO', 'ACESSO_NEGADO'));
END
GO
SELECT name, definition FROM sys.check_constraints WHERE name = 'CK_AIP_EVENTO_TIPO' AND parent_object_id = OBJECT_ID('PM.AIP_EVENTO_LOG');
