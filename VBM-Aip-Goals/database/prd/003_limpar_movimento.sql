/* =====================================================================================================================
   AIP Goals — LIMPAR O MOVIMENTO, MANTENDO A ADMINISTRAÇÃO

   PARA QUE SERVE: deixar o banco com o cadastro e nada mais. Apaga o que a operação gera (fichas preenchidas,
   versões, decisões, Action Log e notificações) e NÃO toca em nada que é mantido pela guia Administração.

   FICA (Administração)                              SAI (movimento)
     PM.UNIDADE_ORGANIZACIONAL                         PM.AIP_DECISAO_NIVEL        decisões de cada nível
     PM.AIP_CICLO                                      PM.AIP_GOAL_CARD_VERSAO     versões enviadas
     PM.AIP_CICLO_ETAPA        (janelas)               PM.AIP_NOTIFICACAO          avisos
     PM.AIP_NIVEL_APROVACAO    (níveis)                PM.AIP_EVENTO_LOG           Action Log
     PM.AIP_CICLO_SITE         (unidades no ciclo)     PM.AIP_GOAL_CARD            conteúdo e situação das fichas
     PM.AIP_META / AIP_META_PESO                                                   (a ficha em si só sai com
     PM.AIP_PAPEL              (pessoas e grupos)                                   @APAGAR_FICHAS = 1)

   AS FICHAS: por padrão (@APAGAR_FICHAS = 0) as linhas da AIP_GOAL_CARD continuam, voltando a Rascunho vazio.
   É o mais seguro, porque a coluna DS_EXCECAO guarda a exceção que a Administração escreveu PARA AQUELA META
   naquela unidade (D-62) — isso é cadastro e se perderia. Com @APAGAR_FICHAS = 1 as linhas somem de vez; a
   aplicação recria as fichas vazias no próximo "Salvar" da Administração, mas sem as exceções por meta.

   COMO USAR
     1. Confira @ANO (o ciclo) e as opções abaixo.
     2. Rode como está: com @CONFIRMAR = 0 ele apenas MOSTRA o que seria apagado e desfaz tudo (ensaio).
     3. Conferiu os números? Troque @CONFIRMAR para 1 e rode de novo.

   O Action Log é imutável por gatilho. Com @LIMPAR_LOG = 1 a trava é desligada só durante a limpeza e religada
   em seguida — é por isso que este script não é para o dia a dia: num banco em uso, apagar o Action Log apaga a
   auditoria. Faz sentido num ambiente que acabou de nascer e nunca foi usado de verdade.

   Pode rodar mais de uma vez. Não cria nada e não altera estrutura.
   ===================================================================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @ANO           SMALLINT = 2027;  -- ciclo a limpar
DECLARE @CONFIRMAR     BIT      = 0;     -- 0 = ensaio (desfaz tudo no fim); 1 = apaga de verdade
DECLARE @APAGAR_FICHAS BIT      = 0;     -- 0 = fichas voltam a Rascunho vazio; 1 = linhas da AIP_GOAL_CARD apagadas
DECLARE @LIMPAR_LOG    BIT      = 1;     -- 1 = apaga Action Log e notificações do ciclo

DECLARE @ciclo INT = (SELECT ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = @ANO);
IF @ciclo IS NULL BEGIN RAISERROR('Ciclo %d não encontrado.', 16, 1, @ANO); RETURN; END

/* Fichas do ciclo: as metas do ciclo amarram tudo. */
DECLARE @cards TABLE (ID_GOAL_CARD INT PRIMARY KEY);
INSERT @cards
SELECT gc.ID_GOAL_CARD FROM PM.AIP_GOAL_CARD gc
JOIN PM.AIP_META m ON m.ID_META = gc.ID_META AND m.ID_CICLO = @ciclo;

PRINT CONCAT('Ciclo ', @ANO, ' · ensaio = ', CASE WHEN @CONFIRMAR = 1 THEN 'NÃO (apaga de verdade)' ELSE 'SIM' END);

/* ═══ ANTES ═══ o que existe hoje, dos dois lados */
SELECT 'FICA · unidades'          AS ITEM, COUNT(*) AS QTDE FROM PM.UNIDADE_ORGANIZACIONAL
UNION ALL SELECT 'FICA · janelas do ciclo',   COUNT(*) FROM PM.AIP_CICLO_ETAPA      WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'FICA · níveis de aprovação',COUNT(*) FROM PM.AIP_NIVEL_APROVACAO  WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'FICA · unidades no ciclo',  COUNT(*) FROM PM.AIP_CICLO_SITE       WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'FICA · metas',              COUNT(*) FROM PM.AIP_META             WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'FICA · pesos',              COUNT(*) FROM PM.AIP_META_PESO p JOIN PM.AIP_META m ON m.ID_META = p.ID_META WHERE m.ID_CICLO = @ciclo
UNION ALL SELECT 'FICA · papéis',             COUNT(*) FROM PM.AIP_PAPEL            WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'SAI · decisões por nível',  COUNT(*) FROM PM.AIP_DECISAO_NIVEL d JOIN PM.AIP_GOAL_CARD_VERSAO v ON v.ID_VERSAO = d.ID_VERSAO JOIN @cards c ON c.ID_GOAL_CARD = v.ID_GOAL_CARD
UNION ALL SELECT 'SAI · versões enviadas',    COUNT(*) FROM PM.AIP_GOAL_CARD_VERSAO v JOIN @cards c ON c.ID_GOAL_CARD = v.ID_GOAL_CARD
UNION ALL SELECT 'SAI · notificações',        COUNT(*) FROM PM.AIP_NOTIFICACAO n JOIN PM.AIP_EVENTO_LOG e ON e.ID_EVENTO = n.ID_EVENTO WHERE e.ID_CICLO = @ciclo
UNION ALL SELECT 'SAI · eventos do Action Log', COUNT(*) FROM PM.AIP_EVENTO_LOG     WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'SAI · fichas com rascunho salvo', COUNT(*) FROM PM.AIP_GOAL_CARD g JOIN @cards c ON c.ID_GOAL_CARD = g.ID_GOAL_CARD WHERE g.DS_RASCUNHO IS NOT NULL
UNION ALL SELECT 'SAI · fichas fora de Rascunho',   COUNT(*) FROM PM.AIP_GOAL_CARD g JOIN @cards c ON c.ID_GOAL_CARD = g.ID_GOAL_CARD WHERE g.TP_ESTADO <> 'RASCUNHO'
UNION ALL SELECT 'fichas no ciclo (apagadas só com @APAGAR_FICHAS = 1)', COUNT(*) FROM @cards;

