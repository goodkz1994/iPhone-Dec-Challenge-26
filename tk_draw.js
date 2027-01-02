const fN = d3.format(',');
const fP = (v) => (v == null ? '–' : d3.format('.1f')(v) + '%');
const fC = (v) => (v == null ? '–' : (v > 0 ? '+' : '') + d3.format('.1f')(v) + '%');
window.TK.state = { area: '', type: '', sale: '', q: '' };

// %Ach colour: a smooth scale from red (≤50%) through yellow (75%) to green (≥100%)
const ACH_SCALE = d3.scaleLinear().domain([50, 75, 100]).range(['#ff3b30', '#ffcc00', '#34c759']).clamp(true);
TK.achColor = (v) => (v == null || !isFinite(v) ? '#8e8e93' : ACH_SCALE(v));
TK.achInk = (v) => (v == null || !isFinite(v) ? '#8e8e93' : d3.color(ACH_SCALE(v)).darker(1.3).formatHex());
TK.achPaint = (el, v) => {
  if (v == null || !isFinite(v)) { el.style.background = ''; el.style.color = ''; return; }
  const c = d3.color(ACH_SCALE(v)); c.opacity = 0.3;
  el.style.background = c.formatRgb(); el.style.color = TK.achInk(v); el.style.fontWeight = '700';
};

