/**
 * AMK SkillHub · High-Poly 1:1 Real-Scale Automotive Service Bay (Three.js r128)
 * 1 Three.js unit = 1.00 meter (true physical dimensions):
 *  - Ferrari 458 Spider GT: 4.53 m (L) x 1.94 m (W) x 1.21 m (H), lifted to y = 0.72 m
 *  - Nussbaum 2-Post Electro-Hydraulic Lift: 3.76 m (H) x 2.94 m (clear span), 4 telescopic arms
 *  - High-poly perforated Ø380 mm brake rotors (64 seg) + 6-piston Brembo calipers
 *  - Quad titanium exhaust assembly + carbon rear diffuser & underbody frame
 *  - Beta 7-drawer tool trolley (0.78 x 0.46 x 0.94 m) + live OBD-II diagnostic laptop
 *  - Hoffman 3D wheel alignment tower (2.25 m) with stereo IR cameras & live telemetry display
 *  - 1024x1024 procedural PBR textures (albedo, roughnessMap, bumpMap) for epoxy concrete,
 *    powder-coated steel, brushed aluminum, perforated iron rotors, carbon weave & rubber.
 */
window.AMKProGarage = (function () {
  'use strict';

  // ==================== PROCEDURAL 1024x1024 PBR TEXTURE MAPS ====================
  function makeEpoxyConcreteMaps(T) {
    const size = 1024;
    const cAlb = document.createElement('canvas'); cAlb.width = size; cAlb.height = size;
    const gAlb = cAlb.getContext('2d');
    const cRgh = document.createElement('canvas'); cRgh.width = size; cRgh.height = size;
    const gRgh = cRgh.getContext('2d');
    const cBmp = document.createElement('canvas'); cBmp.width = size; cBmp.height = size;
    const gBmp = cBmp.getContext('2d');

    // Base dark industrial workshop epoxy concrete
    gAlb.fillStyle = '#181e29';
    gAlb.fillRect(0, 0, size, size);
    gRgh.fillStyle = '#b8b8b8'; // ~0.72 matte-satin epoxy (NO blinding mirror glare!)
    gRgh.fillRect(0, 0, size, size);
    gBmp.fillStyle = '#808080';
    gBmp.fillRect(0, 0, size, size);

    // Deterministic aggregate speckle & subtle trowel variation
    let seed = 4219;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    for (let i = 0; i < 6500; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const r = 1 + rnd() * 5.5;
      const v = rnd();
      gAlb.fillStyle = v > 0.5 ? 'rgba(148,163,184,0.032)' : 'rgba(6,10,18,0.06)';
      gAlb.beginPath(); gAlb.arc(x, y, r, 0, Math.PI * 2); gAlb.fill();

      const rv = Math.floor(148 + (rnd() - 0.5) * 65);
      gRgh.fillStyle = `rgba(${rv},${rv},${rv},0.25)`;
      gRgh.beginPath(); gRgh.arc(x, y, r * 1.4, 0, Math.PI * 2); gRgh.fill();

      const bv = Math.floor(128 + (rnd() - 0.5) * 70);
      gBmp.fillStyle = `rgba(${bv},${bv},${bv},0.3)`;
      gBmp.fillRect(x, y, r, r);
    }

    // Concrete expansion joints (2x2 bay tiles)
    gAlb.strokeStyle = 'rgba(5,8,15,0.75)';
    gAlb.lineWidth = 4;
    gBmp.strokeStyle = '#202020';
    gBmp.lineWidth = 5;
    for (let k = 1; k < 4; k++) {
      const p = (size / 4) * k;
      gAlb.beginPath(); gAlb.moveTo(p, 0); gAlb.lineTo(p, size); gAlb.stroke();
      gAlb.beginPath(); gAlb.moveTo(0, p); gAlb.lineTo(size, p); gAlb.stroke();
      gBmp.beginPath(); gBmp.moveTo(p, 0); gBmp.lineTo(p, size); gBmp.stroke();
      gBmp.beginPath(); gBmp.moveTo(0, p); gBmp.lineTo(size, p); gBmp.stroke();
    }

    // Workshop safety perimeter frame (yellow-black industrial bay stripe)
    const m = 66;
    gAlb.save();
    gAlb.strokeStyle = '#eab308';
    gAlb.lineWidth = 14;
    gAlb.strokeRect(m, m, size - m * 2, size - m * 2);
    gAlb.strokeStyle = '#111827';
    gAlb.setLineDash([18, 18]);
    gAlb.strokeRect(m, m, size - m * 2, size - m * 2);
    gAlb.restore();

    // Subtle dark rubber tire-track wheel lanes
    gAlb.fillStyle = 'rgba(7,10,16,0.34)';
    gAlb.fillRect(size * 0.28, size * 0.14, size * 0.085, size * 0.72);
    gAlb.fillRect(size * 0.635, size * 0.14, size * 0.085, size * 0.72);
    gRgh.fillStyle = 'rgba(215,215,215,0.45)';
    gRgh.fillRect(size * 0.28, size * 0.14, size * 0.085, size * 0.72);
    gRgh.fillRect(size * 0.635, size * 0.14, size * 0.085, size * 0.72);

    // Subtle soft ambient occlusion pool under the lifted vehicle
    const ao = gAlb.createRadialGradient(size * 0.5, size * 0.5, size * 0.06, size * 0.5, size * 0.5, size * 0.34);
    ao.addColorStop(0, 'rgba(2,4,9,0.52)');
    ao.addColorStop(0.65, 'rgba(4,7,14,0.22)');
    ao.addColorStop(1, 'rgba(4,7,14,0)');
    gAlb.fillStyle = ao;
    gAlb.fillRect(0, 0, size, size);

    // Center bay stencil marking
    gAlb.fillStyle = 'rgba(226,232,240,0.18)';
    gAlb.font = 'bold 26px monospace';
    gAlb.textAlign = 'center';
    gAlb.fillText('BAY 01 · NUSSBAUM 4.0T · AMK SKILLHUB', size * 0.5, size - 28);

    const map = new T.CanvasTexture(cAlb);
    map.encoding = T.sRGBEncoding;
    map.anisotropy = 8;

    const roughnessMap = new T.CanvasTexture(cRgh);
    roughnessMap.anisotropy = 4;

    const bumpMap = new T.CanvasTexture(cBmp);
    bumpMap.anisotropy = 4;

    return { map, roughnessMap, bumpMap };
  }

  function makeBrushedMetalMaps(T, baseHex, isPowderCoat) {
    const size = 512;
    const cAlb = document.createElement('canvas'); cAlb.width = size; cAlb.height = size;
    const gAlb = cAlb.getContext('2d');
    const cRgh = document.createElement('canvas'); cRgh.width = size; cRgh.height = size;
    const gRgh = cRgh.getContext('2d');
    const cBmp = document.createElement('canvas'); cBmp.width = size; cBmp.height = size;
    const gBmp = cBmp.getContext('2d');

    gAlb.fillStyle = baseHex;
    gAlb.fillRect(0, 0, size, size);
    gRgh.fillStyle = isPowderCoat ? '#9e9e9e' : '#646464';
    gRgh.fillRect(0, 0, size, size);
    gBmp.fillStyle = '#808080';
    gBmp.fillRect(0, 0, size, size);

    let seed = isPowderCoat ? 901 : 331;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    if (isPowderCoat) {
      for (let i = 0; i < 4500; i++) {
        const x = rnd() * size, y = rnd() * size, r = 0.8 + rnd() * 1.8;
        const v = Math.floor(110 + rnd() * 40);
        gBmp.fillStyle = `rgb(${v},${v},${v})`;
        gBmp.fillRect(x, y, r, r);
        const rv = Math.floor(138 + rnd() * 44);
        gRgh.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
        gRgh.fillRect(x, y, r * 1.3, r * 1.3);
      }
    } else {
      for (let y = 0; y < size; y += 2) {
        const alpha = 0.04 + rnd() * 0.08;
        gAlb.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
        gAlb.fillRect(0, y, size, 1.5);
        const rv = Math.floor(75 + rnd() * 65);
        gRgh.fillStyle = `rgb(${rv},${rv},${rv})`;
        gRgh.fillRect(0, y, size, 2);
        const bv = Math.floor(114 + rnd() * 28);
        gBmp.fillStyle = `rgb(${bv},${bv},${bv})`;
        gBmp.fillRect(0, y, size, 1.5);
      }
    }

    const map = new T.CanvasTexture(cAlb);
    map.encoding = T.sRGBEncoding;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const roughnessMap = new T.CanvasTexture(cRgh);
    roughnessMap.wrapS = roughnessMap.wrapT = T.RepeatWrapping;
    const bumpMap = new T.CanvasTexture(cBmp);
    bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
    return { map, roughnessMap, bumpMap };
  }

  function makeBrakeRotorMaps(T) {
    const size = 512;
    const cAlb = document.createElement('canvas'); cAlb.width = size; cAlb.height = size;
    const gAlb = cAlb.getContext('2d');
    const cBmp = document.createElement('canvas'); cBmp.width = size; cBmp.height = size;
    const gBmp = cBmp.getContext('2d');
    const cx = size / 2, cy = size / 2;

    gAlb.fillStyle = '#9aa3b0';
    gAlb.fillRect(0, 0, size, size);
    gBmp.fillStyle = '#909090';
    gBmp.fillRect(0, 0, size, size);

    // Concentric lathe turning grooves on friction ring
    for (let r = 110; r < 248; r += 2) {
      gAlb.strokeStyle = r % 4 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.18)';
      gAlb.lineWidth = 1.4;
      gAlb.beginPath(); gAlb.arc(cx, cy, r, 0, Math.PI * 2); gAlb.stroke();
      gBmp.strokeStyle = r % 4 === 0 ? '#a8a8a8' : '#707070';
      gBmp.beginPath(); gBmp.arc(cx, cy, r, 0, Math.PI * 2); gBmp.stroke();
    }

    // Center anodized aluminum hat
    gAlb.fillStyle = '#262d38';
    gAlb.beginPath(); gAlb.arc(cx, cy, 108, 0, Math.PI * 2); gAlb.fill();

    // Cross-drilled ventilation perforations (12 curved spoke rows x 4 holes)
    for (let s = 0; s < 12; s++) {
      const baseAng = (s / 12) * Math.PI * 2;
      for (let h = 0; h < 4; h++) {
        const rad = 132 + h * 28;
        const ang = baseAng + h * 0.085;
        const hx = cx + Math.cos(ang) * rad;
        const hy = cy + Math.sin(ang) * rad;
        gAlb.fillStyle = '#11161f';
        gAlb.beginPath(); gAlb.arc(hx, hy, 5.2, 0, Math.PI * 2); gAlb.fill();
        gBmp.fillStyle = '#101010';
        gBmp.beginPath(); gBmp.arc(hx, hy, 5.6, 0, Math.PI * 2); gBmp.fill();
      }
    }

    const map = new T.CanvasTexture(cAlb);
    map.encoding = T.sRGBEncoding;
    const bumpMap = new T.CanvasTexture(cBmp);
    return { map, bumpMap };
  }

  function makeCarbonFiberMaps(T) {
    const size = 256;
    const cAlb = document.createElement('canvas'); cAlb.width = size; cAlb.height = size;
    const gAlb = cAlb.getContext('2d');
    const cBmp = document.createElement('canvas'); cBmp.width = size; cBmp.height = size;
    const gBmp = cBmp.getContext('2d');
    const cell = 16;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const odd = ((x / cell + y / cell) & 1) === 0;
        gAlb.fillStyle = odd ? '#171c26' : '#252c3a';
        gAlb.fillRect(x, y, cell, cell);
        gBmp.fillStyle = odd ? '#606060' : '#a8a8a8';
        gBmp.fillRect(x, y, cell, cell);
      }
    }
    const map = new T.CanvasTexture(cAlb);
    map.encoding = T.sRGBEncoding;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(8, 8);
    const bumpMap = new T.CanvasTexture(cBmp);
    bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
    bumpMap.repeat.set(8, 8);
    return { map, bumpMap };
  }

  function makeScreenTex(T, kind) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 640;
    const g = c.getContext('2d');
    g.fillStyle = '#07101f';
    g.fillRect(0, 0, 1024, 640);
    if (kind === 'obd') {
      g.fillStyle = '#0f172a';
      g.fillRect(24, 24, 976, 80);
      g.fillStyle = '#38bdf8';
      g.font = 'bold 34px monospace';
      g.fillText('AMK OBD-II · FERRARI 458 GT ECU TELEMETRY', 46, 74);
      const rows = [
        ['RPM IDLE', '840 rpm', '#34d399'],
        ['OIL PRESS', '4.2 bar', '#38bdf8'],
        ['COOLANT', '88.5 °C', '#34d399'],
        ['BRAKE DISC', 'Ø 380 mm OK', '#fbbf24'],
        ['TORQUE SPEC', '115 N·m', '#f8fafc'],
        ['DTC ERRORS', '0 FAULTS', '#34d399'],
      ];
      rows.forEach(([k, v, col], i) => {
        const rx = 28 + (i % 2) * 490;
        const ry = 132 + Math.floor(i / 2) * 155;
        g.fillStyle = '#111c33';
        g.fillRect(rx, ry, 466, 134);
        g.strokeStyle = 'rgba(56,189,248,0.28)';
        g.lineWidth = 2;
        g.strokeRect(rx, ry, 466, 134);
        g.fillStyle = '#94a3b8';
        g.font = 'bold 24px monospace';
        g.fillText(k, rx + 22, ry + 42);
        g.fillStyle = col;
        g.font = 'bold 48px monospace';
        g.fillText(v, rx + 22, ry + 104);
      });
    } else {
      g.fillStyle = '#0f172a';
      g.fillRect(24, 24, 976, 82);
      g.fillStyle = '#38bdf8';
      g.font = 'bold 34px monospace';
      g.fillText('HOFFMAN 3D ALIGNMENT · LIVE GEOMETRY', 48, 76);
      const cols = [
        ['CAMBER FL', "-0°42'", '#34d399', 60, 160],
        ['CAMBER FR', "-0°41'", '#34d399', 540, 160],
        ['CASTER L/R', "+6°15'", '#38bdf8', 60, 340],
        ['TOE TOTAL', "+0°08'", '#34d399', 540, 340],
      ];
      cols.forEach(([lbl, val, col, x, y]) => {
        g.fillStyle = '#111c33';
        g.fillRect(x, y, 420, 148);
        g.fillStyle = '#94a3b8';
        g.font = 'bold 24px monospace';
        g.fillText(lbl, x + 22, y + 46);
        g.fillStyle = col;
        g.font = 'bold 58px monospace';
        g.fillText(val, x + 22, y + 118);
      });
      g.fillStyle = '#34d399';
      g.font = 'bold 28px monospace';
      g.fillText('STATUS: WITHIN OEM TOLERANCE · LASER LOCKED', 60, 565);
    }
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function makeHazardTex(T) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#eab308';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#111827';
    for (let x = -64; x < 320; x += 48) {
      g.beginPath();
      g.moveTo(x, 64); g.lineTo(x + 24, 64); g.lineTo(x + 56, 0); g.lineTo(x + 32, 0);
      g.closePath(); g.fill();
    }
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(2, 1);
    return tex;
  }

  function srgb(T, hex) {
    return new T.Color(hex).convertSRGBToLinear();
  }

  // ==================== RE-TEXTURE FERRARI GLB TO TRUE PBR ====================
  function upgradeFerrariMaterials(T, ferrariRoot, carbonMaps) {
    const metalMaps = makeBrushedMetalMaps(T, '#8c96a4', false);
    const tireMaps = makeBrushedMetalMaps(T, '#12151b', true);
    tireMaps.map.repeat.set(4, 4);
    tireMaps.roughnessMap.repeat.set(4, 4);
    tireMaps.bumpMap.repeat.set(4, 4);

    ferrariRoot.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const upgraded = mats.map((m) => {
        const name = (m.name || '').toLowerCase();
        // 1. Car body paint — TRUE deep Rosso Corsa Metallic (sRGB -> Linear!)
        if (name.includes('body') || name.includes('paint') || name.includes('carpaint')) {
          return new T.MeshPhysicalMaterial({
            name: m.name,
            color: srgb(T, 0xb9121b),
            metalness: 0.34,
            roughness: 0.16,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            reflectivity: 0.92,
            envMapIntensity: 0.85,
          });
        }
        // 2. Windshield / dark automotive glass (deep smoked automotive glass!)
        if (name.includes('glass_gray') || name.includes('windshield') || (name.includes('glass') && !name.includes('tail') && !name.includes('head'))) {
          return new T.MeshPhysicalMaterial({
            name: m.name,
            color: srgb(T, 0x050a14),
            metalness: 0.15,
            roughness: 0.05,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            transparent: true,
            opacity: 0.82,
            envMapIntensity: 0.95,
          });
        }
        // 3. Headlight / taillight lenses
        if (name.includes('taillight')) {
          return new T.MeshPhysicalMaterial({
            name: m.name,
            color: srgb(T, 0x7f1d1d),
            emissive: srgb(T, 0xdc2626),
            emissiveIntensity: 0.45,
            roughness: 0.1,
            metalness: 0.1,
            clearcoat: 1.0,
          });
        }
        if (name.includes('projector') || name.includes('headlight') || name.includes('led')) {
          return new T.MeshStandardMaterial({
            name: m.name,
            color: srgb(T, 0xcbd5e1),
            emissive: srgb(T, 0xfffbeb),
            emissiveIntensity: 0.50,
            roughness: 0.14,
            metalness: 0.25,
          });
        }
        // 4. Tires — true matte dark vulcanized rubber
        if (name.includes('tire') || name.includes('tyre') || name.includes('rubber')) {
          return new T.MeshStandardMaterial({
            name: m.name,
            map: tireMaps.map,
            roughnessMap: tireMaps.roughnessMap,
            bumpMap: tireMaps.bumpMap,
            bumpScale: 0.008,
            roughness: 0.88,
            metalness: 0.04,
            envMapIntensity: 0.28,
          });
        }
        // 5. Forged alloy wheels / rims / chrome — realistic satin titanium-aluminum
        if (name.includes('rim') || name.includes('wheel') || name.includes('alloy') || name.includes('metal') || name.includes('chrome')) {
          return new T.MeshStandardMaterial({
            name: m.name,
            color: srgb(T, 0x8f9aa8),
            roughnessMap: metalMaps.roughnessMap,
            bumpMap: metalMaps.bumpMap,
            bumpScale: 0.002,
            metalness: 0.86,
            roughness: 0.26,
            envMapIntensity: 0.78,
          });
        }
        // 6. Brake calipers inside GLB if present
        if (name.includes('brake') || name.includes('caliper')) {
          return new T.MeshStandardMaterial({
            name: m.name,
            color: srgb(T, 0xd97706),
            roughness: 0.26,
            metalness: 0.45,
            envMapIntensity: 0.75,
          });
        }
        // 7. Carbon / grilles / trim / interior
        if (name.includes('carbon') || name.includes('grille') || name.includes('grill')) {
          return new T.MeshStandardMaterial({
            name: m.name,
            map: carbonMaps.map,
            bumpMap: carbonMaps.bumpMap,
            bumpScale: 0.004,
            roughness: 0.36,
            metalness: 0.25,
            envMapIntensity: 0.65,
          });
        }
        if (name.includes('leather') || name.includes('interior') || name.includes('carpet')) {
          m.roughness = Math.max(m.roughness || 0.75, 0.82);
          m.metalness = 0.04;
          m.envMapIntensity = 0.28;
          if (name.includes('leather') && !name.includes('red')) {
            m.color.copy(srgb(T, 0x161a22));
          }
          m.needsUpdate = true;
          return m;
        }
        // Default PBR tune: prevent washed-out plastic
        m.envMapIntensity = 0.55;
        if (typeof m.roughness === 'number' && m.roughness < 0.25 && (m.metalness || 0) < 0.3) {
          m.roughness = 0.44;
        }
        m.needsUpdate = true;
        return m;
      });
      o.material = Array.isArray(o.material) ? upgraded : upgraded[0];
    });
  }

  // ==================== HIGH-POLY 1:1 COMPONENTS ====================
  function buildBrakeAssembly(T, rotorMaps, caliperMat, aluMat) {
    const g = new T.Group();
    // 64-segment ventilated perforated brake disc Ø 380 mm (radius 0.19 m, thickness 0.034 m)
    const discGeo = new T.CylinderGeometry(0.19, 0.19, 0.034, 64, 1);
    const discMat = new T.MeshStandardMaterial({
      map: rotorMaps.map,
      bumpMap: rotorMaps.bumpMap,
      bumpScale: 0.004,
      metalness: 0.82,
      roughness: 0.32,
      envMapIntensity: 0.9,
    });
    const disc = new T.Mesh(discGeo, discMat);
    disc.rotation.z = Math.PI / 2;
    disc.castShadow = true;
    disc.receiveShadow = true;
    g.add(disc);

    // Center hub + 5 lug bolts (32-seg)
    const hub = new T.Mesh(new T.CylinderGeometry(0.088, 0.095, 0.052, 36), aluMat);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2;
      const bolt = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.062, 12), aluMat);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(0, Math.sin(ang) * 0.056, Math.cos(ang) * 0.056);
      g.add(bolt);
    }

    // 6-piston curved Brembo caliper (high-seg arc)
    const calGeo = new T.TorusGeometry(0.165, 0.042, 18, 28, Math.PI * 0.42);
    const cal = new T.Mesh(calGeo, caliperMat);
    cal.rotation.y = Math.PI / 2;
    cal.rotation.z = -0.35;
    cal.castShadow = true;
    g.add(cal);

    return g;
  }

  function buildQuadExhaustAndUnderbody(T, titaniumMat, carbonMat, darkSteelMat) {
    const g = new T.Group();
    // Underbody flat aero tray (visible from low angles under the lifted car)
    const tray = new T.Mesh(new T.BoxGeometry(1.52, 0.035, 2.85), darkSteelMat);
    tray.position.set(0, 0.06, -0.05);
    tray.castShadow = true;
    tray.receiveShadow = true;
    g.add(tray);

    // Carbon fiber rear diffuser + 4 vertical aero fins
    const diff = new T.Mesh(new T.BoxGeometry(1.48, 0.05, 0.56), carbonMat);
    diff.position.set(0, 0.08, -1.78);
    diff.rotation.x = 0.14;
    g.add(diff);
    [-0.54, -0.20, 0.20, 0.54].forEach((fx) => {
      const fin = new T.Mesh(new T.BoxGeometry(0.018, 0.11, 0.50), carbonMat);
      fin.position.set(fx, 0.045, -1.80);
      g.add(fin);
    });

    // Twin muffler canisters (32-seg cylinders)
    [-0.36, 0.36].forEach((mx) => {
      const can = new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.48, 32), titaniumMat);
      can.rotation.z = Math.PI / 2;
      can.position.set(mx, 0.11, -1.45);
      can.castShadow = true;
      g.add(can);
    });

    // High-poly curved exhaust manifolds (TubeGeometry, 40 tubular segments x 16 radial)
    [-0.22, 0.22].forEach((px) => {
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(px * 0.7, 0.13, -0.25),
        new T.Vector3(px * 0.9, 0.09, -0.78),
        new T.Vector3(px * 1.45, 0.11, -1.35),
      ]);
      const pipe = new T.Mesh(new T.TubeGeometry(curve, 36, 0.032, 16, false), titaniumMat);
      pipe.castShadow = true;
      g.add(pipe);
    });

    // 4 polished quad exhaust tips with burnt-blue titanium inner lip
    const tipInnerMat = new T.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85, metalness: 0.2 });
    const burntRimMat = new T.MeshStandardMaterial({ color: 0x60a5fa, metalness: 0.92, roughness: 0.18, envMapIntensity: 1.1 });
    [-0.46, -0.34, 0.34, 0.46].forEach((tx) => {
      const tip = new T.Mesh(new T.CylinderGeometry(0.044, 0.042, 0.20, 32), titaniumMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(tx, 0.12, -2.02);
      g.add(tip);
      const rim = new T.Mesh(new T.TorusGeometry(0.042, 0.005, 12, 32), burntRimMat);
      rim.position.set(tx, 0.12, -2.12);
      g.add(rim);
      const bore = new T.Mesh(new T.CircleGeometry(0.037, 24), tipInnerMat);
      bore.rotation.y = Math.PI;
      bore.position.set(tx, 0.12, -2.118);
      g.add(bore);
    });

    return g;
  }

  function buildTwoPostLift(T, bluePowderMat, darkSteelMat, chromeMat, rubberMat, hazardMat, liftHeight) {
    const g = new T.Group();
    const spanX = 2.94; // Real clear span between Nussbaum columns (2.94 m)
    const halfX = spanX / 2;
    const colH = 3.76;  // Real overall column height (3.76 m)

    [-1, 1].forEach((side) => {
      const cx = side * halfX;
      const colGroup = new T.Group();
      colGroup.position.set(cx, 0, -0.08);
      g.add(colGroup);

      // Heavy bolted steel base plate (0.54 x 0.028 x 0.64 m) + 6 anchor bolts
      const base = new T.Mesh(new T.BoxGeometry(0.54, 0.028, 0.64), darkSteelMat);
      base.position.y = 0.014;
      base.castShadow = true;
      base.receiveShadow = true;
      colGroup.add(base);
      [[-0.21, -0.24], [0.21, -0.24], [-0.21, 0], [0.21, 0], [-0.21, 0.24], [0.21, 0.24]].forEach(([bx, bz]) => {
        const bolt = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.045, 6), chromeMat);
        bolt.position.set(bx, 0.032, bz);
        colGroup.add(bolt);
      });

      // Profiled H-column (back flange + 2 side cheeks + internal hydraulic cylinder)
      const backWall = new T.Mesh(new T.BoxGeometry(0.07, colH, 0.34), bluePowderMat);
      backWall.position.set(side * 0.11, colH / 2, 0);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      colGroup.add(backWall);

      [-0.145, 0.145].forEach((cz) => {
        const cheek = new T.Mesh(new T.BoxGeometry(0.28, colH, 0.055), bluePowderMat);
        cheek.position.set(0, colH / 2, cz);
        cheek.castShadow = true;
        cheek.receiveShadow = true;
        colGroup.add(cheek);
      });

      // Chrome hydraulic piston rod inside column
      const cylBody = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 1.95, 24), darkSteelMat);
      cylBody.position.set(side * 0.03, 1.0, 0);
      colGroup.add(cylBody);
      const rod = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, colH - 0.35, 24), chromeMat);
      rod.position.set(side * 0.03, colH / 2, 0);
      colGroup.add(rod);

      // Protective door-guard rubber bumper on inner face
      const doorPad = new T.Mesh(new T.BoxGeometry(0.045, 1.15, 0.16), rubberMat);
      doorPad.position.set(-side * 0.14, 1.45, 0.14);
      colGroup.add(doorPad);

      // Lifting carriage at liftHeight
      const carriage = new T.Group();
      carriage.position.set(-side * 0.06, liftHeight, 0);
      colGroup.add(carriage);

      const carBody = new T.Mesh(new T.BoxGeometry(0.24, 0.56, 0.38), darkSteelMat);
      carBody.castShadow = true;
      carBody.receiveShadow = true;
      carriage.add(carBody);

      // 2 Telescopic swing arms per column (reaching exact Ferrari rocker-panel jack points!)
      // Car half-width at rocker jack points ≈ 0.72 m; column at ±1.47 m -> arm reaches inward ~0.75 m, forward/back ±1.15 m
      [
        { tz: 1.12, angSign: 1 },
        { tz: -1.16, angSign: -1 },
      ].forEach(({ tz }) => {
        const startX = -side * 0.14;
        const targetX = -side * (halfX - 0.72); // relative to colGroup
        const dx = targetX - startX;
        const dz = tz;
        const len = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);

        const armPivot = new T.Group();
        armPivot.position.set(startX, -0.09, tz > 0 ? 0.12 : -0.12);
        armPivot.rotation.y = yaw;
        carriage.add(armPivot);

        // Pivot pin
        const pin = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.16, 20), chromeMat);
        armPivot.add(pin);

        // Outer arm box beam
        const outerLen = len * 0.58;
        const outerArm = new T.Mesh(new T.BoxGeometry(0.115, 0.105, outerLen), bluePowderMat);
        outerArm.position.set(0, 0, outerLen / 2);
        outerArm.castShadow = true;
        armPivot.add(outerArm);

        // Safety hazard decal band on outer arm
        const decal = new T.Mesh(new T.BoxGeometry(0.118, 0.036, 0.26), hazardMat);
        decal.position.set(0, 0.01, outerLen - 0.16);
        armPivot.add(decal);

        // Inner telescopic slider beam
        const innerLen = len - outerLen + 0.16;
        const innerArm = new T.Mesh(new T.BoxGeometry(0.085, 0.08, innerLen), darkSteelMat);
        innerArm.position.set(0, 0, outerLen + innerLen / 2 - 0.14);
        innerArm.castShadow = true;
        armPivot.add(innerArm);

        // Threaded screw spindle + round rubber lift pad touching car underbody
        const padX = len - 0.06;
        const spindle = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.11, 18), chromeMat);
        spindle.position.set(0, 0.075, padX);
        armPivot.add(spindle);
        const pad = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.032, 24), rubberMat);
        pad.position.set(0, 0.135, padX);
        pad.castShadow = true;
        armPivot.add(pad);
      });

      // Safety-lock ladder rack notches along inner column face (12 precision-cut steel teeth)
      for (let tIdx = 0; tIdx < 12; tIdx++) {
        const tooth = new T.Mesh(new T.BoxGeometry(0.036, 0.042, 0.075), darkSteelMat);
        tooth.position.set(-side * 0.06, 0.45 + tIdx * 0.24, -0.04);
        colGroup.add(tooth);
      }

      // Column load-capacity stencil plate ("MAX 4000 KG · NUSSBAUM")
      const capCv = document.createElement('canvas');
      capCv.width = 256; capCv.height = 128;
      const cCtx = capCv.getContext('2d');
      cCtx.fillStyle = '#0f172a'; cCtx.fillRect(0, 0, 256, 128);
      cCtx.strokeStyle = '#facc15'; cCtx.lineWidth = 6; cCtx.strokeRect(5, 5, 246, 118);
      cCtx.fillStyle = '#facc15'; cCtx.font = 'bold 34px sans-serif'; cCtx.fillText('4000 KG', 52, 56);
      cCtx.fillStyle = '#e2e8f0'; cCtx.font = 'bold 20px monospace'; cCtx.fillText('NUSSBAUM · 4.0 T', 28, 96);
      const capTex = new T.CanvasTexture(capCv); capTex.encoding = T.sRGBEncoding;
      const capPlate = new T.Mesh(new T.PlaneGeometry(0.20, 0.10), new T.MeshStandardMaterial({ map: capTex, roughness: 0.45 }));
      capPlate.position.set(0, 2.38, 0.145);
      colGroup.add(capPlate);

      // Right column: electro-hydraulic power pack + control box + E-stop + pressure gauge
      if (side === 1) {
        const motor = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.38, 28), darkSteelMat);
        motor.position.set(0.28, 1.98, 0.04);
        motor.castShadow = true;
        colGroup.add(motor);
        // Cooling fins around electric motor
        for (let fi = 0; fi < 6; fi++) {
          const fin = new T.Mesh(new T.CylinderGeometry(0.122, 0.122, 0.014, 24), darkSteelMat);
          fin.position.set(0.28, 1.84 + fi * 0.052, 0.04);
          colGroup.add(fin);
        }
        const tank = new T.Mesh(new T.CylinderGeometry(0.105, 0.105, 0.44, 24), new T.MeshStandardMaterial({ color: srgb(T, 0x94a3b8), roughness: 0.52, metalness: 0.15 }));
        tank.position.set(0.28, 1.54, 0.04);
        colGroup.add(tank);
        const ctrlBox = new T.Mesh(new T.BoxGeometry(0.16, 0.36, 0.22), darkSteelMat);
        ctrlBox.position.set(0.16, 1.38, 0.20);
        colGroup.add(ctrlBox);
        // Red mushroom Emergency Stop switch
        const estopBase = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.014, 18), new T.MeshStandardMaterial({ color: srgb(T, 0xfacc15), roughness: 0.38 }));
        estopBase.rotation.x = Math.PI / 2;
        estopBase.position.set(0.16, 1.50, 0.315);
        colGroup.add(estopBase);
        const estopHead = new T.Mesh(new T.CylinderGeometry(0.022, 0.016, 0.024, 18), new T.MeshStandardMaterial({ color: srgb(T, 0xdc2626), roughness: 0.28, emissive: 0x7f1d1d, emissiveIntensity: 0.35 }));
        estopHead.rotation.x = Math.PI / 2;
        estopHead.position.set(0.16, 1.50, 0.332);
        colGroup.add(estopHead);
        // Up / Down / Lock tactile pushbuttons
        [0x22c55e, 0x38bdf8, 0xf59e0b].forEach((cHex, bi) => {
          const btn = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.018, 16), new T.MeshStandardMaterial({ color: srgb(T, cHex), emissive: cHex, emissiveIntensity: 0.55 }));
          btn.rotation.x = Math.PI / 2;
          btn.position.set(0.16 + (bi - 1) * 0.044, 1.38, 0.315);
          colGroup.add(btn);
        });
        // Analog hydraulic pressure gauge (bar)
        const gCv = document.createElement('canvas');
        gCv.width = 128; gCv.height = 128;
        const gCtx = gCv.getContext('2d');
        gCtx.fillStyle = '#f8fafc'; gCtx.beginPath(); gCtx.arc(64, 64, 58, 0, Math.PI * 2); gCtx.fill();
        gCtx.strokeStyle = '#0f172a'; gCtx.lineWidth = 6; gCtx.stroke();
        for (let a = 0; a <= 10; a++) {
          const ang = Math.PI * 0.75 + (a / 10) * Math.PI * 1.5;
          gCtx.strokeStyle = a >= 8 ? '#dc2626' : '#0f172a';
          gCtx.lineWidth = 3;
          gCtx.beginPath();
          gCtx.moveTo(64 + Math.cos(ang) * 40, 64 + Math.sin(ang) * 40);
          gCtx.lineTo(64 + Math.cos(ang) * 52, 64 + Math.sin(ang) * 52);
          gCtx.stroke();
        }
        gCtx.strokeStyle = '#dc2626'; gCtx.lineWidth = 4;
        gCtx.beginPath(); gCtx.moveTo(64, 64); gCtx.lineTo(96, 46); gCtx.stroke();
        const gTex = new T.CanvasTexture(gCv); gTex.encoding = T.sRGBEncoding;
        const gaugeRim = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.022, 24), chromeMat);
        gaugeRim.rotation.x = Math.PI / 2;
        gaugeRim.position.set(0.16, 1.28, 0.315);
        colGroup.add(gaugeRim);
        const gaugeFace = new T.Mesh(new T.CircleGeometry(0.031, 24), new T.MeshStandardMaterial({ map: gTex, roughness: 0.25 }));
        gaugeFace.position.set(0.16, 1.28, 0.328);
        colGroup.add(gaugeFace);
      }
    });

    // Overhead clear-floor synchronization crossbeam (3.72 m high) + padded stop bar + corner cable pulleys + braided hydraulic hose
    const beam = new T.Mesh(new T.BoxGeometry(spanX + 0.32, 0.18, 0.28), bluePowderMat);
    beam.position.set(0, colH - 0.09, -0.08);
    beam.castShadow = true;
    g.add(beam);

    // Top corner steel cable pulleys
    [-halfX, halfX].forEach((px) => {
      const pulley = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.045, 24), chromeMat);
      pulley.rotation.x = Math.PI / 2;
      pulley.position.set(px, colH + 0.02, -0.08);
      g.add(pulley);
    });

    // Overhead braided black hydraulic hose connecting right power pack up & across sync beam
    const hoseCurve = new T.CatmullRomCurve3([
      new T.Vector3(halfX + 0.24, 2.08, 0.04),
      new T.Vector3(halfX + 0.14, 2.85, -0.04),
      new T.Vector3(halfX + 0.04, colH - 0.02, -0.18),
      new T.Vector3(0, colH + 0.02, -0.20),
      new T.Vector3(-halfX - 0.04, colH - 0.02, -0.18),
      new T.Vector3(-halfX - 0.08, 2.65, -0.12),
    ]);
    const hoseMesh = new T.Mesh(new T.TubeGeometry(hoseCurve, 44, 0.016, 12, false), rubberMat);
    hoseMesh.castShadow = true;
    g.add(hoseMesh);

    const stopBar = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, spanX - 0.35, 16), hazardMat);
    stopBar.rotation.z = Math.PI / 2;
    stopBar.position.set(0, colH - 0.24, -0.08);
    g.add(stopBar);

    return g;
  }

  function buildBetaToolTrolley(T, betaOrangeMat, darkSteelMat, aluMat, rubberMat, obdTex) {
    const g = new T.Group();
    // Real Beta C24S dimensions: 0.78 m (W) x 0.94 m (H) x 0.46 m (D)
    const w = 0.78, h = 0.76, d = 0.46;
    const body = new T.Mesh(new T.BoxGeometry(w, h, d), betaOrangeMat);
    body.position.y = 0.14 + h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Top ribbed rubber worktop
    const topTray = new T.Mesh(new T.BoxGeometry(w + 0.03, 0.035, d + 0.03), rubberMat);
    topTray.position.y = 0.14 + h + 0.017;
    topTray.receiveShadow = true;
    g.add(topTray);

    // 7 drawers with brushed aluminum full-width pulls
    for (let i = 0; i < 7; i++) {
      const dy = 0.20 + i * 0.10;
      const front = new T.Mesh(new T.BoxGeometry(w - 0.07, 0.082, 0.015), betaOrangeMat);
      front.position.set(0, dy, d / 2 + 0.008);
      g.add(front);
      const handle = new T.Mesh(new T.BoxGeometry(w - 0.11, 0.018, 0.024), aluMat);
      handle.position.set(0, dy + 0.024, d / 2 + 0.018);
      g.add(handle);
    }

    // Side ergonomic push handle
    const handleBar = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, d - 0.08, 16), aluMat);
    handleBar.rotation.x = Math.PI / 2;
    handleBar.position.set(-w / 2 - 0.06, 0.86, 0);
    g.add(handleBar);

    // 4 heavy caster wheels (Ø 125 mm)
    [[-0.31, -0.16], [0.31, -0.16], [-0.31, 0.16], [0.31, 0.16]].forEach(([wx, wz]) => {
      const wh = new T.Mesh(new T.CylinderGeometry(0.062, 0.062, 0.036, 24), rubberMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(wx, 0.062, wz);
      wh.castShadow = true;
      g.add(wh);
      const fork = new T.Mesh(new T.BoxGeometry(0.05, 0.09, 0.05), darkSteelMat);
      fork.position.set(wx, 0.11, wz);
      g.add(fork);
    });

    // Diagnostic Laptop on top of Beta trolley (real 15.6" = 0.36 x 0.25 m)
    const lap = new T.Group();
    lap.position.set(-0.08, 0.935, 0.0);
    lap.rotation.y = 0.28;
    g.add(lap);
    const lapBase = new T.Mesh(new T.BoxGeometry(0.36, 0.018, 0.25), darkSteelMat);
    lapBase.castShadow = true;
    lap.add(lapBase);
    const lapLid = new T.Group();
    lapLid.position.set(0, 0.01, -0.12);
    lapLid.rotation.x = -0.32;
    lap.add(lapLid);
    const lidBack = new T.Mesh(new T.BoxGeometry(0.36, 0.23, 0.012), darkSteelMat);
    lidBack.position.set(0, 0.115, 0);
    lapLid.add(lidBack);
    const scr = new T.Mesh(
      new T.PlaneGeometry(0.335, 0.205),
      new T.MeshStandardMaterial({ map: obdTex, emissiveMap: obdTex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.72, roughness: 0.18 })
    );
    scr.position.set(0, 0.115, 0.008);
    lapLid.add(scr);

    // Chrome torque wrench resting beside laptop
    const wrench = new T.Mesh(new T.CylinderGeometry(0.012, 0.014, 0.42, 16), aluMat);
    wrench.rotation.x = Math.PI / 2;
    wrench.rotation.z = -0.15;
    wrench.position.set(0.24, 0.942, 0.02);
    g.add(wrench);

    return g;
  }

  function buildHoffmanAlignmentStand(T, darkSteelMat, bluePowderMat, aluMat, alignTex) {
    const g = new T.Group();
    // Hoffman 3D Wheel Alignment Post (height 2.25 m)
    const base = new T.Mesh(new T.BoxGeometry(0.68, 0.06, 0.54), darkSteelMat);
    base.position.y = 0.03;
    base.castShadow = true;
    g.add(base);

    const post = new T.Mesh(new T.BoxGeometry(0.18, 2.15, 0.16), darkSteelMat);
    post.position.set(0, 1.10, -0.08);
    post.castShadow = true;
    g.add(post);

    // Horizontal stereo camera boom (width 1.95 m at y = 2.18 m)
    const boom = new T.Mesh(new T.BoxGeometry(1.92, 0.11, 0.13), bluePowderMat);
    boom.position.set(0, 2.18, -0.05);
    boom.castShadow = true;
    g.add(boom);

    const irRingMat = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.1 });
    [-0.82, 0.82].forEach((cx) => {
      const pod = new T.Mesh(new T.BoxGeometry(0.18, 0.15, 0.16), darkSteelMat);
      pod.position.set(cx, 2.18, 0.04);
      g.add(pod);
      const lens = new T.Mesh(new T.CylinderGeometry(0.042, 0.042, 0.04, 24), aluMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(cx, 2.18, 0.12);
      g.add(lens);
      const ir = new T.Mesh(new T.TorusGeometry(0.046, 0.006, 10, 24), irRingMat);
      ir.position.set(cx, 2.18, 0.14);
      g.add(ir);
    });

    // Live 27" Alignment Telemetry Monitor at eye level (y = 1.46 m)
    const monFrame = new T.Mesh(new T.BoxGeometry(0.66, 0.42, 0.032), darkSteelMat);
    monFrame.position.set(0, 1.48, 0.08);
    monFrame.castShadow = true;
    g.add(monFrame);
    const monScr = new T.Mesh(
      new T.PlaneGeometry(0.62, 0.38),
      new T.MeshStandardMaterial({ map: alignTex, emissiveMap: alignTex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.72, roughness: 0.2 })
    );
    monScr.position.set(0, 1.48, 0.098);
    g.add(monScr);

    return g;
  }

  // ==================== MAIN ASSEMBLER ====================
  function build(T, ferrariGltfScene) {
    const group = new T.Group();
    const concreteMaps = makeEpoxyConcreteMaps(T);
    const blueMaps = makeBrushedMetalMaps(T, '#163a8a', true);
    const darkMaps = makeBrushedMetalMaps(T, '#131926', true);
    const betaMaps = makeBrushedMetalMaps(T, '#c2410c', true);
    const aluMaps = makeBrushedMetalMaps(T, '#9aa6b5', false);
    const rotorMaps = makeBrakeRotorMaps(T);
    const carbonMaps = makeCarbonFiberMaps(T);
    const obdTex = makeScreenTex(T, 'obd');
    const alignTex = makeScreenTex(T, 'align');
    const hazardTex = makeHazardTex(T);

    const floorMat = new T.MeshStandardMaterial({
      map: concreteMaps.map,
      roughnessMap: concreteMaps.roughnessMap,
      bumpMap: concreteMaps.bumpMap,
      bumpScale: 0.008,
      roughness: 0.82,
      metalness: 0.08,
      envMapIntensity: 0.45,
    });
    const bluePowderMat = new T.MeshStandardMaterial({
      map: blueMaps.map,
      roughnessMap: blueMaps.roughnessMap,
      bumpMap: blueMaps.bumpMap,
      bumpScale: 0.003,
      roughness: 0.48,
      metalness: 0.35,
      envMapIntensity: 0.75,
    });
    const darkSteelMat = new T.MeshStandardMaterial({
      map: darkMaps.map,
      roughnessMap: darkMaps.roughnessMap,
      bumpMap: darkMaps.bumpMap,
      bumpScale: 0.003,
      roughness: 0.44,
      metalness: 0.62,
      envMapIntensity: 0.78,
    });
    const betaOrangeMat = new T.MeshStandardMaterial({
      map: betaMaps.map,
      roughnessMap: betaMaps.roughnessMap,
      bumpMap: betaMaps.bumpMap,
      bumpScale: 0.003,
      roughness: 0.38,
      metalness: 0.28,
      envMapIntensity: 0.75,
    });
    const chromeMat = new T.MeshStandardMaterial({
      color: 0xdbe4ee,
      roughnessMap: aluMaps.roughnessMap,
      metalness: 0.92,
      roughness: 0.16,
      envMapIntensity: 1.0,
    });
    const aluMat = new T.MeshStandardMaterial({
      map: aluMaps.map,
      roughnessMap: aluMaps.roughnessMap,
      bumpMap: aluMaps.bumpMap,
      bumpScale: 0.002,
      metalness: 0.85,
      roughness: 0.28,
      envMapIntensity: 0.85,
    });
    const rubberMat = new T.MeshStandardMaterial({
      color: 0x141820,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.25,
    });
    const carbonMat = new T.MeshStandardMaterial({
      map: carbonMaps.map,
      bumpMap: carbonMaps.bumpMap,
      bumpScale: 0.004,
      roughness: 0.34,
      metalness: 0.26,
      envMapIntensity: 0.78,
    });
    const caliperMat = new T.MeshPhysicalMaterial({
      color: 0xeab308,
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.9,
    });
    const hazardMat = new T.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.55,
      metalness: 0.15,
    });

    // 1. Real-scale Workshop Epoxy Concrete Floor Slab (6.40 m x 6.20 m x 0.12 m)
    const floor = new T.Mesh(new T.BoxGeometry(6.40, 0.12, 6.20), floorMat);
    floor.position.set(0, -0.06, 0);
    floor.receiveShadow = true;
    group.add(floor);

    // Subtle matte steel border trim around slab
    const borderMat = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.45 });
    const slabTrim = new T.Mesh(new T.BoxGeometry(6.46, 0.06, 6.26), borderMat);
    slabTrim.position.set(0, -0.09, 0);
    group.add(slabTrim);

    // 1b. Modern Studio-Workshop Architectural Back Wall (gives authentic bay depth instead of black void)
    const wallCv = document.createElement('canvas');
    wallCv.width = 1024; wallCv.height = 512;
    const wCtx = wallCv.getContext('2d');
    const wg = wCtx.createLinearGradient(0, 0, 0, 512);
    wg.addColorStop(0, '#0c1322'); wg.addColorStop(0.55, '#111a2c'); wg.addColorStop(1, '#090e1a');
    wCtx.fillStyle = wg; wCtx.fillRect(0, 0, 1024, 512);
    // Subtle architectural concrete wall panel joints
    wCtx.strokeStyle = 'rgba(148,163,184,0.12)'; wCtx.lineWidth = 2;
    for (let x = 128; x < 1024; x += 128) { wCtx.beginPath(); wCtx.moveTo(x, 0); wCtx.lineTo(x, 512); wCtx.stroke(); }
    wCtx.beginPath(); wCtx.moveTo(0, 320); wCtx.lineTo(1024, 320); wCtx.stroke();
    // Accent horizontal stripe + BAY 01 stencil
    wCtx.fillStyle = '#1d4ed8'; wCtx.fillRect(0, 314, 1024, 10);
    wCtx.fillStyle = '#facc15'; wCtx.fillRect(42, 46, 12, 62);
    wCtx.fillStyle = '#e2e8f0'; wCtx.font = 'bold 44px sans-serif'; wCtx.fillText('BAY 01', 68, 84);
    wCtx.fillStyle = '#64748b'; wCtx.font = 'bold 20px monospace'; wCtx.fillText('AMK SKILLHUB · DIAGNOSTIC & LIFT STUDIO', 68, 112);
    const wallTex = new T.CanvasTexture(wallCv); wallTex.encoding = T.sRGBEncoding;
    const backWall = new T.Mesh(
      new T.BoxGeometry(6.40, 3.85, 0.14),
      new T.MeshStandardMaterial({ map: wallTex, roughness: 0.78, metalness: 0.12, envMapIntensity: 0.4 })
    );
    backWall.position.set(0, 1.925, -3.05);
    backWall.receiveShadow = true;
    group.add(backWall);

    // Recessed architectural linear LED lightbars mounted high on the workshop back wall
    const ledStripMat = new T.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0xbae6fd, emissiveIntensity: 1.65, roughness: 0.2 });
    [-1.75, 1.75].forEach((lx) => {
      const ledHousing = new T.Mesh(new T.BoxGeometry(2.15, 0.065, 0.06), darkSteelMat);
      ledHousing.position.set(lx, 3.45, -2.96);
      group.add(ledHousing);
      const ledDiffuser = new T.Mesh(new T.BoxGeometry(2.08, 0.032, 0.025), ledStripMat);
      ledDiffuser.position.set(lx, 3.45, -2.925);
      group.add(ledDiffuser);
    });

    // Soft grounded contact-AO shadow decals under heavy equipment
    const aoCv = document.createElement('canvas');
    aoCv.width = 128; aoCv.height = 128;
    const aCtx = aoCv.getContext('2d');
    const aGrad = aCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
    aGrad.addColorStop(0, 'rgba(0,0,0,0.58)');
    aGrad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
    aGrad.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = aGrad; aCtx.fillRect(0, 0, 128, 128);
    const aoTex = new T.CanvasTexture(aoCv);
    const aoMat = new T.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false });
    [
      [0, 0, 2.2, 4.4],          // Under lifted Ferrari
      [-1.47, -0.08, 0.95, 0.95], // Left lift post
      [1.47, -0.08, 0.95, 0.95],  // Right lift post
      [2.25, 1.25, 1.05, 0.85],   // Beta tool trolley
      [-1.95, 2.38, 0.95, 0.85],  // Hoffman alignment stand
      [-2.45, 1.38, 0.65, 0.65],  // Demo brake stand
    ].forEach(([ax, az, aw, ad]) => {
      const aoPlane = new T.Mesh(new T.PlaneGeometry(aw, ad), aoMat);
      aoPlane.rotation.x = -Math.PI / 2;
      aoPlane.position.set(ax, 0.004, az);
      group.add(aoPlane);
    });

    // 2. Ferrari 458 GT scaled to EXACT real-world length = 4.53 meters!
    const LIFT_Y = 0.72; // Lifted 72 cm above bay floor for full underbody & brake inspection
    const carHolder = new T.Group();
    if (ferrariGltfScene) {
      upgradeFerrariMaterials(T, ferrariGltfScene, carbonMaps);
      ferrariGltfScene.updateMatrixWorld(true);
      const rawBox = new T.Box3().setFromObject(ferrariGltfScene);
      const rawSize = rawBox.getSize(new T.Vector3());
      const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 1e-4);
      const scaleToMeters = 4.53 / maxDim; // Exact Ferrari 458 length: 4.53 m
      ferrariGltfScene.scale.multiplyScalar(scaleToMeters);
      ferrariGltfScene.updateMatrixWorld(true);

      // Ensure car faces +Z (front nose toward +Z, exhaust toward -Z)
      const b2 = new T.Box3().setFromObject(ferrariGltfScene);
      const c2 = b2.getCenter(new T.Vector3());
      ferrariGltfScene.position.set(-c2.x, -b2.min.y, -c2.z);
      // Standard ferrari.glb faces -Z by default -> rotate Y by PI so nose faces +Z
      carHolder.rotation.y = Math.PI;
      carHolder.add(ferrariGltfScene);

      // Add high-poly perforated brake discs + Brembo calipers inside all 4 wheel wells (real wheelbase 2.65 m, track 1.67 m)
      const wheelCoords = [
        [-0.82, 0.34, 1.32],
        [0.82, 0.34, 1.32],
        [-0.84, 0.35, -1.33],
        [0.84, 0.35, -1.33],
      ];
      wheelCoords.forEach(([wx, wy, wz]) => {
        const br = buildBrakeAssembly(T, rotorMaps, caliperMat, aluMat);
        br.position.set(wx, wy, wz);
        if (wx > 0) br.rotation.y = Math.PI;
        carHolder.add(br);
      });

      // Add high-poly quad titanium exhaust & carbon diffuser under rear bumper
      const under = buildQuadExhaustAndUnderbody(T, chromeMat, carbonMat, darkSteelMat);
      carHolder.add(under);
    }
    carHolder.position.set(0, LIFT_Y, 0.0);
    group.add(carHolder);

    // 3. Real-scale Nussbaum 2-Post Hydraulic Lift (arms contact car chassis cleanly at LIFT_Y + 0.04 m)
    const lift = buildTwoPostLift(T, bluePowderMat, darkSteelMat, chromeMat, rubberMat, hazardMat, LIFT_Y - 0.02);
    group.add(lift);

    // 4. Beta 7-drawer tool trolley + live OBD-II diagnostic laptop (right-front of bay)
    const trolley = buildBetaToolTrolley(T, betaOrangeMat, darkSteelMat, aluMat, rubberMat, obdTex);
    trolley.position.set(2.25, 0, 1.25);
    trolley.rotation.y = -0.58;
    group.add(trolley);

    // 5. Hoffman 3D Wheel Alignment Stand (positioned in front of the bay at z = +2.68 m, facing car)
    const alignStand = buildHoffmanAlignmentStand(T, darkSteelMat, bluePowderMat, aluMat, alignTex);
    alignStand.position.set(-1.95, 0, 2.38);
    alignStand.rotation.y = 0.52;
    group.add(alignStand);

    // 6. Demo high-poly perforated brake rotor & caliper inspection stand next to left post
    const demoStand = new T.Group();
    const dsBase = new T.Mesh(new T.CylinderGeometry(0.26, 0.28, 0.04, 32), darkSteelMat);
    dsBase.position.y = 0.02;
    demoStand.add(dsBase);
    const dsPost = new T.Mesh(new T.CylinderGeometry(0.032, 0.036, 0.72, 20), chromeMat);
    dsPost.position.y = 0.38;
    demoStand.add(dsPost);
    const demoBrake = buildBrakeAssembly(T, rotorMaps, caliperMat, aluMat);
    demoBrake.position.set(0, 0.82, 0);
    demoBrake.rotation.y = 0.45;
    demoStand.add(demoBrake);
    demoStand.position.set(-2.45, 0, 1.38);
    group.add(demoStand);

    // Subtle under-lift LED inspection worklight illuminating the quad exhaust & underbody
    const underLed = new T.PointLight(0xbae6fd, 0.55, 3.8, 2);
    underLed.position.set(0, 0.30, -0.45);
    group.add(underLed);

    // Gentle rotation animation only on the demo brake rotor so live inspection feels alive
    const animators = [
      (sec) => {
        demoBrake.rotation.y = 0.45 + Math.sin(sec * 0.6) * 0.35;
      },
    ];

    return {
      group,
      animators,
      // Real-meter camera home framing (captures full 3.76m Nussbaum lift arch, 4.53m Ferrari, Beta trolley & Hoffman stand!)
      homePos: new T.Vector3(5.35, 2.55, 6.45),
      homeTarget: new T.Vector3(0.0, 1.48, 0.15),
      minDistance: 2.1,
      maxDistance: 13.5,
      hidePodium: true,
    };
  }

  return { build };
})();
