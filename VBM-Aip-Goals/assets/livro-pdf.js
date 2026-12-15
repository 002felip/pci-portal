/* Livro em PDF (Export PDF do AIP Goals): monta, só com dados já lidos pela API, o documento 16:9 para impressão —
 * capa do ciclo, uma página-resumo por BU (metas, pesos e situação) e uma página por Goal Card.
 * Só leitura: não grava nada, não cria rota nova. A função html() é pura (dados → texto) e é testada em node;
 * gerarPdf() desenha cada página (16:9) numa imagem e monta o PDF direto, sem a janela de impressão; baixar() salva o arquivo. */
(function (raiz) {
  'use strict';

  var ST = { rascunho: 'Draft', em_aprovacao: 'Pending approval', em_revisao: 'In Review', aprovado: 'Approved' };
  var CL = { rascunho: 'draft', em_aprovacao: 'pend', em_revisao: 'rev', aprovado: 'ok' };
  var TIPO = { formula: 'Formula-based', marcos: 'Milestone-based' };
  var MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var POR_PAGINA = 9; // máximo de linhas da tabela por página de resumo (mais que isso, divide em partes iguais)

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function pts(v) { var n = Math.round(Number(v) * 100) / 100; return isNaN(n) ? '—' : String(n); }
  /** "2026-12-04" → "Dec 04" (com o ano quando não é o do ciclo: "Feb 19, 2027") */
  function data(iso, ano) {
    var p = String(iso || '').slice(0, 10).split('-').map(Number);
    if (p.length < 3 || !p[0]) return '—';
    return MESES[p[1] - 1] + ' ' + String(p[2]).padStart(2, '0') + (ano && p[0] !== Number(ano) ? ', ' + p[0] : '');
  }
  /** Texto livre em parágrafos (quebras de linha preservadas, listas "1. …" ficam como o usuário escreveu) */
  function texto(v) {
    var t = String(v == null ? '' : v).trim();
    return t ? '<p class="tx">' + esc(t) + '</p>' : '<p class="vz">Not filled in</p>';
  }
  // Legenda dinâmica (D-81): com 2+ níveis de aprovação, cada nível tem cor própria (1 laranja, 2 azul, 3+ azul-escuro) e In Review fica vermelho
  var NV = [];
  function dinamica() { return NV.length > 1; }
  function cls(estado, nivelAprov) {
    if (!dinamica()) return CL[estado] || 'draft';
    if (estado === 'em_revisao') return 'revd';
    if (estado === 'em_aprovacao' && nivelAprov) {
      for (var i = 0; i < NV.length; i++) if (NV[i].no === nivelAprov.no) return i === 0 ? 'pend' : i === 1 ? 'n2' : 'n3';
    }
    return CL[estado] || 'draft';
  }
  function nomeEtapa(n, ciclo) {
    var et = ((ciclo || {}).etapas || []).filter(function (e) { return e.atividade === 'nivel' && Number(e.nivel) === n.no; })[0];
    return (et && (et.nomeEn || et.nome)) || n.nome;
  }
  function legenda(ciclo) {
    var it = function (c, t) { return '<span><i class="b-' + c + '"></i>' + esc(t) + '</span>'; };
    if (!dinamica()) return ['rascunho', 'em_aprovacao', 'em_revisao', 'aprovado'].map(function (e) { return it(CL[e], ST[e]); }).join('');
    return it('draft', ST.rascunho) + NV.map(function (n, i) { return it(i === 0 ? 'pend' : i === 1 ? 'n2' : 'n3', 'Pending · ' + nomeEtapa(n, ciclo)); }).join('') + it('revd', ST.em_revisao) + it('ok', ST.aprovado);
  }
  function situacao(m) {
    if (m.consolidado || (m.meta && m.meta.numero === 0)) return m.estado === 'aprovado' ? { c: 'ok', t: ST.aprovado } : null;
    if (m.semAlteracao) return { c: 'draft', t: ST.rascunho };
    var t = ST[m.estado] || ''; if (m.estado === 'em_aprovacao' && m.nivelAprov && m.nivelAprov.nome) t += ' · ' + m.nivelAprov.nome;
    return { c: cls(m.estado, m.nivelAprov), t: t };
  }
  function tamanhoTitulo(nome) { var n = String(nome).length; return n > 34 ? 36 : n > 24 ? 46 : 60; }

  function capa(o, logo) {
    var c = o.ciclo || {}, ets = c.etapas || [], atual = -1, ref = ets.length ? String(ets[0].fim || '').slice(0, 4) : ''; // o ano só aparece nas datas fora do ano em que o ciclo começa
    ets.forEach(function (e, i) { if (e.id === c.etapaAtual) atual = i; });
    var jor = ets.map(function (e, i) {
      var det = i < atual ? 'Closed ' + data(e.fim, ref) : 'Until ' + data(e.fim, ref) + (i === atual ? ' · current stage' : '');
      return '<div class="' + (i < atual ? 'f' : i === atual ? 'a' : '') + '"><b>' + esc(e.nomeEn || e.nome) + '</b><span>' + esc(det) + '</span></div>';
    }).join('');
    var sub = o.bus.length === 1 ? 'Goals and Goal Cards · ' + o.bus[0].bu.sigla : 'Goals and Goal Cards of the VBM Business Units.';
    return '<section class="pg capa"><div class="foto"></div><div class="in">' + logo +
      '<div class="k">Vale Base Metals &nbsp;|&nbsp; Annual planning</div><h1>AIP Goals</h1><div class="ano">' + esc(c.ano || '') + '</div>' +
      '<p class="sub">' + esc(sub) + '</p><div class="jorn">' + jor + '</div></div></section>';
  }

  /** Barra de pesos: uma parcela por meta, até a linha da vez, na cor da situação */
  function barra(metas, k) {
    // parcelas posicionadas em % (o html2canvas não desenha bem as parcelas em flex)
    var tot = metas.reduce(function (s, x) { return s + (Number(x.meta.peso) || 0); }, 0) || 1, ac = 0, h = '';
    metas.forEach(function (x, n) {
      var w = (Number(x.meta.peso) || 0.5) / tot * 100, ini = ac; ac += w;
      if (n > k) return;
      var cl = x.consolidado || x.meta.numero === 0 ? 'draft' : cls(x.estado, x.nivelAprov);
      h += '<i class="b-' + cl + '" style="left:' + ini.toFixed(2) + '%;width:calc(' + w.toFixed(2) + '% - .5mm)"></i>';
    });
    return '<span class="bar2">' + h + '</span>';
  }

  var CICLO = null;
  function resumo(b, pag, npag, linhas, todas) {
    var denso = linhas.length > 8 ? 2 : linhas.length > 6 ? 1 : 0; // menos linhas = mais respiro
    var leg = legenda(CICLO);
    var tr = linhas.map(function (m) {
      var k = todas.indexOf(m), s = situacao(m), cons = m.consolidado || m.meta.numero === 0;
      return '<tr><td class="n">' + esc(m.meta.numero) + '</td><td><strong>' + esc(m.meta.titulo) + '</strong><small>' +
        (cons ? 'Result of the level above' : esc((TIPO[m.meta.tipo] || '') + ' · ' + m.card)) + '</small></td>' +
        '<td class="w c"><b>' + esc(pts(m.meta.peso)) + '</b>' + barra(todas, k) + '</td>' +
        '<td class="c">' + (s ? '<span class="st st-' + s.c + '">' + esc(s.t) + '</span>' : '—') + '</td>' +
        '<td class="c">' + esc(!cons && m.contribuidor ? m.contribuidor : '—') + '</td>' +
        '<td class="c">' + (!cons && m.versao ? 'v' + esc(m.versao) : '—') + '</td>' +
        '<td class="c">' + (!cons && !m.semAlteracao && m.desde ? esc(data(m.desde)) : cons ? '—' : esc(m.desde ? data(m.desde) : '—')) + '</td></tr>';
    }).join('');
    return '<section class="pg"><div class="hero"></div><div class="s2"><div class="eb">VALE BASE METALS &nbsp;&bull;&nbsp; CYCLE AIP ' + esc(b.ano || '') + '</div>' +
      '<div class="t1">AIP Goals</div><div class="t2" style="font-size:' + tamanhoTitulo(b.bu.sigla) + 'pt">' + esc(b.bu.sigla) + '</div>' +
      '<div class="tab' + (denso ? ' denso' + denso : '') + '"><div class="sec-t">Cascaded goals <span>' + todas.length + '</span>' + (npag > 1 ? '<em class="pg-n">' + pag + ' / ' + npag + '</em>' : '') +
      '<div class="leg2">' + leg + '</div></div><table><thead><tr><th>#</th><th>Goal</th><th class="c">Weight (pts)</th><th class="c">Status</th><th class="c">Focal point</th><th class="c">Version</th><th class="c">Last update</th></tr></thead><tbody>' + tr + '</tbody></table></div></div></section>';
  }

  function ficha(d, ano) {
    var m = d.meta || {}, s = d.secoes || {}, r = s.ruler || {}, a = s.area || {}, e = s.exceptions || {}, menor = m.polaridade === 'menor';
    var col = function (rot, v) { return '<div><span>' + rot + '</span><b>' + esc(v == null || v === '' ? '—' : v) + '</b></div>'; };
    var linha = function (k, v, sub) { return '<div class="k">' + k + (sub ? '<small>' + sub + '</small>' : '') + '</div><div class="v">' + v + '</div>'; };
    return '<section class="pg"><div class="hero"></div><div class="hd3"><div class="eb">VALE BASE METALS &nbsp;&bull;&nbsp; CYCLE AIP ' + esc(ano || '') + '</div>' +
      '<div class="gt">Goal Card <span>' + esc(String(m.numero == null ? '' : m.numero).padStart(2, '0')) + '</span></div>' +
      '<div class="gs"><em>' + esc(String((d.bu || {}).sigla || '').toUpperCase()) + '</em><i></i><b>' + esc(m.titulo) + '</b></div>' +
      '<div class="chips"><span>' + esc(pts(m.peso)) + ' pts</span><span>' + esc(TIPO[m.tipo] || '') + '</span><span class="up">' + (menor ? '↓ Lower is better' : '↑ Higher is better') + '</span></div></div>' +
      '<div class="corpo c3"><div class="gc">' +
      linha('Objective / Goal', texto(s.objective)) + linha('Calculation Formula', texto(s.formula)) + linha('Unit of Measurement', texto(s.unit)) +
      linha('Ruler', '<div class="gc3">' + col('MINIMUM', r.min) + col('TARGET', r.meta) + col('EXCEPTIONAL', r.exc) + '</div><p class="nt">' + (menor ? 'Lower is better' : 'Higher is better') + (s.unit ? ' · ' + esc(s.unit) : '') + '</p>') +
      linha('Area Responsible', '<div class="duo"><div><span class="rt">AREA</span>' + texto(a.area) + '</div><div><span class="rt">OWNER</span>' + texto(a.responsavel) + '</div></div>') +
      linha('Evidence', texto(s.evidence)) +
      linha('Exceptions and Considerations', (e.padrao ? '<p class="tx pd">' + esc(e.padrao) + '</p>' : '') + '<span class="rt">BU EXCEPTIONS</span>' + texto(e.bu)) +
      '</div></div></section>';
  }

  var CSS = '@page{size:1280px 720px;margin:0}' +
    ':root{--navy:#041523;--deep:#0D2640;--blue:#3CB5E5;--acc:#0B6E99;--ink:#1F2937;--soft:#6B7280;--line:#E3E7EC;--panel:#F3F4F5;--ok:#16A34A;--okbg:#E7F5EC;--pend:#C2770E;--pendbg:#FBF0E0;--rev:#3CB5E5;--revbg:#E3F4FB;--draft:#888;--draftbg:#EFEFEF}' +
    '*{box-sizing:border-box;margin:0;padding:0}body{font-family:Poppins,sans-serif;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.pg{width:1280px;height:720px;position:relative;overflow:hidden;page-break-after:always;break-after:page;background:#fff}.pg:last-child{page-break-after:auto;break-after:auto}' +
    '.logo{width:30mm;height:auto;color:#fff}' +
    '.capa{background:var(--navy);color:#fff;box-shadow:0 0 0 4mm var(--navy)}.capa .foto{position:absolute;inset:0;background:url(assets/images/Fundo_VBM_2400x1145.webp) 70% center/cover;filter:saturate(.85)}' +
    '.capa .foto::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(4,21,35,.96) 0%,rgba(4,21,35,.9) 30%,rgba(4,21,35,.45) 52%,rgba(4,21,35,.05) 78%)}' +
    '.capa .in{position:absolute;inset:16mm 18mm 14mm 18mm;display:flex;flex-direction:column}' +
    '.capa .k{margin-top:auto;font-size:10pt;color:var(--blue);font-weight:500}.capa h1{font-size:44pt;font-weight:600;line-height:1;margin-top:3mm}' +
    '.capa .ano{font-size:150pt;font-weight:200;line-height:.86;letter-spacing:-.04em;color:transparent;-webkit-text-stroke:1.2px rgba(255,255,255,.85);margin:1mm 0 0 -2mm}' +
    '.capa .sub{font-size:12pt;font-weight:300;max-width:120mm;margin:6mm 0 27mm;color:rgba(255,255,255,.86);line-height:1.45}' +
    '.jorn{position:absolute;left:182mm;top:48mm;width:75mm;display:flex;flex-direction:column;border-left:1px solid rgba(255,255,255,.45);text-shadow:0 1px 6px rgba(0,0,0,.7)}' +
    '.jorn div{padding:0 0 9mm 7mm;position:relative}.jorn div:last-child{padding-bottom:0}' +
    '.jorn div::before{content:"";position:absolute;top:.6mm;left:-1.55mm;width:3mm;height:3mm;border-radius:50%;background:var(--navy);border:1.2px solid rgba(255,255,255,.6)}' +
    '.jorn .f::before{background:var(--blue);border-color:var(--blue)}.jorn .a::before{background:#fff;border-color:#fff;box-shadow:0 0 0 1.6mm rgba(60,181,229,.35)}' +
    '.jorn b{display:block;font-size:9.5pt;font-weight:600}.jorn span{display:block;margin-top:.8mm;font-size:8pt;color:rgba(255,255,255,.85)}.jorn .a b{color:var(--blue)}' +
    '.hero{position:absolute;inset:0;background:url(assets/images/Fundo_VBM_claro_2400x1145.webp) 60% center/cover}' +
    '.hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.62) 0%,rgba(255,255,255,.9) 36%,#fff 58%)}' +
    '.eb{font-size:8pt;font-weight:600;letter-spacing:.22em;color:var(--acc)}' +
    '.s2{position:absolute;inset:8mm 14mm 9mm 14mm;display:flex;flex-direction:column;z-index:1}' +
    '.t1{font-size:34pt;font-weight:600;line-height:1;color:var(--deep);margin-top:3mm;letter-spacing:-.01em}' +
    '.t2{font-weight:500;line-height:1.05;margin-top:1mm;color:rgba(255,255,255,.55);-webkit-text-stroke:1.6px rgba(120,130,140,.75);letter-spacing:-.01em;white-space:nowrap}' +
    '.tab{margin-top:13mm;background:rgba(255,255,255,.94);border:1px solid var(--line);border-radius:5mm;padding:4mm 5mm}' +
    '.sec-t{font-size:12pt;font-weight:300;font-style:italic;display:flex;align-items:center;gap:3mm}' +
    '.sec-t>span{font-style:normal;font-size:6.5pt;font-weight:600;color:#fff;background:var(--acc);border-radius:5mm;padding:.5mm 2.5mm}.pg-n{font-size:7pt;color:var(--soft)}' +
    '.leg2{display:flex;gap:5mm;font-size:6.2pt;color:var(--soft);margin-left:auto;font-style:normal}.leg2 i{display:inline-block;width:4mm;height:2.2mm;border-radius:.6mm;margin-right:1.5mm;vertical-align:middle}' +
    '.b-draft{background:var(--draft)}.b-pend{background:var(--pend)}.b-rev{background:var(--rev)}.b-ok{background:var(--ok)}.b-n2{background:#3CB5E5}.b-n3{background:#2626D1}.b-revd{background:#DC2626}' +
    'table{width:100%;border-collapse:collapse;margin-top:2mm}th{text-align:left;font-size:7pt;font-weight:500;color:var(--soft);padding:0 2mm 1.5mm;white-space:nowrap;border-bottom:1.2px solid var(--deep)}' +
    'td{padding:3.3mm 2mm;border-bottom:1px solid var(--line);vertical-align:middle;font-size:6.8pt}.denso1 td{padding:1.9mm 2mm}.denso2 td{padding:1mm 2mm}.c{text-align:center}' +
    'td strong{display:block;font-weight:600;font-size:7.6pt;white-space:nowrap}td small{font-size:5.8pt;color:var(--soft)}td.n{font-size:9pt;font-weight:300;color:var(--acc);width:12mm}' +
    'td.w{width:62mm;white-space:nowrap}td.w b{display:inline-block;width:6mm;font-size:7pt;font-weight:600}' +
    '.bar2{position:relative;display:inline-block;width:44mm;height:1.5mm;background:#E3E7EC;border-radius:1mm;vertical-align:middle}.bar2 i{position:absolute;top:0;display:block;height:100%;border-radius:1mm}' +
    '.st{display:inline-block;font-size:6pt;font-weight:600;padding:.8mm 2.2mm;border-radius:5mm;white-space:nowrap}' +
    '.st-ok{background:var(--okbg);color:#0E6B32}.st-pend{background:var(--pendbg);color:#8A5300}.st-draft{background:var(--draftbg);color:#555}.st-rev{background:var(--revbg);color:#0B5C80}.st-n2{background:rgba(60,181,229,.16);color:#0B5C80}.st-n3{background:rgba(38,38,209,.12);color:#2626D1}.st-revd{background:#FDE8E8;color:#B91C1C}' +
    '.hd3{position:absolute;left:14mm;right:14mm;top:8mm;z-index:1}' +
    '.gt{font-size:34pt;font-weight:600;line-height:1;color:var(--deep);margin-top:3mm;letter-spacing:-.01em}' +
    '.gt span{font-size:24pt;font-weight:500;color:rgba(255,255,255,.6);-webkit-text-stroke:1px rgba(120,130,140,.75);margin-left:2mm}' +
    '.gs{display:flex;align-items:center;gap:3mm;margin-top:2.5mm;font-size:13pt}.gs em{font-style:normal;font-weight:600;letter-spacing:.06em;color:var(--acc)}.gs i{width:1px;height:5mm;background:var(--soft)}.gs b{font-weight:600}' +
    '.chips{display:flex;gap:2mm;margin-top:3mm}.chips span{font-size:7.5pt;border:1px solid var(--line);border-radius:5mm;padding:.6mm 2.6mm;background:rgba(255,255,255,.7)}.chips .up{background:var(--acc);color:#fff;border-color:var(--acc)}' +
    '.corpo{position:absolute;top:50mm;bottom:9mm;left:14mm;right:14mm;z-index:1;display:flex;flex-direction:column}' +
    '.gc{font-size:8pt;background:#fff;border:1px solid var(--line);border-radius:3mm;display:grid;grid-template-columns:34mm 1fr;flex:1}' +
    '.gc>div{padding:1.5mm 4mm;border-top:1px solid var(--line)}.gc>div:nth-child(-n+2){border-top:0}' +
    '.gc .k{font-weight:600}.gc .k small{display:block;font-weight:400;color:var(--soft);font-size:.8em;margin-top:1mm}.gc .v{line-height:1.38}' +
    '.tx{white-space:pre-line}.vz{font-style:italic;color:var(--soft)}.pd{margin-bottom:1.5mm}.rt{display:block;font-size:.8em;color:var(--soft)}.nt{font-size:.88em;color:var(--soft);margin-top:1mm}' +
    '.gc3{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}.gc3 span{font-size:.8em;color:var(--soft);display:block}.gc3 b{font-size:2.25em;font-weight:300;line-height:1}' +
    '.duo{display:grid;grid-template-columns:1fr 1fr;gap:4mm}';

  // Padrão de fonte das fichas: todas usam o MESMO tamanho (o maior em que ~90% das fichas cabem, entre 6,4 e 8 pt).
  // Ficha com texto acima disso reduz só o necessário (mín. 5,2 pt); as demais mantêm o padrão, com mais respiro.
  var AJUSTE = 'var cs=Array.prototype.slice.call(document.querySelectorAll(".corpo")),fits=cs.map(function(c){var g=c.querySelector(".gc"),t=8;g.style.fontSize=t+"pt";' +
    'while(t>5.2&&g.scrollHeight>c.clientHeight+1){t=Math.round((t-.1)*10)/10;g.style.fontSize=t+"pt";}return t;}),' +
    'ord=fits.slice().sort(function(a,b){return b-a;}),pad=ord.length?ord[Math.min(ord.length-1,Math.floor(ord.length*.9))]:8;pad=Math.max(6.4,Math.min(8,pad));' +
    'cs.forEach(function(c,i){c.querySelector(".gc").style.fontSize=Math.min(pad,fits[i])+"pt";});';

  function html(o) {
    NV = (o.niveis || []).slice().sort(function (a, b) { return a.no - b.no; }); CICLO = o.ciclo || null;
    var logo = o.logo || '', ano = (o.ciclo || {}).ano, paginas = [capa(o, logo)];
    o.bus.forEach(function (b) {
      var todas = b.metas || [], npag = Math.max(1, Math.ceil(todas.length / POR_PAGINA)), bb = { bu: b.bu, ano: ano }, por = Math.ceil(todas.length / npag) || 1;
      for (var p = 0; p < npag; p++) paginas.push(resumo(bb, p + 1, npag, todas.slice(p * por, (p + 1) * por), todas));
      todas.forEach(function (m) { var d = b.cards && b.cards[m.card]; if (d && !m.consolidado && m.meta.numero !== 0) paginas.push(ficha(d, ano)); });
    });
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>AIP ' + esc(ano || '') + ' · Goal book</title>' +
      (o.base ? '<base href="' + esc(o.base) + '">' : '') + '<link rel="stylesheet" href="assets/css/poppins.css"><style>' + CSS + '</style></head><body>' +
      paginas.join('') + '<script>' + AJUSTE + '<\/script></body></html>';
  }

  /** Abre a impressão (Salvar como PDF) do documento num iframe oculto; devolve uma promessa. */
  function imprimir(doc, aoTerminar) {
    return new Promise(function (ok, falha) {
      var f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      f.onload = function () {
        var w = f.contentWindow, d = f.contentDocument;
        var imgs = ['assets/images/Fundo_VBM_2400x1145.webp', 'assets/images/Fundo_VBM_claro_2400x1145.webp'].map(function (u) {
          return new Promise(function (r) { var i = new Image(); i.onload = i.onerror = r; i.src = new URL(u, document.baseURI).href; });
        });
        Promise.all(imgs.concat(d.fonts && d.fonts.ready ? [d.fonts.ready] : [])).then(function () {
          setTimeout(function () {
            try { w.focus(); w.print(); ok(); } catch (e) { falha(e); }
            setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); if (aoTerminar) aoTerminar(); }, 60000);
          }, 400);
        });
      };
      f.srcdoc = doc;
      document.body.appendChild(f);
    });
  }

  /** Carrega o html2canvas (arquivo local, só na primeira exportação). */
  function carregarLib() {
    if (typeof window.html2canvas === 'function') return Promise.resolve();
    return new Promise(function (ok, falha) {
      var s = document.createElement('script'); s.src = 'assets/vendor/html2canvas.min.js?v=1.4.1';
      s.onload = ok; s.onerror = function () { falha(new Error('html2canvas')); };
      document.head.appendChild(s);
    });
  }
  function bytes(txt) { var u = new Uint8Array(txt.length); for (var i = 0; i < txt.length; i++) u[i] = txt.charCodeAt(i) & 255; return u; }
  function dePrefixo(url) { var b = atob(url.split(',')[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  /** PDF mínimo: uma imagem JPEG por página, página de 960×540 pt (16:9), sem margem. */
  function montarPdf(imgs, titulo) {
    var partes = [], pos = 0, offs = [];
    var add = function (x) { var u = typeof x === 'string' ? bytes(x) : x; partes.push(u); pos += u.length; };
    var obj = function (n, corpo) { offs[n] = pos; add(n + ' 0 obj\n'); corpo.forEach(add); add('\nendobj\n'); };
    var n = imgs.length;
    add('%PDF-1.4\n');
    obj(1, ['<</Type/Catalog/Pages 2 0 R/PageLayout/SinglePage/ViewerPreferences<</FitWindow true/DisplayDocTitle true>>>>']);
    var kids = []; for (var i = 0; i < n; i++) kids.push((7 + i * 3) + ' 0 R');
    obj(2, ['<</Type/Pages/Count ' + n + '/Kids[' + kids.join(' ') + ']>>']);
    obj(3, ['<</Title(' + String(titulo || 'AIP Goals').replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, '') + ')/Producer(AIP Goals)>>']);
    for (var k = 0; k < n; k++) {
      var im = imgs[k], base = 5 + k * 3;
      obj(base, ['<</Type/XObject/Subtype/Image/Width ' + im.w + '/Height ' + im.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + im.dados.length + '>>\nstream\n', im.dados, '\nendstream']);
      var c = 'q 960 0 0 540 0 0 cm /I Do Q';
      obj(base + 1, ['<</Length ' + c.length + '>>\nstream\n' + c + '\nendstream']);
      obj(base + 2, ['<</Type/Page/Parent 2 0 R/MediaBox[0 0 960 540]/Resources<</XObject<</I ' + base + ' 0 R>>>>/Contents ' + (base + 1) + ' 0 R>>']);
    }
    var total = 5 + n * 3, xref = pos;
    add('xref\n0 ' + total + '\n0000000000 65535 f \n');
    for (var j = 1; j < total; j++) add(offs[j] != null ? String(offs[j]).padStart(10, '0') + ' 00000 n \n' : '0000000000 65535 f \n');
    add('trailer\n<</Size ' + total + '/Root 1 0 R/Info 3 0 R>>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(partes, { type: 'application/pdf' });
  }
  /** Gera o PDF direto (sem a janela de impressão): cada página .pg do documento vira uma imagem 16:9. */
  function gerarPdf(doc, titulo, aoAvancar) {
    return carregarLib().then(function () {
      return new Promise(function (ok, falha) {
        var f = document.createElement('iframe');
        f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1280px;height:720px;border:0';
        var limpar = function () { if (f.parentNode) f.parentNode.removeChild(f); };
        f.onload = function () {
          var d = f.contentDocument;
          var imgs = ['assets/images/Fundo_VBM_2400x1145.webp', 'assets/images/Fundo_VBM_claro_2400x1145.webp'].map(function (u) {
            return new Promise(function (r) { var i = new Image(); i.onload = i.onerror = r; i.src = new URL(u, document.baseURI).href; });
          });
          Promise.all(imgs.concat(d.fonts && d.fonts.ready ? [d.fonts.ready] : [])).then(function () {
            return new Promise(function (r) { setTimeout(r, 400); });
          }).then(function () {
            var pgs = [].slice.call(d.querySelectorAll('.pg')), out = [];
            return pgs.reduce(function (c, el, i) {
              return c.then(function () {
                return window.html2canvas(el, { scale: api.opcoes.escala, useCORS: true, backgroundColor: '#ffffff', width: 1280, height: 720, windowWidth: 1280, windowHeight: 720, logging: false });
              }).then(function (cv) {
                out.push({ w: cv.width, h: cv.height, dados: dePrefixo(cv.toDataURL('image/jpeg', api.opcoes.qualidade)) });
                if (aoAvancar) aoAvancar(i + 1, pgs.length);
                return new Promise(function (r) { setTimeout(r, 0); });
              });
            }, Promise.resolve()).then(function () { return montarPdf(out, titulo); });
          }).then(function (blob) { limpar(); ok(blob); }, function (e) { limpar(); falha(e); });
        };
        f.srcdoc = doc;
        document.body.appendChild(f);
      });
    });
  }
  function baixar(blob, nome) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = nome; a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); if (a.parentNode) a.parentNode.removeChild(a); }, 4000);
  }

  var api = { opcoes: { escala: 1.5, qualidade: 0.7 }, html: html, imprimir: imprimir, gerarPdf: gerarPdf, baixar: baixar, _montarPdf: montarPdf, _esc: esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.AipLivro = api;
})(typeof window !== 'undefined' ? window : this);
