/* =====================================================================================================================
   AIP Goals — CORREÇÃO PONTUAL (17/12/2026): devolve ao nível 2 (ex.: "ExCO and HR") os Goal Cards que foram
   aprovados por engano nos dois níveis. O nível 1 (ex.: "P&CI and COO") continua aprovado e não refaz.

   NÃO é migração: não cria nem altera tabela, coluna ou regra. Só atualiza e acrescenta linhas, dentro de uma transação.
   Rode UMA vez, depois de conferir a prévia. Não rode junto do deploy.

   Como usar
     1) Ajuste os parâmetros logo abaixo (ciclo, quem aprovou, janela de data) e deixe @APLICAR = 0.
        Rode: ele só MOSTRA os cards que seriam afetados. Nada é gravado.
     2) Conferindo a lista, troque @APLICAR para 1 e rode de novo.
     3) Confira o resultado mostrado no final. Se algo estiver fora do esperado, o script desfaz tudo (ROLLBACK).

   O que muda, por card (somente os da prévia)
     PM.AIP_GOAL_CARD         APROVADO -> EM_APROVACAO, sem versão oficial, no nível 2
     PM.AIP_GOAL_CARD_VERSAO  limpa a decisão final da versão oficial (decisão, data, quem, comentário, seções)
     PM.AIP_DECISAO_NIVEL     apaga SÓ a linha do nível 2 dessa versão; a do nível 1 permanece
     PM.AIP_EVENTO_LOG        acrescenta 1 evento REABERTURA, com quem aprovou o nível 2, quando e o comentário
                              (o log é imutável: as aprovações antigas continuam lá). REABERTURA não dispara aviso no Teams.
   O que NÃO muda: o texto das fichas, as versões, os pesos, as metas, os outros cards e os outros níveis.

   Quais cards entram (todos os filtros valem juntos)
     - Goal Card APROVADO do ciclo escolhido, cuja versão oficial tem decisão final APROVADO;
     - com decisão APROVADO registrada no nível 2 dessa versão (cards que não passam pelo nível 2 ficam de fora);
     - da unidade @UNIDADE (padrão: Corp. Affairs Brazil; NULL = todas);
     - se @MATRICULA_APROVADOR / @DE / @ATE forem informados, só quem aprovou o nível 2 por essa matrícula e nessa janela.
   ===================================================================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;

/* ───── PARÂMETROS ───── */
DECLARE @APLICAR              BIT          = 0;       -- 0 = só mostra a prévia (nada é gravado) · 1 = aplica a correção
DECLARE @ID_CICLO             INT          = NULL;    -- NULL = o ciclo aberto
DECLARE @UNIDADE              NVARCHAR(100) = N'Corp. Affairs Brazil';  -- só os cards desta unidade (nome como na Administração) · NULL = todas
DECLARE @MATRICULA_APROVADOR  VARCHAR(20)  = NULL;    -- ex.: matrícula da administradora que aprovou por engano · NULL = qualquer um
DECLARE @DE                   DATETIME2(0) = NULL;    -- aprovações do nível 2 a partir de (ex.: '2026-12-15 00:00') · NULL = sem limite
DECLARE @ATE                  DATETIME2(0) = NULL;    -- ... até (ex.: '2026-12-17 23:59') · NULL = sem limite
DECLARE @EXECUTOR             VARCHAR(20)  = 'CORRECAO-SQL';  -- vai como autor do evento de correção no Action Log (até 20 caracteres)
/* ───────────────────── */

IF @ID_CICLO IS NULL SELECT TOP (1) @ID_CICLO = ID_CICLO FROM PM.AIP_CICLO WHERE SG_STATUS = 'S' ORDER BY ID_CICLO DESC;
IF @ID_CICLO IS NULL BEGIN RAISERROR('Nenhum ciclo aberto: informe @ID_CICLO.', 16, 1); RETURN; END;

IF OBJECT_ID('tempdb..#alvo') IS NOT NULL DROP TABLE #alvo;

SELECT gc.ID_GOAL_CARD, gc.CD_GOAL_CARD, gc.NO_VERSAO_OFICIAL,
       v.ID_VERSAO, nl.ID_NIVEL_APROVACAO AS ID_NIVEL2, nl.NM_AREA_APROVADORA AS NM_NIVEL2,
       d.CD_MATRICULA_DECISAO AS QUEM, d.DT_DECISAO AS QUANDO, d.DS_COMENTARIO_DECISAO AS COMENTARIO
  INTO #alvo
  FROM PM.AIP_GOAL_CARD gc
  JOIN PM.AIP_META m ON m.ID_META = gc.ID_META AND m.ID_CICLO = @ID_CICLO
  JOIN PM.AIP_GOAL_CARD_VERSAO v ON v.ID_GOAL_CARD = gc.ID_GOAL_CARD AND v.NO_VERSAO = gc.NO_VERSAO_OFICIAL AND v.TP_DECISAO = 'APROVADO'
  JOIN PM.UNIDADE_ORGANIZACIONAL un ON un.ID_UNIDADE_ORGANIZACIONAL = gc.ID_SITE
  JOIN PM.AIP_NIVEL_APROVACAO nl ON nl.ID_CICLO = @ID_CICLO AND nl.NO_NIVEL = 2
  JOIN PM.AIP_DECISAO_NIVEL d ON d.ID_VERSAO = v.ID_VERSAO AND d.ID_NIVEL_APROVACAO = nl.ID_NIVEL_APROVACAO AND d.TP_DECISAO = 'APROVADO'
 WHERE gc.TP_ESTADO = 'APROVADO'
   AND (@UNIDADE IS NULL OR LTRIM(RTRIM(un.NM_UNIDADE_ORGANIZACIONAL)) = @UNIDADE)
   AND (@MATRICULA_APROVADOR IS NULL OR d.CD_MATRICULA_DECISAO = @MATRICULA_APROVADOR)
   AND (@DE  IS NULL OR d.DT_DECISAO >= @DE)
   AND (@ATE IS NULL OR d.DT_DECISAO <= @ATE);

