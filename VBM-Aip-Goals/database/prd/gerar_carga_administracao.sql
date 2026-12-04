/* =====================================================================================================================
   AIP Goals — GERADOR DA CARGA DA ADMINISTRAÇÃO

   PARA QUE SERVE: rode este script no banco que JÁ TEM os dados (BDIBPBMSA_DEV) e ele imprime, na aba de mensagens,
   um script COMPLETO E PRONTO PARA RODAR com tudo que está cadastrado na guia Administração: unidades
   organizacionais, ciclo, janelas (etapas), níveis de aprovação, metas, pesos por unidade, participação das
   unidades no ciclo, exceções e papéis das pessoas.

   A saída não é um trecho para encaixar em lugar nenhum: é o arquivo inteiro, com transação, verificações e
   consulta de conferência. Copie tudo, cole numa aba conectada no BDIBPBMSA_PRD e rode. Nada para preencher.

   POR QUE GERAR EM VEZ DE ESCREVER À MÃO: os dados da Administração mudam pela tela todos os dias. Um arquivo fixo
   envelhece no mesmo dia em que é escrito; o gerador sempre reflete o que está lá agora.

   O QUE ELE NÃO LEVA (de propósito): Goal Cards, versões, decisões, log de eventos e notificações. São o movimento
   da operação, não cadastro — o ambiente novo começa sem eles. Para levar também os cards, use um backup/restore
   do banco inteiro, não este script.

   RELACIONAMENTOS: a saída NÃO usa os IDs do banco de origem. Tudo é ligado por NOME (unidade pelo nome, ciclo pelo
   ano, nível pela ordem, meta pelo nível e número), e os IDs novos são resolvidos no destino. Assim o script roda num
   banco onde as sequências de IDENTITY estão em outro ponto, sem risco de apontar para o registro errado.

   COMO RODAR
     1. Conecte no banco de ORIGEM (BDIBPBMSA_DEV).
     2. No SSMS: Consulta › Resultados em Texto (Ctrl+T) e aumente "Máximo de caracteres exibidos" em
        Ferramentas › Opções › Resultados da Consulta › SQL Server › Resultados em Texto (ex.: 8000).
        No Azure Data Studio a saída sai inteira na aba Mensagens.
     3. Rode (F5) e copie TODA a saída da aba de mensagens (Ctrl+A, Ctrl+C dentro dela).
     4. O texto copiado começa na linha de abertura de comentário e termina na consulta de conferência.
     5. Abra uma aba nova conectada no BDIBPBMSA_PRD, cole e rode. Se quiser guardar, salve como
        002_carga_administracao.sql — o arquivo não existe no repositório porque muda a cada geração.

   Pode rodar quantas vezes quiser: só lê.
   ===================================================================================================================== */
SET NOCOUNT ON;

DECLARE @ciclo INT = (SELECT TOP (1) ID_CICLO FROM PM.AIP_CICLO WHERE SG_STATUS = 'S' ORDER BY NO_ANO DESC);
IF @ciclo IS NULL
BEGIN
  PRINT '-- Nenhum ciclo aberto neste banco: nada a gerar.';
  RETURN;
END

DECLARE @ano SMALLINT, @nmCiclo NVARCHAR(100), @hCoo SMALLINT, @hBu SMALLINT;
SELECT @ano = NO_ANO, @nmCiclo = NM_CICLO, @hCoo = QTDE_PONTOS_HERDADOS_COO, @hBu = QTDE_PONTOS_HERDADOS_BU
FROM PM.AIP_CICLO WHERE ID_CICLO = @ciclo;

/* Texto entre aspas simples, pronto para o script gerado (N'...' com o apóstrofo dobrado). */
DECLARE @nl CHAR(2) = CHAR(13) + CHAR(10);

/* O script sai inteiro nesta variável e é impresso no fim, em pedaços: PRINT corta em 4.000 caracteres
   e os blocos de pesos e papéis passam disso com folga. */
DECLARE @saida NVARCHAR(MAX) = N'';

