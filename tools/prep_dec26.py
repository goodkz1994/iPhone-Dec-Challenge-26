"""Build the Daily iPhone & iPad data (Dec26 / Jan27) from the Daily Sale export (company 1003, Date From 01/12/2026).

Usage:
  python3 tools/prep_dec26.py <daily_sales.csv> [--target <Target by Brand.xlsx>]

  python3 tools/prep_dec26.py --month 2027-01 <daily_sales.csv>   (Jan27 → data/jan_*)

Writes data/<m>_sales.csv (date, shop_code, cat, model, cap, hour, qty) and data/<m>_meta.json (m = dec / jan).
With --target it also rebuilds data/<m>_target.csv and data/<m>_shops.csv (only needed when the target file changes).
"""
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
# Month being tracked: data files are <prefix>_sales.csv etc. (dec = Dec26, jan = Jan27).
# Default follows today's Bangkok date; --month YYYY-MM overrides it.
MONTHS = {'2026-12': 'dec', '2027-01': 'jan'}
import time
MONTH = '2027-01' if time.strftime('%Y-%m', time.gmtime(time.time() + 7 * 3600)) >= '2027-01' else '2026-12'
def PFX(): return MONTHS[MONTH]


def norm_iphone_target(s):           # 'IPHONE 18 PROMAX 256GB' -> ('IPHONE', 'IPHONE 18 PRO MAX', '256GB')
    s = s.upper().strip()
    m = re.match(r'IPHONE (.+?) (\d+(?:GB|TB))$', s)
    if not m:
        return None
    fam = m.group(1).replace('PROMAX', 'PRO MAX')
    return 'IPHONE', 'iPhone ' + fam.title().replace('Pro Max', 'Pro Max'), m.group(2)


def norm_iphone_sale(desc):          # 'H/S,IPH 18PROMAX,256GB,RD,...'
    p = desc.split(',')
    if len(p) < 3 or not p[1].startswith('IPH '):
        return None
    fam = p[1][4:].strip()
    fam = re.sub(r'^(\d+)(PROMAX|PRO|PLUS|E)$', r'\1 \2', fam).replace('PROMAX', 'PRO MAX')
    cap = p[2].strip() if re.match(r'^\d+(GB|TB)$', p[2].strip()) else '-'
    return 'IPHONE', 'iPhone ' + fam.title(), cap


def ipad_family(line, size):
    line = line.upper()
    m = re.match(r'(AIR|PRO) \((M\d)\)', line)
    if m:
        return 'iPad %s %s %s' % (m.group(1).title(), size, m.group(2))
    if line.startswith('MINI'):
        return 'iPad ' + line.title()
    if line == 'A16':
        return 'iPad 11 A16'
    return 'iPad ' + line.title() + ((' ' + size) if size else '')


def norm_ipad_target(s):             # 'IPAD AIR 11 M4 WI-FI+CELLULAR 256GB'
    s = s.upper().strip()
    cell = 'CELLULAR' in s
    m = re.search(r'(\d+(?:GB|TB))$', s)
    if not m:
        return None
    cap = m.group(1)
    fam = re.sub(r'\s+', ' ', s.replace('WI-FI+CELLULAR', '').replace('WIFI+CELLULAR', '').replace('WI-FI', '').replace('WIFI', '').replace(cap, '')).strip()
    m = re.match(r'IPAD (AIR|PRO) (\d+) (M\d)$', fam)
    if m:
        fam = 'iPad %s %s %s' % (m.group(1).title(), m.group(2), m.group(3))
    elif fam.startswith('IPAD MINI'):
        fam = 'iPad Mini' + fam[9:]
    elif fam == 'IPAD 11 A16':
        fam = 'iPad 11 A16'
    else:
        fam = 'iPad' + fam[4:].title()
    return 'IPAD', fam + (' Cell' if cell else ''), cap


def norm_ipad_sale(desc):            # 'IPAD,AIR (M4),11,WIFI,256GB,...' / 'IPAD,MINI 8,CELL,128GB,...'
    p = [x.strip() for x in desc.split(',')]
    if len(p) < 4 or p[0] != 'IPAD':
        return None
    size = p[2] if re.match(r'^\d+(\.\d+)?$', p[2]) else ''
    rest = p[3:] if size else p[2:]
    cell = any(x.upper().startswith('CELL') for x in rest[:2])
    cap = next((x for x in rest[:3] if re.match(r'^\d+(GB|TB)$', x)), '-')
    return 'IPAD', ipad_family(p[1], size) + (' Cell' if cell else ''), cap


