/**
 * AMK SkillHub × NyVor · 3D Studio: High-Detail CAD Refrigeration & HVAC Prototypes
 * Two selectable authentic disassemblable models:
 *  1) Two-Chamber No Frost Household Refrigerator (R600a) — multi-fin evaporator,
 *     digital LED display, bottle balconies, inverter compressor, serpentine condenser
 *  2) Industrial Condensing Unit / KKB (R410A) — scroll compressor with Rotalock valves,
 *     double-row copper U-bend condenser, liquid receiver, brass TXV & HP/LP manifold gauges
 */
(function () {
  'use strict';

  let apiRef = null;
  let activeModel = 'fridge'; // 'fridge' | 'kkb'
  let showCycle = true;
  let compressorOn = true;
  let spinningFans = [];
  let flowParticles = [];
  // Процедурные стенды (js/studio3d-cold.js через AMKMechReal)
  const BENCHES = [
    { id: 'cycle', label: 'Цикл p–h', title: 'Холодильный цикл и диаграмма p–h', sub: 'Компрессор, конденсатор, фильтр-осушитель, ЭРВ, испаритель, манометры и живая диаграмма', sw: 'Компрессор', sl: 'Температура улицы 15…40 °C' },
    { id: 'compressor', label: 'Компрессор', title: 'Мотор-компрессор: обмотки, пуск, инвертор', sub: 'Обмотки C/S/R, пусковое реле PTC, клицон, мультиметр · справа — инверторный BLDC с платой IPM', sw: 'Питание', sl: 'Слева однофазный · справа инвертор и частота' },
    { id: 'service', label: 'Сервис', title: 'Пайка, опрессовка, вакуум, заправка, эвакуация', sub: 'Коллектор, азот с редуктором, двухступенчатый насос, весы, станция эвакуации и горелка', sw: 'Процесс идёт', sl: 'Операция: пайка → опрессовка → вакуум → заправка → эвакуация' },
    { id: 'nofrost', label: 'No Frost', title: 'Оттайка No Frost: таймер и контроллер', sub: 'Испаритель с инеем, ТЭН, дефрост-термостат, термопредохранитель, вентилятор, таймер или контроллер камеры', sw: 'Работа', sl: 'Слева таймер, справа контроллер · интервал оттайки' },
    { id: 'heatpump', label: 'Тепловой насос', title: 'Сплит-система, тепловой насос и чиллер', sub: 'Наружный блок с 4-ходовым клапаном, внутренний блок · справа — гидромодуль и фанкойл', sw: 'Обогрев (выкл — охлаждение)', sl: 'Улица −15…+35 °C · справа — вода (чиллер)' }
  ];
  const benchOf = (id) => BENCHES.find((b) => b.id === id) || null;
  let benchCtl = null;
  let benchOn = true;
  let benchF = 0.4;
  let benchXray = false;
  let benchDisposed = null;

  function makeCoilTube(T, pts, radius, color, emissive) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.TubeGeometry(curve, 64, radius, 10, false);
    const mat = new T.MeshStandardMaterial({
      color,
      roughness: 0.28,
      metalness: 0.84,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? 0.28 : 0
    });
    return { mesh: new T.Mesh(geo, mat), curve };
  }

  function makeDisplayTexture(T, line1, line2) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(line1, 128, 56);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(line2, 128, 102);
    const tex = new T.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeGauge(T, x, y, z, ringColor, needleAngle) {
    const g = new T.Group();
    g.position.set(x, y, z);
    const rim = new T.Mesh(
      new T.CylinderGeometry(0.068, 0.068, 0.03, 24),
      new T.MeshStandardMaterial({ color: ringColor, roughness: 0.3, metalness: 0.7 })
    );
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    const face = new T.Mesh(
      new T.CircleGeometry(0.056, 24),
      new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    face.position.z = 0.017;
    g.add(face);
    const needle = new T.Mesh(
      new T.BoxGeometry(0.008, 0.044, 0.004),
      new T.MeshBasicMaterial({ color: 0x0f172a })
    );
    needle.position.set(0, 0, 0.02);
    needle.rotation.z = needleAngle;
    g.add(needle);
    return g;
  }

  function trayHtml() {
    const all = [{ id: 'fridge', label: 'Холодильник' }, { id: 'kkb', label: 'Агрегат ККБ' }].concat(BENCHES);
    return `
      <div class="s3d-sec-label"><span>Модели и стенды (${all.length})</span></div>
      <div class="s3d-tray">
        ${all.map((b) => `<button type="button" class="s3d-tray-btn ${activeModel === b.id ? 'is-active' : ''}" data-hvac-model="${b.id}">${b.label}</button>`).join('')}
      </div>`;
  }
  function bindTray(body) {
    body.querySelectorAll('[data-hvac-model]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-hvac-model');
        if (next !== activeModel) {
          activeModel = next;
          benchXray = false;
          apiRef.loadProfession('hvac');
        }
      });
    });
  }
  function benchTele() {
    const t = benchCtl && benchCtl.hooks.tele ? benchCtl.hooks.tele() : { k1: 'Стенд', v1: 'загрузка…', k2: '', v2: '' };
    return t;
  }
  function updateBenchTele() {
    const t = benchTele();
    const a = document.getElementById('s3d-hvac-v1');
    const b = document.getElementById('s3d-hvac-v2');
    const ka = document.getElementById('s3d-hvac-k1');
    const kb = document.getElementById('s3d-hvac-k2');
    if (a) a.textContent = t.v1;
    if (b) b.textContent = t.v2;
    if (ka) ka.textContent = t.k1;
    if (kb) kb.textContent = t.k2;
  }
  function renderBenchPanel(bench) {
    const body = apiRef.getPanelBody();
    const t = benchTele();
    const topHtml = trayHtml() + `
      <div class="s3d-telemetry-grid">
        <div class="s3d-tel-box"><span class="s3d-tel-k" id="s3d-hvac-k1">${t.k1}</span><span class="s3d-tel-v" id="s3d-hvac-v1">${t.v1}</span></div>
        <div class="s3d-tel-box"><span class="s3d-tel-k" id="s3d-hvac-k2">${t.k2}</span><span class="s3d-tel-v" id="s3d-hvac-v2">${t.v2}</span></div>
      </div>
      <div class="s3d-ctrl-card">
        <div class="s3d-ctrl-row">
          <span>${bench.sw}</span>
          <button type="button" class="s3d-switch ${benchOn ? 'is-on' : ''}" id="s3d-hvac-bon" role="switch" aria-checked="${benchOn}" aria-label="${bench.sw}"></button>
        </div>
        <div class="s3d-ctrl-row" style="gap:0.75rem;">
          <span style="white-space:nowrap;">${bench.sl}</span>
          <input type="range" id="s3d-hvac-bf" min="0" max="100" value="${Math.round(benchF * 100)}" style="flex:1;accent-color:#10b981;cursor:pointer;" aria-label="${bench.sl}">
        </div>
        <div class="s3d-ctrl-row">
          <span>Прозрачный корпус (Рентген)</span>
          <button type="button" class="s3d-switch ${benchXray ? 'is-on' : ''}" id="s3d-hvac-bx" role="switch" aria-checked="${benchXray}" aria-label="Рентген"></button>
        </div>
      </div>`;
    apiRef.renderDefaultInspector(body, { topHtml });
    bindTray(body);
    const on = document.getElementById('s3d-hvac-bon');
    if (on) on.addEventListener('click', () => { benchOn = !benchOn; renderPanel(); });
    const f = document.getElementById('s3d-hvac-bf');
    if (f) f.addEventListener('input', () => { benchF = Number(f.value) / 100; });
    const x = document.getElementById('s3d-hvac-bx');
    if (x) x.addEventListener('click', () => { benchXray = !benchXray; apiRef.setXRay(benchXray); renderPanel(); });
  }

  function renderPanel() {
    if (!apiRef) return;
    const bench = benchOf(activeModel);
    if (bench) { renderBenchPanel(bench); return; }
    const body = apiRef.getPanelBody();
    const isFridge = activeModel === 'fridge';
    const topHtml = trayHtml() + `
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
    bindTray(body);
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

    api.setBadge('HVAC · CAD 3D Холодильник No Frost (R600a)');
    api.setPanelHeader('Холодильник No Frost · Полная разборка', 'Снимайте двери, полки, испаритель и компрессор; изучайте живой цикл R600a');

    const brushedSteel = new T.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.22, metalness: 0.58 });
    const chromeMat = new T.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.14, metalness: 0.92 });
    const innerLiner = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.05 });
    const darkComp = new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.36, metalness: 0.78 });
    const rubberMat = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.05 });
    const copperMat = new T.MeshStandardMaterial({ color: 0xd97706, roughness: 0.24, metalness: 0.92 });
    const alumMat = new T.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 });
    const glassShelfMat = new T.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.06, metalness: 0.12, transparent: true, opacity: 0.42 });
    const ledGlow = new T.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.9, roughness: 0.2 });

    // 1. OUTER INSULATED CABINET (Shell) + Multi-Airflow LED tower + Leveling feet
    const cabinet = new T.Group();
    const walls = [
      [1.12, 2.26, 0.08, 0, 1.17, -0.46],  // back
      [0.08, 2.26, 0.92, -0.52, 1.17, 0],  // left
      [0.08, 2.26, 0.92, 0.52, 1.17, 0],   // right
      [1.12, 0.08, 0.92, 0, 2.26, 0],      // top
      [1.12, 0.08, 0.92, 0, 0.08, 0],      // bottom
      [0.98, 0.08, 0.84, 0, 0.94, 0.02]    // mid divider
    ];
    walls.forEach(([w, h, d, x, y, z]) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), brushedSteel.clone());
      m.position.set(x, y, z);
      cabinet.add(m);
    });
    // Multi-Airflow rear column + glowing LED bar inside upper chamber
    const airCol = new T.Mesh(new T.BoxGeometry(0.24, 1.18, 0.05), innerLiner);
    airCol.position.set(0, 1.62, -0.4);
    cabinet.add(airCol);
    for (let i = 0; i < 4; i++) {
      const vent = new T.Mesh(new T.BoxGeometry(0.16, 0.035, 0.06), darkComp);
      vent.position.set(0, 1.24 + i * 0.25, -0.39);
      cabinet.add(vent);
    }
    const ledStrip = new T.Mesh(new T.BoxGeometry(0.46, 0.03, 0.04), ledGlow);
    ledStrip.position.set(0, 2.2, 0.15);
    cabinet.add(ledStrip);
    // 4 rubber leveling feet
    [[-0.45, -0.36], [0.45, -0.36], [-0.45, 0.36], [0.45, 0.36]].forEach(([fx, fz]) => {
      const foot = new T.Mesh(new T.CylinderGeometry(0.045, 0.052, 0.06, 16), rubberMat);
      foot.position.set(fx, 0.03, fz);
      cabinet.add(foot);
    });
    root.add(cabinet);
    api.registerPart({
      id: 'cabinet', name: 'Теплоизолированный корпус (ППУ-шкаф) и Multi-Airflow', category: 'Корпус и изоляция',
      spec: 'ППУ 55 мм · Циклопентан · LED-подсветка',
      desc: 'Несущий металлический шкаф с заливкой пенополиуретаном, каналами Multi-Airflow и регулируемыми опорами.',
      group: cabinet, explodeVec: [0, 0.48, -0.92], isShell: true
    });

    // 2. UPPER FRIDGE DOOR + LED DIGITAL DISPLAY + CHROME HANDLE + BOTTLE BALCONIES
    const fridgeDoor = new T.Group();
    const fdMain = new T.Mesh(new T.BoxGeometry(1.1, 1.26, 0.09), brushedSteel.clone());
    fdMain.position.set(0, 1.64, 0.51);
    fridgeDoor.add(fdMain);
    // Chrome handle with standoffs
    const fdHandle = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.52, 16), chromeMat);
    fdHandle.position.set(-0.44, 1.48, 0.61);
    fridgeDoor.add(fdHandle);
    [1.26, 1.7].forEach(hy => {
      const st = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.07, 12), chromeMat);
      st.rotation.x = Math.PI / 2;
      st.position.set(-0.44, hy, 0.575);
      fridgeDoor.add(st);
    });
    // Digital LED display on front of door
    const dispMat = new T.MeshStandardMaterial({
      map: makeDisplayTexture(T, '+4°C', '-18°C'),
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.25,
      roughness: 0.15
    });
    const disp = new T.Mesh(new T.BoxGeometry(0.26, 0.13, 0.015), dispMat);
    disp.position.set(0.02, 1.88, 0.556);
    fridgeDoor.add(disp);
    // Magnetic gasket frame
    const fdGasket = new T.Mesh(new T.BoxGeometry(1.02, 1.18, 0.03), rubberMat);
    fdGasket.position.set(0, 1.64, 0.455);
    fridgeDoor.add(fdGasket);
    // Inner door bottle balconies
    [1.24, 1.56, 1.88].forEach(by => {
      const bal = new T.Mesh(new T.BoxGeometry(0.86, 0.1, 0.12), glassShelfMat);
      bal.position.set(0, by, 0.39);
      fridgeDoor.add(bal);
    });
    root.add(fridgeDoor);
    api.registerPart({
      id: 'fridge_door', name: 'Дверь холодильной камеры (+4°C), LED-дисплей и уплотнитель', category: 'Корпус и герметичность',
      spec: 'Магнитный уплотнитель ПВХ · Сенсорный LED-экран',
      desc: 'Герметизирует верхнюю камеру, содержит сенсорный дисплей температуры и 3 дверных балкона.',
      group: fridgeDoor, explodeVec: [0.98, 0.22, 1.18], isShell: true
    });

    // 3. LOWER FREEZER DOOR
    const freezerDoor = new T.Group();
    const fzMain = new T.Mesh(new T.BoxGeometry(1.1, 0.86, 0.09), brushedSteel.clone());
    fzMain.position.set(0, 0.53, 0.51);
    freezerDoor.add(fzMain);
    const fzHandle = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.38, 16), chromeMat);
    fzHandle.position.set(-0.44, 0.62, 0.61);
    freezerDoor.add(fzHandle);
    [0.46, 0.78].forEach(hy => {
      const st = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.07, 12), chromeMat);
      st.rotation.x = Math.PI / 2;
      st.position.set(-0.44, hy, 0.575);
      freezerDoor.add(st);
    });
    const fzGasket = new T.Mesh(new T.BoxGeometry(1.02, 0.78, 0.03), rubberMat);
    fzGasket.position.set(0, 0.53, 0.455);
    freezerDoor.add(fzGasket);
    root.add(freezerDoor);
    api.registerPart({
      id: 'freezer_door', name: 'Дверь морозильной камеры (-18°C)', category: 'Корпус и герметичность',
      spec: 'Морозостойкий уплотнитель · Контур обогрева',
      desc: 'Закрывает низкотемпературную камеру. По периметру проёма проходит трубка обогрева против примерзания резины.',
      group: freezerDoor, explodeVec: [0.98, -0.2, 1.18], isShell: true
    });

    // 4. TEMPERED GLASS SHELVES WITH ALUMINUM TRIM + FRESHZONE CRISPER
    const shelves = new T.Group();
    [1.34, 1.68, 2.0].forEach(y => {
      const sh = new T.Mesh(new T.BoxGeometry(0.92, 0.022, 0.72), glassShelfMat);
      sh.position.set(0, y, 0.02);
      shelves.add(sh);
      const trim = new T.Mesh(new T.BoxGeometry(0.92, 0.028, 0.024), chromeMat);
      trim.position.set(0, y, 0.38);
      shelves.add(trim);
    });
    const crisper = new T.Mesh(new T.BoxGeometry(0.88, 0.24, 0.68), glassShelfMat);
    crisper.position.set(0, 1.12, 0.04);
    shelves.add(crisper);
    const crispHandle = new T.Mesh(new T.BoxGeometry(0.28, 0.03, 0.03), chromeMat);
    crispHandle.position.set(0, 1.19, 0.39);
    shelves.add(crispHandle);
    root.add(shelves);
    api.registerPart({
      id: 'shelves', name: 'Закалённые полки с алюминиевой кромкой и FreshZone', category: 'Внутренняя камера',
      spec: 'Закалённое стекло 4 мм · Нагрузка до 25 кг',
      desc: 'Организуют циркуляцию охлаждённого воздуха Multi-Airflow внутри холодильного отделения.',
      group: shelves, explodeVec: [0, 0.25, 1.22]
    });

    // 5. MULTI-FIN EVAPORATOR NO FROST + DEFROST HEATER + SHROUDED AXIAL FAN
    const evap = new T.Group();
    // 22 individual aluminum cooling fins
    for (let i = 0; i < 22; i++) {
      const fin = new T.Mesh(new T.BoxGeometry(0.008, 0.42, 0.14), alumMat);
      fin.position.set(-0.37 + i * 0.035, 0.56, -0.3);
      evap.add(fin);
    }
    // Serpentine copper coil threading through fins
    const evapPts = [];
    for (let r = 0; r < 4; r++) {
      const y = 0.41 + r * 0.1;
      const x1 = r % 2 === 0 ? -0.39 : 0.39;
      const x2 = r % 2 === 0 ? 0.39 : -0.39;
      evapPts.push([x1, y, -0.3], [x2, y, -0.3]);
    }
    evap.add(makeCoilTube(T, evapPts, 0.015, 0xd97706, 0x0ea5e9).mesh);
    // Glowing orange defrost heater
    evap.add(makeCoilTube(T, [[-0.38, 0.34, -0.22], [0.38, 0.34, -0.22], [0.38, 0.76, -0.22], [-0.38, 0.76, -0.22]], 0.013, 0xf97316, 0xea580c).mesh);
    // Shrouded 7-blade No Frost fan
    const fanRing = new T.Mesh(new T.TorusGeometry(0.145, 0.014, 10, 28), darkComp);
    fanRing.position.set(0, 0.82, -0.25);
    evap.add(fanRing);
    const nfFan = new T.Group();
    nfFan.position.set(0, 0.82, -0.25);
    const nfHub = new T.Mesh(new T.CylinderGeometry(0.038, 0.038, 0.04, 16), darkComp);
    nfHub.rotation.x = Math.PI / 2;
    nfFan.add(nfHub);
    for (let i = 0; i < 7; i++) {
      const b = new T.Mesh(new T.BoxGeometry(0.032, 0.11, 0.01), new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 }));
      const a = (i / 7) * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0);
      b.rotation.z = a;
      b.rotation.y = 0.34;
      nfFan.add(b);
    }
    evap.add(nfFan);
    spinningFans.push({ mesh: nfFan, axis: 'z', speed: 9.0 });
    root.add(evap);
    api.registerPart({
      id: 'evaporator_nofrost', name: 'Оребрённый испаритель No Frost, ТЭН и вентилятор', category: 'Холодильный контур · Низкое давление',
      spec: '22 ламели Al · t° кипения -26°C · ТЭН 180 Вт',
      desc: 'Жидкий хладагент R600a кипит в медном змеевике, охлаждая алюминиевые ламели. Вентилятор гонит воздух по каналам, а ТЭН оттаивает иней.',
      group: evap, explodeVec: [-0.98, 0.15, 0.68]
    });

    // 6. HERMETIC INVERTER COMPRESSOR + VIBRATION MOUNTS + COPPER STUBS + RELAY
    const comp = new T.Group();
    const compBody = new T.Mesh(new T.CylinderGeometry(0.165, 0.175, 0.26, 28), darkComp);
    compBody.position.set(-0.22, 0.25, -0.28);
    comp.add(compBody);
    const compTop = new T.Mesh(new T.SphereGeometry(0.165, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), darkComp);
    compTop.position.set(-0.22, 0.38, -0.28);
    comp.add(compTop);
    const compPlate = new T.Mesh(new T.BoxGeometry(0.42, 0.025, 0.36), darkComp);
    compPlate.position.set(-0.22, 0.12, -0.28);
    comp.add(compPlate);
    // 4 rubber vibration mounts
    [[-0.38, -0.42], [-0.06, -0.42], [-0.38, -0.14], [-0.06, -0.14]].forEach(([mx, mz]) => {
      const mt = new T.Mesh(new T.CylinderGeometry(0.024, 0.028, 0.04, 12), rubberMat);
      mt.position.set(mx, 0.14, mz);
      comp.add(mt);
    });
    // 3 copper stubs (suction, discharge, service)
    [-0.08, 0, 0.08].forEach((oz, idx) => {
      const stub = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.12, 12), copperMat);
      stub.rotation.z = idx === 1 ? -Math.PI / 3 : Math.PI / 3;
      stub.position.set(-0.22 + (idx === 1 ? 0.15 : -0.15), 0.28, -0.28 + oz);
      comp.add(stub);
    });
    const relay = new T.Mesh(new T.BoxGeometry(0.09, 0.11, 0.09), new T.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 }));
    relay.position.set(-0.03, 0.25, -0.26);
    comp.add(relay);
    root.add(comp);
    api.registerPart({
      id: 'compressor', name: 'Герметичный инверторный компрессор на виброопорах', category: 'Холодильный контур · Сердце системы',
      spec: 'R600a (изобутан) · 110 Вт · Обмотки 14–22 Ом',
      desc: 'Сжимает пары хладагента от низкого давления до давления конденсации и обеспечивает циркуляцию по замкнутому контуру.',
      group: comp, explodeVec: [-0.95, -0.15, -0.88]
    });

    // 7. REAR CONDENSER COIL WITH HEAT DISSIPATION RODS
    const cond = new T.Group();
    const cPts = [];
    for (let i = 0; i < 9; i++) {
      const y = 0.48 + i * 0.19;
      const xStart = i % 2 === 0 ? -0.45 : 0.45;
      const xEnd = i % 2 === 0 ? 0.45 : -0.45;
      cPts.push([xStart, y, -0.56], [xEnd, y, -0.56]);
    }
    cond.add(makeCoilTube(T, cPts, 0.014, 0xef4444, 0xb91c1c).mesh);
    for (let j = 0; j < 11; j++) {
      const rod = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 1.56, 8), darkComp);
      rod.position.set(-0.42 + j * 0.084, 1.24, -0.575);
      cond.add(rod);
    }
    root.add(cond);
    api.registerPart({
      id: 'condenser_coil', name: 'Змеевик-конденсатор высокого давления с оребрением', category: 'Холодильный контур · Сброс тепла',
      spec: '9 витков · t° конденсации +45..+55°C · 7–9 бар',
      desc: 'Охлаждает горячий газообразный хладагент после компрессора и переводит его в жидкое состояние, отдавая тепло воздуху комнаты.',
      group: cond, explodeVec: [0, 0.25, -1.28]
    });

    // 8. COPPER FILTER-DRIER & CAPILLARY TUBE
    const filterGrp = new T.Group();
    const drier = new T.Mesh(new T.CylinderGeometry(0.034, 0.022, 0.24, 20), copperMat);
    drier.position.set(0.36, 0.36, -0.52);
    filterGrp.add(drier);
    filterGrp.add(makeCoilTube(T, [[0.36, 0.24, -0.52], [0.32, 0.38, -0.42], [0.18, 0.48, -0.34], [0, 0.52, -0.3]], 0.008, 0xf59e0b, 0xd97706).mesh);
    root.add(filterGrp);
    api.registerPart({
      id: 'filter_capillary', name: 'Медный фильтр-осушитель и капиллярная трубка', category: 'Холодильный контур · Дросселирование',
      spec: 'Цеолит · Ø 0.7 мм · L = 2.4 м',
      desc: 'Фильтр удаляет влагу и частицы, а капиллярная трубка резко снижает давление жидкого фреона перед входом в испаритель.',
      group: filterGrp, explodeVec: [0.95, -0.1, -0.82]
    });

    // 9. INVERTER CONTROL PCB WITH CAPACITORS & DRIP PAN
    const board = new T.Group();
    const pcb = new T.Mesh(new T.BoxGeometry(0.3, 0.2, 0.024), new T.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 }));
    pcb.position.set(0.28, 0.26, -0.26);
    board.add(pcb);
    // Heatsink & 3 capacitors on PCB
    const hs = new T.Mesh(new T.BoxGeometry(0.1, 0.07, 0.04), alumMat);
    hs.position.set(0.22, 0.28, -0.23);
    board.add(hs);
    for (let k = 0; k < 3; k++) {
      const cap = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.045, 14), darkComp);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(0.32 + k * 0.036, 0.24, -0.23);
      board.add(cap);
    }
    const pan = new T.Mesh(new T.BoxGeometry(0.34, 0.08, 0.25), new T.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45 }));
    pan.position.set(-0.22, 0.48, -0.28);
    board.add(pan);
    root.add(board);
    api.registerPart({
      id: 'control_board', name: 'Плата инверторного управления (ШИМ) и ванночка конденсата', category: 'Автоматика и дренаж',
      spec: '220 В AC → 3-фазный ШИМ · Датчики NTC 10 кОм',
      desc: 'Управляет частотой вращения компрессора, циклами оттайки No Frost и контролирует температуру в обеих камерах.',
      group: board, explodeVec: [0.92, 0.25, -0.68]
    });

    // Animated refrigerant loop
    const cycleCurve = new T.CatmullRomCurve3([
      new T.Vector3(-0.22, 0.34, -0.28),
      new T.Vector3(-0.45, 0.48, -0.56),
      new T.Vector3(0.45, 1.98, -0.56),
      new T.Vector3(0.36, 0.36, -0.52),
      new T.Vector3(0.0, 0.56, -0.3),
      new T.Vector3(-0.22, 0.34, -0.28)
    ], true);
    for (let i = 0; i < 14; i++) {
      const m = new T.Mesh(new T.SphereGeometry(0.032, 12, 12), new T.MeshBasicMaterial({ color: 0x38bdf8 }));
      m.visible = showCycle;
      root.add(m);
      flowParticles.push({ mesh: m, curve: cycleCurve, phase: i / 14 });
    }

    api.setCameraView([3.1, 2.0, 3.2], [0, 1.12, 0]);
    api.selectPart('compressor', false);
  }

  function buildKKBUnit(api) {
    const T = api.THREE;
    const root = api.root;

    api.setBadge('HVAC · CAD Холодильный Агрегат ККБ (R410A)');
    api.setPanelHeader('Промышленный агрегат ККБ · Полная разборка', 'Снимите кожух и решётку, чтобы разобрать Scroll-компрессор, ТРВ, манометры и конденсатор');

    const sheetSteel = new T.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.34, metalness: 0.62 });
    const darkComp = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.34, metalness: 0.82 });
    const brassMat = new T.MeshStandardMaterial({ color: 0xeab308, roughness: 0.26, metalness: 0.88 });
    const copperMat = new T.MeshStandardMaterial({ color: 0xd97706, roughness: 0.24, metalness: 0.92 });
    const finMat = new T.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.78 });
    const blueRecMat = new T.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28, metalness: 0.68 });
    const rubberMat = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });

    // 1. BASE FRAME WITH C-RAILS & VIBRATION MOUNTS
    const base = new T.Group();
    const plate = new T.Mesh(new T.BoxGeometry(2.14, 0.08, 1.14), darkComp);
    plate.position.set(0, 0.14, 0);
    base.add(plate);
    [-0.95, 0.95].forEach(rx => {
      const rail = new T.Mesh(new T.BoxGeometry(0.14, 0.08, 1.24), sheetSteel);
      rail.position.set(rx, 0.06, 0);
      base.add(rail);
    });
    [[-0.95, -0.5], [0.95, -0.5], [-0.95, 0.5], [0.95, 0.5]].forEach(([fx, fz]) => {
      const pad = new T.Mesh(new T.CylinderGeometry(0.055, 0.06, 0.04, 16), rubberMat);
      pad.position.set(fx, 0.02, fz);
      base.add(pad);
    });
    root.add(base);
    api.registerPart({
      id: 'kkb_base', name: 'Опорная рама агрегата с С-швеллерами и виброопорами', category: 'Несущая база',
      spec: 'Оцинкованная сталь 3 мм · 4 виброопоры',
      desc: 'Жёсткое основание для монтажа компрессора, ресивера и теплообменника на кровле или фасаде.',
      group: base, explodeVec: [0, -0.35, 0]
    });

    // 2. WEATHERPROOF HOUSING WITH LOUVERS (Shell)
    const housing = new T.Group();
    const topLid = new T.Mesh(new T.BoxGeometry(2.18, 0.06, 1.18), sheetSteel.clone());
    topLid.position.set(0, 1.4, 0);
    housing.add(topLid);
    const sideR = new T.Mesh(new T.BoxGeometry(0.06, 1.24, 1.14), sheetSteel.clone());
    sideR.position.set(1.06, 0.78, 0);
    housing.add(sideR);
    const sideL = new T.Mesh(new T.BoxGeometry(0.06, 1.24, 1.14), sheetSteel.clone());
    sideL.position.set(-1.06, 0.78, 0);
    housing.add(sideL);
    // Side intake louvers
    for (let i = 0; i < 6; i++) {
      const lv = new T.Mesh(new T.BoxGeometry(0.02, 0.06, 0.72), darkComp);
      lv.position.set(-1.09, 0.36 + i * 0.16, 0);
      lv.rotation.z = 0.25;
      housing.add(lv);
    }
    // Front fan shroud ring
    const shroud = new T.Mesh(new T.TorusGeometry(0.46, 0.032, 12, 36), darkComp);
    shroud.position.set(-0.34, 0.78, 0.54);
    housing.add(shroud);
    root.add(housing);
    api.registerPart({
      id: 'kkb_housing', name: 'Защитный всепогодный кожух (IP54) с жалюзи', category: 'Корпус ККБ',
      spec: 'Порошковая окраска · Диффузор вентилятора',
      desc: 'Защищает агрегат от осадков и формирует направленный воздушный поток через конденсатор.',
      group: housing, explodeVec: [0, 1.28, 0], isShell: true
    });

    // 3. FRONT FAN GRILLE WITH RADIAL STRUTS (Shell)
    const grille = new T.Group();
    for (let r = 0.12; r <= 0.44; r += 0.08) {
      const ring = new T.Mesh(new T.TorusGeometry(r, 0.009, 8, 32), darkComp);
      ring.position.set(-0.34, 0.78, 0.58);
      grille.add(ring);
    }
    for (let a = 0; a < 4; a++) {
      const strut = new T.Mesh(new T.BoxGeometry(0.9, 0.012, 0.012), darkComp);
      strut.position.set(-0.34, 0.78, 0.58);
      strut.rotation.z = (a / 4) * Math.PI;
      grille.add(strut);
    }
    root.add(grille);
    api.registerPart({
      id: 'kkb_grille', name: 'Защитная решётка осевого вентилятора', category: 'Корпус ККБ',
      spec: 'Стальная проволока · 5 колец + радиальные рёбра',
      desc: 'Предотвращает попадание посторонних предметов в крыльчатку вентилятора конденсатора.',
      group: grille, explodeVec: [0, 0, 1.12], isShell: true
    });

    // 4. AXIAL FAN (5 Aerodynamic Blades + Stator)
    const fanGrp = new T.Group();
    fanGrp.position.set(-0.34, 0.78, 0.36);
    const fHub = new T.Mesh(new T.CylinderGeometry(0.115, 0.115, 0.14, 24), darkComp);
    fHub.rotation.x = Math.PI / 2;
    fanGrp.add(fHub);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const blade = new T.Mesh(new T.BoxGeometry(0.13, 0.34, 0.018), new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.28, metalness: 0.35 }));
      blade.position.set(Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0);
      blade.rotation.z = a;
      blade.rotation.y = 0.32;
      fanGrp.add(blade);
    }
    spinningFans.push({ mesh: fanGrp, axis: 'z', speed: 6.5 });
    root.add(fanGrp);
    api.registerPart({
      id: 'kkb_fan', name: 'Осевой вентилятор обдува конденсатора (EC)', category: 'Воздушный тракт',
      spec: '2800 м³/ч · 5 лопастей · Регулятор давления',
      desc: 'Протягивает наружный воздух через оребрение конденсатора для эффективного сброса тепла конденсации.',
      group: fanGrp, explodeVec: [-0.3, 0.1, 0.88]
    });

    // 5. DOUBLE-ROW COPPER-ALUMINUM CONDENSER WITH 16 U-BENDS & HEADERS
    const cond = new T.Group();
    const core = new T.Mesh(new T.BoxGeometry(1.92, 1.14, 0.16), finMat);
    core.position.set(0, 0.76, -0.44);
    cond.add(core);
    // Horizontal fin texture ribs
    for (let f = 0; f < 14; f++) {
      const rib = new T.Mesh(new T.BoxGeometry(1.93, 0.012, 0.17), darkComp);
      rib.position.set(0, 0.24 + f * 0.08, -0.44);
      cond.add(rib);
    }
    // Copper U-bends on both sides
    for (let i = 0; i < 7; i++) {
      const uL = new T.Mesh(new T.TorusGeometry(0.055, 0.016, 10, 18, Math.PI), copperMat);
      uL.position.set(-0.96, 0.26 + i * 0.155, -0.44);
      uL.rotation.z = Math.PI / 2;
      cond.add(uL);
      const uR = new T.Mesh(new T.TorusGeometry(0.055, 0.016, 10, 18, Math.PI), copperMat);
      uR.position.set(0.96, 0.33 + i * 0.155, -0.44);
      uR.rotation.z = -Math.PI / 2;
      cond.add(uR);
    }
    root.add(cond);
    api.registerPart({
      id: 'kkb_condenser', name: 'Двухрядный медно-алюминиевый конденсатор', category: 'Холодильный контур · HP',
      spec: 'Медь 9.52 мм · 14 U-калачей · Испытание 42 бар',
      desc: 'Двухрядный оребрённый теплообменник для конденсации перегретых паров R410A в жидкость.',
      group: cond, explodeVec: [0, 0.15, -1.08]
    });

    // 6. SCROLL COMPRESSOR WITH ROTALOCK VALVES & OIL SIGHT GLASS
    const comp = new T.Group();
    const cCyl = new T.Mesh(new T.CylinderGeometry(0.22, 0.23, 0.66, 28), darkComp);
    cCyl.position.set(0.56, 0.54, -0.05);
    comp.add(cCyl);
    const cTop = new T.Mesh(new T.SphereGeometry(0.22, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), darkComp);
    cTop.position.set(0.56, 0.87, -0.05);
    comp.add(cTop);
    const cBase = new T.Mesh(new T.BoxGeometry(0.52, 0.03, 0.52), darkComp);
    cBase.position.set(0.56, 0.21, -0.05);
    comp.add(cBase);
    // Brass Rotalock discharge & suction valves
    const vTop = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.12, 16), brassMat);
    vTop.position.set(0.56, 1.09, -0.05);
    comp.add(vTop);
    const vSide = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.14, 16), brassMat);
    vSide.rotation.z = Math.PI / 2;
    vSide.position.set(0.32, 0.72, -0.05);
    comp.add(vSide);
    // Oil level sight glass
    const oilGlass = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.02, 16), new T.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.4 }));
    oilGlass.rotation.x = Math.PI / 2;
    oilGlass.position.set(0.56, 0.34, 0.18);
    comp.add(oilGlass);
    // Copper discharge loop to condenser
    comp.add(makeCoilTube(T, [[0.56, 1.12, -0.05], [0.56, 1.24, -0.22], [0.52, 1.16, -0.44]], 0.02, 0xd97706, 0xb91c1c).mesh);
    root.add(comp);
    api.registerPart({
      id: 'kkb_compressor', name: 'Спиральный компрессор (Scroll Copeland) + Rotalock', category: 'Холодильный контур · Сжатие',
      spec: '380 В 3~ · 12 кВт · Смотровое окно масла POE',
      desc: 'Высокоэффективный спиральный компрессор с вентилями Rotalock, минимальной пульсацией газа и тепловой защитой обмоток.',
      group: comp, explodeVec: [0.95, 0.25, 0.2]
    });

    // 7. LIQUID RECEIVER, SIGHT GLASS, BRASS TXV & DUAL HP/LP MANIFOLD GAUGES
    const rec = new T.Group();
    const tank = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.5, 24), blueRecMat);
    tank.position.set(0.16, 0.48, 0.16);
    rec.add(tank);
    const tCapT = new T.Mesh(new T.SphereGeometry(0.14, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), blueRecMat);
    tCapT.position.set(0.16, 0.73, 0.16);
    rec.add(tCapT);
    // Brass TXV (ТРВ) with diaphragm head
    const txv = new T.Mesh(new T.CylinderGeometry(0.045, 0.035, 0.14, 16), brassMat);
    txv.position.set(0.16, 0.94, 0.18);
    rec.add(txv);
    const txvHead = new T.Mesh(new T.CylinderGeometry(0.062, 0.062, 0.03, 20), chromeMat);
    txvHead.position.set(0.16, 1.02, 0.18);
    rec.add(txvHead);
    // Green moisture indicator sight glass
    const sg = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.024, 16), new T.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.5 }));
    sg.rotation.x = Math.PI / 2;
    sg.position.set(0.16, 0.84, 0.24);
    rec.add(sg);
    // Dual HP (Red) & LP (Blue) Manifold Gauges!
    rec.add(makeGauge(T, 0.07, 1.18, 0.26, 0x0284c7, 0.55));
    rec.add(makeGauge(T, 0.25, 1.18, 0.26, 0xef4444, -0.75));
    root.add(rec);
    api.registerPart({
      id: 'kkb_receiver_txv', name: 'Ресивер, смотровое стекло, ТРВ и манометры HP/LP', category: 'Регулирование и диагностика',
      spec: 'Ресивер 3.5 л · HP 24.5 бар / LP 8.2 бар · ΔT 6 K',
      desc: 'Ресивер аккумулирует жидкий фреон, смотровое стекло контролирует влагу, ТРВ дозирует подачу, а манометры показывают давления HP/LP.',
      group: rec, explodeVec: [0.3, 0.48, 0.92]
    });

    // 8. ELECTRICAL TERMINAL BOX, CONTACTOR & CAPACITOR
    const elec = new T.Group();
    const box = new T.Mesh(new T.BoxGeometry(0.34, 0.38, 0.22), new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 }));
    box.position.set(0.74, 1.06, 0.24);
    elec.add(box);
    const cap = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.17, 18), new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 }));
    cap.position.set(0.65, 1.06, 0.37);
    elec.add(cap);
    const contactor = new T.Mesh(new T.BoxGeometry(0.1, 0.12, 0.08), new T.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 }));
    contactor.position.set(0.8, 1.06, 0.36);
    elec.add(contactor);
    root.add(elec);
    api.registerPart({
      id: 'kkb_electrics', name: 'Клеммный щит, контактор и пусковой конденсатор', category: 'Электроавтоматика HVAC',
      spec: 'Реле давления HP/LP · Конденсатор 45 мкФ',
      desc: 'Содержит силовой контактор компрессора, реле высокого/низкого давления и клеммную колодку межблочной связи.',
      group: elec, explodeVec: [1.12, 0.55, 0.62]
    });

    // Animated R410A flow loop
    const kkbCurve = new T.CatmullRomCurve3([
      new T.Vector3(0.56, 0.94, -0.05),
      new T.Vector3(0.52, 1.18, -0.44),
      new T.Vector3(-0.78, 0.35, -0.44),
      new T.Vector3(0.16, 0.48, 0.16),
      new T.Vector3(0.16, 0.94, 0.18),
      new T.Vector3(0.56, 0.54, -0.05)
    ], true);
    for (let i = 0; i < 12; i++) {
      const m = new T.Mesh(new T.SphereGeometry(0.036, 12, 12), new T.MeshBasicMaterial({ color: 0xf97316 }));
      m.visible = showCycle;
      root.add(m);
      flowParticles.push({ mesh: m, curve: kkbCurve, phase: i / 12 });
    }

    api.setCameraView([3.2, 2.0, 3.2], [0, 0.78, 0]);
    api.selectPart('kkb_compressor', false);
  }

  function mountBench(api, bench) {
    const T = api.THREE;
    const root = api.root;
    const flag = { disposed: false };
    benchDisposed = flag;
    benchCtl = null;
    api.setBadge('HVAC · Стенд: ' + bench.title);
    api.setPanelHeader(bench.title, bench.sub);
    const stand = new T.Group();
    const base = new T.Mesh(new T.CylinderGeometry(1.18, 1.32, 0.12, 48), new T.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 }));
    base.position.y = 0.06;
    base.receiveShadow = true;
    stand.add(base);
    const rim = new T.Mesh(new T.TorusGeometry(1.18, 0.015, 10, 48), new T.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.85, roughness: 0.2 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.122;
    stand.add(rim);
    root.add(stand);
    api.setCameraView([2.6, 1.9, 2.8], [0, 0.45, 0]);
    if (!window.AMKMechReal || !window.AMKMechReal.has(bench.id)) return;
    window.AMKMechReal.mount(api, bench.id, () => flag.disposed).then((ctl) => {
      if (!ctl || flag.disposed) return;
      benchCtl = ctl;
      if (ctl.credit) api.setPanelHeader(bench.title, `${bench.sub} · ${ctl.credit}`);
      api.setCameraView(ctl.view[0], ctl.view[1]);
      if (api.parts.length) api.selectPart(api.parts[0].id, false);
      renderPanel();
    }).catch((e) => console.warn('[studio3d-hvac] стенд', bench.id, e));
  }

  function mount(api) {
    apiRef = api;
    spinningFans = [];
    flowParticles = [];
    if (benchDisposed) benchDisposed.disposed = true;
    benchCtl = null;
    const bench = benchOf(activeModel);
    if (bench) {
      mountBench(api, bench);
      let tAcc = 0;
      api.addAnimCallback((dt) => {
        if (!benchCtl) return;
        if (benchCtl.hooks.studio) benchCtl.hooks.studio(benchF, benchOn);
        benchCtl.update(dt, benchOn ? 1 : 0);
        tAcc += dt;
        if (tAcc > 0.4) { tAcc = 0; updateBenchTele(); }
      });
      renderPanel();
      return;
    }
    if (activeModel === 'fridge') buildNoFrostFridge(api);
    else buildKKBUnit(api);

    api.addAnimCallback((dt, elapsed) => {
      if (compressorOn) {
        spinningFans.forEach(f => { f.mesh.rotation[f.axis] -= dt * f.speed; });
        if (showCycle) {
          flowParticles.forEach(fp => {
            const t = (elapsed * 0.38 + fp.phase) % 1;
            fp.mesh.position.copy(fp.curve.getPointAt(t));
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
      dispose: () => { if (benchDisposed) benchDisposed.disposed = true; benchCtl = null; },
      onSelectPart: () => renderPanel(),
      onPartsChanged: () => renderPanel(),
      resetCamera: () => {
        if (!apiRef) return;
        if (benchCtl && benchCtl.view) apiRef.setCameraView(benchCtl.view[0], benchCtl.view[1]);
        else apiRef.setCameraView([3.2, 2.0, 3.2], [0, 0.95, 0]);
      }
    });
  }
})();
