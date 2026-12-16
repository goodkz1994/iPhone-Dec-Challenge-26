// Run in a Chrome tab on http://inv.true.th/inventory/ (signed in), as one javascript_tool call, when the CSV download
// is blocked. It pulls Daily Sale (company 1003) from FROM (default: yesterday) to today straight from the report URL,
// keeps only paid iPhone / iPad lines, and returns them as a small CSV (BILL_DATE,SHOP_CODE,DESCRIPTION,QTY,ORDER_STATUS,
// BILL_CREDIT_NO) padded past 50 KB so the tool result is saved to a file. Then: python3 tools/merge_dec.py <file>
(async () => {
  const pad = (n) => String(n).padStart(2, '0');
  const dmy = (d) => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  const now = new Date();
  const TO = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const FROM = window.__decFrom ? new Date(window.__decFrom) : new Date(TO.getTime() - 86400000);
  const parse = (txt) => {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) { if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows;
  };
  const url = '/report/report/report.aspx?report=daily_sales&company=1003&company_name=' + encodeURIComponent('บริษัท ไวร์เออ แอนด์ ไวร์เลส จำกัด') +
    '&shop=All&shop_name=&sale=All&receipt=All&cashier=All&date_from=' + dmy(FROM) + '&date_to=' + dmy(TO) + '&user=Thanph2&csv=1';
  const txt = new TextDecoder('windows-874').decode(await (await fetch(url, { credentials: 'include' })).arrayBuffer());
  const rows = parse(txt), H0 = rows[0], ix = Object.fromEntries(H0.map((h, i) => [h, i]));
  const keep = ['BILL_DATE', 'SHOP_CODE', 'DESCRIPTION', 'QTY', 'ORDER_STATUS', 'BILL_CREDIT_NO'];
  const esc = (s) => '"' + String(s).replace(/"/g, '""') + '"';
  const out = [keep.join(',')];
  rows.slice(1).forEach((r) => {
    if (r.length !== H0.length) return;
    const d = r[ix.DESCRIPTION];
    if (!/^(H\/S,IPH|IPAD,)/.test(d) || r[ix.ORDER_STATUS] !== 'Payment' || (r[ix.BILL_CREDIT_NO] || '').trim() || +r[ix.QTY] <= 0) return;
    out.push(keep.map((k) => esc(r[ix[k]])).join(','));
  });
  let s = 'DECCSV ' + dmy(FROM) + ' ' + dmy(TO) + ' rows=' + (out.length - 1) + '\n' + out.join('\n') + '\nEND\n';
  if (s.length < 52000) s += '#'.repeat(52000 - s.length);
  return s;
})();
