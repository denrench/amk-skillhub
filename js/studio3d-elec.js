/**
 * AMK SkillHub — стенды автоэлектрики для 3D-студии и уроков.
 *
 * Регистрирует в window.AMKMechReal дополнительные стенды:
 *   battery  — АКБ 12 В в разрезе (банки, пластины, электролит) с мультиметром;
 *   ignition — индивидуальные катушки (COP) и свечи в разрезе ГБЦ, искра по порядку 1-3-4-2;
 *   hv       — высоковольтная часть электромобиля: батарея, сервисный разъём, PDU, инвертор, DC-DC;
 *   scope    — осциллограф и мультиметр, задающий диск 60-2 с датчиком, живые осциллограммы на экране;
 *   relays   — монтажный блок, реле в разрезе (30/85/86/87), предохранитель F12, фара, контрольная лампа;
 *   can      — шина CAN (витая пара, терминаторы 120 Ом), OBD-II со сканером, панель приборов, LIN к двери;
 *   safety   — ступица с магнитным кольцом и активным датчиком ABS, гидроблок, руль с подушкой, блок SRS;
 *   lighting — LED-фара (ДХО, проекторы, бегущий поворотник), фонарь, BCM и осциллограф ШИМ;
 *   immo     — смарт-ключ с транспондером, кнопка Start с катушкой, LF-антенны, приёмник RF, иммобилайзер и ECM;
 *   car_elec — Corvette C8 с электрикой: АКБ, предохранители, ЭБУ, BCM, CAN/LIN, ABS, SRS, OBD, иммобилайзер.
 *
 * Модели: «Spark Plug» by JiggleSticks, «Power Distribution Unit (PDU)» by mkonstadakis,
 * «Digital storage oscilloscope Akip 4125/1» by vfrckkkf, «MultiMeter - FREE» by Mathieu Godard,
 * «2019 Chevrolet Corvette C8 Stingray» by Haris3D — Sketchfab, CC BY 4.0. Остальное — процедурное.
 *
 * Каждый стенд возвращает ctl = { spins, cyl, theta, apply, update(dt, speed), view, credit, hooks }.
 * Через ctl.hooks сценарии уроков управляют током, искрой, осциллограммой и неисправностями.
 */
