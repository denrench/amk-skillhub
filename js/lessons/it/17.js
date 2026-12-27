/*
 * IT · Урок 17. Безопасность страницы
 */
AMKLessonV2.define({
  spec: 'it',
  num: 17,
  title: 'Безопасность: чужой код в отзывах',
  level: 'Средний',
  minutes: 50,
  goal: 'Научиться защищать страницу от XSS, понимать CSRF и хранить пароли и сессии правильно.',
  sources: ['OWASP Cheat Sheet Series: XSS Prevention, CSRF Prevention, Password Storage', 'MDN: Content-Security-Policy, SameSite, HttpOnly', 'WHATWG DOM: textContent'],
  blocks: [
    {
      type: 'intro',
      title: 'Отзыв, который управляет сайтом',
      case: { who: 'Заказ №229', where: 'Магазин мебели, страница отзывов', text: '«Кто-то оставил отзыв, и теперь у всех посетителей вылезает окно "Введите пароль ещё раз". Мы такого не писали!»', data: [['Вывод отзыва', 'innerHTML'], ['В тексте отзыва', 'тег с обработчиком onerror'], ['Cookie входа', 'без HttpOnly'], ['Пострадали', 'все, кто открыл страницу']] },
      goal: 'Вы закроете дыру и разберётесь, какие ещё двери проверить.',
      outcomes: ['видеть место, где данные становятся кодом;', 'выводить чужой текст безопасно;', 'проверять ссылки;', 'объяснять CSRF, HttpOnly и хеш пароля.'],
      predict: { q: 'Почему текст отзыва смог выполниться как код?', options: ['Сайт взломали через роутер', 'innerHTML разобрал его как разметку', 'Отзыв был слишком длинным', 'Устарел монитор'] }
    },
    {
      type: 'mission',
      title: 'Закрыть отзывы',
      role: 'Разработчик, отвечающий за безопасность',
      task: 'Перепишите вывод отзывов так, чтобы любой текст оставался текстом, а опасные ссылки не работали.',
      deliverable: 'script.js, который выдерживает проверочные отзывы.',
      tools: ['Редактор кода', 'Набор проверочных отзывов', 'Список правил OWASP'],
      safety: ['Проверяю защиту только на своём сайте или с письменного разрешения.', 'Чужие данные, найденные при проверке, не копирую и не публикую.', 'О найденной дыре сообщаю владельцу, а не в чат.', 'После утечки меняю пароли и завершаю все сессии.']
    },
    {
      type: 'theory',
      title: 'Данные не должны становиться кодом',
      steps: [
        { h: 'XSS', html: '<p><b>XSS</b> — чужой код выполняется на вашей странице от имени посетителя. Он может читать страницу, нажимать кнопки, рисовать поддельные окна.</p><pre>box.innerHTML = review.text;    // опасно\nbox.textContent = review.text;  // безопасно</pre><p><code>innerHTML</code> разбирает строку как разметку. <code>textContent</code> вставляет её буквами.</p>', check: { q: 'Человек честно написал: «Диван &lt;b&gt;супер&lt;/b&gt;». Что покажет textContent?', options: ['Жирное «супер»', 'Пустоту', 'Ошибку', 'Буквы «&lt;b&gt;супер&lt;/b&gt;» как есть'], correct: 3, why: ['Так сделал бы innerHTML.', 'Текст никуда не денется.', 'Ошибки нет.', 'Любой текст остаётся текстом.'] } },
        { h: 'Опасны и ссылки', html: '<p>Адрес из данных тоже проверяют. Ссылка вида <code>javascript:…</code> запускает код по клику, даже если текст вставлен безопасно.</p><pre>const url = new URL(site, location.href);\nif (url.protocol === "https:" || url.protocol === "http:") {\n  a.href = url.href;\n}</pre><p>Разрешают <b>список хорошего</b>, а не запрещают список плохого: плохое всегда придумают новое.</p>', check: { q: 'Какой подход надёжнее?', options: ['Разрешить только http и https', 'Удалить слово script', 'Запретить букву j', 'Проверять длину адреса'], correct: 0, why: ['Всё остальное не пройдёт само.', 'Код бывает и без этого слова.', 'Сломаются обычные адреса.', 'Опасный адрес бывает коротким.'] } },
        { h: 'CSRF и cookie', html: '<p><b>CSRF</b>: вы вошли в банк, открыли чужой сайт, а он тайно отправил форму в банк. Браузер сам приложил cookie входа.</p><ul><li><code>SameSite=Lax</code> — cookie не уходит с чужой формой POST;</li><li><b>CSRF-токен</b> — случайная строка в форме, чужой сайт её не знает;</li><li><code>HttpOnly</code> — cookie не прочитает JavaScript;</li><li><code>Secure</code> — только по HTTPS.</li></ul>', check: { q: 'Какой флаг не даёт скрипту прочитать cookie входа?', options: ['SameSite', 'Secure', 'HttpOnly', 'Path'], correct: 2, why: ['Он про запросы с чужих сайтов.', 'Он про шифрованный канал.', 'Cookie уходит на сервер, но скрипту не видна.', 'Он ограничивает адреса.'] } },
        { h: 'Пароли и второй рубеж', html: '<p>Пароль не хранят и не шифруют, а <b>хешируют</b> медленным алгоритмом с солью: Argon2id, bcrypt. Утекла база — пароли всё равно нужно подбирать.</p><p><b>CSP</b> — заголовок, который разрешает скрипты только из своих файлов. Если дыра осталась, чужой код чаще всего не запустится. Это второй замок, а не замена первого.</p>', check: { q: 'Сайт прислал на почту ваш старый пароль. О чём это говорит?', options: ['О хорошем сервисе', 'Пароль хранят так, что его можно прочитать', 'О хеше', 'Ни о чём'], correct: 1, why: ['Это тревожный знак.', 'Хеш нельзя превратить обратно. Правильно — ссылка для нового пароля.', 'Из хеша пароль не восстановить.', 'Это явная ошибка хранения.'] } }
      ],
      mentor: { explain: 'Представьте диктора, который читает записки слушателей. textContent — читает вслух любые слова. innerHTML — выполняет написанное: «выключите свет», и диктор идёт выключать. Записки пишут чужие люди.', exercise: 'Выпишите все места вашего сайта, куда попадает чужой текст: имя, поиск, отзыв, адрес, имя файла.' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: безопасные отзывы',
      caption: 'Песочница закрыта: проверочный код не выйдет за её пределы',
      task: 'Перепишите функцию <code>addReview</code>. Обычные отзывы должны выглядеть как раньше.',
      code: {
        height: 440, width: 640,
        files: [
          { name: 'script.js', start: () => `const list = document.querySelector('#reviews');

function addReview({ name, text, site }) {
  list.innerHTML += \`
    <article>
      <h3>\${name}</h3>
      <p>\${text}</p>
      <a href="\${site}">Сайт автора</a>
    </article>\`;
}

reviews.forEach(addReview);` },
          { name: 'index.html', ro: true, start: () => `<main>
  <h1>Отзывы</h1>
  <!-- массив reviews приходит с сервера: { name, text, site } -->
  <section id="reviews"></section>
</main>` }
        ],
        base: 'body{background:#eef0f6}main{max-width:540px;margin:20px auto;padding:0 16px}article{background:#fff;border-radius:14px;padding:14px 18px;margin:12px 0;overflow-wrap:anywhere}h3,p{margin:0 0 6px}h3{font-size:18px}',
        pre: (V) => `const reviews = ${JSON.stringify([{ name: V.name, text: V.text, site: 'https://example.com/' + V.slug }, { name: 'Проверка', text: V.bad, site: 'https://example.com/test' }]).replace(/</g, '\\u003c')};`,
        tests: [
          { id: 'n', t: 'Обычный отзыв на месте: имя в h3, текст в p', hint: 'Создайте article, h3 и p через document.createElement.', run: async (V, t) => { const a = t.$$('#reviews article'); if (a.length !== 2) return `Отзывов ${a.length}, а пришло 2`; const h = a[0].querySelector('h3'); const p = a[0].querySelector('p'); return (h && p && h.textContent === V.name && p.textContent === V.text) || `Имя «${h ? h.textContent : '—'}», текст «${p ? p.textContent : '—'}»`; } },
          { id: 'x', t: 'Чужой код из отзыва не выполнился', hint: 'p.textContent = text вместо innerHTML', run: async (V, t) => { await t.wait(250); return window.__pwned ? 'Код из отзыва выполнился! Он мог сделать что угодно от имени посетителя' : (t.$$('#reviews article').length > 0 || 'Отзывы не показаны'); } },
          { id: 's', t: 'Подозрительный отзыв показан буквами, ничего не потеряно', hint: 'Не вырезайте теги: просто вставьте весь текст через textContent.', run: async (V, t) => { const a = t.$$('#reviews article')[1]; const p = a && a.querySelector('p'); return (p && p.textContent === V.bad) || `Показано: «${p ? p.textContent : 'ничего'}»`; } },
          { id: 'nm', t: 'Имя автора тоже защищено', hint: 'h3.textContent = name', run: async (V, t) => { addReview({ name: '<img src=data:, onerror="window.__pwned=2">', text: 'ок', site: 'https://example.com/' }); await t.wait(250); const h = [...document.querySelectorAll('#reviews h3')].pop(); if (window.__pwned === 2) return 'Код в имени выполнился'; return h.textContent.includes('onerror') || 'Имя потеряно'; } },
          { id: 'u', t: 'Хорошая ссылка работает', hint: 'a.href = url.href, если протокол http: или https:', run: async (V, t) => { const a = t.$('#reviews article a'); return (a && a.href === 'https://example.com/' + V.slug) || 'Ссылка обычного отзыва пропала'; } },
          { id: 'js', t: 'Ссылка с кодом вместо адреса не попадает на страницу', hint: 'new URL(site).protocol — разрешите только http: и https:. Неверный адрес бросит ошибку: поймайте её.', run: async (V, t) => { for (const s of ['javascript:window.__pwned=3', ' JaVaScRiPt:window.__pwned=3', 'data:text/html,1']) { const n = t.$$('#reviews article').length; try { addReview({ name: 'a', text: 'b', site: s }); } catch (e) { return 'Функция упала на адресе «' + s + '»: отзыв потерян'; } const all = t.$$('#reviews article'); if (all.length !== n + 1) return 'Отзыв с плохой ссылкой пропал целиком: уберите только ссылку'; const a = all[n].querySelector('a[href]'); if (a && !/^https?:$/.test(a.protocol)) return `Опасный адрес прошёл: ${a.protocol}`; } return true; } },
          { id: 'q', t: 'Кавычка в адресе не ломает разметку', hint: 'Свойство a.href само обращается с кавычками правильно.', run: async (V, t) => { try { addReview({ name: 'a', text: 'b', site: 'https://example.com/" onmouseover="window.__pwned=4' }); } catch (e) { return 'Функция упала: ' + e.message; } const a = [...document.querySelectorAll('#reviews article')].pop().querySelector('a'); return !a || !a.hasAttribute('onmouseover') || 'Из адреса получился обработчик onmouseover'; } }
        ],
        solution: () => ({ 'script.js': `const list = document.querySelector('#reviews');

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch (e) {
    return null;
  }
}

function addReview({ name, text, site }) {
  const card = document.createElement('article');
  const title = document.createElement('h3');
  const body = document.createElement('p');
  title.textContent = name;
  body.textContent = text;
  card.append(title, body);

  const href = safeUrl(site);
  if (href) {
    const link = document.createElement('a');
    link.href = href;
    link.rel = 'nofollow noopener';
    link.textContent = 'Сайт автора';
    card.append(link);
  }
  list.append(card);
}

reviews.forEach(addReview);` }),
        variants: [
          { name: 'Алия', text: 'Диван удобный, привезли за 2 дня', slug: 'aliya', bad: 'Отлично <img src=data:, onerror="window.__pwned=1">' },
          { name: 'Тимур', text: 'Стол шире, чем 120 см, всё честно', slug: 'timur', bad: '<svg onload="window.__pwned=1"></svg> Хороший магазин' },
          { name: 'Olga & Co', text: 'Цена < 50 000, а качество высокое', slug: 'olga', bad: 'Беру <b>второй</b> раз <img src=data:, onerror="window.__pwned=1">' }
        ],
        questions: () => [
          { kind: 'quiz', title: 'Половина защиты', cfg: { q: 'Коллега предлагает: text.replace("&lt;script&gt;", ""). Достаточно?', options: ['Да', 'Да, если повторить дважды', 'Да, для отзывов', 'Нет: код запускается и через атрибуты, без тега script'], correct: 3, why: ['В проверочном отзыве тега script нет, а код сработал.', 'Обход останется.', 'Отзывы и есть место атаки.', 'Поэтому вставляют текстом, а не вычищают.'] } },
          { kind: 'match', title: 'Угроза и защита', cfg: { prompt: 'Соедините:', pairs: [['Чужой код в отзыве (XSS)', 'textContent и CSP'], ['Форма с чужого сайта (CSRF)', 'SameSite и CSRF-токен'], ['Утечка базы паролей', 'Argon2id или bcrypt с солью'], ['Подбор пароля', 'Ограничение попыток и второй фактор'], ['Кража cookie скриптом', 'HttpOnly']], explain: 'Одна защита закрывает одну дверь. Поэтому их ставят вместе.' } }
        ],
        after: () => 'Правило на всю жизнь: чужие данные — это текст, пока не доказано обратное.'
      },
      mentor: { hints: ['Найдите место, где строка превращается в разметку.', 'Создавайте элементы по одному.', 'Для ссылки вынесите проверку в отдельную функцию с try/catch.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: рубежи защиты',
      caption: 'Путь чужого текста',
      lead: 'Покажите рубеж, который останавливает угрозу.',
      scene: {
        title: 'Отзыв проходит через рубежи', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web17_in', name: 'Чужой ввод', desc: 'Отзыв, имя, адрес, параметр ссылки', at: [-1.45, 1.15, 0.1], size: [0.6, 0.5, 0.12], c: '#b91c1c', t: 'ввод', s: 'чужой текст' },
            { id: 'web17_srv', name: 'Проверка на сервере', desc: 'Длина, тип, права, лимит попыток', at: [-0.7, 1.15, 0], size: [0.55, 0.9, 0.12], c: '#b45309', t: 'сервер', s: 'проверка' },
            { id: 'web17_txt', name: 'Вывод как текст', desc: 'textContent: теги остаются буквами', at: [0.02, 1.15, 0], size: [0.6, 0.9, 0.12], c: '#15803d', t: 'textContent' },
            { id: 'web17_csp', name: 'CSP', desc: 'Скрипты только из своих файлов', at: [0.72, 1.15, 0], size: [0.5, 0.9, 0.12], c: '#0e7490', t: 'CSP' },
            { id: 'web17_ck', name: 'Cookie HttpOnly, SameSite', desc: 'Не читается скриптом, не уходит с чужой формой', at: [1.42, 1.15, 0], size: [0.62, 0.9, 0.12], c: '#7c3aed', t: 'cookie', s: 'HttpOnly' }
          ],
          links: [['web17_in', 'web17_srv', '#f87171', true], ['web17_srv', 'web17_txt', '#fbbf24', true], ['web17_txt', 'web17_csp', '#4ade80', true], ['web17_csp', 'web17_ck', '#4ade80', true]]
        },
        steps: [
          { t: 'Ввод', d: 'Всё, что пришло снаружи, считается чужим.', hl: ['web17_in'] },
          { t: 'Сервер', d: 'Отсекает невозможное: слишком длинное, не тот тип.', hl: ['web17_srv'] },
          { t: 'Вывод', d: 'Главный рубеж против XSS: вставить как текст.', hl: ['web17_txt'] },
          { t: 'CSP', d: 'Если дыра осталась, чужой скрипт обычно не запустится.', hl: ['web17_csp'] },
          { t: 'Cookie', d: 'Даже при XSS cookie входа не прочитать.', hl: ['web17_ck'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Главный рубеж против кода в отзыве?', part: 'web17_txt', explain: 'Данные не превращаются в разметку.', why: 'Нужен рубеж, где текст вставляют на страницу.', options: [{ id: 'web17_ck', name: 'Cookie' }, { id: 'web17_txt', name: 'Вывод как текст' }, { id: 'web17_srv', name: 'Проверка на сервере' }] },
        { t: 'Что помешает форме с чужого сайта использовать ваш вход?', part: 'web17_ck', explain: 'SameSite не отправит cookie.', why: 'Вход подтверждает именно она.', options: [{ id: 'web17_txt', name: 'Вывод как текст' }, { id: 'web17_in', name: 'Чужой ввод' }, { id: 'web17_ck', name: 'Cookie HttpOnly, SameSite' }] },
        { t: 'Второй замок: дыра осталась, но чужой скрипт не запустился. Что сработало?', part: 'web17_csp', explain: 'CSP разрешает только свои скрипты.', why: 'Ищите правило о том, откуда берутся скрипты.', options: [{ id: 'web17_csp', name: 'CSP' }, { id: 'web17_srv', name: 'Проверка на сервере' }, { id: 'web17_ck', name: 'Cookie' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: первый час после атаки',
      brief: 'Вы заметили чужой код на сайте. Решайте быстро.',
      kind: 'scenario',
      cfg: {
        start: 'a',
        nodes: {
          a: { text: 'На странице отзывов всплывает поддельное окно с паролем.', options: [
            { t: 'Закрываю страницу отзывов и сохраняю копию опасного отзыва', ok: true, explain: 'Новые люди не пострадают, а улика останется.', to: 'b' },
            { t: 'Удаляю отзыв и никому не говорю', ok: false, explain: 'Дыра открыта, люди не знают об опасности.', to: 'b' }] },
          b: { text: 'Дыра найдена: innerHTML. Что дальше?', options: [
            { t: 'Запрещаю слово «пароль» в отзывах', ok: false, explain: 'Код можно написать другими словами.', to: 'c' },
            { t: 'Меняю вывод на textContent и ищу innerHTML по всему проекту', ok: true, explain: 'Такая же ошибка обычно есть и в других местах.', to: 'c' }] },
          c: { text: 'Часть людей ввела пароль в поддельное окно.', options: [
            { t: 'Молчу, чтобы не портить репутацию', ok: false, explain: 'Люди используют тот же пароль в других местах.', to: 'bad' },
            { t: 'Завершаю все сессии, прошу сменить пароль и честно объясняю', ok: true, explain: 'Чем раньше люди узнают, тем меньше ущерб.', to: 'good' }] },
          good: { end: 'good', text: 'Дыра закрыта, люди предупреждены, правило добавлено в проверку кода.' },
          bad: { end: 'bad', text: 'Через неделю о случившемся рассказали посетители, и доверие потеряно.' }
        }
      }
    },
    {
      type: 'practice',
      title: 'Практика: отчёт об уязвимости',
      task: '<p>Напишите отчёт по заказу №229 для владельца магазина:</p><ol><li>Что произошло, простыми словами.</li><li>Причина в коде и исправление.</li><li>Почему нельзя просто вырезать слово script.</li><li>Какие cookie-флаги нужны и что даёт каждый.</li><li>Что сделать для пострадавших и как хранить пароли.</li></ol>',
      data: [['Код', 'innerHTML += review.text'], ['Отзыв', 'картинка с onerror'], ['Cookie', 'без HttpOnly и SameSite'], ['Пароли', 'открытым текстом']],
      criteria: [
        { text: 'Чужой текст выполнился как код у посетителей (XSS)', keys: ['xss|чужой|код', 'посетител|браузер|страниц'], need: 1 },
        { text: 'innerHTML → textContent', keys: ['innerhtml', 'textcontent'], need: 1 },
        { text: 'Код запускается и через атрибуты: onerror', keys: ['onerror|атрибут|обработчик|другие способ|другими способ|без script'], need: 1 },
        { text: 'HttpOnly — не читает скрипт, SameSite — против чужих форм', keys: ['httponly', 'samesite'], need: 1 },
        { text: 'Сменить пароли, завершить сессии; хеш с солью', keys: ['смен|сброс', 'хеш|argon|bcrypt|соль'], need: 1 }
      ],
      rubric: { expected: 'XSS, textContent, атрибуты, HttpOnly и SameSite, хеширование и смена паролей', must_not: 'хранить пароли открыто или скрыть случай' },
      hints: ['Кто исполнил код: сервер или браузер посетителя?', 'Был ли в отзыве тег script?', 'Можно ли из хеша получить пароль?'],
      min_words: 50,
      placeholder: '1. Что произошло: …\n2. Причина: …\n3. Почему не вырезать: …\n4. Cookie: …\n5. Люди и пароли: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'Где выполняется код при XSS?', options: ['В браузере посетителя', 'На сервере', 'В роутере', 'В базе данных'], correct: 0, why: ['Поэтому он действует от имени посетителя.', 'Сервер лишь передал текст.', 'Он ни при чём.', 'Там он хранится как текст.'] },
        { q: 'Зачем соль в хеше пароля?', options: ['Для вкуса', 'Чтобы пароль был короче', 'Одинаковые пароли дают разные хеши', 'Чтобы расшифровать'], correct: 2, why: ['Это случайные данные.', 'Длина пароля та же.', 'Готовые таблицы подбора не помогут.', 'Хеш не расшифровывают.'] },
        { q: 'Можно ли проверять чужой сайт на дыры «ради пользы»?', options: ['Да, если ничего не ломать', 'Да, ночью', 'Да, если рассказать друзьям', 'Только с разрешения владельца'], correct: 3, why: ['Без разрешения это нарушение закона.', 'Время не важно.', 'Это сделает хуже.', 'Письменное согласие и границы проверки.'] },
        { q: 'Когда innerHTML допустим?', options: ['Для любого отзыва', 'Для своей постоянной разметки без чужих данных', 'Для имени пользователя', 'Для адреса из ссылки'], correct: 1, why: ['Отзыв пишет чужой человек.', 'Чужого текста внутри нет.', 'Имя тоже чужой ввод.', 'Адрес может подделать любой.'] },
        { q: 'Что делает CSP?', options: ['Шифрует базу', 'Ускоряет сайт', 'Ограничивает, откуда можно брать скрипты', 'Проверяет пароль'], correct: 2, why: ['Базу защищают иначе.', 'Скорость та же.', 'Чужой встроенный код не запустится.', 'Это делает сервер.'] }
      ],
      predict_reveal: 'innerHTML разбирает строку как разметку, и обработчик из отзыва сработал. textContent вставляет те же знаки буквами.',
      repeat: [{ t: 'XSS — шаг 1', block: 'theory' }, { t: 'Безопасные отзывы', block: 'lab' }]
    }
  ]
});