// Gap colour: green when ahead (+), red when behind (−)
TK.gapCls = (v) => 'tk-gap ' + (v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero');
TK.gapInk = (v) => (v > 0 ? '#1f9d4c' : v < 0 ? '#d70015' : '#6e6e73');

const setTabs = () => {
  const p = dash.params().day;
  const am = dash.data('area_model');
  const latest = am.status === 'ok' ? am.data.reduce((m, r) => (r.date > m ? r.date : m), '') : '';
  const day = !p || (latest && p > latest && !TK.CH_DAYS.includes(p)) ? latest : p;
  const P = TK.P(), page = ['ms', 'msd', 'dec'].includes((dash.params() || {}).period) ? dash.params().period : P.key;
  const dcat = (dash.params() || {}).dcat === 'IPAD' ? 'IPAD' : 'IPHONE', dwk = ['WK51', 'WK52'].includes((dash.params() || {}).dwk) ? dash.params().dwk : '';
  const mon = page === 'msd' ? 'dec' : TK.decP ? TK.decP().mon : ((dash.params() || {}).dmon === 'dec' || (dash.params() || {}).dwk ? 'dec' : 'jan');   // dec_calc.js loads after this file
  document.querySelectorAll('.tk-page').forEach((b) => {
    const on = b.dataset.period === page && (!b.dataset.dcat || b.dataset.dcat === dcat) && (b.dataset.dwk || '') === (page === 'dec' ? dwk : '') && (!b.dataset.dmon || b.dataset.dmon === mon);
    b.className = 'tk-page' + (on ? ' is-on' : '');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  document.querySelectorAll('.tk-tab').forEach((b) => {
    b.hidden = P.key !== 'all' && !P.days.includes(b.dataset.day);
    b.disabled = !!latest && b.dataset.day > latest && b.dataset.day !== day;
    b.className = 'tk-tab' + (b.dataset.day >= '2026-12-05' && b.dataset.day <= '2026-12-07' ? ' is-challenge' : b.dataset.day >= '2026-12-08' ? ' is-wd' : '') + (b.dataset.day === day ? ' is-on' : '');
    b.setAttribute('aria-pressed', b.dataset.day === day ? 'true' : 'false');
  });
};
document.querySelectorAll('.tk-tab').forEach((b) => b.addEventListener('click', () => { dash.setParams({ day: b.dataset.day }); }));
dash.onData(setTabs);
// Rank toggle: %ACH Day or %ACH of the page's period (same choice for By Area, TOP 3 / BOTTOM 3 and Text for LINE)
const syncRank = () => {
  const mode = (dash.params() || {}).rankby === 'p' ? 'p' : 'day';
  document.querySelectorAll('.tk-seg-b').forEach((b) => {
    const on = b.dataset.rankby === mode;
    b.className = 'tk-seg-b' + (on ? ' is-on' : '');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
};
dash.onData(syncRank);
document.querySelectorAll('.tk-seg-b').forEach((b) => b.addEventListener('click', () => { dash.setParams({ rankby: b.dataset.rankby }); syncRank(); }));
document.querySelectorAll('.tk-page').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.period;
  if (!TK.PERIODS[k]) { dash.setParams(b.dataset.dcat ? { period: k, dcat: b.dataset.dcat, dwk: b.dataset.dwk || '', dmon: b.dataset.dmon || '', dday: '' } : { period: k, dmon: b.dataset.dmon || '' }); setTabs(); return; }   // the model summary tab
  const days = TK.PERIODS[k].days;
  const am = dash.data('area_model');
  const latest = am.status === 'ok' ? am.data.reduce((m, r) => (r.date > m ? r.date : m), '') : '';
  const cur = dash.params().day || latest;
  // keep the selected day if it belongs to the page, otherwise jump to the page's latest day with data (or its first day)
  const day = k === 'all' || days.includes(cur) ? cur : (days.filter((d) => d <= latest).pop() || days[0]);
  dash.setParams({ period: k, day });
  setTabs();
}));

const redrawShops = () => dash.draw('shop-rows');
document.querySelectorAll('#shop-type').forEach((el) => el.addEventListener('change', () => { TK.state.type = el.value; redrawShops(); }));
document.querySelectorAll('#shop-sale').forEach((el) => el.addEventListener('change', () => { TK.state.sale = el.value; redrawShops(); }));
document.querySelectorAll('#shop-q').forEach((el) => el.addEventListener('input', () => { TK.state.q = el.value; redrawShops(); }));

const rowOf = (el) => {
  const d = dash.data(el.dataset.source);
  if (d.status !== 'ok' || !Array.isArray(d.data)) return { d, row: null };
  return { d, row: d.data[+(el.dataset.row || 0)] };
};

dash.draw('num', (el) => {
  const { d, row } = rowOf(el);
  if (d.status === 'loading') { el.textContent = '—'; return; }
  el.classList.remove('tk-good', 'tk-mid-c', 'tk-bad', 'tk-pill', 'g', 'a', 'r', 'tk-gap', 'pos', 'neg', 'zero'); el.style.background = ''; el.style.color = ''; el.style.fontWeight = '';
  const v = row ? row[el.dataset.field] : null;
  const f = el.dataset.fmt;
  if (v == null || v === '') { el.textContent = '—'; return; }
  if (f === 'text') el.textContent = String(v);
  else if (f === 'pct') el.textContent = fP(v);
  else if (f === 'pct-c') { el.textContent = fP(v); el.classList.add(v >= 80 ? 'tk-good' : v >= 60 ? 'tk-mid-c' : 'tk-bad'); }
  else if (f === 'pill') { el.textContent = fP(v); el.classList.add('tk-pill'); TK.achPaint(el, v); }
  else if (f === 'chg') { el.textContent = fC(v); el.classList.add(v >= 0 ? 'tk-good' : 'tk-bad'); }
  else if (f === 'signed') { el.textContent = (v > 0 ? '+' : '') + fN(v); el.classList.add(...TK.gapCls(v).split(' ')); }
  else el.textContent = fN(v);
});

dash.draw('ring', (el) => {
  const { d, row } = rowOf(el);
  el.replaceChildren();
  const pct = row ? Math.max(0, row.ach_3d || 0) : 0;
  const R = 52, C = 2 * Math.PI * R;
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 130 130').attr('width', '100%').attr('height', '100%')
    .attr('role', 'img').attr('aria-label', 'ความคืบหน้าเป้า ' + TK.P().label + ' Dec ' + fP(pct));
  const g = svg.append('defs').append('linearGradient').attr('id', 'tkring').attr('x1', 0).attr('y1', 0).attr('x2', 1).attr('y2', 1);
  g.append('stop').attr('offset', 0).attr('stop-color', '#ffffff');
  g.append('stop').attr('offset', 1).attr('stop-color', '#5ac8fa');
  svg.append('circle').attr('cx', 65).attr('cy', 65).attr('r', R + 9).attr('fill', '#2c2c2e').attr('stroke', '#fff').attr('stroke-width', 2);
  svg.append('circle').attr('cx', 65).attr('cy', 65).attr('r', R).attr('fill', 'none').attr('stroke', 'rgba(255,255,255,.25)').attr('stroke-width', 12);
  svg.append('circle').attr('cx', 65).attr('cy', 65).attr('r', R).attr('fill', 'none').attr('stroke', 'url(#tkring)').attr('stroke-width', 12)
    .attr('stroke-linecap', 'round').attr('transform', 'rotate(-90 65 65)')
    .attr('stroke-dasharray', C).attr('stroke-dashoffset', C * (1 - Math.min(1, pct / 100)));
  if (!row) { svg.append('text').attr('x', 65).attr('y', 70).attr('text-anchor', 'middle').text(d.status === 'error' ? '!' : '—'); return; }
  svg.append('text').attr('x', 65).attr('y', 62).attr('text-anchor', 'middle').attr('font-size', 24).attr('font-weight', 700)
    .attr('data-source', 'kpi3').attr('data-field', 'ach_3d').attr('data-row', '0').text(fP(row.ach_3d));
  svg.append('text').attr('x', 65).attr('y', 82).attr('text-anchor', 'middle').attr('font-size', 11).attr('opacity', .9)
    .text(fN(row.actual) + ' / ' + fN(row.target_3d));
  svg.append('text').attr('x', 65).attr('y', 97).attr('text-anchor', 'middle').attr('font-size', 9).attr('opacity', .75).text(TK.P().label + ' Dec');
});

dash.draw('need-line', (el) => {
  const { d, row } = rowOf(el);
  el.replaceChildren();
  if (!row) { el.textContent = d.status === 'error' ? 'โหลดไม่สำเร็จ' : '—'; return; }
  if (row.remaining >= 0) { el.textContent = 'ถึงเป้าแล้ว'; return; }
  if (row.hrs_left > 0) {
    const a = document.createElement('span'); a.dataset.source = 'kpi'; a.dataset.field = 'need_per_hr'; a.dataset.row = '0'; a.textContent = fN(row.need_per_hr);
    const b = document.createElement('span'); b.dataset.source = 'kpi'; b.dataset.field = 'hrs_left'; b.dataset.row = '0'; b.textContent = String(row.hrs_left);
    el.append('ต้องขายเฉลี่ย ', a, ' เครื่อง/ชม. · เหลือ ', b, ' ชม. (ถึง 20:00)');
  } else el.textContent = 'ปิดวันแล้ว ยังขาดเป้า';
});

dash.draw('model-cards', (el) => {
  const src = el.dataset.source;
  const d = dash.data(src);
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') { const p = document.createElement('p'); p.className = 'tk-err'; p.textContent = 'โหลดข้อมูลรุ่นไม่สำเร็จ'; el.append(p); } return; }
  d.data.forEach((r, i) => {
    const card = document.createElement('div'); card.className = 'tk-mcard';
    const lab = document.createElement('p'); lab.className = 'tk-label'; lab.textContent = r.model;
    const big = document.createElement('div'); big.className = 'tk-mid';
    const a = document.createElement('span'); a.dataset.source = src; a.dataset.field = 'actual'; a.dataset.row = String(i); a.textContent = fN(r.actual);
    big.append(a);
    const bar = document.createElement('div'); bar.className = 'tk-bar';
    const fill = document.createElement('span'); fill.style.width = Math.min(100, r.share) + '%'; fill.style.background = r.series === 'iPhone 18' ? dash.colors[0] : dash.colors[1];
    bar.append(fill);
    const sm = document.createElement('p'); sm.className = 'tk-small';
    const sh = document.createElement('span'); sh.dataset.source = src; sh.dataset.field = 'share'; sh.dataset.row = String(i); sh.textContent = fP(r.share);
    const st = document.createElement('span'); st.dataset.source = src; st.dataset.field = 'stock'; st.dataset.row = String(i); st.textContent = fN(r.stock);
    sm.append(sh, ' ของยอด · Stock ', st);
    card.append(lab, big, bar, sm);
    if (src === 'model_day') {
      const dl = document.createElement('p'); dl.className = 'tk-small tk-days';
      [['we', 'WE'], ['wd', 'WD']].forEach(([f, t], j) => {
        const s = document.createElement('span'); s.dataset.source = src; s.dataset.field = f; s.dataset.row = String(i); s.textContent = fN(r[f]);
        dl.append((j ? ' · ' : '') + t + ' ', s);
      });
      card.append(dl);
    }
    el.append(card);
  });
});

const tbList = (el, which) => {
  const d = dash.data('area_day');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const byP = (dash.params() || {}).rankby === 'p';
  const ranked = d.data.filter((r) => r.area !== 'TOTAL').sort((a, b) => a.rank - b.rank)
    .map((r) => ({ ...r, rk: r.rank, fld: byP ? 'ach_3d' : 'ach_day', av: byP ? r.ach_3d : r.ach_day, aa: byP ? r.actual_3d : r.actual, tt: byP ? r.target_3d : r.target_day }));
  const pick = which === 'top' ? ranked.slice(0, 3) : ranked.slice(-3).reverse();
  pick.forEach((r) => {
    const li = document.createElement('li');
    const rk = document.createElement('span'); rk.className = 'tk-rank tk-pill'; TK.achPaint(rk, r.av); rk.textContent = String(r.rk);
    const n = document.createElement('span'); n.className = 'n'; n.textContent = r.area;
    const p = document.createElement('span'); p.className = 'tk-pill'; TK.achPaint(p, r.av); p.dataset.source = 'area_day'; p.dataset.field = r.fld; p.dataset.where = 'area=' + r.area; p.textContent = fP(r.av);
    const v = document.createElement('span'); v.className = 'v'; v.textContent = fN(r.aa) + ' / ' + fN(r.tt);
    li.append(rk, n, p, v); el.append(li);
  });
};
dash.draw('top3', (el) => tbList(el, 'top'));
dash.draw('bottom3', (el) => tbList(el, 'bottom'));

const tableErr = (tb, d, span) => {
  if (d.status === 'ok') return false;
  tb.replaceChildren();
  if (d.status === 'error') { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = span; td.className = 'l tk-err'; td.textContent = 'โหลดข้อมูลไม่สำเร็จ'; tr.append(td); tb.append(tr); }
  return true;
};
const cell = (tr, text, cls, style) => { const td = document.createElement('td'); if (cls) td.className = cls; if (style) Object.assign(td.style, style); td.textContent = text; tr.append(td); return td; };
const pillCell = (tr, v, toneV) => { const td = document.createElement('td'); const s = document.createElement('span'); s.className = 'tk-pill'; TK.achPaint(s, toneV); s.textContent = fP(v); td.append(s); tr.append(td); };

dash.draw('area-rows', (tb) => {
  const d = dash.data('area_day');
  if (tableErr(tb, d, 15)) return;
  tb.replaceChildren();
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.area;
    const nA = d.data.length - 1;
    const isTop = r.rank != null && r.rank <= 3, isBot = r.rank != null && r.rank > nA - 3;
    tr.className = r.area === 'TOTAL' ? 'tot' : isTop ? 'is-top' : isBot ? 'is-bottom' : '';
    const medal = { 1: '🥇', 2: '🥈', 3: '🥉' }[r.rank] || (isBot ? '🔻' : '');
    const rc = cell(tr, '', 'rank');
    if (r.rank != null) {
      const b = document.createElement('span'); b.className = 'tk-rk' + (isTop ? ' top' : isBot ? ' bot' : ''); b.textContent = String(r.rank);
      rc.append(medal ? medal + ' ' : '', b);
    }
    cell(tr, r.region_group || '', 'l dim');
    cell(tr, r.area, 'l');
    cell(tr, fN(r.shops));
    cell(tr, fN(r.no_sale) + (r.shops ? ' (' + Math.round(r.no_sale / r.shops * 100) + '%)' : ''), r.no_sale ? 'tk-bad' : '');
    cell(tr, fN(r.target_day));
    cell(tr, fN(r.actual));
    pillCell(tr, r.ach_day, r.ach_day);
    cell(tr, (r.gap > 0 ? '+' : '') + fN(r.gap), TK.gapCls(r.gap));
    cell(tr, fN(r.target_3d));
    cell(tr, fN(r.actual_3d));
    pillCell(tr, r.ach_3d, r.ach_3d);
    cell(tr, (r.gap_3d > 0 ? '+' : '') + fN(r.gap_3d), TK.gapCls(r.gap_3d));
    cell(tr, fN(r.stock18));
    cell(tr, fN(r.stockN));
    tb.append(tr);
  });
});

