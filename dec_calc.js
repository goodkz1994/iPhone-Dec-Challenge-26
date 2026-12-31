// ===== Daily iPhone & iPad — Performance pages per month (Jan27 = default, Dec26 kept in the ⋯ menu) =====
// Month target per shop × model comes from Target by Brand of that month.
// Dec26: phased by week 8-7-7-9 (days 1–8, 9–15, 16–22, 23–31) with a weekly share per iPhone / iPad, split evenly over each week's days.
// Jan27: the file gives no weekly phasing, so the month target is split evenly across the 31 days (same 8-7-7-9 week labels).
const monDays = (y) => Array.from({ length: 31 }, (_, i) => y + '-' + String(i + 1).padStart(2, '0'));
TK.MON = {
  dec: { key: 'dec', y: '2026-12', name: 'Dec', th: 'ธ.ค.', tag: 'Dec26', weeks: [[1, 8], [9, 15], [16, 22], [23, 31]],
    share: { IPHONE: [0.2493, 0.2237, 0.2029, 0.3241], IPAD: [0.29, 0.24, 0.23, 0.24] }, days: monDays('2026-12'), CATS: ['IPHONE', 'IPAD'] },
  jan: { key: 'jan', y: '2027-01', name: 'Jan', th: 'ม.ค.', tag: 'Jan27', weeks: [[1, 8], [9, 15], [16, 22], [23, 31]],
    share: { IPHONE: [8 / 31, 7 / 31, 7 / 31, 9 / 31], IPAD: [8 / 31, 7 / 31, 7 / 31, 9 / 31] }, days: monDays('2027-01'), CATS: ['IPHONE', 'IPAD'] }
};
// the month shown follows the dmon parameter (week pages WK51 / WK52 are December's)
Object.defineProperty(TK, 'DEC', { configurable: true, get() { return TK.MON[TK.decP().mon]; } });
Object.assign(TK, {
  decWE(d) { const w = new Date(d + 'T00:00:00Z').getUTCDay(); return w === 0 || w === 6; },
  decWeek(d, M) { M = M || TK.DEC; const n = +d.slice(8, 10); return M.weeks.findIndex(([a, b]) => n >= a && n <= b); },
  decDayShare(cat, d, M) { M = M || TK.DEC; const w = TK.decWeek(d, M), [a, b] = M.weeks[w]; return M.share[cat][w] / (b - a + 1); },
  decCumShare(cat, d, M) { M = M || TK.DEC; return d3.sum(M.days.filter((x) => x <= d), (x) => TK.decDayShare(cat, x, M)); },
  // inputs of every month page: Dec26 datasets, wk_target, then Jan27 datasets; returns [sales, target, shops, meta, wk] of the month shown
  decPick(A) { return TK.decP().mon === 'jan' ? [A[5], A[6], A[7], A[8], A[4]] : A.slice(0, 5); },
  decP() {
    const p = dash.params() || {};
    const wk = ['WK51', 'WK52'].includes(p.dwk) ? p.dwk : '';
    const mon = wk || p.dmon === 'dec' ? 'dec' : 'jan';
    return { wk, mon, cat: wk ? 'IPHONE' : ['IPHONE', 'IPAD', 'ALL'].includes(p.dcat) ? p.dcat : 'IPHONE', day: p.dday || '', region: p.dregion || '', area: p.darea || '', type: p.dtype || '', rank: p.drank === 'm' ? 'm' : 'day' };
  },
  // Filters the rows once per parameter set; every Dec26 calc uses the same result
  // Tactical weekly target (WK51 = Mon 14 – Sun 20 Dec): area × day from the Tactical Target file, split to shops by %Portion
  // WK52 = Mon 21 – Sun 27 Dec: every shop's WK51 target on the same weekday × 3
  WK: { WK51: { start: '2026-12-14', end: '2026-12-20', label: 'WK51', range: '14–20 Dec' }, WK52: { start: '2026-12-21', end: '2026-12-27', label: 'WK52', range: '21–27 Dec' } },
  wkDays(w) { const o = []; for (let d = w.start; d <= w.end; d = TK.addDays(d, 1)) o.push(d); return o; },
  decPrep(sales, target, shops, meta, wk) {
    const P = TK.decP();
    const key = JSON.stringify(P);
    const hit = TK._dec;
    if (hit && hit.key === key && hit.sales === sales && hit.target === target && hit.shops === shops && hit.meta === meta && hit.wk === wk) return hit.v;
    const shopMap = new Map(shops.map((s) => [String(s.shop_code), s]));
    const okShop = (code) => {
      const s = shopMap.get(String(code));
      return !!s && (!P.region || s.region === P.region) && (!P.area || s.area === P.area) && (!P.type || s.type_shop === P.type);
    };
    const okCat = (c) => P.cat === 'ALL' || c === P.cat;
    const latest = sales.reduce((m, r) => (r.date > m ? r.date : m), TK.DEC.days[0]);
    const W = P.wk ? TK.WK[P.wk] : null;
    // week pages open on today (Bangkok) even before today's first bill, so today's target shows
    const todayBkk = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    const reach = W && todayBkk > latest ? todayBkk : latest;
    const last = W ? (reach < W.end ? reach : W.end) : latest;
    const day = W ? (P.day && P.day >= W.start && P.day <= last ? P.day : (last < W.start ? W.start : last)) : (P.day && P.day.startsWith(TK.DEC.y) && P.day <= latest ? P.day : latest);
    const asof = String((meta && meta.asof) || '');
    const now = Number(asof.slice(11, 13)) + Number(asof.slice(14, 16)) / 60;
    const partial = day === latest && asof.slice(0, 10) === latest;
    const frac = partial ? Math.max(0.05, Math.min(1, (now - 10) / 10)) : 1;
    const cats = P.cat === 'ALL' ? TK.DEC.CATS : [P.cat];
    const cum = {}, ds = {};
    TK.DEC.CATS.forEach((c) => { cum[c] = TK.decCumShare(c, day); ds[c] = TK.decDayShare(c, day); });
    const unmapped = d3.sum(sales.filter((r) => okCat(r.cat) && !shopMap.has(String(r.shop_code)) && r.date <= day), (r) => +r.qty);
    const v = {
      P, day, latest, asof, frac, partial, cats, cum, ds, shopMap, unmapped,
      span: 31, elapsed: (+day.slice(8, 10) - 1) + frac,
      S: sales.filter((r) => okCat(r.cat) && okShop(r.shop_code) && r.date <= day),
      T: target.filter((r) => okCat(r.cat) && okShop(r.shop_code))
    };
    if (W) {
      // week mode: targets are per shop per day; actuals count only from the week's Monday
      const days = TK.wkDays(W), idx = days.indexOf(day);
      const rows = (wk || []).filter((r) => r.week === P.wk && okShop(r.shop_code));
      const per = new Map(), tDay = {};
      days.forEach((d) => { tDay[d] = 0; });
      rows.forEach((r) => {
        const k = String(r.shop_code), t = +r.target;
        if (!per.has(k)) per.set(k, { shop_code: k, cat: 'IPHONE', model: '', cap: '', wk: true, target: 0, t_td: 0, t_d: 0 });
        const o = per.get(k); o.target += t; if (r.date <= day) o.t_td += t; if (r.date === day) o.t_d += t;
        if (tDay[r.date] != null) tDay[r.date] += t;
      });
      Object.assign(v, { W, days, tDay, T: [...per.values()], span: 7, elapsed: Math.max(0, idx) + (day > latest ? 0 : frac),
        S: sales.filter((r) => r.cat === 'IPHONE' && okShop(r.shop_code) && r.date >= W.start && r.date <= day),
        unmapped: d3.sum(sales.filter((r) => r.cat === 'IPHONE' && !shopMap.has(String(r.shop_code)) && r.date >= W.start && r.date <= day), (r) => +r.qty) });
    }
    TK._dec = { key, sales, target, shops, meta, wk, v };
    return v;
  },
  decMetrics(g, X) {
    const r1 = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 10) / 10);
    // day target shown as a whole number, and %Ach / Gap of the day use that same number so the row adds up
    g.t_d_raw = g.t_d_raw ?? g.t_d;
    g.t_m = Math.round(g.t_m); g.t_td = Math.round(g.t_td); g.t_d = Math.round(g.t_d_raw);
    g.ach_m = g.t_m ? r1(g.a_m / g.t_m * 100) : null;
    g.ach_td = g.t_td ? r1(g.a_m / g.t_td * 100) : null;
    g.gap_td = g.a_m - g.t_td;
    g.rr_m = X.elapsed > 0 ? Math.round(g.a_m / X.elapsed * X.span) : 0;
    g.rr_m_pct = g.t_m ? r1(g.rr_m / g.t_m * 100) : null;
    g.ach_d = g.t_d ? r1(g.a_d / g.t_d * 100) : null;
    g.rr_d = Math.round(g.a_d / X.frac);
    g.rr_d_pct = g.t_d ? r1(g.rr_d / g.t_d * 100) : null;
    g.gap_d = Math.round(g.a_d - g.t_d);
    return g;
  },
  decGroup(X, keyOf, extra) {
    const agg = new Map();
    const get = (k, r) => {
      if (!agg.has(k)) agg.set(k, Object.assign({ key: k, t_m: 0, t_td: 0, t_d: 0, a_m: 0, a_d: 0 }, extra ? extra(r) : {}));
      return agg.get(k);
    };
    X.T.forEach((r) => { const k = keyOf(r); if (k == null) return; const g = get(k, r), v = +r.target; g.t_m += v; g.t_td += r.wk ? r.t_td : v * X.cum[r.cat]; g.t_d += r.wk ? r.t_d : v * X.ds[r.cat]; });
    X.S.forEach((r) => { const k = keyOf(r); if (k == null) return; const g = get(k, r), q = +r.qty; g.a_m += q; if (r.date === X.day) g.a_d += q; });
    const rows = [...agg.values()].map((g) => TK.decMetrics(g, X));
    const tot = TK.decMetrics({ key: 'TOTAL', t_m: d3.sum(rows, (g) => g.t_m), t_td: d3.sum(rows, (g) => g.t_td), t_d: d3.sum(rows, (g) => g.t_d_raw), a_m: d3.sum(rows, (g) => g.a_m), a_d: d3.sum(rows, (g) => g.a_d) }, X);
    return { rows, tot };
  }
});

