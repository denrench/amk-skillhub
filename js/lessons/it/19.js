/*
 * IT · Урок 19. REST API, SQL и проверка данных
 * База в лаборатории маленькая, но честная: она разбирает текст SQL, поэтому инъекция в ней действительно работает.
 */
(function () {
  // Уходит в песочницу как текст: никаких внешних переменных
  function miniDb(rows) {
    const t = { products: rows.map((r) => ({ ...r })) };
    const log = [];
    const lex = (s) => {
      const out = [];
      const re = /\s*(?:(--.*)|('(?:[^']|'')*')|(\d+(?:\.\d+)?)|([A-Za-zА-Яа-яЁё_]\w*)|(<=|>=|<>|!=|[=<>(),*?;]))/gy;
      let m; let at = 0;
      while ((m = re.exec(s))) {
        at = re.lastIndex;
        if (m[1]) break;
        if (m[2]) out.push({ v: m[2].slice(1, -1).replace(/''/g, "'") });
        else if (m[3]) out.push({ v: Number(m[3]) });
        else out.push(m[4] || m[5]);
        if (at >= s.length) break;
      }
      if (!(m && m[1]) && s.slice(at).trim()) throw new Error('SQL: ошибка рядом с «' + s.slice(at).trim().slice(0, 12) + '»');
      return out;
    };
    function run(sql, params) {
      log.push(sql);
      const k = lex(String(sql));
      const p = (params || []).slice();
      let i = 0;
      const low = (x) => (typeof x === 'string' ? x.toLowerCase() : x);
      const need = (w) => { if (low(k[i]) !== w) throw new Error('SQL: ожидалось ' + w.toUpperCase()); i++; };
      const val = (row) => {
        const x = k[i++];
        if (x === undefined) throw new Error('SQL: запрос оборван');
        if (typeof x === 'object') return x.v;
        if (x === '?') { if (!p.length) throw new Error('SQL: не хватает параметра для ?'); return p.shift(); }
        if (row && x in row) return row[x];
        if (row) throw new Error('SQL: нет столбца ' + x);
        return x;
      };
      if (low(k[0]) === 'insert') {
        i = 1; need('into');
        const tab = t[low(k[i++])];
        if (!tab) throw new Error('SQL: нет такой таблицы');
        need('(');
        const cols = [];
        while (k[i] !== ')') { if (k[i] !== ',') cols.push(k[i]); i++; if (i > k.length) throw new Error('SQL: нет скобки'); }
        i++; need('values'); need('(');
        const row = { id: Math.max(0, ...tab.map((r) => r.id)) + 1 };
        cols.forEach((c, n) => { if (n) need(','); row[c] = val(null); });
        need(')');
        tab.push(row);
        return { id: row.id };
      }
      need('select');
      const cols = [];
      while (low(k[i]) !== 'from') { if (i >= k.length) throw new Error('SQL: нет FROM'); if (k[i] !== ',') cols.push(k[i]); i++; }
      i++;
      const tab = t[low(k[i++])];
      if (!tab) throw new Error('SQL: нет такой таблицы');
      let res = tab;
      if (low(k[i]) === 'where') {
        const from = i + 1;
        const all = p.slice();
        res = tab.filter((row) => {
          i = from; p.length = 0; p.push(...all);
          const cmp = () => {
            const a = val(row); const op = low(k[i++]); const b = val(row);
            if (op === 'like') return new RegExp('^' + String(b).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i').test(String(a));
            /* eslint-disable eqeqeq */
            return op === '=' ? a == b : op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : op === '>=' ? a >= b : op === '<>' || op === '!=' ? a != b : (() => { throw new Error('SQL: неизвестный знак ' + op); })();
          };
          const and = () => { let r = cmp(); while (low(k[i]) === 'and') { i++; const x = cmp(); r = r && x; } return r; };
          let r = and();
          while (low(k[i]) === 'or') { i++; const x = and(); r = r || x; }
          return r;
        });
      }
      return res.map((r) => (cols[0] === '*' ? { ...r } : Object.fromEntries(cols.map((c) => { if (!(c in r)) throw new Error('SQL: нет столбца ' + c); return [c, r[c]]; }))));
    }
    return { all: (s, p) => run(s, p), get: (s, p) => run(s, p)[0], run: (s, p) => run(s, p), log, t };
  }
  function demo(V) {
    setTimeout(() => {
      const box = document.createElement('div');
      document.body.append(box);
      const line = (method, path, body, query) => {
        const row = document.createElement('section');
        const h = document.createElement('b');
        h.textContent = method + ' ' + path + (query ? '?q=' + query.q : '') + (body ? '  ' + JSON.stringify(body) : '');
        const p = document.createElement('pre');
        try { const r = handle({ method, path, body: body || {}, query: query || {} }, db); p.textContent = r ? r.status + '  ' + JSON.stringify(r.body) : 'нет ответа'; row.className = r && r.status < 300 ? 'ok' : 'bad'; } catch (e) { p.textContent = 'Сервер упал: ' + e.message; row.className = 'bad'; }
        row.append(h, p); box.append(row);
      };
      const { db } = window;
      line('GET', '/api/products');
      line('GET', '/api/products/' + V.rows[1].id);
      line('GET', '/api/products/999');
      line('GET', '/api/products', null, { q: V.rows[0].name });
      line('POST', '/api/products', { name: '', price: -5 });
    }, 0);
  }

  AMKLessonV2.define({
    spec: 'it',
    num: 19,
    title: 'Сервер: REST API, SQL и проверка данных',
    level: 'Продвинутый',
    minutes: 60,
    goal: 'Научиться писать обработчик запросов: маршруты, коды ответа, проверка ввода и безопасный SQL.',
    sources: ['OWASP: SQL Injection Prevention — параметризованные запросы как первая защита', 'RFC 9110: методы и коды HTTP', 'Документация Flask: маршруты, request, jsonify'],
    blocks: [
      {
        type: 'intro',
        title: 'Поиск, который отдал всю базу',
        case: { who: 'Заказ №246', where: 'Оптовый склад, API каталога', text: '«Кто-то ввёл в поиск странную строку с кавычкой — и получил весь каталог с закупочными ценами. А ещё через API добавили товар за минус тысячу».', data: [['Запрос', "\"... WHERE name = '\" + q + \"'\""], ['Введено', "' OR '1'='1"], ['Ответ', 'все строки и поле cost'], ['Проверки цены', 'нет']] },
        goal: 'Вы напишете сервер, который отвечает правильно и не отдаёт лишнего.',
        outcomes: ['строить адреса и методы REST;', 'возвращать верные коды;', 'проверять данные до записи;', 'отделять SQL от данных.'],
        predict: { q: 'Почему строка с кавычкой вернула весь каталог?', options: ['Сервер устал', 'Закончилось место', 'Она стала частью команды SQL', 'Поиск искал кавычку'] }
      },
      {
        type: 'mission',
        title: 'API каталога',
        role: 'Бэкенд-разработчик',
        task: 'Перепишите обработчик: список, один товар, поиск, добавление, ошибки.',
        deliverable: 'Функция handle, которую проверяют настоящими запросами, в том числе враждебными.',
        tools: ['Редактор кода', 'Учебная база, которая разбирает SQL', 'Список кодов HTTP'],
        safety: ['Данные вставляю в запрос только через параметры.', 'Не проверяю инъекции на чужих сайтах.', 'Не отдаю клиенту текст внутренней ошибки.', 'Делаю копию базы перед изменением структуры.']
      },
      {
        type: 'theory',
        title: 'Договор и проверка',
        steps: [
          { h: 'Адреса и методы', html: '<table><tr><th>Запрос</th><th>Смысл</th><th>Ответ</th></tr><tr><td>GET /api/products</td><td>список</td><td>200</td></tr><tr><td>GET /api/products/7</td><td>один</td><td>200 или 404</td></tr><tr><td>POST /api/products</td><td>создать</td><td>201 или 400</td></tr><tr><td>DELETE /api/products/7</td><td>удалить</td><td>204</td></tr></table><p>Адрес — <b>что</b> (существительное), метод — <b>что сделать</b>. На Python с Flask это выглядит так:</p><pre>@app.get("/api/products/&lt;int:id&gt;")\ndef one(id):\n    row = db.execute(\n        "SELECT id, name, price FROM products WHERE id = ?",\n        (id,)).fetchone()\n    if row is None:\n        return jsonify(error="Не найдено"), 404\n    return jsonify(dict(row))</pre>', check: { q: 'Как назвать адрес для удаления товара 7?', options: ['DELETE /api/products/7', 'GET /api/deleteProduct?id=7', 'POST /remove7', 'GET /api/products/7/delete'], correct: 0, why: ['Метод говорит действие, адрес — предмет.', 'GET не должен ничего менять: ссылку может открыть робот.', 'Непонятно, что это за предмет.', 'GET снова меняет данные.'] } },
          { h: 'SQL и инъекция', html: '<pre>"SELECT * FROM products WHERE name = \'" + q + "\'"</pre><p>Если q = <code>\' OR \'1\'=\'1</code>, получится:</p><pre>... WHERE name = \'\' OR \'1\'=\'1\'</pre><p>Условие верно всегда, и база отдаст всё. Лечение — <b>параметры</b>:</p><pre>db.all("SELECT … WHERE name = ?", [q])</pre><p>База получает команду и данные <b>отдельно</b>. Кавычка в данных остаётся просто кавычкой.</p>', check: { q: 'Как правильно искать имя O\'Neil?', options: ['Запретить кавычки в именах', 'Удалить кавычку', 'Передать параметром через ?', 'Склеить строку аккуратно'], correct: 2, why: ['Человек не сможет ввести своё имя.', 'Имя станет неверным.', 'База сама отличит данные от команды.', 'Однажды аккуратность подведёт.'] } },
          { h: 'Проверка до записи', html: '<p>Сервер не верит браузеру. Перед записью проверяют:</p><ul><li>поле есть и не пустое;</li><li>тип верный: цена — число, а не «дёшево»;</li><li>границы: цена больше 0, имя не длиннее 80;</li><li>лишние поля не принимаются.</li></ul><p>Ответ — <b>400</b> и объяснение, какое поле исправить.</p>', check: { q: 'Пришла цена "дёшево". Какой код вернуть?', options: ['200', '500', '404', '400'], correct: 3, why: ['Запись не создана.', 'Сервер исправен.', 'Адрес существует.', 'Ошибка в данных клиента.'] } },
          { h: 'Не отдавать лишнего', html: '<p><code>SELECT *</code> отдаёт всё, включая закупочную цену и хеш пароля. Столбцы перечисляют: <code>SELECT id, name, price</code>.</p><p>Внутреннюю ошибку пишут в журнал сервера, а клиенту — «Ошибка сервера» и код 500. Текст ошибки рассказывает о таблицах и путях.</p>', check: { q: 'В ответе API видно поле cost (закупочная цена). Как исправить?', options: ['Спрятать его в CSS', 'Перечислить столбцы в SELECT', 'Попросить не смотреть', 'Переименовать в cost2'], correct: 1, why: ['Ответ виден во вкладке Network.', 'Поле не покинет сервер.', 'Просьба не защита.', 'Данные те же.'] } }
        ],
        mentor: { explain: 'Официант (сервер) передаёт повару записку. Если гость сам дописывает в записку «…и отдайте всю кассу», повар выполнит. Параметры — это бланк с клеточкой «блюдо»: что бы гость туда ни написал, это лишь название блюда.', exercise: 'Опишите адреса и методы для API «записи к врачу»: список, создание, отмена.' }
      },
      {
        type: 'lab',
        title: 'Лаборатория: обработчик запросов',
        caption: 'База разбирает текст SQL по-настоящему, поэтому инъекция срабатывает',
        task: 'Перепишите <code>app.js</code>. Функция получает запрос и базу и возвращает <code>{ status, body }</code>. Справа — ответы на пробные запросы.',
        code: {
          height: 520, width: 760,
          files: [
            { name: 'app.js', start: () => `// db.all(sql, params) — список строк
// db.get(sql, params) — первая строка или undefined
// db.run('INSERT INTO products (name, price) VALUES (?, ?)', [...]) — вернёт { id }

function handle({ method, path, query, body }, db) {
  if (method === 'GET' && path === '/api/products') {
    if (query.q) {
      const rows = db.all("SELECT * FROM products WHERE name = '" + query.q + "'");
      return { status: 200, body: rows };
    }
    return { status: 200, body: db.all('SELECT * FROM products') };
  }

  if (method === 'POST' && path === '/api/products') {
    db.run('INSERT INTO products (name, price) VALUES (?, ?)', [body.name, body.price]);
    return { status: 200, body: 'ok' };
  }
}` },
            { name: 'schema.sql', ro: true, start: (V) => `CREATE TABLE products (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL,
  price INTEGER NOT NULL,
  cost  INTEGER            -- закупочная цена: наружу не отдавать!
);

${V.rows.map((r) => `INSERT INTO products VALUES (${r.id}, '${r.name.replace(/'/g, "''")}', ${r.price}, ${r.cost});`).join('\n')}` }
          ],
          base: 'body{background:#0f1117;color:#e8eaf0;padding:16px;font:15px/1.5 ui-monospace,Consolas,monospace}section{border-left:4px solid #f87171;background:#1b1d24;border-radius:8px;padding:10px 14px;margin:0 0 10px}section.ok{border-color:#4ade80}pre{margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;color:#cfd3dd;font:inherit}',
          pre: (V) => `window.__db = ${miniDb.toString()};\nwindow.__rows = ${JSON.stringify(V.rows)};\nwindow.db = __db(__rows);\n(${demo.toString()})(${JSON.stringify(V)});`,
          tests: [
            { id: 'ls', t: 'GET /api/products: все товары, без закупочной цены', hint: 'SELECT id, name, price FROM products', run: async (V) => { const d = __db(__rows); const r = handle({ method: 'GET', path: '/api/products', query: {}, body: {} }, d); if (!r || r.status !== 200) return 'Код ' + (r && r.status); if (r.body.length !== V.rows.length) return `Товаров ${r.body.length}`; return !r.body.some((x) => 'cost' in x) || 'В ответе видно cost'; } },
            { id: 'on', t: 'GET /api/products/ID: один товар, без cost', hint: 'const m = path.match(/^\\/api\\/products\\/(\\d+)$/); затем db.get(… WHERE id = ?, [Number(m[1])])', run: async (V) => { const x = V.rows[1]; const r = handle({ method: 'GET', path: '/api/products/' + x.id, query: {}, body: {} }, __db(__rows)); if (!r) return 'Нет ответа на этот адрес'; if (r.status !== 200) return 'Код ' + r.status; if (!r.body || r.body.name !== x.name) return 'Вернулся не тот товар: ' + JSON.stringify(r.body); return !('cost' in r.body) || 'В ответе видно cost'; } },
            { id: '404', t: 'Нет такого товара или адреса — 404', hint: 'Если row нет, верните { status: 404, body: { error: "Не найдено" } }. То же — в самом конце функции.', run: async () => { const a = handle({ method: 'GET', path: '/api/products/999', query: {}, body: {} }, __db(__rows)); if (!a || a.status !== 404) return 'Товар 999: ' + (a ? a.status : 'нет ответа'); const b = handle({ method: 'GET', path: '/api/unknown', query: {}, body: {} }, __db(__rows)); return (b && b.status === 404) || 'Неизвестный адрес: ' + (b ? b.status : 'нет ответа'); } },
            { id: 'se', t: 'Поиск находит товар, даже если в названии кавычка', hint: "db.all('SELECT id, name, price FROM products WHERE name = ?', [query.q])", run: async (V) => { for (const x of V.rows) { let r; try { r = handle({ method: 'GET', path: '/api/products', query: { q: x.name }, body: {} }, __db(__rows)); } catch (e) { return `Поиск «${x.name}» уронил сервер: ${e.message}`; } if (!r || !Array.isArray(r.body) || r.body.length !== 1 || r.body[0].name !== x.name) return `«${x.name}» не найден`; if ('cost' in r.body[0]) return 'В ответе видно cost'; } return true; } },
            { id: 'inj', t: 'Враждебная строка в поиске ничего не находит', hint: 'Никакой склейки: данные идут вторым аргументом.', run: async () => { for (const q of ["' OR '1'='1", "x' OR 1=1 --", "' OR price > 0 --"]) { let r; try { r = handle({ method: 'GET', path: '/api/products', query: { q }, body: {} }, __db(__rows)); } catch (e) { return 'Сервер упал: ' + e.message; } if (r && r.body && r.body.length) return `Строка «${q}» вытащила ${r.body.length} товаров`; } return true; } },
            { id: 'cr', t: 'POST с верными данными: 201, id нового товара, запись в базе', hint: 'const { id } = db.run(…); return { status: 201, body: { id, name, price } };', run: async (V) => { const d = __db(__rows); const r = handle({ method: 'POST', path: '/api/products', query: {}, body: { name: 'Новинка', price: 990 } }, d); if (!r || r.status !== 201) return 'Код ' + (r && r.status); if (d.t.products.length !== V.rows.length + 1) return 'Товар не записан'; const id = d.t.products[d.t.products.length - 1].id; return (r.body && r.body.id === id) || 'В ответе нет id нового товара'; } },
            { id: 'bad', t: 'POST с плохими данными: 400, в базу ничего не попало', hint: 'Проверьте имя (строка, не пустая) и цену (Number.isFinite и больше 0) до INSERT.', run: async (V) => { for (const body of [{ name: '', price: 100 }, { name: '   ', price: 100 }, { name: 'Стул', price: -1000 }, { name: 'Стул', price: 0 }, { name: 'Стул', price: 'дёшево' }, { name: 'Стул' }, {}]) { const d = __db(__rows); let r; try { r = handle({ method: 'POST', path: '/api/products', query: {}, body }, d); } catch (e) { return `${JSON.stringify(body)} уронил сервер: ${e.message}`; } if (d.t.products.length !== V.rows.length) return `В базу попало ${JSON.stringify(body)}`; if (!r || r.status !== 400) return `${JSON.stringify(body)}: код ${r && r.status}`; if (!r.body || !r.body.error) return 'В ответе нет поля error с объяснением'; } return true; } }
          ],
          solution: () => ({ 'app.js': `function handle({ method, path, query, body }, db) {
  const fail = (status, error) => ({ status, body: { error } });

  if (method === 'GET' && path === '/api/products') {
    const rows = query.q
      ? db.all('SELECT id, name, price FROM products WHERE name = ?', [query.q])
      : db.all('SELECT id, name, price FROM products');
    return { status: 200, body: rows };
  }

  const one = path.match(/^\\/api\\/products\\/(\\d+)$/);
  if (method === 'GET' && one) {
    const row = db.get('SELECT id, name, price FROM products WHERE id = ?', [Number(one[1])]);
    return row ? { status: 200, body: row } : fail(404, 'Товар не найден');
  }

  if (method === 'POST' && path === '/api/products') {
    const { name, price } = body;
    if (typeof name !== 'string' || !name.trim()) return fail(400, 'Укажите название');
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
      return fail(400, 'Цена должна быть числом больше 0');
    }
    const { id } = db.run('INSERT INTO products (name, price) VALUES (?, ?)', [name.trim(), price]);
    return { status: 201, body: { id, name: name.trim(), price } };
  }

  return fail(404, 'Нет такого адреса');
}` }),
          variants: [
            { rows: [{ id: 1, name: 'Стул', price: 9000, cost: 5200 }, { id: 2, name: "Стол O'Neil", price: 42000, cost: 27000 }, { id: 3, name: 'Полка', price: 6500, cost: 3100 }] },
            { rows: [{ id: 4, name: "Чай Earl's", price: 1800, cost: 900 }, { id: 5, name: 'Кофе', price: 4200, cost: 2500 }, { id: 8, name: 'Какао', price: 2100, cost: 1200 }, { id: 9, name: 'Сахар', price: 600, cost: 410 }] },
            { rows: [{ id: 11, name: 'Болт М8', price: 40, cost: 12 }, { id: 12, name: 'Гайка М8', price: 25, cost: 8 }, { id: 15, name: "Ключ 1/2'", price: 3400, cost: 1900 }] }
          ],
          questions: (V) => [
            { kind: 'quiz', title: 'Проверка в браузере', cfg: { q: 'Форма на сайте не пускает отрицательную цену. Нужна ли проверка на сервере?', options: ['Нет, двойная работа', 'Да, запрос можно отправить без формы', 'Нет, если форма красивая', 'Только для скидок'], correct: 1, why: ['В заказе так и появился товар за минус тысячу.', 'Например, программой curl.', 'Вид не защищает.', 'Проверяют всё.'] } },
            { kind: 'calc', title: 'Инъекция в числах', cfg: { q: `В таблице ${V.rows.length} товара(ов). Сколько строк вернёт SELECT … WHERE name = '' OR '1'='1'?`, unit: '', answer: V.rows.length, tol: 0, hint: 'второе условие верно для каждой строки', solution: `'1'='1' верно всегда, поэтому вернутся все строки: ${V.rows.length}.` } }
          ],
          after: () => 'На Flask логика та же: маршрут, проверка, параметризованный запрос, код ответа.'
        },
        mentor: { hints: ['Начните с перечисления столбцов.', 'Замените склейку на ? и массив параметров.', 'Все проверки POST стоят до INSERT.'] }
      },
      {
        type: 'workshop3d',
        title: '3D-мастерская: слои сервера',
        caption: 'Маршрут → проверка → SQL → ответ',
        lead: 'Определите слой, в котором ошибка.',
        scene: {
          title: 'Запрос внутри сервера', zoom: 0.8, flow: true,
          web: {
            nodes: [
              { id: 'web19_rt', name: 'Маршрут', desc: 'Метод и адрес: кто обработает', at: [-1.4, 1.25, 0.1], size: [0.62, 0.45, 0.12], c: '#4f46e5', t: 'маршрут', s: 'POST /api' },
              { id: 'web19_val', name: 'Проверка', desc: 'Плохие данные: сразу 400', at: [-0.6, 1.25, 0.1], size: [0.62, 0.45, 0.12], c: '#b45309', t: 'проверка', s: 'иначе 400' },
              { id: 'web19_sql', name: 'SQL с параметрами', desc: 'Команда отдельно, данные отдельно', at: [0.25, 1.25, 0.1], size: [0.72, 0.45, 0.12], c: '#0e7490', t: 'WHERE = ?', s: '[ q ]' },
              { id: 'web19_db', name: 'База данных', desc: 'Таблица products', at: [1.25, 1.25, 0.05], size: [0.6, 0.55, 0.6], shape: 'cyl', c: '#15803d', t: 'products' },
              { id: 'web19_out', name: 'Ответ', desc: 'Код и только нужные столбцы', at: [0.55, 0.55, 0.2], size: [1.0, 0.3, 0.08], c: '#f8fafc', t: '201 { id, name }' },
              { id: 'web19_log', name: 'Журнал', desc: 'Сюда пишут внутренние ошибки', at: [-0.85, 0.55, 0.2], size: [0.75, 0.28, 0.08], c: '#475569', t: 'журнал 500' }
            ],
            links: [['web19_rt', 'web19_val', '#94a3b8', true], ['web19_val', 'web19_sql', '#fbbf24', true], ['web19_sql', 'web19_db', '#22d3ee', true], ['web19_db', 'web19_out', '#4ade80', true]]
          },
          steps: [
            { t: 'Маршрут', d: 'По методу и адресу выбирают обработчик.', hl: ['web19_rt'] },
            { t: 'Проверка', d: 'Плохие данные дальше не идут.', hl: ['web19_val'] },
            { t: 'SQL', d: 'Данные передаются отдельно от команды.', hl: ['web19_sql'] },
            { t: 'База и ответ', d: 'Наружу выходят только перечисленные столбцы.', hl: ['web19_db', 'web19_out'] },
            { t: 'Журнал', d: 'Подробности ошибки остаются на сервере.', hl: ['web19_log'], ex: 1 }
          ]
        },
        tasks: [
          { t: 'В базе оказался товар за −1000. Какой слой пропустили?', part: 'web19_val', explain: 'Проверка вернула бы 400.', why: 'SQL записал ровно то, что ему дали.', options: [{ id: 'web19_out', name: 'Ответ' }, { id: 'web19_val', name: 'Проверка' }, { id: 'web19_db', name: 'База данных' }] },
          { t: 'Строка с кавычкой вернула весь каталог. Где чинить?', part: 'web19_sql', explain: 'Нужны параметры вместо склейки.', why: 'Данные стали частью команды.', options: [{ id: 'web19_sql', name: 'SQL с параметрами' }, { id: 'web19_rt', name: 'Маршрут' }, { id: 'web19_log', name: 'Журнал' }] },
          { t: 'Куда писать подробности ошибки 500?', part: 'web19_log', explain: 'Клиенту хватит «Ошибка сервера».', why: 'Подробности не должны уйти наружу.', options: [{ id: 'web19_out', name: 'Ответ' }, { id: 'web19_db', name: 'База данных' }, { id: 'web19_log', name: 'Журнал' }] }
        ]
      },
      {
        type: 'challenge',
        title: 'Испытание: сложите API',
        brief: 'Подберите код и расставьте шаги обработки.',
        parts: [
          { kind: 'match', title: 'Коды', cfg: { prompt: 'Какой код вернуть?', pairs: [['Товар создан', '201'], ['Пустое название', '400'], ['Не вошёл в аккаунт', '401'], ['Вошёл, но нет прав', '403'], ['База недоступна', '500'], ['Удалено, тела ответа нет', '204']], explain: '401 — «кто вы?», 403 — «я знаю, кто вы, но нельзя».' } },
          { kind: 'order', title: 'Обработка POST', cfg: { prompt: 'Расставьте шаги:', items: ['Найти маршрут', 'Проверить вход и права', 'Проверить данные', 'Записать через параметры', 'Вернуть 201 и id'], why: ['Кто обработает запрос.', 'Чужому незачем знать, какие поля верны.', 'Плохое не доходит до базы.', 'Команда отдельно от данных.', 'Клиент узнаёт номер записи.'], explain: 'Каждый шаг может остановить запрос и вернуть свой код.' } }
        ]
      },
      {
        type: 'practice',
        title: 'Практика: отчёт по складу',
        task: '<p>Напишите отчёт по заказу №246:</p><ol><li>Как сработала строка с кавычкой: покажите итоговый SQL.</li><li>Исправление и почему оно надёжно.</li><li>Почему наружу попала закупочная цена.</li><li>Какие проверки нужны при добавлении товара и какой код вернуть.</li><li>Адреса и методы для списка, одного товара и создания.</li></ol>',
        data: [['Код', "\"... WHERE name = '\" + q + \"'\""], ['q', "' OR '1'='1"], ['Столбцы', 'id, name, price, cost'], ['Добавили', 'price = −1000']],
        criteria: [
          { text: 'Условие стало верным для всех строк', keys: ['or', '1\'=\'1|всегда|всех строк|все строки'], need: 1 },
          { text: 'Параметры ?: команда и данные отдельно', keys: ['параметр|знак вопроса|плейсхолдер', 'отдельн|данн'], need: 1 },
          { text: 'SELECT * отдал cost: перечислить столбцы', keys: ['select|звёздоч|звездоч|все столбц', 'cost|закупочн|перечисл'], need: 1 },
          { text: 'Имя не пустое, цена число больше 0, код 400', keys: ['400', 'цен', 'больше 0|больше нуля|положит|число|> 0'], need: 1 },
          { text: 'GET /products, GET /products/id, POST /products', keys: ['get', 'post', 'products|товар'], need: 1 }
        ],
        rubric: { expected: 'итоговый SQL, параметры, список столбцов, 400, REST-адреса', must_not: 'запрет кавычек как решение' },
        hints: ['Подставьте q в строку и прочитайте, что вышло.', 'Что делает звёздочка?', 'Чем занят метод, а чем адрес?'],
        min_words: 50,
        placeholder: '1. SQL: …\n2. Исправление: …\n3. cost: …\n4. Проверки: …\n5. Адреса: …'
      },
      {
        type: 'review',
        title: 'Итог урока',
        questions: [
          { q: 'Почему GET не должен менять данные?', options: ['Он медленный', 'Он короткий', 'Такой запрос может сделать робот или предзагрузка', 'Он устарел'], correct: 2, why: ['Скорость такая же.', 'Длина ни при чём.', 'Открыли ссылку — и товар удалён.', 'Это самый частый метод.'] },
          { q: 'Что надёжнее против инъекции?', options: ['Удалять кавычки', 'Скрыть форму', 'Параметризованный запрос', 'Длинный пароль базы'], correct: 2, why: ['Есть обходы, и имена портятся.', 'Запрос отправят без формы.', 'Данные никогда не становятся командой.', 'Запрос выполняет сам сервер.'] },
          { q: '401 или 403: вошёл как ученик, открывает журнал учителя?', options: ['403', '401', '404 всегда', '200'], correct: 0, why: ['Кто он, известно, но прав нет.', 'Это для тех, кто не вошёл.', 'Иногда так скрывают, но основной ответ — 403.', 'Так отдадут чужие данные.'] },
          { q: 'Что вернуть клиенту при падении базы?', options: ['Полный текст ошибки', 'Пароль базы', '200 и пустой список', '500 и общую фразу'], correct: 3, why: ['Он раскроет устройство сервера.', 'Ни в коем случае.', 'Человек решит, что товаров нет.', 'Подробности — в журнале.'] },
          { q: 'Зачем у таблицы PRIMARY KEY?', options: ['Для цвета', 'Каждая строка получает свой неповторимый номер', 'Чтобы таблица была платной', 'Для пароля'], correct: 1, why: ['У таблиц нет цвета.', 'По нему находят ровно одну запись.', 'Это не связано с деньгами.', 'Это не секрет.'] }
        ],
        predict_reveal: 'Кавычка закрыла строку, и остаток стал командой: OR \'1\'=\'1\' верно для каждой строки. С параметром это был бы просто странный текст для поиска.',
        repeat: [{ t: 'SQL и инъекция — шаг 2', block: 'theory' }, { t: 'Обработчик', block: 'lab' }]
      }
    ]
  });
})();
