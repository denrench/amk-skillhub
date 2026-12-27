/*
 * IT · Урок 16. fetch и async/await
 * Сервер в лаборатории поддельный, но ведёт себя как настоящий: задержка, коды 404 и 500, обрыв связи.
 */
AMKLessonV2.define({
  spec: 'it',
  num: 16,
  title: 'Запрос к серверу: fetch, ожидание и ошибки',
  level: 'Средний',
  minutes: 50,
  goal: 'Научиться получать данные с сервера и честно показывать загрузку, пустой ответ и ошибку.',
  sources: ['RFC 9110: коды ответа HTTP', 'WHATWG Fetch: response.ok, отклонение при ошибке сети', 'MDN: async/await, try/catch/finally'],
  blocks: [
    {
      type: 'intro',
      title: 'Вечная загрузка',
      case: { who: 'Заказ №220', where: 'Служба доставки, проверка заказа', text: '«Клиент вводит номер — и крутится кружок. Минуту, две… Звонит нам. Оказалось, заказа с таким номером нет, а сайт об этом молчит».', data: [['Ответ сервера', '404'], ['На экране', 'кружок без конца'], ['В консоли', 'Unexpected token < in JSON'], ['Звонков в день', '40']] },
      goal: 'Вы напишете запрос, который умеет сказать правду о результате.',
      outcomes: ['отправлять запрос через <code>fetch</code>;', 'проверять <code>response.ok</code>;', 'различать 404, 500 и обрыв связи;', 'не оставлять человека перед вечной загрузкой.'],
      predict: { q: 'Сервер ответил 404. Попадёт ли fetch в catch?', options: ['Нет: ответ пришёл, это не обрыв связи', 'Да, всегда', 'Только в Chrome', 'Только ночью'] }
    },
    {
      type: 'mission',
      title: 'Проверка заказа',
      role: 'Фронтенд-разработчик',
      task: 'Напишите функцию проверки: загрузка, успех, «не найдено», ошибка сервера, нет связи.',
      deliverable: 'script.js, который понятен человеку в любой ситуации.',
      tools: ['Редактор кода', 'F12 → Network: код и время', 'Учебный сервер с задержкой'],
      safety: ['Не храню секретные ключи в коде страницы: их видит каждый.', 'Не показываю человеку внутренний текст ошибки.', 'Не повторяю запрос оплаты автоматически.', 'Проверяю медленную сеть: Network → Slow 3G.']
    },
    {
      type: 'theory',
      title: 'Вопрос и ответ',
      steps: [
        { h: 'Запрос занимает время', html: '<pre>async function load() {\n  const res = await fetch("/api/orders/17");\n  const order = await res.json();\n  show(order);\n}</pre><p><code>fetch</code> сразу возвращает обещание (<b>Promise</b>), а не данные. <code>await</code> ждёт ответ, страница при этом не замирает. Писать <code>await</code> можно внутри <code>async</code>-функции.</p>', check: { q: 'const data = fetch("/api"). Что лежит в data?', options: ['Данные', 'Обещание, что ответ придёт', 'null', 'Текст ошибки'], correct: 1, why: ['Они ещё в пути.', 'Нужен await, чтобы дождаться.', 'Значение есть.', 'Ошибки пока нет.'] } },
        { h: 'Коды ответа', html: '<ul><li><b>200</b> — всё хорошо, <b>201</b> — создано;</li><li><b>400</b> — запрос неверный, <b>401</b> — войдите, <b>403</b> — нельзя, <b>404</b> — нет такого;</li><li><b>500</b> — сломался сервер.</li></ul><p>4xx — исправлять запрос, 5xx — чинить сервер. <code>res.ok</code> равно true для 200–299.</p>', check: { q: 'Сервер ответил 503. Что сказать человеку?', options: ['«Проверьте номер заказа»', '«Вы ввели неверный пароль»', '«Заказа не существует»', '«Сервис временно не работает, попробуйте позже»'], correct: 3, why: ['Человек ни при чём: 5xx — беда сервера.', 'Это было бы 401.', 'Это было бы 404.', 'Правда и понятное действие.'] } },
        { h: 'Ловим ошибки', html: '<pre>try {\n  const res = await fetch(url);\n  if (res.status === 404) return say("Не найдено");\n  if (!res.ok) throw new Error(res.status);\n  show(await res.json());\n} catch (e) {\n  say("Не получилось. Попробуйте ещё раз");\n} finally {\n  button.disabled = false;\n}</pre><p><code>fetch</code> уходит в <code>catch</code> сам только при обрыве связи. 404 и 500 проверяете вы. <code>finally</code> сработает всегда.</p>', check: { q: 'Где включить кнопку обратно, чтобы сработало и при ошибке?', options: ['Сразу после fetch', 'В начале try', 'В finally', 'Нигде'], correct: 2, why: ['При ошибке до этой строки не дойдёт.', 'Рано: запрос ещё не ушёл.', 'Он выполняется при любом исходе.', 'Кнопка останется выключенной.'] } },
        { h: 'Четыре состояния экрана', html: '<ol><li><b>загрузка</b> — видно, что работа идёт, кнопка выключена;</li><li><b>данные</b>;</li><li><b>пусто</b> — «заказов пока нет»;</li><li><b>ошибка</b> — что случилось и что делать.</li></ol><p>Забытое состояние — это и есть «вечный кружок».</p>', check: { q: 'Зачем выключать кнопку на время запроса?', options: ['Чтобы не ушло два одинаковых запроса', 'Для красоты', 'Чтобы ускорить сервер', 'Чтобы страница закрылась'], correct: 0, why: ['Нетерпеливый второй клик создаст второй заказ.', 'Польза практическая.', 'Скорость та же.', 'Страница остаётся.'] } }
      ],
      mentor: { explain: 'fetch — заказ в кафе. Вам дают номерок (Promise), а не еду. await — вы ждёте, когда позовут. 404 — «такого блюда нет»: официант подошёл и ответил. Обрыв связи — официант не пришёл совсем.', exercise: 'Откройте F12 → Network на любом сайте и найдите ответы с кодами 200, 304 и 404.' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: проверка заказа',
      caption: 'Сервер поддельный: задержка, 404, 500 и обрыв связи настоящие по поведению',
      task: 'Допишите <code>script.js</code>. Адрес: <code>/api/orders/НОМЕР</code>. Результат показывайте в <code>#out</code>.',
      code: {
        height: 340, width: 640,
        files: [
          { name: 'script.js', start: () => `const form = document.querySelector('#form');
const input = document.querySelector('#num');
const button = document.querySelector('#go');
const out = document.querySelector('#out');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  out.textContent = 'Загружаем…';

  const res = fetch('/api/orders/' + input.value);
  const order = res.json();
  out.textContent = order.status;
});` },
          { name: 'index.html', ro: true, start: (V) => `<main>
  <h1>Где мой заказ?</h1>
  <form id="form">
    <label for="num">Номер</label>
    <input id="num" inputmode="numeric" value="${V.id}">
    <button id="go">Проверить</button>
  </form>
  <p id="out" role="status">Есть заказ ${V.id}. Попробуйте и 999.</p>
</main>` }
        ],
        base: 'body{background:#eef0f6}main{max-width:480px;margin:28px auto;background:#fff;border-radius:18px;padding:24px}h1{margin:0 0 14px;font-size:24px}form{display:flex;gap:10px;align-items:center}input{font:16px system-ui;padding:11px;width:110px;border:1px solid #9aa0a6;border-radius:10px}button{font:600 16px system-ui;padding:12px 18px;border:0;border-radius:12px;background:#4f46e5;color:#fff}button:disabled{background:#9aa0a6}#out{font-size:18px;min-height:1.6em}',
        pre: (V) => `window.__srv = { mode: 'ok', calls: [] };
window.fetch = async (url) => {
  __srv.calls.push(String(url));
  const mode = __srv.mode;
  await new Promise((r) => setTimeout(r, 90));
  if (mode === 'net') throw new TypeError('Failed to fetch');
  if (mode === '500') return new Response('<h1>Internal Server Error</h1>', { status: 500 });
  if (String(url).endsWith('/api/orders/${V.id}')) return new Response(JSON.stringify({ id: ${V.id}, status: ${JSON.stringify(V.status)}, eta: ${JSON.stringify(V.eta)} }), { status: 200 });
  return new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
};`,
        tests: [
          { id: 'ld', t: 'Пока ждём, видно «Загружаем…», кнопка выключена', hint: 'button.disabled = true сразу после preventDefault.', run: async (V, t) => { t.$('#go').click(); await t.wait(30); if (!/загруж/i.test(t.$('#out').textContent)) return `На экране «${t.$('#out').textContent}»`; return t.$('#go').disabled || 'Кнопка включена: можно отправить второй запрос'; } },
          { id: 'ok', t: (V) => `Заказ ${V.id}: показаны статус и время`, hint: 'const res = await fetch(…); const order = await res.json(); затем order.status и order.eta', run: async (V, t) => { t.$('#go').click(); await t.wait(200); const s = t.$('#out').textContent; return (s.includes(V.status) && s.includes(V.eta)) || `На экране «${s}», а сервер прислал «${V.status}» и «${V.eta}»`; } },
          { id: '404', t: 'Заказ 999: сказано, что он не найден', hint: 'if (res.status === 404) { out.textContent = "Заказ не найден…"; return; }', run: async (V, t) => { t.$('#num').value = '999'; t.$('#go').click(); await t.wait(200); const s = t.$('#out').textContent; return /не найден|нет заказ|нет так/i.test(s) || `На экране «${s}»`; } },
          { id: '500', t: 'Сбой сервера: просьба попробовать позже, без технического текста', hint: 'if (!res.ok) throw new Error(res.status); а в catch — понятная фраза', run: async (V, t) => { __srv.mode = '500'; t.$('#go').click(); await t.wait(200); const s = t.$('#out').textContent; if (/internal|token|json|error|undefined/i.test(s)) return `Человек видит технический текст: «${s}»`; if (/не найден/i.test(s)) return 'Это неправда: заказ есть, сломался сервер'; return /позже|ещё раз|еще раз|попроб/i.test(s) || `На экране «${s}»`; } },
          { id: 'net', t: 'Нет связи: сообщение есть, загрузка не вечная', hint: 'Оберните запрос в try { … } catch { … }.', run: async (V, t) => { __srv.mode = 'net'; t.$('#go').click(); await t.wait(200); const s = t.$('#out').textContent; if (/загруж/i.test(s)) return 'Вечная загрузка'; return /связ|интернет|сет|позже|ещё раз|еще раз|попроб/i.test(s) || `На экране «${s}»`; } },
          { id: 'fin', t: 'После любой ошибки кнопка снова работает', hint: 'finally { button.disabled = false; }', run: async (V, t) => { __srv.mode = 'net'; t.$('#go').click(); await t.wait(200); if (t.$('#go').disabled) return 'После обрыва кнопка осталась выключенной'; __srv.mode = 'ok'; t.$('#go').click(); await t.wait(200); return t.$('#out').textContent.includes(V.status) || 'Повторный запрос не показал заказ'; } },
          { id: 'emp', t: 'Пустой номер не отправляется на сервер', hint: 'if (!input.value.trim()) { out.textContent = "Введите номер"; return; }', run: async (V, t) => { t.$('#num').value = '  '; t.$('#go').click(); await t.wait(160); if (__srv.calls.length) return 'Ушёл запрос ' + __srv.calls[0]; const s = t.$('#out').textContent; return (/номер/i.test(s) && !/загруж|попробуйте и 999/i.test(s)) || `На экране «${s}»`; } }
        ],
        solution: () => ({ 'script.js': `const form = document.querySelector('#form');
const input = document.querySelector('#num');
const button = document.querySelector('#go');
const out = document.querySelector('#out');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = input.value.trim();
  if (!id) {
    out.textContent = 'Введите номер заказа';
    return;
  }

  button.disabled = true;
  out.textContent = 'Загружаем…';
  try {
    const res = await fetch('/api/orders/' + encodeURIComponent(id));
    if (res.status === 404) {
      out.textContent = 'Заказ не найден. Проверьте номер в СМС';
      return;
    }
    if (!res.ok) throw new Error(res.status);
    const order = await res.json();
    out.textContent = order.status + ', ждите ' + order.eta;
  } catch (err) {
    out.textContent = 'Не получилось узнать. Попробуйте ещё раз через минуту';
  } finally {
    button.disabled = false;
  }
});` }),
        variants: [{ id: 17, status: 'В пути', eta: 'сегодня до 18:00' }, { id: 204, status: 'На складе', eta: 'завтра с 9 до 12' }, { id: 58, status: 'У курьера', eta: 'через 40 минут' }],
        questions: (V) => [
          { kind: 'quiz', title: 'Unexpected token <', cfg: { q: 'Что значит «Unexpected token &lt; in JSON»?', options: ['Вирус', 'Вместо JSON пришла HTML-страница, например ошибка 500', 'Нет интернета', 'Опечатка в CSS'], correct: 1, why: ['Это обычная ошибка разбора.', 'Знак < — начало HTML. Проверяйте res.ok до res.json().', 'Тогда ответа бы не было.', 'CSS в запросе не участвует.'] } },
          { kind: 'match', title: 'Код и действие', cfg: { prompt: `Ответ на запрос заказа ${V.id}. Что делать?`, pairs: [['200', 'Показать заказ'], ['401', 'Предложить войти'], ['404', 'Попросить проверить номер'], ['500', 'Предложить попробовать позже'], ['Ответа нет', 'Проверить интернет']], explain: 'Человеку говорят, что делать, а не номер кода.' } }
        ],
        after: () => 'Настоящий сервер подключается так же: меняется только адрес.'
      },
      mentor: { hints: ['Перед fetch и перед res.json() нужен await.', 'Порядок: проверить номер → выключить кнопку → try → catch → finally.', '404 обрабатывайте отдельно от остальных ошибок.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: путь запроса',
      caption: 'Браузер → сеть → сервер → база и обратно',
      lead: 'Определите, где возникла ошибка.',
      scene: {
        title: 'Один запрос от начала до конца', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web16_br', name: 'Браузер', desc: 'fetch, await, четыре состояния экрана', at: [-1.35, 1.2, 0.1], size: [0.7, 0.6, 0.1], c: '#4f46e5', t: 'браузер', s: 'fetch' },
            { id: 'web16_net', name: 'Сеть', desc: 'Обрыв здесь попадает в catch', at: [-0.45, 1.2, 0.1], size: [0.45, 0.45, 0.3], c: '#475569', t: 'сеть' },
            { id: 'web16_api', name: 'Сервер', desc: 'Решает, какой код вернуть', at: [0.45, 1.2, 0.1], size: [0.65, 0.6, 0.25], c: '#c2410c', t: 'сервер', s: '/api' },
            { id: 'web16_db', name: 'База данных', desc: 'Есть ли запись с таким номером', at: [1.35, 1.2, 0.1], size: [0.6, 0.6, 0.6], shape: 'cyl', c: '#15803d', t: 'база' },
            { id: 'web16_cat', name: 'catch', desc: 'Обрыв связи и ошибки, которые бросили вы', at: [-0.95, 0.5, 0.25], size: [0.7, 0.26, 0.08], c: '#b91c1c', t: 'catch' },
            { id: 'web16_st', name: 'Код ответа', desc: '200, 404, 500: проверяете вы', at: [0.35, 0.5, 0.25], size: [1.0, 0.26, 0.08], c: '#fbbf24', t: '200 404 500' }
          ],
          links: [['web16_br', 'web16_net', '#60a5fa', true], ['web16_net', 'web16_api', '#60a5fa', true], ['web16_api', 'web16_db', '#4ade80', true], ['web16_net', 'web16_cat', '#f87171', true], ['web16_api', 'web16_st', '#fbbf24', true]]
        },
        steps: [
          { t: 'Запрос', d: 'Браузер отправил вопрос и не замер.', hl: ['web16_br', 'web16_net'] },
          { t: 'Сервер', d: 'Разбирает адрес и права.', hl: ['web16_api'] },
          { t: 'База', d: 'Ищет запись. Нет записи — сервер вернёт 404.', hl: ['web16_db'] },
          { t: 'Код', d: 'Ответ пришёл — значит, catch молчит. Код проверяют сами.', hl: ['web16_st'] },
          { t: 'Обрыв', d: 'Ответа нет — fetch бросает ошибку в catch.', hl: ['web16_cat'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Поезд въехал в туннель, ответа нет. Куда попадёт код?', part: 'web16_cat', explain: 'Обрыв связи — единственный случай, когда fetch бросает ошибку сам.', why: 'Ответа не было, кода тоже нет.', options: [{ id: 'web16_st', name: 'Код ответа' }, { id: 'web16_cat', name: 'catch' }, { id: 'web16_db', name: 'База данных' }] },
        { t: 'Номера 999 нет. Кто это обнаружил?', part: 'web16_db', explain: 'Записи нет в базе, и сервер вернул 404.', why: 'Кто хранит список заказов?', options: [{ id: 'web16_br', name: 'Браузер' }, { id: 'web16_net', name: 'Сеть' }, { id: 'web16_db', name: 'База данных' }] },
        { t: 'Что проверяет res.ok?', part: 'web16_st', explain: 'Диапазон 200–299.', why: 'Это часть ответа сервера.', options: [{ id: 'web16_st', name: 'Код ответа' }, { id: 'web16_net', name: 'Сеть' }, { id: 'web16_cat', name: 'catch' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: запрос не проходит',
      brief: 'Данные есть, а страница их не видит. Найдите причину.',
      kind: 'diagnosis',
      cfg: {
        brief: 'Адрес API открывается в браузере, но fetch с сайта падает.',
        budget: 15,
        tests: [
          { id: 'con', t: 'Прочитать консоль', min: 1, result: '«blocked by CORS policy: No Access-Control-Allow-Origin»', useful: true, required: true },
          { id: 'net', t: 'F12 → Network', min: 2, result: 'Запрос ушёл на другой домен, 200, но браузер не отдал ответ', useful: true },
          { id: 'cur', t: 'Открыть адрес напрямую', min: 1, result: 'JSON виден', useful: true },
          { id: 'cash', t: 'Очистить кеш десять раз', min: 10, result: 'Без изменений', useful: false },
          { id: 'off', t: 'Выключить защиту браузера', min: 5, result: 'У вас работает, у посетителей нет', useful: false }
        ],
        answers: [
          { t: 'Сервер выключен', ok: false, explain: 'Он ответил 200.' },
          { t: 'Плохой интернет', ok: false, explain: 'Запрос дошёл.' },
          { t: 'Сервер не разрешил запросы с нашего домена', ok: true, explain: 'Нужен заголовок Access-Control-Allow-Origin на сервере или запрос через свой сервер.' },
          { t: 'Ошибка в JSON', ok: false, explain: 'Он открывается и читается.' }
        ],
        explain: 'CORS настраивает сервер, а не страница. Это защита посетителя: чужой сайт не читает его данные.'
      }
    },
    {
      type: 'practice',
      title: 'Практика: правила для запросов',
      task: '<p>Напишите разбор заказа №220:</p><ol><li>Почему кружок крутился вечно.</li><li>Почему 404 не попал в catch.</li><li>Какие четыре состояния нужны экрану и тексты для них.</li><li>Зачем выключать кнопку и где её включать.</li><li>Что значит «Unexpected token &lt;».</li></ol>',
      data: [['Код', 'нет проверки res.ok'], ['Номер', '999, такого заказа нет'], ['Ответ сервера', '404'], ['Действия клиента', 'нажимал кнопку 5 раз']],
      criteria: [
        { text: 'Ошибка не обработана, экран остался в загрузке', keys: ['не обработ|не провер|не было провер|нет провер|ok', 'загруз|кружок'], need: 1 },
        { text: 'Ответ пришёл; catch — только обрыв связи', keys: ['ответ', 'связ|сет|обрыв'], need: 1 },
        { text: 'Загрузка, данные, пусто, ошибка', keys: ['загруз', 'пуст|не найден|нет заказ', 'ошибк|позже|ещё раз'], need: 1 },
        { text: 'Повторные запросы; включать в finally', keys: ['повтор|два|дважды|нескольк|5 ', 'finally'], need: 1 },
        { text: 'Пришёл HTML вместо JSON', keys: ['html', 'json'], need: 1 }
      ],
      rubric: { expected: 'res.ok, catch только для сети, 4 состояния, finally, HTML вместо JSON', must_not: 'вина клиента' },
      hints: ['Официант подошёл или нет?', 'Какой блок выполняется всегда?', 'С какого знака начинается HTML?'],
      min_words: 50,
      placeholder: '1. Причина: …\n2. 404 и catch: …\n3. Состояния: …\n4. Кнопка: …\n5. Unexpected token: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'Что означает 201?', options: ['Не найдено', 'Сервер сломан', 'Создано', 'Нужен вход'], correct: 2, why: ['Это 404.', 'Это 5xx.', 'Так отвечают на удачный POST.', 'Это 401.'] },
        { q: 'Где лежат секретные ключи?', options: ['На сервере', 'В script.js', 'В комментарии HTML', 'В localStorage'], correct: 0, why: ['Страница видна всем, сервер — нет.', 'Его прочитает каждый.', 'Его видно в исходном коде.', 'Доступен любому скрипту страницы.'] },
        { q: 'Два await подряд для независимых запросов. Как быстрее?', options: ['Три await', 'Убрать await', 'sleep(1000)', 'Promise.all: запросы пойдут одновременно'], correct: 3, why: ['Будет ещё дольше.', 'Получите обещания вместо данных.', 'Это лишняя пауза.', 'Ждать придётся только самый долгий.'] },
        { q: 'Список заказов пуст. Что показать?', options: ['Кружок', '«Заказов пока нет» и ссылку в каталог', 'Ошибку', 'Белый экран'], correct: 1, why: ['Человек решит, что идёт загрузка.', 'Понятно и есть следующий шаг.', 'Ошибки нет.', 'Похоже на поломку.'] },
        { q: 'Можно ли автоматически повторить запрос оплаты после обрыва?', options: ['Нет: деньги могли уже списаться', 'Да, 10 раз', 'Да, если быстро', 'Да, ночью'], correct: 0, why: ['Сначала узнают состояние прошлой оплаты.', 'Можно списать 10 раз.', 'Скорость не спасёт.', 'Время ни при чём.'] }
      ],
      predict_reveal: '404 — это полученный ответ, поэтому catch молчит. Код проверяют сами через res.ok или res.status.',
      repeat: [{ t: 'Ловим ошибки — шаг 3', block: 'theory' }, { t: 'Проверка заказа', block: 'lab' }]
    }
  ]
});