const DEC_IN = ['dec_sales', 'dec_target', 'dec_shops', 'dec_meta', 'wk_target', 'jan_sales', 'jan_target', 'jan_shops', 'jan_meta'];

dash.calc('dec_kpi', {
  inputs: DEC_IN,
  title: 'iPhone & iPad Dec26 — ตัวเลขสรุป',
  description: 'เดือน: Target เดือน, Actual MTD (ถึงวันที่เลือก), %Ach, Target ถึงวันที่เลือกตามสัดส่วน 8-7-7-9, Runrate (ยอดเฉลี่ยต่อวันที่ผ่านไป × 31) และ %Runrate · วัน: Target วัน, Actual, %Ach, Runrate (ยอดวันนี้ ÷ สัดส่วนเวลาร้านที่ผ่านไป 10:00–20:00) และ %Runrate',
  fn: (...A) => {
    const [sales, target, shops, meta, wk] = TK.decPick(A);
    const X = TK.decPrep(sales, target, shops, meta, wk);
    const { tot } = TK.decGroup(X, () => 'all');
    const d = new Date(X.day + 'T00:00:00Z');
    return [Object.assign(tot, {
      day: X.day, latest: X.latest, partial: X.partial, frac_pct: Math.round(X.frac * 100),
      mode: X.W ? 'wk' : 'm', wk_label: X.W ? X.W.label : '', wk_range: X.W ? X.W.range : '',
      day_label: TK.DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + TK.DEC.name, week: X.W ? X.W.label : 'W' + (TK.decWeek(X.day) + 1),
      asof_label: X.asof ? X.asof.slice(8, 10) + '/' + X.asof.slice(5, 7) + ' ' + X.asof.slice(11, 16) : '— (ยังไม่มียอด)',
      cat_label: X.P.cat === 'ALL' ? 'iPhone + iPad' : X.P.cat === 'IPAD' ? 'iPad' : 'iPhone',
      page_title: X.W ? 'iPhone ' + X.W.label + ' (' + X.W.range + ')' : 'Performance ' + (X.P.cat === 'ALL' ? 'iPhone + iPad' : X.P.cat === 'IPAD' ? 'iPad' : 'iPhone') + ' ' + TK.DEC.tag,
      mon: TK.DEC.key, mon_name: TK.DEC.name, mon_tag: TK.DEC.tag,
      rank: X.P.rank, rank_label: X.P.rank === 'm' ? (X.W ? '%Ach Week' : '%Ach Month') : '%Ach Day',
      scope: [X.P.region, X.P.area, X.P.type].filter(Boolean).join(' · ') || 'ทั้งหมด (Retail WW)',
      need_per_day: Math.max(0, Math.ceil((tot.t_m - tot.a_m) / Math.max(1, (X.W ? (X.latest < X.W.start ? 7 : 7 - (X.days.indexOf(X.day) + 1)) : 31 - +X.day.slice(8, 10)) + (X.partial ? 1 - X.frac : 0)))),
      unmapped: X.unmapped,
      t_d_show: Math.round(tot.t_d), gap_d_show: Math.round(tot.a_d - tot.t_d)
    })];
  }
});

