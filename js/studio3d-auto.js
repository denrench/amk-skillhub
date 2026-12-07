/**
 * AMK SkillHub × NyVor · 3D Studio: Authentic Disassemblable Audi RS6 Avant & Working DOHC Engine
 * Serves BOTH 'automechanic' and 'autoelectric':
 *  - View 1 ("Audi RS6 Avant — Полная разборка"):
 *    Sculpted Audi RS6 Avant (4.99m x 1.95m x 1.46m) with 25 individually removable assemblies:
 *    Hood, Front RS Bumper & Singleframe Grille, HD Matrix LED Headlights, Front Fenders,
 *    4 Individual Doors (FL/FR/RL/RR) with glass & mirrors, Panoramic Roof & Rails,
 *    Tailgate & Full-Width LED Taillights, Rear Diffuser Bumper, RS Interior Cockpit,
 *    4 Individual 22" 5-V-Spoke RS Wheels, Ø420mm Ceramic Brakes & Suspension,
 *    Monocoque Frame, Front-Mounted Working Engine, Carburetor/Throttle Intake,
 *    Radiator + Intercooler + Coolant Hoses, Rear Fuel Tank + Fuel Lines,
 *    Quattro AWD 8-AT Gearbox + Driveshaft + Diffs, Full Front-to-Rear Oval RS Exhaust,
 *    and Complete 12V/CAN Wiring Harness with animated current pulses!
 *  - View 2 ("ДВС в разборе — крупно"):
 *    Close-up animated 12-part Engine Stand with reciprocating pistons, conrods, crankshaft,
 *    combustion flash (1-3-4-2), twin camshafts, 16 valves, timing belt, turbo, carburetor/intake & oil pan.
 */
