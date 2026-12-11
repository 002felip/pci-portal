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
| `015_pm_limpar_cards_teste.sql` | **Só para teste, no DEV, uso manual (não é deploy):** zera o conteúdo e as aprovações dos Goal Cards da unidade `@UNIDADE` (padrão P&CI) em um ciclo (versões e decisões; as fichas voltam a Rascunho vazio; as metas ficam). Com `@CONFIRMAR = 0` só mostra o que apagaria; `@LIMPAR_LOG = 1` também apaga o Action Log dos cards | Quando for repetir a bateria de testes |
| `016_pm_comentario_devolucao_opcional.sql` | O comentário de rodapé da devolução passa a ser opcional (D-78): retira `CK_AIP_VERSAO_COMENTARIO` e `CK_AIP_DECISAO_NIVEL_COMENTARIO`. A regra que continua valendo é `CK_AIP_VERSAO_REVISAO` (devolver exige pelo menos uma seção marcada, cada uma com o seu comentário). Não altera dados. Idempotente | Uma vez no DEV e depois no PRD, **antes do deploy** (sem ele, devolver sem o comentário de rodapé falha no banco) |
| `017_pm_notificacao_teams.sql` | Liga os avisos no Teams pelo Power Automate: `TP_CANAL` passa a aceitar `'TEAMS'`, e nascem `PM.SP_AIP_NOTIFICACAO_GERAR` (transforma evento do Action Log em notificação), `PM.VW_AIP_NOTIFICACAO_TEAMS` (o que o Flow lê, com título e texto prontos) e `PM.SP_AIP_NOTIFICACAO_MARCAR_ENVIADA`. A aplicação não muda: ela nunca escreveu em `AIP_NOTIFICACAO`. Receita do Flow em `docs/projetos/aip-goals-notificacoes-teams.md` | Quando for ligar as notificações; roda no DEV e no PRD |
| `019_pm_notificacao_pela_aplicacao.sql` | Apaga o gatilho `TG_AIP_EVENTO_NOTIFICA`: quem escreve na fila passa a ser a própria aplicação (`enfileirarNotificacoes`, em `aip-goals-banco.js`), na mesma transação do evento. Colunas, fila e procedure de recuperação continuam | **Depois** de publicar a aplicação. Antes, ficaria um intervalo sem aviso nenhum |
| `020_pm_canal_teams_por_bu.sql` | Cada BU no seu canal do Teams: cria `PM.AIP_CANAL_TEAMS` (de–para unidade → equipe e canal, com uma linha de canal padrão) e as colunas `CD_EQUIPE_TEAMS`/`CD_CANAL_TEAMS` na fila. Traz a lista das BUs pronta para preencher com os ids tirados do link do canal | Depois do `019`, quando os canais existirem no Teams |
| `021_pm_notificacao_gerar_alinhada.sql` | Põe `PM.SP_AIP_NOTIFICACAO_GERAR` com o mesmo SQL da aplicação (inglês e canal por BU): ela tinha ficado no texto do `018` e a via de recuperação reproduzia o defeito que deveria consertar. Recria também os avisos que nasceram com `CD_CANAL_TEAMS` nulo, porque o gatilho "Quando um item é criado" não volta atrás numa linha já vista | Depois do `020`, e depois de publicar a aplicação |
| `018_pm_notificacao_fila.sql` | Deixa a fila pronta para o gatilho "Quando um item é criado" do Power Automate, no mesmo desenho do Flow do Kaizen: `PM.AIP_NOTIFICACAO` ganha colunas achatadas (nome, e-mail, título, texto) e o gatilho `PM.TG_AIP_EVENTO_NOTIFICA` cria a linha a cada submissão, decisão ou mudança de ciclo. O pacote do Flow está em `VBM-Aip-Goals/automate/` | Depois do `017`, quando for ligar as notificações |
| `022_pm_ordem_metas.sql` | Ordem das metas (D-79): coluna `NO_ORDEM` em `PM.AIP_META`, gravada quando o administrador arrasta as metas na Goals Matrix ou no AIP Goals. **Rode antes do deploy** (DEV e PRD). Não apaga nada; pode repetir |

## Produção (`prd/`)

Scripts para subir o banco de produção do zero e levar para lá o que já está cadastrado na Administração do DEV.
Rodam **nesta ordem** e ficam separados dos de cima porque não são migrações: o `prd/001` já traz o banco inteiro na
forma atual, sem precisar do `001` + `007…016`.

