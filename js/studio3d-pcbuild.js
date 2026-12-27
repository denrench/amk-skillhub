/**
 * AMK SkillHub — конструктор ПК для вкладки «ПО / Сборка ПК» 3D-студии.
 * Человек сам выбирает и ставит каждую деталь по шагам: корпус, блок питания, плату, процессор,
 * память, термопасту и кулер, накопители, видеокарту — и подключает каждый кабель отдельно.
 * Совместимость проверяется на каждом шаге (сокет, тип памяти, форм-фактор, длина видеокарты,
 * высота кулера, радиатор СЖО, разъёмы питания БП). Запуск проходит POST с debug-светодиодами
 * и картинкой на мониторе; стресс-тест показывает перегрев, троттлинг и нехватку мощности БП.
 *
 * Внешний вид деталей берётся из настоящих моделей GLB (assets/models/pc/*.glb, см. MODELS).
 * Пока файла нет или он грузится, на его месте простая процедурная замена того же размера.
 * Кабели строятся по месту трубками, потому что их трасса зависит от сборки.
 *
 * API: window.AMKPcBuilder = { mount(api, host), onSelectPart(p), dispose() }
 * host = { trayHtml(), bindTray(body), rebuild() } — из js/studio3d-pc.js.
 */
(function () {
  'use strict';
  const S = 0.0022; // 1 мм в единицах сцены
  const PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LS = 'amk_pcbuild_v1';
  const MODEL_DIR = 'assets/models/pc/';

  // ───────────── Каталог ─────────────
  const CASES = [
    { id: 'mid', name: 'Corsair 4000D Airflow', short: 'Mid-Tower ATX', forms: ['ATX', 'mATX'], H: 466, D: 453, W: 230, gpuMax: 360, coolerMax: 170, rads: { top: 360, front: 360 }, frontFans: 3, model: 'case-4000d' },
    { id: 'mini', name: 'Compact M (Mini-Tower)', short: 'Mini-Tower mATX', forms: ['mATX'], H: 390, D: 400, W: 210, gpuMax: 300, coolerMax: 150, rads: { front: 240 }, frontFans: 2, model: null }
  ];
  const PSUS = [
    { id: 'p500', name: 'Aerocool KCAS 500 W Bronze', watts: 500, modular: false, pcie: 2, hpwr: false, eps: 1, model: 'psu-kcas' },
    { id: 'p750', name: 'Corsair RM750 Gold (модульный)', watts: 750, modular: true, pcie: 3, hpwr: false, eps: 2, model: 'psu-hx1000' },
    { id: 'p1000', name: 'Corsair HX1000 Platinum ATX 3.0', watts: 1000, modular: true, pcie: 4, hpwr: true, eps: 2, model: 'psu-hx1000' }
  ];
  const MOBOS = [
    { id: 'x570', name: 'ASUS Prime X570-Pro', form: 'ATX', socket: 'AM4', ram: 'DDR4', eps: 2, m2: 2, sata: 6, qcode: false, model: 'mb-x570' },
    { id: 'b550', name: 'ASUS ROG Strix B550-F', form: 'ATX', socket: 'AM4', ram: 'DDR4', eps: 1, m2: 2, sata: 6, qcode: false, model: 'mb-b550' },
    { id: 'b650', name: 'B650 Gaming (ATX, AM5)', form: 'ATX', socket: 'AM5', ram: 'DDR5', eps: 2, m2: 3, sata: 4, qcode: false, model: 'mb-x570' },
    { id: 'z790', name: 'MSI MPG Z790 Edge', form: 'ATX', socket: 'LGA1700', ram: 'DDR5', eps: 2, m2: 4, sata: 6, qcode: true, model: 'mb-z790' },
    { id: 'b650m', name: 'B650M (mATX, AM5)', form: 'mATX', socket: 'AM5', ram: 'DDR5', eps: 1, m2: 2, sata: 4, qcode: false, model: null }
  ];
  const CPUS = [
    { id: 'r5_5600', name: 'AMD Ryzen 5 5600', socket: 'AM4', cores: '6 / 12', ppt: 88, igpu: false, brand: 'amd', model: 'cpu-ryzen' },
    { id: 'r7_5800x3d', name: 'AMD Ryzen 7 5800X3D', socket: 'AM4', cores: '8 / 16', ppt: 142, igpu: false, brand: 'amd', model: 'cpu-ryzen' },
    { id: 'r5_7600x', name: 'AMD Ryzen 5 7600X', socket: 'AM5', cores: '6 / 12', ppt: 142, igpu: true, brand: 'amd', model: 'cpu-ryzen' },
    { id: 'r7_7800x3d', name: 'AMD Ryzen 7 7800X3D', socket: 'AM5', cores: '8 / 16', ppt: 162, igpu: true, brand: 'amd', model: 'cpu-ryzen' },
    { id: 'i5_14400f', name: 'Intel Core i5-14400F', socket: 'LGA1700', cores: '10 / 16', ppt: 148, igpu: false, brand: 'intel', model: 'cpu-intel' },
    { id: 'i7_14700k', name: 'Intel Core i7-14700K', socket: 'LGA1700', cores: '20 / 28', ppt: 253, igpu: true, brand: 'intel', model: 'cpu-intel' }
  ];
  const RAMS = [
    { id: 'd4_2x8', name: 'Corsair Vengeance RGB DDR4-3200 2×8 ГБ', type: 'DDR4', n: 2, gb: 8, speed: 3200, rgb: true, model: 'ram-ddr4' },
    { id: 'd4_2x16', name: 'Corsair Vengeance RGB DDR4-3600 2×16 ГБ', type: 'DDR4', n: 2, gb: 16, speed: 3600, rgb: true, model: 'ram-ddr4' },
    { id: 'd5_1x16', name: 'T-Force Delta DDR5-5600 1×16 ГБ', type: 'DDR5', n: 1, gb: 16, speed: 5600, rgb: true, model: 'ram-ddr5' },
    { id: 'd5_2x16', name: 'T-Force Delta DDR5-6000 2×16 ГБ', type: 'DDR5', n: 2, gb: 16, speed: 6000, rgb: true, model: 'ram-ddr5' },
    { id: 'd5_4x16', name: 'T-Force Delta DDR5-6000 4×16 ГБ', type: 'DDR5', n: 4, gb: 16, speed: 6000, rgb: true, model: 'ram-ddr5' }
  ];
  const COOLERS = [
    { id: 'cm212', name: 'Cooler Master Hyper 212 (башня 1×120)', kind: 'tower', h: 159, tdp: 180, model: 'cooler-cm' },
    { id: 'nhd15', name: 'Noctua NH-D15 (две башни 2×140)', kind: 'tower2', h: 165, tdp: 250, model: 'cooler-nhd15' },
    { id: 'aio240', name: 'СЖО 240 мм', kind: 'aio', rad: 240, h: 0, tdp: 250, model: 'cooler-aio' },
    { id: 'aio360', name: 'СЖО 360 мм', kind: 'aio', rad: 360, h: 0, tdp: 320, model: 'cooler-aio' }
  ];
  const GPUS = [
    { id: 'igpu', name: 'Без видеокарты (графика процессора)', none: true },
    { id: 'rtx4060', name: 'Gigabyte RTX 4060 Gaming OC 8 ГБ', len: 272, slots: 2.5, hgt: 120, tdp: 115, pwr: { p8: 1 }, fans: 3, model: 'gpu-4060' },
    { id: 'rtx4060ti', name: 'MSI RTX 4060 Ti Gaming X 8 ГБ', len: 247, slots: 2, hgt: 118, tdp: 160, pwr: { p8: 1 }, fans: 2, model: 'gpu-4060ti' },
    { id: 'rx6700xt', name: 'AMD Radeon RX 6700 XT 12 ГБ', len: 267, slots: 2, hgt: 110, tdp: 230, pwr: { p8: 2 }, fans: 2, model: 'gpu-6700xt' },
    { id: 'rtx3080', name: 'NVIDIA RTX 3080 Founders Edition 10 ГБ', len: 285, slots: 2, hgt: 112, tdp: 320, pwr: { hpwr: 1 }, fans: 2, model: 'gpu-3080' },
    { id: 'rtx4090', name: 'ASUS ROG Strix RTX 4090 24 ГБ', len: 357, slots: 3.5, hgt: 150, tdp: 450, pwr: { hpwr: 1 }, fans: 3, model: 'gpu-4090' }
  ];
  const STORAGE = [
    { id: 'nvme1', name: 'Samsung 980 PRO 1 ТБ (NVMe M.2)', short: '980 PRO', kind: 'nvme', model: 'nvme-980' },
    { id: 'nvme2', name: 'Samsung 990 PRO 2 ТБ (NVMe M.2)', short: '990 PRO', kind: 'nvme', model: 'nvme-980' },
    { id: 'ssd1', name: 'SATA SSD 2,5" 1 ТБ', short: 'SATA SSD', kind: 'sata', model: 'ssd-sata' },
    { id: 'hdd2', name: 'WD Green HDD 3,5" 2 ТБ', short: 'HDD', kind: 'hdd', model: 'hdd-wd' }
  ];
  const LISTS = { case: CASES, psu: PSUS, mobo: MOBOS, cpu: CPUS, ram: RAMS, cooler: COOLERS, gpu: GPUS, storage: STORAGE };
  const byId = (list, id) => list.find((x) => x.id === id) || null;
  const pickOf = (step) => (LISTS[step] ? (st.pick[step] || (step === 'storage' ? null : st.inst[step]) || LISTS[step][0].id) : null);

  // Настоящие модели: файл и поворот, после которого модель лежит в осях стенда.
  // Ось сцены: X — от задней стенки к передней, Y — вверх, Z — от поддона платы к стеклу.
  // rot — Эйлер (радианы), применяется до подгонки по размеру; fit — по какой оси мерить.
  const H = PI / 2;
  const MODELS = {
    'case-4000d': { file: 'case-4000d.glb', rot: [0, H, 0], fit: 'y', credit: 'Corsair 4000D — SzaBa' },
    'psu-kcas': { file: 'psu-kcas.glb', rot: [0, H, 0], fit: 'max', credit: 'Aerocool KCAS 500W — nofurion' },
    'psu-hx1000': { file: 'psu-hx1000.glb', rot: [0, H, 0], fit: 'max', credit: 'M1000 (HX1000) — Igor.Jop' },
    'mb-x570': { file: 'mb-x570.glb', rot: [0, 0, 0], fit: 'y', credit: 'X570 Prime — Igor.Jop' },
    'mb-b550': { file: 'mb-b550.glb', rot: [H, 0, H], order: 'ZYX', fit: 'y', credit: 'ASUS B550 — Lopllll' },
    'mb-z790': { file: 'mb-z790.glb', rot: [0, 0, 0], fit: 'y', credit: 'MSI Z790 — cityon360' },
    'cpu-ryzen': { file: 'cpu-ryzen.glb', rot: [H, 0, 0], fit: 'x', credit: 'AMD Ryzen 7600X — alex.ars.460' },
    'cpu-intel': { file: 'cpu-intel.glb', rot: [H, 0, 0], fit: 'x', credit: 'Intel CPU — moonway3d' },
    'ram-ddr4': { file: 'ram-ddr4.glb', rot: [H, 0, H], order: 'ZYX', fit: 'y', split: 1, credit: 'Corsair Vengeance RGB Pro — lime.ball.animations' },
    'ram-ddr5': { file: 'ram-ddr5.glb', rot: [H, 0, H], order: 'ZYX', fit: 'y', credit: 'T-Force Delta DDR5 — PolyDavid' },
    'cooler-cm': { file: 'cooler-cm.glb', rot: [H, 0, -H], order: 'ZYX', fit: 'z', credit: 'Cooler Master CPU Cooler — BlenderFace1' },
    'cooler-nhd15': { file: 'cooler-nhd15.glb', rot: [H, 0, -H], order: 'ZYX', fit: 'z', credit: 'Noctua NH-D15 — SzaBa' },
    'gpu-4060': { file: 'gpu-4060.glb', rot: [0, 0, 0], fit: 'x', credit: 'Gigabyte RTX 4060 — rafiqradzuqn27' },
    'gpu-4060ti': { file: 'gpu-4060ti.glb', rot: [H, 0, 0], fit: 'x', credit: 'MSI RTX 4060 Ti — shig0' },
    'gpu-6700xt': { file: 'gpu-6700xt.glb', rot: [H, 0, 0], fit: 'x', credit: 'AMD RX 6700 XT — BlenderFace1' },
    'gpu-3080': { file: 'gpu-3080.glb', rot: [PI, 0, -H], order: 'ZYX', fit: 'x', credit: 'RTX 3080 FE — samuelsurovic' },
    'gpu-4090': { file: 'gpu-4090.glb', rot: [0, 0, 0], fit: 'x', credit: 'ASUS ROG RTX 4090 — MG990' },
    'nvme-980': { file: 'nvme-980.glb', rot: [0, 0, 0], fit: 'x', credit: 'Samsung 980 PRO — BlenderFace1' },
    'ssd-sata': { file: 'ssd-sata.glb', rot: [0, 0, 0], fit: 'x', credit: 'SSD Sata — hlupich' },
    'hdd-wd': { file: 'hdd-wd.glb', rot: [0, 0, 0], fit: 'z', credit: 'WD Green HDD — MG990' },
    'monitor': { file: 'monitor-27.glb', rot: [0, 0, 0], fit: 'x', credit: 'PC Monitor 27 inch — Annelida' }
  };
  const missingModels = new Set();

  // ───────────── Шаги ─────────────
  const STEPS = [
    { id: 'case', title: 'Корпус', hint: 'Корпус задаёт всё остальное: какого размера плату он примет (ATX или mATX), какой длины видеокарту и какой высоты кулер. Боковое стекло пока снято, чтобы работать внутри.' },
    { id: 'psu', title: 'Блок питания', hint: 'БП ставят вниз под кожух вентилятором вниз — он берёт холодный воздух через пылевой фильтр в днище. Мощность берут с запасом 20–30 % к пиковой нагрузке. Важно и число разъёмов: 8-pin для процессора и PCIe для видеокарты.' },
    { id: 'mobo', title: 'Материнская плата', hint: 'Плата ложится на стойки поддона. Сокет определяет процессоры, слоты — тип памяти (DDR4 или DDR5). Плату ATX в корпус под mATX не поставить.' },
    { id: 'cpu', title: 'Процессор', hint: 'Поднимите рычаг сокета, совместите треугольник на процессоре с треугольником на сокете и положите процессор без нажима. Закройте рамку рычагом. Процессор с другим сокетом просто не встанет.' },
    { id: 'ram', title: 'Оперативная память', hint: 'Память ставят до кулера — потом к слотам не подлезть. Два модуля — в A2 и B2 (второй и четвёртый слот от процессора): так работают оба канала. Модуль вставляют по ключу до щелчка обеих защёлок.' },
    { id: 'cooler', title: 'Термопаста и кулер', hint: 'На крышку процессора наносят каплю пасты с горошину. Кулер прижимают винтами крест-накрест. Высокая башня должна влезать по ширине корпуса, а радиатор СЖО — в посадочное место сверху или спереди.' },
    { id: 'storage', title: 'Накопители', hint: 'NVMe вставляют в слот M.2 под углом 30° и прижимают винтом — кабели не нужны. SATA SSD и HDD ставят в корзину и подключают двумя кабелями: данные к плате и питание от БП.' },
    { id: 'gpu', title: 'Видеокарта', hint: 'Снимите заглушки на задней стенке по толщине карты, вставьте карту в верхний длинный слот PCIe x16 до щелчка и прикрутите к стенке. Проверьте длину по корпусу и число разъёмов питания у БП.' },
    { id: 'cables', title: 'Кабели', hint: 'Подключите каждый кабель: нажмите кнопку в списке или светящийся разъём прямо на модели. Обязательные кабели отмечены, без них ПК не запустится или запустится с ошибкой.' },
    { id: 'start', title: 'Запуск', hint: 'Подключите монитор, закройте стекло и нажмите кнопку питания. Плата пройдёт POST по светодиодам CPU → DRAM → VGA → BOOT. Затем запустите стресс-тест и посмотрите температуру и мощность.' }
  ];
  const STEP_IDX = Object.fromEntries(STEPS.map((s, i) => [s.id, i]));

  // ───────────── Состояние ─────────────
  const DEF = () => ({
    step: 'case',
    pick: {},
    inst: { case: null, psu: null, mobo: null, cpu: null, ram: null, cooler: null, gpu: null },
    ramSlots: [],
    radPos: 'top',
    paste: false,
    storage: [],
    cables: {},
    disp: null,
    glass: false,
    power: 'off',
    stress: false,
    f1: false,
    msg: ''
  });
  let st = load();
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(LS));
      if (s && s.inst) return Object.assign(DEF(), s, { power: 'off', stress: false, f1: false });
    } catch (e) { /* пусто */ }
    return DEF();
  }
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(Object.assign({}, st, { power: 'off', stress: false }))); } catch (e) { /* пусто */ }
  }
  const sim = { t: 0, postT: 0, cpuT: 30, gpuT: 30, watts: 0, clockPct: 1, overT: 0, rpm: 0 };
  let apiRef = null;
  let hostRef = null;
  let fresh = null;
  let freshCable = null;
  let savedCam = null;
  let lastTarget = [0, 0.5, 0];
  let selInfo = null;
  let scene3 = null;
  let caseHasGlass = false;

  function cur() {
    const i = st.inst;
    return { case: byId(CASES, i.case), psu: byId(PSUS, i.psu), mobo: byId(MOBOS, i.mobo), cpu: byId(CPUS, i.cpu), ram: byId(RAMS, i.ram), cooler: byId(COOLERS, i.cooler), gpu: byId(GPUS, i.gpu) };
  }
  const realGpu = (g) => g && !g.none;
  function estWatts(c) {
    c = c || cur();
    return Math.round((c.cpu ? c.cpu.ppt : 0) + (realGpu(c.gpu) ? c.gpu.tdp : 0) + 55 + st.storage.length * 6 + (c.cooler && c.cooler.kind === 'aio' ? 10 : 0));
  }
  function gpuPwr(g, p) {
    if (!realGpu(g)) return { ok: true, kind: null };
    if (g.pwr.p8) return p.pcie >= g.pwr.p8 ? { ok: true, kind: 'p8', n: g.pwr.p8 } : { ok: false, why: `Нужно ${g.pwr.p8}× 8-pin PCIe, у БП только ${p.pcie}` };
    if (p.hpwr) return { ok: true, kind: 'hpwr' };
    const k = Math.ceil(g.tdp / 150);
    return p.pcie >= k ? { ok: true, kind: 'adapter', n: k } : { ok: false, why: `Нужен разъём 12VHPWR или переходник с ${k}× 8-pin, у БП ${p.pcie}` };
  }
  function gpuRoom(C) {
    const c = cur();
    return C.gpuMax - (c.cooler && c.cooler.kind === 'aio' && st.radPos === 'front' ? 55 : 0);
  }

  // Совместимость варианта на шаге: { ok, why, warn }
  function check(step, it) {
    const c = cur();
    const R = (ok, why, warn) => ({ ok, why: why || '', warn: warn || '' });
    switch (step) {
      case 'case': {
        if (c.mobo && !it.forms.includes(c.mobo.form)) return R(false, `Плата ${c.mobo.form} в этот корпус не встанет`);
        if (realGpu(c.gpu) && c.gpu.len > it.gpuMax) return R(false, `Видеокарта ${c.gpu.len} мм, а влезает до ${it.gpuMax} мм`);
        if (c.cooler && c.cooler.h > it.coolerMax) return R(false, `Кулер ${c.cooler.h} мм, а влезает до ${it.coolerMax} мм`);
        return R(true, `${it.forms.join(' / ')} · видеокарта до ${it.gpuMax} мм · кулер до ${it.coolerMax} мм`);
      }
      case 'psu': {
        if (!c.case) return R(false, 'Сначала выберите корпус');
        if (realGpu(c.gpu)) { const p = gpuPwr(c.gpu, it); if (!p.ok) return R(false, p.why); }
        const need = estWatts();
        const warn = it.watts < need ? `Не хватит: сборка берёт до ${need} Вт` : (it.watts < need * 1.25 ? `Впритык: пик ${need} Вт, запас меньше 25 %` : '');
        return R(true, `${it.watts} Вт · 8-pin CPU: ${it.eps} · PCIe 8-pin: ${it.pcie}${it.hpwr ? ' · 12VHPWR' : ''}`, warn);
      }
      case 'mobo': {
        if (!c.case) return R(false, 'Сначала выберите корпус');
        if (!c.case.forms.includes(it.form)) return R(false, `Корпус не принимает ${it.form}`);
        if (c.cpu && c.cpu.socket !== it.socket) return R(false, `Сокет ${it.socket}, а процессор под ${c.cpu.socket}`);
        if (c.ram && c.ram.type !== it.ram) return R(false, `Слоты ${it.ram}, а память ${c.ram.type}`);
        return R(true, `${it.socket} · ${it.ram} · ${it.form} · M.2: ${it.m2}`);
      }
      case 'cpu': {
        if (!c.mobo) return R(false, 'Сначала установите плату');
        if (it.socket !== c.mobo.socket) return R(false, `Сокет ${it.socket} — в плату ${c.mobo.socket} не встанет`);
        return R(true, `${it.socket} · ${it.cores} ядер/потоков · до ${it.ppt} Вт`, it.igpu ? '' : 'Нет встроенной графики — без видеокарты не будет изображения');
      }
      case 'ram': {
        if (!c.mobo) return R(false, 'Сначала установите плату');
        if (it.type !== c.mobo.ram) return R(false, `${it.type} не вставится: ключ у ${c.mobo.ram} в другом месте`);
        return R(true, `${it.n} × ${it.gb} ГБ = ${it.n * it.gb} ГБ · ${it.speed} МТ/с`, it.n === 1 ? 'Один модуль — одноканальный режим, память медленнее' : '');
      }
      case 'cooler': {
        if (!c.cpu) return R(false, 'Сначала установите процессор');
        if (it.kind === 'aio') {
          const ok = Object.values(c.case.rads).some((v) => v >= it.rad);
          if (!ok) return R(false, `Радиатор ${it.rad} мм в этот корпус не встаёт`);
        } else if (it.h > c.case.coolerMax) return R(false, `Высота ${it.h} мм, а в корпус влезает до ${c.case.coolerMax} мм`);
        const warn = it.tdp < c.cpu.ppt ? `Рассчитан на ${it.tdp} Вт, процессор берёт до ${c.cpu.ppt} Вт — под нагрузкой будет троттлинг` : '';
        return R(true, it.kind === 'aio' ? `Радиатор ${it.rad} мм · до ${it.tdp} Вт` : `Высота ${it.h} мм · до ${it.tdp} Вт`, warn);
      }
      case 'gpu': {
        if (!c.mobo) return R(false, 'Сначала установите плату');
        if (it.none) return c.cpu && !c.cpu.igpu ? R(false, `У ${c.cpu.name} нет встроенной графики`) : R(true, 'Изображение через разъём платы', 'Для игр встроенной графики мало');
        if (it.len > gpuRoom(c.case)) return R(false, `Длина ${it.len} мм, в корпус влезает до ${gpuRoom(c.case)} мм`);
        if (c.psu) { const p = gpuPwr(it, c.psu); if (!p.ok) return R(false, p.why); }
        const need = estWatts(Object.assign({}, c, { gpu: it }));
        const warn = c.psu && c.psu.watts < need ? `БП ${c.psu.watts} Вт мало: сборка возьмёт до ${need} Вт` : '';
        const plug = it.pwr.p8 ? `${it.pwr.p8}× 8-pin` : '12VHPWR';
        return R(true, `${it.len} мм · ${it.slots} слота · ${it.tdp} Вт · питание ${plug}`, warn);
      }
      case 'storage': {
        if (it.kind === 'nvme') {
          if (!c.mobo) return R(false, 'Сначала установите плату');
          const used = st.storage.filter((id) => byId(STORAGE, id).kind === 'nvme' && id !== it.id).length;
          if (used >= Math.min(2, c.mobo.m2)) return R(false, 'Свободных слотов M.2 нет');
          return R(true, 'В слот M.2 на плате · до 7000 МБ/с · без кабелей');
        }
        if (!c.case) return R(false, 'Сначала выберите корпус');
        return R(true, it.kind === 'hdd' ? 'В корзину под кожухом · 2 кабеля SATA' : 'На кожух БП · 2 кабеля SATA');
      }
      default: return R(true);
    }
  }
  function prereq(step) {
    const c = cur();
    if (step === 'case') return '';
    if (!c.case) return 'Сначала выберите корпус';
    if (step === 'psu' || step === 'mobo') return '';
    if (!c.mobo) return 'Сначала установите материнскую плату';
    if (step === 'cpu' || step === 'ram' || step === 'storage' || step === 'gpu') return '';
    if (step === 'cooler') return c.cpu ? '' : 'Сначала установите процессор';
    if (step === 'cables') return c.psu ? '' : 'Сначала установите блок питания';
    return '';
  }

  // Какие кабели нужны этой сборке
  function cablesNeeded() {
    const c = cur();
    const L = [];
    if (!c.case) return L;
    if (c.mobo && c.psu) {
      L.push({ k: 'atx24', name: '24-pin ATX', to: 'БП → плата', req: true });
      L.push({ k: 'eps1', name: '8-pin EPS (CPU)', to: 'БП → верхний левый угол платы', req: true });
      if (c.mobo.eps > 1) L.push({ k: 'eps2', name: 'Второй 8-pin EPS', to: c.psu.eps > 1 ? 'для разгона, не обязателен' : 'у этого БП нет второго разъёма', req: false, blocked: c.psu.eps < 2 });
    }
    if (realGpu(c.gpu) && c.psu) {
      const p = gpuPwr(c.gpu, c.psu);
      if (p.kind === 'p8') for (let i = 0; i < p.n; i++) L.push({ k: 'gp' + i, name: `8-pin PCIe №${i + 1}`, to: 'БП → видеокарта', req: true });
      else if (p.kind === 'hpwr') L.push({ k: 'gph', name: '12VHPWR (16-pin)', to: 'БП → видеокарта, вставить до упора', req: true });
      else if (p.kind === 'adapter') L.push({ k: 'gph', name: `Переходник 12VHPWR ← ${p.n}× 8-pin`, to: 'БП → видеокарта', req: true });
    }
    st.storage.forEach((id) => {
      const d = byId(STORAGE, id);
      if (d.kind === 'nvme') return;
      if (c.psu) L.push({ k: 'sp_' + id, name: `SATA питание · ${d.short}`, to: 'БП → накопитель', req: true });
      if (c.mobo) L.push({ k: 'sd_' + id, name: `SATA данные · ${d.short}`, to: 'плата → накопитель', req: true });
    });
    if (c.cooler && c.mobo) {
      L.push({ k: 'cpufan', name: c.cooler.kind === 'aio' ? 'Вентиляторы радиатора → CPU_FAN' : 'Вентилятор кулера → CPU_FAN', to: 'кулер → плата', req: true });
      if (c.cooler.kind === 'aio') L.push({ k: 'pump', name: 'Помпа СЖО → AIO_PUMP', to: 'помпа → плата', req: true });
    }
    if (c.mobo) {
      L.push({ k: 'fp', name: 'Кнопка и светодиоды → F_PANEL', to: 'корпус → низ платы', req: true });
      L.push({ k: 'sysfan', name: 'Вентиляторы корпуса → SYS_FAN', to: 'корпус → плата', req: false });
      L.push({ k: 'usb3', name: 'USB 3.0 передней панели', to: 'корпус → USB3', req: false });
      L.push({ k: 'audio', name: 'Звук передней панели', to: 'корпус → HD_AUDIO', req: false });
    }
    return L;
  }
  function pruneCables() {
    const keys = new Set(cablesNeeded().filter((x) => !x.blocked).map((x) => x.k));
    Object.keys(st.cables).forEach((k) => { if (!keys.has(k)) delete st.cables[k]; });
  }

  // ───────────── Действия ─────────────
  function rebuild(keepCam) {
    save();
    if (keepCam && apiRef) savedCam = { pos: apiRef.camera.position.toArray(), target: lastTarget.slice() };
    if (hostRef) hostRef.rebuild();
  }
  function install(step) {
    const it = byId(LISTS[step], pickOf(step));
    if (!it) return;
    const pr = prereq(step);
    const ch = check(step, it);
    if (pr || !ch.ok) { st.msg = pr || ch.why; renderPanel(); return; }
    if (step === 'storage') {
      if (!st.storage.includes(it.id)) st.storage.push(it.id);
      fresh = 'st_' + it.id;
    } else {
      st.inst[step] = it.id;
      fresh = step;
      if (step === 'ram') {
        if (st.ramSlots.length !== it.n) st.ramSlots = it.n === 1 ? ['A2'] : (it.n === 2 ? ['A2', 'B2'] : ['A1', 'A2', 'B1', 'B2']);
      }
      if (step === 'cpu') { st.paste = false; st.inst.cooler = null; }
      if (step === 'cooler') {
        const C = cur().case;
        if (it.kind === 'aio' && !(C.rads[st.radPos] >= it.rad)) st.radPos = C.rads.top >= it.rad ? 'top' : 'front';
      }
    }
    st.msg = '';
    st.power = 'off';
    pruneCables();
    if (window.AMKTheme && window.AMKTheme.playSfx) window.AMKTheme.playSfx('success');
    rebuild(true);
  }
  function removeStep(step, id) {
    const i = st.inst;
    if (step === 'case') { const keepPick = st.pick; st = DEF(); st.pick = keepPick; st.step = 'case'; }
    else if (step === 'mobo') { i.mobo = i.cpu = i.ram = i.cooler = i.gpu = null; st.paste = false; st.ramSlots = []; st.storage = st.storage.filter((x) => byId(STORAGE, x).kind !== 'nvme'); }
    else if (step === 'cpu') { i.cpu = i.cooler = null; st.paste = false; }
    else if (step === 'ram') { i.ram = null; st.ramSlots = []; }
    else if (step === 'cooler') { i.cooler = null; st.paste = false; }
    else if (step === 'storage') st.storage = st.storage.filter((x) => x !== id);
    else i[step] = null;
    st.power = 'off';
    pruneCables();
    rebuild(true);
  }
  function toggleCable(k) {
    const need = cablesNeeded().find((x) => x.k === k);
    if (!need || need.blocked) return;
    if (st.cables[k]) delete st.cables[k]; else { st.cables[k] = true; freshCable = k; }
    st.power = 'off';
    rebuild(true);
  }
  function goStep(id) {
    st.step = id;
    st.msg = '';
    save();
    const v = camFor(id);
    savedCam = v ? { pos: v[0], target: v[1] } : null;
    if (hostRef) hostRef.rebuild();
  }
  function autoBuild() {
    st = DEF();
    st.inst = { case: 'mid', psu: 'p1000', mobo: 'b650', cpu: 'r7_7800x3d', ram: 'd5_2x16', cooler: 'nhd15', gpu: 'rtx4060ti' };
    st.ramSlots = ['A2', 'B2'];
    st.paste = true;
    st.storage = ['nvme1', 'ssd1'];
    cablesNeeded().forEach((x) => { if (!x.blocked && (x.req || x.k === 'sysfan' || x.k === 'usb3' || x.k === 'audio')) st.cables[x.k] = true; });
    st.disp = 'gpu';
    st.glass = true;
    st.step = 'start';
    const v = camFor('start');
    savedCam = { pos: v[0], target: v[1] };
    save();
    if (hostRef) hostRef.rebuild();
  }

  // ───────────── Геометрия ─────────────
  function geo(T) {
    const c = cur();
    const C = c.case || CASES[0];
    const D = C.D * S;
    const H = C.H * S;
    const W = C.W * S;
    const Y0 = 0.06;
    const FY = Y0 + 0.03;
    const rearX = -D / 2;
    const frontX = D / 2;
    const topY = FY + H;
    const backZ = -W / 2;
    const glassZ = W / 2;
    const trayZ = backZ + 0.05;
    const bz = trayZ + 0.016;
    const bx0 = rearX + 0.03;
    const by0 = topY - 0.072;
    const bottomV = c.mobo && c.mobo.form === 'mATX' ? 244 : 305;
    const B = (u, v, dz) => new T.Vector3(bx0 + u * S, by0 - v * S, bz + (dz || 0));
    const shX1 = rearX + 0.55;
    const psu = { x0: rearX + 0.012, x1: rearX + 0.012 + 160 * S, y0: FY + 0.008, y1: FY + 0.008 + 86 * S, z0: backZ + 0.03, z1: backZ + 0.03 + 150 * S };
    const slotY = B(0, 150).y;
    return { C, D, H, W, Y0, FY, rearX, frontX, topY, backZ, glassZ, trayZ, bz, bx0, by0, bottomV, B, shX1, psu, slotY, behind: trayZ - 0.022, gx: bx0 + 256 * S };
  }
  function camFor(step) {
    if (!apiRef) return null;
    const T = apiRef.THREE;
    const G = geo(T);
    const V = (p, t) => [[p.x, p.y, p.z], [t.x, t.y, t.z]];
    const add = (t, a, b, c) => new T.Vector3(t.x + a, t.y + b, t.z + c);
    if (step === 'cpu' || step === 'cooler') { const t = G.B(100, 80); return V(add(t, 0.2, 0.08, 0.75), t); }
    if (step === 'mobo' || step === 'ram') { const t = G.B(130, 120); return V(add(t, 0.25, 0.1, 1.1), t); }
    if (step === 'gpu') { const t = new T.Vector3(G.rearX + 0.32, G.slotY - 0.08, G.bz + 0.12); return V(add(t, 0.35, 0.3, 1.0), t); }
    if (step === 'storage') { const t = new T.Vector3(0.05, G.FY + 0.25, 0); return V(add(t, 0.6, 0.45, 1.3), t); }
    if (step === 'cables') { const t = G.B(140, 160); return V(add(t, 0.4, 0.15, 1.35), t); }
    if (step === 'start') return [[0.5, 1.15, 2.7], [-0.45, 0.55, 0]];
    return [[1.0, 1.25, 2.4], [-0.2, 0.5, 0]];
  }

  // ───────────── 3D: помощники ─────────────
  function std(T, color, metal, rough, extra) {
    return new T.MeshStandardMaterial(Object.assign({ color, metalness: metal, roughness: rough }, extra || {}));
  }
  function box(T, parent, w, h, d, mat, x, y, z) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function cyl(T, parent, r, h, mat, x, y, z, axis) {
    const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 24), mat);
    m.position.set(x, y, z);
    if (axis === 'x') m.rotation.z = PI / 2;
    if (axis === 'z') m.rotation.x = PI / 2;
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function label(T, w, h, px, draw) {
    const cv = document.createElement('canvas');
    cv.width = px;
    cv.height = Math.round(px * h / w);
    draw(cv.getContext('2d'), cv.width, cv.height);
    const tex = new T.CanvasTexture(cv);
    tex.anisotropy = 4;
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 }));
  }
  // Настоящая модель на место коробки box3 (мин/макс в мировых координатах); fallback уже стоит в holder
  function attachModel(T, holder, key, bmin, bmax, onReady) {
    const m = MODELS[key];
    if (!m || !apiRef || !apiRef.loadGLB || missingModels.has(key)) return;
    apiRef.loadGLB(MODEL_DIR + m.file).then((obj) => {
      if (!holder.parent) return;
      // В модели две планки рядом: оставляем одну (треугольники по одну сторону от середины по оси split)
      if (m.split !== undefined) obj.traverse((o) => {
        const g = o.isMesh && o.geometry;
        if (!g || !g.index || g.userData.splitDone) return;
        g.computeBoundingBox();
        const ax = m.split;
        const mid = (g.boundingBox.min.getComponent(ax) + g.boundingBox.max.getComponent(ax)) / 2;
        const pos = g.attributes.position;
        const get = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)][ax];
        const src = g.index.array;
        const keep = [];
        for (let i = 0; i < src.length; i += 3) {
          if ((get(src[i]) + get(src[i + 1]) + get(src[i + 2])) / 3 > mid) keep.push(src[i], src[i + 1], src[i + 2]);
        }
        g.setIndex(keep);
        g.computeBoundingBox();
        g.computeBoundingSphere();
        g.userData.splitDone = true;
      });
      obj.rotation.order = m.order || 'XYZ';
      obj.rotation.set(m.rot[0], m.rot[1], m.rot[2]);
      if (m.flip) {
        obj.scale.set(m.flip[0], m.flip[1], m.flip[2]);
        obj.traverse((o) => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.side = T.DoubleSide; } });
      }
      obj.updateMatrixWorld(true);
      let b = new T.Box3().setFromObject(obj);
      const s = b.getSize(new T.Vector3());
      const target = new T.Vector3(bmax[0] - bmin[0], bmax[1] - bmin[1], bmax[2] - bmin[2]);
      const k = m.fit === 'max' ? Math.min(target.x / s.x, target.y / s.y, target.z / s.z) : target[m.fit] / Math.max(1e-6, s[m.fit]);
      obj.scale.multiplyScalar(k);
      obj.updateMatrixWorld(true);
      b = new T.Box3().setFromObject(obj);
      const c = b.getCenter(new T.Vector3());
      obj.position.x += (bmin[0] + bmax[0]) / 2 - c.x;
      obj.position.y += bmin[1] - b.min.y;
      obj.position.z += (bmin[2] + bmax[2]) / 2 - c.z;
      obj.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.userData._origMatState = { transparent: !!o.material.transparent, opacity: o.material.opacity, emissiveHex: o.material.emissive ? o.material.emissive.getHex() : 0, emissiveIntensity: o.material.emissiveIntensity || 0 };
      });
      // holder — группа процедурной заглушки: прячем её содержимое, на его место встаёт модель
      holder.children.forEach((ch) => { ch.visible = false; });
      holder.add(obj);
      if (onReady) onReady(obj);
    }).catch(() => { missingModels.add(key); });
  }
  function fanMesh(T, r, ringMat) {
    const g = new T.Group();
    const frame = std(T, 0x111827, 0.2, 0.55);
    const s = r * 2.12;
    [[0, s / 2], [0, -s / 2]].forEach(([x, y]) => box(T, g, s, r * 0.12, r * 0.4, frame, x, y - Math.sign(y) * r * 0.06, 0));
    [[s / 2, 0], [-s / 2, 0]].forEach(([x, y]) => box(T, g, r * 0.12, s, r * 0.4, frame, x - Math.sign(x) * r * 0.06, y, 0));
    const ring = new T.Mesh(new T.TorusGeometry(r * 1.0, r * 0.05, 8, 40), ringMat || frame);
    g.add(ring);
    const rotor = new T.Group();
    cyl(T, rotor, r * 0.34, r * 0.3, frame, 0, 0, 0, 'z');
    const blade = std(T, 0x1f2937, 0.1, 0.6);
    for (let i = 0; i < 7; i++) {
      const p = new T.Group();
      p.rotation.z = i * 2 * PI / 7;
      const b = box(T, p, r * 0.62, r * 0.4, r * 0.025, blade, r * 0.64, 0, 0);
      b.rotation.x = 0.5;
      rotor.add(p);
    }
    g.add(rotor);
    return { g, rotor };
  }

  // ───────────── 3D: детали (процедурная замена + настоящая модель) ─────────────
  function buildCase(T, G, holder) {
    const steel = std(T, 0x1b1f26, 0.7, 0.42);
    const fb = new T.Group();
    fb.userData.fallback = true;
    holder.add(fb);
    const { D, H, W, FY, rearX, frontX, topY, backZ } = G;
    box(T, fb, D, 0.012, W, steel, 0, FY + 0.006, 0);
    box(T, fb, D, 0.012, W, std(T, 0x15181e, 0.5, 0.6, { transparent: true, opacity: 0.85 }), 0, topY - 0.006, 0);
    box(T, fb, 0.012, H, W, steel, rearX + 0.006, FY + H / 2, 0);
    box(T, fb, 0.02, H, W, std(T, 0x0f1115, 0.4, 0.7), frontX - 0.01, FY + H / 2, 0);
    box(T, fb, D, H, 0.01, steel, 0, FY + H / 2, backZ + 0.005);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => cyl(T, fb, 0.025, 0.03, std(T, 0x0b0d10, 0.2, 0.7), a * (D / 2 - 0.06), FY - 0.015, b * (W / 2 - 0.05)));
    // Поддон, кожух БП, корзина
    const tray = std(T, 0x23272f, 0.6, 0.5);
    box(T, holder, D - 0.06, H - 0.22, 0.006, tray, -0.01, FY + 0.21 + (H - 0.22) / 2, G.trayZ - 0.003);
    const grom = std(T, 0x050608, 0.2, 0.9);
    [0.3, 0.5, 0.7].forEach((f) => box(T, holder, 0.03, 0.09, 0.008, grom, G.gx, FY + 0.21 + (H - 0.22) * f, G.trayZ));
    box(T, holder, 0.12, 0.03, 0.008, grom, G.bx0 + 0.12, G.by0 + 0.035, G.trayZ);
    box(T, holder, G.shX1 - rearX, 0.008, W - 0.06, steel, (rearX + G.shX1) / 2, FY + 0.2, 0.02);
    box(T, holder, 0.008, 0.2, W - 0.06, steel, G.shX1, FY + 0.1, 0.02);
    // Кожух открыт со стороны стекла, чтобы было видно блок питания
    box(T, holder, G.shX1 - rearX, 0.03, 0.006, steel, (rearX + G.shX1) / 2, FY + 0.185, W / 2 - 0.012);
    box(T, holder, 0.004, 0.1, 0.32, std(T, 0x374151, 0.6, 0.4), G.shX1 + 0.03, FY + 0.06, 0.01);
    box(T, holder, 0.004, 0.1, 0.32, std(T, 0x374151, 0.6, 0.4), frontX - 0.07, FY + 0.06, 0.01);
    // Верхняя панель: кнопка и порты
    const io = std(T, 0x111318, 0.3, 0.6);
    cyl(T, holder, 0.014, 0.006, std(T, 0xcbd5e1, 0.8, 0.3), frontX - 0.06, topY + 0.003, 0.06);
    box(T, holder, 0.02, 0.004, 0.012, std(T, 0x2563eb, 0.2, 0.5), frontX - 0.06, topY + 0.002, 0.0);
    box(T, holder, 0.02, 0.004, 0.012, io, frontX - 0.06, topY + 0.002, -0.03);
    attachModel(T, fb, G.C.model, [G.rearX, FY - 0.03, G.backZ], [G.frontX, topY, G.glassZ], (obj) => {
      // Своё стекло модели — по переключателю «Боковое стекло»; свои вентиляторы модели прячем, крутятся наши
      obj.traverse((o) => {
        if (!o.isMesh) return;
        if (/glass/i.test(o.name)) o.visible = !!st.glass;
        if (/fan/i.test(o.name)) o.visible = false;
        if (/glass/i.test(o.name) && o.material) { o.material.transparent = true; o.material.opacity = Math.min(o.material.opacity, 0.25); o.material.depthWrite = false; }
      });
      caseHasGlass = true;
    });
  }
  function buildGlass(T, G, holder) {
    box(T, holder, G.D - 0.01, G.H - 0.01, 0.006, std(T, 0x93c5fd, 0.1, 0.05, { transparent: true, opacity: 0.18 }), 0, G.FY + G.H / 2, G.glassZ - 0.003);
  }
  function buildCaseFans(T, G, holder, rings, rotors) {
    const ring = std(T, 0x334155, 0.3, 0.4, { emissive: 0x38bdf8, emissiveIntensity: 0 });
    rings.push(ring);
    const r = 120 * S / 2.12;
    const c = cur();
    const frontRad = c.cooler && c.cooler.kind === 'aio' && st.radPos === 'front';
    if (!frontRad) {
      const n = G.C.frontFans;
      for (let i = 0; i < n; i++) {
        const f = fanMesh(T, r, ring);
        f.g.position.set(G.frontX - 0.045, G.topY - 0.17 - i * 0.275, 0.01);
        f.g.rotation.y = PI / 2;
        holder.add(f.g);
        rotors.push({ rotor: f.rotor, kind: 'sys' });
      }
    }
    const f = fanMesh(T, r, ring);
    f.g.position.set(G.rearX + 0.04, G.by0 - 0.15, (G.bz + G.glassZ) / 2);
    f.g.rotation.y = PI / 2;
    holder.add(f.g);
    rotors.push({ rotor: f.rotor, kind: 'sys' });
  }
  function buildPsu(T, G, holder, P) {
    const p = G.psu;
    const fb = new T.Group();
    fb.userData.fallback = true;
    holder.add(fb);
    const body = std(T, 0x15181d, 0.6, 0.45);
    box(T, fb, p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0, body, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2);
    const lab = label(T, 0.22, 0.09, 256, (c, w, h) => { c.fillStyle = '#eab308'; c.fillRect(0, 0, w, h); c.fillStyle = '#111827'; c.font = '900 40px system-ui'; c.fillText(P.watts + ' W', 12, 52); c.font = '700 20px system-ui'; c.fillText(P.modular ? 'MODULAR' : 'ATX', 12, 88); });
    lab.position.set((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, p.z1 + 0.001);
    fb.add(lab);
    attachModel(T, fb, P.model, [p.x0, p.y0, p.z0], [p.x1, p.y1, p.z1]);
    // Разъёмы на торце (модульная панель) — остаются и при настоящей модели
    for (let i = 0; i < 6; i++) box(T, holder, 0.008, 0.018, 0.03, std(T, 0x0b0d10, 0.2, 0.6), p.x1 + 0.004, p.y0 + 0.04 + (i % 3) * 0.04, p.z0 + 0.06 + Math.floor(i / 3) * 0.1);
  }
  const DIMM_U = { A1: 150, A2: 158, B1: 168, B2: 176 };
  function buildMobo(T, G, holder, M, out) {
    const B = G.B;
    const Vb = G.bottomV;
    const fb = new T.Group();
    fb.userData.fallback = true;
    holder.add(fb);
    const pcb = std(T, 0x111418, 0.3, 0.5);
    const c0 = B(122, Vb / 2, -0.002);
    box(T, fb, 244 * S, Vb * S, 0.004, pcb, c0.x, c0.y, c0.z);
    const silk = label(T, 244 * S, Vb * S, 1024, (c, w, h) => {
      const k = w / 244;
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(148,163,184,.14)'; c.lineWidth = 2;
      for (let i = 0; i < 120; i++) { const x = (i * 83) % w; const y = (i * 131) % h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40, y + 40); c.lineTo(x + 40, y + 160); c.stroke(); }
      c.fillStyle = '#cbd5e1'; c.font = `700 ${Math.round(k * 3.4)}px system-ui`;
      const t = (s, u, v) => c.fillText(s, u * k, v * k);
      t('CPU_FAN', 128, 22); t('AIO_PUMP', 142, 22); t('EPS_12V', 10, 22); t('ATX_24P', 224, 160);
      t('DIMM_A1', 141, 160); t('A2  B1  B2', 155, 166);
      t('PCIEX16_1', 30, 160); t('M.2_1', 40, 113); t('F_PANEL', 205, Vb - 14); t('SYS_FAN', 140, Vb - 14); t('HD_AUDIO', 10, Vb - 14); t('USB3', 226, Vb === 305 ? 178 : 143); t('SATA', 225, Vb === 305 ? 210 : 170);
      c.font = `900 ${Math.round(k * 7)}px system-ui`; c.fillStyle = 'rgba(226,232,240,.7)'; c.fillText(M.name.toUpperCase(), 60 * k, (Vb - 40) * k);
    });
    silk.position.set(c0.x, c0.y, G.bz + 0.0006);
    fb.add(silk);
    // Сокет
    const sk = B(100, 80);
    const skW = M.socket === 'LGA1700' ? [64, 78] : [60, 60];
    box(T, fb, skW[0] * S, skW[1] * S, 0.006, std(T, 0x1f2937, 0.2, 0.6), sk.x, sk.y, G.bz + 0.003);
    box(T, fb, 40 * S, 40 * S, 0.002, std(T, 0xd4a72c, 0.9, 0.3), sk.x, sk.y, G.bz + 0.006);
    // VRM
    const vrm = std(T, 0x3a3f48, 0.85, 0.35);
    box(T, fb, 95 * S, 22 * S, 0.025, vrm, B(95, 0).x, B(0, 40).y, G.bz + 0.0125);
    box(T, fb, 22 * S, 80 * S, 0.025, vrm, B(45, 0).x, B(0, 95).y, G.bz + 0.0125);
    box(T, fb, 28 * S, 150 * S, 0.03, std(T, 0x23272f, 0.6, 0.45), B(14, 0).x, B(0, 88).y, G.bz + 0.015);
    // Слоты DIMM
    Object.keys(DIMM_U).forEach((k, i) => {
      const p = B(DIMM_U[k], 84.5);
      box(T, fb, 5 * S, 133 * S, 0.012, std(T, i % 2 ? 0x0b0d10 : 0x4b5563, 0.2, 0.6), p.x, p.y, G.bz + 0.006);
    });
    // PCIe, M.2, чипсет
    const steel = std(T, 0x9ca3af, 0.85, 0.3);
    const pe = B(70, 150);
    box(T, fb, 89 * S, 7 * S, 0.012, steel, pe.x, pe.y, G.bz + 0.006);
    if (Vb === 305) { const pe2 = B(70, 230); box(T, fb, 89 * S, 7 * S, 0.01, std(T, 0x0b0d10, 0.2, 0.6), pe2.x, pe2.y, G.bz + 0.005); }
    const x1 = B(38, 190);
    box(T, fb, 25 * S, 7 * S, 0.01, std(T, 0x0b0d10, 0.2, 0.6), x1.x, x1.y, G.bz + 0.005);
    const ch = B(190, Vb === 305 ? 228 : 200);
    box(T, fb, 45 * S, 45 * S, 0.02, std(T, 0x2b313a, 0.8, 0.35), ch.x, ch.y, G.bz + 0.01);
    // Разъёмы (сохраняем позиции для кабелей)
    const conn = std(T, 0x0b0d10, 0.2, 0.6);
    const white = std(T, 0xe5e7eb, 0.05, 0.5);
    const hdr = out.hdr;
    const put = (key, u, v, w, h, mat) => { const p = B(u, v); box(T, holder, w * S, h * S, 0.014, mat || conn, p.x, p.y, G.bz + 0.007); hdr[key] = B(u, v, 0.016); };
    put('atx24', 238, 126, 9, 52, white);
    put('eps1', 22, 7, 18, 9, white);
    if (M.eps > 1) put('eps2', 45, 7, 18, 9, white);
    put('cpufan', 135, 9, 10, 4);
    put('pump', 147, 9, 10, 4);
    put('sysfan', 150, Vb - 6, 10, 4);
    put('fp', 215, Vb - 7, 13, 6);
    put('usb3', 240, Vb === 305 ? 185 : 150, 7, 20, std(T, 0x1d4ed8, 0.2, 0.5));
    put('audio', 18, Vb - 6, 13, 6);
    for (let i = 0; i < 4; i++) put('sata' + i, 240, (Vb === 305 ? 215 : 172) + i * 13, 8, 11);
    // Debug-светодиоды и Q-код
    out.leds = ['CPU', 'DRAM', 'VGA', 'BOOT'].map((n, i) => {
      const m = std(T, 0x1f2937, 0.1, 0.4, { emissive: [0xef4444, 0xfacc15, 0xf8fafc, 0x22c55e][i], emissiveIntensity: 0 });
      m.userData.live = true;
      const p = B(226, 80 + i * 6);
      box(T, holder, 4 * S, 2.5 * S, 0.004, m, p.x, p.y, G.bz + 0.002);
      return m;
    });
    if (M.qcode) {
      const cv = document.createElement('canvas');
      cv.width = 128; cv.height = 72;
      const tex = new T.CanvasTexture(cv);
      const q = new T.Mesh(new T.PlaneGeometry(14 * S, 8 * S), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
      const p = B(212, 70);
      q.position.set(p.x, p.y, G.bz + 0.0035);
      holder.add(q);
      out.q = { c: cv.getContext('2d'), tex, last: '' };
    }
    attachModel(T, fb, M.model, [G.bx0, B(0, Vb).y, G.bz - 0.004], [G.bx0 + 244 * S, G.by0, G.bz + 0.03]);
  }
  function buildCpu(T, G, holder, P) {
    const sk = G.B(100, 80);
    const fb = new T.Group();
    fb.userData.fallback = true;
    holder.add(fb);
    const wh = P.brand === 'intel' ? [37.5, 45] : [40, 40];
    box(T, fb, wh[0] * S, wh[1] * S, 0.003, std(T, 0x166534, 0.2, 0.55), sk.x, sk.y, G.bz + 0.0075);
    box(T, fb, (wh[0] - 6) * S, (wh[1] - 8) * S, 0.006, std(T, 0xd9dde2, 0.9, 0.22), sk.x, sk.y, G.bz + 0.012);
    const lab = label(T, (wh[0] - 8) * S, (wh[1] - 12) * S, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#374151'; c.font = '900 40px system-ui'; c.fillText(P.brand === 'intel' ? 'intel' : 'RYZEN', 20, 80); c.font = '700 24px system-ui'; c.fillText(P.name.split(' ').slice(-1)[0], 20, 130); });
    lab.position.set(sk.x, sk.y, G.bz + 0.0152);
    fb.add(lab);
    attachModel(T, fb, P.model, [sk.x - wh[0] * S / 2, sk.y - wh[1] * S / 2, G.bz + 0.006], [sk.x + wh[0] * S / 2, sk.y + wh[1] * S / 2, G.bz + 0.016]);
  }
  function buildPaste(T, G, holder) {
    const sk = G.B(100, 80);
    cyl(T, holder, 9 * S, 0.002, std(T, 0x9ca3af, 0.3, 0.8), sk.x, sk.y, G.bz + 0.0162, 'z');
  }
  function buildRam(T, G, holder, R, out) {
    const rgbMat = std(T, 0xe2e8f0, 0.1, 0.3, { emissive: 0x8b5cf6, emissiveIntensity: 0 });
    rgbMat.userData.live = true;
    out.rgb = rgbMat;
    st.ramSlots.forEach((slot) => {
      const p = G.B(DIMM_U[slot], 84.5);
      const g = new T.Group();
      holder.add(g);
      const fb = new T.Group();
      fb.userData.fallback = true;
      g.add(fb);
      const hz = 44 * S;
      box(T, fb, 6 * S, 135 * S, hz, std(T, R.type === 'DDR5' ? 0xe5e7eb : 0x111827, 0.6, 0.35), p.x, p.y, G.bz + 0.012 + hz / 2);
      box(T, fb, 6.2 * S, 130 * S, 6 * S, rgbMat, p.x, p.y, G.bz + 0.012 + hz);
      attachModel(T, fb, R.model, [p.x - 3.5 * S, p.y - 67 * S, G.bz + 0.012], [p.x + 3.5 * S, p.y + 67 * S, G.bz + 0.012 + hz]);
    });
  }
  function buildCooler(T, G, holder, K, out) {
    const sk = G.B(100, 80);
    const z0 = G.bz + 0.017;
    const fb = new T.Group();
    fb.userData.fallback = true;
    holder.add(fb);
    const alu = std(T, 0xcfd6de, 0.8, 0.3);
    const cu = std(T, 0xc2703d, 0.95, 0.28);
    const fanR = 120 * S / 2.12;
    let box3;
    if (K.kind === 'tower' || K.kind === 'tower2') {
      const h = K.h * S;
      box(T, fb, 40 * S, 40 * S, 0.012, cu, sk.x, sk.y, z0 + 0.006);
      [-12, -4, 4, 12].forEach((dy) => cyl(T, fb, 3 * S, h - 0.01, cu, sk.x, sk.y + dy * S, z0 + h / 2, 'z'));
      const stacks = K.kind === 'tower2' ? [-34, 34] : [0];
      const fx = (K.kind === 'tower2' ? 46 : 52) * S;
      stacks.forEach((sx) => {
        for (let i = 0; i < 38; i++) box(T, fb, fx, 125 * S, 0.0012, alu, sk.x + sx * S, sk.y, z0 + 0.045 + i * (h - 0.05) / 38);
      });
      const fans = K.kind === 'tower2' ? [0, 64] : [34];
      fans.forEach((dx) => {
        const f = fanMesh(T, (K.kind === 'tower2' ? 140 : 120) * S / 2.12);
        f.g.position.set(sk.x + dx * S, sk.y, z0 + h * 0.55);
        f.g.rotation.y = PI / 2;
        fb.add(f.g);
        out.rotors.push({ rotor: f.rotor, kind: 'cpu' });
      });
      out.fanWire = new T.Vector3(sk.x + 40 * S, sk.y + 60 * S, z0 + 0.03);
      box3 = [[sk.x - (K.kind === 'tower2' ? 70 : 40) * S, sk.y - 65 * S, z0], [sk.x + (K.kind === 'tower2' ? 75 : 45) * S, sk.y + 65 * S, z0 + h]];
    } else {
      const pump = std(T, 0x111318, 0.4, 0.4);
      cyl(T, fb, 30 * S, 30 * S, pump, sk.x, sk.y, z0 + 15 * S, 'z');
      const logo = label(T, 44 * S, 44 * S, 128, (c, w, h) => { c.fillStyle = '#0b0d10'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, PI * 2); c.fill(); c.fillStyle = '#38bdf8'; c.font = '900 30px system-ui'; c.fillText('AMK', 30, 76); });
      logo.position.set(sk.x, sk.y, z0 + 30 * S + 0.0006);
      holder.add(logo);
      const top = st.radPos !== 'front';
      const L = K.rad * S;
      const rad = std(T, 0x1f2937, 0.6, 0.45);
      let rc;
      let rs;
      if (top) {
        rc = new T.Vector3(G.rearX + 0.04 + L / 2, G.topY - 0.02 - 13 * S, (G.bz + G.glassZ) / 2 + 0.01);
        rs = [L, 27 * S, 120 * S];
      } else {
        rc = new T.Vector3(G.frontX - 0.035, G.FY + 0.03 + L / 2, 0.01);
        rs = [27 * S, L, 120 * S];
      }
      box(T, holder, rs[0], rs[1], rs[2], rad, rc.x, rc.y, rc.z);
      const n = K.rad / 120;
      for (let i = 0; i < n; i++) {
        const f = fanMesh(T, fanR);
        if (top) { f.g.position.set(rc.x - L / 2 + (i + 0.5) * 120 * S, rc.y - 0.045, rc.z); f.g.rotation.x = PI / 2; }
        else { f.g.position.set(rc.x - 0.045, rc.y - L / 2 + (i + 0.5) * 120 * S, rc.z); f.g.rotation.y = PI / 2; }
        holder.add(f.g);
        out.rotors.push({ rotor: f.rotor, kind: 'cpu' });
      }
      const tubeMat = std(T, 0x0b0d10, 0.2, 0.8);
      [-8, 8].forEach((d) => {
        const a = new T.Vector3(sk.x + d * S, sk.y + 30 * S, z0 + 0.03);
        const e = top ? new T.Vector3(rc.x - L / 2 + 0.02, rc.y - 0.01, rc.z + d * S * 2) : new T.Vector3(rc.x - 0.02, rc.y - L / 2 + 0.02, rc.z + d * S * 2);
        const crv = new T.CatmullRomCurve3([a, new T.Vector3(a.x, a.y + 0.08, a.z + 0.04), new T.Vector3((a.x + e.x) / 2, (a.y + e.y) / 2 + 0.05, e.z), e]);
        const m = new T.Mesh(new T.TubeGeometry(crv, 40, 5 * S, 10, false), tubeMat);
        m.castShadow = true;
        holder.add(m);
      });
      out.fanWire = top ? new T.Vector3(rc.x - L / 2 + 0.03, rc.y - 0.07, rc.z) : new T.Vector3(rc.x - 0.07, rc.y - L / 2 + 0.03, rc.z);
      out.pumpWire = new T.Vector3(sk.x + 30 * S, sk.y + 10 * S, z0 + 0.01);
      box3 = [[sk.x - 32 * S, sk.y - 32 * S, z0], [sk.x + 32 * S, sk.y + 32 * S, z0 + 30 * S]];
    }
    attachModel(T, fb, K.model, box3[0], box3[1]);
  }
  function buildGpu(T, G, holder, P, out) {
    const len = P.len * S;
    const thick = P.slots * 20.32 * S;
    const hz = P.hgt * S;
    const x0 = G.rearX + 0.008;
    const yTop = G.slotY + 0.004;
    const fb = new T.Group();
    fb.userData.fallback = true;
    holder.add(fb);
    const shroud = std(T, 0x1a1d23, 0.5, 0.4);
    box(T, fb, len, thick - 0.006, hz, shroud, x0 + len / 2, yTop - 0.006 - (thick - 0.006) / 2, G.bz + hz / 2 + 0.004);
    box(T, fb, len, 0.004, hz, std(T, 0x374151, 0.8, 0.3), x0 + len / 2, yTop - 0.002, G.bz + hz / 2 + 0.004);
    const glow = std(T, 0x111827, 0.2, 0.4, { emissive: 0x22c55e, emissiveIntensity: 0 });
    glow.userData.live = true;
    out.gpuGlow = glow;
    const stripe = box(T, fb, len * 0.6, 0.008, 0.002, glow, x0 + len * 0.5, yTop - thick * 0.3, G.bz + hz + 0.006);
    stripe.userData.keep = true;
    const fr = Math.min(hz * 0.42, len / P.fans * 0.45);
    for (let i = 0; i < P.fans; i++) {
      const f = fanMesh(T, fr / 1.06);
      f.g.position.set(x0 + (i + 0.5) * len / P.fans, yTop - thick - 0.004, G.bz + hz / 2 + 0.004);
      f.g.rotation.x = PI / 2;
      fb.add(f.g);
      out.rotors.push({ rotor: f.rotor, kind: 'gpu' });
    }
    // Планка с выходами
    box(T, holder, 0.003, Math.max(thick, 0.06), 120 * S, std(T, 0x9ca3af, 0.85, 0.3), G.rearX - 0.002, yTop - Math.max(thick, 0.06) / 2, G.bz + 60 * S);
    out.dispOut = new T.Vector3(G.rearX - 0.006, yTop - thick * 0.5, G.bz + 0.04);
    // Разъёмы питания на торце (к стеклу)
    out.gpuPow = [];
    const np = P.pwr.p8 || 1;
    for (let i = 0; i < np; i++) {
      const p = new T.Vector3(x0 + len * 0.7 + i * 0.05, yTop - thick * 0.35, G.bz + hz + 0.008);
      box(T, holder, 20 * S, 8 * S, 0.012, std(T, 0x0b0d10, 0.2, 0.6), p.x, p.y, p.z - 0.004);
      out.gpuPow.push(p);
    }
    attachModel(T, fb, P.model, [x0, yTop - thick, G.bz + 0.004], [x0 + len, yTop, G.bz + hz + 0.004]);
  }
  function storagePos(G, d) {
    const nv = st.storage.filter((id) => byId(STORAGE, id).kind === 'nvme');
    if (d.kind === 'nvme') { const i = nv.indexOf(d.id); return { nvme: true, c: G.B(80, i === 0 ? 118 : 212, 0.006), port: null }; }
    if (d.kind === 'sata') return { c: [G.shX1 - 0.13, G.FY + 0.2 + 0.008, G.trayZ + 0.11], size: [100 * S, 7 * S, 70 * S], port: [G.shX1 - 0.13, G.FY + 0.215, G.trayZ + 0.11 - 0.08] };
    return { c: [(G.shX1 + G.frontX - 0.07) / 2, G.FY + 0.012, 0.02], size: [101 * S, 26 * S, 147 * S], port: [(G.shX1 + G.frontX - 0.07) / 2, G.FY + 0.04, 0.02 - 0.165] };
  }
  function buildStorage(T, G, holder, d, out) {
    const P = storagePos(G, d);
    const fb = new T.Group();
    fb.userData.fallback = true;
    holder.add(fb);
    if (P.nvme) {
      box(T, fb, 80 * S, 22 * S, 0.003, std(T, 0x0f1115, 0.3, 0.5), P.c.x, P.c.y, P.c.z);
      const lab = label(T, 60 * S, 18 * S, 256, (c, w, h) => { c.fillStyle = '#0b0d10'; c.fillRect(0, 0, w, h); c.fillStyle = '#f97316'; c.font = '900 34px system-ui'; c.fillText(d.short, 10, 46); });
      lab.position.set(P.c.x, P.c.y, P.c.z + 0.0018);
      fb.add(lab);
      attachModel(T, fb, d.model, [P.c.x - 40 * S, P.c.y - 11 * S, P.c.z - 0.002], [P.c.x + 40 * S, P.c.y + 11 * S, P.c.z + 0.003]);
      return;
    }
    const [x, y, z] = P.c;
    const [w, h, dd] = P.size;
    box(T, fb, w, h, dd, std(T, d.kind === 'hdd' ? 0x9aa4ae : 0x1f2937, 0.7, 0.35), x, y + h / 2, z);
    attachModel(T, fb, d.model, [x - w / 2, y, z - dd / 2], [x + w / 2, y + h, z + dd / 2]);
    out.drivePort[d.id] = new T.Vector3(...P.port);
  }
  function buildMonitor(T, G, holder, out) {
    const mx = G.rearX - 0.55;
    const mz = 0.25;
    const g = new T.Group();
    g.position.set(mx, G.Y0, mz);
    g.rotation.y = 0.35;
    holder.add(g);
    const fb = new T.Group();
    fb.userData.fallback = true;
    g.add(fb);
    const dark = std(T, 0x111318, 0.4, 0.5);
    box(T, fb, 0.26, 0.012, 0.18, dark, 0, 0.006, 0);
    box(T, fb, 0.04, 0.3, 0.03, dark, 0, 0.16, -0.04);
    box(T, fb, 0.64, 0.38, 0.025, dark, 0, 0.42, -0.02);
    const cv = document.createElement('canvas');
    cv.width = 640; cv.height = 370;
    const tex = new T.CanvasTexture(cv);
    const scr = new T.Mesh(new T.PlaneGeometry(0.61, 0.352), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    scr.position.set(0, 0.42, -0.007);
    g.add(scr);
    out.mon = { c: cv.getContext('2d'), tex, w: 640, h: 370 };
    g.updateMatrixWorld(true);
    out.monIn = new T.Vector3(0.1, 0.25, -0.05).applyMatrix4(g.matrixWorld);
    attachModel(T, fb, 'monitor', [-0.33, 0, -0.1], [0.33, 0.62, 0.1], (obj) => {
      // Картинка POST и Windows — на матрицу настоящей модели
      obj.traverse((o) => {
        if (o.isMesh && /screen/i.test(o.name)) o.material = new T.MeshBasicMaterial({ map: tex, toneMapped: false });
      });
      scr.visible = false;
    });
  }

  // ───────────── Кабели ─────────────
  const V3 = (T, a) => (a.isVector3 ? a.clone() : new T.Vector3(a[0], a[1], a[2]));
  function psuPort(T, G, i) {
    const p = G.psu;
    return new T.Vector3(p.x1 + 0.01, p.y0 + 0.04 + (i % 3) * 0.04, p.z0 + 0.06 + Math.floor(i / 3) * 0.1);
  }
  function route(T, G, k, o) {
    const c = cur();
    const hd = o.hdr;
    const up = (v, dy) => new T.Vector3(v.x, v.y + dy, v.z);
    const P = (x, y, z) => new T.Vector3(x, y, z);
    const viaFront = (p0, t) => [p0, P(p0.x + 0.05, p0.y, p0.z), P(G.gx, G.FY + 0.21, G.behind), P(G.gx, t.y - 0.06, G.behind), P(G.gx, t.y, G.bz + 0.02), P(t.x + 0.03, t.y, t.z + 0.02), t];
    if (k === 'atx24') return { pts: viaFront(psuPort(T, G, 0), hd.atx24), col: [0xfacc15, 0xef4444, 0xf97316, 0x111827, 0x111827, 0x111827], r: 0.0042 };
    if (k === 'eps1' || k === 'eps2') {
      const t = hd[k];
      const p0 = psuPort(T, G, k === 'eps1' ? 1 : 2);
      return { pts: [p0, P(p0.x + 0.04, p0.y, p0.z), P(G.bx0 + 0.05, G.FY + 0.21, G.behind), P(G.bx0 + 0.05, G.by0 + 0.035, G.behind), P(t.x, G.by0 + 0.035, G.bz + 0.02), P(t.x, t.y + 0.012, t.z + 0.02), t], col: [0xfacc15, 0x111827, 0xfacc15, 0x111827], r: 0.0042 };
    }
    if (k === 'gph' || k.startsWith('gp')) {
      const i = k === 'gph' ? 0 : Number(k.slice(2));
      const t = o.gpuPow[Math.min(i, o.gpuPow.length - 1)];
      const p0 = psuPort(T, G, 3 + i);
      const cols = k === 'gph' ? [0x111827, 0x111827, 0x111827, 0x111827] : [0xfacc15, 0x111827, 0xfacc15];
      return { pts: [p0, P(p0.x + 0.06, p0.y, p0.z + 0.08), P(t.x, G.FY + 0.215, t.z + 0.03), P(t.x, t.y - 0.06, t.z + 0.03), P(t.x, t.y, t.z + 0.015), t], col: cols, r: 0.004 };
    }
    if (k.startsWith('sp_')) {
      const t = o.drivePort[k.slice(3)];
      if (!t) return null;
      const p0 = psuPort(T, G, 5);
      return { pts: [p0, P(p0.x + 0.05, p0.y, p0.z), P(t.x, G.FY + 0.1, G.trayZ + 0.03), P(t.x, t.y, t.z - 0.04), t], col: [0xfacc15, 0x111827, 0xef4444], r: 0.0035 };
    }
    if (k.startsWith('sd_')) {
      const t = o.drivePort[k.slice(3)];
      const sIdx = Object.keys(st.cables).filter((x) => x.startsWith('sd_')).indexOf(k);
      const s = hd['sata' + clamp(sIdx < 0 ? 0 : sIdx, 0, 3)];
      if (!t || !s) return null;
      return { pts: [s, P(s.x + 0.025, s.y, s.z + 0.004), P(G.gx, s.y - 0.02, G.behind), P(G.gx, G.FY + 0.22, G.behind), P(t.x + 0.02, t.y + 0.01, t.z - 0.05), t], col: [0xdc2626], r: 0.004 };
    }
    if (k === 'cpufan' && o.fanWire) { const t = hd.cpufan; const a = o.fanWire; return { pts: [a, P((a.x + t.x) / 2, Math.max(a.y, t.y) + 0.04, a.z), up(t, 0.01), t], col: [0x111827], r: 0.0022 }; }
    if (k === 'pump' && o.pumpWire) { const t = hd.pump; const a = o.pumpWire; return { pts: [a, P((a.x + t.x) / 2, t.y + 0.03, a.z), up(t, 0.01), t], col: [0x111827], r: 0.0022 }; }
    if (k === 'sysfan') { const t = hd.sysfan; const a = P(G.rearX + 0.05, G.by0 - 0.28, (G.bz + G.glassZ) / 2); return { pts: [a, P(G.rearX + 0.06, G.FY + 0.25, G.behind), P(t.x, G.FY + 0.22, G.behind), P(t.x, t.y - 0.01, G.bz + 0.02), t], col: [0x111827], r: 0.0022 }; }
    const fio = P(G.frontX - 0.06, G.topY - 0.03, 0.0);
    if (k === 'fp' || k === 'audio' || k === 'usb3') {
      const t = hd[k];
      const low = k !== 'usb3';
      const pts = [fio, P(G.frontX - 0.09, G.topY - 0.06, G.behind), P(G.frontX - 0.09, low ? G.FY + 0.22 : t.y, G.behind), P(low ? t.x : G.gx, low ? G.FY + 0.22 : t.y, G.bz + 0.02), P(t.x, t.y - (low ? 0.01 : 0), t.z + 0.015), t];
      return { pts, col: k === 'fp' ? [0xef4444, 0xf8fafc, 0x22c55e, 0x111827] : (k === 'usb3' ? [0x1d4ed8] : [0x111827]), r: k === 'usb3' ? 0.0045 : 0.002 };
    }
    if (k === 'disp') {
      const a = st.disp === 'board' ? G.B(0, 55, 0.02).setX(G.rearX - 0.006) : o.dispOut;
      if (!a || !o.monIn) return null;
      const t = o.monIn;
      return { pts: [a, P(a.x - 0.08, a.y, a.z), P(G.rearX - 0.2, G.Y0 + 0.01, a.z + 0.05), P(t.x + 0.05, G.Y0 + 0.008, t.z), t], col: [0x111827], r: 0.0045 };
    }
    return null;
  }
  const OFFS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1]];
  function buildCable(T, holder, R, grow) {
    const meshes = [];
    R.col.forEach((col, i) => {
      const o = OFFS[i % OFFS.length];
      const sh = R.r * 2.1;
      const pts = R.pts.map((p, j) => (j === 0 || j === R.pts.length - 1 ? p.clone() : new T.Vector3(p.x + (o[0] - 0.4) * sh, p.y + (o[1] - 0.4) * sh, p.z + (o[2] - 0.4) * sh)));
      const crv = new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
      const geoT = new T.TubeGeometry(crv, Math.max(40, pts.length * 18), R.r, 8, false);
      const m = new T.Mesh(geoT, std(T, col, 0.1, 0.6));
      m.castShadow = true;
      holder.add(m);
      meshes.push(m);
    });
    const end = R.pts[R.pts.length - 1];
    box(T, holder, 0.014, 0.014, 0.012, std(T, 0x0b0d10, 0.2, 0.6), end.x, end.y, end.z + 0.004);
    if (grow) grow.push(...meshes.map((m) => ({ m, n: m.geometry.index.count, f: 0 })));
  }

  // ───────────── Сборка сцены ─────────────
  function mount(api, host) {
    apiRef = api;
    hostRef = host;
    const T = api.THREE;
    const c = cur();
    const G = geo(T);
    api.setBadge('ПО / IT · Конструктор: соберите ПК своими руками');
    api.setPanelHeader('Сборка ПК своими руками', 'Выберите детали, установите их по шагам и подключите каждый кабель');
    const s3 = { rotors: [], rings: [], hdr: {}, drivePort: {}, gpuPow: [], grow: [], holders: {}, ghost: null, hot: [], leds: null, q: null, rgb: null, gpuGlow: null, mon: null, monIn: null, dispOut: null, fanWire: null, pumpWire: null };
    scene3 = s3;
    // Стол
    const desk = new T.Mesh(new T.BoxGeometry(3.2, 0.06, 1.4), std(T, 0x3b2f27, 0.1, 0.75));
    desk.position.set(-0.3, 0.03, 0.05);
    desk.receiveShadow = true;
    api.root.add(desk);
    const reg = (id, name, cat, spec, desc, exp, build, shell) => {
      const g = new T.Group();
      g.name = id;
      const h = new T.Group();
      g.add(h);
      api.root.add(g);
      build(h);
      if (!g.children[0].children.length) { api.root.remove(g); return null; }
      api.registerPart({ id, name, category: cat, spec, desc, group: g, explodeVec: exp, isShell: !!shell });
      s3.holders[id] = h;
      return h;
    };
    if (c.case) {
      reg('pcb_case', c.case.name, 'Корпус', `${c.case.short} · видеокарта до ${c.case.gpuMax} мм · кулер до ${c.case.coolerMax} мм`, 'Шасси с поддоном платы, кожухом блока питания и корзиной накопителей. За поддоном прокладывают кабели — через резиновые окна они выходят к разъёмам. «Рентген» делает корпус прозрачным.', [0, -0.05, -0.3], (h) => buildCase(T, G, h), true);
      reg('pcb_fans', 'Вентиляторы корпуса', 'Корпус', `${c.case.frontFans} спереди на вдув · 1 сзади на выдув`, 'Передние тянут холодный воздух через фильтр, задний выбрасывает горячий от процессора. Подключаются к SYS_FAN.', [0.3, 0, 0], (h) => buildCaseFans(T, G, h, s3.rings, s3.rotors));
      if (st.glass && !(caseHasGlass && c.case.id === 'mid')) reg('pcb_glass', 'Боковое стекло', 'Корпус', 'Закалённое стекло 4 мм', 'Закрывают последним. Если кулер выше допустимого, стекло не встанет.', [0, 0, 0.5], (h) => buildGlass(T, G, h), true);
    }
    if (c.psu) reg('pcb_psu', c.psu.name, 'Блок питания', `${c.psu.watts} Вт · 8-pin CPU ×${c.psu.eps} · PCIe 8-pin ×${c.psu.pcie}${c.psu.hpwr ? ' · 12VHPWR' : ''}`, 'Стоит под кожухом вентилятором вниз. От него идут все кабели питания.', [-0.25, -0.1, 0.3], (h) => buildPsu(T, G, h, c.psu));
    if (c.mobo) reg('pcb_mobo', c.mobo.name, 'Материнская плата', `${c.mobo.socket} · ${c.mobo.ram} · ${c.mobo.form} · M.2 ×${c.mobo.m2} · SATA ×${c.mobo.sata}`, 'Плата на стойках поддона. Сверху слева 8-pin процессора, справа 24-pin, внизу разъёмы корпуса: F_PANEL, USB, звук и вентиляторы.', [0, 0.1, 0.25], (h) => buildMobo(T, G, h, c.mobo, s3));
    if (c.cpu) reg('pcb_cpu', c.cpu.name, 'Процессор', `${c.cpu.socket} · ${c.cpu.cores} · до ${c.cpu.ppt} Вт${c.cpu.igpu ? ' · есть графика' : ' · без графики'}`, 'Лежит в сокете под прижимной рамкой.', [0, 0.05, 0.45], (h) => buildCpu(T, G, h, c.cpu));
    if (st.paste && c.cpu) reg('pcb_paste', 'Термопаста', 'Охлаждение', 'Капля с горошину', 'Растечётся под давлением кулера тонким слоем.', [0, 0, 0.5], (h) => buildPaste(T, G, h));
    if (c.ram) reg('pcb_ram', c.ram.name, 'Память', `${c.ram.n} × ${c.ram.gb} ГБ в ${st.ramSlots.join(', ')}`, 'Модули стоят в слотах, защёлки закрыты.', [0.05, 0, 0.35], (h) => buildRam(T, G, h, c.ram, s3));
    if (c.cooler) reg('pcb_cooler', c.cooler.name, 'Охлаждение', c.cooler.kind === 'aio' ? `Радиатор ${c.cooler.rad} мм ${st.radPos === 'top' ? 'сверху' : 'спереди'}` : `Высота ${c.cooler.h} мм`, 'Отводит тепло процессора. Вентиляторы — к CPU_FAN, помпа СЖО — к AIO_PUMP.', [0, 0, 0.55], (h) => buildCooler(T, G, h, c.cooler, s3));
    if (realGpu(c.gpu)) reg('pcb_gpu', c.gpu.name, 'Видеокарта', `${c.gpu.len} мм · ${c.gpu.slots} слота · ${c.gpu.tdp} Вт`, 'В верхнем слоте PCIe x16, прикручена к задней стенке.', [0, -0.05, 0.45], (h) => buildGpu(T, G, h, c.gpu, s3));
    st.storage.forEach((id) => { const d = byId(STORAGE, id); reg('pcb_st_' + id, d.name, 'Накопитель', d.kind === 'nvme' ? 'M.2 · PCIe' : 'SATA', d.kind === 'nvme' ? 'В слоте M.2 на плате.' : 'Нужны кабели SATA: питание от БП и данные к плате.', [0.15, 0.1, 0.25], (h) => buildStorage(T, G, h, d, s3)); });
    if (c.case) reg('pcb_monitor', 'Монитор 27"', 'Периферия', 'DisplayPort · HDMI', 'Подключайте к видеокарте. В разъём платы — только если в процессоре есть графика.', [-0.2, 0, 0.2], (h) => buildMonitor(T, G, h, s3));
    // Кабели
    const cables = Object.keys(st.cables).concat(st.disp ? ['disp'] : []);
    cables.forEach((k) => {
      const R = route(T, G, k, s3);
      if (!R) return;
      const nm = k === 'disp' ? 'Кабель монитора' : ((cablesNeeded().find((x) => x.k === k) || {}).name || k);
      reg('pcb_cable_' + k, nm, 'Кабели', 'Подключён', 'Нажмите кнопку в списке кабелей, чтобы отключить.', [0, 0, 0.15], (h) => buildCable(T, h, R, k === freshCable ? s3.grow : null));
    });
    freshCable = null;
    // Подсказки: светящиеся разъёмы на шаге «Кабели» и призрак на шагах установки
    const hotMat = std(T, 0x0ea5e9, 0.2, 0.4, { emissive: 0x38bdf8, emissiveIntensity: 1, transparent: true, opacity: 0.85 });
    if (st.step === 'cables') {
      cablesNeeded().forEach((x) => {
        if (st.cables[x.k] || x.blocked) return;
        const p = hotPos(T, x.k, s3);
        if (!p) return;
        reg('pcb_hot_' + x.k, 'Подключить: ' + x.name, 'Разъём', x.to, x.req ? 'Обязательный кабель. Нажмите, чтобы подключить.' : 'Необязательный кабель. Нажмите, чтобы подключить.', [0, 0, 0], (h) => { box(T, h, 0.03, 0.03, 0.03, hotMat, p.x, p.y, p.z + 0.01); });
        s3.hot.push(hotMat);
      });
    }
    const ghostMat = std(T, 0x38bdf8, 0.1, 0.4, { emissive: 0x0ea5e9, emissiveIntensity: 0.6, transparent: true, opacity: 0.28, depthWrite: false });
    s3.ghostMat = ghostMat;
    const gb = ghostBox(T, G);
    if (gb) reg('pcb_target', 'Установить сюда', 'Место установки', gb.label, 'Нажмите на подсвеченное место, чтобы установить выбранную деталь.', [0, 0, 0], (h) => {
      const sz = [gb.max[0] - gb.min[0], gb.max[1] - gb.min[1], gb.max[2] - gb.min[2]];
      const m = box(T, h, sz[0], sz[1], sz[2], ghostMat, (gb.min[0] + gb.max[0]) / 2, (gb.min[1] + gb.max[1]) / 2, (gb.min[2] + gb.max[2]) / 2);
      m.castShadow = false;
      const e = new T.LineSegments(new T.EdgesGeometry(m.geometry), new T.LineBasicMaterial({ color: 0x7dd3fc }));
      e.position.copy(m.position);
      h.add(e);
    });
    // Анимация свежей установки
    let freshT = 0;
    const fh = fresh && s3.holders['pcb_' + fresh];
    if (fh) fh.position.set(0, 0.12, 0.35);
    fresh = null;
    // Камера
    if (savedCam) { api.setCameraView(savedCam.pos, savedCam.target); lastTarget = savedCam.target.slice(); savedCam = null; }
    else { const v = camFor(st.step) || [[1.0, 1.25, 2.4], [-0.2, 0.5, 0]]; api.setCameraView(v[0], v[1]); lastTarget = v[1].slice(); }
    // Цикл
    let acc = 1;
    api.addAnimCallback((dt) => {
      sim.t += dt;
      if (fh && freshT < 1) { freshT += dt * 2.2; fh.position.multiplyScalar(Math.max(0, 1 - dt * 6)); }
      s3.grow.forEach((g) => { g.f = Math.min(1, g.f + dt * 1.6); g.m.geometry.setDrawRange(0, Math.floor(g.n * g.f / 3) * 3); });
      const pulse = 0.5 + 0.5 * Math.sin(sim.t * 4);
      s3.hot.forEach((m) => { m.emissiveIntensity = 0.5 + pulse; });
      ghostMat.opacity = 0.18 + 0.15 * pulse;
      simulate(dt, s3);
      acc += dt;
      if (acc > 0.12) { acc = 0; drawMonitor(s3); updateTele(); }
    });
    renderPanel();
  }
  function hotPos(T, k, s3) {
    if (k.startsWith('sp_')) return s3.drivePort[k.slice(3)] || null;
    if (k.startsWith('sd_')) return s3.drivePort[k.slice(3)] ? s3.drivePort[k.slice(3)].clone().add(new T.Vector3(0.03, 0, 0)) : null;
    if (k === 'gph' || /^gp\d$/.test(k)) { const i = k === 'gph' ? 0 : Number(k.slice(2)); return s3.gpuPow[i] || null; }
    return s3.hdr[k] || null;
  }
  function ghostBox(T, G) {
    const step = st.step;
    if (['cables', 'start'].includes(step)) return null;
    const it = byId(LISTS[step] || [], pickOf(step));
    if (!it) return null;
    if (step !== 'storage' && st.inst[step] === it.id) return null;
    if (step === 'storage' && st.storage.includes(it.id)) return null;
    if (prereq(step) || !check(step, it).ok) return null;
    const lbl = 'Установить: ' + it.name;
    const B = G.B;
    if (step === 'case') return { min: [G.rearX, G.FY, G.backZ], max: [G.frontX, G.topY, G.glassZ], label: lbl };
    if (step === 'psu') return { min: [G.psu.x0, G.psu.y0, G.psu.z0], max: [G.psu.x1, G.psu.y1, G.psu.z1], label: lbl };
    if (step === 'mobo') { const vb = it.form === 'mATX' ? 244 : 305; return { min: [G.bx0, G.by0 - vb * S, G.bz - 0.004], max: [G.bx0 + 244 * S, G.by0, G.bz + 0.02], label: lbl }; }
    if (step === 'cpu') { const p = B(100, 80); return { min: [p.x - 0.045, p.y - 0.045, G.bz], max: [p.x + 0.045, p.y + 0.045, G.bz + 0.02], label: lbl }; }
    if (step === 'ram') { const a = B(146, 18); return { min: [a.x, B(0, 152).y, G.bz], max: [B(180, 0).x, a.y, G.bz + 0.1], label: lbl }; }
    if (step === 'cooler') { const p = B(100, 80); const h = it.kind === 'aio' ? 0.07 : it.h * S; return { min: [p.x - 0.14, p.y - 0.14, G.bz + 0.016], max: [p.x + 0.16, p.y + 0.14, G.bz + 0.016 + h], label: lbl }; }
    if (step === 'gpu') { if (it.none) return null; const th = it.slots * 20.32 * S; return { min: [G.rearX, G.slotY - th, G.bz], max: [G.rearX + it.len * S, G.slotY + 0.004, G.bz + it.hgt * S], label: lbl }; }
    if (step === 'storage') {
      if (it.kind === 'nvme') { const used = st.storage.filter((id) => byId(STORAGE, id).kind === 'nvme').length; const p = B(80, used === 0 ? 118 : 212, 0.006); return { min: [p.x - 0.09, p.y - 0.026, p.z - 0.004], max: [p.x + 0.09, p.y + 0.026, p.z + 0.01], label: lbl }; }
      const P = it.kind === 'sata' ? { c: [G.shX1 - 0.13, G.FY + 0.208, G.trayZ + 0.11], s: [100 * S, 7 * S, 70 * S] } : { c: [(G.shX1 + G.frontX - 0.07) / 2, G.FY + 0.012, 0.02], s: [101 * S, 26 * S, 147 * S] };
      return { min: [P.c[0] - P.s[0] / 2, P.c[1], P.c[2] - P.s[2] / 2], max: [P.c[0] + P.s[0] / 2, P.c[1] + P.s[1], P.c[2] + P.s[2] / 2], label: lbl };
    }
    return null;
  }

  // ───────────── Запуск и POST ─────────────
  function bootable() {
    return st.storage.some((id) => {
      const d = byId(STORAGE, id);
      return d.kind === 'nvme' || (st.cables['sp_' + id] && st.cables['sd_' + id]);
    });
  }
  function gpuPowered() {
    const c = cur();
    if (!realGpu(c.gpu)) return true;
    return cablesNeeded().filter((x) => x.k === 'gph' || /^gp\d$/.test(x.k)).every((x) => st.cables[x.k]);
  }
  function signal() {
    const c = cur();
    if (st.disp === 'gpu') return realGpu(c.gpu) && gpuPowered();
    if (st.disp === 'board') return !!(c.cpu && c.cpu.igpu);
    return false;
  }
  function pressPower() {
    if (st.power !== 'off') { st.power = 'off'; st.stress = false; st.msg = 'ПК выключен.'; renderPanel(); return; }
    if (!st.cables.fp) { st.msg = 'Нажали кнопку — ничего. Кнопка корпуса не подключена к разъёму F_PANEL на плате.'; renderPanel(); return; }
    if (!st.cables.atx24) { st.msg = 'Ничего не происходит: плата не получает питание — не подключён 24-pin ATX.'; renderPanel(); return; }
    st.power = 'on';
    st.f1 = false;
    st.stress = false;
    sim.postT = 0;
    sim.overT = 0;
    st.msg = '';
    renderPanel();
  }
  // Этап POST: { stage 0..4, code, stuck, msg }
  function postState() {
    const c = cur();
    const t = sim.postT;
    const at = [0, 1.2, 3.0, 3.8, 4.6];
    let stage = 0;
    at.forEach((a, i) => { if (t >= a) stage = i; });
    const stop = (s, code, msg) => (stage >= s ? { stage: s, code, stuck: t >= at[s] + 0.6, msg } : null);
    const r = (!st.cables.eps1 && stop(0, '00', 'Горит CPU: процессор без питания — не подключён 8-pin EPS. Вентиляторы крутятся, картинки нет.'))
      || (!c.ram && stop(1, '55', 'Горит DRAM: память не установлена.'))
      || (realGpu(c.gpu) && !gpuPowered() && stop(2, 'd6', 'Горит VGA: видеокарта без дополнительного питания. На самой карте горит красный светодиод.'))
      || (!realGpu(c.gpu) && !(c.cpu && c.cpu.igpu) && stop(2, 'd6', 'Горит VGA: нет ни видеокарты, ни графики в процессоре.'))
      || (!st.cables.cpufan && !st.f1 && stop(3, 'b4', 'BIOS остановился: CPU Fan Error! Вентилятор кулера не подключён к CPU_FAN. Нажмите F1, чтобы продолжить.'))
      || (!bootable() && stop(3, 'b2', 'Горит BOOT: нет загрузочного накопителя. Поставьте NVMe или подключите оба кабеля SATA.'));
    if (r) return Object.assign({ stage: r.stage }, r.stuck ? { code: r.code, stuck: true, msg: r.msg } : { code: ['15', '2b', '92', 'b4', 'A0'][r.stage], stuck: false, msg: '' });
    return { stage, code: ['15', '2b', '92', 'b4', 'A0'][stage], stuck: false, msg: stage === 4 ? 'POST пройден — Windows загружена.' : '' };
  }
  function simulate(dt, s3) {
    const c = cur();
    const on = st.power === 'on';
    let ps = null;
    if (on) { sim.postT += dt; ps = postState(); }
    const booted = on && ps && ps.stage === 4 && !ps.stuck;
    // Температуры и мощность
    const load = booted && st.stress ? 1 : 0.12;
    let cpuR = 3;
    if (c.cooler) {
      cpuR = 45 / c.cooler.tdp;
      if (!st.paste) cpuR *= 2.3;
      if (c.cooler.kind === 'aio' && !st.cables.pump) cpuR *= 6;
      if (!st.cables.cpufan) cpuR *= c.cooler.kind === 'aio' ? 1.8 : 2.6;
    }
    const pDem = on && c.cpu ? 18 + (c.cpu.ppt - 18) * load : 0;
    const caseK = st.cables.sysfan ? 1 : 1.2;
    let clk = 1;
    let pCpu = pDem;
    if (pDem * cpuR > 65) { clk = Math.max(0.35, 65 / (pDem * cpuR)); pCpu = pDem * clk; }
    const tCpu = 28 + pCpu * cpuR * caseK;
    sim.cpuT += (tCpu - sim.cpuT) * Math.min(1, dt * 0.5);
    sim.clockPct = clk;
    const pGpu = on && realGpu(c.gpu) && gpuPowered() ? 20 + (c.gpu.tdp - 20) * (booted && st.stress ? 1 : 0.05) : 0;
    sim.gpuT += ((28 + pGpu * 0.11 * caseK) - sim.gpuT) * Math.min(1, dt * 0.5);
    sim.watts = on ? Math.round(pCpu + pGpu + 55) : 0;
    if (on && sim.cpuT > 104) { st.power = 'off'; st.stress = false; st.msg = 'Аварийное выключение: процессор перегрелся выше 105 °C.' + (c.cooler && c.cooler.kind === 'aio' && !st.cables.pump ? ' Помпа СЖО не подключена — жидкость не циркулирует.' : (!st.paste ? ' Под кулером нет термопасты.' : '')); renderPanel(); }
    if (on && c.psu && sim.watts > c.psu.watts) { sim.overT += dt; if (sim.overT > 1.5) { st.power = 'off'; st.stress = false; st.msg = `ПК выключился под нагрузкой: сборка берёт ${sim.watts} Вт, а БП ${c.psu.watts} Вт (сработала защита OPP).`; renderPanel(); } } else sim.overT = 0;
    // Вентиляторы и подсветка
    const spinOf = { sys: on && st.cables.sysfan ? 1 : 0, cpu: on && st.cables.cpufan ? 0.6 + clamp((sim.cpuT - 40) / 50, 0, 1) : 0, gpu: on && gpuPowered() && sim.gpuT > 55 ? 0.8 : 0 };
    s3.rotors.forEach((r) => { r.rotor.rotation.z -= dt * 18 * spinOf[r.kind]; });
    s3.rings.forEach((m) => { m.emissiveIntensity = on && st.cables.sysfan ? 0.9 : 0; });
    if (s3.rgb) { if (booted) { s3.rgb.emissive.setHSL((sim.t * 0.08) % 1, 1, 0.55); s3.rgb.emissiveIntensity = 1.1; } else s3.rgb.emissiveIntensity = 0; }
    if (s3.gpuGlow) { const bad = on && !gpuPowered(); s3.gpuGlow.emissive.setHex(bad ? 0xef4444 : 0x22c55e); s3.gpuGlow.emissiveIntensity = on ? (bad ? 0.6 + 0.4 * Math.sin(sim.t * 8) : 0.9) : 0; }
    if (s3.leds) {
      const led = on && ps && ps.stage < 4 ? ps.stage : -1;
      s3.leds.forEach((m, i) => { m.emissiveIntensity = i === led ? 2.2 : 0; });
    }
    if (s3.q) {
      const code = on && ps ? ps.code : '';
      if (code !== s3.q.last) { s3.q.last = code; const q = s3.q.c; q.fillStyle = '#120505'; q.fillRect(0, 0, 128, 72); q.fillStyle = '#ff3b30'; q.font = '900 56px ui-monospace,Consolas,monospace'; q.fillText(code.toUpperCase(), 12, 58); s3.q.tex.needsUpdate = true; }
    }
    if (on && ps && ps.stuck && st.msg !== ps.msg) { st.msg = ps.msg; renderPanel(); }
    if (on && ps && sim.lastStage !== ps.stage) { sim.lastStage = ps.stage; renderPanel(); }
    if (!on) sim.lastStage = -1;
    if (booted && st.msg === '') { st.msg = 'POST пройден — Windows загружена.'; renderPanel(); }
    sim.ps = ps;
    sim.booted = booted;
  }
  function drawMonitor(s3) {
    if (!s3.mon) return;
    const { c, w, h, tex } = s3.mon;
    const cc = cur();
    const on = st.power === 'on';
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    if (!on) { tex.needsUpdate = true; return; }
    const ps = sim.ps;
    const txt = (s, x, y, col, f) => { c.fillStyle = col; c.font = f || '700 18px ui-monospace,Consolas,monospace'; c.fillText(s, x, y); };
    if (!st.disp || !signal()) {
      c.fillStyle = '#0b1a33'; c.fillRect(w / 2 - 150, h / 2 - 40, 300, 80);
      txt(st.disp ? 'Нет сигнала' : 'Кабель не подключён', w / 2 - 110, h / 2 + 2, '#e2e8f0', '800 24px system-ui');
      txt(st.disp === 'board' ? 'HDMI' : 'DisplayPort', w / 2 - 40, h / 2 + 28, '#94a3b8', '600 16px system-ui');
      tex.needsUpdate = true;
      return;
    }
    if (!ps || ps.stage < 3) {
      txt('AMK', w / 2 - 60, h / 2, '#38bdf8', '900 64px system-ui');
      txt('Press DEL to enter SETUP', 20, h - 20, '#94a3b8');
    } else if (ps.stuck && ps.code === 'b4') {
      txt('AMK BIOS', 20, 40, '#e2e8f0');
      txt('CPU Fan Error!', 20, 90, '#f87171', '800 26px ui-monospace,Consolas,monospace');
      txt('Press F1 to Run SETUP', 20, 130, '#e2e8f0');
    } else if (ps.stuck && ps.code === 'b2') {
      txt('Reboot and Select proper Boot device', 20, 60, '#e2e8f0');
      txt('or Insert Boot Media in selected Boot device', 20, 90, '#e2e8f0');
      txt('and press a key_', 20, 120, '#e2e8f0');
    } else if (ps.stage === 3 && !sim.booted) {
      txt('Загрузка Windows…', w / 2 - 110, h / 2, '#e2e8f0', '700 24px system-ui');
    } else {
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#0c4a6e'); g.addColorStop(1, '#1e1b4b');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(2,6,23,.78)'; c.fillRect(20, 20, w - 40, h - 60);
      txt('Сведения о системе', 36, 52, '#e2e8f0', '800 20px system-ui');
      const ram = cc.ram ? `${cc.ram.n * cc.ram.gb} ГБ ${cc.ram.type}-${cc.ram.speed} · ${ramMode()}` : '—';
      const rows = [
        ['Процессор', cc.cpu ? cc.cpu.name : '—'],
        ['Память', ram],
        ['Графика', realGpu(cc.gpu) && st.disp === 'gpu' ? cc.gpu.name : 'Встроенная графика процессора'],
        ['Диски', st.storage.map((id) => byId(STORAGE, id).short).join(', ')],
        ['CPU / GPU', `${Math.round(sim.cpuT)} °C / ${realGpu(cc.gpu) ? Math.round(sim.gpuT) + ' °C' : '—'} · частота ${Math.round(sim.clockPct * 100)} %`],
        ['Мощность', `${sim.watts} Вт из ${cc.psu ? cc.psu.watts : '?'} Вт`]
      ];
      rows.forEach(([k, v], i) => { txt(k, 36, 92 + i * 34, '#94a3b8', '600 16px system-ui'); txt(v.length > 46 ? v.slice(0, 46) + '…' : v, 170, 92 + i * 34, '#e2e8f0', '700 16px system-ui'); });
      if (st.stress) txt(sim.clockPct < 0.98 ? 'Стресс-тест · ТРОТТЛИНГ' : 'Стресс-тест · 100 %', 36, h - 54, sim.clockPct < 0.98 ? '#f87171' : '#4ade80', '800 18px system-ui');
      c.fillStyle = '#0f172a'; c.fillRect(0, h - 30, w, 30);
      txt('⊞', 10, h - 8, '#38bdf8', '800 20px system-ui');
    }
    tex.needsUpdate = true;
  }
  function ramMode() {
    const c = cur();
    if (!c.ram) return '';
    const a = st.ramSlots.some((s) => s[0] === 'A');
    const b = st.ramSlots.some((s) => s[0] === 'B');
    return a && b ? 'двухканальный' : 'одноканальный';
  }

  // ───────────── Панель ─────────────
  const esc = (s) => (apiRef ? apiRef.escapeHtml(s) : String(s));
  function teleVals() {
    const c = cur();
    const need = estWatts();
    const problems = issues();
    return {
      k1: 'Пиковая мощность / БП', v1: `${need} Вт / ${c.psu ? c.psu.watts + ' Вт' : '—'}`,
      k2: st.power === 'on' ? 'CPU · GPU · сеть' : 'Готовность', v2: st.power === 'on' ? `${Math.round(sim.cpuT)} °C · ${Math.round(sim.gpuT)} °C · ${sim.watts} Вт` : (problems.length ? `осталось: ${problems.length}` : 'можно включать')
    };
  }
  function updateTele() {
    const t = teleVals();
    ['k1', 'v1', 'k2', 'v2'].forEach((k) => { const el = document.getElementById('s3d-pcb-' + k); if (el) el.textContent = t[k]; });
  }
  function issues() {
    const c = cur();
    const L = [];
    if (!c.case) L.push('корпус');
    if (!c.psu) L.push('блок питания');
    if (!c.mobo) L.push('плата');
    if (!c.cpu) L.push('процессор');
    if (!c.ram) L.push('память');
    if (!c.cooler) L.push('кулер');
    if (!st.storage.length) L.push('накопитель');
    if (!c.gpu) L.push('видеокарта (или выбор «без видеокарты»)');
    cablesNeeded().forEach((x) => { if (x.req && !st.cables[x.k]) L.push('кабель: ' + x.name); });
    if (!st.disp) L.push('кабель монитора');
    return L;
  }
  function stepDone(id) {
    const c = cur();
    if (id === 'storage') return st.storage.length > 0;
    if (id === 'cables') return cablesNeeded().length > 0 && cablesNeeded().every((x) => !x.req || st.cables[x.k]);
    if (id === 'start') return !!sim.booted;
    if (id === 'cooler') return !!c.cooler;
    return !!st.inst[id];
  }
  function optCard(step, it) {
    const ch = check(step, it);
    const inst = step === 'storage' ? st.storage.includes(it.id) : st.inst[step] === it.id;
    const pick = pickOf(step) === it.id;
    const why = !ch.ok ? `<span class="s3d-bopt-why bad">✕ ${esc(ch.why)}</span>` : (ch.warn ? `<span class="s3d-bopt-why warn">⚠ ${esc(ch.warn)}</span>` : '<span class="s3d-bopt-why ok">✓ Совместимо</span>');
    return `<button type="button" class="s3d-bopt ${pick ? 'is-pick' : ''} ${inst ? 'is-inst' : ''} ${ch.ok ? '' : 'is-bad'}" data-pcb-pick="${it.id}">
      <span class="s3d-bopt-name">${esc(it.name)}${inst ? ' · установлено' : ''}</span>
      ${ch.ok && ch.why ? `<span class="s3d-bopt-spec">${esc(ch.why)}</span>` : ''}
      ${why}</button>`;
  }
  function stepBody(step) {
    const c = cur();
    const pr = prereq(step);
    if (pr && step !== 'start') return `<div class="s3d-bhint">⛔ ${esc(pr)}</div>`;
    if (step === 'cables') {
      const L = cablesNeeded();
      if (!L.length) return '<div class="s3d-bhint">Пока подключать нечего: установите плату и блок питания.</div>';
      return `<div class="s3d-bcables">${L.map((x) => `<div class="s3d-bcable ${st.cables[x.k] ? 'is-on' : ''}"><div>${esc(x.name)}${x.req ? ' <b style="color:#ef4444">*</b>' : ''}<small>${esc(x.to)}</small></div><button type="button" class="s3d-btn ${st.cables[x.k] ? '' : 'primary'}" data-pcb-cable="${x.k}" ${x.blocked ? 'disabled' : ''}>${st.cables[x.k] ? 'Отключить' : 'Подключить'}</button></div>`).join('')}</div>
        <div class="s3d-bhint">* — обязательный кабель. Светящиеся кубики на модели — неподключённые разъёмы, на них тоже можно нажать.</div>`;
    }
    if (step === 'start') {
      const L = issues();
      const ps = st.power === 'on' ? postState() : null;
      const leds = ['CPU', 'DRAM', 'VGA', 'BOOT'].map((n, i) => `<span style="padding:.1rem .4rem;border-radius:6px;font-weight:800;${ps && ps.stage === i && ps.stage < 4 ? 'background:#ef4444;color:#fff' : 'background:rgba(148,163,184,.15)'}">${n}</span>`).join(' ');
      return `
        <div class="s3d-sec-label"><span>Монитор</span></div>
        <div class="s3d-tray">
          <button type="button" class="s3d-tray-btn ${st.disp === 'gpu' ? 'is-active' : ''}" data-pcb-disp="gpu" ${realGpu(c.gpu) ? '' : 'disabled'}>DisplayPort → видеокарта</button>
          <button type="button" class="s3d-tray-btn ${st.disp === 'board' ? 'is-active' : ''}" data-pcb-disp="board">HDMI → материнская плата</button>
        </div>
        <div class="s3d-ctrl-card"><div class="s3d-ctrl-row"><span>Боковое стекло закрыто</span><button type="button" class="s3d-switch ${st.glass ? 'is-on' : ''}" id="s3d-pcb-glass" role="switch" aria-checked="${st.glass}" aria-label="Боковое стекло"></button></div></div>
        <div style="display:flex;gap:.4rem;flex-wrap:wrap">
          <button type="button" class="s3d-btn primary" id="s3d-pcb-power" style="flex:1">${st.power === 'on' ? '⏻ Выключить' : '⏻ Кнопка питания'}</button>
          ${st.power === 'on' && ps && ps.stuck && ps.code === 'b4' ? '<button type="button" class="s3d-btn" id="s3d-pcb-f1">F1 — продолжить</button>' : ''}
          ${sim.booted ? `<button type="button" class="s3d-btn ${st.stress ? 'danger' : ''}" id="s3d-pcb-stress">${st.stress ? 'Остановить тест' : '🔥 Стресс-тест'}</button>` : ''}
        </div>
        <div>${leds}</div>
        <div class="s3d-post-log ${st.msg && /пройден/.test(st.msg) ? 'ok' : (st.msg ? 'err' : '')}">${esc(st.msg || (st.power === 'on' ? 'POST…' : 'Нажмите кнопку питания.'))}</div>
        ${L.length ? `<div class="s3d-bhint">Ещё не готово: ${L.map(esc).join(', ')}.</div>` : '<div class="s3d-bhint">Всё установлено и подключено.</div>'}`;
    }
    const list = LISTS[step];
    const it = byId(list, pickOf(step));
    const ch = check(step, it);
    let extra = '';
    if (step === 'ram' && it) {
      const sel = st.inst.ram === it.id ? st.ramSlots : (st.pick.ramSlots || (it.n === 1 ? ['A2'] : it.n === 2 ? ['A2', 'B2'] : ['A1', 'A2', 'B1', 'B2']));
      extra = `<div class="s3d-sec-label"><span>Слоты (выберите ${it.n})</span></div><div class="s3d-bslots">${Object.keys(DIMM_U).map((s) => `<button type="button" class="s3d-tray-btn ${sel.includes(s) ? 'is-active' : ''}" data-pcb-slot="${s}">${s}</button>`).join('')}</div>
        <div class="s3d-bhint">${it.n === 2 ? (sel.includes('A2') && sel.includes('B2') ? '✓ A2 + B2 — двухканальный режим, как советует инструкция платы.' : (sel.some((x) => x[0] === 'A') && sel.some((x) => x[0] === 'B') ? '⚠ Оба канала работают, но плата разведена под A2 + B2.' : '✕ Оба модуля в одном канале — одноканальный режим, память вдвое медленнее.')) : (it.n === 1 ? 'Один модуль ставят в A2.' : 'Четыре модуля — все слоты, частоту часто приходится снижать.')}</div>`;
    }
    if (step === 'cooler' && it) {
      const needPaste = !st.paste;
      extra = `<div class="s3d-ctrl-card"><div class="s3d-ctrl-row"><span>Термопаста на процессоре</span><button type="button" class="s3d-switch ${st.paste ? 'is-on' : ''}" id="s3d-pcb-paste" role="switch" aria-checked="${st.paste}" aria-label="Термопаста"></button></div></div>
        ${needPaste ? '<div class="s3d-bhint">⚠ Сначала нанесите термопасту. Без неё кулер поставить можно, но процессор будет перегреваться.</div>' : ''}
        ${it.kind === 'aio' && c.case ? `<div class="s3d-sec-label"><span>Куда ставить радиатор</span></div><div class="s3d-tray">${['top', 'front'].map((p) => `<button type="button" class="s3d-tray-btn ${st.radPos === p ? 'is-active' : ''}" data-pcb-rad="${p}" ${(c.case.rads[p] || 0) >= it.rad ? '' : 'disabled'}>${p === 'top' ? 'Сверху (выдув)' : 'Спереди (вдув)'}</button>`).join('')}</div>` : ''}`;
    }
    const inst = step === 'storage' ? st.storage.includes(it.id) : st.inst[step] === it.id;
    const ramOk = step !== 'ram' || (st.pick.ramSlots || []).length === 0 || (st.pick.ramSlots || []).length === it.n;
    // Деталь уже стоит — рядом с «Снять» сразу «Далее», чтобы не искать её внизу панели
    const isLast = STEP_IDX[step] === STEPS.length - 1;
    const btn = inst
      ? `<div style="display:flex;gap:.4rem"><button type="button" class="s3d-btn danger" data-pcb-remove="${it.id}">Снять</button>${isLast ? '' : '<button type="button" class="s3d-btn primary" data-pcb-nav="1" style="flex:1">Далее →</button>'}</div>`
      : `<button type="button" class="s3d-btn primary" data-pcb-install style="flex:1" ${ch.ok && ramOk ? '' : 'disabled'}>Установить</button>`;
    return `<div class="s3d-bopts">${list.map((x) => optCard(step, x)).join('')}</div>${extra}
      <div class="s3d-bactions">${btn}${ch.ok && !inst ? '<div class="s3d-bhint">Или нажмите на подсвеченное место на модели.</div>' : ''}</div>`;
  }
  function renderPanel() {
    if (!apiRef || !hostRef) return;
    const body = apiRef.getPanelBody();
    if (!body) return;
    const t = teleVals();
    const idx = STEP_IDX[st.step];
    const S0 = STEPS[idx];
    const credits = Object.values(cur()).filter(Boolean).map((x) => x.model && MODELS[x.model] && !missingModels.has(x.model) ? MODELS[x.model].credit : null).filter(Boolean);
    body.innerHTML = hostRef.trayHtml() + `
      <div class="s3d-telemetry-grid">
        <div class="s3d-tel-box"><span class="s3d-tel-k" id="s3d-pcb-k1">${esc(t.k1)}</span><span class="s3d-tel-v" id="s3d-pcb-v1">${esc(t.v1)}</span></div>
        <div class="s3d-tel-box"><span class="s3d-tel-k" id="s3d-pcb-k2">${esc(t.k2)}</span><span class="s3d-tel-v" id="s3d-pcb-v2">${esc(t.v2)}</span></div>
      </div>
      <div class="s3d-bsteps">${STEPS.map((s, i) => `<button type="button" class="s3d-bstep ${s.id === st.step ? 'is-cur' : ''} ${stepDone(s.id) ? 'is-done' : ''}" data-pcb-step="${s.id}">${i + 1}. ${s.title}</button>`).join('')}</div>
      <div class="s3d-sec-label"><span>Шаг ${idx + 1} из ${STEPS.length} · ${S0.title}</span></div>
      <div class="s3d-bhint">${esc(S0.hint)}</div>
      ${st.msg && st.step !== 'start' ? `<div class="s3d-post-log err">${esc(st.msg)}</div>` : ''}
      ${stepBody(st.step)}
      <div style="display:flex;gap:.4rem">
        <button type="button" class="s3d-btn" data-pcb-nav="-1" ${idx === 0 ? 'disabled' : ''}>← Назад</button>
        <button type="button" class="s3d-btn primary" data-pcb-nav="1" style="flex:1" ${idx === STEPS.length - 1 ? 'disabled' : ''}>Далее →</button>
      </div>
      ${selInfo ? `<div class="s3d-part-card"><span class="s3d-part-tag">${esc(selInfo.category)}</span><h3 class="s3d-part-title">${esc(selInfo.name)}</h3>${selInfo.spec ? `<div class="s3d-part-spec">${esc(selInfo.spec)}</div>` : ''}<p class="s3d-part-desc">${esc(selInfo.desc)}</p></div>` : ''}
      <div style="display:flex;gap:.4rem">
        <button type="button" class="s3d-btn" id="s3d-pcb-auto" style="flex:1">Собрать за меня</button>
        <button type="button" class="s3d-btn" id="s3d-pcb-reset" style="flex:1">Начать заново</button>
      </div>
      ${credits.length ? `<div class="s3d-panel-sub" style="font-size:.68rem">3D-модели (CC BY 4.0): ${esc(credits.join(' · '))}</div>` : ''}`;
    hostRef.bindTray(body);
    const on = (sel, ev, fn) => body.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, () => fn(el)));
    on('[data-pcb-step]', 'click', (el) => goStep(el.getAttribute('data-pcb-step')));
    on('[data-pcb-nav]', 'click', (el) => { const i = clamp(idx + Number(el.getAttribute('data-pcb-nav')), 0, STEPS.length - 1); goStep(STEPS[i].id); });
    on('[data-pcb-pick]', 'click', (el) => { st.pick[st.step] = el.getAttribute('data-pcb-pick'); if (st.step === 'ram') st.pick.ramSlots = null; st.msg = ''; rebuild(true); });
    on('[data-pcb-install]', 'click', () => {
      if (st.step === 'ram' && st.pick.ramSlots) st.ramSlots = st.pick.ramSlots.slice();
      install(st.step);
    });
    on('[data-pcb-remove]', 'click', (el) => removeStep(st.step, el.getAttribute('data-pcb-remove')));
    on('[data-pcb-cable]', 'click', (el) => toggleCable(el.getAttribute('data-pcb-cable')));
    on('[data-pcb-slot]', 'click', (el) => {
      const s = el.getAttribute('data-pcb-slot');
      const R = byId(RAMS, st.pick.ram || st.inst.ram || RAMS[0].id);
      const curSel = (st.inst.ram === R.id ? st.ramSlots : (st.pick.ramSlots || [])).slice();
      const i = curSel.indexOf(s);
      if (i >= 0) curSel.splice(i, 1); else { if (curSel.length >= R.n) curSel.shift(); curSel.push(s); }
      if (st.inst.ram === R.id) { if (curSel.length === R.n) { st.ramSlots = curSel; rebuild(true); return; } st.pick.ramSlots = curSel; st.inst.ram = null; rebuild(true); return; }
      st.pick.ramSlots = curSel;
      renderPanel();
    });
    on('[data-pcb-rad]', 'click', (el) => { st.radPos = el.getAttribute('data-pcb-rad'); pruneCables(); rebuild(true); });
    on('[data-pcb-disp]', 'click', (el) => { const d = el.getAttribute('data-pcb-disp'); st.disp = st.disp === d ? null : d; freshCable = 'disp'; rebuild(true); });
    const q = (id) => document.getElementById(id);
    if (q('s3d-pcb-paste')) q('s3d-pcb-paste').addEventListener('click', () => { st.paste = !st.paste; if (st.paste) fresh = 'paste'; rebuild(true); });
    if (q('s3d-pcb-glass')) q('s3d-pcb-glass').addEventListener('click', () => {
      const c = cur();
      if (!st.glass && c.cooler && c.case && c.cooler.h > c.case.coolerMax) { st.msg = 'Стекло не закрывается: кулер выше допустимого.'; renderPanel(); return; }
      st.glass = !st.glass; fresh = st.glass ? 'glass' : null; rebuild(true);
    });
    if (q('s3d-pcb-power')) q('s3d-pcb-power').addEventListener('click', pressPower);
    if (q('s3d-pcb-f1')) q('s3d-pcb-f1').addEventListener('click', () => { st.f1 = true; st.msg = ''; renderPanel(); });
    if (q('s3d-pcb-stress')) q('s3d-pcb-stress').addEventListener('click', () => { st.stress = !st.stress; renderPanel(); });
    if (q('s3d-pcb-auto')) q('s3d-pcb-auto').addEventListener('click', autoBuild);
    if (q('s3d-pcb-reset')) q('s3d-pcb-reset').addEventListener('click', () => { st = DEF(); selInfo = null; goStep('case'); });
  }
  function onSelectPart(p) {
    if (!p) return;
    if (p.id === 'pcb_target') { install(st.step); return; }
    if (p.id.startsWith('pcb_hot_')) { toggleCable(p.id.slice(8)); return; }
    selInfo = { name: p.name, category: p.category, spec: p.spec, desc: p.desc };
    renderPanel();
  }
  function dispose() {
    scene3 = null;
  }
  window.AMKPcBuilder = { mount, onSelectPart, dispose, render: renderPanel };
})();
