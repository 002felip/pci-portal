/* Roadmap — balões de entrega por trilha, com arrasto, ligações e carga.

   ESCALA EM DIAS. O mês é régua, não grade: uma entrega pode começar no dia 14
   e terminar no dia 2 do mês seguinte. Como cada pixel vale menos de meio dia,
   o cartão acompanha o cursor sem tranco — não há encaixe nem fantasma.

   O cronograma CABE NA TELA: o quadro é medido e a escala sai dele — o pixel
   por dia é (largura do quadro − coluna das trilhas) / 730 e a altura da faixa
   é o que sobra dividido pelo número de faixas. Se as entregas se empilharem
   demais, a faixa para de encolher e aí sim o quadro rola.

   A geometria é calculada, não medida: cada trilha tem altura conhecida a
   partir das suas faixas, então o SVG das dependências cai no lugar certo sem
   ler o DOM. */

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  COR_SITUACAO, MESES_H, N_DIAS, blocos, diaFim, faixas, hojeDia, iniciais,
  limitar, mesCompleto, periodo, rotuloMes,
} from './util.js';
import { cadeiaDe, cargaPorMes, LOTACAO } from './estado.js';
import { useArrasto, comPrevia } from './useArrasto.js';
import { t, useAmbiente } from './i18n.js';

const LADO = 210;
const CAB = 46;
const PAD = 8;
const GAP = 7;
const ALT_CARGA = 50;
const FAIXA_MIN = 30;
const FAIXA_MAX = 72;
// Sobra à direita para o que passa da borda do último dia: o ponto de ligação
// do balão e o rótulo de um marco no fim do horizonte.
const RESERVA = 18;
const LARG_MIN = 34; // largura mínima do balão, para continuar clicável
const RESPIRO = 6; // px entre dois balões da mesma faixa
const ROTULO_MARCO = 120; // px que o texto do marco ocupa à direita do losango

const ICONE = {
  planejada: 'M4 8h8',
  andamento: 'M8 3v5l3 2',
  risco: 'M8 4v5m0 2.5v.5',
  concluida: 'M3.5 8.5l3 3 6-7',
};

function Situacao({ s, compacto }) {
  return (
    <span className={'cr-sit s-' + s} title={t('cr.' + s)}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d={ICONE[s]} /></svg>
      {!compacto && <span>{t('cr.' + s)}</span>}
    </span>
  );
}

function Elos({ entregas, posicao, largura, altura, previa, critico, mostrar, idioma }) {
  const svg = useRef(null);
  const [ponta, setPonta] = useState(null);

  // Ponta solta da ligação em nascimento: converte o cursor para o sistema do SVG.
  useLayoutEffect(() => {
    if (!previa || previa.modo !== 'elo' || !svg.current) { setPonta(null); return; }
    const r = svg.current.getBoundingClientRect();
    setPonta({ x: previa.x - r.left, y: previa.y - r.top, alvo: previa.alvo });
  }, [previa]);

  const linhas = useMemo(() => {
    if (!mostrar) return [];
    const porId = new Map(entregas.map((e) => [e.id, e]));
    const saida = [];
    entregas.forEach((e) => {
      e.deps.forEach((d) => {
        const p = porId.get(d);
        if (!p) return;
        const a = posicao(p);
        const b = posicao(e);
        if (!a || !b) return;
        const x1 = a.x + a.w;
        const y1 = a.y + a.h / 2;
        const x2 = b.x;
        const y2 = b.y + b.h / 2;
        const curva = Math.max(18, Math.min(60, Math.abs(x2 - x1) / 2 + 10));
        saida.push({
          id: d + '>' + e.id,
          critica: critico.has(d) && critico.has(e.id),
          // Ligação "tensa" é a que começa antes de a antecessora terminar —
          // isso se mede em DIAS, não em pixels: o losango do marco é desenhado
          // centrado na data e enganaria a conta.
          tensa: e.inicio < p.inicio + Math.max(p.dur, 0),
          d: `M${x1} ${y1} C ${x1 + curva} ${y1}, ${x2 - curva} ${y2}, ${x2} ${y2}`,
          titulo: p.titulo + ' → ' + e.titulo,
          seta: [x2, y2],
        });
      });
    });
    return saida;
  }, [entregas, posicao, critico, mostrar]);

  const origem = previa && previa.modo === 'elo'
    ? posicao(entregas.find((e) => e.id === previa.id) || {})
    : null;

  return (
    <svg ref={svg} className="cr-elos" width={largura} height={Math.max(altura, 1)} aria-hidden="true">
      {linhas.map((l) => (
        <g key={l.id} className={'cr-elo' + (l.critica ? ' critica' : '') + (l.tensa ? ' tensa' : '')}>
          <title>{l.titulo}</title>
          <path className="cr-elo-linha" d={l.d} />
          <circle cx={l.seta[0]} cy={l.seta[1]} r="3.2" />
        </g>
      ))}
      {origem && ponta && (
        <g className="cr-elo nascendo">
          <path
            className="cr-elo-linha"
            d={`M${origem.x + origem.w} ${origem.y + origem.h / 2} L ${ponta.x} ${ponta.y}`}
          />
          <circle cx={ponta.x} cy={ponta.y} r={ponta.alvo ? 6 : 3.5} />
        </g>
      )}
      <title>{idioma === 'en' ? 'Dependencies' : 'Dependências'}</title>
    </svg>
  );
}

