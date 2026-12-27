/*
 * Лаборатории автоэлектрики для уроков v2: схема с мультиметром (LKit.circuit) и осциллограф (LKit.scope).
 *
 * circuit: значения не записаны в уроке, а рассчитываются методом узловых потенциалов, поэтому студент может
 * мерить между любыми точками, а неисправность — это просто другое сопротивление детали.
 *   lab: { type:'lab', circuit: {
 *     w, h, ref: 'узел массы',
 *     nodes: { id: [x, y, 'подпись', 'под'|'над'] },
 *     parts: [{ id, a, b, t, kind:'bat'|'fuse'|'lamp'|'motor'|'sw'|'res'|'wire'|'coil', r, e?,
 *               ctl?: 'id переключателя', nc?: true, hide?: true, coil?: 'id обмотки', pull?: В }],
 *     controls: [{ id, t, on }],
 *     tasks: [{ id, t, mode:'V'|'R'|'A', a, b | part, ctl:{ id: bool }, spec?, digits? }],
 *     variants: [{ set: { partId: { r } }, … }], questions: (V, vals) => […], after: (V) => '…' } }
 *
 * scope: { tUnit, span, channels:[{ name, unit, min, max }], signal: (V) => [f1, f2],
 *     tasks: [{ id, t, read:'dt'|'v'|'dv', ch?, ok:(V)=>[min,max], auto:(V)=>[t1,t2], digits?, hint? }], variants, questions, after }
 */
