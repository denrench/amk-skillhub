/* AMK SkillHub × NyVor · «Калибр» — микровзаимодействия дизайн-системы.
 * Лёгкий скрипт без зависимостей, подключается с defer на всех страницах:
 *   1) скользящая риска под пунктами меню;
 *   2) состояние шапки при прокрутке;
 *   3) мягкое появление блоков при прокрутке (только если не включено «меньше движения»);
 *   4) шкала специальностей на главной (100 делений = 100 уроков).
 * Ничего не скрывает без JS и не трогает логику страниц. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('nv-js');
  if (!reduce && 'IntersectionObserver' in window) root.classList.add('nv-motion');

  /* ---------- 1. Скользящая риска в меню ---------- */
  function initNavInk(nav) {
    if (!nav || nav.querySelector('.nv-nav-ink')) return;
    var links = nav.querySelectorAll(':scope > a');
    if (links.length < 2) return;
    var ink = document.createElement('span');
    ink.className = 'nv-nav-ink';
    ink.setAttribute('aria-hidden', 'true');
    nav.appendChild(ink);
    var current = nav.querySelector(':scope > a[aria-current]');
    if (!current) {
      var here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
      for (var i = 0; i < links.length; i++) {
        var href = (links[i].getAttribute('href') || '').split('?')[0].split('#')[0].toLowerCase();
        if (href && href === here) { current = links[i]; break; }
      }
    }
    function moveTo(a) {
      if (!a || !a.offsetWidth) { ink.style.setProperty('--nv-ink-o', '0'); return; }
      var pad = 12;
      ink.style.setProperty('--nv-ink-x', (a.offsetLeft + pad) + 'px');
      ink.style.setProperty('--nv-ink-w', Math.max(0, a.offsetWidth - pad * 2) + 'px');
      ink.style.setProperty('--nv-ink-o', '1');
    }
    function rest() { moveTo(current); }
    for (var j = 0; j < links.length; j++) {
      links[j].addEventListener('mouseenter', function () { moveTo(this); });
      links[j].addEventListener('focus', function () { moveTo(this); });
    }
    nav.addEventListener('mouseleave', rest);
    nav.addEventListener('focusout', function (e) { if (!nav.contains(e.relatedTarget)) rest(); });
    window.addEventListener('resize', rest, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(rest);
    // язык мог поменять ширину пунктов
    window.addEventListener('eduspace:localeChanged', function () { setTimeout(rest, 60); });
    rest();
  }

  /* ---------- 2. Шапка при прокрутке ---------- */
  function initScrollState() {
    var ticking = false;
    function update() {
      ticking = false;
      root.classList.toggle('nv-scrolled', window.scrollY > 8);
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------- 3. Появление блоков ---------- */
  function initReveal() {
    if (!root.classList.contains('nv-motion')) return;
    var sel = '.section-head, .nv-index > li, .course-grid > .card, .tool-card, .cta-band, .nv-specs > div, .footer-grid > *, main section > .grid > *, main > section > div > .grid > *, [data-nv-reveal]';
    var nodes = document.querySelectorAll(sel);
    if (!nodes.length) return;
    var vh = window.innerHeight || 800;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    var groupIdx = new Map();
    Array.prototype.forEach.call(nodes, function (el) {
      // то, что уже на экране, не прячем — никаких «вспышек» при загрузке
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.92) return;
      var parent = el.parentElement;
      var n = groupIdx.get(parent) || 0;
      groupIdx.set(parent, n + 1);
      el.style.setProperty('--nv-i', String(Math.min(n, 6)));
      el.classList.add('nv-reveal');
      io.observe(el);
    });
    // страховка: если что-то не попало в наблюдатель — показать через 4 с
    setTimeout(function () {
      var hidden = document.querySelectorAll('.nv-reveal:not(.is-in)');
      Array.prototype.forEach.call(hidden, function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < (window.innerHeight || 800)) el.classList.add('is-in');
      });
    }, 4000);
  }

  /* ---------- 4. Шкала специальностей ---------- */
  var SPECIALTIES = [
    { id: 'it', name: 'Веб-дизайн', nameKk: 'Веб-дизайн', meta: '20 уроков · Figma, Grid, JS', metaKk: '20 сабақ · Figma, Grid, JS', color: '--nv-sp-it' },
    { id: 'graphic_design', name: 'Графический дизайн', nameKk: 'Графикалық дизайн', meta: '20 уроков · Типографика, CMYK', metaKk: '20 сабақ · Типографика, CMYK', color: '--nv-sp-graphic' },
    { id: 'autoelectric', name: 'Автоэлектрика', nameKk: 'Автоэлектрика', meta: '20 уроков · CAN-Bus, OBD-II', metaKk: '20 сабақ · CAN-Bus, OBD-II', color: '--nv-sp-elec' },
    { id: 'hvac', name: 'Холодильное (HVAC)', nameKk: 'Тоңазытқыш (HVAC)', meta: '20 уроков · Цикл, Superheat', metaKk: '20 сабақ · Цикл, Superheat', color: '--nv-sp-hvac' },
    { id: 'automechanic', name: 'Автомеханика', nameKk: 'Автомеханика', meta: '20 уроков · ДВС, ГРМ, тормоза', metaKk: '20 сабақ · ІЖҚ, ГТМ, тежегіштер', color: '--nv-sp-mech' }
  ];
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    return n;
  }
  function polar(r, deg) {
    var a = (deg - 90) * Math.PI / 180;
    return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
  }
  function arcPath(r, a0, a1) {
    var p0 = polar(r, a0), p1 = polar(r, a1);
    return 'M' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + ' A' + r + ' ' + r + ' 0 0 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2);
  }
  function isKk() { return (root.getAttribute('lang') || '').toLowerCase().indexOf('kk') === 0; }

  function initDial(host) {
    if (!host || host.querySelector('svg')) return;
    var svg = el('svg', { viewBox: '0 0 400 400', role: 'group', 'aria-label': 'Шкала специальностей: 5 направлений по 20 уроков' });
    svg.appendChild(el('circle', { class: 'nv-ring', cx: 200, cy: 200, r: 196 }));
    svg.appendChild(el('circle', { class: 'nv-ring nv-ring--dash', cx: 200, cy: 200, r: 132 }));
    svg.appendChild(el('circle', { class: 'nv-ring', cx: 200, cy: 200, r: 96 }));

    var SECTOR = 72, GAP = 6;
    var groups = [];
    var k = 0;
    SPECIALTIES.forEach(function (sp, i) {
      var g = el('g', { class: 'nv-sector', 'data-sp': sp.id });
      g.style.setProperty('--sp', 'var(' + sp.color + ')');
      var a0 = i * SECTOR + GAP / 2, a1 = (i + 1) * SECTOR - GAP / 2;
      for (var t = 0; t < 20; t++) {
        var ang = a0 + (a1 - a0) * (t / 19);
        var major = t % 5 === 0;
        var p0 = polar(major ? 150 : 158, ang), p1 = polar(180, ang);
        var line = el('line', { class: 'nv-tick' + (major ? ' is-major' : ''), x1: p0[0].toFixed(2), y1: p0[1].toFixed(2), x2: p1[0].toFixed(2), y2: p1[1].toFixed(2) });
        line.style.setProperty('--k', String(k++));
        g.appendChild(line);
      }
      g.appendChild(el('path', { class: 'nv-sector-arc', d: arcPath(188, a0, a1) }));
      var mid = polar(118, (a0 + a1) / 2);
      var num = el('text', { class: 'nv-sector-num', x: mid[0].toFixed(1), y: mid[1].toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'middle' });
      num.textContent = '0' + (i + 1);
      g.appendChild(num);
      var link = el('a', { href: 'learn.html?course=' + sp.id, 'aria-label': sp.name + ' — 20 уроков' });
      link.appendChild(el('path', { class: 'nv-sector-hit', d: arcPath(162, a0, a1) }));
      g.appendChild(link);
      svg.appendChild(g);
      groups.push({ g: g, sp: sp, mid: (a0 + a1) / 2, link: link });
    });

    var needle = el('g', { class: 'nv-needle' });
    needle.appendChild(el('line', { x1: 200, y1: 104, x2: 200, y2: 142 }));
    needle.appendChild(el('circle', { cx: 200, cy: 96, r: 3.5 }));
    svg.appendChild(needle);
    host.insertBefore(svg, host.firstChild);
    // вступление: стрелка проходит шкалу и встаёт в ноль
    if (!reduce) {
      needle.style.transition = 'none';
      needle.style.transform = 'rotate(-300deg)';
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        needle.style.transition = 'transform 1400ms cubic-bezier(0.16, 1, 0.3, 1)';
        needle.style.transform = 'rotate(0deg)';
        setTimeout(function () { needle.style.transition = ''; }, 1500);
      }); });
    }

    var out = host.querySelector('.nv-dial__readout');
    var idxEl = out && out.querySelector('.nv-dial__idx');
    var nameEl = out && out.querySelector('.nv-dial__name');
    var metaEl = out && out.querySelector('.nv-dial__meta');
    function readDefaults() { return out ? { idx: idxEl.textContent, name: nameEl.textContent, meta: metaEl.textContent } : null; }
    var defaults = readDefaults();
    // i18n переводит исходный текст после загрузки — запоминаем актуальный
    window.addEventListener('eduspace:localeChanged', function () { if (!active) setTimeout(function () { defaults = readDefaults(); }, 80); });
    var active = null, swapTimer = 0;

    function setReadout(idx, name, meta) {
      if (!out) return;
      out.classList.add('is-swap');
      clearTimeout(swapTimer);
      swapTimer = setTimeout(function () {
        idxEl.textContent = idx; nameEl.textContent = name; metaEl.textContent = meta;
        out.classList.remove('is-swap');
      }, reduce ? 0 : 150);
    }
    function activate(item) {
      if (active === item) return;
      if (active) active.g.classList.remove('is-active');
      active = item;
      if (item) {
        item.g.classList.add('is-active');
        host.setAttribute('data-active', item.sp.id);
        needle.style.transform = 'rotate(' + item.mid + 'deg)';
        var i = groups.indexOf(item);
        var kk = isKk();
        var nm = kk ? item.sp.nameKk : item.sp.name, mt = kk ? item.sp.metaKk : item.sp.meta;
        setReadout('0' + (i + 1) + ' / 05', nm, mt);
      } else {
        host.removeAttribute('data-active');
        needle.style.transform = 'rotate(0deg)';
        if (defaults) setReadout(defaults.idx, defaults.name, defaults.meta);
      }
    }
    groups.forEach(function (item) {
      item.link.addEventListener('mouseenter', function () { activate(item); });
      item.link.addEventListener('focus', function () { activate(item); });
      item.link.addEventListener('blur', function () { activate(null); });
    });
    svg.addEventListener('mouseleave', function () { activate(null); });

    // Список специальностей на странице тоже управляет шкалой
    var rows = document.querySelectorAll('.nv-index [data-sp]');
    Array.prototype.forEach.call(rows, function (row) {
      var id = row.getAttribute('data-sp');
      var item = groups.filter(function (x) { return x.sp.id === id; })[0];
      if (!item) return;
      row.addEventListener('mouseenter', function () { activate(item); });
      row.addEventListener('mouseleave', function () { activate(null); });
    });
  }


  /* ---------- 5. Hero: свет под курсором и лёгкий параллакс ---------- */
  function initHeroMotion() {
    var hero = document.querySelector('.nv-hero');
    if (!hero || reduce) return;
    var dial = hero.querySelector('.nv-dial');
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    var raf = 0, px = 0, py = 0;
    if (fine) {
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        px = e.clientX - r.left; py = e.clientY - r.top;
        if (!raf) raf = requestAnimationFrame(function () {
          raf = 0;
          hero.style.setProperty('--nv-px', px + 'px');
          hero.style.setProperty('--nv-py', py + 'px');
        });
      }, { passive: true });
      hero.addEventListener('pointerenter', function () { hero.classList.add('is-lit'); });
      hero.addEventListener('pointerleave', function () { hero.classList.remove('is-lit'); });
    }
    if (dial && window.innerWidth > 1024) {
      var ticking = false;
      window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          ticking = false;
          var y = window.scrollY;
          if (y > window.innerHeight * 1.2) return;
          dial.style.setProperty('--nv-par', Math.round(y * 0.08) + 'px');
        });
      }, { passive: true });
    }
  }

  /* ---------- 6. Полоса перехода между страницами ---------- */
  function initNavProgress() {
    if (reduce) return;
    var bar = document.createElement('div');
    bar.className = 'nv-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|javascript:)/i.test(href)) return;
      var u;
      try { u = new URL(a.href, location.href); } catch (err) { return; }
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      bar.classList.remove('is-run'); void bar.offsetWidth; bar.classList.add('is-run');
    });
    window.addEventListener('pageshow', function () { bar.classList.remove('is-run'); });
  }

  /* ---------- 7. Награды: вспышка-риски при успехе ---------- */
  function initRewards() {
    var last = null;
    document.addEventListener('pointerdown', function (e) { last = { x: e.clientX, y: e.clientY, t: Date.now() }; }, { passive: true });
    document.addEventListener('amk:sfx', function (e) {
      if (!e.detail || e.detail.kind !== 'success' || reduce) return;
      var p = last && Date.now() - last.t < 5000 ? last : { x: window.innerWidth / 2, y: window.innerHeight * 0.45 };
      var b = document.createElement('div');
      b.className = 'nv-burst';
      b.style.left = p.x + 'px';
      b.style.top = p.y + 'px';
      for (var i = 0; i < 12; i++) {
        var t = document.createElement('i');
        t.style.setProperty('--a', (i * 30) + 'deg');
        b.appendChild(t);
      }
      document.body.appendChild(b);
      setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 800);
    });
  }

  /* ---------- 8. 3D-студия: мягкая перебивка при смене профессии ---------- */
  function initStudioSwitch() {
    var vp = document.getElementById('s3d-viewport');
    if (!vp) return;
    document.addEventListener('click', function (e) {
      var tab = e.target && e.target.closest ? e.target.closest('.s3d-prof-tab') : null;
      if (!tab || tab.classList.contains('is-active')) return;
      vp.classList.add('nv-switching');
      setTimeout(function () { vp.classList.remove('nv-switching'); }, 320);
    }, true); // фаза перехвата: до того, как студия пометит вкладку активной
  }

  function boot() {
    initNavInk(document.querySelector('.topbar nav'));
    initNavInk(document.querySelector('body > header nav.hidden'));
    initScrollState();
    initReveal();
    initDial(document.querySelector('[data-nv-dial]'));
    initHeroMotion();
    initNavProgress();
    initRewards();
    initStudioSwitch();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
