/* =====================================================================================================================
   AIP Goals — etapas da jornada por ciclo (D-55). Para bancos que já têm o 001 anterior (DEV/PRD); num banco novo o 001 já vem assim.
   Cria AIP_CICLO_ETAPA (ordem, código, nome em português e em inglês, início e fim), leva para ela as 4 etapas e as datas que estavam
   nas colunas DT_INI_* e DT_FIM_* da AIP_CICLO e retira essas colunas. Pode repetir: só faz o que falta.
   ===================================================================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO
IF OBJECT_ID('PM.AIP_CICLO_ETAPA', 'U') IS NULL
CREATE TABLE PM.AIP_CICLO_ETAPA (
  ID_CICLO_ETAPA  INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_AIP_CICLO_ETAPA PRIMARY KEY,
  ID_CICLO        INT           NOT NULL CONSTRAINT FK_AIP_CICLO_ETAPA_AIP_CICLO REFERENCES PM.AIP_CICLO (ID_CICLO),
  NO_ORDEM        SMALLINT      NOT NULL,
  CD_ETAPA        VARCHAR(20)   NOT NULL,
  NM_ETAPA        NVARCHAR(100) NOT NULL,
  NM_ETAPA_EN     NVARCHAR(100) NOT NULL,
  DT_INICIO       DATE          NULL,
  DT_FIM          DATE          NULL,
  CONSTRAINT UQ_AIP_CICLO_ETAPA_ORDEM UNIQUE (ID_CICLO, NO_ORDEM),
  CONSTRAINT UQ_AIP_CICLO_ETAPA_CD UNIQUE (ID_CICLO, CD_ETAPA),
  CONSTRAINT CK_AIP_CICLO_ETAPA_ORDEM CHECK (NO_ORDEM BETWEEN 1 AND 8),
  CONSTRAINT CK_AIP_CICLO_ETAPA_DATAS CHECK (DT_INICIO IS NULL OR DT_FIM IS NULL OR DT_INICIO < DT_FIM)
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_AIP_CICLO_ETAPA_FK_AIP_CICLO' AND object_id = OBJECT_ID('PM.AIP_CICLO_ETAPA'))
  CREATE INDEX IX_AIP_CICLO_ETAPA_FK_AIP_CICLO ON PM.AIP_CICLO_ETAPA (ID_CICLO);
GO
-- As 4 etapas de cada ciclo que ainda não tem etapas: com as datas das colunas antigas, se elas ainda existirem
IF COL_LENGTH('PM.AIP_CICLO', 'DT_INI_DESDOBRAMENTO') IS NOT NULL
  EXEC(N'INSERT PM.AIP_CICLO_ETAPA (ID_CICLO, NO_ORDEM, CD_ETAPA, NM_ETAPA, NM_ETAPA_EN, DT_INICIO, DT_FIM)
    SELECT c.ID_CICLO, e.NO_ORDEM, e.CD_ETAPA, e.NM_ETAPA, e.NM_ETAPA_EN,
      CASE e.NO_ORDEM WHEN 1 THEN c.DT_INI_DESDOBRAMENTO WHEN 2 THEN c.DT_INI_PROPOSTA WHEN 3 THEN c.DT_INI_CALIBRACAO ELSE c.DT_INI_OFICIAL END,
      CASE e.NO_ORDEM WHEN 1 THEN c.DT_FIM_DESDOBRAMENTO WHEN 2 THEN c.DT_FIM_PROPOSTA WHEN 3 THEN c.DT_FIM_CALIBRACAO ELSE c.DT_FIM_OFICIAL END
    FROM PM.AIP_CICLO c CROSS JOIN (VALUES
      (1, ''desdobramento'', N''Desdobramento COO'', N''COO cascade''),
      (2, ''proposta'', N''Propostas BU''''s'', N''BU proposals''),
      (3, ''calibracao'', N''Calibração e Aprovação'', N''Calibration and Approval''),
      (4, ''oficial'', N''Goal Card oficial'', N''Official Goal Card'')) e (NO_ORDEM, CD_ETAPA, NM_ETAPA, NM_ETAPA_EN)
    WHERE NOT EXISTS (SELECT 1 FROM PM.AIP_CICLO_ETAPA x WHERE x.ID_CICLO = c.ID_CICLO)');
ELSE
  INSERT PM.AIP_CICLO_ETAPA (ID_CICLO, NO_ORDEM, CD_ETAPA, NM_ETAPA, NM_ETAPA_EN)
  SELECT c.ID_CICLO, e.NO_ORDEM, e.CD_ETAPA, e.NM_ETAPA, e.NM_ETAPA_EN
  FROM PM.AIP_CICLO c CROSS JOIN (VALUES
    (1, 'desdobramento', N'Desdobramento COO', N'COO cascade'),
    (2, 'proposta', N'Propostas BU''s', N'BU proposals'),
    (3, 'calibracao', N'Calibração e Aprovação', N'Calibration and Approval'),
    (4, 'oficial', N'Goal Card oficial', N'Official Goal Card')) e (NO_ORDEM, CD_ETAPA, NM_ETAPA, NM_ETAPA_EN)
  WHERE NOT EXISTS (SELECT 1 FROM PM.AIP_CICLO_ETAPA x WHERE x.ID_CICLO = c.ID_CICLO);
GO
-- Retira a regra e as 8 colunas de data da AIP_CICLO (agora na AIP_CICLO_ETAPA)
IF OBJECT_ID('PM.CK_AIP_CICLO_JORNADA', 'C') IS NOT NULL ALTER TABLE PM.AIP_CICLO DROP CONSTRAINT CK_AIP_CICLO_JORNADA;
GO
IF COL_LENGTH('PM.AIP_CICLO', 'DT_INI_DESDOBRAMENTO') IS NOT NULL
  ALTER TABLE PM.AIP_CICLO DROP COLUMN DT_INI_DESDOBRAMENTO, DT_FIM_DESDOBRAMENTO, DT_INI_PROPOSTA, DT_FIM_PROPOSTA, DT_INI_CALIBRACAO, DT_FIM_CALIBRACAO, DT_INI_OFICIAL, DT_FIM_OFICIAL;
GO
SELECT c.NO_ANO, e.NO_ORDEM, e.CD_ETAPA, e.NM_ETAPA, e.NM_ETAPA_EN, e.DT_INICIO, e.DT_FIM FROM PM.AIP_CICLO_ETAPA e JOIN PM.AIP_CICLO c ON c.ID_CICLO = e.ID_CICLO ORDER BY c.NO_ANO, e.NO_ORDEM;