dash.draw('incentive-rows', (tb) => {
  const d = dash.data('incentive');
  if (tableErr(tb, d, 8)) return;
  tb.replaceChildren();
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.day;
    const tot = r.day === 'TOTAL';
    tr.className = (tot ? 'tot' : '') + (r.pay > 0 && !tot ? ' is-pay' : '');
    cell(tr, r.day_label, 'l' + (tot ? '' : ' day'));
    cell(tr, r.period, 'l dim');
    cell(tr, fN(r.target));
    cell(tr, r.actual == null ? '–' : fN(r.actual), r.actual == null ? 'dim' : '');
    cell(tr, r.diff == null ? '–' : r.diff < 0 ? '(' + fN(-r.diff) + ')' : fN(r.diff), r.diff == null ? 'dim' : r.diff >= 0 ? 'tk-good' : 'tk-bad');
    cell(tr, fN(r.incentive_unit));
    cell(tr, r.pay > 0 ? fN(r.pay) : (tot ? '0' : '–'), r.pay > 0 ? 'pay' : 'dim');
    cell(tr, r.status, 'l' + (r.status === 'ขายไม่ถึง target' ? ' tk-bad' : r.status === 'จ่าย' ? ' tk-good' : ' dim'));
    tb.append(tr);
  });
});

dash.draw('region-rows', (tb) => {
  const d = dash.data('region_day');
  if (tableErr(tb, d, 14)) return;
  tb.replaceChildren();
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.region; if (r.region === 'TOTAL') tr.className = 'tot';
    cell(tr, r.region, 'l');
    cell(tr, fN(r.areas)); cell(tr, fN(r.shops));
    cell(tr, fN(r.no_sale) + (r.shops ? ' (' + Math.round(r.no_sale / r.shops * 100) + '%)' : ''), r.no_sale ? 'tk-bad' : '');
    cell(tr, fN(r.target_day)); cell(tr, fN(r.actual));
    pillCell(tr, r.ach_day, r.ach_day);
    cell(tr, (r.gap > 0 ? '+' : '') + fN(r.gap), TK.gapCls(r.gap));
    cell(tr, fN(r.target_3d)); cell(tr, fN(r.actual_3d));
    pillCell(tr, r.ach_3d, r.ach_3d);
    cell(tr, (r.gap_3d > 0 ? '+' : '') + fN(r.gap_3d), TK.gapCls(r.gap_3d));
    cell(tr, fN(r.stock18)); cell(tr, fN(r.stockN));
    tb.append(tr);
  });
});

