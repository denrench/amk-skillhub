/**
 * AMK SkillHub — наглядные 3D-демонстрации в уроках автомеханика, автоэлектрика, холодильщика,
 * веб-дизайна и графического дизайна.
 *
 * Берёт реальные CAD-модели из 3D-студии (AMKMechReal: двигатель 1ZZ-FE, КПП с приводом,
 * тормоз, подвеска) и проигрывает по теме урока сценарий: шаги с подсказками, подсветка
 * деталей, «рентген», разборка и живая анимация (такты, ГРМ, передачи, торможение, ход
 * подвески, руль, развал-схождение).
 *
 * API: window.AMKLesson3D = { has(spec, num), hasWebGL(), mount(container, spec, num, opts) → dispose() }
 *   opts.scene    — свой сценарий вместо SCENES[spec][num] (уроки v2)
 *   opts.onPick   — (part {id,name,desc,spec,category}) клик по детали
 *   opts.onReady  — (api) модель загружена: api.go(i), api.highlight(ids), api.setXray(v), api.setExplode(k),
 *                   api.parts(), api.state, api.setPlaying(v), api.flash(id, ok)
 *   opts.onStep   — (index) сменился шаг сценария
 * Без WebGL показывается текстовый разбор шагов; при prefers-reduced-motion шаги не листаются сами.
 */
