/**
 * AMK SkillHub × NyVor · 3D Studio: вкладка «ПО / Сборка ПК».
 *  - Конструктор ПК (js/studio3d-pcbuild.js, window.AMKPcBuilder): человек сам собирает компьютер
 *    по шагам из настоящих моделей деталей и подключает каждый кабель, затем запускает POST.
 *  - Пять стендов «Железо ПК» (js/studio3d-hw.js через AMKMechReal): плата, CPU и кулер,
 *    блок питания, накопители, корпус и обдув — с неисправностями.
 */
(function () {
  'use strict';

  let apiRef = null;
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
  const host = { trayHtml, bindTray, rebuild: () => apiRef && apiRef.loadProfession('it') };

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

  function renderPanel() {
    if (!apiRef) return;
    const bench = benchOf(activeModel);
    if (bench) { renderBenchPanel(bench); return; }
    if (window.AMKPcBuilder) window.AMKPcBuilder.render();
  }

  function mount(api) {
    apiRef = api;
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
    if (window.AMKPcBuilder) window.AMKPcBuilder.mount(api, host);
    else api.setPanelHeader('Сборка ПК', 'Не загрузился модуль конструктора (js/studio3d-pcbuild.js)');
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('it', {
      mount,
      dispose: () => {
        if (benchDisposed) benchDisposed.disposed = true;
        benchCtl = null;
        if (window.AMKPcBuilder) window.AMKPcBuilder.dispose();
      },
      onSelectPart: (p) => {
        if (benchOf(activeModel)) { renderPanel(); return; }
        if (window.AMKPcBuilder) window.AMKPcBuilder.onSelectPart(p);
      },
      onPartsChanged: () => { if (benchOf(activeModel)) renderPanel(); },
      resetCamera: () => {
        if (!apiRef) return;
        if (benchCtl && benchCtl.view) apiRef.setCameraView(benchCtl.view[0], benchCtl.view[1]);
        else apiRef.setCameraView([1.0, 1.25, 2.4], [-0.2, 0.5, 0]);
      }
    });
  }
})();
