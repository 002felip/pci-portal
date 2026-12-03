/* =====================================================================================================================
   AIP Goals — atividade de cada janela do ciclo (D-75). Acrescenta PM.AIP_CICLO_ETAPA.CD_ATIVIDADE:
     cascata  = cascateamento das metas do nível acima (mesma conta de antes)
     proposta = cards enviados (saíram do rascunho) ÷ cards cadastrados
     nivel1…nivel9 = cards aprovados no nível de aprovação com esse código (NO_NIVEL de PM.AIP_NIVEL_APROVACAO)
     nenhuma  = só prazo, sem contagem
   Preenche as janelas existentes com o padrão: desdobramento → cascata, proposta → proposta, calibracao → 1º nível ativo,
   oficial → último nível ativo (se houver mais de um), demais → nenhuma. Não apaga nada. Pode repetir.
   Rode ANTES do deploy: a aplicação passa a ler e gravar a coluna.
   ===================================================================================================================== */
SET NOCOUNT ON;
GO
IF COL_LENGTH('PM.AIP_CICLO_ETAPA', 'CD_ATIVIDADE') IS NULL
  ALTER TABLE PM.AIP_CICLO_ETAPA ADD CD_ATIVIDADE VARCHAR(10) NULL;
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_AIP_CICLO_ETAPA_ATIVIDADE')
  ALTER TABLE PM.AIP_CICLO_ETAPA ADD CONSTRAINT CK_AIP_CICLO_ETAPA_ATIVIDADE
    CHECK (CD_ATIVIDADE IS NULL OR CD_ATIVIDADE IN ('cascata', 'proposta', 'nenhuma') OR CD_ATIVIDADE LIKE 'nivel[1-9]');
GO
UPDATE e SET CD_ATIVIDADE = CASE
    WHEN e.CD_ETAPA = 'desdobramento' THEN 'cascata'
    WHEN e.CD_ETAPA = 'proposta' THEN 'proposta'
    WHEN e.CD_ETAPA = 'calibracao' AND n.PRIMEIRO IS NOT NULL THEN CONCAT('nivel', n.PRIMEIRO)
    WHEN e.CD_ETAPA = 'oficial' AND n.ULTIMO > n.PRIMEIRO THEN CONCAT('nivel', n.ULTIMO)
    ELSE 'nenhuma' END
FROM PM.AIP_CICLO_ETAPA e
OUTER APPLY (SELECT MIN(NO_NIVEL) AS PRIMEIRO, MAX(NO_NIVEL) AS ULTIMO FROM PM.AIP_NIVEL_APROVACAO na
             WHERE na.ID_CICLO = e.ID_CICLO AND na.SG_ATIVO = 'S') n
WHERE e.CD_ATIVIDADE IS NULL;
GO
SELECT e.ID_CICLO, e.NO_ORDEM, e.CD_ETAPA, e.NM_ETAPA, e.CD_ATIVIDADE FROM PM.AIP_CICLO_ETAPA e ORDER BY e.ID_CICLO, e.NO_ORDEM;
