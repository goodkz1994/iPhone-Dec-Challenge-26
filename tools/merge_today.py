"""Replace today's rows in data/dec_sales.csv with those from a Daily Sale CSV that holds today's bills only.
Usage: python3 tools/merge_today.py <daily_sales.csv> [YYYY-MM-DD]"""
import sys, csv, json, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); import prep_dec26 as P
DATA = P.DATA
with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp); P.DATA = tmp
    P.build_sales(sys.argv[1])
    new = list(csv.DictReader(open(tmp / (P.PFX() + '_sales.csv'))))
    meta = json.load(open(tmp / (P.PFX() + '_meta.json')))
day = sys.argv[2] if len(sys.argv) > 2 else meta['asof'][:10]
new = [r for r in new if r['date'] == day]
keep = [r for r in csv.DictReader(open(DATA / (P.PFX() + '_sales.csv'))) if r['date'] < day]
with open(DATA / (P.PFX() + '_sales.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['date', 'shop_code', 'cat', 'model', 'cap', 'hour', 'qty']); w.writeheader(); w.writerows(keep + new)
json.dump(meta, open(DATA / (P.PFX() + '_meta.json'), 'w'))
print('kept', len(keep), '| today rows', len(new), '|', meta)
