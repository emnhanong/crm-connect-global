/* Tien ich dung chung (chay duoc ca trong trinh duyet lan Node de kiem thu). */
(function (g) {
  'use strict';
  const CRM = (g.CRM = g.CRM || {});
  const u = (CRM.u = {});

  u.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  u.pad = (n) => (n < 10 ? '0' : '') + n;
  // ngay dia phuong dang YYYY-MM-DD
  u.todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + u.pad(d.getMonth() + 1) + '-' + u.pad(d.getDate()); };
  u.isoOf = (d) => d.getFullYear() + '-' + u.pad(d.getMonth() + 1) + '-' + u.pad(d.getDate());
  u.toDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  u.addDays = (iso, n) => { const d = u.toDate(iso); d.setDate(d.getDate() + n); return u.isoOf(d); };
  // so ngay tu a den b (b - a); null neu thieu
  u.daysBetween = (a, b) => { const x = u.toDate(a), y = u.toDate(b); return x && y ? Math.round((y - x) / 86400000) : null; };
  u.maxISO = (...xs) => xs.filter(Boolean).sort().pop() || '';
  u.fmtDMY = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  u.fmtShort = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '/' + m[2] : ''; };
  u.ago = (days) => (days == null ? '—' : days < 0 ? 'sau ' + -days + ' ngày' : days === 0 ? 'hôm nay' : days + ' ngày trước');

  // Chuan hoa ten cong ty de so khop: bo dau, bo tu "Co., Ltd", ky tu la.
  const STOP = new Set('CO LTD COMPANY LIMITED JSC CORP CORPORATION TNHH CONG TY CP VIETNAM VN VIET NAM INC LLC THE AND OF'.split(' '));
  u.strip = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  u.norm = (s) => u.strip(s).toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter((t) => t && !STOP.has(t)).join(' ');
  u.slug = (s) => u.strip(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'kh';

  // CSV (RFC 4180) -> mang dong
  u.parseCSV = (text) => {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  };
  u.toCSV = (rows) => rows.map((r) => r.map((v) => { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
  u.uniq = (a) => Array.from(new Set(a));
  u.splitList = (s) => String(s || '').split(/[;,\n]/).map((x) => x.trim()).filter(Boolean);

  if (typeof module !== 'undefined') module.exports = CRM;
})(globalThis);
