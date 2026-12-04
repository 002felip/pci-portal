#!/usr/bin/env python3
"""Gera as versões HTML (padrão vbm-design) do Levantamento de requisitos e da Especificação técnica.

    pip install markdown pillow
    python3 docs/gerar-html.py

Lê os .md desta pasta e grava, ao lado, um .html de arquivo único (Poppins, logo e fundo embutidos), com tema claro/escuro
automático, sumário lateral, busca nas tabelas e impressão limpa. O .md continua sendo a fonte: edite nele e gere de novo.
"""
import base64, html, io, re, sys
from datetime import date
from pathlib import Path

import markdown

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent.parent
POPPINS = AQUI.parent / 'assets' / 'css' / 'poppins.css'
LOGO = RAIZ / 'assets' / 'images' / 'vale-logo.svg'
FUNDO = AQUI.parent / 'assets' / 'images' / 'Fundo_VBM_2400x1145.webp'

DOCS = [
    dict(md='LEVANTAMENTO-REQUISITOS.md', saida='LEVANTAMENTO-REQUISITOS.html', titulo='Levantamento de requisitos',
         sub='Contexto, prontidão, decisões registradas e pendências do AIP Goals', irmao='ESPECIFICACAO-TECNICA',
         irmao_nome='Especificação técnica'),
    dict(md='ESPECIFICACAO-TECNICA.md', saida='ESPECIFICACAO-TECNICA.html', titulo='Especificação técnica',
         sub='Regras de negócio, perfis, fluxos, arquitetura, telas e critérios de aceite do AIP Goals', irmao='LEVANTAMENTO-REQUISITOS',
         irmao_nome='Levantamento de requisitos'),
]

# ── ativos embutidos ──────────────────────────────────────────────────────────────────────────────────────────────────
def fontes():
    """Só o subconjunto latin dos pesos usados (o arquivo do app traz 16 faces embutidas)."""
    css = POPPINS.read_text(encoding='utf-8')
    usados = {('normal', '300'), ('normal', '400'), ('normal', '500'), ('normal', '600'), ('normal', '700'), ('italic', '400'), ('italic', '600')}
    saida = []
    for b in re.findall(r'@font-face\s*\{.*?\}', css, re.S):
        est = re.search(r'font-style:\s*(\w+)', b).group(1)
        peso = re.search(r'font-weight:\s*(\d+)', b).group(1)
        ur = re.search(r'unicode-range:\s*([^;]+)', b)
        if (est, peso) in usados and ur and ur.group(1).strip().startswith('U+0000-00FF'):
            saida.append(b)
    return '\n'.join(saida)


def fundo_b64():
    try:
        from PIL import Image
        im = Image.open(FUNDO).convert('RGB')
        w, h = im.size
        im = im.crop((0, int(h * 0.12), w, int(h * 0.12) + int(w * 0.16))).resize((1500, 240))
        buf = io.BytesIO(); im.save(buf, 'WEBP', quality=52)
        return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
    except Exception as e:  # sem Pillow o documento sai só com o degradê
        print('aviso: fundo não embutido:', e, file=sys.stderr); return ''


def logo_svg():
    s = LOGO.read_text(encoding='utf-8')
    s = re.sub(r'<\?xml[^>]*\?>', '', s).strip()
    return s.replace('<svg ', '<svg class="logo" role="img" aria-label="Vale" ', 1)


# ── Markdown → HTML ───────────────────────────────────────────────────────────────────────────────────────────────────
STATUS = {  # texto da célula → (classe, ícone)
    'decidido': ('ok', 'check'), 'desenvolvida': ('ok', 'check'), 'pronto': ('ok', 'check'), 'resolvido': ('ok', 'check'),
    'a confirmar': ('pend', 'clock'), 'em andamento': ('pend', 'clock'), 'parcial': ('pend', 'clock'),
    'pendente': ('rev', 'dot'), 'em aberto': ('rev', 'dot'),
    'descontinuada': ('off', 'x'), 'descontinuado': ('off', 'x'), 'substituída': ('off', 'x'),
    'sim': ('rev', 'dot'), 'não': ('off', 'dot'),
}
ICO = {
    'check': '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    'clock': '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 5v3.2l2 1.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    'dot': '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.2" fill="currentColor"/></svg>',
    'x': '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
}


