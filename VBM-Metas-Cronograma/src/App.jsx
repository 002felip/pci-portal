/* App — título, indicadores, filtros, abas e a gaveta de edição.
   Todo o estado do cronograma vive no reducer de estado.js; aqui ficam só a
   vista escolhida, os filtros e os atalhos de teclado. */

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import Roadmap from './Roadmap.jsx';
import Gantt from './Gantt.jsx';
import Tabela from './Tabela.jsx';
import Gaveta from './Gaveta.jsx';
import { BUS } from './dados.js';
import {
  caminhoCritico, indicadores, inicial, recuperar, reducer, salvar,
} from './estado.js';
import { N_MESES, SITUACOES, hoje } from './util.js';
import { t, useAmbiente } from './i18n.js';

const ABAS = [
  { id: 'roadmap', rotulo: 'cr.roadmap' },
  { id: 'gantt', rotulo: 'cr.gantt' },
  { id: 'tabela', rotulo: 'cr.tabela' },
];

function Tile({ rotulo, valor, detalhe, tom, principal }) {
  return (
    <div className={'dsc-tile cr-tile' + (principal ? ' dsc-tile-total' : '') + (tom ? ' tom-' + tom : '')}>
      <span className="cr-tile-rotulo">{rotulo}</span>
      <strong className="cr-tile-valor">{valor}</strong>
      {detalhe && <span className="cr-tile-detalhe">{detalhe}</span>}
    </div>
  );
}

