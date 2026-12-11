"""Turn a supplied UP Word document into a v2-designed HTML source.

    python -I docx2html.py "<doc>.docx" "<out>.html" "<config>.json" <key>

The text comes from the Word file exactly as written; only layout is added.
<config>.json maps <key> to this document's cover and options:

  footer      running footer text
  cover       chip, h1 (HTML, <em> for the orange word), sub, mascot, tags[],
              mocks[] (two short labels), badge, line
  intro       eyebrow over the content before the first section (default "Overview")
  openers     { "<eyebrow number>": [n, title, sub, "navy"|"orange", pose] }

Everything before the first table in the Word file is its own cover, which the
HTML cover replaces. Fill-in areas use .wr / td.w / .cb, which fillable.py
turns into typeable PDF fields.
"""
import html
import json
import re
import sys

import docx
from docx.table import Table
from docx.text.hyperlink import Hyperlink
from docx.text.paragraph import Paragraph

SRC, OUT, CONFIG, KEY = sys.argv[1:5]
cfg = json.load(open(CONFIG, encoding='utf-8'))[KEY]
d = docx.Document(SRC)
OPENERS = cfg.get('openers', {})
FEEDBACK_POSES = ['front', 'three-quarter-left', 'three-quarter-right', 'top-left', 'top-right', 'profile-left']

DARK = ('A NOTE FROM UP', 'UP PRINCIPLE', 'THE UP ', 'UP READING', 'WHAT THE CASES SHARE', 'YOUR FIRST WIN',
        'WHAT HAPPENS NEXT', 'THE OUTCOME', 'THE 6-OF-10 RULE', 'YOUR PROFILE IS', 'WHERE UP STANDS', 'WHAT UP TAKES')
RESEARCH = ('WHY WE ASK', 'WHAT THE EVIDENCE SAYS', 'THE SKILLS SIGNAL', 'NIGERIA MARKET NOTE', 'HOW UP USES RESEARCH',
            'HOW TO READ', 'ABOUT THIS SCORE', 'TWO NIGERIA', 'A NOTE ON SUPPORT', 'KEEP A RUNNING RECORD', 'EVIDENCE',
            'THE EVIDENCE', 'SOURCE CONFLICTS', 'WHY PROOF LINKS', 'WHAT THIS MEANS')
WARN = ('IMPORTANT', 'A WORD ON', 'DO NOT OVERCLAIM', 'CHECK YOUR CLAIMS', 'KEEP CONTEXT', 'THE POINT IS NOT',
        'WHAT TO BORROW', 'SAFE', 'WARNING', 'BEFORE YOU SEND')
ICON_BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/></svg>'
ICON_WARN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>'
ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z"/></svg>'
ICON_DOC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>'


def is_caps(t):
    return any(c.isalpha() for c in t) and t == t.upper()


def rich(p):
    """Paragraph -> HTML, keeping bold runs and hyperlinks."""
    out = []
    for item in p.iter_inner_content():
        if isinstance(item, Hyperlink):
            t = html.escape(item.text)
            out.append(f'<a href="{html.escape(item.url)}">{t}</a>' if item.url else t)
        else:
            t = html.escape(item.text)
            out.append(f'<strong>{t}</strong>' if item.bold and t.strip() else t)
    s = ''.join(out).strip().replace('</strong><strong>', '')
    # The CV templates ship recoloured (recolor_docx.py), so their bracket colour is now orange.
    s = s.replace('teal bracket', 'orange bracket').replace('teal [bracket]', 'orange [bracket]')
    return s.replace('\t', ' &nbsp; ')


def cell_paras(cell):
    return [rich(p) for p in cell.paragraphs if p.text.strip()]


def unique_cells(row):
    seen, cells = set(), []
    for c in row.cells:
        if id(c._tc) not in seen:
            seen.add(id(c._tc))
            cells.append(c)
    return cells


def plain(cell):
    return ' '.join(p.text.strip() for p in cell.paragraphs if p.text.strip())


def cb_html(text_html):
    label = re.sub(r'^\[\s?\]\s*', '', text_html)
    return f'<span class="cb"></span><span>{label}</span>' if label else '<span class="cb"></span>'


fb_i = 0


def callout(title, paras):
    global fb_i
    t = html.escape(title).replace('  /  ', ' · ')
    body = ''.join(f'<p>{x}</p>' for x in paras)
    if title == 'UP FEEDBACK':
        pose = FEEDBACK_POSES[fb_i % len(FEEDBACK_POSES)]
        fb_i += 1
        items = ''.join(f'<li>{x}</li>' for x in paras)
        return (f'<div class="fb"><img src="{{{{M:{pose}}}}}" alt=""><div class="fb-body">'
                f'<b>UP feedback</b><ul>{items}</ul></div></div>')
    if title.startswith('COPY, PASTE'):
        return (f'<div class="co co-copy"><div class="co-t"><span class="co-i">{ICON_CHAT}</span>{t}</div>'
                f'<div class="msg">{paras[0]}</div>' + ''.join(f'<p>{x}</p>' for x in paras[1:]) + '</div>')
    if title.startswith('WORKED EXAMPLE'):
        return f'<div class="co co-example"><div class="co-t">{t}</div>{body}</div>'
    if title.startswith('A SIMPLE STRUCTURE'):
        return f'<div class="co co-formula"><div class="co-t">{t}</div>{body}</div>'
    if title.startswith(DARK):
        return f'<div class="co co-dark"><div class="co-t">{t}</div>{body}</div>'
    if title.startswith(RESEARCH):
        return f'<div class="co co-research"><div class="co-t"><span class="co-i">{ICON_BOOK}</span>{t}</div>{body}</div>'
    if title.startswith(WARN):
        return f'<div class="co co-warn"><div class="co-t"><span class="co-i">{ICON_WARN}</span>{t}</div>{body}</div>'
    return f'<div class="co co-cream"><div class="co-t">{t}</div>{body}</div>'


