/* =====================================================================
   ci.kzn_pedravisaoconsolidada.ID_KAIZEN_ORIGEM
   ci.kzn_kaizen_replicacao  e  ci.kzn_hist_kaizen_replicacao
   ---------------------------------------------------------------------
   Dois pedidos de 30/11/2026, no mesmo script porque mexem na mesma tela
   (Novo Kaizen, Etapa 1):

   1) ID_KAIZEN_ORIGEM — o Kaizen que este replica. O campo aparece na
      tela só quando o Tipo de Kaizen é "Abrangência" e NÃO é
      obrigatório. Guarda o número do Kaizen original, nada mais: não
      preenche nem trava campo nenhum.

   2) kzn_kaizen_replicacao — "Replicação em Potencial" passa a aceitar
      MAIS DE UM processo. A coluna ID_REPLICACAO da PVC continua
      existindo e recebe o PRIMEIRO escolhido: Biblioteca, Dashboard,
      Excel e impressão leem de lá e não mudaram. A lista inteira fica
      nesta tabela de ligação, lida na edição do Kaizen.

      São DUAS tabelas porque ID_KAIZEN não é único entre a PVC atual e
      a histórica — o mesmo número existe nas duas. É o mesmo motivo de
      kzn_hist_membros_equipe e kzn_hist_kaizen_desperdicio.

   Enquanto este script não rodar, o app segue funcionando: o campo
   "Kaizen de origem" não é gravado e a Replicação em Potencial fica com
   um processo só (o que a tela marcar primeiro). O log do app diz o que
   está faltando. Depois de rodar, os dois recursos ligam sozinhos, sem
   reiniciar o app.

   Seguro para rodar mais de uma vez (só cria o que falta).
   ===================================================================== */

SET NOCOUNT ON;
GO

/* ---------- 1. ID_KAIZEN_ORIGEM na PVC atual e na histórica ---------- */
IF COL_LENGTH('ci.kzn_pedravisaoconsolidada', 'ID_KAIZEN_ORIGEM') IS NOT NULL
    PRINT 'ci.kzn_pedravisaoconsolidada.ID_KAIZEN_ORIGEM ja existe - nada a fazer.';
ELSE
BEGIN
    ALTER TABLE [ci].[kzn_pedravisaoconsolidada] ADD [ID_KAIZEN_ORIGEM] INT NULL;
    PRINT 'ci.kzn_pedravisaoconsolidada.ID_KAIZEN_ORIGEM criada.';
END
GO

IF OBJECT_ID('ci.kzn_hist_pedravisaoconsolidada', 'U') IS NULL
    PRINT 'ci.kzn_hist_pedravisaoconsolidada nao existe neste banco - pulando.';
ELSE IF COL_LENGTH('ci.kzn_hist_pedravisaoconsolidada', 'ID_KAIZEN_ORIGEM') IS NOT NULL
    PRINT 'ci.kzn_hist_pedravisaoconsolidada.ID_KAIZEN_ORIGEM ja existe - nada a fazer.';
ELSE
BEGIN
    ALTER TABLE [ci].[kzn_hist_pedravisaoconsolidada] ADD [ID_KAIZEN_ORIGEM] INT NULL;
    PRINT 'ci.kzn_hist_pedravisaoconsolidada.ID_KAIZEN_ORIGEM criada.';
END
GO

/* ---------- 2. Ligação Kaizen x Replicação (atual) ---------- */
IF OBJECT_ID('ci.kzn_kaizen_replicacao', 'U') IS NOT NULL
    PRINT 'ci.kzn_kaizen_replicacao ja existe - nada a fazer.';
ELSE
BEGIN
    CREATE TABLE [ci].[kzn_kaizen_replicacao]
    (
        [ID_KAIZEN]       INT       NOT NULL,
        [ID_REPLICACAO]   INT       NOT NULL,
        [DT_ATUALIZACAO]  DATETIME2 NULL,
        CONSTRAINT [PK_kzn_kaizen_replicacao] PRIMARY KEY CLUSTERED
            ([ID_KAIZEN] ASC, [ID_REPLICACAO] ASC)
    );
    PRINT 'ci.kzn_kaizen_replicacao criada.';
END
GO

/* ---------- 2b. Ligação Kaizen x Replicação (histórico) ---------- */
IF OBJECT_ID('ci.kzn_hist_kaizen_replicacao', 'U') IS NOT NULL
    PRINT 'ci.kzn_hist_kaizen_replicacao ja existe - nada a fazer.';
