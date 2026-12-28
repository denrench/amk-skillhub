/*
 * AMK SkillHub · движок уроков v2 (lesson.html)
 *
 * Урок — файл js/lessons/<spec>/<nn>.js, который вызывает AMKLessonV2.define({...}).
 * Список готовых уроков — LearningPath.V2 (js/learning-path.js); старый плеер перенаправляет сюда.
 *
 * Блоки (тип → рендерер в js/lesson/blocks.js): intro, mission, theory, lab, workshop3d, practice, challenge, review.
 * Набор и порядок блоков у каждого урока свой.
 *
 * Состояние: localStorage['amk_lesson_v2:<spec>:<n>'] = { blocks:{ id:{done,score,mistakes,data} }, cur, elapsed }.
 * Оценка: AMKGrades.save (та же зачётка, что у старого плеера → lesson_progress в облаке).
 */
(function () {
  'use strict';
  const K = window.LKit;
  const { h, esc } = K;

  const ICONS = {
    intro: 'M4 12h16M12 4v16', mission: 'M5 21V4h11l-2 4 2 4H5', theory: 'M4 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4zM20 5h-7a3 3 0 0 0-3 3',
    lab: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3', workshop3d: 'M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7',
    practice: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', challenge: 'M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z', review: 'M9 12l2 2 4-4M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18'
  };
  const LABEL = { intro: 'Введение', mission: 'Миссия', theory: 'Теория', lab: 'Лаборатория', workshop3d: '3D-мастерская', practice: 'Практика', challenge: 'Испытание', review: 'Итог' };
  const WEIGHTS = { theory: 10, lab: 10, workshop3d: 10, practice: 35, challenge: 15, review: 20 };

  const registry = {};
  const renderers = {};
  let L = null;
  let S = null;
  let ui = {};
  let cleanup = null;

  function icon(type) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" class="lv-ico"><path d="${ICONS[type] || ICONS.intro}"/></svg>`;
  }

  const stateKey = () => `amk_lesson_v2:${L.spec}:${L.num}`;
  function loadState() {
    try { S = JSON.parse(localStorage.getItem(stateKey()) || 'null'); } catch (e) { S = null; }
    if (!S || typeof S !== 'object') S = { blocks: {}, cur: 0, elapsed: 0, mistakes: [] };
    S.blocks = S.blocks || {};
    S.mistakes = S.mistakes || [];
  }
  function saveState() {
    try { localStorage.setItem(stateKey(), JSON.stringify(S)); } catch (e) {}
  }
  const bs = (b) => S.blocks[b.id] || (S.blocks[b.id] = { done: false, score: null, mistakes: [], data: {} });

  function firstOpen() {
    const i = L.blocks.findIndex((b) => !bs(b).done);
    return i < 0 ? L.blocks.length - 1 : i;
  }
  const unlocked = (i) => i <= firstOpen() || bs(L.blocks[i]).done || (L.blocks[i - 1] && bs(L.blocks[i - 1]).done);

  /* ── Время работы: считается только пока вкладка видима ── */
  let tickT = null;
  let lastTick = Date.now();
  function startClock() {
    lastTick = Date.now();
    tickT = setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === 'visible') S.elapsed = (S.elapsed || 0) + Math.min(5, (now - lastTick) / 1000);
      lastTick = now;
      if (ui.clock) {
        const m = Math.floor(S.elapsed / 60);
        ui.clock.textContent = `${m} мин`;
      }
    }, 1000);
    setInterval(saveState, 10000);
    window.addEventListener('pagehide', saveState);
  }

  /* ── Итоговая оценка урока ── */
  function scoreLesson() {
    let wSum = 0;
    let acc = 0;
    const breakdown = {};
    L.blocks.forEach((b) => {
      const w = b.weight != null ? b.weight : WEIGHTS[b.type];
      const st = bs(b);
      if (!w || st.score == null) return;
      wSum += w;
      acc += w * st.score;
      breakdown[b.type] = Math.round(st.score * 100);
    });
    const pct = wSum ? Math.round(acc / wSum * 100) : 0;
    let g = pct >= 85 ? 5 : pct >= 70 ? 4 : pct >= 50 ? 3 : 2;
    const pr = L.blocks.find((b) => b.type === 'practice');
    const prG = pr && bs(pr).data && bs(pr).data.evaluation ? bs(pr).data.evaluation.grade_5 : null;
    // Итог не может быть выше оценки за практику больше чем на балл: урок сдают руками, а не тестом
    if (prG) g = Math.min(g, prG + 1);
    if (prG === 2) g = Math.min(g, 3);
    return { pct, grade: g, breakdown, practiceGrade: prG };
  }

  /* ── API для рендереров блоков ── */
  function apiFor(b, i, host) {
    const st = bs(b);
    return {
      lesson: L, block: b, index: i, host, state: st.data,
      done: st.done,
      save() { saveState(); },
      complete(res) {
        res = res || {};
        const was = st.done;
        st.done = true;
        if (res.score != null) st.score = Math.max(0, Math.min(1, Number(res.score)));
        if (res.mistakes && res.mistakes.length) {
          st.mistakes = res.mistakes.slice(0, 20);
          res.mistakes.forEach((m) => { if (!S.mistakes.includes(m)) S.mistakes.push(m); });
          S.mistakes = S.mistakes.slice(-30);
        }
        if (b.type === 'theory' && window.LearningPath) window.LearningPath.markChapterRead(L.spec, L.num);
        saveState();
        renderRail();
        renderFooter();
        if (!was) {
          K.announce(`Блок «${b.title || LABEL[b.type]}» пройден`);
          ui.app.classList.add('lv-pulse');
          setTimeout(() => ui.app.classList.remove('lv-pulse'), 700);
        }
      },
      mistake(detail) { if (window.AMKMentor) window.AMKMentor.noteMistake(detail); },
      focus(obj) { if (window.AMKMentor) window.AMKMentor.setFocus(obj); },
      elapsed: () => Math.round(S.elapsed || 0),
      score: scoreLesson,
      allState: () => S,
      blockState: (id) => S.blocks[id] || null,
      go: (k) => show(k),
      next: () => show(Math.min(L.blocks.length - 1, i + 1)),
      fullscreen: (el) => toggleFull(el)
    };
  }

  function toggleFull(el) {
    const on = !el.classList.contains('lv-full');
    el.classList.toggle('lv-full', on);
    document.body.classList.toggle('lv-has-full', on);
    if (on) {
      const esc = (e) => { if (e.key === 'Escape') { toggleFull(el); document.removeEventListener('keydown', esc); } };
      document.addEventListener('keydown', esc);
    }
    window.dispatchEvent(new Event('resize'));
    return on;
  }

  /* ── Крупный текст для проектора и доски; выбор запоминается на этом устройстве ── */
  const BOARD_KEY = 'amk_lesson_board';
  function boardButton() {
    const btn = h('button.lv-board-btn', { type: 'button', title: 'Крупный текст для проектора и доски' }, 'Для доски');
    const apply = (on) => {
      document.body.classList.toggle('lv-board', on);
      btn.setAttribute('aria-pressed', String(on));
      window.dispatchEvent(new Event('resize'));
    };
    let on = false;
    try { on = localStorage.getItem(BOARD_KEY) === '1'; } catch (e) {}
    apply(on);
    btn.addEventListener('click', () => {
      on = !on;
      try { localStorage.setItem(BOARD_KEY, on ? '1' : '0'); } catch (e) {}
      apply(on);
      // На доске панель наставника легла бы поверх урока — прячем, открыть можно кнопкой
      if (on && window.AMKMentor && document.querySelector('.lv-mentor.is-open')) window.AMKMentor.toggle(false);
    });
    return btn;
  }

  /* ── Оболочка ── */
  function shell() {
    const app = document.getElementById('lv-app');
    app.innerHTML = '';
    const spec = (window.AMKProgress && window.AMKProgress.SPECS[L.spec]) || { name: L.spec, short: '' };
    ui.app = app;
    app.dataset.spec = L.spec;
    ui.rail = h('nav.lv-rail', { 'aria-label': 'Блоки урока' });
    ui.stage = h('section.lv-stage', { tabindex: '-1', 'aria-live': 'off' });
    ui.foot = h('div.lv-foot');
    ui.clock = h('span.lv-clock', '0 мин');
    ui.ring = h('div.lv-ring', { role: 'img' });
    const head = h('header.lv-head',
      h('a.lv-back', { href: `tasks.html?specialty=${encodeURIComponent(L.spec)}`, 'aria-label': 'К урокам специальности' }, '←'),
      h('div.lv-head-main',
        h('div.lv-eyebrow', h('span.lv-spec', spec.name), h('span', `Урок ${L.num}`), L.level ? h('span', L.level) : null, L.minutes ? h('span', `≈ ${L.minutes} мин`) : null),
        h('h1.lv-title', L.title)),
      h('div.lv-head-side',
        ui.clock,
        h('button.lv-integrity', { type: 'button', 'data-amk-integrity-badge': '', title: 'Контроль самостоятельности', onclick: () => window.AMKAntiCheat && window.AMKAntiCheat.openProctorLogModal && window.AMKAntiCheat.openProctorLogModal() },
          h('span', { 'data-amk-integrity-score': '' }, '100%')),
        ui.ring,
        boardButton(),
        h('button.lv-mentor-btn', { type: 'button', 'aria-controls': 'lv-mentor', onclick: () => window.AMKMentor && window.AMKMentor.toggle() }, 'Наставник')));
    const body = h('div.lv-body', ui.rail, h('main.lv-main', ui.stage, ui.foot));
    app.append(head, body);
    // Высота шапки — для липких рельса и наставника (на телефоне заголовок в две строки)
    const setH = () => app.style.setProperty('--lv-head-h', head.offsetHeight + 'px');
    if (window.ResizeObserver) new ResizeObserver(setH).observe(head);
    setH();
    // Переключатель темы из theme.js — в шапку урока
    const slot = document.getElementById('theme-switch-slot');
    if (slot) head.querySelector('.lv-head-side').insertBefore(slot, ui.ring);
    // Термины: подсказка по клику/наведению
    app.addEventListener('click', (e) => {
      const t = e.target.closest('[data-term]');
      document.querySelectorAll('.lv-term-pop').forEach((p) => p.remove());
      if (!t) return;
      const pop = h('div.lv-term-pop', { role: 'tooltip', html: `<b>${esc(t.textContent)}</b>${esc(t.dataset.term)}` });
      document.body.append(pop);
      const r = t.getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, r.left)) + 'px';
      pop.style.top = (r.bottom + window.scrollY + 6) + 'px';
    });
    app.addEventListener('lk:mistake', (e) => { if (window.AMKMentor) window.AMKMentor.noteMistake(e.detail); });
  }

  function renderRail() {
    const cur = S.cur;
    const done = L.blocks.filter((b) => bs(b).done).length;
    const pct = Math.round(done / L.blocks.length * 100);
    ui.ring.style.setProperty('--p', pct);
    ui.ring.setAttribute('aria-label', `Пройдено ${pct}%`);
    ui.ring.innerHTML = `<span>${pct}%</span>`;
    ui.rail.innerHTML = '';
    const list = h('ol.lv-steps');
    L.blocks.forEach((b, i) => {
      const st = bs(b);
      const open = unlocked(i);
      const btn = h('button.lv-step', {
        type: 'button', disabled: !open, 'aria-current': i === cur ? 'step' : null,
        title: open ? '' : 'Откроется после предыдущего блока', onclick: () => show(i)
      });
      btn.innerHTML = `${icon(b.type)}<span class="lv-step-t"><small>${esc(LABEL[b.type] || b.type)}</small>${esc(b.title || '')}</span>${st.done ? '<span class="lv-step-ok" aria-label="пройдено">✓</span>' : (!open ? '<span class="lv-step-lock" aria-hidden="true">🔒</span>' : '')}`;
      btn.classList.toggle('is-done', st.done);
      btn.classList.toggle('is-cur', i === cur);
      list.append(h('li', btn));
    });
    ui.rail.append(list, h('div.lv-rail-bar', h('div', { style: { width: pct + '%' } })));
  }

  function renderFooter() {
    const i = S.cur;
    const b = L.blocks[i];
    ui.foot.innerHTML = '';
    const prev = h('button.lv-nav', { type: 'button', disabled: i === 0, onclick: () => show(i - 1) }, '← Назад');
    const isLast = i === L.blocks.length - 1;
    const can = bs(b).done && !isLast;
    const next = h('button.lv-nav.lv-nav--primary', { type: 'button', disabled: !can, onclick: () => show(i + 1) },
      isLast ? 'Урок завершён' : (bs(b).done ? `Далее: ${LABEL[L.blocks[i + 1].type]} →` : 'Выполните блок, чтобы продолжить'));
    if (isLast && !bs(b).done) next.textContent = 'Завершите итоговую проверку';
    ui.foot.append(prev, h('span.lv-foot-mid', `${i + 1} / ${L.blocks.length}`), next);
  }

  function show(i) {
    if (i < 0 || i >= L.blocks.length || !unlocked(i)) return;
    if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
    S.cur = i;
    saveState();
    const b = L.blocks[i];
    const host = h('div.lv-block', { 'data-type': b.type });
    const head = h('div.lv-block-head', h('span.lv-kicker', `${LABEL[b.type] || b.type}`), b.title ? h('h2.lv-h2', b.title) : null, b.lead ? h('p.lv-lead', { html: b.lead }) : null);
    host.append(head);
    const body = h('div.lv-block-body');
    host.append(body);
    ui.stage.innerHTML = '';
    ui.stage.append(host);
    if (!K.reduce()) { host.classList.add('lv-enter'); requestAnimationFrame(() => host.classList.remove('lv-enter')); }
    const fn = renderers[b.type];
    if (!fn) body.append(h('p', `Неизвестный тип блока: ${b.type}`));
    else {
      try { cleanup = fn(body, b, apiFor(b, i, host)) || null; } catch (e) { console.error(e); body.append(h('p.lv-err', 'Блок не открылся: ' + e.message)); }
    }
    if (window.AMKMentor) window.AMKMentor.setBlock(b, i);
    renderRail();
    renderFooter();
    ui.stage.focus({ preventScroll: true });
    if (window.scrollY > 120) window.scrollTo({ top: 0, behavior: K.reduce() ? 'auto' : 'smooth' });
    const q = new URLSearchParams(location.search);
    q.set('b', b.id);
    history.replaceState(null, '', '?' + q.toString());
  }

  function define(lesson) {
    lesson.blocks.forEach((b, i) => { b.id = b.id || `${b.type}${i}`; });
    registry[`${lesson.spec}:${lesson.num}`] = lesson;
  }

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = () => rej(new Error('не загрузился ' + src));
      document.head.appendChild(s);
    });
  }

  async function boot() {
    const q = new URLSearchParams(location.search);
    const spec = q.get('spec');
    const num = Number(q.get('n'));
    const app = document.getElementById('lv-app');
    const v = window.LearningPath && window.LearningPath.V2 && window.LearningPath.V2[`${spec}:${num}`];
    if (!spec || !num || !v) {
      app.innerHTML = `<main class="lv-empty"><h1>Урок не найден</h1><p>Этого урока нет в новом формате.</p><a class="lv-nav lv-nav--primary" href="lesson_player.html?catalog=1&specialty=${encodeURIComponent(spec || 'it')}&task=${num || 1}&legacy=1">Открыть урок в прежнем плеере</a></main>`;
      return;
    }
    try {
      await loadScript(`js/lessons/${spec}/${String(num).padStart(2, '0')}.js?v=${v}`);
    } catch (e) {
      app.innerHTML = `<main class="lv-empty"><h1>Не удалось загрузить урок</h1><p>${esc(e.message)}. Проверьте соединение и обновите страницу.</p></main>`;
      return;
    }
    L = registry[`${spec}:${num}`];
    if (!L) { app.innerHTML = '<main class="lv-empty"><h1>Урок повреждён</h1></main>'; return; }
    document.title = `${L.title} · Урок ${num} · AMK SkillHub`;
    loadState();
    shell();
    if (window.AMKMentor) window.AMKMentor.init(L, { state: () => S, score: scoreLesson });
    startClock();
    const want = q.get('b');
    const wi = want ? L.blocks.findIndex((b) => b.id === want) : -1;
    show(wi >= 0 && unlocked(wi) ? wi : Math.min(S.cur || 0, firstOpen()));
  }

  window.AMKLessonV2 = {
    define, boot,
    block: (type, fn) => { renderers[type] = fn; },
    get: () => L,
    score: scoreLesson,
    LABEL, WEIGHTS
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => boot());
  else setTimeout(boot, 0);
})();
