const decN = d3.format(',');

// ===== Daily iPhone & iPad Dec26 (tab 📱) =====
TK.state.decq = TK.state.decq || '';
const decSync = () => {
  const p = dash.params() || {};
  const cat = ['IPHONE', 'IPAD', 'ALL'].includes(p.dcat) ? p.dcat : 'IPHONE';
  document.querySelectorAll('.tk-segd').forEach((b) => {
    const on = b.dataset.dcat === cat;
    b.className = 'tk-segd' + (on ? ' is-on' : '');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
};
dash.onData(decSync);
document.querySelectorAll('.tk-segd').forEach((b) => b.addEventListener('click', () => { dash.setParams({ dcat: b.dataset.dcat }); decSync(); }));
document.querySelectorAll('#dec-reset').forEach((b) => b.addEventListener('click', () => { dash.setParams({ dday: '', dregion: '', darea: '', dtype: '' }); }));
document.querySelectorAll('#dec-q').forEach((el) => el.addEventListener('input', () => { TK.state.decq = el.value; dash.draw('dec-table'); }));

dash.draw('dec-sel', (sel) => {
  const kind = sel.dataset.kind;
  const d = dash.data('dec_opts');
  const p = dash.params() || {};
  const param = { region: 'dregion', area: 'darea', type: 'dtype', day: 'dday' }[kind];
  const vals = d.status === 'ok' ? d.data.filter((r) => r.kind === kind).map((r) => r.value) : [];
  const first = kind === 'day' ? 'วันล่าสุด' : { region: 'ทุก Region', area: 'ทุก Area', type: 'ทุก Type Shop' }[kind];
  const lab = (v) => (kind === 'day' ? (() => { const x = new Date(v + 'T00:00:00Z'); return TK.DOW[x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + TK.DEC.name; })() : v);
  sel.replaceChildren(new Option(first, ''), ...(kind === 'day' ? vals.slice().reverse() : vals).map((v) => new Option(lab(v), v)));
  sel.value = p[param] || '';
  sel.onchange = () => { const o = {}; o[param] = sel.value; if (kind === 'region') o.darea = ''; dash.setParams(o); };
});

const decPct = (v) => (v == null ? '–' : d3.format('.1f')(v) + '%');
const decT = (v) => (v == null ? '–' : decN(Math.round(v)));
const decTone = (v) => (v == null ? '' : v >= 100 ? 'g' : v >= 80 ? 'a' : 'r');
// Week pages (WK51) reuse the month layout: the same columns, with week words in the headings
const DEC_WK_WORDS = { 'Target เดือน': 'Target WK', 'Actual MTD': 'Actual WTD', '%Ach เดือน': '%Ach WK', 'เดือน (MTD)': 'สัปดาห์ (WTD)' };
const decIsWk = () => { const k = dash.data('dec_kpi'); return k.status === 'ok' && !!k.data[0] && k.data[0].mode === 'wk'; };
const decL = (t) => {
  if (!decIsWk()) return t;
  const k = dash.data('dec_kpi').data[0];
  if (t === 'เดือน (MTD)') return k.wk_label + ' · ' + k.wk_range + ' (WTD)';
  return (DEC_WK_WORDS[t] || t).replace(/WK$/, k.wk_label);
};
const DEC_COLS = [
  ['t_m', 'Target เดือน', 'T', 'm'], ['t_td', 'Target ถึงวันที่', 'T', 'm'], ['a_m', 'Actual MTD', 'N', 'm'], ['ach_td', '%Ach ถึงวันที่', 'P', 'm'],
  ['ach_m', '%Ach เดือน', 'p', 'm'], ['rr_m', 'Runrate', 'N', 'm'], ['rr_m_pct', '%Runrate', 'P', 'm'],
  ['t_d', 'Target วัน', 'T', 'd'], ['a_d', 'Actual วัน', 'N', 'd'], ['ach_d', '%Ach วัน', 'P', 'd'], ['gap_d', 'Gap วัน', 'G', 'd']
];
const decCell = (tr, r, [f, , kind, grp]) => {
  const td = document.createElement('td'); td.className = grp === 'd' ? 'dec-d' : '';
  const v = r[f];
  if (kind === 'P') { const s = document.createElement('span'); s.className = 'tk-pill'; TK.achPaint(s, v); s.textContent = decPct(v); td.append(s); }
  else if (kind === 'p') { td.textContent = decPct(v); td.classList.add('dim'); }
  else if (kind === 'T') td.textContent = decT(v);
  else if (kind === 'G') { td.textContent = v == null ? '–' : (v > 0 ? '+' : '') + decN(v); td.className += ' ' + TK.gapCls(v); }
  else td.textContent = v == null ? '–' : decN(v);
  tr.append(td);
};
const DEC_FIRST = {
  dec_region: [['rank', '#'], ['label', 'Region']],
  dec_area: [['rank', '#'], ['label', 'Area'], ['region', 'Region']],
  dec_type: [['rank', '#'], ['label', 'Type Shop']],
  dec_shop: [['rank', '#'], ['label', 'Shop'], ['area', 'Area'], ['type_shop', 'Type']],
  dec_family: [['label', 'รุ่น']],
  dec_model: [['label', 'รุ่น × ความจุ']]
};
const decRowsOf = (src, d) => {
  if (src !== 'dec_shop') return d.data;
  const q = TK.state.decq.trim().toLowerCase(), A = TK.state.decArea || '', T = TK.state.decType || '';
  const rows = d.data.filter((r) => !r.total && (!q || String(r.label).toLowerCase().includes(q) || String(r.shop_code).includes(q)) && (!A || r.area === A) && (!T || r.type_shop === T));
  const tot0 = d.data.find((r) => r.total);
  if (!q && !A && !T) return tot0 ? rows.concat([tot0]) : rows;
  // The TOTAL row follows the shop filters: sum the shown shops and work the ratios out again
  const s = (f) => d3.sum(rows, (r) => +r[f] || 0), pc = (a, b) => (b ? Math.round(a / b * 1000) / 10 : null);
  const t = { key: 'TOTAL', label: 'TOTAL', total: true, t_m: s('t_m'), t_td: s('t_td'), t_d: s('t_d'), a_m: s('a_m'), a_d: s('a_d'), rr_m: s('rr_m'), rr_d: s('rr_d') };
  Object.assign(t, { ach_td: pc(t.a_m, t.t_td), ach_m: pc(t.a_m, t.t_m), rr_m_pct: pc(t.rr_m, t.t_m), ach_d: pc(t.a_d, t.t_d), rr_d_pct: pc(t.rr_d, t.t_d), gap_td: t.a_m - t.t_td, gap_d: Math.round(t.a_d - t.t_d) });
  return rows.concat([t]);
};
const decFirst = (src) => DEC_FIRST[src];
dash.draw('dec-table', (el) => {
  const src = el.dataset.source;
  const d = dash.data(src);
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') { const p = document.createElement('p'); p.className = 'tk-err'; p.textContent = 'โหลดข้อมูลไม่สำเร็จ'; el.append(p); } return; }
  const first = DEC_FIRST[src];
  const tb = document.createElement('table'); tb.className = 'tk-table dec-table';
  const thead = document.createElement('thead');
  const h1 = document.createElement('tr'), h2 = document.createElement('tr');
  const th0 = document.createElement('th'); th0.colSpan = first.length; th0.className = 'l'; h1.append(th0);
  const g1 = document.createElement('th'); g1.colSpan = 7; g1.textContent = decL('เดือน (MTD)'); g1.className = 'dec-gm';
  const g2 = document.createElement('th'); g2.colSpan = DEC_COLS.filter((c) => c[3] === 'd').length; g2.textContent = 'วันที่เลือก'; g2.className = 'dec-gd';
  h1.append(g1, g2);
  first.forEach(([, t]) => { const th = document.createElement('th'); th.className = 'l'; th.textContent = t; h2.append(th); });
  DEC_COLS.forEach(([, t, , g]) => { const th = document.createElement('th'); th.textContent = decL(t); if (g === 'd') th.className = 'dec-d'; h2.append(th); });
  thead.append(h1, h2); tb.append(thead);
  const body = document.createElement('tbody');
  const rows = decRowsOf(src, d);
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.key; if (r.total) tr.className = 'tot';
    first.forEach(([f]) => {
      const td = document.createElement('td'); td.className = 'l' + (['region', 'area', 'type_shop'].includes(f) ? ' dim' : f === 'rank' ? ' dec-rk' : '');
      td.textContent = f === 'rank' ? (r.total || r.rank == null ? '' : r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : String(r.rank)) : r[f] == null ? '' : String(r[f]);
      tr.append(td);
    });
    DEC_COLS.forEach((c) => decCell(tr, r, c));
    body.append(tr);
  });
  if (rows.length <= 1) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = first.length + DEC_COLS.length; td.className = 'l dim'; td.textContent = 'ไม่พบข้อมูลตามตัวกรอง'; tr.append(td); body.prepend(tr); }
  tb.append(body); el.append(tb);
});

