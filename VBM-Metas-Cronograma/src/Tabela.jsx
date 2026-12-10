/* Tabela — a mesma lista em formato de planilha, para conferir e ordenar.
   Serve também como caminho acessível: quem não arrasta edita pelos campos. */

import { useMemo, useState } from 'react';
import { COR_SITUACAO, diaFim, hojeDia, periodo, rotuloDia } from './util.js';
import { t, useAmbiente } from './i18n.js';

const COLUNAS = [
  { chave: 'titulo', rotulo: 'cr.roadmap' },
  { chave: 'trilha', rotulo: 'cr.trilha' },
  { chave: 'bu', rotulo: 'cr.bu' },
  { chave: 'responsavel', rotulo: 'cr.responsavel' },
  { chave: 'inicio', rotulo: 'cr.inicio' },
  { chave: 'fim', rotulo: 'cr.fim' },
  { chave: 'situacao', rotulo: 'cr.situacao' },
  { chave: 'progresso', rotulo: 'cr.progresso' },
];

export default function Tabela({ entregas, trilhas, selecionado, onSelecionar }) {
  const { idioma } = useAmbiente();
  const [ordem, setOrdem] = useState({ chave: 'inicio', asc: true });
  const nomeTrilha = useMemo(
    () => Object.fromEntries(trilhas.map((x) => [x.id, x.nome])),
    [trilhas],
  );
  const hoje = hojeDia();

  const lista = useMemo(() => {
    const dir = ordem.asc ? 1 : -1;
    return [...entregas].sort((a, b) => {
      const valor = (x) => {
        if (ordem.chave === 'trilha') return nomeTrilha[x.trilha];
        if (ordem.chave === 'fim') return diaFim(x.inicio, x.dur);
        return x[ordem.chave];
      };
      const va = valor(a);
      const vb = valor(b);
      if (typeof va === 'number') return (va - vb) * dir;
      return String(va || '').localeCompare(String(vb || '')) * dir;
    });
  }, [entregas, ordem, nomeTrilha]);

  return (
    <div className="cr-tabela-caixa">
      <table className="cr-tabela">
        <thead>
          <tr>
            {COLUNAS.map((c) => (
              <th key={c.chave} aria-sort={ordem.chave === c.chave ? (ordem.asc ? 'ascending' : 'descending') : 'none'}>
                <button
                  type="button"
                  onClick={() => setOrdem((o) => ({ chave: c.chave, asc: o.chave === c.chave ? !o.asc : true }))}
                >
                  {t(c.rotulo)}
                  {ordem.chave === c.chave && <span aria-hidden="true">{ordem.asc ? ' ↑' : ' ↓'}</span>}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lista.map((e) => {
            const atrasada = e.situacao !== 'concluida' && diaFim(e.inicio, e.dur) < hoje;
            return (
              <tr
                key={e.id}
                className={selecionado === e.id ? 'sel' : ''}
                onClick={() => onSelecionar(e.id)}
                tabIndex={0}
                onKeyDown={(ev) => { if (ev.key === 'Enter') onSelecionar(e.id); }}
              >
                <td>
                  <b>{e.titulo}</b>
                  {e.marco && <span className="cr-pill">◆</span>}
                  {atrasada && <em className="cr-tag-atraso">{t('cr.atrasada')}</em>}
                </td>
                <td>{nomeTrilha[e.trilha]}</td>
                <td>{e.bu}</td>
                <td>{e.responsavel}</td>
                <td className="num">{rotuloDia(e.inicio, idioma, true)}</td>
                <td className="num">{e.dur === 0 ? '—' : rotuloDia(diaFim(e.inicio, e.dur), idioma, true)}</td>
                <td>
                  <span className="cr-sit s-tabela" style={{ '--c': COR_SITUACAO[e.situacao] }}>
                    <i aria-hidden="true" />
                    {t('cr.' + e.situacao)}
                  </span>
                </td>
                <td className="num">
                  <span className="cr-regua tabela" aria-hidden="true">
                    <span style={{ width: (e.progresso || 0) + '%' }} />
                  </span>
                  {(e.progresso || 0) + '%'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
