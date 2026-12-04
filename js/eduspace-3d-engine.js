/**
 * AMK SkillHub · World-Class Studio PBR 3D Engine (Three.js r128)
 * - True sRGB -> Linear material color pipeline + ACES Filmic tone mapping
 * - Procedural 512x256 Studio Softbox PMREM HDRI (studio / cyber / warm presets)
 * - PCFSoftShadowMap real shadows + grounded matte studio turntable pedestal
 * - Procedural PBR textures (brushed metal, cast steel, copper winding, carbon, PCB, screens, gauges)
 * - Smooth damped orbital controls (no forced auto-rotate) + clean studio HUD
 * - 5 high-detail engineering workbenches + M3 Graphics Profiles + GPU disposal + EduWorkshop3D
 */

/* ==========================================================================
   SHARED STUDIO PBR TOOLKIT (window.AMKStudioPBR)
   ========================================================================== */
window.AMKStudioPBR = (function () {
  'use strict';

  function srgb(T, hex) {
    const c = new T.Color(hex);
    if (typeof c.convertSRGBToLinear === 'function') c.convertSRGBToLinear();
    return c;
  }

  function createStudioEnv(T, renderer, preset) {
    try {
      const mode = preset || 'studio';
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');

      const bg = ctx.createLinearGradient(0, 0, 0, 256);
      if (mode === 'cyber') {
        bg.addColorStop(0.0, '#0a1628');
        bg.addColorStop(0.35, '#172554');
        bg.addColorStop(0.52, '#090d1a');
        bg.addColorStop(1.0, '#030712');
      } else if (mode === 'warm') {
        bg.addColorStop(0.0, '#271a14');
        bg.addColorStop(0.42, '#432c20');
        bg.addColorStop(0.55, '#141118');
        bg.addColorStop(1.0, '#09080c');
      } else {
        bg.addColorStop(0.0, '#1e293b');
        bg.addColorStop(0.38, '#475569');
        bg.addColorStop(0.52, '#111827');
        bg.addColorStop(1.0, '#060911');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 256);

      // Soft studio strip softboxes (elongated specular highlights on metals & clearcoat)
      const drawSoftbox = (x, y, w, h, color, blurPx) => {
        ctx.save();
        ctx.filter = `blur(${blurPx || 6}px)`;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      };

      if (mode === 'cyber') {
        drawSoftbox(42, 16, 170, 34, '#38bdf8', 7);
        drawSoftbox(280, 22, 180, 30, '#e0f2fe', 7);
        drawSoftbox(160, 74, 140, 18, '#a855f7', 5);
        drawSoftbox(18, 92, 62, 22, '#22d3ee', 5);
      } else if (mode === 'warm') {
        drawSoftbox(48, 18, 175, 36, '#fff7ed', 8);
        drawSoftbox(276, 24, 168, 28, '#fdba74', 8);
        drawSoftbox(170, 82, 128, 16, '#fb923c', 6);
        drawSoftbox(22, 92, 64, 22, '#fef3c7', 6);
      } else {
        drawSoftbox(46, 16, 185, 38, '#ffffff', 8);
        drawSoftbox(274, 22, 178, 32, '#e0f2fe', 8);
        drawSoftbox(168, 84, 140, 16, '#bae6fd', 6);
        drawSoftbox(16, 94, 62, 24, '#f8fafc', 6);
        drawSoftbox(410, 96, 72, 18, '#93c5fd', 6);
      }

      // Subtle horizon studio reflection band
      const horizon = ctx.createLinearGradient(0, 118, 0, 146);
      horizon.addColorStop(0, 'rgba(255,255,255,0)');
      horizon.addColorStop(0.5, mode === 'cyber' ? 'rgba(56,189,248,0.22)' : 'rgba(226,232,240,0.22)');
      horizon.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = horizon;
      ctx.fillRect(0, 118, 512, 28);

      const rawTex = new T.CanvasTexture(canvas);
      rawTex.mapping = T.EquirectangularReflectionMapping;
      if (T.sRGBEncoding !== undefined) rawTex.encoding = T.sRGBEncoding;

      if (renderer && typeof T.PMREMGenerator === 'function') {
        const pmrem = new T.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const rt = pmrem.fromEquirectangular(rawTex);
        rawTex.dispose();
        pmrem.dispose();
        return { texture: rt.texture, renderTarget: rt };
      }
      return { texture: rawTex, renderTarget: null };
    } catch (e) {
      return { texture: null, renderTarget: null };
    }
  }

  function makeBrushedMetalMaps(T, baseHex, streakHex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex || '#94a3b8';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const alpha = 0.04 + ((y * 37) % 10) * 0.012;
      ctx.fillStyle = (y % 4 === 0) ? (streakHex || `rgba(255,255,255,${alpha})`) : `rgba(15,23,42,${alpha})`;
      ctx.fillRect(0, y, 256, 1);
    }
    const b = document.createElement('canvas');
    b.width = 256; b.height = 256;
    const bCtx = b.getContext('2d');
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const v = 110 + ((y * 29) % 36);
      bCtx.fillStyle = `rgb(${v},${v},${v})`;
      bCtx.fillRect(0, y, 256, 1);
    }
    const map = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) map.encoding = T.sRGBEncoding;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const bumpMap = new T.CanvasTexture(b);
    bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
    return { map, bumpMap };
  }

  function makeCastMetalBump(T) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1600; i++) {
      const x = (i * 73) % 128;
      const y = (i * 41) % 128;
      const v = 100 + ((i * 19) % 56);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  function makeCopperWindingMaps(T) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 6) {
      const g = ctx.createLinearGradient(0, y, 0, y + 6);
      g.addColorStop(0, '#78350f');
      g.addColorStop(0.5, '#f59e0b');
      g.addColorStop(1, '#78350f');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, 256, 6);
    }
    const b = document.createElement('canvas');
    b.width = 256; b.height = 256;
    const bCtx = b.getContext('2d');
    for (let y = 0; y < 256; y += 6) {
      const g = bCtx.createLinearGradient(0, y, 0, y + 6);
      g.addColorStop(0, '#404040');
      g.addColorStop(0.5, '#e8e8e8');
      g.addColorStop(1, '#404040');
      bCtx.fillStyle = g;
      bCtx.fillRect(0, y, 256, 6);
    }
    const map = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) map.encoding = T.sRGBEncoding;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const bumpMap = new T.CanvasTexture(b);
    bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
    return { map, bumpMap };
  }

  function makeCarbonMaps(T) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#1e293b' : '#090d16';
        ctx.fillRect(x, y, 7, 7);
      }
    }
    const map = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) map.encoding = T.sRGBEncoding;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(6, 6);
    return { map };
  }

  function makeGaugeDialTex(T, accentHex, titleText, unitText, needleAngle) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = accentHex || '#0284c7';
    ctx.lineWidth = 14;
    ctx.stroke();
    for (let i = 0; i <= 16; i++) {
      const ang = Math.PI * 0.72 + (i / 16) * Math.PI * 1.56;
      ctx.strokeStyle = i >= 12 ? '#dc2626' : '#0f172a';
      ctx.lineWidth = i % 2 === 0 ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(ang) * 80, 128 + Math.sin(ang) * 80);
      ctx.lineTo(128 + Math.cos(ang) * 104, 128 + Math.sin(ang) * 104);
      ctx.stroke();
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(titleText || 'LP', 128, 184);
    ctx.fillStyle = accentHex || '#0284c7';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(unitText || 'bar', 128, 210);
    const na = needleAngle !== undefined ? needleAngle : -0.65;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(na) * 82, 128 + Math.sin(na) * 82);
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(128, 128, 14, 0, Math.PI * 2); ctx.fill();
    const tex = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function makeOscilloscopeTex(T, header, sub) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#04101c';
    ctx.fillRect(0, 0, 512, 256);
    // Graticule grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 32; x < 512; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 42); ctx.lineTo(x, 224); ctx.stroke();
    }
    for (let y = 52; y < 230; y += 34) {
      ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(496, y); ctx.stroke();
    }
    // Header bar
    ctx.fillStyle = '#0f2238';
    ctx.fillRect(0, 0, 512, 36);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(header || 'CAN-BUS 500 kbps · 60 Ohm', 16, 24);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(sub || 'CH1: 3.5V  CH2: 1.5V', 330, 24);
    // CAN High differential square wave (amber)
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    const pattern = [0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0];
    let px = 20;
    ctx.moveTo(px, 128);
    pattern.forEach((bit) => {
      const y = bit ? 74 : 128;
      ctx.lineTo(px, y);
      px += 29;
      ctx.lineTo(px, y);
    });
    ctx.stroke();
    // CAN Low mirrored differential wave (emerald)
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    px = 20;
    ctx.moveTo(px, 142);
    pattern.forEach((bit) => {
      const y = bit ? 196 : 142;
      ctx.lineTo(px, y);
      px += 29;
      ctx.lineTo(px, y);
    });
    ctx.stroke();
    // Footer readout
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('2.5V RECESSIVE  |  DIFFERENTIAL OK  |  TERMINATORS: 2x120 Ohm', 16, 244);
    const tex = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function makeScreenTex(T, title, subtitle, lines, accentHex) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0, '#070e1d');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = accentHex || '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 500, 244);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(6, 6, 500, 44);
    ctx.fillStyle = accentHex || '#38bdf8';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(title || 'AMK LAB', 20, 35);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(subtitle || '', 20, 74);
    (lines || []).forEach((ln, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#94a3b8' : '#34d399';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(ln, 20, 108 + idx * 28);
    });
    const tex = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function roundedBox(T, w, h, d, r, mat) {
    const s = new T.Shape();
    const x = -w / 2, y = -h / 2;
    const rad = Math.min(r || 0.03, w * 0.38, h * 0.38);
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
      bevelThickness: Math.min(0.015, d * 0.2),
      bevelSize: Math.min(0.012, rad * 0.4),
      bevelSegments: 2,
      curveSegments: 6,
    });
    geo.center();
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function createStudioPedestal(T, radius, yPos) {
    const group = new T.Group();
    const r = radius || 2.35;
    const y = yPos !== undefined ? yPos : -1.35;

    // Matte dark slate turntable top (catches real soft shadows)
    const topDisc = new T.Mesh(
      new T.CylinderGeometry(r, r * 1.04, 0.14, 64),
      new T.MeshStandardMaterial({
        color: srgb(T, 0x111827),
        roughness: 0.72,
        metalness: 0.25,
      })
    );
    topDisc.position.y = y - 0.07;
    topDisc.receiveShadow = true;
    group.add(topDisc);

    // Subtle anodized bevel ring
    const trimRing = new T.Mesh(
      new T.TorusGeometry(r + 0.01, 0.016, 12, 72),
      new T.MeshStandardMaterial({
        color: srgb(T, 0x38bdf8),
        roughness: 0.35,
        metalness: 0.8,
        emissive: srgb(T, 0x0284c7),
        emissiveIntensity: 0.35,
      })
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = y + 0.005;
    group.add(trimRing);

    // Inner precision dial ring
    const innerRing = new T.Mesh(
      new T.RingGeometry(r * 0.66, r * 0.675, 64),
      new T.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.18,
        side: T.DoubleSide,
      })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = y + 0.003;
    group.add(innerRing);

    // Soft radial contact shadow halo on studio floor
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = 256; aoCanvas.height = 256;
    const actx = aoCanvas.getContext('2d');
    const rg = actx.createRadialGradient(128, 128, 22, 128, 128, 126);
    rg.addColorStop(0, 'rgba(2, 6, 23, 0.62)');
    rg.addColorStop(0.55, 'rgba(2, 6, 23, 0.24)');
    rg.addColorStop(1, 'rgba(2, 6, 23, 0)');
    actx.fillStyle = rg;
    actx.fillRect(0, 0, 256, 256);
    const aoTex = new T.CanvasTexture(aoCanvas);
    const aoPlane = new T.Mesh(
      new T.PlaneGeometry(r * 1.65, r * 1.65),
      new T.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false })
    );
    aoPlane.rotation.x = -Math.PI / 2;
    aoPlane.position.y = y + 0.002;
    group.add(aoPlane);

    return group;
  }

  function createStudioLights(T, scene, opts) {
    const o = opts || {};
    const shadowSize = o.shadowSize || 1024;
    const enableShadows = o.shadows !== false;
    const bound = o.shadowBound || 3.4;

    const hemi = new T.HemisphereLight(0xe2e8f0, 0x0b1120, 0.58);
    scene.add(hemi);

    const key = new T.DirectionalLight(0xfff7ed, 1.85);
    key.position.set(4.5, 6.8, 5.2);
    key.castShadow = enableShadows;
    if (key.shadow) {
      key.shadow.mapSize.set(shadowSize, shadowSize);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 22;
      key.shadow.camera.left = -bound;
      key.shadow.camera.right = bound;
      key.shadow.camera.top = bound;
      key.shadow.camera.bottom = -bound;
      key.shadow.bias = -0.0005;
      if (key.shadow.normalBias !== undefined) key.shadow.normalBias = 0.025;
    }
    scene.add(key);

    const rim = new T.DirectionalLight(0x7dd3fc, 0.92);
    rim.position.set(-4.5, 4.2, -4.8);
    scene.add(rim);

    const fill = new T.DirectionalLight(0xcbd5e1, 0.45);
    fill.position.set(-4.2, 2.0, 3.8);
    scene.add(fill);

    return { hemi, key, rim, fill };
  }

  function enableShadows(root) {
    if (!root || typeof root.traverse !== 'function') return;
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  return {
    srgb,
    createStudioEnv,
    makeBrushedMetalMaps,
    makeCastMetalBump,
    makeCopperWindingMaps,
    makeCarbonMaps,
    makeGaugeDialTex,
    makeOscilloscopeTex,
    makeScreenTex,
    roundedBox,
    createStudioPedestal,
    createStudioLights,
    enableShadows,
  };
})();