dash.draw('hourly-rows', (tb) => {
  const d = dash.data('hourly_day');
  if (tableErr(tb, d, 13)) return;
  tb.replaceChildren();
  const areas = d.data.filter((r) => r.area !== 'TOTAL');
  let mx = 1;
  areas.forEach((r) => { for (let b = 10; b <= 20; b++) mx = Math.max(mx, r['b' + b]); });
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.area; const tot = r.area === 'TOTAL'; if (tot) tr.className = 'tot';
    cell(tr, r.area, 'l'); cell(tr, fN(r.total));
    for (let b = 10; b <= 20; b++) {
      const v = r['b' + b];
      const pct = tot ? 0 : Math.round(v / mx * 60);
      cell(tr, String(v), v ? '' : 'dim', pct ? { background: 'color-mix(in srgb, ' + dash.colors[0] + ' ' + pct + '%, transparent)' } : null);
    }
    tb.append(tr);
  });
});

// ---- By Shop: export CSV / capture PNG (files are offered to the viewer, who confirms the save) ----
const shopFiltered = () => {
  const d = dash.data('shop_day');
  if (d.status !== 'ok') return null;
  const st = TK.state, q = st.q.trim().toLowerCase();
  return d.data.filter((r) => (!st.area || r.area === st.area) && (!st.type || r.type_shop === st.type) && (!st.sale || r.actual === 0) && (!q || r.shop.toLowerCase().includes(q)));
};
const shopCols = () => [
  ['shop', 'Shop'], ['area', 'Area'], ['type_shop', 'Type'], ['target_day', 'Target/วัน'], ['actual', 'Actual/วัน'], ['ach', '%ACH Day'], ['gap', 'GAP Day'],
  ['target_3d', 'Target ' + TK.P().label], ['actual_3d', 'Actual ' + TK.P().label], ['ach_3d', '%ACH ' + TK.P().label], ['gap_3d', 'GAP ' + TK.P().label]
];
const shopMsg = (ok) => {
  document.querySelectorAll('#shop-msg-ok').forEach((e) => { e.hidden = !ok; });
  document.querySelectorAll('#shop-msg-bad').forEach((e) => { e.hidden = ok !== false; });
};
const saveFile = async (filename, data) => {
  try {
    const dl = await claude.use('downloads');
    if (!dl) { shopMsg(false); return; }
    await dl.save({ filename, data });
    shopMsg(true);
  } catch (e) { shopMsg(e && e.code === 'declined' ? null : false); }
};
const dayTag = () => { const k = dash.data('kpi'); return k.status === 'ok' && k.data[0] ? k.data[0].day : 'day'; };
const cellText = (r, f) => (r[f] == null ? '' : (f === 'ach' || f === 'ach_3d') ? d3.format('.1f')(r[f]) + '%' : String(r[f]));

document.querySelectorAll('#shop-export').forEach((btn) => btn.addEventListener('click', () => {
  const rows = shopFiltered(); if (!rows) return;
  const esc = (v) => { const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = [shopCols().map((c) => esc(c[1])).join(',')].concat(rows.map((r) => shopCols().map((c) => esc(cellText(r, c[0]))).join(',')));
  saveFile('By_Shop_' + dayTag() + '.csv', '﻿' + lines.join('\n'));
}));

document.querySelectorAll('#shop-capture').forEach((btn) => btn.addEventListener('click', async () => {
  const rows = shopFiltered(); if (!rows) return;
  try { await document.fonts.load('600 16px Sarabun'); } catch (e) { /* fall back to system font */ }
  const W = [300, 190, 120, 90, 90, 90, 80, 100, 100, 100, 90], RH = 30, HEAD = 96, PAD = 20;
  const width = d3.sum(W) + PAD * 2, height = HEAD + RH * (rows.length + 1) + PAD * 2;
  const s = 2, cv = document.createElement('canvas'); cv.width = width * s; cv.height = height * s;
  const g = cv.getContext('2d'); g.scale(s, s);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, width, height);
  const grad = g.createLinearGradient(0, 0, width, 0); grad.addColorStop(0, '#000000'); grad.addColorStop(.5, '#1d1d1f'); grad.addColorStop(1, '#48484a');
  g.fillStyle = grad; g.fillRect(0, 0, width, 70);
  g.fillStyle = '#fff'; g.font = '700 24px Sarabun, sans-serif'; g.fillText('iPhone Dec Challenge — By Shop', PAD, 34);
  const st = TK.state;
  g.font = '400 15px Sarabun, sans-serif';
  g.fillText('วันที่ ' + dayTag() + ' · ' + TK.P().name + ' · ' + (st.area || 'ทุก Area') + ' · ' + (st.type || 'ทุก Type') + ' · ' + rows.length + ' ร้าน', PAD, 58);
  let y = HEAD + PAD - 10;
  const drawRow = (vals, opt) => {
    let x = PAD;
    if (opt.bg) { g.fillStyle = opt.bg; g.fillRect(PAD, y - 20, d3.sum(W), RH); }
    vals.forEach((v, i) => {
      g.fillStyle = opt.colors ? opt.colors[i] : '#222';
      g.font = (opt.bold ? '700 ' : '400 ') + '14px Sarabun, sans-serif';
      const left = i < 3;
      g.textAlign = left ? 'left' : 'right';
      let t = String(v);
      while (left && g.measureText(t).width > W[i] - 10 && t.length > 3) t = t.slice(0, -2) + '…';
      g.fillText(t, left ? x + 6 : x + W[i] - 8, y);
      x += W[i];
    });
    g.strokeStyle = '#eee'; g.beginPath(); g.moveTo(PAD, y + 10); g.lineTo(PAD + d3.sum(W), y + 10); g.stroke();
    y += RH;
  };
  drawRow(shopCols().map((c) => c[1]), { bold: true, bg: '#f5f5f7', colors: shopCols().map(() => '#1d1d1f') });
  rows.forEach((r, i) => {
    const vals = shopCols().map((c) => (c[0] === 'target_day' || c[0].indexOf('target') === 0 || c[0].indexOf('actual') === 0 || c[0].indexOf('gap') === 0) && r[c[0]] != null ? fN(r[c[0]]) : cellText(r, c[0]) || '–');
    const col = (v) => TK.achInk(v);
    const colors = shopCols().map((c) => (c[0] === 'ach' ? col(r.ach) : c[0] === 'ach_3d' ? col(r.ach_3d) : c[0] === 'gap' ? TK.gapInk(r.gap) : c[0] === 'gap_3d' ? TK.gapInk(r.gap_3d) : i >= 0 && c[0] === 'shop' ? '#222' : '#444'));
    drawRow(vals, { bg: i % 2 ? '#fafafa' : null, colors });
  });
  cv.toBlob((blob) => showShot(blob, 'By_Shop_' + dayTag() + '.png'), 'image/png');
}));

