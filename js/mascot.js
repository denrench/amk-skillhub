/**
 * AMK SkillHub — талисман сайта «Скилли» (книжка-помощник).
 *
 * Живёт в углу каждой страницы (подключается из js/theme.js вместе с js/skilly.js).
 * Рисует персонажа общей библиотекой AMKSkilly.mount из js/skilly.js; на главной (там свой Скилли-гид)
 * и на странице 404 не показывается:
 *   • следит глазами за курсором, моргает, покачивается, машет при встрече;
 *   • приветствует по времени суток и считает дни подряд на сайте;
 *   • по клику — меню: совет к странице, факт, шутка, вопрос-викторина, мини-игра «Поймай гайки»;
 *   • его можно перетащить куда угодно (место запоминается), а если бросить — кувыркнётся;
 *   • засыпает без дела, от быстрой прокрутки кружится голова, от 5 быстрых кликов — щекотно;
 *   • радуется правильным ответам в уроках и подбадривает при ошибке (событие amk:sfx);
 *   • одевается по странице: каска в 3D-студии и тренажёре, шапочка выпускника в учебнике и уроках,
 *     колпак Деда Мороза в декабре–январе, значок специальности в 3D-студии и тренажёре;
 *   • секрет: код ↑↑↓↓←→←→BA или слово «skilly» — вечеринка с конфетти.
 * API: window.AMKSkillyHelper = { say(text, ms), mood(name), hide(), show(), party(), game() }
 *   (window.AMKSkilly — это библиотека рисования из js/skilly.js, не путать)
 */