dash.calc('dec_daily', {
  inputs: DEC_IN,
  title: 'iPhone & iPad Dec26 — รายวัน',
  description: 'ทุกวันของเดือน: Target วันตาม 8-7-7-9, Actual, %Ach และยอดสะสม',
  fn: (...A) => {
    const [sales, target, shops, meta, wk] = TK.decPick(A);
    const X = TK.decPrep(sales, target, shops, meta, wk);
    const tCat = {}; X.cats.forEach((c) => { tCat[c] = d3.sum(X.T.filter((r) => r.cat === c), (r) => +r.target); });
    const all = sales.filter((r) => (X.P.cat === 'ALL' || r.cat === X.P.cat));
    const byDay = d3.rollup(all.filter((r) => { const s = X.shopMap.get(String(r.shop_code)); return s && (!X.P.region || s.region === X.P.region) && (!X.P.area || s.area === X.P.area) && (!X.P.type || s.type_shop === X.P.type); }), (v) => d3.sum(v, (r) => +r.qty), (r) => r.date);
    let ct = 0, ca = 0;
    return (X.W ? X.days : TK.DEC.days).map((d) => {
      const dd = new Date(d + 'T00:00:00Z');
      const t = X.W ? X.tDay[d] : d3.sum(X.cats, (c) => tCat[c] * TK.decDayShare(c, d));
      const has = d <= X.latest;
      const a = has ? (byDay.get(d) || 0) : null;
      ct += t; if (has) ca += a;
      return {
        date: d, label: String(dd.getUTCDate()), dow: TK.DOW[dd.getUTCDay()], week: X.W ? X.W.label : 'W' + (TK.decWeek(d) + 1), we: TK.decWE(d), gap: has ? Math.round(a - t) : null,
        target: Math.round(t), actual: a, ach: has && t ? Math.round(a / t * 1000) / 10 : null,
        cum_target: Math.round(ct), cum_actual: has ? ca : null, cum_ach: has && ct ? Math.round(ca / ct * 1000) / 10 : null,
        selected: d === X.day, partial: d === X.latest && X.partial
      };
    });
  }
});