def template_card(paras):
    """A letter, email or form to copy: shown as a paper document."""
    first = paras[0]
    label = 'Email to copy and edit' if first.startswith('Subject:') else 'Template to copy and edit'
    lines = []
    for x in paras:
        if x.startswith('Subject:'):
            lines.append(f'<p class="subj">{x}</p>')
        else:
            lines.append(f'<p>{x}</p>')
    return (f'<div class="tpl"><div class="tpl-t"><span class="co-i">{ICON_DOC}</span>{label}</div>'
            f'<div class="paper">{"".join(lines)}</div></div>')


def table_html(tb):
    rows = [unique_cells(r) for r in tb.rows]
    texts = [[plain(c) for c in r] for r in rows]

    if len(rows) == 1 and len(rows[0]) == 1:
        cell = rows[0][0]
        paras = cell_paras(cell)
        title = next((p.text.strip() for p in cell.paragraphs if p.text.strip()), '')
        if title.startswith('REFERENCE FOR') or title.startswith('Subject:') or title.startswith('['):
            return template_card(paras)
        if len(paras) >= 2 and is_caps(title):
            return callout(title, paras[1:])
        if len(paras) >= 2 or (len(title) > 110 and '[' in title):
            return template_card(paras)
        return f'<div class="prompts one"><div class="pr"><label>{paras[0]}</label><div class="wr tall"></div></div></div>'

    # A header row has no lowercase letters ("#", "FINDING", "SOURCE").
    header_caps = any(is_caps(t) for t in texts[0]) and all(t == t.upper() for t in texts[0])
    # A fill-in cell is a label followed by an empty paragraph (the writing space).
    def has_space(c):
        ps = c.paragraphs
        return len(ps) >= 2 and not ps[-1].text.strip()
    all_filled = all(t for r in texts for t in r)

    # Before / after examples.
    if header_caps and [t.upper() for t in texts[0]] == ['BEFORE', 'AFTER']:
        out = []
        for r in rows[1:]:
            b, a = (' '.join(cell_paras(c)) for c in r)
            out.append(f'<div class="ba"><div class="before"><span class="label">Before</span>{b}</div>'
                       f'<div class="after"><span class="label">After</span>{a}</div></div>')
        return ''.join(out)

    if all(t.startswith('[') for r in texts for t in r if t) and all_filled:
        cells = ''.join(f'<div>{cb_html(rich(c.paragraphs[0]))}</div>' for r in rows for c in r)
        return f'<div class="checks">{cells}</div>'

    if not header_caps and all_filled and all(has_space(c) for r in rows for c in r):
        n = max(len(r) for r in rows)
        cells = ''.join(f'<div class="pr"><label>{" ".join(cell_paras(c))}</label><div class="wr"></div></div>' for r in rows for c in r)
        return f'<div class="prompts cols{n}">{cells}</div>'

    if header_caps and len(rows) == 2 and all(re.match(r'^\d', t) for t in texts[0]):
        cards = ''.join(
            f'<div><b>{html.escape(h.split()[0])}</b><h4>{html.escape(" ".join(h.split()[1:]).title())}</h4><p>{" ".join(cell_paras(c))}</p></div>'
            for h, c in zip(texts[0], rows[1]))
        return f'<div class="loop">{cards}</div>'

    body_rows = rows[1:] if header_caps else rows
    has_write = any(not plain(c) or plain(c).startswith('[ ]') for r in body_rows for c in r)
    only_blank = all(not plain(c) for r in body_rows for c in r)
    cls = ['ws'] if has_write else ([] if header_caps else ['kv'])
    if only_blank and len(body_rows) == 1:
        cls.append('tall')
    out = [f'<table class="{" ".join(cls)}">']
    if header_caps:
        out.append('<thead><tr>' + ''.join(f'<th>{html.escape(t)}</th>' for t in texts[0]) + '</tr></thead>')
    for r in body_rows:
        tds = []
        for j, c in enumerate(r):
            t = plain(c)
            if not t:
                tds.append('<td class="w"></td>')
            elif t == '[ ]':
                tds.append('<td class="c"><span class="cb"></span></td>')
            elif t.startswith('[ ]'):
                tds.append(f'<td>{cb_html(rich(c.paragraphs[0]))}</td>')
            else:
                lab = ' class="lab"' if j == 0 and has_write else ''
                tds.append(f'<td{lab}>' + '<br>'.join(cell_paras(c)) + '</td>')
        out.append('<tr>' + ''.join(tds) + '</tr>')
    out.append('</table>')
    return ''.join(out)


