/*
 * Лаборатории веб-разработки для уроков v2: редактор кода с живой страницей (LKit.code) и панель свойств (LKit.panel).
 *
 * code: код студента действительно выполняется в <iframe sandbox="allow-scripts"> — у него нет доступа к сайту,
 * входу и прогрессу. Каждая проверка запускается на свежей странице, при своей ширине экрана.
 *   lab: { type:'lab', code: {
 *     files: [{ name:'style.css', start:(V)=>'…', ro?: true }],      // .html/.svg → в <body>, .css → <style>, .js → <script>
 *     base?: 'css',  pre?: (V)=>'js до кода студента',  width?: 960, height?: 420, widths?: [375, 768, 1280],
 *     tests: [{ id, t, hint, w?, run: async (V, t) => true | 'что не так' }],   // run выполняется внутри песочницы
 *     solution: (V) => ({ 'style.css': '…' }), variants, questions, after } }
 *
 * panel: поля слева, живой макет справа, проверки по значениям.
 *   Предмет с атрибутом data-drag="полеX,полеY" внутри <svg> двигают мышью и стрелками (drag: true — подсказка об этом).
 *   lab: { type:'lab', panel: { fields:[{ id, t, type:'num'|'sel'|'tog'|'color', hidden?, … }], start:(V)=>({}), measure?: async (v,V)=>({}),
 *     render:(v,V,m)=>'html', readouts?:(v,V,m)=>[[t, значение]], checks:[{ id, t, hint, ok:(v,V,m)=>true|'…' }], solution, … } }
 */