def converter(texto):
    md = markdown.Markdown(extensions=['tables', 'fenced_code', 'toc', 'sane_lists'], extension_configs={'toc': {'permalink': False}})
    corpo = md.convert(texto)
    return corpo, md.toc_tokens


NOMES = {'LEVANTAMENTO-REQUISITOS.md': 'Levantamento de requisitos', 'ESPECIFICACAO-TECNICA.md': 'Especificação técnica'}


def pos_processar(corpo, docs_irmaos):
    # Links entre os documentos: .md → .html
    for md_nome, html_nome in docs_irmaos.items():
        corpo = corpo.replace(f'href="{md_nome}', f'href="{html_nome}')
        corpo = corpo.replace(f'>{md_nome}</a>', f'>{NOMES[md_nome]}</a>')
    # Tabelas: rolagem própria e classes por tipo de coluna
    def tabela(m):
        t = m.group(0)
        cab = re.findall(r'<th[^>]*>(.*?)</th>', t, re.S)
        cab_txt = [re.sub(r'<[^>]+>', '', c).strip().lower() for c in cab]
        t = t.replace('<table>', f'<table data-cols="{len(cab)}">', 1)
        # Primeira coluna = código (D-01, P-01, CA-01, T03…): ficha monoespaçada
        if cab_txt and cab_txt[0] in ('id', 'ref.', 'ref'):
            t = re.sub(r'(<tr>\s*)<td>(.*?)</td>', lambda mm: f'{mm.group(1)}<td class="cod"><span>{mm.group(2)}</span></td>', t, flags=re.S)
        # Status e datas
        def celula(mm):
            txt = re.sub(r'<[^>]+>', '', mm.group(1)).strip()
            k = txt.lower().rstrip('.')
            if k in STATUS and len(txt) < 24:
                cls, ic = STATUS[k]
                return f'<td class="stt"><span class="pill pill-{cls}">{ICO[ic]}{html.escape(txt)}</span></td>'
            if re.fullmatch(r'\d{2}/\d{2}/\d{4}', txt):
                return f'<td class="dt"><time>{txt}</time></td>'
            return mm.group(0)
        t = re.sub(r'<td>(.*?)</td>', celula, t, flags=re.S)
        n_lin = t.count('<tr>') - 1
        filtro = ''
        if n_lin >= 12:
            filtro = ('<div class="filtro"><label><span>Buscar nesta tabela</span><input type="search" placeholder="Digite um código, palavra ou data" '
                      'autocomplete="off" data-filtro></label><output class="conta" aria-live="polite"></output></div>')
        return f'<div class="tabela-box">{filtro}<div class="tabela"><table{t[len("<table"):]}</div></div>'
    corpo = re.sub(r'<table>.*?</table>', tabela, corpo, flags=re.S)
    # Citações viram avisos
    corpo = corpo.replace('<blockquote>', '<aside class="nota" role="note">').replace('</blockquote>', '</aside>')
    # Seções: cada h2 abre um cartão numerado
    partes = re.split(r'(?=<h2 id=)', corpo)
    saida = [partes[0]]
    for p in partes[1:]:
        m = re.match(r'<h2 id="([^"]+)">(.*?)</h2>', p, re.S)
        if not m:
            saida.append(p); continue
        rot = m.group(2)
        num = re.match(r'(\d+)\.\s*(.*)', re.sub(r'<[^>]+>', '', rot))
        sel = f'<span class="sec-n">{num.group(1)}</span>' if num else '<span class="sec-n sec-n-x">•</span>'
        tit = num.group(2) if num else rot
        saida.append(f'<section class="sec" id="{m.group(1)}"><h2>{sel}<span>{html.escape(html.unescape(re.sub("<[^>]+>", "", tit)))}</span>'
                     f'<a class="ancora" href="#{m.group(1)}" aria-label="Link para esta seção">#</a></h2><div class="sec-corpo">{p[m.end():]}</div></section>')
    return ''.join(saida)


