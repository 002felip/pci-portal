/* Util — escala de tempo, formatação e cores.
   O cronograma trabalha em MÊS ABSOLUTO (ano*12 + mês, mês 0..11): somar e
   comparar datas fica em inteiro, sem fuso horário e sem Date no meio do laço
   de arrasto. A tela converte para rótulo só na hora de desenhar. */

export const MES_BASE = 2026 * 12; // janeiro de 2026
export const N_MESES = 24; // horizonte do mockup: 2026 e 2027

export const SITUACOES = ['planejada', 'andamento', 'risco', 'concluida'];

// Cor de cada situação sai de token do Portal (nada de hex solto na tela).
export const COR_SITUACAO = {
  planejada: 'var(--neutro)',
  andamento: 'var(--vbm-blue)',
  risco: 'var(--alerta)',
  concluida: 'var(--ok)',
};

export const hoje = () => {
  const d = new Date();
  return { mes: d.getFullYear() * 12 + d.getMonth() - MES_BASE, fracao: (d.getDate() - 1) / 30 };
};

export const limitar = (v, min, max) => Math.max(min, Math.min(max, v));

// Rótulos de mês/trimestre no idioma do Setup Dashboards.
const MESES = {
  'pt-BR': ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

export function rotuloMes(i, idioma) {
  const abs = MES_BASE + i;
  const lista = MESES[idioma === 'en' ? 'en' : 'pt-BR'];
  return lista[((abs % 12) + 12) % 12];
}

export const anoDoMes = (i) => Math.floor((MES_BASE + i) / 12);

export function mesCompleto(i, idioma) {
  return rotuloMes(i, idioma) + '/' + String(anoDoMes(i)).slice(2);
}

export function periodo(inicio, dur, idioma) {
  if (dur <= 0) return mesCompleto(inicio, idioma);
  return mesCompleto(inicio, idioma) + ' – ' + mesCompleto(inicio + dur - 1, idioma);
}

// Colunas do cabeçalho conforme o zoom: um bloco por mês, trimestre ou semestre.
export function colunas(zoom, idioma) {
  const passo = zoom === 'mes' ? 1 : zoom === 'trim' ? 3 : 6;
  const saida = [];
  for (let i = 0; i < N_MESES; i += passo) {
    const ano = anoDoMes(i);
    let texto;
    if (passo === 1) texto = rotuloMes(i, idioma);
    else if (passo === 3) texto = 'Q' + (Math.floor((((MES_BASE + i) % 12) + 12) % 12 / 3) + 1);
    else texto = (((MES_BASE + i) % 12) < 6 ? 'S1' : 'S2');
    const primeiraDoAno = ((MES_BASE + i) % 12) === 0 || i === 0;
    saida.push({ i, passo, texto, ano, mostrarAno: passo === 1 ? primeiraDoAno : true });
  }
  return saida;
}

export const LARG_MES = { mes: 92, trim: 38, sem: 22 };

export const iniciais = (nome) =>
  String(nome || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

export const fmt = (n, casas = 0) =>
  window.VBMSetup && window.VBMSetup.fmt ? window.VBMSetup.fmt(n, casas) : String(n);

export const novoId = (prefixo) => prefixo + '-' + Math.random().toString(36).slice(2, 8);

/* Distribui as entregas de uma trilha em faixas (linhas) para nenhuma se
   sobrepor: a primeira faixa livre a partir do mês de início recebe a entrega. */
export function faixas(lista) {
  const ordenadas = [...lista].sort((a, b) => a.inicio - b.inicio || a.titulo.localeCompare(b.titulo));
  const fim = []; // último mês ocupado em cada faixa
  const mapa = new Map();
  ordenadas.forEach((e) => {
    // O marco é uma data só, mas o rótulo dele avança uns dois meses à direita:
    // reservar essa largura evita que o texto caia por cima da entrega seguinte.
    const largura = e.dur === 0 ? 3 : Math.max(1, e.dur);
    let f = 0;
    while (f < fim.length && fim[f] > e.inicio) f += 1;
    fim[f] = e.inicio + largura;
    mapa.set(e.id, f);
  });
  return { faixaDe: mapa, total: Math.max(1, fim.length) };
}
