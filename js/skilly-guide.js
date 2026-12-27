/* AMK SkillHub — Скилли-гид на главной: плавающий помощник с навигацией и подсказками.
   Нужен js/skilly.js. Подключение: <script src="js/skilly.js"></script><script src="js/skilly-guide.js" defer></script>
   Скилли сидит в правом нижнем углу, здоровается, по клику открывает меню разделов,
   а при прокрутке подсказывает, что за блок перед глазами. Можно свернуть — запомнится. */
(function () {
  'use strict';
  if (!window.AMKSkilly || document.getElementById('skg')) return;

  var KEY = 'amk_skilly_guide_v1';
  var store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { store = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* приватный режим */ } }

  var NAV = [
    { href: 'tasks.html', icon: '🚀', title: 'Начать обучение', hint: '100 уроков с игрой, тренажёром и тестом' },
    { href: 'learn.html', icon: '📘', title: 'Учебник', hint: 'Теория по 5 специальностям' },
    { href: '3d-studio.html', icon: '🧊', title: '3D-Студия', hint: 'Двигатель, щиток, кондиционер в 3D' },
    { href: 'features.html', icon: '✨', title: 'Возможности', hint: 'ИИ-наставник, озвучка, античит' },
    { href: 'about.html', icon: '🏫', title: 'О колледже', hint: 'АМК, специальности, контакты' }
  ];

  // Подсказки по блокам главной: срабатывают один раз, когда блок появляется на экране
  var SPOTS = [
    { sel: '#photoreal-3d-showcase', mood: 'hello', text: 'Это 3D-стенды. Покрути модель мышкой!' },
    { sel: '#courses', mood: 'think', text: 'Выбери специальность — покажу её уроки.' },
    { sel: '#express-challenge', mood: 'happy', text: 'Экспресс-вызов! Проверь себя за минуту.' },
    { sel: '#student-tools', mood: 'ai', text: 'Калькуляторы и справочники — без регистрации.' }
  ];

  var TIPS = [
    'Уроки можно смотреть без регистрации, а прогресс сохранится после входа.',
    'В каждом уроке есть ИИ-наставник — он не даёт готовый ответ, а помогает дойти самому.',
    'За урок дают до 3 звёзд: меньше ошибок — больше звёзд.',
    'Сайт работает на телефоне — 3D-стенды тоже.',
    'Есть казахский язык: переключатель РУС / ҚАЗ сверху.'
  ];

  var css = ''
    + '#skg{position:fixed;right:18px;bottom:18px;z-index:900;font:500 0.875rem/1.4 Inter,system-ui,sans-serif;color:#E2E8F0}'
    + '#skg .skg-btn{all:unset;display:block;width:92px;cursor:pointer;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35));transition:transform .2s}'
    + '#skg .skg-btn:hover{transform:translateY(-3px)}#skg .skg-btn:focus-visible{outline:2px solid #60A5FA;outline-offset:4px;border-radius:16px}'
    + '#skg .skl-say{white-space:normal;width:max-content;max-width:220px;text-align:center;left:auto;right:0;transform:translate(0,-6px) scale(.9)}'
    + '#skg .skl-say.is-on{transform:translate(0,-10px) scale(1)}#skg .skl-say:after{left:auto;right:38px}'
    + '#skg .skg-panel{position:absolute;right:0;bottom:calc(100% + 12px);width:min(320px,calc(100vw - 36px));max-height:min(70vh,520px);overflow:auto;'
    + 'background:rgba(11,18,34,.97);border:1px solid rgba(148,163,184,.25);border-radius:20px;padding:14px;box-shadow:0 24px 60px rgba(0,0,0,.45);'
    + 'opacity:0;visibility:hidden;transform:translateY(8px) scale(.97);transform-origin:bottom right;pointer-events:none;transition:opacity .18s,transform .22s,visibility 0s .22s}'
    + '#skg.is-open .skg-panel{opacity:1;visibility:visible;transform:none;pointer-events:auto;transition:opacity .18s,transform .22s}#skg.is-open .skl-say{display:none}'
    + '#skg .skg-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 2px 10px}'
    + '#skg .skg-head b{font:800 1rem Montserrat,Inter,sans-serif;color:#fff}'
    + '#skg .skg-x{all:unset;cursor:pointer;color:#94A3B8;font-size:0.8125rem;padding:4px 8px;border-radius:8px}#skg .skg-x:hover{background:rgba(255,255,255,.08);color:#fff}'
    + '#skg .skg-nav{display:grid;gap:6px}'
    + '#skg .skg-nav a{display:flex;gap:10px;align-items:center;padding:9px 10px;border-radius:12px;text-decoration:none;color:inherit;background:rgba(255,255,255,.04);border:1px solid transparent}'
    + '#skg .skg-nav a:hover,#skg .skg-nav a:focus-visible{border-color:rgba(96,165,250,.6);background:rgba(59,130,246,.12);outline:none}'
    + '#skg .skg-nav i{font-style:normal;font-size:1.125rem;width:26px;text-align:center}#skg .skg-nav span{display:flex;flex-direction:column}'
    + '#skg .skg-nav strong{color:#fff;font-weight:700}#skg .skg-nav small{color:#94A3B8;font-size:0.75rem}'
    + '#skg .skg-auth{display:flex;gap:8px;margin-top:10px}'
    + '#skg .skg-auth a{flex:1;text-align:center;padding:9px;border-radius:12px;font-weight:700;text-decoration:none;color:#fff;border:1px solid rgba(148,163,184,.3)}'
    + '#skg .skg-auth a.skg-reg{border:0;background:linear-gradient(90deg,#3B82F6,#8B5CF6,#EC4899)}'
    + '#skg .skg-tip{margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(167,139,250,.12);border:1px solid rgba(167,139,250,.35);font-size:0.8125rem;color:#DDD6FE}'
    + '#skg .skg-tip button{all:unset;cursor:pointer;color:#C4B5FD;font-weight:700;margin-left:4px}'
    + '#skg .skg-hide{all:unset;cursor:pointer;display:block;margin:10px auto 0;color:#64748B;font-size:0.75rem}#skg .skg-hide:hover{color:#CBD5E1}'
    + '#skg.is-mini .skg-btn{width:54px}#skg.is-mini .skl-say{display:none}'
    + ':root[data-theme="light"] #skg .skg-panel{background:#fff;color:#1E293B;border-color:#E2E8F0}'
    + ':root[data-theme="light"] #skg .skg-head b,:root[data-theme="light"] #skg .skg-nav strong{color:#0F172A}'
    + ':root[data-theme="light"] #skg .skg-nav a{background:#F8FAFC}:root[data-theme="light"] #skg .skg-tip{color:#5B21B6;background:#F5F3FF}'
    + '#skg .skg-btn{transition:transform .35s cubic-bezier(.4,0,.2,1)}'
    + '#skg.is-tucked:not(.is-open) .skg-btn{transform:translateY(calc(100% + 24px));pointer-events:none}'
    + '#skg.is-tucked:not(.is-open) .skl-say{opacity:0}'
    + '@media (max-width:640px){#skg{right:10px;bottom:10px}#skg .skg-btn{width:54px}#skg.is-mini .skg-btn{width:42px}#skg .skl-say{max-width:180px;font-size:13px}#skg .skl-say:after{right:22px}}'
    + '@media print{#skg{display:none}}';

  function init() {
    var s = document.createElement('style');
    s.id = 'skg-css';
    s.textContent = css;
    document.head.appendChild(s);

    var root = document.createElement('div');
    root.id = 'skg';
    root.innerHTML = ''
      + '<div class="skg-panel" id="skg-panel" role="dialog" aria-label="Скилли — навигация по сайту">'
      + '<div class="skg-head"><b>Куда пойдём?</b><button type="button" class="skg-x" aria-label="Закрыть">✕</button></div>'
      + '<nav class="skg-nav">' + NAV.map(function (n) {
          return '<a href="' + n.href + '"><i aria-hidden="true">' + n.icon + '</i><span><strong>' + n.title + '</strong><small>' + n.hint + '</small></span></a>';
        }).join('') + '</nav>'
      + '<div class="skg-auth"><a href="auth.html">Войти</a><a class="skg-reg" href="auth.html?mode=register">Регистрация</a></div>'
      + '<div class="skg-tip"><span class="skg-tip-text"></span><button type="button" class="skg-next">Ещё →</button></div>'
      + '<button type="button" class="skg-hide">Свернуть Скилли</button>'
      + '</div>'
      + '<button type="button" class="skg-btn" aria-expanded="false" aria-controls="skg-panel" aria-label="Скилли: навигация и подсказки"><span class="skg-m"></span></button>';
    document.body.appendChild(root);

    var btn = root.querySelector('.skg-btn');
    var skilly = window.AMKSkilly.mount(root.querySelector('.skg-m'), { mood: 'hello', label: 'Скилли — гид по сайту' });

    var tipEl = root.querySelector('.skg-tip-text');
    var tipIdx = Math.floor(Math.random() * TIPS.length);
    function showTip() { tipEl.textContent = TIPS[tipIdx % TIPS.length]; }
    root.querySelector('.skg-next').addEventListener('click', function () { tipIdx++; showTip(); });
    showTip();

    function setOpen(open) {
      root.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      skilly.setMood(open ? 'ai' : 'idle');
      if (open) { skilly.hush(); var first = root.querySelector('.skg-nav a'); if (first) first.focus({ preventScroll: true }); }
    }
    function setMini(mini) {
      root.classList.toggle('is-mini', mini);
      store.mini = mini; save();
    }

    btn.addEventListener('click', function () {
      if (root.classList.contains('is-mini')) { setMini(false); skilly.setMood('hello').say('Я снова тут!', 2000); return; }
      setOpen(!root.classList.contains('is-open'));
    });
    root.querySelector('.skg-x').addEventListener('click', function () { setOpen(false); btn.focus(); });
    root.querySelector('.skg-hide').addEventListener('click', function () { setOpen(false); setMini(true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('is-open')) { setOpen(false); btn.focus(); } });
    // composedPath: при смене настроения Скилли перерисовывается, и e.target уже отцеплен от DOM
    document.addEventListener('click', function (e) {
      if (!root.classList.contains('is-open')) return;
      var path = e.composedPath ? e.composedPath() : [e.target];
      if (path.indexOf(root) < 0) setOpen(false);
    });

    if (store.mini) { root.classList.add('is-mini'); skilly.setMood('idle'); return; }

    // Приветствие: первый визит — знакомство, дальше — коротко
    setTimeout(function () {
      if (root.classList.contains('is-open')) return;
      skilly.say(store.seen ? 'С возвращением! Нажми — покажу разделы' : 'Привет! Я Скилли. Нажми на меня — покажу сайт', 5000);
      store.seen = (store.seen || 0) + 1; save();
      setTimeout(function () { if (!root.classList.contains('is-open')) skilly.setMood('idle'); }, 5200);
    }, 1200);

    // На телефоне гид не закрывает карточки: пока страницу листают, он уезжает вниз,
    // а подсказок при прокрутке нет — им там просто негде поместиться.
    var phoneMq = window.matchMedia ? window.matchMedia('(max-width: 640px)') : null;
    var tuckTimer = 0;
    window.addEventListener('scroll', function () {
      if (!phoneMq || !phoneMq.matches || root.classList.contains('is-open')) return;
      root.classList.add('is-tucked');
      clearTimeout(tuckTimer);
      tuckTimer = setTimeout(function () { root.classList.remove('is-tucked'); }, 1200);
    }, { passive: true });
    if (phoneMq && phoneMq.matches) return;

    // Контекстные подсказки при прокрутке
    if (!('IntersectionObserver' in window)) return;
    var shown = {}, lastSay = 0;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var spot = en.target.__skg;
        if (!spot || shown[spot.sel] || root.classList.contains('is-open') || root.classList.contains('is-mini')) return;
        if (Date.now() - lastSay < 6000) return;
        shown[spot.sel] = true; lastSay = Date.now();
        skilly.setMood(spot.mood).say(spot.text, 4200);
        setTimeout(function () { if (!root.classList.contains('is-open')) skilly.setMood('idle'); }, 4400);
        io.unobserve(en.target);
      });
    }, { threshold: 0.45 });
    SPOTS.forEach(function (sp) {
      var el = document.querySelector(sp.sel);
      if (el) { el.__skg = sp; io.observe(el); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