(function () {
  'use strict';

  const PAINT_COLORS = [
    { id: 'nardo', label: 'Nardo Grey', hex: 0x6b7280, rough: 0.2, metal: 0.45 },
    { id: 'tango', label: 'Tango Red', hex: 0xc81e1e, rough: 0.18, metal: 0.55 },
    { id: 'mythos', label: 'Mythos Black', hex: 0x111827, rough: 0.15, metal: 0.72 },
    { id: 'ultra', label: 'Ultra Blue', hex: 0x1d4ed8, rough: 0.18, metal: 0.62 }
  ];

  function makeTube(T, pts, radius, color, emissive, metalness, roughness) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.TubeGeometry(curve, 28, radius, 10, false);
    const mat = new T.MeshStandardMaterial({
      color: color,
      roughness: roughness !== undefined ? roughness : 0.4,
      metalness: metalness !== undefined ? metalness : 0.4,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? 0.38 : 0
    });
    return { mesh: new T.Mesh(geo, mat), curve };
  }

  function makeRSWheel(T, tireMat, rimMat, darkMat, redMat) {
    const g = new T.Group();
    // Low-profile 285/30 R22 Michelin tire (outer radius 0.36m, width 0.28m)
    const tire = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.28, 36), tireMat);
    tire.rotation.z = Math.PI / 2;
    g.add(tire);
    // Sidewall shoulder bevels
    const wallOut = new T.Mesh(new T.TorusGeometry(0.315, 0.048, 12, 32), tireMat);
    wallOut.rotation.y = Math.PI / 2;
    wallOut.position.x = 0.11;
    g.add(wallOut);
    // 22" Forged Rim Barrel
    const barrel = new T.Mesh(new T.CylinderGeometry(0.265, 0.265, 0.26, 32), darkMat);
    barrel.rotation.z = Math.PI / 2;
    g.add(barrel);
    const lip = new T.Mesh(new T.TorusGeometry(0.262, 0.014, 10, 32), rimMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = 0.132;
    g.add(lip);
    // 5 iconic RS6 V-Spoke Y-arms
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      [-0.18, 0.18].forEach(da => {
        const sp = new T.Mesh(new T.BoxGeometry(0.025, 0.23, 0.026), rimMat);
        sp.position.set(0.125, Math.cos(a + da * 0.65) * 0.135, Math.sin(a + da * 0.65) * 0.135);
        sp.rotation.x = a + da;
        g.add(sp);
      });
    }
    // Center cap + 5 lug bolts
    const cap = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 0.04, 16), darkMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = 0.125;
    g.add(cap);
    const ring = new T.Mesh(new T.TorusGeometry(0.045, 0.006, 8, 16), redMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = 0.146;
    g.add(ring);
    return g;
  }

  function makeCeramicBrake(T, alumMat, redMat, darkMat) {
    const g = new T.Group();
    const disc = new T.Mesh(new T.CylinderGeometry(0.21, 0.21, 0.036, 32), alumMat);
    disc.rotation.z = Math.PI / 2;
    g.add(disc);
    const hat = new T.Mesh(new T.CylinderGeometry(0.095, 0.105, 0.058, 20), darkMat);
    hat.rotation.z = Math.PI / 2;
    g.add(hat);
    // Huge 10-piston RS Ceramic Caliper
    const cal = new T.Mesh(new T.BoxGeometry(0.09, 0.2, 0.12), redMat);
    cal.position.set(0, 0.04, -0.155);
    g.add(cal);
    return g;
  }

  /**
   * Builds the authentic, animated, 12-part disassemblable DOHC Engine with Carburetor/Throttle & Turbo.
   */
  function createDetailedEngine(api, opts) {
    const T = api.THREE;
    const isStand = !!(opts && opts.stand);
    const mats = {
      redCoat: new T.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.26, metalness: 0.48 }),
      cncAlum: new T.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.26, metalness: 0.88, map: api.createMetalTexture('#dbe4ee', 'rgba(255,255,255,0.16)') }),
      castAlum: new T.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.52, metalness: 0.72 }),
      forgedSteel: new T.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.92 }),
      chrome: new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.12, metalness: 0.98 }),
      darkSteel: new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.68 }),
      castIron: new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.58 }),
      brass: new T.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.88 }),
      copper: new T.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.9 }),
      anodizedBlue: new T.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.26, metalness: 0.82 }),
      hotTurbo: new T.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65, metalness: 0.62 }),
      plastic: new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.68, metalness: 0.12 })
    };

    const cylZ = [-0.36, -0.12, 0.12, 0.36];
    const crankY = 0.78;
    const strokeR = 0.085;
    const rodLen = 0.26;
    const phases = [0, Math.PI, Math.PI, 0];
    const fireOffsets = [0, Math.PI * 3, Math.PI, Math.PI * 2];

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

    // 1. OIL PAN & PICKUP
    const oilPan = new T.Group();
    const sump = new T.Mesh(new T.BoxGeometry(0.46, 0.18, 0.96), mats.darkSteel);
    sump.position.set(0, 0.52, 0);
    oilPan.add(sump);
    const sumpDeep = new T.Mesh(new T.BoxGeometry(0.42, 0.1, 0.48), mats.darkSteel);
    sumpDeep.position.set(0, 0.4, -0.18);
    oilPan.add(sumpDeep);
    const pickup = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.2, 10), mats.chrome);
    pickup.position.set(0, 0.58, -0.16);
    oilPan.add(pickup);
    const screen = new T.Mesh(new T.CylinderGeometry(0.065, 0.055, 0.04, 14), mats.copper);
    screen.position.set(0, 0.47, -0.16);
    oilPan.add(screen);
    container.add(oilPan);

    // 2. ENGINE BLOCK WITH 4 HONED LINERS (isShell: true for X-Ray)
    const block = new T.Group();
    const blockMat = mats.castAlum.clone();
    const outerBlock = new T.Mesh(new T.BoxGeometry(0.48, 0.54, 0.98), blockMat);
    outerBlock.position.set(0, 0.92, 0);
    block.add(outerBlock);
    cylZ.forEach(z => {
      const liner = new T.Mesh(
        new T.CylinderGeometry(0.095, 0.095, 0.44, 24, 1, true),
        new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18, side: T.DoubleSide })
      );
      liner.position.set(0, 0.98, z);
      block.add(liner);
    });
    container.add(block);

    // 3. ROTATING ASSEMBLY (CRANKSHAFT, 4 PISTONS, CONRODS, FLYWHEEL)
    const rotating = new T.Group();
    const crankGrp = new T.Group();
    crankGrp.position.set(0, crankY, 0);
    const mainShaft = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 1.06, 20), mats.forgedSteel);
    mainShaft.rotation.x = Math.PI / 2;
    crankGrp.add(mainShaft);
    cylZ.forEach((z, idx) => {
      const ang = phases[idx];
      const px = Math.sin(ang) * strokeR;
      const py = Math.cos(ang) * strokeR;
      [-0.055, 0.055].forEach(dz => {
        const web = new T.Mesh(new T.BoxGeometry(0.09, 0.18, 0.025), mats.castIron);
        web.position.set(px * 0.45, py * 0.45, z + dz);
        web.rotation.z = -ang;
        crankGrp.add(web);
      });
      const pin = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, 0.09, 14), mats.chrome);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(px, py, z);
      crankGrp.add(pin);
    });
    const flywheel = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.045, 36), mats.castIron);
    flywheel.rotation.x = Math.PI / 2;
    flywheel.position.set(0, 0, -0.53);
    crankGrp.add(flywheel);
    rotating.add(crankGrp);
    anim.crankGroup = crankGrp;

    cylZ.forEach((z, idx) => {
      const pGrp = new T.Group();
      pGrp.add(new T.Mesh(new T.CylinderGeometry(0.088, 0.088, 0.11, 24), mats.cncAlum));
      [0.036, 0.018, 0.0].forEach((ry, ri) => {
        const ring = new T.Mesh(new T.TorusGeometry(0.089, 0.004, 6, 24), ri === 2 ? mats.copper : mats.darkSteel);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        pGrp.add(ring);
      });
      pGrp.position.set(0, crankY + rodLen + strokeR, z);
      rotating.add(pGrp);
      anim.pistons.push({ group: pGrp, z, phase: phases[idx], fireOffset: fireOffsets[idx] });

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

      const flashMat = new T.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.0 });
      const flash = new T.Mesh(new T.CylinderGeometry(0.082, 0.082, 0.025, 18), flashMat);
      flash.position.set(0, 1.19, z);
      rotating.add(flash);
      anim.flashes.push(flashMat);
    });
    container.add(rotating);

    // 4. CYLINDER HEAD + MLS HEAD GASKET
    const head = new T.Group();
    const gasket = new T.Mesh(new T.BoxGeometry(0.49, 0.016, 0.99), mats.copper);
    gasket.position.set(0, 1.2, 0);
    head.add(gasket);
    const headBody = new T.Mesh(new T.BoxGeometry(0.5, 0.22, 0.98), mats.cncAlum);
    headBody.position.set(0, 1.32, 0);
    head.add(headBody);
    container.add(head);

    // 5. TWIN DOHC CAMSHAFTS & 16 VALVES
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
    cylZ.forEach((z, ci) => {
      [-0.12, 0.12].forEach((x, side) => {
        [-0.04, 0.04].forEach(dz => {
          const vGrp = new T.Group();
          vGrp.add(new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.16, 8), mats.chrome));
          const hd = new T.Mesh(new T.CylinderGeometry(0.026, 0.022, 0.012, 12), mats.forgedSteel);
          hd.position.y = -0.08;
          vGrp.add(hd);
          const spr = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.08, 10, 4, true), new T.MeshStandardMaterial({ color: 0xeab308, wireframe: true }));
          spr.position.y = 0.02;
          vGrp.add(spr);
          vGrp.position.set(x, 1.36, z + dz);
          cams.add(vGrp);
          anim.valves.push({ group: vGrp, baseY: 1.36, phase: fireOffsets[ci] + (side === 0 ? 0 : Math.PI) });
        });
      });
    });
    container.add(cams);

    // 6. VALVE COVER
    const valveCover = new T.Group();
    const vcMain = new T.Mesh(new T.BoxGeometry(0.46, 0.13, 0.94), mats.redCoat);
    vcMain.position.set(0, 1.56, 0);
    valveCover.add(vcMain);
    const oilCap = new T.Mesh(new T.CylinderGeometry(0.048, 0.048, 0.04, 16), mats.darkSteel);
    oilCap.position.set(0.14, 1.64, 0.34);
    valveCover.add(oilCap);
    const valley = new T.Mesh(new T.BoxGeometry(0.12, 0.02, 0.86), mats.cncAlum);
    valley.position.set(0, 1.63, 0);
    valveCover.add(valley);
    container.add(valveCover);

    // 7. 4 IGNITION COILS & SPARK PLUGS
    const coils = new T.Group();
    cylZ.forEach(z => {
      const plug = new T.Mesh(new T.CylinderGeometry(0.014, 0.012, 0.16, 10), mats.chrome);
      plug.position.set(0, 1.54, z);
      coils.add(plug);
      const ct = new T.Mesh(new T.BoxGeometry(0.07, 0.045, 0.07), mats.plastic);
      ct.position.set(0, 1.66, z);
      coils.add(ct);
    });
    container.add(coils);

    // 8. TIMING BELT & GEARS
    const timing = new T.Group();
    [
      { x: -0.12, y: 1.48, r: 0.095, mat: mats.anodizedBlue, ratio: 0.5 },
      { x: 0.12, y: 1.48, r: 0.095, mat: mats.anodizedBlue, ratio: 0.5 },
      { x: 0, y: crankY, r: 0.085, mat: mats.forgedSteel, ratio: 1.0 },
      { x: -0.11, y: 1.12, r: 0.05, mat: mats.chrome, ratio: 1.4 }
    ].forEach(gd => {
      const g = new T.Group();
      const wh = new T.Mesh(new T.CylinderGeometry(gd.r, gd.r, 0.045, 24), gd.mat);
      wh.rotation.x = Math.PI / 2;
      g.add(wh);
      g.add(new T.Mesh(new T.BoxGeometry(gd.r * 1.7, 0.022, 0.052), mats.darkSteel));
      g.add(new T.Mesh(new T.BoxGeometry(0.022, gd.r * 1.7, 0.052), mats.darkSteel));
      g.position.set(gd.x, gd.y, 0.54);
      timing.add(g);
      anim.timingGears.push({ group: g, ratio: gd.ratio });
    });
    timing.add(makeTube(T, [
      [-0.12, 1.575, 0.54], [0.12, 1.575, 0.54], [0.215, 1.48, 0.54],
      [0.085, crankY, 0.54], [0, crankY - 0.085, 0.54], [-0.085, crankY, 0.54],
      [-0.16, 1.12, 0.54], [-0.215, 1.48, 0.54], [-0.12, 1.575, 0.54]
    ], 0.016, 0x111827, 0x000000, 0.1, 0.85).mesh);
    container.add(timing);

    // 9. TURBOCHARGER & EXHAUST MANIFOLD
    const turbo = new T.Group();
    cylZ.forEach(z => {
      turbo.add(makeTube(T, [[0.24, 1.32, z], [0.42, 1.28, z * 0.7], [0.48, 1.08, 0.06]], 0.028, 0x94a3b8, 0x000000, 0.85, 0.3).mesh);
    });
    const hotSnail = new T.Mesh(new T.TorusGeometry(0.11, 0.055, 14, 24), mats.hotTurbo);
    hotSnail.rotation.y = Math.PI / 2;
    hotSnail.position.set(0.48, 1.02, 0.08);
    turbo.add(hotSnail);
    const coldSnail = new T.Mesh(new T.TorusGeometry(0.12, 0.058, 14, 24), mats.cncAlum);
    coldSnail.rotation.y = Math.PI / 2;
    coldSnail.position.set(0.48, 1.02, 0.24);
    turbo.add(coldSnail);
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

    // 10. INTAKE MANIFOLD, FUEL RAIL & CARBURETOR / THROTTLE BODY ASSEMBLY
    const intake = new T.Group();
    const plenum = new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.86, 20), mats.cncAlum);
    plenum.rotation.x = Math.PI / 2;
    plenum.position.set(-0.44, 1.24, 0);
    intake.add(plenum);
    cylZ.forEach(z => {
      intake.add(makeTube(T, [[-0.24, 1.32, z], [-0.36, 1.32, z], [-0.44, 1.24, z]], 0.032, 0xcbd5e1, 0x000000, 0.8, 0.32).mesh);
      const inj = new T.Mesh(new T.CylinderGeometry(0.014, 0.01, 0.09, 10), mats.anodizedBlue);
      inj.position.set(-0.29, 1.4, z);
      inj.rotation.z = 0.35;
      intake.add(inj);
    });
    const rail = new T.Mesh(new T.BoxGeometry(0.045, 0.045, 0.84), mats.redCoat);
    rail.position.set(-0.31, 1.44, 0);
    intake.add(rail);
    container.add(intake);

    // 11. CARBURETOR / THROTTLE MIXER & AIR FILTER ASSEMBLY (Карбюратор / Дроссельный узел)
    const carb = new T.Group();
    const carbBody = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.16), mats.castAlum);
    carbBody.position.set(-0.44, 1.44, 0.28);
    carb.add(carbBody);
    // Float chamber + brass jets + choke butterfly + round air filter housing
    const floatBowl = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 0.12, 16), mats.brass);
    floatBowl.position.set(-0.54, 1.42, 0.28);
    carb.add(floatBowl);
    const venturi = new T.Mesh(new T.CylinderGeometry(0.068, 0.062, 0.12, 20), mats.chrome);
    venturi.position.set(-0.44, 1.56, 0.28);
    carb.add(venturi);
    const airFilter = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.09, 24), mats.redCoat);
    airFilter.position.set(-0.44, 1.66, 0.28);
    carb.add(airFilter);
    container.add(carb);

    // 12. ACCESSORIES: ALTERNATOR, STARTER & OIL FILTER
    const acc = new T.Group();
    const altBody = new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.18, 20), mats.cncAlum);
    altBody.rotation.x = Math.PI / 2;
    altBody.position.set(-0.36, 0.88, 0.32);
    acc.add(altBody);
    const altStat = new T.Mesh(new T.CylinderGeometry(0.098, 0.098, 0.06, 20), mats.copper);
    altStat.rotation.x = Math.PI / 2;
    altStat.position.set(-0.36, 0.88, 0.32);
    acc.add(altStat);
    const stBody = new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 0.24, 16), mats.darkSteel);
    stBody.rotation.x = Math.PI / 2;
    stBody.position.set(0.32, 0.72, -0.34);
    acc.add(stBody);
    const stSol = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.15, 14), mats.copper);
    stSol.rotation.x = Math.PI / 2;
    stSol.position.set(0.36, 0.8, -0.32);
    acc.add(stSol);
    const oilF = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.13, 18), mats.anodizedBlue);
    oilF.rotation.z = Math.PI / 2;
    oilF.position.set(-0.32, 0.68, -0.05);
    acc.add(oilF);
    container.add(acc);

    function registerStandParts() {
      api.registerPart({ id: 'eng_valve_cover', name: 'Клапанная крышка DOHC 16V', category: 'ГБЦ', spec: 'Момент 10 Н·м · Прокладка NBR', desc: 'Герметизирует верх ГБЦ от утечек масла. Снимите крышку, чтобы увидеть распредвалы.', group: valveCover, explodeVec: [0, 1.05, 0] });
      api.registerPart({ id: 'eng_coils', name: 'Катушки зажигания (4× COP) и свечи', category: 'Зажигание', spec: 'Зазор 0.8 мм · 25 Н·м · 30 кВ', desc: 'Индивидуальные катушки поджигают топливо-воздушную смесь в порядке 1-3-4-2.', group: coils, explodeVec: [0, 1.45, 0] });
      api.registerPart({ id: 'eng_camshafts', name: 'Два распредвала (DOHC) и 16 клапанов', category: 'ГРМ', spec: 'Впуск 0.20 мм · Выпуск 0.30 мм', desc: 'Вращаются вдвое медленнее коленвала и кулачками открывают 16 подпружиненных клапанов.', group: cams, explodeVec: [0, 0.72, 0] });
      api.registerPart({ id: 'eng_head', name: 'Головка блока цилиндров (ГБЦ) + прокладка MLS', category: 'ГБЦ', spec: 'Затяжка: 40 Н·м → +90° → +90°', desc: 'Алюминиевая ГБЦ с камерами сгорания и многослойной металлической прокладкой.', group: head, explodeVec: [0, 0.44, 0] });
      api.registerPart({ id: 'eng_block', name: 'Блок цилиндров с 4 гильзами (Рентген)', category: 'Остов ДВС', spec: 'Ø 86 мм · Ход 86 мм · 1998 см³', desc: 'Силовой алюминиевый блок с хонингованными гильзами. В режиме «Рентген» видны поршни внутри!', group: block, explodeVec: [0, 0, -0.55], isShell: true });
      api.registerPart({ id: 'eng_rotating', name: 'КШМ: Коленвал, 4 поршня, шатуны и маховик', category: 'КШМ', spec: 'Порядок 1-3-4-2 · Кольца 0.25–0.40 мм', desc: 'Живая кинематика 4-тактного цикла со вспышкой в ВМТ.', group: rotating, explodeVec: [0, -0.08, 0.35] });
      api.registerPart({ id: 'eng_timing', name: 'Привод ГРМ (Ремень, шестерни, натяжитель)', category: 'ГРМ', spec: 'Ресурс 90 000 км · Метки ВМТ', desc: 'Синхронизирует коленвал и оба распредвала.', group: timing, explodeVec: [0, 0.08, 0.85] });
      api.registerPart({ id: 'eng_carb', name: 'Карбюратор / Дроссельный узел с поплавковой камерой и фильтром', category: 'Смесеобразование', spec: 'Диффузор Ø38 мм · Жиклёры · Воздушный фильтр', desc: 'Дозирует топливно-воздушную смесь (14.7:1) через диффузор Вентури, поплавковую камеру и дроссельную заслонку.', group: carb, explodeVec: [-0.95, 0.85, 0.45] });
      api.registerPart({ id: 'eng_turbo', name: 'Турбокомпрессор и выпускной коллектор 4-1', category: 'Наддув', spec: 'Наддув 1.2 бар · 160 000 об/мин', desc: 'Горячая улитка раскручивается выхлопом и нагнетает воздух во впуск.', group: turbo, explodeVec: [0.95, 0.15, 0] });
      api.registerPart({ id: 'eng_intake', name: 'Впускной ресивер и топливная рампа (4 форсунки)', category: 'Питание', spec: 'Давление 3.8 бар · Распределённый впрыск', desc: 'Подаёт воздух и топливо непосредственно к впускным каналам ГБЦ.', group: intake, explodeVec: [-0.95, 0.2, 0] });
      api.registerPart({ id: 'eng_oilpan', name: 'Масляный поддон и маслоприёмник', category: 'Смазка', spec: '4.5 л 5W-30 · Пробка 35 Н·м', desc: 'Картер масла с маслоприёмником и сетчатым фильтром.', group: oilPan, explodeVec: [0, -0.68, 0] });
      api.registerPart({ id: 'eng_accessories', name: 'Генератор, стартер и масляный фильтр', category: 'Навесное', spec: 'Ген 14.2 В / 120 А · Стартер 1.4 кВт', desc: 'Навесное оборудование на блоке цилиндров.', group: acc, explodeVec: [-0.75, -0.35, 0.35] });
    }

    function updateKinematics(crankAngle) {
      if (anim.crankGroup) anim.crankGroup.rotation.z = -crankAngle;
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
        const cycle720 = ((crankAngle + p.fireOffset) % (Math.PI * 4) + Math.PI * 4) % (Math.PI * 4);
        anim.flashes[i].opacity = cycle720 < 0.55 ? (1 - cycle720 / 0.55) * 0.92 : 0;
      }
      if (anim.camL) anim.camL.rotation.z = -crankAngle * 0.5;
      if (anim.camR) anim.camR.rotation.z = -crankAngle * 0.5;
      for (let v = 0; v < anim.valves.length; v++) {
        const vl = anim.valves[v];
        vl.group.position.y = vl.baseY - Math.max(0, Math.sin(crankAngle * 0.5 + vl.phase)) * 0.032;
      }
      for (let g = 0; g < anim.timingGears.length; g++) {
        anim.timingGears[g].group.rotation.z = -crankAngle * anim.timingGears[g].ratio;
      }
      if (anim.turboWheel) anim.turboWheel.rotation.z = -crankAngle * 3.8;
    }

    return { container, registerStandParts, updateKinematics };
  }

  function buildAutoModule(mode) {
    let apiRef = null;
    let viewMode = 'car'; // 'car' | 'engine'
    let paintId = 'nardo';
    let engineRpm = 900;
    let slowMo = false;
    let showCurrent = mode === 'autoelectric';
    let crankAngle = 0;
    let activeEngine = null;
    let fanMeshes = [];
    let currentParticles = [];
    let currentCurves = [];
    let paintMaterials = [];

    function applyPaintColor(id) {
      paintId = id;
      const pc = PAINT_COLORS.find(c => c.id === id) || PAINT_COLORS[0];
      paintMaterials.forEach(m => {
        m.color.setHex(pc.hex);
        m.roughness = pc.rough;
        m.metalness = pc.metal;
        m.needsUpdate = true;
      });
    }

    function renderPanel() {
      if (!apiRef) return;
      const body = apiRef.getPanelBody();
      const isElec = mode === 'autoelectric';
      const isEngView = viewMode === 'engine';

      const paintBar = !isEngView ? `
        <div class="s3d-design-row" style="justify-content:space-between;">
          <span style="font-size:0.74rem;color:var(--muted);">Цвет RS6:</span>
          <div class="s3d-swatches">
            ${PAINT_COLORS.map(c => `<button type="button" class="s3d-swatch ${paintId === c.id ? 'is-active' : ''}" style="background:#${c.hex.toString(16).padStart(6, '0')};" data-rs-paint="${c.id}" title="${c.label}" aria-label="${c.label}"></button>`).join('')}
          </div>
        </div>
      ` : '';

      const topHtml = `
        <div class="s3d-seg" role="group" aria-label="Выбор стенда Audi RS6">
          <button type="button" class="${!isEngView ? 'is-active' : ''}" data-auto-view="car">Audi RS6 Avant</button>
          <button type="button" class="${isEngView ? 'is-active' : ''}" data-auto-view="engine">ДВС в разборе</button>
        </div>
        ${paintBar}
        <div class="s3d-telemetry-grid">
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${isElec && !isEngView ? 'Бортсеть 12В / CAN' : 'Обороты ДВС'}</span>
            <span class="s3d-tel-v" id="s3d-rpm-val">${isElec && !isEngView ? (engineRpm > 0 ? '14.2 В · 60 Ом' : '12.6 В · Покой') : (engineRpm + ' об/мин')}</span>
          </div>
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${isEngView ? 'Порядок / Смесь' : 'Кузов / Привод'}</span>
            <span class="s3d-tel-v">${isEngView ? '1-3-4-2 · 14.7:1' : 'RS6 Avant · Quattro'}</span>
          </div>
        </div>
        <div class="s3d-design-row">
          <span style="font-size:0.74rem;color:var(--muted);white-space:nowrap;">Газ (RPM):</span>
          <input type="range" id="s3d-auto-rpm" min="0" max="6000" step="100" value="${engineRpm}" aria-label="Обороты двигателя">
        </div>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <button type="button" class="s3d-btn ${slowMo ? 'primary' : ''}" id="s3d-auto-slow">${slowMo ? 'Slow-Mo: ВКЛ' : 'Slow-Mo (4 такта)'}</button>
          ${!isEngView ? `<button type="button" class="s3d-btn ${showCurrent ? 'primary' : ''}" id="s3d-auto-curr">${showCurrent ? 'Ток / Трубки: ВКЛ' : 'Ток 12В / CAN'}</button>` : ''}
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

      body.querySelectorAll('[data-rs-paint]').forEach(btn => {
        btn.addEventListener('click', () => {
          applyPaintColor(btn.getAttribute('data-rs-paint'));
          renderPanel();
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

    /**
     * Builds the sculpted, 25-part fully disassemblable Audi RS6 Avant!
     * Dimensions: 4.90m (L) x 1.94m (W) x 1.44m (H), Wheelbase: 2.92m (z = +1.46 front, -1.46 rear).
     */
    function mountAudiRS6(api) {
      const T = api.THREE;
      const root = api.root;
      paintMaterials = [];

      api.setBadge(mode === 'autoelectric'
        ? 'Автоэлектрика · Audi RS6 Avant · Все жгуты 12В, CAN и узлы'
        : 'Автомеханика · Audi RS6 Avant · 25 съёмных узлов');
      api.setPanelHeader(
        'Audi RS6 Avant · Полная разборка',
        'Снимайте капот, все 4 двери, крышу, бамперы, колёса, выхлоп, трубки и ДВС'
      );

      const pc = PAINT_COLORS.find(c => c.id === paintId) || PAINT_COLORS[0];
      function makePaintMat() {
        const m = new T.MeshStandardMaterial({ color: pc.hex, roughness: pc.rough, metalness: pc.metal });
        paintMaterials.push(m);
        return m;
      }

      const glossBlack = new T.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.16, metalness: 0.55 });
      const carbonMat = new T.MeshStandardMaterial({ color: 0x181f2c, roughness: 0.34, metalness: 0.42 });
      const darkMetal = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.78 });
      const alumMat = new T.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.26, metalness: 0.88, map: api.createMetalTexture('#dbe4ee', 'rgba(255,255,255,0.14)') });
      const chromeMat = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.12, metalness: 0.96 });
      const tireMat = new T.MeshStandardMaterial({ color: 0x111622, roughness: 0.88, metalness: 0.05 });
      const redMat = new T.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.24, metalness: 0.5 });
      const glassMat = new T.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.06, metalness: 0.22, transparent: true, opacity: 0.38 });
      const leatherMat = new T.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.72, metalness: 0.08 });
      const ledWhite = new T.MeshStandardMaterial({ color: 0xf0f9ff, emissive: 0x7dd3fc, emissiveIntensity: 1.4, roughness: 0.1 });
      const ledRed = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.25, roughness: 0.15 });
      const brassMat = new T.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.88 });

      // ==================== 1. MONOCOQUE CHASSIS & SUBFRAMES ====================
      const chassis = new T.Group();
      const floorPan = new T.Mesh(new T.BoxGeometry(1.66, 0.09, 4.35), darkMetal);
      floorPan.position.set(0, 0.28, 0);
      chassis.add(floorPan);
      [-0.68, 0.68].forEach(x => {
        const rail = new T.Mesh(new T.BoxGeometry(0.11, 0.13, 4.5), alumMat);
        rail.position.set(x, 0.31, 0);
        chassis.add(rail);
      });
      // Firewall between front engine bay and cabin
      const firewall = new T.Mesh(new T.BoxGeometry(1.64, 0.62, 0.08), darkMetal);
      firewall.position.set(0, 0.64, 0.92);
      chassis.add(firewall);
      root.add(chassis);
      api.registerPart({
        id: 'rs_chassis', name: 'Силовой кузов-монокок, лонжероны и моторный щит', category: 'Несущая основа',
        spec: 'Сталь UHSS + Алюминий · База 2929 мм',
        desc: 'Жёсткая несущая платформа MLB Evo с передним и задним подрамниками для крепления подвески и двигателя.',
        group: chassis, explodeVec: [0, -0.45, 0]
      });

      // ==================== 2. SCULPTED HOOD (КАПОТ RS6) ====================
      const hood = new T.Group();
      const hoodMain = new T.Mesh(new T.BoxGeometry(1.66, 0.06, 1.44), makePaintMat());
      hoodMain.position.set(0, 0.99, 1.62);
      hoodMain.rotation.x = 0.07;
      hood.add(hoodMain);
      // Iconic RS6 power domes on hood
      [-0.42, 0.42].forEach(x => {
        const dome = new T.Mesh(new T.BoxGeometry(0.28, 0.035, 1.18), makePaintMat());
        dome.position.set(x, 1.03, 1.56);
        dome.rotation.x = 0.07;
        hood.add(dome);
      });
      root.add(hood);
      api.registerPart({
        id: 'rs_hood', name: 'Капот Audi RS6 с силовыми выштамповками', category: 'Кузов · Спереди',
        spec: 'Алюминий 6016 · Газовые упоры · Замок капота',
        desc: 'Снимите капот, чтобы открыть полный доступ к двигателю, карбюратору/впуску, радиатору, АКБ и проводке.',
        group: hood, explodeVec: [0, 1.35, 0.65], isShell: true
      });

      // ==================== 3. FRONT RS6 BUMPER + SINGLEFRAME HONEYCOMB GRILLE ====================
      const fBumper = new T.Group();
      const bUpper = new T.Mesh(new T.BoxGeometry(1.88, 0.46, 0.34), makePaintMat());
      bUpper.position.set(0, 0.56, 2.34);
      fBumper.add(bUpper);
      // Iconic black hexagonal Singleframe Grille
      const grille = new T.Mesh(new T.BoxGeometry(1.06, 0.34, 0.1), glossBlack);
      grille.position.set(0, 0.57, 2.48);
      fBumper.add(grille);
      // 4 Audi Rings emblem!
      for (let r = 0; r < 4; r++) {
        const ring = new T.Mesh(new T.TorusGeometry(0.038, 0.007, 8, 18), chromeMat);
        ring.position.set(-0.09 + r * 0.06, 0.65, 2.54);
        fBumper.add(ring);
      }
      // Massive side RS air intakes + Carbon Front Splitter
      [-0.72, 0.72].forEach(x => {
        const intake = new T.Mesh(new T.BoxGeometry(0.34, 0.24, 0.1), glossBlack);
        intake.position.set(x, 0.5, 2.47);
        fBumper.add(intake);
      });
      const splitter = new T.Mesh(new T.BoxGeometry(1.9, 0.045, 0.28), carbonMat);
      splitter.position.set(0, 0.31, 2.42);
      fBumper.add(splitter);
      root.add(fBumper);
      api.registerPart({
        id: 'rs_front_bumper', name: 'Передний бампер RS6, решётка Singleframe и сплиттер', category: 'Кузов · Спереди',
        spec: 'Карбон-пакет · Воздуховоды интеркулеров',
        desc: 'Фирменная сотовая решётка Audi Singleframe с увеличенными воздухозаборниками для охлаждения интеркулера и тормозов.',
        group: fBumper, explodeVec: [0, 0.1, 1.45], isShell: true
      });

      // ==================== 4. HD MATRIX LED HEADLIGHTS ====================
      const headlights = new T.Group();
      [-0.7, 0.7].forEach(x => {
        const housing = new T.Mesh(new T.BoxGeometry(0.42, 0.14, 0.26), glossBlack);
        housing.position.set(x, 0.82, 2.26);
        headlights.add(housing);
        const drl = new T.Mesh(new T.BoxGeometry(0.38, 0.035, 0.04), ledWhite);
        drl.position.set(x, 0.78, 2.38);
        headlights.add(drl);
        const laser = new T.Mesh(new T.BoxGeometry(0.16, 0.06, 0.04), ledWhite);
        laser.position.set(x * 0.92, 0.84, 2.38);
        headlights.add(laser);
      });
      root.add(headlights);
      api.registerPart({
        id: 'rs_headlights', name: 'Передние фары HD Matrix LED с лазерным светом', category: 'Автоэлектрика · Оптика',
        spec: '12 В · 32 диода · Шина LIN · Автокорректор',
        desc: 'Матричная оптика Audi RS6 с дневными ходовыми огнями и блоками управления.',
        group: headlights, explodeVec: [0, 0.55, 1.55], isShell: true
      });

      // ==================== 5. FRONT WIDE-BODY FENDERS (КРЫЛЬЯ ПЕРЕДНИЕ) ====================
      const fenders = new T.Group();
      [-0.92, 0.92].forEach(x => {
        const fnd = new T.Mesh(new T.BoxGeometry(0.14, 0.52, 1.38), makePaintMat());
        fnd.position.set(x, 0.72, 1.58);
        fenders.add(fnd);
        const arch = new T.Mesh(new T.TorusGeometry(0.41, 0.045, 10, 24, Math.PI), makePaintMat());
        arch.rotation.y = Math.PI / 2;
        arch.position.set(x * 1.04, 0.38, 1.46);
        fenders.add(arch);
      });
      root.add(fenders);
      api.registerPart({
        id: 'rs_fenders', name: 'Передние расширенные крылья RS6 (+40 мм)', category: 'Кузов · Боковины',
        spec: 'Алюминиевые крылья · Широкие арки R22',
        desc: 'Фирменное расширение кузова RS6 для размещения 22-дюймовых колёс и 10-поршневых тормозов.',
        group: fenders, explodeVec: [0, 0.45, 0.85], isShell: true
      });

      // ==================== 6–9. FOUR INDIVIDUAL REMOVABLE DOORS (4 ДВЕРИ!) ====================
      const doorDefs = [
        { id: 'door_fl', name: 'Передняя левая дверь (водительская) с зеркалом', x: 0.91, z: 0.42, len: 1.06, mirror: true, exp: [1.35, 0.1, 0.15] },
        { id: 'door_fr', name: 'Передняя правая дверь (пассажирская) с зеркалом', x: -0.91, z: 0.42, len: 1.06, mirror: true, exp: [-1.35, 0.1, 0.15] },
        { id: 'door_rl', name: 'Задняя левая дверь со стеклом', x: 0.91, z: -0.66, len: 1.02, mirror: false, exp: [1.35, 0.1, -0.2] },
        { id: 'door_rr', name: 'Задняя правая дверь со стеклом', x: -0.91, z: -0.66, len: 1.02, mirror: false, exp: [-1.35, 0.1, -0.2] }
      ];
      doorDefs.forEach(dd => {
        const dGrp = new T.Group();
        const panel = new T.Mesh(new T.BoxGeometry(0.1, 0.56, dd.len), makePaintMat());
        panel.position.set(dd.x, 0.68, dd.z);
        dGrp.add(panel);
        const win = new T.Mesh(new T.BoxGeometry(0.03, 0.36, dd.len - 0.1), glassMat.clone());
        win.position.set(dd.x * 0.92, 1.14, dd.z);
        win.rotation.z = dd.x > 0 ? 0.24 : -0.24;
        dGrp.add(win);
        const handle = new T.Mesh(new T.BoxGeometry(0.04, 0.035, 0.16), glossBlack);
        handle.position.set(dd.x + (dd.x > 0 ? 0.05 : -0.05), 0.84, dd.z - 0.24);
        dGrp.add(handle);
        if (dd.mirror) {
          const mir = new T.Mesh(new T.BoxGeometry(0.18, 0.1, 0.14), carbonMat);
          mir.position.set(dd.x + (dd.x > 0 ? 0.11 : -0.11), 0.98, dd.z + 0.34);
          dGrp.add(mir);
        }
        root.add(dGrp);
        api.registerPart({
          id: dd.id, name: dd.name, category: 'Кузов · Двери',
          spec: 'Стеклоподъёмник · Доводчик · Брус безопасности',
          desc: 'Снимите дверь (двойной клик или кнопка), чтобы осмотреть салон, сиденья, торпедо и жгуты.',
          group: dGrp, explodeVec: dd.exp, isShell: true
        });
      });

      // ==================== 10. ROOF, PANORAMIC SUNROOF, RAILS & SPOILER (КРЫША AVANT!) ====================
      const roof = new T.Group();
      const roofMain = new T.Mesh(new T.BoxGeometry(1.48, 0.07, 2.55), makePaintMat());
      roofMain.position.set(0, 1.38, -0.42);
      roof.add(roofMain);
      // Panoramic tinted glass sunroof
      const pano = new T.Mesh(new T.BoxGeometry(1.12, 0.08, 1.48), glossBlack);
      pano.position.set(0, 1.39, -0.18);
      roof.add(pano);
      // Iconic Audi Avant Aluminum Roof Rails
      [-0.66, 0.66].forEach(x => {
        const rail = new T.Mesh(new T.BoxGeometry(0.04, 0.055, 2.15), chromeMat);
        rail.position.set(x, 1.44, -0.48);
        roof.add(rail);
      });
      // Rear RS Roof Spoiler + Shark Fin Antenna
      const spoiler = new T.Mesh(new T.BoxGeometry(1.46, 0.07, 0.26), glossBlack);
      spoiler.position.set(0, 1.39, -1.78);
      roof.add(spoiler);
      const fin = new T.Mesh(new T.ConeGeometry(0.04, 0.11, 4), glossBlack);
      fin.position.set(0, 1.46, -1.35);
      roof.add(fin);
      // Windshield + Pillars
      const wind = new T.Mesh(new T.BoxGeometry(1.46, 0.56, 0.05), glassMat.clone());
      wind.position.set(0, 1.17, 0.96);
      wind.rotation.x = -0.68;
      roof.add(wind);
      root.add(roof);
      api.registerPart({
        id: 'rs_roof', name: 'Крыша Audi Avant, панорамный люк, рейлинги и спойлер', category: 'Кузов · Верх',
        spec: 'Панорамное стекло · Спойлер RS · Антенна GPS/LTE',
        desc: 'Узнаваемый силуэт универсала Avant с панорамной крышей и рейлингами. Снимите крышу для вида сверху на салон.',
        group: roof, explodeVec: [0, 1.65, -0.25], isShell: true
      });

      // ==================== 11. REAR QUARTER PANELS, TAILGATE & FULL-WIDTH LED TAILLIGHTS ====================
      const rearBody = new T.Group();
      [-0.92, 0.92].forEach(x => {
        const qtr = new T.Mesh(new T.BoxGeometry(0.15, 0.58, 1.18), makePaintMat());
        qtr.position.set(x, 0.74, -1.72);
        rearBody.add(qtr);
        const rWin = new T.Mesh(new T.BoxGeometry(0.03, 0.34, 0.85), glassMat.clone());
        rWin.position.set(x * 0.9, 1.14, -1.62);
        rWin.rotation.z = x > 0 ? 0.24 : -0.24;
        rearBody.add(rWin);
        const rArch = new T.Mesh(new T.TorusGeometry(0.41, 0.045, 10, 24, Math.PI), makePaintMat());
        rArch.rotation.y = Math.PI / 2;
        rArch.position.set(x * 1.04, 0.38, -1.46);
        rearBody.add(rArch);
      });
      // Tailgate door + Rear Glass
      const tailgate = new T.Mesh(new T.BoxGeometry(1.78, 0.56, 0.14), makePaintMat());
      tailgate.position.set(0, 0.78, -2.28);
      rearBody.add(tailgate);
      const rearGlass = new T.Mesh(new T.BoxGeometry(1.44, 0.44, 0.05), glassMat.clone());
      rearGlass.position.set(0, 1.18, -2.06);
      rearGlass.rotation.x = 0.55;
      rearBody.add(rearGlass);
      // Iconic Full-Width Audi RS6 LED Lightbar
      const lightbar = new T.Mesh(new T.BoxGeometry(1.74, 0.09, 0.06), ledRed);
      lightbar.position.set(0, 0.92, -2.35);
      rearBody.add(lightbar);
      root.add(rearBody);
      api.registerPart({
        id: 'rs_tailgate', name: 'Задние крылья Avant, крышка багажника и LED-фонари', category: 'Кузов · Сзади',
        spec: 'Электропривод багажника · Сплошная OLED-оптика',
        desc: 'Задняя часть кузова универсала Avant с динамической светодиодной полосой Audi.',
        group: rearBody, explodeVec: [0, 0.75, -1.35], isShell: true
      });

      // ==================== 12. REAR BUMPER & RS6 CARBON DIFFUSER ====================
      const rBumper = new T.Group();
      const rbMain = new T.Mesh(new T.BoxGeometry(1.88, 0.38, 0.28), makePaintMat());
      rbMain.position.set(0, 0.48, -2.34);
      rBumper.add(rbMain);
      const diff = new T.Mesh(new T.BoxGeometry(1.66, 0.18, 0.14), carbonMat);
      diff.position.set(0, 0.34, -2.44);
      rBumper.add(diff);
      root.add(rBumper);
      api.registerPart({
        id: 'rs_rear_bumper', name: 'Задний бампер RS6 с карбоновым диффузором', category: 'Кузов · Сзади',
        spec: 'Аэродинамический диффузор · Вырезы под овальный выхлоп',
        desc: 'Формирует прижимную силу и обрамляет фирменные овальные патрубки выхлопа RS Sport.',
        group: rBumper, explodeVec: [0, -0.1, -1.55], isShell: true
      });

      // ==================== 13. INTERIOR COCKPIT (RS SEATS, DASHBOARD, STEERING WHEEL) ====================
      const interior = new T.Group();
      const dash = new T.Mesh(new T.BoxGeometry(1.56, 0.32, 0.46), leatherMat);
      dash.position.set(0, 0.84, 0.68);
      interior.add(dash);
      // Virtual Cockpit & MMI Screens
      const mmi = new T.Mesh(new T.BoxGeometry(0.32, 0.16, 0.03), new T.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.7 }));
      mmi.position.set(0, 0.82, 0.44);
      interior.add(mmi);
      const wheelSteer = new T.Mesh(new T.TorusGeometry(0.15, 0.02, 10, 24), leatherMat);
      wheelSteer.position.set(0.42, 0.88, 0.42);
      wheelSteer.rotation.x = 0.28;
      interior.add(wheelSteer);
      // 2 Front RS Bucket Seats + Rear Bench
      [[0.42, 0.15], [-0.42, 0.15]].forEach(([sx, sz]) => {
        const seatBase = new T.Mesh(new T.BoxGeometry(0.46, 0.12, 0.5), leatherMat);
        seatBase.position.set(sx, 0.44, sz);
        interior.add(seatBase);
        const seatBack = new T.Mesh(new T.BoxGeometry(0.44, 0.62, 0.12), leatherMat);
        seatBack.position.set(sx, 0.78, sz - 0.22);
        seatBack.rotation.x = -0.18;
        interior.add(seatBack);
      });
      const rearBench = new T.Mesh(new T.BoxGeometry(1.44, 0.18, 0.52), leatherMat);
      rearBench.position.set(0, 0.46, -0.82);
      interior.add(rearBench);
      const rearBack = new T.Mesh(new T.BoxGeometry(1.44, 0.56, 0.14), leatherMat);
      rearBack.position.set(0, 0.8, -1.08);
      rearBack.rotation.x = -0.2;
      interior.add(rearBack);
      root.add(interior);
      api.registerPart({
        id: 'rs_interior', name: 'Салон RS6: спортивные ковши, торпедо MMI и руль', category: 'Интерьер и органы управления',
        spec: 'Кожа Valcona · Audi Virtual Cockpit 12.3"',
        desc: 'Полностью проработанный салон, видимый при снятии дверей или крыши.',
        group: interior, explodeVec: [0, 0.75, 0]
      });

      // ==================== 14–17. FOUR REMOVABLE 22" AUDI RS6 WHEELS ====================
      const wheelSpecs = [
        { id: 'wheel_fl', name: 'Колесо переднее левое (285/30 R22)', pos: [0.95, 0.36, 1.46], flip: 1, exp: [1.15, 0, 0.25] },
        { id: 'wheel_fr', name: 'Колесо переднее правое (285/30 R22)', pos: [-0.95, 0.36, 1.46], flip: -1, exp: [-1.15, 0, 0.25] },
        { id: 'wheel_rl', name: 'Колесо заднее левое (285/30 R22)', pos: [0.95, 0.36, -1.46], flip: 1, exp: [1.15, 0, -0.25] },
        { id: 'wheel_rr', name: 'Колесо заднее правое (285/30 R22)', pos: [-0.95, 0.36, -1.46], flip: -1, exp: [-1.15, 0, -0.25] }
      ];
      wheelSpecs.forEach(ws => {
        const wg = makeRSWheel(T, tireMat, alumMat, glossBlack, redMat);
        wg.position.set(ws.pos[0], ws.pos[1], ws.pos[2]);
        if (ws.flip < 0) wg.rotation.y = Math.PI;
        root.add(wg);
        api.registerPart({
          id: ws.id, name: ws.name, category: 'Колёса и шины R22',
          spec: '5-V-Spoke RS · Затяжка 120 Н·м · 2.6 бар',
          desc: 'Снимите колесо (двойной клик), чтобы получить прямой доступ к тормозному диску Ø420 мм, суппорту и подвеске.',
          group: wg, explodeVec: ws.exp
        });
      });

      // ==================== 18. CERAMIC BRAKES Ø420MM & MULTI-LINK SUSPENSION ====================
      const brakes = new T.Group();
      [[0.78, 1.46], [-0.78, 1.46], [0.78, -1.46], [-0.78, -1.46]].forEach(([x, z]) => {
        const br = makeCeramicBrake(T, alumMat, redMat, darkMetal);
        br.position.set(x, 0.36, z);
        brakes.add(br);
        const arm = new T.Mesh(new T.BoxGeometry(0.36, 0.04, 0.14), alumMat);
        arm.position.set(x * 0.72, 0.32, z);
        brakes.add(arm);
        const strut = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.44, 12), chromeMat);
        strut.position.set(x * 0.78, 0.6, z);
        brakes.add(strut);
        const spr = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.28, 12, 5, true), new T.MeshStandardMaterial({ color: 0xeab308, wireframe: true }));
        spr.position.set(x * 0.78, 0.62, z);
        brakes.add(spr);
      });
      root.add(brakes);
      api.registerPart({
        id: 'rs_brakes', name: 'Карбон-керамические тормоза Ø420 мм, суппорты RS и подвеска', category: 'Автомеханика · Ходовая',
        spec: 'Диски Ø420 / Ø370 мм · 10 поршней · Пневмоподвеска',
        desc: 'Тормозные механизмы и многорычажная подвеска на всех четырёх колёсах.',
        group: brakes, explodeVec: [0, -0.22, 0.4]
      });

      // ==================== 19. FRONT-MOUNTED WORKING ENGINE (ПОД КАПОТОМ!) ====================
      activeEngine = createDetailedEngine(api, { stand: false, position: [0, -0.02, 1.52], scale: 0.62 });
      api.registerPart({
        id: 'rs_engine', name: 'Двигатель под капотом (живые поршни, ГРМ, турбина, карбюратор)', category: 'Автомеханика · Двигатель',
        spec: 'DOHC 16V Turbo · Порядок 1-3-4-2 · Нажмите «ДВС в разборе» для крупного стенда!',
        desc: 'Работающий 3D-двигатель в переднем моторном отсеке. Для детальной разборки до поршней, клапанов и коленвала нажмите кнопку «ДВС в разборе» выше.',
        group: activeEngine.container, explodeVec: [0, 0.95, 0.55]
      });

      // ==================== 20. RADIATOR, INTERCOOLER, EXPANSION TANK & COOLANT HOSES ====================
      const cooling = new T.Group();
      const radCore = new T.Mesh(new T.BoxGeometry(1.12, 0.46, 0.07), alumMat);
      radCore.position.set(0, 0.58, 2.08);
      cooling.add(radCore);
      const intercooler = new T.Mesh(new T.BoxGeometry(0.96, 0.18, 0.09), alumMat);
      intercooler.position.set(0, 0.36, 2.18);
      cooling.add(intercooler);
      // 2 spinning cooling fans
      [-0.28, 0.28].forEach(fx => {
        const f = new T.Group();
        f.position.set(fx, 0.58, 2.02);
        for (let i = 0; i < 6; i++) {
          const bl = new T.Mesh(new T.BoxGeometry(0.04, 0.16, 0.012), glossBlack);
          const a = (i / 6) * Math.PI * 2;
          bl.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
          bl.rotation.z = a;
          f.add(bl);
        }
        cooling.add(f);
        fanMeshes.push(f);
      });
      // Expansion tank + Upper & Lower Coolant Hoses (Патрубки охлаждения!)
      const expTank = new T.Mesh(new T.SphereGeometry(0.1, 14, 14), new T.MeshStandardMaterial({ color: 0xf472b6, transparent: true, opacity: 0.72 }));
      expTank.position.set(-0.58, 0.84, 1.35);
      cooling.add(expTank);
      cooling.add(makeTube(T, [[0.28, 0.76, 2.04], [0.24, 0.82, 1.88], [0.12, 0.8, 1.78]], 0.022, 0x111827, 0x000000, 0.1, 0.85).mesh);
      cooling.add(makeTube(T, [[-0.28, 0.44, 2.04], [-0.26, 0.46, 1.86], [-0.14, 0.5, 1.76]], 0.022, 0x111827, 0x000000, 0.1, 0.85).mesh);
      cooling.add(makeTube(T, [[-0.58, 0.76, 1.35], [-0.46, 0.74, 1.6], [-0.28, 0.72, 2.04]], 0.012, 0x38bdf8, 0x000000, 0.1, 0.7).mesh);
      root.add(cooling);
      api.registerPart({
        id: 'rs_cooling', name: 'Радиатор, интеркулер, расширительный бачок и патрубки ОЖ', category: 'Охлаждение и трубки',
        spec: 'Антифриз G13 · 2 вентилятора · 1.4 бар',
        desc: 'Полный контур охлаждения с верхним и нижним резиновыми патрубками, интеркулером наддува и расширительным бачком.',
        group: cooling, explodeVec: [0, 0.25, 1.25]
      });

      // ==================== 21. FUEL TANK, FUEL PUMP & FUEL/BRAKE LINES (БЕНЗОБАК И ТРУБКИ!) ====================
      const fuelSys = new T.Group();
      const fuelTank = new T.Mesh(new T.BoxGeometry(1.18, 0.22, 0.62), new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.2 }));
      fuelTank.position.set(0, 0.34, -1.02);
      fuelSys.add(fuelTank);
      const fuelPump = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.08, 16), alumMat);
      fuelPump.position.set(0.32, 0.48, -1.02);
      fuelSys.add(fuelPump);
      // Supply & Return Fuel Lines running along underbody from rear tank to front engine carburetor/rail!
      fuelSys.add(makeTube(T, [[0.32, 0.46, -1.02], [0.46, 0.26, -0.6], [0.46, 0.26, 1.0], [-0.25, 0.82, 1.56]], 0.012, 0x22c55e, 0x16a34a, 0.6, 0.35).mesh);
      fuelSys.add(makeTube(T, [[0.24, 0.46, -1.02], [0.42, 0.26, -0.6], [0.42, 0.26, 1.0], [-0.22, 0.78, 1.56]], 0.01, 0xf59e0b, 0xd97706, 0.6, 0.35).mesh);
      // Copper Brake Lines from ABS block to all 4 wheels
      const absBlock = new T.Mesh(new T.BoxGeometry(0.14, 0.12, 0.14), alumMat);
      absBlock.position.set(0.54, 0.76, 1.15);
      fuelSys.add(absBlock);
      fuelSys.add(makeTube(T, [[0.54, 0.72, 1.15], [0.68, 0.46, 1.46], [0.76, 0.4, 1.46]], 0.008, 0xd97706, 0x000000, 0.85, 0.3).mesh);
      fuelSys.add(makeTube(T, [[0.54, 0.72, 1.15], [0.54, 0.26, 0.2], [0.76, 0.4, -1.46]], 0.008, 0xd97706, 0x000000, 0.85, 0.3).mesh);
      root.add(fuelSys);
      api.registerPart({
        id: 'rs_fuel_lines', name: 'Бензобак (73 л), бензонасос, топливные и тормозные трубки + блок ABS', category: 'Топливная и тормозная магистрали',
        spec: 'Подача (зелёная) · Обратка (жёлтая) · Медные трубки ABS',
        desc: 'Полная прокладка топливных магистралей от заднего бака к двигателю/карбюратору и тормозных трубок от блока ABS к суппортам.',
        group: fuelSys, explodeVec: [0.85, -0.35, -0.35]
      });

      // ==================== 22. QUATTRO AWD DRIVETRAIN (8-AT GEARBOX, DRIVESHAFT, DIFFS) ====================
      const quattro = new T.Group();
      const gearbox = new T.Mesh(new T.CylinderGeometry(0.17, 0.21, 0.74, 18), alumMat);
      gearbox.rotation.x = Math.PI / 2;
      gearbox.position.set(0, 0.42, 0.68);
      quattro.add(gearbox);
      const propShaft = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 2.05, 14), chromeMat);
      propShaft.rotation.x = Math.PI / 2;
      propShaft.position.set(0, 0.36, -0.58);
      quattro.add(propShaft);
      const rearDiff = new T.Mesh(new T.SphereGeometry(0.16, 16, 16), darkMetal);
      rearDiff.position.set(0, 0.36, -1.46);
      quattro.add(rearDiff);
      // Front & Rear Half-shafts (Приводы)
      [1.46, -1.46].forEach(z => {
        const hs = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 1.56, 12), chromeMat);
        hs.rotation.z = Math.PI / 2;
        hs.position.set(0, 0.36, z);
        quattro.add(hs);
      });
      root.add(quattro);
      api.registerPart({
        id: 'rs_quattro', name: 'Трансмиссия Quattro AWD: 8-АКПП, кардан, дифференциал и полуоси', category: 'Автомеханика · Трансмиссия',
        spec: 'Полный привод 40:60 · Торсен · 8-ступ. Tiptronic',
        desc: 'Распределяет крутящий момент от двигателя на все четыре колеса через центральный дифференциал и карданный вал.',
        group: quattro, explodeVec: [0, -0.62, 0]
      });

      // ==================== 23. FULL FRONT-TO-REAR RS6 OVAL EXHAUST SYSTEM ====================
      const exhaust = new T.Group();
      // Dual stainless pipes from front engine turbo/headers all the way to iconic RS6 giant oval tips!
      exhaust.add(makeTube(T, [[0.32, 0.62, 1.48], [0.28, 0.22, 0.85], [0.22, 0.22, -0.8], [0.58, 0.26, -1.95], [0.58, 0.31, -2.42]], 0.032, 0xcbd5e1, 0x000000, 0.9, 0.22).mesh);
      exhaust.add(makeTube(T, [[-0.28, 0.42, 1.2], [-0.28, 0.22, 0.85], [-0.22, 0.22, -0.8], [-0.58, 0.26, -1.95], [-0.58, 0.31, -2.42]], 0.032, 0xcbd5e1, 0x000000, 0.9, 0.22).mesh);
      // 2 Catalytic Converters + Center X-Pipe Resonator + 2 Rear Mufflers
      [-0.28, 0.28].forEach(x => {
        const cat = new T.Mesh(new T.CylinderGeometry(0.072, 0.072, 0.34, 16), brassMat);
        cat.rotation.x = Math.PI / 2;
        cat.position.set(x, 0.22, 0.45);
        exhaust.add(cat);
      });
      const res = new T.Mesh(new T.BoxGeometry(0.56, 0.12, 0.44), alumMat);
      res.position.set(0, 0.22, -0.45);
      exhaust.add(res);
      [-0.58, 0.58].forEach(x => {
        const muf = new T.Mesh(new T.BoxGeometry(0.32, 0.16, 0.52), alumMat);
        muf.position.set(x, 0.27, -2.02);
        exhaust.add(muf);
        // Iconic Giant Audi RS6 Oval Exhaust Tips!
        const ovalTip = new T.Mesh(new T.CylinderGeometry(0.068, 0.068, 0.22, 20), glossBlack);
        ovalTip.rotation.x = Math.PI / 2;
        ovalTip.scale.set(1.55, 1.0, 1.0);
        ovalTip.position.set(x, 0.31, -2.44);
        exhaust.add(ovalTip);
      });
      root.add(exhaust);
      api.registerPart({
        id: 'rs_exhaust', name: 'Полный выхлоп RS Sport: катализаторы, резонатор и овальные насадки', category: 'Автомеханика · Выхлоп',
        spec: 'Двойной тракт Ø70 мм · Заслонки звука · Евро-6',
        desc: 'Проходит под всем днищем от выпускного коллектора двигателя до фирменных овальных стволов RS6 сзади.',
        group: exhaust, explodeVec: [0, -0.82, -0.55]
      });

      // ==================== 24. COMPLETE 12V & CAN-BUS WIRING HARNESS (ВСЯ ПРОВОДКА!) ====================
      const elec = new T.Group();
      const bat = new T.Mesh(new T.BoxGeometry(0.28, 0.22, 0.22), glossBlack);
      bat.position.set(0.54, 0.68, 1.68);
      elec.add(bat);
      const posP = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.05, 10), redMat);
      posP.position.set(0.47, 0.81, 1.68);
      elec.add(posP);
      const ecu = new T.Mesh(new T.BoxGeometry(0.24, 0.06, 0.22), alumMat);
      ecu.position.set(-0.56, 0.82, 1.18);
      elec.add(ecu);
      const fuseBox = new T.Mesh(new T.BoxGeometry(0.2, 0.1, 0.24), glossBlack);
      fuseBox.position.set(0.56, 0.78, 1.18);
      elec.add(fuseBox);

      const cableDefs = [
        { pts: [[0.47, 0.81, 1.68], [0.42, 0.65, 1.52], [0.22, 0.48, 1.32]], r: 0.015, col: 0xef4444, em: 0xdc2626 },  // +12V Battery -> Starter/Alt
        { pts: [[0.47, 0.81, 1.68], [0.56, 0.8, 1.18], [-0.56, 0.82, 1.18]], r: 0.012, col: 0xf59e0b, em: 0xd97706 },  // Battery -> Fuse -> ECU
        { pts: [[-0.56, 0.82, 1.18], [-0.22, 0.96, 1.36], [0, 0.98, 1.52]], r: 0.01, col: 0x38bdf8, em: 0x0284c7 },    // ECU -> Ignition Coils & Sensors
        { pts: [[0.56, 0.78, 1.18], [0.7, 0.82, 2.26]], r: 0.01, col: 0x22c55e, em: 0x16a34a },                        // Fuse -> Headlight L
        { pts: [[-0.56, 0.82, 1.18], [-0.7, 0.82, 2.26]], r: 0.01, col: 0x22c55e, em: 0x16a34a },                      // ECU -> Headlight R
        { pts: [[-0.56, 0.82, 1.18], [-0.66, 0.36, 0.2], [-0.66, 0.38, -1.6], [0, 0.9, -2.28]], r: 0.011, col: 0xa855f7, em: 0x9333ea } // Full Cabin CAN Harness to Taillights & Fuel Pump
      ];
      cableDefs.forEach(cd => {
        const res = makeTube(T, cd.pts, cd.r, cd.col, cd.em, 0.2, 0.45);
        elec.add(res.mesh);
        currentCurves.push({ curve: res.curve, color: cd.col });
      });
      currentCurves.forEach((cc, idx) => {
        const pGeo = new T.SphereGeometry(0.026, 10, 10);
        const pMat = new T.MeshBasicMaterial({ color: cc.color });
        for (let k = 0; k < 2; k++) {
          const m = new T.Mesh(pGeo, pMat);
          m.visible = showCurrent;
          elec.add(m);
          currentParticles.push({ mesh: m, curve: cc.curve, phase: (idx * 0.16 + k * 0.5) % 1 });
        }
      });
      root.add(elec);
      api.registerPart({
        id: 'rs_wiring', name: 'АКБ 12В, ЭБУ, блок реле и вся проводка кузова (CAN / Оптика / Насос)', category: 'Автоэлектрика · Проводка',
        spec: 'Красный +12В · Синий CAN · Зелёный Фары · Фиолетовый Задний жгут',
        desc: 'Полная электропроводка автомобиля от передних фар и АКБ до ЭБУ, двигателя, топливного насоса и задних фонарей.',
        group: elec, explodeVec: [-0.85, 0.85, 0.25]
      });

      api.setCameraView([4.8, 2.4, 4.9], [0, 0.72, 0]);
      if (mode === 'autoelectric') {
        api.setXRay(true);
        api.selectPart('rs_wiring', false);
      } else {
        api.selectPart('rs_hood', false);
      }
    }

    function mountEngineStand(api) {
      api.setBadge('Автомеханика · Стенд ДВС в разборе (12 узлов + Карбюратор + Турбина)');
      api.setPanelHeader(
        'ДВС в разборе · Полная кинематика',
        '12 съёмных узлов: поршни, шатуны, коленвал, распредвалы, 16 клапанов, карбюратор, ГРМ, турбина'
      );

      activeEngine = createDetailedEngine(api, { stand: true, position: [0, 0, 0], scale: 1.0 });
      activeEngine.registerStandParts();
      api.setXRay(true);
      api.setCameraView([2.05, 1.75, 2.15], [0, 1.05, 0]);
      api.selectPart('eng_rotating', false);
    }

    function mount(api) {
      apiRef = api;
      activeEngine = null;
      fanMeshes = [];
      currentParticles = [];
      currentCurves = [];
      showCurrent = mode === 'autoelectric';

      if (viewMode === 'engine') mountEngineStand(api);
      else mountAudiRS6(api);

      api.addAnimCallback((dt, elapsed) => {
        const speedMul = slowMo ? 0.14 : 1.0;
        crankAngle += dt * (engineRpm / 60) * 0.42 * speedMul;
        if (activeEngine) activeEngine.updateKinematics(crankAngle);
        if (engineRpm > 0) fanMeshes.forEach(f => { f.rotation.z -= dt * 7.5; });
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
      onSelectPart: () => renderPanel(),
      onPartsChanged: () => renderPanel(),
      resetCamera: () => {
        if (!apiRef) return;
        if (viewMode === 'engine') apiRef.setCameraView([2.05, 1.75, 2.15], [0, 1.05, 0]);
        else apiRef.setCameraView([4.8, 2.4, 4.9], [0, 0.72, 0]);
      }
    };
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('automechanic', buildAutoModule('automechanic'));
    window.AMKStudio3D.registerModule('autoelectric', buildAutoModule('autoelectric'));
  }
})();