dash.calc('dec_week', {
  inputs: DEC_IN,
  title: 'iPhone & iPad Dec26 — รายสัปดาห์ (8-7-7-9)',
  description: 'แต่ละสัปดาห์: % share, Target, Actual และ %Ach',
  fn: (...A) => {
    const [sales, target, shops, meta, wk] = TK.decPick(A);
    const X = TK.decPrep(sales, target, shops, meta, wk);
    if (X.W) return [];
    const all = sales.filter((r) => (X.P.cat === 'ALL' || r.cat === X.P.cat) && (() => { const s = X.shopMap.get(String(r.shop_code)); return s && (!X.P.region || s.region === X.P.region) && (!X.P.area || s.area === X.P.area) && (!X.P.type || s.type_shop === X.P.type); })());
    return TK.DEC.weeks.map(([a, b], w) => {
      const from = TK.DEC.y + '-' + String(a).padStart(2, '0'), to = TK.DEC.y + '-' + String(b).padStart(2, '0');
      const t = d3.sum(X.T, (r) => +r.target * TK.DEC.share[r.cat][w]);
      const act = d3.sum(all.filter((r) => r.date >= from && r.date <= to), (r) => +r.qty);
      const started = from <= X.latest, done = to < X.latest || (to === X.latest && !X.partial);
      return {
        week: 'W' + (w + 1), range: a + '–' + b + ' ' + TK.DEC.name, days: b - a + 1,
        share: X.P.cat === 'ALL' ? null : Math.round(TK.DEC.share[X.P.cat][w] * 100),
        target: Math.round(t), actual: started ? act : null, ach: started && t ? Math.round(act / t * 1000) / 10 : null,
        status: done ? 'จบสัปดาห์' : started ? 'กำลังขาย' : 'ยังไม่เริ่ม'
      };
    });
  }
});

