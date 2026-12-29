/* Khoi dong: chon kho (Firebase hoac ban xem thu), dang nhap, vao ung dung. */
(function (g) {
  'use strict';
  const CRM = g.CRM, A = CRM.app, $ = A.$;
  const show = (id) => { ['loading', 'login', 'denied', 'setup'].forEach((s) => ($('#screen-' + s).hidden = s !== id)); $('#app').hidden = true; };
  const done = () => { ['loading', 'login', 'denied', 'setup'].forEach((s) => ($('#screen-' + s).hidden = true)); };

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
    let started = false;
    store.onAuth(async (user) => {
      if (!user) { started = false; return show('login'); }
      if (started) return;
      show('loading'); $('#loading-text').textContent = 'Đang kiểm tra quyền…';
      let who; try { who = await store.detectRole(); } catch (e) { $('#loading-text').textContent = 'Lỗi kiểm tra quyền: ' + (e.code || e.message); return; }
      if (!who || who.role === 'none') { $('#denied-email').textContent = user.email; return show('denied'); }
      started = true; $('#loading-text').textContent = 'Đang tải dữ liệu khách hàng…';
      A.start(store, { email: user.email, name: who.name || user.name, role: who.role, key: who.key });
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && A.S.shown && CRM.u.todayISO() !== A.S.today) { A.S.today = CRM.u.todayISO(); A.recompute(); A.render(); } });
  }
  main().catch((e) => { console.error(e); $('#loading-text').textContent = 'Lỗi khởi động: ' + e.message; });
})(globalThis);
