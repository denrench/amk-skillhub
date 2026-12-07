/**
 * AMK SkillHub × NyVor · 3D Studio: Disassemblable Vehicle Prototype
 * Serves BOTH 'automechanic' and 'autoelectric' professions on one authentic,
 * fully disassemblable 3D car with engine, gearbox, suspension, brakes, exhaust,
 * 12V battery, alternator, starter, ECU, ignition coils, headlights & live CAN/12V wiring.
 */
(function () {
  'use strict';

  function makeTube(T, pts, radius, color, emissive) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.TubeGeometry(curve, 28, radius, 8, false);
    const mat = new T.MeshStandardMaterial({
      color: color,
      roughness: 0.45,
      metalness: 0.15,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? 0.35 : 0
    });
    return { mesh: new T.Mesh(geo, mat), curve };
  }

  function buildWheel(T, rubberMat, rimMat, hubMat) {
    const g = new T.Group();
    const tire = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.24, 32), rubberMat);
    tire.rotation.z = Math.PI / 2;
    g.add(tire);
    const rim = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.25, 24), rimMat);
    rim.rotation.z = Math.PI / 2;
    g.add(rim);
    // 5 spokes
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spoke = new T.Mesh(new T.BoxGeometry(0.26, 0.04, 0.19), rimMat);
      spoke.position.set(0, Math.cos(a) * 0.1, Math.sin(a) * 0.1);
      spoke.rotation.x = a;
      g.add(spoke);
    }
    const hub = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.27, 16), hubMat);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);
    return g;
  }

  function buildAutoModule(mode) {
    let apiRef = null;
    let fanMesh = null;
    let pulleyMeshes = [];
    let currentParticles = [];
    let currentCurves = [];
    let showCurrent = mode === 'autoelectric';
    let engineRunning = true;

    function renderPanel() {
      if (!apiRef) return;
      const body = apiRef.getPanelBody();
      const isElec = mode === 'autoelectric';
      const topHtml = `
        <div class="s3d-seg" role="group" aria-label="Режим осмотра автомобиля">
          <button type="button" class="${!isElec ? 'is-active' : ''}" data-switch-auto="automechanic">Автомеханика</button>
          <button type="button" class="${isElec ? 'is-active' : ''}" data-switch-auto="autoelectric">Автоэлектрика</button>
        </div>
        <div class="s3d-telemetry-grid">
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${isElec ? 'Бортсеть (АКБ/Ген)' : 'Двигатель (ХХ)'}</span>
            <span class="s3d-tel-v">${isElec ? (engineRunning ? '14.2 В · OK' : '12.6 В · Покой') : (engineRunning ? '850 об/мин' : '0 об/мин')}</span>
          </div>
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${isElec ? 'Шина CAN High/Low' : 'Момент колёс'}</span>
            <span class="s3d-tel-v">${isElec ? '60 Ом · 500 кбит' : '115 Н·м · 2.2 бар'}</span>
          </div>
        </div>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <button type="button" class="s3d-btn ${engineRunning ? 'primary' : ''}" id="s3d-auto-run">${engineRunning ? 'Двигатель: ВКЛ' : 'Двигатель: ВЫКЛ'}</button>
          <button type="button" class="s3d-btn ${showCurrent ? 'primary' : ''}" id="s3d-auto-curr">${showCurrent ? 'Ток / CAN: ВКЛ' : 'Показать ток 12В'}</button>
        </div>
      `;
      apiRef.renderDefaultInspector(body, { topHtml });

      body.querySelectorAll('[data-switch-auto]').forEach(btn => {
        btn.addEventListener('click', () => apiRef.loadProfession(btn.getAttribute('data-switch-auto')));
      });
      const runBtn = document.getElementById('s3d-auto-run');
      if (runBtn) runBtn.addEventListener('click', () => { engineRunning = !engineRunning; renderPanel(); });
      const curBtn = document.getElementById('s3d-auto-curr');
      if (curBtn) curBtn.addEventListener('click', () => {
        showCurrent = !showCurrent;
        currentParticles.forEach(p => { p.mesh.visible = showCurrent; });
        renderPanel();
      });
    }

    function mount(api) {
      apiRef = api;
      fanMesh = null;
      pulleyMeshes = [];
      currentParticles = [];
      currentCurves = [];
      showCurrent = mode === 'autoelectric';
      engineRunning = true;

      const T = api.THREE;
      const root = api.root;

      api.setBadge(mode === 'autoelectric'
        ? 'Автоэлектрика · 3D Автомобиль · Жгуты 12В & CAN'
        : 'Автомеханика · Разборный 3D Прототип Автомобиля');
      api.setPanelHeader(
        mode === 'autoelectric' ? 'Разборное авто · Автоэлектрика' : 'Разборное авто · Автомеханика',
        'Кликните по любому узлу или используйте «Взрыв-схему» для полной разборки'
      );

      // Materials
      const paintMat = new T.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.24, metalness: 0.65 });
      const darkMetal = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.72 });
      const alumMat = new T.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.85, map: api.createMetalTexture('#cbd5e1', 'rgba(255,255,255,0.12)') });
      const castIron = new T.MeshStandardMaterial({ color: 0x475569, roughness: 0.68, metalness: 0.6 });
      const glassMat = new T.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.42 });
      const rubberMat = new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.05 });
      const rimMat = new T.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.9 });
      const redBrakeMat = new T.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.55 });
      const copperMat = new T.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.88 });
      const chromeMat = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.14, metalness: 0.96 });
      const plasticMat = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.1 });

      // 1. CHASSIS FRAME (Base platform)
      const chassis = new T.Group();
      const floorPan = new T.Mesh(new T.BoxGeometry(1.62, 0.1, 3.95), darkMetal);
      floorPan.position.set(0, 0.36, 0);
      chassis.add(floorPan);
      [-0.58, 0.58].forEach(x => {
        const rail = new T.Mesh(new T.BoxGeometry(0.1, 0.12, 4.1), castIron);
        rail.position.set(x, 0.38, 0);
        chassis.add(rail);
      });
      // Front & rear axles
      [1.35, -1.35].forEach(z => {
        const axle = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1.72, 16), castIron);
        axle.rotation.z = Math.PI / 2;
        axle.position.set(0, 0.36, z);
        chassis.add(axle);
      });
      root.add(chassis);
      api.registerPart({
        id: 'chassis', name: 'Несущая рама и подрамник', category: 'Кузов и шасси',
        spec: 'Сталь HSLA · Колёсная база 2700 мм',
        desc: 'Силовая основа автомобиля с лонжеронами, точками крепления подвески, двигателя и опор подъёмника.',
        group: chassis, explodeVec: [0, -0.35, 0]
      });

      // 2. BODY SHELL (Cabin, Fenders, Doors, Roof — Shell for X-Ray)
      const bodyShell = new T.Group();
      // Left & right side sills + fenders
      [-0.84, 0.84].forEach(x => {
        const side = new T.Mesh(new T.BoxGeometry(0.12, 0.52, 3.65), paintMat.clone());
        side.position.set(x, 0.68, -0.1);
        bodyShell.add(side);
      });
      // Cabin greenhouse & roof
      const roof = new T.Mesh(new T.BoxGeometry(1.48, 0.08, 1.75), paintMat.clone());
      roof.position.set(0, 1.38, -0.25);
      bodyShell.add(roof);
      // Windshield + Rear glass + Side windows
      const wind = new T.Mesh(new T.BoxGeometry(1.42, 0.48, 0.05), glassMat.clone());
      wind.position.set(0, 1.15, 0.72);
      wind.rotation.x = -0.62;
      bodyShell.add(wind);
      const rearGlass = new T.Mesh(new T.BoxGeometry(1.4, 0.44, 0.05), glassMat.clone());
      rearGlass.position.set(0, 1.16, -1.24);
      rearGlass.rotation.x = 0.65;
      bodyShell.add(rearGlass);
      // Rear trunk & taillights
      const trunk = new T.Mesh(new T.BoxGeometry(1.74, 0.46, 0.68), paintMat.clone());
      trunk.position.set(0, 0.74, -1.78);
      bodyShell.add(trunk);
      const tailMat = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.7, roughness: 0.2 });
      [-0.6, 0.6].forEach(x => {
        const tl = new T.Mesh(new T.BoxGeometry(0.42, 0.12, 0.06), tailMat);
        tl.position.set(x, 0.82, -2.13);
        bodyShell.add(tl);
      });
      root.add(bodyShell);
      api.registerPart({
        id: 'body_shell', name: 'Кузов, двери и остекление', category: 'Кузов (Экстерьер)',
        spec: 'Сталь/Алюминий · Жесткость 32 кН·м/град',
        desc: 'Силовая капсула салона, боковые панели, крыша и остекление. Включите «Рентген» или снимите кузов для полного доступа к агрегатам.',
        group: bodyShell, explodeVec: [0, 1.55, -0.4], isShell: true
      });

      // 3. HOOD (Капот)
      const hood = new T.Group();
      const hoodPanel = new T.Mesh(new T.BoxGeometry(1.64, 0.07, 1.28), paintMat.clone());
      hoodPanel.position.set(0, 0.99, 1.38);
      hoodPanel.rotation.x = 0.06;
      hood.add(hoodPanel);
      root.add(hood);
      api.registerPart({
        id: 'hood', name: 'Капот моторного отсека', category: 'Кузов (Экстерьер)',
        spec: 'Алюминий 6061 · Газовые упоры',
        desc: 'Защищает моторный отсек от влаги и обеспечивает быстрый доступ к ДВС, АКБ, генератору и блоку предохранителей.',
        group: hood, explodeVec: [0, 1.35, 0.8], isShell: true
      });

      // 4. FRONT BUMPER & GRILLE
      const bumper = new T.Group();
      const bMain = new T.Mesh(new T.BoxGeometry(1.78, 0.42, 0.24), paintMat.clone());
      bMain.position.set(0, 0.56, 2.06);
      bumper.add(bMain);
      const grille = new T.Mesh(new T.BoxGeometry(1.05, 0.24, 0.08), plasticMat);
      grille.position.set(0, 0.58, 2.17);
      bumper.add(grille);
      root.add(bumper);
      api.registerPart({
        id: 'bumper', name: 'Передний бампер и решётка радиатора', category: 'Кузов (Экстерьер)',
        spec: 'ABS-полимер · Воздухозаборник радиатора',
        desc: 'Направляет поток встречного воздуха на радиатор охлаждения и гасит энергию при столкновении.',
        group: bumper, explodeVec: [0, 0.15, 1.35], isShell: true
      });

      // 5. FOUR REMOVABLE WHEELS
      const wheelSpecs = [
        { id: 'wheel_fl', name: 'Колесо переднее левое (FL)', pos: [0.92, 0.36, 1.35], exp: [1.1, 0, 0.2] },
        { id: 'wheel_fr', name: 'Колесо переднее правое (FR)', pos: [-0.92, 0.36, 1.35], exp: [-1.1, 0, 0.2] },
        { id: 'wheel_rl', name: 'Колесо заднее левое (RL)', pos: [0.92, 0.36, -1.35], exp: [1.1, 0, -0.2] },
        { id: 'wheel_rr', name: 'Колесо заднее правое (RR)', pos: [-0.92, 0.36, -1.35], exp: [-1.1, 0, -0.2] }
      ];
      wheelSpecs.forEach(ws => {
        const wg = buildWheel(T, rubberMat, rimMat, redBrakeMat);
        wg.position.set(ws.pos[0], ws.pos[1], ws.pos[2]);
        root.add(wg);
        api.registerPart({
          id: ws.id, name: ws.name, category: 'Ходовая часть',
          spec: '225/45 R18 · Затяжка болтов 115 Н·м',
          desc: 'Колесо в сборе с легкосплавным 5-спицевым диском. Снимите колесо для осмотра тормозного диска, суппорта и стойки подвески.',
          group: wg, explodeVec: ws.exp
        });
      });

      // 6. BRAKES & SUSPENSION (Ventilated Discs + Brembo Calipers + Struts)
      const brakes = new T.Group();
      [[0.74, 1.35], [-0.74, 1.35], [0.74, -1.35], [-0.74, -1.35]].forEach(([x, z]) => {
        const disc = new T.Mesh(new T.CylinderGeometry(0.19, 0.19, 0.04, 24), alumMat);
        disc.rotation.z = Math.PI / 2;
        disc.position.set(x, 0.36, z);
        brakes.add(disc);
        const cal = new T.Mesh(new T.BoxGeometry(0.08, 0.14, 0.1), redBrakeMat);
        cal.position.set(x, 0.42, z + (z > 0 ? -0.14 : 0.14));
        brakes.add(cal);
        // McPherson coil spring strut
        const strut = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.48, 12), chromeMat);
        strut.position.set(x * 0.85, 0.62, z);
        brakes.add(strut);
        const spring = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.32, 14, 6, true), new T.MeshStandardMaterial({ color: 0xeab308, wireframe: true }));
        spring.position.set(x * 0.85, 0.64, z);
        brakes.add(spring);
      });
      root.add(brakes);
      api.registerPart({
        id: 'brakes_suspension', name: 'Тормозные диски, суппорты и стойки McPherson', category: 'Автомеханика · Ходовая',
        spec: 'Диск Ø340 мм · Мин. толщина 26 мм · ДОТ-4',
        desc: 'Вентилируемые тормозные диски с 4-поршневыми суппортами и амортизационными пружинными стойками на всех осях.',
        group: brakes, explodeVec: [0, -0.15, 0.45]
      });

      // 7. ENGINE BLOCK + CYLINDER HEAD (ДВС 2.0L DOHC)
      const engine = new T.Group();
      const block = new T.Mesh(new T.BoxGeometry(0.54, 0.42, 0.72), castIron);
      block.position.set(0, 0.62, 1.28);
      engine.add(block);
      const oilPan = new T.Mesh(new T.BoxGeometry(0.48, 0.14, 0.66), darkMetal);
      oilPan.position.set(0, 0.36, 1.28);
      engine.add(oilPan);
      // Intake manifold (4 runners)
      for (let i = 0; i < 4; i++) {
        const runner = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.24, 12), alumMat);
        runner.rotation.z = Math.PI / 2;
        runner.position.set(0.32, 0.76, 1.04 + i * 0.16);
        engine.add(runner);
      }
      // Pulleys on front of engine
      [[0, 0.56], [0.16, 0.72], [-0.16, 0.68]].forEach(([px, py]) => {
        const pul = new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 0.04, 18), alumMat);
        pul.rotation.x = Math.PI / 2;
        pul.position.set(px, py, 1.66);
        engine.add(pul);
        pulleyMeshes.push(pul);
      });
      root.add(engine);
      api.registerPart({
        id: 'engine_block', name: 'Блок цилиндров ДВС 2.0L и привод ГРМ', category: 'Автомеханика · Двигатель',
        spec: '4 цилиндра · Компрессия 12–14 бар · 5W-30',
        desc: 'Четырёхцилиндровый ДВС с масляным поддоном, впускным коллектором и приводными шкивами коленвала/ГРМ.',
        group: engine, explodeVec: [0, 0.75, 0.55]
      });

      // 8. VALVE COVER & IGNITION COILS (Клапанная крышка + 4 катушки зажигания)
      const coils = new T.Group();
      const vCover = new T.Mesh(new T.BoxGeometry(0.46, 0.1, 0.68), redBrakeMat);
      vCover.position.set(0, 0.88, 1.28);
      coils.add(vCover);
      for (let i = 0; i < 4; i++) {
        const coil = new T.Mesh(new T.CylinderGeometry(0.036, 0.03, 0.12, 12), plasticMat);
        coil.position.set(0, 0.96, 1.04 + i * 0.16);
        coils.add(coil);
        const cap = new T.Mesh(new T.BoxGeometry(0.08, 0.03, 0.06), new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 }));
        cap.position.set(0, 1.02, 1.04 + i * 0.16);
        coils.add(cap);
      }
      root.add(coils);
      api.registerPart({
        id: 'ignition_coils', name: 'Клапанная крышка и 4 катушки зажигания (COP)', category: 'Автоэлектрика · Зажигание',
        spec: 'Первичная 0.6–0.9 Ом · Вторичная 25–35 кВ',
        desc: 'Индивидуальные катушки зажигания прямого действия (Coil-on-Plug), управляемые импульсами ЭБУ для поджига смеси в цилиндрах.',
        group: coils, explodeVec: [0, 1.25, 0.55]
      });

      // 9. RADIATOR & COOLING FAN
      const radiator = new T.Group();
      const radCore = new T.Mesh(new T.BoxGeometry(0.96, 0.46, 0.08), alumMat);
      radCore.position.set(0, 0.64, 1.84);
      radiator.add(radCore);
      fanMesh = new T.Group();
      fanMesh.position.set(0, 0.64, 1.77);
      const fanHub = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.04, 16), plasticMat);
      fanHub.rotation.x = Math.PI / 2;
      fanMesh.add(fanHub);
      for (let i = 0; i < 6; i++) {
        const bl = new T.Mesh(new T.BoxGeometry(0.05, 0.18, 0.015), plasticMat);
        const a = (i / 6) * Math.PI * 2;
        bl.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0);
        bl.rotation.z = a;
        fanMesh.add(bl);
      }
      radiator.add(fanMesh);
      root.add(radiator);
      api.registerPart({
        id: 'radiator', name: 'Радиатор охлаждения и электровентилятор', category: 'Автомеханика · Охлаждение',
        spec: 'Антифриз G12+ · Вкл. вентилятора 96°C',
        desc: 'Алюминиевый теплообменник системы охлаждения ДВС с электровентилятором, управляемым датчиком температуры ОЖ (ECT).',
        group: radiator, explodeVec: [0, 0.25, 1.1]
      });

      // 10. TRANSMISSION & DRIVESHAFT
      const trans = new T.Group();
      const gearbox = new T.Mesh(new T.CylinderGeometry(0.18, 0.22, 0.68, 16), alumMat);
      gearbox.rotation.x = Math.PI / 2;
      gearbox.position.set(0, 0.52, 0.56);
      trans.add(gearbox);
      const shaft = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 1.62, 14), chromeMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0.44, -0.56);
      trans.add(shaft);
      const diff = new T.Mesh(new T.SphereGeometry(0.16, 16, 16), castIron);
      diff.position.set(0, 0.4, -1.35);
      trans.add(diff);
      root.add(trans);
      api.registerPart({
        id: 'transmission', name: 'Коробка передач (6-МКПП), кардан и редуктор', category: 'Автомеханика · Трансмиссия',
        spec: 'Масло 75W-90 GL-4 · Главная пара 3.91',
        desc: 'Передаёт крутящий момент от коленчатого вала двигателя через сцепление и карданный вал на дифференциал.',
        group: trans, explodeVec: [0, -0.55, -0.2]
      });

      // 11. EXHAUST SYSTEM
      const exhaust = new T.Group();
      const exPipe = makeTube(T, [[-0.28, 0.62, 1.2], [-0.32, 0.28, 0.6], [-0.28, 0.26, -0.8], [-0.36, 0.3, -1.95]], 0.036, 0x94a3b8).mesh;
      exhaust.add(exPipe);
      const cat = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.38, 16), castIron);
      cat.rotation.x = Math.PI / 2;
      cat.position.set(-0.31, 0.27, 0.15);
      exhaust.add(cat);
      const muffler = new T.Mesh(new T.BoxGeometry(0.32, 0.16, 0.52), chromeMat);
      muffler.position.set(-0.36, 0.3, -1.78);
      exhaust.add(muffler);
      root.add(exhaust);
      api.registerPart({
        id: 'exhaust', name: 'Выпускная система и катализатор (Евро-5)', category: 'Автомеханика · Выхлоп',
        spec: '2× лямбда-зонда O2 · t° до 750°C',
        desc: 'Отводит отработавшие газы, снижает токсичность в трёхкомпонентном катализаторе и гасит акустический шум.',
        group: exhaust, explodeVec: [-0.85, -0.45, -0.65]
      });

      // 12. 12V BATTERY (АКБ)
      const battery = new T.Group();
      const batBox = new T.Mesh(new T.BoxGeometry(0.28, 0.22, 0.22), plasticMat);
      batBox.position.set(0.56, 0.68, 1.48);
      battery.add(batBox);
      const posPost = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.05, 12), redBrakeMat);
      posPost.position.set(0.49, 0.81, 1.48);
      battery.add(posPost);
      const negPost = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.05, 12), new T.MeshStandardMaterial({ color: 0x3b82f6 }));
      negPost.position.set(0.63, 0.81, 1.48);
      battery.add(negPost);
      root.add(battery);
      api.registerPart({
        id: 'battery', name: 'Аккумуляторная батарея (АКБ 12В 65А·ч)', category: 'Автоэлектрика · Питание',
        spec: '12.6 В покой · Пусковой ток 600 А (EN)',
        desc: 'Источник постоянного тока для запуска стартера и питания всех систем при неработающем ДВС. Красная клемма «+», синяя/чёрная «−» (масса).',
        group: battery, explodeVec: [1.1, 0.8, 0.65]
      });

      // 13. ALTERNATOR (Генератор)
      const alt = new T.Group();
      const altBody = new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.18, 20), alumMat);
      altBody.rotation.x = Math.PI / 2;
      altBody.position.set(-0.34, 0.72, 1.54);
      alt.add(altBody);
      const stator = new T.Mesh(new T.CylinderGeometry(0.098, 0.098, 0.06, 20), copperMat);
      stator.rotation.x = Math.PI / 2;
      stator.position.set(-0.34, 0.72, 1.54);
      alt.add(stator);
      root.add(alt);
      api.registerPart({
        id: 'alternator', name: 'Генератор переменного тока (14.2 В / 120 А)', category: 'Автоэлектрика · Зарядка',
        spec: 'Напряжение 13.8–14.4 В · Диодный мост',
        desc: 'Преобразует механическую энергию вращения коленвала в электрическую для зарядки АКБ и питания бортсети.',
        group: alt, explodeVec: [-1.05, 0.65, 0.7]
      });

      // 14. STARTER MOTOR (Стартер)
      const starter = new T.Group();
      const stBody = new T.Mesh(new T.CylinderGeometry(0.068, 0.068, 0.24, 16), darkMetal);
      stBody.rotation.x = Math.PI / 2;
      stBody.position.set(0.32, 0.48, 0.94);
      starter.add(stBody);
      const sol = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.14, 14), copperMat);
      sol.rotation.x = Math.PI / 2;
      sol.position.set(0.36, 0.56, 0.96);
      starter.add(sol);
      root.add(starter);
      api.registerPart({
        id: 'starter', name: 'Стартер с втягивающим реле', category: 'Автоэлектрика · Пуск',
        spec: '1.4 кВт · Падение напряжения ≤ 0.5 В',
        desc: 'Электродвигатель постоянного тока для прокрутки коленвала при пуске. Втягивающее реле замыкает силовой пятак от клеммы «+» АКБ.',
        group: starter, explodeVec: [1.05, 0.1, 0.2]
      });

      // 15. ECU & FUSE BOX (ЭБУ + Монтажный блок)
      const ecu = new T.Group();
      const ecuBody = new T.Mesh(new T.BoxGeometry(0.24, 0.06, 0.22), alumMat);
      ecuBody.position.set(-0.56, 0.78, 1.06);
      ecu.add(ecuBody);
      const fuseBox = new T.Mesh(new T.BoxGeometry(0.2, 0.1, 0.24), plasticMat);
      fuseBox.position.set(0.56, 0.74, 1.08);
      ecu.add(fuseBox);
      root.add(ecu);
      api.registerPart({
        id: 'ecu_fusebox', name: 'ЭБУ двигателя (ECU) и блок предохранителей', category: 'Автоэлектрика · Управление',
        spec: 'CAN-FD 500 кбит/с · OBD-II · Реле К1–К8',
        desc: 'Электронный блок управления рассчитывает впрыск и угол опережения зажигания по датчикам ДПКВ, ДМРВ и O2. Блок реле защищает цепи предохранителями.',
        group: ecu, explodeVec: [-0.95, 0.95, 0.2]
      });

      // 16. HEADLIGHTS (LED Оптика)
      const lightsGrp = new T.Group();
      const hlMat = new T.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.95, roughness: 0.1 });
      [-0.62, 0.62].forEach(x => {
        const hl = new T.Mesh(new T.BoxGeometry(0.36, 0.14, 0.16), hlMat);
        hl.position.set(x, 0.74, 2.04);
        lightsGrp.add(hl);
      });
      root.add(lightsGrp);
      api.registerPart({
        id: 'headlights', name: 'Передняя LED-оптика и блоки розжига', category: 'Автоэлектрика · Освещение',
        spec: '12 В · 5500 K · Автокорректор наклона',
        desc: 'Светодиодные фары ближнего/дальнего света с шиной управления LIN и контролем исправности ламп.',
        group: lightsGrp, explodeVec: [0, 0.55, 1.45]
      });

      // 17. WIRING HARNESS (Силовые жгуты 12В + CAN-шина + Масса)
      const harness = new T.Group();
      const cableDefs = [
        { pts: [[0.49, 0.81, 1.48], [0.46, 0.72, 1.25], [0.36, 0.56, 0.96]], r: 0.016, col: 0xef4444, em: 0xdc2626 }, // + Battery -> Starter
        { pts: [[0.49, 0.81, 1.48], [0.22, 0.82, 1.72], [-0.34, 0.72, 1.54]], r: 0.014, col: 0xef4444, em: 0xdc2626 }, // + Battery -> Alternator
        { pts: [[0.49, 0.81, 1.48], [0.56, 0.78, 1.08], [-0.56, 0.78, 1.06]], r: 0.012, col: 0xf59e0b, em: 0xd97706 }, // Power -> Fuse -> ECU
        { pts: [[-0.56, 0.78, 1.06], [-0.24, 0.98, 1.15], [0, 1.02, 1.28]], r: 0.01, col: 0x38bdf8, em: 0x0284c7 },   // ECU -> Ignition Coils (CAN/Pulse)
        { pts: [[0.56, 0.74, 1.08], [0.62, 0.74, 2.04]], r: 0.01, col: 0x22c55e, em: 0x16a34a },                       // Fuse -> Headlight L
        { pts: [[-0.56, 0.78, 1.06], [-0.62, 0.74, 2.04]], r: 0.01, col: 0x22c55e, em: 0x16a34a }                     // ECU -> Headlight R
      ];
      cableDefs.forEach(cd => {
        const res = makeTube(T, cd.pts, cd.r, cd.col, cd.em);
        harness.add(res.mesh);
        currentCurves.push({ curve: res.curve, color: cd.col });
      });
      // Animated current pulses along wires
      currentCurves.forEach((cc, idx) => {
        const pGeo = new T.SphereGeometry(0.026, 10, 10);
        const pMat = new T.MeshBasicMaterial({ color: cc.color });
        for (let k = 0; k < 2; k++) {
          const m = new T.Mesh(pGeo, pMat);
          m.visible = showCurrent;
          harness.add(m);
          currentParticles.push({ mesh: m, curve: cc.curve, phase: (idx * 0.17 + k * 0.5) % 1 });
        }
      });
      root.add(harness);
      api.registerPart({
        id: 'wiring_harness', name: 'Жгут проводки 12В, силовые кабели и CAN-шина', category: 'Автоэлектрика · Проводка',
        spec: 'Красный +12В (35 мм²) · Синий CAN · Зелёный Оптика',
        desc: 'Полная трассировка силовых и сигнальных жгутов: питание стартера и генератора, шина управления катушками и цепи освещения.',
        group: harness, explodeVec: [0, 1.05, 0.35]
      });

      // Default camera & X-ray for autoelectric
      api.setCameraView([4.2, 2.5, 4.4], [0, 0.65, 0.35]);
      if (mode === 'autoelectric') {
        api.setXRay(true);
        api.selectPart('wiring_harness', false);
      } else {
        api.selectPart('engine_block', false);
      }

      api.addAnimCallback((dt, elapsed) => {
        if (engineRunning) {
          if (fanMesh) fanMesh.rotation.z -= dt * 7.5;
          pulleyMeshes.forEach(p => { p.rotation.z -= dt * 9; });
        }
        if (showCurrent) {
          currentParticles.forEach(cp => {
            const t = (elapsed * 0.55 + cp.phase) % 1;
            const pt = cp.curve.getPointAt(t);
            cp.mesh.position.copy(pt);
          });
        }
      });

      renderPanel();
    }

    return {
      mount,
      onSelectPart: () => renderPanel(),
      onPartsChanged: () => renderPanel(),
      resetCamera: () => apiRef && apiRef.setCameraView([4.2, 2.5, 4.4], [0, 0.65, 0.35])
    };
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('automechanic', buildAutoModule('automechanic'));
    window.AMKStudio3D.registerModule('autoelectric', buildAutoModule('autoelectric'));
  }
})();
