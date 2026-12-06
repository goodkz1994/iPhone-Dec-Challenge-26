window.TK = {
  MODELS: ['18PM', '18P', 'DUO', '17PM', '17P', '17', 'AIR', 'OTH'],
  MLABEL: { '18PM': 'iPhone 18 Pro Max', '18P': 'iPhone 18 Pro', 'DUO': 'iPhone DUO', '17PM': 'iPhone 17 Pro Max', '17P': 'iPhone 17 Pro', '17': 'iPhone 17', 'AIR': 'iPhone Air', 'OTH': 'Other N-' },
  DOW: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  // Game Plan: Weekend 5–7 Dec = 650/day, Weekday 8–11 Dec = 390/day; incentive 100 baht per unit above the day's WW target
  GOAL_WE: 650, GOAL_WD: 390, INCENTIVE: 100,
  CH_DAYS: ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'],
  // Pages: all = Challenge 5–11, we = Weekend 5–7 (650/day), wd = Weekday 8–11 (390/day)
  PERIODS: {
    all: { days: ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'], label: '5–11', name: 'Challenge 5–11 Dec' },
    we: { days: ['2026-12-05', '2026-12-06', '2026-12-07'], label: '5–7', name: 'Weekend 5–7 Dec · เป้า 650/วัน' },
    wd: { days: ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'], label: '8–11', name: 'Weekday 8–11 Dec · เป้า 390/วัน' }
  },
  P() { const k = (dash.params() || {}).period; return Object.assign({ key: TK.PERIODS[k] ? k : 'all' }, TK.PERIODS[k] || TK.PERIODS.all); },
  isWE(d) { return d >= '2026-12-05' && d <= '2026-12-07'; },
  goal(d) { return TK.isWE(d) ? TK.GOAL_WE : TK.GOAL_WD; },
  areaGoal(t, d) { return TK.isWE(d) ? +t.target_day : +t.target_wd; },
  addDays(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); },
  r1(v) { return Math.round(v * 10) / 10; },
  ctx(meta, areaModel, dayParam) {
    const latest = areaModel.reduce((m, r) => (r.date > m ? r.date : m), '');
    let day = dayParam || latest;
    if (day > latest && !TK.CH_DAYS.includes(day)) day = latest;   // a challenge day not reached yet shows as an empty day
    const asof = String((meta && meta.asof) || '');
    const h = Number(asof.slice(11, 13)), mi = Number(asof.slice(14, 16));
    const isLatest = day === latest;
    const now = h + mi / 60;
    const frac = isLatest ? Math.max(0.05, Math.min(1, (now - 10) / 10)) : 1;
    return { day, latest, isLatest, frac, cut: isLatest ? h : 99, hrsLeft: isLatest ? Math.max(0, 20 - now) : 0, asofLabel: asof.slice(8, 10) + '/' + asof.slice(5, 7) + ' ' + asof.slice(11, 16) };
  },
  dayTotal(areaModel, d, area) {
    let s = 0;
    areaModel.forEach((r) => { if (r.date === d && (!area || r.area === area)) TK.MODELS.forEach((m) => { s += +r['m_' + m] || 0; }); });
    return s;
  },
  hourTotal(hourly, d, area, cut) {
    let s = 0;
    hourly.forEach((r) => { if (r.date === d && (!area || r.area === area) && +r.hour <= cut) s += +r.qty; });
    return s;
  },
  rangeTotal(areaModel, hourly, area, from, to, cut) {
    let s = 0;
    for (let d = from; d <= to; d = TK.addDays(d, 1)) s += d === to && cut < 99 ? TK.hourTotal(hourly, d, area, cut) : TK.dayTotal(areaModel, d, area);
    return s;
  },
  // share of a day already passed (1 = done, 0 = not started)
  dayFrac(d, latest, frac) { return d < latest ? 1 : d === latest ? frac : 0; },
  alloc(T, list) {
    const sumPct = d3.sum(list, (s) => +s.con_pct || 0) || 1;
    const ex = list.map((s) => { const e = T * (+s.con_pct || 0) / sumPct; return { k: String(s.shop_code), e, b: Math.floor(e) }; });
    const left = T - d3.sum(ex, (x) => x.b);
    [...ex].sort((x, y) => (y.e - y.b) - (x.e - x.b)).slice(0, Math.max(0, left)).forEach((x) => { x.b += 1; });
    return ex;
  },
  weekStart(day) { return day >= '2026-12-01' ? '2026-12-01' : day; },
  tone(p) { return p == null ? '' : p >= 80 ? 'g' : p >= 60 ? 'a' : 'r'; }
};

dash.calc('area_day', {
  inputs: ['area_model', 'hourly', 'shop_daily', 'stock', 'targets', 'shops', 'meta'],
  title: 'ผลงานราย Area',
  description: 'ของวันที่เลือก (เป้า 650 ช่วง Weekend 5–7 หรือ 390 ช่วง Weekday ตามวัน) และสะสมช่วง Challenge 5–11 Dec พร้อมแถว TOTAL',
  fn: (area_model, hourly, shop_daily, stock, targets, shops, meta) => {
    const c = TK.ctx(meta, area_model, dash.params().day);
    const PD = TK.P().days;
    const ws = TK.weekStart(c.day), prevTo = TK.addDays(c.day, -8), prevFrom = TK.addDays(ws, -8);
    const sold = new Set(shop_daily.filter((r) => r.date === c.day && (+r.iph18 + +r.iphN) > 0).map((r) => String(r.shop_code)));
    const build = (area, region, T, T7) => {
      const mrows = area_model.filter((r) => r.date === c.day && (!area || r.area === area));
      const row = { area: area || 'TOTAL', region_group: region };
      TK.MODELS.forEach((m) => { row['m_' + m] = d3.sum(mrows, (r) => +r['m_' + m] || 0); });
      row.actual = d3.sum(TK.MODELS, (m) => row['m_' + m]);
      row.iph18 = row.m_18PM + row.m_18P + row.m_DUO;
      row.iphN = row.actual - row.iph18;
      const list = shops.filter((s) => !area || s.area === area);
      row.shops = list.length;
      row.no_sale = list.filter((s) => !sold.has(String(s.shop_code))).length;
      row.target_day = T;
      row.ach_day = T ? TK.r1(row.actual / T * 100) : null;
      row.ach_pace = T ? TK.r1(row.actual / (T * c.frac) * 100) : null;
      row.gap = row.actual - T;
      row.target_3d = T7;
      row.actual_3d = d3.sum(PD, (d) => TK.dayTotal(area_model, d, area));
      row.ach_3d = T7 ? TK.r1(row.actual_3d / T7 * 100) : null;
      row.gap_3d = row.actual_3d - T7;
      row.wtd = TK.rangeTotal(area_model, hourly, area, ws, c.day, 99);
      row.wtd_prev = TK.rangeTotal(area_model, hourly, area, prevFrom, prevTo, c.cut);
      row.wow = row.wtd_prev ? TK.r1((row.wtd / row.wtd_prev - 1) * 100) : null;
      const st = stock.filter((s) => !area || s.area === area);
      row.stock18 = d3.sum(st, (s) => +s.s_18PM + +s.s_18P + +s.s_DUO);
      row.stockN = d3.sum(st, (s) => +s.s_17PM + +s.s_17P + +s.s_17 + +s.s_AIR + +s.s_OTH);
      return row;
    };
    const rows = targets.map((t) => build(t.area, t.region_group, TK.areaGoal(t, c.day), d3.sum(PD, (d) => TK.areaGoal(t, d))));
    // Rank by Challenge progress 5–11 Dec: %ACH 5–11, then Actual 5–11, then today's %ACH as tie-break
    rows.sort((a, b) => b.ach_3d - a.ach_3d || b.actual_3d - a.actual_3d || b.ach_day - a.ach_day);
    rows.forEach((r, i) => { r.rank_p = i + 1; });   // period rank, used by TOP 3 / BOTTOM 3
    // By Area table: rank by the selected day's %ACH, then the day's Actual, then period %ACH
    rows.sort((a, b) => (b.ach_day || 0) - (a.ach_day || 0) || b.actual - a.actual || b.ach_3d - a.ach_3d);
    rows.forEach((r, i) => { r.rank = i + 1; });
    // The viewer picks the ranking: %ACH Day (default) or %ACH of the page's period
    if ((dash.params() || {}).rankby === 'p') { rows.sort((a, b) => a.rank_p - b.rank_p); rows.forEach((r) => { r.rank = r.rank_p; }); }
    // WW totals use the Game Plan goals (650 / 390 per day, 3,510 for 5–11 Dec); Area targets follow their own tables
    const tot = build(null, '', TK.goal(c.day), d3.sum(PD, (d) => TK.goal(d)));
    tot.rank = null;
    return [...rows, tot];
  }
});

dash.calc('region_day', {
  inputs: ['area_day'],
  title: 'ผลงานราย Region',
  description: 'รวมตัวเลขของทุก Area ใน Region (BMA, UPC I, UPC II) ของวันที่เลือกและสะสม 5–11 Dec แถว TOTAL ใช้เป้ารวม WW',
  fn: (area_day) => {
    const areas = area_day.filter((r) => r.area !== 'TOTAL');
    const F = ['shops', 'no_sale', 'target_day', 'actual', 'target_3d', 'actual_3d', 'stock18', 'stockN'];
    const pack = (name, list, base) => {
      const row = { region: name, areas: list.length };
      F.forEach((f) => { row[f] = base ? base[f] : d3.sum(list, (r) => +r[f] || 0); });
      row.ach_day = row.target_day ? TK.r1(row.actual / row.target_day * 100) : null;
      row.gap = row.actual - row.target_day;
      row.ach_3d = row.target_3d ? TK.r1(row.actual_3d / row.target_3d * 100) : null;
      row.gap_3d = row.actual_3d - row.target_3d;
      return row;
    };
    const rows = ['BMA', 'UPC I', 'UPC II'].map((g) => pack(g, areas.filter((r) => r.region_group === g)));
    rows.push(pack('TOTAL', areas, area_day.find((r) => r.area === 'TOTAL')));
    return rows;
  }
});

dash.calc('incentive', {
  inputs: ['area_model', 'meta'],
  title: 'Incentive รายวัน (WW)',
  description: 'ยอดขายจริงของ WW ต่อวัน 5–11 Dec เทียบเป้าของวันนั้น ส่วนที่เกินจ่ายเครื่องละ 100 บาท เป็น Voucher Lotus’s วันที่ไม่ถึงเป้าไม่จ่าย',
  fn: (area_model, meta) => {
    const latest = area_model.reduce((m, r) => (r.date > m ? r.date : m), '');
    const P = TK.P();
    const rows = P.days.map((d) => {
      const dd = new Date(d + 'T00:00:00Z');
      const target = TK.goal(d), started = d <= latest;
      const actual = started ? TK.dayTotal(area_model, d) : null;
      const diff = started ? actual - target : null;
      return {
        day: d, day_label: TK.DOW[dd.getUTCDay()] + ' ' + String(dd.getUTCDate()).padStart(2, '0') + '-Dec', period: TK.isWE(d) ? 'Weekend' : 'Weekday',
        target, actual, diff, incentive_unit: TK.INCENTIVE, pay: diff != null && diff > 0 ? diff * TK.INCENTIVE : 0,
        status: !started ? 'ยังไม่ถึงวัน' : d === latest ? 'ระหว่างวัน' : diff > 0 ? 'จ่าย' : 'ขายไม่ถึง target'
      };
    });
    const tot = { day: 'TOTAL', day_label: 'รวม ' + P.label + ' Dec', period: '', target: d3.sum(rows, (r) => r.target), actual: d3.sum(rows, (r) => r.actual || 0), incentive_unit: TK.INCENTIVE, pay: d3.sum(rows, (r) => r.pay), status: '' };
    tot.diff = tot.actual - tot.target;
    return [...rows, tot];
  }
});

dash.calc('kpi3', {
  inputs: ['area_day', 'area_model', 'meta', 'incentive'],
  title: 'ตัวเลขสรุปของหน้าที่เลือก',
  description: 'ยอดสะสมของช่วงที่เลือก (ภาพรวม 5–11 เป้า 3,510 · Weekend 5–7 เป้า 650×3 · Weekday 8–11 เป้า 390×4) ความคืบหน้าตามเวลา Top BMA/UPC และ Incentive สะสม',
  fn: (area_day, area_model, meta, incentive) => {
    const latest = area_model.reduce((m, r) => (r.date > m ? r.date : m), '');
    const c = TK.ctx(meta, area_model, latest);
    const sumOf = (days) => d3.sum(days, (d) => TK.dayTotal(area_model, d));
    const ser = (d, s) => d3.sum(area_model.filter((r) => r.date === d), (r) => (s === 18 ? +r.m_18PM + +r.m_18P + +r.m_DUO : +r.m_17PM + +r.m_17P + +r.m_17 + +r.m_AIR + +r.m_OTH));
    const P = TK.P(), DAYS = P.days;
    const WE = TK.CH_DAYS.filter((d) => TK.isWE(d)), WD = TK.CH_DAYS.filter((d) => !TK.isWE(d));
    const T = d3.sum(DAYS, (d) => TK.goal(d));
    const actual = sumOf(DAYS);
    const expected = d3.sum(DAYS, (d) => TK.goal(d) * TK.dayFrac(d, latest, c.frac));
    const left = DAYS.filter((d) => d > latest).length + (DAYS.includes(latest) ? 1 - c.frac : 0);
    const areas = area_day.filter((r) => r.area !== 'TOTAL');
    const top = (g) => areas.filter((r) => (g === 'BMA' ? r.region_group === 'BMA' : r.region_group !== 'BMA')).sort((a, b) => b.ach_3d - a.ach_3d || b.actual_3d - a.actual_3d)[0] || {};
    const tb = top('BMA'), tu = top('UPC');
    const remaining = actual - T;
    const inc = incentive.find((r) => r.day === 'TOTAL') || {};
    return [{
      target_3d: T, actual, iph18: d3.sum(DAYS, (d) => ser(d, 18)), iphN: d3.sum(DAYS, (d) => ser(d, 0)),
      p_key: P.key, p_label: P.label, p_name: P.name, p_days: DAYS.length,
      we_actual: sumOf(WE), we_target: d3.sum(WE, (d) => TK.goal(d)), wd_actual: sumOf(WD), wd_target: d3.sum(WD, (d) => TK.goal(d)),
      remaining, days_left: TK.r1(left), need_per_day: remaining < 0 && left > 0 ? Math.ceil(-remaining / left) : 0,
      ach_3d: TK.r1(actual / T * 100), ach_pace: expected > 0 ? TK.r1(actual / expected * 100) : null, time_pct: TK.r1(d3.sum(DAYS, (d) => TK.dayFrac(d, latest, c.frac)) / DAYS.length * 100),
      voucher_baht: inc.pay || 0, voucher_units: (inc.pay || 0) / TK.INCENTIVE,
      top_bma: tb.area, top_bma_pct: tb.ach_3d, top_bma_actual: tb.actual_3d, top_bma_target: tb.target_3d,
      top_upc: tu.area, top_upc_pct: tu.ach_3d, top_upc_actual: tu.actual_3d, top_upc_target: tu.target_3d
    }];
  }
});

dash.calc('trend_daily', {
  inputs: ['area_model'],
  title: 'Trend ยอดขายรายวัน',
  description: 'ยอด iPhone รายวันทั้ง WW แยก iPhone 18 กับ N- ตั้งแต่ 23 Nov ถึง 11 Dec พร้อมเป้าต่อวัน (1–11 Dec: Weekend 650 / Weekday 390)',
  fn: (area_model) => {
    const latest = area_model.reduce((m, r) => (r.date > m ? r.date : m), '');
    const out = [];
    for (let d = '2026-11-23'; d <= '2026-12-11'; d = TK.addDays(d, 1)) {
      const rows = area_model.filter((r) => r.date === d);
      const has = d <= latest;
      const i18 = d3.sum(rows, (r) => +r.m_18PM + +r.m_18P + +r.m_DUO);
      const total = d3.sum(rows, (r) => d3.sum(TK.MODELS, (m) => +r['m_' + m] || 0));
      const dd = new Date(d + 'T00:00:00Z');
      const target = d >= '2026-12-01' ? TK.goal(d) : null;
      out.push({ date: d, label: dd.getUTCDate() + ' ' + (dd.getUTCMonth() === 10 ? 'Nov' : 'Dec'), dow: TK.DOW[dd.getUTCDay()], has_data: has, iph18: has ? i18 : null, iphN: has ? total - i18 : null, total: has ? total : null, target, ach: has && target ? TK.r1(total / target * 100) : null, challenge: TK.CH_DAYS.includes(d) });
    }
    return out;
  }
});

dash.calc('kpi', {
  inputs: ['area_day', 'area_model', 'meta'],
  title: 'ข้อมูลวันที่เลือก',
  description: 'ชื่อวันที่เลือกและเวลาที่ดึงข้อมูล',
  fn: (area_day, area_model, meta) => {
    const c = TK.ctx(meta, area_model, dash.params().day);
    const dd = new Date(c.day + 'T00:00:00Z');
    const tot = area_day.find((r) => r.area === 'TOTAL') || {};
    return [{ day: c.day, day_label: TK.DOW[dd.getUTCDay()] + ' ' + dd.getUTCDate() + ' Dec', asof_label: c.asofLabel, target: tot.target_day, actual: tot.actual }];
  }
});

dash.calc('model_day', {
  inputs: ['area_day', 'stock', 'area_model'],
  title: 'ยอดรายรุ่นของวันที่เลือก',
  description: 'Actual ต่อรุ่นของวันที่เลือก ยอดรวมช่วง Weekend 5–7 และ Weekday 8–11 Dec สัดส่วนจากยอดรวม และ Stock รวมทุก Area',
  fn: (area_day, stock, area_model) => {
    const tot = area_day.find((r) => r.area === 'TOTAL') || {};
    const onDays = (days, m) => d3.sum(area_model.filter((r) => days.includes(r.date)), (r) => +r['m_' + m] || 0);
    const WE = TK.CH_DAYS.filter((d) => TK.isWE(d)), WD = TK.CH_DAYS.filter((d) => !TK.isWE(d));
    return TK.MODELS.map((m) => ({
      we: onDays(WE, m), wd: onDays(WD, m),
      model: TK.MLABEL[m], actual: tot['m_' + m] || 0,
      share: tot.actual ? TK.r1((tot['m_' + m] || 0) / tot.actual * 100) : 0,
      stock: d3.sum(stock, (s) => +s['s_' + m] || 0),
      series: ['18PM', '18P', 'DUO'].includes(m) ? 'iPhone 18' : 'iPhone N-'
    }));
  }
});

dash.calc('model_challenge', {
  inputs: ['area_model', 'stock'],
  title: 'ยอดรายรุ่นรวมช่วง Challenge 5–11 Dec',
  description: 'Actual ต่อรุ่นรวม 5–11 Dec ทุก Area สัดส่วนจากยอดรวมช่วงนี้ และ Stock รวมทุก Area',
  fn: (area_model, stock) => {
    const PD = TK.P().days;
    const rows = area_model.filter((r) => PD.includes(r.date));
    const sums = {};
    TK.MODELS.forEach((m) => { sums[m] = d3.sum(rows, (r) => +r['m_' + m] || 0); });
    const total = d3.sum(TK.MODELS, (m) => sums[m]);
    return TK.MODELS.map((m) => ({
      model: TK.MLABEL[m], actual: sums[m],
      share: total ? TK.r1(sums[m] / total * 100) : 0,
      stock: d3.sum(stock, (s) => +s['s_' + m] || 0),
      series: ['18PM', '18P', 'DUO'].includes(m) ? 'iPhone 18' : 'iPhone N-'
    }));
  }
});

dash.calc('hourly_day', {
  inputs: ['hourly', 'targets', 'area_model', 'meta'],
  title: 'ยอดรายชั่วโมงของวันที่เลือก',
  description: 'ยอด iPhone ทุกรุ่นต่อ Area แยกตามชั่วโมงที่ออกบิล (≤10 รวมก่อน 11 โมง, 20+ รวมหลัง 20 นาฬิกา)',
  fn: (hourly, targets, area_model, meta) => {
    const c = TK.ctx(meta, area_model, dash.params().day);
    const bin = (h) => (h <= 10 ? 10 : h >= 20 ? 20 : h);
    const make = (area) => {
      const row = { area: area || 'TOTAL', a18: 0, aN: 0 };
      for (let b = 10; b <= 20; b++) { row['b' + b + '_18'] = 0; row['b' + b + '_N'] = 0; }
      hourly.forEach((r) => {
        if (r.date !== c.day || (area && r.area !== area)) return;
        const s = r.series === 'iPhone 18' ? '18' : 'N';
        row['b' + bin(+r.hour) + '_' + s] += +r.qty;
        row['a' + s] += +r.qty;
      });
      row.total = row.a18 + row.aN;
      for (let b = 10; b <= 20; b++) row['b' + b] = row['b' + b + '_18'] + row['b' + b + '_N'];
      return row;
    };
    return [...targets.map((t) => make(t.area)), make(null)];
  }
});

dash.calc('shop_day', {
  inputs: ['shops', 'shop_daily', 'area_model', 'meta', 'targets'],
  title: 'ผลงานรายร้าน',
  description: 'Actual ต่อร้านเทียบเป้าต่อวัน (เป้า Area ของวันนั้นแบ่งตาม % Con ปัดเป็นจำนวนเต็ม) และสะสมช่วง 5–11 Dec',
  fn: (shops, shop_daily, area_model, meta, targets) => {
    const c = TK.ctx(meta, area_model, dash.params().day);
    const tDay = new Map(), tWE = new Map(), tWD = new Map();
    targets.forEach((t) => {
      const list = shops.filter((s) => s.area === t.area);
      TK.alloc(TK.areaGoal(t, c.day), list).forEach((x) => tDay.set(x.k, x.b));
      TK.alloc(+t.target_day, list).forEach((x) => tWE.set(x.k, x.b));
      TK.alloc(+t.target_wd, list).forEach((x) => tWD.set(x.k, x.b));
    });
    const PD = TK.P().days;
    const nWE = PD.filter((d) => TK.isWE(d)).length, nWD = PD.length - nWE;
    const day = new Map(), ch = new Map();
    shop_daily.forEach((r) => {
      const k = String(r.shop_code), q = +r.iph18 + +r.iphN;
      if (r.date === c.day) day.set(k, [+r.iph18, +r.iphN]);
      if (PD.includes(r.date)) ch.set(k, (ch.get(k) || 0) + q);
    });
    return shops.map((s) => {
      const k = String(s.shop_code), v = day.get(k) || [0, 0], T = tDay.get(k) || 0;
      const T7 = (tWE.get(k) || 0) * nWE + (tWD.get(k) || 0) * nWD, a7 = ch.get(k) || 0;
      const actual = v[0] + v[1];
      return { shop: s.shop, shop_code: k, area: s.area, region_group: s.region_group, type_shop: s.type_shop, target_day: T, actual, iph18: v[0], iphN: v[1], ach: T > 0 ? TK.r1(actual / T * 100) : null, gap: actual - T, target_3d: T7, actual_3d: a7, ach_3d: T7 > 0 ? TK.r1(a7 / T7 * 100) : null, gap_3d: a7 - T7 };
    }).sort((a, b) => (b.ach_3d ?? -1) - (a.ach_3d ?? -1) || b.actual_3d - a.actual_3d || b.target_3d - a.target_3d);   // %ACH of the page's period, high to low; shops without a target last
  }
});

dash.calc('line_text', {
  inputs: ['area_day', 'region_day', 'kpi', 'kpi3', 'model_day', 'model_challenge', 'incentive'],
  title: 'ข้อความสำหรับส่ง LINE',
  description: 'สรุปวันที่เลือกและสะสมช่วงของหน้าที่เลือกเป็นข้อความพร้อมคัดลอกไปวางใน LINE',
  fn: (area_day, region_day, kpi, kpi3, model_day, model_challenge, incentive) => {
    const n = (v) => (v < 0 ? '-' : '') + d3.format(',')(Math.abs(v || 0)), pc = (v) => (v == null ? '–' : d3.format('.1f')(v) + '%');
    const sg = (v) => (v > 0 ? '+' : '') + n(v);
    const k = kpi[0] || {}, s = kpi3[0] || {}, L = s.p_label || '5–11';
    const tot = area_day.find((r) => r.area === 'TOTAL') || {};
    const areas = area_day.filter((r) => r.area !== 'TOTAL').sort((a, b) => a.rank - b.rank);   // ranked by the day's %ACH
    const regs = region_day.filter((r) => r.region !== 'TOTAL').sort((a, b) => (b.ach_day || 0) - (a.ach_day || 0));
    const out = [];
    out.push('📱 iPhone Dec Challenge — ' + k.day_label);
    out.push('Data as of ' + String(k.asof_label || '').slice(6) + ' น. · ' + (s.p_name || ''));
    out.push('');
    out.push('🎯 Target ' + n(tot.target_day) + ' · Actual ' + n(tot.actual) + ' (iPhone 18 ' + n(tot.iph18) + ' · N- ' + n(tot.iphN) + ')');
    out.push('%ACH Day ' + pc(tot.ach_day));
    out.push('Remaining ' + sg(tot.gap));
    const dayMode = (dash.params() || {}).rankby !== 'p';
    if (!dayMode) {   // %ACH Day mode leaves out the period block
      out.push('');
      out.push('🏁 รวม ' + L + ' Dec');
      out.push('Target ' + n(s.target_3d) + ' · Actual ' + n(s.actual) + ' = ' + pc(s.ach_3d));
      out.push('Remaining ' + sg(s.remaining) + (s.need_per_day ? ' · ต้องขายเฉลี่ย ' + n(s.need_per_day) + '/วัน' : ''));
    }
    // %ACH Day mode: the selected day's incentive only; period mode: the running total
    const inc = incentive.find((r) => r.day === (dayMode ? k.day : 'TOTAL'));
    if (inc) out.push('💰 Incentive ' + (dayMode ? 'วันนี้ ' : 'รวม ' + L + ' Dec ') + n(inc.pay || 0) + ' บาท');
    out.push('');
    if (dayMode) {
      out.push('📍 Region (วันนี้)');
      regs.forEach((r) => out.push(r.region + ': ' + n(r.actual) + ' / ' + n(r.target_day) + ' = ' + pc(r.ach_day)));
    } else {
      out.push('📍 Region (รวม ' + L + ' Dec)');
      [...regs].sort((a, b) => (b.ach_3d || 0) - (a.ach_3d || 0)).forEach((r) => out.push(r.region + ': ' + n(r.actual_3d) + ' / ' + n(r.target_3d) + ' = ' + pc(r.ach_3d)));
    }
    out.push('');
    const byP = (dash.params() || {}).rankby === 'p', RL = byP ? '%ACH รวม ' + L + ' Dec' : '%ACH Day';
    const tbLine = (r) => r.rank + '. ' + r.area + ' ' + (byP ? n(r.actual_3d) + '/' + n(r.target_3d) + ' = ' + pc(r.ach_3d) : n(r.actual) + '/' + n(r.target_day) + ' = ' + pc(r.ach_day));
    out.push('▲ TOP 3 (' + RL + ')');
    areas.slice(0, 3).forEach((r) => out.push(tbLine(r)));
    out.push('');
    out.push('▼ BOTTOM 3 (' + RL + ')');
    areas.slice(-3).reverse().forEach((r) => out.push(tbLine(r)));
    out.push('');
    out.push(dayMode ? '📦 By Model (Actual วันนี้)' : '📦 By Model (Actual รวม ' + L + ' Dec)');
    model_day.forEach((m) => out.push(m.model + ': ' + n(dayMode ? m.actual : (model_challenge.find((x) => x.model === m.model) || {}).actual)));
    return [{ text: out.join('\n') }];
  }
});

dash.calc('model_summary', {
  inputs: ['area_model'],
  title: 'สรุปรายรุ่นรายวัน 5–11 Dec',
  description: 'ต่อวัน 5–11 Dec และต่อรุ่น: Target (เป้ารวมของวันแบ่งตามสัดส่วนรุ่นที่ขายจริง 23 Nov–4 Dec ปัดเป็นจำนวนเต็มให้รวมเท่าเป้าวัน), Actual, %ACH, ยอดวันเดียวกันของสัปดาห์ก่อน และ %WoW',
  fn: (area_model) => {
    const COLS = ['18P', '18PM', 'DUO', '17', 'AIR', '17P', '17PM', 'OTH'];
    const S18 = ['18P', '18PM', 'DUO'];
    const latest = area_model.reduce((m, r) => (r.date > m ? r.date : m), '');
    const sumOn = (d, m) => d3.sum(area_model.filter((r) => r.date === d), (r) => +r['m_' + m] || 0);
    // model mix from 23 Nov to 4 Dec
    const mixRows = area_model.filter((r) => r.date >= '2026-11-23' && r.date <= '2026-12-04');
    const mix = {}; COLS.forEach((m) => { mix[m] = d3.sum(mixRows, (r) => +r['m_' + m] || 0); });
    const mixTot = d3.sum(COLS, (m) => mix[m]) || 1;
    const split = (T) => {
      const ex = COLS.map((m) => { const e = T * mix[m] / mixTot; return { m, e, b: Math.floor(e) }; });
      const left = T - d3.sum(ex, (x) => x.b);
      [...ex].sort((a, b) => (b.e - b.b) - (a.e - a.b)).slice(0, left).forEach((x) => { x.b += 1; });
      const o = {}; ex.forEach((x) => { o[x.m] = x.b; }); return o;
    };
    const ach = (a, t) => (a == null || !t ? null : TK.r1(a / t * 100));
    const wow = (a, l) => (a == null || !l ? null : Math.round((a / l - 1) * 100));
    return TK.CH_DAYS.map((d) => {
      const dd = new Date(d + 'T00:00:00Z'), lw = TK.addDays(d, -7);
      const has = d <= latest;
      // Weekend 5–7 Dec: model targets from the Retail WW table (625/day); other days: day goal split by model mix
      const MT_WE = { '18P': 99, '18PM': 323, 'DUO': 21, '17': 50, 'AIR': 0, '17P': 46, '17PM': 65, 'OTH': 21 };
      const T = TK.isWE(d) ? MT_WE : split(TK.goal(d));
      const row = { date: d, label: TK.DOW[dd.getUTCDay()] + ' ' + dd.getUTCDate() + '/12', period: TK.isWE(d) ? 'Weekend' : 'Weekday', has_data: has, partial: d === latest };
      const put = (k, t, a, l) => { row['t_' + k] = t; row['a_' + k] = has ? a : null; row['l_' + k] = l; row['p_' + k] = has ? ach(a, t) : null; row['w_' + k] = has ? wow(a, l) : null; };
      COLS.forEach((m) => put(m, T[m], sumOn(d, m), sumOn(lw, m)));
      const grp = (list) => [d3.sum(list, (m) => T[m]), d3.sum(list, (m) => sumOn(d, m)), d3.sum(list, (m) => sumOn(lw, m))];
      put('T18', ...grp(S18));
      put('TN', ...grp(COLS.filter((m) => !S18.includes(m))));
      put('TOT', ...grp(COLS));
      return row;
    });
  }
});