dash.draw('dec-weeks', (el) => {
  const d = dash.data('dec_week');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  d.data.forEach((w) => {
    const c = document.createElement('div'); c.className = 'dec-wk' + (w.status === 'กำลังขาย' ? ' on' : '');
    const h = document.createElement('div'); h.className = 'dec-wk-h';
    const b = document.createElement('strong'); b.textContent = w.week + ' · ' + w.range;
    const s = document.createElement('span'); s.textContent = w.status; h.append(b, s);
    const big = document.createElement('div'); big.className = 'dec-wk-big ' + decTone(w.ach); big.textContent = w.ach == null ? '–' : decPct(w.ach);
    const ln = (k, v) => { const p = document.createElement('p'); const a = document.createElement('span'); a.textContent = k; const z = document.createElement('b'); z.textContent = v; p.append(a, z); return p; };
    const bar = document.createElement('div'); bar.className = 'tk-bar'; const f = document.createElement('span'); f.style.width = Math.min(100, w.ach || 0) + '%'; f.style.background = w.ach >= 100 ? '#34c759' : '#0071e3'; bar.append(f);
    c.append(h, big, ln('Share', w.share == null ? '–' : w.share + '% · ' + w.days + ' วัน'), ln('Target', decN(w.target)), ln('Actual', w.actual == null ? '–' : decN(w.actual)), bar);
    el.append(c);
  });
});

