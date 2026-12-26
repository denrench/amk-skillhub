/*
 * IT · Урок 13. CSS Grid
 */
AMKLessonV2.define({
  spec: 'it',
  num: 13,
  title: 'CSS Grid: панель управления по чертежу',
  level: 'Средний',
  minutes: 50,
  goal: 'Научиться строить раскладку по строкам и столбцам: fr, области, minmax и автоматические колонки.',
  sources: ['W3C CSS Grid Layout', 'MDN: grid-template-areas, minmax, auto-fit', 'MDN: единица fr'],
  blocks: [
    {
      type: 'intro',
      title: 'Панель, где всё съехало',
      case: { who: 'Заказ №194', where: 'Панель администратора автопарка', text: '«Меню должно тянуться до самого низа, шапка сверху на всю ширину, карточки — сколько поместится. Сделали на float, и подвал залез на график».', data: [['Меню', '240 px слева'], ['Шапка', '64 px'], ['Карточки', 'не уже 220 px'], ['Телефон', 'всё в один столбец']] },
      goal: 'Вы построите панель на Grid: чертёж прямо в CSS.',
      outcomes: ['задавать столбцы и строки;', 'понимать единицу <code>fr</code>;', 'рисовать области словами;', 'делать карточки без медиазапросов.'],
      predict: { q: 'Когда Grid удобнее, чем Flexbox?', options: ['Когда важны и строки, и столбцы', 'Когда один элемент', 'Только для картинок', 'Никогда'] }
    },
    {
      type: 'mission',
      title: 'Каркас панели',
      role: 'Фронтенд-разработчик',
      task: 'Опишите раскладку областями и сделайте сетку карточек, которая сама считает колонки.',
      deliverable: 'style.css с каркасом для компьютера и телефона.',
      tools: ['Редактор кода', 'F12 → значок grid: линии сетки', 'Листок с чертежом'],
      safety: ['Порядок в HTML оставляю логичным: по нему идёт Tab.', 'Не показываю в учебной панели настоящие номера и имена.', 'Проверяю длинный текст в ячейке.', 'Проверяю телефон после каждого изменения.']
    },
    {
      type: 'theory',
      title: 'Чертёж в CSS',
      steps: [
        { h: 'Столбцы и fr', html: '<pre>grid-template-columns: 240px 1fr;</pre><p><code>fr</code> — доля <b>свободного</b> места. Сначала вычитают фиксированные столбцы и промежутки, остаток делят на доли.</p><p>Ширина 1240, столбцы <code>240px 1fr 2fr</code>, gap 20: свободно 1240 − 240 − 40 = 960. Доля 320, столбцы 320 и 640.</p>', check: { q: 'Ширина 1000, столбцы 200px 1fr 1fr, gap 20. Чему равен 1fr?', options: ['400 px', '333 px', '380 px', '500 px'], correct: 2, why: ['Забыли два промежутка.', 'Разделили на три столбца.', '(1000 − 200 − 40) ÷ 2.', 'Забыли вычесть 200 и промежутки.'] } },
        { h: 'Области', html: '<pre>.app {\n  grid-template-areas:\n    "head head"\n    "menu main"\n    "menu foot";\n}\n.menu { grid-area: menu; }</pre><p>Раскладка читается глазами. Меню занимает две строки. На телефоне меняют только этот рисунок.</p>', check: { q: 'Как меню займёт две строки в grid-template-areas?', options: ['Написать height: 200%', 'Повторить слово menu в двух строках', 'Сделать два меню', 'Никак'], correct: 1, why: ['Высота тут не поможет.', 'Одинаковые соседние имена сливаются в одну область.', 'Это дублирование.', 'Можно, одним словом.'] } },
        { h: 'Карточки сами', html: '<pre>grid-template-columns:\n  repeat(auto-fit, minmax(220px, 1fr));</pre><p>Браузер ставит столько столбцов, сколько поместится не уже 220 px, и растягивает их. Число столбцов при ширине W: <b>⌊(W + gap) ÷ (220 + gap)⌋</b>.</p><p>Ширина 960, gap 16: 976 ÷ 236 = 4.1 → 4 столбца.</p>', check: { q: 'Ширина 700, minmax(220px, 1fr), gap 16. Сколько столбцов?', options: ['4', '2', '5', '3'], correct: 3, why: ['Для четырёх нужно 928 px.', 'Три тоже поместятся.', 'Для пяти нужно больше 1100 px.', '716 ÷ 236 = 3.03.'] } },
        { h: 'Когда ячейку распирает', html: '<p><code>1fr</code> не станет уже своего содержимого: длинная таблица распирает столбец, и страница едет вбок. Лечение — <code>minmax(0, 1fr)</code> и прокрутка внутри ячейки.</p><p>Flexbox раскладывает в один ряд, Grid — в двух направлениях. Их часто вкладывают друг в друга.</p>', check: { q: 'График распёр столбец 1fr. Что написать?', options: ['minmax(0, 1fr)', '2fr', 'float: left', '100fr'], correct: 0, why: ['Столбцу разрешили сжаться.', 'Доля больше, причина та же.', 'В сетке он не действует.', 'Минимум содержимого остаётся.'] } }
      ],
      mentor: { explain: 'Flexbox — бусы на нитке: одна линия. Grid — шахматная доска: у каждой фигуры есть строка и столбец. grid-template-areas — это рисунок доски буквами.', exercise: 'Нарисуйте словами области для страницы новостей: шапка, статья, боковая колонка, подвал.' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: каркас панели',
      caption: 'Проверка на 1280 и 375 px',
      task: 'Постройте раскладку в <code>style.css</code> по чертежу: шапка сверху, меню слева до низа, подвал справа внизу.',
      code: {
        height: 560, widths: [375, 768, 1280], width: 1280,
        files: [
          { name: 'style.css', start: () => `.app {
  min-height: 100vh;
}

.head { }
.menu { }
.main { }
.foot { }

.cards {
}` },
          { name: 'index.html', ro: true, start: (V) => `<div class="app">
  <header class="head">${V.name}</header>
  <nav class="menu">Машины · Рейсы · Ремонт</nav>
  <main class="main">
    <section class="cards">
      <article>В пути<b>18</b></article>
      <article>На ремонте<b>3</b></article>
      <article>Свободны<b>7</b></article>
      <article>Просрочен ТО<b>2</b></article>
    </section>
    <div class="table"><table><tr><td>AB-101</td><td>Рейс в областной центр и обратно с остановкой на складе</td><td>18:40</td></tr></table></div>
  </main>
  <footer class="foot">Обновлено 2 минуты назад</footer>
</div>` }
        ],
        base: 'body{background:#eef0f6}.head{background:#16264d;color:#fff;padding:18px 20px;font-weight:700}.menu{background:#dfe3f3;padding:18px 20px}.main{padding:20px}.foot{background:#fff;padding:14px 20px}.cards article{background:#fff;border-radius:14px;padding:16px}.cards b{display:block;font-size:30px}.table{margin-top:16px;overflow:auto;background:#fff;border-radius:14px}td{padding:12px 16px;white-space:nowrap}',
        tests: [
          { id: 'col', t: (V) => `Компьютер: меню ${V.menu} px слева, остальное — содержимому`, w: 1280, hint: (V) => `.app { display: grid; grid-template-columns: ${V.menu}px minmax(0, 1fr); }`, run: async (V, t) => { const m = t.box('.menu'); const c = t.box('.main'); if (Math.round(m.width) !== V.menu) return `Ширина меню ${Math.round(m.width)} px`; return (Math.round(c.left) >= V.menu && Math.abs(c.right - innerWidth) <= 1) || 'Содержимое не занимает место справа от меню'; } },
          { id: 'head', t: 'Шапка на всю ширину сверху', w: 1280, hint: 'Первая строка областей: "head head", а у .head — grid-area: head.', run: async (V, t) => { const h = t.box('.head'); return (Math.round(h.width) === innerWidth && h.top === 0 && t.box('.menu').top >= h.bottom - 1 && t.box('.main').top < h.bottom + 40) || `Шапка ${Math.round(h.width)} px из ${innerWidth}`; } },
          { id: 'low', t: 'Меню тянется до низа, подвал справа от него', w: 1280, hint: '"menu main" и "menu foot": слово menu в двух строках. Подвалу — grid-area: foot.', run: async (V, t) => { const m = t.box('.menu'); const f = t.box('.foot'); if (Math.abs(f.left - m.right) > 30) return 'Подвал не справа от меню'; return Math.abs(m.bottom - f.bottom) <= 1 || 'Меню короче страницы'; } },
          { id: 'foot', t: 'Подвал прижат к низу экрана', w: 1280, hint: 'grid-template-rows: auto 1fr auto — середина забирает всё лишнее.', run: async (V, t) => { const f = t.box('.foot'); if (f.bottom < innerHeight - 1) return `Под подвалом ${Math.round(innerHeight - f.bottom)} px пустоты`; return f.height < 90 || `Подвал растянулся до ${Math.round(f.height)} px`; } },
          { id: 'cards', t: (V) => `Карточки сами считают столбцы: не уже ${V.min} px, промежуток ${V.gap}`, w: 1280, hint: (V) => `.cards { display: grid; gap: ${V.gap}px; grid-template-columns: repeat(auto-fit, minmax(${V.min}px, 1fr)); }`, run: async (V, t) => { const W = t.box('.cards').width; const n = Math.min(4, Math.floor((W + V.gap) / (V.min + V.gap))); const a = t.$$('.cards article').map((e) => t.box(e)); const got = new Set(a.map((b) => Math.round(b.left))).size; if (getComputedStyle(t.$('.cards')).columnGap !== V.gap + 'px') return 'Промежуток ' + getComputedStyle(t.$('.cards')).columnGap; return got === n || `Столбцов ${got}, а помещается ${n}`; } },
          { id: 'mob', t: 'Телефон: один столбец по порядку, без прокрутки вбок', w: 375, hint: 'Базовые стили — один столбец. Чертёж с меню — внутри @media (min-width: 800px).', run: async (V, t) => { if (document.documentElement.scrollWidth > innerWidth) return `Страница ${document.documentElement.scrollWidth} px`; const y = ['.head', '.menu', '.main', '.foot'].map((s) => t.box(s)); for (let i = 1; i < 4; i++) if (y[i].top < y[i - 1].bottom - 1) return 'Блоки стоят рядом, а не друг под другом'; return y.every((b) => Math.round(b.width) === innerWidth) || 'Не все блоки на всю ширину'; } },
          { id: 'mc', t: 'Карточки на телефоне не уже нормы и не вылезают', w: 375, hint: 'Это сделает тот же minmax с auto-fit: отдельного правила не нужно.', run: async (V, t) => { if (getComputedStyle(t.$('.cards')).display !== 'grid') return '.cards ещё не grid'; const b = t.$$('.cards article').map((e) => t.box(e)); const w = Math.min(...b.map((x) => x.width)); return (w >= V.min - 1 && Math.max(...b.map((x) => x.right)) <= innerWidth) || `Самая узкая ${Math.round(w)} px`; } }
        ],
        solution: (V) => ({ 'style.css': `.app {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto auto 1fr auto;
  grid-template-areas:
    "head"
    "menu"
    "main"
    "foot";
}

.head { grid-area: head; }
.menu { grid-area: menu; }
.main { grid-area: main; }
.foot { grid-area: foot; }

.cards {
  display: grid;
  gap: ${V.gap}px;
  grid-template-columns: repeat(auto-fit, minmax(${V.min}px, 1fr));
}

@media (min-width: 800px) {
  .app {
    grid-template-columns: ${V.menu}px minmax(0, 1fr);
    grid-template-rows: auto 1fr auto;
    grid-template-areas:
      "head head"
      "menu main"
      "menu foot";
  }
}` }),
        variants: [{ name: 'Автопарк «Восток»', menu: 240, min: 220, gap: 16 }, { name: 'Такси «Круг»', menu: 260, min: 260, gap: 20 }, { name: 'Доставка 24', menu: 200, min: 300, gap: 24 }],
        questions: (V) => [
          { kind: 'calc', title: 'Сколько стоит 1fr', cfg: { q: `Экран 1280, столбцы ${V.menu}px 1fr, gap 0. Ширина второго столбца?`, unit: 'px', answer: 1280 - V.menu, tol: 0, hint: 'всё, что осталось', solution: `1280 − ${V.menu} = ${1280 - V.menu} px.` } },
          { kind: 'calc', title: 'Число столбцов', cfg: { q: `Место под карточки ${3 * V.min + 2 * V.gap + 40} px, minmax(${V.min}px, 1fr), gap ${V.gap}. Сколько столбцов поместится?`, unit: '', answer: 3, tol: 0, hint: '(ширина + gap) ÷ (минимум + gap), округлить вниз', solution: `(${3 * V.min + 2 * V.gap + 40} + ${V.gap}) ÷ ${V.min + V.gap} ≈ ${((3 * V.min + 3 * V.gap + 40) / (V.min + V.gap)).toFixed(2)} → 3.` } }
        ],
        after: () => 'Каркас описан пятью строками. Чтобы переставить блоки, меняют рисунок областей.'
      },
      mentor: { hints: ['Нарисуйте чертёж словами в три строки.', 'Кто забирает лишнюю высоту?', 'Для телефона чертёж в один столбец.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: области сетки',
      caption: 'Строки и столбцы панели',
      lead: 'Покажите область по описанию.',
      scene: {
        title: 'grid-template-areas в объёме', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web13_head', name: 'head', desc: 'Занимает оба столбца: "head head"', at: [0, 1.62, 0], size: [2.5, 0.28, 0.08], c: '#1e3a8a', t: 'head  head' },
            { id: 'web13_menu', name: 'menu', desc: 'Повторено в двух строках, поэтому тянется вниз', at: [-0.98, 0.86, 0], size: [0.54, 1.16, 0.08], c: '#7c3aed', t: 'menu', s: '240px' },
            { id: 'web13_main', name: 'main', desc: 'Строка 1fr забирает свободную высоту', at: [0.29, 1.02, 0], size: [1.92, 0.84, 0.08], c: '#0e7490', t: 'main 1fr' },
            { id: 'web13_foot', name: 'foot', desc: 'Вторая строка второго столбца', at: [0.29, 0.42, 0], size: [1.92, 0.28, 0.08], c: '#475569', t: 'foot' },
            { id: 'web13_cards', name: 'cards', desc: 'Вложенная сетка auto-fit', at: [0.29, 0.78, 0.25], size: [1.7, 0.26, 0.06], c: '#c2410c', t: 'auto-fit · minmax(220px, 1fr)' }
          ]
        },
        steps: [
          { t: 'Шапка', d: 'Имя повторено дважды в строке — область растянулась на два столбца.', hl: ['web13_head'] },
          { t: 'Меню', d: 'Имя повторено в двух строках — область растянулась вниз.', hl: ['web13_menu'] },
          { t: 'Главное', d: '1fr и по ширине, и по высоте.', hl: ['web13_main'] },
          { t: 'Подвал', d: 'Строка auto: высота по содержимому.', hl: ['web13_foot'] },
          { t: 'Сетка в сетке', d: 'Карточки внутри main считают столбцы сами.', hl: ['web13_cards'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Какая область забирает лишнюю высоту?', part: 'web13_main', explain: 'Её строка задана как 1fr.', why: 'Ищите 1fr, а не auto.', options: [{ id: 'web13_foot', name: 'foot' }, { id: 'web13_main', name: 'main' }, { id: 'web13_head', name: 'head' }] },
        { t: 'Чьё имя повторяется в двух строках чертежа?', part: 'web13_menu', explain: '"menu main" и "menu foot".', why: 'Эта область высокая.', options: [{ id: 'web13_cards', name: 'cards' }, { id: 'web13_head', name: 'head' }, { id: 'web13_menu', name: 'menu' }] },
        { t: 'Где столбцы считает сам браузер?', part: 'web13_cards', explain: 'repeat(auto-fit, minmax(…)).', why: 'Ищите вложенную сетку.', options: [{ id: 'web13_cards', name: 'cards' }, { id: 'web13_main', name: 'main' }, { id: 'web13_menu', name: 'menu' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: Grid или Flexbox',
      brief: 'Выберите инструмент и посчитайте столбцы.',
      parts: [
        { kind: 'match', title: 'Инструмент', cfg: { prompt: 'Что подойдёт лучше?', pairs: [['Каркас страницы со строками и столбцами', 'Grid с областями'], ['Кнопки в один ряд', 'Flexbox'], ['Галерея с равными ячейками', 'Grid с auto-fit'], ['Один элемент точно по центру', 'place-items: center'], ['Текст обтекает фото', 'float']], explain: 'float не устарел совсем: обтекание — его настоящая работа.' } },
        { kind: 'calc', title: 'Доли', cfg: { q: 'Ширина 1160, столбцы 1fr 2fr 1fr, gap 40. Ширина среднего столбца?', unit: 'px', answer: 540, tol: 0, hint: '(1160 − 80) ÷ 4 × 2', solution: '1080 ÷ 4 = 270; 270 × 2 = 540 px.' } }
      ]
    },
    {
      type: 'practice',
      title: 'Практика: объяснение каркаса',
      task: '<p>Объясните коллеге каркас панели №194:</p><ol><li>Почему выбран Grid, а не float.</li><li>Чертёж областей для компьютера и для телефона.</li><li>Расчёт ширины содержимого на 1280 px.</li><li>Сколько карточек встанет в ряд.</li><li>Что делать, если таблица распирает страницу.</li></ol>',
      data: [['Экран', '1280 px'], ['Меню', '240 px'], ['Поля содержимого', 'по 20 px'], ['Карточка / промежуток', '220 / 16 px']],
      criteria: [
        { text: 'Нужны и строки, и столбцы', keys: ['строк', 'столб|колон'], need: 1 },
        { text: '"head head", "menu main", "menu foot"; телефон — один столбец', keys: ['menu', 'main', 'один стол|одну колон|одном стол|одна колон|в столбик|друг под друг'], need: 1 },
        { text: '1280 − 240 − 40 = 1000 px', keys: ['1000|1040'], need: 1 },
        { text: '(1000 + 16) ÷ 236 = 4.3 → 4 карточки', keys: ['4 карт|4 стол|четыре|→ 4|= 4|4.3|4,3'], need: 1 },
        { text: 'minmax(0, 1fr) и прокрутка внутри', keys: ['minmax(0|minmax', 'прокрут|overflow|сжа'], need: 1 }
      ],
      rubric: { expected: 'области, 1000 px, 4 карточки, minmax(0, 1fr)', must_not: 'float для каркаса' },
      hints: ['Вычтите меню и два поля.', 'Прибавьте gap к ширине и разделите.', 'Чего 1fr не делает без minmax?'],
      min_words: 45,
      placeholder: '1. Почему Grid: …\n2. Чертёж: …\n3. Ширина: …\n4. Карточки: …\n5. Таблица: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'Что такое 1fr?', options: ['1 пиксель', 'Доля свободного места', '1 % экрана', 'Один кадр анимации'], correct: 1, why: ['Пиксель пишут px.', 'Сначала вычитают фиксированное и gap.', 'Проценты считают от всей ширины.', 'К анимации не относится.'] },
        { q: 'Как прижать подвал к низу?', options: ['margin-top: 700px', 'Много <br>', 'position: absolute у всех', 'Строки auto 1fr auto и min-height: 100vh'], correct: 3, why: ['Сломается на другом экране.', 'Пустые строки — не раскладка.', 'Блоки налезут друг на друга.', 'Середина забирает лишнее.'] },
        { q: 'Чем auto-fit удобен?', options: ['Сам считает столбцы без медиазапросов', 'Сжимает картинки', 'Меняет цвет', 'Работает только на телефоне'], correct: 0, why: ['Столбцов столько, сколько поместится.', 'К файлам не относится.', 'Это про раскладку.', 'Работает на любой ширине.'] },
        { q: 'В чертеже область menu получилась буквой «Г». Что будет?', options: ['Красивая форма', 'Меню исчезнет навсегда', 'Чертёж неверный: область должна быть прямоугольной', 'Всё нормально'], correct: 2, why: ['Такие формы не поддерживаются.', 'Не работает весь рисунок областей.', 'Браузер отбросит правило целиком.', 'Правило не применится.'] },
        { q: 'Можно ли Flexbox внутри Grid?', options: ['Нет, конфликт', 'Да, это обычная практика', 'Только в Firefox', 'Только один раз на странице'], correct: 1, why: ['Они не мешают друг другу.', 'Каркас — Grid, ряд кнопок — Flexbox.', 'Работает везде.', 'Сколько угодно.'] }
      ],
      predict_reveal: 'Grid управляет строками и столбцами сразу. Поэтому меню тянется до низа, а подвал не залезает на график.',
      repeat: [{ t: 'Области — шаг 2', block: 'theory' }, { t: 'Каркас панели', block: 'lab' }]
    }
  ]
});
