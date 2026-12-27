/*
 * LKit.bench — измерительный стенд для лабораторий уроков v2.
 * Урок описывает стенд данными: подготовка, прибор, точки замера, варианты неисправности, вопросы по замерам.
 *
 * lab: { type: 'lab', bench: {
 *   instrument: { kind: 'gauge'|'digital', min, max, unit, label, zones, ticks, digits },
 *   setup: [{ t, why }],                  // шаги подготовки: без них замер не засчитывается
 *   points: [{ id, t, unit?, digits?, spec?: [min, max] }],
 *   showSpec: true,                       // показывать колонку нормы
 *   variants: [{ v: { pointId: value }, ...любые поля }],  // вариант закрепляется за студентом
 *   questions: (V, vals) => [{ kind: 'quiz'|'calc'|'order'|'match', cfg, title? }],
 *   after: (V) => 'текст после прохождения'
 * } }
 */
(function () {
  'use strict';
  const K = window.LKit;
  const { h } = K;

  function bench(el, cfg, api) {
    const st = api.state;
    if (st.caseIdx == null || st.caseIdx >= cfg.variants.length) { st.caseIdx = Math.floor(Math.random() * cfg.variants.length); api.save(); }
    const V = cfg.variants[st.caseIdx];
    st.vals = st.vals || {};
    st.setup = st.setup || {};
    const ins = cfg.instrument || { kind: 'digital' };
    const digits = ins.digits == null ? 1 : ins.digits;
    const fmt = (x, u, d) => `${Number(x).toFixed(d == null ? digits : d)}${u ? ' ' + u : ''}`;
    const root = h('div.lk-bench', { 'data-case': st.caseIdx });
    el.append(root);

    // Подготовка
    const setup = cfg.setup || [];
    const setupBox = h('div.lk-bench-setup');
    if (setup.length) {
      setupBox.append(h('small.lv-kicker2', 'Подготовка'));
      const row = h('div.lk-bench-chips');
      setup.forEach((s, i) => {
        const b = h('button', { type: 'button', class: 'lk-chip' + (st.setup[i] ? ' is-sel' : ''), 'aria-pressed': String(!!st.setup[i]) }, (st.setup[i] ? '✓ ' : '') + s.t);
        b.addEventListener('click', () => {
          if (st.setup[i]) return;
          st.setup[i] = true;
          api.save();
          b.classList.add('is-sel');
          b.setAttribute('aria-pressed', 'true');
          b.textContent = '✓ ' + s.t;
          msg.innerHTML = s.why ? `<b>${K.esc(s.t)}.</b> ${s.why}` : 'Готово.';
        });
        row.append(b);
      });
      setupBox.append(row);
      root.append(setupBox);
    }
    const ready = () => setup.every((s, i) => st.setup[i]);

    // Прибор
    const top = h('div.lk-bench-top');
    const dev = h('div.lk-bench-dev');
    let setDev;
    if (ins.kind === 'gauge') {
      const g = K.gauge(dev, { min: ins.min, max: ins.max, unit: ins.unit, label: ins.label, zones: ins.zones, ticks: ins.ticks, digits });
      setDev = (x) => g.set(x);
      g.set(ins.min);
    } else {
      const val = h('div.lk-bench-num', '—');
      dev.append(h('small', ins.label || 'Прибор'), val);
      setDev = (x, u, d) => { val.textContent = fmt(x, u || ins.unit, d); };
    }
    const msg = h('div.lk-bench-msg', { 'aria-live': 'polite' }, ready() ? 'Выберите точку замера.' : 'Сначала подготовьте рабочее место и прибор.');
    const pts = h('div.lk-bench-pts');
    top.append(dev, h('div.lk-bench-side', h('small.lv-kicker2', 'Точки замера'), pts, msg));
    root.append(top);
    const table = h('table.lk-bench-table');
    const qbox = h('div.lk-bench-qs');
    root.append(table, qbox);

    let busy = false;
    const drawPts = () => {
      pts.innerHTML = '';
      cfg.points.forEach((p) => {
        const done = st.vals[p.id] != null;
        pts.append(h('button', { type: 'button', class: 'lk-bench-pt' + (done ? ' is-done' : ''), onclick: () => measure(p) }, (done ? '✓ ' : '') + p.t));
      });
    };
    function measure(p) {
      if (busy) return;
      if (!ready()) {
        const miss = setup.find((s, i) => !st.setup[i]);
        msg.innerHTML = `<span class="lk-bad">Замер без подготовки недостоверен.</span> Не сделано: «${K.esc(miss.t)}».`;
        el.dispatchEvent(new CustomEvent('lk:mistake', { bubbles: true, detail: { q: 'Лаборатория: порядок работы', chosen: `замер «${p.t}» без подготовки`, why: miss.why || '' } }));
        st.miss = (st.miss || 0) + 1;
        api.save();
        return;
      }
      const target = V.v[p.id];
      busy = true;
      const from = ins.kind === 'gauge' ? (ins.min || 0) : 0;
      const t0 = performance.now();
      const dur = K.reduce() ? 1 : 900;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        // Стрелка с небольшим перелётом, как у настоящего прибора
        const e = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 5) : 1;
        setDev(from + (target - from) * e, p.unit, p.digits);
        if (k < 1) requestAnimationFrame(step);
        else {
          setDev(target, p.unit, p.digits);
          busy = false;
          st.vals[p.id] = target;
          api.save();
          msg.innerHTML = `${K.esc(p.t)}: <b>${fmt(target, p.unit || ins.unit, p.digits)}</b>`;
          drawPts();
          drawTable();
        }
      };
      requestAnimationFrame(step);
    }
    const inSpec = (p, x) => !p.spec || ((p.spec[0] == null || x >= p.spec[0] - 1e-9) && (p.spec[1] == null || x <= p.spec[1] + 1e-9));
    const specText = (p, u) => (!p.spec ? '—' : p.spec[1] == null ? `≥ ${p.spec[0]} ${u}` : p.spec[0] == null ? `≤ ${p.spec[1]} ${u}` : `${p.spec[0]}–${p.spec[1]} ${u}`);
    function drawTable() {
      const head = h('tr', h('th', 'Точка'), cfg.showSpec ? h('th', 'Норма') : null, h('th', 'Замер'));
      const rows = cfg.points.map((p) => {
        const x = st.vals[p.id];
        const u = p.unit || ins.unit || '';
        return h('tr', h('th', p.t), cfg.showSpec ? h('td', specText(p, u)) : null,
          h('td', { class: x != null && cfg.showSpec && !inSpec(p, x) ? 'is-bad' : '' }, x != null ? fmt(x, u, p.digits) : '—'));
      });
      table.innerHTML = '';
      table.append(h('thead', head), h('tbody', rows));
      if (cfg.points.every((p) => st.vals[p.id] != null)) ask();
    }
    let asked = false;
    function ask() {
      if (asked) return;
      asked = true;
      if (st.labDone) {
        qbox.append(h('div.lk-fb.is-ok', { html: `<b>Лаборатория пройдена.</b> ${cfg.after ? cfg.after(V) : ''}` }));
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
          const avg = scores.length ? scores.reduce((a, x) => a + x, 0) / scores.length : 1;
          if (cfg.after) qbox.append(h('div.lk-fb.is-ok', { html: `<b>Итог стенда.</b> ${cfg.after(V)}` }));
          api.complete({ score: Math.max(0.3, avg - (st.miss || 0) * 0.08), mistakes });
          return;
        }
        const q = qs[k];
        const box = h('div.lk-bench-q');
        if (q.title) box.append(h('div.lv-ch-step', q.title));
        qbox.append(box);
        K[q.kind](box, q.cfg, (r) => { scores.push(r.score); mistakes.push(...(r.mistakes || [])); next(k + 1); });
      };
      next(0);
    }
    drawPts();
    drawTable();
    api.focus && api.focus({ lab: (cfg.focus || 'Измерительный стенд') + '. Скрытая неисправность — ответ не раскрывать.' });
    return {};
  }

  K.bench = bench;
})();
