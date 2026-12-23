/*
 * AMK SkillHub · ИИ-наставник урока v2
 *
 * Видит урок, текущий блок, шаг/задание (focus) и последние ошибки студента и передаёт это в
 * Edge Function ai-mentor (js/lesson/ai-client.js). Режимы: объяснить, подсказка (3 уровня,
 * без готового ответа), разбор ошибки, упражнение, что повторить, свободный вопрос.
 *
 * Без ИИ (не вошёл, функция не развёрнута, лимит) наставник честно говорит об этом и показывает
 * только то, что написал автор урока для этого места: подсказки, объяснения ошибок, ссылки на повтор.
 * Случайных или общих фраз нет.
 *
 * Во время испытания на время наставник выключен.
 */
(function () {
  'use strict';
  const K = window.LKit;
  const { h, esc } = K;
  let L = null;
  let ctx = null;
  let block = null;
  let focus = {};
  let hintLevel = {};
  const mistakes = [];
  let history = [];
  let ui = {};
  let ai = { ok: false, reason: 'checking' };
  let busy = false;

  const md = (t) => esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^\s*[-•]\s+(.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
    .replace(/\n{2,}/g, '<br><br>').replace(/\n/g, '<br>');

  function init(lesson, c) {
    L = lesson;
    ctx = c;
    const panel = h('aside.lv-mentor#lv-mentor', { 'aria-label': 'Наставник урока' });
    ui.status = h('span.lv-m-status', 'Проверяем ИИ…');
    ui.msgs = h('div.lv-m-msgs', { 'aria-live': 'polite' });
    ui.chips = h('div.lv-m-chips');
    ui.input = h('input.lv-m-input', { type: 'text', placeholder: 'Спросите про этот шаг…', 'aria-label': 'Вопрос наставнику', maxlength: 600 });
    ui.send = h('button.lv-m-send', { type: 'submit', 'aria-label': 'Отправить' }, '→');
    const form = h('form.lv-m-form', ui.input, ui.send);
    form.addEventListener('submit', (e) => { e.preventDefault(); const t = ui.input.value.trim(); if (t) { ui.input.value = ''; ask('chat', t); } });
    panel.append(
      h('div.lv-m-head', h('div', h('b', 'Наставник'), ui.status), h('button.lv-m-close', { type: 'button', 'aria-label': 'Скрыть наставника', onclick: () => toggle(false) }, '×')),
      ui.msgs, ui.chips, form);
    document.getElementById('lv-app').querySelector('.lv-body').append(panel);
    ui.panel = panel;
    if (window.matchMedia('(min-width: 1180px)').matches && !document.body.classList.contains('lv-board')) panel.classList.add('is-open');
    window.AMKAI.status().then((s) => { ai = s; drawStatus(); }).catch(() => { ai = { ok: false, reason: 'error' }; drawStatus(); });
    document.addEventListener('amk:auth', () => window.AMKAI.status(true).then((s) => { ai = s; drawStatus(); }));
  }

  function drawStatus() {
    ui.status.textContent = ai.ok ? 'ИИ на связи' : 'ИИ недоступен — подсказки урока';
    ui.status.className = 'lv-m-status ' + (ai.ok ? 'is-on' : 'is-off');
    ui.input.disabled = !ai.ok || locked();
    ui.send.disabled = ui.input.disabled;
    ui.input.placeholder = locked() ? 'Во время испытания наставник молчит' : (ai.ok ? 'Спросите про этот шаг…' : window.AMKAI.reasonText(ai.reason));
    drawChips();
  }

  // Наставник молчит только пока идёт таймер испытания (включает и снимает блок challenge)
  let quiet = false;
  const locked = () => quiet;
  function lock(v) { quiet = !!v; if (ui.status) drawStatus(); }

  function toggle(on) {
    const open = on == null ? !ui.panel.classList.contains('is-open') : on;
    ui.panel.classList.toggle('is-open', open);
    if (open) ui.input.focus({ preventScroll: true });
  }

  function setBlock(b) {
    block = b;
    focus = {};
    quiet = false;
    drawStatus();
  }
  function setFocus(f) { focus = Object.assign({}, focus, f); }
  function noteMistake(d) {
    if (!d) return;
    mistakes.push(Object.assign({ at: Date.now(), block: block && block.type }, d));
    if (mistakes.length > 12) mistakes.shift();
    drawChips();
  }

  function drawChips() {
    if (!ui.chips) return;
    ui.chips.innerHTML = '';
    if (locked()) return;
    const add = (mode, label) => ui.chips.append(h('button.lv-m-chip', { type: 'button', onclick: () => ask(mode) }, label));
    add('explain', 'Объясни иначе');
    if (block && /practice|challenge|workshop3d|lab|theory/.test(block.type)) add('hint', `Подсказка${hintLevel[block.id] ? ` ${Math.min(3, hintLevel[block.id] + 1)}` : ''}`);
    if (mistakes.length) add('mistake', 'Разбери мою ошибку');
    add('exercise', 'Дай упражнение');
    if (mistakes.length >= 2 || (block && block.type === 'review')) add('recommend', 'Что повторить');
  }

  function say(who, html, meta) {
    const m = h('div.lv-m-msg', { class: 'lv-m-msg is-' + who });
    m.innerHTML = html;
    if (meta) m.append(h('small.lv-m-meta', meta));
    ui.msgs.append(m);
    ui.msgs.scrollTop = ui.msgs.scrollHeight;
    return m;
  }

  // То, что автор урока написал для текущего места (без ИИ)
  function authored(mode) {
    const b = block || {};
    const mt = b.mentor || {};
    if (mode === 'hint') {
      const lvl = hintLevel[b.id] || 1;
      const list = mt.hints || b.hints || (b.cfg && b.cfg.hints) || [];
      if (list.length) return `<b>Подсказка ${Math.min(lvl, list.length)} из ${list.length}.</b> ${list[Math.min(lvl, list.length) - 1]}`;
    }
    if (mode === 'mistake') {
      const last = mistakes[mistakes.length - 1];
      if (last) return `<b>Ваш ответ:</b> ${esc(last.chosen || '')}<br>${last.why ? esc(last.why) : 'Для этого варианта автор урока не оставил разбора — сверьтесь с шагом теории.'}`;
    }
    if (mode === 'explain' && mt.explain) return mt.explain;
    if (mode === 'exercise' && mt.exercise) return mt.exercise;
    if (mode === 'recommend') {
      const rv = L.blocks.find((x) => x.type === 'review');
      const rep = (rv && rv.repeat) || [];
      const ms = mistakes.slice(-5).map((x) => `<li>${esc(x.q || '')}${x.chosen ? ` — «${esc(x.chosen)}»` : ''}</li>`).join('');
      if (ms || rep.length) return `${ms ? `<b>Где были ошибки:</b><ul>${ms}</ul>` : ''}${rep.length ? `<b>Повторить:</b><ul>${rep.map((r) => `<li>${esc(r.t)}</li>`).join('')}</ul>` : ''}`;
    }
    return '';
  }

  const LABELS = { explain: 'Объясни иначе', hint: 'Подсказка', mistake: 'Разбери мою ошибку', exercise: 'Дай упражнение', recommend: 'Что повторить' };

  async function ask(mode, text) {
    if (busy || locked()) return;
    toggle(true);
    say('me', esc(text || LABELS[mode] || ''));
    if (mode === 'hint' && block) hintLevel[block.id] = Math.min(3, (hintLevel[block.id] || 0) + 1);
    if (!ai.ok) {
      const a = authored(mode);
      say('bot', a || 'Для этого места урока у автора нет готовой подсказки, а ИИ сейчас недоступен.', `Из материалов урока · ${window.AMKAI.reasonText(ai.reason)}`);
      drawChips();
      return;
    }
    busy = true;
    const wait = say('bot', '<span class="lv-m-dots"><i></i><i></i><i></i></span>');
    const st = ctx.state();
    const r = await window.AMKAI.mentor({
      mode,
      lesson: { spec: L.spec, num: L.num, title: L.title, goal: L.goal || '' },
      block: block ? { type: block.type, title: block.title || '' } : null,
      focus: Object.assign({}, focus, {
        lesson_goal: L.goal || '',
        author_hints: ((block && (block.mentor && block.mentor.hints || block.hints)) || []).map(K.stripTags).slice(0, 3),
        recent_mistakes: mistakes.slice(-5).map((m) => ({ q: m.q, chosen: m.chosen, why: m.why })),
        lesson_mistakes: (st.mistakes || []).slice(-8),
        progress: Object.fromEntries(L.blocks.map((b) => [b.type, !!(st.blocks[b.id] && st.blocks[b.id].done)]))
      }),
      hint_level: block ? hintLevel[block.id] || 1 : 1,
      message: text || '',
      history: history.slice(-6)
    });
    busy = false;
    wait.remove();
    if (r.ok) {
      history.push({ role: 'user', content: text || LABELS[mode] }, { role: 'assistant', content: r.reply });
      history = history.slice(-10);
      say('bot', md(r.reply), `ИИ · ${r.model || 'наставник'}`);
    } else {
      ai = { ok: false, reason: r.reason };
      drawStatus();
      const a = authored(mode);
      say('bot', a || 'ИИ не ответил, а для этого места у автора урока нет готовой подсказки.', `Из материалов урока · ${r.reasonText}`);
    }
    drawChips();
  }

  window.AMKMentor = { init, setBlock, setFocus, noteMistake, ask, toggle, lock };
})();
