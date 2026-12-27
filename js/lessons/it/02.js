/*
 * IT · Урок 2. Иконка SVG
 */
AMKLessonV2.define({
  spec: 'it',
  num: 2,
  title: 'Иконка SVG: из Illustrator в живой код',
  level: 'Базовый',
  minutes: 40,
  goal: 'Научиться готовить векторную иконку 24×24, которая меняет размер и цвет вместе с текстом сайта.',
  sources: ['W3C SVG 2: атрибут viewBox, ключевое слово currentColor', 'MDN: элементы path, circle, title', 'WCAG 2.2, критерий 1.1.1: текстовая замена для значимых картинок'],
  blocks: [
    {
      type: 'intro',
      title: 'Иконка обрезана и всегда чёрная',
      case: { who: 'Заказ №108', where: 'Интернет-магазин, тёмная шапка', text: '«Экспортировал корзину из Illustrator. На сайте колёса обрезаны, на тёмном фоне её не видно, а при увеличении она остаётся маленькой».', data: [['Файл', 'cart.svg из Illustrator'], ['Размер', 'зашит: 24 × 24'], ['Цвет', 'зашит: чёрный'], ['Шапка', 'тёмно-синяя']] },
      goal: 'Вы исправите код иконки так, чтобы она работала везде.',
      outcomes: ['читать <code>viewBox</code> и координаты;', 'держать рисунок внутри рабочего поля;', 'управлять цветом через <code>currentColor</code>;', 'описывать иконку для экранного диктора.'],
      predict: { q: 'Почему иконка не меняет цвет вместе с текстом кнопки?', options: ['SVG не умеет цвета', 'Цвет записан внутри файла числом', 'Нужен PNG', 'Мешает тёмный фон'] }
    },
    {
      type: 'mission',
      title: 'Починить корзину',
      role: 'Дизайнер интерфейсов',
      task: 'Исправьте SVG: рабочее поле, толщину линий, цвет, размер и описание.',
      deliverable: 'Файл иконки, который проходит все проверки в трёх размерах.',
      tools: ['Illustrator: артборд 24×24 px', 'Редактор кода', 'Живая страница с тремя размерами'],
      safety: ['Беру чужие иконки только с подходящей лицензией.', 'Не вставляю на сайт SVG из непроверенного источника: внутри может быть скрипт.', 'Храню исходник .ai с живыми контурами.', 'Проверяю иконку на светлом и тёмном фоне.']
    },
    {
      type: 'theory',
      title: 'SVG — это текст',
      steps: [
        { h: 'viewBox — лист бумаги', html: '<p><code>viewBox="0 0 24 24"</code> означает: левый верхний угол — (0, 0), ширина и высота листа — 24. Всё, что нарисовано дальше 24, <b>обрежется</b>.</p><p>В Illustrator это артборд 24×24 px. Линию держат внутри поля: отступ 2 единицы, рисунок от 2 до 22.</p>', check: { q: 'viewBox 0 0 24 24, центр колеса cy = 23, радиус 2. Что будет?', options: ['Колесо видно целиком', 'Иконка увеличится сама', 'Низ колеса обрежется', 'Файл не откроется'], correct: 2, why: ['23 + 2 = 25, это больше 24.', 'Поле само не растёт.', 'Рисунок вышел за нижний край.', 'Откроется, но с дефектом.'] } },
        { h: 'Размер задаёт страница', html: '<p>Если в файле есть <code>viewBox</code>, фигуры масштабируются. Размер лучше задавать в CSS:</p><pre>.icon { width: 24px; height: 24px; }\n.icon--big { width: 48px; height: 48px; }</pre><p>Без <code>viewBox</code> увеличится только пустое поле, а рисунок останется маленьким.</p>', check: { q: 'Что нужно, чтобы одна иконка работала в 16, 24 и 64 px?', options: ['viewBox и размер в CSS', 'Три разных PNG', 'Большой width внутри файла', 'Шрифт побольше'], correct: 0, why: ['Координаты пересчитает браузер.', 'Вектору это не нужно.', 'Он закрепит один размер.', 'К SVG это не относится.'] } },
        { h: 'Цвет от родителя', html: '<p><code>currentColor</code> берёт цвет текста, внутри которого стоит иконка:</p><pre>&lt;path stroke="currentColor" fill="none" … /&gt;</pre><p>Кнопка стала белой — белой стала и иконка. При наведении меняется один цвет, а не два.</p>', check: { q: 'Кнопка color: white. Иконка с stroke="#000". Какого она цвета?', options: ['Белого', 'Прозрачного', 'Серого', 'Чёрного'], correct: 3, why: ['Для этого нужен currentColor.', 'Цвет задан явно.', 'Смешивания не будет.', 'Число в файле важнее цвета текста.'] } },
        { h: 'Что услышит диктор', html: '<ul><li>иконка <b>с подписью рядом</b>: <code>aria-hidden="true"</code>, иначе диктор прочитает лишнее;</li><li>иконка <b>без подписи</b>: <code>role="img"</code> и <code>aria-label="Корзина"</code>.</li></ul><p>После экспорта удаляют мусор Illustrator: комментарии, пустые группы, <code>id</code> вроде <code>Layer_1</code>.</p>', check: { q: 'В шапке только значок корзины, без слова. Что добавить?', options: ['aria-hidden="true"', 'role="img" и aria-label="Корзина"', 'Ничего', 'Чёрный фон'], correct: 1, why: ['Диктор промолчит, и кнопка станет невидимой.', 'Человек услышит «Корзина».', 'Незрячий не поймёт, что это.', 'Фон не поможет диктору.'] } }
      ],
      mentor: { explain: 'PNG — фотография рисунка, SVG — рецепт рисунка. По рецепту можно испечь и кекс, и торт: пропорции одинаковы. viewBox — это форма, в которую всё должно поместиться.', exercise: 'Нарисуйте на клетчатой бумаге 24×24 значок «дом» и запишите координаты углов.' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: исправьте иконку',
      caption: 'Меняйте код — иконка обновляется в трёх местах',
      task: 'Исправьте <code>cart.svg</code>. Справа одна и та же иконка в трёх размерах и цветах.',
      code: {
        height: 360, width: 640,
        files: [{
          name: 'cart.svg',
          start: () => `<svg class="icon" width="24" height="24">
  <path d="M1 2h3l2.6 13h12L21 6H5"
        fill="none" stroke="#000000" stroke-width="1"/>
  <circle cx="8" cy="23" r="2" fill="#000000"/>
  <circle cx="17" cy="23" r="2" fill="#000000"/>
</svg>`
        }],
        base: 'body{display:grid;grid-template-columns:repeat(3,1fr);height:100vh}.cell{display:grid;place-items:center;align-content:center;gap:10px}.cell svg{outline:1px dashed #9aa0a6}.a{color:#16181d}.b{background:#16264d;color:#fff}.c{background:#fff3ec;color:#c2410c}.a svg{width:24px;height:24px}.b svg{width:64px;height:64px}.c svg{width:140px;height:140px}',
        pre: () => `(() => { const s = document.querySelector('svg'); if (!s) return; [['a','24 px'],['b','64 px'],['c','140 px']].forEach(([k,t]) => { const d = document.createElement('div'); d.className = 'cell ' + k; d.append(s.cloneNode(true), t); document.body.append(d); }); s.remove(); })();`,
        tests: [
          { id: 'vb', t: 'Рабочее поле <code>viewBox="0 0 24 24"</code>', hint: 'Добавьте в тег svg атрибут viewBox с четырьмя числами: 0 0 24 24.', run: async (V, t) => { const s = t.$('svg'); if (!s) return 'На странице нет тега svg'; return (s.getAttribute('viewBox') || '').trim().split(/[\s,]+/).join(' ') === '0 0 24 24' || 'viewBox сейчас: ' + (s.getAttribute('viewBox') || 'нет'); } },
          { id: 'in', t: 'Рисунок вместе с линией помещается в поле от 1 до 23', hint: 'Нижняя точка колеса — это cy + r. Поднимите колёса, а начало ручки сдвиньте вправо.', run: async (V, t) => { let x0 = 99, y0 = 99, x1 = -99, y1 = -99; const el = t.$$('.a svg path, .a svg circle, .a svg rect, .a svg line, .a svg polyline'); if (!el.length) return 'Нет ни одной фигуры'; el.forEach((e) => { const b = e.getBBox(); const st = getComputedStyle(e); const w = st.stroke !== 'none' ? parseFloat(st.strokeWidth) / 2 : 0; x0 = Math.min(x0, b.x - w); y0 = Math.min(y0, b.y - w); x1 = Math.max(x1, b.x + b.width + w); y1 = Math.max(y1, b.y + b.height + w); }); const r = (n) => Math.round(n * 10) / 10; return (x0 >= 0.99 && y0 >= 0.99 && x1 <= 23.01 && y1 <= 23.01) || `Рисунок занимает от (${r(x0)}, ${r(y0)}) до (${r(x1)}, ${r(y1)})`; } },
          { id: 'sw', t: (V) => `Толщина линии ${V.sw}, как у остальных иконок набора`, hint: (V) => `Измените stroke-width на ${V.sw}.`, run: async (V, t) => { const p = t.$('.a svg path'); if (!p) return 'Нет линии path'; const w = parseFloat(getComputedStyle(p).strokeWidth); return w === V.sw || `Сейчас ${w}`; } },
          { id: 'cc', t: 'Все части принимают цвет текста', hint: 'Замените числа цвета на currentColor у линии и у обоих колёс.', run: async (V, t) => { const c = getComputedStyle(t.$('.b')).color; for (const e of t.$$('.b svg path, .b svg circle')) { const s = getComputedStyle(e); const used = [s.stroke, s.fill].filter((x) => x !== 'none'); if (!used.length) return 'Одна из фигур невидима'; if (used.some((x) => x !== c)) return `На тёмном фоне <${e.tagName}> цвета ${used.find((x) => x !== c)}, а текст ${c}`; } return true; } },
          { id: 'sz', t: 'Размер не зашит в файле', hint: 'Уберите из тега svg атрибуты width и height: размер задаёт CSS страницы.', run: async (V, t) => { const s = t.$('svg'); return (!s.hasAttribute('width') && !s.hasAttribute('height')) || 'В теге svg остались width или height'; } },
          { id: 'al', t: (V) => `Диктор прочитает «${V.name}»`, hint: (V) => `Добавьте в тег svg: role="img" aria-label="${V.name}".`, run: async (V, t) => { const s = t.$('svg'); if (s.getAttribute('role') !== 'img') return 'Нет role="img"'; return (s.getAttribute('aria-label') || '').trim().toLowerCase() === V.name.toLowerCase() || 'aria-label сейчас: ' + (s.getAttribute('aria-label') || 'нет'); } }
        ],
        solution: (V) => ({ 'cart.svg': `<svg class="icon" viewBox="0 0 24 24" role="img" aria-label="${V.name}">
  <path d="M2 3h3l2.6 11h11L21 6H6"
        fill="none" stroke="currentColor" stroke-width="${V.sw}"/>
  <circle cx="9" cy="19" r="2" fill="currentColor"/>
  <circle cx="17" cy="19" r="2" fill="currentColor"/>
</svg>` }),
        variants: [{ sw: 1.5, name: 'Корзина' }, { sw: 2, name: 'Корзина товаров' }, { sw: 1.75, name: 'Открыть корзину' }],
        questions: (V) => [
          { kind: 'calc', title: 'Масштаб', cfg: { q: `Линия ${V.sw} в поле 24. Какой толщины она будет на экране при размере иконки 48 px?`, unit: 'px', answer: V.sw * 2, tol: 0.01, hint: '48 ÷ 24 = во сколько раз увеличили', solution: `48 ÷ 24 = 2; ${V.sw} × 2 = ${V.sw * 2} px.` } },
          { kind: 'quiz', title: 'Чужой файл', cfg: { q: 'В скачанном SVG есть тег &lt;script&gt;. Что делать?', options: ['Вставить: это же картинка', 'Удалить скрипт и проверить источник', 'Переименовать в PNG', 'Увеличить viewBox'], correct: 1, why: ['Вставленный в страницу SVG может выполнить скрипт.', 'Иконке скрипт не нужен.', 'Содержимое не изменится.', 'На скрипт это не влияет.'] } }
        ],
        after: () => 'Иконку теперь можно вставить в кнопку, меню и подвал: размер и цвет придут от страницы.'
      },
      mentor: { hints: ['Начните с viewBox: без него увеличение не работает.', 'Нижний край колеса = cy + r.', 'currentColor нужен и линии, и колёсам.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: SVG по слоям',
      caption: 'Файл иконки, разложенный на части',
      lead: 'Покажите часть кода, которая отвечает за свойство.',
      scene: {
        title: 'Из чего состоит SVG-иконка', zoom: 0.78, flow: true,
        web: {
          nodes: [
            { id: 'web2_box', name: 'viewBox', desc: 'Рабочее поле 24×24. Всё за краем обрежется.', at: [0, 1.0, -0.4], size: [1.5, 1.5, 0.05], shape: 'frame', th: 0.1, c: '#22d3ee', t: 'viewBox 24×24' },
            { id: 'web2_safe', name: 'Отступ 2 единицы', desc: 'Рисунок держат внутри', at: [0, 1.0, -0.15], size: [1.24, 1.24, 0.03], shape: 'frame', th: 0.05, c: '#475569' },
            { id: 'web2_path', name: 'path: линия корзины', desc: 'Команды M, h, l, H рисуют контур', at: [0, 1.15, 0.15], size: [0.95, 0.42, 0.07], c: '#c2410c', t: 'path d="M2 3h3…"' },
            { id: 'web2_circle', name: 'circle: колёса', desc: 'cx, cy — центр, r — радиус', at: [0, 0.62, 0.15], size: [0.8, 0.22, 0.07], c: '#7c3aed', t: 'circle cy r' },
            { id: 'web2_color', name: 'currentColor', desc: 'Берёт цвет текста вокруг', at: [1.35, 1.25, 0.1], size: [0.72, 0.3, 0.07], c: '#fb923c', t: 'currentColor' },
            { id: 'web2_aria', name: 'aria-label', desc: 'То, что прочитает диктор', at: [-1.35, 1.25, 0.1], size: [0.72, 0.3, 0.07], c: '#15803d', t: 'aria-label' }
          ],
          links: [['web2_color', 'web2_path', '#fb923c', true], ['web2_color', 'web2_circle', '#fb923c', true]]
        },
        steps: [
          { t: 'Рабочее поле', d: 'viewBox — лист бумаги. Координаты фигур считаются от его левого верхнего угла.', hl: ['web2_box'] },
          { t: 'Безопасный отступ', d: 'Линия имеет толщину, поэтому рисунок не прижимают к краю.', hl: ['web2_safe'] },
          { t: 'Фигуры', d: 'path рисует контур, circle — колёса.', hl: ['web2_path', 'web2_circle'] },
          { t: 'Цвет снаружи', d: 'currentColor передаёт фигурам цвет текста кнопки.', hl: ['web2_color'] },
          { t: 'Описание', d: 'Экранный диктор читает aria-label вместо рисунка.', hl: ['web2_aria'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Колёса обрезаны снизу. Границу чего они пересекли?', part: 'web2_box', explain: 'Всё за пределами viewBox не показывается.', why: 'Нужен внешний край листа.', options: [{ id: 'web2_box', name: 'viewBox' }, { id: 'web2_aria', name: 'aria-label' }, { id: 'web2_path', name: 'Линия корзины' }] },
        { t: 'Покажите то, что делает иконку белой на тёмной кнопке.', part: 'web2_color', explain: 'Цвет приходит от текста кнопки.', why: 'Цвет должен приходить снаружи.', options: [{ id: 'web2_circle', name: 'Колёса' }, { id: 'web2_safe', name: 'Отступ' }, { id: 'web2_color', name: 'currentColor' }] },
        { t: 'Покажите часть для человека, который не видит экран.', part: 'web2_aria', explain: 'Диктор произнесёт «Корзина».', why: 'Это не рисунок, а слова.', options: [{ id: 'web2_path', name: 'Линия корзины' }, { id: 'web2_aria', name: 'aria-label' }, { id: 'web2_color', name: 'currentColor' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: иконка пропала',
      brief: 'После обновления сайта иконка поиска не видна. Найдите причину.',
      kind: 'diagnosis',
      cfg: {
        brief: 'Иконка поиска не видна в тёмной шапке, на светлой странице всё хорошо.',
        budget: 20,
        tests: [
          { id: 'dom', t: 'Проверить элемент в инспекторе', min: 2, result: 'svg на месте, размер 24×24', useful: true, required: true },
          { id: 'col', t: 'Посмотреть stroke и цвет шапки', min: 3, result: 'stroke="#0b1220", фон шапки #0b1220', useful: true, required: true },
          { id: 'net', t: 'Проверить сеть', min: 3, result: 'Файл загружен, код 200', useful: true },
          { id: 'png', t: 'Экспортировать иконку в PNG', min: 15, result: 'Её по-прежнему не видно', useful: false },
          { id: 'srv', t: 'Перезапустить сервер', min: 20, result: 'Без изменений', useful: false }
        ],
        answers: [
          { t: 'Файл не загрузился', ok: false, explain: 'Код 200, элемент на месте.' },
          { t: 'Цвет иконки совпал с фоном', ok: true, explain: 'Поставьте currentColor, и цвет придёт от текста шапки.' },
          { t: 'Неверный viewBox', ok: false, explain: 'На светлом фоне она рисуется правильно.' },
          { t: 'Браузер не поддерживает SVG', ok: false, explain: 'На другой странице та же иконка видна.' }
        ],
        explain: 'Одинаковый элемент виден на одном фоне и не виден на другом — первым делом сравните цвета.'
      }
    },
    {
      type: 'practice',
      title: 'Практика: инструкция по экспорту',
      task: '<p>Напишите инструкцию для дизайнера, чтобы ошибка из заказа №108 не повторилась:</p><ol><li>Какой артборд и отступ.</li><li>Что должно быть в теге svg и чего не должно.</li><li>Как задать цвет.</li><li>Когда нужен aria-label, а когда aria-hidden.</li><li>Как проверить готовую иконку.</li></ol>',
      data: [['Набор иконок', '24 × 24, линия 1.5'], ['Где стоят', 'шапка (тёмная), кнопки, подвал'], ['Ошибка', 'колесо cy = 23, r = 2']],
      criteria: [
        { text: 'Артборд 24×24, отступ 2, колесо 23 + 2 = 25 выходит за край', keys: ['24', 'отступ|2 един|внутри', '25'], need: 1 },
        { text: 'Есть viewBox, нет width и height', keys: ['viewbox', 'width|ширин'], need: 1 },
        { text: 'currentColor вместо числа цвета', keys: ['currentcolor'], need: 1 },
        { text: 'aria-label без подписи, aria-hidden рядом с подписью', keys: ['aria-label', 'aria-hidden'], need: 1 },
        { text: 'Проверить на светлом и тёмном фоне и в разных размерах', keys: ['тёмн|темн', 'размер'], need: 1 }
      ],
      rubric: { expected: 'viewBox 0 0 24 24, currentColor, без width/height, aria по ситуации, проверка на двух фонах', must_not: 'экспорт в PNG вместо исправления' },
      hints: ['Сложите cy и r.', 'Откуда иконка берёт цвет?', 'Есть ли рядом подпись словами?'],
      min_words: 45,
      placeholder: '1. Артборд: …\n2. Тег svg: …\n3. Цвет: …\n4. Описание: …\n5. Проверка: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'Что значит viewBox="0 0 24 24"?', options: ['Размер на экране 24 px', 'Рабочее поле 24×24 единицы', 'Толщина линии', '24 цвета'], correct: 1, why: ['Размер на экране задаёт CSS.', 'В нём считаются координаты.', 'Это stroke-width.', 'К цвету не относится.'] },
        { q: 'Почему SVG чёткий при любом размере?', options: ['В нём очень много пикселей', 'Он сжат в WebP', 'Браузер каждый раз рисует его по командам', 'Он хранит три размера'], correct: 2, why: ['Пикселей в нём нет.', 'Это другой формат.', 'Команды пересчитываются под новый размер.', 'Размер один — рабочее поле.'] },
        { q: 'Рядом с иконкой написано «Корзина». Что поставить иконке?', options: ['aria-hidden="true"', 'aria-label="Корзина"', 'alt="Корзина"', 'title="svg"'], correct: 0, why: ['Иначе диктор скажет слово дважды.', 'Будет повтор.', 'У svg нет атрибута alt.', 'Это бесполезный текст.'] },
        { q: 'Какой вариант подходит для фото преподавателя?', options: ['SVG с path', 'Только currentColor', 'viewBox 0 0 1 1', 'WebP'], correct: 3, why: ['Фото из фигур не собрать.', 'Это про цвет.', 'Это не формат.', 'Фото хранят в растровом формате.'] },
        { q: 'Что удаляют после экспорта из Illustrator?', options: ['viewBox', 'Комментарии и пустые группы', 'Все path', 'Описание для диктора'], correct: 1, why: ['Без него не работает масштаб.', 'Они только увеличивают файл.', 'Это сам рисунок.', 'Оно нужно людям.'] }
      ],
      predict_reveal: 'Цвет был записан числом внутри файла. С currentColor иконка берёт цвет у текста, поэтому видна и в тёмной шапке.',
      repeat: [{ t: 'Цвет от родителя — шаг 3', block: 'theory' }, { t: 'Редактор', block: 'lab' }]
    }
  ]
});
