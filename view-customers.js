/* Man hinh "Khach hang": danh sach loc/sap xep + ngan chi tiet (thong tin, nguoi care, lo, nhat ky tuong tac). */
(function (g) {
  'use strict';
  const CRM = (g.CRM = g.CRM || {});
  const A = CRM.app, u = CRM.u, M = CRM.model, S = A.S, esc = A.esc, $ = A.$;
  const PAGE = 40;
  const EMPTY_F = () => ({ q: '', owner: '', grade: '', status: '', region: '', dest: '', line: '', alert: '', lot: '', tag: '' });
  S.f = EMPTY_F(); S.sort = { k: 'alert', d: 1 }; S.page = 0;

  const uniqSorted = (arr) => { const n = {}; arr.forEach((x) => { if (x) n[x] = (n[x] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b)); };
  const opts = (list, sel, all) => '<option value="">' + all + '</option>' + list.map((x) => '<option value="' + esc(x) + '"' + (x === sel ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
  const kvo = (obj, sel, all) => (all == null ? '' : '<option value="">' + all + '</option>') + Object.keys(obj).map((k) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(obj[k]) + '</option>').join('');

  // dung tu man hinh khac: mo danh sach da loc san
  A.gotoCustomers = function (f) { S.f = Object.assign(EMPTY_F(), f); S.page = 0; A.go('customers'); };
  A.filtered = function () { return M.sort(M.filter(S.rows, S.f), S.sort.k, S.sort.d); };

  function tableHtml() {
    const all = A.filtered(); S.list = all;
    const pages = Math.max(1, Math.ceil(all.length / PAGE)); if (S.page >= pages) S.page = pages - 1;
    const rows = all.slice(S.page * PAGE, S.page * PAGE + PAGE), admin = A.isAdmin(), cd = S.settings.contactDays;
    const th = (k, label) => '<th class="s" data-act="sort" data-k="' + k + '">' + label + (S.sort.k === k ? (S.sort.d > 0 ? ' ▲' : ' ▼') : '') + '</th>';
    let h = '<div class="muted small" style="margin:2px 0 6px">Hiển thị <b>' + all.length + '</b> / ' + S.rows.length + ' khách' + (all.length ? ' · trang ' + (S.page + 1) + '/' + pages : '') + '</div>';
    if (admin && S.sel.size) h += '<div class="bulk"><b>Đã chọn ' + S.sel.size + ' khách</b><button class="btn small primary" data-act="bulkAssign">Gán / chuyển người care…</button><button class="btn small" data-act="selClear">Bỏ chọn</button></div>';
    else if (admin && all.length) h += '<div class="muted small" style="margin-bottom:6px"><a href="#" data-act="selAll">Chọn tất cả ' + all.length + ' khách đang lọc</a> để gán người care hàng loạt</div>';
    h += '<div class="tw"><table class="t"><thead><tr>' + (admin ? '<th><input type="checkbox" data-act="selPage" title="Chọn cả trang"></th>' : '') +
      th('name', 'Công ty') + '<th>Liên hệ</th>' + th('grade', 'Hạng') + '<th>Tuyến / Điểm đến</th><th>Line mạnh</th>' + th('owner', 'Người care') + th('touch', 'Tương tác gần nhất') + th('lot', 'Lô gần nhất') + th('alert', 'Cảnh báo') + th('follow', 'Follow-up') + '</tr></thead><tbody>';
    if (!rows.length) h += '<tr><td colspan="11" class="empty">Không có khách nào khớp bộ lọc.</td></tr>';
    for (const r of rows) {
      const c = r.c, lim = cd[c.grade] || 30, fromExcel = r.touch && !c.lastContactAt;
      h += '<tr class="clk" data-act="open" data-id="' + esc(c.id) + '">' + (admin ? '<td onclick="event.stopPropagation()"><input type="checkbox" data-act="selOne" data-id="' + esc(c.id) + '"' + (S.sel.has(c.id) ? ' checked' : '') + '></td>' : '') +
        '<td><div class="cname">' + esc(c.name) + '</div><div class="csub">' + esc(c.type || '') + (c.tags && c.tags.length ? ' · ' + c.tags.map((t) => '<span class="chip t">' + esc(t) + '</span>').join('') : '') + '</div></td>' +
        '<td>' + (c.pic ? '<div>' + esc(c.pic.split(/[;\/]/)[0].trim()) + '</div>' : '') + '<div class="small">' + (c.phone ? A.phoneLinks(c.phone.split(/;\s*/)[0]) : '<span class="d-na">chưa có SĐT</span>') + '</div></td>' +
        '<td>' + A.gradeBadge(c.grade) + '</td>' +
        '<td><div class="small muted">' + esc(c.region || '') + '</div>' + A.chips(c.dests, 5) + '</td><td>' + A.chips(c.lines, 4, 'l') + '</td>' +
        '<td>' + (c.owner ? '<b>' + esc(A.staffName(c.owner)) + '</b><div class="csub">từ ' + u.fmtDMY(c.ownerSince) + '</div>' : '<span class="d-na">— chưa gán —</span>') + '</td>' +
        '<td>' + A.daysCell(r.dTouch, lim, lim * 2) + (fromExcel ? '<div class="csub">theo file Excel</div>' : c.lastContactChannel ? '<div class="csub">' + esc(M.CHANNELS[c.lastContactChannel] || '') + '</div>' : '') + '</td>' +
        '<td>' + (r.lot.tracked ? (r.lot.last ? u.fmtDMY(r.lot.last) + '<div class="csub">' + r.lot.n90 + ' lô / 90 ngày</div>' : '<span class="d-na">chưa có lô</span>') : '<span class="d-na">—</span>') + '</td>' +
        '<td>' + A.alertBadges(r.al, ['unassigned', 'neglected', 'no_result']) + '</td>' +
        '<td>' + (c.nextFollowupAt ? '<span class="' + (c.nextFollowupAt < S.today ? 'd-bad' : c.nextFollowupAt === S.today ? 'd-warn' : '') + '">' + u.fmtDMY(c.nextFollowupAt) + '</span>' : '') + '</td></tr>';
    }
    h += '</tbody></table></div>';
    if (pages > 1) {
      const from = Math.max(0, S.page - 3), to = Math.min(pages - 1, S.page + 3); let p = '';
      p += '<button class="btn small" data-act="page" data-p="' + Math.max(0, S.page - 1) + '">‹</button>';
      for (let i = from; i <= to; i++) p += '<button class="btn small' + (i === S.page ? ' cur' : '') + '" data-act="page" data-p="' + i + '">' + (i + 1) + '</button>';
      p += '<button class="btn small" data-act="page" data-p="' + Math.min(pages - 1, S.page + 1) + '">›</button>';
      h += '<div class="pager">' + p + '</div>';
    }
    return h;
  }

  A.views.customers = {
    render() {
      const cs = S.rows.map((r) => r.c), F = S.f;
      const alertOpts = [['any', 'Có cảnh báo'], ['transfer', 'Đề xuất chuyển'], ['neglected', 'Lâu không tương tác'], ['no_result', 'Tương tác không ra đơn'], ['unassigned', 'Chưa có người care'], ['followup', 'Đến hạn follow-up']];
      return '<h2 class="vt">Khách hàng</h2><div class="toolbar">' +
        '<input type="search" data-f="q" placeholder="Tìm tên công ty, người liên hệ, SĐT, điểm đến…" value="' + esc(F.q) + '">' +
        '<select data-f="owner"><option value="">Người care: tất cả</option><option value="-"' + (F.owner === '-' ? ' selected' : '') + '>— Chưa gán —</option>' + A.staffOpts(F.owner) + '</select>' +
        '<select data-f="grade">' + kvo(M.GRADES, F.grade, 'Hạng: tất cả') + '</select>' +
        '<select data-f="status">' + kvo(M.STATUSES, F.status, 'Trạng thái: tất cả') + '</select>' +
        '<select data-f="region">' + opts(uniqSorted(cs.map((c) => c.region)), F.region, 'Tuyến: tất cả') + '</select>' +
        '<select data-f="dest">' + opts(uniqSorted([].concat(...cs.map((c) => c.dests || []))), F.dest, 'Điểm đến: tất cả') + '</select>' +
        '<select data-f="line">' + opts(uniqSorted([].concat(...cs.map((c) => c.lines || []))), F.line, 'Line: tất cả') + '</select>' +
        '<select data-f="alert"><option value="">Cảnh báo: tất cả</option>' + alertOpts.map((o) => '<option value="' + o[0] + '"' + (F.alert === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
        '<select data-f="lot"><option value="">Lô 90 ngày: tất cả</option><option value="has90"' + (F.lot === 'has90' ? ' selected' : '') + '>Có lô trong 90 ngày</option><option value="none90"' + (F.lot === 'none90' ? ' selected' : '') + '>Không có lô 90 ngày</option></select>' +
        '<button class="btn small" data-act="clearF">Xóa lọc</button><span class="grow"></span>' +
        '<button class="btn" data-act="exportCsv">⬇ Xuất CSV</button>' +
        (S.me.role !== 'viewer' ? '<button class="btn primary" data-act="addCust">＋ Thêm khách</button>' : '') + '</div><div id="cust-table">' + tableHtml() + '</div>';
    }
  };
  A.refreshTable = () => { const t = $('#cust-table'); if (t) t.innerHTML = tableHtml(); };

  let tmr;
  $('#host').addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.f; if (!k || S.view !== 'customers') return;
    S.f[k] = e.target.value; S.page = 0; clearTimeout(tmr); tmr = setTimeout(A.refreshTable, e.target.type === 'search' ? 180 : 0);
  });

  Object.assign(A.act, {
    sort: (el) => { const k = el.dataset.k; S.sort = S.sort.k === k ? { k, d: -S.sort.d } : { k, d: 1 }; A.refreshTable(); },
    page: (el) => { S.page = +el.dataset.p; A.refreshTable(); window.scrollTo(0, 0); },
    clearF: () => { S.f = EMPTY_F(); S.page = 0; A.render(); },
    open: (el) => A.openCustomer(el.dataset.id),
    selOne: (el) => { el.checked ? S.sel.add(el.dataset.id) : S.sel.delete(el.dataset.id); A.refreshTable(); },
    selPage: (el) => { (S.list || []).slice(S.page * PAGE, S.page * PAGE + PAGE).forEach((r) => (el.checked ? S.sel.add(r.c.id) : S.sel.delete(r.c.id))); A.refreshTable(); },
    selAll: () => { (S.list || []).forEach((r) => S.sel.add(r.c.id)); A.refreshTable(); },
    selClear: () => { S.sel.clear(); A.refreshTable(); },
    bulkAssign: () => A.openTransfer([...S.sel]),
    exportCsv: () => {
      const hdr = ['Công ty', 'Hạng', 'Trạng thái', 'Người liên hệ', 'SĐT', 'Email', 'Tuyến', 'Điểm đến', 'Line', 'Người care', 'Tương tác gần nhất', 'Lô gần nhất', 'Lô 90 ngày', 'Cảnh báo', 'Ghi chú'];
      const rows = (S.list || A.filtered()).map((r) => [r.c.name, r.c.grade, M.STATUSES[r.c.status] || '', r.c.pic, r.c.phone, r.c.email, r.c.region, (r.c.dests || []).join(' '), (r.c.lines || []).join(' '), A.staffName(r.c.owner), u.fmtDMY(r.touch), u.fmtDMY(r.lot.last), r.lot.n90, r.al.items.map((i) => i.text).join(' | '), r.c.note]);
      const blob = new Blob(['\ufeff' + u.toCSV([hdr].concat(rows))], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'khach-hang-' + S.today + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    addCust: () => addCustomer()
  });

  // ================= them khach =================
  function addCustomer() {
    const admin = A.isAdmin();
    A.modal('Thêm khách hàng', '<div class="kv"><span class="k">Tên công ty *</span><input type="text" id="n-name">' +
      '<span class="k">Người liên hệ</span><input type="text" id="n-pic"><span class="k">SĐT</span><input type="text" id="n-phone"><span class="k">Email</span><input type="text" id="n-email">' +
      '<span class="k">Tuyến chính</span><input type="text" id="n-region" placeholder="vd: Mỹ (US), Hàn Quốc…">' +
      '<span class="k">Điểm đến</span><input type="text" id="n-dests" placeholder="mã sân bay, cách nhau dấu phẩy: LAX, ORD">' +
      '<span class="k">Line mạnh</span><input type="text" id="n-lines" placeholder="KE, TK…">' +
      '<span class="k">Hạng</span><select id="n-grade">' + kvo(M.GRADES, 'C') + '</select>' +
      '<span class="k">Người care</span>' + (admin ? '<select id="n-owner">' + A.staffOpts('', '— Chưa gán —') + '</select>' : '<span>' + esc(S.me.name) + ' (bạn)</span>') + '</div>',
    [{ label: 'Hủy' }, { label: 'Thêm', cls: 'primary', fn: async (r) => {
      const v = (id) => $(id, r).value.trim(), name = v('#n-name'); if (!name) { A.toast('Nhập tên công ty.', true); return false; }
      const key = u.norm(name), dup = S.rows.find((x) => [x.c.name].concat(x.c.aliases || []).some((n) => u.norm(n) === key));
      if (dup) { A.toast('Đã có khách "' + dup.c.name + '" trong CRM.', true); return false; }
      const owner = admin ? v('#n-owner') : S.me.key, list = (s) => u.splitList(s).map((x) => x.toUpperCase());
      const c = { id: M.newId(name, S.customers), name, legalName: '', aliases: [], type: 'Forwarder', grade: v('#n-grade') || 'C', gradeNote: '', region: v('#n-region'), regions: [], destRaw: '', dests: list(v('#n-dests')), lineRaw: '', lines: list(v('#n-lines')),
        pic: v('#n-pic'), phone: v('#n-phone'), email: v('#n-email'), otherContact: '', contactStatus: '', activity: '', lastActivityAt: '', note: '', sources: ['Nhập tay'], status: 'potential', tags: [], cs: null,
        owner, ownerSince: owner ? S.today : '', ownerNote: owner ? 'Thêm mới' : '', lastContactAt: '', lastContactBy: '', touchN: 0, nextFollowupAt: '', snoozeUntil: '', stats: null, createdAt: S.today };
      await S.store.saveCustomer(c.id, c, true); A.toast('Đã thêm ' + name); setTimeout(() => A.openCustomer(c.id), 300);
    } }]);
  }

  // ================= ngan chi tiet =================
  let curId = null, editing = false, ch = 'call';
  A.drawerOpen = () => !!curId;
  A.closeDrawer = () => { curId = null; editing = false; $('#drawer-root').innerHTML = ''; };
  A.openCustomer = (id) => { curId = id; editing = false; ch = 'call'; drawer(); };
  A.refreshDrawer = () => {
    if (!curId) return; if (!S.customers.has(curId)) return A.closeDrawer();
    const a = document.activeElement;
    if (editing || (a && a.closest && a.closest('.drawer') && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) return;
    drawer();
  };

  const kv = (k, v) => '<span class="k">' + k + '</span><div>' + (v || '<span class="d-na">—</span>') + '</div>';
  const ALCODE = { unassigned: 'Chưa gán', neglected: 'Lâu không tương tác', no_result: 'Không ra đơn', followup: 'Follow-up' };

  function drawer() {
    const r = S.byId.get(curId); if (!r) return;
    const c = r.c, canEdit = A.canEdit(c) && S.me.role !== 'viewer', admin = A.isAdmin(), lot = r.lot, st = c.stats;
    const info = editing ? editForm(c, admin) :
      '<div class="kv">' + kv('Người liên hệ', esc(c.pic)) + kv('SĐT', A.phoneLinks(c.phone)) + kv('Email', c.email ? c.email.split(/;\s*/).map((e) => '<a href="mailto:' + esc(e) + '">' + esc(e) + '</a>').join('<br>') : '') +
      kv('Liên hệ khác', '<span class="small" style="white-space:pre-wrap">' + esc(c.otherContact) + '</span>') + kv('Tên pháp lý', esc(c.legalName)) + kv('Tên gọi khác', A.chips(c.aliases, 8)) +
      kv('Tuyến chính', esc(c.region) + (c.regions && c.regions.length > 1 ? '<div class="csub">Còn: ' + esc(c.regions.filter((x) => x !== c.region).join(', ')) + '</div>' : '')) +
      kv('Điểm đến', A.chips(c.dests, 30) + (c.destRaw ? '<div class="csub">' + esc(c.destRaw) + '</div>' : '')) + kv('Line mạnh', A.chips(c.lines, 20, 'l') + (c.lineRaw ? '<div class="csub">' + esc(c.lineRaw) + '</div>' : '')) +
      kv('Loại / Hạng', esc(c.type) + ' · ' + esc(c.gradeNote || M.GRADES[c.grade] || '')) + kv('Trạng thái', esc(M.STATUSES[c.status] || '')) +
      kv('Hoạt động gần đây', '<span class="small" style="white-space:pre-wrap">' + esc(c.activity) + '</span>') + kv('Ghi chú', '<span style="white-space:pre-wrap">' + esc(c.note) + '</span>') +
      kv('Nguồn dữ liệu', '<span class="small">' + esc((c.sources || []).join(' · ')) + '</span>') + '</div>';
    const care = '<div class="mini"><div><span class="muted small">Người care</span><b style="font-size:15px">' + (c.owner ? esc(A.staffName(c.owner)) : '—') + '</b><span class="small muted">' + (c.owner ? 'từ ' + u.fmtDMY(c.ownerSince) : '') + '</span></div>' +
      '<div><span class="muted small">Tương tác gần nhất</span><b style="font-size:15px">' + (r.touch ? u.ago(r.dTouch) : '—') + '</b><span class="small muted">' + (r.touch ? u.fmtDMY(r.touch) + (c.lastContactAt ? '' : ' (file Excel)') : '') + '</span></div>' +
      '<div><span class="muted small">Số lần (người care hiện tại)</span><b>' + (c.touchN || 0) + '</b></div><div><span class="muted small">Follow-up</span><b style="font-size:15px">' + (c.nextFollowupAt ? u.fmtDMY(c.nextFollowupAt) : '—') + '</b></div></div>' +
      (r.al.items.length ? '<div style="margin-top:8px">' + r.al.items.map((i) => '<div class="small"><span class="al ' + (i.code === 'neglected' && r.al.transfer ? 'transfer' : i.code) + '">' + ALCODE[i.code] + '</span> ' + esc(i.text) + '</div>').join('') + '</div>' : '') +
      (c.ownerNote ? '<div class="csub" style="margin-top:6px">' + esc(c.ownerNote) + '</div>' : '') +
      (admin ? '<div style="margin-top:8px"><button class="btn small primary" data-act="dTransfer">' + (c.owner ? 'Chuyển người care…' : 'Gán người care…') + '</button> ' + (r.al.items.some((i) => i.code !== 'followup') ? '<button class="btn small" data-act="dSnooze">Tạm hoãn cảnh báo ' + S.settings.snoozeDays + ' ngày</button>' : '') + (c.snoozeUntil && c.snoozeUntil >= S.today ? ' <span class="muted small">đang hoãn đến ' + u.fmtDMY(c.snoozeUntil) + '</span>' : '') + '</div>' : '');
    const lots = st && st.tracked ? '<div class="mini"><div><span class="muted small">Tổng lô</span><b>' + lot.lots + '</b></div><div><span class="muted small">Lô 90 ngày</span><b>' + lot.n90 + '</b></div>' +
      '<div><span class="muted small">Lô gần nhất</span><b style="font-size:15px">' + (lot.last ? u.fmtDMY(lot.last) : '—') + '</b></div><div><span class="muted small">Lô sắp tới</span><b style="font-size:15px">' + (lot.next ? u.fmtDMY(lot.next) : '—') + '</b></div></div>' +
      '<div class="small" style="margin-top:8px">CW tổng: <b>' + (st.cw || 0).toLocaleString('vi-VN') + ' kg</b></div>' +
      '<div style="margin-top:4px">' + Object.entries(st.dests || {}).sort((a, b) => b[1] - a[1]).map(([d, n]) => '<span class="chip">' + esc(d) + ' ×' + n + '</span>').join('') + Object.entries(st.lines || {}).sort((a, b) => b[1] - a[1]).map(([d, n]) => '<span class="chip l">' + esc(d) + ' ×' + n + '</span>').join('') + '</div>'
      : '<p class="muted small">Chưa theo dõi lô: khách này không có trên Booking Plan.' + (c.cs && c.cs.bookings2026 ? ' (File CRM cũ ghi ' + esc(c.cs.bookings2026) + ' booking 2026.)' : '') + '</p>';
    const form = canEdit ? '<div class="form"><div class="chbtn" id="ch-btns">' + Object.keys(M.CHANNELS).map((k) => '<button data-act="chPick" data-k="' + k + '" class="' + (k === ch ? 'on' : '') + '">' + M.CHANNELS[k] + '</button>').join('') + '</div>' +
      '<div class="frow"><label>Ngày</label><input type="date" id="i-at" value="' + S.today + '" max="' + S.today + '"><label style="min-width:50px">Kết quả</label><select id="i-out">' + kvo(M.OUTCOMES, 'none') + '</select></div>' +
      '<textarea id="i-note" rows="3" placeholder="Nội dung trao đổi (bắt buộc): khách nói gì, đã báo giá bao nhiêu, hẹn gì…"></textarea>' +
      '<div class="frow"><label>Hẹn lại</label><input type="date" id="i-next" min="' + S.today + '"> ' + [3, 7, 14, 30].map((n) => '<button class="btn small" data-act="nextIn" data-n="' + n + '">+' + n + ' ngày</button>').join('') + '</div>' +
      '<div class="right"><button class="btn primary" data-act="logIt">Ghi nhận tương tác</button></div></div>'
      : '<p class="muted small">' + (S.me.role === 'viewer' ? 'Tài khoản chỉ xem.' : 'Chỉ người care hiện tại hoặc admin ghi được tương tác. Liên hệ admin nếu cần nhận khách này.') + '</p>';
    const editBtn = canEdit && !editing ? '<button class="btn small" style="margin-left:auto" data-act="dEdit">✎ Sửa thông tin</button><button class="x" data-act="closeDrawer">×</button>' : '<button class="x" style="margin-left:auto" data-act="closeDrawer">×</button>';
    $('#drawer-root').innerHTML = '<div class="ov" data-act="closeDrawer"></div><aside class="drawer"><div class="dh"><div><h2>' + esc(c.name) + ' ' + A.gradeBadge(c.grade) + '</h2><div class="csub">' + esc(c.type || '') + (c.region ? ' · ' + esc(c.region) : '') + ' · ' + esc(M.STATUSES[c.status] || '') + '</div></div>' + editBtn + '</div>' +
      '<div class="db"><div class="sec"><h4>Người care & tương tác</h4>' + care + '</div><div class="sec"><h4>Số lô (Booking Plan)</h4>' + lots + '</div>' +
      '<div class="sec"><h4>Thông tin khách</h4>' + info + '</div><div class="sec"><h4>Ghi nhận tương tác mới</h4>' + form + '</div><div class="sec"><h4>Lịch sử tương tác & chuyển người care</h4><div id="d-tl" class="tl"><span class="muted small">Đang tải…</span></div></div></div></aside>';
    loadTimeline(c.id);
  }

  async function loadTimeline(id) {
    let ints = [], trs = [];
    try { [ints, trs] = await Promise.all([S.store.loadInteractions(id), S.store.loadTransfers(id)]); }
    catch (e) { const t = $('#d-tl'); if (t) t.innerHTML = '<span class="d-bad">Không tải được lịch sử: ' + esc(e.code || e.message) + '</span>'; return; }
    if (id !== curId) return; const t = $('#d-tl'); if (!t) return;
    const items = ints.map((i) => ({ at: i.at, k: 'i', i })).concat(trs.map((x) => ({ at: x.at, k: 't', i: x }))).sort((a, b) => (b.at > a.at ? 1 : b.at < a.at ? -1 : 0));
    t.innerHTML = items.length ? items.map((x) => x.k === 'i'
      ? '<div class="it' + (x.i.outcome === 'booked' ? ' bk' : '') + '"><b>' + esc(M.CHANNELS[x.i.channel] || x.i.channel) + '</b> · ' + esc(M.OUTCOMES[x.i.outcome] || '') + ' <span class="m">— ' + esc(A.staffName(x.i.by)) + ', ' + u.fmtDMY(x.i.at) + '</span><div style="white-space:pre-wrap">' + esc(x.i.note) + '</div>' + (x.i.nextFollowup ? '<div class="m">Hẹn lại: ' + u.fmtDMY(x.i.nextFollowup) + '</div>' : '') + '</div>'
      : '<div class="it tr"><b>Chuyển người care:</b> ' + esc(x.i.from ? A.staffName(x.i.from) : '(chưa gán)') + ' → ' + esc(x.i.to ? A.staffName(x.i.to) : '(bỏ gán)') + ' <span class="m">— ' + u.fmtDMY(x.i.at) + ', bởi ' + esc(A.staffName(x.i.by)) + '</span>' + (x.i.reason ? '<div>' + esc(x.i.reason) + '</div>' : '') + '</div>').join('')
      : '<span class="muted small">Chưa có tương tác nào được ghi nhận.</span>';
  }

  function editForm(c, admin) {
    const f = (id, label, val, area) => '<span class="k">' + label + '</span>' + (area ? '<textarea id="' + id + '" rows="3">' + esc(val) + '</textarea>' : '<input type="text" id="' + id + '" value="' + esc(val) + '">');
    return '<div class="kv">' + (admin ? f('e-name', 'Tên công ty', c.name) : '') + f('e-pic', 'Người liên hệ', c.pic) + f('e-phone', 'SĐT', c.phone) + f('e-email', 'Email', c.email) + f('e-other', 'Liên hệ khác', c.otherContact, 1) +
      f('e-region', 'Tuyến chính', c.region) + f('e-dests', 'Điểm đến', (c.dests || []).join(', ')) + f('e-lines', 'Line mạnh', (c.lines || []).join(', ')) +
      '<span class="k">Trạng thái</span><select id="e-status">' + kvo(M.STATUSES, c.status) + '</select>' +
      (admin ? '<span class="k">Hạng</span><select id="e-grade">' + kvo(M.GRADES, c.grade) + '</select>' + f('e-bp', 'Tên trên Booking Plan', (c.bpAliases || []).join(', ')) : '') +
      f('e-tags', 'Nhãn', (c.tags || []).join(', ')) + f('e-note', 'Ghi chú', c.note, 1) + '</div><div class="right" style="margin-top:8px"><button class="btn" data-act="dCancel">Hủy</button> <button class="btn primary" data-act="dSave">Lưu</button></div>';
  }

  Object.assign(A.act, {
    dEdit: () => { editing = true; drawer(); }, dCancel: () => { editing = false; drawer(); },
    chPick: (el) => { ch = el.dataset.k; document.querySelectorAll('#ch-btns button').forEach((b) => b.classList.toggle('on', b.dataset.k === ch)); },
    nextIn: (el) => { $('#i-next').value = u.addDays(S.today, +el.dataset.n); },
    dSave: async () => {
      const c = S.customers.get(curId), admin = A.isAdmin(), v = (id) => $(id).value.trim(), list = (s) => u.splitList(s).map((x) => x.toUpperCase());
      const patch = { pic: v('#e-pic'), phone: v('#e-phone'), email: v('#e-email'), otherContact: v('#e-other'), region: v('#e-region'), dests: list(v('#e-dests')), lines: list(v('#e-lines')), status: v('#e-status'), tags: u.splitList(v('#e-tags')), note: v('#e-note') };
      if (admin) { patch.name = v('#e-name') || c.name; patch.grade = v('#e-grade'); patch.bpAliases = u.splitList(v('#e-bp')); }
      try { await S.store.saveCustomer(curId, patch); editing = false; A.toast('Đã lưu'); drawer(); } catch (e) { A.toast('Không lưu được: ' + (e.code || e.message), true); }
    },
    logIt: async () => {
      const c = S.customers.get(curId), note = $('#i-note').value.trim(); if (note.length < 3) return A.toast('Nhập nội dung trao đổi.', true);
      const at = $('#i-at').value || S.today; if (at > S.today) return A.toast('Ngày tương tác không được ở tương lai.', true);
      const next = $('#i-next').value; if (next && next < S.today) return A.toast('Ngày hẹn lại phải từ hôm nay trở đi.', true);
      const e = { customerId: c.id, customerName: c.name, at, by: S.me.key, channel: ch, outcome: $('#i-out').value, note, nextFollowup: next || '' };
      try { await S.store.logInteraction(e, M.logPatch(c, e)); A.toast('Đã ghi nhận'); } catch (err) { A.toast('Không ghi được: ' + (err.code || err.message), true); }
    },
    dTransfer: () => A.openTransfer([curId]),
    dSnooze: async () => { try { await S.store.saveCustomer(curId, { snoozeUntil: u.addDays(S.today, S.settings.snoozeDays) }); A.toast('Đã tạm hoãn cảnh báo'); } catch (e) { A.toast(e.code || e.message, true); } }
  });
})(globalThis);
