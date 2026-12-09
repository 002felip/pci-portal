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

### Quem escreve, e por que mudou

A fila nasceu com um gatilho no Action Log (`018`), porque assim nada no código da aplicação precisava mudar. Desde
o `019` quem escreve é a própria aplicação: `enfileirarNotificacoes`, em `aip-goals-banco.js`, roda logo depois de
gravar o evento e na mesma transação — se o evento não vale, o aviso não existe.

A regra de quem recebe é a mesma; o que mudou é que ela está num lugar que se lê, se testa e não roda dentro do
banco no caminho de quem aprova. Uma falha ao enfileirar não derruba a aprovação: fica no log do servidor.

Ordem na hora de aplicar: **publique a aplicação primeiro**, depois rode o `019`, que apaga o gatilho. Os dois
juntos não duplicam (o `INSERT` tem `NOT EXISTS` por evento e destinatário), mas o contrário deixa um intervalo sem
aviso nenhum. Para voltar atrás, o `018` recria o gatilho.

O que ficou faltando em qualquer troca se recupera com `EXEC PM.SP_AIP_NOTIFICACAO_GERAR @DIAS = 1;`.

## 2. O Flow

O pacote `VBM-Aip-Goals/automate/aip-goals-notificacao-teams.zip` é importável:
**Power Automate › Meus fluxos › Importar › Importar pacote (herdado)**.

Na tela de importação, aponte as duas conexões (SQL Server e Microsoft Teams) para conexões que já existem no seu
ambiente. O pacote assume a conexão SQL do Flow do Kaizen.

### Estrutura

```
Quando um item é criado (V2)   [PM].[AIP_NOTIFICACAO] · 1 min · splitOn
 ├─ Inicializar cor / rotulo
 ├─ Opção                       Switch em TP_NOTIFICACAO
 │    ├─ Aguardando aprovacao  → cor Warning   · "Aguardando sua aprovação"
 │    ├─ Devolvido para ajuste → cor Attention · "Devolvido para ajuste"
 │    ├─ Aprovado              → cor Good      · "Aprovado"
 │    └─ (padrão)              → cor Accent    · "Ciclo"
 └─ Postar cartão no canal      cartão adaptável, com "Para: NOME"
```

**Duas operações de conector, só**, e é de propósito. Um pacote de importação é validado contra o swagger estático
do conector, então qualquer ação cujos parâmetros só existem depois de consultar o banco — procedure, "Atualizar
linha" — é recusada com `WorkflowOperationParametersExtraParameter`. Essas se adicionam no designer, onde o schema
dinâmico resolve normalmente.

### `DT_ENVIO` fica vazio, e tudo bem

Com o gatilho **Quando um item é criado**, quem controla o que já foi entregue é o próprio Power Automate: cada
linha nova dispara uma vez e pronto. Não há risco de repetir, e por isso o pacote não carimba nada.

Se você quiser a coluna preenchida para auditoria, adicione no fim do Flow, pelo designer, **Executar procedimento
armazenado (V2)** com `[PM].[SP_AIP_NOTIFICACAO_MARCAR_ENVIADA]` e `ID_NOTIFICACAO` = `ID_NOTIFICACAO`. A procedure
já existe desde o `017`. Marque, em *Configurar execução após*, apenas "é bem-sucedido".

### Dois ajustes obrigatórios depois de importar

1. **Equipe e canal.** Em *Postar cartão no canal*, os campos estão com `PREENCHER-NO-DESIGNER-EQUIPE` e
   `PREENCHER-NO-DESIGNER-CANAL`: escolha a equipe e o canal nas listas. São IDs do seu ambiente, não dá para
   adivinhar.
2. **Banco.** O gatilho e o *Marcar enviada* apontam para `BDIBPBMSA_PRD` no servidor
   `rdb-ibp-bmsa-prd.database.windows.net`. Se o AIP estiver no DEV, troque nos dois.

### A @menção, sem ação de conector

A menção vai **dentro do cartão**, em `msteams.entities`, e não por uma ação do Teams:

```json
"msteams": { "width": "Full", "entities": [ @{variables('entidades')} ] }
```

