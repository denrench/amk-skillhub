/**
 * AMK SkillHub × NyVor · 3D Studio: 100% Real High-Poly CAD GLB Automobile & Mechanical Assemblies
 * ZERO blocky primitives — uses real sculpted CAD/photogrammetry .glb models with Studio HDRI PBR:
 *  1) "Автомобиль целиком": Real sculpted GT car (ferrari.glb) split into removable Body, Glass,
 *     Aero/Carbon, Optics, Leather Cockpit, 4 Individual Wheels + real CAD Engine, Turbo, Gearbox
 *     and smooth 3D exhaust, fuel/coolant tubes & 12V/CAN wiring harness inside!
 *  2) "ДВС в разборе": Real 19-part CAD Engine (mech-cylinder.glb) — valve cover, twin camshafts,
 *     cylinder head, MLS gasket, block, pistons, crankshaft & 10 head bolts.
 *  3) "Турбина и впуск": Real 6-part CAD Turbocharger & Intercooler (mech-turbo.glb).
 *  4) "КПП и дифференциал": Real 6-part CAD Transmission (mech-transmission.glb).
 *  5) "Тормоза и ABS": Real 7-part CAD Brake Assembly (mech-brakes.glb).
 *  6) "Подвеска и рулевое": Real 7-part CAD Suspension & Steering Rack (mech-suspension.glb).
 */
