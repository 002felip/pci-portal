/**
 * VBM Arquitetura PCI montado em /VBM-Arquitetura-PCI/ (página: index.html),
 * aplicação da RAIZ do Portal. Mesmo molde do portal.js das outras pastas: o
 * endereço sai do NOME DA PASTA. Quem chama é o server.js do Portal:
 *     require("./VBM-Arquitetura-PCI/portal")(portal);
 * ANTES do express.static da pasta.
 *
 * O que é: o diagrama da linhagem dos dados de produção e performance, que
 * antes circulava como .zip para abrir no C:\ da máquina. É uma PÁGINA ÚNICA,
 * sem API, sem banco e sem arquivo externo — todo o CSS, o JS e os desenhos
 * estão dentro do index.html. Não escreve nada no servidor: o que a pessoa
 * move na tela fica no localStorage do navegador dela.
 *
 * A única chamada de rede que a página faz é GET /api/me, do próprio Portal,
 * para mostrar o nome de quem está logado. Fora do Portal ela abre igual, só
 * sem o nome.
 *
 * NÃO está na lista da tela inicial do Portal: o acesso é pelo endereço direto.
 *
 * Nenhuma variável de ambiente é usada. O portal.js aqui só cuida de bloquear
 * o que não é a página, que o express.static do Portal serviria.
 */
const path = require('path');

// Prefixo da aplicação no portal: /<nome desta pasta>.
const PASTA = path.basename(__dirname);
const BASE = '/' + PASTA;
const TAG = '[' + PASTA.toLowerCase() + ']';
const escaparRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = function montarArquiteturaNoPortal(app) {
  /* A página é um arquivo só e muda de versão de vez em quando: sem cache
     longo, senão o navegador continuaria com o diagrama antigo. */
  app.use(BASE, (req, res, next) => {
    res.set('Cache-Control', 'no-cache');
    next();
  });

  // Da pasta só a página é pública; portal.js e README ficam bloqueados.
  const PUBLICO = new RegExp('^' + escaparRegex(BASE) + '\\/?(index\\.html)?$', 'i');
  app.use(BASE, (req, res, next) => {
    const caminho = req.originalUrl.split('?')[0];
    if (PUBLICO.test(caminho) && !/\.\.|%2e|%5c|\\/i.test(caminho)) return next();
    res.status(404).set('Cache-Control', 'no-store').json({ error: 'Não encontrado.' });
  });

  console.log(`${TAG} página única em ${BASE}/ (sem API e sem banco)`);
};