def resumo(nome, texto):
    """Cartões do topo, calculados do próprio texto."""
    def linhas(sec):
        m = re.search(rf'^## {sec}.*?(?=^## |\Z)', texto, re.S | re.M)
        return [l for l in (m.group(0).splitlines() if m else []) if l.startswith('|') and not re.match(r'\|\s*-', l)][1:]
    if nome.startswith('LEVANTAMENTO'):
        dec = linhas(r'3\.'); pend = linhas(r'5\.'); sup = linhas(r'4\.')
        ids = [re.match(r'\|\s*([A-Z]+-\d+)', l).group(1) for l in dec if re.match(r'\|\s*[A-Z]+-\d+', l)]
        ult = max((int(i.split('-')[1]) for i in ids if i.startswith('D-')), default=0)
        datas = re.findall(r'(\d{2}/\d{2}/\d{4})\s*\|\s*$', '\n'.join(dec), re.M)
        return [(len(dec), 'decisões registradas', f'até a D-{ult:02d}'), (len(pend), 'pendências em aberto', 'com quem decide'),
                (len(sup), 'suposições a confirmar', 'base de cada uma'), (max(datas, key=lambda d: d.split('/')[::-1]) if datas else '—', 'última atualização', 'data da decisão mais recente')]
    ca = linhas(r'11\.'); tel = linhas(r'13\.'); reg = linhas(r'3\.')
    return [(len(reg), 'regras de negócio', 'RN, seção 3'), (len(tel), 'telas descritas', 'situação e dependências'),
            (len(ca), 'critérios de aceite', 'para validar com o P&CI'), (len(re.findall(r'^## ', texto, re.M)), 'seções', 'do documento')]


def sumario(tokens):
    itens = []
    for t in tokens:
        sub = ''.join(f'<li><a href="#{c["id"]}">{html.escape(c["name"])}</a></li>' for c in t.get('children', []))
        nome = html.escape(t['name'])
        m = re.match(r'(\d+)\.\s*(.*)', t['name'])
        rot = f'<b>{m.group(1)}</b>{html.escape(m.group(2))}' if m else f'<b>•</b>{nome}'
        itens.append(f'<li><a href="#{t["id"]}">{rot}</a>' + (f'<ol>{sub}</ol>' if sub else '') + '</li>')
    return '<ol>' + ''.join(itens) + '</ol>'


