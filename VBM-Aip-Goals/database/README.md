# AIP Goals — banco de dados

As telas leem e gravam no **Azure SQL**, no schema próprio **`PM`**. A conexão é a mesma do Kaizen e do Performance Hub:
mesmo servidor e login do `app.yaml`. Só o banco muda, em `AIPGOALS_AZURE_SQL_DATABASE`. Começa em `BDIBPBMSA_DEV` e depois
passa para `BDIBPBMSA_PRD`. A aplicação não tem mais dados de exemplo: os de exemplo ficam só nos testes (`tests/`).

| Script | O que faz | Quando rodar |
|---|---|---|
| `000_pm_reset_dev.sql` | Apaga todas as tabelas do AIP no schema `PM` (com o gatilho do log). Só roda em banco `_DEV` | Para recomeçar do zero no DEV (usado na troca para `PM.UNIDADE_ORGANIZACIONAL`, D-40) |
| `001_pm_criar_tabelas.sql` | Cria o schema `PM`, a `PM.UNIDADE_ORGANIZACIONAL`, as 12 tabelas do AIP, as restrições, os índices, o gatilho que torna o log imutável e as FKs de `ID_SITE` para as unidades | Uma vez por banco. Pode repetir: só cria o que falta |
| `002_pm_carga_inicial.sql` | Cria Presidente › CEO › COO, o 1º ciclo aberto (janelas em branco), a meta nº 0 da BU (resultado do COO) e os administradores 81059384 e 01181222 | Uma vez, depois do 001 |
| `007_pm_niveis_desdobramento.sql` | Deixa as metas aceitarem os níveis N5 a N9 (abaixo da BU) e o peso por unidade nesses níveis (D-43). Só troca duas regras, sem apagar dados | Uma vez nos bancos que já têm o 001 (DEV, depois PRD). Num banco novo, o 001 já vem assim |
| `008_pm_niveis_aprovacao.sql` | Níveis de aprovação por ciclo (D-53): cria `AIP_NIVEL_APROVACAO` e `AIP_DECISAO_NIVEL`, o nível nos papéis de aprovação e nos cards, cria o nível 1 em cada ciclo, leva os aprovadores e os cards em aprovação para o nível 1 e copia as decisões já tomadas. Idempotente | Uma vez nos bancos que já têm o 001 (DEV, depois PRD). Num banco novo, o 001 e o 002 já trazem tudo |
| `009_pm_etapas_ciclo.sql` | Etapas da jornada por ciclo (D-55): cria `AIP_CICLO_ETAPA`, leva para ela as 4 etapas e as datas que estavam nas colunas `DT_INI_*`/`DT_FIM_*` da `AIP_CICLO` e retira essas colunas e a regra `CK_AIP_CICLO_JORNADA`. Idempotente | Uma vez nos bancos que já têm o 001 (DEV, depois PRD), **antes de usar a versão nova da aplicação**. Num banco novo, o 001 e o 002 já trazem tudo |
| `010_pm_excecao_por_meta.sql` | Exceção por meta (D-62): acrescenta a coluna opcional `DS_EXCECAO` em `AIP_GOAL_CARD`, vazia (os cards continuam com a exceção padrão da unidade). Não altera dados. Idempotente | Uma vez nos bancos que já têm o 001 (DEV, depois PRD), **antes de usar a versão nova da aplicação**. Num banco novo, o 001 já traz a coluna |
| `011_pm_corp_affairs_brazil.sql` | Renomeia a unidade "Corporate affairs" para "Corp Affairs Brazil" (D-63). Só troca o nome; cards, papéis, pesos e exceções continuam ligados à unidade. Idempotente | Uma vez no DEV e depois no PRD (pode rodar antes ou depois do deploy) |
| `012_pm_escopo_jpn.sql` | O escopo de atuação "Ásia" passa a "JPN" (D-67). Só troca o valor gravado nas unidades. Idempotente | Uma vez no DEV e depois no PRD (pode rodar antes ou depois do deploy) |
| `013_pm_log_rascunho.sql` | Action Log passa a registrar o rascunho (D-69): acrescenta `RASCUNHO` aos tipos de evento. Não altera registros. Idempotente | Uma vez no DEV e depois no PRD, **antes do deploy** (sem ele "Salvar rascunho" falha) |
| `014_pm_atividade_janela.sql` | Atividade de cada janela do ciclo (D-75): coluna `CD_ATIVIDADE` em `PM.AIP_CICLO_ETAPA` (cascata, proposta, nivel1…9, nenhuma) e preenchimento padrão das janelas existentes. Não apaga nada. Idempotente | Uma vez no DEV e depois no PRD, **antes do deploy** |
| `015_pm_limpar_cards_teste.sql` | **Só para teste, no DEV, uso manual (não é deploy):** zera o cadastro e as aprovações das fichas que passam pela área aprovadora `@AREA` (padrão P&CI, nível 1) em um ciclo (versões e decisões; as fichas voltam a Rascunho vazio). Com `@CONFIRMAR = 0` só mostra o que apagaria; `@LIMPAR_LOG = 1` também apaga o Action Log dos cards | Quando for repetir a bateria de testes |