| Script | Onde roda | O que faz |
|---|---|---|
| `prd/001_criar_banco_prd.sql` | No **PRD**, uma vez | Cria o schema `PM`, as 13 tabelas na forma atual (nada de migração por cima), restrições, índices, o gatilho do log imutável e a carga de topo: Presidente › CEO VBM › COO VBM, o ciclo AIP 2027 aberto com as 4 janelas em branco, a meta nº 0 da BU, o nível de aprovação 1 e os administradores 81059384 e 01181222. Termina com o `GRANT` (comentado) e as consultas de conferência. Idempotente |
| `prd/gerar_carga_administracao.sql` | No **DEV** (banco de origem), só lê | Lê tudo o que está na guia Administração e **imprime** (`PRINT`) o script de inserção pronto para o PRD: unidades nível por nível, janelas do ciclo, níveis de aprovação, sites do ciclo, metas, pesos e papéis. Todas as ligações saem resolvidas **por nome** (unidade, meta de origem, etapa), nunca por `ID_` da origem, para o script valer em qualquer banco. Não inclui Goal Cards, versões, decisões, Action Log nem notificações |
| `prd/002_carga_administracao.sql` | No **PRD**, depois do `001` | Recebe a saída do gerador. Os blocos `DECLARE @tabela TABLE` (unidades, janelas, níveis, sites do ciclo, metas, pesos, papéis) vêm vazios de propósito — é onde se cola o que o gerador imprimiu. A gravação resolve pai e meta de origem por nome, aborta (erro 50001) listando qualquer unidade cujo pai não exista e termina com as consultas de conferência, inclusive o cruzamento janela ↔ nível de aprovação |
| `prd/003_limpar_movimento.sql` | No **PRD** (ou no DEV), uso manual | Deixa o banco só com o cadastro: apaga decisões, versões, Action Log, notificações e o conteúdo das fichas, sem tocar em unidades, ciclo, janelas, níveis, metas, pesos e papéis. Com `@CONFIRMAR = 0` (padrão) só mostra o que apagaria e desfaz tudo. `@APAGAR_FICHAS = 1` apaga também as linhas da `AIP_GOAL_CARD` — aí vão junto as exceções por meta (D-62), que são cadastro. Não faz parte do deploy |

Como usar: rode o `prd/001` no PRD → rode o `prd/gerar_carga_administracao.sql` no DEV e copie o texto da aba
**Messages** → cole nos blocos `DADOS` do `prd/002` → rode o `prd/002` no PRD → confira pelas consultas do fim.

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
1. Rode `prd/001_criar_banco_prd.sql` no `BDIBPBMSA_PRD`, com a matrícula do administrador de produção. Ele substitui o
   `001` + `002` + as migrações `007…016`: já cria o banco na forma atual com a carga de topo.
2. **Antes de virar a chave**, confirme que o MDM do Kaizen existe no PRD: `SELECT TOP (1) CD_MATRICULA, CD_EMAIL
   FROM CI.KZN_MDM_HIERARQUIA;`. É de lá que sai a matrícula de quem entra. Sem essa tabela no PRD, ninguém é
   reconhecido e todas as telas mostram "sem acesso". Se ela só existir no DEV, fale com quem cuida do MDM antes.
3. No `app.yaml`, troque `AIPGOALS_AZURE_SQL_DATABASE` para `BDIBPBMSA_PRD`, publique e repita o passo 4 da aplicação.
   Para voltar, é a mesma linha com `BDIBPBMSA_DEV`: nenhum dado se perde dos dois lados, os bancos são independentes
   e trocar o nome não apaga nada. Em 04/12/2026 o PRD foi criado, carregado e a aplicação passou a usá-lo.
3. Os dados do DEV não passam sozinhos para o PRD. Há dois caminhos: cadastrar o ciclo de produção pela Administração,
   ou levar o que já está cadastrado com `prd/gerar_carga_administracao.sql` (no DEV) + `prd/002_carga_administracao.sql`
   (no PRD), como descrito na seção **Produção (`prd/`)**. Goal Cards, versões, decisões e Action Log nunca são copiados.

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

## Modelo (versão de 04/12/2026)

DER navegável em `der/der.html`; DDL de referência em `der/modelo.sql`; DDL de produção em `prd/001_criar_banco_prd.sql`
(este é o que vale como forma atual do banco). São 12 tabelas do AIP mais a `UNIDADE_ORGANIZACIONAL` (a `IBP.SITES`
não é mais usada pelo AIP), que já existe e é a BU.

| Grupo | Tabelas |
|---|---|
| Ciclo e pessoas | `AIP_CICLO` (um aberto por vez; pontos herdados pelo COO e pelas BUs), `AIP_CICLO_ETAPA` (janelas da jornada: ordem, nomes em português e inglês, datas e `CD_ATIVIDADE` — é a janela que comanda a ordem do fluxo de aprovação, D-77), `AIP_PAPEL` (matrícula, grupo, nível de aprovação e, para ponto focal, o site) |
| Desdobramento | `AIP_CICLO_SITE` (site no ciclo: participa, diretor e exceção), `AIP_META` (CEO, COO e BU; peso do CEO e do COO), `AIP_META_PESO` (peso da BU por site) |
| Aprovação | `AIP_NIVEL_APROVACAO` (níveis do ciclo: número, nome e área aprovadora), `AIP_DECISAO_NIVEL` (decisão tomada em cada nível sobre cada versão) |
| Goal Card | `AIP_GOAL_CARD` (estado, rascunho, nível em que está e exceção própria), `AIP_GOAL_CARD_VERSAO` (seções congeladas e decisão) |
| Log e avisos | `AIP_EVENTO_LOG` (imutável, por gatilho; guarda o que mudou por evento), `AIP_NOTIFICACAO` (ainda sem envio) |

Convenções do Schema IBP:
- prefixos de campo `ID_`, `NM_`, `DS_`, `DT_`, `NO_`, `CD_`, `TP_`, `SG_` (`'S'`/`'N'`), `QTDE_` e `VL_`;
- nomes de restrição `PK_`, `FK_<FILHA>_<PAI>`, `UQ_`, `CK_` e `IX_<TABELA>_FK_<PAI>`;
- toda FK tem índice de apoio.

Fases 2 e 3 (fora deste script): `AIP_CHANGE_REQUEST` e `AIP_EVIDENCIA`.
