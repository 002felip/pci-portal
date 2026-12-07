# AIP Goals — notificações no Teams (Power Automate)

Avisos do AIP num canal do Teams, no mesmo desenho do Flow **Notificação Kaizen**: a linha nasce pronta no banco e
o Power Automate dispara no gatilho **Quando um item é criado (V2)**. Sem agendamento e sem o Flow conhecer o modelo.

## Como ficou, comparado ao Kaizen

| | Kaizen | AIP Goals |
|---|---|---|
| Tabela | `CI.KZN_TB_NOTIFICACAO` | `PM.AIP_NOTIFICACAO` |
| Quem escreve a linha | a aplicação | o gatilho `PM.TG_AIP_EVENTO_NOTIFICA`, a partir do Action Log |
| Chave do Switch | `TIPO_NOTIFICACAO` | `TP_NOTIFICACAO` |
| Saída | e-mail de caixa compartilhada | cartão adaptável num canal, com @menção |
| Marca como enviado | — | `PM.SP_AIP_NOTIFICACAO_MARCAR_ENVIADA` |

A aplicação do AIP **não escreve** em `AIP_NOTIFICACAO` — a tabela nasceu para um envio que nunca foi ligado. O que é
gravado a cada ação é o `PM.AIP_EVENTO_LOG`. Por isso o gatilho de banco: ele faz o papel que, no Kaizen, o código
da aplicação faz. Nenhuma linha do AIP muda.

## 1. No banco

Rode, nesta ordem, no banco que a aplicação usa:

| Script | O que deixa pronto |
|---|---|
| `database/017_pm_notificacao_teams.sql` | `TP_CANAL` aceita `'TEAMS'`, a procedure de recuperação e o índice |
| `database/018_pm_notificacao_fila.sql` | as colunas achatadas, o gatilho `TG_AIP_EVENTO_NOTIFICA` e a view de conferência |

Depois do `018` a fila se alimenta sozinha: a próxima submissão ou decisão já cria a linha. Para conferir:

```sql
SELECT * FROM PM.VW_AIP_NOTIFICACAO_TEAMS ORDER BY ID_NOTIFICACAO;
```

### Colunas que o Flow recebe

`ID_NOTIFICACAO` · `TP_NOTIFICACAO` · `NM_DESTINO` · `CD_EMAIL_DESTINO` · `NM_AUTOR` · `CD_GOAL_CARD` · `NO_META` ·
`NM_META` · `NM_UNIDADE` · `NO_NIVEL` · `NM_AREA_APROVADORA` · `NO_ANO` · `DS_DETALHE` · `DS_TITULO` · `DS_TEXTO`

`DS_TITULO` e `DS_TEXTO` já vêm escritos. O Flow só escolhe a cor e posta.

### Quem recebe o quê

| `TP_NOTIFICACAO` | Vai para |
|---|---|
| `Aguardando aprovacao` | quem aprova no nível em que o card parou |
| `Devolvido para ajuste` | contribuidores da BU dona do card |
| `Aprovado` | contribuidores da BU dona do card |
| `Ciclo aberto` · `Ciclo fechado` · `Ciclo reaberto` | recado de canal, sem destinatário (matrícula `'*'`, e-mail vazio) |

Quem causou o evento não é avisado do próprio ato, e a mesma pessoa em dois papéis recebe um aviso só.

### O risco do gatilho, e como desarmar

O gatilho roda dentro da transação de quem está aprovando. Ele é todo `LEFT JOIN`, grava só em colunas que aceitam
nulo e está num `TRY/CATCH` que engole a falha — avisar é importante, aprovar é mais. Se ainda assim der problema:

```sql
DISABLE TRIGGER PM.TG_AIP_EVENTO_NOTIFICA ON PM.AIP_EVENTO_LOG;
```

A aplicação volta ao normal na hora, e a fila passa a ser alimentada por `PM.SP_AIP_NOTIFICACAO_GERAR` num Flow
agendado.

## 2. O Flow

O pacote `VBM-Aip-Goals/automate/aip-goals-notificacao-teams.zip` é importável:
**Power Automate › Meus fluxos › Importar › Importar pacote (herdado)**.

Na tela de importação, aponte as duas conexões (SQL Server e Microsoft Teams) para conexões que já existem no seu
ambiente. O pacote assume a conexão SQL do Flow do Kaizen.

### Estrutura

```
Quando um item é criado (V2)   [PM].[AIP_NOTIFICACAO] · 1 min · splitOn
 ├─ Inicializar mencao / cor / rotulo
 ├─ Tem destinatario            (CD_EMAIL_DESTINO não vazio)
 │    └─ Obter token de @menção → Definir mencao
 ├─ Opção                       Switch em TP_NOTIFICACAO
 │    ├─ Aguardando aprovacao  → cor Warning   · "Aguardando sua aprovação"
 │    ├─ Devolvido para ajuste → cor Attention · "Devolvido para ajuste"
 │    ├─ Aprovado              → cor Good      · "Aprovado"
 │    └─ (padrão)              → cor Accent    · "Ciclo"
 ├─ Postar cartão no canal      cartão adaptável
 └─ Marcar enviada              SP_AIP_NOTIFICACAO_MARCAR_ENVIADA
```

A menção passa por **variável**, de propósito: o cartão é um só, e a parte frágil fica isolada num canto.

### Dois ajustes obrigatórios depois de importar

1. **Equipe e canal.** Em *Postar cartão no canal*, os campos estão com `PREENCHER-NO-DESIGNER-EQUIPE` e
   `PREENCHER-NO-DESIGNER-CANAL`: escolha a equipe e o canal nas listas. São IDs do seu ambiente, não dá para
   adivinhar.
2. **Banco.** O gatilho e o *Marcar enviada* apontam para `BDIBPBMSA_PRD` no servidor
   `rdb-ibp-bmsa-prd.database.windows.net`. Se o AIP estiver no DEV, troque nos dois.

### Se a ação de @menção vier com erro

O nome interno dessa operação muda entre versões do conector do Teams. Se ela aparecer marcada em vermelho, apague
e adicione **Obter um token de @menção para um usuário** pelo designer, com o campo **Usuário** =
`CD_EMAIL_DESTINO`, e ligue a saída em *Definir mencao*. O resto do Flow não muda — é esse o motivo da variável.

## Quando algo não chega

| Sintoma | Causa provável |
|---|---|
| Nada dispara | nada entrou na fila. Veja `SELECT * FROM PM.VW_AIP_NOTIFICACAO_TEAMS` e se o gatilho está ligado |
| Fila cheia, Flow parado | o gatilho do Flow lê a tabela: confira se o login do conector tem `SELECT` nela |
| @menção não aparece | o e-mail do MDM não bate com uma conta do Teams. O cartão posta mesmo assim |
| O mesmo aviso duas vezes | o *Marcar enviada* não rodou. Ele só roda depois de "é bem-sucedido" no post |
| Ninguém avisado de uma submissão | não há papel de aprovação ativo **e com nível** para o nível do card |

## Limites conhecidos

- **O gatilho do Power Automate pesquisa de minuto em minuto.** O aviso chega em até um minuto, não é instantâneo.
- **O MDM manda no e-mail.** Matrícula sem linha no `CI.KZN_MDM_HIERARQUIA` chega sem nome e sem @menção.
- **Um canal só.** Todos os avisos caem no mesmo lugar, de todas as BUs. Para separar, um Flow por canal filtrando
  `NM_UNIDADE`.
- **Apagar o Action Log apaga a fila.** O `prd/003_limpar_movimento.sql` leva as notificações junto, por FK.
