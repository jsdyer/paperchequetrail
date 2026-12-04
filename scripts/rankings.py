"""Build one small lookup per month and a readable latest-month ranking."""
from datetime import date
from fractions import Fraction
from html import escape
import json
from urllib.parse import urlencode

BASE = 'https://coolcode.ca/paperchequetrail/'
MEASURES = [
    ('count', 'Most cheques issued', 11, None),
    ('amount', 'Largest cheque value (CAD)', 12, None),
    ('share', 'Highest share paid by cheque, by count', 11, 3),
    ('valueShare', 'Highest share paid by cheque, by value', 12, 4),
]


def show(number, money):
    if not money:
        return f'{number:,}'
    return f'${number // 100:,}.{number % 100:02d}'


def publish(stage, data):
    index = data['index']
    months = {month: {} for month in index['months']}
    for key, history in data['series'].items():
        for month, row in history.items():
            months[month][key] = row
    for month, rows in months.items():
        (stage/'data'/f'month-{month}.json').write_text(json.dumps(rows, separators=(',', ':')))
    month = index['through']
    stamp = date.fromisoformat(month + '-01').strftime('%B %Y')
    sections = []
    for key, title, num, den in MEASURES:
        money = num == 12
        ordered = sorted(((Fraction(row[num], row[den] if den else 1), code, row)
                          for code, row in months[month].items() if not den or row[den]),
                         key=lambda item: (-item[0], item[1]))
        lines = []
        previous = None
        for i, (value, code, row) in enumerate(ordered[:20], 1):
            if previous != value:
                rank = i
            previous = value
            url = '../?' + escape(urlencode(dict(first=code, second='', period=month, measure=key))) + '#compare'
            amount = f'{100 * float(value):.2f}%' if den else show(row[num], money)
            context = show(row[num], money) + ' of ' + show(row[4 if money else 3], money)
            source = escape(index['source']) + '#row=' + str(row[0])
            lines.append(f'<tr><td>{rank}</td><th scope="row"><a href="{url}">{escape(index["programs"][code])}</a>'
                         f'<small>{code}</small></th><td>{amount}</td><td>{context}</td>'
                         f'<td><a href="{source}">{row[0]}</a></td></tr>')
        sections.append(f'<section class="sheet" id="{key}"><h2>{title}</h2>'
                        f'<a href="../?measure={key}&amp;limit=20#ranking">Change month, sort or filter →</a>'
                        f'<div class="scroll" tabindex="0" role="region" aria-label="{title}"><table>'
                        '<thead><tr><th>Rank</th><th>Program and codes</th><th>Result</th><th>Cheques out of all payments</th><th>CSV row</th></tr></thead>'
                        '<tbody>'+''.join(lines)+'</tbody></table></div></section>')
    links = ' · '.join(f'<a href="#{k}">{t}</a>' for k,t,_,_ in MEASURES)
    page = f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Top 20 Canadian federal cheque programs · {stamp} · CoolCode</title>
<meta name="description" content="Rank Canadian federal payments by cheque count, dollar value and share in {stamp}. Open monthly histories and the Receiver General source rows.">
<link rel="canonical" href="{BASE}rankings/"><link rel="stylesheet" href="../style.css">
<script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head>
<body data-tool-id="paperchequetrail"><header><nav><a href="../">← Paper Cheque Trail</a><a href="/">CoolCode</a></nav>
<div class="mast"><p>Latest published month · {stamp}</p><h1>Which programs issue the most cheques?</h1>
<p class="lead">Compare the first 20 department and payment product combinations by four measures. Open a program for its history.</p></div></header>
<main class="published"><p>{links}</p><p>Shares use all payments for that row. A small program can rank first with just one cheque. Ties share a rank and appear in code order. Each list stops at 20 rows. Missing records and undefined shares are excluded.</p>
<p><a href="{escape(index['source'])}">Receiver General domestic payments CSV</a> · Retrieved {escape(index['retrieved'])} · <a href="{escape(index['definitions'])}">Product definitions</a></p>
{''.join(sections)}<p>By Jeffrey Dyer · <a href="../">Explore every month</a></p></main></body></html>'''
    folder = stage/'rankings'
    folder.mkdir()
    (folder/'index.html').write_text(page, encoding='utf-8')
    (stage/'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
        ''.join(f'<url><loc>{BASE}{path}</loc></url>' for path in ('','rankings/'))+'</urlset>\n')