CSS = r"""
:root{--vbm-blue:#3CB5E5;--vbm-blue-deep:#0D2640;--vbm-blue-navy:#041523;--page:#FFFFFF;--panel:#F3F4F5;--card:#FFFFFF;--line:#E1E5EA;
--text:#1F2937;--text-soft:#6B7280;--ink:#0D2640;--accent:#1E8FC4;--accent-strong:#0B6E99;--focus:#0B6E99;--chart-title:#1B7F7B;
--ok:#16A34A;--ok-ink:#0F6B33;--pend:#C2770E;--pend-ink:#8A5200;--rev:#3CB5E5;--rev-ink:#0B6E99;--off:#888888;--off-ink:#5B5E61;
--zebra:rgba(13,38,64,.035);--sombra:0 1px 2px rgba(13,38,64,.06),0 6px 20px -8px rgba(13,38,64,.12);--hero-a:#0D2640;--hero-b:#041523}
:root[data-theme="dark"]{--page:#06192B;--panel:#0C2438;--card:#0C2438;--line:#1D3A55;--text:#E8EEF5;--text-soft:rgba(232,238,245,.66);--ink:#E8EEF5;
--accent:#5CC6EE;--accent-strong:#7DD3F0;--focus:#7DD3F0;--chart-title:#5FD0C9;--ok:#34C3B8;--ok-ink:#7FE0D6;--pend:#F5B94A;--pend-ink:#F5C877;
--rev:#3CB5E5;--rev-ink:#8ED8F3;--off:#B0B5BA;--off-ink:#B0B5BA;--zebra:rgba(232,238,245,.04);--sombra:0 1px 2px rgba(0,0,0,.4),0 8px 24px -10px rgba(0,0,0,.6)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--page:#06192B;--panel:#0C2438;--card:#0C2438;--line:#1D3A55;--text:#E8EEF5;--text-soft:rgba(232,238,245,.66);--ink:#E8EEF5;
--accent:#5CC6EE;--accent-strong:#7DD3F0;--focus:#7DD3F0;--chart-title:#5FD0C9;--ok:#34C3B8;--ok-ink:#7FE0D6;--pend:#F5B94A;--pend-ink:#F5C877;
--rev:#3CB5E5;--rev-ink:#8ED8F3;--off:#B0B5BA;--off-ink:#B0B5BA;--zebra:rgba(232,238,245,.04);--sombra:0 1px 2px rgba(0,0,0,.4),0 8px 24px -10px rgba(0,0,0,.6)}}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:4.5rem}
body{margin:0;background:var(--page);color:var(--text);font:400 .95rem/1.65 'Poppins',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--accent-strong);text-underline-offset:2px}a:hover{color:var(--accent)}
:focus-visible{outline:2px solid var(--focus);outline-offset:2px;border-radius:4px}
.barra{position:sticky;top:0;z-index:50;display:flex;align-items:center;gap:1rem;height:3.25rem;padding:0 1.25rem;background:var(--vbm-blue-navy);color:#fff;border-bottom:1px solid rgba(255,255,255,.1)}
.barra .logo{height:1.5rem;width:auto;flex:none}.barra .logo *{fill:#fff}
.barra-tit{flex:1;text-align:center;font:600 .82rem var(--font,'Poppins');letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.barra nav{display:flex;gap:.25rem}.barra nav a{color:#fff;opacity:.78;text-decoration:none;font:500 .78rem 'Poppins';padding:.45rem .8rem;border-radius:.5rem;white-space:nowrap}
.barra nav a:hover{opacity:1;background:rgba(255,255,255,.1)}.barra nav a[aria-current]{opacity:1;box-shadow:inset 0 -2px 0 var(--vbm-blue)}
.hero{position:relative;color:#fff;padding:3.2rem 1.25rem 3.6rem;background:linear-gradient(105deg,var(--hero-a) 0%,rgba(13,38,64,.86) 55%,rgba(4,21,35,.5) 100%),var(--fundo,none) center/cover,var(--hero-b)}
.hero-in{max-width:76rem;margin:0 auto}
.eyebrow{margin:0 0 .6rem;font:600 .68rem 'Poppins';letter-spacing:.24em;text-transform:uppercase;color:#CDEFFB}.eyebrow i{font-style:normal;margin:0 .5em;color:var(--vbm-blue)}
.hero h1{margin:0;font:600 clamp(2rem,5vw,3.4rem)/1.08 'Poppins';letter-spacing:-.02em}
.hero p.sub{margin:.8rem 0 0;max-width:46rem;font:300 clamp(1rem,2vw,1.2rem)/1.5 'Poppins';color:#DDEBF5}
.chips{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1.4rem}.chip{display:inline-flex;align-items:center;gap:.4rem;padding:.3rem .8rem;border-radius:99px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.08);font:500 .74rem 'Poppins';color:#fff}
.chip b{font-weight:600;color:var(--vbm-blue)}
.cartoes{max-width:76rem;margin:-1.9rem auto 0;padding:0 1.25rem;display:grid;grid-template-columns:repeat(4,1fr);gap:.9rem;position:relative;z-index:2}
.cartao{background:var(--card);border:1px solid var(--line);border-top:3px solid var(--vbm-blue);border-radius:.9rem;padding:.9rem 1.1rem;box-shadow:var(--sombra)}
.cartao b{display:block;font:300 2.1rem/1.1 'Poppins';color:var(--ink);font-variant-numeric:tabular-nums}.cartao span{display:block;font:600 .8rem 'Poppins';color:var(--ink)}.cartao small{display:block;font-size:.72rem;color:var(--text-soft)}
.layout{max-width:76rem;margin:2rem auto 0;padding:0 1.25rem 4rem;display:grid;grid-template-columns:15.5rem minmax(0,1fr);gap:2.2rem;align-items:start}
.toc{position:sticky;top:4.4rem;max-height:calc(100vh - 5.5rem);overflow:auto;padding:1rem 0 1rem;font-size:.8rem}
.toc h2{margin:0 0 .6rem;font:600 .62rem 'Poppins';letter-spacing:.18em;text-transform:uppercase;color:var(--text-soft)}
.toc ol{list-style:none;margin:0;padding:0}.toc>ol>li>a{display:flex;gap:.55rem;align-items:baseline;padding:.38rem .6rem;border-radius:.5rem;color:var(--text);text-decoration:none;border-left:2px solid transparent}
.toc>ol>li>a b{flex:none;width:1.4rem;font:600 .72rem 'Poppins';color:var(--text-soft);font-variant-numeric:tabular-nums}
.toc a:hover{background:var(--zebra)}.toc a.on{background:color-mix(in srgb,var(--vbm-blue) 14%,transparent);border-left-color:var(--vbm-blue);color:var(--ink);font-weight:600}
.toc ol ol{margin:.1rem 0 .3rem 2.1rem}.toc ol ol a{display:block;padding:.18rem .5rem;font-size:.74rem;color:var(--text-soft);text-decoration:none}.toc ol ol a:hover{color:var(--accent-strong)}
.mobile-toc{display:none}
main{min-width:0}
.intro{margin:0 0 1.4rem}.intro p{margin:.4rem 0}
.sec{background:var(--card);border:1px solid var(--line);border-radius:1.1rem;padding:1.4rem 1.6rem 1.5rem;margin:0 0 1.4rem;box-shadow:var(--sombra)}
.sec h2{display:flex;align-items:center;gap:.8rem;margin:0 0 1rem;font:600 1.3rem/1.25 'Poppins';color:var(--ink);letter-spacing:-.01em}
.sec-n{flex:none;display:grid;place-items:center;width:2.1rem;height:2.1rem;border-radius:50%;border:1.5px solid var(--vbm-blue);color:var(--accent-strong);font:600 .85rem 'Poppins'}
.ancora{margin-left:auto;opacity:0;font:400 1rem 'Poppins';color:var(--text-soft);text-decoration:none}.sec h2:hover .ancora,.ancora:focus{opacity:1}
.sec h3{margin:1.6rem 0 .5rem;font:600 1.02rem 'Poppins';color:var(--chart-title)}.sec h4{margin:1.2rem 0 .3rem;font:600 .9rem 'Poppins';color:var(--ink)}
.sec p{margin:.55rem 0}.sec ul,.sec ol{padding-left:1.3rem}.sec li{margin:.25rem 0}.sec li::marker{color:var(--vbm-blue)}
.sec strong{font-weight:600;color:var(--ink)}.sec em{color:var(--text-soft)}
code{font:500 .8em ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--panel);border:1px solid var(--line);padding:.05em .38em;border-radius:.35rem}
pre{overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:.7rem;padding:.8rem 1rem}pre code{background:none;border:0;padding:0}
.nota{margin:1rem 0;padding:.7rem 1rem;border-left:4px solid var(--vbm-blue);background:color-mix(in srgb,var(--vbm-blue) 9%,transparent);border-radius:.2rem .7rem .7rem .2rem;font-size:.86rem}.nota p{margin:.2rem 0}
.tabela-box{margin:1rem 0}.tabela{overflow-x:auto;border:1px solid var(--line);border-radius:.8rem}
table{width:100%;border-collapse:collapse;font-size:.82rem;line-height:1.5}
th{position:sticky;top:0;background:var(--panel);text-align:left;font:600 .68rem 'Poppins';letter-spacing:.07em;text-transform:uppercase;color:var(--text-soft);padding:.65rem .85rem;border-bottom:1px solid var(--line);white-space:nowrap}
td{padding:.6rem .85rem;vertical-align:top;border-bottom:1px solid var(--line)}tr:last-child td{border-bottom:0}tbody tr:nth-child(even){background:var(--zebra)}tbody tr:hover{background:color-mix(in srgb,var(--vbm-blue) 8%,transparent)}
td.cod{white-space:nowrap;width:1%}td.cod span{display:inline-block;padding:.12rem .55rem;border-radius:.45rem;background:color-mix(in srgb,var(--vbm-blue) 13%,transparent);color:var(--accent-strong);font:600 .74rem 'Poppins';font-variant-numeric:tabular-nums}
td.dt{white-space:nowrap;color:var(--text-soft);font-variant-numeric:tabular-nums}td.stt{white-space:nowrap}
.pill{display:inline-flex;align-items:center;gap:.3rem;padding:.12rem .6rem .12rem .45rem;border-radius:99px;font:600 .72rem 'Poppins'}.pill svg{width:.85rem;height:.85rem}
.pill-ok{background:color-mix(in srgb,var(--ok) 15%,transparent);color:var(--ok-ink)}.pill-pend{background:color-mix(in srgb,var(--pend) 17%,transparent);color:var(--pend-ink)}
.pill-rev{background:color-mix(in srgb,var(--rev) 16%,transparent);color:var(--rev-ink)}.pill-off{background:color-mix(in srgb,var(--off) 18%,transparent);color:var(--off-ink)}
.filtro{display:flex;align-items:flex-end;gap:1rem;margin:0 0 .6rem;flex-wrap:wrap}.filtro label{display:flex;flex-direction:column;gap:.3rem;flex:1;min-width:14rem;max-width:26rem}
.filtro span{font:italic 400 .74rem 'Poppins';color:var(--text-soft)}
.filtro input{height:2rem;padding:0 .75rem;border-radius:.6rem;border:1px solid var(--line);background:var(--card);color:var(--text);font:400 .82rem 'Poppins';width:100%}
.conta{font-size:.74rem;color:var(--text-soft);padding-bottom:.4rem}tr[hidden]{display:none}
.rodape{max-width:76rem;margin:0 auto;padding:1.4rem 1.25rem 2.5rem;border-top:1px solid var(--line);color:var(--text-soft);font-size:.76rem;display:flex;flex-wrap:wrap;gap:.4rem 1.5rem;justify-content:space-between}
.topo{position:fixed;right:1.1rem;bottom:1.1rem;width:2.6rem;height:2.6rem;border-radius:50%;border:1px solid var(--line);background:var(--card);color:var(--accent-strong);box-shadow:var(--sombra);display:grid;place-items:center;text-decoration:none;opacity:0;pointer-events:none;transition:opacity .2s}
.topo.v{opacity:1;pointer-events:auto}.topo svg{width:1.1rem;height:1.1rem}
@media (max-width:980px){.layout{grid-template-columns:1fr}.toc{display:none}.mobile-toc{display:block;margin:0 0 1.2rem;border:1px solid var(--line);border-radius:.9rem;background:var(--card);padding:.2rem 1rem}
.mobile-toc summary{cursor:pointer;padding:.7rem 0;font:600 .85rem 'Poppins';color:var(--ink)}.mobile-toc ol{list-style:none;padding:0 0 .6rem}.mobile-toc a{display:block;padding:.3rem 0;font-size:.84rem}.mobile-toc ol ol{display:none}
.cartoes{grid-template-columns:repeat(2,1fr)}.barra-tit{display:none}}
@media (max-width:720px){.hero{padding:2.2rem 1rem 3.2rem}.sec{padding:1.1rem 1rem 1.2rem;border-radius:.9rem}.sec h2{font-size:1.1rem}.cartoes{padding:0 1rem}.layout{padding:0 1rem 3rem}.barra nav a:not([aria-current]){display:none}}
@media (min-width:1600px){html{font-size:106%}}@media (min-width:2200px){html{font-size:125%}}
@media print{.barra,.toc,.mobile-toc,.topo,.filtro{display:none!important}.hero{background:#0D2640!important;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:1.5rem}.cartoes{margin-top:-1rem}
.sec{box-shadow:none;break-inside:auto;border-color:#ccc}.layout{display:block}table{font-size:.72rem}tr{break-inside:avoid}body{background:#fff}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.topo{transition:none}}
"""