dash.draw('dec-chart', (el) => {
  const d = dash.data('dec_daily');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const rows = d.data, cum = el.dataset.mode === 'cum';
  const W = el.clientWidth || 700, H = 300, m = { t: 18, r: 12, b: 34, l: 52 };
  const x = d3.scaleBand().domain(rows.map((r) => r.date)).range([m.l, W - m.r]).padding(0.2);
  const yv = (r) => (cum ? [r.cum_target, r.cum_actual || 0] : [r.target, r.actual || 0]);
  const y = d3.scaleLinear().domain([0, (d3.max(rows, (r) => d3.max(yv(r))) || 1) * 1.1]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
    .attr('aria-label', cum ? 'กราฟยอดสะสมเทียบเป้าสะสมทั้งเดือน' : 'กราฟยอดรายวันเทียบเป้ารายวันทั้งเดือน');
  rows.filter((r) => r.we).forEach((r) => svg.append('rect').attr('x', x(r.date) - x.step() * x.paddingInner() / 2).attr('y', m.t).attr('width', x.step()).attr('height', H - m.b - m.t).attr('fill', 'rgba(0,0,0,.04)'));
  svg.append('g').attr('class', 'grid').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(','))).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).tickFormat((v) => +v.slice(8, 10)));
  if (!cum) {
    rows.forEach((r) => {
      if (r.actual == null) return;
      svg.append('rect').attr('x', x(r.date)).attr('width', x.bandwidth()).attr('y', y(r.actual)).attr('height', y(0) - y(r.actual)).attr('rx', 2)
        .attr('fill', r.selected ? '#0071e3' : r.ach >= 100 ? '#34c759' : '#1d1d1f').attr('opacity', r.partial ? 0.55 : 1);
    });
    const line = d3.line().curve(d3.curveStepAfter).x((r) => x(r.date) - x.step() * x.paddingInner() / 2).y((r) => y(r.target));
    svg.append('path').datum(rows.concat([Object.assign({}, rows[rows.length - 1], { date: '__end' })]).map((r) => r)).attr('fill', 'none').attr('stroke', '#1f1f1f').attr('stroke-width', 2)
      .attr('d', d3.line().curve(d3.curveStepAfter).x((r, i) => (r.date === '__end' ? W - m.r : x(r.date) - x.step() * x.paddingInner() / 2)).y((r) => y(r.target)));
  } else {
    const cx = (r) => x(r.date) + x.bandwidth() / 2;
    svg.append('path').datum(rows).attr('fill', 'none').attr('stroke', '#1f1f1f').attr('stroke-width', 2).attr('stroke-dasharray', '5 3').attr('d', d3.line().x(cx).y((r) => y(r.cum_target)));
    const act = rows.filter((r) => r.cum_actual != null);
    svg.append('path').datum(act).attr('fill', 'rgba(0,113,227,.10)').attr('d', d3.area().x(cx).y0(y(0)).y1((r) => y(r.cum_actual)));
    svg.append('path').datum(act).attr('fill', 'none').attr('stroke', '#0071e3').attr('stroke-width', 3).attr('d', d3.line().x(cx).y((r) => y(r.cum_actual)));
    act.forEach((r) => svg.append('circle').attr('cx', cx(r)).attr('cy', y(r.cum_actual)).attr('r', r.selected ? 5 : 3).attr('fill', '#0071e3'));
  }
  const tip = document.createElement('div'); tip.className = 'tk-tip2'; tip.hidden = true; el.append(tip);
  rows.forEach((r) => {
    svg.append('rect').attr('x', x(r.date) - x.step() * x.paddingInner() / 2).attr('y', m.t).attr('width', x.step()).attr('height', H - m.b - m.t).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        tip.replaceChildren();
        const s = document.createElement('strong'); s.textContent = r.dow + ' ' + r.label + ' ' + TK.DEC.name + ' · ' + r.week; tip.append(s);
        const ln = (t) => { const z = document.createElement('div'); z.textContent = t; tip.append(z); };
        ln('Target ' + decN(r.target) + (r.actual != null ? ' · Actual ' + decN(r.actual) + ' · ' + decPct(r.ach) : ''));
        ln('สะสม: Target ' + decN(r.cum_target) + (r.cum_actual != null ? ' · Actual ' + decN(r.cum_actual) + ' · ' + decPct(r.cum_ach) : ''));
        tip.hidden = false;
        const b = el.getBoundingClientRect();
        let lx = ev.clientX - b.left + 12; if (lx + tip.offsetWidth > b.width) lx = ev.clientX - b.left - tip.offsetWidth - 12;
        tip.style.left = Math.max(0, lx) + 'px'; tip.style.top = Math.max(0, ev.clientY - b.top - 10) + 'px';
      })
      .on('mouseleave', () => { tip.hidden = true; })
      .on('click', () => { if (r.actual != null) dash.setParams({ dday: r.date }); });
  });
});

