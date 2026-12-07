/**
 * AMK SkillHub × NyVor · 3D Studio: Disassemblable Refrigeration & HVAC Prototypes
 * Two selectable authentic disassemblable models:
 *  1) Two-Chamber No Frost Household Refrigerator (R600a)
 *  2) Industrial Condensing Unit / KKB (R410A)
 * Includes live animated thermodynamic refrigerant cycle particles & telemetry.
 */
(function () {
  'use strict';

  let apiRef = null;
  let activeModel = 'fridge'; // 'fridge' | 'kkb'
  let showCycle = true;
  let compressorOn = true;
  let spinningFans = [];
  let flowParticles = [];

  function makeCoilTube(T, pts, radius, color, emissive) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.TubeGeometry(curve, 64, radius, 8, false);
    const mat = new T.MeshStandardMaterial({
      color,
      roughness: 0.35,
      metalness: 0.78,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? 0.3 : 0
    });
    return { mesh: new T.Mesh(geo, mat), curve };
  }

  function renderPanel() {
    if (!apiRef) return;
    const body = apiRef.getPanelBody();
    const isFridge = activeModel === 'fridge';
    const topHtml = `
      <div class="s3d-seg" role="group" aria-label="Выбор холодильной установки">
        <button type="button" class="${isFridge ? 'is-active' : ''}" data-hvac-model="fridge">Холодильник No Frost</button>
        <button type="button" class="${!isFridge ? 'is-active' : ''}" data-hvac-model="kkb">Холод. агрегат ККБ</button>
      </div>
      <div class="s3d-telemetry-grid">
        <div class="s3d-tel-box">
          <span class="s3d-tel-k">${isFridge ? 'Хладагент / Камеры' : 'Хладагент / HP'}</span>
          <span class="s3d-tel-v">${isFridge ? 'R600a · +4°C / -18°C' : 'R410A · 24.5 бар'}</span>
        </div>
        <div class="s3d-tel-box">
          <span class="s3d-tel-k">${isFridge ? 'Давление всас. (LP)' : 'Всасывание / Перегрев'}</span>
          <span class="s3d-tel-v">${isFridge ? (compressorOn ? '-0.4 бар (вакуум)' : '2.1 бар (стоянка)') : (compressorOn ? '8.2 бар · ΔT 6 K' : '15.0 бар')}</span>
        </div>
      </div>
      <div class="s3d-ctrl-card">
        <div class="s3d-ctrl-row">
          <span>Компрессор установки</span>
          <button type="button" class="s3d-switch ${compressorOn ? 'is-on' : ''}" id="s3d-hvac-comp" role="switch" aria-checked="${compressorOn}" aria-label="Компрессор"></button>
        </div>
        <div class="s3d-ctrl-row">
          <span>Цикл хладагента (Фреон)</span>
          <button type="button" class="s3d-switch ${showCycle ? 'is-on' : ''}" id="s3d-hvac-cycle" role="switch" aria-checked="${showCycle}" aria-label="Цикл фреона"></button>
        </div>
      </div>
    `;
    apiRef.renderDefaultInspector(body, { topHtml });

    body.querySelectorAll('[data-hvac-model]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-hvac-model');
        if (next !== activeModel) {
          activeModel = next;
          apiRef.loadProfession('hvac');
        }
      });
    });
    const cBtn = document.getElementById('s3d-hvac-comp');
    if (cBtn) cBtn.addEventListener('click', () => { compressorOn = !compressorOn; renderPanel(); });
    const fBtn = document.getElementById('s3d-hvac-cycle');
    if (fBtn) fBtn.addEventListener('click', () => {
      showCycle = !showCycle;
      flowParticles.forEach(fp => { fp.mesh.visible = showCycle; });
      renderPanel();
    });
  }

  function buildNoFrostFridge(api) {
    const T = api.THREE;
    const root = api.root;

    api.setBadge('HVAC · Разборный 3D Холодильник No Frost (R600a)');
    api.setPanelHeader('Холодильник No Frost · Полная разборка', 'Снимайте двери, испаритель, компрессор и изучайте контур хладагента');

    const whiteSteel = new T.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.35 });
    const innerLiner = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, metalness: 0.05 });
    const darkComp = new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.72 });
    const copperMat = new T.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.88 });
    const alumMat = new T.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.28, metalness: 0.8 });
    const glassShelfMat = new T.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.45 });
    const gasketMat = new T.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });

    // 1. OUTER INSULATED CABINET (Shell)
    const cabinet = new T.Group();
    // Back, left, right, top, bottom, mid divider
    const walls = [
      [1.1, 2.24, 0.08, 0, 1.14, -0.46],  // back
      [0.08, 2.24, 0.92, -0.51, 1.14, 0], // left
      [0.08, 2.24, 0.92, 0.51, 1.14, 0],  // right
      [1.1, 0.08, 0.92, 0, 2.22, 0],      // top
      [1.1, 0.08, 0.92, 0, 0.06, 0],      // bottom
      [0.98, 0.08, 0.84, 0, 0.92, 0.02]   // divider fridge / freezer
    ];
    walls.forEach(([w, h, d, x, y, z]) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), whiteSteel.clone());
      m.position.set(x, y, z);
      cabinet.add(m);
    });
    root.add(cabinet);
    api.registerPart({
      id: 'cabinet', name: 'Теплоизолированный корпус (ППУ-шкаф)', category: 'Корпус и изоляция',
      spec: 'Пенополиуретан 55 мм · Циклопентан',
      desc: 'Несущий металлический шкаф с заливкой пенополиуретаном для минимизации теплопритоков из помещения.',
      group: cabinet, explodeVec: [0, 0.5, -0.9], isShell: true
    });

    // 2. UPPER FRIDGE DOOR + MAGNETIC GASKET
    const fridgeDoor = new T.Group();
    const fdMain = new T.Mesh(new T.BoxGeometry(1.08, 1.24, 0.09), whiteSteel.clone());
    fdMain.position.set(0, 1.62, 0.51);
    fridgeDoor.add(fdMain);
    const fdHandle = new T.Mesh(new T.BoxGeometry(0.05, 0.44, 0.06), darkComp);
    fdHandle.position.set(-0.44, 1.48, 0.58);
    fridgeDoor.add(fdHandle);
    const fdGasket = new T.Mesh(new T.BoxGeometry(1.02, 1.18, 0.03), gasketMat);
    fdGasket.position.set(0, 1.62, 0.46);
    fridgeDoor.add(fdGasket);
    root.add(fridgeDoor);
    api.registerPart({
      id: 'fridge_door', name: 'Дверь холодильной камеры (+4°C) и уплотнитель', category: 'Корпус и герметичность',
      spec: 'Магнитный уплотнитель ПВХ · Потери ≤ 2 Вт',
      desc: 'Герметизирует верхнюю камеру. Нарушение прилегания магнитной резины ведёт к обмерзанию испарителя и перегреву компрессора.',
      group: fridgeDoor, explodeVec: [0.95, 0.2, 1.15], isShell: true
    });

    // 3. LOWER FREEZER DOOR
    const freezerDoor = new T.Group();
    const fzMain = new T.Mesh(new T.BoxGeometry(1.08, 0.86, 0.09), whiteSteel.clone());
    fzMain.position.set(0, 0.51, 0.51);
    freezerDoor.add(fzMain);
    const fzHandle = new T.Mesh(new T.BoxGeometry(0.05, 0.34, 0.06), darkComp);
    fzHandle.position.set(-0.44, 0.62, 0.58);
    freezerDoor.add(fzHandle);
    root.add(freezerDoor);
    api.registerPart({
      id: 'freezer_door', name: 'Дверь морозильной камеры (-18°C)', category: 'Корпус и герметичность',
      spec: 'Морозостойкий уплотнитель · Контур обогрева',
      desc: 'Закрывает низкотемпературную камеру. По периметру проёма проходит трубка обогрева против примерзания резины.',
      group: freezerDoor, explodeVec: [0.95, -0.2, 1.15], isShell: true
    });

    // 4. GLASS SHELVES & CRISPER
    const shelves = new T.Group();
    [1.3, 1.65, 1.98].forEach(y => {
      const sh = new T.Mesh(new T.BoxGeometry(0.92, 0.025, 0.72), glassShelfMat);
      sh.position.set(0, y, 0.02);
      shelves.add(sh);
    });
    const crisper = new T.Mesh(new T.BoxGeometry(0.88, 0.24, 0.68), glassShelfMat);
    crisper.position.set(0, 1.1, 0.04);
    shelves.add(crisper);
    root.add(shelves);
    api.registerPart({
      id: 'shelves', name: 'Стеклянные полки и зона свежести (FreshZone)', category: 'Внутренняя камера',
      spec: 'Закалённое стекло 4 мм · Нагрузка до 25 кг',
      desc: 'Организуют циркуляцию охлаждённого воздуха Multi-Airflow внутри холодильного отделения.',
      group: shelves, explodeVec: [0, 0.25, 1.2]
    });

    // 5. EVAPORATOR NO FROST + DEFROST HEATER + FAN
    const evap = new T.Group();
    const evapCore = new T.Mesh(new T.BoxGeometry(0.76, 0.42, 0.14), alumMat);
    evapCore.position.set(0, 0.56, -0.3);
    evap.add(evapCore);
    // Defrost heater loop
    const heater = makeCoilTube(T, [[-0.36, 0.36, -0.24], [0.36, 0.36, -0.24], [0.36, 0.72, -0.24], [-0.36, 0.72, -0.24]], 0.014, 0xf97316, 0xea580c).mesh;
    evap.add(heater);
    // No Frost fan above evaporator
    const nfFan = new T.Group();
    nfFan.position.set(0, 0.82, -0.26);
    for (let i = 0; i < 5; i++) {
      const b = new T.Mesh(new T.BoxGeometry(0.035, 0.12, 0.015), innerLiner);
      const a = (i / 5) * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0);
      b.rotation.z = a;
      nfFan.add(b);
    }
    evap.add(nfFan);
    spinningFans.push({ mesh: nfFan, axis: 'z', speed: 8.5 });
    root.add(evap);
    api.registerPart({
      id: 'evaporator_nofrost', name: 'Испаритель No Frost, ТЭН оттайки и вентилятор', category: 'Холодильный контур · Низкое давление',
      spec: 't° кипения -26°C · ТЭН 180 Вт · Датчик NTC',
      desc: 'В испарителе жидкий хладагент R600a кипит и забирает тепло. Вентилятор гонит холодный воздух по каналам, а ТЭН каждые 8 часов оттаивает иней.',
      group: evap, explodeVec: [-0.95, 0.15, 0.65]
    });

    // 6. HERMETIC COMPRESSOR + RELAY (Motor compartment bottom rear)
    const comp = new T.Group();
    const compBody = new T.Mesh(new T.CylinderGeometry(0.16, 0.17, 0.28, 24), darkComp);
    compBody.position.set(-0.22, 0.24, -0.28);
    comp.add(compBody);
    const compTop = new T.Mesh(new T.SphereGeometry(0.16, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), darkComp);
    compTop.position.set(-0.22, 0.38, -0.28);
    comp.add(compTop);
    const relay = new T.Mesh(new T.BoxGeometry(0.08, 0.09, 0.08), new T.MeshStandardMaterial({ color: 0x38bdf8 }));
    relay.position.set(-0.04, 0.24, -0.26);
    comp.add(relay);
    root.add(comp);
    api.registerPart({
      id: 'compressor', name: 'Герметичный инверторный компрессор + реле', category: 'Холодильный контур · Сердце системы',
      spec: 'R600a (изобутан) · 110 Вт · Обмотки 14–22 Ом',
      desc: 'Сжимает пары хладагента от низкого давления до давления конденсации и обеспечивает циркуляцию по замкнутому контуру.',
      group: comp, explodeVec: [-0.9, -0.15, -0.85]
    });

    // 7. REAR CONDENSER COIL (Конденсатор)
    const cond = new T.Group();
    const cPts = [];
    for (let i = 0; i < 7; i++) {
      const y = 0.55 + i * 0.24;
      const xStart = i % 2 === 0 ? -0.44 : 0.44;
      const xEnd = i % 2 === 0 ? 0.44 : -0.44;
      cPts.push([xStart, y, -0.56], [xEnd, y, -0.56]);
    }
    const condTube = makeCoilTube(T, cPts, 0.014, 0xef4444, 0xb91c1c);
    cond.add(condTube.mesh);
    root.add(cond);
    api.registerPart({
      id: 'condenser_coil', name: 'Решётка-конденсатор высокого давления', category: 'Холодильный контур · Сброс тепла',
      spec: 't° конденсации +45..+55°C · Давление 7–9 бар',
      desc: 'Охлаждает горячий газообразный хладагент после компрессора и переводит его в жидкое состояние, отдавая тепло воздуху комнаты.',
      group: cond, explodeVec: [0, 0.25, -1.25]
    });

    // 8. FILTER-DRIER & CAPILLARY TUBE
    const filterGrp = new T.Group();
    const drier = new T.Mesh(new T.CylinderGeometry(0.032, 0.022, 0.22, 16), copperMat);
    drier.position.set(0.36, 0.36, -0.52);
    filterGrp.add(drier);
    const capTube = makeCoilTube(T, [[0.36, 0.25, -0.52], [0.32, 0.38, -0.42], [0.18, 0.48, -0.34], [0, 0.52, -0.3]], 0.008, 0xf59e0b, 0xd97706);
    filterGrp.add(capTube.mesh);
    root.add(filterGrp);
    api.registerPart({
      id: 'filter_capillary', name: 'Медный фильтр-осушитель и капиллярная трубка', category: 'Холодильный контур · Дросселирование',
      spec: 'Силикагель/цеолит · Ø 0.7 мм · L = 2.4 м',
      desc: 'Фильтр удаляет влагу и частицы, а капиллярная трубка резко снижает давление жидкого фреона перед входом в испаритель.',
      group: filterGrp, explodeVec: [0.95, -0.1, -0.8]
    });

    // 9. ELECTRONIC CONTROL BOARD & DRIP PAN
    const board = new T.Group();
    const pcb = new T.Mesh(new T.BoxGeometry(0.28, 0.18, 0.03), new T.MeshStandardMaterial({ color: 0x059669, roughness: 0.45 }));
    pcb.position.set(0.28, 0.26, -0.26);
    board.add(pcb);
    const pan = new T.Mesh(new T.BoxGeometry(0.32, 0.08, 0.24), new T.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 }));
    pan.position.set(-0.22, 0.46, -0.28);
    board.add(pan);
    root.add(board);
    api.registerPart({
      id: 'control_board', name: 'Плата инверторного управления и ванночка конденсата', category: 'Автоматика и дренаж',
      spec: '220 В AC → 3-фазный ШИМ · Датчики NTC 10 кОм',
      desc: 'Управляет частотой вращения компрессора, циклами оттайки No Frost и контролирует температуру в обеих камерах.',
      group: board, explodeVec: [0.9, 0.25, -0.65]
    });

    // Refrigerant cycle animated loop
    const cycleCurve = new T.CatmullRomCurve3([
      new T.Vector3(-0.22, 0.34, -0.28), // Compressor out (hot red)
      new T.Vector3(-0.44, 0.55, -0.56), // Condenser bottom
      new T.Vector3(0.44, 1.75, -0.56),  // Condenser top
      new T.Vector3(0.36, 0.36, -0.52),  // Filter drier (orange)
      new T.Vector3(0.0, 0.56, -0.3),    // Evaporator (icy blue)
      new T.Vector3(-0.22, 0.34, -0.28)  // Back to suction
    ], true);
    for (let i = 0; i < 12; i++) {
      const m = new T.Mesh(new T.SphereGeometry(0.032, 10, 10), new T.MeshBasicMaterial({ color: 0x38bdf8 }));
      m.visible = showCycle;
      root.add(m);
      flowParticles.push({ mesh: m, curve: cycleCurve, phase: i / 12 });
    }

    api.setCameraView([3.1, 2.0, 3.2], [0, 1.1, 0]);
    api.selectPart('compressor', false);
  }

  function buildKKBUnit(api) {
    const T = api.THREE;
    const root = api.root;

    api.setBadge('HVAC · Разборный Холодильный Агрегат ККБ (R410A)');
    api.setPanelHeader('Промышленный агрегат ККБ · Полная разборка', 'Снимите кожух и решётку, чтобы разобрать компрессор, ТРВ и теплообменник');

    const sheetSteel = new T.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.65 });
    const darkComp = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.78 });
    const copperMat = new T.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.9 });
    const finMat = new T.MeshStandardMaterial({ color: 0x64748b, roughness: 0.48, metalness: 0.75 });
    const blueRecMat = new T.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.6 });

    // 1. BASE FRAME
    const base = new T.Group();
    const plate = new T.Mesh(new T.BoxGeometry(2.1, 0.1, 1.1), darkComp);
    plate.position.set(0, 0.12, 0);
    base.add(plate);
    root.add(base);
    api.registerPart({
      id: 'kkb_base', name: 'Опорная рама агрегата с виброопорами', category: 'Несущая база',
      spec: 'Оцинкованная сталь 3 мм · Виброгасители',
      desc: 'Жёсткое основание для монтажа компрессора, ресивера и теплообменника на кровле или фасаде.',
      group: base, explodeVec: [0, -0.35, 0]
    });

    // 2. OUTER HOUSING (Shell)
    const housing = new T.Group();
    const topLid = new T.Mesh(new T.BoxGeometry(2.14, 0.06, 1.14), sheetSteel.clone());
    topLid.position.set(0, 1.38, 0);
    housing.add(topLid);
    const sideR = new T.Mesh(new T.BoxGeometry(0.06, 1.24, 1.12), sheetSteel.clone());
    sideR.position.set(1.04, 0.76, 0);
    housing.add(sideR);
    const sideL = new T.Mesh(new T.BoxGeometry(0.06, 1.24, 1.12), sheetSteel.clone());
    sideL.position.set(-1.04, 0.76, 0);
    housing.add(sideL);
    root.add(housing);
    api.registerPart({
      id: 'kkb_housing', name: 'Защитный всепогодный кожух (IP54)', category: 'Корпус ККБ',
      spec: 'Порошковая окраска · Шумоизоляция',
      desc: 'Защищает агрегат от осадков и формирует направленный воздушный поток через конденсатор.',
      group: housing, explodeVec: [0, 1.25, 0], isShell: true
    });

    // 3. FRONT FAN GRILLE (Shell)
    const grille = new T.Group();
    for (let r = 0.16; r <= 0.44; r += 0.09) {
      const ring = new T.Mesh(new T.TorusGeometry(r, 0.01, 8, 28), darkComp);
      ring.position.set(-0.34, 0.78, 0.56);
      grille.add(ring);
    }
    root.add(grille);
    api.registerPart({
      id: 'kkb_grille', name: 'Защитная решётка осевого вентилятора', category: 'Корпус ККБ',
      spec: 'Стальная проволока · Безопасный зазор',
      desc: 'Предотвращает попадание посторонних предметов в крыльчатку вентилятора конденсатора.',
      group: grille, explodeVec: [0, 0, 1.1], isShell: true
    });

    // 4. AXIAL FAN
    const fanGrp = new T.Group();
    fanGrp.position.set(-0.34, 0.78, 0.36);
    const fHub = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.12, 20), darkComp);
    fHub.rotation.x = Math.PI / 2;
    fanGrp.add(fHub);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const blade = new T.Mesh(new T.BoxGeometry(0.12, 0.36, 0.02), new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 }));
      blade.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
      blade.rotation.z = a;
      blade.rotation.y = 0.28;
      fanGrp.add(blade);
    }
    spinningFans.push({ mesh: fanGrp, axis: 'z', speed: 6.5 });
    root.add(fanGrp);
    api.registerPart({
      id: 'kkb_fan', name: 'Осевой вентилятор обдува конденсатора', category: 'Воздушный тракт',
      spec: '2800 м³/ч · EC-двигатель · Регулятор давления',
      desc: 'Протягивает наружный воздух через оребрение конденсатора для эффективного сброса тепла конденсации.',
      group: fanGrp, explodeVec: [-0.3, 0.1, 0.85]
    });

    // 5. CONDENSER HEAT EXCHANGER
    const cond = new T.Group();
    const core = new T.Mesh(new T.BoxGeometry(1.9, 1.12, 0.16), finMat);
    core.position.set(0, 0.75, -0.44);
    cond.add(core);
    for (let i = 0; i < 6; i++) {
      const uBend = new T.Mesh(new T.TorusGeometry(0.06, 0.016, 10, 16, Math.PI), copperMat);
      uBend.position.set(-0.95, 0.3 + i * 0.17, -0.44);
      uBend.rotation.z = Math.PI / 2;
      cond.add(uBend);
    }
    root.add(cond);
    api.registerPart({
      id: 'kkb_condenser', name: 'Медно-алюминиевый конденсатор (Теплообменник)', category: 'Холодильный контур · HP',
      spec: 'Медь 9.52 мм · Оребрение Al · Испытание 42 бар',
      desc: 'Двухрядный оребрённый теплообменник для конденсации перегретых паров R410A в жидкость.',
      group: cond, explodeVec: [0, 0.15, -1.05]
    });

    // 6. SCROLL COMPRESSOR
    const comp = new T.Group();
    const cCyl = new T.Mesh(new T.CylinderGeometry(0.22, 0.23, 0.66, 24), darkComp);
    cCyl.position.set(0.56, 0.52, -0.05);
    comp.add(cCyl);
    const cTop = new T.Mesh(new T.SphereGeometry(0.22, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), darkComp);
    cTop.position.set(0.56, 0.85, -0.05);
    comp.add(cTop);
    root.add(comp);
    api.registerPart({
      id: 'kkb_compressor', name: 'Спиральный компрессор (Scroll Copeland)', category: 'Холодильный контур · Сжатие',
      spec: '380 В 3~ · Холодопроизводительность 12 кВт',
      desc: 'Высокоэффективный спиральный компрессор с минимальной пульсацией газа и встроенной тепловой защитой обмоток.',
      group: comp, explodeVec: [0.95, 0.25, 0.2]
    });

    // 7. LIQUID RECEIVER, SIGHT GLASS & TXV (ТРВ)
    const rec = new T.Group();
    const tank = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.54, 20), blueRecMat);
    tank.position.set(0.2, 0.46, 0.16);
    rec.add(tank);
    const txv = new T.Mesh(new T.CylinderGeometry(0.05, 0.04, 0.14, 14), copperMat);
    txv.position.set(0.2, 0.84, 0.22);
    rec.add(txv);
    root.add(rec);
    api.registerPart({
      id: 'kkb_receiver_txv', name: 'Ресивер жидкости, смотровое стекло и ТРВ', category: 'Регулирование потока',
      spec: 'Запас хладагента 3.5 л · Перегрев 5–7 K',
      desc: 'Ресивер аккумулирует жидкий фреон, смотровое стекло показывает наличие пузырей/влаги, а ТРВ точно дозирует подачу в испаритель.',
      group: rec, explodeVec: [0.3, 0.45, 0.9]
    });

    // 8. ELECTRICAL TERMINAL BOX & CAPACITOR
    const elec = new T.Group();
    const box = new T.Mesh(new T.BoxGeometry(0.32, 0.36, 0.22), new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
    box.position.set(0.72, 1.05, 0.24);
    elec.add(box);
    const cap = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.16, 16), new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }));
    cap.position.set(0.64, 1.06, 0.36);
    elec.add(cap);
    root.add(elec);
    api.registerPart({
      id: 'kkb_electrics', name: 'Клеммный щит, контактор и пусковой конденсатор', category: 'Электроавтоматика HVAC',
      spec: 'Реле давления HP/LP · Конденсатор 45 мкФ',
      desc: 'Содержит силовой контактор компрессора, реле высокого/низкого давления и клеммную колодку межблочной связи.',
      group: elec, explodeVec: [1.1, 0.55, 0.6]
    });

    // Animated R410A flow loop
    const kkbCurve = new T.CatmullRomCurve3([
      new T.Vector3(0.56, 0.88, -0.05),
      new T.Vector3(0.5, 1.15, -0.44),
      new T.Vector3(-0.75, 0.35, -0.44),
      new T.Vector3(0.2, 0.46, 0.16),
      new T.Vector3(0.2, 0.84, 0.22),
      new T.Vector3(0.56, 0.52, -0.05)
    ], true);
    for (let i = 0; i < 10; i++) {
      const m = new T.Mesh(new T.SphereGeometry(0.036, 10, 10), new T.MeshBasicMaterial({ color: 0xf97316 }));
      m.visible = showCycle;
      root.add(m);
      flowParticles.push({ mesh: m, curve: kkbCurve, phase: i / 10 });
    }

    api.setCameraView([3.2, 2.0, 3.2], [0, 0.75, 0]);
    api.selectPart('kkb_compressor', false);
  }

  function mount(api) {
    apiRef = api;
    spinningFans = [];
    flowParticles = [];
    if (activeModel === 'fridge') buildNoFrostFridge(api);
    else buildKKBUnit(api);

    api.addAnimCallback((dt, elapsed) => {
      if (compressorOn) {
        spinningFans.forEach(f => { f.mesh.rotation[f.axis] -= dt * f.speed; });
        if (showCycle) {
          flowParticles.forEach(fp => {
            const t = (elapsed * 0.38 + fp.phase) % 1;
            fp.mesh.position.copy(fp.curve.getPointAt(t));
            // Color transitions: hot gas (red) -> liquid (orange) -> cold evaporating (cyan)
            if (t < 0.35) fp.mesh.material.color.setHex(0xef4444);
            else if (t < 0.62) fp.mesh.material.color.setHex(0xf59e0b);
            else fp.mesh.material.color.setHex(0x38bdf8);
          });
        }
      }
    });

    renderPanel();
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('hvac', {
      mount,
      onSelectPart: () => renderPanel(),
      onPartsChanged: () => renderPanel(),
      resetCamera: () => apiRef && apiRef.setCameraView([3.2, 2.0, 3.2], [0, 0.95, 0])
    });
  }
})();
