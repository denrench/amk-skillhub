/**
 * AMK SkillHub — процедурные стенды холодильщика (HVAC) для 3D-студии и уроков.
 *   cycle      — парокомпрессионный контур: компрессор, конденсатор, фильтр-осушитель, ЭРВ, испаритель,
 *                манометрический коллектор и живая диаграмма p–h (R600a, R134a, R404A, R410A);
 *   compressor — мотор-компрессор в разрезе: обмотки C/S/R, пусковое реле PTC, клицон, мультиметр;
 *                инверторный режим: BLDC U/V/W и плата с IPM;
 *   service    — пайка с азотом, опрессовка, вакуумирование, заправка по весам, эвакуация хладагента;
 *   nofrost    — испаритель No Frost: ТЭН оттайки, дефрост-термостат, термопредохранитель, таймер или контроллер;
 *   heatpump   — сплит-система / тепловой насос воздух-вода: 4-ходовой клапан, наружный блок, внутренний блок,
 *                гидромодуль с пластинчатым теплообменником и фанкойлом.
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

  // ───────────── Общие помощники ─────────────
  function mats(T) {
    return {
      copper: std(T, 0xc2703d, 0.95, 0.28),
      alu: std(T, 0xd5dbe1, 0.7, 0.35),
      brass: std(T, 0xc9a227, 0.9, 0.3),
      steel: std(T, 0xaab4bf, 0.85, 0.3),
      black: std(T, 0x111827, 0.1, 0.6),
      dark: std(T, 0x1f2937, 0.3, 0.5),
      white: std(T, 0xf1f5f9, 0.05, 0.4),
      grey: std(T, 0x64748b, 0.4, 0.5)
    };
  }
  function live(T, color, emissive, metal, rough, extra) {
    const m = new T.MeshStandardMaterial(Object.assign({ color, emissive, emissiveIntensity: 0, metalness: metal === undefined ? 0.2 : metal, roughness: rough === undefined ? 0.5 : rough }, extra || {}));
    m.userData.live = true;
    return m;
  }
  // Оребрённый теплообменник: пластины-рёбра + змеевик. orient 'x' — плоскость XY, 'z' — плоскость ZY
  function finCoil(T, parent, c, w, h, d, passes, tubeMat, finMat, orient, reverse, tubeR) {
    const P = (u, y, v) => (orient === 'z' ? [c[0] + v, c[1] + y, c[2] + u] : [c[0] + u, c[1] + y, c[2] + v]);
    const nf = Math.round(w / 0.02);
    const geo = orient === 'z' ? new T.BoxGeometry(d, h, 0.0025) : new T.BoxGeometry(0.0025, h, d);
    const fins = new T.InstancedMesh(geo, finMat, nf);
    const dm = new T.Object3D();
    for (let i = 0; i < nf; i++) {
      dm.position.set(...P(-w / 2 + (i + 0.5) * w / nf, 0, 0));
      dm.updateMatrix();
      fins.setMatrixAt(i, dm.matrix);
    }
    fins.instanceMatrix.needsUpdate = true;
    fins.castShadow = true;
    parent.add(fins);
    const pts = [];
    for (let i = 0; i < passes; i++) {
      const y = h / 2 - (i + 0.5) * h / passes;
      const a = -w / 2 - 0.025;
      const b = w / 2 + 0.025;
      if (i % 2 === 0) pts.push(P(a, y, 0), P(b, y, 0));
      else pts.push(P(b, y, 0), P(a, y, 0));
    }
    if (reverse) pts.reverse();
    const t = tube(T, pts, tubeR || 0.008, tubeMat);
    parent.add(t.mesh);
    return { fins, tube: t, first: pts[0], last: pts[pts.length - 1] };
  }
  // Осевой вентилятор; возвращает вращающуюся группу (крутить rotation.z)
  function fan(T, parent, pos, r, face, mat) {
    const g = new T.Group();
    g.position.set(...pos);
    if (face === 'x') g.rotation.y = PI / 2;
    if (face === 'y') g.rotation.x = -PI / 2;
    const rot = new T.Group();
    g.add(rot);
    const hub = mesh(T, new T.CylinderGeometry(r * 0.2, r * 0.2, r * 0.22, 20), mat);
    hub.rotation.x = PI / 2;
    rot.add(hub);
    for (let i = 0; i < 5; i++) {
      const piv = new T.Group();
      piv.rotation.z = (i / 5) * PI * 2;
      const b = mesh(T, new T.BoxGeometry(r * 0.34, r * 0.72, 0.006), mat, 0, r * 0.5, 0);
      b.rotation.y = 0.5;
      piv.add(b);
      rot.add(piv);
    }
    g.add(new T.Mesh(new T.TorusGeometry(r * 1.05, 0.009, 8, 40), std(T, 0x334155, 0.5, 0.4)));
    parent.add(g);
    return rot;
  }
  // Герметичный компрессор «бочка»: возвращает высоту верха
  function domeComp(T, parent, x, z, r, h, mat) {
    const y0 = BASE;
    parent.add(mesh(T, new T.BoxGeometry(r * 2.6, 0.014, r * 1.8), std(T, 0x374151, 0.6, 0.4), x, y0 + 0.007, z));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => parent.add(mesh(T, new T.CylinderGeometry(0.016, 0.02, 0.03, 12), std(T, 0x111827, 0, 0.9), x + a * r * 0.95, y0 + 0.029, z + b * r * 0.6)));
    parent.add(mesh(T, new T.CylinderGeometry(r, r, h, 40), mat, x, y0 + 0.045 + h / 2, z));
    const top = mesh(T, new T.SphereGeometry(r, 40, 14, 0, PI * 2, 0, PI / 2), mat, x, y0 + 0.045 + h, z);
    top.scale.y = 0.6;
    parent.add(top);
    const bot = mesh(T, new T.SphereGeometry(r, 40, 10, 0, PI * 2, PI / 2, PI / 2), mat, x, y0 + 0.045, z);
    bot.scale.y = 0.25;
    parent.add(bot);
    return y0 + 0.045 + h + r * 0.6;
  }
  // Круглая шкала манометра (canvas на круге)
  function dial(T, r, px) {
    const cv = document.createElement('canvas');
    cv.width = px;
    cv.height = px;
    const tex = new T.CanvasTexture(cv);
    const m = new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    return { mesh: m, c: cv.getContext('2d'), cv, tex };
  }
  function drawDial(d, o) {
    const c = d.c;
    const s = d.cv.width;
    const cx = s / 2;
    c.clearRect(0, 0, s, s);
    c.fillStyle = '#f8fafc';
    c.beginPath(); c.arc(cx, cx, cx - 2, 0, PI * 2); c.fill();
    c.lineWidth = s * 0.06; c.strokeStyle = o.ring;
    c.beginPath(); c.arc(cx, cx, cx - s * 0.03, 0, PI * 2); c.stroke();
    const a0 = PI * 0.75;
    const a1 = PI * 2.25;
    c.strokeStyle = '#0f172a'; c.lineWidth = 2; c.fillStyle = '#0f172a';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${Math.round(s * 0.075)}px system-ui,sans-serif`;
    for (let i = 0; i <= o.ticks; i++) {
      const a = a0 + (a1 - a0) * i / o.ticks;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * cx * 0.8, cx + Math.sin(a) * cx * 0.8);
      c.lineTo(cx + Math.cos(a) * cx * 0.69, cx + Math.sin(a) * cx * 0.69);
      c.stroke();
      const val = o.min + (o.max - o.min) * i / o.ticks;
      c.fillText(String(Math.round(val)), cx + Math.cos(a) * cx * 0.55, cx + Math.sin(a) * cx * 0.55);
    }
    c.font = `800 ${Math.round(s * 0.08)}px system-ui,sans-serif`;
    c.fillText(o.title, cx, cx * 1.36);
    if (o.sub) { c.font = `700 ${Math.round(s * 0.065)}px system-ui,sans-serif`; c.fillStyle = o.ring; c.fillText(o.sub, cx, cx * 1.58); }
    const f = clamp((o.v - o.min) / (o.max - o.min), 0, 1);
    const a = a0 + (a1 - a0) * f;
    c.strokeStyle = '#dc2626'; c.lineWidth = s * 0.024;
    c.beginPath(); c.moveTo(cx, cx); c.lineTo(cx + Math.cos(a) * cx * 0.76, cx + Math.sin(a) * cx * 0.76); c.stroke();
    c.fillStyle = '#0f172a';
    c.beginPath(); c.arc(cx, cx, s * 0.045, 0, PI * 2); c.fill();
    c.textAlign = 'start'; c.textBaseline = 'alphabetic';
    d.tex.needsUpdate = true;
  }
  // Манометр на корпусе: обод + шкала, смотрит по +Z
  function gaugeHead(T, parent, x, y, z, r, ringHex) {
    const bez = mesh(T, new T.CylinderGeometry(r * 1.08, r * 1.08, 0.03, 40), std(T, ringHex, 0.3, 0.4), x, y, z - 0.016);
    bez.rotation.x = PI / 2;
    parent.add(bez);
    const d = dial(T, r, 256);
    d.mesh.position.set(x, y, z + 0.0005);
    parent.add(d.mesh);
    return d;
  }
  // Экран на стойке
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
  // Линейный график на экране
  function plot(c, x0, y0, x1, y1, data, lo, hi, color, log) {
    if (data.length < 2) return;
    const f = (v) => (log ? Math.log10(Math.max(1, v)) : v);
    const a = f(lo);
    const b = f(hi);
    c.strokeStyle = color; c.lineWidth = 2.6; c.beginPath();
    data.forEach((v, i) => {
      const x = x0 + (x1 - x0) * i / Math.max(1, data.length - 1);
      const y = y1 - (clamp(f(v), a, b) - a) / (b - a) * (y1 - y0);
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    });
    c.stroke();
  }
  const tc = (T, hex) => new T.Color(hex);

  // ───────────── Хладагенты: давление насыщения (бар абс.) от −30 до +60 °C ─────────────
  const SAT = {
    R600a: [0.47, 0.73, 1.08, 1.57, 2.21, 3.02, 4.05, 5.31, 6.84, 8.67],
    R134a: [0.84, 1.33, 2.01, 2.93, 4.15, 5.72, 7.70, 10.17, 13.18, 16.82],
    R404A: [2.06, 3.06, 4.37, 6.06, 8.18, 10.8, 14.0, 17.9, 22.6, 28.2],
    R410A: [2.7, 4.0, 5.7, 8.0, 10.9, 14.4, 18.9, 24.2, 30.6, 38.2]
  };
  const REF = {
    R600a: { Te: -25, pc: 36.3, oil: 'минеральное', gwp: 3, safety: 'A3 · горючий', use: 'бытовые холодильники', lp: [-1, 4, 5], hp: [0, 12, 6] },
    R134a: { Te: -20, pc: 40.6, oil: 'POE (эфирное)', gwp: 1430, safety: 'A1 · негорючий', use: 'холодильники, авто', lp: [-1, 5, 6], hp: [0, 20, 5] },
    R404A: { Te: -10, pc: 37.3, oil: 'POE (эфирное)', gwp: 3922, safety: 'A1 · смесь', use: 'витрины, камеры', lp: [-1, 9, 5], hp: [0, 30, 6] },
    R410A: { Te: 5, pc: 49.0, oil: 'POE (эфирное)', gwp: 2088, safety: 'A1 · высокое давление', use: 'сплит-системы', lp: [-1, 14, 5], hp: [0, 50, 5] }
  };
  function pAbs(ref, t) {
    const a = SAT[ref] || SAT.R600a;
    const x = (t + 30) / 10;
    const i = clamp(Math.floor(x), 0, 8);
    const f = x - i;
    return Math.exp(Math.log(a[i]) * (1 - f) + Math.log(a[i + 1]) * f);
  }
  const gaugeP = (ref, t) => pAbs(ref, t) - 1.013;
  function cycleCalc(st) {
    const R = REF[st.ref] || REF.R600a;
    if (!st.on) {
      const p = gaugeP(st.ref, st.amb);
      return { Te: st.amb, Tc: st.amb, Pe: p, Pc: p, SH: 0, SC: 0, cop: 0, amps: 0, Tsuc: st.amb, Tliq: st.amb, Tdis: st.amb, R, on: false };
    }
    let Te = R.Te;
    let Tc = st.amb + 15;
    let SH = 6;
    let SC = 5;
    let amps = 1;
    if (st.fault === 'under') { Te -= 8; Tc -= 3; SH = 22; SC = 1; amps = 0.8; }
    if (st.fault === 'over') { Te += 3; Tc += 8; SH = 1.5; SC = 14; amps = 1.3; }
    if (st.fault === 'block') { Te -= 14; Tc -= 5; SH = 26; SC = 11; amps = 0.75; }
    if (st.fault === 'cond') { Tc += 16; Te += 3; SC = 3; amps = 1.45; }
    if (st.eev !== null && st.eev !== undefined) {
      SH = clamp(SH + (45 - st.eev) * 0.4, 0, 35);
      Te += (st.eev - 45) * 0.06;
    }
    const Pe = gaugeP(st.ref, Te);
    const Pc = gaugeP(st.ref, Tc);
    const Tdis = Tc + 22 + (Tc - Te) * 0.35 + SH * 0.6;
    const cop = clamp((Te + 273.15) / Math.max(5, Tc - Te) * 0.42 * (SH < 2 ? 0.8 : 1) * (SH > 15 ? 0.75 : 1), 0.5, 8);
    const base = st.ref === 'R410A' || st.ref === 'R404A' ? 5.2 : 0.9;
    return { Te, Tc, Pe, Pc, SH, SC, cop, amps: amps * base, Tsuc: Te + SH, Tliq: Tc - SC, Tdis, R, on: true };
  }
  function drawPh(c, w, h, st, k, u) {
    gridBg(c, w, h, 'Диаграмма p–h · ' + st.ref, k.on ? 'COP ' + k.cop.toFixed(1) : 'стоп', false);
    const x0 = 46;
    const x1 = w - 16;
    const y0 = 46;
    const y1 = h - 36;
    const lpMin = Math.log(0.3);
    const lpMax = Math.log(k.R.pc);
    const Y = (pa) => y1 - (Math.log(Math.max(0.3, pa)) - lpMin) / (lpMax - lpMin) * (y1 - y0);
    const half = (pa) => 0.3 * Math.sqrt(clamp(1 - (Math.log(pa) - lpMin) / (lpMax - lpMin), 0, 1));
    const X = (xn) => x0 + xn * (x1 - x0);
    c.strokeStyle = 'rgba(226,232,240,.7)'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath();
    for (let i = 0; i <= 40; i++) { const pa = Math.exp(lpMin + (lpMax - lpMin) * i / 40); if (i) c.lineTo(X(0.45 - half(pa)), Y(pa)); else c.moveTo(X(0.45 - half(pa)), Y(pa)); }
    for (let i = 40; i >= 0; i--) { const pa = Math.exp(lpMin + (lpMax - lpMin) * i / 40); c.lineTo(X(0.45 + half(pa)), Y(pa)); }
    c.stroke(); c.setLineDash([]);
    c.fillStyle = '#94a3b8'; c.font = '600 14px system-ui,sans-serif';
    c.fillText('жидкость', X(0.02), Y(k.R.pc * 0.35));
    c.fillText('смесь', X(0.4), y1 - 6);
    c.fillText('пар', X(0.88), Y(1.2));
    c.fillText('p', 8, y0 + 12);
    c.fillText('h →', x1 - 28, h - 12);
    if (!k.on) return;
    const pe = k.Pe + 1.013;
    const pc = k.Pc + 1.013;
    const p1 = [0.45 + half(pe) + k.SH * 0.005, pe];
    const p3 = [0.45 - half(pc) - k.SC * 0.004, pc];
    const p2 = [Math.min(0.98, p1[0] + 0.1 + (k.Tc - k.Te) * 0.0016), pc];
    const p4 = [p3[0], pe];
    const pts = [p1, p2, p3, p4];
    const cols = ['#ef4444', '#f97316', '#facc15', '#38bdf8'];
    c.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 4];
      c.strokeStyle = cols[i];
      c.beginPath(); c.moveTo(X(a[0]), Y(a[1])); c.lineTo(X(b[0]), Y(b[1])); c.stroke();
    }
    c.font = '800 15px system-ui,sans-serif'; c.fillStyle = '#f8fafc';
    pts.forEach((p, i) => c.fillText(String(i + 1), X(p[0]) + 6, Y(p[1]) - 7));
    const seg = Math.floor(u * 4) % 4;
    const f = u * 4 - Math.floor(u * 4);
    const a = pts[seg];
    const b = pts[(seg + 1) % 4];
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(X(a[0] + (b[0] - a[0]) * f), Y(a[1]) + (Y(b[1]) - Y(a[1])) * f, 6, 0, PI * 2); c.fill();
    c.fillStyle = '#cbd5e1'; c.font = '700 14px system-ui,sans-serif';
    c.fillText(`Pк ${k.Pc.toFixed(1)} бар · ${Math.round(k.Tc)} °C`, X(0.3), Math.max(y0 + 16, Y(pc) - 12));
    c.fillText(`Pо ${k.Pe.toFixed(2)} бар · ${Math.round(k.Te)} °C`, X(0.3), Math.min(h - 6, Y(pe) + 20));
  }

  // ───────────── 1. Холодильный цикл ─────────────
  function mountCycle(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const M = mats(T);
      const copC = tc(T, 0xc2703d);
      const aluC = tc(T, 0xd5dbe1);
      const whiteC = tc(T, 0xf8fafc);

      // Компрессор
      const compG = P.g('part_cy_comp');
      const compMat = live(T, 0x16181d, 0xff3b1f, 0.55, 0.45);
      const cx = -0.55;
      const cz = -0.25;
      const top = domeComp(T, compG, cx, cz, 0.13, 0.2, compMat);
      compG.add(mesh(T, new T.CylinderGeometry(0.012, 0.012, 0.05, 10), M.copper, cx, top + 0.02, cz));
      const sucStub = mesh(T, new T.CylinderGeometry(0.013, 0.013, 0.05, 10), M.copper, cx - 0.15, y0 + 0.16, cz);
      sucStub.rotation.z = PI / 2;
      compG.add(sucStub);
      compG.add(decal(T, 0.15, 0.06, 256, (c, w, h) => {
        c.fillStyle = '#16181d'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#e2e8f0'; c.font = '800 32px system-ui'; c.fillText('COMPRESSOR', 12, 46);
        c.font = '600 22px system-ui'; c.fillText('220 В · 50 Гц · LBP', 12, 86);
      }, cx, y0 + 0.16, cz + 0.131));
      P.def({ id: 'part_cy_comp', name: 'Герметичный компрессор', cat: 'Контур · сжатие', spec: 'Всасывает пар низкого давления, нагнетает горячий пар высокого давления', desc: 'Сердце контура: насос для пара. На входе (всасывание) — холодный пар после испарителя, на выходе (нагнетание) — горячий пар 70–100 °C. Жидкость компрессор сжимать не может: при попадании жидкости — гидроудар и поломка клапанов.', exp: [-0.25, 0.1, -0.1] });

      // Конденсатор с вентилятором
      const condG = P.g('part_cy_cond');
      const condMat = live(T, 0xc2703d, 0xff4d00, 0.95, 0.28);
      const cond = finCoil(T, condG, [0.45, y0 + 0.36, -0.45], 0.6, 0.45, 0.06, 7, condMat, M.alu, 'x', false, 0.008);
      [0.09, 0.81].forEach((x) => condG.add(mesh(T, new T.BoxGeometry(0.02, 0.6, 0.08), M.dark, x, y0 + 0.3, -0.45)));
      const condFan = fan(T, condG, [0.45, y0 + 0.36, -0.58], 0.17, 'z', M.dark);
      P.def({ id: 'part_cy_cond', name: 'Конденсатор с вентилятором', cat: 'Контур · сброс тепла', spec: 'Tконд ≈ Tвоздуха + 10…15 °C', desc: 'Горячий пар отдаёт тепло воздуху и превращается в жидкость. Грязные рёбра или стоящий вентилятор — давление и температура конденсации растут, компрессор перегревается, холод пропадает.', exp: [0.15, 0.1, -0.25] });

      // Фильтр-осушитель
      const drG = P.g('part_cy_drier');
      const drMat = live(T, 0xc2703d, 0xffffff, 0.9, 0.3);
      const dr = mesh(T, new T.CylinderGeometry(0.022, 0.022, 0.16, 20), drMat, 0.86, y0 + 0.16, -0.12);
      dr.rotation.x = PI / 2;
      drG.add(dr);
      [-0.21, -0.03].forEach((z) => { const e = mesh(T, new T.CylinderGeometry(0.009, 0.022, 0.025, 16), drMat, 0.86, y0 + 0.16, z); e.rotation.x = z < -0.1 ? -PI / 2 : PI / 2; drG.add(e); });
      P.def({ id: 'part_cy_drier', name: 'Фильтр-осушитель', cat: 'Контур · жидкость', spec: 'Цеолит 3А/4А · меняется при каждом вскрытии контура', desc: 'Поглощает влагу и задерживает грязь. Засор: после фильтра давление падает, и он холодный или покрыт инеем — верный признак.', exp: [0.25, 0.05, 0] });

      // ЭРВ (дросселирование)
      const exG = P.g('part_cy_eev');
      exG.add(mesh(T, new T.BoxGeometry(0.07, 0.06, 0.06), M.brass, 0.7, y0 + 0.16, 0.27));
      exG.add(mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.07, 22), M.black, 0.7, y0 + 0.225, 0.27));
      exG.add(decal(T, 0.06, 0.03, 128, (c, w, h) => { c.fillStyle = '#111827'; c.fillRect(0, 0, w, h); c.fillStyle = '#facc15'; c.font = '900 40px system-ui'; c.fillText('EEV', 22, 48); }, 0.7, y0 + 0.235, 0.301));
      P.def({ id: 'part_cy_eev', name: 'Дросселирующее устройство (ЭРВ)', cat: 'Контур · дросселирование', spec: 'В бытовых — капиллярная трубка, в торговых — ТРВ или ЭРВ', desc: 'Узкое место, после которого давление резко падает. Жидкость вскипает и охлаждается до температуры кипения. ЭРВ с шаговым двигателем дозирует хладагент так, чтобы перегрев на выходе испарителя был 5–7 K.', exp: [0.2, 0.15, 0.2] });

      // Испаритель с вентилятором
      const evG = P.g('part_cy_evap');
      const evTube = live(T, 0xc2703d, 0x000000, 0.9, 0.3);
      const evFin = std(T, 0xd5dbe1, 0.7, 0.35);
      const ev = finCoil(T, evG, [-0.15, y0 + 0.31, 0.3], 0.55, 0.35, 0.06, 5, evTube, evFin, 'x', true, 0.008);
      [-0.47, 0.17].forEach((x) => evG.add(mesh(T, new T.BoxGeometry(0.02, 0.45, 0.08), M.dark, x, y0 + 0.225, 0.3)));
      const evFan = fan(T, evG, [-0.15, y0 + 0.31, 0.19], 0.13, 'z', M.dark);
      P.def({ id: 'part_cy_evap', name: 'Испаритель с вентилятором', cat: 'Контур · кипение', spec: 'Хладагент кипит при Tо ниже температуры камеры на 7–10 °C', desc: 'Здесь хладагент кипит и забирает тепло из камеры. Иней на рёбрах — норма для морозильника; «шуба» на всём испарителе — нужна оттайка. Слабый иней только на первых витках — недозаправка.', exp: [-0.1, 0.1, 0.3] });

      // Трубопроводы
      const pipeG = P.g('part_cy_pipes');
      const sucMat = live(T, 0xc2703d, 0x000000, 0.9, 0.3);
      const dis = tube(T, [[cx, top + 0.04, cz], [cx, top + 0.15, cz - 0.05], [-0.1, y0 + 0.62, -0.42], cond.first], 0.009, M.copper);
      const liq1 = tube(T, [cond.last, [0.83, y0 + 0.15, -0.42], [0.86, y0 + 0.16, -0.25]], 0.007, M.copper);
      const liq2 = tube(T, [[0.86, y0 + 0.16, 0.0], [0.84, y0 + 0.16, 0.18], [0.735, y0 + 0.16, 0.27]], 0.007, M.copper);
      const exl = tube(T, [[0.665, y0 + 0.16, 0.27], [0.4, y0 + 0.16, 0.3], ev.first], 0.008, M.copper);
      const suc = tube(T, [ev.last, [-0.6, y0 + 0.43, 0.24], [-0.76, y0 + 0.3, 0.05], [-0.76, y0 + 0.17, -0.2], [-0.705, y0 + 0.16, -0.25]], 0.01, sucMat);
      [dis, liq1, liq2, exl, suc].forEach((p) => pipeG.add(p.mesh));
      pipeG.add(mesh(T, new T.CylinderGeometry(0.012, 0.012, 0.04, 10), M.brass, -0.79, y0 + 0.24, -0.08).rotateZ(PI / 2));
      pipeG.add(mesh(T, new T.CylinderGeometry(0.012, 0.012, 0.04, 10), M.brass, cx, top + 0.12, cz - 0.07).rotateX(PI / 2));
      P.def({ id: 'part_cy_pipes', name: 'Трубопроводы и сервисные порты', cat: 'Контур', spec: 'Нагнетание · жидкостная линия · всасывание', desc: 'Красные точки — горячий пар, оранжевые — конденсация, жёлтые — жидкость, голубые — кипящая смесь и холодный пар. Всасывающая труба холодная, нагнетательная обжигает руку.', exp: [0, 0.05, 0] });

      // Манометрический коллектор и термощупы
      const manG = P.g('part_cy_manifold');
      const mx = -0.82;
      const mz = 0.5;
      manG.add(mesh(T, new T.CylinderGeometry(0.06, 0.07, 0.015, 24), M.dark, mx, y0 + 0.008, mz));
      manG.add(mesh(T, new T.BoxGeometry(0.025, 0.26, 0.025), M.steel, mx, y0 + 0.14, mz - 0.03));
      manG.add(mesh(T, new T.BoxGeometry(0.28, 0.05, 0.05), M.alu, mx, y0 + 0.29, mz));
      const lp = gaugeHead(T, manG, mx - 0.075, y0 + 0.4, mz, 0.068, 0x2563eb);
      const hp = gaugeHead(T, manG, mx + 0.075, y0 + 0.4, mz, 0.068, 0xdc2626);
      const hoseB = tube(T, [[mx - 0.06, y0 + 0.27, mz], [mx - 0.05, y0 + 0.1, mz - 0.08], [-0.82, y0 + 0.1, 0.1], [-0.81, y0 + 0.24, -0.08]], 0.007, std(T, 0x2563eb, 0.1, 0.6));
      const hoseR = tube(T, [[mx + 0.06, y0 + 0.27, mz], [mx + 0.12, y0 + 0.12, 0.4], [-0.35, y0 + 0.1, 0.0], [-0.35, y0 + 0.3, -0.15], [cx, top + 0.12, cz - 0.09]], 0.007, std(T, 0xdc2626, 0.1, 0.6));
      manG.add(hoseB.mesh, hoseR.mesh);
      P.def({ id: 'part_cy_manifold', name: 'Манометрический коллектор', cat: 'Диагностика', spec: 'Синий — низкое давление (LP), красный — высокое (HP)', desc: 'На шкале кроме давления нанесена температура насыщения для каждого хладагента. Давление кипения сразу даёт температуру кипения Tо, давление конденсации — Tк.', exp: [-0.15, 0.1, 0.15] });
      const prG = P.g('part_cy_probes');
      prG.add(mesh(T, new T.BoxGeometry(0.03, 0.04, 0.035), std(T, 0x0ea5e9, 0.1, 0.5), -0.76, y0 + 0.2, -0.14));
      prG.add(mesh(T, new T.BoxGeometry(0.035, 0.04, 0.03), std(T, 0xf97316, 0.1, 0.5), 0.85, y0 + 0.16, 0.1));
      P.def({ id: 'part_cy_probes', name: 'Термощупы-прищепки', cat: 'Диагностика', spec: 'Голубой — на всасывании, оранжевый — на жидкостной линии', desc: 'Перегрев = Tвсасывания − Tкипения (по манометру). Переохлаждение = Tконденсации (по манометру) − Tжидкостной линии. Без термометра заправку по давлению не оценить.', exp: [0, 0.15, 0.1] });

      // Экран: диаграмма p–h
      const scrG = P.g('part_cy_screen');
      const scr = standScreen(T, scrG, -0.3, y0 + 0.6, -0.72, 0.6, 0.4, -0.1);
      P.def({ id: 'part_cy_screen', name: 'Диаграмма p–h цикла', cat: 'Теория', spec: '1→2 сжатие · 2→3 конденсация · 3→4 дросселирование · 4→1 кипение', desc: 'По вертикали — давление (логарифмически), по горизонтали — энтальпия, то есть запас тепла. Под пунктирным куполом хладагент кипит или конденсируется при постоянной температуре.', exp: [0, 0.2, -0.2] });

      P.register();
      const flow = makeFlow(T, root, {
        dis: { curve: dis.curve, color: 0xef4444, size: 0.011, density: 9 },
        cond: { curve: cond.tube.curve, color: 0xf97316, size: 0.011, density: 5 },
        liq1: { curve: liq1.curve, color: 0xfacc15, size: 0.01, density: 9 },
        liq2: { curve: liq2.curve, color: 0xfacc15, size: 0.01, density: 9 },
        exl: { curve: exl.curve, color: 0x93c5fd, size: 0.011, density: 9 },
        evap: { curve: ev.tube.curve, color: 0x38bdf8, size: 0.011, density: 5 },
        suc: { curve: suc.curve, color: 0x22d3ee, size: 0.012, density: 9 }
      });
      const ctl = baseCtl(cfg.credit, null);
      const st = { ref: 'R600a', amb: 25, fault: 'none', eev: null, on: true, u: 0 };
      let calc = cycleCalc(st);
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => Object.assign(st, o);
      ctl.hooks.calc = () => calc;
      ctl.hooks.tele = () => ({ k1: `${st.ref} · LP / HP`, v1: `${calc.Pe.toFixed(1)} / ${calc.Pc.toFixed(1)} бар`, k2: 'Перегрев / переохл.', v2: `${calc.SH.toFixed(0)} K / ${calc.SC.toFixed(0)} K · COP ${calc.cop.toFixed(1)}` });
      ctl.hooks.studio = (f, on) => { st.on = on; st.amb = Math.round(15 + f * 25); };
      let acc = 1;
      const nets = ['dis', 'cond', 'liq1', 'liq2', 'exl', 'evap', 'suc'];
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        calc = cycleCalc(st);
        nets.forEach((n) => flow.set(n, st.on, st.fault === 'block' && n !== 'dis' && n !== 'cond' ? 0.3 : 1));
        flow.update(dt, k);
        if (st.on) {
          condFan.rotation.z -= dt * (st.fault === 'cond' ? 0 : 14) * k;
          evFan.rotation.z -= dt * 10 * k;
          st.u = (st.u + dt * 0.12 * k) % 1;
        }
        compMat.emissiveIntensity = st.on ? clamp((calc.Tdis - 75) / 60, 0, 0.6) : 0;
        condMat.emissiveIntensity = st.on ? clamp((calc.Tc - 32) / 40, 0, 0.45) : 0;
        const frostE = st.on ? clamp((-calc.Te - 2) / 25, 0, 1) * (st.fault === 'under' ? 0.45 : 1) : 0;
        evFin.color.copy(aluC).lerp(whiteC, frostE * 0.85);
        evTube.color.copy(copC).lerp(whiteC, frostE * 0.7);
        const frostS = st.on ? (calc.SH < 3 && calc.Te < 0 ? 0.85 : clamp(-calc.Tsuc / 30, 0, 0.45)) : 0;
        sucMat.color.copy(copC).lerp(whiteC, frostS);
        drMat.color.copy(copC).lerp(whiteC, st.on && st.fault === 'block' ? 0.85 : 0);
        acc += dt;
        if (acc > 1 / 20) {
          acc = 0;
          drawPh(scr.c, scr.cv.width, scr.cv.height, st, calc, st.u);
          scr.tex.needsUpdate = true;
          const R = calc.R;
          drawDial(lp, { v: calc.Pe, min: R.lp[0], max: R.lp[1], ticks: R.lp[2], ring: '#2563eb', title: calc.Pe.toFixed(2) + ' бар', sub: `${st.ref} · ${Math.round(calc.Te)} °C` });
          drawDial(hp, { v: calc.Pc, min: R.hp[0], max: R.hp[1], ticks: R.hp[2], ring: '#dc2626', title: calc.Pc.toFixed(1) + ' бар', sub: `${st.ref} · ${Math.round(calc.Tc)} °C` });
        }
      };
      ctl.update(0.1, 0);
      ctl.view = viewAround(T, root, ['part_cy_comp', 'part_cy_cond', 'part_cy_evap', 'part_cy_manifold'], [0.2, 0.75, 1.5]);
      return ctl;
    });
  }

  // ───────────── 2. Мотор-компрессор: обмотки, пуск, инвертор ─────────────
  const WIND = {
    single: { none: { CR: 12.0, CS: 18.5, RS: 30.5, CG: Infinity }, openS: { CR: 12.0, CS: Infinity, RS: Infinity, CG: Infinity }, short: { CR: 4.2, CS: 18.5, RS: 22.7, CG: Infinity }, ground: { CR: 12.0, CS: 18.5, RS: 30.5, CG: 150000 } },
    inv: { none: { UV: 2.1, VW: 2.1, UW: 2.1, CG: Infinity }, openS: { UV: Infinity, VW: 2.1, UW: Infinity, CG: Infinity }, short: { UV: 2.1, VW: 0.9, UW: 2.1, CG: Infinity }, ground: { UV: 2.1, VW: 2.1, UW: 2.1, CG: 150000 } }
  };
  const PAIRS = { single: ['CR', 'CS', 'RS', 'CG'], inv: ['UV', 'VW', 'UW', 'CG'] };
  const fmtOhm = (v) => (v === Infinity ? 'OL' : (v >= 1000 ? (v / 1e6).toFixed(2) + ' МОм' : v.toFixed(1) + ' Ом'));
  function mountCompressor(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const M = mats(T);
      const cx = -0.25;
      const cz = -0.05;
      const R = 0.27;
      const H = 0.42;

      // Корпус (кожух)
      const shG = P.g('part_cp_shell');
      const shMat = live(T, 0x1c1f26, 0xff2200, 0.55, 0.45);
      shG.add(mesh(T, new T.CylinderGeometry(R, R, H, 48), shMat, cx, y0 + 0.05 + H / 2, cz));
      const dome = mesh(T, new T.SphereGeometry(R, 48, 16, 0, PI * 2, 0, PI / 2), shMat, cx, y0 + 0.05 + H, cz);
      dome.scale.y = 0.45;
      shG.add(dome);
      shG.add(mesh(T, new T.BoxGeometry(R * 2.5, 0.016, R * 1.9), std(T, 0x374151, 0.6, 0.4), cx, y0 + 0.008, cz));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => shG.add(mesh(T, new T.CylinderGeometry(0.025, 0.03, 0.04, 14), M.black, cx + a * R * 1.05, y0 + 0.035, cz + b * R * 0.75)));
      [[-0.12, 0.06], [0, 0.11], [0.12, 0.06]].forEach(([dx, dy], i) => shG.add(mesh(T, new T.CylinderGeometry(0.012, 0.012, 0.09, 12), M.copper, cx + dx, y0 + 0.05 + H + R * 0.45 * (1 - dx * dx * 8) + dy * 0.2, cz - 0.05 + i * 0.03)));
      P.def({ id: 'part_cp_shell', name: 'Герметичный кожух компрессора', cat: 'Корпус', spec: 'Сварной стальной кожух · 3 патрубка: всасывание, нагнетание, технологический', desc: 'Двигатель и насос внутри одного сварного кожуха и охлаждаются всасываемым паром. Поэтому при недозаправке компрессор перегревается: холодного пара мало.', exp: [0, 0.35, -0.25], shell: true });

      // Статор с обмотками
      const stG = P.g('part_cp_stator');
      const statorProfile = [[0.11, -0.065], [0.2, -0.065], [0.2, 0.065], [0.11, 0.065], [0.11, -0.065]].map(([x, y]) => new T.Vector2(x, y));
      const stator = mesh(T, new T.LatheGeometry(statorProfile, 48), std(T, 0x475569, 0.7, 0.4), cx, y0 + 0.33, cz);
      stG.add(stator);
      P.def({ id: 'part_cp_stator', name: 'Статор (пакет пластин)', cat: 'Электродвигатель', spec: 'Шихтованное железо · пазы с обмотками', desc: 'В пазах статора уложены обмотки. Вращающееся магнитное поле статора тянет за собой ротор.', exp: [0, 0.1, 0.25] });
      const runG = P.g('part_cp_run');
      const runMat = live(T, 0xc2703d, 0xff3300, 0.9, 0.35);
      [0.075, -0.075].forEach((dy) => { const t = new T.Mesh(new T.TorusGeometry(0.155, 0.03, 12, 48), runMat); t.rotation.x = PI / 2; t.scale.z = 0.7; t.position.set(cx, y0 + 0.33 + dy, cz); runG.add(t); });
      P.def({ id: 'part_cp_run', name: 'Рабочая обмотка (C–R / U–V–W)', cat: 'Электродвигатель', spec: 'Однофазный: 8–15 Ом · инверторный BLDC: три одинаковые фазы 1–3 Ом', desc: 'Рабочая обмотка включена всё время работы. Межвитковое замыкание снижает её сопротивление: ток растёт, компрессор греется и отключается по клицону.', exp: [0, 0.2, 0.3] });
      const startG = P.g('part_cp_start');
      const startMat = live(T, 0xb91c1c, 0xff3300, 0.6, 0.4);
      [0.1, -0.1].forEach((dy) => { const t = new T.Mesh(new T.TorusGeometry(0.135, 0.018, 10, 48), startMat); t.rotation.x = PI / 2; t.scale.z = 0.7; t.position.set(cx, y0 + 0.33 + dy, cz); startG.add(t); });
      P.def({ id: 'part_cp_start', name: 'Пусковая обмотка (C–S)', cat: 'Электродвигатель', spec: '15–25 Ом · работает 0,3–1 с при пуске', desc: 'Сдвигает поле, чтобы ротор начал вращаться. После пуска реле отключает её. Если пусковая в обрыве — компрессор гудит, не стартует, и через несколько секунд щёлкает клицон.', exp: [0, -0.1, 0.3] });

      // Ротор, вал, насос
      const roG = P.g('part_cp_rotor');
      const rotor = new T.Group();
      rotor.position.set(cx, 0, cz);
      roG.add(rotor);
      rotor.add(mesh(T, new T.CylinderGeometry(0.1, 0.1, 0.13, 36), std(T, 0x64748b, 0.7, 0.35), 0, y0 + 0.33, 0));
      rotor.add(mesh(T, new T.CylinderGeometry(0.102, 0.102, 0.015, 36), M.alu, 0, y0 + 0.4, 0));
      rotor.add(mesh(T, new T.CylinderGeometry(0.102, 0.102, 0.015, 36), M.alu, 0, y0 + 0.26, 0));
      rotor.add(mesh(T, new T.CylinderGeometry(0.022, 0.022, 0.36, 16), M.steel, 0, y0 + 0.26, 0));
      rotor.add(mesh(T, new T.BoxGeometry(0.04, 0.012, 0.012), M.steel, 0.02, y0 + 0.42, 0));
      const crank = mesh(T, new T.CylinderGeometry(0.05, 0.05, 0.02, 24), M.steel, 0, y0 + 0.13, 0);
      rotor.add(crank);
      P.def({ id: 'part_cp_rotor', name: 'Ротор и коленвал', cat: 'Электродвигатель', spec: '≈ 2900 об/мин (50 Гц) · инвертор 1800–7200', desc: 'Короткозамкнутый ротор (в BLDC — с постоянными магнитами) вращает коленвал, а тот двигает поршень.', exp: [0, 0.45, 0] });
      const pmG = P.g('part_cp_pump');
      pmG.add(mesh(T, new T.BoxGeometry(0.13, 0.08, 0.1), std(T, 0x6b7280, 0.6, 0.45), cx + 0.15, y0 + 0.13, cz));
      const piston = mesh(T, new T.CylinderGeometry(0.035, 0.035, 0.05, 20), M.steel, cx + 0.12, y0 + 0.13, cz);
      piston.rotation.z = PI / 2;
      pmG.add(piston);
      const rod = mesh(T, new T.BoxGeometry(0.1, 0.014, 0.02), M.steel, cx + 0.06, y0 + 0.13, cz);
      pmG.add(rod);
      pmG.add(mesh(T, new T.BoxGeometry(0.025, 0.09, 0.11), M.dark, cx + 0.225, y0 + 0.13, cz));
      P.def({ id: 'part_cp_pump', name: 'Цилиндр, поршень, клапанная доска', cat: 'Насос', spec: 'Пластинчатые клапаны всасывания и нагнетания', desc: 'Поршень всасывает пар через клапан всасывания и выталкивает сжатый через клапан нагнетания. Прогоревшие клапаны — компрессор работает, но давления почти не поднимает.', exp: [0.35, -0.05, 0] });

      // Клеммы
      const tmG = P.g('part_cp_terminals');
      const tz = cz + R;
      const tY = y0 + 0.3;
      const tb = mesh(T, new T.CylinderGeometry(0.05, 0.05, 0.02, 24), M.steel, cx, tY, tz + 0.005);
      tb.rotation.x = PI / 2;
      tmG.add(tb);
      const pinPos = [[0, 0.022], [-0.022, -0.013], [0.022, -0.013]].map(([dx, dy]) => new T.Vector3(cx + dx, tY + dy, tz + 0.035));
      pinPos.forEach((p) => { const pin = mesh(T, new T.CylinderGeometry(0.006, 0.006, 0.04, 10), M.brass, p.x, p.y, p.z - 0.01); pin.rotation.x = PI / 2; tmG.add(pin); });
      const lblSingle = decal(T, 0.12, 0.08, 256, (c, w, h) => {
        c.fillStyle = '#f8fafc'; c.fillRect(0, 0, w, h); c.fillStyle = '#0f172a'; c.font = '900 46px system-ui';
        c.fillText('C', w / 2 - 14, 54); c.fillText('S', w / 2 - 76, 142); c.fillText('R', w / 2 + 50, 142);
      }, cx + 0.13, tY, cz + Math.sqrt(R * R - 0.0169) + 0.012);
      const lblInv = decal(T, 0.12, 0.08, 256, (c, w, h) => {
        c.fillStyle = '#f8fafc'; c.fillRect(0, 0, w, h); c.fillStyle = '#0f172a'; c.font = '900 46px system-ui';
        c.fillText('U', w / 2 - 16, 54); c.fillText('V', w / 2 - 76, 142); c.fillText('W', w / 2 + 44, 142);
      }, cx + 0.13, tY, cz + Math.sqrt(R * R - 0.0169) + 0.012);
      lblSingle.rotation.y = 0.5;
      lblInv.rotation.y = 0.5;
      tmG.add(lblSingle, lblInv);
      P.def({ id: 'part_cp_terminals', name: 'Клеммная колодка', cat: 'Электрика', spec: 'C — общий, S — пусковой, R — рабочий', desc: 'Если маркировки нет, клеммы находят мультиметром: наибольшее сопротивление — между S и R (это сумма двух обмоток), третья клемма — C. От C меньшее сопротивление — до R.', exp: [0, 0, 0.2] });

      // Пусковое реле PTC и клицон
      const rlG = P.g('part_cp_relay');
      const rx = cx + 0.2;
      const rz = 0.32;
      rlG.add(mesh(T, new T.BoxGeometry(0.1, 0.08, 0.05), M.black, rx, tY + 0.01, rz));
      const ptcMat = live(T, 0x334155, 0xff7a00, 0.2, 0.5);
      const ptc = mesh(T, new T.CylinderGeometry(0.022, 0.022, 0.006, 24), ptcMat, rx, tY + 0.01, rz + 0.028);
      ptc.rotation.x = PI / 2;
      rlG.add(ptc);
      const wS = tube(T, [[rx - 0.04, tY, rz - 0.02], [rx - 0.1, tY - 0.03, rz - 0.01], pinPos[1].toArray()], 0.004, std(T, 0xf8fafc, 0.1, 0.5));
      const wR = tube(T, [[rx - 0.04, tY + 0.03, rz - 0.02], [rx - 0.08, tY + 0.02, rz - 0.02], pinPos[2].toArray()], 0.004, std(T, 0x1d4ed8, 0.1, 0.5));
      rlG.add(wS.mesh, wR.mesh);
      P.def({ id: 'part_cp_relay', name: 'Пусковое реле PTC (позистор)', cat: 'Пуск', spec: 'Холодный ≈ 20–30 Ом · горячий — сотни кОм', desc: 'При пуске позистор холодный и пропускает ток в пусковую обмотку. За доли секунды он разогревается (светится на стенде) и почти размыкает её. Повторный пуск возможен только после остывания — 3–5 минут.', exp: [0.2, 0.05, 0.2] });
      const olG = P.g('part_cp_overload');
      const olMat = live(T, 0x111827, 0xff0000, 0.2, 0.5);
      const ol = mesh(T, new T.CylinderGeometry(0.035, 0.035, 0.018, 28), olMat, cx - 0.17, tY - 0.04, rz);
      ol.rotation.x = PI / 2;
      olG.add(ol);
      const wC = tube(T, [[cx - 0.14, tY - 0.03, rz - 0.01], [cx - 0.05, tY + 0.03, rz - 0.02], pinPos[0].toArray()], 0.004, std(T, 0x374151, 0.1, 0.5));
      olG.add(wC.mesh);
      P.def({ id: 'part_cp_overload', name: 'Тепловая защита (клицон)', cat: 'Пуск', spec: 'Биметалл · размыкает цепь C при перегреве или большом токе', desc: 'Щелчок каждые несколько минут и компрессор не запускается — сработал клицон: перегрев, плохой пуск или неисправные обмотки. Сам клицон проверяют на обрыв, когда он холодный.', exp: [-0.2, 0.05, 0.2] });

      // Инверторная плата
      const ipG = P.g('part_cp_ipm');
      const bx = 0.52;
      const bz = -0.38;
      ipG.add(mesh(T, new T.BoxGeometry(0.4, 0.012, 0.28), std(T, 0x166534, 0.2, 0.6), bx, y0 + 0.07, bz));
      ipG.add(mesh(T, new T.BoxGeometry(0.06, 0.07, 0.06), M.grey, bx, y0 + 0.035, bz).translateX(0.15));
      ipG.add(mesh(T, new T.BoxGeometry(0.06, 0.07, 0.06), M.grey, bx - 0.15, y0 + 0.035, bz));
      ipG.add(mesh(T, new T.BoxGeometry(0.11, 0.02, 0.07), M.black, bx + 0.07, y0 + 0.086, bz - 0.06));
      for (let i = 0; i < 8; i++) ipG.add(mesh(T, new T.BoxGeometry(0.004, 0.05, 0.08), M.alu, bx + 0.03 + i * 0.012, y0 + 0.12, bz - 0.06));
      [[-0.12, 0.05], [-0.06, 0.05], [-0.12, -0.06]].forEach(([dx, dz]) => ipG.add(mesh(T, new T.CylinderGeometry(0.025, 0.025, 0.07, 18), std(T, 0x1e3a8a, 0.3, 0.4), bx + dx, y0 + 0.111, bz + dz)));
      const ind = new T.Mesh(new T.TorusGeometry(0.03, 0.014, 10, 24), M.copper);
      ind.rotation.x = PI / 2;
      ind.position.set(bx + 0.1, y0 + 0.09, bz + 0.07);
      ipG.add(ind);
      ipG.add(decal(T, 0.1, 0.05, 256, (c, w, h) => { c.fillStyle = '#111827'; c.fillRect(0, 0, w, h); c.fillStyle = '#e5e7eb'; c.font = '900 42px system-ui'; c.fillText('IPM', 20, 56); c.font = '600 26px system-ui'; c.fillText('6 IGBT', 20, 104); }, bx + 0.07, y0 + 0.0965, bz - 0.06, -PI / 2));
      const phaseCols = [0xef4444, 0xfacc15, 0x3b82f6];
      const wPh = pinPos.map((p, i) => tube(T, [[bx - 0.12 + i * 0.03, y0 + 0.08, bz + 0.12], [0.1, y0 + 0.12, 0.15 + i * 0.02], [p.x + 0.05, p.y - 0.05, p.z + 0.06], p.toArray()], 0.005, std(T, phaseCols[i], 0.1, 0.5)));
      wPh.forEach((w) => ipG.add(w.mesh));
      P.def({ id: 'part_cp_ipm', name: 'Плата инвертора с модулем IPM', cat: 'Инвертор', spec: '~220 В → выпрямитель → 310 В DC → IPM → три фазы ШИМ', desc: 'Инверторный компрессор питается не от сети, а от платы. Модуль IPM из шести транзисторов собирает три фазы переменной частоты: чем выше частота, тем быстрее ротор и больше холода. Пускового реле и клицона нет — защиты делает плата.', exp: [0.2, 0.25, -0.15] });

      // Мультиметр с щупами
      const mmG = P.g('part_cp_meter');
      const mmx = 0.58;
      const mmz = 0.3;
      const mmBody = new T.Group();
      mmBody.position.set(mmx, y0 + 0.14, mmz);
      mmBody.rotation.x = -0.3;
      mmG.add(mmBody);
      mmBody.add(mesh(T, new T.BoxGeometry(0.14, 0.24, 0.035), std(T, 0xfacc15, 0.1, 0.55)));
      const mm = screen(T, 0.11, 0.06, 220, 120);
      mm.mesh.position.set(0, 0.06, 0.0185);
      mmBody.add(mm.mesh);
      const knob = mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.015, 20), M.black, 0, -0.04, 0.02);
      knob.rotation.x = PI / 2;
      mmBody.add(knob);
      mmG.add(mesh(T, new T.BoxGeometry(0.12, 0.03, 0.08), M.dark, mmx, y0 + 0.015, mmz - 0.03));
      const jackA = new T.Vector3(mmx - 0.03, y0 + 0.04, mmz + 0.04);
      const jackB = new T.Vector3(mmx + 0.03, y0 + 0.04, mmz + 0.04);
      const redLead = std(T, 0xdc2626, 0.1, 0.6);
      const blkLead = std(T, 0x111827, 0.1, 0.6);
      let leads = [];
      const gnd = new T.Vector3(cx - 0.2, y0 + 0.02, cz + 0.22);
      const tip = (to) => { const m = mesh(T, new T.ConeGeometry(0.008, 0.04, 10), std(T, 0xe5e7eb, 0.8, 0.3), to.x, to.y, to.z + 0.02); m.rotation.x = -PI / 2; return m; };
      const setLeads = (a, b) => {
        leads.forEach((m) => { mmG.remove(m); m.geometry.dispose(); });
        const l1 = tube(T, [jackA, new T.Vector3(jackA.x - 0.1, y0 + 0.03, jackA.z + 0.1), new T.Vector3((jackA.x + a.x) / 2, y0 + 0.08, a.z + 0.12), new T.Vector3(a.x, a.y, a.z + 0.04)], 0.004, redLead).mesh;
        const l2 = tube(T, [jackB, new T.Vector3(jackB.x - 0.05, y0 + 0.03, jackB.z + 0.14), new T.Vector3((jackB.x + b.x) / 2, y0 + 0.06, b.z + 0.16), new T.Vector3(b.x, b.y, b.z + 0.04)], 0.004, blkLead).mesh;
        leads = [l1, l2, tip(a), tip(b)];
        leads.forEach((m) => mmG.add(m));
      };
      P.def({ id: 'part_cp_meter', name: 'Мультиметр и мегаомметр', cat: 'Диагностика', spec: 'Омметр 200 Ом · мегаомметр 500 В для проверки на корпус', desc: 'Обмотки меряют на обесточенном компрессоре со снятым реле. Изоляцию на корпус проверяют мегаомметром: норма — больше 2–20 МОм. Обычный мультиметр пробой под напряжением может не увидеть.', exp: [0.15, 0.1, 0.2] });

      // Экран: ток пуска / фазы инвертора
      const scG = P.g('part_cp_screen');
      const scr = standScreen(T, scG, 0.45, y0 + 0.62, -0.72, 0.56, 0.36, -0.1);
      P.def({ id: 'part_cp_screen', name: 'Токоизмерительные клещи · осциллограф', cat: 'Диагностика', spec: 'Пусковой ток в 4–6 раз выше рабочего', desc: 'Нормальный пуск — бросок тока и спад за долю секунды. Компрессор «не тянет» — ток остаётся высоким, пока не сработает защита.', exp: [0, 0.2, -0.2] });

      P.register();
      const flow = makeFlow(T, root, {
        u: { curve: wPh[0].curve, color: 0xfca5a5, size: 0.008, density: 8 },
        v: { curve: wPh[1].curve, color: 0xfde047, size: 0.008, density: 8 },
        w: { curve: wPh[2].curve, color: 0x93c5fd, size: 0.008, density: 8 },
        c: { curve: wC.curve, color: 0xfde047, size: 0.007, density: 10 },
        r: { curve: wR.curve, color: 0xfde047, size: 0.007, density: 10 },
        s: { curve: wS.curve, color: 0xfde047, size: 0.007, density: 10 }
      });

      const ctl = baseCtl(cfg.credit, null);
      const st = { inv: false, pair: 0, fault: 'none', on: true, hz: 60, t: 0, runT: 0, ang: 0, olHeat: 0, olOpen: 0, curHz: 0, hist: [], status: '' };
      let calc = { amps: 0, reading: '', status: '', rpm: 0 };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => {
        const was = st.inv + '|' + st.fault + '|' + st.on;
        Object.assign(st, o);
        if (was !== st.inv + '|' + st.fault + '|' + st.on) { st.runT = 0; st.olHeat = 0; st.olOpen = 0; st.curHz = 0; }
      };
      ctl.hooks.calc = () => calc;
      ctl.hooks.tele = () => ({ k1: st.inv ? 'Инвертор · частота' : 'Ток компрессора', v1: st.inv ? `${Math.round(st.curHz)} Гц · ${calc.amps.toFixed(1)} А` : `${calc.amps.toFixed(1)} А`, k2: 'Мультиметр', v2: calc.reading });
      ctl.hooks.studio = (f, on) => { st.on = on; const inv = f > 0.5; if (inv !== st.inv) ctl.hooks.set({ inv }); st.hz = Math.round(30 + Math.max(0, f - 0.5) * 2 * 90); };
      let lastPair = '';
      let acc = 1;
      let sample = 0;
      const drawMeter = (txt, bad) => {
        const c = mm.c;
        c.fillStyle = '#c7d2b8'; c.fillRect(0, 0, 220, 120);
        c.fillStyle = bad ? '#7f1d1d' : '#111827'; c.font = '900 52px ui-monospace,Consolas,monospace';
        c.fillText(txt.replace(' Ом', '').replace(' МОм', ''), 10, 70);
        c.font = '800 24px system-ui'; c.fillText(txt.indexOf('МОм') > 0 ? 'МОм' : 'Ом', 150, 108);
        mm.tex.needsUpdate = true;
      };
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        const mode = st.inv ? 'inv' : 'single';
        const key = PAIRS[mode][clamp(st.pair, 0, 3)];
        const pairKey = mode + key;
        const names = st.inv ? ['U', 'V', 'W'] : ['C', 'S', 'R'];
        if (pairKey !== lastPair) {
          lastPair = pairKey;
          const idx = (ch) => names.indexOf(ch);
          const a = key === 'CG' ? pinPos[0] : pinPos[idx(key[0])];
          const b = key === 'CG' ? gnd : pinPos[idx(key[1])];
          setLeads(a, b);
        }
        const ohm = WIND[mode][st.fault][key];
        const label = key === 'CG' ? (st.inv ? 'Фаза–корпус' : 'C–корпус') : key[0] + '–' + key[1];
        calc.reading = `${label}: ${fmtOhm(ohm)}`;
        // Электрика
        let amps = 0;
        let rpm = 0;
        let status = 'остановлен';
        let ptcK = 0;
        if (st.on) {
          st.runT += dt * k;
          if (st.inv) {
            if (st.fault !== 'none') { status = st.fault === 'ground' ? 'плата: утечка на корпус, стоп' : (st.fault === 'openS' ? 'плата: обрыв фазы U, ошибка' : 'плата: перегрузка по току, стоп'); amps = 0; st.curHz = 0; } else {
              st.curHz += (st.hz - st.curHz) * Math.min(1, dt * 2.5);
              rpm = st.curHz * 60;
              amps = 0.4 + st.curHz * 0.045;
              status = `работа · ${Math.round(st.curHz)} Гц`;
            }
          } else if (st.fault === 'ground') {
            status = 'сработал автомат / УЗО';
          } else if (st.olOpen > 0) {
            st.olOpen -= dt * k;
            status = 'клицон разомкнут — остывает';
            if (st.olOpen <= 0) { st.runT = 0; st.olHeat = 0; }
          } else if (st.fault === 'openS') {
            amps = 5.6; status = 'гудит, не стартует';
            st.olHeat += dt * k;
            if (st.olHeat > 1.6) st.olOpen = 3;
          } else {
            const startA = 4.6 * Math.exp(-st.runT * 3);
            amps = (st.fault === 'short' ? 2.7 : 0.9) + startA;
            rpm = 2900 * Math.min(1, st.runT * 3);
            ptcK = clamp(st.runT * 2.5, 0, 1);
            status = st.runT < 0.6 ? 'пуск' : (st.fault === 'short' ? 'ток выше нормы, перегрев' : 'работа · 2900 об/мин');
            if (st.fault === 'short') { st.olHeat += dt * k; if (st.olHeat > 4) st.olOpen = 3; }
          }
        } else {
          st.runT = 0; st.olHeat = 0; st.olOpen = 0; st.curHz = 0;
        }
        calc.amps = amps;
        calc.rpm = rpm;
        calc.status = status;
        calc.ptc = ptcK;
        // Механика
        st.ang += dt * (rpm / 60) * 0.12 * 2 * PI * k;
        if (st.on && !st.inv && st.fault === 'openS' && st.olOpen <= 0) rotor.position.x = cx + Math.sin(st.t * 90) * 0.0015; else rotor.position.x = cx;
        rotor.rotation.y = st.ang;
        const pin = { x: cx + Math.cos(st.ang) * 0.03, z: cz + Math.sin(st.ang) * 0.03 };
        const L = 0.1;
        const px = pin.x + Math.sqrt(L * L - (pin.z - cz) * (pin.z - cz));
        piston.position.x = px + 0.025;
        rod.position.set((pin.x + px) / 2, y0 + 0.13, (pin.z + cz) / 2);
        rod.rotation.y = Math.atan2(-(cz - pin.z), px - pin.x);
        // Свечение
        ptcMat.emissiveIntensity = st.inv ? 0 : ptcK * 1.4;
        olMat.emissiveIntensity = st.olOpen > 0 ? 1.2 : clamp(st.olHeat / 4, 0, 0.6);
        runMat.emissiveIntensity = st.on && st.fault === 'short' ? clamp(st.olHeat / 4, 0, 1) * 0.8 : 0;
        startMat.emissiveIntensity = st.on && !st.inv && st.fault === 'openS' ? 0 : (st.on && !st.inv && st.runT < 0.6 ? 0.6 : 0);
        shMat.emissiveIntensity = st.on && st.fault === 'ground' ? 0.35 + 0.25 * Math.sin(st.t * 8) : 0;
        // Видимость режима
        ipG.visible = st.inv;
        rlG.visible = !st.inv;
        olG.visible = !st.inv;
        lblSingle.visible = !st.inv;
        lblInv.visible = st.inv;
        startG.visible = !st.inv;
        const invRun = st.inv && amps > 0;
        flow.set('u', invRun, 1.5); flow.set('v', invRun, 1.5); flow.set('w', invRun, 1.5);
        const sRun = !st.inv && amps > 0;
        flow.set('c', sRun, 1.2); flow.set('r', sRun, 1.2); flow.set('s', sRun && st.runT < 0.6, 2);
        flow.update(dt, k);
        sample += dt;
        if (sample > 0.05) { sample = 0; st.hist.push(amps); if (st.hist.length > 140) st.hist.shift(); }
        acc += dt;
        if (acc > 1 / 20) {
          acc = 0;
          drawMeter(fmtOhm(ohm), ohm === Infinity ? key !== 'CG' : (key === 'CG' && ohm < 1e6));
          const c = scr.c;
          const w = scr.cv.width;
          const h = scr.cv.height;
          if (st.inv) {
            gridBg(c, w, h, 'Фазные токи U · V · W', invRun ? Math.round(st.curHz) + ' Гц' : 'стоп', !invRun);
            const cols = ['#f87171', '#fde047', '#60a5fa'];
            for (let ph = 0; ph < 3; ph++) {
              c.strokeStyle = cols[ph]; c.lineWidth = 2.4; c.beginPath();
              for (let x = 0; x <= w; x += 3) {
                const y = h / 2 + 18 - (invRun ? Math.sin(x / w * PI * 2 * (1 + st.curHz / 30) - st.t * 6 + ph * 2 * PI / 3) * (h * 0.3) * amps / 6 : 0);
                if (x) c.lineTo(x, y); else c.moveTo(x, y);
              }
              c.stroke();
            }
            c.fillStyle = '#cbd5e1'; c.font = '700 15px system-ui'; c.fillText(calc.status, 10, h - 12);
          } else {
            gridBg(c, w, h, 'Ток компрессора, А', amps.toFixed(1) + ' А', amps > 3 && st.runT > 1);
            c.strokeStyle = 'rgba(248,113,113,.5)'; c.setLineDash([5, 5]);
            const yNom = h - 30 - (1.2 / 7) * (h - 70);
            c.beginPath(); c.moveTo(0, yNom); c.lineTo(w, yNom); c.stroke(); c.setLineDash([]);
            plot(c, 6, 40, w - 6, h - 30, st.hist, 0, 7, '#facc15');
            c.fillStyle = '#cbd5e1'; c.font = '700 15px system-ui'; c.fillText(calc.status, 10, h - 10);
          }
          scr.tex.needsUpdate = true;
        }
      };
      ctl.update(0.05, 0);
      ctl.view = viewAround(T, root, ['part_cp_shell', 'part_cp_meter', 'part_cp_relay'], [0.25, 0.55, 1.5]);
      return ctl;
    });
  }

  // ───────────── 3. Сервис: пайка, опрессовка, вакуум, заправка, эвакуация ─────────────
  const SV_MODES = ['Пайка с азотом', 'Опрессовка азотом', 'Вакуумирование', 'Заправка по весам', 'Эвакуация хладагента'];
  function mountService(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const M = mats(T);
      const py = y0 + 0.24;
      const pz = 0.35;

      // Контур: мини-компрессор и труба с портом
      const ctG = P.g('part_sv_contour');
      const ctop = domeComp(T, ctG, -0.8, 0.02, 0.1, 0.15, std(T, 0x16181d, 0.55, 0.45));
      const pipe = tube(T, [[-0.8, ctop + 0.01, 0.02], [-0.8, ctop + 0.05, 0.2], [-0.68, py, pz], [-0.4, py, pz], [-0.12, py, pz], [0.06, py, pz], [0.06, py + 0.06, pz]], 0.009, M.copper);
      ctG.add(pipe.mesh);
      [-0.55, -0.25].forEach((x) => ctG.add(mesh(T, new T.BoxGeometry(0.03, py - y0, 0.03), M.dark, x, y0 + (py - y0) / 2, pz)));
      ctG.add(mesh(T, new T.CylinderGeometry(0.014, 0.014, 0.05, 14), M.brass, 0.06, py + 0.06, pz));
      ctG.add(mesh(T, new T.CylinderGeometry(0.016, 0.016, 0.02, 14), M.black, 0.06, py + 0.095, pz));
      P.def({ id: 'part_sv_contour', name: 'Ремонтируемый контур', cat: 'Контур', spec: 'Компрессор · медная труба · сервисный порт Шредера', desc: 'Учебный участок контура: сюда подключают шланги коллектора для опрессовки, вакуума и заправки.', exp: [-0.15, 0.05, 0.15] });
      const jG = P.g('part_sv_joint');
      const jMat = live(T, 0xc2703d, 0xff5a00, 0.9, 0.3);
      const joint = mesh(T, new T.CylinderGeometry(0.016, 0.016, 0.06, 20), jMat, -0.42, py, pz);
      joint.rotation.z = PI / 2;
      jG.add(joint);
      P.def({ id: 'part_sv_joint', name: 'Паяное соединение (раструб)', cat: 'Пайка', spec: 'Зазор 0,05–0,2 мм · нахлёст ≥ 8 мм', desc: 'Одну трубу расширяют раструбом и вставляют в неё другую. Припой затягивается в зазор капиллярным эффектом, когда весь стык прогрет до вишнёво-красного цвета (≈ 700–750 °C).', exp: [0, 0.15, 0.15] });
      const dG = P.g('part_sv_drier');
      const dr = mesh(T, new T.CylinderGeometry(0.022, 0.022, 0.13, 20), M.copper, -0.17, py, pz);
      dr.rotation.z = PI / 2;
      dG.add(dr);
      P.def({ id: 'part_sv_drier', name: 'Новый фильтр-осушитель', cat: 'Контур', spec: 'Устанавливается последним, открытым не дольше 15 минут', desc: 'Цеолит быстро набирает влагу из воздуха. Пробки снимают прямо перед пайкой, при пайке фильтр не перегревают — обматывают мокрой тряпкой.', exp: [0, 0.1, 0.2] });

      // Коллектор
      const mfG = P.g('part_sv_manifold');
      const mfx = 0.2;
      const mfy = y0 + 0.45;
      mfG.add(mesh(T, new T.CylinderGeometry(0.06, 0.07, 0.015, 24), M.dark, mfx, y0 + 0.008, -0.03));
      mfG.add(mesh(T, new T.BoxGeometry(0.02, mfy - y0 - 0.03, 0.02), M.steel, mfx, y0 + (mfy - y0) / 2, -0.03));
      mfG.add(mesh(T, new T.BoxGeometry(0.28, 0.06, 0.05), M.alu, mfx, mfy, 0));
      const kB = mesh(T, new T.CylinderGeometry(0.025, 0.025, 0.03, 18), std(T, 0x2563eb, 0.2, 0.4), mfx - 0.155, mfy, 0);
      kB.rotation.z = PI / 2;
      const kR = mesh(T, new T.CylinderGeometry(0.025, 0.025, 0.03, 18), std(T, 0xdc2626, 0.2, 0.4), mfx + 0.155, mfy, 0);
      kR.rotation.z = PI / 2;
      mfG.add(kB, kR);
      const lp = gaugeHead(T, mfG, mfx - 0.075, mfy + 0.11, 0.01, 0.068, 0x2563eb);
      const hp = gaugeHead(T, mfG, mfx + 0.075, mfy + 0.11, 0.01, 0.068, 0xdc2626);
      P.def({ id: 'part_sv_manifold', name: 'Манометрический коллектор', cat: 'Инструмент', spec: 'Синий кран — LP, красный — HP, жёлтый шланг — сервисный', desc: 'Краны коллектора соединяют контур с жёлтым шлангом: к азоту, вакуумному насосу, баллону или станции эвакуации.', exp: [0, 0.15, 0] });

      // Шланги: синий к порту, жёлтые — к разным источникам
      const hsG = P.g('part_sv_hoses');
      const blueM = std(T, 0x2563eb, 0.1, 0.6);
      const yelM = std(T, 0xeab308, 0.1, 0.6);
      const hBlue = tube(T, [[mfx - 0.08, mfy - 0.03, 0], [mfx - 0.1, y0 + 0.22, 0.12], [0.06, py + 0.16, pz - 0.02], [0.06, py + 0.105, pz]], 0.007, blueM);
      const yStart = [mfx, mfy - 0.03, 0];
      const hPump = tube(T, [yStart, [0.26, y0 + 0.2, -0.1], [0.5, y0 + 0.12, -0.25], [0.62, y0 + 0.24, -0.3]], 0.007, yelM);
      const hN2 = tube(T, [yStart, [0.3, y0 + 0.25, -0.03], [0.72, y0 + 0.42, -0.05], [0.88, y0 + 0.6, -0.08]], 0.007, yelM);
      const hCyl = tube(T, [yStart, [0.3, y0 + 0.3, 0.15], [0.55, y0 + 0.52, 0.3], [0.65, y0 + 0.47, 0.35]], 0.007, yelM);
      const hRec = tube(T, [yStart, [0.05, y0 + 0.2, -0.15], [-0.22, y0 + 0.18, -0.3], [-0.29, y0 + 0.18, -0.36]], 0.007, yelM);
      const hRec2 = tube(T, [[-0.55, y0 + 0.18, -0.4], [-0.66, y0 + 0.3, -0.45], [-0.8, y0 + 0.47, -0.42]], 0.007, yelM);
      const hRed = tube(T, [[mfx + 0.08, mfy - 0.03, 0], [0.36, y0 + 0.2, 0.1], [0.4, y0 + 0.03, 0.12]], 0.007, std(T, 0xdc2626, 0.1, 0.6));
      [hBlue, hPump, hN2, hCyl, hRec, hRec2, hRed].forEach((x) => hsG.add(x.mesh));
      P.def({ id: 'part_sv_hoses', name: 'Заправочные шланги', cat: 'Инструмент', spec: 'Синий — к порту контура, жёлтый — к источнику или насосу', desc: 'Для вакуума лучше короткие шланги большого сечения без клапанов-депрессоров: так насос быстрее откачает контур.', exp: [0, 0.05, 0] });

      // Вакуумный насос
      const vpG = P.g('part_sv_pump');
      vpG.add(mesh(T, new T.BoxGeometry(0.22, 0.16, 0.14), std(T, 0x1d4ed8, 0.3, 0.45), 0.66, y0 + 0.08, -0.32));
      const vm = mesh(T, new T.CylinderGeometry(0.065, 0.065, 0.14, 24), M.dark, 0.48, y0 + 0.08, -0.32);
      vm.rotation.z = PI / 2;
      vpG.add(vm);
      const pumpFan = fan(T, vpG, [0.4, y0 + 0.08, -0.32], 0.05, 'x', M.grey);
      vpG.add(tube(T, [[0.56, y0 + 0.16, -0.32], [0.62, y0 + 0.26, -0.32], [0.74, y0 + 0.16, -0.32]], 0.008, M.black).mesh);
      vpG.add(mesh(T, new T.CylinderGeometry(0.012, 0.012, 0.06, 12), M.brass, 0.62, y0 + 0.2, -0.3));
      const glass = mesh(T, new T.CylinderGeometry(0.02, 0.02, 0.01, 18), std(T, 0xfef08a, 0.1, 0.2), 0.7, y0 + 0.06, -0.249);
      glass.rotation.x = PI / 2;
      vpG.add(glass);
      P.def({ id: 'part_sv_pump', name: 'Двухступенчатый вакуумный насос', cat: 'Вакуум', spec: '2 ступени · предельный вакуум 15–20 мкм · масло — через смотровое окно', desc: 'Двухступенчатый насос держит глубокий вакуум. Масло в нём впитывает влагу из контура — мутное масло меняют, иначе насос не опустится ниже 1000 мкм.', exp: [0.2, 0.1, -0.15] });

      // Азот с редуктором
      const n2G = P.g('part_sv_n2');
      n2G.add(mesh(T, new T.CylinderGeometry(0.075, 0.075, 0.46, 30), std(T, 0x111827, 0.3, 0.5), 0.95, y0 + 0.23, -0.08));
      const n2Top = mesh(T, new T.SphereGeometry(0.075, 30, 12, 0, PI * 2, 0, PI / 2), std(T, 0x111827, 0.3, 0.5), 0.95, y0 + 0.46, -0.08);
      n2Top.scale.y = 0.6;
      n2G.add(n2Top);
      n2G.add(decal(T, 0.06, 0.2, 128, (c, w, h) => { c.fillStyle = '#111827'; c.fillRect(0, 0, w, h); c.fillStyle = '#facc15'; c.font = '900 44px system-ui'; c.save(); c.translate(80, 400); c.rotate(-PI / 2); c.fillText('АЗОТ', 0, 0); c.restore(); }, 0.95, y0 + 0.26, -0.004));
      n2G.add(mesh(T, new T.BoxGeometry(0.05, 0.06, 0.05), M.brass, 0.95, y0 + 0.55, -0.08));
      [[-0.035, 0], [0.035, 0]].forEach(([dx]) => { const g = mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.015, 20), M.white, 0.95 + dx, y0 + 0.6, -0.04); g.rotation.x = PI / 2; n2G.add(g); });
      P.def({ id: 'part_sv_n2', name: 'Баллон азота с редуктором', cat: 'Азот', spec: 'Баллон до 150 бар · редуктор до 40 бар', desc: 'Только сухой азот. Кислород с маслом — взрыв, воздух несёт влагу. Без редуктора азот к контуру не подключают.', exp: [0.2, 0.15, 0] });

      // Весы и баллон хладагента
      const scG = P.g('part_sv_scale');
      scG.add(mesh(T, new T.BoxGeometry(0.26, 0.04, 0.26), M.dark, 0.65, y0 + 0.02, 0.35));
      scG.add(mesh(T, new T.BoxGeometry(0.13, 0.07, 0.03), M.black, 0.65, y0 + 0.05, 0.5));
      const sd = screen(T, 0.11, 0.045, 220, 90);
      sd.mesh.position.set(0.65, y0 + 0.055, 0.516);
      scG.add(sd.mesh);
      P.def({ id: 'part_sv_scale', name: 'Электронные заправочные весы', cat: 'Заправка', spec: 'Точность 1–5 г', desc: 'Заправляют по массе с шильдика холодильника. Для бытовых на R600a ошибка в 5 г уже заметна — поэтому весы, а не манометр.', exp: [0.15, 0, 0.15] });
      const cyG = P.g('part_sv_cylinder');
      cyG.add(mesh(T, new T.CylinderGeometry(0.07, 0.07, 0.26, 28), std(T, 0x7dd3fc, 0.3, 0.45), 0.65, y0 + 0.17, 0.35));
      const cyTop = mesh(T, new T.SphereGeometry(0.07, 28, 10, 0, PI * 2, 0, PI / 2), std(T, 0x7dd3fc, 0.3, 0.45), 0.65, y0 + 0.3, 0.35);
      cyTop.scale.y = 0.55;
      cyG.add(cyTop);
      cyG.add(mesh(T, new T.CylinderGeometry(0.014, 0.014, 0.08, 12), M.brass, 0.65, y0 + 0.38, 0.35));
      cyG.add(mesh(T, new T.TorusGeometry(0.05, 0.008, 8, 24), M.dark, 0.65, y0 + 0.36, 0.35).rotateX(PI / 2));
      P.def({ id: 'part_sv_cylinder', name: 'Баллон хладагента R134a', cat: 'Заправка', spec: 'Голубой — R134a · смеси R404A/R407C заправляют только жидкостью', desc: 'Однокомпонентные R134a и R600a можно заправлять паром. Смеси (R404A, R407C) — только жидкой фазой, иначе состав смеси изменится.', exp: [0, 0.2, 0.1] });

      // Станция эвакуации и баллон рекуперации
      const rsG = P.g('part_sv_recovery');
      rsG.add(mesh(T, new T.BoxGeometry(0.26, 0.2, 0.2), std(T, 0x374151, 0.3, 0.5), -0.42, y0 + 0.1, -0.38));
      rsG.add(mesh(T, new T.BoxGeometry(0.26, 0.03, 0.2), std(T, 0xeab308, 0.2, 0.5), -0.42, y0 + 0.215, -0.38));
      [-0.47, -0.37].forEach((x) => { const g = mesh(T, new T.CylinderGeometry(0.03, 0.03, 0.012, 20), M.white, x, y0 + 0.12, -0.275); g.rotation.x = PI / 2; rsG.add(g); });
      const recFan = fan(T, rsG, [-0.42, y0 + 0.232, -0.38], 0.06, 'y', M.grey);
      rsG.add(mesh(T, new T.CylinderGeometry(0.07, 0.07, 0.32, 28), std(T, 0x6b7280, 0.3, 0.45), -0.82, y0 + 0.16, -0.42));
      rsG.add(mesh(T, new T.CylinderGeometry(0.071, 0.071, 0.07, 28), std(T, 0xeab308, 0.2, 0.5), -0.82, y0 + 0.31, -0.42));
      rsG.add(mesh(T, new T.CylinderGeometry(0.014, 0.014, 0.08, 12), M.brass, -0.82, y0 + 0.38, -0.42));
      P.def({ id: 'part_sv_recovery', name: 'Станция эвакуации и баллон рекуперации', cat: 'Эвакуация', spec: 'Серый баллон с жёлтым верхом · заполнять не более 80 % по массе', desc: 'Станция откачивает хладагент из контура и сжимает его в баллон. Выпускать хладагент в атмосферу нельзя. Собранный фреон сдают на регенерацию или утилизацию.', exp: [-0.15, 0.1, -0.15] });

      // Горелка и пламя
      const tcG = P.g('part_sv_torch');
      const torch = new T.Group();
      torch.position.set(-0.42, py + 0.12, pz + 0.11);
      tcG.add(torch);
      torch.lookAt(new T.Vector3(-0.42, py, pz));
      const th = mesh(T, new T.CylinderGeometry(0.018, 0.02, 0.2, 16), std(T, 0xb91c1c, 0.4, 0.4), 0, 0, -0.14);
      th.rotation.x = PI / 2;
      torch.add(th);
      const tn = mesh(T, new T.CylinderGeometry(0.006, 0.009, 0.06, 12), M.brass, 0, 0, -0.02);
      tn.rotation.x = PI / 2;
      torch.add(tn);
      const flameO = new T.Mesh(new T.ConeGeometry(0.018, 0.1, 18, 1, true), new T.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
      flameO.rotation.x = PI / 2;
      flameO.position.z = 0.058;
      const flameI = new T.Mesh(new T.ConeGeometry(0.008, 0.04, 14), new T.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending }));
      flameI.rotation.x = PI / 2;
      flameI.position.z = 0.03;
      torch.add(flameO, flameI);
      P.def({ id: 'part_sv_torch', name: 'Горелка (пропан-кислород или MAPP)', cat: 'Пайка', spec: 'Нагрев ядром пламени · стык целиком', desc: 'Греют весь стык, а не припой. Припой подают с противоположной от пламени стороны: если он плавится от трубы, а не от огня — температура правильная.', exp: [0, 0.2, 0.2] });

      // Пузырьки утечки
      const bubbles = [];
      const bubMat = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, roughness: 0.1 });
      for (let i = 0; i < 8; i++) {
        const b = mesh(T, new T.SphereGeometry(0.008 + (i % 3) * 0.003, 10, 8), bubMat, -0.42, py, pz);
        b.visible = false;
        root.add(b);
        bubbles.push({ b, u: i / 8 });
      }

      // Экран
      const scrG = P.g('part_sv_screen');
      const scr = standScreen(T, scrG, 0.15, y0 + 0.84, -0.66, 0.62, 0.38, -0.1);
      P.def({ id: 'part_sv_screen', name: 'Экран процесса', cat: 'Диагностика', spec: 'Температура шва · давление · вакуум в микронах · граммы', desc: 'Показывает главный параметр текущей операции и его график во времени.', exp: [0, 0.2, -0.2] });

      P.register();
      const flow = makeFlow(T, root, {
        pipe: { curve: pipe.curve, color: 0xe2e8f0, size: 0.009, density: 8 },
        blue: { curve: hBlue.curve, color: 0x93c5fd, size: 0.009, density: 9 },
        pump: { curve: hPump.curve, color: 0xe2e8f0, size: 0.009, density: 9 },
        n2: { curve: hN2.curve, color: 0xe2e8f0, size: 0.009, density: 9 },
        cyl: { curve: hCyl.curve, color: 0x7dd3fc, size: 0.009, density: 9 },
        rec: { curve: hRec.curve, color: 0x7dd3fc, size: 0.009, density: 9 },
        rec2: { curve: hRec2.curve, color: 0x7dd3fc, size: 0.009, density: 9 }
      });

      const ctl = baseCtl(cfg.credit, null);
      const st = { mode: 0, leak: false, wet: false, n2: true, t: 0, hist: [], target: 120 };
      let lastMode = -1;
      let calc = {};
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => {
        const old = st.mode + '|' + st.leak + '|' + st.wet + '|' + st.n2;
        Object.assign(st, o);
        if (old !== st.mode + '|' + st.leak + '|' + st.wet + '|' + st.n2) lastMode = -1;
      };
      ctl.hooks.calc = () => calc;
      ctl.hooks.tele = () => ({ k1: 'Операция', v1: SV_MODES[st.mode], k2: calc.k || 'Параметр', v2: calc.v || '—' });
      ctl.hooks.studio = (f, on) => { const m = Math.min(4, Math.floor(f * 5)); if (m !== st.mode) ctl.hooks.set({ mode: m }); st.paused = !on; };
      let sample = 0;
      let acc = 1;
      const showHoses = (m) => {
        hPump.mesh.visible = m === 2;
        hN2.mesh.visible = m === 0 || m === 1;
        hCyl.mesh.visible = m === 3;
        hRec.mesh.visible = m === 4;
        hRec2.mesh.visible = m === 4;
      };
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        if (st.mode !== lastMode) { lastMode = st.mode; st.t = 0; st.hist = []; showHoses(st.mode); }
        if (!st.paused) st.t += dt * Math.max(0.3, k);
        const t = st.t;
        const m = st.mode;
        let val = 0;
        let lpV = 0;
        let hpV = 0;
        let on = { pipe: 0, blue: 0, pump: 0, n2: 0, cyl: 0, rec: 0, rec2: 0 };
        flameO.visible = m === 0 && !st.paused;
        flameI.visible = flameO.visible;
        jMat.emissiveIntensity = 0;
        if (m === 0) {
          const jt = 20 + Math.min(1, t / 6) * 720;
          val = jt;
          jMat.emissiveIntensity = clamp((jt - 380) / 350, 0, 1.6);
          if (st.n2) on = { pipe: -1, blue: 1, n2: -1 };
          calc = { k: 'Температура шва', v: `${Math.round(jt)} °C${st.n2 ? ' · азот 3 л/мин' : ' · без азота!'}`, temp: jt, n2: st.n2, done: jt > 700 };
          lpV = st.n2 ? 0.05 : 0;
        } else if (m === 1) {
          let p = Math.min(15, t * 4);
          if (st.leak && t > 3.75) p = Math.max(0, 15 - (t - 3.75) * 0.25);
          val = p;
          lpV = p; hpV = p;
          if (t < 3.75) on = { pipe: -1, blue: 1, n2: -1 };
          const drop = st.leak && t > 3.75 ? (15 - p) : 0;
          calc = { k: 'Давление азота', v: `${p.toFixed(1)} бар${t > 3.75 ? ' · падение ' + drop.toFixed(1) : ''}`, p, drop, holding: t > 3.75 };
        } else if (m === 2) {
          let mic;
          const iso = 14;
          if (t < iso) {
            mic = 760000 * Math.exp(-t * 0.85);
            const floor = st.wet ? (t < 9 ? 1800 : 1800 - (t - 9) * 250) : 300;
            mic = Math.max(mic, st.leak ? 2500 : floor);
            on = { pipe: 1, blue: -1, pump: 1 };
          } else {
            const base = st.leak ? 2500 : (st.wet ? 600 : 300);
            const dtI = t - iso;
            if (st.leak) mic = Math.min(760000, base + dtI * 6000);
            else if (st.wet) mic = base + 1900 * (1 - Math.exp(-dtI * 0.5));
            else mic = base + 140 * (1 - Math.exp(-dtI * 0.6));
          }
          val = mic;
          lpV = -1 + mic / 760000;
          calc = { k: 'Вакуум', v: `${Math.round(mic)} мкм${t >= 14 ? ' · насос отсечён' : ''}`, mic, iso: t >= 14 };
        } else if (m === 3) {
          const g = Math.min(st.target, t * 12);
          val = g;
          lpV = g < st.target ? 1.5 + g / st.target : 0.9;
          if (g < st.target) on = { pipe: -1, blue: 1, cyl: -1 };
          calc = { k: 'Заправлено', v: `${Math.round(g)} из ${st.target} г`, g, done: g >= st.target, scale: 2450 - Math.round(g) };
        } else {
          const g = Math.min(st.target, t * 10);
          val = g;
          lpV = 4 - (g / st.target) * 4.3;
          if (g < st.target) on = { pipe: 1, blue: -1, rec: 1, rec2: 1 };
          calc = { k: 'Собрано в баллон', v: `${Math.round(g)} г из ${st.target} г`, g, p: lpV, done: g >= st.target };
        }
        Object.keys(on).forEach((n) => flow.set(n, !!on[n] && !st.paused, 1.2, on[n]));
        ['pipe', 'blue', 'pump', 'n2', 'cyl', 'rec', 'rec2'].forEach((n) => { if (on[n] === undefined) flow.set(n, false); });
        flow.update(dt, k);
        if (m === 2 && t < 14 && !st.paused) pumpFan.rotation.z -= dt * 30;
        if (m === 4 && !(calc.done) && !st.paused) recFan.rotation.z -= dt * 20;
        bubbles.forEach((x, i) => {
          const showB = m === 1 && st.leak && calc.p > 1;
          x.b.visible = showB;
          if (!showB) return;
          x.u = (x.u + dt * 0.5) % 1;
          x.b.position.set(-0.42 + Math.sin(i * 2.1) * 0.012, py + 0.015 + x.u * 0.08, pz + 0.018 + Math.cos(i * 1.7) * 0.006);
          x.b.scale.setScalar(0.6 + x.u * 0.8);
        });
        sample += dt;
        if (sample > 0.15) { sample = 0; st.hist.push(val); if (st.hist.length > 160) st.hist.shift(); }
        acc += dt;
        if (acc > 1 / 15) {
          acc = 0;
          drawDial(lp, { v: lpV, min: -1, max: 9, ticks: 5, ring: '#2563eb', title: m === 2 ? 'вакуум' : lpV.toFixed(1) + ' бар', sub: 'LP' });
          drawDial(hp, { v: hpV, min: 0, max: 30, ticks: 6, ring: '#dc2626', title: hpV.toFixed(1) + ' бар', sub: 'HP' });
          const sc = sd.c;
          sc.fillStyle = '#0b1f14'; sc.fillRect(0, 0, 220, 90);
          sc.fillStyle = '#4ade80'; sc.font = '900 50px ui-monospace,Consolas,monospace';
          sc.fillText(m === 3 ? String(calc.scale).padStart(5, ' ') : (m === 4 ? '-----' : ' 2450'), 6, 64);
          sc.font = '800 22px system-ui'; sc.fillText('г', 196, 64);
          sd.tex.needsUpdate = true;
          const c = scr.c;
          const w = scr.cv.width;
          const h = scr.cv.height;
          const bad = (m === 0 && !st.n2) || (m === 1 && st.leak && calc.holding) || (m === 2 && calc.iso && calc.mic > 1000);
          gridBg(c, w, h, SV_MODES[m], calc.v.split(' · ')[0], bad);
          const lo = [0, 0, 100, 0, 0][m];
          const hi = [800, 18, 800000, st.target * 1.1, st.target * 1.1][m];
          plot(c, 8, 44, w - 8, h - 46, st.hist, lo, hi, bad ? '#f87171' : '#4ade80', m === 2);
          if (m === 2) {
            c.strokeStyle = 'rgba(250,204,21,.6)'; c.setLineDash([6, 5]);
            const y500 = h - 46 - (Math.log10(500) - 2) / (Math.log10(800000) - 2) * (h - 90);
            c.beginPath(); c.moveTo(0, y500); c.lineTo(w, y500); c.stroke(); c.setLineDash([]);
            c.fillStyle = '#facc15'; c.font = '700 13px system-ui'; c.fillText('цель 500 мкм', w - 110, y500 - 6);
          }
          let note = '';
          if (m === 0) note = st.n2 ? (calc.done ? 'Вишнёво-красный — подавайте припой' : 'Прогрев стыка…') : 'Без азота внутри трубы образуется окалина!';
          if (m === 1) note = !calc.holding ? 'Набор давления…' : (st.leak ? 'Давление падает — ищите утечку пеной' : 'Давление держится — контур герметичен');
          if (m === 2) note = !calc.iso ? 'Насос работает…' : (st.leak ? 'Непрерывный рост — утечка' : (st.wet ? 'Рост и плато — в контуре влага' : 'Держит < 500 мкм — можно заправлять'));
          if (m === 3) note = calc.done ? 'Масса с шильдика заправлена' : 'Подача хладагента по весам…';
          if (m === 4) note = calc.done ? 'Контур пуст — можно вскрывать' : 'Станция собирает хладагент…';
          c.fillStyle = bad ? '#fca5a5' : '#cbd5e1'; c.font = '700 16px system-ui'; c.fillText(note, 10, h - 14);
          scr.tex.needsUpdate = true;
        }
      };
      ctl.update(0.05, 0);
      ctl.view = viewAround(T, root, ['part_sv_contour', 'part_sv_manifold', 'part_sv_pump', 'part_sv_scale'], [0.15, 0.75, 1.5]);
      return ctl;
    });
  }

  // ───────────── 4. No Frost: оттайка, таймер, контроллер камеры ─────────────
  function mountNoFrost(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const M = mats(T);
      const ez = -0.22;
      const ey = y0 + 0.45;

      const cbG = P.g('part_nf_cabinet');
      cbG.add(mesh(T, new T.BoxGeometry(1.0, 0.86, 0.02), std(T, 0xe2e8f0, 0.05, 0.5), 0, y0 + 0.45, -0.36));
      cbG.add(mesh(T, new T.BoxGeometry(1.0, 0.02, 0.28), std(T, 0xe2e8f0, 0.05, 0.5), 0, y0 + 0.88, -0.23));
      P.def({ id: 'part_nf_cabinet', name: 'Задняя стенка морозильной камеры', cat: 'Корпус', spec: 'Испаритель спрятан за панелью', desc: 'В No Frost испаритель закрыт панелью. Вентилятор гонит воздух камеры через испаритель, и иней нарастает только на нём, а не на стенках.', exp: [0, 0, -0.2] });

      const evG = P.g('part_nf_evap');
      const evFin = std(T, 0xd5dbe1, 0.7, 0.35);
      const ev = finCoil(T, evG, [0, ey, ez], 0.7, 0.46, 0.07, 6, M.alu, evFin, 'x', false, 0.008);
      const frostMat = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95, transparent: true, opacity: 0, depthWrite: false });
      const frost = mesh(T, new T.BoxGeometry(0.74, 0.48, 0.09), frostMat, 0, ey, ez);
      frost.castShadow = false;
      evG.add(frost);
      P.def({ id: 'part_nf_evap', name: 'Испаритель No Frost', cat: 'Испаритель', spec: 'Алюминиевые рёбра · Tкип −25…−30 °C', desc: 'Влага из воздуха камеры намерзает на рёбрах. Чем толще иней, тем хуже проходит воздух: камера перестаёт морозить, хотя компрессор работает без остановки.', exp: [0, 0.05, 0.15] });

      const htG = P.g('part_nf_heater');
      const heatMat = live(T, 0x9ca3af, 0xff3300, 0.6, 0.35);
      const heater = tube(T, [[-0.42, y0 + 0.3, ez + 0.05], [-0.38, y0 + 0.19, ez + 0.05], [0.38, y0 + 0.19, ez + 0.05], [0.4, y0 + 0.19, ez - 0.05], [-0.38, y0 + 0.19, ez - 0.05], [-0.44, y0 + 0.3, ez - 0.05]], 0.009, heatMat);
      htG.add(heater.mesh);
      P.def({ id: 'part_nf_heater', name: 'ТЭН оттайки', cat: 'Оттайка', spec: '150–300 Вт · сопротивление 180–350 Ом', desc: 'Во время оттайки ТЭН растапливает иней, вода стекает в поддон и по трубке в ванночку над компрессором. Проверка — мультиметром: обрыв показывает OL.', exp: [0, -0.12, 0.2] });

      const dtG = P.g('part_nf_dthermo');
      const dtMat = live(T, 0x1d4ed8, 0x22c55e, 0.2, 0.5);
      dtG.add(mesh(T, new T.CylinderGeometry(0.02, 0.02, 0.035, 18), dtMat, 0.28, y0 + 0.645, ez + 0.035));
      dtG.add(mesh(T, new T.BoxGeometry(0.05, 0.008, 0.03), M.steel, 0.28, y0 + 0.63, ez + 0.02));
      P.def({ id: 'part_nf_dthermo', name: 'Дефрост-термостат (биметалл)', cat: 'Оттайка', spec: 'Замкнут ниже −5 °C · размыкается при +8…+10 °C', desc: 'Стоит на трубке испарителя. Пока испаритель холодный — пропускает ток на ТЭН, когда лёд растаял и испаритель согрелся — размыкает цепь, чтобы ТЭН не грел камеру. Проверяют только охладив: в тепле он всегда разомкнут.', exp: [0.15, 0.15, 0.15] });

      const fuG = P.g('part_nf_fuse');
      const fuMat = live(T, 0xf8fafc, 0xff0000, 0.1, 0.4);
      fuG.add(mesh(T, new T.CylinderGeometry(0.012, 0.012, 0.06, 14), fuMat, -0.46, y0 + 0.36, ez + 0.05));
      P.def({ id: 'part_nf_fuse', name: 'Термопредохранитель', cat: 'Оттайка', spec: 'Одноразовый · 72–77 °C', desc: 'Защищает пластик камеры, если ТЭН не отключился вовремя. Сгорает навсегда: при обрыве его меняют и ищут причину — чаще залипший термостат или таймер.', exp: [-0.15, 0.05, 0.15] });

      const fnG = P.g('part_nf_fan');
      fnG.add(mesh(T, new T.BoxGeometry(0.08, 0.08, 0.06), M.dark, 0, y0 + 0.8, -0.32));
      const evFan = fan(T, fnG, [0, y0 + 0.8, -0.27], 0.075, 'z', M.dark);
      P.def({ id: 'part_nf_fan', name: 'Вентилятор испарителя', cat: 'Обдув', spec: '12 В DC или 220 В · стоп при оттайке и открытой двери', desc: 'Без вентилятора No Frost не работает: испаритель обрастает льдом, а камера тёплая. Во время оттайки вентилятор стоит, чтобы не гнать тёплый пар в камеру.', exp: [0, 0.15, 0.05] });

      const drG = P.g('part_nf_drain');
      drG.add(mesh(T, new T.BoxGeometry(0.86, 0.015, 0.2), std(T, 0xcbd5e1, 0.1, 0.5), 0, y0 + 0.145, ez));
      [-1, 1].forEach((sd) => drG.add(mesh(T, new T.BoxGeometry(0.86, 0.03, 0.01), std(T, 0xcbd5e1, 0.1, 0.5), 0, y0 + 0.16, ez + sd * 0.1)));
      const drain = tube(T, [[0.35, y0 + 0.14, ez + 0.05], [0.42, y0 + 0.08, 0.0], [0.5, y0 + 0.03, 0.12]], 0.01, std(T, 0x94a3b8, 0.1, 0.5));
      drG.add(drain.mesh);
      P.def({ id: 'part_nf_drain', name: 'Поддон и дренажная трубка', cat: 'Дренаж', spec: 'Вода стекает к ванночке на компрессоре и испаряется', desc: 'Забитый дренаж — лёд в поддоне и лужа под ящиками. Трубку прочищают и проверяют, что вода свободно уходит.', exp: [0, -0.15, 0.1] });

      // Таймер и контроллер
      const tmG = P.g('part_nf_timer');
      const tmx = -0.62;
      const tmy = y0 + 0.24;
      const tmz = 0.32;
      tmG.add(mesh(T, new T.BoxGeometry(0.03, tmy - y0 - 0.05, 0.03), M.dark, tmx, y0 + (tmy - y0 - 0.05) / 2, tmz - 0.03));
      const tmBody = mesh(T, new T.CylinderGeometry(0.075, 0.075, 0.05, 32), std(T, 0xe7e5e4, 0.1, 0.5), tmx, tmy, tmz);
      tmBody.rotation.x = PI / 2;
      tmG.add(tmBody);
      tmG.add(decal(T, 0.13, 0.13, 256, (c, w, h) => {
        c.fillStyle = '#f5f5f4'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, PI * 2); c.fill();
        c.fillStyle = '#1e40af'; c.beginPath(); c.moveTo(w / 2, h / 2); c.arc(w / 2, h / 2, w / 2 - 10, -PI / 2, -PI / 2 + PI * 2 * 0.06); c.fill();
        c.fillStyle = '#111827'; c.font = '800 22px system-ui'; c.textAlign = 'center'; c.fillText('DEFROST TIMER', w / 2, h * 0.72); c.fillText('6 ч / 25 мин', w / 2, h * 0.84);
      }, tmx, tmy, tmz + 0.0255));
      const tmPtr = new T.Group();
      tmPtr.position.set(tmx, tmy, tmz + 0.03);
      tmPtr.add(mesh(T, new T.BoxGeometry(0.008, 0.06, 0.006), std(T, 0xdc2626, 0.1, 0.5), 0, 0.03, 0));
      tmG.add(tmPtr);
      P.def({ id: 'part_nf_timer', name: 'Таймер оттайки', cat: 'Управление', spec: 'Клемма 1 — общий · 2 — ТЭН · 4 — компрессор · 3 — мотор таймера', desc: 'Мотор таймера крутит кулачок: 6–10 часов контакты держат компрессор, затем 20–30 минут — ТЭН. Если таймер заклинил в положении «охлаждение», оттайки нет никогда.', exp: [-0.1, 0.1, 0.2] });
      const ctG = P.g('part_nf_ctrl');
      ctG.add(mesh(T, new T.BoxGeometry(0.03, tmy - y0 - 0.05, 0.03), M.dark, tmx, y0 + (tmy - y0 - 0.05) / 2, tmz - 0.03));
      ctG.add(mesh(T, new T.BoxGeometry(0.22, 0.1, 0.06), M.black, tmx, tmy, tmz));
      const cd = screen(T, 0.19, 0.075, 380, 150);
      cd.mesh.position.set(tmx, tmy, tmz + 0.031);
      ctG.add(cd.mesh);
      P.def({ id: 'part_nf_ctrl', name: 'Контроллер камеры (тип Eliwell / Dixell)', cat: 'Управление', spec: 'SEt · Hy · IdF · dEt · MdF · Fnc', desc: 'Электронный контроллер: датчик камеры управляет компрессором, датчик испарителя завершает оттайку. На табло — температура камеры и значки компрессора, вентилятора и оттайки.', exp: [-0.1, 0.1, 0.2] });

      // Компрессор и проводка
      const cpG = P.g('part_nf_comp');
      const cpMat = live(T, 0x16181d, 0x22c55e, 0.55, 0.45);
      domeComp(T, cpG, 0.68, 0.28, 0.1, 0.15, cpMat);
      P.def({ id: 'part_nf_comp', name: 'Компрессор', cat: 'Контур', spec: 'Работает по термостату камеры', desc: 'Во время оттайки компрессор обязательно выключен — иначе ТЭН и холод работают друг против друга.', exp: [0.15, 0.05, 0.15] });
      const wG = P.g('part_nf_wires');
      const wCmp = tube(T, [[tmx + 0.05, tmy - 0.06, tmz - 0.02], [-0.3, y0 + 0.02, 0.35], [0.4, y0 + 0.02, 0.35], [0.6, y0 + 0.04, 0.28]], 0.006, std(T, 0x16a34a, 0.1, 0.5));
      const wHt = tube(T, [[tmx, tmy - 0.06, tmz - 0.03], [-0.6, y0 + 0.02, 0.0], [-0.5, y0 + 0.2, ez + 0.08], [-0.46, y0 + 0.33, ez + 0.05]], 0.006, std(T, 0xdc2626, 0.1, 0.5));
      const wFn = tube(T, [[tmx - 0.05, tmy - 0.06, tmz - 0.03], [-0.6, y0 + 0.4, -0.3], [-0.2, y0 + 0.8, -0.33], [-0.04, y0 + 0.8, -0.32]], 0.006, std(T, 0x2563eb, 0.1, 0.5));
      const wTh = tube(T, [[-0.44, y0 + 0.3, ez - 0.05], [-0.48, y0 + 0.6, ez + 0.03], [0.0, y0 + 0.69, ez + 0.04], [0.26, y0 + 0.66, ez + 0.04]], 0.004, std(T, 0xf97316, 0.1, 0.5));
      [wCmp, wHt, wFn, wTh].forEach((x) => wG.add(x.mesh));
      P.def({ id: 'part_nf_wires', name: 'Проводка оттайки', cat: 'Электрика', spec: 'Зелёный — компрессор · красный — ТЭН · синий — вентилятор', desc: 'Цепь ТЭНа последовательная: таймер или контроллер → термопредохранитель → ТЭН → дефрост-термостат. Обрыв любого звена — оттайки нет.', exp: [0, -0.05, 0] });

      // Капли воды
      const drops = [];
      const dropMat = new T.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85, roughness: 0.1 });
      for (let i = 0; i < 10; i++) {
        const d = mesh(T, new T.SphereGeometry(0.008, 8, 6), dropMat, -0.3 + i * 0.065, ey - 0.2, ez + 0.03);
        d.visible = false;
        root.add(d);
        drops.push({ d, u: (i * 0.37) % 1, x: -0.3 + i * 0.065 });
      }

      const scG = P.g('part_nf_screen');
      const scr = standScreen(T, scG, 0.62, y0 + 0.62, -0.62, 0.56, 0.36, -0.1);
      P.def({ id: 'part_nf_screen', name: 'График температуры камеры', cat: 'Диагностика', spec: 'Зелёная полоса — уставка и дифференциал · красные участки — оттайка', desc: 'Пила температуры — компрессор включается и выключается по термостату. Во время оттайки камера немного теплеет — это норма.', exp: [0, 0.2, -0.2] });

      P.register();
      const flow = makeFlow(T, root, {
        cmp: { curve: wCmp.curve, color: 0x86efac, size: 0.008, density: 8 },
        ht: { curve: wHt.curve, color: 0xfca5a5, size: 0.008, density: 8 },
        fn: { curve: wFn.curve, color: 0x93c5fd, size: 0.008, density: 8 },
        th: { curve: wTh.curve, color: 0xfdba74, size: 0.007, density: 8 },
        water: { curve: drain.curve, color: 0x38bdf8, size: 0.01, density: 12 }
      });
      const ctl = baseCtl(cfg.credit, null);
      const st = { mode: 'timer', sp: -18, diff: 3, interval: 6, dEt: 8, fault: 'none', phase: 'cool', T: -17, evT: -26, frost: 0.2, clock: 200, defClock: 0, comp: true, heater: false, hist: [], phases: [], on: true };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => {
        const newMode = o.mode && o.mode !== st.mode;
        Object.assign(st, o);
        if (newMode) { st.T = st.sp + 1; st.evT = st.T - 9; st.comp = true; }
      };
      ctl.hooks.defrost = () => { if (st.phase === 'cool') { st.phase = 'defrost'; st.defClock = 0; } };
      let calc = {};
      ctl.hooks.calc = () => calc;
      ctl.hooks.tele = () => ({ k1: 'Камера / испаритель', v1: `${st.T.toFixed(1)} / ${Math.round(st.evT)} °C`, k2: 'Режим', v2: `${calc.phaseName} · иней ${Math.round(st.frost * 100)} %` });
      ctl.hooks.studio = (f, on) => { st.on = on; const m = f > 0.5 ? 'ctrl' : 'timer'; if (m !== st.mode) { st.mode = m; st.sp = m === 'ctrl' ? 2 : -18; st.diff = m === 'ctrl' ? 2 : 3; st.T = st.sp + 1; } st.interval = 2 + Math.round((f > 0.5 ? f - 0.5 : f) * 2 * 6); };
      let sample = 0;
      let acc = 1;
      const PH = { cool: 'охлаждение', defrost: 'оттайка', drip: 'стекание' };
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        const dtm = dt * Math.max(0.2, k) * 6 * (st.on ? 1 : 0);
        const sp = st.sp;
        const diff = st.diff;
        if (st.phase === 'cool') {
          st.clock += dtm;
          st.heater = false;
          if (st.T > sp + diff) st.comp = true;
          if (st.T < sp) st.comp = false;
          const eff = 1 - st.frost * 0.8;
          if (st.comp) { st.T += dtm * (0.06 - 0.3 * eff); st.frost = Math.min(1, st.frost + dtm * 0.0011); }
          else st.T += dtm * 0.1;
          st.evT += ((st.comp ? st.T - 9 - (1 - st.frost) * 2 : st.T - 2) - st.evT) * Math.min(1, dtm * 0.3);
          if (st.clock >= st.interval * 60 && st.fault !== 'timer') { st.phase = 'defrost'; st.defClock = 0; }
        } else if (st.phase === 'defrost') {
          st.comp = false;
          st.defClock += dtm;
          const thermoClosed = st.fault !== 'thermo' && st.evT < st.dEt;
          st.heater = st.fault !== 'fuse' && thermoClosed;
          if (st.heater) {
            st.frost = Math.max(0, st.frost - dtm * 0.035);
            st.evT += dtm * (st.frost > 0.01 ? 0.25 : 2.5);
            if (st.evT > -1 && st.frost > 0.01) st.evT = Math.min(st.evT, 0);
          } else {
            st.evT += dtm * 0.12;
            st.frost = Math.max(0, st.frost - dtm * 0.002);
          }
          st.T += dtm * 0.12;
          const maxDef = 25;
          if ((st.mode === 'ctrl' && st.evT >= st.dEt) || st.defClock >= maxDef) { st.phase = 'drip'; st.defClock = 0; st.heater = false; }
        } else {
          st.comp = false;
          st.heater = false;
          st.defClock += dtm;
          st.T += dtm * 0.1;
          if (st.defClock >= 3) { st.phase = 'cool'; st.clock = 0; st.comp = true; }
        }
        st.T = clamp(st.T, -30, 25);
        const fanOn = st.on && st.phase === 'cool' && st.comp;
        if (fanOn) evFan.rotation.z -= dt * 16 * Math.max(0.3, k);
        heatMat.emissiveIntensity = st.heater ? 1.4 : 0;
        heatMat.color.setHex(st.heater ? 0xfca5a5 : 0x9ca3af);
        fuMat.emissiveIntensity = st.fault === 'fuse' ? 0.9 : 0;
        dtMat.emissiveIntensity = st.evT < st.dEt && st.fault !== 'thermo' ? 0.4 : 0;
        cpMat.emissiveIntensity = st.comp && st.on ? 0.25 : 0;
        frostMat.opacity = clamp(st.frost * 1.1, 0, 0.92);
        frost.scale.z = 0.6 + st.frost * 0.9;
        frost.scale.y = 0.9 + st.frost * 0.12;
        evFin.color.setHex(st.frost > 0.05 ? 0xeef2f7 : 0xd5dbe1);
        const melting = st.heater && st.frost > 0.01;
        drops.forEach((x) => {
          x.d.visible = melting;
          if (!melting) return;
          x.u = (x.u + dt * 1.2) % 1;
          x.d.position.set(x.x, ey - 0.22 - x.u * 0.1, ez + 0.03);
        });
        flow.set('cmp', st.on && st.comp, 1.2);
        flow.set('ht', st.heater, 1.4);
        flow.set('th', st.heater, 1.4);
        flow.set('fn', fanOn, 1);
        flow.set('water', melting || st.phase === 'drip', 0.6);
        flow.update(dt, k);
        tmPtr.rotation.z = -(st.phase === 'cool' ? (st.clock / (st.interval * 60)) * 0.94 : 0.94 + (st.defClock / 30) * 0.06) * PI * 2;
        tmG.visible = st.mode === 'timer';
        ctG.visible = st.mode === 'ctrl';
        const heaterA = st.heater ? 0.9 : 0;
        calc = { phase: st.phase, phaseName: PH[st.phase], T: st.T, evT: st.evT, frost: st.frost, comp: st.comp, heaterA, left: Math.max(0, st.interval * 60 - st.clock), defClock: st.defClock };
        sample += dt;
        if (sample > 0.2) { sample = 0; st.hist.push(st.T); st.phases.push(st.phase); if (st.hist.length > 170) { st.hist.shift(); st.phases.shift(); } }
        acc += dt;
        if (acc > 1 / 12) {
          acc = 0;
          const c = scr.c;
          const w = scr.cv.width;
          const h = scr.cv.height;
          gridBg(c, w, h, (st.mode === 'ctrl' ? 'Контроллер · ' : 'Таймер · ') + PH[st.phase], st.T.toFixed(1) + ' °C', st.fault !== 'none' && st.frost > 0.5);
          const lo = sp - 8;
          const hi = sp + 10;
          const Y = (v) => (h - 40) - (v - lo) / (hi - lo) * (h - 84);
          c.fillStyle = 'rgba(74,222,128,.15)'; c.fillRect(0, Y(sp + diff), w, Y(sp) - Y(sp + diff));
          const n = st.hist.length;
          st.phases.forEach((ph, i) => { if (ph !== 'cool') { c.fillStyle = 'rgba(248,113,113,.18)'; c.fillRect(8 + (w - 16) * i / Math.max(1, n - 1), 40, (w - 16) / 170 + 1, h - 84); } });
          plot(c, 8, 44, w - 8, h - 40, st.hist, lo, hi, '#38bdf8');
          c.fillStyle = '#cbd5e1'; c.font = '700 15px system-ui';
          c.fillText(`Испаритель ${Math.round(st.evT)} °C · иней ${Math.round(st.frost * 100)} % · ТЭН ${heaterA ? 'вкл' : 'выкл'}`, 10, h - 14);
          scr.tex.needsUpdate = true;
          if (st.mode === 'ctrl') {
            const d = cd.c;
            d.fillStyle = '#05070a'; d.fillRect(0, 0, 380, 150);
            d.fillStyle = '#ef4444'; d.font = '900 84px ui-monospace,Consolas,monospace';
            d.fillText((st.phase === 'cool' ? st.T.toFixed(1) : 'dEF').padStart(5, ' '), 10, 98);
            d.font = '800 22px system-ui';
            [['КОМП', st.comp], ['ВЕНТ', fanOn], ['ОТТ', st.phase !== 'cool']].forEach(([txt, onx], i) => { d.fillStyle = onx ? '#fbbf24' : '#334155'; d.fillText(txt, 14 + i * 120, 138); });
            cd.tex.needsUpdate = true;
          }
        }
      };
      ctl.update(0.05, 0);
      ctl.view = viewAround(T, root, ['part_nf_evap', 'part_nf_timer', 'part_nf_comp', 'part_nf_screen'], [0.15, 0.6, 1.5]);
      return ctl;
    });
  }

  // ───────────── 5. Сплит-система / тепловой насос / чиллер ─────────────
  function mountHeatPump(api, cfg, isDisposed) {
    const T = api.THREE;
    return procedural(isDisposed, api, () => {
      const root = api.root;
      hidePost(root);
      const P = makeParts(api);
      const y0 = BASE;
      const M = mats(T);
      const copC = tc(T, 0xc2703d);
      const whiteC = tc(T, 0xf8fafc);
      const aluC = tc(T, 0xd5dbe1);
      const ox = 0.5;
      const oz = -0.05;

      // Наружный блок
      const caseG = P.g('part_hp_case');
      const caseMat = std(T, 0xe5e7eb, 0.2, 0.45);
      caseG.add(mesh(T, new T.BoxGeometry(0.76, 0.54, 0.3), caseMat, ox, y0 + 0.3, oz));
      [[-0.3, -0.12], [0.3, -0.12], [-0.3, 0.12], [0.3, 0.12]].forEach(([dx, dz]) => caseG.add(mesh(T, new T.BoxGeometry(0.06, 0.03, 0.06), M.dark, ox + dx, y0 + 0.015, oz + dz)));
      for (let i = 1; i <= 4; i++) { const r = new T.Mesh(new T.TorusGeometry(0.045 * i, 0.004, 6, 40), M.dark); r.position.set(ox - 0.13, y0 + 0.3, oz + 0.153); caseG.add(r); }
      P.def({ id: 'part_hp_case', name: 'Корпус наружного блока', cat: 'Наружный блок', spec: 'Решётка вентилятора · отсек компрессора справа', desc: 'Снимите корпус («Рентген»), чтобы увидеть компрессор, 4-ходовой клапан и теплообменник.', exp: [0, 0.35, 0.2], shell: true });
      const ocG = P.g('part_hp_ocoil');
      const ocTube = live(T, 0xc2703d, 0xff4d00, 0.9, 0.3);
      const ocFin = std(T, 0xd5dbe1, 0.7, 0.35);
      const oc = finCoil(T, ocG, [ox - 0.06, y0 + 0.3, oz - 0.12], 0.58, 0.44, 0.04, 6, ocTube, ocFin, 'x', false, 0.007);
      P.def({ id: 'part_hp_ocoil', name: 'Наружный теплообменник', cat: 'Наружный блок', spec: 'Охлаждение — конденсатор · обогрев — испаритель', desc: 'Летом отдаёт тепло улице, зимой забирает его у холодного воздуха. В обогреве при уличной температуре около 0 °C на нём нарастает иней — нужна оттайка.', exp: [0, 0, -0.2] });
      const ofG = P.g('part_hp_fan');
      const oFan = fan(T, ofG, [ox - 0.13, y0 + 0.3, oz + 0.06], 0.19, 'z', M.dark);
      P.def({ id: 'part_hp_fan', name: 'Вентилятор наружного блока', cat: 'Наружный блок', spec: 'EC-двигатель · стоп при оттайке', desc: 'Скорость регулирует плата по давлению конденсации. Зимой в режиме охлаждения его притормаживают, чтобы давление не упало слишком низко.', exp: [0, 0, 0.3] });
      const cmG = P.g('part_hp_comp');
      cmG.add(mesh(T, new T.CylinderGeometry(0.065, 0.065, 0.24, 28), std(T, 0x16181d, 0.55, 0.45), ox + 0.27, y0 + 0.16, oz + 0.02));
      cmG.add(mesh(T, new T.CylinderGeometry(0.038, 0.038, 0.17, 22), std(T, 0x16181d, 0.55, 0.45), ox + 0.18, y0 + 0.14, oz + 0.06));
      cmG.add(tube(T, [[ox + 0.18, y0 + 0.23, oz + 0.06], [ox + 0.2, y0 + 0.27, oz + 0.04], [ox + 0.25, y0 + 0.26, oz + 0.02]], 0.007, M.copper).mesh);
      P.def({ id: 'part_hp_comp', name: 'Роторный инверторный компрессор с отделителем жидкости', cat: 'Наружный блок', spec: 'R410A / R32 · инвертор', desc: 'Отделитель жидкости (баночка рядом) ловит жидкий хладагент перед компрессором — особенно важно после оттайки.', exp: [0.25, 0, 0.15] });
      const vG = P.g('part_hp_4way');
      const vx = ox + 0.2;
      const vy = y0 + 0.44;
      const vz = oz + 0.05;
      const vBody = mesh(T, new T.CylinderGeometry(0.026, 0.026, 0.13, 22), new T.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.8, roughness: 0.3, transparent: true, opacity: 0.55 }), vx, vy, vz);
      vBody.rotation.z = PI / 2;
      vG.add(vBody);
      const slider = mesh(T, new T.CylinderGeometry(0.02, 0.02, 0.05, 16), std(T, 0xdc2626, 0.3, 0.4), vx, vy, vz);
      slider.rotation.z = PI / 2;
      vG.add(slider);
      const solMat = live(T, 0x111827, 0x22d3ee, 0.2, 0.5);
      vG.add(mesh(T, new T.BoxGeometry(0.045, 0.05, 0.045), solMat, vx + 0.02, vy + 0.05, vz));
      [-0.035, 0, 0.035].forEach((dx) => vG.add(mesh(T, new T.CylinderGeometry(0.008, 0.008, 0.05, 10), M.copper, vx + dx, vy - 0.045, vz)));
      vG.add(mesh(T, new T.CylinderGeometry(0.008, 0.008, 0.05, 10), M.copper, vx, vy + 0.045, vz - 0.02));
      P.def({ id: 'part_hp_4way', name: 'Четырёхходовой клапан', cat: 'Наружный блок', spec: 'Соленоид 220 В · золотник (красный) переключает потоки', desc: 'Нагнетание компрессора всегда приходит сверху. Золотник направляет его либо в наружный теплообменник (охлаждение), либо во внутренний (обогрев). У большинства моделей катушка под напряжением в обогреве.', exp: [0.1, 0.2, 0.2] });
      const svG = P.g('part_hp_valves');
      [y0 + 0.1, y0 + 0.17].forEach((y, i) => svG.add(mesh(T, new T.BoxGeometry(0.05, 0.045, 0.045), M.brass, ox + 0.41, y, oz + 0.05 - i * 0.06)));
      P.def({ id: 'part_hp_valves', name: 'Сервисные вентили', cat: 'Наружный блок', spec: 'Тонкий — жидкость · толстый — газ', desc: 'Наружный блок приходит заправленным. Трассу и внутренний блок вакуумируют через порт на газовом вентиле и только потом открывают вентили шестигранником.', exp: [0.2, 0, 0.1] });

      // Внутренний блок
      const wallG = P.g('part_hp_wall');
      wallG.add(mesh(T, new T.BoxGeometry(0.8, 0.62, 0.02), std(T, 0xcbd5e1, 0.05, 0.8), -0.5, y0 + 0.36, -0.55));
      P.def({ id: 'part_hp_wall', name: 'Стена помещения', cat: 'Монтаж', spec: '', desc: 'Внутренний блок вешают на монтажную пластину строго по уровню с небольшим уклоном к дренажу.', exp: [0, 0, -0.1] });
      const inG = P.g('part_hp_indoor');
      const iy = y0 + 0.55;
      const iz = -0.44;
      inG.add(mesh(T, new T.BoxGeometry(0.66, 0.2, 0.18), std(T, 0xf8fafc, 0.05, 0.35), -0.5, iy, iz));
      const louver = new T.Group();
      louver.position.set(-0.5, iy - 0.09, iz + 0.09);
      louver.add(mesh(T, new T.BoxGeometry(0.6, 0.008, 0.06), std(T, 0xe2e8f0, 0.05, 0.4), 0, 0, 0.03));
      inG.add(louver);
      P.def({ id: 'part_hp_indoor', name: 'Внутренний блок', cat: 'Внутренний блок', spec: 'Корпус и жалюзи', desc: 'Жалюзи направляют поток: в охлаждении — горизонтально, в обогреве — вниз.', exp: [0, 0.15, 0.2], shell: true });
      const icG = P.g('part_hp_icoil');
      const icTube = live(T, 0xc2703d, 0xff4d00, 0.9, 0.3);
      const icFin = std(T, 0xd5dbe1, 0.7, 0.35);
      const ic = finCoil(T, icG, [-0.5, iy + 0.03, iz - 0.02], 0.56, 0.12, 0.05, 3, icTube, icFin, 'x', false, 0.006);
      P.def({ id: 'part_hp_icoil', name: 'Внутренний теплообменник', cat: 'Внутренний блок', spec: 'Охлаждение — испаритель · обогрев — конденсатор', desc: 'Конденсат с него стекает в поддон и по дренажу на улицу. В обогреве тёплый воздух подаётся только после прогрева теплообменника.', exp: [0, 0.05, 0.25] });
      const ifG = P.g('part_hp_ifan');
      const tang = new T.Group();
      tang.position.set(-0.5, iy - 0.04, iz + 0.03);
      ifG.add(tang);
      const blades = new T.InstancedMesh(new T.BoxGeometry(0.58, 0.004, 0.012), std(T, 0x94a3b8, 0.2, 0.5), 16);
      const dm = new T.Object3D();
      for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; dm.position.set(0, Math.cos(a) * 0.03, Math.sin(a) * 0.03); dm.rotation.set(a + 0.4, 0, 0); dm.updateMatrix(); blades.setMatrixAt(i, dm.matrix); }
      blades.instanceMatrix.needsUpdate = true;
      tang.add(blades);
      P.def({ id: 'part_hp_ifan', name: 'Тангенциальный вентилятор', cat: 'Внутренний блок', spec: 'Длинная «беличья клетка»', desc: 'Грязная крыльчатка гонит меньше воздуха — падает производительность, а в охлаждении испаритель может обмёрзнуть.', exp: [0, -0.1, 0.25] });

      // Межблочная трасса
      const trG = P.g('part_hp_lines');
      const gasM = std(T, 0xc2703d, 0.9, 0.3);
      const gas = tube(T, [[ox + 0.43, y0 + 0.17, oz - 0.01], [ox + 0.5, y0 + 0.12, -0.25], [ox + 0.2, y0 + 0.04, -0.4], [-0.05, y0 + 0.04, -0.45], [-0.12, y0 + 0.3, -0.48], [-0.17, iy + 0.02, iz - 0.03]], 0.011, gasM);
      const liq = tube(T, [[ox + 0.43, y0 + 0.1, oz + 0.05], [ox + 0.54, y0 + 0.08, -0.22], [ox + 0.2, y0 + 0.025, -0.36], [-0.05, y0 + 0.025, -0.41], [-0.1, y0 + 0.28, -0.45], [-0.17, iy - 0.03, iz]], 0.007, gasM);
      trG.add(gas.mesh, liq.mesh);
      P.def({ id: 'part_hp_lines', name: 'Межблочная трасса', cat: 'Монтаж', spec: 'Газ 3/8"–1/2" · жидкость 1/4" · в изоляции', desc: 'Заводская заправка обычно рассчитана на 5–7 м трассы. Длиннее — дозаправка по паспорту, например 20 г на каждый метр сверх нормы.', exp: [0, -0.05, 0.1] });

      // Гидромодуль: пластинчатый теплообменник, насос, бак, фанкойл
      const hxG = P.g('part_hp_hydro');
      const hxx = -0.35;
      const hxy = y0 + 0.2;
      const hxz = -0.05;
      for (let i = 0; i < 14; i++) hxG.add(mesh(T, new T.BoxGeometry(0.007, 0.26, 0.09), std(T, i % 2 ? 0xcbd5e1 : 0x94a3b8, 0.8, 0.3), hxx - 0.06 + i * 0.009, hxy, hxz));
      [-1, 1].forEach((sd) => hxG.add(mesh(T, new T.BoxGeometry(0.012, 0.29, 0.11), M.steel, hxx + sd * 0.07, hxy, hxz)));
      const pumpM = mesh(T, new T.CylinderGeometry(0.045, 0.045, 0.1, 22), std(T, 0x16a34a, 0.3, 0.45), -0.66, y0 + 0.07, 0.18);
      pumpM.rotation.z = PI / 2;
      hxG.add(pumpM);
      hxG.add(mesh(T, new T.CylinderGeometry(0.035, 0.035, 0.05, 18), M.steel, -0.6, y0 + 0.07, 0.18));
      hxG.add(mesh(T, new T.CylinderGeometry(0.065, 0.065, 0.18, 24), std(T, 0xdc2626, 0.3, 0.4), -0.82, y0 + 0.13, -0.15));
      const fcx = -0.38;
      const fcz = 0.42;
      hxG.add(mesh(T, new T.BoxGeometry(0.5, 0.22, 0.1), std(T, 0xf1f5f9, 0.05, 0.4), fcx, y0 + 0.13, fcz));
      for (let i = 0; i < 12; i++) hxG.add(mesh(T, new T.BoxGeometry(0.006, 0.12, 0.01), M.grey, fcx - 0.2 + i * 0.036, y0 + 0.17, fcz + 0.051));
      const wSup = tube(T, [[hxx + 0.07, hxy + 0.1, hxz + 0.05], [hxx + 0.1, hxy + 0.1, 0.15], [fcx + 0.24, y0 + 0.13, fcz - 0.05]], 0.01, std(T, 0x64748b, 0.6, 0.4));
      const wRet = tube(T, [[fcx - 0.24, y0 + 0.13, fcz - 0.05], [-0.7, y0 + 0.07, 0.3], [-0.6, y0 + 0.07, 0.18], [-0.5, y0 + 0.07, 0.1], [hxx - 0.07, hxy - 0.1, hxz + 0.05]], 0.01, std(T, 0x64748b, 0.6, 0.4));
      const gasW = tube(T, [[ox + 0.43, y0 + 0.17, oz - 0.01], [ox + 0.48, y0 + 0.12, -0.25], [0.1, y0 + 0.05, -0.3], [hxx + 0.07, hxy + 0.1, hxz - 0.05]], 0.011, gasM);
      const liqW = tube(T, [[ox + 0.43, y0 + 0.1, oz + 0.05], [ox + 0.4, y0 + 0.04, 0.2], [0.05, y0 + 0.03, 0.1], [hxx + 0.07, hxy - 0.1, hxz - 0.05]], 0.007, gasM);
      [wSup, wRet, gasW, liqW].forEach((x) => hxG.add(x.mesh));
      P.def({ id: 'part_hp_hydro', name: 'Гидромодуль: пластинчатый теплообменник, насос, бак, фанкойл', cat: 'Гидравлика', spec: 'Вода или гликоль 30–40 % · реле протока · расширительный бак', desc: 'Хладагент греет или охлаждает воду в пластинчатом теплообменнике, насос гонит её к фанкойлам или тёплому полу. Без протока вода в теплообменнике замерзает за минуты и рвёт пластины — поэтому реле протока и датчик на выходе воды обязательны.', exp: [-0.15, 0.1, 0.15] });

      P.register();
      const flow = makeFlow(T, root, {
        oc: { curve: oc.tube.curve, color: 0xf97316, size: 0.01, density: 5 },
        ic: { curve: ic.tube.curve, color: 0x38bdf8, size: 0.009, density: 6 },
        gas: { curve: gas.curve, color: 0x22d3ee, size: 0.012, density: 8 },
        liq: { curve: liq.curve, color: 0xfacc15, size: 0.01, density: 8 },
        gasW: { curve: gasW.curve, color: 0x22d3ee, size: 0.012, density: 8 },
        liqW: { curve: liqW.curve, color: 0xfacc15, size: 0.01, density: 8 },
        sup: { curve: wSup.curve, color: 0x60a5fa, size: 0.013, density: 9 },
        ret: { curve: wRet.curve, color: 0x60a5fa, size: 0.013, density: 9 }
      });
      const air = makeFlow(T, root, {
        a1: { curve: new T.CatmullRomCurve3([new T.Vector3(-0.68, iy - 0.1, iz + 0.12), new T.Vector3(-0.7, iy - 0.2, iz + 0.4), new T.Vector3(-0.72, iy - 0.3, iz + 0.75)]), color: 0x93c5fd, size: 0.012, density: 6 },
        a2: { curve: new T.CatmullRomCurve3([new T.Vector3(-0.5, iy - 0.1, iz + 0.12), new T.Vector3(-0.5, iy - 0.2, iz + 0.4), new T.Vector3(-0.5, iy - 0.3, iz + 0.75)]), color: 0x93c5fd, size: 0.012, density: 6 },
        a3: { curve: new T.CatmullRomCurve3([new T.Vector3(-0.32, iy - 0.1, iz + 0.12), new T.Vector3(-0.3, iy - 0.2, iz + 0.4), new T.Vector3(-0.28, iy - 0.3, iz + 0.75)]), color: 0x93c5fd, size: 0.012, density: 6 },
        o1: { curve: new T.CatmullRomCurve3([new T.Vector3(ox - 0.13, y0 + 0.3, oz + 0.17), new T.Vector3(ox - 0.13, y0 + 0.33, oz + 0.45), new T.Vector3(ox - 0.1, y0 + 0.36, oz + 0.7)]), color: 0xfdba74, size: 0.012, density: 6 }
      });
      const ctl = baseCtl(cfg.credit, null);
      const st = { variant: 'split', mode: 'cool', amb: 30, defrost: false, frost: 0, noflow: false, on: true, t: 0, slide: -1 };
      ctl.hooks.state = st;
      ctl.hooks.set = (o) => Object.assign(st, o);
      let calc = {};
      ctl.hooks.calc = () => calc;
      ctl.hooks.tele = () => ({ k1: st.defrost ? 'Оттайка' : (st.mode === 'heat' ? 'Обогрев' : 'Охлаждение'), v1: `улица ${Math.round(st.amb)} °C · COP ${calc.cop ? calc.cop.toFixed(1) : '—'}`, k2: 'Tкип / Tконд', v2: `${Math.round(calc.Te)} / ${Math.round(calc.Tc)} °C` });
      ctl.hooks.studio = (f, on) => { st.mode = on ? 'heat' : 'cool'; st.amb = Math.round(-15 + (f > 0.5 ? (f - 0.5) * 2 : f * 2) * 50); st.variant = f > 0.5 ? 'water' : 'split'; };
      ctl.update = (dt, s) => {
        const k = s === undefined ? 1 : s;
        st.t += dt;
        const water = st.variant === 'water';
        const heat = st.mode === 'heat';
        if (heat && !st.defrost && st.amb < 7) st.frost = Math.min(1, st.frost + dt * Math.max(0.3, k) * 0.025 * (7 - st.amb) / 10);
        if (!heat) st.frost = Math.max(0, st.frost - dt * 0.2);
        if (st.defrost) { st.frost = Math.max(0, st.frost - dt * Math.max(0.3, k) * 0.12); if (st.frost <= 0 && st.autoEnd !== false) st.defrost = false; }
        const revCool = !heat || st.defrost;
        let Te;
        let Tc;
        let alarm = '';
        if (!revCool) { Te = st.amb - 8 - st.frost * 6; Tc = water ? 48 : 44; } else if (st.defrost) { Te = -2; Tc = 15; } else { Te = water ? 2 : 7; Tc = st.amb + 13; }
        const freeze = water && revCool && !st.defrost && st.noflow;
        if (freeze) { alarm = 'Нет протока воды — защита от замерзания, компрессор стоп'; Te = -8; }
        const running = st.on && !freeze;
        const cop = running ? clamp((!revCool ? (Tc + 273.15) : (Te + 273.15)) / Math.max(5, Tc - Te) * 0.42 * (1 - st.frost * 0.35), 1, 7) : 0;
        calc = { Te, Tc, Pe: gaugeP('R410A', Te), Pc: gaugeP('R410A', Tc), cop: st.defrost ? 0 : cop, alarm, water, heat, defrost: st.defrost, frost: st.frost, wOut: water ? (revCool ? 7 : 45) : null, wIn: water ? (revCool ? 12 : 40) : null };
        // 4-ходовой клапан
        const target = revCool ? -1 : 1;
        st.slide += (target - st.slide) * Math.min(1, dt * 5);
        slider.position.x = vx + st.slide * 0.03;
        solMat.emissiveIntensity = revCool ? 0 : 0.8;
        // Цвета теплообменников
        ocTube.emissiveIntensity = running && revCool && !st.defrost ? 0.35 : (st.defrost ? 0.2 : 0);
        ocFin.color.copy(aluC).lerp(whiteC, clamp(st.frost * 1.1, 0, 0.95));
        ocTube.color.copy(copC).lerp(whiteC, clamp(st.frost, 0, 0.8));
        icTube.emissiveIntensity = running && !revCool ? 0.35 : 0;
        icFin.color.copy(aluC).lerp(whiteC, running && revCool && !st.defrost ? 0.25 : 0);
        // Видимость вариантов
        [inG, icG, ifG, trG, wallG].forEach((g) => { g.visible = !water; });
        hxG.visible = water;
        // Потоки: охлаждение — горячий пар в наружный, жидкость к внутреннему, холодный пар обратно
        const dir = revCool ? 1 : -1;
        flow.set('oc', running, 1, dir);
        flow.color('oc', revCool ? 0xf97316 : 0x38bdf8);
        flow.set('ic', running && !water, 1, -dir);
        flow.color('ic', revCool ? 0x38bdf8 : 0xf97316);
        flow.set('liq', running && !water, 1, dir);
        flow.set('gas', running && !water, 1.2, -dir);
        flow.color('gas', revCool ? 0x22d3ee : 0xef4444);
        flow.set('liqW', running && water, 1, -dir);
        flow.set('gasW', running && water, 1.2, dir);
        flow.color('gasW', revCool ? 0x22d3ee : 0xef4444);
        const pumpOn = water && st.on && !st.noflow;
        flow.set('sup', pumpOn, 1.3);
        flow.set('ret', pumpOn, 1.3);
        flow.color('sup', revCool ? 0x60a5fa : 0xf87171);
        flow.color('ret', revCool ? 0x93c5fd : 0xfca5a5);
        flow.update(dt, k);
        const fanOn = running && !st.defrost;
        if (fanOn) { oFan.rotation.z -= dt * 14 * Math.max(0.3, k); tang.rotation.x -= dt * 20 * Math.max(0.3, k); }
        louver.rotation.x = fanOn ? (revCool ? 0.25 : 0.9) : 0;
        ['a1', 'a2', 'a3'].forEach((n) => { air.set(n, fanOn && !water, 1); air.color(n, revCool ? 0x93c5fd : 0xfca5a5); });
        air.set('o1', fanOn, 1);
        air.color('o1', revCool ? 0xfdba74 : 0x93c5fd);
        air.update(dt, k);
      };
      ctl.update(0.05, 0);
      ctl.view = viewAround(T, root, ['part_hp_case', 'part_hp_indoor', 'part_hp_wall'], [0.15, 0.55, 1.5]);
      return ctl;
    });
  }

  const reg = window.AMKMechReal.register;
  reg('cycle', { custom: mountCycle, credit: 'Процедурная модель: компрессор, конденсатор, фильтр-осушитель, ЭРВ, испаритель, манометры, диаграмма p–h' });
  reg('compressor', { custom: mountCompressor, credit: 'Процедурная модель: мотор-компрессор в разрезе, пусковое реле, клицон, плата IPM, мультиметр' });
  reg('service', { custom: mountService, credit: 'Процедурная модель: коллектор, вакуумный насос, азот, весы, станция эвакуации, горелка' });
  reg('nofrost', { custom: mountNoFrost, credit: 'Процедурная модель: испаритель No Frost, ТЭН, термостат, термопредохранитель, таймер, контроллер' });
  reg('heatpump', { custom: mountHeatPump, credit: 'Процедурная модель: наружный блок с 4-ходовым клапаном, внутренний блок, гидромодуль и фанкойл' });
})();