JS = r"""
(function(){
  try{var t=localStorage.getItem('vdt-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}
  var links=[].slice.call(document.querySelectorAll('.toc a[href^="#"]')),mapa={};
  links.forEach(function(a){mapa[a.getAttribute('href').slice(1)]=a;});
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){links.forEach(function(a){a.classList.remove('on');});var a=mapa[e.target.id];if(a)a.classList.add('on');}});},{rootMargin:'-20% 0px -70% 0px'});
    [].forEach.call(document.querySelectorAll('.sec'),function(s){io.observe(s);});
  }
  var topo=document.querySelector('.topo');
  addEventListener('scroll',function(){topo.classList.toggle('v',scrollY>700);},{passive:true});
  [].forEach.call(document.querySelectorAll('[data-filtro]'),function(inp){
    var box=inp.closest('.tabela-box'),linhas=[].slice.call(box.querySelectorAll('tbody tr')),conta=box.querySelector('.conta');
    function f(){var q=inp.value.trim().toLowerCase(),n=0;linhas.forEach(function(l){var ok=!q||l.textContent.toLowerCase().indexOf(q)>=0;l.hidden=!ok;if(ok)n++;});
      conta.textContent=q?(n+' de '+linhas.length+' linhas'):(linhas.length+' linhas');}
    inp.addEventListener('input',f);f();
  });
  var mt=document.querySelector('.mobile-toc');
  if(mt)mt.addEventListener('click',function(e){if(e.target.closest('a'))mt.open=false;});
})();
"""


