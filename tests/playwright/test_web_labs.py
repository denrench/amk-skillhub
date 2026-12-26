"""Лаборатории кода и панелей: во всех вариантах заготовка не проходит, а решение проходит все проверки.
Отдельно — песочница: вечный цикл останавливается, код не видит данные сайта."""
import glob
import os

from harness import ROOT, Ctx, check

OPEN = 'lesson.html?spec=automechanic&n=1'
RUN = """async ([src, only]) => {
  const L = [];
  const real = AMKLessonV2.define;
  AMKLessonV2.define = (x) => L.push(x);
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  AMKLessonV2.define = real;
  const out = [];
  for (const b of L[0].blocks.filter((x) => x.code || x.panel)) {
    const cfg = b.code || b.panel;
    await Promise.all(cfg.variants.map(async (V, vi) => {
      const el = document.createElement('div');
      el.style.cssText = 'width:1000px';
      document.body.append(el);
      const c = LKit[b.code ? 'code' : 'panel'](el, { ...cfg, variants: [V] }, { state: {}, save() {}, complete() {} });
      const root = el.firstElementChild;
      const list = cfg.tests || cfg.checks;
      await root.__check();
      const before = list.filter((t) => root.__res[t.id] !== true).map((t) => t.id);
      if (before.length < Math.ceil(list.length / 2)) out.push(`вариант ${vi}: заготовка уже проходит почти всё, не прошло только: ${before}`);
      root.__set();
      await root.__check();
      list.forEach((t) => { if (root.__res[t.id] !== true) out.push(`вариант ${vi}, ${t.id}: ${root.__res[t.id]}`); });
      if (!root.querySelector('.lk-bench-q')) out.push(`вариант ${vi}: нет вопросов после проверок`);
      if (c.destroy) c.destroy();
      el.remove();
    }));
  }
  return out;
}"""


def lessons():
    only = os.environ.get('AMK_ONLY', '')
    for f in sorted(glob.glob(os.path.join(ROOT, 'js', 'lessons', '*', '*.js'))):
        spec, n = os.path.basename(os.path.dirname(f)), int(os.path.basename(f)[:-3])
        src = open(f, encoding='utf-8').read()
        if (' code: {' in src or ' panel: {' in src) and (not only or f'{spec}:{n}' in only.split(',')):
            yield spec, n, f'js/lessons/{spec}/{os.path.basename(f)}'


def t_solutions(browser, base):
    c = Ctx(browser, base)
    bad = []
    try:
        p = c.goto(OPEN)
        p.wait_for_function('() => window.LKit && LKit.code')
        for spec, n, src in lessons():
            bad += [f'{spec}:{n} {x}' for x in p.evaluate(RUN, [src, ''])]
        check(not bad, '\n'.join(bad))
    finally:
        c.close()


def t_sandbox(browser, base):
    c = Ctx(browser, base)
    try:
        p = c.goto(OPEN)
        p.wait_for_function('() => window.LKit && LKit.code')
        r = p.evaluate("""async () => {
          localStorage.setItem('amk_secret', '1');
          const el = document.createElement('div'); el.style.width = '900px'; document.body.append(el);
          LKit.code(el, { files: [{ name: 'a.js', start: '' }], variants: [{}], solution: () => ({}), tests: [
            { id: 'loop', t: '', hint: '', run: async (V, t) => (window.__errors || []).join() },
            { id: 'ls', t: '', hint: '', run: async () => { try { return 'видит: ' + localStorage.getItem('amk_secret'); } catch (e) { return 'закрыто'; } } },
            { id: 'dom', t: '', hint: '', run: async () => { try { return 'видит: ' + parent.document.title; } catch (e) { return 'закрыто'; } } }
          ] }, { state: { files: { 'a.js': 'let i = 0; while (true) { i++; }' } }, save() {}, complete() {} });
          const root = el.firstElementChild; await root.__check(); return root.__res;
        }""")
        check('Цикл не заканчивается' in r['loop'], f'вечный цикл: {r}')
        check(r['ls'] == 'закрыто' and r['dom'] == 'закрыто', f'песочница открыта: {r}')
    finally:
        c.close()


TESTS = [
    ('лаборатории кода: решение проходит, заготовка нет', t_solutions),
    ('лаборатории кода: песочница', t_sandbox),
]
