/* =====================================================================
   VBM Kaizen — ANEXOS DE ARQUIVO (30/11/2026)

   Até aqui o Kaizen só aceitava LINKS (URL_REFERENCIA, "Link da
   Evidência" e "Links Extras"). Este script cria as tabelas que
   permitem ANEXAR ARQUIVOS também — PDF, Word, Excel, PowerPoint,
   CSV/TXT, imagem e ZIP. Os links CONTINUAM existindo e funcionando
   como antes: um não substitui o outro.

   O que entra:

     ci.kzn_kaizen_anexo        anexos dos Kaizens da tabela ATUAL
                                (kzn_pedravisaoconsolidada)
     ci.kzn_hist_kaizen_anexo   anexos dos Kaizens HISTÓRICOS
                                (kzn_hist_pedravisaoconsolidada)

   POR QUE DUAS TABELAS: ID_KAIZEN *não* é único entre a PVC atual e a
   histórica — o mesmo número existe nas duas, apontando para Kaizens
   diferentes. Uma tabela só misturaria os anexos dos dois. É o mesmo
   motivo de kzn_hist_membros_equipe, kzn_hist_kaizen_desperdicio e
   companhia.

   O ARQUIVO não fica no banco: fica no Azure Blob, na pasta
   "05 - Kaizen/02 - Anexos" (que nasce no primeiro upload). Aqui ficam
   o caminho (DS_CAMINHO), o nome que a pessoa reconhece (NM_ARQUIVO) e
   o tamanho. O download é sempre pelo servidor
   (GET /api/kaizens/anexo/:idAnexo), para o SAS do Blob nunca sair
   dele.

   O app NÃO exige este script para subir: sem as tabelas, a seção de
   anexos simplesmente não aparece no formulário e o app funciona como
   antes (GET /api/kaizens/recursos devolve anexos: false e o log avisa
   qual script rodar). Rodar depois liga o recurso sem reiniciar nada.

   Rodar em: BDIBPBMSA_DEV primeiro, BDIBPBMSA_PRD depois.
   Pode rodar mais de uma vez — é idempotente.
   ===================================================================== */

SET NOCOUNT ON;
GO

/* ---------------------------------------------------------------------
   1) Anexos dos Kaizens ATUAIS
   --------------------------------------------------------------------- */
IF OBJECT_ID('ci.kzn_kaizen_anexo', 'U') IS NULL
BEGIN
    CREATE TABLE ci.kzn_kaizen_anexo (
        ID_ANEXO        INT            IDENTITY(1,1) NOT NULL,
        ID_KAIZEN       INT            NOT NULL,
        -- Nome original do arquivo, já higienizado pelo app (sem
        -- caminho e sem caractere de controle). É o que a tela mostra
        -- e o nome com que o arquivo é baixado.
        NM_ARQUIVO      NVARCHAR(260)  NOT NULL,
        -- Caminho dentro do container do Blob, ex.:
        -- "02 - Anexos/1764500000000_a1b2c3d4.pdf". O nome do arquivo é
        -- gerado pelo servidor: duas pessoas enviando "evidencia.pdf"
        -- não podem gravar uma por cima da outra.
        DS_CAMINHO      NVARCHAR(400)  NOT NULL,
        NR_TAMANHO      BIGINT         NULL,
        DS_TIPO         NVARCHAR(120)  NULL,
        DT_ATUALIZACAO  DATETIME       NULL,
        CONSTRAINT PK_kzn_kaizen_anexo PRIMARY KEY CLUSTERED (ID_ANEXO)
    );
    PRINT 'ci.kzn_kaizen_anexo criada.';
END
ELSE
    PRINT 'ci.kzn_kaizen_anexo ja existe — nada a fazer.';
GO

IF OBJECT_ID('ci.kzn_kaizen_anexo', 'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes
                    WHERE name = 'IX_kzn_kaizen_anexo_kaizen'
                      AND object_id = OBJECT_ID('ci.kzn_kaizen_anexo'))
BEGIN
    -- Toda leitura é "os anexos deste Kaizen" (ficha e edição).
    CREATE INDEX IX_kzn_kaizen_anexo_kaizen
        ON ci.kzn_kaizen_anexo (ID_KAIZEN) INCLUDE (NM_ARQUIVO, NR_TAMANHO);
    PRINT 'IX_kzn_kaizen_anexo_kaizen criado.';
END
GO

/* ---------------------------------------------------------------------
   2) Anexos dos Kaizens HISTÓRICOS
   --------------------------------------------------------------------- */
