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
   OS CANAIS — equipe VBM AIP Goals, canais padrão (08/12/2026)

   Os oito canais são padrão, não privados. Isso importa: o Power Automate não posta em canal privado, nem como
   Flow bot nem como usuário, e o Teams não converte um canal privado em padrão — teria de ser recriado.

   Repare que o link da EQUIPE e o do canal "Salobo" têm o mesmo id: "Salobo" é o canal padrão da equipe, aquele
   que o Teams abre quando se clica no nome do time.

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
  -- unidade na Administração            nome do canal                   id do canal
  (N'Salobo',              N'Salobo',                      '19:pcEnZzR5Ko6cUkRhb81izhPHBTaefD77hseuAH_kfzw1@thread.tacv2'),
  (N'Sossego',             N'Sossego',                     '19:0c0c635e0c3c4b10b1b57ba3a033222d@thread.tacv2'),
  (N'Onça Puma',           N'Onça Puma',                   '19:9aeb93c0dec7463eb1b3b65c9f771213@thread.tacv2'),
  (N'Ontario',             N'Ontario',                     '19:73e7e59f492e42a4ab1cc05ff358bce2@thread.tacv2'),
  (N'Alemao Project',      N'Alemao',                      '19:d410411d6c464e10bd14d7db8e4f57f0@thread.tacv2'),
  (N'Corp. Affairs Brazil',N'Corp. Affairs Brazil',        '19:ba9e25ee95b24d9fbab6c0aba06670f8@thread.tacv2'),
  (N'P&CI',                N'PCI',                         '19:70f2fc2a416143f390163a1273c26eca@thread.tacv2'),
  -- três unidades no mesmo canal: o id se repete
  (N'VNL',                 N'VNL, Clydach and Matsusaka',  '19:f16d0ae72d874002bb3e44b71c4dc0a8@thread.tacv2'),
  (N'Clydach',             N'VNL, Clydach and Matsusaka',  '19:f16d0ae72d874002bb3e44b71c4dc0a8@thread.tacv2'),
  (N'Matsusaka',           N'VNL, Clydach and Matsusaka',  '19:f16d0ae72d874002bb3e44b71c4dc0a8@thread.tacv2'),
  -- Canal padrão: avisos de ciclo e BU sem canal próprio. NM_UNIDADE nulo, e só pode haver um.
  -- Hoje é o "Salobo", que é o canal padrão da equipe (o link do time tem o mesmo id). Se quiser os avisos de
  -- ciclo fora do canal de uma BU, crie um canal "General" ou "Cycle" e troque o id só desta linha.
  (NULL,                   N'Salobo',                      '19:pcEnZzR5Ko6cUkRhb81izhPHBTaefD77hseuAH_kfzw1@thread.tacv2');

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