ELSE
BEGIN
    CREATE TABLE [ci].[kzn_hist_kaizen_replicacao]
    (
        [ID_KAIZEN]       INT       NOT NULL,
        [ID_REPLICACAO]   INT       NOT NULL,
        [DT_ATUALIZACAO]  DATETIME2 NULL,
        CONSTRAINT [PK_kzn_hist_kaizen_replicacao] PRIMARY KEY CLUSTERED
            ([ID_KAIZEN] ASC, [ID_REPLICACAO] ASC)
    );
    PRINT 'ci.kzn_hist_kaizen_replicacao criada.';
END
GO

/* ---------------------------------------------------------------------
   3. Carga inicial: cada Kaizen que já tem ID_REPLICACAO entra na
   ligação com esse processo. Assim, abrir a edição de um Kaizen antigo
   já mostra o processo marcado, em vez de vir em branco.
   --------------------------------------------------------------------- */
INSERT INTO [ci].[kzn_kaizen_replicacao] (ID_KAIZEN, ID_REPLICACAO, DT_ATUALIZACAO)
SELECT p.ID_KAIZEN, p.ID_REPLICACAO, SYSDATETIME()
  FROM [ci].[kzn_pedravisaoconsolidada] p
 WHERE p.ID_REPLICACAO IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM [ci].[kzn_kaizen_replicacao] r
                    WHERE r.ID_KAIZEN = p.ID_KAIZEN AND r.ID_REPLICACAO = p.ID_REPLICACAO);
PRINT CONCAT(@@ROWCOUNT, ' Kaizen(s) atuais copiados para a ligacao.');
GO

IF OBJECT_ID('ci.kzn_hist_pedravisaoconsolidada', 'U') IS NOT NULL
BEGIN
    INSERT INTO [ci].[kzn_hist_kaizen_replicacao] (ID_KAIZEN, ID_REPLICACAO, DT_ATUALIZACAO)
    SELECT p.ID_KAIZEN, p.ID_REPLICACAO, SYSDATETIME()
      FROM [ci].[kzn_hist_pedravisaoconsolidada] p
     WHERE p.ID_REPLICACAO IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM [ci].[kzn_hist_kaizen_replicacao] r
                        WHERE r.ID_KAIZEN = p.ID_KAIZEN AND r.ID_REPLICACAO = p.ID_REPLICACAO);
    PRINT CONCAT(@@ROWCOUNT, ' Kaizen(s) historicos copiados para a ligacao.');
END
GO

/* ---------------------------------------------------------------------
   4. FKs para o Kaizen — opcionais, mas recomendadas (impedem linha
   órfã). Se a PK da tabela do Kaizen não for ID_KAIZEN sozinho, o
   script avisa e segue, como nos demais scripts desta pasta.
   --------------------------------------------------------------------- */
IF OBJECT_ID('ci.kzn_pedravisaoconsolidada', 'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_kzn_kaizen_replicacao_kaizen')
BEGIN
    BEGIN TRY
        ALTER TABLE [ci].[kzn_kaizen_replicacao]
          ADD CONSTRAINT [FK_kzn_kaizen_replicacao_kaizen]
              FOREIGN KEY ([ID_KAIZEN])
              REFERENCES [ci].[kzn_pedravisaoconsolidada] ([ID_KAIZEN])
              ON DELETE CASCADE;
        PRINT 'FK de kzn_kaizen_replicacao criada.';
    END TRY
    BEGIN CATCH
        PRINT 'FK de kzn_kaizen_replicacao nao criada: ' + ERROR_MESSAGE();
    END CATCH
END
GO

/* ---------- Conferência ---------- */
SELECT 'ID_KAIZEN_ORIGEM (atual)'  AS ITEM, IIF(COL_LENGTH('ci.kzn_pedravisaoconsolidada', 'ID_KAIZEN_ORIGEM') IS NULL, 'FALTA', 'OK') AS SITUACAO
UNION ALL SELECT 'kzn_kaizen_replicacao',      IIF(OBJECT_ID('ci.kzn_kaizen_replicacao', 'U') IS NULL, 'FALTA', 'OK')
UNION ALL SELECT 'kzn_hist_kaizen_replicacao', IIF(OBJECT_ID('ci.kzn_hist_kaizen_replicacao', 'U') IS NULL, 'FALTA', 'OK');
GO
