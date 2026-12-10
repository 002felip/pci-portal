/* Arrasto das entregas: mover, mudar a duração pelas pontas e ligar uma
   entrega na outra. Regras de interação aprendidas no mockup anterior:

   1. a escala é em DIAS, então o cartão acompanha o cursor sem tranco: cada
      pixel vale menos de meio dia e a entrega não se encaixa em mês nenhum;
   2. enquanto se arrasta, nenhum outro cartão reage ao mouse;
   3. a tela só é redesenhada uma vez por quadro (requestAnimationFrame);
   4. um arrasto nunca vira clique (o clique só abre a gaveta se não houve
      movimento).  */

import { useCallback, useEffect, useRef, useState } from 'react';
import { N_DIAS, limitar } from './util.js';

const LIMIAR = 3; // px para distinguir clique de arrasto

export function useArrasto({ pxDia, trilhaEm, aplicar }) {
  const [previa, setPrevia] = useState(null);
  const gesto = useRef(null);
  const quadro = useRef(0);
  const arrastou = useRef(false);

  const publicar = useCallback(() => {
    quadro.current = 0;
    const g = gesto.current;
    if (g) setPrevia({ id: g.id, modo: g.modo, ...g.atual });
  }, []);

  const agendar = useCallback(() => {
    if (quadro.current) return;
    quadro.current = requestAnimationFrame(publicar);
  }, [publicar]);

  const iniciar = useCallback((ev, entrega, modo) => {
    if (ev.button != null && ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    arrastou.current = false;
    const dur0 = Math.max(entrega.dur, 0);
    gesto.current = {
      id: entrega.id,
      modo,
      x0: ev.clientX,
      y0: ev.clientY,
      inicio0: entrega.inicio,
      dur0,
      marco: !!entrega.marco,
      trilha0: entrega.trilha,
      atual: {
        inicio: entrega.inicio,
        dur: entrega.dur,
        trilha: entrega.trilha,
        px: 0,
        py: 0,
        x: ev.clientX,
        y: ev.clientY,
        alvo: null,
      },
    };
    setPrevia({ id: entrega.id, modo, ...gesto.current.atual });
  }, []);

  useEffect(() => {
    if (!previa) return undefined;

    const mover = (ev) => {
      const g = gesto.current;
      if (!g) return;
      const dx = ev.clientX - g.x0;
      const dy = ev.clientY - g.y0;
      if (Math.abs(dx) > LIMIAR || Math.abs(dy) > LIMIAR) arrastou.current = true;
      const passos = Math.round(dx / pxDia);
      const a = g.atual;
      a.px = dx;
      a.py = dy;
      a.x = ev.clientX;
      a.y = ev.clientY;

      if (g.modo === 'mover') {
        const janela = Math.max(g.dur0, 1);
        a.inicio = limitar(g.inicio0 + passos, 0, N_DIAS - janela);
        a.dur = g.dur0;
        a.trilha = (trilhaEm && trilhaEm(ev.clientY)) || g.trilha0;
      } else if (g.modo === 'dir') {
        a.inicio = g.inicio0;
        a.dur = g.marco ? 0 : limitar(g.dur0 + passos, 1, N_DIAS - g.inicio0);
      } else if (g.modo === 'esq') {
        const fim = g.inicio0 + Math.max(g.dur0, 1);
        a.inicio = limitar(g.inicio0 + passos, 0, fim - 1);
        a.dur = g.marco ? 0 : fim - a.inicio;
      } else if (g.modo === 'elo') {
        const sob = document.elementFromPoint(ev.clientX, ev.clientY);
        const caixa = sob && sob.closest ? sob.closest('[data-entrega]') : null;
        const alvo = caixa ? caixa.getAttribute('data-entrega') : null;
        a.alvo = alvo && alvo !== g.id ? alvo : null;
      }
      agendar();
    };

    const soltar = () => {
      if (quadro.current) { cancelAnimationFrame(quadro.current); quadro.current = 0; }
      const g = gesto.current;
      gesto.current = null;
      setPrevia(null);
      if (!g) return;
      const a = g.atual;
      if (g.modo === 'elo') {
        if (a.alvo) aplicar({ tipo: 'ligar', de: g.id, para: a.alvo });
        return;
      }
      if (!arrastou.current) return;
      if (g.modo === 'mover') {
        if (a.inicio !== g.inicio0 || a.trilha !== g.trilha0) {
          aplicar({ tipo: 'mover', id: g.id, inicio: a.inicio, trilha: a.trilha });
        }
      } else if (a.inicio !== g.inicio0 || a.dur !== g.dur0) {
        aplicar({ tipo: 'redimensionar', id: g.id, inicio: a.inicio, dur: a.dur });
      }
    };

    const cancelar = () => {
      if (quadro.current) { cancelAnimationFrame(quadro.current); quadro.current = 0; }
      gesto.current = null;
      setPrevia(null);
    };

    window.addEventListener('pointermove', mover, { passive: true });
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', cancelar);
    const escapar = (ev) => { if (ev.key === 'Escape') cancelar(); };
    window.addEventListener('keydown', escapar);
    document.body.classList.add('cr-arrastando');
    return () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', cancelar);
      window.removeEventListener('keydown', escapar);
      document.body.classList.remove('cr-arrastando');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!previa, pxDia, trilhaEm, aplicar, agendar]);

  return { previa, iniciar, arrastou };
}

// Aplica a prévia do arrasto sobre a entrega, para a tela desenhar o estado
// que o usuário está vendo nascer.
export function comPrevia(entrega, previa) {
  if (!previa || previa.id !== entrega.id || previa.modo === 'elo') return entrega;
  return { ...entrega, inicio: previa.inicio, dur: previa.dur, trilha: previa.trilha };
}
