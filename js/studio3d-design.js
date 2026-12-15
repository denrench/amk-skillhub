/**
 * AMK SkillHub × NyVor · 3D-студия графического дизайна
 * Холст 800×600 → печать на реальных 3D-моделях (кружка, банка, бутылка, стакан,
 * туба с коробкой, футболка, шоппер) + постер в раме и коробка с развёрткой (dieline).
 * Предпечать: цветоделение CMYK по формам, сумма красок (TAC), разрешение при 300 dpi.
 *
 * Печать на модели: свои UV модели не трогаем, а строим поверх неё «слой краски» —
 * копию нужных треугольников с UV из проекции (цилиндр или плоскость). Холст лежит
 * в текстуре с прозрачной рамкой, поэтому всё, что вне области печати, прозрачно.
 */
(function () {
  'use strict';

  const PI = Math.PI;
  const MODEL_DIR = 'assets/models/design/';
  const ART_W = 800, ART_H = 600;
  const PODIUM_Y = 0.17;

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

  // Носители. model — GLB из MODEL_DIR; prints — области печати на модели.
  // cyl: y0/y1 — полоса по высоте модели (0..1), arc — угол обёртки, a0 — центр (0 = к зрителю),
  //      axis — [x,z] центра оси в долях габарита (0.5 = середина), rMin — доля радиуса (отсекает внутренность).
  // plane: rect [x0,y0,x1,y1] в долях габарита по X/Y, лицевая сторона смотрит на +Z.
  const MOCKUPS = [
    { id: 'box', label: 'Коробка', kind: 'dieline' },
    { id: 'poster', label: 'Постер', kind: 'poster' },
    {
      id: 'mug', label: 'Кружка', model: 'mug.glb', height: 1.0, rot: [0, 0, 0],
      name: 'Керамическая кружка 330 мл', category: 'Мокап · Сувенирка',
      spec: 'Сублимация · Поле печати 200 × 85 мм',
      desc: 'Рисунок с холста оборачивается вокруг кружки. Ручка в печать не попадает — поле печати меньше полного круга.',
      prints: [{ proj: 'cyl', match: /Mug1_Mug/, axisFrom: /Coffee/, y0: 0.14, y1: 0.8, arc: PI * 1.3, a0: 0, rMin: 0.8 }],
      fallback: 'cyl'
    },
    {
      id: 'can', label: 'Банка', model: 'can.glb', height: 1.2, rot: [0, 0, 0],
      name: 'Алюминиевая банка 0,33 л', category: 'Мокап · Packaging',
      spec: 'Офсет по металлу · Развёртка 211 × 99 мм',
      desc: 'Этикетка печатается прямо по банке на 360°. Шов развёртки — сзади, его не видно на витрине.',
      only: /^Soda_1_/, blank: [[/Soda_1_Soda/, 0xf4f4f5]],
      prints: [{ proj: 'cyl', match: /Soda_1_Soda/, y0: 0.04, y1: 0.96, arc: PI * 1.98, a0: 0, rMin: 0.85 }],
      fallback: 'cyl'
    },
    {
      id: 'bottle', label: 'Бутылка', model: 'bottle.glb', height: 1.6, rot: [0, 0, 0],
      name: 'Винная бутылка 0,75 л с этикеткой', category: 'Мокап · Этикетка',
      spec: 'Самоклеящаяся этикетка · 90 × 120 мм',
      desc: 'Этикетка — часть цилиндра: на бутылке она занимает только переднюю дугу.',
      blank: [[/printarea/, 0xf5f1e8]],
      prints: [{ proj: 'cyl', match: /printarea-1/, axisFrom: /Material_0/, y0: 0, y1: 1, arc: 2.2, a0: 0, rMin: 0.85 }],
      fallback: 'bottle'
    },
    {
      id: 'cup', label: 'Стакан', model: 'cup.glb', height: 1.15, rot: [0, 0, 0],
      name: 'Бумажный стакан для кофе с крышкой', category: 'Мокап · Айдентика',
      spec: 'Флексография · Конусная развёртка',
      desc: 'Стакан — усечённый конус: развёртка у типографии в виде дуги. Здесь проверяем, как читается логотип с любой стороны.',
      blank: [[/Object_5/, 0xf8fafc]],
      prints: [{ proj: 'cyl', match: /Object_9/, y0: 0, y1: 1, arc: PI * 1.98, a0: 0, rMin: 0.85 }],
      fallback: 'cup'
    },
    {
      id: 'cosmetic', label: 'Туба', model: 'cosmetic.glb', height: 1.2, rot: [0, 0, 0],
      name: 'Косметическая туба и коробка', category: 'Мокап · Packaging',
      spec: 'Шелкография на тубе · Картон 300 г/м²',
      desc: 'Одна графика на двух носителях: на тубе и на её коробке. Так проверяют серию упаковки.',
      blank: [[/Tube006_Base|box_packaging/, 0xf8fafc], [/Cap/, 0xe2e8f0]],
      prints: [
        { proj: 'plane', match: /Tube006_Base/, rect: [0.08, 0.12, 0.92, 0.88], minNz: 0.25 },
        { proj: 'plane', match: /box_packaging/, rect: [0.04, 0.08, 0.96, 0.92], minNz: 0.5 }
      ],
      fallback: 'box'
    },
    {
      id: 'tshirt', label: 'Футболка', model: 'tshirt.glb', height: 1.45, rot: [0, 0.513, 0], textile: true,
      name: 'Хлопковая футболка (мерч)', category: 'Мокап · Мерч',
      spec: 'DTF / шелкография · Поле печати A4',
      desc: 'Принт на груди. На ткани белый цвет макета обычно не печатают — включите «Белый = без краски».',
      prints: [{ proj: 'plane', match: /^Object_1[01]$/, rect: [0.32, 0.42, 0.78, 0.8], minNz: 0.25 }],
      fallback: 'box'
    },
    {
      id: 'tote', label: 'Шоппер', model: 'tote.glb', height: 1.5, rot: [0, -PI / 2, 0], textile: true,
      blank: [[/./, 0xe7e2d6]],
      name: 'Текстильный шоппер', category: 'Мокап · Мерч',
      spec: 'Хлопок 280 г/м² · Шелкография / DTF',
      desc: 'Проверка принта и логотипа на ткани. Ручки и швы в поле печати не входят.',
      prints: [{ proj: 'plane', rect: [0.12, 0.05, 0.88, 0.55], minNz: 0.3 }],
      fallback: 'box'
    }
  ];

  const SEPS = [
    { id: 'all', label: 'CMYK' },
    { id: 'c', label: 'C' },
    { id: 'm', label: 'M' },
    { id: 'y', label: 'Y' },
    { id: 'k', label: 'K' }
  ];

  let apiRef = null;
  let activeMockup = 'mug';
  let activeFinish = 'gloss';
  let activeTool = 'brush';
  let activeColor = '#0ea5e9';
  let brushSize = 14;
  let showBleed = false;
  let textInputVal = 'AMK × NYVOR';
  let sepMode = 'all';
  let knockWhite = false;
  let unfold = 0;           // 0 — коробка собрана, 1 — плоская развёртка
  let unfoldTarget = 0;
  let tacInfo = null;

  let artCanvas = null, artCtx = null;     // исходный макет
  let viewCanvas = null, viewCtx = null;   // макет с учётом цветоделения
  let printCanvas = null, printCtx = null; // то же + прозрачная рамка для слоя печати
  let artTexture = null, printTexture = null;
  let surfaceMaterials = [];
  let undoStack = [];
  let isDrawing = false;
  let startPt = null;
  let snapshotImg = null;
  let dirty = false, rafPending = false, tacTimer = 0;
  let dieline = null;
  let modelState = '';
  const missingModels = new Set();

  // ---------- Холсты ----------

  function ensureArtCanvas() {
    if (artCanvas) return;
    artCanvas = document.createElement('canvas');
    artCanvas.width = ART_W; artCanvas.height = ART_H;
    artCtx = artCanvas.getContext('2d', { willReadFrequently: true });
    viewCanvas = document.createElement('canvas');
    viewCanvas.width = ART_W; viewCanvas.height = ART_H;
    viewCtx = viewCanvas.getContext('2d', { willReadFrequently: true });
    printCanvas = document.createElement('canvas');
    printCanvas.width = ART_W + 4; printCanvas.height = ART_H + 4;
    printCtx = printCanvas.getContext('2d', { willReadFrequently: true });
    drawPreset('cyber', true);
  }

  function pushUndo() {
    if (!artCtx) return;
    try {
      undoStack.push(artCtx.getImageData(0, 0, ART_W, ART_H));
      if (undoStack.length > 18) undoStack.shift();
    } catch (e) {}
  }

  function syncTexture() {
    dirty = true;
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(flushTexture);
  }

  // RGB → CMYK (наивная формула без ICC-профиля — для понимания форм, не для цветопробы)
  function rgbToCmyk(r, g, b) {
    const k = 1 - Math.max(r, g, b);
    if (k >= 0.999) return [0, 0, 0, 1];
    return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k];
  }

  function flushTexture() {
    rafPending = false;
    if (!dirty || !artCanvas) return;
    dirty = false;

    if (sepMode === 'all') {
      viewCtx.clearRect(0, 0, ART_W, ART_H);
      viewCtx.drawImage(artCanvas, 0, 0);
    } else {
      const src = artCtx.getImageData(0, 0, ART_W, ART_H);
      const d = src.data;
      const ink = { c: [0, 174, 239], m: [236, 0, 140], y: [255, 242, 0], k: [35, 31, 32] }[sepMode];
      const ch = { c: 0, m: 1, y: 2, k: 3 }[sepMode];
      for (let i = 0; i < d.length; i += 4) {
        const v = rgbToCmyk(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255)[ch];
        d[i] = 255 + (ink[0] - 255) * v;
        d[i + 1] = 255 + (ink[1] - 255) * v;
        d[i + 2] = 255 + (ink[2] - 255) * v;
      }
      viewCtx.putImageData(src, 0, 0);
    }

    printCtx.clearRect(0, 0, printCanvas.width, printCanvas.height);
    printCtx.drawImage(viewCanvas, 2, 2);
    if (knockWhite) {
      const img = printCtx.getImageData(2, 2, ART_W, ART_H);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const m = Math.min(d[i], d[i + 1], d[i + 2]);
        if (m > 236) d[i + 3] = Math.max(0, (255 - m) * 13);
      }
      printCtx.putImageData(img, 2, 2);
    }

    if (artTexture) artTexture.needsUpdate = true;
    if (printTexture) printTexture.needsUpdate = true;
    drawPreview();
    clearTimeout(tacTimer);
    tacTimer = setTimeout(updateTac, 350);
  }

  function drawPreview() {
    const preview = document.getElementById('s3d-design-canvas');
    if (!preview || !viewCanvas) return;
    const pCtx = preview.getContext('2d');
    pCtx.clearRect(0, 0, preview.width, preview.height);
    pCtx.drawImage(viewCanvas, 0, 0, preview.width, preview.height);
    if (showBleed) {
      pCtx.save();
      pCtx.setLineDash([6, 4]);
      pCtx.lineWidth = 2;
      pCtx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      pCtx.strokeRect(9, 9, preview.width - 18, preview.height - 18);
      pCtx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
      pCtx.strokeRect(24, 24, preview.width - 48, preview.height - 48);
      pCtx.restore();
    }
  }

  // Сумма красок: в офсете на мелованной бумаге обычно не больше 300 %
  function updateTac() {
    if (!artCtx) return;
    const d = artCtx.getImageData(0, 0, ART_W, ART_H).data;
    let max = 0, over = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) {
      const c = rgbToCmyk(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255);
      const t = (c[0] + c[1] + c[2] + c[3]) * 100;
      if (t > max) max = t;
      if (t > 300) over++;
      n++;
    }
    tacInfo = { max: Math.round(max), over: n ? over / n * 100 : 0 };
    const el = document.getElementById('s3d-dg-tac');
    if (el) el.innerHTML = tacHtml();
  }

  function tacHtml() {
    if (!tacInfo) return 'Сумма красок: считаю…';
    const bad = tacInfo.max > 300;
    return `Сумма красок (TAC): <strong style="color:${bad ? 'var(--danger, #ef4444)' : 'inherit'}">${tacInfo.max}%</strong>` +
      (bad ? ` · выше 300% на ${tacInfo.over.toFixed(1)}% площади — краска не успеет высохнуть, листы слипнутся` : ' · в норме (≤ 300%)');
  }

  function drawPreset(kind, silent) {
    if (!artCtx) return;
    if (!silent) pushUndo();
    const w = ART_W, h = ART_H;
    if (kind === 'cyber') {
      const grd = artCtx.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, '#070b14');
      grd.addColorStop(0.55, '#1e1b4b');
      grd.addColorStop(1, '#0284c7');
      artCtx.fillStyle = grd;
      artCtx.fillRect(0, 0, w, h);
      artCtx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      artCtx.beginPath(); artCtx.arc(w * 0.72, h * 0.34, 150, 0, PI * 2); artCtx.fill();
      artCtx.fillStyle = 'rgba(236, 72, 153, 0.32)';
      artCtx.beginPath(); artCtx.arc(w * 0.25, h * 0.72, 110, 0, PI * 2); artCtx.fill();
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
      artCtx.beginPath(); artCtx.arc(w * 0.5, h * 0.54, 140, 0, PI * 2); artCtx.fill();
      artCtx.fillStyle = '#ffffff';
      artCtx.font = '900 44px Inter, system-ui, sans-serif';
      artCtx.fillText('ALMATY ROAST', 56, 82);
      artCtx.fillStyle = '#1c1917';
      artCtx.font = '800 40px Inter, system-ui, sans-serif';
      artCtx.fillText('100% ARABICA', 240, 340);
      artCtx.font = '600 20px monospace';
      artCtx.fillText('DESIGNED AT AMK SKILLHUB × NYVOR', 180, 540);
    } else if (kind === 'logo') {
      // Логотип на белом — для мерча с «белый = без краски»
      artCtx.fillStyle = '#ffffff';
      artCtx.fillRect(0, 0, w, h);
      artCtx.fillStyle = '#0f172a';
      artCtx.beginPath(); artCtx.arc(w / 2, h * 0.4, 130, 0, PI * 2); artCtx.fill();
      artCtx.fillStyle = '#f97316';
      artCtx.beginPath(); artCtx.moveTo(w / 2 - 70, h * 0.4 + 60); artCtx.lineTo(w / 2, h * 0.4 - 80); artCtx.lineTo(w / 2 + 70, h * 0.4 + 60); artCtx.closePath(); artCtx.fill();
      artCtx.fillStyle = '#0f172a';
      artCtx.font = '900 64px Inter, system-ui, sans-serif';
      artCtx.textAlign = 'center';
      artCtx.fillText('NYVOR', w / 2, h * 0.84);
      artCtx.font = '700 22px Inter, system-ui, sans-serif';
      artCtx.fillText('AMK SKILLHUB · 2026', w / 2, h * 0.93);
      artCtx.textAlign = 'start';
    } else {
      artCtx.fillStyle = '#ffffff';
      artCtx.fillRect(0, 0, w, h);
    }
    syncTexture();
  }

  function addStamp(stampId) {
    if (!artCtx) return;
    pushUndo();
    const w = ART_W, h = ART_H;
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
      for (let x = 0; x <= w; x += 80) { artCtx.beginPath(); artCtx.moveTo(x, 0); artCtx.lineTo(x, h); artCtx.stroke(); }
      for (let y = 0; y <= h; y += 80) { artCtx.beginPath(); artCtx.moveTo(0, y); artCtx.lineTo(w, y); artCtx.stroke(); }
    }
    artCtx.restore();
    syncTexture();
  }

  function finishParams() {
    return FINISHES.find(x => x.id === activeFinish) || FINISHES[0];
  }

  function applyFinish() {
    const f = finishParams();
    surfaceMaterials.forEach(m => {
      m.roughness = f.roughness;
      m.metalness = f.metalness;
      m.needsUpdate = true;
    });
  }

  // ---------- Слой печати на модели ----------

  function wrapAngle(a) {
    while (a > PI) a -= 2 * PI;
    while (a <= -PI) a += 2 * PI;
    return a;
  }

  // Строит меш краски поверх модели obj (уже вписанной в holder) по правилу print
  function buildPrintLayer(T, holder, obj, print, mat) {
    holder.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(holder.matrixWorld).invert();
    const meshes = [];
    obj.traverse((o) => { if (o.isMesh && o.visible && o.geometry && o.geometry.attributes.position && (!print.match || print.match.test(o.name))) meshes.push(o); });
    if (!meshes.length) return null;

    // Габарит модели в координатах holder
    const box = new T.Box3();
    const tmp = new T.Vector3();
    const tris = [];
    meshes.forEach((m) => {
      const mtx = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld);
      const g = m.geometry;
      const pos = g.attributes.position;
      const idx = g.index ? g.index.array : null;
      const cnt = idx ? idx.length : pos.count;
      for (let i = 0; i < cnt; i += 3) {
        const t = [];
        for (let k = 0; k < 3; k++) {
          const vi = idx ? idx[i + k] : i + k;
          tmp.fromBufferAttribute(pos, vi).applyMatrix4(mtx);
          t.push(tmp.x, tmp.y, tmp.z);
          box.expandByPoint(tmp);
        }
        tris.push(t);
      }
    });
    const size = box.getSize(new T.Vector3());
    const eps = Math.max(size.x, size.y, size.z) * 0.0035;
    const out = [], uvs = [];
    const e1 = new T.Vector3(), e2 = new T.Vector3(), nrm = new T.Vector3();

    if (print.proj === 'cyl') {
      let ax = box.min.x + size.x * 0.5, az = box.min.z + size.z * 0.5;
      if (print.axisFrom) { // ось — по центру другого меша (кофе в кружке, тело бутылки)
        let am = null;
        obj.traverse((o) => { if (!am && o.isMesh && print.axisFrom.test(o.name)) am = o; });
        if (am) {
          const ab = new T.Box3().setFromObject(am).applyMatrix4(inv);
          ax = (ab.min.x + ab.max.x) / 2; az = (ab.min.z + ab.max.z) / 2;
        }
      }
      const yb0 = box.min.y + size.y * print.y0, yb1 = box.min.y + size.y * print.y1;
      // Радиус: по вершинам треугольников, чей центр в полосе и в дуге печати (ручка кружки сзади не мешает)
      let rMax = 0;
      tris.forEach((t) => {
        const cy = (t[1] + t[4] + t[7]) / 3;
        if (cy < yb0 || cy > yb1) return;
        const ca = wrapAngle(Math.atan2((t[0] + t[3] + t[6]) / 3 - ax, (t[2] + t[5] + t[8]) / 3 - az) - (print.a0 || 0));
        if (Math.abs(ca) > print.arc / 2) return;
        for (let k = 0; k < 9; k += 3) rMax = Math.max(rMax, Math.hypot(t[k] - ax, t[k + 2] - az));
      });
      if (rMax <= 0) return null;
      // Сохраняем пропорции холста 4:3: высота полосы = длина дуги × 3/4
      let arc = print.arc;
      const bandH = yb1 - yb0;
      let v0 = yb0, v1 = yb1;
      const wantH = arc * rMax * ART_H / ART_W;
      if (wantH < bandH) { const c = (yb0 + yb1) / 2; v0 = c - wantH / 2; v1 = c + wantH / 2; }
      else arc = bandH * ART_W / ART_H / Math.max(1e-6, rMax);
      tris.forEach((t) => {
        const cx = (t[0] + t[3] + t[6]) / 3, cy = (t[1] + t[4] + t[7]) / 3, cz = (t[2] + t[5] + t[8]) / 3;
        if (cy < yb0 - eps || cy > yb1 + eps) return;
        const rx = cx - ax, rz = cz - az, rad = Math.hypot(rx, rz);
        if (rad < rMax * (print.rMin || 0.8)) return;
        e1.set(t[3] - t[0], t[4] - t[1], t[5] - t[2]);
        e2.set(t[6] - t[0], t[7] - t[1], t[8] - t[2]);
        nrm.crossVectors(e1, e2).normalize();
        let flip = 1;
        const outward = (nrm.x * rx + nrm.z * rz) / Math.max(1e-6, rad);
        if (outward < -0.2) flip = -1; else if (outward < 0.2) return;
        const ca = wrapAngle(Math.atan2(rx, rz) - (print.a0 || 0));
        if (Math.abs(ca) > arc / 2 + 0.05) return;
        const tu = [];
        for (let k = 0; k < 9; k += 3) {
          let a = wrapAngle(Math.atan2(t[k] - ax, t[k + 2] - az) - (print.a0 || 0));
          if (Math.abs(a - ca) > PI) a += a < ca ? 2 * PI : -2 * PI;
          tu.push(a);
        }
        for (let k = 0; k < 3; k++) {
          const x = t[k * 3], y = t[k * 3 + 1], z = t[k * 3 + 2];
          const r = Math.max(1e-6, Math.hypot(x - ax, z - az));
          out.push(x + (x - ax) / r * eps, y, z + (z - az) / r * eps);
          uvs.push(0.5 + tu[k] / arc, (y - v0) / (v1 - v0));
        }
        if (flip < 0) { // разворачиваем порядок, чтобы лицо смотрело наружу
          const n = out.length;
          for (let j = 0; j < 3; j++) { const a = out[n - 9 + j]; out[n - 9 + j] = out[n - 3 + j]; out[n - 3 + j] = a; }
          const m = uvs.length;
          for (let j = 0; j < 2; j++) { const a = uvs[m - 6 + j]; uvs[m - 6 + j] = uvs[m - 2 + j]; uvs[m - 2 + j] = a; }
        }
      });
    } else {
      const r = print.rect;
      let x0 = box.min.x + size.x * r[0], x1 = box.min.x + size.x * r[2];
      let y0 = box.min.y + size.y * r[1], y1 = box.min.y + size.y * r[3];
      // Вписываем 4:3 в прямоугольник
      const w = x1 - x0, h = y1 - y0;
      if (w / h > ART_W / ART_H) { const nw = h * ART_W / ART_H, c = (x0 + x1) / 2; x0 = c - nw / 2; x1 = c + nw / 2; }
      else { const nh = w * ART_H / ART_W, c = (y0 + y1) / 2; y0 = c - nh / 2; y1 = c + nh / 2; }
      const zMid = box.min.z + size.z * 0.5;
      tris.forEach((t) => {
        const cx = (t[0] + t[3] + t[6]) / 3, cy = (t[1] + t[4] + t[7]) / 3, cz = (t[2] + t[5] + t[8]) / 3;
        const minX = Math.min(t[0], t[3], t[6]), maxX = Math.max(t[0], t[3], t[6]);
        const minY = Math.min(t[1], t[4], t[7]), maxY = Math.max(t[1], t[4], t[7]);
        if (maxX < x0 || minX > x1 || maxY < y0 || minY > y1) return;
        if (cz < zMid) return; // только передняя половина
        e1.set(t[3] - t[0], t[4] - t[1], t[5] - t[2]);
        e2.set(t[6] - t[0], t[7] - t[1], t[8] - t[2]);
        nrm.crossVectors(e1, e2).normalize();
        let flip = 1;
        if (nrm.z < -(print.minNz || 0.3)) { flip = -1; nrm.negate(); } else if (nrm.z < (print.minNz || 0.3)) return;
        const base = out.length;
        for (let k = 0; k < 3; k++) {
          const x = t[k * 3], y = t[k * 3 + 1], z = t[k * 3 + 2];
          out.push(x + nrm.x * eps, y + nrm.y * eps, z + nrm.z * eps);
          uvs.push((x - x0) / (x1 - x0), (y - y0) / (y1 - y0));
        }
        if (flip < 0) {
          for (let j = 0; j < 3; j++) { const a = out[base + j]; out[base + j] = out[base + 6 + j]; out[base + 6 + j] = a; }
          const ub = uvs.length - 6;
          for (let j = 0; j < 2; j++) { const a = uvs[ub + j]; uvs[ub + j] = uvs[ub + 4 + j]; uvs[ub + 4 + j] = a; }
        }
      });
    }
    if (!out.length) return null;
    // UV в рамке: холст занимает [2/W..(W-2)/W] текстуры печати
    const bw = 2 / printCanvas.width, bh = 2 / printCanvas.height;
    for (let i = 0; i < uvs.length; i += 2) {
      uvs[i] = bw + uvs[i] * (1 - 2 * bw);
      uvs[i + 1] = bh + uvs[i + 1] * (1 - 2 * bh);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(out, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.name = 'print-layer';
    return mesh;
  }

  function makePrintMaterial(T) {
    const f = finishParams();
    const m = new T.MeshStandardMaterial({
      map: printTexture, transparent: true, depthWrite: false,
      roughness: f.roughness, metalness: f.metalness,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    surfaceMaterials.push(m);
    return m;
  }

  function visibleBox(T, obj) {
    const b = new T.Box3();
    obj.traverse((o) => { if (o.isMesh && o.visible) b.union(new T.Box3().setFromObject(o)); });
    return b;
  }

  function attachModel(T, holder, cfg, onDone) {
    if (!apiRef.loadGLB || missingModels.has(cfg.model)) { onDone(false); return; }
    modelState = 'loading';
    apiRef.loadGLB(MODEL_DIR + cfg.model).then((obj) => {
      if (!holder.parent) return;
      if (cfg.only) obj.traverse((o) => { if (o.isMesh && !cfg.only.test(o.name)) o.visible = false; });
      if (cfg.blank) obj.traverse((o) => {
        if (!o.isMesh) return;
        const b = cfg.blank.find(([re]) => re.test(o.name));
        if (b) o.material = new T.MeshStandardMaterial({ color: b[1], roughness: 0.6, metalness: o.material.metalness || 0 });
      });
      obj.rotation.order = cfg.order || 'XYZ';
      obj.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
      obj.updateMatrixWorld(true);
      let b = visibleBox(T, obj);
      const s = b.getSize(new T.Vector3());
      obj.scale.multiplyScalar(cfg.height / Math.max(1e-6, s.y));
      obj.updateMatrixWorld(true);
      b = visibleBox(T, obj);
      const c = b.getCenter(new T.Vector3());
      obj.position.x -= c.x;
      obj.position.z -= c.z;
      obj.position.y += PODIUM_Y - b.min.y;
      holder.children.forEach((ch) => { ch.visible = false; });
      holder.add(obj);
      obj.updateMatrixWorld(true);
      const mat = makePrintMaterial(T);
      (cfg.prints || []).forEach((p) => {
        const layer = buildPrintLayer(T, holder, obj, p, mat);
        if (layer) holder.add(layer);
      });
      holder.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.userData.partId = holder.userData.partId;
        o.userData._origMatState = { transparent: !!o.material.transparent, opacity: o.material.opacity, emissiveHex: o.material.emissive ? o.material.emissive.getHex() : 0, emissiveIntensity: o.material.emissiveIntensity || 0 };
      });
      modelState = 'real';
      onDone(true);
    }).catch(() => { missingModels.add(cfg.model); modelState = ''; onDone(false); });
  }

  // Заглушка, пока грузится модель (или если файла нет)
  function buildFallback(T, g, cfg, artMat, sideMat) {
    const H = cfg.height;
    const fb = cfg.fallback;
    if (fb === 'cyl' || fb === 'cup' || fb === 'bottle') {
      const bodyH = fb === 'bottle' ? H * 0.62 : H;
      const rTop = fb === 'bottle' ? H * 0.12 : H * 0.34;
      const rBot = fb === 'bottle' ? H * 0.12 : fb === 'cup' ? H * 0.25 : H * 0.34;
      const body = new T.Mesh(new T.CylinderGeometry(rTop, rBot, bodyH, 64, 1, false), [artMat, sideMat, sideMat]);
      body.position.y = PODIUM_Y + bodyH / 2;
      g.add(body);
      if (fb === 'bottle') {
        const neck = new T.Mesh(new T.CylinderGeometry(H * 0.035, H * 0.11, H * 0.38, 32), sideMat);
        neck.position.y = PODIUM_Y + bodyH + H * 0.19;
        g.add(neck);
      }
    } else {
      const body = new T.Mesh(new T.BoxGeometry(H * 0.75, H, H * 0.3), [sideMat, sideMat, sideMat, sideMat, artMat, artMat]);
      body.position.y = PODIUM_Y + H / 2;
      g.add(body);
    }
  }

  // ---------- Коробка с развёрткой (dieline) ----------
  // Коробка строится «крышкой вверх»: базовая панель — верх, остальные панели свисают вниз.
  // Так в развёртке лицевая (печатная) сторона смотрит вверх, как на листе у технолога.

  function coverPlane(T, w, h) {
    const g = new T.PlaneGeometry(w, h);
    const aspect = w / h, art = ART_W / ART_H;
    let su = 1, sv = 1;
    if (aspect > art) sv = art / aspect; else su = aspect / art;
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * su, 0.5 + (uv.getY(i) - 0.5) * sv);
    }
    return g;
  }

  function buildDieline(T, root, artMat) {
    const W = 1.2, H = 0.9, D = 0.55, TUCK = 0.16;
    const board = new T.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.86, metalness: 0, side: T.DoubleSide });
    const inside = new T.MeshStandardMaterial({ color: 0xc9b48f, roughness: 0.95, metalness: 0, side: T.DoubleSide });
    const cutMat = new T.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0 });
    const foldMat = new T.LineDashedMaterial({ color: 0x0284c7, dashSize: 0.03, gapSize: 0.02, transparent: true, opacity: 0 });
    const lineMats = [cutMat, foldMat];

    const grp = new T.Group();
    const base = new T.Group(); // верхняя панель коробки
    grp.add(base);

    // Панель: лежит в плоскости XZ лицом вверх, край у шарнира — в начале координат
    function panel(parent, w, l, dir, face, hingeAxis) {
      const pivot = new T.Group();
      parent.add(pivot);
      const holder = new T.Group();
      pivot.add(holder);
      const geo = face === 'art' ? coverPlane(T, w, l) : new T.PlaneGeometry(w, l);
      const top = new T.Mesh(geo, face === 'art' ? artMat : board);
      top.rotation.x = -PI / 2;
      const under = new T.Mesh(new T.PlaneGeometry(w, l), inside);
      under.rotation.x = PI / 2;
      under.position.y = -0.003;
      const g = new T.Group();
      g.add(top, under);
      // Разворачиваем так, чтобы панель уходила от шарнира в нужную сторону
      if (dir === '+z') g.position.z = l / 2;
      if (dir === '-z') { g.position.z = -l / 2; g.rotation.y = PI; }
      if (dir === '+x') { g.position.x = l / 2; g.rotation.y = -PI / 2; }
      if (dir === '-x') { g.position.x = -l / 2; g.rotation.y = PI / 2; }
      holder.add(g);
      // Контур: рез (красный) и линия сгиба у шарнира (синий пунктир)
      const hw = w / 2;
      const edge = new T.BufferGeometry().setFromPoints([
        new T.Vector3(-hw, 0.004, 0), new T.Vector3(-hw, 0.004, l),
        new T.Vector3(-hw, 0.004, l), new T.Vector3(hw, 0.004, l),
        new T.Vector3(hw, 0.004, l), new T.Vector3(hw, 0.004, 0)
      ]);
      const cut = new T.LineSegments(edge, cutMat);
      const foldGeo = new T.BufferGeometry().setFromPoints([new T.Vector3(-hw, 0.005, 0), new T.Vector3(hw, 0.005, 0)]);
      const fold = new T.Line(foldGeo, foldMat);
      fold.computeLineDistances();
      const lines = new T.Group();
      lines.add(cut, fold);
      lines.rotation.y = { '+z': 0, '-z': PI, '+x': PI / 2, '-x': -PI / 2 }[dir];
      holder.add(lines);
      pivot.userData.axis = hingeAxis;
      return pivot;
    }

    // Базовая (верхняя) панель W×D
    const topGeo = new T.PlaneGeometry(W, D);
    const topFace = new T.Mesh(topGeo, board);
    topFace.rotation.x = -PI / 2;
    const topUnder = new T.Mesh(new T.PlaneGeometry(W, D), inside);
    topUnder.rotation.x = PI / 2;
    topUnder.position.y = -0.003;
    base.add(topFace, topUnder);
    const baseEdge = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(W, D)), cutMat);
    baseEdge.rotation.x = -PI / 2;
    baseEdge.position.y = 0.004;
    base.add(baseEdge);

    const front = panel(base, W, H, '+z', 'art'); front.position.z = D / 2;
    const back = panel(base, W, H, '-z', 'art'); back.position.z = -D / 2;
    const bottom = panel(back.children[0], W, D, '-z', 'board'); bottom.position.z = -H;
    const tuck = panel(bottom.children[0], W, TUCK, '-z', 'board'); tuck.position.z = -D;
    const right = panel(base, D, H, '+x', 'board'); right.position.x = W / 2;
    const left = panel(base, D, H, '-x', 'board'); left.position.x = -W / 2;

    root.add(grp);
    dieline = {
      grp, base, lineMats, H,
      apply(t) {
        const a = (1 - t) * PI / 2; // 90° — собрана, 0 — плоско
        front.rotation.x = a;
        back.rotation.x = -a;
        bottom.rotation.x = -a;
        tuck.rotation.x = -a;
        right.rotation.z = -a;
        left.rotation.z = a;
        base.position.y = PODIUM_Y + 0.004 + H * Math.sin(a);
        base.position.z = t * (D + TUCK) / 2; // плоский лист — по центру подиума
        // В развёртке поднимаем лист на высоту подиума и показываем линии
        const op = Math.max(0, (t - 0.6) / 0.4);
        lineMats.forEach((m) => { m.opacity = op; });
      }
    };
    dieline.apply(unfold);
    return grp;
  }

  // ---------- Сцена ----------

  function buildMockupScene(api) {
    const T = api.THREE;
    const root = api.root;
    surfaceMaterials = [];
    dieline = null;
    modelState = '';

    ensureArtCanvas();
    artTexture = new T.CanvasTexture(viewCanvas);
    artTexture.anisotropy = 4;
    printTexture = new T.CanvasTexture(printCanvas);
    printTexture.anisotropy = 4;
    printTexture.wrapS = printTexture.wrapT = T.ClampToEdgeWrapping;
    dirty = true; flushTexture();

    const f = finishParams();
    const artMat = new T.MeshStandardMaterial({ map: artTexture, roughness: f.roughness, metalness: f.metalness, side: T.DoubleSide });
    surfaceMaterials.push(artMat);

    const sideMat = new T.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55, metalness: 0.05 });
    const podiumMat = new T.MeshStandardMaterial({ color: 0x26282c, roughness: 0.5, metalness: 0.3 });
    const trimMat = new T.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });

    // Подиум
    const podium = new T.Group();
    const ped = new T.Mesh(new T.CylinderGeometry(1.16, 1.24, 0.14, 64), podiumMat);
    ped.position.y = 0.07;
    podium.add(ped);
    const pedTop = new T.Mesh(new T.CylinderGeometry(1.1, 1.12, 0.03, 64), trimMat);
    pedTop.position.y = 0.155;
    podium.add(pedTop);
    root.add(podium);
    api.registerPart({
      id: 'dg_podium', name: 'Студийный подиум', category: 'Студия рендера',
      spec: 'Свет 5600 K · Нейтральный фон',
      desc: 'Поворотная платформа для презентации упаковки, постера или мерча. Нейтральный серый не искажает цвета макета.',
      group: podium, explodeVec: [0, -0.38, 0]
    });

    const cfg = MOCKUPS.find(m => m.id === activeMockup) || MOCKUPS[0];
    let view = [[2.1, 1.55, 2.75], [0, 1.0, 0]];

    if (cfg.kind === 'dieline') {
      const g = buildDieline(T, root, artMat);
      api.registerPart({
        id: 'dg_box', name: 'Коробка с клапаном (tuck end box)', category: 'Мокап · Packaging',
        spec: 'Картон 350 г/м² · 120 × 90 × 55 мм в масштабе',
        desc: 'Ползунок «Развёртка» раскладывает коробку в плоский лист — так её видит технолог типографии. Красное — линии реза, синий пунктир — биговка (сгиб). Макет стоит на лицевой и задней панелях.',
        group: g, explodeVec: [0, 0.45, 0]
      });
      api.addAnimCallback((dt) => {
        if (!dieline) return;
        if (Math.abs(unfold - unfoldTarget) > 1e-4) {
          unfold += Math.sign(unfoldTarget - unfold) * Math.min(Math.abs(unfoldTarget - unfold), dt * 0.9);
          dieline.apply(unfold);
        }
      });
      view = [[1.9, 2.3, 2.6], [0, 0.7, 0]];
    } else if (cfg.kind === 'poster') {
      const posterGrp = new T.Group();
      const frameMat = new T.MeshStandardMaterial({ color: 0x1f2328, roughness: 0.4, metalness: 0.6 });
      const backBoard = new T.Mesh(new T.BoxGeometry(1.92, 1.48, 0.04), sideMat);
      backBoard.position.set(0, 1.0, -0.04);
      posterGrp.add(backBoard);
      const matBoard = new T.Mesh(new T.PlaneGeometry(1.84, 1.4), new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));
      matBoard.position.set(0, 1.0, -0.015);
      posterGrp.add(matBoard);
      const printPlane = new T.Mesh(new T.PlaneGeometry(1.6, 1.2), artMat);
      printPlane.position.set(0, 1.0, -0.01);
      posterGrp.add(printPlane);
      [[0, 1.73, 1.98, 0.05], [0, 0.27, 1.98, 0.05], [-0.965, 1.0, 0.05, 1.5], [0.965, 1.0, 0.05, 1.5]].forEach(([x, y, w, h]) => {
        const r = new T.Mesh(new T.BoxGeometry(w, h, 0.06), frameMat);
        r.position.set(x, y, -0.02);
        posterGrp.add(r);
      });
      const glass = new T.Mesh(new T.PlaneGeometry(1.9, 1.44), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.1 }));
      glass.position.set(0, 1.0, 0.012);
      posterGrp.add(glass);
      // Опора-мольберт
      const leg = new T.Mesh(new T.BoxGeometry(0.05, 1.1, 0.05), frameMat);
      leg.position.set(0, 0.68, -0.3); leg.rotation.x = -0.42;
      posterGrp.add(leg);
      root.add(posterGrp);
      api.registerPart({
        id: 'dg_poster', name: 'Постер 60 × 45 см в раме с паспарту', category: 'Мокап · Полиграфия',
        spec: '4:3 · Паспарту · Антибликовое стекло',
        desc: 'Галерейная подача плаката: оцениваем композицию, контраст и сетку на расстоянии 2–3 м.',
        group: posterGrp, explodeVec: [0, 0.55, 0.35]
      });
      view = [[1.3, 1.25, 3.2], [0, 1.0, 0]];
    } else {
      const g = new T.Group();
      buildFallback(T, g, cfg, artMat, sideMat);
      root.add(g);
      api.registerPart({
        id: 'dg_' + cfg.id, name: cfg.name, category: cfg.category, spec: cfg.spec, desc: cfg.desc,
        group: g, explodeVec: [0, 0.45, 0]
      });
      attachModel(T, g, cfg, () => { renderStatus(); });
      const h = cfg.height;
      view = [[h * 1.3 + 0.6, h * 0.75 + 0.5, h * 1.75 + 0.9], [0, PODIUM_Y + h * 0.5, 0]];
    }

    api.setCameraView(view[0], view[1]);
    currentView = view;
  }
  let currentView = null;

  // ---------- Рисование ----------

  function bindDrawingCanvas() {
    const canvas = document.getElementById('s3d-design-canvas');
    if (!canvas) return;
    drawPreview();

    function getPt(e) {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * ART_W, y: ((e.clientY - r.top) / r.height) * ART_H };
    }

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      const pt = getPt(e);
      pushUndo();
      if (activeTool === 'fill') {
        artCtx.fillStyle = activeColor;
        artCtx.fillRect(0, 0, ART_W, ART_H);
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
      snapshotImg = artCtx.getImageData(0, 0, ART_W, ART_H);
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
          artCtx.beginPath(); artCtx.arc(startPt.x, startPt.y, rad, 0, PI * 2); artCtx.fill();
        } else if (activeTool === 'line') {
          artCtx.beginPath(); artCtx.moveTo(startPt.x, startPt.y); artCtx.lineTo(pt.x, pt.y); artCtx.stroke();
        }
        artCtx.restore();
        syncTexture();
      }
    });

    const endDraw = () => { isDrawing = false; startPt = null; snapshotImg = null; };
    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);
  }

  // ---------- Панель ----------

  function renderStatus() {
    const el = document.getElementById('s3d-dg-model');
    if (!el) return;
    const cfg = MOCKUPS.find(m => m.id === activeMockup);
    if (!cfg || !cfg.model) { el.textContent = cfg && cfg.kind === 'dieline' ? 'Процедурная модель: коробка складывается из развёртки' : 'Процедурная модель'; return; }
    el.textContent = modelState === 'real' ? 'Реальная 3D-модель · печать проецируется на её поверхность'
      : modelState === 'loading' ? 'Загружаю 3D-модель…'
        : 'Упрощённая модель (файл 3D-модели не найден)';
  }

  function renderPanel() {
    if (!apiRef) return;
    const body = apiRef.getPanelBody();
    const cfg = MOCKUPS.find(m => m.id === activeMockup) || MOCKUPS[0];

    const tools = [
      { id: 'brush', label: 'Кисть' }, { id: 'marker', label: 'Маркер' },
      { id: 'rect', label: 'Прямоуг.' }, { id: 'circle', label: 'Круг' },
      { id: 'line', label: 'Линия' }, { id: 'text', label: 'Текст' },
      { id: 'fill', label: 'Заливка' }, { id: 'eraser', label: 'Ластик' }
    ];
    // 800×600 px при 300 dpi = 67,7 × 50,8 мм; при 150 dpi (баннер) — вдвое больше
    const mm300 = `${(ART_W / 300 * 25.4).toFixed(1)} × ${(ART_H / 300 * 25.4).toFixed(1)} мм`;

    body.innerHTML = `
      <div class="s3d-status-bar"><strong>1. Носитель (мокап)</strong></div>
      <div class="s3d-tool-grid">
        ${MOCKUPS.map(m => `<button type="button" class="s3d-tool-btn ${activeMockup === m.id ? 'is-active' : ''}" data-dg-mockup="${m.id}">${m.label}</button>`).join('')}
      </div>
      <div class="s3d-hint" id="s3d-dg-model" style="font-size:0.75rem;color:var(--muted);"></div>
      ${cfg.kind === 'dieline' ? `
      <div class="s3d-design-row">
        <span style="font-size:0.75rem;color:var(--muted);">Развёртка (dieline): <strong id="s3d-dg-unf-lbl">${Math.round(unfoldTarget * 100)}%</strong></span>
        <input type="range" id="s3d-dg-unfold" min="0" max="100" value="${Math.round(unfoldTarget * 100)}" aria-label="Развёртка коробки">
      </div>
      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
        <button type="button" class="s3d-btn" data-dg-unf="0">Собрать</button>
        <button type="button" class="s3d-btn" data-dg-unf="100">Разложить в лист</button>
      </div>` : ''}

      <div class="s3d-status-bar"><strong>2. Материал печати</strong></div>
      <div class="s3d-tool-grid">
        ${FINISHES.map(f => `<button type="button" class="s3d-tool-btn ${activeFinish === f.id ? 'is-active' : ''}" data-dg-finish="${f.id}">${f.label}</button>`).join('')}
      </div>
      ${cfg.model ? `<label style="display:flex;gap:0.4rem;align-items:center;font-size:0.78rem;cursor:pointer;">
        <input type="checkbox" id="s3d-dg-knock" ${knockWhite ? 'checked' : ''}> Белый = без краски (цвет носителя просвечивает)
      </label>` : ''}

      <div class="s3d-status-bar">
        <strong>3. Холст 800 × 600 → 3D</strong>
        <button type="button" class="s3d-part-toggle" id="s3d-dg-bleed">${showBleed ? 'Вылеты: ВКЛ' : 'Вылеты 3 мм'}</button>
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
        <button type="button" class="s3d-btn" data-dg-preset="logo">Логотип</button>
        <button type="button" class="s3d-btn danger" data-dg-preset="clear">Чистый лист</button>
      </div>

      <div class="s3d-status-bar"><strong>4. Предпечать</strong></div>
      <div class="s3d-tool-grid">
        ${SEPS.map(s => `<button type="button" class="s3d-tool-btn ${sepMode === s.id ? 'is-active' : ''}" data-dg-sep="${s.id}" title="${s.id === 'all' ? 'Все краски' : 'Печатная форма ' + s.label}">${s.label}</button>`).join('')}
      </div>
      <div style="font-size:0.75rem;color:var(--muted);line-height:1.45;">
        <div id="s3d-dg-tac">${tacHtml()}</div>
        <div>Разрешение: 800 × 600 px при 300 dpi = ${mm300}. Для A4 нужно 2480 × 3508 px.</div>
        ${sepMode !== 'all' ? '<div>Показана одна печатная форма: чем темнее, тем больше этой краски ляжет на лист.</div>' : ''}
      </div>

      <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-top:0.2rem;">
        <button type="button" class="s3d-btn primary" id="s3d-dg-exp-3d" style="flex:1;">Скачать 3D PNG</button>
        <button type="button" class="s3d-btn success" id="s3d-dg-exp-2d" style="flex:1;">Скачать макет</button>
      </div>
    `;
    renderStatus();

    body.querySelectorAll('[data-dg-mockup]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-dg-mockup');
        if (id === activeMockup) return;
        activeMockup = id;
        const c = MOCKUPS.find(m => m.id === id);
        if (c && c.textile && !knockWhite) { knockWhite = true; dirty = true; }
        apiRef.loadProfession('graphic_design');
      });
    });

    const unf = document.getElementById('s3d-dg-unfold');
    const unfLbl = document.getElementById('s3d-dg-unf-lbl');
    if (unf) unf.addEventListener('input', () => {
      unfoldTarget = Number(unf.value) / 100;
      unfold = unfoldTarget;
      if (dieline) dieline.apply(unfold);
      if (unfLbl) unfLbl.textContent = unf.value + '%';
    });
    body.querySelectorAll('[data-dg-unf]').forEach(btn => {
      btn.addEventListener('click', () => {
        unfoldTarget = Number(btn.getAttribute('data-dg-unf')) / 100;
        if (unf) unf.value = String(Math.round(unfoldTarget * 100));
        if (unfLbl) unfLbl.textContent = Math.round(unfoldTarget * 100) + '%';
        if (unfoldTarget > 0.5 && apiRef) apiRef.setCameraView([0.2, 3.9, 2.0], [0, 0.17, 0]);
        else if (apiRef && currentView) apiRef.setCameraView(currentView[0], currentView[1]);
      });
    });

    body.querySelectorAll('[data-dg-finish]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFinish = btn.getAttribute('data-dg-finish');
        applyFinish();
        body.querySelectorAll('[data-dg-finish]').forEach(b => b.classList.toggle('is-active', b === btn));
      });
    });

    const knock = document.getElementById('s3d-dg-knock');
    if (knock) knock.addEventListener('change', () => { knockWhite = knock.checked; syncTexture(); });

    body.querySelectorAll('[data-dg-tool]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTool = btn.getAttribute('data-dg-tool');
        body.querySelectorAll('[data-dg-tool]').forEach(b => b.classList.toggle('is-active', b === btn));
      });
    });

    body.querySelectorAll('[data-dg-swatch]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeColor = btn.getAttribute('data-dg-swatch');
        const ci = document.getElementById('s3d-dg-color');
        if (ci) ci.value = activeColor;
        body.querySelectorAll('[data-dg-swatch]').forEach(b => b.classList.toggle('is-active', b === btn));
      });
    });

    const colInp = document.getElementById('s3d-dg-color');
    if (colInp) colInp.addEventListener('input', () => { activeColor = colInp.value; });

    const txtInp = document.getElementById('s3d-dg-text');
    if (txtInp) txtInp.addEventListener('input', () => { textInputVal = txtInp.value; });

    const szInp = document.getElementById('s3d-dg-size');
    const szLbl = document.getElementById('s3d-dg-size-lbl');
    if (szInp) szInp.addEventListener('input', () => {
      brushSize = Number(szInp.value) || 14;
      if (szLbl) szLbl.textContent = brushSize + 'px';
    });

    const bleedBtn = document.getElementById('s3d-dg-bleed');
    if (bleedBtn) bleedBtn.addEventListener('click', () => {
      showBleed = !showBleed;
      bleedBtn.textContent = showBleed ? 'Вылеты: ВКЛ' : 'Вылеты 3 мм';
      drawPreview();
    });

    body.querySelectorAll('[data-dg-stamp]').forEach(btn => {
      btn.addEventListener('click', () => addStamp(btn.getAttribute('data-dg-stamp')));
    });
    body.querySelectorAll('[data-dg-preset]').forEach(btn => {
      btn.addEventListener('click', () => drawPreset(btn.getAttribute('data-dg-preset')));
    });
    body.querySelectorAll('[data-dg-sep]').forEach(btn => {
      btn.addEventListener('click', () => {
        sepMode = btn.getAttribute('data-dg-sep');
        dirty = true; flushTexture();
        renderPanel();
      });
    });

    const undoBtn = document.getElementById('s3d-dg-undo');
    if (undoBtn) undoBtn.addEventListener('click', () => {
      if (undoStack.length > 0 && artCtx) {
        artCtx.putImageData(undoStack.pop(), 0, 0);
        syncTexture();
      }
    });

    const exp3d = document.getElementById('s3d-dg-exp-3d');
    if (exp3d) exp3d.addEventListener('click', () => {
      if (!apiRef || !apiRef.renderer) return;
      const a = document.createElement('a');
      a.download = `amk-nyvor-3d-${activeMockup}.png`;
      a.href = apiRef.renderer.domElement.toDataURL('image/png');
      a.click();
    });

    const exp2d = document.getElementById('s3d-dg-exp-2d');
    if (exp2d) exp2d.addEventListener('click', () => {
      if (!artCanvas) return;
      const a = document.createElement('a');
      a.download = `amk-nyvor-layout-${activeMockup}.png`;
      a.href = artCanvas.toDataURL('image/png');
      a.click();
    });

    bindDrawingCanvas();
  }

  function mount(api) {
    apiRef = api;
    api.setBadge('Графический дизайн · Мокапы · Развёртка · CMYK');
    api.setPanelHeader('3D-студия графического дизайна', 'Рисуйте на холсте — макет сразу печатается на 3D-носителе');
    buildMockupScene(api);
    renderPanel();
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('graphic_design', {
      mount,
      onSelectPart: () => {},
      onPartsChanged: () => {},
      dispose: () => { dieline = null; },
      resetCamera: () => apiRef && currentView && apiRef.setCameraView(currentView[0], currentView[1])
    });
  }
})();