dash.draw('dec-daily-rows', (tb) => {
  const d = dash.data('dec_daily');
  tb.replaceChildren();
  if (d.status !== 'ok') return;
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.date;
    tr.className = (r.we ? 'we' : '') + (r.selected ? ' is-top' : '') + (r.actual == null ? ' future' : '');
    const c = (t, cls) => { const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = t; tr.append(td); return td; };
    c(r.label + ' ' + TK.DEC.th, 'l'); c(r.dow + (r.we ? ' · WE' : ' · WD'), 'l dim'); c(r.week, 'dim');
    c(decN(r.target)); c(r.actual == null ? '—' : decN(r.actual));
    const gd = c(r.gap == null ? '—' : (r.gap > 0 ? '+' : '') + decN(r.gap)); if (r.gap != null) gd.className = TK.gapCls(r.gap);
    const p = c(''); if (r.ach != null) { const s = document.createElement('span'); s.className = 'tk-pill'; TK.achPaint(s, r.ach); s.textContent = decPct(r.ach); p.append(s); } else p.textContent = '—';
    c(decN(r.cum_target)); c(r.cum_actual == null ? '—' : decN(r.cum_actual));
    const cg = r.cum_actual == null ? null : r.cum_actual - r.cum_target;
    const gc = c(cg == null ? '—' : (cg > 0 ? '+' : '') + decN(cg)); if (cg != null) gc.className = TK.gapCls(cg);
    const q = c(''); if (r.cum_ach != null) { const s = document.createElement('span'); s.className = 'tk-pill'; TK.achPaint(s, r.cum_ach); s.textContent = decPct(r.cum_ach); q.append(s); } else q.textContent = '—';
    tb.append(tr);
  });
});

document.querySelectorAll('#dec-shop-export').forEach((btn) => btn.addEventListener('click', async () => {
  const d = dash.data('dec_shop'); if (d.status !== 'ok') return;
  const k = dash.data('dec_kpi'); const kk = k.status === 'ok' && k.data[0] ? k.data[0] : {};
  const cols = [['shop_code', 'Shop Code'], ['label', 'Shop'], ['region', 'Region'], ['area', 'Area'], ['type_shop', 'Type']].concat(DEC_COLS.map(([f, t]) => [f, decL(t)]));
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = [cols.map((c) => esc(c[1])).join(',')].concat(decRowsOf('dec_shop', d).map((r) => cols.map(([f]) => esc(r[f])).join(',')));
  try { const dl = await claude.use('downloads'); if (dl) await dl.save({ filename: TK.DEC.tag + '_' + (kk.cat_label || 'iPhone').replace(/\W+/g, '') + '_By_Shop_' + (kk.day || '') + '.csv', data: '﻿' + lines.join('\n') }); } catch (e) { /* declined or unavailable */ }
}));

