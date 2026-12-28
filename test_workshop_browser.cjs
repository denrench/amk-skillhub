const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const origin = process.env.SKILLHUB_TEST_URL || 'http://127.0.0.1:5000';
const samples = {it:7, graphic_design:8, autoelectric:8, hvac:1, automechanic:1};
const BLOCKS = ['challenge', 'intro', 'lab', 'mission', 'practice', 'review', 'theory', 'workshop3d'];

// Прогресс, с которым шаги старого плеера открыты по порядку
const legacyProgress = {
  b1_hook: {completed: true, state: {prediction: 0}},
  b2_objectives: {completed: true, state: {}},
  b3_theory: {completed: true, state: {game_completed: true}},
};

async function setStorage(page, entries) {
  await page.evaluate(values => Object.entries(values).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value))), entries);
}

async function openLegacyLesson(page, lesson) {
  await page.goto(`${origin}/lesson_player.html?lesson_id=${lesson.id}&specialty=${lesson.course_slug}&task=${lesson.order_num}&legacy=1`,
    {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => typeof currentLesson !== 'undefined' && currentLesson);
}

// Ссылка на плеер сама ведёт урок формата v2 на lesson.html
async function openV2Lesson(page, lesson) {
  await page.goto(`${origin}/lesson_player.html?specialty=${lesson.course_slug}&task=${lesson.order_num}`, {waitUntil: 'commit'});
  await page.waitForURL('**/lesson.html?*', {waitUntil: 'commit'});
  await page.locator('.lv-block').waitFor();
}

async function auditAccessibility(page) {
  if (!process.env.SKILLHUB_AXE) return;
  await page.addScriptTag({path:process.env.SKILLHUB_AXE});
  const violations = await page.evaluate(async () => (await axe.run()).violations.map(({id, nodes}) => ({
    id, elements: nodes.map(node => node.target),
  })));
  assert.deepEqual(violations, []);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.SKILLHUB_CHROME,
    args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    const context = await browser.newContext({viewport: {width: 390, height: 840}, reducedMotion: 'reduce'});
    const errors = [];
    context.setDefaultTimeout(15000);
    context.on('page', opened => opened.on('pageerror', error => errors.push(error.message)));
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(origin + '/')) return route.continue();
      if (url.endsWith('/three.min.js') && process.env.SKILLHUB_THREE) {
        return route.fulfill({path: process.env.SKILLHUB_THREE, contentType: 'text/javascript'});
      }
      return route.abort();
    });
    const page = await context.newPage();
    const manifestResponse = await page.request.get(origin + '/api/lessons');
    const { lessons } = await manifestResponse.json();
    assert.ok(lessons.length === 60 || lessons.length === 100, `Expected 60 or 100 lessons, got ${lessons.length}`);

    await page.goto(origin + '/index.html', {waitUntil: 'domcontentloaded'});
    await page.getByRole('heading', {name:/Знания, которые можно применить/i}).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await auditAccessibility(page);
    await page.getByRole('link', {name:'Открыть учебник', exact:true}).click();
    await page.locator('.lesson-row').first().click();
    await page.locator('#chapter-text').waitFor();
    await auditAccessibility(page);

    // Урок открывается только после прочитанной главы, отметка переживает перезагрузку
    assert.equal(await page.locator('#start-lesson-btn').getAttribute('aria-disabled'), 'true');
    await setStorage(page, {'skillhub.academy.completed.v1': ['it:1']});
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#start-lesson-btn:not([aria-disabled])').click();
    await page.waitForURL('**/lesson.html?*');
    await page.locator('.lv-block[data-type="intro"]').waitFor();
    await auditAccessibility(page);

    // Ответ в уроке открывает следующий блок и сохраняется
    const next = page.locator('.lv-nav--primary');
    assert.equal(await next.isDisabled(), true);
    await page.locator('.lv-predict .lk-opt').first().click();
    await page.locator('.lv-nav--primary:not([disabled])').waitFor();
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('.lv-predict .lk-opt').first().getAttribute('aria-pressed'), 'true');
    await next.click();
    await page.locator('.lv-block[data-type="mission"]').waitFor();

    // Каталог уроков работает и без сервера
    await page.route('**/api/tasks?*', route => route.fulfill({status:404, contentType:'text/html', body:'Not found'}));
    await page.goto(origin + '/tasks.html?specialty=it', {waitUntil:'domcontentloaded'});
    await page.locator('main a[href*="lesson.html?spec=it"]:visible').first().click();
    await page.waitForURL('**/lesson.html?*');
    await page.locator('.lv-block').waitFor();
    await page.goto(origin + '/lesson_player.html?catalog=1&specialty=it&task=1&legacy=1', {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => typeof currentLesson !== 'undefined' && currentLesson?.id === 'catalog-it-1');
    await setStorage(page, {'eduspace_lp_progress_catalog-it-1': {b1_hook: legacyProgress.b1_hook, b2_objectives: legacyProgress.b2_objectives}});
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => typeof currentLesson !== 'undefined' && currentLesson);
    await page.locator('#step-btn-2').click();
    await page.locator('#lp-topic-game-mount .tge-shell').waitFor();
    assert.match(await page.locator('#tge-round-label').textContent(), /раунд 1 из 3/i);
    await page.unroute('**/api/tasks?*');

    // Дальше все главы считаются прочитанными
    await setStorage(page, {'skillhub.academy.completed.v1': lessons.map(lesson => `${lesson.course_slug}:${lesson.order_num}`)});

    const pilot = lessons.find(lesson => lesson.course_slug === 'autoelectric' && lesson.order_num === 3);
    await setStorage(page, {[`eduspace_lp_progress_${pilot.id}`]: legacyProgress});
    await openLegacyLesson(page, pilot);
    await page.locator('#step-btn-3').click();
    await page.getByLabel('A · Плюс АКБ', {exact: true}).check();
    await page.getByLabel('B · Силовой вход стартера', {exact: true}).check();
    await page.getByRole('button', {name:'Проверить ответ'}).click();
    await page.getByText('Верно. Результат сохранён в этом браузере.').waitFor();
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => typeof currentLesson !== 'undefined' && currentLesson);
    await page.locator('#step-btn-3').click();
    await page.getByText('Задание выполнено. Ответ восстановлен.').waitFor();

    const v2 = await page.evaluate(list => list.filter(l => LearningPath.hasV2(l.course_slug, l.order_num)).map(l => l.id), lessons);
    const games = new Set();
    const titles = new Set();
    const checkLesson = async (page, lesson) => {
      const isSample = samples[lesson.course_slug] === lesson.order_num;
      const name = `${lesson.course_slug}:${lesson.order_num}`;

      if (v2.includes(lesson.id)) {
        await openV2Lesson(page, lesson);
        const info = await page.evaluate(() => {
          const {spec, num, title, blocks} = AMKLessonV2.get();
          return {name: `${spec}:${num}`, title, types: blocks.map(block => block.type), ids: blocks.map(block => block.id)};
        });
        assert.equal(info.name, name);
        assert.deepEqual([...info.types].sort(), BLOCKS, `Unexpected blocks in ${name}`);
        titles.add(info.title);
        if (isSample) {
          // Открываем все блоки урока и проверяем, что каждый отрисовался
          // (уходим со страницы урока: при закрытии она сохраняет свой прогресс поверх нашего)
          await page.goto(origin + '/healthz');
          await setStorage(page, {[`amk_lesson_v2:${name}`]: {
            cur: 0, elapsed: 0, mistakes: [],
            blocks: Object.fromEntries(info.ids.map(id => [id, {done: true, score: 1, mistakes: [], data: {}}])),
          }});
          await page.goto(`${origin}/lesson.html?spec=${lesson.course_slug}&n=${lesson.order_num}`, {waitUntil:'domcontentloaded'});
          await page.locator('.lv-block').waitFor();
          for (const [index, type] of info.types.entries()) {
            await page.locator('.lv-step').nth(index).evaluate(button => button.click());
            await page.locator(`.lv-block[data-type="${type}"]`).waitFor();
            assert.equal(await page.locator('.lv-err').count(), 0, `Block ${type} failed in ${name}`);
          }
        }
      }

      // Старый плеер остаётся запасным для v2 и основным для остальных уроков
      if (v2.includes(lesson.id) && !isSample) return;
      await setStorage(page, {[`eduspace_lp_progress_${lesson.id}`]: legacyProgress});
      await openLegacyLesson(page, lesson);
      const theory = await page.evaluate(() => currentLesson.blocks.find(block => block.type === 'theory'));
      assert.ok(theory.game && Array.isArray(theory.game.rounds) && theory.game.rounds.length === 3, `Missing 3-round game for ${lesson.title}`);
      games.add(theory.game.title);
      if (!isSample) return;
      await page.locator('#step-btn-2').click();
      await page.locator('#lp-topic-game-mount .tge-shell').waitFor();
      await page.locator('#lp-tab-text').click();
      assert.equal(await page.locator('#lp-theory-text-box').evaluate(el => !el.classList.contains('hidden')), true);
      await page.locator('#lp-tab-game').click();
      await page.locator('#step-btn-3').click();
      if (process.env.SKILLHUB_THREE) {
        // Программный WebGL в CI медленный, поэтому кнопку нажимаем напрямую
        await page.locator('#int-stage .l3d-stage canvas').waitFor();
        await page.getByText(/Шаг 1 из \d+/).first().waitFor();
        await page.locator('#int-stage .l3d-btn', {hasText:'Дальше'}).first().evaluate(button => button.click());
        await page.getByText(/Шаг 2 из \d+/).first().waitFor();
      }
    };
    // Уроки независимы — проверяем их в нескольких вкладках сразу
    const queue = [...lessons];
    await Promise.all(Array.from({length: 4}, async () => {
      const tab = await context.newPage();
      await tab.goto(origin + '/healthz');
      while (queue.length) await checkLesson(tab, queue.shift());
      await tab.close();
    }));
    assert.equal(titles.size, v2.length);
    assert.equal(games.size, lessons.filter(l => !v2.includes(l.id) || samples[l.course_slug] === l.order_num).length);

    // Аккаунты живут в Supabase, в тесте внешняя сеть закрыта: кабинет должен честно об этом сказать
    await page.goto(origin + '/student.html', {waitUntil: 'domcontentloaded'});
    await page.getByRole('button', {name:'Повторить загрузку'}).waitFor();
    await auditAccessibility(page);

    await page.goto(origin + '/auth.html?mode=register', {waitUntil:'domcontentloaded'});
    await page.locator('#form-register').waitFor();
    await auditAccessibility(page);
    assert.deepEqual(errors, []);
    console.log(`Home, textbook, ${titles.size} v2 lessons, ${games.size} legacy games, pilot progress, student and auth pages passed.`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
