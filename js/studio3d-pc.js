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

  // Процедурные стенды «Железо ПК» (js/studio3d-hw.js через AMKMechReal)
  let activeModel = 'builder';
  const BENCHES = [
    { id: 'pc_mobo', label: 'Мат. плата', title: 'Материнская плата: VRM, POST и Q-код', sub: 'Сокет AM5, 12+2 фаз VRM, DDR5 в A2/B2, PCIe, M.2, CMOS, 24-pin и 8-pin, debug-светодиоды', sw: 'Питание ПК', sl: 'Нагрузка на процессор 0…100 %',
      faults: [['none', 'Норма'], ['noeps', 'Нет 8-pin EPS'], ['noram', 'Память не вставлена'], ['cmos', 'Села батарейка CMOS']] },
    { id: 'pc_cool', label: 'CPU и кулер', title: 'Процессор и охлаждение: путь тепла и троттлинг', sub: 'Кристалл, крышка, термопаста, медное основание, тепловые трубки, рёбра и вентилятор 120 мм', sw: 'ПК включён', sl: 'Нагрузка на процессор 0…100 %',
      faults: [['none', 'Норма'], ['nopaste', 'Без термопасты'], ['film', 'Плёнка на кулере'], ['fanstop', 'Вентилятор стоит']] },
    { id: 'pc_psu', label: 'Блок питания', title: 'Блок питания ATX 850 Вт в разрезе', sub: 'Фильтр, мост, APFC, конденсатор 400 В, трансформатор, выпрямитель, модульная панель и электронная нагрузка', sw: 'Сеть 230 В', sl: 'Нагрузка 0…950 Вт',
      faults: [['none', 'Норма'], ['caps', 'Высохли конденсаторы'], ['fan', 'Вентилятор не крутится'], ['short', 'КЗ на 12 В']] },
    { id: 'pc_storage', label: 'Накопители', title: 'Накопители и память: HDD, SATA SSD, NVMe, DDR5', sub: 'HDD без крышки с пластинами и головками, SATA SSD, NVMe M.2 с радиатором, модуль DDR5 и шины к процессору', sw: 'Копирование', sl: 'Большой файл ← → мелкие файлы',
      faults: [['none', 'Норма'], ['bad', 'HDD: бэд-сектора'], ['hot', 'NVMe без радиатора']] },
    { id: 'pc_air', label: 'Корпус и обдув', title: 'Корпус Mid-Tower: потоки воздуха и давление', sub: '3 вентилятора на вдув, задний и 2 верхних на выдув, пылевой фильтр, кулер CPU и видеокарта', sw: 'ПК включён', sl: 'Обороты вентиляторов 30…100 %',
      faults: [['none', 'Норма'], ['reverse', 'Фронт стоит наоборот'], ['dust', 'Фильтр забит'], ['norear', 'Задний отключён']] }
  ];
  const benchOf = (id) => BENCHES.find((b) => b.id === id) || null;
  let benchCtl = null;
  let benchOn = true;
  let benchF = 0.5;
  let benchXray = false;
  let benchFault = 'none';
  let benchDisposed = null;

  function trayHtml() {
    const all = [{ id: 'builder', label: 'Сборка ПК' }].concat(BENCHES);
    return `
      <div class="s3d-sec-label"><span>Конструктор и стенды (${all.length})</span></div>
      <div class="s3d-tray">
        ${all.map((b) => `<button type="button" class="s3d-tray-btn ${activeModel === b.id ? 'is-active' : ''}" data-pc-model="${b.id}">${b.label}</button>`).join('')}
      </div>`;
  }
  function bindTray(body) {
    body.querySelectorAll('[data-pc-model]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-pc-model');
        if (next === activeModel) return;
        activeModel = next;
        benchXray = false;
        benchFault = 'none';
        apiRef.loadProfession('it');
      });
    });
  }
  function benchTele() {
    return benchCtl && benchCtl.hooks.tele ? benchCtl.hooks.tele() : { k1: 'Стенд', v1: 'загрузка…', k2: '', v2: '' };
  }
  function updateBenchTele() {
    const t = benchTele();
    [['k1', t.k1], ['v1', t.v1], ['k2', t.k2], ['v2', t.v2]].forEach(([id, v]) => {
      const el = document.getElementById('s3d-pc-' + id);
      if (el) el.textContent = v;
    });
  }
  function renderBenchPanel(bench) {
    const body = apiRef.getPanelBody();
    const t = benchTele();
    const esc = apiRef.escapeHtml;
    const topHtml = trayHtml() + `
      <div class="s3d-telemetry-grid">
        <div class="s3d-tel-box"><span class="s3d-tel-k" id="s3d-pc-k1">${esc(t.k1)}</span><span class="s3d-tel-v" id="s3d-pc-v1">${esc(t.v1)}</span></div>
        <div class="s3d-tel-box"><span class="s3d-tel-k" id="s3d-pc-k2">${esc(t.k2)}</span><span class="s3d-tel-v" id="s3d-pc-v2">${esc(t.v2)}</span></div>
      </div>
      <div class="s3d-ctrl-card">
        <div class="s3d-ctrl-row">
          <span>${bench.sw}</span>
          <button type="button" class="s3d-switch ${benchOn ? 'is-on' : ''}" id="s3d-pc-bon" role="switch" aria-checked="${benchOn}" aria-label="${bench.sw}"></button>
        </div>
        <div class="s3d-ctrl-row" style="gap:0.75rem;">
          <span style="white-space:nowrap;">${bench.sl}</span>
          <input type="range" id="s3d-pc-bf" min="0" max="100" value="${Math.round(benchF * 100)}" style="flex:1;accent-color:#38bdf8;cursor:pointer;" aria-label="${bench.sl}">
        </div>
        <div class="s3d-ctrl-row">
          <span>Прозрачный корпус (Рентген)</span>
          <button type="button" class="s3d-switch ${benchXray ? 'is-on' : ''}" id="s3d-pc-bx" role="switch" aria-checked="${benchXray}" aria-label="Рентген"></button>
        </div>
      </div>
      <div class="s3d-sec-label"><span>Неисправность</span></div>
      <div class="s3d-tray">
        ${bench.faults.map(([id, label]) => `<button type="button" class="s3d-tray-btn ${benchFault === id ? 'is-active' : ''}" data-pc-fault="${id}" aria-pressed="${benchFault === id}">${label}</button>`).join('')}
      </div>`;
    apiRef.renderDefaultInspector(body, { topHtml });
    bindTray(body);
    const on = document.getElementById('s3d-pc-bon');
    if (on) on.addEventListener('click', () => { benchOn = !benchOn; renderPanel(); });
    const f = document.getElementById('s3d-pc-bf');
    if (f) f.addEventListener('input', () => { benchF = Number(f.value) / 100; });
    const x = document.getElementById('s3d-pc-bx');
    if (x) x.addEventListener('click', () => { benchXray = !benchXray; apiRef.setXRay(benchXray); renderPanel(); });
    body.querySelectorAll('[data-pc-fault]').forEach((btn) => {
      btn.addEventListener('click', () => {
        benchFault = btn.getAttribute('data-pc-fault');
        if (benchCtl && benchCtl.hooks.set) benchCtl.hooks.set({ fault: benchFault });
        renderPanel();
      });
    });
  }
  function mountBench(api, bench) {
    const T = api.THREE;
    const flag = { disposed: false };
    benchDisposed = flag;
    benchCtl = null;
    api.setBadge('ПО / IT · Стенд: ' + bench.title);
    api.setPanelHeader(bench.title, bench.sub);
    const base = new T.Mesh(new T.CylinderGeometry(1.18, 1.32, 0.12, 48), new T.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 }));
    base.position.y = 0.06;
    base.receiveShadow = true;
    api.root.add(base);
    const rim = new T.Mesh(new T.TorusGeometry(1.18, 0.015, 10, 48), new T.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85, roughness: 0.2 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.122;
    api.root.add(rim);
    api.setCameraView([2.4, 1.9, 2.6], [0, 0.45, 0]);
    if (!window.AMKMechReal || !window.AMKMechReal.has(bench.id)) return;
    window.AMKMechReal.mount(api, bench.id, () => flag.disposed).then((ctl) => {
      if (!ctl || flag.disposed) return;
      benchCtl = ctl;
      if (ctl.hooks.set) ctl.hooks.set({ fault: benchFault });
      if (ctl.credit) api.setPanelHeader(bench.title, `${bench.sub} · ${ctl.credit}`);
      api.setCameraView(ctl.view[0], ctl.view[1]);
      renderPanel();
    }).catch((e) => console.warn('[studio3d-pc] стенд', bench.id, e));
  }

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
    const bench = benchOf(activeModel);
    if (bench) { renderBenchPanel(bench); return; }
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

    body.innerHTML = trayHtml() + `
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

    bindTray(body);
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

    const T = api.THREE;
    const root = api.root;

    api.setBadge('ПО / IT · 3D Конструктор-сборщик ПК с проводами');
    api.setPanelHeader('Сборка ПК · Комплектующие и кабели', 'Выбирайте реальные детали, прокладывайте кабели и запускайте POST-тест');

    const caseDark = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.72 });
    const glassMat = new T.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.22 });
    const alumMat = new T.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 });

    // 1. ATX MID-TOWER CASE (Feet, Dust Filter, Perforated Mesh & 4 ARGB Fans)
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
    // 4 case feet + top magnetic dust filter + front I/O power LED
    [[-0.56, -0.26], [0.56, -0.26], [-0.56, 0.26], [0.56, 0.26]].forEach(([fx, fz]) => {
      const foot = new T.Mesh(new T.CylinderGeometry(0.055, 0.06, 0.06, 16), alumMat);
      foot.position.set(fx, 0.03, fz);
      pcCase.add(foot);
    });
    const topFilter = new T.Mesh(new T.BoxGeometry(0.86, 0.012, 0.44), new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.4 }));
    topFilter.position.set(0.02, 1.666, -0.02);
    pcCase.add(topFilter);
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
      desc: 'Стальной корпус с нижним кожухом БП, пылевым фильтром и сквозной продувкой воздушного потока.',
      group: pcCase, explodeVec: [0, -0.25, -0.45]
    });

    // 2. TEMPERED GLASS SIDE PANEL WITH FRAME & THUMBSCREWS (Shell)
    const glassGrp = new T.Group();
    const gPanel = new T.Mesh(new T.BoxGeometry(1.38, 1.5, 0.02), glassMat);
    gPanel.position.set(0, 0.86, 0.36);
    glassGrp.add(gPanel);
    [[-0.64, 1.54], [0.64, 1.54], [-0.64, 0.18], [0.64, 0.18]].forEach(([sx, sy]) => {
      const screw = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.032, 14), alumMat);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(sx, sy, 0.37);
      glassGrp.add(screw);
    });
    root.add(glassGrp);
    api.registerPart({
      id: 'pc_glass', name: 'Боковая панель из закалённого стекла', category: 'Корпус ПК',
      spec: 'Закалённое стекло 4 мм · 4 быстросъёмных винта',
      desc: 'Снимите стекло (двойной клик или Взрыв-схема) для удобного доступа к материнской плате и кабелям.',
      group: glassGrp, explodeVec: [0, 0, 1.25], isShell: true
    });

    // 3. HIGH-DETAIL MOTHERBOARD (VRM fins, Chipset heatsink, 4 DIMM slots, Capacitors, Steel PCIe)
    const moboInfo = findItem('mobo', state.mobo);
    if (moboInfo.id !== 'none') {
      const moboGrp = new T.Group();
      const pcb = new T.Mesh(new T.BoxGeometry(0.84, 0.98, 0.03), new T.MeshStandardMaterial({ color: moboInfo.color, roughness: 0.5, metalness: 0.32 }));
      pcb.position.set(-0.16, 1.0, -0.28);
      moboGrp.add(pcb);
      // VRM Heatsinks + Accent Stripe
      const vrmTop = new T.Mesh(new T.BoxGeometry(0.36, 0.09, 0.075), alumMat);
      vrmTop.position.set(-0.24, 1.39, -0.24);
      moboGrp.add(vrmTop);
      const vrmLeft = new T.Mesh(new T.BoxGeometry(0.11, 0.38, 0.09), alumMat);
      vrmLeft.position.set(-0.49, 1.18, -0.235);
      moboGrp.add(vrmLeft);
      const ioGlow = new T.Mesh(new T.BoxGeometry(0.03, 0.24, 0.096), new T.MeshStandardMaterial({
        color: moboInfo.accent, emissive: moboInfo.accent, emissiveIntensity: state.poweredOn ? 1.1 : 0.06
      }));
      ioGlow.position.set(-0.49, 1.18, -0.235);
      moboGrp.add(ioGlow);
      rgbMeshes.push({ mat: ioGlow.material, onInt: 1.1 });
      // Chipset Heatsink (PCH)
      const pch = new T.Mesh(new T.BoxGeometry(0.22, 0.18, 0.04), alumMat);
      pch.position.set(0.08, 0.66, -0.25);
      moboGrp.add(pch);
      // 4 DIMM Slots
      [-0.01, 0.03, 0.07, 0.11].forEach(dx => {
        const slot = new T.Mesh(new T.BoxGeometry(0.014, 0.28, 0.03), caseDark);
        slot.position.set(dx, 1.16, -0.26);
        moboGrp.add(slot);
      });
      // Solid-state VRM capacitors
      for (let c = 0; c < 6; c++) {
        const cap = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.025, 10), alumMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(-0.38 + c * 0.048, 1.31, -0.255);
        moboGrp.add(cap);
      }
      // Socket frame
      const sock = new T.Mesh(new T.BoxGeometry(0.18, 0.18, 0.03), new T.MeshStandardMaterial({ color: moboInfo.accent, roughness: 0.35, metalness: 0.6 }));
      sock.position.set(-0.22, 1.16, -0.25);
      moboGrp.add(sock);
      // Dual PCIe x16 reinforced steel slots
      [0.78, 0.62].forEach(py => {
        const pcie = new T.Mesh(new T.BoxGeometry(0.36, 0.032, 0.04), alumMat);
        pcie.position.set(-0.26, py, -0.25);
        moboGrp.add(pcie);
      });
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
        spec: `Сокет ${moboInfo.socket} · Память ${moboInfo.ramType} · PCIe 5.0 · VRM`,
        desc: 'Объединяет процессор, память, видеокарту и накопители через линии PCIe и силовые фазы питания VRM.',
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

    // 5. HIGH-DETAIL COOLER (Multi-Fin Copper Heatpipe Tower or 240mm AIO Liquid with LCD & 2 Fans)
    const coolInfo = findItem('cooler', state.cooler);
    if (coolInfo.id !== 'none') {
      const coolGrp = new T.Group();
      const copperMat = new T.MeshStandardMaterial({ color: 0xd97706, roughness: 0.26, metalness: 0.9 });
      if (coolInfo.kind === 'air') {
        for (let f = 0; f < 10; f++) {
          const fin = new T.Mesh(new T.BoxGeometry(0.24, 0.012, 0.28), alumMat);
          fin.position.set(-0.22, 1.03 + f * 0.028, -0.06);
          coolGrp.add(fin);
        }
        // 4 copper heatpipe tips
        [-0.08, -0.02, 0.04, 0.1].forEach(hz => {
          const hp = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.31, 10), copperMat);
          hp.position.set(-0.22, 1.16, -0.06 + hz * 0.8);
          coolGrp.add(hp);
        });
        const cf = makeFan(T, 0.115, 0xf59e0b);
        cf.rotation.y = Math.PI / 2;
        cf.position.set(-0.08, 1.16, -0.06);
        coolGrp.add(cf);
      } else {
        // AIO Waterblock + Live LCD Temp Dial + Top 240mm Radiator with 2 ARGB Fans + Braided Tubes
        const wb = new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.085, 24), caseDark);
        wb.rotation.x = Math.PI / 2;
        wb.position.set(-0.22, 1.16, -0.17);
        coolGrp.add(wb);
        const led = new T.Mesh(new T.TorusGeometry(0.072, 0.011, 10, 28), new T.MeshStandardMaterial({
          color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: state.poweredOn ? 1.25 : 0.06
        }));
        led.position.set(-0.22, 1.16, -0.122);
        coolGrp.add(led);
        rgbMeshes.push({ mat: led.material, onInt: 1.25 });
        const lcdC = document.createElement('canvas');
        lcdC.width = 128; lcdC.height = 128;
        const lCtx = lcdC.getContext('2d');
        lCtx.fillStyle = '#050914'; lCtx.fillRect(0, 0, 128, 128);
        lCtx.fillStyle = '#38bdf8'; lCtx.font = 'bold 38px monospace'; lCtx.textAlign = 'center';
        lCtx.fillText('42°C', 64, 66);
        lCtx.fillStyle = '#94a3b8'; lCtx.font = 'bold 18px sans-serif';
        lCtx.fillText('CPU', 64, 96);
        const lcdFace = new T.Mesh(new T.CircleGeometry(0.062, 24), new T.MeshStandardMaterial({
          map: new T.CanvasTexture(lcdC), emissive: 0x0ea5e9, emissiveIntensity: state.poweredOn ? 0.55 : 0.04
        }));
        lcdFace.position.set(-0.22, 1.16, -0.121);
        coolGrp.add(lcdFace);
        rgbMeshes.push({ mat: lcdFace.material, onInt: 0.55 });
        // Top 240mm Radiator + 2 spinning ARGB fans
        const rad = new T.Mesh(new T.BoxGeometry(0.7, 0.075, 0.3), caseDark);
        rad.position.set(-0.02, 1.57, -0.05);
        coolGrp.add(rad);
        [-0.18, 0.14].forEach(rx => {
          const rf = makeFan(T, 0.135, 0x38bdf8);
          rf.rotation.x = Math.PI / 2;
          rf.position.set(rx, 1.52, -0.05);
          coolGrp.add(rf);
        });
        coolGrp.add(makeWire(T, [[-0.14, 1.19, -0.16], [0.12, 1.25, 0.04], [0.24, 1.54, -0.02]], 0.017, 0x1e293b));
        coolGrp.add(makeWire(T, [[-0.14, 1.12, -0.16], [0.16, 1.2, 0.08], [0.28, 1.54, -0.08]], 0.017, 0x1e293b));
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

    // 7. HIGH-DETAIL GPU (Backplate, Heatsink Fins, Copper Pipes, Spinning Fans & RGB Bar)
    const gpuInfo = findItem('gpu', state.gpu);
    if (gpuInfo.id !== 'none') {
      const gpuGrp = new T.Group();
      const gx = -0.62 + gpuInfo.len / 2;
      const body = new T.Mesh(new T.BoxGeometry(gpuInfo.len, 0.11, 0.28), new T.MeshStandardMaterial({ color: gpuInfo.color, roughness: 0.32, metalness: 0.72 }));
      body.position.set(gx, 0.78, -0.12);
      gpuGrp.add(body);
      // Brushed metal top backplate
      const backplate = new T.Mesh(new T.BoxGeometry(gpuInfo.len, 0.012, 0.282), alumMat);
      backplate.position.set(gx, 0.84, -0.12);
      gpuGrp.add(backplate);
      // Visible aluminum heatsink fins along side
      const finCount = Math.max(8, Math.floor(gpuInfo.len * 18));
      for (let f = 0; f < finCount; f++) {
        const fin = new T.Mesh(new T.BoxGeometry(0.008, 0.075, 0.025), alumMat);
        fin.position.set(-0.58 + f * ((gpuInfo.len - 0.08) / finCount), 0.775, 0.015);
        gpuGrp.add(fin);
      }
      // Underside spinning GPU fans
      for (let i = 0; i < gpuInfo.fans; i++) {
        const fx = -0.62 + ((i + 0.5) / gpuInfo.fans) * gpuInfo.len;
        const gf = makeFan(T, Math.min(0.11, (gpuInfo.len / gpuInfo.fans) * 0.42), gpuInfo.accent);
        gf.rotation.x = Math.PI / 2;
        gf.position.set(fx, 0.72, -0.12);
        gpuGrp.add(gf);
      }
      const strip = new T.Mesh(new T.BoxGeometry(gpuInfo.len * 0.62, 0.02, 0.016), new T.MeshStandardMaterial({
        color: gpuInfo.accent, emissive: gpuInfo.accent, emissiveIntensity: state.poweredOn ? 1.15 : 0.05
      }));
      strip.position.set(gx, 0.82, 0.025);
      gpuGrp.add(strip);
      rgbMeshes.push({ mat: strip.material, onInt: 1.15 });
      root.add(gpuGrp);
      api.registerPart({
        id: 'pc_gpu', name: gpuInfo.name, category: 'Видеокарта (PCIe x16)',
        spec: `TDP ${gpuInfo.watts}W · ${gpuInfo.fans} вентилятора · PCIe/12VHPWR`,
        desc: 'Графический ускоритель с металлическим бэкплейтом и активным охлаждением. Требует подключения силового кабеля от БП.',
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
      dispose: () => { if (benchDisposed) benchDisposed.disposed = true; benchCtl = null; },
      onSelectPart: () => { if (benchOf(activeModel)) renderPanel(); },
      onPartsChanged: () => { if (benchOf(activeModel)) renderPanel(); },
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
      resetCamera: () => {
        if (!apiRef) return;
        if (benchCtl && benchCtl.view) apiRef.setCameraView(benchCtl.view[0], benchCtl.view[1]);
        else apiRef.setCameraView([2.15, 1.35, 2.55], [0, 0.86, 0]);
      }
    });
  }
})();
