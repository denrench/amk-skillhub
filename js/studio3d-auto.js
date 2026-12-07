/**
 * AMK SkillHub × NyVor · 3D Studio: Authentic Disassemblable Automobile & Working DOHC Turbo Engine
 * Serves BOTH 'automechanic' and 'autoelectric':
 *  - View 1 ("Полный автомобиль"): Real high-poly sculpted Ferrari 458 GT GLB body & 4 individual
 *    removable wheels + full spaceframe chassis, cross-drilled Ø380mm brakes & 6-piston Brembo calipers,
 *    working internal DOHC engine, 6-speed gearbox, quad titanium exhaust, radiators, and full 12V/CAN electrics.
 *  - View 2 ("ДВС в разборе"): Engineering-accurate, animated 4-cylinder 2.0L DOHC 16V Turbo Engine
 *    on a workshop stand with real reciprocating pistons, connecting rods, crankshaft, combustion flash (1-3-4-2),
 *    twin rotating camshafts actuating 16 valves, timing belt/gears, turbocharger, intake + fuel rail & oil pan.
 */
(function () {
  'use strict';

  function makeTube(T, pts, radius, color, emissive, metalness, roughness) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.TubeGeometry(curve, 28, radius, 10, false);
    const mat = new T.MeshStandardMaterial({
      color: color,
      roughness: roughness !== undefined ? roughness : 0.4,
      metalness: metalness !== undefined ? metalness : 0.4,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? 0.35 : 0
    });
    return { mesh: new T.Mesh(geo, mat), curve };
  }

  function buildPerforatedRotor(T, alumMat, redCaliperMat, darkMat) {
    const g = new T.Group();
    // Ventilated brake rotor disc
    const disc = new T.Mesh(new T.CylinderGeometry(0.195, 0.195, 0.032, 32), alumMat);
    disc.rotation.z = Math.PI / 2;
    g.add(disc);
    const hat = new T.Mesh(new T.CylinderGeometry(0.095, 0.105, 0.055, 20), darkMat);
    hat.rotation.z = Math.PI / 2;
    g.add(hat);
    // 6-piston Brembo caliper
    const cal = new T.Mesh(new T.BoxGeometry(0.085, 0.18, 0.11), redCaliperMat);
    cal.position.set(0, 0.04, -0.145);
    g.add(cal);
    return g;
  }

  /**
   * Builds the authentic, animated, 11-part disassemblable 4-Cylinder 2.0L DOHC 16V Turbo Engine.
   * Returns { rootGroup, animState, registerAllParts(api, offset, scale) }
   */
  function createDetailedEngine(api, opts) {
    const T = api.THREE;
    const isStand = !!(opts && opts.stand);
    const mats = {
      redCoat: new T.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.45 }),
      cncAlum: new T.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.28, metalness: 0.88, map: api.createMetalTexture('#dbe4ee', 'rgba(255,255,255,0.16)') }),
      castAlum: new T.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.52, metalness: 0.72 }),
      forgedSteel: new T.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.92 }),
      chrome: new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.12, metalness: 0.98 }),
      darkSteel: new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.68 }),
      castIron: new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.58 }),
      copper: new T.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.9 }),
      rubber: new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88, metalness: 0.08 }),
      anodizedBlue: new T.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.26, metalness: 0.82 }),
      hotTurbo: new T.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65, metalness: 0.62 }),
      plastic: new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.68, metalness: 0.12 })
    };

    const cylZ = [-0.36, -0.12, 0.12, 0.36]; // 4 cylinders spaced 24cm (scaled 1:1.6 for visual clarity on stand)
    const crankY = 0.78;
    const strokeR = 0.085;
    const rodLen = 0.26;
    const phases = [0, Math.PI, Math.PI, 0]; // True inline-4 180-deg flat-plane crank (1-3-4-2)
    const fireOffsets = [0, Math.PI * 3, Math.PI, Math.PI * 2]; // 4-stroke 720-deg cycle: 1 -> 3 -> 4 -> 2

    const anim = {
      crankGroup: null,
      pistons: [],
      rods: [],
      flashes: [],
      camL: null,
      camR: null,
      valves: [],
      timingGears: [],
      turboWheel: null
    };

    const container = new T.Group();
    if (opts && opts.position) container.position.set(opts.position[0], opts.position[1], opts.position[2]);
    if (opts && opts.scale) container.scale.setScalar(opts.scale);
    api.root.add(container);

    // Optional red workshop engine stand
    if (isStand) {
      const stand = new T.Group();
      const baseBar = new T.Mesh(new T.BoxGeometry(1.1, 0.06, 1.35), mats.darkSteel);
      baseBar.position.set(0, 0.04, 0);
      stand.add(baseBar);
      const post = new T.Mesh(new T.BoxGeometry(0.1, 0.78, 0.1), mats.redCoat);
      post.position.set(0, 0.42, -0.58);
      stand.add(post);
      const neck = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.2, 16), mats.darkSteel);
      neck.rotation.x = Math.PI / 2;
      neck.position.set(0, 0.78, -0.52);
      stand.add(neck);
      container.add(stand);
    }

    // 1. OIL PAN & OIL PICKUP (Масляный поддон)
    const oilPan = new T.Group();
    const sump = new T.Mesh(new T.BoxGeometry(0.46, 0.18, 0.96), mats.darkSteel);
    sump.position.set(0, 0.52, 0);
    oilPan.add(sump);
    const sumpDeep = new T.Mesh(new T.BoxGeometry(0.42, 0.1, 0.48), mats.darkSteel);
    sumpDeep.position.set(0, 0.4, -0.18);
    oilPan.add(sumpDeep);
    // Oil pickup tube & strainer screen
    const pickup = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.2, 10), mats.chrome);
    pickup.position.set(0, 0.58, -0.16);
    oilPan.add(pickup);
    const screen = new T.Mesh(new T.CylinderGeometry(0.065, 0.055, 0.04, 14), mats.copper);
    screen.position.set(0, 0.47, -0.16);
    oilPan.add(screen);
    // Drain plug
    const drain = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.03, 6), mats.copper);
    drain.rotation.z = Math.PI / 2;
    drain.position.set(0.22, 0.4, -0.2);
    oilPan.add(drain);
    container.add(oilPan);

    // 2. ENGINE BLOCK WITH 4 HONED CYLINDER LINERS (Блок цилиндров — isShell: true for X-Ray!)
    const block = new T.Group();
    const blockMat = mats.castAlum.clone();
    const outerBlock = new T.Mesh(new T.BoxGeometry(0.48, 0.54, 0.98), blockMat);
    outerBlock.position.set(0, 0.92, 0);
    block.add(outerBlock);
    // 4 visible honed steel cylinder liners & coolant jacket collars
    cylZ.forEach(z => {
      const liner = new T.Mesh(
        new T.CylinderGeometry(0.095, 0.095, 0.44, 24, 1, true),
        new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18, side: T.DoubleSide })
      );
      liner.position.set(0, 0.98, z);
      block.add(liner);
    });
    // Side reinforcement ribs
    [-0.25, 0.25].forEach(x => {
      for (let i = 0; i < 4; i++) {
        const rib = new T.Mesh(new T.BoxGeometry(0.03, 0.36, 0.035), blockMat);
        rib.position.set(x, 0.9, -0.32 + i * 0.21);
        block.add(rib);
      }
    });
    container.add(block);

    // 3. ROTATING ASSEMBLY: CRANKSHAFT, 4 PISTONS WITH RINGS, CONRODS & FLYWHEEL (КШМ)
    const rotating = new T.Group();
    const crankGrp = new T.Group();
    crankGrp.position.set(0, crankY, 0);

    // Main crankshaft journal axis
    const mainShaft = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 1.06, 20), mats.forgedSteel);
    mainShaft.rotation.x = Math.PI / 2;
    crankGrp.add(mainShaft);

    // Counterweights & offset crankpins
    cylZ.forEach((z, idx) => {
      const ang = phases[idx];
      const px = Math.sin(ang) * strokeR;
      const py = Math.cos(ang) * strokeR;
      // 2 counterweights per throw
      [-0.055, 0.055].forEach(dz => {
        const web = new T.Mesh(new T.BoxGeometry(0.09, 0.18, 0.025), mats.castIron);
        web.position.set(px * 0.45, py * 0.45, z + dz);
        web.rotation.z = -ang;
        crankGrp.add(web);
      });
      // Crankpin
      const pin = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, 0.09, 14), mats.chrome);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(px, py, z);
      crankGrp.add(pin);
    });

    // Flywheel with starter ring gear at rear (-Z)
    const flywheel = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.045, 36), mats.castIron);
    flywheel.rotation.x = Math.PI / 2;
    flywheel.position.set(0, 0, -0.53);
    crankGrp.add(flywheel);
    const ringGear = new T.Mesh(new T.TorusGeometry(0.245, 0.014, 8, 36), mats.forgedSteel);
    ringGear.position.set(0, 0, -0.53);
    crankGrp.add(ringGear);

    rotating.add(crankGrp);
    anim.crankGroup = crankGrp;

    // 4 Pistons + Connecting Rods + Combustion Flash Glows
    cylZ.forEach((z, idx) => {
      const pGrp = new T.Group();
      const crown = new T.Mesh(new T.CylinderGeometry(0.088, 0.088, 0.11, 24), mats.cncAlum);
      pGrp.add(crown);
      // 2 compression rings + 1 oil scraper ring
      [0.036, 0.018, 0.0].forEach((ry, ri) => {
        const ring = new T.Mesh(new T.TorusGeometry(0.089, 0.004, 6, 24), ri === 2 ? mats.copper : mats.darkSteel);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        pGrp.add(ring);
      });
      pGrp.position.set(0, crankY + rodLen + strokeR, z);
      rotating.add(pGrp);
      anim.pistons.push({ group: pGrp, z, phase: phases[idx], fireOffset: fireOffsets[idx] });

      // Forged H-beam connecting rod
      const rodGrp = new T.Group();
      const beam = new T.Mesh(new T.BoxGeometry(0.03, rodLen, 0.022), mats.forgedSteel);
      beam.position.y = -rodLen / 2;
      rodGrp.add(beam);
      const bigEnd = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.045, 16), mats.forgedSteel);
      bigEnd.rotation.x = Math.PI / 2;
      bigEnd.position.y = -rodLen;
      rodGrp.add(bigEnd);
      rodGrp.position.set(0, crankY + rodLen + strokeR, z);
      rotating.add(rodGrp);
      anim.rods.push(rodGrp);

      // Combustion flash disc at TDC
      const flashMat = new T.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.0 });
      const flash = new T.Mesh(new T.CylinderGeometry(0.082, 0.082, 0.025, 18), flashMat);
      flash.position.set(0, 1.19, z);
      rotating.add(flash);
      anim.flashes.push(flashMat);
    });
    container.add(rotating);

    // 4. CYLINDER HEAD & MLS HEAD GASKET (ГБЦ + Прокладка ГБЦ)
    const head = new T.Group();
    // Copper/Steel MLS Head Gasket
    const gasket = new T.Mesh(new T.BoxGeometry(0.49, 0.016, 0.99), mats.copper);
    gasket.position.set(0, 1.2, 0);
    head.add(gasket);
    // CNC Cylinder Head Body
    const headBody = new T.Mesh(new T.BoxGeometry(0.5, 0.22, 0.98), mats.cncAlum);
    headBody.position.set(0, 1.32, 0);
    head.add(headBody);
    container.add(head);

    // 5. TWIN DOHC CAMSHAFTS & 16 VALVES WITH SPRINGS (Распредвалы и 16 клапанов)
    const cams = new T.Group();
    function buildCamshaft(xPos) {
      const cg = new T.Group();
      cg.position.set(xPos, 1.48, 0);
      const shaft = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1.02, 16), mats.forgedSteel);
      shaft.rotation.x = Math.PI / 2;
      cg.add(shaft);
      cylZ.forEach((z, ci) => {
        [-0.04, 0.04].forEach(dz => {
          const lobe = new T.Mesh(new T.CylinderGeometry(0.036, 0.024, 0.022, 12), mats.chrome);
          lobe.rotation.x = Math.PI / 2;
          lobe.scale.set(1, 1.35, 1);
          lobe.position.set(0, 0.012, z + dz);
          lobe.rotation.z = ci * (Math.PI / 2);
          cg.add(lobe);
        });
      });
      return cg;
    }
    anim.camL = buildCamshaft(-0.12);
    anim.camR = buildCamshaft(0.12);
    cams.add(anim.camL);
    cams.add(anim.camR);

    // 16 Valves (8 intake + 8 exhaust) with helical springs
    cylZ.forEach((z, ci) => {
      [-0.12, 0.12].forEach((x, side) => {
        [-0.04, 0.04].forEach(dz => {
          const vGrp = new T.Group();
          const stem = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.16, 8), mats.chrome);
          vGrp.add(stem);
          const headDisc = new T.Mesh(new T.CylinderGeometry(0.026, 0.022, 0.012, 12), mats.forgedSteel);
          headDisc.position.y = -0.08;
          vGrp.add(headDisc);
          const spring = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.08, 10, 4, true), new T.MeshStandardMaterial({ color: 0xeab308, wireframe: true }));
          spring.position.y = 0.02;
          vGrp.add(spring);
          vGrp.position.set(x, 1.36, z + dz);
          cams.add(vGrp);
          anim.valves.push({ group: vGrp, baseY: 1.36, phase: fireOffsets[ci] + (side === 0 ? 0 : Math.PI) });
        });
      });
    });
    container.add(cams);

    // 6. VALVE COVER (Клапанная крышка DOHC 16V)
    const valveCover = new T.Group();
    const vcMain = new T.Mesh(new T.BoxGeometry(0.46, 0.13, 0.94), mats.redCoat);
    vcMain.position.set(0, 1.56, 0);
    valveCover.add(vcMain);
    // Oil filler cap
    const oilCap = new T.Mesh(new T.CylinderGeometry(0.048, 0.048, 0.04, 16), mats.darkSteel);
    oilCap.position.set(0.14, 1.64, 0.34);
    valveCover.add(oilCap);
    // Central aluminum spark-plug valley trim
    const valley = new T.Mesh(new T.BoxGeometry(0.12, 0.02, 0.86), mats.cncAlum);
    valley.position.set(0, 1.63, 0);
    valveCover.add(valley);
    container.add(valveCover);

    // 7. 4 IGNITION COILS (COP) & SPARK PLUGS (Катушки зажигания и свечи)
    const coils = new T.Group();
    cylZ.forEach(z => {
      const plug = new T.Mesh(new T.CylinderGeometry(0.014, 0.012, 0.16, 10), mats.chrome);
      plug.position.set(0, 1.54, z);
      coils.add(plug);
      const coilTop = new T.Mesh(new T.BoxGeometry(0.07, 0.045, 0.07), mats.plastic);
      coilTop.position.set(0, 1.66, z);
      coils.add(coilTop);
      const connector = new T.Mesh(new T.BoxGeometry(0.04, 0.025, 0.03), mats.anodizedBlue);
      connector.position.set(-0.045, 1.66, z);
      coils.add(connector);
    });
    container.add(coils);

    // 8. TIMING BELT, CAM GEARS & PULLEYS (Привод ГРМ)
    const timing = new T.Group();
    // 2 Anodized Camshaft Sprockets + Crank Sprocket + Tensioner
    const gearDefs = [
      { x: -0.12, y: 1.48, r: 0.095, mat: mats.anodizedBlue, ratio: 0.5 },
      { x: 0.12, y: 1.48, r: 0.095, mat: mats.anodizedBlue, ratio: 0.5 },
      { x: 0, y: crankY, r: 0.085, mat: mats.forgedSteel, ratio: 1.0 },
      { x: -0.11, y: 1.12, r: 0.05, mat: mats.chrome, ratio: 1.4 }
    ];
    gearDefs.forEach(gd => {
      const g = new T.Group();
      const wheel = new T.Mesh(new T.CylinderGeometry(gd.r, gd.r, 0.045, 24), gd.mat);
      wheel.rotation.x = Math.PI / 2;
      g.add(wheel);
      // Spokes to make rotation clearly visible!
      const sp = new T.Mesh(new T.BoxGeometry(gd.r * 1.7, 0.022, 0.052), mats.darkSteel);
      g.add(sp);
      const sp2 = new T.Mesh(new T.BoxGeometry(0.022, gd.r * 1.7, 0.052), mats.darkSteel);
      g.add(sp2);
      g.position.set(gd.x, gd.y, 0.54);
      timing.add(g);
      anim.timingGears.push({ group: g, ratio: gd.ratio });
    });
    // Timing belt loop around gears
    const beltLoop = makeTube(T, [
      [-0.12, 1.575, 0.54], [0.12, 1.575, 0.54], [0.215, 1.48, 0.54],
      [0.085, crankY, 0.54], [0, crankY - 0.085, 0.54], [-0.085, crankY, 0.54],
      [-0.16, 1.12, 0.54], [-0.215, 1.48, 0.54], [-0.12, 1.575, 0.54]
    ], 0.016, 0x111827, 0x000000, 0.1, 0.85).mesh;
    timing.add(beltLoop);
    container.add(timing);

    // 9. TURBOCHARGER & 4-INTO-1 EXHAUST HEADER (Турбокомпрессор и выпускной коллектор)
    const turbo = new T.Group();
    cylZ.forEach(z => {
      const rTube = makeTube(T, [[0.24, 1.32, z], [0.42, 1.28, z * 0.7], [0.48, 1.08, 0.06]], 0.028, 0x94a3b8, 0x000000, 0.85, 0.3).mesh;
      turbo.add(rTube);
    });
    // Hot turbine snail (cast iron)
    const hotSnail = new T.Mesh(new T.TorusGeometry(0.11, 0.055, 14, 24), mats.hotTurbo);
    hotSnail.rotation.y = Math.PI / 2;
    hotSnail.position.set(0.48, 1.02, 0.08);
    turbo.add(hotSnail);
    // Cold compressor snail (polished aluminum)
    const coldSnail = new T.Mesh(new T.TorusGeometry(0.12, 0.058, 14, 24), mats.cncAlum);
    coldSnail.rotation.y = Math.PI / 2;
    coldSnail.position.set(0.48, 1.02, 0.24);
    turbo.add(coldSnail);
    // Spinning compressor impeller wheel inside inlet!
    const imp = new T.Group();
    imp.position.set(0.48, 1.02, 0.29);
    const iHub = new T.Mesh(new T.ConeGeometry(0.032, 0.06, 12), mats.anodizedBlue);
    iHub.rotation.x = Math.PI / 2;
    imp.add(iHub);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const b = new T.Mesh(new T.BoxGeometry(0.014, 0.075, 0.02), mats.chrome);
      b.position.set(Math.cos(a) * 0.04, Math.sin(a) * 0.04, -0.01);
      b.rotation.z = a;
      imp.add(b);
    }
    turbo.add(imp);
    anim.turboWheel = imp;
    container.add(turbo);

    // 10. INTAKE PLENUM, THROTTLE BODY & FUEL RAIL (Впускной ресивер и топливная рампа)
    const intake = new T.Group();
    const plenum = new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.86, 20), mats.cncAlum);
    plenum.rotation.x = Math.PI / 2;
    plenum.position.set(-0.44, 1.24, 0);
    intake.add(plenum);
    cylZ.forEach(z => {
      const run = makeTube(T, [[-0.24, 1.32, z], [-0.36, 1.32, z], [-0.44, 1.24, z]], 0.032, 0xcbd5e1, 0x000000, 0.8, 0.32).mesh;
      intake.add(run);
      // Fuel injector
      const inj = new T.Mesh(new T.CylinderGeometry(0.014, 0.01, 0.09, 10), mats.anodizedBlue);
      inj.position.set(-0.29, 1.4, z);
      inj.rotation.z = 0.35;
      intake.add(inj);
    });
    // Anodized Red Fuel Rail
    const rail = new T.Mesh(new T.BoxGeometry(0.045, 0.045, 0.84), mats.redCoat);
    rail.position.set(-0.31, 1.44, 0);
    intake.add(rail);
    // Throttle body
    const tb = new T.Mesh(new T.CylinderGeometry(0.068, 0.068, 0.14, 18), mats.darkSteel);
    tb.rotation.x = Math.PI / 2;
    tb.position.set(-0.44, 1.24, 0.48);
    intake.add(tb);
    container.add(intake);

    // 11. SIDE ACCESSORIES: ALTERNATOR, STARTER & OIL FILTER
    const acc = new T.Group();
    const altBody = new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.18, 20), mats.cncAlum);
    altBody.rotation.x = Math.PI / 2;
    altBody.position.set(-0.36, 0.88, 0.32);
    acc.add(altBody);
    const altStat = new T.Mesh(new T.CylinderGeometry(0.098, 0.098, 0.06, 20), mats.copper);
    altStat.rotation.x = Math.PI / 2;
    altStat.position.set(-0.36, 0.88, 0.32);
    acc.add(altStat);
    // Starter engaging flywheel
    const stBody = new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 0.24, 16), mats.darkSteel);
    stBody.rotation.x = Math.PI / 2;
    stBody.position.set(0.32, 0.72, -0.34);
    acc.add(stBody);
    const stSol = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.15, 14), mats.copper);
    stSol.rotation.x = Math.PI / 2;
    stSol.position.set(0.36, 0.8, -0.32);
    acc.add(stSol);
    // Spin-on oil filter
    const oilF = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.13, 18), mats.anodizedBlue);
    oilF.rotation.z = Math.PI / 2;
    oilF.position.set(-0.32, 0.68, -0.05);
    acc.add(oilF);
    container.add(acc);

    function registerStandParts() {
      api.registerPart({
        id: 'eng_valve_cover', name: 'Клапанная крышка DOHC 16V', category: 'ГБЦ и газораспределение',
        spec: 'Момент затяжки 10 Н·м · Прокладка NBR',
        desc: 'Герметизирует верхнюю часть ГБЦ от утечек масла и оснащена маслозаливной горловиной. Снимите крышку, чтобы увидеть распредвалы.',
        group: valveCover, explodeVec: [0, 1.05, 0]
      });
      api.registerPart({
        id: 'eng_coils', name: 'Катушки зажигания (4× COP) и свечи', category: 'Зажигание (Автоэлектрика)',
        spec: 'Зазор свечей 0.8 мм · Момент свечей 25 Н·м',
        desc: 'Индивидуальные катушки подают импульс 30 кВ на свечи в порядке работы цилиндров 1-3-4-2.',
        group: coils, explodeVec: [0, 1.45, 0]
      });
      api.registerPart({
        id: 'eng_camshafts', name: 'Два распредвала (DOHC) и 16 клапанов', category: 'Газораспределение (ГРМ)',
        spec: 'Зазоры: впуск 0.20 мм · выпуск 0.30 мм · ½ об. КВ',
        desc: 'Впускной и выпускной распредвалы вращаются вдвое медленнее коленвала, кулачками открывая 16 подпружиненных клапанов.',
        group: cams, explodeVec: [0, 0.72, 0]
      });
      api.registerPart({
        id: 'eng_head', name: 'Головка блока цилиндров (ГБЦ) + прокладка MLS', category: 'ГБЦ и камера сгорания',
        spec: 'Затяжка: 40 Н·м → +90° → +90° (от центра)',
        desc: 'Алюминиевая ГБЦ с каналами впуска/выпуска и многослойной металлической прокладкой (MLS) для герметизации камер сгорания.',
        group: head, explodeVec: [0, 0.44, 0]
      });
      api.registerPart({
        id: 'eng_block', name: 'Блок цилиндров с 4 гильзами (Прозрачный в Рентгене)', category: 'Остов двигателя',
        spec: 'Ø цилиндра 86 мм · Ход 86 мм · 1998 см³',
        desc: 'Силовой алюминиевый блок с чугунными хонингованными гильзами и рубашкой охлаждения. Включите «Рентген», чтобы видеть работу поршней внутри!',
        group: block, explodeVec: [0, 0.0, -0.55], isShell: true
      });
      api.registerPart({
        id: 'eng_rotating', name: 'КШМ: Коленвал, 4 поршня, шатуны и маховик', category: 'Кривошипно-шатунный механизм',
        spec: 'Порядок 1-3-4-2 · Зазор колец 0.25–0.40 мм',
        desc: 'Преобразует возвратно-поступательное движение 4 поршней от вспышки топлива в крутящий момент на коленвале и маховике.',
        group: rotating, explodeVec: [0, -0.08, 0.35]
      });
      api.registerPart({
        id: 'eng_timing', name: 'Привод ГРМ (Ремень, шестерни, натяжитель)', category: 'Газораспределение (ГРМ)',
        spec: 'Ресурс ремня 90 000 км · Метки ВМТ',
        desc: 'Жёстко синхронизирует вращение коленвала и обоих распредвалов. Обрыв или перескок ремня ведёт к встрече клапанов с поршнями.',
        group: timing, explodeVec: [0, 0.08, 0.85]
      });
      api.registerPart({
        id: 'eng_turbo', name: 'Турбокомпрессор и выпускной коллектор 4-1', category: 'Наддув и выпуск',
        spec: 'Наддув 1.2 бар · Обороты крыльчатки до 160 000 об/мин',
        desc: 'Отработавшие газы раскручивают горячую турбину, а холодная крыльчатка нагнетает сжатый воздух во впуск для прироста мощности.',
        group: turbo, explodeVec: [0.95, 0.15, 0]
      });
      api.registerPart({
        id: 'eng_intake', name: 'Впускной ресивер, дроссель и топливная рампа', category: 'Питание и впуск',
        spec: 'Давление в рампе 3.8 бар · 4 электрофорсунки',
        desc: 'Подаёт дозированный воздух через дроссельную заслонку и распыляет топливо форсунками перед впускными клапанами.',
        group: intake, explodeVec: [-0.95, 0.2, 0]
      });
      api.registerPart({
        id: 'eng_oilpan', name: 'Масляный поддон, маслоприёмник и пробка', category: 'Система смазки',
        spec: 'Объём 4.5 л · Масло 5W-30 · Пробка 35 Н·м',
        desc: 'Резервуар моторного масла с сетчатым маслоприёмником, откуда масляный насос подаёт масло под давлением к вкладышам КШМ.',
        group: oilPan, explodeVec: [0, -0.68, 0]
      });
      api.registerPart({
        id: 'eng_accessories', name: 'Генератор, стартер и масляный фильтр', category: 'Навесное оборудование',
        spec: 'Ген 14.2 В / 120 А · Стартер 1.4 кВт',
        desc: 'Навесные агрегаты двигателя: генератор заряжает АКБ, стартер крутит венец маховика при пуске, фильтр очищает масло.',
        group: acc, explodeVec: [-0.75, -0.35, 0.35]
      });
    }

    function updateKinematics(crankAngle) {
      if (anim.crankGroup) anim.crankGroup.rotation.z = -crankAngle;

      // Reciprocating pistons + swinging conrods + 4-stroke combustion flash
      for (let i = 0; i < anim.pistons.length; i++) {
        const p = anim.pistons[i];
        const theta = crankAngle + p.phase;
        const pinX = Math.sin(theta) * strokeR;
        const pinY = Math.cos(theta) * strokeR;
        const pistonY = crankY + pinY + Math.sqrt(Math.max(0.001, rodLen * rodLen - pinX * pinX));
        p.group.position.y = pistonY;

        const rod = anim.rods[i];
        rod.position.y = pistonY;
        rod.rotation.z = Math.atan2(pinX, pistonY - (crankY + pinY));

        // Combustion flash right after TDC on power stroke (every 720 degrees)
        const cycle720 = ((crankAngle + p.fireOffset) % (Math.PI * 4) + Math.PI * 4) % (Math.PI * 4);
        if (cycle720 < 0.55) {
          anim.flashes[i].opacity = (1 - cycle720 / 0.55) * 0.92;
        } else {
          anim.flashes[i].opacity = 0;
        }
      }

      // Camshafts rotate at 0.5x crankshaft speed & actuate 16 valves
      if (anim.camL) anim.camL.rotation.z = -crankAngle * 0.5;
      if (anim.camR) anim.camR.rotation.z = -crankAngle * 0.5;
      for (let v = 0; v < anim.valves.length; v++) {
        const vl = anim.valves[v];
        const lift = Math.max(0, Math.sin(crankAngle * 0.5 + vl.phase));
        vl.group.position.y = vl.baseY - lift * 0.032;
      }

      // Timing gears + turbo impeller
      for (let g = 0; g < anim.timingGears.length; g++) {
        anim.timingGears[g].group.rotation.z = -crankAngle * anim.timingGears[g].ratio;
      }
      if (anim.turboWheel) anim.turboWheel.rotation.z = -crankAngle * 3.8;
    }

    return { container, registerStandParts, updateKinematics };
  }

  function buildAutoModule(mode) {
    let apiRef = null;
    let viewMode = mode === 'automechanic' ? 'car' : 'car'; // 'car' | 'engine'
    let engineRpm = 900;
    let slowMo = false;
    let showCurrent = mode === 'autoelectric';
    let crankAngle = 0;
    let activeEngine = null;
    let fanMeshes = [];
    let currentParticles = [];
    let currentCurves = [];

    function renderPanel() {
      if (!apiRef) return;
      const body = apiRef.getPanelBody();
      const isElec = mode === 'autoelectric';
      const isEngView = viewMode === 'engine';

      const topHtml = `
        <div class="s3d-seg" role="group" aria-label="Выбор стенда автомобиля">
          <button type="button" class="${!isEngView ? 'is-active' : ''}" data-auto-view="car">Полный автомобиль</button>
          <button type="button" class="${isEngView ? 'is-active' : ''}" data-auto-view="engine">ДВС в разборе (крупно)</button>
        </div>
        <div class="s3d-telemetry-grid">
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${isElec && !isEngView ? 'Бортсеть 12В / CAN' : 'Обороты ДВС'}</span>
            <span class="s3d-tel-v" id="s3d-rpm-val">${isElec && !isEngView ? (engineRpm > 0 ? '14.2 В · 60 Ом' : '12.6 В · Покой') : (engineRpm + ' об/мин')}</span>
          </div>
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${isEngView ? 'Порядок / Наддув' : 'Стенд / База'}</span>
            <span class="s3d-tel-v">${isEngView ? '1-3-4-2 · ' + (engineRpm > 2000 ? '1.2 бар' : '0.3 бар') : 'GT 4.53м · Ø380мм'}</span>
          </div>
        </div>
        <div class="s3d-design-row">
          <span style="font-size:0.74rem;color:var(--muted);white-space:nowrap;">Газ (RPM):</span>
          <input type="range" id="s3d-auto-rpm" min="0" max="6000" step="100" value="${engineRpm}" aria-label="Обороты двигателя">
        </div>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <button type="button" class="s3d-btn ${slowMo ? 'primary' : ''}" id="s3d-auto-slow">${slowMo ? 'Slow-Mo (4 такта): ВКЛ' : 'Slow-Mo (4 такта)'}</button>
          ${!isEngView ? `<button type="button" class="s3d-btn ${showCurrent ? 'primary' : ''}" id="s3d-auto-curr">${showCurrent ? 'Ток 12В/CAN: ВКЛ' : 'Ток 12В / CAN'}</button>` : ''}
        </div>
      `;

      apiRef.renderDefaultInspector(body, { topHtml });

      body.querySelectorAll('[data-auto-view]').forEach(btn => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-auto-view');
          if (next !== viewMode) {
            viewMode = next;
            apiRef.loadProfession(mode);
          }
        });
      });

      const rpmInp = document.getElementById('s3d-auto-rpm');
      const rpmVal = document.getElementById('s3d-rpm-val');
      if (rpmInp) {
        rpmInp.addEventListener('input', () => {
          engineRpm = Number(rpmInp.value) || 0;
          if (rpmVal && (!isElec || isEngView)) rpmVal.textContent = engineRpm + ' об/мин';
        });
      }

      const slowBtn = document.getElementById('s3d-auto-slow');
      if (slowBtn) slowBtn.addEventListener('click', () => { slowMo = !slowMo; renderPanel(); });

      const curBtn = document.getElementById('s3d-auto-curr');
      if (curBtn) curBtn.addEventListener('click', () => {
        showCurrent = !showCurrent;
        currentParticles.forEach(p => { p.mesh.visible = showCurrent; });
        renderPanel();
      });
    }

    function mountFullCar(api) {
      const T = api.THREE;
      const root = api.root;
      let disposed = false;

      api.setBadge(mode === 'autoelectric'
        ? 'Автоэлектрика · Реальный 3D GT Автомобиль · Жгуты 12В & CAN'
        : 'Автомеханика · Реальный 3D GT Автомобиль · Полная разборка');
      api.setPanelHeader(
        mode === 'autoelectric' ? 'Разборный GT · Автоэлектрика' : 'Разборный GT · Автомеханика',
        'Снимайте кузов и колёса, осматривайте работающий ДВС, тормоза и жгуты'
      );

      const darkMetal = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.78 });
      const alumMat = new T.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.28, metalness: 0.88, map: api.createMetalTexture('#dbe4ee', 'rgba(255,255,255,0.14)') });
      const redBrakeMat = new T.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.26, metalness: 0.5 });
      const copperMat = new T.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.9 });
      const chromeMat = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.14, metalness: 0.96 });
      const plasticMat = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.12 });

      // 1. ALUMINUM SPACEFRAME CHASSIS (Real Ferrari wheelbase: 2.65m, track: 1.67m)
      const chassis = new T.Group();
      const undertray = new T.Mesh(new T.BoxGeometry(1.56, 0.08, 3.85), darkMetal);
      undertray.position.set(0, 0.22, 0);
      chassis.add(undertray);
      [-0.64, 0.64].forEach(x => {
        const rail = new T.Mesh(new T.BoxGeometry(0.09, 0.14, 3.65), alumMat);
        rail.position.set(x, 0.28, 0);
        chassis.add(rail);
      });
      // Engine bay subframe cradle (mid-rear)
      [-0.46, 0.46].forEach(x => {
        const cradle = new T.Mesh(new T.BoxGeometry(0.07, 0.1, 1.45), alumMat);
        cradle.position.set(x, 0.44, -0.88);
        chassis.add(cradle);
      });
      root.add(chassis);
      api.registerPart({
        id: 'chassis', name: 'Алюминиевая пространственная рама (Spaceframe)', category: 'Шасси и силовая база',
        spec: 'Сплав Al-Si 6061 · Колёсная база 2650 мм',
        desc: 'Силовой алюминиевый монокок с передним и задним подрамниками для крепления подвески и двигателя.',
        group: chassis, explodeVec: [0, -0.35, 0]
      });

      // 2. HIGH-POLY PERFORATED BRAKES (Ø380mm) + 6-PISTON BREMBO + COILOVER SUSPENSION
      const brakes = new T.Group();
      const wheelCoords = [[0.82, 0.34, 1.32], [-0.82, 0.34, 1.32], [0.84, 0.35, -1.32], [-0.84, 0.35, -1.32]];
      wheelCoords.forEach(([x, y, z]) => {
        const rotor = buildPerforatedRotor(T, alumMat, redBrakeMat, darkMetal);
        rotor.position.set(x, y, z);
        brakes.add(rotor);
        // Double wishbone arms + Yellow coilover damper
        const arm = new T.Mesh(new T.BoxGeometry(0.32, 0.035, 0.14), alumMat);
        arm.position.set(x * 0.72, y - 0.04, z);
        brakes.add(arm);
        const damper = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.42, 12), chromeMat);
        damper.position.set(x * 0.78, y + 0.22, z);
        brakes.add(damper);
        const spring = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.26, 12, 5, true), new T.MeshStandardMaterial({ color: 0xeab308, wireframe: true }));
        spring.position.set(x * 0.78, y + 0.24, z);
        brakes.add(spring);
      });
      root.add(brakes);
      api.registerPart({
        id: 'brakes_suspension', name: 'Перфорированные тормоза Ø380 мм, Brembo и подвеска', category: 'Автомеханика · Ходовая',
        spec: 'Карбон-керамика Ø380 мм · 6 поршней · 115 Н·м',
        desc: 'Снимите любое колесо для прямого осмотра вентилируемого диска, 6-поршневого суппорта Brembo и двухрычажной подвески.',
        group: brakes, explodeVec: [0, -0.15, 0.45]
      });

      // 3. WORKING DOHC TURBO ENGINE MOUNTED IN THE CAR'S ENGINE BAY!
      activeEngine = createDetailedEngine(api, { stand: false, position: [0, -0.12, -0.68], scale: 0.78 });
      api.registerPart({
        id: 'car_engine', name: 'Работающий ДВС DOHC 16V Turbo (Поршни, ГРМ, Турбина)', category: 'Автомеханика · Силовая установка',
        spec: '2.0L / 4 цил · 1-3-4-2 · Нажмите «ДВС в разборе» для разборки до поршня!',
        desc: 'Полноценный анимированный двигатель внутри моторного отсека. Переключитесь в режим «ДВС в разборе (крупно)» для разборки ГБЦ, распредвалов, поршней и турбины.',
        group: activeEngine.container, explodeVec: [0, 0.95, -0.55]
      });

      // 4. 7-SPEED DUAL-CLUTCH TRANSMISSION & HALF-SHAFTS
      const trans = new T.Group();
      const gbox = new T.Mesh(new T.CylinderGeometry(0.18, 0.23, 0.62, 18), alumMat);
      gbox.rotation.x = Math.PI / 2;
      gbox.position.set(0, 0.42, -1.42);
      trans.add(gbox);
      const axleRear = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 1.56, 14), chromeMat);
      axleRear.rotation.z = Math.PI / 2;
      axleRear.position.set(0, 0.36, -1.32);
      trans.add(axleRear);
      root.add(trans);
      api.registerPart({
        id: 'transmission', name: '7-ступенчатая КПП (DCT) и полуоси привода', category: 'Автомеханика · Трансмиссия',
        spec: 'Двойное сцепление · Дифференциал E-Diff3',
        desc: 'Коробка передач с двумя сцеплениями в блоке с задним электронно-управляемым дифференциалом.',
        group: trans, explodeVec: [0, -0.45, -0.75]
      });

      // 5. QUAD TITANIUM EXHAUST SYSTEM
      const exhaust = new T.Group();
      exhaust.add(makeTube(T, [[0.35, 0.56, -0.78], [0.36, 0.34, -1.55], [0.22, 0.34, -2.08]], 0.034, 0xcbd5e1, 0x000000, 0.9, 0.22).mesh);
      exhaust.add(makeTube(T, [[-0.35, 0.56, -0.78], [-0.36, 0.34, -1.55], [-0.22, 0.34, -2.08]], 0.034, 0xcbd5e1, 0x000000, 0.9, 0.22).mesh);
      const muf = new T.Mesh(new T.BoxGeometry(0.72, 0.18, 0.32), chromeMat);
      muf.position.set(0, 0.35, -1.86);
      exhaust.add(muf);
      [-0.24, -0.14, 0.14, 0.24].forEach(x => {
        const tip = new T.Mesh(new T.CylinderGeometry(0.038, 0.038, 0.18, 16), chromeMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(x, 0.34, -2.14);
        exhaust.add(tip);
      });
      root.add(exhaust);
      api.registerPart({
        id: 'exhaust', name: 'Титановая выпускная система (4 ствола) и катализаторы', category: 'Автомеханика · Выхлоп',
        spec: 'Титановый сплав · 2× лямбда-зонда · Клапан байпаса',
        desc: 'Симметричный спортивный выпуск с двумя катализаторами и четырьмя полированными патрубками.',
        group: exhaust, explodeVec: [0, -0.25, -1.25]
      });

      // 6. FRONT TWIN RADIATORS & SPINNING COOLING FANS
      const rad = new T.Group();
      [-0.42, 0.42].forEach(x => {
        const core = new T.Mesh(new T.BoxGeometry(0.54, 0.36, 0.07), alumMat);
        core.position.set(x, 0.42, 1.72);
        rad.add(core);
        const f = new T.Group();
        f.position.set(x, 0.42, 1.66);
        for (let i = 0; i < 6; i++) {
          const bl = new T.Mesh(new T.BoxGeometry(0.04, 0.14, 0.012), plasticMat);
          const a = (i / 6) * Math.PI * 2;
          bl.position.set(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0);
          bl.rotation.z = a;
          f.add(bl);
        }
        rad.add(f);
        fanMeshes.push(f);
      });
      root.add(rad);
      api.registerPart({
        id: 'radiator', name: 'Двойные радиаторы охлаждения и электровентиляторы', category: 'Автомеханика · Охлаждение',
        spec: 'Антифриз G12+ · Рабочая t° 90–96°C',
        desc: 'Отводят тепло от двигателя через продольные магистрали охлаждения к передним воздухозаборникам.',
        group: rad, explodeVec: [0, 0.2, 1.15]
      });

      // 7. ELECTRICAL SYSTEM: 12V BATTERY, ECU, FUSE BOX & 3D POWER/CAN WIRING HARNESS
      const elec = new T.Group();
      const bat = new T.Mesh(new T.BoxGeometry(0.28, 0.22, 0.22), plasticMat);
      bat.position.set(0.42, 0.42, 1.22);
      elec.add(bat);
      const pPost = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.05, 10), redBrakeMat);
      pPost.position.set(0.35, 0.55, 1.22);
      elec.add(pPost);
      const ecuBox = new T.Mesh(new T.BoxGeometry(0.24, 0.06, 0.22), alumMat);
      ecuBox.position.set(-0.46, 0.56, -0.32);
      elec.add(ecuBox);
      const fuseBox = new T.Mesh(new T.BoxGeometry(0.2, 0.1, 0.24), plasticMat);
      fuseBox.position.set(-0.42, 0.42, 1.22);
      elec.add(fuseBox);

      const cableDefs = [
        { pts: [[0.35, 0.55, 1.22], [0.46, 0.32, 0.2], [0.25, 0.46, -0.95]], r: 0.016, col: 0xef4444, em: 0xdc2626 }, // +12V Battery -> Engine Starter/Alt
        { pts: [[0.35, 0.55, 1.22], [0, 0.42, 1.3], [-0.42, 0.46, 1.22]], r: 0.013, col: 0xf59e0b, em: 0xd97706 },     // +12V -> Fuse Box
        { pts: [[-0.42, 0.46, 1.22], [-0.48, 0.34, 0.4], [-0.46, 0.56, -0.32]], r: 0.012, col: 0x38bdf8, em: 0x0284c7 }, // CAN Bus -> ECU
        { pts: [[-0.46, 0.56, -0.32], [-0.18, 0.88, -0.45], [0, 1.05, -0.68]], r: 0.01, col: 0x22c55e, em: 0x16a34a }    // ECU -> Ignition Coils
      ];
      cableDefs.forEach(cd => {
        const res = makeTube(T, cd.pts, cd.r, cd.col, cd.em, 0.2, 0.45);
        elec.add(res.mesh);
        currentCurves.push({ curve: res.curve, color: cd.col });
      });
      currentCurves.forEach((cc, idx) => {
        const pGeo = new T.SphereGeometry(0.028, 10, 10);
        const pMat = new T.MeshBasicMaterial({ color: cc.color });
        for (let k = 0; k < 2; k++) {
          const m = new T.Mesh(pGeo, pMat);
          m.visible = showCurrent;
          elec.add(m);
          currentParticles.push({ mesh: m, curve: cc.curve, phase: (idx * 0.19 + k * 0.5) % 1 });
        }
      });
      root.add(elec);
      api.registerPart({
        id: 'wiring_harness', name: 'АКБ 12В, ЭБУ, блок реле и жгут CAN-шины', category: 'Автоэлектрика · Бортсеть',
        spec: '12.6 В покой · 14.2 В заряд · CAN 500 кбит/с',
        desc: 'Полная трассировка силового кабеля +12В от АКБ до двигателя, монтажного блока предохранителей и шины управления ЭБУ.',
        group: elec, explodeVec: [0, 0.85, 0.45]
      });

      // 8. LOAD REAL HIGH-POLY SCULPTED FERRARI 458 GT GLB (BODY + 4 REMOVABLE WHEELS!)
      if (api.loadGLB) {
        api.loadGLB('assets/photoreal/ferrari_gt/ferrari.glb').then((gltfScene) => {
          if (disposed || !api.root) return;
          // Normalize Ferrari to true 4.53m length, centered, tires resting on y=0, facing +Z
          gltfScene.updateMatrixWorld(true);
          const b0 = new T.Box3().setFromObject(gltfScene);
          const sz = b0.getSize(new T.Vector3());
          const scale = 4.53 / Math.max(sz.x, sz.y, sz.z, 0.01);
          gltfScene.scale.setScalar(scale);
          gltfScene.updateMatrixWorld(true);
          const b1 = new T.Box3().setFromObject(gltfScene);
          const c1 = b1.getCenter(new T.Vector3());

          const carPivot = new T.Group();
          carPivot.rotation.y = Math.PI; // Nose faces +Z
          gltfScene.position.set(-c1.x, -b1.min.y, -c1.z);
          carPivot.add(gltfScene);
          carPivot.updateMatrixWorld(true);

          // Extract real removable body + 4 individual wheels from ferrari.glb!
          const wheelNames = [
            { glb: 'wheel_fl', id: 'wheel_fl', name: 'Колесо переднее левое (245/35 R20)', exp: [1.05, 0, 0.25] },
            { glb: 'wheel_fr', id: 'wheel_fr', name: 'Колесо переднее правое (245/35 R20)', exp: [-1.05, 0, 0.25] },
            { glb: 'wheel_rl', id: 'wheel_rl', name: 'Колесо заднее левое (295/35 R20)', exp: [1.05, 0, -0.25] },
            { glb: 'wheel_rr', id: 'wheel_rr', name: 'Колесо заднее правое (295/35 R20)', exp: [-1.05, 0, -0.25] }
          ];

          const extractedWheels = [];
          wheelNames.forEach(wn => {
            const node = gltfScene.getObjectByName(wn.glb);
            if (node) {
              // Wrap in a world-aligned group so explodeVec moves cleanly outward along car X!
              const wGrp = new T.Group();
              root.add(wGrp);
              wGrp.attach(node);
              extractedWheels.push({ wn, wGrp });
            }
          });

          // Remaining gltfScene is the real sculpted Ferrari body, glass, carbon trim, lights & cockpit!
          const bodyGrp = new T.Group();
          root.add(bodyGrp);
          bodyGrp.add(carPivot);

          api.registerPart({
            id: 'car_body', name: 'Кузов Ferrari 458 GT (Аэродинамика, стёкла, салон)', category: 'Кузов (Экстерьер)',
            spec: '4.53 × 1.94 × 1.21 м · Снимается целиком или в Рентгене',
            desc: 'Высокополигональный кузов автомобиля с оптикой, остеклением и салоном. Снимите кузов или включите «Рентген», чтобы увидеть раму, ДВС и подвеску.',
            group: bodyGrp, explodeVec: [0, 1.55, 0], isShell: true
          });

          extractedWheels.forEach(({ wn, wGrp }) => {
            api.registerPart({
              id: wn.id, name: wn.name, category: 'Колёса и шины',
              spec: 'Кованый диск R20 · Затяжка 115 Н·м · 2.2 бар',
              desc: 'Снимите колесо (двойной клик или кнопка «Снять»), чтобы получить доступ к перфорированному тормозному диску и суппорту Brembo.',
              group: wGrp, explodeVec: wn.exp
            });
          });

          if (mode === 'autoelectric') {
            api.setXRay(true);
          }
          renderPanel();
        }).catch(() => {});
      }

      api.setCameraView([4.6, 2.35, 4.6], [0, 0.72, 0]);
      api.selectPart(mode === 'autoelectric' ? 'wiring_harness' : 'car_engine', false);

      return () => { disposed = true; };
    }

    function mountEngineStand(api) {
      api.setBadge('Автомеханика · Стенд ДВС 2.0L DOHC 16V Turbo в разборе');
      api.setPanelHeader(
        'ДВС 2.0L DOHC Turbo · Полная разборка',
        '11 съёмных узлов, живые поршни, распредвалы, 16 клапанов и вспышка 1-3-4-2'
      );

      activeEngine = createDetailedEngine(api, { stand: true, position: [0, 0, 0], scale: 1.0 });
      activeEngine.registerStandParts();

      // Enable X-Ray on engine block by default so user immediately sees moving pistons inside cylinders!
      api.setXRay(true);
      api.setCameraView([2.05, 1.75, 2.15], [0, 1.05, 0]);
      api.selectPart('eng_rotating', false);
      return null;
    }

    let cleanupFn = null;

    function mount(api) {
      apiRef = api;
      activeEngine = null;
      fanMeshes = [];
      currentParticles = [];
      currentCurves = [];
      showCurrent = mode === 'autoelectric';

      if (viewMode === 'engine') {
        cleanupFn = mountEngineStand(api);
      } else {
        cleanupFn = mountFullCar(api);
      }

      api.addAnimCallback((dt, elapsed) => {
        const speedMul = slowMo ? 0.14 : 1.0;
        const radPerSec = (engineRpm / 60) * 0.42 * speedMul;
        crankAngle += dt * radPerSec;

        if (activeEngine) {
          activeEngine.updateKinematics(crankAngle);
        }
        if (engineRpm > 0) {
          fanMeshes.forEach(f => { f.rotation.z -= dt * 7.5; });
        }
        if (showCurrent && currentParticles.length) {
          currentParticles.forEach(cp => {
            const t = (elapsed * 0.55 + cp.phase) % 1;
            cp.mesh.position.copy(cp.curve.getPointAt(t));
          });
        }
      });

      renderPanel();
    }

    return {
      mount,
      dispose: () => { if (typeof cleanupFn === 'function') cleanupFn(); cleanupFn = null; },
      onSelectPart: () => renderPanel(),
      onPartsChanged: () => renderPanel(),
      resetCamera: () => {
        if (!apiRef) return;
        if (viewMode === 'engine') apiRef.setCameraView([2.05, 1.75, 2.15], [0, 1.05, 0]);
        else apiRef.setCameraView([4.6, 2.35, 4.6], [0, 0.72, 0]);
      }
    };
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('automechanic', buildAutoModule('automechanic'));
    window.AMKStudio3D.registerModule('autoelectric', buildAutoModule('autoelectric'));
  }
})();