(function () {
  'use strict';
  if (window.AMKSkillyHelper || window.top !== window) return;

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lang = function () {
    var l = (window.I18n && window.I18n.getLocale && window.I18n.getLocale()) || (function () { try { return localStorage.getItem('amk.lang'); } catch (e) { return ''; } })();
    return l === 'kk' ? 'kk' : 'ru';
  };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';

  // ───────────── Тексты ─────────────
  var T = {
    ru: {
      name: 'Скилли',
      tip: 'Совет', fact: 'Факт', joke: 'Шутка', quiz: 'Вопрос', game: 'Поймай гайки', hide: 'Спрятать',
      morning: ['Доброе утро! ☀️ Я Скилли — помогу освоиться.', 'Утро — лучшее время для новых навыков!'],
      day: ['Привет! Я Скилли 📘 Нажми на меня — покажу фишки.', 'Добрый день! Нажми на меня, если заскучаешь.'],
      evening: ['Добрый вечер! Чуть-чуть практики перед сном? 🌙', 'Вечер — время повторить пройденное.'],
      night: ['Ночь на дворе 🦉 Не засиживайся, мозгу нужен сон!', 'Тсс… совы тоже учатся. Но спать важно!'],
      streak: function (n) { return 'Ты здесь ' + n + '-й день подряд! 🔥 Так держать!'; },
      back: 'С возвращением! 👋',
      wake: ['Ой! Я не спал, я… думал 😅', 'А? Что? Я тут!', '*зевает* Продолжаем!'],
      dizzy: ['Ух, полегче! Голова кружится 😵‍💫', 'Не так быстро, страницы перемешаются!'],
      bottom: ['Ты дочитал до самого конца! 🎉', 'Вот это усидчивость! 👏'],
      tickle: ['Хи-хи, щекотно! 🤭', 'Ай-ай, перестань! 😆', 'Ха-ха, я боюсь щекотки!'],
      thrown: ['Уииии! 🌀', 'Я лечуууу!', 'Мягкая посадка ✈️'],
      success: ['Верно! Ты молодец! 🎉', 'Отлично! Так и надо! ⭐', 'Есть! Мастер растёт! 💪'],
      error: ['Не беда — ошибка тоже опыт 💙', 'Почти! Попробуй ещё раз.', 'Мастера тоже ошибались. Вперёд!'],
      party: 'Ты нашёл секрет! 🎊 Вечеринка!',
      hidden: 'Позвать Скилли',
      gameStart: 'Лови гайки — у тебя 20 секунд! 🔩',
      gameEnd: function (n, best) { return 'Поймано гаек: ' + n + '. Рекорд: ' + best + (n >= best && n > 0 ? ' — новый! 🏆' : ''); },
      right: 'Правильно! ✅', wrong: function (a) { return 'Не совсем. Правильно: «' + a + '»'; },
      score: function (r, t) { return 'Счёт: ' + r + ' из ' + t; },
      close: 'Закрыть'
    },
    kk: {
      name: 'Скилли',
      tip: 'Кеңес', fact: 'Дерек', joke: 'Әзіл', quiz: 'Сұрақ', game: 'Гайка аула', hide: 'Жасыру',
      morning: ['Қайырлы таң! ☀️ Мен Скиллимін — көмектесемін.', 'Таң — жаңа дағдылар үшін ең жақсы уақыт!'],
      day: ['Сәлем! Мен Скиллимін 📘 Маған бас — қызық нәрселер көрсетемін.', 'Қайырлы күн! Жалықсаң, маған бас.'],
      evening: ['Қайырлы кеш! Ұйқы алдында аздап жаттығу? 🌙', 'Кеш — өткенді қайталау уақыты.'],
      night: ['Түн болды 🦉 Көп отырма, миға ұйқы керек!', 'Тсс… үкілер де оқиды. Бірақ ұйқы маңызды!'],
      streak: function (n) { return 'Сен мұнда қатарынан ' + n + '-күн! 🔥 Жарайсың!'; },
      back: 'Қайта келуіңмен! 👋',
      wake: ['Ой! Мен ұйықтаған жоқпын, ойландым 😅', 'А? Не? Мен осындамын!'],
      dizzy: ['Ақырын! Басым айналды 😵‍💫', 'Тым жылдам, беттер араласып кетеді!'],
      bottom: ['Соңына дейін оқыдың! 🎉', 'Міне, табандылық! 👏'],
      tickle: ['Хи-хи, қытық! 🤭', 'Ай-ай, қой! 😆'],
      thrown: ['Уииии! 🌀', 'Ұшып барамын!'],
      success: ['Дұрыс! Жарайсың! 🎉', 'Керемет! ⭐', 'Шебер өсіп келеді! 💪'],
      error: ['Ештеңе етпейді — қате де тәжірибе 💙', 'Сәл қалды! Тағы байқап көр.'],
      party: 'Сен құпияны таптың! 🎊 Той!',
      hidden: 'Скиллиді шақыру',
      gameStart: 'Гайкаларды аула — 20 секунд! 🔩',
      gameEnd: function (n, best) { return 'Ауланған гайка: ' + n + '. Рекорд: ' + best + (n >= best && n > 0 ? ' — жаңа! 🏆' : ''); },
      right: 'Дұрыс! ✅', wrong: function (a) { return 'Дұрыс жауап: «' + a + '»'; },
      score: function (r, t) { return 'Есеп: ' + r + ' / ' + t; },
      close: 'Жабу'
    }
  };
  var tr = function (k) { var L = T[lang()]; return L[k] !== undefined ? L[k] : T.ru[k]; };

  var TIPS = {
    ru: {
      index: ['Загляни в «3D-Студию» — там настоящие CAD-модели двигателя, коробки и стартера.', 'Учебник → урок → тренажёр: так навык закрепляется быстрее всего.', 'Сверху справа можно сменить тему и язык. Попробуй тёмную «Графит»!'],
      '3d-studio': ['Включи «Рентген», чтобы заглянуть внутрь агрегата.', 'Ползунок «Взрыв-схема» разберёт деталь на части.', 'Кликни по любой детали — появится её описание и характеристики.', 'Зажми мышь и крути модель, колесо мыши — зум.'],
      lesson_player: ['Не спеши: сначала 3D-демо, потом тест.', 'В 3D-демо есть кнопки неисправностей — включи и посмотри, что изменится.', 'Ошибся? Перечитай шаг и попробуй ещё раз — оценка учитывает лучшую попытку.'],
      learn: ['Конспектируй главное своими словами — так запоминается вдвое лучше.', 'После главы сразу открой урок практикума — пока всё свежо.'],
      tasks: ['Начни с заданий попроще и иди по порядку — сложность растёт плавно.'],
      simulator: ['В тренажёре можно ошибаться сколько угодно — это безопасно!'],
      profile: ['Здесь видно твой прогресс. Каждый день по чуть-чуть — и график растёт!'],
      _: ['Нажимай на меня почаще — у меня много фишек!', 'Меня можно перетащить в любое место экрана.']
    },
    kk: {
      index: ['«3D-Студияға» кір — онда қозғалтқыштың, қораптың, стартердің нағыз CAD-модельдері бар.', 'Оқулық → сабақ → тренажёр: дағды осылай тез бекиді.'],
      '3d-studio': ['Агрегаттың ішін көру үшін «Рентгенді» қос.', '«Жарылыс-схема» жүгірткісі бөлшекті бөліп көрсетеді.', 'Кез келген бөлшекке бас — сипаттамасы шығады.'],
      lesson_player: ['Асықпа: алдымен 3D-демо, содан кейін тест.', '3D-демода ақау батырмалары бар — қосып, не өзгеретінін көр.'],
      _: ['Маған жиі бас — қызық нәрселер көп!', 'Мені экранның кез келген жеріне сүйрей аласың.']
    }
  };
  var FACTS = [
    'Первый автомобильный стартер поставили на Cadillac в 1912 году — до этого мотор заводили «кривым стартером» вручную.',
    'Искра в свече зажигания — это 25–40 тысяч вольт, а горит она всего около 1–2 миллисекунд.',
    'В современном автомобиле больше 70 блоков управления и несколько километров проводов.',
    'Шину CAN придумала компания Bosch в 1983 году — сейчас она есть почти в каждой машине.',
    'Кондиционер не «делает холод» — он переносит тепло из салона наружу.',
    'Двигатель на холостых оборотах (800 об/мин) делает свыше 13 оборотов каждую секунду.',
    'Генератор выдаёт переменный ток, а диодный мост превращает его в постоянный.',
    'Аккумулятор 12 В — это шесть «банок» по 2,1 В, соединённых последовательно.',
    'Электромотор выдаёт максимальный крутящий момент с нуля оборотов — поэтому электромобили так резво стартуют.',
    'Слово «бендикс» — по фамилии изобретателя Винсента Бендикса.',
    'Первый компьютерный «баг» был настоящим мотыльком, застрявшим в реле компьютера Mark II в 1947 году.',
    'Каталитический нейтрализатор работает только горячим — от 300 °C и выше.'
  ];
  var JOKES = [
    'Почему свеча зажигания никогда не грустит? У неё всегда есть искра! ⚡',
    'Механик говорит машине: «Не волнуйся, это займёт пять минут». Машина: «Я это уже слышала…» 🔧',
    'Электрик на свидании: «Между нами явно есть напряжение». 💘',
    'Генератор аккумулятору: «Без меня ты бы давно сел!» 🔋',
    'Почему болт не пошёл на вечеринку? Его не позвали — сказали, что он слишком закручен. 🔩',
    'Программист и механик спорят, чья работа сложнее. Победил тот, у кого компьютер не перезагрузился. 💻',
    'Сколько автоэлектриков нужно, чтобы заменить лампочку? Один — но сначала он проверит предохранитель. 💡',
    'Я книжка, но не скучная — у меня есть 3D-модели! 📘'
  ];
  var QUIZ = [
    { q: 'Какой порядок работы цилиндров у большинства рядных «четвёрок»?', a: ['1-3-4-2', '1-2-3-4', '1-4-2-3'], r: 0 },
    { q: 'Какое напряжение у полностью заряженной АКБ без нагрузки?', a: ['12,6 В', '14,4 В', '11,8 В'], r: 0 },
    { q: 'Что выпрямляет переменный ток в генераторе?', a: ['Диодный мост', 'Регулятор', 'Статор'], r: 0 },
    { q: 'Сколько ом между пинами 6 и 14 исправной шины CAN?', a: ['60 Ом', '120 Ом', '0 Ом'], r: 0 },
    { q: 'Какого цвета высоковольтные кабели электромобиля?', a: ['Оранжевые', 'Красные', 'Жёлтые'], r: 0 },
    { q: 'Что показывает «пропуск двух зубьев» на диске 60-2?', a: ['Опорную точку коленвала', 'Износ диска', 'Обороты'], r: 0 },
    { q: 'Что делает компрессор кондиционера?', a: ['Сжимает хладагент', 'Охлаждает воздух напрямую', 'Сушит воздух'], r: 0 },
    { q: 'Чем меряют напряжение?', a: ['Вольтметром, параллельно', 'Амперметром, последовательно', 'Омметром под током'], r: 0 },
    { q: 'Какую клемму АКБ снимают первой?', a: ['«Минус»', '«Плюс»', 'Любую'], r: 0 },
    { q: 'Что означает буква P в коде ошибки P0302?', a: ['Двигатель и трансмиссия', 'Подвеска', 'Питание'], r: 0 }
  ];

  // ───────────── Внешний вид ─────────────
  // Сам персонаж рисуется общей библиотекой js/skilly.js (AMKSkilly.mount) — тот же Скилли,
  // что на 404 и в ИИ-наставнике урока. Здесь — только шляпы, «zzz» и анимации всей фигуры.
  // Шляпы нарисованы под книжку 68×78 (верх y=20, центр x=50) и пересчитаны под книжку skilly.js (x 18…102, верх ≈40).
  var HATS = {
    hard: '<path d="M20 26 q30 -30 60 0z" fill="#facc15"/><rect x="14" y="24" width="72" height="6" rx="3" fill="#eab308"/><rect x="46" y="4" width="8" height="18" rx="3" fill="#fde047"/>',
    grad: '<path d="M50 4 L88 16 L50 28 L12 16z" fill="#1e293b"/><rect x="34" y="19" width="32" height="9" rx="2" fill="#0f172a"/><path d="M86 16 V32" stroke="#facc15" stroke-width="2"/><circle cx="86" cy="33" r="3" fill="#facc15"/>',
    santa: '<path d="M22 24 Q40 -4 74 6 Q84 10 86 22z" fill="#dc2626"/><rect x="16" y="20" width="68" height="9" rx="4.5" fill="#fff"/><circle cx="87" cy="23" r="5.5" fill="#fff"/>'
  };
  var ZZZ = '<g class="sk-zzz" fill="#93c5fd" font-weight="800" font-family="system-ui,sans-serif"><text x="96" y="34" font-size="13">z</text><text x="104" y="22" font-size="10">z</text><text x="110" y="13" font-size="8">z</text></g>';
  // наши настроения → настроения skilly.js (idle | hello | think | happy | oops | loading | ai)
  var FIG_MOOD = { happy: 'happy', love: 'happy', sad: 'oops', dizzy: 'oops', surprised: 'think', sleep: 'idle' };

  var CSS = ''
    + '.sk-root{position:fixed;z-index:9000;width:84px;height:98px;left:16px;bottom:16px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}'
    + '.sk-root.is-drag{cursor:grabbing}'
    + '.sk-root:focus-visible{outline:3px solid var(--accent,#38bdf8);outline-offset:4px;border-radius:16px}'
    + '.sk-fig{display:block;width:100%;transform-origin:50% 86%;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}'
    + '.sk-fig .skl-say{display:none}'
    + '.sk-zzz{display:none}'
    + '.sk-root.is-sleep .sk-zzz{display:inline;animation:skZ 2.4s ease-in-out infinite}'
    + '.sk-root.is-sleep .skl-lid{animation:none!important;transform:scaleY(1)}'
    + '.sk-root.is-sleep .sk-fig{animation:skBreath 3.6s ease-in-out infinite}'
    + '.sk-root.is-dizzy .sk-fig{animation:skWobble .6s ease-in-out infinite}'
    + '.sk-root.is-jump .sk-fig{animation:skJump .6s cubic-bezier(.3,1.5,.5,1)}'
    + '.sk-root.is-flip .sk-fig{transform-origin:50% 50%;animation:skFlip .8s cubic-bezier(.4,0,.2,1)}'
    + '.sk-root.is-giggle .sk-fig{animation:skGiggle .12s linear 8}'
    + '.sk-root.is-party .skl-book>rect:first-child{animation:skDisco .5s steps(1) infinite}'
    + '.sk-root.is-party .sk-fig{animation:skDance .5s ease-in-out infinite alternate}'
    + '.sk-root.is-hidden{transform:translateY(160%);pointer-events:none;transition:transform .45s cubic-bezier(.5,-0.4,.6,1)}'
    + '.sk-root{transition:transform .5s cubic-bezier(.3,1.4,.5,1)}'
    + '.sk-bubble{position:fixed;z-index:9001;max-width:min(300px,calc(100vw - 24px));background:var(--surface-solid,#0f172a);color:var(--ink,#f1f5f9);border:1px solid rgba(148,163,184,.35);border-radius:16px;padding:11px 13px;font:500 0.875rem/1.4 Inter,system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.35);opacity:0;transform:translateY(8px) scale(.96);transition:opacity .2s,transform .2s;pointer-events:none}'
    + '[data-theme=light] .sk-bubble{background:#fff;color:#0f172a}'
    + '[data-theme=graphite] .sk-bubble{background:#22252e}'
    + '.sk-bubble.on{opacity:1;transform:none;pointer-events:auto}'
    + '.sk-bubble b.sk-name{display:block;font-size:0.7812rem;letter-spacing:.08em;text-transform:uppercase;color:var(--accent,#38bdf8);margin-bottom:3px}'
    + '.sk-bubble .sk-x{position:absolute;top:6px;right:8px;border:0;background:none;color:inherit;opacity:.55;cursor:pointer;font-size:1rem;line-height:1}'
    + '.sk-menu{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}'
    + '.sk-menu button,.sk-opts button{border:1px solid rgba(148,163,184,.35);background:rgba(148,163,184,.12);color:inherit;border-radius:10px;padding:7px 8px;font:600 0.8125rem Inter,system-ui,sans-serif;cursor:pointer;text-align:left}'
    + '.sk-menu button:hover,.sk-opts button:hover{border-color:var(--accent,#38bdf8);background:rgba(56,189,248,.16)}'
    + '.sk-opts{display:grid;gap:6px;margin-top:8px}'
    + '.sk-opts button.ok{border-color:#22c55e;background:rgba(34,197,94,.2)}.sk-opts button.bad{border-color:#ef4444;background:rgba(239,68,68,.18)}'
    + '.sk-peek{position:fixed;z-index:9000;left:12px;bottom:0;border:0;border-radius:12px 12px 0 0;padding:6px 12px 5px;background:var(--accent,#2F6FDB);color:#0b1220;font:700 0.75rem Inter,system-ui,sans-serif;cursor:pointer;transform:translateY(100%);transition:transform .3s}'
    + '.sk-peek.on{transform:none}'
    + '.sk-nut{position:fixed;z-index:9002;top:-50px;width:44px;height:44px;border:0;padding:0;background:none;cursor:crosshair;animation:skFall linear forwards}'
    + '.sk-nut svg{width:100%;height:100%;animation:skSpin 1.4s linear infinite}'
    + '.sk-nut.pop{animation:skPop .3s ease-out forwards;pointer-events:none}'
    + '.sk-hud{position:fixed;z-index:9003;top:76px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,.9);color:#fff;border-radius:999px;padding:7px 16px;font:800 0.9375rem Inter,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)}'
    + '.sk-confetti{position:fixed;z-index:9004;top:-12px;width:9px;height:14px;border-radius:2px;pointer-events:none;animation:skConf linear forwards}'
    + '.sk-heart{position:fixed;z-index:9001;pointer-events:none;font-size:1.125rem;animation:skHeart 1.1s ease-out forwards}'
    + '@keyframes skBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.97)}}'
    + '@keyframes skZ{0%,100%{opacity:.4;transform:translateY(0)}50%{opacity:1;transform:translateY(-4px)}}'
    + '@keyframes skSpin{to{transform:rotate(360deg)}}'
    + '@keyframes skWobble{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}'
    + '@keyframes skJump{0%,100%{transform:none}40%{transform:translateY(-22px) scaleY(1.05)}70%{transform:translateY(0) scaleY(.92)}}'
    + '@keyframes skFlip{0%{transform:none}50%{transform:translateY(-30px) rotate(180deg)}100%{transform:rotate(360deg)}}'
    + '@keyframes skGiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-7deg)}75%{transform:rotate(7deg)}}'
    + '@keyframes skDisco{0%{fill:#f43f5e}25%{fill:#f59e0b}50%{fill:#22c55e}75%{fill:#8b5cf6}}'
    + '@keyframes skDance{from{transform:rotate(-8deg) translateY(0)}to{transform:rotate(8deg) translateY(-8px)}}'
    + '@keyframes skFall{to{transform:translateY(calc(100vh + 100px)) rotate(200deg)}}'
    + '@keyframes skPop{to{transform:scale(1.8);opacity:0}}'
    + '@keyframes skConf{to{transform:translate(var(--dx),calc(100vh + 30px)) rotate(var(--rot));opacity:.9}}'
    + '@keyframes skHeart{0%{opacity:1;transform:translateY(0) scale(.6)}100%{opacity:0;transform:translateY(-50px) scale(1.3)}}'
    + '.sk-root{transition:transform .35s cubic-bezier(.4,0,.2,1)}'
    + '.sk-root.is-tucked{transform:translateY(calc(100% + 24px));pointer-events:none}'
    + '@media (max-width:640px){.sk-root{width:50px;height:58px}}'
    + '@media (prefers-reduced-motion:reduce){.sk-fig,.sk-zzz{animation:none!important}}'
    + '@media print{.sk-root,.sk-bubble,.sk-peek{display:none!important}}';

  var NUT = '<svg viewBox="0 0 40 40"><path d="M20 2 L36 11 V29 L20 38 L4 29 V11z" fill="#94a3b8" stroke="#475569" stroke-width="2"/><circle cx="20" cy="20" r="7.5" fill="#1e293b"/><circle cx="20" cy="20" r="7.5" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="2 2"/></svg>';

  // ───────────── Сборка ─────────────
  var root, bubble, peek, fig, bubbleTimer = 0, moodTimer = 0, hat = null;
  var state = { mood: null, sleeping: false, busy: false, lastInput: Date.now(), clicks: [], quiz: LS.get('amk.skilly.quiz', { r: 0, t: 0 }) };

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function build() {
    var st = el('style'); st.id = 'sk-css'; st.textContent = CSS; document.head.appendChild(st);
    root = el('div', 'sk-root', '<span class="sk-fig"></span>');
    root.setAttribute('role', 'button');
    root.setAttribute('tabindex', '0');
    root.setAttribute('aria-label', tr('name') + ' — ' + tr('tip'));
    bubble = el('div', 'sk-bubble');
    bubble.setAttribute('role', 'status');
    bubble.setAttribute('aria-live', 'polite');
    peek = el('button', 'sk-peek', '📘 ' + tr('hidden'));
    peek.type = 'button';
    document.body.appendChild(root);
    document.body.appendChild(bubble);
    document.body.appendChild(peek);
    fig = window.AMKSkilly.mount(root.querySelector('.sk-fig'), { mood: 'idle', label: tr('name') });
    peek.onclick = function () { show(); say(pick(tr('wake'))); };
    dress();
    place(LS.get('amk.skilly.pos', null));
    // нижние панели страницы часто дорисовываются скриптами позже — встаём ещё раз
    setTimeout(function () { if (!LS.get('amk.skilly.pos', null)) place(null); }, 1500);
    if (LS.get('amk.skilly.hidden', false)) { root.classList.add('is-hidden'); peek.classList.add('on'); }
  }

  // Наряд по странице и сезону
  function dress() {
    var m = new Date().getMonth();
    if (m === 11 || m === 0) hat = 'santa';
    else if (/3d-studio|simulator|student-workspace/.test(page)) hat = 'hard';
    else if (/learn|lesson_player|gradebook|verify/.test(page)) hat = 'grad';
    if (/3d-studio|simulator|tools/.test(page)) fig.setProp('auto');
    figMood(null);
  }
  // Перерисовать фигуру в нужном настроении и снова надеть шляпу (skilly.js пересобирает SVG целиком)
  function figMood(name) {
    var m = FIG_MOOD[name] || (name === 'hello' ? 'hello' : 'idle');
    if (fig.mood !== m) fig.setMood(m);
    var body = root.querySelector('svg.skl .skl-body');
    if (body && !body.querySelector('.sk-hat')) {
      var extra = (hat ? '<g class="sk-hat" transform="translate(60 40) scale(1.2) translate(-50 -21)">' + HATS[hat] + '</g>' : '') + ZZZ;
      try { body.insertAdjacentHTML('beforeend', extra); } catch (e) {}
    }
  }

  // Позиция (доли экрана), отступ над нижней панелью урока
  var baseBottom = /lesson_player/.test(page) ? 86 : 16;
  // Высота закреплённых внизу панелей (нижнее меню на телефоне, панель «Далее» в уроке),
  // чтобы Скилли стоял над ними, а не поверх кнопок.
  function bottomInset() {
    var vh = window.innerHeight, vw = window.innerWidth, inset = 0, bars = [];
    var els = document.body.querySelectorAll('nav, footer, div, aside, section');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el === root || root.contains(el)) continue;
      var cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      var r = el.getBoundingClientRect();
      if (r.width < vw * 0.6 || r.height < 24 || r.height > vh * 0.4 || r.top > vh) continue;
      bars.push(r);
    }
    // панели могут стоять стопкой (кнопка действия над нижним меню) — собираем стопку снизу вверх
    for (var grew = true; grew;) {
      grew = false;
      for (var j = 0; j < bars.length; j++) {
        if (bars[j].bottom >= vh - inset - 4 && vh - bars[j].top > inset) { inset = vh - bars[j].top; grew = true; }
      }
    }
    return inset;
  }
  // Есть ли в правом нижнем углу другая плавающая кнопка или панель (не во всю ширину)
  function cornerTaken(w, h, gap) {
    var vw = window.innerWidth, vh = window.innerHeight;
    var box = { l: vw - w - 16, t: vh - h - gap - 8, r: vw, b: vh - gap + 8 };
    var els = document.body.querySelectorAll('button, a, div, aside, nav');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el === root || root.contains(el) || el.id === 'skg' || (el.closest && el.closest('#skg'))) continue;
      var cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.width > vw * 0.6) continue;
      if (r.left < box.r && r.right > box.l && r.top < box.b && r.bottom > box.t) return true;
    }
    return false;
  }
  function place(p) {
    var w = root.offsetWidth || 84, h = root.offsetHeight || 104;
    if (!p) {
      var gap = Math.max(baseBottom, bottomInset() + 10);
      // Скилли встаёт в правый нижний угол: слева у рабочих страниц боковое меню,
      // а на телефоне кнопки в карточках прижаты влево. Если угол занят своей
      // плавающей кнопкой (ИИ-помощник в тренажёре) — уходит влево.
      var right = dodgeSide ? dodgeSide === 'right' : !cornerTaken(w, h, gap);
      root.style.left = right ? (window.innerWidth - w - 8) + 'px' : '16px'; root.style.top = (window.innerHeight - h - gap) + 'px'; root.style.bottom = 'auto'; return;
    }
    var x = Math.max(4, Math.min(window.innerWidth - w - 4, p.x * window.innerWidth));
    var y = Math.max(60, Math.min(window.innerHeight - h - 4, p.y * window.innerHeight));
    root.style.left = x + 'px'; root.style.top = y + 'px'; root.style.bottom = 'auto';
  }
  // Скилли не должен закрывать кнопки и поля ввода, которые прокрутились под него:
  // сначала уходит в другой нижний угол, а если занят и он — становится полупрозрачным
  // и пропускает нажатия сквозь себя.
  var dodgeSide = null, dodgeTimer = 0;
  // .l3d-ro — панель показаний 3D-стенда в уроке: её тоже нельзя закрывать
  var CONTROL_SEL = 'button, a[href], input, textarea, select, [role="button"], [contenteditable="true"], .l3d-ro';
  function coversControl() {
    var r = root.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    var prev = root.style.pointerEvents;
    root.style.pointerEvents = 'none';
    var hit = false;
    for (var ix = 1; ix <= 3 && !hit; ix++) {
      for (var iy = 1; iy <= 3 && !hit; iy++) {
        var x = r.left + (r.width * ix) / 4, y = r.top + (r.height * iy) / 4;
        var el = document.elementFromPoint(x, y);
        if (el && !root.contains(el) && el !== bubble && !(bubble && bubble.contains(el)) && el.closest && el.closest(CONTROL_SEL)) hit = true;
      }
    }
    root.style.pointerEvents = prev;
    return hit;
  }
  function setGhost(on) {
    root.style.opacity = on ? '0.35' : '';
    root.style.pointerEvents = on ? 'none' : '';
  }
  function dodge() {
    if (root.classList.contains('is-hidden')) return;
    var saved = LS.get('amk.skilly.pos', null);
    setGhost(false);
    if (!coversControl()) return;
    if (!saved) {
      var cur = root.getBoundingClientRect().left + root.offsetWidth / 2 > window.innerWidth / 2 ? 'right' : 'left';
      dodgeSide = cur === 'right' ? 'left' : 'right';
      place(null);
      if (!coversControl()) return;
      dodgeSide = cur;
      place(null);
    }
    setGhost(true);
  }
  function scheduleDodge() {
    clearTimeout(dodgeTimer);
    dodgeTimer = setTimeout(dodge, 220);
  }

  function savePos() {
    var r = root.getBoundingClientRect();
    LS.set('amk.skilly.pos', { x: r.left / window.innerWidth, y: r.top / window.innerHeight });
  }

  // ───────────── Речь и настроение ─────────────
  function positionBubble() {
    var r = root.getBoundingClientRect();
    var bw = bubble.offsetWidth, bh = bubble.offsetHeight;
    var left = r.left + r.width / 2 > window.innerWidth / 2 ? r.right - bw : r.left;
    left = Math.max(12, Math.min(window.innerWidth - bw - 12, left));
    var top = r.top - bh - 10;
    if (top < 8) top = Math.min(window.innerHeight - bh - 8, r.bottom + 10);
    bubble.style.left = left + 'px';
    bubble.style.top = top + 'px';
  }
  function say(html, ms, keep) {
    if (root.classList.contains('is-hidden') || root.classList.contains('is-tucked')) return;
    clearTimeout(bubbleTimer);
    bubble.innerHTML = '<button type="button" class="sk-x" aria-label="' + tr('close') + '">×</button><b class="sk-name">' + tr('name') + '</b>' + html;
    bubble.querySelector('.sk-x').onclick = hush;
    bubble.classList.add('on');
    positionBubble();
    var talk = Math.min(2600, 600 + String(html).replace(/<[^>]+>/g, '').length * 35);
    if (!keep) bubbleTimer = setTimeout(hush, ms || Math.max(4500, talk + 3000));
  }
  function hush() { clearTimeout(bubbleTimer); bubble.classList.remove('on'); state.busy = false; }
  function mood(name, ms) {
    ['is-happy', 'is-sad', 'is-surprised', 'is-dizzy', 'is-love', 'is-sleep'].forEach(function (c) { root.classList.remove(c); });
    clearTimeout(moodTimer);
    figMood(name);
    if (name) {
      root.classList.add('is-' + name);
      if (ms !== 0) moodTimer = setTimeout(function () { mood(null); }, ms || 2400);
    }
    state.sleeping = name === 'sleep';
  }
  function anim(cls, ms) {
    if (reduced) return;
    root.classList.remove(cls); void root.offsetWidth; root.classList.add(cls);
    setTimeout(function () { root.classList.remove(cls); }, ms || 800);
  }
  function sfx(k) { try { if (window.AMKTheme && window.AMKTheme.playSfx) { muteEvent = true; window.AMKTheme.playSfx(k); muteEvent = false; } } catch (e) { muteEvent = false; } }
  var muteEvent = false;

  // ───────────── Эффекты ─────────────
  function confetti(n) {
    if (reduced) return;
    var colors = ['#f43f5e', '#f59e0b', '#22c55e', '#38bdf8', '#8b5cf6', '#facc15'];
    for (var i = 0; i < (n || 80); i++) {
      var c = el('i', 'sk-confetti');
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = pick(colors);
      c.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
      c.style.setProperty('--rot', (Math.random() * 1080 - 540) + 'deg');
      c.style.animationDuration = (1.8 + Math.random() * 1.8) + 's';
      c.style.animationDelay = Math.random() * 0.5 + 's';
      document.body.appendChild(c);
      setTimeout(function (x) { return function () { x.remove(); }; }(c), 4200);
    }
  }
  function hearts() {
    var r = root.getBoundingClientRect();
    for (var i = 0; i < 5; i++) {
      var h = el('span', 'sk-heart', pick(['💙', '💛', '⭐', '✨']));
      h.style.left = (r.left + r.width * (0.2 + Math.random() * 0.6)) + 'px';
      h.style.top = (r.top + 10) + 'px';
      h.style.animationDelay = i * 0.12 + 's';
      document.body.appendChild(h);
      setTimeout(function (x) { return function () { x.remove(); }; }(h), 1600);
    }
  }

  // ───────────── Меню и фишки ─────────────
  function menu() {
    state.busy = true;
    var items = [['tip', '💡'], ['fact', '🔧'], ['joke', '😄'], ['quiz', '🎯'], ['game', '🔩'], ['hide', '🙈']];
    var html = '<div>' + greetingLine() + '</div><div class="sk-menu">'
      + items.map(function (it) { return '<button type="button" data-k="' + it[0] + '">' + it[1] + ' ' + tr(it[0]) + '</button>'; }).join('') + '</div>';
    say(html, 0, true);
    Array.prototype.forEach.call(bubble.querySelectorAll('.sk-menu button'), function (b) {
      b.onclick = function () { action(b.getAttribute('data-k')); };
    });
    var first = bubble.querySelector('.sk-menu button');
    if (first) first.focus({ preventScroll: true });
  }
  function greetingLine() {
    var h = new Date().getHours();
    return pick(tr(h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'day' : h < 23 ? 'evening' : 'night'));
  }
  function action(k) {
    sfx('click');
    if (k === 'tip') {
      var L = TIPS[lang()] || TIPS.ru;
      say('💡 ' + pick(L[page] || TIPS.ru[page] || L._));
      mood('happy', 1800);
    } else if (k === 'fact') {
      say('🔧 ' + pick(FACTS)); mood('surprised', 1800);
    } else if (k === 'joke') {
      say('😄 ' + pick(JOKES)); setTimeout(function () { mood('happy', 2200); anim('is-giggle', 1000); }, 1600);
    } else if (k === 'quiz') {
      quiz();
    } else if (k === 'game') {
      hush(); game();
    } else if (k === 'hide') {
      hide();
    }
  }
  function quiz() {
    state.busy = true;
    var q = pick(QUIZ);
    var order = q.a.map(function (_, i) { return i; }).sort(function () { return Math.random() - 0.5; });
    say('<div>🎯 ' + q.q + '</div><div class="sk-opts">' + order.map(function (i) { return '<button type="button" data-i="' + i + '">' + q.a[i] + '</button>'; }).join('') + '</div>', 0, true);
    mood('surprised', 1400);
    Array.prototype.forEach.call(bubble.querySelectorAll('.sk-opts button'), function (b) {
      b.onclick = function () {
        var i = +b.getAttribute('data-i');
        var ok = i === q.r;
        state.quiz.t++; if (ok) state.quiz.r++;
        LS.set('amk.skilly.quiz', state.quiz);
        Array.prototype.forEach.call(bubble.querySelectorAll('.sk-opts button'), function (x) {
          x.disabled = true;
          if (+x.getAttribute('data-i') === q.r) x.classList.add('ok'); else if (x === b) x.classList.add('bad');
        });
        sfx(ok ? 'success' : 'error');
        if (ok) { mood('happy', 2200); anim('is-jump', 700); hearts(); } else { mood('sad', 2200); }
        setTimeout(function () {
          say((ok ? tr('right') : tr('wrong')(q.a[q.r])) + '<br><small style="opacity:.75">' + tr('score')(state.quiz.r, state.quiz.t) + '</small>'
            + '<div class="sk-menu"><button type="button" data-k="quiz">🎯 ' + tr('quiz') + '</button><button type="button" data-k="close">✖ ' + tr('close') + '</button></div>', 7000);
          Array.prototype.forEach.call(bubble.querySelectorAll('.sk-menu button'), function (x) {
            x.onclick = function () { if (x.getAttribute('data-k') === 'quiz') quiz(); else hush(); };
          });
        }, 1100);
      };
    });
  }

  // Мини-игра «Поймай гайки»
  function game() {
    if (state.game) return;
    state.game = true;
    var score = 0, left = 20;
    var hud = el('div', 'sk-hud', '🔩 0 · ⏱ 20');
    document.body.appendChild(hud);
    say(tr('gameStart'), 2500);
    mood('happy', 0);
    var spawn = setInterval(function () {
      var n = el('button', 'sk-nut', NUT);
      n.type = 'button';
      n.setAttribute('aria-label', '🔩');
      n.style.left = (5 + Math.random() * 88) + 'vw';
      n.style.animationDuration = (2.6 + Math.random() * 2.2 - Math.min(1.2, (20 - left) * 0.05)) + 's';
      n.onpointerdown = function (e) {
        e.preventDefault();
        if (n.classList.contains('pop')) return;
        score++;
        n.classList.add('pop');
        sfx('step');
        hud.textContent = '🔩 ' + score + ' · ⏱ ' + left;
        setTimeout(function () { n.remove(); }, 320);
      };
      n.addEventListener('animationend', function (e) { if (e.animationName === 'skFall') n.remove(); });
      document.body.appendChild(n);
    }, 520);
    var tick = setInterval(function () {
      left--;
      hud.textContent = '🔩 ' + score + ' · ⏱ ' + left;
      if (left <= 0) {
        clearInterval(spawn); clearInterval(tick);
        setTimeout(function () { Array.prototype.forEach.call(document.querySelectorAll('.sk-nut'), function (x) { x.remove(); }); hud.remove(); }, 400);
        var best = Math.max(score, LS.get('amk.skilly.best', 0));
        var isRecord = score > 0 && score >= best && score > LS.get('amk.skilly.best', 0);
        LS.set('amk.skilly.best', best);
        state.game = false;
        mood(score >= 10 ? 'love' : 'happy', 3000);
        anim('is-flip', 900);
        if (isRecord) { confetti(90); sfx('success'); }
        say(tr('gameEnd')(score, best), 6000);
      }
    }, 1000);
  }

  function hide() {
    hush();
    root.classList.add('is-hidden');
    peek.classList.add('on');
    LS.set('amk.skilly.hidden', true);
  }
  function show() {
    root.classList.remove('is-hidden');
    peek.classList.remove('on');
    LS.set('amk.skilly.hidden', false);
    anim('is-jump', 700);
  }
  function party() {
    show();
    root.classList.add('is-party');
    confetti(140);
    sfx('success');
    say(tr('party'), 5000);
    mood('love', 5000);
    setTimeout(function () { root.classList.remove('is-party'); }, 5200);
  }

  // Глаза за курсором ведёт сама библиотека skilly.js (mount с track)
  var look = null;
  function lookAt() {}

  // ───────────── Взаимодействие ─────────────
  function wakeIfSleeping() {
    state.lastInput = Date.now();
    if (state.sleeping) { mood('surprised', 1200); anim('is-jump', 700); say(pick(tr('wake')), 3500); }
  }
  function bindPointer() {
    var drag = null;
    root.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var r = root.getBoundingClientRect();
      drag = { sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, moved: false, hist: [] };
      root.setPointerCapture(e.pointerId);
    });
    root.addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 7) return;
      if (!drag.moved) { drag.moved = true; root.classList.add('is-drag'); root.style.transition = 'none'; hush(); mood('surprised', 0); }
      root.style.left = Math.max(0, Math.min(window.innerWidth - root.offsetWidth, e.clientX - drag.ox)) + 'px';
      root.style.top = Math.max(0, Math.min(window.innerHeight - root.offsetHeight, e.clientY - drag.oy)) + 'px';
      drag.hist.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      if (drag.hist.length > 5) drag.hist.shift();
    });
    var end = function () {
      if (!drag) return;
      var d = drag; drag = null;
      root.classList.remove('is-drag');
      root.style.transition = '';
      if (!d.moved) { onClick(); return; }
      savePos();
      var h = d.hist, v = 0;
      if (h.length > 1) { var a = h[0], b = h[h.length - 1]; v = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, b.t - a.t); }
      if (v > 1.1) { anim('is-flip', 850); mood('dizzy', 1800); say(pick(tr('thrown')), 2500); } else { mood('happy', 1200); }
    };
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
      if (e.key === 'Escape') hush();
    });
    root.addEventListener('mouseenter', function () { if (!state.sleeping && !state.busy) mood('happy', 0); });
    root.addEventListener('mouseleave', function () { if (root.classList.contains('is-happy') && !state.busy) mood(null); });
  }
  function onClick() {
    var now = Date.now();
    if (state.sleeping) { wakeIfSleeping(); return; }
    state.clicks = state.clicks.filter(function (t) { return now - t < 1500; });
    state.clicks.push(now);
    if (state.clicks.length >= 5) {
      state.clicks = [];
      anim('is-giggle', 1000); mood('happy', 2000); hearts(); say(pick(tr('tickle')), 2600); sfx('step');
      return;
    }
    if (bubble.classList.contains('on') && state.busy) { hush(); return; }
    anim('is-jump', 650);
    menu();
  }

  function bindWorld() {
    document.addEventListener('mousemove', function (e) { lookAt(e.clientX, e.clientY); state.lastInput = Date.now(); if (state.sleeping) wakeIfSleeping(); }, { passive: true });
    document.addEventListener('mouseleave', function () { lookAt(null); });
    document.addEventListener('touchstart', function (e) { var t = e.touches[0]; if (t) lookAt(t.clientX, t.clientY); wakeIfSleeping(); }, { passive: true });
    document.addEventListener('keydown', function () { state.lastInput = Date.now(); });

    // Скорость прокрутки → головокружение, конец страницы → радость
    var lastY = window.scrollY, lastT = performance.now(), fast = 0, cheered = false;
    window.addEventListener('scroll', function () {
      var now = performance.now(), y = window.scrollY;
      var v = Math.abs(y - lastY) / Math.max(1, now - lastT);
      lastY = y; lastT = now;
      state.lastInput = Date.now();
      if (look) lookAt(look.x, look.y);
      fast = v > 4 ? fast + 1 : Math.max(0, fast - 1);
      if (fast > 10 && !root.classList.contains('is-dizzy') && !state.busy) { fast = 0; mood('dizzy', 2200); say(pick(tr('dizzy')), 2800); }
      tuckWhileScrolling();
      var doc = document.documentElement;
      if (!cheered && doc.scrollHeight > window.innerHeight * 2.2 && y + window.innerHeight >= doc.scrollHeight - 4) {
        cheered = true; mood('happy', 2400); anim('is-jump', 700); say(pick(tr('bottom')), 3500);
      }
    }, { passive: true });

    // Сон без дела
    setInterval(function () {
      if (!state.sleeping && !state.busy && !state.game && Date.now() - state.lastInput > 45000 && !root.classList.contains('is-hidden')) { hush(); mood('sleep', 0); }
    }, 4000);

    // Реакция на ответы в уроках
    document.addEventListener('amk:sfx', function (e) {
      if (muteEvent || state.game) return;
      var k = e.detail && e.detail.kind;
      if (!/lesson_player|tasks|simulator|learn/.test(page)) return;
      if (k === 'success') { mood('happy', 2400); anim('is-jump', 700); hearts(); if (Math.random() < 0.6) say(pick(tr('success')), 2800); }
      else if (k === 'error') { mood('sad', 2400); if (Math.random() < 0.6) say(pick(tr('error')), 3200); }
    });

    // Секреты: Konami и слово «skilly»
    var seq = [], KON = 'ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,b,a', word = '';
    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      var typing = /INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable);
      seq.push(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (seq.length > 10) seq.shift();
      if (seq.join(',') === KON) { seq = []; party(); }
      if (!typing && e.key.length === 1) { word = (word + e.key.toLowerCase()).slice(-6); if (word === 'skilly' || word === 'скилли') { word = ''; party(); } }
    });

    window.addEventListener('resize', function () { place(LS.get('amk.skilly.pos', null)); if (bubble.classList.contains('on')) positionBubble(); scheduleDodge(); });
    // Прокрутка в любом контейнере (в уроке листается не окно, а панель шага) и фокус на поле
    document.addEventListener('scroll', scheduleDodge, { passive: true, capture: true });
    document.addEventListener('focusin', scheduleDodge);
    document.addEventListener('click', scheduleDodge, true);
    setTimeout(scheduleDodge, 1800);
    document.addEventListener('amk:theme', function () { /* цвет обложки берётся из --accent автоматически */ });
    window.addEventListener('eduspace:localeChanged', function () { root.setAttribute('aria-label', tr('name')); peek.textContent = '📘 ' + tr('hidden'); });
  }

  // На телефоне Скилли не должен закрывать кнопки: пока страницу листают, он уезжает вниз
  // и возвращается через секунду после остановки. Сохранённое положение и «спрятать» не трогаем.
  var phoneMq = window.matchMedia ? window.matchMedia('(max-width: 640px)') : null;
  var tuckTimer = 0;
  function tuckWhileScrolling() {
    if (!phoneMq || !phoneMq.matches || state.game) return;
    if (!root.classList.contains('is-tucked')) {
      root.classList.add('is-tucked');
      if (bubble.classList.contains('on') && !state.busy) hush();
    }
    clearTimeout(tuckTimer);
    tuckTimer = setTimeout(function () { root.classList.remove('is-tucked'); }, 1200);
  }

  // Приветствие и серия дней
  function greet() {
    var today = new Date().toISOString().slice(0, 10);
    var v = LS.get('amk.skilly.visits', { last: '', streak: 0 });
    var y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    var first = v.last !== today;
    if (first) { v.streak = v.last === y ? v.streak + 1 : 1; v.last = today; LS.set('amk.skilly.visits', v); }
    var seenThisSession = false;
    try { seenThisSession = sessionStorage.getItem('amk.skilly.hi') === '1'; sessionStorage.setItem('amk.skilly.hi', '1'); } catch (e) {}
    if (root.classList.contains('is-hidden') || seenThisSession) return;
    setTimeout(function () {
      if (!reduced) { figMood('hello'); clearTimeout(moodTimer); moodTimer = setTimeout(function () { mood(null); }, 2200); }
      var msg = greetingLine();
      if (first && v.streak >= 2) msg = tr('streak')(v.streak);
      say(msg, 6000);
    }, 1400);
  }

  function init() {
    if (document.getElementById('sk-css') || !document.body || /^(admin|404)$/.test(page)) return;
    if (!window.AMKSkilly || !window.AMKSkilly.mount) return; // нет js/skilly.js — нечем рисовать
    // на главной уже живёт Скилли-гид (js/skilly-guide.js) — второй Скилли там лишний
    if (document.getElementById('skg') || document.querySelector('script[src*="skilly-guide"]')) return;
    build();
    bindPointer();
    bindWorld();
    greet();
  }

  window.AMKSkillyHelper = {
    say: function (t, ms) { say(t, ms); },
    mood: function (m, ms) { mood(m, ms); },
    hide: hide, show: show, party: party, game: game
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