## Ordem de ligação (passo a passo)

### 1. Banco (SSMS ou Azure Data Studio, no `BDIBPBMSA_DEV`)
1. No DEV, para recomeçar do zero, rode antes `000_pm_reset_dev.sql`. Depois rode `001_pm_criar_tabelas.sql` inteiro: no fim, a consulta de conferência lista 13 tabelas (12 do AIP + `UNIDADE_ORGANIZACIONAL`).
   - O MDM do Kaizen (`CI.KZN_MDM_HIERARQUIA`) precisa estar no mesmo banco: no DEV já está.
   - Se quem rodou o script **não** for o login do app (`AZURE_SQL_USER`), descomente o `GRANT ... ON SCHEMA::PM` do fim do script.
2. Rode `002_pm_carga_inicial.sql` (Presidente › CEO › COO, ciclo AIP 2027 e os administradores 81059384 e 01181222) e publique o app logo em seguida.

### 2. Aplicação
3. O `app.yaml` da raiz já tem `AIPGOALS_AZURE_SQL_DATABASE = BDIBPBMSA_DEV`. Publique e reinicie o Portal.
4. Confira `/VBM-Aip-Goals/api/health`. `{"status":"healthy"}` quer dizer que o app chegou ao banco e à `PM.AIP_CICLO`. Se vier `unhealthy`, o motivo está no log do app, com a tag `[vbm-aip-goals]`.

### 3. Telas, nesta ordem (cada uma depende da anterior)
| # | Tela | Lê | Grava | O que conferir |
|---|---|---|---|---|
| 1 | **Início** | `AIP_CICLO`, `AIP_PAPEL`, MDM (`CI.KZN_MDM_HIERARQUIA`) | — | Nome do ciclo e etapa atual vindos da carga inicial; o menu mostra Administração (você é admin) |
| 2 | **Administração › Ciclo** | `AIP_CICLO` | `AIP_CICLO`, `AIP_EVENTO_LOG` | Mude uma data e salve; ao recarregar, a data continua (1º teste de gravação) |
| 3 | **Administração › Grupos** | `AIP_PAPEL`, MDM (autopreenchimento do Novo usuário) | `AIP_PAPEL` | Inclua o grupo de aprovação e os outros administradores; pode salvar sozinha |
| 4 | **Administração › Unidades organizacionais** + **Metas e pesos** | `AIP_CICLO_SITE`, `UNIDADE_ORGANIZACIONAL`, `AIP_META`, `AIP_META_PESO` | as mesmas + `AIP_GOAL_CARD` (criados ao salvar) | Ver abaixo: as duas abas se salvam juntas |
| 5 | **Administração › Exceções** | `AIP_CICLO_SITE` | `AIP_CICLO_SITE` | Texto por site; aparece no Goal Card da BU |
| 6 | **Administração › Grupos** (de novo) | `AIP_PAPEL` | `AIP_PAPEL` | Pontos focais por BU, já com as BUs cadastradas |
| 7 | **Goals Matrix** | `AIP_CICLO`, `AIP_META`, `AIP_META_PESO`, `AIP_GOAL_CARD` | — | Matriz CEO → COO → BUs com os pesos cadastrados |
| 8 | **AIP Goals** | `AIP_GOAL_CARD`, `AIP_META_PESO` | — | Um Goal Card por meta com peso em cada BU, todos em Rascunho |
| 9 | **Goal Card** (como ponto focal) | `AIP_GOAL_CARD`, `AIP_GOAL_CARD_VERSAO`, `AIP_EVENTO_LOG` | `DS_RASCUNHO`, depois a `VERSAO` v1 | "Salvar rascunho" grava no banco; "Submeter" cria a v1 e o card vai para Em aprovação |
| 10 | **Aprovações** (como aprovador, outra pessoa) | os mesmos | decisão na `VERSAO`, estado do card, eventos | Devolver com ajuste → o card volta Devolvido, com o comentário na seção; resubmeter → v2; aprovar → oficial |
| 11 | **Versões** e **Action Log** | `AIP_GOAL_CARD_VERSAO`, `AIP_EVENTO_LOG` | — | Todas as ações anteriores aparecem, com quem e quando (horário de Brasília) |