/* ==========================================================================
   CORE 3D WORKBENCH ENGINE (window.EduSpace3D)
   ========================================================================== */
window.EduSpace3D = (function () {
  'use strict';

  const activeScenes = {};
  const PBR = window.AMKStudioPBR;

  function cleanupScene(containerId) {
    const existing = activeScenes[containerId];
    if (existing) {
      if (typeof window.disposeThreeScene === 'function') {
        window.disposeThreeScene(existing);
      } else {
        if (existing.animId) cancelAnimationFrame(existing.animId);
        if (existing.resizeObs) {
          try { existing.resizeObs.disconnect(); } catch (e) {}
        }
        if (existing.cleanupListeners) {
          existing.cleanupListeners.forEach((fn) => { try { fn(); } catch (e) {} });
        }
        if (existing.renderer) {
          try { existing.renderer.dispose(); } catch (e) {}
        }
      }
      delete activeScenes[containerId];
    }
  }

  function applyLightingPreset(T, lights, preset) {
    if (!lights) return;
    if (preset === 'cyber') {
      lights.hemi.color.setHex(0xbae6fd);
      lights.hemi.groundColor.setHex(0x09061a);
      lights.hemi.intensity = 0.52;
      lights.key.color.setHex(0x38bdf8);
      lights.key.intensity = 1.65;
      lights.rim.color.setHex(0xe879f9);
      lights.rim.intensity = 1.25;
      lights.fill.color.setHex(0x818cf8);
      lights.fill.intensity = 0.5;
    } else if (preset === 'warm') {
      lights.hemi.color.setHex(0xffedd5);
      lights.hemi.groundColor.setHex(0x1c120d);
      lights.hemi.intensity = 0.56;
      lights.key.color.setHex(0xfdba74);
      lights.key.intensity = 1.95;
      lights.rim.color.setHex(0xfb923c);
      lights.rim.intensity = 0.95;
      lights.fill.color.setHex(0xfef3c7);
      lights.fill.intensity = 0.42;
    } else {
      lights.hemi.color.setHex(0xe2e8f0);
      lights.hemi.groundColor.setHex(0x0b1120);
      lights.hemi.intensity = 0.58;
      lights.key.color.setHex(0xfff7ed);
      lights.key.intensity = 1.85;
      lights.rim.color.setHex(0x7dd3fc);
      lights.rim.intensity = 0.92;
      lights.fill.color.setHex(0xcbd5e1);
      lights.fill.intensity = 0.45;
    }
  }

  function enhanceWorkbench(containerId, container, scene, camera, group, onTick, opts) {
    const T = window.THREE;
    const o = opts || {};
    cleanupScene(containerId);
    container.innerHTML = '';

    const width = container.clientWidth || 540;
    const height = container.clientHeight || 340;
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();

    const pCfg = window.EduGraphicsProfile ? window.EduGraphicsProfile.getConfig() : { dpr: 1.5, antialias: true, shadows: true, shadowMapSize: 1024 };

    const renderer = new T.WebGLRenderer({
      antialias: Boolean(pCfg.antialias !== false),
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pCfg.dpr || 2));
    if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
    if (T.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
    }
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = Boolean(pCfg.shadows !== false);
      if (T.PCFSoftShadowMap !== undefined) renderer.shadowMap.type = T.PCFSoftShadowMap;
    }
    if (window.EduGraphicsProfile && typeof window.EduGraphicsProfile.registerRenderer === 'function') {
      window.EduGraphicsProfile.registerRenderer(renderer);
    }

    container.style.position = 'relative';
    container.style.cursor = 'grab';
    container.style.touchAction = 'none';
    container.style.background = 'radial-gradient(ellipse at 50% 35%, #162238 0%, #090e1a 72%, #050811 100%)';
    container.appendChild(renderer.domElement);

    // Studio HDRI + 3-point lights + grounded turntable pedestal
    const presets = ['studio', 'cyber', 'warm'];
    const presetLabels = { studio: 'Студия', cyber: 'Кибер', warm: 'Тёплый' };
    let presetIdx = 0;
    let envBundle = PBR.createStudioEnv(T, renderer, presets[presetIdx]);
    if (envBundle.texture) scene.environment = envBundle.texture;

    const lights = PBR.createStudioLights(T, scene, {
      shadows: Boolean(pCfg.shadows !== false),
      shadowSize: pCfg.shadowMapSize || 1024,
      shadowBound: o.shadowBound || 3.6,
    });

    const pedestal = PBR.createStudioPedestal(T, o.pedestalRadius || 2.35, o.pedestalY !== undefined ? o.pedestalY : -1.32);
    scene.add(pedestal);
    PBR.enableShadows(group);

    // Smooth damped orbital camera controls
    const defaultRotY = o.rotY !== undefined ? o.rotY : 0.42;
    const defaultRotX = o.rotX !== undefined ? o.rotX : 0.24;
    const defaultZoom = o.zoom !== undefined ? o.zoom : (camera.position.z || 5.4);
    const lookY = o.lookY !== undefined ? o.lookY : 0.05;

    let targetRotY = defaultRotY;
    let targetRotX = defaultRotX;
    let targetZoom = defaultZoom;
    let curRotY = defaultRotY;
    let curRotX = defaultRotX;
    let curZoom = defaultZoom;
    let autoRotate = false;
    let wireframe = false;
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    // Clean studio HUD overlay
    const hud = document.createElement('div');
    hud.className = 'edu3d-hud';
    hud.style.cssText = 'position:absolute;bottom:10px;right:10px;z-index:10;display:flex;flex-wrap:wrap;gap:5px;pointer-events:auto;';
    const btnCss = 'padding:5px 9px;border-radius:9px;border:1px solid rgba(148,163,184,0.28);background:rgba(15,23,42,0.82);backdrop-filter:blur(8px);color:#e2e8f0;font-size:11px;font-weight:700;cursor:pointer;line-height:1.2;transition:all 150ms ease;';
    hud.innerHTML = `
      <button type="button" data-edu3d="zin" title="Приблизить" style="${btnCss}">+</button>
      <button type="button" data-edu3d="zout" title="Отдалить" style="${btnCss}">−</button>
      <button type="button" data-edu3d="spin" aria-pressed="false" title="Автовращение 360°" style="${btnCss}">360°</button>
      <button type="button" data-edu3d="wire" aria-pressed="false" title="Каркас (Wireframe)" style="${btnCss}">Сетка</button>
      <button type="button" data-edu3d="light" title="Свет студии" style="${btnCss}">Свет: Студия</button>
      <button type="button" data-edu3d="reset" title="Сбросить ракурс" style="${btnCss}">Сброс</button>
    `;
    container.appendChild(hud);

    const hint = document.createElement('div');
    hint.style.cssText = 'position:absolute;top:10px;left:10px;z-index:9;pointer-events:none;padding:4px 9px;border-radius:8px;background:rgba(15,23,42,0.75);border:1px solid rgba(56,189,248,0.28);color:#cbd5e1;font-size:10.5px;font-weight:700;backdrop-filter:blur(6px);';
    hint.textContent = o.badge || 'PBR 3D Studio · Вращение мышью и зум';
    container.appendChild(hint);

    const setWireframe = (flag) => {
      wireframe = flag;
      group.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => { if (m) m.wireframe = wireframe; });
        }
      });
    };

    const onHudClick = (e) => {
      const btn = e.target.closest('[data-edu3d]');
      if (!btn) return;
      e.stopPropagation();
      const act = btn.getAttribute('data-edu3d');
      if (act === 'zin') targetZoom = Math.max(2.6, targetZoom - 0.65);
      else if (act === 'zout') targetZoom = Math.min(9.2, targetZoom + 0.65);
      else if (act === 'spin') {
        autoRotate = !autoRotate;
        btn.setAttribute('aria-pressed', String(autoRotate));
        btn.style.borderColor = autoRotate ? '#38bdf8' : 'rgba(148,163,184,0.28)';
        btn.style.color = autoRotate ? '#38bdf8' : '#e2e8f0';
      } else if (act === 'wire') {
        setWireframe(!wireframe);
        btn.setAttribute('aria-pressed', String(wireframe));
        btn.style.borderColor = wireframe ? '#38bdf8' : 'rgba(148,163,184,0.28)';
        btn.style.color = wireframe ? '#38bdf8' : '#e2e8f0';
      } else if (act === 'light') {
        presetIdx = (presetIdx + 1) % presets.length;
        const p = presets[presetIdx];
        btn.textContent = 'Свет: ' + presetLabels[p];
        applyLightingPreset(T, lights, p);
        if (envBundle && envBundle.renderTarget) {
          try { envBundle.renderTarget.dispose(); } catch (err) {}
        }
        envBundle = PBR.createStudioEnv(T, renderer, p);
        if (envBundle.texture) scene.environment = envBundle.texture;
        state.pmremTarget = envBundle.renderTarget;
      } else if (act === 'reset') {
        targetRotY = defaultRotY;
        targetRotX = defaultRotX;
        targetZoom = defaultZoom;
        autoRotate = false;
        setWireframe(false);
        const spinBtn = hud.querySelector('[data-edu3d="spin"]');
        const wireBtn = hud.querySelector('[data-edu3d="wire"]');
        if (spinBtn) { spinBtn.setAttribute('aria-pressed', 'false'); spinBtn.style.borderColor = 'rgba(148,163,184,0.28)'; spinBtn.style.color = '#e2e8f0'; }
        if (wireBtn) { wireBtn.setAttribute('aria-pressed', 'false'); wireBtn.style.borderColor = 'rgba(148,163,184,0.28)'; wireBtn.style.color = '#e2e8f0'; }
      }
    };
    hud.addEventListener('click', onHudClick);

    const onDown = (e) => {
      if (e.target.closest('.edu3d-hud')) return;
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      container.style.cursor = 'grabbing';
    };
    const onMove = (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      targetRotY += dx * 0.0095;
      targetRotX = Math.max(-0.35, Math.min(1.05, targetRotX + dy * 0.0075));
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onUp = () => {
      isDragging = false;
      container.style.cursor = 'grab';
    };
    const onWheel = (e) => {
      e.preventDefault();
      targetZoom = Math.max(2.6, Math.min(9.2, targetZoom + e.deltaY * 0.0035));
    };
    const onDblClick = () => {
      targetRotY = defaultRotY;
      targetRotX = defaultRotX;
      targetZoom = defaultZoom;
    };

    container.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    container.addEventListener('wheel', onWheel, { passive: false });
    container.addEventListener('dblclick', onDblClick);

    const resizeObs = new ResizeObserver(() => {
      const w = container.clientWidth || 540;
      const h = container.clientHeight || 340;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    const state = {
      scene,
      renderer,
      pmremTarget: envBundle.renderTarget,
      animId: null,
      resizeObs,
      cleanupListeners: [
        () => hud.removeEventListener('click', onHudClick),
        () => container.removeEventListener('pointerdown', onDown),
        () => window.removeEventListener('pointermove', onMove),
        () => window.removeEventListener('pointerup', onUp),
        () => container.removeEventListener('wheel', onWheel),
        () => container.removeEventListener('dblclick', onDblClick),
      ],
    };
    activeScenes[containerId] = state;

    const startTime = performance.now();
    function animate(now) {
      state.animId = requestAnimationFrame(animate);
      const t = ((now || performance.now()) - startTime) * 0.001;

      if (autoRotate && !isDragging) targetRotY += 0.0055;
      curRotY += (targetRotY - curRotY) * 0.12;
      curRotX += (targetRotX - curRotX) * 0.12;
      curZoom += (targetZoom - curZoom) * 0.12;

      const horiz = Math.cos(curRotX) * curZoom;
      camera.position.set(
        Math.sin(curRotY) * horiz,
        Math.sin(curRotX) * curZoom + 0.55,
        Math.cos(curRotY) * horiz
      );
      camera.lookAt(0, lookY, 0);

      if (onTick) {
        try { onTick(t); } catch (err) {}
      }
      renderer.render(scene, camera);
    }
    state.animId = requestAnimationFrame(animate);
    return { scene, camera, renderer, group, dispose: () => cleanupScene(containerId) };
  }

  // Hero Abstract 3D Canvas
  function initHeroCanvas(containerId) {
    const container = document.getElementById(containerId);
    if (!container || !window.THREE) return null;
    const T = window.THREE;
    cleanupScene(containerId);
    container.innerHTML = '';

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 420;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 100);
    camera.position.set(0, 0.5, 6.2);

    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
    if (T.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
    }
    if (window.EduGraphicsProfile && typeof window.EduGraphicsProfile.registerRenderer === 'function') {
      window.EduGraphicsProfile.registerRenderer(renderer);
    }
    container.appendChild(renderer.domElement);

    const envBundle = PBR.createStudioEnv(T, renderer, 'cyber');
    if (envBundle.texture) scene.environment = envBundle.texture;
    PBR.createStudioLights(T, scene, { shadows: false });

    const group = new T.Group();
    const meshOuter = new T.Mesh(
      new T.IcosahedronGeometry(2.0, 1),
      new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x4f46e5), wireframe: true, emissive: PBR.srgb(T, 0x312e81), emissiveIntensity: 0.65 })
    );
    group.add(meshOuter);

    const meshInner = new T.Mesh(
      new T.OctahedronGeometry(1.08, 1),
      new T.MeshPhysicalMaterial({ color: PBR.srgb(T, 0x06b6d4), metalness: 0.85, roughness: 0.15, clearcoat: 0.9, emissive: PBR.srgb(T, 0x0891b2), emissiveIntensity: 0.4 })
    );
    group.add(meshInner);

    const satellites = [];
    for (let i = 0; i < 18; i++) {
      const sat = new T.Mesh(
        new T.SphereGeometry(0.075, 14, 14),
        new T.MeshStandardMaterial({
          color: PBR.srgb(T, i % 2 === 0 ? 0x38bdf8 : 0xa855f7),
          emissive: PBR.srgb(T, i % 2 === 0 ? 0x38bdf8 : 0xa855f7),
          emissiveIntensity: 1.4,
        })
      );
      const angle = (i / 18) * Math.PI * 2;
      sat.position.set(Math.cos(angle) * 3.0, Math.sin(i * 1.5) * 0.75, Math.sin(angle) * 3.0);
      sat.userData = { angle, speed: 0.012 + i * 0.0008, radius: 3.0 };
      group.add(sat);
      satellites.push(sat);
    }
    scene.add(group);

    let mouseX = 0, mouseY = 0;
    const onMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / (rect.width || 1)) * 2 - 1;
      mouseY = -(((e.clientY - rect.top) / (rect.height || 1)) * 2 - 1);
    };
    container.addEventListener('mousemove', onMouseMove);

    const state = {
      scene,
      renderer,
      pmremTarget: envBundle.renderTarget,
      animId: null,
      cleanupListeners: [() => container.removeEventListener('mousemove', onMouseMove)],
    };
    activeScenes[containerId] = state;

    function animate() {
      state.animId = requestAnimationFrame(animate);
      group.rotation.y += 0.004;
      meshInner.rotation.y -= 0.009;
      meshInner.rotation.z += 0.006;
      camera.position.x += (mouseX * 1.3 - camera.position.x) * 0.05;
      camera.position.y += (mouseY * 1.1 - camera.position.y) * 0.05;
      camera.lookAt(0, 0, 0);
      satellites.forEach((s) => {
        s.userData.angle += s.userData.speed;
        s.position.x = Math.cos(s.userData.angle) * s.userData.radius;
        s.position.z = Math.sin(s.userData.angle) * s.userData.radius;
      });
      renderer.render(scene, camera);
    }
    animate();
    return { scene, camera, renderer, group, dispose: () => cleanupScene(containerId) };
  }

  // ==================== 1. IT: 19" SERVER RACK, L3 SWITCH & GLASS DB CLUSTER ====================
  function renderIt3d(containerId) {
    const container = document.getElementById(containerId);
    if (!container || !window.THREE) return null;
    const T = window.THREE;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 1.6, 0.1, 100);

    const brushed = PBR.makeBrushedMetalMaps(T, '#64748b');
    const carbon = PBR.makeCarbonMaps(T);
    const rackMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x1e293b), map: carbon.map, metalness: 0.72, roughness: 0.36 });
    const aluMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xcbd5e1), map: brushed.map, bumpMap: brushed.bumpMap, bumpScale: 0.008, metalness: 0.88, roughness: 0.24 });
    const chassisMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x111827), metalness: 0.78, roughness: 0.3 });
    const glassMat = new T.MeshPhysicalMaterial({ color: PBR.srgb(T, 0x38bdf8), transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0.1, clearcoat: 1.0 });
    const coreMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x4f46e5), metalness: 0.65, roughness: 0.22, emissive: PBR.srgb(T, 0x3730a3), emissiveIntensity: 0.45 });

    const group = new T.Group();
    group.position.y = -0.18;

    // Left: 19" Server Rack frame (4 corner posts + base/top)
    const rackGroup = new T.Group();
    rackGroup.position.set(-0.78, 0, 0);
    [[-0.78, -0.58], [0.78, -0.58], [-0.78, 0.58], [0.78, 0.58]].forEach(([px, pz]) => {
      const post = new T.Mesh(new T.BoxGeometry(0.07, 2.25, 0.07), aluMat);
      post.position.set(px, 0, pz);
      rackGroup.add(post);
    });
    const rackBase = PBR.roundedBox(T, 1.72, 0.10, 1.30, 0.04, rackMat);
    rackBase.position.y = -1.08;
    rackGroup.add(rackBase);
    const rackTop = PBR.roundedBox(T, 1.72, 0.08, 1.30, 0.04, rackMat);
    rackTop.position.y = 1.08;
    rackGroup.add(rackTop);

    // 4 Detailed 1U/2U Blade Servers with brushed bezels, drive bays & telemetry LEDs
    const leds = [];
    for (let u = 0; u < 4; u++) {
      const y = -0.72 + u * 0.48;
      const blade = PBR.roundedBox(T, 1.50, 0.34, 1.12, 0.025, chassisMat);
      blade.position.y = y;
      rackGroup.add(blade);

      // Rack ears
      [-0.74, 0.74].forEach((ex) => {
        const ear = new T.Mesh(new T.BoxGeometry(0.06, 0.28, 0.04), aluMat);
        ear.position.set(ex, y, 0.57);
        rackGroup.add(ear);
      });

      // 4 Hot-swap NVMe drive caddies
      for (let d = 0; d < 4; d++) {
        const tray = new T.Mesh(new T.BoxGeometry(0.24, 0.20, 0.05), aluMat);
        tray.position.set(-0.48 + d * 0.27, y, 0.56);
        rackGroup.add(tray);

        const ledMat = new T.MeshStandardMaterial({
          color: PBR.srgb(T, d % 2 === 0 ? 0x10b981 : 0x38bdf8),
          emissive: PBR.srgb(T, d % 2 === 0 ? 0x10b981 : 0x38bdf8),
          emissiveIntensity: 1.8,
        });
        const led = new T.Mesh(new T.BoxGeometry(0.045, 0.045, 0.03), ledMat);
        led.position.set(-0.48 + d * 0.27 + 0.07, y + 0.04, 0.59);
        rackGroup.add(led);
        leds.push({ mat: ledMat, phase: u * 1.4 + d * 0.9 });
      }
      // Status badge on right
      const pwrLed = new T.Mesh(
        new T.CylinderGeometry(0.028, 0.028, 0.03, 12),
        new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x22d3ee), emissive: PBR.srgb(T, 0x22d3ee), emissiveIntensity: 2.0 })
      );
      pwrLed.rotation.x = Math.PI / 2;
      pwrLed.position.set(0.58, y, 0.58);
      rackGroup.add(pwrLed);
    }
    group.add(rackGroup);

    // Right: Database Cluster Cylinder + Glass Enclosure + Telemetry Monitor
    const dbGroup = new T.Group();
    dbGroup.position.set(1.08, -0.18, 0);
    for (let s = 0; s < 3; s++) {
      const platter = new T.Mesh(new T.CylinderGeometry(0.52, 0.52, 0.24, 36), coreMat);
      platter.position.y = -0.58 + s * 0.34;
      dbGroup.add(platter);
      const ring = new T.Mesh(
        new T.TorusGeometry(0.53, 0.018, 12, 48),
        new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x38bdf8), emissive: PBR.srgb(T, 0x38bdf8), emissiveIntensity: 1.5 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.46 + s * 0.34;
      dbGroup.add(ring);
    }
    const dbGlass = new T.Mesh(new T.CylinderGeometry(0.64, 0.64, 1.38, 36), glassMat);
    dbGlass.position.y = -0.18;
    dbGroup.add(dbGlass);

    // Floating holographic status screen above DB
    const scrTex = PBR.makeScreenTex(T, 'CLUSTER · K8S / API', 'SLA 99.98% · TLS 1.3', ['NODES: 4 BLADES ONLINE', 'LATENCY: 8.4 ms · 0 ERR', 'SQL POOL: 120/200 OK'], '#38bdf8');
    const bezel = PBR.roundedBox(T, 1.18, 0.62, 0.06, 0.03, chassisMat);
    bezel.position.set(0, 0.88, 0);
    bezel.rotation.y = -0.22;
    dbGroup.add(bezel);
    const screen = new T.Mesh(
      new T.PlaneGeometry(1.08, 0.52),
      new T.MeshStandardMaterial({ map: scrTex, emissiveMap: scrTex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.95, roughness: 0.2 })
    );
    screen.position.set(0.01, 0.88, 0.038);
    screen.rotation.y = -0.22;
    dbGroup.add(screen);
    group.add(dbGroup);

    // Fiber-optic curved patch links + animated data packets
    const linkCurve1 = new T.CatmullRomCurve3([
      new T.Vector3(0.0, 0.72, 0.45),
      new T.Vector3(0.32, 0.85, 0.55),
      new T.Vector3(0.68, 0.28, 0.28),
      new T.Vector3(1.08, 0.10, 0.0),
    ]);
    const linkCurve2 = new T.CatmullRomCurve3([
      new T.Vector3(0.0, -0.24, 0.45),
      new T.Vector3(0.35, -0.48, 0.52),
      new T.Vector3(0.75, -0.58, 0.22),
      new T.Vector3(1.08, -0.58, 0.0),
    ]);
    const fiberMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x06b6d4), emissive: PBR.srgb(T, 0x0891b2), emissiveIntensity: 0.6, roughness: 0.25 });
    group.add(new T.Mesh(new T.TubeGeometry(linkCurve1, 32, 0.022, 10, false), fiberMat));
    group.add(new T.Mesh(new T.TubeGeometry(linkCurve2, 32, 0.022, 10, false), fiberMat));

    const pkt1 = new T.Mesh(new T.SphereGeometry(0.065, 16, 16), new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x38bdf8), emissive: PBR.srgb(T, 0x38bdf8), emissiveIntensity: 2.2 }));
    const pkt2 = new T.Mesh(new T.SphereGeometry(0.065, 16, 16), new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x34d399), emissive: PBR.srgb(T, 0x34d399), emissiveIntensity: 2.2 }));
    group.add(pkt1, pkt2);

    const orbitRing = new T.Mesh(
      new T.TorusGeometry(0.82, 0.015, 12, 64),
      new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x818cf8), emissive: PBR.srgb(T, 0x6366f1), emissiveIntensity: 1.2 })
    );
    orbitRing.position.set(1.08, -0.18, 0);
    orbitRing.rotation.x = Math.PI / 2.2;
    group.add(orbitRing);
    scene.add(group);

    return enhanceWorkbench(containerId, container, scene, camera, group, (t) => {
      pkt1.position.copy(linkCurve1.getPointAt((t * 0.42) % 1));
      pkt2.position.copy(linkCurve2.getPointAt(1 - ((t * 0.36 + 0.4) % 1)));
      orbitRing.rotation.z = t * 0.9;
      leds.forEach((item) => {
        const active = Math.sin(t * 5.2 + item.phase) > -0.1;
        item.mat.emissiveIntensity = active ? 2.0 : 0.25;
      });
    }, { badge: 'IT · 19" Server Rack & DB Cluster PBR', zoom: 5.5, rotY: 0.38, rotX: 0.22, pedestalY: -1.32 });
  }

  // ==================== 2. DESIGN: CALIBRATED STUDIO DISPLAY + ITTEN COLOR RIG ====================
  function renderDesign3d(containerId) {
    const container = document.getElementById(containerId);
    if (!container || !window.THREE) return null;
    const T = window.THREE;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 1.6, 0.1, 100);

    const brushed = PBR.makeBrushedMetalMaps(T, '#cbd5e1');
    const aluMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xe2e8f0), map: brushed.map, bumpMap: brushed.bumpMap, bumpScale: 0.006, metalness: 0.88, roughness: 0.22 });
    const darkMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x111827), metalness: 0.5, roughness: 0.35 });

    const group = new T.Group();
    group.position.y = -0.12;

    // Back-left: Reference Studio Monitor with Swiss Grid + CMYK/RGB Gamut Proof
    const monGroup = new T.Group();
    monGroup.position.set(-0.68, 0.18, -0.35);
    monGroup.rotation.y = 0.26;
    const housing = PBR.roundedBox(T, 1.72, 1.06, 0.08, 0.04, aluMat);
    monGroup.add(housing);
    const scrTex = PBR.makeScreenTex(T, 'PRO DISPLAY · P3 / CMYK', 'ΔE < 0.8 · 300 DPI BLEED 3MM', ['GRID: 12-COL SWISS SYSTEM', 'WCAG 2.1 CONTRAST: 7.8:1 AAA', 'PROFILE: FOGRA39 / sRGB OK'], '#ec4899');
    const panel = new T.Mesh(
      new T.PlaneGeometry(1.58, 0.92),
      new T.MeshStandardMaterial({ map: scrTex, emissiveMap: scrTex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.92, roughness: 0.15 })
    );
    panel.position.z = 0.048;
    monGroup.add(panel);
    const standNeck = new T.Mesh(new T.BoxGeometry(0.18, 0.62, 0.06), aluMat);
    standNeck.position.set(0, -0.74, -0.05);
    standNeck.rotation.x = 0.15;
    monGroup.add(standNeck);
    const standFoot = PBR.roundedBox(T, 0.72, 0.05, 0.44, 0.02, aluMat);
    standFoot.position.set(0, -1.04, 0.02);
    monGroup.add(standFoot);
    group.add(monGroup);

    // Front-right: 12-Segment Physical Itten Chromatic Wheel + Glossy Clearcoat Prism
    const wheelGroup = new T.Group();
    wheelGroup.position.set(0.88, 0.12, 0.22);
    const palette = [
      0xef4444, 0xf97316, 0xf59e0b, 0xeab308, 0x84cc16, 0x22c55e,
      0x14b8a6, 0x06b6d4, 0x3b82f6, 0x6366f1, 0xa855f7, 0xec4899,
    ];
    const ringWheel = new T.Group();
    palette.forEach((hex, i) => {
      const a = (i / palette.length) * Math.PI * 2;
      const swatch = PBR.roundedBox(T, 0.22, 0.16, 0.07, 0.025, new T.MeshPhysicalMaterial({
        color: PBR.srgb(T, hex),
        roughness: 0.18,
        metalness: 0.1,
        clearcoat: 0.95,
        clearcoatRoughness: 0.1,
      }));
      swatch.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0);
      swatch.rotation.z = a;
      ringWheel.add(swatch);
    });
    wheelGroup.add(ringWheel);

    const prism = new T.Mesh(
      new T.TorusKnotGeometry(0.28, 0.095, 96, 20),
      new T.MeshPhysicalMaterial({ color: PBR.srgb(T, 0xe2e8f0), metalness: 0.92, roughness: 0.1, clearcoat: 1.0 })
    );
    wheelGroup.add(prism);
    group.add(wheelGroup);

    // Front-left: CMYK 4-Tower Pantone Swatch Blocks
    const cmyk = [0x06b6d4, 0xec4899, 0xfacc15, 0x1e293b];
    cmyk.forEach((hex, idx) => {
      const h = 0.35 + idx * 0.11;
      const block = PBR.roundedBox(T, 0.20, h, 0.20, 0.025, new T.MeshPhysicalMaterial({
        color: PBR.srgb(T, hex),
        roughness: 0.22,
        metalness: 0.08,
        clearcoat: 0.85,
      }));
      block.position.set(-1.12 + idx * 0.28, -1.04 + h / 2, 0.62);
      group.add(block);
    });

    // Overhead studio softbox arm
    const softbox = PBR.roundedBox(T, 0.68, 0.10, 0.44, 0.03, darkMat);
    softbox.position.set(0.88, 1.28, 0.22);
    softbox.rotation.x = 0.22;
    group.add(softbox);
    const diffuser = new T.Mesh(
      new T.PlaneGeometry(0.60, 0.36),
      new T.MeshStandardMaterial({ color: 0xffffff, emissive: new T.Color(0xfff7ed), emissiveIntensity: 1.5, side: T.DoubleSide })
    );
    diffuser.rotation.x = Math.PI / 2 + 0.22;
    diffuser.position.set(0.88, 1.22, 0.22);
    group.add(diffuser);
    scene.add(group);

    return enhanceWorkbench(containerId, container, scene, camera, group, (t) => {
      ringWheel.rotation.z = t * 0.45;
      prism.rotation.y = t * 0.9;
      prism.rotation.x = t * 0.45;
    }, { badge: 'Графдизайн · P3 Display & Itten PBR Studio', zoom: 5.2, rotY: 0.32, rotX: 0.20, pedestalY: -1.22 });
  }

  // ==================== 3. AUTOELECTRIC: ECU + CAN-BUS HARNESS + DIGITAL OSCILLOSCOPE ====================
  function renderAutoelectric3d(containerId) {
    const container = document.getElementById(containerId);
    if (!container || !window.THREE) return null;
    const T = window.THREE;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 1.6, 0.1, 100);

    const brushed = PBR.makeBrushedMetalMaps(T, '#94a3b8');
    const castBump = PBR.makeCastMetalBump(T);
    const aluMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xcbd5e1), map: brushed.map, bumpMap: brushed.bumpMap, bumpScale: 0.01, metalness: 0.88, roughness: 0.26 });
    const darkMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x1e293b), bumpMap: castBump, bumpScale: 0.008, metalness: 0.55, roughness: 0.45 });
    const copperMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xd97706), metalness: 0.92, roughness: 0.24 });
    const canHMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xf59e0b), roughness: 0.35, metalness: 0.25 });
    const canLMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x10b981), roughness: 0.35, metalness: 0.25 });

    const group = new T.Group();
    group.position.y = -0.35;

    // Bench plate
    const bench = PBR.roundedBox(T, 3.3, 0.10, 1.65, 0.05, darkMat);
    bench.position.y = -0.78;
    group.add(bench);

    // Left: Finned Cast-Aluminum Engine ECU (Bosch style)
    const ecu = new T.Group();
    ecu.position.set(-1.15, -0.52, 0.15);
    ecu.add(PBR.roundedBox(T, 0.88, 0.32, 0.96, 0.04, aluMat));
    for (let f = -3; f <= 3; f++) {
      const fin = new T.Mesh(new T.BoxGeometry(0.76, 0.07, 0.035), aluMat);
      fin.position.set(0, 0.19, f * 0.12);
      ecu.add(fin);
    }
    const header = PBR.roundedBox(T, 0.14, 0.22, 0.62, 0.02, darkMat);
    header.position.set(0.48, 0, 0);
    ecu.add(header);
    group.add(ecu);

    // Right: BCM + OBD-II 16-pin DLC connector
    const bcm = new T.Group();
    bcm.position.set(1.15, -0.52, 0.15);
    bcm.add(PBR.roundedBox(T, 0.84, 0.30, 0.88, 0.04, darkMat));
    const obd = PBR.roundedBox(T, 0.32, 0.14, 0.22, 0.02, new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x4f46e5), roughness: 0.35, metalness: 0.3 }));
    obd.position.set(0.08, 0.18, 0.22);
    bcm.add(obd);
    const bcmHeader = PBR.roundedBox(T, 0.14, 0.22, 0.56, 0.02, aluMat);
    bcmHeader.position.set(-0.46, 0, 0);
    bcm.add(bcmHeader);
    group.add(bcm);

    // Two 120-Ohm Terminating Resistors on CAN ends
    [-0.58, 0.58].forEach((tx) => {
      const resBody = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.22, 16), copperMat);
      resBody.position.set(tx, -0.52, 0.15);
      group.add(resBody);
    });

    // Twisted-Pair CAN-H (amber) & CAN-L (emerald) curves
    const ptsH = [];
    const ptsL = [];
    for (let i = 0; i <= 32; i++) {
      const frac = i / 32;
      const x = -0.68 + frac * 1.36;
      const angle = frac * Math.PI * 6;
      ptsH.push(new T.Vector3(x, -0.52 + Math.sin(angle) * 0.065, 0.15 + Math.cos(angle) * 0.065));
      ptsL.push(new T.Vector3(x, -0.52 - Math.sin(angle) * 0.065, 0.15 - Math.cos(angle) * 0.065));
    }
    const curveH = new T.CatmullRomCurve3(ptsH);
    const curveL = new T.CatmullRomCurve3(ptsL);
    group.add(new T.Mesh(new T.TubeGeometry(curveH, 48, 0.022, 10, false), canHMat));
    group.add(new T.Mesh(new T.TubeGeometry(curveL, 48, 0.022, 10, false), canLMat));

    // Live Differential Signal Pulses
    const pulseH = new T.Mesh(new T.SphereGeometry(0.055, 16, 16), new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xfbbf24), emissive: PBR.srgb(T, 0xf59e0b), emissiveIntensity: 2.2 }));
    const pulseL = new T.Mesh(new T.SphereGeometry(0.055, 16, 16), new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x34d399), emissive: PBR.srgb(T, 0x10b981), emissiveIntensity: 2.2 }));
    group.add(pulseH, pulseL);

    // Center-Back: Upright Digital Storage Oscilloscope with live CAN-H / CAN-L trace
    const scope = new T.Group();
    scope.position.set(0, 0.36, -0.34);
    scope.add(PBR.roundedBox(T, 1.88, 1.08, 0.34, 0.05, aluMat));
    const scopeBezel = PBR.roundedBox(T, 1.44, 0.84, 0.04, 0.03, darkMat);
    scopeBezel.position.set(-0.14, 0.02, 0.17);
    scope.add(scopeBezel);
    const scopeTex = PBR.makeOscilloscopeTex(T, 'CAN-BUS 500k · 60 Ohm', 'H:3.5V  L:1.5V');
    const scopeScr = new T.Mesh(
      new T.PlaneGeometry(1.34, 0.74),
      new T.MeshStandardMaterial({ map: scopeTex, emissiveMap: scopeTex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.95, roughness: 0.15 })
    );
    scopeScr.position.set(-0.14, 0.02, 0.198);
    scope.add(scopeScr);
    // Rotary knobs on right of scope
    for (let k = 0; k < 3; k++) {
      const knob = new T.Mesh(new T.CylinderGeometry(0.075, 0.085, 0.08, 20), darkMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(0.74, 0.24 - k * 0.26, 0.19);
      scope.add(knob);
    }
    group.add(scope);
    scene.add(group);

    return enhanceWorkbench(containerId, container, scene, camera, group, (t) => {
      const p1 = (t * 0.45) % 1;
      const p2 = (1 - (t * 0.45) % 1);
      pulseH.position.copy(curveH.getPointAt(p1));
      pulseL.position.copy(curveL.getPointAt(p2));
    }, { badge: 'Автоэлектрика · ECU, CAN-Bus 60 Ω & Осциллограф', zoom: 5.5, rotY: 0.28, rotX: 0.22, pedestalY: -1.18 });
  }

  // ==================== 4. HVAC: INDUSTRIAL CARNOT CYCLE STAND + GAUGE MANIFOLD ====================
  function renderHvac3d(containerId) {
    const container = document.getElementById(containerId);
    if (!container || !window.THREE) return null;
    const T = window.THREE;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 1.6, 0.1, 100);

    const brushed = PBR.makeBrushedMetalMaps(T, '#cbd5e1');
    const copperMaps = PBR.makeCopperWindingMaps(T);
    const aluMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xdce4ee), map: brushed.map, bumpMap: brushed.bumpMap, bumpScale: 0.008, metalness: 0.88, roughness: 0.25 });
    const compMat = new T.MeshPhysicalMaterial({ color: PBR.srgb(T, 0x111827), metalness: 0.65, roughness: 0.28, clearcoat: 0.65 });
    const copperMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xd97706), map: copperMaps.map, bumpMap: copperMaps.bumpMap, bumpScale: 0.01, metalness: 0.9, roughness: 0.26 });
    const hotPipeMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xef4444), metalness: 0.45, roughness: 0.28, emissive: PBR.srgb(T, 0x991b1b), emissiveIntensity: 0.35 });
    const coldPipeMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x06b6d4), metalness: 0.45, roughness: 0.28, emissive: PBR.srgb(T, 0x0e7490), emissiveIntensity: 0.38 });
    const frostMat = new T.MeshPhysicalMaterial({ color: PBR.srgb(T, 0xbae6fd), roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.72, clearcoat: 0.8 });

    const group = new T.Group();
    group.position.y = -0.22;

    // Base chassis
    const base = PBR.roundedBox(T, 3.2, 0.10, 1.65, 0.05, new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x1e293b), metalness: 0.6, roughness: 0.4 }));
    base.position.y = -0.82;
    group.add(base);

    // 1. Hermetic Scroll Compressor (left-front)
    const comp = new T.Mesh(new T.CylinderGeometry(0.32, 0.35, 0.82, 32), compMat);
    comp.position.set(-1.05, -0.35, 0.22);
    group.add(comp);
    const compDome = new T.Mesh(new T.SphereGeometry(0.32, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), compMat);
    compDome.position.set(-1.05, 0.06, 0.22);
    group.add(compDome);
    // Suction accumulator cylinder next to compressor
    const accum = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.56, 20), compMat);
    accum.position.set(-1.44, -0.44, 0.22);
    group.add(accum);

    // 2. Finned Condenser Coil + Spinning Axial Fan (back-left)
    const condFrame = PBR.roundedBox(T, 1.02, 0.96, 0.24, 0.03, aluMat);
    condFrame.position.set(-0.28, -0.26, -0.36);
    group.add(condFrame);
    for (let i = -4; i <= 4; i++) {
      const fin = new T.Mesh(new T.BoxGeometry(0.92, 0.018, 0.27), copperMat);
      fin.position.set(-0.28, -0.26 + i * 0.095, -0.36);
      group.add(fin);
    }
    const fanHub = new T.Group();
    fanHub.position.set(-0.28, -0.26, -0.21);
    fanHub.add(new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.06, 20), compMat));
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2;
      const blade = new T.Mesh(new T.BoxGeometry(0.08, 0.28, 0.016), new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x38bdf8), roughness: 0.28, metalness: 0.4 }));
      blade.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0);
      blade.rotation.z = a + 0.35;
      fanHub.add(blade);
    }
    group.add(fanHub);

    // 3. Brass TXV Expansion Valve (top-center)
    const txv = new T.Mesh(new T.ConeGeometry(0.14, 0.28, 20), copperMat);
    txv.position.set(0.45, 0.42, -0.10);
    group.add(txv);
    const txvCap = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.06, 24), aluMat);
    txvCap.position.set(0.45, 0.58, -0.10);
    group.add(txvCap);

    // 4. Frosted Evaporator Coil (right)
    const evap = PBR.roundedBox(T, 0.96, 0.92, 0.26, 0.03, frostMat);
    evap.position.set(1.06, -0.28, -0.12);
    group.add(evap);
    for (let i = -4; i <= 4; i++) {
      const tube = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.90, 12), aluMat);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(1.06, -0.28 + i * 0.09, -0.12);
      group.add(tube);
    }

    // 5. Dual Calibrated Manifold Gauges (LP Blue + HP Red)
    const gaugeBar = PBR.roundedBox(T, 0.88, 0.12, 0.14, 0.02, copperMat);
    gaugeBar.position.set(0.12, 0.58, 0.45);
    group.add(gaugeBar);
    [[-0.12, '#0284c7', '2.2', 'LP bar', -1.2], [0.36, '#dc2626', '14.2', 'HP bar', 0.4]].forEach(([gx, col, val, unit, na]) => {
      const bezel = new T.Mesh(new T.CylinderGeometry(0.21, 0.21, 0.09, 28), aluMat);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(gx, 0.82, 0.45);
      group.add(bezel);
      const dialTex = PBR.makeGaugeDialTex(T, col, val, unit, na);
      const dial = new T.Mesh(new T.CircleGeometry(0.185, 28), new T.MeshStandardMaterial({ map: dialTex, emissiveMap: dialTex, emissive: new T.Color(0xffffff), emissiveIntensity: 0.45, roughness: 0.2 }));
      dial.position.set(gx, 0.82, 0.498);
      group.add(dial);
    });

    // High-Pressure Hot Loop & Low-Pressure Cold Loop Tubing + Flowing Pulses
    const hotCurve = new T.CatmullRomCurve3([
      new T.Vector3(-1.05, 0.36, 0.22),
      new T.Vector3(-0.72, 0.56, -0.10),
      new T.Vector3(-0.28, 0.24, -0.36),
      new T.Vector3(0.45, 0.42, -0.10),
    ]);
    const coldCurve = new T.CatmullRomCurve3([
      new T.Vector3(0.45, 0.42, -0.10),
      new T.Vector3(1.06, 0.20, -0.12),
      new T.Vector3(1.06, -0.68, 0.24),
      new T.Vector3(-0.15, -0.68, 0.42),
      new T.Vector3(-1.44, -0.16, 0.22),
    ]);
    group.add(new T.Mesh(new T.TubeGeometry(hotCurve, 36, 0.032, 12, false), hotPipeMat));
    group.add(new T.Mesh(new T.TubeGeometry(coldCurve, 44, 0.036, 12, false), coldPipeMat));

    const hotPulse = new T.Mesh(new T.SphereGeometry(0.06, 16, 16), new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xf97316), emissive: PBR.srgb(T, 0xef4444), emissiveIntensity: 2.2 }));
    const coldPulse = new T.Mesh(new T.SphereGeometry(0.06, 16, 16), new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x38bdf8), emissive: PBR.srgb(T, 0x06b6d4), emissiveIntensity: 2.2 }));
    group.add(hotPulse, coldPulse);
    scene.add(group);

    return enhanceWorkbench(containerId, container, scene, camera, group, (t) => {
      fanHub.rotation.z = -t * 6.0;
      hotPulse.position.copy(hotCurve.getPointAt((t * 0.42) % 1));
      coldPulse.position.copy(coldCurve.getPointAt((t * 0.34) % 1));
    }, { badge: 'HVAC · Компрессор, ТРВ, Контур Карно & Манометры', zoom: 5.5, rotY: 0.35, rotX: 0.22, pedestalY: -1.12 });
  }

  // ==================== 5. AUTOMECHANIC: CUTAWAY 4-STROKE DOHC ENGINE CYLINDER ====================
  function renderAutomechanic3d(containerId) {
    const container = document.getElementById(containerId);
    if (!container || !window.THREE) return null;
    const T = window.THREE;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 1.6, 0.1, 100);

    const brushed = PBR.makeBrushedMetalMaps(T, '#cbd5e1');
    const castBump = PBR.makeCastMetalBump(T);
    const blockMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x334155), bumpMap: castBump, bumpScale: 0.015, metalness: 0.72, roughness: 0.44 });
    const glassSleeveMat = new T.MeshPhysicalMaterial({ color: PBR.srgb(T, 0x94a3b8), transparent: true, opacity: 0.26, roughness: 0.12, metalness: 0.25, side: T.DoubleSide, clearcoat: 0.9 });
    const pistonMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xe2e8f0), map: brushed.map, bumpMap: brushed.bumpMap, bumpScale: 0.008, metalness: 0.92, roughness: 0.18 });
    const chromeMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xf1f5f9), metalness: 0.96, roughness: 0.12 });
    const bronzeMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xd97706), metalness: 0.88, roughness: 0.24 });
    const rodMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x64748b), metalness: 0.85, roughness: 0.32 });
    const redHeadMat = new T.MeshPhysicalMaterial({ color: PBR.srgb(T, 0xdc2626), metalness: 0.35, roughness: 0.24, clearcoat: 0.85 });

    const group = new T.Group();
    group.position.y = -0.05;

    // Crankcase base + Cutaway Cylinder Block fins
    const crankCase = PBR.roundedBox(T, 1.85, 0.22, 1.35, 0.05, blockMat);
    crankCase.position.y = -1.16;
    group.add(crankCase);

    // Cutaway half-cylinder jacket + transparent honed sleeve
    const jacket = new T.Mesh(new T.CylinderGeometry(0.76, 0.76, 1.52, 32, 1, true, Math.PI * 0.75, Math.PI * 1.5), blockMat);
    jacket.position.y = 0.08;
    group.add(jacket);
    for (let f = 0; f < 6; f++) {
      const fin = new T.Mesh(new T.CylinderGeometry(0.88, 0.88, 0.035, 32, 1, false, Math.PI * 0.75, Math.PI * 1.5), blockMat);
      fin.position.y = -0.52 + f * 0.24;
      group.add(fin);
    }
    const sleeve = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 1.55, 36, 1, true), glassSleeveMat);
    sleeve.position.y = 0.08;
    group.add(sleeve);

    // Cylinder Head + Valve Cover + Dual Camshafts
    const head = PBR.roundedBox(T, 1.68, 0.24, 1.24, 0.04, blockMat);
    head.position.y = 0.96;
    group.add(head);
    const valveCover = PBR.roundedBox(T, 1.52, 0.14, 1.08, 0.04, redHeadMat);
    valveCover.position.y = 1.34;
    group.add(valveCover);

    const camIn = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 1.48, 18), bronzeMat);
    camIn.rotation.z = Math.PI / 2;
    camIn.position.set(0, 1.18, -0.26);
    const camEx = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 1.48, 18), bronzeMat);
    camEx.rotation.z = Math.PI / 2;
    camEx.position.set(0, 1.18, 0.26);
    group.add(camIn, camEx);

    // Intake & Exhaust Poppet Valves
    const makeValve = (xPos) => {
      const vg = new T.Group();
      vg.position.set(xPos, 0.92, 0);
      const stem = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.56, 14), chromeMat);
      stem.position.y = 0.05;
      vg.add(stem);
      const headDisc = new T.Mesh(new T.CylinderGeometry(0.16, 0.12, 0.045, 20), chromeMat);
      headDisc.position.y = -0.22;
      vg.add(headDisc);
      return vg;
    };
    const intakeValve = makeValve(-0.26);
    const exhaustValve = makeValve(0.26);
    group.add(intakeValve, exhaustValve);

    // Central Ceramic Spark Plug + Combustion Flash Glow
    const plugCeramic = new T.Mesh(new T.CylinderGeometry(0.055, 0.065, 0.32, 16), new T.MeshStandardMaterial({ color: PBR.srgb(T, 0xf8fafc), roughness: 0.2 }));
    plugCeramic.position.y = 1.24;
    group.add(plugCeramic);
    const sparkMat = new T.MeshStandardMaterial({ color: PBR.srgb(T, 0x38bdf8), emissive: PBR.srgb(T, 0x38bdf8), emissiveIntensity: 1.5 });
    const sparkTip = new T.Mesh(new T.SphereGeometry(0.085, 16, 16), sparkMat);
    sparkTip.position.y = 0.78;
    group.add(sparkTip);

    // Piston Assembly (crown + 3 piston rings + wrist pin)
    const piston = new T.Group();
    const crown = new T.Mesh(new T.CylinderGeometry(0.57, 0.57, 0.44, 36), pistonMat);
    piston.add(crown);
    [0.14, 0.06, -0.02].forEach((ry, idx) => {
      const ring = new T.Mesh(new T.TorusGeometry(0.575, 0.016, 10, 36), idx === 2 ? bronzeMat : chromeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      piston.add(ring);
    });
    const wristPin = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.98, 18), chromeMat);
    wristPin.rotation.x = Math.PI / 2;
    wristPin.position.y = -0.08;
    piston.add(wristPin);
    group.add(piston);

    // Articulated Forged Connecting Rod (true slider-crank geometry)
    const rodLen = 0.96;
    const crankR = 0.34;
    const crankY = -0.78;
    const conRod = new T.Group();
    const beam = new T.Mesh(new T.BoxGeometry(0.11, rodLen, 0.14), rodMat);
    beam.position.y = rodLen / 2;
    conRod.add(beam);
    const bigEnd = new T.Mesh(new T.TorusGeometry(0.13, 0.05, 14, 24), rodMat);
    conRod.add(bigEnd);
    group.add(conRod);

    // Counterweighted Crankshaft
    const crankGroup = new T.Group();
    crankGroup.position.y = crankY;
    const mainJournal = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 1.48, 22), chromeMat);
    mainJournal.rotation.x = Math.PI / 2;
    crankGroup.add(mainJournal);
    [-0.24, 0.24].forEach((wz) => {
      const web = PBR.roundedBox(T, 0.42, 0.72, 0.10, 0.12, blockMat);
      web.position.set(0, -0.06, wz);
      crankGroup.add(web);
    });
    const crankPin = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.46, 18), bronzeMat);
    crankPin.rotation.x = Math.PI / 2;
    crankPin.position.set(0, crankR, 0);
    crankGroup.add(crankPin);
    group.add(crankGroup);
    scene.add(group);

    return enhanceWorkbench(containerId, container, scene, camera, group, (t) => {
      const theta = t * 3.6; // crank angle
      crankGroup.rotation.z = -theta;

      // Exact slider-crank kinematics
      const pinX = Math.sin(theta) * crankR;
      const pinY = crankY + Math.cos(theta) * crankR;
      const dy = Math.sqrt(Math.max(0.01, rodLen * rodLen - pinX * pinX));
      const wristY = pinY + dy;

      piston.position.y = wristY + 0.08;
      conRod.position.set(pinX, pinY, 0);
      conRod.rotation.z = Math.atan2(pinX, dy);

      // 4-stroke cycle phase (0..4*PI)
      const cycle = theta % (Math.PI * 4);
      const intakeLift = (cycle > 0 && cycle < Math.PI) ? Math.sin(cycle) * 0.16 : 0;
      const exhaustLift = (cycle > Math.PI * 3) ? Math.sin(cycle - Math.PI * 3) * 0.16 : 0;
      intakeValve.position.y = 0.92 - intakeLift;
      exhaustValve.position.y = 0.92 - exhaustLift;

      // Ignition flash near TDC at start of Power stroke (cycle ~ 2*PI)
      const firing = Math.abs(cycle - Math.PI * 2) < 0.35;
      sparkMat.color.copy(PBR.srgb(T, firing ? 0xfef08a : 0x38bdf8));
      sparkMat.emissive.copy(PBR.srgb(T, firing ? 0xf59e0b : 0x0284c7));
      sparkMat.emissiveIntensity = firing ? 3.5 : 0.7;
      sparkTip.scale.setScalar(firing ? 1.55 : 0.95);
    }, { badge: 'Автомеханика · 4-тактный DOHC ДВС · PBR Cutaway', zoom: 5.2, rotY: 0.36, rotX: 0.18, pedestalY: -1.32 });
  }

  return {
    initHeroCanvas,
    renderIt3d,
    renderDesign3d,
    renderAutoelectric3d,
    renderHvac3d,
    renderAutomechanic3d,
    cleanupScene,
  };
})();

