(() => {
  const data = window.AcademyLessons;
  const root = document.getElementById('academy');
  const courses = {
    it: ['Веб-дизайн', 'Макет, вёрстка и интерактивность', 'https://developer.mozilla.org/en-US/docs/Web'],
    graphic_design: ['Графический дизайн', 'Композиция, айдентика и печать', 'https://helpx.adobe.com/indesign/desktop/print/print-production-and-file-creation/produce-print-ready-pdf-files.html'],
    autoelectric: ['Автоэлектрика', 'Цепи, измерения и сигналы', 'https://www.denso-am.eu/news/starter-troubleshooting'],
    hvac: ['Холодильное оборудование', 'Контуры, диагностика и сервис', null],
    automechanic: ['Автомеханика', 'Двигатель, ходовая часть и ТО', null],
  };
  const params = new URLSearchParams(location.search);
  const selected = params.get('course');
  const slug = Object.hasOwn(courses, selected) ? selected : 'it';
  const course = courses[slug];
  const requested = Number(params.get('lesson'));
  const lesson = Number.isInteger(requested) && requested > 0 ? data[slug][requested - 1] : null;
  let disposeActiveModel = null;
  let stopReadingTracker = null;

  const storeKey = 'skillhub.academy.completed.v1';
  const markKey = 'skillhub.academy.bookmarks.v1';
  let serverProgress = !location.hostname.endsWith('.github.io');
  let accountProgress = new Set();
  let completed = [];
  let bookmarks = [];
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey) || '[]');
    if (Array.isArray(saved)) completed = saved;
    const savedMarks = JSON.parse(localStorage.getItem(markKey) || '[]');
    if (Array.isArray(savedMarks)) bookmarks = savedMarks;
  } catch {}

  function href(target, number) {
    return `learn.html?course=${target}${number ? `&lesson=${number}` : ''}`;
  }

  const LP = window.LearningPath;
  function stageOf(target, number) {
    return LP ? LP.stage(target, number) : (completed.includes(`${target}:${number}`) ? 'lesson' : 'read');
  }
  function stageLabel(target, number) {
    const st = stageOf(target, number);
    if (st === 'done') return `✓ Урок пройден · ${LP.lessonGrade(target, number)}/5`;
    if (st === 'lesson') return '▶ Глава прочитана · Шаг 2: урок';
    return '📖 Шаг 1: прочитать главу';
  }

  let csrfToken = '';

  async function readAccountProgress() {
    if (!serverProgress) return;
    try {
      const sessResp = await fetch('/api/auth/session', { credentials: 'same-origin', signal: AbortSignal.timeout(4500) });
      if (!sessResp.ok) return;
      const sessData = await sessResp.json();
      if (sessData && sessData.csrf_token) {
        csrfToken = sessData.csrf_token;
        window.EduSpace?.setCsrfToken?.(csrfToken);
      }
      if (!sessData || !sessData.authenticated) {
        serverProgress = false;
        return;
      }

      const response = await fetch('/api/academy/progress', { credentials: 'same-origin', signal: AbortSignal.timeout(4500) });
      if (!response.ok) return;
      const progData = await response.json();
      accountProgress = new Set(progData.completed || []);
      const unlockedDay = Number(progData.current_study_day || 20);
      root.querySelectorAll('[data-lesson-key]').forEach(marker => {
        const key = marker.dataset.lessonKey || '';
        const num = Number(key.split(':')[1] || 1);
        if (num > unlockedDay) {
          marker.textContent = num === unlockedDay + 1 ? 'Откроется завтра' : `Откроется на ${num}-й день`;
          const row = marker.closest('a.lesson-row');
          if (row) {
            row.removeAttribute('href');
            row.setAttribute('aria-disabled', 'true');
            row.style.opacity = '0.6';
            row.style.cursor = 'not-allowed';
          }
        } else if (accountProgress.has(key)) {
          // Глава прочитана в аккаунте (с другого устройства) — переносим отметку локально
          if (LP && !LP.isChapterRead(slug, num)) LP.markChapterRead(slug, num);
          marker.textContent = stageLabel(slug, num);
        }
      });
      if (lesson && requested > unlockedDay) {
        const waitText = requested === unlockedDay + 1 ? 'завтра' : `на ${requested}-й день после регистрации`;
        root.innerHTML = `
          <div class="lesson-head"><div class="container stack">
            <a href="${href(slug)}">← Все уроки курса</a>
            <p class="eyebrow">${course[0]} / Урок ${String(requested).padStart(2, '0')} из ${data[slug].length}</p>
            <h1>Урок откроется ${waitText}</h1>
            <p class="muted">Первый урок открывается сразу после регистрации, второй — на следующий день и так далее по одному уроку в день.</p>
            <div class="actions"><a class="button dark" href="${href(slug)}">Вернуться к программе курса</a></div>
          </div></div>`;
        return;
      }
      if (lesson && requested + 1 > unlockedDay && requested < data[slug].length) {
        const nextLink = root.querySelector('[data-next] a');
        if (nextLink) {
          nextLink.href = href(slug);
          nextLink.textContent = `Урок ${requested + 1} откроется завтра · К программе`;
        }
      }
      if (lesson && accountProgress.has(`${slug}:${requested}`) && LP && !LP.isChapterRead(slug, requested)) {
        LP.markChapterRead(slug, requested);
        renderLesson();
      }
    } catch {}
  }

  async function saveAccountProgress() {
    if (!serverProgress || accountProgress.has(`${slug}:${requested}`)) return;
    try {
      const tok = csrfToken || window.EduSpace?.getCsrfToken?.() || '';
      const headers = { 'Content-Type': 'application/json' };
      if (tok) headers['X-CSRF-Token'] = tok;
      const response = await fetch('/api/academy/progress', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({ specialty: slug, lesson: requested }),
        signal: AbortSignal.timeout(4500),
      });
      if (response.ok) {
        accountProgress.add(`${slug}:${requested}`);
        root.querySelector('[data-sync]').textContent = 'Прогресс сохранён в аккаунте.';
      }
    } catch {}
  }

  function mountCourseInteractiveHub(containerEl) {
    if (containerEl) {
      containerEl.innerHTML = '';
      containerEl.hidden = true;
    }
    disposeActiveModel?.();
    disposeActiveModel = null;
  }

  function catalog() {
    const list = data[slug];
    let doneCount = 0;
    let firstPending = 1;
    let foundPending = false;
    const rows = list.map(([title], index) => {
      const number = index + 1;
      const key = `${slug}:${number}`;
      const st = stageOf(slug, number);
      const done = st === 'done';
      const marked = bookmarks.includes(key);
      if (done) doneCount += 1;
      else if (!foundPending) { firstPending = number; foundPending = true; }
      return `<a class="lesson-row" data-stage="${st}" style="--reveal-delay:${index * 28}ms" href="${href(slug, number)}"><span class="course-num">${String(number).padStart(2, '0')}</span>
        <strong>${marked ? '★ ' : ''}${title}</strong><small data-lesson-key="${key}">${stageLabel(slug, number)}</small></a>`;
    }).join('');
    const pct = Math.round((doneCount / Math.max(1, list.length)) * 100);
    const pendingStage = stageOf(slug, firstPending);
    const continueHref = pendingStage === 'lesson' && LP ? LP.lessonHref(slug, firstPending) : href(slug, firstPending);
    const continueText = pendingStage === 'lesson'
      ? `Урок ${firstPending}: перейти к практикуму →`
      : (doneCount || firstPending > 1 ? `Продолжить: глава ${firstPending} →` : 'Начать с главы 1 →');
    root.innerHTML = `
      <div class="container catalog-head stack"><p class="eyebrow">5 специальностей / 100 уроков / 25 3D-моделей</p><h1>Учебник</h1>
      <p class="muted">Каждый урок проходится в два шага: <strong>1) прочитайте главу учебника</strong> — <strong>2) пройдите интерактивный урок</strong> в практикуме (игра, 3D-модель, практика и тест). Урок открывается только после прочтения главы.</p></div>
      <div class="container section catalog-layout">
        <nav class="catalog-menu" aria-label="Специальности">${Object.entries(courses).map(([id, entry]) =>
          `<a href="${href(id)}"${id === slug ? ' aria-current="page"' : ''}>${entry[0]}</a>`).join('')}</nav>
        <section class="card"><p class="eyebrow">Программа курса</p><h2>${course[0]}</h2><p class="muted">${course[1]}</p>
        <div class="course-meter-box" id="academy-course-meter">
          <div style="flex:1 1 220px;min-width:0;">
            <div style="display:flex;justify-content:space-between;font-size:0.86rem;font-weight:700;color:var(--ink, #1e293b);">
              <span>Пройдено уроков</span>
              <span>${doneCount} / ${list.length} (${pct}%)</span>
            </div>
            <div class="course-meter-track"><div class="course-meter-fill" style="width:${pct}%;"></div></div>
          </div>
          <a class="button primary" href="${continueHref}">${continueText}</a>
        </div>
        <div id="academy-course-3d-hub"></div>
        <div class="academy-search-bar" style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:14px 0 10px;">
          <div style="position:relative;flex:1 1 240px;min-width:0;">
            <span aria-hidden="true" style="position:absolute;left:12px;top:50%;transform:translateY(-50%);opacity:0.65;pointer-events:none;font-size:14px;">🔍</span>
            <input type="search" id="academy-lesson-search" placeholder="Поиск темы или номера главы..." aria-label="Поиск по главам курса" style="width:100%;padding:10px 14px 10px 36px;border-radius:12px;border:1px solid var(--line, rgba(148,163,184,0.28));background:var(--bg-elev, rgba(15,23,42,0.55));color:var(--ink, #f8fafc);font-size:14px;font-weight:600;outline:none;">
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;" role="group" aria-label="Фильтр глав">
            <button type="button" class="button academy-filter-btn" data-filter="all" aria-pressed="true" style="min-height:38px;padding:6px 12px;font-size:12px;">Все (${list.length})</button>
            <button type="button" class="button academy-filter-btn" data-filter="todo" aria-pressed="false" style="min-height:38px;padding:6px 12px;font-size:12px;">К изучению</button>
            <button type="button" class="button academy-filter-btn" data-filter="done" aria-pressed="false" style="min-height:38px;padding:6px 12px;font-size:12px;">Пройдены (${doneCount})</button>
            <button type="button" class="button academy-filter-btn" data-filter="bookmarked" aria-pressed="false" style="min-height:38px;padding:6px 12px;font-size:12px;">★ Закладки</button>
          </div>
        </div>
        <div id="academy-lessons-list">${rows}</div>
        <p id="academy-lessons-empty" class="muted" hidden style="padding:14px 0;text-align:center;">По вашему запросу главы не найдены.</p></section>
      </div>`;
    mountCourseInteractiveHub(document.getElementById('academy-course-3d-hub'), slug, firstPending);

    // Live search + status filter on course lessons
    const searchInput = document.getElementById('academy-lesson-search');
    const filterBtns = root.querySelectorAll('.academy-filter-btn');
    const lessonRows = root.querySelectorAll('#academy-lessons-list .lesson-row');
    const emptyMsg = document.getElementById('academy-lessons-empty');
    let activeFilter = 'all';

    const applyLessonFilter = () => {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      let visible = 0;
      lessonRows.forEach((row) => {
        const txt = (row.textContent || '').toLowerCase();
        const badge = row.querySelector('[data-lesson-key]');
        const key = badge ? badge.dataset.lessonKey : '';
        const isDone = row.dataset.stage === 'done';
        const isMarked = bookmarks.includes(key);
        let pass = !q || txt.includes(q);
        if (pass && activeFilter === 'done') pass = isDone;
        if (pass && activeFilter === 'todo') pass = !isDone;
        if (pass && activeFilter === 'bookmarked') pass = isMarked;
        row.hidden = !pass;
        row.style.display = pass ? '' : 'none';
        if (pass) visible += 1;
      });
      if (emptyMsg) {
        emptyMsg.hidden = visible > 0;
        emptyMsg.style.display = visible > 0 ? 'none' : 'block';
      }
    };

    if (searchInput) searchInput.addEventListener('input', applyLessonFilter);
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter || 'all';
        filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        applyLessonFilter();
      });
    });
  }

  function renderLesson() {
    const [title, concept, example] = lesson;
    const key = `${slug}:${requested}`;
    const next = requested < data[slug].length ? href(slug, requested + 1) : href(slug);
    const catList = (window.EDU_LESSONS && window.EDU_LESSONS[slug]) || [];
    const catItem = catList.find(x => Number(x.num) === requested) || catList[requested - 1] || null;
    const toolsText = (catItem && catItem.tools) || 'Профильные стандарты специальности';
    const rawTheoryHtml = (catItem && catItem.theory) ? String(catItem.theory) : '';
    const theoryPlain = rawTheoryHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const safety = ['autoelectric', 'automechanic', 'hvac'].includes(slug)
      ? '<p class="muted" style="margin-top:0.75rem;">⚠️ Техника безопасности: любые работы с реальным оборудованием выполняются по регламенту производителя под контролем мастера производственного обучения.</p>'
      : '';
    const lessonLink = LP ? LP.lessonHref(slug, requested) : `lesson_player.html?catalog=1&specialty=${slug}&task=${requested}`;
    let passed = LP ? LP.isChapterRead(slug, requested) : completed.includes(key);
    const grade = LP ? LP.lessonGrade(slug, requested) : null;
    document.title = `${title} · Учебник AMK SkillHub`;
    root.innerHTML = `
      <div class="lesson-head"><div class="container stack">
        <a href="${href(slug)}">← Все главы учебника курса</a>
        <p class="eyebrow">${course[0]} / Урок ${String(requested).padStart(2, '0')} из ${data[slug].length} · Шаг 1 из 2 — глава учебника</p>
        <h1>${title}</h1>
        <div class="lesson-progress-chips" aria-label="Разделы главы">
          <span class="lesson-step-chip" data-read-chip="explanation" data-done="${passed}">01 · Теория</span>
          <span class="lesson-step-chip" data-read-chip="example" data-done="${passed}">02 · Разбор</span>
          <span class="lesson-step-chip" data-read-chip="deep-dive" data-done="${passed}">03 · Нюансы</span>
          <span class="lesson-step-chip" id="chip-quiz-step" data-done="${grade ? 'true' : 'false'}">${grade ? `✓ Урок сдан · ${grade}/5` : (passed ? '▶ Шаг 2: урок открыт' : '🔒 Шаг 2: урок')}</span>
        </div>
        <div class="lesson-tools">
          <button type="button" class="button lesson-tool-btn" id="lesson-voice-btn">🔊 Прослушать главу</button>
          <button type="button" class="button lesson-tool-btn lesson-bookmark-btn" id="lesson-bookmark-btn" aria-pressed="${bookmarks.includes(key) ? 'true' : 'false'}">${bookmarks.includes(key) ? '★ В закладках' : '☆ В закладки'}</button>
        </div>
      </div></div>
      <div class="container lesson-layout">
        <nav class="catalog-menu lesson-nav" aria-label="Разделы главы">
          <a href="#explanation">1. Теоретическая основа</a>
          <a href="#example">2. Применение в работе</a>
          <a href="#deep-dive">3. Технологические нюансы</a>
          <a href="#practice-cta">4. Переход к уроку</a>
        </nav>
        <article>
          <section id="explanation" class="card">
            <p class="eyebrow">01 / Теоретическая основа</p>
            <h2>Как это устроено</h2>
            <p data-concept style="font-size:1.02rem;line-height:1.7;"></p>
            <p class="muted" style="margin-top:0.75rem;font-size:0.86rem;">Ключевые инструменты направления: <strong>${toolsText}</strong></p>
          </section>

          <section id="example" class="card example">
            <p class="eyebrow">02 / Применение в реальной работе</p>
            <h2>Инженерный контекст и разбор ситуации</h2>
            <p data-example style="line-height:1.7;"></p>
            ${safety}
          </section>

          <section id="deep-dive" class="card">
            <p class="eyebrow">03 / Углублённая теория</p>
            <h2>На что обращает внимание специалист</h2>
            <div style="line-height:1.7;" data-deep-theory></div>
            <p class="muted" style="margin-top:0.9rem;font-size:0.84rem;">💡 В учебнике даётся фундаментальное понимание темы без готовых ответов на контрольные задания — проверьте свои знания самостоятельно в интерактивном практикуме!</p>
          </section>

          <section id="practice-cta" class="card">
            <p class="eyebrow">04 / Шаг 2 — интерактивный урок</p>
            <h2 data-cta-title>${passed ? 'Глава прочитана — урок открыт' : 'Дочитайте главу, чтобы открыть урок'}</h2>
            <p class="muted" data-cta-text>${passed
              ? 'В уроке: игра по теме, 3D-модель, практическое задание с проверкой Gemini AI и итоговый тест. Оценка попадёт в калькулятор среднего балла.'
              : 'Урок практикума опирается на эту главу. Прочитайте все три раздела — каждый отмечается, когда вы его прокрутили и задержались на нём. Можно также прослушать главу целиком.'}</p>
            <div class="reading-meter" ${passed ? 'hidden' : ''} style="margin-top:0.85rem;">
              <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:700;">
                <span>Прочитано разделов</span><span data-read-count>0 / 3</span>
              </div>
              <div class="course-meter-track"><div class="course-meter-fill" data-read-fill style="width:0%;transition:width .4s ease;"></div></div>
            </div>
            <div class="actions" style="margin-top:0.85rem;display:flex;flex-wrap:wrap;gap:10px;">
              <a class="button primary" id="start-lesson-btn" href="${lessonLink}"${passed ? '' : ' aria-disabled="true" style="opacity:.5;pointer-events:none;"'}>${grade ? `Пройти урок ещё раз (оценка ${grade}/5) →` : passed ? 'Шаг 2: начать урок →' : '🔒 Урок откроется после главы'}</a>
              ${requested > 1 ? `<a class="button" href="${href(slug, requested - 1)}">← Предыдущая глава</a>` : ''}
              <a class="button" href="${next}">${requested < data[slug].length ? 'Следующая глава →' : 'К оглавлению курса'}</a>
            </div>
            <p data-sync class="muted" role="status" style="margin-top:0.5rem;"></p>
          </section>
          ${course[2] ? `<p class="muted"><a href="${course[2]}">Справочный материал по направлению</a></p>` : ''}
        </article>
      </div>`;

    root.querySelector('[data-concept]').textContent = concept;
    root.querySelector('[data-example]').textContent = example;
    const deepEl = root.querySelector('[data-deep-theory]');
    if (deepEl) {
      if (rawTheoryHtml) {
        deepEl.innerHTML = rawTheoryHtml;
      } else {
        deepEl.textContent = 'Понимание базовых физических и программных закономерностей позволяет находить причины ошибок системно, не прибегая к методу проб и ошибок.';
      }
    }

    let speaking = false;
    const voiceBtn = root.querySelector('#lesson-voice-btn');
    if (voiceBtn) {
      voiceBtn.addEventListener('click', () => {
        if (!window.speechSynthesis) return;
        const isKk = window.I18n && typeof window.I18n.getLocale === 'function' && window.I18n.getLocale() === 'kk';
        const listenLbl = isKk ? '🔊 Тарауды тыңдау' : '🔊 Прослушать главу';
        const stopLbl = isKk ? '⏹ Дыбыстауды тоқтату' : '⏹ Остановить озвучку';
        if (speaking) {
          window.speechSynthesis.cancel();
          speaking = false;
          voiceBtn.textContent = listenLbl;
          return;
        }
        window.speechSynthesis.cancel();
        const textToRead = `${title}. ${concept} ${example} ${theoryPlain.slice(0, 500)}`;
        const utt = new SpeechSynthesisUtterance(textToRead);
        utt.lang = isKk ? 'kk-KZ' : 'ru-RU';
        utt.rate = 1.02;
        utt.onend = () => {
          // speaking === false значит, что студент сам остановил озвучку — такое не засчитываем
          const listenedToEnd = speaking;
          speaking = false;
          voiceBtn.textContent = listenLbl;
          if (listenedToEnd) completeChapter(); // прослушанная глава = прочитанная
        };
        speaking = true;
        voiceBtn.textContent = stopLbl;
        window.speechSynthesis.speak(utt);
      });
    }

    const markBtn = root.querySelector('#lesson-bookmark-btn');
    if (markBtn) {
      markBtn.addEventListener('click', () => {
        const idx = bookmarks.indexOf(key);
        if (idx === -1) bookmarks.push(key);
        else bookmarks.splice(idx, 1);
        const on = idx === -1;
        markBtn.setAttribute('aria-pressed', String(on));
        markBtn.textContent = on ? '★ В закладках' : '☆ В закладки';
        try { localStorage.setItem(markKey, JSON.stringify(bookmarks)); } catch {}
      });
    }

    // --- Трекер чтения: каждый раздел засчитывается, когда он был на экране достаточно долго ---
    stopReadingTracker?.();
    stopReadingTracker = null;
    const sectionIds = ['explanation', 'example', 'deep-dive'];
    const need = {};
    const readMs = {};
    sectionIds.forEach(id => {
      const el = root.querySelector(`#${id}`);
      const words = (el?.textContent || '').split(/\s+/).filter(Boolean).length;
      need[id] = Math.min(15000, Math.max(3000, words * 120)); // ~8 слов в секунду — беглое чтение
      readMs[id] = passed ? need[id] : 0;
    });
    const isRead = id => readMs[id] >= need[id];

    function updateReadingUi() {
      const count = sectionIds.filter(isRead).length;
      sectionIds.forEach(id => {
        const chip = root.querySelector(`[data-read-chip="${id}"]`);
        if (chip) chip.dataset.done = String(isRead(id));
      });
      const countEl = root.querySelector('[data-read-count]');
      if (countEl) countEl.textContent = `${count} / ${sectionIds.length}`;
      const fill = root.querySelector('[data-read-fill]');
      if (fill) fill.style.width = `${Math.round((count / sectionIds.length) * 100)}%`;
    }

    function completeChapter() {
      sectionIds.forEach(id => { readMs[id] = need[id]; });
      updateReadingUi();
      stopReadingTracker?.();
      stopReadingTracker = null;
      if (passed) return;
      passed = true;
      if (LP) LP.markChapterRead(slug, requested);
      if (!completed.includes(key)) completed.push(key);
      try { localStorage.setItem(storeKey, JSON.stringify(completed)); } catch {}
      saveAccountProgress();
      const startBtn = root.querySelector('#start-lesson-btn');
      if (startBtn) {
        startBtn.removeAttribute('aria-disabled');
        startBtn.style.opacity = '';
        startBtn.style.pointerEvents = '';
        startBtn.textContent = 'Шаг 2: начать урок →';
      }
      const chip = root.querySelector('#chip-quiz-step');
      if (chip) chip.textContent = '▶ Шаг 2: урок открыт';
      const titleEl = root.querySelector('[data-cta-title]');
      if (titleEl) titleEl.textContent = 'Глава прочитана — урок открыт';
      const textEl = root.querySelector('[data-cta-text]');
      if (textEl) textEl.textContent = 'В уроке: игра по теме, 3D-модель, практическое задание с проверкой Gemini AI и итоговый тест. Оценка попадёт в калькулятор среднего балла.';
      const syncEl = root.querySelector('[data-sync]');
      if (syncEl) syncEl.textContent = '✓ Глава прочитана. Урок практикума открыт.';
      window.AMKTheme?.playSfx?.('success');
    }

    updateReadingUi();
    if (!passed) {
      const timer = setInterval(() => {
        if (document.hidden) return;
        const vh = window.innerHeight || document.documentElement.clientHeight;
        sectionIds.forEach(id => {
          if (isRead(id)) return;
          const el = root.querySelector(`#${id}`);
          if (!el) { readMs[id] = need[id]; return; }
          const rect = el.getBoundingClientRect();
          const visible = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
          if (visible >= Math.min(rect.height * 0.5, vh * 0.45)) readMs[id] += 500;
        });
        updateReadingUi();
        if (sectionIds.every(isRead)) completeChapter();
      }, 500);
      stopReadingTracker = () => clearInterval(timer);
    }
  }

  if (lesson) renderLesson();
  else catalog();
  readAccountProgress();
})();