export default function App() {
  const { idioma } = useAmbiente();
  const [est, despachar] = useReducer(reducer, null, () => {
    const guardado = recuperar();
    return guardado ? { ...inicial(), ...guardado, passado: [], futuro: [] } : inicial();
  });
  const [aba, setAba] = useState('roadmap');
  const [zoom, setZoom] = useState('mes');
  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState('todas');
  const [bu, setBu] = useState('');
  const [mostrarDeps, setMostrarDeps] = useState(true);
  const [mostrarCarga, setMostrarCarga] = useState(true);
  const [selecionado, setSelecionado] = useState(null);
  const [aviso, setAviso] = useState(null);
  const relogio = useRef(0);

  useEffect(() => { salvar(est); }, [est.entregas, est.trilhas, est.auto]);

  const falar = useCallback((msg) => {
    setAviso(msg);
    clearTimeout(relogio.current);
    relogio.current = setTimeout(() => setAviso(null), 2600);
  }, []);

  // Um só ponto de entrada para as ações, para a tela avisar o que mudou.
  const aplicar = useCallback((acao) => {
    despachar(acao);
    if (acao.tipo === 'mover' || acao.tipo === 'redimensionar') falar(t('cr.movida'));
    if (acao.tipo === 'excluir') falar(t('cr.excluida'));
  }, [falar]);

  useEffect(() => {
    if (est.aviso === 'ciclo') { falar(t('cr.ciclo')); despachar({ tipo: 'limparAviso' }); }
    if (est.criada) { setSelecionado(est.criada); falar(t('cr.criadaMsg')); despachar({ tipo: 'limparAviso' }); }
  }, [est.aviso, est.criada, falar]);

  // Atalhos: setas movem, Shift+setas mudam a duração, Delete exclui.
  useEffect(() => {
    const tecla = (ev) => {
      const alvo = ev.target;
      if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return;
      const ctrl = ev.ctrlKey || ev.metaKey;
      if (ctrl && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        despachar({ tipo: ev.shiftKey ? 'refazer' : 'desfazer' });
        return;
      }
      if (ctrl && ev.key.toLowerCase() === 'y') { ev.preventDefault(); despachar({ tipo: 'refazer' }); return; }
      if (!selecionado) return;
      const e = est.entregas.find((x) => x.id === selecionado);
      if (!e) return;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        const passo = ev.key === 'ArrowRight' ? 1 : -1;
        if (ev.shiftKey) aplicar({ tipo: 'redimensionar', id: e.id, inicio: e.inicio, dur: Math.max(1, e.dur + passo) });
        else aplicar({ tipo: 'mover', id: e.id, inicio: e.inicio + passo, trilha: e.trilha });
      } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
        ev.preventDefault();
        aplicar({ tipo: 'excluir', id: e.id });
        setSelecionado(null);
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [selecionado, est.entregas, aplicar]);

  const filtradas = useMemo(() => {
    const alvo = busca.trim().toLowerCase();
    return est.entregas.filter((e) => {
      if (situacao !== 'todas' && e.situacao !== situacao) return false;
      if (bu && e.bu !== bu) return false;
      if (alvo && !(e.titulo + ' ' + e.responsavel + ' ' + e.bu).toLowerCase().includes(alvo)) return false;
      return true;
    });
  }, [est.entregas, busca, situacao, bu]);

  const critico = useMemo(() => caminhoCritico(est.entregas), [est.entregas]);
  const kpi = useMemo(() => indicadores(est.entregas, hoje().mes), [est.entregas]);
  const selecionada = est.entregas.find((e) => e.id === selecionado) || null;

  const exportar = () => {
    const blob = new Blob([JSON.stringify({ trilhas: est.trilhas, entregas: est.entregas }, null, 2)],
      { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cronograma-metas.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const criar = (marco) => despachar({
    tipo: 'criar',
    trilha: selecionada ? selecionada.trilha : est.trilhas[0].id,
    inicio: Math.max(0, Math.min(N_MESES - 3, hoje().mes)),
    dur: marco ? 0 : 3,
    marco,
    titulo: marco ? t('cr.novoMarco') : t('cr.nova'),
  });

  return (
    <div className={'cr-pagina dsc' + (selecionada ? ' com-gaveta' : '')}>
      <header className="cr-topo">
        <div className="cr-topo-txt">
          <h2 className="cr-titulo">{t('cr.titulo')}</h2>
          <p className="cr-sub">{t('cr.sub')}</p>
        </div>
        <div className="cr-acoes">
          <button type="button" className="cr-btn primario" onClick={() => criar(false)}>+ {t('cr.nova')}</button>
          <button type="button" className="cr-btn" onClick={() => criar(true)}>◆ {t('cr.novoMarco')}</button>
          <button
            type="button"
            className="cr-btn so-icone"
            title={t('cr.desfazer')}
            aria-label={t('cr.desfazer')}
            disabled={!est.passado.length}
            onClick={() => despachar({ tipo: 'desfazer' })}
          >
            ↺
          </button>
          <button
            type="button"
            className="cr-btn so-icone"
            title={t('cr.refazer')}
            aria-label={t('cr.refazer')}
            disabled={!est.futuro.length}
            onClick={() => despachar({ tipo: 'refazer' })}
          >
            ↻
          </button>
          <button type="button" className="cr-btn" onClick={exportar}>{t('cr.exportar')}</button>
          <button
            type="button"
            className="cr-btn"
            onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen();
              else document.documentElement.requestFullscreen();
            }}
          >
            {t('cr.telaCheia')}
          </button>
          <button type="button" className="cr-btn" onClick={() => window.print()}>{t('cr.imprimir')}</button>
          <button type="button" className="cr-btn" onClick={() => despachar({ tipo: 'restaurar' })}>{t('cr.restaurar')}</button>
        </div>
      </header>

      <div className="dsc-tiles cr-tiles">
        <Tile principal rotulo={t('cr.total')} valor={kpi.total} detalhe={est.trilhas.length + ' ' + t('cr.trilha').toLowerCase() + 's'} />
        <Tile rotulo={t('cr.concluidas')} valor={kpi.concluidas} tom="ok" detalhe={Math.round((kpi.concluidas / Math.max(kpi.total, 1)) * 100) + '%'} />
        <Tile rotulo={t('cr.emRisco')} valor={kpi.risco + kpi.atrasadas} tom={kpi.risco + kpi.atrasadas ? 'risco' : 'neutro'} detalhe={kpi.atrasadas + ' ' + t('cr.atrasada').toLowerCase()} />
        <Tile rotulo={t('cr.avanco')} valor={kpi.avanco + '%'} detalhe={t('cr.critico') + ': ' + critico.size} />
      </div>

      <div className="dsc-barra cr-barra">
        <div className="dsc-abas" role="tablist" aria-label={t('cr.titulo')}>
          {ABAS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              className="dsc-aba"
              aria-selected={aba === a.id}
              onClick={() => setAba(a.id)}
            >
              {t(a.rotulo)}
            </button>
          ))}
        </div>

        <label className="cr-busca">
          <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></svg>
          <input
            type="search"
            value={busca}
            placeholder={t('cr.busca')}
            aria-label={t('cr.busca')}
            onChange={(ev) => setBusca(ev.target.value)}
          />
        </label>

        <div className="dsc-seg" role="group" aria-label={t('cr.situacao')}>
          {['todas', ...SITUACOES].map((s) => (
            <button key={s} type="button" aria-pressed={situacao === s} onClick={() => setSituacao(s)}>
              {t('cr.' + (s === 'todas' ? 'todas' : s))}
            </button>
          ))}
        </div>

        <label className="cr-mini">
          <span>{t('cr.bu')}</span>
          <select value={bu} onChange={(ev) => setBu(ev.target.value)}>
            <option value="">{t('cr.todas')}</option>
            {BUS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>

        <div className="dsc-seg" role="group" aria-label={t('cr.zoom')}>
          {['mes', 'trim', 'sem'].map((z) => (
            <button key={z} type="button" aria-pressed={zoom === z} onClick={() => setZoom(z)}>{t('cr.' + z)}</button>
          ))}
        </div>

      </div>

      <section className="dsc-card cr-card">
        <div className="dsc-card-head">
          <div>
            <h3 className="dsc-card-titulo">{t('cr.' + aba)}</h3>
            <p className="dsc-card-sub">
              {filtradas.length}
              {' '}
              {t('cr.entregas')}
              {' · '}
              {t('cr.atalhos')}
            </p>
          </div>
          <div className="cr-chaves">
            <button type="button" className="cr-chave" role="switch" aria-checked={mostrarDeps} onClick={() => setMostrarDeps((v) => !v)}>
              <i aria-hidden="true" />
              {t('cr.deps')}
            </button>
            <button type="button" className="cr-chave" role="switch" aria-checked={mostrarCarga} onClick={() => setMostrarCarga((v) => !v)}>
              <i aria-hidden="true" />
              {t('cr.carga')}
            </button>
            <button type="button" className="cr-chave" role="switch" aria-checked={est.auto} onClick={() => despachar({ tipo: 'auto', valor: !est.auto })}>
              <i aria-hidden="true" />
              {t('cr.auto')}
            </button>
          </div>
        </div>

        {filtradas.length === 0 && <div className="dsc-vazio">{t('cr.vazio')}</div>}

        {filtradas.length > 0 && aba === 'roadmap' && (
          <Roadmap
            entregas={filtradas}
            trilhas={est.trilhas}
            zoom={zoom}
            aplicar={aplicar}
            selecionado={selecionado}
            onSelecionar={setSelecionado}
            mostrarDeps={mostrarDeps}
            mostrarCarga={mostrarCarga}
            critico={critico}
          />
        )}
        {filtradas.length > 0 && aba === 'gantt' && (
          <Gantt
            entregas={filtradas}
            trilhas={est.trilhas}
            zoom={zoom}
            aplicar={aplicar}
            selecionado={selecionado}
            onSelecionar={setSelecionado}
            critico={critico}
          />
        )}
        {filtradas.length > 0 && aba === 'tabela' && (
          <Tabela
            entregas={filtradas}
            trilhas={est.trilhas}
            selecionado={selecionado}
            onSelecionar={setSelecionado}
          />
        )}
      </section>

      {selecionada && (
        <Gaveta
          entrega={selecionada}
          entregas={est.entregas}
          trilhas={est.trilhas}
          aplicar={aplicar}
          aoFechar={() => setSelecionado(null)}
        />
      )}

      <div className="cr-toast" role="status" aria-live="polite">
        {aviso && <span>{aviso}</span>}
      </div>
    </div>
  );
}
