/**
 * AMK SkillHub — стенды автоэлектрики для 3D-студии и уроков.
 *
 * Регистрирует в window.AMKMechReal дополнительные стенды:
 *   battery  — АКБ 12 В в разрезе (банки, пластины, электролит) с мультиметром;
 *   ignition — индивидуальные катушки (COP) и свечи в разрезе ГБЦ, искра по порядку 1-3-4-2;
 *   hv       — высоковольтная часть электромобиля: батарея, сервисный разъём, PDU, инвертор, DC-DC;
 *   scope    — осциллограф и мультиметр, задающий диск 60-2 с датчиком, живые осциллограммы на экране;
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

  const reg = window.AMKMechReal.register;
  reg('battery', { custom: mountBattery, credit: '3D: мультиметр — Mathieu Godard · Sketchfab · CC BY 4.0; АКБ — процедурная модель' });
  reg('ignition', { custom: mountIgnition, credit: '3D: свечи — JiggleSticks · Sketchfab · CC BY 4.0; катушки и ГБЦ — процедурные' });
  reg('hv', { custom: mountHV, credit: '3D: PDU — mkonstadakis · Sketchfab · CC BY 4.0; батарея, инвертор, DC-DC — процедурные' });
  reg('scope', { custom: mountScope, credit: '3D: осциллограф — vfrckkkf, мультиметр — Mathieu Godard · Sketchfab · CC BY 4.0' });
  reg('car_elec', { custom: mountCarElec, credit: '3D: Corvette C8 — Haris3D · Sketchfab · CC BY 4.0; электрика — процедурная' });
})();
