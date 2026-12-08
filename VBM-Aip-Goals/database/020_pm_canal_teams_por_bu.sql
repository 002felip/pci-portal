/* =====================================================================================================================
   AIP Goals — UM CANAL DO TEAMS POR BU

   Cada BU tem o seu canal ("Approvals - Salobo", "Approvals - Sossego"…). Quem decide para onde vai o aviso é o
   banco, não o Flow: a notificação já nasce sabendo a equipe e o canal, e o Power Automate só obedece.

   POR QUE ASSIM
     A alternativa seria um Switch de oito casos no Flow, cada um com uma cópia do cartão. BU nova exigiria mexer
     no fluxo, e qualquer mudança no cartão teria de ser repetida oito vezes. Com a tabela, BU nova é uma linha.

   O QUE ESTE SCRIPT CRIA
     1. PM.AIP_CANAL_TEAMS — de–para entre unidade e canal. Uma unidade, um canal; várias unidades podem apontar
        para o mesmo canal (é o caso de "VNL, Clydach and Matsusaka"). A linha com ID_UNIDADE nulo é o canal
        padrão: avisos de ciclo e qualquer BU que ainda não tenha canal próprio.
     2. Duas colunas em PM.AIP_NOTIFICACAO: CD_EQUIPE_TEAMS e CD_CANAL_TEAMS, preenchidas junto com o resto.

   ONDE RODAR: no banco que a aplicação usa, depois do 019. Idempotente.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO

IF OBJECT_ID('PM.AIP_CANAL_TEAMS') IS NULL
CREATE TABLE PM.AIP_CANAL_TEAMS (
  ID_CANAL        INT IDENTITY(1,1) NOT NULL,
  ID_UNIDADE      INT              NULL,   -- nulo = canal padrão (um só, garantido pelo UNIQUE)
  NM_CANAL        NVARCHAR(100)    NULL,   -- só para quem lê a tabela; o Teams não usa
  CD_EQUIPE_TEAMS VARCHAR(100)     NOT NULL,
  CD_CANAL_TEAMS  VARCHAR(200)     NOT NULL,
  SG_ATIVO        CHAR(1)          NOT NULL CONSTRAINT DF_AIP_CANAL_ATIVO DEFAULT ('S'),
  CONSTRAINT PK_AIP_CANAL_TEAMS PRIMARY KEY (ID_CANAL),
  CONSTRAINT UQ_AIP_CANAL_TEAMS UNIQUE (ID_UNIDADE),   -- SQL Server aceita um único nulo: é o canal padrão
  CONSTRAINT CK_AIP_CANAL_ATIVO CHECK (SG_ATIVO IN ('S', 'N')),
  CONSTRAINT FK_AIP_CANAL_UNIDADE FOREIGN KEY (ID_UNIDADE) REFERENCES PM.UNIDADE_ORGANIZACIONAL (ID_UNIDADE_ORGANIZACIONAL)
);
GO

IF COL_LENGTH('PM.AIP_NOTIFICACAO', 'CD_CANAL_TEAMS') IS NULL
  ALTER TABLE PM.AIP_NOTIFICACAO ADD
    CD_EQUIPE_TEAMS VARCHAR(100) NULL,
    CD_CANAL_TEAMS  VARCHAR(200) NULL;
GO

/* =====================================================================================================================
   OS CANAIS — já preenchidos com os da equipe VBM AIP Goals (08/12/2026)

   ATENÇÃO AOS CANAIS PRIVADOS: o Power Automate não posta em canal privado. Na equipe, só "Approvals - Salobo"
   é padrão; os outros sete estão com cadeado. Enquanto estiverem privados, o cartão não chega neles — a execução
   falha no post. Canal privado não vira padrão no Teams: é preciso criar o canal de novo como padrão (ou como
   compartilhado) e trocar o id aqui.

   Repare que o link da EQUIPE e o do canal "Approvals - Salobo" têm o mesmo id: é ele o canal padrão da equipe,
   o que o Teams abre quando se clica no nome do time.

   Onde achar os dois códigos, para um canal novo

   No Teams, no canal: ··· › Obter link para o canal. Sai uma URL assim:

     https://teams.microsoft.com/l/channel/19%3Aabc...%40thread.tacv2/Approvals%20-%20Salobo?groupId=1f2e3d4c-...&tenantId=...

     CD_CANAL_TEAMS  = o pedaço entre /channel/ e o nome, COM os códigos trocados: %3A vira : e %40 vira @
                       → 19:abc...@thread.tacv2
     CD_EQUIPE_TEAMS = o groupId (o mesmo para todos os canais da equipe VBM AIP Goals)

   A unidade é resolvida pelo NOME, igual ao que está na Administração. Se o nome não existir, o script avisa e
   aquela linha não entra — nada é gravado pela metade.
   ===================================================================================================================== */
DECLARE @EQUIPE VARCHAR(100) = '4d880560-51fb-452a-9ec2-099569cb535f';   -- equipe VBM AIP Goals

