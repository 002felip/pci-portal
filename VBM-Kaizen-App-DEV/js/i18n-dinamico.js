/* Tradução do que nasce DEPOIS da tradução da página (30/11/2026)
 *
 * O PROBLEMA: cada tela traduz a si mesma uma vez, na carga, varrendo
 * [data-i18n*] do documento (translatePanel/applyLang em cada página).
 * Só que boa parte da interface é montada por JavaScript depois disso —
 * as listas do Administração, os cards e a tabela da Biblioteca, a fila
 * e o detalhe da Aprovação, as linhas do Dashboard. Essa marcação nasce
 * com o texto escrito no código (português) e com o data-i18n do lado,
 * mas ninguém mais passa por ali: o resultado é a tela em inglês com
 * botões e dicas em português — exatamente o relato do time do Canadá
 * ("há campos/botões na versão em inglês que aparecem em português").
 *
 * A CORREÇÃO: um observador do DOM. Cada pedaço novo que entra na
 * página é traduzido na hora, com o dicionário do idioma atual. Assim o
 * conserto não depende de cada função de desenho se lembrar de chamar o
 * tradutor — inclusive as que ainda nem foram escritas.
 *
 * Uso (no fim do bloco de idioma de cada tela, depois do applyLang):
 *
 *   VBMI18nDinamico.instalar(function (no) { traduzirRaiz(no, dicAtual()); });
 *
 * Sem laço infinito: traduzir um elemento mexe no texto dele (nó de
 * texto) ou num atributo, e o observador só olha ELEMENTOS novos
 * (nodeType 1) — o nó de texto que a tradução cria é ignorado.
 */
(function () {
  'use strict';

  window.VBMI18nDinamico = {
    /** @param {(no: Element) => void} traduzirRaiz aplica o dicionário
     *  atual a um pedaço da página (o elemento e seus descendentes). */
    instalar: function (traduzirRaiz) {
      if (typeof traduzirRaiz !== 'function') return;
      if (!window.MutationObserver || !document.body) return;

      var pendentes = [];
      var agendado = false;

      function processar() {
        agendado = false;
        var fila = pendentes;
        pendentes = [];
        fila.forEach(function (no) {
          // Pode ter saído da página entre a inserção e agora.
          if (!no.isConnected) return;
          try { traduzirRaiz(no); } catch (e) { /* uma falha não pode parar a tela */ }
        });
      }

      // Um quadro de espera junta o lote: innerHTML de uma lista inteira
      // chega como uma inserção só, mas appendChild em laço chega como
      // dezenas — traduzir uma vez por quadro em vez de uma por nó.
      function agendar() {
        if (agendado) return;
        agendado = true;
        if (window.requestAnimationFrame) window.requestAnimationFrame(processar);
        else setTimeout(processar, 16);
      }

      new MutationObserver(function (mudancas) {
        var achou = false;
        mudancas.forEach(function (m) {
          for (var i = 0; i < m.addedNodes.length; i++) {
            var no = m.addedNodes[i];
            if (no.nodeType !== 1) continue;           // 1 = elemento
            pendentes.push(no);
            achou = true;
          }
        });
        if (achou) agendar();
      }).observe(document.body, { childList: true, subtree: true });
    }
  };
})();