// ---- By Area: capture PNG ----
const areaMsg = (ok) => {
  document.querySelectorAll('#area-msg-ok').forEach((e) => { e.hidden = !ok; });
  document.querySelectorAll('#area-msg-bad').forEach((e) => { e.hidden = ok !== false; });
};
document.querySelectorAll('#area-capture').forEach((btn) => btn.addEventListener('click', async () => {
  const d = dash.data('area_day');
  if (d.status !== 'ok') return;
  try { await document.fonts.load('600 16px Sarabun'); } catch (e) { /* system font */ }
  const COLS = [['rank', 'Rank', 70], ['region_group', 'Region', 70], ['area', 'Area', 210], ['shops', 'Shops', 60], ['no_sale', 'No Sale', 70],
    ['target_day', 'Target/วัน', 85], ['actual', 'Actual/วัน', 85], ['ach_day', '%ACH Day', 85], ['gap', 'GAP Day', 75],
    ['target_3d', 'Target ' + TK.P().label, 95], ['actual_3d', 'Actual ' + TK.P().label, 95], ['ach_3d', '%ACH ' + TK.P().label, 95], ['gap_3d', 'GAP ' + TK.P().label, 85],
    ['stock18', 'Stock 18', 80], ['stockN', 'Stock N-', 80]];
  const rows = d.data, nA = rows.length - 1;
  const RH = 32, HEAD = 96, PAD = 20, TW = d3.sum(COLS, (c) => c[2]);
  const width = TW + PAD * 2, height = HEAD + RH * (rows.length + 1) + PAD * 2;
  const s = 2, cv = document.createElement('canvas'); cv.width = width * s; cv.height = height * s;
  const g = cv.getContext('2d'); g.scale(s, s);
  g.fillStyle = '#fff'; g.fillRect(0, 0, width, height);
  const grad = g.createLinearGradient(0, 0, width, 0); grad.addColorStop(0, '#000000'); grad.addColorStop(.5, '#1d1d1f'); grad.addColorStop(1, '#48484a');
  g.fillStyle = grad; g.fillRect(0, 0, width, 70);
  g.fillStyle = '#fff'; g.font = '700 24px Sarabun, sans-serif'; g.textAlign = 'left';
  g.fillText('iPhone Dec Challenge — By Area', PAD, 34);
  g.font = '400 15px Sarabun, sans-serif';
  g.fillText('วันที่ ' + dayTag() + ' · ' + TK.P().name + ' · Rank ตาม ' + ((dash.params() || {}).rankby === 'p' ? '%ACH รวม ' + TK.P().label + ' Dec' : '%ACH Day') + ' · 🥇🥈🥉 TOP 3 · 🔻 BOTTOM 3', PAD, 58);
  let y = HEAD + PAD - 10;
  const col = (v) => TK.achInk(v);
  const drawRow = (vals, colors, bg, bold, bar) => {
    if (bg) { g.fillStyle = bg; g.fillRect(PAD, y - 21, TW, RH); }
    if (bar) { g.fillStyle = bar; g.fillRect(PAD, y - 21, 4, RH); }
    let x = PAD;
    vals.forEach((v, i) => {
      const left = i <= 2;
      g.textAlign = left ? 'left' : 'right';
      g.fillStyle = colors[i]; g.font = (bold ? '700 ' : '400 ') + '15px Sarabun, sans-serif';
      g.fillText(String(v), left ? x + 8 : x + COLS[i][2] - 8, y);
      x += COLS[i][2];
    });
    g.strokeStyle = '#eee'; g.beginPath(); g.moveTo(PAD, y + 11); g.lineTo(PAD + TW, y + 11); g.stroke();
    y += RH;
  };
  drawRow(COLS.map((c) => c[1]), COLS.map(() => '#1d1d1f'), '#f5f5f7', true);
  rows.forEach((r) => {
    const tot = r.area === 'TOTAL';
    const isTop = !tot && r.rank <= 3, isBot = !tot && r.rank > nA - 3;
    const medal = { 1: '🥇 ', 2: '🥈 ', 3: '🥉 ' }[r.rank] || (isBot ? '🔻 ' : '');
    const vals = COLS.map(([f]) => {
      if (f === 'rank') return tot ? '' : medal + r.rank;
      if (f === 'ach_day' || f === 'ach_3d') return r[f] == null ? '–' : d3.format('.1f')(r[f]) + '%';
      if (f === 'gap' || f === 'gap_3d') return (r[f] > 0 ? '+' : '') + fN(r[f]);
      if (f === 'region_group' || f === 'area') return r[f] || '';
      return fN(r[f]);
    });
    const colors = COLS.map(([f]) => (f === 'ach_day' || f === 'ach_3d' ? col(r[f]) : f === 'gap' || f === 'gap_3d' ? TK.gapInk(r[f]) : f === 'no_sale' && r.no_sale ? '#c8102e' : f === 'region_group' ? '#888' : '#222'));
    drawRow(vals, colors, tot ? '#f3f3f3' : isTop ? '#e6f4ec' : isBot ? '#fff0ef' : null, tot, isTop ? '#34c759' : isBot ? '#ff3b30' : null);
  });
  cv.toBlob((blob) => showShot(blob, 'By_Area_' + dayTag() + '.png'), 'image/png');
}));