const decDim = (id, title, keyOf, extra, sortBy) => dash.calc(id, {
  inputs: DEC_IN,
  title,
  description: 'Target เดือน / Target ถึงวันที่เลือก (8-7-7-9) / Actual MTD / %Ach / Runrate / %Runrate และ Target วัน / Actual / %Ach / Runrate / %Runrate ของวันที่เลือก',
  fn: (...A) => {
    const [sales, target, shops, meta, wk] = TK.decPick(A);
    const X = TK.decPrep(sales, target, shops, meta, wk);
    const { rows, tot } = TK.decGroup(X, (r) => keyOf(r, X), extra ? (r) => extra(r, X) : null);
    // Rank toggle: %Ach Day (actual of the selected day vs its target) or %Ach Month (Actual MTD vs target to date)
    const byDay = X.P.rank !== 'm';
    rows.sort(sortBy || (byDay ? ((a, b) => (b.ach_d ?? -1) - (a.ach_d ?? -1) || b.a_d - a.a_d) : ((a, b) => (b.ach_td ?? -1) - (a.ach_td ?? -1) || b.a_m - a.a_m)));
    if (!sortBy) rows.forEach((r, i) => { r.rank = i + 1; });
    return rows.concat([Object.assign(tot, { label: 'TOTAL', total: true })]);
  }
});
const decShopOf = (r, X) => X.shopMap.get(String(r.shop_code)) || {};
decDim('dec_region', 'iPhone & iPad Dec26 — By Region', (r, X) => decShopOf(r, X).region, (r, X) => ({ label: decShopOf(r, X).region }));
decDim('dec_area', 'iPhone & iPad Dec26 — By Area', (r, X) => decShopOf(r, X).area, (r, X) => ({ label: decShopOf(r, X).area, region: decShopOf(r, X).region }));
decDim('dec_type', 'iPhone & iPad Dec26 — By Type Shop', (r, X) => decShopOf(r, X).type_shop, (r, X) => ({ label: decShopOf(r, X).type_shop }));
decDim('dec_shop', 'iPhone & iPad Dec26 — By Shop', (r) => String(r.shop_code), (r, X) => {
  const s = decShopOf(r, X); return { label: s.shop || r.shop_code, shop_code: String(r.shop_code), area: s.area, region: s.region, type_shop: s.type_shop, size: s.size };
});
decDim('dec_model', 'iPhone & iPad Dec26 — By Model', (r) => r.wk ? null : r.cat + '|' + r.model + '|' + r.cap, (r) => ({ label: r.model + ' ' + r.cap, cat: r.cat, family: r.model, cap: r.cap }),
  (a, b) => (a.cat === b.cat ? 0 : a.cat === 'IPHONE' ? -1 : 1) || b.t_m - a.t_m || b.a_m - a.a_m);

