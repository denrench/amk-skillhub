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
    { id: 'car', label: 'Автомобиль', glb: 'assets/photoreal/ferrari_gt/ferrari.glb' },
    { id: 'engine', label: 'ДВС (19 дет.)', glb: 'assets/models/mech-cylinder.glb' },
    { id: 'turbo', label: 'Турбина', glb: 'assets/models/mech-turbo.glb' },
    { id: 'gearbox', label: 'КПП', glb: 'assets/models/mech-transmission.glb' },
    { id: 'brakes', label: 'Тормоза', glb: 'assets/models/mech-brakes.glb' },
    { id: 'suspension', label: 'Подвеска', glb: 'assets/models/mech-suspension.glb' }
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
    let bodyPaintMats = [];
    let currentParticles = [];
    let currentCurves = [];
    let rotatingObjects = [];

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
        <div class="s3d-status-bar"><strong>Выберите 3D CAD-узел (Реальная геометрия):</strong></div>
        <div class="s3d-tool-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">
          ${SUB_VIEWS.map(sv => `<button type="button" class="s3d-tool-btn ${viewMode === sv.id ? 'is-active' : ''}" data-cad-view="${sv.id}">${sv.label}</button>`).join('')}
        </div>
      `;

      const paintHtml = isCar ? `
        <div class="s3d-design-row" style="justify-content:space-between;">
          <span style="font-size:0.74rem;color:var(--muted);">Цвет кузова:</span>
          <div class="s3d-swatches">
            ${PAINT_COLORS.map(c => `<button type="button" class="s3d-swatch ${paintId === c.id ? 'is-active' : ''}" style="background:#${c.hex.toString(16).padStart(6, '0')};" data-car-paint="${c.id}" title="${c.label}" aria-label="${c.label}"></button>`).join('')}
          </div>
        </div>
      ` : '';

      const elecToggle = isCar ? `
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <button type="button" class="s3d-btn ${showCurrent ? 'primary' : ''}" id="s3d-cad-curr">${showCurrent ? 'Ток 12В / CAN: ВКЛ' : 'Показать ток 12В / CAN'}</button>
        </div>
      ` : '';

      apiRef.renderDefaultInspector(body, { topHtml: subTabsHtml + paintHtml + elecToggle });

      body.querySelectorAll('[data-cad-view]').forEach(btn => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-cad-view');
          if (next !== viewMode) {
            viewMode = next;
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
    }

    function mountFullCar(api) {
      const T = api.THREE;
      const root = api.root;
      let disposed = false;

      api.setBadge(mode === 'autoelectric'
        ? 'Автоэлектрика · Реальный 3D CAD Автомобиль · Жгуты 12В & CAN'
        : 'Автомеханика · Реальный 3D CAD Автомобиль · Полная разборка');
      api.setPanelHeader(
        mode === 'autoelectric' ? 'Реальный 3D Авто · Автоэлектрика' : 'Реальный 3D Авто · Автомеханика',
        'Настоящая высокополигональная 3D-модель: снимайте кузов, стёкла, салон, 4 колеса и CAD-агрегаты'
      );

      // Smooth 3D Exhaust, Fuel/Coolant Pipes & 12V/CAN Wiring Harness inside the chassis
      const pipesGrp = new T.Group();
      const cableDefs = [
        { pts: [[0.38, 0.45, 1.35], [0.42, 0.34, 0.25], [0.22, 0.52, -0.78]], r: 0.015, col: 0xef4444, em: 0xdc2626 }, // +12V Power
        { pts: [[-0.38, 0.45, 1.35], [-0.42, 0.34, 0.25], [-0.22, 0.54, -0.78]], r: 0.013, col: 0x38bdf8, em: 0x0284c7 }, // CAN Bus
        { pts: [[0.38, 0.45, 1.35], [0, 0.48, 1.68], [-0.38, 0.45, 1.35]], r: 0.011, col: 0x22c55e, em: 0x16a34a }, // Front Lighting/Fuel
        { pts: [[0.28, 0.5, -0.82], [0.32, 0.34, -1.55], [0.18, 0.33, -2.08]], r: 0.032, col: 0xcbd5e1, em: 0x000000 }, // Titanium Exhaust R
        { pts: [[-0.28, 0.5, -0.82], [-0.32, 0.34, -1.55], [-0.18, 0.33, -2.08]], r: 0.032, col: 0xcbd5e1, em: 0x000000 } // Titanium Exhaust L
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
        id: 'cad_pipes_wiring', name: 'Выхлопная магистраль, трубки и жгуты 12В / CAN', category: 'Магистрали и проводка',
        spec: 'Титан Ø70 мм · Силовой +12В · Шина CAN 500 кбит/с',
        desc: 'Полная прокладка выпускного тракта, топливных трубок и жгутов питания от переднего отсека к двигателю.',
        group: pipesGrp, explodeVec: [0, -0.45, -0.5]
      });

      // Load REAL sculpted ferrari.glb and split into real detachable assemblies!
      api.loadGLB('assets/photoreal/ferrari_gt/ferrari.glb').then((gltfScene) => {
        if (disposed || !api.root) return;
        gltfScene.updateMatrixWorld(true);
        const b0 = new T.Box3().setFromObject(gltfScene);
        const sz = b0.getSize(new T.Vector3());
        const scale = 4.53 / Math.max(sz.x, sz.y, sz.z, 0.01);
        gltfScene.scale.setScalar(scale);
        gltfScene.updateMatrixWorld(true);
        const b1 = new T.Box3().setFromObject(gltfScene);
        const c1 = b1.getCenter(new T.Vector3());

        const pivot = new T.Group();
        pivot.rotation.y = Math.PI; // Nose faces +Z
        gltfScene.position.set(-c1.x, -b1.min.y, -c1.z);
        pivot.add(gltfScene);
        pivot.updateMatrixWorld(true);

        // Helper to extract named nodes into a world-aligned removable Group
        function extractNodes(names) {
          const g = new T.Group();
          root.add(g);
          names.forEach(n => {
            const obj = gltfScene.getObjectByName(n);
            if (obj) g.attach(obj);
          });
          return g;
        }

        // 1. REAL SCULPTED BODY SHELL (Paintable!)
        const bodyGrp = extractNodes(['body', 'blue']);
        bodyGrp.traverse(obj => {
          if (obj.isMesh && obj.material) {
            obj.material = obj.material.clone();
            if (obj.material.color) bodyPaintMats.push(obj.material);
          }
        });
        applyPaint(paintId);

        // 2. GLASS & WINDSHIELD
        const glassGrp = extractNodes(['glass', 'wipers']);

        // 3. OPTICS (Headlights + Taillights + LEDs)
        const opticsGrp = extractNodes(['lights', 'lights_red', 'leds']);

        // 4. CARBON AERO, GRILLES & TRIM
        const aeroGrp = extractNodes(['grills', 'carbon_fibre_trim', 'carbon fibre', 'trim', 'yellow_trim', 'chrome', 'plastic_gray', 'metal']);

        // 5. REAL LEATHER COCKPIT INTERIOR
        const interiorGrp = extractNodes(['leather', 'interior_dark', 'carpet', 'interior_light']);

        // 6. BRAKE CALIPERS
        const calGrp = extractNodes(['brakes']);

        // 7–10. FOUR REAL INDIVIDUAL WHEELS
        const wFL = extractNodes(['wheel_fl']);
        const wFR = extractNodes(['wheel_fr']);
        const wRL = extractNodes(['wheel_rl']);
        const wRR = extractNodes(['wheel_rr']);

        api.registerPart({ id: 'cad_body', name: 'Кузов (Высокополигональная оболочка)', category: 'Кузов (Экстерьер)', spec: 'Аэродинамический кузов · Clearcoat PBR', desc: 'Реальный скульптурный кузов автомобиля. Снимите кузов или включите «Рентген», чтобы увидеть салон, двигатель, КПП и проводку.', group: bodyGrp, explodeVec: [0, 1.55, 0], isShell: true });
        api.registerPart({ id: 'cad_glass', name: 'Остекление (Лобовое, боковые и крышка мотора)', category: 'Кузов · Стёкла', spec: 'Триплекс + закалённое стекло', desc: 'Панорамное остекление кабины и прозрачный кожух моторного отсека.', group: glassGrp, explodeVec: [0, 1.95, 0.15], isShell: true });
        api.registerPart({ id: 'cad_aero', name: 'Решётки, карбоновый обвес и диффузор', category: 'Аэродинамика', spec: 'Карбон · Воздухозаборники', desc: 'Решётки радиаторов, карбоновые накладки, диффузор и молдинги.', group: aeroGrp, explodeVec: [0, 0.55, 1.05], isShell: true });
        api.registerPart({ id: 'cad_optics', name: 'Передняя и задняя LED-оптика', category: 'Автоэлектрика · Оптика', spec: '12 В · Би-ксенон / LED DRL', desc: 'Полный комплект передних фар и задних светодиодных фонарей.', group: opticsGrp, explodeVec: [0, 0.65, 1.35] });
        api.registerPart({ id: 'cad_interior', name: 'Салон: кожаные сиденья, торпедо и руль', category: 'Интерьер', spec: 'Кожа · Спортивные ковши · Приборная панель', desc: 'Детализированный салон автомобиля — виден при снятии кузова или в режиме «Рентген».', group: interiorGrp, explodeVec: [0, 0.95, 0.2] });
        api.registerPart({ id: 'cad_calipers', name: 'Суппорты и тормозные механизмы', category: 'Автомеханика · Тормоза', spec: 'Перфорированные диски · Brembo', desc: 'Высокоэффективные тормозные суппорты на всех 4 колёсах (для разборки до колодок откройте вкладку «Тормоза»).', group: calGrp, explodeVec: [0, -0.25, 0.3] });
        api.registerPart({ id: 'cad_wfl', name: 'Колесо переднее левое (Шина + Кованый диск)', category: 'Колёса', spec: 'Затяжка 115 Н·м · 2.2 бар', desc: 'Снимите колесо (двойной клик) для доступа к тормозному узлу и подвеске.', group: wFL, explodeVec: [1.1, 0, 0.2] });
        api.registerPart({ id: 'cad_wfr', name: 'Колесо переднее правое (Шина + Кованый диск)', category: 'Колёса', spec: 'Затяжка 115 Н·м · 2.2 бар', desc: 'Снимите колесо для осмотра тормозного диска и ступицы.', group: wFR, explodeVec: [-1.1, 0, 0.2] });
        api.registerPart({ id: 'cad_wrl', name: 'Колесо заднее левое (Шина + Кованый диск)', category: 'Колёса', spec: 'Затяжка 115 Н·м · 2.4 бар', desc: 'Ведущее заднее колесо с широким профилем шины.', group: wRL, explodeVec: [1.1, 0, -0.2] });
        api.registerPart({ id: 'cad_wrr', name: 'Колесо заднее правое (Шина + Кованый диск)', category: 'Колёса', spec: 'Затяжка 115 Н·м · 2.4 бар', desc: 'Ведущее заднее колесо с широким профилем шины.', group: wRR, explodeVec: [-1.1, 0, -0.2] });

        if (mode === 'autoelectric') api.setXRay(true);
        renderPanel();
      }).catch(() => {});

      // Mount REAL CAD Engine & Gearbox inside the car's engine bay!
      api.loadGLB('assets/models/mech-cylinder.glb').then((engScene) => {
        if (disposed || !api.root) return;
        const b = new T.Box3().setFromObject(engScene);
        const s = 0.95 / Math.max(b.getSize(new T.Vector3()).length(), 0.01);
        engScene.scale.setScalar(s);
        const c = new T.Box3().setFromObject(engScene).getCenter(new T.Vector3());
        engScene.position.set(-c.x, 0.56 - c.y, -0.78 - c.z);
        const wrap = new T.Group();
        wrap.add(engScene);
        root.add(wrap);
        api.registerPart({
          id: 'cad_car_engine', name: 'Двигатель ДВС (Реальная CAD-модель внутри авто)', category: 'Автомеханика · Двигатель',
          spec: 'Откройте вкладку «ДВС (19 дет.)» для разборки до поршней и болтов!',
          desc: 'Настоящая CAD-сборка двигателя внутри моторного отсека автомобиля.',
          group: wrap, explodeVec: [0, 1.1, -0.55]
        });
        renderPanel();
      }).catch(() => {});

      api.loadGLB('assets/models/mech-transmission.glb').then((gbScene) => {
        if (disposed || !api.root) return;
        const b = new T.Box3().setFromObject(gbScene);
        const s = 0.72 / Math.max(b.getSize(new T.Vector3()).length(), 0.01);
        gbScene.scale.setScalar(s);
        const c = new T.Box3().setFromObject(gbScene).getCenter(new T.Vector3());
        gbScene.position.set(-c.x, 0.44 - c.y, -1.42 - c.z);
        const wrap = new T.Group();
        wrap.add(gbScene);
        root.add(wrap);
        api.registerPart({
          id: 'cad_car_gearbox', name: 'КПП и дифференциал (Реальная CAD-модель)', category: 'Автомеханика · Трансмиссия',
          spec: 'Откройте вкладку «КПП» для разборки валов и синхронизаторов!',
          desc: 'Реальная 3D CAD-модель коробки передач в блоке с задним дифференциалом.',
          group: wrap, explodeVec: [0, -0.35, -1.05]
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

      api.setBadge(`Автомеханика · 3D CAD Стенд: ${subView.label}`);
      api.setPanelHeader(
        `3D CAD Разборка · ${subView.label}`,
        'Настоящая многодетальная CAD-модель — кликайте по любой детали или двигайте «Взрыв-схему»'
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

          if (key === 'part_crankshaft' || key === 'part_input_shaft' || key === 'part_brake_rotor') {
            rotatingObjects.push(g);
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