dash.draw('trend-chart', (el) => {
  const d = dash.data('trend_daily');
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') { const p = document.createElement('p'); p.className = 'tk-err'; p.textContent = 'โหลดกราฟไม่สำเร็จ'; el.append(p); } return; }
  const rows = d.data;
  const W = el.clientWidth || 800, H = 320, m = { t: 24, r: 12, b: 46, l: 44 };
  const x = d3.scaleBand().domain(rows.map((r) => r.date)).range([m.l, W - m.r]).padding(0.22);
  const ymax = d3.max(rows, (r) => Math.max(r.total || 0, r.target || 0)) || 1;
  const y = d3.scaleLinear().domain([0, ymax * 1.15]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
    .attr('aria-label', 'กราฟยอดขาย iPhone รายวัน 23 Nov ถึง 11 Dec เทียบเป้าต่อวัน');
  const ch = rows.filter((r) => r.challenge);
  if (ch.length) svg.append('rect').attr('x', x(ch[0].date) - x.step() * x.paddingOuter() / 2).attr('y', m.t - 14).attr('width', x(ch[ch.length - 1].date) + x.bandwidth() - x(ch[0].date) + x.step() * 0.2).attr('height', H - m.b - m.t + 14).attr('fill', 'rgba(0, 113, 227, .06)').attr('rx', 8);
  if (ch.length) svg.append('text').attr('x', x(ch[0].date) + 4).attr('y', m.t - 2).attr('class', 'vlab').style('fill', '#0071e3').text('Challenge 5–11 Dec');
  svg.append('g').attr('class', 'grid').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(','))).call((g) => g.select('.domain').remove());
  const step = Math.max(1, Math.ceil(rows.length / Math.max(1, Math.floor((W - m.l) / 46))));
  svg.append('g').attr('class', 'axis').attr('transform', 'translate(0,' + (H - m.b) + ')')
    .call(d3.axisBottom(x).tickValues(rows.filter((r, i) => i % step === 0).map((r) => r.date)).tickFormat((v) => { const r = rows.find((q) => q.date === v); return r.label; }));
  const tip = document.createElement('div'); tip.className = 'tk-tip2'; tip.hidden = true; el.append(tip);
  const show = (ev, r) => {
    tip.replaceChildren();
    const s = document.createElement('strong'); s.textContent = r.dow + ' ' + r.label + (r.challenge ? ' · Challenge' : ''); tip.append(s);
    const line = (t) => { const dv = document.createElement('div'); dv.textContent = t; tip.append(dv); };
    if (r.has_data) { line('ยอดรวม ' + fN(r.total) + ' เครื่อง'); line('iPhone 18 ' + fN(r.iph18) + ' · N- ' + fN(r.iphN)); } else line('ยังไม่มีข้อมูล');
    if (r.target) line('เป้า ' + fN(r.target) + (r.ach != null ? ' · %ACH ' + fP(r.ach) : ''));
    tip.hidden = false;
    const b = el.getBoundingClientRect();
    let lx = ev.clientX - b.left + 12; if (lx + tip.offsetWidth > b.width) lx = ev.clientX - b.left - tip.offsetWidth - 12;
    tip.style.left = Math.max(0, lx) + 'px'; tip.style.top = Math.max(0, ev.clientY - b.top - 10) + 'px';
  };
  const g = svg.append('g');
  rows.forEach((r) => {
    const gx = g.append('g').on('mousemove', (ev) => show(ev, r)).on('mouseleave', () => { tip.hidden = true; });
    gx.append('rect').attr('x', x(r.date)).attr('y', m.t).attr('width', x.bandwidth()).attr('height', H - m.b - m.t).attr('fill', 'transparent');
    if (!r.has_data) return;
    gx.append('rect').attr('x', x(r.date)).attr('width', x.bandwidth()).attr('y', y(r.iph18)).attr('height', y(0) - y(r.iph18)).attr('fill', '#1d1d1f').attr('rx', 2);
    gx.append('rect').attr('x', x(r.date)).attr('width', x.bandwidth()).attr('y', y(r.total)).attr('height', y(r.iph18) - y(r.total)).attr('fill', '#c7c7cc').attr('rx', 2);
    if (x.bandwidth() >= 16) gx.append('text').attr('class', 'vlab').attr('x', x(r.date) + x.bandwidth() / 2).attr('y', y(r.total) - 5).attr('text-anchor', 'middle')
      .attr('data-source', 'trend_daily').attr('data-field', 'total').attr('data-where', 'date=' + r.date).text(fN(r.total));
  });
  rows.filter((r) => r.target).forEach((r) => {
    svg.append('line').attr('x1', x(r.date) - x.step() * 0.11).attr('x2', x(r.date) + x.bandwidth() + x.step() * 0.11).attr('y1', y(r.target)).attr('y2', y(r.target))
      .attr('stroke', '#222').attr('stroke-width', 2).attr('stroke-dasharray', '4 3').style('pointer-events', 'none');
  });
});

dash.draw('shop-area-opts', (sel) => {
  const d = dash.data('area_day');
  const names = d.status === 'ok' ? d.data.filter((r) => r.area !== 'TOTAL').map((r) => r.area).sort() : [];
  sel.replaceChildren(new Option('ทุก Area', ''), ...names.map((n) => new Option(n, n)));
  sel.value = TK.state.area;
  sel.onchange = () => { TK.state.area = sel.value; redrawShops(); };
});

dash.draw('shop-rows', (tb) => {
  const d = dash.data('shop_day');
  if (tableErr(tb, d, 11)) return;
  tb.replaceChildren();
  const st = TK.state, q = st.q.trim().toLowerCase();
  const rows = d.data.filter((r) => (!st.area || r.area === st.area) && (!st.type || r.type_shop === st.type) && (!st.sale || r.actual === 0) && (!q || r.shop.toLowerCase().includes(q)));
  if (!rows.length) { const tr = document.createElement('tr'); cell(tr, 'ไม่พบร้านตามตัวกรอง', 'l dim').colSpan = 11; tb.append(tr); return; }
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.shop;
    cell(tr, r.shop, 'l'); cell(tr, r.area, 'l dim'); cell(tr, r.type_shop, 'l dim');
    cell(tr, fN(r.target_day), r.target_day ? '' : 'dim'); cell(tr, fN(r.actual), r.actual ? '' : 'tk-bad');
    if (r.ach == null) cell(tr, '–', 'dim'); else pillCell(tr, r.ach, r.ach);
    cell(tr, (r.gap > 0 ? '+' : '') + fN(r.gap), TK.gapCls(r.gap));
    cell(tr, fN(r.target_3d), r.target_3d ? '' : 'dim'); cell(tr, fN(r.actual_3d), r.actual_3d ? '' : 'dim');
    if (r.ach_3d == null) cell(tr, '–', 'dim'); else pillCell(tr, r.ach_3d, r.ach_3d);
    cell(tr, (r.gap_3d > 0 ? '+' : '') + fN(r.gap_3d), TK.gapCls(r.gap_3d));
    tb.append(tr);
  });
});

// ---- Text for LINE ----
dash.draw('line-text', (el) => {
  const d = dash.data('line_text');
  el.textContent = d.status === 'ok' && d.data[0] ? d.data[0].text : d.status === 'error' ? 'สร้างข้อความไม่สำเร็จ: ' + (d.error && d.error.message ? d.error.message : 'ไม่ทราบสาเหตุ') : 'กำลังโหลด…';
});
// The panel starts closed, so draw its text again each time it opens
document.querySelectorAll('#line-text').forEach((box) => box.addEventListener('toggle', () => { if (box.open) dash.draw('line-text'); }));
document.querySelectorAll('#line-copy').forEach((btn) => btn.addEventListener('click', async () => {
  const d = dash.data('line_text');
  if (d.status !== 'ok' || !d.data[0]) return;
  const text = d.data[0].text;
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
  }
  document.querySelectorAll('#line-msg-ok').forEach((m) => { m.hidden = !ok; });
  document.querySelectorAll('#line-msg-bad').forEach((m) => { m.hidden = ok; });
}));

