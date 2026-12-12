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
  const lab = (v) => (kind === 'day' ? (() => { const x = new Date(v + 'T00:00:00Z'); return TK.DOW[x.getUTCDay()] + ' ' + x.getUTCDate() + ' Dec'; })() : v);
  sel.replaceChildren(new Option(first, ''), ...(kind === 'day' ? vals.slice().reverse() : vals).map((v) => new Option(lab(v), v)));
  sel.value = p[param] || '';
  sel.onchange = () => { const o = {}; o[param] = sel.value; if (kind === 'region') o.darea = ''; dash.setParams(o); };
});

const decPct = (v) => (v == null ? '–' : d3.format('.1f')(v) + '%');
const decT = (v) => (v == null ? '–' : Math.abs(v) < 10 && v % 1 ? d3.format('.1f')(v) : decN(Math.round(v)));
const decTone = (v) => (v == null ? '' : v >= 100 ? 'g' : v >= 80 ? 'a' : 'r');
const DEC_COLS = [
  ['t_m', 'Target เดือน', 'T', 'm'], ['t_td', 'Target ถึงวันที่', 'T', 'm'], ['a_m', 'Actual MTD', 'N', 'm'], ['ach_td', '%Ach ถึงวันที่', 'P', 'm'],
  ['ach_m', '%Ach เดือน', 'p', 'm'], ['rr_m', 'Runrate', 'N', 'm'], ['rr_m_pct', '%Runrate', 'P', 'm'],
  ['t_d', 'Target วัน', 'T', 'd'], ['a_d', 'Actual วัน', 'N', 'd'], ['ach_d', '%Ach วัน', 'P', 'd'], ['rr_d', 'Runrate วัน', 'N', 'd'], ['rr_d_pct', '%Runrate วัน', 'P', 'd']
];
const decCell = (tr, r, [f, , kind, grp]) => {
  const td = document.createElement('td'); td.className = grp === 'd' ? 'dec-d' : '';
  const v = r[f];
  if (kind === 'P') { const s = document.createElement('span'); s.className = 'tk-pill ' + decTone(v); s.textContent = decPct(v); td.append(s); }
  else if (kind === 'p') { td.textContent = decPct(v); td.classList.add('dim'); }
  else if (kind === 'T') td.textContent = decT(v);
  else td.textContent = v == null ? '–' : decN(v);
  tr.append(td);
};
const DEC_FIRST = {
  dec_region: [['label', 'Region']],
  dec_area: [['label', 'Area'], ['region', 'Region']],
  dec_type: [['label', 'Type Shop']],
  dec_shop: [['label', 'Shop'], ['area', 'Area'], ['type_shop', 'Type']],
  dec_family: [['label', 'รุ่น']],
  dec_model: [['label', 'รุ่น × ความจุ']]
};
const decRowsOf = (src, d) => {
  if (src !== 'dec_shop') return d.data;
  const q = TK.state.decq.trim().toLowerCase();
  return d.data.filter((r) => r.total || !q || String(r.label).toLowerCase().includes(q) || String(r.shop_code).includes(q));
};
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
  const g1 = document.createElement('th'); g1.colSpan = 7; g1.textContent = 'เดือน (MTD)'; g1.className = 'dec-gm';
  const g2 = document.createElement('th'); g2.colSpan = 5; g2.textContent = 'วันที่เลือก'; g2.className = 'dec-gd';
  h1.append(g1, g2);
  first.forEach(([, t]) => { const th = document.createElement('th'); th.className = 'l'; th.textContent = t; h2.append(th); });
  DEC_COLS.forEach(([, t, , g]) => { const th = document.createElement('th'); th.textContent = t; if (g === 'd') th.className = 'dec-d'; h2.append(th); });
  thead.append(h1, h2); tb.append(thead);
  const body = document.createElement('tbody');
  const rows = decRowsOf(src, d);
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.key; if (r.total) tr.className = 'tot';
    first.forEach(([f], i) => { const td = document.createElement('td'); td.className = 'l' + (i ? ' dim' : ''); td.textContent = r[f] == null ? '' : String(r[f]); tr.append(td); });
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
    const bar = document.createElement('div'); bar.className = 'tk-bar'; const f = document.createElement('span'); f.style.width = Math.min(100, w.ach || 0) + '%'; f.style.background = w.ach >= 100 ? '#1f7a4d' : '#e4002b'; bar.append(f);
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
        .attr('fill', r.selected ? '#9a0019' : r.ach >= 100 ? '#2e9e6b' : '#e4002b').attr('opacity', r.partial ? 0.55 : 1);
    });
    const line = d3.line().curve(d3.curveStepAfter).x((r) => x(r.date) - x.step() * x.paddingInner() / 2).y((r) => y(r.target));
    svg.append('path').datum(rows.concat([Object.assign({}, rows[rows.length - 1], { date: '__end' })]).map((r) => r)).attr('fill', 'none').attr('stroke', '#1f1f1f').attr('stroke-width', 2)
      .attr('d', d3.line().curve(d3.curveStepAfter).x((r, i) => (r.date === '__end' ? W - m.r : x(r.date) - x.step() * x.paddingInner() / 2)).y((r) => y(r.target)));
  } else {
    const cx = (r) => x(r.date) + x.bandwidth() / 2;
    svg.append('path').datum(rows).attr('fill', 'none').attr('stroke', '#1f1f1f').attr('stroke-width', 2).attr('stroke-dasharray', '5 3').attr('d', d3.line().x(cx).y((r) => y(r.cum_target)));
    const act = rows.filter((r) => r.cum_actual != null);
    svg.append('path').datum(act).attr('fill', 'rgba(228,0,43,.10)').attr('d', d3.area().x(cx).y0(y(0)).y1((r) => y(r.cum_actual)));
    svg.append('path').datum(act).attr('fill', 'none').attr('stroke', '#e4002b').attr('stroke-width', 3).attr('d', d3.line().x(cx).y((r) => y(r.cum_actual)));
    act.forEach((r) => svg.append('circle').attr('cx', cx(r)).attr('cy', y(r.cum_actual)).attr('r', r.selected ? 5 : 3).attr('fill', '#e4002b'));
  }
  const tip = document.createElement('div'); tip.className = 'tk-tip2'; tip.hidden = true; el.append(tip);
  rows.forEach((r) => {
    svg.append('rect').attr('x', x(r.date) - x.step() * x.paddingInner() / 2).attr('y', m.t).attr('width', x.step()).attr('height', H - m.b - m.t).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        tip.replaceChildren();
        const s = document.createElement('strong'); s.textContent = r.dow + ' ' + r.label + ' Dec · ' + r.week; tip.append(s);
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
    c(r.label + ' ธ.ค.', 'l'); c(r.dow + (r.we ? ' · WE' : ' · WD'), 'l dim'); c(r.week, 'dim');
    c(decN(r.target)); c(r.actual == null ? '—' : decN(r.actual));
    const p = c(''); if (r.ach != null) { const s = document.createElement('span'); s.className = 'tk-pill ' + decTone(r.ach); s.textContent = decPct(r.ach); p.append(s); } else p.textContent = '—';
    c(decN(r.cum_target)); c(r.cum_actual == null ? '—' : decN(r.cum_actual));
    const q = c(''); if (r.cum_ach != null) { const s = document.createElement('span'); s.className = 'tk-pill ' + decTone(r.cum_ach); s.textContent = decPct(r.cum_ach); q.append(s); } else q.textContent = '—';
    tb.append(tr);
  });
});

document.querySelectorAll('#dec-shop-export').forEach((btn) => btn.addEventListener('click', async () => {
  const d = dash.data('dec_shop'); if (d.status !== 'ok') return;
  const k = dash.data('dec_kpi'); const kk = k.status === 'ok' && k.data[0] ? k.data[0] : {};
  const cols = [['shop_code', 'Shop Code'], ['label', 'Shop'], ['region', 'Region'], ['area', 'Area'], ['type_shop', 'Type']].concat(DEC_COLS.map(([f, t]) => [f, t]));
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = [cols.map((c) => esc(c[1])).join(',')].concat(decRowsOf('dec_shop', d).map((r) => cols.map(([f]) => esc(r[f])).join(',')));
  try { const dl = await claude.use('downloads'); if (dl) await dl.save({ filename: 'Dec26_' + (kk.cat_label || 'iPhone').replace(/\W+/g, '') + '_By_Shop_' + (kk.day || '') + '.csv', data: '﻿' + lines.join('\n') }); } catch (e) { /* declined or unavailable */ }
}));
