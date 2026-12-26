/*
 * IT · Урок 10. Итог первой части: карточка товара по макету
 */
AMKLessonV2.define({
  spec: 'it',
  num: 10,
  title: 'Проект: карточка товара по макету',
  level: 'Средний',
  minutes: 60,
  goal: 'Научиться собирать готовый элемент сайта: прочитать макет, разметить, оформить, оживить и проверить.',
  sources: ['HTML Living Standard: del, button aria-pressed', 'WCAG 2.2, критерии 1.4.3, 2.4.7, 4.1.2', 'Материалы уроков 3–9 этого курса'],
  blocks: [
    {
      type: 'intro',
      title: 'Первый настоящий заказ',
      case: { who: 'Заказ №171', where: 'Магазин электроники', text: '«Есть макет карточки и текст. Нужны HTML, CSS и кнопка "В избранное", которая запоминает нажатие. Примем, только если размеры совпадут».', data: [['Макет', 'карточка, фото 16:9, отступ 24'], ['Цена', 'старая зачёркнута, новая крупная'], ['Кнопка', '«В избранное» ↔ «В избранном»'], ['Приёмка', 'по списку, 7 пунктов']] },
      goal: 'Вы пройдёте весь путь: от макета до сдачи.',
      outcomes: ['читать макет и выписывать числа;', 'собирать HTML, CSS и JS вместе;', 'считать скидку без ошибки;', 'сдавать работу по списку приёмки.'],
      predict: { q: 'С чего лучше начать вёрстку карточки?', options: ['С анимации', 'С подбора теней', 'Со структуры HTML', 'С выбора шрифта'] }
    },
    {
      type: 'mission',
      title: 'Карточка под ключ',
      role: 'Верстальщик на первом заказе',
      task: 'Соберите карточку в трёх файлах и пройдите приёмку.',
      deliverable: 'index.html, style.css, script.js и короткий отчёт.',
      tools: ['Макет с размерами', 'Редактор на три файла', 'Список приёмки'],
      safety: ['Не беру фото товара без разрешения магазина.', 'Не рисую ложную скидку: старая цена должна быть настоящей.', 'Проверяю работу с клавиатуры.', 'Сохраняю версию после каждого шага.']
    },
    {
      type: 'theory',
      title: 'Порядок работы',
      steps: [
        { h: 'Прочитать макет', html: '<p>До кода выписывают числа: ширина, отступ, скругление, размеры текста, цвета. Всё, что повторяется, станет переменной:</p><pre>:root { --accent: #4f46e5; --gap: 24px; }</pre><p>Чего нет в макете (наведение, фокус, длинное название) — спрашивают сразу.</p>', check: { q: 'В макете нет состояния фокуса. Что делать?', options: ['Молча убрать рамку', 'Спросить и предложить свой вариант', 'Отказаться от заказа', 'Сделать мигание'], correct: 1, why: ['Пострадает человек с клавиатурой.', 'Так вопрос решается до сдачи.', 'Это обычная ситуация.', 'Оно мешает читать.'] } },
        { h: 'Фото без прыжков', html: '<pre>.photo {\n  width: 100%;\n  aspect-ratio: 16 / 9;\n  object-fit: cover;\n}</pre><p><code>aspect-ratio</code> держит место до загрузки, <code>object-fit: cover</code> обрезает лишнее, а не сплющивает. Высота для ширины 320: 320 × 9 ÷ 16 = 180 px.</p>', check: { q: 'Фото 1:1 попало в место 16:9 без object-fit. Что увидим?', options: ['Всё хорошо', 'Пустоту', 'Две картинки', 'Сплющенный товар'], correct: 3, why: ['Пропорции разные.', 'Картинка есть.', 'Она одна.', 'Картинку растянет под место. Нужен cover или contain.'] } },
        { h: 'Честная скидка', html: '<p>Скидка в процентах:</p><pre>(старая − новая) ÷ старая × 100</pre><p>20 000 → 15 000: 5 000 ÷ 20 000 = <b>25 %</b>. Частая ошибка — делить на новую цену: получится 33 %, то есть обман.</p><p>Старую цену помечают тегом <code>&lt;del&gt;</code>.</p>', check: { q: 'Было 8 000, стало 6 000. Скидка?', options: ['25 %', '33 %', '20 %', '75 %'], correct: 0, why: ['2 000 ÷ 8 000.', 'Разделили на новую цену.', 'Проверьте: 20 % от 8 000 — это 1 600.', 'Это доля новой цены.'] } },
        { h: 'Кнопка с двумя состояниями', html: '<p>«В избранное» — переключатель. Диктору состояние сообщает <code>aria-pressed</code>:</p><pre>let fav = false;\nbtn.addEventListener("click", () =&gt; {\n  fav = !fav;\n  btn.setAttribute("aria-pressed", fav);\n  btn.textContent = fav ? "В избранном" : "В избранное";\n});</pre>', check: { q: 'Что делает fav = !fav?', options: ['Удаляет fav', 'Всегда ставит true', 'Меняет true на false и обратно', 'Проверяет равенство'], correct: 2, why: ['Переменная останется.', 'Только если было false.', 'Знак ! переворачивает значение.', 'Для сравнения пишут ===.'] } }
      ],
      mentor: { explain: 'Проект похож на ремонт комнаты: сначала замеры (макет), потом стены (HTML), отделка (CSS), в конце — электрика (JS). Если начать с люстры, её придётся снимать.', exercise: 'Возьмите карточку любого магазина и выпишите десять чисел, нужных для вёрстки.' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: приёмка карточки',
      caption: 'Три файла · семь пунктов приёмки',
      task: 'Соберите карточку. Классы уже названы: <code>card</code>, <code>photo</code>, <code>old</code>, <code>new</code>, <code>badge</code>, <code>fav</code>.',
      code: {
        height: 520, width: 640,
        files: [
          { name: 'index.html', start: (V) => `<!-- Макет: карточка ${V.w} px, отступ 24, скругление 20.
     Фото 16:9 во всю ширину карточки.
     Название: ${V.name}
     Старая цена ${V.old} ₸, новая ${V.price} ₸, метка скидки. -->
<article class="card">
  <img class="photo" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect width='400' height='400' fill='%23c7d2fe'/%3E%3Ccircle cx='200' cy='200' r='120' fill='%234f46e5'/%3E%3C/svg%3E" alt="">

</article>` },
          { name: 'style.css', start: () => `.card {
  background: #fff;
}
` },
          { name: 'script.js', start: () => `const fav = document.querySelector('.fav');
` }
        ],
        base: 'body{display:grid;place-items:center;min-height:100vh;background:#eef0f6;padding:20px}button{font:600 16px/24px system-ui}',
        tests: [
          { id: 'w', t: (V) => `Карточка ${V.w} px, скругление 20 px, фото не вылезает за углы`, hint: 'width, border-radius: 20px и overflow: hidden у .card', run: async (V, t) => { const w = Math.round(t.box('.card').width); const s = getComputedStyle(t.$('.card')); if (w !== V.w) return `Ширина ${w} px`; if (s.borderTopLeftRadius !== '20px') return 'Скругление ' + s.borderTopLeftRadius; return s.overflow !== 'visible' || 'Фото выходит за скруглённые углы'; } },
          { id: 'ph', t: 'Фото во всю ширину, 16:9, не сплющено', hint: '.photo { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }', run: async (V, t) => { const b = t.box('.photo'); if (Math.abs(b.width - V.w) > 2) return `Ширина фото ${Math.round(b.width)} px`; const r = b.width / b.height; if (Math.abs(r - 16 / 9) > 0.03) return `Пропорция ${r.toFixed(2)}, а нужна 1.78`; return ['cover', 'contain'].includes(t.css('.photo', 'object-fit')) || 'Круг на фото превратился в овал'; } },
          { id: 'h', t: 'Есть заголовок с названием и осмысленный alt', hint: 'h2 с названием товара и alt с описанием фото.', run: async (V, t) => { const h = t.$('.card h2, .card h3'); if (!h || h.textContent.trim() !== V.name) return `Нет заголовка «${V.name}»`; return (t.$('.photo').getAttribute('alt') || '').trim().length >= 4 || 'alt пустой, а фото важное'; } },
          { id: 'pr', t: 'Старая цена в теге del, новая крупнее старой', hint: '<del class="old">…</del> <strong class="new">…</strong> и размеры в CSS', run: async (V, t) => { const o = t.$('del.old'); const n = t.$('.new'); if (!o) return 'Нет <del class="old">'; if (!n) return 'Нет элемента с классом new'; const d = (e) => e.textContent.replace(/\D/g, ''); if (d(o) !== String(V.old) || d(n) !== String(V.price)) return `Цены: ${d(o) || '—'} и ${d(n) || '—'}`; return parseFloat(getComputedStyle(n).fontSize) >= parseFloat(getComputedStyle(o).fontSize) * 1.3 || 'Новая цена должна быть заметно крупнее'; } },
          { id: 'bd', t: 'Метка показывает верную скидку', hint: '(старая − новая) ÷ старая × 100. Например: −25 %', run: async (V, t) => { const b = t.$('.badge'); if (!b) return 'Нет элемента с классом badge'; const v = Number((b.textContent.match(/\d+/) || [0])[0]); const need = Math.round((V.old - V.price) / V.old * 100); return v === need || `На метке ${v} %. Проверьте, на какую цену делите`; } },
          { id: 'fv', t: 'Кнопка переключает текст и aria-pressed туда и обратно', hint: 'button class="fav" type="button" aria-pressed="false" и обработчик click.', run: async (V, t) => { const b = t.$('button.fav'); if (!b) return 'Нет <button class="fav">'; const s = () => b.textContent.trim() + ' / ' + b.getAttribute('aria-pressed'); const a = s(); b.click(); await t.wait(20); const c = s(); b.click(); await t.wait(20); const d = s(); if (a !== 'В избранное / false') return 'В начале: ' + a; if (c !== 'В избранном / true') return 'После нажатия: ' + c; return d === a || 'После второго нажатия: ' + d; } },
          { id: 'pd', t: 'Отступ текста от края карточки 24 px, кнопка не ниже 44 px', hint: 'Оберните текст в блок с padding: 24px. Кнопке добавьте padding: 12px.', run: async (V, t) => { const h = t.$('.card h2, .card h3'); const b = t.$('.fav'); if (!h || !b) return 'Сначала добавьте заголовок и кнопку'; const l = Math.round(t.box(h).left - t.box('.card').left); if (l !== 24) return `Слева ${l} px`; const hh = Math.round(t.box(b).height); return hh >= 44 || `Высота кнопки ${hh} px`; } }
        ],
        solution: (V) => ({
          'index.html': `<article class="card">
  <img class="photo" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect width='400' height='400' fill='%23c7d2fe'/%3E%3Ccircle cx='200' cy='200' r='120' fill='%234f46e5'/%3E%3C/svg%3E" alt="${V.name}, вид спереди">
  <div class="body">
    <h2>${V.name}</h2>
    <p>
      <del class="old">${V.old} ₸</del>
      <strong class="new">${V.price} ₸</strong>
      <span class="badge">−${Math.round((V.old - V.price) / V.old * 100)} %</span>
    </p>
    <button class="fav" type="button" aria-pressed="false">В избранное</button>
  </div>
</article>`,
          'style.css': `.card {
  width: ${V.w}px;
  border-radius: 20px;
  overflow: hidden;
  background: #fff;
}
.photo {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
.body { padding: 24px; }
.body h2 { margin: 0 0 8px; font-size: 22px; }
.old { font-size: 16px; color: #6b7280; }
.new { font-size: 26px; }
.badge { padding: 2px 8px; border-radius: 8px; background: #b91c1c; color: #fff; }
.fav { padding: 12px 24px; border: 0; border-radius: 12px; background: #4f46e5; color: #fff; }
.fav:focus-visible { outline: 3px solid #16181d; outline-offset: 2px; }`,
          'script.js': `const fav = document.querySelector('.fav');
let on = false;

fav.addEventListener('click', () => {
  on = !on;
  fav.setAttribute('aria-pressed', on);
  fav.textContent = on ? 'В избранном' : 'В избранное';
});`
        }),
        variants: [{ name: 'Наушники Air', w: 320, old: 20000, price: 15000 }, { name: 'Колонка Mini', w: 340, old: 25000, price: 20000 }, { name: 'Мышь Pro', w: 360, old: 16000, price: 11200 }],
        questions: (V) => [
          { kind: 'calc', title: 'Высота фото', cfg: { q: `Карточка ${V.w} px, фото 16:9. Высота фото?`, unit: 'px', answer: V.w * 9 / 16, tol: 0.6, hint: 'ширина × 9 ÷ 16', solution: `${V.w} × 9 ÷ 16 = ${V.w * 9 / 16} px.` } },
          { kind: 'calc', title: 'Новая акция', cfg: { q: `Старая цена ${V.old} ₸, скидка 40 %. Новая цена?`, unit: '₸', answer: V.old * 0.6, tol: 0, hint: 'остаётся 60 %', solution: `${V.old} × 0.6 = ${V.old * 0.6} ₸.` } }
        ],
        after: () => 'Приёмка пройдена. Это первая работа, которую можно показать в портфолио.'
      },
      mentor: { hints: ['Сначала весь HTML, потом CSS, потом JS.', 'Почему текст прилип к краю, а фото — нет?', 'Проверьте формулу скидки.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: карточка по слоям',
      caption: 'Структура, стиль и поведение',
      lead: 'Определите, какой слой отвечает за ошибку.',
      scene: {
        title: 'Три слоя страницы', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web10_html', name: 'HTML — структура', desc: 'Что это: заголовок, цена, кнопка', at: [0, 1.0, -0.55], size: [1.5, 1.3, 0.06], c: '#c2410c', t: 'HTML', s: 'структура' },
            { id: 'web10_css', name: 'CSS — вид', desc: 'Размеры, цвета, отступы', at: [0, 1.0, -0.1], size: [1.5, 1.3, 0.05], shape: 'frame', th: 0.2, c: '#1d4ed8', t: 'CSS' },
            { id: 'web10_photo', name: 'Фото 16:9', desc: 'aspect-ratio и object-fit', at: [0, 1.25, 0.2], size: [1.0, 0.42, 0.06], c: '#7c3aed', t: 'фото 16:9' },
            { id: 'web10_price', name: 'Цена', desc: 'del для старой, strong для новой', at: [0, 0.88, 0.2], size: [1.0, 0.22, 0.06], c: '#f8fafc', t: '15 000 ₸  −25 %' },
            { id: 'web10_js', name: 'JS — поведение', desc: 'Переключает aria-pressed и текст', at: [0, 0.58, 0.35], size: [1.0, 0.24, 0.1], c: '#eab308', t: 'JS: избранное' }
          ]
        },
        steps: [
          { t: 'Структура', d: 'Без CSS страница некрасивая, но понятная.', hl: ['web10_html'] },
          { t: 'Вид', d: 'CSS задаёт размеры и цвета, текст не меняет.', hl: ['web10_css'] },
          { t: 'Фото', d: 'Место под фото держит aspect-ratio.', hl: ['web10_photo'] },
          { t: 'Цена', d: 'Смысл несёт тег, размер — стиль.', hl: ['web10_price'] },
          { t: 'Поведение', d: 'JS меняет состояние кнопки.', hl: ['web10_js'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Товар на фото сплющен. Какой слой чинить?', part: 'web10_css', explain: 'Нужно object-fit: cover.', why: 'Файл картинки в порядке, ошибка в показе.', options: [{ id: 'web10_js', name: 'JS — поведение' }, { id: 'web10_css', name: 'CSS — вид' }, { id: 'web10_html', name: 'HTML — структура' }] },
        { t: 'Диктор не сообщает, что цена старая. Какой слой?', part: 'web10_html', explain: 'Нужен тег del, а не только зачёркивание.', why: 'Диктор читает структуру, а не вид.', options: [{ id: 'web10_photo', name: 'Фото' }, { id: 'web10_css', name: 'CSS — вид' }, { id: 'web10_html', name: 'HTML — структура' }] },
        { t: 'После второго нажатия текст не возвращается. Какой слой?', part: 'web10_js', explain: 'Состояние не переворачивается.', why: 'Ошибка появляется после действия.', options: [{ id: 'web10_js', name: 'JS — поведение' }, { id: 'web10_price', name: 'Цена' }, { id: 'web10_html', name: 'HTML — структура' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: сдача заказчику',
      brief: 'Заказчик смотрит карточку. Ответьте как специалист.',
      kind: 'scenario',
      cfg: {
        start: 'a',
        nodes: {
          a: { text: 'Заказчик: «Название "Беспроводные наушники с шумоподавлением" ломает карточку».', options: [
            { t: 'Уменьшаю шрифт до 9 px', ok: false, explain: 'Название станет нечитаемым.', to: 'b' },
            { t: 'Даю тексту переноситься и проверяю высоту карточек', ok: true, explain: 'Длина текста не должна ломать блок.', to: 'b' }] },
          b: { text: '«Поставьте старую цену 40 000, хотя мы так никогда не продавали».', options: [
            { t: 'Ставлю: заказчик прав', ok: false, explain: 'Это обман покупателя.', to: 'c' },
            { t: 'Отказываюсь и предлагаю метку «Новинка»', ok: true, explain: 'Внимание есть, обмана нет.', to: 'c' }] },
          c: { text: '«Рамка при нажатии Tab некрасивая, уберите».', options: [
            { t: 'Убираю outline', ok: false, explain: 'Человек с клавиатурой потеряет место.', to: 'bad' },
            { t: 'Делаю рамку в цвет сайта через :focus-visible', ok: true, explain: 'Мышь её не увидит, клавиатура увидит.', to: 'good' }] },
          good: { end: 'good', text: 'Карточка принята: держит длинный текст, честная цена, видимый фокус.' },
          bad: { end: 'bad', text: 'Проверка доступности вернула работу на доработку.' }
        }
      }
    },
    {
      type: 'practice',
      title: 'Практика: отчёт о сдаче',
      task: '<p>Напишите отчёт по заказу №171:</p><ol><li>Что сделано в HTML, CSS и JS.</li><li>Расчёт скидки 20 000 → 15 000.</li><li>Как фото держит форму.</li><li>Как работает кнопка «В избранное».</li><li>Что проверено перед сдачей и что ещё не готово.</li></ol>',
      data: [['Карточка', '320 px, отступ 24'], ['Фото', '16:9, исходник 1:1'], ['Цены', '20 000 → 15 000 ₸'], ['Не сделано', 'избранное не сохраняется после обновления страницы']],
      criteria: [
        { text: 'Три слоя: структура, вид, поведение', keys: ['html', 'css', 'js|javascript'], need: 1 },
        { text: '5 000 ÷ 20 000 = 25 %', keys: ['25', '5000|5 000|20000|20 000'], need: 1 },
        { text: 'aspect-ratio 16/9 и object-fit', keys: ['aspect|16', 'object-fit|cover|обрез'], need: 1 },
        { text: 'Клик меняет состояние, текст и aria-pressed', keys: ['aria-pressed|состоян', 'текст|избранном'], need: 1 },
        { text: 'Проверено: Tab, размеры; честно: не сохраняется после обновления', keys: ['tab|клавиат|фокус|размер', 'сохран|обновлен'], need: 1 }
      ],
      rubric: { expected: 'три слоя, 25 %, 16:9 + cover, aria-pressed, честно о несохранении', must_not: 'умолчать о недоделке' },
      hints: ['Разделите на старую цену.', 'Какие два свойства отвечают за фото?', 'Что произойдёт с избранным после F5?'],
      min_words: 50,
      placeholder: '1. Сделано: …\n2. Скидка: …\n3. Фото: …\n4. Кнопка: …\n5. Проверено и не готово: …'
    },
    {
      type: 'review',
      title: 'Итог первой части',
      questions: [
        { q: 'В каком порядке собирать карточку?', options: ['JS → CSS → HTML', 'CSS → JS → HTML', 'HTML → CSS → JS', 'Порядок не важен'], correct: 2, why: ['Нечего оживлять.', 'Нечего оформлять.', 'Каждый слой опирается на предыдущий.', 'Обратный порядок даёт переделки.'] },
        { q: 'Скидка: было 12 000, стало 9 000.', options: ['33 %', '25 %', '30 %', '75 %'], correct: 1, why: ['Делили на новую цену.', '3 000 ÷ 12 000.', '30 % — это 3 600.', 'Это оставшаяся доля.'] },
        { q: 'Зачем aria-pressed?', options: ['Для цвета', 'Для скорости', 'Для поиска Google', 'Чтобы диктор сообщил, включена ли кнопка'], correct: 3, why: ['Цвет задаёт CSS.', 'На скорость не влияет.', 'Поиску это не нужно.', 'Иначе состояние видно только глазами.'] },
        { q: 'Чем cover отличается от contain?', options: ['cover обрезает края, contain оставляет поля', 'Ничем', 'cover сплющивает', 'contain увеличивает файл'], correct: 0, why: ['Оба сохраняют пропорции.', 'Результат разный.', 'Сплющивает fill.', 'Файл тот же.'] },
        { q: 'Что говорить заказчику о недоделке?', options: ['Ничего', 'Сказать сразу и назвать срок', 'Надеяться, что не заметит', 'Обвинить браузер'], correct: 1, why: ['Он найдёт её сам, и доверие пропадёт.', 'Так сохраняется доверие.', 'Заметит покупатель.', 'Браузер ни при чём.'] }
      ],
      predict_reveal: 'Начинают со структуры: пока неизвестно, что есть на карточке, нечего оформлять и оживлять.',
      repeat: [{ t: 'Честная скидка — шаг 3', block: 'theory' }, { t: 'Приёмка карточки', block: 'lab' }]
    }
  ]
});
