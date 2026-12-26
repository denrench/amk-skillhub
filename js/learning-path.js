/*
 * AMK SkillHub · Учебный маршрут урока
 *
 * Каждый урок проходится в два шага:
 *   1. Глава учебника (learn.html)       — студент читает теорию, глава отмечается прочитанной;
 *   2. Интерактивный урок (lesson_player) — открывается только после прочтения главы.
 * Урок считается пройденным, когда в практикуме выставлена оценка.
 *
 * Состояние хранится в localStorage (работает и на GitHub Pages без сервера):
 *   skillhub.academy.completed.v1 — прочитанные главы, ключи "it:1"
 *   amk_practicum_grades_v1       — оценки практикума (пишет lesson_player.html)
 */
(() => {
  const READ_KEY = 'skillhub.academy.completed.v1';
  const GRADES_KEY = 'amk_practicum_grades_v1';
  const SPECS = ['it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic'];

  const TEXT = {
    ru: {
      step1: 'Шаг 1 · Учебник',
      step2: 'Шаг 2 · Урок',
      readChapter: 'Читать главу',
      readChapterN: 'Шаг 1: прочитать главу {n}',
      startLesson: 'Шаг 2: начать урок',
      lessonAfterBook: 'Урок откроется после главы',
      chapterRead: 'Глава прочитана',
      lessonDone: 'Урок пройден · {g}/5',
      gateEyebrow: 'Шаг 1 из 2 · Сначала учебник',
      gateTitle: 'Прочитайте главу «{t}», чтобы открыть урок',
      gateText: 'Урок практикума строится на теории из учебника: в нём тест, практическое задание и проверка ИИ. Глава займёт 5–7 минут — после неё урок откроется автоматически.',
      gateBtn: 'Открыть главу {n} в учебнике →',
      gateBack: '← К списку уроков',
    },
    kk: {
      step1: '1-қадам · Оқулық',
      step2: '2-қадам · Сабақ',
      readChapter: 'Тарауды оқу',
      readChapterN: '1-қадам: {n}-тарауды оқу',
      startLesson: '2-қадам: сабақты бастау',
      lessonAfterBook: 'Сабақ тараудан кейін ашылады',
      chapterRead: 'Тарау оқылды',
      lessonDone: 'Сабақ өтілді · {g}/5',
      gateEyebrow: '2 қадамның 1-і · Алдымен оқулық',
      gateTitle: 'Сабақты ашу үшін «{t}» тарауын оқыңыз',
      gateText: 'Практикум сабағы оқулықтағы теорияға негізделген: онда тест, практикалық тапсырма және ЖИ тексеруі бар. Тарау 5–7 минут алады — одан кейін сабақ автоматты түрде ашылады.',
      gateBtn: 'Оқулықта {n}-тарауды ашу →',
      gateBack: '← Сабақтар тізіміне',
    },
  };

  function locale() {
    try { return window.I18n?.getLocale?.() === 'kk' ? 'kk' : 'ru'; } catch { return 'ru'; }
  }

  function t(key, params = {}) {
    const dict = TEXT[locale()] || TEXT.ru;
    return String(dict[key] ?? TEXT.ru[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? ''));
  }

  function readJson(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  }

  function key(spec, num) { return `${spec}:${Number(num)}`; }

  function isChapterRead(spec, num) {
    return readJson(READ_KEY).includes(key(spec, num));
  }

  function markChapterRead(spec, num) {
    const list = readJson(READ_KEY);
    const k = key(spec, num);
    if (!list.includes(k)) {
      list.push(k);
      try { localStorage.setItem(READ_KEY, JSON.stringify(list)); } catch {}
    }
  }

  function lessonGrade(spec, num) {
    const rec = readJson(GRADES_KEY).find(r => r && r.id === key(spec, num));
    return rec ? Number(rec.grade_5) || null : null;
  }

  /** 'read' — нужно прочитать главу, 'lesson' — можно проходить урок, 'done' — урок сдан */
  function stage(spec, num) {
    if (lessonGrade(spec, num)) return 'done';
    return isChapterRead(spec, num) ? 'lesson' : 'read';
  }

  function chapterHref(spec, num) {
    return `learn.html?course=${encodeURIComponent(spec)}&lesson=${Number(num)}`;
  }

  // Уроки, переписанные в формате v2 (lesson.html). Значение — версия файла урока для сброса кеша.
  const V2 = {
    'automechanic:1': 2,
    'automechanic:2': 2,
    'automechanic:3': 2,
    'automechanic:4': 2,
    'automechanic:5': 1,
    'automechanic:6': 1,
    'automechanic:7': 1,
    'automechanic:8': 1,
    'automechanic:9': 1,
    'automechanic:10': 2,
    'automechanic:11': 1,
    'automechanic:12': 1,
    'automechanic:13': 1,
    'automechanic:14': 1,
    'automechanic:15': 2,
    'automechanic:16': 2,
    'automechanic:17': 1,
    'automechanic:18': 1,
    'automechanic:19': 1,
    'automechanic:20': 1,
    'autoelectric:1': 1,
    'autoelectric:2': 1,
    'autoelectric:3': 1,
    'autoelectric:4': 1,
    'autoelectric:5': 1,
    'autoelectric:6': 1,
    'autoelectric:7': 1,
    'autoelectric:8': 1,
    'autoelectric:9': 1,
    'autoelectric:10': 1,
    'autoelectric:11': 1,
    'autoelectric:12': 1,
    'autoelectric:13': 1,
    'autoelectric:14': 1,
    'autoelectric:15': 1,
    'autoelectric:16': 1,
    'autoelectric:17': 1,
    'autoelectric:18': 1,
    'autoelectric:19': 1,
    'autoelectric:20': 1,
    'hvac:1': 1,
    'hvac:2': 1,
    'hvac:3': 1,
    'hvac:4': 1,
    'hvac:5': 1,
    'hvac:6': 1,
    'hvac:7': 1,
    'hvac:8': 1,
    'hvac:9': 1,
    'hvac:10': 1,
    'hvac:11': 1,
    'hvac:12': 1,
    'hvac:13': 1,
    'hvac:14': 1,
    'hvac:15': 1,
    'hvac:16': 1,
    'hvac:17': 1,
    'hvac:18': 1,
    'hvac:19': 1,
    'hvac:20': 1,
    'it:1': 1,
    'it:2': 1,
    'it:3': 1,
    'it:4': 1,
    'it:5': 1,
    'it:6': 1,
    'it:7': 1,
    'it:8': 1,
    'it:9': 1,
    'it:10': 1,
    'it:11': 1,
    'it:12': 1,
    'it:13': 1,
    'it:14': 1,
    'it:15': 1,
    'it:16': 1,
    'it:17': 1,
    'it:18': 1,
    'it:19': 1,
    'it:20': 1,
    'graphic_design:1': 1,
    'graphic_design:2': 1,
    'graphic_design:3': 1,
    'graphic_design:4': 1,
    'graphic_design:5': 1,
    'graphic_design:6': 1,
    'graphic_design:7': 1,
    'graphic_design:8': 1,
    'graphic_design:9': 1,
    'graphic_design:10': 1,
    'graphic_design:11': 1,
    'graphic_design:12': 1,
    'graphic_design:13': 1,
    'graphic_design:14': 1,
    'graphic_design:15': 1,
    'graphic_design:16': 1,
    'graphic_design:17': 1,
    'graphic_design:18': 1,
    'graphic_design:19': 1,
    'graphic_design:20': 1
  };
  function hasV2(spec, num) { return !!V2[key(spec, num)]; }

  function lessonHref(spec, num) {
    if (hasV2(spec, num)) return `lesson.html?spec=${encodeURIComponent(spec)}&n=${Number(num)}`;
    return `lesson_player.html?catalog=1&specialty=${encodeURIComponent(spec)}&task=${Number(num)}`;
  }

  /** Куда вести студента, который хочет «продолжить» урок num */
  function nextStepHref(spec, num) {
    // В уроке v2 теория встроена — учебник не обязателен
    if (hasV2(spec, num)) return lessonHref(spec, num);
    return stage(spec, num) === 'read' ? chapterHref(spec, num) : lessonHref(spec, num);
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /** Экран-заглушка для lesson_player.html, если глава ещё не прочитана */
  function gateHtml(spec, num, title) {
    return `
      <section class="lpath-gate" role="alert">
        <div class="lpath-steps" aria-label="Маршрут урока">
          <span class="lpath-step is-current">📖 ${escapeHtml(t('step1'))}</span>
          <span class="lpath-arrow" aria-hidden="true">→</span>
          <span class="lpath-step is-locked">🔒 ${escapeHtml(t('step2'))}</span>
        </div>
        <p class="lpath-eyebrow">${escapeHtml(t('gateEyebrow'))}</p>
        <h2>${escapeHtml(t('gateTitle', { t: title }))}</h2>
        <p class="lpath-text">${escapeHtml(t('gateText'))}</p>
        <div class="lpath-actions">
          <a class="lpath-btn lpath-btn--primary" href="${chapterHref(spec, num)}">${escapeHtml(t('gateBtn', { n: num }))}</a>
          <a class="lpath-btn" href="tasks.html?specialty=${encodeURIComponent(spec)}">${escapeHtml(t('gateBack'))}</a>
        </div>
      </section>`;
  }

  function injectStyles() {
    if (document.getElementById('lpath-styles')) return;
    const style = document.createElement('style');
    style.id = 'lpath-styles';
    style.textContent = `
      .lpath-gate{max-width:640px;margin:48px auto;padding:28px;border-radius:24px;background:rgba(15,23,42,.92);border:1px solid rgba(99,102,241,.4);color:#e2e8f0;box-shadow:0 20px 60px rgba(0,0,0,.35);font-family:inherit}
      .lpath-gate h2{margin:6px 0 10px;font-size:1.35rem;line-height:1.3;color:#fff;font-weight:800}
      .lpath-eyebrow{margin:0;font-size:.79rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#67e8f9}
      .lpath-text{margin:0 0 18px;color:#94a3b8;line-height:1.6;font-size:.92rem}
      .lpath-steps{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:16px}
      .lpath-step{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;font-size:.78rem;font-weight:700;border:1px solid rgba(148,163,184,.3);color:#cbd5e1}
      .lpath-step.is-current{border-color:rgba(34,211,238,.6);background:rgba(34,211,238,.12);color:#a5f3fc}
      .lpath-step.is-done{border-color:rgba(16,185,129,.55);background:rgba(16,185,129,.12);color:#6ee7b7}
      .lpath-step.is-locked{opacity:.6}
      .lpath-arrow{color:#64748b}
      .lpath-actions{display:flex;flex-wrap:wrap;gap:10px}
      .lpath-btn{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:8px 16px;border-radius:12px;font-weight:700;font-size:.85rem;text-decoration:none;border:1px solid rgba(148,163,184,.35);color:#e2e8f0;background:rgba(255,255,255,.04)}
      .lpath-btn:hover{background:rgba(255,255,255,.09)}
      .lpath-btn--primary{border:0;color:#fff;background:linear-gradient(90deg,#4f46e5,#0891b2)}
      .lpath-btn--primary:hover{filter:brightness(1.1)}
      .lpath-btn[aria-disabled="true"]{opacity:.5;pointer-events:none;filter:grayscale(.6)}
    `;
    document.head.appendChild(style);
  }

  if (document.head) injectStyles();
  else document.addEventListener('DOMContentLoaded', injectStyles);

  window.LearningPath = {
    SPECS, V2, hasV2, t, isChapterRead, markChapterRead, lessonGrade, stage,
    chapterHref, lessonHref, nextStepHref, gateHtml,
  };
})();
