/*
 * IT · Урок 12. Лендинг и публикация
 */
AMKLessonV2.define({
  spec: 'it',
  num: 12,
  title: 'Проект: лендинг и публикация в интернете',
  level: 'Средний',
  minutes: 60,
  goal: 'Научиться собрать страницу с формой заявки, подготовить её к поиску и опубликовать на GitHub Pages.',
  sources: ['GitHub Docs: GitHub Pages — публикация из ветки, размер сайта до 1 ГБ', 'HTML Living Standard: проверка форм required, type, autocomplete', 'WCAG 2.2, критерии 2.4.2, 3.3.1 и 3.3.2'],
  blocks: [
    {
      type: 'intro',
      title: 'Заявки не приходят',
      case: { who: 'Заказ №186', where: 'Лендинг курсов сварки', text: '«Реклама идёт, люди заходят, заявок ноль. Ссылку в чате присылаю — там серый квадрат и слово Document. А сосед видит у себя страницу 404».', data: [['title', 'Document'], ['Поле телефона', 'type="text", без подписи'], ['Файл', 'Index.HTML'], ['Стили', 'C:\\Users\\Oleg\\style.css']] },
      goal: 'Вы соберёте рабочий лендинг и пройдёте путь до публикации.',
      outcomes: ['делать форму с понятными подписями;', 'проверять ввод до отправки;', 'заполнять <code>title</code> и описание;', 'публиковать сайт и искать причину 404.'],
      predict: { q: 'Почему у соседа страница без стилей?', options: ['У него старый монитор', 'Он из другого города', 'Путь к стилям ведёт на диск автора', 'CSS платный'] }
    },
    {
      type: 'mission',
      title: 'Лендинг под рекламу',
      role: 'Веб-разработчик на выпуске проекта',
      task: 'Доведите форму и страницу до рабочего состояния и подготовьте публикацию.',
      deliverable: 'Страница с рабочей формой и адрес вида имя.github.io/проект.',
      tools: ['Редактор на три файла', 'Git и GitHub', 'Предпросмотр ссылки в мессенджере'],
      safety: ['Прошу только нужные данные: имя и телефон.', 'Рядом с формой пишу, зачем нужны данные.', 'Не кладу в репозиторий пароли и ключи: история хранит всё.', 'Проверяю форму на сервере ещё раз.']
    },
    {
      type: 'theory',
      title: 'От файла до адреса',
      steps: [
        { h: 'Первый экран', html: '<p>За пять секунд посетитель должен понять три вещи: <b>что это</b>, <b>что я получу</b>, <b>что сделать</b>.</p><ul><li>один <code>h1</code> с сутью: «Научим варить за 6 недель»;</li><li>одна главная кнопка;</li><li>доказательства ниже: программа, цена, отзывы.</li></ul>', check: { q: 'Какой заголовок лучше для первого экрана?', options: ['Добро пожаловать', 'Мы динамично развивающаяся компания', 'Главная', 'Сварка с нуля за 6 недель, практика каждый день'], correct: 3, why: ['Ничего не сообщает.', 'Это о компании, а не о пользе.', 'Это название пункта меню.', 'Понятно, что получит человек и за какой срок.'] } },
        { h: 'Форма, которую заполнят', html: '<pre>&lt;label for="tel"&gt;Телефон&lt;/label&gt;\n&lt;input id="tel" type="tel"\n  autocomplete="tel" required&gt;</pre><ul><li><code>label</code> — подпись видна всегда, подсказка placeholder исчезает;</li><li><code>type="tel"</code> открывает цифры на телефоне;</li><li><code>autocomplete</code> подставит номер сам.</li></ul><p>Каждое лишнее поле снижает число заявок.</p>', check: { q: 'Почему placeholder не заменяет label?', options: ['Он исчезает, когда человек начал писать', 'Он платный', 'Его не видно на компьютере', 'Он тяжёлый'], correct: 0, why: ['Человек забывает, что просили.', 'Это обычный атрибут.', 'Видно, но недолго.', 'Он ничего не весит.'] } },
        { h: 'Проверка и ответ', html: '<pre>form.addEventListener("submit", (e) =&gt; {\n  e.preventDefault();   // страница не перезагрузится\n  if (phone.length &lt; 11) { show("Введите 11 цифр"); return; }\n  show("Заявка принята. Позвоним сегодня до 18:00");\n});</pre><p>Ошибку пишут словами рядом с полем: что не так и как исправить. Введённое не стирают.</p>', check: { q: 'Какое сообщение поможет?', options: ['Ошибка 17', 'Неверно!', 'В номере 9 цифр, а нужно 11', 'Красная рамка без слов'], correct: 2, why: ['Человек не знает кодов.', 'Непонятно, что исправить.', 'Видно и причину, и действие.', 'Цвет видят не все.'] } },
        { h: 'Публикация', html: '<ol><li>Главный файл — <code>index.html</code> строчными буквами.</li><li>Пути относительные: <code>style.css</code>, а не <code>C:\\…</code>.</li><li>Репозиторий на GitHub, загрузка: <code>git add</code>, <code>git commit</code>, <code>git push</code>.</li><li>Settings → Pages → ветка <code>main</code>.</li><li>Через пару минут адрес <code>имя.github.io/проект</code>.</li></ol><p>На сервере <code>Photo.JPG</code> и <code>photo.jpg</code> — <b>разные</b> файлы. В Windows — одинаковые, поэтому «у меня работает».</p>', check: { q: 'Дома фото видно, на GitHub Pages — 404. Файл Photo.JPG, в коде photo.jpg. Причина?', options: ['Фото слишком красивое', 'Регистр букв в имени', 'Нужен платный тариф', 'GitHub не хранит фото'], correct: 1, why: ['Содержимое не важно.', 'Сервер различает большие и маленькие буквы.', 'Обычному сайту хватает бесплатного.', 'Хранит, если имя верное.'] } }
      ],
      mentor: { explain: 'Сайт на вашем диске — плакат в вашей комнате. Публикация — повесить его на улице. Если на плакате написано «цену смотрите у меня в тумбочке» (путь C:\\), прохожий её не увидит.', exercise: 'Откройте чужой лендинг на пять секунд, закройте и запишите: что предлагают и что нужно нажать.' }
    },
    {
      type: 'lab',
      title: 'Лаборатория: форма, которая работает',
      caption: 'Проверка заполняет и отправляет вашу форму',
      task: 'Исправьте страницу и напишите <code>script.js</code>. Сообщение показывайте в элементе <code>#msg</code>.',
      code: {
        height: 480, widths: [375, 960], width: 960,
        files: [
          { name: 'index.html', start: (V) => `<title>Document</title>

<main>
  <h1>Главная</h1>
  <p>${V.sub}</p>

  <form id="lead" novalidate>
    <input id="name" type="text" placeholder="Имя">
    <input id="tel" type="text" placeholder="Телефон">
    <button>Отправить</button>
    <p id="msg"></p>
  </form>
</main>` },
          { name: 'script.js', start: () => `const form = document.querySelector('#lead');
const msg = document.querySelector('#msg');

form.addEventListener('submit', (e) => {

});` }
        ],
        base: 'body{background:#0f172a;color:#f8fafc}main{max-width:720px;margin:0 auto;padding:32px 20px}h1{font-size:clamp(28px,5vw,44px);line-height:1.1;margin:0 0 10px}form{display:grid;gap:10px;max-width:380px;margin-top:22px;padding:22px;border-radius:18px;background:#fff;color:#16181d}label{font-weight:600}input{font:16px system-ui;padding:12px 14px;border:1px solid #9aa0a6;border-radius:10px}button{font:600 17px system-ui;padding:14px;border:0;border-radius:12px;background:#c2410c;color:#fff}#msg{margin:0;min-height:1.5em}',
        tests: [
          { id: 'ti', t: 'Название вкладки говорит о странице', hint: 'title от 15 знаков: что это и для кого.', run: async (V, t) => { const s = document.title.trim(); return (s.length >= 15 && !/^document$/i.test(s)) || `Сейчас «${s || 'пусто'}»`; } },
          { id: 'h1', t: (V) => `Один h1 с сутью: есть слово «${V.key}» и срок`, hint: (V) => `Например: «${V.h1}»`, run: async (V, t) => { const h = t.$$('h1'); if (h.length !== 1) return `Заголовков h1: ${h.length}`; const s = h[0].textContent; if (!s.toLowerCase().includes(V.key)) return `Нет слова «${V.key}»`; return /\d/.test(s) || 'Не указан срок числом'; } },
          { id: 'lb', t: 'У каждого поля видимая подпись label', hint: '<label for="name">Имя</label> перед полем', run: async (V, t) => { for (const id of ['name', 'tel']) { const i = t.$('#' + id); if (!i) return `Пропало поле #${id}`; if (!i.labels.length || !i.labels[0].textContent.trim()) return `У поля #${id} нет подписи`; } return true; } },
          { id: 'tp', t: 'Телефон открывает цифры и подставляется сам', hint: 'type="tel" и autocomplete="tel"', run: async (V, t) => { const i = t.$('#tel'); if (i.type !== 'tel') return `type сейчас ${i.type}`; return i.autocomplete === 'tel' || 'Нет autocomplete="tel"'; } },
          { id: 'bad', t: 'Короткий номер: понятное сообщение, введённое не стёрто', hint: 'Уберите всё, кроме цифр: tel.value.replace(/\\D/g, ""). Если длина не 11, напишите в #msg, сколько нужно.', run: async (V, t) => { t.$('#name').value = 'Алия'; t.$('#tel').value = '8700123'; t.$('form button').click(); await t.wait(60); const m = t.$('#msg').textContent; if (!/11/.test(m)) return m ? `Сообщение «${m}» не говорит, что нужно 11 цифр` : 'Сообщения нет'; return t.$('#tel').value === '8700123' || 'Введённый номер стёрся'; } },
          { id: 'nm', t: 'Пустое имя не проходит', hint: 'if (!name.value.trim()) { … return; }', run: async (V, t) => { t.$('#name').value = '   '; t.$('#tel').value = '+7 700 123 45 67'; t.$('form button').click(); await t.wait(60); const m = t.$('#msg').textContent; return /им/i.test(m) && !/принят/i.test(m) ? true : `Сообщение: «${m || 'нет'}», а нужно попросить имя`; } },
          { id: 'ok', t: 'Верная заявка: «Заявка принята», страница не перезагрузилась', hint: 'Первая строка обработчика: e.preventDefault();', run: async (V, t) => { t.$('#name').value = 'Алия'; t.$('#tel').value = '+7 700 123 45 67'; t.$('form button').click(); await t.wait(60); if (window.__left) return 'Страница перезагружается: нужен preventDefault'; const m = t.$('#msg').textContent; return /принят/i.test(m) || `Сообщение: «${m || 'нет'}»`; } },
          { id: 'live', t: 'Сообщение услышит экранный диктор', hint: '<p id="msg" role="status"></p>', run: async (V, t) => { const m = t.$('#msg'); return (['status', 'alert'].includes(m.getAttribute('role')) || ['polite', 'assertive'].includes(m.getAttribute('aria-live'))) || 'Добавьте role="status"'; } }
        ],
        solution: (V) => ({
          'index.html': `<title>${V.title}</title>

<main>
  <h1>${V.h1}</h1>
  <p>${V.sub}</p>

  <form id="lead" novalidate>
    <label for="name">Имя</label>
    <input id="name" type="text" autocomplete="given-name" required>
    <label for="tel">Телефон</label>
    <input id="tel" type="tel" autocomplete="tel" required>
    <button>Записаться</button>
    <p id="msg" role="status"></p>
  </form>
</main>`,
          'script.js': `const form = document.querySelector('#lead');
const msg = document.querySelector('#msg');
const nameInput = document.querySelector('#name');
const tel = document.querySelector('#tel');

form.addEventListener('submit', (e) => {
  e.preventDefault();

  if (!nameInput.value.trim()) {
    msg.textContent = 'Напишите имя: так мы поймём, кому звонить';
    return;
  }

  const digits = tel.value.replace(/\\D/g, '');
  if (digits.length !== 11) {
    msg.textContent = 'В номере ' + digits.length + ' цифр, а нужно 11';
    return;
  }

  msg.textContent = 'Заявка принята. Позвоним сегодня до 18:00';
});`
        }),
        variants: [
          { key: 'сварк', h1: 'Сварка с нуля за 6 недель', sub: 'Практика каждый день, своё место и маска.', title: 'Курсы сварки в Алматы: 6 недель практики' },
          { key: 'гитар', h1: 'Гитара: первая песня за 14 дней', sub: 'Занятия вдвоём с преподавателем, инструмент дадим.', title: 'Уроки гитары для начинающих в Астане' },
          { key: 'английск', h1: 'Английский для поездки за 30 дней', sub: 'Говорим с первого занятия, группы до шести человек.', title: 'Разговорный английский за месяц — курсы' }
        ],
        questions: () => [
          { kind: 'calc', title: 'Конверсия', cfg: { q: 'На страницу зашли 400 человек, заявок 12. Сколько это процентов?', unit: '%', answer: 3, tol: 0.05, hint: 'заявки ÷ посетители × 100', solution: '12 ÷ 400 × 100 = 3 %.' } },
          { kind: 'order', title: 'Публикация', cfg: { prompt: 'Расставьте шаги выпуска:', items: ['Проверить страницу и форму у себя', 'git add и git commit', 'git push', 'Settings → Pages → ветка main', 'Открыть адрес с телефона'], why: ['Ошибки дешевле найти до публикации.', 'Записываем изменения в историю.', 'Отправляем на GitHub.', 'Включаем сайт (один раз).', 'Проверяем то, что видят люди.'], explain: 'Дальше каждый push обновляет сайт сам.' } }
        ],
        after: () => 'Это учебная форма: сообщение есть, но заявка никуда не ушла. Чтобы она дошла до людей, нужен сервер — о нём уроки 16 и 19.'
      },
      mentor: { hints: ['Начните с HTML: title, h1, подписи, тип телефона.', 'Первая строка обработчика останавливает перезагрузку.', 'Каждая проверка заканчивается return.'] }
    },
    {
      type: 'workshop3d',
      title: '3D-мастерская: от диска до посетителя',
      caption: 'Путь публикации',
      lead: 'Найдите звено, на котором возникла проблема.',
      scene: {
        title: 'Как сайт попадает в интернет', zoom: 0.8, flow: true,
        web: {
          nodes: [
            { id: 'web12_disk', name: 'Папка проекта', desc: 'index.html, style.css, script.js', at: [-1.4, 1.35, 0.1], size: [0.65, 0.45, 0.12], c: '#475569', t: 'папка', s: 'index.html' },
            { id: 'web12_git', name: 'git commit', desc: 'Снимок изменений с подписью', at: [-0.5, 1.35, 0.1], size: [0.65, 0.45, 0.12], c: '#c2410c', t: 'commit', s: 'история' },
            { id: 'web12_hub', name: 'GitHub', desc: 'Хранит репозиторий. Публичный видят все.', at: [0.42, 1.35, 0.1], size: [0.65, 0.45, 0.12], c: '#7c3aed', t: 'GitHub', s: 'main' },
            { id: 'web12_pages', name: 'GitHub Pages', desc: 'Раздаёт файлы как сайт. Различает регистр букв.', at: [1.35, 1.35, 0.1], size: [0.65, 0.45, 0.12], c: '#15803d', t: 'Pages', s: 'https' },
            { id: 'web12_user', name: 'Посетитель', desc: 'Видит только опубликованные файлы', at: [0.95, 0.6, 0.2], size: [0.85, 0.36, 0.08], c: '#f8fafc', t: 'телефон', s: 'github.io' },
            { id: 'web12_c', name: 'C:\\Users\\Oleg', desc: 'Диск автора: посетителю недоступен', at: [-1.0, 0.6, 0.2], size: [0.85, 0.3, 0.08], c: '#991b1b', t: 'C:\\Users\\…' }
          ],
          links: [['web12_disk', 'web12_git', '#fb923c', true], ['web12_git', 'web12_hub', '#fb923c', true], ['web12_hub', 'web12_pages', '#4ade80', true], ['web12_pages', 'web12_user', '#4ade80', true]]
        },
        steps: [
          { t: 'Папка', d: 'Все файлы сайта лежат рядом, пути относительные.', hl: ['web12_disk'] },
          { t: 'Commit', d: 'Каждый снимок можно вернуть.', hl: ['web12_git'] },
          { t: 'GitHub', d: 'push отправляет снимки в репозиторий.', hl: ['web12_hub'] },
          { t: 'Pages', d: 'Сайт обновляется через минуту-две после push.', hl: ['web12_pages', 'web12_user'] },
          { t: 'Чужой диск', d: 'Путь C:\\ работает только у автора.', hl: ['web12_c'], ghost: true }
        ]
      },
      tasks: [
        { t: 'Почему сосед видит страницу без стилей?', part: 'web12_c', explain: 'Путь ведёт на диск автора.', why: 'Ищите место, куда посетитель не попадёт.', options: [{ id: 'web12_pages', name: 'GitHub Pages' }, { id: 'web12_c', name: 'C:\\Users\\Oleg' }, { id: 'web12_git', name: 'git commit' }] },
        { t: 'Кто различает Photo.JPG и photo.jpg?', part: 'web12_pages', explain: 'Сервер Pages чувствителен к регистру.', why: 'На вашем Windows всё открывалось.', options: [{ id: 'web12_disk', name: 'Папка проекта' }, { id: 'web12_user', name: 'Посетитель' }, { id: 'web12_pages', name: 'GitHub Pages' }] },
        { t: 'Правка есть в папке и в commit, а на сайте старая страница. До какого звена она не дошла?', part: 'web12_hub', explain: 'Не выполнен git push.', why: 'Какое звено идёт сразу после commit?', options: [{ id: 'web12_hub', name: 'GitHub' }, { id: 'web12_disk', name: 'Папка проекта' }, { id: 'web12_c', name: 'C:\\Users\\Oleg' }] }
      ]
    },
    {
      type: 'challenge',
      title: 'Испытание: ключ в репозитории',
      brief: 'Перед выпуском вы заметили опасную ошибку. Действуйте.',
      kind: 'scenario',
      cfg: {
        start: 'a',
        nodes: {
          a: { text: 'В публичном репозитории лежит файл с паролем от почты школы. Загрузили вчера.', options: [
            { t: 'Удаляю файл новым commit и успокаиваюсь', ok: false, explain: 'Пароль остался в истории.', to: 'b' },
            { t: 'Сразу прошу владельца сменить пароль', ok: true, explain: 'Утёкший пароль считается известным всем.', to: 'b' }] },
          b: { text: 'Пароль сменили. Как не повторить?', options: [
            { t: 'Хранить секреты вне репозитория и добавить файл в .gitignore', ok: true, explain: 'Git перестанет предлагать его к загрузке.', to: 'c' },
            { t: 'Назвать файл secret2.txt', ok: false, explain: 'Имя не защищает.', to: 'c' }] },
          c: { text: 'Заказчик просит добавить в форму ИИН и адрес «на всякий случай».', options: [
            { t: 'Объясняю: лишние данные — лишний риск, и заявок станет меньше', ok: true, explain: 'Берут только то, что нужно для звонка.', to: 'good' },
            { t: 'Добавляю оба поля', ok: false, explain: 'Хранить их нужно по закону, а пользы для записи нет.', to: 'bad' }] },
          good: { end: 'good', text: 'Сайт выпущен: секретов нет, форма короткая, заявки пошли.' },
          bad: { end: 'bad', text: 'Форма отпугивает людей, а школа отвечает за данные, которые ей не нужны.' }
        }
      }
    },
    {
      type: 'practice',
      title: 'Практика: отчёт о выпуске',
      task: '<p>Напишите отчёт по заказу №186:</p><ol><li>Почему в чате было слово Document и что исправлено.</li><li>Почему у соседа не было стилей.</li><li>Что изменено в форме и зачем.</li><li>Шаги публикации.</li><li>Конверсия: 500 посетителей, 20 заявок. И что проверить через неделю.</li></ol>',
      data: [['title', 'Document'], ['Путь', 'C:\\Users\\Oleg\\style.css'], ['Форма', '6 полей без подписей'], ['После правки', '2 поля с подписями']],
      criteria: [
        { text: 'title пустой по смыслу, теперь описывает страницу', keys: ['title|вкладк|названи', 'курс|сварк|опис'], need: 1 },
        { text: 'Абсолютный путь на диск заменён относительным', keys: ['относительн|style.css', 'диск|c:|компьютер'], need: 1 },
        { text: 'label, type="tel", меньше полей, понятные ошибки', keys: ['label|подпис', 'tel|цифр|пол'], need: 1 },
        { text: 'commit, push, Pages', keys: ['commit|коммит', 'push', 'pages'], need: 1 },
        { text: '20 ÷ 500 = 4 %, сравнить позже', keys: ['4 %|4%|4 процент', 'недел|сравн|провер|заяв'], need: 1 }
      ],
      rubric: { expected: 'title, относительный путь, label и tel, push и Pages, 4 %', must_not: 'пароли в репозитории' },
      hints: ['Что показывает мессенджер по ссылке?', 'Чей это диск C:?', '20 ÷ 500 × 100 = ?'],
      min_words: 50,
      placeholder: '1. Название: …\n2. Стили: …\n3. Форма: …\n4. Публикация: …\n5. Конверсия: …'
    },
    {
      type: 'review',
      title: 'Итог урока',
      questions: [
        { q: 'Как назвать главный файл сайта?', options: ['Index.HTML', 'главная.html', 'site.docx', 'index.html'], correct: 3, why: ['Регистр важен: сервер не найдёт.', 'Адрес станет неудобным, и сервер не откроет его сам.', 'Это документ Word.', 'Сервер открывает его по умолчанию.'] },
        { q: 'Что делает e.preventDefault() в форме?', options: ['Стирает поля', 'Отменяет перезагрузку страницы', 'Отправляет письмо', 'Проверяет номер'], correct: 1, why: ['Поля остаются.', 'Дальше решает ваш код.', 'Письмо отправляет сервер.', 'Проверку пишете вы.'] },
        { q: 'Удалили файл с паролем новым commit. Безопасно?', options: ['Нет, он остался в истории', 'Да', 'Да, если переименовать', 'Да, через час'], correct: 0, why: ['Пароль нужно сменить.', 'Старый снимок доступен.', 'Имя ничего не меняет.', 'Время не стирает историю.'] },
        { q: 'Какие поля нужны для обратного звонка?', options: ['ИИН и адрес', 'Все данные паспорта', 'Имя и телефон', 'Девичья фамилия матери'], correct: 2, why: ['Для звонка не нужны.', 'Опасно и незаконно без причины.', 'Этого достаточно.', 'Это секретный вопрос банка.'] },
        { q: 'Форма проверяет номер в браузере. Нужна ли проверка на сервере?', options: ['Нет', 'Да, браузерную можно обойти', 'Только зимой', 'Только для картинок'], correct: 1, why: ['Код страницы можно изменить.', 'Серверу нельзя верить чужим данным.', 'Сезон ни при чём.', 'Проверяют всё, что приходит.'] }
      ],
      predict_reveal: 'Путь C:\\Users\\Oleg\\style.css существует только на компьютере Олега. Относительный путь style.css работает у всех.',
      repeat: [{ t: 'Форма — шаг 2', block: 'theory' }, { t: 'Рабочая форма', block: 'lab' }]
    }
  ]
});
