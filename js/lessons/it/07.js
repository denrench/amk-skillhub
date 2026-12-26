/*
 * IT · Урок 7. CSS: селекторы и коробка
 */
AMKLessonV2.define({
  spec: 'it',
  num: 7,
  title: 'CSS: селекторы, отступы и ширина коробки',
  level: 'Базовый',
  minutes: 45,
  goal: 'Научиться оформлять карточку: понимать, какое правило победит и из чего складывается размер.',
  sources: ['W3C CSS Cascade: порядок и специфичность', 'MDN: box-sizing, padding, margin', 'WCAG 2.2, критерий 1.4.3: контраст 4.5:1'],
  blocks: [
    {
      type: 'intro',
      title: 'Карточка шире, чем написано',
      case: { who: 'Заказ №147', where: 'Страница тарифов', text: '«Поставил width: 320px, а карточка занимает 370 и ломает ряд. И цвет заголовка не меняется, хотя я его точно написал».', data: [['width', '320px'], ['padding', '24px'], ['border', '1px'], ['На экране', '370px']] },
      goal: 'Вы научитесь считать коробку и находить правило, которое победило.',
      outcomes: ['считать размер через <code>box-sizing</code>;', 'отличать <code>padding</code> от <code>margin</code>;', 'сравнивать специфичность селекторов;', 'проверять контраст.'],
      predict: { q: 'Откуда взялись лишние 50 пикселей?', options: ['padding и border прибавились к width', 'Ошибка экрана', 'Из-за шрифта', 'Браузер округлил'] }
    },
    {
      type: 'mission',
      title: 'Оформить карточку тарифа',
      role: 'Верстальщик',
      task: 'Напишите стили по макету: ширина, отступы, скругление, цвета и кнопка.',
      deliverable: 'Файл style.css, при котором размеры совпадают с макетом до пикселя.',
      tools: ['Редактор кода', 'F12 → Computed: схема коробки', 'Проверка контраста'],
      safety: ['Не ставлю !important, пока не нашёл, какое правило мешает.', 'Не убираю рамку фокуса без замены.', 'Проверяю контраст текста числом.', 'Меняю по одному свойству и смотрю результат.']
    },
    {
      type: 'theory',
      title: 'Коробка и каскад',
      steps: [
        { h: 'Правило CSS', html: '<pre>.card {            /* селектор: кого */\n  color: #16181d;  /* свойство: значение */\n}</pre><ul><li><code>p</code> — все абзацы;</li><li><code>.card</code> — элементы с классом card;</li><li><code>.card h2</code> — h2 внутри card;</li><li><code>#main</code> — один элемент с id.</li></ul>', check: { q: 'Какой селектор выберет кнопки только внутри .card?', options: ['.card, button', 'button .card', '#card', '.card button'], correct: 3, why: ['Запятая значит «и карточки, и все кнопки».', 'Это карточка внутри кнопки.', 'Решётка ищет id.', 'Пробел значит «внутри».'] } },
        { h: 'Из чего состоит ширина', html: '<p>По умолчанию <code>width</code> — это только содержимое:</p><pre>320 + 2×24 + 2×1 = 370 px</pre><p>С <code>box-sizing: border-box</code> ширина включает отступы и рамку: на экране ровно 320. Поэтому его ставят всем элементам в начале файла.</p>', check: { q: 'width 200, padding 10, border 2, box-sizing: border-box. Ширина на экране?', options: ['224', '200', '212', '176'], correct: 1, why: ['Так было бы без border-box.', 'Отступ и рамка уже внутри.', 'Прибавили только с одной стороны.', 'Это ширина содержимого внутри.'] } },
        { h: 'padding или margin', html: '<ul><li><code>padding</code> — внутри: между текстом и краем, закрашен фоном;</li><li><code>margin</code> — снаружи: между соседями, прозрачный.</li></ul><p>Запись по сторонам: <code>padding: 12px 24px</code> — сверху и снизу 12, по бокам 24. Четыре числа идут по часовой стрелке: верх, право, низ, лево.</p>', check: { q: 'Нужно расстояние между двумя карточками. Что использовать?', options: ['margin или gap', 'padding', 'border', 'color'], correct: 0, why: ['Отступ снаружи карточки.', 'Он внутри, карточка просто станет больше.', 'Это линия.', 'Это цвет текста.'] } },
        { h: 'Кто победит', html: '<p>Если правила спорят, сравнивают вес селектора: <b>id → класс → тег</b>.</p><ul><li><code>h2</code> — 0-0-1;</li><li><code>.title</code> — 0-1-0;</li><li><code>.card h2</code> — 0-1-1;</li><li><code>#main h2</code> — 1-0-1.</li></ul><p>При равном весе побеждает правило, написанное ниже.</p>', check: { q: 'Есть «.card h2 { color: red }», ниже «h2 { color: blue }». Какого цвета h2 в карточке?', options: ['Синий: он ниже', 'Фиолетовый', 'Красный: селектор весомее', 'Чёрный'], correct: 2, why: ['Порядок важен только при равном весе.', 'Цвета не смешиваются.', '0-1-1 больше, чем 0-0-1.', 'Правила есть, значит, одно сработает.'] } }
      ],
      mentor: { explain: 'Элемент — подарок в коробке. Содержимое — сам подарок, padding — бумага внутри, border — картон, margin — расстояние до соседней коробки. Border-box значит: «размер коробки уже с картоном и бумагой».', exercise: 'Посчитайте ширину на экране: width 300, padding 0 16px, border 3px — с border-box и без.' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: стили по макету',
      caption: 'Проверяется то, что получилось на экране, а не текст правил',
      task: 'Исправьте <code>style.css</code> по макету. HTML менять нельзя.',
      code: {
        height: 460, width: 640,
        files: [
          { name: 'style.css', start: () => `.card {
  box-sizing: content-box;
  width: 320px;
  padding: 10px;
  border: 1px solid #d5d7de;
  background: #ffffff;
}

.card h2 {
  color: #b9bdc9;
}

.title {
  color: #16181d;
}

.price {
  font-size: 16px;
}

button {
  padding: 2px;
  background: #a5b4fc;
  color: #ffffff;
}` },
          { name: 'index.html', ro: true, start: () => `<article class="card">
  <h2 class="title">Тариф «Ученик»</h2>
  <p class="price">4 900 ₸ в месяц</p>
  <p>Все уроки и проверка работ.</p>
  <button type="button">Выбрать</button>
</article>` }
        ],
        base: 'body{padding:32px;background:#eef0f6}h2,p{margin:0 0 12px}h2{font-size:24px}button{font:600 16px/24px system-ui;border:0}',
        tests: [
          { id: 'w', t: (V) => `Ширина карточки на экране ${V.w} px вместе с рамкой`, hint: 'Поставьте box-sizing: border-box и width из задания.', run: async (V, t) => { const w = Math.round(t.box('.card').width * 10) / 10; return w === V.w || `Сейчас ${w} px`; } },
          { id: 'p', t: (V) => `Внутренний отступ ${V.p} px со всех сторон`, hint: (V) => `padding: ${V.p}px у .card`, run: async (V, t) => { const s = getComputedStyle(t.$('.card')); const a = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft]; return a.every((x) => x === V.p + 'px') || 'Сейчас: ' + a.join(' '); } },
          { id: 'r', t: (V) => `Скругление ${V.r} px`, hint: (V) => `border-radius: ${V.r}px`, run: async (V, t) => { const r = t.css('.card', 'border-top-left-radius'); return r === V.r + 'px' || 'Сейчас ' + r; } },
          { id: 'h', t: 'Заголовок читается: контраст с фоном от 4.5 : 1', hint: 'Цвет задаёт .card h2: он весомее, чем .title. Исправьте его или усильте .title.', run: async (V, t) => { const c = t.contrast(t.css('.title', 'color'), 'rgb(255,255,255)'); return c >= 4.5 || `Контраст ${c.toFixed(2)} : 1. Правило .title проигрывает более весомому`; } },
          { id: 'pr', t: 'Цена заметнее всего: 28 px или больше и жирная', hint: '.price { font-size: 28px; font-weight: 700; }', run: async (V, t) => { const s = getComputedStyle(t.$('.price')); return (parseFloat(s.fontSize) >= 28 && Number(s.fontWeight) >= 600) || `Сейчас ${s.fontSize}, насыщенность ${s.fontWeight}`; } },
          { id: 'b', t: 'Кнопка удобна пальцу: высота от 44 px', hint: 'Строка 24 px. Добавьте сверху и снизу хотя бы по 10 px.', run: async (V, t) => { const h = Math.round(t.box('button').height); return h >= 44 || `Высота ${h} px`; } },
          { id: 'c', t: 'Текст кнопки читается: контраст от 4.5 : 1', hint: 'Возьмите фон темнее, например #4f46e5.', run: async (V, t) => { const c = t.contrast(t.css('button', 'color'), t.css('button', 'background-color')); return c >= 4.5 || `Контраст ${c.toFixed(2)} : 1`; } }
        ],
        solution: (V) => ({ 'style.css': `.card {
  box-sizing: border-box;
  width: ${V.w}px;
  padding: ${V.p}px;
  border: 1px solid #d5d7de;
  border-radius: ${V.r}px;
  background: #ffffff;
}

.card h2 {
  color: #16181d;
}

.price {
  font-size: 28px;
  font-weight: 700;
}

button {
  padding: 12px 24px;
  border-radius: 12px;
  background: #4f46e5;
  color: #ffffff;
}` }),
        variants: [{ w: 320, p: 24, r: 16 }, { w: 360, p: 32, r: 20 }, { w: 300, p: 16, r: 12 }],
        questions: (V) => [
          { kind: 'calc', title: 'Если забыть border-box', cfg: { q: `width ${V.w}, padding ${V.p}, рамка 1 px, box-sizing по умолчанию. Ширина на экране?`, unit: 'px', answer: V.w + 2 * V.p + 2, tol: 0, hint: 'содержимое + два отступа + две рамки', solution: `${V.w} + 2 × ${V.p} + 2 × 1 = ${V.w + 2 * V.p + 2} px.` } },
          { kind: 'order', title: 'Вес селекторов', cfg: { prompt: 'Расставьте от самого весомого к самому лёгкому:', items: ['#main h2', '.card .title', '.card h2', 'h2'], why: ['Есть id: 1-0-1.', 'Два класса: 0-2-0.', 'Класс и тег: 0-1-1.', 'Только тег: 0-0-1.'], explain: 'Сначала сравнивают id, потом классы, потом теги.' } }
        ],
        after: () => 'Размер совпал с макетом до пикселя. Такую карточку можно ставить в ряд.'
      },
      mentor: { hints: ['Посмотрите, что показывает проверка ширины.', 'Почему .title не сработал?', 'Начните с карточки, потом текст, потом кнопка.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: слои коробки',
      caption: 'margin → border → padding → содержимое',
      lead: 'Покажите нужный слой.',
      scene: {
        title: 'Коробка CSS в разрезе', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web7_mar', name: 'margin', desc: 'Снаружи, прозрачный. Расстояние до соседа.', at: [0, 1.0, -0.45], size: [2.5, 1.62, 0.05], shape: 'frame', th: 0.17, c: '#b45309', t: 'margin' },
            { id: 'web7_bor', name: 'border', desc: 'Рамка: тоже занимает место', at: [0, 1.0, -0.2], size: [2.1, 1.24, 0.07], shape: 'frame', th: 0.09, c: '#fbbf24', t: 'border' },
            { id: 'web7_pad', name: 'padding', desc: 'Внутри рамки, закрашен фоном', at: [0, 1.0, 0.05], size: [1.9, 1.04, 0.06], shape: 'frame', th: 0.19, c: '#15803d', t: 'padding 24' },
            { id: 'web7_con', name: 'содержимое', desc: 'Текст и картинки', at: [0, 1.0, 0.3], size: [1.46, 0.6, 0.07], c: '#1d4ed8', t: 'содержимое', s: '270 px' }
          ]
        },
        steps: [
          { t: 'Содержимое', d: 'По умолчанию width относится только к нему.', hl: ['web7_con'] },
          { t: 'padding', d: 'Воздух между текстом и рамкой.', hl: ['web7_pad'] },
          { t: 'border', d: 'Рамка в 1 px добавляет 2 px ширины.', hl: ['web7_bor'] },
          { t: 'border-box', d: 'Ширина считается по рамке: три слоя вместе дают 320.', hl: ['web7_con', 'web7_pad', 'web7_bor'] },
          { t: 'margin', d: 'Он снаружи и в ширину элемента не входит никогда.', hl: ['web7_mar'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Какой слой никогда не входит в ширину элемента?', part: 'web7_mar', explain: 'margin лежит снаружи.', why: 'Ищите внешний слой.', options: [{ id: 'web7_mar', name: 'margin' }, { id: 'web7_pad', name: 'padding' }, { id: 'web7_bor', name: 'border' }] },
        { t: 'Текст прилип к рамке. Какой слой увеличить?', part: 'web7_pad', explain: 'padding отделяет текст от рамки.', why: 'Нужен слой между текстом и рамкой.', options: [{ id: 'web7_con', name: 'Содержимое' }, { id: 'web7_mar', name: 'margin' }, { id: 'web7_pad', name: 'padding' }] },
        { t: 'Что означает width при content-box?', part: 'web7_con', explain: 'Только содержимое, поэтому коробка выходит шире.', why: 'Ищите самый внутренний слой.', options: [{ id: 'web7_bor', name: 'border' }, { id: 'web7_con', name: 'Содержимое' }, { id: 'web7_mar', name: 'margin' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: стиль не работает',
      brief: 'Цвет кнопки написан, но не меняется. Найдите причину с наименьшими затратами.',
      kind: 'diagnosis',
      cfg: {
        brief: 'В style.css написано .btn { background: green }, а кнопка синяя.',
        budget: 15,
        tests: [
          { id: 'st', t: 'F12 → Styles: какие правила у кнопки', min: 2, result: '.btn зачёркнуто, выше стоит #hero .btn { background: blue }', useful: true, required: true },
          { id: 'net', t: 'F12 → Network: загружен ли style.css', min: 2, result: '200, файл свежий', useful: true },
          { id: 'cls', t: 'Проверить имя класса в HTML', min: 2, result: 'class="btn", опечатки нет', useful: true },
          { id: 'imp', t: 'Дописать !important везде', min: 10, result: 'Кнопка зелёная, но сломались другие страницы', useful: false },
          { id: 're', t: 'Переписать файл заново', min: 60, result: 'Причина та же', useful: false }
        ],
        answers: [
          { t: 'Файл не загрузился', ok: false, explain: 'Сеть показала 200.' },
          { t: 'Опечатка в классе', ok: false, explain: 'Имя совпадает.' },
          { t: 'Браузер не знает green', ok: false, explain: 'Это обычное имя цвета.' },
          { t: 'Правило с id весомее', ok: true, explain: '1-1-0 сильнее 0-1-0. Лучше убрать id из селектора, чем писать !important.' }
        ],
        explain: 'Зачёркнутое правило в Styles означает: оно найдено, но проиграло.'
      }
    },
    {
      type: 'practice',
      title: 'Практика: объяснение ошибки',
      task: '<p>Ответьте автору заказа №147:</p><ol><li>Почему карточка 370 px, с расчётом.</li><li>Как исправить одной строкой.</li><li>Почему не меняется цвет заголовка.</li><li>Когда нужен padding, а когда margin.</li><li>Как найти победившее правило.</li></ol>',
      data: [['.card', 'width 320, padding 24, border 1'], ['Правило 1', '.card h2 { color: gray }'], ['Правило 2, ниже', '.title { color: black }'], ['Заголовок', 'серый']],
      criteria: [
        { text: '320 + 48 + 2 = 370', keys: ['370', '48|2×24|2 × 24|24'], need: 1 },
        { text: 'box-sizing: border-box', keys: ['border-box'], need: 1 },
        { text: '.card h2 (0-1-1) весомее .title (0-1-0)', keys: ['специфич|весом|вес |сильнее|весит', '.card h2|класс и тег'], need: 1 },
        { text: 'padding внутри, margin снаружи', keys: ['внутр', 'снаружи|между'], need: 1 },
        { text: 'F12, Styles, зачёркнутое правило', keys: ['f12|инспектор|styles|инструмент', 'зачёркн|зачеркн|styles|правил'], need: 1 }
      ],
      rubric: { expected: 'расчёт 370, border-box, специфичность, padding/margin, инструменты разработчика', must_not: '!important как решение' },
      hints: ['Отступ и рамка есть с двух сторон.', 'Сравните классы и теги в селекторах.', 'Где браузер показывает зачёркнутые правила?'],
      min_words: 45,
      placeholder: '1. Расчёт: …\n2. Исправление: …\n3. Цвет: …\n4. padding и margin: …\n5. Как искать: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'padding: 8px 16px 24px 32px. Чему равен отступ снизу?', options: ['8px', '16px', '24px', '32px'], correct: 2, why: ['Это верх.', 'Это право.', 'Третье число — низ.', 'Это лево.'] },
        { q: 'Два правила равного веса. Какое победит?', options: ['Верхнее', 'Нижнее', 'Никакое', 'Более короткое'], correct: 1, why: ['Оно будет перекрыто.', 'При равном весе важен порядок.', 'Одно сработает обязательно.', 'Длина записи не важна.'] },
        { q: 'Зачем * { box-sizing: border-box }?', options: ['Чтобы ширина на экране совпадала с записанной', 'Для ускорения', 'Для красивого шрифта', 'Чтобы убрать рамки'], correct: 0, why: ['Отступы и рамка входят в width.', 'Скорость та же.', 'На шрифт не влияет.', 'Рамки останутся.'] },
        { q: 'Чем плох !important?', options: ['Не работает', 'Замедляет сеть', 'Его не видит браузер', 'Перебить его можно только ещё одним !important'], correct: 3, why: ['Работает, и слишком сильно.', 'Сеть ни при чём.', 'Браузер его понимает.', 'Стили становятся неуправляемыми.'] },
        { q: 'Убрали outline у кнопки «для красоты». Кто пострадал?', options: ['Никто', 'Владельцы мышей', 'Те, кто работает с клавиатуры', 'Поисковик'], correct: 2, why: ['Пострадали конкретные люди.', 'Им рамка не нужна.', 'Они не видят, где находятся.', 'Он рамку не оценивает.'] }
      ],
      predict_reveal: '24 + 24 + 1 + 1 = 50. По умолчанию width — только содержимое, а отступы и рамка прибавляются сверху.',
      repeat: [{ t: 'Кто победит — шаг 4', block: 'theory' }, { t: 'Стили по макету', block: 'lab' }]
    }
  ]
});
