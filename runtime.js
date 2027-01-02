// Minimal stand-alone runtime for the dashboard scripts (tk_calc.js / tk_draw.js).
// It loads the CSV files in ./data, runs the calculations and fills every [data-draw] element.
(function () {
  const SOURCES = {
    area_model: 'data/area_model.csv',
    hourly: 'data/hourly.csv',
    shop_daily: 'data/shop_daily.csv',
    stock: 'data/stock_area.csv',
    targets: 'data/area_target_day.csv',
    shops: 'data/shop_list.csv',
    meta: 'data/meta.json',
    dec_sales: 'data/dec_sales.csv',
    dec_target: 'data/dec_target.csv',
    dec_shops: 'data/dec_shops.csv',
    dec_meta: 'data/dec_meta.json',
    wk_target: 'data/wk_target.csv',
    jan_sales: 'data/jan_sales.csv',
    jan_target: 'data/jan_target.csv',
    jan_shops: 'data/jan_shops.csv',
    jan_meta: 'data/jan_meta.json'
  };
  const raw = {}, status = {}, calcs = {}, order = [], draws = {}, onDataFns = [], cache = {};
  const DEFAULT_PARAMS = { period: 'dec', dcat: 'IPHONE' };   // the page opens on Performance iPhone Jan27 (Dec26 pages sit in the ⋯ menu)
  let params = Object.assign({}, DEFAULT_PARAMS), loaded = false;
  document.title = 'iPhone Jan 27';

  const computeCalc = (id) => {
    if (cache[id] !== undefined) return cache[id];
    const c = calcs[id];
    const args = c.inputs.map((k) => (raw[k] !== undefined ? raw[k] : computeCalc(k)));
    cache[id] = c.fn(...args);
    return cache[id];
  };
  const recompute = () => {
    Object.keys(cache).forEach((k) => { delete cache[k]; });
    if (!loaded) return;
    order.forEach((id) => { try { computeCalc(id); } catch (e) { console.error('calc', id, e); cache[id] = null; } });
  };
  const runDraw = (name) => {
    const fn = draws[name];
    if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { try { fn(el); } catch (e) { console.error('draw', name, e); } });
  };
  const render = () => {
    onDataFns.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    Object.keys(draws).forEach(runDraw);
  };

  window.dash = {
    colors: ['#e4002b', '#ff8a96', '#9a0019', '#ffb3bd'],
    calc(id, o) { calcs[id] = o; order.push(id); },
    params() { return Object.assign({}, params); },
    setParams(p) { Object.assign(params, p); recompute(); render(); },
    resetParams() { params = Object.assign({}, DEFAULT_PARAMS); recompute(); render(); },
    onData(fn) { onDataFns.push(fn); },
    draw(name, fn) { if (fn) draws[name] = fn; else runDraw(name); },
    data(id) {
      if (id in SOURCES) return { status: status[id] || 'loading', data: raw[id] !== undefined ? raw[id] : [] };
      if (calcs[id]) {
        if (!loaded) return { status: 'loading', data: null };
        const v = cache[id];
        return v == null ? { status: 'error', data: null } : { status: 'ok', data: v };
      }
      return { status: 'missing', data: [] };
    }
  };

  // Downloads: save straight from the browser
  window.claude = {
    use: async (name) => (name !== 'downloads' ? null : {
      save: async ({ filename, data }) => {
        const blob = data instanceof Blob ? data : new Blob([data], { type: /\.csv$/.test(filename) ? 'text/csv;charset=utf-8' : 'application/octet-stream' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = filename;
        document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        return { status: 'saved' };
      }
    })
  };

  Promise.all(Object.entries(SOURCES).map(async ([k, url]) => {
    status[k] = 'loading';
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) throw new Error(url + ' ' + r.status);
      const t = await r.text();
      raw[k] = url.endsWith('.json') ? JSON.parse(t) : d3.csvParse(t);
      status[k] = 'ok';
    } catch (e) { console.error(e); status[k] = 'error'; }
  })).then(() => { loaded = true; recompute(); render(); });

  window.addEventListener('DOMContentLoaded', render);
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 150); });
})();