// ---- Capture as a picture: copy it to the clipboard and show it, so it can be pasted straight into LINE ----
const SHOT = { blob: null, name: '', url: '' };
const showShot = async (blob, name) => {
  if (!blob) return;
  SHOT.blob = blob; SHOT.name = name;
  if (SHOT.url) URL.revokeObjectURL(SHOT.url);
  SHOT.url = URL.createObjectURL(blob);
  let copied = false;
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); copied = true; } catch (e) { copied = false; }
  document.querySelectorAll('#shot-img').forEach((img) => { img.src = SHOT.url; });
  document.querySelectorAll('#shot-ok').forEach((p) => { p.hidden = !copied; });
  document.querySelectorAll('#shot-manual').forEach((p) => { p.hidden = true; });
  document.querySelectorAll('#shot-box').forEach((b) => { b.hidden = false; });
};
// Clicking the picture copies it (a click is a fresh user action, so the browser is more willing to allow it)
TK.showShot = showShot;   // used by the Dec26 captures (dec_draw.js)
document.querySelectorAll('#shot-img').forEach((img) => img.addEventListener('click', async () => {
  if (!SHOT.blob) return;
  let copied = false;
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': SHOT.blob })]); copied = true; } catch (e) { copied = false; }
  document.querySelectorAll('#shot-ok').forEach((p) => { p.hidden = !copied; });
  document.querySelectorAll('#shot-manual').forEach((p) => { p.hidden = copied; });
}));
document.querySelectorAll('#shot-close').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#shot-box').forEach((x) => { x.hidden = true; });
}));
document.querySelectorAll('#shot-box').forEach((b) => b.addEventListener('click', (ev) => { if (ev.target === b) b.hidden = true; }));
document.querySelectorAll('#shot-save').forEach((b) => b.addEventListener('click', async () => {
  if (!SHOT.blob) return;
  try { const dl = await claude.use('downloads'); if (dl) await dl.save({ filename: SHOT.name, data: SHOT.blob }); } catch (e) { /* the viewer declined or saving is unavailable */ }
}));

