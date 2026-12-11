/**
 * AMK SkillHub — процедурные стенды «Железо ПК» для 3D-студии (вкладка «ПО / Сборка ПК»).
 *   pc_mobo    — материнская плата: сокет и CPU, VRM с отключением фаз, слоты DIMM, PCIe, M.2,
 *                чипсет, CMOS, 24-pin и 8-pin EPS, debug-светодиоды и Q-код POST;
 *   pc_cool    — процессор в разрезе и башенный кулер: кристалл, крышка, термопаста, медное
 *                основание, тепловые трубки, рёбра, вентилятор; температура, буст и троттлинг;
 *   pc_psu     — блок питания в разрезе: фильтр, мост, APFC, конденсатор 400 В, трансформатор,
 *                выпрямитель, выходные дроссели, модульная панель; КПД 80 Plus, пульсации 12 В;
 *   pc_storage — HDD с пластинами и головками, SATA SSD, NVMe и DDR5 рядом: скорость при
 *                последовательном и случайном чтении, троттлинг NVMe, бэд-сектора HDD;
 *   pc_air     — корпус Mid-Tower: вентиляторы на вдув и выдув, пылевой фильтр, потоки воздуха,
 *                давление в корпусе, температуры CPU/GPU и шум.
 * Каждый стенд возвращает ctl с hooks.set/calc/tele/studio, как стенды в studio3d-cold.js.
 * Помощники — window.AMKBenchKit из js/studio3d-elec.js.
 */
