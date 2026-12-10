/* Entrada do bundle: registra os textos no Setup Dashboards, traduz a barra
   superior (que é HTML fixo) e monta o React na página. */

import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './i18n.js';

if (window.VBMSetup) {
  window.VBMSetup.traduzir();
  window.VBMSetup.on('idioma', () => window.VBMSetup.traduzir());
}

const alvo = document.getElementById('raiz');
if (alvo) createRoot(alvo).render(<App />);
