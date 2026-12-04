/**
 * AMK SkillHub · Pro 3D Workshop Models — Studio PBR Edition (Three.js r128)
 * Все 25 детализированных анимированных PBR 3D-сборок для симулятора и уроков
 * (Автомеханика 5, Автоэлектрика 5, HVAC 5, Графдизайн 5, IT/Веб-дизайн 5).
 * Использует честный sRGB -> Linear PBR, процедурные карты металла/меди/карбона,
 * калиброванные шкалы манометров/осциллографов и реальные мягкие тени.
 */
window.AMKProWorkshop25 = (function () {
  'use strict';

  function srgb(T, hex) {
    const c = new T.Color(hex);
    if (typeof c.convertSRGBToLinear === 'function') c.convertSRGBToLinear();
    return c;
  }

  function rBox(T, w, h, d, r, mat) {
    const s = new T.Shape();
    const x = -w / 2, y = -h / 2, rad = Math.min(r || 0.03, w * 0.38, h * 0.38);
    s.moveTo(x + rad, y);
    s.lineTo(x + w - rad, y);
    s.quadraticCurveTo(x + w, y, x + w, y + rad);
    s.lineTo(x + w, y + h - rad);
    s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    s.lineTo(x + rad, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - rad);
    s.lineTo(x, y + rad);
    s.quadraticCurveTo(x, y, x + rad, y);
    const geo = new T.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: Math.min(0.016, d * 0.22),
      bevelSize: Math.min(0.013, rad * 0.42),
      bevelSegments: 2,
      curveSegments: 6,
    });
    geo.center();
    const m = new T.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function addBolts(T, parent, coords, mat, radius) {
    const r = radius || 0.025;
    coords.forEach(([bx, by, bz]) => {
      const bolt = new T.Mesh(new T.CylinderGeometry(r, r, 0.03, 6), mat);
      bolt.position.set(bx, by, bz);
      bolt.castShadow = true;
      parent.add(bolt);
    });
  }

  function makeLabelTex(T, title, sub, bg, fg, extraLines) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0, bg || '#06121c');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = fg || '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 240);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(8, 8, 496, 52);
    ctx.fillStyle = fg || '#38bdf8';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(title, 24, 44);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 21px monospace';
    ctx.fillText(sub || '', 24, 102);
    if (Array.isArray(extraLines)) {
      extraLines.forEach((ln, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? '#94a3b8' : '#34d399';
        ctx.font = 'bold 17px monospace';
        ctx.fillText(ln, 24, 146 + idx * 34);
      });
    }
    const tex = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function makeGaugeTex(T, accentHex, value, unit, needleAngle) {
    if (window.AMKStudioPBR && window.AMKStudioPBR.makeGaugeDialTex) {
      return window.AMKStudioPBR.makeGaugeDialTex(T, accentHex, value, unit, needleAngle);
    }
    return makeLabelTex(T, value, unit, '#0f172a', accentHex);
  }

  function mats(T) {
    const pbr = window.AMKStudioPBR;
    const brushed = pbr ? pbr.makeBrushedMetalMaps(T, '#cbd5e1') : {};
    const castBump = pbr ? pbr.makeCastMetalBump(T) : null;
    const copperMaps = pbr ? pbr.makeCopperWindingMaps(T) : {};
    const carbon = pbr ? pbr.makeCarbonMaps(T) : {};

    return {
      alu: new T.MeshStandardMaterial({ color: srgb(T, 0xcbd5e1), map: brushed.map || null, bumpMap: brushed.bumpMap || null, bumpScale: 0.008, roughness: 0.24, metalness: 0.88 }),
      darkSteel: new T.MeshStandardMaterial({ color: srgb(T, 0x263244), bumpMap: castBump, bumpScale: 0.012, roughness: 0.42, metalness: 0.72 }),
      carbon: new T.MeshStandardMaterial({ color: srgb(T, 0x1e293b), map: carbon.map || null, roughness: 0.36, metalness: 0.45 }),
      chrome: new T.MeshStandardMaterial({ color: srgb(T, 0xf1f5f9), roughness: 0.11, metalness: 0.96 }),
      copper: new T.MeshStandardMaterial({ color: srgb(T, 0xd97706), map: copperMaps.map || null, bumpMap: copperMaps.bumpMap || null, bumpScale: 0.01, roughness: 0.25, metalness: 0.92 }),
      exhaustBronze: new T.MeshStandardMaterial({ color: srgb(T, 0x9a4a16), bumpMap: castBump, bumpScale: 0.014, roughness: 0.36, metalness: 0.82 }),
      rubber: new T.MeshStandardMaterial({ color: srgb(T, 0x131926), roughness: 0.78, metalness: 0.08 }),
      siliconeBlue: new T.MeshPhysicalMaterial({ color: srgb(T, 0x0284c7), roughness: 0.28, metalness: 0.05, clearcoat: 0.7 }),
      whiteGloss: new T.MeshPhysicalMaterial({ color: srgb(T, 0xf1f5f9), roughness: 0.16, metalness: 0.05, clearcoat: 0.85 }),
      redCaliper: new T.MeshPhysicalMaterial({ color: srgb(T, 0xdc2626), roughness: 0.20, metalness: 0.32, clearcoat: 0.9 }),
      hvOrange: new T.MeshPhysicalMaterial({ color: srgb(T, 0xf97316), roughness: 0.26, metalness: 0.18, clearcoat: 0.65 }),
      pinkTank: new T.MeshPhysicalMaterial({ color: srgb(T, 0xdb2777), roughness: 0.22, metalness: 0.22, clearcoat: 0.75 }),
      indigoMat: new T.MeshPhysicalMaterial({ color: srgb(T, 0x4f46e5), roughness: 0.25, metalness: 0.35, clearcoat: 0.65 }),
      cyanGlow: new T.MeshStandardMaterial({ color: srgb(T, 0x38bdf8), emissive: srgb(T, 0x0ea5e9), emissiveIntensity: 1.5, roughness: 0.2 }),
      greenGlow: new T.MeshStandardMaterial({ color: srgb(T, 0x34d399), emissive: srgb(T, 0x10b981), emissiveIntensity: 1.4, roughness: 0.2 }),
      amberGlow: new T.MeshStandardMaterial({ color: srgb(T, 0xfbbf24), emissive: srgb(T, 0xf59e0b), emissiveIntensity: 1.4, roughness: 0.2 }),
      glass: new T.MeshPhysicalMaterial({ color: srgb(T, 0x93c5fd), transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0.08, clearcoat: 1.0 }),
    };
  }

  // ==================== 1. АВТОМЕХАНИКА (5) ====================
  function buildMechTurbo(T, m) {
    const g = new T.Group();
    // Front-mount aluminum intercooler core + cast end tanks + cooling fins
    const ic = rBox(T, 1.56, 0.56, 0.24, 0.03, m.alu);
    ic.position.set(0, 0.34, 0.72);
    g.add(ic);
    [-0.86, 0.86].forEach((tx) => {
      const tank = rBox(T, 0.20, 0.58, 0.28, 0.06, m.chrome);
      tank.position.set(tx, 0.34, 0.72);
      g.add(tank);
    });
    for (let i = -5; i <= 5; i++) {
      const fin = new T.Mesh(new T.BoxGeometry(1.48, 0.018, 0.26), m.darkSteel);
      fin.position.set(0, 0.34 + i * 0.044, 0.72);
      g.add(fin);
    }
    // Cold-side compressor snail (polished chrome) + Hot-side cast turbine snail (bronze)
    const cold = new T.Mesh(new T.TorusGeometry(0.40, 0.17, 24, 42), m.chrome);
    cold.position.set(-0.42, 1.08, 0); cold.rotation.y = Math.PI / 2; g.add(cold);
    const coldBell = new T.Mesh(new T.CylinderGeometry(0.24, 0.28, 0.18, 28), m.chrome);
    coldBell.rotation.z = Math.PI / 2; coldBell.position.set(-0.56, 1.08, 0); g.add(coldBell);

    const hot = new T.Mesh(new T.TorusGeometry(0.38, 0.16, 24, 42), m.exhaustBronze);
    hot.position.set(0.42, 1.08, 0); hot.rotation.y = Math.PI / 2; g.add(hot);
    // V-band clamp ring
    const vband = new T.Mesh(new T.TorusGeometry(0.24, 0.032, 12, 32), m.alu);
    vband.rotation.y = Math.PI / 2; vband.position.set(0.22, 1.08, 0); g.add(vband);

    // Oil-cooled CHRA center cartridge + oil feed flange
    const chra = new T.Mesh(new T.CylinderGeometry(0.19, 0.19, 0.62, 28), m.darkSteel);
    chra.rotation.z = Math.PI / 2; chra.position.set(0, 1.08, 0); g.add(chra);
    const oilFeed = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.24, 14), m.copper);
    oilFeed.position.set(0, 1.32, 0); g.add(oilFeed);

    // Pneumatic Wastegate Actuator + Rod
    const wgCan = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.18, 20), m.copper);
    wgCan.position.set(-0.12, 1.50, 0.22); g.add(wgCan);
    const wgRod = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.44, 10), m.chrome);
    wgRod.rotation.z = -1.2; wgRod.position.set(0.12, 1.38, 0.22); g.add(wgRod);

    // 10-blade billet compressor wheel
    const wheel = new T.Group(); wheel.position.set(-0.62, 1.08, 0);
    wheel.add(new T.Mesh(new T.ConeGeometry(0.08, 0.12, 18), m.chrome).rotateZ(Math.PI / 2));
    for (let b = 0; b < 10; b++) {
      const a = (b / 10) * Math.PI * 2;
      const blade = new T.Mesh(new T.BoxGeometry(0.028, 0.22, 0.045), b % 2 === 0 ? m.cyanGlow : m.alu);
      blade.position.set(0, Math.cos(a) * 0.11, Math.sin(a) * 0.11);
      blade.rotation.x = a; blade.rotation.y = 0.28; wheel.add(blade);
    }
    g.add(wheel);

    // Charge pipe with blue silicone coupler
    const pipeCurve = new T.CatmullRomCurve3([
      new T.Vector3(-0.42, 1.48, 0), new T.Vector3(-0.78, 1.24, 0.44), new T.Vector3(-0.86, 0.56, 0.72),
    ]);
    g.add(new T.Mesh(new T.TubeGeometry(pipeCurve, 32, 0.075, 16, false), m.alu));
    const coupler = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.16, 20), m.siliconeBlue);
    coupler.position.set(-0.86, 0.64, 0.72); g.add(coupler);

    // Exhaust downpipe
    const exCurve = new T.CatmullRomCurve3([
      new T.Vector3(0.42, 1.44, 0), new T.Vector3(0.75, 1.18, -0.35), new T.Vector3(0.78, 0.25, -0.45),
    ]);
    g.add(new T.Mesh(new T.TubeGeometry(exCurve, 28, 0.085, 16, false), m.exhaustBronze));

    return { group: g, tick: (t, spd) => { wheel.rotation.x = t * 7.5 * spd; } };
  }

  function buildMechCylinder(T, m) {
    const g = new T.Group();
    const pan = rBox(T, 1.62, 0.16, 0.98, 0.04, m.darkSteel);
    pan.position.set(0, 0.10, 0); g.add(pan);
    const block = rBox(T, 1.54, 0.96, 0.88, 0.05, m.glass);
    block.position.set(0, 0.88, 0); g.add(block);
    const head = rBox(T, 1.58, 0.18, 0.92, 0.03, m.alu);
    head.position.set(0, 1.46, 0); g.add(head);
    const vCover = rBox(T, 1.46, 0.14, 0.78, 0.04, m.redCaliper);
    vCover.position.set(0, 1.72, 0); g.add(vCover);
    addBolts(T, g, [[-0.65, 1.80, -0.30], [0, 1.80, -0.30], [0.65, 1.80, -0.30], [-0.65, 1.80, 0.30], [0, 1.80, 0.30], [0.65, 1.80, 0.30]], m.chrome, 0.025);

    const crank = new T.Group(); crank.position.set(0, 0.36, 0);
    const shaft = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 1.78, 24), m.chrome);
    shaft.rotation.z = Math.PI / 2; crank.add(shaft);
    [-0.52, -0.20, 0.20, 0.52].forEach((wx) => {
      const web = rBox(T, 0.07, 0.38, 0.24, 0.05, m.darkSteel);
      web.position.set(wx, -0.04, 0); crank.add(web);
    });
    g.add(crank);

    const pistons = [];
    [-0.36, 0.36].forEach((px, idx) => {
      const sleeve = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.86, 28, 1, true), m.darkSteel);
      sleeve.position.set(px, 0.95, 0); g.add(sleeve);

      const piston = new T.Group(); piston.position.set(px, 0.95, 0);
      piston.add(new T.Mesh(new T.CylinderGeometry(0.235, 0.235, 0.26, 28), m.alu));
      [0.08, 0.03, -0.02].forEach((ry, rIdx) => {
        const ring = new T.Mesh(new T.TorusGeometry(0.24, 0.012, 8, 28), rIdx === 2 ? m.copper : m.chrome);
        ring.rotation.x = Math.PI / 2; ring.position.y = ry; piston.add(ring);
      });
      g.add(piston);

      const rod = new T.Mesh(new T.BoxGeometry(0.06, 0.52, 0.07), m.darkSteel);
      rod.position.set(px, 0.65, 0); g.add(rod);

      const spark = new T.Mesh(new T.CylinderGeometry(0.032, 0.038, 0.22, 14), m.whiteGloss);
      spark.position.set(px, 1.62, 0); g.add(spark);

      pistons.push({ mesh: piston, rod, phase: idx * Math.PI, px });
    });

    [-0.22, 0.22].forEach((cz) => {
      const cam = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 1.56, 20), m.copper);
      cam.rotation.z = Math.PI / 2; cam.position.set(0, 1.58, cz); g.add(cam);
    });

    return {
      group: g,
      tick: (t, spd) => {
        const ang = t * 4.2 * spd;
        crank.rotation.x = ang;
        pistons.forEach((p) => {
          const s = Math.sin(ang + p.phase);
          const c = Math.cos(ang + p.phase);
          p.mesh.position.y = 0.94 + s * 0.22;
          p.rod.position.y = 0.64 + s * 0.11;
          p.rod.rotation.x = c * 0.22;
        });
      },
    };
  }

  function buildMechTransmission(T, m) {
    const g = new T.Group();
    const housing = rBox(T, 2.15, 0.20, 1.18, 0.05, m.darkSteel);
    housing.position.set(0, 0.14, 0); g.add(housing);
    addBolts(T, g, [[-0.95, 0.26, -0.48], [0, 0.26, -0.48], [0.95, 0.26, -0.48], [-0.95, 0.26, 0.48], [0, 0.26, 0.48], [0.95, 0.26, 0.48]], m.chrome, 0.03);
    // Bearing pillow blocks
    [-0.96, 0.96].forEach((bx) => {
      const blk = rBox(T, 0.14, 0.82, 0.42, 0.04, m.alu);
      blk.position.set(bx, 0.56, 0); g.add(blk);
    });

    const gears = [];
    [[-0.64, 0.84, 0.34, m.alu, 16], [-0.16, 0.84, 0.26, m.copper, 12], [0.28, 0.84, 0.32, m.chrome, 14], [0.72, 0.84, 0.40, m.alu, 18]].forEach(([gx, gy, rad, mat, teeth], i) => {
      const gr = new T.Group(); gr.position.set(gx, gy, 0);
      const disc = new T.Mesh(new T.CylinderGeometry(rad, rad, 0.18, 32), mat);
      disc.rotation.z = Math.PI / 2; gr.add(disc);
      const hub = new T.Mesh(new T.CylinderGeometry(rad * 0.42, rad * 0.42, 0.22, 20), m.darkSteel);
      hub.rotation.z = Math.PI / 2; gr.add(hub);
      for (let ti = 0; ti < teeth; ti++) {
        const a = (ti / teeth) * Math.PI * 2;
        const tooth = new T.Mesh(new T.BoxGeometry(0.18, 0.055, 0.055), mat);
        tooth.position.set(0, Math.cos(a) * (rad + 0.022), Math.sin(a) * (rad + 0.022));
        tooth.rotation.x = a; gr.add(tooth);
      }
      g.add(gr);
      gears.push({ mesh: gr, dir: i % 2 === 0 ? 1 : -1 });
    });
    const shaft = new T.Mesh(new T.CylinderGeometry(0.072, 0.072, 2.35, 22), m.chrome);
    shaft.rotation.z = Math.PI / 2; shaft.position.set(0.04, 0.84, 0); g.add(shaft);
    return { group: g, tick: (t, spd) => { gears.forEach((gr) => { gr.mesh.rotation.x = t * 2.6 * spd * gr.dir; }); } };
  }

  function buildMechSuspension(T, m) {
    const g = new T.Group();
    const subframe = rBox(T, 0.65, 0.20, 0.88, 0.04, m.darkSteel);
    subframe.position.set(-0.75, 0.26, 0); g.add(subframe);
    const controlArm = rBox(T, 1.25, 0.11, 0.52, 0.04, m.alu);
    controlArm.position.set(-0.08, 0.24, 0); g.add(controlArm);
    const topMount = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.08, 24), m.darkSteel);
    topMount.position.set(0.15, 1.62, 0); g.add(topMount);
    addBolts(T, g, [[0.03, 1.68, -0.10], [0.27, 1.68, -0.10], [0.15, 1.68, 0.14]], m.chrome, 0.025);

    const strutAssembly = new T.Group();
    const damper = new T.Mesh(new T.CylinderGeometry(0.095, 0.115, 0.78, 24), m.darkSteel);
    damper.position.set(0.28, 0.68, 0); damper.rotation.z = 0.14; strutAssembly.add(damper);
    const pistonRod = new T.Mesh(new T.CylinderGeometry(0.048, 0.048, 0.72, 20), m.chrome);
    pistonRod.position.set(0.20, 1.24, 0); pistonRod.rotation.z = 0.14; strutAssembly.add(pistonRod);
    for (let c = 0; c < 7; c++) {
      const coil = new T.Mesh(new T.TorusGeometry(0.19, 0.032, 12, 28), m.redCaliper);
      coil.position.set(0.26 - c * 0.015, 0.72 + c * 0.115, 0);
      coil.rotation.x = Math.PI / 2; coil.rotation.y = 0.14; strutAssembly.add(coil);
    }
    g.add(strutAssembly);

    const hub = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.18, 28), m.chrome);
    hub.rotation.x = Math.PI / 2; hub.position.set(0.55, 0.42, 0); g.add(hub);
    const knuckle = rBox(T, 0.24, 0.44, 0.22, 0.04, m.darkSteel);
    knuckle.position.set(0.45, 0.42, 0); g.add(knuckle);
    return { group: g, tick: (t, spd) => { strutAssembly.position.y = Math.sin(t * 2.4 * spd) * 0.055; } };
  }

  function buildMechBrakes(T, m) {
    const g = new T.Group();
    const stand = rBox(T, 0.9, 0.10, 0.7, 0.04, m.darkSteel);
    stand.position.set(0, 0.06, 0); g.add(stand);

    const rotor = new T.Group(); rotor.position.set(0, 0.88, 0);
    const disc = new T.Mesh(new T.CylinderGeometry(0.72, 0.72, 0.095, 44), m.chrome);
    disc.rotation.x = Math.PI / 2; rotor.add(disc);
    const hat = new T.Mesh(new T.CylinderGeometry(0.30, 0.32, 0.18, 28), m.darkSteel);
    hat.rotation.x = Math.PI / 2; rotor.add(hat);
    // 5 lug studs
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2;
      const stud = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.24, 12), m.alu);
      stud.rotation.x = Math.PI / 2; stud.position.set(Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.02); rotor.add(stud);
    }
    // Cross-drilled ventilation holes
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const hole = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.11, 10), m.rubber);
      hole.rotation.x = Math.PI / 2; hole.position.set(Math.cos(a) * 0.50, Math.sin(a) * 0.50, 0); rotor.add(hole);
    }
    g.add(rotor);

    // 6-piston Brembo-style red caliper + brake pads + bleed nipple
    const caliper = rBox(T, 0.42, 0.62, 0.28, 0.08, m.redCaliper);
    caliper.position.set(0.56, 0.98, 0); caliper.rotation.z = -0.35; g.add(caliper);
    const pad = rBox(T, 0.18, 0.44, 0.16, 0.02, m.copper);
    pad.position.set(0.46, 0.96, 0); pad.rotation.z = -0.35; g.add(pad);
    const nipple = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.12, 12), m.chrome);
    nipple.position.set(0.64, 1.32, 0); g.add(nipple);
    return { group: g, tick: (t, spd) => { rotor.rotation.z = -t * 2.8 * spd; } };
  }

  // ==================== 2. АВТОЭЛЕКТРИКА (5) ====================
  function buildAutoEl(T, m, kind) {
    const g = new T.Group();
    const bench = rBox(T, 2.35, 0.10, 1.32, 0.04, m.carbon);
    bench.position.y = 0.08; g.add(bench);
    let animFn = () => {};

    if (kind === 'autoel-charging') {
      const alt = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.46, 32), m.alu);
      alt.rotation.x = Math.PI / 2; alt.position.set(-0.42, 0.56, 0); g.add(alt);
      const stator = new T.Mesh(new T.CylinderGeometry(0.325, 0.325, 0.16, 32), m.copper);
      stator.rotation.x = Math.PI / 2; stator.position.set(-0.42, 0.56, 0); g.add(stator);
      const pulley = new T.Group(); pulley.position.set(-0.42, 0.56, 0.31);
      const pDisc = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.14, 24), m.darkSteel);
      pDisc.rotation.x = Math.PI / 2; pulley.add(pDisc);
      for (let b = 0; b < 6; b++) {
        const a = (b / 6) * Math.PI * 2;
        const fin = new T.Mesh(new T.BoxGeometry(0.03, 0.12, 0.04), m.chrome);
        fin.position.set(Math.cos(a) * 0.10, Math.sin(a) * 0.10, -0.05); fin.rotation.z = a; pulley.add(fin);
      }
      g.add(pulley);
      // 12V AGM Battery with red (+) and black (-) terminals + B+ power cable
      const bat = rBox(T, 0.72, 0.48, 0.46, 0.03, m.rubber);
      bat.position.set(0.56, 0.38, 0); g.add(bat);
      const batTop = rBox(T, 0.74, 0.06, 0.48, 0.02, m.darkSteel);
      batTop.position.set(0.56, 0.64, 0); g.add(batTop);
      const posTerm = new T.Mesh(new T.CylinderGeometry(0.035, 0.04, 0.10, 14), m.redCaliper);
      posTerm.position.set(0.32, 0.70, 0.12); g.add(posTerm);
      const negTerm = new T.Mesh(new T.CylinderGeometry(0.035, 0.04, 0.10, 14), m.alu);
      negTerm.position.set(0.80, 0.70, 0.12); g.add(negTerm);
      const cableCurve = new T.CatmullRomCurve3([new T.Vector3(-0.42, 0.85, -0.10), new T.Vector3(0.02, 0.92, 0.08), new T.Vector3(0.32, 0.74, 0.12)]);
      g.add(new T.Mesh(new T.TubeGeometry(cableCurve, 24, 0.028, 10, false), m.redCaliper));
      animFn = (t, spd) => { pulley.rotation.z = t * 5.2 * spd; };
    } else if (kind === 'autoel-can') {
      const scope = rBox(T, 1.12, 0.68, 0.32, 0.04, m.alu);
      scope.position.set(0.35, 0.56, -0.22); g.add(scope);
      const tex = (window.AMKStudioPBR && window.AMKStudioPBR.makeOscilloscopeTex)
        ? window.AMKStudioPBR.makeOscilloscopeTex(T, 'CAN-BUS 500k · 60 Ohm', 'H:3.5V  L:1.5V')
        : makeLabelTex(T, 'CAN-BUS 500k', '60 Ohm · H/L OK', '#06121c', '#34d399');
      const scr = new T.Mesh(new T.PlaneGeometry(0.88, 0.48), new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.95 }));
      scr.position.set(0.30, 0.56, -0.05); g.add(scr);
      const ecu = rBox(T, 0.64, 0.16, 0.48, 0.03, m.alu);
      ecu.position.set(-0.62, 0.24, 0.18); g.add(ecu);
      for (let f = -2; f <= 2; f++) {
        const fin = new T.Mesh(new T.BoxGeometry(0.56, 0.04, 0.025), m.chrome);
        fin.position.set(-0.62, 0.34, 0.18 + f * 0.08); g.add(fin);
      }
      const wireH = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1.05, 10), m.amberGlow);
      wireH.rotation.z = Math.PI / 2; wireH.position.set(-0.02, 0.26, 0.18); g.add(wireH);
      const wireL = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1.05, 10), m.greenGlow);
      wireL.rotation.z = Math.PI / 2; wireL.position.set(-0.02, 0.21, 0.24); g.add(wireL);
      const pulse = new T.Mesh(new T.SphereGeometry(0.052, 14, 14), m.cyanGlow); g.add(pulse);
      animFn = (t, spd) => { pulse.position.set(-0.52 + ((t * spd) % 1) * 0.96, 0.26, 0.18); };
    } else if (kind === 'autoel-ignition') {
      const rail = rBox(T, 1.65, 0.10, 0.24, 0.03, m.darkSteel);
      rail.position.set(0, 0.88, 0); g.add(rail);
      for (let i = 0; i < 4; i++) {
        const px = -0.60 + i * 0.40;
        const cap = rBox(T, 0.18, 0.12, 0.18, 0.02, m.redCaliper);
        cap.position.set(px, 0.88, 0); g.add(cap);
        const coil = new T.Mesh(new T.CylinderGeometry(0.062, 0.055, 0.56, 18), m.rubber);
        coil.position.set(px, 0.55, 0); g.add(coil);
        const plug = new T.Mesh(new T.CylinderGeometry(0.032, 0.038, 0.16, 14), m.whiteGloss);
        plug.position.set(px, 0.22, 0); g.add(plug);
        const spark = new T.Mesh(new T.SphereGeometry(0.052, 12, 12), m.cyanGlow);
        spark.position.set(px, 0.16, 0); spark.userData.idx = i; g.add(spark);
      }
      animFn = (t, spd) => {
        const active = Math.floor(t * 4 * spd) % 4;
        g.children.forEach((c) => { if (c.userData.idx !== undefined) c.visible = c.userData.idx === active; });
      };
    } else if (kind === 'autoel-sensors') {
      const wheel = new T.Group(); wheel.position.set(-0.22, 0.68, 0);
      const disc = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.08, 36), m.chrome);
      disc.rotation.x = Math.PI / 2; wheel.add(disc);
      const hub = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.14, 20), m.darkSteel);
      hub.rotation.x = Math.PI / 2; wheel.add(hub);
      for (let i = 0; i < 20; i++) {
        if (i === 0 || i === 1) continue; // 60-2 gap representation
        const a = (i / 20) * Math.PI * 2;
        const tth = new T.Mesh(new T.BoxGeometry(0.04, 0.08, 0.08), m.alu);
        tth.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0); tth.rotation.z = a; wheel.add(tth);
      }
      g.add(wheel);
      const sensor = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 0.34, 18), m.copper);
      sensor.rotation.z = Math.PI / 2; sensor.position.set(0.46, 0.68, 0); g.add(sensor);
      const bracket = rBox(T, 0.16, 0.56, 0.18, 0.02, m.darkSteel);
      bracket.position.set(0.62, 0.42, 0); g.add(bracket);
      animFn = (t, spd) => { wheel.rotation.z = t * 3.5 * spd; };
    } else {
      // autoel-hv: 400V EV Pack + IGBT Inverter + Service Plug + HV Orange Busbars
      const pack = rBox(T, 1.48, 0.34, 0.92, 0.04, m.darkSteel);
      pack.position.set(0, 0.30, 0); g.add(pack);
      for (let c = -2; c <= 2; c++) {
        const cell = rBox(T, 0.21, 0.24, 0.74, 0.02, m.hvOrange);
        cell.position.set(c * 0.25, 0.52, 0); g.add(cell);
      }
      const inv = rBox(T, 0.62, 0.26, 0.46, 0.03, m.alu);
      inv.position.set(0, 0.78, 0); g.add(inv);
      const plug = rBox(T, 0.18, 0.14, 0.18, 0.02, m.redCaliper);
      plug.position.set(0.58, 0.70, 0.26); g.add(plug);
    }
    return { group: g, tick: animFn };
  }

  // ==================== 3. ХОЛОДИЛЬНОЕ ОБОРУДОВАНИЕ / HVAC (5) ====================
  function buildHvac(T, m, kind) {
    const g = new T.Group();
    const base = rBox(T, 2.38, 0.09, 1.32, 0.04, m.carbon);
    base.position.y = 0.045; g.add(base);
    let animFn = () => {};

    if (kind === 'hvac-cycle') {
      const comp = new T.Mesh(new T.CylinderGeometry(0.24, 0.26, 0.64, 28), m.rubber);
      comp.position.set(-0.74, 0.40, 0.16); g.add(comp);
      const dome = new T.Mesh(new T.SphereGeometry(0.24, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), m.rubber);
      dome.position.set(-0.74, 0.72, 0.16); g.add(dome);
      const cond = rBox(T, 0.66, 0.74, 0.18, 0.02, m.alu);
      cond.position.set(-0.14, 0.46, -0.26); g.add(cond);
      for (let i = -3; i <= 3; i++) {
        const fin = new T.Mesh(new T.BoxGeometry(0.60, 0.016, 0.21), m.copper);
        fin.position.set(-0.14, 0.46 + i * 0.09, -0.26); g.add(fin);
      }
      const evap = rBox(T, 0.66, 0.74, 0.18, 0.02, m.glass);
      evap.position.set(0.70, 0.46, -0.20); g.add(evap);
      const txv = new T.Mesh(new T.ConeGeometry(0.10, 0.20, 18), m.copper);
      txv.position.set(0.28, 0.68, 0.05); g.add(txv);
      const tex = makeLabelTex(T, '-18.4 °C', 'LP 2.2 · HP 14.0 bar', '#04121e', '#38bdf8', ['SUPERHEAT: 6.2 K', 'R410A LOOP: NORMAL']);
      const disp = rBox(T, 0.72, 0.38, 0.12, 0.02, m.darkSteel);
      disp.position.set(0.32, 0.28, 0.38); g.add(disp);
      const scr = new T.Mesh(new T.PlaneGeometry(0.62, 0.28), new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.95 }));
      scr.position.set(0.32, 0.28, 0.448); g.add(scr);
      const loopCurve = new T.CatmullRomCurve3([
        new T.Vector3(-0.74, 0.74, 0.16), new T.Vector3(-0.14, 0.80, -0.26),
        new T.Vector3(0.28, 0.68, 0.05), new T.Vector3(0.70, 0.74, -0.20),
        new T.Vector3(0.0, 0.22, 0.16),
      ], true);
      g.add(new T.Mesh(new T.TubeGeometry(loopCurve, 48, 0.026, 12, true), m.copper));
      const p = new T.Mesh(new T.SphereGeometry(0.052, 14, 14), m.cyanGlow); g.add(p);
      animFn = (t, spd) => { p.position.copy(loopCurve.getPointAt((t * 0.28 * spd) % 1)); };
    } else if (kind === 'hvac-chiller') {
      const shell = rBox(T, 1.44, 0.88, 0.82, 0.06, m.glass);
      shell.position.set(0, 0.56, 0); g.add(shell);
      const crank = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 1.18, 24), m.chrome);
      crank.rotation.z = Math.PI / 2; crank.position.set(0, 0.36, 0); g.add(crank);
      const pist = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.26, 28), m.alu);
      pist.position.set(0, 0.68, 0); g.add(pist);
      const valve = rBox(T, 0.72, 0.08, 0.56, 0.02, m.copper);
      valve.position.set(0, 1.00, 0); g.add(valve);
      animFn = (t, spd) => {
        crank.rotation.x = t * 4.2 * spd;
        pist.position.y = 0.66 + Math.sin(t * 4.2 * spd) * 0.16;
      };
    } else if (kind === 'hvac-inverter') {
      const unit = rBox(T, 1.18, 0.90, 0.46, 0.04, m.whiteGloss);
      unit.position.set(-0.22, 0.54, 0); g.add(unit);
      const rim = new T.Mesh(new T.TorusGeometry(0.31, 0.024, 14, 36), m.darkSteel);
      rim.position.set(-0.30, 0.54, 0.245); g.add(rim);
      const fan = new T.Group(); fan.position.set(-0.30, 0.54, 0.22);
      fan.add(new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.05, 18), m.darkSteel).rotateX(Math.PI / 2));
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2;
        const bl = new T.Mesh(new T.BoxGeometry(0.09, 0.25, 0.016), m.cyanGlow);
        bl.position.set(Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0); bl.rotation.z = a + 0.35; fan.add(bl);
      }
      g.add(fan);
      const ipm = rBox(T, 0.54, 0.42, 0.08, 0.02, m.darkSteel);
      ipm.position.set(0.68, 0.48, 0.05); g.add(ipm);
      const ipmTex = makeLabelTex(T, 'BLDC · IPM', 'U-V-W 1.8 Ohm OK', '#04121c', '#34d399');
      const ipmScr = new T.Mesh(new T.PlaneGeometry(0.46, 0.32), new T.MeshStandardMaterial({ map: ipmTex, emissiveMap: ipmTex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.9 }));
      ipmScr.position.set(0.68, 0.48, 0.098); g.add(ipmScr);
      animFn = (t, spd) => { fan.rotation.z = -t * 6.5 * spd; };
    } else if (kind === 'hvac-vrf') {
      const trunk = new T.CatmullRomCurve3([new T.Vector3(-0.98, 0.34, 0), new T.Vector3(0, 0.34, 0)]);
      g.add(new T.Mesh(new T.TubeGeometry(trunk, 20, 0.042, 14, false), m.copper));
      const b1 = new T.CatmullRomCurve3([new T.Vector3(0, 0.34, 0), new T.Vector3(0.86, 0.74, -0.28)]);
      const b2 = new T.CatmullRomCurve3([new T.Vector3(0, 0.34, 0), new T.Vector3(0.86, 0.26, 0.28)]);
      g.add(new T.Mesh(new T.TubeGeometry(b1, 20, 0.028, 12, false), m.copper));
      g.add(new T.Mesh(new T.TubeGeometry(b2, 20, 0.028, 12, false), m.copper));
      const u1 = rBox(T, 0.58, 0.26, 0.24, 0.04, m.whiteGloss); u1.position.set(0.86, 0.74, -0.28); g.add(u1);
      const u2 = rBox(T, 0.58, 0.26, 0.24, 0.04, m.whiteGloss); u2.position.set(0.86, 0.26, 0.28); g.add(u2);
      const p1 = new T.Mesh(new T.SphereGeometry(0.045, 12, 12), m.cyanGlow); g.add(p1);
      animFn = (t, spd) => { p1.position.copy(b1.getPointAt((t * 0.45 * spd) % 1)); };
    } else {
      // hvac-service: Vacuum pump + Calibrated LP/HP Manifold + Scale + Tank
      const pump = rBox(T, 0.56, 0.38, 0.34, 0.04, m.indigoMat);
      pump.position.set(-0.70, 0.28, 0); g.add(pump);
      const lpTex = makeGaugeTex(T, '#0284c7', '2.1', 'LP bar', -1.2);
      const hpTex = makeGaugeTex(T, '#dc2626', '13.8', 'HP bar', 0.4);
      [[-0.18, lpTex], [0.18, hpTex]].forEach(([gx, dTex]) => {
        const bz = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.07, 24), m.alu);
        bz.rotation.x = Math.PI / 2; bz.position.set(gx, 0.76, 0); g.add(bz);
        const face = new T.Mesh(new T.CircleGeometry(0.125, 24), new T.MeshStandardMaterial({ map: dTex, emissiveMap: dTex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.45 }));
        face.position.set(gx, 0.76, 0.038); g.add(face);
      });
      const scale = rBox(T, 0.48, 0.07, 0.48, 0.02, m.darkSteel);
      scale.position.set(0.70, 0.12, 0.14); g.add(scale);
      const tank = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.46, 28), m.pinkTank);
      tank.position.set(0.70, 0.39, 0.14); g.add(tank);
      const cap = new T.Mesh(new T.SphereGeometry(0.17, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), m.pinkTank);
      cap.position.set(0.70, 0.62, 0.14); g.add(cap);
    }
    return { group: g, tick: animFn };
  }

  // ==================== 4. ГРАФИЧЕСКИЙ ДИЗАЙН (5) ====================
  function buildDesign(T, m, kind) {
    const g = new T.Group();
    const desk = rBox(T, 2.3, 0.08, 1.25, 0.04, m.carbon);
    desk.position.y = 0.04; g.add(desk);
    let animFn = () => {};

    if (kind === 'design-packaging') {
      const box = rBox(T, 0.56, 0.82, 0.56, 0.03, m.indigoMat);
      box.position.set(-0.36, 0.50, -0.06); box.rotation.y = 0.32; g.add(box);
      const lblTex = makeLabelTex(T, 'AMK STUDIO', 'SPOT UV · 300 DPI', '#1e1b4b', '#38bdf8');
      const lbl = new T.Mesh(new T.PlaneGeometry(0.46, 0.52), new T.MeshStandardMaterial({ map: lblTex, emissiveMap: lblTex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.45 }));
      lbl.position.set(-0.27, 0.52, 0.215); lbl.rotation.y = 0.32; g.add(lbl);
      const bottle = new T.Mesh(new T.CylinderGeometry(0.19, 0.21, 0.64, 32), m.whiteGloss);
      bottle.position.set(0.38, 0.40, 0.12); g.add(bottle);
      const pump = new T.Mesh(new T.CylinderGeometry(0.055, 0.075, 0.18, 20), m.chrome);
      pump.position.set(0.38, 0.79, 0.12); g.add(pump);
      const nozzle = new T.Mesh(new T.BoxGeometry(0.16, 0.042, 0.05), m.chrome);
      nozzle.position.set(0.46, 0.86, 0.12); g.add(nozzle);
    } else if (kind === 'design-color') {
      const wheel = new T.Group(); wheel.position.set(0, 0.68, 0);
      const cols = [0xef4444, 0xf97316, 0xf59e0b, 0x84cc16, 0x22c55e, 0x06b6d4, 0x3b82f6, 0x6366f1, 0xa855f7, 0xec4899];
      cols.forEach((c, i) => {
        const a = (i / cols.length) * Math.PI * 2;
        const seg = rBox(T, 0.20, 0.18, 0.075, 0.03, new T.MeshPhysicalMaterial({ color: srgb(T, c), roughness: 0.18, metalness: 0.08, clearcoat: 0.9 }));
        seg.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0);
        seg.rotation.z = a; wheel.add(seg);
      });
      const core = new T.Mesh(new T.OctahedronGeometry(0.20, 1), m.chrome);
      wheel.add(core);
      g.add(wheel);
      animFn = (t, spd) => { wheel.rotation.z = t * 0.5 * spd; core.rotation.y = t * 1.1 * spd; };
    } else if (kind === 'design-lighting') {
      const subject = new T.Mesh(new T.TorusKnotGeometry(0.24, 0.082, 80, 18), m.chrome);
      subject.position.set(0, 0.56, 0); g.add(subject);
      [[-0.86, 0.96, 0.45, m.amberGlow], [0.86, 0.78, 0.45, m.cyanGlow], [0, 1.08, -0.55, m.whiteGloss]].forEach(([lx, ly, lz, lm]) => {
        const lamp = rBox(T, 0.36, 0.28, 0.12, 0.025, lm);
        lamp.position.set(lx, ly, lz); lamp.lookAt(0, 0.56, 0); g.add(lamp);
      });
      animFn = (t, spd) => { subject.rotation.y = t * 0.85 * spd; };
    } else if (kind === 'design-typography') {
      const board = rBox(T, 1.08, 1.28, 0.06, 0.03, m.whiteGloss);
      board.position.set(0, 0.74, -0.05); board.rotation.x = -0.18; g.add(board);
      const tex = makeLabelTex(T, 'BLEED 3MM', 'CMYK · 300 DPI · GRID', '#0f172a', '#22d3ee', ['SWISS 12-COL SYSTEM', 'FONT: INTER / OSWALD']);
      const print = new T.Mesh(new T.PlaneGeometry(0.96, 1.14), new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.62 }));
      print.position.set(0, 0.75, -0.004); print.rotation.x = -0.18; g.add(print);
    } else {
      const book = rBox(T, 1.14, 0.09, 0.78, 0.02, m.whiteGloss);
      book.position.set(-0.15, 0.16, 0.1); g.add(book);
      const mono = new T.Mesh(new T.OctahedronGeometry(0.34, 0), m.indigoMat);
      mono.position.set(0.25, 0.66, -0.1); g.add(mono);
      animFn = (t, spd) => { mono.rotation.y = t * 1.1 * spd; };
    }
    return { group: g, tick: animFn };
  }

  // ==================== 5. IT / ВЕБ-ДИЗАЙН (5) ====================
  function buildIt(T, m, kind) {
    const g = new T.Group();
    const base = rBox(T, 2.3, 0.08, 1.25, 0.04, m.carbon);
    base.position.y = 0.04; g.add(base);
    let animFn = () => {};

    if (kind === 'it-grid') {
      const layers = [
        [1.78, 1.08, 0.15, m.indigoMat],
        [1.44, 0.84, 0.32, m.siliconeBlue],
        [1.12, 0.64, 0.49, m.greenGlow],
        [0.82, 0.46, 0.66, m.whiteGloss],
      ];
      layers.forEach(([w, d, y, mat]) => {
        const box = rBox(T, w, 0.075, d, 0.03, mat);
        box.position.y = y; g.add(box);
      });
    } else if (kind === 'it-dom') {
      const mon = rBox(T, 1.30, 0.76, 0.06, 0.03, m.alu);
      mon.position.set(-0.22, 0.62, -0.12); g.add(mon);
      const tex = makeLabelTex(T, 'DOM + FLEX', 'Desktop 1440px OK', '#070b16', '#38bdf8', ['GRID: repeat(12, 1fr)', 'LIGHTHOUSE: 99 / 100']);
      const scr = new T.Mesh(new T.PlaneGeometry(1.18, 0.64), new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.95 }));
      scr.position.set(-0.22, 0.62, -0.075); g.add(scr);
      const phone = rBox(T, 0.36, 0.64, 0.05, 0.04, m.darkSteel);
      phone.position.set(0.68, 0.48, 0.12); phone.rotation.y = -0.3; g.add(phone);
      const pScr = new T.Mesh(new T.PlaneGeometry(0.30, 0.54), new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.95 }));
      pScr.position.set(0.664, 0.48, 0.152); pScr.rotation.y = -0.3; g.add(pScr);
    } else if (kind === 'it-server') {
      const rack = rBox(T, 0.86, 1.30, 0.64, 0.04, m.darkSteel);
      rack.position.set(-0.36, 0.72, 0); g.add(rack);
      for (let u = 0; u < 5; u++) {
        const blade = new T.Mesh(new T.BoxGeometry(0.70, 0.05, 0.04), u % 2 === 0 ? m.cyanGlow : m.greenGlow);
        blade.position.set(-0.36, 0.32 + u * 0.20, 0.33); g.add(blade);
      }
      const db = new T.Mesh(new T.CylinderGeometry(0.30, 0.30, 0.76, 28), m.indigoMat);
      db.position.set(0.56, 0.46, 0); g.add(db);
      const pkt = new T.Mesh(new T.SphereGeometry(0.058, 14, 14), m.amberGlow); g.add(pkt);
      animFn = (t, spd) => { pkt.position.set(-0.36 + ((t * 0.7 * spd) % 1) * 0.92, 0.64, 0.36); };
    } else if (kind === 'it-webgl') {
      const mesh = new T.Mesh(new T.TorusKnotGeometry(0.32, 0.10, 84, 18), m.indigoMat);
      mesh.position.set(0, 0.64, 0); g.add(mesh);
      const cam = rBox(T, 0.28, 0.18, 0.34, 0.03, m.alu);
      cam.position.set(0.76, 0.56, 0.45); cam.lookAt(0, 0.64, 0); g.add(cam);
      animFn = (t, spd) => { mesh.rotation.y = t * 1.15 * spd; mesh.rotation.x = t * 0.48 * spd; };
    } else {
      const shield = new T.Mesh(new T.CylinderGeometry(0.54, 0.38, 0.12, 6), m.cyanGlow);
      shield.rotation.x = Math.PI / 2; shield.position.set(0, 0.68, 0); g.add(shield);
      const lock = rBox(T, 0.38, 0.34, 0.16, 0.04, m.amberGlow);
      lock.position.set(0, 0.68, 0.14); g.add(lock);
      const arc = new T.Mesh(new T.TorusGeometry(0.115, 0.026, 12, 24, Math.PI), m.chrome);
      arc.position.set(0, 0.87, 0.14); g.add(arc);
      animFn = (t, spd) => { shield.rotation.z = Math.sin(t * spd) * 0.14; };
    }
    return { group: g, tick: animFn };
  }

  function build(T, key) {
    const m = mats(T);
    let built = null;
    if (key === 'mech-turbo') built = buildMechTurbo(T, m);
    else if (key === 'mech-cylinder') built = buildMechCylinder(T, m);
    else if (key === 'mech-transmission') built = buildMechTransmission(T, m);
    else if (key === 'mech-suspension') built = buildMechSuspension(T, m);
    else if (key === 'mech-brakes') built = buildMechBrakes(T, m);
    else if (key && key.indexOf('autoel-') === 0) built = buildAutoEl(T, m, key);
    else if (key && key.indexOf('hvac-') === 0) built = buildHvac(T, m, key);
    else if (key && key.indexOf('design-') === 0) built = buildDesign(T, m, key);
    else if (key && key.indexOf('it-') === 0) built = buildIt(T, m, key);

    if (built && built.group && window.AMKStudioPBR) {
      window.AMKStudioPBR.enableShadows(built.group);
    }
    return built;
  }

  return { build };
})();