DECLARE @canais TABLE (NM_UNIDADE NVARCHAR(100) NULL, NM_CANAL NVARCHAR(100), CD_CANAL VARCHAR(200));
INSERT @canais (NM_UNIDADE, NM_CANAL, CD_CANAL) VALUES
  -- unidade na Administração            nome do canal                              id do canal
  (N'Salobo',              N'Approvals - Salobo',                     '19:pcEnZzR5Ko6cUkRhb81izhPHBTaefD77hseuAH_kfzw1@thread.tacv2'),
  (N'Sossego',             N'Approvals - Sossego',                    '19:40BFW5z1ZDB7aAfGVn600ZX78Y-0XZ9Lylv-CHEqb_U1@thread.tacv2'),
  (N'Onça Puma',           N'Approvals - Onça Puma',                  '19:ZQwsmuYE6dH3bvmo15OLuCoFTpq7kTyS15INkeZEHlc1@thread.tacv2'),
  (N'Ontario',             N'Approvals - Ontario',                    '19:rPkWxFmyc35BknfIXbXFkhFH3Q_Welsyc3qFy2Ilosg1@thread.tacv2'),
  (N'Alemao Project',      N'Approvals - Alemao',                     '19:a9hHwbT7amvi-cbex4RGk6hCFD6sR0pUiGWfEFlwdSg1@thread.tacv2'),
  (N'Corp. Affairs Brazil',N'Approvals - Corp. Affairs Brazil',       '19:EGfcP_J-s-VY7L-1TcCvVqiusjcrUO023Gj5d79a2DU1@thread.tacv2'),
  (N'P&CI',                N'Approvals - PCI',                        '19:m9k6gTdH7fKjepM3Y-fD_Fj5RVWkkrK31Z4kxBHe-bU1@thread.tacv2'),
  -- três unidades no mesmo canal: o id se repete
  (N'VNL',                 N'Approvals - VNL, Clydach and Matsusaka', '19:u4D-9kCPKwzkWeaEDEBLdcxtlY46ZvdCbsgAF1M29Ho1@thread.tacv2'),
  (N'Clydach',             N'Approvals - VNL, Clydach and Matsusaka', '19:u4D-9kCPKwzkWeaEDEBLdcxtlY46ZvdCbsgAF1M29Ho1@thread.tacv2'),
  (N'Matsusaka',           N'Approvals - VNL, Clydach and Matsusaka', '19:u4D-9kCPKwzkWeaEDEBLdcxtlY46ZvdCbsgAF1M29Ho1@thread.tacv2'),
  -- canal padrão: avisos de ciclo e BU sem canal próprio. NM_UNIDADE nulo, e só pode haver um.
  (NULL,                   N'Approvals - Salobo',                     '19:pcEnZzR5Ko6cUkRhb81izhPHBTaefD77hseuAH_kfzw1@thread.tacv2');

/* Nome que não existe na Administração: mostra e não grava. */
SELECT c.NM_UNIDADE AS UNIDADE_NAO_ENCONTRADA, c.NM_CANAL
FROM @canais c
WHERE c.NM_UNIDADE IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM PM.UNIDADE_ORGANIZACIONAL u WHERE u.NM_UNIDADE_ORGANIZACIONAL = c.NM_UNIDADE);

MERGE PM.AIP_CANAL_TEAMS AS d
USING (
  SELECT u.ID_UNIDADE_ORGANIZACIONAL AS ID_UNIDADE, c.NM_CANAL, @EQUIPE AS EQUIPE, c.CD_CANAL
  FROM @canais c
  LEFT JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.NM_UNIDADE_ORGANIZACIONAL = c.NM_UNIDADE
  WHERE c.CD_CANAL NOT LIKE 'PREENCHER%'
    AND (c.NM_UNIDADE IS NULL OR u.ID_UNIDADE_ORGANIZACIONAL IS NOT NULL)
) AS o
ON (d.ID_UNIDADE = o.ID_UNIDADE OR (d.ID_UNIDADE IS NULL AND o.ID_UNIDADE IS NULL))
WHEN MATCHED THEN UPDATE SET d.NM_CANAL = o.NM_CANAL, d.CD_EQUIPE_TEAMS = o.EQUIPE, d.CD_CANAL_TEAMS = o.CD_CANAL, d.SG_ATIVO = 'S'
WHEN NOT MATCHED THEN INSERT (ID_UNIDADE, NM_CANAL, CD_EQUIPE_TEAMS, CD_CANAL_TEAMS) VALUES (o.ID_UNIDADE, o.NM_CANAL, o.EQUIPE, o.CD_CANAL);
GO

/* ═══ CONFERÊNCIA ═══ cada BU que participa do ciclo aberto, e para onde o aviso dela vai ═══ */
SELECT u.NM_UNIDADE_ORGANIZACIONAL AS UNIDADE,
       COALESCE(ct.NM_CANAL, pad.NM_CANAL, N'— SEM CANAL —') AS CANAL,
       CASE WHEN ct.ID_CANAL IS NOT NULL THEN 'próprio' WHEN pad.ID_CANAL IS NOT NULL THEN 'padrão' ELSE 'NENHUM' END AS ORIGEM
FROM PM.AIP_CICLO_SITE cs
JOIN PM.AIP_CICLO c ON c.ID_CICLO = cs.ID_CICLO AND c.SG_STATUS = 'S'
JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = cs.ID_SITE
LEFT JOIN PM.AIP_CANAL_TEAMS ct  ON ct.ID_UNIDADE = cs.ID_SITE AND ct.SG_ATIVO = 'S'
LEFT JOIN PM.AIP_CANAL_TEAMS pad ON pad.ID_UNIDADE IS NULL     AND pad.SG_ATIVO = 'S'
ORDER BY ORIGEM DESC, UNIDADE;

/* Sem canal nenhum, nem padrão, a notificação ainda é criada — ela só não tem para onde ir, e o Flow a ignora.
   Para corrigir depois, basta um UPDATE em PM.AIP_CANAL_TEAMS e rodar EXEC PM.SP_AIP_NOTIFICACAO_GERAR @DIAS = 1. */