dash.calc('dec_opts', {
  inputs: ['dec_shops', 'dec_sales', 'jan_shops', 'jan_sales'],
  title: 'iPhone & iPad — ตัวเลือกตัวกรอง',
  description: 'รายการ Region, Area, Type Shop และวันที่มียอดขาย (ของเดือนที่แสดง) สำหรับตัวเลือกด้านบน',
  fn: (decShops, decSales, janShops, janSales) => {
    const P = TK.decP();
    const [shops, sales] = P.mon === 'jan' ? [janShops, janSales] : [decShops, decSales];
    const uniq = (a) => [...new Set(a.filter(Boolean))].sort();
    const out = [];
    uniq(shops.map((s) => s.region)).forEach((v) => out.push({ kind: 'region', value: v }));
    uniq(shops.filter((s) => !P.region || s.region === P.region).map((s) => s.area)).forEach((v) => out.push({ kind: 'area', value: v }));
    uniq(shops.map((s) => s.type_shop)).forEach((v) => out.push({ kind: 'type', value: v }));
    const W = P.wk ? TK.WK[P.wk] : null;
    uniq(sales.map((r) => r.date).filter((d) => !W || (d >= W.start && d <= W.end))).forEach((v) => out.push({ kind: 'day', value: v }));
    return out;
  }
});
decDim('dec_family', 'iPhone & iPad Dec26 — By Model (รุ่น)', (r) => r.wk ? null : r.cat + '|' + r.model, (r) => ({ label: r.model, cat: r.cat }),
  (a, b) => (a.cat === b.cat ? 0 : a.cat === 'IPHONE' ? -1 : 1) || b.t_m - a.t_m || b.a_m - a.a_m);

