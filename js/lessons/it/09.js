/*
 * IT · Урок 9. События JavaScript
 */
AMKLessonV2.define({
  spec: 'it',
  num: 9,
  title: 'JavaScript: кнопка, которая отвечает',
  level: 'Базовый',
  minutes: 50,
  goal: 'Научиться находить элемент, слушать событие, хранить состояние и обновлять страницу.',
  sources: ['WHATWG DOM: addEventListener', 'MDN: textContent, disabled, event', 'WAI-ARIA: aria-live для сообщений'],
  blocks: [
    {
      type: 'intro',
      title: 'Кнопка нажимается, но ничего не происходит',
      case: { who: 'Заказ №160', where: 'Страница товара, выбор количества', text: '«Плюс и минус не работают. В консоли красная строка: Cannot read properties of null. А ещё покупатель как-то заказал минус два чайника».', data: [['Ошибка', 'Cannot read properties of null (reading addEventListener)'], ['В HTML', 'id="plus"'], ['В JS', "querySelector('.plus')"], ['Заказ', '−2 шт.']] },
      goal: 'Вы оживите счётчик и закроете его границы.',
      outcomes: ['находить элемент и читать ошибку null;', 'подписываться на событие;', 'хранить состояние в переменной;', 'обновлять экран одной функцией.'],
      predict: { q: 'О чём говорит «null» в ошибке?', options: ['Интернет пропал', 'Кнопка выключена', 'Число равно нулю', 'Элемент не найден по такому селектору'] }
    },
    {
      type: 'mission',
      title: 'Счётчик товара',
      role: 'Начинающий фронтенд-разработчик',
      task: 'Напишите код счётчика: плюс, минус, границы и сумма.',
      deliverable: 'Рабочий script.js, который проверяют настоящими нажатиями.',
      tools: ['Редактор кода', 'Консоль под страницей', 'F12 → Console'],
      safety: ['Не доверяю числу из браузера: сервер посчитает сумму заново.', 'Не вставляю в консоль код из интернета, который не понимаю.', 'Убираю отладочные сообщения перед сдачей.', 'Проверяю границы: ноль, максимум, быстрые нажатия.']
    },
    {
      type: 'theory',
      title: 'Найти, послушать, изменить',
      steps: [
        { h: 'Найти элемент', html: '<pre>const plus = document.querySelector("#plus");</pre><p><code>querySelector</code> понимает селекторы CSS: <code>#id</code>, <code>.class</code>, <code>[data-x]</code>. Если ничего не найдено, вернёт <b>null</b>, и следующая строка упадёт.</p><p>Вторая причина null — скрипт выполнился раньше, чем появился HTML. Помогает <code>&lt;script defer&gt;</code>.</p>', check: { q: 'В HTML &lt;button class="buy"&gt;. Какой селектор верный?', options: ['querySelector("buy")', 'querySelector(".buy")', 'querySelector("#buy")', 'querySelector("button#buy")'], correct: 1, why: ['Это поиск тега buy.', 'Точка означает класс.', 'Решётка ищет id.', 'Тоже ищет id.'] } },
        { h: 'Послушать событие', html: '<pre>plus.addEventListener("click", () =&gt; {\n  count = count + 1;\n  render();\n});</pre><p>Второй аргумент — <b>функция</b>, а не её результат. Если написать <code>render()</code> со скобками, она выполнится сразу, а не по нажатию.</p>', check: { q: 'Что не так: btn.addEventListener("click", save())?', options: ['save выполнится сразу, а не по клику', 'Нужны одинарные кавычки', 'click пишут с большой буквы', 'Всё верно'], correct: 0, why: ['Скобки вызывают функцию немедленно. Нужно save.', 'Кавычки годятся любые.', 'Имя события пишут строчными.', 'По клику ничего не произойдёт.'] } },
        { h: 'Состояние и рисование', html: '<p>Главное число хранят в переменной, а экран рисует одна функция:</p><pre>let count = 1;\nfunction render() {\n  value.textContent = count;\n  minus.disabled = count &lt;= 1;\n}</pre><p>Не читайте число с экрана: там текст, и <code>"1" + 1</code> даст <code>"11"</code>.</p>', check: { q: 'Чему равно "5" + 1 в JavaScript?', options: ['6', 'Ошибка', '"51"', '5'], correct: 2, why: ['Так было бы у чисел.', 'JavaScript не ругается, и это опасно.', 'Строка склеивается с числом.', 'Плюс что-то сделал.'] } },
        { h: 'Границы', html: '<p>У счётчика есть минимум и максимум. Проверку ставят <b>до</b> изменения:</p><pre>if (count &lt; MAX) count++;</pre><p>Кнопку на границе выключают: <code>disabled = true</code>. Но это удобство, а не защита: на сервере проверку повторяют.</p>', check: { q: 'Кнопка «минус» выключена. Может ли прийти заказ «−2»?', options: ['Нет, это невозможно', 'Только ночью', 'Только с телефона', 'Да, запрос можно отправить мимо страницы'], correct: 3, why: ['Код в браузере посетитель может изменить.', 'Время ни при чём.', 'Устройство ни при чём.', 'Поэтому проверяет и сервер.'] } }
      ],
      mentor: { explain: 'Событие — звонок в дверь. addEventListener — договор: «если позвонят, сделай вот это». Состояние — блокнот, где записано количество. render — человек, который переписывает число из блокнота на табличку.', exercise: 'Опишите словами событие, состояние и рисование для кнопки «лайк».' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: счётчик товара',
      caption: 'Проверка по-настоящему нажимает на ваши кнопки',
      task: 'Почините <code>script.js</code>. В HTML менять ничего не нужно. Ошибки видны в консоли под страницей.',
      code: {
        height: 330, width: 640,
        files: [
          { name: 'script.js', start: (V) => `const PRICE = ${V.price};
const MAX = ${V.max};

let count = 1;

const minus = document.querySelector('.minus');
const plus = document.querySelector('.plus');
const value = document.querySelector('.value');
const sum = document.querySelector('.sum');

function render() {
  value.textContent = count;
}

plus.addEventListener('click', render());` },
          { name: 'index.html', ro: true, start: (V) => `<main class="card">
  <h1>${V.name}</h1>
  <p>Цена ${V.price} ₸, на складе ${V.max} шт.</p>
  <div class="row">
    <button id="minus" type="button" aria-label="Меньше">−</button>
    <output id="value" aria-live="polite">1</output>
    <button id="plus" type="button" aria-label="Больше">+</button>
  </div>
  <p>Сумма: <strong id="sum">—</strong> ₸</p>
</main>` }
        ],
        base: 'body{display:grid;place-items:center;min-height:100vh;background:#eef0f6}.card{background:#fff;border-radius:18px;padding:24px 32px;min-width:360px}h1{font-size:22px;margin:0 0 6px}.row{display:flex;align-items:center;gap:18px;margin:16px 0}.row button{width:48px;height:48px;border:0;border-radius:12px;background:#4f46e5;color:#fff;font-size:24px}.row button:disabled{background:#d5d7de;color:#6b7280}output{font:700 26px system-ui;min-width:2ch;text-align:center}',
        tests: [
          { id: 'err', t: 'Код запускается без ошибок', hint: 'Элементы найдены по id: нужны селекторы с решёткой. И render передают без скобок.', run: async (V, t) => !(window.__errors || []).length || window.__errors[0] },
          { id: 'st', t: 'Сразу показаны 1 штука и сумма', hint: 'Вызовите render() в конце файла. В render запишите сумму: count * PRICE.', run: async (V, t) => { const v = t.$('#value').textContent.trim(); const s = t.$('#sum').textContent.replace(/\s/g, ''); return (v === '1' && s === String(V.price)) || `Количество «${v}», сумма «${s}»`; } },
          { id: 'pl', t: 'Плюс увеличивает количество и сумму', hint: 'В обработчике плюса: count++ и render().', run: async (V, t) => { t.$('#plus').click(); t.$('#plus').click(); await t.wait(30); const v = t.$('#value').textContent.trim(); const s = t.$('#sum').textContent.replace(/\s/g, ''); if (v !== '3') return `После двух нажатий количество «${v}», а нужно 3`; return s === String(3 * V.price) || `Сумма «${s}», а нужно ${3 * V.price}`; } },
          { id: 'mi', t: 'Минус уменьшает, но не ниже 1', hint: 'Проверьте count > 1 перед уменьшением.', run: async (V, t) => { t.$('#plus').click(); t.$('#minus').click(); await t.wait(20); const a = t.$('#value').textContent.trim(); if (a !== '1') return `Плюс, потом минус: на экране «${a}», а нужно 1`; for (let i = 0; i < 3; i++) t.$('#minus').click(); await t.wait(20); const v = t.$('#value').textContent.trim(); return v === '1' || `Количество ушло до ${v}`; } },
          { id: 'mx', t: (V) => `Не больше ${V.max} штук — столько на складе`, hint: 'Проверьте count < MAX перед увеличением.', run: async (V, t) => { for (let i = 0; i < V.max + 4; i++) t.$('#plus').click(); await t.wait(20); const v = t.$('#value').textContent.trim(); return v === String(V.max) || `Набралось ${v}`; } },
          { id: 'dis', t: 'На границах кнопки выключаются', hint: 'В render: minus.disabled = count <= 1; plus.disabled = count >= MAX;', run: async (V, t) => { if (!t.$('#minus').disabled) return 'При 1 штуке минус остался включён'; for (let i = 0; i < V.max; i++) t.$('#plus').click(); await t.wait(20); if (!t.$('#plus').disabled) return 'На максимуме плюс остался включён'; return !t.$('#minus').disabled || 'Минус не включился обратно'; } }
        ],
        solution: (V) => ({ 'script.js': `const PRICE = ${V.price};
const MAX = ${V.max};

let count = 1;

const minus = document.querySelector('#minus');
const plus = document.querySelector('#plus');
const value = document.querySelector('#value');
const sum = document.querySelector('#sum');

function render() {
  value.textContent = count;
  sum.textContent = count * PRICE;
  minus.disabled = count <= 1;
  plus.disabled = count >= MAX;
}

plus.addEventListener('click', () => {
  if (count < MAX) count++;
  render();
});

minus.addEventListener('click', () => {
  if (count > 1) count--;
  render();
});

render();` }),
        variants: [{ name: 'Чайник', price: 12500, max: 5 }, { name: 'Рюкзак', price: 18900, max: 4 }, { name: 'Клавиатура', price: 21000, max: 7 }],
        questions: (V) => [
          { kind: 'quiz', title: 'Склейка строк', cfg: { q: `Коллега читает число с экрана: value.textContent + 1. На экране 1. Что получит?`, options: ['2', 'null', '0', '"11"'], correct: 3, why: ['Так было бы с Number(value.textContent) + 1.', 'Элемент найден.', 'Ничего не вычиталось.', 'textContent — строка, плюс её склеивает.'] } },
          { kind: 'calc', title: 'Сумма', cfg: { q: `Сколько покажет страница при максимальном количестве?`, unit: '₸', answer: V.price * V.max, tol: 0, hint: 'цена × количество на складе', solution: `${V.price} × ${V.max} = ${V.price * V.max} ₸.` } }
        ],
        after: () => 'Схема одна для любой кнопки: событие → состояние → render.'
      },
      mentor: { hints: ['Прочитайте первую красную строку в консоли.', 'Сравните селекторы с HTML.', 'Пусть render отвечает за весь экран: число, сумму и кнопки.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: путь нажатия',
      caption: 'От пальца до экрана',
      lead: 'Проследите, что происходит после клика.',
      scene: {
        title: 'Событие → состояние → экран', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web9_btn', name: 'Кнопка', desc: 'Элемент #plus на странице', at: [-1.4, 1.3, 0.1], size: [0.5, 0.42, 0.14], c: '#4f46e5', t: '+', s: '#plus' },
            { id: 'web9_lis', name: 'Обработчик', desc: 'Функция из addEventListener', at: [-0.5, 1.3, 0.1], size: [0.75, 0.42, 0.1], c: '#7c3aed', t: 'click', s: '() => { … }' },
            { id: 'web9_if', name: 'Проверка границы', desc: 'if (count < MAX)', at: [0.42, 1.3, 0.1], size: [0.75, 0.42, 0.1], c: '#b45309', t: 'if', s: 'count < MAX' },
            { id: 'web9_state', name: 'Состояние', desc: 'Единственное место, где живёт число', at: [1.35, 1.3, 0.1], size: [0.72, 0.42, 0.18], c: '#c2410c', t: 'count', s: '1 → 2' },
            { id: 'web9_ren', name: 'render()', desc: 'Переносит состояние на экран', at: [0.9, 0.6, 0.15], size: [0.75, 0.36, 0.1], c: '#15803d', t: 'render()' },
            { id: 'web9_scr', name: 'Экран', desc: 'Число, сумма, выключенные кнопки', at: [-0.35, 0.6, 0.15], size: [1.1, 0.4, 0.08], c: '#f8fafc', t: '2 шт.', s: 'сумма' }
          ],
          links: [['web9_btn', 'web9_lis', '#94a3b8', true], ['web9_lis', 'web9_if', '#94a3b8', true], ['web9_if', 'web9_state', '#fb923c', true], ['web9_state', 'web9_ren', '#4ade80', true], ['web9_ren', 'web9_scr', '#4ade80', true]]
        },
        steps: [
          { t: 'Нажатие', d: 'Браузер создаёт событие click на кнопке.', hl: ['web9_btn'] },
          { t: 'Обработчик', d: 'Срабатывает функция, которую вы передали.', hl: ['web9_lis'] },
          { t: 'Проверка', d: 'Граница проверяется до изменения.', hl: ['web9_if'] },
          { t: 'Состояние', d: 'Меняется переменная, а не текст на странице.', hl: ['web9_state'] },
          { t: 'Рисование', d: 'render переносит число на экран.', hl: ['web9_ren', 'web9_scr'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Где должно храниться количество?', part: 'web9_state', explain: 'Экран только показывает его копию.', why: 'На экране лежит текст, а не число.', options: [{ id: 'web9_scr', name: 'Экран' }, { id: 'web9_state', name: 'Состояние' }, { id: 'web9_btn', name: 'Кнопка' }] },
        { t: 'Заказали −2 товара. Какого звена не хватало?', part: 'web9_if', explain: 'Проверка не даёт выйти за границы.', why: 'Нужно звено, которое может остановить изменение.', options: [{ id: 'web9_if', name: 'Проверка границы' }, { id: 'web9_ren', name: 'render()' }, { id: 'web9_lis', name: 'Обработчик' }] },
        { t: 'Число в переменной верное, а на странице старое. Что забыли вызвать?', part: 'web9_ren', explain: 'Без render экран не узнает о новом числе.', why: 'Ищите звено между состоянием и экраном.', options: [{ id: 'web9_btn', name: 'Кнопка' }, { id: 'web9_if', name: 'Проверка границы' }, { id: 'web9_ren', name: 'render()' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: прочитайте консоль',
      brief: 'Соедините сообщение и причину, затем расставьте шаги поиска.',
      parts: [
        { kind: 'match', title: 'Сообщения', cfg: { prompt: 'Что значит ошибка?', pairs: [['Cannot read properties of null', 'Элемент не найден'], ['count is not defined', 'Переменную не объявили'], ['Assignment to constant variable', 'Меняют const'], ['Unexpected token', 'Опечатка: скобка или запятая'], ['save is not a function', 'Под этим именем лежит не функция']], explain: 'Сообщение называет причину, а номер строки справа — место.' } },
        { kind: 'order', title: 'Поиск ошибки', cfg: { prompt: 'Расставьте действия:', items: ['Открыть консоль', 'Прочитать первую ошибку', 'Перейти по номеру строки', 'Проверить значение через console.log', 'Исправить и повторить нажатие'], why: ['Там всё написано.', 'Остальные часто её следствие.', 'Место уже найдено браузером.', 'Смотрим факт, а не догадку.', 'Проверяем то же действие.'], explain: 'Сначала факты, потом правка.' } }
      ]
    },
    {
      type: 'practice',
      title: 'Практика: разбор заказа №160',
      task: '<p>Объясните заказчику и коллеге:</p><ol><li>Почему появилась ошибка null.</li><li>Как связаны событие, состояние и render.</li><li>Почему нельзя складывать с текстом экрана.</li><li>Как закрыть границы на странице.</li><li>Почему сервер тоже обязан проверять количество.</li></ol>',
      data: [['HTML', 'id="plus"'], ['JS', "querySelector('.plus')"], ['Склад', '5 шт.'], ['Заказ', '−2 шт.']],
      criteria: [
        { text: 'Точка ищет класс, а в HTML id: нужен #plus', keys: ['id', 'класс|#plus|решётк|решетк'], need: 1 },
        { text: 'Клик меняет переменную, render обновляет экран', keys: ['перемен|состоян|count', 'render|экран|обнов'], need: 1 },
        { text: 'Текст — строка: "1" + 1 = "11"', keys: ['строк', '11|склеи'], need: 1 },
        { text: 'Проверка минимума и максимума, disabled', keys: ['if|проверк', 'disabled|выключ|миним|максим|1 и 5|от 1 до 5'], need: 1 },
        { text: 'Запрос можно отправить мимо страницы', keys: ['сервер', 'мимо|измен|обойти|подмен|консол|подделать'], need: 1 }
      ],
      rubric: { expected: 'селектор #plus, состояние в переменной, render, границы, проверка на сервере', must_not: 'проверка только в браузере' },
      hints: ['Чем отличаются точка и решётка?', 'Что вернёт textContent — число или строку?', 'Может ли посетитель изменить код у себя?'],
      min_words: 50,
      placeholder: '1. Ошибка: …\n2. Схема: …\n3. Строки и числа: …\n4. Границы: …\n5. Сервер: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'Как передать обработчик правильно?', options: ['addEventListener("click", save)', 'addEventListener("click", save())', 'addEventListener(save, "click")', 'addEventListener(click)'], correct: 0, why: ['Передаём саму функцию.', 'Скобки вызовут её сразу.', 'Сначала имя события.', 'Нет функции и кавычек.'] },
        { q: 'const count = 1; count++. Что будет?', options: ['Станет 2', 'Станет 11', 'Ошибка: const менять нельзя', 'Ничего'], correct: 2, why: ['Так работает let.', 'Это про строки.', 'Для счётчика нужен let.', 'Браузер сообщит об ошибке.'] },
        { q: 'Зачем скрипту атрибут defer?', options: ['Чтобы сжать файл', 'Чтобы выполнить после разбора HTML', 'Чтобы спрятать код', 'Для цвета'], correct: 1, why: ['Размер не изменится.', 'Элементы уже будут на странице.', 'Код всё равно виден.', 'Цвета — дело CSS.'] },
        { q: 'Счётчик помнит число в двух местах: в переменной и на экране. Чем это опасно?', options: ['Займёт много места', 'Замедлит сеть', 'Ничем', 'Значения однажды разойдутся'], correct: 3, why: ['Место ничтожно.', 'Сеть не участвует.', 'Ошибки такого рода очень частые.', 'Источник правды должен быть один.'] },
        { q: 'Как показать диктору новое количество?', options: ['Покрасить в красный', 'aria-live у поля с числом', 'alert на каждое нажатие', 'Увеличить шрифт'], correct: 1, why: ['Цвет он не читает.', 'Диктор прочитает изменение сам.', 'Окно мешает всем.', 'На диктора не влияет.'] }
      ],
      predict_reveal: 'null значит «не найдено»: в HTML был id, а код искал класс. Поправили селектор — событие заработало.',
      repeat: [{ t: 'Состояние — шаг 3', block: 'theory' }, { t: 'Счётчик', block: 'lab' }]
    }
  ]
});