def heading(text):
    m = re.match(r'^(Exercise \d+|Case study \d+|Case \d+|Guide \d+):\s*(.*)$', text)
    if m:
        return f'<div class="exn">{html.escape(m.group(1))}</div><h2>{html.escape(m.group(2))}</h2>'
    return f'<h2>{html.escape(text)}</h2>'


parts, in_list, lead_next = [], False, False
blocks = list(d.element.body.iterchildren())


def close_list():
    global in_list
    if in_list:
        parts.append('</ul>')
        in_list = False


i = 0
while i < len(blocks) and blocks[i].tag.split('}')[1] != 'tbl':
    i += 1
parts.append(f'<section class="intro"><span class="eyebrow">{html.escape(cfg.get("intro", "Overview"))}</span>')

for el in blocks[i:]:
    tag = el.tag.split('}')[1]
    if tag == 'p':
        p = Paragraph(el, d)
        text = p.text.strip()
        if not text:
            continue
        style = p.style.name
        if style != 'List Bullet':
            close_list()
        if style == 'Eyebrow':
            num = text.split('/')[0].strip()
            parts.append('</section>')
            if num in OPENERS:
                n, title, sub, colour, pose = OPENERS[num]
                cls = 'full opener orange' if colour == 'orange' else 'full opener'
                parts.append(
                    f'<section class="{cls}"><div class="big">{n}</div><div class="ot">'
                    f'<span class="eyebrow">Step {n} of {len(OPENERS)}</span><h2>{html.escape(title)}</h2><p>{html.escape(sub)}</p></div>'
                    f'<img class="mascot" src="{{{{M:{pose}}}}}" alt=""></section>')
            label = re.sub(r'\s*/\s*', '  ·  ', text)
            parts.append(f'<section class="sec"><span class="eyebrow">{html.escape(label)}</span>')
        elif style == 'Heading 1':
            parts.append(heading(text))
            lead_next = True
            continue
        elif style == 'Heading 2':
            parts.append(f'<h3>{rich(p)}</h3>')
        elif style == 'List Bullet':
            if not in_list:
                parts.append('<ul class="dots">')
                in_list = True
            parts.append(f'<li>{rich(p)}</li>')
        elif style == 'Small Note':
            parts.append(f'<p class="small">{rich(p)}</p>')
        elif style == 'Body Compact':
            parts.append(f'<p class="ref">{rich(p)}</p>')
        else:
            parts.append(f'<p class="lead">{rich(p)}</p>' if lead_next else f'<p>{rich(p)}</p>')
        lead_next = False
    elif tag == 'tbl':
        close_list()
        parts.append(table_html(Table(el, d)))
        lead_next = False
close_list()
parts.append('</section>')

c = cfg['cover']
mocks = c.get('mocks', ['', ''])
tags = ''.join(f'<span>{html.escape(t)}</span>' for t in c.get('tags', []))
cover = f'''<section class="full cover">
  <div class="top"><img class="logo" src="{{{{LOGO}}}}" alt="UP"><span class="chip-day">{html.escape(c['chip'])}</span></div>
  <div class="title-wrap"><h1>{c['h1']}</h1><div class="sub">{html.escape(c['sub'])}</div></div>
  <div class="mock" style="left:136mm;top:44mm;width:52mm;transform:rotate(5deg)"><span class="k">{html.escape(mocks[0])}</span><div class="bar" style="width:80%"></div><div class="bar l" style="width:55%"></div></div>
  <div class="mock" style="left:150mm;top:72mm;width:42mm;transform:rotate(-6deg)"><span class="k">{html.escape(mocks[1])}</span><div class="bar" style="width:70%"></div></div>
  <img class="mascot" src="{{{{M:{c.get('mascot', 'hero')}}}}}" alt="">
  <div class="wave"><svg viewBox="0 0 210 104" preserveAspectRatio="none"><path d="M0 9 C 35 0, 70 0, 105 7 S 175 16, 210 6 L210 104 L0 104 Z" fill="#FAF7F0"/></svg></div>
  <div class="inside"><span class="eyebrow">Inside</span><div class="tags">{tags}</div></div>
  <div class="tier-badge">{html.escape(c.get('badge', 'Version 1.0'))}</div>
  <div class="gift-line"><span>{html.escape(c.get('line', ''))}</span><span>{{{{UP}}}}</span></div>
</section>
'''

doc = f'''<!DOCTYPE html>
<html lang="en" class="design-v2 workbook">
<head><meta charset="utf-8"><title>{html.escape(cfg.get('title', KEY))}</title>
<style>@page {{ @bottom-left {{ content: "{cfg['footer']}"; }} }}</style></head>
<body class="workbook-tables">
{cover}
{''.join(parts)}
</body>
</html>
'''
open(OUT, 'w', encoding='utf-8').write(doc)
print(f'{KEY}: {len(doc)} chars, {fb_i} feedback boxes')
