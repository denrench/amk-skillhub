/**
 * AMK SkillHub · Live 3D WebGL Preview for TopicGameEngine (Studio PBR Edition)
 * - True sRGB -> Linear PBR + ACESFilmicToneMapping + Studio Softbox PMREM HDRI
 * - PCFSoftShadowMap + grounded studio pedestal + smooth damped drag rotation
 * - High-detail specialty mini-assemblies reacting live to game parameters
 * - Zero GPU memory leaks (clean dispose on unmount/rebuild)
 */
window.TGE3DPreview = (function () {
  'use strict';

  const instances = new WeakMap();

  function srgb(T, hex) {
    const c = new T.Color(hex);
    if (typeof c.convertSRGBToLinear === 'function') c.convertSRGBToLinear();
    return c;
  }

  function clearGroup(grp) {
    while (grp.children.length > 0) {
      const ch = grp.children[0];
      grp.remove(ch);
      ch.traverse((o) => {
        if (o.geometry && o.geometry.dispose) try { o.geometry.dispose(); } catch {}
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach((m) => {
            if (!m) return;
            ['map', 'bumpMap', 'roughnessMap', 'emissiveMap'].forEach((k) => {
              if (m[k] && m[k].dispose) try { m[k].dispose(); } catch {}
            });
            if (m.dispose) try { m.dispose(); } catch {}
          });
        }
      });
    }
  }

  function makeMiniStudioEnv(T, renderer) {
    if (window.AMKStudioPBR && window.AMKStudioPBR.createStudioEnv) {
      return window.AMKStudioPBR.createStudioEnv(T, renderer, 'studio');
    }
    try {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#1e293b'); g.addColorStop(0.5, '#475569'); g.addColorStop(1, '#090d16');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(28, 12, 86, 20);
      ctx.fillStyle = '#bae6fd'; ctx.fillRect(148, 16, 82, 18);
      const tex = new T.CanvasTexture(c);
      tex.mapping = T.EquirectangularReflectionMapping;
      if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
      if (typeof T.PMREMGenerator === 'function') {
        const pm = new T.PMREMGenerator(renderer);
        pm.compileEquirectangularShader();
        const rt = pm.fromEquirectangular(tex);
        tex.dispose(); pm.dispose();
        return { texture: rt.texture, renderTarget: rt };
      }
      return { texture: tex, renderTarget: null };
    } catch {
      return { texture: null, renderTarget: null };
    }
  }

  function roundedBox(T, w, h, d, r, mat) {
    if (window.AMKStudioPBR && window.AMKStudioPBR.roundedBox) {
      return window.AMKStudioPBR.roundedBox(T, w, h, d, r, mat);
    }
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function buildScene(T, root, params) {
    clearGroup(root);
    const kind = params.kind || params.spec || 'it';
    const spec = params.spec || 'it';
    const vals = params.values || {};
    const status = params.status || 'idle';
    const accentHex = status === 'ok' ? 0x10b981 : status === 'bad' ? 0xef4444 : 0x38bdf8;
    const accent = srgb(T, accentHex);

    const aluMat = new T.MeshStandardMaterial({ color: srgb(T, 0xcbd5e1), metalness: 0.88, roughness: 0.22 });
    const darkMat = new T.MeshStandardMaterial({ color: srgb(T, 0x1e293b), metalness: 0.65, roughness: 0.36 });
    const chromeMat = new T.MeshStandardMaterial({ color: srgb(T, 0xf1f5f9), metalness: 0.96, roughness: 0.12 });
    const copperMat = new T.MeshStandardMaterial({ color: srgb(T, 0xd97706), metalness: 0.9, roughness: 0.24 });
    const accentMat = new T.MeshPhysicalMaterial({ color: accent, metalness: 0.35, roughness: 0.22, clearcoat: 0.85, emissive: accent, emissiveIntensity: 0.28 });

    // Grounded miniature studio turntable pedestal
    const baseDisc = new T.Mesh(
      new T.CylinderGeometry(1.75, 1.82, 0.10, 48),
      new T.MeshStandardMaterial({ color: srgb(T, 0x0f172a), roughness: 0.72, metalness: 0.25 })
    );
    baseDisc.position.y = -0.98;
    baseDisc.receiveShadow = true;
    root.add(baseDisc);

    const baseRing = new T.Mesh(
      new T.TorusGeometry(1.76, 0.016, 10, 56),
      new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.7, roughness: 0.3 })
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = -0.92;
    root.add(baseRing);

    if (kind === 'banner_export') {
      const ppi = Number(vals.ppi || 72);
      const fmt = String(vals.format || 'WebP');
      const qual = Number(vals.quality || 82);

      // Calibrated Studio Monitor with stand
      const monitor = roundedBox(T, 2.35, 1.38, 0.12, 0.05, aluMat);
      monitor.position.set(0, 0.08, -0.05);
      root.add(monitor);
      const neck = new T.Mesh(new T.BoxGeometry(0.24, 0.56, 0.08), aluMat);
      neck.position.set(0, -0.66, -0.10);
      root.add(neck);
      const foot = roundedBox(T, 0.88, 0.06, 0.48, 0.02, aluMat);
      foot.position.set(0, -0.90, -0.02);
      root.add(foot);

      const scrCanvas = document.createElement('canvas');
      scrCanvas.width = 512; scrCanvas.height = 256;
      const ctx = scrCanvas.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0, '#0f172a');
      g.addColorStop(0.55, fmt === 'WebP' ? '#0e7490' : fmt === 'PNG' ? '#4338ca' : '#9a3412');
      g.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = status === 'ok' ? '#34d399' : '#38bdf8'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, 492, 236);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px sans-serif'; ctx.fillText(`AMK EXPORT · ${fmt}`, 30, 86);
      ctx.fillStyle = '#bae6fd'; ctx.font = 'bold 22px monospace'; ctx.fillText(`${ppi} PPI · QUALITY ${qual}%`, 30, 134);
      ctx.fillStyle = status === 'ok' ? '#34d399' : '#fbbf24'; ctx.font = 'bold 20px monospace';
      ctx.fillText(ppi === 72 && (fmt === 'WebP' || fmt === 'PNG') ? 'WEB STANDARD: READY ✓' : 'CHECK PPI / FORMAT', 30, 184);
      const tex = new T.CanvasTexture(scrCanvas);
      if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
      const screen = new T.Mesh(
        new T.PlaneGeometry(2.14, 1.18),
        new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.9, roughness: 0.18 })
      );
      screen.position.set(0, 0.08, 0.022);
      root.add(screen);

      // Floating glossy format chip
      const chip = roundedBox(T, 0.42, 0.42, 0.10, 0.04, accentMat);
      chip.position.set(1.02, 0.62, 0.24);
      chip.userData.spinY = 0.015;
      root.add(chip);
      return;
    }

    if (kind === 'flexbox') {
      const justify = String(vals.justify || 'center');
      const align = String(vals.align || 'center');
      const gap = Math.min(0.45, Math.max(0.06, (Number(vals.gap || 16) / 48) * 0.42));

      const stage = roundedBox(T, 2.55, 1.48, 0.14, 0.05, darkMat);
      stage.position.set(0, 0.02, -0.14);
      root.add(stage);

      const glassOverlay = new T.Mesh(
        new T.PlaneGeometry(2.38, 1.32),
        new T.MeshPhysicalMaterial({ color: srgb(T, 0x0f172a), roughness: 0.15, metalness: 0.2 })
      );
      glassOverlay.position.set(0, 0.02, -0.06);
      root.add(glassOverlay);

      const cols = [0x38bdf8, 0x6366f1, 0x10b981];
      const boxW = 0.48;
      const ys = align === 'flex-start' ? 0.34 : align === 'flex-end' ? -0.30 : 0.02;
      let xs = [-boxW - gap, 0, boxW + gap];
      if (justify === 'flex-start') xs = [-0.88, -0.88 + boxW + gap, -0.88 + (boxW + gap) * 2];
      else if (justify === 'flex-end') xs = [0.88 - (boxW + gap) * 2, 0.88 - boxW - gap, 0.88];
      else if (justify === 'space-between') xs = [-0.88, 0, 0.88];

      xs.forEach((x, idx) => {
        const card = roundedBox(T, boxW, 0.48, 0.24, 0.04, new T.MeshPhysicalMaterial({
          color: srgb(T, cols[idx]),
          metalness: 0.25,
          roughness: 0.2,
          clearcoat: 0.85,
          emissive: srgb(T, cols[idx]),
          emissiveIntensity: 0.22,
        }));
        card.position.set(x, ys, 0.12);
        root.add(card);
      });
      return;
    }

    if (kind === 'ohm_wire') {
      const curr = Number(vals.current || 15);
      const area = Number(vals.section || 2.5);
      const density = curr / Math.max(0.25, area);
      const hot = density > 8;

      const wireMat = new T.MeshPhysicalMaterial({
        color: srgb(T, hot ? 0xef4444 : 0xd97706),
        metalness: 0.85,
        roughness: 0.24,
        emissive: srgb(T, hot ? 0xdc2626 : 0x78350f),
        emissiveIntensity: hot ? 1.15 : 0.18,
      });
      const r = Math.min(0.28, Math.max(0.065, Math.sqrt(area) * 0.088));
      const wire = new T.Mesh(new T.CylinderGeometry(r, r, 2.2, 32), wireMat);
      wire.rotation.z = Math.PI / 2;
      wire.position.y = 0.05;
      wire.castShadow = true;
      root.add(wire);

      [-1.08, 1.08].forEach((tx) => {
        const block = roundedBox(T, 0.34, 0.68, 0.56, 0.04, darkMat);
        block.position.set(tx, -0.15, 0);
        root.add(block);
        const lug = new T.Mesh(new T.CylinderGeometry(0.10, 0.10, 0.22, 18), chromeMat);
        lug.position.set(tx, 0.26, 0);
        root.add(lug);
      });

      const pulse = new T.Mesh(
        new T.SphereGeometry(0.11, 16, 16),
        new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.0 })
      );
      pulse.position.set(0, 0.05, 0);
      pulse.userData.flowX = true;
      root.add(pulse);
      return;
    }

    // Specialty High-Detail Miniature PBR Assemblies
    if (spec === 'automechanic') {
      // Cutaway Cylinder + Machined Piston with 3 Rings + Connecting Rod + Crankshaft
      const sleeve = new T.Mesh(
        new T.CylinderGeometry(0.56, 0.56, 1.25, 32, 1, true),
        new T.MeshPhysicalMaterial({ color: srgb(T, 0x94a3b8), transparent: true, opacity: 0.26, roughness: 0.12, side: T.DoubleSide })
      );
      sleeve.position.y = 0.10;
      root.add(sleeve);

      const head = roundedBox(T, 1.32, 0.18, 0.92, 0.04, darkMat);
      head.position.y = 0.80;
      root.add(head);
      const cover = roundedBox(T, 1.18, 0.12, 0.78, 0.03, new T.MeshPhysicalMaterial({ color: srgb(T, 0xdc2626), roughness: 0.22, metalness: 0.3, clearcoat: 0.85 }));
      cover.position.y = 0.96;
      root.add(cover);

      const piston = new T.Group();
      piston.add(new T.Mesh(new T.CylinderGeometry(0.50, 0.50, 0.38, 32), aluMat));
      [0.12, 0.05, -0.02].forEach((ry, i) => {
        const ring = new T.Mesh(new T.TorusGeometry(0.505, 0.014, 8, 32), i === 2 ? copperMat : chromeMat);
        ring.rotation.x = Math.PI / 2; ring.position.y = ry; piston.add(ring);
      });
      piston.userData.pistonBob = true;
      root.add(piston);

      const crank = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 1.35, 20), chromeMat);
      crank.rotation.z = Math.PI / 2;
      crank.position.y = -0.68;
      root.add(crank);
    } else if (spec === 'autoelectric') {
      // Finned ECU + Twisted CAN-Bus + Oscilloscope Screen
      const ecu = roundedBox(T, 0.78, 0.28, 0.72, 0.04, aluMat);
      ecu.position.set(-0.78, -0.45, 0.16);
      root.add(ecu);
      const bcm = roundedBox(T, 0.72, 0.26, 0.66, 0.04, darkMat);
      bcm.position.set(0.78, -0.45, 0.16);
      root.add(bcm);
      const scope = roundedBox(T, 1.35, 0.78, 0.24, 0.04, aluMat);
      scope.position.set(0, 0.26, -0.22);
      root.add(scope);
      const tex = (window.AMKStudioPBR && window.AMKStudioPBR.makeOscilloscopeTex)
        ? window.AMKStudioPBR.makeOscilloscopeTex(T, 'CAN 500k · 60 Ohm', 'OK')
        : null;
      if (tex) {
        const scr = new T.Mesh(new T.PlaneGeometry(1.16, 0.60), new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.95 }));
        scr.position.set(0, 0.26, -0.09);
        root.add(scr);
      }
      const w1 = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1.35, 10), new T.MeshStandardMaterial({ color: srgb(T, 0xf59e0b), emissive: srgb(T, 0xd97706), emissiveIntensity: 0.7 }));
      w1.rotation.z = Math.PI / 2; w1.position.set(0, -0.42, 0.16); root.add(w1);
      const pulse = new T.Mesh(new T.SphereGeometry(0.065, 14, 14), accentMat);
      pulse.position.set(0, -0.42, 0.16);
      pulse.userData.flowX = true;
      root.add(pulse);
    } else if (spec === 'hvac') {
      // Hermetic Compressor + Condenser Coil + Fan + Evaporator + Copper Loop
      const comp = new T.Mesh(new T.CylinderGeometry(0.28, 0.30, 0.72, 28), darkMat);
      comp.position.set(-0.78, -0.48, 0.18); root.add(comp);
      const cond = roundedBox(T, 0.74, 0.78, 0.20, 0.03, aluMat);
      cond.position.set(0, -0.10, -0.26); root.add(cond);
      const fan = new T.Group(); fan.position.set(0, -0.10, -0.12);
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2;
        const bl = new T.Mesh(new T.BoxGeometry(0.08, 0.26, 0.015), accentMat);
        bl.position.set(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0); bl.rotation.z = a + 0.3; fan.add(bl);
      }
      fan.userData.spinZ = 0.08;
      root.add(fan);
      const evap = roundedBox(T, 0.68, 0.74, 0.22, 0.03, new T.MeshPhysicalMaterial({ color: srgb(T, 0x38bdf8), transparent: true, opacity: 0.45, roughness: 0.15, clearcoat: 0.8 }));
      evap.position.set(0.84, -0.12, 0.06); root.add(evap);
      const pipe = new T.Mesh(new T.TorusGeometry(0.68, 0.032, 12, 42), copperMat);
      pipe.rotation.x = Math.PI / 2; pipe.position.y = 0.42; root.add(pipe);
    } else if (spec === 'graphic_design') {
      // Sculptural 10-segment glossy Itten Color Wheel + Central Chrome Prism
      const wheel = new T.Group(); wheel.position.y = 0.08;
      const palette = [0xef4444, 0xf97316, 0xf59e0b, 0x84cc16, 0x22c55e, 0x06b6d4, 0x3b82f6, 0x6366f1, 0xa855f7, 0xec4899];
      palette.forEach((hex, i) => {
        const a = (i / palette.length) * Math.PI * 2;
        const sw = roundedBox(T, 0.24, 0.20, 0.09, 0.03, new T.MeshPhysicalMaterial({ color: srgb(T, hex), roughness: 0.18, metalness: 0.08, clearcoat: 0.9 }));
        sw.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0); sw.rotation.z = a; wheel.add(sw);
      });
      wheel.userData.spinZ = 0.008;
      root.add(wheel);
      const prism = new T.Mesh(new T.TorusKnotGeometry(0.26, 0.085, 72, 16), chromeMat);
      prism.position.y = 0.08; prism.userData.spinY = 0.016;
      root.add(prism);
    } else {
      // IT: Mini Server Rack + Glowing Blades + Data Orbit Ring
      const rack = roundedBox(T, 1.15, 1.38, 0.72, 0.04, darkMat);
      rack.position.set(-0.22, -0.15, 0); root.add(rack);
      for (let i = 0; i < 4; i++) {
        const blade = new T.Mesh(new T.BoxGeometry(0.96, 0.14, 0.06), i % 2 === 0 ? aluMat : accentMat);
        blade.position.set(-0.22, -0.58 + i * 0.28, 0.37); root.add(blade);
      }
      const db = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.82, 28), new T.MeshPhysicalMaterial({ color: srgb(T, 0x4f46e5), metalness: 0.6, roughness: 0.2, clearcoat: 0.8 }));
      db.position.set(0.84, -0.42, 0.12); root.add(db);
      const ring = new T.Mesh(new T.TorusGeometry(0.95, 0.02, 12, 56), accentMat);
      ring.rotation.x = Math.PI / 2.2; ring.position.y = 0.22; ring.userData.spinZ = 0.015;
      root.add(ring);
    }

    if (window.AMKStudioPBR && window.AMKStudioPBR.enableShadows) {
      window.AMKStudioPBR.enableShadows(root);
    }
  }

  function sync(container, params) {
    if (!container || !window.THREE) return;
    // Рисуем только в отведённой рамке .tge-3d-host. Раньше сюда передавался
    // весь контейнер игры, и innerHTML='' ниже стирал саму игру.
    if (!container.classList.contains('tge-3d-host')) {
      container = container.querySelector('.tge-3d-host');
      if (!container) return;
    }
    const T = window.THREE;
    let inst = instances.get(container);
    if (!inst) {
      container.innerHTML = '';
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 220;
      let renderer;
      try {
        renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch {
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(w, h, false);
      if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
      if (T.ACESFilmicToneMapping !== undefined) {
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
      }
      if (renderer.shadowMap) {
        renderer.shadowMap.enabled = true;
        if (T.PCFSoftShadowMap !== undefined) renderer.shadowMap.type = T.PCFSoftShadowMap;
      }

      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(40, w / Math.max(1, h), 0.1, 40);
      camera.position.set(0.35, 0.85, 3.65);
      camera.lookAt(0, -0.05, 0);

      const envB = makeMiniStudioEnv(T, renderer);
      if (envB.texture) scene.environment = envB.texture;

      scene.add(new T.HemisphereLight(0xe2e8f0, 0x0b1120, 0.6));
      const key = new T.DirectionalLight(0xfff7ed, 1.8);
      key.position.set(3.2, 5.2, 4.0);
      key.castShadow = true;
      if (key.shadow) {
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.camera.left = -2.5; key.shadow.camera.right = 2.5;
        key.shadow.camera.top = 2.5; key.shadow.camera.bottom = -2.5;
        key.shadow.bias = -0.0005;
      }
      scene.add(key);
      const rim = new T.DirectionalLight(0x38bdf8, 0.9);
      rim.position.set(-3.2, 2.8, -3.5);
      scene.add(rim);

      const root = new T.Group();
      scene.add(root);

      const canvasEl = renderer.domElement;
      canvasEl.style.width = '100%';
      canvasEl.style.height = '100%';
      canvasEl.style.display = 'block';
      canvasEl.style.cursor = 'grab';
      canvasEl.style.touchAction = 'none';
      container.style.background = 'radial-gradient(ellipse at 50% 35%, #162238 0%, #090e1a 78%)';
      container.appendChild(canvasEl);

      let dragging = false, lx = 0, ly = 0;
      let targetRy = 0.28, targetRx = 0.14;
      let curRy = 0.28, curRx = 0.14;

      const onDown = (e) => { dragging = true; lx = e.clientX; ly = e.clientY; canvasEl.style.cursor = 'grabbing'; };
      const onUp = () => { dragging = false; canvasEl.style.cursor = 'grab'; };
      const onMove = (e) => {
        if (!dragging) return;
        targetRy += (e.clientX - lx) * 0.012;
        targetRx = Math.max(-0.45, Math.min(0.65, targetRx + (e.clientY - ly) * 0.009));
        lx = e.clientX; ly = e.clientY;
      };
      canvasEl.addEventListener('pointerdown', onDown);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointermove', onMove);

      const ro = new ResizeObserver(() => {
        const nw = container.clientWidth || 320;
        const nh = container.clientHeight || 220;
        renderer.setSize(nw, nh, false);
        camera.aspect = nw / Math.max(1, nh);
        camera.updateProjectionMatrix();
      });
      ro.observe(container);

      const startT = performance.now();
      let rafId = 0;
      const tick = (now) => {
        if (!document.body.contains(container)) {
          cancelAnimationFrame(rafId);
          ro.disconnect();
          canvasEl.removeEventListener('pointerdown', onDown);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointermove', onMove);
          clearGroup(root);
          if (envB.renderTarget) try { envB.renderTarget.dispose(); } catch {}
          try { renderer.dispose(); } catch {}
          instances.delete(container);
          return;
        }
        rafId = requestAnimationFrame(tick);
        const t = ((now || performance.now()) - startT) * 0.001;
        curRy += (targetRy - curRy) * 0.12;
        curRx += (targetRx - curRx) * 0.12;
        root.rotation.y = curRy;
        root.rotation.x = curRx;

        root.children.forEach((ch) => {
          if (ch.userData.spinY) ch.rotation.y += ch.userData.spinY;
          if (ch.userData.spinZ) ch.rotation.z += ch.userData.spinZ;
          if (ch.userData.pistonBob) ch.position.y = 0.06 + Math.sin(t * 4.5) * 0.24;
          if (ch.userData.flowX) ch.position.x = -0.62 + ((t * 0.7) % 1) * 1.24;
        });

        renderer.render(scene, camera);
      };
      rafId = requestAnimationFrame(tick);

      inst = { renderer, scene, camera, root, rafId, ro, pmremTarget: envB.renderTarget };
      instances.set(container, inst);
    }

    buildScene(T, inst.root, params || {});
  }

  return { sync };
})();
