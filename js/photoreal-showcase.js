/**
 * AMK SkillHub · True WebGL 3D Photoreal Showcase (Three.js r128)
 * - Режим по умолчанию «Фотореал 3D»: реальные 8K-сцены мастерских и студий АМК,
 *   реконструированные в настоящую 3D-геометрию рельефа (56 000+ треугольников)
 *   по нейросетевым картам глубины Depth-Anything-V2 с перспективной развёрткой,
 *   живым 3D-светом, частицами в объёме, 3D-камерой OrbitControls и 3D-точками узлов (hotspots).
 * - Режимы «Глина 3D» и «Сетка 3D»: инспекция реальной 3D-геометрии рельефа.
 * - Режим «Скан 360°»: реальные фотограмметрические PBR-сканы Poly Haven (CC0) на 360°.
 */
window.PhotorealShowcase = (function () {
  'use strict';

  const BG_PRESETS = {
    atmosphere: {
      label: 'Реал HDR',
      bgHex: 0x070b14,
      hemiSky: 0xdbeafe, hemiGround: 0x080d18, hemiInt: 0.34,
      keyColor: 0xfff8ee, keyInt: 1.15,
      rimColor: 0x60a5fa, rimInt: 0.82,
      fillColor: 0xcbd5e1, fillInt: 0.28,
      cursorColor: 0x38bdf8, cursorInt: 0.16,
      emissiveInt: 0.22,
      exposure: 0.94,
      particleColor: 0x7dd3fc,
    },
    sunset: {
      label: 'Закат',
      bgHex: 0x140919,
      hemiSky: 0xffedd5, hemiGround: 0x160a1e, hemiInt: 0.38,
      keyColor: 0xfb923c, keyInt: 1.55,
      rimColor: 0xa855f7, rimInt: 0.95,
      fillColor: 0xfde68a, fillInt: 0.32,
      cursorColor: 0xf97316, cursorInt: 0.28,
      emissiveInt: 0.14,
      exposure: 1.02,
      particleColor: 0xfdba74,
    },
    cyber: {
      label: 'Кибер-свет',
      bgHex: 0x040714,
      hemiSky: 0xbae6fd, hemiGround: 0x060919, hemiInt: 0.36,
      keyColor: 0x38bdf8, keyInt: 1.40,
      rimColor: 0xe879f9, rimInt: 1.05,
      fillColor: 0x818cf8, fillInt: 0.34,
      cursorColor: 0x22d3ee, cursorInt: 0.30,
      emissiveInt: 0.13,
      exposure: 1.0,
      particleColor: 0x22d3ee,
    },
    studio: {
      label: 'Дневной',
      bgHex: 0x151e2e,
      hemiSky: 0xf8fafc, hemiGround: 0x1e293b, hemiInt: 0.62,
      keyColor: 0xffffff, keyInt: 1.50,
      rimColor: 0x93c5fd, rimInt: 0.72,
      fillColor: 0xe2e8f0, fillInt: 0.48,
      cursorColor: 0xffffff, cursorInt: 0.18,
      emissiveInt: 0.28,
      exposure: 1.04,
      particleColor: 0xe2e8f0,
    },
  };

  function hasWebGL() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) {
      return false;
    }
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeHref(url) {
    if (!url) return '#';
    const raw = String(url).trim();
    if (/^(https?:\/\/|\/|[A-Za-z0-9_.\-]+\.html([?#].*)?$|assets\/[A-Za-z0-9_./\-]+)$/i.test(raw)) {
      return escapeHtml(raw);
    }
    return '#';
  }

  function el(tag, attrs, html) {
    const n = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => n.setAttribute(k, v));
    if (html !== undefined) n.innerHTML = html;
    return n;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(new Error('Image load failed: ' + url));
      img.src = url;
    });
  }

  function mount(container, items, opts) {
    opts = opts || {};
    if (!container || !items || !items.length) return null;
    const T = window.THREE;

    container.classList.add('pr-showcase');
    container.innerHTML = '';

    // Tabs
    const tabs = el('div', { class: 'pr-tabs', role: 'tablist', 'aria-label': '3D-сцены по курсам' });
    items.forEach((it, i) => {
      const b = el('button', {
        type: 'button',
        role: 'tab',
        class: 'pr-tab',
        'data-pr-tab': String(i),
        'aria-selected': i === 0 ? 'true' : 'false',
      }, `<span class="pr-tab-course">${escapeHtml(it.course)}</span><span class="pr-tab-title">${escapeHtml(it.short)}</span>`);
      tabs.appendChild(b);
    });

    // Stage
    const stage = el('div', { class: 'pr-stage pr-stage--3d' });
    const canvasHost = el('div', { class: 'pr-canvas', role: 'group', 'aria-label': 'Интерактивная 3D-сцена WebGL' });
    const hotspotsLayer = el('div', { class: 'pr-hotspots pr-hotspots--3d' });

    const label = el('div', { class: 'pr-label' });
    const zoomBar = el('div', { class: 'pr-zoom-bar', role: 'group', 'aria-label': 'Управление 3D-камерой' }, `
      <button type="button" class="pr-zoom-btn" data-pr-zoom="out" title="Отдалить 3D-камеру" aria-label="Отдалить">−</button>
      <button type="button" class="pr-zoom-btn pr-zoom-val" data-pr-zoom="reset" title="Сбросить 3D-ракурс">360°</button>
      <button type="button" class="pr-zoom-btn" data-pr-zoom="in" title="Приблизить 3D-камеру" aria-label="Приблизить">+</button>
    `);

    const bgSwitcher = el('div', { class: 'pr-bg-modes', role: 'group', 'aria-label': '3D-освещение сцены' },
      Object.entries(BG_PRESETS).map(([key, cfg], i) => `<button type="button" class="pr-bg-btn" data-pr-bg="${key}" aria-pressed="${i === 0}">${escapeHtml(cfg.label)}</button>`).join(''));

    const loader = el('div', { class: 'pr-loader', role: 'status' }, '<span class="pr-spinner"></span><span class="pr-loader-text">Загрузка 3D-модели 360°…</span>');
    const hint = el('div', { class: 'pr-hint' }, '360° · Зум · 2× клик — сброс');

    stage.append(canvasHost, label, zoomBar, bgSwitcher, loader, hint);

    const info = el('div', { class: 'pr-info' });
    container.append(tabs, stage, info);

    const state = {
      active: 0,
      mode: 'scan360',
      bgPreset: 'atmosphere',
      activeHotspot: -1,
      ready: false,
      visible: true,
      errors: [],
      envReady: false,
      renderer: null,
      frames: 0,
      activeTriangles: 0,
      activeMeshes: 0,
      depthLoaded: {},
      scanLoaded: {},
      scanPending: {},
    };
    container.__photoreal = state;

    function renderInfo(i) {
      const it = items[i];
      const specSlug = (it.href || '').split('specialty=')[1] || 'it';
      label.innerHTML = `<b>${escapeHtml(it.course)}</b><span>${escapeHtml(it.title)}</span>`;
      info.innerHTML = `
        <h3 class="pr-info-title">${escapeHtml(it.title)}</h3>
        <p class="pr-info-text">${escapeHtml(it.text)}</p>
        <ul class="pr-info-facts">${(it.facts || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
        <div class="pr-info-meta">3D-модель: <a href="${safeHref(it.sourceUrl)}">${escapeHtml(it.source)}</a> · CC0 / MIT</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <a class="pr-info-cta" style="flex:1;min-width:170px;" href="${safeHref(it.href)}">${escapeHtml(it.cta)} →</a>
          <a class="button" style="display:inline-flex;align-items:center;justify-content:center;padding:0.75rem 1rem;border-radius:12px;" href="simulator.html?specialty=${escapeHtml(specSlug)}&task=1">3D-тренажёр</a>
        </div>`;
      if (window.I18n && typeof window.I18n.applyTranslations === 'function') {
        window.I18n.applyTranslations(label);
        window.I18n.applyTranslations(info);
      }
    }
    renderInfo(0);
    window.addEventListener('eduspace:localeChanged', () => {
      if (window.I18n && typeof window.I18n.applyTranslations === 'function') {
        window.I18n.applyTranslations(container);
      }
    });

    if (!T || !hasWebGL()) {
      loader.innerHTML = 'WebGL недоступен — откройте страницу в современном браузере.';
      state.errors.push('no-webgl');
      return state;
    }

    // ==================== THREE.JS WEBGL 3D ENGINE ====================
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    state.renderer = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    canvasHost.appendChild(renderer.domElement);

    const scene = new T.Scene();
    scene.background = new T.Color(0x070b14);

    // Camera configured for true perspective matching the real-life lens (34° vertical FOV)
    const CAM_FOV = 34;
    const CAM_Z_HOME = 3.55;
    const PLANE_H = 2.66;
    const PLANE_W = PLANE_H * (1376 / 768);
    const DEPTH_AMP = 1.04; // Rich, clean 3D relief with crisp foreground silhouettes
    const SEG_X = 224;
    const SEG_Y = 126;

    const camera = new T.PerspectiveCamera(CAM_FOV, 1.72, 0.08, 60);
    camera.position.set(0, 0, CAM_Z_HOME);

    // Physically balanced 3-point studio 3D lighting rig + real PCFSoft shadows
    const hemiLight = new T.HemisphereLight(0xdbeafe, 0x0b1220, 0.44);
    scene.add(hemiLight);

    const keyLight = new T.DirectionalLight(0xfff8ee, 1.45);
    keyLight.position.set(4.8, 7.6, 5.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -4.8;
    keyLight.shadow.camera.right = 4.8;
    keyLight.shadow.camera.top = 4.8;
    keyLight.shadow.camera.bottom = -4.8;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new T.DirectionalLight(0x60a5fa, 0.92);
    rimLight.position.set(-5.4, 4.4, -4.8);
    scene.add(rimLight);

    const fillLight = new T.DirectionalLight(0xcbd5e1, 0.38);
    fillLight.position.set(-4.5, 2.4, 3.8);
    scene.add(fillLight);

    const cursorLight = new T.PointLight(0x38bdf8, 0.22, 7.5);
    cursorLight.position.set(0, 1.2, 3.2);
    scene.add(cursorLight);

    // Clay-mode dramatic 3-point sculpt lights (raking angles carve crisp ZBrush-style 3D relief!)
    const clayKey = new T.DirectionalLight(0xfff7ed, 0);
    clayKey.position.set(4.8, 3.4, 1.35);
    scene.add(clayKey);
    const clayRim = new T.DirectionalLight(0x38bdf8, 0);
    clayRim.position.set(-4.6, -1.8, 1.25);
    scene.add(clayRim);

    // Subtle 3D volumetric particles floating in XYZ space in front of the 3D scene
    const pCount = 72;
    const pPos = new Float32Array(pCount * 3);
    const pBase = new Float32Array(pCount * 3);
    for (let k = 0; k < pCount; k++) {
      const px = (((k * 73) % 100) / 100 - 0.5) * 4.4;
      const py = (((k * 41) % 100) / 100 - 0.5) * 2.4;
      const pz = 0.25 + (((k * 29) % 100) / 100) * 1.15;
      pPos[k * 3] = px; pPos[k * 3 + 1] = py; pPos[k * 3 + 2] = pz;
      pBase[k * 3] = px; pBase[k * 3 + 1] = py; pBase[k * 3 + 2] = pz;
    }
    const pGeo = new T.BufferGeometry();
    pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
    const pMat = new T.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.024,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const particles = new T.Points(pGeo, pMat);
    scene.add(particles);

    // HDRI Environment (lazy-loaded only when user opens Скан 360° so initial page load saves 1.5 MB!)
    const pmrem = new T.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    function setFallbackEnv() {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const g = c.getContext('2d');
      // High-contrast automotive studio dome gradient
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.0, '#1e293b');
      grad.addColorStop(0.28, '#28364f');
      grad.addColorStop(0.48, '#0f172a');
      grad.addColorStop(0.54, '#090d18');
      grad.addColorStop(1.0, '#04070f');
      g.fillStyle = grad;
      g.fillRect(0, 0, 512, 256);
      // Elongated overhead linear LED studio softboxes (creates razor-sharp car & chrome reflections)
      const drawSoftbox = (x, y, w, h, color) => {
        g.save();
        g.shadowColor = color;
        g.shadowBlur = 14;
        g.fillStyle = color;
        g.fillRect(x, y, w, h);
        g.restore();
      };
      drawSoftbox(48, 22, 165, 16, 'rgba(255,252,245,0.96)');
      drawSoftbox(296, 26, 170, 14, 'rgba(224,242,254,0.92)');
      // Side rim & fill studio lightbanks
      drawSoftbox(22, 86, 82, 22, 'rgba(255,244,230,0.72)');
      drawSoftbox(392, 82, 92, 20, 'rgba(125,211,252,0.78)');
      // Subtle horizon reflection band
      g.fillStyle = 'rgba(148,163,184,0.22)';
      g.fillRect(0, 118, 512, 6);

      const tex = new T.CanvasTexture(c);
      tex.mapping = T.EquirectangularReflectionMapping;
      tex.encoding = T.sRGBEncoding;
      scene.environment = pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
      state.envReady = true;
    }
    let hdriRequested = false;
    function ensureHdriEnv() {
      if (hdriRequested) return;
      hdriRequested = true;
      setFallbackEnv();
      if (T.RGBELoader) {
        const rgbe = new T.RGBELoader();
        if (rgbe.setDataType && T.UnsignedByteType !== undefined) rgbe.setDataType(T.UnsignedByteType);
        rgbe.load(opts.hdri || 'assets/hdri/studio_small_09_1k.hdr', (tex) => {
          const envTex = pmrem.fromEquirectangular(tex).texture;
          if (scene.environment && scene.environment.dispose) scene.environment.dispose();
          scene.environment = envTex;
          tex.dispose();
          state.envReady = true;
        }, undefined, () => {});
      }
    }

    // Roots: one for the Neural Depth 3D Scene, one for the 360° Photogrammetry Scan
    const depthRoot = new T.Group();
    scene.add(depthRoot);

    const scanRoot = new T.Group();
    scanRoot.visible = false;
    scene.add(scanRoot);

    const scanPodium = new T.Mesh(
      new T.CylinderGeometry(1.72, 1.86, 0.08, 64),
      new T.MeshStandardMaterial({ color: 0x0d1424, roughness: 0.74, metalness: 0.22, envMapIntensity: 0.42 })
    );
    scanPodium.position.y = -0.04;
    scanPodium.receiveShadow = true;
    scanRoot.add(scanPodium);

    const scanRingMat = new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 });
    const scanRing = new T.Mesh(new T.TorusGeometry(1.78, 0.014, 12, 96), scanRingMat);
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.y = 0.006;
    scanRoot.add(scanRing);

    const scanModelHolder = new T.Group();
    scanRoot.add(scanModelHolder);

    // OrbitControls (TRUE 3D camera rotation & zoom!)
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let controls = null;
    let userInteracted = false;
    let idleResumeAt = 0;

    if (T.OrbitControls) {
      controls = new T.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      controls.rotateSpeed = 0.55;
      controls.zoomSpeed = 0.85;
      controls.enablePan = false;
      controls.addEventListener('start', () => {
        userInteracted = true;
        cancelCameraFly();
      });
      controls.addEventListener('end', () => {
        idleResumeAt = performance.now() + 6500;
      });
    }

    function configureControlsForMode() {
      if (!controls) return;
      if (state.mode === 'scan360') {
        controls.minAzimuthAngle = -Infinity;
        controls.maxAzimuthAngle = Infinity;
        controls.minPolarAngle = 0.15;
        controls.maxPolarAngle = Math.PI / 2 - 0.03;
        controls.minDistance = 1.45;
        controls.maxDistance = 6.2;
        controls.autoRotate = false;
        controls.autoRotateSpeed = 1.15;
      } else {
        // Depth 3D Relief Scene: dramatic 3D orbit (±18° yaw, ±11° pitch) with zero edge clipping
        controls.minAzimuthAngle = -0.31;
        controls.maxAzimuthAngle = 0.31;
        controls.minPolarAngle = Math.PI / 2 - 0.19;
        controls.maxPolarAngle = Math.PI / 2 + 0.19;
        controls.minDistance = 1.35;
        controls.maxDistance = 3.42;
        controls.autoRotate = false;
      }
      controls.update();
    }

    // Smooth 3D Camera Flight Animator
    let camFly = null;
    function flyCameraTo(targetPos, targetLook, durationMs) {
      camFly = {
        startPos: camera.position.clone(),
        endPos: targetPos.clone(),
        startLook: controls ? controls.target.clone() : new T.Vector3(0, 0, 0),
        endLook: targetLook.clone(),
        startTime: performance.now(),
        duration: durationMs || 720,
      };
    }
    function cancelCameraFly() {
      camFly = null;
    }

    function getDepthHomeDistance() {
      // Auto-fit 3D relief plane cleanly with inset margin so orbiting never exposes edges
      const w = canvasHost.clientWidth || stage.clientWidth || 760;
      const h = canvasHost.clientHeight || stage.clientHeight || 455;
      const aspect = Math.max(0.5, w / Math.max(1, h));
      const vFovRad = (CAM_FOV * Math.PI) / 180;
      const halfTanV = Math.tan(vFovRad / 2);
      const halfTanH = halfTanV * aspect;
      const distV = (PLANE_H * 0.42) / halfTanV;
      const distH = (PLANE_W * 0.42) / halfTanH;
      return clamp(Math.min(distV, distH), 2.15, 3.32);
    }

    function resetView(instant) {
      state.activeHotspot = -1;
      syncHotspotUI();
      if (state.mode === 'scan360') {
        const homePos = state.scanHome ? state.scanHome.pos : new T.Vector3(1.8, 1.1, 2.4);
        const homeLook = state.scanHome ? state.scanHome.target : new T.Vector3(0, 0.5, 0);
        if (instant) {
          camera.position.copy(homePos);
          if (controls) { controls.target.copy(homeLook); controls.update(); }
        } else {
          flyCameraTo(homePos, homeLook, 620);
        }
        return;
      }
      const d = getDepthHomeDistance();
      const homePos = new T.Vector3(0, 0, d);
      const homeLook = new T.Vector3(0, 0, 0.08);
      if (instant) {
        camera.position.copy(homePos);
        if (controls) { controls.target.copy(homeLook); controls.update(); }
      } else {
        flyCameraTo(homePos, homeLook, 640);
      }
      userInteracted = false;
    }

    renderer.domElement.addEventListener('dblclick', () => resetView(false));

    // ==================== NEURAL DEPTH 3D MESH BUILDER ====================
    const clayMat = new T.MeshStandardMaterial({
      color: 0x8fa0b8,
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: 0.08,
      vertexColors: true,
    });
    const wireOverlayMat = new T.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });
    const wireBaseMat = new T.MeshStandardMaterial({
      color: 0x071022,
      roughness: 0.88,
      metalness: 0.15,
      envMapIntensity: 0.12,
    });

    async function buildDepthScene(i) {
      if (state.depthLoaded[i]) return state.depthLoaded[i];
      const it = items[i];
      const [colorImg, depthImg] = await Promise.all([
        loadImage(it.photoUrl),
        loadImage(it.depthUrl),
      ]);

      // Sample depth map onto exact grid (SEG_X + 1) x (SEG_Y + 1)
      const gw = SEG_X + 1;
      const gh = SEG_Y + 1;
      const c = document.createElement('canvas');
      c.width = gw;
      c.height = gh;
      const ctx = c.getContext('2d');
      ctx.drawImage(depthImg, 0, 0, gw, gh);
      const raw = ctx.getImageData(0, 0, gw, gh).data;

      // Normalized depth array [0..1] + gentle 1-pass smoothing to prevent jagged vertical cliff spikes
      const d0 = new Float32Array(gw * gh);
      for (let idx = 0; idx < gw * gh; idx++) {
        d0[idx] = raw[idx * 4] / 255.0;
      }
      const depthGrid = new Float32Array(gw * gh);
      for (let y = 0; y < gh; y++) {
        for (let x = 0; x < gw; x++) {
          let sum = 0, wSum = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = clamp(y + dy, 0, gh - 1);
            for (let dx = -1; dx <= 1; dx++) {
              const nx = clamp(x + dx, 0, gw - 1);
              const wt = (dx === 0 && dy === 0) ? 4 : (dx === 0 || dy === 0 ? 2 : 1);
              sum += d0[ny * gw + nx] * wt;
              wSum += wt;
            }
          }
          depthGrid[y * gw + x] = sum / wSum;
        }
      }

      // Build Perspective-Unprojected 3D Relief Geometry (56,448 real triangles!) + depth AO vertex colors
      const geo = new T.PlaneGeometry(PLANE_W, PLANE_H, SEG_X, SEG_Y);
      const posAttr = geo.attributes.position;
      const vColors = new Float32Array(posAttr.count * 3);
      const camZRef = CAM_Z_HOME;
      for (let v = 0; v < posAttr.count; v++) {
        const ix = v % gw;
        const iy = Math.floor(v / gw);
        const d = depthGrid[iy * gw + ix];
        const x0 = posAttr.getX(v);
        const y0 = posAttr.getY(v);
        // Subtle panoramic bowl wrap at outer edges enhances immersion when orbiting
        const nx = (ix / SEG_X) * 2 - 1;
        const edgeCurve = -0.09 * (nx * nx);
        const z = (d - 0.45) * DEPTH_AMP + edgeCurve;
        // True perspective unprojection along camera ray from (0, 0, camZRef)
        const rayScale = (camZRef - z) / camZRef;
        posAttr.setXYZ(v, x0 * rayScale, y0 * rayScale, z);
        // Subtle depth-based ambient occlusion shading for ZBrush-like Clay 3D relief
        const ao = 0.34 + 0.66 * Math.pow(d, 0.85);
        vColors[v * 3] = ao;
        vColors[v * 3 + 1] = ao * 1.02;
        vColors[v * 3 + 2] = Math.min(1, ao * 1.07);
      }
      posAttr.needsUpdate = true;
      geo.setAttribute('color', new T.BufferAttribute(vColors, 3));
      geo.computeVertexNormals();

      // High-res color texture (sRGB + anisotropic filtering for razor sharpness at grazing 3D angles!)
      const colorTex = new T.Texture(colorImg);
      colorTex.encoding = T.sRGBEncoding;
      colorTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      colorTex.needsUpdate = true;

      const photoMat = new T.MeshStandardMaterial({
        map: colorTex,
        emissiveMap: colorTex,
        emissive: new T.Color(0xffffff),
        emissiveIntensity: 0.22,
        roughness: 0.78,
        metalness: 0.05,
        envMapIntensity: 0.14,
      });

      const group = new T.Group();
      const mesh = new T.Mesh(geo, photoMat);
      group.add(mesh);

      const wireOverlay = new T.Mesh(geo, wireOverlayMat);
      wireOverlay.position.z = 0.004;
      wireOverlay.visible = false;
      group.add(wireOverlay);

      // Compute exact 3D world position (x, y, z) for any (u%, v%) on the displaced 3D surface!
      function sampleSurface3D(xPct, yPct) {
        const ix = clamp(Math.round((xPct / 100) * SEG_X), 0, SEG_X);
        const iy = clamp(Math.round((yPct / 100) * SEG_Y), 0, SEG_Y);
        const vi = iy * gw + ix;
        return new T.Vector3(posAttr.getX(vi), posAttr.getY(vi), posAttr.getZ(vi) + 0.035);
      }

      const hotspotPoints3D = (it.hotspots || []).map((h) => sampleSurface3D(h.x, h.y));

      const entry = {
        group,
        mesh,
        wireOverlay,
        photoMat,
        hotspotPoints3D,
        triangles: SEG_X * SEG_Y * 2,
      };
      state.depthLoaded[i] = entry;
      return entry;
    }

    // ==================== 360° REAL PHOTOGRAMMETRY GLTF BUILDER ====================
    const gltfLoader = T.GLTFLoader ? new T.GLTFLoader() : null;
    if (gltfLoader && T.DRACOLoader) {
      const dracoLoader = new T.DRACOLoader();
      dracoLoader.setDecoderPath('js/vendor/draco/');
      gltfLoader.setDRACOLoader(dracoLoader);
    }
    function loadPart(part) {
      return new Promise((resolve, reject) => {
        if (!gltfLoader) { reject(new Error('GLTFLoader missing')); return; }
        gltfLoader.load(part.url, (gltf) => resolve(gltf.scene), undefined, reject);
      });
    }
    function normalizeObj(obj, targetSize) {
      obj.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(obj);
      const size = box.getSize(new T.Vector3());
      const s = targetSize / Math.max(size.x, size.y, size.z, 1e-4);
      obj.scale.multiplyScalar(s);
      obj.updateMatrixWorld(true);
      const b2 = new T.Box3().setFromObject(obj);
      const c = b2.getCenter(new T.Vector3());
      obj.position.x -= c.x;
      obj.position.z -= c.z;
      obj.position.y -= b2.min.y;
    }
    async function buildScanItem(i) {
      if (state.scanLoaded[i]) return state.scanLoaded[i];
      if (state.scanPending[i]) return state.scanPending[i];
      state.scanPending[i] = (async () => {
        const it = items[i];
        const wrap = new T.Group();
        let animators = [];
        let customMeta = null;
        if (it.useProGarage && window.AMKProGarage && typeof window.AMKProGarage.build === 'function') {
          let carScene = null;
          if (it.parts && it.parts[0]) {
            try { carScene = await loadPart(it.parts[0]); } catch (e) { carScene = null; }
          }
          const built = window.AMKProGarage.build(T, carScene);
          wrap.add(built.group);
          animators = built.animators || [];
          customMeta = {
            homePos: built.homePos,
            homeTarget: built.homeTarget,
            minDistance: built.minDistance,
            maxDistance: built.maxDistance,
            hidePodium: !!built.hidePodium,
          };
        } else if (it.useProStudio && window.AMKProStudios && typeof window.AMKProStudios.build === 'function') {
          const built = window.AMKProStudios.build(T, it.sceneType);
          wrap.add(built.group);
          animators = built.animators || [];
          normalizeObj(wrap, it.scanSize || 2.45);
        } else {
          const parts = await Promise.all((it.parts || []).map(loadPart));
          parts.forEach((sceneObj, pi) => {
            const p = it.parts[pi];
            const holder = new T.Group();
            if (p.rotation) sceneObj.rotation.set(...p.rotation);
            holder.add(sceneObj);
            normalizeObj(holder, p.size || 1.75);
            if (p.offset) holder.position.add(new T.Vector3(...p.offset));
            wrap.add(holder);
          });
          normalizeObj(wrap, it.scanSize || 2.15);
        }
        const meshes = [];
        let triCount = 0;
        wrap.traverse((o) => {
          if (!o.isMesh) return;
          // Битый атрибут в одной скачанной модели не должен ронять отрисовку всей витрины:
          // пустые атрибуты удаляем, меш без вершин прячем
          if (o.geometry && o.geometry.attributes) {
            Object.keys(o.geometry.attributes).forEach((k) => {
              if (!o.geometry.attributes[k]) o.geometry.deleteAttribute(k);
            });
            if (!o.geometry.attributes.position) { o.visible = false; return; }
            if (o.isSkinnedMesh && (!o.geometry.attributes.skinIndex || !o.geometry.attributes.skinWeight)) { o.visible = false; return; }
          }
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.geometry) {
            triCount += o.geometry.index
              ? Math.floor(o.geometry.index.count / 3)
              : (o.geometry.attributes && o.geometry.attributes.position ? Math.floor(o.geometry.attributes.position.count / 3) : 0);
          }
          if (o.material && !it.useProGarage) {
            o.material.envMapIntensity = it.useProStudio ? 0.58 : (it.envIntensity || 0.95);
            if (o.material.aoMap && o.geometry && !o.geometry.attributes.uv2 && o.geometry.attributes.uv) {
              o.geometry.setAttribute('uv2', o.geometry.attributes.uv);
            }
            o.material.needsUpdate = true;
          }
          meshes.push(o);
        });
        const entry = { object: wrap, meshes, animators, customMeta, triangles: triCount };
        state.scanLoaded[i] = entry;
        delete state.scanPending[i];
        return entry;
      })();
      try {
        return await state.scanPending[i];
      } catch (e) {
        delete state.scanPending[i];
        throw e;
      }
    }

    // ==================== LIGHTING, MODES & HOTSPOTS ====================
    function applyLighting() {
      const p = BG_PRESETS[state.bgPreset] || BG_PRESETS.atmosphere;
      const isClay = state.mode === 'clay3d';
      const isWire = state.mode === 'wire3d';
      scene.background = new T.Color(isWire ? 0x040814 : p.bgHex);
      renderer.toneMappingExposure = isClay ? 1.08 : p.exposure;

      hemiLight.color.setHex(isClay ? 0x94a3b8 : p.hemiSky);
      hemiLight.groundColor.setHex(isClay ? 0x0f172a : p.hemiGround);
      hemiLight.intensity = isClay ? 0.24 : p.hemiInt;

      keyLight.color.setHex(p.keyColor);
      keyLight.intensity = isClay ? 0.15 : p.keyInt;
      rimLight.color.setHex(p.rimColor);
      rimLight.intensity = isClay ? 0.22 : p.rimInt;
      fillLight.color.setHex(p.fillColor || 0xcbd5e1);
      fillLight.intensity = isClay ? 0.12 : (p.fillInt || 0.35);
      cursorLight.color.setHex(p.cursorColor);
      cursorLight.intensity = isClay ? 0.55 : p.cursorInt;

      clayKey.intensity = isClay ? 1.45 : 0;
      clayRim.intensity = isClay ? 0.92 : 0;

      pMat.color.setHex(p.particleColor);
      scanRingMat.color.setHex(p.cursorColor);

      const entry = state.depthLoaded[state.active];
      if (entry && entry.photoMat) {
        entry.photoMat.emissiveIntensity = p.emissiveInt;
      }
    }

    function applyRenderMode() {
      depthRoot.visible = false;
      scanRoot.visible = true;
      particles.visible = false;
      hotspotsLayer.hidden = true;
      const resetBtn = zoomBar.querySelector('[data-pr-zoom="reset"]');
      if (resetBtn) resetBtn.textContent = '360°';
      hint.textContent = '360° · Зум · 2× клик — сброс';
      applyLighting();
      configureControlsForMode();
    }

    function renderHotspotPins(i) {
      const it = items[i] || {};
      const list = it.hotspots || [];
      hotspotsLayer.innerHTML = list.map((h, idx) => `
        <button type="button"
          class="pr-hotspot pr-hotspot--3d"
          data-pr-hotspot="${idx}"
          aria-pressed="false"
          aria-label="${escapeHtml(h.title)}">
          <span class="pr-hotspot-pulse"></span>
          <span class="pr-hotspot-dot">${idx + 1}</span>
          <span class="pr-hotspot-tip">${escapeHtml(h.title)}</span>
        </button>
      `).join('');
    }

    const _projVec = new T.Vector3();
    function updateProjectedHotspots() {
      if (state.mode === 'scan360') return;
      const entry = state.depthLoaded[state.active];
      if (!entry || !entry.hotspotPoints3D) return;
      const w = canvasHost.clientWidth || stage.clientWidth || 760;
      const h = canvasHost.clientHeight || stage.clientHeight || 455;
      const btns = hotspotsLayer.querySelectorAll('.pr-hotspot');
      entry.hotspotPoints3D.forEach((pt3, idx) => {
        const btn = btns[idx];
        if (!btn) return;
        _projVec.copy(pt3).project(camera);
        const visible = _projVec.z < 1 && _projVec.x > -1.04 && _projVec.x < 1.04 && _projVec.y > -1.04 && _projVec.y < 1.04;
        if (!visible) {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
          return;
        }
        const sx = (_projVec.x * 0.5 + 0.5) * w;
        const sy = (-_projVec.y * 0.5 + 0.5) * h;
        btn.style.left = `${sx.toFixed(1)}px`;
        btn.style.top = `${sy.toFixed(1)}px`;
        btn.style.opacity = '1';
        btn.style.pointerEvents = 'auto';
      });
    }

    function syncHotspotUI() {}

    function focusHotspot(idx) {
      const it = items[state.active];
      const list = (it && it.hotspots) || [];
      if (idx < 0 || idx >= list.length) {
        resetView(false);
        return;
      }
      if (state.mode === 'scan360') setMode('photo3d');
      const entry = state.depthLoaded[state.active];
      if (!entry || !entry.hotspotPoints3D[idx]) return;

      state.activeHotspot = idx;
      userInteracted = true;
      syncHotspotUI();

      // True 3D camera flight straight to the 3D surface point at a dramatic angled 3D perspective!
      const pt = entry.hotspotPoints3D[idx].clone();
      const sideSign = pt.x >= 0 ? -1 : 1;
      const targetLook = new T.Vector3(
        clamp(pt.x * 0.78, -1.25, 1.25),
        clamp(pt.y * 0.75 - 0.08, -0.68, 0.68),
        pt.z * 0.85
      );
      const camPos = new T.Vector3(
        clamp(targetLook.x + sideSign * 0.42, -1.15, 1.15),
        clamp(targetLook.y + 0.14, -0.55, 0.65),
        clamp(pt.z + 1.65, 1.55, 2.35)
      );
      flyCameraTo(camPos, targetLook, 760);
    }

    let loadToken = 0;
    async function show(i) {
      state.active = i;
      const token = ++loadToken;
      tabs.querySelectorAll('[data-pr-tab]').forEach((b) => {
        b.setAttribute('aria-selected', String(Number(b.dataset.prTab) === i));
      });
      renderInfo(i);
      renderHotspotPins(i);
      state.activeHotspot = -1;
      syncHotspotUI();

      loader.innerHTML = '<span class="pr-spinner"></span><span class="pr-loader-text">Построение 3D-рельефа…</span>';
      loader.hidden = false;
      state.ready = false;

      try {
        if (state.mode === 'scan360') {
          await showScan360(i, token);
        } else {
          const entry = await buildDepthScene(i);
          if (token !== loadToken) return;
          while (depthRoot.children.length) depthRoot.remove(depthRoot.children[0]);
          depthRoot.add(entry.group);
          state.activeTriangles = entry.triangles;
          state.activeMeshes = 1;
          applyRenderMode();
          resetView(true);
          state.ready = true;
          loader.hidden = true;
          container.dispatchEvent(new CustomEvent('photoreal:ready', { detail: { index: i } }));
          // Background preload next scene's depth 3D mesh
          const nextIdx = (i + 1) % items.length;
          if (!state.depthLoaded[nextIdx] && 'requestIdleCallback' in window) {
            requestIdleCallback(() => buildDepthScene(nextIdx).catch(() => {}));
          }
        }
      } catch (err) {
        state.errors.push(String(err && err.message || err));
        loader.innerHTML = 'Не удалось загрузить 3D-сцену. Проверьте соединение.';
      }
    }

    let activeScanAnimators = [];
    async function showScan360(i, token) {
      ensureHdriEnv();
      loader.innerHTML = '<span class="pr-spinner"></span><span class="pr-loader-text">Загрузка 3D-модели 360°…</span>';
      loader.hidden = false;
      const entry = await buildScanItem(i);
      if (token !== loadToken) return;
      while (scanModelHolder.children.length) scanModelHolder.remove(scanModelHolder.children[0]);
      scanModelHolder.add(entry.object);
      activeScanAnimators = entry.animators || [];
      const cm = entry.customMeta || null;
      scanPodium.visible = !(cm && cm.hidePodium);
      scanRing.visible = !(cm && cm.hidePodium);
      if (cm && cm.homePos && cm.homeTarget) {
        state.scanHome = {
          target: cm.homeTarget.clone(),
          pos: cm.homePos.clone(),
          minDistance: cm.minDistance || 1.8,
          maxDistance: cm.maxDistance || 12.0,
        };
      } else {
        const box = new T.Box3().setFromObject(entry.object);
        const size = box.getSize(new T.Vector3());
        const center = box.getCenter(new T.Vector3());
        const dist = Math.max(size.x, size.y * 1.2, size.z) * 1.55 + 0.55;
        state.scanHome = {
          target: center.clone(),
          pos: new T.Vector3(center.x + dist * 0.55, center.y + dist * 0.34, center.z + dist * 0.8),
          minDistance: 1.45,
          maxDistance: 6.2,
        };
      }
      state.activeMeshes = entry.meshes.length;
      state.activeTriangles = entry.triangles || 0;
      applyRenderMode();
      if (controls && state.scanHome) {
        controls.minDistance = state.scanHome.minDistance || 1.45;
        controls.maxDistance = state.scanHome.maxDistance || 6.2;
      }
      resetView(true);
      state.ready = true;
      loader.hidden = true;
    }

    function setMode() {
      state.mode = 'scan360';
      applyRenderMode();
    }

    // ==================== RESIZE & 60 FPS RENDER LOOP ====================
    function resize() {
      const w = canvasHost.clientWidth || stage.clientWidth || 760;
      const h = canvasHost.clientHeight || stage.clientHeight || 455;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      if (state.mode !== 'scan360' && state.activeHotspot < 0 && !userInteracted) {
        camera.position.z = getDepthHomeDistance();
      }
    }
    const ro = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(stage); else window.addEventListener('resize', resize);

    // Subtle pointer-reactive 3D light tracking
    let ptrNX = 0, ptrNY = 0;
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      ptrNX = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      ptrNY = -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
    });

    let rafId = 0;
    const t0 = performance.now();
    function loop() {
      rafId = requestAnimationFrame(loop);
      if (!state.visible || document.hidden) return;
      const now = performance.now();
      const sec = (now - t0) * 0.001;

      // Move cursor 3D light smoothly in front of scene for real 3D surface sheen
      cursorLight.position.x += (ptrNX * 2.1 - cursorLight.position.x) * 0.08;
      cursorLight.position.y += (ptrNY * 1.2 - cursorLight.position.y) * 0.08;

      // Animate floating 3D depth particles
      if (particles.visible) {
        const arr = pGeo.attributes.position.array;
        for (let k = 0; k < pCount; k++) {
          arr[k * 3] = pBase[k * 3] + Math.sin(sec * 0.45 + k) * 0.08;
          arr[k * 3 + 1] = pBase[k * 3 + 1] + Math.cos(sec * 0.38 + k * 1.3) * 0.06;
        }
        pGeo.attributes.position.needsUpdate = true;
      }

      // Smooth 3D camera flight animation
      if (camFly) {
        const u = clamp((now - camFly.startTime) / camFly.duration, 0, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        camera.position.lerpVectors(camFly.startPos, camFly.endPos, ease);
        if (controls) controls.target.lerpVectors(camFly.startLook, camFly.endLook, ease);
        if (u >= 1) camFly = null;
      } else if (!reducedMotion && state.mode !== 'scan360' && state.activeHotspot < 0) {
        // Gentle living 3D idle orbit sway so depth parallax is immediately unmistakable!
        if (userInteracted && idleResumeAt && now > idleResumeAt) {
          userInteracted = false;
        }
        if (!userInteracted && controls) {
          const homeD = getDepthHomeDistance();
          const yaw = Math.sin(sec * 0.55) * 0.21;
          const pitch = Math.sin(sec * 0.36) * 0.075;
          const tx = Math.sin(yaw) * homeD;
          const ty = Math.sin(pitch) * homeD;
          const tz = Math.cos(yaw) * Math.cos(pitch) * homeD;
          camera.position.x += (tx - camera.position.x) * 0.04;
          camera.position.y += (ty - camera.position.y) * 0.04;
          camera.position.z += (tz - camera.position.z) * 0.04;
          controls.target.x += (0 - controls.target.x) * 0.05;
          controls.target.y += (0 - controls.target.y) * 0.05;
          controls.target.z += (0.08 - controls.target.z) * 0.05;
        }
      }

      if (activeScanAnimators && activeScanAnimators.length) {
        for (let a = 0; a < activeScanAnimators.length; a++) {
          activeScanAnimators[a](sec);
        }
      }
      if (controls) controls.update();
      renderer.render(scene, camera);
      updateProjectedHotspots();
      state.frames++;
    }

    // ==================== UI EVENTS ====================
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pr-tab]');
      if (b) show(Number(b.dataset.prTab));
    });
    tabs.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = (state.active + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length;
      show(n);
      const nextBtn = tabs.querySelector(`[data-pr-tab="${n}"]`);
      if (nextBtn) nextBtn.focus();
    });
    bgSwitcher.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pr-bg]');
      if (!b) return;
      state.bgPreset = b.dataset.prBg;
      bgSwitcher.querySelectorAll('[data-pr-bg]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      applyLighting();
    });
    zoomBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pr-zoom]');
      if (!btn) return;
      const cmd = btn.dataset.prZoom;
      if (cmd === 'reset') { resetView(false); return; }
      if (!controls) return;
      userInteracted = true;
      cancelCameraFly();
      const mult = cmd === 'in' ? 0.82 : 1.22;
      const offset = camera.position.clone().sub(controls.target).multiplyScalar(mult);
      offset.setLength(clamp(offset.length(), controls.minDistance, controls.maxDistance));
      camera.position.copy(controls.target).add(offset);
      controls.update();
    });

    const cleanupListeners = [
      () => document.removeEventListener('amk:theme', applyLighting),
    ];
    if (!ro) cleanupListeners.push(() => window.removeEventListener('resize', resize));
    document.addEventListener('amk:theme', applyLighting);

    let io = null;
    function dispose() {
      cancelAnimationFrame(rafId);
      if (io && typeof io.disconnect === 'function') io.disconnect();
      if (typeof window.disposeThreeScene === 'function') {
        window.disposeThreeScene({
          rafId,
          resizeObserver: ro,
          scene,
          renderer,
          controls,
          cleanupListeners,
        });
      } else {
        cleanupListeners.forEach((fn) => { try { fn(); } catch (e) {} });
        if (ro) ro.disconnect();
        try { if (controls) controls.dispose(); } catch (e) {}
        try { renderer.dispose(); } catch (e) {}
      }
    }
    const onPageHide = () => dispose();
    window.addEventListener('pagehide', onPageHide);
    cleanupListeners.push(() => window.removeEventListener('pagehide', onPageHide));

    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { state.visible = en.isIntersecting; });
      }, { rootMargin: '200px' });
      io.observe(container);
    }

    resize();
    show(0);
    loop();

    state.show = show;
    state.setMode = setMode;
    state.focusHotspot = focusHotspot;
    state.orbitTo = (yawRad, pitchRad) => {
      userInteracted = true;
      cancelCameraFly();
      const d = getDepthHomeDistance();
      camera.position.set(
        Math.sin(yawRad) * d,
        Math.sin(pitchRad) * d,
        Math.cos(yawRad) * Math.cos(pitchRad) * d
      );
      if (controls) { controls.target.set(0, 0, 0.08); controls.update(); }
    };
    state.dispose = dispose;
    return state;
  }

  return { mount };
})();
