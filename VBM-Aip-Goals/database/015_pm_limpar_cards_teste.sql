/* =====================================================================================================================
   AIP Goals — LIMPEZA PARA BATERIA DE TESTES (uso manual, NÃO faz parte do deploy; rodar só no DEV).
   Zera o conteúdo e as aprovações dos Goal Cards da unidade @UNIDADE (padrão: P&CI) em UM ciclo, para subir as fichas de novo:
     • apaga as versões enviadas (AIP_GOAL_CARD_VERSAO) e as decisões por nível (AIP_DECISAO_NIVEL);
     • volta cada Goal Card da unidade para o estado inicial: Rascunho, sem edição salva, sem nível de aprovação, sem versão oficial.
   NÃO apaga: as METAS e os pesos da unidade, ciclo, janelas, outras unidades, níveis de aprovação, papéis/aprovadores nem os
   próprios Goal Cards (as fichas continuam existindo, vazias). O histórico do Action Log é imutável (trigger) e, por padrão, fica como está.

   Como usar:
     1) confira @ANO (ciclo) e @UNIDADE (nome exato da unidade, como no seletor; NULL = todas as unidades do ciclo);
     2) rode como está: com @CONFIRMAR = 0 ele só MOSTRA o que seria apagado e desfaz tudo (ensaio);
     3) conferiu? troque @CONFIRMAR para 1 e rode de novo.
   @LIMPAR_LOG = 1 também apaga os eventos do Action Log e as notificações dos cards afetados (desliga a trava de
   imutabilidade só durante a limpeza e a religa). Use só em teste: apaga o rastro de auditoria.
   ===================================================================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @ANO        SMALLINT      = 2027;   -- ciclo a limpar
DECLARE @UNIDADE    NVARCHAR(100) = N'P&CI'; -- unidade a limpar (nome exato); NULL = todas as unidades do ciclo
DECLARE @CONFIRMAR  BIT           = 0;      -- 0 = ensaio (desfaz); 1 = apaga de verdade
DECLARE @LIMPAR_LOG BIT           = 0;      -- 1 = apaga também o Action Log dos cards afetados

DECLARE @ciclo INT = (SELECT ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = @ANO);
IF @ciclo IS NULL BEGIN RAISERROR('Ciclo %d não encontrado.', 16, 1, @ANO); RETURN; END

IF @UNIDADE IS NOT NULL AND NOT EXISTS (SELECT 1 FROM PM.UNIDADE_ORGANIZACIONAL WHERE NM_UNIDADE_ORGANIZACIONAL = @UNIDADE)
BEGIN RAISERROR('Unidade "%s" não encontrada.', 16, 1, @UNIDADE); RETURN; END

-- Cards afetados: os do ciclo, da unidade informada (todas se NULL)
DECLARE @cards TABLE (ID_GOAL_CARD INT PRIMARY KEY);
INSERT @cards
SELECT gc.ID_GOAL_CARD
FROM PM.AIP_GOAL_CARD gc
JOIN PM.AIP_META m ON m.ID_META = gc.ID_META AND m.ID_CICLO = @ciclo
JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = gc.ID_SITE
WHERE @UNIDADE IS NULL OR u.NM_UNIDADE_ORGANIZACIONAL = @UNIDADE;

PRINT CONCAT('Ciclo ', @ANO, ' · unidade: ', COALESCE(@UNIDADE, 'todas'));
SELECT 'Goal Cards afetados' AS ITEM, COUNT(*) AS QTDE FROM @cards
UNION ALL SELECT 'Versões enviadas a apagar', COUNT(*) FROM PM.AIP_GOAL_CARD_VERSAO v JOIN @cards c ON c.ID_GOAL_CARD = v.ID_GOAL_CARD
UNION ALL SELECT 'Decisões por nível a apagar', COUNT(*) FROM PM.AIP_DECISAO_NIVEL d JOIN PM.AIP_GOAL_CARD_VERSAO v ON v.ID_VERSAO = d.ID_VERSAO JOIN @cards c ON c.ID_GOAL_CARD = v.ID_GOAL_CARD
UNION ALL SELECT 'Cards com rascunho salvo', COUNT(*) FROM PM.AIP_GOAL_CARD g JOIN @cards c ON c.ID_GOAL_CARD = g.ID_GOAL_CARD WHERE g.DS_RASCUNHO IS NOT NULL
UNION ALL SELECT 'Cards fora de Rascunho', COUNT(*) FROM PM.AIP_GOAL_CARD g JOIN @cards c ON c.ID_GOAL_CARD = g.ID_GOAL_CARD WHERE g.TP_ESTADO <> 'RASCUNHO'
UNION ALL SELECT 'Eventos do Action Log (só apaga se @LIMPAR_LOG = 1)', COUNT(*) FROM PM.AIP_EVENTO_LOG e JOIN @cards c ON c.ID_GOAL_CARD = e.ID_GOAL_CARD;

BEGIN TRANSACTION;

DELETE d FROM PM.AIP_DECISAO_NIVEL d
  JOIN PM.AIP_GOAL_CARD_VERSAO v ON v.ID_VERSAO = d.ID_VERSAO JOIN @cards c ON c.ID_GOAL_CARD = v.ID_GOAL_CARD;
DELETE v FROM PM.AIP_GOAL_CARD_VERSAO v JOIN @cards c ON c.ID_GOAL_CARD = v.ID_GOAL_CARD;

UPDATE g SET TP_ESTADO = 'RASCUNHO', NO_VERSAO_OFICIAL = NULL, ID_NIVEL_APROVACAO = NULL, DS_RASCUNHO = NULL
FROM PM.AIP_GOAL_CARD g JOIN @cards c ON c.ID_GOAL_CARD = g.ID_GOAL_CARD;

IF @LIMPAR_LOG = 1
BEGIN
  ALTER TABLE PM.AIP_EVENTO_LOG DISABLE TRIGGER TG_AIP_EVENTO_IMUTAVEL;
  DELETE n FROM PM.AIP_NOTIFICACAO n JOIN PM.AIP_EVENTO_LOG e ON e.ID_EVENTO = n.ID_EVENTO JOIN @cards c ON c.ID_GOAL_CARD = e.ID_GOAL_CARD;
  UPDATE e SET ID_EVENTO_PAI = NULL FROM PM.AIP_EVENTO_LOG e WHERE e.ID_EVENTO_PAI IN (SELECT e2.ID_EVENTO FROM PM.AIP_EVENTO_LOG e2 JOIN @cards c ON c.ID_GOAL_CARD = e2.ID_GOAL_CARD);
  DELETE e FROM PM.AIP_EVENTO_LOG e JOIN @cards c ON c.ID_GOAL_CARD = e.ID_GOAL_CARD;
  ALTER TABLE PM.AIP_EVENTO_LOG ENABLE TRIGGER TG_AIP_EVENTO_IMUTAVEL;
END

IF @CONFIRMAR = 1
BEGIN
  COMMIT TRANSACTION;
  PRINT 'CONCLUÍDO: cadastro e aprovações apagados.';
END
ELSE
BEGIN
  ROLLBACK TRANSACTION;
  PRINT 'ENSAIO: nada foi apagado. Troque @CONFIRMAR para 1 para executar.';
END

-- Situação depois (no ensaio mostra o estado original, pois foi desfeito)
SELECT g.TP_ESTADO, COUNT(*) AS QTDE FROM PM.AIP_GOAL_CARD g JOIN @cards c ON c.ID_GOAL_CARD = g.ID_GOAL_CARD GROUP BY g.TP_ESTADO;