def build_target(xlsx):
    import openpyxl
    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)
    ws = wb.worksheets[0]
    it = ws.iter_rows(values_only=True)
    head = list(next(it))
    ix = {h: i for i, h in enumerate(head)}
    tgt, shops = defaultdict(float), {}
    for r in it:
        code = str(r[ix['SHOP_CODE']] or '').strip()
        if not code:
            continue
        shops.setdefault(code, {'shop_code': code, 'shop': r[ix['SHOP_NAME']], 'zone': r[ix['ZONE_AREA']], 'area': r[ix['REGION']],
                                'size': r[ix['SIZE_SHOP']], 'type_shop': r[ix['SHOP_TYPE']]})
        cat = r[ix['CUSTOM_CATEGORY']]
        if cat not in ('APPLE IPHONE', 'APPLE IPAD'):
            continue
        k = (norm_iphone_target if cat == 'APPLE IPHONE' else norm_ipad_target)(r[ix['CUSTOM_SUBMODEL']])
        if k:
            tgt[(code,) + k] += float(r[ix['OPERATION_TARGET_QTY']] or 0)
    # region group (BMA / UPC I / UPC II) from the challenge shop list when present
    rg = {}
    with open(DATA / 'shop_list.csv', encoding='utf-8') as f:
        for r in csv.DictReader(f):
            rg[r['shop_code']] = r['region_group']
    if PFX() != 'dec' and (DATA / 'dec_shops.csv').exists():
        with open(DATA / 'dec_shops.csv', encoding='utf-8') as f:
            for r in csv.DictReader(f):
                rg[r['shop_code']] = r['region']
    with open(DATA / (PFX() + '_shops.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['shop_code', 'shop', 'region', 'area', 'type_shop', 'size'])
        # a shop missing from the list takes the region group most shops of its Area have
        by_area = defaultdict(Counter)
        for s in shops.values():
            if s['shop_code'] in rg: by_area[s['area']][rg[s['shop_code']]] += 1
        for s in sorted(shops.values(), key=lambda s: s['shop_code']):
            reg = rg.get(s['shop_code']) or (by_area[s['area']].most_common(1)[0][0] if by_area[s['area']] else s['zone'])
            w.writerow([s['shop_code'], s['shop'], reg, s['area'], s['type_shop'], s['size']])
    with open(DATA / (PFX() + '_target.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['shop_code', 'cat', 'model', 'cap', 'target'])
        for (code, cat, fam, cap), v in sorted(tgt.items()):
            if v:
                w.writerow([code, cat, fam, cap, round(v, 3)])
    print('target', {c: round(sum(v for k, v in tgt.items() if k[1] == c)) for c in ('IPHONE', 'IPAD')}, 'shops', len(shops))


def build_sales(path):
    raw = Path(path).read_bytes()
    text = raw.decode('cp874', errors='replace')
    rows = list(csv.reader(text.splitlines()))
    head = rows[0]
    ix = {h: i for i, h in enumerate(head)}
    agg, latest = defaultdict(int), None
    for r in rows[1:]:
        if len(r) != len(head):
            continue
        d = r[ix['DESCRIPTION']]
        k = norm_iphone_sale(d) if d.startswith('H/S,IPH') else norm_ipad_sale(d) if d.startswith('IPAD,') else None
        if not k or r[ix['ORDER_STATUS']] != 'Payment' or r[ix['BILL_CREDIT_NO']].strip():
            continue
        try:
            q = int(float(r[ix['QTY']]))
            dt = datetime.strptime(r[ix['BILL_DATE']].strip(), '%m/%d/%Y %I:%M:%S %p')
        except ValueError:
            continue
        if q <= 0 or dt.strftime('%Y-%m') != MONTH:
            continue
        latest = dt if latest is None or dt > latest else latest
        agg[(dt.strftime('%Y-%m-%d'), r[ix['SHOP_CODE']].strip()) + k + (dt.hour,)] += q
    with open(DATA / (PFX() + '_sales.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['date', 'shop_code', 'cat', 'model', 'cap', 'hour', 'qty'])
        for k, v in sorted(agg.items()):
            w.writerow(list(k) + [v])
    json.dump({'asof': latest.strftime('%Y-%m-%dT%H:%M:00+07:00'), 'last_bill': latest.strftime('%Y-%m-%d %H:%M')},
              open(DATA / (PFX() + '_meta.json'), 'w'))
    by = defaultdict(int)
    for (d, s, c, m, cap, h), v in agg.items():
        by[(d, c)] += v
    print('last bill', latest, '| per day', dict(sorted(by.items())))


if __name__ == '__main__':
    a = sys.argv[1:]
    if '--month' in a:
        i = a.index('--month'); MONTH = a[i + 1]; del a[i:i + 2]
    print('month', MONTH, '->', PFX() + '_*')
    if '--target' in a:
        i = a.index('--target'); build_target(a[i + 1]); del a[i:i + 2]
    if a:
        build_sales(a[0])
