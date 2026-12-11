# VBM Arquitetura PCI — `/VBM-Arquitetura-PCI/`

Diagrama da **linhagem dos dados de produção e performance**: de onde sai cada número, por onde
passa (e-mail, Excel, VBA, Data Factory) e onde chega. Antes circulava como um `.zip` para extrair
no `C:\` e abrir o `Index.html` à mão; agora fica no Portal, no endereço acima.

**Não há atalho na tela inicial do Portal** — o acesso é pelo endereço direto.

## O que é

Uma **página única**: todo o CSS, o JavaScript e os desenhos estão dentro do `index.html`
(~215 KB). Sem API, sem banco, sem arquivo externo e sem CDN — a única chamada de rede é
`GET /api/me`, do próprio Portal, para mostrar o nome de quem está logado.

Nada é gravado no servidor. O que a pessoa move na tela e o tema escolhido ficam no `localStorage`
do navegador dela.

Na página: arrastar a moldura de um bloco move o bloco inteiro, `Ctrl` + roda dá zoom, e os botões
do topo trazem o resumo, o reposicionamento automático e a legenda.

| Arquivo | O que é |
|---|---|
| `index.html` | a página inteira (era o `Index.html` do `.zip`) |
| `portal.js` | montagem no Portal: sem cache da página e bloqueio de tudo o que não é ela |

## Como atualizar

Quando sair uma versão nova do diagrama, troque o `index.html` por ele (o arquivo do `.zip` vem
como `Index.html`, com I maiúsculo — no Linux o nome importa, então grave como `index.html`) e
publique. A versão aparece no `<title>` e no rodapé da própria página.