(function () {
  'use strict';
  const K = window.LKit;
  const { h, svg } = K;
  const OPEN = 1e8;

  /* ── Общее для стендов: выбор варианта и вопросы после замеров ── */
  function pickVariant(cfg, api) {
    const st = api.state;
    if (st.caseIdx == null || st.caseIdx >= cfg.variants.length) { st.caseIdx = Math.floor(Math.random() * cfg.variants.length); api.save(); }
    st.vals = st.vals || {};
    return cfg.variants[st.caseIdx];
  }

  function askAll(root, box, cfg, V, api) {
    const st = api.state;
    if (st.labDone) {
      box.append(h('div.lk-fb.is-ok', { html: `<b>Лаборатория пройдена.</b> ${cfg.after ? cfg.after(V) : ''}` }));
      return;
    }
    const qs = (cfg.questions ? cfg.questions(V, st.vals) : []).filter(Boolean);
    root.__bench = { q: JSON.parse(JSON.stringify(qs)) };
    const scores = [];
    const mistakes = [];
    const next = (k) => {
      if (k >= qs.length) {
        st.labDone = true;
        api.save();
        if (cfg.after) box.append(h('div.lk-fb.is-ok', { html: `<b>Итог стенда.</b> ${cfg.after(V)}` }));
        const avg = scores.length ? scores.reduce((a, x) => a + x, 0) / scores.length : 1;
        api.complete({ score: Math.max(0.3, avg - (st.miss || 0) * 0.08), mistakes });
        return;
      }
      const q = qs[k];
      const el = h('div.lk-bench-q', q.title ? h('div.lv-ch-step', q.title) : null);
      box.append(el);
      K[q.kind](el, q.cfg, (r) => { scores.push(r.score); mistakes.push(...(r.mistakes || [])); next(k + 1); });
    };
    next(0);
  }

  function drawTasks(table, cfg, st, V, cur, onPick) {
    const spec = cfg.tasks.some((t) => t.spec);
    table.innerHTML = '';
    table.append(h('thead', h('tr', h('th', 'Нужно измерить'), spec ? h('th', 'Норма') : null, h('th', 'Замер'))),
      h('tbody', cfg.tasks.map((t, i) => {
        const x = st.vals[t.id];
        const s = t.spec;
        const bad = x != null && s && ((s[0] != null && x < s[0] - 1e-9) || (s[1] != null && x > s[1] + 1e-9));
        const st1 = !s ? '—' : s[1] == null ? `≥ ${s[0]}` : s[0] == null ? `≤ ${s[1]}` : `${s[0]}–${s[1]}`;
        const name = onPick ? h('button', { type: 'button', class: 'lk-el-task' + (i === cur ? ' is-sel' : ''), 'aria-pressed': String(i === cur), onclick: () => onPick(i) }, (x != null ? '✓ ' : '') + t.t) : (x != null ? '✓ ' : '') + t.t;
        return h('tr', h('th', name), spec ? h('td', st1) : null, h('td', { class: bad ? 'is-bad' : '' }, x == null ? '—' : t.show ? t.show(x) : show(x, t)));
      })));
  }
  const show = (x, t) => fmtVal(x, t.mode, t);

  function fmtVal(x, mode, t) {
    if (t && t.unit) return `${x.toFixed(t.digits == null ? 2 : t.digits)} ${t.unit}`;
    if (mode === 'R') return x >= 5e6 ? 'OL (обрыв)' : x >= 1000 ? `${(x / 1000).toFixed(2)} кОм` : `${x.toFixed(x < 10 ? 2 : 1)} Ом`;
    if (mode === 'A') return Math.abs(x) < 1 ? `${(x * 1000).toFixed(0)} мА` : `${x.toFixed(x < 20 ? 2 : 0)} А`;
    return Math.abs(x) < 0.1 && x ? `${(x * 1000).toFixed(1)} мВ` : `${x.toFixed(2)} В`;
  }

  /* ── Расчёт цепи: узловые потенциалы, источники — ЭДС с внутренним сопротивлением ── */
  function solve(cfg, parts, ctl, inject) {
    const ids = Object.keys(cfg.nodes);
    const N = ids.length;
    const at = {};
    ids.forEach((id, i) => { at[id] = i; });
    const ref = at[inject ? inject[1] : cfg.ref];
    const closed = {};
    let v = null;
    const conducts = (p) => {
      if (p.ctl && !(p.nc ? !ctl[p.ctl] : ctl[p.ctl])) return false;
      if (p.coil) return p.nc ? !closed[p.coil] : !!closed[p.coil];
      return true;
    };
    // Реле: контакт зависит от напряжения на обмотке, поэтому считаем несколько проходов
    for (let pass = 0; pass < 4; pass++) {
      const A = ids.map(() => new Float64Array(N + 1));
      for (let i = 0; i < N; i++) A[i][i] = 1e-10;
      parts.forEach((p) => {
        if (!conducts(p)) return;
        if (inject && p.e) return;
        const g = 1 / Math.max(1e-5, p.r == null ? 0.001 : p.r);
        const a = at[p.a];
        const b = at[p.b];
        A[a][a] += g; A[b][b] += g; A[a][b] -= g; A[b][a] -= g;
        if (p.e) { A[a][N] += p.e * g; A[b][N] -= p.e * g; }
      });
      if (inject) A[at[inject[0]]][N] += 1;
      A[ref].fill(0);
      A[ref][ref] = 1;
      for (let i = 0; i < N; i++) {
        let m = i;
        for (let k = i + 1; k < N; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k;
        [A[i], A[m]] = [A[m], A[i]];
        for (let k = 0; k < N; k++) {
          if (k === i || !A[k][i]) continue;
          const f = A[k][i] / A[i][i];
          for (let j = i; j <= N; j++) A[k][j] -= f * A[i][j];
        }
      }
      v = {};
      ids.forEach((id, i) => { v[id] = A[i][N] / A[i][i]; });
      let changed = false;
      parts.filter((p) => p.pull).forEach((p) => {
        const on = !inject && p.r < 1e5 && Math.abs(v[p.a] - v[p.b]) >= p.pull;
        if (!!closed[p.id] !== on) { closed[p.id] = on; changed = true; }
      });
      if (!changed) break;
    }
    const amps = {};
    parts.forEach((p) => { amps[p.id] = conducts(p) ? (v[p.a] - v[p.b] - (p.e || 0)) / Math.max(1e-5, p.r == null ? 0.001 : p.r) : 0; });
    return { v, amps, conducts };
  }

  function symbol(p, x, y, ang) {
    const g = svg('g', { transform: `translate(${x} ${y}) rotate(${ang})`, class: 'lk-ce-sym' });
    const add = (tag, a) => g.append(svg(tag, a));
    const back = (w, hh) => add('rect', { x: -w / 2, y: -hh / 2, width: w, height: hh, class: 'bg' });
    if (p.kind === 'bat') { back(16, 34); add('path', { d: 'M-5 -15V15M5 -8V8' }); }
    else if (p.kind === 'fuse') { back(38, 16); add('rect', { x: -19, y: -7, width: 38, height: 14, rx: 3 }); add('path', { d: 'M-19 0H19' }); }
    else if (p.kind === 'lamp') { back(28, 28); add('circle', { r: 14 }); add('path', { d: 'M-10 -10L10 10M-10 10L10 -10' }); }
    else if (p.kind === 'motor') {
      back(32, 32); add('circle', { r: 16 });
      const t = svg('text', { y: 6, transform: `rotate(${-ang})`, class: 'm' }); t.textContent = 'M'; g.append(t);
    } else if (p.kind === 'coil') { back(38, 20); add('rect', { x: -19, y: -9, width: 38, height: 18 }); add('path', { d: 'M-8 9L8 -9' }); }
    else if (p.kind === 'sw') {
      back(34, 10); add('circle', { cx: -15, r: 3 }); add('circle', { cx: 15, r: 3 });
      add('path', { d: 'M-12 0L15 0', class: 'arm' });
    } else if (p.kind === 'res') { back(38, 16); add('rect', { x: -19, y: -8, width: 38, height: 16 }); }
    return g;
  }

  function circuit(el, cfg, api) {
    const st = api.state;
    const V = pickVariant(cfg, api);
    const parts = cfg.parts.map((p) => Object.assign({}, p, (V.set || {})[p.id]));
    const ctl = {};
    (cfg.controls || []).forEach((c) => { ctl[c.id] = !!c.on; });
    const modes = ['V', 'R', 'A'].filter((m) => cfg.tasks.some((t) => t.mode === m) || m === 'V');
    let mode = modes[0];
    let red = null;
    let black = null;
    let clamp = null;
    const root = h('div.lk-circ', { 'data-case': st.caseIdx });

    const s = svg('svg', { viewBox: `0 0 ${cfg.w || 660} ${cfg.h || 320}`, class: 'lk-ce', role: 'group', 'aria-label': 'Электрическая схема. Нажимайте на точки, чтобы поставить щупы.' });
    const gParts = svg('g', {});
    const gNodes = svg('g', {});
    s.append(gParts, gNodes);
    const arms = [];
    // hide: скрытые пути (место замыкания, входы блоков) считаются, но на схеме не показаны
    parts.filter((p) => !p.hide).forEach((p) => {
      const [x1, y1] = cfg.nodes[p.a];
      const [x2, y2] = cfg.nodes[p.b];
      const g = svg('g', { class: 'lk-ce-part', 'data-part': p.id });
      g.append(svg('path', { d: `M${x1} ${y1}L${x2} ${y2}`, class: 'lk-ce-wire' }));
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      if (p.kind && p.kind !== 'wire') {
        const sy = symbol(p, mx, my, ang);
        g.append(sy);
        if (p.kind === 'sw') arms.push([p, sy.querySelector('.arm')]);
      }
      if (p.t) {
        const vert = Math.abs(y2 - y1) > Math.abs(x2 - x1);
        const tx = svg('text', { x: vert ? mx + (p.left ? -24 : 24) : mx, y: vert ? my + 5 : my - 20, class: 'lk-ce-t', 'text-anchor': vert ? (p.left ? 'end' : 'start') : 'middle' });
        tx.textContent = p.t;
        g.append(tx);
      }
      if (modes.includes('A')) {
        g.append(svg('path', { d: `M${x1} ${y1}L${x2} ${y2}`, class: 'lk-ce-hit' }));
        g.addEventListener('click', () => { if (mode === 'A') { clamp = p.id; read(); } });
      }
      gParts.append(g);
    });
    Object.entries(cfg.nodes).forEach(([id, [x, y, label, pos]]) => {
      if (!label) return;
      const g = svg('g', { class: 'lk-ce-node', 'data-node': id, tabindex: 0, role: 'button', 'aria-label': `Точка ${label}` });
      const ly = pos === 'над' ? y - 13 : y + 24;
      const tx = svg('text', { x, y: ly, 'text-anchor': 'middle' });
      tx.textContent = label;
      g.append(svg('circle', { cx: x, cy: y, r: 20, class: 'hit' }), svg('circle', { cx: x, cy: y, r: 6.5, class: 'dot' }), tx);
      const go = () => {
        if (mode === 'A') { msg.textContent = 'Токовые клещи надевают на провод или деталь, а не ставят в точку.'; return; }
        if (red == null || black != null) { red = id; black = null; } else if (id !== red) black = id;
        read();
      };
      g.addEventListener('click', go);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      gNodes.append(g);
    });

    const num = h('div.lk-bench-num', '—');
    const msg = h('div.lk-bench-msg', { 'aria-live': 'polite' }, 'Первый клик по точке ставит красный щуп, второй — чёрный.');
    const names = { V: 'Вольты', R: 'Омы', A: 'Клещи (ток)' };
    const mBtns = modes.map((m) => h('button', { type: 'button', class: 'lk-chip', 'data-mode': m, onclick: () => { mode = m; red = black = clamp = null; read(); } }, names[m]));
    const cBtns = (cfg.controls || []).map((c) => h('button', { type: 'button', class: 'lk-chip', 'data-ctl': c.id, onclick: () => { ctl[c.id] = !ctl[c.id]; read(); } }, c.t));
    const table = h('table.lk-bench-table');
    const qbox = h('div.lk-bench-qs');
    root.append(
      cBtns.length ? h('div.lk-bench-setup', h('small.lv-kicker2', 'Управление'), h('div.lk-bench-chips', cBtns)) : null,
      h('div.lk-ce-wrap', s), h('p.lk-ce-hint', 'Схема шире экрана — листайте её вбок.'),
      h('div.lk-bench-top', h('div.lk-bench-dev', h('small', 'Мультиметр'), num, h('div.lk-bench-chips', mBtns)), h('div.lk-bench-side', msg)),
      table, qbox);
    el.append(root);

    const same = (t) => Object.entries(t.ctl || {}).every(([k, x]) => !!ctl[k] === x);
    function read() {
      const now = solve(cfg, parts, ctl);
      mBtns.forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle('is-sel', on); b.setAttribute('aria-pressed', String(on)); });
      cBtns.forEach((b) => { const on = ctl[b.dataset.ctl]; b.classList.toggle('is-sel', on); b.setAttribute('aria-pressed', String(on)); });
      arms.forEach(([p, arm]) => arm.setAttribute('d', now.conducts(p) ? 'M-12 0L15 0' : 'M-12 0L12 -13'));
      gNodes.querySelectorAll('.lk-ce-node').forEach((g) => { g.classList.toggle('is-red', g.dataset.node === red); g.classList.toggle('is-black', g.dataset.node === black); });
      gParts.querySelectorAll('.lk-ce-part').forEach((g) => {
        const p = parts.find((x) => x.id === g.dataset.part);
        g.classList.toggle('is-clamp', p.id === clamp);
        // Лампа и мотор работают, только если на них достаточно мощности
        g.classList.toggle('is-on', !!p.on && Math.abs(now.amps[p.id]) >= p.on);
      });
      let x = null;
      let live = false;
      if (mode === 'A') { if (clamp) x = Math.abs(now.amps[clamp]); } else if (red && black) {
        if (mode === 'V') x = now.v[red] - now.v[black];
        else if (parts.some((p) => p.e && now.conducts(p))) live = true;
        else x = solve(cfg, parts, ctl, [red, black]).v[red];
      }
      if (live) {
        num.textContent = 'ERR';
        msg.innerHTML = '<span class="lk-bad">Цепь под напряжением.</span> Сопротивление меряют только на обесточенной цепи: сначала отключите АКБ.';
        st.miss = Math.min(3, (st.miss || 0) + 1);
        api.save();
        el.dispatchEvent(new CustomEvent('lk:mistake', { bubbles: true, detail: { q: 'Лаборатория: мультиметр', chosen: 'омметр в цепи под напряжением', why: 'Сопротивление меряют на обесточенной цепи.' } }));
        return;
      }
      if (x == null) { num.textContent = '—'; msg.textContent = mode === 'A' ? 'Нажмите на провод или деталь: клещи покажут ток.' : red ? 'Теперь поставьте чёрный щуп.' : 'Первый клик по точке ставит красный щуп, второй — чёрный.'; return; }
      if (Math.abs(x) < 0.00005) x = 0;
      num.textContent = fmtVal(x, mode);
      msg.innerHTML = mode === 'A' ? 'Ток в выбранном проводе.' : `Красный: <b>${K.esc(cfg.nodes[red][2])}</b>, чёрный: <b>${K.esc(cfg.nodes[black][2])}</b>.`;
      let hit = false;
      cfg.tasks.forEach((t) => {
        if (t.mode !== mode || !same(t)) return;
        if (mode === 'A' ? t.part !== clamp : !((t.a === red && t.b === black) || (t.a === black && t.b === red))) return;
        const y = mode === 'V' && t.a === black ? -x : x;
        st.vals[t.id] = Math.round(y * 1e5) / 1e5;
        hit = true;
      });
      if (hit) { msg.innerHTML += ' <b>Записано в протокол.</b>'; api.save(); tasks(); }
    }
    let asked = false;
    function tasks() {
      drawTasks(table, cfg, st, V);
      if (!asked && cfg.tasks.every((t) => st.vals[t.id] != null)) { asked = true; askAll(root, qbox, cfg, V, api); }
    }
    // Автотесты проходят лабораторию через те же кнопки, что и студент
    root.__tasks = cfg.tasks.map((t) => ({ mode: t.mode, a: t.a, b: t.b, part: t.part, ctl: t.ctl || {} }));
    root.__ctl = ctl;
    read();
    tasks();
    api.focus && api.focus({ lab: 'Схема с мультиметром. Неисправность скрыта — ответ не раскрывать.' });
    return {};
  }

  /* ── Осциллограф с двумя курсорами ── */
  function scope(el, cfg, api) {
    const st = api.state;
    const V = pickVariant(cfg, api);
    const f = cfg.signal(V);
    // На телефоне экран уже: весь сигнал и оба курсора видны без прокрутки
    const W = window.innerWidth <= 620 ? 360 : 720;
    const H = 320;
    const n = cfg.channels.length;
    const root = h('div.lk-scope', { 'data-case': st.caseIdx });
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lk-osc', role: 'img', 'aria-label': 'Экран осциллографа' });
    for (let i = 1; i < 10; i++) s.append(svg('line', { x1: W * i / 10, x2: W * i / 10, y1: 0, y2: H, class: 'g' }));
    for (let i = 1; i < 8; i++) s.append(svg('line', { x1: 0, x2: W, y1: H * i / 8, y2: H * i / 8, class: 'g' }));
    const X = (t) => t / cfg.span * W;
    // Каждый канал — в своей полосе экрана, чтобы сигналы не закрывали друг друга
    const lane = cfg.overlay ? H : H / n;
    const Y = (c, v) => { const ch = cfg.channels[c]; const top = cfg.overlay ? 0 : lane * c; return top + lane - 14 - (v - ch.min) / (ch.max - ch.min) * (lane - 34); };
    cfg.channels.forEach((ch, c) => {
      let d = '';
      const N = cfg.samples || 2400;
      for (let i = 0; i <= N; i++) { const t = cfg.span * i / N; d += `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(c, Math.max(ch.min, Math.min(ch.max, f[c](t)))).toFixed(1)}`; }
      s.append(svg('path', { d, class: `w c${c}` }));
      const tx = svg('text', { x: 8, y: (cfg.overlay ? 18 + c * 18 : lane * c + 17), class: `c${c}` });
      tx.textContent = `${String.fromCharCode(65 + c)}: ${ch.name}`;
      s.append(tx);
      [ch.min, ch.max].forEach((v, k) => { if (cfg.overlay && c) return; const l = svg('text', { x: W - 6, y: Y(c, v) + (k ? -3 : 11), 'text-anchor': 'end', class: 'ax' }); l.textContent = `${v} ${ch.unit}`; s.append(l); });
    });
    const cur = [cfg.span * 0.25, cfg.span * 0.75];
    const lines = [0, 1].map((i) => { const l = svg('line', { y1: 0, y2: H, class: `cur k${i}` }); s.append(l); return l; });
    const sl = [0, 1].map((i) => {
      const r = h('input', { type: 'range', min: 0, max: cfg.span, step: cfg.span / 1440, class: 'lk-osc-r', 'aria-label': `Курсор ${i + 1}` });
      r.value = cur[i];
      r.addEventListener('input', () => { cur[i] = Number(r.value); upd(); });
      return r;
    });
    const move = (e) => {
      const b = s.getBoundingClientRect();
      const t = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * cfg.span;
      cur[grab] = t;
      sl[grab].value = t;
      upd();
    };
    let grab = 0;
    s.addEventListener('pointerdown', (e) => {
      const b = s.getBoundingClientRect();
      const t = (e.clientX - b.left) / b.width * cfg.span;
      grab = Math.abs(t - cur[0]) <= Math.abs(t - cur[1]) ? 0 : 1;
      s.setPointerCapture(e.pointerId);
      move(e);
      s.onpointermove = move;
    });
    s.addEventListener('pointerup', () => { s.onpointermove = null; });
    s.addEventListener('pointercancel', () => { s.onpointermove = null; });
    const read = h('div.lk-osc-read');
    const msg = h('div.lk-bench-msg', { 'aria-live': 'polite' }, 'Выберите строку протокола, поставьте курсоры и нажмите «Записать».');
    const save = h('button.lk-btn.lk-btn--primary', { type: 'button' }, 'Записать');
    const table = h('table.lk-bench-table');
    const qbox = h('div.lk-bench-qs');
    let sel = Math.max(0, cfg.tasks.findIndex((t) => st.vals[t.id] == null));
    const digits = cfg.digits == null ? 2 : cfg.digits;
    function value(t) {
      if (t.read === 'dt') return Math.abs(cur[1] - cur[0]);
      if (t.read === 'dv') return Math.abs(f[t.ch || 0](cur[1]) - f[t.ch || 0](cur[0]));
      return f[t.ch || 0](cur[0]);
    }
    const unit = (t) => t.unit || (t.read === 'dt' ? cfg.tUnit : cfg.channels[t.ch || 0].unit);
    function upd() {
      lines.forEach((l, i) => { l.setAttribute('x1', X(cur[i])); l.setAttribute('x2', X(cur[i])); });
      read.innerHTML = `<span>Δt = <b>${Math.abs(cur[1] - cur[0]).toFixed(digits)} ${cfg.tUnit}</b></span>` + cfg.channels.map((c, i) => `<span class="c${i}">${String.fromCharCode(65 + i)}: <b>${f[i](cur[0]).toFixed(2)}</b> / <b>${f[i](cur[1]).toFixed(2)}</b> ${c.unit}</span>`).join('');
    }
    let asked = false;
    function draw() {
      drawTasks(table, { tasks: cfg.tasks.map((t) => ({ id: t.id, t: t.t, spec: t.spec, unit: unit(t), digits: t.digits == null ? digits : t.digits })) }, st, V, sel, (i) => { sel = i; msg.innerHTML = K.esc(cfg.tasks[i].how || 'Поставьте курсоры и нажмите «Записать».'); draw(); });
      if (!asked && cfg.tasks.every((t) => st.vals[t.id] != null)) { asked = true; askAll(root, qbox, cfg, V, api); }
    }
    save.addEventListener('click', () => {
      const t = cfg.tasks[sel];
      const x = value(t);
      const [a, b] = t.ok(V);
      if (x < a || x > b) { msg.innerHTML = `<span class="lk-bad">Похоже, курсоры стоят не там.</span> ${K.esc(t.how || '')}`; return; }
      st.vals[t.id] = Math.round(x * 1000) / 1000;
      api.save();
      msg.innerHTML = `Записано: <b>${x.toFixed(t.digits == null ? digits : t.digits)} ${unit(t)}</b>.`;
      const nx = cfg.tasks.findIndex((q) => st.vals[q.id] == null);
      if (nx >= 0) { sel = nx; msg.innerHTML += ` Дальше: ${K.esc(cfg.tasks[nx].how || cfg.tasks[nx].t)}`; }
      draw();
    });
    root.append(h('div.lk-osc-wrap', s), h('div.lk-osc-ctl', h('label', h('span.k0', 'Курсор 1'), sl[0]), h('label', h('span.k1', 'Курсор 2'), sl[1])), read, h('div.lk-row', save), msg, table, qbox);
    el.append(root);
    if (sel >= 0 && cfg.tasks[sel] && cfg.tasks[sel].how) msg.textContent = cfg.tasks[sel].how;
    root.__auto = cfg.tasks.map((t) => t.auto(V));
    upd();
    draw();
    api.focus && api.focus({ lab: 'Осциллограф с курсорами. Неисправность скрыта — ответ не раскрывать.' });
    return {};
  }

  K.labKit = { pickVariant, askAll };
  K.circuit = circuit;
  K.scope = scope;
  K.solveCircuit = solve;
})();
