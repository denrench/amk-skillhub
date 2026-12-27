/**
 * AMK SkillHub — процедурные 3D-стенды веб-дизайна для уроков курса IT (Web Design).
 *   web_box    — блочная модель CSS: content, padding, border, margin слоями в 3D; box-sizing,
 *                border-radius, состояния кнопки (Default/Hover/Pressed), клики JS, сетка 8 px,
 *                анимация transform против left (композитный слой GPU против перерасчёта макета);
 *   web_flex   — контейнер Flexbox/Grid с элементами: направление, justify/align, gap, перенос,
 *                ширина экрана и медиазапрос, Auto Layout «по содержимому», фильтр массива,
 *                загрузка данных fetch (ожидание, успех, ошибка);
 *   web_export — экспорт баннера: формат, качество, 1×/2×, прозрачность, вектор и растр при
 *                увеличении, вес файла и время загрузки по 4G.
 * Каждый стенд возвращает ctl с hooks.set/calc, как стенды в studio3d-cold.js.
 * Помощники — window.AMKBenchKit из js/studio3d-elec.js.
 */
(function () {
  'use strict';
  if (!window.AMKMechReal || !window.AMKBenchKit) return;
  const K = window.AMKBenchKit;
  const { hidePost, std, mesh, makeParts, baseCtl, viewAround, procedural, screen } = K;
  const PI = Math.PI;
  const BASE = K.BASE;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ───────────── Общие помощники ─────────────
  function text(c, s, x, y, col, font) {
    c.fillStyle = col;
    c.font = font || '700 15px system-ui,sans-serif';
    c.fillText(s, x, y);
  }
  function rrPath(p, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    p.moveTo(x + r, y);
    p.lineTo(x + w - r, y);
    p.quadraticCurveTo(x + w, y, x + w, y + r);
    p.lineTo(x + w, y + h - r);
    p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h);
    p.quadraticCurveTo(x, y + h, x, y + h - r);
    p.lineTo(x, y + r);
    p.quadraticCurveTo(x, y, x + r, y);
  }
  // Скруглённый прямоугольник по центру (0,0); hole — внутренний вырез { w, h, r }
  function rrShape(T, w, h, r, hole) {
    const s = new T.Shape();
    rrPath(s, -w / 2, -h / 2, w, h, r);
    if (hole && hole.w > 0.0005 && hole.h > 0.0005) {
      const p = new T.Path();
      rrPath(p, -hole.w / 2, -hole.h / 2, hole.w, hole.h, hole.r);
      s.holes.push(p);
    }
    return s;
  }
  function slab(T, shape, depth) {
    return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
  }
  function setGeo(m, geo) {
    if (m.geometry) m.geometry.dispose();
    m.geometry = geo;
  }
  // «Плоский» цвет, как на экране: основной тон даёт свечение, свет лишь оттеняет объём.
  // Без этого яркий студийный свет и тонмаппинг выбеливают интерфейсные цвета в пастель.
  function setFlat(m, hex) { m.color.setHex(hex).multiplyScalar(0.12); m.emissive.setHex(hex).multiplyScalar(0.85); }
  function flatStd(T, hex, extra) {
    const m = new T.MeshStandardMaterial(Object.assign({ color: hex, roughness: 1, metalness: 0, envMapIntensity: 0, toneMapped: false }, extra || {}));
    setFlat(m, hex);
    m.userData.live = true;
    return m;
  }
  function canvasTex(T, w, h) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const tex = new T.CanvasTexture(cv);
    tex.anisotropy = 4;
    return { cv, c: cv.getContext('2d'), tex };
  }
  // Пульт с экраном на ножке: возвращает объект screen()
  function standPanel(T, g, x, z, w, h, ry, y0) {
    const sub = new T.Group();
    sub.position.set(x, 0, z);
    sub.rotation.y = ry || 0;
    g.add(sub);
    const dark = std(T, 0x111827, 0.4, 0.45);
    const yC = y0 + 0.12 + h / 2;
    sub.add(mesh(T, new T.BoxGeometry(0.05, 0.12, 0.05), dark, 0, y0 + 0.06, -0.02));
    sub.add(mesh(T, new T.BoxGeometry(w + 0.04, h + 0.04, 0.03), dark, 0, yC, -0.02));
    const scr = screen(T, w, h, 640, Math.round(640 * h / w));
    scr.mesh.position.set(0, yC, 0.0);
    sub.add(scr.mesh);
    return scr;
  }
  function codeLines(c, lines, x, y, lh) {
    lines.forEach((ln, i) => {
      const parts = [].concat(ln);
      let cx = x;
      parts.forEach((p) => {
        const s = typeof p === 'string' ? { t: p, c: '#e2e8f0' } : p;
        c.fillStyle = s.c;
        c.font = (s.b ? '800 ' : '600 ') + '17px ui-monospace,Consolas,monospace';
        c.fillText(s.t, cx, y + i * lh);
        cx += c.measureText(s.t).width;
      });
    });
  }
  // Подпись на элементе: самый крупный шрифт, который помещается в 512 × 128
  // (у квадратного холста — значок во всю высоту)
  function labelText(c, t) {
    const W = c.canvas.width;
    const H = c.canvas.height;
    let fs = Math.round(H * 0.75);
    c.font = `800 ${fs}px system-ui,sans-serif`;
    while (c.measureText(t).width > W - 22 && fs > 18) { fs -= 4; c.font = `800 ${fs}px system-ui,sans-serif`; }
    c.fillText(t, (W - c.measureText(t).width) / 2, H / 2 + fs * 0.36);
  }
  const KW = '#c4b5fd';
  const NUM = '#fbbf24';
  const PROP = '#67e8f9';
  const OKC = '#4ade80';
  const BADC = '#f87171';
  function scrBg(c, w, h, title, right, bad) {
    c.fillStyle = '#0b1220'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#111c33'; c.fillRect(0, 0, w, 38);
    text(c, title, 14, 26, '#e0e7ff', '800 19px system-ui,sans-serif');
    if (right) {
      c.font = '800 17px system-ui,sans-serif';
      text(c, right, w - c.measureText(right).width - 14, 26, bad ? BADC : OKC, '800 17px system-ui,sans-serif');
    }
  }

  // ───────────── 1. Блочная модель CSS ─────────────
  const PX = 0.0024; // 1 CSS-пиксель в метрах сцены
  function mountBox(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const cx = -0.22;
      const cy = y0 + 0.62;

      // Страница (холст браузера) с сеткой 8 px
      const pgG = P.g('part_wb_page');
      const pageW = 1.06;
      const pageH = 0.86;
      pgG.add(mesh(T, new T.BoxGeometry(0.05, 0.16, 0.05), std(T, 0x111827, 0.4, 0.45), cx, y0 + 0.08, -0.05));
      const pageTex = canvasTex(T, 1024, Math.round(1024 * pageH / pageW));
      const pageMat = new T.MeshStandardMaterial({ map: pageTex.tex, roughness: 0.85, metalness: 0, emissive: 0x000000 });
      const page = mesh(T, new T.BoxGeometry(pageW, pageH, 0.02), pageMat, cx, cy, -0.04);
      pgG.add(page);
      P.def({ id: 'part_wb_page', name: 'Страница браузера', cat: 'Документ', spec: 'Фон body · сетка 8 px', desc: 'Холст, на котором браузер раскладывает блоки. Включите сетку: отступы, кратные 8 px, ложатся ровно по клеткам — так макет выглядит аккуратно на любом экране.', exp: [0, 0, -0.12] });

      // Слои блочной модели — «плоские» цвета, как в DevTools: основной цвет даёт свечение,
      // свет только оттеняет объём. Без этого яркий свет и тонмаппинг выбеливают их в пастель.
      const flatMat = (hex, rough, extra) => flatStd(T, hex, extra);
      const marMat = flatMat(0xf59e0b, 0.6, { transparent: true, opacity: 0.42, depthWrite: false });
      const borMat = flatMat(0x1d4ed8, 0.45);
      const padMat = flatMat(0x22c55e, 0.6, { transparent: true, opacity: 0.6, depthWrite: false });
      const conTex = canvasTex(T, 512, 160);
      const conMat = flatMat(0x4f46e5, 0.5);
      const conFaceMat = new T.MeshBasicMaterial({ map: conTex.tex, transparent: true, toneMapped: false });
      const mkLayer = (id, mat) => {
        const g = P.g(id);
        const m = mesh(T, new T.BufferGeometry(), mat, cx, cy, 0);
        g.add(m);
        return m;
      };
      const marM = mkLayer('part_wb_margin', marMat);
      const borM = mkLayer('part_wb_border', borMat);
      const padM = mkLayer('part_wb_padding', padMat);
      const conM = mkLayer('part_wb_content', conMat);
      const face = new T.Mesh(new T.PlaneGeometry(1, 1), conFaceMat);
      P.g('part_wb_content').add(face);
      P.def({ id: 'part_wb_margin', name: 'margin — внешний отступ', cat: 'Блочная модель', spec: 'Прозрачный · отодвигает соседей', desc: 'Пустое место снаружи рамки. Фон блока на него не заходит. Вертикальные margin соседних блоков не складываются, а «схлопываются» — берётся больший.', exp: [0, 0, 0.0] });
      P.def({ id: 'part_wb_border', name: 'border — рамка', cat: 'Блочная модель', spec: 'Толщина · стиль · цвет', desc: 'Рамка между padding и margin. Её толщина тоже входит в размер блока, если не включён box-sizing: border-box.', exp: [0.05, 0.035, 0.12] });
      P.def({ id: 'part_wb_padding', name: 'padding — внутренний отступ', cat: 'Блочная модель', spec: 'Окрашен фоном блока', desc: 'Воздух между текстом и рамкой. Фон кнопки заливает и padding, поэтому кнопка с padding 16 px выглядит крупнее и в неё легче попасть пальцем.', exp: [0.1, 0.07, 0.24] });
      P.def({ id: 'part_wb_content', name: 'content — содержимое', cat: 'Блочная модель', spec: 'width × height', desc: 'Текст или картинка. При box-sizing: content-box свойство width задаёт размер только этой области, а padding и border добавляются сверху.', exp: [0.15, 0.105, 0.36] });

      // Экран с CSS-кодом
      const scG = P.g('part_wb_screen');
      const scr = standPanel(T, scG, 0.72, 0.12, 0.62, 0.46, -0.55, y0);
      P.def({ id: 'part_wb_screen', name: 'Экран: CSS-код и размеры', cat: 'Код', spec: 'Как DevTools → Computed', desc: 'Слева — CSS правила, справа — итоговая ширина блока. Меняйте padding и border: видно, как растёт полный размер.', exp: [0.15, 0, 0.1] });

      P.register();

      const ctl = baseCtl(cfg.credit, null);
      const st = { w: 200, h: 56, pad: 16, mar: 24, bor: 2, rad: 12, sizing: 'content', grid: false, state: 'default', label: 'Купить', clicks: 0, xss: null, anim: false, gpu: true, t: 0, hist: [] };
      const calc = { outerW: 0, outerH: 0, contentW: 0, fps: 60, layout: false };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      let dirty = true;
      ctl.hooks.set = (o) => { Object.assign(st, o); dirty = true; curState = ''; };
      ctl.hooks.focus = (name) => {
        if (name === 'screen') { const p = scr.mesh.getWorldPosition(new T.Vector3()); return { c: [p.x, p.y, p.z], r: 0.36 }; }
        const mw = (calc.marginW || 300) * PX;
        return { c: [cx, cy, 0.05], r: Math.max(0.3, mw * 0.62) };
      };
      ctl.hooks.click = () => { st.clicks += 1; st.press = 0.25; dirty = true; };

      const drawPage = () => {
        const c = pageTex.c;
        const w = pageTex.cv.width;
        const h = pageTex.cv.height;
        c.fillStyle = '#f8fafc'; c.fillRect(0, 0, w, h);
        if (st.grid) {
          const step = 8 * PX / pageW * w;
          c.strokeStyle = 'rgba(99,102,241,.18)'; c.lineWidth = 1;
          for (let x = 0; x < w; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
          for (let y = 0; y < h; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
          c.strokeStyle = 'rgba(99,102,241,.35)';
          for (let x = 0; x < w; x += step * 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
          for (let y = 0; y < h; y += step * 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        }
        c.fillStyle = '#0f172a'; c.fillRect(0, 0, w, 46);
        [0, 1, 2].forEach((i) => { c.fillStyle = ['#f87171', '#fbbf24', '#4ade80'][i]; c.beginPath(); c.arc(24 + i * 22, 23, 7, 0, PI * 2); c.fill(); });
        c.fillStyle = '#1e293b'; c.fillRect(110, 12, 560, 22);
        text(c, 'localhost:5500/index.html', 122, 29, '#94a3b8', '600 15px system-ui,sans-serif');
        pageTex.tex.needsUpdate = true;
      };
      const drawFace = (fill, ink) => {
        const c = conTex.c;
        c.clearRect(0, 0, 512, 160);
        c.fillStyle = ink;
        c.font = '800 64px system-ui,sans-serif';
        const label = st.xss === 'raw' ? '⚠ alert(document.cookie)' : (st.xss === 'safe' ? '<img onerror=…>' : st.label + (st.clicks ? ` (${st.clicks})` : ''));
        const tw = c.measureText(label).width;
        c.fillText(label, (512 - tw) / 2, 102);
        conTex.tex.needsUpdate = true;
      };
      const STATES = {
        default: { fill: 0x4f46e5, ink: '#ffffff', lift: 0, s: 1 },
        hover: { fill: 0x6366f1, ink: '#ffffff', lift: 0.03, s: 1.04 },
        pressed: { fill: 0x3730a3, ink: '#c7d2fe', lift: -0.01, s: 0.97 },
        disabled: { fill: 0x94a3b8, ink: '#e2e8f0', lift: 0, s: 1 }
      };
      let curState = '';
      const rebuild = () => {
        const b = st.bor;
        const pad = st.pad;
        let cw = st.w;
        let ch = st.h;
        if (st.sizing === 'border') { cw = Math.max(8, st.w - 2 * pad - 2 * b); ch = Math.max(8, st.h - 2 * pad - 2 * b); }
        const bw = cw + 2 * pad + 2 * b;
        const bh = ch + 2 * pad + 2 * b;
        const mw = bw + 2 * st.mar;
        const mh = bh + 2 * st.mar;
        Object.assign(calc, { outerW: bw, outerH: bh, contentW: cw, contentH: ch, marginW: mw });
        const r = st.rad * PX;
        setGeo(marM, slab(T, rrShape(T, mw * PX, mh * PX, r + st.mar * PX, { w: bw * PX, h: bh * PX, r }), 0.004));
        setGeo(borM, slab(T, rrShape(T, bw * PX, bh * PX, r, { w: (bw - 2 * b) * PX, h: (bh - 2 * b) * PX, r: Math.max(0, r - b * PX) }), 0.014));
        setGeo(padM, slab(T, rrShape(T, (bw - 2 * b) * PX, (bh - 2 * b) * PX, Math.max(0, r - b * PX), { w: cw * PX, h: ch * PX, r: Math.max(0, r - (b + pad) * PX) }), 0.01));
        setGeo(conM, slab(T, rrShape(T, cw * PX, ch * PX, Math.max(0, r - (b + pad) * PX)), 0.012));
        marM.position.z = 0.0;
        borM.position.z = 0.006;
        padM.position.z = 0.008;
        conM.position.z = 0.009;
        face.scale.set(cw * PX * 0.96, Math.min(ch * PX, cw * PX * 0.3125) * 0.96, 1);
        drawPage();
        curState = '';
      };
      let acc = 1;
      ctl.update = (dt) => {
        st.t += dt;
        if (dirty) { dirty = false; rebuild(); }
        // Состояние кнопки
        const S = STATES[st.press > 0 ? 'pressed' : st.state] || STATES.default;
        if (st.press > 0) st.press -= dt;
        const key = (st.press > 0 ? 'p' : st.state) + st.clicks + (st.xss || '');
        if (key !== curState) {
          curState = key;
          setFlat(conMat, st.xss === 'raw' ? 0xdc2626 : (st.xss === 'safe' ? 0x475569 : S.fill));
          setFlat(padMat, S.fill === 0x4f46e5 ? 0x22c55e : 0x4ade80);
          drawFace(S.fill, S.ink);
        }
        // Анимация: transform двигает только слой (GPU), left — пересчитывает макет каждый кадр
        let dx = 0;
        if (st.anim) dx = Math.sin(st.t * 1.6) * 0.16;
        const lift = S.lift;
        [marM, borM, padM, conM].forEach((m, i) => {
          m.position.x = cx + dx;
          m.position.y = cy;
          m.scale.setScalar(lerp(m.scale.x, S.s, Math.min(1, dt * 10)));
        });
        conM.position.z = 0.009 + lift + (st.anim && st.gpu ? 0.08 : 0);
        face.position.set(cx + dx, cy, conM.position.z + 0.0125);
        face.scale.x = Math.abs(face.scale.x);
        calc.layout = st.anim && !st.gpu;
        const alarm = st.xss === 'raw';
        pageMat.emissive.setHex(calc.layout ? 0x7c3aed : (alarm ? 0xdc2626 : 0x000000));
        pageMat.emissiveIntensity = calc.layout ? 0.25 + 0.2 * Math.abs(Math.sin(st.t * 9)) : (alarm ? 0.2 + 0.2 * Math.abs(Math.sin(st.t * 6)) : 1);
        const fpsGoal = !st.anim ? 60 : (st.gpu ? 60 : 24 + 10 * Math.abs(Math.sin(st.t * 2.3)));
        calc.fps = lerp(calc.fps, fpsGoal, Math.min(1, dt * 3));
        acc += dt;
        if (acc < 0.12) return;
        acc = 0;
        st.hist.push(calc.fps);
        if (st.hist.length > 60) st.hist.shift();
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        const sizingCss = st.sizing === 'border' ? 'border-box' : 'content-box';
        scrBg(c, w, h, st.anim ? 'Анимация и производительность' : 'CSS · блочная модель', st.anim ? Math.round(calc.fps) + ' FPS' : `${Math.round(calc.outerW)} × ${Math.round(calc.outerH)} px`, st.anim && calc.fps < 50);
        if (st.xss) {
          const raw = st.xss === 'raw';
          scrBg(c, w, h, 'Вывод текста пользователя', raw ? 'XSS!' : 'безопасно', raw);
          codeLines(c, [
            [{ t: 'const', c: KW }, ' name = ', { t: "'<img src=x onerror=…>'", c: OKC }, ';'],
            [''],
            raw ? ['btn.', { t: 'innerHTML', c: BADC, b: true }, ' = name;'] : ['btn.', { t: 'textContent', c: OKC, b: true }, ' = name;'],
            [{ t: raw ? '// браузер разбирает строку как HTML' : '// строка выводится как обычный текст', c: '#64748b' }],
            [{ t: raw ? '// и запускает onerror — код злоумышленника' : '// или escapeHtml(name) перед вставкой', c: '#64748b' }]
          ], 16, 72, 30);
          text(c, raw ? 'Скрипт получил доступ к cookie и странице' : 'Теги показаны как текст — скрипт не запущен', 16, h - 50, raw ? BADC : OKC, '800 16px system-ui,sans-serif');
          text(c, 'Сервер тоже проверяет данные: клиенту не доверяют', 16, h - 22, '#94a3b8', '700 15px system-ui,sans-serif');
        } else if (st.anim) {
          codeLines(c, [
            [{ t: '.btn', c: KW }, ' {'],
            ['  ', { t: 'animation', c: PROP }, ': slide 2s infinite;'],
            ['}'],
            [{ t: '@keyframes', c: KW }, ' slide {'],
            ['  ', { t: 'to', c: KW }, ' { ', st.gpu ? { t: 'transform: translateX(80px)', c: OKC } : { t: 'left: 80px', c: BADC }, ' }'],
            ['}']
          ], 16, 70, 27);
          text(c, st.gpu ? 'Только композиция слоя на GPU — 60 FPS' : 'Каждый кадр: Layout → Paint → Composite', 16, 246, st.gpu ? OKC : BADC, '800 16px system-ui,sans-serif');
          const x0 = 16, x1 = w - 16, yT = 262, yB = h - 14;
          c.strokeStyle = '#1e293b'; c.strokeRect(x0, yT, x1 - x0, yB - yT);
          c.strokeStyle = 'rgba(74,222,128,.35)'; c.beginPath(); const y60 = yB - (60 / 70) * (yB - yT); c.moveTo(x0, y60); c.lineTo(x1, y60); c.stroke();
          c.strokeStyle = calc.fps < 50 ? BADC : OKC; c.lineWidth = 2.5; c.beginPath();
          st.hist.forEach((v, i) => { const x = x0 + (i / 59) * (x1 - x0); const y = yB - (v / 70) * (yB - yT); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
          c.stroke(); c.lineWidth = 1;
        } else {
          codeLines(c, [
            [{ t: '.btn', c: KW }, ' {'],
            ['  ', { t: 'width', c: PROP }, ': ', { t: st.w + 'px', c: NUM }, ';  ', { t: 'height', c: PROP }, ': ', { t: st.h + 'px', c: NUM }, ';'],
            ['  ', { t: 'padding', c: PROP }, ': ', { t: st.pad + 'px', c: NUM }, ';'],
            ['  ', { t: 'border', c: PROP }, ': ', { t: st.bor + 'px', c: NUM }, ' solid;'],
            ['  ', { t: 'margin', c: PROP }, ': ', { t: st.mar + 'px', c: NUM }, ';'],
            ['  ', { t: 'border-radius', c: PROP }, ': ', { t: st.rad + 'px', c: NUM }, ';'],
            ['  ', { t: 'box-sizing', c: PROP }, ': ', { t: sizingCss, c: st.sizing === 'border' ? OKC : NUM }, ';'],
            ['}']
          ], 16, 66, 26);
          const yS = 290;
          if (st.sizing === 'border') {
            text(c, `Ширина = ${st.w} px (padding и border внутри)`, 16, yS, OKC, '800 16px system-ui,sans-serif');
            text(c, `Под текст остаётся ${st.w} − 2·${st.pad} − 2·${st.bor} = ${Math.round(calc.contentW)} px`, 16, yS + 26, '#cbd5e1', '700 15px system-ui,sans-serif');
          } else {
            text(c, `Ширина = ${st.w} + 2·${st.pad} + 2·${st.bor} = ${Math.round(calc.outerW)} px`, 16, yS, NUM, '800 16px system-ui,sans-serif');
            text(c, `С margin блок занимает ${Math.round(calc.marginW)} px`, 16, yS + 26, '#cbd5e1', '700 15px system-ui,sans-serif');
          }
          const grid8 = [st.pad, st.mar, st.rad, st.h].every((v) => v % 8 === 0);
          text(c, grid8 ? '✓ Отступы кратны 8 px' : '• Отступы не кратны 8 px', 16, yS + 54, grid8 ? OKC : '#fbbf24', '700 15px system-ui,sans-serif');
          if (st.clicks) text(c, `click: ${st.clicks}`, w - 140, yS + 54, PROP, '800 16px ui-monospace,monospace');
        }
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05);
      ctl.view = viewAround(T, root, ['part_wb_page', 'part_wb_screen'], [0.12, 0.35, 1.2]);
      return ctl;
    });
  }

  // ───────────── 2. Flexbox и Grid ─────────────
  // Метров на 1 CSS-пиксель: мелкие макеты (кнопка, карточка) показываем крупнее
  const FXS = { header: 0.00086, landing: 0.00086, cards: 0.00086, html: 0.0011, card: 0.0017, auto: 0.0024 };
  const PRESETS = {
    header: [
      { t: 'Logo', w: 120, h: 44, c: '#4f46e5' }, { t: 'Главная', w: 96, h: 34, c: '#334155' },
      { t: 'Курсы', w: 84, h: 34, c: '#334155' }, { t: 'Контакты', w: 104, h: 34, c: '#334155' },
      { t: 'Войти', w: 104, h: 44, c: '#f97316' }
    ],
    auto: [{ t: '★', w: 28, h: 28, c: '#fbbf24', ink: '#78350f' }, { t: 'Добавить', w: 104, h: 28, c: '#4338ca', ink: '#ffffff' }],
    html: [
      { t: '<h1> Заголовок', w: 520, h: 64, c: '#4f46e5' }, { t: '<p> Абзац текста', w: 520, h: 48, c: '#334155' },
      { t: '<img> Картинка', w: 520, h: 150, c: '#0e7490' }, { t: '<button> Кнопка', w: 180, h: 48, c: '#f97316' }
    ],
    card: [
      { t: 'Фото товара', w: 300, h: 180, c: '#0e7490' }, { t: 'Кроссовки Air', w: 300, h: 40, c: '#334155' },
      { t: '24 990 ₸', w: 300, h: 34, c: '#166534' }, { t: 'В корзину', w: 300, h: 48, c: '#f97316' }
    ],
    landing: [
      { t: 'header', w: 900, h: 60, c: '#334155' }, { t: 'hero: заголовок + кнопка', w: 900, h: 170, c: '#4f46e5' },
      { t: 'features: 3 карточки', w: 900, h: 120, c: '#0e7490' }, { t: 'footer', w: 900, h: 56, c: '#1e293b' }
    ],
    cards: [
      { t: 'HTML · 4 990 ₸', w: 0, h: 120, c: '#4f46e5', price: 4990 }, { t: 'CSS · 5 990 ₸', w: 0, h: 120, c: '#0e7490', price: 5990 },
      { t: 'JS · 9 990 ₸', w: 0, h: 120, c: '#a16207', price: 9990 }, { t: 'Figma · 3 990 ₸', w: 0, h: 120, c: '#be185d', price: 3990 },
      { t: 'React · 12 990 ₸', w: 0, h: 120, c: '#166534', price: 12990 }, { t: 'Git · 2 990 ₸', w: 0, h: 120, c: '#7c3aed', price: 2990 }
    ]
  };
  function mountFlex(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const ox = -0.2;
      const winW = 1.12;
      const winH = 0.86;
      const winY = y0 + 0.18 + winH / 2;
      const topY = winY + winH / 2 - 0.11;
      const leftX = ox - winW / 2 + 0.03;
      let FX = FXS.header;

      const coG = P.g('part_wf_container');
      // Окно браузера на стойке
      const wnG = P.g('part_wf_window');
      const dark = std(T, 0x111827, 0.4, 0.45);
      wnG.add(mesh(T, new T.BoxGeometry(0.06, 0.2, 0.06), dark, ox, y0 + 0.1, -0.07));
      wnG.add(mesh(T, new T.BoxGeometry(winW + 0.03, winH + 0.03, 0.025), dark, ox, winY, -0.06));
      wnG.add(mesh(T, new T.BoxGeometry(winW, winH - 0.05, 0.004), std(T, 0xffffff, 0, 0.85), ox, winY - 0.025, -0.046));
      const barTex = canvasTex(T, 1024, 46);
      (() => {
        const c = barTex.c;
        c.fillStyle = '#0f172a'; c.fillRect(0, 0, 1024, 46);
        [0, 1, 2].forEach((i) => { c.fillStyle = ['#f87171', '#fbbf24', '#4ade80'][i]; c.beginPath(); c.arc(24 + i * 22, 23, 7, 0, PI * 2); c.fill(); });
        c.fillStyle = '#1e293b'; c.fillRect(110, 11, 600, 24);
        text(c, 'localhost:5500/index.html', 124, 29, '#94a3b8', '600 15px system-ui,sans-serif');
        barTex.tex.needsUpdate = true;
      })();
      wnG.add(mesh(T, new T.PlaneGeometry(winW, 0.05), new T.MeshBasicMaterial({ map: barTex.tex, toneMapped: false }), ox, winY + winH / 2 - 0.025, -0.043));
      P.def({ id: 'part_wf_window', name: 'Окно браузера', cat: 'Документ', spec: 'Ширина окна = ширина экрана', desc: 'Страница целиком. Раскладка внутри подстраивается под ширину окна — так ведёт себя сайт на телефоне и на ноутбуке.', exp: [0, 0, -0.15] });
      const contMat = flatStd(T, 0xf1f5f9);
      const cont = mesh(T, new T.BoxGeometry(1, 1, 0.02), contMat, ox, topY - 0.1, -0.03);
      cont.scale.set(0.5, 0.2, 1);
      coG.add(cont);
      const frameMat = new T.LineDashedMaterial({ color: 0x6366f1, dashSize: 0.02, gapSize: 0.012 });
      const frameGeo = new T.BufferGeometry().setFromPoints([new T.Vector3(-0.5, -0.5, 0), new T.Vector3(0.5, -0.5, 0), new T.Vector3(0.5, 0.5, 0), new T.Vector3(-0.5, 0.5, 0), new T.Vector3(-0.5, -0.5, 0)]);
      const frame = new T.Line(frameGeo, frameMat);
      frame.computeLineDistances();
      coG.add(frame);
      const axisMat = std(T, 0xf43f5e, 0.1, 0.5, { emissive: 0xf43f5e, emissiveIntensity: 0.4 });
      const axis = new T.Group();
      axis.add(mesh(T, new T.CylinderGeometry(0.006, 0.006, 1, 8), axisMat, 0, 0, 0));
      const head = mesh(T, new T.ConeGeometry(0.018, 0.045, 12), axisMat, 0, 0.52, 0);
      axis.add(head);
      coG.add(axis);
      P.def({ id: 'part_wf_container', name: 'Flex-контейнер (display: flex)', cat: 'Раскладка', spec: 'Красная стрелка — главная ось', desc: 'Контейнер раскладывает детей вдоль главной оси: по строке (row) или столбцу (column). justify-content двигает элементы вдоль оси, align-items — поперёк.', exp: [0, 0, -0.1] });

      const itG = P.g('part_wf_items');
      P.def({ id: 'part_wf_items', name: 'Flex-элементы', cat: 'Раскладка', spec: 'Дети контейнера', desc: 'Каждый элемент — отдельный блок. Он может сжиматься (flex-shrink), растягиваться (flex-grow) и переноситься на новую строку (flex-wrap).', exp: [0, 0, 0.18] });
      const scG = P.g('part_wf_screen');
      const scr = standPanel(T, scG, 0.82, 0.18, 0.6, 0.46, -0.6, y0);
      P.def({ id: 'part_wf_screen', name: 'Экран: CSS и JavaScript', cat: 'Код', spec: 'Правила контейнера', desc: 'Код, который даёт такую раскладку. Меняйте настройки — код и раскладка обновляются вместе.', exp: [0.15, 0, 0.1] });
      const boxGeo = new T.BoxGeometry(1, 1, 1);
      const items = [];
      let preset = '';
      const makeItems = (name) => {
        items.forEach((it) => { itG.remove(it.g); it.tex.tex.dispose(); it.mat.dispose(); });
        items.length = 0;
        (PRESETS[name] || []).forEach((d) => {
          const g = new T.Group();
          const mat = flatStd(T, new T.Color(d.c).getHex());
          const b = new T.Mesh(boxGeo, mat);
          b.castShadow = true;
          g.add(b);
          const sq = d.w === d.h;
          const tex = canvasTex(T, sq ? 256 : 512, sq ? 256 : 128);
          const lab = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex.tex, transparent: true, toneMapped: false }));
          g.add(lab);
          const c = tex.c;
          c.fillStyle = d.ink || '#ffffff';
          labelText(c, d.t);
          tex.tex.needsUpdate = true;
          itG.add(g);
          items.push({ d, g, b, lab, mat, tex, sq, cur: null, vis: 1 });
        });
      };
      const ctl = baseCtl(cfg.credit, null);
      const st = { preset: 'header', dir: 'row', justify: 'space-between', align: 'center', gap: 16, wrap: false, width: 960, pad: 16, mode: 'flex', cols: 3, mq: false, hug: false, filter: 'all', load: 'ok', t: 0, lt: 0 };
      const calc = { width: 0, height: 0, overflow: false, mobile: false, shown: 0 };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      let dirty = true;
      ctl.hooks.set = (o) => { Object.assign(st, o); dirty = true; if (o.load) st.lt = 0; };
      ctl.hooks.focus = (name) => {
        if (dirty) { dirty = false; doLayout(); }
        if (name === 'screen') { const p = scr.mesh.getWorldPosition(new T.Vector3()); return { c: [p.x, p.y, p.z], r: 0.36 }; }
        const W = Math.max(st.width, calc.width) * FX;
        const Hh = Math.max(0.1, calc.height * FX);
        return { c: [leftX + W / 2, topY - Hh / 2 + 0.02, 0], w: Math.max(0.3, W + 0.06), h: Math.max(0.22, Hh + 0.1), r: Math.max(0.22, Math.hypot(W, Hh) * 0.5) };
      };

      let layout = [];
      const doLayout = () => {
        if (preset !== st.preset) { preset = st.preset; makeItems(preset); FX = FXS[preset] || FXS.header; }
        const mobile = st.mq && st.width < 640;
        calc.mobile = mobile;
        const pad = st.pad;
        let W = st.width;
        let dir = mobile && st.preset === 'header' ? 'column' : st.dir;
        const list = items.map((it, i) => {
          let show = true;
          if (st.filter === 'cheap' && it.d.price) show = it.d.price < 6000;
          if (mobile && st.preset === 'header' && i > 0 && i < items.length - 1) show = false;
          return { it, show };
        });
        const vis = list.filter((x) => x.show);
        calc.shown = vis.length;
        const out = [];
        if (st.mode === 'grid') {
          const cols = Math.max(1, mobile ? 1 : st.cols);
          const cw = (W - 2 * pad - st.gap * (cols - 1)) / cols;
          vis.forEach((x, i) => {
            const r = Math.floor(i / cols);
            const col = i % cols;
            out.push({ it: x.it, x: pad + col * (cw + st.gap), y: pad + r * (x.it.d.h + st.gap), w: cw, h: x.it.d.h });
          });
          const rows = Math.ceil(vis.length / cols) || 1;
          calc.height = 2 * pad + rows * 120 + (rows - 1) * st.gap;
          calc.overflow = false;
        } else if (dir === 'column') {
          let y = pad;
          const inner = W - 2 * pad;
          vis.forEach((x) => {
            const w = st.align === 'stretch' ? inner : Math.min(inner, x.it.d.w);
            const xx = st.align === 'center' ? pad + (inner - w) / 2 : (st.align === 'end' ? pad + inner - w : pad);
            out.push({ it: x.it, x: xx, y, w, h: x.it.d.h });
            y += x.it.d.h + st.gap;
          });
          calc.height = y - st.gap + pad;
          calc.overflow = false;
        } else {
          // row: перенос, сжатие и распределение по главной оси
          const inner = W - 2 * pad;
          const lines = [];
          let cur = [];
          let used = 0;
          vis.forEach((x) => {
            const w = x.it.d.w;
            if (st.wrap && cur.length && used + st.gap + w > inner) { lines.push(cur); cur = []; used = 0; }
            used += (cur.length ? st.gap : 0) + w;
            cur.push(x);
          });
          if (cur.length) lines.push(cur);
          let y = pad;
          calc.overflow = false;
          lines.forEach((ln) => {
            const sumW = ln.reduce((s, x) => s + x.it.d.w, 0);
            const gaps = st.gap * (ln.length - 1);
            let k = 1;
            if (sumW + gaps > inner) { k = Math.max(0.35, (inner - gaps) / sumW); calc.overflow = !st.wrap; }
            const ws = ln.map((x) => x.it.d.w * k);
            const lineH = Math.max(...ln.map((x) => x.it.d.h));
            const free = Math.max(0, inner - ws.reduce((s, v) => s + v, 0) - gaps);
            let x0 = pad;
            let between = st.gap;
            if (st.justify === 'center') x0 = pad + free / 2;
            else if (st.justify === 'end') x0 = pad + free;
            else if (st.justify === 'space-between' && ln.length > 1) between = st.gap + free / (ln.length - 1);
            else if (st.justify === 'space-around') { const s = free / ln.length; x0 = pad + s / 2; between = st.gap + s; }
            ln.forEach((x, i) => {
              const h = st.align === 'stretch' ? lineH : x.it.d.h;
              const yy = st.align === 'center' ? y + (lineH - h) / 2 : (st.align === 'end' ? y + lineH - h : y);
              out.push({ it: x.it, x: x0, y: yy, w: ws[i], h });
              x0 += ws[i] + between;
            });
            y += lineH + st.gap;
          });
          calc.height = y - st.gap + pad;
        }
        if (st.hug && st.mode !== 'grid' && dir === 'row') {
          const right = Math.max(...out.map((o) => o.x + o.w));
          W = right + pad;
        }
        calc.width = W;
        calc.dir = dir;
        layout = out;
        items.forEach((it) => { it.target = null; });
        out.forEach((o) => { o.it.target = o; });
      };

      const drawLoad = (it, phase) => {
        const c = it.tex.c;
        c.clearRect(0, 0, 512, 128);
        if (phase === 'pending') { setFlat(it.mat, 0x94a3b8); return true; }
        if (phase === 'error') { setFlat(it.mat, 0xdc2626); return true; }
        return false;
      };
      let acc = 1;
      let lastLoad = '';
      ctl.update = (dt) => {
        st.t += dt;
        st.lt += dt;
        if (dirty) { dirty = false; doLayout(); }
        const Wm = calc.width * FX;
        const Hm = Math.max(0.12, calc.height * FX);
        const left = leftX;
        cont.scale.x = lerp(cont.scale.x, Wm, Math.min(1, dt * 8));
        cont.scale.y = lerp(cont.scale.y, Hm, Math.min(1, dt * 8));
        cont.position.x = left + cont.scale.x / 2;
        cont.position.y = topY - cont.scale.y / 2;
        frame.scale.set(cont.scale.x, cont.scale.y, 1);
        frame.position.set(cont.position.x, cont.position.y, -0.018);
        setFlat(contMat, calc.overflow ? 0xfee2e2 : (preset === 'auto' ? 0x4f46e5 : 0xe2e8f0));
        const dir = calc.dir || st.dir;
        if (dir === 'column') {
          axis.rotation.z = PI;
          axis.scale.y = cont.scale.y * 0.9;
          axis.position.set(cont.position.x - cont.scale.x / 2 - 0.035, cont.position.y, -0.01);
        } else {
          axis.rotation.z = -PI / 2;
          axis.scale.y = cont.scale.x * 0.9;
          axis.position.set(cont.position.x, cont.position.y + cont.scale.y / 2 + 0.035, -0.01);
        }
        axis.visible = st.mode !== 'grid';
        // Загрузка данных (fetch): ожидание → успех/ошибка
        const loadPhase = st.load === 'cycle' ? (st.lt % 7 < 2.2 ? 'pending' : (st.lt % 7 < 5 ? 'ok' : 'error')) : st.load;
        if (loadPhase !== lastLoad) {
          lastLoad = loadPhase;
          items.forEach((it) => {
            if (!drawLoad(it, loadPhase)) {
              setFlat(it.mat, new T.Color(it.d.c).getHex());
              const c = it.tex.c;
              c.clearRect(0, 0, 512, 128);
              c.fillStyle = it.d.ink || '#ffffff';
              labelText(c, it.d.t);
            }
            it.tex.tex.needsUpdate = true;
          });
        }
        calc.load = loadPhase;
        items.forEach((it, i) => {
          const o = it.target;
          const goalVis = o ? 1 : 0;
          it.vis = lerp(it.vis, goalVis, Math.min(1, dt * 6));
          const tgt = o || it.cur || { x: 0, y: 0, w: it.d.w || 100, h: it.d.h };
          if (!it.cur) it.cur = Object.assign({}, tgt);
          const k = Math.min(1, dt * 7);
          ['x', 'y', 'w', 'h'].forEach((p) => { it.cur[p] = lerp(it.cur[p], tgt[p], k); });
          const c = it.cur;
          const w = Math.max(0.01, c.w * FX);
          const h = Math.max(0.01, c.h * FX);
          const pulse = loadPhase === 'pending' ? 0.5 + 0.5 * Math.sin(st.t * 5 + i) : 1;
          const s = Math.max(0.001, it.vis);
          it.b.scale.set(w * s, h * s, 0.03);
          it.b.position.set(left + (c.x + c.w / 2) * FX, topY - (c.y + c.h / 2) * FX, 0.005);
          if (it.sq) it.lab.scale.set(w * 0.86 * s, h * 0.86 * s, 1);
          else it.lab.scale.set(w * 0.94 * s, Math.min(h, w * 0.25) * 0.9 * s, 1);
          it.lab.position.set(it.b.position.x, it.b.position.y, 0.0215);
          it.g.visible = it.vis > 0.02;
          // «Скелетон» при загрузке мерцает яркостью
          it.mat.emissiveIntensity = loadPhase === 'pending' ? 0.6 + 0.4 * pulse : 1;
        });
        acc += dt;
        if (acc < 0.15) return;
        acc = 0;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        if (st.preset === 'cards' && (st.filter !== 'all' || st.load !== 'ok')) {
          const ph = calc.load;
          scrBg(c, w, h, st.load !== 'ok' ? 'JavaScript · fetch' : 'JavaScript · массивы', st.load !== 'ok' ? { pending: 'ожидание…', ok: '200 OK', error: 'ошибка сети' }[ph] : `${calc.shown} из ${items.length}`, ph === 'error');
          if (st.load !== 'ok') {
            codeLines(c, [
              [{ t: 'async function', c: KW }, ' load() {'],
              ['  ', { t: 'try', c: KW }, ' {'],
              ['    ', { t: 'const', c: KW }, ' res = ', { t: 'await', c: KW }, ' fetch(', { t: "'/api/courses'", c: OKC }, ');'],
              ['    ', { t: 'if', c: KW }, ' (!res.ok) ', { t: 'throw new', c: KW }, ' Error(res.status);'],
              ['    render(', { t: 'await', c: KW }, ' res.json());'],
              ['  } ', { t: 'catch', c: KW }, ' (e) {'],
              ['    showError(', { t: "'Нет связи. Повторить?'", c: OKC }, ');'],
              ['  }'],
              ['}']
            ], 14, 66, 26);
            const msg = { pending: 'Показываем заглушки (skeleton), пока ждём ответ', ok: 'Данные пришли — рисуем карточки', error: 'catch: понятное сообщение вместо пустого экрана' }[ph];
            text(c, msg, 14, h - 18, ph === 'error' ? BADC : (ph === 'ok' ? OKC : '#fbbf24'), '800 15px system-ui,sans-serif');
          } else {
            codeLines(c, [
              [{ t: 'const', c: KW }, ' cheap = courses'],
              ['  .', { t: 'filter', c: PROP }, '(c => c.price < ', { t: '6000', c: NUM }, ')'],
              ['  .', { t: 'map', c: PROP }, '(({ title, price }) =>'],
              ['    ', { t: '`<div>${title} · ${price} ₸</div>`', c: OKC }, ');'],
              [''],
              [{ t: '// filter оставляет подходящие,', c: '#64748b' }],
              [{ t: '// map превращает каждый в HTML', c: '#64748b' }]
            ], 14, 70, 28);
          }
          scr.tex.needsUpdate = true;
          return;
        }
        const right = calc.mobile ? 'мобильный' : `${Math.round(st.width)} px`;
        scrBg(c, w, h, st.mode === 'grid' ? 'CSS Grid' : 'CSS Flexbox', calc.overflow ? 'не помещается!' : right, calc.overflow);
        const lines = st.mode === 'grid' ? [
          [{ t: '.cards', c: KW }, ' {'],
          ['  ', { t: 'display', c: PROP }, ': ', { t: 'grid', c: NUM }, ';'],
          ['  ', { t: 'grid-template-columns', c: PROP }, ':'],
          ['    ', { t: `repeat(${calc.mobile ? 1 : st.cols}, 1fr)`, c: NUM }, ';'],
          ['  ', { t: 'gap', c: PROP }, ': ', { t: st.gap + 'px', c: NUM }, ';'],
          ['}']
        ] : [
          [{ t: st.preset === 'auto' ? '.button' : '.header', c: KW }, ' {'],
          ['  ', { t: 'display', c: PROP }, ': ', { t: 'flex', c: NUM }, ';'],
          ['  ', { t: 'flex-direction', c: PROP }, ': ', { t: calc.dir || st.dir, c: NUM }, ';'],
          ['  ', { t: 'justify-content', c: PROP }, ': ', { t: st.justify, c: NUM }, ';'],
          ['  ', { t: 'align-items', c: PROP }, ': ', { t: st.align, c: NUM }, ';'],
          ['  ', { t: 'gap', c: PROP }, ': ', { t: st.gap + 'px', c: NUM }, ';  ', { t: 'padding', c: PROP }, ': ', { t: st.pad + 'px', c: NUM }, ';'],
          st.wrap ? ['  ', { t: 'flex-wrap', c: PROP }, ': ', { t: 'wrap', c: NUM }, ';'] : [''],
          ['}']
        ];
        if (st.mq) lines.push([{ t: '@media', c: KW }, ' (max-width: ', { t: '640px', c: NUM }, ') { … }']);
        codeLines(c, lines, 14, 66, 26);
        const note = calc.overflow ? 'Элементы сжаты: добавьте flex-wrap: wrap или медиазапрос'
          : (calc.mobile ? 'Медиазапрос сработал: меню свернулось в столбец' : (st.hug ? `Hug contents: ширина ${Math.round(calc.width)} px по содержимому` : 'Ширина и высота считаются автоматически'));
        text(c, note, 14, h - 18, calc.overflow ? BADC : (calc.mobile ? OKC : '#cbd5e1'), '800 15px system-ui,sans-serif');
        scr.tex.needsUpdate = true;
      };
      doLayout();
      dirty = false;
      // Регистрируем детали после создания элементов: пустая группа не попала бы в список деталей
      P.register();
      ctl.update(0.05);
      ctl.view = viewAround(T, root, ['part_wf_container', 'part_wf_screen'], [0.1, 0.3, 1.2]);
      return ctl;
    });
  }

  // ───────────── 3. Экспорт баннера ─────────────
  const BPP = { png: 1.05, jpg: 0.16, webp: 0.1, tiff: 3.2, bmp: 3, svg: 0 };
  const ALPHA = { png: true, webp: true, svg: true, jpg: false, tiff: true, bmp: false };
  function mountExport(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const ax = -0.3;
      const ay = y0 + 0.66;
      const artW = 0.96;
      const artH = 0.48;

      const arG = P.g('part_ex_art');
      arG.add(mesh(T, new T.BoxGeometry(0.05, 0.3, 0.05), std(T, 0x111827, 0.4, 0.45), ax, y0 + 0.15, -0.05));
      arG.add(mesh(T, new T.BoxGeometry(artW + 0.04, artH + 0.04, 0.02), std(T, 0x1f2937, 0.3, 0.5), ax, ay, -0.03));
      const art = canvasTex(T, 1024, 512);
      const artMat = new T.MeshStandardMaterial({ map: art.tex, roughness: 0.7, metalness: 0, emissive: 0x000000 });
      arG.add(mesh(T, new T.PlaneGeometry(artW, artH), artMat, ax, ay, -0.018));
      const trimMat = new T.LineDashedMaterial({ color: 0xef4444, dashSize: 0.02, gapSize: 0.012 });
      const trim = new T.Line(new T.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => new T.Vector3(x * artW / 2, y * artH / 2, 0))), trimMat);
      trim.computeLineDistances();
      trim.position.set(ax, ay, -0.016);
      arG.add(trim);
      P.def({ id: 'part_ex_art', name: 'Артборд баннера', cat: 'Макет', spec: '1200 × 600 px · RGB', desc: 'Сам макет. Для экрана его размер задают в пикселях, для печати — в миллиметрах с вылетами под обрез. Шахматка — прозрачный фон.', exp: [0, 0, -0.1] });

      // Лупа: участок логотипа при увеличении
      const zoG = P.g('part_ex_zoom');
      const zoom = canvasTex(T, 256, 256);
      zoom.tex.magFilter = T.NearestFilter;
      zoom.tex.minFilter = T.NearestFilter;
      const zoomMat = new T.MeshBasicMaterial({ map: zoom.tex, toneMapped: false });
      zoG.add(mesh(T, new T.CylinderGeometry(0.17, 0.17, 0.02, 40), std(T, 0x0f172a, 0.6, 0.35), ax + 0.62, ay + 0.2, 0.06).rotateX(PI / 2));
      const lens = new T.Mesh(new T.CircleGeometry(0.155, 40), zoomMat);
      lens.position.set(ax + 0.62, ay + 0.2, 0.072);
      zoG.add(lens);
      zoG.add(mesh(T, new T.CylinderGeometry(0.018, 0.022, 0.22, 12), std(T, 0x0f172a, 0.6, 0.35), ax + 0.74, ay + 0.04, 0.06).rotateZ(0.7));
      P.def({ id: 'part_ex_zoom', name: 'Лупа: логотип при увеличении', cat: 'Качество', spec: 'Вектор против растра', desc: 'Растр (PNG, JPG, WebP) состоит из пикселей: при увеличении появляются «лесенки». SVG хранит кривые и формулы — остаётся чётким при любом масштабе.', exp: [0.2, 0.1, 0.1] });

      // Файл: брусок, высота которого — вес файла
      const fiG = P.g('part_ex_file');
      const fileMat = std(T, 0x22c55e, 0.1, 0.45, { emissive: 0x000000 });
      const file = mesh(T, new T.BoxGeometry(0.16, 1, 0.2), fileMat, ax - 0.02, 0, 0.42);
      fiG.add(file);
      const fileTag = canvasTex(T, 256, 96);
      const tag = new T.Mesh(new T.PlaneGeometry(0.22, 0.0825), new T.MeshBasicMaterial({ map: fileTag.tex, transparent: true, toneMapped: false }));
      fiG.add(tag);
      P.def({ id: 'part_ex_file', name: 'Итоговый файл', cat: 'Экспорт', spec: 'Высота — вес файла', desc: 'Чем выше брусок, тем больше весит файл и тем дольше грузится страница. WebP с качеством 75–80 % обычно в 3–10 раз легче PNG того же размера.', exp: [0, 0.1, 0.25] });

      const scG = P.g('part_ex_screen');
      const scr = standPanel(T, scG, 0.78, 0.2, 0.6, 0.46, -0.6, y0);
      P.def({ id: 'part_ex_screen', name: 'Экран: настройки экспорта', cat: 'Экспорт', spec: 'Export As / Save for Web', desc: 'Формат, размер в пикселях, качество и итог: вес файла и время загрузки по 4G.', exp: [0.15, 0, 0.1] });
      P.register();

      const ctl = baseCtl(cfg.credit, null);
      const st = { fmt: 'png', q: 80, scale: 1, w: 1200, h: 600, ppi: 72, transparent: false, zoom: 4, mode: 'screen', mm: [210, 99], bleed: 0, color: 'rgb', t: 0 };
      const calc = { px: [0, 0], kb: 0, sec: 0, alphaBug: false, blurry: false };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      let dirty = true;
      ctl.hooks.set = (o) => { Object.assign(st, o); dirty = true; };
      ctl.hooks.focus = (name) => {
        if (name === 'screen') { const p = scr.mesh.getWorldPosition(new T.Vector3()); return { c: [p.x, p.y, p.z], r: 0.36 }; }
        if (name === 'zoom') return { c: [ax + 0.62, ay + 0.2, 0.07], r: 0.24 };
        return { c: [ax + 0.1, ay - 0.05, 0.1], r: 0.62 };
      };

      const drawArt = () => {
        const c = art.c;
        const W = 1024;
        const H = 512;
        const cmyk = st.color === 'cmyk';
        const alphaOk = ALPHA[st.fmt];
        if (st.transparent) {
          if (alphaOk) {
            for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) { c.fillStyle = ((x + y) / 32) % 2 ? '#cbd5e1' : '#f8fafc'; c.fillRect(x, y, 32, 32); }
          } else { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); }
        } else {
          const g = c.createLinearGradient(0, 0, W, H);
          g.addColorStop(0, cmyk ? '#3b3f9a' : '#4f46e5');
          g.addColorStop(1, cmyk ? '#2a8f9e' : '#06b6d4');
          c.fillStyle = g; c.fillRect(0, 0, W, H);
        }
        if (st.w === st.h) {
          // Квадратный артборд — иконка: знак по центру и подпись размера по бокам
          const S = 400;
          const x0 = (W - S) / 2;
          const y0 = (H - S) / 2;
          c.save(); c.setLineDash([12, 10]); c.strokeStyle = st.transparent ? '#64748b' : 'rgba(255,255,255,.7)'; c.lineWidth = 4; c.strokeRect(x0, y0, S, S); c.restore();
          c.fillStyle = cmyk ? '#d9488f' : '#ff2d95'; c.beginPath(); rrPath(c, x0 + 40, y0 + 40, S - 80, S - 80, 70); c.fill();
          c.fillStyle = '#ffffff'; c.font = '900 230px system-ui,sans-serif';
          const tw = c.measureText('N').width;
          c.fillText('N', (W - tw) / 2, y0 + S / 2 + 82);
          c.fillStyle = st.transparent ? '#0f172a' : '#ffffff'; c.font = '800 34px system-ui,sans-serif';
          c.fillText(`${st.w} × ${st.h}`, 40, H / 2 + 12);
          c.fillText('icon.' + st.fmt, W - 210, H / 2 + 12);
        } else {
        // Логотип: круг и знак
        c.fillStyle = cmyk ? '#d9488f' : '#ff2d95';
        c.beginPath(); c.arc(200, 256, 120, 0, PI * 2); c.fill();
        c.fillStyle = '#ffffff';
        c.font = '900 120px system-ui,sans-serif';
        c.fillText('N', 158, 300);
        c.fillStyle = st.transparent ? '#0f172a' : '#ffffff';
        c.font = '900 92px system-ui,sans-serif';
        c.fillText('СКИДКА 20%', 380, 230);
        c.font = '700 46px system-ui,sans-serif';
        c.fillText('на все курсы до пятницы', 384, 300);
        c.fillStyle = cmyk ? '#d97a2b' : '#f97316';
        c.fillRect(384, 340, 300, 76);
        c.fillStyle = '#ffffff';
        c.font = '800 40px system-ui,sans-serif';
        c.fillText('Записаться', 420, 392);
        }
        if (calc.alphaBug) {
          c.strokeStyle = '#ef4444'; c.lineWidth = 8; c.strokeRect(6, 6, W - 12, H - 12);
          c.fillStyle = '#ef4444'; c.font = '800 34px system-ui,sans-serif';
          c.fillText('JPG не хранит прозрачность — белый фон!', 24, 490);
        }
        if (st.mode === 'print' && st.bleed === 0) {
          c.fillStyle = 'rgba(239,68,68,.85)'; c.fillRect(0, 0, W, 10); c.fillRect(0, H - 10, W, 10); c.fillRect(0, 0, 10, H); c.fillRect(W - 10, 0, 10, H);
        }
        art.tex.needsUpdate = true;
      };
      const drawZoom = () => {
        const c = zoom.c;
        c.imageSmoothingEnabled = false;
        const vector = st.fmt === 'svg';
        // Разрешение пикселей под лупой: чем меньше пикселей в файле и чем больше увеличение, тем крупнее «кубики»
        const pxPer = vector ? 256 : clamp(Math.round(256 / (st.zoom * 6) * st.scale), 6, 256);
        const tmp = document.createElement('canvas');
        tmp.width = pxPer;
        tmp.height = pxPer;
        const t = tmp.getContext('2d');
        t.fillStyle = cfgColor(st.color === 'cmyk', 'bg');
        t.fillRect(0, 0, pxPer, pxPer);
        const s = pxPer / 256;
        t.fillStyle = cfgColor(st.color === 'cmyk', 'logo');
        t.beginPath(); t.arc(150 * s, 150 * s, 120 * s, 0, PI * 2); t.fill();
        t.fillStyle = '#ffffff';
        t.font = `900 ${Math.max(4, Math.round(120 * s))}px system-ui,sans-serif`;
        t.fillText('N', 108 * s, 194 * s);
        c.clearRect(0, 0, 256, 256);
        c.drawImage(tmp, 0, 0, 256, 256);
        zoom.tex.needsUpdate = true;
        calc.blurry = !vector && pxPer < 64;
      };
      const cfgColor = (cmyk, k) => (k === 'logo' ? (cmyk ? '#d9488f' : '#ff2d95') : (cmyk ? '#3b3f9a' : '#4f46e5'));
      const recalc = () => {
        let pw;
        let ph;
        if (st.mode === 'print') {
          const bl = st.bleed * 2;
          pw = Math.round((st.mm[0] + bl) / 25.4 * st.ppi);
          ph = Math.round((st.mm[1] + bl) / 25.4 * st.ppi);
        } else {
          pw = st.w * st.scale;
          ph = st.h * st.scale;
        }
        const qk = st.fmt === 'jpg' || st.fmt === 'webp' ? Math.pow(st.q / 80, 1.6) : 1;
        // SVG весит по числу узлов, а не пикселей: иконка ~1,5 КБ, баннер с текстом ~14 КБ
        const isIcon = st.w === st.h;
        let bytes = st.fmt === 'svg' ? (isIcon ? 1.6 : 14) * 1024 : pw * ph * BPP[st.fmt] * qk * (st.transparent && st.fmt === 'png' ? 1.25 : 1);
        if (st.mode === 'print' && st.color === 'cmyk' && st.fmt === 'tiff') bytes *= 4 / 3;
        calc.px = [pw, ph];
        calc.kb = bytes / 1024;
        calc.sec = bytes / (1.1 * 1024 * 1024) + 0.05;
        calc.alphaBug = st.transparent && !ALPHA[st.fmt];
        calc.printLow = st.mode === 'print' && st.ppi < 300;
        calc.noBleed = st.mode === 'print' && st.bleed < 3;
      };
      let acc = 1;
      let fileH = 0.1;
      ctl.update = (dt) => {
        st.t += dt;
        if (dirty) { dirty = false; recalc(); drawArt(); drawZoom(); }
        trim.visible = st.mode === 'print';
        const kb = calc.kb;
        const goal = clamp(0.05 + Math.log10(Math.max(1, kb)) * 0.17, 0.05, 0.9);
        fileH = lerp(fileH, goal, Math.min(1, dt * 4));
        file.scale.y = fileH;
        file.position.y = y0 + fileH / 2;
        const heavy = st.mode === 'screen' && kb > 400;
        fileMat.color.setHex(st.mode === 'print' ? 0x0ea5e9 : (heavy ? 0xef4444 : (kb > 150 ? 0xf59e0b : 0x22c55e)));
        tag.position.set(ax - 0.02, y0 + fileH + 0.06, 0.42);
        acc += dt;
        if (acc < 0.15) return;
        acc = 0;
        const sizeTxt = kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : Math.round(kb) + ' KB';
        const ft = fileTag.c;
        ft.clearRect(0, 0, 256, 96);
        ft.fillStyle = 'rgba(2,6,23,.85)'; ft.fillRect(0, 0, 256, 96);
        text(ft, (st.w === st.h ? 'icon.' : 'banner.') + st.fmt, 12, 38, '#e2e8f0', '800 28px system-ui,sans-serif');
        text(ft, sizeTxt, 12, 78, heavy ? BADC : OKC, '900 32px system-ui,sans-serif');
        fileTag.tex.needsUpdate = true;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        const bad = calc.alphaBug || heavy || calc.printLow || calc.noBleed || st.color === 'rgb' && st.mode === 'print';
        scrBg(c, w, h, st.mode === 'print' ? 'Допечатная подготовка' : 'Экспорт для сайта', st.mode === 'print' ? `${st.ppi} dpi` : sizeTxt, bad);
        const rows = st.mode === 'print' ? [
          ['Формат листа', `${st.mm[0]} × ${st.mm[1]} мм`, '#e2e8f0'],
          ['Вылеты под обрез', st.bleed ? `${st.bleed} мм с каждой стороны` : 'нет — белые полосы при резке!', st.bleed >= 3 ? OKC : BADC],
          ['Разрешение', `${st.ppi} dpi` + (st.ppi < 300 ? ' — мало, будет мыло' : ''), st.ppi >= 300 ? OKC : BADC],
          ['Цвет', st.color === 'cmyk' ? 'CMYK (краски)' : 'RGB — цвета поменяются', st.color === 'cmyk' ? OKC : BADC],
          ['Пикселей в файле', `${calc.px[0]} × ${calc.px[1]}`, '#e2e8f0'],
          ['Файл', `${st.fmt.toUpperCase()} · ${sizeTxt}`, '#e2e8f0']
        ] : [
          ['Размер', `${calc.px[0]} × ${calc.px[1]} px` + (st.scale > 1 ? ` (${st.scale}× Retina)` : ''), '#e2e8f0'],
          ['Формат', st.fmt.toUpperCase() + (st.fmt === 'svg' ? ' — вектор' : ''), st.fmt === 'webp' || st.fmt === 'svg' ? OKC : (st.fmt === 'tiff' || st.fmt === 'bmp' ? BADC : '#e2e8f0')],
          ['Качество', st.fmt === 'jpg' || st.fmt === 'webp' ? `${st.q} %` : 'без потерь', '#e2e8f0'],
          ['Прозрачность', st.transparent ? (ALPHA[st.fmt] ? 'сохранена' : 'потеряна — белый фон') : 'не нужна', calc.alphaBug ? BADC : OKC],
          ['Разрешение', `${st.ppi} ppi — на экран не влияет`, '#94a3b8'],
          ['Загрузка 4G', `${calc.sec.toFixed(2)} с`, calc.sec > 0.5 ? BADC : OKC]
        ];
        rows.forEach(([k, v, col], i) => {
          text(c, k, 16, 74 + i * 34, '#94a3b8', '700 16px system-ui,sans-serif');
          text(c, v, 210, 74 + i * 34, col, '800 16px system-ui,sans-serif');
        });
        const verdict = calc.alphaBug ? 'Для прозрачного логотипа нужен PNG или WebP'
          : (st.mode === 'print'
            ? (bad ? 'Типография вернёт макет на доработку' : '✓ Можно сдавать в PDF/X-1a')
            : (heavy ? 'Слишком тяжело для сайта — попробуйте WebP' : (st.fmt === 'svg' ? '✓ Вектор: чёткий на любом экране' : '✓ Подходит для сайта')));
        text(c, verdict, 16, h - 18, bad ? BADC : OKC, '800 16px system-ui,sans-serif');
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05);
      ctl.view = viewAround(T, root, ['part_ex_art', 'part_ex_screen', 'part_ex_file'], [0.1, 0.35, 1.2]);
      return ctl;
    });
  }

  // Помощники для стендов дизайна (js/studio3d-gd.js)
  window.AMKWebKit = { text, rrPath, canvasTex, standPanel, scrBg, labelText };

  const reg = window.AMKMechReal.register;
  reg('web_box', { custom: mountBox, credit: 'Интерактивный стенд: блочная модель CSS, состояния кнопки и анимация' });
  reg('web_flex', { custom: mountFlex, credit: 'Интерактивный стенд: Flexbox, Grid, адаптив и данные из JavaScript' });
  reg('web_export', { custom: mountExport, credit: 'Интерактивный стенд: экспорт баннера, форматы и допечатная подготовка' });
})();