DECLARE @N INT = (SELECT COUNT(*) FROM #alvo);

SELECT CAST(@APLICAR AS INT) AS APLICAR, @ID_CICLO AS ID_CICLO, @N AS CARDS_AFETADOS;
SELECT CD_GOAL_CARD, NO_VERSAO_OFICIAL AS VERSAO, NM_NIVEL2 AS NIVEL_DESTINO, QUEM AS APROVOU_NIVEL2, QUANDO AS EM, COMENTARIO
  FROM #alvo ORDER BY CD_GOAL_CARD;

IF @APLICAR = 0 BEGIN PRINT 'PRÉVIA: nada foi alterado. Confira a lista e rode de novo com @APLICAR = 1.'; RETURN; END;
IF @N = 0 BEGIN PRINT 'Nenhum card atende aos filtros: nada a fazer.'; RETURN; END;

BEGIN TRY
  BEGIN TRAN;

  -- 1) Registro no Action Log (antes de apagar a decisão: guarda quem aprovou, quando e o comentário)
  INSERT PM.AIP_EVENTO_LOG (ID_CICLO, TP_EVENTO, CD_MATRICULA, TP_GRUPO, ID_GOAL_CARD, DS_COMENTARIO, DS_ANTES, DS_DEPOIS)
  SELECT @ID_CICLO, 'REABERTURA', @EXECUTOR, 'ADMIN', a.ID_GOAL_CARD,
         LEFT(CONCAT(N'correção: a aprovação da v', a.NO_VERSAO_OFICIAL, N' no nível 2 (', a.NM_NIVEL2, N') foi feita por engano e foi desfeita; o card voltou a aguardar este nível. ',
                     N'Aprovação desfeita: ', a.QUEM, N' em ', CONVERT(VARCHAR(19), a.QUANDO, 120),
                     CASE WHEN a.COMENTARIO IS NULL THEN N'' ELSE CONCAT(N' — ', a.COMENTARIO) END), 4000),
         'Aprovado', 'Em aprovação'
    FROM #alvo a;

  -- 2) Versão oficial: limpa a decisão final (as colunas de decisão precisam ficar nulas juntas)
  UPDATE v SET v.TP_DECISAO = NULL, v.DS_COMENTARIO_DECISAO = NULL, v.DS_REVISAO_SECOES = NULL, v.DT_DECISAO = NULL, v.CD_MATRICULA_DECISAO = NULL
    FROM PM.AIP_GOAL_CARD_VERSAO v JOIN #alvo a ON a.ID_VERSAO = v.ID_VERSAO;
  IF @@ROWCOUNT <> @N THROW 50010, N'Versões afetadas diferentes do esperado: nada foi gravado.', 1;

  -- 3) Decisão do nível 2: apaga só ela (a do nível 1 fica)
  DELETE d FROM PM.AIP_DECISAO_NIVEL d JOIN #alvo a ON a.ID_VERSAO = d.ID_VERSAO AND a.ID_NIVEL2 = d.ID_NIVEL_APROVACAO;
  IF @@ROWCOUNT <> @N THROW 50011, N'Decisões do nível 2 diferentes do esperado: nada foi gravado.', 1;

  -- 4) Card: volta a aguardar a aprovação do nível 2
  UPDATE gc SET gc.TP_ESTADO = 'EM_APROVACAO', gc.NO_VERSAO_OFICIAL = NULL, gc.ID_NIVEL_APROVACAO = a.ID_NIVEL2, gc.DT_ATUALIZACAO = SYSDATETIME()
    FROM PM.AIP_GOAL_CARD gc JOIN #alvo a ON a.ID_GOAL_CARD = gc.ID_GOAL_CARD
   WHERE gc.TP_ESTADO = 'APROVADO';
  IF @@ROWCOUNT <> @N THROW 50012, N'Cards afetados diferentes do esperado: nada foi gravado.', 1;

  COMMIT;
  PRINT CONCAT('OK: ', @N, ' card(s) voltaram a aguardar aprovação no nível 2.');
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK;
  PRINT CONCAT('ERRO — nada foi gravado: ', ERROR_MESSAGE());
  THROW;
END CATCH;

-- Conferência final: os cards devem estar EM_APROVACAO, no nível 2, sem versão oficial
SELECT gc.CD_GOAL_CARD, gc.TP_ESTADO, na.NO_NIVEL, na.NM_AREA_APROVADORA, gc.NO_VERSAO_OFICIAL
  FROM PM.AIP_GOAL_CARD gc JOIN #alvo a ON a.ID_GOAL_CARD = gc.ID_GOAL_CARD
  LEFT JOIN PM.AIP_NIVEL_APROVACAO na ON na.ID_NIVEL_APROVACAO = gc.ID_NIVEL_APROVACAO ORDER BY gc.CD_GOAL_CARD;