// ===== Rank toggle (%Ach Day / %Ach Month), shared by the tables, captures and Text for LINE =====
const decRankSync = () => {
  const m = (dash.params() || {}).drank === 'm' ? 'm' : 'day';
  document.querySelectorAll('.tk-segr').forEach((b) => {
    const on = b.dataset.drank === m;
    b.className = 'tk-segr' + (on ? ' is-on' : '');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
};
dash.onData(decRankSync);
document.querySelectorAll('.tk-segr').forEach((b) => b.addEventListener('click', () => { dash.setParams({ drank: b.dataset.drank }); decRankSync(); }));

// ===== By Shop: Area / Type Shop filters (only this table) =====
TK.state.decArea = TK.state.decArea || ''; TK.state.decType = TK.state.decType || '';
dash.draw('dec-shop-sel', (sel) => {
  const d = dash.data('dec_shop');
  const kind = sel.dataset.kind, f = kind === 'area' ? 'area' : 'type_shop', st = kind === 'area' ? 'decArea' : 'decType';
  const vals = d.status === 'ok' ? [...new Set(d.data.filter((r) => !r.total).map((r) => r[f]).filter(Boolean))].sort() : [];
  if (TK.state[st] && !vals.includes(TK.state[st])) TK.state[st] = '';
  sel.replaceChildren(new Option(kind === 'area' ? 'ทุก Area' : 'ทุก Type Shop', ''), ...vals.map((v) => new Option(v, v)));
  sel.value = TK.state[st];
  sel.onchange = () => { TK.state[st] = sel.value; dash.draw('dec-table'); };
});

// ===== Capture a table as a picture (copied to the clipboard, ready to paste in LINE) =====
const DEC_CAP_W = { rank: 46, label: 230, region: 80, area: 190, type_shop: 110 };
const decCapture = async (src, name) => {
  const d = dash.data(src);
  if (d.status !== 'ok' || !TK.showShot) return;
  const k = dash.data('dec_kpi'); const kk = k.status === 'ok' && k.data[0] ? k.data[0] : {};
  const rows = decRowsOf(src, d);
  try { await document.fonts.load('600 16px Sarabun'); } catch (e) { /* system font */ }
  const first = decFirst(src);
  const cols = first.map(([f, t]) => ({ f, t, w: f === 'label' && src === 'dec_shop' ? 260 : DEC_CAP_W[f] || 120, left: true }))
    .concat(DEC_COLS.map(([f, t, kind, grp]) => ({ f, t: decL(t), kind, grp, w: f === 'ach_m' ? 82 : 96, left: false })));
  const RH = 30, HEAD = 96, PAD = 20, TW = d3.sum(cols, (c) => c.w);
  const width = TW + PAD * 2, height = HEAD + RH * (rows.length + 2) + PAD * 2;
  const s = 2, cv = document.createElement('canvas'); cv.width = width * s; cv.height = height * s;
  const g = cv.getContext('2d'); g.scale(s, s);
  g.fillStyle = '#fff'; g.fillRect(0, 0, width, height);
  const grad = g.createLinearGradient(0, 0, width, 0); grad.addColorStop(0, '#000000'); grad.addColorStop(.5, '#1d1d1f'); grad.addColorStop(1, '#48484a');
  g.fillStyle = grad; g.fillRect(0, 0, width, 70);
  const ranked = first.some(([f]) => f === 'rank');
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '700 24px Sarabun, sans-serif'; g.fillText((kk.page_title || 'Performance ' + TK.DEC.tag) + ' — ' + name, PAD, 34);
  g.font = '400 15px Sarabun, sans-serif';
  g.fillText('วันที่ ' + (kk.day_label || '') + ' (' + (kk.week || '') + ') · ข้อมูล ณ ' + (kk.asof_label || '') + ' น. · ' + (kk.scope || '') + (ranked ? ' · Rank ตาม ' + (kk.rank_label || '%Ach Day') : '') + ' · ' + (rows.length - 1) + ' แถว', PAD, 58);
  let y = HEAD + PAD - 10;
  // group header
  const wFirst = d3.sum(cols.filter((c) => c.left), (c) => c.w), wM = d3.sum(cols.filter((c) => c.grp === 'm'), (c) => c.w), wD = d3.sum(cols.filter((c) => c.grp === 'd'), (c) => c.w);
  g.fillStyle = '#f5f5f7'; g.fillRect(PAD + wFirst, y - 20, wM, RH); g.fillStyle = '#e8f2fd'; g.fillRect(PAD + wFirst + wM, y - 20, wD, RH);
  g.font = '700 14px Sarabun, sans-serif'; g.textAlign = 'center';
  g.fillStyle = '#1d1d1f'; g.fillText(decL('เดือน (MTD)'), PAD + wFirst + wM / 2, y);
  g.fillStyle = '#0071e3'; g.fillText('วันที่เลือก · ' + (kk.day_label || ''), PAD + wFirst + wM + wD / 2, y);
  y += RH;
  const drawRow = (cells, bg, bold) => {
    if (bg) { g.fillStyle = bg; g.fillRect(PAD, y - 20, TW, RH); }
    let x = PAD;
    cells.forEach(([t, color], i) => {
      const c = cols[i];
      if (!bg && c.grp === 'd') { g.fillStyle = '#f5f8fd'; g.fillRect(x, y - 20, c.w, RH); }
      g.fillStyle = color || '#333'; g.font = (bold ? '700 ' : '400 ') + '14px Sarabun, sans-serif';
      g.textAlign = c.left ? 'left' : 'right';
      let s2 = String(t);
      while (c.left && g.measureText(s2).width > c.w - 10 && s2.length > 3) s2 = s2.slice(0, -2) + '…';
      g.fillText(s2, c.left ? x + 6 : x + c.w - 8, y);
      x += c.w;
    });
    g.strokeStyle = '#eee'; g.beginPath(); g.moveTo(PAD, y + 10); g.lineTo(PAD + TW, y + 10); g.stroke();
    y += RH;
  };
  drawRow(cols.map((c) => [c.t, c.grp === 'd' ? '#0071e3' : '#1d1d1f']), '#f5f5f7', true);
  const col = (v) => TK.achInk(v);
  const MEDAL = ['🥇', '🥈', '🥉'];
  const nR = rows.filter((r) => !r.total).length;
  rows.forEach((r, i) => {
    const cells = cols.map((c) => {
      const v = r[c.f];
      if (c.f === 'rank') return [r.total ? '' : r.rank <= 3 ? MEDAL[r.rank - 1] : r.rank > nR - 3 && nR > 6 ? '🔻' + r.rank : String(r.rank), '#333'];
      if (c.left) return [v == null ? '' : v, '#222'];
      if (c.kind === 'P') return [decPct(v), col(v)];
      if (c.kind === 'p') return [decPct(v), '#777'];
      if (c.kind === 'T') return [decT(v), '#333'];
      if (c.kind === 'G') return [v == null ? '–' : (v > 0 ? '+' : '') + decN(v), TK.gapInk(v)];
      return [v == null ? '–' : decN(v), '#333'];
    });
    drawRow(cells, r.total ? '#f5f5f7' : i % 2 ? '#fafafa' : null, !!r.total);
  });
  cv.toBlob((blob) => TK.showShot(blob, TK.DEC.tag + '_' + (kk.cat_label || 'iPhone').replace(/\W+/g, '') + '_' + name.replace(' × ความจุ', ' x Capacity').replace(/\W+/g, '_') + '_' + (kk.day || '') + '.png'), 'image/png');
};
[['#dec-cap-region', 'dec_region', 'By Region'], ['#dec-cap-type', 'dec_type', 'By Type Shop'], ['#dec-cap-area', 'dec_area', 'By Area'],
  ['#dec-cap-family', 'dec_family', 'By Model'], ['#dec-cap-model', 'dec_model', 'By Model × ความจุ'], ['#dec-cap-shop', 'dec_shop', 'By Shop']]
  .forEach(([id, src, name]) => document.querySelectorAll(id).forEach((b) => b.addEventListener('click', () => decCapture(src, name))));

// ===== Text for LINE =====
const decLineText = () => {
  const get = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; };
  const kpi = get('dec_kpi'), reg = get('dec_region'), area = get('dec_area'), fam = get('dec_family');
  if (!kpi || !kpi[0] || !reg || !area || !fam) return null;
  const k = kpi[0], byDay = k.rank !== 'm';
  const n = (v) => decN(Math.round(v || 0)), sg = (v) => { const r = Math.round(v || 0); return (r > 0 ? '+' : r < 0 ? '-' : '') + decN(Math.abs(r)); };
  const ach = (r) => (byDay ? r.ach_d : r.ach_td);
  const pair = (r) => (byDay ? n(r.a_d) + ' / ' + decT(r.t_d) : n(r.a_m) + ' / ' + n(r.t_td)) + ' = ' + decPct(ach(r));
  const L = [];
  L.push('📱 ' + k.page_title + ' — ' + k.day_label);
  L.push('Data as of ' + k.asof_label + ' น. · ' + k.week + (k.scope && k.scope.indexOf('ทั้งหมด') !== 0 ? ' · ' + k.scope : ''));
  L.push('');
  L.push('🎯 วันนี้: Target ' + n(k.t_d) + ' · Actual ' + n(k.a_d));
  L.push('%Ach Day ' + decPct(k.ach_d) + ' · Gap ' + sg(k.a_d - k.t_d));
  if (k.partial) L.push('Runrate วัน ' + n(k.rr_d) + ' (' + decPct(k.rr_d_pct) + ')');
  if (!byDay) {   // the month block is only in the %Ach Month text
    L.push('');
    const wkm = k.mode === 'wk';
    L.push(wkm ? '🗓 ' + k.wk_label + ' (' + k.wk_range + '): Target ' + n(k.t_m) + ' · Actual WTD ' + n(k.a_m) : '🗓 เดือน ' + TK.DEC.name + ': Target ' + n(k.t_m) + ' · Actual MTD ' + n(k.a_m));
    L.push('Target ถึงวันที่ ' + n(k.t_td) + ' · ' + (wkm ? '%Ach Week ' : '%Ach Month ') + decPct(k.ach_td) + ' · Gap ' + sg(k.gap_td));
    L.push('Runrate ' + n(k.rr_m) + ' (' + decPct(k.rr_m_pct) + ') · ต้องขาย/วัน ' + n(k.need_per_day));
  }
  L.push('');
  L.push('📍 Region (' + (byDay ? 'วันนี้' : k.mode === 'wk' ? 'WTD' : 'MTD') + ')');
  reg.filter((r) => !r.total).forEach((r) => L.push(r.label + ': ' + pair(r)));
  const ar = area.filter((r) => !r.total && ach(r) != null);
  if (ar.length) {
    L.push('');
    L.push('▲ TOP 3 Area (' + k.rank_label + ')');
    ar.slice(0, 3).forEach((r) => L.push(r.rank + '. ' + r.label + ' ' + pair(r).replace(' / ', '/')));
    if (ar.length >= 6) {
      L.push('');
      L.push('▼ BOTTOM 3 Area (' + k.rank_label + ')');
      ar.slice(-3).reverse().forEach((r) => L.push(r.rank + '. ' + r.label + ' ' + pair(r).replace(' / ', '/')));
    }
  }
  const fm = fam.filter((r) => !r.total && (byDay ? r.t_d > 0 || r.a_d > 0 : r.t_td > 0 || r.a_m > 0));
  if (fm.length) {
    L.push('');
    L.push('📦 By Model (' + (byDay ? 'วันนี้' : k.mode === 'wk' ? 'WTD' : 'MTD') + ')');
    fm.forEach((r) => L.push(r.label + ': ' + pair(r)));
  }
  return L.join('\n');
};
dash.draw('dec-line', (el) => { el.textContent = decLineText() || 'กำลังโหลด…'; });
document.querySelectorAll('#dec-line-box').forEach((box) => box.addEventListener('toggle', () => { if (box.open) dash.draw('dec-line'); }));
document.querySelectorAll('#dec-line-copy').forEach((btn) => btn.addEventListener('click', async () => {
  const text = decLineText(); if (!text) return;
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
  }
  document.querySelectorAll('#dec-line-ok').forEach((m) => { m.hidden = !ok; });
  document.querySelectorAll('#dec-line-bad').forEach((m) => { m.hidden = ok; });
}));

