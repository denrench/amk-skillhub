/**
 * AMK SkillHub — процедурные 3D-стенды графического дизайна для уроков курса graphic_design.
 *   gd_poster — плакат из слоёв (фон, изображение, текст, направляющие) на мольберте. Режимы:
 *               композиция и правило третей, RGB/CMYK и Pantone, типографика, кривые Безье и
 *               булевы операции, логотип и охранное поле, модульная сетка, неразрушающая ретушь
 *               и обтравка, допечатная подготовка, ресайз SMM, токены дизайн-системы, инфографика
 *               с 3D-столбцами, easing-кривые, User Flow, контраст WCAG и дальтонизм;
 *   gd_pack   — коробка с клапанами: развёртка (штамп) со линиями реза и биговки, складывание,
 *               фирменный стиль на гранях, покрытие (мат, глянец, фольга), студийный свет, вращение;
 *   gd_pbr    — студия материалов: металл, пластик и матовый шар, свет «ключ-заполнение-контур»
 *               и HDR-окружение.
 * Каждый стенд возвращает ctl с hooks.set/calc/focus, как стенды в studio3d-web.js.
 * Помощники — window.AMKBenchKit (studio3d-elec.js) и window.AMKWebKit (studio3d-web.js).
 */
(function () {
  'use strict';
  if (!window.AMKMechReal || !window.AMKBenchKit || !window.AMKWebKit) return;
  const K = window.AMKBenchKit;
  const W = window.AMKWebKit;
  const { hidePost, std, mesh, makeParts, baseCtl, procedural } = K;
  const { text, rrPath, canvasTex, standPanel, scrBg } = W;
  const PI = Math.PI;
  const BASE = K.BASE;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const OKC = '#4ade80';
  const BADC = '#f87171';
  const WARNC = '#fbbf24';
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ───────────── Цвет ─────────────
  function hexRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbHex(r, g, b) {
    return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  }
  function rgbHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn;
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h;
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function hsl(h, s, l) {
    return `hsl(${Math.round(h)},${Math.round(s * 100)}%,${Math.round(l * 100)}%)`;
  }
  // Очень грубая модель охвата CMYK: яркие насыщенные зелёные, голубые и пурпурные не печатаются
  function cmykPreview(hex) {
    const [r, g, b] = hexRgb(hex);
    const [h, s, l] = rgbHsl(r, g, b);
    const hot = s > 0.8 && l > 0.35 && l < 0.7 && ((h > 80 && h < 220) || (h > 270 && h < 330));
    if (!hot) return { hex, out: false };
    const k = 0.42;
    const gray = (r + g + b) / 3;
    return { hex: rgbHex(lerp(r, gray, k) * 0.9, lerp(g, gray, k) * 0.9, lerp(b, gray, k) * 0.9), out: true };
  }
  function cmykOf(hex) {
    const [r, g, b] = hexRgb(hex).map((v) => v / 255);
    const k = 1 - Math.max(r, g, b);
    if (k >= 1) return [0, 0, 0, 100];
    return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map((v) => Math.round(v * 100));
  }
  function lum(hex) {
    const c = hexRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  // Матрицы Machado (2009), полная выраженность
  const CVD = {
    protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
    deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
    tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039]
  };
  function simulate(c, w, h, kind) {
    const M = CVD[kind];
    if (!M) return;
    const im = c.getImageData(0, 0, w, h);
    const d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      d[i] = M[0] * r + M[1] * g + M[2] * b;
      d[i + 1] = M[3] * r + M[4] * g + M[5] * b;
      d[i + 2] = M[6] * r + M[7] * g + M[8] * b;
    }
    c.putImageData(im, 0, 0);
  }
  // CSS cubic-bezier(x1, y1, x2, y2): прогресс по доле времени
  function cubic(x1, y1, x2, y2) {
    const bx = (t) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
    const by = (t) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
    return (x) => {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (bx(m) < x) lo = m; else hi = m; }
      return by((lo + hi) / 2);
    };
  }
  const EASE = {
    linear: (t) => t,
    'ease-in': cubic(0.4, 0, 1, 1),
    'ease-out': cubic(0, 0, 0.2, 1),
    'ease-in-out': cubic(0.4, 0, 0.2, 1),
    spring: (t) => 1 - Math.exp(-6.5 * t) * Math.cos(11 * t)
  };
  const EASE_CSS = { linear: 'linear', 'ease-in': 'cubic-bezier(.4,0,1,1)', 'ease-out': 'cubic-bezier(0,0,.2,1)', 'ease-in-out': 'cubic-bezier(.4,0,.2,1)', spring: 'linear(…) / spring' };

  // ───────────── Рисование ─────────────
  const SANS = 'system-ui,"Segoe UI",Arial,sans-serif';
  const SERIF = 'Georgia,"Times New Roman",serif';
  function rr(c, x, y, w, h, r, fill, stroke, lw) {
    c.beginPath();
    rrPath(c, x, y, w, h, r);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
  }
  function dashed(c, x, y, w, h, col, lw, dash) {
    c.save();
    c.setLineDash(dash || [10, 8]);
    c.strokeStyle = col;
    c.lineWidth = lw || 2;
    c.strokeRect(x, y, w, h);
    c.restore();
  }
  function line(c, x1, y1, x2, y2, col, lw, dash) {
    c.save();
    if (dash) c.setLineDash(dash);
    c.strokeStyle = col;
    c.lineWidth = lw || 2;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.restore();
  }
  function checker(c, w, h, s) {
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { c.fillStyle = (Math.floor(x / s) + Math.floor(y / s)) % 2 ? '#9ca3af' : '#e5e7eb'; c.fillRect(x, y, s, s); }
  }
  function para(c, words, x, y, maxW, lh, font, col, track) {
    c.font = font;
    c.fillStyle = col;
    const sp = (track || 0);
    let ln = '';
    let yy = y;
    const out = [];
    words.split(' ').forEach((wd) => {
      const t = ln ? ln + ' ' + wd : wd;
      if (c.measureText(t).width + t.length * sp > maxW && ln) { out.push(ln); ln = wd; } else ln = t;
    });
    if (ln) out.push(ln);
    out.forEach((l) => { spaced(c, l, x, yy, sp); yy += lh; });
    return yy;
  }
  function spaced(c, s, x, y, sp) {
    if (!sp) { c.fillText(s, x, y); return c.measureText(s).width; }
    let cx = x;
    for (const ch of s) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + sp; }
    return cx - x;
  }
  function logoMark(c, x, y, s, col, ink) {
    c.fillStyle = col;
    c.beginPath(); c.arc(x, y, s / 2, 0, PI * 2); c.fill();
    c.fillStyle = ink;
    c.beginPath();
    c.moveTo(x - s * 0.22, y + s * 0.24); c.lineTo(x - s * 0.22, y - s * 0.24); c.lineTo(x + s * 0.12, y + s * 0.1);
    c.lineTo(x + s * 0.12, y - s * 0.24); c.lineTo(x + s * 0.24, y - s * 0.24); c.lineTo(x + s * 0.24, y + s * 0.24);
    c.lineTo(x + s * 0.12, y + s * 0.24); c.lineTo(x - s * 0.1, y - s * 0.02); c.lineTo(x - s * 0.1, y + s * 0.24); c.closePath();
    c.fill();
  }

  // ───────────── 1. Плакат из слоёв ─────────────
  const PW = 0.72;
  const PH = 1.0;
  const CW = 720;
  const CH = 1000;
  function mountPoster(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const px = -0.26;
      const py = y0 + 0.2 + PH / 2;
      const dark = std(T, 0x111827, 0.4, 0.45);

      const bdG = P.g('part_gd_board');
      bdG.add(mesh(T, new T.BoxGeometry(0.06, 0.2, 0.06), dark, px, y0 + 0.1, -0.06));
      bdG.add(mesh(T, new T.BoxGeometry(PW + 0.04, PH + 0.04, 0.02), dark, px, py, -0.045));
      P.def({ id: 'part_gd_board', name: 'Мольберт', cat: 'Стенд', spec: 'Формат A · 1 : 1,414', desc: 'Основа плаката. Слои макета лежат друг на друге — нажмите «Разобрать», чтобы развести их.', exp: [0, 0, -0.1] });

      const L = {};
      const mkLayer = (id, z, opaque) => {
        const g = P.g(id);
        const t = canvasTex(T, CW, CH);
        const mat = new T.MeshStandardMaterial({ map: t.tex, emissiveMap: t.tex, color: 0x6b6b6b, emissive: 0xffffff, emissiveIntensity: 0.72, roughness: 0.92, metalness: 0, transparent: !opaque, toneMapped: false });
        const m = new T.Mesh(new T.PlaneGeometry(PW, PH), mat);
        m.position.set(px, py, z);
        m.castShadow = false;
        g.add(m);
        L[id] = Object.assign(t, { m, mat });
        return t;
      };
      mkLayer('part_gd_bg', -0.032, true);
      mkLayer('part_gd_img', -0.026);
      mkLayer('part_gd_text', -0.02);
      mkLayer('part_gd_guides', -0.014);
      P.def({ id: 'part_gd_bg', name: 'Слой: фон', cat: 'Слои', spec: 'Нижний слой', desc: 'Фон — подложка макета: цвет, градиент или фотография.', exp: [0, 0, -0.08] });
      P.def({ id: 'part_gd_img', name: 'Слой: изображение и фигуры', cat: 'Слои', spec: 'Объекты макета', desc: 'Фотография, иллюстрация, фигуры, логотип. В Photoshop и Illustrator каждый объект держат на своём слое.', exp: [0, 0, 0.1] });
      P.def({ id: 'part_gd_text', name: 'Слой: текст', cat: 'Слои', spec: 'Живой текст', desc: 'Заголовок и текст. Пока текст не переведён в кривые, его можно править.', exp: [0, 0, 0.24] });
      P.def({ id: 'part_gd_guides', name: 'Направляющие', cat: 'Слои', spec: 'Не печатаются', desc: 'Сетка, трети, вылеты, охранное поле — вспомогательные линии. В итоговый файл они не попадают.', exp: [0, 0, 0.38] });

      // 3D-столбцы инфографики и шар для easing
      const barG = P.g('part_gd_bars');
      const bars = [];
      for (let i = 0; i < 5; i++) {
        const mat = std(T, 0x94a3b8, 0.1, 0.45, { emissive: 0x000000 });
        const b = new T.Mesh(new T.BoxGeometry(0.075, 1, 0.07), mat);
        b.castShadow = true;
        barG.add(b);
        bars.push({ b, mat, h: 0.01 });
      }
      P.def({ id: 'part_gd_bars', name: '3D-столбцы диаграммы', cat: 'Инфографика', spec: 'Высота = значение', desc: 'Столбцы выдвинуты из плаката. Честная ось начинается с нуля — тогда высоты столбцов пропорциональны числам.', exp: [0, 0, 0.2] });
      const ballG = P.g('part_gd_ball');
      const ballMat = std(T, 0xf97316, 0.2, 0.35, { emissive: 0x000000 });
      const ball = mesh(T, new T.SphereGeometry(0.045, 32, 20), ballMat, px, py, 0.08);
      ballG.add(ball);
      P.def({ id: 'part_gd_ball', name: 'Анимируемый объект', cat: 'Моушн', spec: 'Движение по easing-кривой', desc: 'Шар движется с тем же ускорением, что и точка на графике. Linear — робот, ease-out — естественное торможение.', exp: [0, 0, 0.2] });

      const scG = P.g('part_gd_screen');
      const scr = standPanel(T, scG, 0.6, 0.12, 0.6, 0.46, -0.55, y0);
      P.def({ id: 'part_gd_screen', name: 'Экран: параметры и проверка', cat: 'Проверка', spec: 'Как панель свойств', desc: 'Параметры макета и итог проверки: что сделано правильно и что исправить.', exp: [0.15, 0, 0.1] });
      P.register();

      const ctl = baseCtl(cfg.credit, null);
      const st = {
        mode: 'comp', t: 0,
        sx: 0.33, sy: 0.62, size: 0.3, guides: true,
        space: 'rgb', pantone: false,
        track: 0, lead: 1.45, kern: true, pair: 0,
        handle: 0.55, smoothPts: true, boolOp: 'none',
        clear: true, logoPx: 64, version: 'color', intrude: false,
        cols: 6, gutter: 5, margin: 15, baseline: false, master: true,
        nd: true, mask: false, adj: 0, heal: false,
        bleed: 3, dpi: 300, cmyk: true, outline: true, edgeText: false,
        safe: true, adapt: 'system',
        ratio: 1.25, hue: 239, theme: 'light',
        zero: true, focusBar: 4, story: true,
        ease: 'ease-out', dur: 600,
        uxStep: 0, uxFix: false,
        pairIdx: 0, fs: 18, sim: 'none', notOnlyColor: false
      };
      const calc = { ok: true, verdict: '', items: [] };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      let dirty = true;
      ctl.hooks.set = (o) => { Object.assign(st, o); dirty = true; };
      ctl.hooks.focus = (name) => {
        if (name === 'screen') { const p = scr.mesh.getWorldPosition(new T.Vector3()); return { c: [p.x, p.y, p.z], r: 0.36 }; }
        return { c: [px + 0.2, py + 0.03, 0.02], w: PW + 0.5, h: PH + 0.24 };
      };

      const C = (id) => L[id].c;
      const clearAll = () => Object.values(L).forEach((l) => {
        const c = l.c;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
        c.imageSmoothingEnabled = true;
        c.setLineDash([]);
        c.clearRect(0, 0, CW, CH);
      });

      // ── Режимы: каждый рисует свои слои и заполняет calc ──
      const MODES = {
        comp() {
          const b = C('part_gd_bg');
          const g = b.createLinearGradient(0, 0, 0, CH);
          g.addColorStop(0, '#fde68a'); g.addColorStop(0.62, '#fb923c'); g.addColorStop(0.63, '#0f766e'); g.addColorStop(1, '#134e4a');
          b.fillStyle = g; b.fillRect(0, 0, CW, CH);
          const im = C('part_gd_img');
          const x = st.sx * CW;
          const y = st.sy * CH;
          const r = st.size * CW * 0.5;
          im.fillStyle = '#fff7ed';
          im.beginPath(); im.arc(x, y, r, 0, PI * 2); im.fill();
          im.fillStyle = '#7c2d12';
          im.beginPath(); im.arc(x, y, r * 0.72, 0, PI * 2); im.fill();
          const tx = C('part_gd_text');
          tx.fillStyle = '#0f172a';
          tx.font = `900 92px ${SANS}`;
          tx.fillText('ЛЕТО', 56, 140);
          tx.font = `600 28px ${SANS}`;
          tx.fillText('фестиваль · 12–14 июля', 60, 186);
          // Оптический центр тяжести: круг (вес = площадь) и заголовок
          const wC = r * r * 3.2;
          const wT = 220 * 70 * 0.9;
          const gx = (x * wC + 180 * wT) / (wC + wT);
          const gy = (y * wC + 140 * wT) / (wC + wT);
          const pts = [[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 2 / 3]];
          const dmin = Math.min(...pts.map(([a, c]) => Math.hypot(st.sx - a, st.sy - c)));
          const onThird = dmin < 0.05;
          const centered = Math.abs(st.sx - 0.5) < 0.04 && Math.abs(st.sy - 0.5) < 0.04;
          const bal = Math.hypot(gx / CW - 0.5, gy / CH - 0.5);
          const gd = C('part_gd_guides');
          if (st.guides) {
            [1, 2].forEach((k) => { line(gd, CW * k / 3, 0, CW * k / 3, CH, 'rgba(255,255,255,.85)', 2, [12, 8]); line(gd, 0, CH * k / 3, CW, CH * k / 3, 'rgba(255,255,255,.85)', 2, [12, 8]); });
            pts.forEach(([a, c]) => { gd.fillStyle = Math.hypot(st.sx - a, st.sy - c) < 0.05 ? '#22c55e' : 'rgba(255,255,255,.9)'; gd.beginPath(); gd.arc(a * CW, c * CH, 10, 0, PI * 2); gd.fill(); });
            gd.strokeStyle = '#ef4444'; gd.lineWidth = 4;
            gd.beginPath(); gd.moveTo(gx - 16, gy); gd.lineTo(gx + 16, gy); gd.moveTo(gx, gy - 16); gd.lineTo(gx, gy + 16); gd.stroke();
          }
          calc.items = [
            ['Объект', onThird ? 'на точке силы' : (centered ? 'по центру — статично' : 'вне точек третей'), onThird ? OKC : WARNC],
            ['Центр тяжести', bal < 0.12 ? 'макет уравновешен' : 'перевес в сторону', bal < 0.12 ? OKC : WARNC],
            ['Размер объекта', `${Math.round(st.size * 100)} % ширины`, '#e2e8f0']
          ];
          calc.thirds = onThird; calc.balance = bal;
          calc.verdict = onThird && bal < 0.12 ? '✓ Динамичная и уравновешенная композиция' : (onThird ? 'Объект на трети — уравновесьте заголовком' : 'Передвиньте объект к точке пересечения третей');
          calc.ok = onThird;
        },
        color() {
          const b = C('part_gd_bg');
          b.fillStyle = '#ffffff'; b.fillRect(0, 0, CW, CH);
          const SW = [['#00e676', 'Неон'], ['#ff00c8', 'Фуксия'], ['#00b0ff', 'Небо'], ['#e11d48', 'Красный'], ['#facc15', 'Жёлтый'], ['#1e3a8a', 'Синий']];
          const im = C('part_gd_img');
          const tx = C('part_gd_text');
          const gd = C('part_gd_guides');
          let out = 0;
          tx.fillStyle = '#0f172a'; tx.font = `900 44px ${SANS}`;
          tx.fillText(st.space === 'rgb' ? 'RGB · экран' : (st.pantone ? 'CMYK + Pantone' : 'CMYK · печать'), 48, 84);
          SW.forEach(([hex, name], i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const x = 48 + col * 324;
            const y = 130 + row * 280;
            const cv = cmykPreview(hex);
            let fill = hex;
            if (st.space === 'cmyk') { fill = cv.hex; if (cv.out && st.pantone && i === 0) fill = '#00d26a'; }
            if (cv.out) out++;
            rr(im, x, y, 300, 180, 18, fill);
            tx.fillStyle = '#0f172a'; tx.font = `800 26px ${SANS}`; tx.fillText(name, x, y + 216);
            tx.font = `600 20px ui-monospace,Consolas,monospace`; tx.fillStyle = '#475569';
            const cm = cmykOf(hex);
            tx.fillText(st.space === 'rgb' ? `RGB ${hexRgb(hex).join(' ')}` : (st.pantone && i === 0 ? 'PANTONE 802 C' : `C${cm[0]} M${cm[1]} Y${cm[2]} K${cm[3]}`), x, y + 246);
            if (st.space === 'cmyk' && cv.out && !(st.pantone && i === 0)) {
              gd.fillStyle = '#f59e0b'; gd.beginPath(); gd.moveTo(x + 262, y + 14); gd.lineTo(x + 290, y + 62); gd.lineTo(x + 234, y + 62); gd.closePath(); gd.fill();
              gd.fillStyle = '#111'; gd.font = `900 34px ${SANS}`; gd.fillText('!', x + 256, y + 56);
            }
          });
          calc.out = out;
          calc.items = [
            ['Модель', st.space === 'rgb' ? 'RGB — свет экрана' : 'CMYK — краски', '#e2e8f0'],
            ['Вне охвата CMYK', `${out} из ${SW.length}`, out ? WARNC : OKC],
            ['Плашка Pantone', st.pantone ? 'да — фирменный неон' : 'нет', st.pantone ? OKC : '#94a3b8']
          ];
          calc.verdict = st.space === 'rgb' ? 'На экране всё ярко — в печати неон потускнеет' : (st.pantone ? '✓ Фирменный цвет печатается плашкой Pantone' : 'Яркие цвета вышли за охват CMYK и поблёкли');
          calc.ok = st.space === 'cmyk';
        },
        type() {
          const b = C('part_gd_bg');
          b.fillStyle = '#fafaf9'; b.fillRect(0, 0, CW, CH);
          const PAIRS = [
            { h: `900 150px ${SERIF}`, b: `400 31px ${SANS}`, name: 'Антиква + гротеск', ok: true },
            { h: `900 150px ${SANS}`, b: `400 31px ${SANS}`, name: 'Гротеск + гротеск', ok: true },
            { h: `400 140px "Comic Sans MS",cursive`, b: `italic 400 31px ${SERIF}`, name: 'Две «характерные»', ok: false }
          ];
          const pr = PAIRS[st.pair] || PAIRS[0];
          const tx = C('part_gd_text');
          const gd = C('part_gd_guides');
          tx.fillStyle = '#0f172a';
          tx.font = pr.h;
          // Кернинг: пара A-V сближается
          const fs = 150;
          const sp = st.track / 1000 * fs;
          const word = 'AVIA';
          let x = 50;
          const y = 250;
          for (let i = 0; i < word.length; i++) {
            const ch = word[i];
            tx.fillText(ch, x, y);
            let adv = tx.measureText(ch).width + sp;
            if (ch === 'A' && word[i + 1] === 'V' && st.kern) adv -= fs * 0.11;
            if (i === 0 && st.guides) {
              gd.fillStyle = st.kern ? 'rgba(34,197,94,.3)' : 'rgba(239,68,68,.3)';
              gd.fillRect(x + adv - 8, y - fs * 0.75, 16 + (st.kern ? 0 : fs * 0.11), fs * 0.8);
            }
            x += adv;
          }
          tx.font = `700 26px ${SANS}`; tx.fillStyle = '#64748b';
          tx.fillText(`трекинг ${st.track} · кернинг ${st.kern ? 'оптический' : 'выключен'}`, 54, 300);
          const fsB = 31;
          const lh = st.lead * fsB;
          const body = 'Хорошая типографика незаметна: глаз скользит по строкам, не спотыкаясь о тесные или слишком разреженные места. Интерлиньяж задают от кегля, обычно 120–150 процентов.';
          tx.font = pr.b;
          const yEnd = para(tx, body, 54, 400, 612, lh, pr.b, '#1e293b', 0);
          if (st.guides) {
            for (let yy = 400; yy < yEnd; yy += lh) line(gd, 50, yy + 0.5, 670, yy + 0.5, 'rgba(59,130,246,.45)', 1.5);
            line(gd, 50, y + 0.5, 670, y + 0.5, 'rgba(59,130,246,.6)', 2);
            line(gd, 50, y - fs * 0.7, 670, y - fs * 0.7, 'rgba(236,72,153,.5)', 1.5, [6, 6]);
          }
          tx.font = `800 28px ${SANS}`; tx.fillStyle = '#334155';
          tx.fillText('Пара шрифтов: ' + pr.name, 54, Math.max(yEnd + 50, 880));
          const leadOk = st.lead >= 1.2 && st.lead <= 1.6;
          const trackOk = st.track >= -10 && st.track <= 120;
          calc.items = [
            ['Интерлиньяж', `${Math.round(st.lead * 100)} % кегля`, leadOk ? OKC : BADC],
            ['Трекинг заголовка', `${st.track}`, trackOk ? OKC : WARNC],
            ['Кернинг A–V', st.kern ? 'исправлен' : 'дыра между буквами', st.kern ? OKC : BADC],
            ['Пара шрифтов', pr.name, pr.ok ? OKC : BADC]
          ];
          calc.ok = leadOk && trackOk && st.kern && pr.ok;
          calc.verdict = calc.ok ? '✓ Текст читается легко' : (!leadOk ? 'Строки слишком тесные или разъехались' : (!pr.ok ? 'Два «характерных» шрифта спорят друг с другом' : 'Поправьте кернинг и трекинг'));
        },
        bezier() {
          const b = C('part_gd_bg');
          b.fillStyle = '#ffffff'; b.fillRect(0, 0, CW, CH);
          b.strokeStyle = '#eef2f7'; b.lineWidth = 1;
          for (let i = 0; i <= CW; i += 40) { b.beginPath(); b.moveTo(i, 0); b.lineTo(i, CH); b.stroke(); }
          for (let i = 0; i <= CH; i += 40) { b.beginPath(); b.moveTo(0, i); b.lineTo(CW, i); b.stroke(); }
          const im = C('part_gd_img');
          const gd = C('part_gd_guides');
          // Капля из двух кривых Безье
          const cx = 360;
          const top = 110;
          const bot = 470;
          const hl = 40 + st.handle * 160;
          const P0 = [cx, top];
          const P3 = [cx, bot];
          const c1 = st.smoothPts ? [cx + hl, top + 140] : [cx + 40, top + 60];
          const c2 = [cx + 170, bot - hl * 0.4];
          const c3 = [cx + 170 - 340 * 0.0, bot + hl * 0.0];
          im.fillStyle = '#6366f1';
          im.beginPath();
          im.moveTo(...P0);
          im.bezierCurveTo(c1[0], c1[1], c2[0], bot + 10, P3[0] + 0, P3[1]);
          im.bezierCurveTo(cx - 170, bot + 10, 2 * cx - c1[0], c2[1] - 0 + (c1[1] - c2[1]) * 0, 2 * cx - c1[0], c1[1]);
          im.bezierCurveTo(2 * cx - c1[0], c1[1], cx - 0, top, P0[0], P0[1]);
          im.closePath();
          im.fill();
          void c3;
          if (st.guides) {
            const hnd = (a, h) => { line(gd, a[0], a[1], h[0], h[1], '#0ea5e9', 2); gd.fillStyle = '#0ea5e9'; gd.beginPath(); gd.arc(h[0], h[1], 8, 0, PI * 2); gd.fill(); };
            hnd(P0, c1); hnd(P3, c2); hnd(P3, [cx - 170, bot + 10]); hnd(P0, [2 * cx - c1[0], c1[1]]);
            [P0, P3].forEach((p) => { gd.fillStyle = '#fff'; gd.fillRect(p[0] - 9, p[1] - 9, 18, 18); gd.strokeStyle = '#0f172a'; gd.lineWidth = 3; gd.strokeRect(p[0] - 9, p[1] - 9, 18, 18); });
          }
          // Булевы операции: квадрат и круг
          const ox = 210;
          const oy = 690;
          const tmp = document.createElement('canvas');
          tmp.width = CW; tmp.height = 300;
          const t = tmp.getContext('2d');
          const sq = () => { t.fillStyle = '#f97316'; t.fillRect(ox - 120, 40, 200, 200); };
          const ci = () => { t.fillStyle = '#f97316'; t.beginPath(); t.arc(ox + 120, 140, 110, 0, PI * 2); t.fill(); };
          const op = st.boolOp;
          if (op === 'none') { sq(); t.fillStyle = 'rgba(14,165,233,.85)'; t.beginPath(); t.arc(ox + 120, 140, 110, 0, PI * 2); t.fill(); }
          else if (op === 'union') { sq(); ci(); }
          else if (op === 'minus') { sq(); t.globalCompositeOperation = 'destination-out'; ci(); }
          else if (op === 'intersect') { sq(); t.globalCompositeOperation = 'source-in'; ci(); }
          im.drawImage(tmp, 0, oy - 40);
          const tx = C('part_gd_text');
          tx.fillStyle = '#0f172a'; tx.font = `800 30px ${SANS}`;
          tx.fillText('Кривые Безье', 48, 70);
          tx.fillText({ none: 'Две фигуры', union: 'Объединение', minus: 'Вычитание', intersect: 'Пересечение' }[op], 48, oy - 40);
          calc.items = [
            ['Узлы', st.smoothPts ? 'гладкие' : 'угловые', st.smoothPts ? OKC : WARNC],
            ['Длина рычагов', `${Math.round(hl)} px`, hl > 60 && hl < 170 ? OKC : WARNC],
            ['Pathfinder', { none: '—', union: 'Unite', minus: 'Minus Front', intersect: 'Intersect' }[op], '#e2e8f0']
          ];
          calc.ok = st.smoothPts && hl > 60 && hl < 170;
          calc.verdict = calc.ok ? '✓ Плавный контур минимумом узлов' : (st.smoothPts ? 'Рычаги слишком короткие или длинные — форма ломается' : 'Угловой узел дал излом — сделайте его гладким');
        },
        logo() {
          const inv = st.version === 'inverse';
          const mono = st.version === 'mono';
          const b = C('part_gd_bg');
          b.fillStyle = inv ? '#1e1b4b' : '#ffffff'; b.fillRect(0, 0, CW, CH);
          const im = C('part_gd_img');
          const gd = C('part_gd_guides');
          const tx = C('part_gd_text');
          const S = 220;
          const cx = 360;
          const cy = 330;
          const col = mono ? '#111827' : (inv ? '#ffffff' : '#4f46e5');
          const ink = mono ? '#ffffff' : (inv ? '#1e1b4b' : '#ffffff');
          logoMark(im, cx, cy, S, col, ink);
          tx.fillStyle = inv ? '#ffffff' : '#111827';
          tx.font = `900 64px ${SANS}`;
          const nw = tx.measureText('NYVOR').width;
          tx.fillText('NYVOR', cx - nw / 2, cy + S / 2 + 82);
          const x = S * 0.48;
          const bx = cx - S / 2 - x;
          const by = cy - S / 2 - x;
          const bw = S + 2 * x;
          const bh = S + 82 + 2 * x;
          let viol = false;
          if (st.intrude) {
            im.fillStyle = '#f59e0b'; im.fillRect(cx + S / 2 + 20, cy - 60, 150, 120);
            im.fillStyle = '#111827'; im.font = `800 26px ${SANS}`; im.fillText('−50%', cx + S / 2 + 40, cy + 10);
            viol = true;
          }
          if (st.clear) {
            gd.fillStyle = viol ? 'rgba(239,68,68,.16)' : 'rgba(99,102,241,.12)';
            gd.fillRect(bx, by, bw, bh);
            dashed(gd, bx, by, bw, bh, viol ? '#ef4444' : '#6366f1', 3);
            gd.fillStyle = viol ? '#ef4444' : '#6366f1'; gd.font = `900 28px ${SANS}`;
            gd.fillText('x', bx + x / 2 - 8, cy); gd.fillText('x', cx - 8, by + x / 2 + 8);
            line(gd, cx - S * 0.22, by + x, cx - S * 0.22, by, '#6366f1', 2, [4, 4]);
          }
          // Мини-размеры
          const sizes = [st.logoPx, 32, 24, 16];
          let xx = 70;
          tx.font = `700 20px ${SANS}`;
          sizes.forEach((s, i) => {
            const sz = Math.max(8, s);
            logoMark(im, xx + sz / 2, 840, sz, col, ink);
            tx.fillStyle = s < 24 ? '#ef4444' : (inv ? '#c7d2fe' : '#475569');
            tx.fillText(`${s} px`, xx, 900);
            xx += Math.max(sz, 60) + 50 + (i === 0 ? 20 : 0);
          });
          tx.fillStyle = inv ? '#c7d2fe' : '#64748b'; tx.font = `700 20px ${SANS}`;
          tx.fillText('Минимальный размер', 70, 770);
          const small = st.logoPx < 24;
          calc.items = [
            ['Охранное поле', st.clear ? 'x = высота знака × 0,48' : 'не задано', st.clear ? OKC : WARNC],
            ['Чужие элементы', viol ? 'залезли в поле' : 'не мешают', viol ? BADC : OKC],
            ['Версия', { color: 'цветная', mono: 'монохром', inverse: 'инверсия' }[st.version], '#e2e8f0'],
            ['Размер', `${st.logoPx} px`, small ? BADC : OKC]
          ];
          calc.ok = st.clear && !viol && !small;
          calc.verdict = viol ? 'Плашка скидки нарушает охранное поле' : (small ? 'Меньше 24 px знак не читается' : '✓ Правила брендбука соблюдены');
        },
        grid() {
          const b = C('part_gd_bg');
          b.fillStyle = '#ffffff'; b.fillRect(0, 0, CW, CH);
          const mm = CW / 210;
          const m = st.margin * mm;
          const g = st.gutter * mm;
          const n = st.cols;
          const cw = (CW - 2 * m - g * (n - 1)) / n;
          const colX = (i) => m + i * (cw + g);
          const span = (a, k) => [colX(a), cw * k + g * (k - 1)];
          const im = C('part_gd_img');
          const tx = C('part_gd_text');
          const gd = C('part_gd_guides');
          const top = m + 40;
          // Модули: фото на всю ширину, две колонки текста, врезка
          const half = Math.max(1, Math.floor(n / 2));
          let [x, w] = span(0, n);
          im.fillStyle = '#0e7490'; im.fillRect(x, top + 90, w, 300);
          im.fillStyle = 'rgba(255,255,255,.85)'; im.font = `800 26px ${SANS}`; im.fillText('Фото · на всю ширину', x + 20, top + 140);
          tx.fillStyle = '#0f172a'; tx.font = `900 50px ${SERIF}`; tx.fillText('Город у реки', x, top + 60);
          const body = 'Модульная сетка делит полосу на колонки и ряды. Текст и картинки встают по колонкам, поэтому разные страницы журнала выглядят единой системой.';
          [[0, half], [half, n - half]].forEach(([a, k]) => {
            if (k <= 0) return;
            const [sx, sw] = span(a, k);
            para(tx, body, sx, top + 440, sw, 30, `400 21px ${SANS}`, '#1e293b');
          });
          if (n >= 3) { const [sx, sw] = span(n - Math.max(1, Math.floor(n / 3)), Math.max(1, Math.floor(n / 3))); im.fillStyle = '#fde68a'; im.fillRect(sx, top + 640, sw, 160); tx.fillStyle = '#92400e'; tx.font = `800 22px ${SANS}`; tx.fillText('Врезка', sx + 14, top + 680); }
          if (st.master) {
            tx.fillStyle = '#94a3b8'; tx.font = `700 18px ${SANS}`;
            tx.fillText('ЖУРНАЛ «ГОРОД» · №7', m, m - 4 + 16);
            tx.fillText('12', CW - m - 24, CH - m + 30 > CH - 8 ? CH - 14 : CH - m + 30);
            line(im, m, m + 22, CW - m, m + 22, '#cbd5e1', 2);
          }
          for (let i = 0; i < n; i++) { gd.fillStyle = 'rgba(236,72,153,.1)'; gd.fillRect(colX(i), 0, cw, CH); }
          dashed(gd, m, m, CW - 2 * m, CH - 2 * m, '#a855f7', 2, [8, 6]);
          if (st.baseline) for (let yy = top; yy < CH - m; yy += 30) line(gd, m, yy + 0.5, CW - m, yy + 0.5, 'rgba(14,165,233,.35)', 1);
          const cwMm = cw / mm;
          calc.items = [
            ['Колонок', String(n), n >= 4 && n <= 12 ? OKC : WARNC],
            ['Ширина колонки', cwMm.toFixed(1) + ' мм', cwMm > 12 ? OKC : BADC],
            ['Средник', st.gutter + ' мм', st.gutter >= 4 ? OKC : WARNC],
            ['Мастер-страница', st.master ? 'колонтитул и номер' : 'нет', st.master ? OKC : WARNC]
          ];
          calc.ok = cwMm > 12 && st.gutter >= 4 && st.master;
          calc.verdict = cwMm <= 12 ? 'Колонки слишком узкие для текста' : (st.gutter < 4 ? 'Колонки текста слипаются — увеличьте средник' : (st.master ? '✓ Сетка и мастер-шаблон готовы' : 'Колонтитул и номер страницы кладут на мастер-шаблон'));
        },
        retouch() {
          const b = C('part_gd_bg');
          const im = C('part_gd_img');
          const tx = C('part_gd_text');
          const gd = C('part_gd_guides');
          if (st.mask) checker(b, CW, CH, 48);
          else {
            const g = b.createLinearGradient(0, 0, 0, CH);
            g.addColorStop(0, '#a8a29e'); g.addColorStop(0.7, '#78716c'); g.addColorStop(0.71, '#57534e'); g.addColorStop(1, '#44403c');
            b.fillStyle = g; b.fillRect(0, 0, CW, CH);
            if (!st.heal) { b.fillStyle = 'rgba(30,27,24,.55)'; [[120, 180, 14], [560, 260, 10], [220, 820, 18], [610, 880, 12]].forEach(([x, y, r]) => { b.beginPath(); b.arc(x, y, r, 0, PI * 2); b.fill(); }); }
          }
          // Флакон
          const bottle = (c) => {
            c.fillStyle = '#0e7490'; rr(c, 260, 330, 200, 460, 40, '#0e7490');
            rr(c, 315, 250, 90, 90, 12, '#164e63');
            rr(c, 300, 470, 120, 170, 10, '#f0fdfa');
            c.fillStyle = '#0e7490'; c.font = `900 30px ${SANS}`; c.fillText('AQUA', 322, 560);
            const hg = c.createLinearGradient(260, 0, 460, 0);
            hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(0.2, 'rgba(255,255,255,.35)'); hg.addColorStop(0.3, 'rgba(255,255,255,0)');
            c.fillStyle = hg; c.fillRect(260, 340, 200, 440);
          };
          bottle(im);
          if (!st.heal) { im.fillStyle = 'rgba(15,23,42,.6)'; im.beginPath(); im.arc(420, 700, 9, 0, PI * 2); im.fill(); }
          // Корректирующий слой
          const a = st.adj / 100;
          if (a) {
            tx.fillStyle = a > 0 ? `rgba(255,255,255,${a * 0.35})` : `rgba(0,0,0,${-a * 0.35})`;
            tx.fillRect(0, 0, CW, CH);
          }
          if (st.mask) {
            gd.save(); gd.setLineDash([10, 8]); gd.lineDashOffset = -st.t * 30; gd.strokeStyle = '#111'; gd.lineWidth = 3;
            gd.beginPath(); rrPath(gd, 256, 246, 208, 548, 40); gd.stroke(); gd.restore();
          }
          gd.fillStyle = st.nd ? 'rgba(22,101,52,.9)' : 'rgba(153,27,27,.92)';
          rr(gd, 24, 24, 360, 54, 12, gd.fillStyle);
          gd.fillStyle = '#fff'; gd.font = `800 24px ${SANS}`;
          gd.fillText(st.nd ? 'Корректирующий слой + маска' : 'Правка прямо по пикселям', 40, 60);
          calc.items = [
            ['Способ', st.nd ? 'неразрушающий' : 'по пикселям', st.nd ? OKC : BADC],
            ['Яркость', `${st.adj > 0 ? '+' : ''}${st.adj}`, '#e2e8f0'],
            ['Пылинки', st.heal ? 'убраны (Spot Healing)' : 'есть', st.heal ? OKC : WARNC],
            ['Обтравка', st.mask ? 'маска слоя' : 'нет', st.mask ? OKC : '#94a3b8']
          ];
          calc.ok = st.nd && st.heal;
          calc.verdict = !st.nd ? 'Исходные пиксели потеряны — вернуться нельзя' : (st.heal ? '✓ Любую правку можно отключить или изменить' : 'Уберите пылинки восстанавливающей кистью');
        },
        prepress() {
          const b = C('part_gd_bg');
          const im = C('part_gd_img');
          const tx = C('part_gd_text');
          const gd = C('part_gd_guides');
          const bl = 26; // 3 мм вылета в пикселях холста
          const trim = { x: bl, y: bl, w: CW - 2 * bl, h: CH - 2 * bl };
          b.fillStyle = '#ffffff'; b.fillRect(0, 0, CW, CH);
          const fillArea = st.bleed >= 3 ? { x: 0, y: 0, w: CW, h: CH } : trim;
          const g = b.createLinearGradient(0, 0, CW, CH);
          const c1 = st.cmyk ? '#3949ab' : '#4f46e5';
          const c2 = st.cmyk ? '#d33d8f' : '#ff2d95';
          g.addColorStop(0, c1); g.addColorStop(1, c2);
          b.fillStyle = g; b.fillRect(fillArea.x, fillArea.y, fillArea.w, fillArea.h);
          // Фото с разрешением
          const res = clamp(Math.round(st.dpi / 300 * 60), 6, 60);
          const tmp = document.createElement('canvas');
          tmp.width = res; tmp.height = res;
          const t = tmp.getContext('2d');
          t.fillStyle = '#fde68a'; t.fillRect(0, 0, res, res);
          t.fillStyle = '#f97316'; t.beginPath(); t.arc(res * 0.5, res * 0.55, res * 0.32, 0, PI * 2); t.fill();
          t.fillStyle = '#7c2d12'; t.fillRect(0, res * 0.78, res, res * 0.22);
          im.imageSmoothingEnabled = st.dpi >= 300;
          im.drawImage(tmp, 120, 300, 480, 480);
          tx.fillStyle = '#ffffff'; tx.font = `900 72px ${SANS}`;
          tx.fillText('КОНЦЕРТ', st.edgeText ? bl + 4 : 80, 180);
          tx.font = `700 30px ${SANS}`; tx.fillText('20 августа · 19:00', 82, 230);
          // Метки
          const band = (col) => { gd.fillStyle = col; gd.fillRect(0, 0, CW, bl); gd.fillRect(0, CH - bl, CW, bl); gd.fillRect(0, 0, bl, CH); gd.fillRect(CW - bl, 0, bl, CH); };
          // Вылет: при 3 мм — полупрозрачная зона за линией реза (уйдёт в обрез), без вылетов — красная пустая кайма
          band(st.bleed < 3 ? 'rgba(239,68,68,.45)' : 'rgba(255,255,255,.28)');
          const safe = bl + 34;
          dashed(gd, trim.x, trim.y, trim.w, trim.h, '#ffffff', 10, [22, 12]);
          dashed(gd, trim.x, trim.y, trim.w, trim.h, '#ef4444', 6, [22, 12]);
          dashed(gd, safe, safe, CW - 2 * safe, CH - 2 * safe, '#ffffff', 7, [12, 10]);
          dashed(gd, safe, safe, CW - 2 * safe, CH - 2 * safe, '#22c55e', 4, [12, 10]);
          const tag = (t, x, y, col) => { gd.font = `900 24px ${SANS}`; const w = gd.measureText(t).width + 20; rr(gd, x, y - 24, w, 34, 8, col); gd.fillStyle = '#ffffff'; gd.fillText(t, x + 10, y); };
          tag('линия реза', trim.x + 12, CH - bl - 14, '#dc2626');
          tag('безопасная зона', safe + 10, CH - safe - 52, '#16a34a');
          tag(st.bleed < 3 ? 'нет вылетов!' : 'вылет 3 мм', CW - 210, bl - 2 + 26, st.bleed < 3 ? '#dc2626' : '#475569');
          const okB = st.bleed >= 3;
          const okD = st.dpi >= 300;
          calc.items = [
            ['Вылеты', st.bleed ? `${st.bleed} мм` : 'нет', okB ? OKC : BADC],
            ['Разрешение фото', `${st.dpi} dpi`, okD ? OKC : BADC],
            ['Цвет', st.cmyk ? 'CMYK' : 'RGB', st.cmyk ? OKC : BADC],
            ['Шрифты', st.outline ? 'в кривых / внедрены' : 'не внедрены', st.outline ? OKC : BADC],
            ['Текст у края', st.edgeText ? 'вне безопасной зоны' : 'внутри', st.edgeText ? BADC : OKC]
          ];
          calc.ok = okB && okD && st.cmyk && st.outline && !st.edgeText;
          calc.verdict = calc.ok ? '✓ Можно экспортировать в PDF/X-1a' : 'Типография вернёт файл: ' + (!okB ? 'нет вылетов' : (!okD ? 'фото мыльное' : (!st.cmyk ? 'файл в RGB' : (!st.outline ? 'шрифты не внедрены' : 'текст под нож'))));
        },
        smm() {
          const b = C('part_gd_bg');
          b.fillStyle = '#e2e8f0'; b.fillRect(0, 0, CW, CH);
          const im = C('part_gd_img');
          const tx = C('part_gd_text');
          const gd = C('part_gd_guides');
          const boards = [
            { name: '1080 × 1080 · пост', x: 40, y: 40, w: 300, h: 300 },
            { name: '1080 × 1920 · сторис', x: 400, y: 40, w: 280, h: 498 },
            { name: '1200 × 628 · ссылка', x: 40, y: 600, w: 640, h: 335 }
          ];
          const sys = st.adapt === 'system';
          boards.forEach((a, i) => {
            rr(im, a.x, a.y, a.w, a.h, 14, '#4f46e5');
            const g = im.createLinearGradient(a.x, a.y, a.x + a.w, a.y + a.h);
            g.addColorStop(0, '#4f46e5'); g.addColorStop(1, '#db2777');
            rr(im, a.x, a.y, a.w, a.h, 14, g);
            tx.fillStyle = '#334155'; tx.font = `800 18px ${SANS}`; tx.fillText(a.name, a.x, a.y - 10 < 20 ? a.y + a.h + 26 : a.y - 10);
            // Система: правила раскладки на каждый формат. Масштаб: квадратный макет растянут
            // на весь кадр (cover) и обрезан по краям.
            const draw = (c, t, fs, hx, hy, bx, by, bw, bh) => {
              t.fillStyle = '#ffffff'; t.font = `900 ${fs}px ${SANS}`;
              t.fillText('−30%', hx, hy);
              t.font = `700 ${Math.round(fs * 0.4)}px ${SANS}`;
              t.fillText('на всё до пятницы', hx, hy + fs * 0.6);
              rr(c, bx, by, bw, bh, 10, '#f97316');
              t.fillStyle = '#ffffff'; t.font = `800 ${Math.round(Math.max(14, bh * 0.5))}px ${SANS}`; t.fillText('Купить', bx + 14, by + bh * 0.68);
            };
            if (sys) {
              const fs = Math.round(Math.min(a.w, a.h) * 0.16);
              const hx = a.x + a.w * 0.08;
              const hy = i === 1 ? a.y + a.h * 0.42 : a.y + a.h * 0.38;
              const bh = Math.max(30, fs * 0.55);
              const by = i === 1 ? a.y + a.h * 0.6 : a.y + a.h * 0.72 - bh / 2;
              draw(im, tx, fs, hx, hy, hx, by, a.w * (i === 2 ? 0.32 : 0.6), bh);
            } else {
              const k = Math.max(a.w, a.h) / 300;
              const ox = a.x + (a.w - 300 * k) / 2;
              const oy = a.y + (a.h - 300 * k) / 2;
              [im, tx].forEach((c) => { c.save(); c.beginPath(); rrPath(c, a.x, a.y, a.w, a.h, 14); c.clip(); });
              draw(im, tx, Math.round(64 * k), ox + 24 * k, oy + 120 * k, ox + 24 * k, oy + 236 * k, 170 * k, 40 * k);
              [im, tx].forEach((c) => c.restore());
            }
            if (st.safe && i === 1) {
              const zone = (zy, zh, label) => {
                gd.save();
                gd.beginPath(); gd.rect(a.x, zy, a.w, zh); gd.clip();
                gd.fillStyle = 'rgba(15,23,42,.55)'; gd.fillRect(a.x, zy, a.w, zh);
                gd.strokeStyle = 'rgba(248,113,113,.9)'; gd.lineWidth = 4;
                for (let k = -zh; k < a.w; k += 18) { gd.beginPath(); gd.moveTo(a.x + k, zy + zh); gd.lineTo(a.x + k + zh, zy); gd.stroke(); }
                gd.restore();
                gd.fillStyle = '#ffffff'; gd.font = `900 17px ${SANS}`; gd.fillText(label, a.x + 10, zy + zh / 2 + 6);
              };
              zone(a.y, a.h * 0.13, 'интерфейс сторис');
              zone(a.y + a.h * 0.8, a.h * 0.2, 'поле ответа');
            }
          });
          // При растягивании кнопка сторис уходит под поле ответа, а в баннере обрезается
          const storyHit = !sys;
          calc.items = [
            ['Подход', sys ? 'ресайз-система' : 'простое растягивание', sys ? OKC : BADC],
            ['Сторис', storyHit ? 'кнопка под полем ответа' : 'всё в безопасной зоне', storyHit ? BADC : OKC],
            ['Баннер 1200 × 628', sys ? 'всё помещается' : 'кнопка и текст обрезаны', sys ? OKC : BADC]
          ];
          calc.ok = sys;
          calc.verdict = sys ? '✓ Один мастер-макет, разумная перекомпоновка' : 'Растянутый макет: края обрезаны, кнопка перекрыта';
        },
        tokens() {
          const dark = st.theme === 'dark';
          const P = hsl(st.hue, 0.75, 0.55);
          const PH2 = hsl(st.hue, 0.75, 0.45);
          const surf = dark ? '#0f172a' : '#ffffff';
          const ink = dark ? '#f1f5f9' : '#0f172a';
          const mut = dark ? '#94a3b8' : '#64748b';
          const b = C('part_gd_bg');
          b.fillStyle = surf; b.fillRect(0, 0, CW, CH);
          const im = C('part_gd_img');
          const tx = C('part_gd_text');
          const lab = (t, y) => { tx.fillStyle = mut; tx.font = `800 26px ${SANS}`; tx.fillText(t, 40, y); };
          lab('color tokens', 64);
          [['primary', P], ['hover', PH2], ['surface', surf], ['text', ink], ['muted', mut]].forEach(([n, c], i) => {
            rr(im, 40 + i * 130, 84, 116, 104, 14, c, dark ? '#334155' : '#cbd5e1', 3);
            tx.fillStyle = mut; tx.font = `700 20px ui-monospace,monospace`; tx.fillText(n, 44 + i * 130, 216);
          });
          lab(`type scale · ×${st.ratio.toFixed(3)}`, 282);
          const names = ['h1', 'h2', 'h3', 'body', 'small'];
          let y = 290;
          names.forEach((n, i) => {
            const size = Math.round(16 * Math.pow(st.ratio, 3 - i));
            const px = Math.min(size * 2.2, 130);
            tx.fillStyle = ink; tx.font = `${i < 3 ? 800 : 400} ${px}px ${SANS}`;
            y += px + 10;
            tx.fillText(`${n} · ${size}px`, 40, y);
          });
          lab('spacing · 4 8 16 24 32', y + 56);
          [4, 8, 16, 24, 32].forEach((sp, i) => { im.fillStyle = P; im.fillRect(40 + i * 96, y + 76, sp * 2.4, sp * 2.4); });
          // Компонент из токенов: карточка с двумя кнопками
          const cy = Math.max(y + 176, 700);
          rr(im, 40, cy, CW - 80, CH - cy - 40, 22, dark ? '#1e293b' : '#f8fafc', dark ? '#334155' : '#cbd5e1', 3);
          tx.fillStyle = ink; tx.font = `900 34px ${SANS}`; tx.fillText('Карточка курса', 72, cy + 56);
          tx.fillStyle = mut; tx.font = `500 22px ${SANS}`; tx.fillText('Цвет, шрифт и отступы — только из токенов', 72, cy + 92);
          const bh = Math.min(70, CH - cy - 160);
          if (bh > 36) {
            rr(im, 72, cy + 118, 250, bh, 14, P);
            tx.fillStyle = '#ffffff'; tx.font = `800 28px ${SANS}`; tx.fillText('Записаться', 108, cy + 118 + bh * 0.64);
            rr(im, 346, cy + 118, 220, bh, 14, 'rgba(0,0,0,0)', P, 4);
            tx.fillStyle = P; tx.fillText('Подробнее', 378, cy + 118 + bh * 0.64);
          }
          const cr = contrast('#ffffff', hslToHex(st.hue, 0.75, 0.55));
          calc.items = [
            ['Primary', hslToHex(st.hue, 0.75, 0.55), '#e2e8f0'],
            ['Белый текст на primary', cr.toFixed(1) + ' : 1', cr >= 4.5 ? OKC : (cr >= 3 ? WARNC : BADC)],
            ['Шкала', `×${st.ratio.toFixed(3)}`, st.ratio >= 1.125 && st.ratio <= 1.333 ? OKC : WARNC],
            ['Тема', dark ? 'тёмная' : 'светлая', '#e2e8f0']
          ];
          calc.ok = cr >= 4.5;
          calc.verdict = cr >= 4.5 ? '✓ Токены дают читаемую кнопку в обеих темах' : 'Белый текст на этом primary не проходит AA — затемните оттенок';
        },
        chart() {
          const b = C('part_gd_bg');
          b.fillStyle = '#ffffff'; b.fillRect(0, 0, CW, CH);
          const tx = C('part_gd_text');
          const gd = C('part_gd_guides');
          const V = [82, 85, 88, 91, 113];
          const M = ['янв', 'фев', 'мар', 'апр', 'май'];
          tx.fillStyle = '#0f172a'; tx.font = `900 44px ${SANS}`; tx.fillText('Заказы выросли', 48, 80);
          tx.fillStyle = st.story ? '#4f46e5' : '#0f172a'; tx.font = `900 120px ${SANS}`; tx.fillText('+24 %', 44, 210);
          tx.fillStyle = '#64748b'; tx.font = `600 24px ${SANS}`; tx.fillText('за май после запуска доставки', 50, 252);
          const base = st.zero ? 0 : 78;
          const top = 120;
          const y0p = 900;
          const y1p = 330;
          const sc = (v) => (v - base) / (top - base);
          line(gd, 70, y0p, 670, y0p, '#0f172a', 3);
          for (let k = 0; k <= 4; k++) {
            const v = base + (top - base) * k / 4;
            const yy = y0p - (y0p - y1p) * k / 4;
            line(gd, 70, yy, 670, yy, '#e2e8f0', 1.5);
            gd.fillStyle = '#94a3b8'; gd.font = `600 18px ${SANS}`; gd.fillText(String(Math.round(v)), 20, yy + 6);
          }
          M.forEach((m, i) => { tx.fillStyle = '#475569'; tx.font = `700 22px ${SANS}`; tx.fillText(m, 104 + i * 120, 940); });
          if (!st.zero) { gd.fillStyle = '#ef4444'; gd.font = `800 22px ${SANS}`; gd.fillText('ось начинается с 78!', 380, 320); }
          calc.vals = V.map((v) => clamp(sc(v), 0.02, 1.05));
          calc.y0p = y0p; calc.y1p = y1p;
          const ratio = sc(113) / sc(82);
          calc.items = [
            ['Ось Y', st.zero ? 'с нуля' : 'обрезана (с 78)', st.zero ? OKC : BADC],
            ['Май / январь на глаз', `в ${ratio.toFixed(1)} раза`, st.zero ? OKC : BADC],
            ['Акцент', st.story ? 'один столбец цветом' : 'все одинаковые', st.story ? OKC : WARNC]
          ];
          calc.ok = st.zero && st.story;
          calc.verdict = !st.zero ? 'Обрезанная ось преувеличивает рост — это манипуляция' : (st.story ? '✓ Честная ось и понятный акцент' : 'Выделите главный столбец, остальные приглушите');
        },
        motion() {
          const b = C('part_gd_bg');
          b.fillStyle = '#0f172a'; b.fillRect(0, 0, CW, CH);
          const gd = C('part_gd_guides');
          const tx = C('part_gd_text');
          tx.fillStyle = '#e2e8f0'; tx.font = `900 40px ${SANS}`; tx.fillText('Easing: ' + st.ease, 40, 70);
          tx.fillStyle = '#94a3b8'; tx.font = `600 22px ui-monospace,monospace`;
          tx.fillText(`transition: transform ${st.dur}ms`, 40, 112);
          tx.fillText(`  ${EASE_CSS[st.ease]};`, 40, 142);
          const gx = 70;
          const gy = 220;
          const gw = 580;
          const gh = 400;
          gd.strokeStyle = '#334155'; gd.lineWidth = 2; gd.strokeRect(gx, gy, gw, gh);
          tx.fillStyle = '#64748b'; tx.font = `700 20px ${SANS}`; tx.fillText('время →', gx + gw - 90, gy + gh + 28); tx.fillText('путь ↑', gx, gy - 12);
          const f = EASE[st.ease];
          gd.strokeStyle = '#f97316'; gd.lineWidth = 5; gd.beginPath();
          for (let i = 0; i <= 120; i++) { const t = i / 120; const v = f(t); const x = gx + t * gw; const y = gy + gh - v * gh * 0.85; if (i) gd.lineTo(x, y); else gd.moveTo(x, y); }
          gd.stroke();
          // Дорожка шара и «спейсинг»: положения через равные промежутки времени
          const ty = gy + gh + 60;
          gd.strokeStyle = '#334155'; gd.lineWidth = 6; gd.beginPath(); gd.moveTo(gx, ty); gd.lineTo(gx + gw, ty); gd.stroke();
          for (let i = 0; i <= 10; i++) {
            const v = f(i / 10);
            const x = gx + v * gw;
            gd.fillStyle = '#fb923c'; gd.beginPath(); gd.arc(x, ty, 11, 0, PI * 2); gd.fill();
            gd.strokeStyle = 'rgba(251,146,60,.35)'; gd.lineWidth = 2; gd.beginPath(); gd.moveTo(gx + (i / 10) * gw, gy + gh); gd.lineTo(x, ty - 8); gd.stroke();
          }
          tx.fillStyle = '#94a3b8'; tx.font = `700 22px ${SANS}`;
          tx.fillText('точки — положение шара через каждые 10 % времени', gx, ty + 52);
          tx.fillText('густо = медленно, редко = быстро', gx, ty + 84);
          const good = st.ease === 'ease-out' || st.ease === 'ease-in-out' || st.ease === 'spring';
          const durOk = st.dur >= 150 && st.dur <= 500;
          calc.items = [
            ['Кривая', st.ease, good ? OKC : WARNC],
            ['Длительность', st.dur + ' мс', durOk ? OKC : WARNC],
            ['Ощущение', { linear: 'механическое', 'ease-in': 'разгон — для ухода', 'ease-out': 'естественное торможение', 'ease-in-out': 'плавное перемещение', spring: 'упругое, живое' }[st.ease], '#e2e8f0']
          ];
          calc.ok = good && durOk;
          calc.verdict = !durOk ? (st.dur > 500 ? 'Дольше 500 мс интерфейс кажется медленным' : 'Меньше 150 мс движение не успеть заметить') : (good ? '✓ Появление элемента с торможением' : 'Linear и ease-in для появления выглядят неестественно');
          calc.graph = { gx, gy, gw, gh };
        },
        ux() {
          const b = C('part_gd_bg');
          b.fillStyle = '#f8fafc'; b.fillRect(0, 0, CW, CH);
          const im = C('part_gd_img');
          const tx = C('part_gd_text');
          const gd = C('part_gd_guides');
          const S = [['Главная', 100], ['Каталог', 64], ['Корзина', 33], ['Оплата', st.uxFix ? 26 : 14]];
          const pos = [[60, 90], [400, 90], [60, 560], [400, 560]];
          S.forEach(([name, pct], i) => {
            const [x, y] = pos[i];
            const cur = i === st.uxStep;
            rr(im, x, y, 260, 360, 34, '#0f172a');
            rr(im, x + 12, y + 14, 236, 332, 24, '#ffffff');
            tx.fillStyle = '#0f172a'; tx.font = `800 26px ${SANS}`; tx.fillText(name, x + 30, y + 60);
            // Каркас содержимого экрана (wireframe)
            const W1 = '#94a3b8';
            const W2 = '#cbd5e1';
            if (i === 0) {
              rr(im, x + 30, y + 80, 200, 110, 12, '#a5b4fc');
              im.fillStyle = '#6366f1'; im.beginPath(); im.moveTo(x + 60, y + 175); im.lineTo(x + 110, y + 115); im.lineTo(x + 150, y + 160); im.lineTo(x + 175, y + 135); im.lineTo(x + 215, y + 175); im.closePath(); im.fill();
              rr(im, x + 30, y + 204, 170, 16, 6, W1); rr(im, x + 30, y + 230, 130, 14, 6, W2);
            } else if (i === 1) {
              for (let k = 0; k < 4; k++) { const cx = x + 30 + (k % 2) * 104; const cy = y + 78 + Math.floor(k / 2) * 98; rr(im, cx, cy, 96, 62, 10, k === 1 ? '#a5b4fc' : W2); rr(im, cx, cy + 68, 70, 12, 5, W1); }
            } else if (i === 2) {
              for (let k = 0; k < 2; k++) { const cy = y + 82 + k * 70; rr(im, x + 30, cy, 56, 56, 10, W2); rr(im, x + 98, cy + 8, 120, 14, 6, W1); rr(im, x + 98, cy + 32, 70, 12, 6, W2); }
              tx.fillStyle = '#0f172a'; tx.font = `900 22px ${SANS}`; tx.fillText('Итого 12 400 ₸', x + 30, y + 250);
            } else if (st.uxFix) {
              rr(im, x + 30, y + 86, 200, 44, 10, '#0f172a'); tx.fillStyle = '#ffffff'; tx.font = `800 20px ${SANS}`; tx.fillText('Оплата по QR', x + 56, y + 115);
              rr(im, x + 30, y + 142, 200, 44, 10, '#ffffff', W1, 3); tx.fillStyle = '#0f172a'; tx.fillText('Карта ···· 4242', x + 50, y + 171);
              tx.fillStyle = '#16a34a'; tx.font = `800 20px ${SANS}`; tx.fillText('оплата в 1 шаг', x + 30, y + 266);
            } else {
              for (let k = 0; k < 11; k++) { const cx = x + 30 + (k % 2) * 104; const cy = y + 78 + Math.floor(k / 2) * 30; rr(im, cx, cy, 96, 22, 5, '#ffffff', W1, 2); }
              tx.fillStyle = '#b91c1c'; tx.font = `800 20px ${SANS}`; tx.fillText('форма из 11 полей', x + 30, y + 266);
            }
            rr(im, x + 30, y + 286, 200, 44, 12, '#4f46e5');
            tx.fillStyle = '#ffffff'; tx.font = `800 20px ${SANS}`; tx.fillText(i < 3 ? 'Дальше' : 'Оплатить', x + 80, y + 315);
            if (cur) {
              gd.strokeStyle = '#0ea5e9'; gd.lineWidth = 6; gd.beginPath(); rrPath(gd, x - 6, y - 6, 272, 372, 38); gd.stroke();
              gd.fillStyle = 'rgba(14,165,233,.25)'; gd.fillRect(x + 30, y + 286, 200, 44);
            }
            tx.fillStyle = pct < 20 ? '#dc2626' : '#0f172a'; tx.font = `900 30px ${SANS}`; tx.fillText(pct + ' %', x + 90, y + 400);
          });
          const arrow = (x1, y1, x2, y2) => { line(gd, x1, y1, x2, y2, '#6366f1', 5); const a = Math.atan2(y2 - y1, x2 - x1); gd.fillStyle = '#6366f1'; gd.beginPath(); gd.moveTo(x2, y2); gd.lineTo(x2 - 18 * Math.cos(a - 0.4), y2 - 18 * Math.sin(a - 0.4)); gd.lineTo(x2 - 18 * Math.cos(a + 0.4), y2 - 18 * Math.sin(a + 0.4)); gd.closePath(); gd.fill(); };
          arrow(322, 270, 396, 270); arrow(530, 452, 200, 554); arrow(322, 740, 396, 740);
          calc.items = [
            ['Шаг', `${st.uxStep + 1} из 4 · ${S[st.uxStep][0]}`, '#e2e8f0'],
            ['Дошли до оплаты', S[3][1] + ' %', st.uxFix ? OKC : BADC],
            ['Главная потеря', 'Корзина → Оплата', WARNC]
          ];
          calc.ok = st.uxFix;
          calc.verdict = st.uxFix ? '✓ Упрощённая оплата почти удвоила конверсию' : 'Больше всего людей теряем на длинной форме оплаты';
        },
        a11y() {
          const PAIRS = [['#9ca3af', '#ffffff', 'серый на белом'], ['#4b5563', '#ffffff', 'тёмно-серый на белом'], ['#ffffff', '#4f46e5', 'белый на индиго'], ['#ffffff', '#f97316', 'белый на оранжевом'], ['#16a34a', '#dc2626', 'зелёный на красном']];
          const [fg, bg, name] = PAIRS[st.pairIdx] || PAIRS[0];
          const b = C('part_gd_bg');
          b.fillStyle = '#ffffff'; b.fillRect(0, 0, CW, CH);
          const im = C('part_gd_img');
          const tx = C('part_gd_text');
          rr(im, 40, 60, 640, 300, 24, bg, '#e2e8f0', 2);
          tx.fillStyle = fg; tx.font = `800 ${Math.round(st.fs * 2.2)}px ${SANS}`; tx.fillText('Запись на курс', 72, 150);
          para(tx, 'Осталось 3 места. Нажмите кнопку, чтобы оставить заявку.', 72, 210, 580, st.fs * 1.9, `400 ${Math.round(st.fs * 1.5)}px ${SANS}`, fg);
          // Статусы только цветом или цветом + значком
          tx.fillStyle = '#0f172a'; tx.font = `800 26px ${SANS}`; tx.fillText('Статус заявок', 40, 440);
          [['#16a34a', 'Принята', '✓'], ['#dc2626', 'Отклонена', '✕'], ['#ca8a04', 'Ждёт', '…']].forEach(([c, n, ic], i) => {
            const y = 480 + i * 92;
            rr(im, 40, y, 640, 72, 14, '#f8fafc', '#e2e8f0', 2);
            im.fillStyle = c; im.beginPath(); im.arc(84, y + 36, 20, 0, PI * 2); im.fill();
            if (st.notOnlyColor) { tx.fillStyle = '#ffffff'; tx.font = `900 24px ${SANS}`; tx.fillText(ic, 76, y + 45); }
            tx.fillStyle = '#0f172a'; tx.font = `700 24px ${SANS}`; tx.fillText(st.notOnlyColor ? n : 'Заявка №' + (31 + i), 124, y + 45);
          });
          const cr = contrast(fg, bg);
          const large = st.fs * 2.2 >= 24 * 1.333;
          const need = 4.5;
          if (st.sim !== 'none') Object.values(L).forEach((l) => simulate(l.c, CW, CH, st.sim));
          calc.ratio = cr;
          calc.items = [
            ['Пара', name, '#e2e8f0'],
            ['Контраст текста', cr.toFixed(2) + ' : 1', cr >= need ? OKC : (cr >= 3 ? WARNC : BADC)],
            ['WCAG AA', cr >= need ? 'пройден' : (cr >= 3 && large ? 'только для крупного' : 'не пройден'), cr >= need ? OKC : BADC],
            ['Статусы', st.notOnlyColor ? 'цвет + значок + текст' : 'только цветом', st.notOnlyColor ? OKC : BADC]
          ];
          calc.ok = cr >= need && st.notOnlyColor;
          calc.verdict = cr < need ? `Нужно не меньше 4,5 : 1 — сейчас ${cr.toFixed(1)}` : (st.notOnlyColor ? '✓ Читается всеми, включая людей с дальтонизмом' : 'Статусы различаются только цветом — добавьте значок и текст');
          void large;
        }
      };
      function hslToHex(h, s, l) {
        const a = s * Math.min(l, 1 - l);
        const f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
        return rgbHex(f(0) * 255, f(8) * 255, f(4) * 255);
      }

      const redraw = () => {
        clearAll();
        calc.items = [];
        calc.vals = null;
        calc.graph = null;
        (MODES[st.mode] || MODES.comp)();
        if (!st.guides && st.mode !== 'logo' && st.mode !== 'prepress' && st.mode !== 'ux' && st.mode !== 'a11y') L.part_gd_guides.c.clearRect(0, 0, CW, CH);
        Object.values(L).forEach((l) => { l.tex.needsUpdate = true; });
      };
      const TITLES = { comp: 'Композиция', color: 'Цветовые модели', type: 'Типографика', bezier: 'Векторные контуры', logo: 'Логотип и брендбук', grid: 'Модульная сетка', retouch: 'Ретушь и маски', prepress: 'Допечатная проверка', smm: 'Ресайз-система SMM', tokens: 'Дизайн-токены', chart: 'Инфографика', motion: 'Моушн', ux: 'User Flow', a11y: 'Доступность WCAG' };
      let acc = 1;
      let lastMode = '';
      ctl.update = (dt) => {
        st.t += dt;
        if (dirty || (st.mode === 'retouch' && st.mask && Math.floor(st.t * 8) !== Math.floor((st.t - dt) * 8))) { dirty = false; redraw(); }
        // Столбцы
        const showBars = st.mode === 'chart';
        barG.visible = showBars;
        if (showBars && calc.vals) {
          const yb = py - PH / 2 + (CH - calc.y0p) / CH * PH;
          const full = (calc.y0p - calc.y1p) / CH * PH;
          bars.forEach((B, i) => {
            const goal = calc.vals[i] * full;
            B.h = lerp(B.h, goal, Math.min(1, dt * 4));
            B.b.scale.y = Math.max(0.001, B.h);
            B.b.position.set(px - PW / 2 + (104 + 20 + i * 120) / CW * PW, yb + B.h / 2, -0.005);
            const hot = st.story ? i === st.focusBar : true;
            B.mat.color.setHex(hot ? 0x4f46e5 : 0xcbd5e1);
          });
        }
        // Шар
        const showBall = st.mode === 'motion';
        ballG.visible = showBall;
        if (showBall && calc.graph) {
          const per = st.dur / 1000;
          const cyc = per + 0.6;
          const tt = (st.t % cyc) / per;
          const u = tt >= 1 ? 1 : EASE[st.ease](tt);
          const g = calc.graph;
          ball.position.set(px - PW / 2 + (g.gx + u * g.gw) / CW * PW, py + PH / 2 - (g.gy + g.gh + 60) / CH * PH, 0.03);
          ball.scale.setScalar(1);
        }
        if (lastMode !== st.mode) lastMode = st.mode;
        acc += dt;
        if (acc < 0.2) return;
        acc = 0;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        scrBg(c, w, h, TITLES[st.mode] || 'Макет', calc.ok ? 'норма' : 'проверить', !calc.ok);
        (calc.items || []).forEach(([k, v, col], i) => {
          text(c, k, 16, 76 + i * 36, '#94a3b8', '700 17px system-ui,sans-serif');
          text(c, String(v), 250, 76 + i * 36, col, '800 17px system-ui,sans-serif');
        });
        const vd = calc.verdict || '';
        const words = vd.split(' ');
        let l1 = '';
        let l2 = '';
        c.font = '800 17px system-ui,sans-serif';
        words.forEach((wd) => { if (!l2 && c.measureText(l1 + ' ' + wd).width < w - 30) l1 = l1 ? l1 + ' ' + wd : wd; else l2 = l2 ? l2 + ' ' + wd : wd; });
        text(c, l1, 16, h - (l2 ? 44 : 18), calc.ok ? OKC : WARNC, '800 17px system-ui,sans-serif');
        if (l2) text(c, l2, 16, h - 18, calc.ok ? OKC : WARNC, '800 17px system-ui,sans-serif');
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05);
      ctl.view = [[px + 0.4, py + 0.4, 2.6], [px + 0.25, py - 0.05, 0]];
      return ctl;
    });
  }

  // ───────────── 2. Упаковка: развёртка и складывание ─────────────
  const BW = 0.26;
  const BD = 0.13;
  const BH = 0.34;
  const GLUE = 0.035;
  const TONGUE = 0.04;
  const FINISH = { matte: [0.85, 0], gloss: [0.18, 0], foil: [0.25, 0.85], kraft: [0.95, 0] };
  function mountPack(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const kraft = std(T, 0xc9a27a, 0, 0.95);
      const TH = 0.003;
      const faces = [];
      // Панель: тонкая коробочка, внешняя сторона (+z) — канвас с рисунком
      const panel = (w, h, name, draw) => {
        const pxW = 512;
        const pxH = Math.max(32, Math.round(512 * h / w));
        const t = canvasTex(T, pxW, pxH);
        const mat = new T.MeshStandardMaterial({ map: t.tex, color: 0x9a9a9a, roughness: 0.85, metalness: 0, emissive: 0x000000, toneMapped: false });
        const m = new T.Mesh(new T.BoxGeometry(w, h, TH), [kraft, kraft, kraft, kraft, mat, kraft]);
        m.castShadow = true;
        faces.push({ t, mat, draw, w, h, name });
        return m;
      };
      // Узел-шарнир: группа в точке шарнира, панель смещена от неё
      const hinge = (parent, x, y, child, cx, cy, axis) => {
        const g = new T.Group();
        g.position.set(x, y, 0);
        g.userData.axis = axis;
        parent.add(g);
        child.position.set(cx, cy, 0);
        g.add(child);
        return g;
      };
      const boxG = P.g('part_gp_box');
      const spin = new T.Group();
      boxG.add(spin);
      const flatW = BW * 2 + BD * 2 + GLUE;
      const baseY = y0 + 0.06;
      // Передняя стенка закреплена; остальная развёртка цепочкой справа
      const front = panel(BW, BH, 'front', 'front');
      const frontG = new T.Group();
      spin.add(frontG);
      frontG.add(front);
      front.position.set(BW / 2, BH / 2, 0);
      const sideR = panel(BD, BH, 'side', 'sideR');
      const hR = hinge(frontG, BW, 0, sideR, BD / 2, BH / 2, 'y');
      const back = panel(BW, BH, 'back', 'back');
      const hB = hinge(hR, BD, 0, back, BW / 2, BH / 2, 'y');
      const sideL = panel(BD, BH, 'side', 'sideL');
      const hL = hinge(hB, BW, 0, sideL, BD / 2, BH / 2, 'y');
      const glue = panel(GLUE, BH * 0.96, 'glue', 'glue');
      const hG = hinge(hL, BD, 0, glue, GLUE / 2, BH / 2, 'y');
      // Крышка с язычком на задней стенке, пылевые клапаны на боковых, дно на передней
      const lid = panel(BW, BD, 'lid', 'lid');
      const hLid = hinge(hB, 0, BH, lid, BW / 2, BD / 2, 'x');
      const tongue = panel(BW * 0.96, TONGUE, 'tongue', 'tongue');
      const hTg = hinge(hLid, 0, BD, tongue, BW / 2, TONGUE / 2, 'x');
      const dustR = panel(BD * 0.92, BD * 0.8, 'dust', 'dust');
      const hDR = hinge(hR, 0, BH, dustR, BD / 2, BD * 0.4, 'x');
      const dustL = panel(BD * 0.92, BD * 0.8, 'dust', 'dust');
      const hDL = hinge(hL, 0, BH, dustL, BD / 2, BD * 0.4, 'x');
      const bottom = panel(BW, BD, 'bottom', 'bottom');
      const hBot = hinge(frontG, 0, 0, bottom, BW / 2, -BD / 2, 'x');
      const bDustR = panel(BD * 0.92, BD * 0.7, 'dust', 'dust');
      const hBDR = hinge(hR, 0, 0, bDustR, BD / 2, -BD * 0.35, 'x');
      const bDustL = panel(BD * 0.92, BD * 0.7, 'dust', 'dust');
      const hBDL = hinge(hL, 0, 0, bDustL, BD / 2, -BD * 0.35, 'x');
      P.def({ id: 'part_gp_box', name: 'Коробка с клапанами', cat: 'Упаковка', spec: `${Math.round(BW * 1000 / 4)} × ${Math.round(BD * 1000 / 4)} × ${Math.round(BH * 1000 / 4)} мм`, desc: 'Коробка с самозапирающейся крышкой: передняя и задняя стенки, боковины, клей-клапан, крышка с язычком и пылевые клапаны. Её вырубают из одного листа картона по штампу.', exp: [0, 0, 0.15] });

      // Линии штампа (видны на развёртке): рез — красный, биговка — синий пунктир
      const dieG = P.g('part_gp_die');
      const dieMatCut = new T.LineBasicMaterial({ color: 0xef4444, transparent: true });
      const dieMatFold = new T.LineDashedMaterial({ color: 0x2563eb, dashSize: 0.012, gapSize: 0.008, transparent: true });
      const bleedMat = new T.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.28, depthWrite: false });
      const dieRoot = new T.Group();
      dieG.add(dieRoot);
      const xs = [0, BW, BW + BD, 2 * BW + BD, 2 * BW + 2 * BD, flatW];
      const cut = [
        [0, 0], [0, -BD], [BW, -BD], [BW, 0], [BW + BD * 0.04, 0], [BW + BD * 0.04, -BD * 0.7], [BW + BD * 0.96, -BD * 0.7], [BW + BD * 0.96, 0],
        [2 * BW + BD + BD * 0.04, 0], [2 * BW + BD + BD * 0.04, -BD * 0.7], [2 * BW + BD + BD * 0.96, -BD * 0.7], [2 * BW + BD + BD * 0.96, 0],
        [xs[4], 0], [flatW, BH * 0.02], [flatW, BH * 0.98], [xs[4], BH],
        [2 * BW + BD + BD * 0.96, BH], [2 * BW + BD + BD * 0.96, BH + BD * 0.8], [2 * BW + BD + BD * 0.04, BH + BD * 0.8], [2 * BW + BD + BD * 0.04, BH],
        [2 * BW + BD, BH], [2 * BW + BD, BH + BD], [2 * BW + BD - BW * 0.02, BH + BD + TONGUE], [BW + BD + BW * 0.02, BH + BD + TONGUE], [BW + BD, BH + BD], [BW + BD, BH],
        [BW + BD * 0.96, BH], [BW + BD * 0.96, BH + BD * 0.8], [BW + BD * 0.04, BH + BD * 0.8], [BW + BD * 0.04, BH],
        [0, BH], [0, 0]
      ];
      const v3 = (p) => new T.Vector3(p[0], p[1], 0.004);
      dieRoot.add(new T.Line(new T.BufferGeometry().setFromPoints(cut.map(v3)), dieMatCut));
      const folds = [[[BW, 0], [BW, BH]], [[BW + BD, 0], [BW + BD, BH]], [[2 * BW + BD, 0], [2 * BW + BD, BH]], [[xs[4], 0], [xs[4], BH]], [[0, 0], [BW, 0]], [[BW + BD, BH], [2 * BW + BD, BH]], [[BW + BD, BH + BD], [2 * BW + BD, BH + BD]], [[BW, BH], [BW + BD, BH]], [[2 * BW + BD, BH], [xs[4], BH]], [[BW, 0], [BW + BD, 0]], [[2 * BW + BD, 0], [xs[4], 0]]];
      folds.forEach(([a, b]) => { const l = new T.Line(new T.BufferGeometry().setFromPoints([v3(a), v3(b)]), dieMatFold); l.computeLineDistances(); dieRoot.add(l); });
      // Вылеты: полоса вокруг контура
      const bleedShape = new T.Shape();
      const bl = 0.012;
      bleedShape.moveTo(-bl, -BD - bl); bleedShape.lineTo(BW + bl, -BD - bl); bleedShape.lineTo(BW + bl, -bl);
      bleedShape.lineTo(flatW + bl, -bl); bleedShape.lineTo(flatW + bl, BH + bl); bleedShape.lineTo(2 * BW + BD + bl, BH + bl);
      bleedShape.lineTo(2 * BW + BD + bl, BH + BD + TONGUE + bl); bleedShape.lineTo(BW + BD - bl, BH + BD + TONGUE + bl); bleedShape.lineTo(BW + BD - bl, BH + bl);
      bleedShape.lineTo(-bl, BH + bl); bleedShape.lineTo(-bl, -BD - bl);
      const bleed = new T.Mesh(new T.ShapeGeometry(bleedShape), bleedMat);
      bleed.position.z = -0.004;
      dieRoot.add(bleed);
      P.def({ id: 'part_gp_die', name: 'Штамп: рез, биговка, вылеты', cat: 'Допечатка', spec: 'Красный — рез · синий — биговка · розовый — вылеты', desc: 'Dieline — отдельный слой со спот-цветом, по нему делают вырубной нож. Фон тянут за линию реза на 3 мм, а важный текст держат дальше от биговки.', exp: [0, 0, 0.1] });

      const scG = P.g('part_gp_screen');
      const scr = standPanel(T, scG, 0.72, 0.1, 0.56, 0.42, -0.6, y0);
      P.def({ id: 'part_gp_screen', name: 'Экран: техкарта упаковки', cat: 'Проверка', spec: 'Размеры, материал, покрытие', desc: 'Техническое задание для типографии: размер, картон, покрытие и проверка развёртки.', exp: [0.15, 0, 0.1] });

      // Студийный свет
      const key = new T.SpotLight(0xffffff, 0, 6, 0.5, 0.6, 1.2);
      key.position.set(-1.3, 1.9, 1.1);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      root.add(key);
      root.add(key.target);
      P.register();

      const ctl = baseCtl(cfg.credit, null);
      const st = { fold: 0, spin: false, finish: 'matte', hue: 239, brand: 'nyvor', lines: true, light: 0, safe: true, t: 0, ang: 0 };
      const calc = { fold: 0 };
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      let dirty = true;
      ctl.hooks.set = (o) => { Object.assign(st, o); dirty = true; };
      ctl.hooks.focus = (name) => {
        if (name === 'screen') { const p = scr.mesh.getWorldPosition(new T.Vector3()); return { c: [p.x, p.y, p.z], r: 0.34 }; }
        const f = st.fold;
        const cx = lerp(ox + flatW / 2, ox + BW / 2, smooth(0, 0.4, f));
        const hh = lerp(BH + BD * 2 + TONGUE, BH, smooth(0.35, 0.95, f));
        const ww = lerp(flatW, BW + BD, smooth(0, 0.4, f));
        const cy = lerp(baseY + BD + 0.03 + (BH + TONGUE) / 2, baseY + BH / 2, smooth(0.5, 0.7, f));
        return { c: [cx, cy, lerp(0, -BD / 2, f)], w: ww + 0.2, h: hh + 0.22 };
      };
      const ox = -0.62;
      frontG.position.set(0, 0, 0);
      spin.position.set(ox, baseY + BD + 0.03, 0);

      const drawFace = (f) => {
        const c = f.t.c;
        const w = f.t.cv.width;
        const h = f.t.cv.height;
        const P1 = hsl(st.hue, 0.72, 0.5);
        const P2 = hsl((st.hue + 40) % 360, 0.75, 0.6);
        const bgc = st.finish === 'kraft' ? '#c9a27a' : P1;
        c.fillStyle = bgc; c.fillRect(0, 0, w, h);
        if (st.finish !== 'kraft') {
          const g = c.createLinearGradient(0, 0, w, h);
          g.addColorStop(0, P1); g.addColorStop(1, P2);
          c.fillStyle = g; c.fillRect(0, 0, w, h);
        }
        const ink = st.finish === 'kraft' ? '#1f2937' : '#ffffff';
        if (f.draw === 'front') {
          logoMark(c, w / 2, h * 0.3, w * 0.36, ink, st.finish === 'kraft' ? '#c9a27a' : P1);
          c.fillStyle = ink; c.font = `900 ${Math.round(w * 0.14)}px ${SANS}`;
          const n = 'NYVOR';
          c.fillText(n, (w - c.measureText(n).width) / 2, h * 0.58);
          c.font = `700 ${Math.round(w * 0.06)}px ${SANS}`;
          const s = 'чай · зелёный жасмин';
          c.fillText(s, (w - c.measureText(s).width) / 2, h * 0.66);
          c.font = `800 ${Math.round(w * 0.07)}px ${SANS}`;
          c.fillText('100 г', w * 0.08, h * 0.93);
        } else if (f.draw === 'sideR') {
          c.save(); c.translate(w * 0.62, h * 0.94); c.rotate(-PI / 2);
          c.fillStyle = ink; c.font = `900 ${Math.round(w * 0.3)}px ${SANS}`; c.fillText('NYVOR', 0, 0); c.restore();
        } else if (f.draw === 'sideL') {
          c.fillStyle = '#ffffff'; c.fillRect(w * 0.12, h * 0.66, w * 0.76, h * 0.2);
          c.fillStyle = '#111827';
          for (let i = 0; i < 28; i++) { const bw2 = (i * 7) % 3 === 0 ? 5 : 2; c.fillRect(w * 0.16 + i * w * 0.024, h * 0.68, bw2, h * 0.13); }
          c.fillStyle = ink; c.font = `700 ${Math.round(w * 0.09)}px ${SANS}`;
          ['Состав: зелёный', 'чай, жасмин.', 'Хранить в сухом', 'месте.'].forEach((s, i) => c.fillText(s, w * 0.1, h * 0.12 + i * w * 0.13));
        } else if (f.draw === 'back') {
          c.fillStyle = ink; c.font = `800 ${Math.round(w * 0.07)}px ${SANS}`;
          c.fillText('Как заваривать', w * 0.08, h * 0.12);
          c.font = `500 ${Math.round(w * 0.05)}px ${SANS}`;
          ['1 ч. л. на 200 мл', 'вода 80 °C', '3 минуты'].forEach((s, i) => c.fillText(s, w * 0.08, h * 0.2 + i * w * 0.08));
          logoMark(c, w * 0.82, h * 0.86, w * 0.16, ink, st.finish === 'kraft' ? '#c9a27a' : P1);
        } else if (f.draw === 'lid') {
          logoMark(c, w / 2, h / 2, Math.min(w, h) * 0.6, ink, st.finish === 'kraft' ? '#c9a27a' : P1);
        }
        f.t.tex.needsUpdate = true;
      };
      const tmpV = new T.Vector3();
      let acc = 1;
      ctl.update = (dt) => {
        st.t += dt;
        if (dirty) {
          dirty = false;
          faces.forEach(drawFace);
          const [ro, me] = FINISH[st.finish] || FINISH.matte;
          faces.forEach((f) => { f.mat.roughness = ro; f.mat.metalness = me; });
        }
        calc.fold = lerp(calc.fold, st.fold, Math.min(1, dt * 2.2));
        const f = calc.fold;
        const a = (lo, hi) => smooth(lo, hi, f) * PI / 2;
        hR.rotation.y = a(0, 0.4);
        hB.rotation.y = a(0.05, 0.42);
        hL.rotation.y = a(0.1, 0.45);
        hG.rotation.y = a(0.15, 0.48);
        hBDR.rotation.x = a(0.45, 0.58);
        hBDL.rotation.x = a(0.45, 0.58);
        hBot.rotation.x = a(0.55, 0.68);
        hDR.rotation.x = -a(0.65, 0.78);
        hDL.rotation.x = -a(0.65, 0.78);
        hLid.rotation.x = -a(0.76, 0.92);
        hTg.rotation.x = -a(0.86, 1);
        // Пылевые клапаны дна загибаются внутрь (вниз-внутрь)
        const lineK = clamp(1 - f * 12, 0, 1) * (st.lines ? 1 : 0);
        dieRoot.visible = lineK > 0.01;
        dieMatCut.opacity = lineK;
        dieMatFold.opacity = lineK;
        bleedMat.opacity = 0.28 * lineK;
        dieRoot.position.set(ox, baseY + BD + 0.03, 0);
        // Поднимаем собранную коробку на подставку
        spin.position.y = lerp(baseY + BD + 0.03, baseY, smooth(0.5, 0.7, f));
        if (st.spin) st.ang += dt * 0.6;
        else st.ang = lerp(st.ang, 0, Math.min(1, dt * 2));
        const pivX = ox + BW / 2;
        spin.rotation.y = st.ang * smooth(0.9, 1, f);
        // Вращение вокруг центра собранной коробки
        tmpV.set(BW / 2, 0, -BD / 2).applyAxisAngle(new T.Vector3(0, 1, 0), spin.rotation.y);
        spin.position.x = lerp(ox, pivX - tmpV.x, smooth(0.9, 1, f));
        spin.position.z = lerp(0, -BD / 2 - tmpV.z, smooth(0.9, 1, f));
        key.intensity = st.light * 0.9;
        key.target.position.set(ox + BW / 2, baseY + BH / 2, -BD / 2);
        acc += dt;
        if (acc < 0.2) return;
        acc = 0;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        const stage = f < 0.05 ? 'развёртка' : (f < 0.95 ? 'сборка…' : 'собрана');
        scrBg(c, w, h, 'Техкарта упаковки', stage, false);
        const rows = [
          ['Размер', '65 × 32 × 85 мм', '#e2e8f0'],
          ['Картон', st.finish === 'kraft' ? 'крафт 350 г/м²' : 'хром-эрзац 300 г/м²', '#e2e8f0'],
          ['Покрытие', { matte: 'матовый ламинат', gloss: 'глянцевый лак', foil: 'тиснение фольгой', kraft: 'без покрытия' }[st.finish], '#e2e8f0'],
          ['Штамп', st.lines ? 'рез + биговка + вылеты 3 мм' : 'скрыт', st.lines ? OKC : WARNC],
          ['Сборка', `${Math.round(f * 100)} %`, f > 0.95 ? OKC : '#e2e8f0']
        ];
        rows.forEach(([k, v, col], i) => {
          text(c, k, 16, 76 + i * 34, '#94a3b8', '700 17px system-ui,sans-serif');
          text(c, v, 190, 76 + i * 34, col, '800 17px system-ui,sans-serif');
        });
        text(c, f < 0.05 ? 'Проверьте: вылеты, рез, биговку, клей-клапан' : 'Грани собираются в объём — проверьте стыки рисунка', 16, h - 18, f < 0.05 ? WARNC : OKC, '800 16px system-ui,sans-serif');
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05);
      ctl.view = [[ox + 0.6, baseY + 0.6, 2.2], [ox + 0.55, baseY + 0.25, 0]];
      return ctl;
    });
  }

  // ───────────── 3. Студия PBR: материалы и свет ─────────────
  function mountPbr(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const sph = (id, name, color, metal, rough, x, desc) => {
        const g = P.g(id);
        const mat = std(T, color, metal, rough, { emissive: 0x000000 });
        const s = mesh(T, new T.SphereGeometry(0.16, 64, 40), mat, x, y0 + 0.16 + 0.04, 0);
        g.add(s);
        g.add(mesh(T, new T.CylinderGeometry(0.09, 0.11, 0.04, 32), std(T, 0x1f2937, 0.3, 0.6), x, y0 + 0.02, 0));
        P.def({ id, name, cat: 'Материал', spec: `metalness ${metal} · roughness ${rough}`, desc, exp: [0, 0.15, 0] });
        return mat;
      };
      const mMetal = sph('part_pb_metal', 'Металл', 0xd4d4d8, 1, 0.2, -0.5, 'Металл не имеет своего рассеянного цвета — он отражает окружение. Шероховатость размывает отражение: полированный хром против матового алюминия.');
      const mMain = sph('part_pb_main', 'Настраиваемый материал', 0x4f46e5, 0, 0.45, 0, 'Меняйте metalness и roughness ползунками. Почти все материалы в природе — либо металл (1), либо диэлектрик (0); промежуточные значения бывают у грязи и ржавчины.');
      const mMatte = sph('part_pb_matte', 'Матовый пластик', 0xf97316, 0, 0.9, 0.5, 'Диэлектрик с высокой шероховатостью: цвет даёт рассеянный свет, блика почти нет.');
      // Источники: маркеры-конусы
      const lights = {};
      const LG = P.g('part_pb_lights');
      const mk = (name, color, pos, int) => {
        const l = new T.DirectionalLight(color, int);
        l.position.set(...pos);
        l.target.position.set(0, y0 + 0.2, 0);
        root.add(l); root.add(l.target);
        const marker = new T.Mesh(new T.ConeGeometry(0.05, 0.12, 20), new T.MeshBasicMaterial({ color }));
        marker.position.set(pos[0] * 0.55, pos[1] * 0.55, pos[2] * 0.55);
        marker.lookAt(0, y0 + 0.2, 0);
        marker.rotateX(PI / 2);
        LG.add(marker);
        lights[name] = { l, marker, base: int };
      };
      mk('key', 0xfff1d6, [1.4, 1.6, 1.2], 1.3);
      mk('fill', 0xc7d2fe, [-1.5, 0.8, 1.0], 0.4);
      mk('rim', 0xffffff, [0.2, 1.2, -1.6], 1.1);
      P.def({ id: 'part_pb_lights', name: 'Свет: ключевой, заполняющий, контровой', cat: 'Освещение', spec: 'Схема «три точки»', desc: 'Ключевой (тёплый) задаёт форму, заполняющий смягчает тени, контровой отделяет предмет от фона светлой каймой.', exp: [0, 0.2, 0] });
      const scG = P.g('part_pb_screen');
      const scr = standPanel(T, scG, 0.95, -0.25, 0.5, 0.38, -0.75, y0);
      P.def({ id: 'part_pb_screen', name: 'Экран: параметры рендера', cat: 'Рендер', spec: 'PBR · HDRI', desc: 'Параметры материала и света, как в Blender или KeyShot.', exp: [0.15, 0, 0.1] });
      P.register();

      const ctl = baseCtl(cfg.credit, null);
      const st = { metal: 0, rough: 0.45, key: 1, fill: 1, rim: 1, env: true, t: 0 };
      const calc = {};
      ctl.hooks.state = st;
      ctl.hooks.calc = () => calc;
      ctl.hooks.set = (o) => { Object.assign(st, o); };
      ctl.hooks.focus = (name) => {
        if (name === 'screen') { const p = scr.mesh.getWorldPosition(new T.Vector3()); return { c: [p.x, p.y, p.z], r: 0.32 }; }
        return { c: [0, y0 + 0.22, 0], w: 1.4, h: 0.6 };
      };
      let envSaved = null;
      let acc = 1;
      ctl.update = (dt) => {
        st.t += dt;
        mMain.metalness = st.metal;
        mMain.roughness = st.rough;
        lights.key.l.intensity = lights.key.base * st.key;
        lights.fill.l.intensity = lights.fill.base * st.fill;
        lights.rim.l.intensity = lights.rim.base * st.rim;
        Object.values(lights).forEach((L2) => { L2.marker.visible = L2.l.intensity > 0.01; });
        if (api.scene) {
          if (!st.env && api.scene.environment) { envSaved = api.scene.environment; api.scene.environment = null; }
          if (st.env && !api.scene.environment && envSaved) { api.scene.environment = envSaved; envSaved = null; }
        }
        void mMetal; void mMatte;
        acc += dt;
        if (acc < 0.2) return;
        acc = 0;
        const c = scr.c;
        const w = scr.cv.width;
        const h = scr.cv.height;
        const ratio = st.fill > 0 ? (st.key * 1.3) / (st.fill * 0.4) : 99;
        scrBg(c, w, h, 'Рендер · PBR', st.env ? 'HDRI вкл' : 'HDRI выкл', !st.env);
        [
          ['metalness', st.metal.toFixed(2), st.metal > 0.1 && st.metal < 0.9 ? WARNC : OKC],
          ['roughness', st.rough.toFixed(2), '#e2e8f0'],
          ['ключ : заполнение', ratio > 20 ? 'без заполнения' : ratio.toFixed(1) + ' : 1', ratio >= 2 && ratio <= 8 ? OKC : WARNC],
          ['контровой', st.rim > 0.05 ? 'есть' : 'нет — силуэт сливается', st.rim > 0.05 ? OKC : WARNC]
        ].forEach(([k, v, col], i) => {
          text(c, k, 16, 76 + i * 36, '#94a3b8', '700 17px system-ui,sans-serif');
          text(c, v, 230, 76 + i * 36, col, '800 17px system-ui,sans-serif');
        });
        calc.ratio = ratio;
        text(c, st.metal > 0.1 && st.metal < 0.9 ? 'Полуметалл почти не встречается в жизни' : 'Материал физически правдоподобен', 16, h - 18, st.metal > 0.1 && st.metal < 0.9 ? WARNC : OKC, '800 16px system-ui,sans-serif');
        scr.tex.needsUpdate = true;
      };
      ctl.update(0.05);
      ctl.view = [[0.2, y0 + 0.7, 2.0], [0, y0 + 0.2, 0]];
      return ctl;
    });
  }

  const reg = window.AMKMechReal.register;
  reg('gd_poster', { custom: mountPoster, credit: 'Интерактивный стенд: макет из слоёв, направляющие и проверка' });
  reg('gd_pack', { custom: mountPack, credit: 'Интерактивный стенд: штамп коробки, сборка, покрытие и свет' });
  reg('gd_pbr', { custom: mountPbr, credit: 'Интерактивный стенд: PBR-материалы, свет «три точки» и HDRI' });
})();
