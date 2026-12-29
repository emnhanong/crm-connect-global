/* Logic thuan (khong dung DOM/Firebase): canh bao chuyen nguoi care, nhac follow-up, KPI, loc, nhap du lieu. */
(function (g) {
  'use strict';
  const CRM = (g.CRM = g.CRM || {});
  const u = CRM.u;
  const M = (CRM.model = {});

  M.CHANNELS = { call: 'Gọi điện', zalo: 'Zalo', email: 'Email', meeting: 'Gặp mặt', quote: 'Báo giá', other: 'Khác' };
  M.OUTCOMES = { none: 'Chưa rõ', no_answer: 'Không nghe máy', interested: 'Quan tâm', quoted: 'Đã báo giá', booked: 'Chốt lô', declined: 'Từ chối' };
  M.STATUSES = { active: 'Đang khai thác', potential: 'Tiềm năng', dormant: 'Ít hoạt động', lost: 'Đã mất' };
  M.GRADES = { A: 'A – Có lô 2025-26', B: 'B – Đang khai thác', C: 'C – Tiềm năng', D: 'D – Dữ liệu cũ' };

  // Nguong canh bao (admin sua duoc trong "Cai dat")
  M.DEFAULTS = {
    contactDays: { A: 21, B: 30, C: 45, D: 90 }, // qua so ngay nay khong tuong tac -> canh bao
    orderDays: { A: 45, B: 60, C: 90, D: 0 },    // qua so ngay nay khong co lo moi (du da tuong tac) -> de xuat chuyen; 0 = khong ap dung
    minTouches: 2,                                // so lan tuong tac toi thieu cua nguoi care hien tai truoc khi coi la "khong hieu qua"
    snoozeDays: 30
  };
  M.settings = (s) => {
    s = s || {}; const d = M.DEFAULTS;
    return { contactDays: Object.assign({}, d.contactDays, s.contactDays), orderDays: Object.assign({}, d.orderDays, s.orderDays),
      minTouches: s.minTouches != null ? +s.minTouches : d.minTouches, snoozeDays: s.snoozeDays != null ? +s.snoozeDays : d.snoozeDays };
  };

  // Ngay tuong tac gan nhat: lay ngay muon hon giua nhat ky CRM va ngay trong file Excel goc.
  M.touchAt = (c) => u.maxISO(c.lastContactAt, c.lastActivityAt);

  // -> {level:'ok'|'warn'|'transfer', items:[{code,sev,text}], transfer:bool}
  M.alerts = function (c, S, today) {
    const items = [], g = c.grade || 'C';
    const lot = CRM.bp.lotInfo(c.stats, today);
    const snoozed = c.snoozeUntil && c.snoozeUntil >= today;
    if (!c.owner) {
      if (g !== 'D' && c.status !== 'lost' && !snoozed) items.push({ code: 'unassigned', sev: 1, text: 'Chưa có người care' });
    } else if (!snoozed && c.status !== 'lost') {
      const ref = u.maxISO(M.touchAt(c), c.ownerSince);       // người mới nhận có cửa sổ mới
      const dTouch = ref ? u.daysBetween(ref, today) : null, lim = S.contactDays[g];
      if (lim && dTouch != null && dTouch > lim)
        items.push({ code: 'neglected', sev: dTouch > 2 * lim ? 3 : 2, text: 'Không tương tác ' + dTouch + ' ngày (ngưỡng ' + lim + ')' });
      const olim = S.orderDays[g];
      if (olim && c.stats && c.stats.tracked && (c.touchN || 0) >= S.minTouches) {
        const dOrder = u.daysBetween(u.maxISO(lot.last, c.ownerSince), today);
        if (dOrder != null && dOrder > olim)
          items.push({ code: 'no_result', sev: 3, text: 'Đã tương tác ' + c.touchN + ' lần nhưng ' + dOrder + ' ngày không có lô mới (ngưỡng ' + olim + ')' });
      }
    }
    if (c.nextFollowupAt && c.nextFollowupAt <= today) {
      const d = u.daysBetween(c.nextFollowupAt, today);
      items.push({ code: 'followup', sev: d > 0 ? 2 : 1, text: d > 0 ? 'Quá hạn follow-up ' + d + ' ngày' : 'Đến hạn follow-up hôm nay' });
    }
    const transfer = items.some((i) => i.code === 'no_result' || (i.code === 'neglected' && i.sev >= 3));
    return { level: transfer ? 'transfer' : items.length ? 'warn' : 'ok', items, transfer, max: items.reduce((m, i) => Math.max(m, i.sev), 0) };
  };

  // Gan them thong tin tinh san cho moi khach de loc/sap xep nhanh.
  M.decorate = function (customers, S, today) {
    return customers.map((c) => {
      const lot = CRM.bp.lotInfo(c.stats, today), t = M.touchAt(c);
      return { c, al: M.alerts(c, S, today), lot, touch: t, dTouch: t ? u.daysBetween(t, today) : null, dLot: lot.last ? u.daysBetween(lot.last, today) : null };
    });
  };

  const digits = (s) => String(s || '').replace(/\D/g, '');
  M.matchQuery = function (c, q) {
    if (!q) return true;
    const t = u.strip(q).toLowerCase().trim(); if (!t) return true;
    const hay = u.strip([c.name, (c.aliases || []).join(' '), c.legalName, c.pic, c.email, (c.dests || []).join(' '), (c.lines || []).join(' '), c.note, c.region, (c.tags || []).join(' ')].join(' ')).toLowerCase();
    if (hay.includes(t)) return true;
    const d = digits(q); return d.length >= 4 && digits(c.phone).includes(d);
  };

  // f: {q, owner:''|'-'|key, grade, status, region, dest, line, alert:''|'any'|code, lot:''|'has90'|'none90', tag}
  M.filter = function (rows, f) {
    return rows.filter(({ c, al, lot }) => {
      if (f.owner === '-' ? c.owner : f.owner && c.owner !== f.owner) return false;
      if (f.grade && c.grade !== f.grade) return false;
      if (f.status && c.status !== f.status) return false;
      if (f.region && c.region !== f.region) return false;
      if (f.dest && !(c.dests || []).includes(f.dest)) return false;
      if (f.line && !(c.lines || []).includes(f.line)) return false;
      if (f.tag && !(c.tags || []).includes(f.tag)) return false;
      if (f.alert === 'any' ? !al.items.length : f.alert && !al.items.some((i) => i.code === f.alert) && !(f.alert === 'transfer' && al.transfer)) return false;
      if (f.lot === 'has90' && !(lot.n90 > 0)) return false;
      if (f.lot === 'none90' && lot.n90 > 0) return false;
      return M.matchQuery(c, f.q);
    });
  };

  const sortKeys = {
    name: (r) => u.strip(r.c.name).toLowerCase(), grade: (r) => r.c.grade || 'Z', owner: (r) => r.c.owner || '~',
    touch: (r) => (r.dTouch == null ? 1e9 : r.dTouch), lot: (r) => (r.dLot == null ? 1e9 : r.dLot), alert: (r) => -r.al.max, follow: (r) => r.c.nextFollowupAt || '9999'
  };
  M.sort = (rows, key, dir) => rows.slice().sort((a, b) => { const x = sortKeys[key](a), y = sortKeys[key](b); return (x < y ? -1 : x > y ? 1 : 0) * dir || sortKeys.name(a).localeCompare(sortKeys.name(b)); });

  // KPI theo nhan su (trong windowDays ngay gan nhat)
  M.kpi = function (rows, interactions, staff, today, windowDays) {
    const from = u.addDays(today, -windowDays), out = {};
    const row = (key, name) => (out[key] = out[key] || { key, name: name || key, customers: 0, gradeA: 0, withLot90: 0, lots90: 0, alerts: 0, transfers: 0, overdue: 0, touches: 0, touched: 0, booked: 0, _t: new Set() });
    for (const s of staff) row(s.key, s.name);
    for (const { c, al, lot } of rows) {
      if (!c.owner) continue; const k = row(c.owner);
      k.customers++; if (c.grade === 'A') k.gradeA++;
      if (lot.n90 > 0) { k.withLot90++; k.lots90 += lot.n90; }
      if (al.level !== 'ok' && al.items.some((i) => i.code !== 'followup')) k.alerts++;
      if (al.transfer) k.transfers++;
      if (al.items.some((i) => i.code === 'followup' && i.sev > 1)) k.overdue++;
    }
    for (const i of interactions) {
      if (!i.by || i.at < from || i.at > today) continue; const k = row(i.by);
      k.touches++; k._t.add(i.customerId); if (i.outcome === 'booked') k.booked++;
    }
    return Object.values(out).map((k) => { k.touched = k._t.size; delete k._t; return k; }).sort((a, b) => b.customers - a.customers);
  };

  M.summary = function (rows, interactions, today) {
    const s = { total: rows.length, grades: { A: 0, B: 0, C: 0, D: 0 }, unassigned: 0, transfer: 0, warn: 0, followDue: 0, active90: 0, touches30: 0, touches7: 0 };
    for (const { c, al, lot } of rows) {
      s.grades[c.grade] = (s.grades[c.grade] || 0) + 1;
      if (!c.owner && c.grade !== 'D') s.unassigned++;
      if (al.transfer) s.transfer++; else if (al.items.some((i) => i.code === 'neglected')) s.warn++;
      if (al.items.some((i) => i.code === 'followup')) s.followDue++;
      if (lot.n90 > 0) s.active90++;
    }
    for (const i of interactions) { if (i.at >= u.addDays(today, -30)) s.touches30++; if (i.at >= u.addDays(today, -7)) s.touches7++; }
    return s;
  };

  // ---- Ghi tuong tac / chuyen nguoi care: tra ve phan can ghi (khong tu ghi) ----
  M.logPatch = function (c, e) {
    const patch = { lastContactAt: u.maxISO(c.lastContactAt, e.at), lastContactBy: e.by, lastContactChannel: e.channel, lastOutcome: e.outcome,
      touchN: (c.touchN || 0) + 1, nextFollowupAt: e.nextFollowup || '' };
    return patch;
  };
  M.transferPatch = (c, to, today, reason) => ({ owner: to || '', ownerSince: to ? today : '', ownerNote: reason || '', touchN: 0, snoozeUntil: '', nextFollowupAt: '' });

  // ---- Nhap seed: chi dien o con trong / cap nhat truong nguon; khong dung toi nguoi care, trang thai, ghi chu cua CRM ----
  const FILL = ['legalName', 'type', 'region', 'destRaw', 'lineRaw', 'pic', 'phone', 'email', 'otherContact', 'note', 'gradeNote'];
  const FILL_LIST = ['regions', 'dests', 'lines'];
  const OVER = ['aliases', 'bpAliases', 'activity', 'contactStatus', 'sources', 'cs'];
  const same = (a, b) => JSON.stringify(a == null ? '' : a) === JSON.stringify(b == null ? '' : b);
  const blank = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
  M.planImport = function (existing, seedCustomers, staffKeys) {
    const adds = [], updates = []; let unchanged = 0;
    for (const s of seedCustomers) {
      const c = existing.get(s.id);
      if (!c) {
        const n = Object.assign({}, s, { lastContactAt: '', lastContactBy: '', touchN: 0, nextFollowupAt: '', snoozeUntil: '' });
        if (n.owner && !staffKeys.has(n.owner)) { n.ownerNote = 'Gợi ý: ' + n.owner + ' (' + n.ownerNote + ')'; n.owner = ''; n.ownerSince = ''; }
        n.owner = n.owner || ''; n.ownerSince = n.ownerSince || ''; adds.push(n); continue;
      }
      const patch = {};
      for (const k of FILL.concat(FILL_LIST)) if (blank(c[k]) && !blank(s[k])) patch[k] = s[k];
      for (const k of OVER) if (s[k] !== undefined && !same(c[k], s[k])) patch[k] = s[k];
      if (s.lastActivityAt && s.lastActivityAt > (c.lastActivityAt || '')) patch.lastActivityAt = s.lastActivityAt;
      if (s.stats !== undefined && !same(c.stats, s.stats)) patch.stats = s.stats;
      if (!c.owner && s.owner && staffKeys.has(s.owner)) { patch.owner = s.owner; patch.ownerSince = s.ownerSince; patch.ownerNote = s.ownerNote; }
      if (Object.keys(patch).length) updates.push({ id: c.id, name: c.name, patch }); else unchanged++;
    }
    return { adds, updates, unchanged };
  };

  // Cap nhat rieng so lo (khi nhap CSV Booking Plan moi)
  M.planStats = function (existing, statsMap) {
    const updates = []; let unchanged = 0;
    for (const c of existing.values()) {
      const s = statsMap[c.id] || null;
      if (!s && !(c.stats && c.stats.tracked)) { unchanged++; continue; }
      if (same(c.stats, s)) { unchanged++; continue; }
      updates.push({ id: c.id, name: c.name, patch: { stats: s }, before: c.stats && c.stats.lots, after: s ? s.lots : 0 });
    }
    return { updates, unchanged };
  };

  M.newId = (name, taken) => { let b = u.slug(name), i = b, n = 2; while (taken.has(i)) i = b + '-' + n++; return i; };

  if (typeof module !== 'undefined') module.exports = CRM;
})(globalThis);
