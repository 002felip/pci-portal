/* =====================================================================================================================
   AIP Goals — CARGA DA ADMINISTRAÇÃO (modelo para preencher)

   Cadastra de uma vez o conteúdo da guia Administração: unidades organizacionais, janelas do ciclo, níveis de
   aprovação, participação das unidades, metas, pesos e papéis das pessoas. Rode DEPOIS do 001_criar_banco_prd.sql.

   DE ONDE VÊM OS DADOS
     O recomendado é NÃO preencher este arquivo à mão. Rode database/prd/gerar_carga_administracao.sql no banco que
     já tem os cadastros (BDIBPBMSA_DEV): ele imprime um script pronto, com tudo que está lá, e esse script substitui
     este arquivo. Assim a carga reflete o que existe hoje, e não uma cópia que envelhece no dia seguinte.

     Preencha à mão só quando o ambiente de origem não estiver acessível. Nesse caso, complete os blocos DADOS abaixo
     com o que está na tela da Administração. Os exemplos comentados mostram o formato — estão comentados de
     propósito: são ilustração, não dados para subir.

   COMO AS LIGAÇÕES SÃO FEITAS
     Nada aqui usa o ID do banco de origem. A unidade pai é resolvida pelo NOME, a meta pelo par (nível, número) e o
     nível de aprovação pela ORDEM. Os IDs novos saem das IDENTITY do banco de destino, sem risco de apontar para o
     registro errado.

   PODE RODAR MAIS DE UMA VEZ: cada item só entra se ainda não existir. Nada é apagado nem sobrescrito — para corrigir
   um item já cadastrado, use a tela da Administração.
   ===================================================================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @ANO SMALLINT = 2027;   -- ano do ciclo que recebe a carga

DECLARE @CICLO INT = (SELECT TOP (1) ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = @ANO);
IF @CICLO IS NULL THROW 50000, N'Ciclo não encontrado: rode antes o 001_criar_banco_prd.sql.', 1;

/* ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   DADOS — preencha os blocos abaixo (ou substitua este arquivo pela saída do gerador)
   ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */

-- 1) UNIDADES ORGANIZACIONAIS. Nível: 1 Presidente, 2 CEO, 3 COO, 4 BU, 5+ abaixo da BU.
--    O pai é o NOME da unidade do nível de cima. Escopo: Corporativo, Brasil, Canadá, JPN, Reino Unido…
DECLARE @unidades TABLE (nome NVARCHAR(100), nivel SMALLINT, pai NVARCHAR(100), area NVARCHAR(100), responsavel NVARCHAR(150), escopo NVARCHAR(50), matricula VARCHAR(20));
-- INSERT @unidades (nome, nivel, pai, area, responsavel, escopo, matricula) VALUES
--   (N'Salobo',  4, N'COO VBM', NULL, NULL, N'Brasil', '81059384'),
--   (N'Ontario', 4, N'COO VBM', NULL, NULL, N'Canadá', '81059384');

-- 2) JANELAS DO CICLO (aba Ciclo). A atividade define o fluxo de aprovação (D-77):
--    'cascata', 'proposta', 'nivel1'…'nivel9', 'nenhuma' ou NULL (vale o código da etapa).
--    Códigos das 4 etapas de origem: desdobramento, proposta, calibracao, oficial. Acrescentadas: e5, e6, e7, e8.
DECLARE @janelas TABLE (ordem SMALLINT, codigo VARCHAR(20), nome NVARCHAR(100), nome_en NVARCHAR(100), inicio DATE, fim DATE, atividade VARCHAR(10));
-- INSERT @janelas (ordem, codigo, nome, nome_en, inicio, fim, atividade) VALUES
--   (1, 'desdobramento', N'AIP Guidelines Cascade',       N'AIP Guidelines Cascade',       '2026-11-30', '2026-12-04', 'cascata'),
--   (2, 'proposta',      N'Goals Proposal',               N'Goals Proposal',               '2026-12-07', '2026-12-11', 'proposta'),
--   (3, 'calibracao',    N'1st Approval | P&CI and COO',  N'1st Approval | P&CI and COO',  '2026-12-07', '2026-12-15', 'nivel1'),
--   (4, 'oficial',       N'Final Approval | ExCo and HR', N'Final Approval | ExCo and HR', '2026-12-17', '2027-02-19', 'nivel2');