BEGIN TRANSACTION;

/* Filhos primeiro: decisão → versão; notificação → evento. */
DELETE d FROM PM.AIP_DECISAO_NIVEL d
  JOIN PM.AIP_GOAL_CARD_VERSAO v ON v.ID_VERSAO = d.ID_VERSAO
  JOIN @cards c ON c.ID_GOAL_CARD = v.ID_GOAL_CARD;

DELETE v FROM PM.AIP_GOAL_CARD_VERSAO v JOIN @cards c ON c.ID_GOAL_CARD = v.ID_GOAL_CARD;

IF @LIMPAR_LOG = 1
BEGIN
  ALTER TABLE PM.AIP_EVENTO_LOG DISABLE TRIGGER TG_AIP_EVENTO_IMUTAVEL;
  DELETE n FROM PM.AIP_NOTIFICACAO n JOIN PM.AIP_EVENTO_LOG e ON e.ID_EVENTO = n.ID_EVENTO WHERE e.ID_CICLO = @ciclo;
  -- O evento aponta para o evento pai: solta a ligação antes de apagar, senão a FK barra.
  UPDATE e SET ID_EVENTO_PAI = NULL FROM PM.AIP_EVENTO_LOG e
    WHERE e.ID_EVENTO_PAI IN (SELECT e2.ID_EVENTO FROM PM.AIP_EVENTO_LOG e2 WHERE e2.ID_CICLO = @ciclo);
  DELETE FROM PM.AIP_EVENTO_LOG WHERE ID_CICLO = @ciclo;
  ALTER TABLE PM.AIP_EVENTO_LOG ENABLE TRIGGER TG_AIP_EVENTO_IMUTAVEL;
END

IF @APAGAR_FICHAS = 1
BEGIN
  -- Sem o log apagado, os eventos ainda apontam para as fichas e a FK barra o DELETE.
  IF EXISTS (SELECT 1 FROM PM.AIP_EVENTO_LOG e JOIN @cards c ON c.ID_GOAL_CARD = e.ID_GOAL_CARD)
  BEGIN
    ROLLBACK TRANSACTION;
    RAISERROR('Há eventos do Action Log ligados às fichas: rode com @LIMPAR_LOG = 1 para apagar as fichas.', 16, 1);
    RETURN;
  END
  DELETE g FROM PM.AIP_GOAL_CARD g JOIN @cards c ON c.ID_GOAL_CARD = g.ID_GOAL_CARD;
END
ELSE
BEGIN
  -- Ficha volta ao estado inicial. DS_EXCECAO (exceção da Administração para esta meta) é preservada.
  UPDATE g SET TP_ESTADO = 'RASCUNHO', NO_VERSAO_OFICIAL = NULL, ID_NIVEL_APROVACAO = NULL, DS_RASCUNHO = NULL
  FROM PM.AIP_GOAL_CARD g JOIN @cards c ON c.ID_GOAL_CARD = g.ID_GOAL_CARD;
END

IF @CONFIRMAR = 1
BEGIN
  COMMIT TRANSACTION;
  PRINT 'CONCLUÍDO: o movimento foi apagado; o cadastro da Administração continua intacto.';
END
ELSE
BEGIN
  ROLLBACK TRANSACTION;
  PRINT 'ENSAIO: nada foi apagado. Confira os números acima e troque @CONFIRMAR para 1.';
END

/* ═══ DEPOIS ═══ no ensaio mostra o estado original, porque tudo foi desfeito */
SELECT 'fichas no ciclo' AS ITEM, COUNT(*) AS QTDE FROM PM.AIP_GOAL_CARD g JOIN PM.AIP_META m ON m.ID_META = g.ID_META AND m.ID_CICLO = @ciclo
UNION ALL SELECT 'versões enviadas', COUNT(*) FROM PM.AIP_GOAL_CARD_VERSAO v JOIN PM.AIP_GOAL_CARD g ON g.ID_GOAL_CARD = v.ID_GOAL_CARD JOIN PM.AIP_META m ON m.ID_META = g.ID_META AND m.ID_CICLO = @ciclo
UNION ALL SELECT 'eventos do Action Log', COUNT(*) FROM PM.AIP_EVENTO_LOG WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'notificações', COUNT(*) FROM PM.AIP_NOTIFICACAO n JOIN PM.AIP_EVENTO_LOG e ON e.ID_EVENTO = n.ID_EVENTO WHERE e.ID_CICLO = @ciclo;

/* Confira também se não sobrou um ciclo que não deveria estar aqui (uma cópia do DEV, por exemplo).
   Para tirar um ciclo inteiro, rode este script com o @ANO dele e @APAGAR_FICHAS = 1; depois apague o
   cadastro daquele ciclo pela tela da Administração. */
SELECT NO_ANO AS ANO, NM_CICLO AS CICLO, SG_STATUS AS ABERTO FROM PM.AIP_CICLO ORDER BY NO_ANO;