// ===== Hero ring on the Dec26 tabs: %Ach Month (Actual MTD vs Target to date) =====
dash.draw('dec-ring', (el) => {
  const d = dash.data('dec_kpi'); const row = d.status === 'ok' ? d.data[0] : null;
  el.replaceChildren();
  const pct = row ? Math.max(0, row.ach_td || 0) : 0;
  const R = 52, C = 2 * Math.PI * R;
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 130 130').attr('width', '100%').attr('height', '100%').attr('role', 'img').attr('aria-label', '%Ach Month ' + decPct(pct));
  const g = svg.append('defs').append('linearGradient').attr('id', 'decring').attr('x1', 0).attr('y1', 0).attr('x2', 1).attr('y2', 1);
  g.append('stop').attr('offset', 0).attr('stop-color', '#ffffff'); g.append('stop').attr('offset', 1).attr('stop-color', '#5ac8fa');
  svg.append('circle').attr('cx', 65).attr('cy', 65).attr('r', R + 9).attr('fill', '#2c2c2e').attr('stroke', '#fff').attr('stroke-width', 2);
  svg.append('circle').attr('cx', 65).attr('cy', 65).attr('r', R).attr('fill', 'none').attr('stroke', 'rgba(255,255,255,.25)').attr('stroke-width', 12);
  svg.append('circle').attr('cx', 65).attr('cy', 65).attr('r', R).attr('fill', 'none').attr('stroke', 'url(#decring)').attr('stroke-width', 12)
    .attr('stroke-linecap', 'round').attr('transform', 'rotate(-90 65 65)').attr('stroke-dasharray', C).attr('stroke-dashoffset', C * (1 - Math.min(1, pct / 100)));
  if (!row) { svg.append('text').attr('x', 65).attr('y', 70).attr('text-anchor', 'middle').text(d.status === 'error' ? '!' : '—'); return; }
  svg.append('text').attr('x', 65).attr('y', 62).attr('text-anchor', 'middle').attr('font-size', 24).attr('font-weight', 700).text(decPct(row.ach_td));
  svg.append('text').attr('x', 65).attr('y', 82).attr('text-anchor', 'middle').attr('font-size', 11).attr('opacity', .9).text(decN(row.a_m) + ' / ' + decN(row.t_td));
  svg.append('text').attr('x', 65).attr('y', 97).attr('text-anchor', 'middle').attr('font-size', 9).attr('opacity', .75).text(row.mode === 'wk' ? '%Ach ' + row.wk_label : '%Ach Month');
});

