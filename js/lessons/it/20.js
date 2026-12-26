/*
 * IT · Урок 20. Выпускной проект: заявки в сервисный центр
 */
AMKLessonV2.define({
  spec: 'it',
  num: 20,
  title: 'Выпускной проект: приложение целиком',
  level: 'Продвинутый',
  minutes: 75,
  goal: 'Научиться соединять страницу и сервер: загрузить, добавить, изменить, пережить ошибку и сдать проект.',
  sources: ['RFC 9110: GET, POST, PATCH и коды ответа', 'OWASP: проверка ввода и безопасный вывод', 'web.dev: Core Web Vitals — LCP 2.5 с, INP 200 мс, CLS 0.1'],
  blocks: [
    {
      type: 'intro',
      title: 'Тетрадка больше не справляется',
      case: { who: 'Заказ №250', where: 'Сервисный центр по ремонту техники', text: '«Заявки пишем в тетрадь. Мастера не видят новых, клиенты звонят по три раза, одну стиралку записали дважды. Нужна страница: список, добавить, отметить готовым».', data: [['Заявок в день', '35'], ['Мастеров', '4'], ['Связь в мастерской', 'пропадает'], ['Сервер', 'готов: /api/tickets']] },
      goal: 'Вы соберёте рабочее приложение и защитите его, как на экзамене.',
      outcomes: ['строить приложение вокруг состояния;', 'отправлять данные и показывать ошибки сервера;', 'не создавать двойных записей;', 'проверять проект по списку выпуска.'],
      predict: { q: 'Почему одну стиралку записали дважды?', options: ['Две одинаковые стиралки', 'Дважды нажали кнопку, пока шёл запрос', 'Сервер любит двойки', 'Из-за шрифта'] }
    },
    {
      type: 'mission',
      title: 'Приложение «Заявки»',
      role: 'Разработчик, который отвечает за весь проект',
      task: 'Напишите клиентскую часть: загрузка списка, добавление, смена статуса, счётчик и ошибки.',
      deliverable: 'script.js, который выдерживает медленную сеть, обрыв и враждебный текст.',
      tools: ['Редактор кода', 'Учебный сервер с памятью', 'Список выпуска'],
      safety: ['Чужой текст вывожу только через textContent.', 'Не храню в списке лишние данные клиента.', 'При ошибке не теряю введённое.', 'Перед выпуском прошу другого человека пройти сценарий.']
    },
    {
      type: 'theory',
      title: 'Сборка целого',
      steps: [
        { h: 'Одно состояние — один render', html: '<pre>let tickets = [];\n\nfunction render() {\n  list.replaceChildren(...tickets.map(row));\n  count.textContent = tickets.filter((t) =&gt; !t.done).length;\n}</pre><p>Любое действие идёт по кругу: <b>событие → запрос → состояние → render</b>. Экран никогда не правят по кусочкам, поэтому список и счётчик не расходятся.</p>', check: { q: 'Счётчик показывает 5, а в списке 4 открытых. Причина?', options: ['Счётчик меняют отдельно от списка', 'Плохой шрифт', 'Сервер ошибся в арифметике', 'Список слишком длинный'], correct: 0, why: ['Два источника правды разошлись. Считайте из tickets.', 'Шрифт не меняет число.', 'Число считает страница.', 'Длина ни при чём.'] } },
        { h: 'Отправка', html: '<pre>const res = await fetch("/api/tickets", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ title })\n});</pre><p>201 — берём созданную запись <b>из ответа</b>: в ней есть id. 400 — показываем объяснение сервера рядом с полем и <b>не стираем</b> введённое.</p><p>Кнопку выключаем до ответа, иначе второй клик создаст вторую заявку.</p>', check: { q: 'Сервер вернул 400: «Опишите поломку». Что с полем ввода?', options: ['Очистить', 'Спрятать', 'Оставить текст и показать объяснение', 'Перезагрузить страницу'], correct: 2, why: ['Человеку придётся писать заново.', 'Исправить будет негде.', 'Он поправит и отправит снова.', 'Всё введённое пропадёт.'] } },
        { h: 'Мгновенный ответ и откат', html: '<p>Галочку «готово» ставят <b>сразу</b>, не дожидаясь сервера: так интерфейс кажется быстрым. Но если сервер отказал — <b>возвращают назад</b> и объясняют.</p><pre>ticket.done = !ticket.done; render();\ntry { await save(ticket); }\ncatch { ticket.done = !ticket.done; render(); say("Не сохранилось"); }</pre><p>Для оплаты так не делают: там ждут ответа.</p>', check: { q: 'Связь пропала, галочка осталась стоять. Чем это опасно?', options: ['Ничем', 'Батарея сядет', 'Изменится цвет', 'Мастер уверен, что сохранено, а на сервере старое'], correct: 3, why: ['Экран врёт человеку.', 'Нагрузка та же.', 'Дело не в виде.', 'Поэтому нужен откат и сообщение.'] } },
        { h: 'Список выпуска', html: '<ul><li>работает с клавиатуры и на 375 px;</li><li>загрузка, пусто, ошибка — у каждого экрана;</li><li>LCP до 2.5 с, INP до 200 мс, CLS до 0.1;</li><li>нет секретов в коде, чужой текст безопасен;</li><li>есть резервная копия базы и инструкция;</li><li>другой человек прошёл сценарий без подсказок.</li></ul>', check: { q: 'INP равен 450 мс. Что это значит?', options: ['Страница весит 450 КБ', 'Ответ на нажатие запаздывает, норма до 200 мс', 'Сайт открывается 450 секунд', 'Всё отлично'], correct: 1, why: ['INP — это время, а не вес.', 'Человек замечает задержку. Уменьшайте работу в обработчиках.', 'Это миллисекунды.', 'Больше 200 мс — уже не хорошо.'] } }
      ],
      mentor: { explain: 'Приложение — диспетчерская. Состояние — доска с заявками, render — человек, который переписывает доску на табло, сервер — архив. Если кто-то правит табло мимо доски, начинается путаница.', exercise: 'Нарисуйте круг «событие → запрос → состояние → render» для кнопки «удалить».' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: заявки',
      caption: 'Учебный сервер помнит заявки, умеет отказывать и терять связь',
      task: 'Напишите <code>script.js</code>. Сервер: <code>GET /api/tickets</code>, <code>POST /api/tickets {title}</code>, <code>PATCH /api/tickets/ID {done}</code>.',
      code: {
        height: 520, width: 640,
        files: [
          { name: 'script.js', start: () => `const list = document.querySelector('#list');
const count = document.querySelector('#count');
const form = document.querySelector('#form');
const title = document.querySelector('#title');
const add = document.querySelector('#add');
const msg = document.querySelector('#msg');

let tickets = [];

// Строка списка: <li><label><input type="checkbox"> текст</label></li>
function render() {
}

async function load() {
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  list.innerHTML += '<li>' + title.value + '</li>';
});

load();` },
          { name: 'index.html', ro: true, start: () => `<main>
  <h1>Заявки <small>открыто: <b id="count">—</b></small></h1>
  <form id="form">
    <label for="title">Что сломалось</label>
    <input id="title" autocomplete="off">
    <button id="add">Добавить</button>
  </form>
  <p id="msg" role="status"></p>
  <ul id="list"></ul>
</main>` }
        ],
        base: 'body{background:#eef0f6}main{max-width:540px;margin:20px auto;background:#fff;border-radius:18px;padding:24px}h1{margin:0 0 14px;font-size:26px}h1 small{font-size:16px;font-weight:400;color:#4b5563}form{display:grid;grid-template-columns:1fr auto;gap:8px}form label{grid-column:1/-1;font-weight:600}#title{font:16px system-ui;padding:11px;border:1px solid #9aa0a6;border-radius:10px;min-width:0}button{font:600 16px system-ui;padding:12px 18px;border:0;border-radius:12px;background:#4f46e5;color:#fff}button:disabled{background:#9aa0a6}#msg{min-height:1.5em;margin:10px 0;color:#b91c1c}ul{list-style:none;margin:0;padding:0}li{border-bottom:1px solid #e5e7eb;overflow-wrap:anywhere}li label{display:flex;gap:10px;padding:12px 0}input[type=checkbox]{width:22px;height:22px;flex:none}',
        pre: (V) => `window.__srv = { mode: 'ok', calls: [], items: ${JSON.stringify(V.items)}, next: 100 };
window.fetch = async (url, o) => {
  o = o || {};
  const method = (o.method || 'GET').toUpperCase();
  const S = window.__srv; const mode = S.mode;
  let body = {}; try { body = o.body ? JSON.parse(o.body) : {}; } catch (e) {}
  S.calls.push({ method, url: String(url), body });
  await new Promise((r) => setTimeout(r, 70));
  const send = (status, x) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });
  if (mode === 'net') throw new TypeError('Failed to fetch');
  if (mode === '500') return new Response('<h1>500</h1>', { status: 500 });
  const m = String(url).match(/^\\/api\\/tickets(?:\\/(\\d+))?$/);
  if (!m) return send(404, { error: 'Нет такого адреса' });
  if (method === 'GET' && !m[1]) return send(200, S.items);
  if (method === 'POST' && !m[1]) {
    const t = String(body.title || '').trim();
    if (t.length < 5) return send(400, { error: 'Опишите поломку: минимум 5 букв' });
    const x = { id: S.next++, title: t, done: false }; S.items.push(x); return send(201, x);
  }
  if (method === 'PATCH' && m[1]) {
    const x = S.items.find((i) => i.id === Number(m[1]));
    if (!x) return send(404, { error: 'Заявка не найдена' });
    if (typeof body.done !== 'boolean') return send(400, { error: 'done должно быть true или false' });
    x.done = body.done; return send(200, x);
  }
  return send(405, { error: 'Метод не поддержан' });
};`,
        tests: [
          { id: 'ld', t: 'При открытии загружены заявки, галочки и счётчик верные', hint: 'load(): tickets = await res.json(); render(). Счётчик: tickets.filter((t) => !t.done).length', run: async (V, t) => { await t.wait(200); const li = t.$$('#list li'); if (li.length !== V.items.length) return `Строк ${li.length}, а заявок ${V.items.length}`; for (let i = 0; i < li.length; i++) { const c = li[i].querySelector('input[type=checkbox]'); if (!li[i].textContent.includes(V.items[i].title)) return `Нет текста «${V.items[i].title}»`; if (!c || c.checked !== V.items[i].done) return `Галочка «${V.items[i].title}» неверная`; } const n = V.items.filter((x) => !x.done).length; return t.$('#count').textContent.trim() === String(n) || `Счётчик «${t.$('#count').textContent}», а открытых ${n}`; } },
          { id: 'ad', t: 'Новая заявка: ушла на сервер, появилась в списке, поле очищено', hint: 'POST с JSON.stringify({ title: title.value }), затем tickets.push(await res.json())', run: async (V, t) => { await t.wait(200); t.$('#title').value = V.add; t.$('#add').click(); await t.wait(220); const p = __srv.calls.filter((c) => c.method === 'POST'); if (p.length !== 1) return `Запросов POST: ${p.length}`; if (p[0].body.title !== V.add) return 'На сервер ушло: ' + JSON.stringify(p[0].body); if (!t.$$('#list li').some((l) => l.textContent.includes(V.add))) return 'В списке её нет'; if (t.$('#title').value) return 'Поле не очищено'; const n = V.items.filter((x) => !x.done).length + 1; return t.$('#count').textContent.trim() === String(n) || 'Счётчик не обновился'; } },
          { id: 'dbl', t: 'Двойное нажатие создаёт одну заявку', hint: 'add.disabled = true до fetch и false в finally', run: async (V, t) => { await t.wait(200); t.$('#title').value = V.add; t.$('#add').click(); await t.wait(10); t.$('#add').click(); await t.wait(260); const n = __srv.calls.filter((c) => c.method === 'POST').length; if (n !== 1) return `Ушло запросов: ${n}`; return !t.$('#add').disabled || 'После ответа кнопка осталась выключенной'; } },
          { id: '400', t: 'Отказ сервера: показано его объяснение, введённое осталось', hint: 'if (res.status === 400) { const { error } = await res.json(); msg.textContent = error; return; }', run: async (V, t) => { await t.wait(200); t.$('#title').value = 'Ой'; t.$('#add').click(); await t.wait(220); if (!/минимум 5/.test(t.$('#msg').textContent)) return `Сообщение: «${t.$('#msg').textContent || 'нет'}»`; if (t.$('#title').value !== 'Ой') return 'Введённый текст стёрт'; return t.$$('#list li').length === V.items.length || 'В списке появилась заявка, которой нет на сервере'; } },
          { id: 'pt', t: 'Галочка меняет заявку на сервере и счётчик', hint: 'PATCH /api/tickets/ID с { done: true }', run: async (V, t) => { await t.wait(200); const i = V.items.findIndex((x) => !x.done); t.$$('#list input[type=checkbox]')[i].click(); await t.wait(220); const s = __srv.items.find((x) => x.id === V.items[i].id); if (!s.done) return 'На сервере заявка осталась открытой'; const n = V.items.filter((x) => !x.done).length - 1; return t.$('#count').textContent.trim() === String(n) || `Счётчик «${t.$('#count').textContent}», нужно ${n}`; } },
          { id: 'rb', t: 'Связь пропала: галочка вернулась назад, есть сообщение', hint: 'В catch: ticket.done = !ticket.done; render(); msg.textContent = …', run: async (V, t) => { await t.wait(200); const i = V.items.findIndex((x) => !x.done); __srv.mode = 'net'; t.$$('#list input[type=checkbox]')[i].click(); await t.wait(220); const c = t.$$('#list input[type=checkbox]')[i]; if (!c || c.checked) return 'Галочка стоит, а на сервере ничего не изменилось'; const n = V.items.filter((x) => !x.done).length; if (t.$('#count').textContent.trim() !== String(n)) return 'Счётчик не вернулся'; return t.$('#msg').textContent.trim().length > 5 || 'Человек не знает, что не сохранилось'; } },
          { id: 'xss', t: 'Текст заявки с тегами показан буквами', hint: 'Текст добавляйте через textContent или label.append(title).', run: async (V, t) => { await t.wait(200); const bad = 'Телевизор <img src=data:, onerror="window.__pwned=1">'; t.$('#title').value = bad; t.$('#add').click(); await t.wait(350); if (window.__pwned) return 'Чужой код выполнился'; return t.$$('#list li').some((l) => l.textContent.includes(bad)) || 'Заявка с тегами не показана как текст'; } },
          { id: 'er', t: 'Сбой при добавлении: сообщение есть, текст цел, кнопка работает', hint: 'try / catch / finally вокруг POST; !res.ok — тоже ошибка', run: async (V, t) => { await t.wait(200); __srv.mode = '500'; t.$('#title').value = V.add; t.$('#add').click(); await t.wait(220); if (t.$('#msg').textContent.trim().length < 6) return 'Сообщения нет'; if (t.$('#title').value !== V.add) return 'Введённое потеряно'; if (t.$('#add').disabled) return 'Кнопка осталась выключенной'; return t.$$('#list li').length === V.items.length || 'Показана заявка, которой нет на сервере'; } }
        ],
        solution: () => ({ 'script.js': `const list = document.querySelector('#list');
const count = document.querySelector('#count');
const form = document.querySelector('#form');
const title = document.querySelector('#title');
const add = document.querySelector('#add');
const msg = document.querySelector('#msg');

let tickets = [];

async function api(path, method = 'GET', body) {
  const res = await fetch('/api/tickets' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body)
  });
  if (res.status === 400) throw new Error((await res.json()).error);
  if (!res.ok) throw new Error('Сервер не отвечает. Попробуйте ещё раз');
  return res.json();
}

const explain = (err) =>
  err instanceof TypeError ? 'Нет связи. Изменение не сохранено' : err.message;

function row(ticket) {
  const li = document.createElement('li');
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = ticket.done;
  box.addEventListener('change', () => toggle(ticket));
  label.append(box, ticket.title);
  li.append(label);
  return li;
}

function render() {
  list.replaceChildren(...tickets.map(row));
  count.textContent = tickets.filter((t) => !t.done).length;
}

async function toggle(ticket) {
  ticket.done = !ticket.done;
  render();
  try {
    await api('/' + ticket.id, 'PATCH', { done: ticket.done });
    msg.textContent = '';
  } catch (err) {
    ticket.done = !ticket.done;
    render();
    msg.textContent = explain(err);
  }
}

async function load() {
  msg.textContent = 'Загружаем…';
  try {
    tickets = await api('');
    msg.textContent = tickets.length ? '' : 'Заявок пока нет';
    render();
  } catch (err) {
    msg.textContent = explain(err);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  add.disabled = true;
  try {
    tickets.push(await api('', 'POST', { title: title.value }));
    title.value = '';
    msg.textContent = '';
    render();
  } catch (err) {
    msg.textContent = explain(err);
  } finally {
    add.disabled = false;
  }
});

load();` }),
        variants: [
          { items: [{ id: 1, title: 'Стиралка не сливает воду', done: false }, { id: 2, title: 'Чайник не включается', done: true }, { id: 3, title: 'Экран телефона разбит', done: false }], add: 'Пылесос гудит и греется' },
          { items: [{ id: 7, title: 'Ноутбук не заряжается', done: false }, { id: 8, title: 'Принтер мнёт бумагу', done: false }, { id: 9, title: 'Мышь не видна', done: true }, { id: 12, title: 'Монитор мигает', done: false }], add: 'Клавиатура залита чаем' },
          { items: [{ id: 21, title: 'Холодильник не морозит', done: true }, { id: 22, title: 'Плита бьёт током', done: false }, { id: 25, title: 'Кондиционер капает', done: false }], add: 'Духовка не греет верхом' }
        ],
        questions: (V) => [
          { kind: 'calc', title: 'Запросы', cfg: { q: `Мастер открыл страницу, добавил 2 заявки и отметил 3 готовыми. Сколько запросов ушло, если всё удалось?`, unit: '', answer: 6, tol: 0, hint: '1 GET + POST + PATCH', solution: '1 GET + 2 POST + 3 PATCH = 6.' } },
          { kind: 'quiz', title: 'Приоритет', cfg: { q: `До выпуска час. Что исправить первым?`, options: ['Оттенок кнопки', 'Анимацию списка', 'При обрыве связи заявка молча теряется', 'Размер логотипа'], correct: 2, why: ['Это можно завтра.', 'Без неё можно работать.', 'Теряются данные людей. Это главное.', 'На работу не влияет.'] } }
        ],
        after: () => 'Приложение живёт на настоящих правилах: сервер — источник правды, экран честен даже при обрыве.'
      },
      mentor: { hints: ['Сначала load и render, потом добавление, потом галочки.', 'Вынесите fetch в одну функцию: проверки кода будут в одном месте.', 'Откат: верните состояние и снова вызовите render.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: приложение целиком',
      caption: 'Круг данных: событие → запрос → состояние → экран',
      lead: 'Найдите звено, которое отвечает за поломку.',
      scene: {
        title: 'Архитектура приложения', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web20_ui', name: 'Экран', desc: 'Список, форма, счётчик', at: [-1.35, 1.35, 0.1], size: [0.75, 0.55, 0.1], c: '#f8fafc', t: 'экран', s: 'форма' },
            { id: 'web20_api', name: 'Функция api()', desc: 'Один вход для всех запросов и проверка кода', at: [-0.4, 1.35, 0.1], size: [0.65, 0.42, 0.12], c: '#4f46e5', t: 'api()', s: 'fetch' },
            { id: 'web20_srv', name: 'Сервер', desc: 'Проверяет данные и права', at: [0.5, 1.35, 0.1], size: [0.65, 0.5, 0.25], c: '#c2410c', t: 'сервер', s: '201 / 400' },
            { id: 'web20_db', name: 'База', desc: 'Источник правды', at: [1.4, 1.35, 0.05], size: [0.55, 0.5, 0.55], shape: 'cyl', c: '#15803d', t: 'база' },
            { id: 'web20_st', name: 'Состояние tickets', desc: 'Одна переменная в браузере', at: [0.35, 0.6, 0.2], size: [0.8, 0.34, 0.12], c: '#b45309', t: 'tickets' },
            { id: 'web20_ren', name: 'render()', desc: 'Рисует список и счётчик из состояния', at: [-0.8, 0.6, 0.2], size: [0.75, 0.34, 0.12], c: '#7c3aed', t: 'render()' }
          ],
          links: [['web20_ui', 'web20_api', '#94a3b8', true], ['web20_api', 'web20_srv', '#60a5fa', true], ['web20_srv', 'web20_db', '#4ade80', true], ['web20_srv', 'web20_st', '#fbbf24', true], ['web20_st', 'web20_ren', '#a78bfa', true], ['web20_ren', 'web20_ui', '#a78bfa', true]]
        },
        steps: [
          { t: 'Событие', d: 'Человек нажал кнопку.', hl: ['web20_ui'] },
          { t: 'Запрос', d: 'Все запросы идут через одну функцию.', hl: ['web20_api'] },
          { t: 'Сервер и база', d: 'Проверили и записали. Ответ содержит id.', hl: ['web20_srv', 'web20_db'] },
          { t: 'Состояние', d: 'Ответ попал в переменную tickets.', hl: ['web20_st'] },
          { t: 'Экран', d: 'render нарисовал список и счётчик заново. Круг замкнулся.', hl: ['web20_ren', 'web20_ui'], ex: 1 }
        ]
      },
      tasks: [
        { t: 'Страницу обновили, а заявки пропали. Чего не хватало?', part: 'web20_db', explain: 'Данные жили только в браузере.', why: 'Что переживает перезагрузку страницы?', options: [{ id: 'web20_st', name: 'Состояние tickets' }, { id: 'web20_db', name: 'База' }, { id: 'web20_ren', name: 'render()' }] },
        { t: 'Где проверять код ответа, чтобы не повторять это в каждой кнопке?', part: 'web20_api', explain: 'Одна функция — одно место правки.', why: 'Ищите звено, через которое проходят все запросы.', options: [{ id: 'web20_ui', name: 'Экран' }, { id: 'web20_db', name: 'База' }, { id: 'web20_api', name: 'Функция api()' }] },
        { t: 'Список обновился, а счётчик старый. Какое звено написано неверно?', part: 'web20_ren', explain: 'render должен рисовать и список, и счётчик.', why: 'Данные верные, показаны не полностью.', options: [{ id: 'web20_ren', name: 'render()' }, { id: 'web20_srv', name: 'Сервер' }, { id: 'web20_api', name: 'Функция api()' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: защита проекта',
      brief: 'Соберите план проекта и ответьте комиссии.',
      parts: [
        { kind: 'order', title: 'План', cfg: { prompt: 'Расставьте этапы проекта:', items: ['Поговорить с мастерами и записать сценарии', 'Нарисовать экраны', 'Договориться об API', 'Написать сервер и страницу', 'Проверить обрыв связи и враждебный ввод', 'Выпустить и собрать отзывы'], why: ['Иначе сделаете не то.', 'Ошибку на рисунке исправить дёшево.', 'Клиент и сервер пишут по одному договору.', 'Теперь понятно, что писать.', 'Ломаем сами, пока не сломали другие.', 'Работа продолжается после выпуска.'], explain: 'Код — четвёртый шаг, а не первый.' } },
        { kind: 'scenario', title: 'Комиссия', cfg: { start: 'a', nodes: {
          a: { text: '«Почему сервер проверяет длину текста, если форма уже проверила?»', options: [
            { t: 'Форму можно обойти, поэтому последнее слово за сервером', ok: true, explain: 'Проверка в форме — удобство, на сервере — защита.', to: 'b' },
            { t: 'На всякий случай', ok: false, explain: 'Комиссия ждёт причину.', to: 'b' }] },
          b: { text: '«Часть кода вам написал AI. Можете за него отвечать?»', options: [
            { t: 'Это не мой код, вопросы к AI', ok: false, explain: 'За проект отвечает разработчик.', to: 'c' },
            { t: 'Да: я его прочитал, проверил тестами и могу объяснить каждую строку', ok: true, explain: 'Инструмент помогает, отвечает человек.', to: 'c' }] },
          c: { text: '«Что в проекте ещё не готово?»', options: [
            { t: 'Нет входа по паролю и резервных копий, вот план на неделю', ok: true, explain: 'Честность и план убеждают.', to: 'good' },
            { t: 'Всё идеально', ok: false, explain: 'Первый же вопрос о входе это опровергнет.', to: 'bad' }] },
          good: { end: 'good', text: 'Защита принята: вы понимаете проект, его риски и следующий шаг.' },
          bad: { end: 'bad', text: 'Комиссия нашла недоделку сама. Придите снова с честным списком.' }
        } } }
      ]
    },
    {
      type: 'practice',
      title: 'Практика: документ к проекту',
      task: '<p>Напишите документ для сервисного центра:</p><ol><li>Какую проблему решает приложение, с примером из мастерской.</li><li>Адреса API и что делает каждый.</li><li>Как защищены данные: ввод, вывод, база.</li><li>Что увидит мастер при обрыве связи.</li><li>Что проверено, что не готово и какие показатели скорости вы ждёте.</li></ol>',
      data: [['Заявок в день', '35, мастеров 4'], ['API', 'GET, POST, PATCH /api/tickets'], ['Нет', 'входа по паролю, резервных копий'], ['Норма', 'LCP 2.5 с, INP 200 мс, CLS 0.1']],
      criteria: [
        { text: 'Потерянные и двойные заявки, звонки клиентов', keys: ['тетрад|дважды|двойн|звон|потер|не видят'], need: 1 },
        { text: 'GET — список, POST — создать, PATCH — изменить', keys: ['get', 'post', 'patch'], need: 1 },
        { text: 'Проверка на сервере, textContent, параметры SQL', keys: ['сервер|провер', 'textcontent|текст', 'параметр|sql|инъекц'], need: 1 },
        { text: 'Галочка вернётся назад, сообщение, текст не потеряется', keys: ['верн|откат|назад|не сохран', 'сообщ|текст|связ'], need: 1 },
        { text: 'Честно: нет входа и копий; LCP 2.5, INP 200', keys: ['вход|парол|копи', '2.5|2,5|200'], need: 1 }
      ],
      rubric: { expected: 'проблема, три метода, три защиты, откат, честный список недоделок и цифры скорости', must_not: 'утверждать, что всё готово' },
      hints: ['Что происходило с тетрадью?', 'Вспомните уроки 17 и 19.', 'Чего нет в таблице данных?'],
      min_words: 60,
      placeholder: '1. Проблема: …\n2. API: …\n3. Защита: …\n4. Обрыв связи: …\n5. Проверено, не готово, скорость: …'
    },
    {
      type: 'review',
      title: 'Итог курса',
      questions: [
        { q: 'Что является источником правды в приложении?', options: ['Текст на экране', 'База на сервере', 'Память мастера', 'Название вкладки'], correct: 1, why: ['Экран показывает копию.', 'Экран и состояние сверяются с ней.', 'Она подводит.', 'Это просто подпись.'] },
        { q: 'Почему id берут из ответа сервера?', options: ['Так короче', 'Браузер не умеет считать', 'Два мастера могли бы придумать одинаковый номер', 'Для красоты'], correct: 2, why: ['Дело не в длине.', 'Умеет, но не знает о чужих записях.', 'Номер выдаёт одна база, повторов нет.', 'Причина практическая.'] },
        { q: 'Для какого действия нельзя показывать успех до ответа сервера?', options: ['Галочка «прочитано»', 'Лайк', 'Свернуть список', 'Оплата'], correct: 3, why: ['Легко вернуть назад.', 'Ошибка никому не навредит.', 'Серверу об этом знать не нужно.', 'Человек решит, что деньги ушли.'] },
        { q: 'Что показывает CLS 0.3?', options: ['Страница заметно прыгает при загрузке', 'Сайт быстрый', 'Код безопасен', 'База полная'], correct: 0, why: ['Норма до 0.1. Задайте размеры картинкам.', 'Это не скорость.', 'К безопасности не относится.', 'К базе не относится.'] },
        { q: 'Лучший следующий шаг после выпуска?', options: ['Забыть о проекте', 'Сразу переписать на новом языке', 'Посмотреть, как им пользуются мастера, и исправить первое неудобство', 'Добавить 20 функций'], correct: 2, why: ['Ошибки найдут люди, а чинить некому.', 'Пользы это не добавит.', 'Живые люди подскажут главное.', 'Сначала нужно то, что мешает.'] }
      ],
      predict_reveal: 'Пока шёл первый запрос, кнопка оставалась включённой, и второе нажатие создало вторую заявку. Выключенная кнопка это закрывает.',
      repeat: [{ t: 'Отправка — шаг 2', block: 'theory' }, { t: 'Приложение «Заявки»', block: 'lab' }]
    }
  ]
});
