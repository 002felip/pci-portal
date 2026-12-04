/* =====================================================================================================================
   AIP Goals — o comentário geral da devolução passa a ser OPCIONAL (03/12/2026).

   O QUE ESTAVA ERRADO: a aplicação deixou o campo "Comentário" do rodapé da decisão opcional ao devolver, porque o
   que precisa ser ajustado já é escrito em cada seção marcada (RN-08 continua exigindo pelo menos uma seção marcada,
   com o comentário dela). O banco, porém, continuou com dois CHECKs exigindo DS_COMENTARIO_DECISAO em toda devolução:

     CK_AIP_VERSAO_COMENTARIO        em PM.AIP_GOAL_CARD_VERSAO
     CK_AIP_DECISAO_NIVEL_COMENTARIO em PM.AIP_DECISAO_NIVEL

   Devolver sem o comentário do rodapé falharia na gravação, com erro de constraint. Este script alinha o banco à regra.
   O que NÃO muda: a devolução continua precisando de seção marcada para ajuste e do comentário de cada seção marcada
   (guardados em DS_REVISAO_SECOES, cuja obrigatoriedade continua valendo pelo CK_AIP_VERSAO_REVISAO).

   Rodar em BDIBPBMSA_DEV e em BDIBPBMSA_PRD. Pode rodar mais de uma vez.
   ===================================================================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID('PM.CK_AIP_VERSAO_COMENTARIO', 'C') IS NOT NULL
BEGIN
  ALTER TABLE PM.AIP_GOAL_CARD_VERSAO DROP CONSTRAINT CK_AIP_VERSAO_COMENTARIO;
  PRINT 'CK_AIP_VERSAO_COMENTARIO removido.';
END
ELSE
  PRINT 'CK_AIP_VERSAO_COMENTARIO ja nao existe.';
GO

IF OBJECT_ID('PM.CK_AIP_DECISAO_NIVEL_COMENTARIO', 'C') IS NOT NULL
BEGIN
  ALTER TABLE PM.AIP_DECISAO_NIVEL DROP CONSTRAINT CK_AIP_DECISAO_NIVEL_COMENTARIO;
  PRINT 'CK_AIP_DECISAO_NIVEL_COMENTARIO removido.';
END
ELSE
  PRINT 'CK_AIP_DECISAO_NIVEL_COMENTARIO ja nao existe.';
GO

/* ═══ CONFERÊNCIA ═══ nenhuma das duas deve aparecer */
SELECT c.name AS constraint_restante
FROM sys.check_constraints c
WHERE c.name IN ('CK_AIP_VERSAO_COMENTARIO', 'CK_AIP_DECISAO_NIVEL_COMENTARIO');
GO
