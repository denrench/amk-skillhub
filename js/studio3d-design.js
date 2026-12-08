/**
 * AMK SkillHub × NyVor · 3D Studio: Interactive 3D Graphic Design & Drawing Studio
 * Students draw, paint shapes, apply Pantone/CMYK palettes, place typography & stamps
 * on a live 2D artwork canvas that updates real 3D packaging/merch mockups in real time,
 * with PBR surface finishes (Matte, Gloss, Metallic, Craft) and PNG export.
 */
(function () {
  'use strict';

  const PANTONE_SWATCHES = [
    '#0ea5e9', '#6366f1', '#ec4899', '#ef4444', '#f97316',
    '#eab308', '#22c55e', '#14b8a6', '#0f172a', '#ffffff'
  ];

  const FINISHES = [
    { id: 'matte', label: 'Матовый', roughness: 0.78, metalness: 0.04 },
    { id: 'gloss', label: 'Глянец', roughness: 0.14, metalness: 0.12 },
    { id: 'foil', label: 'Металлик', roughness: 0.25, metalness: 0.78 },
    { id: 'craft', label: 'Крафт', roughness: 0.92, metalness: 0.0 }
  ];

  let apiRef = null;
  let activeMockup = 'box'; // 'box' | 'cup' | 'poster' | 'tote'
  let activeFinish = 'matte';
  let activeTool = 'brush'; // 'brush' | 'marker' | 'eraser' | 'rect' | 'circle' | 'line' | 'text' | 'fill'
  let activeColor = '#0ea5e9';
  let brushSize = 14;
  let showBleed = false;
  let textInputVal = 'AMK × NYVOR';

  let artCanvas = null;
  let artCtx = null;
  let artTexture = null;
  let surfaceMaterials = [];
  let undoStack = [];
  let isDrawing = false;
  let startPt = null;
  let snapshotImg = null;

  function ensureArtCanvas() {
    if (artCanvas) return;
    artCanvas = document.createElement('canvas');
    artCanvas.width = 800;
    artCanvas.height = 600;
    artCtx = artCanvas.getContext('2d');
    drawPreset('cyber');
  }

  function pushUndo() {
    if (!artCtx) return;
    try {
      undoStack.push(artCtx.getImageData(0, 0, artCanvas.width, artCanvas.height));
      if (undoStack.length > 18) undoStack.shift();
    } catch (e) {}
  }

  function syncTexture() {
    if (artTexture) artTexture.needsUpdate = true;
    const preview = document.getElementById('s3d-design-canvas');
    if (preview && artCanvas) {
      const pCtx = preview.getContext('2d');
      pCtx.clearRect(0, 0, preview.width, preview.height);
      pCtx.drawImage(artCanvas, 0, 0, preview.width, preview.height);
      if (showBleed) {
        pCtx.save();
        pCtx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        pCtx.setLineDash([6, 4]);
        pCtx.lineWidth = 2;
        pCtx.strokeRect(18, 18, preview.width - 36, preview.height - 36);
        pCtx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
        pCtx.strokeRect(38, 38, preview.width - 76, preview.height - 76);
        pCtx.restore();
      }
    }
  }

  function drawPreset(kind) {
    if (!artCtx) return;
    pushUndo();
    const w = artCanvas.width, h = artCanvas.height;
    if (kind === 'cyber') {
      const grd = artCtx.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, '#070b14');
      grd.addColorStop(0.55, '#1e1b4b');
      grd.addColorStop(1, '#0284c7');
      artCtx.fillStyle = grd;
      artCtx.fillRect(0, 0, w, h);
      // Bauhaus geometric circles
      artCtx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      artCtx.beginPath(); artCtx.arc(w * 0.72, h * 0.34, 150, 0, Math.PI * 2); artCtx.fill();
      artCtx.fillStyle = 'rgba(236, 72, 153, 0.32)';
      artCtx.beginPath(); artCtx.arc(w * 0.25, h * 0.72, 110, 0, Math.PI * 2); artCtx.fill();
      artCtx.fillStyle = '#ffffff';
      artCtx.font = '900 58px Inter, system-ui, sans-serif';
      artCtx.fillText('NYVOR STUDIO', 56, 250);
      artCtx.fillStyle = '#38bdf8';
      artCtx.font = '700 28px Inter, system-ui, sans-serif';
      artCtx.fillText('AMK SKILLHUB · EDITION 2026', 56, 305);
      artCtx.fillStyle = 'rgba(255,255,255,0.75)';
      artCtx.font = '600 20px monospace';
      artCtx.fillText('CMYK 300 DPI · BLEED 3MM · SWISS GRID', 56, 520);
    } else if (kind === 'coffee') {
      artCtx.fillStyle = '#f5f0e6';
      artCtx.fillRect(0, 0, w, h);
      artCtx.fillStyle = '#292524';
      artCtx.fillRect(0, 0, w, 130);
      artCtx.fillStyle = '#d97706';
      artCtx.beginPath(); artCtx.arc(w * 0.5, h * 0.54, 140, 0, Math.PI * 2); artCtx.fill();
      artCtx.fillStyle = '#ffffff';
      artCtx.font = '900 44px Inter, system-ui, sans-serif';
      artCtx.fillText('ALMATY ROAST', 56, 82);
      artCtx.fillStyle = '#1c1917';
      artCtx.font = '800 40px Inter, system-ui, sans-serif';
      artCtx.fillText('100% ARABICA', 240, 340);
      artCtx.font = '600 20px monospace';
      artCtx.fillText('DESIGNED AT AMK SKILLHUB × NYVOR', 180, 540);
    } else {
      artCtx.fillStyle = '#ffffff';
      artCtx.fillRect(0, 0, w, h);
    }
    syncTexture();
  }

  function addStamp(stampId) {
    if (!artCtx) return;
    pushUndo();
    const w = artCanvas.width, h = artCanvas.height;
    artCtx.save();
    if (stampId === 'nyvor') {
      artCtx.fillStyle = 'rgba(7, 11, 20, 0.88)';
      artCtx.fillRect(w - 280, h - 105, 240, 68);
      artCtx.strokeStyle = '#38bdf8';
      artCtx.lineWidth = 3;
      artCtx.strokeRect(w - 280, h - 105, 240, 68);
      artCtx.fillStyle = '#ffffff';
      artCtx.font = '900 26px Inter, sans-serif';
      artCtx.fillText('NV · NYVOR', w - 252, h - 62);
    } else if (stampId === 'barcode') {
      artCtx.fillStyle = '#ffffff';
      artCtx.fillRect(46, h - 115, 210, 78);
      artCtx.fillStyle = '#0f172a';
      for (let x = 60; x < 240; x += 6) {
        const bw = (x % 18 === 0) ? 4 : 2;
        artCtx.fillRect(x, h - 105, bw, 46);
      }
      artCtx.font = 'bold 14px monospace';
      artCtx.fillText('4 870202 600100', 72, h - 44);
    } else if (stampId === 'grid') {
      artCtx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      artCtx.lineWidth = 2;
      for (let x = 0; x <= w; x += 80) {
        artCtx.beginPath(); artCtx.moveTo(x, 0); artCtx.lineTo(x, h); artCtx.stroke();
      }
      for (let y = 0; y <= h; y += 80) {
        artCtx.beginPath(); artCtx.moveTo(0, y); artCtx.lineTo(w, y); artCtx.stroke();
      }
    }
    artCtx.restore();
    syncTexture();
  }

  function applyFinish() {
    const f = FINISHES.find(x => x.id === activeFinish) || FINISHES[0];
    surfaceMaterials.forEach(m => {
      m.roughness = f.roughness;
      m.metalness = f.metalness;
      m.needsUpdate = true;
    });
  }

  function buildMockupScene(api) {
    const T = api.THREE;
    const root = api.root;
    surfaceMaterials = [];

    ensureArtCanvas();
    artTexture = new T.CanvasTexture(artCanvas);
    artTexture.anisotropy = 4;

    const f = FINISHES.find(x => x.id === activeFinish) || FINISHES[0];
    const artMat = new T.MeshStandardMaterial({
      map: artTexture,
      roughness: f.roughness,
      metalness: f.metalness
    });
    surfaceMaterials.push(artMat);

    const sideMat = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.22 });
    const podiumMat = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.72 });
    const trimMat = new T.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.9 });
    const ledRingMat = new T.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.95, roughness: 0.2 });

    // Studio Podium with glowing LED ring + brushed aluminum collar
    const podium = new T.Group();
    const ped = new T.Mesh(new T.CylinderGeometry(1.16, 1.28, 0.14, 64), podiumMat);
    ped.position.set(0, 0.07, 0);
    podium.add(ped);
    const pedTop = new T.Mesh(new T.CylinderGeometry(1.1, 1.14, 0.03, 64), trimMat);
    pedTop.position.set(0, 0.155, 0);
    podium.add(pedTop);
    const ledRing = new T.Mesh(new T.TorusGeometry(1.15, 0.016, 12, 64), ledRingMat);
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.set(0, 0.142, 0);
    podium.add(ledRing);
    root.add(podium);
    api.registerPart({
      id: 'dg_podium', name: 'Студийный подиум с LED-подсветкой', category: 'Студия рендера',
      spec: '5600 K · PBR Softbox · Алюминиевый обод',
      desc: 'Поворотная платформа для презентации готовой упаковки, постера или мерча.',
      group: podium, explodeVec: [0, -0.38, 0]
    });

    if (activeMockup === 'box') {
      const boxGrp = new T.Group();
      const body = new T.Mesh(new T.BoxGeometry(1.1, 1.44, 0.72), [sideMat, sideMat, sideMat, sideMat, artMat, artMat]);
      body.position.set(0, 0.9, 0);
      boxGrp.add(body);
      // Luxury rigid-box inner neck collar (visible when lid opens!)
      const neck = new T.Mesh(new T.BoxGeometry(1.02, 0.18, 0.64), trimMat);
      neck.position.set(0, 1.66, 0);
      boxGrp.add(neck);
      root.add(boxGrp);
      api.registerPart({
        id: 'dg_box', name: 'Премиум-упаковка продукта (Rigid Box)', category: 'Мокап · Packaging',
        spec: '300 DPI · Вылет Bleed 3 мм · Внутренний борт',
        desc: 'Рисуйте на 2D-холсте справа — графика мгновенно переносится на 3D-упаковку.',
        group: boxGrp, explodeVec: [0, 0.45, 0]
      });
      const lidGrp = new T.Group();
      const lid = new T.Mesh(new T.BoxGeometry(1.15, 0.22, 0.77), sideMat);
      lid.position.set(0, 1.72, 0);
      lidGrp.add(lid);
      const lidTrim = new T.Mesh(new T.BoxGeometry(1.16, 0.018, 0.78), trimMat);
      lidTrim.position.set(0, 1.62, 0);
      lidGrp.add(lidTrim);
      root.add(lidGrp);
      api.registerPart({
        id: 'dg_lid', name: 'Верхняя крышка упаковки с фольгированием', category: 'Мокап · Packaging',
        spec: 'Картон 350 г/м² · Металлизированный кант',
        desc: 'Съемная крышка коробки с плотной телескопической посадкой.',
        group: lidGrp, explodeVec: [0, 1.12, 0]
      });
    } else if (activeMockup === 'cup') {
      const cupGrp = new T.Group();
      const cyl = new T.Mesh(new T.CylinderGeometry(0.46, 0.34, 1.38, 64, 1, false), [artMat, sideMat, sideMat]);
      cyl.position.set(0, 0.87, 0);
      cupGrp.add(cyl);
      const rim = new T.Mesh(new T.TorusGeometry(0.465, 0.02, 12, 48), trimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 1.56, 0);
      cupGrp.add(rim);
      root.add(cupGrp);
      api.registerPart({
        id: 'dg_cup', name: 'Фирменный стакан / Термокружка 360°', category: 'Мокап · Айдентика',
        spec: 'Цилиндрическая развёртка 360° · Ободок нерж.',
        desc: 'Весь рисунок с холста оборачивается вокруг стакана с учётом бликов выбранного материала.',
        group: cupGrp, explodeVec: [0, 0.45, 0]
      });
      const capGrp = new T.Group();
      const capBase = new T.Mesh(new T.CylinderGeometry(0.5, 0.49, 0.09, 48), sideMat);
      capBase.position.set(0, 1.61, 0);
      capGrp.add(capBase);
      const capStep = new T.Mesh(new T.CylinderGeometry(0.44, 0.48, 0.09, 48), sideMat);
      capStep.position.set(0, 1.69, 0);
      capGrp.add(capStep);
      const sipTab = new T.Mesh(new T.BoxGeometry(0.14, 0.05, 0.08), trimMat);
      sipTab.position.set(0, 1.74, 0.34);
      capGrp.add(sipTab);
      root.add(capGrp);
      api.registerPart({
        id: 'dg_cup_cap', name: 'Эргономичная крышка-поилка стакана', category: 'Мокап · Айдентика',
        spec: 'Пищевой полимер PP · Клапан-поилка',
        desc: 'Съемная двухступенчатая крышка для проверки посадки и силуэта.',
        group: capGrp, explodeVec: [0, 1.05, 0]
      });
    } else if (activeMockup === 'poster') {
      const posterGrp = new T.Group();
      const backBoard = new T.Mesh(new T.BoxGeometry(1.64, 2.06, 0.06), sideMat);
      backBoard.position.set(0, 1.24, -0.04);
      posterGrp.add(backBoard);
      // Museum white passe-partout mat
      const matBoard = new T.Mesh(new T.PlaneGeometry(1.52, 1.94), new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));
      matBoard.position.set(0, 1.24, -0.005);
      posterGrp.add(matBoard);
      const printPlane = new T.Mesh(new T.PlaneGeometry(1.36, 1.78), artMat);
      printPlane.position.set(0, 1.24, 0.008);
      posterGrp.add(printPlane);
      // 4 brushed aluminum gallery frame rails
      const railT = new T.Mesh(new T.BoxGeometry(1.68, 0.05, 0.09), trimMat); railT.position.set(0, 2.27, -0.02); posterGrp.add(railT);
      const railB = new T.Mesh(new T.BoxGeometry(1.68, 0.05, 0.09), trimMat); railB.position.set(0, 0.21, -0.02); posterGrp.add(railB);
      const railL = new T.Mesh(new T.BoxGeometry(0.05, 2.06, 0.09), trimMat); railL.position.set(-0.815, 1.24, -0.02); posterGrp.add(railL);
      const railR = new T.Mesh(new T.BoxGeometry(0.05, 2.06, 0.09), trimMat); railR.position.set(0.815, 1.24, -0.02); posterGrp.add(railR);
      // Anti-glare gallery glass
      const glass = new T.Mesh(new T.PlaneGeometry(1.56, 1.98), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.12 }));
      glass.position.set(0, 1.24, 0.022);
      posterGrp.add(glass);
      root.add(posterGrp);
      api.registerPart({
        id: 'dg_poster', name: 'Выставочный постер A1 в алюминиевой раме с паспарту', category: 'Мокап · Полиграфия',
        spec: '594 × 841 мм · Паспарту + антибликовое стекло',
        desc: 'Галерейная подача плаката с оценкой композиции, контраста и типографической сетки.',
        group: posterGrp, explodeVec: [0, 0.55, 0.35]
      });
    } else {
      const toteGrp = new T.Group();
      const bag = new T.Mesh(new T.BoxGeometry(1.22, 1.38, 0.26), [sideMat, sideMat, sideMat, sideMat, artMat, artMat]);
      bag.position.set(0, 0.88, 0);
      toteGrp.add(bag);
      const topHem = new T.Mesh(new T.BoxGeometry(1.24, 0.06, 0.28), sideMat);
      topHem.position.set(0, 1.56, 0);
      toteGrp.add(topHem);
      const handleL = new T.Mesh(new T.TorusGeometry(0.29, 0.032, 12, 32, Math.PI), sideMat);
      handleL.position.set(0, 1.58, 0.09);
      toteGrp.add(handleL);
      const handleR = new T.Mesh(new T.TorusGeometry(0.29, 0.032, 12, 32, Math.PI), sideMat);
      handleR.position.set(0, 1.58, -0.09);
      toteGrp.add(handleR);
      root.add(toteGrp);
      api.registerPart({
        id: 'dg_tote', name: 'Мерч-шоппер (Текстильная сумка с усиленным кантом)', category: 'Мокап · Мерч',
        spec: 'Хлопок 280 г/м² · Шелкография / DTF',
        desc: 'Проверка принта и логотипа на текстильном носителе.',
        group: toteGrp, explodeVec: [0, 0.5, 0]
      });
    }

    api.setCameraView([2.1, 1.55, 2.75], [0, 1.0, 0]);
  }

  function bindDrawingCanvas() {
    const canvas = document.getElementById('s3d-design-canvas');
    if (!canvas) return;
    syncTexture();

    function getPt(e) {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * artCanvas.width,
        y: ((e.clientY - r.top) / r.height) * artCanvas.height
      };
    }

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      const pt = getPt(e);
      pushUndo();

      if (activeTool === 'fill') {
        artCtx.fillStyle = activeColor;
        artCtx.fillRect(0, 0, artCanvas.width, artCanvas.height);
        syncTexture();
        return;
      }
      if (activeTool === 'text') {
        artCtx.save();
        artCtx.fillStyle = activeColor;
        artCtx.font = `900 ${Math.max(24, brushSize * 3)}px Inter, system-ui, sans-serif`;
        artCtx.fillText(textInputVal || 'NYVOR', pt.x, pt.y);
        artCtx.restore();
        syncTexture();
        return;
      }

      isDrawing = true;
      startPt = pt;
      snapshotImg = artCtx.getImageData(0, 0, artCanvas.width, artCanvas.height);

      if (activeTool === 'brush' || activeTool === 'marker' || activeTool === 'eraser') {
        artCtx.beginPath();
        artCtx.moveTo(pt.x, pt.y);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDrawing) return;
      const pt = getPt(e);

      if (activeTool === 'brush' || activeTool === 'marker' || activeTool === 'eraser') {
        artCtx.save();
        artCtx.lineCap = 'round';
        artCtx.lineJoin = 'round';
        artCtx.lineWidth = activeTool === 'marker' ? brushSize * 1.6 : brushSize;
        artCtx.globalAlpha = activeTool === 'marker' ? 0.35 : 1;
        artCtx.strokeStyle = activeTool === 'eraser' ? '#ffffff' : activeColor;
        artCtx.lineTo(pt.x, pt.y);
        artCtx.stroke();
        artCtx.restore();
        syncTexture();
      } else if (snapshotImg) {
        artCtx.putImageData(snapshotImg, 0, 0);
        artCtx.save();
        artCtx.strokeStyle = activeColor;
        artCtx.fillStyle = activeColor;
        artCtx.lineWidth = Math.max(3, brushSize * 0.45);
        if (activeTool === 'rect') {
          artCtx.fillRect(startPt.x, startPt.y, pt.x - startPt.x, pt.y - startPt.y);
        } else if (activeTool === 'circle') {
          const rad = Math.hypot(pt.x - startPt.x, pt.y - startPt.y);
          artCtx.beginPath(); artCtx.arc(startPt.x, startPt.y, rad, 0, Math.PI * 2); artCtx.fill();
        } else if (activeTool === 'line') {
          artCtx.beginPath(); artCtx.moveTo(startPt.x, startPt.y); artCtx.lineTo(pt.x, pt.y); artCtx.stroke();
        }
        artCtx.restore();
        syncTexture();
      }
    });

    const endDraw = () => {
      isDrawing = false;
      startPt = null;
      snapshotImg = null;
    };
    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);
  }

  function renderPanel() {
    if (!apiRef) return;
    const body = apiRef.getPanelBody();

    const mockups = [
      { id: 'box', label: 'Коробка' },
      { id: 'cup', label: 'Стакан' },
      { id: 'poster', label: 'Постер' },
      { id: 'tote', label: 'Шоппер' }
    ];

    const tools = [
      { id: 'brush', label: 'Кисть' },
      { id: 'marker', label: 'Маркер' },
      { id: 'rect', label: 'Прямоуг.' },
      { id: 'circle', label: 'Круг' },
      { id: 'line', label: 'Линия' },
      { id: 'text', label: 'Текст' },
      { id: 'fill', label: 'Заливка' },
      { id: 'eraser', label: 'Ластик' }
    ];

    body.innerHTML = `
      <div class="s3d-status-bar"><strong>1. 3D-Носитель (Мокап)</strong></div>
      <div class="s3d-tool-grid">
        ${mockups.map(m => `<button type="button" class="s3d-tool-btn ${activeMockup === m.id ? 'is-active' : ''}" data-dg-mockup="${m.id}">${m.label}</button>`).join('')}
      </div>

      <div class="s3d-status-bar"><strong>2. Материал поверхности (PBR)</strong></div>
      <div class="s3d-tool-grid">
        ${FINISHES.map(f => `<button type="button" class="s3d-tool-btn ${activeFinish === f.id ? 'is-active' : ''}" data-dg-finish="${f.id}">${f.label}</button>`).join('')}
      </div>

      <div class="s3d-status-bar">
        <strong>3. Холст рисования → 3D Live</strong>
        <button type="button" class="s3d-part-toggle" id="s3d-dg-bleed">${showBleed ? 'Вылеты: ВКЛ' : 'Вылеты 3мм'}</button>
      </div>
      <div class="s3d-draw-canvas-box">
        <canvas id="s3d-design-canvas" width="400" height="300" aria-label="Холст графического дизайна"></canvas>
      </div>

      <div class="s3d-tool-grid">
        ${tools.map(t => `<button type="button" class="s3d-tool-btn ${activeTool === t.id ? 'is-active' : ''}" data-dg-tool="${t.id}">${t.label}</button>`).join('')}
      </div>

      <div class="s3d-design-row">
        <input type="text" id="s3d-dg-text" value="${apiRef.escapeHtml(textInputVal)}" placeholder="Текст для макета..." aria-label="Текст типографики">
        <input type="color" id="s3d-dg-color" value="${activeColor}" aria-label="Выбор цвета" style="width:36px;height:32px;border:none;background:none;cursor:pointer;">
      </div>

      <div class="s3d-swatches">
        ${PANTONE_SWATCHES.map(c => `<button type="button" class="s3d-swatch ${activeColor.toLowerCase() === c ? 'is-active' : ''}" style="background:${c};" data-dg-swatch="${c}" aria-label="Цвет ${c}"></button>`).join('')}
      </div>

      <div class="s3d-design-row">
        <span style="font-size:0.75rem;color:var(--muted);">Размер: <strong id="s3d-dg-size-lbl">${brushSize}px</strong></span>
        <input type="range" id="s3d-dg-size" min="3" max="48" value="${brushSize}" aria-label="Размер кисти или шрифта">
      </div>

      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
        <button type="button" class="s3d-btn" data-dg-stamp="nyvor">+ Лого NyVor</button>
        <button type="button" class="s3d-btn" data-dg-stamp="barcode">+ Штрих-код</button>
        <button type="button" class="s3d-btn" data-dg-stamp="grid">+ Сетка</button>
        <button type="button" class="s3d-btn" id="s3d-dg-undo">Отменить</button>
      </div>

      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
        <button type="button" class="s3d-btn" data-dg-preset="cyber">Пресет Cyber</button>
        <button type="button" class="s3d-btn" data-dg-preset="coffee">Пресет Кофе</button>
        <button type="button" class="s3d-btn danger" data-dg-preset="clear">Чистый лист</button>
      </div>

      <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-top:0.2rem;">
        <button type="button" class="s3d-btn primary" id="s3d-dg-exp-3d" style="flex:1;">Скачать 3D PNG</button>
        <button type="button" class="s3d-btn success" id="s3d-dg-exp-2d" style="flex:1;">Скачать макет</button>
      </div>
    `;

    body.querySelectorAll('[data-dg-mockup]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeMockup = btn.getAttribute('data-dg-mockup');
        apiRef.loadProfession('graphic_design');
      });
    });

    body.querySelectorAll('[data-dg-finish]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFinish = btn.getAttribute('data-dg-finish');
        applyFinish();
        renderPanel();
      });
    });

    body.querySelectorAll('[data-dg-tool]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTool = btn.getAttribute('data-dg-tool');
        renderPanel();
      });
    });

    body.querySelectorAll('[data-dg-swatch]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeColor = btn.getAttribute('data-dg-swatch');
        renderPanel();
      });
    });

    const colInp = document.getElementById('s3d-dg-color');
    if (colInp) colInp.addEventListener('input', () => { activeColor = colInp.value; });

    const txtInp = document.getElementById('s3d-dg-text');
    if (txtInp) txtInp.addEventListener('input', () => { textInputVal = txtInp.value; });

    const szInp = document.getElementById('s3d-dg-size');
    const szLbl = document.getElementById('s3d-dg-size-lbl');
    if (szInp) {
      szInp.addEventListener('input', () => {
        brushSize = Number(szInp.value) || 14;
        if (szLbl) szLbl.textContent = brushSize + 'px';
      });
    }

    const bleedBtn = document.getElementById('s3d-dg-bleed');
    if (bleedBtn) bleedBtn.addEventListener('click', () => { showBleed = !showBleed; renderPanel(); });

    body.querySelectorAll('[data-dg-stamp]').forEach(btn => {
      btn.addEventListener('click', () => addStamp(btn.getAttribute('data-dg-stamp')));
    });

    body.querySelectorAll('[data-dg-preset]').forEach(btn => {
      btn.addEventListener('click', () => drawPreset(btn.getAttribute('data-dg-preset')));
    });

    const undoBtn = document.getElementById('s3d-dg-undo');
    if (undoBtn) {
      undoBtn.addEventListener('click', () => {
        if (undoStack.length > 0 && artCtx) {
          artCtx.putImageData(undoStack.pop(), 0, 0);
          syncTexture();
        }
      });
    }

    const exp3d = document.getElementById('s3d-dg-exp-3d');
    if (exp3d) {
      exp3d.addEventListener('click', () => {
        if (!apiRef || !apiRef.renderer) return;
        const a = document.createElement('a');
        a.download = `amk-nyvor-3d-${activeMockup}.png`;
        a.href = apiRef.renderer.domElement.toDataURL('image/png');
        a.click();
      });
    }

    const exp2d = document.getElementById('s3d-dg-exp-2d');
    if (exp2d) {
      exp2d.addEventListener('click', () => {
        if (!artCanvas) return;
        const a = document.createElement('a');
        a.download = `amk-nyvor-layout-${activeMockup}.png`;
        a.href = artCanvas.toDataURL('image/png');
        a.click();
      });
    }

    bindDrawingCanvas();
  }

  function mount(api) {
    apiRef = api;
    api.setBadge('Графический дизайн · 3D Мокапы + Live Холст');
    api.setPanelHeader('3D-Студия Графического дизайна', 'Рисуйте, добавляйте шрифты, штампы и смотрите результат в 3D мгновенно');
    buildMockupScene(api);
    renderPanel();
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('graphic_design', {
      mount,
      onSelectPart: () => {},
      onPartsChanged: () => {},
      resetCamera: () => apiRef && apiRef.setCameraView([2.1, 1.55, 2.75], [0, 1.0, 0])
    });
  }
})();
