/* Khung ung dung: trang thai, dieu huong, tien ich giao dien dung chung. */
(function (g) {
  'use strict';
  const CRM = (g.CRM = g.CRM || {});
  const u = CRM.u, M = CRM.model;
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = u.esc;
  const A = (CRM.app = {});
  A.$ = $; A.esc = esc;

  A.S = { store: null, me: null, customers: new Map(), staff: [], settings: M.settings(), inter: [], rows: [], load: {}, view: 'dash', today: u.todayISO(), ready: 0, sel: new Set() };
  const S = A.S;
  A.views = {}; A.act = {};

  // ---------- quyen ----------
  A.isAdmin = () => S.me && S.me.role === 'admin';
  A.canEdit = (c) => A.isAdmin() || (S.me && S.me.role === 'sale' && c && c.owner === S.me.key);
  A.staffName = (k) => { if (!k) return ''; const s = S.staff.find((x) => x.key === k); return s ? s.name : k; };
  A.activeStaff = () => S.staff.filter((x) => x.active !== false && x.role !== 'viewer');
  A.staffOpts = (sel, emptyLabel) => (emptyLabel != null ? '<option value="">' + esc(emptyLabel) + '</option>' : '') + A.activeStaff().map((s) => '<option value="' + esc(s.key) + '"' + (s.key === sel ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('');

  // ---------- du lieu dan xuat ----------
  A.recompute = function () {
    S.rows = M.decorate([...S.customers.values()], S.settings, S.today);
    S.load = {};
    for (const { c } of S.rows) if (c.owner) { const l = S.load[c.owner] || (S.load[c.owner] = { n: 0, A: 0 }); l.n++; if (c.grade === 'A') l.A++; }
    S.byId = new Map(S.rows.map((r) => [r.c.id, r]));
  };
  // Goi y nguoi nhan: it khach (uu tien it khach hang A) nhat, khac nguoi dang care
  A.suggestOwner = function (current) {
    const list = A.activeStaff().filter((s) => s.key !== current);
    list.sort((a, b) => { const x = S.load[a.key] || { n: 0, A: 0 }, y = S.load[b.key] || { n: 0, A: 0 }; return x.A * 3 + x.n - (y.A * 3 + y.n); });
    return list[0] || null;
  };

  // ---------- tien ich hien thi ----------
  A.chips = (list, max, cls) => { list = list || []; const s = list.slice(0, max || 6).map((x) => '<span class="chip ' + (cls || '') + '">' + esc(x) + '</span>').join(''); return s + (list.length > (max || 6) ? '<span class="muted small">+' + (list.length - (max || 6)) + '</span>' : ''); };
  A.gradeBadge = (gr) => '<span class="g ' + esc(gr) + '" title="' + esc(M.GRADES[gr] || '') + '">' + esc(gr) + '</span>';
  A.alertBadges = (al, only) => al.items.filter((i) => !only || only.includes(i.code)).map((i) => '<span class="al ' + (i.code === 'neglected' && al.transfer ? 'transfer' : i.code) + '" title="' + esc(i.text) + '">' + ({ unassigned: 'Chưa có người care', neglected: al.transfer ? 'Đề xuất chuyển' : 'Lâu không tương tác', no_result: 'Không ra đơn', followup: 'Follow-up' }[i.code]) + '</span>').join('');
  A.daysCell = (d, warn, bad) => (d == null ? '<span class="d-na">chưa có</span>' : '<span class="' + (d > bad ? 'd-bad' : d > warn ? 'd-warn' : 'd-ok') + '">' + u.ago(d) + '</span>');
  A.phoneLinks = (p) => String(p || '').split(/;\s*/).filter(Boolean).map((t) => { const d = t.replace(/\D/g, ''); return d.length >= 8 ? '<a href="tel:' + esc(d) + '" onclick="event.stopPropagation()">' + esc(t) + '</a> <a class="muted small" target="_blank" rel="noopener" href="https://zalo.me/' + esc(d) + '" onclick="event.stopPropagation()" title="Mở Zalo">Zalo</a>' : esc(t); }).join('<br>');

  A.toast = function (msg, err) {
    const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), err ? 6000 : 2800);
  };
  A.modal = function (title, body, buttons) {
    const root = $('#modal-root'); root.innerHTML = '<div class="modal"><div class="mbox"><h3>' + esc(title) + '</h3><div id="m-body">' + body + '</div><div class="act" id="m-act"></div></div></div>';
    const act = $('#m-act', root);
    (buttons || [{ label: 'Đóng' }]).forEach((b) => {
      const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
      el.onclick = async () => { if (b.fn) { el.disabled = true; try { const r = await b.fn(root); if (r === false) { el.disabled = false; return; } } catch (e) { A.toast(e.message || String(e), true); el.disabled = false; return; } } A.closeModal(); };
      act.appendChild(el);
    });
    root.querySelector('.modal').addEventListener('mousedown', (e) => { if (e.target.classList.contains('modal')) A.closeModal(); });
    return root;
  };
  A.closeModal = () => { $('#modal-root').innerHTML = ''; };
  A.confirm = (title, msg, okLabel, fn, cls) => A.modal(title, '<p>' + msg + '</p>', [{ label: 'Hủy' }, { label: okLabel || 'Đồng ý', cls: cls || 'primary', fn }]);

  // ---------- dieu huong ----------
  A.NAV = [
    { id: 'dash', label: '📊 Tổng quan' }, { id: 'customers', label: '👥 Khách hàng' }, { id: 'tasks', label: '✅ Việc cần làm', badge: 'tasks' },
    { id: 'alerts', label: '⚠️ Cảnh báo care', badge: 'alerts' }, { id: 'staff', label: '🧑‍💼 Nhân sự & KPI', badge: 'requests' }, { id: 'admin', label: '⚙️ Quản trị', admin: true }
  ];
  A.badges = function () {
    let tasks = 0, alerts = 0;
    const requests = A.isAdmin() ? (S.requests || []).filter((r) => r.status !== 'denied').length : 0;
    for (const r of S.rows) {
      const mine = A.isAdmin() ? !!r.c.owner : r.c.owner === S.me.key;
      if (mine && r.al.items.some((i) => i.code === 'followup')) tasks++;
      if (r.al.transfer || (!r.c.owner && r.c.grade !== 'D' && r.al.items.length && A.isAdmin())) alerts++;
    }
    return { tasks, alerts, requests };
  };
  A.renderNav = function () {
    const b = A.badges();
    $('#nav').innerHTML = A.NAV.filter((n) => !n.admin || A.isAdmin()).map((n) => '<a data-act="go" data-v="' + n.id + '" class="' + (S.view === n.id ? 'on' : '') + '">' + n.label + (n.badge && b[n.badge] ? ' <span class="n">' + b[n.badge] + '</span>' : '') + '</a>').join('');
  };
  A.go = function (v) { S.view = v; if (location.hash !== '#/' + v) history.replaceState(null, '', '#/' + v); A.render(); window.scrollTo(0, 0); };
  A.render = function () {
    A.renderNav();
    const v = A.views[S.view] || A.views.dash;
    $('#host').innerHTML = v.render();
    if (v.after) v.after();
  };

  // ---------- chuyen nguoi care (dung o nhieu man hinh) ----------
  A.openTransfer = function (ids, opts) {
    if (!A.isAdmin()) return A.toast('Chỉ admin mới chuyển được người care.', true);
    const cs = ids.map((id) => S.customers.get(id)).filter(Boolean); if (!cs.length) return;
    const sug = A.suggestOwner(cs.length === 1 ? cs[0].owner : '');
    const names = cs.slice(0, 6).map((c) => esc(c.name)).join(', ') + (cs.length > 6 ? ' … (+' + (cs.length - 6) + ')' : '');
    const load = A.activeStaff().map((s) => { const l = S.load[s.key] || { n: 0, A: 0 }; return esc(s.name) + ': ' + l.n + ' khách (' + l.A + ' hạng A)'; }).join(' · ');
    A.modal('Chuyển người care', '<p><b>' + cs.length + ' khách:</b> ' + names + '</p>' +
      '<div class="frow"><label>Người nhận</label><select id="tr-to">' + A.staffOpts((opts && opts.to) || (sug && sug.key), '— Bỏ gán (chưa có người care) —') + '</select></div>' +
      '<p class="muted small">Đang phụ trách: ' + load + '</p>' +
      '<div class="frow"><label>Lý do</label><input type="text" id="tr-why" style="flex:1" placeholder="vd: 60 ngày không ra lô, chuyển cho sale khác thử" value="' + esc((opts && opts.reason) || '') + '"></div>' +
      '<p class="muted small">Người nhận có cửa sổ mới (bắt đầu tính ngày từ hôm nay). Lịch sử chuyển được lưu lại, không xóa được.</p>',
    [{ label: 'Hủy' }, { label: 'Chuyển', cls: 'primary', fn: async (root) => {
      const to = $('#tr-to', root).value, why = $('#tr-why', root).value.trim();
      const items = cs.filter((c) => (c.owner || '') !== to).map((c) => ({ id: c.id, patch: M.transferPatch(c, to, S.today, why), rec: { customerId: c.id, customerName: c.name, from: c.owner || '', to, at: S.today, by: S.me.key, reason: why } }));
      if (!items.length) { A.toast('Người nhận trùng người đang care.', true); return false; }
      await S.store.transfer(items); S.sel.clear(); A.toast('Đã chuyển ' + items.length + ' khách cho ' + (to ? A.staffName(to) : '(chưa gán)'));
    } }]);
  };

  // ---------- su kien chung ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = A.act[el.dataset.act]; if (fn) { e.preventDefault(); fn(el, e); }
  });
  A.act.go = (el) => A.go(el.dataset.v);
  A.act.closeDrawer = () => A.closeDrawer();
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('#modal-root').innerHTML) A.closeModal(); else A.closeDrawer(); } });

  // ---------- nhan du lieu tu kho ----------
  A.onData = function (part) {
    S.ready |= part;
    if (S.ready < 15) return;               // cho du 4 nguon: khach, nhan su, cai dat, tuong tac
    S.today = u.todayISO(); S.settings = M.settings(S.rawSettings); A.recompute();
    if (!S.shown) { S.shown = true; $('#screen-loading').hidden = true; $('#app').hidden = false; }
    A.render();
    if (A.drawerOpen && A.drawerOpen() && A.refreshDrawer) A.refreshDrawer();
  };
  // Yeu cau cap quyen (chi admin nhan): cap nhat so luong tren menu + bao khi co yeu cau moi
  A.onRequests = function (list) {
    const pend = (l) => l.filter((r) => r.status !== 'denied'), before = S.requestsSeen ? new Set(pend(S.requests || []).map((r) => r.email)) : null;
    S.requests = list; S.requestsSeen = true;
    if (before) { const nu = pend(list).filter((r) => !before.has(r.email)); if (nu.length) A.toast('Có yêu cầu cấp quyền mới: ' + nu.map((r) => r.name || r.email).join(', ')); }
    if (S.shown) { A.renderNav(); if (S.view === 'staff') A.render(); }
  };
  A.start = function (store, me) {
    S.store = store; S.me = me;
    $('#who-name').textContent = me.name; const rb = $('#who-role'); rb.textContent = { admin: 'Admin', sale: 'Sale', viewer: 'Chỉ xem' }[me.role] || me.role;
    S.view = (location.hash.match(/^#\/(\w+)/) || [])[1]; if (!A.views[S.view] || (S.view === 'admin' && !A.isAdmin())) S.view = A.isAdmin() ? 'dash' : 'tasks';
    const since = u.addDays(S.today, -120);
    store.subscribe({
      customers: (m) => { S.customers = m; A.onData(1); }, staff: (a) => { S.staff = a; A.onData(2); },
      settings: (s) => { S.rawSettings = s; A.onData(4); }, interactions: (a) => { S.inter = a; A.onData(8); },
      requests: A.isAdmin() ? A.onRequests : undefined
    }, (err) => { console.error(err); A.toast('Lỗi tải dữ liệu: ' + (err.code || err.message), true); }, since);
  };
  window.addEventListener('hashchange', () => { const v = (location.hash.match(/^#\/(\w+)/) || [])[1]; if (v && A.views[v] && v !== S.view && S.shown) { S.view = v; A.render(); } });
})(globalThis);