export default function Roadmap({
  entregas, trilhas, aplicar, selecionado, onSelecionar,
  mostrarDeps, mostrarCarga, critico, zoom,
}) {
  const { idioma } = useAmbiente();
  const trilhasRef = useRef({});
  const rolo = useRef(null);
  const [foco, setFoco] = useState(null);
  const [caixa, setCaixa] = useState({ w: 1200, h: 460 });

  // O quadro manda na escala: mudou de tamanho (janela, tela cheia, gaveta
  // aberta), o cronograma se refaz para continuar cabendo.
  useLayoutEffect(() => {
    const el = rolo.current;
    if (!el) return undefined;
    const medir = () => setCaixa({ w: el.clientWidth, h: el.clientHeight });
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const pxDia = Math.max(0.6, (caixa.w - LADO - RESERVA) / N_DIAS);
  const larguraTempo = N_DIAS * pxDia;

  // Qual trilha está sob o cursor (arrastar na vertical muda de trilha).
  const trilhaSob = useCallback((clientY) => {
    const mapa = trilhasRef.current;
    const achou = Object.keys(mapa).find((id) => {
      const el = mapa[id];
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return clientY >= r.top && clientY <= r.bottom;
    });
    return achou || null;
  }, []);

  const { previa, iniciar, arrastou } = useArrasto({ pxDia, trilhaEm: trilhaSob, aplicar });
  const vista = entregas.map((e) => comPrevia(e, previa));

  // Faixas de cada trilha (quem fica em que linha dentro da trilha). O respiro
  // entre balões e o rótulo dos marcos são em pixels, convertidos para dias.
  const porTrilha = useMemo(() => {
    const medidas = { gap: RESPIRO / pxDia, marco: ROTULO_MARCO / pxDia };
    return trilhas.map((tr) => {
      const itens = vista.filter((e) => e.trilha === tr.id);
      const { faixaDe, total } = faixas(itens, medidas);
      return { tr, lista: itens, faixaDe, total };
    });
  }, [vista, trilhas, pxDia]);

  // Altura da faixa: o que sobra do quadro dividido pelas faixas de todas as
  // trilhas, dentro de um piso e um teto para não ficar nem apertado nem oco.
  const faixaAlt = useMemo(() => {
    const nTrilhas = Math.max(porTrilha.length, 1);
    const totalFaixas = Math.max(porTrilha.reduce((soma, x) => soma + x.total, 0), 1);
    const livre = caixa.h - CAB - (mostrarCarga ? ALT_CARGA : 0)
      - (totalFaixas - nTrilhas) * GAP - nTrilhas * PAD * 2;
    return limitar(Math.floor(livre / totalFaixas), FAIXA_MIN, FAIXA_MAX);
  }, [porTrilha, caixa.h, mostrarCarga]);

  // Geometria: topo acumulado de cada trilha.
  const plano = useMemo(() => {
    let topo = 0;
    const mapa = {};
    porTrilha.forEach(({ tr, lista, faixaDe, total }) => {
      const altura = PAD * 2 + total * faixaAlt + Math.max(0, total - 1) * GAP;
      mapa[tr.id] = { topo, altura, faixaDe, total, lista };
      topo += altura;
    });
    return { mapa, altura: topo };
  }, [porTrilha, faixaAlt]);

  const posicao = useCallback((e) => {
    if (!e || !e.id) return null;
    const tr = plano.mapa[e.trilha];
    if (!tr) return null;
    const f = tr.faixaDe.get(e.id) || 0;
    const marco = e.dur === 0;
    const yl = PAD + f * (faixaAlt + GAP);
    return {
      x: e.inicio * pxDia + (marco ? -15 : 0),
      y: tr.topo + yl,
      yl,
      w: marco ? 30 : Math.max(LARG_MIN, Math.max(e.dur, 1) * pxDia - RESPIRO),
      h: faixaAlt,
    };
  }, [plano, pxDia, faixaAlt]);

  // Começou um gesto: apaga o foco de hover, senão o balão arrastado ficaria
  // esmaecido junto com os outros.
  useLayoutEffect(() => { if (previa) setFoco(null); }, [!!previa]);

  const cadeia = useMemo(() => (foco ? cadeiaDe(vista, foco) : null), [foco, vista]);

  // Quem decide a densidade do balão é a ALTURA da faixa: abaixo de 46 px não
  // cabem duas linhas, então título, situação e prazo vão todos na mesma linha.
  const compacto = faixaAlt < 46;
  // Entre 46 e 58 px ainda cabem duas linhas, mas não três: o título vai para
  // uma linha só e o rodapé (situação e prazo) continua.
  const media = !compacto && faixaAlt < 58;
  const cols = blocos(zoom, idioma);
  const carga = useMemo(() => cargaPorMes(vista), [vista]);
  const hoje = hojeDia();

  return (
    <div className="cr-quadro" ref={rolo}>
      <div
        className={'cr-tela'
          + (previa ? (previa.modo === 'elo' ? ' gesto-elo' : ' gesto') : '')
          + (cadeia ? ' tem-foco' : '')}
        style={{ '--lado': LADO + 'px', width: '100%' }}
      >
        {/* cabeçalho: meses, trimestres ou semestres */}
        <div className="cr-cab" style={{ height: CAB + 'px' }}>
          <div className="cr-cab-lado">
            <span>{t('cr.trilha')}</span>
          </div>
          <div className="cr-cab-tempo">
            {cols.map((c) => (
              <div
                key={c.i}
                className={'cr-cab-col' + (c.mostrarAno ? ' ano' : '')}
                style={{ left: c.inicio * pxDia + 'px', width: c.dias * pxDia + 'px' }}
              >
                <b>{c.texto}</b>
                {c.mostrarAno && <i>{c.ano}</i>}
              </div>
            ))}
          </div>
        </div>

        {/* trilhas */}
        <div className="cr-corpo">
          {trilhas.map((tr) => {
            const info = plano.mapa[tr.id];
            const alvoArrasto = previa && previa.modo === 'mover' && previa.trilha === tr.id;
            return (
              <div
                key={tr.id}
                className={'cr-trilha' + (alvoArrasto ? ' alvo' : '')}
                style={{ height: info.altura + 'px' }}
                ref={(el) => { trilhasRef.current[tr.id] = el; }}
              >
                <div className="cr-trilha-lado">
                  <span className="cr-ponto" style={{ background: tr.cor }} aria-hidden="true" />
                  <span className="cr-trilha-nome">{tr.nome}</span>
                  <span className="cr-trilha-cont">{info.lista.length}</span>
                </div>
                <div className="cr-trilha-tempo">
                  {/* régua de meses ao fundo — guia visual, não trava nada */}
                  <div className="cr-grade">
                    {MESES_H.map((m) => (
                      <span
                        key={m.i}
                        className={m.mes === 0 ? 'ano' : ''}
                        style={{ left: m.inicio * pxDia + 'px' }}
                      />
                    ))}
                  </div>
                  {info.lista.map((e) => {
                    const p = posicao(e);
                    const mexendo = previa && previa.id === e.id && previa.modo !== 'elo';
                    const apagado = cadeia && !cadeia.has(e.id);
                    const marco = e.dur === 0;
                    const atrasada = e.situacao !== 'concluida' && diaFim(e.inicio, e.dur) < hoje;
                    const estilo = {
                      left: p.x + 'px',
                      top: p.yl + 'px',
                      width: p.w + 'px',
                      height: p.h + 'px',
                      '--c': COR_SITUACAO[e.situacao],
                      '--ct': tr.cor,
                    };
                    if (mexendo) {
                      // Horizontal já vem do `left` em dias (menos de meio dia por
                      // pixel): nada de translateX, senão o cartão descolaria.
                      estilo.transform = `translateY(${previa.py}px)`;
                    }
                    return (
                      <div
                        key={e.id}
                        data-entrega={e.id}
                        className={
                          'cr-balao'
                          + (marco ? ' marco' : '')
                          + (compacto ? ' compacta' : '')
                          + (media ? ' media' : '')
                          + (mexendo ? ' mexendo' : '')
                          + (selecionado === e.id ? ' sel' : '')
                          + (critico.has(e.id) ? ' critica' : '')
                          + (atrasada ? ' atrasada' : '')
                          + (apagado ? ' apagado' : '')
                          + (previa && previa.modo === 'elo' && previa.alvo === e.id ? ' alvo-elo' : '')
                        }
                        style={estilo}
                        role="button"
                        tabIndex={0}
                        aria-label={e.titulo + ' — ' + periodo(e.inicio, e.dur, idioma)}
                        title={e.titulo + '\n' + periodo(e.inicio, e.dur, idioma) + ' · ' + t('cr.' + e.situacao)
                          + (e.responsavel ? ' · ' + e.responsavel : '')}
                        onPointerDown={(ev) => iniciar(ev, e, 'mover')}
                        onClick={() => { if (!arrastou.current) onSelecionar(e.id); }}
                        onKeyDown={(ev) => {
                          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onSelecionar(e.id); }
                        }}
                        onMouseEnter={() => { if (!previa) setFoco(e.id); }}
                        onMouseLeave={() => { if (!previa) setFoco(null); }}
                      >
                        {mexendo && (
                          <span className="cr-datas">{periodo(e.inicio, e.dur, idioma)}</span>
                        )}
                        {marco ? (
                          <>
                            <span className="cr-diamante" aria-hidden="true" />
                            <span className="cr-marco-rotulo">{e.titulo}</span>
                          </>
                        ) : (
                          <>
                            <span
                              className="cr-punho esq"
                              title={t('cr.mudarInicio')}
                              onPointerDown={(ev) => iniciar(ev, e, 'esq')}
                            />
                            <div className="cr-balao-corpo">
                              <div className="cr-balao-topo">
                                <span className="cr-balao-titulo">{e.titulo}</span>
                                {compacto ? (
                                  <Situacao s={e.situacao} compacto />
                                ) : (
                                  <span className="cr-avatar" title={e.responsavel}>{iniciais(e.responsavel)}</span>
                                )}
                              </div>
                              {!compacto && (
                                <div className="cr-balao-pe">
                                  <Situacao s={e.situacao} compacto={p.w < 190} />
                                  <span className="cr-balao-prazo">
                                    {p.w < 235
                                      ? Math.max(e.dur, 1) + 'd'
                                      : periodo(e.inicio, e.dur, idioma)}
                                  </span>
                                </div>
                              )}
                              <span className="cr-regua" aria-hidden="true">
                                <span style={{ width: (e.progresso || 0) + '%' }} />
                              </span>
                            </div>
                            <span
                              className="cr-punho dir"
                              title={t('cr.mudarFim')}
                              onPointerDown={(ev) => iniciar(ev, e, 'dir')}
                            />
                            <span
                              className="cr-elo-punho"
                              title={t('cr.ligarDica')}
                              onPointerDown={(ev) => iniciar(ev, e, 'elo')}
                              aria-hidden="true"
                            />
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Dependências em duas camadas: as ligações já existentes passam ATRÁS
            dos balões (a tela fica limpa) e a ligação em nascimento vem por
            cima de tudo, para o usuário ver a linha seguindo o cursor. */}
        {[false, true].map((topo) => (
          <div
            key={topo ? 'topo' : 'fundo'}
            className={'cr-camada-elos' + (topo ? ' topo' : '')}
            style={{ top: CAB + 'px', left: LADO + 'px', width: larguraTempo + 'px', height: plano.altura + 'px' }}
          >
            <Elos
              entregas={vista}
              posicao={posicao}
              largura={larguraTempo}
              altura={plano.altura}
              previa={topo ? previa : null}
              critico={critico}
              mostrar={topo ? false : mostrarDeps}
              idioma={idioma}
            />
          </div>
        ))}

        {/* linha de hoje */}
        {hoje >= 0 && hoje < N_DIAS && (
          <div
            className="cr-hoje"
            style={{
              left: LADO + hoje * pxDia + 'px',
              top: CAB - 8 + 'px',
              height: plano.altura + 8 + (mostrarCarga ? ALT_CARGA : 0) + 'px',
            }}
          >
            <span className="cr-hoje-tag">{t('cr.hoje')}</span>
          </div>
        )}

        {/* faixa de carga, mês a mês */}
        {mostrarCarga && (
          <div className="cr-carga" style={{ height: ALT_CARGA + 'px' }}>
            <div className="cr-carga-lado">
              <span>{t('cr.carga')}</span>
              <small>
                {t('cr.lotacao')}
                {': '}
                {LOTACAO}
              </small>
            </div>
            <div className="cr-carga-tempo">
              {carga.map((v, i) => {
                const m = MESES_H[i];
                const taxa = LOTACAO ? v / LOTACAO : 0;
                const nivel = taxa > 1 ? 'alta' : taxa > 0.8 ? 'cheia' : v ? 'ok' : 'vazia';
                const larg = m.dias * pxDia;
                return (
                  <div
                    key={i}
                    className={'cr-carga-col ' + nivel}
                    style={{ left: m.inicio * pxDia + 'px', width: larg + 'px' }}
                    title={mesCompleto(i, idioma) + ': ' + v + ' ' + t('cr.pessoas')}
                  >
                    <span className="cr-carga-barra" style={{ height: Math.min(100, taxa * 100) + '%' }} />
                    {larg >= 60 && <b>{v || ''}</b>}
                    {larg >= 60 && <i>{rotuloMes(i, idioma)}</i>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