(function () {
  'use strict';

  const PAINT_COLORS = [
    { id: 'nardo', label: 'Nardo Grey', hex: 0x717985 },
    { id: 'rosso', label: 'Rosso Corsa', hex: 0xc81e1e },
    { id: 'mythos', label: 'Mythos Black', hex: 0x111827 },
    { id: 'ultra', label: 'Ultra Blue', hex: 0x1d4ed8 },
    { id: 'silver', label: 'Silverstone', hex: 0xcbd5e1 }
  ];

  const CAD_PART_META = {
    // mech-cylinder.glb
    part_valve_cover: { name: 'Клапанная крышка DOHC', cat: 'ГБЦ', spec: 'Момент 10 Н·м · Прокладка NBR', desc: 'Герметизирует верх головки блока цилиндров и закрывает распредвалы.', exp: [0, 1.35, 0] },
    part_camshaft_intake: { name: 'Впускной распредвал (Intake Cam)', cat: 'ГРМ', spec: '½ об. КВ · Зазор 0.20 мм', desc: 'Управляет фазами открытия впускных клапанов.', exp: [-0.45, 1.05, 0] },
    part_camshaft_exhaust: { name: 'Выпускной распредвал (Exhaust Cam)', cat: 'ГРМ', spec: '½ об. КВ · Зазор 0.30 мм', desc: 'Управляет открытием выпускных клапанов.', exp: [0.45, 1.05, 0] },
    part_cylinder_head: { name: 'Головка блока цилиндров (ГБЦ)', cat: 'ГБЦ', spec: '40 Н·м → +90° → +90°', desc: 'Алюминиевая ГБЦ с камерами сгорания и каналами впуска/выпуска.', exp: [0, 0.72, 0] },
    part_gasket_head: { name: 'Многослойная прокладка ГБЦ (MLS)', cat: 'ГБЦ', spec: 'Сталь-медь · Одноразовая', desc: 'Обеспечивает герметичность цилиндров, масляных и водяных каналов.', exp: [0, 0.42, 0] },
    part_cylinder_block: { name: 'Блок цилиндров (Рентген)', cat: 'Остов ДВС', spec: 'Хонингованные гильзы · 2.0L', desc: 'Силовой блок двигателя. Включите «Рентген», чтобы видеть поршни и коленвал внутри.', exp: [0, 0, -0.55], isShell: true },
    part_piston_01: { name: 'Поршень №1 с кольцами и шатуном', cat: 'КШМ', spec: 'Зазор колец 0.25–0.40 мм', desc: 'Воспринимает давление газов в камере сгорания и передаёт усилие на коленвал.', exp: [-0.35, 0.25, 0.55] },
    part_piston_02: { name: 'Поршень №2 с кольцами и шатуном', cat: 'КШМ', spec: 'Сплав Al-Si · Палец Ø21 мм', desc: 'Работает в противофазе для уравновешивания инерционных сил.', exp: [0.35, 0.25, 0.55] },
    part_crankshaft: { name: 'Коленчатый вал с противовесами', cat: 'КШМ', spec: 'Кованая сталь · Биение ≤ 0.03 мм', desc: 'Преобразует возвратно-поступательное движение поршней во вращение трансмиссии.', exp: [0, -0.75, 0] },
    // mech-turbo.glb
    part_air_intake: { name: 'Впускной патрубок и фильтр', cat: 'Наддув', spec: 'Подача холодного воздуха', desc: 'Направляет очищенный воздух на вход компрессорного колеса турбины.', exp: [-0.85, 0.35, 0.4] },
    part_compressor_housing: { name: 'Холодная улитка компрессора (Al)', cat: 'Наддув', spec: 'Наддув до 1.4 бар · A/R 0.60', desc: 'Сжимает поступающий воздух и подаёт его в интеркулер.', exp: [-0.65, 0.2, 0] },
    part_chra_cartridge: { name: 'Картридж турбины (CHRA) с валом', cat: 'Наддув', spec: 'До 160 000 об/мин · Масляный клин', desc: 'Центральный корпус с подшипниками скольжения и каналами смазки/охлаждения.', exp: [0, 0.15, 0] },
    part_turbine_housing: { name: 'Горячая улитка турбины (Чугун)', cat: 'Выпуск', spec: 't° газов до 950°C · Нирезист', desc: 'Принимает энергию выхлопных газов для раскрутки вала турбокомпрессора.', exp: [0.75, 0.2, 0] },
    part_wastegate_actuator: { name: 'Актуатор вестгейта (Байпас)', cat: 'Регулировка', spec: 'Давление открытия 0.8–1.2 бар', desc: 'Сбрасывает избыток выхлопных газов мимо турбины для защиты от передува.', exp: [0.3, 0.85, 0.35] },
    part_intercooler: { name: 'Интеркулер охлаждения наддува', cat: 'Охлаждение', spec: 'Снижение t° воздуха на 50–70°C', desc: 'Охлаждает сжатый турбиной воздух для повышения плотности заряда и защиты от детонации.', exp: [0, -0.65, 0.65] },
    // mech-transmission.glb
    part_bell_housing: { name: 'Картер сцепления (Колокол КПП)', cat: 'Трансмиссия', spec: 'Литой алюминий · Крепление к ДВС', desc: 'Соединяет коробку передач с блоком двигателя и закрывает маховик со сцеплением.', exp: [0, 0.45, 0.85], isShell: true },
    part_input_shaft: { name: 'Первичный (ведущий) вал КПП', cat: 'Трансмиссия', spec: 'Шлицевое соединение · 75W-90', desc: 'Принимает крутящий момент от диска сцепления.', exp: [-0.65, 0.25, 0.45] },
    part_synchro_hub: { name: 'Муфта и синхронизатор передач', cat: 'Трансмиссия', spec: 'Латунные кольца · Выравнивание об.', desc: 'Выравнивает угловые скорости шестерён для плавного безударного переключения.', exp: [0, 0.65, 0] },
    part_output_shaft: { name: 'Вторичный (ведомый) вал с шестернями', cat: 'Трансмиссия', spec: 'Косозубые шестерни · Прямая/повыш.', desc: 'Передаёт преобразованный крутящий момент на главную пару и дифференциал.', exp: [0.65, 0.25, -0.25] },
    part_differential: { name: 'Межколёсный дифференциал', cat: 'Привод', spec: 'Главная пара 3.91 · Сателлиты', desc: 'Позволяет ведущим колёсам вращаться с разными скоростями в поворотах.', exp: [0, -0.2, -0.85] },
    part_gearbox_pan: { name: 'Поддон КПП с магнитом стружки', cat: 'Смазка', spec: 'Масло 2.4 л · Магнитный уловитель', desc: 'Собирает трансмиссионное масло и улавливает металлическую микростружку.', exp: [0, -0.8, 0] },
    // mech-brakes.glb
    part_wheel_hub: { name: 'Ступица колеса с подшипником', cat: 'Ходовая', spec: '5×112 мм · Затяжка 120 Н·м', desc: 'Опорный узел вращения колеса на поворотном кулаке.', exp: [-0.75, 0, 0] },
    part_brake_rotor: { name: 'Вентилируемый тормозной диск', cat: 'Тормоза', spec: 'Ø 380–420 мм · Биение ≤ 0.05 мм', desc: 'Рассеивает кинетическую энергию автомобиля в тепло при торможении.', exp: [0, 0, 0] },
    part_brake_pads: { name: 'Тормозные колодки (Фрикционные)', cat: 'Тормоза', spec: 'Мин. остаток 3 мм · Датчик износа', desc: 'Прижимаются поршнями суппорта к диску, создавая тормозной момент.', exp: [0.35, 0.55, 0.35] },
    part_caliper_body: { name: 'Многопоршневой тормозной суппорт', cat: 'Тормоза', spec: '6/10 поршней · ДОТ-4 (до 120 бар)', desc: 'Преобразует гидравлическое давление тормозной жидкости в прижимное усилие колодок.', exp: [0.65, 0.45, 0.2] },
    part_caliper_bolts: { name: 'Направляющие и болты крепления суппорта', cat: 'Крепёж', spec: 'Момент 115 Н·м · Фиксатор резьбы', desc: 'Надёжно фиксируют скобу и корпус суппорта на поворотном кулаке.', exp: [0.95, 0.65, 0.3] },
    part_abs_line: { name: 'Тормозной шланг и датчик ABS', cat: 'Гидравлика / ABS', spec: 'Армированный шланг · Импульсный датчик', desc: 'Подаёт тормозную жидкость и считывает скорость вращения колеса для системы ABS/ESP.', exp: [0.55, 0.85, -0.45] },
    part_master_cylinder: { name: 'Главный тормозной цилиндр (ГТЦ)', cat: 'Гидравлика', spec: 'Двухконтурная схема · Бачок DOT-4', desc: 'Создаёт давление в обоих контурах тормозной системы при нажатии педали.', exp: [-0.55, 0.85, -0.55] },
    // mech-suspension.glb
    part_strut_top_mount: { name: 'Верхняя опора стойки с подшипником', cat: 'Подвеска', spec: 'Опорный подшипник · Демпфер', desc: 'Крепит амортизационную стойку к стакану кузова и гасит вибрации.', exp: [0, 1.05, 0] },
    part_coil_spring: { name: 'Винтовая пружина подвески', cat: 'Подвеска', spec: 'Пружинная сталь · Прогрессивный шаг', desc: 'Воспринимает вес кузова и сглаживает неровности дорожного покрытия.', exp: [0, 0.55, 0.35] },
    part_shock_absorber: { name: 'Газомасляный амортизатор', cat: 'Подвеска', spec: 'Двухтрубный · Гашение колебаний', desc: 'Гасит вертикальные раскачивания пружины, сохраняя контакт шины с дорогой.', exp: [0, 0.2, -0.25] },
    part_control_arm: { name: 'Нижний поперечный рычаг подвески', cat: 'Подвеска', spec: 'Кованый алюминий · Сайлентблоки', desc: 'Удерживает геометрию развала-схождения и воспринимает боковые нагрузки.', exp: [0, -0.65, 0.2] },
    part_ball_joint: { name: 'Шаровая опора поворотного кулака', cat: 'Подвеска', spec: 'Люфт 0 мм · Пыльник ШРУС', desc: 'Шарнирное соединение рычага и кулака, обеспечивающее поворот колеса.', exp: [0.55, -0.55, 0.35] },
    part_steering_rack: { name: 'Рулевая рейка с ЭУР (EPS)', cat: 'Рулевое', spec: 'Электроусилитель · Переменный шаг', desc: 'Преобразует вращение рулевого вала в линейное перемещение рулевых тяг.', exp: [-0.55, -0.45, -0.65] },
    part_tie_rod: { name: 'Рулевая тяга и наконечник', cat: 'Рулевое', spec: 'Регулировка схождения ±0°05′', desc: 'Передаёт усилие от рулевой рейки на поворотный кулак колеса.', exp: [0.65, -0.25, -0.55] }
  };

  const SUB_VIEWS = [
    { id: 'car', label: 'Audi RS (Авто)', glb: 'assets/photoreal/audi_rs/audi_rs.glb' },
    { id: 'engine', label: 'ДВС (19 дет.)', glb: 'assets/models/mech-cylinder.glb', title: 'ДВС 2.0L DOHC · Разборка', sub: 'Блок, ГБЦ, распредвалы, поршни, коленвал и 10 болтов', switchLabel: 'Вращение КШМ и валов', hasXray: true, tel1k: 'Компрессия', tel1v: '13.2 бар · OK', tel2k: 'Затяжка ГБЦ', tel2v: '40 Н·м + 2×90°' },
    { id: 'turbo', label: 'Турбина', glb: 'assets/models/mech-turbo.glb', title: 'Турбокомпрессор и впуск', sub: 'Горячая/холодная улитки, картридж CHRA, вестгейт и интеркулер', switchLabel: 'Вращение ротора CHRA', hasXray: false, tel1k: 'Наддув', tel1v: '1.2 бар · 140k об', tel2k: 'Интеркулер', tel2v: 'ΔT -58°C' },
    { id: 'gearbox', label: 'КПП', glb: 'assets/models/mech-transmission.glb', title: 'КПП и дифференциал', sub: 'Колокол, первичный/вторичный валы, синхронизатор и дифференциал', switchLabel: 'Вращение валов КПП', hasXray: true, tel1k: 'Главная пара', tel1v: '3.91 · Quattro', tel2k: 'Трансмиссия', tel2v: '75W-90 · 2.4 л' },
    { id: 'brakes', label: 'Тормоза', glb: 'assets/models/mech-brakes.glb', title: 'Тормозной узел и ABS', sub: 'Ступица, вентилируемый диск, колодки, суппорт, ГТЦ и датчик ABS', switchLabel: 'Вращение диска', hasXray: false, tel1k: 'Диск / Суппорт', tel1v: 'Ø380 мм · 120 бар', tel2k: 'Остаток колодок', tel2v: '11.4 мм · Норма' },
    { id: 'suspension', label: 'Подвеска', glb: 'assets/models/mech-suspension.glb', title: 'Подвеска и рулевое', sub: 'Опора стойки, пружина, амортизатор, рычаг, шаровая и рейка ЭУР', switchLabel: 'Тест хода стойки', hasXray: false, tel1k: 'Развал / Кастер', tel1v: '-0°45′ / +6°10′', tel2k: 'Схождение', tel2v: '+0°08′ · Норма' }
  ];

  function makeTube(T, pts, radius, color, emissive) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.TubeGeometry(curve, 28, radius, 10, false);
    const mat = new T.MeshStandardMaterial({
      color,
      roughness: 0.35,
      metalness: 0.45,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? 0.4 : 0
    });
    return { mesh: new T.Mesh(geo, mat), curve };
  }

  function buildAutoModule(mode) {
    let apiRef = null;
    let viewMode = 'car';
    let paintId = 'nardo';
    let showCurrent = mode === 'autoelectric';
    let motionOn = true;
    let xrayLocal = false;
    let bodyPaintMats = [];
    let currentParticles = [];
    let currentCurves = [];
    let rotatingObjects = [];
    let bouncingObjects = [];

    function applyPaint(id) {
      paintId = id;
      const pc = PAINT_COLORS.find(c => c.id === id) || PAINT_COLORS[0];
      bodyPaintMats.forEach(m => {
        m.color.setHex(pc.hex);
        m.needsUpdate = true;
      });
    }

    function renderPanel() {
      if (!apiRef) return;
      const body = apiRef.getPanelBody();
      const isCar = viewMode === 'car';

      const subTabsHtml = `
        <div class="s3d-sec-label"><span>Стенд и агрегаты</span></div>
        <div class="s3d-tray">
          ${SUB_VIEWS.map(sv => `<button type="button" class="s3d-tray-btn ${viewMode === sv.id ? 'is-active' : ''}" data-cad-view="${sv.id}">${sv.label}</button>`).join('')}
        </div>
      `;

      const sv = SUB_VIEWS.find(x => x.id === viewMode) || SUB_VIEWS[0];
      const ctrlHtml = isCar ? `
        <div class="s3d-ctrl-card">
          <div class="s3d-ctrl-row">
            <span>Цвет кузова</span>
            <div class="s3d-swatches">
              ${PAINT_COLORS.map(c => `<button type="button" class="s3d-swatch ${paintId === c.id ? 'is-active' : ''}" style="background:#${c.hex.toString(16).padStart(6, '0')};" data-car-paint="${c.id}" title="${c.label}" aria-label="${c.label}"></button>`).join('')}
            </div>
          </div>
          <div class="s3d-ctrl-row">
            <span>Поток тока 12В / CAN</span>
            <button type="button" class="s3d-switch ${showCurrent ? 'is-on' : ''}" id="s3d-cad-curr" role="switch" aria-checked="${showCurrent}" aria-label="Показать ток 12В и CAN"></button>
          </div>
        </div>
      ` : `
        <div class="s3d-telemetry-grid">
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${sv.tel1k || 'Параметр'}</span>
            <span class="s3d-tel-v">${sv.tel1v || 'Норма'}</span>
          </div>
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${sv.tel2k || 'Допуск'}</span>
            <span class="s3d-tel-v">${sv.tel2v || 'ГОСТ'}</span>
          </div>
        </div>
        <div class="s3d-ctrl-card">
          <div class="s3d-ctrl-row">
            <span>${sv.switchLabel || 'Анимация работы'}</span>
            <button type="button" class="s3d-switch ${motionOn ? 'is-on' : ''}" id="s3d-cad-motion" role="switch" aria-checked="${motionOn}" aria-label="${sv.switchLabel || 'Анимация работы'}"></button>
          </div>
          ${sv.hasXray ? `
          <div class="s3d-ctrl-row">
            <span>Прозрачный корпус (Рентген)</span>
            <button type="button" class="s3d-switch ${xrayLocal ? 'is-on' : ''}" id="s3d-cad-xray" role="switch" aria-checked="${xrayLocal}" aria-label="Прозрачный корпус"></button>
          </div>` : ''}
        </div>
      `;

      apiRef.renderDefaultInspector(body, { topHtml: subTabsHtml + ctrlHtml });

      body.querySelectorAll('[data-cad-view]').forEach(btn => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-cad-view');
          if (next !== viewMode) {
            viewMode = next;
            xrayLocal = false;
            apiRef.loadProfession(mode);
          }
        });
      });

      body.querySelectorAll('[data-car-paint]').forEach(btn => {
        btn.addEventListener('click', () => {
          applyPaint(btn.getAttribute('data-car-paint'));
          renderPanel();
        });
      });

      const cBtn = document.getElementById('s3d-cad-curr');
      if (cBtn) cBtn.addEventListener('click', () => {
        showCurrent = !showCurrent;
        currentParticles.forEach(p => { p.mesh.visible = showCurrent; });
        renderPanel();
      });

      const mBtn = document.getElementById('s3d-cad-motion');
      if (mBtn) mBtn.addEventListener('click', () => {
        motionOn = !motionOn;
        renderPanel();
      });

      const xBtn = document.getElementById('s3d-cad-xray');
      if (xBtn) xBtn.addEventListener('click', () => {
        xrayLocal = !xrayLocal;
        apiRef.setXRay(xrayLocal);
        renderPanel();
      });
    }

    function mountFullCar(api) {
      const T = api.THREE;
      const root = api.root;
      let disposed = false;

      api.setBadge(mode === 'autoelectric'
        ? 'Автоэлектрика · Реальная 3D Audi RS · Жгуты 12В & CAN'
        : 'Автомеханика · Реальная 3D Audi RS · Полная разборка');
      api.setPanelHeader(
        mode === 'autoelectric' ? 'Audi RS · Автоэлектрика' : 'Audi RS · Автомеханика',
        'Интерактивная 3D-разборка кузова, салона и агрегатов'
      );

      // Smooth 3D Exhaust, Fuel/Coolant Pipes & 12V/CAN Wiring Harness inside the Audi RS chassis
      const pipesGrp = new T.Group();
      const cableDefs = [
        { pts: [[0.42, 0.56, 1.48], [0.46, 0.34, 0.25], [0.22, 0.48, -1.35]], r: 0.014, col: 0xef4444, em: 0xdc2626 }, // +12V Power
        { pts: [[-0.42, 0.56, 1.48], [-0.46, 0.34, 0.25], [-0.22, 0.48, -1.35]], r: 0.012, col: 0x38bdf8, em: 0x0284c7 }, // CAN Bus
        { pts: [[0.42, 0.56, 1.48], [0, 0.54, 1.9], [-0.42, 0.56, 1.48]], r: 0.011, col: 0x22c55e, em: 0x16a34a }, // Front Lighting/Fuel
        { pts: [[0.24, 0.48, 1.25], [0.26, 0.24, 0.3], [0.48, 0.28, -1.85], [0.54, 0.32, -2.18]], r: 0.032, col: 0xcbd5e1, em: 0x000000 }, // RS Exhaust R
        { pts: [[-0.24, 0.48, 1.25], [-0.26, 0.24, 0.3], [-0.48, 0.28, -1.85], [-0.54, 0.32, -2.18]], r: 0.032, col: 0xcbd5e1, em: 0x000000 } // RS Exhaust L
      ];
      cableDefs.forEach((cd, idx) => {
        const res = makeTube(T, cd.pts, cd.r, cd.col, cd.em);
        pipesGrp.add(res.mesh);
        if (idx < 3) currentCurves.push({ curve: res.curve, color: cd.col });
      });
      currentCurves.forEach((cc, idx) => {
        const mGeo = new T.SphereGeometry(0.028, 10, 10);
        const mMat = new T.MeshBasicMaterial({ color: cc.color });
        for (let k = 0; k < 2; k++) {
          const m = new T.Mesh(mGeo, mMat);
          m.visible = showCurrent;
          pipesGrp.add(m);
          currentParticles.push({ mesh: m, curve: cc.curve, phase: (idx * 0.22 + k * 0.5) % 1 });
        }
      });
      root.add(pipesGrp);
      api.registerPart({
        id: 'cad_pipes_wiring', name: 'Выхлоп RS, топливные трубки и жгуты 12В / CAN', category: 'Магистрали и проводка',
        spec: 'Двойной тракт Ø70 мм · +12В · CAN 500 кбит/с',
        desc: 'Проходит от переднего моторного отсека Audi RS под всем днищем до задних насадок и фонарей.',
        group: pipesGrp, explodeVec: [0, -0.55, -0.35]
      });

      // Load REAL high-poly 30,562-poly sculpted Audi RS GLB and split by material into real detachable assemblies!
      api.loadGLB('assets/photoreal/audi_rs/audi_rs.glb').then((gltfScene) => {
        if (disposed || !api.root) return;
        gltfScene.updateMatrixWorld(true);
        const b0 = new T.Box3().setFromObject(gltfScene);
        const sz = b0.getSize(new T.Vector3());
        const scale = 4.65 / Math.max(sz.x, sz.y, sz.z, 0.01);
        gltfScene.scale.setScalar(scale);
        gltfScene.updateMatrixWorld(true);
        const b1 = new T.Box3().setFromObject(gltfScene);
        const c1 = b1.getCenter(new T.Vector3());
        gltfScene.position.set(-c1.x, -b1.min.y, -c1.z);
        gltfScene.updateMatrixWorld(true);

        const groups = {
          body: new T.Group(),
          glass: new T.Group(),
          lights: new T.Group(),
          trim: new T.Group(),
          cabin: new T.Group(),
          wheels: new T.Group(),
          brakes: new T.Group(),
          suspension: new T.Group()
        };
        Object.values(groups).forEach(g => root.add(g));

        const meshes = [];
        gltfScene.traverse(obj => { if (obj.isMesh) meshes.push(obj); });

        meshes.forEach(mesh => {
          const matName = ((mesh.material && mesh.material.name) || '').toUpperCase();
          if (matName.includes('CAR_BODY_PAINT') || matName.includes('BODY_NUMBER')) {
            if (matName.includes('CAR_BODY_PAINT') && mesh.material) {
              mesh.material = mesh.material.clone();
              mesh.material.roughness = 0.22;
              mesh.material.metalness = 0.55;
              if (mesh.material.color) bodyPaintMats.push(mesh.material);
            }
            groups.body.attach(mesh);
          } else if (matName.includes('WINDOW_GLASS')) {
            groups.glass.attach(mesh);
          } else if (matName.includes('LIGHTS')) {
            groups.lights.attach(mesh);
          } else if (matName.includes('CABIN')) {
            groups.cabin.attach(mesh);
          } else if (matName.includes('TARMAC_')) {
            groups.wheels.attach(mesh);
          } else if (matName.includes('DISCS') || matName.includes('CALIPER')) {
            groups.brakes.attach(mesh);
          } else if (matName.includes('SUSPENSION')) {
            groups.suspension.attach(mesh);
          } else {
            groups.trim.attach(mesh);
          }
        });

        applyPaint(paintId);

        api.registerPart({ id: 'audi_body', name: 'Кузов Audi RS (Реальная 3D-оболочка)', category: 'Кузов (Экстерьер)', spec: '4.65 м · Clearcoat PBR · 5 цветов RS', desc: 'Высокополигональный скульптурный кузов Audi RS. Снимите кузов или включите «Рентген», чтобы увидеть салон, двигатель, КПП и проводку.', group: groups.body, explodeVec: [0, 1.55, 0], isShell: true });
        api.registerPart({ id: 'audi_glass', name: 'Остекление Audi RS (Лобовое, боковые, заднее)', category: 'Кузов · Стёкла', spec: 'Триплекс · Тонировка UV', desc: 'Реальное изогнутое остекление кузова Audi.', group: groups.glass, explodeVec: [0, 1.95, 0.15], isShell: true });
        api.registerPart({ id: 'audi_lights', name: 'Передняя и задняя оптика Audi LED', category: 'Автоэлектрика · Оптика', spec: '12 В · Би-ксенон + LED DRL', desc: 'Фирменные передние фары и задние фонари Audi RS.', group: groups.lights, explodeVec: [0, 0.6, 1.35] });
        api.registerPart({ id: 'audi_trim', name: 'Решётка Singleframe, кольца Audi, обвес и днище', category: 'Аэродинамика', spec: 'Хром + матовый диффузор RS', desc: 'Решётка радиатора, шильдики, молдинги, выхлопные насадки и защита днища.', group: groups.trim, explodeVec: [0, 0.45, 0.95], isShell: true });
        api.registerPart({ id: 'audi_cabin', name: 'Салон Audi RS (Спортивные сиденья, торпедо, руль)', category: 'Интерьер', spec: 'Кожа · Кокпит Audi RS', desc: 'Детализированный салон, полностью видимый при снятии кузова или в режиме «Рентген».', group: groups.cabin, explodeVec: [0, 0.95, 0.15] });
        api.registerPart({ id: 'audi_wheels', name: 'Колёса и шины Audi RS (4 шт. в сборе)', category: 'Колёса и шины', spec: 'Кованые диски RS · Затяжка 120 Н·м', desc: 'Снимите колёса, чтобы открыть прямой доступ к тормозным дискам, суппортам и подвеске.', group: groups.wheels, explodeVec: [0, -0.35, 0.65] });
        api.registerPart({ id: 'audi_brakes', name: 'Тормозные диски и суппорты Audi RS', category: 'Автомеханика · Тормоза', spec: 'Перфорированные диски · Многопоршневые суппорты', desc: 'Тормозные механизмы всех четырёх колёс (подробная разборка до колодок — во вкладке «Тормоза»).', group: groups.brakes, explodeVec: [0, -0.15, 0.35] });
        api.registerPart({ id: 'audi_suspension', name: 'Подвеска, амортизаторы и рычаги Audi RS', category: 'Автомеханика · Ходовая', spec: 'Многорычажная подвеска RS Sport', desc: 'Элементы передней и задней подвески (разборка по деталям — во вкладке «Подвеска»).', group: groups.suspension, explodeVec: [0, -0.45, 0.15] });

        if (mode === 'autoelectric') api.setXRay(true);
        renderPanel();
      }).catch(() => {});

      // Mount REAL CAD Engine under the FRONT hood of Audi RS!
      api.loadGLB('assets/models/mech-cylinder.glb').then((engScene) => {
        if (disposed || !api.root) return;
        const b = new T.Box3().setFromObject(engScene);
        const s = 0.88 / Math.max(b.getSize(new T.Vector3()).length(), 0.01);
        engScene.scale.setScalar(s);
        const c = new T.Box3().setFromObject(engScene).getCenter(new T.Vector3());
        engScene.position.set(-c.x, 0.62 - c.y, 1.38 - c.z);
        const wrap = new T.Group();
        wrap.add(engScene);
        root.add(wrap);
        api.registerPart({
          id: 'cad_car_engine', name: 'Двигатель ДВС под капотом Audi RS (CAD)', category: 'Автомеханика · Двигатель',
          spec: 'Откройте вкладку «ДВС (19 дет.)» для разборки до поршней и болтов!',
          desc: 'Настоящая CAD-сборка двигателя в переднем моторном отсеке Audi RS.',
          group: wrap, explodeVec: [0, 1.15, 0.65]
        });
        renderPanel();
      }).catch(() => {});

      api.loadGLB('assets/models/mech-transmission.glb').then((gbScene) => {
        if (disposed || !api.root) return;
        const b = new T.Box3().setFromObject(gbScene);
        const s = 0.68 / Math.max(b.getSize(new T.Vector3()).length(), 0.01);
        gbScene.scale.setScalar(s);
        const c = new T.Box3().setFromObject(gbScene).getCenter(new T.Vector3());
        gbScene.position.set(-c.x, 0.44 - c.y, 0.55 - c.z);
        const wrap = new T.Group();
        wrap.add(gbScene);
        root.add(wrap);
        api.registerPart({
          id: 'cad_car_gearbox', name: 'КПП Quattro (Реальная CAD-модель)', category: 'Автомеханика · Трансмиссия',
          spec: 'Откройте вкладку «КПП» для разборки валов и синхронизаторов!',
          desc: 'Реальная 3D CAD-модель коробки передач за двигателем Audi RS.',
          group: wrap, explodeVec: [0, -0.45, 0.25]
        });
        renderPanel();
      }).catch(() => {});

      api.setCameraView([4.3, 2.15, 4.3], [0, 0.65, 0]);
      return () => { disposed = true; };
    }

    function mountCadAssembly(api, subView) {
      const T = api.THREE;
      const root = api.root;
      let disposed = false;

      api.setBadge(`Автомеханика · 3D CAD: ${subView.title || subView.label}`);
      api.setPanelHeader(
        subView.title || `3D CAD · ${subView.label}`,
        subView.sub || 'Интерактивная разборка узла по деталям'
      );

      api.loadGLB(subView.glb).then((gltfScene) => {
        if (disposed || !api.root) return;
        gltfScene.updateMatrixWorld(true);
        const b0 = new T.Box3().setFromObject(gltfScene);
        const sz = b0.getSize(new T.Vector3());
        const scale = 2.1 / Math.max(sz.x, sz.y, sz.z, 0.01);
        gltfScene.scale.setScalar(scale);
        gltfScene.updateMatrixWorld(true);
        const b1 = new T.Box3().setFromObject(gltfScene);
        const c1 = b1.getCenter(new T.Vector3());
        gltfScene.position.set(-c1.x, 1.05 - c1.y, -c1.z);
        gltfScene.updateMatrixWorld(true);

        // Extract every named mesh into its own independently removable 3D Group!
        const childrenToExtract = [];
        gltfScene.traverse((obj) => {
          if (obj.isMesh && obj.name) childrenToExtract.push(obj);
        });

        let boltCount = 0;
        const boltsGroup = new T.Group();

        childrenToExtract.forEach((mesh, idx) => {
          const key = mesh.name;
          if (key.startsWith('part_bolt_')) {
            if (boltCount === 0) root.add(boltsGroup);
            boltsGroup.attach(mesh);
            boltCount++;
            return;
          }
          const g = new T.Group();
          root.add(g);
          g.attach(mesh);

          const meta = CAD_PART_META[key] || {
            name: key.replace(/^part_/, '').replace(/_/g, ' '),
            cat: subView.label,
            spec: 'CAD-узел АМК',
            desc: 'Съемная деталь узла.',
            exp: [((idx % 3) - 1) * 0.55, 0.35 + (idx % 2) * 0.4, 0.25]
          };

          if (key === 'part_crankshaft' || key === 'part_camshaft_intake' || key === 'part_camshaft_exhaust' || key === 'part_chra_cartridge' || key === 'part_input_shaft' || key === 'part_output_shaft' || key === 'part_synchro_hub' || key === 'part_differential' || key === 'part_brake_rotor' || key === 'part_wheel_hub') {
            rotatingObjects.push({ obj: mesh, axis: key.includes('rotor') || key.includes('hub') ? 'x' : 'z', speed: key.includes('chra') ? 7.5 : (key.includes('camshaft') ? 1.6 : 3.2) });
          }
          if (key === 'part_piston_01' || key === 'part_piston_02' || key === 'part_coil_spring' || key === 'part_shock_absorber') {
            bouncingObjects.push({ obj: mesh, baseY: mesh.position.y, amp: key.includes('piston') ? 0.045 : 0.055, phase: key.endsWith('02') ? Math.PI : 0 });
          }

          api.registerPart({
            id: key,
            name: meta.name,
            category: meta.cat,
            spec: meta.spec,
            desc: meta.desc,
            group: g,
            explodeVec: meta.exp,
            isShell: !!meta.isShell
          });
        });

        if (boltCount > 0) {
          api.registerPart({
            id: 'part_head_bolts',
            name: `Болты крепления ГБЦ (${boltCount} шт.)`,
            category: 'Крепёж ГБЦ',
            spec: 'Схема затяжки «улиткой» от центра · 40 Н·м + 2×90°',
            desc: 'Высокопрочные болты ГБЦ, затягиваются строго в определённой последовательности от центра к краям.',
            group: boltsGroup,
            explodeVec: [0, 1.65, 0]
          });
        }

        if (api.parts.length) api.selectPart(api.parts[0].id, false);
        renderPanel();
      }).catch(() => {});

      api.setCameraView([2.6, 1.85, 2.75], [0, 1.05, 0]);
      return () => { disposed = true; };
    }

    let cleanupFn = null;

    function mount(api) {
      apiRef = api;
      bodyPaintMats = [];
      currentParticles = [];
      currentCurves = [];
      rotatingObjects = [];
      bouncingObjects = [];
      showCurrent = mode === 'autoelectric';

      const sv = SUB_VIEWS.find(x => x.id === viewMode) || SUB_VIEWS[0];
      if (sv.id === 'car') cleanupFn = mountFullCar(api);
      else cleanupFn = mountCadAssembly(api, sv);

      api.addAnimCallback((dt, elapsed) => {
        if (showCurrent && currentParticles.length) {
          currentParticles.forEach(cp => {
            const t = (elapsed * 0.55 + cp.phase) % 1;
            cp.mesh.position.copy(cp.curve.getPointAt(t));
          });
        }
        if (motionOn && viewMode !== 'car') {
          rotatingObjects.forEach(r => {
            r.obj.rotation[r.axis] -= dt * r.speed;
          });
          bouncingObjects.forEach(b => {
            b.obj.position.y = b.baseY + Math.sin(elapsed * 3.2 + b.phase) * b.amp;
          });
        }
      });

      renderPanel();
    }

    return {
      mount,
      dispose: () => { if (typeof cleanupFn === 'function') cleanupFn(); cleanupFn = null; },
      onSelectPart: () => renderPanel(),
      onPartsChanged: () => renderPanel(),
      resetCamera: () => {
        if (!apiRef) return;
        if (viewMode === 'car') apiRef.setCameraView([4.3, 2.15, 4.3], [0, 0.65, 0]);
        else apiRef.setCameraView([2.6, 1.85, 2.75], [0, 1.05, 0]);
      }
    };
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('automechanic', buildAutoModule('automechanic'));
    window.AMKStudio3D.registerModule('autoelectric', buildAutoModule('autoelectric'));
  }
})();