-- 3) NÍVEIS DE APROVAÇÃO (D-53). niveis_unidade: quais níveis de unidade passam por aqui ('4' = só BUs;
--    '2,3' = CEO e COO; NULL = todos). A ORDEM do fluxo vem das janelas acima, pela atividade 'nivelN'.
DECLARE @niveis TABLE (ordem SMALLINT, area NVARCHAR(100), niveis_unidade VARCHAR(20), ativo CHAR(1), matricula VARCHAR(20));
-- INSERT @niveis (ordem, area, niveis_unidade, ativo, matricula) VALUES
--   (1, N'P&CI',        NULL, 'S', '81059384'),
--   (2, N'HR and ExCo', NULL, 'S', '81059384');

-- 4) UNIDADES NO CICLO: participa, área e responsável deste ciclo, exceção padrão e se a BU vê a exceção.
DECLARE @no_ciclo TABLE (unidade NVARCHAR(100), ativa CHAR(1), area NVARCHAR(100), responsavel NVARCHAR(150), excecao NVARCHAR(4000), excecao_ver CHAR(1));
-- INSERT @no_ciclo (unidade, ativa, area, responsavel, excecao, excecao_ver) VALUES
--   (N'Salobo', 'S', N'Operações', N'Juliana Sommer', NULL, 'S');

-- 5) METAS. nivel: CEO, COO, BU, N5…N9. tipo: FORMULA ou MARCOS. orientacao: MAIOR ou MENOR.
--    peso: só para CEO e COO (a BU tem peso por unidade, no bloco 6). origem: a meta do nível de cima que ela desdobra.
DECLARE @metas TABLE (nivel VARCHAR(20), numero SMALLINT, titulo NVARCHAR(100), tipo VARCHAR(20), orientacao VARCHAR(20), origem_nivel VARCHAR(20), origem_numero SMALLINT, peso DECIMAL(6,2), ativa CHAR(1));
-- INSERT @metas (nivel, numero, titulo, tipo, orientacao, origem_nivel, origem_numero, peso, ativa) VALUES
--   ('COO', 1, N'Produção de cobre', 'FORMULA', 'MAIOR', NULL, NULL, 20.00, 'S'),
--   ('BU',  1, N'Produção de cobre', 'FORMULA', 'MAIOR', 'COO', 1,  NULL,   'S');

-- 6) PESO DE CADA META EM CADA UNIDADE (nível BU e abaixo).
DECLARE @pesos TABLE (nivel VARCHAR(20), numero SMALLINT, unidade NVARCHAR(100), peso DECIMAL(6,2));
-- INSERT @pesos (nivel, numero, unidade, peso) VALUES ('BU', 1, N'Salobo', 15.00);

-- 7) PAPÉIS. grupo: ADMIN, CONTRIBUIDOR (ponto focal de uma BU) ou APROVACAO.
--    unidade: obrigatória no CONTRIBUIDOR; no APROVACAO limita a uma BU (NULL = todas); vazia no ADMIN.
--    nivel_aprovacao: a ORDEM do nível (bloco 3); obrigatória no APROVACAO e vazia nos demais.
DECLARE @papeis TABLE (matricula VARCHAR(20), grupo VARCHAR(20), unidade NVARCHAR(100), nivel_aprovacao SMALLINT, ativo CHAR(1));
-- INSERT @papeis (matricula, grupo, unidade, nivel_aprovacao, ativo) VALUES
--   ('81059384', 'ADMIN',        NULL,       NULL, 'S'),
--   ('01181222', 'CONTRIBUIDOR', N'Salobo',  NULL, 'S'),
--   ('01181222', 'APROVACAO',    NULL,       1,    'S');

/* ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   GRAVAÇÃO — daqui para baixo não é preciso mexer
   ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
BEGIN TRANSACTION;

-- Unidades, nível a nível: o pai precisa existir antes do filho
DECLARE @n SMALLINT = 1;
WHILE @n <= 9
BEGIN
  INSERT PM.UNIDADE_ORGANIZACIONAL (NM_UNIDADE_ORGANIZACIONAL, NO_NIVEL_HIERARQUIA, ID_UNIDADE_PAI, NM_AREA, NM_RESPONSAVEL_AREA, NM_ESCOPO_ATUACAO, CD_MATRICULA)
  SELECT u.nome, u.nivel, p.ID_UNIDADE_ORGANIZACIONAL, u.area, u.responsavel, u.escopo, u.matricula
  FROM @unidades u
  LEFT JOIN PM.UNIDADE_ORGANIZACIONAL p ON p.NM_UNIDADE_ORGANIZACIONAL = u.pai
  WHERE u.nivel = @n
    AND NOT EXISTS (SELECT 1 FROM PM.UNIDADE_ORGANIZACIONAL x WHERE x.NM_UNIDADE_ORGANIZACIONAL = u.nome);
  SET @n += 1;
END

-- Uma unidade de nível 2 ou mais sem pai não entra (o CHECK do banco recusaria); avisa qual
IF EXISTS (SELECT 1 FROM @unidades u WHERE u.nivel > 1 AND NOT EXISTS (SELECT 1 FROM PM.UNIDADE_ORGANIZACIONAL p WHERE p.NM_UNIDADE_ORGANIZACIONAL = u.pai))
BEGIN
  SELECT u.nome AS unidade_sem_pai, u.pai AS pai_informado FROM @unidades u
  WHERE u.nivel > 1 AND NOT EXISTS (SELECT 1 FROM PM.UNIDADE_ORGANIZACIONAL p WHERE p.NM_UNIDADE_ORGANIZACIONAL = u.pai);
  THROW 50001, N'Há unidade apontando para um pai que não existe (veja a listagem). Corrija o bloco 1 e rode de novo.', 1;
END

-- Janelas do ciclo: as 4 de origem já existem (criadas pelo 001), então aqui é atualização
UPDATE e SET e.NO_ORDEM = j.ordem, e.NM_ETAPA = j.nome, e.NM_ETAPA_EN = j.nome_en,
             e.DT_INICIO = j.inicio, e.DT_FIM = j.fim, e.CD_ATIVIDADE = j.atividade
FROM PM.AIP_CICLO_ETAPA e JOIN @janelas j ON j.codigo = e.CD_ETAPA
WHERE e.ID_CICLO = @CICLO;

INSERT PM.AIP_CICLO_ETAPA (ID_CICLO, NO_ORDEM, CD_ETAPA, NM_ETAPA, NM_ETAPA_EN, DT_INICIO, DT_FIM, CD_ATIVIDADE)
SELECT @CICLO, j.ordem, j.codigo, j.nome, j.nome_en, j.inicio, j.fim, j.atividade
FROM @janelas j
WHERE NOT EXISTS (SELECT 1 FROM PM.AIP_CICLO_ETAPA e WHERE e.ID_CICLO = @CICLO AND e.CD_ETAPA = j.codigo);

-- Níveis de aprovação
INSERT PM.AIP_NIVEL_APROVACAO (ID_CICLO, NO_NIVEL, NM_AREA_APROVADORA, DS_NIVEIS_UNIDADE, SG_ATIVO, CD_MATRICULA)
SELECT @CICLO, n.ordem, n.area, n.niveis_unidade, ISNULL(n.ativo, 'S'), n.matricula
FROM @niveis n
WHERE NOT EXISTS (SELECT 1 FROM PM.AIP_NIVEL_APROVACAO x WHERE x.ID_CICLO = @CICLO AND x.NO_NIVEL = n.ordem);

-- Unidades no ciclo
INSERT PM.AIP_CICLO_SITE (ID_CICLO, ID_SITE, SG_ATIVA, NM_AREA, NM_RESPONSAVEL_AREA, DS_EXCECAO, SG_EXCECAO_VER)
SELECT @CICLO, u.ID_UNIDADE_ORGANIZACIONAL, ISNULL(c.ativa, 'S'), c.area, c.responsavel, c.excecao, ISNULL(c.excecao_ver, 'S')
FROM @no_ciclo c JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.NM_UNIDADE_ORGANIZACIONAL = c.unidade
WHERE NOT EXISTS (SELECT 1 FROM PM.AIP_CICLO_SITE x WHERE x.ID_CICLO = @CICLO AND x.ID_SITE = u.ID_UNIDADE_ORGANIZACIONAL);

-- Metas: primeiro as que não desdobram nada, depois as que apontam para uma origem
INSERT PM.AIP_META (ID_CICLO, CD_NIVEL, NO_META, NM_TITULO, TP_META, TP_ORIENTACAO, VL_PESO, SG_ATIVA)
SELECT @CICLO, m.nivel, m.numero, m.titulo, m.tipo, m.orientacao, m.peso, ISNULL(m.ativa, 'S')
FROM @metas m
WHERE m.origem_nivel IS NULL
  AND NOT EXISTS (SELECT 1 FROM PM.AIP_META x WHERE x.ID_CICLO = @CICLO AND x.CD_NIVEL = m.nivel AND x.NO_META = m.numero);

INSERT PM.AIP_META (ID_CICLO, CD_NIVEL, NO_META, NM_TITULO, TP_META, TP_ORIENTACAO, ID_META_ORIGEM, VL_PESO, SG_ATIVA)
SELECT @CICLO, m.nivel, m.numero, m.titulo, m.tipo, m.orientacao, o.ID_META, m.peso, ISNULL(m.ativa, 'S')
FROM @metas m
JOIN PM.AIP_META o ON o.ID_CICLO = @CICLO AND o.CD_NIVEL = m.origem_nivel AND o.NO_META = m.origem_numero
WHERE m.origem_nivel IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM PM.AIP_META x WHERE x.ID_CICLO = @CICLO AND x.CD_NIVEL = m.nivel AND x.NO_META = m.numero);

-- Pesos por unidade
INSERT PM.AIP_META_PESO (ID_META, ID_SITE, VL_PESO)
SELECT m.ID_META, u.ID_UNIDADE_ORGANIZACIONAL, p.peso
FROM @pesos p
JOIN PM.AIP_META m ON m.ID_CICLO = @CICLO AND m.CD_NIVEL = p.nivel AND m.NO_META = p.numero
JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.NM_UNIDADE_ORGANIZACIONAL = p.unidade
WHERE NOT EXISTS (SELECT 1 FROM PM.AIP_META_PESO x WHERE x.ID_META = m.ID_META AND x.ID_SITE = u.ID_UNIDADE_ORGANIZACIONAL);

-- Papéis
INSERT PM.AIP_PAPEL (ID_CICLO, CD_MATRICULA, TP_GRUPO, ID_SITE, ID_NIVEL_APROVACAO, SG_ATIVO)
SELECT @CICLO, pa.matricula, pa.grupo, u.ID_UNIDADE_ORGANIZACIONAL, n.ID_NIVEL_APROVACAO, ISNULL(pa.ativo, 'S')
FROM @papeis pa
LEFT JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.NM_UNIDADE_ORGANIZACIONAL = pa.unidade
LEFT JOIN PM.AIP_NIVEL_APROVACAO n ON n.ID_CICLO = @CICLO AND n.NO_NIVEL = pa.nivel_aprovacao
WHERE NOT EXISTS (
  SELECT 1 FROM PM.AIP_PAPEL x WHERE x.ID_CICLO = @CICLO AND x.CD_MATRICULA = pa.matricula AND x.TP_GRUPO = pa.grupo
    AND ISNULL(x.ID_SITE, -1) = ISNULL(u.ID_UNIDADE_ORGANIZACIONAL, -1)
    AND ISNULL(x.ID_NIVEL_APROVACAO, -1) = ISNULL(n.ID_NIVEL_APROVACAO, -1));

COMMIT;

/* ═══ CONFERÊNCIA ═══ */
SELECT 'unidades' AS item, COUNT(*) AS qtde FROM PM.UNIDADE_ORGANIZACIONAL
UNION ALL SELECT 'etapas',   COUNT(*) FROM PM.AIP_CICLO_ETAPA     WHERE ID_CICLO = @CICLO
UNION ALL SELECT 'niveis',   COUNT(*) FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @CICLO
UNION ALL SELECT 'no ciclo', COUNT(*) FROM PM.AIP_CICLO_SITE      WHERE ID_CICLO = @CICLO
UNION ALL SELECT 'metas',    COUNT(*) FROM PM.AIP_META            WHERE ID_CICLO = @CICLO
UNION ALL SELECT 'pesos',    COUNT(*) FROM PM.AIP_META_PESO p JOIN PM.AIP_META m ON m.ID_META = p.ID_META WHERE m.ID_CICLO = @CICLO
UNION ALL SELECT 'papeis',   COUNT(*) FROM PM.AIP_PAPEL           WHERE ID_CICLO = @CICLO;

-- Janelas e o fluxo de aprovação que elas definem (D-77): confira se cada nível tem a sua janela
SELECT e.NO_ORDEM, e.CD_ETAPA, e.NM_ETAPA, e.DT_INICIO, e.DT_FIM, e.CD_ATIVIDADE,
       n.NO_NIVEL AS nivel_ligado, n.NM_AREA_APROVADORA
FROM PM.AIP_CICLO_ETAPA e
LEFT JOIN PM.AIP_NIVEL_APROVACAO n ON n.ID_CICLO = e.ID_CICLO AND e.CD_ATIVIDADE = 'nivel' + CAST(n.NO_NIVEL AS VARCHAR(2))
WHERE e.ID_CICLO = @CICLO ORDER BY e.NO_ORDEM;
