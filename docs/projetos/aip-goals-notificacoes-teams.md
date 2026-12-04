# AIP Goals — notificações no Teams (Power Automate)

Como o AIP avisa as pessoas sem ter envio próprio: um Flow lê a fila de notificações do banco e posta um cartão num
canal do Teams, marcando quem precisa agir.

## Por que existe uma procedure no meio

A aplicação **não escreve** em `PM.AIP_NOTIFICACAO`. A tabela nasceu para um envio que nunca foi ligado, e um Flow
lendo ela hoje não dispararia nada. O que é gravado a cada ação é o `PM.AIP_EVENTO_LOG` — submissão, decisão,
abertura de ciclo. Por isso o script `database/017_pm_notificacao_teams.sql` cria uma procedure que transforma
evento em notificação, preenchendo a tabela como ela foi desenhada. Nenhuma linha do código da aplicação muda, e o
dia em que o envio for para dentro do AIP a tabela já estará no formato certo.

## O que o script cria

| Objeto | Para que serve |
|---|---|
| `TP_CANAL` aceita `'TEAMS'` | antes só `EMAIL` e `APP` |
| `PM.SP_AIP_NOTIFICACAO_GERAR @DIAS` | lê o Action Log e cria as pendentes. Idempotente |
| `PM.VW_AIP_NOTIFICACAO_TEAMS` | o que o Flow lê: uma linha por aviso pendente, com `TITULO` e `TEXTO` prontos |
| `PM.SP_AIP_NOTIFICACAO_MARCAR_ENVIADA @ID_NOTIFICACAO` | carimba `DT_ENVIO` depois que o cartão foi postado |
| `IX_AIP_NOTIFICACAO_PENDENTE` | índice da consulta do Flow |

O Flow não sabe nada do modelo: lê a view, posta o que veio, carimba. Toda a regra de quem recebe o quê fica no
banco, onde dá para auditar e corrigir sem mexer na automação.

## Quem recebe o quê

| Evento | Vai para |
|---|---|
| Card enviado para aprovação | quem aprova **no nível em que o card parou** |
| Aprovado e seguiu adiante | quem aprova **no próximo nível** |
| Devolvido para ajuste | os contribuidores da **BU dona do card** |
| Aprovado em definitivo | os contribuidores da **BU dona do card** |
| Ciclo aberto, fechado ou reaberto | recado de canal, sem destinatário (matrícula `'*'`) |

Quem causou o evento nunca é avisado do próprio ato, e a mesma pessoa em dois papéis recebe um aviso só.

O destinatário de aprovação sai do **estado atual** do card, não do que ele era quando o evento aconteceu. Se outra
pessoa já aprovou antes de o Flow rodar, o aviso simplesmente não é gerado — melhor não avisar do que avisar quem
não tem mais o que fazer. O próximo evento avisa o nível certo.

## Antes de montar o Flow

1. Rode o `017` no banco que a aplicação usa (`BDIBPBMSA_PRD`).
2. Crie um login só para a automação e dê a ele o mínimo: `EXECUTE` nas duas procedures e `SELECT` na view. O
   template comentado está no fim do script.
3. No firewall do Azure SQL, libere **Permitir que serviços e recursos do Azure acessem este servidor**, ou as faixas
   de IP do Power Platform da região. Azure SQL é nuvem: não precisa de gateway local.
4. **Gere a primeira leva à mão**, com `@DIAS = 1`, e olhe a view. Se o Action Log já tiver semanas de histórico, um
   `@DIAS` grande enfileira tudo e o canal leva a enxurrada no primeiro disparo.

## O Flow, passo a passo

Nome sugerido: **AIP Goals · avisos no Teams**.

### 1. Gatilho — Recorrência
`Intervalo 15` · `Frequência Minuto`. Em *Opções avançadas*, fuso `(UTC-03:00) Brasília`, dias úteis e horas de
expediente — ninguém precisa ser marcado às 3 da manhã.

### 2. SQL Server · Executar procedimento armazenado (V2)
Procedure `[PM].[SP_AIP_NOTIFICACAO_GERAR]`, parâmetro `DIAS` = `1`.

Com o Flow de 15 em 15 minutos, 1 dia é folga de sobra: é só a margem para o caso de a automação ficar parada
algumas horas.

### 3. SQL Server · Obter linhas (V2)
Tabela `[PM].[VW_AIP_NOTIFICACAO_TEAMS]` · *Ordenar por* `ID_NOTIFICACAO asc` · **Contagem superior `50`**.

O teto importa: num dia de aprovação em lote podem nascer dezenas de avisos de uma vez, e o resto sai na execução
seguinte, em ordem.

