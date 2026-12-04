# How to refresh the data (used by the hourly scheduled task)

1. **Pull from inv.true.th in the user's Chrome**
   - Open a new tab at `http://inv.true.th/inventory/?menu=re/reports&param=daily_sales&shop_code=80100805&queue_id=_&channel=INTRANET` (the user is already signed in).
   - In that tab, run with the javascript tool:
     `const s = await (await fetch('https://raw.githubusercontent.com/goodkz1994/iPhone-Dec-Challenge-26/main/tools/browser_extract.js?' + Date.now(), {cache: 'no-store'})).text(); await eval(s)`
   - The result is padded past 50 KB, so the tool saves it to a file. That file is `payload.txt` for step 2.
   - The script pulls yesterday + today's sales and the current stock.
2. **Merge:** `python3 tools/update_data.py <saved result file>`. It replaces those days in `data/*.csv`, rewrites `data/stock_area.csv` and `data/meta.json`, and prints the day totals.
3. **Claude dashboard** (artifact `0ff97289-fa83-450a-934e-433ded5821a8`)
   - Upload each changed file with `upload_asset`: `area_model.csv`, `hourly.csv`, `shop_daily.csv`, `stock_area.csv`, `meta.json`.
   - For each dataset (`datasets/area_model`, `datasets/hourly`, `datasets/shop_daily`, `datasets/stock`, `datasets/meta`):
     - Read it with `db_get` to get its version.
     - Write it with `db_write` (`op: "update"`, `ifVersion`). Set `source.url` to the new `/_blob/...` url and `updated.at` to the ASOF time, with `updated.by` = "Claude".
4. **GitHub:** commit `data/` and push to `main`.