def montar(doc, fonte_css, fundo, logo):
    texto = (AQUI / doc['md']).read_text(encoding='utf-8')
    # Cabeçalho: título (h1) e blocos antes da primeira seção ficam na introdução
    texto_corpo = re.sub(r'^# .*\n', '', texto, count=1)
    # Antes da 1ª seção: tira a linha "Cópia em Markdown…" (é nota de repositório, não do leitor)
    texto_corpo = re.sub(r'^> Cópia em Markdown[^\n]*\n\n?', '', texto_corpo, flags=re.M)
    corpo, tokens = converter(texto_corpo)
    irmaos = {f'{d["irmao"]}.md': f'{d["irmao"]}.html' for d in DOCS}
    corpo = pos_processar(corpo, irmaos)
    # Introdução = tudo antes da 1ª seção
    i = corpo.find('<section class="sec"')
    intro, corpo = (corpo[:i], corpo[i:]) if i > 0 else ('', corpo)
    versao = re.search(r'Vers[aã]o\s*[^·\n]*', texto)
    hoje = date.today().strftime('%d/%m/%Y')
    cartoes = ''.join(f'<div class="cartao"><b>{html.escape(str(n))}</b><span>{html.escape(r)}</span><small>{html.escape(d)}</small></div>' for n, r, d in resumo(doc['md'], texto))
    toc = sumario([t for t in tokens if t['level'] == 2])
    chips = (f'<span class="chip"><b>Projeto</b> AIP Goals</span><span class="chip"><b>Atualizado em</b> {hoje}</span>')
    return f"""<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AIP Goals — {doc['titulo']}</title><meta name="description" content="{html.escape(doc['sub'])}">
<style>{fonte_css}
{CSS}
:root{{--fundo:url("{fundo}")}}</style></head><body>
<header class="barra">{logo}<span class="barra-tit">AIP Goals · {doc['titulo']}</span>
<nav aria-label="Documentos"><a href="LEVANTAMENTO-REQUISITOS.html"{' aria-current="page"' if doc['md'].startswith('LEV') else ''}>Levantamento</a>
<a href="ESPECIFICACAO-TECNICA.html"{' aria-current="page"' if doc['md'].startswith('ESP') else ''}>Especificação</a></nav></header>
<section class="hero"><div class="hero-in"><p class="eyebrow">Vale Base Metals<i>•</i>AIP Goals<i>•</i>Documentação</p>
<h1>{doc['titulo']}</h1><p class="sub">{html.escape(doc['sub'])}</p><div class="chips">{chips}</div></div></section>
<div class="cartoes">{cartoes}</div>
<div class="layout"><aside class="toc" aria-label="Sumário"><h2>Neste documento</h2>{toc}</aside>
<main><details class="mobile-toc"><summary>Sumário</summary>{toc}</details>
<div class="intro">{intro}</div>{corpo}</main></div>
<footer class="rodape"><span>AIP Goals · VBM · Vale Base Metals</span><span>Também em <a href="{doc['irmao']}.html">{doc['irmao_nome']}</a></span><span>Gerado em {hoje} a partir de {doc['md']}</span></footer>
<a class="topo" href="#" aria-label="Voltar ao topo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 10l4.5-4.5L12.5 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
<script>{JS}</script></body></html>"""


def main():
    fonte_css, fundo, logo = fontes(), fundo_b64(), logo_svg()
    for d in DOCS:
        (AQUI / d['saida']).write_text(montar(d, fonte_css, fundo, logo), encoding='utf-8')
        print('gerado', d['saida'], round((AQUI / d['saida']).stat().st_size / 1024), 'KB')


if __name__ == '__main__':
    main()