(function () {
  'use strict';
  if (!window.AMKMechReal || !window.AMKMechReal.register) return;
  const PI = Math.PI;
  const BASE = 0.125; // верх платформы стенда

  // ───────────── Общие помощники ─────────────
  function hidePost(root) {
    const post = root.getObjectByName('stand_post');
    if (post) post.visible = false;
  }
  function fit(T, obj, size, axis) {
    obj.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(obj);
    const s = b.getSize(new T.Vector3());
    const ref = axis ? s[axis] : Math.max(s.x, s.y, s.z);
    obj.scale.multiplyScalar(size / Math.max(ref, 1e-6));
    obj.updateMatrixWorld(true);
    return new T.Box3().setFromObject(obj);
  }
  // Ставит объект центром по X/Z в точку (x, z), дном на высоту y
  function place(T, obj, x, y, z) {
    obj.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(obj);
    const c = b.getCenter(new T.Vector3());
    obj.position.x += x - c.x;
    obj.position.y += y - b.min.y;
    obj.position.z += z - c.z;
    obj.updateMatrixWorld(true);
    return new T.Box3().setFromObject(obj);
  }
  function std(T, color, metal, rough, extra) {
    return new T.MeshStandardMaterial(Object.assign({ color, metalness: metal, roughness: rough, envMapIntensity: 1.1 }, extra || {}));
  }
  function mesh(T, geo, mat, x, y, z) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    return m;
  }
  function tube(T, pts, r, mat, closed) {
    const curve = new T.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new T.Vector3(...p))), !!closed, 'catmullrom', 0.4);
    const m = new T.Mesh(new T.TubeGeometry(curve, Math.max(24, pts.length * 14), r, 10, !!closed), mat);
    m.castShadow = true;
    return { mesh: m, curve };
  }
  function canvasLabel(T, w, h, draw) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const tex = new T.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }
  // Детали: группы в корне сцены, регистрация в студии/уроке
  function makeParts(api) {
    const T = api.THREE;
    const groups = {};
    const defs = [];
    return {
      g(id) {
        if (!groups[id]) {
          groups[id] = new T.Group();
          groups[id].name = id;
          api.root.add(groups[id]);
        }
        return groups[id];
      },
      def(d) { defs.push(d); },
      register() {
        defs.forEach((d) => {
          const g = groups[d.id];
          if (!g || !g.children.length) return;
          g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
          api.registerPart({ id: d.id, name: d.name, category: d.cat, spec: d.spec, desc: d.desc, group: g, explodeVec: d.exp || [0, 0.5, 0], isShell: !!d.shell });
        });
      }
    };
  }
  // Поток тока: светящиеся точки вдоль кривых
  function makeFlow(T, root, nets) {
    const geo = new T.SphereGeometry(1, 10, 8);
    const g = new T.Group();
    g.name = 'elec_flow';
    root.add(g);
    const list = [];
    Object.keys(nets).forEach((key) => {
      const n = nets[key];
      const mat = new T.MeshBasicMaterial({ color: n.color, transparent: true, opacity: 0.95, depthWrite: false });
      const len = n.curve.getLength();
      const count = Math.max(4, Math.round(len * (n.density || 7)));
      const dots = [];
      for (let k = 0; k < count; k++) {
        const d = new T.Mesh(geo, mat);
        d.scale.setScalar(n.size || 0.022);
        g.add(d);
        dots.push({ d, u: k / count });
      }
      list.push({ key, n, dots, mat, on: n.on !== false, speed: n.speed || 1, dir: 1 });
    });
    const byKey = {};
    list.forEach((x) => { byKey[x.key] = x; });
    return {
      set(key, on, speed, dir) {
        const x = byKey[key];
        if (!x) return;
        if (on !== undefined) x.on = !!on;
        if (speed !== undefined) x.speed = speed;
        if (dir !== undefined) x.dir = dir < 0 ? -1 : 1;
      },
      color(key, hex) { if (byKey[key]) byKey[key].mat.color.setHex(hex); },
      update(dt, k) {
        list.forEach((x) => {
          const vis = x.on && x.speed > 0.001;
          x.dots.forEach((p) => {
            p.d.visible = vis;
            if (!vis) return;
            p.u = (((p.u + dt * 0.18 * x.speed * x.dir * (k === undefined ? 1 : k) / Math.max(0.3, x.n.curve.getLength() * 0.35)) % 1) + 1) % 1;
            x.n.curve.getPointAt(p.u, p.d.position);
          });
        });
      }
    };
  }
  function baseCtl(credit, view) {
    return { cyl: [], spins: [], theta: 0, S: 1, credit, view, hooks: {}, apply() {}, update() {} };
  }
  function viewAround(T, root, ids, dir, lift) {
    const b = new T.Box3();
    ids.forEach((id) => { const g = root.getObjectByName(id); if (g) b.expandByObject(g); });
    const c = b.getCenter(new T.Vector3());
    const r = b.getSize(new T.Vector3()).length() * 0.5;
    const d = new T.Vector3(...dir).normalize().multiplyScalar(r * 2.6);
    return [[c.x + d.x, c.y + d.y + (lift || 0), c.z + d.z], [c.x, c.y, c.z]];
  }

  // ───────────── АКБ 12 В в разрезе + мультиметр ─────────────
  function mountBattery(api, cfg, isDisposed) {
    const T = api.THREE;
    return api.loadGLB('assets/models/real/multimeter.glb').then((meter) => {
      if (isDisposed() || !api.root) return null;
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const W = 1.3;
      const D = 0.78;
      const Hc = 0.78;
      const y0 = BASE;
      const top = y0 + Hc;
      const plastic = std(T, 0x1f2937, 0.05, 0.55);
      const lidMat = std(T, 0x111827, 0.05, 0.5);
      const lead = std(T, 0x9ca3af, 0.55, 0.45);
      const posPlate = std(T, 0x7c2d12, 0.2, 0.7);
      const negPlate = std(T, 0x6b7280, 0.45, 0.55);
      const sepMat = std(T, 0xe5e7eb, 0, 0.9);

      // Корпус: коробка с перегородками и этикеткой
      const caseG = P.g('part_bat_case');
      const box = mesh(T, new T.BoxGeometry(W, Hc, D), plastic, 0, y0 + Hc / 2, 0);
      caseG.add(box);
      const label = new T.Mesh(new T.PlaneGeometry(W * 0.82, Hc * 0.56), new T.MeshStandardMaterial({
        roughness: 0.6,
        map: canvasLabel(T, 512, 256, (c, w, h) => {
          const gr = c.createLinearGradient(0, 0, w, 0);
          gr.addColorStop(0, '#0f172a'); gr.addColorStop(1, '#1e3a8a');
          c.fillStyle = gr; c.fillRect(0, 0, w, h);
          c.fillStyle = '#facc15'; c.fillRect(0, h - 26, w, 26);
          c.fillStyle = '#f8fafc'; c.font = '800 64px system-ui,sans-serif'; c.fillText('AMK POWER', 28, 92);
          c.font = '700 40px system-ui,sans-serif'; c.fillText('12V  60Ah  540A (EN)', 28, 160);
          c.fillStyle = '#0f172a'; c.font = '800 18px system-ui,sans-serif'; c.fillText('СВИНЦОВО-КИСЛОТНАЯ · НЕ ПЕРЕВОРАЧИВАТЬ · H2SO4', 20, h - 7);
        })
      }));
      label.position.set(0, y0 + Hc * 0.5, D / 2 + 0.002);
      caseG.add(label);
      P.def({ id: 'part_bat_case', name: 'Корпус АКБ (полипропилен)', cat: 'АКБ', spec: '6 банок по 2,1 В · 12,6 В при 100 % заряда', desc: 'Кислотостойкий корпус разделён перегородками на 6 банок. Включите «Рентген», чтобы увидеть пластины и электролит.', exp: [0, 0, 0], shell: true });

      // Крышка с пробками банок
      const lidG = P.g('part_bat_lid');
      lidG.add(mesh(T, new T.BoxGeometry(W + 0.04, 0.07, D + 0.04), lidMat, 0, top + 0.035, 0));
      for (let i = 0; i < 6; i++) {
        lidG.add(mesh(T, new T.CylinderGeometry(0.045, 0.05, 0.03, 20), lidMat, -W / 2 + W / 12 + i * W / 6, top + 0.085, -0.12));
      }
      P.def({ id: 'part_bat_lid', name: 'Крышка с пробками и газоотводом', cat: 'АКБ', spec: 'Индикатор заряда («глазок») · Газоотвод', desc: 'При заряде выделяется водород — поэтому рядом с АКБ нельзя искрить. Пробки обслуживаемых АКБ открывают для проверки плотности ареометром.', exp: [0, 0.55, 0] });

      // Банки: пластины + и −, сепараторы, межбаночные перемычки
      const cellsG = P.g('part_bat_cells');
      const n = 9;
      const geoP = new T.BoxGeometry(W / 6 - 0.04, Hc * 0.68, 0.016);
      const posI = new T.InstancedMesh(geoP, posPlate, 6 * 5);
      const negI = new T.InstancedMesh(geoP, negPlate, 6 * 4);
      const sepI = new T.InstancedMesh(new T.BoxGeometry(W / 6 - 0.05, Hc * 0.66, 0.006), sepMat, 6 * (n - 1));
      const dummy = new T.Object3D();
      let ip = 0; let ineg = 0; let is = 0;
      for (let c = 0; c < 6; c++) {
        const cx = -W / 2 + W / 12 + c * W / 6;
        for (let k = 0; k < n; k++) {
          const z = -D / 2 + 0.08 + k * ((D - 0.16) / (n - 1));
          dummy.position.set(cx, y0 + 0.06 + Hc * 0.34, z);
          dummy.updateMatrix();
          if (k % 2 === 0) posI.setMatrixAt(ip++, dummy.matrix); else negI.setMatrixAt(ineg++, dummy.matrix);
          if (k < n - 1) {
            dummy.position.z = z + (D - 0.16) / (n - 1) / 2;
            dummy.updateMatrix();
            sepI.setMatrixAt(is++, dummy.matrix);
          }
        }
      }
      [posI, negI, sepI].forEach((m) => { m.castShadow = true; m.instanceMatrix.needsUpdate = true; cellsG.add(m); });
      for (let c = 1; c < 6; c++) {
        cellsG.add(mesh(T, new T.BoxGeometry(0.012, Hc * 0.92, D - 0.02), plastic, -W / 2 + c * W / 6, y0 + Hc * 0.47, 0));
        cellsG.add(mesh(T, new T.BoxGeometry(0.09, 0.03, 0.05), lead, -W / 2 + c * W / 6, y0 + Hc * 0.82, 0.16));
      }
      P.def({ id: 'part_bat_cells', name: 'Банки: пластины (+) PbO₂ и (−) Pb, сепараторы', cat: 'АКБ', spec: 'Решётки из сплава свинца с кальцием · Сепараторы-конверты', desc: 'Коричневые — положительные пластины (диоксид свинца), серые — отрицательные (губчатый свинец). При разряде на обеих растёт сульфат свинца, кислота расходуется — плотность падает.', exp: [0, 0.18, 0] });

      // Электролит
      const elG = P.g('part_bat_electrolyte');
      const elMat = new T.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0, depthWrite: false });
      const el = mesh(T, new T.BoxGeometry(W - 0.04, Hc * 0.8, D - 0.04), elMat, 0, y0 + 0.02 + Hc * 0.4, 0);
      el.castShadow = false;
      elG.add(el);
      P.def({ id: 'part_bat_electrolyte', name: 'Электролит H₂SO₄', cat: 'АКБ', spec: 'Плотность 1,27–1,28 г/см³ при полном заряде', desc: 'Раствор серной кислоты. Чем ниже заряд, тем ниже плотность: 1,27 — 100 %, 1,23 — 75 %, 1,19 — 50 %. Разряженная АКБ замерзает уже при −15 °C.', exp: [0, -0.02, 0.55] });

      // Клеммы и полюсные выводы
      const termG = P.g('part_bat_terminals');
      const posX = W / 2 - 0.16;
      const negX = -W / 2 + 0.16;
      const tz = 0.2;
      const red = std(T, 0xdc2626, 0.1, 0.45);
      const blk = std(T, 0x0b0f17, 0.1, 0.5);
      const steel = std(T, 0xcbd5e1, 0.85, 0.3);
      [[posX, red], [negX, blk]].forEach(([x, cm]) => {
        termG.add(mesh(T, new T.CylinderGeometry(0.045, 0.055, 0.1, 24), lead, x, top + 0.12, tz));
        termG.add(mesh(T, new T.BoxGeometry(0.16, 0.06, 0.12), steel, x, top + 0.14, tz));
        termG.add(mesh(T, new T.CylinderGeometry(0.075, 0.075, 0.025, 24), cm, x, top + 0.075, tz));
      });
      P.def({ id: 'part_bat_terminals', name: 'Полюсные выводы и клеммы', cat: 'Цепь', spec: '«+» толще «−» · Затяжка клемм 5–8 Н·м', desc: 'Окисленная или слабо затянутая клемма — частая причина «не крутит стартер»: под нагрузкой на ней падает напряжение. Снимают сначала «−», ставят сначала «+».', exp: [0, 0.35, 0.35] });

      // Силовые провода
      const cabG = P.g('part_bat_cables');
      const redC = tube(T, [[posX, top + 0.17, tz], [posX + 0.14, top + 0.24, tz - 0.08], [W / 2 + 0.28, top + 0.02, -0.25], [W / 2 + 0.5, y0 + 0.08, -0.65]], 0.032, red);
      const blkC = tube(T, [[negX, top + 0.17, tz], [negX - 0.14, top + 0.24, tz - 0.08], [-W / 2 - 0.28, top + 0.02, -0.25], [-W / 2 - 0.5, y0 + 0.08, -0.65]], 0.03, blk);
      cabG.add(redC.mesh, blkC.mesh);
      P.def({ id: 'part_bat_cables', name: 'Силовые провода «+» и «масса»', cat: 'Цепь', spec: 'Сечение 25–35 мм² · Ток стартера 150–250 А', desc: 'Сечение подбирают по току и длине: чем больше ток и длиннее провод, тем толще. Падение напряжения на «плюсе» и на «массе» при пуске — не больше 0,5 В на каждом.', exp: [0, -0.1, -0.35] });

      // Мультиметр со щупами на клеммах
      const meterG = P.g('part_bat_meter');
      meter.rotation.set(PI / 2 - 0.42, -0.55, 0);
      fit(T, meter, 0.6);
      place(T, meter, 1.0, BASE + 0.02, 0.62);
      meterG.add(meter);
      const mb = new T.Box3().setFromObject(meter);
      const mc = mb.getCenter(new T.Vector3());
      // Гнёзда щупов — внизу лицевой панели
      const jackR = new T.Vector3(mc.x + 0.04, mb.min.y + 0.1, mb.max.z - 0.06);
      const jackB = new T.Vector3(mc.x - 0.06, mb.min.y + 0.1, mb.max.z - 0.03);
      const probeR = tube(T, [jackR, [jackR.x + 0.02, jackR.y + 0.12, jackR.z + 0.12], [posX + 0.28, top + 0.42, tz + 0.32], [posX + 0.02, top + 0.22, tz + 0.03]], 0.011, red);
      const probeB = tube(T, [jackB, [jackB.x - 0.1, jackB.y + 0.1, jackB.z + 0.16], [0, top + 0.3, D / 2 + 0.22], [negX + 0.22, top + 0.46, tz + 0.32], [negX + 0.02, top + 0.22, tz + 0.03]], 0.011, blk);
      meterG.add(probeR.mesh, probeB.mesh);
      P.def({ id: 'part_bat_meter', name: 'Мультиметр со щупами', cat: 'Измерения', spec: 'V⎓ · Ω · A (10 А) · Прозвонка', desc: 'Напряжение меряют параллельно (щупы на клеммы), ток — последовательно, в разрыв цепи. Ток утечки ищут, включив амперметр между «−» АКБ и клеммой массы: норма — до 30–50 мА после засыпания блоков.', exp: [0.35, 0.1, 0.4] });

      P.register();
      const flow = makeFlow(T, root, {
        plus: { curve: redC.curve, color: 0xf87171, size: 0.02, speed: 1 },
        minus: { curve: blkC.curve, color: 0x60a5fa, size: 0.018, speed: 1 }
      });
      flow.set('minus', true, 1, -1);

      const ctl = baseCtl(cfg.credit, null);
      const hooks = ctl.hooks;
      // Уровень заряда меняет цвет пластин и электролита
      hooks.setCharge = (k) => {
        const kk = Math.max(0, Math.min(1, k));
        elMat.color.setHSL(0.55, 0.85, 0.35 + kk * 0.25);
        elMat.opacity = 0.18 + kk * 0.18;
        posPlate.color.setHex(0x7c2d12).lerp(new T.Color(0xd6d3d1), (1 - kk) * 0.55);
        negPlate.color.setHex(0x6b7280).lerp(new T.Color(0xe7e5e4), (1 - kk) * 0.5);
      };
      hooks.setCurrent = (amps) => {
        const sp = Math.min(3, Math.abs(amps) / 40);
        flow.set('plus', sp > 0.02, sp, amps >= 0 ? 1 : -1);
        flow.set('minus', sp > 0.02, sp, amps >= 0 ? -1 : 1);
      };
      hooks.setCurrent(40);
      let speedK = 1;
      ctl.update = (dt, s) => { speedK = s === undefined ? 1 : s; flow.update(dt, speedK); };
      ctl.hooks.studio = (f, on) => { hooks.setCharge(1 - f * 0.3); hooks.setCurrent(on ? 5 + f * 195 : 0); };
      ctl.view = viewAround(T, root, ['part_bat_case', 'part_bat_meter'], [2.3, 1.25, 3.0]);
      return ctl;
    });
  }

  // ───────────── Зажигание COP: 4 катушки и свечи в ГБЦ ─────────────
  function mountIgnition(api, cfg, isDisposed) {
    const T = api.THREE;
    return api.loadGLB('assets/models/real/spark-plugs.glb').then((src) => {
      if (isDisposed() || !api.root) return null;
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const pitch = 0.5;
      const xs = [-1.5, -0.5, 0.5, 1.5].map((k) => k * pitch);
      const headTop = BASE + 0.5;
      const alu = std(T, 0xb8c2cc, 0.75, 0.35);

      // ГБЦ-разрез: блок с колодцами свечей и камерами сгорания
      const headG = P.g('part_ign_head');
      headG.add(mesh(T, new T.BoxGeometry(pitch * 4 + 0.2, 0.5, 0.72), alu, 0, BASE + 0.25, 0));
      P.def({ id: 'part_ign_head', name: 'Головка блока (разрез): свечные колодцы', cat: 'Двигатель', spec: 'Резьба свечи M14×1,25 · Затяжка 20–28 Н·м', desc: 'Свеча вкручивается в ГБЦ, её электроды выходят в камеру сгорания. Включите «Рентген», чтобы увидеть искру внутри.', exp: [0, -0.05, 0], shell: true });

      // Свечи из модели: ось свечи — локальная Z, контакт сверху
      const plugsG = P.g('part_ign_plugs');
      const plugNodes = [];
      src.updateMatrixWorld(true);
      src.traverse((o) => { if (/^plug_[0-3]_m/.test(o.name || '') && o.isMesh) plugNodes.push(o); });
      const byIdx = [[], [], [], []];
      plugNodes.forEach((m) => { byIdx[Number(m.name.split('_')[1])].push(m); });
      const zDir = new T.Vector3(0, 0, 1);
      const sparks = [];
      byIdx.forEach((list, i) => {
        if (!list.length) return;
        const holder = new T.Group();
        const inner = new T.Group();
        holder.add(inner);
        const wz = zDir.clone().transformDirection(list[0].matrixWorld);
        inner.quaternion.setFromUnitVectors(wz, new T.Vector3(0, 1, 0));
        list.forEach((m) => {
          const c = m.clone();
          c.applyMatrix4(m.matrixWorld);
          inner.add(c);
        });
        fit(T, holder, 0.62, 'y');
        const bb = place(T, holder, xs[i], headTop - 0.36, 0);
        plugsG.add(holder);
        // Искра у электрода
        const spark = new T.Mesh(new T.SphereGeometry(0.032, 14, 10), new T.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0, depthWrite: false }));
        spark.position.set(xs[i], bb.min.y + 0.015, 0);
        root.add(spark);
        const glow = new T.PointLight(0x60a5fa, 0, 0.9);
        glow.position.copy(spark.position);
        root.add(glow);
        sparks.push({ spark, glow, top: bb.max.y, k: 0 });
      });
      P.def({ id: 'part_ign_plugs', name: 'Свечи зажигания', cat: 'Зажигание', spec: 'Зазор 0,7–1,1 мм · Иридиевые ≈ 60–90 тыс. км', desc: 'Пробой изоляции или большой зазор — пропуски зажигания. Нагар на изоляторе: чёрный сухой — богатая смесь, белый — бедная или перегрев, масляный — износ колец/колпачков.', exp: [0, 0.75, 0.55] });

      // Катушки COP с наконечниками и разъёмами
      const coilG = [0, 1, 2, 3].map((i) => P.g('part_ign_coil_' + (i + 1)));
      const bootG = P.g('part_ign_boots');
      const coilMat = std(T, 0x111827, 0.2, 0.45);
      const bootMat = std(T, 0x7f1d1d, 0.05, 0.75);
      const conMat = std(T, 0x374151, 0.1, 0.6);
      const coilMats = [];
      xs.forEach((x, i) => {
        const top = sparks[i] ? sparks[i].top : headTop + 0.2;
        bootG.add(mesh(T, new T.CylinderGeometry(0.05, 0.045, 0.32, 20), bootMat, x, top + 0.1, 0));
        const m = coilMat.clone();
        m.userData.live = true;
        coilMats.push(m);
        const g = coilG[i];
        g.add(mesh(T, new T.CylinderGeometry(0.085, 0.07, 0.48, 24), m, x, top + 0.5, 0));
        g.add(mesh(T, new T.BoxGeometry(0.24, 0.09, 0.26), m, x, top + 0.78, 0));
        g.add(mesh(T, new T.BoxGeometry(0.1, 0.08, 0.13), conMat, x, top + 0.79, 0.18));
        g.add(mesh(T, new T.BoxGeometry(0.06, 0.03, 0.14), m, x + 0.13, top + 0.73, -0.08));
        P.def({ id: 'part_ign_coil_' + (i + 1), name: `Катушка зажигания цил. ${i + 1} (COP)`, cat: 'Зажигание', spec: 'Первичная 0,4–0,8 Ом · Вторичная 6–15 кОм · 25–40 кВ', desc: 'Своя катушка на каждую свечу. ЭБУ накапливает ток в первичной обмотке (время накопления 2–4 мс), обрывает его — во вторичной наводится до 40 кВ. Неисправную катушку находят перестановкой: пропуск «переезжает» за ней.', exp: [0, 0.5 + i * 0.02, -0.25] });
      });
      P.def({ id: 'part_ign_boots', name: 'Наконечники катушек', cat: 'Зажигание', spec: 'Силикон · Пружинный контакт', desc: 'Трещина или влага в наконечнике — пробой на массу: «дорожка» видна на изоляторе свечи. Перед установкой — диэлектрическая смазка.', exp: [0, 0.3, 0.3] });

      // Жгут управления катушками
      const wireG = P.g('part_ign_wiring');
      const harnessPts = [[xs[0] - 0.35, headTop + 1.0, 0.36]].concat(xs.map((x, i) => [x, (sparks[i] ? sparks[i].top : headTop) + 0.92, 0.32]));
      const harness = tube(T, harnessPts, 0.022, std(T, 0x1f2937, 0.1, 0.7));
      wireG.add(harness.mesh);
      xs.forEach((x, i) => {
        const t = (sparks[i] ? sparks[i].top : headTop);
        wireG.add(tube(T, [[x, t + 0.92, 0.32], [x, t + 0.86, 0.26], [x, t + 0.8, 0.24]], 0.012, std(T, 0x1f2937, 0.1, 0.7)).mesh);
      });
      P.def({ id: 'part_ign_wiring', name: 'Жгут: питание +12 В и управление от ЭБУ', cat: 'Проводка', spec: '+12 В (через реле) · Масса · Сигнал IGT от ЭБУ', desc: 'На каждую катушку приходит питание, масса и управляющий импульс. Осциллограф на проводе управления показывает время накопления.', exp: [0, 0.6, 0.2] });

      P.register();
      const flow = makeFlow(T, root, { ctrl: { curve: harness.curve, color: 0xfacc15, size: 0.015, speed: 1 } });

      const ctl = baseCtl(cfg.credit, null);
      const ORDER = [0, 2, 3, 1]; // 1-3-4-2
      const st = { rpm: 1, misfire: -1, leak: -1, t: 0, fired: -1 };
      ctl.hooks.set = (o) => Object.assign(st, o);
      ctl.hooks.state = st;
      ctl.update = (dt, s) => {
        st.t += dt * (0.6 + (s === undefined ? 1 : s) * 1.6) * st.rpm;
        const slot = Math.floor(st.t) % 4;
        const cyl = ORDER[slot];
        if (cyl !== st.fired) {
          st.fired = cyl;
          if (sparks[cyl] && cyl !== st.misfire) sparks[cyl].k = 1;
        }
        sparks.forEach((sp, i) => {
          sp.k = Math.max(0, sp.k - dt * 7);
          const leakBlink = i === st.leak ? 0.25 + 0.25 * Math.sin(st.t * 40) : 0;
          sp.spark.material.opacity = Math.max(sp.k, 0) * 0.95;
          sp.spark.scale.setScalar(0.6 + sp.k * 0.9);
          sp.glow.intensity = sp.k * 2.2;
          const m = coilMats[i];
          if (i === st.misfire) { m.emissive.setHex(0xdc2626); m.emissiveIntensity = 0.55; } else if (leakBlink > 0) { m.emissive.setHex(0x7c3aed); m.emissiveIntensity = leakBlink; } else { m.emissive.setHex(0x000000); }
        });
        flow.update(dt, st.rpm);
      };
      ctl.hooks.studio = (f, on) => { st.rpm = on ? 0.5 + f * 2.5 : 0; };
      ctl.view = viewAround(T, root, ['part_ign_head', 'part_ign_coil_1', 'part_ign_coil_4'], [1.6, 1.1, 3.0]);
      return ctl;
    });
  }

  // ───────────── Высоковольтная часть электромобиля ─────────────
  function mountHV(api, cfg, isDisposed) {
    const T = api.THREE;
    return api.loadGLB('assets/models/real/hv-pdu.glb').then((pdu) => {
      if (isDisposed() || !api.root) return null;
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const orange = std(T, 0xea580c, 0.15, 0.5);
      const darkAl = std(T, 0x4b5563, 0.7, 0.4);
      const alu = std(T, 0xc0c7cf, 0.8, 0.32);

      // Тяговая батарея: модули, стяжки, наклейка HV
      const packG = P.g('part_hv_pack');
      packG.add(mesh(T, new T.BoxGeometry(1.1, 0.22, 0.86), darkAl, -0.62, BASE + 0.11, 0.18));
      for (let i = 0; i < 4; i++) packG.add(mesh(T, new T.BoxGeometry(1.0, 0.035, 0.18), std(T, 0x1f2937, 0.3, 0.5), -0.62, BASE + 0.235, -0.12 + i * 0.2));
      const warn = new T.Mesh(new T.PlaneGeometry(0.42, 0.14), new T.MeshStandardMaterial({
        map: canvasLabel(T, 256, 84, (c, w, h) => {
          c.fillStyle = '#facc15'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#111827'; c.font = '900 30px system-ui,sans-serif'; c.fillText('⚡ 400 V DC', 18, 38);
          c.font = '800 17px system-ui,sans-serif'; c.fillText('ОПАСНО · ТОЛЬКО ПЕРСОНАЛ HV', 12, 70);
        })
      }));
      warn.position.set(-0.62, BASE + 0.13, 0.612);
      packG.add(warn);
      P.def({ id: 'part_hv_pack', name: 'Тяговая батарея 400 В (модули Li-ion)', cat: 'HV', spec: '96 ячеек последовательно · 350–400 В · 60–80 кВт·ч', desc: 'Модули ячеек соединены последовательно. Внутри — контроллер BMS, контакторы и система охлаждения. Корпус изолирован от высоковольтных шин.', exp: [-0.25, 0, 0.25] });

      // Сервисный разъём (Service Disconnect)
      const sdG = P.g('part_hv_service');
      sdG.add(mesh(T, new T.BoxGeometry(0.16, 0.12, 0.12), orange, -0.25, BASE + 0.29, 0.42));
      sdG.add(mesh(T, new T.BoxGeometry(0.2, 0.04, 0.05), orange, -0.25, BASE + 0.37, 0.42));
      P.def({ id: 'part_hv_service', name: 'Сервисный разъём (Service Disconnect)', cat: 'HV · Безопасность', spec: 'Разрывает цепь батареи посередине', desc: 'Порядок обесточивания: зажигание OFF → «−» 12 В → вынуть сервисный разъём и убрать в карман → ждать 5–10 мин разряда конденсаторов → проверить отсутствие напряжения тестером CAT III.', exp: [0, 0.55, 0] });

      // PDU — реальная модель
      const pduG = P.g('part_hv_pdu');
      fit(T, pdu, 0.62);
      place(T, pdu, 0.52, BASE, -0.42);
      pduG.add(pdu);
      P.def({ id: 'part_hv_pdu', name: 'Блок распределения HV (PDU)', cat: 'HV', spec: 'Предохранители HV · Контакторы · Датчик тока', desc: 'Распределяет ток батареи на инвертор, DC-DC, компрессор кондиционера и бортовое зарядное устройство. Оранжевые разъёмы — высоковольтные, с контактом блокировки (HVIL).', exp: [0.2, 0.45, -0.25] });

      // Инвертор с 3 фазами к мотору
      const invG = P.g('part_hv_inverter');
      invG.add(mesh(T, new T.BoxGeometry(0.5, 0.2, 0.4), alu, 0.55, BASE + 0.1, 0.42));
      for (let i = 0; i < 7; i++) invG.add(mesh(T, new T.BoxGeometry(0.5, 0.05, 0.012), alu, 0.55, BASE + 0.225, 0.27 + i * 0.05));
      for (let i = 0; i < 3; i++) invG.add(mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.06, 14), orange, 0.82, BASE + 0.12, 0.32 + i * 0.1));
      P.def({ id: 'part_hv_inverter', name: 'Тяговый инвертор', cat: 'HV', spec: 'IGBT/SiC-ключи · Постоянный ток → 3 фазы переменного', desc: 'Превращает постоянный ток батареи в трёхфазный переменный для электромотора, частотой задаёт обороты. При рекуперации работает наоборот — заряжает батарею.', exp: [0.35, 0.2, 0.2] });

      // DC-DC 400→14 В
      const dcG = P.g('part_hv_dcdc');
      dcG.add(mesh(T, new T.BoxGeometry(0.34, 0.16, 0.26), darkAl, 0.05, BASE + 0.08, -0.62));
      dcG.add(mesh(T, new T.CylinderGeometry(0.025, 0.025, 0.06, 12), std(T, 0xdc2626, 0.1, 0.5), -0.1, BASE + 0.19, -0.62));
      P.def({ id: 'part_hv_dcdc', name: 'Преобразователь DC-DC 400 → 14 В', cat: 'HV · 12 В', spec: '1,5–3 кВт · Заменяет генератор', desc: 'У электромобиля нет генератора: бортовую сеть 12 В и маленькую АКБ подзаряжает DC-DC. Если он не работает, машина «умирает» из-за разряженной 12-вольтовой АКБ, хотя тяговая батарея полна.', exp: [-0.1, 0.35, -0.3] });

      // Оранжевые высоковольтные кабели
      const cabG = P.g('part_hv_cables');
      const pb = new T.Box3().setFromObject(pdu);
      const pdIn = new T.Vector3(pb.min.x + 0.02, BASE + 0.1, pb.getCenter(new T.Vector3()).z + 0.05);
      const c1 = tube(T, [[-0.1, BASE + 0.15, 0.05], [0.05, BASE + 0.25, -0.1], pdIn], 0.028, orange);
      const c2 = tube(T, [[-0.1, BASE + 0.12, -0.08], [0.1, BASE + 0.08, -0.25], pdIn.clone().add(new T.Vector3(0, 0, -0.1))], 0.028, orange);
      const c3 = tube(T, [[pb.max.x - 0.05, BASE + 0.12, pb.max.z], [0.6, BASE + 0.22, 0.05], [0.55, BASE + 0.22, 0.22]], 0.026, orange);
      const c4 = tube(T, [[pb.min.x + 0.05, BASE + 0.1, pb.min.z + 0.05], [0.12, BASE + 0.12, -0.55], [0.18, BASE + 0.1, -0.62]], 0.02, orange);
      const ph = [0, 1, 2].map((i) => tube(T, [[0.85, BASE + 0.12, 0.32 + i * 0.1], [1.0, BASE + 0.1, 0.32 + i * 0.1], [1.12, BASE + 0.03, 0.4 + i * 0.12]], 0.018, orange));
      [c1, c2, c3, c4].concat(ph).forEach((x) => cabG.add(x.mesh));
      P.def({ id: 'part_hv_cables', name: 'Высоковольтные кабели (оранжевые)', cat: 'HV · Безопасность', spec: 'Экранированные · Изоляция ≥ 500 МОм на 1000 В', desc: 'Оранжевый цвет — высокое напряжение. Проверку изоляции делают мегаомметром на 500/1000 В: норма — сотни МОм, по стандарту не менее 500 Ом на каждый вольт.', exp: [0, 0.25, 0] });

      P.register();
      const flow = makeFlow(T, root, {
        dc: { curve: c1.curve, color: 0xfb923c, size: 0.02 },
        dc2: { curve: c2.curve, color: 0x60a5fa, size: 0.02 },
        inv: { curve: c3.curve, color: 0xfb923c, size: 0.02 },
        dcdc: { curve: c4.curve, color: 0xfde047, size: 0.016 },
        p1: { curve: ph[0].curve, color: 0xf472b6, size: 0.015 },
        p2: { curve: ph[1].curve, color: 0xa78bfa, size: 0.015 },
        p3: { curve: ph[2].curve, color: 0x34d399, size: 0.015 }
      });
      flow.set('dc2', true, 1, -1);
      const ctl = baseCtl(cfg.credit, null);
      const st = { mode: 'drive', live: true };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => {
        Object.assign(st, o);
        const on = st.live;
        const dir = st.mode === 'regen' ? -1 : 1;
        ['dc', 'inv', 'p1', 'p2', 'p3'].forEach((k) => flow.set(k, on && st.mode !== 'charge' || (on && k === 'dc'), 1, dir));
        flow.set('dc2', on, 1, -dir);
        flow.set('dcdc', on, 0.7, 1);
      };
      ctl.hooks.set({});
      ctl.update = (dt, s) => flow.update(dt, s === undefined ? 1 : s);
      ctl.view = viewAround(T, root, ['part_hv_pack', 'part_hv_pdu', 'part_hv_inverter'], [1.8, 1.5, 3.0]);
      return ctl;
    });
  }

  // ───────────── Осциллограф, мультиметр и диск 60-2 ─────────────
  const WAVES = {
    ckp: { name: 'ДПКВ (индуктивный)', ch: ['#facc15'], unit: '±5 В/дел', time: '5 мс/дел' },
    ckp_cmp: { name: 'ДПКВ + ДПРВ (синхронизация)', ch: ['#facc15', '#22d3ee'], unit: '5 В/дел', time: '10 мс/дел' },
    cmp: { name: 'ДПРВ (Холл)', ch: ['#22d3ee'], unit: '2 В/дел', time: '10 мс/дел' },
    maf: { name: 'ДМРВ (аналоговый)', ch: ['#a3e635'], unit: '1 В/дел', time: '200 мс/дел' },
    lambda: { name: 'Лямбда-зонд (циркониевый)', ch: ['#f472b6'], unit: '0,2 В/дел', time: '500 мс/дел' },
    can: { name: 'CAN-High / CAN-Low', ch: ['#facc15', '#22d3ee'], unit: '1 В/дел', time: '20 мкс/дел' },
    lin: { name: 'Шина LIN', ch: ['#c084fc'], unit: '5 В/дел', time: '1 мс/дел' },
    ign: { name: 'Вторичное напряжение зажигания', ch: ['#fb923c'], unit: '5 кВ/дел', time: '1 мс/дел' },
    alt: { name: 'Пульсации генератора', ch: ['#34d399'], unit: '0,2 В/дел (AC)', time: '2 мс/дел' },
    pwm: { name: 'ШИМ (PWM) управления', ch: ['#38bdf8'], unit: '5 В/дел', time: '2 мс/дел' }
  };
  function waveSample(name, x, t, p) {
    // x — 0..1 по экрану, t — время; возвращает значения каналов -1..1
    const rpm = p.rpm || 800;
    const fault = p.fault || false;
    if (name === 'ckp' || name === 'ckp_cmp') {
      const teeth = 60;
      const rev = (x * 0.75 + t * rpm / 60 * 0.08) % 1;
      const tooth = rev * teeth;
      const idx = Math.floor(tooth);
      const gap = idx >= 58;
      let v = gap ? 0 : Math.sin((tooth % 1) * Math.PI * 2) * (0.35 + rpm / 6000);
      if (fault && idx % 13 === 5) v *= 0.15;
      const out = [v];
      if (name === 'ckp_cmp') {
        const cam = ((rev / 2 + (p.camShift || 0) / 720) % 1 + 1) % 1;
        out.push(cam > 0.15 && cam < 0.4 ? 0.7 : -0.6);
      }
      return out;
    }
    if (name === 'cmp') { const cam = (x * 1.2 + t * 0.6) % 1; return [cam > 0.3 && cam < 0.55 ? 0.7 : -0.6]; }
    if (name === 'maf') { const thr = 0.5 + 0.4 * Math.sin(t * 0.7 + x * 3); return [fault ? -0.55 + thr * 0.3 : -0.7 + thr * 1.2]; }
    if (name === 'lambda') {
      const ph = (x * 3 + t * 0.9) % 1;
      const base = p.trim || 0;
      if (fault) return [-0.6 + 0.08 * Math.sin(x * 40 + t)];
      return [Math.max(-0.9, Math.min(0.9, (ph < 0.5 ? 0.75 : -0.75) * (1 - Math.abs(base)) + base * 0.8 + 0.05 * Math.sin(x * 60)))];
    }
    if (name === 'can') {
      const bits = Math.floor((x * 64 + t * 30) % 64);
      const dom = ((bits * 2654435761) >>> 0) % 3 === 0;
      if (fault) return [dom ? 0.7 : 0, -0.9];
      return [dom ? 0.7 : 0, dom ? -0.7 : 0];
    }
    if (name === 'lin') {
      const bits = Math.floor((x * 40 + t * 8) % 40);
      return [(((bits * 40503) >>> 0) % 5) < 2 ? -0.75 : 0.75];
    }
    if (name === 'ign') {
      const ph = (x * 2 + t * rpm / 1200) % 1;
      let v = -0.6;
      if (ph < 0.25) v = -0.6;
      else if (ph < 0.26) v = fault ? 0.95 : 0.7;
      else if (ph < 0.42) v = fault ? -0.3 : -0.35 + 0.03 * Math.sin(ph * 400);
      else if (ph < 0.5) v = -0.6 + 0.25 * Math.exp(-(ph - 0.42) * 40) * Math.sin(ph * 300);
      return [v];
    }
    if (name === 'alt') {
      const ph = (x * 18 + t * 4) % 1;
      let v = 0.25 * Math.abs(Math.sin(ph * Math.PI)) - 0.1;
      if (fault && Math.floor(x * 18 + t * 4) % 3 === 0) v -= 0.55;
      return [v];
    }
    if (name === 'pwm') {
      const duty = p.duty === undefined ? 0.5 : p.duty;
      const ph = (x * 8 + t * 2) % 1;
      return [ph < duty ? 0.7 : -0.7];
    }
    return [0];
  }
  function drawScope(ctx, w, h, name, t, p) {
    const wv = WAVES[name] || WAVES.ckp;
    ctx.fillStyle = '#07130c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(74,222,128,0.18)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) { ctx.beginPath(); ctx.moveTo(i * w / 10, 26); ctx.lineTo(i * w / 10, h - 22); ctx.stroke(); }
    for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(0, 26 + i * (h - 48) / 8); ctx.lineTo(w, 26 + i * (h - 48) / 8); ctx.stroke(); }
    const mid = 26 + (h - 48) / 2;
    const amp = (h - 48) * 0.45;
    wv.ch.forEach((col, ci) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 360; i++) {
        const x = i / 360;
        const v = waveSample(name, x, t, p)[ci] || 0;
        const y = mid - v * amp + (wv.ch.length > 1 ? (ci === 0 ? -amp * 0.12 : amp * 0.12) : 0);
        if (i === 0) ctx.moveTo(x * w, y); else ctx.lineTo(x * w, y);
      }
      ctx.stroke();
    });
    ctx.fillStyle = '#0b2015';
    ctx.fillRect(0, 0, w, 24);
    ctx.fillRect(0, h - 20, w, 20);
    ctx.fillStyle = '#bbf7d0';
    ctx.font = '700 15px system-ui,sans-serif';
    ctx.fillText(wv.name, 8, 17);
    ctx.font = '600 13px system-ui,sans-serif';
    ctx.fillText(`${wv.unit}   ${wv.time}   ${p.rpm ? p.rpm + ' об/мин' : ''}`, 8, h - 6);
    ctx.fillStyle = p.fault ? '#f87171' : '#4ade80';
    ctx.fillText(p.fault ? 'ОТКЛОНЕНИЕ' : 'RUN', w - 104, 17);
  }
  function mountScope(api, cfg, isDisposed) {
    const T = api.THREE;
    return Promise.all([api.loadGLB('assets/models/real/oscilloscope.glb'), api.loadGLB('assets/models/real/multimeter.glb')]).then(([osc, meter]) => {
      if (isDisposed() || !api.root) return null;
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);

      // Осциллограф, экран — живая текстура
      const oscG = P.g('part_sc_scope');
      osc.rotation.y = 0.32;
      fit(T, osc, 1.75, 'y');
      place(T, osc, -0.2, BASE + 0.01, -0.2);
      oscG.add(osc);
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 400;
      const cx2 = cv.getContext('2d');
      const tex = new T.CanvasTexture(cv);
      let screenSet = false;
      osc.traverse((o) => {
        if (screenSet || !o.isMesh) return;
        let n = o;
        let hit = false;
        for (; n && n !== osc && !hit; n = n.parent) hit = /^Plane/.test(n.name || '');
        if (hit) {
          o.material = new T.MeshBasicMaterial({ map: tex, toneMapped: false });
          screenSet = true;
        }
      });
      P.def({ id: 'part_sc_scope', name: 'Цифровой осциллограф (2 канала)', cat: 'Измерения', spec: 'Полоса 25–100 МГц · Развёртка от 1 мкс/дел · Пробники ×1/×10', desc: 'Показывает, как напряжение меняется во времени: форму импульсов датчика, ШИМ, пакеты CAN. Мультиметр покажет только среднее — а осциллограф увидит пропавший зуб или «грязный» фронт.', exp: [-0.35, 0.25, 0] });

      // Мультиметр
      const mG = P.g('part_sc_meter');
      meter.rotation.set(PI / 2 - 0.5, 0.45, 0);
      fit(T, meter, 0.5);
      place(T, meter, -0.85, BASE + 0.01, 0.6);
      mG.add(meter);
      P.def({ id: 'part_sc_meter', name: 'Мультиметр', cat: 'Измерения', spec: 'V · Ω · A · Прозвонка · Частота', desc: 'Для статики: напряжение питания датчика (5 В опоры), сопротивление обмотки, целостность провода. Сигнал, который быстро меняется, мультиметр усредняет.', exp: [0.35, 0.15, 0.3] });

      // Задающий диск 60-2 и индуктивный датчик ДПКВ
      const wheelG = P.g('part_sc_wheel');
      const steel = std(T, 0x9aa4ae, 0.85, 0.35);
      const wheel = new T.Group();
      wheel.position.set(0.72, BASE + 0.42, -0.32);
      wheelG.add(wheel);
      const disc = mesh(T, new T.CylinderGeometry(0.28, 0.28, 0.05, 48), steel);
      disc.rotation.x = PI / 2;
      wheel.add(disc);
      const tGeo = new T.BoxGeometry(0.03, 0.045, 0.05);
      const teeth = new T.InstancedMesh(tGeo, steel, 58);
      const dm = new T.Object3D();
      for (let i = 0; i < 58; i++) {
        const a = (i / 60) * PI * 2;
        dm.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0);
        dm.rotation.set(0, 0, a - PI / 2);
        dm.updateMatrix();
        teeth.setMatrixAt(i, dm.matrix);
      }
      teeth.castShadow = true;
      wheel.add(teeth);
      wheel.add(mesh(T, new T.CylinderGeometry(0.05, 0.05, 0.12, 20), std(T, 0x475569, 0.7, 0.4)));
      wheel.children[wheel.children.length - 1].rotation.x = PI / 2;
      wheelG.add(mesh(T, new T.BoxGeometry(0.06, 0.32, 0.06), std(T, 0x334155, 0.6, 0.4), 0.72, BASE + 0.16, -0.36));
      P.def({ id: 'part_sc_wheel', name: 'Задающий диск 60-2 (на коленвале)', cat: 'Датчики', spec: '58 зубьев + пропуск 2 зубьев = метка ВМТ', desc: 'Пропуск двух зубьев — опорная точка: по ней ЭБУ узнаёт положение коленвала. Повреждённый зуб виден на осциллограмме как «провал» в гребёнке.', exp: [0.3, 0.2, -0.2] });

      const sensG = P.g('part_sc_sensor');
      const sens = mesh(T, new T.CylinderGeometry(0.035, 0.035, 0.22, 18), std(T, 0x111827, 0.2, 0.5), 0.72, BASE + 0.42 - 0.43, -0.32);
      sens.position.y = BASE + 0.42 - 0.3 - 0.13;
      sensG.add(sens);
      const sb = sens.position.clone();
      const probe = tube(T, [[sb.x, sb.y - 0.1, sb.z], [sb.x - 0.2, BASE + 0.03, sb.z + 0.2], [0.2, BASE + 0.03, 0.2], [-0.05, BASE + 0.25, -0.02]], 0.012, std(T, 0xfacc15, 0.1, 0.5));
      sensG.add(probe.mesh);
      P.def({ id: 'part_sc_sensor', name: 'Датчик положения коленвала (ДПКВ)', cat: 'Датчики', spec: 'Индуктивный: 2 провода, 500–1200 Ом · Холла: 3 провода (5 В, масса, сигнал)', desc: 'Индуктивный датчик сам вырабатывает переменное напряжение — чем выше обороты, тем больше амплитуда. Зазор до диска 0,5–1,5 мм.', exp: [0, -0.15, 0.3] });

      P.register();
      const flow = makeFlow(T, root, { sig: { curve: probe.curve, color: 0xfacc15, size: 0.014 } });
      const ctl = baseCtl(cfg.credit, null);
      const st = { wave: 'ckp', rpm: 800, fault: false, t: 0, duty: 0.5, trim: 0, camShift: 0 };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => Object.assign(st, o);
      ctl.hooks.waves = WAVES;
      let acc = 0;
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        wheel.rotation.z -= dt * (st.rpm / 60) * PI * 2 * 0.06 * k;
        flow.update(dt, 0.6 + st.rpm / 3000);
        acc += dt;
        if (acc > 1 / 30) {
          acc = 0;
          drawScope(cx2, cv.width, cv.height, st.wave, st.t, st);
          tex.needsUpdate = true;
        }
      };
      drawScope(cx2, cv.width, cv.height, st.wave, 0, st);
      tex.needsUpdate = true;
      ctl.hooks.studio = (f, on) => { st.rpm = on ? Math.round(300 + f * 5700) : 0; };
      ctl.view = viewAround(T, root, ['part_sc_scope', 'part_sc_meter', 'part_sc_wheel'], [0.9, 0.75, 3.0]);
      return ctl;
    });
  }

  // ───────────── Corvette C8 с электрикой ─────────────
  function mountCarElec(api, cfg, isDisposed) {
    const T = api.THREE;
    return api.loadGLB('assets/models/real/corvette-c8.glb').then((car) => {
      if (isDisposed() || !api.root) return null;
      const root = api.root;
      hidePost(root);
      const plate = root.getObjectByName('stand_plate');
      if (plate) plate.visible = false;
      const P = makeParts(api);
      car.rotation.y = PI;
      fit(T, car, 4.63);
      place(T, car, 0, 0, 0);
      const bb = new T.Box3().setFromObject(car);
      const L = bb.max.z;

      const paint = new T.MeshPhysicalMaterial({ color: 0xb91c1c, metalness: 0.6, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
      const lightMats = [];
      const nameOf = (o) => (o.name || '').replace(/_/g, ' ').toLowerCase();
      const meshes = [];
      car.traverse((o) => { if (o.isMesh) meshes.push(o); });
      const wheelMeshes = [];
      let steering = null;
      meshes.forEach((m) => {
        const n = nameOf(m);
        const chain = [];
        for (let p = m; p && p !== car; p = p.parent) chain.push(nameOf(p));
        const has = (re) => chain.some((x) => re.test(x));
        let id;
        if (/glass|windshield/.test(n)) id = 'car_glass';
        else if (/light|indicator/.test(n) && !has(/^left door|^right door/)) id = 'car_lights';
        else if (/brake caliper|brake disc|suspension/.test(n)) id = 'car_chassis';
        else if (has(/wheel$/) && !/steering/.test(n)) { id = 'car_wheels'; wheelMeshes.push(m); }
        else if (/^6 ?2l|engine bay/.test(n)) id = 'car_engine';
        else if (/^interior|^steering wheel|^speedo|^roof interior/.test(n)) { id = 'car_cabin'; if (/^steering wheel/.test(n)) steering = m; }
        else if (/body color/.test(n)) id = 'car_body';
        else id = 'car_trim';
        if (/body color/.test(n)) m.material = paint;
        else if (id === 'car_lights' && m.material) {
          m.material = m.material.clone();
          const red = /tail|brake light/.test(n);
          const amber = /indicator|turnlight/.test(n);
          m.material.emissive = new T.Color(red ? 0xef4444 : (amber ? 0xf59e0b : 0xe0f2fe));
          m.material.emissiveIntensity = 1.2;
          m.material.userData.live = true;
          lightMats.push({ m: m.material, red, amber });
        } else if (/brake caliper/.test(n)) m.material = std(T, 0xdc2626, 0.45, 0.25);
        P.g(id).attach(m);
      });
      P.def({ id: 'car_body', name: 'Кузов Corvette C8', cat: 'Кузов', spec: 'Стеклопластик и углепластик', desc: 'Включите «Рентген», чтобы увидеть проводку, блоки управления и датчики внутри.', exp: [0, 1.4, 0], shell: true });
      P.def({ id: 'car_glass', name: 'Остекление', cat: 'Кузов', spec: 'Обогрев заднего стекла — нагрузка 15–20 А', desc: 'Нити обогрева питаются через реле; обрыв нити ищут вольтметром вдоль неё.', exp: [0, 1.7, 0], shell: true });
      P.def({ id: 'car_trim', name: 'Обвес, двери, днище', cat: 'Кузов', spec: '', desc: 'Облицовка, двери, решётки и днище.', exp: [0, 0.6, 0], shell: true });
      P.def({ id: 'car_lights', name: 'Оптика: фары, ДХО, фонари, поворотники', cat: 'Свет', spec: 'LED · Управление BCM через ШИМ', desc: 'Светодиоды не выносят перегрева, поэтому яркость задают ШИМ: частое включение-выключение. Скважность 30 % — тусклый ДХО, 100 % — полный свет.', exp: [0, 0.4, 0] });
      P.def({ id: 'car_wheels', name: 'Колёса', cat: 'Ходовая', spec: '245/35 R19 · 305/30 R20', desc: 'Внутри ступиц — датчики скорости вращения колёс для ABS/ESP.', exp: [0, -0.2, 0] });
      P.def({ id: 'car_chassis', name: 'Тормоза и подвеска', cat: 'Ходовая', spec: '', desc: 'Тормозные механизмы и рычаги подвески.', exp: [0, -0.3, 0] });
      P.def({ id: 'car_cabin', name: 'Салон и приборная панель', cat: 'Салон', spec: 'Цифровая панель приборов — узел шины CAN', desc: 'Панель приборов получает скорость, обороты и ошибки по шине CAN.', exp: [0, 0.9, 0] });
      P.def({ id: 'car_engine', name: 'Двигатель V8 и моторный отсек', cat: 'Двигатель', spec: '6.2 л · Датчики ДПКВ, ДПРВ, ДМРВ, лямбда', desc: 'Двигателем управляет ЭБУ: читает датчики, считает топливо и угол зажигания.', exp: [0, 1.0, -0.4] });

      // Опорные точки по габаритам модели
      const cabB = new T.Box3();
      if (P.g('car_cabin').children.length) cabB.setFromObject(P.g('car_cabin')); else cabB.copy(bb);
      const engB = new T.Box3();
      if (P.g('car_engine').children.length) engB.setFromObject(P.g('car_engine')); else engB.set(new T.Vector3(-0.5, 0.4, -1.6), new T.Vector3(0.5, 1, -0.6));
      const engC = engB.getCenter(new T.Vector3());
      const dashZ = cabB.max.z - 0.25;
      const floorY = 0.42;
      const wheelPos = [];
      // Центры колёс: 4 кластера по знакам X и Z
      const quad = {};
      wheelMeshes.forEach((m) => {
        const c = new T.Box3().setFromObject(m).getCenter(new T.Vector3());
        const k = (c.x > 0 ? 'R' : 'L') + (c.z > 0 ? 'F' : 'B');
        (quad[k] = quad[k] || new T.Box3()).expandByPoint(c);
      });
      ['LF', 'RF', 'LB', 'RB'].forEach((k) => { if (quad[k]) wheelPos.push(quad[k].getCenter(new T.Vector3())); });
      if (wheelPos.length < 4) {
        wheelPos.length = 0;
        [[-0.8, 0.35, 1.35], [0.8, 0.35, 1.35], [-0.8, 0.38, -1.35], [0.8, 0.38, -1.35]].forEach((p) => wheelPos.push(new T.Vector3(...p)));
      }

      const box = (id, sx, sy, sz, color, x, y, z, mat) => {
        const m = mesh(T, new T.BoxGeometry(sx, sy, sz), mat || std(T, color, 0.35, 0.45), x, y, z);
        P.g(id).add(m);
        return m;
      };
      // АКБ и предохранители — в переднем багажнике
      const batPos = new T.Vector3(-0.42, 0.5, L - 0.95);
      box('el_battery', 0.34, 0.24, 0.22, 0x1f2937, batPos.x, batPos.y, batPos.z);
      box('el_battery', 0.06, 0.05, 0.06, 0xdc2626, batPos.x + 0.11, batPos.y + 0.14, batPos.z);
      P.def({ id: 'el_battery', name: 'АКБ 12 В', cat: 'Питание', spec: 'AGM · 60–70 А·ч', desc: 'Источник питания бортовой сети при выключенном двигателе. Утечка тока в покое — не больше 30–50 мА после засыпания блоков.', exp: [0, 0.6, 0.3] });
      const fusePos = new T.Vector3(0.38, 0.52, L - 0.95);
      box('el_fuses', 0.36, 0.1, 0.26, 0x334155, fusePos.x, fusePos.y, fusePos.z);
      for (let i = 0; i < 6; i++) box('el_fuses', 0.04, 0.05, 0.05, [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf97316, 0xa855f7][i], fusePos.x - 0.12 + i * 0.048, fusePos.y + 0.07, fusePos.z - 0.05);
      for (let i = 0; i < 3; i++) box('el_fuses', 0.06, 0.07, 0.06, 0x0f172a, fusePos.x - 0.1 + i * 0.09, fusePos.y + 0.08, fusePos.z + 0.07);
      P.def({ id: 'el_fuses', name: 'Блок предохранителей и реле', cat: 'Питание', spec: 'Предохранители 5–40 А · Реле 30/85/86/87', desc: 'Реле: слабый ток через обмотку 85–86 замыкает мощный контакт 30–87. Перегоревший предохранитель — следствие: сначала ищут замыкание, потом меняют предохранитель того же номинала.', exp: [0, 0.6, 0.3] });

      // ЭБУ двигателя, BCM, блок ABS, блок SRS, OBD, иммобилайзер
      const ecuPos = new T.Vector3(engC.x + 0.45, engB.max.y - 0.05, engC.z + 0.35);
      box('el_ecu', 0.3, 0.07, 0.24, 0x94a3b8, ecuPos.x, ecuPos.y, ecuPos.z, std(T, 0xa3aab3, 0.85, 0.3));
      box('el_ecu', 0.12, 0.05, 0.05, 0x111827, ecuPos.x, ecuPos.y + 0.03, ecuPos.z + 0.14);
      P.def({ id: 'el_ecu', name: 'ЭБУ двигателя (ECM)', cat: 'Блоки управления', spec: '32-бит · Шина CAN 500 кбит/с', desc: 'Читает датчики, управляет форсунками, катушками и дросселем. Хранит коды ошибок (DTC) и стоп-кадр (Freeze Frame).', exp: [0.3, 0.7, 0] });
      const bcmPos = new T.Vector3(0.25, floorY + 0.25, dashZ - 0.1);
      box('el_bcm', 0.26, 0.06, 0.2, 0x334155, bcmPos.x, bcmPos.y, bcmPos.z);
      P.def({ id: 'el_bcm', name: 'Блок управления кузовом (BCM)', cat: 'Блоки управления', spec: 'Свет, стеклоочистители, замки, стеклоподъёмники · CAN + LIN', desc: 'Включает свет и дворники, управляет замками. Медленные устройства (двери, зеркала, датчик дождя) подключены к нему по шине LIN.', exp: [0, 0.5, 0] });
      const absPos = new T.Vector3(0.5, 0.55, L - 1.25);
      box('el_abs', 0.22, 0.16, 0.18, 0x6b7280, absPos.x, absPos.y, absPos.z, std(T, 0x9ca3af, 0.8, 0.35));
      const sensMat = std(T, 0x111827, 0.2, 0.5);
      wheelPos.forEach((w) => {
        const s = mesh(T, new T.CylinderGeometry(0.025, 0.025, 0.1, 12), sensMat, w.x - Math.sign(w.x) * 0.16, w.y + 0.08, w.z + 0.05);
        s.rotation.z = PI / 2;
        P.g('el_abs').add(s);
      });
      P.def({ id: 'el_abs', name: 'ABS/ESP: гидроблок и 4 датчика колёс', cat: 'Безопасность', spec: 'Активные датчики: 7/14 мА · Пассивные: 1–2 кОм', desc: 'Датчики считают скорость каждого колеса по зубчатому/магнитному кольцу. Блок ABS при блокировке колеса сбрасывает и снова поднимает давление до 15 раз в секунду.', exp: [0, 0.3, 0] });
      const srsMat = std(T, 0xeab308, 0.1, 0.5);
      const swPos = steering ? new T.Box3().setFromObject(steering).getCenter(new T.Vector3()) : new T.Vector3(-0.38, 0.95, dashZ - 0.35);
      const srs1 = mesh(T, new T.CylinderGeometry(0.11, 0.11, 0.05, 24), srsMat, swPos.x, swPos.y, swPos.z);
      srs1.rotation.x = PI / 2 - 0.35;
      P.g('el_srs').add(srs1);
      box('el_srs', 0.3, 0.1, 0.12, 0xeab308, 0.38, 0.92, dashZ - 0.1, srsMat);
      box('el_srs', 0.14, 0.05, 0.12, 0xeab308, 0, floorY + 0.12, dashZ - 0.65, srsMat);
      P.def({ id: 'el_srs', name: 'SRS: подушки безопасности и блок SRS', cat: 'Безопасность', spec: 'Пиропатроны · Сопротивление цепи 2–3 Ом', desc: 'Перед работой — «−» АКБ и ждать не меньше 1–2 мин (разряд конденсатора блока). Пиропатроны НЕ прозванивают обычным мультиметром: ток тестера может их подорвать. Хранят подушкой вверх.', exp: [0, 0.6, 0] });
      const obdPos = new T.Vector3(-0.35, floorY + 0.2, dashZ - 0.05);
      box('el_obd', 0.09, 0.045, 0.04, 0x111827, obdPos.x, obdPos.y, obdPos.z);
      P.def({ id: 'el_obd', name: 'Диагностический разъём OBD-II', cat: 'Диагностика', spec: '16 пин: 4/5 масса, 16 +12 В, 6 CAN-H, 14 CAN-L, 7 K-Line', desc: 'Под рулём, не дальше 60 см от водителя. Сканер читает коды DTC (P0xxx — двигатель, C — шасси, B — кузов, U — сеть), стоп-кадр и текущие данные.', exp: [0, -0.2, 0.4] });
      const immoG = P.g('el_immo');
      const ring = mesh(T, new T.TorusGeometry(0.06, 0.012, 10, 28), std(T, 0x22d3ee, 0.4, 0.4, { emissive: 0x0891b2, emissiveIntensity: 0.4 }), swPos.x + 0.25, swPos.y - 0.12, swPos.z - 0.08);
      immoG.add(ring);
      immoG.add(mesh(T, new T.BoxGeometry(0.07, 0.025, 0.13), std(T, 0x0f172a, 0.3, 0.4), -0.15, floorY + 0.38, dashZ - 0.75));
      [[-0.85, 0.7, 0.1], [0.85, 0.7, 0.1], [0, 0.6, -0.6]].forEach((p) => immoG.add(mesh(T, new T.BoxGeometry(0.12, 0.03, 0.03), std(T, 0x0e7490, 0.4, 0.4), ...p)));
      P.def({ id: 'el_immo', name: 'Иммобилайзер и Keyless: антенны и ключ', cat: 'Доступ', spec: 'Транспондер 125 кГц · Радио 315/433 МГц', desc: 'Антенны в салоне и дверях ищут ключ (125 кГц), ключ отвечает по радио. Иммобилайзер обменивается с транспондером кодом и только потом разрешает ЭБУ запуск. Новый ключ прописывают сканером с PIN-кодом.', exp: [0, 0.5, 0] });

      // Проводка: силовая +12 В, CAN, LIN, свет
      const red = std(T, 0xdc2626, 0.15, 0.5);
      const can1 = std(T, 0xfacc15, 0.15, 0.5);
      const can2 = std(T, 0x22c55e, 0.15, 0.5);
      const linM = std(T, 0xa855f7, 0.15, 0.5);
      const pwr = tube(T, [batPos.clone().add(new T.Vector3(0.1, 0.12, 0)), fusePos.clone().add(new T.Vector3(-0.2, 0.05, 0)), [0.35, floorY + 0.05, dashZ - 0.2], [0.62, floorY, 0.2], [0.6, floorY + 0.1, engC.z + 0.6], ecuPos.clone().add(new T.Vector3(0.1, 0, 0.1))], 0.022, red);
      P.g('el_harness').add(pwr.mesh);
      const tailZ = bb.min.z + 0.2;
      const lampL = tube(T, [bcmPos, [-0.2, floorY + 0.1, dashZ], [-0.62, 0.62, L - 0.35]], 0.012, red);
      const lampR = tube(T, [bcmPos, [0.45, floorY + 0.15, dashZ + 0.1], [0.62, 0.62, L - 0.35]], 0.012, red);
      const lampB = tube(T, [bcmPos, [-0.55, floorY + 0.02, 0], [-0.55, 0.75, tailZ + 0.2], [0, 0.78, tailZ]], 0.012, red);
      [lampL, lampR, lampB].forEach((x) => P.g('el_harness').add(x.mesh));
      P.def({ id: 'el_harness', name: 'Силовая проводка +12 В и цепи света', cat: 'Проводка', spec: 'Красный — питание · Сечение 0,5–6 мм²', desc: 'Короткое замыкание ищут делением цепи: снимают предохранитель, вместо него ставят контрольную лампу и по очереди отключают разъёмы — лампа гаснет, когда отключён виновный участок.', exp: [0, -0.25, 0] });
      const canPts = [ecuPos, [0.55, floorY + 0.05, engC.z + 0.6], [0.55, floorY, 0], [0.3, floorY + 0.1, dashZ - 0.3], bcmPos, [-0.1, floorY + 0.25, dashZ - 0.1], obdPos, [-0.2, 0.85, dashZ - 0.25], [0.3, floorY + 0.3, dashZ + 0.15], absPos];
      const canH = tube(T, canPts.map((p) => (p.isVector3 ? p.clone() : new T.Vector3(...p)).add(new T.Vector3(0, 0.012, 0))), 0.008, can1);
      const canL = tube(T, canPts.map((p) => (p.isVector3 ? p.clone() : new T.Vector3(...p)).add(new T.Vector3(0, -0.012, 0))), 0.008, can2);
      P.g('el_can').add(canH.mesh, canL.mesh);
      P.def({ id: 'el_can', name: 'Шина CAN (витая пара CAN-H / CAN-L)', cat: 'Сети', spec: '500 кбит/с · 2 резистора по 120 Ом на концах → 60 Ом', desc: 'Блоки обмениваются сообщениями по двум скрученным проводам. Проверка: при выключенном зажигании между пинами 6 и 14 OBD — 60 Ом; CAN-H ≈ 2,5–3,5 В, CAN-L ≈ 1,5–2,5 В.', exp: [0, -0.15, 0] });
      const lin = tube(T, [bcmPos, [-0.2, floorY + 0.15, dashZ - 0.3], [-0.8, 0.72, 0.15], [-0.8, 0.7, -0.1]], 0.01, linM);
      const lin2 = tube(T, [bcmPos, [0.5, floorY + 0.2, dashZ - 0.3], [0.8, 0.72, 0.15], [0.8, 0.7, -0.1]], 0.01, linM);
      P.g('el_lin').add(lin.mesh, lin2.mesh);
      P.def({ id: 'el_lin', name: 'Шина LIN: двери, стеклоподъёмники, зеркала', cat: 'Сети', spec: 'Один провод · 19,2 кбит/с · Ведущий — BCM', desc: 'Дешёвая медленная шина для простых устройств: один ведущий блок опрашивает ведомых. Сигнал прыгает между 12 В и ≈ 1 В.', exp: [0, -0.1, 0] });

      P.register();
      const flow = makeFlow(T, root, {
        pwr: { curve: pwr.curve, color: 0xf87171, size: 0.02, density: 5 },
        lampL: { curve: lampL.curve, color: 0xfde68a, size: 0.015, density: 5 },
        lampR: { curve: lampR.curve, color: 0xfde68a, size: 0.015, density: 5 },
        lampB: { curve: lampB.curve, color: 0xfca5a5, size: 0.015, density: 4 },
        canH: { curve: canH.curve, color: 0xfde047, size: 0.014, density: 9, speed: 2.2 },
        canL: { curve: canL.curve, color: 0x4ade80, size: 0.014, density: 9, speed: 2.2 },
        lin: { curve: lin.curve, color: 0xd8b4fe, size: 0.014, density: 5, speed: 0.6 },
        lin2: { curve: lin2.curve, color: 0xd8b4fe, size: 0.014, density: 5, speed: 0.6 }
      });

      const ctl = baseCtl(cfg.credit, null);
      const st = { lights: 1, nets: { pwr: true, lamp: true, can: true, lin: true }, short: false };
      ctl.hooks.state = st;
      ctl.hooks.setLights = (k, which) => {
        st.lights = k;
        lightMats.forEach((x) => {
          const on = which === 'turn' ? x.amber : (which === 'brake' ? x.red : true);
          x.m.emissiveIntensity = on ? 0.05 + k * 1.6 : 0.05;
        });
      };
      ctl.hooks.setNet = (name, on, speed) => {
        const keys = name === 'lamp' ? ['lampL', 'lampR', 'lampB'] : (name === 'can' ? ['canH', 'canL'] : (name === 'lin' ? ['lin', 'lin2'] : [name]));
        keys.forEach((k) => flow.set(k, on, speed));
      };
      ctl.hooks.setCanFault = (f) => { flow.set('canL', !f, 2.2); flow.color('canH', f ? 0xf87171 : 0xfde047); };
      ctl.hooks.flowColor = (k, hex) => flow.color(k, hex);
      ctl.update = (dt, s) => flow.update(dt, s === undefined ? 1 : s);
      ctl.view = [[4.4, 2.6, 4.6], [0, 0.6, 0]];
      return ctl;
    });
  }

  // Пустой «промис» для процедурных стендов — тот же интерфейс, что у стендов с GLB
  function procedural(isDisposed, api, build) {
    return Promise.resolve().then(() => (isDisposed() || !api.root ? null : build()));
  }
  // Подпись на плоскости (наклейка, маркировка)
  function decal(T, w, h, px, draw, x, y, z, rx, ry) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: canvasLabel(T, px, Math.round(px * h / w), draw), roughness: 0.6, transparent: true }));
    m.position.set(x, y, z);
    m.rotation.set(rx || 0, ry || 0, 0);
    return m;
  }
  // Витая пара: две спирали вокруг общей оси (точки оси — массив [x,y,z])
  function twisted(T, axisPts, r, pitch, matA, matB, wireR) {
    const axis = new T.CatmullRomCurve3(axisPts.map((p) => new T.Vector3(...p)), false, 'catmullrom', 0.3);
    const len = axis.getLength();
    const n = Math.max(24, Math.round(len / pitch * 8));
    const a = [];
    const b = [];
    const up = new T.Vector3(0, 1, 0);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = axis.getPointAt(u);
      const tg = axis.getTangentAt(u);
      let side = new T.Vector3().crossVectors(tg, up);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize();
      const nrm = new T.Vector3().crossVectors(side, tg).normalize();
      const ang = (u * len / pitch) * PI * 2;
      const off = side.clone().multiplyScalar(Math.cos(ang) * r).addScaledVector(nrm, Math.sin(ang) * r);
      a.push(p.clone().add(off));
      b.push(p.clone().sub(off));
    }
    const mk = (pts, mat) => {
      const curve = new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
      const m = new T.Mesh(new T.TubeGeometry(curve, pts.length * 2, wireR || 0.008, 8, false), mat);
      m.castShadow = true;
      return { mesh: m, curve };
    };
    return { a: mk(a, matA), b: mk(b, matB), axis };
  }

  // ───────────── Реле, предохранители и цепь фары ─────────────
  // Цепь: АКБ → предохранитель F12 → клемма 30 реле → контакт 87 → фара → масса.
  // Управление: выключатель в салоне → 86, обмотка, 85 → масса. Реле показано в разрезе и крупно.
  function mountRelays(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const blackPl = std(T, 0x111827, 0.05, 0.55);
      const greyPl = std(T, 0x374151, 0.05, 0.6);
      const copper = std(T, 0xb45309, 0.9, 0.32);
      const brass = std(T, 0xd4a017, 0.85, 0.3);
      const steel = std(T, 0xaab4bf, 0.85, 0.32);
      const silver = std(T, 0xe5e7eb, 0.95, 0.2);
      const red = std(T, 0xdc2626, 0.1, 0.45);
      const blk = std(T, 0x0b0f17, 0.1, 0.5);
      const ylw = std(T, 0xeab308, 0.1, 0.5);
      const glass = () => new T.MeshPhysicalMaterial({ color: 0xe2e8f0, metalness: 0, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.28, depthWrite: false });

      // ── АКБ (компактная) ──
      const batG = P.g('part_rl_battery');
      const bx = -1.18;
      const bz = -0.42;
      batG.add(mesh(T, new T.BoxGeometry(0.42, 0.28, 0.26), std(T, 0x1f2937, 0.05, 0.55), bx, y0 + 0.14, bz));
      batG.add(mesh(T, new T.BoxGeometry(0.44, 0.03, 0.28), blackPl, bx, y0 + 0.295, bz));
      batG.add(mesh(T, new T.CylinderGeometry(0.025, 0.03, 0.05, 16), red, bx + 0.14, y0 + 0.33, bz + 0.05));
      batG.add(mesh(T, new T.CylinderGeometry(0.022, 0.027, 0.05, 16), blk, bx - 0.14, y0 + 0.33, bz + 0.05));
      batG.add(decal(T, 0.34, 0.12, 256, (c, w, h) => {
        c.fillStyle = '#1e3a8a'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#f8fafc'; c.font = '800 34px system-ui,sans-serif'; c.fillText('12V 60Ah', 20, 54);
        c.fillStyle = '#facc15'; c.fillRect(0, h - 14, w, 14);
      }, bx, y0 + 0.15, bz + 0.131));
      P.def({ id: 'part_rl_battery', name: 'АКБ 12 В — источник', cat: 'Питание', spec: 'Клемма 30 — постоянный «плюс» · 31 — масса', desc: 'Отсюда начинается любая цепь: «плюс» через предохранитель к потребителю, назад — через массу кузова к «минусу» АКБ.', exp: [-0.3, 0.2, -0.2] });

      // ── Монтажный блок: предохранители и реле ──
      const boxG = P.g('part_rl_box');
      const fbx = -0.5;
      const fbz = -0.25;
      const fbW = 0.74;
      const fbD = 0.5;
      boxG.add(mesh(T, new T.BoxGeometry(fbW, 0.12, fbD), blackPl, fbx, y0 + 0.06, fbz));
      boxG.add(mesh(T, new T.BoxGeometry(fbW - 0.04, 0.012, fbD - 0.04), greyPl, fbx, y0 + 0.124, fbz));
      boxG.add(decal(T, 0.5, 0.06, 512, (c, w, h) => {
        c.fillStyle = '#0b0f17'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#e2e8f0'; c.font = '800 34px system-ui,sans-serif'; c.fillText('МОНТАЖНЫЙ БЛОК · F1–F18 · K1–K3', 12, 44);
      }, fbx, y0 + 0.06, fbz + fbD / 2 + 0.002));
      P.def({ id: 'part_rl_box', name: 'Монтажный блок (блок предохранителей и реле)', cat: 'Защита', spec: 'Под капотом и в салоне · Схема — на крышке', desc: 'Все силовые цепи проходят через блок: каждая — через свой предохранитель, мощные потребители — ещё и через реле. Номер и номинал каждого гнезда напечатаны на крышке.', exp: [0, 0, 0] });

      const lidG = P.g('part_rl_lid');
      const lid = mesh(T, new T.BoxGeometry(fbW + 0.03, 0.17, fbD + 0.03), glass(), fbx, y0 + 0.2, fbz);
      lid.castShadow = false;
      lidG.add(lid);
      P.def({ id: 'part_rl_lid', name: 'Крышка блока', cat: 'Защита', spec: 'На обороте — схема гнёзд и пинцет', desc: 'Крышку защёлкивают плотно: влага в блоке — окисление клемм и «плавающие» неисправности.', exp: [0, 0.5, 0], shell: true });

      // Предохранители: 3 ряда по 6, цвет = номинал
      const fuseG = P.g('part_rl_fuses');
      const RATES = [[5, 0xd6b38a], [7.5, 0x8b5a2b], [10, 0xdc2626], [15, 0x2563eb], [20, 0xfacc15], [25, 0xe5e7eb], [30, 0x16a34a]];
      const fuseBody = new T.BoxGeometry(0.046, 0.07, 0.018);
      const fuseCap = new T.BoxGeometry(0.05, 0.014, 0.022);
      const fuseLeg = new T.BoxGeometry(0.01, 0.03, 0.006);
      let f12 = null;
      for (let r = 0; r < 3; r++) {
        for (let k = 0; k < 6; k++) {
          const idx = r * 6 + k;
          const rate = RATES[(idx * 3 + r) % RATES.length];
          const x = fbx - fbW / 2 + 0.07 + k * 0.066;
          const z = fbz - fbD / 2 + 0.09 + r * 0.075;
          const fg = new T.Group();
          fg.position.set(x, y0 + 0.165, z);
          const body = new T.Mesh(fuseBody, new T.MeshStandardMaterial({ color: rate[1], roughness: 0.35, transparent: true, opacity: 0.85 }));
          fg.add(body);
          fg.add(mesh(T, fuseCap, new T.MeshStandardMaterial({ color: rate[1], roughness: 0.45 }), 0, 0.04, 0));
          fg.add(mesh(T, fuseLeg, silver, -0.014, -0.045, 0), mesh(T, fuseLeg, silver, 0.014, -0.045, 0));
          // плавкая вставка — видна сквозь корпус
          const el = mesh(T, new T.BoxGeometry(0.026, 0.006, 0.004), silver.clone(), 0, 0.012, 0);
          fg.add(el);
          fuseG.add(fg);
          if (r === 1 && k === 2) f12 = { g: fg, el, body };
        }
      }
      fuseG.add(decal(T, 0.06, 0.022, 128, (c, w, h) => { c.fillStyle = '#facc15'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = '900 30px system-ui'; c.fillText('F12', 30, 34); }, f12.g.position.x, y0 + 0.131, f12.g.position.z + 0.032, -PI / 2));
      P.def({ id: 'part_rl_fuses', name: 'Плоские предохранители (Mini/ATO)', cat: 'Защита', spec: '5 А бежевый · 7,5 коричн. · 10 красный · 15 синий · 20 жёлтый · 25 белый · 30 зелёный', desc: 'Предохранитель защищает провод, а не потребитель: номинал подобран под сечение проводки. Целость проверяют, не вынимая, — щупами в «окошки» на верхней грани: на обеих сторонах должно быть 12 В. Жёлтая метка — F12 (цепь фар на стенде).', exp: [0, 0.35, 0] });

      // Маленькие реле в блоке (K1–K3)
      const kG = P.g('part_rl_minirelays');
      for (let i = 0; i < 3; i++) {
        const x = fbx + fbW / 2 - 0.1;
        const z = fbz - fbD / 2 + 0.1 + i * 0.15;
        kG.add(mesh(T, new T.BoxGeometry(0.12, 0.12, 0.12), blackPl, x, y0 + 0.19, z));
        kG.add(decal(T, 0.1, 0.1, 128, (c, w, h) => {
          c.fillStyle = '#111827'; c.fillRect(0, 0, w, h);
          c.strokeStyle = '#cbd5e1'; c.lineWidth = 3; c.strokeRect(8, 8, w - 16, h - 16);
          c.fillStyle = '#e2e8f0'; c.font = '800 26px system-ui'; c.fillText('K' + (i + 1), 44, 42);
          c.font = '600 18px system-ui'; c.fillText('12V 40A', 28, 92);
        }, x, y0 + 0.251, z, -PI / 2));
      }
      P.def({ id: 'part_rl_minirelays', name: 'Реле в блоке K1–K3', cat: 'Реле', spec: 'ISO Mini · 12 В · 20/40 А', desc: 'Такие же реле, как крупное на стенде: вентилятор, насос, обогрев стекла. Неисправное реле проверяют перестановкой с соседним таким же — если неисправность «переехала», виновато реле.', exp: [0.15, 0.4, 0] });

      // ── Крупное реле в разрезе ──
      const rx = 0.32;
      const rz = 0.0;
      const S = 1; // масштаб «в 4 раза крупнее реального»
      const sockG = P.g('part_rl_socket');
      sockG.add(mesh(T, new T.BoxGeometry(0.5, 0.06, 0.5), greyPl, rx, y0 + 0.03, rz));
      P.def({ id: 'part_rl_socket', name: 'Колодка реле', cat: 'Реле', spec: 'Гнёзда 30 · 85 · 86 · 87', desc: 'Контакты колодки со временем ослабевают и окисляются: реле щёлкает, а ток не проходит. Проверка — падение напряжения 30→87 под нагрузкой, норма до 0,2 В.', exp: [0, -0.1, 0] });

      const baseG = P.g('part_rl_base');
      const relY = y0 + 0.06;
      baseG.add(mesh(T, new T.BoxGeometry(0.44, 0.05, 0.44), blackPl, rx, relY + 0.025, rz));
      const PIN = { '30': [rx - 0.13, rz + 0.12], '87': [rx + 0.13, rz + 0.12], '85': [rx - 0.13, rz - 0.12], '86': [rx + 0.13, rz - 0.12] };
      Object.keys(PIN).forEach((k) => {
        const [x, z] = PIN[k];
        const wide = k === '30' || k === '87';
        baseG.add(mesh(T, new T.BoxGeometry(wide ? 0.06 : 0.045, 0.07, 0.012), brass, x, relY - 0.01, z));
      });
      baseG.add(decal(T, 0.4, 0.4, 256, (c, w, h) => {
        c.fillStyle = '#111827'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#facc15'; c.font = '900 40px system-ui';
        c.fillText('30', 18, 236); c.fillText('87', 190, 236); c.fillText('85', 18, 52); c.fillText('86', 190, 52);
        c.strokeStyle = '#64748b'; c.lineWidth = 3;
        c.strokeRect(96, 80, 64, 96);
        c.beginPath(); c.moveTo(60, 40); c.lineTo(96, 100); c.moveTo(196, 40); c.lineTo(160, 100); c.stroke();
      }, rx, relY + 0.0505, rz, -PI / 2));
      P.def({ id: 'part_rl_base', name: 'Основание реле и выводы', cat: 'Реле', spec: 'DIN 72552: 30 вход · 87 выход · 85/86 обмотка', desc: 'Силовые выводы 30 и 87 шире управляющих 85 и 86. Схема и номера нарисованы на корпусе реле — сверяйтесь с ней, а не с «похожим» реле.', exp: [0, -0.18, 0] });

      // Магнитопровод (ярмо) и сердечник
      const coilX = rx - 0.07;
      const yokeG = P.g('part_rl_yoke');
      yokeG.add(mesh(T, new T.BoxGeometry(0.2, 0.02, 0.12), steel, coilX - 0.01, relY + 0.06, rz));
      yokeG.add(mesh(T, new T.BoxGeometry(0.02, 0.3, 0.12), steel, coilX - 0.11, relY + 0.2, rz));
      const core = mesh(T, new T.CylinderGeometry(0.028, 0.028, 0.26, 20), steel, coilX, relY + 0.19, rz);
      yokeG.add(core);
      yokeG.add(mesh(T, new T.CylinderGeometry(0.04, 0.04, 0.012, 20), steel, coilX, relY + 0.325, rz));
      P.def({ id: 'part_rl_yoke', name: 'Сердечник и магнитопровод (ярмо)', cat: 'Реле', spec: 'Магнитомягкая сталь', desc: 'Когда по обмотке течёт ток, сердечник становится электромагнитом и притягивает якорь. Ярмо замыкает магнитный поток — чтобы хватило небольшого тока обмотки.', exp: [-0.18, 0.1, 0] });

      // Обмотка: катушка с витками
      const coilG = P.g('part_rl_coil');
      coilG.add(mesh(T, new T.CylinderGeometry(0.075, 0.075, 0.012, 28), greyPl, coilX, relY + 0.085, rz));
      coilG.add(mesh(T, new T.CylinderGeometry(0.075, 0.075, 0.012, 28), greyPl, coilX, relY + 0.305, rz));
      const coilMat = copper.clone();
      coilMat.userData.live = true;
      const winding = new T.Mesh(new T.CylinderGeometry(0.066, 0.066, 0.205, 28, 1, true), coilMat);
      winding.position.set(coilX, relY + 0.195, rz);
      coilG.add(winding);
      // витки — тонкие кольца для фактуры
      const ringGeo = new T.TorusGeometry(0.067, 0.0035, 6, 32);
      const rings = new T.InstancedMesh(ringGeo, coilMat, 28);
      const dm = new T.Object3D();
      for (let i = 0; i < 28; i++) {
        dm.position.set(coilX, relY + 0.098 + i * 0.0072, rz);
        dm.rotation.set(PI / 2, 0, 0);
        dm.updateMatrix();
        rings.setMatrixAt(i, dm.matrix);
      }
      rings.instanceMatrix.needsUpdate = true;
      coilG.add(rings);
      P.def({ id: 'part_rl_coil', name: 'Обмотка реле (85–86)', cat: 'Реле', spec: '≈ 70–90 Ом · ток ≈ 0,15 А · часто с диодом/резистором', desc: 'Слабый ток от кнопки течёт только через обмотку. Проверка: между 85 и 86 — 70–90 Ом; «OL» — обрыв обмотки. Диод внутри ставят от выброса напряжения при отключении — у таких реле важна полярность.', exp: [-0.12, 0.25, 0.12] });

      // Якорь — качается на ярме
      const armG = P.g('part_rl_armature');
      const armPivot = new T.Group();
      armPivot.position.set(coilX - 0.11, relY + 0.355, rz);
      armG.add(armPivot);
      armPivot.add(mesh(T, new T.BoxGeometry(0.2, 0.014, 0.1), steel, 0.1, 0, 0));
      armPivot.add(mesh(T, new T.BoxGeometry(0.016, 0.05, 0.1), steel, 0.005, -0.02, 0));
      // толкатель к подвижному контакту
      armPivot.add(mesh(T, new T.BoxGeometry(0.06, 0.012, 0.03), greyPl, 0.22, 0, 0));
      P.def({ id: 'part_rl_armature', name: 'Якорь', cat: 'Реле', spec: 'Ход ≈ 0,5 мм (на стенде увеличен)', desc: 'Притягивается к сердечнику и толкает подвижный контакт. Когда ток обмотки пропадает, возвратная пружина отводит якорь — контакт размыкается. Отсюда и щелчок реле.', exp: [0, 0.3, 0] });

      // Контакты: подвижная пластина от 30, неподвижный контакт 87
      const conG = P.g('part_rl_contacts');
      conG.add(mesh(T, new T.BoxGeometry(0.02, 0.24, 0.06), brass, rx + 0.17, relY + 0.17, rz + 0.07)); // стойка 87
      const fixedC = mesh(T, new T.CylinderGeometry(0.016, 0.016, 0.012, 16), silver.clone(), rx + 0.118, relY + 0.277, rz + 0.07);
      conG.add(mesh(T, new T.BoxGeometry(0.05, 0.016, 0.03), brass, rx + 0.148, relY + 0.277, rz + 0.07)); // кронштейн 87
      fixedC.rotation.z = PI / 2;
      conG.add(fixedC);
      conG.add(mesh(T, new T.BoxGeometry(0.02, 0.28, 0.06), brass, rx + 0.07, relY + 0.19, rz + 0.07)); // стойка 30
      const bladePivot = new T.Group();
      bladePivot.position.set(rx + 0.07, relY + 0.33, rz + 0.07);
      conG.add(bladePivot);
      bladePivot.add(mesh(T, new T.BoxGeometry(0.008, 0.08, 0.05), brass, 0.01, -0.04, 0));
      const movC = mesh(T, new T.CylinderGeometry(0.016, 0.016, 0.012, 16), silver.clone(), 0.022, -0.06, 0);
      movC.rotation.z = PI / 2;
      bladePivot.add(movC);
      const contactMat = movC.material;
      contactMat.userData.live = true;
      fixedC.material.userData.live = true;
      P.def({ id: 'part_rl_contacts', name: 'Силовые контакты 30 → 87', cat: 'Реле', spec: 'Серебряный сплав · до 40 А', desc: 'Через них идёт ток потребителя. Подгоревшие контакты дают падение напряжения: фара светит тускло, хотя реле щёлкает. Замер — вольтметр между 30 и 87 при включённой нагрузке.', exp: [0.18, 0.2, 0.1] });

      // Прозрачный кожух
      const covG = P.g('part_rl_cover');
      const cov = mesh(T, new T.BoxGeometry(0.44, 0.36, 0.44), glass(), rx, relY + 0.05 + 0.18, rz);
      cov.castShadow = false;
      covG.add(cov);
      P.def({ id: 'part_rl_cover', name: 'Кожух реле', cat: 'Реле', spec: 'На кожухе — схема и номера выводов', desc: 'Реле неразборное: при неисправности его меняют целиком. Кожух на стенде прозрачный, чтобы было видно, как работает механизм.', exp: [0, 0.6, 0], shell: true });

      // ── Фара ──
      const lampG = P.g('part_rl_lamp');
      const lx = 1.12;
      const lz = 0.0;
      const ly = y0 + 0.32;
      const housing = mesh(T, new T.CylinderGeometry(0.2, 0.15, 0.24, 32, 1, true), std(T, 0x1f2937, 0.4, 0.5, { side: T.DoubleSide }), lx, ly, lz);
      housing.rotation.x = PI / 2;
      lampG.add(housing);
      const refl = mesh(T, new T.SphereGeometry(0.19, 32, 16, 0, PI * 2, 0, PI / 2), std(T, 0xf1f5f9, 1, 0.08, { side: T.DoubleSide }), lx, ly, lz - 0.02);
      refl.rotation.x = -PI / 2;
      lampG.add(refl);
      const bulbMat = new T.MeshStandardMaterial({ color: 0xfff7d6, emissive: 0xffe08a, emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.9 });
      bulbMat.userData.live = true;
      lampG.add(mesh(T, new T.SphereGeometry(0.045, 20, 14), bulbMat, lx, ly, lz + 0.06));
      lampG.add(mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.08, 16), silver, lx, ly, lz - 0.01).rotateX(PI / 2));
      const lensMat = new T.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.04, transmission: 0.7, transparent: true, opacity: 0.35, emissive: 0xfff3c4, emissiveIntensity: 0, depthWrite: false });
      lensMat.userData.live = true;
      const lens = mesh(T, new T.CircleGeometry(0.2, 40), lensMat, lx, ly, lz + 0.121);
      lens.castShadow = false;
      lampG.add(lens);
      lampG.add(mesh(T, new T.BoxGeometry(0.06, 0.2, 0.06), steel, lx, y0 + 0.1, lz - 0.05));
      const beam = new T.PointLight(0xffe7a3, 0, 2.2, 2);
      beam.position.set(lx, ly, lz + 0.35);
      lampG.add(beam);
      P.def({ id: 'part_rl_lamp', name: 'Фара (лампа H7, 55 Вт)', cat: 'Потребитель', spec: '55 Вт / 13,2 В ≈ 4,2 А · сопротивление нити ≈ 0,3 Ом в холодном', desc: 'Потребитель, ради которого собрана цепь. Тусклый свет при щелчке реле — падение напряжения на контактах, разъёмах или плохая масса фары.', exp: [0.3, 0.1, 0.1] });

      // ── Выключатель в салоне ──
      const swG = P.g('part_rl_switch');
      const sx = -0.42;
      const sz = 0.55;
      swG.add(mesh(T, new T.BoxGeometry(0.3, 0.08, 0.2), std(T, 0x1e293b, 0.2, 0.5), sx, y0 + 0.04, sz));
      swG.add(decal(T, 0.26, 0.16, 256, (c, w, h) => {
        c.fillStyle = '#0f172a'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#94a3b8'; c.font = '700 22px system-ui'; c.fillText('ФАРЫ', 18, 34);
        c.fillStyle = '#e2e8f0'; c.font = '800 26px system-ui'; c.fillText('0', 40, 140); c.fillText('I', 200, 140);
      }, sx, y0 + 0.0805, sz, -PI / 2));
      const lever = new T.Group();
      lever.position.set(sx, y0 + 0.085, sz + 0.01);
      lever.add(mesh(T, new T.CylinderGeometry(0.012, 0.016, 0.12, 14), silver, 0, 0.06, 0));
      lever.add(mesh(T, new T.SphereGeometry(0.022, 14, 10), std(T, 0x0f172a, 0.2, 0.4), 0, 0.125, 0));
      swG.add(lever);
      P.def({ id: 'part_rl_switch', name: 'Выключатель света в салоне', cat: 'Управление', spec: 'Коммутирует только ток обмотки реле ≈ 0,15 А', desc: 'Благодаря реле через выключатель и тонкие провода в салоне идёт крошечный ток, а 4–20 А нагрузки — по короткому толстому проводу под капотом.', exp: [0, 0.2, 0.25] });

      // ── Контрольная лампа (пробник) ──
      const tlG = P.g('part_rl_testlamp');
      const tl = new T.Group();
      tl.position.set(-0.85, y0 + 0.03, 0.42);
      tl.rotation.set(0, 0.6, PI / 2 - 0.12);
      tlG.add(tl);
      tl.add(mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.22, 16), std(T, 0xf8fafc, 0.1, 0.3, { transparent: true, opacity: 0.55 }), 0, 0.11, 0));
      const tlBulbMat = new T.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xffb020, emissiveIntensity: 0, roughness: 0.2 });
      tlBulbMat.userData.live = true;
      tl.add(mesh(T, new T.SphereGeometry(0.02, 14, 10), tlBulbMat, 0, 0.13, 0));
      tl.add(mesh(T, new T.ConeGeometry(0.012, 0.09, 10), silver, 0, 0.265, 0));
      const tlTip = new T.Vector3();
      tl.updateMatrixWorld(true);
      tl.localToWorld(tlTip.set(0, 0, 0));
      const tlWire = tube(T, [tlTip, [tlTip.x - 0.08, y0 + 0.02, tlTip.z + 0.06], [fbx - 0.1, y0 + 0.03, fbz + fbD / 2 + 0.1], [f12.g.position.x - 0.012, y0 + 0.2, f12.g.position.z + 0.01]], 0.007, ylw);
      tlG.add(tlWire.mesh);
      P.def({ id: 'part_rl_testlamp', name: 'Контрольная лампа вместо предохранителя', cat: 'Диагностика', spec: 'Лампа 21 Вт ограничит ток КЗ до ≈ 1,7 А', desc: 'Ставится в гнездо сгоревшего предохранителя. Пока есть замыкание — горит. Отключая разъёмы по схеме, ищут момент, когда лампа погаснет: замыкание в последнем отключённом участке.', exp: [-0.2, 0.3, 0.2] });

      // ── Провода ──
      const wG = P.g('part_rl_wires');
      const fT = f12.g.position;
      const pinUp = (k) => new T.Vector3(PIN[k][0], y0 + 0.035, PIN[k][1]);
      const batP = new T.Vector3(bx + 0.14, y0 + 0.36, bz + 0.05);
      const batN = new T.Vector3(bx - 0.14, y0 + 0.36, bz + 0.05);
      // питание: АКБ+ → F12 → 30
      const pw1 = tube(T, [batP, [bx + 0.22, y0 + 0.4, bz + 0.06], [fT.x - 0.1, y0 + 0.3, fT.z - 0.04], [fT.x, y0 + 0.215, fT.z - 0.002]], 0.011, red);
      const pw2 = tube(T, [[fT.x + 0.01, y0 + 0.215, fT.z + 0.002], [fT.x + 0.12, y0 + 0.27, fT.z + 0.1], [fbx + fbW / 2 + 0.05, y0 + 0.05, rz + 0.18], pinUp('30').add(new T.Vector3(-0.27, 0, 0.06)), pinUp('30').add(new T.Vector3(-0.21, 0, 0))], 0.011, red);
      // нагрузка: 87 → фара
      const ld = tube(T, [pinUp('87').add(new T.Vector3(0.21, 0, 0)), [rx + 0.5, y0 + 0.03, rz + 0.12], [lx - 0.15, y0 + 0.05, lz - 0.1], [lx, ly - 0.02, lz - 0.14]], 0.01, std(T, 0xf59e0b, 0.1, 0.45));
      // масса фары → АКБ−
      const gn = tube(T, [[lx + 0.04, ly - 0.02, lz - 0.14], [lx + 0.15, y0 + 0.02, lz - 0.35], [0, y0 + 0.02, -0.68], [bx - 0.25, y0 + 0.05, bz - 0.12], batN], 0.01, blk);
      // управление: +15 → выключатель → 86, 85 → масса
      const ct = tube(T, [[sx + 0.08, y0 + 0.05, sz - 0.1], [sx + 0.3, y0 + 0.02, sz - 0.15], [rx + 0.35, y0 + 0.02, rz - 0.3], pinUp('86').add(new T.Vector3(0.21, 0, -0.04)), pinUp('86').add(new T.Vector3(0.21, 0, 0))], 0.006, std(T, 0x22c55e, 0.1, 0.45));
      const cg = tube(T, [pinUp('85').add(new T.Vector3(-0.21, 0, 0)), [rx - 0.35, y0 + 0.02, rz - 0.28], [-0.2, y0 + 0.02, -0.6], [bx - 0.15, y0 + 0.03, bz - 0.2]], 0.006, std(T, 0x6b7280, 0.1, 0.5));
      const c15 = tube(T, [[bx + 0.18, y0 + 0.3, bz + 0.1], [bx + 0.3, y0 + 0.06, bz + 0.4], [sx - 0.2, y0 + 0.03, sz], [sx - 0.15, y0 + 0.05, sz]], 0.006, std(T, 0xef4444, 0.1, 0.5));
      [pw1, pw2, ld, gn, ct, cg, c15].forEach((w) => wG.add(w.mesh));
      // переходники от колодки к проводам
      Object.keys(PIN).forEach((k) => {
        const p = pinUp(k);
        const dx = PIN[k][0] < rx ? -0.21 : 0.21;
        const t2 = tube(T, [[p.x, y0 + 0.01, p.z], [p.x + dx * 0.5, y0 + 0.02, p.z], [p.x + dx, y0 + 0.035, p.z]], k === '30' || k === '87' ? 0.011 : 0.006, k === '30' ? red : (k === '87' ? std(T, 0xf59e0b, 0.1, 0.45) : (k === '86' ? std(T, 0x22c55e, 0.1, 0.45) : std(T, 0x6b7280, 0.1, 0.5))));
        wG.add(t2.mesh);
      });
      P.def({ id: 'part_rl_wires', name: 'Проводка цепи фары', cat: 'Проводка', spec: 'Силовая 1,5–2,5 мм² · управление 0,5 мм²', desc: 'Красный — «плюс» от АКБ через F12 на 30, оранжевый — 87 → фара, чёрный — масса, зелёный — от выключателя на 86, серый — 85 на массу.', exp: [0, -0.05, 0] });

      P.register();
      const flow = makeFlow(T, root, {
        pw1: { curve: pw1.curve, color: 0xf87171, size: 0.014, density: 9 },
        pw2: { curve: pw2.curve, color: 0xf87171, size: 0.014, density: 9 },
        ld: { curve: ld.curve, color: 0xfbbf24, size: 0.014, density: 9 },
        gn: { curve: gn.curve, color: 0x60a5fa, size: 0.012, density: 6 },
        c15: { curve: c15.curve, color: 0x86efac, size: 0.009, density: 6, speed: 0.6 },
        ct: { curve: ct.curve, color: 0x86efac, size: 0.009, density: 6, speed: 0.6 },
        cg: { curve: cg.curve, color: 0x93c5fd, size: 0.009, density: 6, speed: 0.6 },
        tl: { curve: tlWire.curve, color: 0xfbbf24, size: 0.01, density: 7 }
      });

      const ctl = baseCtl(cfg.credit, null);
      const st = { on: true, short: false, testLamp: false, bright: 1, arm: 0, sw: 0, t: 0, blown: false, burnT: 0, weakContact: false };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => Object.assign(st, o);
      const elMat = f12.el.material;
      elMat.userData.live = true;
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        st.blown = st.short;
        const energised = st.on; // обмотка питается от выключателя, не через F12
        // плавный ход якоря и рычажка
        st.arm += ((energised ? 1 : 0) - st.arm) * Math.min(1, dt * 14);
        st.sw += ((st.on ? 1 : 0) - st.sw) * Math.min(1, dt * 10);
        armPivot.rotation.z = 0.16 - st.arm * 0.16;
        bladePivot.rotation.z = st.arm * 0.25;
        lever.rotation.z = 0.45 - st.sw * 0.9;
        const closed = st.arm > 0.92;
        const loadOn = closed && energised && !st.blown;
        const lampK = loadOn ? st.bright * (st.weakContact ? 0.35 : 1) : 0;
        bulbMat.emissiveIntensity = lampK * 2.4;
        lensMat.emissiveIntensity = lampK * 0.45;
        beam.intensity = lampK * 2.2;
        coilMat.emissive.setHex(0x22d3ee);
        coilMat.emissiveIntensity = energised ? 0.22 + 0.06 * Math.sin(st.t * 8) : 0;
        contactMat.emissive.setHex(st.weakContact ? 0xff4d00 : 0xffe08a);
        contactMat.emissiveIntensity = loadOn ? (st.weakContact ? 0.9 : 0.25) : 0;
        fixedC.material.emissive.copy(contactMat.emissive);
        fixedC.material.emissiveIntensity = contactMat.emissiveIntensity;
        // сгоревшая вставка F12 и контрольная лампа
        elMat.color.setHex(st.blown ? 0x1f1f1f : 0xe5e7eb);
        elMat.emissive.setHex(st.blown ? 0xff2d00 : 0);
        elMat.emissiveIntensity = st.blown ? 0.25 + 0.2 * Math.sin(st.t * 3) : 0;
        f12.el.scale.x = st.blown ? 0.35 : 1;
        const tlOn = st.testLamp && st.short;
        tlBulbMat.emissiveIntensity = tlOn ? 2.2 : 0;
        // токи
        const sp = 0.5 + st.bright;
        flow.set('pw1', st.on && (!st.blown || st.testLamp), st.short ? 2.4 : sp);
        flow.set('pw2', loadOn, sp);
        flow.set('ld', loadOn, sp);
        flow.set('gn', loadOn, sp);
        flow.set('c15', st.on, 0.6);
        flow.set('ct', st.on, 0.6);
        flow.set('cg', st.on, 0.6);
        flow.set('tl', tlOn, 1.6);
        flow.color('pw1', st.short ? 0xff2d2d : 0xf87171);
        flow.update(dt, k);
      };
      ctl.hooks.studio = (f, on) => { st.on = on; st.bright = 0.3 + f * 0.7; };
      ctl.view = viewAround(T, root, ['part_rl_box', 'part_rl_cover', 'part_rl_lamp', 'part_rl_switch'], [0.55, 0.95, 1.55]);
      return ctl;
    });
  }

  // ───────────── Шина CAN, разъём OBD-II, сканер и LIN ─────────────
  // Магистраль CAN (витая пара) от ЭБУ двигателя до панели приборов, ответвления к ABS и BCM,
  // терминаторы 120 Ом на концах, разъём OBD-II со сканером и шина LIN от BCM к двери.
  function drawScanner(c, w, h, st) {
    c.fillStyle = '#04110b';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#0f2a1d';
    c.fillRect(0, 0, w, 34);
    c.fillStyle = '#bbf7d0';
    c.font = '800 20px system-ui,sans-serif';
    const titles = { obd: 'OBD-II · ECM', live: 'ДАННЫЕ · ECM', scope: 'CAN-H / CAN-L · 2 канала', lin: 'LIN · BCM → дверь' };
    c.fillText(titles[st.screen] || 'СКАНЕР', 10, 24);
    const bad = st.fault !== 'none';
    c.fillStyle = bad ? '#f87171' : '#4ade80';
    c.fillText(bad ? '● СВЯЗЬ' : '● 500k', w - 112, 24);
    if (st.screen === 'scope' || st.screen === 'lin') {
      c.strokeStyle = 'rgba(74,222,128,.16)';
      c.lineWidth = 1;
      for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(i * w / 10, 40); c.lineTo(i * w / 10, h - 8); c.stroke(); }
      for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, 40 + i * (h - 48) / 6); c.lineTo(w, 40 + i * (h - 48) / 6); c.stroke(); }
      const top = 44;
      const span = h - 56;
      const vy = (v, max) => top + span * (1 - v / max);
      // псевдослучайные биты кадра, сдвигаются во времени
      const bit = (i) => ((Math.sin(i * 12.9898 + Math.floor(st.t * 6) * 78.233) * 43758.5453) % 1 + 1) % 1 > 0.45;
      if (st.screen === 'scope') {
        const lines = [['#facc15', 'H'], ['#4ade80', 'L']];
        lines.forEach(([col, which]) => {
          c.strokeStyle = col;
          c.lineWidth = 2.6;
          c.beginPath();
          for (let x = 0; x <= w; x += 2) {
            const i = Math.floor((x + st.t * 240) / 14);
            const dom = bit(i);
            let v;
            if (which === 'H') v = st.fault === 'shortHL' ? 2.5 : (dom ? 3.5 : 2.5);
            else v = st.fault === 'cutL' ? 0.1 : (st.fault === 'shortHL' ? 2.5 : (dom ? 1.5 : 2.5));
            if (st.fault === 'noTerm' && dom) v += which === 'H' ? 0.4 * Math.sin(x * 0.9) : -0.4 * Math.sin(x * 0.9);
            const y = vy(v, 5);
            if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
          }
          c.stroke();
        });
        c.fillStyle = '#94a3b8';
        c.font = '600 14px system-ui';
        c.fillText('1 В/дел · 10 мкс/дел', 10, h - 12);
      } else {
        c.strokeStyle = '#c084fc';
        c.lineWidth = 2.6;
        c.beginPath();
        for (let x = 0; x <= w; x += 2) {
          const i = Math.floor((x + st.t * 60) / 18);
          const v = st.linCut ? 12 : (bit(i) ? 12 : 1);
          const y = vy(v, 14);
          if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = '#94a3b8';
        c.font = '600 14px system-ui';
        c.fillText('5 В/дел · 200 мкс/дел · 19,2 кбит/с', 10, h - 12);
      }
      return;
    }
    c.font = '700 19px system-ui,sans-serif';
    const rows = st.screen === 'live'
      ? [['Обороты', Math.round(780 + 30 * Math.sin(st.t * 2)) + ' об/мин'], ['t° ОЖ', '91 °C'], ['Скорость', '0 км/ч'], ['Напряжение', '14,1 В'], ['STFT', (st.dtc ? '+9' : '+1') + ' %']]
      : (st.dtc ? [['P0302', 'Пропуски, цил. 2'], ['Статус', 'подтверждён'], ['Freeze', '2140 об/мин'], ['', ''], ['[Стереть]  [Данные]', '']]
        : (st.fault !== 'none' ? [['U0100', 'Нет связи с ECM'], ['U0121', 'Нет связи с ABS'], ['C1201', 'Блок ABS'], ['', ''], ['Проверьте шину CAN', '']] : [['Ошибок нет', ''], ['ECM', 'на связи'], ['ABS', 'на связи'], ['BCM', 'на связи'], ['Панель', 'на связи']]));
    rows.forEach((r, i) => {
      const y = 70 + i * 34;
      c.fillStyle = /^[PUCB]\d/.test(r[0]) ? '#fca5a5' : '#bbf7d0';
      c.fillText(r[0], 14, y);
      c.fillStyle = '#e2e8f0';
      c.fillText(r[1], w * 0.44, y);
    });
  }
  function drawCluster(c, w, h, st) {
    c.fillStyle = '#020617';
    c.fillRect(0, 0, w, h);
    const g = (cx, val, max, label) => {
      const cy = h * 0.58;
      const r = h * 0.38;
      c.strokeStyle = '#1e293b'; c.lineWidth = 12;
      c.beginPath(); c.arc(cx, cy, r, PI * 0.8, PI * 2.2); c.stroke();
      c.strokeStyle = '#38bdf8';
      c.beginPath(); c.arc(cx, cy, r, PI * 0.8, PI * 0.8 + PI * 1.4 * Math.min(1, val / max)); c.stroke();
      c.fillStyle = '#e2e8f0'; c.font = '800 34px system-ui'; c.textAlign = 'center';
      c.fillText(String(Math.round(val)), cx, cy + 10);
      c.font = '600 15px system-ui'; c.fillStyle = '#94a3b8'; c.fillText(label, cx, cy + 34);
      c.textAlign = 'left';
    };
    const lost = st.fault !== 'none';
    g(w * 0.25, lost ? 0 : 780 + 30 * Math.sin(st.t * 2), 7000, 'об/мин');
    g(w * 0.75, 0, 260, 'км/ч');
    // лампы ошибок
    const lamps = [['CHECK', lost || st.dtc, '#f59e0b'], ['ABS', lost, '#f59e0b'], ['ESP', lost, '#f59e0b'], ['⚡', false, '#ef4444']];
    lamps.forEach((l, i) => {
      c.fillStyle = l[1] ? l[2] : '#1e293b';
      c.font = '900 18px system-ui';
      c.fillText(l[0], w * 0.36 + i * 46, 30);
    });
  }
  function mountCan(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const alu = std(T, 0xc0c7cf, 0.8, 0.32);
      const darkAl = std(T, 0x4b5563, 0.7, 0.4);
      const blackPl = std(T, 0x111827, 0.05, 0.55);
      const greyPl = std(T, 0x334155, 0.1, 0.55);
      const gold = std(T, 0xd4a017, 0.9, 0.25);
      const yel = std(T, 0xfacc15, 0.15, 0.45);
      const grn = std(T, 0x22c55e, 0.15, 0.45);
      const purple = std(T, 0xa855f7, 0.15, 0.45);
      const zB = -0.12; // ось магистрали
      const yB = y0 + 0.03;
      const nodes = [];

      // Блок управления: корпус, рёбра, разъём, наклейка
      function ecuBox(id, x, z, w, d, label, sub, metal) {
        const g = P.g(id);
        g.add(mesh(T, new T.BoxGeometry(w, 0.1, d), metal ? alu : blackPl, x, y0 + 0.05, z));
        if (metal) for (let i = 0; i < 6; i++) g.add(mesh(T, new T.BoxGeometry(w * 0.9, 0.03, 0.01), alu, x, y0 + 0.115, z - d * 0.4 + i * d * 0.16));
        g.add(mesh(T, new T.BoxGeometry(w * 0.55, 0.07, 0.06), greyPl, x, y0 + 0.06, z + d / 2 + 0.03));
        g.add(decal(T, w * 0.8, 0.075, 256, (c, cw, ch) => {
          c.fillStyle = metal ? '#e5e7eb' : '#0f172a'; c.fillRect(0, 0, cw, ch);
          c.fillStyle = metal ? '#0f172a' : '#e2e8f0'; c.font = '900 30px system-ui'; c.fillText(label, 10, 34);
          c.font = '600 18px system-ui'; c.fillText(sub, 10, ch - 10);
        }, x, y0 + (metal ? 0.131 : 0.101), z, -PI / 2));
        nodes.push({ id, x, z: z + d / 2 + 0.06 });
        return g;
      }

      // ── Узлы сети ──
      ecuBox('part_can_ecm', -1.05, -0.5, 0.42, 0.3, 'ECM', 'ЭБУ двигателя · узел 1', true);
      P.def({ id: 'part_can_ecm', name: 'ЭБУ двигателя (ECM)', cat: 'Узлы CAN', spec: 'Узел на конце шины · внутри терминатор 120 Ом', desc: 'Самый «разговорчивый» блок: каждые 10–20 мс рассылает обороты, температуру, положение педали. Если ECM молчит, остальные блоки пишут U0100 «нет связи с ECM».', exp: [-0.3, 0.2, -0.2] });

      const absG = P.g('part_can_abs');
      const ax = -0.38;
      const az = -0.52;
      absG.add(mesh(T, new T.BoxGeometry(0.3, 0.2, 0.22), alu, ax, y0 + 0.1, az));
      const motor = mesh(T, new T.CylinderGeometry(0.07, 0.07, 0.14, 24), darkAl, ax, y0 + 0.27, az);
      absG.add(motor);
      for (let i = 0; i < 6; i++) absG.add(mesh(T, new T.CylinderGeometry(0.014, 0.014, 0.04, 10), gold, ax - 0.11 + (i % 3) * 0.11, y0 + 0.22, az - 0.06 + Math.floor(i / 3) * 0.12));
      absG.add(mesh(T, new T.BoxGeometry(0.3, 0.08, 0.06), blackPl, ax, y0 + 0.1, az + 0.14));
      nodes.push({ id: 'part_can_abs', x: ax, z: az + 0.18 });
      P.def({ id: 'part_can_abs', name: 'Блок ABS/ESP с гидромодулем', cat: 'Узлы CAN', spec: 'Электронный блок + клапаны + насос', desc: 'Скорости колёс уходят по CAN в ECM, панель приборов и BCM. Пропала связь с ABS — на панели загорятся ABS и ESP, а спидометр может «упасть» в ноль.', exp: [0, 0.3, -0.2] });

      ecuBox('part_can_bcm', 0.32, -0.5, 0.4, 0.28, 'BCM', 'Блок кузова · шлюз LIN', false);
      P.def({ id: 'part_can_bcm', name: 'Блок управления кузовом (BCM)', cat: 'Узлы CAN', spec: 'CAN 500k + ведущий шины LIN', desc: 'Свет, замки, дворники. Это ещё и шлюз: команды с CAN переводит на медленную шину LIN для дверей и зеркал.', exp: [0.1, 0.3, -0.2] });

      // Панель приборов с живым экраном
      const ipcG = P.g('part_can_ipc');
      const ix = 1.05;
      const iz = -0.46;
      ipcG.add(mesh(T, new T.BoxGeometry(0.5, 0.26, 0.12), blackPl, ix, y0 + 0.16, iz));
      ipcG.add(mesh(T, new T.BoxGeometry(0.54, 0.05, 0.16), blackPl, ix, y0 + 0.31, iz - 0.01));
      const clCv = document.createElement('canvas');
      clCv.width = 512;
      clCv.height = 220;
      const clTex = new T.CanvasTexture(clCv);
      const clScr = new T.Mesh(new T.PlaneGeometry(0.44, 0.19), new T.MeshBasicMaterial({ map: clTex, toneMapped: false }));
      clScr.position.set(ix, y0 + 0.16, iz + 0.061);
      ipcG.add(clScr);
      ipcG.add(mesh(T, new T.BoxGeometry(0.2, 0.06, 0.08), greyPl, ix, y0 + 0.06, iz + 0.1));
      nodes.push({ id: 'part_can_ipc', x: ix, z: iz + 0.14 });
      P.def({ id: 'part_can_ipc', name: 'Панель приборов', cat: 'Узлы CAN', spec: 'Узел на конце шины · терминатор 120 Ом', desc: 'Ничего не измеряет сама: обороты, скорость и лампы ошибок получает сообщениями по CAN. «Мёртвые» стрелки и горящие ABS/ESP — первый признак проблем с шиной.', exp: [0.3, 0.25, -0.2] });

      // ── Магистраль CAN: витая пара ──
      const pairG = P.g('part_can_pair');
      const xs = [-1.05, 1.05];
      const trunk = twisted(T, [[xs[0], yB, zB], [-0.5, yB, zB + 0.01], [0, yB, zB], [0.5, yB, zB - 0.01], [xs[1], yB, zB]], 0.011, 0.07, yel, grn, 0.0075);
      pairG.add(trunk.a.mesh, trunk.b.mesh);
      // ответвления к блокам
      const stubs = {};
      nodes.forEach((n) => {
        const tw = twisted(T, [[n.x, yB, zB], [n.x, yB + 0.005, (zB + n.z) / 2], [n.x, y0 + 0.06, n.z]], 0.009, 0.06, yel, grn, 0.0065);
        pairG.add(tw.a.mesh, tw.b.mesh);
        stubs[n.id] = tw;
      });
      P.def({ id: 'part_can_pair', name: 'Витая пара CAN-High / CAN-Low', cat: 'Шина CAN', spec: '500 кбит/с · жёлтый — CAN-H · зелёный — CAN-L · ~30 витков на метр', desc: 'Провода скручены, чтобы помехи наводились на оба одинаково — приёмник смотрит на разницу напряжений и помеху не замечает. При ремонте шаг скрутки сохраняют, не раскручивая больше 5 см.', exp: [0, 0.12, 0.1] });

      // ── Терминаторы 120 Ом на концах ──
      const termG = P.g('part_can_term');
      const resBody = new T.CylinderGeometry(0.022, 0.022, 0.09, 18);
      const bandGeo = new T.CylinderGeometry(0.0235, 0.0235, 0.008, 18);
      [xs[0] - 0.12, xs[1] + 0.12].forEach((x) => {
        const r = mesh(T, resBody, std(T, 0xd6c6a5, 0.05, 0.6), x, yB + 0.03, zB);
        r.rotation.z = PI / 2;
        termG.add(r);
        // коричневый-красный-коричневый = 120
        [0x7c2d12, 0xdc2626, 0x7c2d12, 0xd4a017].forEach((col, i) => {
          const b = mesh(T, bandGeo, std(T, col, 0.2, 0.5), x - 0.03 + i * 0.018, yB + 0.03, zB);
          b.rotation.z = PI / 2;
          termG.add(b);
        });
        [-1, 1].forEach((s) => {
          const lead = tube(T, [[x + s * 0.045, yB + 0.03, zB], [x + s * 0.08, yB + 0.02, zB + s * 0.01], [x + s * 0.12, yB, zB]], 0.004, std(T, 0xcbd5e1, 0.9, 0.3));
          termG.add(lead.mesh);
        });
      });
      P.def({ id: 'part_can_term', name: 'Терминаторы 120 Ом (на обоих концах)', cat: 'Шина CAN', spec: '2 × 120 Ом параллельно = 60 Ом между CAN-H и CAN-L', desc: 'Гасят отражения сигнала на концах линии. На стенде показаны снаружи, в машине они внутри крайних блоков. Замер на выключенном зажигании между пинами 6 и 14 OBD: 60 Ом — норма, 120 Ом — нет одного резистора или обрыв ветки, около 0 — замыкание H на L.', exp: [0, 0.25, 0] });

      // ── Разъём OBD-II ──
      const obdG = P.g('part_can_obd');
      const ox = -0.05;
      const oz = 0.28;
      const oy = y0 + 0.2;
      const shape = new T.Shape();
      shape.moveTo(-0.17, 0.05); shape.lineTo(0.17, 0.05); shape.lineTo(0.14, -0.05); shape.lineTo(-0.14, -0.05); shape.closePath();
      const hole = new T.Path();
      hole.moveTo(-0.15, 0.04); hole.lineTo(0.15, 0.04); hole.lineTo(0.125, -0.04); hole.lineTo(-0.125, -0.04); hole.closePath();
      shape.holes.push(hole);
      const shell = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }), blackPl);
      shell.position.set(ox, oy, oz - 0.08);
      obdG.add(shell);
      const inner = new T.Mesh(new T.ShapeGeometry((() => { const s = new T.Shape(); s.moveTo(-0.15, 0.04); s.lineTo(0.15, 0.04); s.lineTo(0.125, -0.04); s.lineTo(-0.125, -0.04); s.closePath(); return s; })()), std(T, 0x1f2937, 0.05, 0.7));
      inner.position.set(ox, oy, oz - 0.06);
      obdG.add(inner);
      // 16 пинов: верхний ряд 1–8, нижний 9–16; задействованные — золото
      const used = { 4: 1, 5: 1, 6: 1, 7: 1, 14: 1, 16: 1 };
      for (let i = 1; i <= 16; i++) {
        const row = i <= 8 ? 0 : 1;
        const col = (i - 1) % 8;
        const px = ox - 0.105 + col * 0.03;
        const py = oy + (row === 0 ? 0.017 : -0.017);
        obdG.add(mesh(T, new T.BoxGeometry(0.011, 0.016, 0.03), used[i] ? gold : std(T, 0x4b5563, 0.5, 0.5), px, py, oz - 0.045));
      }
      obdG.add(decal(T, 0.34, 0.09, 512, (c, w, h) => {
        c.fillStyle = '#0b1220'; c.fillRect(0, 0, w, h);
        c.font = '800 22px system-ui';
        for (let i = 1; i <= 16; i++) {
          const row = i <= 8 ? 0 : 1;
          const col = (i - 1) % 8;
          c.fillStyle = used[i] ? '#facc15' : '#64748b';
          c.fillText(String(i), 70 + col * 47, row ? 118 : 30);
        }
        c.fillStyle = '#e2e8f0'; c.font = '700 20px system-ui';
        c.fillText('4/5 масса · 6 CAN-H · 14 CAN-L · 7 K-Line · 16 +12 В', 10, 76);
      }, ox, oy - 0.1, oz + 0.002));
      obdG.add(mesh(T, new T.BoxGeometry(0.08, oy - 0.05 - y0, 0.06), greyPl, ox, y0 + (oy - 0.05 - y0) / 2, oz - 0.1));
      P.def({ id: 'part_can_obd', name: 'Диагностический разъём OBD-II (J1962)', cat: 'Диагностика', spec: '16 пин · 4/5 масса · 6 CAN-H · 14 CAN-L · 7 K-Line · 16 +12 В', desc: 'Стандартный разъём под рулём. Через него подключают сканер, им же удобно измерять шину: сопротивление 6–14 (60 Ом), напряжения CAN-H ≈ 2,5–3,5 В и CAN-L ≈ 1,5–2,5 В относительно пина 4.', exp: [0, 0.15, 0.3] });
      // ответвление шины к OBD
      const obdStub = twisted(T, [[ox, yB, zB], [ox, yB, (zB + oz) / 2], [ox, y0 + 0.03, oz - 0.14]], 0.009, 0.06, yel, grn, 0.0065);
      pairG.add(obdStub.a.mesh, obdStub.b.mesh);

      // ── Сканер ──
      const scG = P.g('part_can_scanner');
      const scan = new T.Group();
      scan.position.set(0.55, y0 + 0.02, 0.52);
      scan.rotation.set(-1.05, -0.35, 0, 'YXZ');
      scG.add(scan);
      scan.add(mesh(T, new T.BoxGeometry(0.38, 0.5, 0.05), std(T, 0xea580c, 0.1, 0.5), 0, 0.25, 0));
      scan.add(mesh(T, new T.BoxGeometry(0.32, 0.26, 0.012), std(T, 0x0b0f17, 0.2, 0.4), 0, 0.33, 0.026));
      const scCv = document.createElement('canvas');
      scCv.width = 420;
      scCv.height = 330;
      const scTex = new T.CanvasTexture(scCv);
      const scScr = new T.Mesh(new T.PlaneGeometry(0.3, 0.235), new T.MeshBasicMaterial({ map: scTex, toneMapped: false }));
      scScr.position.set(0, 0.33, 0.033);
      scan.add(scScr);
      for (let i = 0; i < 4; i++) scan.add(mesh(T, new T.CylinderGeometry(0.022, 0.022, 0.012, 16), std(T, 0x1f2937, 0.2, 0.5), -0.11 + i * 0.073, 0.11, 0.028).rotateX(PI / 2));
      scan.updateMatrixWorld(true);
      const scBottom = scan.localToWorld(new T.Vector3(0, 0, 0));
      const scCable = tube(T, [scBottom, [scBottom.x - 0.1, y0 + 0.02, scBottom.z - 0.05], [ox + 0.15, y0 + 0.03, oz + 0.15], [ox, oy, oz + 0.06], [ox, oy, oz + 0.01]], 0.012, std(T, 0x111827, 0.1, 0.6));
      scG.add(scCable.mesh);
      scG.add(mesh(T, new T.BoxGeometry(0.28, 0.08, 0.06), std(T, 0x1f2937, 0.1, 0.5), ox, oy, oz + 0.03));
      P.def({ id: 'part_can_scanner', name: 'Диагностический сканер', cat: 'Диагностика', spec: 'Протоколы ISO 15765 (CAN), K-Line · коды, данные, осциллограф', desc: 'Читает и стирает коды, показывает текущие данные и стоп-кадр. Экран на стенде живой: коды, данные, а в режиме осциллографа — сигналы CAN-H и CAN-L.', exp: [0.2, 0.25, 0.3] });

      // ── LIN: BCM → модуль двери → мотор стеклоподъёмника ──
      const linG = P.g('part_can_lin');
      const doorX = 1.02;
      const doorZ = 0.42;
      const linW = tube(T, [[0.42, y0 + 0.05, -0.36], [0.55, y0 + 0.02, -0.25], [0.8, y0 + 0.02, 0.02], [doorX - 0.12, y0 + 0.03, doorZ - 0.12], [doorX - 0.1, y0 + 0.06, doorZ - 0.06]], 0.007, purple);
      linG.add(linW.mesh);
      P.def({ id: 'part_can_lin', name: 'Шина LIN (один провод)', cat: 'Шина LIN', spec: '19,2 кбит/с · 12 В ↔ ≈ 1 В · ведущий — BCM', desc: 'Дешёвая медленная шина: один провод плюс питание и масса. BCM по очереди опрашивает ведомые устройства — двери, зеркала, датчик дождя. Обрыв — на осциллографе ровные 12 В вместо пакетов.', exp: [0.1, 0.1, 0.1] });

      const doorG = P.g('part_can_door');
      doorG.add(mesh(T, new T.BoxGeometry(0.2, 0.08, 0.14), blackPl, doorX, y0 + 0.04, doorZ));
      const wm = mesh(T, new T.CylinderGeometry(0.05, 0.05, 0.14, 22), darkAl, doorX + 0.12, y0 + 0.07, doorZ + 0.12);
      wm.rotation.z = PI / 2;
      doorG.add(wm);
      const gearBox = mesh(T, new T.CylinderGeometry(0.075, 0.075, 0.05, 28), blackPl, doorX + 0.02, y0 + 0.07, doorZ + 0.12);
      gearBox.rotation.x = PI / 2;
      doorG.add(gearBox);
      const spool = new T.Group();
      spool.position.set(doorX + 0.02, y0 + 0.07, doorZ + 0.155);
      spool.add(mesh(T, new T.CylinderGeometry(0.04, 0.04, 0.02, 20), alu).rotateX(PI / 2));
      spool.add(mesh(T, new T.BoxGeometry(0.07, 0.008, 0.022), std(T, 0x0f172a, 0.3, 0.5)));
      doorG.add(spool);
      doorG.add(decal(T, 0.18, 0.12, 256, (c, w, h) => {
        c.fillStyle = '#0f172a'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#d8b4fe'; c.font = '900 30px system-ui'; c.fillText('LIN', 14, 40);
        c.fillStyle = '#e2e8f0'; c.font = '600 20px system-ui'; c.fillText('Дверь Л · ведомый', 14, 80);
      }, doorX, y0 + 0.0805, doorZ, -PI / 2));
      P.def({ id: 'part_can_door', name: 'Модуль двери и мотор стеклоподъёмника', cat: 'Шина LIN', spec: 'Ведомый узел LIN · датчик Холла в моторе', desc: 'Модуль получает команду по LIN и крутит мотор. Датчик Холла считает обороты — так работает «автомат» и защита от защемления. После замены — обучение крайних положений.', exp: [0.25, 0.15, 0.2] });

      P.register();
      const flow = makeFlow(T, root, {
        canH: { curve: trunk.a.curve, color: 0xfde047, size: 0.012, density: 12, speed: 2.2 },
        canL: { curve: trunk.b.curve, color: 0x4ade80, size: 0.012, density: 12, speed: 2.2 },
        obdH: { curve: obdStub.a.curve, color: 0xfde047, size: 0.01, density: 12, speed: 2.2 },
        obdL: { curve: obdStub.b.curve, color: 0x4ade80, size: 0.01, density: 12, speed: 2.2 },
        lin: { curve: linW.curve, color: 0xd8b4fe, size: 0.011, density: 7, speed: 0.6 },
        scan: { curve: scCable.curve, color: 0x93c5fd, size: 0.01, density: 7, speed: 1.2 }
      });
      const stubFlow = {};
      Object.keys(stubs).forEach((id) => {
        stubFlow[id] = makeFlow(T, root, {
          h: { curve: stubs[id].a.curve, color: 0xfde047, size: 0.009, density: 12, speed: 2 },
          l: { curve: stubs[id].b.curve, color: 0x4ade80, size: 0.009, density: 12, speed: 2 }
        });
      });

      const ctl = baseCtl(cfg.credit, null);
      const st = { fault: 'none', screen: 'obd', dtc: false, linCut: false, lin: true, t: 0, window: 0, winDir: 1 };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => Object.assign(st, o);
      let acc = 0;
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        const bad = st.fault !== 'none';
        flow.set('canH', st.fault !== 'shortHL', 2.2);
        flow.set('canL', st.fault !== 'cutL' && st.fault !== 'shortHL', 2.2);
        flow.color('canH', bad ? 0xf87171 : 0xfde047);
        flow.set('obdH', st.fault !== 'shortHL', 2.2);
        flow.set('obdL', st.fault !== 'cutL' && st.fault !== 'shortHL', 2.2);
        flow.set('lin', st.lin && !st.linCut, 0.6);
        flow.set('scan', true, 1.2);
        flow.update(dt, k);
        Object.keys(stubFlow).forEach((id) => {
          const f = stubFlow[id];
          const dead = st.fault === 'shortHL' || (st.fault === 'cutL' && id !== 'part_can_ecm');
          f.set('h', !dead || st.fault === 'cutL', 2);
          f.set('l', !dead, 2);
          f.update(dt, k);
        });
        // стеклоподъёмник крутится, пока по LIN идут команды
        if (st.lin && !st.linCut) spool.rotation.z += dt * 6 * st.winDir;
        acc += dt;
        if (acc > 1 / 24) {
          acc = 0;
          drawScanner(scCv.getContext('2d'), scCv.width, scCv.height, st);
          scTex.needsUpdate = true;
          drawCluster(clCv.getContext('2d'), clCv.width, clCv.height, st);
          clTex.needsUpdate = true;
        }
      };
      drawScanner(scCv.getContext('2d'), scCv.width, scCv.height, st);
      drawCluster(clCv.getContext('2d'), clCv.width, clCv.height, st);
      scTex.needsUpdate = true;
      clTex.needsUpdate = true;
      ctl.hooks.studio = (f, on) => {
        st.screen = f < 0.34 ? 'obd' : (f < 0.67 ? 'scope' : 'lin');
        st.lin = on;
      };
      ctl.view = viewAround(T, root, ['part_can_ecm', 'part_can_ipc', 'part_can_obd', 'part_can_scanner'], [0.2, 1.0, 1.5]);
      return ctl;
    });
  }

  // Расходящиеся волны (радиосигнал, магнитное поле): кольца растут и гаснут
  function makeWaves(T, root, color, count) {
    const g = new T.Group();
    root.add(g);
    const rings = [];
    for (let i = 0; i < (count || 4); i++) {
      const m = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
      const r = new T.Mesh(new T.TorusGeometry(1, 0.035, 6, 48), m);
      r.visible = false;
      g.add(r);
      rings.push({ r, m, u: i / (count || 4) });
    }
    return {
      group: g,
      // from, to — Vector3; если to нет — кольца просто растут на месте
      update(dt, on, from, maxR, speed, faceTo) {
        rings.forEach((x) => {
          x.u = (x.u + dt * (speed || 0.8)) % 1;
          x.r.visible = !!on;
          if (!on) return;
          const s = 0.02 + x.u * (maxR || 0.4);
          x.r.scale.setScalar(s);
          x.r.position.copy(from);
          if (faceTo) x.r.lookAt(faceTo); else x.r.rotation.set(PI / 2, 0, 0);
          x.m.opacity = 0.75 * (1 - x.u);
        });
      },
      color(hex) { rings.forEach((x) => x.m.color.setHex(hex)); }
    };
  }
  // Экран-текстура на плоскости
  function screen(T, w, h, pxW, pxH) {
    const cv = document.createElement('canvas');
    cv.width = pxW;
    cv.height = pxH;
    const tex = new T.CanvasTexture(cv);
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    return { mesh: m, cv, c: cv.getContext('2d'), tex };
  }
  function gridBg(c, w, h, title, right, bad) {
    c.fillStyle = '#04110b'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(74,222,128,.15)'; c.lineWidth = 1;
    for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(i * w / 10, 34); c.lineTo(i * w / 10, h); c.stroke(); }
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, 34 + i * (h - 34) / 6); c.lineTo(w, 34 + i * (h - 34) / 6); c.stroke(); }
    c.fillStyle = '#0f2a1d'; c.fillRect(0, 0, w, 30);
    c.fillStyle = '#bbf7d0'; c.font = '800 18px system-ui,sans-serif'; c.fillText(title, 10, 21);
    if (right) { c.fillStyle = bad ? '#f87171' : '#4ade80'; c.fillText(right, w - c.measureText(right).width - 10, 21); }
  }

  // ───────────── Безопасность: датчик ABS на ступице + блок ABS + SRS ─────────────
  function mountSafety(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const alu = std(T, 0xc0c7cf, 0.8, 0.32);
      const castIron = std(T, 0x4b5563, 0.75, 0.45);
      const steel = std(T, 0xaab4bf, 0.85, 0.3);
      const blackPl = std(T, 0x111827, 0.05, 0.55);
      const yellow = std(T, 0xfacc15, 0.15, 0.45);
      const brakeLine = std(T, 0xb8c4d0, 0.9, 0.25);

      // ── Ступица с тормозным диском и магнитным кольцом ──
      const hx = -0.85;
      const hy = y0 + 0.42;
      const hz = 0.05;
      const hubG = P.g('part_sf_hub');
      const wheel = new T.Group();
      wheel.position.set(hx, hy, hz);
      hubG.add(wheel);
      const disc = mesh(T, new T.CylinderGeometry(0.3, 0.3, 0.04, 56), castIron);
      disc.rotation.x = PI / 2;
      wheel.add(disc);
      // вентиляционные пазы и отверстия под шпильки
      const slotGeo = new T.BoxGeometry(0.012, 0.09, 0.042);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * PI * 2;
        const sl = mesh(T, slotGeo, std(T, 0x1f2937, 0.5, 0.6), Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0);
        sl.rotation.z = a;
        wheel.add(sl);
      }
      const hubC = mesh(T, new T.CylinderGeometry(0.11, 0.12, 0.09, 36), steel, 0, 0, 0.05);
      hubC.rotation.x = PI / 2;
      wheel.add(hubC);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        const st = mesh(T, new T.CylinderGeometry(0.009, 0.009, 0.08, 10), steel, Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.12);
        st.rotation.x = PI / 2;
        wheel.add(st);
      }
      // привод (ШРУС) сзади
      const shaft = mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.32, 18), steel, hx, hy, hz - 0.2);
      shaft.rotation.x = PI / 2;
      hubG.add(shaft);
      const boot = mesh(T, new T.CylinderGeometry(0.05, 0.08, 0.12, 20), blackPl, hx, hy, hz - 0.12);
      boot.rotation.x = PI / 2;
      hubG.add(boot);
      hubG.add(mesh(T, new T.BoxGeometry(0.08, hy - y0 - 0.06, 0.08), castIron, hx, y0 + (hy - y0 - 0.06) / 2, hz - 0.2));
      P.def({ id: 'part_sf_hub', name: 'Ступица с тормозным диском и приводом', cat: 'ABS', spec: 'Подшипник ступицы 3-го поколения', desc: 'Колесо на стенде снято. В подшипник ступицы встроено магнитное кольцо, по которому датчик считает скорость вращения.', exp: [-0.2, 0, 0] });

      // Магнитное кольцо (энкодер) — чередование полюсов N/S
      const ringG = P.g('part_sf_ring');
      const ringHolder = new T.Group();
      ringHolder.position.copy(wheel.position);
      ringG.add(ringHolder);
      const poles = 48;
      const pGeo = new T.BoxGeometry(0.024, 0.03, 0.022);
      const nMat = std(T, 0xdc2626, 0.1, 0.5);
      const sMat = std(T, 0x2563eb, 0.1, 0.5);
      const pn = new T.InstancedMesh(pGeo, nMat, poles / 2);
      const ps = new T.InstancedMesh(pGeo, sMat, poles / 2);
      const dm = new T.Object3D();
      for (let i = 0; i < poles; i++) {
        const a = (i / poles) * PI * 2;
        dm.position.set(Math.cos(a) * 0.145, Math.sin(a) * 0.145, 0.035);
        dm.rotation.set(0, 0, a);
        dm.updateMatrix();
        (i % 2 ? ps : pn).setMatrixAt(Math.floor(i / 2), dm.matrix);
      }
      [pn, ps].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.castShadow = true; ringHolder.add(m); });
      P.def({ id: 'part_sf_ring', name: 'Магнитное кольцо (энкодер), 48 полюсов', cat: 'ABS', spec: '24 пары N/S · в уплотнении подшипника', desc: 'Красные и синие сегменты — северные и южные полюса. Мимо датчика проходит то N, то S — датчик переключает ток. Металлическая стружка на кольце или его трещина — «рваный» сигнал и ошибка ABS.', exp: [0, 0.15, -0.15] });

      // Активный датчик скорости колеса
      const sensG = P.g('part_sf_sensor');
      const sx = hx + 0.03;
      const sy = hy + 0.19;
      const sz = hz + 0.035;
      sensG.add(mesh(T, new T.CylinderGeometry(0.022, 0.022, 0.1, 18), blackPl, sx, sy, sz));
      sensG.add(mesh(T, new T.BoxGeometry(0.07, 0.025, 0.05), blackPl, sx + 0.04, sy + 0.04, sz));
      sensG.add(mesh(T, new T.CylinderGeometry(0.007, 0.007, 0.02, 10), steel, sx + 0.06, sy + 0.04, sz + 0.02).rotateX(PI / 2));
      P.def({ id: 'part_sf_sensor', name: 'Активный датчик скорости колеса', cat: 'ABS', spec: '2 провода · ток 7 мА / 14 мА · зазор 0,3–1,2 мм', desc: 'Датчик Холла с электроникой: блок ABS подаёт питание, а датчик отвечает током 7 или 14 мА — получается прямоугольник, частота которого растёт со скоростью. Мультиметром его не проверить: нужен осциллограф или данные сканера.', exp: [0, 0.25, 0] });

      // ── Блок ABS/ESP ──
      const absG = P.g('part_sf_abs');
      const ax = 0.0;
      const az = -0.45;
      absG.add(mesh(T, new T.BoxGeometry(0.34, 0.22, 0.26), alu, ax, y0 + 0.11, az));
      const mot = mesh(T, new T.CylinderGeometry(0.08, 0.08, 0.16, 26), castIron, ax - 0.05, y0 + 0.3, az);
      absG.add(mot);
      absG.add(mesh(T, new T.BoxGeometry(0.3, 0.14, 0.08), blackPl, ax, y0 + 0.11, az + 0.17));
      absG.add(decal(T, 0.26, 0.1, 256, (c, w, h) => {
        c.fillStyle = '#0b1220'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#f8fafc'; c.font = '900 30px system-ui'; c.fillText('ABS / ESP', 14, 40);
        c.fillStyle = '#94a3b8'; c.font = '600 18px system-ui'; c.fillText('ЭБУ · клапаны · насос', 14, 78);
      }, ax, y0 + 0.11, az + 0.211));
      const ports = [];
      for (let i = 0; i < 6; i++) {
        const px = ax - 0.12 + (i % 3) * 0.12;
        const pz = az - 0.06 + Math.floor(i / 3) * 0.1;
        absG.add(mesh(T, new T.CylinderGeometry(0.018, 0.018, 0.03, 12), steel, px, y0 + 0.235, pz));
        ports.push(new T.Vector3(px, y0 + 0.25, pz));
      }
      // тормозная трубка к суппорту ступицы
      const line = tube(T, [ports[0], [ports[0].x - 0.05, y0 + 0.4, ports[0].z], [hx + 0.35, y0 + 0.55, hz - 0.25], [hx + 0.24, hy + 0.12, hz - 0.03]], 0.008, brakeLine);
      absG.add(line.mesh);
      // суппорт (простой) на диске
      absG.add(mesh(T, new T.BoxGeometry(0.1, 0.16, 0.1), std(T, 0xb91c1c, 0.5, 0.4), hx + 0.24, hy + 0.12, hz));
      P.def({ id: 'part_sf_abs', name: 'Блок ABS/ESP (гидромодуль с ЭБУ)', cat: 'ABS', spec: '12 клапанов · насос возврата · ЭБУ сверху', desc: 'Сравнивает скорости четырёх колёс. Если одно замедляется резче других — колесо вот-вот заблокируется: клапаны сбрасывают и снова поднимают давление в его тормозе до 15 раз в секунду.', exp: [0, 0.2, -0.3] });

      // Провод датчика к блоку ABS
      const wireG = P.g('part_sf_wiring');
      const sw = tube(T, [[sx + 0.06, sy + 0.04, sz + 0.03], [sx + 0.2, sy + 0.12, sz + 0.05], [ax - 0.25, y0 + 0.2, az + 0.3], [ax - 0.1, y0 + 0.12, az + 0.22]], 0.007, std(T, 0x111827, 0.1, 0.6));
      wireG.add(sw.mesh);

      // ── SRS: руль с модулем подушки, спиральный кабель, блок SRS ──
      const rx = 0.78;
      const ry = y0 + 0.5;
      const rz = 0.1;
      const steer = new T.Group();
      steer.position.set(rx, ry, rz);
      steer.rotation.x = -0.55;
      const wheelG = P.g('part_sf_wheel');
      wheelG.add(steer);
      const rim = new T.Mesh(new T.TorusGeometry(0.26, 0.028, 14, 64), std(T, 0x1f2937, 0.1, 0.7));
      rim.castShadow = true;
      steer.add(rim);
      steer.add(mesh(T, new T.BoxGeometry(0.05, 0.2, 0.02), std(T, 0x374151, 0.3, 0.5), 0, -0.15, 0));
      [-1, 1].forEach((s) => {
        const sp = mesh(T, new T.BoxGeometry(0.18, 0.05, 0.02), std(T, 0x374151, 0.3, 0.5), s * 0.16, 0, 0);
        steer.add(sp);
      });
      const col = mesh(T, new T.CylinderGeometry(0.035, 0.04, 0.42, 18), steel, rx, ry - 0.2, rz - 0.15);
      col.rotation.x = -0.55 + PI / 2;
      wheelG.add(col);
      P.def({ id: 'part_sf_wheel', name: 'Рулевое колесо и колонка', cat: 'SRS', spec: 'Подушка водителя — в ступице руля', desc: 'Руль снимают только после обесточивания SRS. Перед снятием колёса выставляют прямо и фиксируют — иначе собьётся спиральный кабель.', exp: [0.2, 0.1, 0.2] });

      const bagG = P.g('part_sf_airbag');
      const bagHolder = new T.Group();
      bagHolder.position.copy(steer.position);
      bagHolder.rotation.copy(steer.rotation);
      bagG.add(bagHolder);
      const coverMat = std(T, 0x111827, 0.05, 0.6);
      const cover = mesh(T, new T.CylinderGeometry(0.11, 0.11, 0.05, 40), coverMat, 0, 0, 0.03);
      cover.rotation.x = PI / 2;
      bagHolder.add(cover);
      const lbl = decal(T, 0.13, 0.04, 256, (c, w, h) => {
        c.fillStyle = '#111827'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#e5e7eb'; c.font = '900 40px system-ui'; c.fillText('SRS AIRBAG', 10, 50);
      }, 0, -0.04, 0.056);
      bagHolder.add(lbl);
      const infl = mesh(T, new T.CylinderGeometry(0.05, 0.05, 0.035, 24), steel, 0, 0, 0.0);
      infl.rotation.x = PI / 2;
      bagHolder.add(infl);
      const bagMat = new T.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.85, transparent: true, opacity: 0.92 });
      const bag = mesh(T, new T.SphereGeometry(0.1, 28, 18), bagMat, 0, 0, 0.06);
      bag.scale.set(0.9, 0.9, 0.2);
      bag.visible = false;
      bagHolder.add(bag);
      P.def({ id: 'part_sf_airbag', name: 'Модуль подушки водителя', cat: 'SRS', spec: 'Пиропатрон + газогенератор · раскрытие за 30 мс · сопротивление цепи 2–3 Ом', desc: 'Блок SRS подаёт импульс тока на пиропатрон, газогенератор за доли секунды наполняет мешок. Пиропатрон НЕЛЬЗЯ прозванивать мультиметром: тока тестера может хватить для срабатывания. Снятый модуль кладут подушкой вверх.', exp: [0.15, 0.2, 0.3] });

      const csG = P.g('part_sf_clockspring');
      const csHolder = new T.Group();
      csHolder.position.set(rx, ry, rz);
      csHolder.rotation.x = -0.55;
      csG.add(csHolder);
      const cs = mesh(T, new T.CylinderGeometry(0.09, 0.09, 0.03, 36), std(T, 0x0f172a, 0.1, 0.5), 0, 0, -0.05);
      cs.rotation.x = PI / 2;
      csHolder.add(cs);
      // спираль ленточного кабеля
      const spiral = [];
      for (let i = 0; i <= 120; i++) {
        const a = i / 120 * PI * 2 * 4;
        const r = 0.035 + i / 120 * 0.045;
        spiral.push(new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, -0.033));
      }
      const spM = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(spiral), 240, 0.0022, 5, false), yellow);
      csHolder.add(spM);
      P.def({ id: 'part_sf_clockspring', name: 'Спиральный кабель (подрулевой шлейф)', cat: 'SRS', spec: '4–5 оборотов ленточного кабеля', desc: 'Соединяет вращающийся руль с неподвижной проводкой: подушку, кнопки и сигнал. Порванный шлейф — ошибка цепи подушки водителя и не работают кнопки на руле. Перед установкой его центрируют.', exp: [0.1, 0.05, 0.15] });

      const srsG = P.g('part_sf_srs');
      const ex = 0.55;
      const ez = -0.5;
      srsG.add(mesh(T, new T.BoxGeometry(0.26, 0.08, 0.2), alu, ex, y0 + 0.04, ez));
      srsG.add(mesh(T, new T.BoxGeometry(0.18, 0.06, 0.06), yellow, ex, y0 + 0.05, ez + 0.13));
      srsG.add(decal(T, 0.22, 0.14, 256, (c, w, h) => {
        c.fillStyle = '#facc15'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#111827'; c.font = '900 34px system-ui'; c.fillText('SRS', 14, 48);
        c.font = '700 18px system-ui'; c.fillText('Датчик удара · конденсатор', 14, 90);
        c.fillText('Не стучать! ↑', 14, 118);
      }, ex, y0 + 0.081, ez, -PI / 2));
      const srsWire = tube(T, [[ex, y0 + 0.05, ez + 0.17], [ex + 0.05, y0 + 0.08, ez + 0.4], [rx, y0 + 0.2, rz - 0.3], [rx, ry - 0.06, rz - 0.1]], 0.008, yellow);
      srsG.add(srsWire.mesh);
      P.def({ id: 'part_sf_srs', name: 'Блок SRS и жёлтая проводка', cat: 'SRS', spec: 'Акселерометры · резервный конденсатор · жёлтые разъёмы', desc: 'Блок сам постоянно проверяет сопротивление цепей пиропатронов и загорает лампу SRS при отклонении. После отключения «−» АКБ его конденсатор держит заряд 1–2 минуты — только потом можно отсоединять разъёмы.', exp: [0.1, 0.15, -0.25] });

      // Экран: данные ABS / ток датчика
      const scrG = P.g('part_sf_screen');
      const scr = screen(T, 0.46, 0.3, 460, 300);
      scr.mesh.position.set(-0.25, y0 + 0.45, -0.62);
      scr.mesh.rotation.x = -0.15;
      scrG.add(scr.mesh);
      scrG.add(mesh(T, new T.BoxGeometry(0.5, 0.34, 0.03), std(T, 0x1f2937, 0.2, 0.5), -0.25, y0 + 0.45, -0.64).rotateX(-0.15));
      scrG.add(mesh(T, new T.BoxGeometry(0.04, 0.3, 0.04), std(T, 0x334155, 0.6, 0.4), -0.25, y0 + 0.15, -0.66));
      P.def({ id: 'part_sf_screen', name: 'Сканер: ток датчика и скорости колёс', cat: 'Диагностика', spec: 'Осциллограмма 7/14 мА · данные ABS', desc: 'Сверху — сигнал активного датчика (прямоугольник тока), снизу — скорости всех четырёх колёс. Колесо с нулём при движении — датчик, проводка или кольцо.', exp: [0, 0.2, -0.2] });

      P.register();
      const flow = makeFlow(T, root, {
        sig: { curve: sw.curve, color: 0x22d3ee, size: 0.01, density: 9 },
        brk: { curve: line.curve, color: 0xfca5a5, size: 0.01, density: 7 },
        srs: { curve: srsWire.curve, color: 0xfde047, size: 0.01, density: 7, speed: 0.5 }
      });

      const ctl = baseCtl(cfg.credit, null);
      const st = { speed: 50, fault: false, gap: false, deploy: false, abs: false, t: 0, ang: 0, bagK: 0 };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => Object.assign(st, o);
      let acc = 0;
      const draw = () => {
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        const dead = st.fault;
        gridBg(c, w, h, 'Датчик ЛП · ток', dead ? 'ОБРЫВ' : Math.round(st.speed) + ' км/ч', dead);
        const top = 44;
        const bot = 160;
        c.strokeStyle = '#22d3ee'; c.lineWidth = 2.6; c.beginPath();
        const per = Math.max(6, 60 - st.speed * 0.45);
        for (let x = 0; x <= w; x += 2) {
          let v;
          if (dead) v = 0;
          else {
            const ph = ((x + st.t * 200) / per) % 2;
            v = ph < 1 ? 14 : 7;
            if (st.gap) v = 7 + (ph < 1 ? 7 : 0) * (0.5 + 0.5 * Math.sin(x * 0.07));
          }
          const y = bot - (v / 16) * (bot - top);
          if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = '#94a3b8'; c.font = '600 13px system-ui'; c.fillText('мА · 7 / 14', 8, bot + 14);
        const v = Math.round(st.speed);
        [['ЛП', dead ? 0 : v], ['ПП', v], ['ЛЗ', v], ['ПЗ', v]].forEach((r, i) => {
          const x = 14 + i * 110;
          c.fillStyle = r[1] === 0 && v > 0 ? '#f87171' : '#e2e8f0';
          c.font = '700 16px system-ui'; c.fillText(r[0], x, 210);
          c.font = '900 26px system-ui'; c.fillText(String(r[1]), x, 244);
        });
        c.fillStyle = dead ? '#f59e0b' : '#1e293b';
        c.font = '900 18px system-ui';
        c.fillText('ABS', 14, 285); c.fillText('ESP', 70, 285);
        c.fillStyle = st.deploy ? '#ef4444' : '#1e293b';
        c.fillText('SRS', 126, 285);
        scr.tex.needsUpdate = true;
      };
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        // скорость колеса: 50 км/ч на шине R16 ≈ 7 об/с; на стенде замедлено
        st.ang -= dt * (st.speed / 50) * 2.2 * k;
        wheel.rotation.z = st.ang;
        ringHolder.rotation.z = st.ang;
        flow.set('sig', !st.fault && st.speed > 0.5, 0.4 + st.speed / 60);
        flow.set('brk', st.abs, 2.2);
        flow.set('srs', true, 0.5);
        flow.update(dt, k);
        // подушка
        st.bagK += ((st.deploy ? 1 : 0) - st.bagK) * Math.min(1, dt * (st.deploy ? 14 : 4));
        bag.visible = st.bagK > 0.02;
        bag.scale.set(0.9 + st.bagK * 0.9, 0.9 + st.bagK * 0.9, 0.2 + st.bagK * 0.8);
        bag.position.z = 0.06 + st.bagK * 0.08;
        cover.visible = st.bagK < 0.3;
        lbl.visible = cover.visible;
        acc += dt;
        if (acc > 1 / 24) { acc = 0; draw(); }
      };
      draw();
      ctl.hooks.studio = (f, on) => { st.speed = on ? 5 + f * 115 : 0; st.abs = on && f > 0.8; };
      ctl.view = viewAround(T, root, ['part_sf_hub', 'part_sf_abs', 'part_sf_wheel', 'part_sf_screen'], [0.3, 0.75, 1.5]);
      return ctl;
    });
  }

  // ───────────── Свет: LED-фара, фонарь, BCM, ШИМ ─────────────
  function mountLighting(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const blackPl = std(T, 0x111827, 0.05, 0.55);
      const chrome = std(T, 0xf1f5f9, 1, 0.08);
      const alu = std(T, 0xc0c7cf, 0.8, 0.3);
      const live = (color, emissive) => {
        const m = new T.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0, roughness: 0.3 });
        m.userData.live = true;
        return m;
      };

      // ── LED-фара ──
      const fx = -0.55;
      const fy = y0 + 0.36;
      const fz = 0.1;
      const housG = P.g('part_lt_housing');
      const hous = mesh(T, new T.BoxGeometry(0.9, 0.32, 0.36), blackPl, fx, fy, fz - 0.05);
      housG.add(hous);
      housG.add(mesh(T, new T.BoxGeometry(0.08, fy - y0 - 0.16, 0.08), alu, fx, y0 + (fy - y0 - 0.16) / 2, fz - 0.15));
      // радиатор LED сзади
      for (let i = 0; i < 9; i++) housG.add(mesh(T, new T.BoxGeometry(0.012, 0.22, 0.12), alu, fx - 0.2 + i * 0.05, fy, fz - 0.29));
      housG.add(mesh(T, new T.BoxGeometry(0.16, 0.08, 0.06), std(T, 0x334155, 0.1, 0.5), fx + 0.32, fy - 0.08, fz - 0.26));
      P.def({ id: 'part_lt_housing', name: 'Корпус LED-фары с радиатором', cat: 'Фара', spec: 'Алюминиевый радиатор · драйвер LED в корпусе', desc: 'Светодиоду вредна жара: тепло отводит радиатор сзади. Перегретый LED тускнеет и быстро деградирует — поэтому яркостью управляют ШИМ и драйвер следит за температурой.', exp: [0, 0, -0.3], shell: true });

      // Проектор ближнего/дальнего
      const projG = P.g('part_lt_projector');
      const lowMat = live(0xffffff, 0xeaf3ff);
      [-0.12, 0.12].forEach((dx, i) => {
        const cup = mesh(T, new T.CylinderGeometry(0.085, 0.07, 0.16, 32, 1, true), chrome, fx + dx, fy + 0.02, fz + 0.02);
        cup.rotation.x = PI / 2;
        projG.add(cup);
        const lensP = mesh(T, new T.SphereGeometry(0.075, 28, 16, 0, PI * 2, 0, PI / 2), new T.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.02, transmission: 0.8, transparent: true, opacity: 0.55 }), fx + dx, fy + 0.02, fz + 0.1);
        lensP.rotation.x = PI / 2;
        projG.add(lensP);
        projG.add(mesh(T, new T.SphereGeometry(0.03, 16, 10), i === 0 ? lowMat : live(0xffffff, 0xeaf3ff), fx + dx, fy + 0.02, fz + 0.04));
      });
      const highMat = projG.children[projG.children.length - 1].material;
      P.def({ id: 'part_lt_projector', name: 'LED-проекторы ближнего и дальнего', cat: 'Фара', spec: '2 × 20–30 Вт · линза с чёткой светотеневой границей', desc: 'Свет LED собирает отражатель и линза. Шторка в проекторе формирует светотеневую границу, чтобы не слепить встречных. Регулировка — винтами корпуса по экрану, на 10 м граница ниже центра фары на 10–12 см.', exp: [0, 0.05, 0.25] });

      // Световод ДХО (подкова) и поворотник
      const drlG = P.g('part_lt_drl');
      const drlMat = live(0xf8fafc, 0xffffff);
      const drlCurve = new T.CatmullRomCurve3([[-0.4, 0.12, 0], [-0.4, -0.12, 0], [0, -0.14, 0], [0.4, -0.12, 0], [0.4, 0.12, 0]].map((p) => new T.Vector3(fx + p[0], fy + p[1], fz + 0.13 + p[2])));
      const drl = new T.Mesh(new T.TubeGeometry(drlCurve, 80, 0.012, 10, false), drlMat);
      drlG.add(drl);
      P.def({ id: 'part_lt_drl', name: 'Световод ДХО', cat: 'Фара', spec: 'ДХО — ШИМ 20–40 % · габарит — ещё тусклее', desc: 'Одни и те же светодиоды работают и как ДХО (ярко), и как габарит (тускло): блок кузова просто меняет скважность ШИМ.', exp: [0, 0.1, 0.35] });
      const turnG = P.g('part_lt_turn');
      const turnMats = [];
      for (let i = 0; i < 8; i++) {
        const m = live(0xfbbf24, 0xff9900);
        turnMats.push(m);
        turnG.add(mesh(T, new T.BoxGeometry(0.035, 0.03, 0.02), m, fx - 0.36 + i * 0.1, fy + 0.15, fz + 0.12));
      }
      P.def({ id: 'part_lt_turn', name: 'Указатель поворота (бегущий)', cat: 'Фара', spec: '8 LED · 1,5 Гц · 85 ± 25 миганий в минуту', desc: 'Бегущий поворотник зажигает светодиоды по очереди. Если один сгорит, BCM увидит меньший ток и включит удвоенную частоту мигания — сигнал водителю.', exp: [0, 0.3, 0.25] });

      const lensG = P.g('part_lt_lens');
      const lens = mesh(T, new T.BoxGeometry(0.92, 0.34, 0.012), new T.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.03, transmission: 0.85, transparent: true, opacity: 0.25, depthWrite: false }), fx, fy, fz + 0.15);
      lens.castShadow = false;
      lensG.add(lens);
      P.def({ id: 'part_lt_lens', name: 'Защитное стекло фары (поликарбонат)', cat: 'Фара', spec: 'УФ-лак · герметичный корпус с сапуном', desc: 'Запотевание изнутри — нарушена герметичность или забит сапун. Помутневший лак полируют, иначе свет рассеивается.', exp: [0, 0, 0.45], shell: true });

      // ── Задний фонарь ──
      const tailG = P.g('part_lt_tail');
      const tx = 0.75;
      const ty = y0 + 0.28;
      const tz = 0.25;
      tailG.add(mesh(T, new T.BoxGeometry(0.46, 0.2, 0.14), blackPl, tx, ty, tz));
      const tailMat = live(0x7f1d1d, 0xff1a1a);
      for (let i = 0; i < 10; i++) tailG.add(mesh(T, new T.BoxGeometry(0.03, 0.1, 0.02), tailMat, tx - 0.18 + i * 0.04, ty + 0.02, tz + 0.075));
      const tailTurn = live(0x78350f, 0xff9900);
      tailG.add(mesh(T, new T.BoxGeometry(0.4, 0.025, 0.02), tailTurn, tx, ty - 0.07, tz + 0.075));
      tailG.add(mesh(T, new T.BoxGeometry(0.06, ty - y0 - 0.1, 0.06), alu, tx, y0 + (ty - y0 - 0.1) / 2, tz - 0.04));
      P.def({ id: 'part_lt_tail', name: 'Задний LED-фонарь', cat: 'Фонарь', spec: 'Габарит ≈ 10 % ШИМ · стоп 100 %', desc: 'Габарит и стоп-сигнал — те же светодиоды: при нажатии на педаль BCM поднимает скважность до 100 %. Ошибка «лампа стоп-сигнала» у LED часто значит плохой контакт в разъёме.', exp: [0.2, 0.1, 0.2] });

      // ── BCM ──
      const bcmG = P.g('part_lt_bcm');
      const bx = 0.05;
      const bz = -0.5;
      bcmG.add(mesh(T, new T.BoxGeometry(0.42, 0.09, 0.3), blackPl, bx, y0 + 0.045, bz));
      for (let i = 0; i < 3; i++) bcmG.add(mesh(T, new T.BoxGeometry(0.1, 0.07, 0.06), std(T, [0x334155, 0x1d4ed8, 0x15803d][i], 0.1, 0.5), bx - 0.13 + i * 0.13, y0 + 0.05, bz + 0.18));
      bcmG.add(decal(T, 0.36, 0.24, 256, (c, w, h) => {
        c.fillStyle = '#0f172a'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#e2e8f0'; c.font = '900 38px system-ui'; c.fillText('BCM', 16, 52);
        c.fillStyle = '#94a3b8'; c.font = '600 18px system-ui';
        c.fillText('Выходы ШИМ: ДХО · ближний', 16, 96); c.fillText('поворот · стоп · габарит', 16, 124); c.fillText('Контроль тока каждого канала', 16, 152);
      }, bx, y0 + 0.0905, bz, -PI / 2));
      P.def({ id: 'part_lt_bcm', name: 'Блок управления кузовом (BCM)', cat: 'Управление', spec: 'Силовые ключи MOSFET с контролем тока · CAN + LIN', desc: 'Вместо реле — полупроводниковые ключи, которые включаются и выключаются 100–400 раз в секунду. BCM измеряет ток каждого канала и по нему понимает: обрыв, замыкание или сгоревший светодиод.', exp: [0, 0.2, -0.2] });

      // Подрулевой переключатель
      const swG = P.g('part_lt_switch');
      const sx = 0.45;
      const sz = -0.15;
      swG.add(mesh(T, new T.CylinderGeometry(0.07, 0.07, 0.12, 24), blackPl, sx, y0 + 0.06, sz));
      const stalk = new T.Group();
      stalk.position.set(sx, y0 + 0.1, sz);
      stalk.add(mesh(T, new T.CylinderGeometry(0.016, 0.02, 0.3, 14), std(T, 0x1f2937, 0.2, 0.5), 0.15, 0, 0).rotateZ(PI / 2));
      const knob = mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.06, 18), std(T, 0x334155, 0.3, 0.4), 0.3, 0, 0);
      knob.rotation.z = PI / 2;
      stalk.add(knob);
      swG.add(stalk);
      P.def({ id: 'part_lt_switch', name: 'Подрулевой переключатель света', cat: 'Управление', spec: 'Сигнал в BCM — по резисторам или по LIN', desc: 'Переключатель не коммутирует ток фар: он только сообщает BCM, что нужно включить. Поэтому при «не горит свет» сначала смотрят в сканере, видит ли BCM положение переключателя.', exp: [0.1, 0.15, 0] });

      // Провода от BCM к фаре и фонарю
      const wG = P.g('part_lt_wires');
      const wHead = tube(T, [[bx - 0.13, y0 + 0.05, bz + 0.21], [bx - 0.3, y0 + 0.03, bz + 0.3], [fx + 0.3, y0 + 0.04, fz - 0.3], [fx + 0.32, fy - 0.1, fz - 0.26]], 0.008, std(T, 0x2563eb, 0.1, 0.5));
      const wTail = tube(T, [[bx + 0.13, y0 + 0.05, bz + 0.21], [bx + 0.35, y0 + 0.03, bz + 0.35], [tx - 0.1, y0 + 0.03, tz - 0.2], [tx, ty - 0.05, tz - 0.07]], 0.008, std(T, 0x16a34a, 0.1, 0.5));
      const wSw = tube(T, [[sx, y0 + 0.02, sz - 0.06], [sx - 0.1, y0 + 0.02, sz - 0.2], [bx + 0.2, y0 + 0.03, bz + 0.05]], 0.005, std(T, 0xa855f7, 0.1, 0.5));
      [wHead, wTail, wSw].forEach((w) => wG.add(w.mesh));
      P.def({ id: 'part_lt_wires', name: 'Проводка: BCM → фара, фонарь', cat: 'Проводка', spec: 'Синий — фара · зелёный — фонарь · фиолетовый — LIN от переключателя', desc: 'По проводам к фаре идёт не постоянные 12 В, а ШИМ-импульсы. Мультиметр покажет среднее значение, форма видна только осциллографом.', exp: [0, -0.05, 0] });

      // Осциллограф ШИМ
      const scG = P.g('part_lt_scope');
      const scr = screen(T, 0.42, 0.28, 420, 280);
      scr.mesh.position.set(-0.45, y0 + 0.42, -0.55);
      scr.mesh.rotation.x = -0.12;
      scG.add(scr.mesh);
      scG.add(mesh(T, new T.BoxGeometry(0.46, 0.32, 0.03), std(T, 0x1f2937, 0.2, 0.5), -0.45, y0 + 0.42, -0.57).rotateX(-0.12));
      scG.add(mesh(T, new T.BoxGeometry(0.04, 0.26, 0.04), std(T, 0x334155, 0.6, 0.4), -0.45, y0 + 0.13, -0.59));
      P.def({ id: 'part_lt_scope', name: 'Осциллограф на выходе BCM', cat: 'Диагностика', spec: '5 В/дел · 2 мс/дел', desc: 'Прямоугольные импульсы 0 ↔ 13,8 В. Доля времени «включено» — скважность. Её и меняет BCM, чтобы сделать свет ярче или тусклее.', exp: [0, 0.2, -0.2] });

      P.register();
      const flow = makeFlow(T, root, {
        head: { curve: wHead.curve, color: 0x93c5fd, size: 0.011, density: 9 },
        tail: { curve: wTail.curve, color: 0x86efac, size: 0.011, density: 9 },
        sw: { curve: wSw.curve, color: 0xd8b4fe, size: 0.009, density: 6, speed: 0.5 }
      });
      const beam = new T.SpotLight(0xf1f5ff, 0, 4, 0.5, 0.6, 1.5);
      beam.position.set(fx, fy, fz + 0.2);
      beam.target.position.set(fx, y0, fz + 2.5);
      root.add(beam, beam.target);

      const ctl = baseCtl(cfg.credit, null);
      const st = { mode: 0, duty: 30, ledFail: false, t: 0 };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => Object.assign(st, o);
      let acc = 0;
      const drawScope = (duty, blinkOn) => {
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        const names = ['ДХО', 'Ближний', 'Поворот', 'Стоп'];
        gridBg(c, w, h, 'BCM → ' + names[st.mode], st.mode === 2 ? (st.ledFail ? '3 Гц !' : '1,5 Гц') : duty + ' %', st.ledFail && st.mode === 2);
        const top = 50;
        const bot = h - 40;
        c.strokeStyle = '#facc15'; c.lineWidth = 2.6; c.beginPath();
        const per = 70;
        for (let x = 0; x <= w; x += 1) {
          const ph = ((x + st.t * 30) % per) / per;
          let on = ph < duty / 100;
          if (st.mode === 2 && !blinkOn) on = false;
          const y = on ? top : bot;
          if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = '#94a3b8'; c.font = '600 14px system-ui';
        c.fillText(`среднее ≈ ${(duty / 100 * 13.8 * (st.mode === 2 && !blinkOn ? 0 : 1)).toFixed(1)} В · 200 Гц`, 10, h - 12);
      };
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        const blinkHz = st.ledFail ? 3 : 1.5;
        const blinkOn = (st.t * blinkHz) % 1 < 0.5;
        const duty = st.mode === 1 || st.mode === 3 ? 100 : (st.mode === 2 ? 100 : st.duty);
        // ДХО — всегда, кроме ближнего (там ДХО приглушается до габарита)
        drlMat.emissiveIntensity = st.mode === 1 ? 0.35 : 0.2 + (st.mode === 0 ? st.duty / 100 : 0.4) * 2.2;
        lowMat.emissiveIntensity = st.mode === 1 ? 2.6 : 0;
        highMat.emissiveIntensity = 0;
        beam.intensity = st.mode === 1 ? 6 : 0;
        // бегущий поворотник: LED загораются по очереди; «сгоревший» №6 не светит
        const runK = (st.t * blinkHz) % 1;
        turnMats.forEach((m, i) => {
          const lit = st.mode === 2 && blinkOn && runK * 2 > i / turnMats.length && !(st.ledFail && i === 5);
          m.emissiveIntensity = lit ? 2.4 : 0;
          m.color.setHex(st.ledFail && i === 5 ? 0x292524 : 0xfbbf24);
        });
        tailMat.emissiveIntensity = st.mode === 3 ? 2.6 : 0.5;
        tailTurn.emissiveIntensity = st.mode === 2 && blinkOn ? 2.2 : 0;
        stalk.rotation.z = st.mode === 2 ? 0.18 : 0;
        knob.rotation.x = st.mode * 0.6;
        flow.set('head', st.mode !== 3 && (st.mode !== 2 || blinkOn), 0.6 + duty / 60);
        flow.set('tail', true, st.mode === 3 ? 2 : 0.6);
        flow.set('sw', true, 0.5);
        flow.update(dt, k);
        acc += dt;
        if (acc > 1 / 24) { acc = 0; drawScope(duty, blinkOn); scr.tex.needsUpdate = true; }
      };
      drawScope(st.duty, true);
      scr.tex.needsUpdate = true;
      ctl.hooks.studio = (f, on) => { st.mode = on ? 0 : 1; st.duty = Math.round(5 + f * 95); };
      ctl.view = viewAround(T, root, ['part_lt_housing', 'part_lt_tail', 'part_lt_bcm', 'part_lt_scope'], [0.25, 0.7, 1.5]);
      return ctl;
    });
  }

  // ───────────── Иммобилайзер и бесключевой доступ ─────────────
  function mountImmo(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const blackPl = std(T, 0x111827, 0.05, 0.55);
      const alu = std(T, 0xc0c7cf, 0.8, 0.3);
      const copper = std(T, 0xb45309, 0.9, 0.3);
      const steel = std(T, 0xcbd5e1, 0.9, 0.25);

      // ── Ключ ──
      const kx = -0.75;
      const ky = y0 + 0.08;
      const kz = 0.35;
      const keyRoot = new T.Group();
      keyRoot.position.set(kx, ky, kz);
      keyRoot.rotation.y = 0.4;
      const keyG = P.g('part_im_key');
      keyG.add(keyRoot);
      const shellMat = std(T, 0x1f2937, 0.1, 0.45);
      const fob = mesh(T, new T.BoxGeometry(0.26, 0.06, 0.42), shellMat, 0, 0.03, 0);
      keyRoot.add(fob);
      ['🔒', '🔓', '⇧'].forEach((s, i) => {
        keyRoot.add(mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.012, 20), std(T, 0x374151, 0.2, 0.4), 0, 0.066, -0.1 + i * 0.1));
      });
      keyRoot.add(decal(T, 0.2, 0.06, 256, (c, w, h) => { c.fillStyle = '#1f2937'; c.fillRect(0, 0, w, h); c.fillStyle = '#cbd5e1'; c.font = '900 40px system-ui'; c.fillText('AMK SMART', 18, 54); }, 0, 0.0615, 0.16, -PI / 2));
      const blade = mesh(T, new T.BoxGeometry(0.04, 0.012, 0.24), steel, 0.05, 0.03, -0.32);
      keyRoot.add(blade);
      P.def({ id: 'part_im_key', name: 'Смарт-ключ', cat: 'Ключ', spec: 'Радио 433 МГц · LF-приёмник 125 кГц · аварийное лезвие', desc: 'Внутри — радиопередатчик, приёмник низкой частоты и транспондер. Металлическое лезвие — на случай севшей батарейки: им открывают замок двери.', exp: [0, 0.25, 0], shell: true });
      const chipG = P.g('part_im_transponder');
      const chipHolder = new T.Group();
      chipHolder.position.copy(keyRoot.position);
      chipHolder.rotation.copy(keyRoot.rotation);
      chipG.add(chipHolder);
      const chipMat = new T.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x22d3ee, emissiveIntensity: 0, roughness: 0.4 });
      chipMat.userData.live = true;
      chipHolder.add(mesh(T, new T.BoxGeometry(0.05, 0.012, 0.05), chipMat, -0.06, 0.03, 0.1));
      const coilK = new T.Mesh(new T.TorusGeometry(0.035, 0.004, 6, 28), copper);
      coilK.rotation.x = PI / 2;
      coilK.position.set(-0.06, 0.03, 0.1);
      chipHolder.add(coilK);
      chipHolder.add(mesh(T, new T.BoxGeometry(0.16, 0.006, 0.16), std(T, 0x166534, 0.2, 0.6), 0.03, 0.026, -0.04));
      const cell = mesh(T, new T.CylinderGeometry(0.05, 0.05, 0.012, 28), alu, 0.05, 0.04, 0.0);
      chipHolder.add(cell);
      P.def({ id: 'part_im_transponder', name: 'Транспондер, плата ключа и батарейка CR2032', cat: 'Ключ', spec: 'Чип с секретным кодом · питается от поля антенны · CR2032 3 В', desc: 'Транспондеру батарейка не нужна: он получает энергию от катушки антенны. Поэтому с севшей батарейкой ключ всё равно заводит машину, если поднести его к аварийной метке у кнопки Start. Батарейка нужна радиочасти — для бесключевого доступа и кнопок.', exp: [0, 0.45, 0] });

      // ── Кнопка Start с антенной-катушкой ──
      const sbx = 0.05;
      const sby = y0 + 0.25;
      const sbz = 0.15;
      const startG = P.g('part_im_start');
      startG.add(mesh(T, new T.BoxGeometry(0.34, 0.3, 0.06), std(T, 0x0f172a, 0.2, 0.5), sbx, sby, sbz - 0.04));
      startG.add(mesh(T, new T.BoxGeometry(0.06, sby - y0 - 0.15, 0.06), alu, sbx, y0 + (sby - y0 - 0.15) / 2, sbz - 0.06));
      const btnMat = new T.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xef4444, emissiveIntensity: 0, metalness: 0.6, roughness: 0.3 });
      btnMat.userData.live = true;
      const btn = mesh(T, new T.CylinderGeometry(0.075, 0.075, 0.04, 36), btnMat, sbx, sby, sbz + 0.01);
      btn.rotation.x = PI / 2;
      startG.add(btn);
      startG.add(decal(T, 0.12, 0.07, 256, (c, w, h) => {
        c.fillStyle = '#1e293b'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#f8fafc'; c.font = '900 50px system-ui'; c.fillText('ENGINE', 30, 70);
        c.font = '800 40px system-ui'; c.fillText('START  STOP', 16, 130);
      }, sbx, sby, sbz + 0.031));
      P.def({ id: 'part_im_start', name: 'Кнопка ENGINE START/STOP', cat: 'Запуск', spec: 'Подсветка: жёлтая — ключ не найден, зелёная — можно запускать', desc: 'Нажатие — только запрос. Запуск разрешает блок иммобилайзера после проверки ключа, а ЭБУ двигателя — после проверки кода от иммобилайзера.', exp: [0, 0.2, 0.2] });
      const ringG = P.g('part_im_coil');
      const coil = new T.Mesh(new T.TorusGeometry(0.11, 0.012, 10, 48), copper);
      coil.position.set(sbx, sby, sbz - 0.005);
      ringG.add(coil);
      P.def({ id: 'part_im_coil', name: 'Катушка иммобилайзера (аварийная антенна)', cat: 'Запуск', spec: '125 кГц · 60–100 витков', desc: 'Кольцо вокруг кнопки или замка зажигания. Её поле питает транспондер и считывает его код. Обрыв катушки — «ключ не опознан» даже с исправным ключом.', exp: [0, 0.1, 0.35] });

      // ── Антенны LF в салоне и ручке двери, приёмник RF ──
      const antG = P.g('part_im_antennas');
      const ants = [[-0.25, 0.42], [0.55, 0.42], [-0.95, -0.2]];
      ants.forEach(([x, z]) => {
        antG.add(mesh(T, new T.BoxGeometry(0.18, 0.04, 0.05), blackPl, x, y0 + 0.02, z));
        const fer = mesh(T, new T.CylinderGeometry(0.012, 0.012, 0.15, 10), copper, x, y0 + 0.045, z);
        fer.rotation.z = PI / 2;
        antG.add(fer);
      });
      P.def({ id: 'part_im_antennas', name: 'LF-антенны 125 кГц (салон, двери)', cat: 'Keyless', spec: 'Зона ≈ 1–1,5 м · работают по команде блока', desc: 'Блок по очереди «зовёт» ключ через антенны. По тому, какая антенна услышала ответ, он понимает, где ключ — снаружи у двери или в салоне. Если ключ не находится только в одной зоне — проверяют эту антенну.', exp: [0, 0.1, 0.15] });
      const rfG = P.g('part_im_rf');
      const rfx = 0.85;
      const rfz = -0.15;
      rfG.add(mesh(T, new T.BoxGeometry(0.16, 0.05, 0.12), blackPl, rfx, y0 + 0.025, rfz));
      rfG.add(mesh(T, new T.CylinderGeometry(0.006, 0.006, 0.3, 8), steel, rfx + 0.05, y0 + 0.2, rfz));
      P.def({ id: 'part_im_rf', name: 'Радиоприёмник 433 МГц', cat: 'Keyless', spec: 'Принимает ответ ключа и кнопки брелока', desc: 'Ключ отвечает по радио. Если ключ работает только вплотную, а с кнопок брелока машина не открывается, виноваты батарейка ключа или приёмник.', exp: [0.2, 0.15, 0] });

      // ── Блок иммобилайзера / Keyless и ЭБУ двигателя ──
      const ecuG = P.g('part_im_ecu');
      const ix = -0.25;
      const iz = -0.5;
      ecuG.add(mesh(T, new T.BoxGeometry(0.34, 0.08, 0.24), blackPl, ix, y0 + 0.04, iz));
      ecuG.add(decal(T, 0.3, 0.2, 256, (c, w, h) => {
        c.fillStyle = '#0f172a'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#67e8f9'; c.font = '900 32px system-ui'; c.fillText('IMMO / KEYLESS', 12, 48);
        c.fillStyle = '#94a3b8'; c.font = '600 18px system-ui'; c.fillText('Ключи: 2 из 8 · PIN', 12, 96); c.fillText('LF 125 кГц · RF 433 МГц', 12, 130);
      }, ix, y0 + 0.0805, iz, -PI / 2));
      const ecmX = 0.5;
      const ecmZ = -0.5;
      ecuG.add(mesh(T, new T.BoxGeometry(0.34, 0.09, 0.26), alu, ecmX, y0 + 0.045, ecmZ));
      ecuG.add(decal(T, 0.3, 0.2, 256, (c, w, h) => {
        c.fillStyle = '#e5e7eb'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#0f172a'; c.font = '900 34px system-ui'; c.fillText('ECM', 14, 48);
        c.font = '600 18px system-ui'; c.fillText('Запуск только с кодом', 14, 96); c.fillText('от иммобилайзера', 14, 124);
      }, ecmX, y0 + 0.0905, ecmZ, -PI / 2));
      P.def({ id: 'part_im_ecu', name: 'Блок иммобилайзера и ЭБУ двигателя', cat: 'Блоки', spec: 'Обмен кодом по CAN · «привязка» блоков друг к другу', desc: 'Иммобилайзер проверил ключ — отправляет ЭБУ двигателя свой зашифрованный код. ЭБУ сверяет его с сохранённым и только тогда разрешает впрыск и зажигание. Поэтому ЭБУ с другой машины без адаптации не заведёт мотор.', exp: [0, 0.2, -0.25] });

      // Провода
      const wG = P.g('part_im_wires');
      const wCoil = tube(T, [[sbx, sby - 0.1, sbz - 0.08], [sbx - 0.05, y0 + 0.04, sbz - 0.3], [ix + 0.1, y0 + 0.04, iz + 0.15]], 0.006, std(T, 0x6366f1, 0.1, 0.5));
      const wCan = tube(T, [[ix + 0.17, y0 + 0.04, iz], [0.12, y0 + 0.03, iz + 0.05], [ecmX - 0.17, y0 + 0.04, ecmZ]], 0.007, std(T, 0xfacc15, 0.1, 0.5));
      const wRf = tube(T, [[rfx - 0.08, y0 + 0.02, rfz], [0.5, y0 + 0.02, -0.25], [ix + 0.17, y0 + 0.03, iz + 0.08]], 0.005, std(T, 0x94a3b8, 0.1, 0.5));
      const wAnt = ants.map(([x, z]) => tube(T, [[x, y0 + 0.02, z - 0.03], [(x + ix) / 2, y0 + 0.015, (z + iz) / 2 + 0.05], [ix, y0 + 0.03, iz + 0.12]], 0.005, std(T, 0x0ea5e9, 0.1, 0.5)));
      [wCoil, wCan, wRf].concat(wAnt).forEach((w) => wG.add(w.mesh));
      P.def({ id: 'part_im_wires', name: 'Проводка иммобилайзера', cat: 'Проводка', spec: 'Голубые — антенны · жёлтый — CAN к ECM · серый — приёмник', desc: 'Антенны и катушка соединены с блоком тонкими проводами — их часто перебивают при установке сигнализаций. Обрыв проводки антенны даёт тот же симптом, что неисправный ключ.', exp: [0, -0.05, 0] });

      P.register();
      const flow = makeFlow(T, root, {
        coil: { curve: wCoil.curve, color: 0xa5b4fc, size: 0.009, density: 8 },
        can: { curve: wCan.curve, color: 0xfde047, size: 0.01, density: 10, speed: 2 },
        rf: { curve: wRf.curve, color: 0xe2e8f0, size: 0.009, density: 7 },
        a0: { curve: wAnt[0].curve, color: 0x7dd3fc, size: 0.008, density: 7 },
        a1: { curve: wAnt[1].curve, color: 0x7dd3fc, size: 0.008, density: 7 },
        a2: { curve: wAnt[2].curve, color: 0x7dd3fc, size: 0.008, density: 7 }
      });
      const lf = makeWaves(T, root, 0x38bdf8, 4);
      const rf = makeWaves(T, root, 0xfb923c, 4);
      const nfc = makeWaves(T, root, 0xa78bfa, 3);

      const ctl = baseCtl(cfg.credit, null);
      // where: 'in' — ключ в салоне, 'out' — вне машины, 'slot' — ключ у аварийной метки
      const st = { where: 'in', battLow: false, coilBroken: false, t: 0, phase: 0, ok: false };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => Object.assign(st, o);
      const homeKey = keyRoot.position.clone();
      const slotPos = new T.Vector3(sbx - 0.02, sby - 0.02, sbz + 0.16);
      const outPos = new T.Vector3(-1.25, y0 + 0.08, 0.6);
      const keyPos = new T.Vector3();
      const tmp = new T.Vector3();
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        const target = st.where === 'slot' ? slotPos : (st.where === 'out' ? outPos : homeKey);
        keyRoot.position.lerp(target, Math.min(1, dt * 4));
        keyRoot.rotation.x += ((st.where === 'slot' ? -1.2 : 0) - keyRoot.rotation.x) * Math.min(1, dt * 4);
        chipHolder.position.copy(keyRoot.position);
        chipHolder.rotation.copy(keyRoot.rotation);
        keyPos.copy(keyRoot.position).add(tmp.set(0, 0.05, 0));
        // цикл опроса: 0–1 с LF «зовёт», 1–1,6 с ключ отвечает, потом обмен с ECM
        const cyc = st.t % 2.4;
        const keyless = st.where === 'in';
        const slot = st.where === 'slot';
        const answer = (keyless && !st.battLow) || (slot && !st.coilBroken);
        st.ok = answer;
        lf.update(dt, keyless && cyc < 1, new T.Vector3(-0.25, y0 + 0.06, 0.42), 0.55, 1.2);
        rf.update(dt, keyless && !st.battLow && cyc >= 1 && cyc < 1.7, keyPos, 0.6, 1.4);
        nfc.update(dt, slot && !st.coilBroken, new T.Vector3(sbx, sby, sbz + 0.04), 0.22, 1.1, new T.Vector3(sbx, sby, sbz + 2));
        chipMat.emissiveIntensity = (slot && !st.coilBroken) || (keyless && !st.battLow && cyc >= 1 && cyc < 1.7) ? 1.6 : 0;
        btnMat.emissive.setHex(answer ? 0x22c55e : 0xf59e0b);
        btnMat.emissiveIntensity = 0.6 + 0.3 * Math.sin(st.t * 4);
        flow.set('a0', keyless && cyc < 1, 1);
        flow.set('a1', keyless && cyc < 1, 1);
        flow.set('a2', keyless && cyc < 1, 1);
        flow.set('rf', keyless && !st.battLow && cyc >= 1 && cyc < 1.7, 1.4);
        flow.set('coil', slot && !st.coilBroken, 1.2);
        flow.set('can', answer && cyc >= 1.5, 2.2);
        flow.update(dt, k);
      };
      ctl.hooks.studio = (f, on) => { st.where = on ? (f > 0.66 ? 'slot' : 'in') : 'out'; st.battLow = f > 0.66; };
      ctl.view = viewAround(T, root, ['part_im_start', 'part_im_ecu', 'part_im_antennas', 'part_im_key'], [0.2, 0.85, 1.5]);
      return ctl;
    });
  }

  // Помощники для стендов других специальностей (js/studio3d-cold.js)
  window.AMKBenchKit = { BASE, hidePost, fit, place, std, mesh, tube, canvasLabel, makeParts, makeFlow, baseCtl, viewAround, procedural, decal, twisted, makeWaves, screen, gridBg };

  const reg = window.AMKMechReal.register;
  reg('battery', { custom: mountBattery, credit: '3D: мультиметр — Mathieu Godard · Sketchfab · CC BY 4.0; АКБ — процедурная модель' });
  reg('ignition', { custom: mountIgnition, credit: '3D: свечи — JiggleSticks · Sketchfab · CC BY 4.0; катушки и ГБЦ — процедурные' });
  reg('hv', { custom: mountHV, credit: '3D: PDU — mkonstadakis · Sketchfab · CC BY 4.0; батарея, инвертор, DC-DC — процедурные' });
  reg('scope', { custom: mountScope, credit: '3D: осциллограф — vfrckkkf, мультиметр — Mathieu Godard · Sketchfab · CC BY 4.0' });
  reg('relays', { custom: mountRelays, credit: 'Процедурная модель: монтажный блок, реле ISO в разрезе, фара H7, контрольная лампа' });
  reg('can', { custom: mountCan, credit: 'Процедурная модель: ECM, ABS, BCM, панель приборов, витая пара CAN, OBD-II, сканер, LIN' });
  reg('safety', { custom: mountSafety, credit: 'Процедурная модель: ступица с магнитным кольцом, датчик ABS, гидроблок, руль с подушкой, блок SRS' });
  reg('lighting', { custom: mountLighting, credit: 'Процедурная модель: LED-фара, фонарь, BCM, переключатель, осциллограф ШИМ' });
  reg('immo', { custom: mountImmo, credit: 'Процедурная модель: смарт-ключ, транспондер, кнопка Start с катушкой, антенны, иммобилайзер, ECM' });
  reg('car_elec', { custom: mountCarElec, credit: '3D: Corvette C8 — Haris3D · Sketchfab · CC BY 4.0; электрика — процедурная' });
})();
