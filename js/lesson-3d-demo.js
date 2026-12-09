/**
 * AMK SkillHub — наглядные 3D-демонстрации в уроках автомеханика.
 *
 * Берёт реальные CAD-модели из 3D-студии (AMKMechReal: двигатель 1ZZ-FE, КПП с приводом,
 * тормоз, подвеска) и проигрывает по теме урока сценарий: шаги с подсказками, подсветка
 * деталей, «рентген», разборка и живая анимация (такты, ГРМ, передачи, торможение, ход
 * подвески, руль, развал-схождение).
 *
 * API: window.AMKLesson3D = { has(spec, num), mount(container, spec, num) → dispose() }
 */
(function () {
  'use strict';

  const VENDOR = [
    'js/vendor/OrbitControls.js',
    'js/vendor/RGBELoader.js',
    'js/vendor/GLTFLoader.js',
    'js/studio3d-mech-real.js?v=19'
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

  // ───────────────────────── Вьюер ─────────────────────────
  const CSS = `
  .l3d{position:relative;border-radius:18px;overflow:hidden;border:1px solid rgba(148,163,184,.18);background:#0b1220}
  .l3d-stage{position:relative;height:clamp(300px,52vw,470px)}
  .l3d-stage canvas{display:block;width:100%;height:100%;outline:none;touch-action:none}
  .l3d-cap{position:absolute;left:14px;top:12px;right:14px;pointer-events:none;display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
  .l3d-cap .l3d-tt{font:800 13px/1.3 system-ui,sans-serif;color:#e2e8f0;background:rgba(2,6,23,.72);padding:6px 10px;border-radius:10px;border:1px solid rgba(148,163,184,.2);max-width:70%}
  .l3d-ro{position:absolute;right:12px;bottom:12px;min-width:190px;background:rgba(2,6,23,.8);border:1px solid rgba(148,163,184,.22);border-radius:12px;padding:8px 10px;font:600 11.5px/1.45 system-ui,sans-serif;color:#cbd5e1;backdrop-filter:blur(4px)}
  .l3d-ro:empty{display:none}
  .l3d-ro-title{font-weight:800;color:#67e8f9;margin-bottom:3px}
  .l3d-row{display:flex;justify-content:space-between;gap:10px;align-items:center}
  .l3d-row b{color:#f1f5f9;font-weight:800}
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

  function mount(container, spec, num) {
    const scene = SCENES[spec] && SCENES[spec][num];
    if (!scene) return () => {};
    injectCss();
    const wrap = document.createElement('div');
    wrap.className = 'l3d';
    wrap.innerHTML = `
      <div class="l3d-stage">
        <div class="l3d-load">Загружаем 3D-модель…</div>
        <div class="l3d-cap"><div class="l3d-tt"></div></div>
        <div class="l3d-ro"></div>
        <div class="l3d-credit"></div>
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
      plate.receiveShadow = true;
      root.add(plate);
      const post = new T.Mesh(new T.CylinderGeometry(0.22, 0.28, 0.32, 32), standMat);
      post.position.y = 0.125 + 0.16;
      post.name = 'stand_post';
      root.add(post);

      const parts = {};
      const api = {
        THREE: T, root, scene: sc,
        loadGLB,
        registerPart: (p) => { p.basePos = p.group.position.clone(); parts[p.id] = p; }
      };

      const onResize = () => {
        const w = stageEl.clientWidth;
        const h = stageEl.clientHeight;
        if (!w || !h) return;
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

      window.AMKMechReal.mount(api, scene.model, () => disposed).then((ctl) => {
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
          const fit = sphere.radius / Math.sin(fov / 2) / Math.min(1, camera.aspect * 0.9);
          const dist = fit * ((cam && cam.zoom) || scene.zoom || 0.95);
          const tgt = sphere.center.clone();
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
        controls.addEventListener('start', () => { userCam = true; camGoal.pos = null; });

        // ── Шаги ──
        const steps = scene.steps;
        let idx = 0;
        let playing = true;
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
          [...dots.children].forEach((d, k) => d.classList.toggle('on', k === idx));
          if (s.cam || !userCam) aimCamera(s.cam, false);
          syncToggles();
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
            let v = false;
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

        // ── Кадр ──
        const roEl = q('.l3d-ro');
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
          if (scene.manualSpin || ctx.manualSpin) {
            ctl.spins.forEach((sp) => { sp.obj.rotation.x = sp.angle || 0; });
            if (ctl.cyl.length) { ctl.theta += dt * ctx.omega; ctl.apply(); }
          } else {
            ctl.theta += dt * ctx.omega;
            ctl.apply();
          }

          // Подсветка, прозрачность и положение деталей
          const hl = s.hl || [];
          const pulse = scene.pulse ? 0.25 + 0.25 * Math.sin(now / 220) : 0.28;
          Object.values(parts).forEach((p) => {
            const isHl = hl.includes(p.id);
            let op = 1;
            if (p.isShell) op = 1 - xrayK * 0.86;
            if (s.ghost && hl.length && !isHl) op = Math.min(op, 0.22);
            mats[p.id].forEach((r) => {
              const m = r.m;
              const tr = op < 0.99;
              m.transparent = tr || r.tr;
              m.opacity = tr ? op : r.op;
              m.depthWrite = tr ? false : r.dw;
              if (m.emissive && !tinted[p.id] && !(r.piston && pistonTinted[p.id])) {
                if (isHl) { m.emissive.setHex(0x0ea5e9); m.emissiveIntensity = pulse; } else { m.emissive.copy(r.em); m.emissiveIntensity = r.ei; }
              }
            });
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
    mount: (container, spec, num) => mount(container, spec, Number(num)),
    _scenes: SCENES
  };
})();
