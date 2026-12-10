/**
 * VBM Metas e Entregas montado em /VBM-Metas-Cronograma/ (página: index.html),
 * aplicação da RAIZ do Portal, ao lado do VBM-Aip-Goals. Mesmo molde do
 * portal.js das outras aplicações: o endereço sai do NOME DA PASTA. Quem chama
 * é o server.js do Portal:
 *     require("./VBM-Metas-Cronograma/portal")(portal);
 * ANTES do express.static da pasta.
 *
 * MOCKUP: esta tela é um protótipo de cronograma de metas e entregas. Não tem
 * API, não tem banco e não grava nada no servidor — as alterações do usuário
 * ficam só no navegador dele (localStorage). Os dados são fictícios
 * (assets/app.js, gerado de src/dados.js). Por isso o portal.js aqui só
 * cuida de duas coisas:
 *   1. cache dos assets (o index.html pede cada arquivo com ?v=<versão>);
 *   2. bloquear tudo o que não é a página nem assets/ (src/, portal.js,
 *      package.json), que o express.static do Portal serviria.
 *
 * Nenhuma variável de ambiente é usada. Quando a tela virar aplicação de
 * verdade, a API entra em BASE + '/api' no mesmo lugar do VBM-Aip-Goals.
 */
const path = require('path');

// Prefixo da aplicação no portal: /<nome desta pasta>.
const PASTA = path.basename(__dirname);
const BASE = '/' + PASTA;
const TAG = '[' + PASTA.toLowerCase() + ']';
const escaparRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = function montarMetasCronogramaNoPortal(app) {
  /* Os arquivos de assets/ levam ?v=<versão> na página, então o endereço muda
     a cada publicação: podem ficar guardados no navegador por um ano. A PÁGINA
     continua sem cache, senão o navegador serviria um index.html velho,
     apontando para a versão anterior do bundle. */
  app.use(BASE + '/assets', (req, res, next) => {
    res.set('Cache-Control', req.query.v ? 'public, max-age=31536000, immutable' : 'public, max-age=300');
    next();
  });

  // Da pasta só a página (/, index.html) e os assets são públicos:
  // portal.js, src/, package*.json e qualquer outro arquivo ficam bloqueados.
  const PUBLICO = new RegExp('^' + escaparRegex(BASE) + '\\/?(index\\.html|assets\\/.+)?$', 'i');
  app.use(BASE, (req, res, next) => {
    const caminho = req.originalUrl.split('?')[0];
    if (PUBLICO.test(caminho) && !/\.\.|%2e|%5c|\\/i.test(caminho)) return next();
    res.status(404).set('Cache-Control', 'no-store').json({ error: 'Não encontrado.' });
  });

  console.log(`${TAG} mockup estático em ${BASE}/ (sem API e sem banco)`);
};
