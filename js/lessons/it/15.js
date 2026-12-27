/*
 * IT · Урок 15. Массивы: map, filter, reduce
 */
AMKLessonV2.define({
  spec: 'it',
  num: 15,
  title: 'JavaScript: список товаров из данных',
  level: 'Средний',
  minutes: 50,
  goal: 'Научиться превращать массив данных в страницу: отобрать, отсортировать, посчитать и показать.',
  sources: ['ECMAScript: Array.prototype.map, filter, reduce, toSorted', 'MDN: деструктуризация, шаблонные строки, localeCompare', 'MDN: textContent и createElement'],
  blocks: [
    {
      type: 'intro',
      title: 'Сто карточек вручную',
      case: { who: 'Заказ №211', where: 'Магазин запчастей, каталог', text: '«Каждую карточку копировали руками. Цены поменялись — правили два дня и пропустили семь. А фильтр "в наличии" прячет товары и больше их не возвращает».', data: [['Карточек', '100'], ['Ошибок в ценах', '7'], ['Фильтр', 'удаляет товары из массива'], ['Данные', 'есть таблица']] },
      goal: 'Вы построите каталог, который рисует себя сам из данных.',
      outcomes: ['отбирать через <code>filter</code>;', 'превращать данные в элементы через <code>map</code>;', 'считать через <code>reduce</code>;', 'не портить исходный массив.'],
      predict: { q: 'Почему фильтр не возвращал товары обратно?', options: ['Закончилась память', 'Он менял сам исходный массив', 'Товары продали', 'Кнопка сломалась'] }
    },
    {
      type: 'mission',
      title: 'Каталог из данных',
      role: 'Фронтенд-разработчик',
      task: 'Напишите функцию, которая отбирает, сортирует и рисует товары, и счётчик суммы.',
      deliverable: 'script.js: каталог, фильтр, сортировка и итог.',
      tools: ['Редактор кода', 'console.log и console.table', 'Массив данных'],
      safety: ['Не изменяю исходные данные: работаю с копией.', 'Вставляю текст через textContent, а не через innerHTML.', 'Проверяю пустой список: что увидит человек.', 'Цену для оплаты считает сервер.']
    },
    {
      type: 'theory',
      title: 'Конвейер данных',
      steps: [
        { h: 'Массив объектов', html: '<pre>const items = [\n  { name: "Фильтр", price: 2500, stock: 4 },\n  { name: "Свеча", price: 1200, stock: 0 }\n];</pre><p>Товар — объект со свойствами. Достают их сразу по именам: <code>const { name, price } = item;</code> — это деструктуризация.</p>', check: { q: 'Как получить цену первого товара?', options: ['items.price', 'items[1].price', 'items[0].price', 'price(items)'], correct: 2, why: ['У массива нет цены.', 'Это второй товар: счёт с нуля.', 'Первый элемент имеет номер 0.', 'Такой функции нет.'] } },
        { h: 'filter и map', html: '<ul><li><code>filter</code> оставляет те, для которых условие верно. Длина может уменьшиться;</li><li><code>map</code> превращает каждый элемент. Длина та же.</li></ul><pre>items\n  .filter((i) =&gt; i.stock &gt; 0)\n  .map((i) =&gt; i.name);   // ["Фильтр"]</pre><p>Обе возвращают <b>новый</b> массив и не трогают старый.</p>', check: { q: 'Массив из 10 товаров, map вернул…', options: ['ровно 10 элементов', 'от 0 до 10', 'всегда 1', 'исходный массив, изменённый'], correct: 0, why: ['По одному результату на каждый элемент.', 'Это про filter.', 'Это скорее reduce.', 'Исходный не меняется.'] } },
        { h: 'reduce и сортировка', html: '<pre>const total = items.reduce(\n  (sum, i) =&gt; sum + i.price * i.stock, 0);</pre><p>Ноль — начальное значение. Без него сложение начнётся с объекта.</p><p><code>sort</code> меняет <b>сам</b> массив, поэтому сначала копия: <code>[...items].sort((a, b) =&gt; a.price - b.price)</code>. Без функции <code>sort()</code> сравнивает как текст: 1200 окажется раньше 900.</p>', check: { q: '[900, 1200, 80].sort() даст…', options: ['[80, 900, 1200]', 'ошибку', '[900, 1200, 80]', '[1200, 80, 900]'], correct: 3, why: ['Так будет с (a, b) => a − b.', 'Ошибки не будет, будет неверный порядок.', 'Порядок изменится.', 'Как текст: «1» раньше «8», «8» раньше «9».'] } },
        { h: 'Из данных в страницу', html: '<pre>list.replaceChildren(...rows.map((i) =&gt; {\n  const li = document.createElement("li");\n  li.textContent = `${i.name} — ${i.price} ₸`;\n  return li;\n}));</pre><p><code>replaceChildren</code> заменяет весь список разом. <code>textContent</code> вставляет текст безопасно: теги из названия не сработают.</p>', check: { q: 'Нажали фильтр дважды, и товары удвоились. Почему?', options: ['Новые строки добавили к старым', 'Массив вырос', 'Два монитора', 'Ошибка map'], correct: 0, why: ['Перед рисованием список нужно очистить или заменить.', 'Данные те же.', 'Экран ни при чём.', 'map вернул верное число.'] } }
      ],
      mentor: { explain: 'Представьте конвейер с яблоками. filter — работник, который убирает гнилые. map — наклеивает этикетку на каждое. reduce — весы в конце. Сад при этом остаётся как был: вы работаете с тем, что на ленте.', exercise: 'Запишите словами конвейер: «имена учеников с оценкой 5 по алфавиту».' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: каталог',
      caption: 'Проверка сравнивает список на странице с данными',
      task: 'Допишите <code>script.js</code>. Строка товара: «Название — цена ₸».',
      code: {
        height: 440, width: 640,
        files: [
          { name: 'data.js', ro: true, start: (V) => `// Подключается раньше script.js
const items = [
${V.items.map((i) => `  { name: ${JSON.stringify(i.name)}, price: ${i.price}, stock: ${i.stock} }`).join(',\n')}
];` },
          { name: 'script.js', start: () => `const list = document.querySelector('#list');
const total = document.querySelector('#total');
const inStock = document.querySelector('#stock');
const order = document.querySelector('#order');

function render() {
  let rows = items;

  if (inStock.checked) {
    rows = items.splice(0, 2);
  }

  rows.sort();

  rows.forEach((item) => {
    list.innerHTML += '<li>' + item.name + '</li>';
  });
}

inStock.addEventListener('change', render);
order.addEventListener('change', render);
render();` },
          { name: 'index.html', ro: true, start: () => `<main>
  <h1>Каталог</h1>
  <label><input type="checkbox" id="stock"> Только в наличии</label>
  <label>Порядок
    <select id="order">
      <option value="cheap">Сначала дешёвые</option>
      <option value="name">По названию</option>
    </select>
  </label>
  <ul id="list"></ul>
  <p>Товаров на складе на сумму <b id="total">—</b> ₸</p>
</main>` }
        ],
        base: 'body{background:#eef0f6}main{max-width:520px;margin:24px auto;background:#fff;border-radius:18px;padding:24px}h1{margin:0 0 12px}label{display:inline-block;margin-right:16px}select{font:16px system-ui;padding:6px}ul{padding:0;list-style:none}li{padding:10px 0;border-bottom:1px solid #e5e7eb}',
        pre: (V) => `window.__orig = JSON.stringify(${JSON.stringify(V.items)}); window.__now = () => JSON.stringify(items);`,
        tests: [
          { id: 'all', t: 'Сначала показаны все товары в виде «Название — цена ₸»', hint: 'li.textContent = `${item.name} — ${item.price} ₸`', run: async (V, t) => { const li = t.$$('#list li').map((e) => e.textContent.replace(/\s+/g, ' ').trim()); if (li.length !== V.items.length) return `Строк ${li.length}, а товаров ${V.items.length}`; const miss = V.items.find((i) => !li.includes(`${i.name} — ${i.price} ₸`)); return !miss || `Нет строки «${miss.name} — ${miss.price} ₸». Первая сейчас: «${li[0]}»`; } },
          { id: 'ch', t: 'Порядок «сначала дешёвые» — по числу, а не по тексту', hint: '[...items].sort((a, b) => a.price - b.price)', run: async (V, t) => { const p = t.$$('#list li').map((e) => Number((e.textContent.match(/(\d+)\s*₸/) || [])[1])); return (p.length > 1 && p.every((x, i) => !i || x >= p[i - 1])) || `Цены по порядку: ${p.join(', ')}`; } },
          { id: 'nm', t: 'Порядок «по названию» — по алфавиту', hint: 'a.name.localeCompare(b.name)', run: async (V, t) => { const o = t.$('#order'); o.value = 'name'; o.dispatchEvent(new Event('change', { bubbles: true })); await t.wait(30); const got = t.$$('#list li').map((e) => e.textContent.split(' — ')[0].trim()); const need = V.items.map((i) => i.name).sort((a, b) => a.localeCompare(b, 'ru')); return JSON.stringify(got) === JSON.stringify(need) || `Сейчас: ${got.join(', ')}`; } },
          { id: 'fl', t: 'Фильтр оставляет только товары с остатком', hint: 'rows.filter((i) => i.stock > 0)', run: async (V, t) => { const c = t.$('#stock'); c.click(); await t.wait(30); const got = t.$$('#list li').map((e) => e.textContent.split(' — ')[0].trim()).sort(); const need = V.items.filter((i) => i.stock > 0).map((i) => i.name).sort(); return JSON.stringify(got) === JSON.stringify(need) || `Показано: ${got.join(', ') || 'ничего'}`; } },
          { id: 'bk', t: 'Фильтр выключили — вернулись все товары, без повторов', hint: 'Каждый раз начинайте с полного items, а список заменяйте: list.replaceChildren(...)', run: async (V, t) => { const c = t.$('#stock'); c.click(); await t.wait(20); c.click(); await t.wait(30); const n = t.$$('#list li').length; return n === V.items.length || `Строк ${n}, а должно быть ${V.items.length}`; } },
          { id: 'mut', t: 'Исходный массив не изменился', hint: 'splice и sort меняют массив. Используйте filter и копию [...items].', run: async (V, t) => { t.$('#stock').click(); t.$('#order').dispatchEvent(new Event('change')); await t.wait(20); return window.__now() === window.__orig || 'Данные испорчены: порядок или состав items изменился'; } },
          { id: 'sum', t: 'Сумма склада посчитана: цена × остаток', hint: 'items.reduce((s, i) => s + i.price * i.stock, 0)', run: async (V, t) => { const s = V.items.reduce((a, i) => a + i.price * i.stock, 0); const g = t.$('#total').textContent.replace(/\s/g, ''); return g === String(s) || `На странице «${g}», а должно быть ${s}`; } }
        ],
        solution: () => ({ 'script.js': `const list = document.querySelector('#list');
const total = document.querySelector('#total');
const inStock = document.querySelector('#stock');
const order = document.querySelector('#order');

const byPrice = (a, b) => a.price - b.price;
const byName = (a, b) => a.name.localeCompare(b.name);

function render() {
  const rows = items
    .filter((item) => !inStock.checked || item.stock > 0)
    .sort(order.value === 'name' ? byName : byPrice);

  list.replaceChildren(...rows.map(({ name, price }) => {
    const li = document.createElement('li');
    li.textContent = \`\${name} — \${price} ₸\`;
    return li;
  }));
}

total.textContent = items.reduce((sum, i) => sum + i.price * i.stock, 0);
inStock.addEventListener('change', render);
order.addEventListener('change', render);
render();` }),
        variants: [
          { items: [{ name: 'Свеча', price: 1200, stock: 0 }, { name: 'Фильтр масла', price: 2500, stock: 4 }, { name: 'Щётка', price: 900, stock: 12 }, { name: 'Антифриз', price: 4300, stock: 2 }, { name: 'Лампа', price: 700, stock: 0 }] },
          { items: [{ name: 'Тетрадь', price: 150, stock: 40 }, { name: 'Рюкзак', price: 12000, stock: 3 }, { name: 'Ручка', price: 90, stock: 0 }, { name: 'Линейка', price: 210, stock: 15 }, { name: 'Калькулятор', price: 5400, stock: 0 }, { name: 'Альбом', price: 800, stock: 6 }] },
          { items: [{ name: 'Кабель', price: 1900, stock: 10 }, { name: 'Мышь', price: 6500, stock: 0 }, { name: 'Адаптер', price: 850, stock: 7 }, { name: 'Наушники', price: 11000, stock: 2 }, { name: 'Флешка', price: 3200, stock: 0 }] }
        ],
        questions: (V) => [
          { kind: 'calc', title: 'reduce вручную', cfg: { q: `Сколько вернёт items.filter(i => i.stock > 0).length?`, unit: '', answer: V.items.filter((i) => i.stock > 0).length, tol: 0, hint: 'посчитайте товары с остатком', solution: `С остатком: ${V.items.filter((i) => i.stock > 0).map((i) => i.name).join(', ')}.` } },
          { kind: 'quiz', title: 'Пустой результат', cfg: { q: 'Фильтр ничего не нашёл. Что показать?', options: ['Пустое место', 'Ошибку 500', 'Все товары без объяснения', '«Ничего не нашлось» и кнопку «Сбросить фильтр»'], correct: 3, why: ['Человек решит, что сайт сломан.', 'Ошибки нет.', 'Фильтр будет выглядеть сломанным.', 'Понятно, что случилось и что делать.'] } }
        ],
        after: () => 'Теперь новая цена — одна правка в данных. Сто карточек обновятся сами.'
      },
      mentor: { hints: ['Каждый раз начинайте с полного массива.', 'Какие методы меняют массив, а какие создают новый?', 'filter уже вернул новый массив, его можно сортировать.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: конвейер массива',
      caption: 'Данные проходят станции',
      lead: 'Найдите станцию по описанию.',
      scene: {
        title: 'items → filter → sort → map → страница', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web15_src', name: 'items', desc: 'Исходные данные. Их не меняют.', at: [-1.45, 1.3, 0.1], size: [0.55, 0.5, 0.16], c: '#475569', t: 'items', s: '5 штук' },
            { id: 'web15_fil', name: 'filter', desc: 'Оставляет подходящие: 5 → 3', at: [-0.7, 1.3, 0.1], size: [0.6, 0.42, 0.12], c: '#c2410c', t: 'filter', s: '5 → 3' },
            { id: 'web15_srt', name: 'sort', desc: 'Меняет сам массив: применяйте к копии', at: [0.06, 1.3, 0.1], size: [0.6, 0.42, 0.12], c: '#b45309', t: 'sort', s: '3 → 3' },
            { id: 'web15_map', name: 'map', desc: 'Каждый объект превращает в li', at: [0.82, 1.3, 0.1], size: [0.6, 0.42, 0.12], c: '#7c3aed', t: 'map', s: '3 → 3 li' },
            { id: 'web15_dom', name: 'Список на странице', desc: 'replaceChildren заменяет всё сразу', at: [1.4, 0.65, 0.2], size: [0.7, 0.42, 0.08], c: '#f8fafc', t: '<ul>', s: '3 строки' },
            { id: 'web15_red', name: 'reduce', desc: 'Складывает массив в одно число', at: [-0.95, 0.6, 0.2], size: [0.72, 0.36, 0.1], c: '#15803d', t: 'reduce', s: '→ сумма' }
          ],
          links: [['web15_src', 'web15_fil', '#94a3b8', true], ['web15_fil', 'web15_srt', '#fb923c', true], ['web15_srt', 'web15_map', '#fbbf24', true], ['web15_map', 'web15_dom', '#a78bfa', true], ['web15_src', 'web15_red', '#4ade80', true]]
        },
        steps: [
          { t: 'Источник', d: 'items остаётся целым: к нему возвращаются при каждой перерисовке.', hl: ['web15_src'] },
          { t: 'filter', d: 'Новый массив, короче прежнего.', hl: ['web15_fil'] },
          { t: 'sort', d: 'Переставляет уже новый массив, исходный цел.', hl: ['web15_srt'] },
          { t: 'map', d: 'Объект стал элементом страницы.', hl: ['web15_map', 'web15_dom'] },
          { t: 'reduce', d: 'Отдельная ветка: одно число из всего массива.', hl: ['web15_red'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Какая станция может уменьшить число товаров?', part: 'web15_fil', explain: 'Она пропускает только подходящие.', why: 'Посмотрите на числа до и после.', options: [{ id: 'web15_map', name: 'map' }, { id: 'web15_srt', name: 'sort' }, { id: 'web15_fil', name: 'filter' }] },
        { t: 'Какая станция опасна для исходных данных?', part: 'web15_srt', explain: 'sort меняет тот массив, к которому применён.', why: 'Две другие создают новый массив.', options: [{ id: 'web15_srt', name: 'sort' }, { id: 'web15_fil', name: 'filter' }, { id: 'web15_map', name: 'map' }] },
        { t: 'Где массив становится одним числом?', part: 'web15_red', explain: 'reduce копит сумму.', why: 'Ищите ветку с суммой.', options: [{ id: 'web15_dom', name: 'Список на странице' }, { id: 'web15_red', name: 'reduce' }, { id: 'web15_src', name: 'items' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: выберите метод',
      brief: 'Соедините задачу и метод, затем соберите цепочку.',
      parts: [
        { kind: 'match', title: 'Методы', cfg: { prompt: 'Каким методом решить?', pairs: [['Найти один товар по номеру', 'find'], ['Есть ли хоть один без остатка', 'some'], ['Все ли цены больше нуля', 'every'], ['Список названий', 'map'], ['Общая сумма', 'reduce']], explain: 'Метод с понятным именем читается быстрее цикла.' } },
        { kind: 'order', title: 'Цепочка', cfg: { prompt: '«Три самых дешёвых товара в наличии — названия». Расставьте:', items: ['items', '.filter((i) => i.stock > 0)', '.sort((a, b) => a.price - b.price)', '.slice(0, 3)', '.map((i) => i.name)'], why: ['Начинаем с данных.', 'Сначала убираем лишнее.', 'Потом порядок.', 'Берём первые три.', 'Название нужно в конце: после map цены уже нет.'], explain: 'Если сделать map раньше сортировки, сортировать по цене будет нечем.' } }
      ]
    },
    {
      type: 'practice',
      title: 'Практика: разбор фильтра',
      task: '<p>Объясните коллеге ошибку заказа №211:</p><ol><li>Почему товары не возвращались.</li><li>Какие методы меняют массив, а какие нет.</li><li>Как считать сумму склада, с примером на двух товарах.</li><li>Почему сортировка цен была неверной.</li><li>Чем каталог из данных лучше ста копий.</li></ol>',
      data: [['Код', 'rows = items.splice(0, 2)'], ['Сортировка', '[900, 1200, 80].sort()'], ['Товар 1', '2500 ₸ × 4 шт.'], ['Товар 2', '900 ₸ × 12 шт.']],
      criteria: [
        { text: 'splice вырезает из исходного массива', keys: ['splice', 'исходн|вырез|удал|самого масс|сам масс'], need: 1 },
        { text: 'splice и sort меняют; filter и map создают новый', keys: ['sort', 'filter|map', 'нов'], need: 1 },
        { text: '10 000 + 10 800 = 20 800', keys: ['20800|20 800'], need: 1 },
        { text: 'sort без функции сравнивает как текст', keys: ['текст|строк|букв', 'a - b|a.price|функци|числ'], need: 1 },
        { text: 'Одна правка в данных вместо ста', keys: ['одн|данн', 'ошиб|копи|100|сто|вручную'], need: 1 }
      ],
      rubric: { expected: 'splice портит массив, filter/map новый, 20 800, числовое сравнение, один источник данных', must_not: 'перезагрузка страницы как решение' },
      hints: ['Что осталось в items после splice?', 'Посчитайте цена × остаток для каждого.', 'Какая первая цифра у 1200, 80 и 900?'],
      min_words: 45,
      placeholder: '1. Причина: …\n2. Методы: …\n3. Сумма: …\n4. Сортировка: …\n5. Данные: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'Что вернёт filter, если ничего не подошло?', options: ['null', 'Пустой массив []', 'Ошибку', 'Первый элемент'], correct: 1, why: ['Так ведёт себя querySelector.', 'Его длина 0.', 'Ошибки нет.', 'Он не подошёл.'] },
        { q: 'Зачем 0 в конце reduce?', options: ['Для красоты', 'Это номер элемента', 'Начальное значение суммы', 'Остановка цикла'], correct: 2, why: ['Без него результат другой.', 'Номер ни при чём.', 'С него начинается накопление.', 'Цикл пройдёт все элементы.'] },
        { q: 'const { name, price } = item. Что это?', options: ['Достали два свойства в переменные', 'Создали новый товар', 'Удалили остальные свойства', 'Ошибка'], correct: 0, why: ['Это деструктуризация.', 'Товар тот же.', 'Они остались в item.', 'Запись верная.'] },
        { q: 'Почему textContent безопаснее innerHTML?', options: ['Он быстрее печатает', 'Он шифрует', 'Он короче', 'Теги из данных остаются текстом'], correct: 3, why: ['Скорость не главное.', 'Шифрования нет.', 'Дело не в длине.', 'Чужой скрипт не запустится. Подробнее — в уроке 17.'] },
        { q: 'Как получить копию массива?', options: ['copy = items', '[...items]', 'items.sort()', 'items = []'], correct: 1, why: ['Это второе имя того же массива.', 'Новый массив с теми же элементами.', 'Это изменит исходный.', 'Это сотрёт данные.'] }
      ],
      predict_reveal: 'splice вырезал товары из самого items. filter создаёт новый массив, поэтому исходные данные всегда можно показать снова.',
      repeat: [{ t: 'filter и map — шаг 2', block: 'theory' }, { t: 'Каталог', block: 'lab' }]
    }
  ]
});