// ===== Trends Daily Sale (stacked bars by model group vs day target) =====
const DEC_SER_COL = { 'iPhone 18': '#1d1d1f', 'iPhone N-': '#c7c7cc', iPad: '#1d1d1f', 'iPad Air': '#0071e3', 'iPad mini': '#86868b', 'iPad Pro': '#d1d1d6', iPhone: '#1d1d1f' };
dash.draw('dec-trend', (el) => {
  const d = dash.data('dec_trend');
  el.replaceChildren();
  if (d.status !== 'ok' || !d.data.length) return;
  const rows = d.data, ser = rows[0].series.split('|');
  const leg = document.createElement('div'); leg.className = 'dec-leg';
  ser.forEach((s) => { const i = document.createElement('span'); const b = document.createElement('i'); b.style.background = DEC_SER_COL[s] || '#999'; i.append(b, document.createTextNode(s)); leg.append(i); });
  const lt = document.createElement('span'); const lb = document.createElement('i'); lb.className = 'dash'; lt.append(lb, document.createTextNode('Target/วัน')); leg.append(lt);
  el.append(leg);
  const W = Math.max(700, el.clientWidth || 1000), H = 300, m = { t: 26, r: 10, b: 30, l: 44 };
  const x = d3.scaleBand().domain(rows.map((r) => r.date)).range([m.l, W - m.r]).padding(0.18);
  const y = d3.scaleLinear().domain([0, (d3.max(rows, (r) => Math.max(r.total || 0, r.target)) || 1) * 1.15]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'ยอดขายรายวันทั้งเดือน แยกกลุ่มรุ่น เทียบ Target วัน');
  rows.filter((r) => r.we).forEach((r) => svg.append('rect').attr('x', x(r.date) - x.step() * x.paddingInner() / 2).attr('y', m.t - 8).attr('width', x.step()).attr('height', H - m.b - m.t + 8).attr('fill', 'rgba(0,0,0,.035)'));
  svg.append('g').attr('class', 'grid').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(','))).call((g) => g.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).tickFormat((v) => +v.slice(8, 10)));
  rows.forEach((r) => {
    if (!r.has) return;
    let acc = 0;
    ser.forEach((s, i) => {
      const v = r['s' + i] || 0; if (!v) return;
      svg.append('rect').attr('x', x(r.date)).attr('width', x.bandwidth()).attr('y', y(acc + v)).attr('height', y(acc) - y(acc + v)).attr('fill', DEC_SER_COL[s] || '#999').attr('opacity', r.partial ? 0.6 : 1);
      acc += v;
    });
    svg.append('text').attr('x', x(r.date) + x.bandwidth() / 2).attr('y', y(r.total) - 4).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 700).attr('fill', r.selected ? '#0071e3' : '#222').text(decN(r.total));
    if (r.selected) svg.append('rect').attr('x', x(r.date) - 2).attr('width', x.bandwidth() + 4).attr('y', y(r.total) - 1).attr('height', y(0) - y(r.total) + 1).attr('fill', 'none').attr('stroke', '#1f1f1f').attr('stroke-width', 1.5);
  });
  rows.forEach((r) => {
    const x0 = x(r.date) - x.step() * x.paddingInner() / 2;
    svg.append('line').attr('x1', x0).attr('x2', x0 + x.step()).attr('y1', y(r.target)).attr('y2', y(r.target)).attr('stroke', '#1f1f1f').attr('stroke-width', 1.6).attr('stroke-dasharray', '3 3');
  });
  const tip = document.createElement('div'); tip.className = 'tk-tip2'; tip.hidden = true; el.append(tip);
  rows.forEach((r) => {
    svg.append('rect').attr('x', x(r.date) - x.step() * x.paddingInner() / 2).attr('y', m.t).attr('width', x.step()).attr('height', H - m.b - m.t).attr('fill', 'transparent').style('cursor', r.has ? 'pointer' : 'default')
      .on('mousemove', (ev) => {
        tip.replaceChildren();
        const s = document.createElement('strong'); s.textContent = r.dow + ' ' + r.label; tip.append(s);
        const ln = (t) => { const z = document.createElement('div'); z.textContent = t; tip.append(z); };
        if (r.has) { ser.forEach((n, i) => ln(n + ': ' + decN(r['s' + i] || 0))); ln('รวม ' + decN(r.total) + ' / Target ' + decN(r.target) + ' = ' + decPct(r.target ? Math.round(r.total / r.target * 1000) / 10 : null)); }
        else ln('Target ' + decN(r.target));
        tip.hidden = false;
        const b = el.getBoundingClientRect();
        let lx = ev.clientX - b.left + 12; if (lx + tip.offsetWidth > b.width) lx = ev.clientX - b.left - tip.offsetWidth - 12;
        tip.style.left = Math.max(0, lx) + 'px'; tip.style.top = Math.max(0, ev.clientY - b.top - 10) + 'px';
      })
      .on('mouseleave', () => { tip.hidden = true; })
      .on('click', () => { if (r.has) dash.setParams({ dday: r.date }); });
  });
});