**Por que BUs e Metas e pesos se salvam juntas:** a regra RN-16 exige que cada nível feche 100 pts: CEO = 100, COO =
herdados + metas do COO, e cada BU = herdados + metas da BU. Num banco vazio nada fecha ainda, então o botão Salvar fica
travado até você:
- cadastrar as BUs (Nova unidade, nível 4, abaixo do COO, com escopo, área e responsável) e marcar quem participa do ciclo;
- cadastrar as metas do CEO (somando 100), as do COO (somando 100 − herdados) e as da BU, com o peso de cada BU somando 100 − herdados.

Ao salvar, a aplicação cria os Goal Cards de cada BU: um por meta com peso, mais o "COO's Scorecard Result" quando há
pontos herdados. O código é `GC-<3 letras do site>-<nº da meta>`, como `GC-SAL-01`.

### 4. Passar para produção
1. Rode `001` e `002` no `BDIBPBMSA_PRD`, com a matrícula do administrador de produção.
2. No `app.yaml`, troque `AIPGOALS_AZURE_SQL_DATABASE` para `BDIBPBMSA_PRD`, publique e repita o passo 4 da aplicação.
3. Os dados do DEV não passam para o PRD: cadastre o ciclo de produção pela Administração.

## Como a aplicação usa o banco

- **Quem é o usuário:** o e-mail do proxy (`X-Forwarded-Email`) vira matrícula pelo MDM do Kaizen (`CI.KZN_MDM_HIERARQUIA`, coluna `CD_EMAIL`), no mesmo banco do AIP. Os papéis são as linhas ativas da `PM.AIP_PAPEL` no ciclo atual (matrícula comparada sem zeros à esquerda, como no Kaizen). Nome, e-mail, cargo, estado e cidade também vêm do MDM; sem `NM_USUARIO`, o nome sai do e-mail. O "Novo usuário" busca no MDM enquanto se digita; o cadastro de unidade busca área e responsável na hierarquia N do MDM (D-41) (nome, e-mail ou matrícula).
- **Ciclo atual:** é o aberto ou, se não houver, o mais recente, para que a Administração possa reabrir ou abrir o próximo. "Novo ciclo" copia BUs, grupos, metas e pesos e passa as datas para o ano seguinte.
- **Gravações** são transacionais: ou grava tudo, ou nada. Cada uma gera um evento no `AIP_EVENTO_LOG`. Os comentários e os ajustes pedidos na devolução são eventos `COMENTARIO`. Tentativas sem permissão geram `ACESSO_NEGADO`.
- **SQL:** fica em `aip-goals-banco.js`, sempre parametrizado (`@nome`). Nada da requisição é concatenado.

Diferenças em relação ao DER (`der/modelo.sql`, PostgreSQL):
- schema `PM`;
- `CD_GOAL_CARD` único por ciclo, garantido pela aplicação, porque o mesmo código volta em cada ciclo;
- texto digitado em `NVARCHAR`;
- datas de auditoria por `SYSDATETIME()` em UTC, mostradas no horário de Brasília (`AIPGOALS_FUSO`).

## Modelo (versão de 19/11/2026)

DER navegável em `der/der.html`; DDL de referência em `der/modelo.sql`. São 12 tabelas do AIP mais a `UNIDADE_ORGANIZACIONAL` (a `IBP.SITES` não é mais usada pelo AIP), que já
existe e é a BU.

| Grupo | Tabelas |
|---|---|
| Ciclo e pessoas | `AIP_CICLO` (um aberto por vez; pontos herdados pelo COO e pelas BUs), `AIP_CICLO_ETAPA` (etapas da jornada: ordem, nomes em português e inglês, datas), `AIP_PAPEL` (matrícula, grupo e, para ponto focal, o site) |
| Desdobramento | `AIP_CICLO_SITE` (site no ciclo: participa, diretor e exceção), `AIP_META` (CEO, COO e BU; peso do CEO e do COO), `AIP_META_PESO` (peso da BU por site) |
| Goal Card | `AIP_GOAL_CARD` (estado e rascunho), `AIP_GOAL_CARD_VERSAO` (seções congeladas e decisão) |
| Log e avisos | `AIP_EVENTO_LOG` (imutável, por gatilho), `AIP_NOTIFICACAO` (ainda sem envio) |

Convenções do Schema IBP:
- prefixos de campo `ID_`, `NM_`, `DS_`, `DT_`, `NO_`, `CD_`, `TP_`, `SG_` (`'S'`/`'N'`), `QTDE_` e `VL_`;
- nomes de restrição `PK_`, `FK_<FILHA>_<PAI>`, `UQ_`, `CK_` e `IX_<TABELA>_FK_<PAI>`;
- toda FK tem índice de apoio.

Fases 2 e 3 (fora deste script): `AIP_CHANGE_REQUEST` e `AIP_EVIDENCIA`.