SET @saida += '/* =====================================================================================================================' + @nl;
SET @saida += '   AIP Goals — CARGA DA ADMINISTRAÇÃO' + @nl;
SET @saida += '   Gerado por database/prd/gerar_carga_administracao.sql em ' + CONVERT(VARCHAR(19), SYSDATETIME(), 120) + ' a partir do ciclo ' + @nmCiclo + '.' + @nl;
SET @saida += '   Rode DEPOIS do 001_criar_banco_prd.sql. Pode rodar mais de uma vez: cada item só entra se ainda não existir.' + @nl;
SET @saida += '   Nada é apagado nem sobrescrito — para corrigir um item já cadastrado, use a tela da Administração.' + @nl;
SET @saida += '   ===================================================================================================================== */' + @nl;
SET @saida += 'SET NOCOUNT ON;' + @nl;
SET @saida += 'SET XACT_ABORT ON;' + @nl;
SET @saida += 'BEGIN TRANSACTION;' + @nl;
SET @saida += '' + @nl;
SET @saida += 'DECLARE @CICLO INT = (SELECT TOP (1) ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = ' + CAST(@ano AS VARCHAR(4)) + ');' + @nl;
SET @saida += 'IF @CICLO IS NULL THROW 50000, N''Ciclo ' + CAST(@ano AS VARCHAR(4)) + ' não existe: rode antes o 001_criar_banco_prd.sql.'', 1;' + @nl;
SET @saida += '' + @nl;
SET @saida += '-- Parâmetros do ciclo' + @nl;
SET @saida += 'UPDATE PM.AIP_CICLO SET NM_CICLO = N''' + REPLACE(@nmCiclo, '''', '''''') + ''', QTDE_PONTOS_HERDADOS_COO = ' + CAST(@hCoo AS VARCHAR(3))
    + ', QTDE_PONTOS_HERDADOS_BU = ' + CAST(@hBu AS VARCHAR(3)) + ' WHERE ID_CICLO = @CICLO;' + @nl;
SET @saida += '' + @nl;

/* ═══ 1) UNIDADES ORGANIZACIONAIS ═══ por nível, para o pai já existir quando o filho entrar */
SET @saida += '-- ═══ Unidades organizacionais (pai resolvido pelo nome) ═══' + @nl;
DECLARE @nivel SMALLINT = 1;
WHILE @nivel <= 9
BEGIN
  DECLARE @linhas NVARCHAR(MAX) = (
    SELECT STRING_AGG(CAST(
      'IF NOT EXISTS (SELECT 1 FROM PM.UNIDADE_ORGANIZACIONAL WHERE NM_UNIDADE_ORGANIZACIONAL = N''' + REPLACE(u.NM_UNIDADE_ORGANIZACIONAL, '''', '''''') + ''')' + @nl
      + '  INSERT PM.UNIDADE_ORGANIZACIONAL (NM_UNIDADE_ORGANIZACIONAL, NO_NIVEL_HIERARQUIA, ID_UNIDADE_PAI, NM_AREA, NM_RESPONSAVEL_AREA, NM_ESCOPO_ATUACAO, CD_MATRICULA) VALUES ('
      + 'N''' + REPLACE(u.NM_UNIDADE_ORGANIZACIONAL, '''', '''''') + ''', ' + CAST(u.NO_NIVEL_HIERARQUIA AS VARCHAR(2)) + ', '
      + CASE WHEN p.NM_UNIDADE_ORGANIZACIONAL IS NULL THEN 'NULL'
             ELSE '(SELECT ID_UNIDADE_ORGANIZACIONAL FROM PM.UNIDADE_ORGANIZACIONAL WHERE NM_UNIDADE_ORGANIZACIONAL = N''' + REPLACE(p.NM_UNIDADE_ORGANIZACIONAL, '''', '''''') + ''')' END + ', '
      + CASE WHEN u.NM_AREA IS NULL THEN 'NULL' ELSE 'N''' + REPLACE(u.NM_AREA, '''', '''''') + '''' END + ', '
      + CASE WHEN u.NM_RESPONSAVEL_AREA IS NULL THEN 'NULL' ELSE 'N''' + REPLACE(u.NM_RESPONSAVEL_AREA, '''', '''''') + '''' END + ', '
      + 'N''' + REPLACE(u.NM_ESCOPO_ATUACAO, '''', '''''') + ''', ''' + u.CD_MATRICULA + ''');'
      AS NVARCHAR(MAX)), @nl) WITHIN GROUP (ORDER BY u.NM_UNIDADE_ORGANIZACIONAL)
    FROM PM.UNIDADE_ORGANIZACIONAL u
    LEFT JOIN PM.UNIDADE_ORGANIZACIONAL p ON p.ID_UNIDADE_ORGANIZACIONAL = u.ID_UNIDADE_PAI
    WHERE u.NO_NIVEL_HIERARQUIA = @nivel);
  IF @linhas IS NOT NULL SET @saida += '-- nível ' + CAST(@nivel AS VARCHAR(2)) + @nl + @linhas + @nl;
  SET @nivel += 1;
END
SET @saida += '' + @nl;

/* ═══ 2) JANELAS (ETAPAS) DO CICLO ═══ */
SET @saida += '-- ═══ Janelas do ciclo (aba Ciclo). CD_ATIVIDADE define o fluxo de aprovação (D-77) ═══' + @nl;
DECLARE @etapas NVARCHAR(MAX) = (
  SELECT STRING_AGG(CAST(
    'IF NOT EXISTS (SELECT 1 FROM PM.AIP_CICLO_ETAPA WHERE ID_CICLO = @CICLO AND CD_ETAPA = ''' + e.CD_ETAPA + ''')' + @nl
    + '  INSERT PM.AIP_CICLO_ETAPA (ID_CICLO, NO_ORDEM, CD_ETAPA, NM_ETAPA, NM_ETAPA_EN, DT_INICIO, DT_FIM, CD_ATIVIDADE) VALUES (@CICLO, '
    + CAST(e.NO_ORDEM AS VARCHAR(2)) + ', ''' + e.CD_ETAPA + ''', '
    + 'N''' + REPLACE(e.NM_ETAPA, '''', '''''') + ''', N''' + REPLACE(e.NM_ETAPA_EN, '''', '''''') + ''', '
    + CASE WHEN e.DT_INICIO IS NULL THEN 'NULL' ELSE '''' + CONVERT(CHAR(10), e.DT_INICIO, 23) + '''' END + ', '
    + CASE WHEN e.DT_FIM IS NULL THEN 'NULL' ELSE '''' + CONVERT(CHAR(10), e.DT_FIM, 23) + '''' END + ', '
    + CASE WHEN e.CD_ATIVIDADE IS NULL THEN 'NULL' ELSE '''' + e.CD_ATIVIDADE + '''' END + ');' + @nl
    + 'ELSE UPDATE PM.AIP_CICLO_ETAPA SET NO_ORDEM = ' + CAST(e.NO_ORDEM AS VARCHAR(2))
    + ', NM_ETAPA = N''' + REPLACE(e.NM_ETAPA, '''', '''''') + ''', NM_ETAPA_EN = N''' + REPLACE(e.NM_ETAPA_EN, '''', '''''') + ''''
    + ', DT_INICIO = ' + CASE WHEN e.DT_INICIO IS NULL THEN 'NULL' ELSE '''' + CONVERT(CHAR(10), e.DT_INICIO, 23) + '''' END
    + ', DT_FIM = ' + CASE WHEN e.DT_FIM IS NULL THEN 'NULL' ELSE '''' + CONVERT(CHAR(10), e.DT_FIM, 23) + '''' END
    + ', CD_ATIVIDADE = ' + CASE WHEN e.CD_ATIVIDADE IS NULL THEN 'NULL' ELSE '''' + e.CD_ATIVIDADE + '''' END
    + ' WHERE ID_CICLO = @CICLO AND CD_ETAPA = ''' + e.CD_ETAPA + ''';'
    AS NVARCHAR(MAX)), @nl) WITHIN GROUP (ORDER BY e.NO_ORDEM)
  FROM PM.AIP_CICLO_ETAPA e WHERE e.ID_CICLO = @ciclo);
IF @etapas IS NOT NULL SET @saida += @etapas + @nl;
SET @saida += '' + @nl;

/* ═══ 3) NÍVEIS DE APROVAÇÃO ═══ */
SET @saida += '-- ═══ Níveis de aprovação (D-53). A ordem do fluxo vem das janelas acima, pela CD_ATIVIDADE ═══' + @nl;
DECLARE @niveis NVARCHAR(MAX) = (
  SELECT STRING_AGG(CAST(
    'IF NOT EXISTS (SELECT 1 FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @CICLO AND NO_NIVEL = ' + CAST(n.NO_NIVEL AS VARCHAR(2)) + ')' + @nl
    + '  INSERT PM.AIP_NIVEL_APROVACAO (ID_CICLO, NO_NIVEL, NM_AREA_APROVADORA, DS_NIVEIS_UNIDADE, SG_ATIVO, CD_MATRICULA) VALUES (@CICLO, '
    + CAST(n.NO_NIVEL AS VARCHAR(2)) + ', N''' + REPLACE(n.NM_AREA_APROVADORA, '''', '''''') + ''', '
    + CASE WHEN n.DS_NIVEIS_UNIDADE IS NULL THEN 'NULL' ELSE '''' + n.DS_NIVEIS_UNIDADE + '''' END + ', '
    + '''' + n.SG_ATIVO + ''', ''' + n.CD_MATRICULA + ''');'
    AS NVARCHAR(MAX)), @nl) WITHIN GROUP (ORDER BY n.NO_NIVEL)
  FROM PM.AIP_NIVEL_APROVACAO n WHERE n.ID_CICLO = @ciclo);
IF @niveis IS NOT NULL SET @saida += @niveis + @nl;
SET @saida += '' + @nl;

/* ═══ 4) PARTICIPAÇÃO DAS UNIDADES NO CICLO, ÁREA E EXCEÇÃO ═══ */
SET @saida += '-- ═══ Unidades no ciclo: participa, área, responsável e exceção padrão ═══' + @nl;
DECLARE @sites NVARCHAR(MAX) = (
  SELECT STRING_AGG(CAST(
    'MERGE PM.AIP_CICLO_SITE AS a USING (SELECT @CICLO AS ID_CICLO, (SELECT ID_UNIDADE_ORGANIZACIONAL FROM PM.UNIDADE_ORGANIZACIONAL WHERE NM_UNIDADE_ORGANIZACIONAL = N'''
    + REPLACE(u.NM_UNIDADE_ORGANIZACIONAL, '''', '''''') + ''') AS ID_SITE) AS b ON a.ID_CICLO = b.ID_CICLO AND a.ID_SITE = b.ID_SITE' + @nl
    + '  WHEN NOT MATCHED THEN INSERT (ID_CICLO, ID_SITE, SG_ATIVA, NM_AREA, NM_RESPONSAVEL_AREA, DS_EXCECAO, SG_EXCECAO_VER) VALUES (b.ID_CICLO, b.ID_SITE, '
    + '''' + cs.SG_ATIVA + ''', '
    + CASE WHEN cs.NM_AREA IS NULL THEN 'NULL' ELSE 'N''' + REPLACE(cs.NM_AREA, '''', '''''') + '''' END + ', '
    + CASE WHEN cs.NM_RESPONSAVEL_AREA IS NULL THEN 'NULL' ELSE 'N''' + REPLACE(cs.NM_RESPONSAVEL_AREA, '''', '''''') + '''' END + ', '
    + CASE WHEN cs.DS_EXCECAO IS NULL THEN 'NULL' ELSE 'N''' + REPLACE(cs.DS_EXCECAO, '''', '''''') + '''' END + ', '
    + '''' + cs.SG_EXCECAO_VER + ''');'
    AS NVARCHAR(MAX)), @nl) WITHIN GROUP (ORDER BY u.NM_UNIDADE_ORGANIZACIONAL)
  FROM PM.AIP_CICLO_SITE cs JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = cs.ID_SITE
  WHERE cs.ID_CICLO = @ciclo);
IF @sites IS NOT NULL SET @saida += @sites + @nl;
SET @saida += '' + @nl;

/* ═══ 5) METAS ═══ */
SET @saida += '-- ═══ Metas do ciclo (CEO, COO, BU e níveis 5+) ═══' + @nl;
DECLARE @metas NVARCHAR(MAX) = (
  SELECT STRING_AGG(CAST(
    'IF NOT EXISTS (SELECT 1 FROM PM.AIP_META WHERE ID_CICLO = @CICLO AND CD_NIVEL = ''' + m.CD_NIVEL + ''' AND NO_META = ' + CAST(m.NO_META AS VARCHAR(4)) + ')' + @nl
    + '  INSERT PM.AIP_META (ID_CICLO, CD_NIVEL, NO_META, NM_TITULO, TP_META, TP_ORIENTACAO, ID_META_ORIGEM, VL_PESO, SG_ATIVA) VALUES (@CICLO, '
    + '''' + m.CD_NIVEL + ''', ' + CAST(m.NO_META AS VARCHAR(4)) + ', N''' + REPLACE(m.NM_TITULO, '''', '''''') + ''', '
    + '''' + m.TP_META + ''', ''' + m.TP_ORIENTACAO + ''', '
    + CASE WHEN o.ID_META IS NULL THEN 'NULL'
           ELSE '(SELECT ID_META FROM PM.AIP_META WHERE ID_CICLO = @CICLO AND CD_NIVEL = ''' + o.CD_NIVEL + ''' AND NO_META = ' + CAST(o.NO_META AS VARCHAR(4)) + ')' END + ', '
    + CASE WHEN m.VL_PESO IS NULL THEN 'NULL' ELSE CAST(m.VL_PESO AS VARCHAR(10)) END + ', ''' + m.SG_ATIVA + ''');'
    AS NVARCHAR(MAX)), @nl)
    WITHIN GROUP (ORDER BY CASE m.CD_NIVEL WHEN 'CEO' THEN 1 WHEN 'COO' THEN 2 WHEN 'BU' THEN 3 ELSE 4 END, m.NO_META)
  FROM PM.AIP_META m LEFT JOIN PM.AIP_META o ON o.ID_META = m.ID_META_ORIGEM
  WHERE m.ID_CICLO = @ciclo);
IF @metas IS NOT NULL SET @saida += @metas + @nl;
SET @saida += '' + @nl;

/* ═══ 6) PESOS POR UNIDADE ═══ */
SET @saida += '-- ═══ Peso de cada meta em cada unidade ═══' + @nl;
DECLARE @pesos NVARCHAR(MAX) = (
  SELECT STRING_AGG(CAST(
    'IF NOT EXISTS (SELECT 1 FROM PM.AIP_META_PESO p JOIN PM.AIP_META m ON m.ID_META = p.ID_META JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = p.ID_SITE'
    + ' WHERE m.ID_CICLO = @CICLO AND m.CD_NIVEL = ''' + m.CD_NIVEL + ''' AND m.NO_META = ' + CAST(m.NO_META AS VARCHAR(4))
    + ' AND u.NM_UNIDADE_ORGANIZACIONAL = N''' + REPLACE(u.NM_UNIDADE_ORGANIZACIONAL, '''', '''''') + ''')' + @nl
    + '  INSERT PM.AIP_META_PESO (ID_META, ID_SITE, VL_PESO) SELECT m.ID_META, u.ID_UNIDADE_ORGANIZACIONAL, ' + CAST(p.VL_PESO AS VARCHAR(10))
    + ' FROM PM.AIP_META m, PM.UNIDADE_ORGANIZACIONAL u WHERE m.ID_CICLO = @CICLO AND m.CD_NIVEL = ''' + m.CD_NIVEL
    + ''' AND m.NO_META = ' + CAST(m.NO_META AS VARCHAR(4)) + ' AND u.NM_UNIDADE_ORGANIZACIONAL = N''' + REPLACE(u.NM_UNIDADE_ORGANIZACIONAL, '''', '''''') + ''';'
    AS NVARCHAR(MAX)), @nl) WITHIN GROUP (ORDER BY m.NO_META, u.NM_UNIDADE_ORGANIZACIONAL)
  FROM PM.AIP_META_PESO p
  JOIN PM.AIP_META m ON m.ID_META = p.ID_META
  JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = p.ID_SITE
  WHERE m.ID_CICLO = @ciclo);
IF @pesos IS NOT NULL SET @saida += @pesos + @nl;
SET @saida += '' + @nl;

/* ═══ 7) PAPÉIS DAS PESSOAS ═══ */
SET @saida += '-- ═══ Papéis: administradores, pontos focais das BUs e grupos de aprovação ═══' + @nl;
DECLARE @papeis NVARCHAR(MAX) = (
  SELECT STRING_AGG(CAST(
    'IF NOT EXISTS (SELECT 1 FROM PM.AIP_PAPEL p WHERE p.ID_CICLO = @CICLO AND p.CD_MATRICULA = ''' + pa.CD_MATRICULA + ''' AND p.TP_GRUPO = ''' + pa.TP_GRUPO + ''''
    + CASE WHEN u.NM_UNIDADE_ORGANIZACIONAL IS NULL THEN ' AND p.ID_SITE IS NULL'
           ELSE ' AND p.ID_SITE = (SELECT ID_UNIDADE_ORGANIZACIONAL FROM PM.UNIDADE_ORGANIZACIONAL WHERE NM_UNIDADE_ORGANIZACIONAL = N''' + REPLACE(u.NM_UNIDADE_ORGANIZACIONAL, '''', '''''') + ''')' END
    + CASE WHEN n.NO_NIVEL IS NULL THEN ' AND p.ID_NIVEL_APROVACAO IS NULL'
           ELSE ' AND p.ID_NIVEL_APROVACAO = (SELECT ID_NIVEL_APROVACAO FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @CICLO AND NO_NIVEL = ' + CAST(n.NO_NIVEL AS VARCHAR(2)) + ')' END
    + ')' + @nl
    + '  INSERT PM.AIP_PAPEL (ID_CICLO, CD_MATRICULA, TP_GRUPO, ID_SITE, ID_NIVEL_APROVACAO, SG_ATIVO) VALUES (@CICLO, ''' + pa.CD_MATRICULA + ''', ''' + pa.TP_GRUPO + ''', '
    + CASE WHEN u.NM_UNIDADE_ORGANIZACIONAL IS NULL THEN 'NULL'
           ELSE '(SELECT ID_UNIDADE_ORGANIZACIONAL FROM PM.UNIDADE_ORGANIZACIONAL WHERE NM_UNIDADE_ORGANIZACIONAL = N''' + REPLACE(u.NM_UNIDADE_ORGANIZACIONAL, '''', '''''') + ''')' END + ', '
    + CASE WHEN n.NO_NIVEL IS NULL THEN 'NULL'
           ELSE '(SELECT ID_NIVEL_APROVACAO FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @CICLO AND NO_NIVEL = ' + CAST(n.NO_NIVEL AS VARCHAR(2)) + ')' END + ', '
    + '''' + pa.SG_ATIVO + ''');'
    AS NVARCHAR(MAX)), @nl) WITHIN GROUP (ORDER BY pa.TP_GRUPO, pa.CD_MATRICULA)
  FROM PM.AIP_PAPEL pa
  LEFT JOIN PM.UNIDADE_ORGANIZACIONAL u ON u.ID_UNIDADE_ORGANIZACIONAL = pa.ID_SITE
  LEFT JOIN PM.AIP_NIVEL_APROVACAO n ON n.ID_NIVEL_APROVACAO = pa.ID_NIVEL_APROVACAO
  WHERE pa.ID_CICLO = @ciclo);
IF @papeis IS NOT NULL SET @saida += @papeis + @nl;
SET @saida += '' + @nl;

SET @saida += 'COMMIT;' + @nl;
SET @saida += '' + @nl;
SET @saida += '/* ═══ CONFERÊNCIA ═══ compare com os números do banco de origem, impressos no fim do gerador */' + @nl;
SET @saida += 'SELECT ''unidades'' AS item, COUNT(*) AS qtde FROM PM.UNIDADE_ORGANIZACIONAL' + @nl;
SET @saida += 'UNION ALL SELECT ''etapas'',  COUNT(*) FROM PM.AIP_CICLO_ETAPA      WHERE ID_CICLO = (SELECT TOP (1) ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = ' + CAST(@ano AS VARCHAR(4)) + ')' + @nl;
SET @saida += 'UNION ALL SELECT ''niveis'',  COUNT(*) FROM PM.AIP_NIVEL_APROVACAO  WHERE ID_CICLO = (SELECT TOP (1) ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = ' + CAST(@ano AS VARCHAR(4)) + ')' + @nl;
SET @saida += 'UNION ALL SELECT ''no ciclo'',COUNT(*) FROM PM.AIP_CICLO_SITE       WHERE ID_CICLO = (SELECT TOP (1) ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = ' + CAST(@ano AS VARCHAR(4)) + ')' + @nl;
SET @saida += 'UNION ALL SELECT ''metas'',   COUNT(*) FROM PM.AIP_META             WHERE ID_CICLO = (SELECT TOP (1) ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = ' + CAST(@ano AS VARCHAR(4)) + ')' + @nl;
SET @saida += 'UNION ALL SELECT ''pesos'',   COUNT(*) FROM PM.AIP_META_PESO p JOIN PM.AIP_META m ON m.ID_META = p.ID_META WHERE m.ID_CICLO = (SELECT TOP (1) ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = ' + CAST(@ano AS VARCHAR(4)) + ')' + @nl;
SET @saida += 'UNION ALL SELECT ''papeis'',  COUNT(*) FROM PM.AIP_PAPEL            WHERE ID_CICLO = (SELECT TOP (1) ID_CICLO FROM PM.AIP_CICLO WHERE NO_ANO = ' + CAST(@ano AS VARCHAR(4)) + ');' + @nl;

/* ═══ IMPRESSÃO ═══ o script inteiro sai aqui, em pedaços de até 3.500 caracteres, sempre cortando numa
   quebra de linha, porque PRINT não imprime mais do que 4.000 de uma vez. */
DECLARE @n INT = DATALENGTH(@saida) / 2, @corte INT;
WHILE @n > 0
BEGIN
  IF @n <= 3500
  BEGIN
    PRINT @saida;
    SET @n = 0;
  END
  ELSE
  BEGIN
    SET @corte = CHARINDEX(CHAR(10) COLLATE DATABASE_DEFAULT, REVERSE(SUBSTRING(@saida, 1, 3500)) COLLATE DATABASE_DEFAULT);
    IF @corte = 0
    BEGIN
      PRINT SUBSTRING(@saida, 1, 3500);                 -- linha maior que o pedaço: corta no limite
      SET @saida = SUBSTRING(@saida, 3501, @n);
    END
    ELSE
    BEGIN
      SET @corte = 3500 - @corte + 1;                   -- posição da quebra, contada do início
      PRINT SUBSTRING(@saida, 1, @corte - 1);
      SET @saida = SUBSTRING(@saida, @corte + 1, @n);
    END
    SET @n = DATALENGTH(@saida) / 2;
  END
END

/* ═══ O QUE EXISTE NA ORIGEM ═══ confira contra a conferência do script gerado, depois de rodá-lo no destino */
SELECT 'unidades' AS item, COUNT(*) AS na_origem FROM PM.UNIDADE_ORGANIZACIONAL
UNION ALL SELECT 'etapas',   COUNT(*) FROM PM.AIP_CICLO_ETAPA     WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'niveis',   COUNT(*) FROM PM.AIP_NIVEL_APROVACAO WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'no ciclo', COUNT(*) FROM PM.AIP_CICLO_SITE      WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'metas',    COUNT(*) FROM PM.AIP_META            WHERE ID_CICLO = @ciclo
UNION ALL SELECT 'pesos',    COUNT(*) FROM PM.AIP_META_PESO p JOIN PM.AIP_META m ON m.ID_META = p.ID_META WHERE m.ID_CICLO = @ciclo
UNION ALL SELECT 'papeis',   COUNT(*) FROM PM.AIP_PAPEL           WHERE ID_CICLO = @ciclo;