/* ==========================================================================
   M3: GRAPHICS PROFILES (LOW / BALANCED / ULTRA) & CENTRALIZED GPU DISPOSAL
   ========================================================================== */
(function () {
  'use strict';

  var PROFILE_KEY = 'amk.graphics_profile';
  var VALID_PROFILES = ['LOW', 'BALANCED', 'ULTRA'];
  var activeRenderers = new Set();

  function getProfileConfig(mode) {
    var dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
    if (mode === 'LOW') {
      return { id: 'LOW', dpr: 1.0, antialias: false, shadows: false, shadowMapSize: 512, bloom: false, hdri: false };
    }
    if (mode === 'ULTRA') {
      return { id: 'ULTRA', dpr: Math.min(dpr, 2.0), antialias: true, shadows: true, shadowMapSize: 2048, bloom: true, hdri: true };
    }
    return { id: 'BALANCED', dpr: Math.min(dpr, 1.5), antialias: true, shadows: true, shadowMapSize: 1024, bloom: false, hdri: true };
  }

  function readProfile() {
    try {
      var saved = localStorage.getItem(PROFILE_KEY);
      if (saved && VALID_PROFILES.indexOf(saved) !== -1) return saved;
    } catch (e) {}
    return 'BALANCED';
  }

  function applyProfileToRenderer(renderer, mode) {
    if (!renderer) return;
    var cfg = getProfileConfig(mode);
    try {
      if (typeof renderer.setPixelRatio === 'function') renderer.setPixelRatio(cfg.dpr);
      if (renderer.shadowMap) {
        renderer.shadowMap.enabled = Boolean(cfg.shadows);
        if (window.THREE && THREE.PCFSoftShadowMap) {
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }
      }
    } catch (e) {}
  }

  function setProfile(nextMode) {
    var normalized = String(nextMode || '').toUpperCase().trim();
    if (VALID_PROFILES.indexOf(normalized) === -1) {
      normalized = readProfile() || 'BALANCED';
      if (VALID_PROFILES.indexOf(normalized) === -1) normalized = 'BALANCED';
    }
    try {
      localStorage.setItem(PROFILE_KEY, normalized);
    } catch (e) {}
    activeRenderers.forEach(function (r) {
      applyProfileToRenderer(r, normalized);
    });
    try {
      window.dispatchEvent(new CustomEvent('amk:graphics-profile', {
        detail: { profile: normalized, config: getProfileConfig(normalized) }
      }));
    } catch (e) {}
    return normalized;
  }

  window.EduGraphicsProfile = {
    get: readProfile,
    set: setProfile,
    getConfig: function (m) { return getProfileConfig(m || readProfile()); },
    registerRenderer: function (r) {
      if (r) {
        activeRenderers.add(r);
        applyProfileToRenderer(r, readProfile());
      }
    },
    unregisterRenderer: function (r) {
      if (r) activeRenderers.delete(r);
    },
    VALID_PROFILES: VALID_PROFILES
  };

  var TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'envMap', 'lightMap', 'bumpMap'];

  function disposeMaterial(mat) {
    if (!mat) return;
    if (Array.isArray(mat)) {
      mat.forEach(disposeMaterial);
      return;
    }
    TEX_SLOTS.forEach(function (slot) {
      if (mat[slot] && typeof mat[slot].dispose === 'function') {
        try { mat[slot].dispose(); } catch (e) {}
      }
    });
    if (typeof mat.dispose === 'function') {
      try { mat.dispose(); } catch (e) {}
    }
  }

  window.disposeThreeScene = function disposeThreeScene(ctx) {
    if (!ctx) return;
    try {
      if (ctx.rafId) cancelAnimationFrame(ctx.rafId);
      if (ctx.animId) cancelAnimationFrame(ctx.animId);
    } catch (e) {}
    try {
      if (ctx.resizeObserver && typeof ctx.resizeObserver.disconnect === 'function') ctx.resizeObserver.disconnect();
      if (ctx.resizeObs && typeof ctx.resizeObs.disconnect === 'function') ctx.resizeObs.disconnect();
    } catch (e) {}
    try {
      if (Array.isArray(ctx.cleanupListeners)) {
        ctx.cleanupListeners.forEach(function (fn) { try { fn(); } catch (e) {} });
        ctx.cleanupListeners.length = 0;
      }
    } catch (e) {}
    try {
      if (ctx.controls && typeof ctx.controls.dispose === 'function') ctx.controls.dispose();
    } catch (e) {}
    try {
      if (ctx.scene && typeof ctx.scene.traverse === 'function') {
        ctx.scene.traverse(function (obj) {
          if (obj.geometry && typeof obj.geometry.dispose === 'function') {
            try { obj.geometry.dispose(); } catch (e) {}
          }
          if (obj.material) {
            disposeMaterial(obj.material);
          }
        });
        if (ctx.scene.environment && typeof ctx.scene.environment.dispose === 'function') {
          try { ctx.scene.environment.dispose(); } catch (e) {}
        }
        if (ctx.scene.background && typeof ctx.scene.background.dispose === 'function') {
          try { ctx.scene.background.dispose(); } catch (e) {}
        }
      }
    } catch (e) {}
    ['pmremTarget', 'pmremGenerator', 'composer', 'rtShadow', 'rtBlur', 'contactShadowTarget'].forEach(function (k) {
      if (ctx[k] && typeof ctx[k].dispose === 'function') {
        try { ctx[k].dispose(); } catch (e) {}
      }
    });
    if (ctx.renderer) {
      window.EduGraphicsProfile.unregisterRenderer(ctx.renderer);
      try {
        if (typeof ctx.renderer.dispose === 'function') ctx.renderer.dispose();
      } catch (e) {}
    }
  };
})();