// ===== Trends Daily Sale + Hourly Sales by Area (Dec26 tabs) =====
TK.decSeries = (cat) => (cat === 'IPAD' ? ['iPad', 'iPad Air', 'iPad mini', 'iPad Pro'] : cat === 'IPHONE' ? ['iPhone 18', 'iPhone N-'] : ['iPhone', 'iPad']);
TK.decSeriesOf = (cat, r) => {
  if (cat === 'ALL') return r.cat === 'IPAD' ? 1 : 0;
  if (cat === 'IPHONE') return /^iPhone (18|Duo)/.test(r.model) ? 0 : 1;
  return /Air/i.test(r.model) ? 1 : /Mini/i.test(r.model) ? 2 : /Pro/i.test(r.model) ? 3 : 0;
};
TK.decOkRow = (X) => (r) => {
  if (X.P.cat !== 'ALL' && r.cat !== X.P.cat) return false;
  const s = X.shopMap.get(String(r.shop_code));
  return !!s && (!X.P.region || s.region === X.P.region) && (!X.P.area || s.area === X.P.area) && (!X.P.type || s.type_shop === X.P.type);
};
dash.calc('dec_trend', {
  inputs: DEC_IN,
  title: 'iPhone & iPad Dec26 — Trends Daily Sale',
  description: 'ยอดขายรายวันทั้งเดือน แยกกลุ่มรุ่น (iPhone 18 = 18 Pro / 18 Pro Max / Duo, iPhone N- = รุ่นอื่น · iPad แยก iPad / Air / mini / Pro) เทียบ Target วันตาม 8-7-7-9',
  fn: (...A) => {
    const [sales, target, shops, meta, wk] = TK.decPick(A);
    const X = TK.decPrep(sales, target, shops, meta, wk);
    const ok = TK.decOkRow(X), ser = TK.decSeries(X.P.cat);
    const tCat = {}; X.cats.forEach((c) => { tCat[c] = d3.sum(X.T.filter((r) => r.cat === c), (r) => +r.target); });
    const by = new Map();
    sales.forEach((r) => { if (!ok(r)) return; const k = r.date + '|' + TK.decSeriesOf(X.P.cat, r); by.set(k, (by.get(k) || 0) + +r.qty); });
    return (X.W ? X.days : TK.DEC.days).map((d) => {
      const dd = new Date(d + 'T00:00:00Z'), has = d <= X.latest;
      const row = { date: d, label: dd.getUTCDate() + ' ' + TK.DEC.name, dow: TK.DOW[dd.getUTCDay()], we: TK.decWE(d), has, selected: d === X.day, partial: d === X.latest && X.partial,
        target: Math.round(X.W ? X.tDay[d] : d3.sum(X.cats, (c) => tCat[c] * TK.decDayShare(c, d))), series: ser.join('|') };
      ser.forEach((_, i) => { row['s' + i] = has ? (by.get(d + '|' + i) || 0) : null; });
      row.total = has ? d3.sum(ser, (_, i) => row['s' + i]) : null;
      return row;
    });
  }
});
dash.calc('dec_hourly', {
  inputs: DEC_IN,
  title: 'iPhone & iPad Dec26 — Hourly Sales by Area',
  description: 'ยอดขายรายชั่วโมงของวันที่เลือก แยกตาม Area (ตามเวลาออกบิล) ≤10 = ก่อน 11 โมง, 20+ = ตั้งแต่ 2 ทุ่ม',
  fn: (...A) => {
    const [sales, target, shops, meta, wk] = TK.decPick(A);
    const X = TK.decPrep(sales, target, shops, meta, wk);
    const ok = TK.decOkRow(X);
    const H = ['h10', 'h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h17', 'h18', 'h19', 'h20'];
    const hk = (h) => 'h' + Math.min(20, Math.max(10, +h));
    const rows = new Map();
    const areas = [...new Set([...X.shopMap.values()].filter((s) => (!X.P.region || s.region === X.P.region) && (!X.P.area || s.area === X.P.area) && (!X.P.type || s.type_shop === X.P.type)).map((s) => s.area).filter(Boolean))].sort();
    areas.forEach((a) => { const o = { label: a, total: 0 }; H.forEach((h) => { o[h] = 0; }); rows.set(a, o); });
    sales.forEach((r) => {
      if (r.date !== X.day || !ok(r)) return;
      const a = X.shopMap.get(String(r.shop_code)).area, o = rows.get(a); if (!o) return;
      o[hk(r.hour)] += +r.qty; o.total += +r.qty;
    });
    const out = [...rows.values()];
    const tot = { label: 'TOTAL', is_total: true, total: d3.sum(out, (o) => o.total) };
    H.forEach((h) => { tot[h] = d3.sum(out, (o) => o[h]); });
    return out.concat([tot]);
  }
});