IF OBJECT_ID('ci.kzn_hist_kaizen_anexo', 'U') IS NULL
BEGIN
    CREATE TABLE ci.kzn_hist_kaizen_anexo (
        ID_ANEXO        INT            IDENTITY(1,1) NOT NULL,
        ID_KAIZEN       INT            NOT NULL,
        NM_ARQUIVO      NVARCHAR(260)  NOT NULL,
        DS_CAMINHO      NVARCHAR(400)  NOT NULL,
        NR_TAMANHO      BIGINT         NULL,
        DS_TIPO         NVARCHAR(120)  NULL,
        DT_ATUALIZACAO  DATETIME       NULL,
        CONSTRAINT PK_kzn_hist_kaizen_anexo PRIMARY KEY CLUSTERED (ID_ANEXO)
    );
    PRINT 'ci.kzn_hist_kaizen_anexo criada.';
END
ELSE
    PRINT 'ci.kzn_hist_kaizen_anexo ja existe — nada a fazer.';
GO

IF OBJECT_ID('ci.kzn_hist_kaizen_anexo', 'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes
                    WHERE name = 'IX_kzn_hist_kaizen_anexo_kaizen'
                      AND object_id = OBJECT_ID('ci.kzn_hist_kaizen_anexo'))
BEGIN
    CREATE INDEX IX_kzn_hist_kaizen_anexo_kaizen
        ON ci.kzn_hist_kaizen_anexo (ID_KAIZEN) INCLUDE (NM_ARQUIVO, NR_TAMANHO);
    PRINT 'IX_kzn_hist_kaizen_anexo_kaizen criado.';
END
GO

/* ---------------------------------------------------------------------
   3) Chave estrangeira para a PVC (opcional)

   Garante que não sobre anexo apontando para Kaizen que não existe. O
   app já apaga os anexos junto com o Kaizen (DELETE /api/kaizens/:id),
   então a FK é cinto de segurança, não a regra. Sem CASCADE de
   propósito: o app precisa LER os caminhos antes de apagar as linhas,
   para também remover os arquivos do Blob.

   Se houver anexo órfão (não deve haver, a tabela acabou de nascer) a
   criação falha; o bloco avisa e segue, para o script não parar.
   --------------------------------------------------------------------- */
IF OBJECT_ID('ci.kzn_pedravisaoconsolidada', 'U') IS NOT NULL
   AND OBJECT_ID('ci.kzn_kaizen_anexo', 'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_kzn_kaizen_anexo_pvc')
BEGIN
    BEGIN TRY
        ALTER TABLE ci.kzn_kaizen_anexo
          ADD CONSTRAINT FK_kzn_kaizen_anexo_pvc
              FOREIGN KEY (ID_KAIZEN) REFERENCES ci.kzn_pedravisaoconsolidada (ID_KAIZEN);
        PRINT 'FK_kzn_kaizen_anexo_pvc criada.';
    END TRY
    BEGIN CATCH
        PRINT 'AVISO: FK_kzn_kaizen_anexo_pvc nao criada: ' + ERROR_MESSAGE();
    END CATCH
END
GO

IF OBJECT_ID('ci.kzn_hist_pedravisaoconsolidada', 'U') IS NOT NULL
   AND OBJECT_ID('ci.kzn_hist_kaizen_anexo', 'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_kzn_hist_kaizen_anexo_pvc')
BEGIN
    BEGIN TRY
        ALTER TABLE ci.kzn_hist_kaizen_anexo
          ADD CONSTRAINT FK_kzn_hist_kaizen_anexo_pvc
              FOREIGN KEY (ID_KAIZEN) REFERENCES ci.kzn_hist_pedravisaoconsolidada (ID_KAIZEN);
        PRINT 'FK_kzn_hist_kaizen_anexo_pvc criada.';
    END TRY
    BEGIN CATCH
        PRINT 'AVISO: FK_kzn_hist_kaizen_anexo_pvc nao criada: ' + ERROR_MESSAGE();
    END CATCH
END
GO

/* ---------------------------------------------------------------------
   4) Conferência — as duas tabelas no lugar, vazias
   --------------------------------------------------------------------- */
SELECT 'kzn_kaizen_anexo'      AS TABELA,
       (SELECT COUNT(*) FROM ci.kzn_kaizen_anexo)      AS QTD_ANEXOS
UNION ALL
SELECT 'kzn_hist_kaizen_anexo' AS TABELA,
       (SELECT COUNT(*) FROM ci.kzn_hist_kaizen_anexo) AS QTD_ANEXOS;
GO
