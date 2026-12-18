/*
 * AMK SkillHub · аккаунт на Supabase для всех страниц.
 *
 * - Подгружает js/supabase-config.js и supabase-js (только если проект настроен).
 * - В шапке вместо «Войти / Регистрация» показывает имя и «Выйти».
 * - Передаёт пользователя старому слою страниц (EduSpace, localStorage eduspace_active_session_v3).
 * - Синхронизирует прогресс уроков: localStorage ⇄ таблица public.lesson_progress.
 *   Прочитанная глава и оценка не теряются: при слиянии берётся «прочитано» из любой
 *   стороны и лучшая оценка.
 *
 * API: window.AMKCloud = { ready: Promise, client(), user(), profile(), isTeacher(), signOut(), syncProgress(), refreshProfile() }
 */
(() => {
  'use strict';
  if (window.AMKCloud) return;

  const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  const READ_KEY = 'skillhub.academy.completed.v1';
  const GRADES_KEY = 'amk_practicum_grades_v1';
  const SESSION_KEY = 'eduspace_active_session_v3';
  const SYNCED_KEY = 'amk_cloud_synced_v1'; // снимок того, что уже лежит в облаке
  const SPECS = ['it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic'];

  let client = null;
  let currentUser = null;
  let currentProfile = null;
  let syncing = null;

  const scriptBase = (() => {
    const s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/amk-cloud\.js.*$/, '') : 'js/';
  })();

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.async = true;
      el.onload = resolve;
      el.onerror = () => reject(new Error('load ' + src));
      document.head.appendChild(el);
    });
  }

  function readJson(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; } catch { return fallback; }
  }
  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  async function init() {
    if (!window.AMK_SUPABASE) {
      try { await loadScript(scriptBase + 'supabase-config.js?v=2'); } catch { return null; }
    }
    const cfg = window.AMK_SUPABASE || {};
    if (!cfg.url || !cfg.anonKey) return null;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      try { await loadScript(SUPABASE_CDN); } catch { return null; }
    }
    // На странице входа клиент уже создан — берём его, чтобы не было двух слушателей сессии
    client = (window.AMKAuth && window.AMKAuth.client) || window.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
    const { data: { session } } = await client.auth.getSession();
    await applySession(session);
    client.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') applySession(s);
    });
    return client;
  }

  async function applySession(session) {
    const user = session ? session.user : null;
    if ((user && user.id) === (currentUser && currentUser.id)) return;
    currentUser = user;
    currentProfile = null;
    if (user) {
      try {
        const { data } = await client.from('profiles').select('*').eq('id', user.id).maybeSingle();
        currentProfile = data || null;
      } catch {}
      bridgeLegacyUser();
      renderHeader();
      syncProgress();
    } else {
      clearLegacyUser();
      renderHeader();
    }
    document.dispatchEvent(new CustomEvent('amk:auth', { detail: { user: currentUser, profile: currentProfile } }));
  }

  async function refreshProfile() {
    if (!client || !currentUser) return null;
    try {
      const { data } = await client.from('profiles').select('*').eq('id', currentUser.id).maybeSingle();
      currentProfile = data || currentProfile;
    } catch {}
    bridgeLegacyUser();
    renderHeader();
    return currentProfile;
  }

  /* ---------- шапка ---------- */
  function displayName() {
    const p = currentProfile;
    if (p && p.first_name && p.first_name !== '—') return p.first_name;
    return (currentUser && currentUser.email || '').split('@')[0];
  }

  // Преподаватель (или админ): видит «Мои классы» и журнал проверок своих студентов.
  // Доступ к данным всё равно решает сервер (RLS по членству в пространстве).
  function isTeacher() {
    return !!(currentProfile && (currentProfile.role === 'teacher' || currentProfile.role === 'admin'));
  }

  function renderHeader() {
    document.querySelectorAll('.topbar-auth').forEach((box) => {
      if (!box.dataset.amkGuest) box.dataset.amkGuest = box.innerHTML;
      if (!currentUser) {
        box.innerHTML = box.dataset.amkGuest;
        return;
      }
      const name = displayName().replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      box.innerHTML = `<a class="topbar-auth-btn topbar-auth-login" href="auth.html" title="Мой аккаунт">${name}</a>` +
        `<button type="button" class="topbar-auth-btn topbar-auth-register" data-amk-logout>Выйти</button>`;
      if (isTeacher()) box.insertAdjacentHTML('afterbegin', '<a class="topbar-auth-btn topbar-auth-login" href="teach.html" title="Группы, коды вступления и журнал проверок ИИ">Мои классы</a>');
      box.querySelector('[data-amk-logout]').addEventListener('click', () => signOut());
    });
    // Мобильное меню (theme.js) копирует ссылки шапки при запуске — обновляем и его
    document.querySelectorAll('.amk-mobile-auth-row').forEach((row) => {
      if (!row.dataset.amkGuest) row.dataset.amkGuest = row.innerHTML;
      if (!currentUser) { row.innerHTML = row.dataset.amkGuest; return; }
      row.innerHTML = '<a class="amk-mobile-auth-login" href="auth.html"></a><a class="amk-mobile-auth-register" href="#" data-amk-logout>Выйти</a>';
      row.firstChild.textContent = displayName();
      row.querySelector('[data-amk-logout]').addEventListener('click', (e) => { e.preventDefault(); signOut(); });
    });
  }

  /* ---------- старый слой страниц ---------- */
  function bridgeLegacyUser() {
    if (!currentUser) return;
    const p = currentProfile || {};
    const full = [p.last_name, p.first_name, p.middle_name].filter((x) => x && x !== '—').join(' ') || displayName();
    const legacy = {
      id: currentUser.id,
      email: currentUser.email,
      full_name: full,
      first_name: p.first_name || displayName(),
      last_name: p.last_name || '',
      role: p.role === 'admin' ? 'admin' : 'student', // старые страницы знают только студента
      specialty_slug: p.specialty_slug || 'it',
      group_name: p.group_name || '',
      student_number: p.student_number || '',
      email_verified: !!currentUser.email_confirmed_at,
      created_at: p.created_at || currentUser.created_at,
      auth_provider: 'supabase'
    };
    if (window.EduSpace && typeof window.EduSpace.setActiveUser === 'function') {
      try { window.EduSpace.setActiveUser(legacy); return; } catch {}
    }
    writeJson(SESSION_KEY, legacy);
  }

  function clearLegacyUser() {
    const cur = readJson(SESSION_KEY, null);
    if (cur && cur.auth_provider === 'supabase') {
      try { localStorage.removeItem(SESSION_KEY); } catch {}
    }
  }

  async function signOut() {
    if (client) await client.auth.signOut();
    try { localStorage.removeItem(SYNCED_KEY); } catch {}
    location.href = 'index.html';
  }

  /* ---------- прогресс уроков ---------- */
  function localRows() {
    const rows = {};
    const get = (spec, num) => {
      const k = `${spec}:${num}`;
      return rows[k] || (rows[k] = { specialty: spec, lesson: Number(num), chapter_read: false });
    };
    readJson(READ_KEY, []).forEach((k) => {
      const [spec, num] = String(k).split(':');
      if (SPECS.includes(spec) && Number(num) > 0) get(spec, num).chapter_read = true;
    });
    readJson(GRADES_KEY, []).forEach((g) => {
      if (!g || !SPECS.includes(g.specialty) || !(Number(g.lesson_num) > 0)) return;
      const r = get(g.specialty, g.lesson_num);
      r.grade_5 = Number(g.grade_5) || null;
      r.score_100 = g.score_100 == null ? null : Number(g.score_100);
      r.title = g.title ? String(g.title).slice(0, 200) : null;
      r.elapsed_seconds = g.elapsed_seconds == null ? null : Math.min(86400, Number(g.elapsed_seconds) || 0);
      r.feedback = g.feedback ? String(g.feedback).slice(0, 4000) : null;
      r.answer_text = g.answer_text ? String(g.answer_text).slice(0, 20000) : null;
      r.ai_report = g.ai_report && typeof g.ai_report === 'object' ? g.ai_report : null;
      r.local_updated = g.updated_at || null;
    });
    return rows;
  }

  function rowSig(r) {
    return [r.chapter_read ? 1 : 0, r.grade_5 || 0, r.score_100 == null ? '' : r.score_100, r.answer_text ? r.answer_text.length : 0, r.ai_report ? 1 : 0].join('|');
  }

  // Облачные строки → localStorage (ничего не теряем: «прочитано» из любой стороны, лучшая оценка)
  function mergeIntoLocal(cloud) {
    const read = new Set(readJson(READ_KEY, []));
    const grades = readJson(GRADES_KEY, []);
    let changed = false;
    cloud.forEach((c) => {
      const k = `${c.specialty}:${c.lesson}`;
      if (c.chapter_read && !read.has(k)) { read.add(k); changed = true; }
      if (c.grade_5) {
        const i = grades.findIndex((g) => g && g.id === k);
        const mine = i >= 0 ? grades[i] : null;
        if (!mine || Number(mine.grade_5 || 0) < c.grade_5) {
          const rec = {
            id: k, specialty: c.specialty, lesson_num: c.lesson,
            title: c.title || (mine && mine.title) || `Урок ${c.lesson}`,
            grade_5: c.grade_5, score_100: c.score_100 == null ? 0 : c.score_100,
            elapsed_seconds: c.elapsed_seconds || 0, feedback: c.feedback || '',
            updated_at: c.updated_at
          };
          if (c.answer_text) rec.answer_text = c.answer_text;
          if (c.ai_report) rec.ai_report = c.ai_report;
          if (i >= 0) grades[i] = rec; else grades.push(rec);
          changed = true;
        }
      }
    });
    if (changed) {
      writeJson(READ_KEY, Array.from(read));
      writeJson(GRADES_KEY, grades);
    }
    return changed;
  }

  let workCols = true;
  async function doSync() {
    if (!client || !currentUser) return { ok: false, reason: 'signed-out' };
    const BASE_COLS = 'specialty, lesson, chapter_read, grade_5, score_100, title, elapsed_seconds, feedback, updated_at';
    let { data: cloud, error } = await client.from('lesson_progress')
      .select(workCols ? BASE_COLS + ', answer_text, ai_report' : BASE_COLS)
      .eq('user_id', currentUser.id);
    // База ещё без колонок answer_text / ai_report (не перезапущен schema.sql) — работаем по-старому
    if (error && workCols && /answer_text|ai_report/.test(error.message || '')) {
      workCols = false;
      ({ data: cloud, error } = await client.from('lesson_progress').select(BASE_COLS).eq('user_id', currentUser.id));
    }
    if (error) return { ok: false, reason: error.message };

    const pulled = mergeIntoLocal(cloud || []);
    const cloudMap = {};
    (cloud || []).forEach((c) => { cloudMap[`${c.specialty}:${c.lesson}`] = c; });

    // Отправляем только то, что в облаке хуже или отсутствует
    const upserts = [];
    const local = localRows();
    Object.keys(local).forEach((k) => {
      const l = local[k], c = cloudMap[k];
      const sameGrade = c && l.grade_5 && l.grade_5 === c.grade_5;
      // Та же оценка, но в облаке ещё нет ответа/разбора (или ответ переписан) — тоже отправляем
      const newerWork = sameGrade && ((l.answer_text && l.answer_text !== c.answer_text) || (l.ai_report && !c.ai_report));
      const better = !c || (l.chapter_read && !c.chapter_read) || ((l.grade_5 || 0) > (c.grade_5 || 0)) || newerWork;
      if (!better) return;
      upserts.push({
        user_id: currentUser.id,
        specialty: l.specialty,
        lesson: l.lesson,
        chapter_read: l.chapter_read || !!(c && c.chapter_read),
        grade_5: Math.max(l.grade_5 || 0, (c && c.grade_5) || 0) || null,
        score_100: (l.grade_5 || 0) >= ((c && c.grade_5) || 0) ? (l.score_100 ?? null) : c.score_100,
        title: l.title || (c && c.title) || null,
        elapsed_seconds: l.elapsed_seconds ?? (c && c.elapsed_seconds) ?? null,
        feedback: (l.grade_5 || 0) >= ((c && c.grade_5) || 0) ? (l.feedback || null) : c.feedback,
        answer_text: (l.grade_5 || 0) >= ((c && c.grade_5) || 0) ? (l.answer_text || (c && c.answer_text) || null) : c.answer_text,
        ai_report: (l.grade_5 || 0) >= ((c && c.grade_5) || 0) ? (l.ai_report || (c && c.ai_report) || null) : c.ai_report
      });
    });
    if (upserts.length && !workCols) upserts.forEach((u) => { delete u.answer_text; delete u.ai_report; });
    if (upserts.length) {
      const { error: upErr } = await client.from('lesson_progress').upsert(upserts, { onConflict: 'user_id,specialty,lesson' });
      if (upErr) return { ok: false, reason: upErr.message };
    }
    const snap = {};
    Object.values(localRows()).forEach((r) => { snap[`${r.specialty}:${r.lesson}`] = rowSig(r); });
    writeJson(SYNCED_KEY, { user: currentUser.id, rows: snap, at: Date.now() });
    if (pulled) {
      document.dispatchEvent(new CustomEvent('amk:progress-pulled'));
      // Первый вход на этом устройстве: страница уже нарисована по старому localStorage — перерисуем один раз
      if (performance.now() < 8000 && /learn|tasks|lesson_player|student|profile/.test(location.pathname)) location.reload();
    }
    return { ok: true, pushed: upserts.length, pulled };
  }

  function syncProgress() {
    if (!syncing) syncing = doSync().catch((e) => ({ ok: false, reason: String(e && e.message || e) })).finally(() => { syncing = null; });
    return syncing;
  }

  // Есть ли локальные изменения после последней синхронизации
  function hasLocalChanges() {
    const snap = readJson(SYNCED_KEY, null);
    if (!snap || !currentUser || snap.user !== currentUser.id) return true;
    const rows = localRows();
    return Object.keys(rows).some((k) => snap.rows[k] !== rowSig(rows[k]));
  }

  function watchLocalChanges() {
    const tick = () => { if (currentUser && hasLocalChanges()) syncProgress(); };
    setInterval(tick, 20000);
    window.addEventListener('pagehide', tick);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') tick(); });
    window.addEventListener('storage', (e) => { if (e.key === READ_KEY || e.key === GRADES_KEY) tick(); });
    // Глава отмечена прочитанной — отправляем сразу
    const LP = window.LearningPath;
    if (LP && typeof LP.markChapterRead === 'function' && !LP.markChapterRead.amkWrapped) {
      const orig = LP.markChapterRead;
      LP.markChapterRead = function () { const r = orig.apply(this, arguments); setTimeout(tick, 300); return r; };
      LP.markChapterRead.amkWrapped = true;
    }
  }

  const ready = new Promise((resolve) => {
    const start = () => init().then(resolve, () => resolve(null)).finally(watchLocalChanges);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  });

  window.AMKCloud = {
    ready,
    client: () => client,
    user: () => currentUser,
    profile: () => currentProfile,
    isTeacher,
    refreshProfile,
    isReviewer: isTeacher, // старое имя
    signOut,
    syncProgress
  };
})();
