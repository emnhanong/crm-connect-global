/* Khoi dong: chon kho (Firebase hoac ban xem thu), dang nhap, vao ung dung. */
(function (g) {
  'use strict';
  const CRM = g.CRM, A = CRM.app, $ = A.$, esc = CRM.u.esc;
  const show = (id) => { ['loading', 'login', 'denied', 'setup'].forEach((s) => ($('#screen-' + s).hidden = s !== id)); $('#app').hidden = true; };
  const fmtT = (t) => (t ? new Date(t).toLocaleString('vi-VN') : '');

  async function main() {
    let store;
    if (g.CRM_PREVIEW) store = CRM.localStore(g.CRM_PREVIEW);
    else {
      const cfg = g.CRM_CONFIG;
      if (!cfg || !cfg.firebase || !cfg.firebase.apiKey) return show('setup');
      store = CRM.firebaseStore;
      try { await store.init(cfg); } catch (e) { $('#loading-text').textContent = 'Không kết nối được Firebase: ' + e.message; return; }
    }
    $('#btn-google').onclick = async () => { $('#login-err').textContent = ''; try { await store.signIn(); } catch (e) { $('#login-err').textContent = 'Đăng nhập lỗi: ' + (e.code || e.message); } };
    $('#btn-logout').onclick = $('#btn-logout2').onclick = () => store.signOut();
    let started = false, unwatch = null;
    const stopWatch = () => { if (unwatch) { try { unwatch(); } catch (e) { /* bo qua */ } unwatch = null; } };

    const begin = (user, who) => {
      if (started) return;
      started = true; stopWatch(); show('loading'); $('#loading-text').textContent = 'Đang tải dữ liệu khách hàng…';
      A.start(store, { email: user.email, name: who.name || user.name, role: who.role, key: who.key });
    };

    // Man hinh "chua duoc cap quyen": gui yeu cau cho admin, tu vao lai khi duoc duyet
    function denied(user) {
      $('#denied-email').textContent = user.email; show('denied');
      const box = $('#req-box'); stopWatch();
      if (!store.watchMyRequest) { box.innerHTML = '<p class="muted small">Vui lòng liên hệ admin để được thêm.</p>'; return; }
      box.innerHTML = '<p class="muted small">Đang kiểm tra yêu cầu…</p>';
      let had = false;
      const paint = (req) => {
        if (!req) {
          box.innerHTML = '<p class="small muted" style="margin-top:0">Gửi yêu cầu để admin xem và cấp quyền cho tài khoản này.</p><textarea id="req-msg" maxlength="480" placeholder="Lời nhắn cho admin (vd: Em là sale mới, phụ trách khách Mỹ)"></textarea><button id="btn-req" class="btn primary">Gửi yêu cầu cấp quyền</button><p id="req-err" class="err small"></p>';
          $('#btn-req').onclick = async () => {
            const b = $('#btn-req'); b.disabled = true; $('#req-err').textContent = '';
            try { await store.requestAccess($('#req-msg').value.trim()); } catch (e) { b.disabled = false; $('#req-err').textContent = 'Gửi không được: ' + (e.code || e.message); }
          };
        } else if (req.status === 'denied') {
          box.innerHTML = '<div class="st bad"><b>Yêu cầu đã bị từ chối.</b><br>Vui lòng liên hệ admin trực tiếp nếu cần được cấp quyền.</div>';
        } else {
          box.innerHTML = '<div class="st"><b>Đã gửi yêu cầu' + (req.requestedAt ? ' lúc ' + esc(fmtT(req.requestedAt)) : '') + '.</b><br>Đang chờ admin duyệt — khi được duyệt trang sẽ tự vào, không cần đăng nhập lại.</div><button id="btn-recheck" class="btn">Kiểm tra lại</button>';
          $('#btn-recheck').onclick = () => recheck(user);
        }
      };
      unwatch = store.watchMyRequest(async (req) => {
        if (!req && had) { if (await recheck(user)) return; }   // yeu cau bi xoa -> co the vua duoc duyet
        had = !!req; paint(req);
      }, (e) => { box.innerHTML = '<p class="err small">Không đọc được trạng thái yêu cầu: ' + esc(e.code || e.message) + '</p>'; });
    }
    async function recheck(user) {
      let who; try { who = await store.detectRole(); } catch (e) { return false; }
      if (who && who.role !== 'none') { begin(user, who); return true; }
      return false;
    }

    store.onAuth(async (user) => {
      if (!user) { started = false; stopWatch(); return show('login'); }
      if (started) return;
      show('loading'); $('#loading-text').textContent = 'Đang kiểm tra quyền…';
      let who; try { who = await store.detectRole(); } catch (e) { $('#loading-text').textContent = 'Lỗi kiểm tra quyền: ' + (e.code || e.message); return; }
      if (!who || who.role === 'none') return denied(user);
      begin(user, who);
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && A.S.shown && CRM.u.todayISO() !== A.S.today) { A.S.today = CRM.u.todayISO(); A.recompute(); A.render(); } });
  }
  main().catch((e) => { console.error(e); $('#loading-text').textContent = 'Lỗi khởi động: ' + e.message; });
})(globalThis);
