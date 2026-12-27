/*
 * IT · Урок 14. Анимация
 */
AMKLessonV2.define({
  spec: 'it',
  num: 14,
  title: 'Анимация интерфейса: плавно и без вреда',
  level: 'Средний',
  minutes: 45,
  goal: 'Научиться анимировать наведение, загрузку и появление так, чтобы движение помогало, а не мешало.',
  sources: ['web.dev: анимировать transform и opacity', 'WCAG 2.2, критерии 2.2.2 и 2.3.1', 'MDN: prefers-reduced-motion, transition, @keyframes'],
  blocks: [
    {
      type: 'intro',
      title: 'Страница, от которой укачивает',
      case: { who: 'Заказ №203', where: 'Сайт турфирмы', text: '«Сделали "вау": всё прыгает, вращается и выезжает. Клиентка написала, что у неё закружилась голова. А на старом телефоне меню открывается рывками».', data: [['Длительность', '1.8 с на карточку'], ['Анимируется', 'width, left, box-shadow'], ['Настройка «меньше движения»', 'не учтена'], ['Фреймы', '18 в секунду']] },
      goal: 'Вы сделаете спокойную анимацию и научитесь считать кадры.',
      outcomes: ['выбирать длительность и кривую;', 'анимировать дешёвые свойства;', 'писать <code>@keyframes</code>;', 'уважать «меньше движения».'],
      predict: { q: 'Сколько времени есть у браузера на один кадр при 60 кадрах в секунду?', options: ['60 мс', '1 с', 'Около 16.7 мс', '100 мс'] }
    },
    {
      type: 'mission',
      title: 'Успокоить страницу',
      role: 'Фронтенд-разработчик',
      task: 'Перепишите анимации карточки, загрузчика и меню.',
      deliverable: 'style.css с быстрыми переходами и режимом «меньше движения».',
      tools: ['Редактор кода', 'F12 → Animations и Performance', 'Настройка системы «Показывать анимацию»'],
      safety: ['Ничего не мигает чаще 3 раз в секунду: это опасно при эпилепсии.', 'Уважаю настройку «меньше движения».', 'Движение дольше 5 секунд можно остановить.', 'Важное видно и без анимации.']
    },
    {
      type: 'theory',
      title: 'Движение по правилам',
      steps: [
        { h: 'Transition', html: '<pre>.card {\n  transition: transform 200ms ease-out;\n}\n.card:hover { transform: translateY(-4px); }</pre><p>Переход пишут в <b>обычном</b> состоянии, а не в <code>:hover</code>: тогда плавно и туда, и обратно.</p><p>Ориентир: ответ на действие 100–200 мс, появление окна 200–300 мс. Дольше 500 мс человек уже ждёт.</p>', check: { q: 'Переход написан только в :hover. Что увидим?', options: ['Плавно в обе стороны', 'Плавно вперёд, рывком назад', 'Ничего', 'Рывком в обе стороны'], correct: 1, why: ['Для этого он нужен в обычном состоянии.', 'При уходе мыши правило исчезает вместе с переходом.', 'Вперёд он сработает.', 'Вперёд будет плавно.'] } },
        { h: 'Дешёвые свойства', html: '<p>Браузер работает в три шага: раскладка → рисование → сборка слоёв. <code>width</code>, <code>left</code>, <code>margin</code> заставляют повторять <b>все три</b>. <code>transform</code> и <code>opacity</code> — обычно только последний.</p><p>При 60 кадрах в секунду на кадр есть 1000 ÷ 60 ≈ <b>16.7 мс</b>. Не успел — рывок.</p>', check: { q: 'Как сдвинуть меню плавно на слабом телефоне?', options: ['left: 0', 'margin-left: 0', 'width: 100%', 'transform: translateX(0)'], correct: 3, why: ['Заставляет пересчитать раскладку.', 'То же самое.', 'Самое дорогое: меняется размер.', 'Слой просто сдвигается.'] } },
        { h: 'Keyframes', html: '<pre>@keyframes spin {\n  to { transform: rotate(360deg); }\n}\n.loader { animation: spin 1s linear infinite; }</pre><p><code>linear</code> — ровная скорость, нужна для вращения. <code>ease-out</code> — быстро начать и мягко остановиться, хороша для появления.</p>', check: { q: 'Загрузчик крутится рывками на каждом обороте. Вероятная причина?', options: ['Кривая ease вместо linear', 'Слишком круглый', 'Нет картинки', 'infinite'], correct: 0, why: ['Каждый оборот замедляется и разгоняется.', 'Форма ни при чём.', 'Картинка не нужна.', 'Это лишь повтор.'] } },
        { h: 'Меньше движения', html: '<pre>@media (prefers-reduced-motion: reduce) {\n  .card, .hero { animation: none; transition: none; }\n}</pre><p>У части людей движение вызывает головокружение. Они включают настройку в системе, и сайт обязан её услышать. Смысл должен остаться: окно появится сразу, без полёта.</p>', check: { q: 'Что сделать с появлением окна при «меньше движения»?', options: ['Не показывать окно', 'Ускорить полёт', 'Показать сразу, без движения', 'Спросить пароль'], correct: 2, why: ['Человек потеряет содержание.', 'Движение останется.', 'Содержание есть, вреда нет.', 'Не относится к делу.'] } }
      ],
      mentor: { explain: 'Анимация — жест официанта: лёгкий кивок «я вас увидел». Если он станцует вокруг стола, внимание будет, а ужин остынет. transform — передвинуть готовую картинку, width — перерисовать её заново.', exercise: 'Засеките, сколько длится открытие меню в вашем любимом приложении.' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: спокойная анимация',
      caption: 'Браузер измеряет ваши переходы',
      task: 'Перепишите <code>style.css</code>: карточка, загрузчик, выезжающее меню и режим «меньше движения».',
      code: {
        height: 380, width: 760,
        files: [
          { name: 'style.css', start: () => `.card:hover {
  margin-top: -20px;
  transition: all 1.8s;
}

.loader {
}

.menu {
  left: -260px;
  transition: left 1.5s;
}

.menu.is-open {
  left: 0;
}` },
          { name: 'index.html', ro: true, start: () => `<nav class="menu" id="menu">Туры<br>Визы<br>Контакты</nav>
<main>
  <button type="button" id="open">Меню</button>
  <article class="card"><h2>Горное озеро</h2><p>3 дня, группа до 12 человек</p></article>
  <div class="loader" role="status" aria-label="Загрузка"></div>
</main>` },
          { name: 'script.js', ro: true, start: () => `document.querySelector('#open').addEventListener('click', () => {
  document.querySelector('#menu').classList.toggle('is-open');
});` }
        ],
        base: 'body{background:#eef0f6;overflow-x:hidden}main{padding:28px 28px 28px 300px;display:grid;gap:22px;justify-items:start}.card{width:280px;background:#fff;border-radius:16px;padding:20px;box-shadow:0 6px 20px #1b1f3b1f}.card h2{margin:0 0 6px;font-size:20px}.card p{margin:0}.loader{width:44px;height:44px;border-radius:50%;border:5px solid #c7d2fe;border-top-color:#4f46e5}.menu{position:absolute;top:0;width:260px;height:100vh;background:#16264d;color:#fff;padding:24px;line-height:2.4}button{font:600 16px system-ui;padding:12px 20px;border:0;border-radius:12px;background:#4f46e5;color:#fff}',
        tests: [
          { id: 'tr', t: (V) => `Карточка: переход transform за ${V.ms} мс в обычном состоянии`, hint: (V) => `.card { transition: transform ${V.ms}ms ease-out; }`, run: async (V, t) => { const s = getComputedStyle(t.$('.card')); const p = s.transitionProperty.split(',').map((x) => x.trim()); const d = s.transitionDuration.split(',').map((x) => parseFloat(x) * (/ms/.test(x) ? 1 : 1000)); const i = p.indexOf('transform'); if (i < 0) return `В обычном состоянии переход: ${s.transitionProperty} ${s.transitionDuration}`; return Math.round(d[i % d.length]) === V.ms || `Длительность ${d[i % d.length]} мс`; } },
          { id: 'hv', t: 'При наведении карточка поднимается через translate, а не через margin', hint: '.card:hover { transform: translateY(-4px); }', run: async (V, t) => { const r = t.rules('.card:hover'); if (!r.length) return 'Нет правила .card:hover'; if (r.some((x) => x.style.marginTop || x.style.top || x.style.width)) return 'Меняется раскладка: margin, top или width'; return r.some((x) => /translate/.test(x.style.transform) || x.style.translate) || 'В :hover нет translate'; } },
          { id: 'sp', t: (V) => `Загрузчик крутится ровно, оборот за ${V.spin} с, без остановки`, hint: (V) => `@keyframes spin { to { transform: rotate(360deg); } } и animation: spin ${V.spin}s linear infinite`, run: async (V, t) => { const a = t.$('.loader').getAnimations()[0]; if (!a) return 'Загрузчик не двигается: нет animation или @keyframes'; const e = a.effect.getComputedTiming(); if (e.iterations !== Infinity) return 'Остановится после ' + e.iterations + ' повторов'; if (Math.round(e.duration) !== V.spin * 1000) return `Оборот ${e.duration / 1000} с`; if (getComputedStyle(t.$('.loader')).animationTimingFunction !== 'linear') return 'Скорость неровная: нужна linear'; const k = a.effect.getKeyframes(); return k.some((x) => /rotate/.test(x.transform || '') || (x.rotate && x.rotate !== 'none')) || 'В @keyframes нет rotate'; } },
          { id: 'mc', t: 'Меню закрыто: спрятано за левым краем через transform', hint: '.menu { left: 0; transform: translateX(-100%); }', run: async (V, t) => { const b = t.box('.menu'); if (b.right > 1) return `Видно ${Math.round(b.right)} px меню`; return t.css('.menu', 'transform') !== 'none' || t.css('.menu', 'translate') !== 'none' || 'Меню спрятано через left: это медленно'; } },
          { id: 'mo', t: 'Меню открывается не дольше 300 мс и встаёт к левому краю', hint: '.menu { transition: transform 250ms ease-out; } .menu.is-open { transform: translateX(0); }', run: async (V, t) => { const m = t.$('.menu'); t.$('#open').click(); await t.wait(30); const a = m.getAnimations(); if (!a.length) return 'Меню появляется рывком: нет перехода'; const p = a.map((x) => x.transitionProperty); if (p.some((x) => ['left', 'margin-left', 'width', 'right'].includes(x))) return 'Анимируется ' + p.join(', ') + ', а нужен transform'; const d = Math.max(...a.map((x) => x.effect.getComputedTiming().endTime)); if (d > 301) return `Длится ${Math.round(d)} мс`; a.forEach((x) => x.finish()); await t.wait(20); return Math.abs(t.box(m).left) <= 1 || `Меню остановилось на ${Math.round(t.box(m).left)} px`; } },
          { id: 'rm', t: 'Есть режим «меньше движения» для карточки и меню', hint: '@media (prefers-reduced-motion: reduce) { .card, .menu { transition: none; } }', run: async (V, t) => { const c = t.rules('.card', 'prefers-reduced-motion').concat(t.rules('*', 'prefers-reduced-motion')); const m = t.rules('.menu', 'prefers-reduced-motion').concat(t.rules('*', 'prefers-reduced-motion')); if (!c.length || !m.length) return 'Нет правил внутри @media (prefers-reduced-motion: reduce)'; const off = (r) => r.some((x) => /none|0s|0\.0|1ms/.test(x.style.transition + x.style.transitionProperty + x.style.transitionDuration)); return (off(c) && off(m)) || 'Переходы внутри режима не выключены'; } }
        ],
        solution: (V) => ({ 'style.css': `.card {
  transition: transform ${V.ms}ms ease-out;
}

.card:hover {
  transform: translateY(-4px);
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loader {
  animation: spin ${V.spin}s linear infinite;
}

.menu {
  left: 0;
  transform: translateX(-100%);
  transition: transform 250ms ease-out;
}

.menu.is-open {
  transform: translateX(0);
}

@media (prefers-reduced-motion: reduce) {
  .card, .menu { transition: none; }
  .loader { animation-duration: 3s; }
}` }),
        variants: [{ ms: 200, spin: 1 }, { ms: 150, spin: 1.2 }, { ms: 180, spin: 0.8 }],
        questions: (V) => [
          { kind: 'calc', title: 'Кадры', cfg: { q: `Сколько кадров успеет показать экран 60 Гц за ${V.ms} мс?`, unit: 'кадров', answer: V.ms * 0.06, tol: 0.5, hint: 'время в секундах × 60', solution: `${V.ms / 1000} × 60 = ${Math.round(V.ms * 0.6) / 10}.` } },
          { kind: 'quiz', title: 'Мигание', cfg: { q: 'Заказчик просит баннер, который мигает 8 раз в секунду. Ваш ответ?', options: ['Сделать', 'Сделать 20 раз: ярче', 'Отказаться: чаще 3 раз в секунду опасно при эпилепсии', 'Сделать красным'], correct: 2, why: ['Может вызвать приступ.', 'Ещё опаснее.', 'Это порог из WCAG. Предложите спокойный акцент цветом.', 'Красное мигание опаснее всего.'] } }
        ],
        after: () => 'Движения стало меньше, а понятности больше. Старый телефон тоже справится.'
      },
      mentor: { hints: ['Куда писать transition, чтобы работало в обе стороны?', 'translateX(-100%) — это ширина самого меню.', 'Последним добавьте режим «меньше движения».'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: конвейер кадра',
      caption: 'Почему transform дешевле',
      lead: 'Проследите путь каждого свойства.',
      scene: {
        title: 'Кадр за 16.7 мс', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web14_lay', name: 'Раскладка', desc: 'Считает размеры и места всех блоков', at: [-0.95, 1.2, 0.1], size: [0.75, 0.45, 0.14], c: '#b91c1c', t: 'раскладка', s: 'дорого' },
            { id: 'web14_pnt', name: 'Рисование', desc: 'Закрашивает точки: цвета, тени, текст', at: [0.05, 1.2, 0.1], size: [0.75, 0.45, 0.14], c: '#b45309', t: 'рисование', s: 'средне' },
            { id: 'web14_cmp', name: 'Сборка слоёв', desc: 'Двигает готовые слои на видеокарте', at: [1.05, 1.2, 0.1], size: [0.75, 0.45, 0.14], c: '#15803d', t: 'сборка', s: 'дёшево' },
            { id: 'web14_w', name: 'width, left, margin', desc: 'Запускают все три шага', at: [-0.95, 0.52, 0.2], size: [0.85, 0.24, 0.08], c: '#475569', t: 'width left' },
            { id: 'web14_c', name: 'color, box-shadow', desc: 'Начинают с рисования', at: [0.05, 0.52, 0.2], size: [0.85, 0.24, 0.08], c: '#475569', t: 'color shadow' },
            { id: 'web14_t', name: 'transform, opacity', desc: 'Обычно только сборка', at: [1.05, 0.52, 0.2], size: [0.9, 0.24, 0.08], c: '#1d4ed8', t: 'transform opacity' }
          ],
          links: [['web14_lay', 'web14_pnt', '#94a3b8', true], ['web14_pnt', 'web14_cmp', '#94a3b8', true], ['web14_w', 'web14_lay', '#f87171', true], ['web14_c', 'web14_pnt', '#fbbf24', true], ['web14_t', 'web14_cmp', '#4ade80', true]]
        },
        steps: [
          { t: 'Раскладка', d: 'Изменили ширину — соседи тоже сдвинулись. Считать нужно всё.', hl: ['web14_lay', 'web14_w'] },
          { t: 'Рисование', d: 'Цвет и тень перерисовывают точки.', hl: ['web14_pnt', 'web14_c'] },
          { t: 'Сборка', d: 'transform двигает уже готовый слой.', hl: ['web14_cmp', 'web14_t'] },
          { t: 'Бюджет', d: 'На весь путь есть 16.7 мс при 60 кадрах в секунду.', hl: ['web14_lay', 'web14_pnt', 'web14_cmp'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Какой шаг запускает анимация left?', part: 'web14_lay', explain: 'И все шаги после неё.', why: 'left меняет место блока.', options: [{ id: 'web14_cmp', name: 'Сборка слоёв' }, { id: 'web14_lay', name: 'Раскладка' }, { id: 'web14_t', name: 'transform, opacity' }] },
        { t: 'Какими свойствами двигать меню на слабом телефоне?', part: 'web14_t', explain: 'Они начинают сразу со сборки.', why: 'Ищите самый короткий путь.', options: [{ id: 'web14_w', name: 'width, left, margin' }, { id: 'web14_c', name: 'color, box-shadow' }, { id: 'web14_t', name: 'transform, opacity' }] },
        { t: 'С какого шага начинается смена цвета?', part: 'web14_pnt', explain: 'Место то же, точки другие.', why: 'Размеры не меняются.', options: [{ id: 'web14_pnt', name: 'Рисование' }, { id: 'web14_lay', name: 'Раскладка' }, { id: 'web14_cmp', name: 'Сборка слоёв' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: подберите движение',
      brief: 'Для каждой ситуации выберите поведение.',
      kind: 'match',
      cfg: {
        prompt: 'Соедините ситуацию и анимацию:',
        pairs: [['Нажатие кнопки', '100–150 мс, лёгкое сжатие'], ['Открытие окна', '200–300 мс, ease-out'], ['Загрузка неизвестной длины', 'Вращение linear, infinite'], ['Удаление строки из списка', 'Затухание и кнопка «Вернуть»'], ['Включено «меньше движения»', 'Смена состояния сразу']],
        explain: 'Движение отвечает на вопрос человека: «меня услышали?», «откуда это взялось?», «ещё работает?».'
      }
    },
    {
      type: 'practice',
      title: 'Практика: заключение для турфирмы',
      task: '<p>Напишите заключение по заказу №203:</p><ol><li>Почему анимация идёт рывками, с расчётом кадра.</li><li>Какие свойства заменить и на какие.</li><li>Какую длительность поставить и почему.</li><li>Что сделать для людей, которых укачивает.</li><li>Что нельзя делать никогда.</li></ol>',
      data: [['Сейчас', 'width, left, 1.8 с'], ['Кадров в секунду', '18'], ['Экран', '60 Гц'], ['Жалоба', 'головокружение']],
      criteria: [
        { text: '1000 ÷ 60 = 16.7 мс, сейчас кадр ≈ 55 мс', keys: ['16.7|16,7|17 мс|16 мс', 'кадр'], need: 1 },
        { text: 'left и width → transform и opacity', keys: ['transform', 'left|width'], need: 1 },
        { text: '100–300 мс: дольше человек ждёт', keys: ['200|300|150|250', 'мс|ждёт|ждет'], need: 1 },
        { text: 'prefers-reduced-motion', keys: ['prefers-reduced-motion|reduced|меньше движ'], need: 1 },
        { text: 'Не мигать чаще 3 раз в секунду', keys: ['миг|вспыш', '3|три|эпилеп'], need: 1 }
      ],
      rubric: { expected: '16.7 мс, transform/opacity, 200–300 мс, reduced motion, без мигания', must_not: 'добавить ещё эффектов' },
      hints: ['Разделите секунду на число кадров.', 'Какие свойства не трогают раскладку?', 'Какой медиазапрос слышит настройку системы?'],
      min_words: 45,
      placeholder: '1. Рывки: …\n2. Свойства: …\n3. Длительность: …\n4. Меньше движения: …\n5. Запрещено: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'Какая длительность подходит для наведения?', options: ['2 секунды', '10 секунд', '1 мс', '150–200 мс'], correct: 3, why: ['Человек уже ушёл дальше.', 'Слишком долго.', 'Глаз не заметит.', 'Видно, но не задерживает.'] },
        { q: 'Чем плох transition: all?', options: ['Анимирует и то, что вы не задумали', 'Не работает', 'Требует JS', 'Слишком короткий'], correct: 0, why: ['Например, ширину или цвет при смене темы.', 'Работает, и в этом беда.', 'JS не нужен.', 'Длительность вы задаёте сами.'] },
        { q: 'Где пишут @keyframes?', options: ['Внутри HTML-тега', 'В script.js', 'В CSS отдельно, а имя — в animation', 'В названии файла'], correct: 2, why: ['Там им не место.', 'Для CSS-анимации не нужен.', 'Один набор кадров можно использовать много раз.', 'Имя файла ни при чём.'] },
        { q: 'Баннер крутится 20 секунд. Что обязательно?', options: ['Музыка', 'Кнопка паузы', 'Второй баннер', 'Мигание'], correct: 1, why: ['Звук мешает.', 'Движение дольше 5 секунд должно останавливаться.', 'Мешать будут оба.', 'Мигание вредно.'] },
        { q: 'Экран 120 Гц. Сколько времени на кадр?', options: ['16.7 мс', '120 мс', '8.3 мс', '1 мс'], correct: 2, why: ['Это для 60 Гц.', 'Это частота, а не время.', '1000 ÷ 120.', 'Слишком мало.'] }
      ],
      predict_reveal: '1000 ÷ 60 ≈ 16.7 мс. При 18 кадрах в секунду каждый кадр длился около 55 мс, отсюда рывки.',
      repeat: [{ t: 'Дешёвые свойства — шаг 2', block: 'theory' }, { t: 'Спокойная анимация', block: 'lab' }]
    }
  ]
});
