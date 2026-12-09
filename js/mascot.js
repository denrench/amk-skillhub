/**
 * AMK SkillHub — талисман сайта «Скилли» (книжка-помощник).
 *
 * Живёт в углу каждой страницы (подключается из js/theme.js):
 *   • следит глазами за курсором, моргает, покачивается, машет при встрече;
 *   • приветствует по времени суток и считает дни подряд на сайте;
 *   • по клику — меню: совет к странице, факт, шутка, вопрос-викторина, мини-игра «Поймай гайки»;
 *   • его можно перетащить куда угодно (место запоминается), а если бросить — кувыркнётся;
 *   • засыпает без дела, от быстрой прокрутки кружится голова, от 5 быстрых кликов — щекотно;
 *   • радуется правильным ответам в уроках и подбадривает при ошибке (событие amk:sfx);
 *   • одевается по странице: каска в 3D-студии и тренажёре, шапочка выпускника в учебнике и уроках,
 *     колпак Деда Мороза в декабре–январе;
 *   • секрет: код ↑↑↓↓←→←→BA или слово «skilly» — вечеринка с конфетти.
 * API: window.AMKSkilly = { say(text, ms), mood(name), hide(), show(), party() }
 */
(function () {
  'use strict';
  if (window.AMKSkilly || window.top !== window) return;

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
  var SVG = ''
    + '<svg class="sk-svg" viewBox="0 0 100 124" aria-hidden="true" focusable="false">'
    + '<ellipse class="sk-shadow" cx="50" cy="118" rx="24" ry="4.5"/>'
    + '<g class="sk-all">'
    + '<g class="sk-legs"><rect x="36" y="94" width="8" height="16" rx="4"/><rect x="56" y="94" width="8" height="16" rx="4"/>'
    + '<ellipse class="sk-shoe" cx="39" cy="111" rx="7" ry="4"/><ellipse class="sk-shoe" cx="61" cy="111" rx="7" ry="4"/></g>'
    + '<g class="sk-arm-l"><path d="M20 62 Q8 68 9 80" class="sk-limb"/><circle cx="9" cy="81" r="5" class="sk-hand"/></g>'
    + '<g class="sk-arm-r"><path d="M80 62 Q92 56 92 44" class="sk-limb"/><circle cx="92" cy="43" r="5" class="sk-hand"/>'
    + '<g class="sk-wrench"><path d="M92 43 L100 24" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round"/><path d="M97 22 a5 5 0 1 0 7 1 l-3 2 -3 -2z" fill="#94a3b8"/></g></g>'
    + '<g class="sk-body">'
    + '<rect x="16" y="20" width="68" height="78" rx="12" class="sk-cover"/>'
    + '<rect x="16" y="20" width="68" height="78" rx="12" fill="url(#skShine)"/>'
    + '<rect x="23" y="26" width="54" height="59" rx="8" fill="#fff"/>'
    + '<path d="M50 26 V85" stroke="#dbe4f3" stroke-width="1.6"/>'
    + '<path class="sk-page" d="M50 26 H69 a8 8 0 0 1 8 8 V77 a8 8 0 0 1 -8 8 H50z" fill="#EAF1FF"/>'
    + '<text x="50" y="94.5" text-anchor="middle" font-size="7.5" font-weight="900" letter-spacing="1.5" fill="#fff" font-family="Inter,system-ui,sans-serif">AMK</text>'
    + '<g class="sk-face">'
    + '<g class="sk-eyes"><circle cx="39" cy="50" r="8" fill="#fff" stroke="#1B2B4D" stroke-width="1.4"/><circle cx="61" cy="50" r="8" fill="#fff" stroke="#1B2B4D" stroke-width="1.4"/>'
    + '<circle class="sk-pupil" data-cx="39" cx="39" cy="50" r="4" fill="#1B2B4D"/><circle class="sk-pupil" data-cx="61" cx="61" cy="50" r="4" fill="#1B2B4D"/>'
    + '<circle class="sk-glint" cx="41" cy="47.5" r="1.4" fill="#fff"/><circle class="sk-glint" cx="63" cy="47.5" r="1.4" fill="#fff"/>'
    + '<rect class="sk-lid" x="30.5" y="41.5" width="17" height="17" rx="8.5" fill="#fff"/><rect class="sk-lid" x="52.5" y="41.5" width="17" height="17" rx="8.5" fill="#EAF1FF"/></g>'
    + '<path class="sk-eyes-happy" d="M32 52 q7 -8 14 0 M54 52 q7 -8 14 0" fill="none" stroke="#1B2B4D" stroke-width="2.6" stroke-linecap="round"/>'
    + '<path class="sk-eyes-sleep" d="M32 51 q7 5 14 0 M54 51 q7 5 14 0" fill="none" stroke="#1B2B4D" stroke-width="2.4" stroke-linecap="round"/>'
    + '<g class="sk-eyes-dizzy" fill="none" stroke="#1B2B4D" stroke-width="1.8" stroke-linecap="round"><path d="M39 50 m-1 0 a1 1 0 1 1 2 0 a3 3 0 1 1 -5 0 a5 5 0 1 1 9 0"/><path d="M61 50 m-1 0 a1 1 0 1 1 2 0 a3 3 0 1 1 -5 0 a5 5 0 1 1 9 0"/></g>'
    + '<g class="sk-eyes-love" fill="#ef4444"><path d="M39 56 l-7 -7 a4 4 0 0 1 7 -4 a4 4 0 0 1 7 4z"/><path d="M61 56 l-7 -7 a4 4 0 0 1 7 -4 a4 4 0 0 1 7 4z"/></g>'
    + '<circle cx="31" cy="63" r="4" fill="#fda4af" opacity=".55"/><circle cx="69" cy="63" r="4" fill="#fda4af" opacity=".55"/>'
    + '<path class="sk-mouth" d="M43 66 q7 6 14 0" fill="none" stroke="#e8613c" stroke-width="2.4" stroke-linecap="round"/>'
    + '<ellipse class="sk-mouth-o" cx="50" cy="68" rx="3.6" ry="4.4" fill="#7c2d12"/>'
    + '<path class="sk-mouth-big" d="M41 64 q9 12 18 0z" fill="#7c2d12"/>'
    + '<path class="sk-sweat" d="M74 36 q3 5 0 8 q-3 -3 0 -8z" fill="#7dd3fc"/>'
    + '</g>'
    + '<g class="sk-glasses" fill="none" stroke="#0f172a" stroke-width="2"><circle cx="39" cy="50" r="10"/><circle cx="61" cy="50" r="10"/><path d="M49 50 h2"/></g>'
    + '</g>'
    + '<g class="sk-hat sk-hat-hard"><path d="M20 26 q30 -30 60 0z" fill="#facc15"/><rect x="14" y="24" width="72" height="6" rx="3" fill="#eab308"/><rect x="46" y="4" width="8" height="18" rx="3" fill="#fde047"/></g>'
    + '<g class="sk-hat sk-hat-grad"><path d="M50 4 L88 16 L50 28 L12 16z" fill="#1e293b"/><rect x="34" y="19" width="32" height="9" rx="2" fill="#0f172a"/><path d="M86 16 V32" stroke="#facc15" stroke-width="2"/><circle cx="86" cy="33" r="3" fill="#facc15"/></g>'
    + '<g class="sk-hat sk-hat-santa"><path d="M22 24 Q40 -4 74 6 Q84 10 86 22z" fill="#dc2626"/><rect x="16" y="20" width="68" height="9" rx="4.5" fill="#fff"/><circle cx="87" cy="23" r="5.5" fill="#fff"/></g>'
    + '</g>'
    + '<g class="sk-zzz" fill="#93c5fd" font-weight="800" font-family="system-ui,sans-serif"><text x="78" y="20" font-size="12">z</text><text x="86" y="10" font-size="9">z</text><text x="92" y="3" font-size="7">z</text></g>'
    + '<defs><linearGradient id="skShine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'
    + '</svg>';

  var CSS = ''
    + '.sk-root{position:fixed;z-index:9000;width:84px;height:104px;left:16px;bottom:16px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;--sk-cover:var(--accent,#2F6FDB);--sk-limb:#cbd5e1}'
    + '[data-theme=light] .sk-root{--sk-limb:#1B2B4D}'
    + '.sk-root.is-drag{cursor:grabbing}'
    + '.sk-root:focus-visible{outline:3px solid var(--accent,#38bdf8);outline-offset:4px;border-radius:16px}'
    + '.sk-svg{width:100%;height:100%;overflow:visible;display:block;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}'
    + '.sk-shadow{fill:rgba(0,0,0,.22);transform-origin:50px 118px;animation:skShadow 3.2s ease-in-out infinite}'
    + '.sk-all{transform-origin:50px 110px;animation:skBob 3.2s ease-in-out infinite}'
    + '.sk-cover{fill:var(--sk-cover)}'
    + ''
    + '.sk-legs rect{fill:var(--sk-limb)}.sk-shoe{fill:var(--sk-cover);stroke:var(--sk-limb);stroke-width:1.2}'
    + '.sk-limb{fill:none;stroke:var(--sk-limb);stroke-width:4;stroke-linecap:round}.sk-hand{fill:#fff;stroke:var(--sk-limb);stroke-width:1.6}'
    + '.sk-arm-r{transform-origin:80px 62px;transform:rotate(55deg);transition:transform .4s}'
    + '.sk-arm-l{transform-origin:20px 62px}'
    + '.sk-lid{transform-box:fill-box;transform-origin:center;transform:scaleY(0);animation:skBlink 5s infinite}'
    + '.sk-page{transform-origin:50px 58px;transform-box:view-box}'
    + '.sk-eyes-happy,.sk-eyes-sleep,.sk-eyes-dizzy,.sk-eyes-love,.sk-mouth-o,.sk-mouth-big,.sk-sweat,.sk-zzz,.sk-hat,.sk-glasses,.sk-wrench{display:none}'
    + '.sk-root.hat-hard .sk-hat-hard,.sk-root.hat-grad .sk-hat-grad,.sk-root.hat-santa .sk-hat-santa,.sk-root.has-glasses .sk-glasses,.sk-root.has-wrench .sk-wrench{display:inline}'
    + '.sk-root.is-wave .sk-arm-r{animation:skWave .5s ease-in-out 3}'
    + '.sk-root.is-happy .sk-eyes,.sk-root.is-sleep .sk-eyes,.sk-root.is-dizzy .sk-eyes,.sk-root.is-love .sk-eyes{display:none}'
    + '.sk-root.is-happy .sk-eyes-happy,.sk-root.is-sleep .sk-eyes-sleep,.sk-root.is-dizzy .sk-eyes-dizzy,.sk-root.is-love .sk-eyes-love{display:inline}'
    + '.sk-root.is-happy .sk-mouth,.sk-root.is-love .sk-mouth{display:none}.sk-root.is-happy .sk-mouth-big,.sk-root.is-love .sk-mouth-big{display:inline}'
    + '.sk-root.is-sad .sk-mouth{d:path("M43 69 q7 -6 14 0")}.sk-root.is-sad .sk-sweat{display:inline}'
    + '.sk-root.is-surprised .sk-mouth,.sk-root.is-sleep .sk-mouth{display:none}.sk-root.is-surprised .sk-mouth-o,.sk-root.is-sleep .sk-mouth-o{display:inline}'
    + '.sk-root.is-sleep .sk-mouth-o{transform-box:fill-box;transform-origin:center;transform:scale(.6)}'
    + '.sk-root.is-sleep .sk-zzz{display:inline;animation:skZ 2.4s ease-in-out infinite}'
    + '.sk-root.is-sleep .sk-all{animation:skBreath 3.6s ease-in-out infinite}'
    + '.sk-root.is-dizzy .sk-eyes-dizzy{transform-origin:50px 50px;animation:skSpin 1s linear infinite}'
    + '.sk-root.is-dizzy .sk-all{animation:skWobble .6s ease-in-out infinite}'
    + '.sk-root.is-talk .sk-mouth{animation:skTalk .22s ease-in-out infinite alternate}'
    + '.sk-root.is-jump .sk-all{animation:skJump .6s cubic-bezier(.3,1.5,.5,1)}'
    + '.sk-root.is-flip .sk-all{animation:skFlip .8s cubic-bezier(.4,0,.2,1)}'
    + '.sk-root.is-flip .sk-page{animation:skPage .8s ease}'
    + '.sk-root.is-giggle .sk-all{animation:skGiggle .12s linear 8}'
    + '.sk-root.is-party .sk-cover{animation:skDisco .5s steps(1) infinite}'
    + '.sk-root.is-party .sk-all{animation:skDance .5s ease-in-out infinite alternate}'
    + '.sk-root.is-hidden{transform:translateY(160%);pointer-events:none;transition:transform .45s cubic-bezier(.5,-0.4,.6,1)}'
    + '.sk-root{transition:transform .5s cubic-bezier(.3,1.4,.5,1)}'
    + '.sk-bubble{position:fixed;z-index:9001;max-width:min(300px,calc(100vw - 24px));background:var(--surface-solid,#0f172a);color:var(--ink,#f1f5f9);border:1px solid rgba(148,163,184,.35);border-radius:16px;padding:11px 13px;font:500 14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.35);opacity:0;transform:translateY(8px) scale(.96);transition:opacity .2s,transform .2s;pointer-events:none}'
    + '[data-theme=light] .sk-bubble{background:#fff;color:#0f172a}'
    + '[data-theme=graphite] .sk-bubble{background:#22252e}'
    + '.sk-bubble.on{opacity:1;transform:none;pointer-events:auto}'
    + '.sk-bubble b.sk-name{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent,#38bdf8);margin-bottom:3px}'
    + '.sk-bubble .sk-x{position:absolute;top:6px;right:8px;border:0;background:none;color:inherit;opacity:.55;cursor:pointer;font-size:16px;line-height:1}'
    + '.sk-menu{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}'
    + '.sk-menu button,.sk-opts button{border:1px solid rgba(148,163,184,.35);background:rgba(148,163,184,.12);color:inherit;border-radius:10px;padding:7px 8px;font:600 13px Inter,system-ui,sans-serif;cursor:pointer;text-align:left}'
    + '.sk-menu button:hover,.sk-opts button:hover{border-color:var(--accent,#38bdf8);background:rgba(56,189,248,.16)}'
    + '.sk-opts{display:grid;gap:6px;margin-top:8px}'
    + '.sk-opts button.ok{border-color:#22c55e;background:rgba(34,197,94,.2)}.sk-opts button.bad{border-color:#ef4444;background:rgba(239,68,68,.18)}'
    + '.sk-peek{position:fixed;z-index:9000;left:12px;bottom:0;border:0;border-radius:12px 12px 0 0;padding:6px 12px 5px;background:var(--accent,#2F6FDB);color:#0b1220;font:700 12px Inter,system-ui,sans-serif;cursor:pointer;transform:translateY(100%);transition:transform .3s}'
    + '.sk-peek.on{transform:none}'
    + '.sk-nut{position:fixed;z-index:9002;top:-50px;width:44px;height:44px;border:0;padding:0;background:none;cursor:crosshair;animation:skFall linear forwards}'
    + '.sk-nut svg{width:100%;height:100%;animation:skSpin 1.4s linear infinite}'
    + '.sk-nut.pop{animation:skPop .3s ease-out forwards;pointer-events:none}'
    + '.sk-hud{position:fixed;z-index:9003;top:76px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,.9);color:#fff;border-radius:999px;padding:7px 16px;font:800 15px Inter,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)}'
    + '.sk-confetti{position:fixed;z-index:9004;top:-12px;width:9px;height:14px;border-radius:2px;pointer-events:none;animation:skConf linear forwards}'
    + '.sk-heart{position:fixed;z-index:9001;pointer-events:none;font-size:18px;animation:skHeart 1.1s ease-out forwards}'
    + '@keyframes skBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}'
    + '@keyframes skShadow{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.86)}}'
    + '@keyframes skBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.97)}}'
    + '@keyframes skBlink{0%,92%,100%{transform:scaleY(0)}95%{transform:scaleY(1)}}'
    + '@keyframes skWave{0%,100%{transform:rotate(0)}50%{transform:rotate(-28deg)}}'
    + '@keyframes skZ{0%,100%{opacity:.4;transform:translateY(0)}50%{opacity:1;transform:translateY(-4px)}}'
    + '@keyframes skSpin{to{transform:rotate(360deg)}}'
    + '@keyframes skWobble{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}'
    + '@keyframes skTalk{to{d:path("M43 65 q7 10 14 0")}}'
    + '@keyframes skJump{0%,100%{transform:none}40%{transform:translateY(-22px) scaleY(1.05)}70%{transform:translateY(0) scaleY(.92)}}'
    + '@keyframes skFlip{0%{transform:none}50%{transform:translateY(-30px) rotate(180deg)}100%{transform:rotate(360deg)}}'
    + '@keyframes skPage{0%,100%{transform:none}50%{transform:scaleX(-1)}}'
    + '@keyframes skGiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-7deg)}75%{transform:rotate(7deg)}}'
    + '@keyframes skDisco{0%{fill:#f43f5e}25%{fill:#f59e0b}50%{fill:#22c55e}75%{fill:#8b5cf6}}'
    + '@keyframes skDance{from{transform:rotate(-8deg) translateY(0)}to{transform:rotate(8deg) translateY(-8px)}}'
    + '@keyframes skFall{to{transform:translateY(calc(100vh + 100px)) rotate(200deg)}}'
    + '@keyframes skPop{to{transform:scale(1.8);opacity:0}}'
    + '@keyframes skConf{to{transform:translate(var(--dx),calc(100vh + 30px)) rotate(var(--rot));opacity:.9}}'
    + '@keyframes skHeart{0%{opacity:1;transform:translateY(0) scale(.6)}100%{opacity:0;transform:translateY(-50px) scale(1.3)}}'
    + '@media (max-width:640px){.sk-root{width:62px;height:77px}}'
    + '@media (prefers-reduced-motion:reduce){.sk-all,.sk-shadow,.sk-lid,.sk-zzz{animation:none!important}}'
    + '@media print{.sk-root,.sk-bubble,.sk-peek{display:none!important}}';

  var NUT = '<svg viewBox="0 0 40 40"><path d="M20 2 L36 11 V29 L20 38 L4 29 V11z" fill="#94a3b8" stroke="#475569" stroke-width="2"/><circle cx="20" cy="20" r="7.5" fill="#1e293b"/><circle cx="20" cy="20" r="7.5" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="2 2"/></svg>';

  // ───────────── Сборка ─────────────
  var root, bubble, peek, bubbleTimer = 0, moodTimer = 0;
  var state = { mood: null, sleeping: false, busy: false, lastInput: Date.now(), clicks: [], quiz: LS.get('amk.skilly.quiz', { r: 0, t: 0 }) };

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function build() {
    var st = el('style'); st.id = 'sk-css'; st.textContent = CSS; document.head.appendChild(st);
    root = el('div', 'sk-root', SVG);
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
    peek.onclick = function () { show(); say(pick(tr('wake'))); };
    dress();
    place(LS.get('amk.skilly.pos', null));
    if (LS.get('amk.skilly.hidden', false)) { root.classList.add('is-hidden'); peek.classList.add('on'); }
  }

  // Наряд по странице и сезону
  function dress() {
    var m = new Date().getMonth();
    if (m === 11 || m === 0) root.classList.add('hat-santa');
    else if (/3d-studio|simulator|student-workspace/.test(page)) root.classList.add('hat-hard');
    else if (/learn|lesson_player|gradebook|verify/.test(page)) root.classList.add('hat-grad');
    if (/lesson_player|learn|tasks/.test(page)) root.classList.add('has-glasses');
    if (/3d-studio|simulator|tools|tasks/.test(page)) root.classList.add('has-wrench');
  }

  // Позиция (доли экрана), отступ над нижней панелью урока
  var baseBottom = /lesson_player/.test(page) ? 86 : 16;
  function place(p) {
    var w = root.offsetWidth || 84, h = root.offsetHeight || 104;
    if (!p) { root.style.left = '16px'; root.style.top = (window.innerHeight - h - baseBottom) + 'px'; root.style.bottom = 'auto'; return; }
    var x = Math.max(4, Math.min(window.innerWidth - w - 4, p.x * window.innerWidth));
    var y = Math.max(60, Math.min(window.innerHeight - h - 4, p.y * window.innerHeight));
    root.style.left = x + 'px'; root.style.top = y + 'px'; root.style.bottom = 'auto';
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
    if (root.classList.contains('is-hidden')) return;
    clearTimeout(bubbleTimer);
    bubble.innerHTML = '<button type="button" class="sk-x" aria-label="' + tr('close') + '">×</button><b class="sk-name">' + tr('name') + '</b>' + html;
    bubble.querySelector('.sk-x').onclick = hush;
    bubble.classList.add('on');
    positionBubble();
    root.classList.add('is-talk');
    var talk = Math.min(2600, 600 + String(html).replace(/<[^>]+>/g, '').length * 35);
    setTimeout(function () { root.classList.remove('is-talk'); }, talk);
    if (!keep) bubbleTimer = setTimeout(hush, ms || Math.max(4500, talk + 3000));
  }
  function hush() { clearTimeout(bubbleTimer); bubble.classList.remove('on'); root.classList.remove('is-talk'); state.busy = false; }
  function mood(name, ms) {
    ['is-happy', 'is-sad', 'is-surprised', 'is-dizzy', 'is-love', 'is-sleep'].forEach(function (c) { root.classList.remove(c); });
    clearTimeout(moodTimer);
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

  // ───────────── Глаза ─────────────
  var look = null, lookRaf = 0;
  function updateEyes() {
    lookRaf = 0;
    var r = root.getBoundingClientRect();
    if (!r.width) return;
    var k = r.width / 100;
    Array.prototype.forEach.call(root.querySelectorAll('.sk-pupil'), function (p) {
      var cx = +p.getAttribute('data-cx'), dx = 0, dy = 0;
      if (look) {
        var vx = look.x - (r.left + cx * k), vy = look.y - (r.top + 50 * k);
        var d = Math.sqrt(vx * vx + vy * vy) || 1, m = Math.min(3.2, d / 40);
        dx = vx / d * m; dy = vy / d * m;
      }
      p.setAttribute('cx', (cx + dx).toFixed(2));
      p.setAttribute('cy', (50 + dy).toFixed(2));
    });
  }
  function lookAt(x, y) { look = x == null ? null : { x: x, y: y }; if (!lookRaf) lookRaf = requestAnimationFrame(updateEyes); }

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
      var doc = document.documentElement;
      if (!cheered && doc.scrollHeight > window.innerHeight * 2.2 && y + window.innerHeight >= doc.scrollHeight - 4) {
        cheered = true; mood('happy', 2400); anim('is-jump', 700); say(pick(tr('bottom')), 3500);
      }
    }, { passive: true });

    // Сон без дела
    setInterval(function () {
      if (!state.sleeping && !state.busy && !state.game && Date.now() - state.lastInput > 45000 && !root.classList.contains('is-hidden')) { hush(); mood('sleep', 0); }
      if (window.matchMedia('(hover: none)').matches && !state.sleeping) lookAt(Math.random() * innerWidth, Math.random() * innerHeight * 0.7);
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

    window.addEventListener('resize', function () { place(LS.get('amk.skilly.pos', null)); if (bubble.classList.contains('on')) positionBubble(); });
    document.addEventListener('amk:theme', function () { /* цвет обложки берётся из --accent автоматически */ });
    window.addEventListener('eduspace:localeChanged', function () { root.setAttribute('aria-label', tr('name')); peek.textContent = '📘 ' + tr('hidden'); });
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
      anim('is-wave', 1600);
      mood('happy', 2500);
      var msg = greetingLine();
      if (first && v.streak >= 2) msg = tr('streak')(v.streak);
      say(msg, 6000);
    }, 1400);
  }

  function init() {
    if (document.getElementById('sk-css') || !document.body || /^admin$/.test(page)) return;
    build();
    bindPointer();
    bindWorld();
    greet();
    updateEyes();
  }

  window.AMKSkilly = {
    say: function (t, ms) { say(t, ms); },
    mood: function (m, ms) { mood(m, ms); },
    hide: hide, show: show, party: party, game: game
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
