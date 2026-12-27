/*
 * AMK SkillHub · уроки v2 — рендереры блоков
 * Каждый: (el, block, api) → cleanup?()
 */
(function () {
  'use strict';
  const K = window.LKit;
  const { h, esc } = K;
  const E = window.AMKLessonV2;

  const fsBtn = (api, target) => h('button.lv-fs', { type: 'button', 'aria-pressed': 'false', onclick: (e) => {
    const on = api.fullscreen(target);
    e.currentTarget.setAttribute('aria-pressed', String(on));
    e.currentTarget.textContent = on ? 'Свернуть' : 'На весь экран';
  } }, 'На весь экран');

  const dataPlate = (rows) => h('dl.lv-plate', rows.map(([k, v]) => h('div', h('dt', k), h('dd', { html: v }))));

  /* ── INTRO: реальная ситуация + прогноз (не оценивается) ── */
  E.block('intro', (el, b, api) => {
    const c = b.case || {};
    const card = h('article.lv-case',
      c.who ? h('div.lv-case-who', h('span.lv-avatar', (c.who || '?').slice(0, 1)), h('div', h('b', c.who), c.where ? h('small', c.where) : null)) : null,
      h('blockquote.lv-case-q', { html: c.text || '' }),
      c.data ? dataPlate(c.data) : null);
    el.append(card);
    if (b.goal) el.append(h('p.lv-goal', h('b', 'Цель урока: '), b.goal));
    if (b.outcomes) el.append(h('ul.lv-outcomes', b.outcomes.map((o) => h('li', { html: o }))));
    if (b.predict) {
      const box = h('div.lv-predict', h('div.lv-kicker2', 'Ваш прогноз — до теории. Не оценивается, вернёмся к нему в конце.'));
      el.append(box);
      const opts = h('div.lk-opts');
      b.predict.options.forEach((o, i) => {
        const btn = h('button.lk-opt', { type: 'button', html: o, 'aria-pressed': api.state.predict === i ? 'true' : 'false' });
        if (api.state.predict === i) btn.classList.add('is-sel');
        btn.addEventListener('click', () => {
          api.state.predict = i;
          opts.querySelectorAll('button').forEach((x) => { x.classList.remove('is-sel'); x.setAttribute('aria-pressed', 'false'); });
          btn.classList.add('is-sel');
          btn.setAttribute('aria-pressed', 'true');
          api.complete({});
        });
        opts.append(btn);
      });
      box.append(h('p.lk-q', { html: b.predict.q }), opts);
    } else {
      el.append(h('button.lv-nav.lv-nav--primary', { type: 'button', onclick: () => { api.complete({}); api.next(); } }, 'Начать'));
    }
  });

  /* ── MISSION: роль, задача, результат, допуск по безопасности ── */
  E.block('mission', (el, b, api) => {
    el.append(h('div.lv-mission',
      h('div.lv-mission-role', h('small', 'Ваша роль'), h('b', b.role || '')),
      h('div.lv-mission-task', { html: b.task || '' }),
      b.deliverable ? h('div.lv-mission-out', h('small', 'Результат работы'), h('div', { html: b.deliverable })) : null));
    if (b.tools) el.append(h('div.lv-tools', h('small', 'Инструмент и оборудование'), h('ul', b.tools.map((t) => h('li', t)))));
    let checks = [];
    if (b.safety && b.safety.length) {
      const box = h('fieldset.lv-safety', h('legend', 'Допуск: отметьте каждое правило'));
      b.safety.forEach((s, i) => {
        const id = `saf-${i}`;
        const cb = h('input', { type: 'checkbox', id });
        if (api.done) cb.checked = true;
        checks.push(cb);
        cb.addEventListener('change', upd);
        box.append(h('label.lv-check', { for: id }, cb, h('span', { html: s })));
      });
      el.append(box);
    }
    const go = h('button.lv-nav.lv-nav--primary', { type: 'button' }, api.done ? 'Миссия принята ✓' : 'Принять миссию');
    function upd() { go.disabled = checks.some((c) => !c.checked); }
    upd();
    go.addEventListener('click', () => { api.complete({}); api.next(); });
    el.append(go);
  });

  /* ── THEORY: последовательные шаги с мини-проверкой ── */
  E.block('theory', (el, b, api) => {
    const st = api.state;
    st.open = Math.max(1, st.open || 1);
    st.scores = st.scores || {};
    const list = h('ol.lv-theory');
    el.append(list);
    const total = b.steps.length;
    const prog = h('div.lv-tprog');
    el.prepend(prog);
    function updProg() {
      prog.innerHTML = '';
      b.steps.forEach((s, i) => prog.append(h('span', { class: i < st.open ? 'on' : '', title: s.h })));
    }
    function finish() {
      const sc = b.steps.map((s, i) => (s.check ? (st.scores[i] != null ? st.scores[i] : 0) : null)).filter((x) => x != null);
      api.complete({ score: sc.length ? sc.reduce((a, c) => a + c, 0) / sc.length : 1, mistakes: st.mistakes || [] });
    }
    function draw(i) {
      const s = b.steps[i];
      const li = h('li.lv-tstep', { id: `t-${i}` },
        h('div.lv-tstep-n', String(i + 1).padStart(2, '0')),
        h('div.lv-tstep-body',
          h('h3.lv-h3', s.h),
          h('div.lv-prose', { html: s.html }),
          s.figure ? h('figure.lv-fig', { html: s.figure }) : null,
          s.note ? h('aside.lv-note', { html: s.note }) : null));
      list.append(li);
      const body = li.querySelector('.lv-tstep-body');
      const proceed = () => {
        if (i + 1 < total) {
          if (st.open < i + 2) { st.open = i + 2; api.save(); }
          if (!list.querySelector(`#t-${i + 1}`)) {
            draw(i + 1);
            const nx = list.querySelector(`#t-${i + 1}`);
            if (nx && !K.reduce()) nx.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        } else finish();
        updProg();
      };
      if (s.check) {
        const qb = h('div.lv-tcheck', h('div.lv-kicker2', 'Проверьте себя'));
        body.append(qb);
        if (st.scores[i] != null) {
          qb.append(h('p.lk-fb.is-ok', { html: `<b>Пройдено.</b> ${s.check.explain || ''}` }));
          if (i + 1 < st.open && !list.querySelector(`#t-${i + 1}`)) setTimeout(() => draw(i + 1), 0);
          else if (i + 1 === total && !api.done) finish();
        } else {
          K.quiz(qb, s.check, (r) => {
            st.scores[i] = r.score;
            if (r.mistakes.length) st.mistakes = (st.mistakes || []).concat(r.mistakes);
            api.save();
            setTimeout(proceed, K.reduce() ? 0 : 350);
          });
        }
        api.focus({ step: s.h, check: K.stripTags(s.check.q) });
      } else {
        const nb = h('button.lv-nav', { type: 'button' }, i + 1 < total ? 'Дальше' : 'Теория пройдена');
        if (i + 1 < st.open || (i + 1 === total && api.done)) nb.disabled = true;
        nb.addEventListener('click', () => { nb.disabled = true; proceed(); });
        body.append(nb);
        if (i + 1 < st.open && !list.querySelector(`#t-${i + 1}`)) setTimeout(() => draw(i + 1), 0);
      }
    }
    draw(0);
    updProg();
    api.focus({ step: b.steps[0].h });
  });

  /* ── LAB: интерактивная лаборатория урока (своя для темы) ── */
  E.block('lab', (el, b, api) => {
    const frame = h('div.lv-lab');
    const bar = h('div.lv-lab-bar', h('span', b.caption || 'Лаборатория'), fsBtn(api, frame));
    const stage = h('div.lv-lab-stage');
    frame.append(bar, stage);
    el.append(frame);
    if (b.task) el.prepend(h('div.lv-task', { html: b.task }));
    const labApi = {
      K, state: api.state, save: api.save,
      complete: (r) => api.complete(r || { score: 1 }),
      focus: api.focus, done: api.done
    };
    const res = b.bench ? K.bench(stage, b.bench, labApi) : b.circuit ? K.circuit(stage, b.circuit, labApi) : b.scope ? K.scope(stage, b.scope, labApi) : b.code ? K.code(stage, b.code, labApi) : b.panel ? K.panel(stage, b.panel, labApi) : b.render(stage, labApi);
    return res && res.destroy;
  });

  // Three.js и сцены уроков грузятся только когда студент открыл 3D-блок
  let l3dP = null;
  function ensure3D(withThree) {
    if (window.AMKLesson3D && (window.THREE || !withThree)) return Promise.resolve();
    if (l3dP) return l3dP;
    const load = (src) => new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = () => rej(new Error('не загрузился ' + src));
      document.head.appendChild(s);
    });
    // Без WebGL Three.js не нужен: сцена урока покажет текстовый разбор шагов
    l3dP = (window.THREE || !withThree ? Promise.resolve() : load('js/vendor/three.min.js'))
      .then(() => (window.AMKLesson3D ? null : load('js/lesson-3d-demo.js?v=61')))
      .catch((e) => { l3dP = null; throw e; });
    return l3dP;
  }

  /* ── 3D WORKSHOP: модель + задания «найдите деталь» ── */
  E.block('workshop3d', (el, b, api) => {
    const frame = h('div.lv-3d');
    const bar = h('div.lv-lab-bar', h('span', b.caption || '3D-модель: вращайте, приближайте, нажимайте на детали'), fsBtn(api, frame));
    const mount = h('div.lv-3d-mount');
    frame.append(bar, mount);
    const tasks = b.tasks || [];
    const st = api.state;
    st.k = st.k || 0;
    st.wrong = st.wrong || 0;
    const taskBox = h('div.lv-3d-task', { 'aria-live': 'polite' });
    el.append(frame, taskBox);
    let gl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
    let model = null;
    const finish = () => api.complete({ score: tasks.length ? Math.max(0.3, 1 - st.wrong * 0.12) : 1, mistakes: st.mistakeList || [] });
    function drawTask(msg, ok) {
      taskBox.innerHTML = '';
      if (msg) {
        const fb = h('div.lk-fb', { html: msg });
        fb.classList.add(ok ? 'is-ok' : 'is-bad');
        taskBox.append(fb);
      }
      if (!tasks.length) {
        if (!api.done) taskBox.append(h('button.lv-nav.lv-nav--primary', { type: 'button', onclick: () => finish() }, 'Модель изучена'));
        return;
      }
      if (st.k >= tasks.length) {
        taskBox.append(h('div.lk-fb.is-ok', { html: `<b>Все задания на модели выполнены.</b> Ошибочных выборов: ${st.wrong}.` }));
        if (!api.done) finish();
        return;
      }
      const t = tasks[st.k];
      taskBox.append(h('div.lv-3d-q', h('span.lv-kicker2', `Задание ${st.k + 1} из ${tasks.length}`), h('p', { html: t.t })));
      if (!gl || !model) {
        // Без WebGL — то же задание выбором из списка деталей
        const opts = h('div.lk-opts');
        (t.options || []).forEach((o) => {
          const btn = h('button.lk-opt', { type: 'button' }, o.name);
          btn.addEventListener('click', () => pick({ id: o.id, name: o.name }));
          opts.append(btn);
        });
        if (!gl) taskBox.append(opts);
      }
      api.focus({ task3d: K.stripTags(t.t) });
    }
    function pick(part) {
      if (st.k >= tasks.length) return;
      const t = tasks[st.k];
      const ok = [].concat(t.part).includes(part.id);
      if (model) model.flash(part.id, ok);
      if (ok) {
        st.k++;
        api.save();
        if (model && t.after) t.after(model);
        drawTask(`<b>Верно: ${esc(part.name)}.</b> ${t.explain || ''}`, true);
      } else {
        st.wrong++;
        st.mistakeList = (st.mistakeList || []).concat([`3D: «${K.stripTags(t.t)}» → ${part.name}`]).slice(-10);
        api.mistake({ q: K.stripTags(t.t), chosen: part.name, why: t.why || '' });
        api.save();
        drawTask(`<b>Это ${esc(part.name)}.</b> ${t.why || 'Посмотрите на подсказку шага и попробуйте ещё раз.'}`, false);
      }
    }
    // Тот же путь, что и клик по детали, — для клавиатурной навигации и автотестов
    mount.__pick = pick;
    let dispose = null;
    let gone = false;
    const loading = h('div.lv-3d-loading', h('span.lv-status.is-busy', 'Загружаем 3D-движок…'));
    if (gl) mount.append(loading);
    ensure3D(gl).then(() => {
      loading.remove();
      if (gone) return;
      if (!window.AMKLesson3D) { gl = false; drawTask(); return; }
      const spec = b.spec || api.lesson.spec;
      const num = b.num || api.lesson.num;
      const showScheme = () => {
        if (dispose) dispose();
        mount.innerHTML = '';
        model = null;
        dispose = window.AMKLesson3D.mount(mount, spec, num, {
          scene: b.scene || null,
          autoplay: b.autoplay,
          onPick: pick,
          onReady: (m) => {
            model = m;
            if (b.onReady) b.onReady(m);
            drawTask();
          }
        });
      };
      showScheme();
      // У урока есть и подробный интерактивный стенд (SCENES[spec][num]) — даём переключиться на него.
      // Задания «найдите деталь» относятся к схеме, поэтому на стенде их список скрыт.
      if (gl && b.scene && window.AMKLesson3D.has && window.AMKLesson3D.has(spec, num)) {
        let onBench = false;
        const sw = h('button.lv-nav', { type: 'button', title: 'Переключить 3D-вид' }, 'Подробный стенд');
        sw.addEventListener('click', () => {
          onBench = !onBench;
          sw.textContent = onBench ? 'Вернуться к схеме и заданиям' : 'Подробный стенд';
          taskBox.hidden = onBench;
          if (!onBench) { showScheme(); return; }
          if (dispose) dispose();
          mount.innerHTML = '';
          model = null;
          dispose = window.AMKLesson3D.mount(mount, spec, num, {});
        });
        bar.append(sw);
      }
      if (!gl) drawTask();
    }).catch((e) => {
      loading.remove();
      gl = false;
      mount.append(h('p.lv-err', '3D не загрузилось: ' + e.message + '. Задания ниже можно выполнить и без модели.'));
      drawTask();
    });
    drawTask();
    return () => { gone = true; if (dispose) dispose(); };
  });

  /* ── PRACTICE: письменное решение, проверка ИИ или по критериям ── */
  E.block('practice', (el, b, api) => {
    const st = api.state;
    el.append(h('div.lv-task', { html: b.task }));
    if (b.data) el.append(dataPlate(b.data));
    if (b.criteria) {
      el.append(h('details.lv-crit', { open: true }, h('summary', 'По каким пунктам проверяют'),
        h('ol', b.criteria.map((c) => h('li', typeof c === 'string' ? c : c.text)))));
    }
    const ta = h('textarea.lv-answer', { 'data-amk-no-paste': '', rows: 10, placeholder: b.placeholder || 'Ваше решение по пунктам…', 'aria-label': 'Ваше решение' });
    ta.value = st.draft || '';
    const wc = h('span.lv-wc');
    const upd = () => {
      const n = ta.value.trim().split(/\s+/).filter(Boolean).length;
      wc.textContent = `${n} слов`;
      st.draft = ta.value;
    };
    ta.addEventListener('input', () => { upd(); clearTimeout(ta._t); ta._t = setTimeout(api.save, 800); });
    upd();
    const hintBox = h('div.lv-hints');
    st.hints = st.hints || 0;
    const hintBtn = h('button.lv-nav', { type: 'button' }, 'Подсказка');
    const drawHints = () => {
      hintBox.innerHTML = '';
      (b.hints || []).slice(0, st.hints).forEach((t, i) => hintBox.append(h('div.lv-hint', h('small', `Подсказка ${i + 1}`), h('div', { html: t }))));
      hintBtn.disabled = st.hints >= (b.hints || []).length;
      hintBtn.textContent = hintBtn.disabled ? 'Подсказки закончились' : `Подсказка ${st.hints + 1} из ${(b.hints || []).length}`;
    };
    hintBtn.addEventListener('click', () => { st.hints++; api.save(); drawHints(); });
    drawHints();
    const send = h('button.lv-nav.lv-nav--primary', { type: 'button' }, 'Отправить на проверку');
    const status = h('div.lv-status', { 'aria-live': 'polite' });
    const verdict = h('div.lv-verdict');
    el.append(ta, h('div.lv-row', wc, h('span.lv-flex'), b.hints && b.hints.length ? hintBtn : null, send), hintBox, status, verdict);
    if (st.evaluation) verdict.append(renderVerdict(st.evaluation));

    send.addEventListener('click', async () => {
      const val = ta.value.trim();
      const words = val.split(/\s+/).filter(Boolean).length;
      if (words < (b.min_words || 20)) {
        status.className = 'lv-status is-warn';
        status.textContent = `Слишком коротко: ${words} слов. Минимум ${b.min_words || 20} — раскройте каждый пункт.`;
        ta.focus();
        return;
      }
      send.disabled = true;
      status.className = 'lv-status is-busy';
      status.textContent = 'Проверяем решение…';
      const ev = await window.AMKAI.evaluate({
        spec: api.lesson.spec, num: api.lesson.num, title: api.lesson.title,
        task: K.stripTags(b.task) + (b.data ? '\n\nДанные к заданию:\n' + b.data.map(([k, v]) => `${k}: ${K.stripTags(String(v))}`).join('\n') : ''), criteria: b.criteria, rubric: b.rubric, solution: val, elapsed: api.elapsed(),
        context: { hints_used: st.hints }
      });
      // Подсказки снижают максимум: каждая −5 баллов
      ev.score_100 = Math.max(0, ev.score_100 - st.hints * 5);
      ev.kind = 'practical';
      st.evaluation = ev;
      st.attempts = (st.attempts || 0) + 1;
      st.answer = val;
      api.save();
      window.AMKGrades.save(api.lesson.spec, api.lesson.num, api.lesson.title, ev.grade_5, ev.score_100, api.elapsed(), ev.feedback, val, ev);
      verdict.innerHTML = '';
      verdict.append(renderVerdict(ev));
      status.className = 'lv-status';
      status.textContent = ev.passed ? 'Решение принято и записано в зачётку.' : 'Пока не зачтено — доработайте по замечаниям и отправьте снова.';
      send.disabled = false;
      send.textContent = 'Отправить исправленное решение';
      if (ev.passed || st.attempts >= 3) api.complete({ score: ev.score_100 / 100, mistakes: (ev.improvements || []).slice(0, 5) });
      if (window.AMKTheme && window.AMKTheme.playSfx) window.AMKTheme.playSfx(ev.passed ? 'success' : 'error');
    });
    api.focus({ practice: K.stripTags(b.task).slice(0, 600), criteria: (b.criteria || []).map((c) => (typeof c === 'string' ? c : c.text)) });
  });

  function renderVerdict(ev) {
    const ai = window.AMKAI.isAiProvider(ev.provider);
    const tone = ev.grade_5 >= 4 ? 'ok' : ev.grade_5 === 3 ? 'warn' : 'bad';
    const box = h('div.lv-verdict-card', { 'data-tone': tone },
      h('div.lv-verdict-top',
        h('div.lv-grade', h('b', String(ev.grade_5)), h('small', `${ev.score_100}%`)),
        h('div', h('small.lv-kicker2', ai ? `Проверка ИИ · ${ev.provider.replace(/^ИИ · /, '')}` : 'Проверка по критериям (без ИИ)'), h('h4', ev.verdict_title || ''))),
      ev.feedback ? h('p', ev.feedback) : null);
    if (ev.criteria_report && ev.criteria_report.length) {
      box.append(h('ul.lv-crit-rep', ev.criteria_report.map((c) => h('li', { class: c.met ? 'ok' : 'bad' }, h('b', c.met ? '✓ ' : '✗ '), c.criterion, c.comment ? h('small', c.comment) : null))));
    } else {
      if (ev.strengths && ev.strengths.length) box.append(h('ul.lv-crit-rep', ev.strengths.map((s) => h('li.ok', '✓ ', s))));
      if (ev.improvements && ev.improvements.length) box.append(h('ul.lv-crit-rep', ev.improvements.map((s) => h('li.bad', '✗ ', s))));
    }
    box.append(h('p.lv-integrity-line', `Честность ${ev.trust_score}% · ${ev.time_analysis || ''}`));
    if (ai) box.append(h('p.lv-muted', 'Работу проверил ИИ, он может ошибаться. Если не согласны с оценкой, покажите работу преподавателю: он видит её в журнале проверок.'));
    if (!ai) box.append(h('p.lv-muted', 'Автопроверка ищет в ответе признаки каждого пункта. Итоговую оценку может пересмотреть преподаватель в журнале проверок.'));
    return box;
  }

  /* ── CHALLENGE: диагностика / сценарий / порядок / расчёт, можно на время ── */
  E.block('challenge', (el, b, api) => {
    const st = api.state;
    if (b.brief) el.append(h('div.lv-task', { html: b.brief }));
    const stage = h('div.lv-challenge');
    el.append(stage);
    if (api.done && st.result) {
      stage.append(h('div.lk-fb.is-ok', { html: `<b>Испытание пройдено: ${Math.round(st.result.score * 100)}%.</b> ${st.result.note || ''}` }),
        h('button.lv-nav', { type: 'button', onclick: () => { st.result = null; api.save(); stage.innerHTML = ''; start(); } }, 'Пройти ещё раз'));
      return;
    }
    let tm = null;
    function start() {
      const run = h('div');
      stage.append(run);
      const quiet = (v) => window.AMKMentor && window.AMKMentor.lock && window.AMKMentor.lock(v);
      if (b.timed) quiet(true);
      const finish = (r) => {
        quiet(false);
        const time = tm ? tm.stop() : null;
        let score = r.score;
        let note = '';
        if (b.timed && time != null) note = `Время: ${Math.round(time)} с из ${b.timed}.`;
        st.result = { score, note };
        api.save();
        api.complete({ score, mistakes: r.mistakes });
      };
      if (b.timed) {
        tm = K.timer(stage, b.timed, () => {
          quiet(false);
          run.querySelectorAll('button,input').forEach((x) => { x.disabled = true; });
          const fb = h('div.lk-fb.is-bad', { html: '<b>Время вышло.</b> Засчитано 30%. Повторите испытание, когда будете готовы.' });
          stage.append(fb);
          st.result = { score: 0.3, note: 'Время вышло.' };
          api.save();
          api.complete({ score: 0.3, mistakes: ['Испытание: не уложился во время'] });
        });
        stage.insertBefore(stage.lastChild, run);
      }
      // Несколько этапов подряд: { parts: [{ kind, cfg, title }] } — итог = среднее
      const parts = b.parts || [{ kind: b.kind, cfg: b.cfg }];
      const res = [];
      const next = (k) => {
        const p = parts[k];
        const box = h('div.lv-ch-part');
        if (parts.length > 1) box.append(h('div.lv-ch-step', `Этап ${k + 1} из ${parts.length}${p.title ? ' · ' + p.title : ''}`));
        run.append(box);
        K[p.kind](box, p.cfg, (r) => {
          res.push(r);
          if (k + 1 < parts.length) { next(k + 1); box.nextSibling && box.nextSibling.scrollIntoView({ block: 'nearest', behavior: K.reduce() ? 'auto' : 'smooth' }); }
          else finish({ score: res.reduce((a, x) => a + x.score, 0) / res.length, mistakes: [].concat(...res.map((x) => x.mistakes || [])) });
        });
      };
      next(0);
    }
    if (b.timed) {
      const go = h('button.lv-nav.lv-nav--primary', { type: 'button' }, `Начать — ${Math.round(b.timed / 60 * 10) / 10} мин`);
      go.addEventListener('click', () => { go.remove(); start(); });
      stage.append(h('p.lv-muted', 'Таймер запустится по кнопке. Подсказки наставника во время испытания недоступны.'), go);
    } else start();
    return () => { if (tm) tm.stop(); if (window.AMKMentor && window.AMKMentor.lock) window.AMKMentor.lock(false); };
  });

  /* ── REVIEW: итоговые вопросы, оценка урока, XP, достижения, что повторить ── */
  E.block('review', (el, b, api) => {
    const st = api.state;
    st.answers = st.answers || {};
    const qs = b.questions || [];
    const box = h('div.lv-review');
    el.append(box);
    const summary = h('div.lv-summary');
    const before = window.AMKProgress ? window.AMKProgress.compute() : null;
    let left = qs.length - Object.keys(st.answers).length;
    qs.forEach((q, i) => {
      const card = h('div.lv-rq', h('div.lv-kicker2', `Вопрос ${i + 1} из ${qs.length}`));
      box.append(card);
      if (st.answers[i] != null) {
        const ok = st.answers[i] === q.correct;
        card.append(h('p.lk-q', { html: q.q }), h('div', { class: 'lk-fb ' + (ok ? 'is-ok' : 'is-bad'), html: `<b>${ok ? 'Верно' : 'Неверно'}:</b> ${(q.why && q.why[st.answers[i]]) || q.explain || ''}` }));
        return;
      }
      K.quiz(card, Object.assign({ retry: false }, q), (r) => {
        st.answers[i] = r.chosen;
        api.save();
        left--;
        if (left === 0) finish();
      });
    });
    el.append(summary);
    if (!qs.length || left === 0) finish();

    function finish() {
      const right = qs.filter((q, i) => st.answers[i] === q.correct).length;
      const quizScore = qs.length ? right / qs.length : 1;
      const mistakes = qs.map((q, i) => (st.answers[i] !== q.correct ? K.stripTags(q.q) : null)).filter(Boolean);
      if (!api.done) api.complete({ score: quizScore, mistakes });
      const sc = api.score();
      const all = api.allState();
      const pr = api.lesson.blocks.find((x) => x.type === 'practice');
      const prSt = pr ? (all.blocks[pr.id] || {}).data || {} : {};
      // Итог урока — в зачётку (ответ практики и её разбор остаются, добавляется раскладка оценки)
      if (prSt.evaluation && !st.saved) {
        const ev = Object.assign({}, prSt.evaluation, { breakdown: sc.breakdown, practice_grade_5: prSt.evaluation.grade_5, verdict_title: `Урок: ${sc.grade}/5 · практика ${prSt.evaluation.grade_5}/5` });
        window.AMKGrades.save(api.lesson.spec, api.lesson.num, api.lesson.title, sc.grade, sc.pct, api.elapsed(), prSt.evaluation.feedback, prSt.answer || '', ev);
        st.saved = true;
        api.save();
      }
      drawSummary(sc, right, prSt);
    }

    function drawSummary(sc, right, prSt) {
      summary.innerHTML = '';
      const after = window.AMKProgress ? window.AMKProgress.compute() : null;
      const lessonXp = window.AMKProgress ? window.AMKProgress.lessonXp(window.AMKGrades.get(api.lesson.spec, api.lesson.num), true) : 0;
      const newAch = before && after ? after.achievements.filter((a, i) => a.got && !before.achievements[i].got) : [];
      const pred = api.lesson.blocks.find((x) => x.type === 'intro' && x.predict);
      const predSt = pred ? (api.allState().blocks[pred.id] || {}).data || {} : {};
      const rows = Object.entries(sc.breakdown).map(([k, v]) => h('div.lv-bd-row', h('span', E.LABEL[k] || k), h('i', h('u', { style: { width: v + '%' } })), h('b', v + '%')));
      summary.append(
        h('div.lv-final', { 'data-grade': sc.grade },
          h('div.lv-final-grade', h('b', String(sc.grade)), h('small', 'оценка за урок')),
          h('div.lv-final-side',
            h('div.lv-bd', rows),
            !prSt.evaluation ? h('p.lv-muted', 'Практика не сдана — оценка урока не записана в зачётку. Вернитесь к блоку «Практика».') : null,
            h('div.lv-xp', h('b', `${lessonXp} XP`), after ? h('span', `Уровень ${after.lvl.level} · ${after.lvl.rank}`) : null,
              after ? h('i.lv-xp-bar', h('u', { style: { width: after.lvl.pct + '%' } })) : null))),
        newAch.length ? h('div.lv-ach-new', h('small', 'Новые достижения'), newAch.map((a) => h('div.lv-ach', h('b', a.t), h('span', a.d)))) : null);
      if (pred && b.predict_reveal) {
        const ok = predSt.predict === pred.predict.correct;
        summary.append(h('div.lv-reveal', h('small', 'Ваш прогноз в начале урока'), h('p', { html: `${ok ? 'Совпал с разбором.' : 'Не совпал.'} ${b.predict_reveal}` })));
      }
      const mistakes = (api.allState().mistakes || []).slice(-8);
      if (mistakes.length && b.repeat) {
        summary.append(h('div.lv-repeat', h('small', 'Что повторить'), h('ul', b.repeat.map((r) => h('li', h('a', { href: '#', onclick: (e) => { e.preventDefault(); const i = api.lesson.blocks.findIndex((x) => x.id === r.block || x.type === r.block); if (i >= 0) api.go(i); } }, r.t)))),
          window.AMKMentor ? h('button.lv-nav', { type: 'button', onclick: () => window.AMKMentor.ask('recommend') }, 'Разобрать мои ошибки с наставником') : null));
      }
      const nextNum = api.lesson.num + 1;
      summary.append(h('div.lv-row',
        nextNum <= 20 ? h('a.lv-nav.lv-nav--primary', { href: window.LearningPath ? window.LearningPath.nextStepHref(api.lesson.spec, nextNum) : '#' }, `Следующий урок ${nextNum} →`) : null,
        h('a.lv-nav', { href: 'profile.html#skills' }, 'Карта навыков'),
        h('a.lv-nav', { href: `tasks.html?specialty=${encodeURIComponent(api.lesson.spec)}` }, 'Все уроки')));
    }
  });
})();
