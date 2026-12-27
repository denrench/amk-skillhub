/* AMK SkillHub · Master Theme, 3D Tilt Spotlight & Tactile Sound FX Engine
 * Themes: neon (Cyber High-Tech Default) / graphite (Pro Studio Dark) / light (Crisp Daylight)
 * Подключается в <head> без defer — тема применяется мгновенно до отрисовки (без вспышки). */
(function () {
  'use strict';
  var KEY = 'amk.theme.v2';
  var SOUND_KEY = 'amk.sfx.enabled';
  // Спокойный дизайн: две темы — тёмная (id "neon" сохранён для совместимости) и светлая.
  var THEMES = [
    { id: 'neon', label: 'Тёмная', labelKk: 'Қараңғы', hint: 'Тёмная тема', hintKk: 'Қараңғы режим' },
    { id: 'light', label: 'Светлая', labelKk: 'Ашық', hint: 'Светлая тема для чтения', hintKk: 'Оқуға ыңғайлы ашық режим' },
  ];
  var META = { light: '#F3F1EC', graphite: '#0D0E10', neon: '#0D0E10' };

  function read() {
    try {
      var v = localStorage.getItem(KEY);
      if (v === 'graphite') return 'neon'; // бывшая «Графит» теперь просто тёмная
      if (META[v]) return v;
      return 'neon';
    } catch (e) {
      return 'neon';
    }
  }

  function isSoundEnabled() {
    try {
      // По умолчанию звуки интерфейса выключены
      return localStorage.getItem(SOUND_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  var _audioCtx = null;
  function playUiSfx(kind) {
    try { document.dispatchEvent(new CustomEvent('amk:sfx', { detail: { kind: kind } })); } catch (e) {}
    if (!isSoundEnabled()) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!_audioCtx) _audioCtx = new AC();
      if (_audioCtx.state === 'suspended') _audioCtx.resume();
      var now = _audioCtx.currentTime;
      var osc = _audioCtx.createOscillator();
      var gain = _audioCtx.createGain();
      osc.connect(gain);
      gain.connect(_audioCtx.destination);
      if (kind === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.09);
        osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.18);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (kind === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      } else if (kind === 'step') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(860, now + 0.06);
        gain.gain.setValueAtTime(0.03, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.1);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(540, now);
        osc.frequency.exponentialRampToValueAtTime(720, now + 0.045);
        gain.gain.setValueAtTime(0.022, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.065);
      }
    } catch (e) {}
  }

  function apply(id, persist) {
    if (!META[id] || id === 'graphite') id = 'neon';
    document.documentElement.setAttribute('data-theme', id);
    document.documentElement.classList.toggle('dark', id !== 'light');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', META[id]);
    if (persist) {
      try {
        localStorage.setItem(KEY, id);
        localStorage.setItem('amk.theme', id);
      } catch (e) {}
    }
    var btns = document.querySelectorAll('[data-theme-set], [data-theme-value], .theme-switch button[data-theme]');
    for (var i = 0; i < btns.length; i++) {
      var bTheme = btns[i].getAttribute('data-theme-set') || btns[i].getAttribute('data-theme-value') || btns[i].getAttribute('data-theme');
      var active = bTheme === id;
      btns[i].setAttribute('aria-pressed', String(active));
      btns[i].classList.toggle('is-active', active);
    }
    try { document.dispatchEvent(new CustomEvent('amk:theme', { detail: { theme: id } })); } catch (e) {}
  }

  apply(read(), false);

  function findHeaderHost() {
    var slot = document.getElementById('theme-switch-slot');
    if (slot) return slot;
    var topbarContainer = document.querySelector('.topbar .container');
    if (topbarContainer) return topbarContainer;
    var header = document.querySelector('header');
    if (!header) return null;
    var innerRow = header.querySelector('.max-w-7xl, .header-actions');
    if (innerRow) return innerRow;
    return header;
  }

  function findAuthCorner(host) {
    if (!host) return null;
    var authCorner = host.querySelector('.topbar-auth');
    if (authCorner && authCorner.parentNode === host) return authCorner;
    var children = host.children || [];
    for (var i = children.length - 1; i >= 0; i--) {
      var c = children[i];
      if (!c || !c.tagName) continue;
      if (c.classList && (c.classList.contains('lang-switch') || c.classList.contains('theme-switch'))) continue;
      if (c.tagName === 'DIV' && c.querySelector('a[href*="auth.html"]')) return c;
    }
    return null;
  }

  function syncThemeLocale(wrap) {
    if (!wrap) return;
    var isKk = (document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('kk') === 0;
    wrap.setAttribute('aria-label', isKk ? 'Көрсету режимі' : 'Тема оформления');
    THEMES.forEach(function (t) {
      var btn = wrap.querySelector('[data-theme="' + t.id + '"]');
      if (!btn) return;
      var lbl = isKk ? t.labelKk : t.label;
      var hint = isKk ? t.hintKk : t.hint;
      btn.setAttribute('title', hint);
      btn.setAttribute('aria-label', lbl);
      var span = btn.querySelector('.theme-dot-label');
      if (span) span.textContent = lbl;
    });
    var sfx = wrap.querySelector('.theme-sfx-btn');
    if (sfx) {
      sfx.setAttribute('title', isKk ? 'Интерфейс дыбыстары' : 'Звуки интерфейса');
      sfx.setAttribute('aria-label', isKk ? 'Интерфейс дыбысы' : 'Звук интерфейса');
    }
  }

  // Один переключатель темы (☾ / ☀) вместо трёх кнопок и кнопки звука
  function buildToggle(wrap) {
    wrap.className = 'theme-switch theme-switch--toggle';
    wrap.setAttribute('role', 'group');
    wrap.innerHTML = '';
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'theme-toggle-btn';
    function sync() {
      var isKk = (document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('kk') === 0;
      var dark = read() !== 'light';
      b.innerHTML = dark
        ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
        : '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 1.8v2.4M12 19.8v2.4M4.2 4.2l1.7 1.7M18.1 18.1l1.7 1.7M1.8 12h2.4M19.8 12h2.4M4.2 19.8l1.7-1.7M18.1 5.9l1.7-1.7"/></g></svg>';
      var label = dark
        ? (isKk ? 'Ашық режимге ауысу' : 'Включить светлую тему')
        : (isKk ? 'Қараңғы режимге ауысу' : 'Включить тёмную тему');
      b.setAttribute('title', label);
      b.setAttribute('aria-label', label);
      wrap.setAttribute('aria-label', isKk ? 'Көрсету режимі' : 'Тема оформления');
    }
    b.addEventListener('click', function () {
      apply(read() === 'light' ? 'neon' : 'light', true);
      sync();
    });
    document.addEventListener('amk:theme', sync);
    window.addEventListener('eduspace:localeChanged', sync);
    sync();
    wrap.appendChild(b);
  }

  function buildSwitcher() {
    var existing = document.querySelector('.theme-switch');
    if (existing) {
      buildToggle(existing);
      apply(read(), false);
      if (!document.getElementById('amk-mobile-menu-btn')) buildMobileNavToggle(findHeaderHost());
      return;
    }
    var host = findHeaderHost();
    if (!host) return;
    var wrap = document.createElement('div');
    buildToggle(wrap);

    var authCorner = findAuthCorner(host);
    if (authCorner) {
      host.insertBefore(wrap, authCorner);
    } else {
      host.appendChild(wrap);
    }
    buildMobileNavToggle(host);
  }

  function buildMobileNavToggle(host) {
    if (!host || document.getElementById('amk-mobile-menu-btn') || document.getElementById('mobile-nav-drawer')) return;
    var header = document.querySelector('header, .topbar');
    if (!header) return;
    var nav = header.querySelector('nav');
    if (!nav || header.classList.contains('top-header') || header.classList.contains('lp-top-header')) return;
    var links = nav.querySelectorAll('a');
    var authLinks = header.querySelectorAll('.topbar-auth a');
    if (!authLinks || !authLinks.length) {
      authLinks = header.querySelectorAll('a[href*="auth.html"]');
    }
    if (!links || links.length < 2) return;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'amk-mobile-menu-btn';
    btn.className = 'amk-mobile-burger-btn';
    btn.setAttribute('aria-label', 'Меню навигации');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'amk-mobile-nav-sheet');
    btn.textContent = '☰';

    var backdrop = document.createElement('div');
    backdrop.id = 'amk-mobile-nav-backdrop';
    backdrop.className = 'amk-mobile-nav-backdrop';
    backdrop.setAttribute('hidden', 'true');

    var sheet = document.createElement('div');
    sheet.id = 'amk-mobile-nav-sheet';
    sheet.className = 'amk-mobile-nav-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', 'Меню навигации');
    sheet.setAttribute('hidden', 'true');

    var navList = document.createElement('div');
    navList.className = 'amk-mobile-nav-links';
    var navPairs = [];
    for (var i = 0; i < links.length; i++) {
      var a = document.createElement('a');
      a.href = links[i].getAttribute('href') || '#';
      if (links[i].getAttribute('aria-current') === 'page') a.setAttribute('aria-current', 'page');
      var lblSpan = document.createElement('span');
      lblSpan.textContent = (links[i].textContent || '').trim();
      var chev = document.createElement('span');
      chev.className = 'amk-mobile-chev';
      chev.setAttribute('aria-hidden', 'true');
      chev.textContent = '›';
      a.appendChild(lblSpan);
      a.appendChild(chev);
      navList.appendChild(a);
      navPairs.push({ src: links[i], dst: lblSpan });
    }
    sheet.appendChild(navList);

    // Theme & Sound selector inside mobile sheet (keeps mobile header uncluttered & 44px-compliant)
    var themeRow = document.createElement('div');
    themeRow.className = 'amk-mobile-theme-row';
    themeRow.setAttribute('role', 'group');
    themeRow.setAttribute('aria-label', 'Тема оформления');
    var curTheme = read();
    var mThemeBtns = [];
    THEMES.forEach(function (t) {
      var tb = document.createElement('button');
      tb.type = 'button';
      tb.className = 'amk-mobile-theme-btn theme-dot--' + t.id + (t.id === curTheme ? ' is-active' : '');
      tb.setAttribute('data-theme-set', t.id);
      tb.setAttribute('data-theme-value', t.id);
      tb.setAttribute('data-theme', t.id);
      tb.setAttribute('aria-pressed', String(t.id === curTheme));
      tb.innerHTML = '<span class="theme-dot-swatch" aria-hidden="true"></span><span class="amk-m-tlabel">' + t.label + '</span>';
      tb.addEventListener('click', function () {
        playUiSfx('step');
        apply(t.id, true);
      });
      themeRow.appendChild(tb);
      mThemeBtns.push({ btn: tb, meta: t });
    });

    var mSfx = document.createElement('button');
    mSfx.type = 'button';
    mSfx.className = 'amk-mobile-sfx-btn';
    mSfx.setAttribute('aria-label', 'Звук интерфейса');
    function syncMobileSfx() {
      var on = isSoundEnabled();
      mSfx.textContent = on ? '🔊' : '🔇';
      mSfx.setAttribute('aria-pressed', String(on));
    }
    syncMobileSfx();
    mSfx.addEventListener('click', function () {
      var next = !isSoundEnabled();
      try { localStorage.setItem(SOUND_KEY, next ? '1' : '0'); } catch (e) {}
      syncMobileSfx();
      var hdrSfx = document.querySelector('.theme-sfx-btn');
      if (hdrSfx) {
        hdrSfx.textContent = next ? '🔊' : '🔇';
        hdrSfx.setAttribute('aria-pressed', String(next));
      }
      if (next) playUiSfx('step');
    });
    themeRow.appendChild(mSfx);
    sheet.appendChild(themeRow);

    // Thumb-friendly Auth CTA footer inside mobile sheet
    var authPairs = [];
    if (authLinks && authLinks.length) {
      var authRow = document.createElement('div');
      authRow.className = 'amk-mobile-auth-row';
      for (var k = 0; k < authLinks.length && k < 2; k++) {
        var aa = document.createElement('a');
        aa.href = authLinks[k].getAttribute('href') || '#';
        var isReg = authLinks[k].classList.contains('topbar-auth-register') || (aa.href.indexOf('register') !== -1);
        aa.className = isReg ? 'amk-mobile-auth-register' : 'amk-mobile-auth-login';
        aa.textContent = (authLinks[k].textContent || '').trim();
        authRow.appendChild(aa);
        authPairs.push({ src: authLinks[k], dst: aa });
      }
      sheet.appendChild(authRow);
    }

    function syncSheetLocale() {
      var isKk = (document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('kk') === 0;
      btn.setAttribute('aria-label', isKk ? 'Навигация мәзірі' : 'Меню навигации');
      sheet.setAttribute('aria-label', isKk ? 'Навигация мәзірі' : 'Меню навигации');
      themeRow.setAttribute('aria-label', isKk ? 'Көрсету режимі' : 'Тема оформления');
      mSfx.setAttribute('aria-label', isKk ? 'Интерфейс дыбысы' : 'Звук интерфейса');
      mThemeBtns.forEach(function (item) {
        var sp = item.btn.querySelector('.amk-m-tlabel');
        if (sp) sp.textContent = isKk ? item.meta.labelKk : item.meta.label;
      });
      setTimeout(function () {
        navPairs.forEach(function (p) {
          var t = (p.src.textContent || '').trim();
          if (t) p.dst.textContent = t;
        });
        authPairs.forEach(function (p) {
          var t = (p.src.textContent || '').trim();
          if (t) p.dst.textContent = t;
        });
      }, 20);
    }
    syncSheetLocale();
    window.addEventListener('eduspace:localeChanged', syncSheetLocale);

    function setOpen(open) {
      if (open) {
        syncSheetLocale();
        syncMobileSfx();
        sheet.removeAttribute('hidden');
        backdrop.removeAttribute('hidden');
        btn.setAttribute('aria-expanded', 'true');
        btn.textContent = '✕';
      } else {
        sheet.setAttribute('hidden', 'true');
        backdrop.setAttribute('hidden', 'true');
        btn.setAttribute('aria-expanded', 'false');
        btn.textContent = '☰';
      }
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(sheet.hasAttribute('hidden'));
    });

    backdrop.addEventListener('click', function () { setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hasAttribute('hidden')) setOpen(false);
    });
    document.addEventListener('click', function (e) {
      if (!sheet.hasAttribute('hidden') && !sheet.contains(e.target) && e.target !== btn) {
        setOpen(false);
      }
    });

    host.appendChild(btn);
    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);
    initSplashIntro();
  }

  function initSplashIntro() {
    // Заставка отключена: спокойный дизайн — сайт открывается сразу, без задержки 1.75 с
    var SPLASH_ENABLED = false;
    if (!SPLASH_ENABLED) return;
    try {
      if (window.navigator && window.navigator.webdriver) return;
      var p = (window.location.pathname || '').toLowerCase();
      if (p !== '/' && !p.endsWith('/index.html')) return;
      if (sessionStorage.getItem('amk.nyvor.splash.v1')) return;
      sessionStorage.setItem('amk.nyvor.splash.v1', '1');
      var overlay = document.createElement('div');
      overlay.id = 'amk-nyvor-splash';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:radial-gradient(circle at 50% 35%,#0f172a,#050814 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#f8fafc;font-family:Inter,system-ui,sans-serif;transition:opacity 320ms ease;';
      overlay.innerHTML = '<img src="assets/nyvor-monogram.svg" alt="NyVor" width="64" height="64" style="border-radius:16px;box-shadow:0 0 32px rgba(56,189,248,0.4);"/>'
        + '<div style="font-size:1.375rem;font-weight:900;letter-spacing:0.06em;">AMK SkillHub <span style="color:#38bdf8;">× NyVor</span></div>'
        + '<div style="font-size:0.75rem;color:#94a3b8;letter-spacing:0.14em;text-transform:uppercase;">Будущее начинается с навыков · THE FUTURE BEGINS WITH SKILLS</div>'
        + '<button type="button" id="amk-splash-skip" style="margin-top:8px;padding:6px 16px;border-radius:999px;border:1px solid rgba(56,189,248,0.4);background:rgba(15,23,42,0.8);color:#bae6fd;font-size:0.6875rem;font-weight:700;cursor:pointer;">Пропустить →</button>';
      document.body.appendChild(overlay);
      var closeSplash = function () {
        if (!overlay.parentNode) return;
        overlay.style.opacity = '0';
        setTimeout(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 320);
      };
      var skipBtn = document.getElementById('amk-splash-skip');
      if (skipBtn) skipBtn.addEventListener('click', closeSplash);
      setTimeout(closeSplash, 1750);
    } catch (e) {}
  }

  // Interactive 3D Tilt & Spotlight Physics on Cards + Tactile Click Audio
  function initInteractivePolish() {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      var selector = '.card, .card-link, .tool-card, .course-header-card, .timeline-card, .cyber-card, .pr-info, .continue-banner';
      document.addEventListener('pointermove', function (e) {
        var el = e.target && e.target.closest ? e.target.closest(selector) : null;
        if (!el) return;
        var rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var x = ((e.clientX - rect.left) / rect.width) * 100;
        var y = ((e.clientY - rect.top) / rect.height) * 100;
        el.style.setProperty('--mx', x.toFixed(1) + '%');
        el.style.setProperty('--my', y.toFixed(1) + '%');
      }, { passive: true });
    }

    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('button, .btn-primary-cta, .seg-btn, .pr-tab, .tool-tab, .nav-item') : null;
      if (btn && !btn.classList.contains('theme-sfx-btn') && !btn.classList.contains('theme-dot')) {
        playUiSfx('click');
      }
    }, { passive: true });
  }

  function ensureGlobalFooter() {
    if (document.querySelector('footer')) return;
    var f = document.createElement('footer');
    f.className = 'footer amk-auto-footer';
    f.setAttribute('aria-label', 'Нижняя навигация AMK SkillHub × NyVor');
    f.style.cssText = 'margin-top:2.5rem;padding:1.6rem 1.25rem;border-top:1px solid var(--line, rgba(148,163,184,0.2));background:var(--bg-elev, rgba(15,23,42,0.75));color:var(--muted, #94a3b8);font-size:0.84rem;';
    f.innerHTML = '<div style="max-width:1200px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;">'
      + '<div style="display:flex;align-items:center;gap:0.55rem;font-weight:800;color:var(--ink, #f8fafc);">'
      + '<img src="assets/eduspace-logo.svg" alt="" width="24" height="24"/>'
      + '<span>AMK SkillHub <span style="color:#38bdf8;">× NyVor</span></span>'
      + '</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:1rem;font-weight:600;">'
      + '<a href="index.html" style="color:inherit;text-decoration:none;">Главная</a>'
      + '<a href="3d-studio.html" style="color:#38bdf8;text-decoration:none;">3D-Студия</a>'
      + '<a href="learn.html" style="color:inherit;text-decoration:none;">Учебник</a>'
      + '<a href="tasks.html" style="color:inherit;text-decoration:none;">Практикум</a>'
      + '<a href="about.html" style="color:inherit;text-decoration:none;">О колледже</a>'
      + '</div>'
      + '<div style="font-size:0.78rem;opacity:0.85;">Будущее начинается с навыков · Данилов Данил (ПО25-2Б) · 2026</div>'
      + '</div>';
    document.body.appendChild(f);
  }

  /* ---------- Живой логотип: книжка-талисман ----------
     Заменяет <img src="assets/eduspace-logo.svg"> на inline-SVG:
     глаза следят за курсором, книжка моргает, при наведении улыбается. */
  var MASCOT_SVG =
    '<svg class="amk-mascot" viewBox="0 0 40 40" aria-hidden="true" focusable="false">'
    + '<rect x="2" y="2" width="36" height="36" rx="10" fill="#2F6FDB"/>'
    + '<g class="amk-mascot__book">'
    + '<path d="M7.5 12.5c4.6-1.6 9-1.1 12.5 1.9v15.2c-3.5-2.8-7.9-3.3-12.5-1.8z" fill="#fff"/>'
    + '<path class="amk-mascot__page" d="M32.5 12.5c-4.6-1.6-9-1.1-12.5 1.9v15.2c3.5-2.8 7.9-3.3 12.5-1.8z" fill="#EAF1FF"/>'
    + '<g class="amk-mascot__eyes">'
    + '<circle cx="14" cy="20.5" r="3" fill="#fff" stroke="#1B2B4D" stroke-width=".8"/>'
    + '<circle cx="26" cy="20.5" r="3" fill="#fff" stroke="#1B2B4D" stroke-width=".8"/>'
    + '<circle class="amk-mascot__pupil" data-cx="14" cx="14" cy="20.5" r="1.6" fill="#1B2B4D"/>'
    + '<circle class="amk-mascot__pupil" data-cx="26" cx="26" cy="20.5" r="1.6" fill="#1B2B4D"/>'
    + '<rect class="amk-mascot__lid" x="10.8" y="17.4" width="6.4" height="6.2" rx="3" fill="#fff"/>'
    + '<rect class="amk-mascot__lid" x="22.8" y="17.4" width="6.4" height="6.2" rx="3" fill="#EAF1FF"/>'
    + '</g>'
    + '<path class="amk-mascot__happy" d="M11.8 21.5q2.2-3 4.4 0M23.8 21.5q2.2-3 4.4 0" fill="none" stroke="#1B2B4D" stroke-width="1.6" stroke-linecap="round"/>'
    + '<path class="amk-mascot__mouth" d="M17.5 25.2q2.5 1.8 5 0" fill="none" stroke="#FF8A65" stroke-width="1.4" stroke-linecap="round"/>'
    + '</g></svg>';

  function injectMascotStyles() {
    if (document.getElementById('amk-mascot-css')) return;
    var s = document.createElement('style');
    s.id = 'amk-mascot-css';
    s.textContent = ''
      + '.amk-mascot{display:inline-block;flex-shrink:0;overflow:visible;vertical-align:middle}'
      + '.amk-mascot__book{transform-origin:20px 30px;transition:transform .35s cubic-bezier(.3,1.6,.5,1)}'
      + '.amk-mascot__lid{transform-box:fill-box;transform-origin:center;transform:scaleY(0);animation:amkBlink 4.6s infinite}'
      + '.amk-mascot__happy{display:none}'
      + '.amk-mascot__mouth{transition:d .25s}'
      + '.amk-mascot.is-happy .amk-mascot__eyes{display:none}'
      + '.amk-mascot.is-happy .amk-mascot__happy{display:inline}'
      + '.amk-mascot.is-happy .amk-mascot__mouth{d:path("M16.8 24.6q3.2 3 6.4 0")}'
      + '.amk-mascot.is-happy .amk-mascot__book{transform:translateY(-1.5px) rotate(-4deg)}'
      + '.amk-mascot.is-sad .amk-mascot__mouth{d:path("M17.5 26.6q2.5-2 5 0")}'
      + '.amk-mascot.is-sad .amk-mascot__book{transform:translateY(1px) rotate(3deg)}'
      + '.amk-mascot.is-think .amk-mascot__pupil{transform:translate(1px,-1.2px)}'
      + '.amk-mascot.is-think .amk-mascot__mouth{d:path("M18 25.6q2 .2 4 0")}'
      + '.amk-mascot.is-hop .amk-mascot__book{animation:amkHop .55s ease}'
      + '.amk-mascot.is-hop .amk-mascot__page{transform-origin:20px 22px;animation:amkFlip .55s ease}'
      + '@keyframes amkBlink{0%,93%,100%{transform:scaleY(0)}96%{transform:scaleY(1)}}'
      + '@keyframes amkHop{0%,100%{transform:none}40%{transform:translateY(-4px) scale(1.05)}}'
      + '@keyframes amkFlip{0%,100%{transform:none}45%{transform:scaleX(.35)}}'
      + '@media (prefers-reduced-motion:reduce){.amk-mascot__lid{animation:none}.amk-mascot.is-hop .amk-mascot__book,.amk-mascot.is-hop .amk-mascot__page{animation:none}}';
    document.head.appendChild(s);
  }

  var mascots = [];
  var lookTarget = null;   // {x,y} в координатах окна
  var lookRaf = 0;

  function updatePupils() {
    lookRaf = 0;
    mascots = mascots.filter(function (m) { return m.isConnected; });
    mascots.forEach(function (svg) {
      var box = svg.getBoundingClientRect();
      if (!box.width) return;
      var k = box.width / 40;
      Array.prototype.forEach.call(svg.querySelectorAll('.amk-mascot__pupil'), function (p) {
        var cx = +p.getAttribute('data-cx');
        var dx = 0, dy = 0;
        if (lookTarget) {
          var ex = box.left + cx * k, ey = box.top + 20.5 * k;
          var vx = lookTarget.x - ex, vy = lookTarget.y - ey;
          var d = Math.sqrt(vx * vx + vy * vy) || 1;
          var m = Math.min(1.3, d / 30);
          dx = vx / d * m; dy = vy / d * m;
        }
        p.setAttribute('cx', (cx + dx).toFixed(2));
        p.setAttribute('cy', (20.5 + dy).toFixed(2));
      });
    });
  }
  function lookAt(x, y) {
    lookTarget = (x == null) ? null : { x: x, y: y };
    if (!lookRaf) lookRaf = requestAnimationFrame(updatePupils);
  }

  function upgradeLogos(root) {
    var imgs = (root || document).querySelectorAll('img[src*="eduspace-logo.svg"]');
    if (!imgs.length) return;
    injectMascotStyles();
    Array.prototype.forEach.call(imgs, function (img) {
      var w = parseInt(img.getAttribute('width'), 10) || img.width || 30;
      if (w > 64) return; // крупные картинки не трогаем
      var holder = document.createElement('span');
      holder.innerHTML = MASCOT_SVG;
      var svg = holder.firstChild;
      var h = parseInt(img.getAttribute('height'), 10) || w;
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      if (img.className) svg.setAttribute('class', 'amk-mascot ' + img.className);
      svg.style.borderRadius = '0';
      // у каждого своё время моргания, чтобы не моргали хором
      var delay = (Math.random() * 4).toFixed(2) + 's';
      Array.prototype.forEach.call(svg.querySelectorAll('.amk-mascot__lid'), function (l) { l.style.animationDelay = delay; });
      img.parentNode.replaceChild(svg, img);
      mascots.push(svg);

      var host = svg.closest('a, .brand') || svg;
      host.addEventListener('mouseenter', function () { svg.classList.add('is-happy'); });
      host.addEventListener('mouseleave', function () { svg.classList.remove('is-happy'); });
      host.addEventListener('click', function () {
        svg.classList.remove('is-hop'); void svg.getBoundingClientRect(); svg.classList.add('is-hop');
        setTimeout(function () { svg.classList.remove('is-hop'); }, 600);
      });
    });
    updatePupils();
  }

  // Публичный API: талисман для других страниц (например, помощник в уроке)
  window.AMKMascot = {
    create: function (size) {
      injectMascotStyles();
      var holder = document.createElement('span');
      holder.innerHTML = MASCOT_SVG;
      var svg = holder.firstChild;
      svg.setAttribute('width', size || 40);
      svg.setAttribute('height', size || 40);
      var delay = (Math.random() * 4).toFixed(2) + 's';
      Array.prototype.forEach.call(svg.querySelectorAll('.amk-mascot__lid'), function (l) { l.style.animationDelay = delay; });
      mascots.push(svg);
      setTimeout(updatePupils, 0);
      return svg;
    },
    // mood: 'happy' | 'sad' | 'think' | null
    mood: function (svg, mood) {
      if (!svg) return;
      svg.classList.remove('is-happy', 'is-sad', 'is-think');
      if (mood) svg.classList.add('is-' + mood);
    },
    hop: function (svg) {
      if (!svg) return;
      svg.classList.remove('is-hop'); void svg.getBoundingClientRect(); svg.classList.add('is-hop');
      setTimeout(function () { svg.classList.remove('is-hop'); }, 600);
    }
  };

  function initMascot() {
    upgradeLogos(document);
    document.addEventListener('mousemove', function (e) { lookAt(e.clientX, e.clientY); }, { passive: true });
    document.addEventListener('mouseleave', function () { lookAt(null); });
    document.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; if (t) lookAt(t.clientX, t.clientY);
    }, { passive: true });
    window.addEventListener('scroll', function () { if (lookTarget) lookAt(lookTarget.x, lookTarget.y); }, { passive: true });
    // на телефоне курсора нет — пусть книжка сама изредка оглядывается
    if (window.matchMedia && window.matchMedia('(hover: none)').matches) {
      setInterval(function () {
        lookAt(Math.random() * window.innerWidth, Math.random() * window.innerHeight * 0.6);
      }, 3500);
    }
  }

  // Талисман-помощник «Скилли» в углу страницы (js/mascot.js).
  // Рисует его общая библиотека js/skilly.js — подгружаем её первой, если страница не подключила сама.
  function loadSkilly() {
    if (window.AMKSkillyHelper || document.getElementById('amk-skilly-js')) return;
    function add(id, src) {
      var sc = document.createElement('script');
      sc.id = id;
      sc.src = src;
      sc.async = false; // выполнить строго по порядку: сначала skilly.js, потом mascot.js
      document.head.appendChild(sc);
    }
    if (!window.AMKSkilly && !document.querySelector('script[src*="js/skilly.js?v=2"]')) add('amk-skilly-lib', 'js/skilly.js?v=2');
    add('amk-skilly-js', 'js/mascot.js?v=10');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      buildSwitcher();
      initInteractivePolish();
      ensureGlobalFooter();
      initMascot();
      loadSkilly();
    });
  } else {
    buildSwitcher();
    initInteractivePolish();
    ensureGlobalFooter();
    initMascot();
    loadSkilly();
  }

  window.AMKTheme = {
    set: function (id) { apply(id, true); },
    get: read,
    list: THEMES,
    playSfx: playUiSfx,
    isSoundEnabled: isSoundEnabled
  };
})();
