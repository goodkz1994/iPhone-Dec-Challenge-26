// Run in a Chrome tab on http://inv.true.th/inventory/ (signed in). Usage: paste this whole file as one javascript_tool call.
// It pulls Daily Sale (company 1003) for FROM..TO and the current stock, aggregates them, and writes a compact
// text payload into the page body (padded so the page-text tool output is long). Then read it with get_page_text.
(async () => {
  const today = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dmy = (d) => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  const TO = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const FROM = new Date(TO); FROM.setDate(FROM.getDate() - 1);   // yesterday + today
  const MAP = Object.fromEntries('0477:0;0480:0;0807:0;1180:0;1182:0;1185:0;1217:0;1218:0;1223:0;1264:0;1271:0;1305:0;1584:0;1623:0;1627:0;1689:0;1698:0;1702:0;1713:0;0483:1;0484:1;0565:1;0566:1;0626:1;0736:1;0928:1;1679:1;0925:2;1123:2;1340:2;1341:2;1350:2;1706:2;1707:2;1708:2;0481:3;0805:3;1066:3;1070:3;1071:3;1296:3;1418:3;1632:3;1709:3;0478:4;0622:4;0623:4;0715:4;0729:4;0836:4;1068:4;1186:4;1221:4;1269:4;1349:4;1363:4;1630:4;1633:4;1667:4;0725:5;0763:5;0796:5;0856:5;0926:5;1307:5;1329:5;1351:5;1358:5;1626:5;1628:5;1691:5;0771:6;0778:6;0783:6;0790:6;0797:6;0802:6;0832:6;0847:6;0852:6;0861:6;0864:6;1227:6;1266:6;1303:6;1309:6;1663:6;1676:6;1677:6;1680:6;1681:6;1684:6;1685:6;1712:6;0479:7;0615:7;0625:7;0837:7;0859:7;1184:7;1189:7;1378:7;1391:7;1695:7;1700:7;0782:8;0854:8;0865:8;1198:8;1306:8;1308:8;1656:8;1658:8;1659:8;1665:8;1704:8;0487:9;0758:9;0764:9;0765:9;0769:9;0772:9;0774:9;0776:9;0780:9;0781:9;0793:9;0794:9;0842:9;0845:9;0851:9;0860:9;0862:9;0863:9;0867:9;0869:9;0870:9;0872:9;1119:9;1225:9;1265:9;1290:9;1304:9;1313:9;1331:9;1345:9;1377:9;1650:9;1653:9;1654:9;1660:9;1666:9;1672:9;1673:9;1711:9;0839:10;0853:10;1222:10;1687:10;1692:10;1699:10;0486:11;0621:11;0750:11;0754:11;0792:11;0798:11;0804:11;0849:11;0858:11;1013:11;1067:11;1117:11;1263:11;1281:11;1655:11;1661:11;1670:11;0628:12;0727:12;0749:12;0756:12;0760:12;0770:12;0786:12;0801:12;0803:12;0848:12;0873:12;1183:12;1196:12;1289:12;1292:12;1293:12;1294:12;1327:12;1328:12;1346:12;1348:12;1648:12;1651:12;1652:12;1657:12;1664:12;1668:12;1671:12;1674:12;1678:12;1683:12;1690:12;1697:12;1703:12;0476:13;0822:13;0838:13;1115:13;1122:13;1647:13;1662:13;1675:13;1688:13;1701:13;1705:13;1710:13;0627:14;0721:14;0733:14;0784:14;0806:14;0821:14;0840:14;1214:14;1312:14;1629:14;1669:14;1682:14;1686:14;1693:14;1696:14'.split(';').map((p) => p.split(':')));
  const MODELS = ['18PM', '18P', 'DUO', '17PM', '17P', '17', 'AIR', 'OTH'];
  const model = (desc) => ({ 'IPH 18PROMAX': '18PM', 'IPH 18PRO': '18P', 'IPH DUO': 'DUO', 'IPH 17PROMAX': '17PM', 'IPH 17PRO': '17P', 'IPH 17': '17', 'IPH AIR': 'AIR' })[(desc.split(',')[1] || '').trim()] || 'OTH';
  const ser = (m) => (['18PM', '18P', 'DUO'].includes(m) ? 0 : 1);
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
  const get = async (u) => new TextDecoder('windows-874').decode(await (await fetch(u, { credentials: 'include' })).arrayBuffer());
  const salesUrl = '/report/report/report.aspx?report=daily_sales&company=1003&company_name=' + encodeURIComponent('บริษัท ไวร์เออ แอนด์ ไวร์เลส จำกัด') +
    '&shop=All&shop_name=&sale=All&receipt=All&cashier=All&date_from=' + dmy(FROM) + '&date_to=' + dmy(TO) + '&user=Thanph2&csv=1';
  const rows = parse(await get(salesUrl));
  const H0 = rows[0], ix = Object.fromEntries(H0.map((h, i) => [h, i]));
  const H = {}, M = {}, S = {}, U = {}, dates = new Set();
  let latest = new Date(0);
  rows.slice(1).forEach((r) => {
    if (r.length !== H0.length || !/^H\/S,IPH/.test(r[ix.DESCRIPTION])) return;
    if (r[ix.ORDER_STATUS] !== 'Payment' || r[ix.BILL_CREDIT_NO] || +r[ix.QTY] <= 0) return;
    const d = new Date(r[ix.BILL_DATE]); if (d > latest) latest = d;
    const ds = pad(d.getMonth() + 1) + pad(d.getDate()); dates.add(ds);
    const s = r[ix.SHOP_CODE].slice(4), m = model(r[ix.DESCRIPTION]), q = +r[ix.QTY], a = MAP[s];
    if (a === undefined) { U[s] = (U[s] || 0) + q; return; }
    const hk = ds + ' ' + a + ' ' + ser(m); H[hk] = H[hk] || new Array(24).fill(0); H[hk][d.getHours()] += q;
    const mk = ds + ' ' + a; M[mk] = M[mk] || new Array(8).fill(0); M[mk][MODELS.indexOf(m)] += q;
    S[s] = S[s] || {}; S[s][ds] = S[s][ds] || [0, 0]; S[s][ds][ser(m)] += q;
  });
  [FROM, TO].forEach((d) => dates.add(pad(d.getMonth() + 1) + pad(d.getDate())));
  const D = [...dates].sort();
  const stk = await get('/report/report/report.aspx?report=stock_balance_summary_by_product_report&shop=All&shop_name=&product=All&category=All&price=%3E=0&qty=%3E0&user=Thanph2&csv=1');
  const K = {};
  stk.split(/\r?\n/).forEach((l) => {
    if (!/^"8010/.test(l)) return;
    const c = parse(l + '\n')[0]; if (!/^H\/S,IPH/.test(c[3])) return;
    const a = MAP[c[0].slice(4)]; if (a === undefined) return;
    K[a] = K[a] || new Array(8).fill(0); K[a][MODELS.indexOf(model(c[3]))] += +c[6] || 0;
  });
  const now = new Date();
  const out = ['ASOF ' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()), 'DATES ' + D.join(' ')];
  Object.entries(H).forEach(([k, v]) => out.push('H ' + k + ' ' + v.join('.').replace(/(\.0)+$/, '')));
  Object.entries(M).forEach(([k, v]) => out.push('M ' + k + ' ' + v.join('.')));
  Object.entries(S).forEach(([s, o]) => out.push('S ' + s + ' ' + D.map((d) => (o[d] ? o[d].join('/') : '-')).join(' ')));
  Object.entries(K).forEach(([a, v]) => out.push('K ' + a + ' ' + v.join('.')));
  out.push('U ' + JSON.stringify(U));
  out.push('END');
  const payload = out.join('\n');
  const pre = document.createElement('pre'); pre.textContent = payload; document.body.replaceChildren(pre);
  return { lines: out.length, chars: payload.length, latestBill: latest.toString() };
})()
