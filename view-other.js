/* Cac man hinh con lai: Tong quan, Viec can lam, Canh bao care, Nhan su & KPI, Quan tri. */
(function (g) {
  'use strict';
  const CRM = (g.CRM = g.CRM || {});
  const A = CRM.app, u = CRM.u, M = CRM.model, S = A.S, esc = A.esc, $ = A.$;
  S.kpiDays = 30; S.taskFor = ''; S.alertFor = '';

  const link = (label, f) => '<a href="#" data-act="goCust" data-f=\'' + esc(JSON.stringify(f)) + '\'>' + label + '</a>';
  A.act.goCust = (el) => A.gotoCustomers(JSON.parse(el.dataset.f));
  const stat = (v, l, cls, f, view) => '<div class="stat ' + (cls || '') + (f || view ? ' link' : '') + '"' + (f ? ' data-act="goCust" data-f=\'' + esc(JSON.stringify(f)) + '\'' : view ? ' data-act="go" data-v="' + view + '"' : '') + '><div class="v">' + v + '</div><div class="l">' + l + '</div></div>';
  const hbars = (pairs, max) => pairs.map(([n, c]) => '<div class="hbar"><span class="n" title="' + esc(n) + '">' + esc(n) + '</span><span class="r"><i style="width:' + Math.round((c / max) * 100) + '%"></i></span><span class="c">' + c + '</span></div>').join('');

  function kpiTable(days) {
    const staff = S.staff.filter((s) => s.role !== 'viewer' && s.active !== false);
    const rows = M.kpi(S.rows, S.inter, staff, S.today, days);
    return '<div class="tw"><table class="t"><thead><tr><th>Nhân sự</th><th>Khách đang care</th><th>Hạng A</th><th>Khách có lô 90 ngày</th><th>Lô 90 ngày</th><th>Tương tác (' + days + ' ngày)</th><th>Khách đã chạm</th><th>Chốt lô</th><th>Cảnh báo</th><th>Đề xuất chuyển</th><th>Quá hạn follow-up</th></tr></thead><tbody>' +
      (rows.length ? rows.map((k) => '<tr><td><b>' + esc(A.staffName(k.key) || k.name) + '</b></td><td>' + (k.customers ? link(k.customers, { owner: k.key }) : 0) + '</td><td>' + k.gradeA + '</td><td>' + k.withLot90 + '</td><td>' + k.lots90 + '</td><td>' + k.touches + '</td><td>' + k.touched + (k.customers ? ' <span class="muted small">(' + Math.round((100 * k.touched) / k.customers) + '%)</span>' : '') + '</td><td>' + k.booked + '</td><td>' + (k.alerts ? '<span class="d-warn">' + k.alerts + '</span>' : 0) + '</td><td>' + (k.transfers ? '<span class="d-bad">' + k.transfers + '</span>' : 0) + '</td><td>' + (k.overdue ? '<span class="d-bad">' + k.overdue + '</span>' : 0) + '</td></tr>').join('') : '<tr><td colspan="11" class="empty">Chưa có nhân sự nào.</td></tr>') + '</tbody></table></div>';
  }

  // ================= Tong quan =================
  A.views.dash = {
    render() {
      const sm = M.summary(S.rows, S.inter, S.today), all = S.rows;
      const weeks = []; for (let w = 7; w >= 0; w--) weeks.push({ from: u.addDays(S.today, -(w * 7 + 6)), to: u.addDays(S.today, -w * 7), n: 0 });
      for (const i of S.inter) for (const w of weeks) if (i.at >= w.from && i.at <= w.to) w.n++;
      const wmax = Math.max(1, ...weeks.map((w) => w.n)), cnt = {}, dc = {};
      for (const { c } of all) { if (c.grade === 'D') continue; if (c.region) cnt[c.region] = (cnt[c.region] || 0) + 1; for (const d of c.dests || []) dc[d] = (dc[d] || 0) + 1; }
      const reg = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8), dst = Object.entries(dc).sort((a, b) => b[1] - a[1]).slice(0, 10);
      return '<h2 class="vt">Tổng quan</h2><div class="cards">' +
        stat(sm.total, 'Tổng số khách (A ' + sm.grades.A + ' · B ' + sm.grades.B + ' · C ' + sm.grades.C + ' · D ' + sm.grades.D + ')', '', {}) +
        stat(sm.active90, 'Khách có lô trong 90 ngày', 'grn', { lot: 'has90' }) +
        stat(sm.unassigned, 'Chưa có người care (hạng A–C)', sm.unassigned ? 'org' : '', { owner: '-', alert: 'unassigned' }) +
        stat(sm.transfer, 'Đề xuất chuyển người care', sm.transfer ? 'red' : '', { alert: 'transfer' }) +
        stat(sm.warn, 'Lâu không tương tác', sm.warn ? 'org' : '', { alert: 'neglected' }) +
        stat(sm.followDue, 'Đến / quá hạn follow-up', sm.followDue ? 'blu' : '', { alert: 'followup' }) +
        stat(sm.touches7, 'Tương tác 7 ngày qua', '') + stat(sm.touches30, 'Tương tác 30 ngày qua', '') + '</div>' +
        '<div class="panel"><h3>Hiệu quả theo nhân sự (30 ngày)</h3>' + kpiTable(30) + '</div>' +
        '<div class="grid2"><div class="panel"><h3>Số tương tác theo tuần (8 tuần gần nhất)</h3><div class="bars">' + weeks.map((w) => '<div class="b"><em>' + w.n + '</em><i style="height:' + Math.round((w.n / wmax) * 90) + 'px"></i><span>' + u.fmtShort(w.from) + '</span></div>').join('') + '</div>' +
        (S.inter.length ? '' : '<p class="muted small">Chưa có tương tác nào được ghi trong CRM. Số liệu sẽ hiện khi sale bắt đầu ghi nhận.</p>') + '</div>' +
        '<div class="panel"><h3>Khách theo tuyến (hạng A–C)</h3>' + hbars(reg, reg.length ? reg[0][1] : 1) + '<h3 style="margin-top:14px">Điểm đến phổ biến</h3>' + hbars(dst, dst.length ? dst[0][1] : 1) + '</div></div>';
    }
  };

  // ================= Viec can lam =================
  A.views.tasks = {
    render() {
      const admin = A.isAdmin(), who = admin ? S.taskFor : S.me.key;
      const mine = S.rows.filter((r) => (who ? r.c.owner === who : !!r.c.owner));
      const fu = mine.filter((r) => r.c.nextFollowupAt && r.c.nextFollowupAt <= u.addDays(S.today, 7)).sort((a, b) => (a.c.nextFollowupAt > b.c.nextFollowupAt ? 1 : -1));
      const over = fu.filter((r) => r.c.nextFollowupAt < S.today), today = fu.filter((r) => r.c.nextFollowupAt === S.today), soon = fu.filter((r) => r.c.nextFollowupAt > S.today);
      const need = mine.filter((r) => r.al.items.some((i) => i.code === 'neglected')).sort((a, b) => b.al.max - a.al.max || (b.dTouch || 0) - (a.dTouch || 0)).slice(0, 50);
      const tbl = (list, empty, withDate) => list.length ? '<div class="tw"><table class="t"><thead><tr><th>Khách</th><th>Hạng</th><th>Người care</th>' + (withDate ? '<th>Hẹn lại</th>' : '') + '<th>Tương tác gần nhất</th><th>Ghi chú / lý do</th></tr></thead><tbody>' +
        list.map((r) => '<tr class="clk" data-act="open" data-id="' + esc(r.c.id) + '"><td><div class="cname">' + esc(r.c.name) + '</div><div class="small">' + (r.c.phone ? A.phoneLinks(r.c.phone.split(/;\s*/)[0]) : '') + '</div></td><td>' + A.gradeBadge(r.c.grade) + '</td><td>' + esc(A.staffName(r.c.owner)) + '</td>' +
          (withDate ? '<td>' + u.fmtDMY(r.c.nextFollowupAt) + '</td>' : '') + '<td>' + A.daysCell(r.dTouch, S.settings.contactDays[r.c.grade] || 30, 999) + '</td><td class="small">' + esc(r.al.items.filter((i) => i.code !== 'followup').map((i) => i.text).join('; ') || (r.c.lastOutcome ? M.OUTCOMES[r.c.lastOutcome] : '')) + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="panel muted">' + empty + '</div>';
      return '<h2 class="vt">Việc cần làm</h2>' + (admin ? '<div class="toolbar"><span class="muted">Xem việc của:</span><select data-act="taskFor">' + A.staffOpts(S.taskFor, 'Tất cả nhân sự') + '</select></div>' : '') +
        '<h3>Quá hạn follow-up (' + over.length + ')</h3>' + tbl(over, 'Không có việc quá hạn.', true) + '<h3 style="margin-top:16px">Hôm nay (' + today.length + ')</h3>' + tbl(today, 'Hôm nay chưa có lịch hẹn.', true) +
        '<h3 style="margin-top:16px">7 ngày tới (' + soon.length + ')</h3>' + tbl(soon, 'Chưa có lịch hẹn trong 7 ngày tới.', true) +
        '<h3 style="margin-top:16px">Nên liên hệ ngay — lâu chưa tương tác (' + need.length + ')</h3>' + tbl(need, 'Không có khách nào quá ngưỡng.', false);
    }
  };
  document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.act === 'taskFor') { S.taskFor = e.target.value; A.render(); } if (e.target.dataset && e.target.dataset.act === 'alertFor') { S.alertFor = e.target.value; A.render(); } if (e.target.dataset && e.target.dataset.act === 'kpiDays') { S.kpiDays = +e.target.value; A.render(); } });

  // ================= Canh bao care =================
  A.views.alerts = {
    render() {
      const admin = A.isAdmin(), who = admin ? S.alertFor : S.me.key, all = S.rows.filter((r) => (who ? r.c.owner === who : true));
      const tr = all.filter((r) => r.al.transfer && r.c.owner).sort((a, b) => b.al.max - a.al.max);
      const ne = all.filter((r) => r.c.owner && !r.al.transfer && r.al.items.some((i) => i.code === 'neglected')).sort((a, b) => (b.dTouch || 0) - (a.dTouch || 0));
      const un = admin && !who ? all.filter((r) => !r.c.owner && r.c.grade !== 'D' && r.al.items.some((i) => i.code === 'unassigned')).sort((a, b) => (a.c.grade > b.c.grade ? 1 : -1) || ((b.lot.n90 || 0) - (a.lot.n90 || 0))) : [];
      const row = (r, un_) => { const sug = A.suggestOwner(r.c.owner); return '<tr class="clk" data-act="open" data-id="' + esc(r.c.id) + '"><td><div class="cname">' + esc(r.c.name) + '</div><div class="csub">' + esc(r.c.region || '') + '</div></td><td>' + A.gradeBadge(r.c.grade) + '</td><td>' + (r.c.owner ? esc(A.staffName(r.c.owner)) + '<div class="csub">từ ' + u.fmtDMY(r.c.ownerSince) + ' · ' + (r.c.touchN || 0) + ' lần</div>' : '—') + '</td>' +
        '<td class="small">' + r.al.items.filter((i) => i.code !== 'followup').map((i) => esc(i.text)).join('<br>') + '</td><td>' + (r.lot.tracked ? (r.lot.last ? u.fmtDMY(r.lot.last) + '<div class="csub">' + r.lot.n90 + ' lô/90 ngày</div>' : 'chưa có lô') : '<span class="d-na">—</span>') + '</td>' +
        (admin ? '<td class="nowrap" onclick="event.stopPropagation()">' + (sug ? '<button class="btn small primary" data-act="quickTr" data-id="' + esc(r.c.id) + '" data-to="' + esc(sug.key) + '">' + (un_ ? 'Gán cho ' : 'Chuyển cho ') + esc(sug.name) + '</button> ' : '') + '<button class="btn small" data-act="trPick" data-id="' + esc(r.c.id) + '">Chọn người…</button>' + (un_ ? '' : ' <button class="btn small" data-act="snooze" data-id="' + esc(r.c.id) + '">Hoãn ' + S.settings.snoozeDays + 'd</button>') + '</td>' : '') + '</tr>'; };
      const tbl = (list, empty, un_, limit) => list.length ? '<div class="tw"><table class="t"><thead><tr><th>Khách</th><th>Hạng</th><th>Người care</th><th>Lý do</th><th>Lô gần nhất</th>' + (admin ? '<th>Hành động</th>' : '') + '</tr></thead><tbody>' + list.slice(0, limit || 100).map((r) => row(r, un_)).join('') + '</tbody></table></div>' + (list.length > (limit || 100) ? '<p class="muted small">Hiển thị ' + (limit || 100) + ' / ' + list.length + ' khách. ' + link('Xem toàn bộ trong danh sách khách', un_ ? { owner: '-', alert: 'unassigned' } : { alert: 'neglected' }) + '</p>' : '') : '<div class="panel muted">' + empty + '</div>';
      return '<h2 class="vt">Cảnh báo care</h2><p class="muted small" style="margin-top:-6px">Ngưỡng hiện tại — không tương tác: A ' + S.settings.contactDays.A + ' / B ' + S.settings.contactDays.B + ' / C ' + S.settings.contactDays.C + ' / D ' + S.settings.contactDays.D + ' ngày; không ra lô: A ' + S.settings.orderDays.A + ' / B ' + S.settings.orderDays.B + ' / C ' + S.settings.orderDays.C + ' ngày (sau ≥ ' + S.settings.minTouches + ' lần tương tác). Admin chỉnh trong Quản trị.</p>' +
        (admin ? '<div class="toolbar"><span class="muted">Lọc theo người care:</span><select data-act="alertFor">' + A.staffOpts(S.alertFor, 'Tất cả nhân sự') + '</select></div>' : '') +
        '<h3>Đề xuất chuyển người care (' + tr.length + ')</h3><p class="muted small" style="margin-top:-6px">Đã tương tác nhưng lâu không ra lô mới, hoặc bỏ bê quá lâu.</p>' + tbl(tr, 'Không có khách nào cần chuyển.', false) +
        '<h3 style="margin-top:18px">Lâu không tương tác (' + ne.length + ')</h3>' + tbl(ne, 'Không có khách nào quá ngưỡng.', false) +
        (admin && !who ? '<h3 style="margin-top:18px">Chưa có người care — hạng A đến C (' + un.length + ')</h3>' + tbl(un, 'Tất cả khách đã có người care.', true, 60) : '');
    }
  };
  Object.assign(A.act, {
    quickTr: (el) => A.openTransfer([el.dataset.id], { to: el.dataset.to }),
    trPick: (el) => A.openTransfer([el.dataset.id]),
    snooze: async (el) => { try { await S.store.saveCustomer(el.dataset.id, { snoozeUntil: u.addDays(S.today, S.settings.snoozeDays) }); A.toast('Đã tạm hoãn cảnh báo'); } catch (e) { A.toast(e.code || e.message, true); } }
  });

  // ================= Yeu cau cap quyen =================
  const fmtT = (t) => (t ? new Date(t).toLocaleString('vi-VN') : '');
  function requestsPanel() {
    const list = (S.requests || []).slice().sort((a, b) => (a.status === 'denied') - (b.status === 'denied') || (a.requestedAt || 0) - (b.requestedAt || 0)), n = list.filter((r) => r.status !== 'denied').length;
    const head = '<h3>Yêu cầu cấp quyền' + (n ? ' <span class="n" style="background:#dc2626;color:#fff;border-radius:10px;font-size:11.5px;padding:1px 8px">' + n + ' chờ duyệt</span>' : '') + '</h3>';
    if (!list.length) return '<div class="panel">' + head + '<p class="muted small" style="margin:0">Chưa có yêu cầu nào. Người chưa được cấp quyền khi đăng nhập Google sẽ thấy nút "Gửi yêu cầu cấp quyền"; yêu cầu hiện ở đây để duyệt hoặc từ chối.</p></div>';
    const row = (r) => '<tr><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.email) + '</td><td class="small">' + esc(r.message || '—') + '</td><td class="small nowrap">' + esc(fmtT(r.requestedAt)) + '</td><td class="nowrap">' + (r.status === 'denied' ? '<span class="d-na">Đã từ chối</span>' : '<span class="d-warn">Chờ duyệt</span>') +
      '</td><td class="nowrap"><button class="btn small primary" data-act="reqApprove" data-e="' + esc(r.email) + '">Duyệt…</button> ' + (r.status === 'denied' ? '' : '<button class="btn small" data-act="reqDeny" data-e="' + esc(r.email) + '">Từ chối</button> ') + '<button class="btn small ghost" data-act="reqDelete" data-e="' + esc(r.email) + '" title="Xóa yêu cầu (người này gửi lại được)">Xóa</button></td></tr>';
    return '<div class="panel">' + head + '<div class="tw"><table class="t"><thead><tr><th>Tên Google</th><th>Email</th><th>Lời nhắn</th><th>Gửi lúc</th><th>Trạng thái</th><th></th></tr></thead><tbody>' + list.map(row).join('') + '</tbody></table></div></div>';
  }
  function approveModal(r) {
    const free = S.staff.filter((x) => !x.email && x.active !== false), nm = String(r.name || '').toLowerCase();
    const pre = (free.find((x) => x.name && nm.includes(String(x.name).toLowerCase())) || {}).key || '';
    const root = A.modal('Cấp quyền cho ' + r.email,
      '<p style="margin-top:0"><b>' + esc(r.name) + '</b> · ' + esc(r.email) + (r.message ? '<br><span class="muted small">Lời nhắn: ' + esc(r.message) + '</span>' : '') + '</p>' +
      '<div class="kv"><span class="k">Gắn với nhân sự</span><select id="a-staff"><option value="">＋ Tạo nhân sự mới</option>' + free.map((x) => '<option value="' + esc(x.key) + '"' + (x.key === pre ? ' selected' : '') + '>' + esc(x.name) + ' (' + esc(x.key) + ')</option>').join('') + '</select>' +
      '<span class="k">Tên hiển thị</span><input type="text" id="a-name" value="' + esc(r.name) + '">' +
      '<span class="k">Vai trò</span><select id="a-role"><option value="sale">Sale (sửa khách mình care)</option><option value="viewer">Chỉ xem</option><option value="admin">Admin (toàn quyền)</option></select></div>' +
      '<p class="muted small" style="margin-bottom:0">Gắn với nhân sự có sẵn (vd My, Nhung) để người này thấy đúng khách mình care. Chọn "Tạo nhân sự mới" cho người mới.</p>',
    [{ label: 'Hủy' }, { label: 'Cấp quyền', cls: 'primary', fn: async (m) => {
      const k = $('#a-staff', m).value, role = $('#a-role', m).value; let key, name;
      if (k) { key = k; name = S.staff.find((x) => x.key === k).name; }
      else { name = $('#a-name', m).value.trim(); if (!name) { A.toast('Nhập tên.', true); return false; } key = M.newId(name, new Set(S.staff.map((x) => x.key))); }
      await S.store.saveStaff({ key, name, email: r.email, role, active: true }, '');
      A.toast('Đã cấp quyền cho ' + r.email);
    } }]);
    const sel = $('#a-staff', root), nameEl = $('#a-name', root), sync = () => { nameEl.disabled = !!sel.value; }; sel.onchange = sync; sync();
  }
  Object.assign(A.act, {
    reqApprove: (el) => { const r = (S.requests || []).find((x) => x.email === el.dataset.e); if (r) approveModal(r); },
    reqDeny: (el) => A.confirm('Từ chối yêu cầu', 'Từ chối cấp quyền cho <b>' + esc(el.dataset.e) + '</b>? Người này sẽ thấy "Yêu cầu đã bị từ chối".', 'Từ chối', async () => { await S.store.denyRequest(el.dataset.e); A.toast('Đã từ chối'); }),
    reqDelete: (el) => A.confirm('Xóa yêu cầu', 'Xóa yêu cầu của <b>' + esc(el.dataset.e) + '</b>? Người này có thể gửi yêu cầu mới.', 'Xóa', async () => { await S.store.deleteRequest(el.dataset.e); A.toast('Đã xóa yêu cầu'); }, 'primary')
  });

  // ================= Nhan su & KPI =================
  A.views.staff = {
    render() {
      const admin = A.isAdmin();
      const sel = '<select data-act="kpiDays">' + [30, 60, 90].map((d) => '<option value="' + d + '"' + (S.kpiDays === d ? ' selected' : '') + '>' + d + ' ngày gần nhất</option>').join('') + '</select>';
      let h = '<h2 class="vt">Nhân sự & KPI</h2><div class="panel"><h3>Hiệu quả care ' + sel + '</h3>' + kpiTable(S.kpiDays) +
        '<p class="muted small" style="margin-bottom:0">"Khách đã chạm" = số khách khác nhau được ghi tương tác trong kỳ; phần trăm tính trên số khách đang care. "Chốt lô" = số tương tác ghi kết quả "Chốt lô".</p></div>';
      if (admin) {
        h += requestsPanel();
        h += '<div class="panel"><h3>Danh sách nhân sự <button class="btn small primary" style="margin-left:10px" data-act="staffAdd">＋ Thêm nhân sự</button></h3><div class="tw"><table class="t"><thead><tr><th>Tên</th><th>Mã</th><th>Email Google</th><th>Vai trò</th><th>Trạng thái</th><th>Khách đang care</th><th></th></tr></thead><tbody>' +
          S.staff.map((s) => '<tr><td><b>' + esc(s.name) + '</b></td><td class="muted small">' + esc(s.key) + '</td><td>' + (s.email ? esc(s.email) : '<span class="d-warn">chưa có email — chưa đăng nhập được</span>') + '</td><td>' + ({ admin: 'Admin', sale: 'Sale', viewer: 'Chỉ xem' }[s.role] || s.role) + '</td><td>' + (s.active === false ? '<span class="d-na">Đã nghỉ</span>' : 'Đang làm') + '</td><td>' + ((S.load[s.key] || {}).n || 0) + '</td><td><button class="btn small" data-act="staffEdit" data-k="' + esc(s.key) + '">Sửa</button></td></tr>').join('') +
          (S.staff.length ? '' : '<tr><td colspan="7" class="empty">Chưa có nhân sự. Thêm nhân sự để gán người care.</td></tr>') + '</tbody></table></div>' +
          '<p class="muted small" style="margin-bottom:0">Sale đăng nhập bằng đúng email Google đã khai ở đây; người chưa có trong danh sách sẽ tự gửi yêu cầu, hiện ở bảng "Yêu cầu cấp quyền" phía trên để anh duyệt. Khi một người nghỉ việc, chọn "Đã nghỉ" rồi chuyển khách của họ cho người khác (lọc theo người care → chọn tất cả → Gán).</p></div>';
      }
      return h;
    }
  };
  function staffModal(m) {
    const isNew = !m; m = m || { name: '', email: '', role: 'sale', active: true };
    A.modal(isNew ? 'Thêm nhân sự' : 'Sửa nhân sự', '<div class="kv"><span class="k">Tên hiển thị</span><input type="text" id="s-name" value="' + esc(m.name) + '"><span class="k">Email Google</span><input type="text" id="s-email" value="' + esc(m.email || '') + '" placeholder="ten@gmail.com">' +
      '<span class="k">Vai trò</span><select id="s-role"><option value="sale"' + (m.role === 'sale' ? ' selected' : '') + '>Sale (sửa khách mình care)</option><option value="admin"' + (m.role === 'admin' ? ' selected' : '') + '>Admin (toàn quyền)</option><option value="viewer"' + (m.role === 'viewer' ? ' selected' : '') + '>Chỉ xem</option></select>' +
      '<span class="k">Trạng thái</span><select id="s-act"><option value="1"' + (m.active !== false ? ' selected' : '') + '>Đang làm</option><option value="0"' + (m.active === false ? ' selected' : '') + '>Đã nghỉ</option></select></div>',
    [{ label: 'Hủy' }, { label: 'Lưu', cls: 'primary', fn: async (r) => {
      const name = $('#s-name', r).value.trim(), email = $('#s-email', r).value.trim().toLowerCase(); if (!name) { A.toast('Nhập tên.', true); return false; }
      if (email && !/^[^\s@\/]+@[^\s@\/]+\.[^\s@\/]+$/.test(email)) { A.toast('Email không hợp lệ.', true); return false; }
      const key = isNew ? M.newId(name, new Set(S.staff.map((s) => s.key))) : m.key;
      await S.store.saveStaff({ key, name, email, role: $('#s-role', r).value, active: $('#s-act', r).value === '1' }, m.email); A.toast('Đã lưu nhân sự');
    } }]);
  }
  Object.assign(A.act, { staffAdd: () => staffModal(), staffEdit: (el) => staffModal(S.staff.find((s) => s.key === el.dataset.k)) });

  // ================= Quan tri =================
  A.views.admin = {
    render() {
      const st = S.settings, f = (grp, k, lbl) => '<label class="small">' + lbl + ' <input type="number" min="0" style="width:64px" id="st-' + grp + k + '" value="' + st[grp][k] + '"></label> ';
      return '<h2 class="vt">Quản trị</h2>' +
        '<div class="panel"><h3>1. Nhập / cập nhật danh sách khách từ Excel (CRM_SEED.json)</h3><p class="muted small">Chỉ điền ô còn trống và cập nhật thông tin nguồn; <b>không</b> ghi đè người care, trạng thái, ghi chú, nhật ký đã có trong CRM. Xem trước trước khi ghi.</p><input type="file" id="f-seed" accept=".json"><div id="seed-out"></div></div>' +
        '<div class="panel"><h3>2. Cập nhật số lô từ Booking Plan</h3><p class="muted small">Trên Google Sheet Booking Plan: <b>Tệp → Tải xuống → Giá trị phân tách bằng dấu phẩy (.csv)</b>, rồi chọn file đó ở đây. Hệ thống tự đếm lô, lô gần nhất, điểm đến, line cho từng khách.</p><input type="file" id="f-bp" accept=".csv"><div id="bp-out"></div></div>' +
        '<div class="panel"><h3>3. Ngưỡng cảnh báo (số ngày)</h3><div class="frow"><b class="small" style="min-width:150px">Không tương tác quá</b>' + ['A', 'B', 'C', 'D'].map((k) => f('contactDays', k, 'Hạng ' + k)).join('') + '</div>' +
        '<div class="frow"><b class="small" style="min-width:150px">Không ra lô mới quá</b>' + ['A', 'B', 'C', 'D'].map((k) => f('orderDays', k, 'Hạng ' + k)).join('') + '<span class="muted small">(0 = không áp dụng)</span></div>' +
        '<div class="frow"><b class="small" style="min-width:150px">Số lần tương tác tối thiểu</b><input type="number" min="1" style="width:64px" id="st-min" value="' + st.minTouches + '"><span class="muted small">trước khi kết luận "tương tác không hiệu quả"</span></div>' +
        '<div class="frow"><b class="small" style="min-width:150px">Hoãn cảnh báo</b><input type="number" min="1" style="width:64px" id="st-snooze" value="' + st.snoozeDays + '"> <span class="muted small">ngày</span></div><button class="btn primary" data-act="saveSettings">Lưu ngưỡng</button></div>' +
        '<div class="panel"><h3>4. Sao lưu</h3><button class="btn" data-act="backup">⬇ Tải file sao lưu (JSON)</button> <span class="muted small">Chứa toàn bộ khách, nhật ký, lịch sử chuyển — chỉ giữ trên máy admin.</span></div>' +
        '<div class="panel"><h3>5. Lịch sử chuyển người care (100 lần gần nhất)</h3><div id="tr-hist"><span class="muted small">Đang tải…</span></div></div>';
    },
    after() {
      $('#f-seed').addEventListener('change', onSeed); $('#f-bp').addEventListener('change', onBp);
      S.store.loadTransfers(null, 100).then((list) => { const el = $('#tr-hist'); if (!el) return; el.innerHTML = list.length ? '<div class="tw"><table class="t"><thead><tr><th>Ngày</th><th>Khách</th><th>Từ</th><th>Sang</th><th>Lý do</th><th>Người chuyển</th></tr></thead><tbody>' + list.map((x) => '<tr><td>' + u.fmtDMY(x.at) + '</td><td>' + esc(x.customerName || x.customerId) + '</td><td>' + esc(x.from ? A.staffName(x.from) : '—') + '</td><td>' + esc(x.to ? A.staffName(x.to) : '—') + '</td><td class="small">' + esc(x.reason || '') + '</td><td>' + esc(A.staffName(x.by)) + '</td></tr>').join('') + '</tbody></table></div>' : '<span class="muted small">Chưa có lần chuyển nào.</span>'; }).catch(() => {});
    }
  };
  const readFile = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('Không đọc được file')); r.readAsText(file, 'utf-8'); });

  async function onSeed(e) {
    const out = $('#seed-out'); out.innerHTML = '';
    try {
      const seed = JSON.parse(await readFile(e.target.files[0])); if (!seed.customers) throw new Error('File không đúng định dạng CRM_SEED.json');
      const have = new Set(S.staff.map((s) => s.key)), newStaff = (seed.staff || []).filter((s) => !have.has(s.key));
      const plan = M.planImport(S.customers, seed.customers, new Set([...have, ...newStaff.map((s) => s.key)]));
      const ownerN = plan.adds.filter((c) => c.owner).length + plan.updates.filter((x) => x.patch.owner).length;
      out.innerHTML = '<div class="diff"><b>Xem trước:</b><br>Thêm mới <b>' + plan.adds.length + '</b> khách · cập nhật <b>' + plan.updates.length + '</b> khách · không đổi <b>' + plan.unchanged + '</b>' + (newStaff.length ? '<br>Tạo nhân sự (chưa có email): ' + esc(newStaff.map((s) => s.name).join(', ')) : '') + (ownerN ? '<br>Gán người care ban đầu cho <b>' + ownerN + '</b> khách (theo QT T12/2026).' : '') +
        (plan.updates.length ? '<br><br>Ví dụ cập nhật:<br>' + plan.updates.slice(0, 6).map((x) => '• ' + esc(x.name) + ': ' + Object.keys(x.patch).join(', ')).join('<br>') : '') + '</div>' +
        '<p><button class="btn primary" id="seed-go"' + (plan.adds.length + plan.updates.length ? '' : ' disabled') + '>Ghi vào CRM</button></p>';
      $('#seed-go').onclick = async (ev) => {
        ev.target.disabled = true; ev.target.textContent = 'Đang ghi…';
        try { for (const s of newStaff) await S.store.saveStaff({ key: s.key, name: s.name, email: '', role: 'sale', active: true }); await S.store.importBatch(plan.adds, plan.updates, (d, t) => { ev.target.textContent = 'Đang ghi… ' + d + '/' + t; }); A.toast('Đã nhập xong'); out.innerHTML = '<p class="d-ok">Đã ghi ' + plan.adds.length + ' khách mới và cập nhật ' + plan.updates.length + ' khách.</p>'; }
        catch (err) { A.toast('Lỗi khi ghi: ' + (err.code || err.message), true); ev.target.disabled = false; ev.target.textContent = 'Ghi vào CRM'; }
      };
    } catch (err) { out.innerHTML = '<p class="d-bad">' + esc(err.message) + '</p>'; }
  }

  async function onBp(e) {
    const out = $('#bp-out'); out.innerHTML = '';
    try {
      const rows = CRM.bp.parse(await readFile(e.target.files[0])), res = CRM.bp.compute(rows, [...S.customers.values()]), plan = M.planStats(S.customers, res.stats);
      out.innerHTML = '<div class="diff"><b>Xem trước:</b> đọc được <b>' + res.lots + '</b> lô · khớp <b>' + Object.keys(res.stats).length + '</b> khách · thay đổi số liệu của <b>' + plan.updates.length + '</b> khách.' +
        (plan.updates.length ? '<br>' + plan.updates.slice(0, 8).map((x) => '• ' + esc(x.name) + ': ' + (x.before == null ? 'mới' : x.before) + ' → ' + x.after + ' lô').join('<br>') : '') +
        (res.unmatched.length ? '<br><br><span class="d-warn">Tên trên Booking Plan chưa khớp khách nào:</span> ' + res.unmatched.map((x) => esc(x.name) + ' (' + x.lots + ')').join(', ') + '<br><span class="muted">Sửa khách tương ứng, điền ô "Tên trên Booking Plan" rồi nhập lại.</span>' : '') + '</div>' +
        '<p><button class="btn primary" id="bp-go"' + (plan.updates.length ? '' : ' disabled') + '>Cập nhật số lô</button></p>';
      $('#bp-go').onclick = async (ev) => { ev.target.disabled = true; try { await S.store.importBatch([], plan.updates); A.toast('Đã cập nhật số lô'); out.innerHTML = '<p class="d-ok">Đã cập nhật ' + plan.updates.length + ' khách.</p>'; } catch (err) { A.toast('Lỗi: ' + (err.code || err.message), true); ev.target.disabled = false; } };
    } catch (err) { out.innerHTML = '<p class="d-bad">' + esc(err.message) + '</p>'; }
  }

  Object.assign(A.act, {
    saveSettings: async () => {
      const n = (id) => Math.max(0, parseInt($(id).value, 10) || 0), s = { contactDays: {}, orderDays: {}, minTouches: Math.max(1, n('#st-min')), snoozeDays: Math.max(1, n('#st-snooze')) };
      ['A', 'B', 'C', 'D'].forEach((k) => { s.contactDays[k] = n('#st-contactDays' + k); s.orderDays[k] = n('#st-orderDays' + k); });
      try { await S.store.saveSettings(s); A.toast('Đã lưu ngưỡng cảnh báo'); } catch (e) { A.toast('Không lưu được: ' + (e.code || e.message), true); }
    },
    backup: async () => {
      try { const data = await S.store.exportAll(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); a.download = 'crm-sao-luu-' + S.today + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
      catch (e) { A.toast('Không sao lưu được: ' + (e.code || e.message), true); }
    }
  });
})(globalThis);
