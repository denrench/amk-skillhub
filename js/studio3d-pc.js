/**
 * AMK SkillHub × NyVor · 3D Studio: Interactive 3D PC Builder & Wiring Lab (IT / ПО)
 * Lets students choose real hardware components (Motherboard, CPU with socket check,
 * Air/AIO Cooler, DDR5/DDR4 RAM, GPU, NVMe/SATA SSD, PSU), route real 3D cables
 * (24-pin ATX, 8-pin EPS, GPU PCIe/12VHPWR, SATA, Front Panel), and run BIOS POST!
 */
(function () {
  'use strict';

  const CATALOG = {
    mobo: [
      { id: 'b650', name: 'ASUS ROG STRIX B650E-F', socket: 'AM5', ramType: 'DDR5', watts: 35, color: 0x111827, accent: 0xef4444 },
      { id: 'z790', name: 'MSI MAG Z790 TOMAHAWK', socket: 'LGA1700', ramType: 'DDR5', watts: 40, color: 0x18181b, accent: 0x38bdf8 },
      { id: 'b550', name: 'Gigabyte B550 AORUS ELITE', socket: 'AM4', ramType: 'DDR4', watts: 30, color: 0x0f172a, accent: 0xf97316 },
      { id: 'none', name: '— Не установлена —', socket: null, ramType: null, watts: 0 }
    ],
    cpu: [
      { id: '7800x3d', name: 'AMD Ryzen 7 7800X3D (AM5 · 120W)', socket: 'AM5', watts: 120, color: 0xcbd5e1 },
      { id: '14700k', name: 'Intel Core i7-14700K (LGA1700 · 180W)', socket: 'LGA1700', watts: 180, color: 0xe2e8f0 },
      { id: '5600x', name: 'AMD Ryzen 5 5600X (AM4 · 65W)', socket: 'AM4', watts: 65, color: 0x94a3b8 },
      { id: 'none', name: '— Не установлен —', socket: null, watts: 0 }
    ],
    cooler: [
      { id: 'aio240', name: 'NZXT Kraken 240mm AIO (СЖО)', watts: 15, kind: 'aio' },
      { id: 'noctua', name: 'Noctua NH-D15 (Башня 2 кулера)', watts: 8, kind: 'air' },
      { id: 'none', name: '— Не установлено —', watts: 0, kind: 'none' }
    ],
    ram: [
      { id: 'ddr5_32', name: 'G.Skill Trident Z5 32GB DDR5 RGB', ramType: 'DDR5', watts: 12, rgb: true },
      { id: 'ddr4_32', name: 'Kingston Fury Beast 32GB DDR4', ramType: 'DDR4', watts: 10, rgb: false },
      { id: 'none', name: '— Не установлена —', ramType: null, watts: 0, rgb: false }
    ],
    gpu: [
      { id: 'rtx4080', name: 'NVIDIA RTX 4080 SUPER 16GB (320W)', watts: 320, len: 0.96, fans: 3, color: 0x1e293b, accent: 0x22c55e },
      { id: 'rx7800', name: 'AMD Radeon RX 7800 XT 16GB (263W)', watts: 263, len: 0.84, fans: 2, color: 0x18181b, accent: 0xef4444 },
      { id: 'rtx4060', name: 'NVIDIA RTX 4060 Compact 8GB (115W)', watts: 115, len: 0.62, fans: 2, color: 0x334155, accent: 0x38bdf8 },
      { id: 'none', name: '— Не установлена —', watts: 0, len: 0, fans: 0 }
    ],
    ssd: [
      { id: 'nvme2t', name: 'Samsung 990 PRO 2TB (NVMe M.2)', kind: 'nvme', watts: 6 },
      { id: 'sata1t', name: 'Crucial MX500 1TB (SATA 2.5")', kind: 'sata', watts: 4 },
      { id: 'none', name: '— Не установлен —', kind: 'none', watts: 0 }
    ],
    psu: [
      { id: 'psu850', name: 'Seasonic Focus GX-850 (850W Gold)', capacity: 850 },
      { id: 'psu550', name: 'be quiet! System Power 10 (550W)', capacity: 550 },
      { id: 'none', name: '— Не установлен —', capacity: 0 }
    ]
  };

  let state = {
    mobo: 'b650',
    cpu: '7800x3d',
    cooler: 'aio240',
    ram: 'ddr5_32',
    gpu: 'rtx4080',
    ssd: 'nvme2t',
    psu: 'psu850',
    wires: { atx24: true, eps8: true, gpuPwr: true, sata: false, frontIo: true },
    poweredOn: false,
    postMsg: 'Нажмите «Запустить ПК (POST-тест)», чтобы проверить совместимость деталей и проводку.',
    postOk: null
  };

  let apiRef = null;
  let spinningFans = [];
  let rgbMeshes = [];

  function findItem(slot, id) {
    return CATALOG[slot].find(x => x.id === id) || CATALOG[slot][0];
  }

  function calcWatts() {
    const mobo = findItem('mobo', state.mobo);
    const cpu = findItem('cpu', state.cpu);
    const cooler = findItem('cooler', state.cooler);
    const ram = findItem('ram', state.ram);
    const gpu = findItem('gpu', state.gpu);
    const ssd = findItem('ssd', state.ssd);
    return mobo.watts + cpu.watts + cooler.watts + ram.watts + gpu.watts + ssd.watts + 25; // +25W case fans
  }

  function runPostCheck() {
    const mobo = findItem('mobo', state.mobo);
    const cpu = findItem('cpu', state.cpu);
    const cooler = findItem('cooler', state.cooler);
    const ram = findItem('ram', state.ram);
    const gpu = findItem('gpu', state.gpu);
    const ssd = findItem('ssd', state.ssd);
    const psu = findItem('psu', state.psu);
    const totalW = calcWatts();
    const errs = [];

    if (mobo.id === 'none') errs.push('[ERR_NO_MOBO] Не установлена материнская плата.');
    if (cpu.id === 'none') errs.push('[ERR_NO_CPU] Не установлен процессор.');
    if (mobo.id !== 'none' && cpu.id !== 'none' && mobo.socket !== cpu.socket) {
      errs.push(`[ERR_SOCKET_MISMATCH] Сокет CPU (${cpu.socket}) не подходит к плате (${mobo.socket})!`);
    }
    if (cooler.id === 'none') errs.push('[ERR_CPU_FAN] Нет охлаждения процессора — риск мгновенного перегрева!');
    if (ram.id === 'none') errs.push('[ERR_NO_RAM] Не установлена оперативная память.');
    if (mobo.id !== 'none' && ram.id !== 'none' && mobo.ramType !== ram.ramType) {
      errs.push(`[ERR_RAM_TYPE] Память ${ram.ramType} несовместима со слотами ${mobo.ramType}!`);
    }
    if (psu.id === 'none') errs.push('[ERR_NO_PSU] Не установлен блок питания.');
    if (psu.id !== 'none' && psu.capacity < totalW) {
      errs.push(`[ERR_PSU_OVERLOAD] Мощности БП (${psu.capacity}W) не хватает для нагрузки (${totalW}W)!`);
    }
    if (!state.wires.atx24) errs.push('[ERR_NO_24PIN] Не подключён основной кабель питания 24-pin ATX.');
    if (!state.wires.eps8) errs.push('[ERR_NO_8PIN_CPU] Не подключён кабель питания процессора 8-pin EPS.');
    if (gpu.id !== 'none' && !state.wires.gpuPwr) errs.push('[ERR_NO_GPU_PWR] Не подключён кабель питания видеокарты PCIe/12VHPWR.');
    if (ssd.kind === 'sata' && !state.wires.sata) errs.push('[ERR_NO_SATA] Для SATA SSD 2.5" нужно подключить кабель SATA Data + Power.');
    if (!state.wires.frontIo) errs.push('[ERR_NO_FPANEL] Не подключён шлейф кнопки питания Front Panel.');

    if (errs.length === 0) {
      state.poweredOn = true;
      state.postOk = true;
      state.postMsg = `✓ BIOS POST OK · ${cpu.name.split(' (')[0]} · ${ram.ramType} 32GB · ${totalW}W / ${psu.capacity}W · Система запущена!`;
      if (window.AMKTheme && window.AMKTheme.playSfx) window.AMKTheme.playSfx('success');
    } else {
      state.poweredOn = false;
      state.postOk = false;
      state.postMsg = errs.join('\n');
      if (window.AMKTheme && window.AMKTheme.playSfx) window.AMKTheme.playSfx('error');
    }
    updateRgbLights();
    renderPanel();
  }

  function updateRgbLights() {
    rgbMeshes.forEach(item => {
      if (!item.mat) return;
      item.mat.emissiveIntensity = state.poweredOn ? item.onInt : 0.04;
    });
  }

  function makeWire(T, pts, r, col) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.TubeGeometry(curve, 24, r, 8, false);
    const mat = new T.MeshStandardMaterial({ color: col, roughness: 0.65, metalness: 0.15 });
    return new T.Mesh(geo, mat);
  }

  function makeFan(T, radius, rgbHex) {
    const g = new T.Group();
    const frame = new T.Mesh(new T.TorusGeometry(radius, 0.018, 10, 24), new T.MeshStandardMaterial({
      color: 0x1e293b, emissive: rgbHex, emissiveIntensity: state.poweredOn ? 0.9 : 0.04
    }));
    g.add(frame);
    rgbMeshes.push({ mat: frame.material, onInt: 0.95 });

    const blades = new T.Group();
    const hub = new T.Mesh(new T.CylinderGeometry(radius * 0.25, radius * 0.25, 0.025, 14), new T.MeshStandardMaterial({ color: 0x0f172a }));
    hub.rotation.x = Math.PI / 2;
    blades.add(hub);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const b = new T.Mesh(new T.BoxGeometry(radius * 0.24, radius * 0.72, 0.008), new T.MeshStandardMaterial({ color: 0x334155 }));
      b.position.set(Math.cos(a) * radius * 0.45, Math.sin(a) * radius * 0.45, 0);
      b.rotation.z = a;
      blades.add(b);
    }
    g.add(blades);
    spinningFans.push({ mesh: blades, axis: 'z', speed: 11 });
    return g;
  }

  function rebuildScene() {
    if (!apiRef) return;
    apiRef.loadProfession('it');
  }

  function renderPanel() {
    if (!apiRef) return;
    const body = apiRef.getPanelBody();
    const mobo = findItem('mobo', state.mobo);
    const psu = findItem('psu', state.psu);
    const totalW = calcWatts();
    const wattOk = psu.capacity >= totalW;

    const slotMeta = [
      { key: 'mobo', label: '1. Материнская плата' },
      { key: 'cpu', label: '2. Процессор (CPU)' },
      { key: 'cooler', label: '3. Охлаждение CPU' },
      { key: 'ram', label: '4. Оперативная память (RAM)' },
      { key: 'gpu', label: '5. Видеокарта (GPU)' },
      { key: 'ssd', label: '6. Накопитель (SSD)' },
      { key: 'psu', label: '7. Блок питания (PSU)' }
    ];

    const wireMeta = [
      { key: 'atx24', label: '24-pin ATX (Плата)' },
      { key: 'eps8', label: '8-pin EPS (CPU)' },
      { key: 'gpuPwr', label: '12VHPWR / PCIe (GPU)' },
      { key: 'sata', label: 'SATA Data + Power' },
      { key: 'frontIo', label: 'Front Panel / USB' }
    ];

    body.innerHTML = `
      <div class="s3d-telemetry-grid">
        <div class="s3d-tel-box">
          <span class="s3d-tel-k">Потребление / БП</span>
          <span class="s3d-tel-v" style="color:${wattOk ? '#4ade80' : '#f87171'}">${totalW}W / ${psu.capacity}W</span>
        </div>
        <div class="s3d-tel-box">
          <span class="s3d-tel-k">Сокет / Память</span>
          <span class="s3d-tel-v">${mobo.socket || 'Нет'} · ${mobo.ramType || '—'}</span>
        </div>
      </div>

      <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
        <button type="button" class="s3d-btn primary" id="s3d-pc-power" style="flex:1;">${state.poweredOn ? '⏻ Выключить ПК' : '⚡ Запустить ПК (POST-тест)'}</button>
        <button type="button" class="s3d-btn" id="s3d-pc-empty">Очистить корпус</button>
      </div>

      <div class="s3d-post-log ${state.postOk === true ? 'ok' : (state.postOk === false ? 'err' : '')}" style="white-space:pre-line;">${apiRef.escapeHtml(state.postMsg)}</div>

      <div class="s3d-status-bar"><strong>Комплектующие ПК</strong></div>
      ${slotMeta.map(sm => `
        <div class="s3d-pc-slot">
          <div class="s3d-pc-slot-head"><span>${sm.label}</span></div>
          <select data-pc-slot="${sm.key}" aria-label="${sm.label}">
            ${CATALOG[sm.key].map(opt => `<option value="${opt.id}" ${state[sm.key] === opt.id ? 'selected' : ''}>${apiRef.escapeHtml(opt.name)}</option>`).join('')}
          </select>
        </div>
      `).join('')}

      <div class="s3d-status-bar" style="margin-top:0.25rem;">
        <strong>Прокладка проводов (Кабели)</strong>
        <button type="button" class="s3d-part-toggle" id="s3d-pc-all-wires">Все кабели</button>
      </div>
      <div class="s3d-wire-grid">
        ${wireMeta.map(w => `
          <button type="button" class="s3d-wire-btn ${state.wires[w.key] ? 'is-connected' : ''}" data-pc-wire="${w.key}">
            <span>${w.label}</span>
            <span>${state.wires[w.key] ? 'ВКЛ' : '—'}</span>
          </button>
        `).join('')}
      </div>
    `;

    body.querySelectorAll('[data-pc-slot]').forEach(sel => {
      sel.addEventListener('change', () => {
        state[sel.getAttribute('data-pc-slot')] = sel.value;
        state.poweredOn = false;
        state.postOk = null;
        state.postMsg = 'Конфигурация изменена. Нажмите «Запустить ПК (POST-тест)» для проверки.';
        rebuildScene();
      });
    });

    body.querySelectorAll('[data-pc-wire]').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.getAttribute('data-pc-wire');
        state.wires[k] = !state.wires[k];
        state.poweredOn = false;
        state.postOk = null;
        rebuildScene();
      });
    });

    const pwrBtn = document.getElementById('s3d-pc-power');
    if (pwrBtn) {
      pwrBtn.addEventListener('click', () => {
        if (state.poweredOn) {
          state.poweredOn = false;
          state.postOk = null;
          state.postMsg = 'Питание ПК выключено.';
          updateRgbLights();
          renderPanel();
        } else {
          runPostCheck();
        }
      });
    }

    const emptyBtn = document.getElementById('s3d-pc-empty');
    if (emptyBtn) {
      emptyBtn.addEventListener('click', () => {
        state.mobo = 'none'; state.cpu = 'none'; state.cooler = 'none';
        state.ram = 'none'; state.gpu = 'none'; state.ssd = 'none'; state.psu = 'none';
        state.wires = { atx24: false, eps8: false, gpuPwr: false, sata: false, frontIo: false };
        state.poweredOn = false;
        state.postOk = null;
        state.postMsg = 'Корпус полностью пуст! Выберите материнскую плату, процессор, память, БП и подключите кабели.';
        rebuildScene();
      });
    }

    const allWiresBtn = document.getElementById('s3d-pc-all-wires');
    if (allWiresBtn) {
      allWiresBtn.addEventListener('click', () => {
        const allOn = state.wires.atx24 && state.wires.eps8 && state.wires.gpuPwr && state.wires.frontIo;
        state.wires = {
          atx24: !allOn, eps8: !allOn, gpuPwr: !allOn,
          sata: !allOn && findItem('ssd', state.ssd).kind === 'sata',
          frontIo: !allOn
        };
        rebuildScene();
      });
    }
  }

  function mount(api) {
    apiRef = api;
    spinningFans = [];
    rgbMeshes = [];

    const T = api.THREE;
    const root = api.root;

    api.setBadge('ПО / IT · 3D Конструктор-сборщик ПК с проводами');
    api.setPanelHeader('Сборка ПК · Комплектующие и кабели', 'Выбирайте реальные детали, прокладывайте кабели и запускайте POST-тест');

    const caseDark = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.72 });
    const glassMat = new T.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.22 });
    const alumMat = new T.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 });

    // 1. ATX MID-TOWER CASE
    const pcCase = new T.Group();
    const caseWalls = [
      [1.42, 1.56, 0.04, 0, 0.86, -0.34], // Motherboard tray / back panel
      [1.42, 0.04, 0.72, 0, 1.64, 0],     // Top
      [1.42, 0.05, 0.72, 0, 0.08, 0],     // Bottom
      [0.05, 1.56, 0.72, -0.7, 0.86, 0],  // Rear IO wall
      [0.04, 1.56, 0.72, 0.7, 0.86, 0],   // Front mesh bezel
      [1.36, 0.34, 0.68, 0, 0.26, 0]      // PSU shroud basement
    ];
    caseWalls.forEach(([w, h, d, x, y, z]) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), caseDark);
      m.position.set(x, y, z);
      pcCase.add(m);
    });
    // 3 Front Intake ARGB Fans + 1 Rear Exhaust Fan
    [0.54, 0.9, 1.26].forEach(y => {
      const f = makeFan(T, 0.15, 0x38bdf8);
      f.rotation.y = Math.PI / 2;
      f.position.set(0.65, y, 0.02);
      pcCase.add(f);
    });
    const rearFan = makeFan(T, 0.14, 0xa855f7);
    rearFan.rotation.y = Math.PI / 2;
    rearFan.position.set(-0.65, 1.24, -0.04);
    pcCase.add(rearFan);
    root.add(pcCase);
    api.registerPart({
      id: 'pc_case', name: 'Корпус ATX Mid-Tower + 4 ARGB вентилятора', category: 'Корпус ПК',
      spec: 'Форм-фактор ATX · 3×120мм вдув + 1×120мм выдув',
      desc: 'Стальной корпус с нижним кожухом БП и сквозной продувкой воздушного потока.',
      group: pcCase, explodeVec: [0, -0.25, -0.45]
    });

    // 2. TEMPERED GLASS SIDE PANEL (Shell)
    const glassGrp = new T.Group();
    const gPanel = new T.Mesh(new T.BoxGeometry(1.38, 1.5, 0.02), glassMat);
    gPanel.position.set(0, 0.86, 0.36);
    glassGrp.add(gPanel);
    root.add(glassGrp);
    api.registerPart({
      id: 'pc_glass', name: 'Боковая панель из закалённого стекла', category: 'Корпус ПК',
      spec: 'Закалённое стекло 4 мм · Быстросъёмная',
      desc: 'Снимите стекло (двойной клик или Взрыв-схема) для удобного доступа к материнской плате и кабелям.',
      group: glassGrp, explodeVec: [0, 0, 1.25], isShell: true
    });

    // 3. MOTHERBOARD
    const moboInfo = findItem('mobo', state.mobo);
    if (moboInfo.id !== 'none') {
      const moboGrp = new T.Group();
      const pcb = new T.Mesh(new T.BoxGeometry(0.84, 0.98, 0.03), new T.MeshStandardMaterial({ color: moboInfo.color, roughness: 0.55, metalness: 0.3 }));
      pcb.position.set(-0.16, 1.0, -0.28);
      moboGrp.add(pcb);
      // VRM Heatsinks
      const vrmTop = new T.Mesh(new T.BoxGeometry(0.32, 0.08, 0.07), alumMat);
      vrmTop.position.set(-0.24, 1.38, -0.24);
      moboGrp.add(vrmTop);
      const vrmLeft = new T.Mesh(new T.BoxGeometry(0.1, 0.34, 0.08), alumMat);
      vrmLeft.position.set(-0.48, 1.18, -0.24);
      moboGrp.add(vrmLeft);
      // Socket frame
      const sock = new T.Mesh(new T.BoxGeometry(0.18, 0.18, 0.03), new T.MeshStandardMaterial({ color: moboInfo.accent, roughness: 0.4 }));
      sock.position.set(-0.22, 1.16, -0.25);
      moboGrp.add(sock);
      // PCIe x16 reinforced slot
      const pcie = new T.Mesh(new T.BoxGeometry(0.36, 0.035, 0.04), alumMat);
      pcie.position.set(-0.26, 0.78, -0.25);
      moboGrp.add(pcie);
      // 24-pin ATX header & 8-pin EPS header
      const h24 = new T.Mesh(new T.BoxGeometry(0.04, 0.2, 0.05), caseDark);
      h24.position.set(0.22, 1.05, -0.24);
      moboGrp.add(h24);
      const h8 = new T.Mesh(new T.BoxGeometry(0.08, 0.04, 0.05), caseDark);
      h8.position.set(-0.48, 1.44, -0.24);
      moboGrp.add(h8);
      root.add(moboGrp);
      api.registerPart({
        id: 'pc_mobo', name: moboInfo.name, category: `Материнская плата (${moboInfo.socket})`,
        spec: `Сокет ${moboInfo.socket} · Память ${moboInfo.ramType} · PCIe 5.0`,
        desc: 'Объединяет процессор, память, видеокарту и накопители через линии PCIe и шины питания VRM.',
        group: moboGrp, explodeVec: [0, 0.1, 0.45]
      });
    }

    // 4. CPU
    const cpuInfo = findItem('cpu', state.cpu);
    if (cpuInfo.id !== 'none') {
      const cpuGrp = new T.Group();
      const ihs = new T.Mesh(new T.BoxGeometry(0.14, 0.14, 0.025), new T.MeshStandardMaterial({ color: cpuInfo.color, metalness: 0.9, roughness: 0.2 }));
      ihs.position.set(-0.22, 1.16, -0.22);
      cpuGrp.add(ihs);
      root.add(cpuGrp);
      api.registerPart({
        id: 'pc_cpu', name: cpuInfo.name, category: `Процессор (${cpuInfo.socket})`,
        spec: `TDP ${cpuInfo.watts}W · Сокет ${cpuInfo.socket}`,
        desc: 'Центральный процессор. Обязательно должен совпадать по сокету с материнской платой.',
        group: cpuGrp, explodeVec: [0, 0.15, 0.75]
      });
    }

    // 5. COOLER (Air Tower or 240mm AIO Liquid with 3D tubes)
    const coolInfo = findItem('cooler', state.cooler);
    if (coolInfo.id !== 'none') {
      const coolGrp = new T.Group();
      if (coolInfo.kind === 'air') {
        const tower = new T.Mesh(new T.BoxGeometry(0.26, 0.28, 0.28), alumMat);
        tower.position.set(-0.22, 1.16, -0.06);
        coolGrp.add(tower);
        const cf = makeFan(T, 0.11, 0xf59e0b);
        cf.rotation.y = Math.PI / 2;
        cf.position.set(-0.08, 1.16, -0.06);
        coolGrp.add(cf);
      } else {
        // AIO Waterblock + LED ring + Top 240mm Radiator + 2 flexible tubes
        const wb = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.08, 20), caseDark);
        wb.rotation.x = Math.PI / 2;
        wb.position.set(-0.22, 1.16, -0.17);
        coolGrp.add(wb);
        const led = new T.Mesh(new T.TorusGeometry(0.065, 0.01, 8, 24), new T.MeshStandardMaterial({
          color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: state.poweredOn ? 1.2 : 0.05
        }));
        led.position.set(-0.22, 1.16, -0.125);
        coolGrp.add(led);
        rgbMeshes.push({ mat: led.material, onInt: 1.2 });
        const rad = new T.Mesh(new T.BoxGeometry(0.68, 0.08, 0.3), caseDark);
        rad.position.set(-0.02, 1.56, -0.05);
        coolGrp.add(rad);
        coolGrp.add(makeWire(T, [[-0.14, 1.19, -0.16], [0.12, 1.25, 0.04], [0.24, 1.52, -0.02]], 0.016, 0x1e293b));
        coolGrp.add(makeWire(T, [[-0.14, 1.12, -0.16], [0.16, 1.2, 0.08], [0.28, 1.52, -0.08]], 0.016, 0x1e293b));
      }
      root.add(coolGrp);
      api.registerPart({
        id: 'pc_cooler', name: coolInfo.name, category: 'Охлаждение CPU',
        spec: `Энергопотребление ${coolInfo.watts}W`,
        desc: 'Отводит тепло от крышки процессора через термопасту на радиатор и вентиляторы.',
        group: coolGrp, explodeVec: [0, 0.35, 0.95]
      });
    }

    // 6. RAM (2 sticks in A2/B2 Dual Channel)
    const ramInfo = findItem('ram', state.ram);
    if (ramInfo.id !== 'none') {
      const ramGrp = new T.Group();
      [0.03, 0.11].forEach(dx => {
        const stick = new T.Mesh(new T.BoxGeometry(0.022, 0.28, 0.08), caseDark);
        stick.position.set(dx, 1.16, -0.22);
        ramGrp.add(stick);
        if (ramInfo.rgb) {
          const bar = new T.Mesh(new T.BoxGeometry(0.024, 0.28, 0.015), new T.MeshStandardMaterial({
            color: 0xc084fc, emissive: 0xa855f7, emissiveIntensity: state.poweredOn ? 1.1 : 0.05
          }));
          bar.position.set(dx, 1.16, -0.175);
          ramGrp.add(bar);
          rgbMeshes.push({ mat: bar.material, onInt: 1.1 });
        }
      });
      root.add(ramGrp);
      api.registerPart({
        id: 'pc_ram', name: ramInfo.name, category: `Оперативная память (${ramInfo.ramType})`,
        spec: `2×16 ГБ Dual-Channel · ${ramInfo.ramType}`,
        desc: 'Устанавливается в слоты A2 и B2 для активации двухканального режима работы памяти.',
        group: ramGrp, explodeVec: [0.35, 0.25, 0.85]
      });
    }

    // 7. GPU
    const gpuInfo = findItem('gpu', state.gpu);
    if (gpuInfo.id !== 'none') {
      const gpuGrp = new T.Group();
      const gx = -0.62 + gpuInfo.len / 2;
      const body = new T.Mesh(new T.BoxGeometry(gpuInfo.len, 0.12, 0.28), new T.MeshStandardMaterial({ color: gpuInfo.color, roughness: 0.35, metalness: 0.7 }));
      body.position.set(gx, 0.78, -0.12);
      gpuGrp.add(body);
      const strip = new T.Mesh(new T.BoxGeometry(gpuInfo.len * 0.6, 0.022, 0.015), new T.MeshStandardMaterial({
        color: gpuInfo.accent, emissive: gpuInfo.accent, emissiveIntensity: state.poweredOn ? 1.0 : 0.05
      }));
      strip.position.set(gx, 0.8, 0.025);
      gpuGrp.add(strip);
      rgbMeshes.push({ mat: strip.material, onInt: 1.0 });
      root.add(gpuGrp);
      api.registerPart({
        id: 'pc_gpu', name: gpuInfo.name, category: 'Видеокарта (PCIe x16)',
        spec: `TDP ${gpuInfo.watts}W · Требует доп. питание PCIe/12VHPWR`,
        desc: 'Графический ускоритель для 3D-рендеринга, нейросетей и вычислений. Требует подключения силового кабеля от БП.',
        group: gpuGrp, explodeVec: [0, -0.15, 1.05]
      });
    }

    // 8. SSD (NVMe M.2 or 2.5" SATA)
    const ssdInfo = findItem('ssd', state.ssd);
    if (ssdInfo.id !== 'none') {
      const ssdGrp = new T.Group();
      if (ssdInfo.kind === 'nvme') {
        const m2 = new T.Mesh(new T.BoxGeometry(0.22, 0.055, 0.018), new T.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.6 }));
        m2.position.set(-0.24, 0.9, -0.25);
        ssdGrp.add(m2);
      } else {
        const s25 = new T.Mesh(new T.BoxGeometry(0.18, 0.24, 0.03), new T.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.4, metalness: 0.5 }));
        s25.position.set(0.42, 0.62, -0.28);
        ssdGrp.add(s25);
      }
      root.add(ssdGrp);
      api.registerPart({
        id: 'pc_ssd', name: ssdInfo.name, category: 'Накопитель SSD',
        spec: ssdInfo.kind === 'nvme' ? 'PCIe 4.0 x4 · До 7450 МБ/с' : 'SATA III 6 Гбит/с · Требует SATA кабель',
        desc: 'Твердотельный накопитель для ОС и проектов. NVMe ставится прямо в плату, а SATA 2.5" требует подключения кабелей питания и данных.',
        group: ssdGrp, explodeVec: [0.45, -0.1, 0.7]
      });
    }

    // 9. PSU
    const psuInfo = findItem('psu', state.psu);
    if (psuInfo.id !== 'none') {
      const psuGrp = new T.Group();
      const box = new T.Mesh(new T.BoxGeometry(0.42, 0.24, 0.44), new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.65 }));
      box.position.set(-0.44, 0.22, -0.05);
      psuGrp.add(box);
      const label = new T.Mesh(new T.BoxGeometry(0.28, 0.1, 0.01), new T.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 }));
      label.position.set(-0.44, 0.22, 0.175);
      psuGrp.add(label);
      root.add(psuGrp);
      api.registerPart({
        id: 'pc_psu', name: psuInfo.name, category: 'Блок питания (PSU)',
        spec: `Мощность ${psuInfo.capacity}W · Линии +12V / +5V / +3.3V`,
        desc: 'Преобразует 220В в стабилизированные линии питания для материнской платы, CPU, GPU и накопителей.',
        group: psuGrp, explodeVec: [-0.95, -0.25, 0.4]
      });
    }

    // 10. 3D ROUTED CABLES (Wires)
    const wiresGrp = new T.Group();
    if (state.wires.atx24) {
      wiresGrp.add(makeWire(T, [[-0.22, 0.26, -0.18], [0.34, 0.36, -0.22], [0.34, 1.05, -0.18], [0.22, 1.05, -0.24]], 0.022, 0x38bdf8));
    }
    if (state.wires.eps8) {
      wiresGrp.add(makeWire(T, [[-0.45, 0.32, -0.26], [-0.56, 0.85, -0.32], [-0.54, 1.48, -0.28], [-0.48, 1.44, -0.24]], 0.015, 0xf59e0b));
    }
    if (state.wires.gpuPwr && gpuInfo.id !== 'none') {
      const gxEnd = -0.62 + gpuInfo.len * 0.72;
      wiresGrp.add(makeWire(T, [[-0.22, 0.28, 0.05], [gxEnd, 0.42, 0.12], [gxEnd, 0.78, 0.02]], 0.016, 0xef4444));
    }
    if (state.wires.sata) {
      wiresGrp.add(makeWire(T, [[-0.2, 0.24, -0.2], [0.28, 0.34, -0.24], [0.42, 0.52, -0.26]], 0.011, 0x22c55e));
      wiresGrp.add(makeWire(T, [[0.2, 0.64, -0.25], [0.32, 0.6, -0.22], [0.42, 0.56, -0.26]], 0.009, 0xdc2626));
    }
    if (state.wires.frontIo) {
      wiresGrp.add(makeWire(T, [[0.66, 1.48, -0.12], [0.58, 0.52, -0.22], [0.1, 0.54, -0.25]], 0.01, 0xa855f7));
    }
    if (wiresGrp.children.length > 0) {
      root.add(wiresGrp);
      api.registerPart({
        id: 'pc_wires', name: 'Жгуты кабелей питания и данных (24-pin, 8-pin, PCIe, SATA)', category: 'Кабель-менеджмент',
        spec: 'Синий 24-pin · Жёлтый CPU 8-pin · Красный GPU · Фиолетовый F-Panel',
        desc: 'Трассировка реальных силовых и сигнальных кабелей внутри системного блока.',
        group: wiresGrp, explodeVec: [0.45, 0.15, 0.85]
      });
    }

    api.setCameraView([2.15, 1.35, 2.55], [0, 0.86, 0]);

    api.addAnimCallback((dt) => {
      if (state.poweredOn) {
        spinningFans.forEach(f => { f.mesh.rotation[f.axis] -= dt * f.speed; });
      }
    });

    renderPanel();
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('it', {
      mount,
      onSelectPart: () => {},
      onPartsChanged: () => {},
      onDisassembleAll: () => {
        if (!apiRef) return;
        apiRef.setExplode(1);
        apiRef.parts.forEach(p => { p.detached = true; });
      },
      onAssembleAll: () => {
        if (!apiRef) return;
        apiRef.setExplode(0);
        apiRef.parts.forEach(p => { p.detached = false; });
      },
      resetCamera: () => apiRef && apiRef.setCameraView([2.15, 1.35, 2.55], [0, 0.86, 0])
    });
  }
})();
