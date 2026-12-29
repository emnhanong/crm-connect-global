/* Doc file Booking Plan (CSV xuat tu Google Sheet) -> so lo cua tung khach.
   Dung chung cho Node (tools/add_stats.js) va trinh duyet (nut "Cap nhat lo tu Booking Plan"). */
(function (g) {
  'use strict';
  const CRM = (g.CRM = g.CRM || {});
  const u = CRM.u;
  const MON = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
  const bp = (CRM.bp = {});

  // -> [{company, date, carrier, line, dest, mawb, gw, cw}] ; nam lay tu cac dong moc "2025", "2026", "2027".
  bp.parse = function (text) {
    const rows = u.parseCSV(text);
    const head = rows[0] || [];
    const col = (re) => head.findIndex((h) => re.test(String(h).toUpperCase()));
    const iC = col(/^COMPANY/), iD = col(/READY DATE/), iCar = col(/^CARRIER/), iDest = col(/^DEST/), iM = col(/^MAWB/), iGW = col(/^GW$/), iCW = col(/^CW$/);
    if (iC < 0 || iD < 0 || iM < 0) throw new Error('Không nhận ra cột COMPANY / READY DATE / MAWB — kiểm tra lại file Booking Plan.');
    let year = null; const out = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i], c = String(r[iC] || '').trim(), d = String(r[iD] || '').trim();
      if (/^\d{4}$/.test(c) && !d) { year = +c; continue; }
      const m = /^(\d{1,2})\s*([A-Za-z]{3})/.exec(d);
      if (!c || !m || !year) continue;
      const mon = MON[m[2].toUpperCase()]; if (!mon) continue;
      const car = String(r[iCar] || '').trim().toUpperCase();
      const num = (x) => { const n = parseFloat(String(x || '').replace(/,/g, '')); return isFinite(n) ? n : 0; };
      out.push({ company: c, date: year + '-' + u.pad(mon) + '-' + u.pad(+m[1]), carrier: car, line: car.split(/[-\s]/)[0], dest: String(r[iDest] || '').trim().toUpperCase(),
        mawb: String(r[iM] || '').replace(/[^0-9A-Za-z]/g, ''), gw: num(r[iGW]), cw: num(r[iCW]) });
    }
    return out;
  };

  // Chi muc ten -> khach. Khoa: ten day du, ten phap ly, alias, bpAliases, tung phan sau "/", phan truoc/trong ngoac.
  bp.index = function (customers) {
    const idx = new Map(), byId = new Map();
    const put = (k, id) => { if (!k) return; if (!idx.has(k)) idx.set(k, new Set()); idx.get(k).add(id); };
    for (const c of customers) {
      byId.set(c.id, c);
      const names = [c.name, c.legalName].concat(c.aliases || [], c.bpAliases || []).filter(Boolean);
      for (const n of names) {
        put(u.norm(n), c.id); put(u.norm(n).replace(/ /g, ''), c.id);
        const pre = n.replace(/\(.*?\)/g, '');
        put(u.norm(pre), c.id);
        for (const part of pre.split('/')) { put(u.norm(part), c.id); put(u.norm(part).replace(/ /g, ''), c.id); }
        const m = /\((.*?)\)/.exec(n); if (m) put(u.norm(m[1]), c.id);
      }
    }
    return { idx, byId };
  };
  bp.resolve = function (name, ix) {
    const tryKey = (s) => {
      for (const k of [u.norm(s), u.norm(s).replace(/ /g, '')]) {
        if (!k) continue; let ids = ix.idx.get(k); if (!ids) continue;
        if (ids.size > 1) { const ex = [...ids].filter((id) => u.norm(ix.byId.get(id).name) === u.norm(s)); if (ex.length === 1) ids = new Set(ex); }
        if (ids.size === 1) return [...ids][0];
      }
      return null;
    };
    return tryKey(name) || String(name).split('/').map(tryKey).find(Boolean) || null;
  };

  // -> { stats: {id: {...}}, unmatched: [{name, lots}], lots }
  bp.compute = function (rows, customers) {
    const ix = bp.index(customers), seen = new Set(), stats = {}, un = {};
    let lots = 0;
    for (const r of rows) {
      const key = r.mawb || (r.company + r.date + r.dest);
      if (seen.has(key)) continue; seen.add(key); lots++;
      const id = bp.resolve(r.company, ix);
      if (!id) { un[r.company] = (un[r.company] || 0) + 1; continue; }
      const s = stats[id] || (stats[id] = { tracked: true, lots: 0, cw: 0, gw: 0, lotDates: [], dests: {}, lines: {}, names: {} });
      s.lots++; s.cw += r.cw; s.gw += r.gw; s.lotDates.push(r.date);
      if (r.dest) s.dests[r.dest] = (s.dests[r.dest] || 0) + 1;
      if (r.line) s.lines[r.line] = (s.lines[r.line] || 0) + 1;
      s.names[r.company] = (s.names[r.company] || 0) + 1;
    }
    for (const s of Object.values(stats)) { s.lotDates.sort(); s.cw = Math.round(s.cw); s.gw = Math.round(s.gw); }
    return { stats, unmatched: Object.entries(un).map(([name, n]) => ({ name, lots: n })).sort((a, b) => b.lots - a.lots), lots };
  };

  // So lo theo thoi diem "today" (lo co ngay > today la lo da len ke hoach).
  bp.lotInfo = function (s, today) {
    if (!s || !s.lotDates || !s.lotDates.length) return { tracked: !!(s && s.tracked), lots: 0, last: '', next: '', n30: 0, n90: 0, n365: 0 };
    const d = s.lotDates, past = d.filter((x) => x <= today), fut = d.filter((x) => x > today);
    const since = (n) => past.filter((x) => x >= u.addDays(today, -n)).length;
    return { tracked: true, lots: past.length, last: past[past.length - 1] || '', next: fut[0] || '', n30: since(30), n90: since(90), n365: since(365) };
  };

  if (typeof module !== 'undefined') module.exports = CRM;
})(globalThis);