// ---- สรุปรายรุ่นรายวัน (DSRO layout) ----
const MS_GROUPS = [['18 Series', [['18P', 'Pro'], ['18PM', 'ProMax'], ['DUO', 'Duo']], 'g18'], ['17 Series', [['17', 'Normal'], ['AIR', 'Air'], ['17P', 'Pro'], ['17PM', 'ProMax']], 'g17'], ['15', [['OTH', '15 / N-']], 'g15'], ['Summary', [['T18', 'Total 18'], ['TN', 'Total N-'], ['TOT', 'Total']], 'gsum']];
const msTone = (v) => (v == null ? '' : v >= 80 ? 'tk-good' : v >= 60 ? 'tk-mid-c' : 'tk-bad');
// One day's table as CSV (opens in Excel; Thai text kept with a BOM)
const msExport = async (r) => {
  const cols = []; MS_GROUPS.forEach(([g, cs]) => cs.forEach(([k, lab]) => cols.push({ k, lab, g })));
  const esc = (v) => { const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const val = (f, k) => { const v = r[f + k]; if (v == null) return ''; if (f === 'p_') return d3.format('.1f')(v) + '%'; if (f === 'w_') return (v >= 0 ? '+' : '') + v + '%'; return v; };
  const lines = [['WW'].concat(cols.map((c) => c.g)), [r.label + ' ' + r.period].concat(cols.map((c) => c.lab))];
  [['Target', 't_'], ['Actual', 'a_'], ['%ACH', 'p_'], ['Last Week', 'l_'], ['%WoW', 'w_']].forEach(([n, f]) => lines.push([n].concat(cols.map((c) => val(f, c.k)))));
  const data = '﻿' + lines.map((l) => l.map(esc).join(',')).join('\n');
  try { const dl = await claude.use('downloads'); if (dl) await dl.save({ filename: 'Model_Summary_' + r.date + '.csv', data }); } catch (e) { /* the viewer declined or saving is unavailable */ }
};
dash.draw('model-summary', (el) => {
  const d = dash.data(el.dataset.source || 'model_summary');
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') { const p = document.createElement('p'); p.className = 'tk-err'; p.textContent = 'โหลดตารางสรุปไม่สำเร็จ'; el.append(p); } return; }
  // show days that have data plus the next day only; later days appear as the challenge goes on
  const lastHas = d.data.filter((r) => r.has_data).reduce((m, r) => (r.date > m ? r.date : m), '2026-12-04');
  const until = TK.addDays(lastHas, 1) > '2026-12-07' ? TK.addDays(lastHas, 1) : '2026-12-07';   // always the whole weekend 5–7
  d.data.filter((r) => (r.show != null ? r.show : r.date <= until)).forEach((r) => {
    const wrap = document.createElement('div'); wrap.className = 'tk-wrap tk-ms-block';
    const tb = document.createElement('table'); tb.className = 'tk-table tk-ms';
    const h1 = document.createElement('tr'); const h2 = document.createElement('tr');
    const c0 = document.createElement('th'); c0.className = 'l ms-corner'; c0.textContent = 'WW'; h1.append(c0);
    const c1 = document.createElement('th'); c1.className = 'l ms-day'; c1.textContent = r.label + ' · ' + (r.week ? r.week + ' · ' : '') + r.period + (r.partial ? ' (ระหว่างวัน)' : !r.has_data ? ' (ยังไม่มียอด)' : ''); h2.append(c1);
    MS_GROUPS.forEach(([g, cols, cls]) => {
      const th = document.createElement('th'); th.colSpan = cols.length; th.className = 'ms-g ' + cls; th.textContent = g; h1.append(th);
      cols.forEach(([k, lab]) => { const t = document.createElement('th'); t.className = 'ms-c ' + cls; t.textContent = lab; h2.append(t); });
    });
    const thead = document.createElement('thead'); thead.append(h1, h2); tb.append(thead);
    const body = document.createElement('tbody');
    const line = (name, f, fmt) => {
      const tr = document.createElement('tr'); const n = document.createElement('td'); n.className = 'l ms-n'; n.textContent = name; tr.append(n);
      MS_GROUPS.forEach(([, cols, cls]) => cols.forEach(([k]) => {
        const v = r[f + k]; const td = document.createElement('td'); td.className = cls;
        if (v == null) { td.textContent = '–'; td.classList.add('dim'); }
        else if (fmt === 'pct') { td.textContent = d3.format('.1f')(v) + '%'; td.classList.add(msTone(v)); }
        else if (fmt === 'wow') { td.textContent = (v >= 0 ? '▲ +' : '▼ ') + v + '%'; td.classList.add(v >= 0 ? 'tk-good' : 'tk-bad'); }
        else { td.textContent = fN(v); if (fmt === 'b') td.classList.add('ms-b'); }
        tr.append(td);
      }));
      body.append(tr);
    };
    line('Target', 't_'); line('Actual', 'a_', 'b'); line('%ACH', 'p_', 'pct'); line('Last Week', 'l_'); line('%WoW', 'w_', 'wow');
    tb.append(body);
    const bar = document.createElement('div'); bar.className = 'tk-ms-bar';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'tk-btn tk-btn-sm'; btn.textContent = '⬇ Export ' + r.label;
    btn.addEventListener('click', () => msExport(r));
    bar.append(btn);
    wrap.append(bar, tb); el.append(wrap);
  });
});
document.querySelectorAll('#ms-capture, #msd-capture').forEach((btn) => btn.addEventListener('click', async () => {
  const isDec = btn.id === 'msd-capture';
  const d = dash.data(isDec ? 'model_summary_dec' : 'model_summary');
  if (d.status !== 'ok') return;
  const rows = d.data.filter((r) => r.has_data);
  if (!rows.length) return;
  try { await document.fonts.load('600 16px Sarabun'); } catch (e) { /* system font */ }
  const cols = []; MS_GROUPS.forEach(([g, cs, cls]) => cs.forEach(([k, lab]) => cols.push({ k, lab, g, cls })));
  const W0 = 150, CW = 92, RH = 30, PAD = 20, BH = RH * 7 + 16, HEAD = 80;
  const TW = W0 + CW * cols.length, width = TW + PAD * 2, height = HEAD + BH * rows.length + PAD;
  const s = 2, cv = document.createElement('canvas'); cv.width = width * s; cv.height = height * s;
  const g = cv.getContext('2d'); g.scale(s, s);
  g.fillStyle = '#fff'; g.fillRect(0, 0, width, height);
  const grad = g.createLinearGradient(0, 0, width, 0); grad.addColorStop(0, '#000000'); grad.addColorStop(.5, '#1d1d1f'); grad.addColorStop(1, '#48484a');
  g.fillStyle = grad; g.fillRect(0, 0, width, 62);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '700 22px Sarabun, sans-serif'; g.fillText(isDec ? 'Performance iPhone Dec26 — สรุปรายรุ่นรายวัน (WW)' : 'iPhone Dec Challenge — สรุปรายรุ่นรายวัน (WW)', PAD, 30);
  g.font = '400 14px Sarabun, sans-serif'; g.fillText(isDec ? 'Target รายรุ่น = เป้าเดือนของรุ่น × สัดส่วนวันตาม 8-7-7-9 · Last Week = วันเดียวกันของสัปดาห์ก่อน' : 'Target รายรุ่น 5–7 Dec ตามตาราง Retail WW (625/วัน) · 8–11 Dec แบ่งเป้า 390 ตามสัดส่วนยอดขาย', PAD, 52);
  const BG = { g18: '#e8f2fd', g17: '#ffffff', g15: '#ffffff', gsum: '#e8f2fd' };
  const col = (v) => TK.achInk(v);
  let y = HEAD;
  rows.forEach((r) => {
    const cell = (x, yy, w, txt, opt = {}) => {
      if (opt.bg) { g.fillStyle = opt.bg; g.fillRect(x, yy, w, RH); }
      g.strokeStyle = '#ddd'; g.strokeRect(x, yy, w, RH);
      g.fillStyle = opt.color || '#222'; g.font = (opt.bold ? '700 ' : '400 ') + '14px Sarabun, sans-serif'; g.textAlign = 'center';
      g.fillText(txt, x + w / 2, yy + 20);
    };
    cell(PAD, y, W0, 'WW', { bold: true, bg: '#f1f1f1' });
    let x = PAD + W0;
    MS_GROUPS.forEach(([gname, cs, cls]) => { cell(x, y, CW * cs.length, gname, { bold: true, bg: BG[cls], color: cls === 'gsum' ? '#0071e3' : '#222' }); x += CW * cs.length; });
    y += RH;
    cell(PAD, y, W0, r.label + (r.partial ? ' *' : ''), { bold: true, bg: '#f1f1f1' });
    cols.forEach((c, i) => cell(PAD + W0 + CW * i, y, CW, c.lab, { bg: BG[c.cls] }));
    y += RH;
    [['Target', 't_'], ['Actual', 'a_'], ['%ACH', 'p_'], ['Last Week', 'l_'], ['%WoW', 'w_']].forEach(([name, f]) => {
      cell(PAD, y, W0, name, { bold: true });
      cols.forEach((c, i) => {
        const v = r[f + c.k];
        let t = v == null ? '–' : fN(v), color = '#333', bold = f === 'a_';
        if (v != null && f === 'p_') { t = d3.format('.1f')(v) + '%'; color = col(v); }
        if (v != null && f === 'w_') { t = (v >= 0 ? '▲ +' : '▼ ') + v + '%'; color = v >= 0 ? '#1f7a4d' : '#c8102e'; }
        cell(PAD + W0 + CW * i, y, CW, t, { color, bold, bg: c.cls === 'gsum' ? '#f5f8fd' : null });
      });
      y += RH;
    });
    y += 16;
  });
  cv.toBlob((blob) => showShot(blob, isDec ? 'Model_Summary_Dec26_' + rows[0].date + '.png' : 'Model_Summary.png'), 'image/png');
}));

// ---- 🗂 show / hide the 5–11 Dec challenge pages ----
document.querySelectorAll('#ch-toggle').forEach((b) => b.addEventListener('click', () => {
  const nav = document.getElementById('page-tabs'); if (!nav) return;
  const open = !nav.classList.contains('show-ch');
  nav.classList.toggle('show-ch', open);
  b.setAttribute('aria-expanded', open ? 'true' : 'false');
  b.textContent = open ? '🗂 ซ่อน Challenge 5–11 Dec' : '🗂 Challenge 5–11 Dec';
}));
// close the ⋯ menu once a hidden page is picked
document.querySelectorAll('.ch-menu-list .tk-page').forEach((b) => b.addEventListener('click', () => { const m = document.getElementById('ch-menu'); if (m) m.open = false; }));
