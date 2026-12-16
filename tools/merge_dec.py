"""Merge the small CSV from tools/browser_dec.js into data/dec_sales.csv.

Usage: python3 tools/merge_dec.py <tool-result-file>
The days the small CSV covers replace the same days in dec_sales.csv; earlier days are kept.
"""
import csv, json, re, sys, tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import prep_dec26 as P

DATA = P.DATA
text = Path(sys.argv[1]).read_text(encoding='utf-8', errors='replace')
m = re.search(r'DECCSV (\d\d)/(\d\d)/(\d{4}) (\d\d)/(\d\d)/(\d{4}) rows=(\d+)\n(.*?)\nEND', text, re.S)
if not m:
    sys.exit('no DECCSV block found')
d_from = f'{m[3]}-{m[2]}-{m[1]}'
body = m[8].replace('\\n', '\n').replace('\\"', '"')
rows = list(csv.reader(body.splitlines()))
if len(rows) - 1 != int(m[7]):
    sys.exit(f'row count mismatch: got {len(rows) - 1}, expected {m[7]}')

old = list(csv.DictReader(open(DATA / 'dec_sales.csv', encoding='utf-8')))
keep = [r for r in old if r['date'] < d_from]

# run the usual builder on the small file, into a scratch copy of data/
with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    (tmp / 'mini.csv').write_bytes('\n'.join(','.join('"' + c.replace('"', '""') + '"' for c in r) for r in rows).encode('cp874', errors='replace'))
    P.DATA = tmp
    P.build_sales(tmp / 'mini.csv')
    new = list(csv.DictReader(open(tmp / 'dec_sales.csv', encoding='utf-8')))
    meta = json.load(open(tmp / 'dec_meta.json'))

with open(DATA / 'dec_sales.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=['date', 'shop_code', 'cat', 'model', 'cap', 'hour', 'qty'])
    w.writeheader()
    for r in keep + new:
        w.writerow(r)
json.dump(meta, open(DATA / 'dec_meta.json', 'w'))
print('kept', len(keep), 'rows before', d_from, '| new', len(new), '| asof', meta['asof'])
