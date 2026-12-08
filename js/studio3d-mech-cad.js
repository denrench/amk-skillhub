/* =====================================================================
 * AMK SkillHub · 3D-Студия · Автомеханика
 * Процедурные CAD-сборки для 5 стендов (ДВС, Турбина, КПП, Тормоза, Подвеска).
 *
 * Каждый build*() возвращает THREE.Group, у которого дочерние элементы
 * верхнего уровня — это съёмные детали с именами part_* (те же ключи,
 * что в CAD_PART_META в studio3d-auto.js). Детали собираются из
 * нескольких мешей со своими материалами.
 *
 * userData детали:
 *   pivot: [x,y,z]   — точка оси вращения (в координатах сборки)
 *   hotMat / rotorMat — материал для подсветки нагрева (турбина / диск)
 * ===================================================================== */
(function () {
  'use strict';

  function buildKit(T) {
    const cache = {};
    const P = {
      machined_steel: { color: 0xd5dde6, metalness: 0.95, roughness: 0.16 },
      dark_steel:     { color: 0x5b6573, metalness: 0.9,  roughness: 0.32 },
      bright_alum:    { color: 0xe2e8f0, metalness: 0.88, roughness: 0.22 },
      cast_alum:      { color: 0xaeb9c6, metalness: 0.7,  roughness: 0.42 },
      cast_iron:      { color: 0x262c34, metalness: 0.3,  roughness: 0.72 },
      hot_iron:       { color: 0x4a515c, metalness: 0.75, roughness: 0.48, emissive: 0xdc2626, emissiveIntensity: 0.1 },
      rs_red:         { color: 0xd71f1f, metalness: 0.35, roughness: 0.22 },
      brass_gold:     { color: 0xc98a1b, metalness: 0.92, roughness: 0.26 },
      copper:         { color: 0xb8692a, metalness: 0.9,  roughness: 0.3 },
      anodized_blue:  { color: 0x0b7fc4, metalness: 0.6,  roughness: 0.28 },
      anodized_dark:  { color: 0x1c2533, metalness: 0.5,  roughness: 0.4 },
      black_plastic:  { color: 0x15181d, metalness: 0.1,  roughness: 0.6 },
      rubber:         { color: 0x101214, metalness: 0.0,  roughness: 0.85 },
      pad_friction:   { color: 0x3b3530, metalness: 0.15, roughness: 0.9 },
      white_print:    { color: 0xf1f5f9, metalness: 0.1,  roughness: 0.4 },
      filter_red:     { color: 0xb91c1c, metalness: 0.1,  roughness: 0.75 },
      fluid:          { color: 0xd6b25e, metalness: 0.1,  roughness: 0.2, transparent: true, opacity: 0.55 }
    };
    function mat(name, fresh) {
      if (!fresh && cache[name]) return cache[name];
      const p = P[name] || P.machined_steel;
      const m = new T.MeshStandardMaterial(Object.assign({}, p));
      if (p.transparent) m.depthWrite = false;
      if (!fresh) cache[name] = m;
      return m;
    }
    function mesh(geo, m, pos, rot) {
      const o = new T.Mesh(geo, typeof m === 'string' ? mat(m) : m);
      if (pos) o.position.set(pos[0], pos[1], pos[2]);
      if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
      o.castShadow = true;
      o.receiveShadow = true;
      return o;
    }
    function part(name, extra) {
      const g = new T.Group();
      g.name = name;
      if (extra) Object.assign(g.userData, extra);
      return g;
    }
    const box = (w, h, d) => new T.BoxGeometry(w, h, d);
    const cyl = (rt, rb, h, s, open) => new T.CylinderGeometry(rt, rb, h, s || 40, 1, !!open);
    // Cylinder aligned to Z axis
    function cylZ(r, h, m, pos, seg, open) {
      return mesh(cyl(r, r, h, seg, open), m, pos, [Math.PI / 2, 0, 0]);
    }
    // Cylinder aligned to X axis
    function cylX(r, h, m, pos, seg, open) {
      return mesh(cyl(r, r, h, seg, open), m, pos, [0, 0, Math.PI / 2]);
    }
    function roundedRect(w, h, r) {
      const s = new T.Shape();
      const x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    }
    function circlePath(r, cx, cy, ccw) {
      const p = new T.Path();
      p.absarc(cx || 0, cy || 0, r, 0, Math.PI * 2, !!ccw);
      return p;
    }
    // Spur gear in XY plane, extruded along +Z, centered on Z
    function gearGeo(teeth, rRoot, rTip, depth, bore) {
      const s = new T.Shape();
      const step = (Math.PI * 2) / teeth;
      for (let i = 0; i < teeth; i++) {
        const a = i * step;
        const pts = [
          [rRoot, a],
          [rTip, a + step * 0.18],
          [rTip, a + step * 0.48],
          [rRoot, a + step * 0.66]
        ];
        pts.forEach(([r, ang], k) => {
          const x = Math.cos(ang) * r, y = Math.sin(ang) * r;
          if (i === 0 && k === 0) s.moveTo(x, y); else s.lineTo(x, y);
        });
      }
      s.closePath();
      if (bore) s.holes.push(circlePath(bore));
      const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.08, bevelSize: (rTip - rRoot) * 0.12, bevelSegments: 1, curveSegments: 6 });
      g.translate(0, 0, -depth / 2);
      return g;
    }
    // Annulus (ring) with optional extra holes, extruded along +Z, centered
    function ringGeo(rOut, rIn, depth, holes, bevel) {
      const s = new T.Shape();
      s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      if (rIn > 0) s.holes.push(circlePath(rIn, 0, 0, true));
      (holes || []).forEach(h => s.holes.push(circlePath(h[2], h[0], h[1], true)));
      const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 2, curveSegments: 48 });
      g.translate(0, 0, -depth / 2);
      return g;
    }
    // Annular sector (for caliper / pads), in XY plane, extruded along Z
    function sectorGeo(rIn, rOut, a0, a1, depth, bevel) {
      const s = new T.Shape();
      s.absarc(0, 0, rOut, a0, a1, false);
      s.absarc(0, 0, rIn, a1, a0, true);
      s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 2, curveSegments: 32 });
      g.translate(0, 0, -depth / 2);
      return g;
    }
    function tube(points, r, m, seg) {
      const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], p[1], p[2])));
      return mesh(new T.TubeGeometry(curve, seg || 48, r, 14, false), m);
    }
    function hexBolt(m, len, r) {
      const g = new T.Group();
      g.add(mesh(cyl(r * 1.75, r * 1.75, r * 1.2, 6), m, [0, r * 0.6, 0]));
      g.add(mesh(cyl(r * 1.9, r * 1.9, r * 0.25, 24), m, [0, 0.02, 0]));
      if (len) g.add(mesh(cyl(r, r, len, 16), mat('dark_steel'), [0, -len / 2, 0]));
      return g;
    }
    // Bellows boot along X axis
    function bellows(len, r, m, pos) {
      const g = new T.Group();
      const n = Math.max(4, Math.round(len / 0.05));
      for (let i = 0; i < n; i++) {
        const t = new T.Mesh(new T.TorusGeometry(r, r * 0.22, 10, 28), typeof m === 'string' ? mat(m) : m);
        t.rotation.y = Math.PI / 2;
        t.position.x = -len / 2 + (i + 0.5) * (len / n);
        g.add(t);
      }
      g.add(cylX(r * 0.85, len, m, [0, 0, 0], 28));
      g.position.set(pos[0], pos[1], pos[2]);
      return g;
    }
    return { T, mat, mesh, part, box, cyl, cylZ, cylX, roundedRect, circlePath, gearGeo, ringGeo, sectorGeo, tube, hexBolt, bellows };
  }

  /* ------------------------------------------------------------------ *
   * 1) ДВС 2.0 TFSI R4 DOHC — ось коленвала по Z
   * ------------------------------------------------------------------ */
  function buildEngine(K) {
    const { T, mat, mesh, part, box, cyl, cylZ, cylX, roundedRect, ringGeo } = K;
    const root = new T.Group();
    const BORES = [-0.72, -0.24, 0.24, 0.72];
    const BORE_R = 0.2;
    const CRANK_Y = 0.18;
    const DECK_Y = 1.12;

    // --- Блок цилиндров (оболочка, прозрачная в «Рентгене») ---
    const block = part('part_cylinder_block');
    const iron = mat('cast_iron');
    // боковые стенки с рёбрами жёсткости
    [-0.5, 0.5].forEach(x => {
      block.add(mesh(box(0.06, 0.92, 2.0), iron, [x, 0.66, 0]));
      for (let i = 0; i < 5; i++) {
        block.add(mesh(box(0.05, 0.8, 0.05), iron, [x + Math.sign(x) * 0.05, 0.62, -0.8 + i * 0.4]));
      }
      // юбка блока к поддону
      block.add(mesh(box(0.06, 0.32, 2.0), iron, [x * 0.92, 0.06, 0]));
    });
    // торцы
    [-1.0, 1.0].forEach(z => block.add(mesh(box(1.06, 0.92, 0.06), iron, [0, 0.66, z])));
    // верхняя плита (дека) с отверстиями цилиндров
    const deckShape = roundedRect(1.06, 2.06, 0.05);
    BORES.forEach(z => deckShape.holes.push(K.circlePath(BORE_R, 0, z, true)));
    const deck = mesh(new T.ExtrudeGeometry(deckShape, { depth: 0.06, bevelEnabled: false, curveSegments: 32 }), iron, [0, DECK_Y, 0], [Math.PI / 2, 0, 0]);
    block.add(deck);
    // гильзы цилиндров (хон)
    BORES.forEach(z => {
      block.add(mesh(cyl(BORE_R + 0.015, BORE_R + 0.015, 0.78, 40, true), mat('dark_steel'), [0, 0.72, z]));
    });
    // масляный поддон
    const pan = mesh(new T.ExtrudeGeometry(roundedRect(0.9, 1.9, 0.08), { depth: 0.3, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }), mat('anodized_dark'), [0, -0.12, -0.0], [Math.PI / 2, 0, 0]);
    pan.position.y = -0.09 + 0.0;
    block.add(pan);
    block.add(mesh(cyl(0.04, 0.04, 0.05, 6), mat('machined_steel'), [0, -0.44, 0.6]));
    // водяная помпа и шкив на переднем торце
    block.add(cylZ(0.14, 0.12, mat('cast_alum'), [0.25, 0.55, -1.08]));
    block.add(cylZ(0.11, 0.05, mat('machined_steel'), [0.25, 0.55, -1.16]));
    // крышка ГРМ
    block.add(mesh(box(0.84, 1.2, 0.05), mat('anodized_dark'), [0, 0.95, -1.06]));
    // фланец маховика / КПП
    block.add(mesh(ringGeo(0.62, 0.3, 0.05), iron, [0, CRANK_Y + 0.1, 1.04]));
    // масляный фильтр
    block.add(cylX(0.1, 0.22, mat('anodized_blue'), [0.64, 0.38, 0.35], 32));
    root.add(block);

    // --- Коленчатый вал ---
    const crank = part('part_crankshaft', { pivot: [0, CRANK_Y, 0] });
    const steel = mat('machined_steel');
    crank.add(cylZ(0.065, 2.2, steel, [0, CRANK_Y, 0], 32));
    BORES.forEach((z, i) => {
      const up = (i === 0 || i === 3) ? 1 : -1;
      const pinY = CRANK_Y + up * 0.13;
      crank.add(cylZ(0.055, 0.14, steel, [0, pinY, z], 28));
      [-0.1, 0.1].forEach(dz => {
        // щека + противовес
        crank.add(mesh(box(0.14, 0.22, 0.05), mat('dark_steel'), [0, CRANK_Y + up * 0.06, z + dz]));
        const cw = mesh(new T.CylinderGeometry(0.2, 0.2, 0.05, 32, 1, false, 0, Math.PI), mat('dark_steel'), [0, CRANK_Y, z + dz], [Math.PI / 2, 0, up > 0 ? Math.PI : 0]);
        crank.add(cw);
      });
    });
    crank.add(cylZ(0.16, 0.06, steel, [0, CRANK_Y, -1.12], 48));   // шкив
    crank.add(mesh(ringGeo(0.42, 0.07, 0.04, [], 0.006), steel, [0, CRANK_Y, 1.13])); // маховик-фланец
    root.add(crank);

    // --- Поршни с шатунами ---
    BORES.forEach((z, i) => {
      const id = 'part_piston_0' + (i + 1);
      const pst = part(id);
      const top = 0.92;
      pst.add(mesh(cyl(BORE_R - 0.008, BORE_R - 0.008, 0.2, 40), mat('bright_alum'), [0, top, z]));
      // днище с выемкой
      pst.add(mesh(cyl(BORE_R * 0.6, BORE_R * 0.6, 0.012, 32), mat('dark_steel'), [0, top + 0.1, z]));
      // поршневые кольца
      [0.06, 0.03, 0.0].forEach(dy => {
        const r = new T.Mesh(new T.TorusGeometry(BORE_R - 0.004, 0.006, 6, 40), mat('dark_steel'));
        r.rotation.x = Math.PI / 2; r.position.set(0, top + dy, z); pst.add(r);
      });
      // палец и шатун
      pst.add(cylX(0.03, 0.3, mat('machined_steel'), [0, top - 0.06, z], 16));
      const rodLen = top - 0.06 - (CRANK_Y + 0.13);
      pst.add(mesh(box(0.07, rodLen, 0.05), mat('machined_steel'), [0, top - 0.06 - rodLen / 2, z]));
      pst.add(cylZ(0.075, 0.07, mat('machined_steel'), [0, top - 0.06 - rodLen, z], 24));
      root.add(pst);
    });

    // --- Прокладка ГБЦ (MLS) ---
    const gasket = part('part_gasket_head');
    const gShape = roundedRect(1.04, 2.04, 0.04);
    BORES.forEach(z => gShape.holes.push(K.circlePath(BORE_R + 0.01, 0, z, true)));
    for (let i = 0; i < 5; i++) {
      [-0.42, 0.42].forEach(x => gShape.holes.push(K.circlePath(0.025, x, -0.8 + i * 0.4, true)));
    }
    gasket.add(mesh(new T.ExtrudeGeometry(gShape, { depth: 0.015, bevelEnabled: false, curveSegments: 28 }), mat('copper'), [0, DECK_Y + 0.08, 0], [Math.PI / 2, 0, 0]));
    root.add(gasket);

    // --- ГБЦ ---
    const head = part('part_cylinder_head');
    const alum = mat('cast_alum');
    head.add(mesh(box(1.04, 0.34, 2.04), alum, [0, DECK_Y + 0.26, 0]));
    // рёбра и каналы охлаждения
    for (let i = 0; i < 9; i++) {
      head.add(mesh(box(1.08, 0.03, 0.03), alum, [0, DECK_Y + 0.15, -0.96 + i * 0.24]));
    }
    // впускные каналы (сторона -X) и выпускные (+X)
    BORES.forEach(z => {
      head.add(cylX(0.075, 0.18, mat('cast_alum'), [-0.6, DECK_Y + 0.24, z], 24));
      head.add(cylX(0.065, 0.16, mat('hot_iron'), [0.58, DECK_Y + 0.22, z], 24));
    });
    // выпускной коллектор
    const exh = K.tube([[0.66, DECK_Y + 0.22, -0.72], [0.82, DECK_Y + 0.05, -0.4], [0.86, DECK_Y - 0.15, 0], [0.82, DECK_Y + 0.05, 0.4], [0.66, DECK_Y + 0.22, 0.72]], 0.06, 'hot_iron');
    head.add(exh);
    head.add(cylX(0.075, 0.25, mat('hot_iron'), [0.96, DECK_Y - 0.15, 0], 24));
    // постели распредвалов
    for (let i = 0; i < 5; i++) {
      [-0.22, 0.22].forEach(x => head.add(mesh(box(0.16, 0.08, 0.06), alum, [x, DECK_Y + 0.47, -0.88 + i * 0.44])));
    }
    root.add(head);

    // --- Распредвалы ---
    function camshaft(id, x) {
      const cam = part(id, { pivot: [x, DECK_Y + 0.55, 0] });
      const y = DECK_Y + 0.55;
      cam.add(cylZ(0.035, 2.1, mat('machined_steel'), [x, y, 0], 20));
      const lobe = new T.Shape();
      lobe.absarc(0, 0, 0.055, Math.PI * 0.1, Math.PI * 0.9, true);
      lobe.quadraticCurveTo(0, 0.16, Math.cos(Math.PI * 0.1) * 0.055, Math.sin(Math.PI * 0.1) * 0.055);
      const lobeGeo = new T.ExtrudeGeometry(lobe, { depth: 0.05, bevelEnabled: false, curveSegments: 16 });
      lobeGeo.translate(0, 0, -0.025);
      BORES.forEach((z, i) => {
        [-0.07, 0.07].forEach((dz, k) => {
          const l = mesh(lobeGeo, mat('machined_steel'), [x, y, z + dz], [0, 0, (i * Math.PI / 2) + k * 0.25 + (x > 0 ? 1.2 : 0)]);
          cam.add(l);
        });
      });
      // шестерня/фазовращатель VVT
      cam.add(mesh(K.gearGeo(28, 0.15, 0.175, 0.05, 0.03), mat(x < 0 ? 'brass_gold' : 'machined_steel'), [x, y, -1.12]));
      cam.add(cylZ(0.09, 0.07, mat('anodized_dark'), [x, y, -1.17], 32));
      return cam;
    }
    root.add(camshaft('part_camshaft_intake', -0.22));
    root.add(camshaft('part_camshaft_exhaust', 0.22));

    // --- Клапанная крышка + катушки зажигания ---
    const vc = part('part_valve_cover');
    const vcGeo = new T.ExtrudeGeometry(roundedRect(0.98, 0.2, 0.08), { depth: 1.96, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 });
    vcGeo.translate(0, 0, -0.98);
    vc.add(mesh(vcGeo, mat('anodized_dark'), [0, DECK_Y + 0.72, 0]));
    // декоративные рёбра
    for (let i = 0; i < 6; i++) vc.add(mesh(box(0.5, 0.02, 0.04), mat('machined_steel'), [-0.18, DECK_Y + 0.84, -0.85 + i * 0.12]));
    BORES.forEach(z => {
      vc.add(mesh(cyl(0.055, 0.055, 0.16, 24), mat('black_plastic'), [0.08, DECK_Y + 0.9, z]));
      vc.add(mesh(cyl(0.07, 0.07, 0.04, 24), mat('rs_red'), [0.08, DECK_Y + 0.99, z]));
    });
    vc.add(mesh(cyl(0.06, 0.06, 0.05, 6), mat('rs_red'), [-0.25, DECK_Y + 0.86, 0.6])); // крышка маслозаливной горловины
    vc.add(mesh(box(0.34, 0.012, 0.16), mat('white_print'), [-0.2, DECK_Y + 0.84, 0.2]));
    root.add(vc);

    // --- 10 болтов ГБЦ ---
    let n = 1;
    for (let i = 0; i < 5; i++) {
      [-0.46, 0.46].forEach(x => {
        const b = K.hexBolt(mat('machined_steel'), 0.12, 0.022);
        b.position.set(x, DECK_Y + 0.44, -0.8 + i * 0.4);
        b.name = 'part_bolt_' + String(n++).padStart(2, '0');
        root.add(b);
      });
    }
    return root;
  }

  /* ------------------------------------------------------------------ *
   * 2) Турбокомпрессор — ось ротора по Z
   * ------------------------------------------------------------------ */
  function buildTurbo(K) {
    const { T, mat, mesh, part, box, cyl, cylZ, cylX, ringGeo } = K;
    const root = new T.Group();
    const AX_Y = 0.9;

    function voluteTorus(R, rTube, m, z, rot) {
      const t = new T.Mesh(new T.TorusGeometry(R, rTube, 24, 64, Math.PI * 1.85), typeof m === 'string' ? mat(m) : m);
      t.position.set(0, AX_Y, z);
      t.rotation.z = rot || 0;
      return t;
    }

    // --- Картридж CHRA с валом и крыльчатками (вращается) ---
    const chra = part('part_chra_cartridge', { pivot: [0, AX_Y, 0] });
    chra.add(cylZ(0.2, 0.34, mat('machined_steel'), [0, AX_Y, 0], 48));
    chra.add(cylZ(0.24, 0.04, mat('machined_steel'), [0, AX_Y, -0.17], 48));
    chra.add(cylZ(0.24, 0.04, mat('machined_steel'), [0, AX_Y, 0.17], 48));
    chra.add(cylZ(0.03, 1.2, mat('dark_steel'), [0, AX_Y, 0], 16));
    // масляные/водяные штуцеры
    chra.add(mesh(cyl(0.04, 0.04, 0.14, 6), mat('brass_gold'), [0, AX_Y + 0.25, 0]));
    chra.add(mesh(cyl(0.035, 0.035, 0.12, 6), mat('brass_gold'), [0.22, AX_Y, 0.05], [0, 0, Math.PI / 2]));
    function wheel(z, n, r, len, m, dir) {
      const g = new T.Group();
      g.add(mesh(cyl(0.06, r * 0.45, len, 32), m, [0, 0, 0], [Math.PI / 2 * dir, 0, 0]));
      for (let i = 0; i < n; i++) {
        const b = mesh(box(0.012, r, len * 0.9), m);
        const a = (i / n) * Math.PI * 2;
        b.position.set(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0);
        b.rotation.set(0, 0.45 * dir, a + Math.PI / 2);
        g.add(b);
      }
      g.position.set(0, AX_Y, z);
      return g;
    }
    chra.add(wheel(-0.36, 12, 0.3, 0.2, mat('bright_alum'), 1));
    chra.add(wheel(0.38, 10, 0.28, 0.18, mat('dark_steel'), -1));
    root.add(chra);

    // --- Холодная улитка компрессора ---
    const comp = part('part_compressor_housing');
    const al = mat('bright_alum');
    comp.add(voluteTorus(0.38, 0.14, al, -0.36, 0.3));
    comp.add(mesh(ringGeo(0.4, 0.17, 0.12), al, [0, AX_Y, -0.36]));
    comp.add(cylZ(0.21, 0.3, mat('bright_alum'), [0, AX_Y, -0.6], 48, true));
    comp.add(mesh(new T.TorusGeometry(0.21, 0.025, 12, 48), al, [0, AX_Y, -0.75]));
    // выход на интеркулер
    comp.add(cylX(0.1, 0.4, al, [-0.42, AX_Y + 0.32, -0.36], 32, true));
    comp.add(mesh(new T.TorusGeometry(0.1, 0.018, 10, 32), al, [-0.62, AX_Y + 0.32, -0.36], [0, Math.PI / 2, 0]));
    root.add(comp);

    // --- Горячая улитка турбины ---
    const hotMat = mat('hot_iron', true);
    const turb = part('part_turbine_housing', { hotMat });
    turb.add(voluteTorus(0.36, 0.15, hotMat, 0.38, -0.4));
    turb.add(mesh(ringGeo(0.38, 0.16, 0.12), hotMat, [0, AX_Y, 0.38]));
    // фланец к коллектору (снизу)
    turb.add(mesh(cyl(0.13, 0.15, 0.3, 32), hotMat, [0.32, AX_Y - 0.4, 0.38]));
    turb.add(mesh(box(0.42, 0.04, 0.34), hotMat, [0.32, AX_Y - 0.56, 0.38]));
    // даунпайп
    turb.add(cylZ(0.17, 0.32, hotMat, [0, AX_Y, 0.6], 48, true));
    turb.add(mesh(ringGeo(0.26, 0.17, 0.035), hotMat, [0, AX_Y, 0.77]));
    root.add(turb);

    // --- Актуатор вестгейта ---
    const wg = part('part_wastegate_actuator');
    wg.add(mesh(cyl(0.14, 0.14, 0.1, 40), mat('brass_gold'), [0.05, AX_Y + 0.52, 0.0]));
    wg.add(mesh(new T.SphereGeometry(0.14, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('brass_gold'), [0.05, AX_Y + 0.57, 0.0]));
    wg.add(mesh(cyl(0.012, 0.012, 0.5, 10), mat('machined_steel'), [0.2, AX_Y + 0.42, 0.24], [0.9, 0, -0.5]));
    wg.add(mesh(box(0.08, 0.2, 0.02), mat('dark_steel'), [0.05, AX_Y + 0.38, -0.06]));
    wg.add(K.tube([[-0.05, AX_Y + 0.62, 0.0], [-0.2, AX_Y + 0.7, -0.2], [-0.3, AX_Y + 0.4, -0.36]], 0.015, 'black_plastic'));
    root.add(wg);

    // --- Впускной патрубок и конусный фильтр ---
    const intake = part('part_air_intake');
    intake.add(K.tube([[0, AX_Y, -0.78], [0, AX_Y, -0.95], [-0.15, AX_Y + 0.1, -1.15], [-0.45, AX_Y + 0.2, -1.25]], 0.2, 'anodized_blue'));
    const fil = new T.Group();
    fil.add(mesh(cyl(0.22, 0.3, 0.5, 48), mat('filter_red')));
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const p = mesh(box(0.025, 0.48, 0.04), mat('filter_red'), [Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27], [0, -a, 0.08 * Math.cos(a)]);
      fil.add(p);
    }
    fil.add(mesh(cyl(0.31, 0.31, 0.03, 48), mat('machined_steel'), [0, -0.26, 0]));
    fil.add(mesh(cyl(0.23, 0.23, 0.03, 48), mat('machined_steel'), [0, 0.26, 0]));
    fil.position.set(-0.75, AX_Y + 0.22, -1.25);
    fil.rotation.z = Math.PI / 2;
    intake.add(fil);
    root.add(intake);

    // --- Интеркулер ---
    const ic = part('part_intercooler');
    const IC_Y = 0.12;
    ic.add(mesh(box(1.4, 0.48, 0.12), mat('cast_alum'), [-0.1, IC_Y + 0.08, 0.0]));
    for (let i = 0; i < 34; i++) ic.add(mesh(box(0.008, 0.46, 0.14), mat('dark_steel'), [-0.78 + i * 0.04, IC_Y + 0.08, 0]));
    [-0.85, 0.65].forEach(x => ic.add(mesh(box(0.14, 0.56, 0.2), mat('bright_alum'), [x, IC_Y + 0.08, 0])));
    ic.add(K.tube([[-0.85, IC_Y + 0.38, 0], [-0.85, AX_Y - 0.1, -0.2], [-0.66, AX_Y + 0.32, -0.36]], 0.09, 'bright_alum'));
    ic.add(K.tube([[0.65, IC_Y + 0.38, 0], [0.75, IC_Y + 0.6, -0.3], [0.9, IC_Y + 0.6, -0.7]], 0.09, 'bright_alum'));
    root.add(ic);
    return root;
  }

  /* ------------------------------------------------------------------ *
   * 3) МКПП + дифференциал — оси валов по Z
   * ------------------------------------------------------------------ */
  function buildGearbox(K) {
    const { T, mat, mesh, part, box, cyl, cylZ, gearGeo, ringGeo } = K;
    const root = new T.Group();
    const IN_Y = 0.95, OUT_Y = 0.55;

    // --- Картер / колокол (оболочка) ---
    const bell = part('part_bell_housing');
    const al = mat('cast_alum', true);
    al.side = T.DoubleSide;
    const cone = mesh(new T.CylinderGeometry(0.62, 0.42, 0.55, 56, 1, true), al, [0, 0.8, -1.05], [-Math.PI / 2, 0, 0]);
    bell.add(cone);
    bell.add(mesh(ringGeo(0.68, 0.6, 0.05), al, [0, 0.8, -1.33]));
    // корпус шестерён (обечайка)
    const shell = mesh(new T.CylinderGeometry(0.46, 0.46, 1.55, 56, 1, true), al, [0, 0.76, 0], [Math.PI / 2, 0, 0]);
    shell.scale.set(1.0, 1, 0.92);
    bell.add(shell);
    bell.add(mesh(ringGeo(0.47, 0.0, 0.04), al, [0, 0.76, 0.78]));
    for (let i = 0; i < 6; i++) {
      const rib = mesh(new T.TorusGeometry(0.47, 0.018, 8, 56), al, [0, 0.76, -0.65 + i * 0.26]);
      bell.add(rib);
    }
    // болты по фланцу
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      bell.add(mesh(cyl(0.025, 0.025, 0.05, 6), mat('machined_steel'), [Math.cos(a) * 0.64, 0.8 + Math.sin(a) * 0.64, -1.36], [Math.PI / 2, 0, 0]));
    }
    root.add(bell);

    // --- Первичный вал ---
    const inp = part('part_input_shaft', { pivot: [0, IN_Y, 0] });
    inp.add(cylZ(0.045, 2.0, mat('machined_steel'), [0, IN_Y, -0.35], 24));
    // шлицы
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      inp.add(mesh(box(0.012, 0.012, 0.3), mat('machined_steel'), [Math.cos(a) * 0.05, IN_Y + Math.sin(a) * 0.05, -1.2]));
    }
    [[-0.5, 12, 0.08], [-0.2, 18, 0.12], [0.15, 24, 0.16], [0.45, 30, 0.2]].forEach(([z, t, r]) => {
      inp.add(mesh(gearGeo(t, r, r + 0.03, 0.1, 0.04), mat('machined_steel'), [0, IN_Y, z]));
    });
    root.add(inp);

    // --- Вторичный вал с шестернями ---
    const out = part('part_output_shaft', { pivot: [0, OUT_Y, 0] });
    out.add(cylZ(0.05, 1.7, mat('machined_steel'), [0, OUT_Y, 0], 24));
    [[-0.5, 34, 0.25], [-0.2, 28, 0.21], [0.15, 22, 0.17], [0.45, 16, 0.13]].forEach(([z, t, r]) => {
      out.add(mesh(gearGeo(t, r, r + 0.03, 0.1, 0.05), mat('dark_steel'), [0, OUT_Y, z]));
    });
    out.add(mesh(gearGeo(14, 0.08, 0.11, 0.12, 0.04), mat('machined_steel'), [0, OUT_Y, 0.78]));
    root.add(out);

    // --- Синхронизатор (на вторичном валу) ---
    const syn = part('part_synchro_hub', { pivot: [0, OUT_Y, -0.35] });
    syn.add(mesh(ringGeo(0.17, 0.06, 0.09, [], 0.01), mat('brass_gold'), [0, OUT_Y, -0.35]));
    syn.add(mesh(new T.TorusGeometry(0.17, 0.025, 12, 48), mat('machined_steel'), [0, OUT_Y, -0.35]));
    syn.add(mesh(ringGeo(0.15, 0.08, 0.03), mat('brass_gold'), [0, OUT_Y, -0.41]));
    syn.add(mesh(ringGeo(0.15, 0.08, 0.03), mat('brass_gold'), [0, OUT_Y, -0.29]));
    root.add(syn);

    // --- Дифференциал с ведомой шестернёй ---
    const DIFF = [0, 0.2, 0.95];
    const diff = part('part_differential', { pivot: DIFF });
    diff.add(mesh(gearGeo(41, 0.36, 0.4, 0.08, 0.14), mat('brass_gold'), DIFF));
    diff.add(mesh(new T.SphereGeometry(0.16, 32, 20), mat('cast_alum'), DIFF));
    diff.add(cylZ(0.06, 0.65, mat('machined_steel'), DIFF, 24));
    // конические сателлиты
    [[0.15, 0], [-0.15, 0]].forEach(([dx]) => diff.add(mesh(new T.ConeGeometry(0.07, 0.09, 16), mat('machined_steel'), [DIFF[0] + dx, DIFF[1], DIFF[2]], [0, 0, dx > 0 ? -Math.PI / 2 : Math.PI / 2])));
    // фланцы полуосей
    [-0.36, 0.36].forEach(dz => diff.add(mesh(ringGeo(0.11, 0.03, 0.03), mat('machined_steel'), [DIFF[0], DIFF[1], DIFF[2] + dz])));
    root.add(diff);

    // --- Поддон с магнитом ---
    const pan = part('part_gearbox_pan');
    pan.add(mesh(box(0.7, 0.12, 1.5), mat('anodized_dark'), [0, 0.18, -0.05]));
    for (let i = 0; i < 9; i++) pan.add(mesh(box(0.72, 0.04, 0.03), mat('anodized_dark'), [0, 0.11, -0.7 + i * 0.16]));
    pan.add(mesh(cyl(0.045, 0.045, 0.05, 6), mat('machined_steel'), [0.2, 0.1, 0.4]));
    pan.add(mesh(cyl(0.03, 0.03, 0.03, 16), mat('dark_steel'), [0.2, 0.075, 0.4]));
    root.add(pan);
    return root;
  }

  /* ------------------------------------------------------------------ *
   * 4) Тормозной узел — ось вращения диска по X
   * ------------------------------------------------------------------ */
  function buildBrakes(K) {
    const { T, mat, mesh, part, box, cyl, cylX, ringGeo, sectorGeo } = K;
    const root = new T.Group();
    const C = [0, 1.0, 0];
    const ROT_Y = Math.PI / 2; // ExtrudeGeometry along Z → turn to X

    // --- Ступица ---
    const hub = part('part_wheel_hub', { pivot: C });
    hub.add(cylX(0.22, 0.28, mat('machined_steel'), [-0.35, C[1], C[2]], 48));
    hub.add(cylX(0.32, 0.05, mat('machined_steel'), [-0.2, C[1], C[2]], 48));
    hub.add(cylX(0.12, 0.2, mat('dark_steel'), [-0.55, C[1], C[2]], 32));
    // тон-кольцо ABS
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      hub.add(mesh(box(0.04, 0.02, 0.02), mat('dark_steel'), [-0.42, C[1] + Math.cos(a) * 0.23, C[2] + Math.sin(a) * 0.23], [a, 0, 0]));
    }
    // шпильки 5×112
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      hub.add(cylX(0.022, 0.3, mat('machined_steel'), [0.1, C[1] + Math.cos(a) * 0.17, C[2] + Math.sin(a) * 0.17], 12));
    }
    root.add(hub);

    // --- Вентилируемый перфорированный диск ---
    const rotorMat = mat('machined_steel', true);
    rotorMat.roughness = 0.28;
    rotorMat.emissive = new T.Color(0x000000);
    const rotor = part('part_brake_rotor', { pivot: C, rotorMat });
    const drill = [];
    for (let ring = 0; ring < 3; ring++) {
      const n = 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.12;
        const r = 0.6 + ring * 0.09;
        drill.push([Math.cos(a) * r, Math.sin(a) * r, 0.018]);
      }
    }
    const faceGeo = ringGeo(0.9, 0.45, 0.05, drill, 0.004);
    [-0.07, 0.07].forEach(x => rotor.add(mesh(faceGeo, rotorMat, [x, C[1], C[2]], [0, ROT_Y, 0])));
    // вентиляционные лопатки
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      rotor.add(mesh(box(0.09, 0.4, 0.015), mat('dark_steel'), [0, C[1] + Math.cos(a) * 0.68, C[2] + Math.sin(a) * 0.68], [a + 0.25, 0, 0]));
    }
    // «колокол» диска
    const hat = mat('dark_steel');
    rotor.add(mesh(cyl(0.45, 0.45, 0.2, 56, true), hat, [-0.05, C[1], C[2]], [0, 0, Math.PI / 2]));
    const hatHoles = [];
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; hatHoles.push([Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.03]); }
    rotor.add(mesh(ringGeo(0.45, 0.07, 0.03, hatHoles), hat, [-0.15, C[1], C[2]], [0, ROT_Y, 0]));
    root.add(rotor);

    // --- Колодки ---
    const pads = part('part_brake_pads');
    const A0 = Math.PI * 0.32, A1 = Math.PI * 0.68;
    const padGeo = sectorGeo(0.58, 0.88, A0, A1, 0.04, 0.005);
    const plateGeo = sectorGeo(0.56, 0.9, A0 - 0.03, A1 + 0.03, 0.02);
    [-1, 1].forEach(s => {
      pads.add(mesh(padGeo, mat('pad_friction'), [s * 0.12, C[1], C[2]], [0, ROT_Y, 0]));
      pads.add(mesh(plateGeo, mat('dark_steel'), [s * 0.155, C[1], C[2]], [0, ROT_Y, 0]));
    });
    // датчик износа
    pads.add(K.tube([[0.17, C[1] + 0.88, C[2] - 0.05], [0.25, C[1] + 1.0, C[2] - 0.1], [0.3, C[1] + 1.05, C[2] - 0.35]], 0.01, 'black_plastic'));
    root.add(pads);

    // --- 6-поршневой суппорт ---
    const cal = part('part_caliper_body');
    const redMat = mat('rs_red');
    const sideGeo = sectorGeo(0.55, 1.0, A0 - 0.08, A1 + 0.08, 0.14, 0.03);
    [-1, 1].forEach(s => cal.add(mesh(sideGeo, redMat, [s * 0.24, C[1], C[2]], [0, ROT_Y, 0])));
    // мост над диском
    cal.add(mesh(sectorGeo(0.92, 1.02, A0 - 0.04, A1 + 0.04, 0.5, 0.02), redMat, [0, C[1], C[2]], [0, ROT_Y, 0]));
    // поршни (видны торцы)
    for (let i = 0; i < 3; i++) {
      const a = A0 + (A1 - A0) * (0.2 + i * 0.3);
      [-1, 1].forEach(s => cal.add(cylX(0.06, 0.04, mat('machined_steel'), [s * 0.33, C[1] + Math.sin(a) * 0.77, C[2] + Math.cos(a) * 0.77], 24)));
    }
    // логотип RS
    cal.add(mesh(box(0.01, 0.07, 0.24), mat('white_print'), [0.315, C[1] + 0.82, C[2]]));
    // штуцер прокачки
    cal.add(mesh(cyl(0.02, 0.02, 0.08, 6), mat('brass_gold'), [0.26, C[1] + 1.04, C[2] - 0.25]));
    root.add(cal);

    // --- Болты крепления суппорта ---
    const bolts = part('part_caliper_bolts');
    [-0.36, 0.36].forEach(dz => {
      const b = K.hexBolt(mat('bright_alum'), 0.25, 0.035);
      b.rotation.z = -Math.PI / 2;
      b.position.set(-0.4, C[1] + 0.7, C[2] + dz);
      bolts.add(b);
    });
    root.add(bolts);

    // --- Шланг и датчик ABS ---
    const abs = part('part_abs_line');
    abs.add(K.tube([[0.26, C[1] + 1.04, C[2] - 0.15], [0.35, C[1] + 1.25, C[2] - 0.3], [0.1, C[1] + 1.45, C[2] - 0.55], [-0.4, C[1] + 1.5, C[2] - 0.7]], 0.025, 'anodized_blue'));
    abs.add(mesh(cyl(0.045, 0.045, 0.14, 6), mat('machined_steel'), [0.26, C[1] + 1.1, C[2] - 0.17]));
    abs.add(cylX(0.04, 0.16, mat('black_plastic'), [-0.5, C[1] - 0.24, C[2]], 20));
    abs.add(K.tube([[-0.58, C[1] - 0.24, C[2]], [-0.75, C[1] - 0.1, C[2] + 0.1], [-0.8, C[1] + 0.4, C[2] + 0.3]], 0.012, 'black_plastic'));
    root.add(abs);

    // --- Главный тормозной цилиндр с бачком ---
    const mc = part('part_master_cylinder');
    const MC = [-0.75, C[1] + 0.95, C[2] - 0.75];
    mc.add(cylX(0.08, 0.5, mat('cast_alum'), MC, 32));
    mc.add(mesh(box(0.34, 0.2, 0.2), mat('fluid'), [MC[0], MC[1] + 0.17, MC[2]]));
    mc.add(mesh(cyl(0.06, 0.06, 0.05, 24), mat('black_plastic'), [MC[0], MC[1] + 0.3, MC[2]]));
    mc.add(cylX(0.11, 0.04, mat('dark_steel'), [MC[0] - 0.27, MC[1], MC[2]], 32));
    root.add(mc);
    return root;
  }

  /* ------------------------------------------------------------------ *
   * 5) Подвеска MacPherson + рулевая рейка ЭУР — стойка по Y
   * ------------------------------------------------------------------ */
  function buildSuspension(K) {
    const { T, mat, mesh, part, box, cyl, cylX, ringGeo } = K;
    const root = new T.Group();
    const SX = 0.35;

    class Helix extends T.Curve {
      constructor(r, h, turns, y0) { super(); this.r = r; this.h = h; this.turns = turns; this.y0 = y0; }
      getPoint(t, target) {
        const v = target || new T.Vector3();
        const a = t * Math.PI * 2 * this.turns;
        return v.set(SX + Math.cos(a) * this.r, this.y0 + t * this.h, Math.sin(a) * this.r);
      }
    }

    // --- Верхняя опора ---
    const top = part('part_strut_top_mount');
    top.add(mesh(cyl(0.26, 0.28, 0.06, 48), mat('anodized_dark'), [SX, 2.08, 0]));
    top.add(mesh(new T.TorusGeometry(0.2, 0.03, 12, 48), mat('rubber'), [SX, 2.04, 0], [Math.PI / 2, 0, 0]));
    top.add(mesh(cyl(0.2, 0.2, 0.04, 40), mat('rs_red'), [SX, 2.0, 0]));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      top.add(mesh(cyl(0.018, 0.018, 0.14, 10), mat('machined_steel'), [SX + Math.cos(a) * 0.2, 2.16, Math.sin(a) * 0.2]));
    }
    top.add(mesh(cyl(0.035, 0.035, 0.05, 6), mat('machined_steel'), [SX, 2.13, 0]));
    root.add(top);

    // --- Пружина ---
    const spring = part('part_coil_spring');
    spring.add(mesh(new T.TubeGeometry(new Helix(0.2, 0.78, 6.5, 1.18), 260, 0.03, 10, false), mat('rs_red')));
    root.add(spring);

    // --- Амортизатор ---
    const shock = part('part_shock_absorber');
    shock.add(mesh(cyl(0.035, 0.035, 0.5, 20), mat('machined_steel'), [SX, 1.72, 0]));
    shock.add(mesh(cyl(0.09, 0.09, 0.95, 40), mat('anodized_blue'), [SX, 0.95, 0]));
    shock.add(mesh(cyl(0.24, 0.24, 0.03, 40), mat('dark_steel'), [SX, 1.17, 0])); // нижняя чашка пружины
    shock.add(mesh(cyl(0.22, 0.22, 0.03, 40), mat('dark_steel'), [SX, 1.97, 0]));  // верхняя чашка
    shock.add(mesh(cyl(0.05, 0.07, 0.15, 20), mat('rubber'), [SX, 1.88, 0]));      // отбойник
    // скоба крепления к кулаку
    shock.add(mesh(box(0.06, 0.28, 0.16), mat('dark_steel'), [SX - 0.1, 0.48, 0]));
    shock.add(mesh(box(0.06, 0.28, 0.16), mat('dark_steel'), [SX + 0.1, 0.48, 0]));
    root.add(shock);

    // --- Поворотный кулак + шаровая опора ---
    const bj = part('part_ball_joint');
    const kn = new T.Shape();
    kn.moveTo(-0.08, 0.0); kn.lineTo(0.1, 0.0); kn.lineTo(0.16, 0.25); kn.lineTo(0.1, 0.42); kn.lineTo(-0.04, 0.42); kn.lineTo(-0.12, 0.2); kn.closePath();
    kn.holes.push(K.circlePath(0.06, 0.03, 0.2, true));
    const knGeo = new T.ExtrudeGeometry(kn, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    knGeo.translate(0, 0, -0.06);
    bj.add(mesh(knGeo, mat('cast_alum'), [SX + 0.05, 0.0, 0], [0, Math.PI / 2, 0]));
    bj.add(mesh(new T.SphereGeometry(0.06, 24, 16), mat('machined_steel'), [SX + 0.05, -0.02, 0]));
    bj.add(mesh(cyl(0.07, 0.09, 0.08, 24), mat('rubber'), [SX + 0.05, 0.04, 0]));
    bj.add(cylX(0.1, 0.12, mat('machined_steel'), [SX + 0.26, 0.2, 0], 32)); // цапфа ступицы
    root.add(bj);

    // --- Нижний рычаг ---
    const arm = part('part_control_arm');
    const as = new T.Shape();
    as.moveTo(0, -0.05);
    as.quadraticCurveTo(-0.5, -0.12, -1.1, -0.42);
    as.lineTo(-1.15, -0.3);
    as.quadraticCurveTo(-0.95, 0.0, -1.1, 0.42);
    as.lineTo(-1.0, 0.48);
    as.quadraticCurveTo(-0.5, 0.15, 0, 0.07);
    as.closePath();
    as.holes.push((() => { const h = new T.Path(); h.moveTo(-0.85, -0.12); h.quadraticCurveTo(-0.55, 0.0, -0.85, 0.15); h.quadraticCurveTo(-0.95, 0.0, -0.85, -0.12); return h; })());
    const armGeo = new T.ExtrudeGeometry(as, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 24 });
    armGeo.translate(0, 0, -0.035);
    arm.add(mesh(armGeo, mat('cast_alum'), [SX + 0.05, -0.06, 0], [Math.PI / 2, 0, 0]));
    // сайлентблоки
    [[-1.1, -0.38], [-1.05, 0.45]].forEach(([x, z]) => {
      arm.add(cylX(0.075, 0.14, mat('rubber'), [SX + 0.05 + x, -0.06, z], 24));
      arm.add(cylX(0.03, 0.16, mat('machined_steel'), [SX + 0.05 + x, -0.06, z], 12));
    });
    root.add(arm);

    // --- Рулевая рейка ЭУР ---
    const rack = part('part_steering_rack');
    rack.add(cylX(0.07, 1.3, mat('cast_alum'), [-0.55, 0.3, -0.45], 32));
    rack.add(K.bellows(0.28, 0.07, 'rubber', [0.24, 0.3, -0.45]));
    rack.add(mesh(cyl(0.12, 0.12, 0.3, 32), mat('anodized_dark'), [-0.35, 0.22, -0.62], [Math.PI / 2.6, 0, 0])); // мотор ЭУР
    rack.add(mesh(box(0.16, 0.14, 0.18), mat('black_plastic'), [-0.35, 0.42, -0.65]));
    rack.add(mesh(cyl(0.04, 0.04, 0.5, 16), mat('machined_steel'), [-0.7, 0.55, -0.45], [0, 0, 0.35]));
    root.add(rack);

    // --- Рулевая тяга и наконечник ---
    const tie = part('part_tie_rod');
    tie.add(cylX(0.025, 0.38, mat('machined_steel'), [0.55, 0.3, -0.45], 16));
    tie.add(mesh(new T.SphereGeometry(0.05, 20, 14), mat('dark_steel'), [0.38, 0.3, -0.45]));
    tie.add(mesh(box(0.12, 0.07, 0.07), mat('dark_steel'), [0.77, 0.3, -0.42]));
    tie.add(mesh(cyl(0.03, 0.03, 0.12, 16), mat('machined_steel'), [0.8, 0.24, -0.4]));
    root.add(tie);
    return root;
  }

  const BUILDERS = {
    engine: buildEngine,
    turbo: buildTurbo,
    gearbox: buildGearbox,
    brakes: buildBrakes,
    suspension: buildSuspension
  };

  window.AMKMechCAD = {
    has: (id) => !!BUILDERS[id],
    build(T, id) {
      const fn = BUILDERS[id];
      if (!fn || !T) return null;
      try {
        const root = fn(buildKit(T));
        // У каждой детали — собственные экземпляры материалов, чтобы «Рентген»
        // и подсветка одной детали не меняли соседние.
        root.children.forEach((partObj) => {
          const own = new Map();
          ['hotMat', 'rotorMat'].forEach(k => { if (partObj.userData[k]) own.set(partObj.userData[k], partObj.userData[k]); });
          partObj.traverse((o) => {
            if (!o.isMesh || !o.material) return;
            if (!own.has(o.material)) own.set(o.material, o.material.clone());
            o.material = own.get(o.material);
          });
        });
        return root;
      } catch (e) {
        console.warn('[AMKMechCAD] build failed:', id, e);
        return null;
      }
    }
  };
})();