### 4. Aplicar a cada — `value`

Marque *Simultaneidade: Desativada* nas configurações da ação. Em paralelo, os cartões chegam fora de ordem e duas
execuções podem brigar pela mesma notificação.

**4a. Condição** — `EMAIL_DESTINO` *não é igual a* (deixe o campo da direita vazio).

- **Se sim** → *Microsoft Teams · Obter um token de @menção para um usuário*: campo **Usuário** = `EMAIL_DESTINO`.
- **Se não** → nada. É recado de canal.

**4b. Microsoft Teams · Postar cartão em um chat ou canal**

`Postar como: Bot do fluxo` · `Postar em: Canal` · escolha a equipe e o canal. No corpo, *Cartão adaptável*:

```json
{
  "type": "AdaptiveCard",
  "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
  "version": "1.4",
  "body": [
    { "type": "TextBlock", "text": "AIP Goals", "weight": "Bolder", "color": "Accent", "spacing": "None" },
    { "type": "TextBlock", "text": "@{items('Aplicar_a_cada')?['TITULO']}", "weight": "Bolder", "size": "Medium", "wrap": true },
    { "type": "TextBlock", "text": "@{items('Aplicar_a_cada')?['META']}", "wrap": true, "isSubtle": true },
    { "type": "TextBlock", "text": "@{items('Aplicar_a_cada')?['TEXTO']}", "wrap": true },
    { "type": "TextBlock", "text": "@{items('Aplicar_a_cada')?['DETALHE']}", "wrap": true, "isSubtle": true },
    { "type": "TextBlock", "text": "@{body('Obter_um_token_de_@menção_para_um_usuário')?['atMention']}", "wrap": true },
    {
      "type": "FactSet",
      "facts": [
        { "title": "Unidade", "value": "@{items('Aplicar_a_cada')?['UNIDADE']}" },
        { "title": "Ciclo", "value": "@{items('Aplicar_a_cada')?['NO_ANO']}" }
      ]
    }
  ],
  "actions": [
    { "type": "Action.OpenUrl", "title": "Abrir no AIP", "url": "https://SEU-PORTAL/VBM-Aip-Goals/#metas" }
  ]
}
```

Troque `SEU-PORTAL` pelo endereço do Portal. Os nomes das ações dentro de `@{...}` precisam bater com os nomes reais
no seu Flow — se você renomear uma ação, o designer não corrige o JSON sozinho.

**4c. SQL Server · Executar procedimento armazenado (V2)**

Procedure `[PM].[SP_AIP_NOTIFICACAO_MARCAR_ENVIADA]`, parâmetro `ID_NOTIFICACAO` = `ID_NOTIFICACAO` do item.

Em *Configurar execução após*, deixe marcado **apenas "é bem-sucedido"**, apontando para a ação de postar. É o que
garante que um cartão que não foi postado continue pendente e saia na próxima execução, em vez de sumir.

## O que esperar quando algo falha

| Sintoma | Causa provável |
|---|---|
| Flow roda e não posta nada | não há pendentes: ou ninguém mexeu no AIP, ou o `GERAR` não achou destinatário. Confira `SELECT * FROM PM.VW_AIP_NOTIFICACAO_TEAMS` |
| "Obter token de @menção" falha | o e-mail do MDM não corresponde a uma conta do Teams. O cartão ainda posta, sem a marcação, se você tratar a falha |
| O mesmo aviso chega duas vezes | o `MARCAR_ENVIADA` não rodou (veja o *Executar após*), ou duas execuções rodaram juntas |
| Avisos demais no primeiro disparo | `@DIAS` grande na primeira geração. Descarte os pendentes com o `UPDATE` comentado no fim do `017` |
| Ninguém é avisado de uma submissão | não há papel de aprovação **ativo e com nível** para o nível do card. Confira a Administração › Papéis |

## Limites conhecidos

- **A fila só anda quando o Flow roda.** Entre duas execuções o aviso espera. Quinze minutos é um equilíbrio entre
  pressa e barulho; para algo mais imediato seria preciso o AIP chamar um webhook, o que é mudança de código.
- **O MDM manda no e-mail.** Matrícula sem linha no `CI.KZN_MDM_HIERARQUIA` chega sem nome e sem @menção.
- **Um canal só.** Todos os avisos caem no mesmo lugar, inclusive os de BUs diferentes. Se isso incomodar, o caminho
  é um Flow por canal filtrando `UNIDADE`, ou mensagem direta em vez de canal.
- **Apagar o Action Log apaga a fila.** O `prd/003_limpar_movimento.sql` leva as notificações junto, por FK.