(function () {
  'use strict';
  if (!window.AMKMechReal || !window.AMKBenchKit) return;
  const K = window.AMKBenchKit;
  const { hidePost, std, mesh, tube, makeParts, makeFlow, baseCtl, viewAround, procedural, decal, screen, gridBg } = K;
  const PI = Math.PI;
  const BASE = K.BASE;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ───────────── Общие помощники ─────────────
  function mats(T) {
    return {
      pcb: std(T, 0x1a2420, 0.25, 0.55),
      pcbG: std(T, 0x166534, 0.2, 0.55),
      pcbB: std(T, 0x0f1115, 0.25, 0.5),
      gold: std(T, 0xd4a72c, 0.95, 0.25),
      alu: std(T, 0xcfd6de, 0.8, 0.3),
      aluD: std(T, 0x4b5563, 0.8, 0.35),
      copper: std(T, 0xc2703d, 0.95, 0.28),
      nickel: std(T, 0xd9dde2, 0.9, 0.22),
      black: std(T, 0x0d1117, 0.2, 0.55),
      plastic: std(T, 0x1f2937, 0.1, 0.6),
      steel: std(T, 0x9ca3af, 0.85, 0.3),
      white: std(T, 0xe5e7eb, 0.05, 0.45),
      chip: std(T, 0x15171c, 0.35, 0.4),
      ferrite: std(T, 0x3a3d44, 0.3, 0.6),
      grey: std(T, 0x64748b, 0.4, 0.5)
    };
  }
  function live(T, color, emissive, metal, rough, extra) {
    const m = new T.MeshStandardMaterial(Object.assign({ color, emissive, emissiveIntensity: 0, metalness: metal === undefined ? 0.2 : metal, roughness: rough === undefined ? 0.5 : rough }, extra || {}));
    m.userData.live = true;
    return m;
  }
  // Микросхема с маркировкой сверху
  function chip(T, parent, mat, x, y, z, w, d, h, label, sub) {
    parent.add(mesh(T, new T.BoxGeometry(w, h, d), mat, x, y + h / 2, z));
    if (!label) return;
    parent.add(decal(T, w * 0.94, d * 0.94, 256, (c, cw, ch) => {
      c.clearRect(0, 0, cw, ch);
      c.fillStyle = '#d1d5db';
      c.font = `800 ${Math.round(Math.min(ch * 0.34, cw * 0.2))}px system-ui,sans-serif`;
      c.fillText(label, cw * 0.08, ch * (sub ? 0.46 : 0.62));
      if (sub) { c.fillStyle = '#9ca3af'; c.font = `600 ${Math.round(Math.min(ch * 0.22, cw * 0.13))}px system-ui,sans-serif`; c.fillText(sub, cw * 0.08, ch * 0.82); }
    }, x, y + h + 0.0007, z, -PI / 2));
  }
  // Вентилятор: рамка + ротор (крутить rotor.rotation.z), ось — локальная Z
  function fanUnit(T, r, frameMat, bladeMat, ringMat) {
    const g = new T.Group();
    const s = r * 2.12;
    const t = r * 0.42;
    const b = r * 0.12;
    [[0, s / 2 - b / 2, s, b], [0, -s / 2 + b / 2, s, b], [s / 2 - b / 2, 0, b, s], [-s / 2 + b / 2, 0, b, s]].forEach(([x, y, w, h]) => g.add(mesh(T, new T.BoxGeometry(w, h, t), frameMat, x, y, 0)));
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, c]) => g.add(mesh(T, new T.BoxGeometry(r * 0.32, r * 0.32, t), frameMat, a * (s / 2 - r * 0.16), c * (s / 2 - r * 0.16), 0)));
    g.add(new T.Mesh(new T.TorusGeometry(r * 1.02, r * 0.035, 8, 40), ringMat || frameMat));
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + i * PI / 2;
      const sp = mesh(T, new T.BoxGeometry(r * 1.0, r * 0.05, r * 0.05), frameMat, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, -t / 2 + r * 0.03);
      sp.rotation.z = a;
      g.add(sp);
    }
    const rotor = new T.Group();
    const hub = mesh(T, new T.CylinderGeometry(r * 0.34, r * 0.34, t * 0.8, 28), frameMat);
    hub.rotation.x = PI / 2;
    rotor.add(hub);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const p = new T.Group();
      p.rotation.z = i * 2 * PI / n;
      const bl = mesh(T, new T.BoxGeometry(r * 0.64, r * 0.42, r * 0.025), bladeMat, r * 0.64, 0, 0);
      bl.rotation.x = 0.5;
      p.add(bl);
      rotor.add(p);
    }
    g.add(rotor);
    return { group: g, rotor };
  }
  // Пакет рёбер радиатора: n тонких пластин поперёк оси axis
  function fins(T, parent, mat, x, y, z, w, h, d, n, axis) {
    const geo = axis === 'y' ? new T.BoxGeometry(w, 0.003, d) : (axis === 'x' ? new T.BoxGeometry(0.003, h, d) : new T.BoxGeometry(w, h, 0.003));
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0.5 : i / (n - 1);
      const m = new T.Mesh(geo, mat);
      m.position.set(x + (axis === 'x' ? (u - 0.5) * w : 0), y + (axis === 'y' ? (u - 0.5) * h : 0), z + (axis === 'z' ? (u - 0.5) * d : 0));
      parent.add(m);
    }
  }
  // Экран на стойке; для поворота экрана передайте подгруппу с position/rotation
  function standScreen(T, parent, x, y, z, w, h, tilt) {
    const s = screen(T, w, h, Math.round(w * 1000), Math.round(h * 1000));
    s.mesh.position.set(x, y, z);
    s.mesh.rotation.x = tilt || -0.12;
    parent.add(s.mesh);
    const frame = mesh(T, new T.BoxGeometry(w + 0.04, h + 0.04, 0.03), std(T, 0x1f2937, 0.2, 0.5), x, y, z - 0.02);
    frame.rotation.x = tilt || -0.12;
    parent.add(frame);
    parent.add(mesh(T, new T.BoxGeometry(0.04, y - BASE - h / 2, 0.04), std(T, 0x334155, 0.6, 0.4), x, BASE + (y - BASE - h / 2) / 2, z - 0.04));
    return s;
  }
  function plot(c, x0, y0, x1, y1, data, lo, hi, color, width) {
    if (data.length < 2) return;
    c.strokeStyle = color; c.lineWidth = width || 2.6; c.beginPath();
    data.forEach((v, i) => {
      const x = x0 + (x1 - x0) * i / Math.max(1, data.length - 1);
      const y = y1 - (clamp(v, lo, hi) - lo) / (hi - lo) * (y1 - y0);
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    });
    c.stroke();
  }
  const curve = (T, pts, closed) => new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), !!closed, 'catmullrom', 0.4);
  const push = (arr, v, n) => { arr.push(v); if (arr.length > n) arr.shift(); };
  const text = (c, s, x, y, color, font) => { c.fillStyle = color; c.font = font || '700 15px system-ui,sans-serif'; c.fillText(s, x, y); };

  // ───────────── 1. Материнская плата: питание, VRM, POST ─────────────
  const POST = [
    { at: 0, led: 0, codes: ['00', '01', '0d', '15', '19'], name: 'CPU: инициализация процессора' },
    { at: 0.9, led: 1, codes: ['2b', '33', 'b0', 'b7', '4f'], name: 'DRAM: тренировка памяти' },
    { at: 2.7, led: 2, codes: ['92', '99', 'a2'], name: 'VGA: видеовыход' },
    { at: 3.3, led: 3, codes: ['b4', 'a9', 'ad'], name: 'BOOT: поиск загрузчика' },
    { at: 3.9, led: -1, codes: ['A0'], name: 'Загрузка ОС' }
  ];
  const MB_STOP = { noeps: { stage: 0, code: '00', msg: 'Нет питания процессора: не подключён 8-pin EPS' }, noram: { stage: 1, code: '55', msg: 'Память не найдена: модули не вставлены до щелчка' }, cmos: { stage: 3, code: 'b2', msg: 'Батарейка CMOS села: BIOS сброшен, время 01.01.2000 — F1' } };
  function mountMobo(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const M = mats(T);
      const y0 = BASE;
      const yT = y0 + 0.064;

      // Текстолит
      const pcbG = P.g('part_mb_pcb');
      pcbG.add(mesh(T, new T.BoxGeometry(0.9, 0.014, 1.1), M.pcb, 0, yT - 0.007, 0));
      pcbG.add(decal(T, 0.9, 1.1, 512, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.strokeStyle = 'rgba(148,163,184,.16)'; c.lineWidth = 2;
        for (let i = 0; i < 90; i++) {
          const x = (i * 53) % w;
          const y = (i * 97) % h;
          const dx = ((i % 3) - 1) * 60;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + 40); c.lineTo(x + dx, y + 130); c.stroke();
        }
        c.fillStyle = '#cbd5e1';
        [[0.06, 0.04], [0.94, 0.04], [0.06, 0.5], [0.94, 0.5], [0.06, 0.96], [0.94, 0.96], [0.5, 0.04], [0.5, 0.96]].forEach(([u, v]) => { c.beginPath(); c.arc(u * w, v * h, 8, 0, PI * 2); c.fill(); });
        c.fillStyle = 'rgba(226,232,240,.55)'; c.font = '800 22px system-ui'; c.fillText('AMK B650E · ATX', w * 0.56, h * 0.6);
      }, 0, yT + 0.0004, 0, -PI / 2));
      [[-0.4, -0.5], [0.4, -0.5], [-0.4, 0], [0.4, 0], [-0.4, 0.5], [0.4, 0.5], [0, -0.5], [0, 0.5]].forEach(([x, z]) => pcbG.add(mesh(T, new T.CylinderGeometry(0.012, 0.012, yT - 0.014 - y0, 10), M.gold, x, y0 + (yT - 0.014 - y0) / 2, z)));
      const sbMat = live(T, 0x14532d, 0x22c55e);
      pcbG.add(mesh(T, new T.BoxGeometry(0.014, 0.006, 0.01), sbMat, 0.32, yT + 0.003, -0.02));
      P.def({ id: 'part_mb_pcb', name: 'Текстолит материнской платы ATX', cat: 'Плата', spec: '305 × 244 мм · 6–8 слоёв меди · 9 стоек M3', desc: 'Многослойная плата: внутри слои питания и земли, снаружи дорожки сигналов. Ставится только на стойки под отверстиями платы. Лишняя стойка под дорожкой замыкает плату на корпус — ПК не включается. Зелёный светодиод 5VSB горит, когда БП в сети, даже при выключенном ПК.', exp: [0, -0.2, 0] });

      // Сокет AM5 и процессор
      const skX = -0.06;
      const skZ = -0.2;
      const skG = P.g('part_mb_socket');
      skG.add(mesh(T, new T.BoxGeometry(0.2, 0.012, 0.2), M.plastic, skX, yT + 0.006, skZ));
      skG.add(mesh(T, new T.BoxGeometry(0.17, 0.003, 0.17), M.gold, skX, yT + 0.0135, skZ));
      [[0, -0.098, 0.21, 0.012], [0, 0.098, 0.21, 0.012], [-0.098, 0, 0.012, 0.21], [0.098, 0, 0.012, 0.21]].forEach(([dx, dz, w, d]) => skG.add(mesh(T, new T.BoxGeometry(w, 0.008, d), M.steel, skX + dx, yT + 0.024, skZ + dz)));
      const lever = mesh(T, new T.CylinderGeometry(0.004, 0.004, 0.21, 8), M.steel, skX + 0.118, yT + 0.022, skZ);
      lever.rotation.x = PI / 2;
      skG.add(lever);
      P.def({ id: 'part_mb_socket', name: 'Сокет AM5 (LGA 1718)', cat: 'Процессор', spec: '1718 подпружиненных контактов в плате · рамка с рычагом', desc: 'В LGA-сокете контакты-пружинки находятся в плате, а у процессора только площадки. Процессор кладут без усилия по ключу-треугольнику и прижимают рамкой. Погнутые контакты — частая причина «нет памяти в одном канале» или «не стартует».', exp: [0, 0.12, 0] });
      const cpuG = P.g('part_mb_cpu');
      const ihsMat = live(T, 0xd9dde2, 0xff5a1f, 0.9, 0.22);
      cpuG.add(mesh(T, new T.BoxGeometry(0.15, 0.006, 0.15), M.pcbG, skX, yT + 0.019, skZ));
      cpuG.add(mesh(T, new T.BoxGeometry(0.13, 0.014, 0.13), ihsMat, skX, yT + 0.029, skZ));
      cpuG.add(decal(T, 0.11, 0.11, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.fillStyle = '#374151'; c.font = '900 40px system-ui'; c.fillText('RYZEN 7', 26, 92);
        c.font = '700 26px system-ui'; c.fillText('7800X3D', 26, 136); c.fillText('AM5 · 120 W', 26, 172);
        c.beginPath(); c.moveTo(12, 244); c.lineTo(40, 244); c.lineTo(12, 216); c.fill();
      }, skX, yT + 0.0365, skZ, -PI / 2));
      P.def({ id: 'part_mb_cpu', name: 'Процессор AMD Ryzen 7 7800X3D', cat: 'Процессор', spec: '8 ядер / 16 потоков · TDP 120 Вт · DDR5 · PCIe 5.0', desc: 'Металлическая крышка (IHS) прикрывает кристаллы и отдаёт тепло кулеру. Треугольник в углу совмещают с треугольником на сокете. Под нагрузкой крышка на стенде светится — это мощность, которую должен снять кулер.', exp: [0, 0.4, 0] });

      // VRM: дроссели, MOSFET, ШИМ
      const vrG = P.g('part_mb_vrm');
      const chokes = [];
      for (let i = 0; i < 8; i++) chokes.push([-0.3 + i * 0.055, -0.43]);
      for (let i = 0; i < 6; i++) chokes.push([-0.33, -0.34 + i * 0.055]);
      const chokeMats = chokes.map(([x, z]) => {
        const m = live(T, 0x3a3d44, 0xff7a1a, 0.3, 0.6);
        vrG.add(mesh(T, new T.BoxGeometry(0.042, 0.036, 0.042), m, x, yT + 0.018, z));
        const top = z < -0.4;
        vrG.add(mesh(T, new T.BoxGeometry(0.03, 0.006, 0.03), M.chip, top ? x : x + 0.042, yT + 0.003, top ? z + 0.042 : z));
        return m;
      });
      chip(T, vrG, M.chip, -0.22, yT, -0.31, 0.04, 0.04, 0.004, 'PWM', '12+2');
      [[-0.18, -0.34], [-0.12, -0.34], [-0.24, -0.24]].forEach(([x, z]) => vrG.add(mesh(T, new T.CylinderGeometry(0.012, 0.012, 0.03, 16), std(T, 0x1e3a8a, 0.3, 0.4), x, yT + 0.015, z)));
      P.def({ id: 'part_mb_vrm', name: 'VRM: 12+2 фаз — дроссели, MOSFET, ШИМ-контроллер', cat: 'Питание CPU', spec: '12 В → 0,9–1,4 В · до 140 А на ядра · 2 фазы SoC', desc: 'Процессору нужно около 1,2 В и сотни ампер, а БП даёт 12 В. VRM понижает напряжение несколькими фазами по очереди. На малой нагрузке часть фаз отключается — смотрите, как гаснут дроссели. Мощнее CPU — больше фаз и крупнее радиатор.', exp: [0, 0.18, -0.12] });
      const hsG = P.g('part_mb_vrmhs');
      const hsMat = std(T, 0x3f4650, 0.85, 0.35, { emissive: 0xff4400, emissiveIntensity: 0 });
      hsG.add(mesh(T, new T.BoxGeometry(0.46, 0.022, 0.085), hsMat, -0.105, yT + 0.05, -0.43));
      fins(T, hsG, hsMat, -0.105, yT + 0.082, -0.43, 0.44, 0.04, 0.085, 18, 'x');
      hsG.add(mesh(T, new T.BoxGeometry(0.085, 0.022, 0.33), hsMat, -0.33, yT + 0.05, -0.2));
      fins(T, hsG, hsMat, -0.33, yT + 0.082, -0.2, 0.085, 0.04, 0.32, 14, 'z');
      hsG.add(mesh(T, new T.CylinderGeometry(0.008, 0.008, 0.3, 12), M.copper, -0.25, yT + 0.064, -0.43).rotateZ(PI / 2));
      P.def({ id: 'part_mb_vrmhs', name: 'Радиаторы VRM с тепловой трубкой', cat: 'Питание CPU', spec: 'Алюминий · термопрокладки 1,5 мм · медная трубка', desc: 'Прижимаются к MOSFET через термопрокладки. Без потока воздуха от кулера или корпусных вентиляторов VRM греется до 100 °C и снижает частоты процессора. Включите «Рентген», чтобы увидеть дроссели под радиатором.', exp: [0, 0.32, -0.1], shell: true });

      // Задняя панель I/O
      const ioG = P.g('part_mb_io');
      const ioCase = std(T, 0xb6bec8, 0.75, 0.3);
      [['usb', -0.49], ['usb', -0.41], ['hdmi', -0.33], ['lan', -0.25], ['usb', -0.17], ['audio', -0.08]].forEach(([kind, z]) => {
        ioG.add(mesh(T, new T.BoxGeometry(0.06, 0.03, 0.065), ioCase, -0.43, yT + 0.015, z));
        const col = kind === 'usb' ? 0x2563eb : (kind === 'lan' ? 0x111827 : (kind === 'hdmi' ? 0x0f172a : 0x10b981));
        if (kind === 'audio') {
          [0x22c55e, 0xf472b6, 0x60a5fa].forEach((cc, i) => { const j = mesh(T, new T.CylinderGeometry(0.008, 0.008, 0.012, 14), std(T, cc, 0.2, 0.5), -0.464, yT + 0.015, z - 0.02 + i * 0.02); j.rotation.z = PI / 2; ioG.add(j); });
        } else {
          ioG.add(mesh(T, new T.BoxGeometry(0.004, 0.012, 0.045), std(T, col, 0.2, 0.5), -0.462, yT + 0.015, z));
        }
      });
      P.def({ id: 'part_mb_io', name: 'Задняя панель: USB, HDMI, LAN, аудио', cat: 'Разъёмы', spec: 'USB 3.2 / USB-C · HDMI (графика CPU) · 2,5 GbE · звук 7.1', desc: 'Монитор подключают к видеокарте, а не к HDMI платы: иначе картинки не будет, хотя ПК работает. HDMI на плате работает только с процессором со встроенной графикой.', exp: [-0.3, 0, 0] });

      // Слоты DIMM и модули DDR5
      const slG = P.g('part_mb_dimm');
      const slotX = [0.17, 0.205, 0.265, 0.3];
      slotX.forEach((x, i) => {
        slG.add(mesh(T, new T.BoxGeometry(0.02, 0.026, 0.46), i % 2 ? M.black : std(T, 0x52525b, 0.2, 0.5), x, yT + 0.013, -0.27));
        slG.add(mesh(T, new T.BoxGeometry(0.022, 0.03, 0.02), M.white, x, yT + 0.017, -0.51));
        slG.add(mesh(T, new T.BoxGeometry(0.022, 0.03, 0.02), M.white, x, yT + 0.017, -0.03));
      });
      slG.add(decal(T, 0.16, 0.035, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#e2e8f0'; c.font = '800 30px system-ui'; c.fillText('A1  A2   B1  B2', 6, 40); }, 0.235, yT + 0.0005, 0.0, -PI / 2));
      P.def({ id: 'part_mb_dimm', name: 'Слоты памяти DIMM: A1 A2 B1 B2', cat: 'Память', spec: 'DDR5 · два канала · защёлки с обеих сторон', desc: 'Два модуля ставят в A2 и B2 (второй и четвёртый от процессора): так работают оба канала и память разгоняется лучше. Модуль вставляют по ключу до двойного щелчка защёлок — недожатый модуль даёт код 55 и горящий DRAM.', exp: [0.15, 0.05, 0] });
      const ramG = P.g('part_mb_ram');
      const rgbMat = live(T, 0xe2e8f0, 0x8b5cf6, 0.1, 0.3);
      [0.205, 0.3].forEach((x) => {
        ramG.add(mesh(T, new T.BoxGeometry(0.006, 0.11, 0.44), M.pcbG, x, yT + 0.026 + 0.055, -0.27));
        const spr = mesh(T, new T.BoxGeometry(0.016, 0.1, 0.43), std(T, 0x1f2937, 0.7, 0.35), x, yT + 0.026 + 0.055, -0.27);
        ramG.add(spr);
        ramG.add(mesh(T, new T.BoxGeometry(0.018, 0.014, 0.42), rgbMat, x, yT + 0.026 + 0.112, -0.27));
        ramG.add(decal(T, 0.3, 0.05, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#cbd5e1'; c.font = '800 26px system-ui'; c.fillText('DDR5-6000 · 16 GB', 8, 32); }, x + 0.0082, yT + 0.07, -0.27, 0, PI / 2));
      });
      P.def({ id: 'part_mb_ram', name: 'Модули DDR5 2 × 16 ГБ в слотах A2 и B2', cat: 'Память', spec: 'DDR5-6000 CL30 · 1,35 В · встроенный PMIC', desc: 'При первом старте плата долго тренирует память — экран чёрный до минуты, горит DRAM. Это норма. Если модули вынуть, POST остановится на коде 55.', exp: [0, 0.32, 0] });

      // PCIe
      const pcG = P.g('part_mb_pcie');
      pcG.add(mesh(T, new T.BoxGeometry(0.33, 0.026, 0.03), M.steel, -0.2, yT + 0.013, 0.1));
      pcG.add(mesh(T, new T.BoxGeometry(0.31, 0.004, 0.009), M.black, -0.2, yT + 0.027, 0.1));
      pcG.add(mesh(T, new T.BoxGeometry(0.025, 0.03, 0.034), M.black, -0.02, yT + 0.015, 0.1));
      pcG.add(mesh(T, new T.BoxGeometry(0.08, 0.022, 0.022), M.black, -0.3, yT + 0.011, 0.36));
      pcG.add(mesh(T, new T.BoxGeometry(0.33, 0.022, 0.022), M.black, -0.2, yT + 0.011, 0.47));
      P.def({ id: 'part_mb_pcie', name: 'Слоты PCIe 5.0 x16, x1 и x4', cat: 'Расширение', spec: 'x16 от процессора — для видеокарты · металлическое усиление', desc: 'Видеокарту ставят в верхний длинный слот: он подключён к процессору всеми 16 линиями. Нижний длинный часто работает как x4 от чипсета — там карта теряет скорость.', exp: [0, 0.15, 0.15] });

      // M.2 NVMe
      const m2G = P.g('part_mb_m2');
      m2G.add(mesh(T, new T.BoxGeometry(0.29, 0.004, 0.08), M.pcbB, -0.17, yT + 0.01, 0.24));
      m2G.add(mesh(T, new T.BoxGeometry(0.03, 0.012, 0.08), M.black, -0.32, yT + 0.006, 0.24));
      chip(T, m2G, M.chip, -0.26, yT + 0.012, 0.24, 0.05, 0.05, 0.003, 'CTRL', 'PCIe 4.0');
      chip(T, m2G, M.chip, -0.17, yT + 0.012, 0.24, 0.06, 0.055, 0.003, 'NAND', '1 TB');
      chip(T, m2G, M.chip, -0.09, yT + 0.012, 0.24, 0.06, 0.055, 0.003, 'NAND', '1 TB');
      m2G.add(mesh(T, new T.CylinderGeometry(0.008, 0.008, 0.012, 12), M.gold, -0.02, yT + 0.012, 0.24));
      P.def({ id: 'part_mb_m2', name: 'Накопитель NVMe в слоте M.2', cat: 'Накопители', spec: 'M.2 2280 · PCIe 4.0 x4 · до 7000 МБ/с', desc: 'Вставляется под углом 30° и прижимается винтом или защёлкой. Кабели не нужны. Если M.2 делит линии с SATA-портами, часть портов SATA отключится — это написано в инструкции к плате.', exp: [0, 0.22, 0.1] });

      // Чипсет
      const csG = P.g('part_mb_chipset');
      chip(T, csG, M.chip, 0.2, yT, 0.3, 0.08, 0.08, 0.004, 'B650E');
      const csHs = std(T, 0x2b313a, 0.8, 0.35);
      csG.add(mesh(T, new T.BoxGeometry(0.17, 0.024, 0.17), csHs, 0.2, yT + 0.016, 0.3));
      csG.add(decal(T, 0.14, 0.05, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#ef4444'; c.font = '900 40px system-ui'; c.fillText('CHIPSET', 14, 62); }, 0.2, yT + 0.0285, 0.3, -PI / 2));
      P.def({ id: 'part_mb_chipset', name: 'Чипсет B650E под радиатором', cat: 'Плата', spec: 'SATA, USB, сеть, звук, дополнительные PCIe', desc: 'Чипсет обслуживает медленные устройства и соединён с процессором одним каналом PCIe x4. Видеокарта, память и первый M.2 подключены напрямую к процессору.', exp: [0, 0.2, 0.12] });

      // CMOS и BIOS
      const cmG = P.g('part_mb_cmos');
      const battMat = live(T, 0xc0c7d0, 0xff2222, 0.9, 0.25);
      cmG.add(mesh(T, new T.CylinderGeometry(0.042, 0.042, 0.006, 32), M.black, -0.06, yT + 0.003, 0.4));
      cmG.add(mesh(T, new T.CylinderGeometry(0.035, 0.035, 0.008, 32), battMat, -0.06, yT + 0.009, 0.4));
      cmG.add(decal(T, 0.05, 0.03, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#334155'; c.font = '900 26px system-ui'; c.fillText('CR2032', 6, 46); }, -0.06, yT + 0.0136, 0.4, -PI / 2));
      chip(T, cmG, M.chip, 0.06, yT, 0.44, 0.04, 0.03, 0.004, 'BIOS', '32 MB');
      [0, 1, 2].forEach((i) => cmG.add(mesh(T, new T.BoxGeometry(0.004, 0.014, 0.004), M.gold, 0.12 + i * 0.01, yT + 0.007, 0.44)));
      cmG.add(mesh(T, new T.BoxGeometry(0.016, 0.012, 0.008), std(T, 0x1d4ed8, 0.2, 0.5), 0.125, yT + 0.013, 0.44));
      P.def({ id: 'part_mb_cmos', name: 'Батарейка CMOS, микросхема BIOS, перемычка Clear CMOS', cat: 'Плата', spec: 'CR2032 3 В · служит 3–5 лет', desc: 'Батарейка хранит часы и настройки BIOS. Села — после каждого выключения из сети сбрасываются время и настройки, POST просит F1. Перемычкой Clear CMOS сбрасывают неудачный разгон памяти.', exp: [0, 0.2, 0.15] });

      // Разъёмы питания и кабели БП
      const pwG = P.g('part_mb_power');
      pwG.add(mesh(T, new T.BoxGeometry(0.03, 0.032, 0.2), M.white, 0.42, yT + 0.016, -0.17));
      pwG.add(mesh(T, new T.BoxGeometry(0.08, 0.032, 0.035), M.white, -0.36, yT + 0.016, -0.52));
      P.def({ id: 'part_mb_power', name: 'Разъёмы питания: 24-pin ATX и 8-pin EPS', cat: 'Питание', spec: '24-pin: 3,3 / 5 / 12 В и дежурное 5VSB · 8-pin: 12 В для VRM', desc: '24-pin питает саму плату, 8-pin EPS в левом верхнем углу — процессор через VRM. Без 8-pin вентиляторы крутятся, но процессор не стартует: горит CPU, код 00. Не путайте EPS с 8-pin PCIe видеокарты — они разные по ключам.', exp: [0, 0.12, 0] });
      const cbG = P.g('part_mb_cables');
      const psuMat = std(T, 0x1f2937, 0.5, 0.45);
      cbG.add(mesh(T, new T.BoxGeometry(0.24, 0.2, 0.36), psuMat, 0.82, y0 + 0.1, 0.3));
      cbG.add(decal(T, 0.2, 0.09, 256, (c, w, h) => { c.fillStyle = '#eab308'; c.fillRect(0, 0, w, h); c.fillStyle = '#111827'; c.font = '900 34px system-ui'; c.fillText('БП 850 W', 14, 48); c.font = '700 20px system-ui'; c.fillText('80 PLUS GOLD', 14, 86); }, 0.82, y0 + 0.12, 0.4805));
      const wireCols = [0xfacc15, 0x111827, 0xef4444, 0xf97316];
      const atxPts = [[0.7, y0 + 0.16, 0.22], [0.62, y0 + 0.14, 0.0], [0.55, yT + 0.02, -0.17], [0.45, yT + 0.016, -0.17]];
      wireCols.forEach((col, i) => cbG.add(tube(T, atxPts.map(([x, y, z]) => [x, y + (i % 2) * 0.012, z + (i - 1.5) * 0.02]), 0.008, std(T, col, 0.1, 0.6)).mesh));
      cbG.add(mesh(T, new T.BoxGeometry(0.03, 0.036, 0.2), M.black, 0.45, yT + 0.018, -0.17));
      const epsGrp = new T.Group();
      cbG.add(epsGrp);
      const epsPts = [[0.72, y0 + 0.2, 0.15], [0.7, y0 + 0.22, -0.45], [0.3, y0 + 0.18, -0.7], [-0.2, y0 + 0.15, -0.68], [-0.36, yT + 0.06, -0.58], [-0.36, yT + 0.045, -0.53]];
      [0xfacc15, 0x111827].forEach((col, i) => epsGrp.add(tube(T, epsPts.map(([x, y, z]) => [x + (i - 0.5) * 0.02, y, z]), 0.008, std(T, col, 0.1, 0.6)).mesh));
      epsGrp.add(mesh(T, new T.BoxGeometry(0.08, 0.03, 0.035), M.black, -0.36, yT + 0.044, -0.52));
      P.def({ id: 'part_mb_cables', name: 'Блок питания и кабели 24-pin / 8-pin', cat: 'Питание', spec: 'Жёлтый — 12 В, красный — 5 В, оранжевый — 3,3 В, чёрный — земля', desc: 'Светящиеся точки показывают ток. Пока ПК выключен, по 24-pin идёт только дежурное 5VSB. После нажатия кнопки БП включает основные линии, и VRM начинает питать процессор.', exp: [0.35, 0.05, 0.2] });

      // Кнопка, front panel
      const fpG = P.g('part_mb_fp');
      for (let i = 0; i < 10; i++) fpG.add(mesh(T, new T.BoxGeometry(0.004, 0.016, 0.004), M.gold, 0.27 + (i % 5) * 0.01, yT + 0.008, 0.5 + Math.floor(i / 5) * 0.01));
      [0xef4444, 0xf8fafc, 0x22c55e, 0x111827].forEach((col, i) => fpG.add(tube(T, [[0.28 + i * 0.01, yT + 0.018, 0.505], [0.29 + i * 0.01, yT + 0.03, 0.6], [0.32 + i * 0.012, y0 + 0.02, 0.72]], 0.003, std(T, col, 0.1, 0.6)).mesh));
      P.def({ id: 'part_mb_fp', name: 'Разъём передней панели (кнопка, светодиоды)', cat: 'Разъёмы', spec: 'PWR_SW · RESET · HDD_LED ± · PWR_LED ±', desc: 'Кнопка корпуса просто замыкает два контакта PWR_SW. Если перепутали провода, ПК не включается. Проверка: замкните PWR_SW отвёрткой на секунду.', exp: [0.1, 0.1, 0.2] });

      // Debug-светодиоды и Q-код
      const dbG = P.g('part_mb_debug');
      const ledCols = [0xef4444, 0xfacc15, 0xf8fafc, 0x22c55e];
      const ledMats = ledCols.map((col, i) => {
        const m = live(T, 0x1f2937, col, 0.1, 0.4);
        dbG.add(mesh(T, new T.BoxGeometry(0.014, 0.006, 0.01), m, 0.4, yT + 0.003, 0.06 + i * 0.035));
        return m;
      });
      dbG.add(decal(T, 0.06, 0.15, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#e2e8f0'; c.font = '800 22px system-ui'; ['CPU', 'DRAM', 'VGA', 'BOOT'].forEach((s, i) => c.fillText(s, 8, 20 + i * h * 0.235)); }, 0.36, yT + 0.0005, 0.12, -PI / 2));
      dbG.add(mesh(T, new T.BoxGeometry(0.1, 0.008, 0.06), M.black, 0.36, yT + 0.004, 0.27));
      const qs = screen(T, 0.085, 0.048, 180, 100);
      qs.mesh.rotation.x = -PI / 2;
      qs.mesh.position.set(0.36, yT + 0.0085, 0.27);
      dbG.add(qs.mesh);
      P.def({ id: 'part_mb_debug', name: 'Debug-светодиоды и индикатор Q-код', cat: 'Диагностика', spec: 'CPU · DRAM · VGA · BOOT · двузначный код POST', desc: 'POST идёт по этапам, и плата зажигает светодиод текущего этапа. Если загрузка остановилась, горящий светодиод и код показывают, что искать: CPU — питание и процессор, DRAM — память, VGA — видеокарта, BOOT — накопитель.', exp: [0.15, 0.1, 0.1] });

      // Экран стенда
      const scG = P.g('part_mb_screen');
      const scr = standScreen(T, scG, 0, y0 + 0.66, -0.86, 0.64, 0.38, -0.08);
      P.def({ id: 'part_mb_screen', name: 'Экран: этапы POST и нагрузка VRM', cat: 'Диагностика', spec: 'Этап · код · Vcore · ток · фазы · температура', desc: 'Слева этапы POST, справа фазы VRM. Ползунок нагрузки меняет мощность процессора, а с ней ток и число работающих фаз.', exp: [0, 0.2, -0.2] });

      P.register();
      const flow = makeFlow(T, root, {
        atx: { curve: curve(T, atxPts.map(([x, y, z]) => [x, y + 0.02, z])), color: 0xfde047, size: 0.009, density: 8 },
        eps: { curve: curve(T, epsPts.map(([x, y, z]) => [x, y + 0.016, z])), color: 0xfde047, size: 0.009, density: 6 },
        v1: { curve: curve(T, [[-0.36, yT + 0.07, -0.5], [-0.28, yT + 0.11, -0.43], [0.1, yT + 0.11, -0.43], [0.0, yT + 0.07, -0.3], [skX, yT + 0.05, skZ]]), color: 0xfb923c, size: 0.009, density: 9 },
        v2: { curve: curve(T, [[-0.36, yT + 0.07, -0.5], [-0.33, yT + 0.11, -0.36], [-0.33, yT + 0.11, -0.06], [-0.18, yT + 0.07, -0.16], [skX, yT + 0.05, skZ]]), color: 0xfb923c, size: 0.009, density: 9 }
      });

      const ctl = baseCtl(cfg.credit, null);
      const st = { on: true, load: 0.3, fault: 'none', pt: 0, t: 0, vrmT: 30, hist: [] };
      const calc = { code: '--', stage: 'выключен', stageIdx: -1, led: -1, booted: false, stuck: false, msg: '', vcore: 0, amps: 0, watts: 0, phases: 0 };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      ctl.hooks.set = (o) => {
        const was = st.on + '|' + st.fault;
        Object.assign(st, o);
        if (was !== st.on + '|' + st.fault) st.pt = 0;
      };
      ctl.hooks.studio = (f, on) => { st.load = f; if (on !== st.on) ctl.hooks.set({ on }); };
      ctl.hooks.tele = () => ({
        k1: 'POST-код · этап',
        v1: st.on ? `${calc.code} · ${calc.stuck ? 'стоп' : (calc.booted ? 'ОС' : POST[Math.max(0, calc.stageIdx)].name.split(':')[0])}` : 'выкл · горит 5VSB',
        k2: 'VRM: Vcore · ток · t°',
        v2: calc.watts > 0 ? `${calc.vcore.toFixed(2)} В · ${Math.round(calc.amps)} А · ${Math.round(st.vrmT)} °C` : '—'
      });
      let lastCode = '';
      let acc = 1;
      let sample = 0;
      const drawQ = (code) => {
        const c = qs.c;
        c.fillStyle = '#120505'; c.fillRect(0, 0, 180, 100);
        c.fillStyle = code === '  ' ? '#3b0d0d' : '#ff3b30';
        c.font = '900 78px ui-monospace,Consolas,monospace';
        c.fillText(code.toUpperCase(), 22, 80);
        qs.tex.needsUpdate = true;
      };
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        if (st.on) st.pt += dt * k;
        let stage = -1;
        let code = '  ';
        let stuck = false;
        let msg = 'ПК выключен. БП в сети: дежурные 5 В (5VSB) питают кнопку включения.';
        const stop = MB_STOP[st.fault];
        if (st.on) {
          POST.forEach((S, i) => { if (st.pt >= S.at) stage = i; });
          if (stop && stage >= stop.stage) {
            stage = stop.stage;
            if (st.pt >= POST[stage].at + 0.5) { stuck = true; code = stop.code; msg = stop.msg; }
          }
          if (!stuck) {
            const S = POST[stage];
            const nx = POST[stage + 1];
            const dur = nx ? nx.at - S.at : 1;
            code = S.codes[Math.min(S.codes.length - 1, Math.floor((st.pt - S.at) / dur * S.codes.length))];
            msg = stage === POST.length - 1 ? 'POST пройден — загрузка Windows' : 'POST: ' + S.name;
          }
        }
        const booted = st.on && !stuck && stage === POST.length - 1;
        const cpuOn = st.on && st.fault !== 'noeps';
        const watts = !cpuOn ? 0 : (booted ? 22 + st.load * 140 : 38);
        const vcore = !cpuOn ? 0 : (booted ? 1.05 + 0.22 * st.load : 1.1);
        const amps = vcore ? watts / vcore : 0;
        const phases = cpuOn ? clamp(Math.ceil(amps / 11), 2, 12) : 0;
        Object.assign(calc, { code, stage: msg, stageIdx: stage, led: stage >= 0 && stage < 4 ? POST[stage].led : -1, booted, stuck, msg, vcore, amps, watts, phases });
        st.vrmT += ((28 + (cpuOn ? 6 + watts * 0.3 : 0)) - st.vrmT) * Math.min(1, dt * 0.5);
        // Свечение
        sbMat.emissiveIntensity = 1.3;
        chokeMats.forEach((m, i) => {
          if (i >= 12) { m.emissiveIntensity = cpuOn ? 0.3 : 0; return; }
          m.emissiveIntensity = i < phases ? 0.25 + clamp(amps / phases / 12, 0, 1) * 0.7 : 0;
        });
        hsMat.emissiveIntensity = clamp((st.vrmT - 55) / 30, 0, 1) * 0.5;
        ihsMat.emissiveIntensity = clamp((watts - 50) / 110, 0, 1) * 0.45;
        const blink = Math.sin(st.t * 7) > 0;
        ledMats.forEach((m, i) => { m.emissiveIntensity = i === calc.led && (!stuck || st.fault !== 'cmos' || blink) ? 2.2 : 0; });
        battMat.emissiveIntensity = st.fault === 'cmos' ? 0.3 + 0.3 * Math.sin(st.t * 5) : 0;
        if (booted) { rgbMat.emissive.setHSL((st.t * 0.08) % 1, 1, 0.55); rgbMat.emissiveIntensity = 1.1; } else rgbMat.emissiveIntensity = 0;
        ramG.visible = st.fault !== 'noram';
        epsGrp.visible = st.fault !== 'noeps';
        flow.set('atx', true, st.on ? 1.1 : 0.25);
        flow.set('eps', cpuOn, 0.5 + amps / 70);
        flow.set('v1', cpuOn, 0.5 + amps / 60);
        flow.set('v2', cpuOn, 0.5 + amps / 60);
        flow.update(dt, k || 0.3);
        if (code !== lastCode) { lastCode = code; drawQ(code); }
        sample += dt;
        if (sample > 0.1) { sample = 0; push(st.hist, watts, 120); }
        acc += dt;
        if (acc < 1 / 10) return;
        acc = 0;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        gridBg(c, w, h, 'POST и питание процессора', st.on ? 'код ' + code.toUpperCase() : 'выкл', stuck);
        POST.forEach((S, i) => {
          const done = st.on && (i < stage || booted);
          const cur = st.on && i === stage && !booted;
          const col = stuck && cur ? '#f87171' : (done ? '#4ade80' : (cur ? '#fde047' : '#475569'));
          text(c, (stuck && cur ? '✕ ' : (done ? '✓ ' : (cur ? '▶ ' : '· '))) + S.name, 12, 62 + i * 27, col, '700 15px system-ui,sans-serif');
        });
        const msgCol = stuck ? '#f87171' : (booted ? '#4ade80' : '#cbd5e1');
        text(c, msg.length > 56 ? msg.slice(0, 56) + '…' : msg, 12, h - 14, msgCol, '700 14px system-ui,sans-serif');
        // Фазы VRM
        const bx0 = w * 0.56;
        text(c, `Фазы VRM: ${phases}/12`, bx0, 58, '#fdba74', '800 15px system-ui,sans-serif');
        for (let i = 0; i < 12; i++) {
          const on = i < phases;
          const hh = on ? 14 + clamp(amps / phases / 12, 0, 1) * 60 : 6;
          c.fillStyle = on ? '#fb923c' : '#1e293b';
          c.fillRect(bx0 + i * 20, 150 - hh, 14, hh);
        }
        text(c, `${vcore.toFixed(2)} В · ${Math.round(amps)} А · ${Math.round(watts)} Вт · ${Math.round(st.vrmT)} °C`, bx0, 176, '#e2e8f0', '700 14px system-ui,sans-serif');
        plot(c, bx0, 190, w - 10, h - 34, st.hist, 0, 170, '#facc15', 2);
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05, 0);
      ctl.view = viewAround(T, root, ['part_mb_pcb', 'part_mb_screen'], [0.05, 1.05, 1.15]);
      return ctl;
    });
  }

  // ───────────── 2. Процессор и кулер: термопаста, тепловые трубки, троттлинг ─────────────
  const R_PASTE = { none: 0.03, nopaste: 0.38, film: 0.6, fanstop: 0.03 };
  function mountCooling(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const M = mats(T);
      const y0 = BASE;
      const bx = -0.05;
      const yb = y0 + 0.06;

      // Плата, сокет, память
      const bdG = P.g('part_cl_board');
      bdG.add(mesh(T, new T.BoxGeometry(0.86, 0.014, 0.7), M.pcb, 0, yb - 0.007, 0));
      bdG.add(mesh(T, new T.BoxGeometry(0.2, 0.012, 0.2), M.plastic, bx, yb + 0.006, 0));
      for (let i = 0; i < 6; i++) bdG.add(mesh(T, new T.BoxGeometry(0.04, 0.034, 0.04), M.ferrite, bx - 0.14 + i * 0.055, yb + 0.017, -0.26));
      bdG.add(mesh(T, new T.BoxGeometry(0.34, 0.05, 0.07), std(T, 0x3f4650, 0.85, 0.35), bx - 0.0, yb + 0.06, -0.27));
      [0.3, 0.34].forEach((x) => {
        bdG.add(mesh(T, new T.BoxGeometry(0.02, 0.024, 0.5), M.black, x, yb + 0.012, 0));
        bdG.add(mesh(T, new T.BoxGeometry(0.016, 0.11, 0.46), std(T, 0x1f2937, 0.7, 0.35), x, yb + 0.08, 0));
      });
      P.def({ id: 'part_cl_board', name: 'Плата с сокетом, VRM и памятью', cat: 'Плата', spec: 'Кулер крепится через бэкплейт под платой', desc: 'Высокий башенный кулер может упереться в радиаторы памяти или VRM. Проверяют высоту памяти в характеристиках кулера и высоту кулера по ширине корпуса.', exp: [0, -0.15, 0] });

      // Процессор в разрезе слоями
      const cpG = P.g('part_cl_cpu');
      const dieMat = live(T, 0x1e293b, 0xff3300, 0.3, 0.4);
      const ihsMat = live(T, 0xd9dde2, 0xff5a1f, 0.9, 0.22);
      cpG.add(mesh(T, new T.BoxGeometry(0.15, 0.008, 0.15), M.pcbG, bx, yb + 0.016, 0));
      cpG.add(mesh(T, new T.BoxGeometry(0.05, 0.006, 0.07), dieMat, bx - 0.025, yb + 0.023, 0));
      cpG.add(mesh(T, new T.BoxGeometry(0.03, 0.006, 0.05), dieMat, bx + 0.03, yb + 0.023, 0));
      cpG.add(mesh(T, new T.BoxGeometry(0.13, 0.003, 0.13), M.nickel, bx, yb + 0.0275, 0));
      cpG.add(mesh(T, new T.BoxGeometry(0.13, 0.012, 0.13), ihsMat, bx, yb + 0.035, 0));
      P.def({ id: 'part_cl_cpu', name: 'Процессор: подложка, кристаллы, припой, крышка', cat: 'Процессор', spec: 'Tj max 89–95 °C · PPT до 162 Вт', desc: 'Тепло рождается в маленьких кристаллах и через припой уходит в никелированную крышку. Дальше путь тепла: крышка → термопаста → основание кулера → тепловые трубки → рёбра → воздух. Каждый слой добавляет сопротивление.', exp: [0, 0.1, 0.35] });
      const yc = yb + 0.041;
      const paG = P.g('part_cl_paste');
      const paste = mesh(T, new T.CylinderGeometry(0.055, 0.055, 0.003, 32), std(T, 0x9ca3af, 0.3, 0.7), bx, yc + 0.0015, 0);
      paG.add(paste);
      P.def({ id: 'part_cl_paste', name: 'Термопаста', cat: 'Теплопередача', spec: '5–12 Вт/(м·К) · слой 0,05 мм', desc: 'Заполняет микронеровности между крышкой и основанием, где иначе был бы воздух. Нужна капля с горошину — излишек не помогает. Без пасты процессор под нагрузкой быстро упирается в 95 °C и сбрасывает частоту.', exp: [0, 0.22, 0.3] });
      const fmG = P.g('part_cl_film');
      fmG.add(decal(T, 0.15, 0.13, 256, (c, w, h) => {
        c.fillStyle = 'rgba(56,189,248,.55)'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#0c4a6e'; c.font = '900 26px system-ui'; c.fillText('СНИМИТЕ', 30, 90); c.fillText('ПЛЁНКУ!', 34, 130);
      }, bx, yc + 0.0045, 0, -PI / 2));
      P.def({ id: 'part_cl_film', name: 'Защитная плёнка на основании кулера', cat: 'Теплопередача', spec: 'Неисправность «Плёнка»', desc: 'Новые кулеры продаются с плёнкой на подошве. Забыли снять — между пастой и медью пластик, который почти не проводит тепло. Процессор перегревается уже через минуту нагрузки.', exp: [0, 0.3, 0.3] });

      // Основание кулера и тепловые трубки
      const yB = yc + 0.006;
      const baG = P.g('part_cl_base');
      baG.add(mesh(T, new T.BoxGeometry(0.15, 0.022, 0.13), M.copper, bx, yB + 0.011, 0));
      baG.add(mesh(T, new T.BoxGeometry(0.15, 0.02, 0.15), M.nickel, bx, yB + 0.032, 0));
      baG.add(mesh(T, new T.BoxGeometry(0.34, 0.008, 0.03), M.steel, bx, yB + 0.046, 0));
      [-1, 1].forEach((a) => {
        baG.add(mesh(T, new T.CylinderGeometry(0.01, 0.01, 0.03, 12), M.steel, bx + a * 0.16, yB + 0.035, 0));
        const spring = new T.Mesh(new T.TorusGeometry(0.009, 0.0025, 6, 16), M.steel);
        spring.rotation.x = PI / 2;
        spring.position.set(bx + a * 0.16, yB + 0.055, 0);
        baG.add(spring);
      });
      P.def({ id: 'part_cl_base', name: 'Медное основание и прижимная планка', cat: 'Кулер', spec: 'Медь · прижим винтами крест-накрест', desc: 'Основание собирает тепло с крышки и передаёт трубкам. Винты затягивают по очереди крест-накрест до упора, иначе прижим будет неравномерным и одна сторона процессора будет горячее.', exp: [0, 0.4, 0.25] });
      const yS0 = yB + 0.13;
      const yS1 = yB + 0.72;
      const hpG = P.g('part_cl_pipes');
      const pipeMat = live(T, 0xc2703d, 0xff5a1f, 0.95, 0.28);
      const pipeHalves = [];
      [-0.09, -0.03, 0.03, 0.09].forEach((z, i) => {
        const L = 0.028 + 0.014 * (i % 2);
        const pts = [[bx - L, yS1 - 0.01, z], [bx - L, yB + 0.08, z], [bx - L * 0.6, yB + 0.02, z], [bx + L * 0.6, yB + 0.02, z], [bx + L, yB + 0.08, z], [bx + L, yS1 - 0.01, z]];
        hpG.add(tube(T, pts, 0.0085, pipeMat).mesh);
        pipeHalves.push(curve(T, [[bx, yB + 0.02, z], [bx - L * 0.7, yB + 0.025, z], [bx - L, yB + 0.08, z], [bx - L, yS1 - 0.02, z]]));
        pipeHalves.push(curve(T, [[bx, yB + 0.02, z], [bx + L * 0.7, yB + 0.025, z], [bx + L, yB + 0.08, z], [bx + L, yS1 - 0.02, z]]));
      });
      P.def({ id: 'part_cl_pipes', name: 'Тепловые трубки (4 × 6 мм)', cat: 'Кулер', spec: 'Медь · внутри вода при низком давлении и пористый фитиль', desc: 'Внизу вода кипит уже при 30–40 °C, пар мгновенно летит вверх, отдаёт тепло рёбрам и конденсируется. Жидкость по фитилю возвращается вниз. Трубка проводит тепло в десятки раз лучше сплошной меди.', exp: [0, 0.35, -0.3] });
      const fnG = P.g('part_cl_fins');
      const finMat = std(T, 0xcfd6de, 0.8, 0.3, { emissive: 0xff4400, emissiveIntensity: 0 });
      fins(T, fnG, finMat, bx, (yS0 + yS1) / 2, 0, 0.13, yS1 - yS0, 0.3, 46, 'y');
      fnG.add(mesh(T, new T.BoxGeometry(0.136, 0.014, 0.306), std(T, 0x111827, 0.4, 0.4), bx, yS1 + 0.008, 0));
      fnG.add(decal(T, 0.12, 0.05, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#e2e8f0'; c.font = '900 40px system-ui'; c.fillText('TOWER 120', 12, 70); }, bx, yS1 + 0.0155, 0, -PI / 2));
      P.def({ id: 'part_cl_fins', name: 'Рёбра радиатора (46 пластин)', cat: 'Кулер', spec: 'Алюминий 0,4 мм · шаг 2 мм', desc: 'Рёбра отдают тепло воздуху. Чем больше площадь и поток воздуха, тем холоднее процессор. Пыль между рёбрами работает как одеяло. Включите «Рентген», чтобы увидеть трубки внутри.', exp: [0, 0.45, 0], shell: true });
      const faG = P.g('part_cl_fan');
      const fan = fanUnit(T, 0.15, std(T, 0x111827, 0.2, 0.5), std(T, 0x6b4f3a, 0.1, 0.6), std(T, 0x334155, 0.3, 0.5));
      fan.group.position.set(bx - 0.065 - 0.035, (yS0 + yS1) / 2, 0);
      fan.group.rotation.y = PI / 2;
      faG.add(fan.group);
      faG.add(tube(T, [[bx - 0.1, (yS0 + yS1) / 2 - 0.16, 0.12], [bx - 0.16, yb + 0.1, 0.2], [bx - 0.25, yb + 0.01, 0.25]], 0.004, M.black).mesh);
      P.def({ id: 'part_cl_fan', name: 'Вентилятор 120 мм PWM', cat: 'Кулер', spec: '500–1800 об/мин · 4-pin CPU_FAN', desc: 'Подключается к разъёму CPU_FAN. Плата меняет обороты по температуре процессора. Если вентилятор не подключён, BIOS пишет «CPU Fan Error» и кулер работает пассивно — этого хватает только без нагрузки.', exp: [-0.35, 0, 0] });

      // Экран
      const scG = P.g('part_cl_screen');
      const sub = new T.Group();
      sub.position.set(0.58, 0, -0.5);
      sub.rotation.y = -0.55;
      scG.add(sub);
      const scr = standScreen(T, sub, 0, y0 + 0.6, 0, 0.56, 0.36, -0.08);
      P.def({ id: 'part_cl_screen', name: 'Экран: температура, частота, мощность', cat: 'Диагностика', spec: 'Как HWiNFO: Tctl, частота ядер, PPT, обороты', desc: 'Красная линия — температура, голубая — частота. Когда температура упирается в предел, частота падает: это троттлинг. Процессор не сгорит, но работает медленнее.', exp: [0.2, 0.1, -0.2] });

      P.register();
      const nets = {};
      pipeHalves.forEach((c, i) => { nets['h' + i] = { curve: c, color: 0xfb923c, size: 0.006, density: 14 }; });
      const aY = [yS0 + 0.1, (yS0 + yS1) / 2, yS1 - 0.1];
      const aZ = [-0.08, 0.08];
      aY.forEach((y, i) => aZ.forEach((z, j) => {
        nets[`i${i}${j}`] = { curve: curve(T, [[bx - 0.55, y, z], [bx - 0.35, y, z], [bx - 0.12, y, z]]), color: 0x7dd3fc, size: 0.007, density: 6 };
        nets[`o${i}${j}`] = { curve: curve(T, [[bx + 0.07, y, z], [bx + 0.3, y + 0.02, z], [bx + 0.55, y + 0.05, z]]), color: 0xfdba74, size: 0.007, density: 6 };
      }));
      const flow = makeFlow(T, root, nets);

      const ctl = baseCtl(cfg.credit, null);
      const st = { on: true, load: 0.6, fault: 'none', t: 0, temp: 30, clock: 0, rpm: 0, power: 0, hT: [], hC: [] };
      const calc = { temp: 30, clock: 0, power: 0, rpm: 0, throttle: false, status: '' };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      ctl.hooks.set = (o) => Object.assign(st, o);
      ctl.hooks.studio = (f, on) => { st.load = f; st.on = on; };
      ctl.hooks.tele = () => ({ k1: 'CPU: температура · частота', v1: st.on ? `${Math.round(st.temp)} °C · ${st.clock.toFixed(2)} ГГц${calc.throttle ? ' ⚠' : ''}` : `${Math.round(st.temp)} °C · выкл`, k2: 'Мощность · вентилятор', v2: `${Math.round(st.power)} Вт · ${Math.round(st.rpm)} об/мин` });
      let acc = 1;
      let sample = 0;
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        const fanOk = st.fault !== 'fanstop';
        const rpmT = !st.on || !fanOk ? 0 : clamp(500 + (st.temp - 40) * (1300 / 40), 500, 1800);
        st.rpm += (rpmT - st.rpm) * Math.min(1, dt * 1.5);
        let clockT = 0;
        if (st.on) {
          const boost = 3.6 + st.load * 1.4;
          clockT = st.temp < 85 ? boost : lerp(boost, 1.4, clamp((st.temp - 85) / 10, 0, 1));
        }
        st.clock += (clockT - st.clock) * Math.min(1, dt * 3);
        const demand = st.on ? 18 + st.load * 150 : 0;
        st.power = st.on ? demand * Math.pow(clamp(st.clock / Math.max(0.1, 3.6 + st.load * 1.4), 0, 1), 2.4) : 0;
        const rCool = 0.09 + (fanOk ? 0.14 * (1 - st.rpm / 1800) : 0.55);
        const tSs = 25 + st.power * (0.17 + R_PASTE[st.fault] + rCool);
        st.temp += (tSs - st.temp) * Math.min(1, dt * 0.7);
        calc.throttle = st.on && st.temp > 86 && st.clock < 3.6 + st.load * 1.4 - 0.1;
        Object.assign(calc, { temp: st.temp, clock: st.clock, power: st.power, rpm: st.rpm, status: !st.on ? 'выключен' : (calc.throttle ? 'троттлинг: частота снижена' : (st.load > 0.7 ? 'полная нагрузка, буст' : 'норма')) });
        // Анимация
        fan.rotor.rotation.z -= dt * st.rpm / 60 * 2 * PI * 0.15 * (k || 0.3);
        const heat = clamp((st.temp - 35) / 60, 0, 1);
        dieMat.emissiveIntensity = st.on ? 0.2 + heat * 1.2 : 0;
        ihsMat.emissiveIntensity = heat * 0.6;
        pipeMat.emissiveIntensity = heat * 0.45 * (R_PASTE[st.fault] > 0.1 ? 0.4 : 1);
        finMat.emissiveIntensity = heat * 0.18 * (R_PASTE[st.fault] > 0.1 ? 0.3 : 1);
        paste.visible = st.fault !== 'nopaste';
        fmG.visible = st.fault === 'film';
        const heatFlow = st.power / 160 * (R_PASTE[st.fault] > 0.1 ? 0.35 : 1);
        pipeHalves.forEach((c, i) => flow.set('h' + i, st.on && heatFlow > 0.03, 0.4 + heatFlow * 1.6));
        aY.forEach((y, i) => aZ.forEach((z, j) => {
          const air = st.rpm / 1800;
          flow.set(`i${i}${j}`, air > 0.05, 0.4 + air * 1.6);
          flow.set(`o${i}${j}`, air > 0.05, 0.4 + air * 1.6);
        }));
        flow.update(dt, k || 0.3);
        sample += dt;
        if (sample > 0.1) { sample = 0; push(st.hT, st.temp, 150); push(st.hC, st.clock, 150); }
        acc += dt;
        if (acc < 1 / 10) return;
        acc = 0;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        gridBg(c, w, h, 'Tctl, °C  и  частота, ГГц', calc.throttle ? 'ТРОТТЛИНГ' : `${Math.round(st.temp)} °C`, calc.throttle);
        const yLim = h - 40 - (95 / 110) * (h - 80);
        c.strokeStyle = 'rgba(248,113,113,.6)'; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(0, yLim); c.lineTo(w, yLim); c.stroke(); c.setLineDash([]);
        text(c, 'предел 95 °C', w - 110, yLim - 6, '#f87171', '700 13px system-ui,sans-serif');
        plot(c, 6, 40, w - 6, h - 40, st.hT, 0, 110, '#f87171');
        plot(c, 6, 40, w - 6, h - 40, st.hC, 0, 6, '#38bdf8');
        text(c, `${st.clock.toFixed(2)} ГГц · ${Math.round(st.power)} Вт · вентилятор ${Math.round(st.rpm)} об/мин`, 10, h - 14, '#e2e8f0', '700 14px system-ui,sans-serif');
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05, 0);
      ctl.view = viewAround(T, root, ['part_cl_board', 'part_cl_fins', 'part_cl_fan'], [0.55, 0.45, 1.3]);
      return ctl;
    });
  }

  // ───────────── 3. Блок питания в разрезе ─────────────
  const EFF = [[0, 0.6], [0.02, 0.7], [0.1, 0.88], [0.2, 0.915], [0.5, 0.93], [1.0, 0.905], [1.15, 0.89]];
  function effAt(x) {
    for (let i = 1; i < EFF.length; i++) if (x <= EFF[i][0]) return lerp(EFF[i - 1][1], EFF[i][1], (x - EFF[i - 1][0]) / (EFF[i][0] - EFF[i - 1][0]));
    return EFF[EFF.length - 1][1];
  }
  function mountPsu(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const M = mats(T);
      const y0 = BASE;
      const yP = y0 + 0.052;

      // Корпус (для рентгена)
      const csG = P.g('part_ps_case');
      const caseMat = std(T, 0x1c2027, 0.7, 0.4);
      csG.add(mesh(T, new T.BoxGeometry(0.7, 0.012, 0.62), caseMat, 0, y0 + 0.374, 0));
      csG.add(mesh(T, new T.BoxGeometry(0.7, 0.36, 0.012), caseMat, 0, y0 + 0.2, 0.31));
      csG.add(mesh(T, new T.BoxGeometry(0.7, 0.36, 0.012), caseMat, 0, y0 + 0.2, -0.31));
      csG.add(mesh(T, new T.BoxGeometry(0.012, 0.36, 0.62), caseMat, -0.35, y0 + 0.2, 0));
      [0.06, 0.12, 0.18].forEach((r) => { const g = new T.Mesh(new T.TorusGeometry(r, 0.005, 6, 40), caseMat); g.rotation.x = PI / 2; g.position.set(0, y0 + 0.383, 0); csG.add(g); });
      csG.add(decal(T, 0.3, 0.2, 256, (c, w, h) => { c.fillStyle = '#eab308'; c.fillRect(0, 0, w, h); c.fillStyle = '#111827'; c.font = '900 30px system-ui'; c.fillText('850 W GOLD', 14, 44); c.font = '700 16px system-ui'; ['+12V  70.8A', '+5V   20A', '+3.3V 20A', '5VSB  3A', 'AC 200–240V 6A'].forEach((s, i) => c.fillText(s, 14, 78 + i * 22)); }, 0, y0 + 0.2, 0.3165));
      P.def({ id: 'part_ps_case', name: 'Корпус БП (крышка с решёткой)', cat: 'Корпус', spec: 'Сталь · наклейка с токами по линиям', desc: 'Главное на наклейке — ток по линии +12 В: почти всю мощность берут процессор и видеокарта именно с неё. БП не вскрывают даже выключенным: конденсатор внутри держит опасное напряжение. Смотрите внутрь через «Рентген».', exp: [0, 0.55, 0], shell: true });
      const faG = P.g('part_ps_fan');
      const fan = fanUnit(T, 0.17, std(T, 0x111827, 0.2, 0.5), std(T, 0x1f2937, 0.1, 0.6));
      fan.group.position.set(0, y0 + 0.33, 0);
      fan.group.rotation.x = PI / 2;
      faG.add(fan.group);
      P.def({ id: 'part_ps_fan', name: 'Вентилятор 135 мм (гибридный режим)', cat: 'Охлаждение', spec: 'Стоит до ~40 % нагрузки · FDB-подшипник', desc: 'В тихом режиме вентилятор не крутится, пока БП почти не греется. Это норма, а не поломка. Если вентилятор не запускается и под нагрузкой, БП перегреется и отключится по защите OTP.', exp: [0, 0.85, 0] });

      // Плата и первичная часть
      const pbG = P.g('part_ps_pcb');
      pbG.add(mesh(T, new T.BoxGeometry(0.66, 0.012, 0.58), M.pcbG, 0, yP - 0.006, 0));
      pbG.add(mesh(T, new T.BoxGeometry(0.7, 0.01, 0.62), std(T, 0x1c2027, 0.7, 0.4), 0, y0 + 0.025, 0));
      P.def({ id: 'part_ps_pcb', name: 'Основная плата и дно корпуса', cat: 'Корпус', spec: 'Слева сеть 230 В (опасно), справа низковольтные выходы', desc: 'Плата разделена прорезью и изоляцией на первичную (сетевую) и вторичную (низковольтную) стороны. Связь между ними только через трансформатор и оптрон обратной связи.', exp: [0, -0.15, 0] });
      const inG = P.g('part_ps_inlet');
      inG.add(mesh(T, new T.BoxGeometry(0.04, 0.07, 0.1), M.black, -0.37, y0 + 0.12, 0.16));
      [-0.025, 0, 0.025].forEach((dz, i) => { const p = mesh(T, new T.BoxGeometry(0.02, 0.012, 0.004), M.nickel, -0.395, y0 + 0.12 + (i === 1 ? 0.018 : -0.008), 0.16 + dz); inG.add(p); });
      inG.add(mesh(T, new T.BoxGeometry(0.03, 0.05, 0.035), std(T, 0x111827, 0.2, 0.5), -0.37, y0 + 0.12, 0.02));
      const rock = mesh(T, new T.BoxGeometry(0.012, 0.04, 0.026), std(T, 0xdc2626, 0.2, 0.5), -0.388, y0 + 0.12, 0.02);
      inG.add(rock);
      const cmc = new T.Mesh(new T.TorusGeometry(0.026, 0.011, 10, 24), M.copper);
      cmc.position.set(-0.27, yP + 0.04, 0.2);
      cmc.rotation.y = PI / 2;
      inG.add(cmc);
      inG.add(mesh(T, new T.BoxGeometry(0.05, 0.034, 0.02), std(T, 0xeab308, 0.1, 0.5), -0.27, yP + 0.017, 0.12));
      [0.07, 0.04].forEach((z) => { const y = mesh(T, new T.CylinderGeometry(0.012, 0.012, 0.005, 16), std(T, 0x1d4ed8, 0.2, 0.5), -0.3, yP + 0.018, z); y.rotation.x = PI / 2; inG.add(y); });
      const fuse = mesh(T, new T.CylinderGeometry(0.007, 0.007, 0.04, 12), std(T, 0xe0f2fe, 0.1, 0.1, { transparent: true, opacity: 0.6 }), -0.24, yP + 0.01, 0.26);
      fuse.rotation.z = PI / 2;
      inG.add(fuse);
      P.def({ id: 'part_ps_inlet', name: 'Разъём C14, выключатель, предохранитель, фильтр ЭМП', cat: 'Сеть 230 В', spec: 'Синфазный дроссель · X- и Y-конденсаторы · предохранитель 10 А', desc: 'Фильтр не пускает высокочастотные помехи БП обратно в сеть. Сгоревший предохранитель почти всегда значит, что внутри пробит мост или транзистор, — менять только его бесполезно.', exp: [-0.3, 0.05, 0.1] });
      const prG = P.g('part_ps_primary');
      prG.add(mesh(T, new T.BoxGeometry(0.008, 0.16, 0.3), M.alu, -0.15, yP + 0.08, -0.1));
      fins(T, prG, M.alu, -0.135, yP + 0.08, -0.1, 0.03, 0.16, 0.3, 8, 'z');
      [[0.0, 'мост'], [-0.12, 'PFC'], [-0.2, 'PFC']].forEach(([z]) => prG.add(mesh(T, new T.BoxGeometry(0.012, 0.05, 0.05), M.chip, -0.158, yP + 0.06, z)));
      const pfc = new T.Mesh(new T.TorusGeometry(0.055, 0.026, 12, 32), M.copper);
      pfc.rotation.x = PI / 2;
      pfc.position.set(-0.25, yP + 0.03, -0.15);
      prG.add(pfc);
      P.def({ id: 'part_ps_primary', name: 'Диодный мост и активный корректор мощности (APFC)', cat: 'Сеть 230 В', spec: 'Мост → дроссель PFC → MOSFET → 390 В постоянного', desc: 'Мост выпрямляет сеть, а APFC с большим дросселем поднимает напряжение до 390 В и заставляет БП брать ток синусоидой. Поэтому коэффициент мощности почти 1, а БП работает от 100 до 240 В без переключателя.', exp: [-0.2, 0.2, -0.2] });
      const bkG = P.g('part_ps_bulk');
      const bulkMat = live(T, 0x1e1b4b, 0xff1a1a, 0.3, 0.5);
      bkG.add(mesh(T, new T.CylinderGeometry(0.055, 0.055, 0.17, 32), bulkMat, -0.06, yP + 0.085, 0.16));
      bkG.add(mesh(T, new T.CylinderGeometry(0.05, 0.05, 0.004, 32), M.alu, -0.06, yP + 0.171, 0.16));
      bkG.add(decal(T, 0.07, 0.11, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#e2e8f0'; c.font = '900 20px system-ui'; c.fillText('400V', 14, 50); c.fillText('470µF', 10, 82); c.fillStyle = '#facc15'; c.fillText('105°C', 12, 120); }, -0.06, yP + 0.09, 0.2155));
      P.def({ id: 'part_ps_bulk', name: 'Высоковольтный конденсатор 400 В', cat: 'Сеть 230 В', spec: '470 мкФ · заряжен до 390 В', desc: 'Сглаживает выпрямленное напряжение и держит БП при провалах сети 10–20 мс. После выключения разряжается через резистор не сразу — на стенде он светится красным, пока напряжение опасно. Вот почему БП не вскрывают.', exp: [0, 0.4, 0.25] });
      const xfG = P.g('part_ps_xfmr');
      xfG.add(mesh(T, new T.BoxGeometry(0.07, 0.07, 0.08), std(T, 0xfacc15, 0.1, 0.6), 0.05, yP + 0.045, -0.08));
      [-1, 1].forEach((a) => xfG.add(mesh(T, new T.BoxGeometry(0.02, 0.09, 0.1), M.ferrite, 0.05 + a * 0.045, yP + 0.045, -0.08)));
      xfG.add(mesh(T, new T.BoxGeometry(0.11, 0.02, 0.1), M.ferrite, 0.05, yP + 0.1, -0.08));
      P.def({ id: 'part_ps_xfmr', name: 'Импульсный трансформатор', cat: 'Преобразование', spec: '≈ 100 кГц · ферритовый сердечник · гальваническая развязка', desc: 'Транзисторы первичной стороны режут 390 В на импульсы высокой частоты, трансформатор понижает их до ~12 В. На высокой частоте трансформатор в 50 раз меньше сетевого той же мощности — поэтому БП лёгкие.', exp: [0, 0.3, -0.1] });
      const seG = P.g('part_ps_secondary');
      seG.add(mesh(T, new T.BoxGeometry(0.008, 0.14, 0.26), M.alu, 0.15, yP + 0.07, -0.1));
      [-0.18, -0.1, -0.02].forEach((z) => seG.add(mesh(T, new T.BoxGeometry(0.012, 0.045, 0.04), M.chip, 0.142, yP + 0.05, z)));
      const ochMats = [0xfacc15, 0x84cc16].map((col, i) => {
        const t = new T.Mesh(new T.TorusGeometry(0.03, 0.012, 10, 24), std(T, col, 0.3, 0.5));
        t.position.set(0.24, yP + 0.045, -0.2 + i * 0.09);
        seG.add(t);
        return t;
      });
      const capMat = live(T, 0x4c1d95, 0xff3b3b, 0.3, 0.5);
      for (let i = 0; i < 8; i++) seG.add(mesh(T, new T.CylinderGeometry(0.016, 0.016, 0.04, 16), capMat, 0.21 + (i % 4) * 0.035, yP + 0.02, 0.0 + Math.floor(i / 4) * 0.04));
      seG.add(mesh(T, new T.BoxGeometry(0.1, 0.08, 0.006), M.pcbG, 0.27, yP + 0.045, 0.2));
      chip(T, seG, M.chip, 0.27, yP + 0.03, 0.205, 0.03, 0.006, 0.02);
      P.def({ id: 'part_ps_secondary', name: 'Выпрямитель, дроссели, конденсаторы, DC-DC 5 / 3,3 В', cat: 'Выход', spec: 'Синхронный выпрямитель · пульсации норма < 120 мВ (ATX)', desc: 'MOSFET выпрямляют импульсы, дроссели и конденсаторы сглаживают их в ровные 12 В. Малая плата DC-DC делает 5 и 3,3 В из 12 В. Высохшие конденсаторы — пульсации растут, под нагрузкой ПК перезагружается.', exp: [0.2, 0.25, -0.05] });

      // Модульная панель и электронная нагрузка
      const mdG = P.g('part_ps_modular');
      mdG.add(mesh(T, new T.BoxGeometry(0.012, 0.36, 0.62), std(T, 0x111827, 0.5, 0.45), 0.35, y0 + 0.2, 0));
      [[0.2, 0.08, 'ATX 24'], [0.1, 0.08, 'CPU 8'], [0.0, -0.06, 'PCIe'], [-0.12, -0.06, 'PCIe'], [-0.22, 0.08, 'SATA']].forEach(([z, dy, name]) => {
        mdG.add(mesh(T, new T.BoxGeometry(0.014, 0.04, 0.07), M.black, 0.358, y0 + 0.2 + dy, z));
        mdG.add(decal(T, 0.08, 0.025, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#e2e8f0'; c.font = '800 24px system-ui'; c.fillText(name, 8, 30); }, 0.3575, y0 + 0.2 + dy + 0.035, z, 0, PI / 2));
      });
      P.def({ id: 'part_ps_modular', name: 'Модульная панель разъёмов', cat: 'Выход', spec: 'CPU 8-pin и PCIe 8-pin похожи, но не взаимозаменяемы', desc: 'Модульные кабели подключают только родные от этого же БП: распиновка у разных производителей отличается, чужой кабель может сжечь накопитель или плату.', exp: [0.3, 0, 0] });
      const ldG = P.g('part_ps_load');
      ldG.add(mesh(T, new T.BoxGeometry(0.22, 0.18, 0.3), std(T, 0x334155, 0.5, 0.45), 0.86, y0 + 0.09, 0.15));
      fins(T, ldG, M.alu, 0.86, y0 + 0.19, 0.15, 0.2, 0.02, 0.28, 10, 'z');
      const ls = screen(T, 0.16, 0.07, 240, 105);
      ls.mesh.position.set(0.86, y0 + 0.13, 0.3015);
      ldG.add(ls.mesh);
      const c12 = [[0.36, y0 + 0.28, 0.2], [0.55, y0 + 0.2, 0.24], [0.75, y0 + 0.1, 0.18]];
      const c5 = [[0.36, y0 + 0.28, 0.1], [0.55, y0 + 0.2, 0.08], [0.75, y0 + 0.1, 0.1]];
      ldG.add(tube(T, c12, 0.01, std(T, 0xfacc15, 0.1, 0.6)).mesh);
      ldG.add(tube(T, c12.map(([x, y, z]) => [x, y, z - 0.022]), 0.01, M.black).mesh);
      ldG.add(tube(T, c5, 0.008, std(T, 0xef4444, 0.1, 0.6)).mesh);
      P.def({ id: 'part_ps_load', name: 'Электронная нагрузка (тестовый стенд)', cat: 'Диагностика', spec: '0–950 Вт по линии 12 В', desc: 'Вместо компьютера БП нагружают управляемой нагрузкой и смотрят напряжение, пульсации и КПД. Ползунок задаёт мощность. Выше 850 Вт срабатывает защита от перегрузки OPP.', exp: [0.3, 0.1, 0.15] });

      const scG = P.g('part_ps_screen');
      const scr = standScreen(T, scG, 0, y0 + 0.72, -0.8, 0.66, 0.38, -0.08);
      P.def({ id: 'part_ps_screen', name: 'Экран: кривая КПД и осциллограмма 12 В', cat: 'Диагностика', spec: '80 PLUS Gold: ≥ 87 / 90 / 87 % при 20 / 50 / 100 %', desc: 'Слева КПД от нагрузки: максимум около половины мощности. Справа напряжение 12 В с пульсациями. Чем ниже КПД, тем больше тепла внутри БП.', exp: [0, 0.2, -0.2] });

      P.register();
      const flow = makeFlow(T, root, {
        ac: { curve: curve(T, [[-0.37, y0 + 0.13, 0.16], [-0.28, yP + 0.06, 0.2], [-0.16, yP + 0.08, 0.0], [-0.25, yP + 0.07, -0.15], [-0.1, yP + 0.08, 0.05], [-0.06, yP + 0.19, 0.16]]), color: 0xf87171, size: 0.008, density: 8 },
        hv: { curve: curve(T, [[-0.06, yP + 0.19, 0.16], [0.0, yP + 0.12, 0.02], [0.05, yP + 0.12, -0.08]]), color: 0xfb923c, size: 0.008, density: 10 },
        o12: { curve: curve(T, [[0.05, yP + 0.12, -0.08], [0.15, yP + 0.16, -0.1], [0.24, yP + 0.09, -0.15], [0.3, yP + 0.08, 0.1], [0.36, y0 + 0.28, 0.2], [0.55, y0 + 0.22, 0.24], [0.75, y0 + 0.12, 0.18]]), color: 0xfde047, size: 0.009, density: 8 },
        o5: { curve: curve(T, [[0.27, yP + 0.1, 0.2], [0.36, y0 + 0.28, 0.1], [0.55, y0 + 0.22, 0.08], [0.75, y0 + 0.12, 0.1]]), color: 0xfca5a5, size: 0.008, density: 8 }
      });

      const ctl = baseCtl(cfg.credit, null);
      const st = { on: true, load: 0.4, fault: 'none', t: 0, temp: 30, rpm: 0, vbulk: 0, trip: '', tripT: 0, hist: [] };
      const calc = { watts: 0, pin: 0, eff: 0, loss: 0, v12: 0, v5: 0, ripple: 0, status: '' };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      ctl.hooks.set = (o) => { const was = st.on + '|' + st.fault; Object.assign(st, o); if (was !== st.on + '|' + st.fault) { st.trip = ''; st.tripT = 0; } };
      ctl.hooks.studio = (f, on) => { st.load = f; if (on !== st.on) ctl.hooks.set({ on }); };
      ctl.hooks.tele = () => {
        const danger = st.vbulk > 50 && !calc.watts;
        return {
          k1: 'Нагрузка · КПД',
          v1: calc.watts ? `${Math.round(calc.watts)} Вт · ${(calc.eff * 100).toFixed(1)} %` : (st.trip || 'выкл'),
          k2: danger ? 'Конденсатор PFC' : '12 В · пульсации',
          v2: danger ? `${Math.round(st.vbulk)} В — опасно!` : (calc.watts ? `${calc.v12.toFixed(2)} В · ${Math.round(calc.ripple)} мВ` : '—')
        };
      };
      let acc = 1;
      let sample = 0;
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        const req = st.load * 950;
        let running = st.on && !st.trip;
        if (running && st.fault === 'short') { st.trip = 'Защита SCP: КЗ на 12 В'; running = false; }
        if (running && req > 935) { st.trip = 'Защита OPP: перегрузка > 935 Вт'; running = false; }
        if (running && st.temp > 85) { st.trip = 'Защита OTP: перегрев'; running = false; }
        if (st.trip && st.fault === 'short') { st.tripT += dt; if (st.tripT > 2.5) { st.trip = ''; st.tripT = 0; } }
        const watts = running ? Math.max(5, req) : 0;
        const x = watts / 850;
        const eff = running ? effAt(x) * (st.fault === 'caps' ? 0.985 : 1) : 0;
        const pin = running ? watts / eff : 0;
        const loss = pin - watts;
        const fanOk = st.fault !== 'fan';
        const rpmT = !running || !fanOk ? 0 : (loss < 22 && st.temp < 50 ? 0 : clamp(450 + (loss - 15) * 18, 450, 2200));
        st.rpm += (rpmT - st.rpm) * Math.min(1, dt * 1.2);
        const tSs = 28 + loss * (st.rpm > 100 ? 0.35 - st.rpm / 2200 * 0.15 : 0.75);
        st.temp += (tSs - st.temp) * Math.min(1, dt * 0.35);
        if (running) st.vbulk += (390 - st.vbulk) * Math.min(1, dt * 6); else st.vbulk *= Math.exp(-dt / (st.on ? 0.5 : 9));
        const capsBad = st.fault === 'caps';
        const v12 = running ? 12.06 - 0.12 * x - (capsBad ? 0.25 + 0.45 * x : 0) : 0;
        const v5 = running ? 5.03 - 0.06 * x : 0;
        const ripple = running ? (capsBad ? 110 + 260 * x : 12 + 28 * x) : 0;
        if (running && capsBad && v12 < 11.4) { st.trip = 'Просадка 12 В: ПК перезагрузился'; }
        if (st.trip && capsBad && !st.trip.startsWith('Защита')) { st.tripT += dt; if (st.tripT > 1.8) { st.trip = ''; st.tripT = 0; } }
        Object.assign(calc, { watts, pin, eff, loss, v12, v5, ripple, status: st.trip || (running ? 'работа' : 'выкл') });
        // Анимация
        fan.rotor.rotation.z -= dt * st.rpm / 60 * 2 * PI * 0.15 * (k || 0.3);
        bulkMat.emissiveIntensity = !running && st.vbulk > 50 ? 0.4 + 0.3 * Math.sin(st.t * 6) : 0;
        capMat.emissiveIntensity = capsBad ? 0.25 + 0.2 * clamp(x, 0, 1) : 0;
        rock.rotation.z = st.on ? 0.25 : -0.25;
        const sp = 0.4 + clamp(x, 0, 1.1) * 1.8;
        flow.set('ac', running, sp);
        flow.set('hv', running, sp * 1.2);
        flow.set('o12', running, sp);
        flow.set('o5', running, 0.6);
        flow.update(dt, k || 0.3);
        sample += dt;
        if (sample > 0.15) { sample = 0; push(st.hist, eff, 60); }
        acc += dt;
        if (acc < 1 / 10) return;
        acc = 0;
        // Экран нагрузки
        const lc = ls.c;
        lc.fillStyle = '#04110b'; lc.fillRect(0, 0, 240, 105);
        lc.fillStyle = running ? '#4ade80' : '#f87171'; lc.font = '900 44px ui-monospace,Consolas,monospace';
        lc.fillText(running ? `${Math.round(watts)} W` : 'OFF', 12, 52);
        lc.font = '700 22px ui-monospace,Consolas,monospace'; lc.fillStyle = '#bbf7d0';
        lc.fillText(running ? `${v12.toFixed(2)} V  ${(watts / Math.max(1, v12)).toFixed(1)} A` : (st.trip ? 'PROTECT' : ''), 12, 90);
        ls.tex.needsUpdate = true;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        gridBg(c, w, h, 'КПД от нагрузки · линия 12 В', st.trip ? st.trip.split(':')[0] : (running ? `${(eff * 100).toFixed(1)} %` : 'выкл'), !!st.trip || capsBad);
        // Кривая КПД
        const gx0 = 16;
        const gx1 = w * 0.48;
        const gy0 = 46;
        const gy1 = h - 40;
        const ex = (v) => gx0 + (gx1 - gx0) * v / 1.15;
        const ey = (v) => gy1 - (v - 0.6) / 0.38 * (gy1 - gy0);
        c.strokeStyle = '#facc15'; c.lineWidth = 2.6; c.beginPath();
        for (let i = 0; i <= 60; i++) { const v = i / 60 * 1.15; const yy = ey(effAt(v)); if (i) c.lineTo(ex(v), yy); else c.moveTo(ex(v), yy); }
        c.stroke();
        [0.87, 0.9].forEach((g) => { c.strokeStyle = 'rgba(148,163,184,.35)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(gx0, ey(g)); c.lineTo(gx1, ey(g)); c.stroke(); c.setLineDash([]); text(c, Math.round(g * 100) + '%', gx0 + 2, ey(g) - 4, '#94a3b8', '600 12px system-ui,sans-serif'); });
        if (running) { c.fillStyle = '#f87171'; c.beginPath(); c.arc(ex(clamp(x, 0, 1.15)), ey(eff), 7, 0, PI * 2); c.fill(); }
        text(c, '0', gx0, h - 22, '#94a3b8', '600 12px system-ui,sans-serif');
        text(c, '850 Вт', ex(1) - 24, h - 22, '#94a3b8', '600 12px system-ui,sans-serif');
        // Осциллограмма 12 В
        const ox0 = w * 0.54;
        const oy = (gy0 + gy1) / 2;
        c.strokeStyle = 'rgba(74,222,128,.35)'; c.beginPath(); c.moveTo(ox0, oy); c.lineTo(w - 10, oy); c.stroke();
        c.strokeStyle = capsBad ? '#f87171' : '#4ade80'; c.lineWidth = 2.4; c.beginPath();
        for (let px = 0; px <= w - 10 - ox0; px += 2) {
          const ph = px / 26 + st.t * 9;
          const r = ripple / 1000 * 220 * (Math.sin(ph) * 0.7 + Math.sin(ph * 3.1) * 0.3);
          const yy = running ? oy - (v12 - 12) * 120 - r : oy + 80;
          if (px) c.lineTo(ox0 + px, yy); else c.moveTo(ox0, yy);
        }
        c.stroke();
        text(c, running ? `12 В: ${v12.toFixed(2)} В · ${Math.round(ripple)} мВ` : (st.vbulk > 50 ? `PFC: ${Math.round(st.vbulk)} В — не вскрывать!` : 'нет выхода'), ox0, h - 14, running ? '#e2e8f0' : '#f87171', '700 14px system-ui,sans-serif');
        text(c, running ? `из сети ${Math.round(pin)} Вт · в тепло ${Math.round(loss)} Вт · ${Math.round(st.temp)} °C` : (st.trip || ''), 12, h - 14, '#cbd5e1', '700 13px system-ui,sans-serif');
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05, 0);
      ctl.view = viewAround(T, root, ['part_ps_pcb', 'part_ps_load', 'part_ps_screen'], [0.15, 0.75, 1.35]);
      return ctl;
    });
  }

  // ───────────── 4. Накопители и память: HDD, SATA SSD, NVMe, DDR5 ─────────────
  const SPD = { hdd: [220, 1.2], sata: [550, 45], nvme: [7000, 85], ram: [52000, 3500] };
  const fmtMB = (v) => (v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + ' ГБ/с' : (v >= 10 ? Math.round(v) : v.toFixed(1)) + ' МБ/с');
  const fmtT = (sec) => (!isFinite(sec) ? '—' : (sec < 60 ? Math.max(0.1, sec).toFixed(sec < 10 ? 1 : 0) + ' с' : (sec < 3600 ? Math.round(sec / 60) + ' мин' : (sec / 3600).toFixed(1) + ' ч')));
  function mountStorage(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const M = mats(T);
      const y0 = BASE;

      // Хаб: процессор и чипсет
      const hbG = P.g('part_st_hub');
      hbG.add(mesh(T, new T.BoxGeometry(0.5, 0.014, 0.2), M.pcb, 0, y0 + 0.012, -0.62));
      chip(T, hbG, std(T, 0xd9dde2, 0.9, 0.22), 0.1, y0 + 0.019, -0.62, 0.13, 0.13, 0.02, 'CPU', 'память · PCIe 4.0');
      chip(T, hbG, M.chip, -0.13, y0 + 0.019, -0.62, 0.09, 0.09, 0.006, 'CHIPSET', 'SATA 6 Гбит/с');
      P.def({ id: 'part_st_hub', name: 'Процессор и чипсет', cat: 'Плата', spec: 'Память и NVMe — к процессору · SATA — через чипсет', desc: 'Чем ближе устройство к процессору и чем шире его шина, тем быстрее доступ к данным. Память подключена напрямую, NVMe — по PCIe ×4, SATA-диски — через чипсет.', exp: [0, 0.15, -0.2] });

      // HDD 3.5"
      const hx = -0.64;
      const hz = 0.1;
      const hdG = P.g('part_st_hdd');
      hdG.add(mesh(T, new T.BoxGeometry(0.4, 0.06, 0.58), std(T, 0x9aa4ae, 0.75, 0.35), hx, y0 + 0.03, hz));
      hdG.add(mesh(T, new T.BoxGeometry(0.38, 0.004, 0.56), std(T, 0x6b7280, 0.7, 0.4), hx, y0 + 0.061, hz));
      const plt = new T.Group();
      plt.position.set(hx - 0.02, 0, hz - 0.07);
      hdG.add(plt);
      const platMat = std(T, 0xe5e7eb, 1, 0.08);
      [y0 + 0.072, y0 + 0.09].forEach((y) => plt.add(mesh(T, new T.CylinderGeometry(0.17, 0.17, 0.004, 64), platMat, 0, y, 0)));
      plt.add(mesh(T, new T.CylinderGeometry(0.035, 0.035, 0.04, 24), M.steel, 0, y0 + 0.085, 0));
      plt.add(decal(T, 0.07, 0.07, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#334155'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, PI * 2); c.fill(); c.fillStyle = '#e2e8f0'; for (let i = 0; i < 6; i++) { const a = i * PI / 3; c.beginPath(); c.arc(w / 2 + Math.cos(a) * 40, h / 2 + Math.sin(a) * 40, 7, 0, PI * 2); c.fill(); } c.fillStyle = '#ef4444'; c.fillRect(w / 2 - 4, 4, 8, 30); }, 0, y0 + 0.1055, 0, -PI / 2));
      const pivot = new T.Vector3(hx + 0.13, y0 + 0.085, hz + 0.18);
      const arm = new T.Group();
      arm.position.copy(pivot);
      hdG.add(arm);
      arm.add(mesh(T, new T.CylinderGeometry(0.025, 0.025, 0.05, 20), M.steel, 0, 0, 0));
      [-0.009, 0.009].forEach((dy) => {
        const a = mesh(T, new T.BoxGeometry(0.25, 0.004, 0.026), std(T, 0xcbd5e1, 0.85, 0.3), 0.125, dy, 0);
        arm.add(a);
      });
      const headMat = live(T, 0x334155, 0xff2222, 0.3, 0.4);
      arm.add(mesh(T, new T.BoxGeometry(0.02, 0.022, 0.012), headMat, 0.25, 0, 0));
      arm.add(mesh(T, new T.BoxGeometry(0.06, 0.012, 0.08), std(T, 0xc2703d, 0.8, 0.3), -0.05, 0, 0));
      hdG.add(mesh(T, new T.BoxGeometry(0.11, 0.025, 0.08), std(T, 0x1f2937, 0.8, 0.3), hx + 0.11, y0 + 0.075, hz + 0.25));
      const thC = Math.atan2((hz - 0.07) - pivot.z, (hx - 0.02) - pivot.x);
      hdG.add(mesh(T, new T.BoxGeometry(0.08, 0.03, 0.02), M.black, hx, y0 + 0.03, hz - 0.3));
      P.def({ id: 'part_st_hdd', name: 'Жёсткий диск HDD 3,5" (без крышки)', cat: 'Накопители', spec: '7200 об/мин · 2 пластины · головки на коромысле · SATA', desc: 'Данные лежат на вращающихся магнитных пластинах, головка летит над ними на высоте нескольких нанометров. Читать подряд быстро — 200 МБ/с, но для мелких файлов головке приходится прыгать по пластине, и скорость падает до 1 МБ/с.', exp: [-0.25, 0.15, 0.1] });
      const hcG = P.g('part_st_hddcover');
      hcG.add(mesh(T, new T.BoxGeometry(0.4, 0.012, 0.58), std(T, 0xb8c0c8, 0.8, 0.3), hx, y0 + 0.13, hz));
      hcG.add(decal(T, 0.3, 0.2, 256, (c, w, h) => { c.fillStyle = '#f8fafc'; c.fillRect(0, 0, w, h); c.fillStyle = '#0f172a'; c.font = '900 30px system-ui'; c.fillText('HDD 4 TB', 14, 46); c.font = '700 20px system-ui'; c.fillText('7200 RPM · 256 MB', 14, 86); c.fillText('SATA 6 Gb/s', 14, 116); c.fillStyle = '#dc2626'; c.fillText('Не вскрывать!', 14, 150); }, hx, y0 + 0.1365, hz + 0.08, -PI / 2));
      P.def({ id: 'part_st_hddcover', name: 'Крышка гермоблока HDD', cat: 'Накопители', spec: 'Внутри чистый воздух или гелий', desc: 'Пылинка больше зазора между головкой и пластиной, поэтому диск вскрывают только в чистой комнате. Удары при работе опасны: головка может коснуться пластины.', exp: [0, 0.45, 0], shell: true });

      // SATA SSD
      const sx = -0.15;
      const sz = 0.18;
      const ssG = P.g('part_st_ssd');
      ssG.add(mesh(T, new T.BoxGeometry(0.24, 0.006, 0.34), M.pcbG, sx, y0 + 0.02, sz));
      chip(T, ssG, M.chip, sx - 0.05, y0 + 0.023, sz - 0.1, 0.06, 0.06, 0.004, 'CTRL', 'SATA');
      chip(T, ssG, M.chip, sx + 0.05, y0 + 0.023, sz - 0.1, 0.05, 0.04, 0.004, 'DRAM');
      chip(T, ssG, M.chip, sx - 0.05, y0 + 0.023, sz + 0.05, 0.08, 0.09, 0.004, 'NAND', 'TLC');
      chip(T, ssG, M.chip, sx + 0.05, y0 + 0.023, sz + 0.05, 0.08, 0.09, 0.004, 'NAND', 'TLC');
      ssG.add(mesh(T, new T.BoxGeometry(0.1, 0.02, 0.02), M.black, sx, y0 + 0.03, sz - 0.2));
      P.def({ id: 'part_st_ssd', name: 'SATA SSD 2,5": контроллер, кэш, флеш-память NAND', cat: 'Накопители', spec: 'До 550 МБ/с — потолок интерфейса SATA', desc: 'Механики нет, поэтому мелкие файлы читаются в десятки раз быстрее, чем с HDD. Но шина SATA ограничивает скорость 550 МБ/с, сколько бы ни мог сам SSD.', exp: [0, 0.25, 0.1] });
      const scaseG = P.g('part_st_ssdcase');
      scaseG.add(mesh(T, new T.BoxGeometry(0.27, 0.012, 0.38), std(T, 0x1f2937, 0.6, 0.4), sx, y0 + 0.035, sz));
      scaseG.add(decal(T, 0.2, 0.12, 256, (c, w, h) => { c.fillStyle = '#111827'; c.fillRect(0, 0, w, h); c.fillStyle = '#38bdf8'; c.font = '900 34px system-ui'; c.fillText('SSD 1 TB', 16, 56); c.fillStyle = '#e2e8f0'; c.font = '700 20px system-ui'; c.fillText('SATA III 2.5"', 16, 100); c.fillText('560 MB/s', 16, 132); }, sx, y0 + 0.0415, sz + 0.03, -PI / 2));
      P.def({ id: 'part_st_ssdcase', name: 'Корпус SATA SSD', cat: 'Накопители', spec: '2,5" · 7 мм', desc: 'Подключается двумя кабелями: данные SATA к плате и питание SATA от БП.', exp: [0, 0.4, 0], shell: true });

      // NVMe
      const nx = 0.2;
      const nz = 0.12;
      const nvG = P.g('part_st_nvme');
      nvG.add(mesh(T, new T.BoxGeometry(0.2, 0.01, 0.52), M.pcb, nx, y0 + 0.005, nz));
      nvG.add(mesh(T, new T.BoxGeometry(0.13, 0.016, 0.03), M.black, nx, y0 + 0.018, nz - 0.22));
      nvG.add(mesh(T, new T.BoxGeometry(0.11, 0.005, 0.42), M.pcbB, nx, y0 + 0.022, nz));
      const nvCtlMat = live(T, 0x15171c, 0xff3300, 0.35, 0.4);
      nvG.add(mesh(T, new T.BoxGeometry(0.07, 0.006, 0.07), nvCtlMat, nx, y0 + 0.028, nz - 0.14));
      chip(T, nvG, M.chip, nx, y0 + 0.0245, nz - 0.04, 0.07, 0.04, 0.004, 'DRAM');
      chip(T, nvG, M.chip, nx, y0 + 0.0245, nz + 0.06, 0.09, 0.1, 0.004, 'NAND', '1 TB');
      chip(T, nvG, M.chip, nx, y0 + 0.0245, nz + 0.17, 0.09, 0.08, 0.004, 'NAND', '1 TB');
      const nvLed = live(T, 0x1f2937, 0x22d3ee, 0.1, 0.4);
      nvG.add(mesh(T, new T.BoxGeometry(0.012, 0.006, 0.012), nvLed, nx + 0.08, y0 + 0.013, nz - 0.2));
      P.def({ id: 'part_st_nvme', name: 'NVMe SSD M.2 2280 на шине PCIe 4.0 ×4', cat: 'Накопители', spec: 'До 7000 МБ/с · контроллер греется до 70–90 °C', desc: 'Тот же флеш, что в SATA SSD, но шина PCIe в 13 раз шире. На последовательном чтении быстрее SATA SSD раз в десять, на мелких файлах — лишь вдвое: там решает задержка, а не ширина шины.', exp: [0, 0.25, 0.1] });
      const nhG = P.g('part_st_nvmehs');
      const nhMat = std(T, 0x4b5563, 0.85, 0.35, { emissive: 0xff4400, emissiveIntensity: 0 });
      nhG.add(mesh(T, new T.BoxGeometry(0.12, 0.014, 0.43), nhMat, nx, y0 + 0.04, nz));
      fins(T, nhG, nhMat, nx, y0 + 0.055, nz, 0.12, 0.016, 0.43, 12, 'z');
      P.def({ id: 'part_st_nvmehs', name: 'Радиатор M.2', cat: 'Накопители', spec: 'Алюминий + термопрокладка', desc: 'Без радиатора контроллер NVMe при долгой записи нагревается выше 80 °C и снижает скорость в несколько раз. Неисправность «NVMe без радиатора» показывает этот троттлинг.', exp: [0, 0.4, 0], shell: true });

      // DDR5
      const rx = 0.62;
      const rz = 0.08;
      const rmG = P.g('part_st_ram');
      rmG.add(mesh(T, new T.BoxGeometry(0.03, 0.03, 0.5), M.black, rx, y0 + 0.015, rz));
      rmG.add(mesh(T, new T.BoxGeometry(0.006, 0.12, 0.46), M.pcbG, rx, y0 + 0.09, rz));
      for (let i = 0; i < 8; i++) [-1, 1].forEach((a) => rmG.add(mesh(T, new T.BoxGeometry(0.004, 0.04, 0.04), M.chip, rx + a * 0.005, y0 + 0.095, rz - 0.19 + i * 0.054)));
      rmG.add(mesh(T, new T.BoxGeometry(0.006, 0.02, 0.025), M.chip, rx + 0.006, y0 + 0.06, rz));
      P.def({ id: 'part_st_ram', name: 'Модуль DDR5 (память, а не накопитель)', cat: 'Память', spec: '16 ГБ · 6000 МТ/с · ~52 ГБ/с на канал', desc: 'Оперативная память в сотни раз быстрее накопителя, но всё стирается при выключении. Программа сначала загружается с SSD в память и уже там работает. Мало памяти — Windows выгружает данные на диск, и всё тормозит.', exp: [0.2, 0.2, 0] });
      const rsG = P.g('part_st_ramhs');
      rsG.add(mesh(T, new T.BoxGeometry(0.022, 0.1, 0.45), std(T, 0x1f2937, 0.7, 0.35), rx, y0 + 0.095, rz));
      rsG.add(decal(T, 0.3, 0.05, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#cbd5e1'; c.font = '800 26px system-ui'; c.fillText('DDR5-6000 · 16 GB', 8, 32); }, rx + 0.0115, y0 + 0.1, rz, 0, PI / 2));
      P.def({ id: 'part_st_ramhs', name: 'Радиатор памяти', cat: 'Память', spec: 'Алюминиевые пластины', desc: 'Прикрывает микросхемы. Внутри видно 8 чипов с каждой стороны и микросхему питания PMIC.', exp: [0.25, 0.25, 0], shell: true });

      // Шины к хабу
      const lnG = P.g('part_st_links');
      const routes = {
        hdd: [[hx, y0 + 0.03, hz - 0.31], [hx + 0.05, y0 + 0.04, -0.45], [-0.3, y0 + 0.04, -0.6], [-0.18, y0 + 0.03, -0.62]],
        sata: [[sx, y0 + 0.03, sz - 0.21], [sx + 0.0, y0 + 0.05, -0.3], [-0.14, y0 + 0.04, -0.5], [-0.13, y0 + 0.03, -0.58]],
        nvme: [[nx, y0 + 0.02, nz - 0.24], [nx - 0.02, y0 + 0.02, -0.35], [0.14, y0 + 0.025, -0.52], [0.12, y0 + 0.03, -0.58]],
        ram: [[rx, y0 + 0.03, rz - 0.26], [rx - 0.05, y0 + 0.03, -0.4], [0.3, y0 + 0.025, -0.6], [0.17, y0 + 0.03, -0.62]]
      };
      const linkCol = { hdd: 0xdc2626, sata: 0xdc2626, nvme: 0xd4a72c, ram: 0xd4a72c };
      Object.keys(routes).forEach((key) => lnG.add(tube(T, routes[key], key === 'ram' ? 0.012 : 0.008, std(T, linkCol[key], key === 'nvme' || key === 'ram' ? 0.8 : 0.1, 0.4)).mesh));
      P.def({ id: 'part_st_links', name: 'Шины: SATA, PCIe ×4, канал памяти', cat: 'Плата', spec: 'SATA 0,6 ГБ/с · PCIe 4.0 ×4 7,9 ГБ/с · DDR5 до 52 ГБ/с', desc: 'Точки на шинах показывают поток данных. Их скорость растёт вместе с реальной скоростью устройства.', exp: [0, 0.05, 0] });

      const scG = P.g('part_st_screen');
      const scr = standScreen(T, scG, 0, y0 + 0.62, -0.95, 0.72, 0.4, -0.08);
      P.def({ id: 'part_st_screen', name: 'Экран: скорость и время копирования', cat: 'Диагностика', spec: 'Логарифмическая шкала: каждое деление — в 10 раз', desc: 'Ползунок меняет тип файлов: слева один большой фильм, справа тысячи мелких файлов. Посмотрите, как по-разному проседают HDD и SSD.', exp: [0, 0.2, -0.2] });

      P.register();
      const NET = { hdd: 0xf87171, sata: 0xfacc15, nvme: 0x22d3ee, ram: 0xa78bfa };
      const flowNets = {};
      Object.keys(routes).forEach((key) => { flowNets[key] = { curve: curve(T, routes[key].map(([x, y, z]) => [x, y + 0.02, z])), color: NET[key], size: 0.009, density: 8 }; });
      const flow = makeFlow(T, root, flowNets);

      const ctl = baseCtl(cfg.credit, null);
      const st = { on: true, mix: 0.0, fault: 'none', t: 0, nvT: 40, realloc: 0, stallT: 0, armA: 0, armTarget: 0, jumpT: 0, ang: 0 };
      const calc = { hdd: 0, sata: 0, nvme: 0, ram: 0, throttle: false };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      ctl.hooks.set = (o) => Object.assign(st, o);
      ctl.hooks.studio = (f, on) => { st.mix = f; st.on = on; };
      ctl.hooks.tele = () => ({
        k1: 'HDD · SATA SSD · NVMe',
        v1: st.on ? `${fmtMB(calc.hdd)} · ${fmtMB(calc.sata)} · ${fmtMB(calc.nvme)}` : 'копирование остановлено',
        k2: '10 ГБ копируются за',
        v2: st.on ? `HDD ${fmtT(10240 / calc.hdd)} · NVMe ${fmtT(10240 / calc.nvme)}` : '—'
      });
      const sp = (key) => Math.exp(lerp(Math.log(SPD[key][0]), Math.log(SPD[key][1]), st.mix));
      let acc = 1;
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        const on = st.on;
        let hdd = on ? sp('hdd') : 0;
        if (on && st.fault === 'bad') {
          st.stallT -= dt;
          if (st.stallT < -1.2) st.stallT = 0.5;
          hdd = st.stallT > 0 ? 0 : hdd * 0.12;
          st.realloc += dt * 4 * (st.stallT > 0 ? 1 : 0);
        }
        const nvHot = st.fault === 'hot';
        let nvme = on ? sp('nvme') : 0;
        const nvTarget = 38 + (nvme / 7000) * (nvHot ? 62 : 28);
        st.nvT += (nvTarget - st.nvT) * Math.min(1, dt * 0.25);
        calc.throttle = st.nvT > 80;
        if (calc.throttle) nvme = Math.min(nvme, lerp(nvme, 1500, clamp((st.nvT - 80) / 6, 0, 1)));
        Object.assign(calc, { hdd, sata: on ? sp('sata') : 0, nvme, ram: on ? sp('ram') : 0 });
        // Пластины и головки
        st.ang += dt * (on ? 7200 / 60 : 0) * 2 * PI * 0.02 * (k || 0.3);
        plt.rotation.y = st.ang;
        st.jumpT -= dt;
        if (on && st.jumpT <= 0) {
          if (st.fault === 'bad' && st.stallT > 0) st.armTarget = (Math.random() < 0.5 ? -0.55 : 0.3);
          else if (st.mix > 0.4) st.armTarget = -0.32 + Math.random() * 0.5;
          else st.armTarget = -0.3 + ((st.t * 0.05) % 0.5);
          st.jumpT = st.mix > 0.4 ? 0.12 - st.mix * 0.06 : 0.05;
        }
        if (!on) st.armTarget = -0.62;
        st.armA += (st.armTarget - st.armA) * Math.min(1, dt * 18);
        arm.rotation.y = -(thC + st.armA);
        headMat.emissiveIntensity = st.fault === 'bad' && st.stallT > 0 ? 0.6 + 0.4 * Math.sin(st.t * 40) : 0;
        nhG.visible = !nvHot;
        nvCtlMat.emissiveIntensity = clamp((st.nvT - 50) / 40, 0, 1) * 0.9;
        nhMat.emissiveIntensity = nvHot ? 0 : clamp((st.nvT - 50) / 40, 0, 1) * 0.3;
        nvLed.emissiveIntensity = on && Math.sin(st.t * 30) > 0 ? 1.6 : 0;
        ['hdd', 'sata', 'nvme', 'ram'].forEach((key) => { const v = calc[key]; flow.set(key, v > 0.05, 0.25 + Math.log10(Math.max(1.01, v)) * 0.55); });
        flow.update(dt, k || 0.3);
        acc += dt;
        if (acc < 1 / 10) return;
        acc = 0;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        gridBg(c, w, h, st.mix < 0.3 ? 'Большой файл: последовательное чтение' : (st.mix > 0.7 ? 'Мелкие файлы: случайное чтение 4K' : 'Смешанная нагрузка'), on ? 'копирую' : 'стоп', st.fault !== 'none');
        const rows = [['HDD 7200', 'hdd'], ['SATA SSD', 'sata'], ['NVMe SSD', 'nvme'], ['DDR5 (ОЗУ)', 'ram']];
        const bx0 = 140;
        const bx1 = w - 150;
        const lx = (v) => bx0 + (bx1 - bx0) * clamp(Math.log10(Math.max(1, v)) / 5, 0, 1);
        for (let i = 0; i <= 5; i++) { const x = bx0 + (bx1 - bx0) * i / 5; c.strokeStyle = 'rgba(148,163,184,.25)'; c.beginPath(); c.moveTo(x, 44); c.lineTo(x, h - 64); c.stroke(); text(c, ['1', '10', '100', '1 ГБ', '10 ГБ', '100 ГБ'][i], x - 8, h - 50, '#64748b', '600 11px system-ui,sans-serif'); }
        rows.forEach(([name, key], i) => {
          const y = 52 + i * 46;
          const v = calc[key];
          text(c, name, 10, y + 22, '#e2e8f0', '800 15px system-ui,sans-serif');
          c.fillStyle = '#' + NET[key].toString(16).padStart(6, '0');
          c.fillRect(bx0, y + 6, Math.max(2, lx(v) - bx0), 22);
          text(c, on ? fmtMB(v) : '—', bx1 + 8, y + 22, '#e2e8f0', '800 14px system-ui,sans-serif');
        });
        const extra = st.fault === 'bad' ? `HDD: переназначено секторов ${Math.round(st.realloc)} — замените диск` : (nvHot ? `NVMe ${Math.round(st.nvT)} °C${calc.throttle ? ' — троттлинг!' : ''}` : `NVMe ${Math.round(st.nvT)} °C · 10 ГБ: HDD ${fmtT(10240 / Math.max(0.01, calc.hdd))}, SATA ${fmtT(10240 / Math.max(0.01, calc.sata))}, NVMe ${fmtT(10240 / Math.max(0.01, calc.nvme))}`);
        text(c, on ? extra : 'Включите копирование', 10, h - 16, st.fault !== 'none' ? '#f87171' : '#cbd5e1', '700 14px system-ui,sans-serif');
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05, 0);
      ctl.view = viewAround(T, root, ['part_st_hdd', 'part_st_ram', 'part_st_screen'], [0.0, 0.7, 1.3]);
      return ctl;
    });
  }

  // ───────────── 5. Корпус и воздушные потоки ─────────────
  function mountAirflow(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const M = mats(T);
      const y0 = BASE;
      const yTop = y0 + 0.98;
      const fans = [];
      const addFan = (g, r, x, y, z, rot, ring) => {
        const f = fanUnit(T, r, std(T, 0x111827, 0.2, 0.5), std(T, 0x1f2937, 0.1, 0.6), ring);
        f.group.position.set(x, y, z);
        f.group.rotation.set(rot[0], rot[1], rot[2]);
        g.add(f.group);
        fans.push(f);
        return f;
      };

      // Шасси
      const chG = P.g('part_af_chassis');
      const chMat = std(T, 0x1c2027, 0.7, 0.4);
      chG.add(mesh(T, new T.BoxGeometry(0.92, 0.02, 0.46), chMat, 0, y0 + 0.01, 0));
      chG.add(mesh(T, new T.BoxGeometry(0.012, 0.96, 0.46), chMat, -0.455, y0 + 0.49, 0));
      [[0.455, -0.225], [0.455, 0.225]].forEach(([x, z]) => chG.add(mesh(T, new T.BoxGeometry(0.02, 0.96, 0.02), chMat, x, y0 + 0.49, z)));
      chG.add(mesh(T, new T.BoxGeometry(0.92, 0.02, 0.02), chMat, 0, yTop, 0.225));
      chG.add(mesh(T, new T.BoxGeometry(0.92, 0.02, 0.02), chMat, 0, yTop, -0.225));
      chG.add(mesh(T, new T.BoxGeometry(0.9, 0.2, 0.42), std(T, 0x111318, 0.6, 0.45), 0, y0 + 0.12, 0));
      fins(T, chG, M.aluD, 0.25, y0 + 0.222, 0, 0.3, 0.004, 0.3, 10, 'x');
      for (let i = 0; i < 4; i++) chG.add(mesh(T, new T.BoxGeometry(0.004, 0.02, 0.1), M.steel, -0.462, y0 + 0.3 + i * 0.045, -0.1));
      P.def({ id: 'part_af_chassis', name: 'Шасси Mid-Tower и кожух БП', cat: 'Корпус', spec: 'БП внизу под кожухом, забирает воздух снизу', desc: 'Блок питания живёт в своём отсеке и дует наружу сам по себе, не смешивая горячий воздух с остальным корпусом. Ножки корпуса нужны, чтобы БП мог дышать снизу через фильтр.', exp: [0, -0.15, 0] });
      const pnG = P.g('part_af_panels');
      pnG.add(mesh(T, new T.BoxGeometry(0.92, 0.96, 0.008), std(T, 0x93c5fd, 0.1, 0.05, { transparent: true, opacity: 0.16 }), 0, y0 + 0.49, 0.236));
      pnG.add(mesh(T, new T.BoxGeometry(0.92, 0.96, 0.008), std(T, 0x1c2027, 0.7, 0.4), 0, y0 + 0.49, -0.236));
      pnG.add(mesh(T, new T.BoxGeometry(0.92, 0.01, 0.46), std(T, 0x1c2027, 0.7, 0.4), 0, yTop + 0.015, 0));
      pnG.add(mesh(T, new T.BoxGeometry(0.012, 0.96, 0.46), std(T, 0x0f1115, 0.5, 0.6), 0.47, y0 + 0.49, 0));
      P.def({ id: 'part_af_panels', name: 'Боковые панели, крышка, передняя сетка', cat: 'Корпус', spec: 'Стекло слева · сталь справа · сетчатый фронт', desc: 'Глухая передняя панель душит вентиляторы, сетчатая пропускает воздух. Включите «Рентген», чтобы увидеть вентиляторы за сеткой и под крышкой.', exp: [0, 0.6, 0], shell: true });

      // Плата и кулер
      const mbG = P.g('part_af_mobo');
      mbG.add(mesh(T, new T.BoxGeometry(0.6, 0.62, 0.01), M.pcb, -0.12, y0 + 0.6, -0.205));
      [-0.0, 0.03].forEach((dx) => mbG.add(mesh(T, new T.BoxGeometry(0.016, 0.26, 0.11), std(T, 0x1f2937, 0.7, 0.35), 0.07 + dx, y0 + 0.72, -0.15)));
      mbG.add(mesh(T, new T.BoxGeometry(0.06, 0.24, 0.05), std(T, 0x3f4650, 0.85, 0.35), -0.37, y0 + 0.75, -0.17));
      P.def({ id: 'part_af_mobo', name: 'Материнская плата, память, VRM', cat: 'Компоненты', spec: 'Стоит вертикально на поддоне', desc: 'Радиаторы VRM и память охлаждаются тем же воздухом, что идёт к кулеру процессора.', exp: [0, 0, -0.3] });
      const cuG = P.g('part_af_cpu');
      const cuFinMat = std(T, 0xcfd6de, 0.8, 0.3, { emissive: 0xff4400, emissiveIntensity: 0 });
      fins(T, cuG, cuFinMat, -0.15, y0 + 0.74, -0.1, 0.12, 0.26, 0.13, 24, 'y');
      [-0.04, 0.04].forEach((dz) => cuG.add(mesh(T, new T.CylinderGeometry(0.006, 0.006, 0.36, 10), M.copper, -0.15, y0 + 0.7, -0.1 + dz)));
      cuG.add(mesh(T, new T.BoxGeometry(0.1, 0.03, 0.1), M.copper, -0.15, y0 + 0.6, -0.17).rotateX(PI / 2));
      addFan(cuG, 0.065, -0.07, y0 + 0.74, -0.1, [0, PI / 2, 0]);
      P.def({ id: 'part_af_cpu', name: 'Башенный кулер процессора', cat: 'Компоненты', spec: 'Дует от фронта к задней стенке', desc: 'Кулер ставят так, чтобы он дул назад, к вытяжному вентилятору: воздух идёт одним потоком спереди назад, а не крутится по кругу.', exp: [0.05, 0.3, 0.1] });
      const gpG = P.g('part_af_gpu');
      const gpMat = live(T, 0x1e293b, 0xff4400, 0.5, 0.4);
      gpG.add(mesh(T, new T.BoxGeometry(0.6, 0.06, 0.14), gpMat, -0.12, y0 + 0.42, -0.1));
      gpG.add(mesh(T, new T.BoxGeometry(0.6, 0.008, 0.14), M.aluD, -0.12, y0 + 0.454, -0.1));
      [-0.3, -0.12, 0.06].forEach((x) => addFan(gpG, 0.055, x, y0 + 0.385, -0.1, [PI / 2, 0, 0]));
      gpG.add(mesh(T, new T.BoxGeometry(0.02, 0.2, 0.14), M.steel, -0.445, y0 + 0.42, -0.1));
      P.def({ id: 'part_af_gpu', name: 'Видеокарта 280 Вт', cat: 'Компоненты', spec: 'Вентиляторы снизу, горячий воздух выходит вверх и внутрь корпуса', desc: 'Самый горячий компонент. Её вентиляторы берут воздух снизу, поэтому важен приток через фронт и низ. Под картой нельзя оставлять мешанину кабелей.', exp: [0, -0.05, 0.3] });

      // Вентиляторы корпуса
      const frG = P.g('part_af_front');
      const ringMat = live(T, 0x334155, 0x38bdf8, 0.3, 0.4);
      [y0 + 0.33, y0 + 0.56, y0 + 0.79].forEach((y) => addFan(frG, 0.1, 0.425, y, 0.0, [0, PI / 2, 0], ringMat));
      P.def({ id: 'part_af_front', name: '3 передних вентилятора 120 мм (на вдув)', cat: 'Вентиляторы', spec: 'Наклейка на рамке — со стороны выдува', desc: 'Сторона с наклейкой и спицами рамки — та, куда дует вентилятор. Передние ставят наклейкой внутрь корпуса. Перевёрнутые вентиляторы выдувают воздух вперёд, и корпус засасывает горячий воздух и пыль через щели.', exp: [0.3, 0, 0] });
      const flG = P.g('part_af_filter');
      const filtMat = std(T, 0x0f172a, 0.2, 0.8, { transparent: true, opacity: 0.55 });
      flG.add(mesh(T, new T.BoxGeometry(0.006, 0.9, 0.42), filtMat, 0.455, y0 + 0.5, 0));
      P.def({ id: 'part_af_filter', name: 'Пылевой фильтр', cat: 'Корпус', spec: 'Нейлоновая сетка · чистить раз в 1–3 месяца', desc: 'Забитый фильтр пропускает втрое меньше воздуха. Давление в корпусе становится отрицательным, и пыль летит через все щели мимо фильтра.', exp: [0.45, 0, 0] });
      const rrG = P.g('part_af_rear');
      const rear = addFan(rrG, 0.1, -0.425, y0 + 0.75, -0.06, [0, PI / 2, 0]);
      P.def({ id: 'part_af_rear', name: 'Задний вентилятор 120 мм (на выдув)', cat: 'Вентиляторы', spec: 'Напротив кулера процессора', desc: 'Забирает горячий воздух от кулера процессора и VRM и выбрасывает наружу.', exp: [-0.3, 0, 0] });
      const tpG = P.g('part_af_top');
      [-0.2, 0.06].forEach((x) => addFan(tpG, 0.1, x, yTop - 0.04, -0.02, [PI / 2, 0, 0]));
      P.def({ id: 'part_af_top', name: '2 верхних вентилятора (на выдув)', cat: 'Вентиляторы', spec: 'Тёплый воздух поднимается сам', desc: 'Сверху всегда выдув: горячий воздух и так поднимается. Ставить верхние на вдув — значит гнать пыль сверху и мешать естественному потоку.', exp: [0, 0.35, 0] });

      const scG = P.g('part_af_screen');
      const sub = new T.Group();
      sub.position.set(0.88, 0, -0.5);
      sub.rotation.y = -0.75;
      scG.add(sub);
      const scr = standScreen(T, sub, 0, y0 + 0.6, 0, 0.5, 0.36, -0.08);
      P.def({ id: 'part_af_screen', name: 'Экран: температуры, давление, шум', cat: 'Диагностика', spec: 'Приток и вытяжка в CFM (кубических футах в минуту)', desc: 'Положительное давление (притока больше вытяжки) — пыль заходит только через фильтры. Отрицательное — корпус сосёт воздух через все щели.', exp: [0.2, 0.1, -0.2] });

      P.register();
      const nets = {
        c1: { curve: curve(T, [[0.75, y0 + 0.33, 0.0], [0.42, y0 + 0.33, 0.0], [0.2, y0 + 0.3, -0.06], [-0.05, y0 + 0.34, -0.1]]), color: 0x7dd3fc, size: 0.011, density: 7 },
        c2: { curve: curve(T, [[0.75, y0 + 0.56, 0.02], [0.42, y0 + 0.56, 0.02], [0.15, y0 + 0.62, -0.04], [-0.06, y0 + 0.74, -0.1]]), color: 0x7dd3fc, size: 0.011, density: 7 },
        c3: { curve: curve(T, [[0.75, y0 + 0.79, 0.0], [0.42, y0 + 0.79, 0.0], [0.24, y0 + 0.82, 0.0]]), color: 0x7dd3fc, size: 0.011, density: 7 },
        h1: { curve: curve(T, [[-0.05, y0 + 0.47, -0.05], [-0.15, y0 + 0.56, 0.08], [-0.2, y0 + 0.8, 0.08], [-0.2, yTop - 0.04, -0.02], [-0.2, yTop + 0.18, -0.02]]), color: 0xfb923c, size: 0.011, density: 7 },
        h2: { curve: curve(T, [[-0.21, y0 + 0.74, -0.1], [-0.32, y0 + 0.75, -0.07], [-0.425, y0 + 0.75, -0.06], [-0.7, y0 + 0.75, -0.06]]), color: 0xfb923c, size: 0.011, density: 7 },
        h3: { curve: curve(T, [[0.24, y0 + 0.82, 0.0], [0.1, y0 + 0.9, 0.0], [0.06, yTop - 0.04, -0.02], [0.06, yTop + 0.18, -0.02]]), color: 0xfb923c, size: 0.011, density: 7 },
        g1: { curve: curve(T, [[-0.7, y0 + 0.36, -0.1], [-0.46, y0 + 0.36, -0.1], [-0.3, y0 + 0.38, 0.05]]), color: 0xa8a29e, size: 0.01, density: 7 },
        rc: { curve: curve(T, [[-0.35, y0 + 0.34, 0.06], [0.1, y0 + 0.32, 0.08], [0.12, y0 + 0.52, 0.08], [-0.35, y0 + 0.52, 0.08]], true), color: 0xf97316, size: 0.01, density: 6 }
      };
      const flow = makeFlow(T, root, nets);

      const ctl = baseCtl(cfg.credit, null);
      const st = { on: true, rpm: 0.6, fault: 'none', t: 0, cpuT: 30, gpuT: 30, caseT: 25, fr: 0 };
      const calc = { intake: 0, exhaust: 0, q: 0, pressure: 0, db: 0, cpuT: 30, gpuT: 30, caseT: 25 };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      ctl.hooks.set = (o) => Object.assign(st, o);
      ctl.hooks.studio = (f, on) => { st.rpm = f; st.on = on; };
      ctl.hooks.tele = () => ({ k1: 'CPU · GPU', v1: `${Math.round(st.cpuT)} °C · ${Math.round(st.gpuT)} °C`, k2: 'Давление · шум', v2: st.on ? `${calc.pressure >= 0 ? '+' : '−'}${Math.abs(Math.round(calc.pressure))} CFM · ${Math.round(calc.db)} дБ` : 'выкл' });
      let acc = 1;
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        const on = st.on;
        const r = on ? 0.3 + 0.7 * st.rpm : 0;
        const rev = st.fault === 'reverse';
        const dust = st.fault === 'dust';
        const noRear = st.fault === 'norear';
        const filt = dust ? 0.35 : 0.85;
        const front = 3 * 72 * r * filt;
        const intake = rev ? 0 : front;
        const exhaust = (noRear ? 0 : 60 * r) + 2 * 55 * r + (rev ? 3 * 72 * r : 0);
        const lo = Math.min(intake, exhaust);
        const hi = Math.max(intake, exhaust);
        let q = lo + 0.3 * (hi - lo);
        if (rev) q *= 0.5;
        const pressure = intake - exhaust;
        const heat = on ? 1 : 0;
        const caseTs = 25 + heat * 500 / (q * 0.25 + 12);
        st.caseT += (caseTs - st.caseT) * Math.min(1, dt * 0.4);
        const cpuTs = st.caseT + heat * (42 * (1.15 - 0.15 * r) + (noRear ? 9 : 0));
        const gpuTs = st.caseT + heat * (40 * (1.2 - 0.2 * r) + (rev ? 6 : 0));
        st.cpuT += (cpuTs - st.cpuT) * Math.min(1, dt * 0.5);
        st.gpuT += (gpuTs - st.gpuT) * Math.min(1, dt * 0.5);
        const db = on ? 24 + 20 * Math.pow(r, 1.3) : 0;
        Object.assign(calc, { intake, exhaust, q, pressure, db, cpuT: st.cpuT, gpuT: st.gpuT, caseT: st.caseT });
        // Вентиляторы
        const spin = dt * r * 2 * PI * 2.2 * (k || 0.3);
        fans.forEach((f, i) => {
          if (f === rear && noRear) return;
          const dir = i >= 4 && i <= 6 && rev ? 1 : -1;
          f.rotor.rotation.z += dir * spin;
        });
        ringMat.emissiveIntensity = on ? 0.9 : 0;
        ringMat.emissive.setHex(rev ? 0xef4444 : 0x38bdf8);
        filtMat.color.setHex(dust ? 0x6b4f2a : 0x0f172a);
        filtMat.opacity = dust ? 0.92 : 0.55;
        cuFinMat.emissiveIntensity = clamp((st.cpuT - 60) / 30, 0, 1) * 0.5;
        gpMat.emissiveIntensity = clamp((st.gpuT - 60) / 30, 0, 1) * 0.6;
        const fIn = front / 165;
        ['c1', 'c2', 'c3'].forEach((key) => flow.set(key, on && fIn > 0.02, 0.4 + fIn * 1.6, rev ? -1 : 1));
        flow.color('c1', rev ? 0xfb923c : 0x7dd3fc);
        flow.color('c2', rev ? 0xfb923c : 0x7dd3fc);
        flow.color('c3', rev ? 0xfb923c : 0x7dd3fc);
        flow.set('h1', on && !rev, 0.4 + r * 1.5);
        flow.set('h2', on && !noRear, 0.4 + r * 1.5);
        flow.set('h3', on && !rev, 0.4 + r * 1.5);
        flow.set('g1', on && pressure < -20, 0.4 + clamp(-pressure / 120, 0, 1) * 1.2);
        flow.set('rc', on && (rev || q < 70), 0.6);
        flow.update(dt, k || 0.3);
        acc += dt;
        if (acc < 1 / 8) return;
        acc = 0;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        const hot = st.cpuT > 85 || st.gpuT > 85;
        gridBg(c, w, h, 'Охлаждение корпуса', on ? `${Math.round(db)} дБ` : 'выкл', hot || st.fault !== 'none');
        const bar = (label, v, y, col) => {
          text(c, label, 10, y + 18, '#e2e8f0', '800 15px system-ui,sans-serif');
          c.fillStyle = '#1e293b'; c.fillRect(110, y + 4, w - 220, 20);
          c.fillStyle = col; c.fillRect(110, y + 4, (w - 220) * clamp((v - 20) / 80, 0, 1), 20);
          text(c, `${Math.round(v)} °C`, w - 100, y + 20, v > 85 ? '#f87171' : '#e2e8f0', '800 15px system-ui,sans-serif');
        };
        bar('CPU', st.cpuT, 44, st.cpuT > 85 ? '#ef4444' : '#f97316');
        bar('GPU', st.gpuT, 78, st.gpuT > 85 ? '#ef4444' : '#f97316');
        bar('Корпус', st.caseT, 112, '#38bdf8');
        text(c, `Приток ${Math.round(intake)} · вытяжка ${Math.round(exhaust)} CFM`, 10, 168, '#cbd5e1', '700 14px system-ui,sans-serif');
        const pTxt = !on ? '—' : (pressure >= 5 ? `положительное +${Math.round(pressure)}: пыль только через фильтр` : (pressure <= -5 ? `отрицательное ${Math.round(pressure)}: пыль через щели` : 'нейтральное'));
        text(c, 'Давление: ' + pTxt, 10, 194, pressure <= -5 ? '#fbbf24' : '#4ade80', '700 14px system-ui,sans-serif');
        const tip = rev ? 'Передние вентиляторы стоят наоборот — дуют наружу' : (dust ? 'Фильтр забит пылью — притока втрое меньше' : (noRear ? 'Задний не подключён — горячий воздух копится у CPU' : 'Поток: фронт → компоненты → верх и тыл'));
        text(c, tip, 10, h - 14, st.fault === 'none' ? '#cbd5e1' : '#f87171', '700 14px system-ui,sans-serif');
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05, 0);
      ctl.view = viewAround(T, root, ['part_af_chassis', 'part_af_screen'], [0.25, 0.45, 1.4]);
      return ctl;
    });
  }

  // Помощники для конструктора ПК (js/studio3d-pcbuild.js)
  window.AMKHwKit = { mats, live, chip, fanUnit, fins, standScreen, plot, curve };

  const reg = window.AMKMechReal.register;
  reg('pc_mobo', { custom: mountMobo, credit: 'Процедурная модель: материнская плата ATX, сокет AM5, VRM, DDR5, PCIe, M.2, debug-светодиоды и Q-код' });
  reg('pc_cool', { custom: mountCooling, credit: 'Процедурная модель: процессор в разрезе, термопаста, башенный кулер с тепловыми трубками' });
  reg('pc_psu', { custom: mountPsu, credit: 'Процедурная модель: блок питания ATX 850 Вт в разрезе и электронная нагрузка' });
  reg('pc_storage', { custom: mountStorage, credit: 'Процедурная модель: HDD без крышки, SATA SSD, NVMe M.2, DDR5' });
  reg('pc_air', { custom: mountAirflow, credit: 'Процедурная модель: корпус Mid-Tower, вентиляторы, фильтр, кулер и видеокарта' });
})();
