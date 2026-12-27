/*
 * Быстрая проверка уроков v2 без браузера: node tests/lint_lessons_v2.mjs autoelectric
 * Объяснение к каждому варианту, индексы ответов, детали 3D, решаемость схем и курсоров осциллографа во всех вариантах.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const spec = process.argv[2] || 'autoelectric';
const dir = path.join('js/lessons', spec);
const errs = [];
const L = [];
const el = () => ({ append() {}, setAttribute() {}, addEventListener() {}, style: {}, classList: { add() {}, toggle() {} } });
const ctx = { window: { LKit: { h: el, svg: el, esc: String } }, document: {}, console };
ctx.window.window = ctx.window;
ctx.AMKLessonV2 = ctx.window.AMKLessonV2 = { define: (x) => L.push(x) };
ctx.LKit = ctx.window.LKit;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('js/lesson/electro.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync('js/lesson/webdev.js', 'utf8'), ctx);
fs.readdirSync(dir).sort().forEach((f) => { try { vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }); } catch (e) { errs.push(`${f}: ${e.message}`); } });

const partNames = new Set();
fs.readdirSync('js').filter((f) => /^studio3d.*\.js$/.test(f)).forEach((f) => { for (const m of fs.readFileSync('js/' + f, 'utf8').matchAll(/['"]((?:part|el|car)_\w+)['"]/g)) partNames.add(m[1]); });

for (const l of L) {
  const at = (s) => `${spec}:${l.num} ${s}`;
  const pos = [];
  const quiz = (q, where) => {
    if (!q.options || !(q.correct >= 0 && q.correct < q.options.length)) return errs.push(at(`${where}: нет верного ответа — ${q.q}`));
    pos.push(q.correct);
    if (!q.why || q.why.length !== q.options.length || q.why.some((w) => !w || w.replace(/<[^>]+>/g, '').length < 8)) errs.push(at(`${where}: объяснение есть не у каждого варианта — ${q.q}`));
    if (new Set(q.options).size !== q.options.length) errs.push(at(`${where}: повтор варианта — ${q.q}`));
    if (/undefined|NaN/.test(JSON.stringify(q))) errs.push(at(`${where}: undefined/NaN — ${q.q}`));
  };
  const kind = (k, c, where) => {
    if (k === 'quiz') quiz(c, where);
    else if (k === 'calc') { if (!Number.isFinite(c.answer) || !c.solution || /undefined|NaN/.test(JSON.stringify(c))) errs.push(at(`${where}: расчёт без ответа или решения`)); }
    else if (k === 'order') { if (new Set(c.items).size !== c.items.length) errs.push(at(`${where}: повтор шага`)); if (c.why && c.why.length !== c.items.length) errs.push(at(`${where}: why порядка`)); }
    else if (k === 'match') { if (new Set(c.pairs.map((p) => p[1])).size !== c.pairs.length) errs.push(at(`${where}: одинаковые правые части`)); }
    else if (k === 'diagnosis') {
      if (c.answers.filter((a) => a.ok).length !== 1 || c.answers.some((a) => !a.explain)) errs.push(at(`${where}: ответы диагностики`));
      const m = c.tests.filter((t) => t.useful).reduce((a, t) => a + t.min, 0);
      if (m > c.budget) errs.push(at(`${where}: полезные проверки ${m} мин > бюджета ${c.budget}`));
    } else if (k === 'scenario') Object.entries(c.nodes).forEach(([id, n]) => { if (n.end) return; if (n.options.filter((o) => o.ok).length < 1) errs.push(at(`${where}: узел ${id} без верного хода`)); n.options.forEach((o) => { if (!c.nodes[o.to] || !o.explain) errs.push(at(`${where}: ход «${o.t}»`)); }); });
    else errs.push(at(`${where}: неизвестный тип ${k}`));
  };
  const types = l.blocks.map((b) => b.type).join();
  if (!['intro', 'mission', 'theory', 'lab', 'workshop3d', 'challenge', 'practice', 'review'].every((t) => types.includes(t))) errs.push(at('не все блоки: ' + types));
  if (!l.sources || !l.sources.length) errs.push(at('нет источников'));
  for (const b of l.blocks) {
    if (b.type === 'theory') b.steps.forEach((s, i) => s.check && quiz(s.check, `теория ${i + 1}`));
    if (b.type === 'review') { b.questions.forEach((q) => quiz(q, 'итог')); if (!b.predict_reveal) errs.push(at('нет predict_reveal')); }
    if (b.type === 'workshop3d' && b.scene) {
      const ids = b.scene.web.nodes.map((n) => n.id);
      ids.forEach((i) => partNames.add(i));
      b.scene.steps.forEach((s) => (s.hl || []).forEach((i) => { if (!ids.includes(i)) errs.push(at(`3D: шаг подсвечивает ${i}`)); }));
      (b.scene.web.links || []).forEach((x) => { if (!ids.includes(x[0]) || !ids.includes(x[1])) errs.push(at(`3D: связь ${x[0]}–${x[1]}`)); });
      b.tasks.forEach((t) => t.options.forEach((o) => { if (!ids.includes(o.id)) errs.push(at(`3D: нет детали ${o.id}`)); }));
    }
    if (b.type === 'workshop3d') b.tasks.forEach((t) => { if (!t.options.some((o) => o.id === t.part)) errs.push(at(`3D: ${t.part} нет в вариантах`)); t.options.forEach((o) => { if (!partNames.has(o.id)) errs.push(at(`3D: нет детали ${o.id}`)); }); if (!t.explain || !t.why) errs.push(at('3D: нет объяснения')); });
    if (b.type === 'challenge') (b.parts || [b]).forEach((p) => kind(p.kind, p.cfg, 'испытание'));
    if (b.type === 'practice') b.criteria.forEach((c) => {
      // need — доля групп ключей (0…1), ключи — обычный текст с вариантами через «|», не регулярные выражения
      if (c.need != null && !(c.need > 0 && c.need <= 1)) errs.push(at(`практика: need = ${c.need}, нужна доля 0…1`));
      (c.keys || []).forEach((k) => { if (/[\\?*^$[\]{}]/.test(k)) errs.push(at(`практика: регулярное выражение в ключе «${k}»`)); });
    });
    if (b.type !== 'lab') continue;
    const w = b.code || b.panel;
    if (w) {
      w.variants.forEach((V, vi) => {
        (w.tests || w.checks).forEach((t) => { if (!t.id || !t.t || !t.hint) errs.push(at(`код: у проверки ${t.id} нет текста или подсказки`)); });
        const s = w.solution(V);
        if (b.code) Object.keys(s).forEach((k) => { if (!w.files.some((f) => f.name === k && !f.ro)) errs.push(at(`код: решение меняет ${k}`)); });
        w.questions(V, {}).forEach((q) => kind(q.kind, q.cfg, `лаборатория, вариант ${vi}`));
        if (/undefined|NaN/.test(w.after(V))) errs.push(at('after: undefined'));
      });
      continue;
    }
    const c = b.circuit || b.scope || b.bench;
    if (!c) continue;
    const log = [];
    c.variants.forEach((V, vi) => {
      const vals = {};
      if (b.bench) c.points.forEach((p) => { if (V.v[p.id] == null) errs.push(at(`стенд, вариант ${vi}: нет ${p.id}`)); vals[p.id] = V.v[p.id]; });
      if (b.circuit) {
        const parts = c.parts.map((p) => ({ ...p, ...(V.set || {})[p.id] }));
        parts.forEach((p) => { if (!c.nodes[p.a] || !c.nodes[p.b]) errs.push(at(`схема: узлы ${p.id}`)); });
        Object.keys(V.set || {}).forEach((k) => { if (!c.parts.some((p) => p.id === k)) errs.push(at(`схема: вариант меняет несуществующую деталь ${k}`)); });
        c.tasks.forEach((t) => {
          const ctl = Object.fromEntries((c.controls || []).map((x) => [x.id, !!x.on]));
          Object.assign(ctl, t.ctl);
          Object.keys(t.ctl || {}).forEach((k) => { if (!(c.controls || []).some((x) => x.id === k)) errs.push(at(`схема: нет переключателя ${k}`)); });
          const now = ctx.window.LKit.solveCircuit(c, parts, ctl);
          if (t.mode === 'A') vals[t.id] = Math.abs(now.amps[t.part]);
          else {
            if (!c.nodes[t.a]?.[2] || !c.nodes[t.b]?.[2]) errs.push(at(`схема: точка без подписи в ${t.id}`));
            if (t.mode === 'R') { if (parts.some((p) => p.e && now.conducts(p))) errs.push(at(`схема: ${t.id} — омметр под напряжением`)); vals[t.id] = ctx.window.LKit.solveCircuit(c, parts, ctl, [t.a, t.b]).v[t.a]; }
            else vals[t.id] = now.v[t.a] - now.v[t.b];
          }
          vals[t.id] = Math.round(vals[t.id] * 1e5) / 1e5;
        });
      }
      if (b.scope) {
        const f = c.signal(V);
        c.tasks.forEach((t) => {
          const [a, z] = t.auto(V);
          const x = t.read === 'dt' ? Math.abs(z - a) : t.read === 'dv' ? Math.abs(f[t.ch || 0](z) - f[t.ch || 0](a)) : f[t.ch || 0](a);
          const [lo, hi] = t.ok(V);
          if (!(x >= lo && x <= hi) || Math.max(a, z) > c.span) errs.push(at(`осциллограф ${t.id}, вариант ${vi}: ${x} вне ${lo}–${hi}`));
          vals[t.id] = Math.round(x * 1000) / 1000;
        });
      }
      const qs = c.questions(V, vals);
      qs.forEach((q) => kind(q.kind, q.cfg, `лаборатория, вариант ${vi}`));
      c.after && /undefined|NaN/.test(c.after(V)) && errs.push(at('after: undefined'));
      log.push(`   ${vi}: ${Object.entries(vals).map(([k, x]) => k + '=' + x).join(' ')} → ${qs.map((q) => q.cfg.correct ?? q.cfg.answer).join(',')}`);
    });
    if (process.argv.includes('-v')) console.log(`${spec}:${l.num}\n${log.join('\n')}`);
  }
  const top = Math.max(...[0, 1, 2, 3].map((k) => pos.filter((x) => x === k).length)) / pos.length;
  if (top > 0.5 && spec !== 'automechanic') errs.push(at(`${Math.round(top * 100)} % верных ответов стоят на одном месте`));
}
console.log(errs.length ? errs.join('\n') : `${spec}: ${L.length} уроков, ошибок нет`);
process.exit(errs.length ? 1 : 0);
