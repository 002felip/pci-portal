/* Roadmap — balões de entrega por trilha, com arrasto, ligações e carga.
   A geometria é calculada (não medida): cada trilha tem altura conhecida a
   partir das faixas das suas entregas, então o SVG das dependências cai no
   lugar certo sem ler o DOM. */

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { COR_SITUACAO, N_MESES, colunas, faixas, hoje, iniciais, mesCompleto, periodo, rotuloMes, anoDoMes } from './util.js';
import { cadeiaDe, cargaPorMes, LOTACAO } from './estado.js';
import { useArrasto, comPrevia } from './useArrasto.js';
import { t, useAmbiente } from './i18n.js';

const LADO = 210;
const CAB = 46;
const PAD = 12;
const GAP = 8;
const ALT_CARGA = 54;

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
          de: d,
          para: e.id,
          critica: critico.has(d) && critico.has(e.id),
          tensa: x2 < x1 - 2,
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
  entregas, trilhas, larguraMes, compacto, aplicar, selecionado, onSelecionar,
  mostrarDeps, mostrarCarga, critico, zoom,
}) {
  const { idioma } = useAmbiente();
  const faixaAlt = compacto ? 34 : 58;
  const trilhasRef = useRef({});
  const rolo = useRef(null);
  const [foco, setFoco] = useState(null);

  const trilhaEm = useCallback((clientY) => {
    const mapa = trilhasRef.current;
    const achou = Object.keys(mapa).find((id) => {
      const el = mapa[id];
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return clientY >= r.top && clientY <= r.bottom;
    });
    return achou || null;
  }, []);

  const { previa, iniciar, arrastou } = useArrasto({ larguraMes, trilhaEm, aplicar });
  const vista = entregas.map((e) => comPrevia(e, previa));

  // Geometria: faixas por trilha e topo acumulado.
  const plano = useMemo(() => {
    let topo = 0;
    const mapa = {};
    trilhas.forEach((tr) => {
      const lista = vista.filter((e) => e.trilha === tr.id);
      const { faixaDe, total } = faixas(lista);
      const altura = PAD * 2 + total * faixaAlt + Math.max(0, total - 1) * GAP;
      mapa[tr.id] = { topo, altura, faixaDe, total, lista };
      topo += altura;
    });
    return { mapa, altura: topo };
  }, [vista, trilhas, faixaAlt]);

  const posicao = useCallback((e) => {
    if (!e || !e.id) return null;
    const tr = plano.mapa[e.trilha];
    if (!tr) return null;
    const f = tr.faixaDe.get(e.id) || 0;
    const marco = e.dur === 0;
    const yl = PAD + f * (faixaAlt + GAP);
    return {
      x: e.inicio * larguraMes + (marco ? larguraMes / 2 - 15 : 3),
      y: tr.topo + yl,
      yl,
      w: marco ? 30 : Math.max(44, Math.max(e.dur, 1) * larguraMes - 6),
      h: faixaAlt,
    };
  }, [plano, larguraMes, faixaAlt]);

  // Começou um gesto: apaga o foco de hover, senão o balão arrastado ficaria
  // esmaecido junto com os outros.
  useLayoutEffect(() => { if (previa) setFoco(null); }, [!!previa]);

  const cadeia = useMemo(
    () => (foco ? cadeiaDe(vista, foco) : null),
    [foco, vista],
  );

  const cols = colunas(zoom, idioma);
  const carga = useMemo(() => cargaPorMes(vista), [vista]);
  const marcoHoje = hoje();
  const larguraTempo = N_MESES * larguraMes;

  // Centraliza o mês corrente na primeira pintura.
  useLayoutEffect(() => {
    if (!rolo.current) return;
    rolo.current.scrollLeft = Math.max(0, marcoHoje.mes * larguraMes - rolo.current.clientWidth / 2 + LADO / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [larguraMes]);

  return (
    <div className="cr-quadro" ref={rolo}>
      <div
        className={'cr-tela'
          + (previa ? (previa.modo === 'elo' ? ' gesto-elo' : ' gesto') : '')
          + (cadeia ? ' tem-foco' : '')}
        style={{ '--larg': larguraMes + 'px', '--lado': LADO + 'px', width: LADO + larguraTempo + 'px' }}
      >
        {/* cabeçalho de meses */}
        <div className="cr-cab" style={{ height: CAB + 'px' }}>
          <div className="cr-cab-lado">
            <span>{t('cr.trilha')}</span>
          </div>
          <div className="cr-cab-tempo">
            {cols.map((c) => (
              <div
                key={c.i}
                className={'cr-cab-col' + (c.mostrarAno ? ' ano' : '')}
                style={{ left: c.i * larguraMes + 'px', width: c.passo * larguraMes + 'px' }}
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
                  <div className="cr-grade" style={{ '--n': N_MESES }}>
                    {Array.from({ length: N_MESES }, (_, i) => (
                      <span key={i} className={anoDoMes(i) !== anoDoMes(i - 1) && i > 0 ? 'ano' : ''} />
                    ))}
                  </div>
                  {info.lista.map((e) => {
                    const p = posicao(e);
                    const mexendo = previa && previa.id === e.id && previa.modo !== 'elo';
                    const apagado = cadeia && !cadeia.has(e.id);
                    const marco = e.dur === 0;
                    const atrasada = e.situacao !== 'concluida' && e.inicio + Math.max(e.dur, 1) <= marcoHoje.mes;
                    const estilo = {
                      left: p.x + 'px',
                      top: p.yl + 'px',
                      width: p.w + 'px',
                      height: p.h + 'px',
                      '--c': COR_SITUACAO[e.situacao],
                      '--ct': tr.cor,
                    };
                    if (mexendo) {
                      estilo.transform = `translate(${previa.px}px, ${previa.py}px)`;
                    }
                    return (
                      <div
                        key={e.id}
                        data-entrega={e.id}
                        className={
                          'cr-balao'
                          + (marco ? ' marco' : '')
                          + (compacto ? ' compacta' : '')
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
                        {marco ? (
                          <>
                            <span className="cr-diamante" aria-hidden="true" />
                            <span className="cr-marco-rotulo">{e.titulo}</span>
                          </>
                        ) : (
                          <>
                            <span
                              className="cr-punho esq"
                              onPointerDown={(ev) => iniciar(ev, e, 'esq')}
                              aria-hidden="true"
                            />
                            <div className="cr-balao-corpo">
                              <div className="cr-balao-topo">
                                <span className="cr-balao-titulo">{e.titulo}</span>
                                {!compacto && (
                                  <span className="cr-avatar" title={e.responsavel}>{iniciais(e.responsavel)}</span>
                                )}
                              </div>
                              {!compacto && (
                                <div className="cr-balao-pe">
                                  <Situacao s={e.situacao} compacto={p.w < 170} />
                                  <span className="cr-balao-prazo">
                                    {Math.max(e.dur, 1)}
                                    {t('cr.mesesAbrev')}
                                  </span>
                                </div>
                              )}
                              <span className="cr-regua" aria-hidden="true">
                                <span style={{ width: (e.progresso || 0) + '%' }} />
                              </span>
                            </div>
                            <span
                              className="cr-punho dir"
                              onPointerDown={(ev) => iniciar(ev, e, 'dir')}
                              aria-hidden="true"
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
                  {/* fantasma: onde a entrega vai encaixar */}
                  {previa && previa.modo !== 'elo' && previa.trilha === tr.id && (() => {
                    const alvo = vista.find((e) => e.id === previa.id);
                    if (!alvo) return null;
                    const p = posicao(alvo);
                    return (
                      <div
                        className="cr-fantasma"
                        style={{ left: p.x + 'px', top: p.yl + 'px', width: p.w + 'px', height: p.h + 'px' }}
                      >
                        <span>{periodo(previa.inicio, previa.dur, idioma)}</span>
                      </div>
                    );
                  })()}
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
        {marcoHoje.mes >= 0 && marcoHoje.mes < N_MESES && (
          <div
            className="cr-hoje"
            style={{
              left: LADO + (marcoHoje.mes + marcoHoje.fracao) * larguraMes + 'px',
              top: CAB - 8 + 'px',
              height: plano.altura + 8 + (mostrarCarga ? ALT_CARGA : 0) + 'px',
            }}
          >
            <span className="cr-hoje-tag">{t('cr.hoje')}</span>
          </div>
        )}

        {/* faixa de carga */}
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
                const taxa = LOTACAO ? v / LOTACAO : 0;
                const nivel = taxa > 1 ? 'alta' : taxa > 0.8 ? 'cheia' : v ? 'ok' : 'vazia';
                return (
                  <div
                    key={i}
                    className={'cr-carga-col ' + nivel}
                    style={{ left: i * larguraMes + 'px', width: larguraMes + 'px' }}
                    title={mesCompleto(i, idioma) + ': ' + v + ' ' + t('cr.pessoas')}
                  >
                    <span className="cr-carga-barra" style={{ height: Math.min(100, taxa * 100) + '%' }} />
                    {larguraMes >= 60 && <b>{v || ''}</b>}
                    {larguraMes >= 60 && <i>{rotuloMes(i, idioma)}</i>}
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
