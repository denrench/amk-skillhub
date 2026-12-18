/*
 * Аккаунты AMK SkillHub на Supabase Auth: регистрация, подтверждение почты,
 * вход, восстановление и смена пароля, карточка аккаунта.
 * Нужны: js/supabase-config.js (url + anonKey) и таблицы из supabase/schema.sql.
 */
(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));

  const SPECIALTIES = {
    it: 'Веб-дизайн',
    graphic_design: 'Графический дизайн',
    autoelectric: 'Автоэлектрика',
    hvac: 'Холодильное оборудование',
    automechanic: 'Автомеханика'
  };
  const ROLES = { student: 'Студент', reviewer: 'Проверяющий', admin: 'Администратор' };
  const TABS = ['login', 'register', 'reset'];
  const RESEND_COOLDOWN = 60;

  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const statusEl = $('#auth-status');
  let client = null;
  let pendingEmail = '';
  let resendTimer = 0;

  /* ---------- вывод ---------- */
  function tell(message, kind = '') {
    statusEl.textContent = message || '';
    statusEl.dataset.kind = kind;
    statusEl.hidden = !message;
  }

  function show(view) {
    $$('[data-view]').forEach(el => { el.hidden = el.dataset.view !== view; });
    $$('[data-tab]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.tab === view)));
    $('#auth-tabs').hidden = !TABS.includes(view);
    const first = $(`[data-view="${view}"] input:not([type=hidden]):not([disabled])`);
    if (first && document.activeElement && document.activeElement !== document.body) first.focus();
  }

  function busy(form, on) {
    form.setAttribute('aria-busy', String(on));
    $$('button, input, select', form).forEach(el => {
      if (on) { el.dataset.wasDisabled = String(el.disabled); el.disabled = true; }
      else if (el.dataset.wasDisabled !== undefined) { el.disabled = el.dataset.wasDisabled === 'true'; delete el.dataset.wasDisabled; }
    });
  }

  function russian(error) {
    const msg = String((error && (error.message || error.error_description)) || error || '');
    const rules = [
      [/invalid login credentials/i, 'Неверная почта или пароль.'],
      [/email not confirmed/i, 'Почта ещё не подтверждена. Откройте ссылку из письма или отправьте письмо снова.'],
      [/already registered|already been registered|user_already_exists/i, 'Аккаунт с этой почтой уже есть. Войдите или восстановите пароль.'],
      [/password should be at least|weak_password|password is too weak/i, 'Пароль слишком простой: минимум 8 символов, буква и цифра.'],
      [/should be different|same_password/i, 'Новый пароль должен отличаться от старого.'],
      [/rate limit|security purposes|too many/i, 'Слишком много попыток. Подождите минуту и попробуйте снова.'],
      [/invalid.*email|email.*invalid|validate email/i, 'Проверьте адрес почты.'],
      [/database error saving new user/i, 'Не удалось создать профиль. Проверьте данные и попробуйте снова.'],
      [/signups not allowed|signup.*disabled/i, 'Регистрация новых аккаунтов сейчас закрыта.'],
      [/failed to fetch|networkerror|network request failed|load failed/i, 'Нет связи с сервисом аккаунтов. Проверьте интернет и попробуйте снова.'],
      [/expired|otp_expired|invalid.*(token|link)/i, 'Ссылка устарела или уже использована. Запросите новое письмо.']
    ];
    for (const [re, text] of rules) if (re.test(msg)) return text;
    return msg ? `Не получилось: ${msg}` : 'Не получилось. Попробуйте ещё раз.';
  }

  function siteUrl(mode) {
    const url = new URL('auth.html', location.href);
    url.search = mode ? `?mode=${mode}` : '';
    url.hash = '';
    return url.href;
  }

  /* ---------- пароль: правила и «показать» ---------- */
  const PW_RULES = {
    length: pw => pw.length >= 8,
    letter: pw => /[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]/.test(pw),
    digit: pw => /\d/.test(pw)
  };
  function passwordProblem(pw) {
    if (!PW_RULES.length(pw)) return 'Пароль должен быть не короче 8 символов.';
    if (!PW_RULES.letter(pw) || !PW_RULES.digit(pw)) return 'В пароле нужна хотя бы одна буква и одна цифра.';
    if (pw.length > 72) return 'Пароль длиннее 72 символов не поддерживается.';
    return '';
  }
  function bindPasswordUi() {
    $$('[data-pw-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = btn.parentElement.querySelector('input');
        const visible = input.type === 'text';
        input.type = visible ? 'password' : 'text';
        btn.setAttribute('aria-pressed', String(!visible));
        btn.textContent = visible ? 'Показать' : 'Скрыть';
        input.focus();
      });
    });
    $$('[data-pw-rules]').forEach(list => {
      const input = document.getElementById(list.dataset.pwRules);
      const draw = () => {
        $$('[data-rule]', list).forEach(li => { li.dataset.ok = String(PW_RULES[li.dataset.rule](input.value)); });
      };
      input.addEventListener('input', draw);
      draw();
    });
  }

  /* ---------- письмо отправлено: повторная отправка ---------- */
  function showSent(email, kind) {
    pendingEmail = email;
    $('[data-sent-email]').textContent = email;
    $('[data-sent-title]').textContent = kind === 'reset' ? 'Проверьте почту' : 'Подтвердите почту';
    $('[data-sent-text]').textContent = kind === 'reset'
      ? 'Если аккаунт с этой почтой существует, мы отправили ссылку для смены пароля. Она действует ограниченное время.'
      : 'Мы отправили письмо со ссылкой. Откройте его и нажмите на ссылку — аккаунт активируется, и вы войдёте автоматически.';
    $('[data-resend]').hidden = kind === 'reset';
    show('sent');
    startCooldown();
  }
  function startCooldown() {
    const btn = $('[data-resend]');
    let left = RESEND_COOLDOWN;
    clearInterval(resendTimer);
    btn.disabled = true;
    const tick = () => {
      btn.textContent = left > 0 ? `Отправить снова через ${left} с` : 'Отправить письмо снова';
      if (left <= 0) { btn.disabled = false; clearInterval(resendTimer); }
      left -= 1;
    };
    tick();
    resendTimer = setInterval(tick, 1000);
  }

  /* ---------- карточка аккаунта ---------- */
  async function showAccount(user) {
    show('account');
    tell('');
    const meta = user.user_metadata || {};
    let profile = null;
    try {
      const { data, error } = await client.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (error) throw error;
      profile = data;
    } catch (e) {
      tell('Вы вошли, но профиль не загрузился: ' + russian(e), 'error');
    }
    const p = profile || meta;
    const name = [p.last_name, p.first_name, p.middle_name].filter(Boolean).join(' ') || user.email;
    const role = (profile && profile.role) || 'student';
    $('[data-acc-name]').textContent = name;
    $('[data-acc-email]').textContent = user.email;
    $('[data-acc-role]').textContent = ROLES[role] || role;
    const staff = role === 'reviewer' || role === 'admin';
    $('[data-acc-spec]').textContent = SPECIALTIES[p.specialty_slug] || '—';
    $('[data-acc-spec]').parentElement.hidden = staff;
    $('[data-acc-group]').textContent = p.group_name || '—';
    $('[data-acc-group-label]').textContent = 'Группа';
    $('[data-acc-group]').parentElement.hidden = staff;
    const mainLink = $('[data-view="account"] .actions a.button');
    if (mainLink) { mainLink.href = staff ? 'review.html' : 'learn.html'; mainLink.textContent = staff ? 'Журнал проверок ИИ' : 'К учебнику'; }
    $('[data-acc-number]').textContent = (profile && profile.student_number) || '—';
    $('[data-acc-number-row]').hidden = role !== 'student';
    try {
      localStorage.setItem('amk.account', JSON.stringify({ name: p.first_name || name, role }));
    } catch (e) {}
  }

  /* ---------- обработчики форм ---------- */
  function onSubmit(id, handler) {
    const form = document.getElementById(id);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!client) return;
      const data = Object.fromEntries(new FormData(form)); // до busy(): выключенные поля в FormData не попадают
      busy(form, true);
      try { await handler(form, data); }
      catch (e) { tell(russian(e), 'error'); }
      finally { busy(form, false); if (id === 'form-register') applyReviewerToggle(); }
    });
  }

  function bindForms() {
    onSubmit('form-login', async (form, d) => {
      tell('Входим…');
      const { data, error } = await client.auth.signInWithPassword({ email: d.email.trim(), password: d.password });
      if (error) {
        if (/email not confirmed/i.test(error.message)) {
          showSent(d.email.trim(), 'signup');
          tell(russian(error), 'error');
          return;
        }
        throw error;
      }
      await showAccount(data.user);
    });

    onSubmit('form-register', async (form, d) => {
      const problem = passwordProblem(d.password);
      if (problem) { tell(problem, 'error'); form.elements.password.focus(); return; }
      const email = d.email.trim();
      const reviewer = !!form.elements.as_reviewer.checked;
      const code = reviewer ? (d.reviewer_code || '').trim().toUpperCase() : '';
      if (reviewer) {
        tell('Проверяем код приглашения…');
        const { data: ok, error: codeErr } = await client.rpc('reviewer_invite_valid', { code });
        if (codeErr) throw codeErr;
        if (!ok) { tell('Код приглашения неверный, уже использован или просрочен. Попросите новый у владельца сайта.', 'error'); form.elements.reviewer_code.focus(); return; }
      }
      tell('Создаём аккаунт…');
      const { data, error } = await client.auth.signUp({
        email,
        password: d.password,
        options: {
          emailRedirectTo: siteUrl('confirmed'),
          data: {
            first_name: d.first_name.trim(),
            last_name: d.last_name.trim(),
            middle_name: (d.middle_name || '').trim(),
            specialty_slug: reviewer ? 'it' : d.specialty_slug,
            group_name: reviewer ? '' : (d.group_name || '').trim(),
            ...(reviewer ? { reviewer_code: code } : {})
          }
        }
      });
      if (error) throw error;
      // Supabase не раскрывает занятые адреса: у такого «нового» пользователя нет identities
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        tell('Аккаунт с этой почтой уже есть. Войдите или восстановите пароль.', 'error');
        return;
      }
      form.reset();
      applyReviewerToggle();
      if (data.session) { await showAccount(data.user); return; }
      tell('');
      showSent(email, 'signup');
    });

    onSubmit('form-reset', async (form, d) => {
      tell('Отправляем письмо…');
      const { error } = await client.auth.resetPasswordForEmail(d.email.trim(), { redirectTo: siteUrl('update') });
      if (error) throw error;
      tell('');
      showSent(d.email.trim(), 'reset');
    });

    onSubmit('form-update', async (form, d) => {
      const problem = passwordProblem(d.password);
      if (problem) { tell(problem, 'error'); return; }
      const { data, error } = await client.auth.updateUser({ password: d.password });
      if (error) throw error;
      form.reset();
      history.replaceState(null, '', siteUrl(''));
      await showAccount(data.user);
      tell('Пароль изменён.', 'ok');
    });

    $('[data-resend]').addEventListener('click', async () => {
      if (!pendingEmail) return;
      const btn = $('[data-resend]');
      btn.disabled = true;
      try {
        const { error } = await client.auth.resend({ type: 'signup', email: pendingEmail, options: { emailRedirectTo: siteUrl('confirmed') } });
        if (error) throw error;
        tell('Письмо отправлено ещё раз.', 'ok');
      } catch (e) {
        tell(russian(e), 'error');
      }
      startCooldown();
    });

    $('[data-logout]').addEventListener('click', async () => {
      await client.auth.signOut();
      try { localStorage.removeItem('amk.account'); } catch (e) {}
      tell('Вы вышли из аккаунта.', 'ok');
      show('login');
    });

    $$('[data-goto]').forEach(btn => btn.addEventListener('click', () => { tell(''); show(btn.dataset.goto); }));
    $$('[data-tab]').forEach(btn => btn.addEventListener('click', () => { tell(''); show(btn.dataset.tab); }));
  }

  /* ---------- проверяющий по коду приглашения ---------- */
  // Роль нельзя «выбрать»: без действующего кода сервер создаст обычного студента
  function applyReviewerToggle() {
    const form = $('#form-register');
    if (!form || !form.elements.as_reviewer) return;
    const on = form.elements.as_reviewer.checked;
    $$('[data-for-reviewer]', form).forEach(el => { el.hidden = !on; });
    $$('[data-for-student]', form).forEach(el => { el.hidden = on; });
    form.elements.reviewer_code.disabled = !on;
    form.elements.reviewer_code.required = on;
    form.elements.group_name.disabled = on;
    form.elements.group_name.required = !on;
    form.elements.specialty_slug.disabled = on;
  }

  function bindReviewerToggle() {
    const form = $('#form-register');
    if (!form || !form.elements.as_reviewer) return;
    form.elements.as_reviewer.addEventListener('change', applyReviewerToggle);
    if (params.get('role') === 'reviewer') form.elements.as_reviewer.checked = true;
    applyReviewerToggle();
  }

  /* ---------- запуск ---------- */
  async function boot() {
    bindPasswordUi();
    bindReviewerToggle();
    const cfg = window.AMK_SUPABASE || {};
    const mode = params.get('mode');
    const initial = TABS.includes(mode) ? mode : 'login';

    if (!cfg.url || !cfg.anonKey || !window.supabase || typeof window.supabase.createClient !== 'function') {
      show(initial);
      $$('#auth-forms form').forEach(f => $$('button, input, select', f).forEach(el => { el.disabled = true; }));
      tell(!window.supabase && cfg.url
        ? 'Не удалось загрузить модуль аккаунтов. Проверьте интернет и обновите страницу.'
        : 'Регистрация временно недоступна: сервис аккаунтов ещё подключается.', 'error');
      document.documentElement.dataset.auth = 'unconfigured';
      return;
    }

    client = window.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    window.AMKAuth = { client };
    bindForms();

    let recovery = mode === 'update' || hash.get('type') === 'recovery';
    client.auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') { recovery = true; show('update'); }
    });

    if (hash.get('error_description') || hash.get('error')) {
      show(recovery ? 'reset' : 'login');
      tell(russian(hash.get('error_code') || hash.get('error_description')), 'error');
      history.replaceState(null, '', siteUrl(TABS.includes(mode) ? mode : ''));
      document.documentElement.dataset.auth = 'ready';
      return;
    }

    const { data: { session } } = await client.auth.getSession();
    if (recovery) {
      if (session) { show('update'); }
      else { show('reset'); tell('Ссылка для смены пароля устарела. Запросите новую.', 'error'); }
    } else if (session) {
      await showAccount(session.user);
      if (mode === 'confirmed') tell('Почта подтверждена. Добро пожаловать!', 'ok');
      if (mode === 'confirmed' || hash.get('access_token')) history.replaceState(null, '', siteUrl(''));
    } else {
      show(initial);
    }
    document.documentElement.dataset.auth = 'ready';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