(function () {
  'use strict';

  const VENDOR = [
    'js/vendor/OrbitControls.js',
    'js/vendor/RGBELoader.js',
    'js/vendor/GLTFLoader.js',
    'js/studio3d-mech-real.js?v=23',
    'js/studio3d-elec.js?v=12',
    'js/studio3d-cold.js?v=2',
    'js/studio3d-web.js?v=1',
    'js/studio3d-webit.js?v=1',
    'js/studio3d-gd.js?v=33'
  ];
  let depsPromise = null;
  function loadDeps() {
    if (depsPromise) return depsPromise;
    const load = (src) => new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = () => rej(new Error('Не загрузился ' + src));
      document.head.appendChild(s);
    });
    const T = window.THREE;
    const need = [];
    if (!T.OrbitControls) need.push(VENDOR[0]);
    if (!T.RGBELoader) need.push(VENDOR[1]);
    if (!T.GLTFLoader) need.push(VENDOR[2]);
    if (!window.AMKMechReal) need.push(VENDOR[3]);
    if (!window.AMKMechReal || !window.AMKMechReal.has('battery')) need.push(VENDOR[4]);
    if (!window.AMKMechReal || !window.AMKMechReal.has('cycle')) need.push(VENDOR[5]);
    if (!window.AMKMechReal || !window.AMKMechReal.has('web')) need.push(VENDOR[6]);
    // Стенды IT (web_box, web_flex, web_export) — до графдизайна: он берёт помощники из AMKWebKit
    if (!window.AMKMechReal || !window.AMKMechReal.has('web_box')) need.push(VENDOR[7]);
    if (!window.AMKMechReal || !window.AMKMechReal.has('gd_poster')) need.push(VENDOR[8]);
    depsPromise = need.reduce((p, src) => p.then(() => load(src)), Promise.resolve())
      .catch((e) => { depsPromise = null; throw e; });
    return depsPromise;
  }

  const glbCache = new Map();
  function loadGLB(url) {
    if (!glbCache.has(url)) {
      glbCache.set(url, new Promise((res, rej) => {
        new window.THREE.GLTFLoader().load(url, (g) => res(g.scene), undefined, (e) => {
          glbCache.delete(url);
          rej(e);
        });
      }));
    }
    return glbCache.get(url).then((s) => s.clone(true));
  }

  // ───────────────────────── Сценарии уроков ─────────────────────────
  const PI = Math.PI;
  const TAU = PI * 2;
  // Порядок работы 1-3-4-2: момент начала рабочего хода каждого цилиндра (угол коленвала)
  const FIRE = { 1: 0, 3: PI, 4: 2 * PI, 2: 3 * PI };
  const STROKES = [
    { n: 'Рабочий ход', c: 0xff5a1f, css: '#ff7a45' },
    { n: 'Выпуск', c: 0x94a3b8, css: '#a3b1c6' },
    { n: 'Впуск', c: 0x38bdf8, css: '#5cc8fa' },
    { n: 'Сжатие', c: 0xfacc15, css: '#fcd34d' }
  ];
  const strokeOf = (theta, cyl) => {
    const loc = ((theta - FIRE[cyl]) % (4 * PI) + 4 * PI) % (4 * PI);
    return { i: Math.floor(loc / PI), frac: (loc % PI) / PI };
  };
  const deg = (theta) => Math.round(((theta % (4 * PI)) + 4 * PI) % (4 * PI) * 180 / PI);

  const SHELLS_ENGINE = ['part_block', 'part_head', 'part_head_cover', 'part_timing_cover', 'part_oil_pan', 'part_intake', 'part_exhaust'];
  const CYL = ['part_cyl_1', 'part_cyl_2', 'part_cyl_3', 'part_cyl_4'];

  // Такты: окраска поршней по такту + таблица цилиндров
  const strokeTick = (ctx) => {
    CYL.forEach((id, k) => {
      const s = strokeOf(ctx.ctl.theta, k + 1);
      ctx.tint(id, STROKES[s.i].c, s.i === 0 ? 0.9 - s.frac * 0.6 : 0.45, 'piston');
    });
  };
  const strokeReadout = (ctx) => {
    const rows = [1, 2, 3, 4].map((c) => {
      const s = strokeOf(ctx.ctl.theta, c);
      const st = STROKES[s.i];
      return `<div class="l3d-row"><span>Цил. ${c}</span><b style="color:${st.css}">${st.n}</b></div>`;
    }).join('');
    return `<div class="l3d-ro-title">Угол коленвала ${deg(ctx.ctl.theta)}° из 720°</div>${rows}
      <div class="l3d-legend">${STROKES.map((s) => `<i style="background:${s.css}"></i>${s.n}`).join(' ')}</div>`;
  };

  const ENGINE_STROKES = {
    model: 'engine',
    title: 'Четырёхтактный цикл на реальном двигателе 1ZZ-FE',
    omega: 1.25,
    tick: strokeTick,
    readout: strokeReadout,
    steps: [
      { t: 'Двигатель в сборе', d: 'Рядная «четвёрка» Toyota 1ZZ-FE, 1.8 л, 16 клапанов. Вращайте модель мышью, колесом — приближайте.', spd: 0.6 },
      { t: 'Включаем «рентген»', d: 'Блок и головка стали прозрачными: видно, как шатуны превращают ход поршней во вращение коленвала. Цвет поршня — его такт.', xray: true, hl: CYL, spd: 1 },
      { t: 'Впуск и сжатие', d: 'Голубой поршень идёт вниз и всасывает смесь, жёлтый — поднимается и сжимает её примерно в 10 раз. На такте сжатия измеряют компрессию: исправный цилиндр даёт 12–14 бар.', xray: true, hl: CYL, spd: 0.45, ghost: true },
      { t: 'Рабочий ход', d: 'В конце сжатия свеча поджигает смесь: оранжевый поршень с силой толкается вниз. Только этот такт даёт работу, остальные три идут за счёт инерции.', xray: true, hl: ['part_cyl_1', 'part_cyl_2', 'part_cyl_3', 'part_cyl_4', 'part_spark_plugs'], spd: 0.45, ghost: true },
      { t: 'Порядок работы 1-3-4-2', d: 'Рабочие ходы идут каждые 180° поворота коленвала по очереди 1 → 3 → 4 → 2. Полный цикл — два оборота коленвала, 720°.', xray: true, hl: CYL.concat(['part_crankshaft']), spd: 0.8 },
      { t: 'Распредвалы — вдвое медленнее', d: 'За цикл каждый клапан открывается один раз, поэтому распредвалы делают 1 оборот на 2 оборота коленвала.', xray: true, hl: ['part_cam_intake', 'part_cam_exhaust', 'part_crankshaft'], spd: 1, ghost: true }
    ]
  };

  const ENGINE_COMPRESSION = Object.assign({}, ENGINE_STROKES, {
    title: 'Компрессия и герметичность цилиндров',
    readout: (ctx) => {
      const p = [1, 2, 3, 4].map((c) => {
        const s = strokeOf(ctx.ctl.theta, c);
        const bar = s.i === 3 ? 1 + 12.5 * Math.pow(s.frac, 2.2) : (s.i === 0 ? 13.5 * (1 - s.frac) + 1 : 1);
        const leak = c === 3 && ctx.state.leak ? 0.62 : 1;
        const v = 1 + (bar - 1) * leak;
        return `<div class="l3d-row"><span>Цил. ${c}</span><b>${v.toFixed(1)} бар</b><em class="l3d-bar"><u style="width:${Math.min(100, v / 14 * 100)}%;background:${leak < 1 ? '#f87171' : '#34d399'}"></u></em></div>`;
      }).join('');
      return `<div class="l3d-ro-title">Давление в цилиндрах · ${deg(ctx.ctl.theta)}°</div>${p}`;
    },
    controls: [{ type: 'toggle', label: 'Прогар клапана в цил. 3', on: (v, ctx) => { ctx.state.leak = v; } }],
    steps: [
      { t: 'Что измеряет компрессометр', d: 'Свечи выкручены, дроссель открыт, компрессометр вкручен в свечной колодец. Стартер крутит двигатель, прибор фиксирует максимум давления такта сжатия.', xray: true, hl: ['part_spark_plugs'], spd: 0.7, ghost: true },
      { t: 'Такт сжатия', d: 'Жёлтый поршень идёт вверх при закрытых клапанах. Справа видно, как растёт давление в его цилиндре.', xray: true, hl: CYL, spd: 0.4, ghost: true },
      { t: 'Неисправный цилиндр', d: 'Включите «Прогар клапана в цил. 3»: давление не дорастает до нормы. Разброс между цилиндрами больше 1 бар — повод для пневмотеста (Leak-Down).', xray: true, hl: ['part_cyl_3', 'part_head'], spd: 0.4, ghost: true },
      { t: 'Где ищем утечку', d: 'При пневмотесте воздух слышен: в коллекторе — клапан, в картере — кольца, пузыри в бачке — прокладка ГБЦ.', xray: true, hl: ['part_intake', 'part_exhaust', 'part_head_gasket', 'part_oil_pan'], spd: 0.4, ghost: true }
    ]
  });

  const ENGINE_TIMING = {
    model: 'engine',
    title: 'ГРМ: цепь, метки и фазы газораспределения',
    omega: 1.6,
    readout: (ctx) => {
      const crank = ctx.ctl.theta / TAU;
      return `<div class="l3d-ro-title">Синхронизация валов</div>
        <div class="l3d-row"><span>Коленвал</span><b>${crank.toFixed(2)} об</b></div>
        <div class="l3d-row"><span>Распредвалы</span><b>${(crank / 2).toFixed(2)} об</b></div>
        <div class="l3d-row"><span>Передаточное</span><b>2 : 1</b></div>
        <div class="l3d-row"><span>Метка ВМТ цил. 1</span><b style="color:${(deg(ctx.ctl.theta) % 720) < 14 || deg(ctx.ctl.theta) > 706 ? '#34d399' : '#64748b'}">${(deg(ctx.ctl.theta) % 720) < 14 || deg(ctx.ctl.theta) > 706 ? 'совпала' : '—'}</b></div>`;
    },
    steps: [
      { t: 'Привод ГРМ', d: 'Цепь ГРМ связывает звёздочку коленвала со звёздочками распредвалов. Крышка цепи прозрачная — смотрите внутрь.', xray: true, hl: ['part_timing_chain', 'part_crankshaft', 'part_cam_intake', 'part_cam_exhaust'], spd: 0.8, ghost: true },
      { t: 'Два оборота на один', d: 'Следите за счётчиком: коленвал делает 2 оборота, распредвалы — 1. Если цепь перескочит хоть на зуб, фазы собьются.', xray: true, hl: ['part_cam_intake', 'part_cam_exhaust', 'part_crankshaft'], spd: 1.2, ghost: true },
      { t: 'Метки ВМТ', d: 'Перед снятием цепи коленвал ставят в ВМТ цилиндра №1: метка шкива на «0», метки звёздочек распредвалов смотрят друг на друга.', xray: true, hl: ['part_crankshaft', 'part_cyl_1'], spd: 0.35, ghost: true },
      { t: 'Натяжитель и успокоитель', d: 'Гидронатяжитель через башмак выбирает провисание цепи, успокоитель гасит её колебания. Растянутая цепь даёт ошибки рассогласования фаз.', ex: 0.45, hl: ['part_timing_chain'], spd: 0.6, ghost: true },
      { t: 'Тепловые зазоры', d: 'Под распредвалами — толкатели. Зазор меряют щупом на холодном двигателе: впуск 0.15–0.25 мм, выпуск 0.25–0.35 мм. Регулируют подбором толкателя.', ex: 0.35, hl: ['part_lifters', 'part_cam_caps', 'part_cam_intake', 'part_cam_exhaust'], spd: 0.3, ghost: true }
    ]
  };

  const ENGINE_CPG = {
    model: 'engine',
    title: 'Дефектовка ЦПГ и коленвала',
    omega: 1.1,
    tick: strokeTick,
    steps: [
      { t: 'Кривошипно-шатунный механизм', d: 'Поршни, шатуны и коленвал работают внутри блока. Посмотрите, как меняется угол шатуна на ходу поршня.', xray: true, hl: CYL.concat(['part_crankshaft']), spd: 0.7, ghost: true },
      { t: 'Разбираем', d: 'Снимаем головку, поддон и постель. Детали ЦПГ раскладываем по цилиндрам — их нельзя путать местами.', ex: 0.85, hl: CYL.concat(['part_crankshaft', 'part_ladder']), spd: 0.25 },
      { t: 'Гильзы и поршни', d: 'Нутромером меряем цилиндр в 3 поясах и 2 плоскостях: эллипсность и конусность ≤ 0.02 мм. Зазор поршень–цилиндр: 0.04–0.06 мм.', ex: 0.85, hl: CYL.concat(['part_block']), spd: 0, ghost: true },
      { t: 'Коленвал', d: 'Микрометром меряем шейки, индикатором — биение (≤ 0.03 мм). Вкладыши проверяем пластигейджем, зазор 0.02–0.05 мм.', ex: 0.85, hl: ['part_crankshaft', 'part_ladder'], spd: 0.4, ghost: true },
      { t: 'Сборка', d: 'Шатунные болты 20 Н·м + 90°, коренные 22 Н·м + 90°. После затяжки коленвал должен проворачиваться рукой без закусываний.', ex: 0, xray: true, hl: CYL.concat(['part_crankshaft', 'part_ladder']), spd: 0.6 }
    ]
  };

  const ENGINE_OIL = {
    model: 'engine',
    title: 'Система смазки: путь масла',
    omega: 1.4,
    pulse: true,
    steps: [
      { t: '1. Поддон', d: 'Масло (3.7 л 5W-30) лежит в поддоне. Уровень — между метками щупа.', xray: true, hl: ['part_oil_pan'], spd: 0.6, ghost: true },
      { t: '2. Маслоприёмник', d: 'Сетка маслоприёмника забирает масло со дна и задерживает крупную грязь.', xray: true, hl: ['part_oil_strainer'], spd: 0.6, ghost: true },
      { t: '3. Масляный насос', d: 'Шестерённый насос на носке коленвала создаёт давление: ≥ 0.3 бар на холостых, 2.5–5 бар на 3000 об/мин.', xray: true, hl: ['part_oil_pump', 'part_crankshaft'], spd: 1, ghost: true },
      { t: '4. Фильтр', d: 'Полнопоточный фильтр очищает всё масло. Меняется вместе с маслом, новый затягивают рукой + ¾ оборота.', xray: true, hl: ['part_oil_filter'], spd: 0.8, ghost: true },
      { t: '5. Подшипники КШМ', d: 'По главной магистрали блока масло идёт к коренным и через каналы коленвала к шатунным вкладышам.', xray: true, hl: ['part_crankshaft', 'part_ladder'].concat(CYL), spd: 1, ghost: true },
      { t: '6. Головка и VVT-i', d: 'Вверх масло поднимается к распредвалам и муфте VVT-i, затем стекает обратно в поддон.', xray: true, hl: ['part_cam_intake', 'part_cam_exhaust', 'part_lifters', 'part_head'], spd: 0.8, ghost: true },
      { t: 'Охлаждение', d: 'Помпа гонит антифриз через рубашки блока и головки к радиатору. Термостат открывается примерно при 82 °C.', xray: true, hl: ['part_water_pump', 'part_block', 'part_head'], spd: 1, ghost: true }
    ]
  };

  const ENGINE_SERVICE = {
    model: 'engine',
    title: 'Регламентное ТО двигателя',
    omega: 1.2,
    steps: [
      { t: 'Замена масла', d: 'Сливная пробка — 37 Н·м с новой шайбой. Масляный фильтр — рукой + ¾ оборота, кольцо смазать маслом.', hl: ['part_oil_pan', 'part_oil_filter'], spd: 0.5, ghost: true },
      { t: 'Свечи и катушки', d: 'Свечи меняют по регламенту (иридиевые ~ 100 тыс. км): зазор 1.0–1.1 мм, момент 25 Н·м.', ex: 0.5, hl: ['part_coils', 'part_spark_plugs'], spd: 0.3, ghost: true },
      { t: 'Привод навесного', d: 'Ремень вращает помпу и генератор: проверяем трещины и натяжение.', hl: ['part_water_pump', 'part_crankshaft'], spd: 1, ghost: true },
      { t: 'Датчики', d: 'Датчик коленвала: зазор до задающего диска 0.5–1.5 мм, чистый от стружки. Его сигнал нужен ЭБУ для оборотов и зажигания.', hl: ['part_crank_sensor', 'part_crankshaft'], spd: 1, ghost: true },
      { t: 'Проверка на ходу', d: 'После ТО: давление масла, отсутствие течей, ровный холостой ход.', xray: true, hl: CYL, spd: 1 }
    ],
    tick: strokeTick
  };

  const ENGINE_AIR = {
    model: 'engine',
    title: 'Воздух и газы: впуск, выпуск и наддув',
    omega: 1.2,
    tick: strokeTick,
    readout: strokeReadout,
    steps: [
      { t: 'Впуск', d: 'Воздух проходит через впускной коллектор в цилиндр, который сейчас на такте впуска (голубой).', xray: true, hl: ['part_intake', 'part_cam_intake'].concat(CYL), spd: 0.5, ghost: true },
      { t: 'Выпуск', d: 'Серый поршень выталкивает газы через выпускные клапаны в коллектор. Температура газов — до 900 °C.', xray: true, hl: ['part_exhaust', 'part_cam_exhaust'].concat(CYL), spd: 0.5, ghost: true },
      { t: 'Куда ставят турбину', d: 'Турбина крепится к выпускному коллектору: энергия газов крутит крыльчатку, а компрессор на одном валу нагнетает воздух во впуск через интеркулер.', hl: ['part_exhaust', 'part_intake'], spd: 1, ghost: true },
      { t: 'Каталитический нейтрализатор и DPF', d: 'Дальше по выпуску стоят катализатор (CO, CH, NOx → CO₂, H₂O, N₂) и сажевый фильтр. Их состояние контролируют лямбда-зонды до и после катализатора.', hl: ['part_exhaust'], spd: 0.8, ghost: true }
    ]
  };

  const ENGINE_IGNITION = {
    model: 'engine',
    title: 'Зажигание и впрыск по цилиндрам',
    omega: 1.0,
    tick: (ctx) => {
      strokeTick(ctx);
      // Вспышка катушек в момент воспламенения каждые 180°
      const ph = ((ctx.ctl.theta % PI) + PI) % PI;
      ctx.tint('part_coils', 0x60a5fa, ph < 0.35 ? 1.2 * (1 - ph / 0.35) : 0);
      ctx.tint('part_spark_plugs', 0xfde047, ph < 0.35 ? 1.4 * (1 - ph / 0.35) : 0);
    },
    readout: strokeReadout,
    steps: [
      { t: 'Индивидуальные катушки', d: 'Каждая свеча получает искру от своей катушки. Вспышка — момент зажигания, каждые 180° коленвала.', xray: true, hl: ['part_coils', 'part_spark_plugs'].concat(CYL), spd: 0.45, ghost: true },
      { t: 'Синхронизация', d: 'ЭБУ знает положение коленвала по датчику и задающему диску, а такт — по датчику распредвала.', xray: true, hl: ['part_crank_sensor', 'part_crankshaft', 'part_cam_intake'], spd: 0.6, ghost: true },
      { t: 'Впрыск', d: 'У 1ZZ-FE форсунки стоят во впускном коллекторе. В Common Rail и GDI топливо под давлением 200–2000 бар подаётся прямо в цилиндр в конце сжатия.', xray: true, hl: ['part_intake'].concat(CYL), spd: 0.45, ghost: true }
    ]
  };

  const ENGINE_ENDOSCOPE = {
    model: 'engine',
    title: 'Эндоскопия цилиндров',
    omega: 0.6,
    tick: strokeTick,
    steps: [
      { t: 'Доступ через свечной колодец', d: 'Свечу выкручивают, зонд эндоскопа вводят в цилиндр. Поршень ставят в НМТ, чтобы видеть стенки.', xray: true, hl: ['part_spark_plugs', 'part_cyl_1'], spd: 0.4, ghost: true, cam: { dir: [0.6, 1.5, 1], zoom: 0.65 } },
      { t: 'Что смотрим', d: 'Задиры и «зеркало» хона на стенках, нагар на днище поршня, следы касания клапанов, влажный нагар — признак расхода масла.', xray: true, hl: CYL, spd: 0.3, ghost: true, cam: { dir: [1, 0.9, 1.4], zoom: 0.7 } },
      { t: 'Клапаны и ГБЦ', d: 'Зонд с изгибом направляют вверх: тарелки клапанов, прогары, трещины между сёдлами.', xray: true, hl: ['part_head', 'part_cam_intake', 'part_cam_exhaust'], spd: 0.3, ghost: true }
    ]
  };

  const ENGINE_OVERHAUL = {
    model: 'engine',
    title: 'Капремонт: разборка и сборка двигателя',
    omega: 1.0,
    steps: [
      { t: 'Двигатель на стенде', d: 'Перед разборкой: сливаем жидкости, фотографируем подключения, готовим ящики для деталей по цилиндрам.', spd: 0.6 },
      { t: 'Верх двигателя', d: 'Снимаем катушки, клапанную крышку, крышки постелей распредвалов — от краёв к центру.', ex: 0.45, hl: ['part_coils', 'part_head_cover', 'part_cam_caps', 'part_cam_intake', 'part_cam_exhaust'], spd: 0.2, ghost: true },
      { t: 'Головка блока', d: 'Болты ГБЦ откручиваем от краёв к центру в 2–3 приёма. Затяжка при сборке — от центра «улиткой»: 49 Н·м → +90° → +90°.', ex: 0.65, hl: ['part_head_bolts', 'part_head', 'part_head_gasket'], spd: 0, ghost: true },
      { t: 'Плоскостность', d: 'Лекальной линейкой и щупом проверяем головку и блок: неплоскостность не более 0.05 мм, иначе шлифовка.', ex: 0.65, hl: ['part_head', 'part_block'], spd: 0, ghost: true },
      { t: 'Полная разборка', d: 'Привод ГРМ, поддон, постель, коленвал, поршни. Посмотрите, из скольких деталей состоит двигатель.', ex: 1, spd: 0.3 },
      { t: 'Собранный двигатель', d: 'Сборка в обратном порядке с новыми прокладками и болтами растяжения. Первый пуск — контроль давления масла.', ex: 0, xray: true, hl: CYL, spd: 1 }
    ],
    tick: strokeTick
  };

  // ── КПП ──
  const GEARS = [
    { n: 'N', r: 0 }, { n: '1', r: 3.55 }, { n: '2', r: 1.90 }, { n: '3', r: 1.31 }, { n: '4', r: 0.97 }, { n: '5', r: 0.82 }, { n: 'R', r: -3.25 }
  ];
  const FINAL = 4.06;
  const GEARBOX = {
    model: 'gearbox',
    title: 'МКПП и привод колеса: поток мощности',
    zoom: 0.62,
    omega: 5,
    init: (ctx) => { ctx.state.gear = 1; ctx.state.wheel = 0; },
    tick: (ctx, dt) => {
      const g = GEARS[ctx.state.gear];
      const w = ctx.omega;
      ctx.ctl.spins.forEach((sp) => {
        const id = sp.obj.parent && sp.obj.parent.name;
        if (id === 'part_input_shaft') sp.ratio = 1;
        else if (/part_(gears|synchros|main_shaft)/.test(id)) sp.ratio = g.r ? -1 / g.r : 0;
        else sp.ratio = 0;
        sp.angle = (sp.angle || 0) + dt * w * (/part_(differential|axles|wheel|brake_disc)/.test(id) ? (g.r ? 1 / (g.r * FINAL) : 0) : sp.ratio);
      });
      ctx.manualSpin = true;
    },
    readout: (ctx) => {
      const g = GEARS[ctx.state.gear];
      const rpm = 2500;
      const wheel = g.r ? rpm / (g.r * FINAL) : 0;
      const kmh = Math.abs(wheel) * 60 * 1.95 / 1000;
      return `<div class="l3d-ro-title">Двигатель 2500 об/мин</div>
        <div class="l3d-row"><span>Передача</span><b>${g.n}</b></div>
        <div class="l3d-row"><span>Число КПП</span><b>${g.r ? Math.abs(g.r).toFixed(2) : '—'}</b></div>
        <div class="l3d-row"><span>Главная пара</span><b>${FINAL}</b></div>
        <div class="l3d-row"><span>Колесо</span><b>${Math.round(wheel)} об/мин</b></div>
        <div class="l3d-row"><span>Скорость</span><b>${Math.round(kmh)} км/ч${g.r < 0 ? ' назад' : ''}</b></div>`;
    },
    controls: [{ type: 'buttons', label: 'Передача', options: GEARS.map((g) => g.n), value: 1, on: (i, ctx) => { ctx.state.gear = i; } }],
    steps: [
      { t: 'Механическая коробка', d: 'Пятиступенчатая МКПП без картера, с дифференциалом и приводом колеса. Переключайте передачи кнопками ниже — смотрите на скорость валов.', spd: 1 },
      { t: 'Первичный вал', d: 'Получает момент от двигателя через сцепление и крутится всегда, пока сцепление включено.', hl: ['part_input_shaft'], spd: 1, ghost: true },
      { t: 'Шестерни и синхронизаторы', d: 'Шестерни постоянно в зацеплении. Синхронизатор выравнивает скорости и муфта жёстко соединяет нужную шестерню с валом.', hl: ['part_gears', 'part_synchros', 'part_main_shaft'], spd: 1, ghost: true },
      { t: 'Вилки переключения', d: 'Рычаг в салоне через кулису двигает шток и вилку, вилка — муфту синхронизатора.', hl: ['part_shift_forks', 'part_shift_linkage'], spd: 0.6, ghost: true },
      { t: 'Главная пара и дифференциал', d: 'Главная пара ещё раз понижает обороты (4.06), дифференциал делит момент между колёсами.', hl: ['part_differential', 'part_axles'], spd: 1, ghost: true },
      { t: 'К колесу', d: 'Через ШРУСы и ступицу момент доходит до колеса. На 1-й передаче колесо крутится медленно, но с большим усилием, на 5-й — быстро.', hl: ['part_axles', 'part_wheel', 'part_brake_disc'], spd: 1, ghost: true },
      { t: 'Разборка КПП', d: 'Все узлы раздвинуты — так их раскладывают на верстаке при ремонте.', ex: 1, spd: 0.4 }
    ]
  };
  const GEARBOX_AUTO = Object.assign({}, GEARBOX, {
    title: 'Коробки передач: от механики к АКПП, CVT и DSG',
    steps: [
      { t: 'Основа любой коробки', d: 'Любая КПП меняет передаточное число между двигателем и колёсами. Здесь — механика: переключайте передачи и сравнивайте скорости.', spd: 1 },
      { t: 'АКПП', d: 'Вместо пар шестерён — планетарные ряды, вместо сцепления — гидротрансформатор. Передачи включают фрикционы и тормоза под давлением масла.', hl: ['part_gears', 'part_synchros'], spd: 1, ghost: true },
      { t: 'DSG', d: 'Те же валы и шестерни, что и здесь, но два вала с двумя сцеплениями: чётные и нечётные передачи. Следующая передача уже включена — переключение за миллисекунды.', hl: ['part_input_shaft', 'part_main_shaft', 'part_gears'], spd: 1, ghost: true },
      { t: 'CVT', d: 'Вместо шестерён — два конусных шкива и ремень/цепь: передаточное число меняется плавно, без ступеней.', hl: ['part_main_shaft'], spd: 1, ghost: true },
      { t: 'Привод на колёса', d: 'Дальше у всех одинаково: главная пара, дифференциал, ШРУСы.', hl: ['part_differential', 'part_axles', 'part_wheel'], spd: 1, ghost: true }
    ]
  });

  // ── Тормоза ──
  const BRAKES = {
    model: 'brakes',
    title: 'Дисковый тормоз: как колодки останавливают колесо',
    omega: 0,
    manualSpin: true,
    init: (ctx) => { Object.assign(ctx.state, { pedal: 0, w: 9, heat: 0 }); },
    tick: (ctx, dt) => {
      const s = ctx.state;
      const p = s.pedal / 100;
      // Машина катится, тормоз снижает скорость колеса; тепло — от мощности трения
      const target = 9 * Math.pow(1 - p, 1.5);
      s.w += (target - s.w) * Math.min(1, dt * 1.2);
      s.heat = Math.max(0, Math.min(1, s.heat + dt * (p * (s.w + 1.5) * 0.12 - 0.05)));
      ctx.ctl.spins.forEach((sp) => { sp.angle = (sp.angle || 0) + dt * s.w; });
      ctx.tint('part_brake_disc', 0xff3b0a, s.heat * 1.6);
      ctx.tint('part_pads', 0xff7a1a, p > 0.05 ? 0.3 + p * 0.6 : 0);
      ctx.tint('part_caliper', 0x22d3ee, p > 0.05 ? 0.25 * p : 0);
    },
    readout: (ctx) => {
      const s = ctx.state;
      return `<div class="l3d-ro-title">Тормозной контур</div>
        <div class="l3d-row"><span>Педаль</span><b>${s.pedal}%</b></div>
        <div class="l3d-row"><span>Давление</span><b>${Math.round(s.pedal * 1.2)} бар</b></div>
        <div class="l3d-row"><span>Колесо</span><b>${Math.round(s.w * 9.5)} об/мин</b></div>
        <div class="l3d-row"><span>Диск</span><b style="color:${s.heat > 0.6 ? '#f87171' : '#e2e8f0'}">${Math.round(60 + s.heat * 540)} °C</b></div>`;
    },
    controls: [{ type: 'range', label: 'Нажатие на педаль', min: 0, max: 100, value: 0, on: (v, ctx) => { ctx.state.pedal = v; } }],
    steps: [
      { t: 'Тормозной механизм', d: 'Колесо снято: виден диск со ступицей, суппорт с колодками и поворотный кулак. Нажмите педаль ползунком ниже.', spd: 1 },
      { t: 'Суппорт', d: 'Жидкость DOT-4 под давлением выдвигает поршень суппорта, плавающая скоба прижимает колодки с двух сторон.', hl: ['part_caliper'], spd: 1, ghost: true },
      { t: 'Колодки и диск', d: 'Трение превращает энергию движения в тепло — при резком торможении диск нагревается до 500 °C и выше. Держите педаль и смотрите на цвет диска.', hl: ['part_pads', 'part_brake_disc'], spd: 1, ghost: true },
      { t: 'Что меряем', d: 'Толщина накладки колодки ≥ 2 мм, толщина диска не меньше выбитой на нём минимальной, биение ≤ 0.05 мм.', ex: 0.8, hl: ['part_pads', 'part_brake_disc'], spd: 0, ghost: true },
      { t: 'Сборка', d: 'Направляющие суппорта смазать, болты скобы затянуть по моменту, после замены колодок несколько раз прокачать педаль.', ex: 0, hl: ['part_caliper', 'part_knuckle'], spd: 1, ghost: true }
    ]
  };

  // ── Подвеска ──
  const LOWER = ['part_knuckle', 'part_brake_disc', 'part_caliper', 'part_pads', 'part_wheel'];
  const SUSP_BOUNCE = {
    model: 'suspension',
    title: 'Подвеска МакФерсон в работе',
    omega: 0,
    manualSpin: true,
    init: (ctx) => { Object.assign(ctx.state, { amp: 0.5, t: 0, damp: 1 }); },
    tick: (ctx, dt) => {
      const s = ctx.state;
      s.t += dt;
      // Колесо наезжает на неровность каждые 2.4 с, амортизатор гасит колебания
      const ph = s.t % 2.4;
      const zeta = 0.35 * s.damp + 0.03;
      const dy = s.amp * 0.07 * Math.exp(-zeta * 6 * ph) * Math.sin(ph * 9);
      LOWER.forEach((id) => { ctx.xf(id).t.y = dy; });
      ctx.compressSpring(dy);
      ctx.ctl.spins.forEach((sp) => { sp.angle = (sp.angle || 0) + dt * 4; });
      s.dy = dy;
    },
    readout: (ctx) => {
      const s = ctx.state;
      return `<div class="l3d-ro-title">Ход подвески</div>
        <div class="l3d-row"><span>Ход колеса</span><b>${Math.round((s.dy || 0) / 0.07 * 60)} мм</b></div>
        <div class="l3d-row"><span>Амортизатор</span><b style="color:${s.damp < 0.5 ? '#f87171' : '#34d399'}">${s.damp < 0.5 ? 'изношен' : 'исправен'}</b></div>`;
    },
    controls: [
      { type: 'range', label: 'Высота неровности', min: 0, max: 100, value: 50, on: (v, ctx) => { ctx.state.amp = v / 100; } },
      { type: 'toggle', label: 'Изношенный амортизатор', on: (v, ctx) => { ctx.state.damp = v ? 0.08 : 1; } }
    ],
    steps: [
      { t: 'Передняя стойка', d: 'Пружина держит вес, амортизатор гасит колебания, стойка служит осью поворота колеса.', spd: 1 },
      { t: 'Пружина', d: 'Колесо наезжает на неровность — пружина сжимается и запасает энергию.', hl: ['part_spring'], spd: 1, ghost: true },
      { t: 'Амортизатор', d: 'Без амортизатора колесо долго «качается». Включите «Изношенный амортизатор» и сравните.', hl: ['part_strut'], spd: 1, ghost: true },
      { t: 'Кулак и шаровая', d: 'Кулак несёт ступицу и тормоз, шаровая опора соединяет его с рычагом. Люфт шаровой не допускается.', hl: ['part_knuckle'], spd: 1, ghost: true },
      { t: 'Разборка стойки', d: 'Пружину снимают только со стяжкой! Сначала стяжка, потом гайка штока.', ex: 0.8, hl: ['part_spring', 'part_strut'], spd: 0, ghost: true }
    ]
  };

  const SUSP_STEER = {
    model: 'suspension',
    title: 'Рулевое управление: поворот колеса',
    omega: 0,
    manualSpin: true,
    init: (ctx) => { Object.assign(ctx.state, { auto: true, ang: 0, t: 0 }); },
    tick: (ctx, dt) => {
      const s = ctx.state;
      s.t += dt;
      const a = s.auto ? Math.sin(s.t * 0.9) * 0.55 : s.ang;
      s.cur = a;
      LOWER.forEach((id) => { ctx.xf(id).ry = a; ctx.xf(id).pivot = ctx.pivots.steer; });
      ctx.ctl.spins.forEach((sp) => { sp.angle = (sp.angle || 0) + dt * 3; });
    },
    readout: (ctx) => {
      const a = (ctx.state.cur || 0) * 180 / PI;
      return `<div class="l3d-ro-title">Поворот</div>
        <div class="l3d-row"><span>Угол колеса</span><b>${a.toFixed(0)}°</b></div>
        <div class="l3d-row"><span>Руль (≈ 16:1)</span><b>${(a * 16).toFixed(0)}°</b></div>`;
    },
    controls: [{ type: 'range', label: 'Руль', min: -100, max: 100, value: 0, on: (v, ctx, init) => { if (init) return; ctx.state.auto = false; ctx.state.ang = v / 100 * 0.6; } }],
    steps: [
      { t: 'Ось поворота', d: 'Колесо с кулаком поворачивается вокруг оси через верхнюю опору стойки и шаровую опору.', hl: ['part_knuckle', 'part_strut'], spd: 1, ghost: true },
      { t: 'Рулевая тяга', d: 'Рейка через рулевую тягу и наконечник тянет поворотный рычаг кулака. Двигайте ползунок «Руль».', hl: ['part_knuckle'], spd: 1, ghost: true },
      { t: 'ГУР и ЭУР', d: 'Усилитель (гидравлический насос или электромотор) помогает повернуть колёса. Люфт руля — не больше 10°.', hl: ['part_knuckle', 'part_wheel'], spd: 1, ghost: true }
    ]
  };

  const SUSP_ALIGN = {
    model: 'suspension',
    title: 'Углы установки колёс: развал и схождение',
    omega: 0,
    manualSpin: true,
    init: (ctx) => { Object.assign(ctx.state, { camber: -0.6, toe: 0.1 }); },
    tick: (ctx, dt) => {
      const s = ctx.state;
      // Чтобы было видно глазу, угол на модели увеличен в 4 раза
      LOWER.forEach((id) => {
        const x = ctx.xf(id);
        x.pivot = ctx.pivots.wheel;
        x.rz = s.camber * PI / 180 * 4;
        x.ry = s.toe * PI / 180 * 4;
      });
      ctx.ctl.spins.forEach((sp) => { sp.angle = (sp.angle || 0) + dt * 2; });
    },
    readout: (ctx) => {
      const s = ctx.state;
      const okC = s.camber >= -1.2 && s.camber <= 0.2;
      const okT = s.toe >= -0.05 && s.toe <= 0.25;
      return `<div class="l3d-ro-title">Стенд УУК</div>
        <div class="l3d-row"><span>Развал</span><b style="color:${okC ? '#34d399' : '#f87171'}">${s.camber.toFixed(1)}°</b></div>
        <div class="l3d-row"><span>Схождение</span><b style="color:${okT ? '#34d399' : '#f87171'}">${s.toe.toFixed(2)}°</b></div>
        <div class="l3d-row"><span>Допуск</span><b>−1.2…+0.2° / −0.05…+0.25°</b></div>
        <div class="l3d-note">Наклон на модели увеличен ×4</div>`;
    },
    controls: [
      { type: 'range', label: 'Развал, °', min: -30, max: 20, value: -6, on: (v, ctx) => { ctx.state.camber = v / 10; } },
      { type: 'range', label: 'Схождение, °', min: -10, max: 10, value: 1, on: (v, ctx) => { ctx.state.toe = v / 20; } }
    ],
    steps: [
      { t: 'Развал', d: 'Наклон колеса относительно вертикали. Отрицательный развал (верх внутрь) улучшает сцепление в повороте. Двигайте ползунок.', hl: ['part_wheel'], spd: 1, ghost: true, cam: { dir: [0, 0.25, 1], zoom: 0.9 } },
      { t: 'Схождение', d: 'Разница расстояний между колёсами спереди и сзади. Неверное схождение — «ёлочкой» стёртый протектор и увод машины.', hl: ['part_wheel'], spd: 1, ghost: true, cam: { dir: [0.05, 1.6, 0.4], zoom: 0.9 } },
      { t: 'Регулировка', d: 'Схождение регулируют длиной рулевых тяг, развал — эксцентриком или болтом крепления стойки к кулаку.', hl: ['part_knuckle', 'part_strut'], spd: 1, ghost: true }
    ]
  };

  const SUSP_WHEEL = {
    model: 'suspension',
    title: 'Шиномонтаж и балансировка колеса',
    omega: 0,
    manualSpin: true,
    init: (ctx) => { Object.assign(ctx.state, { bal: false, a: 0, rpm: 6 }); },
    tick: (ctx, dt) => {
      const s = ctx.state;
      s.a += dt * s.rpm;
      ctx.ctl.spins.forEach((sp) => { sp.angle = s.a; });
      const vib = s.bal ? 0 : 0.012 * Math.min(1, s.rpm / 8);
      LOWER.forEach((id) => { ctx.xf(id).t.y = vib * Math.sin(s.a); ctx.xf(id).t.z = vib * 0.6 * Math.cos(s.a); });
    },
    readout: (ctx) => {
      const s = ctx.state;
      const kmh = Math.round(s.rpm * 9.55 * 60 * 1.95 / 1000 * 2.4);
      return `<div class="l3d-ro-title">Балансировочный стенд</div>
        <div class="l3d-row"><span>Скорость</span><b>≈ ${kmh} км/ч</b></div>
        <div class="l3d-row"><span>Дисбаланс</span><b style="color:${s.bal ? '#34d399' : '#f87171'}">${s.bal ? '0 г' : '25 г · внутр. сторона'}</b></div>`;
    },
    controls: [
      { type: 'range', label: 'Обороты колеса', min: 1, max: 14, value: 6, on: (v, ctx) => { ctx.state.rpm = v; } },
      { type: 'toggle', label: 'Поставить грузик 25 г', on: (v, ctx) => { ctx.state.bal = v; } }
    ],
    steps: [
      { t: 'Колесо в сборе', d: 'Диск, шина, вентиль. Колесо с дисбалансом бьёт на скорости: видите вибрацию?', hl: ['part_wheel'], spd: 1, ghost: true },
      { t: 'Балансировка', d: 'Стенд показывает, сколько граммов и куда добавить. Включите «Поставить грузик 25 г» — вибрация пропадёт.', hl: ['part_wheel'], spd: 1, ghost: true },
      { t: 'Затяжка гаек', d: 'Колёсные гайки — крест-накрест, динамометрическим ключом (обычно 100–120 Н·м), не гайковёртом «до упора».', hl: ['part_wheel', 'part_brake_disc'], spd: 0.3, ghost: true },
      { t: 'Шиномонтаж', d: 'Перед снятием шины выпускают воздух и отжимают борт. Вентиль меняют при каждом шиномонтаже.', ex: 0.6, hl: ['part_wheel'], spd: 0.3, ghost: true }
    ]
  };

  // ── Выпуск ──
  const EXHAUST = {
    model: 'exhaust',
    title: 'Выпускная система: коллектор, катализатор, глушители',
    zoom: 0.72,
    omega: 0,
    flow: true,
    init: (ctx) => { Object.assign(ctx.state, { rpm: 0.35, clog: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      // Забитый катализатор: газы идут медленнее, коллектор перегревается
      ctx.flowSpeed = s.rpm * (s.clog ? 0.35 : 1);
      const egt = 380 + s.rpm * 520 + (s.clog ? 140 : 0);
      ctx.tint('part_ex_manifold', 0xff4d00, Math.max(0, (egt - 520) / 600));
      ctx.tint('part_ex_cat_core', s.clog ? 0x7c2d12 : 0xf59e0b, s.clog ? 0.6 : 0.15 + s.rpm * 0.35);
      s.egt = egt;
    },
    readout: (ctx) => {
      const s = ctx.state;
      const back = s.clog ? 0.55 + s.rpm * 0.6 : 0.05 + s.rpm * 0.12;
      return `<div class="l3d-ro-title">Выхлоп · ${Math.round(900 + s.rpm * 5600)} об/мин</div>
        <div class="l3d-row"><span>t° в коллекторе</span><b style="color:${s.egt > 800 ? '#f87171' : '#f1f5f9'}">${Math.round(s.egt)} °C</b></div>
        <div class="l3d-row"><span>Катализатор</span><b>${Math.round(s.egt * 0.82)} °C</b></div>
        <div class="l3d-row"><span>Противодавление</span><b style="color:${back > 0.4 ? '#f87171' : '#34d399'}">${back.toFixed(2)} бар</b></div>
        <div class="l3d-row"><span>Лямбда после кат.</span><b>${s.clog ? 'колеблется' : 'ровная ~0.7 В'}</b></div>`;
    },
    controls: [
      { type: 'range', label: 'Обороты', min: 0, max: 100, value: 35, on: (v, ctx) => { ctx.state.rpm = v / 100; } },
      { type: 'toggle', label: 'Забитый катализатор', on: (v, ctx) => { ctx.state.clog = v; } }
    ],
    steps: [
      { t: 'Путь выхлопных газов', d: 'Газы выходят из цилиндров в коллектор, проходят катализатор, резонатор и глушители и выходят через насадки. Точки — поток газа: горячий оранжевый, остывший голубой.', spd: 1 },
      { t: 'Коллектор 4-2-1', d: 'Трубы цилиндров 1+4 и 2+3 сводятся попарно, потом в одну. Импульсы газов не мешают друг другу, цилиндры лучше очищаются. Коллектор раскаляется докрасна — добавьте обороты.', hl: ['part_ex_manifold'], spd: 1, ghost: true },
      { t: 'Каталитический нейтрализатор', d: 'Внутри — керамические соты с платиной, палладием и родием. При 400–800 °C CO и CH догорают до CO₂ и воды, NOx превращается в азот.', xray: true, hl: ['part_ex_cat_core', 'part_ex_cat_shell'], spd: 1, ghost: true },
      { t: 'Диагностика катализатора', d: 'Включите «Забитый катализатор»: растёт противодавление, коллектор перегревается, машина теряет мощность. Проверка — манометром вместо первого лямбда-зонда (норма до 0.1 бар на ХХ) и по сигналу второго зонда.', xray: true, hl: ['part_ex_cat_core'], spd: 1, ghost: true },
      { t: 'Сажевый фильтр (DPF)', d: 'У дизелей после катализатора стоит DPF: соты с глухими каналами задерживают сажу, а при регенерации она выжигается при 600 °C. Перепад давления на фильтре контролирует датчик.', xray: true, hl: ['part_ex_cat_shell'], spd: 1, ghost: true },
      { t: 'Глушители и подвесы', d: 'Камеры и перфорированные трубы гасят звук. Система висит на резиновых подушках — порванная подушка даёт стук и трещины труб.', hl: ['part_ex_rear'], spd: 1, ghost: true },
      { t: 'Разборка выпуска', d: 'Гайки коллектора 37 Н·м с новой прокладкой, хомуты и фланцы — с новыми уплотнительными кольцами. Перед откручиванием — проникающая смазка.', ex: 1, spd: 0.4 }
    ]
  };

  const SCENES = {
    automechanic: {
      1: ENGINE_COMPRESSION, 2: ENGINE_TIMING, 3: ENGINE_CPG, 4: ENGINE_OIL, 5: GEARBOX,
      6: SUSP_BOUNCE, 7: SUSP_ALIGN, 8: BRAKES, 9: SUSP_WHEEL, 10: ENGINE_SERVICE,
      11: SUSP_STEER, 12: ENGINE_OVERHAUL, 13: ENGINE_AIR, 14: ENGINE_IGNITION, 15: GEARBOX_AUTO,
      16: SUSP_ALIGN, 17: ENGINE_ENDOSCOPE, 18: ENGINE_OIL, 19: EXHAUST, 20: ENGINE_OVERHAUL
    }
  };
  // Первые уроки знакомят с циклом двигателя
  SCENES.automechanic[1] = Object.assign({}, ENGINE_COMPRESSION, { steps: ENGINE_STROKES.steps.slice(0, 2).concat(ENGINE_COMPRESSION.steps) });


  // ───────────────────────── Автоэлектрика ─────────────────────────
  const H = (ctx) => (ctx.ctl && ctx.ctl.hooks) || {};
  const row = (k, v, color) => `<div class="l3d-row"><span>${k}</span><b${color ? ` style="color:${color}"` : ''}>${v}</b></div>`;
  const OK = '#34d399';
  const BAD = '#f87171';
  const WARN = '#fbbf24';

  // 1. Закон Ома и падение напряжения
  const AE_OHM = {
    model: 'battery',
    title: 'Закон Ома и падение напряжения в проводке',
    zoom: 0.85,
    flow: true,
    init: (ctx) => { Object.assign(ctx.state, { amps: 60, bad: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).setCharge && H(ctx).setCharge(1);
      H(ctx).setCurrent && H(ctx).setCurrent(s.amps);
      ctx.flowSpeed = 0.4 + s.amps / 80;
      ctx.tint('part_bat_terminals', 0xef4444, s.bad ? 0.35 + Math.min(0.5, s.amps / 300) : 0);
    },
    readout: (ctx) => {
      const s = ctx.state;
      const ub = 12.6 - s.amps * 0.006;
      const r = s.bad ? 0.012 : 0.0015;
      const drop = s.amps * r * 2;
      const ul = ub - drop;
      return `<div class="l3d-ro-title">U = I · R</div>
        ${row('Ток нагрузки', s.amps + ' А')}
        ${row('U на АКБ', ub.toFixed(2) + ' В')}
        ${row('Падение на проводах', drop.toFixed(2) + ' В', drop > 0.5 ? BAD : OK)}
        ${row('U на потребителе', ul.toFixed(2) + ' В', ul < 11 ? BAD : '#f1f5f9')}
        <div class="l3d-note">Норма падения: ≤ 0,5 В на «плюсе» и на «массе»</div>`;
    },
    controls: [
      { type: 'range', label: 'Ток нагрузки, А', min: 0, max: 200, value: 60, on: (v, ctx) => { ctx.state.amps = v; } },
      { type: 'toggle', label: 'Окисленная клемма', on: (v, ctx) => { ctx.state.bad = v; } }
    ],
    steps: [
      { t: 'Цепь: источник, провод, потребитель', d: 'АКБ отдаёт ток по красному «плюсу», ток возвращается по «массе». Точки показывают направление тока. Двигайте ползунок тока.', spd: 1 },
      { t: 'Закон Ома', d: 'U = I · R. Чем больше ток и сопротивление провода, тем больше напряжения «теряется» на проводе и не доходит до потребителя.', hl: ['part_bat_cables'], spd: 1, ghost: true },
      { t: 'Сечение провода', d: 'Сечение выбирают по току и длине: стартеру — 25–35 мм², фарам — 1,5 мм², датчикам — 0,5 мм². Тонкий провод греется и теряет напряжение.', hl: ['part_bat_cables'], spd: 1, ghost: true },
      { t: 'Замер падения напряжения', d: 'Щупы мультиметра ставят на два конца одного провода под нагрузкой (Voltage Drop). Покой ничего не покажет — нужен ток. Включите «Окисленная клемма».', hl: ['part_bat_meter', 'part_bat_terminals'], spd: 1, ghost: true },
      { t: 'Плохой контакт', d: 'Окисленная клемма добавляет всего сотые доли ома, но при 150 А это уже вольты: стартер крутит вяло, лампы тускнеют. Клеммы зачищают и затягивают 5–8 Н·м.', hl: ['part_bat_terminals'], spd: 1, ghost: true },
      { t: 'Сопротивление и прозвонка', d: 'Сопротивление меряют только в обесточенной цепи. Целый провод — доли ома, обрыв — «OL».', hl: ['part_bat_meter'], spd: 1, ghost: true }
    ]
  };

  // 2. АКБ и ток утечки
  const AE_BATTERY = {
    model: 'battery',
    title: 'Диагностика АКБ и поиск тока утечки',
    zoom: 0.85,
    flow: true,
    init: (ctx) => { Object.assign(ctx.state, { soc: 80, leak: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).setCharge && H(ctx).setCharge(s.soc / 100);
      H(ctx).setCurrent && H(ctx).setCurrent(s.leak ? 25 : 2);
      ctx.flowSpeed = s.leak ? 1 : 0.15;
    },
    readout: (ctx) => {
      const s = ctx.state;
      const ocv = 11.9 + s.soc * 0.0075;
      const rho = 1.11 + s.soc * 0.0017;
      const ma = s.leak ? 320 : 35;
      const days = (60 * 0.5 * s.soc / 100) / (ma / 1000) / 24;
      return `<div class="l3d-ro-title">АКБ 12 В · 60 А·ч</div>
        ${row('Заряд', s.soc + ' %', s.soc < 50 ? BAD : (s.soc < 75 ? WARN : OK))}
        ${row('Напряжение покоя', ocv.toFixed(2) + ' В')}
        ${row('Плотность', rho.toFixed(2) + ' г/см³')}
        ${row('Ток в покое', ma + ' мА', ma > 50 ? BAD : OK)}
        ${row('Не заведётся через', days > 60 ? '> 2 мес.' : Math.round(days) + ' дн.', days < 14 ? BAD : '#f1f5f9')}`;
    },
    controls: [
      { type: 'range', label: 'Степень заряда, %', min: 0, max: 100, value: 80, on: (v, ctx) => { ctx.state.soc = v; } },
      { type: 'toggle', label: 'Утечка 320 мА', on: (v, ctx) => { ctx.state.leak = v; } }
    ],
    steps: [
      { t: 'Устройство АКБ', d: 'Шесть банок по 2,1 В соединены последовательно — 12,6 В. Включён «Рентген»: видны пластины и электролит.', xray: true, spd: 1 },
      { t: 'Пластины', d: 'Коричневые — положительные (PbO₂), серые — отрицательные (Pb). Опустите заряд — пластины светлеют от сульфата свинца.', xray: true, hl: ['part_bat_cells'], spd: 1, ghost: true },
      { t: 'Напряжение и плотность', d: 'Без нагрузки (через 2–3 часа покоя): 12,6 В — 100 %, 12,4 — 75 %, 12,2 — 50 %, 12,0 — 25 %. Плотность обслуживаемой АКБ — ареометром по банкам.', xray: true, hl: ['part_bat_electrolyte'], spd: 1, ghost: true },
      { t: 'Нагрузочная вилка', d: 'Под нагрузкой ~ половина ёмкости × 3 на 10 с напряжение не должно падать ниже 9,6 В. Тестер проводимости (CCA) делает то же без нагрузки.', hl: ['part_bat_meter', 'part_bat_terminals'], spd: 1, ghost: true },
      { t: 'Ток утечки', d: 'Амперметр включают в разрыв между «−» АКБ и клеммой массы, закрывают машину и ждут засыпания блоков (до 30 мин). Норма — до 30–50 мА. Включите «Утечка».', hl: ['part_bat_meter', 'part_bat_cables'], spd: 1, ghost: true },
      { t: 'Поиск потребителя', d: 'Вынимайте предохранители по одному: ток упал — нашли цепь. Частые виновники: подсветка багажника, магнитола, реле, генератор (пробитый диод).', hl: ['part_bat_cables'], spd: 1, ghost: true },
      { t: 'Снятие АКБ', d: 'Сначала «−», потом «+»; ставить в обратном порядке. При заряде выделяется водород — не курить и не искрить рядом.', ex: 1, spd: 0.3 }
    ]
  };

  // 3. Стартер
  const AE_STARTER = {
    model: 'starter',
    title: 'Система пуска: стартер, втягивающее реле, бендикс',
    omega: 0,
    manualSpin: true,
    init: (ctx) => { Object.assign(ctx.state, { crank: true, weak: false, a: 0, t: 0 }); },
    tick: (ctx, dt) => {
      const s = ctx.state;
      s.t += dt;
      const on = s.crank && (s.t % 5) < 3.2;
      s.on = on;
      const w = on ? (s.weak ? 6 : 26) : 0;
      s.a += dt * w;
      ctx.ctl.spins.forEach((sp) => { sp.angle = s.a; });
      ctx.xf('part_st_pinion').t.z = on ? 0.12 : 0;
      ctx.tint('part_st_solenoid', 0x22d3ee, on ? 0.35 : 0);
      ctx.tint('part_st_yoke', 0xf59e0b, on ? (s.weak ? 0.15 : 0.3) : 0);
    },
    readout: (ctx) => {
      const s = ctx.state;
      const amps = s.on ? (s.weak ? 260 : 160) : 0;
      const u = s.on ? (s.weak ? 8.4 : 10.4) : 12.6;
      return `<div class="l3d-ro-title">Пуск · клемма 50 ${s.on ? 'ВКЛ' : 'выкл'}</div>
        ${row('Ток стартера', amps + ' А')}
        ${row('Напряжение АКБ', u.toFixed(1) + ' В', u < 9.6 ? BAD : OK)}
        ${row('Прокрутка', s.on ? (s.weak ? 'вялая, 80 об/мин' : '200 об/мин') : '—', s.weak ? BAD : '#f1f5f9')}`;
    },
    controls: [
      { type: 'toggle', label: 'Слабая АКБ / плохая масса', on: (v, ctx) => { ctx.state.weak = v; } }
    ],
    steps: [
      { t: 'Стартер в сборе', d: 'Мощный электродвигатель постоянного тока с тяговым реле сверху. Он прокручивает коленвал через венец маховика, пока двигатель не заведётся.', spd: 1 },
      { t: 'Втягивающее реле', d: 'Ключ в «START» → ток на клемму 50 → якорь реле втягивается, толкает бендикс и замыкает контакты 30 → M. Сразу после этого на мотор идёт 150–250 А.', hl: ['part_st_solenoid'], spd: 1, ghost: true },
      { t: 'Бендикс и обгонная муфта', d: 'Шестерня выдвигается к маховику и крутит его. Когда мотор завёлся, муфта проскальзывает и не даёт маховику разнести стартер.', hl: ['part_st_pinion'], spd: 1, ghost: true },
      { t: 'Электродвигатель', d: 'Якорь с коллектором вращается в поле магнитов статора. На многих стартерах внутри стоит планетарный редуктор — небольшой быстрый мотор даёт большой момент.', hl: ['part_st_yoke'], spd: 1, ghost: true, xray: true },
      { t: 'Щёточный узел', d: 'Щётки подают ток на коллектор. Стёртые щётки и грязный коллектор — стартер то крутит, то нет.', hl: ['part_st_endcap'], spd: 1, ghost: true },
      { t: 'Диагностика', d: 'Включите «Слабая АКБ»: напряжение при прокрутке падает ниже 9,6 В. Щелчок без вращения — замер падения на «плюсе» (30 → M) и на «массе» под нагрузкой.', hl: ['part_st_solenoid', 'part_st_yoke'], spd: 1, ghost: true },
      { t: 'Разборка', d: 'Отключить «−» АКБ, снять стартер, открутить шпильки, снять реле, заднюю крышку со щётками, вынуть якорь и привод.', ex: 1, spd: 0.2 }
    ]
  };

  // 4. Генератор
  const AE_CHARGING = {
    model: 'alternator',
    title: 'Система зарядки: генератор, диодный мост, регулятор',
    omega: 0,
    manualSpin: true,
    init: (ctx) => { Object.assign(ctx.state, { rpm: 0.4, diode: false, a: 0 }); },
    tick: (ctx, dt) => {
      const s = ctx.state;
      s.a += dt * (4 + s.rpm * 26);
      ctx.ctl.spins.forEach((sp) => { sp.angle = s.a; });
      ctx.tint('part_alt_bridge', s.diode ? 0xef4444 : 0x22d3ee, s.diode ? 0.6 : 0.12 + s.rpm * 0.2);
      ctx.tint('part_alt_stator', 0xf59e0b, 0.1 + s.rpm * 0.35);
    },
    readout: (ctx) => {
      const s = ctx.state;
      const eng = Math.round(800 + s.rpm * 4200);
      const amps = s.diode ? Math.round(40 + s.rpm * 30) : Math.round(45 + s.rpm * 85);
      const u = s.diode ? 13.1 - s.rpm * 0.2 : 14.4 - s.rpm * 0.1;
      return `<div class="l3d-ro-title">Генератор · двигатель ${eng} об/мин</div>
        ${row('Обороты ротора', Math.round(eng * 2.7) + ' об/мин')}
        ${row('Напряжение сети', u.toFixed(1) + ' В', u < 13.5 ? BAD : OK)}
        ${row('Ток отдачи', amps + ' А')}
        ${row('Пульсации AC', s.diode ? '0,9 В' : '0,12 В', s.diode ? BAD : OK)}
        <div class="l3d-note">Норма: 13,8–14,7 В, пульсации ≤ 0,5 В</div>`;
    },
    controls: [
      { type: 'range', label: 'Обороты двигателя', min: 0, max: 100, value: 40, on: (v, ctx) => { ctx.state.rpm = v / 100; } },
      { type: 'toggle', label: 'Пробит диод моста', on: (v, ctx) => { ctx.state.diode = v; } }
    ],
    steps: [
      { t: 'Генератор в сборе', d: 'Ремень крутит шкив, ротор-электромагнит вращается внутри статора — вырабатывается переменный ток. Двигайте обороты.', spd: 1 },
      { t: 'Ротор и контактные кольца', d: 'Ток возбуждения 3–5 А подаётся через щётки и кольца. Нет возбуждения — нет зарядки, хотя ротор крутится.', hl: ['part_alt_rotor'], spd: 1, ghost: true, xray: true },
      { t: 'Статор: три фазы', d: 'Три обмотки дают три фазы, сдвинутые на 120°. Проверка: между фазами одинаковые доли ома, на корпус — обрыв.', hl: ['part_alt_stator'], spd: 1, ghost: true, xray: true },
      { t: 'Диодный мост', d: 'Шесть диодов выпрямляют ток в постоянный. Включите «Пробит диод»: напряжение и ток падают, пульсации растут — на осциллографе «гребёнка» с провалами.', hl: ['part_alt_bridge'], spd: 1, ghost: true, xray: true },
      { t: 'Регулятор напряжения', d: 'Держит 13,8–14,7 В, меняя ток ротора. Перезаряд (> 14,8 В) кипятит АКБ, недозаряд (< 13,5 В) — АКБ садится.', hl: ['part_alt_regulator'], spd: 1, ghost: true },
      { t: 'Проверка под нагрузкой', d: 'Включите фары, обогревы и вентилятор на 2000 об/мин: напряжение должно остаться выше 13,5 В. Токоизмерительные клещи на B+ покажут отдачу.', hl: ['part_alt_regulator', 'part_alt_bridge'], spd: 1, ghost: true },
      { t: 'Разборка', d: 'Снять шкив, открутить стяжные болты, разделить крышки, вынуть ротор. Изношенные подшипники гудят, щётки короче 5 мм — менять.', ex: 1, spd: 0.3 }
    ]
  };

  // Сценарии на автомобиле
  const CAR = { model: 'car_elec', zoom: 0.78, flow: true };
  const camSide = { dir: [1.15, 0.85, 0.9], zoom: 0.72 };
  const camFront = { dir: [0.35, 0.9, 1.25], zoom: 0.62 };
  const camCabin = { dir: [0.9, 1.4, 0.6], zoom: 0.5 };

  // 5. Схемы, реле, предохранители — стенд «Реле»
  const RL = { model: 'relays', zoom: 0.8, flow: true };
  const camRelay = { dir: [0.35, 0.55, 1.0], zoom: 0.42 };
  const camBox = { dir: [-0.2, 1.2, 0.8], zoom: 0.5 };
  const AE_RELAYS = Object.assign({}, RL, {
    title: 'Электросхемы, реле и предохранители',
    init: (ctx) => { Object.assign(ctx.state, { on: true, short: false, burnt: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ on: s.on, short: s.short, testLamp: false, weakContact: s.burnt, bright: 1 });
    },
    readout: (ctx) => {
      const s = ctx.state;
      const on = s.on && !s.short;
      const drop = on ? (s.burnt ? 1.9 : 0.08) : 0;
      const coil = s.on;
      return `<div class="l3d-ro-title">Реле фар · DIN 72552</div>
        ${row('Выключатель', s.on ? 'ВКЛ' : 'выкл')}
        ${row('Обмотка 85–86', coil ? '12 В · 0,16 А' : '0 В', coil ? OK : '#f1f5f9')}
        ${row('Падение 30 → 87', drop.toFixed(2) + ' В', drop > 0.2 ? BAD : OK)}
        ${row('Ток фары', on ? (s.burnt ? '2,9 А' : '4,2 А') : '0 А')}
        ${row('Предохранитель F12', s.short ? 'сгорел' : 'цел', s.short ? BAD : OK)}`;
    },
    controls: [
      { type: 'toggle', label: 'Выключатель фар', value: true, on: (v, ctx) => { ctx.state.on = v; } },
      { type: 'toggle', label: 'Подгоревшие контакты', on: (v, ctx) => { ctx.state.burnt = v; } },
      { type: 'toggle', label: 'Замыкание в цепи фары', on: (v, ctx) => { ctx.state.short = v; } }
    ],
    steps: [
      { t: 'Цепь целиком', d: 'АКБ → предохранитель F12 → реле → фара → масса. Красные точки — силовой ток, зелёные — слабый ток управления от выключателя.', spd: 1 },
      { t: 'Монтажный блок', d: 'Каждая цепь идёт через свой предохранитель, мощные — ещё и через реле. Цвет предохранителя = номинал: 10 А красный, 15 синий, 20 жёлтый. Жёлтая метка — F12, наша цепь фары.', hl: ['part_rl_fuses', 'part_rl_box', 'part_rl_minirelays'], spd: 1, ghost: true, cam: camBox },
      { t: 'Реле в разрезе', d: 'Кожух прозрачный: внутри обмотка на сердечнике, якорь и силовые контакты. Выключите и включите «Выключатель фар» — якорь щёлкает, контакты 30 → 87 замыкаются.', xray: true, hl: ['part_rl_coil', 'part_rl_armature', 'part_rl_contacts'], spd: 1, ghost: true, cam: camRelay },
      { t: 'Обозначения DIN 72552', d: '30 — постоянный плюс, 15 — плюс после замка, 31 — масса, 85/86 — обмотка реле, 87 — выход на потребитель. Номера нарисованы на основании реле.', xray: true, hl: ['part_rl_base', 'part_rl_socket'], spd: 1, ghost: true, cam: camRelay },
      { t: 'Зачем реле', d: 'Через выключатель в салоне идёт 0,16 А на обмотку, а 4–20 А фары — по короткому толстому проводу под капотом. Кнопка не греется, провода в салоне тонкие.', hl: ['part_rl_switch', 'part_rl_wires'], spd: 1, ghost: true },
      { t: 'Проверка реле', d: 'Обмотка 85–86 — 70–90 Ом. Подаём 12 В на 85–86: щелчок и 0 Ом между 30 и 87. Под нагрузкой падение 30 → 87 — не больше 0,2 В. Включите «Подгоревшие контакты» — фара тускнеет.', xray: true, hl: ['part_rl_contacts', 'part_rl_coil'], spd: 1, ghost: true, cam: camRelay },
      { t: 'Предохранитель защищает провод', d: 'Включите «Замыкание»: вставка F12 перегорает и разрывает цепь раньше, чем загорится проводка. Ставят только тот же номинал — «жучок» или больший ампераж приводят к пожару.', hl: ['part_rl_fuses'], spd: 1, ghost: true, cam: camBox }
    ]
  });

  // 6. OBD-II — стенд «CAN / OBD»
  const CANB = { model: 'can', zoom: 0.8, flow: true };
  const camObd = { dir: [0.45, 0.75, 1.1], zoom: 0.42 };
  const camBus = { dir: [0.05, 1.3, 0.9], zoom: 0.72 };
  const camLin = { dir: [1.0, 0.9, 1.1], zoom: 0.66 };
  const AE_OBD = Object.assign({}, CANB, {
    title: 'Компьютерная диагностика по OBD-II',
    init: (ctx) => { Object.assign(ctx.state, { t: 0, misfire: false, screen: 'obd' }); },
    tick: (ctx, dt) => {
      const s = ctx.state;
      s.t += dt;
      H(ctx).set && H(ctx).set({ fault: 'none', dtc: s.misfire, screen: s.screen, lin: false });
    },
    readout: (ctx) => {
      const s = ctx.state;
      const rpm = Math.round(780 + 25 * Math.sin(s.t * 2) + (s.misfire ? 60 * Math.sin(s.t * 9) : 0));
      return `<div class="l3d-ro-title">Сканер · ECM (CAN 500k)</div>
        ${row('DTC', s.misfire ? 'P0302 — пропуски, цил. 2' : 'Нет ошибок', s.misfire ? BAD : OK)}
        ${row('Обороты', rpm + ' об/мин')}
        ${row('STFT / LTFT', s.misfire ? '+9 % / +6 %' : '+1 % / −2 %', s.misfire ? WARN : OK)}
        ${row('Freeze Frame', s.misfire ? '2140 об/мин · 38 км/ч' : '—')}`;
    },
    controls: [
      { type: 'buttons', label: 'Экран сканера', options: ['Коды', 'Данные'], value: 0, on: (v, ctx) => { ctx.state.screen = v ? 'live' : 'obd'; } },
      { type: 'toggle', label: 'Ошибка P0302', on: (v, ctx) => { ctx.state.misfire = v; } }
    ],
    steps: [
      { t: 'Разъём OBD-II', d: '16 контактов, под рулём. Задействованные пины — золотые: 4/5 масса, 16 — +12 В, 6 и 14 — CAN-H и CAN-L, 7 — K-Line у старых машин.', hl: ['part_can_obd'], spd: 1, ghost: true, cam: camObd },
      { t: 'Сканер', d: 'Сканер подключается к разъёму и через шину CAN «разговаривает» с блоками. Экран на стенде живой — переключайте «Коды» и «Данные».', hl: ['part_can_scanner', 'part_can_obd'], spd: 1, ghost: true, cam: camObd },
      { t: 'Путь до блоков', d: 'От разъёма витая пара идёт на общую магистраль, к ней подключены ЭБУ двигателя, ABS, BCM и панель приборов. Жёлтые и зелёные точки — сообщения CAN.', hl: ['part_can_pair', 'part_can_ecm', 'part_can_obd'], spd: 1, ghost: true, cam: camBus },
      { t: 'Коды DTC', d: 'Буква — система: P двигатель/КПП, C шасси, B кузов, U сеть. P0xxx — общие для всех марок, P1xxx — заводские. Включите «Ошибка P0302» — на панели загорится CHECK.', hl: ['part_can_ecm', 'part_can_ipc'], spd: 1, ghost: true },
      { t: 'Freeze Frame и Live Data', d: 'Стоп-кадр показывает условия, при которых записалась ошибка. Текущие данные — обороты, температуры, коррекции — смотрят в динамике: выберите «Данные».', hl: ['part_can_scanner'], spd: 1, ghost: true, cam: camObd },
      { t: 'Порядок работы', d: 'Прочитать и записать коды → не стирать сразу → проверить причину по данным и замерам → устранить → стереть → тест-драйв → прочитать ещё раз.', hl: ['part_can_scanner', 'part_can_ecm'], spd: 1, ghost: true }
    ]
  });

  // 7, 13, 20. Осциллограф
  const scopeReadout = (title) => (ctx) => {
    const s = H(ctx).state || {};
    const w = (H(ctx).waves || {})[s.wave] || {};
    return `<div class="l3d-ro-title">${title}</div>
      ${row('Сигнал', w.name || '—')}
      ${row('Развёртка', (w.time || '') + ' · ' + (w.unit || ''))}
      ${s.rpm ? row('Обороты', s.rpm + ' об/мин') : ''}
      ${row('Состояние', s.fault ? 'неисправность' : 'норма', s.fault ? BAD : OK)}`;
  };
  const AE_SENSORS = {
    model: 'scope',
    title: 'Осциллограф: сигналы датчиков',
    zoom: 0.8,
    flow: true,
    init: (ctx) => { Object.assign(ctx.state, { wave: 'ckp', rpm: 900, fault: false }); },
    tick: (ctx) => { const s = ctx.state; H(ctx).set && H(ctx).set({ wave: s.wave, rpm: s.rpm, fault: s.fault }); },
    readout: scopeReadout('Осциллограф · канал A'),
    controls: [
      { type: 'buttons', label: 'Датчик', options: ['ДПКВ', 'ДПРВ', 'ДМРВ', 'Лямбда'], value: 0, on: (v, ctx) => { ctx.state.wave = ['ckp', 'cmp', 'maf', 'lambda'][v]; } },
      { type: 'range', label: 'Обороты', min: 300, max: 4000, value: 900, on: (v, ctx) => { ctx.state.rpm = v; } },
      { type: 'toggle', label: 'Неисправность', on: (v, ctx) => { ctx.state.fault = v; } }
    ],
    steps: [
      { t: 'Осциллограф', d: 'Показывает форму сигнала во времени. По вертикали — вольты, по горизонтали — время. Экран прибора живой — переключайте датчики кнопками.', hl: ['part_sc_scope'], spd: 1, ghost: true, cam: { dir: [0.4, 0.45, 1.2], zoom: 0.62 } },
      { t: 'ДПКВ и диск 60-2', d: 'Индуктивный датчик даёт синусоиду: каждый зуб — волна, пропуск двух зубьев — опорная точка. Чем выше обороты, тем выше амплитуда.', hl: ['part_sc_wheel', 'part_sc_sensor'], spd: 1, ghost: true },
      { t: 'ДПРВ (Холл)', d: 'Датчик Холла даёт прямоугольник 0/5 В: один импульс за два оборота коленвала — так ЭБУ отличает такт сжатия от выпуска.', spd: 1 },
      { t: 'ДМРВ', d: 'Аналоговый сигнал 1–5 В растёт с расходом воздуха. Грязная нить ДМРВ «занижает» сигнал — машина тупит, коррекции уходят в плюс.', spd: 1 },
      { t: 'Лямбда-зонд', d: 'Исправный прогретый зонд переключается 0,1 ↔ 0,9 В несколько раз в секунду. «Ленивый» или застывший сигнал — зонд отравлен или не греется.', spd: 1 },
      { t: 'Мультиметр не заменит осциллограф', d: 'Мультиметр усредняет: пропавший зуб, дребезг, помехи он не увидит. Опорное напряжение 5 В и массу датчика проверяют мультиметром, форму — осциллографом.', hl: ['part_sc_meter', 'part_sc_scope'], spd: 1, ghost: true }
    ]
  };
  const AE_SYNC = Object.assign({}, AE_SENSORS, {
    title: 'Синхронизация ДПКВ и ДПРВ: проверка фаз ГРМ',
    init: (ctx) => { Object.assign(ctx.state, { wave: 'ckp_cmp', rpm: 800, fault: false, shift: 0 }); },
    tick: (ctx) => { const s = ctx.state; H(ctx).set && H(ctx).set({ wave: 'ckp_cmp', rpm: s.rpm, fault: s.shift !== 0, camShift: s.shift }); },
    readout: (ctx) => {
      const s = ctx.state;
      return `<div class="l3d-ro-title">2 канала: ДПКВ + ДПРВ</div>
        ${row('Фронт ДПРВ после пропуска', (14 + s.shift / 6).toFixed(0) + ' зубьев', s.shift ? BAD : OK)}
        ${row('Эталон', '14 зубьев')}
        ${row('Сдвиг ГРМ', s.shift ? s.shift + '° (1 зуб ремня)' : 'нет', s.shift ? BAD : OK)}`;
    },
    controls: [
      { type: 'range', label: 'Обороты', min: 300, max: 3000, value: 800, on: (v, ctx) => { ctx.state.rpm = v; } },
      { type: 'toggle', label: 'Ремень перескочил на 1 зуб', on: (v, ctx) => { ctx.state.shift = v ? 18 : 0; } }
    ],
    steps: [
      { t: 'Два канала', d: 'Жёлтый — ДПКВ (коленвал), голубой — ДПРВ (распредвал). Их взаимное положение — это фазы ГРМ.', hl: ['part_sc_scope'], spd: 1, ghost: true, cam: { dir: [0.4, 0.45, 1.2], zoom: 0.62 } },
      { t: 'Опорная точка', d: 'Отсчитываем зубья от пропуска на ДПКВ до фронта ДПРВ и сравниваем с эталонной осциллограммой этого мотора.', hl: ['part_sc_wheel', 'part_sc_sensor'], spd: 1, ghost: true },
      { t: 'Сдвиг фаз', d: 'Включите «Ремень перескочил»: фронт ДПРВ сместился. Так находят перескок ремня/цепи без разборки — ошибка P0016 подтверждается осциллограммой.', hl: ['part_sc_scope'], spd: 1, ghost: true },
      { t: 'Подключение', d: 'Пробник — параллельно сигнальному проводу (прокол иглой или через переходник), масса пробника — на массу двигателя. Развёртка 10–20 мс/дел на холостых.', hl: ['part_sc_sensor'], spd: 1, ghost: true }
    ]
  });
  const AE_FINAL_SCOPE = Object.assign({}, AE_SENSORS, {
    title: 'Комплексная диагностика: сканер + осциллограф',
    init: (ctx) => { Object.assign(ctx.state, { wave: 'ign', rpm: 900, fault: false }); },
    tick: (ctx) => { const s = ctx.state; H(ctx).set && H(ctx).set({ wave: s.wave, rpm: s.rpm, fault: s.fault, duty: 0.35 }); },
    readout: scopeReadout('Финальная проверка'),
    controls: [
      { type: 'buttons', label: 'Цепь', options: ['Зажигание', 'Генератор', 'CAN', 'LIN', 'ШИМ'], value: 0, on: (v, ctx) => { ctx.state.wave = ['ign', 'alt', 'can', 'lin', 'pwm'][v]; } },
      { type: 'toggle', label: 'Неисправность', on: (v, ctx) => { ctx.state.fault = v; } }
    ],
    steps: [
      { t: 'План диагностики', d: 'Жалоба клиента → сканер (коды, данные) → гипотеза → измерения мультиметром и осциллографом → ремонт → проверка → протокол.', spd: 1, cam: { dir: [0.4, 0.45, 1.2], zoom: 0.62 } },
      { t: 'Вторичка зажигания', d: 'Линия искры: пробивное напряжение 6–12 кВ, горение 1–2 мс. Высокий пик и короткое горение — большой зазор или обрыв; низкий пик — пробой на массу.', hl: ['part_sc_scope'], spd: 1, ghost: true },
      { t: 'Пульсации генератора', d: 'В режиме AC ровная «гребёнка» до 0,5 В. Провалы через равные промежутки — пробит диод моста.', spd: 1 },
      { t: 'Шины CAN и LIN', d: 'CAN-H и CAN-L зеркальны относительно 2,5 В. LIN — прямоугольник 12 В ↔ 1 В. Включите неисправность и сравните.', spd: 1 },
      { t: 'Сдача работы', d: 'Стереть коды, тест-драйв, повторное чтение, распечатка отчёта. В протоколе — что заменили, замеры до и после.', hl: ['part_sc_meter', 'part_sc_scope'], spd: 1, ghost: true }
    ]
  });

  // 8. CAN — стенд «CAN / OBD»
  const AE_CAN = Object.assign({}, CANB, {
    title: 'Мультиплексные сети: CAN-High, CAN-Low и LIN',
    init: (ctx) => { Object.assign(ctx.state, { fault: 'none' }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ fault: s.fault, screen: 'scope', dtc: false, lin: true, linCut: false });
      ctx.tint('part_can_pair', 0xef4444, s.fault === 'none' ? 0 : 0.35);
      ctx.tint('part_can_term', 0xef4444, s.fault === 'noTerm' ? 0.5 : 0);
    },
    readout: (ctx) => {
      const f = ctx.state.fault;
      const R = { none: '60 Ом', cutL: '60 Ом*', noTerm: '120 Ом', shortHL: '0,2 Ом' }[f];
      return `<div class="l3d-ro-title">Замеры на OBD (пины 6 и 14)</div>
        ${row('R между 6 и 14', R, f === 'none' || f === 'cutL' ? OK : BAD)}
        ${row('CAN-H', f === 'shortHL' ? '2,5 В' : '2,6–3,5 В', f === 'shortHL' ? BAD : OK)}
        ${row('CAN-L', f === 'cutL' ? '0 В' : (f === 'shortHL' ? '2,5 В' : '1,5–2,4 В'), f === 'cutL' || f === 'shortHL' ? BAD : OK)}
        ${row('Сканер', f === 'none' ? 'все блоки на связи' : 'U0100, U0121 — нет связи', f === 'none' ? OK : BAD)}
        ${f === 'cutL' ? '<div class="l3d-note">* обрыв ветки за блоком сопротивление может не изменить — смотрите осциллографом</div>' : ''}`;
    },
    controls: [
      { type: 'buttons', label: 'Неисправность', options: ['Нет', 'Обрыв CAN-L', 'Нет терминатора', 'КЗ H на L'], value: 0, on: (v, ctx) => { ctx.state.fault = ['none', 'cutL', 'noTerm', 'shortHL'][v]; } }
    ],
    steps: [
      { t: 'Зачем шины', d: 'Вместо сотни проводов блоки обмениваются сообщениями по одной паре. Жёлтый провод — CAN-High, зелёный — CAN-Low, они скручены в витую пару.', hl: ['part_can_pair'], spd: 1, ghost: true, cam: camBus },
      { t: 'Узлы сети', d: 'ЭБУ двигателя, ABS, BCM и панель приборов висят на одной паре. Каждое сообщение слышат все, принимает тот, кому оно нужно. Панель сама ничего не меряет — обороты ей присылает ECM.', hl: ['part_can_ecm', 'part_can_abs', 'part_can_bcm', 'part_can_ipc'], spd: 1, ghost: true, cam: camBus },
      { t: 'Дифференциальный сигнал', d: 'На экране сканера два канала: CAN-H поднимается до 3,5 В, CAN-L опускается до 1,5 В — зеркально. Приёмник смотрит на разницу, поэтому помеха, одинаковая на обоих проводах, ему не мешает.', hl: ['part_can_scanner'], spd: 1, ghost: true, cam: camObd },
      { t: 'Терминаторы 120 Ом', d: 'На обоих концах шины по резистору 120 Ом (коричневый-красный-коричневый). Параллельно — 60 Ом. Меряют на выключенном зажигании между пинами 6 и 14 OBD.', hl: ['part_can_term', 'part_can_obd'], spd: 1, ghost: true, cam: camBus },
      { t: 'Неисправности', d: 'Выберите неисправность и сравните экран сканера и замеры: обрыв CAN-L — линия «лежит» на нуле; нет терминатора — 120 Ом и «звон» на фронтах; КЗ H на L — оба провода на 2,5 В, обмена нет.', hl: ['part_can_pair', 'part_can_scanner'], spd: 1, ghost: true, cam: camObd },
      { t: 'Шина LIN', d: 'Фиолетовый провод — LIN: одна линия от BCM к модулю двери. Медленно и дёшево — для стеклоподъёмников, зеркал, замков.', hl: ['part_can_lin', 'part_can_bcm', 'part_can_door'], spd: 1, ghost: true, cam: camLin }
    ]
  });

  // 9. BCM и свет с ШИМ — стенд «Свет / ШИМ»
  const LT = { model: 'lighting', zoom: 0.8, flow: true };
  const camHead = { dir: [0.15, 0.35, 1.2], zoom: 0.5 };
  const camLtScope = { dir: [-0.3, 0.5, 1.1], zoom: 0.55 };
  const AE_BCM = Object.assign({}, LT, {
    title: 'Блок кузова (BCM): LED-оптика с ШИМ',
    init: (ctx) => { Object.assign(ctx.state, { duty: 30, mode: 0, fail: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ mode: s.mode, duty: s.duty, ledFail: s.fail });
    },
    readout: (ctx) => {
      const s = ctx.state;
      const duty = s.mode === 0 ? s.duty : 100;
      return `<div class="l3d-ro-title">BCM · выход на свет</div>
        ${row('Режим', ['ДХО', 'Ближний', 'Поворотник', 'Стоп'][s.mode])}
        ${row('Скважность ШИМ', s.mode === 2 ? 'мигание ' + (s.fail ? '3 Гц' : '1,5 Гц') : duty + ' %', s.mode === 2 && s.fail ? BAD : '#f1f5f9')}
        ${row('Частота ШИМ', '200 Гц')}
        ${row('Мультиметр покажет', (duty / 100 * 13.8).toFixed(1) + ' В')}
        ${row('Ток канала', s.fail && s.mode === 2 ? 'ниже нормы → ошибка' : 'норма', s.fail && s.mode === 2 ? BAD : OK)}`;
    },
    controls: [
      { type: 'buttons', label: 'Свет', options: ['ДХО', 'Ближний', 'Поворот', 'Стоп'], value: 0, on: (v, ctx) => { ctx.state.mode = v; } },
      { type: 'range', label: 'ШИМ ДХО, %', min: 5, max: 100, value: 30, on: (v, ctx) => { ctx.state.duty = v; } },
      { type: 'toggle', label: 'Сгорел светодиод поворотника', on: (v, ctx) => { ctx.state.fail = v; } }
    ],
    steps: [
      { t: 'Блок кузова', d: 'BCM включает свет, дворники, замки. Подрулевой переключатель только сообщает ему, что нужно сделать, — ток фар через переключатель не идёт.', hl: ['part_lt_bcm', 'part_lt_switch'], spd: 1, ghost: true },
      { t: 'ШИМ', d: 'Светодиоды включаются и выключаются 200 раз в секунду. Скважность — доля времени «включено». Двигайте ползунок: световод ДХО меняет яркость, на осциллографе меняется ширина импульса.', hl: ['part_lt_drl', 'part_lt_scope'], spd: 1, ghost: true, cam: camLtScope },
      { t: 'ДХО и ближний', d: 'Нажмите «Ближний»: загораются проекторы, а ДХО приглушается до габарита. Это те же светодиоды — BCM просто уменьшил скважность.', hl: ['part_lt_projector', 'part_lt_drl'], spd: 1, ghost: true, cam: camHead },
      { t: 'Чем мерить', d: 'Мультиметр покажет среднее напряжение (например, 4,1 В при 30 %), и это не неисправность. Форму сигнала и скважность видно только осциллографом.', hl: ['part_lt_scope', 'part_lt_wires'], spd: 1, ghost: true, cam: camLtScope },
      { t: 'Поворотник и стоп', d: 'Нажмите «Поворот» — светодиоды загораются по очереди. «Стоп» поднимает скважность фонаря до 100 %. Включите «Сгорел светодиод»: BCM видит меньший ток и мигает вдвое чаще.', hl: ['part_lt_turn', 'part_lt_tail'], spd: 1, ghost: true, cam: camHead },
      { t: 'LED вместо ламп', d: 'Поставили светодиодную лампу вместо обычной — BCM может «увидеть» обрыв по малому току и выдать ошибку или гиперфлэш. Нужна лампа с обманкой (резистором) или кодирование блока.', hl: ['part_lt_bcm', 'part_lt_housing'], spd: 1, ghost: true, xray: true }
    ]
  });

  // 10. Поиск короткого замыкания — стенд «Реле» с контрольной лампой
  const AE_SHORT = Object.assign({}, RL, {
    title: 'Поиск скрытого короткого замыкания и ремонт жгута',
    init: (ctx) => { Object.assign(ctx.state, { short: true, lamp: true }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ on: true, short: s.short, testLamp: s.lamp, weakContact: false, bright: 1 });
      ctx.tint('part_rl_wires', 0xef4444, s.short ? 0.3 : 0);
    },
    readout: (ctx) => {
      const s = ctx.state;
      return `<div class="l3d-ro-title">Контрольная лампа вместо F12</div>
        ${row('Лампа', s.lamp ? (s.short ? 'горит — КЗ есть' : 'не горит') : 'не установлена', s.short && s.lamp ? BAD : OK)}
        ${row('Ток', s.short ? (s.lamp ? '1,7 А (ограничен лампой)' : 'сотни ампер → F12 сгорел') : '0')}
        ${row('Сопротивление на массу', s.short ? '0,3 Ом' : '∞', s.short ? BAD : OK)}`;
    },
    controls: [
      { type: 'toggle', label: 'Контрольная лампа в гнезде F12', value: true, on: (v, ctx) => { ctx.state.lamp = v; } },
      { type: 'toggle', label: 'Отключить виновный разъём', on: (v, ctx) => { ctx.state.short = !v; } }
    ],
    steps: [
      { t: 'Симптом', d: 'Предохранитель F12 сгорает сразу при включении фар. Ставить больший номинал нельзя — сгорит проводка. Красным подсвечена цепь с замыканием.', hl: ['part_rl_fuses', 'part_rl_wires'], spd: 1, ghost: true, cam: camBox },
      { t: 'Лампа вместо предохранителя', d: 'В гнездо F12 вставляем контрольную лампу 21 Вт: она ограничит ток примерно до 1,7 А и будет гореть, пока замыкание есть. Проводка при этом не греется.', hl: ['part_rl_testlamp', 'part_rl_fuses'], spd: 1, ghost: true, cam: camBox },
      { t: 'Делим цепь', d: 'По схеме отключаем разъёмы от блока к потребителю. Погасла лампа — замыкание в последнем отключённом участке. Нажмите «Отключить виновный разъём».', hl: ['part_rl_wires', 'part_rl_testlamp'], spd: 1, ghost: true },
      { t: 'Где искать', d: 'Типичные места: перегибы в дверях и крышке багажника, проходы через кузов, крепёж жгута у острых кромок, следы прошлых ремонтов и воды.', hl: ['part_rl_wires'], spd: 1, ghost: true },
      { t: 'Ремонт по стандарту', d: 'Повреждённый участок вырезают, вставку того же сечения соединяют гильзами с обжимом и термоусадкой с клеем, стыки разносят. Скрутки и изолента — недопустимы. После ремонта — новый F12 того же номинала.', hl: ['part_rl_wires', 'part_rl_fuses'], spd: 1, ghost: true }
    ]
  });

  // 11, 17. ABS и SRS — стенд «ABS / SRS»
  const SF = { model: 'safety', zoom: 0.8, flow: true };
  const camHub = { dir: [-0.2, 0.45, 1.1], zoom: 0.45 };
  const camWheel = { dir: [-0.2, 0.7, 1.2], zoom: 0.62 };
  const sfReadout = (ctx) => {
    const s = ctx.state;
    const v = Math.round(s.speed);
    return `<div class="l3d-ro-title">ABS · скорости колёс</div>
      ${row('ЛП', s.broken ? '0 км/ч' : v + ' км/ч', s.broken ? BAD : OK)}
      ${row('ПП / ЛЗ / ПЗ', v + ' км/ч')}
      ${row('Ток датчика ЛП', s.broken ? '0 мА · обрыв' : (s.gap ? '7–11 мА · мало' : '7 / 14 мА'), s.broken || s.gap ? BAD : OK)}
      ${row('Лампы ABS/ESP', s.broken ? 'горят · C0035' : 'погасли', s.broken ? BAD : OK)}
      ${row('SRS', s.deploy ? 'сработала · заменить модуль и блок' : 'готова', s.deploy ? BAD : OK)}`;
  };
  const AE_ABS = Object.assign({}, SF, {
    title: 'Диагностика датчиков ABS/ESP и системы SRS',
    init: (ctx) => { Object.assign(ctx.state, { speed: 50, broken: false, gap: false, deploy: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ speed: s.speed, fault: s.broken, gap: s.gap, deploy: false, abs: false });
      ctx.tint('part_sf_sensor', 0xef4444, s.broken ? 0.5 : 0);
      ctx.tint('part_sf_ring', 0xf59e0b, s.gap ? 0.35 : 0);
    },
    readout: sfReadout,
    controls: [
      { type: 'range', label: 'Скорость, км/ч', min: 0, max: 120, value: 50, on: (v, ctx) => { ctx.state.speed = v; } },
      { type: 'toggle', label: 'Обрыв датчика ЛП', on: (v, ctx) => { ctx.state.broken = v; } },
      { type: 'toggle', label: 'Грязь / большой зазор', on: (v, ctx) => { ctx.state.gap = v; } }
    ],
    steps: [
      { t: 'Где датчик', d: 'Колесо снято: видны ступица, диск и чёрный датчик над магнитным кольцом подшипника. Блок ABS сравнивает скорости четырёх колёс.', hl: ['part_sf_sensor', 'part_sf_hub'], spd: 1, ghost: true, cam: camHub },
      { t: 'Магнитное кольцо', d: 'Красные и синие сегменты — полюса N и S, 24 пары. Мимо датчика проходит то один, то другой — датчик переключает ток.', hl: ['part_sf_ring'], spd: 1, ghost: true, cam: camHub },
      { t: 'Сигнал 7/14 мА', d: 'Активный датчик отвечает током: 7 мА — один полюс, 14 мА — другой. Частота растёт со скоростью — двигайте ползунок и смотрите на экран.', hl: ['part_sf_screen', 'part_sf_sensor'], spd: 1, ghost: true },
      { t: 'Обрыв датчика', d: 'Включите «Обрыв»: ток 0, колесо ЛП на сканере «стоит», горят ABS и ESP, код C0035. Проверяем питание датчика на разъёме и проводку до блока.', hl: ['part_sf_sensor', 'part_sf_abs'], spd: 1, ghost: true },
      { t: 'Грязь и зазор', d: 'Стружка на кольце или большой зазор — импульсы «проседают», ABS срабатывает на малой скорости без причины. Чистят кольцо, проверяют посадку датчика.', hl: ['part_sf_ring', 'part_sf_sensor'], spd: 1, ghost: true, cam: camHub },
      { t: 'Подушки безопасности', d: 'Жёлтая проводка — SRS: блок, спиральный кабель и модуль подушки в руле. Блок сам проверяет цепи пиропатронов и зажигает лампу SRS при отклонении.', hl: ['part_sf_srs', 'part_sf_airbag', 'part_sf_clockspring'], spd: 1, ghost: true, cam: camWheel }
    ]
  });
  const AE_SRS = Object.assign({}, SF, {
    title: 'SRS Airbag: устройство и безопасная работа с пиропатронами',
    init: (ctx) => { Object.assign(ctx.state, { speed: 30, broken: false, gap: false, deploy: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ speed: s.speed, fault: s.broken, gap: false, deploy: s.deploy, abs: false });
      ctx.tint('part_sf_airbag', 0xef4444, s.deploy ? 0.3 : 0);
    },
    readout: sfReadout,
    controls: [
      { type: 'toggle', label: 'Срабатывание подушки (демо)', on: (v, ctx) => { ctx.state.deploy = v; } },
      { type: 'toggle', label: 'Обрыв датчика ЛП', on: (v, ctx) => { ctx.state.broken = v; } }
    ],
    steps: [
      { t: 'Состав SRS', d: 'Блок SRS с датчиками удара, жёлтая проводка, спиральный кабель под рулём и модуль подушки в ступице руля.', hl: ['part_sf_srs', 'part_sf_clockspring', 'part_sf_airbag'], spd: 1, ghost: true, cam: camWheel },
      { t: 'Модуль подушки', d: 'Внутри — пиропатрон и газогенератор. Включите «Срабатывание»: мешок наполняется примерно за 30 мс. После срабатывания меняют модуль, а часто и блок SRS.', hl: ['part_sf_airbag'], spd: 1, ghost: true, xray: true, cam: camWheel },
      { t: 'Обесточивание', d: 'Зажигание OFF → «−» АКБ → ждать не меньше 1–2 минут: конденсатор блока SRS держит заряд. Только потом снимают жёлтые разъёмы.', hl: ['part_sf_srs'], spd: 1, ghost: true },
      { t: 'Запреты', d: 'Пиропатроны не прозванивают мультиметром: ток тестера может их подорвать. Сопротивление цепи (2–3 Ом) читают сканером. Модуль не кладут лицом вниз и не носят у груди.', hl: ['part_sf_airbag', 'part_sf_srs'], spd: 1, ghost: true },
      { t: 'Спиральный кабель', d: 'Связывает руль с проводкой. Перед снятием руля колёса ставят прямо, после установки шлейф центрируют — иначе он порвётся на первом повороте и загорится SRS.', hl: ['part_sf_clockspring', 'part_sf_wheel'], spd: 1, ghost: true, cam: camWheel },
      { t: 'ABS — те же правила аккуратности', d: 'Датчик колеса — тоже часть систем безопасности. После ремонта: стереть коды, проехать быстрее 20 км/ч, убедиться, что лампы ABS, ESP и SRS погасли.', hl: ['part_sf_sensor', 'part_sf_abs'], spd: 1, ghost: true, cam: camHub }
    ]
  });

  // 12. Комплексная дефектовка
  const AE_OVERVIEW = Object.assign({}, CAR, {
    title: 'Комплексная дефектовка электрооборудования',
    init: () => {},
    tick: (ctx) => {
      const h = H(ctx);
      if (h.setNet) { h.setNet('can', true, 2); h.setNet('pwr', true, 1); h.setNet('lamp', true, 0.8); h.setNet('lin', true, 0.6); }
      if (h.setLights) h.setLights(1);
    },
    readout: () => `<div class="l3d-ro-title">Протокол дефектовки</div>
      ${row('АКБ', '12,58 В · CCA 92 %', OK)}
      ${row('Зарядка', '14,3 В под нагрузкой', OK)}
      ${row('Утечка', '28 мА', OK)}
      ${row('Сеть CAN', '60 Ом · все блоки', OK)}
      ${row('Ошибки', 'B1318 — история', WARN)}`,
    steps: [
      { t: 'Питание', d: 'Начинаем с АКБ, клемм и массы: без нормального питания все остальные проверки врут.', xray: true, hl: ['el_battery', 'el_fuses'], spd: 1, ghost: true, cam: camFront },
      { t: 'Блоки управления', d: 'ЭБУ двигателя, BCM, ABS, SRS — опрос сканером, коды текущие и в истории.', xray: true, hl: ['el_ecu', 'el_bcm', 'el_abs', 'el_srs'], spd: 1, ghost: true, cam: camSide },
      { t: 'Сети', d: 'Сопротивление и сигналы CAN/LIN, связь со всеми блоками.', xray: true, hl: ['el_can', 'el_lin'], spd: 1, ghost: true },
      { t: 'Потребители', d: 'Свет, сигналы, обогревы, стеклоподъёмники — внешний осмотр и работа под нагрузкой.', hl: ['car_lights'], spd: 1, ghost: true, cam: camFront },
      { t: 'Протокол', d: 'В протокол — замеры с нормами, найденные коды, выводы и рекомендации клиенту. Это и есть результат аттестации.', xray: true, spd: 1 }
    ]
  });

  // 14. Зажигание
  const AE_IGNITION = {
    model: 'ignition',
    title: 'Катушки COP и свечи: искра по порядку 1-3-4-2',
    zoom: 0.85,
    flow: true,
    init: (ctx) => { Object.assign(ctx.state, { rpm: 0.5, mis: 0, leak: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ rpm: 0.3 + s.rpm * 1.6, misfire: s.mis - 1, leak: s.leak ? 2 : -1 });
    },
    readout: (ctx) => {
      const s = ctx.state;
      return `<div class="l3d-ro-title">Зажигание · ${Math.round(800 + s.rpm * 3200)} об/мин</div>
        ${row('Порядок работы', '1-3-4-2')}
        ${row('Пропуски', s.mis ? 'цилиндр ' + s.mis + ' (P030' + s.mis + ')' : 'нет', s.mis ? BAD : OK)}
        ${row('Наконечник цил. 3', s.leak ? 'пробой на массу' : 'исправен', s.leak ? BAD : OK)}
        ${row('Вторичная обмотка', '6–15 кОм')}`;
    },
    controls: [
      { type: 'range', label: 'Обороты', min: 0, max: 100, value: 50, on: (v, ctx) => { ctx.state.rpm = v / 100; } },
      { type: 'buttons', label: 'Пропуск', options: ['нет', '1', '2', '3', '4'], value: 0, on: (v, ctx) => { ctx.state.mis = v; } },
      { type: 'toggle', label: 'Пробой наконечника', on: (v, ctx) => { ctx.state.leak = v; } }
    ],
    steps: [
      { t: 'Система COP', d: 'Coil On Plug — своя катушка на каждую свечу. Искры видны в цилиндрах через «Рентген»: порядок 1-3-4-2.', xray: true, spd: 1 },
      { t: 'Катушка', d: 'ЭБУ 2–4 мс накапливает ток в первичной обмотке и резко обрывает — во вторичной наводится 25–40 кВ.', xray: true, hl: ['part_ign_coil_1', 'part_ign_coil_2', 'part_ign_coil_3', 'part_ign_coil_4'], spd: 1, ghost: true },
      { t: 'Свеча', d: 'Искра проскакивает между электродами в камере сгорания. Зазор 0,7–1,1 мм. Нагар многое говорит о смеси и состоянии мотора.', xray: true, hl: ['part_ign_plugs'], spd: 1, ghost: true },
      { t: 'Пропуски зажигания', d: 'Выберите пропуск в цилиндре 2: искры нет, катушка подсвечена. Неисправную катушку проверяют перестановкой на соседний цилиндр — код «переезжает» за ней.', xray: true, hl: ['part_ign_coil_2', 'part_ign_plugs'], spd: 1, ghost: true },
      { t: 'Пробой изоляции', d: 'Включите «Пробой наконечника»: искра уходит на массу по трещине. В темноте видно свечение, на свече — «дорожка».', xray: true, hl: ['part_ign_boots', 'part_ign_coil_3'], spd: 1, ghost: true },
      { t: 'Замеры', d: 'Первичная обмотка 0,4–0,8 Ом, вторичная 6–15 кОм. Свечи выкручивают на холодном моторе, ставят с моментом 20–28 Н·м.', ex: 1, spd: 0.4 }
    ]
  };

  // 15. LIN и FlexRay
  const AE_LIN = Object.assign({}, CANB, {
    title: 'Шины LIN и FlexRay: кузовные сети',
    init: (ctx) => { Object.assign(ctx.state, { cut: false, scope: true }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ fault: 'none', screen: s.scope ? 'lin' : 'scope', lin: true, linCut: s.cut, dtc: false });
      ctx.tint('part_can_lin', 0xef4444, s.cut ? 0.45 : 0);
      ctx.tint('part_can_door', 0xef4444, s.cut ? 0.3 : 0);
    },
    readout: (ctx) => {
      const c = ctx.state.cut;
      return `<div class="l3d-ro-title">LIN · BCM → дверь</div>
        ${row('Скорость', '19,2 кбит/с')}
        ${row('Уровни', c ? '12 В постоянно' : '12 В ↔ ≈1 В', c ? BAD : OK)}
        ${row('Стеклоподъёмник Л', c ? 'не отвечает · U1001' : 'OK', c ? BAD : OK)}
        ${row('FlexRay', '10 Мбит/с · 2 канала')}`;
    },
    controls: [
      { type: 'buttons', label: 'Экран сканера', options: ['LIN', 'CAN'], value: 0, on: (v, ctx) => { ctx.state.scope = !v; } },
      { type: 'toggle', label: 'Обрыв LIN в двери', on: (v, ctx) => { ctx.state.cut = v; } }
    ],
    steps: [
      { t: 'Где LIN', d: 'Фиолетовый провод — LIN от BCM к модулю двери: стеклоподъёмник, зеркало, замок. Одна линия плюс питание и масса.', hl: ['part_can_lin', 'part_can_bcm', 'part_can_door'], spd: 1, ghost: true, cam: camLin },
      { t: 'Ведущий и ведомые', d: 'BCM по очереди опрашивает устройства, каждое отвечает в своё окно. На экране сканера — пакеты: 12 В в покое, около 1 В — передача.', hl: ['part_can_scanner', 'part_can_bcm'], spd: 1, ghost: true, cam: camObd },
      { t: 'Обрыв LIN', d: 'Включите обрыв: дверь не отвечает, мотор стеклоподъёмника встал, в BCM — ошибка связи. Осциллограф показывает ровные 12 В вместо пакетов.', hl: ['part_can_lin', 'part_can_door'], spd: 1, ghost: true, cam: camLin },
      { t: 'FlexRay', d: 'В дорогих машинах для шасси и активной подвески — FlexRay: 10 Мбит/с, два канала, строгое расписание. Как и у CAN — витая пара и терминаторы.', hl: ['part_can_pair', 'part_can_term'], spd: 1, ghost: true, cam: camBus },
      { t: 'Стеклоподъёмник', d: 'После замены мотора или блока — обучение крайних положений (антизащемление): поднять стекло до упора и держать кнопку 2–3 с.', hl: ['part_can_door'], spd: 1, ghost: true, cam: camLin }
    ]
  });

  // 16. Топливные коррекции и лямбда — на выпускной системе
  const AE_TRIMS = {
    model: 'exhaust',
    title: 'Топливные коррекции STFT/LTFT и лямбда-зонды',
    zoom: 0.72,
    omega: 0,
    flow: true,
    init: (ctx) => { Object.assign(ctx.state, { rpm: 0.3, leak: false, t: 0 }); },
    tick: (ctx, dt) => {
      const s = ctx.state;
      s.t += dt;
      ctx.flowSpeed = 0.3 + s.rpm;
      ctx.tint('part_ex_manifold', 0x22d3ee, 0.15 + 0.15 * Math.sin(s.t * 4));
      ctx.tint('part_ex_cat_core', 0xf59e0b, 0.2);
    },
    readout: (ctx) => {
      const s = ctx.state;
      const lean = s.leak ? 1 - s.rpm * 0.6 : 0;
      const stft = Math.round(2 * Math.sin(s.t * 3) + lean * 12);
      const ltft = Math.round(lean * 14);
      const o2 = s.leak ? 0.15 + 0.1 * Math.sin(s.t * 2) : 0.45 + 0.4 * Math.sign(Math.sin(s.t * 6));
      return `<div class="l3d-ro-title">Сканер · коррекции топлива</div>
        ${row('STFT (быстрая)', (stft > 0 ? '+' : '') + stft + ' %', Math.abs(stft) > 10 ? WARN : OK)}
        ${row('LTFT (долгая)', (ltft > 0 ? '+' : '') + ltft + ' %', ltft > 10 ? BAD : OK)}
        ${row('Зонд 1 (до кат.)', o2.toFixed(2) + ' В')}
        ${row('Зонд 2 (после)', '0,65 В · ровно')}
        ${row('Код', ltft > 10 ? 'P0171 — бедная смесь' : '—', ltft > 10 ? BAD : OK)}`;
    },
    controls: [
      { type: 'range', label: 'Нагрузка', min: 0, max: 100, value: 30, on: (v, ctx) => { ctx.state.rpm = v / 100; } },
      { type: 'toggle', label: 'Подсос воздуха', on: (v, ctx) => { ctx.state.leak = v; } }
    ],
    steps: [
      { t: 'Где стоят зонды', d: 'Первый зонд — в коллекторе до катализатора, он управляет смесью. Второй — после катализатора, он следит за катализатором.', hl: ['part_ex_manifold', 'part_ex_cat_shell'], spd: 1, ghost: true },
      { t: 'Работа зонда', d: 'Циркониевый зонд скачет 0,1 ↔ 0,9 В: ЭБУ всё время чуть обогащает и обедняет смесь вокруг λ = 1. Широкополосный (AFR) даёт ток, пропорциональный λ.', hl: ['part_ex_manifold'], spd: 1, ghost: true },
      { t: 'Коррекции STFT и LTFT', d: 'STFT — мгновенная поправка, LTFT — выученная. Норма суммарно ±10 %. Плюс — ЭБУ добавляет топливо (смесь бедная), минус — убавляет.', spd: 1 },
      { t: 'Подсос воздуха', d: 'Включите «Подсос»: неучтённый воздух, коррекции растут в плюс, особенно на холостых, а на нагрузке уменьшаются. Ошибка P0171.', hl: ['part_ex_manifold'], spd: 1, ghost: true },
      { t: 'Если на всех режимах плюс', d: 'Коррекции высокие и на ХХ, и под нагрузкой — ищите слабый бензонасос, забитый фильтр или грязный ДМРВ. Второй зонд ровный — катализатор работает.', hl: ['part_ex_cat_core'], spd: 1, ghost: true, xray: true }
    ]
  };

  // 18. Иммобилайзер и Keyless — стенд «Иммобилайзер»
  const IM = { model: 'immo', zoom: 0.8, flow: true };
  const camStart = { dir: [0.15, 0.4, 1.2], zoom: 0.45 };
  const AE_IMMO = Object.assign({}, IM, {
    title: 'Иммобилайзер и бесключевой доступ',
    init: (ctx) => { Object.assign(ctx.state, { where: 'in', batt: false, coil: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ where: s.where, battLow: s.batt, coilBroken: s.coil });
      ctx.tint('part_im_coil', 0xef4444, s.coil ? 0.5 : 0);
    },
    readout: (ctx) => {
      const s = ctx.state;
      const ok = (s.where === 'in' && !s.batt) || (s.where === 'slot' && !s.coil);
      return `<div class="l3d-ro-title">Иммобилайзер · Keyless</div>
        ${row('Ключ', { in: 'в салоне', out: 'вне машины', slot: 'у кнопки Start' }[s.where])}
        ${row('Батарейка ключа', s.batt ? '2,1 В — села' : '3,0 В', s.batt ? BAD : OK)}
        ${row('Код транспондера', ok ? 'принят' : '—', ok ? OK : BAD)}
        ${row('Запуск', ok ? 'разрешён' : 'запрещён', ok ? OK : BAD)}
        ${row('Прописано ключей', '2 из 8')}`;
    },
    controls: [
      { type: 'buttons', label: 'Ключ', options: ['В салоне', 'Снаружи', 'У кнопки Start'], value: 0, on: (v, ctx) => { ctx.state.where = ['in', 'out', 'slot'][v]; } },
      { type: 'toggle', label: 'Села батарейка ключа', on: (v, ctx) => { ctx.state.batt = v; } },
      { type: 'toggle', label: 'Обрыв катушки у кнопки', on: (v, ctx) => { ctx.state.coil = v; } }
    ],
    steps: [
      { t: 'Антенны 125 кГц', d: 'Блок по очереди «зовёт» ключ через антенны в салоне и дверях — голубые волны. По тому, какая антенна услышала ответ, он понимает, где ключ.', hl: ['part_im_antennas', 'part_im_ecu'], spd: 1, ghost: true },
      { t: 'Ответ ключа', d: 'Ключ отвечает по радио 433 МГц — оранжевые волны к приёмнику. Кнопка Start загорается зелёным: ключ найден.', hl: ['part_im_key', 'part_im_rf'], spd: 1, ghost: true },
      { t: 'Код для ЭБУ', d: 'Иммобилайзер проверил ключ и по CAN отправляет ЭБУ двигателя свой код (жёлтые точки). Без этого кода ЭБУ не даст впрыск и зажигание.', hl: ['part_im_ecu', 'part_im_wires'], spd: 1, ghost: true },
      { t: 'Села батарейка', d: 'Включите «Села батарейка»: радио молчит, кнопка жёлтая — ключ не найден. Выберите «У кнопки Start»: катушка вокруг кнопки питает транспондер полем, и машина заводится.', hl: ['part_im_transponder', 'part_im_coil'], spd: 1, ghost: true, xray: true, cam: camStart },
      { t: 'Обрыв катушки', d: 'Включите «Обрыв катушки»: даже приложенный ключ не опознаётся. Катушку проверяют на сопротивление и обрыв, проводку — до блока иммобилайзера.', hl: ['part_im_coil', 'part_im_wires'], spd: 1, ghost: true, cam: camStart },
      { t: 'Прописка ключа', d: 'Новый ключ прописывают сканером с PIN-кодом или через сервер дилера. При потере ключа старые удаляют из памяти блока.', hl: ['part_im_key', 'part_im_ecu'], spd: 1, ghost: true }
    ]
  });

  // 19. HV
  const AE_HV = {
    model: 'hv',
    title: 'Электромобиль: батарея 400 В, инвертор и DC-DC',
    zoom: 0.8,
    flow: true,
    init: (ctx) => { Object.assign(ctx.state, { mode: 0, off: false }); },
    tick: (ctx) => {
      const s = ctx.state;
      H(ctx).set && H(ctx).set({ mode: ['drive', 'regen', 'charge'][s.mode], live: !s.off });
      ctx.xf('part_hv_service').t.y = s.off ? 0.35 : 0;
      ctx.tint('part_hv_cables', 0xf97316, s.off ? 0 : 0.25);
    },
    readout: (ctx) => {
      const s = ctx.state;
      return `<div class="l3d-ro-title">HV-система</div>
        ${row('Режим', ['Движение', 'Рекуперация', 'Зарядка'][s.mode])}
        ${row('Напряжение шины', s.off ? '0 В (проверено)' : '386 В DC', s.off ? OK : BAD)}
        ${row('Ток', s.off ? '0' : ['+210 А', '−95 А', '−32 А'][s.mode])}
        ${row('Изоляция', '> 500 МОм', OK)}
        ${row('Работать можно', s.off ? 'да, после проверки' : 'НЕТ', s.off ? OK : BAD)}`;
    },
    controls: [
      { type: 'buttons', label: 'Режим', options: ['Движение', 'Рекуперация', 'Зарядка'], value: 0, on: (v, ctx) => { ctx.state.mode = v; } },
      { type: 'toggle', label: 'Снять сервисный разъём', on: (v, ctx) => { ctx.state.off = v; } }
    ],
    steps: [
      { t: 'Тяговая батарея', d: 'Около сотни литий-ионных ячеек последовательно — 350–400 В. Этого достаточно, чтобы убить человека.', hl: ['part_hv_pack'], spd: 1, ghost: true },
      { t: 'Оранжевые кабели', d: 'Всё оранжевое — высокое напряжение. Точки показывают, куда течёт энергия. Переключите «Рекуперация» — поток пойдёт обратно в батарею.', hl: ['part_hv_cables'], spd: 1, ghost: true },
      { t: 'Инвертор', d: 'Делает из постоянного тока трёхфазный переменный для мотора. При торможении мотор становится генератором, инвертор заряжает батарею.', hl: ['part_hv_inverter'], spd: 1, ghost: true },
      { t: 'PDU и DC-DC', d: 'PDU распределяет ток и стоит на предохранителях. DC-DC заменяет генератор: заряжает 12-вольтовую сеть.', hl: ['part_hv_pdu', 'part_hv_dcdc'], spd: 1, ghost: true },
      { t: 'Обесточивание', d: 'Допуск по электробезопасности, перчатки на 1000 В, инструмент с изоляцией. Зажигание OFF → «−» 12 В → снять сервисный разъём → ждать 5–10 мин → проверить 0 В тестером CAT III. Включите «Снять сервисный разъём».', hl: ['part_hv_service'], spd: 1, ghost: true },
      { t: 'Проверка изоляции', d: 'Мегаомметр 500/1000 В между HV-шиной и корпусом: сотни МОм. Низкая изоляция — машина сама запретит включение HV.', hl: ['part_hv_cables', 'part_hv_pack'], spd: 1, ghost: true }
    ]
  };

  SCENES.autoelectric = {
    1: AE_OHM, 2: AE_BATTERY, 3: AE_STARTER, 4: AE_CHARGING, 5: AE_RELAYS,
    6: AE_OBD, 7: AE_SENSORS, 8: AE_CAN, 9: AE_BCM, 10: AE_SHORT,
    11: AE_ABS, 12: AE_OVERVIEW, 13: AE_SYNC, 14: AE_IGNITION, 15: AE_LIN,
    16: AE_TRIMS, 17: AE_SRS, 18: AE_IMMO, 19: AE_HV, 20: AE_FINAL_SCOPE
  };

  // ───────────────────────── Холодильщик (HVAC) ─────────────────────────
  const set = (ctx, o) => { const h = H(ctx); if (h.set) h.set(o); };
  const calcOf = (ctx) => { const h = H(ctx); return h.calc ? h.calc() : null; };
  const f1 = (v) => (v === undefined || v === null || isNaN(v) ? '—' : Number(v).toFixed(1));

  // Холодильный цикл (стенд cycle)
  const CY = { model: 'cycle', zoom: 0.78, flow: true };
  const camEvap = { dir: [-0.1, 0.45, 1.2], zoom: 0.5 };
  const camCond = { dir: [0.5, 0.6, 1.0], zoom: 0.55 };
  const camGauges = { dir: [-0.45, 0.45, 1.1], zoom: 0.45 };
  const camPh = { dir: [-0.15, 0.35, 1.2], zoom: 0.55 };
  const cyTick = (ctx) => { const s = ctx.state; set(ctx, { ref: s.ref, amb: s.amb, fault: s.fault, eev: s.eev === undefined ? null : s.eev, on: s.on }); };
  const cyInit = (o) => (ctx) => { Object.assign(ctx.state, { ref: 'R600a', amb: 25, fault: 'none', on: true }, o); };
  const shColor = (sh) => (sh >= 4 && sh <= 10 ? OK : (sh < 2 || sh > 15 ? BAD : WARN));
  const cyReadout = (title, extra) => (ctx) => {
    const k = calcOf(ctx);
    if (!k) return '';
    return `<div class="l3d-ro-title">${title}</div>
      ${row('Pо / Tо', k.on ? `${k.Pe.toFixed(2)} бар · ${Math.round(k.Te)} °C` : `${k.Pe.toFixed(1)} бар · стоянка`, '#60a5fa')}
      ${row('Pк / Tк', k.on ? `${k.Pc.toFixed(1)} бар · ${Math.round(k.Tc)} °C` : '—', '#f87171')}
      ${row('Перегрев SH', k.on ? f1(k.SH) + ' K' : '—', k.on ? shColor(k.SH) : '')}
      ${row('Переохлаждение SC', k.on ? f1(k.SC) + ' K' : '—', k.on ? (k.SC >= 3 && k.SC <= 8 ? OK : WARN) : '')}
      ${extra ? extra(ctx, k) : row('COP', k.on ? k.cop.toFixed(1) : '—')}`;
  };
  const REFS = ['R600a', 'R134a', 'R404A', 'R410A'];
  const faultBtns = (opts, keys) => ({ type: 'buttons', label: 'Состояние', options: opts, value: 0, on: (v, ctx) => { ctx.state.fault = keys[v]; } });

  const HV_CYCLE = Object.assign({}, CY, {
    title: 'Парокомпрессионный холодильный цикл',
    init: cyInit({}),
    tick: cyTick,
    readout: cyReadout('Цикл · R600a'),
    controls: [
      { type: 'toggle', label: 'Компрессор', value: true, on: (v, ctx) => { ctx.state.on = v; } },
      { type: 'range', label: 'Улица, °C', min: 15, max: 40, value: 25, on: (v, ctx) => { ctx.state.amb = v; } }
    ],
    steps: [
      { t: 'Четыре узла', d: 'Компрессор, конденсатор, дросселирующее устройство и испаритель. Хладагент бегает по кругу и переносит тепло из камеры на улицу.', hl: ['part_cy_comp', 'part_cy_cond', 'part_cy_eev', 'part_cy_evap'], spd: 1, ghost: true },
      { t: 'Испаритель: кипение', d: 'При низком давлении R600a кипит при −25 °C. Чтобы кипеть, ему нужно тепло — он забирает его у воздуха камеры. Голубые точки — кипящая смесь и холодный пар.', hl: ['part_cy_evap'], spd: 1, ghost: true, cam: camEvap },
      { t: 'Компрессор: сжатие', d: 'Компрессор всасывает холодный пар и сжимает его. Температура пара растёт до 70–90 °C — красные точки на нагнетании.', hl: ['part_cy_comp', 'part_cy_pipes'], spd: 1, ghost: true },
      { t: 'Конденсатор: отдача тепла', d: 'Горячий пар отдаёт тепло воздуху и конденсируется — превращается в жидкость. Поднимите температуру улицы: растут давление и температура конденсации.', hl: ['part_cy_cond'], spd: 1, ghost: true, cam: camCond },
      { t: 'Дросселирование', d: 'Жидкость проходит фильтр-осушитель и ЭРВ (в бытовых — капилляр). Давление резко падает, часть жидкости вскипает, и смесь охлаждается до температуры кипения.', hl: ['part_cy_eev', 'part_cy_drier'], spd: 1, ghost: true },
      { t: 'Диаграмма p–h', d: 'Цикл на диаграмме: 1→2 сжатие, 2→3 конденсация, 3→4 дросселирование, 4→1 кипение. Выключите компрессор — давления выравниваются и цикл пропадает.', hl: ['part_cy_screen'], spd: 1, ghost: true, cam: camPh }
    ]
  });

  const HV_REFRIG = Object.assign({}, CY, {
    title: 'Хладагенты и холодильные масла',
    init: cyInit({}),
    tick: cyTick,
    readout: cyReadout('Хладагент', (ctx, k) => `${row('Масло', k.R.oil)}${row('Класс', k.R.safety, ctx.state.ref === 'R600a' ? WARN : '')}${row('GWP', String(k.R.gwp))}`),
    controls: [
      { type: 'buttons', label: 'Хладагент', options: REFS, value: 0, on: (v, ctx) => { ctx.state.ref = REFS[v]; } }
    ],
    steps: [
      { t: 'Хладагент и давление', d: 'Каждый хладагент кипит при своём давлении. Переключайте хладагенты: манометр показывает разное давление при тех же температурах.', hl: ['part_cy_manifold'], spd: 1, ghost: true, cam: camGauges },
      { t: 'R600a — изобутан', d: 'Бытовые холодильники. Отличная энергоэффективность, GWP = 3, но горючий (класс A3). Заправка — десятки граммов, давление кипения ниже атмосферного. Пайка только после удаления хладагента и продувки азотом, без искр.', hl: ['part_cy_comp', 'part_cy_evap'], spd: 1, ghost: true },
      { t: 'R134a', d: 'Однокомпонентный, негорючий. Холодильники прошлых лет, автокондиционеры, чиллеры. Работает с полиэфирным маслом POE.', hl: ['part_cy_manifold', 'part_cy_screen'], spd: 1, ghost: true },
      { t: 'R404A — смесь', d: 'Торговые витрины и камеры. Это смесь нескольких хладагентов: при утечке состав меняется, поэтому после утечки контур освобождают и заправляют заново — только жидкостью.', hl: ['part_cy_eev', 'part_cy_drier'], spd: 1, ghost: true },
      { t: 'R410A — высокое давление', d: 'Сплит-системы. Давление в 1,6 раза выше, чем у R22: нужен свой коллектор, шланги и вальцовка. Сейчас его заменяет R32.', hl: ['part_cy_cond', 'part_cy_manifold'], spd: 1, ghost: true, cam: camCond },
      { t: 'Масла: минеральное и POE', d: 'R600a — минеральное масло, R134a/R404A/R410A — POE. POE жадно впитывает влагу из воздуха: контур не держат открытым, банку масла плотно закрывают. Масла разных типов не смешивают.', hl: ['part_cy_comp'], spd: 1, ghost: true, xray: true }
    ]
  });

  const HV_GAUGES = Object.assign({}, CY, {
    title: 'Манометрический коллектор: перегрев и переохлаждение',
    init: cyInit({ ref: 'R134a' }),
    tick: cyTick,
    readout: cyReadout('Диагностика · R134a', (ctx, k) => row('Вывод', { none: 'норма', under: 'недозаправка / утечка', over: 'перезаправка', block: 'засор фильтра / капилляра' }[ctx.state.fault], ctx.state.fault === 'none' ? OK : BAD)),
    controls: [faultBtns(['Норма', 'Недозаправка', 'Перезаправка', 'Засор'], ['none', 'under', 'over', 'block'])],
    steps: [
      { t: 'Подключение', d: 'Синий шланг — к порту всасывания, красный — к нагнетанию или жидкостной линии. Перед подключением шланги продувают, чтобы не загнать воздух в контур.', hl: ['part_cy_manifold', 'part_cy_pipes'], spd: 1, ghost: true, cam: camGauges },
      { t: 'Перегрев (Superheat)', d: 'Tо берём со шкалы манометра LP, температуру всасывающей трубы — термощупом. Перегрев = Tвсас − Tо. Норма для ТРВ — 5–7 K.', hl: ['part_cy_probes', 'part_cy_manifold'], spd: 1, ghost: true, cam: camGauges },
      { t: 'Переохлаждение (Subcooling)', d: 'Tк — по манометру HP, температура жидкостной линии — термощупом. Переохлаждение = Tк − Tжидк. Норма — 3–8 K: значит, в конденсаторе есть запас жидкости.', hl: ['part_cy_probes', 'part_cy_cond'], spd: 1, ghost: true },
      { t: 'Недозаправка', d: 'Нажмите «Недозаправка»: низкое давление кипения, большой перегрев, переохлаждение около нуля. Испаритель обмерзает только на первых витках. Сначала ищут утечку!', hl: ['part_cy_evap', 'part_cy_manifold'], spd: 1, ghost: true },
      { t: 'Перезаправка', d: '«Перезаправка»: давление конденсации высокое, переохлаждение большое, перегрев почти ноль — всасывающая труба в инее до компрессора. Риск гидроудара.', hl: ['part_cy_pipes', 'part_cy_comp'], spd: 1, ghost: true },
      { t: 'Засор', d: '«Засор»: глубокий вакуум на всасывании, огромный перегрев, но переохлаждение большое — жидкость застряла в конденсаторе. Фильтр холодный и в инее.', hl: ['part_cy_drier'], spd: 1, ghost: true, cam: camCond }
    ]
  });

  const HV_SHOWCASE = Object.assign({}, CY, {
    title: 'Сервисный кейс: витрина не держит температуру',
    init: cyInit({ ref: 'R404A', amb: 30, fault: 'cond' }),
    tick: cyTick,
    readout: cyReadout('Витрина · R404A', (ctx, k) => `${row('Ток', k.amps.toFixed(1) + ' А', k.amps > 6.5 ? BAD : OK)}${row('COP', k.on ? k.cop.toFixed(1) : '—')}`),
    controls: [faultBtns(['Грязный конденсатор', 'Недозаправка', 'Засор фильтра', 'После ремонта'], ['cond', 'under', 'block', 'none'])],
    steps: [
      { t: 'Жалоба клиента', d: 'Витрина на R404A летом не держит +2…+4 °C, компрессор работает без остановки. Начинаем с осмотра, а не с манометров.', hl: ['part_cy_comp', 'part_cy_evap'], spd: 1, ghost: true },
      { t: 'Осмотр конденсатора', d: 'Рёбра забиты пылью, вентилятор стоит. Давление конденсации 26+ бар, Tк выше 55 °C, ток компрессора вырос — он перегревается.', hl: ['part_cy_cond'], spd: 1, ghost: true, cam: camCond },
      { t: 'Замеры', d: 'Переключайте варианты неисправности и сравнивайте четыре цифры: Pо, Pк, перегрев, переохлаждение. Каждая неисправность даёт свой «почерк».', hl: ['part_cy_manifold', 'part_cy_probes'], spd: 1, ghost: true, cam: camGauges },
      { t: 'Ремонт', d: 'Мойка конденсатора, замена мотора вентилятора. Если была утечка — поиск, пайка, новый фильтр, вакуум и заправка R404A жидкостью по весу.', hl: ['part_cy_cond', 'part_cy_drier'], spd: 1, ghost: true },
      { t: 'Сдача в эксплуатацию', d: 'Выберите «После ремонта»: перегрев 6 K, переохлаждение 5 K, давления в норме, ток в норме. Записываем замеры в акт и паспорт оборудования.', hl: ['part_cy_screen', 'part_cy_manifold'], spd: 1, ghost: true, cam: camPh }
    ]
  });

  const HV_COMMISSION = Object.assign({}, CY, {
    title: 'Пусконаладка холодильной камеры и паспорт',
    init: cyInit({ ref: 'R404A' }),
    tick: cyTick,
    readout: cyReadout('Пусконаладка · R404A', (ctx, k) => `${row('Ток', k.on ? k.amps.toFixed(1) + ' А' : '0 А')}${row('COP', k.on ? k.cop.toFixed(1) : '—')}`),
    controls: [
      { type: 'toggle', label: 'Компрессор', value: true, on: (v, ctx) => { ctx.state.on = v; } },
      { type: 'range', label: 'Улица, °C', min: 15, max: 40, value: 25, on: (v, ctx) => { ctx.state.amb = v; } }
    ],
    steps: [
      { t: 'Перед пуском', d: 'Проверить затяжку и изоляцию, удержание вакуума, напряжение сети и направление вращения вентиляторов. Компрессор выключен — давления равны.', hl: ['part_cy_comp', 'part_cy_cond'], spd: 1, ghost: true },
      { t: 'Пуск', d: 'Включите компрессор: давления расходятся, пар на нагнетании горячий, ток выходит на номинал.', hl: ['part_cy_comp', 'part_cy_pipes'], spd: 1, ghost: true },
      { t: 'Давления и температуры', d: 'Записываем Pо/Tо и Pк/Tк. Двигайте температуру улицы: конденсация следует за ней, кипение почти не меняется.', hl: ['part_cy_manifold'], spd: 1, ghost: true, cam: camGauges },
      { t: 'Перегрев и переохлаждение', d: 'Перегрев 5–7 K и переохлаждение 3–8 K подтверждают правильную заправку и работу ТРВ.', hl: ['part_cy_probes'], spd: 1, ghost: true },
      { t: 'Паспорт ГТО', d: 'В паспорт: модель, хладагент и масса заправки, давления, температуры, ток, перегрев, переохлаждение, проверка на утечки, дата и подпись мастера.', hl: ['part_cy_screen'], spd: 1, ghost: true, cam: camPh }
    ]
  });

  const HV_EEV = Object.assign({}, CY, {
    title: 'Электронный расширительный вентиль (ЭРВ)',
    init: cyInit({ ref: 'R404A', eev: 45 }),
    tick: cyTick,
    readout: cyReadout('ЭРВ · R404A', (ctx, k) => `${row('Открытие ЭРВ', ctx.state.eev + ' %')}${row('Состояние', k.SH < 2 ? 'жидкость в компрессор!' : (k.SH > 12 ? 'испаритель голодает' : 'оптимально'), shColor(k.SH))}`),
    controls: [{ type: 'range', label: 'Открытие ЭРВ, %', min: 10, max: 90, value: 45, on: (v, ctx) => { ctx.state.eev = v; } }],
    steps: [
      { t: 'Устройство ЭРВ', d: 'Шаговый двигатель (до 480–2500 шагов) двигает иглу в седле. Контроллер точно дозирует хладагент в испаритель.', hl: ['part_cy_eev'], spd: 1, ghost: true, xray: true },
      { t: 'Датчики', d: 'На выходе испарителя — датчик давления (по нему Tо) и датчик температуры трубы. Их разница — перегрев, который держит контроллер.', hl: ['part_cy_probes', 'part_cy_evap'], spd: 1, ghost: true, cam: camEvap },
      { t: 'Мало открыт', d: 'Сдвиньте ползунок влево: хладагента мало, перегрев растёт, испаритель «голодает» — холода меньше, компрессор греется.', hl: ['part_cy_evap'], spd: 1, ghost: true, cam: camEvap },
      { t: 'Слишком открыт', d: 'Ползунок вправо: перегрев падает к нулю, жидкость доходит до компрессора, всасывание в инее. Это риск гидроудара.', hl: ['part_cy_pipes', 'part_cy_comp'], spd: 1, ghost: true },
      { t: 'Цель — 5–7 K', d: 'Контроллер (ПИД-регулятор) сам двигает вентиль, чтобы держать перегрев 5–7 K при любой нагрузке. Это и даёт экономию энергии.', hl: ['part_cy_eev', 'part_cy_screen'], spd: 1, ghost: true, cam: camPh }
    ]
  });

  const HV_COP = Object.assign({}, CY, {
    title: 'Комплексная пусконаладка и энергоэффективность (COP)',
    init: cyInit({ ref: 'R410A' }),
    tick: cyTick,
    readout: cyReadout('COP · R410A', (ctx, k) => `${row('COP', k.on ? k.cop.toFixed(2) : '—', k.cop > 3 ? OK : WARN)}${row('Ток', k.on ? k.amps.toFixed(1) + ' А' : '—')}`),
    controls: [
      { type: 'range', label: 'Улица, °C', min: 15, max: 40, value: 25, on: (v, ctx) => { ctx.state.amb = v; } },
      { type: 'toggle', label: 'Грязный конденсатор', on: (v, ctx) => { ctx.state.fault = v ? 'cond' : 'none'; } }
    ],
    steps: [
      { t: 'Что такое COP', d: 'COP = холодопроизводительность / потребляемая мощность. COP 3 — на 1 кВт электричества 3 кВт холода.', hl: ['part_cy_screen'], spd: 1, ghost: true, cam: camPh },
      { t: 'Разница температур', d: 'Чем ближе Tк к Tо, тем легче работать компрессору. Поднимите температуру улицы — растёт Tк, и COP падает.', hl: ['part_cy_cond', 'part_cy_evap'], spd: 1, ghost: true },
      { t: 'Грязный конденсатор', d: 'Включите «Грязный конденсатор»: Tк +16 °C, ток вырос, COP упал почти вдвое. Мойка теплообменников — самое дешёвое энергосбережение.', hl: ['part_cy_cond'], spd: 1, ghost: true, cam: camCond },
      { t: 'Правильный перегрев', d: 'Недозаправка и неверный перегрев тоже снижают COP. Поэтому пусконаладку заканчивают замером всех параметров.', hl: ['part_cy_manifold', 'part_cy_probes'], spd: 1, ghost: true, cam: camGauges },
      { t: 'Паспорт и итог', d: 'Итог пусконаладки: замеры, расчёт COP, масса заправки, проверка автоматики и защит — всё в паспорт объекта.', hl: ['part_cy_comp', 'part_cy_screen'], spd: 1, ghost: true }
    ]
  });

  // Мотор-компрессор (стенд compressor)
  const CP = { model: 'compressor', zoom: 0.75, flow: true };
  const camTerm = { dir: [0.35, 0.3, 1.2], zoom: 0.42 };
  const camBoard = { dir: [0.6, 0.8, 0.9], zoom: 0.55 };
  const cpTick = (ctx) => { const s = ctx.state; set(ctx, { inv: s.inv, pair: s.pair, fault: s.fault, on: s.on, hz: s.hz }); };
  const cpReadout = (ctx) => {
    const k = calcOf(ctx);
    if (!k) return '';
    return `<div class="l3d-ro-title">${ctx.state.inv ? 'Инверторный BLDC' : 'Однофазный компрессор'}</div>
      ${row('Мультиметр', k.reading, /OL/.test(k.reading) && !/корпус/.test(k.reading) ? BAD : (/МОм/.test(k.reading) ? BAD : OK))}
      ${row('Ток', k.amps.toFixed(1) + ' А', k.amps > 3 && (!ctx.state.inv) && k.status.indexOf('пуск') < 0 ? BAD : '')}
      ${row('Состояние', k.status || '—', /стоп|ошибка|не стартует|автомат|клицон|перегрев|выше/.test(k.status) ? BAD : OK)}`;
  };
  const faultCp = { type: 'buttons', label: 'Неисправность', options: ['Нет', 'Обрыв обмотки', 'Витковое КЗ', 'Пробой на корпус'], value: 0, on: (v, ctx) => { ctx.state.fault = ['none', 'openS', 'short', 'ground'][v]; } };
  const HV_MOTOR = Object.assign({}, CP, {
    title: 'Мотор-компрессор: обмотки C, S, R и пусковое реле',
    init: (ctx) => { Object.assign(ctx.state, { inv: false, pair: 0, fault: 'none', on: true, hz: 60 }); },
    tick: cpTick,
    readout: cpReadout,
    controls: [
      { type: 'buttons', label: 'Щупы', options: ['C–R', 'C–S', 'R–S', 'C–корпус'], value: 0, on: (v, ctx) => { ctx.state.pair = v; } },
      faultCp,
      { type: 'toggle', label: 'Питание', value: true, on: (v, ctx) => { ctx.state.on = v; } }
    ],
    steps: [
      { t: 'Внутри кожуха', d: 'Включите «Рентген»: электродвигатель сверху, поршневой насос снизу, всё в одном герметичном кожухе.', hl: ['part_cp_stator', 'part_cp_rotor', 'part_cp_pump'], spd: 1, ghost: true, xray: true },
      { t: 'Две обмотки', d: 'Рабочая обмотка (медная) работает всё время, пусковая (красная) — только при пуске.', hl: ['part_cp_run', 'part_cp_start'], spd: 1, ghost: true, xray: true },
      { t: 'Клеммы C, S, R', d: 'Меряйте пары щупами: C–R ≈ 12 Ом, C–S ≈ 18,5 Ом, R–S ≈ 30,5 Ом = сумма. Наибольшее — между S и R, оставшаяся клемма — общая C.', hl: ['part_cp_terminals', 'part_cp_meter'], spd: 1, ghost: true, cam: camTerm },
      { t: 'Пусковое реле PTC', d: 'Включите и выключите питание: при пуске бросок тока 5 А, позистор разогревается (светится) и отключает пусковую обмотку, ток падает до 0,9 А.', hl: ['part_cp_relay', 'part_cp_screen'], spd: 1, ghost: true },
      { t: 'Клицон', d: 'Выберите «Обрыв обмотки»: компрессор гудит, не стартует, ток 5,6 А, и через пару секунд клицон размыкает цепь (светится красным).', hl: ['part_cp_overload', 'part_cp_start'], spd: 1, ghost: true, cam: camTerm },
      { t: 'Пробой на корпус', d: '«Пробой на корпус»: щупы C–корпус показывают 0,15 МОм вместо OL. Выбивает автомат или УЗО. Такой компрессор меняют.', hl: ['part_cp_shell', 'part_cp_meter'], spd: 1, ghost: true }
    ]
  });
  const HV_INVERTER = Object.assign({}, CP, {
    title: 'Инверторные компрессоры (BLDC) и плата управления',
    init: (ctx) => { Object.assign(ctx.state, { inv: true, pair: 0, fault: 'none', on: true, hz: 60 }); },
    tick: cpTick,
    readout: cpReadout,
    controls: [
      { type: 'range', label: 'Частота, Гц', min: 30, max: 120, value: 60, on: (v, ctx) => { ctx.state.hz = v; } },
      faultCp
    ],
    steps: [
      { t: 'Нет пускового реле', d: 'BLDC-компрессор питается от платы, а не от сети. Пусковой обмотки, реле и клицона нет — три одинаковые фазы U, V, W.', hl: ['part_cp_terminals', 'part_cp_run'], spd: 1, ghost: true, xray: true, cam: camTerm },
      { t: 'Плата инвертора', d: 'Сеть 220 В выпрямляется до 310 В постоянного, конденсаторы сглаживают, модуль IPM собирает три фазы ШИМ.', hl: ['part_cp_ipm'], spd: 1, ghost: true, cam: camBoard },
      { t: 'Частота = производительность', d: 'Двигайте частоту: растут обороты и ток, фазные синусоиды на экране сжимаются. Инвертор плавно подстраивает холод под нагрузку.', hl: ['part_cp_screen', 'part_cp_rotor'], spd: 1, ghost: true },
      { t: 'Ошибки платы', d: 'Обрыв фазы, перегрузка, утечка на корпус — плата сама останавливает компрессор и выдаёт код ошибки на табло.', hl: ['part_cp_ipm'], spd: 1, ghost: true, cam: camBoard },
      { t: 'Безопасность', d: 'После отключения конденсаторы платы держат 310 В несколько минут. Перед ремонтом — ждать и проверить напряжение на шине.', hl: ['part_cp_ipm'], spd: 1, ghost: true }
    ]
  });
  const HV_IPM = Object.assign({}, CP, {
    title: 'BLDC и платы IPM: диагностика обмоток и датчиков',
    init: (ctx) => { Object.assign(ctx.state, { inv: true, pair: 0, fault: 'none', on: true, hz: 60 }); },
    tick: cpTick,
    readout: cpReadout,
    controls: [
      { type: 'buttons', label: 'Щупы', options: ['U–V', 'V–W', 'U–W', 'Фаза–корпус'], value: 0, on: (v, ctx) => { ctx.state.pair = v; } },
      faultCp
    ],
    steps: [
      { t: 'Три одинаковые фазы', d: 'U–V, V–W, U–W — около 2 Ом каждая. Разница больше 5 % — подозрение на межвитковое замыкание.', hl: ['part_cp_terminals', 'part_cp_meter'], spd: 1, ghost: true, cam: camTerm },
      { t: 'Обрыв фазы', d: 'Выберите «Обрыв обмотки»: две пары с фазой U показывают OL. Плата пишет ошибку и не запускает компрессор.', hl: ['part_cp_terminals', 'part_cp_meter'], spd: 1, ghost: true, cam: camTerm },
      { t: 'Изоляция', d: 'Щупы «Фаза–корпус» и «Пробой»: сопротивление упало до 0,15 МОм. Изоляцию меряют мегаомметром 500 В, норма — больше 2 МОм.', hl: ['part_cp_shell', 'part_cp_meter'], spd: 1, ghost: true },
      { t: 'Проверка IPM', d: 'Модуль IPM проверяют в режиме диода: от шины P и N к каждой фазе — около 0,3–0,5 В в одну сторону и OL в другую. Ноль — пробой транзистора.', hl: ['part_cp_ipm'], spd: 1, ghost: true, cam: camBoard },
      { t: 'Датчики', d: 'Плата следит за током фаз, температурой нагнетания и радиатора. Обрыв датчика — тоже ошибка и остановка, поэтому датчики проверяют по таблице сопротивлений.', hl: ['part_cp_ipm', 'part_cp_screen'], spd: 1, ghost: true }
    ]
  });

  // Сервисный стенд (service)
  const SVS = { model: 'service', zoom: 0.78, flow: true };
  const camJoint = { dir: [-0.2, 0.5, 1.1], zoom: 0.38 };
  const camVac = { dir: [0.45, 0.6, 1.0], zoom: 0.55 };
  const camScale = { dir: [0.4, 0.5, 1.1], zoom: 0.45 };
  const svTick = (ctx) => { const s = ctx.state; set(ctx, { mode: s.mode, leak: !!s.leak, wet: !!s.wet, n2: s.n2 !== false }); };
  const svReadout = (title) => (ctx) => {
    const k = calcOf(ctx);
    if (!k || !k.k) return '';
    const m = ctx.state.mode;
    let extra = '';
    if (m === 0) extra = row('Продувка азотом', k.n2 ? '3 л/мин' : 'нет — окалина!', k.n2 ? OK : BAD) + row('Готовность', k.done ? 'подавать припой' : 'прогрев', k.done ? OK : WARN);
    if (m === 1) extra = row('Выдержка', k.holding ? (k.drop > 0.2 ? 'давление падает' : 'держит') : 'набор', k.holding ? (k.drop > 0.2 ? BAD : OK) : WARN);
    if (m === 2) extra = row('Цель', '< 500 мкм') + row('Тест удержания', k.iso ? (k.mic > 1000 ? 'не держит' : 'держит') : 'насос работает', k.iso ? (k.mic > 1000 ? BAD : OK) : WARN);
    if (m === 3) extra = row('Весы', k.scale + ' г') + row('Статус', k.done ? 'готово' : 'заправка', k.done ? OK : WARN);
    if (m === 4) extra = row('Давление в контуре', f1(k.p) + ' бар') + row('Статус', k.done ? 'контур пуст' : 'откачка', k.done ? OK : WARN);
    return `<div class="l3d-ro-title">${title}</div>${row(k.k, k.v)}${extra}`;
  };
  const HV_BRAZE = Object.assign({}, SVS, {
    title: 'Пайка меди с продувкой азотом',
    init: (ctx) => { Object.assign(ctx.state, { mode: 0, n2: true }); },
    tick: svTick,
    readout: svReadout('Пайка'),
    controls: [{ type: 'toggle', label: 'Продувка азотом', value: true, on: (v, ctx) => { ctx.state.n2 = v; } }],
    steps: [
      { t: 'Подготовка', d: 'Трубу режут труборезом, снимают заусенцы, зачищают. Одну трубу расширяют раструбом: зазор 0,05–0,2 мм, нахлёст не меньше 8 мм.', hl: ['part_sv_joint', 'part_sv_contour'], spd: 1, ghost: true, cam: camJoint },
      { t: 'Азот внутри', d: 'Через контур пускают азот 2–5 л/мин. Выключите продувку: внутри трубы образуется окалина, она забьёт капилляр и фильтр.', hl: ['part_sv_n2', 'part_sv_hoses'], spd: 1, ghost: true },
      { t: 'Нагрев', d: 'Горелкой греют весь стык до вишнёво-красного цвета (≈ 700–750 °C) — следите за экраном и цветом шва.', hl: ['part_sv_torch', 'part_sv_joint'], spd: 1, ghost: true, cam: camJoint },
      { t: 'Припой', d: 'Медь–медь — медно-фосфорный припой (0–5 % серебра) без флюса. Медь–латунь или сталь — серебряный 30–45 % с флюсом. Припой затягивается в зазор сам.', hl: ['part_sv_joint'], spd: 1, ghost: true, cam: camJoint },
      { t: 'Фильтр и безопасность', d: 'Фильтр-осушитель при пайке обматывают мокрой тканью. На R600a паять только после удаления хладагента. Огнетушитель рядом.', hl: ['part_sv_drier', 'part_sv_torch'], spd: 1, ghost: true }
    ]
  });
  const HV_PRESS = Object.assign({}, SVS, {
    title: 'Опрессовка азотом и поиск утечек',
    init: (ctx) => { Object.assign(ctx.state, { mode: 1, leak: false }); },
    tick: svTick,
    readout: svReadout('Опрессовка'),
    controls: [{ type: 'toggle', label: 'Утечка в шве', on: (v, ctx) => { ctx.state.leak = v; } }],
    steps: [
      { t: 'Только азот', d: 'Опрессовка — сухим азотом через редуктор. Кислород с маслом взрывоопасен, воздух несёт влагу.', hl: ['part_sv_n2', 'part_sv_manifold'], spd: 1, ghost: true },
      { t: 'Давление', d: 'Бытовые системы — 10–15 бар, на R410A — до 40 бар по паспорту. Давление набирают ступенями и выдерживают.', hl: ['part_sv_manifold', 'part_sv_screen'], spd: 1, ghost: true },
      { t: 'Выдержка', d: 'Кран закрыт, смотрим на манометр. Включите «Утечку»: давление падает — контур не герметичен.', hl: ['part_sv_screen'], spd: 1, ghost: true },
      { t: 'Мыльная пена', d: 'Пену наносят на соединения: где утечка — растут пузыри. Так же работают электронный течеискатель (по хладагенту) и УФ-краситель с фонарём.', hl: ['part_sv_joint'], spd: 1, ghost: true, cam: camJoint },
      { t: 'Устранение', d: 'Азот стравливают, шов перепаивают с продувкой и повторяют опрессовку. Микротрещины на испарителях из алюминия — специальным припоем или заменой участка.', hl: ['part_sv_joint', 'part_sv_torch'], spd: 1, ghost: true, cam: camJoint }
    ]
  });
  const HV_VACUUM = Object.assign({}, SVS, {
    title: 'Глубокое вакуумирование и тест удержания',
    init: (ctx) => { Object.assign(ctx.state, { mode: 2, leak: false, wet: false }); },
    tick: svTick,
    readout: svReadout('Вакуумирование'),
    controls: [
      { type: 'toggle', label: 'Утечка', on: (v, ctx) => { ctx.state.leak = v; } },
      { type: 'toggle', label: 'Влага в контуре', on: (v, ctx) => { ctx.state.wet = v; } }
    ],
    steps: [
      { t: 'Зачем вакуум', d: 'Вакуум удаляет воздух и влагу. Влага + POE-масло = кислота и лёд в капилляре.', hl: ['part_sv_contour', 'part_sv_pump'], spd: 1, ghost: true },
      { t: 'Насос и вакуумметр', d: 'Двухступенчатый насос, короткие толстые шланги. Вакуум меряют в микронах: манометр коллектора на таких значениях ничего не покажет.', hl: ['part_sv_pump', 'part_sv_hoses'], spd: 1, ghost: true, cam: camVac },
      { t: 'Цель — ниже 500 мкм', d: 'Смотрите на график: давление падает логарифмически. Включите «Влагу»: на 1500–2000 мкм плато — вода кипит в контуре.', hl: ['part_sv_screen'], spd: 1, ghost: true },
      { t: 'Тест удержания', d: 'Насос отсекают и ждут. Держит ниже 500–600 мкм — всё хорошо. Рост и плато — влага (продолжить вакуум). Непрерывный рост — утечка.', hl: ['part_sv_screen', 'part_sv_manifold'], spd: 1, ghost: true },
      { t: 'Масло насоса', d: 'Мутное масло насоса не даёт глубокий вакуум. Его меняют после каждой влажной системы.', hl: ['part_sv_pump'], spd: 1, ghost: true, cam: camVac }
    ]
  });
  const HV_CHARGE = Object.assign({}, SVS, {
    title: 'Заправка по весам и замена фильтра-осушителя',
    init: (ctx) => { Object.assign(ctx.state, { mode: 3 }); },
    tick: svTick,
    readout: svReadout('Заправка'),
    controls: [],
    steps: [
      { t: 'Новый фильтр', d: 'При каждом вскрытии контура фильтр-осушитель меняют. Пробки снимают прямо перед пайкой.', hl: ['part_sv_drier'], spd: 1, ghost: true, cam: camJoint },
      { t: 'Масса с шильдика', d: 'На шильдике указана масса хладагента в граммах. Для R600a ошибка 5 г уже меняет работу холодильника.', hl: ['part_sv_scale', 'part_sv_cylinder'], spd: 1, ghost: true, cam: camScale },
      { t: 'Весы', d: 'Баллон стоит на весах, показание обнуляют. Открывают кран — масса баллона уменьшается ровно на столько, сколько ушло в контур.', hl: ['part_sv_scale'], spd: 1, ghost: true, cam: camScale },
      { t: 'Пар или жидкость', d: 'R134a и R600a можно заправлять паром. Смеси R404A и R407C — только жидкостью, иначе изменится состав.', hl: ['part_sv_cylinder', 'part_sv_hoses'], spd: 1, ghost: true },
      { t: 'Проверка', d: 'После заправки — пуск, замер перегрева и переохлаждения, проверка порта на утечку. Пережатую трубку заваривают.', hl: ['part_sv_manifold', 'part_sv_screen'], spd: 1, ghost: true }
    ]
  });
  const HV_RECOVERY = Object.assign({}, SVS, {
    title: 'Эвакуация и регенерация хладагента',
    init: (ctx) => { Object.assign(ctx.state, { mode: 4 }); },
    tick: svTick,
    readout: svReadout('Эвакуация'),
    controls: [],
    steps: [
      { t: 'Нельзя в атмосферу', d: 'Фреоны разрушают озон или создают парниковый эффект. Перед вскрытием контура хладагент собирают станцией эвакуации.', hl: ['part_sv_recovery'], spd: 1, ghost: true },
      { t: 'Подключение', d: 'Коллектор — к контуру, жёлтый шланг — на вход станции, выход станции — к баллону рекуперации.', hl: ['part_sv_hoses', 'part_sv_manifold'], spd: 1, ghost: true },
      { t: 'Откачка', d: 'Станция сжимает пар и гонит в баллон. Давление в контуре падает до небольшого вакуума.', hl: ['part_sv_recovery', 'part_sv_screen'], spd: 1, ghost: true },
      { t: 'Баллон рекуперации', d: 'Серый с жёлтым верхом. Заполнять не больше 80 % по массе — весы обязательны. Разные хладагенты в один баллон не смешивают.', hl: ['part_sv_recovery'], spd: 1, ghost: true },
      { t: 'Регенерация', d: 'Собранный хладагент сдают на регенерацию или утилизацию. Количество записывают в журнал учёта хладагента.', hl: ['part_sv_screen'], spd: 1, ghost: true }
    ]
  });

  // No Frost (стенд nofrost)
  const NF = { model: 'nofrost', zoom: 0.78, flow: true };
  const camEvapNf = { dir: [0.0, 0.25, 1.2], zoom: 0.5 };
  const camCtrl = { dir: [-0.5, 0.35, 1.1], zoom: 0.4 };
  const nfTick = (ctx) => { const s = ctx.state; set(ctx, { mode: s.mode, fault: s.fault, sp: s.sp, diff: s.diff, interval: s.interval }); };
  const nfReadout = (title) => (ctx) => {
    const k = calcOf(ctx);
    if (!k || k.T === undefined) return '';
    return `<div class="l3d-ro-title">${title}</div>
      ${row('Режим', k.phaseName, k.phase === 'cool' ? OK : WARN)}
      ${row('Камера', f1(k.T) + ' °C')}
      ${row('Испаритель', Math.round(k.evT) + ' °C')}
      ${row('Иней', Math.round(k.frost * 100) + ' %', k.frost > 0.6 ? BAD : (k.frost > 0.35 ? WARN : OK))}
      ${row('Ток ТЭНа', k.heaterA ? k.heaterA + ' А' : '0 А')}
      ${row('До оттайки', k.phase === 'cool' ? Math.round(k.left / 60 * 10) / 10 + ' ч' : '—')}`;
  };
  const defrostBtn = { type: 'buttons', label: 'Оттайка', options: ['Запустить сейчас'], value: -1, on: (v, ctx) => { const h = H(ctx); if (h.defrost) h.defrost(); } };
  const HV_NOFROST = Object.assign({}, NF, {
    title: 'No Frost: таймер оттайки, ТЭН, термостат, термопредохранитель',
    init: (ctx) => { Object.assign(ctx.state, { mode: 'timer', fault: 'none', sp: -18, diff: 3, interval: 4 }); },
    tick: nfTick,
    readout: nfReadout('No Frost · таймер'),
    controls: [
      defrostBtn,
      { type: 'buttons', label: 'Неисправность', options: ['Нет', 'Термопредохранитель', 'Дефрост-термостат', 'Таймер'], value: 0, on: (v, ctx) => { ctx.state.fault = ['none', 'fuse', 'thermo', 'timer'][v]; } }
    ],
    steps: [
      { t: 'Принцип No Frost', d: 'Вентилятор гонит воздух через испаритель за задней панелью. Иней растёт только на испарителе, поэтому его нужно регулярно оттаивать.', hl: ['part_nf_evap', 'part_nf_fan'], spd: 1, ghost: true, cam: camEvapNf },
      { t: 'Таймер оттайки', d: 'Кулачок таймера несколько часов держит компрессор, затем 20–30 минут — ТЭН. Нажмите «Запустить сейчас».', hl: ['part_nf_timer', 'part_nf_wires'], spd: 1, ghost: true, cam: camCtrl },
      { t: 'ТЭН и вода', d: 'ТЭН светится, иней тает, вода стекает в поддон и по дренажу к компрессору. Компрессор и вентилятор в это время стоят.', hl: ['part_nf_heater', 'part_nf_drain'], spd: 1, ghost: true, cam: camEvapNf },
      { t: 'Дефрост-термостат', d: 'Замкнут, пока испаритель холодный. Когда испаритель нагреется до +8…+10 °C, термостат размыкается и ТЭН выключается.', hl: ['part_nf_dthermo'], spd: 1, ghost: true, cam: camEvapNf },
      { t: 'Термопредохранитель', d: 'Одноразовая защита от перегрева (около 72 °C). Выберите «Термопредохранитель»: ТЭН не греет, иней копится оттайка за оттайкой.', hl: ['part_nf_fuse', 'part_nf_heater'], spd: 1, ghost: true },
      { t: 'Диагностика «шубы»', d: 'Шуба на испарителе и тёплая камера — проверяем цепь: таймер → предохранитель → ТЭН → термостат. Термостат проверяют только охлаждённым.', hl: ['part_nf_wires', 'part_nf_screen'], spd: 1, ghost: true }
    ]
  });
  const HV_CTRL = Object.assign({}, NF, {
    title: 'Холодильная камера: контроллер Eliwell / Dixell',
    init: (ctx) => { Object.assign(ctx.state, { mode: 'ctrl', fault: 'none', sp: 2, diff: 2, interval: 6 }); },
    tick: nfTick,
    readout: nfReadout('Контроллер камеры'),
    controls: [
      { type: 'range', label: 'SEt, °C', min: -20, max: 6, value: 2, on: (v, ctx) => { ctx.state.sp = v; } },
      { type: 'range', label: 'Hy (дифференциал), K', min: 1, max: 6, value: 2, on: (v, ctx) => { ctx.state.diff = v; } },
      { type: 'range', label: 'IdF (интервал), ч', min: 2, max: 8, value: 6, on: (v, ctx) => { ctx.state.interval = v; } },
      defrostBtn
    ],
    steps: [
      { t: 'Датчики', d: 'Pb1 — воздух камеры, по нему работает компрессор. Pb2 — на испарителе, по нему завершается оттайка.', hl: ['part_nf_ctrl', 'part_nf_evap'], spd: 1, ghost: true, cam: camCtrl },
      { t: 'SEt и Hy', d: 'Компрессор выключается при SEt и включается при SEt + Hy. Увеличьте Hy — «пила» на графике становится шире, пусков меньше.', hl: ['part_nf_screen', 'part_nf_comp'], spd: 1, ghost: true },
      { t: 'IdF, dEt, MdF', d: 'IdF — интервал между оттайками, dEt — температура испарителя, при которой оттайка заканчивается, MdF — её максимальная длительность.', hl: ['part_nf_ctrl', 'part_nf_heater'], spd: 1, ghost: true, cam: camCtrl },
      { t: 'Оттайка', d: 'Нажмите «Запустить сейчас»: на табло dEF, горит значок оттайки, ТЭН греет. Камера немного теплеет — красные участки на графике.', hl: ['part_nf_heater', 'part_nf_screen'], spd: 1, ghost: true },
      { t: 'Fdt и вентиляторы', d: 'После оттайки — время стекания воды (Fdt), вентиляторы включаются с задержкой, чтобы не разбрызгать капли и не гнать тепло в камеру.', hl: ['part_nf_fan', 'part_nf_drain'], spd: 1, ghost: true },
      { t: 'Аварии', d: 'P1/P2 — обрыв датчиков, HA/LA — высокая и низкая температура камеры. Параметры записывают в паспорт камеры.', hl: ['part_nf_ctrl'], spd: 1, ghost: true, cam: camCtrl }
    ]
  });

  // Сплит / тепловой насос / чиллер (стенд heatpump)
  const HP = { model: 'heatpump', zoom: 0.78, flow: true };
  const camOut = { dir: [0.55, 0.5, 1.0], zoom: 0.5 };
  const camIn = { dir: [-0.4, 0.35, 1.1], zoom: 0.5 };
  const hpTick = (ctx) => { const s = ctx.state; set(ctx, { variant: s.variant, mode: s.mode, amb: s.amb, defrost: !!s.defrost, noflow: !!s.noflow }); };
  const hpReadout = (ctx) => {
    const k = calcOf(ctx);
    if (!k || k.Te === undefined) return '';
    const s = ctx.state;
    return `<div class="l3d-ro-title">${s.variant === 'water' ? 'Воздух–вода' : 'Сплит-система'} · R410A</div>
      ${row('Режим', k.defrost ? 'оттайка' : (k.heat ? 'обогрев' : 'охлаждение'), k.defrost ? WARN : OK)}
      ${row('Улица', s.amb + ' °C')}
      ${row('Tкип / Tконд', `${Math.round(k.Te)} / ${Math.round(k.Tc)} °C`)}
      ${k.water ? row('Вода выход / вход', `${k.wOut} / ${k.wIn} °C`) : row('Иней на наружном', Math.round(k.frost * 100) + ' %', k.frost > 0.6 ? BAD : '')}
      ${row('COP', k.cop ? k.cop.toFixed(1) : '—', k.cop > 2.5 ? OK : WARN)}
      ${k.alarm ? row('Авария', k.alarm, BAD) : ''}`;
  };
  const HV_SPLIT = Object.assign({}, HP, {
    title: 'Сплит-системы, VRF и расчёт трасс',
    init: (ctx) => { Object.assign(ctx.state, { variant: 'split', mode: 'cool', amb: 30 }); },
    tick: hpTick,
    readout: hpReadout,
    controls: [
      { type: 'buttons', label: 'Режим', options: ['Охлаждение', 'Обогрев'], value: 0, on: (v, ctx) => { ctx.state.mode = v ? 'heat' : 'cool'; } },
      { type: 'range', label: 'Улица, °C', min: -15, max: 35, value: 30, on: (v, ctx) => { ctx.state.amb = v; } }
    ],
    steps: [
      { t: 'Наружный блок', d: 'Компрессор, теплообменник, вентилятор, 4-ходовой клапан и сервисные вентили. Включите «Рентген», чтобы заглянуть внутрь.', hl: ['part_hp_comp', 'part_hp_ocoil', 'part_hp_4way'], spd: 1, ghost: true, xray: true, cam: camOut },
      { t: 'Внутренний блок', d: 'Испаритель и тангенциальный вентилятор. Голубые точки — охлаждённый воздух в комнату.', hl: ['part_hp_icoil', 'part_hp_ifan'], spd: 1, ghost: true, xray: true, cam: camIn },
      { t: 'Трасса', d: 'Тонкая труба — жидкость, толстая — газ. Обе в изоляции. На каждые метры сверх 5–7 м — дозаправка по паспорту (например, 20 г/м).', hl: ['part_hp_lines', 'part_hp_valves'], spd: 1, ghost: true },
      { t: 'Монтаж', d: 'Трассу и внутренний блок опрессовывают азотом, вакуумируют через порт газового вентиля и только потом открывают вентили наружного блока.', hl: ['part_hp_valves', 'part_hp_lines'], spd: 1, ghost: true, cam: camOut },
      { t: 'Режимы', d: 'Переключите «Обогрев»: потоки меняют направление, внутренний блок становится конденсатором и дует тёплым воздухом.', hl: ['part_hp_4way', 'part_hp_icoil'], spd: 1, ghost: true, xray: true },
      { t: 'VRF/VRV', d: 'Мультизональные системы: один наружный блок и десятки внутренних на одной трассе с рефнетами. В каждом внутреннем блоке — свой ЭРВ.', hl: ['part_hp_case', 'part_hp_indoor'], spd: 1, ghost: true }
    ]
  });
  const HV_CHILLER = Object.assign({}, HP, {
    title: 'Чиллеры и фанкойлы: гидравлика и защита от замерзания',
    init: (ctx) => { Object.assign(ctx.state, { variant: 'water', mode: 'cool', amb: 30, noflow: false }); },
    tick: hpTick,
    readout: hpReadout,
    controls: [{ type: 'toggle', label: 'Засор фильтра воды', on: (v, ctx) => { ctx.state.noflow = v; } }],
    steps: [
      { t: 'Чиллер', d: 'Холодильная машина охлаждает не воздух, а воду или гликоль — обычно 7 °C на выходе и 12 °C на возврате.', hl: ['part_hp_case', 'part_hp_hydro'], spd: 1, ghost: true },
      { t: 'Пластинчатый теплообменник', d: 'Хладагент кипит с одной стороны пластин, вода течёт с другой. Компактно, но очень чувствительно к замерзанию.', hl: ['part_hp_hydro'], spd: 1, ghost: true, cam: camIn },
      { t: 'Насос и бак', d: 'Насос гонит воду к фанкойлам, расширительный бак держит давление. В контуре — фильтр и реле протока.', hl: ['part_hp_hydro'], spd: 1, ghost: true, cam: camIn },
      { t: 'Нет протока', d: 'Включите «Засор фильтра»: вода стоит, температура кипения уходит ниже нуля — автоматика останавливает компрессор, иначе лёд разорвёт пластины.', hl: ['part_hp_hydro'], spd: 1, ghost: true, cam: camIn },
      { t: 'Гликоль', d: 'Для работы на улице зимой в контур заливают раствор гликоля 30–40 %. Концентрацию проверяют рефрактометром.', hl: ['part_hp_hydro', 'part_hp_case'], spd: 1, ghost: true }
    ]
  });
  const HV_HEATPUMP = Object.assign({}, HP, {
    title: 'Тепловой насос воздух–вода и четырёхходовой клапан',
    init: (ctx) => { Object.assign(ctx.state, { variant: 'water', mode: 'heat', amb: 0, defrost: false }); },
    tick: hpTick,
    readout: hpReadout,
    controls: [
      { type: 'range', label: 'Улица, °C', min: -15, max: 15, value: 0, on: (v, ctx) => { ctx.state.amb = v; } },
      { type: 'toggle', label: 'Оттайка', on: (v, ctx) => { ctx.state.defrost = v; } }
    ],
    steps: [
      { t: 'Тепло с улицы', d: 'В обогреве наружный теплообменник — испаритель: хладагент кипит при температуре ниже уличной и забирает тепло даже из морозного воздуха.', hl: ['part_hp_ocoil', 'part_hp_case'], spd: 1, ghost: true, xray: true, cam: camOut },
      { t: 'Четырёхходовой клапан', d: 'Катушка под напряжением, золотник (красный) сдвинут: горячий газ идёт в пластинчатый теплообменник и греет воду до 35–45 °C.', hl: ['part_hp_4way'], spd: 1, ghost: true, xray: true, cam: camOut },
      { t: 'Иней', d: 'Около 0 °C на наружном теплообменнике нарастает иней — он белеет, COP падает. Опустите температуру улицы и посмотрите на COP.', hl: ['part_hp_ocoil'], spd: 1, ghost: true, xray: true, cam: camOut },
      { t: 'Оттайка', d: 'Включите «Оттайку»: клапан переключается в охлаждение, вентилятор стоит, горячий газ идёт в наружный теплообменник и растапливает лёд.', hl: ['part_hp_4way', 'part_hp_fan'], spd: 1, ghost: true, xray: true, cam: camOut },
      { t: 'COP и мороз', d: 'Чем холоднее на улице, тем ниже COP. При −15 °C тепловой насос всё равно выгоднее электрокотла, но нужен расчёт мощности и резервный нагреватель.', hl: ['part_hp_hydro', 'part_hp_comp'], spd: 1, ghost: true }
    ]
  });

  SCENES.hvac = {
    1: HV_CYCLE, 2: HV_REFRIG, 3: HV_GAUGES, 4: HV_MOTOR, 5: HV_BRAZE,
    6: HV_PRESS, 7: HV_VACUUM, 8: HV_CHARGE, 9: HV_NOFROST, 10: HV_SHOWCASE,
    11: HV_INVERTER, 12: HV_COMMISSION, 13: HV_SPLIT, 14: HV_IPM, 15: HV_EEV,
    16: HV_CHILLER, 17: HV_HEATPUMP, 18: HV_CTRL, 19: HV_RECOVERY, 20: HV_COP
  };

  // ───────────────────────── IT · Web Design ─────────────────────────
  // Стенды js/studio3d-web.js. Состояние сцены уходит в стенд только при изменении:
  // перестраивать геометрию блока на каждом кадре не нужно.
  const webTick = (ctx) => { const k = JSON.stringify(ctx.state); if (k !== ctx._wk) { ctx._wk = k; set(ctx, Object.assign({}, ctx.state)); } };
  const webInit = (o) => (ctx) => { Object.assign(ctx.state, JSON.parse(JSON.stringify(o))); ctx._wk = ''; };
  const WB = { model: 'web_box', zoom: 0.8, flow: true, noGlow: true, ghostOp: 0.6, tick: webTick, cam: { dir: [0, 0.14, 1.25], focus: 'main', zoom: 1.08 } };
  const WF = { model: 'web_flex', zoom: 0.82, flow: true, noGlow: true, ghostOp: 0.6, tick: webTick, cam: { dir: [0, 0.14, 1.25], focus: 'main', zoom: 1.08 } };
  const WE = { model: 'web_export', zoom: 0.82, flow: true, noGlow: true, ghostOp: 0.6, tick: webTick, cam: { dir: [0.12, 0.25, 1.2], focus: 'main', zoom: 0.95 } };
  const kbTxt = (kb) => (kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : Math.round(kb) + ' KB');
  const seg = (label, opts, keys, prop, value) => ({ type: 'buttons', label, options: opts, value: value || 0, on: (v, ctx) => { ctx.state[prop] = keys[v]; } });
  const rng = (label, min, max, value, prop) => ({ type: 'range', label, min, max, value, on: (v, ctx) => { ctx.state[prop] = v; } });
  const tog = (label, value, prop) => ({ type: 'toggle', label, value, on: (v, ctx) => { ctx.state[prop] = v; } });
  const exRo = (title) => (ctx) => {
    const k = calcOf(ctx);
    if (!k || !k.px) return '';
    const s = ctx.state;
    if (s.mode === 'print') {
      return `<div class="l3d-ro-title">${title}</div>
        ${row('Пикселей', `${k.px[0]} × ${k.px[1]}`)}
        ${row('Разрешение', `${s.ppi} dpi`, s.ppi >= 300 ? OK : BAD)}
        ${row('Вылеты', s.bleed ? `${s.bleed} мм` : 'нет', s.bleed >= 3 ? OK : BAD)}
        ${row('Цвет', s.color === 'cmyk' ? 'CMYK' : 'RGB', s.color === 'cmyk' ? OK : BAD)}`;
    }
    return `<div class="l3d-ro-title">${title}</div>
      ${row('Формат', String(s.fmt).toUpperCase())}
      ${row('Пикселей', `${k.px[0]} × ${k.px[1]}`)}
      ${row('Вес файла', kbTxt(k.kb), k.kb > 400 ? BAD : (k.kb > 150 ? WARN : OK))}
      ${row('Загрузка 4G', k.sec.toFixed(2) + ' с', k.sec > 0.5 ? BAD : OK)}
      ${k.alphaBug ? row('Прозрачность', 'потеряна', BAD) : ''}`;
  };
  const boxRo = (title) => (ctx) => {
    const k = calcOf(ctx);
    if (!k) return '';
    const s = ctx.state;
    if (s.anim) return `<div class="l3d-ro-title">${title}</div>${row('Свойство', s.gpu ? 'transform' : 'left', s.gpu ? OK : BAD)}${row('Кадров в секунду', String(Math.round(k.fps)), k.fps < 50 ? BAD : OK)}${row('Пересчёт макета', s.gpu ? 'нет' : 'каждый кадр', s.gpu ? OK : BAD)}`;
    return `<div class="l3d-ro-title">${title}</div>
      ${row('Полный размер', `${Math.round(k.outerW)} × ${Math.round(k.outerH)} px`)}
      ${row('Под текст', `${Math.round(k.contentW)} px`)}
      ${row('box-sizing', s.sizing === 'border' ? 'border-box' : 'content-box', s.sizing === 'border' ? OK : '')}
      ${s.clicks ? row('Кликов', String(s.clicks), '#67e8f9') : ''}`;
  };
  const LOADT = { pending: 'ожидание', ok: '200 OK', error: 'ошибка' };
  const flexRo = (title) => (ctx) => {
    const k = calcOf(ctx);
    if (!k) return '';
    const s = ctx.state;
    return `<div class="l3d-ro-title">${title}</div>
      ${row('Ширина экрана', `${Math.round(s.width)} px`)}
      ${row('Раскладка', s.mode === 'grid' ? `grid · ${k.mobile ? 1 : s.cols} кол.` : `flex · ${k.dir || s.dir}`)}
      ${row('Элементов видно', String(k.shown))}
      ${row('Переполнение', k.overflow ? 'да' : 'нет', k.overflow ? BAD : OK)}
      ${s.load && s.load !== 'ok' ? row('Запрос', LOADT[k.load] || '—', k.load === 'error' ? BAD : (k.load === 'ok' ? OK : WARN)) : ''}`;
  };
  const wcFront = { dir: [0, 0.14, 1.25], focus: 'main', zoom: 1.08 };
  const wcSide = { dir: [0.85, 0.35, 0.95], focus: 'main', zoom: 1.2 };
  const wcScreen = { dir: [-0.3, 0.15, 1.2], focus: 'screen', zoom: 1.12 };
  const wcZoom = { dir: [0.1, 0.1, 1.2], focus: 'zoom', zoom: 1.25 };
  const BOXD = { w: 200, h: 56, pad: 16, mar: 24, bor: 2, rad: 12, sizing: 'content', grid: false, state: 'default', label: 'Купить', clicks: 0, anim: false, gpu: true, xss: null };
  const FLEXD = { preset: 'header', dir: 'row', justify: 'space-between', align: 'center', gap: 16, wrap: false, width: 960, pad: 16, mode: 'flex', cols: 3, mq: false, hug: false, filter: 'all', load: 'ok' };
  const EXD = { fmt: 'png', q: 80, scale: 1, w: 1200, h: 600, ppi: 72, transparent: false, mode: 'screen', mm: [210, 99], bleed: 0, color: 'rgb', zoom: 4 };
  const FMT = ['PNG', 'JPG', 'WebP'];
  const FMTK = ['png', 'jpg', 'webp'];
  const JUST = ['start', 'center', 'space-between', 'end'];

  const IT_PS = Object.assign({}, WE, {
    title: 'Photoshop: экспорт баннера для сайта',
    init: webInit(EXD),
    readout: exRo('Export As · banner'),
    controls: [seg('Формат', FMT, FMTK, 'fmt'), rng('Качество, %', 40, 100, 80, 'q'), seg('Плотность', ['1×', '2×'], [1, 2], 'scale')],
    steps: [
      { t: 'Артборд 1200 × 600 px', d: 'Баннер для сайта меряют в пикселях, а не в сантиметрах. Документ создают в RGB: экран светит цветом, а не печатает краской.', hl: ['part_ex_art'], ghost: true, cam: wcFront },
      { t: '72 ppi — не главное', d: 'Для экрана важно число пикселей. 1200 × 600 px при 72 и при 300 ppi на сайте выглядят одинаково. Плотность важна только для печати.', hl: ['part_ex_screen'], ghost: true, cam: wcScreen },
      { t: 'PNG: без потерь, но тяжёлый', d: 'PNG хранит каждый пиксель точно. Для фотографического баннера это сотни килобайт. Посмотрите на брусок файла — он красный.', hl: ['part_ex_file'], ghost: true, set: { fmt: 'png', scale: 1 } },
      { t: 'WebP: в разы легче', d: 'WebP с качеством 75–80 % на глаз почти не отличить, а весит он в 5–10 раз меньше. Страница открывается быстрее, особенно с телефона.', hl: ['part_ex_file', 'part_ex_screen'], ghost: true, set: { fmt: 'webp', q: 80 } },
      { t: 'Retina: экспорт 2×', d: 'На экранах высокой плотности картинка 1× выглядит мыльной. Экспортируют 2400 × 1200 px и показывают в блоке 1200 px. Вес вырастет — поэтому лучше WebP.', hl: ['part_ex_zoom', 'part_ex_file'], ghost: true, set: { fmt: 'webp', scale: 2 } },
      { t: 'Проверка перед сдачей', d: 'Баннер для сайта: RGB, нужный размер в пикселях, WebP или PNG, вес до 150–200 KB. Меняйте формат и качество — следите за весом и временем загрузки.', hl: ['part_ex_art', 'part_ex_file', 'part_ex_screen'] }
    ]
  });
  const IT_SVG = Object.assign({}, WE, {
    title: 'Illustrator: векторная иконка и экспорт в SVG',
    init: webInit(Object.assign({}, EXD, { fmt: 'svg', zoom: 6, transparent: true, w: 256, h: 256 })),
    readout: exRo('Экспорт иконки'),
    controls: [seg('Формат', ['SVG', 'PNG', 'JPG'], ['svg', 'png', 'jpg'], 'fmt'), rng('Увеличение', 1, 10, 6, 'zoom')],
    steps: [
      { t: 'Вектор — это формулы', d: 'Иконка в Illustrator состоит из кривых Безье: опорных точек и направляющих. Файл хранит формулы, а не пиксели, поэтому SVG весит несколько килобайт.', hl: ['part_ex_art'], ghost: true, cam: wcFront, set: { fmt: 'svg' } },
      { t: 'Лупа: SVG при увеличении', d: 'Увеличьте логотип: края остаются гладкими при любом масштабе. Одна и та же иконка подходит и для кнопки 24 px, и для вывески.', hl: ['part_ex_zoom'], ghost: true, cam: wcZoom, set: { fmt: 'svg' } },
      { t: 'Растр рассыпается на пиксели', d: 'Переключите на PNG: при увеличении появляются «лесенки». Растровую иконку пришлось бы экспортировать отдельно под каждый размер.', hl: ['part_ex_zoom'], ghost: true, cam: wcZoom, set: { fmt: 'png' } },
      { t: 'Прозрачный фон', d: 'Иконка лежит на любом фоне сайта, поэтому фон прозрачный. JPG прозрачность не хранит — вокруг иконки появится белый прямоугольник.', hl: ['part_ex_art', 'part_ex_screen'], ghost: true, set: { fmt: 'jpg' } },
      { t: 'Экспорт SVG', d: 'File → Export → Export As → SVG. Текст переводят в кривые (Create Outlines), лишние группы удаляют. Готовую иконку вставляют тегом <img> или прямо кодом <svg>.', hl: ['part_ex_file', 'part_ex_screen'], set: { fmt: 'svg' } }
    ]
  });
  const IT_FRAME = Object.assign({}, WB, {
    title: 'Figma: фрейм и сетка отступов 8 px',
    init: webInit(Object.assign({}, BOXD, { grid: true, pad: 16, mar: 24, h: 48 })),
    readout: boxRo('Frame · кнопка'),
    controls: [tog('Сетка 8 px', true, 'grid'), rng('padding', 0, 40, 16, 'pad'), rng('margin', 0, 48, 24, 'mar')],
    steps: [
      { t: 'Фрейм — холст экрана', d: 'Frame (клавиша F) задаёт размер экрана: например, Desktop 1440 или iPhone 390 px. Внутри фрейма лежат все блоки макета.', hl: ['part_wb_page'], ghost: true, cam: wcFront },
      { t: 'Сетка 8 px', d: 'Все отступы и размеры кратны 8: 8, 16, 24, 32. Глаз видит ровный ритм, а разработчик легко переносит размеры в CSS.', hl: ['part_wb_page', 'part_wb_margin'], ghost: true },
      { t: 'Внутренний отступ 16', d: 'Отступ от текста до края кнопки — 16 px. Поставьте 13 — экран покажет, что отступы не кратны 8 и кнопка выпала из ритма.', hl: ['part_wb_padding'], ghost: true, cam: wcSide, ex: 1 },
      { t: 'Расстояние до соседей 24', d: 'Внешний отступ отделяет кнопку от других блоков. Связанные элементы ставят ближе (8–16), разные группы — дальше (24–48).', hl: ['part_wb_margin'], ghost: true, ex: 1, cam: wcSide },
      { t: 'Размеры на экране', d: 'Справа — те же размеры в CSS. Так дизайнер и верстальщик говорят на одном языке.', hl: ['part_wb_screen'], cam: wcScreen }
    ]
  });
  const IT_AUTO = Object.assign({}, WF, {
    title: 'Figma Auto Layout: кнопка по содержимому',
    init: webInit(Object.assign({}, FLEXD, { preset: 'auto', width: 420, justify: 'start', gap: 8, pad: 16, hug: true })),
    readout: flexRo('Auto Layout'),
    controls: [rng('Gap', 0, 32, 8, 'gap'), rng('Padding', 0, 32, 16, 'pad'), tog('Hug contents', true, 'hug'), seg('Направление', ['→', '↓'], ['row', 'column'], 'dir')],
    steps: [
      { t: 'Shift + A', d: 'Выделите иконку и текст и нажмите Shift + A. Figma превращает их в Auto Layout — это тот же Flexbox: элементы встают в ряд с одинаковым промежутком.', hl: ['part_wf_items', 'part_wf_container'], cam: wcFront },
      { t: 'Gap — промежуток', d: 'Расстояние между иконкой и текстом задаётся одним числом. Меняйте Gap: элементы раздвигаются, а кнопка растёт сама.', hl: ['part_wf_items'] },
      { t: 'Padding — поля', d: 'Отступ от содержимого до края кнопки. В Auto Layout его задают один раз, а не двигают слои вручную.', hl: ['part_wf_container'] },
      { t: 'Hug contents', d: 'Кнопка обнимает содержимое: поменяли текст — ширина пересчиталась. Выключите Hug — кнопка станет фиксированной ширины (Fixed).', hl: ['part_wf_container', 'part_wf_screen'] },
      { t: 'Направление', d: 'Стрелка показывает ось. Горизонтальная — для кнопок и меню, вертикальная — для карточек и списков. В CSS это flex-direction.', hl: ['part_wf_container'], cam: wcScreen }
    ]
  });
  const STATE_T = { default: 'Default', hover: 'Hover', pressed: 'Pressed', disabled: 'Disabled' };
  const IT_COMP = Object.assign({}, WB, {
    title: 'Figma Components: состояния кнопки',
    init: webInit(Object.assign({}, BOXD, { h: 48 })),
    readout: (ctx) => `<div class="l3d-ro-title">Вариант компонента</div>${row('State', STATE_T[ctx.state.state])}${row('Размер', 'у всех одинаковый', OK)}`,
    controls: [seg('State', ['Default', 'Hover', 'Pressed', 'Disabled'], ['default', 'hover', 'pressed', 'disabled'], 'state')],
    steps: [
      { t: 'Мастер-компонент', d: 'Кнопку создают один раз (Ctrl + Alt + K). Все копии на макете связаны с мастером: поменяли цвет мастера — поменялись все кнопки.', hl: ['part_wb_content', 'part_wb_padding'], ghost: true, cam: wcFront, set: { state: 'default' } },
      { t: 'Вариант Default', d: 'Обычное состояние: фирменный цвет, белый текст, хороший контраст.', hl: ['part_wb_content'], ghost: true, set: { state: 'default' } },
      { t: 'Вариант Hover', d: 'Курсор над кнопкой: цвет светлее, кнопка чуть приподнимается. Пользователь видит, что на неё можно нажать.', hl: ['part_wb_content'], ghost: true, cam: wcSide, set: { state: 'hover' } },
      { t: 'Pressed и Disabled', d: 'Нажатие — темнее и чуть меньше. Disabled — серый: действие сейчас недоступно. Размер у всех вариантов одинаковый, чтобы макет не прыгал.', hl: ['part_wb_content'], ghost: true, set: { state: 'pressed' } },
      { t: 'Свойство State', d: 'Варианты собирают в один набор (Combine as variants) со свойством State. Переключайте его кнопками ниже — так же, как в панели свойств Figma.', hl: ['part_wb_content', 'part_wb_screen'] }
    ]
  });
  const IT_HTML = Object.assign({}, WF, {
    title: 'HTML: заголовок, абзац, картинка, кнопка',
    init: webInit(Object.assign({}, FLEXD, { preset: 'html', dir: 'column', align: 'start', width: 600, gap: 16, pad: 24 })),
    readout: flexRo('Документ'),
    controls: [rng('Ширина окна', 360, 900, 600, 'width')],
    steps: [
      { t: 'Блоки идут сверху вниз', d: 'Обычный поток документа: каждый блочный тег начинается с новой строки. Порядок на экране — это порядок тегов в коде.', hl: ['part_wf_container'], cam: wcFront },
      { t: '<h1> — главный заголовок', d: 'Один h1 на страницу. По нему поисковик и экранный диктор понимают, о чём страница. Подзаголовки — h2, h3 по порядку.', hl: ['part_wf_items'] },
      { t: '<p> и <img>', d: 'Абзац текста — p. Картинка — img с атрибутами src и alt. Alt описывает картинку для незрячих и показывается, если файл не загрузился.', hl: ['part_wf_items'] },
      { t: '<button>', d: 'Кнопку делают тегом button, а не div: её можно нажать с клавиатуры (Tab, Enter), и диктор говорит «кнопка».', hl: ['part_wf_items'] },
      { t: 'Каркас страницы', d: 'Всё видимое лежит внутри <body>. Выше — <head> с title и meta charset="UTF-8". Меняйте ширину окна: блоки подстраиваются сами — это поток.', hl: ['part_wf_screen', 'part_wf_container'], cam: wcScreen }
    ]
  });
  const IT_CSS = Object.assign({}, WB, {
    title: 'CSS: отступы, рамка и скругление',
    init: webInit(BOXD),
    readout: boxRo('Блочная модель'),
    controls: [rng('padding', 0, 40, 16, 'pad'), rng('border', 0, 12, 2, 'bor'), rng('margin', 0, 48, 24, 'mar'), rng('border-radius', 0, 40, 12, 'rad'), seg('box-sizing', ['content', 'border'], ['content', 'border'], 'sizing')],
    steps: [
      { t: 'Четыре слоя блока', d: 'Каждый элемент — коробка: содержимое, внутренний отступ (padding), рамка (border) и внешний отступ (margin). Слои разведены, чтобы был виден каждый.', hl: ['part_wb_content', 'part_wb_padding', 'part_wb_border', 'part_wb_margin'], ex: 1, cam: wcSide },
      { t: 'padding — воздух внутри', d: 'Зелёный слой. Фон кнопки заливает и его. Увеличьте padding: кнопка растёт, текст не прилипает к краю.', hl: ['part_wb_padding'], ghost: true, ex: 1, cam: wcSide },
      { t: 'border и border-radius', d: 'Рамку задают толщиной, стилем и цветом. border-radius скругляет углы всех слоёв сразу. Кнопки обычно скругляют на 8–12 px.', hl: ['part_wb_border'], ghost: true, ex: 1, cam: wcSide },
      { t: 'margin — расстояние до соседей', d: 'Оранжевый прозрачный слой. Фон на него не заходит. Вертикальные margin соседних блоков схлопываются — остаётся больший.', hl: ['part_wb_margin'], ghost: true, ex: 1, cam: wcSide },
      { t: 'Сколько займёт блок?', d: 'При content-box ширина = width + padding + border. Переключите на border-box — width станет полной шириной. Почти все сайты включают border-box для всех элементов.', hl: ['part_wb_screen'], cam: wcScreen }
    ]
  });
  const IT_FLEX = Object.assign({}, WF, {
    title: 'Flexbox: логотип и меню в шапке',
    init: webInit(FLEXD),
    readout: flexRo('header'),
    controls: [seg('justify-content', ['start', 'center', 'between', 'end'], JUST, 'justify', 2), seg('align-items', ['start', 'center', 'end'], ['start', 'center', 'end'], 'align', 1), rng('gap', 0, 48, 16, 'gap')],
    steps: [
      { t: 'display: flex', d: 'Контейнер шапки ставит детей в ряд. Красная стрелка — главная ось. Без flex логотип и пункты меню встали бы столбиком.', hl: ['part_wf_container'], cam: wcFront },
      { t: 'justify-content', d: 'Распределение вдоль оси. space-between прижимает логотип влево, кнопку «Войти» вправо, а остальное место делит между пунктами меню.', hl: ['part_wf_items'], set: { justify: 'space-between' } },
      { t: 'align-items: center', d: 'Выравнивание поперёк оси. Логотип выше пунктов меню, но благодаря center все стоят по одной средней линии.', hl: ['part_wf_items'], set: { align: 'center' } },
      { t: 'gap вместо margin', d: 'Промежуток между элементами задаётся одним свойством. Не нужно ставить margin каждому пункту и убирать его у последнего.', hl: ['part_wf_items'] },
      { t: 'Пробуйте сами', d: 'Переключайте justify-content и align-items: раскладка и код на экране меняются вместе.', hl: ['part_wf_screen', 'part_wf_container'], cam: wcScreen }
    ]
  });
  const IT_JS = Object.assign({}, WB, {
    title: 'JavaScript: клик по кнопке',
    init: webInit(Object.assign({}, BOXD, { label: 'Нажми' })),
    readout: boxRo('addEventListener'),
    controls: [{ type: 'toggle', label: 'Кликнуть по кнопке', value: false, on: (v, ctx) => { ctx.state.clicks = (ctx.state.clicks || 0) + 1; ctx.state.press = 0.25; } }],
    steps: [
      { t: 'Найти элемент', d: 'const btn = document.querySelector(".btn"). JavaScript находит кнопку на странице по селектору — как в CSS.', hl: ['part_wb_content'], ghost: true, cam: wcFront },
      { t: 'Подписаться на событие', d: 'btn.addEventListener("click", () => { … }). Браузер запомнит функцию и вызовет её при каждом клике.', hl: ['part_wb_content', 'part_wb_screen'], ghost: true },
      { t: 'Изменить страницу', d: 'Внутри обработчика меняют текст (textContent), класс (classList.toggle) или стиль. Нажмите кнопку ниже — счётчик кликов растёт прямо на кнопке.', hl: ['part_wb_content'], ghost: true, cam: wcSide },
      { t: 'Не onclick в HTML', d: 'Атрибут onclick смешивает разметку и логику, и такой обработчик у элемента может быть только один. addEventListener позволяет повесить несколько и держать их в отдельном файле script.js.', hl: ['part_wb_screen'], cam: wcScreen }
    ]
  });
  const IT_CARD = Object.assign({}, WF, {
    title: 'Карточка продукта по макету',
    init: webInit(Object.assign({}, FLEXD, { preset: 'card', dir: 'column', align: 'stretch', width: 340, gap: 12, pad: 20 })),
    readout: flexRo('.card'),
    controls: [rng('gap', 0, 32, 12, 'gap'), rng('padding', 0, 40, 20, 'pad'), seg('align-items', ['stretch', 'start', 'center'], ['stretch', 'start', 'center'], 'align')],
    steps: [
      { t: 'Разбор макета', d: 'Карточка — вертикальный Auto Layout в Figma, а значит flex-direction: column в CSS. Сверху вниз: фото, название, цена, кнопка.', hl: ['part_wf_container'], cam: wcFront },
      { t: 'Отступы из макета', d: 'Padding и gap берут из панели Figma (Dev Mode), а не на глаз: на 4 px больше — и карточка уже не похожа на макет.', hl: ['part_wf_items'] },
      { t: 'Кнопка на всю ширину', d: 'align-items: stretch растягивает детей на ширину карточки. Переключите на start — элементы сожмутся до содержимого.', hl: ['part_wf_items'] },
      { t: 'Сверка с макетом', d: 'Положите скриншот вёрстки поверх макета с прозрачностью 50 %. Расхождения в отступах и размерах шрифта сразу видны.', hl: ['part_wf_screen', 'part_wf_container'], cam: wcScreen }
    ]
  });
  const IT_MQ = Object.assign({}, WF, {
    title: 'Адаптив: медиазапрос и мобильное меню',
    init: webInit(Object.assign({}, FLEXD, { mq: true, width: 960 })),
    readout: flexRo('@media'),
    controls: [rng('Ширина экрана', 320, 1200, 960, 'width'), tog('Медиазапрос', true, 'mq'), tog('flex-wrap', false, 'wrap')],
    steps: [
      { t: 'Десктоп 960 px', d: 'Логотип, три пункта меню и кнопка помещаются в одну строку.', hl: ['part_wf_container'], cam: wcFront, set: { width: 960, mq: true } },
      { t: 'Без медиазапроса', d: 'Экран 420 px, медиазапрос выключен: элементы сжимаются, текст не помещается, контейнер краснеет.', hl: ['part_wf_items'], set: { width: 420, mq: false } },
      { t: '@media (max-width: 640px)', d: 'На узком экране меню прячется под кнопку-бургер, а шапка встаёт столбиком. Правило срабатывает только на маленьких экранах.', hl: ['part_wf_items', 'part_wf_container'], set: { width: 420, mq: true } },
      { t: 'Mobile-First', d: 'Сначала пишут стили для телефона, а для широких экранов добавляют @media (min-width: …). Телефон не получает лишних правил.', hl: ['part_wf_screen'], cam: wcScreen },
      { t: 'Проверьте сами', d: 'Двигайте ширину от 320 до 1200 px. Обычно проверяют 360, 768 и 1280 px — телефон, планшет и ноутбук.', hl: ['part_wf_container'], set: { width: 960 } }
    ]
  });
  const IT_LAND = Object.assign({}, WF, {
    title: 'Многосекционный лендинг',
    init: webInit(Object.assign({}, FLEXD, { preset: 'landing', dir: 'column', align: 'stretch', width: 960, gap: 0, pad: 0 })),
    readout: flexRo('index.html'),
    controls: [rng('Ширина', 360, 1200, 960, 'width'), rng('Отступ между секциями', 0, 48, 0, 'gap')],
    steps: [
      { t: 'Каркас секций', d: '<header>, <main> с секциями hero и features, <footer>. Семантические теги помогают поиску и экранному диктору.', hl: ['part_wf_container'], cam: wcFront },
      { t: 'Hero — первый экран', d: 'Заголовок, одна фраза о пользе и одна главная кнопка. Пользователь за 3 секунды понимает, что ему предлагают.', hl: ['part_wf_items'] },
      { t: 'Ритм секций', d: 'Секции разделяют одинаковыми отступами — на сайте это 64 или 96 px. Двигайте ползунок: страница начинает «дышать».', hl: ['part_wf_items'], set: { gap: 24 } },
      { t: 'Публикация на GitHub Pages', d: 'git add, commit, push — и в настройках репозитория Pages → ветка main. Через минуту сайт открывается по ссылке username.github.io/проект.', hl: ['part_wf_screen'], cam: wcScreen }
    ]
  });
  const IT_GRID = Object.assign({}, WF, {
    title: 'CSS Grid: адаптивная сетка карточек',
    init: webInit(Object.assign({}, FLEXD, { preset: 'cards', mode: 'grid', cols: 3, width: 960, gap: 16, pad: 16, mq: true })),
    readout: flexRo('.cards'),
    controls: [seg('Колонок', ['1', '2', '3', '4'], [1, 2, 3, 4], 'cols', 2), rng('gap', 0, 40, 16, 'gap'), rng('Ширина', 320, 1200, 960, 'width')],
    steps: [
      { t: 'Двумерная сетка', d: 'Flexbox раскладывает по одной оси, Grid — сразу по строкам и колонкам. Карточки встают ровными рядами одной ширины.', hl: ['part_wf_items'], cam: wcFront },
      { t: 'repeat(3, 1fr)', d: '1fr — одна доля свободного места. Три колонки по 1fr делят ширину поровну. Меняйте число колонок.', hl: ['part_wf_container', 'part_wf_screen'] },
      { t: 'gap', d: 'Одинаковый промежуток между рядами и колонками. По краям его нет — не нужно убирать лишний margin.', hl: ['part_wf_items'] },
      { t: 'Адаптив', d: 'repeat(auto-fit, minmax(240px, 1fr)) сам решает, сколько колонок поместится. Здесь на узком экране сетка уходит в одну колонку.', hl: ['part_wf_container'], set: { width: 420 } },
      { t: 'grid-template-areas', d: 'Области сетки можно назвать: "header header" "sidebar main". Раскладка читается прямо в CSS, как схема.', hl: ['part_wf_screen'], cam: wcScreen, set: { width: 960 } }
    ]
  });
  const IT_ANIM = Object.assign({}, WB, {
    title: 'CSS-анимации: transform и GPU',
    init: webInit(Object.assign({}, BOXD, { anim: true, gpu: true })),
    readout: boxRo('Производительность'),
    controls: [seg('Анимировать', ['transform', 'left'], [true, false], 'gpu'), tog('Анимация', true, 'anim')],
    steps: [
      { t: '@keyframes', d: 'Анимация описывает ключевые кадры: from и to или проценты. Промежуточные кадры браузер рисует сам.', hl: ['part_wb_content'], ghost: true, cam: wcFront, set: { anim: true, gpu: true } },
      { t: 'transform — на видеокарте', d: 'Кнопка выносится в отдельный слой и двигается на GPU. Макет страницы не пересчитывается — стабильные 60 FPS.', hl: ['part_wb_content', 'part_wb_screen'], ghost: true, cam: wcSide, set: { gpu: true } },
      { t: 'left — пересчёт каждый кадр', d: 'Свойство left меняет геометрию: браузер каждый кадр заново считает макет (Layout) и перерисовывает (Paint). Страница мигает фиолетовым — так выглядит пересчёт, кадры падают.', hl: ['part_wb_page', 'part_wb_screen'], ghost: true, set: { gpu: false } },
      { t: 'transition', d: 'Для hover хватает transition: transform .2s ease. Анимируют только transform и opacity — их браузер обрабатывает дёшево.', hl: ['part_wb_content'], set: { gpu: true } },
      { t: 'prefers-reduced-motion', d: 'Некоторых пользователей движение на экране укачивает. В @media (prefers-reduced-motion: reduce) анимации отключают.', hl: ['part_wb_screen'], cam: wcScreen }
    ]
  });
  const IT_ES6 = Object.assign({}, WF, {
    title: 'JavaScript ES6+: filter и map',
    init: webInit(Object.assign({}, FLEXD, { preset: 'cards', mode: 'grid', cols: 3, width: 960, filter: 'all' })),
    readout: flexRo('courses'),
    controls: [seg('Фильтр', ['все', 'до 6000 ₸'], ['all', 'cheap'], 'filter')],
    steps: [
      { t: 'Массив объектов', d: 'Каждый курс — объект { title, price }. Все курсы — массив. Шесть карточек на сетке — шесть элементов массива.', hl: ['part_wf_items'], cam: wcFront, set: { filter: 'all' } },
      { t: 'filter — оставить нужные', d: 'courses.filter(c => c.price < 6000) возвращает новый массив только с дешёвыми курсами. Исходный массив не меняется.', hl: ['part_wf_items', 'part_wf_screen'], set: { filter: 'cheap' } },
      { t: 'map — превратить в HTML', d: 'map вызывает функцию для каждого элемента и собирает результаты. Шаблонная строка `${title}` вставляет значения в разметку.', hl: ['part_wf_screen'], cam: wcScreen, set: { filter: 'cheap' } },
      { t: 'Деструктуризация', d: '({ title, price }) => … достаёт поля объекта прямо в параметрах. Код короче, и не нужно писать c.title и c.price.', hl: ['part_wf_screen'], set: { filter: 'all' } }
    ]
  });
  const IT_FETCH = Object.assign({}, WF, {
    title: 'Fetch API: загрузка данных и ошибки',
    init: webInit(Object.assign({}, FLEXD, { preset: 'cards', mode: 'grid', cols: 3, width: 960, load: 'cycle' })),
    readout: flexRo('fetch'),
    controls: [seg('Ответ сервера', ['цикл', 'ожидание', 'успех', 'ошибка'], ['cycle', 'pending', 'ok', 'error'], 'load')],
    steps: [
      { t: 'Запрос уходит', d: 'fetch("/api/courses") отправляет запрос и сразу возвращает Promise. Страница не замирает: пока ответа нет, показывают серые заглушки (skeleton).', hl: ['part_wf_items'], cam: wcFront, set: { load: 'pending' } },
      { t: 'await res.json()', d: 'await ждёт ответа, не блокируя браузер. res.json() превращает текст JSON в объекты — и карточки заполняются.', hl: ['part_wf_items', 'part_wf_screen'], set: { load: 'ok' } },
      { t: 'Проверка res.ok', d: 'fetch не считает ошибкой ответ 404 или 500. Поэтому проверяют: if (!res.ok) throw new Error(res.status).', hl: ['part_wf_screen'], cam: wcScreen, set: { load: 'error' } },
      { t: 'catch — понятное сообщение', d: 'Нет сети или сервер упал — блок catch показывает «Нет связи. Повторить?» вместо пустой страницы.', hl: ['part_wf_items'], set: { load: 'error' } },
      { t: 'Все состояния', d: 'В интерфейсе всегда три состояния: загрузка, данные и ошибка. Переключайте ответ сервера кнопками.', hl: ['part_wf_container'], set: { load: 'cycle' } }
    ]
  });
  const IT_XSS = Object.assign({}, WB, {
    title: 'Web-безопасность: XSS и escapeHtml',
    init: webInit(Object.assign({}, BOXD, { w: 260, xss: 'raw' })),
    readout: (ctx) => { const raw = ctx.state.xss === 'raw'; return `<div class="l3d-ro-title">Вывод данных</div>${row('Способ', raw ? 'innerHTML' : 'textContent', raw ? BAD : OK)}${row('Чужой скрипт', raw ? 'выполнен' : 'не запущен', raw ? BAD : OK)}`; },
    controls: [seg('Вывод', ['innerHTML', 'textContent'], ['raw', 'safe'], 'xss')],
    steps: [
      { t: 'Данные от пользователя', d: 'Имя, комментарий, поисковый запрос — всё это вводит пользователь. Злоумышленник вместо имени пишет HTML с кодом: <img src=x onerror=…>.', hl: ['part_wb_screen'], cam: wcScreen, set: { xss: 'raw' } },
      { t: 'innerHTML — дыра', d: 'innerHTML разбирает строку как разметку. Картинка не грузится, срабатывает onerror — и чужой код читает cookie и действует от имени пользователя. Страница горит красным.', hl: ['part_wb_content', 'part_wb_page'], ghost: true, cam: wcFront, set: { xss: 'raw' } },
      { t: 'textContent или escapeHtml', d: 'textContent выводит строку как текст: теги видны, но не работают. Если нужен HTML-шаблон, символы < > & " заменяют на &lt; &gt; &amp; &quot;.', hl: ['part_wb_content'], ghost: true, set: { xss: 'safe' } },
      { t: 'CSRF и сервер', d: 'Сервер заново проверяет всё, что пришло, а формы защищает CSRF-токеном и cookie SameSite. Проверка только в браузере — не защита: её легко обойти.', hl: ['part_wb_screen'], cam: wcScreen }
    ]
  });
  const IT_THREE = Object.assign({}, WB, {
    title: 'Three.js: из чего собрана эта сцена',
    init: webInit(BOXD),
    readout: () => `<div class="l3d-ro-title">Эта сцена — Three.js</div>${row('Renderer', 'WebGL')}${row('Camera', 'Perspective 38°')}${row('Свет', 'Hemisphere + 2 Directional')}${row('Материалы', 'MeshStandard (PBR)')}`,
    steps: [
      { t: 'Scene — контейнер', d: 'Всё, что вы видите, лежит в объекте Scene: кнопка, страница, экран, свет. Сцену можно вращать мышью — это OrbitControls.', hl: ['part_wb_page', 'part_wb_content', 'part_wb_screen'], cam: wcSide },
      { t: 'Mesh = геометрия + материал', d: 'Каждый слой кнопки — Mesh: ExtrudeGeometry (выдавленный скруглённый прямоугольник) и MeshStandardMaterial с цветом, металличностью и шероховатостью.', hl: ['part_wb_padding', 'part_wb_content'], ghost: true, ex: 1, cam: wcSide },
      { t: 'Camera', d: 'PerspectiveCamera(38, ширина / высота, 0.05, 80): угол обзора, пропорции и границы видимости. Камера сама перелетает между шагами.', hl: ['part_wb_page'], ghost: true, cam: wcFront },
      { t: 'Light', d: 'Без света MeshStandardMaterial остаётся чёрным. Здесь рассеянный свет неба, основной свет сверху с тенями и контровой сбоку, плюс HDR-карта окружения для отражений.', hl: ['part_wb_border', 'part_wb_content'], ghost: true, cam: wcSide },
      { t: 'Цикл отрисовки', d: 'requestAnimationFrame вызывает renderer.render(scene, camera) около 60 раз в секунду. Если кадры проседают, эта сцена сама снижает разрешение.', hl: ['part_wb_screen'], cam: wcScreen }
    ]
  });
  const IT_API = Object.assign({}, WF, {
    title: 'Flask REST API: запрос, валидация, ответ',
    init: webInit(Object.assign({}, FLEXD, { preset: 'cards', mode: 'grid', cols: 3, width: 960, load: 'ok' })),
    readout: flexRo('GET /api/courses'),
    controls: [seg('Ответ', ['200', 'ожидание', '400/500', 'цикл'], ['ok', 'pending', 'error', 'cycle'], 'load')],
    steps: [
      { t: 'Маршрут Flask', d: '@app.get("/api/courses") — функция берёт курсы из базы и возвращает jsonify(courses). Браузер получает JSON с кодом 200.', hl: ['part_wf_items'], cam: wcFront, set: { load: 'ok' } },
      { t: 'SQLite или PostgreSQL', d: 'Данные хранятся в таблице courses. Запросы пишут с параметрами: execute("… WHERE id = ?", (id,)), а не склейкой строк — иначе SQL-инъекция.', hl: ['part_wf_screen'], cam: wcScreen },
      { t: 'Валидация на сервере', d: 'POST с пустым названием или ценой −5 сервер отклоняет: код 400 и понятное сообщение. Проверка в браузере — для удобства, на сервере — для защиты.', hl: ['part_wf_items'], set: { load: 'error' } },
      { t: 'Ожидание и ошибки', d: 'Фронтенд готов к трём ответам: ждём, получили данные, получили ошибку. Переключайте ответ сервера.', hl: ['part_wf_container'], set: { load: 'cycle' } }
    ]
  });
  const IT_FINAL = Object.assign({}, WF, {
    title: 'Выпускной проект: Full-Stack сервис',
    init: webInit(Object.assign({}, FLEXD, { preset: 'cards', mode: 'grid', cols: 3, width: 1100, mq: true, load: 'ok' })),
    readout: flexRo('Проект'),
    controls: [rng('Ширина экрана', 320, 1200, 1100, 'width'), seg('Данные', ['успех', 'ожидание', 'ошибка'], ['ok', 'pending', 'error'], 'load')],
    steps: [
      { t: 'Макет и вёрстка', d: 'Макет в Figma, вёрстка на HTML и CSS Grid. Комиссия смотрит, совпадает ли вёрстка с макетом.', hl: ['part_wf_container'], cam: wcFront, set: { load: 'ok', width: 1100 } },
      { t: 'Адаптив', d: 'Сервис работает и на телефоне: сетка уходит в одну колонку.', hl: ['part_wf_items'], set: { width: 400 } },
      { t: 'Данные из API', d: 'Карточки приходят с сервера Flask через fetch. Покажите комиссии загрузку и ошибку — это признак зрелого проекта.', hl: ['part_wf_items', 'part_wf_screen'], set: { width: 1100, load: 'pending' } },
      { t: 'Безопасность и 3D', d: 'Данные выводятся через textContent, сервер проверяет ввод. 3D-превью товара на Three.js загружается, только когда оно попадает на экран.', hl: ['part_wf_screen'], cam: wcScreen, set: { load: 'ok' } },
      { t: 'Защита', d: 'Расскажите за 5 минут: задача, решение, демонстрация, что было сложно. Ссылки на GitHub и опубликованный сайт — на последнем слайде.', hl: ['part_wf_container'] }
    ]
  });

  SCENES.it = {
    1: IT_PS, 2: IT_SVG, 3: IT_FRAME, 4: IT_AUTO, 5: IT_COMP,
    6: IT_HTML, 7: IT_CSS, 8: IT_FLEX, 9: IT_JS, 10: IT_CARD,
    11: IT_MQ, 12: IT_LAND, 13: IT_GRID, 14: IT_ANIM, 15: IT_ES6,
    16: IT_FETCH, 17: IT_XSS, 18: IT_THREE, 19: IT_API, 20: IT_FINAL
  };

  // ───────────────────────── Графический дизайн ─────────────────────────
  // Стенды js/studio3d-gd.js: плакат из слоёв (режимы по темам), упаковка и студия PBR.
  const gdCam = { dir: [0, 0.1, 1.25], focus: 'main', zoom: 1.0 };
  const GP = { model: 'gd_poster', zoom: 0.8, flow: true, noGlow: true, tick: webTick, cam: gdCam };
  const GK = { model: 'gd_pack', zoom: 0.8, flow: true, noGlow: true, tick: webTick, cam: { dir: [0.25, 0.3, 1.2], focus: 'main', zoom: 1.0 } };
  const GR = { model: 'gd_pbr', zoom: 0.8, flow: true, noGlow: true, tick: webTick, cam: { dir: [0.1, 0.35, 1.2], focus: 'main', zoom: 1.0 } };
  const gdSide = { dir: [0.9, 0.3, 0.9], focus: 'main', zoom: 1.15 };
  const gdScreen = { dir: [-0.3, 0.15, 1.2], focus: 'screen', zoom: 1.12 };
  const gdRo = (title) => (ctx) => {
    const k = calcOf(ctx);
    if (!k || !k.items) return '';
    return `<div class="l3d-ro-title">${title}</div>${k.items.slice(0, 4).map(([a, b, c]) => row(a, String(b), c === '#e2e8f0' ? '' : c)).join('')}`;
  };
  const packRo = (title) => (ctx) => {
    const k = calcOf(ctx);
    if (!k) return '';
    const s = ctx.state;
    return `<div class="l3d-ro-title">${title}</div>${row('Сборка', Math.round(k.fold * 100) + ' %', k.fold > 0.95 ? OK : '')}${row('Покрытие', { matte: 'мат', gloss: 'глянец', foil: 'фольга', kraft: 'крафт' }[s.finish])}${row('Штамп', s.lines ? 'показан' : 'скрыт')}`;
  };
  const gdInit = (mode, o) => webInit(Object.assign({ mode, guides: true }, o || {}));
  const fold = (label, v) => ({ type: 'range', label: label || 'Сборка, %', min: 0, max: 100, value: v || 0, on: (x, ctx) => { ctx.state.fold = x / 100; } });
  const FIN = seg('Покрытие', ['мат', 'глянец', 'фольга', 'крафт'], ['matte', 'gloss', 'foil', 'kraft'], 'finish');
  const LAY = ['part_gd_bg', 'part_gd_img', 'part_gd_text', 'part_gd_guides'];

  const GD_COMP = Object.assign({}, GP, {
    title: 'Композиция: правило третей и баланс',
    init: gdInit('comp', { sx: 0.5, sy: 0.5, size: 0.3 }),
    readout: gdRo('Композиция'),
    controls: [{ type: 'range', label: 'Объект ↔', min: 10, max: 90, value: 50, on: (v, ctx) => { ctx.state.sx = v / 100; } }, { type: 'range', label: 'Объект ↕', min: 10, max: 90, value: 50, on: (v, ctx) => { ctx.state.sy = v / 100; } }, tog('Сетка третей', true, 'guides')],
    steps: [
      { t: 'Объект по центру', d: 'Солнце ровно в центре: макет спокойный, но статичный — взгляду некуда двигаться.', hl: ['part_gd_img'], set: { sx: 0.5, sy: 0.5 } },
      { t: 'Сетка третей', d: 'Две вертикали и две горизонтали делят формат на девять частей. Четыре пересечения — «точки силы»: туда глаз смотрит в первую очередь.', hl: ['part_gd_guides'], set: { guides: true } },
      { t: 'Объект на точке силы', d: 'Солнце в правой верхней трети: точка загорается зелёным. Композиция стала динамичной — появилось движение.', hl: ['part_gd_img', 'part_gd_guides'], set: { sx: 0.667, sy: 0.333 } },
      { t: 'Оптический баланс', d: 'Красный крест — визуальный центр тяжести. Крупный тёмный объект «весит» больше. Заголовок слева уравновешивает солнце справа.', hl: ['part_gd_text', 'part_gd_img'], set: { sx: 0.667, sy: 0.667 } },
      { t: 'Слои макета', d: 'Макет собран из слоёв: фон, изображение, текст и направляющие. Направляющие не печатаются.', hl: LAY, ex: 1, cam: gdSide },
      { t: 'Попробуйте сами', d: 'Двигайте солнце ползунками. Цель — точка силы и уравновешенный центр тяжести; экран покажет результат.', hl: ['part_gd_screen'], cam: gdScreen }
    ]
  });
  const GD_COLOR = Object.assign({}, GP, {
    title: 'RGB, CMYK и Pantone',
    init: gdInit('color', { space: 'rgb', pantone: false }),
    readout: gdRo('Цвет'),
    controls: [seg('Модель', ['RGB', 'CMYK'], ['rgb', 'cmyk'], 'space'), tog('Плашка Pantone', false, 'pantone')],
    steps: [
      { t: 'RGB — свет экрана', d: 'Экран смешивает красный, зелёный и синий свет. Сумма даёт белый — это аддитивная модель. Неоновые цвета на экране выглядят ярко.', hl: ['part_gd_img'], set: { space: 'rgb', pantone: false } },
      { t: 'CMYK — краски на бумаге', d: 'Принтер кладёт голубую, пурпурную, жёлтую и чёрную краску. Краски поглощают свет — это субтрактивная модель. Охват цветов меньше, чем у экрана.', hl: ['part_gd_img'], set: { space: 'cmyk', pantone: false } },
      { t: 'Цвета вне охвата', d: 'Неон, фуксия и небесный поблёкли, а значок «!» предупреждает: в CMYK такой цвет не напечатать. Так же предупреждает Photoshop (Gamut Warning).', hl: ['part_gd_guides', 'part_gd_img'], set: { space: 'cmyk' } },
      { t: 'Pantone — готовая краска', d: 'Фирменный неон печатают отдельной смешанной краской Pantone. Цвет совпадает на любом тираже и в любой типографии.', hl: ['part_gd_img', 'part_gd_text'], set: { space: 'cmyk', pantone: true } },
      { t: 'Правило', d: 'Для сайта и соцсетей — RGB. Для печати — CMYK, а фирменные цвета задают по веерам Pantone и проверяют пробным оттиском.', hl: ['part_gd_screen'], cam: gdScreen }
    ]
  });
  const GD_TYPE = Object.assign({}, GP, {
    title: 'Типографика: кернинг, трекинг, интерлиньяж',
    init: gdInit('type', { track: 0, lead: 1.45, kern: false, pair: 0 }),
    readout: gdRo('Текст'),
    controls: [rng('Трекинг', -60, 220, 0, 'track'), { type: 'range', label: 'Интерлиньяж, %', min: 90, max: 220, value: 145, on: (v, ctx) => { ctx.state.lead = v / 100; } }, tog('Кернинг', false, 'kern'), seg('Пара', ['антиква+гротеск', 'гротеск', 'неудачная'], [0, 1, 2], 'pair')],
    steps: [
      { t: 'Кернинг — пары букв', d: 'Между A и V остаётся «дыра»: у этих букв наклонные стороны. Кернинг сдвигает конкретную пару. Красная зона — проблема, зелёная — исправлено.', hl: ['part_gd_text', 'part_gd_guides'], set: { kern: false } },
      { t: 'Кернинг исправлен', d: 'Оптический кернинг сблизил A и V. Слово читается как одно целое.', hl: ['part_gd_text'], set: { kern: true } },
      { t: 'Трекинг — вся строка', d: 'Трекинг меняет расстояние между всеми буквами. Заголовки капсом разрежают на 50–100 единиц, основной текст не трогают.', hl: ['part_gd_text'], set: { track: 80 } },
      { t: 'Интерлиньяж', d: 'Расстояние между базовыми линиями (синие линии). Для текста — 120–150 % кегля. При 100 % строки слипаются, при 200 % — разваливаются.', hl: ['part_gd_text', 'part_gd_guides'], set: { lead: 1.0 } },
      { t: 'Шрифтовые пары', d: 'Контраст классов работает: антиква в заголовке и гротеск в тексте. Две «характерные» гарнитуры спорят друг с другом — переключите пару.', hl: ['part_gd_text'], set: { lead: 1.45, pair: 2 } },
      { t: 'Итог на экране', d: 'Экран проверяет интерлиньяж, трекинг, кернинг и пару шрифтов. Добейтесь «нормы».', hl: ['part_gd_screen'], cam: gdScreen, set: { pair: 0 } }
    ]
  });
  const GD_BEZ = Object.assign({}, GP, {
    title: 'Кривые Безье и булевы операции',
    init: gdInit('bezier', { handle: 0.55, smoothPts: true, boolOp: 'none' }),
    readout: gdRo('Контур'),
    controls: [{ type: 'range', label: 'Рычаги', min: 0, max: 100, value: 55, on: (v, ctx) => { ctx.state.handle = v / 100; } }, tog('Гладкий узел', true, 'smoothPts'), seg('Pathfinder', ['—', 'Unite', 'Minus', 'Intersect'], ['none', 'union', 'minus', 'intersect'], 'boolOp')],
    steps: [
      { t: 'Узлы и рычаги', d: 'Белые квадраты — опорные точки, голубые кружки — рычаги (направляющие). Рычаг задаёт, куда и как сильно изгибается кривая. Инструмент Pen (P) в Illustrator, Безье (B) в CorelDRAW.', hl: ['part_gd_guides', 'part_gd_img'] },
      { t: 'Длина рычага', d: 'Короткий рычаг — крутой изгиб, длинный — плавная дуга. Слишком длинные рычаги дают петли. Двигайте ползунок.', hl: ['part_gd_img', 'part_gd_guides'], set: { handle: 0.15 } },
      { t: 'Гладкий и угловой узел', d: 'В гладком узле рычаги лежат на одной прямой — излома нет. Угловой узел (Alt-клик по рычагу) даёт острый угол.', hl: ['part_gd_img'], set: { handle: 0.55, smoothPts: false } },
      { t: 'Булевы операции', d: 'Pathfinder строит новую форму из двух: объединение, вычитание и пересечение. Так из простых фигур собирают сложные знаки.', hl: ['part_gd_img'], set: { smoothPts: true, boolOp: 'minus' } },
      { t: 'Меньше узлов — чище контур', d: 'Хорошая кривая — минимум узлов в крайних точках формы. Лишние узлы дают «бугры» при печати и резке.', hl: ['part_gd_screen'], cam: gdScreen, set: { boolOp: 'union' } }
    ]
  });
  const GD_LOGO = Object.assign({}, GP, {
    title: 'Логотип, охранное поле и брендбук',
    init: gdInit('logo', { clear: true, logoPx: 64, version: 'color', intrude: false }),
    readout: gdRo('Логотип'),
    controls: [seg('Версия', ['цвет', 'моно', 'инверсия'], ['color', 'mono', 'inverse'], 'version'), rng('Мин. размер, px', 12, 96, 64, 'logoPx'), tog('Охранное поле', true, 'clear'), tog('Плашка рядом', false, 'intrude')],
    steps: [
      { t: 'Знак и надпись', d: 'Логотип — знак и логотип-надпись. В брендбуке фиксируют их пропорции и взаимное расположение.', hl: ['part_gd_img', 'part_gd_text'], set: { intrude: false } },
      { t: 'Охранное поле', d: 'Свободная зона вокруг логотипа. Её задают через элемент самого знака (x), а не в миллиметрах — тогда правило работает при любом размере.', hl: ['part_gd_guides'], set: { clear: true } },
      { t: 'Нарушение', d: 'Плашка скидки залезла в охранное поле — зона краснеет. Логотип теряет «воздух» и смешивается с рекламой.', hl: ['part_gd_guides', 'part_gd_img'], set: { intrude: true } },
      { t: 'Версии логотипа', d: 'Цветная, монохромная (для факса, гравировки, штампа) и инверсия для тёмного фона. Все три описывают в брендбуке.', hl: ['part_gd_img', 'part_gd_bg'], set: { intrude: false, version: 'inverse' } },
      { t: 'Минимальный размер', d: 'Ниже предела знак превращается в пятно. Уменьшите размер до 16 px — экран отметит ошибку.', hl: ['part_gd_img'], set: { version: 'color', logoPx: 16 } },
      { t: 'Страница брендбука', d: 'Эти правила — первая страница брендбука: построение, охранное поле, версии, минимальный размер и недопустимые искажения.', hl: ['part_gd_screen'], cam: gdScreen, set: { logoPx: 64 } }
    ]
  });
  const GD_GRID = Object.assign({}, GP, {
    title: 'InDesign: модульная сетка и мастер-страницы',
    init: gdInit('grid', { cols: 6, gutter: 5, margin: 15, baseline: false, master: false }),
    readout: gdRo('Сетка полосы'),
    controls: [rng('Колонок', 1, 12, 6, 'cols'), rng('Средник, мм', 0, 12, 5, 'gutter'), rng('Поля, мм', 5, 30, 15, 'margin'), tog('Сетка строк', false, 'baseline'), tog('Мастер-страница', false, 'master')],
    steps: [
      { t: 'Поля и колонки', d: 'Margins and Columns: поля (фиолетовая рамка) и колонки (розовые полосы). Средник — промежуток между колонками.', hl: ['part_gd_guides'] },
      { t: 'Модули', d: 'Фото занимает все колонки, текст — по половине, врезка — треть. Блоки встают по колонкам, и полоса выглядит собранной.', hl: ['part_gd_img', 'part_gd_text'] },
      { t: 'Средник', d: 'Без средника колонки текста слипаются в одну. Обычно 4–6 мм.', hl: ['part_gd_text'], set: { gutter: 1 } },
      { t: 'Сетка строк', d: 'Базовая сетка (Baseline Grid): строки соседних колонок стоят на одной высоте.', hl: ['part_gd_guides', 'part_gd_text'], set: { gutter: 5, baseline: true } },
      { t: 'Мастер-страница', d: 'Колонтитул и номер страницы кладут на мастер-шаблон A-Master. Поменяли мастер — изменились все 100 страниц журнала.', hl: ['part_gd_text', 'part_gd_img'], set: { master: true } },
      { t: 'Проверка', d: 'Экран считает ширину колонки в миллиметрах. Уже 12 мм текст не набрать.', hl: ['part_gd_screen'], cam: gdScreen }
    ]
  });
  const GD_RET = Object.assign({}, GP, {
    title: 'Photoshop: неразрушающая ретушь и обтравка',
    init: gdInit('retouch', { nd: true, mask: false, adj: 0, heal: false }),
    readout: gdRo('Ретушь'),
    controls: [rng('Яркость', -60, 60, 0, 'adj'), tog('Убрать пылинки', false, 'heal'), tog('Обтравка (маска)', false, 'mask'), seg('Способ', ['слой + маска', 'по пикселям'], [true, false], 'nd')],
    steps: [
      { t: 'Исходник', d: 'Предметная съёмка: на фоне и флаконе пылинки, кадр темноват.', hl: ['part_gd_bg', 'part_gd_img'] },
      { t: 'Восстанавливающая кисть', d: 'Spot Healing Brush убирает пылинки, подбирая текстуру вокруг. Делают на отдельном пустом слое с опцией «Все слои» — исходник цел.', hl: ['part_gd_bg', 'part_gd_img'], set: { heal: true } },
      { t: 'Корректирующий слой', d: 'Яркость меняют корректирующим слоем (Curves, Levels). Это отдельный слой — его можно выключить или изменить в любой момент.', hl: ['part_gd_text'], set: { adj: 30, nd: true } },
      { t: 'По пикселям — нельзя вернуть', d: 'Та же правка через Image → Adjustments меняет сами пиксели. Через десять шагов исходник уже не восстановить.', hl: ['part_gd_guides'], set: { nd: false } },
      { t: 'Обтравка маской', d: 'Флакон выделяют (Select Subject, Pen) и добавляют маску слоя: фон скрыт, но не удалён. Шахматка — прозрачность.', hl: ['part_gd_img', 'part_gd_guides'], set: { nd: true, mask: true } },
      { t: 'Слои ретуши', d: 'Разберите макет: фон, объект, корректирующий слой и маска лежат отдельно.', hl: LAY, ex: 1, cam: gdSide }
    ]
  });
  const GD_DIE = Object.assign({}, GK, {
    title: 'Упаковка: штамп, вырубка и биговка',
    init: webInit({ fold: 0, finish: 'matte', lines: true, light: 0, spin: false, hue: 152 }),
    readout: packRo('Коробка'),
    controls: [fold(), tog('Линии штампа', true, 'lines')],
    steps: [
      { t: 'Развёртка (dieline)', d: 'Коробка начинается с плоского листа. Красная линия — рез: здесь лист вырубит нож. Синий пунктир — биговка: продавленная линия сгиба.', hl: ['part_gp_die'], set: { fold: 0, lines: true }, cam: { dir: [0, 0.15, 1.25], focus: 'main', zoom: 1.0 } },
      { t: 'Вылеты', d: 'Розовая полоса — вылеты 3 мм за линией реза. Фон тянут на них, чтобы при неточной вырубке не осталось белой каймы.', hl: ['part_gp_die'], set: { fold: 0 } },
      { t: 'Стенки и клей-клапан', d: 'Боковины, задняя стенка и клей-клапан сгибаются по биговке. Клапан приклеивается изнутри к передней стенке.', hl: ['part_gp_box'], set: { fold: 0.45 } },
      { t: 'Дно и крышка', d: 'Пылевые клапаны закрывают щели, крышка с язычком запирает коробку без клея.', hl: ['part_gp_box'], set: { fold: 1 } },
      { t: 'Стыки рисунка', d: 'Соберите и разверните коробку ползунком: рисунок на соседних гранях должен совпасть по сгибам, а текст — не попасть на биговку.', hl: ['part_gp_box'], cam: gdSide, set: { fold: 1 } },
      { t: 'Техкарта', d: 'В типографию передают макет с отдельным слоем штампа (спот-цвет Dieline), размеры, картон и покрытие.', hl: ['part_gp_screen'], cam: gdScreen }
    ]
  });
  const GD_PRE = Object.assign({}, GP, {
    title: 'Допечатная подготовка: 300 dpi, вылеты, PDF/X',
    init: gdInit('prepress', { bleed: 0, dpi: 72, cmyk: false, outline: false, edgeText: true }),
    readout: gdRo('Preflight'),
    controls: [seg('Вылеты', ['0 мм', '3 мм'], [0, 3], 'bleed'), seg('Фото', ['72 dpi', '150 dpi', '300 dpi'], [72, 150, 300], 'dpi'), seg('Цвет', ['RGB', 'CMYK'], [false, true], 'cmyk'), tog('Шрифты в кривых', false, 'outline'), tog('Текст у края', true, 'edgeText')],
    steps: [
      { t: 'Файл с ошибками', d: 'Типичный «сырой» макет: нет вылетов, фото из интернета 72 dpi, RGB, шрифты не внедрены, заголовок у самого края. Экран Preflight весь красный.', hl: ['part_gd_screen'], cam: gdScreen },
      { t: 'Вылеты 3 мм', d: 'Фон тянут за линию реза (красный пунктир) на 3 мм. Нож режет с допуском — без вылетов по краю останется белая полоса.', hl: ['part_gd_bg', 'part_gd_guides'], set: { bleed: 3 } },
      { t: '300 dpi', d: 'Фото для печати — 300 пикселей на дюйм в реальном размере. При 72 dpi видны квадраты.', hl: ['part_gd_img'], set: { dpi: 300 } },
      { t: 'CMYK и шрифты', d: 'Документ переводят в CMYK по профилю типографии, шрифты внедряют или переводят в кривые.', hl: ['part_gd_bg', 'part_gd_text'], set: { cmyk: true, outline: true } },
      { t: 'Безопасная зона', d: 'Текст и логотип держат внутри зелёной рамки — 5 мм от реза, чтобы их не задел нож.', hl: ['part_gd_text', 'part_gd_guides'], set: { edgeText: false } },
      { t: 'PDF/X-1a', d: 'Все пункты зелёные — экспорт в PDF/X-1a с метками реза. Этот стандарт принимает любая типография.', hl: ['part_gd_screen'], cam: gdScreen }
    ]
  });
  const GD_ID = Object.assign({}, GK, {
    title: 'Айдентика: стиль на носителях',
    init: webInit({ fold: 1, finish: 'matte', lines: false, light: 0.6, spin: true, hue: 239 }),
    readout: packRo('Носитель'),
    controls: [{ type: 'range', label: 'Фирменный цвет', min: 0, max: 360, value: 239, on: (v, ctx) => { ctx.state.hue = v; } }, FIN, tog('Вращать', true, 'spin')],
    steps: [
      { t: 'Система, а не картинка', d: 'Айдентика — правила, по которым любой носитель узнаётся: знак, цвет, шрифт, композиция. Упаковка — один из главных носителей.', hl: ['part_gp_box'] },
      { t: 'Фирменный цвет', d: 'Цвет задают в брендбуке в RGB, CMYK и Pantone. Двигайте оттенок: меняются все грани сразу — так работает система.', hl: ['part_gp_box'], set: { hue: 160 } },
      { t: 'Логотип на гранях', d: 'Знак на лицевой стороне и крышке, вертикальная надпись на боковине, на задней стенке — малый знак. Везде соблюдено охранное поле.', hl: ['part_gp_box'], cam: gdSide, set: { hue: 239 } },
      { t: 'Материал и покрытие', d: 'Крафт говорит «эко», фольга — «премиум». Покрытие — часть стиля, его тоже фиксируют.', hl: ['part_gp_box'], set: { finish: 'kraft' } },
      { t: 'Пакет носителей', d: 'Для диплома собирают пакет: визитки, бланк, упаковку, сайт и соцсети в одном стиле.', hl: ['part_gp_screen'], cam: gdScreen, set: { finish: 'matte' } }
    ]
  });
  const GD_SMM = Object.assign({}, GP, {
    title: 'SMM: ресайз-система баннеров',
    init: gdInit('smm', { adapt: 'scale', safe: true }),
    readout: gdRo('Креативы'),
    controls: [seg('Подход', ['масштаб', 'система'], ['scale', 'system'], 'adapt'), tog('Безопасные зоны', true, 'safe')],
    steps: [
      { t: 'Три формата', d: 'Пост 1:1, сторис 9:16 и баннер для ссылки 1,91:1. Один креатив нужен во всех трёх.', hl: ['part_gd_img'] },
      { t: 'Просто растянуть', d: 'Квадратный пост растянули на весь кадр других форматов: края обрезались, в сторис кнопка ушла под поле ответа, в баннере её срезало.', hl: ['part_gd_img', 'part_gd_guides'], set: { adapt: 'scale' } },
      { t: 'Безопасные зоны', d: 'Красные зоны сторис закрывает интерфейс: аватар сверху, поле ответа снизу. Важное там не размещают.', hl: ['part_gd_guides'], set: { safe: true } },
      { t: 'Ресайз-система', d: 'Мастер-макет с правилами: заголовок — 16 % короткой стороны, кнопка — внизу безопасной зоны, отступы по сетке. Каждый формат перекомпонован.', hl: ['part_gd_img', 'part_gd_text'], set: { adapt: 'system' } },
      { t: 'Проверка', d: 'Экран сравнивает подходы. В Figma такую систему делают компонентами и Auto Layout.', hl: ['part_gd_screen'], cam: gdScreen }
    ]
  });
  const GD_MOCK = Object.assign({}, GK, {
    title: 'Презентация: мокап упаковки',
    init: webInit({ fold: 1, finish: 'gloss', lines: false, light: 0.8, spin: true, hue: 330 }),
    readout: packRo('Мокап'),
    controls: [FIN, { type: 'range', label: 'Студийный свет', min: 0, max: 100, value: 80, on: (v, ctx) => { ctx.state.light = v / 100; } }, tog('Вращать', true, 'spin')],
    steps: [
      { t: 'Мокап — продукт в жизни', d: 'Комиссия и заказчик оценивают не плоский макет, а то, как упаковка будет выглядеть в руках и на полке.', hl: ['part_gp_box'] },
      { t: 'Покрытие', d: 'Глянец даёт яркий блик, мат — бархатистую поверхность, фольга отражает свет как металл.', hl: ['part_gp_box'], cam: gdSide, set: { finish: 'foil' } },
      { t: 'Свет', d: 'Мягкий верхний свет и тень на столе делают мокап убедительным. Сравните без света.', hl: ['part_gp_box'], set: { finish: 'gloss', light: 0 } },
      { t: 'Ракурс', d: 'Покажите три четверти: видны лицевая сторона, боковина и крышка. Вращайте мышью.', hl: ['part_gp_box'], set: { light: 0.8, spin: true } },
      { t: 'Слайд защиты', d: 'На слайде: мокап, развёртка и техкарта. Специфика печати — картон, покрытие, тираж — показывает, что проект готов к производству.', hl: ['part_gp_screen'], cam: gdScreen }
    ]
  });
  const GD_TOK = Object.assign({}, GP, {
    title: 'Дизайн-токены и UI-кит',
    init: gdInit('tokens', { ratio: 1.25, hue: 239, theme: 'light' }),
    readout: gdRo('Токены'),
    controls: [{ type: 'range', label: 'Primary', min: 0, max: 360, value: 239, on: (v, ctx) => { ctx.state.hue = v; } }, seg('Шкала', ['1.125', '1.25', '1.333', '1.618'], [1.125, 1.25, 1.333, 1.618], 'ratio', 1), seg('Тема', ['светлая', 'тёмная'], ['light', 'dark'], 'theme')],
    steps: [
      { t: 'Токены цвета', d: 'Цвет хранят не в каждой кнопке, а в переменной: primary, surface, text. Компоненты ссылаются на токены.', hl: ['part_gd_img'] },
      { t: 'Меняем primary', d: 'Поменяли один токен — перекрасились образцы, шкала отступов и кнопка. Так бренд обновляют за минуту.', hl: ['part_gd_img'], set: { hue: 160 } },
      { t: 'Типографическая шкала', d: 'Размеры заголовков — это базовый кегль 16 px, умноженный на коэффициент. 1,25 — спокойная шкала для интерфейсов, 1,618 — для промостраниц.', hl: ['part_gd_text'], set: { ratio: 1.333 } },
      { t: 'Тёмная тема', d: 'Тема меняет токены surface и text, а компоненты остаются теми же.', hl: ['part_gd_bg', 'part_gd_text'], set: { theme: 'dark' } },
      { t: 'Проверка контраста', d: 'Экран считает контраст белого текста на primary. Слишком светлый оттенок не пройдёт AA — подберите другой.', hl: ['part_gd_screen'], cam: gdScreen, set: { theme: 'light', hue: 50 } }
    ]
  });
  const GD_CHART = Object.assign({}, GP, {
    title: 'Инфографика: честная диаграмма',
    init: gdInit('chart', { zero: true, story: false, focusBar: 4 }),
    readout: gdRo('Диаграмма'),
    controls: [tog('Ось с нуля', true, 'zero'), tog('Акцент', false, 'story')],
    steps: [
      { t: 'Данные', d: 'Пять месяцев заказов: 82, 85, 88, 91 и 113. Столбцы выдвинуты из плаката — их высота и есть значение.', hl: ['part_gd_bars'], cam: gdSide },
      { t: 'Обрезанная ось', d: 'Ось начинается с 78: рост в мае кажется восьмикратным, хотя на деле он 38 %. Это частая манипуляция в рекламе.', hl: ['part_gd_bars', 'part_gd_guides'], set: { zero: false } },
      { t: 'Честная ось', d: 'С нуля высоты пропорциональны числам. Рост виден и без преувеличения.', hl: ['part_gd_bars'], set: { zero: true } },
      { t: 'Сторителлинг', d: 'Главный столбец — цветом, остальные приглушены. Крупное число +24 % и подпись объясняют причину роста.', hl: ['part_gd_bars', 'part_gd_text'], set: { story: true } },
      { t: 'Проверка', d: 'Экран проверяет ось и акцент. Инфографика должна быть понятной за 5 секунд и не врать.', hl: ['part_gd_screen'], cam: gdScreen }
    ]
  });
  const GD_MOTION = Object.assign({}, GP, {
    title: 'Моушн: тайминг и easing-кривые',
    init: gdInit('motion', { ease: 'linear', dur: 600 }),
    readout: gdRo('Анимация'),
    controls: [seg('Easing', ['linear', 'in', 'out', 'in-out', 'spring'], ['linear', 'ease-in', 'ease-out', 'ease-in-out', 'spring'], 'ease'), rng('Длительность, мс', 100, 1200, 600, 'dur')],
    steps: [
      { t: 'Linear', d: 'Скорость постоянная — прямая линия на графике. Так двигаются только механизмы: шар выглядит роботом.', hl: ['part_gd_ball', 'part_gd_guides'], set: { ease: 'linear' } },
      { t: 'Ease-out — торможение', d: 'Быстрый старт и мягкая остановка. Так появляются элементы интерфейса: окно, подсказка, карточка.', hl: ['part_gd_ball', 'part_gd_guides'], set: { ease: 'ease-out' } },
      { t: 'Ease-in — разгон', d: 'Медленный старт и резкий конец. Подходит для ухода элемента с экрана.', hl: ['part_gd_ball'], set: { ease: 'ease-in' } },
      { t: 'Spring — упругость', d: 'Небольшой перелёт и возврат — элемент кажется живым. Так анимируют переключатели и лайки в Lottie.', hl: ['part_gd_ball', 'part_gd_guides'], set: { ease: 'spring' } },
      { t: 'Тайминг', d: 'Микроанимации — 150–300 мс, переходы экранов — до 500 мс. Дольше интерфейс кажется медленным.', hl: ['part_gd_screen'], cam: gdScreen, set: { ease: 'ease-out', dur: 250 } }
    ]
  });
  const GD_PBR = Object.assign({}, GR, {
    title: '3D для дизайнера: PBR-материалы и свет',
    init: webInit({ metal: 0, rough: 0.45, key: 1, fill: 1, rim: 1, env: true }),
    readout: (ctx) => { const s = ctx.state; return `<div class="l3d-ro-title">Материал и свет</div>${row('metalness', s.metal.toFixed(2))}${row('roughness', s.rough.toFixed(2))}${row('HDRI', s.env ? 'вкл' : 'выкл', s.env ? OK : WARN)}`; },
    controls: [{ type: 'range', label: 'metalness', min: 0, max: 100, value: 0, on: (v, ctx) => { ctx.state.metal = v / 100; } }, { type: 'range', label: 'roughness', min: 0, max: 100, value: 45, on: (v, ctx) => { ctx.state.rough = v / 100; } }, { type: 'range', label: 'Заполняющий', min: 0, max: 200, value: 100, on: (v, ctx) => { ctx.state.fill = v / 100; } }, tog('HDRI', true, 'env')],
    steps: [
      { t: 'PBR — физически корректно', d: 'Материал описывают физикой: базовый цвет, металличность и шероховатость. Тогда он правдоподобен при любом свете — в Blender, KeyShot и в браузере.', hl: ['part_pb_metal', 'part_pb_main', 'part_pb_matte'] },
      { t: 'Металл', d: 'Металл отражает окружение и окрашивает отражение своим цветом. Rough 0,2 — полированный, 0,6 — шлифованный.', hl: ['part_pb_metal'], set: { metal: 0, rough: 0.45 } },
      { t: 'Шероховатость', d: 'Средний шар — диэлектрик. Уменьшите roughness: блик станет маленьким и ярким, как у лака. Увеличьте — как у резины.', hl: ['part_pb_main'], set: { rough: 0.1 } },
      { t: 'Свет «три точки»', d: 'Ключевой тёплый свет задаёт форму, заполняющий холодный смягчает тени, контровой сзади рисует кайму. Выключите заполняющий — тени станут чёрными.', hl: ['part_pb_lights'], set: { rough: 0.45, fill: 0 } },
      { t: 'HDRI-окружение', d: 'Панорама студии даёт мягкий свет и отражения. Без неё металл становится тёмным — ему нечего отражать.', hl: ['part_pb_metal', 'part_pb_main'], set: { fill: 1, env: false } },
      { t: 'Проверка', d: 'Экран следит за правдоподобием: металличность 0 или 1, свет с заполнением и контровым.', hl: ['part_pb_screen'], cam: gdScreen, set: { env: true } }
    ]
  });
  const GD_PHOTO = Object.assign({}, GK, {
    title: 'Фотореалистичный мокап продукта',
    init: webInit({ fold: 1, finish: 'matte', lines: false, light: 0, spin: false, hue: 20 }),
    readout: packRo('Сцена'),
    controls: [{ type: 'range', label: 'Студийный свет', min: 0, max: 100, value: 0, on: (v, ctx) => { ctx.state.light = v / 100; } }, FIN, tog('Вращать', false, 'spin')],
    steps: [
      { t: 'Плоский свет', d: 'Только рассеянный свет: коробка выглядит как картинка, наклеенная на объём.', hl: ['part_gp_box'], set: { light: 0 } },
      { t: 'Ключевой свет и тень', d: 'Направленный свет сверху-сбоку дал контактную тень и светотень на гранях. Мозг верит в объём.', hl: ['part_gp_box'], cam: gdSide, set: { light: 0.9 } },
      { t: 'Покрытие и блик', d: 'Глянец даёт резкий блик, фольга — металлический. Блик — главный признак реального материала.', hl: ['part_gp_box'], set: { finish: 'gloss' } },
      { t: 'Ракурс и среда', d: 'Мокап в среде: стол, мягкий фон, три четверти. Покрутите коробку.', hl: ['part_gp_box'], set: { spin: true } },
      { t: 'Детали', d: 'Фотореализм — в мелочах: скругление граней, текстура картона, лёгкая неровность. Ровный идеал выдаёт 3D.', hl: ['part_gp_screen'], cam: gdScreen }
    ]
  });
  const GD_UX = Object.assign({}, GP, {
    title: 'UX: User Flow и прототип',
    init: gdInit('ux', { uxStep: 0, uxFix: false }),
    readout: gdRo('Сценарий'),
    controls: [seg('Экран', ['1', '2', '3', '4'], [0, 1, 2, 3], 'uxStep'), tog('Упрощённая оплата', false, 'uxFix')],
    steps: [
      { t: 'Сценарий пользователя', d: 'User Flow — путь от входа до цели: Главная → Каталог → Корзина → Оплата. Стрелки — переходы прототипа.', hl: ['part_gd_img', 'part_gd_guides'], set: { uxStep: 0 } },
      { t: 'Хотспоты', d: 'В прототипе Figma кнопка «Дальше» — хотспот: клик ведёт на следующий экран. Голубая рамка — текущий экран.', hl: ['part_gd_guides'], set: { uxStep: 1 } },
      { t: 'Воронка', d: 'Под каждым экраном — доля дошедших. Больше всего людей уходит между корзиной и оплатой.', hl: ['part_gd_text'], set: { uxStep: 2 } },
      { t: 'Исследование', d: 'На юзабилити-тесте 5 человек из 5 застряли на форме из 11 полей. Решение — оплата в один шаг.', hl: ['part_gd_img'], set: { uxStep: 3 } },
      { t: 'Гипотеза проверена', d: 'После упрощения до оплаты доходит 26 % вместо 14 %. Решения в UX подтверждают данными.', hl: ['part_gd_screen'], cam: gdScreen, set: { uxFix: true } }
    ]
  });
  const GD_A11Y = Object.assign({}, GP, {
    title: 'Доступность WCAG: контраст и дальтонизм',
    init: gdInit('a11y', { pairIdx: 0, fs: 18, sim: 'none', notOnlyColor: false }),
    readout: gdRo('WCAG 2.1'),
    controls: [seg('Цвета', ['серый', 'т.-серый', 'индиго', 'оранж.', 'кр./зел.'], [0, 1, 2, 3, 4], 'pairIdx'), seg('Зрение', ['норма', 'протан.', 'дейтер.', 'тритан.'], ['none', 'protan', 'deutan', 'tritan'], 'sim'), tog('Не только цветом', false, 'notOnlyColor'), rng('Кегль', 12, 32, 18, 'fs')],
    steps: [
      { t: 'Контраст 4,5 : 1', d: 'WCAG AA: обычный текст — не меньше 4,5 : 1 к фону, крупный — 3 : 1. Светло-серый на белом даёт 2,5 : 1 — многие не прочитают.', hl: ['part_gd_text', 'part_gd_img'], set: { pairIdx: 0 } },
      { t: 'Исправленный цвет', d: 'Тёмно-серый на белом — 7,6 : 1. Контраст проверяют в Figma плагином или в DevTools.', hl: ['part_gd_text'], set: { pairIdx: 1 } },
      { t: 'Как видит человек с дейтеранопией', d: 'Около 8 % мужчин плохо различают красный и зелёный. Включена симуляция: статусы «принята» и «отклонена» почти одинаковые.', hl: ['part_gd_img'], set: { sim: 'deutan' } },
      { t: 'Не только цветом', d: 'Добавили значки ✓ ✕ … и подписи. Статус понятен любому, даже на чёрно-белой распечатке.', hl: ['part_gd_img', 'part_gd_text'], set: { notOnlyColor: true } },
      { t: 'Инклюзивная типографика', d: 'Кегль от 16 px, интерлиньяж 1,5, строка до 70 знаков, без мелкого серого текста. Проверьте экраном.', hl: ['part_gd_screen'], cam: gdScreen, set: { sim: 'none', fs: 18 } }
    ]
  });
  const GD_FINAL = Object.assign({}, GK, {
    title: 'Диплом: брендбук и 3D-упаковка',
    init: webInit({ fold: 0, finish: 'matte', lines: true, light: 0.7, spin: false, hue: 262 }),
    readout: packRo('Проект'),
    controls: [fold(), FIN, { type: 'range', label: 'Фирменный цвет', min: 0, max: 360, value: 262, on: (v, ctx) => { ctx.state.hue = v; } }, tog('Вращать', false, 'spin')],
    steps: [
      { t: 'Развёртка в брендбуке', d: 'Раздел «Упаковка»: развёртка со штампом, вылеты, расположение логотипа и обязательной информации.', hl: ['part_gp_die'], set: { fold: 0, lines: true, spin: false } },
      { t: 'Сборка', d: 'Та же развёртка собирается в объём — проверка, что рисунок сходится на гранях.', hl: ['part_gp_box'], set: { fold: 1 } },
      { t: 'Цвет и материал', d: 'Фирменный цвет и покрытие из брендбука. Варианты линейки — смена оттенка при той же системе.', hl: ['part_gp_box'], cam: gdSide, set: { finish: 'foil' } },
      { t: '3D-презентация', d: 'Вращающийся мокап и интерактивный кейс показывают проект лучше десяти слайдов.', hl: ['part_gp_box'], set: { finish: 'matte', spin: true } },
      { t: 'Защита', d: 'Структура: задача и аудитория, концепция, айдентика, носители, упаковка, специфика печати. Ответьте, почему выбраны именно эти цвет и шрифт.', hl: ['part_gp_screen'], cam: gdScreen }
    ]
  });

  SCENES.graphic_design = {
    1: GD_COMP, 2: GD_COLOR, 3: GD_TYPE, 4: GD_BEZ, 5: GD_LOGO,
    6: GD_GRID, 7: GD_RET, 8: GD_DIE, 9: GD_PRE, 10: GD_ID,
    11: GD_SMM, 12: GD_MOCK, 13: GD_TOK, 14: GD_CHART, 15: GD_MOTION,
    16: GD_PBR, 17: GD_PHOTO, 18: GD_UX, 19: GD_A11Y, 20: GD_FINAL
  };

  // ───────────────────────── Вьюер ─────────────────────────
  const CSS = `
  .l3d{position:relative;border-radius:18px;overflow:hidden;border:1px solid rgba(148,163,184,.18);background:#0b1220}
  .l3d-stage{position:relative;height:clamp(300px,52vw,470px)}
  .l3d-stage canvas{display:block;width:100%;height:100%;outline:none;touch-action:none}
  .l3d-cap{position:absolute;left:14px;top:12px;right:14px;pointer-events:none;display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
  .l3d-cap .l3d-tt{font:800 13px/1.3 system-ui,sans-serif;color:#e2e8f0;background:rgba(2,6,23,.72);padding:6px 10px;border-radius:10px;border:1px solid rgba(148,163,184,.2);max-width:70%}
  .l3d-ro{position:absolute;right:12px;bottom:12px;min-width:190px;background:rgba(2,6,23,.8);border:1px solid rgba(148,163,184,.22);border-radius:12px;padding:8px 10px;font:600 11.5px/1.45 system-ui,sans-serif;color:#cbd5e1;backdrop-filter:blur(4px)}
  .l3d-ro:empty{display:none}
  .l3d-ro{cursor:pointer;transition:opacity .2s}
  .l3d-ro.is-min>:not(.l3d-ro-title){display:none}
  .l3d-ro.is-min .l3d-ro-title{margin:0}
  .l3d-ro-title::after{content:' ▾';color:#64748b;font-weight:700}
  .l3d-ro.is-min .l3d-ro-title::after{content:' ▸'}
  .l3d.l3d-narrow .l3d-ro{min-width:0;max-width:62%;font-size:10px;line-height:1.35;padding:5px 7px;right:6px;bottom:6px}
  .l3d.l3d-narrow .l3d-ro .l3d-legend,.l3d.l3d-narrow .l3d-ro .l3d-note{display:none}
  .l3d.l3d-narrow .l3d-cap .l3d-tt{font-size:11.5px;max-width:100%}
  .l3d-ro-title{font-weight:800;color:#67e8f9;margin-bottom:3px}
  .l3d-row{display:flex;justify-content:space-between;gap:10px;align-items:center}
  .l3d-row b{color:#f1f5f9;font-weight:800}
  .l3d-note{margin-top:4px;font-size:11px;color:#94a3b8;line-height:1.35}
  .l3d-bar{flex:0 0 60px;height:6px;border-radius:4px;background:#1e293b;overflow:hidden;display:block}
  .l3d-bar u{display:block;height:100%;text-decoration:none}
  .l3d-legend{margin-top:5px;font-size:10.5px;color:#94a3b8}
  .l3d-legend i{display:inline-block;width:8px;height:8px;border-radius:2px;margin:0 3px 0 6px}
  .l3d-note{font-size:10px;color:#64748b;margin-top:3px}
  .l3d-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#94a3b8;font:700 13px system-ui,sans-serif}
  .l3d-credit{position:absolute;left:12px;bottom:8px;font:600 10px system-ui,sans-serif;color:#64748b;pointer-events:none}
  .l3d-panel{padding:12px 14px;border-top:1px solid rgba(148,163,184,.14);background:#0f172a}
  .l3d-step h4{margin:0 0 4px;font:800 15px/1.3 system-ui,sans-serif;color:#f8fafc}
  .l3d-step p{margin:0;font:500 13.5px/1.55 system-ui,sans-serif;color:#cbd5e1;min-height:42px}
  .l3d-nav{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px}
  .l3d-btn{border:1px solid rgba(148,163,184,.25);background:#1e293b;color:#e2e8f0;border-radius:10px;padding:6px 12px;font:700 12px system-ui,sans-serif;cursor:pointer}
  .l3d-btn:hover{background:#334155}
  .l3d-btn.on{background:#4f46e5;border-color:#6366f1;color:#fff}
  .l3d-dots{display:flex;gap:5px;margin:0 4px}
  .l3d .l3d-dots button{width:9px!important;height:9px!important;min-width:0!important;min-height:0!important;flex:0 0 9px;border-radius:50%;border:0;background:#334155;cursor:pointer;padding:0;box-shadow:none}
  .l3d .l3d-dots button.on{background:#22d3ee}
  .l3d-ctrls{display:flex;flex-wrap:wrap;gap:10px 18px;margin-top:10px;align-items:center}
  .l3d-ctrl{display:flex;align-items:center;gap:8px;font:700 12px system-ui,sans-serif;color:#94a3b8}
  .l3d-ctrl input[type=range]{width:150px;accent-color:#22d3ee}
  .l3d-ctrl .l3d-seg{display:flex;gap:4px}
  .l3d-ctrl .l3d-seg button{min-width:30px}
  .l3d-spacer{flex:1}
  .l3d-tip{position:absolute;z-index:3;max-width:220px;background:rgba(2,6,23,.92);border:1px solid rgba(148,163,184,.3);border-radius:10px;padding:7px 9px;font:600 11.5px/1.4 system-ui,sans-serif;color:#cbd5e1;pointer-events:none}
  .l3d-tip b{display:block;color:#f8fafc;font-weight:800;margin-bottom:2px}
  .l3d--nogl{padding:16px 18px;color:#cbd5e1;font:500 13.5px/1.55 system-ui,sans-serif}
  .l3d-nogl-head b{display:block;color:#f8fafc;font-size:15px}
  .l3d-nogl-head span{display:block;color:#94a3b8;font-size:12px;margin:2px 0 10px}
  .l3d-nogl-steps{margin:0;padding-left:20px}
  .l3d-nogl-steps li{margin:0 0 8px}
  .l3d-nogl-steps p{margin:2px 0 0}
  @media (max-width:640px){
    .l3d-stage{height:400px}
    .l3d-ro{min-width:0;max-width:62%;font-size:10px;line-height:1.35;padding:5px 7px;right:6px;bottom:6px}
    .l3d-ro .l3d-legend,.l3d-ro .l3d-note{display:none}
    .l3d-bar{flex-basis:34px}
    .l3d-cap .l3d-tt{font-size:11.5px;max-width:100%}
    .l3d-credit{display:none}
    .l3d-ctrl input[type=range]{width:120px}
  }
  `;
  function injectCss() {
    if (document.getElementById('l3d-css')) return;
    const st = document.createElement('style');
    st.id = 'l3d-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function hasWebGL() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }
  const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const escT = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Запасной вид без WebGL: те же шаги сценария текстом, чтобы урок не терял смысл
  function mountFallback(container, scene) {
    injectCss();
    const wrap = document.createElement('div');
    wrap.className = 'l3d l3d--nogl';
    wrap.innerHTML = `<div class="l3d-nogl-head"><b>${escT(scene.title)}</b>
      <span>3D недоступно в этом браузере (нет WebGL) — ниже те же шаги разбора.</span></div>
      <ol class="l3d-nogl-steps">${(scene.steps || []).map((st) => `<li><b>${escT(st.t)}</b><p>${escT(st.d)}</p></li>`).join('')}</ol>`;
    container.appendChild(wrap);
    return () => wrap.remove();
  }

  function mount(container, spec, num, opts) {
    opts = opts || {};
    const scene = opts.scene || (SCENES[spec] && SCENES[spec][num]);
    if (!scene) return () => {};
    if (!hasWebGL()) return mountFallback(container, scene);
    injectCss();
    const wrap = document.createElement('div');
    wrap.className = 'l3d';
    wrap.innerHTML = `
      <div class="l3d-stage">
        <div class="l3d-load">Загружаем 3D-модель…</div>
        <div class="l3d-cap"><div class="l3d-tt"></div></div>
        <div class="l3d-ro"></div>
        <div class="l3d-credit"></div>
        <div class="l3d-tip" hidden></div>
      </div>
      <div class="l3d-panel">
        <div class="l3d-step"><h4></h4><p></p></div>
        <div class="l3d-nav">
          <button type="button" class="l3d-btn" data-a="prev">◀ Назад</button>
          <div class="l3d-dots"></div>
          <button type="button" class="l3d-btn" data-a="next">Дальше ▶</button>
          <button type="button" class="l3d-btn" data-a="play">⏸ Пауза</button>
          <span class="l3d-spacer"></span>
          <button type="button" class="l3d-btn" data-a="xray">Рентген</button>
          <button type="button" class="l3d-btn" data-a="explode">Разобрать</button>
        </div>
        <div class="l3d-ctrls"></div>
      </div>`;
    container.appendChild(wrap);
    const stageEl = wrap.querySelector('.l3d-stage');
    const q = (s) => wrap.querySelector(s);
    q('.l3d-tt').textContent = scene.title;

    let disposed = false;
    let raf = 0;
    const cleanups = [];
    const dispose = () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cleanups.forEach((f) => { try { f(); } catch (e) {} });
      wrap.remove();
    };

    loadDeps().then(() => {
      if (disposed) return;
      start();
    }).catch((e) => {
      q('.l3d-load').textContent = '3D-модель недоступна: ' + e.message;
    });

    function start() {
      const T = window.THREE;
      const w0 = stageEl.clientWidth || 800;
      const h0 = stageEl.clientHeight || 420;
      const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      const quality = { max: Math.min(window.devicePixelRatio || 1, 1.5), min: 0.8, acc: 0, n: 0, t: 0, frame: 0 };
      quality.ratio = quality.max;
      renderer.setPixelRatio(quality.ratio);
      renderer.setSize(w0, h0);
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      stageEl.insertBefore(renderer.domElement, stageEl.firstChild);

      const sc = new T.Scene();
      sc.background = new T.Color(0x0b1220);
      sc.fog = new T.Fog(0x0b1220, 9, 22);
      const camera = new T.PerspectiveCamera(38, w0 / h0, 0.05, 80);
      const controls = new T.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.maxPolarAngle = PI * 0.52;
      controls.minDistance = 0.6;
      controls.maxDistance = 12;

      sc.add(new T.HemisphereLight(0xdbeafe, 0x1e293b, 0.75));
      const key = new T.DirectionalLight(0xffffff, 1.35);
      key.position.set(4, 7, 5);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = key.shadow.camera.bottom = -4;
      key.shadow.camera.right = key.shadow.camera.top = 4;
      sc.add(key);
      const rim = new T.DirectionalLight(0x93c5fd, 0.7);
      rim.position.set(-5, 4, -4);
      sc.add(rim);
      try {
        const pm = new T.PMREMGenerator(renderer);
        new T.RGBELoader().setDataType(T.UnsignedByteType).load('assets/hdri/studio_small_09_1k.hdr', (tex) => {
          if (disposed) return;
          sc.environment = pm.fromEquirectangular(tex).texture;
          tex.dispose();
          pm.dispose();
        });
      } catch (e) {}

      // Пол и стенд
      const floor = new T.Mesh(new T.CircleGeometry(9, 64), new T.MeshStandardMaterial({ color: 0x0a1120, roughness: 0.9, metalness: 0.05 }));
      floor.rotation.x = -PI / 2;
      floor.receiveShadow = true;
      sc.add(floor);
      const ring = new T.Mesh(new T.RingGeometry(1.55, 1.6, 64), new T.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.35 }));
      ring.rotation.x = -PI / 2;
      ring.position.y = 0.002;
      sc.add(ring);
      const root = new T.Group();
      sc.add(root);
      const standMat = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 });
      const plate = new T.Mesh(new T.CylinderGeometry(1.25, 1.35, 0.125, 48), standMat);
      plate.position.y = 0.0625;
      plate.name = 'stand_plate';
      plate.receiveShadow = true;
      root.add(plate);
      const post = new T.Mesh(new T.CylinderGeometry(0.22, 0.28, 0.32, 32), standMat);
      post.position.y = 0.125 + 0.16;
      post.name = 'stand_post';
      root.add(post);

      const parts = {};
      const api = {
        THREE: T, root, scene: sc, web: scene.web,
        loadGLB,
        registerPart: (p) => { p.basePos = p.group.position.clone(); parts[p.id] = p; }
      };

      const onResize = () => {
        const w = stageEl.clientWidth;
        const h = stageEl.clientHeight;
        if (!w || !h) return;
        // Компактный вид по ширине самого стенда, а не окна: стенд бывает и в узкой колонке
        wrap.classList.toggle('l3d-narrow', w < 560);
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const ro = window.ResizeObserver ? new ResizeObserver(onResize) : null;
      if (ro) ro.observe(stageEl);
      let visible = true;
      const io = window.IntersectionObserver ? new IntersectionObserver((es) => { visible = es[0].isIntersecting; }) : null;
      if (io) io.observe(stageEl);
      cleanups.push(() => {
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        controls.dispose();
        sc.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) [].concat(o.material).forEach((m) => m.dispose());
        });
        renderer.dispose();
        if (renderer.forceContextLoss) renderer.forceContextLoss();
      });

      window.AMKMechReal.mount(api, scene.model || (scene.web && 'web'), () => disposed).then((ctl) => {
        if (disposed || !ctl) return;
        q('.l3d-load').remove();
        q('.l3d-credit').textContent = ctl.credit;
        // Детали отбрасывают тень на стенд, но сами её не принимают — так дешевле для встроенной графики
        root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
        plate.receiveShadow = true;
        run(T, ctl);
      }).catch((e) => {
        q('.l3d-load').textContent = 'Не удалось загрузить модель: ' + (e && e.message || e);
      });

      function run(T, ctl) {
        // Поршни — отдельные материалы, чтобы окрашивать только их по такту
        const pistonMats = {};
        const pistonSet = new Set();
        CYL.forEach((id) => {
          const p = parts[id];
          if (!p) return;
          const list = [];
          p.group.traverse((o) => {
            if (o.isMesh && (/^piston_/.test(o.name) || /^piston_/.test((o.parent && o.parent.name) || ''))) {
              o.material = o.material.clone();
              list.push(o.material);
              pistonSet.add(o.material);
            }
          });
          pistonMats[id] = list;
        });
        // Материалы каждой детали: исходное состояние для подсветки и прозрачности
        const mats = {};
        Object.values(parts).forEach((p) => {
          const set = new Set();
          p.group.traverse((o) => { if (o.isMesh && o.material) [].concat(o.material).forEach((m) => set.add(m)); });
          mats[p.id] = [...set].map((m) => ({
            m, op: m.opacity, tr: m.transparent, dw: m.depthWrite, piston: pistonSet.has(m),
            em: m.emissive ? m.emissive.clone() : null, ei: m.emissiveIntensity || 1
          }));
        });

        // Геометрия для анимаций подвески
        const bbox = (id) => {
          const b = new T.Box3();
          if (parts[id]) b.expandByObject(parts[id].group);
          return b;
        };
        const pivots = {};
        if (parts.part_strut) {
          const c = bbox('part_strut').getCenter(new T.Vector3());
          pivots.steer = new T.Vector3(c.x, 0, c.z);
        }
        if (parts.part_wheel) pivots.wheel = bbox('part_wheel').getCenter(new T.Vector3());
        let springTop = 0;
        let springH = 1;
        if (parts.part_spring) {
          const b = bbox('part_spring');
          springTop = b.max.y;
          springH = b.max.y - b.min.y;
        }

        const xfs = {};
        const ctx = {
          T, ctl, parts, state: {}, pivots, omega: scene.omega || 0,
          xf: (id) => xfs[id] || (xfs[id] = { t: new T.Vector3(), rx: 0, ry: 0, rz: 0, sy: 1, pivot: null }),
          tint: (id, color, k, only) => {
            const list = only === 'piston' ? (pistonMats[id] || []).map((m) => ({ m })) : (mats[id] || []);
            list.forEach(({ m }) => {
              if (!m.emissive) return;
              if (k > 0) { m.emissive.setHex(color); m.emissiveIntensity = k; } else { m.emissive.setHex(0); m.emissiveIntensity = 1; }
            });
            if (only === 'piston') pistonTinted[id] = true; else tinted[id] = k > 0;
          },
          compressSpring: (dy) => {
            const x = ctx.xf('part_spring');
            x.sy = Math.max(0.5, (springH - dy) / springH);
            x.pivot = new T.Vector3(0, springTop, 0);
          }
        };
        const tinted = {};
        const pistonTinted = {};
        if (scene.init) scene.init(ctx);

        // Камера: направление из конфигурации модели, дистанция — по габариту
        const mb = new T.Box3();
        Object.values(parts).forEach((p) => mb.expandByObject(p.group));
        const sphere = mb.getBoundingSphere(new T.Sphere());
        const baseDir = new T.Vector3().subVectors(new T.Vector3(...ctl.view[0]), new T.Vector3(...ctl.view[1])).normalize();
        const camGoal = { pos: null, tgt: null, t: 0 };
        const aimCamera = (cam, instant) => {
          const dir = cam && cam.dir ? new T.Vector3(...cam.dir).normalize() : baseDir.clone();
          const fov = camera.fov * PI / 180;
          // focus — узел стенда, на который навести камеру (ctl.hooks.focus → { c, r } или { c, w, h })
          const f = cam && cam.focus && ctl.hooks && ctl.hooks.focus ? ctl.hooks.focus(cam.focus) : null;
          const R0 = f ? f.r : sphere.radius;
          const tanV = Math.tan(fov / 2);
          const fit = f && f.w ? Math.max(f.h / 2 / tanV, f.w / 2 / (tanV * camera.aspect)) * 1.12 : R0 / Math.sin(fov / 2) / Math.min(1, camera.aspect * 0.9);
          const dist = fit * ((cam && cam.zoom) || scene.zoom || 0.95);
          const tgt = f ? new T.Vector3(...f.c) : sphere.center.clone();
          const pos = tgt.clone().addScaledVector(dir, dist);
          if (instant) {
            camera.position.copy(pos);
            controls.target.copy(tgt);
          } else {
            camGoal.pos = pos;
            camGoal.tgt = tgt;
            camGoal.t = 0;
          }
        };
        aimCamera(null, true);
        let userCam = false;
        let pendingAim = null;
        controls.addEventListener('start', () => { userCam = true; camGoal.pos = null; });

        // ── Шаги ──
        const steps = scene.steps;
        let idx = 0;
        let playing = !reduceMotion() && opts.autoplay !== false;
        let stepTime = 0;
        const STEP_DUR = 9;
        let xrayUser = null;
        let explodeUser = null;
        let explode = 0;
        let xrayK = 0;
        const dots = q('.l3d-dots');
        steps.forEach((s, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.title = s.t;
          b.setAttribute('aria-label', `Шаг ${i + 1}: ${s.t}`);
          b.onclick = () => { playing = false; setPlayBtn(); go(i); };
          dots.appendChild(b);
        });
        const setPlayBtn = () => {
          const b = q('[data-a=play]');
          b.textContent = playing ? '⏸ Пауза' : '▶ Авто';
          b.classList.toggle('on', playing);
        };
        const go = (i) => {
          idx = (i + steps.length) % steps.length;
          stepTime = 0;
          xrayUser = null;
          explodeUser = null;
          const s = steps[idx];
          q('.l3d-step h4').textContent = `Шаг ${idx + 1} из ${steps.length}. ${s.t}`;
          q('.l3d-step p').textContent = s.d;
          if (s.set) Object.assign(ctx.state, s.set);
          [...dots.children].forEach((d, k) => d.classList.toggle('on', k === idx));
          const cam = s.cam || scene.cam;
          // Камеру с focus наводим после кадра: стенд сначала применит новое состояние шага
          if (cam || !userCam) { if (cam && cam.focus) pendingAim = cam; else aimCamera(cam, false); }
          syncToggles();
          if (opts.onStep) { try { opts.onStep(idx); } catch (e) {} }
        };
        const curXray = () => (xrayUser !== null ? xrayUser : !!steps[idx].xray);
        const curExplode = () => (explodeUser !== null ? explodeUser : (steps[idx].ex || 0));
        const syncToggles = () => {
          q('[data-a=xray]').classList.toggle('on', curXray());
          q('[data-a=explode]').classList.toggle('on', curExplode() > 0.01);
        };
        q('[data-a=prev]').onclick = () => { playing = false; setPlayBtn(); go(idx - 1); };
        q('[data-a=next]').onclick = () => { playing = false; setPlayBtn(); go(idx + 1); };
        q('[data-a=play]').onclick = () => { playing = !playing; stepTime = 0; setPlayBtn(); };
        q('[data-a=xray]').onclick = () => { xrayUser = !curXray(); syncToggles(); };
        q('[data-a=explode]').onclick = () => { explodeUser = curExplode() > 0.01 ? 0 : 1; syncToggles(); };
        if (!Object.values(parts).some((p) => p.isShell)) q('[data-a=xray]').style.display = 'none';

        // ── Органы управления сценария ──
        const box = q('.l3d-ctrls');
        (scene.controls || []).forEach((c) => {
          const el = document.createElement('label');
          el.className = 'l3d-ctrl';
          if (c.type === 'range') {
            el.innerHTML = `<span>${c.label}</span><input type="range" min="${c.min}" max="${c.max}" value="${c.value}">`;
            const inp = el.querySelector('input');
            inp.oninput = () => c.on(Number(inp.value), ctx);
            c.on(Number(c.value), ctx, true);
          } else if (c.type === 'toggle') {
            el.innerHTML = `<button type="button" class="l3d-btn">${c.label}</button>`;
            const b = el.querySelector('button');
            let v = !!c.value;
            b.classList.toggle('on', v);
            b.onclick = () => { v = !v; b.classList.toggle('on', v); c.on(v, ctx); };
          } else if (c.type === 'buttons') {
            el.innerHTML = `<span>${c.label}</span><div class="l3d-seg"></div>`;
            const seg = el.querySelector('.l3d-seg');
            c.options.forEach((o, i) => {
              const b = document.createElement('button');
              b.type = 'button';
              b.className = 'l3d-btn' + (i === c.value ? ' on' : '');
              b.textContent = o;
              b.onclick = () => {
                [...seg.children].forEach((x) => x.classList.remove('on'));
                b.classList.add('on');
                c.on(i, ctx);
              };
              seg.appendChild(b);
            });
          }
          box.appendChild(el);
        });
        if (!box.children.length) box.remove();

        go(0);
        setPlayBtn();

        // ── Выбор детали кликом: подпись + событие для заданий урока ──
        const tipEl = q('.l3d-tip');
        const ray = new T.Raycaster();
        const ndc = new T.Vector2();
        let downAt = null;
        const partOf = (obj) => {
          for (let o = obj; o; o = o.parent) {
            const hit = Object.values(parts).find((p) => p.group === o);
            if (hit) return hit;
          }
          return null;
        };
        const flashes = {};
        const onDown = (e) => { downAt = { x: e.clientX, y: e.clientY }; };
        const onUp = (e) => {
          if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) { downAt = null; return; }
          downAt = null;
          const r = renderer.domElement.getBoundingClientRect();
          ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
          ray.setFromCamera(ndc, camera);
          const hits = ray.intersectObjects(root.children, true).filter((h) => h.object.visible && h.object.isMesh && !/^stand_/.test(h.object.name));
          // Полупрозрачные корпуса в «рентгене» не мешают выбрать деталь внутри
          const pick = hits.map((h) => partOf(h.object)).find((p) => p && !(p.isShell && xrayK > 0.5));
          if (!pick) { tipEl.hidden = true; return; }
          tipEl.hidden = false;
          tipEl.innerHTML = `<b>${escT(pick.name || pick.id)}</b>${pick.desc ? `<span>${escT(pick.desc)}</span>` : ''}`;
          tipEl.style.left = Math.min(r.width - 220, Math.max(8, e.clientX - r.left + 12)) + 'px';
          tipEl.style.top = Math.max(8, e.clientY - r.top - 12) + 'px';
          if (opts.onPick) { try { opts.onPick({ id: pick.id, name: pick.name, desc: pick.desc, spec: pick.spec, category: pick.category }); } catch (err) {} }
        };
        renderer.domElement.addEventListener('pointerdown', onDown);
        renderer.domElement.addEventListener('pointerup', onUp);
        cleanups.push(() => {
          renderer.domElement.removeEventListener('pointerdown', onDown);
          renderer.domElement.removeEventListener('pointerup', onUp);
        });
        if (opts.onReady) {
          try {
            opts.onReady({
              go: (i) => { playing = false; setPlayBtn(); go(i); },
              highlight: (ids) => { ctx.hlOverride = ids && ids.length ? ids.slice() : null; },
              setXray: (v) => { xrayUser = !!v; syncToggles(); },
              setExplode: (k) => { explodeUser = Number(k) || 0; syncToggles(); },
              setPlaying: (v) => { playing = !!v; setPlayBtn(); },
              flash: (id, ok) => { flashes[id] = { c: ok ? 0x22c55e : 0xef4444, t: 1.2 }; },
              parts: () => Object.values(parts).map((p) => ({ id: p.id, name: p.name, desc: p.desc, category: p.category })),
              state: ctx.state,
              ctx
            });
          } catch (e) {}
        }

        // ── Кадр ──
        const roEl = q('.l3d-ro');
        // Нажатие на панель показаний сворачивает её до заголовка — чтобы открыть модель
        roEl.title = 'Нажмите, чтобы свернуть или развернуть показания';
        roEl.addEventListener('click', () => roEl.classList.toggle('is-min'));
        let roTimer = 0;
        let last = performance.now();
        const R = new T.Matrix4();
        const Sm = new T.Matrix4();
        const tmp = new T.Vector3();
        const tmpQ = new T.Quaternion();
        const tmpE = new T.Euler();
        const frame = (now) => {
          if (disposed) return;
          raf = requestAnimationFrame(frame);
          const raw = Math.max(0, (now - last) / 1000);
          const dt = Math.min(0.05, raw);
          last = now;
          if (!visible || document.hidden) return;
          // Адаптивное разрешение при просадке кадров
          if (raw < 0.25) {
            quality.acc += raw;
            quality.n++;
            quality.t += raw;
            if (quality.t > 1.5) {
              const avg = quality.acc / quality.n;
              let next = quality.ratio;
              if (avg > 1 / 40 && next > quality.min) next = Math.max(quality.min, next - 0.15);
              else if (avg < 1 / 57 && next < quality.max) next = Math.min(quality.max, next + 0.1);
              if (Math.abs(next - quality.ratio) > 0.01) {
                quality.ratio = next;
                renderer.setPixelRatio(next);
                onResize();
              }
              quality.acc = 0;
              quality.n = 0;
              quality.t = 0;
            }
          }

          const s = steps[idx];
          if (playing) {
            stepTime += dt;
            if (stepTime > STEP_DUR) go(idx + 1);
          }
          // Плавная разборка и рентген
          explode += (curExplode() - explode) * Math.min(1, dt * 3);
          xrayK += ((curXray() ? 1 : 0) - xrayK) * Math.min(1, dt * 4);

          // Анимация механизма
          const spd = s.spd === undefined ? 1 : s.spd;
          ctx.omega = (scene.omega || 0) * spd;
          if (scene.tick) scene.tick(ctx, dt);
          if (scene.flow && ctl.update) ctl.update(dt, (ctx.flowSpeed === undefined ? 1 : ctx.flowSpeed) * spd);
          if (pendingAim) { aimCamera(pendingAim, false); pendingAim = null; }
          if (scene.manualSpin || ctx.manualSpin) {
            ctl.spins.forEach((sp) => { sp.obj.rotation[sp.axis || 'x'] = sp.angle || 0; });
            if (ctl.cyl.length) { ctl.theta += dt * ctx.omega; ctl.apply(); }
          } else {
            ctl.theta += dt * ctx.omega;
            ctl.apply();
          }

          // Подсветка, прозрачность и положение деталей
          const hl = ctx.hlOverride || s.hl || [];
          const pulse = scene.pulse ? 0.25 + 0.25 * Math.sin(now / 220) : 0.28;
          Object.values(parts).forEach((p) => {
            const isHl = hl.includes(p.id);
            let op = 1;
            if (p.isShell) op = 1 - xrayK * 0.86;
            // scene.ghostOp: насколько гасить остальные детали (у плоских веб-стендов мягче — чтобы текст читался)
            if (s.ghost && hl.length && !isHl) op = Math.min(op, scene.ghostOp || 0.22);
            mats[p.id].forEach((r) => {
              const m = r.m;
              const tr = op < 0.99;
              m.transparent = tr || r.tr;
              m.opacity = tr ? op : r.op;
              m.depthWrite = tr ? false : r.dw;
              // scene.noGlow: стенд, где важен точный цвет (плакат, упаковка, материалы) — без голубого свечения
              const glow = isHl && !scene.noGlow;
              if (m.emissive && !tinted[p.id] && !(r.piston && pistonTinted[p.id]) && !(m.userData.live && !glow)) {
                if (glow) { m.emissive.setHex(0x0ea5e9); m.emissiveIntensity = pulse; } else { m.emissive.copy(r.em); m.emissiveIntensity = r.ei; }
              }
            });
            const fl = flashes[p.id];
            if (fl) {
              fl.t -= dt;
              const k = fl.t > 0 ? 0.6 + 0.4 * Math.sin(now / 90) : 0;
              mats[p.id].forEach((r) => { if (r.m.emissive) { r.m.emissive.setHex(k ? fl.c : 0); r.m.emissiveIntensity = k || r.ei; } });
              if (fl.t <= 0) delete flashes[p.id];
            }
            const g = p.group;
            const pos = tmp.copy(p.basePos).addScaledVector(new T.Vector3(...p.explodeVec), explode);
            const x = xfs[p.id];
            if (x) {
              tmpE.set(x.rx, x.ry, x.rz);
              tmpQ.setFromEuler(tmpE);
              g.quaternion.copy(tmpQ);
              g.scale.set(1, x.sy, 1);
              pos.add(x.t);
              if (x.pivot) {
                R.makeRotationFromQuaternion(tmpQ);
                Sm.makeScale(1, x.sy, 1);
                const mp = x.pivot.clone().applyMatrix4(Sm).applyMatrix4(R);
                pos.add(x.pivot).sub(mp);
              }
            }
            g.position.copy(pos);
          });

          if (camGoal.pos) {
            camGoal.t += dt;
            const k = Math.min(1, dt * 2.2);
            camera.position.lerp(camGoal.pos, k);
            controls.target.lerp(camGoal.tgt, k);
            if (camGoal.t > 2.5) camGoal.pos = null;
          }
          controls.update();
          quality.frame++;
          if (quality.frame % 3 === 0) renderer.shadowMap.needsUpdate = true;
          renderer.render(sc, camera);

          roTimer -= dt;
          if (scene.readout && roTimer <= 0) {
            roTimer = 0.15;
            roEl.innerHTML = scene.readout(ctx);
          }
        };
        raf = requestAnimationFrame(frame);
      }
    }
    return dispose;
  }

  window.AMKLesson3D = {
    has: (spec, num) => !!(SCENES[spec] && SCENES[spec][Number(num)]),
    hasWebGL,
    mount: (container, spec, num, opts) => mount(container, spec, Number(num), opts),
    _scenes: SCENES
  };
})();
