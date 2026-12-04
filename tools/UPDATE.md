# How to refresh the data (used by the hourly scheduled task)

1. **Pull from inv.true.th in the user's Chrome**
   - Open a new tab at `http://inv.true.th/inventory/?menu=re/reports&param=daily_sales&shop_code=80100805&queue_id=_&channel=INTRANET` (the user is already signed in).
   - Run the whole of `tools/browser_extract.js` with the javascript tool. It fetches yesterday + today's sales and the current stock, then writes the payload into the page body.
   - Read the payload with the get-page-text tool and save it as `payload.txt`, exactly as shown, from the `ASOF` line to `END`.
2. **Merge:** `python3 tools/update_data.py payload.txt`. It replaces those days in `data/*.csv`, rewrites `data/stock_area.csv` and `data/meta.json`, and prints the day totals.
3. **Claude dashboard** (artifact `0ff97289-fa83-450a-934e-433ded5821a8`)
   - Upload each changed file with `upload_asset`: `area_model.csv`, `hourly.csv`, `shop_daily.csv`, `stock_area.csv`, `meta.json`.
   - For each dataset (`datasets/area_model`, `datasets/hourly`, `datasets/shop_daily`, `datasets/stock`, `datasets/meta`):
     - Read it with `db_get` to get its version.
     - Write it with `db_write` (`op: "update"`, `ifVersion`). Set `source.url` to the new `/_blob/...` url and `updated.at` to the ASOF time, with `updated.by` = "Claude".
4. **GitHub:** commit `data/` and push to `main`.
