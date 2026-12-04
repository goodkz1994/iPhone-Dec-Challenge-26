"""Merge a payload from tools/browser_extract.js into data/*.csv and data/meta.json.

Usage: python3 tools/update_data.py payload.txt
The payload covers a few recent days; rows for those days are replaced, older days are kept.
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
AREAS = ["BMA I - North West", "BMA II - South West", "BMA III - North East", "BMA IV - South East", "BMA V - Central",
         "UPC - Central", "UPC - Central Northeast", "UPC - East", "UPC - Lower North", "UPC - Lower Northeast",
         "UPC - Lower South", "UPC - Upper North", "UPC - Upper Northeast", "UPC - Upper South", "UPC - West"]
MODELS = ['18PM', '18P', 'DUO', '17PM', '17P', '17', 'AIR', 'OTH']


def read_csv(name):
    with open(DATA / name, newline='', encoding='utf-8') as f:
        r = csv.DictReader(f)
        return r.fieldnames, list(r)


def write_csv(name, fields, rows):
    with open(DATA / name, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)


def main(path):
    H, M, S, K = {}, {}, {}, {}
    asof, dates, unmapped = None, [], {}
    text = open(path, encoding='utf-8').read()
    if '\\n' in text and text.count('\n') < 5:   # tool output saved as a JSON string
        text = text.replace('\\n', '\n').replace('\\"', '"')
    text = text[text.find('ASOF'):]
    text = text[:text.find('\nEND')]
    for line in text.splitlines():
        p = line.split()
        if not p or p[0] == 'END':
            continue
        if p[0] == 'ASOF':
            asof = p[1] + ' ' + p[2]
        elif p[0] == 'DATES':
            dates = p[1:]
        elif p[0] == 'H':
            v = [int(x) for x in p[4].split('.')]
            H[(p[1], int(p[2]), int(p[3]))] = v + [0] * (24 - len(v))
        elif p[0] == 'M':
            M[(p[1], int(p[2]))] = [int(x) for x in p[3].split('.')]
        elif p[0] == 'S':
            S[p[1]] = p[2:]
        elif p[0] == 'K':
            K[int(p[1])] = [int(x) for x in p[2].split('.')]
        elif p[0] == 'U':
            unmapped = json.loads(' '.join(p[1:]))
    if not asof or not dates:
        sys.exit('payload is missing ASOF or DATES')
    year = asof[:4]
    iso = lambda d: f"{year}-{d[:2]}-{d[2:]}"
    new_days = {iso(d) for d in dates}

    # consistency check: hourly totals must equal model totals
    for (d, a), m in M.items():
        h = sum(H.get((d, a, 0), [0])) + sum(H.get((d, a, 1), [0]))
        if h != sum(m):
            sys.exit(f'hourly/model mismatch on {d} area {a}: {h} vs {sum(m)}')

    f, rows = read_csv('hourly.csv')
    rows = [r for r in rows if r['date'] not in new_days]
    for (d, a, s), v in sorted(H.items()):
        for h, q in enumerate(v):
            if q:
                rows.append({'date': iso(d), 'area': AREAS[a], 'series': 'iPhone 18' if s == 0 else 'iPhone N-', 'hour': h, 'qty': q})
    write_csv('hourly.csv', f, sorted(rows, key=lambda r: (r['date'], r['area'], r['series'], int(r['hour']))))

    f, rows = read_csv('area_model.csv')
    rows = [r for r in rows if r['date'] not in new_days]
    for (d, a), m in sorted(M.items()):
        row = {'date': iso(d), 'area': AREAS[a]}
        row.update({'m_' + k: v for k, v in zip(MODELS, m)})
        rows.append(row)
    write_csv('area_model.csv', f, sorted(rows, key=lambda r: (r['date'], r['area'])))

    f, rows = read_csv('shop_daily.csv')
    rows = [r for r in rows if r['date'] not in new_days]
    for s, vals in S.items():
        for i, v in enumerate(vals):
            if v != '-':
                a, b = v.split('/')
                rows.append({'date': iso(dates[i]), 'shop_code': '8010' + s, 'iph18': a, 'iphN': b})
    write_csv('shop_daily.csv', f, sorted(rows, key=lambda r: (r['date'], r['shop_code'])))

    if K:
        write_csv('stock_area.csv', ['area'] + ['s_' + m for m in MODELS],
                  [dict({'area': AREAS[a]}, **{'s_' + m: v for m, v in zip(MODELS, K[a])}) for a in sorted(K)])

    meta = {'asof': asof.replace(' ', 'T') + ':00+07:00', 'unmapped_units': unmapped}
    json.dump(meta, open(DATA / 'meta.json', 'w'), ensure_ascii=False)
    total = {d: sum(sum(m) for (dd, a), m in M.items() if dd == d) for d in dates}
    print('asof', asof, '| totals', total, '| unmapped', unmapped)


if __name__ == '__main__':
    main(sys.argv[1])
