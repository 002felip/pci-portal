/* =====================================================================================================================
   AIP Goals — A APLICAÇÃO PASSA A ESCREVER NA FILA (D-79)

   O 018 pôs um gatilho no Action Log para criar as notificações. A partir de agora quem faz isso é a própria
   aplicação, em `enfileirarNotificacoes` (aip-goals-banco.js), logo depois de gravar o evento e na mesma
   transação. A regra é a mesma, só que visível no código, testada e fora do caminho crítico do banco.

   Este script apaga o gatilho. As colunas achatadas, a fila e a procedure de recuperação do 017/018 ficam.

   ORDEM IMPORTA: publique a aplicação PRIMEIRO, depois rode isto.
   Os dois juntos não duplicam nada (o INSERT tem NOT EXISTS por evento e destinatário), mas apagar o gatilho antes
   de publicar deixa um intervalo sem aviso nenhum.

   Para voltar atrás, rode o 018 de novo: ele recria o gatilho.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO

IF OBJECT_ID('PM.TG_AIP_EVENTO_NOTIFICA') IS NOT NULL
  DROP TRIGGER PM.TG_AIP_EVENTO_NOTIFICA;
GO

/* ═══ CONFERÊNCIA ═══ */
SELECT 'gatilho removido'   AS ITEM, CASE WHEN OBJECT_ID('PM.TG_AIP_EVENTO_NOTIFICA') IS NULL THEN 'ok' ELSE 'AINDA EXISTE' END AS SITUACAO
UNION ALL SELECT 'colunas da fila',   CASE WHEN COL_LENGTH('PM.AIP_NOTIFICACAO', 'DS_TEXTO') IS NULL THEN 'FALTOU' ELSE 'ok' END
UNION ALL SELECT 'procedure de recuperação', CASE WHEN OBJECT_ID('PM.SP_AIP_NOTIFICACAO_GERAR') IS NULL THEN 'FALTOU' ELSE 'ok' END
UNION ALL SELECT 'na fila, aguardando envio', CAST(COUNT(*) AS VARCHAR(10)) FROM PM.AIP_NOTIFICACAO WHERE TP_CANAL = 'TEAMS' AND DT_ENVIO IS NULL;

/* Depois de publicar, confirme com uma ação de verdade no AIP (submeter ou decidir):
     SELECT TOP (5) ID_NOTIFICACAO, TP_NOTIFICACAO, NM_DESTINO, DS_TITULO
     FROM PM.AIP_NOTIFICACAO ORDER BY ID_NOTIFICACAO DESC;

   Evento no Action Log e nada na fila quer dizer que não havia destinatário: ninguém com papel de aprovação ativo
   no nível em que o card parou, ou nenhum contribuidor na BU. Isso se resolve na Administração, não no código.

   Ficou faltando alguma coisa do período da troca?  EXEC PM.SP_AIP_NOTIFICACAO_GERAR @DIAS = 1; */