O Flow monta essa lista em duas variáveis, numa condição de `CD_EMAIL_DESTINO` não vazio: `mencao` guarda o
`<at>Nome</at>` que aparece no corpo e `entidades` guarda o objeto que liga esse texto à pessoa. Quando não há
destinatário — os avisos de ciclo — as duas ficam vazias, a lista vira `[ ]` e o cartão continua válido.

Vale a pena pelo que evita: a ação "Obter um token de @menção" tem nome interno que muda entre versões do conector,
e um nome errado derruba a importação do pacote inteiro. Assim a menção é só texto no JSON.

O `id` da menção é o e-mail do MDM. Se ele não corresponder a uma conta do Teams, o cartão posta do mesmo jeito,
com o nome sem virar link.

### Observação sobre a ação de @menção do conector

O cartão mostra **Para: NOME** e não marca ninguém. A ação que marca não entrou no pacote de propósito: o nome
interno dela muda entre versões do conector do Teams e um nome errado faz a importação inteira falhar. Para ligar,
dentro do Flow já importado:

1. Antes de *Postar cartão no canal*, adicione **Obter um token de @menção para um usuário** (Microsoft Teams), com
   **Usuário** = `CD_EMAIL_DESTINO`.
2. No JSON do cartão, acrescente um bloco de texto com a saída dessa ação (`atMention`).
3. Como os avisos de ciclo vêm sem e-mail, ponha a ação dentro de uma condição
   `CD_EMAIL_DESTINO` *não é igual a* (vazio) — senão ela falha nesses casos.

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


## Idioma

O cartão e os textos da fila saem em **inglês** — o canal é compartilhado com as BUs de fora do Brasil.
`DS_TITULO`, `DS_TEXTO` e `TP_NOTIFICACAO` são montados em inglês no `enfileirarNotificacoes`, e os rótulos fixos
do cartão (`From`, `To`, `Unit`, `Level`, `Cycle`, `Open in AIP`) estão no JSON.

`TP_NOTIFICACAO` é a **chave do Switch** no Power Automate: `Awaiting approval`, `Returned for changes`,
`Approved`, e o padrão para os eventos de ciclo. Mudar esses valores no SQL exige mudar os casos no Flow.

Uma exceção: `DS_DETALHE` é o comentário do evento, copiado do Action Log, e sai no idioma em que o Action Log
grava (português). Traduzir isso mudaria o histórico que a tela T07 mostra para todo mundo — é outra decisão, não
um ajuste de cartão.

## Se a @menção não aparecer

A menção vai dentro do cartão, em `msteams.entities`, para não depender de uma ação de conector. Alguns locatários
só reconhecem a menção quando ela passa pela ação oficial do Teams. Se o nome aparecer sem virar link, troque:

1. No Flow, dentro da condição *Tem destinatario*, adicione **Obter um token de @menção para um usuário**
   (Microsoft Teams), com **Usuário** = `CD_EMAIL_DESTINO`.
2. Em *Definir mencao*, troque o valor pela saída dessa ação (`atMention`).
3. Em *Definir entidades*, apague o valor — a ação já registra a menção, e a lista deve ficar vazia.

Essa ação não vem no pacote de propósito: o nome interno dela muda entre versões do conector e um nome errado faz
a importação inteira falhar.


## Um canal por BU (D-80)

Cada BU tem o seu canal na equipe **VBM AIP Goals** (`Approvals - Salobo`, `Approvals - Sossego`…). Quem decide
para onde o aviso vai é o **banco**: a notificação já nasce com `CD_EQUIPE_TEAMS` e `CD_CANAL_TEAMS`, e o Flow só
obedece — uma ação de postar, como antes.

A alternativa seria um Switch de oito casos no Flow, cada um com uma cópia do cartão: BU nova exigiria mexer no
fluxo, e qualquer mudança no cartão teria de ser repetida oito vezes.

### `PM.AIP_CANAL_TEAMS`

| Coluna | O que é |
|---|---|
| `ID_UNIDADE` | a BU. **Nulo = canal padrão** — avisos de ciclo e BU sem canal próprio. Só pode haver um (`UNIQUE` aceita um nulo) |
| `CD_EQUIPE_TEAMS` | o `groupId` da equipe |
| `CD_CANAL_TEAMS` | o id do canal, no formato `19:...@thread.tacv2` |
| `NM_CANAL` | só para quem lê a tabela; o Teams não usa |
| `SG_ATIVO` | `N` tira o canal de circulação sem apagar a linha |

