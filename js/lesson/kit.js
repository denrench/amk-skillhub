/*
 * AMK SkillHub · уроки v2 — набор компонентов (без зависимостей)
 * window.LKit = { h, esc, svg, quiz, order, match, calc, scenario, diagnosis, timer, gauge, sparkline, shuffle, announce }
 *
 * Каждый интерактив: mount(el, cfg, done) → { destroy?() }. done(result) вызывается один раз,
 * result = { score: 0..1, mistakes: [...], detail }. Ошибки — строки для наставника и итога урока.
 */
(function () {
  'use strict';

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // h('div.cls#id', {attrs}, children...) — маленький конструктор DOM
  function h(sel, attrs, ...kids) {
    const m = String(sel).match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i) || [];
    const el = document.createElement(m[1] || 'div');
    (m[2] || '').replace(/([.#])([\w-]+)/g, (_, t, n) => { if (t === '.') el.classList.add(n); else el.id = n; });
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    kids.flat(9).forEach((k) => { if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k))); });
    return el;
  }

  function svg(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs || {}).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  }

  function shuffle(arr, seed) {
    const a = arr.slice();
    let s = seed || 7;
    for (let i = a.length - 1; i > 0; i--) {
      s = (s * 9301 + 49297) % 233280;
      const j = Math.floor((s / 233280) * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  let liveEl = null;
  function announce(text) {
    if (!liveEl) {
      liveEl = h('div.lk-sr', { 'aria-live': 'polite', role: 'status' });
      document.body.appendChild(liveEl);
    }
    liveEl.textContent = '';
    setTimeout(() => { liveEl.textContent = text; }, 30);
  }

  const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ── Вопрос с объяснением каждого варианта ──
     cfg: { q, options:[str], correct:int, why:[str] (по варианту), explain:str, retry:true } */
  function quiz(el, cfg, done) {
    const box = h('div.lk-quiz');
    box.append(h('p.lk-q', { html: cfg.q }));
    const list = h('div.lk-opts', { role: 'radiogroup', 'aria-label': 'Варианты ответа' });
    const fb = h('div.lk-fb', { 'aria-live': 'polite' });
    const mistakes = [];
    let finished = false;
    cfg.options.forEach((o, i) => {
      const b = h('button.lk-opt', { type: 'button', role: 'radio', 'aria-checked': 'false' }, h('span.lk-opt-k', String.fromCharCode(65 + i)), h('span', { html: o }));
      b.addEventListener('click', () => {
        if (finished || b.disabled) return;
        const ok = i === cfg.correct;
        b.classList.add(ok ? 'is-ok' : 'is-bad');
        b.setAttribute('aria-checked', 'true');
        // В объяснениях авторы часто сами начинают с «Верно:» — не дублируем
        const why = String((cfg.why && cfg.why[i]) || (ok ? cfg.explain : '') || '').replace(/^(Верно|Неверно|Не так)[.:!]?\s*/i, '');
        fb.className = 'lk-fb ' + (ok ? 'is-ok' : 'is-bad');
        fb.innerHTML = `<b>${ok ? 'Верно.' : 'Не так.'}</b> ${why || ''}${ok && cfg.explain && why !== cfg.explain ? `<span class="lk-fb-more">${cfg.explain}</span>` : ''}`;
        if (!ok) {
          mistakes.push(`${stripTags(cfg.q)} → «${stripTags(o)}»`);
          if (cfg.retry === false) { finished = true; lock(); done && done({ score: 0, mistakes, chosen: i }); }
          else b.disabled = true;
          el.dispatchEvent(new CustomEvent('lk:mistake', { bubbles: true, detail: { q: stripTags(cfg.q), chosen: stripTags(o), why: stripTags(why) } }));
        } else {
          finished = true;
          lock();
          done && done({ score: mistakes.length ? Math.max(0, 1 - mistakes.length * 0.5) : 1, mistakes, chosen: i });
        }
      });
      list.append(b);
    });
    const lock = () => list.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    box.append(list, fb);
    el.append(box);
    return {};
  }

  const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, '').trim();

  /* ── Порядок шагов: перетаскивание (мышь, палец) и кнопки ↑↓ для клавиатуры ──
     cfg: { prompt, items:[str] в правильном порядке, explain?, why?:{index:str} } */
  function order(el, cfg, done) {
    const correct = cfg.items.slice();
    let cur = shuffle(correct, cfg.seed || correct.length * 13 + 5);
    if (cur.every((x, i) => x === correct[i])) cur = cur.slice(1).concat(cur[0]);
    const box = h('div.lk-order');
    if (cfg.prompt) box.append(h('p.lk-q', { html: cfg.prompt }));
    const list = h('ol.lk-order-list');
    const fb = h('div.lk-fb', { 'aria-live': 'polite' });
    let tries = 0;
    let finished = false;
    const mistakes = [];
    const draw = () => {
      list.innerHTML = '';
      cur.forEach((txt, i) => {
        const li = h('li.lk-order-item', { draggable: 'false', 'data-i': i },
          h('span.lk-grip', { 'aria-hidden': 'true' }, '⋮⋮'),
          h('span.lk-order-t', { html: txt }),
          h('span.lk-order-btns',
            h('button.lk-mini', { type: 'button', 'aria-label': 'Выше', onclick: () => move(i, -1) }, '↑'),
            h('button.lk-mini', { type: 'button', 'aria-label': 'Ниже', onclick: () => move(i, 1) }, '↓')));
        li.addEventListener('pointerdown', (e) => startDrag(e, li, i));
        list.append(li);
      });
    };
    const move = (i, d) => {
      if (finished) return;
      const j = i + d;
      if (j < 0 || j >= cur.length) return;
      [cur[i], cur[j]] = [cur[j], cur[i]];
      draw();
      list.children[j] && list.children[j].querySelector('button').focus();
    };
    let drag = null;
    function startDrag(e, li, i) {
      if (finished || e.target.closest('button')) return;
      e.preventDefault();
      li.setPointerCapture(e.pointerId);
      const r = li.getBoundingClientRect();
      drag = { li, from: i, y0: e.clientY, h: r.height + 8 };
      li.classList.add('is-drag');
      li.onpointermove = (ev) => {
        const dy = ev.clientY - drag.y0;
        li.style.transform = `translateY(${dy}px)`;
        const to = Math.max(0, Math.min(cur.length - 1, drag.from + Math.round(dy / drag.h)));
        [...list.children].forEach((c, k) => {
          if (c === li) return;
          const shift = (drag.from < to && k > drag.from && k <= to) ? -drag.h : (drag.from > to && k < drag.from && k >= to) ? drag.h : 0;
          c.style.transform = shift ? `translateY(${shift}px)` : '';
        });
        drag.to = to;
      };
      li.onpointerup = () => {
        li.onpointermove = li.onpointerup = null;
        const to = drag.to == null ? drag.from : drag.to;
        const [x] = cur.splice(drag.from, 1);
        cur.splice(to, 0, x);
        drag = null;
        draw();
      };
    }
    const check = h('button.lk-btn.lk-btn--primary', { type: 'button' }, 'Проверить порядок');
    check.addEventListener('click', () => {
      if (finished) return;
      tries++;
      const wrong = cur.map((x, i) => (x === correct[i] ? -1 : i)).filter((i) => i >= 0);
      [...list.children].forEach((li, i) => li.classList.toggle('is-bad', wrong.includes(i)));
      [...list.children].forEach((li, i) => li.classList.toggle('is-ok', !wrong.includes(i)));
      if (!wrong.length) {
        finished = true;
        check.disabled = true;
        list.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        fb.className = 'lk-fb is-ok';
        fb.innerHTML = `<b>Порядок верный.</b> ${cfg.explain || ''}`;
        done && done({ score: Math.max(0.3, 1 - (tries - 1) * 0.25), mistakes, tries });
      } else {
        const first = wrong[0];
        const hint = (cfg.why && cfg.why[correct.indexOf(cur[first])]) || '';
        mistakes.push(`Порядок: «${stripTags(cur[first])}» не на своём месте`);
        fb.className = 'lk-fb is-bad';
        fb.innerHTML = `<b>Не на своих местах: ${wrong.length}.</b> ${hint ? esc(hint) : 'Подумайте, что физически должно произойти раньше.'}`;
        el.dispatchEvent(new CustomEvent('lk:mistake', { bubbles: true, detail: { q: stripTags(cfg.prompt || 'Порядок шагов'), chosen: stripTags(cur[first]), why: hint } }));
      }
    });
    draw();
    box.append(list, h('div.lk-row', check), fb);
    el.append(box);
    return {};
  }

  /* ── Сопоставление: выбрать слева, затем справа (работает и с клавиатуры) ──
     cfg: { prompt, pairs:[[левое, правое]], explain? } */
  function match(el, cfg, done) {
    const box = h('div.lk-match');
    if (cfg.prompt) box.append(h('p.lk-q', { html: cfg.prompt }));
    const left = h('div.lk-match-col');
    const right = h('div.lk-match-col');
    const fb = h('div.lk-fb', { 'aria-live': 'polite' });
    const rightOrder = shuffle(cfg.pairs.map((p, i) => i), cfg.pairs.length * 7 + 3);
    let sel = null;
    let solved = 0;
    const mistakes = [];
    const lBtns = cfg.pairs.map((p, i) => {
      const b = h('button.lk-chip', { type: 'button', html: p[0] });
      b.addEventListener('click', () => {
        if (b.classList.contains('is-ok')) return;
        lBtns.forEach((x) => x.classList.remove('is-sel'));
        b.classList.add('is-sel');
        sel = i;
      });
      left.append(b);
      return b;
    });
    rightOrder.forEach((i) => {
      const b = h('button.lk-chip', { type: 'button', html: cfg.pairs[i][1] });
      b.addEventListener('click', () => {
        if (b.classList.contains('is-ok')) return;
        if (sel == null) { fb.className = 'lk-fb'; fb.textContent = 'Сначала выберите понятие слева.'; return; }
        if (sel === i) {
          b.classList.add('is-ok');
          lBtns[i].classList.remove('is-sel');
          lBtns[i].classList.add('is-ok');
          solved++;
          sel = null;
          // Номер пары на обеих карточках — видно, что с чем сопоставлено
          [b, lBtns[i]].forEach((x) => x.prepend(h('span.lk-pair-n', String(solved))));
          fb.className = 'lk-fb is-ok';
          fb.innerHTML = `<b>Пара найдена.</b> ${cfg.pairs[i][2] || ''}`;
          if (solved === cfg.pairs.length) {
            fb.innerHTML = `<b>Все пары собраны.</b> ${cfg.explain || ''}`;
            done && done({ score: Math.max(0.3, 1 - mistakes.length * 0.15), mistakes });
          }
        } else {
          b.classList.add('is-shake');
          setTimeout(() => b.classList.remove('is-shake'), 400);
          mistakes.push(`«${stripTags(cfg.pairs[sel][0])}» ≠ «${stripTags(cfg.pairs[i][1])}»`);
          fb.className = 'lk-fb is-bad';
          fb.innerHTML = '<b>Не пара.</b> Попробуйте другой вариант.';
          el.dispatchEvent(new CustomEvent('lk:mistake', { bubbles: true, detail: { q: stripTags(cfg.prompt || 'Сопоставление'), chosen: `${stripTags(cfg.pairs[sel][0])} → ${stripTags(cfg.pairs[i][1])}` } }));
        }
      });
      right.append(b);
    });
    box.append(h('div.lk-match-grid', left, right), fb);
    el.append(box);
    return {};
  }

  /* ── Расчёт: число с допуском и единицей ──
     cfg: { q, unit, answer, tol (абс.) | tolPct, solution (разбор после ответа), hint } */
  function calc(el, cfg, done) {
    const box = h('div.lk-calc');
    box.append(h('p.lk-q', { html: cfg.q }));
    const inp = h('input.lk-input', { type: 'text', inputmode: 'decimal', 'aria-label': 'Ответ', placeholder: 'Ваш ответ' });
    const fb = h('div.lk-fb', { 'aria-live': 'polite' });
    const btn = h('button.lk-btn.lk-btn--primary', { type: 'button' }, 'Проверить');
    let tries = 0;
    const mistakes = [];
    const go = () => {
      const v = Number(String(inp.value).replace(',', '.').replace(/[^\d.\-]/g, ''));
      if (!Number.isFinite(v) || inp.value.trim() === '') { fb.className = 'lk-fb'; fb.textContent = 'Введите число.'; return; }
      tries++;
      const tol = cfg.tol != null ? cfg.tol : Math.abs(cfg.answer) * (cfg.tolPct || 2) / 100;
      if (Math.abs(v - cfg.answer) <= tol) {
        inp.disabled = btn.disabled = true;
        fb.className = 'lk-fb is-ok';
        fb.innerHTML = `<b>Верно: ${esc(cfg.answer)} ${esc(cfg.unit || '')}.</b> ${cfg.solution || ''}`;
        done && done({ score: Math.max(0.3, 1 - (tries - 1) * 0.3), mistakes });
      } else {
        mistakes.push(`${stripTags(cfg.q)} → ${v}`);
        fb.className = 'lk-fb is-bad';
        fb.innerHTML = `<b>Не сходится.</b> ${tries >= 2 && cfg.hint ? cfg.hint : 'Проверьте единицы и формулу.'}`;
        el.dispatchEvent(new CustomEvent('lk:mistake', { bubbles: true, detail: { q: stripTags(cfg.q), chosen: String(v) } }));
        if (tries >= 3) {
          inp.disabled = btn.disabled = true;
          fb.innerHTML += `<div class="lk-fb-more">Разбор: ${cfg.solution || ''}</div>`;
          done && done({ score: 0.1, mistakes });
        }
      }
    };
    btn.addEventListener('click', go);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    box.append(h('div.lk-row', inp, cfg.unit ? h('span.lk-unit', cfg.unit) : null, btn), fb);
    el.append(box);
    return {};
  }

  /* ── Сценарий с ветвлением ──
     cfg: { start, nodes: { id: { text, data?:[[k,v]], options:[{t, to?, ok?:bool, end?:'good'|'bad', explain}] } } }
     Оценка: доля верных решений на пути. */
  function scenario(el, cfg, done) {
    const box = h('div.lk-scn');
    el.append(box);
    let good = 0;
    let total = 0;
    const mistakes = [];
    const path = [];
    const show = (id) => {
      const n = cfg.nodes[id];
      const card = h('div.lk-scn-node');
      card.append(h('div.lk-scn-text', { html: n.text }));
      if (n.data) card.append(h('dl.lk-data', n.data.map(([k, v]) => [h('dt', k), h('dd', { html: v })])));
      if (n.end) {
        card.classList.add(n.end === 'good' ? 'is-good' : 'is-bad');
        box.append(card);
        const score = total ? good / total : 1;
        done && done({ score: n.end === 'good' ? score : Math.min(score, 0.5), mistakes, path });
        return;
      }
      const opts = h('div.lk-opts');
      n.options.forEach((o) => {
        const b = h('button.lk-opt', { type: 'button', html: o.t });
        b.addEventListener('click', () => {
          opts.querySelectorAll('button').forEach((x) => { x.disabled = true; });
          total++;
          if (o.ok) good++;
          else {
            mistakes.push(`${stripTags(n.text).slice(0, 80)} → «${stripTags(o.t)}»`);
            el.dispatchEvent(new CustomEvent('lk:mistake', { bubbles: true, detail: { q: stripTags(n.text).slice(0, 160), chosen: stripTags(o.t), why: stripTags(o.explain) } }));
          }
          path.push(stripTags(o.t));
          b.classList.add(o.ok ? 'is-ok' : 'is-bad');
          const f = h('div.lk-fb', { html: o.explain || '' });
          f.classList.add(o.ok ? 'is-ok' : 'is-bad');
          card.append(f);
          setTimeout(() => show(o.to), reduce() ? 0 : 260);
        });
        opts.append(b);
      });
      card.append(opts);
      box.append(card);
      if (!reduce()) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    show(cfg.start);
    return {};
  }

  /* ── Диагностика: проверки стоят времени, итог — диагноз ──
     cfg: { brief, budget (мин), tests:[{id, t, min, result, useful:bool}], answers:[{t, ok, explain}], explain }
     Оценка: верный диагноз (60%) + экономия времени на лишних проверках (40%). */
  function diagnosis(el, cfg, done) {
    const box = h('div.lk-diag');
    if (cfg.brief) box.append(h('div.lk-diag-brief', { html: cfg.brief }));
    let spent = 0;
    const used = [];
    const clock = h('div.lk-diag-clock');
    const updClock = () => { clock.innerHTML = `Потрачено: <b>${spent} мин</b>${cfg.budget ? ` из ${cfg.budget}` : ''}`; clock.classList.toggle('is-over', cfg.budget && spent > cfg.budget); };
    const log = h('ol.lk-diag-log', { 'aria-live': 'polite' });
    const tests = h('div.lk-diag-tests');
    cfg.tests.forEach((t) => {
      const b = h('button.lk-test', { type: 'button' }, h('span', { html: t.t }), h('small', `${t.min} мин`));
      b.addEventListener('click', () => {
        if (b.disabled) return;
        b.disabled = true;
        b.classList.add('is-used');
        spent += t.min;
        used.push(t);
        updClock();
        log.append(h('li', h('b', { html: t.t }), h('div', { html: t.result })));
      });
      tests.append(b);
    });
    const final = h('div.lk-diag-final');
    const fb = h('div.lk-fb', { 'aria-live': 'polite' });
    const opts = h('div.lk-opts');
    let finished = false;
    cfg.answers.forEach((a) => {
      const b = h('button.lk-opt', { type: 'button', html: a.t });
      b.addEventListener('click', () => {
        if (finished) return;
        if (!used.length) { fb.className = 'lk-fb'; fb.textContent = 'Сначала проведите хотя бы одну проверку — диагноз без измерений не ставят.'; return; }
        finished = true;
        opts.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        tests.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        b.classList.add(a.ok ? 'is-ok' : 'is-bad');
        const wasted = used.filter((t) => !t.useful).reduce((s, t) => s + t.min, 0);
        const usefulMissing = cfg.tests.filter((t) => t.required && !used.includes(t));
        const eff = spent ? Math.max(0, 1 - wasted / spent) : 0;
        const score = (a.ok ? 0.6 : 0) + 0.4 * eff * (usefulMissing.length ? 0.5 : 1);
        const mistakes = [];
        if (!a.ok) mistakes.push(`Диагноз: «${stripTags(a.t)}»`);
        used.filter((t) => !t.useful).forEach((t) => mistakes.push(`Лишняя проверка: ${stripTags(t.t)}`));
        fb.className = 'lk-fb ' + (a.ok ? 'is-ok' : 'is-bad');
        fb.innerHTML = `<b>${a.ok ? 'Диагноз верный.' : 'Диагноз неверный.'}</b> ${a.explain || ''}
          <div class="lk-fb-more">Время: ${spent} мин, из них без пользы ${wasted} мин.${usefulMissing.length ? ` Пропущена обязательная проверка: ${usefulMissing.map((t) => stripTags(t.t)).join(', ')}.` : ''} ${cfg.explain || ''}</div>`;
        if (!a.ok) el.dispatchEvent(new CustomEvent('lk:mistake', { bubbles: true, detail: { q: 'Диагноз по симптомам', chosen: stripTags(a.t), why: stripTags(a.explain) } }));
        done && done({ score, mistakes, spent, wasted });
      });
      opts.append(b);
    });
    final.append(h('p.lk-q', 'Ваш диагноз:'), opts, fb);
    updClock();
    box.append(h('div.lk-diag-grid', h('div', h('h4.lk-h4', 'Проверки'), tests), h('div', h('h4.lk-h4', 'Журнал измерений'), clock, log)), final);
    el.append(box);
    return {};
  }

  /* ── Таймер испытания ── */
  function timer(el, seconds, onEnd) {
    const t0 = Date.now();
    const bar = h('div.lk-timer', h('div.lk-timer-fill'), h('span.lk-timer-t'));
    el.append(bar);
    let stopped = false;
    const tick = () => {
      if (stopped) return;
      const left = Math.max(0, seconds - (Date.now() - t0) / 1000);
      bar.firstChild.style.width = (left / seconds * 100) + '%';
      bar.lastChild.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
      bar.classList.toggle('is-low', left < seconds * 0.2);
      if (left <= 0) { stopped = true; onEnd && onEnd(); return; }
      setTimeout(tick, 250);
    };
    tick();
    return { stop: () => { stopped = true; return (Date.now() - t0) / 1000; }, elapsed: () => (Date.now() - t0) / 1000 };
  }

  /* ── Стрелочный прибор (SVG) ── gauge(el, {min,max,unit,label,zones:[[from,to,color]]}) → set(v) */
  function gauge(el, cfg) {
    const W = 180;
    const s = svg('svg', { viewBox: `0 0 ${W} 120`, class: 'lk-gauge', role: 'img', 'aria-label': cfg.label || 'Прибор' });
    const cx = W / 2;
    const cy = 100;
    const r = 74;
    const ang = (v) => Math.PI * (1 - (v - cfg.min) / (cfg.max - cfg.min));
    const pt = (a, rr) => [cx + rr * Math.cos(a), cy - rr * Math.sin(a)];
    const arc = (a0, a1, rr) => { const [x0, y0] = pt(a0, rr); const [x1, y1] = pt(a1, rr); return `M${x0} ${y0} A${rr} ${rr} 0 0 1 ${x1} ${y1}`; };
    s.append(svg('path', { d: arc(Math.PI, 0, r), class: 'lk-g-track' }));
    (cfg.zones || []).forEach(([a, b, c]) => s.append(svg('path', { d: arc(ang(a), ang(b), r), stroke: c, class: 'lk-g-zone' })));
    const steps = cfg.ticks || 5;
    for (let i = 0; i <= steps; i++) {
      const v = cfg.min + (cfg.max - cfg.min) * i / steps;
      const [x0, y0] = pt(ang(v), r - 10);
      const [x1, y1] = pt(ang(v), r + 2);
      s.append(svg('line', { x1: x0, y1: y0, x2: x1, y2: y1, class: 'lk-g-tick' }));
      const [tx, ty] = pt(ang(v), r - 22);
      const t = svg('text', { x: tx, y: ty + 3, class: 'lk-g-num' });
      t.textContent = Math.round(v * 10) / 10;
      s.append(t);
    }
    const needle = svg('line', { x1: cx, y1: cy, x2: cx, y2: cy - r + 6, class: 'lk-g-needle' });
    s.append(needle, svg('circle', { cx, cy, r: 5, class: 'lk-g-hub' }));
    const val = svg('text', { x: cx, y: cy + 16, class: 'lk-g-val' });
    s.append(val);
    const lab = svg('text', { x: cx, y: 14, class: 'lk-g-lab' });
    lab.textContent = cfg.label || '';
    s.append(lab);
    el.append(s);
    let shown = cfg.min;
    let target = cfg.min;
    let raf = 0;
    const draw = (v) => {
      const a = ang(Math.max(cfg.min, Math.min(cfg.max, v)));
      const [x, y] = pt(a, r - 6);
      needle.setAttribute('x2', x);
      needle.setAttribute('y2', y);
      val.textContent = `${(Math.round(v * 10) / 10).toFixed(cfg.digits == null ? 1 : cfg.digits)} ${cfg.unit || ''}`;
    };
    const anim = () => {
      shown += (target - shown) * 0.18;
      draw(shown);
      if (Math.abs(target - shown) > 0.01) raf = requestAnimationFrame(anim);
      else { shown = target; draw(shown); }
    };
    draw(cfg.min);
    return {
      set(v) {
        target = v;
        cancelAnimationFrame(raf);
        if (reduce()) { shown = v; draw(v); } else raf = requestAnimationFrame(anim);
      }
    };
  }

  /* ── Линейный график (SVG) ── sparkline(el, {w,h,yMin,yMax,label}) → set(points[[x,y]], marks?) */
  function sparkline(el, cfg) {
    const W = cfg.w || 320;
    const H = cfg.h || 120;
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lk-spark', role: 'img', 'aria-label': cfg.label || 'График' });
    const grid = svg('g', { class: 'lk-sp-grid' });
    for (let i = 1; i < 4; i++) grid.append(svg('line', { x1: 0, x2: W, y1: H * i / 4, y2: H * i / 4 }));
    const path = svg('path', { class: 'lk-sp-line' });
    const marks = svg('g', { class: 'lk-sp-marks' });
    s.append(grid, path, marks);
    el.append(s);
    return {
      set(points, ms) {
        if (!points.length) return;
        const xs = points.map((p) => p[0]);
        const x0 = Math.min(...xs);
        const x1 = Math.max(...xs) || 1;
        const y0 = cfg.yMin;
        const y1 = cfg.yMax;
        const X = (x) => ((x - x0) / (x1 - x0 || 1)) * (W - 8) + 4;
        const Y = (y) => H - 6 - ((y - y0) / (y1 - y0)) * (H - 14);
        path.setAttribute('d', points.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' '));
        marks.innerHTML = '';
        (ms || []).forEach((m) => {
          marks.append(svg('circle', { cx: X(m[0]), cy: Y(m[1]), r: 3.5, class: m[2] || '' }));
        });
      }
    };
  }

  window.LKit = { h, esc, svg, stripTags, shuffle, announce, reduce, quiz, order, match, calc, scenario, diagnosis, timer, gauge, sparkline };
})();
