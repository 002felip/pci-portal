/* Empacota src/ em assets/app.js com o esbuild.
 *
 * Por que empacotar: a rede corporativa é fechada, então não há CDN — React e
 * ReactDOM entram no próprio arquivo. E o Databricks App não roda build no
 * deploy: o bundle é versionado junto com o código e servido como arquivo
 * estático, como o app.js do VBM-Aip-Goals.
 *
 * Como usar (só em desenvolvimento, nesta pasta):
 *     npm install        # react, react-dom e esbuild (devDependencies)
 *     npm run build      # gera assets/app.js
 *     npm run build -- --dev   # com sourcemap e sem minificar
 *
 * Depois de gerar, suba o número de versão (?v=) no index.html para o
 * navegador do usuário buscar o arquivo novo.
 */
const path = require('path');
const esbuild = require('esbuild');

const dev = process.argv.includes('--dev');
const modulos = [path.join(__dirname, 'node_modules')];
if (process.env.CR_MODULOS) modulos.push(process.env.CR_MODULOS);

esbuild.build({
  entryPoints: [path.join(__dirname, 'src', 'index.jsx')],
  outfile: path.join(__dirname, 'assets', 'app.js'),
  bundle: true,
  format: 'iife',
  target: ['es2019'],
  jsx: 'automatic',
  minify: !dev,
  sourcemap: dev,
  legalComments: 'none',
  nodePaths: modulos,
  define: { 'process.env.NODE_ENV': dev ? '"development"' : '"production"' },
  logLevel: 'info',
}).catch(() => process.exit(1));
