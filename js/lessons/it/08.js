/*
 * IT · Урок 8. Flexbox: шапка
 */
AMKLessonV2.define({
  spec: 'it',
  num: 8,
  title: 'Flexbox: шапка сайта, которая не разваливается',
  level: 'Базовый',
  minutes: 45,
  goal: 'Научиться раскладывать элементы в ряд: две оси, свободное место, перенос и сжатие.',
  sources: ['W3C CSS Flexible Box Layout', 'MDN: justify-content, align-items, flex-wrap, gap', 'WCAG 2.2, критерий 1.4.10: страница без горизонтальной прокрутки при 320 px'],
  blocks: [
    {
      type: 'intro',
      title: 'Меню улетело под логотип',
      case: { who: 'Заказ №153', where: 'Сайт автошколы, шапка', text: '«Логотип слева, меню справа — просили же просто. А у меня меню под логотипом, кнопка выше текста, а на телефоне всё уезжает вбок».', data: [['Элементы', 'логотип, 4 ссылки, кнопка'], ['Сделано через', 'float и пробелы'], ['На 375 px', 'горизонтальная прокрутка'], ['Срок', 'сегодня']] },
      goal: 'Вы соберёте шапку, которая держится на любой ширине.',
      outcomes: ['различать главную и поперечную ось;', 'распределять свободное место;', 'включать перенос;', 'запрещать сжатие логотипу.'],
      predict: { q: 'Что проще всего поставит логотип слева, а меню справа?', options: ['20 пробелов', 'display: flex и space-between', 'margin-left: 743px', 'Таблица'] }
    },
    {
      type: 'mission',
      title: 'Собрать шапку',
      role: 'Верстальщик',
      task: 'Разложите элементы через Flexbox. Проверьте ширину 1280, 768 и 375 px.',
      deliverable: 'Стили шапки, которые проходят проверку на трёх экранах.',
      tools: ['Редактор кода', 'Кнопки ширины экрана', 'F12 → значок flex у элемента'],
      safety: ['Не прячу меню без замены: ссылки должны остаться доступны.', 'Проверяю узкий экран, а не только свой.', 'Не меняю порядок так, чтобы Tab прыгал.', 'Не задаю высоту шапки жёстко: текст может стать крупнее.']
    },
    {
      type: 'theory',
      title: 'Две оси',
      steps: [
        { h: 'Контейнер и дети', html: '<p><code>display: flex</code> ставят <b>родителю</b>. Его прямые дети встают в ряд.</p><pre>.header { display: flex; }</pre><p>Внуки не участвуют: чтобы ссылки меню встали в ряд, меню тоже делают flex-контейнером.</p>', check: { q: 'Меню внутри шапки, ссылки внутри меню. Шапка — flex. Почему ссылки в столбик?', options: ['Меню само должно быть flex', 'Нужен float', 'Мало ссылок', 'Flex сломан'], correct: 0, why: ['Flex действует только на прямых детей.', 'Он больше не нужен.', 'Число ссылок ни при чём.', 'Он работает как задумано.'] } },
        { h: 'justify и align', html: '<ul><li><code>justify-content</code> — вдоль <b>главной</b> оси (в строке — по горизонтали);</li><li><code>align-items</code> — поперёк (в строке — по вертикали).</li></ul><p>При <code>flex-direction: column</code> оси меняются местами, и <code>justify-content</code> двигает уже по вертикали.</p>', check: { q: 'flex-direction: column. Какое свойство поставит детей по центру по горизонтали?', options: ['justify-content', 'text-indent', 'align-items', 'flex-wrap'], correct: 2, why: ['Теперь оно работает по вертикали.', 'Это отступ первой строки.', 'Поперечная ось стала горизонтальной.', 'Это перенос строк.'] } },
        { h: 'Свободное место', html: '<p>Экран 1280, поля по 32, содержимое 200 + 420 + 140 = 760. Свободно: 1280 − 64 − 760 = <b>456 px</b>.</p><ul><li><code>space-between</code> — делит между элементами: два промежутка по 228;</li><li><code>margin-left: auto</code> у элемента — забирает всё место перед собой.</li></ul>', check: { q: 'Три элемента, свободно 300 px, space-between. Сколько между соседями?', options: ['100 px', '300 px', '75 px', '150 px'], correct: 3, why: ['Делили на число элементов.', 'Промежутков два.', 'Так было бы у space-around по краям.', 'Два промежутка: 300 ÷ 2.'] } },
        { h: 'Когда места мало', html: '<p>Сначала элементы <b>сжимаются</b> (<code>flex-shrink: 1</code>), потом вылезают. Помогают:</p><ul><li><code>flex-wrap: wrap</code> — перенос на новую строку;</li><li><code>flex-shrink: 0</code> — логотип не сжимать;</li><li><code>gap: 12px 24px</code> — промежуток между строками и столбцами.</li></ul>', check: { q: 'Логотип-картинка сплющился на планшете. Что поставить ему?', options: ['flex-wrap: wrap', 'flex-shrink: 0', 'gap: 0', 'align-items: end'], correct: 1, why: ['Это свойство контейнера, а не логотипа.', 'Логотип сохранит ширину.', 'Промежутки ни при чём.', 'Это выравнивание по вертикали.'] } }
      ],
      mentor: { explain: 'Flex-контейнер — полка, дети — книги. justify-content решает, как книги разъедутся вдоль полки, align-items — по верху, по низу или по центру. Перенос — вторая полка, когда первая полна.', exercise: 'Нарисуйте карточку «фото слева, текст справа» и подпишите обе оси.' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: шапка автошколы',
      caption: 'Проверка идёт на 1280 и на 375 px',
      task: 'Допишите <code>style.css</code>. Переключайте ширину экрана над страницей.',
      code: {
        height: 330, widths: [375, 768, 1280], width: 1280,
        files: [
          { name: 'style.css', start: () => `.header {
  padding: 0 0;
  background: #ffffff;
}

.logo {
  width: 170px;
}

.menu {
}

.cta {
}` },
          { name: 'index.html', ro: true, start: (V) => `<header class="header">
  <a class="logo" href="#">🚗 ${V.logo}</a>
  <nav class="menu">
    ${V.menu.map((m) => `<a href="#">${m}</a>`).join('\n    ')}
  </nav>
  <button class="cta" type="button">Записаться</button>
</header>` }
        ],
        base: 'body{background:#eef0f6}a{color:#16181d;text-decoration:none}.logo{font-weight:800;font-size:20px;background:#e0e7ff;padding:10px 12px;border-radius:10px;white-space:nowrap}.menu a{padding:10px 4px}.cta{font:600 16px/24px system-ui;border:0;border-radius:12px;background:#4f46e5;color:#fff;padding:14px 22px}',
        tests: [
          { id: 'row', t: 'На 1280 px логотип, меню и кнопка в одном ряду', w: 1280, hint: '.header { display: flex; }', run: async (V, t) => { const y = ['.logo', '.menu', '.cta'].map((s) => t.box(s)); const mid = y.map((b) => b.top + b.height / 2); const ok = y[0].right <= y[1].left + 1 && y[1].right <= y[2].left + 1 && Math.max(...mid) - Math.min(...mid) < 30; return ok || 'Элементы стоят друг под другом'; } },
          { id: 'al', t: 'Все три выровнены по центру по вертикали', w: 1280, hint: 'align-items: center у .header', run: async (V, t) => { const m = ['.logo', '.menu', '.cta'].map((s) => { const b = t.box(s); return b.top + b.height / 2; }); const d = Math.max(...m) - Math.min(...m); return d <= 1.5 || `Середины расходятся на ${Math.round(d)} px`; } },
          { id: 'ed', t: (V) => `Поля шапки по ${V.pad} px: логотип у левого поля, кнопка у правого`, w: 1280, hint: (V) => `padding: 16px ${V.pad}px и justify-content: space-between`, run: async (V, t) => { const l = Math.round(t.box('.logo').left); const r = Math.round(innerWidth - t.box('.cta').right); return (l === V.pad && r === V.pad) || `Слева ${l} px, справа ${r} px`; } },
          { id: 'mn', t: (V) => `Ссылки меню в ряд, между ними ${V.gap} px`, w: 1280, hint: (V) => `.menu тоже контейнер: display: flex; gap: ${V.gap}px`, run: async (V, t) => { const a = t.$$('.menu a').map((e) => t.box(e)); if (a[1].top > a[0].top + 2) return 'Ссылки в столбик'; for (let i = 1; i < a.length; i++) { const g = Math.round(a[i].left - a[i - 1].right); if (g !== V.gap) return `Между ссылками ${g} px`; } return true; } },
          { id: 'mob', t: 'На 375 px нет горизонтальной прокрутки, все ссылки видны', w: 375, hint: 'Разрешите перенос: flex-wrap: wrap — и шапке, и меню.', run: async (V, t) => { const w = document.documentElement.scrollWidth; if (w > innerWidth) return `Страница шириной ${w} px на экране ${innerWidth}`; const out = t.$$('.menu a, .cta').filter((e) => { const b = t.box(e); return b.width < 5 || b.right > innerWidth + 1 || b.left < -1; }); return !out.length || `Не поместилось: ${out.map((e) => e.textContent).join(', ')}`; } },
          { id: 'sh', t: 'Логотип не сжимается: 170 px на любом экране', w: 375, hint: 'flex-shrink: 0 у .logo', run: async (V, t) => { if (t.css('.logo', 'flex-shrink') !== '0') return 'Логотипу разрешено сжиматься: flex-shrink сейчас ' + t.css('.logo', 'flex-shrink'); const w = Math.round(t.box('.logo').width); return w === 170 || `Ширина ${w} px`; } }
        ],
        solution: (V) => ({ 'style.css': `.header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px 24px;
  padding: 16px ${V.pad}px;
  background: #ffffff;
}

.logo {
  width: 170px;
  flex-shrink: 0;
}

.menu {
  display: flex;
  flex-wrap: wrap;
  gap: 4px ${V.gap}px;
}` }),
        variants: [{ pad: 32, gap: 24, logo: 'АвтоСтарт', menu: ['Курсы', 'Цены', 'Отзывы', 'Контакты'] }, { pad: 40, gap: 16, logo: 'Водитель', menu: ['Категории', 'Инструкторы', 'Цены', 'Адрес'] }, { pad: 24, gap: 32, logo: 'ПДД-клуб', menu: ['Билеты', 'Курсы', 'Экзамен', 'Блог'] }],
        questions: (V) => [
          { kind: 'calc', title: 'Свободное место', cfg: { q: `Экран 1280, поля по ${V.pad}, содержимое вместе 800 px. Сколько достанется каждому из двух промежутков при space-between?`, unit: 'px', answer: (1280 - 2 * V.pad - 800) / 2, tol: 0.5, hint: '(1280 − поля − содержимое) ÷ 2', solution: `(1280 − ${2 * V.pad} − 800) ÷ 2 = ${(1280 - 2 * V.pad - 800) / 2} px.` } },
          { kind: 'quiz', title: 'Другая раскладка', cfg: { q: 'Нужно: логотип и меню рядом слева, только кнопка справа. Что проще?', options: ['.menu { margin-left: 500px }', 'Поменять порядок в HTML', '.cta { margin-left: auto }', '.logo { float: left }'], correct: 2, why: ['Сломается на другой ширине.', 'Порядок уже верный.', 'Кнопка заберёт всё свободное место перед собой.', 'Во flex-контейнере float не действует.'] } }
        ],
        after: () => 'Шапка держится от 375 до 1280 px без единого «волшебного» числа.'
      },
      mentor: { hints: ['Кому ставить display: flex — родителю или детям?', 'У какого контейнера лежат ссылки?', 'Переключитесь на 375 и посмотрите, что вылезло.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: оси Flexbox',
      caption: 'Главная и поперечная ось',
      lead: 'Покажите, что за что отвечает.',
      scene: {
        title: 'Шапка и её оси', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web8_box', name: 'Контейнер .header', desc: 'display: flex ставят ему', at: [0, 1.1, -0.2], size: [2.9, 0.72, 0.05], shape: 'frame', th: 0.09, c: '#475569', t: '.header' },
            { id: 'web8_logo', name: 'Логотип', desc: 'flex-shrink: 0 — не сжимать', at: [-1.02, 1.1, 0.1], size: [0.6, 0.36, 0.1], c: '#1d4ed8', t: 'логотип' },
            { id: 'web8_menu', name: 'Меню', desc: 'Само тоже flex-контейнер', at: [0, 1.1, 0.1], size: [0.85, 0.36, 0.1], c: '#7c3aed', t: 'меню' },
            { id: 'web8_btn', name: 'Кнопка', desc: 'margin-left: auto прижмёт её вправо', at: [1.05, 1.1, 0.1], size: [0.55, 0.36, 0.1], c: '#c2410c', t: 'кнопка' },
            { id: 'web8_main', name: 'Главная ось', desc: 'По ней работает justify-content', at: [0, 0.52, 0.1], size: [2.7, 0.14, 0.05], c: '#22d3ee', t: 'justify-content →' },
            { id: 'web8_cross', name: 'Поперечная ось', desc: 'По ней работает align-items', at: [-1.62, 1.1, 0.1], size: [0.14, 1.0, 0.05], c: '#f472b6' }
          ]
        },
        steps: [
          { t: 'Контейнер', d: 'Свойство display: flex получает родитель.', hl: ['web8_box'] },
          { t: 'Дети', d: 'В ряд встают только прямые дети.', hl: ['web8_logo', 'web8_menu', 'web8_btn'] },
          { t: 'Главная ось', d: 'justify-content делит свободное место вдоль неё.', hl: ['web8_main'] },
          { t: 'Поперечная ось', d: 'align-items ставит детей по центру, верху или низу.', hl: ['web8_cross'] },
          { t: 'Прижать вправо', d: 'margin-left: auto забирает всё место перед кнопкой.', hl: ['web8_btn'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Кому написать display: flex?', part: 'web8_box', explain: 'Раскладкой управляет родитель.', why: 'Нужен тот, внутри кого лежат остальные.', options: [{ id: 'web8_logo', name: 'Логотип' }, { id: 'web8_menu', name: 'Меню' }, { id: 'web8_box', name: 'Контейнер .header' }] },
        { t: 'Вдоль чего работает align-items?', part: 'web8_cross', explain: 'Он двигает детей поперёк ряда.', why: 'Ищите вертикальную полосу.', options: [{ id: 'web8_cross', name: 'Поперечная ось' }, { id: 'web8_main', name: 'Главная ось' }, { id: 'web8_btn', name: 'Кнопка' }] },
        { t: 'Кто не должен сжиматься на узком экране?', part: 'web8_logo', explain: 'Ему ставят flex-shrink: 0.', why: 'Картинка с названием сплющится.', options: [{ id: 'web8_menu', name: 'Меню' }, { id: 'web8_logo', name: 'Логотип' }, { id: 'web8_main', name: 'Главная ось' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: быстрый выбор',
      brief: 'Подберите свойство к задаче.',
      kind: 'match',
      cfg: {
        prompt: 'Соедините задачу и решение:',
        pairs: [['Окно точно по центру экрана', 'justify-content: center и align-items: center'], ['Последний элемент — к правому краю', 'margin-left: auto'], ['Метки переносятся на новую строку', 'flex-wrap: wrap'], ['Поле поиска занимает всё свободное место', 'flex: 1'], ['Одинаковые промежутки без лишних полей по краям', 'gap']],
        explain: 'Пять приёмов закрывают почти все раскладки в один ряд.'
      }
    },
    {
      type: 'practice',
      title: 'Практика: разбор шапки',
      task: '<p>Объясните решение заказчику №153 и коллеге:</p><ol><li>Почему меню уезжало под логотип.</li><li>Какие свойства поставлены шапке и зачем.</li><li>Расчёт свободного места на 1280 px.</li><li>Что происходит на 375 px.</li><li>Почему не взяли margin-left: 743px.</li></ol>',
      data: [['Ширина экрана', '1280 px, поля по 32'], ['Логотип / меню / кнопка', '170 / 430 / 140 px'], ['На телефоне', '375 px']],
      criteria: [
        { text: 'Блоки по умолчанию идут друг под другом, контейнер не был flex', keys: ['flex', 'друг под друг|столб|блоч|с новой строки|под логотип'], need: 1 },
        { text: 'space-between и align-items: center с объяснением', keys: ['space-between|justify', 'align-items|центр'], need: 1 },
        { text: '1280 − 64 − 740 = 476, по 238', keys: ['476', '238|740'], need: 1 },
        { text: 'flex-wrap переносит, прокрутки нет', keys: ['wrap|перенос', 'прокрутк|помещ|вбок|строк'], need: 1 },
        { text: 'Жёсткое число сломается на другой ширине', keys: ['743|жёстк|жестк|фиксир', 'друг|любой|шире|уже'], need: 1 }
      ],
      rubric: { expected: 'flex, space-between, center, wrap, свободно 476 px', must_not: 'float или пробелы' },
      hints: ['Сложите ширину трёх элементов и двух полей.', 'Сколько промежутков между тремя элементами?', 'Что будет с 743px на ноутбуке 1366?'],
      min_words: 45,
      placeholder: '1. Причина: …\n2. Свойства: …\n3. Расчёт: …\n4. Телефон: …\n5. Почему без 743px: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'justify-content работает вдоль…', options: ['главной оси', 'всегда вертикали', 'всегда горизонтали', 'рамки'], correct: 0, why: ['Её направление задаёт flex-direction.', 'Только при column.', 'Только при row.', 'К рамке не относится.'] },
        { q: 'Что делает flex: 1 у поля поиска?', options: ['Ширина 1 px', 'Прячет поле', 'Ставит его первым', 'Занимает свободное место'], correct: 3, why: ['Число — это доля, а не пиксели.', 'Поле видно.', 'Порядок задаёт order.', 'Поле растягивается.'] },
        { q: 'Чем gap лучше margin у каждого ребёнка?', options: ['Он толще', 'Нет лишнего отступа по краям и при переносе', 'Он цветной', 'Работает без flex у абзацев'], correct: 1, why: ['Размер одинаков.', 'Промежуток есть только между соседями.', 'Он прозрачный.', 'Ему нужен flex или grid.'] },
        { q: 'Элементы не помещаются, wrap не задан. Что сначала?', options: ['Перенесутся', 'Исчезнут', 'Попробуют сжаться', 'Страница перезагрузится'], correct: 2, why: ['Без wrap переноса нет.', 'Они останутся.', 'flex-shrink по умолчанию равен 1.', 'Такого не бывает.'] },
        { q: 'Порядок поменяли через order. Что проверить?', options: ['Порядок клавиши Tab', 'Цвет', 'Вес картинок', 'Название файла'], correct: 0, why: ['Tab идёт по HTML, а не по виду, и начнёт прыгать.', 'Он не изменился.', 'Они те же.', 'Не связано.'] }
      ],
      predict_reveal: 'display: flex ставит детей в ряд, а space-between отдаёт свободное место между ними. На любой ширине логотип слева, меню справа.',
      repeat: [{ t: 'Две оси — шаг 2', block: 'theory' }, { t: 'Шапка', block: 'lab' }]
    }
  ]
});
