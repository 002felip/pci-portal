/* Gaveta de edição — abre à direita com os dados da entrega selecionada.
   Campos de texto gravam ao sair do campo; listas e botões gravam na hora.
   É também o caminho de teclado para tudo que o arrasto faz com o mouse. */

import { useEffect, useRef, useState } from 'react';
import { BUS, RESPONSAVEIS } from './dados.js';
import { N_DIAS, SITUACOES, deISO, diaFim, limitar, paraISO } from './util.js';
import { t, useAmbiente } from './i18n.js';

export default function Gaveta({ entrega, entregas, trilhas, aplicar, aoFechar }) {
  const { idioma } = useAmbiente();
  const [form, setForm] = useState(entrega);
  const primeiro = useRef(null);

  useEffect(() => { setForm(entrega); }, [entrega]);
  useEffect(() => {
    const esc = (ev) => { if (ev.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aoFechar]);

  if (!entrega) return null;

  const gravar = (extra) => aplicar({ tipo: 'editar', id: entrega.id, campos: { ...form, ...extra } });
  const mudar = (campo, valor, jaGravar) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    if (jaGravar) gravar({ [campo]: valor });
  };

  const porId = new Map(entregas.map((e) => [e.id, e]));
  const candidatas = entregas.filter(
    (e) => e.id !== entrega.id && !entrega.deps.includes(e.id),
  );

  return (
    <aside className="cr-gaveta" role="dialog" aria-label={t('cr.editar')}>
      <header className="cr-gaveta-cab">
        <div>
          <span className="cr-gaveta-rotulo">{t('cr.editar')}</span>
          <h3>{form.titulo || '—'}</h3>
        </div>
        <button type="button" className="cr-x" onClick={aoFechar} aria-label={t('cr.fechar')}>
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </header>

      <div className="cr-gaveta-corpo">
        <label className="cr-campo">
          <span>{t('cr.roadmap')}</span>
          <input
            ref={primeiro}
            type="text"
            value={form.titulo}
            maxLength={120}
            onChange={(ev) => mudar('titulo', ev.target.value)}
            onBlur={() => gravar()}
          />
        </label>

        <div className="cr-campo">
          <span>{t('cr.situacao')}</span>
          <div className="dsc-seg" role="group" aria-label={t('cr.situacao')}>
            {SITUACOES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={form.situacao === s}
                onClick={() => mudar('situacao', s, true)}
              >
                {t('cr.' + s)}
              </button>
            ))}
          </div>
        </div>

        <div className="cr-dupla">
          <label className="cr-campo">
            <span>{t('cr.trilha')}</span>
            <select value={form.trilha} onChange={(ev) => mudar('trilha', ev.target.value, true)}>
              {trilhas.map((tr) => <option key={tr.id} value={tr.id}>{tr.nome}</option>)}
            </select>
          </label>
          <label className="cr-campo">
            <span>{t('cr.bu')}</span>
            <select value={form.bu} onChange={(ev) => mudar('bu', ev.target.value, true)}>
              <option value="">—</option>
              {BUS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>
        </div>

        <label className="cr-campo">
          <span>{t('cr.responsavel')}</span>
          <input
            type="text"
            list="cr-responsaveis"
            value={form.responsavel}
            onChange={(ev) => mudar('responsavel', ev.target.value)}
            onBlur={() => gravar()}
          />
          <datalist id="cr-responsaveis">
            {RESPONSAVEIS.map((r) => <option key={r} value={r} />)}
          </datalist>
        </label>

        <div className="cr-dupla">
          <label className="cr-campo">
            <span>{t('cr.inicio')}</span>
            <input
              type="date"
              value={paraISO(form.inicio)}
              min={paraISO(0)}
              max={paraISO(N_DIAS - 1)}
              onChange={(ev) => {
                if (!ev.target.value) return;
                // Mover o início leva o fim junto: a duração não muda.
                const novoInicio = limitar(deISO(ev.target.value), 0, N_DIAS - Math.max(form.dur, 1));
                setForm((f) => ({ ...f, inicio: novoInicio }));
                gravar({ inicio: novoInicio });
              }}
            />
          </label>
          <label className="cr-campo">
            <span>{t('cr.fim')}</span>
            <input
              type="date"
              disabled={form.marco}
              value={form.marco ? paraISO(form.inicio) : paraISO(diaFim(form.inicio, form.dur))}
              min={paraISO(form.inicio)}
              max={paraISO(N_DIAS - 1)}
              onChange={(ev) => {
                if (!ev.target.value) return;
                // Mudar só o fim muda só a duração — o início fica onde está.
                const fim = limitar(deISO(ev.target.value), form.inicio, N_DIAS - 1);
                const dur = fim - form.inicio + 1;
                setForm((f) => ({ ...f, dur }));
                gravar({ dur });
              }}
            />
          </label>
        </div>
        <p className="cr-vazio-txt">
          {form.marco ? t('cr.marco') : Math.max(form.dur, 1) + ' ' + t('cr.dias')}
        </p>

        <label className="cr-marca">
          <input
            type="checkbox"
            checked={!!form.marco}
            onChange={(ev) => mudar('marco', ev.target.checked, true)}
          />
          <span>{t('cr.marco')}</span>
        </label>

        <label className="cr-campo">
          <span>
            {t('cr.progresso')}
            <b>{(form.progresso || 0) + '%'}</b>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={form.progresso || 0}
            onChange={(ev) => mudar('progresso', Number(ev.target.value))}
            onMouseUp={() => gravar()}
            onKeyUp={() => gravar()}
            onTouchEnd={() => gravar()}
          />
        </label>

        <label className="cr-campo">
          <span>{t('cr.esforco')}</span>
          <input
            type="number"
            min="0"
            max="40"
            value={form.esforco || 0}
            onChange={(ev) => mudar('esforco', Number(ev.target.value))}
            onBlur={() => gravar()}
          />
        </label>

        <div className="cr-campo">
          <span>{t('cr.antecessoras')}</span>
          {entrega.deps.length === 0 && <p className="cr-vazio-txt">{t('cr.semAntecessora')}</p>}
          <ul className="cr-deps">
            {entrega.deps.map((d) => (
              <li key={d}>
                <span>{porId.get(d) ? porId.get(d).titulo : d}</span>
                <button
                  type="button"
                  onClick={() => aplicar({ tipo: 'desligar', de: d, para: entrega.id })}
                  aria-label={t('cr.excluir')}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <select
            value=""
            onChange={(ev) => {
              if (ev.target.value) aplicar({ tipo: 'ligar', de: ev.target.value, para: entrega.id });
            }}
          >
            <option value="">+ {t('cr.antecessoras')}</option>
            {candidatas.map((e) => <option key={e.id} value={e.id}>{e.titulo}</option>)}
          </select>
        </div>

        <label className="cr-campo">
          <span>{t('cr.nota')}</span>
          <textarea
            rows={3}
            maxLength={400}
            value={form.nota || ''}
            onChange={(ev) => mudar('nota', ev.target.value)}
            onBlur={() => gravar()}
          />
        </label>
      </div>

      <footer className="cr-gaveta-pe">
        <button type="button" className="cr-btn primario" onClick={() => gravar()}>{t('cr.salvar')}</button>
        <button
          type="button"
          className="cr-btn perigo"
          onClick={() => { aplicar({ tipo: 'excluir', id: entrega.id }); aoFechar(); }}
        >
          {t('cr.excluir')}
        </button>
      </footer>
    </aside>
  );
}
