/* Util — escala de tempo em DIAS, formatação e cores.

   O cronograma trabalha em DIA ABSOLUTO (dias inteiros desde 01/01/2026):
   somar e comparar prazos no meio do arrasto fica em inteiro, sem fuso
   horário e sem Date dentro do laço. Uma entrega pode começar no meio de um
   mês e terminar no fim de outro — o mês é só a régua desenhada ao fundo,
   não trava nada. */

export const DIA = 86400000;
export const BASE = Date.UTC(2026, 0, 1);
export const N_DIAS = Math.round((Date.UTC(2028, 0, 1) - BASE) / DIA); // 2026 + 2027
export const N_MESES = 24;

export const SITUACOES = ['planejada', 'andamento', 'risco', 'concluida'];

// Cor de cada situação sai de token do Portal (nada de hex solto na tela).
export const COR_SITUACAO = {
  planejada: 'var(--neutro)',
  andamento: 'var(--vbm-blue)',
  risco: 'var(--alerta)',
  concluida: 'var(--ok)',
};

export const limitar = (v, min, max) => Math.max(min, Math.min(max, v));

export const emData = (d) => new Date(BASE + d * DIA);
export const emDia = (iso) =>
  Math.round((Date.parse(iso.length === 10 ? iso + 'T00:00:00Z' : iso) - BASE) / DIA);

export const hojeDia = () => {
  const n = new Date();
  return Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - BASE) / DIA);
};

const MESES = {
  'pt-BR': ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const lista = (idioma) => MESES[idioma === 'en' ? 'en' : 'pt-BR'];

// 14/mar · 14/mar/27 · Mar 14 · Mar 14, 2027
export function rotuloDia(d, idioma, comAno) {
  const dt = emData(limitar(Math.round(d), 0, N_DIAS - 1));
  const mes = lista(idioma)[dt.getUTCMonth()];
  const dia = String(dt.getUTCDate()).padStart(2, '0');
  if (idioma === 'en') return mes + ' ' + dia + (comAno ? ', ' + dt.getUTCFullYear() : '');
  return dia + '/' + mes + (comAno ? '/' + String(dt.getUTCFullYear()).slice(2) : '');
}

// O fim é o último dia da entrega (inclusivo): início + duração − 1.
export const diaFim = (inicio, dur) => inicio + Math.max(dur, 1) - 1;

export function periodo(inicio, dur, idioma) {
  if (dur <= 0) return rotuloDia(inicio, idioma, true);
  return rotuloDia(inicio, idioma, true) + ' – ' + rotuloDia(diaFim(inicio, dur), idioma, true);
}

// Para os campos <input type="date"> da gaveta.
export const paraISO = (d) => emData(limitar(Math.round(d), 0, N_DIAS - 1)).toISOString().slice(0, 10);
export const deISO = (iso) => emDia(iso);

// Os 24 meses do horizonte, com o dia em que cada um começa e quantos dias tem.
export const MESES_H = (() => {
  const saida = [];
  for (let m = 0; m < N_MESES; m += 1) {
    const ano = 2026 + Math.floor(m / 12);
    const mes = m % 12;
    const inicio = Math.round((Date.UTC(ano, mes, 1) - BASE) / DIA);
    const fim = Math.round((Date.UTC(ano, mes + 1, 1) - BASE) / DIA);
    saida.push({ i: m, ano, mes, inicio, dias: fim - inicio });
  }
  return saida;
})();

export const rotuloMes = (m, idioma) => lista(idioma)[MESES_H[m].mes];
export const mesCompleto = (m, idioma) =>
  rotuloMes(m, idioma) + '/' + String(MESES_H[m].ano).slice(2);

// Blocos do cabeçalho conforme a escala escolhida (mês, trimestre ou semestre).
export function blocos(zoom, idioma) {
  const passo = zoom === 'mes' ? 1 : zoom === 'trim' ? 3 : 6;
  const saida = [];
  for (let m = 0; m < N_MESES; m += passo) {
    const a = MESES_H[m];
    const z = MESES_H[Math.min(m + passo - 1, N_MESES - 1)];
    let texto;
    if (passo === 1) texto = lista(idioma)[a.mes];
    else if (passo === 3) texto = 'Q' + (Math.floor(a.mes / 3) + 1);
    else texto = a.mes < 6 ? 'S1' : 'S2';
    saida.push({
      i: m,
      inicio: a.inicio,
      dias: z.inicio + z.dias - a.inicio,
      texto,
      ano: a.ano,
      mostrarAno: passo === 1 ? a.mes === 0 || m === 0 : true,
    });
  }
  return saida;
}

export const iniciais = (nome) =>
  String(nome || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

export const novoId = (prefixo) => prefixo + '-' + Math.random().toString(36).slice(2, 8);

/* Distribui as entregas de uma trilha em faixas (linhas) para nenhuma se
   sobrepor. `gap` é o respiro entre duas entregas e `marco` é a largura que o
   rótulo de um marco ocupa à direita do losango — ambos em DIAS, calculados
   pela tela a partir da escala em pixels. */
export function faixas(itens, { gap = 0, marco = 0 } = {}) {
  const ordenadas = [...itens].sort((a, b) => a.inicio - b.inicio || a.titulo.localeCompare(b.titulo));
  const fim = []; // último dia ocupado em cada faixa
  const mapa = new Map();
  ordenadas.forEach((e) => {
    const largura = e.dur === 0 ? marco : Math.max(e.dur, 1) + gap;
    let f = 0;
    while (f < fim.length && fim[f] > e.inicio) f += 1;
    fim[f] = e.inicio + largura;
    mapa.set(e.id, f);
  });
  return { faixaDe: mapa, total: Math.max(1, fim.length) };
}