/* ==========================================================================
   M3: REFERENCE 3D AUTOMECHANIC WORKSHOP (window.EduWorkshop3D)
   ========================================================================== */
window.EduWorkshop3D = (function () {
  'use strict';

  var WORKSHOP_SPECS = {
    'mech-cylinder': {
      modelId: 'mech-cylinder',
      glb: 'assets/models/mech-cylinder.glb',
      title: 'Эталонный 3D-стенд ДВС: ГБЦ, ГРМ и ЦПГ',
      tools: ['socket_set', 'torque_wrench', 'feeler_gauge', 'inspect_lamp'],
      parts: {
        valve_cover: { id: 'valve_cover', nodeName: 'part_valve_cover', label: 'Крышка клапанов', allowedTools: ['socket_set', 'torque_wrench'], prerequisites: [], explodeOffset: [0, 0.55, 0] },
        camshaft_intake: { id: 'camshaft_intake', nodeName: 'part_camshaft_intake', label: 'Впускной распредвал', allowedTools: ['socket_set', 'feeler_gauge', 'torque_wrench'], prerequisites: ['valve_cover'], explodeOffset: [-0.35, 0.42, -0.25] },
        camshaft_exhaust: { id: 'camshaft_exhaust', nodeName: 'part_camshaft_exhaust', label: 'Выпускной распредвал', allowedTools: ['socket_set', 'feeler_gauge', 'torque_wrench'], prerequisites: ['valve_cover'], explodeOffset: [0.35, 0.42, 0.25] },
        cylinder_head: { id: 'cylinder_head', nodeName: 'part_cylinder_head', label: 'Головка блока цилиндров (ГБЦ)', allowedTools: ['socket_set', 'torque_wrench'], prerequisites: ['valve_cover'], explodeOffset: [0, 0.38, 0] },
        gasket_head: { id: 'gasket_head', nodeName: 'part_gasket_head', label: 'Прокладка ГБЦ', allowedTools: ['socket_set', 'inspect_lamp'], prerequisites: ['valve_cover', 'cylinder_head'], explodeOffset: [0, 0.25, 0.35] },
        piston_1: { id: 'piston_1', nodeName: 'part_piston_01', label: 'Поршень №1 в сборе с шатуном', allowedTools: ['socket_set', 'feeler_gauge'], prerequisites: ['valve_cover', 'cylinder_head'], explodeOffset: [-0.45, 0.30, 0] },
        piston_2: { id: 'piston_2', nodeName: 'part_piston_02', label: 'Поршень №2 в сборе с шатуном', allowedTools: ['socket_set', 'feeler_gauge'], prerequisites: ['valve_cover', 'cylinder_head'], explodeOffset: [0.45, 0.30, 0] }
      }
    },
    'mech-brakes': {
      modelId: 'mech-brakes',
      glb: 'assets/models/mech-brakes.glb',
      title: 'Тормозной узел и суппорт',
      tools: ['socket_set', 'torque_wrench', 'feeler_gauge', 'inspect_lamp'],
      parts: {
        caliper_bolts: { id: 'caliper_bolts', nodeName: 'part_caliper_bolts', label: 'Направляющие пальцы суппорта', allowedTools: ['socket_set', 'torque_wrench'], prerequisites: [], explodeOffset: [0.35, 0, 0] },
        caliper_body: { id: 'caliper_body', nodeName: 'part_caliper_body', label: 'Корпус тормозного суппорта', allowedTools: ['socket_set'], prerequisites: ['caliper_bolts'], explodeOffset: [0.45, 0.25, 0] },
        brake_pads: { id: 'brake_pads', nodeName: 'part_brake_pads', label: 'Тормозные колодки', allowedTools: ['socket_set', 'inspect_lamp'], prerequisites: ['caliper_bolts', 'caliper_body'], explodeOffset: [0.25, 0.15, 0.25] },
        brake_rotor: { id: 'brake_rotor', nodeName: 'part_brake_rotor', label: 'Тормозной диск', allowedTools: ['socket_set', 'feeler_gauge'], prerequisites: ['caliper_bolts', 'caliper_body', 'brake_pads'], explodeOffset: [0, 0, 0.45] }
      }
    }
  };

  function evaluateAction(modelId, disassembledParts, action, partId, toolId) {
    var spec = WORKSHOP_SPECS[modelId];
    if (!spec) return { valid: false, status: 404, error_code: 'UNKNOWN_MODEL', message: 'Модель мастерской не найдена' };
    var part = spec.parts[partId];
    if (!part) return { valid: false, status: 404, error_code: 'UNKNOWN_PART', message: 'Узел не найден в спецификации модели' };
    var current = Array.isArray(disassembledParts) ? disassembledParts.slice() : [];
    var tool = String(toolId || 'socket_set');
    if (part.allowedTools.indexOf(tool) === -1) {
      return { valid: false, status: 200, error_code: 'WRONG_TOOL', message: 'Неверный инструмент (' + tool + ') для операции с узлом «' + part.label + '»', disassembled_parts: current };
    }
    if (action === 'detach') {
      var missing = (part.prerequisites || []).filter(function (req) { return current.indexOf(req) === -1; });
      if (missing.length > 0) {
        return { valid: false, status: 200, error_code: 'PREREQUISITE_LOCKED', message: 'Нарушен технологический порядок разборки: сначала демонтируйте ' + missing.join(', '), missing_prerequisites: missing, disassembled_parts: current };
      }
      if (current.indexOf(partId) === -1) current.push(partId);
    } else if (action === 'attach' || action === 'torque') {
      var idx = current.indexOf(partId);
      if (idx !== -1) current.splice(idx, 1);
    }
    var totalParts = Object.keys(spec.parts).length || 1;
    var pct = Math.min(100, Math.round((current.length / totalParts) * 100));
    return { valid: true, status: 200, disassembled_parts: current, progress_pct: pct, message: 'Операция выполнена успешно: ' + part.label };
  }

  function mount(containerEl, config) {
    var cfg = config || {};
    var host = typeof containerEl === 'string' ? document.getElementById(containerEl) : containerEl;
    if (!host) return null;

    if (host.__eduWorkshopCtx) {
      try { window.disposeThreeScene(host.__eduWorkshopCtx); } catch (e) {}
      host.__eduWorkshopCtx = null;
    }

    var modelId = cfg.modelId || 'mech-cylinder';
    var spec = WORKSHOP_SPECS[modelId] || WORKSHOP_SPECS['mech-cylinder'];
    var state = {
      modelId: spec.modelId,
      lessonId: cfg.lessonId || 1,
      activeTool: (cfg.savedState && cfg.savedState.active_tool) || cfg.activeTool || 'socket_set',
      selectedPart: null,
      disassembledParts: Array.isArray(cfg.savedState && cfg.savedState.disassembled_parts) ? cfg.savedState.disassembled_parts.slice() : [],
      stepHistory: Array.isArray(cfg.savedState && cfg.savedState.step_history) ? cfg.savedState.step_history.slice() : [],
      profile: window.EduGraphicsProfile ? window.EduGraphicsProfile.get() : 'BALANCED'
    };

    window.__active3dDisassembledParts = state.disassembledParts.slice();

    var ctx = { scene: null, camera: null, renderer: null, controls: null, pmremTarget: null, resizeObserver: null, rafId: null, cleanupListeners: [] };
    host.__eduWorkshopCtx = ctx;

    var partNodes = {};
    var partMeshesMap = {};
    var keyLight = null;
    var disposed = false;

    function applyVisualState() {
      Object.keys(spec.parts).forEach(function (pKey) {
        var partSpec = spec.parts[pKey];
        var isDetached = state.disassembledParts.indexOf(pKey) !== -1;
        var isSelected = state.selectedPart === pKey;
        var rootNode = partNodes[pKey];
        if (rootNode && rootNode.userData && rootNode.userData.origPos) {
          var orig = rootNode.userData.origPos;
          var off = isDetached && Array.isArray(partSpec.explodeOffset) ? partSpec.explodeOffset : [0, 0, 0];
          rootNode.position.set(orig.x + off[0], orig.y + off[1], orig.z + off[2]);
        }
        var meshes = partMeshesMap[pKey] || [];
        meshes.forEach(function (m) {
          if (m.material && m.material.emissive) {
            if (isSelected) {
              m.material.emissive.setHex(0x38bdf8);
              m.material.emissiveIntensity = 0.45;
            } else if (isDetached) {
              m.material.emissive.setHex(0x10b981);
              m.material.emissiveIntensity = 0.16;
            } else {
              m.material.emissive.setHex(0x000000);
              m.material.emissiveIntensity = 0;
            }
          }
          if (m.material) {
            m.material.transparent = isDetached ? true : Boolean(m.userData.origTransparent);
            m.material.opacity = isDetached ? 0.55 : (m.userData.origOpacity !== undefined ? m.userData.origOpacity : 1);
          }
        });
      });
    }

    function selectPart(partId) {
      if (!partId || !spec.parts[partId]) return null;
      state.selectedPart = partId;
      window.__active3dSelectedPart = partId;
      applyVisualState();
      if (typeof cfg.onPartSelect === 'function') cfg.onPartSelect(partId, spec.parts[partId]);
      return spec.parts[partId];
    }

    if (window.THREE) {
      try {
        var T = window.THREE;
        var w = host.clientWidth || 640;
        var h = host.clientHeight || 380;
        var pCfg = window.EduGraphicsProfile ? window.EduGraphicsProfile.getConfig(state.profile) : { dpr: 1.5, antialias: true, shadows: true, shadowMapSize: 1024 };
        var renderer = new T.WebGLRenderer({ antialias: Boolean(pCfg.antialias), alpha: true });
        renderer.setSize(w, h);
        if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
        if (T.ACESFilmicToneMapping !== undefined) {
          renderer.toneMapping = T.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.08;
        }
        if (renderer.shadowMap) {
          renderer.shadowMap.enabled = Boolean(pCfg.shadows);
          if (T.PCFSoftShadowMap) renderer.shadowMap.type = T.PCFSoftShadowMap;
        }
        window.EduGraphicsProfile && window.EduGraphicsProfile.registerRenderer(renderer);
        host.innerHTML = '';
        host.appendChild(renderer.domElement);

        var scene = new T.Scene();
        var camera = new T.PerspectiveCamera(42, w / Math.max(h, 1), 0.1, 100);
        camera.position.set(2.4, 2.0, 3.2);
        camera.lookAt(0, 0.9, 0);

        if (window.AMKStudioPBR) {
          var envB = window.AMKStudioPBR.createStudioEnv(T, renderer, 'studio');
          if (envB.texture) scene.environment = envB.texture;
          ctx.pmremTarget = envB.renderTarget;
          var lights = window.AMKStudioPBR.createStudioLights(T, scene, { shadows: Boolean(pCfg.shadows), shadowSize: pCfg.shadowMapSize || 1024 });
          keyLight = lights.key;
        } else {
          scene.add(new T.AmbientLight(0xffffff, 0.85));
          keyLight = new T.DirectionalLight(0xffffff, 1.8);
          keyLight.position.set(3, 5, 4);
          keyLight.castShadow = Boolean(pCfg.shadows);
          scene.add(keyLight);
        }

        var controls = null;
        if (T.OrbitControls) {
          controls = new T.OrbitControls(camera, renderer.domElement);
          controls.enableDamping = true;
          controls.dampingFactor = 0.08;
          controls.target.set(0, 0.9, 0);
        }

        if (T.GLTFLoader) {
          var loader = new T.GLTFLoader();
          loader.load(spec.glb, function (gltf) {
            if (disposed) return;
            var root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
            if (!root) return;
            var nodeToKey = {};
            Object.keys(spec.parts).forEach(function (pKey) { nodeToKey[spec.parts[pKey].nodeName] = pKey; });

            root.traverse(function (node) {
              node.userData.origPos = node.position.clone();
              var normName = String(node.name || '').replace(/^mesh_/, '');
              if (nodeToKey[normName] && !partNodes[nodeToKey[normName]]) partNodes[nodeToKey[normName]] = node;
              if (node.isMesh) {
                node.castShadow = Boolean(pCfg.shadows);
                node.receiveShadow = Boolean(pCfg.shadows);
                if (node.material) {
                  node.material = node.material.clone();
                  node.userData.origTransparent = Boolean(node.material.transparent);
                  node.userData.origOpacity = node.material.opacity !== undefined ? node.material.opacity : 1;
                }
                var cur = node;
                var ownerKey = null;
                while (cur && !ownerKey) {
                  var cname = String(cur.name || '').replace(/^mesh_/, '');
                  if (nodeToKey[cname]) ownerKey = nodeToKey[cname];
                  cur = cur.parent;
                }
                if (ownerKey) {
                  if (!partMeshesMap[ownerKey]) partMeshesMap[ownerKey] = [];
                  partMeshesMap[ownerKey].push(node);
                }
              }
            });
            scene.add(root);
            applyVisualState();
          });
        }

        var raycaster = new T.Raycaster();
        var pointer = new T.Vector2();
        var onPointerDown = function (ev) {
          var rect = renderer.domElement.getBoundingClientRect();
          pointer.x = ((ev.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
          pointer.y = -((ev.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          var hits = raycaster.intersectObjects(scene.children, true);
          if (hits.length > 0) {
            var cur = hits[0].object;
            var matchedKey = null;
            while (cur && !matchedKey) {
              var cname = String(cur.name || '').replace(/^mesh_/, '');
              Object.keys(spec.parts).forEach(function (pKey) {
                if (spec.parts[pKey].nodeName === cname) matchedKey = pKey;
              });
              cur = cur.parent;
            }
            if (matchedKey) selectPart(matchedKey);
          }
        };
        renderer.domElement.addEventListener('pointerdown', onPointerDown);
        ctx.cleanupListeners.push(function () { renderer.domElement.removeEventListener('pointerdown', onPointerDown); });

        if ('ResizeObserver' in window) {
          ctx.resizeObserver = new ResizeObserver(function () {
            if (disposed) return;
            var nw = host.clientWidth || 640;
            var nh = host.clientHeight || 380;
            camera.aspect = nw / Math.max(nh, 1);
            camera.updateProjectionMatrix();
            renderer.setSize(nw, nh);
          });
          ctx.resizeObserver.observe(host);
        }

        ctx.scene = scene;
        ctx.camera = camera;
        ctx.renderer = renderer;
        ctx.controls = controls;

        var animate = function () {
          if (disposed) return;
          ctx.rafId = requestAnimationFrame(animate);
          if (controls) controls.update();
          renderer.render(scene, camera);
        };
        animate();
      } catch (e) {}
    }

    return {
      dispose: function () {
        disposed = true;
        window.disposeThreeScene(ctx);
        if (host.__eduWorkshopCtx === ctx) host.__eduWorkshopCtx = null;
      },
      getRenderer: function () { return ctx.renderer; },
      setProfile: function (p) {
        state.profile = window.EduGraphicsProfile ? window.EduGraphicsProfile.set(p) : p;
        var nextCfg = window.EduGraphicsProfile ? window.EduGraphicsProfile.getConfig(state.profile) : { shadows: true, shadowMapSize: 1024 };
        if (keyLight) {
          keyLight.castShadow = Boolean(nextCfg.shadows);
          if (keyLight.shadow && keyLight.shadow.mapSize) {
            var sm = nextCfg.shadowMapSize || 1024;
            keyLight.shadow.mapSize.set(sm, sm);
          }
        }
        if (ctx.renderer && ctx.renderer.shadowMap) {
          ctx.renderer.shadowMap.enabled = Boolean(nextCfg.shadows);
          ctx.renderer.shadowMap.needsUpdate = true;
        }
        return state.profile;
      },
      selectTool: function (toolId) { state.activeTool = toolId; return state.activeTool; },
      selectPart: selectPart,
      performAction: function (action, partId) {
        var res = evaluateAction(state.modelId, state.disassembledParts, action, partId, state.activeTool);
        if (res.valid) {
          state.disassembledParts = res.disassembled_parts;
          window.__active3dDisassembledParts = state.disassembledParts.slice();
          applyVisualState();
        }
        state.stepHistory.push({ action: action, part_id: partId, tool_id: state.activeTool, valid: res.valid });
        return res;
      },
      syncState: function (serverState) {
        if (!serverState || typeof serverState !== 'object') return state;
        if (Array.isArray(serverState.disassembled_parts)) {
          state.disassembledParts = serverState.disassembled_parts.slice();
          window.__active3dDisassembledParts = state.disassembledParts.slice();
        }
        if (serverState.active_tool) state.activeTool = serverState.active_tool;
        if (Array.isArray(serverState.step_history)) state.stepHistory = serverState.step_history.slice();
        applyVisualState();
        return state;
      },
      resetAssembly: function () {
        state.disassembledParts = [];
        state.stepHistory = [];
        state.selectedPart = null;
        window.__active3dSelectedPart = null;
        window.__active3dDisassembledParts = [];
        applyVisualState();
        return state;
      },
      getStateSnapshot: function () {
        return {
          model_id: state.modelId,
          active_tool: state.activeTool,
          selected_part: state.selectedPart,
          disassembled_parts: state.disassembledParts.slice(),
          step_history: state.stepHistory.slice(),
          profile: state.profile
        };
      }
    };
  }

  return { mount: mount, evaluateAction: evaluateAction, getSpecs: function () { return WORKSHOP_SPECS; } };
})();