(function () {
  'use strict';
  const K = window.LKit;
  const { h, esc } = K;
  const { pickVariant, askAll } = K.labKit;

  /* ── Защита от вечных циклов: считаем время внутри for/while/do ── */
  function guardLoops(src) {
    let out = '';
    let i = 0;
    const n = src.length;
    const skip = (from) => {
      const c = src[from];
      if (c === '/' && src[from + 1] === '/') { const e = src.indexOf('\n', from); return e < 0 ? n : e; }
      if (c === '/' && src[from + 1] === '*') { const e = src.indexOf('*/', from + 2); return e < 0 ? n : e + 2; }
      if (c === '"' || c === "'" || c === '`') {
        let k = from + 1;
        while (k < n && src[k] !== c) k += src[k] === '\\' ? 2 : 1;
        return Math.min(n, k + 1);
      }
      return from;
    };
    while (i < n) {
      const s = skip(i);
      if (s > i) { out += src.slice(i, s); i = s; continue; }
      const m = /^(for|while|do)\b/.exec(src.slice(i, i + 6));
      if (!m || /[\w$.]/.test(src[i - 1] || ' ')) { out += src[i++]; continue; }
      let k = i + m[0].length;
      if (m[1] !== 'do') {
        while (k < n && src[k] !== '(') k++;
        let d = 0;
        for (; k < n; k++) {
          const z = skip(k);
          if (z > k) { k = z - 1; continue; }
          if (src[k] === '(') d++;
          else if (src[k] === ')' && --d === 0) { k++; break; }
        }
      }
      while (k < n && /\s/.test(src[k])) k++;
      if (src[k] === '{') { out += src.slice(i, k + 1) + '__loop();'; i = k + 1; } else { out += m[0]; i += m[0].length; }
    }
    return out;
  }

  /* ── То, что живёт внутри песочницы ── */
  function harness() {
    // Форма не должна уводить песочницу на другой адрес: запоминаем попытку и отменяем её
    addEventListener('submit', (e) => { window.__left = !e.defaultPrevented; e.preventDefault(); });
    const send = (m) => parent.postMessage(Object.assign({ amkcode: window.__id }, m), '*');
    const txt = (x) => {
      if (typeof x === 'string') return x;
      if (x instanceof Error) return x.name + ': ' + x.message;
      try { return JSON.stringify(x); } catch (e) { return String(x); }
    };
    const logs = window.__logs = [];
    ['log', 'info', 'warn', 'error'].forEach((k) => {
      console[k] = (...a) => { const s = a.map((x) => (x === undefined ? 'undefined' : txt(x))).join(' '); logs.push(s); send({ k: 'log', lvl: k, s: s.slice(0, 400) }); };
    });
    window.__alerts = [];
    window.alert = (s) => { window.__alerts.push(String(s)); send({ k: 'log', lvl: 'info', s: 'alert: ' + s }); };
    window.addEventListener('error', (e) => { if (e.message) { (window.__errors = window.__errors || []).push(e.message); send({ k: 'log', lvl: 'error', s: e.message + (e.lineno ? ' (строка ' + e.lineno + ')' : '') }); } });
    window.addEventListener('unhandledrejection', (e) => { (window.__errors = window.__errors || []).push(txt(e.reason)); send({ k: 'log', lvl: 'error', s: 'Необработанный отказ промиса: ' + txt(e.reason) }); });
    let t0 = 0;
    window.__loop = () => {
      const now = Date.now();
      if (!t0) { t0 = now; setTimeout(() => { t0 = 0; }, 0); }
      if (now - t0 > 1200) throw new Error('Цикл не заканчивается — проверьте условие выхода');
    };
    document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href]'); if (a) e.preventDefault(); });
    document.addEventListener('submit', (e) => e.preventDefault());
    const lum = (c) => { const v = (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const t = {
      $: (s) => document.querySelector(s),
      $$: (s) => [...document.querySelectorAll(s)],
      css: (el, p) => getComputedStyle(typeof el === 'string' ? document.querySelector(el) : el).getPropertyValue(p).trim(),
      box: (el) => (typeof el === 'string' ? document.querySelector(el) : el).getBoundingClientRect(),
      wait: (ms) => new Promise((r) => setTimeout(r, ms)),
      logs, alerts: window.__alerts,
      contrast: (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, k) => k - m); return (x + 0.05) / (y + 0.05); },
      // Объявления всех правил, чей селектор содержит строку (в том числе внутри @media)
      rules: (part, media) => {
        const res = [];
        const walk = (list, cond) => [...list].forEach((r) => {
          if (r.selectorText != null && r.selectorText.includes(part) && (!media || cond.includes(media))) res.push(r);
          if (r.cssRules && r.cssRules.length) walk(r.cssRules, cond + ' ' + (r.conditionText || (r.media && r.media.mediaText) || ''));
        });
        [...document.styleSheets].forEach((s) => walk(s.cssRules, ''));
        return res;
      },
      code: (name) => window.__src[name] || ''
    };
    window.addEventListener('message', async (e) => {
      if (!e.data || e.data.k !== 'test') return;
      let r;
      try {
        const f = (0, eval)('(' + e.data.src + ')');
        r = await f(e.data.V, t);
      } catch (err) { r = txt(err); }
      send({ k: 'res', n: e.data.n, r: r === true ? true : String(r || 'Условие пока не выполнено') });
    });
    window.__start = () => {
      (window.__js || []).forEach((code) => { const s = document.createElement('script'); s.textContent = code; document.body.appendChild(s); });
      send({ k: 'ready' });
    };
  }

  const J = (x) => JSON.stringify(x).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');

  function buildDoc(id, cfg, V, files) {
    const by = (re) => cfg.files.filter((f) => re.test(f.name)).map((f) => files[f.name]);
    const named = (src, name) => src + '\n//# sourceURL=sandbox/' + name; // в F12 у кода ученика есть имя файла
    const js = (cfg.pre ? [named(cfg.pre(V), 'server.js')] : []).concat(cfg.files.filter((f) => /\.js$/.test(f.name)).map((f) => named(guardLoops(files[f.name]), f.name)));
    return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script>window.__id=${J(id)};window.__js=${J(js)};window.__src=${J(files)};(${harness.toString()})();<\/script>
<style>*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;color:#16181d;background:#fff}${cfg.base || ''}</style>
${by(/\.css$/).map((c) => `<style>${c.replace(/<\/style/gi, '<\\/style')}</style>`).join('')}</head><body>${by(/\.(html|svg)$/).join('\n')}<script>window.__start()<\/script></body></html>`;
  }

  let seq = 0;

  function code(el, cfg, api) {
    const V = pickVariant(cfg, api);
    const st = api.state;
    const start = (f) => (typeof f.start === 'function' ? f.start(V) : f.start);
    st.files = st.files || {};
    const files = () => Object.fromEntries(cfg.files.map((f) => [f.name, !f.ro && st.files[f.name] != null ? st.files[f.name] : start(f)]));
    const root = h('div.lk-code', { 'data-case': st.caseIdx });
    const id = 'c' + (++seq) + Date.now().toString(36);
    const H = cfg.height || 420;
    const widths = cfg.widths || [cfg.width || 960];
    let width = widths.includes(cfg.width) ? cfg.width : widths[widths.length - 1];
    let cur = Math.max(0, cfg.files.findIndex((f) => !f.ro));

    // Редактор
    const tabs = h('div.lk-code-tabs', { role: 'tablist' });
    const gut = h('pre.lk-code-gut', { 'aria-hidden': 'true' });
    const ta = h('textarea.lk-code-ta', { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', 'aria-label': 'Редактор кода' });
    const editor = h('div.lk-code-ed', tabs, h('div.lk-code-body', gut, ta), h('small.lk-code-tip', 'Tab — отступ, Esc и Tab — выйти из редактора, Ctrl+Enter — проверить'));
    // Живая страница
    const frame = h('iframe.lk-code-frame', { sandbox: 'allow-scripts allow-forms', title: 'Результат вашего кода' });
    const view = h('div.lk-code-view', frame);
    const wbar = h('div.lk-code-w');
    const con = h('div.lk-code-con', { role: 'log', 'aria-label': 'Консоль' });
    const preview = h('div.lk-code-pv', wbar, view, con);
    const list = h('ol.lk-code-tests');
    const msg = h('div.lk-bench-msg', { 'aria-live': 'polite' }, 'Измените код и нажмите «Проверить».');
    const run = h('button.lk-btn.lk-btn--primary', { type: 'button' }, 'Проверить');
    const hint = h('button.lk-btn', { type: 'button' }, 'Подсказка');
    const reset = h('button.lk-btn', { type: 'button' }, 'Начать файл заново');
    const sol = h('button.lk-btn', { type: 'button', hidden: true }, 'Показать решение');
    const qbox = h('div.lk-bench-qs');
    root.append(h('div.lk-code-grid', editor, preview), h('div.lk-row', run, hint, sol, reset), msg, list, qbox);
    el.append(root);

    const res = {};
    const file = () => cfg.files[cur];
    const lines = () => { const n = ta.value.split('\n').length; gut.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); root.style.setProperty('--lines', Math.max(n, 6)); };
    function drawTabs() {
      tabs.innerHTML = '';
      cfg.files.forEach((f, i) => tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(i === cur), class: i === cur ? 'is-sel' : '', onclick: () => { cur = i; drawTabs(); } }, f.name + (f.ro ? ' · чтение' : ''))));
      ta.value = files()[file().name];
      ta.readOnly = !!file().ro;
      reset.disabled = !!file().ro;
      lines();
    }
    function drawTests() {
      list.innerHTML = '';
      cfg.tests.forEach((t) => {
        const r = st.codeOk ? true : res[t.id];
        list.append(h('li', { class: r === true ? 'is-ok' : r ? 'is-bad' : '' }, h('b', r === true ? '✓' : r ? '✗' : '○'), h('div', h('span', { html: typeof t.t === 'function' ? t.t(V) : t.t }), r && r !== true ? h('small', String(r)) : null)));
      });
      sol.hidden = !((st.fails || 0) >= 3 && !st.codeOk);
    }
    function scale() {
      const w = view.clientWidth || 300;
      const k = Math.min(1, w / width);
      frame.style.width = width + 'px';
      frame.style.height = H + 'px';
      frame.style.transform = `scale(${k})`;
      view.style.height = Math.round(H * k) + 'px';
    }
    function drawW() {
      wbar.innerHTML = '';
      if (widths.length < 2) { wbar.append(h('small', `Страница, ширина ${width} px`)); return; }
      wbar.append(h('small', 'Ширина экрана'));
      widths.forEach((w) => wbar.append(h('button', { type: 'button', class: 'lk-chip' + (w === width ? ' is-sel' : ''), 'aria-pressed': String(w === width), onclick: () => { width = w; drawW(); scale(); } }, w + ' px')));
    }

    // Связь с песочницей: слушаем только своё окно
    let onReady = null;
    let onRes = null;
    let quiet = false;
    const onMsg = (e) => {
      if (e.source !== frame.contentWindow || !e.data || e.data.amkcode !== id) return;
      const d = e.data;
      if (d.k === 'ready' && onReady) onReady();
      else if (d.k === 'res' && onRes) onRes(d);
      else if (d.k === 'log' && !quiet && con.children.length < 60) con.append(h('div', { class: 'is-' + d.lvl }, d.s));
    };
    window.addEventListener('message', onMsg);
    const load = () => new Promise((ok) => {
      const to = setTimeout(ok, 3000);
      onReady = () => { clearTimeout(to); onReady = null; ok(); };
      frame.srcdoc = buildDoc(id, cfg, V, files());
    });
    let busy = false;
    let again = null;
    const refresh = () => { if (busy) return; con.innerHTML = ''; quiet = false; load(); };
    let n = 0;
    const one = (t) => new Promise((ok) => {
      const k = ++n;
      const to = setTimeout(() => { onRes = null; ok('Код не ответил за 5 секунд'); }, 5000);
      onRes = (d) => { if (d.n !== k) return; clearTimeout(to); onRes = null; ok(d.r); };
      frame.contentWindow.postMessage({ k: 'test', n: k, V: JSON.parse(JSON.stringify(V)), src: t.run.toString() }, '*');
    });
    async function check() {
      if (busy) return;
      busy = true;
      clearTimeout(again);
      run.disabled = true;
      msg.textContent = 'Проверяем на живой странице…';
      const back = width;
      quiet = true;
      for (const t of cfg.tests) {
        width = t.w || cfg.width || widths[widths.length - 1];
        scale();
        await load();
        await new Promise((r) => setTimeout(r, 30));
        res[t.id] = await one(t);
      }
      width = back;
      drawW();
      scale();
      busy = false;
      refresh();
      run.disabled = false;
      const good = cfg.tests.filter((t) => res[t.id] === true).length;
      if (good === cfg.tests.length) {
        const first = !st.codeOk;
        st.codeOk = true;
        msg.innerHTML = '<b>Все проверки пройдены.</b> Осталось ответить на вопросы ниже.';
        if (first) askAll(root, qbox, cfg, V, api);
      } else {
        st.fails = (st.fails || 0) + 1;
        const bad = cfg.tests.find((t) => res[t.id] !== true);
        msg.innerHTML = `Пройдено ${good} из ${cfg.tests.length}. <span class="lk-bad">Первая ошибка:</span> ${esc(res[bad.id])}`;
      }
      api.save();
      drawTests();
    }
    run.addEventListener('click', check);
    ta.addEventListener('input', () => {
      if (file().ro) return;
      st.files[file().name] = ta.value;
      lines();
      clearTimeout(again);
      again = setTimeout(() => { api.save(); refresh(); }, 600);
    });
    ta.addEventListener('scroll', () => { gut.scrollTop = ta.scrollTop; });
    let esc1 = false;
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); check(); return; }
      if (e.key === 'Escape') { esc1 = true; return; }
      if (e.key === 'Tab' && !esc1 && !e.shiftKey && !ta.readOnly) {
        e.preventDefault();
        ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
        ta.dispatchEvent(new Event('input'));
      }
      esc1 = false;
    });
    hint.addEventListener('click', () => {
      const t = cfg.tests.find((x) => res[x.id] !== true) || cfg.tests[0];
      st.hinted = st.hinted || {};
      if (!st.hinted[t.id] && !st.codeOk) { st.hinted[t.id] = 1; st.miss = (st.miss || 0) + 0.5; api.save(); }
      msg.innerHTML = `<b>Подсказка.</b> ${typeof t.hint === 'function' ? t.hint(V) : t.hint}`;
    });
    reset.addEventListener('click', () => { delete st.files[file().name]; api.save(); drawTabs(); refresh(); });
    sol.addEventListener('click', () => {
      if (!st.solved) { st.solved = 1; st.miss = (st.miss || 0) + 4; }
      Object.assign(st.files, cfg.solution(V));
      api.save();
      drawTabs();
      refresh();
      msg.innerHTML = '<b>Это готовое решение.</b> Разберите каждую строку, сравните со своей и нажмите «Проверить». Оценка лаборатории будет ниже.';
    });

    root.__set = (f) => { Object.assign(st.files, f || cfg.solution(V)); drawTabs(); };
    root.__check = check;
    root.__res = res;
    drawTabs();
    drawTests();
    drawW();
    scale();
    const ro = window.ResizeObserver ? new ResizeObserver(scale) : null;
    if (ro) ro.observe(view);
    refresh();
    if (st.codeOk) { msg.innerHTML = '<b>Все проверки пройдены.</b>'; askAll(root, qbox, cfg, V, api); }
    api.focus && api.focus({ lab: 'Редактор кода с автопроверками. Готовое решение не раскрывать, помогать наводящими вопросами.' });
    return { destroy() { window.removeEventListener('message', onMsg); if (ro) ro.disconnect(); clearTimeout(again); } };
  }

  /* ── Панель свойств: числа и переключатели управляют живым макетом ── */
  /* ── Помощники холста для уроков дизайна ── */
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16));
  const lumHex = (hex) => { const v = rgb(hex).map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  let pen = null;
  K.gd = {
    rgb,
    contrast: (a, b) => { const [x, y] = [lumHex(a), lumHex(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); },
    // Приблизительный показ краски на экране; точный цвет даёт профиль типографии
    cmyk: (c, m, y, k) => '#' + [c, m, y].map((x) => Math.round(255 * (1 - x / 100) * (1 - k / 100)).toString(16).padStart(2, '0')).join(''),
    art: (w, h, body, max) => `<svg viewBox="0 0 ${w} ${h}" style="display:block;width:100%;max-width:${max || w}px;${w / h > 1.15 ? `min-width:${Math.min(max || w, 560)}px;` : ''}margin:14px auto;background:#fff" font-family="system-ui,sans-serif">${body}</svg>`,
    // Предмет, который двигают мышью, пальцем или стрелками: ids — поля X и Y
    drag: (ids, name, body) => `<g data-drag="${ids}" tabindex="0" role="button" aria-label="${esc(name)}: двигайте стрелками">${body}</g>`,
    width: (s, px, weight) => { pen = pen || document.createElement('canvas').getContext('2d'); if (!pen) return s.length * px * 0.55; pen.font = `${weight || 400} ${px}px system-ui,sans-serif`; return pen.measureText(s).width; },
    hit: (a, b, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap,
    inside: (a, b) => a.x >= b.x - 0.01 && a.y >= b.y - 0.01 && a.x + a.w <= b.x + b.w + 0.01 && a.y + a.h <= b.y + b.h + 0.01
  };

  function panel(el, cfg, api) {
    const V = pickVariant(cfg, api);
    const st = api.state;
    st.v = Object.assign({}, cfg.start(V), st.v || {});
    const root = h('div.lk-panel', { 'data-case': st.caseIdx });
    const form = h('div.lk-panel-f');
    const host = h('div.lk-panel-host');
    const shadow = host.attachShadow({ mode: 'open' });
    const ro = h('dl.lk-panel-ro');
    const list = h('ol.lk-code-tests');
    const msg = h('div.lk-bench-msg', { 'aria-live': 'polite' }, cfg.drag ? 'Двигайте предметы на холсте мышью, пальцем или стрелками (Shift — быстрее). Свойства меняются вместе с ними. На телефоне широкий холст листается вбок.' : 'Меняйте свойства: макет обновляется сразу.');
    const run = h('button.lk-btn.lk-btn--primary', { type: 'button' }, 'Проверить');
    const hint = h('button.lk-btn', { type: 'button' }, 'Подсказка');
    const qbox = h('div.lk-bench-qs');
    root.append(h('div.lk-panel-grid', form, h('div.lk-panel-side', host, ro)), h('div.lk-row', run, hint), msg, list, qbox);
    el.append(root);
    const res = {};
    let m = {};
    let turn = 0;
    // Перетаскивание: сдвиг на экране переводится в единицы холста
    let held = null;
    const field = (id) => cfg.fields.find((f) => f.id === id);
    const put = (id, x) => {
      const f = field(id);
      if (!f) return;
      const s = f.step || 1;
      st.v[id] = Number(Math.min(f.max, Math.max(f.min, Math.round(x / s) * s)).toFixed(3));
      const i = form.querySelector(`[data-f="${id}"]`);
      if (i) i.value = st.v[id];
    };
    shadow.addEventListener('pointerdown', (e) => {
      const g = e.target.closest && e.target.closest('[data-drag]');
      if (!g) return;
      e.preventDefault();
      held = g.dataset.drag;
      const [ix, iy] = held.split(',');
      const k = g.getScreenCTM().a || 1;
      const from = { x: e.clientX, y: e.clientY, vx: st.v[ix], vy: st.v[iy] };
      const move = (q) => { if (ix) put(ix, from.vx + (q.clientX - from.x) / k); if (iy) put(iy, from.vy + (q.clientY - from.y) / k); draw(); };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); api.save(); };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
      g.focus({ preventScroll: true });
    });
    shadow.addEventListener('keydown', (e) => {
      const g = e.target.closest && e.target.closest('[data-drag]');
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!g || !d) return;
      e.preventDefault();
      held = g.dataset.drag;
      held.split(',').forEach((id, i) => { const f = field(id); if (f && d[i]) put(id, st.v[id] + d[i] * (f.step || 1) * (e.shiftKey ? 10 : 1)); });
      api.save();
      draw();
    });
    async function draw() {
      const k = ++turn;
      const got = cfg.measure ? await cfg.measure(st.v, V) : {};
      if (k !== turn) return;
      m = got;
      shadow.innerHTML = `<style>*{box-sizing:border-box}:host{display:block;overflow-x:auto;font:16px/1.4 system-ui,sans-serif;color:#16181d}[data-drag]{cursor:move;touch-action:none;outline:none}[data-drag]:focus-visible{outline:3px solid #2563eb;outline-offset:3px}</style>${cfg.render(st.v, V, m)}`;
      if (held) { const t = shadow.querySelector(`[data-drag="${held}"]`); if (t && shadow.activeElement !== t) t.focus({ preventScroll: true }); }
      ro.innerHTML = '';
      (cfg.readouts ? cfg.readouts(st.v, V, m) : []).forEach(([t, x]) => ro.append(h('div', h('dt', t), h('dd', String(x)))));
    }
    function drawForm() {
      form.innerHTML = '';
      let g = null;
      cfg.fields.forEach((f) => {
        if (f.hidden) return; // точка есть только на холсте
        if (f.group !== g) { g = f.group; if (g) form.append(h('small.lv-kicker2', g)); }
        const set = (x) => { held = null; st.v[f.id] = x; api.save(); draw(); };
        if (f.type === 'num') {
          const i = h('input.lk-panel-in', { type: 'number', min: f.min, max: f.max, step: f.step || 1, value: st.v[f.id], 'data-f': f.id });
          i.addEventListener('input', () => { const x = Number(i.value); if (i.value !== '' && x >= f.min && x <= f.max) set(x); });
          form.append(h('label', h('span', f.t), i, f.unit ? h('i', f.unit) : null));
        } else if (f.type === 'color') {
          const code2 = h('i', st.v[f.id]);
          const i = h('input.lk-panel-in.lk-panel-color', { type: 'color', value: st.v[f.id], 'data-f': f.id });
          i.addEventListener('input', () => { code2.textContent = i.value; set(i.value); });
          form.append(h('label.is-color', h('span', f.t), i, code2));
        } else if (f.type === 'sel') {
          const s = h('select.lk-panel-in', { 'data-f': f.id }, f.options.map(([v, t]) => h('option', { value: v, selected: v === st.v[f.id] }, t)));
          s.addEventListener('change', () => set(s.value));
          form.append(h('label', h('span', f.t), s));
        } else {
          const c = h('input', { type: 'checkbox', 'data-f': f.id });
          c.checked = !!st.v[f.id];
          c.addEventListener('change', () => set(c.checked));
          form.append(h('label.is-tog', c, h('span', f.t)));
        }
      });
    }
    function drawTests() {
      list.innerHTML = '';
      cfg.checks.forEach((t) => {
        const r = st.codeOk ? true : res[t.id];
        list.append(h('li', { class: r === true ? 'is-ok' : r ? 'is-bad' : '' }, h('b', r === true ? '✓' : r ? '✗' : '○'), h('div', h('span', { html: typeof t.t === 'function' ? t.t(V) : t.t }), r && r !== true ? h('small', String(r)) : null)));
      });
    }
    async function check() {
      run.disabled = true;
      await draw();
      cfg.checks.forEach((c) => { res[c.id] = c.ok(st.v, V, m); });
      run.disabled = false;
      const good = cfg.checks.filter((c) => res[c.id] === true).length;
      if (good === cfg.checks.length) {
        const first = !st.codeOk;
        st.codeOk = true;
        msg.innerHTML = '<b>Макет собран верно.</b> Осталось ответить на вопросы ниже.';
        if (first) askAll(root, qbox, cfg, V, api);
      } else msg.innerHTML = `Выполнено ${good} из ${cfg.checks.length}. <span class="lk-bad">Сначала исправьте:</span> ${esc(res[cfg.checks.find((c) => res[c.id] !== true).id])}`;
      api.save();
      drawTests();
    }
    run.addEventListener('click', check);
    hint.addEventListener('click', () => {
      const t = cfg.checks.find((x) => res[x.id] !== true) || cfg.checks[0];
      st.hinted = st.hinted || {};
      if (!st.hinted[t.id] && !st.codeOk) { st.hinted[t.id] = 1; st.miss = (st.miss || 0) + 0.5; api.save(); }
      msg.innerHTML = `<b>Подсказка.</b> ${typeof t.hint === 'function' ? t.hint(V) : t.hint}`;
    });
    root.__set = (v) => { Object.assign(st.v, v || cfg.solution(V)); drawForm(); };
    root.__check = check;
    root.__res = res;
    drawForm();
    drawTests();
    draw();
    if (st.codeOk) askAll(root, qbox, cfg, V, api);
    api.focus && api.focus({ lab: 'Панель свойств макета с автопроверками. Готовые числа не раскрывать.' });
    return {};
  }

  K.code = code;
  K.panel = panel;
  K.guardLoops = guardLoops;
})();
