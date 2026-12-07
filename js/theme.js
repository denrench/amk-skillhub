/* AMK SkillHub · Master Theme, 3D Tilt Spotlight & Tactile Sound FX Engine
 * Themes: neon (Cyber High-Tech Default) / graphite (Pro Studio Dark) / light (Crisp Daylight)
 * Подключается в <head> без defer — тема применяется мгновенно до отрисовки (без вспышки). */
(function () {
  'use strict';
  var KEY = 'amk.theme.v2';
  var SOUND_KEY = 'amk.sfx.enabled';
  var THEMES = [
    { id: 'neon', label: 'Неон', labelKk: 'Неон', hint: 'Тёмная тема с неоновыми акцентами', hintKk: 'Неон акцентті қараңғы режим' },
    { id: 'graphite', label: 'Графит', labelKk: 'Графит', hint: 'Строгий тёмный студийный режим', hintKk: 'Қанық қараңғы студия режимі' },
    { id: 'light', label: 'Светлая', labelKk: 'Ашық', hint: 'Светлый режим для чтения', hintKk: 'Оқуға ыңғайлы ашық режим' },
  ];
  var META = { light: '#F2EFE9', graphite: '#1C1E26', neon: '#070B14' };

  function read() {
    try {
      var v = localStorage.getItem(KEY);
      if (META[v]) return v;
      // Check legacy key only if user explicitly picked one of dark themes
      var old = localStorage.getItem('amk.theme');
      if (old === 'graphite' || old === 'neon') return old;
      return 'neon';
    } catch (e) {
      return 'neon';
    }
  }

  function isSoundEnabled() {
    try {
      var v = localStorage.getItem(SOUND_KEY);
      return v === null ? true : v === '1';
    } catch (e) {
      return true;
    }
  }

  var _audioCtx = null;
  function playUiSfx(kind) {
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
    if (!META[id]) id = 'neon';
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

  function buildSwitcher() {
    var existing = document.querySelector('.theme-switch');
    if (existing) {
      var exBtns = existing.querySelectorAll('button[data-theme], button[data-theme-set]');
      for (var j = 0; j < exBtns.length; j++) {
        var tid = exBtns[j].getAttribute('data-theme-set') || exBtns[j].getAttribute('data-theme-value') || exBtns[j].getAttribute('data-theme');
        if (tid) {
          exBtns[j].setAttribute('data-theme-set', tid);
          exBtns[j].setAttribute('data-theme-value', tid);
          exBtns[j].setAttribute('data-theme', tid);
        }
      }
      apply(read(), false);
      syncThemeLocale(existing);
      return;
    }
    var host = findHeaderHost();
    if (!host) return;
    var wrap = document.createElement('div');
    wrap.className = 'theme-switch';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Тема оформления');
    var cur = read();
    THEMES.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'theme-dot theme-dot--' + t.id;
      b.setAttribute('data-theme-set', t.id);
      b.setAttribute('data-theme-value', t.id);
      b.setAttribute('data-theme', t.id);
      b.setAttribute('aria-pressed', String(t.id === cur));
      b.setAttribute('title', t.hint);
      b.setAttribute('aria-label', t.label);
      b.innerHTML = '<span class="theme-dot-swatch" aria-hidden="true"></span><span class="theme-dot-label">' + t.label + '</span>';
      b.addEventListener('click', function () {
        playUiSfx('step');
        apply(t.id, true);
      });
      wrap.appendChild(b);
    });

    var sfxBtn = document.createElement('button');
    sfxBtn.type = 'button';
    sfxBtn.className = 'theme-sfx-btn';
    sfxBtn.setAttribute('title', 'Звуки интерфейса');
    sfxBtn.setAttribute('aria-label', 'Звук интерфейса');
    function syncSfxIcon() {
      var on = isSoundEnabled();
      sfxBtn.textContent = on ? '🔊' : '🔇';
      sfxBtn.setAttribute('aria-pressed', String(on));
    }
    syncSfxIcon();
    sfxBtn.addEventListener('click', function () {
      var next = !isSoundEnabled();
      try { localStorage.setItem(SOUND_KEY, next ? '1' : '0'); } catch (e) {}
      syncSfxIcon();
      if (next) playUiSfx('step');
    });
    wrap.appendChild(sfxBtn);

    var authCorner = findAuthCorner(host);
    if (authCorner) {
      host.insertBefore(wrap, authCorner);
    } else {
      host.appendChild(wrap);
    }
    syncThemeLocale(wrap);
    window.addEventListener('eduspace:localeChanged', function () { syncThemeLocale(wrap); });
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
        + '<div style="font-size:22px;font-weight:900;letter-spacing:0.06em;">AMK SkillHub <span style="color:#38bdf8;">× NyVor</span></div>'
        + '<div style="font-size:12px;color:#94a3b8;letter-spacing:0.14em;text-transform:uppercase;">Будущее начинается с навыков · THE FUTURE BEGINS WITH SKILLS</div>'
        + '<button type="button" id="amk-splash-skip" style="margin-top:8px;padding:6px 16px;border-radius:999px;border:1px solid rgba(56,189,248,0.4);background:rgba(15,23,42,0.8);color:#bae6fd;font-size:11px;font-weight:700;cursor:pointer;">Пропустить →</button>';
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      buildSwitcher();
      initInteractivePolish();
      ensureGlobalFooter();
    });
  } else {
    buildSwitcher();
    initInteractivePolish();
    ensureGlobalFooter();
  }

  window.AMKTheme = {
    set: function (id) { apply(id, true); },
    get: read,
    list: THEMES,
    playSfx: playUiSfx,
    isSoundEnabled: isSoundEnabled
  };
})();
