/* =====================================================================================================================
   AIP Goals — ordem das metas (D-79). Acrescenta PM.AIP_META.NO_ORDEM: a posição da meta na lista do nível,
   gravada quando o administrador arrasta as metas na Goals Matrix ou no AIP Goals. Vale para todos os usuários.
     NULL = sem ordem gravada: a lista segue o número da meta (NO_META), como antes.
     A meta 0 (resultado desdobrado do nível acima) fica sempre no topo e não é reordenada.
   Não apaga nada e não muda a numeração dos Goal Cards (GC-XXX-NN). Pode repetir.
   Rode ANTES do deploy: a aplicação passa a ler e gravar a coluna (sem ela, as telas de metas dão erro).
   ===================================================================================================================== */
SET NOCOUNT ON;
GO
-- Cada comando que usa NO_ORDEM roda por EXEC: assim o script também funciona em ferramentas que não separam os blocos
-- por GO (o SQL Server compilaria o lote inteiro antes de a coluna existir e responderia "Invalid column name 'NO_ORDEM'").
IF COL_LENGTH('PM.AIP_META', 'NO_ORDEM') IS NULL
  EXEC('ALTER TABLE PM.AIP_META ADD NO_ORDEM SMALLINT NULL');
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_AIP_META_ORDEM')
  EXEC('ALTER TABLE PM.AIP_META ADD CONSTRAINT CK_AIP_META_ORDEM CHECK (NO_ORDEM IS NULL OR NO_ORDEM >= 0)');
GO
EXEC('SELECT CD_NIVEL, COUNT(*) AS METAS, SUM(CASE WHEN NO_ORDEM IS NULL THEN 0 ELSE 1 END) AS COM_ORDEM
      FROM PM.AIP_META WHERE SG_ATIVA = ''S'' GROUP BY CD_NIVEL ORDER BY CD_NIVEL');
GO