// ===== Hourly Sales (Unit) by Area for the selected day =====
const DEC_HRS = [['h10', '≤10'], ['h11', '11'], ['h12', '12'], ['h13', '13'], ['h14', '14'], ['h15', '15'], ['h16', '16'], ['h17', '17'], ['h18', '18'], ['h19', '19'], ['h20', '20+']];
dash.draw('dec-hourly', (el) => {
  const d = dash.data('dec_hourly');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const rows = d.data, body = rows.filter((r) => !r.is_total);
  const mx = d3.max(body, (r) => d3.max(DEC_HRS, ([h]) => r[h])) || 1;
  const heat = (v) => (v ? 'rgba(42,90,168,' + (0.08 + 0.55 * v / mx).toFixed(2) + ')' : '');
  const tb = document.createElement('table'); tb.className = 'tk-table dec-hr';
  const thead = document.createElement('thead'); const hr = document.createElement('tr');
  [['Area', 'l'], ['รวม', '']].concat(DEC_HRS.map(([, t]) => [t, ''])).forEach(([t, c]) => { const th = document.createElement('th'); th.textContent = t; if (c) th.className = c; hr.append(th); });
  thead.append(hr); tb.append(thead);
  const tbody = document.createElement('tbody');
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.label; if (r.is_total) tr.className = 'tot';
    const a = document.createElement('td'); a.className = 'l'; a.textContent = r.label; tr.append(a);
    const t = document.createElement('td'); t.textContent = decN(r.total); t.style.fontWeight = 700; tr.append(t);
    DEC_HRS.forEach(([h]) => { const td = document.createElement('td'); td.textContent = decN(r[h]); if (!r.is_total) { td.style.background = heat(r[h]); if (!r[h]) td.className = 'dim'; } tr.append(td); });
    tbody.append(tr);
  });
  tb.append(tbody); el.append(tb);
});
