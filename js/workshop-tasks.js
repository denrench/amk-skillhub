/* Задачи мастерской: задания, которые сайт проверяет сам (без ИИ и сервера).
 * Типы: calc — расчёт с допуском; order — порядок шагов; match — сопоставление; blank — вписать пропуск (код/термин).
 * Данные: window.EDU_WORKSHOP_TASKS[spec][num] = [ {t, q, ...}, ... ]
 * API: WorkshopTasks.get(spec, num) · WorkshopTasks.mount(host, tasks, state, onChange) */
(function () {
  'use strict';
  const HELP_AFTER = 2; // после стольких ошибок можно посмотреть решение

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Детерминированное перемешивание (одинаковое при каждом открытии), гарантированно не совпадающее с ответом
  // Перемешивание должно реально запутывать: не на своём месте — минимум 60% пунктов
  function shuffled(arr, seed) {
    const n = arr.length;
    const need = Math.ceil(n * 0.6);
    const misplaced = (idx) => idx.filter((v, i) => v !== i).length;
    for (let attempt = 0; attempt < 12; attempt++) {
      const idx = arr.map((_, i) => i);
      let s = (seed + attempt * 131) * 9301 + 49297;
      const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      for (let i = idx.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [idx[i], idx[j]] = [idx[j], idx[i]];
      }
      if (n < 2 || misplaced(idx) >= need) return idx;
    }
    const idx = arr.map((_, i) => i);
    idx.push(idx.shift()); // запасной вариант: сдвиг, все пункты не на месте
    return idx;
  }

  function parseNum(v) {
    const n = parseFloat(String(v || '').replace(/\s/g, '').replace(/[−–]/g, '-').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  const normText = (v, keepCase) => (keepCase ? String(v || '') : String(v || '').toLowerCase()).replace(/ё/g, 'е')
    .replace(/[\s;]+$/g, '').replace(/^\s+/, '').replace(/\s+/g, ' ').replace(/['`]/g, '"');

  function get(spec, num) {
    const t = window.EDU_WORKSHOP_TASKS && window.EDU_WORKSHOP_TASKS[spec] && window.EDU_WORKSHOP_TASKS[spec][String(num)];
    return Array.isArray(t) && t.length ? t : null;
  }

  const TYPE_LABEL = { calc: 'Расчёт', order: 'Порядок действий', match: 'Сопоставление', blank: 'Допиши' };
  const TYPE_ICON = { calc: 'calculate', order: 'format_list_numbered', match: 'compare_arrows', blank: 'edit_note' };

  // ---------- Рендер отдельных задач ----------
  function bodyHtml(task, i, ts) {
    const done = ts.solved || ts.revealed;
    const dis = done ? ' disabled' : '';
    if (task.t === 'calc') {
      return `<div class="wt-calc">
        <input type="text" inputmode="decimal" autocomplete="off" class="wt-input" id="wt-in-${i}" placeholder="Ответ"${dis}
          value="${esc(ts.value != null ? ts.value : '')}" aria-label="Ответ">
        ${task.unit ? `<span class="wt-unit">${esc(task.unit)}</span>` : ''}
      </div>`;
    }
    if (task.t === 'blank') {
      const parts = String(task.code || '___').split('___');
      const field = `<input type="text" autocomplete="off" spellcheck="false" class="wt-input wt-input--code" id="wt-in-${i}"${dis}
          value="${esc(ts.value != null ? ts.value : '')}" aria-label="Пропуск" size="${Math.max(6, (task.w || 10))}">`;
      return `<pre class="wt-code">${esc(parts[0])}${field}${esc(parts.slice(1).join('___'))}</pre>`;
    }
    if (task.t === 'order') {
      const order = Array.isArray(ts.order) && ts.order.length === task.steps.length ? ts.order : shuffled(task.steps, i + task.steps.length * 7);
      ts.order = order;
      return `<ol class="wt-order" id="wt-order-${i}">${order.map((si, pos) => `
        <li class="wt-order-row${ts.marks ? (ts.marks[pos] ? ' is-ok' : ' is-bad') : ''}" data-si="${si}">
          <span class="wt-order-n">${pos + 1}</span>
          <span class="wt-order-t">${esc(task.steps[si])}</span>
          <span class="wt-order-btns">
            <button type="button" class="wt-mv" data-dir="-1" aria-label="Выше"${dis || (pos === 0 ? ' disabled' : '')}>▲</button>
            <button type="button" class="wt-mv" data-dir="1" aria-label="Ниже"${dis || (pos === order.length - 1 ? ' disabled' : '')}>▼</button>
          </span>
        </li>`).join('')}</ol>`;
    }
    if (task.t === 'match') {
      const right = task.pairs.map(p => p[1]);
      const opts = shuffled(right, i * 3 + right.length);
      const picks = ts.picks || [];
      return `<div class="wt-match">${task.pairs.map((p, r) => `
        <div class="wt-match-row${ts.marks ? (ts.marks[r] ? ' is-ok' : ' is-bad') : ''}">
          <span class="wt-match-l">${esc(p[0])}</span>
          <span class="wt-match-arrow" aria-hidden="true">→</span>
          <select class="wt-select" data-r="${r}"${dis} aria-label="${esc(p[0])}">
            <option value="">— выбери —</option>
            ${opts.map(oi => `<option value="${oi}"${String(picks[r]) === String(oi) ? ' selected' : ''}>${esc(right[oi])}</option>`).join('')}
          </select>
        </div>`).join('')}</div>`;
    }
    return '';
  }

  function feedbackHtml(task, ts) {
    if (ts.solved) return `<div class="wt-fb is-ok"><b>Верно!</b> ${esc(task.why || '')}</div>`;
    if (ts.revealed) return `<div class="wt-fb is-shown"><b>Решение:</b> ${esc(answerText(task))}${task.why ? '<br>' + esc(task.why) : ''}</div>`;
    if (!ts.tries) return '';
    const hint = task.hint ? ` Подсказка: ${esc(task.hint)}` : '';
    return `<div class="wt-fb is-bad"><b>${esc(ts.msg || 'Пока не так.')}</b>${hint}</div>`;
  }

  function answerText(task) {
    if (task.t === 'calc') return `${task.a}${task.unit ? ' ' + task.unit : ''}`;
    if (task.t === 'blank') return String((task.a || [])[0] || '');
    if (task.t === 'order') return task.steps.map((s, k) => `${k + 1}) ${s}`).join('  ');
    if (task.t === 'match') return task.pairs.map(p => `${p[0]} → ${p[1]}`).join('; ');
    return '';
  }

  function cardHtml(task, i, ts) {
    const done = ts.solved || ts.revealed;
    const status = ts.solved ? '<span class="wt-badge is-ok">✓ решено</span>'
      : ts.revealed ? '<span class="wt-badge is-shown">разобрано</span>' : '';
    const canHelp = !done && (ts.tries || 0) >= HELP_AFTER;
    return `<section class="wt-card${done ? ' is-done' : ''}" data-i="${i}">
      <div class="wt-head">
        <span class="wt-type"><span class="material-symbols-outlined">${TYPE_ICON[task.t] || 'task'}</span>${i + 1}. ${TYPE_LABEL[task.t] || 'Задача'}</span>
        ${status}
      </div>
      <p class="wt-q">${esc(task.q)}</p>
      ${bodyHtml(task, i, ts)}
      <div class="wt-actions">
        ${done ? '' : `<button type="button" class="wt-check">Проверить</button>`}
        ${canHelp ? `<button type="button" class="wt-help">Показать решение</button>` : ''}
        ${!done && ts.tries ? `<span class="wt-tries">Попыток: ${ts.tries}</span>` : ''}
      </div>
      <div class="wt-fb-host" aria-live="polite">${feedbackHtml(task, ts)}</div>
    </section>`;
  }

  // ---------- Проверка ----------
  function check(task, i, ts, card) {
    if (task.t === 'calc') {
      const raw = card.querySelector('.wt-input').value;
      const v = parseNum(raw);
      ts.value = raw;
      if (v === null) return { empty: true, msg: 'Введите число.' };
      const tol = task.tol != null ? task.tol : Math.max(Math.abs(task.a) * 0.02, 0.01);
      if (Math.abs(v - task.a) <= tol) return { ok: true };
      const ratio = task.a ? v / task.a : 0;
      let msg = 'Не сходится.';
      if (ratio > 900 && ratio < 1100 || ratio > 0.0009 && ratio < 0.0011) msg = 'Похоже, перепутаны единицы (в 1000 раз).';
      else if (task.a && Math.sign(v) !== Math.sign(task.a)) msg = 'Проверьте знак.';
      return { ok: false, msg };
    }
    if (task.t === 'blank') {
      const raw = card.querySelector('.wt-input').value;
      ts.value = raw;
      if (!raw.trim()) return { empty: true, msg: 'Впишите ответ.' };
      // В коде регистр важен (click ≠ Click); ci: true — для горячих клавиш и т. п.
      const v = normText(raw, !task.ci);
      const ok = (task.a || []).some(a => normText(a, !task.ci) === v);
      if (!ok && !task.ci && (task.a || []).some(a => normText(a) === normText(raw))) {
        return { ok: false, msg: 'Почти! Проверьте регистр букв — в коде он важен.' };
      }
      return { ok, msg: 'Не то. Проверьте написание.' };
    }
    if (task.t === 'order') {
      const order = [...card.querySelectorAll('.wt-order-row')].map(li => Number(li.dataset.si));
      ts.order = order;
      const marks = order.map((si, pos) => si === pos);
      const right = marks.filter(Boolean).length;
      ts.marks = marks;
      return { ok: right === order.length, msg: `На своих местах ${right} из ${order.length}.` };
    }
    if (task.t === 'match') {
      const sels = [...card.querySelectorAll('.wt-select')];
      const picks = sels.map(s => s.value);
      ts.picks = picks;
      if (picks.some(p => p === '')) { ts.marks = null; return { empty: true, msg: 'Сопоставьте все пункты.' }; }
      const marks = picks.map((p, r) => Number(p) === r);
      ts.marks = marks;
      const right = marks.filter(Boolean).length;
      return { ok: right === marks.length, msg: `Верно ${right} из ${marks.length}.` };
    }
    return { ok: true };
  }

  // ---------- Монтирование набора ----------
  function mount(host, tasks, state, onChange) {
    state = state || {};
    state.items = Array.isArray(state.items) ? state.items : [];
    tasks.forEach((_, i) => { state.items[i] = state.items[i] || {}; });

    const summary = () => {
      const items = state.items.slice(0, tasks.length);
      const solved = items.filter(x => x.solved).length;
      const revealed = items.filter(x => x.revealed && !x.solved).length;
      const mistakes = items.reduce((s, x) => s + (x.wrong || 0), 0);
      return { solved, revealed, mistakes, total: tasks.length, done: solved + revealed === tasks.length };
    };

    function render() {
      const s = summary();
      host.innerHTML = `<div class="wt-wrap">
        <div class="wt-progress"><span>Решено ${s.solved} из ${s.total}</span>
          <span class="wt-dots">${state.items.slice(0, tasks.length).map(x =>
            `<i class="${x.solved ? 'is-ok' : x.revealed ? 'is-shown' : ''}"></i>`).join('')}</span></div>
        ${tasks.map((t, i) => cardHtml(t, i, state.items[i])).join('')}
      </div>`;
    }

    function emit(evt) {
      const s = summary();
      Object.assign(state, { solved: s.solved, revealed: s.revealed, mistakes: s.mistakes, total: s.total, done: s.done });
      if (typeof onChange === 'function') onChange(JSON.parse(JSON.stringify(state)), evt);
    }

    host.addEventListener('click', e => {
      const card = e.target.closest('.wt-card');
      if (!card) return;
      const i = Number(card.dataset.i);
      const task = tasks[i], ts = state.items[i];
      const mv = e.target.closest('.wt-mv');
      if (mv) {
        const li = mv.closest('.wt-order-row');
        const list = li.parentNode;
        const dir = Number(mv.dataset.dir);
        const sib = dir < 0 ? li.previousElementSibling : li.nextElementSibling;
        if (!sib) return;
        if (dir < 0) list.insertBefore(li, sib); else list.insertBefore(sib, li);
        ts.order = [...list.querySelectorAll('.wt-order-row')].map(x => Number(x.dataset.si));
        ts.marks = null;
        render();
        host.querySelector(`.wt-card[data-i="${i}"] .wt-order-row[data-si="${li.dataset.si}"] .wt-mv[data-dir="${dir}"]`)?.focus();
        return;
      }
      if (e.target.closest('.wt-check')) {
        const r = check(task, i, ts, card);
        if (r.empty) { ts.msg = r.msg; ts.tries = ts.tries || 0; render(); host.querySelector(`.wt-card[data-i="${i}"] .wt-fb-host`).innerHTML = `<div class="wt-fb is-bad"><b>${esc(r.msg)}</b></div>`; return; }
        ts.tries = (ts.tries || 0) + 1;
        if (r.ok) { ts.solved = true; ts.msg = ''; }
        else { ts.wrong = (ts.wrong || 0) + 1; ts.msg = r.msg; }
        render();
        emit({ index: i, ok: !!r.ok, done: summary().done });
        return;
      }
      if (e.target.closest('.wt-help')) {
        ts.revealed = true;
        render();
        emit({ index: i, revealed: true, done: summary().done });
      }
    });
    host.addEventListener('change', e => {
      const sel = e.target.closest('.wt-select');
      if (!sel) return;
      const card = sel.closest('.wt-card');
      const ts = state.items[Number(card.dataset.i)];
      ts.picks = [...card.querySelectorAll('.wt-select')].map(s => s.value);
    });
    // Введённое, но ещё не проверенное, не теряется при перерисовке соседних задач
    host.addEventListener('input', e => {
      const inp = e.target.closest('.wt-input');
      if (!inp) return;
      state.items[Number(inp.closest('.wt-card').dataset.i)].value = inp.value;
    });
    host.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.classList.contains('wt-input')) {
        e.preventDefault();
        e.target.closest('.wt-card')?.querySelector('.wt-check')?.click();
      }
    });

    render();
    return { summary };
  }

  window.WorkshopTasks = { get, mount, answerText, HELP_AFTER };
})();