Várias unidades podem apontar para o mesmo canal — é o caso de `Approvals - VNL, Clydach and Matsusaka`: três
linhas com o mesmo id.

### Onde achar os dois códigos

No Teams, no canal: **··· › Obter link para o canal**. A URL traz os dois:

```
https://teams.microsoft.com/l/channel/19%3Aabc...%40thread.tacv2/Approvals%20-%20Salobo?groupId=1f2e3d4c-...&tenantId=...
                                      └──────────── CD_CANAL_TEAMS ────────────┘               └─ CD_EQUIPE_TEAMS ─┘
```

Troque os códigos de escape: `%3A` vira `:` e `%40` vira `@`. O `groupId` é o mesmo para todos os canais da equipe.

O `020_pm_canal_teams_por_bu.sql` já traz a lista das oito BUs pronta para preencher, resolve a unidade pelo nome
e termina mostrando, BU por BU, para onde o aviso vai e se é canal próprio ou o padrão.

### No Flow

*Postar cartão no canal* não escolhe mais equipe e canal numa lista: os dois campos vêm da linha
(`CD_EQUIPE_TEAMS` e `CD_CANAL_TEAMS`). Se você montar à mão, troque os campos para **Inserir valor personalizado**
e cole as expressões.

Uma condição *Tem canal* envolve a ação de postar: notificação sem canal resolvido não vai para lugar nenhum em
vez de falhar. Para consertar depois, é um `UPDATE` na tabela e `EXEC PM.SP_AIP_NOTIFICACAO_GERAR @DIAS = 1`.


### Canal privado não recebe

O Power Automate **não posta em canal privado** — nem como Flow bot, nem como usuário — e o Teams não converte um
canal privado em padrão: tem de ser recriado. Os oito canais da equipe VBM AIP Goals são padrão por isso.

Vale lembrar na hora de criar uma BU nova: canal privado parece funcionar até a primeira execução falhar no post.


### Aspas e quebras de linha quebravam o cartão

`InvalidBotRequestMessageBody` quer dizer que o JSON do cartão não fechou. O corpo é uma string onde o Flow
substitui os valores: um comentário com aspas, ou com quebra de linha, entrava cru e partia o JSON ao meio — e o
Teams recusava a mensagem inteira.

Cada valor agora passa por uma cadeia de `replace` antes de entrar:

```
@{replace(replace(replace(replace(string(coalesce(triggerBody()?['DS_DETALHE'],'')),
   '\','\\'), '"','\"'), decodeUriComponent('%0D'),''), decodeUriComponent('%0A'),'\n')}
```

A ordem importa: a barra invertida primeiro, senão ela escapa o que veio depois. O `coalesce` resolve o campo nulo,
que viraria a palavra `null` no meio do texto. E o `string()` não é enfeite: `NO_NIVEL` e `NO_ANO` chegam como
número, e `replace` só aceita texto — sem ele o Flow para antes de montar o cartão, com
*"expects its first parameter 'string' to be a string"*.

Vale para todos os campos, inclusive o nome dentro da @menção. O que mais morde aqui é o `DS_DETALHE`, que é o
comentário digitado por uma pessoa na devolução — aspas ali são questão de tempo.


## Dois lugares com a mesma regra

`enfileirarNotificacoes` (aplicação) e `PM.SP_AIP_NOTIFICACAO_GERAR` (recuperação) fazem a mesma coisa e precisam
andar juntas. O `021` as alinhou depois que a procedure ficou para trás no inglês e no canal por BU — a via de
recuperação chegou a reproduzir o defeito que deveria consertar.

Ao mudar a regra de quem recebe, ou o texto do aviso, mude nos dois. O corpo do `021` foi extraído do código da
aplicação justamente para não divergir.

## Avisos que nasceram sem canal

Uma linha com `CD_CANAL_TEAMS` nulo é descartada em silêncio pela condição *Tem canal*. Preencher a coluna depois
**não** resolve: o gatilho do Power Automate é "Quando um item é criado" e aquela linha já passou por ele. É
preciso criar uma linha nova — é o que o bloco de reparo do `021` faz, marcando as antigas como enviadas.
