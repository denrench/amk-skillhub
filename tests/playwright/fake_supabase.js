/* Поддельный Supabase для тестов Playwright (подключается через add_init_script).
   Данные лежат в localStorage['__fakedb'], чтобы переживать перезагрузку страницы.
   Вход: localStorage['__fake_user'] = '{"id":"u1","email":"s@test"}' до загрузки страницы. */
(function () {
  const DB_KEY = '__fakedb';
  const load = () => { try { return JSON.parse(localStorage.getItem(DB_KEY) || '{}'); } catch (e) { return {}; } };
  const save = (db) => localStorage.setItem(DB_KEY, JSON.stringify(db));
  const user = (() => { try { return JSON.parse(localStorage.getItem('__fake_user') || 'null'); } catch (e) { return null; } })();
  window.__fakeCalls = [];
  window.__fakeFunctions = window.__fakeFunctions || {};

  function query(table) {
    const st = { table, filters: [], ins: [], op: 'select', rows: null, opts: null, single: false };
    const exec = () => {
      const db = load();
      const all = db[table] || [];
      window.__fakeCalls.push({ table, op: st.op, n: st.rows ? st.rows.length : 0 });
      if (st.op === 'upsert') {
        const keys = (st.opts && st.opts.onConflict ? st.opts.onConflict : 'id').split(',').map(s => s.trim());
        st.rows.forEach((r) => {
          const i = all.findIndex(x => keys.every(k => x[k] === r[k]));
          const row = Object.assign({}, i >= 0 ? all[i] : {}, r, { updated_at: new Date().toISOString() });
          if (i >= 0) all[i] = row; else all.push(row);
        });
        db[table] = all; save(db);
        return { data: st.rows, error: null };
      }
      let out = all.filter(x => st.filters.every(([k, v]) => x[k] === v) && st.ins.every(([k, vals]) => vals.includes(x[k])));
      if ((window.__fakeFail || JSON.parse(localStorage.getItem('__fake_fail') || '[]')).includes(table)) return { data: null, error: { message: 'fake failure' } };
      if (st.single) return { data: out[0] || null, error: null };
      return { data: out, error: null };
    };
    const api = {
      select() { return api; },
      eq(k, v) { st.filters.push([k, v]); return api; },
      in(k, vals) { st.ins.push([k, vals]); return api; }, order() { return api; }, limit() { return api; }, not() { return api; },
      maybeSingle() { st.single = true; return api; },
      single() { st.single = true; return api; },
      upsert(rows, opts) { st.op = 'upsert'; st.rows = Array.isArray(rows) ? rows : [rows]; st.opts = opts; return api; },
      insert(rows) { st.op = 'upsert'; st.rows = Array.isArray(rows) ? rows : [rows]; return api; },
      then(res, rej) { return Promise.resolve().then(exec).then(res, rej); }
    };
    return api;
  }

  const listeners = [];
  // Смена пользователя без перезагрузки, как событие настоящего supabase-js
  window.__fakeAuth = (u) => {
    if (u) localStorage.setItem('__fake_user', JSON.stringify(u)); else localStorage.removeItem('__fake_user');
    return Promise.all(listeners.map((cb) => cb(u ? 'SIGNED_IN' : 'SIGNED_OUT', u ? { user: u } : null)));
  };
  const session = user ? { user, access_token: 'fake-jwt' } : null;
  const client = {
    auth: {
      getSession: async () => ({ data: { session } }),
      getUser: async () => ({ data: { user } }),
      onAuthStateChange: (cb) => (listeners.push(cb), { data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => { await window.__fakeAuth(null); return { error: null }; }
    },
    from: query,
    rpc: async () => ({ data: null, error: null }),
    functions: {
      invoke: async (name, opts) => {
        window.__fakeCalls.push({ fn: name, body: opts && opts.body });
        const h = window.__fakeFunctions[name];
        if (!h) return { data: null, error: { message: 'Function not found', context: { status: 404 } } };
        try { return { data: await h(opts && opts.body), error: null }; }
        catch (e) { return { data: null, error: { message: String(e.message || e) } }; }
      }
    }
  };
  window.AMK_SUPABASE = { url: 'https://fake.supabase.co', anonKey: 'sb_publishable_fake' };
  window.supabase = { createClient: () => client };
})();
