/* Gantt — o mesmo desenho do Gantt que já existe no Portal (classes .gt do
   lss.css: cabeçalho de meses, duas trilhas por linha — Planejado e
   Realizado — e a linha de hoje), aqui com as barras arrastáveis.
   Diferente do Roadmap, o Gantt ocupa a largura disponível (sem rolagem
   lateral), como no Portal: a largura é medida e vira a escala do arrasto.
   Tudo em dias, como no Roadmap — o mês é só a régua ao fundo. */

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { COR_SITUACAO, MESES_H, N_DIAS, blocos, hojeDia, iniciais, periodo } from './util.js';
import { useArrasto, comPrevia } from './useArrasto.js';
import { t, useAmbiente } from './i18n.js';

export default function Gantt({ entregas, trilhas, aplicar, selecionado, onSelecionar, critico, zoom }) {
  const { idioma } = useAmbiente();
  const medidor = useRef(null);
  const [pxDia, setPxDia] = useState(1);

  useLayoutEffect(() => {
    const el = medidor.current;
    if (!el) return undefined;
    const medir = () => setPxDia(Math.max(0.2, el.clientWidth / N_DIAS));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const { previa, iniciar, arrastou } = useArrasto({ pxDia, trilhaEm: null, aplicar });
  const vista = entregas.map((e) => comPrevia(e, previa));
  const hoje = hojeDia();
  const cols = blocos(zoom, idioma);

  const grupos = useMemo(() => trilhas
    .map((tr) => ({ tr, lista: vista.filter((e) => e.trilha === tr.id).sort((a, b) => a.inicio - b.inicio) }))
    .filter((g) => g.lista.length), [vista, trilhas]);

  const pct = useCallback((dias) => (dias / N_DIAS) * 100, []);

  return (
    <div className="gt cr-gantt">
      <div className="gt-cab">
        <span />
        <div className="gt-proj">{t('cr.roadmap')}</div>
        <div className="gt-site">{t('cr.bu')}</div>
        <div className="gt-coach-cab">{t('cr.responsavel')}</div>
        <div className="gt-meses" ref={medidor}>
          {cols.map((c) => (
            <span
              key={c.i}
              className={c.mostrarAno ? 'ano' : ''}
              style={{ left: pct(c.inicio) + '%', width: pct(c.dias) + '%' }}
            >
              {c.texto}
              {c.mostrarAno ? ' ' + String(c.ano).slice(2) : ''}
            </span>
          ))}
        </div>
      </div>

      {grupos.map(({ tr, lista }) => (
        <div key={tr.id} className="cr-gt-bloco">
          <div className="cr-gt-grupo">
            <span className="cr-ponto" style={{ background: tr.cor }} aria-hidden="true" />
            {tr.nome}
            <small>
              {lista.length}
              {' '}
              {t('cr.entregas')}
            </small>
          </div>
          {lista.map((e) => {
            const marco = e.dur === 0;
            const largura = Math.max(e.dur, 1);
            const mexendo = previa && previa.id === e.id && previa.modo !== 'elo';
            const atrasada = e.situacao !== 'concluida' && e.inicio + largura - 1 < hoje;
            return (
              <div
                key={e.id}
                data-entrega={e.id}
                className={'gt-linha cr-gt-linha'
                  + (selecionado === e.id ? ' sel' : '')
                  + (critico.has(e.id) ? ' critica' : '')
                  + (mexendo ? ' mexendo' : '')}
                onClick={() => { if (!arrastou.current) onSelecionar(e.id); }}
                role="button"
                tabIndex={-1}
                style={{ '--c': COR_SITUACAO[e.situacao] }}
              >
                <span className="gt-faixa" style={{ '--c': tr.cor }} />
                <div className="gt-proj" title={e.titulo}>
                  {e.titulo}
                  {atrasada && <em className="cr-tag-atraso">{t('cr.atrasada')}</em>}
                </div>
                <div className="gt-site" title={e.bu}>{e.bu}</div>
                <div className="gt-coach" title={e.responsavel}>
                  <span className="cr-avatar mini">{iniciais(e.responsavel)}</span>
                  <small>{e.responsavel.split(' ')[0]}</small>
                </div>
                <div className="gt-tempo">
                  <div className="gt-grade">
                    {MESES_H.map((m) => (
                      <span key={m.i} style={{ left: pct(m.inicio) + '%' }} />
                    ))}
                  </div>
                  {marco ? (
                    <div className="gt-trilha real">
                      <span
                        className="cr-gt-marco"
                        style={{ left: pct(e.inicio) + '%' }}
                        title={e.titulo + ' · ' + periodo(e.inicio, 0, idioma)}
                        onPointerDown={(ev) => iniciar(ev, e, 'mover')}
                      />
                    </div>
                  ) : (
                    <>
                      <div className="gt-trilha plan" data-r={t('cr.planejado').slice(0, 1)}>
                        <span
                          className="gt-seg cr-gt-barra"
                          style={{ left: pct(e.inicio) + '%', width: pct(largura) + '%' }}
                          title={e.titulo + '\n' + periodo(e.inicio, e.dur, idioma)}
                          onPointerDown={(ev) => iniciar(ev, e, 'mover')}
                        >
                          <i className="cr-gt-punho esq" onPointerDown={(ev) => iniciar(ev, e, 'esq')} />
                          <i className="cr-gt-punho dir" onPointerDown={(ev) => iniciar(ev, e, 'dir')} />
                        </span>
                      </div>
                      <div className="gt-trilha real" data-r={t('cr.realizado').slice(0, 1)}>
                        <span
                          className="gt-seg"
                          style={{
                            left: pct(e.inicio) + '%',
                            width: pct(largura * ((e.progresso || 0) / 100)) + '%',
                          }}
                          title={t('cr.progresso') + ': ' + (e.progresso || 0) + '%'}
                        />
                      </div>
                    </>
                  )}
                  {hoje >= 0 && hoje < N_DIAS && (
                    <div className="gt-hoje" style={{ left: pct(hoje) + '%' }} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}

      <div className="gt-leg" style={{ marginTop: '.8rem' }}>
        <span><i className="tr p" />{t('cr.planejado')}</span>
        <span><i className="tr" />{t('cr.realizado')}</span>
        <span><i className="hj" />{t('cr.hoje')}</span>
        <span><i className="cr-leg-crit" />{t('cr.critico')}</span>
      </div>
    </div>
  );
}