// ===== สรุปรายรุ่นรายวัน Dec26 (same layout as the 5–11 Dec page), iPhone WW, from 13 Dec =====
TK.MSD_MODEL = { 'iPhone 18 Pro': '18P', 'iPhone 18 Pro Max': '18PM', 'iPhone Duo': 'DUO', 'iPhone 17': '17', 'iPhone Air': 'AIR', 'iPhone 17 Pro': '17P', 'iPhone 17 Pro Max': '17PM' };
dash.calc('model_summary_dec', {
  inputs: ['dec_sales', 'dec_target', 'dec_meta'],
  title: 'สรุปรายรุ่นรายวัน Dec26 (iPhone WW)',
  description: 'ต่อวันตั้งแต่ 1 Dec และต่อรุ่น: Target (เป้าเดือนของรุ่นจากไฟล์ Target by Brand × สัดส่วนวันตาม 8-7-7-9 ปัดเป็นจำนวนเต็มให้รวมเท่าเป้าวัน), Actual, %ACH, ยอดวันเดียวกันของสัปดาห์ก่อน (ทั้งวัน) และ %WoW · 15 / N- = รุ่นอื่น',
  fn: (sales, target, meta) => {
    const COLS = ['18P', '18PM', 'DUO', '17', 'AIR', '17P', '17PM', 'OTH'];
    const S18 = ['18P', '18PM', 'DUO'];
    const key = (m) => TK.MSD_MODEL[m] || 'OTH';
    const ip = sales.filter((r) => r.cat === 'IPHONE');
    const latest = ip.reduce((m, r) => (r.date > m ? r.date : m), '2026-12-01');
    const asof = ((Array.isArray(meta) ? meta[0] : meta) || {}).asof || '';
    const by = new Map(); ip.forEach((r) => { const k = r.date + '|' + key(r.model); by.set(k, (by.get(k) || 0) + +r.qty); });
    const sumOn = (d, m) => by.get(d + '|' + m) || 0;
    const mt = {}; COLS.forEach((m) => { mt[m] = 0; });
    target.filter((r) => r.cat === 'IPHONE').forEach((r) => { mt[key(r.model)] += +r.target; });
    const split = (share) => {
      const T = Math.round(d3.sum(COLS, (m) => mt[m]) * share);
      const ex = COLS.map((m) => { const e = mt[m] * share; return { m, e, b: Math.floor(e) }; });
      const left = T - d3.sum(ex, (x) => x.b);
      [...ex].sort((a, b) => (b.e - b.b) - (a.e - a.b)).slice(0, Math.max(0, left)).forEach((x) => { x.b += 1; });
      const o = {}; ex.forEach((x) => { o[x.m] = x.b; }); return o;
    };
    const ach = (a, t) => (a == null || !t ? null : Math.round(a / t * 1000) / 10);
    const wow = (a, l) => (a == null || !l ? null : Math.round((a / l - 1) * 100));
    const next = TK.addDays(latest, 1);
    const M = TK.MON.dec;
    return M.days.map((d) => {
      const dd = new Date(d + 'T00:00:00Z'), lw = TK.addDays(d, -7), has = d <= latest;
      const T = split(TK.decDayShare('IPHONE', d, M));
      const row = { date: d, label: TK.DOW[dd.getUTCDay()] + ' ' + dd.getUTCDate() + '/12', period: TK.decWE(d) ? 'Weekend' : 'Weekday', week: 'W' + (TK.decWeek(d, M) + 1),
        has_data: has, partial: d === latest && asof.slice(0, 10) === latest && asof.slice(11, 13) < '21', show: d <= next };
      const noLW = lw < '2026-12-01';   // last week falls in November, which this file does not hold
      const put = (k, t, a, l) => { if (noLW) l = null; row['t_' + k] = t; row['a_' + k] = has ? a : null; row['l_' + k] = l; row['p_' + k] = has ? ach(a, t) : null; row['w_' + k] = has ? wow(a, l) : null; };
      COLS.forEach((m) => put(m, T[m], sumOn(d, m), sumOn(lw, m)));
      const grp = (list) => [d3.sum(list, (m) => T[m]), d3.sum(list, (m) => sumOn(d, m)), d3.sum(list, (m) => sumOn(lw, m))];
      put('T18', ...grp(S18));
      put('TN', ...grp(COLS.filter((m) => !S18.includes(m))));
      put('TOT', ...grp(COLS));
      return row;
    }).reverse();   // newest day first
  }
});
