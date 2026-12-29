/* Luu tru + dang nhap: Firebase Auth (Google) + Firestore. Quyen do firestore.rules quyet dinh - code o day chi la giao dien. */
(function (g) {
  'use strict';
  const CRM = (g.CRM = g.CRM || {});
  const V = '10.14.1', CDN = 'https://www.gstatic.com/firebasejs/' + V + '/';
  let fb, app, auth, db, user = null;
  const isDenied = (e) => e && (e.code === 'permission-denied' || /permission|insufficient/i.test((e.code || '') + (e.message || '')));
  const norm = (s) => String(s || '').trim().toLowerCase();
  const clean = (o) => JSON.parse(JSON.stringify(o));
  const ms = (t) => (t && t.toMillis ? t.toMillis() : null);
  const reqOf = (d) => { const x = d.data(); return { email: d.id, name: x.name || d.id, message: x.message || '', status: x.status || 'pending', requestedAt: ms(x.requestedAt), decidedBy: x.decidedBy || '', decidedAt: ms(x.decidedAt) }; };

  CRM.firebaseStore = {
    async init(cfg) {
      const [A, Au, Fs] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')]);
      fb = Object.assign({}, A, Au, Fs); app = fb.initializeApp(cfg.firebase); auth = fb.getAuth(app); db = fb.getFirestore(app);
      try { await fb.setPersistence(auth, fb.browserLocalPersistence); } catch (e) { /* bo qua */ }
    },
    onAuth(cb) { fb.onAuthStateChanged(auth, (u) => { user = u ? { email: norm(u.email), name: u.displayName || u.email } : null; cb(user); }); },
    async signIn() {
      const p = new fb.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
      try { await fb.signInWithPopup(auth, p); }
      catch (e) {
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { await fb.signInWithRedirect(auth, p); return; }
        if (e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return;
        throw e;
      }
    },
    async signOut() { await fb.signOut(auth); },

    // admin (email nam trong rules, chua co the acl) | sale | viewer | none
    async detectRole() {
      try {
        const s = await fb.getDoc(fb.doc(db, 'acl', user.email));
        if (s.exists()) { const a = s.data(); const st = await fb.getDoc(fb.doc(db, 'staff', a.key)).catch(() => null); return { role: a.role, key: a.key, name: st && st.exists() ? st.data().name : a.key }; }
      } catch (e) { if (!isDenied(e)) throw e; }
      try { await fb.getDocs(fb.query(fb.collection(db, 'staff'), fb.limit(1))); return { role: 'admin', key: 'admin', name: user.name }; }
      catch (e) { if (isDenied(e)) return { role: 'none' }; throw e; }
    },

    subscribe(h, errCb, sinceISO) {
      const un = [], err = (e) => errCb && errCb(e);
      un.push(fb.onSnapshot(fb.collection(db, 'customers'), (s) => { const m = new Map(); s.forEach((d) => { const x = d.data(); delete x.updatedAt; m.set(d.id, Object.assign({ id: d.id }, x)); }); h.customers(m); }, err));
      un.push(fb.onSnapshot(fb.collection(db, 'staff'), (s) => { const a = []; s.forEach((d) => a.push(Object.assign({ key: d.id }, d.data()))); h.staff(a.sort((x, y) => (x.name || '').localeCompare(y.name || ''))); }, err));
      un.push(fb.onSnapshot(fb.doc(db, 'settings', 'config'), (s) => h.settings(s.exists() ? s.data() : {}), err));
      un.push(fb.onSnapshot(fb.query(fb.collection(db, 'interactions'), fb.where('at', '>=', sinceISO)), (s) => { const a = []; s.forEach((d) => a.push(Object.assign({ id: d.id }, d.data(), { createdAt: undefined }))); h.interactions(a); }, err));
      // chi admin moi doc duoc toan bo yeu cau cap quyen
      if (h.requests) un.push(fb.onSnapshot(fb.collection(db, 'accessRequests'), (s) => { const a = []; s.forEach((d) => a.push(reqOf(d))); h.requests(a.sort((x, y) => (x.requestedAt || 0) - (y.requestedAt || 0))); }, err));
      return () => un.forEach((f) => f());
    },

    // ---- yeu cau cap quyen (nguoi chua co quyen) ----
    async myAccessRequest() { const s = await fb.getDoc(fb.doc(db, 'accessRequests', user.email)); return s.exists() ? reqOf(s) : null; },
    watchMyRequest(cb, errCb) { return fb.onSnapshot(fb.doc(db, 'accessRequests', user.email), (s) => cb(s.exists() ? reqOf(s) : null), (e) => errCb && errCb(e)); },
    async requestAccess(message) {
      const d = { email: user.email, name: user.name, status: 'pending', requestedAt: fb.serverTimestamp() };
      if (message) d.message = String(message).slice(0, 480);
      await fb.setDoc(fb.doc(db, 'accessRequests', user.email), d);
    },
    async denyRequest(email) { await fb.updateDoc(fb.doc(db, 'accessRequests', norm(email)), { status: 'denied', decidedBy: user.email, decidedAt: fb.serverTimestamp() }); },
    async deleteRequest(email) { await fb.deleteDoc(fb.doc(db, 'accessRequests', norm(email))); },

    async saveCustomer(id, patch, isNew) {
      const ref = fb.doc(db, 'customers', id), d = Object.assign(clean(patch), { updatedAt: fb.serverTimestamp(), updatedBy: user.email });
      if (isNew) await fb.setDoc(ref, d); else await fb.updateDoc(ref, d);
    },
    async logInteraction(entry, patch) {
      const b = fb.writeBatch(db);
      b.set(fb.doc(fb.collection(db, 'interactions')), Object.assign(clean(entry), { byEmail: user.email, createdAt: fb.serverTimestamp() }));
      b.update(fb.doc(db, 'customers', entry.customerId), Object.assign(clean(patch), { updatedAt: fb.serverTimestamp(), updatedBy: user.email }));
      await b.commit();
    },
    // items: [{id, patch, rec}] - moi muc: doi owner + 1 dong lich su chuyen
    async transfer(items) {
      for (let i = 0; i < items.length; i += 200) {
        const b = fb.writeBatch(db);
        for (const it of items.slice(i, i + 200)) {
          b.update(fb.doc(db, 'customers', it.id), Object.assign(clean(it.patch), { updatedAt: fb.serverTimestamp(), updatedBy: user.email }));
          if (it.rec) b.set(fb.doc(fb.collection(db, 'transfers')), Object.assign(clean(it.rec), { byEmail: user.email, createdAt: fb.serverTimestamp() }));
        }
        await b.commit();
      }
    },
    async importBatch(adds, updates, onProgress) {
      const ops = adds.map((c) => ({ id: c.id, data: c, isNew: true })).concat(updates.map((x) => ({ id: x.id, data: x.patch })));
      for (let i = 0; i < ops.length; i += 400) {
        const b = fb.writeBatch(db);
        for (const o of ops.slice(i, i + 400)) {
          const d = Object.assign(clean(o.data), { updatedAt: fb.serverTimestamp(), updatedBy: user.email });
          if (o.isNew) b.set(fb.doc(db, 'customers', o.id), d); else b.update(fb.doc(db, 'customers', o.id), d);
        }
        await b.commit(); if (onProgress) onProgress(Math.min(i + 400, ops.length), ops.length);
      }
    },
    async saveSettings(s) { await fb.setDoc(fb.doc(db, 'settings', 'config'), Object.assign(clean(s), { updatedBy: user.email, updatedAt: fb.serverTimestamp() })); },
    // member: {key,name,email,role,active}; ghi dong thoi staff/{key} va acl/{email}
    async saveStaff(member, oldEmail) {
      const b = fb.writeBatch(db), email = norm(member.email);
      b.set(fb.doc(db, 'staff', member.key), { name: member.name, email, role: member.role, active: member.active !== false });
      if (oldEmail && norm(oldEmail) !== email) b.delete(fb.doc(db, 'acl', norm(oldEmail)));
      if (email && member.active !== false) { b.set(fb.doc(db, 'acl', email), { key: member.key, role: member.role }); b.delete(fb.doc(db, 'accessRequests', email)); } // cap quyen = xoa yeu cau dang cho (neu co)
      else if (email) b.delete(fb.doc(db, 'acl', email));
      await b.commit();
    },
    async loadInteractions(customerId) {
      const s = await fb.getDocs(fb.query(fb.collection(db, 'interactions'), fb.where('customerId', '==', customerId)));
      const a = []; s.forEach((d) => a.push(Object.assign({ id: d.id }, d.data(), { createdAt: ms(d.data().createdAt) })));
      return a.sort((x, y) => (y.at + (y.createdAt || 0)).toString().localeCompare((x.at + (x.createdAt || 0)).toString()));
    },
    async loadTransfers(customerId, count) {
      const parts = [fb.collection(db, 'transfers')]; if (customerId) parts.push(fb.where('customerId', '==', customerId));
      const s = await fb.getDocs(fb.query.apply(null, parts)); const a = [];
      s.forEach((d) => a.push(Object.assign({ id: d.id }, d.data(), { createdAt: ms(d.data().createdAt) })));
      a.sort((x, y) => (y.at + (y.createdAt || 0)).toString().localeCompare((x.at + (x.createdAt || 0)).toString()));
      return count ? a.slice(0, count) : a;
    },
    async exportAll() {
      const out = {};
      for (const n of ['customers', 'staff', 'interactions', 'transfers', 'settings']) { const s = await fb.getDocs(fb.collection(db, n)); out[n] = []; s.forEach((d) => out[n].push(Object.assign({ id: d.id }, JSON.parse(JSON.stringify(d.data(), (k, v) => (v && v.toMillis ? v.toMillis() : v)))))); }
      return out;
    }
  };
  if (typeof module !== 'undefined') module.exports = CRM;
})(globalThis);
