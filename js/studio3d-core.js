/**
 * AMK SkillHub × NyVor · 3D Studio Core WebGL Engine (Three.js r128)
 * Manages WebGLRenderer, studio lighting presets, OrbitControls, raycasting,
 * smooth Exploded View / individual part disassembly, X-Ray mode, and profession routing.
 */
window.AMKStudio3D = (function () {
  'use strict';

  const LIGHT_PRESETS = [
    { id: 'studio', label: 'Студия', bg: 0x080d18, hemiSky: 0xe2e8f0, hemiGnd: 0x0f172a, hemiI: 0.72, keyC: 0xfff8f0, keyI: 1.45, rimC: 0x38bdf8, rimI: 0.85, fillC: 0xcbd5e1, fillI: 0.55 },
    { id: 'garage', label: 'Мастерская', bg: 0x0f131b, hemiSky: 0xfde68a, hemiGnd: 0x111827, hemiI: 0.58, keyC: 0xffedd5, keyI: 1.60, rimC: 0xf97316, rimI: 0.75, fillC: 0x94a3b8, fillI: 0.45 },
    { id: 'cyber', label: 'Кибер-лаб', bg: 0x040712, hemiSky: 0x7dd3fc, hemiGnd: 0x090518, hemiI: 0.52, keyC: 0x38bdf8, keyI: 1.35, rimC: 0xc084fc, rimI: 1.15, fillC: 0x818cf8, fillI: 0.45 },
    { id: 'daylight', label: 'Дневной', bg: 0x1e293b, hemiSky: 0xffffff, hemiGnd: 0x334155, hemiI: 0.95, keyC: 0xffffff, keyI: 1.55, rimC: 0x93c5fd, rimI: 0.65, fillC: 0xf1f5f9, fillI: 0.68 }
  ];

  const modules = {};
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let rootGroup = null;
  let floorGroup = null;
  let lights = {};
  let lightIdx = 0;
  let raycaster = null;
  let pointer = null;
  let rafId = 0;
  let clock = null;
  // Адаптивное качество: при просадке кадров снижаем разрешение рендера
  const quality = { ratio: 1, max: 1, min: 0.8, acc: 0, frames: 0, timer: 0, frame: 0 };
  let viewportVisible = true;
  let activeKey = null;
  let activeModule = null;
  let activeParts = []; // { id, name, category, spec, desc, group, basePos, explodeVec, detached, isShell, onToggle }
  let selectedPartId = null;
  let hoveredPartId = null;
  let explodeFactor = 0;
  let xrayEnabled = false;
  let autoRotate = false;
  let pointerDownPos = { x: 0, y: 0 };
  let animCallbacks = [];
  let cameraGoal = null;
  let gltfLoader = null;
  let glbCache = {};

  let pendingKey = null; // студия из URL, модуль которой ещё не зарегистрирован

  function registerModule(key, mod) {
    modules[key] = mod;
    if (pendingKey === key) {
      pendingKey = null;
      loadProfession(key);
    }
  }

  function loadGLB(url) {
    const T = window.THREE;
    if (!T || !T.GLTFLoader) return Promise.reject(new Error('GLTFLoader missing'));
    if (!gltfLoader) {
      gltfLoader = new T.GLTFLoader();
      if (T.DRACOLoader) {
        const draco = new T.DRACOLoader();
        draco.setDecoderPath('js/vendor/draco/');
        gltfLoader.setDRACOLoader(draco);
      }
    }
    if (glbCache[url]) {
      return Promise.resolve(glbCache[url].clone(true));
    }
    return new Promise((resolve, reject) => {
      gltfLoader.load(url, (gltf) => {
        glbCache[url] = gltf.scene;
        resolve(gltf.scene.clone(true));
      }, undefined, reject);
    });
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Procedural PBR helper textures
  function createMetalTexture(baseHex, streakHex) {
    const T = window.THREE;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex || '#94a3b8';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle = y % 6 === 0 ? (streakHex || 'rgba(255,255,255,0.08)') : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, y, 256, 1);
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return tex;
  }

  function createFloorTexture() {
    const T = window.THREE;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0d1320';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(8, 8);
    return tex;
  }

  function initEngine() {
    const T = window.THREE;
    const wrap = document.getElementById('s3d-viewport');
    if (!wrap || !T) return false;

    scene = new T.Scene();
    scene.background = new T.Color(LIGHT_PRESETS[0].bg);
    scene.fog = new T.FogExp2(LIGHT_PRESETS[0].bg, 0.032);

    const w = wrap.clientWidth || 800;
    const h = wrap.clientHeight || 600;
    camera = new T.PerspectiveCamera(42, w / h, 0.05, 120);
    camera.position.set(4.5, 2.7, 5.2);

    renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    quality.max = Math.min(window.devicePixelRatio || 1, 1.5);
    quality.ratio = quality.max;
    renderer.setPixelRatio(quality.ratio);
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    // Обычный PCF заметно дешевле мягкого на встроенной графике; карта теней
    // пересчитывается не каждый кадр (см. animate)
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    if (T.ACESFilmicToneMapping) {
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
    }
    wrap.appendChild(renderer.domElement);

    controls = new T.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 1.0;
    controls.maxDistance = 16;

    // Studio lights
    lights.hemi = new T.HemisphereLight(LIGHT_PRESETS[0].hemiSky, LIGHT_PRESETS[0].hemiGnd, LIGHT_PRESETS[0].hemiI);
    scene.add(lights.hemi);

    lights.key = new T.DirectionalLight(LIGHT_PRESETS[0].keyC, LIGHT_PRESETS[0].keyI);
    lights.key.position.set(6, 9, 6);
    lights.key.castShadow = true;
    lights.key.shadow.mapSize.width = 1024;
    lights.key.shadow.mapSize.height = 1024;
    lights.key.shadow.camera.near = 1;
    lights.key.shadow.camera.far = 28;
    const d = 6;
    lights.key.shadow.camera.left = -d;
    lights.key.shadow.camera.right = d;
    lights.key.shadow.camera.top = d;
    lights.key.shadow.camera.bottom = -d;
    scene.add(lights.key);

    lights.rim = new T.DirectionalLight(LIGHT_PRESETS[0].rimC, LIGHT_PRESETS[0].rimI);
    lights.rim.position.set(-6, 5, -5);
    scene.add(lights.rim);

    lights.fill = new T.DirectionalLight(LIGHT_PRESETS[0].fillC, LIGHT_PRESETS[0].fillI);
    lights.fill.position.set(-4, 3, 6);
    scene.add(lights.fill);

    // Real Studio HDRI Environment Reflections (local, zero-CDN)
    if (T.RGBELoader && T.PMREMGenerator) {
      try {
        const pmrem = new T.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        new T.RGBELoader().setDataType(T.UnsignedByteType).load('assets/hdri/studio_small_09_1k.hdr', (hdrTex) => {
          const envRT = pmrem.fromEquirectangular(hdrTex);
          scene.environment = envRT.texture;
          hdrTex.dispose();
          pmrem.dispose();
        }, undefined, () => {});
      } catch (e) {}
    }

    // Studio floor
    floorGroup = new T.Group();
    const floorGeo = new T.CircleGeometry(14, 64);
    const floorMat = new T.MeshStandardMaterial({
      map: createFloorTexture(),
      roughness: 0.72,
      metalness: 0.18
    });
    const floorMesh = new T.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    floorGroup.add(floorMesh);

    const ringGeo = new T.RingGeometry(3.3, 3.36, 64);
    const ringMat = new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, side: T.DoubleSide });
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    floorGroup.add(ring);
    scene.add(floorGroup);

    rootGroup = new T.Group();
    scene.add(rootGroup);

    raycaster = new T.Raycaster();
    pointer = new T.Vector2();
    clock = new T.Clock();

    bindViewportEvents(wrap);
    window.addEventListener('resize', onResize);
    // Не рисуем, пока студия вне экрана
    if (window.IntersectionObserver) {
      new IntersectionObserver((es) => { viewportVisible = es[0].isIntersecting; }).observe(wrap);
    }
    animate();
    return true;
  }

  function applyLightPreset(idx) {
    lightIdx = idx % LIGHT_PRESETS.length;
    const p = LIGHT_PRESETS[lightIdx];
    scene.background.setHex(p.bg);
    if (scene.fog) scene.fog.color.setHex(p.bg);
    lights.hemi.color.setHex(p.hemiSky);
    lights.hemi.groundColor.setHex(p.hemiGnd);
    lights.hemi.intensity = p.hemiI;
    lights.key.color.setHex(p.keyC);
    lights.key.intensity = p.keyI;
    lights.rim.color.setHex(p.rimC);
    lights.rim.intensity = p.rimI;
    lights.fill.color.setHex(p.fillC);
    lights.fill.intensity = p.fillI;
    const btn = document.getElementById('s3d-btn-light');
    if (btn) btn.textContent = 'Свет: ' + p.label;
  }

  function onResize() {
    const wrap = document.getElementById('s3d-viewport');
    if (!wrap || !renderer || !camera) return;
    const w = wrap.clientWidth || 800;
    const h = wrap.clientHeight || 600;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function findPartFromObject(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData.partId) {
        return activeParts.find(p => p.id === cur.userData.partId) || null;
      }
      cur = cur.parent;
    }
    return null;
  }

  function bindViewportEvents(wrap) {
    const dom = renderer.domElement;
    const tooltip = document.getElementById('s3d-hover-label');

    dom.addEventListener('pointerdown', (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    // Подсветка под курсором: луч пускаем, когда мышь остановилась, и не во время вращения
    let hoverTimer = 0;
    let lastMove = null;
    dom.addEventListener('pointermove', (e) => {
      if (!activeParts.length) return;
      if (e.buttons) {
        if (tooltip) tooltip.style.display = 'none';
        return;
      }
      lastMove = { clientX: e.clientX, clientY: e.clientY };
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => hoverPick(lastMove), 70);
    });
    function hoverPick(e) {
      if (!e || !activeParts.length) return;
      const rect = dom.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rootGroup.children, true);
      let part = null;
      for (let i = 0; i < hits.length; i++) {
        if (!hits[i].object.visible) continue;
        const p = findPartFromObject(hits[i].object);
        if (p) { part = p; break; }
      }
      const nextHov = part ? part.id : null;
      if (nextHov !== hoveredPartId) {
        hoveredPartId = nextHov;
        refreshHighlights();
      }
      if (part) {
        dom.style.cursor = 'pointer';
        if (tooltip) {
          tooltip.textContent = part.name + (part.detached ? ' (снято)' : '');
          tooltip.style.left = (e.clientX - rect.left) + 'px';
          tooltip.style.top = (e.clientY - rect.top) + 'px';
          tooltip.style.display = 'block';
        }
      } else {
        dom.style.cursor = 'grab';
        if (tooltip) tooltip.style.display = 'none';
      }
    }

    dom.addEventListener('pointerleave', () => {
      clearTimeout(hoverTimer);
      if (hoveredPartId !== null) {
        hoveredPartId = null;
        refreshHighlights();
      }
      if (tooltip) tooltip.style.display = 'none';
    });

    dom.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6 || !activeParts.length) return;
      const rect = dom.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rootGroup.children, true);
      for (let i = 0; i < hits.length; i++) {
        if (!hits[i].object.visible) continue;
        const p = findPartFromObject(hits[i].object);
        if (p) {
          selectPart(p.id, false);
          if (window.AMKTheme && window.AMKTheme.playSfx) window.AMKTheme.playSfx('click');
          break;
        }
      }
    });

    dom.addEventListener('dblclick', (e) => {
      if (!activeParts.length) return;
      const rect = dom.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rootGroup.children, true);
      for (let i = 0; i < hits.length; i++) {
        const p = findPartFromObject(hits[i].object);
        if (p) {
          toggleDetachPart(p.id);
          break;
        }
      }
    });
  }

  function clearScene() {
    animCallbacks = [];
    activeParts = [];
    selectedPartId = null;
    hoveredPartId = null;
    cameraGoal = null;
    if (activeModule && typeof activeModule.dispose === 'function') {
      try { activeModule.dispose(); } catch (e) {}
    }
    while (rootGroup.children.length > 0) {
      const child = rootGroup.children[0];
      rootGroup.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material.dispose();
        }
      });
    }
  }

  function registerPart(partDef) {
    // partDef: { id, name, category, spec, desc, group, explodeVec: [x,y,z], isShell }
    const g = partDef.group;
    g.userData.partId = partDef.id;
    g.traverse((obj) => {
      obj.userData.partId = partDef.id;
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = false;
        if (obj.material && !obj.userData._origMatState) {
          obj.userData._origMatState = {
            transparent: !!obj.material.transparent,
            opacity: obj.material.opacity !== undefined ? obj.material.opacity : 1,
            emissiveHex: obj.material.emissive ? obj.material.emissive.getHex() : 0x000000,
            emissiveIntensity: obj.material.emissiveIntensity !== undefined ? obj.material.emissiveIntensity : 0
          };
        }
      }
    });
    const entry = {
      id: partDef.id,
      name: partDef.name,
      category: partDef.category || 'Узел',
      spec: partDef.spec || '',
      desc: partDef.desc || '',
      group: g,
      basePos: g.position.clone(),
      explodeVec: new window.THREE.Vector3(
        (partDef.explodeVec && partDef.explodeVec[0]) || 0,
        (partDef.explodeVec && partDef.explodeVec[1]) || 0.6,
        (partDef.explodeVec && partDef.explodeVec[2]) || 0
      ),
      detached: false,
      isShell: !!partDef.isShell
    };
    // Деталь «садится» на место: стартует чуть выше, существующий цикл плавно доводит её до basePos
    if (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      g.position.y += 0.22;
    }
    activeParts.push(entry);
    updatePartsCounter();
    return entry;
  }

  function updatePartsCounter() {
    const el = document.getElementById('s3d-parts-counter');
    if (!el) return;
    const total = activeParts.length;
    const detached = activeParts.filter(p => p.detached).length;
    el.textContent = detached > 0 ? `Узлов: ${total} · Снято: ${detached}` : `Узлов: ${total}`;
  }

  function setExplode(val) {
    explodeFactor = Math.max(0, Math.min(1, Number(val) || 0));
    const rng = document.getElementById('s3d-explode-range');
    const lbl = document.getElementById('s3d-explode-val');
    if (rng) rng.value = Math.round(explodeFactor * 100);
    if (lbl) lbl.textContent = Math.round(explodeFactor * 100) + '%';
  }

  function setXRay(enabled) {
    xrayEnabled = !!enabled;
    const btn = document.getElementById('s3d-btn-xray');
    if (btn) {
      btn.setAttribute('aria-pressed', String(xrayEnabled));
      btn.classList.toggle('is-active', xrayEnabled);
    }
    activeParts.forEach((p) => {
      if (!p.isShell) return;
      p.group.traverse((obj) => {
        if (!obj.isMesh || !obj.material || !obj.userData._origMatState) return;
        const st = obj.userData._origMatState;
        if (xrayEnabled) {
          obj.material.transparent = true;
          obj.material.opacity = Math.min(st.opacity, 0.22);
          obj.material.depthWrite = false;
        } else {
          obj.material.transparent = st.transparent;
          obj.material.opacity = st.opacity;
          obj.material.depthWrite = true;
        }
        obj.material.needsUpdate = true;
      });
    });
  }

  function toggleDetachPart(partId, forceState) {
    const p = activeParts.find(x => x.id === partId);
    if (!p) return;
    p.detached = forceState !== undefined ? !!forceState : !p.detached;
    updatePartsCounter();
    if (window.AMKTheme && window.AMKTheme.playSfx) {
      window.AMKTheme.playSfx(p.detached ? 'step' : 'success');
    }
    if (activeModule && typeof activeModule.onPartsChanged === 'function') {
      activeModule.onPartsChanged(activeParts, selectedPartId);
    }
  }

  function refreshHighlights() {
    for (let i = 0; i < activeParts.length; i++) {
      const p = activeParts[i];
      const isSel = p.id === selectedPartId;
      const isHov = p.id === hoveredPartId;
      p.group.traverse((obj) => {
        if (!obj.isMesh || !obj.material || !obj.material.emissive || !obj.userData._origMatState) return;
        const st = obj.userData._origMatState;
        if (isSel) {
          obj.material.emissive.setHex(0x0284c7);
          obj.material.emissiveIntensity = 0.28;
        } else if (isHov) {
          obj.material.emissive.setHex(0x38bdf8);
          obj.material.emissiveIntensity = 0.18;
        } else {
          obj.material.emissive.setHex(st.emissiveHex);
          obj.material.emissiveIntensity = st.emissiveIntensity;
        }
      });
    }
  }

  function selectPart(partId, focusCam) {
    selectedPartId = partId;
    refreshHighlights();
    const p = activeParts.find(x => x.id === partId);
    if (p && focusCam) {
      const box = new window.THREE.Box3().setFromObject(p.group);
      const center = box.getCenter(new window.THREE.Vector3());
      cameraGoal = {
        target: center.clone(),
        pos: center.clone().add(new window.THREE.Vector3(2.2, 1.4, 2.5))
      };
    }
    if (activeModule && typeof activeModule.onSelectPart === 'function') {
      activeModule.onSelectPart(p || null);
    }
  }

  function setCameraView(posArr, targetArr) {
    cameraGoal = null;
    camera.position.set(posArr[0], posArr[1], posArr[2]);
    controls.target.set(targetArr[0], targetArr[1], targetArr[2]);
    controls.update();
  }

  function setBadge(text) {
    const el = document.getElementById('s3d-scene-badge');
    if (el) el.textContent = text;
  }

  function setPanelHeader(title, sub) {
    const t = document.getElementById('s3d-panel-title');
    const s = document.getElementById('s3d-panel-sub');
    if (t) t.textContent = title;
    if (s) s.textContent = sub;
  }

  function getPanelBody() {
    return document.getElementById('s3d-panel-body');
  }

  function addAnimCallback(fn) {
    animCallbacks.push(fn);
  }

  function loadProfession(key) {
    const mod = modules[key];
    if (!mod) return;
    activeKey = key;
    clearScene();
    setExplode(0);
    setXRay(false);

    document.querySelectorAll('.s3d-prof-tab').forEach((btn) => {
      const isAct = btn.getAttribute('data-studio') === key;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });

    activeModule = mod;
    mod.mount(api);
    updatePartsCounter();

    // Update URL query cleanly without reload
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('studio', key);
      window.history.replaceState({}, '', url.toString());
    } catch (e) {}
  }

  function animate() {
    rafId = requestAnimationFrame(animate);
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = clock.getElapsedTime();
    if (!viewportVisible || document.hidden) return;
    adaptQuality(rawDt);

    // Smoothly interpolate each part position (Exploded View + Individual Detach)
    for (let i = 0; i < activeParts.length; i++) {
      const p = activeParts[i];
      const factor = p.detached ? Math.max(1.15, explodeFactor * 1.25) : explodeFactor;
      const tx = p.basePos.x + p.explodeVec.x * factor;
      const ty = p.basePos.y + p.explodeVec.y * factor;
      const tz = p.basePos.z + p.explodeVec.z * factor;
      p.group.position.x += (tx - p.group.position.x) * Math.min(1, dt * 9);
      p.group.position.y += (ty - p.group.position.y) * Math.min(1, dt * 9);
      p.group.position.z += (tz - p.group.position.z) * Math.min(1, dt * 9);
    }

    if (cameraGoal) {
      camera.position.lerp(cameraGoal.pos, Math.min(1, dt * 5));
      controls.target.lerp(cameraGoal.target, Math.min(1, dt * 5));
      if (camera.position.distanceTo(cameraGoal.pos) < 0.05) cameraGoal = null;
    }

    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.2;
    controls.update();

    for (let j = 0; j < animCallbacks.length; j++) {
      animCallbacks[j](dt, elapsed);
    }

    // Тени двигаются медленно — пересчитываем их через кадр, а при разборке/вращении камеры чаще не нужно
    quality.frame++;
    if (quality.frame % 3 === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }

  function adaptQuality(rawDt) {
    if (rawDt > 0.25) return; // вкладка была неактивна
    quality.acc += rawDt;
    quality.frames++;
    quality.timer += rawDt;
    if (quality.timer < 1.5) return;
    const avg = quality.acc / quality.frames;
    quality.acc = 0;
    quality.frames = 0;
    quality.timer = 0;
    let next = quality.ratio;
    if (avg > 1 / 40 && quality.ratio > quality.min) next = Math.max(quality.min, quality.ratio - 0.15);
    else if (avg < 1 / 57 && quality.ratio < quality.max) next = Math.min(quality.max, quality.ratio + 0.1);
    if (Math.abs(next - quality.ratio) > 0.01) {
      quality.ratio = next;
      renderer.setPixelRatio(next);
      onResize();
    }
  }

  function renderDefaultInspector(panelBody, opts) {
    const selected = activeParts.find(p => p.id === selectedPartId) || activeParts[0] || null;
    const headerHtml = opts && opts.topHtml ? opts.topHtml : '';
    const cardHtml = selected ? `
      <div class="s3d-part-card">
        <span class="s3d-part-tag">${escapeHtml(selected.category)}</span>
        <h3 class="s3d-part-title">${escapeHtml(selected.name)}</h3>
        ${selected.spec ? `<div class="s3d-part-spec">${escapeHtml(selected.spec)}</div>` : ''}
        <p class="s3d-part-desc">${escapeHtml(selected.desc)}</p>
        <div class="s3d-part-actions">
          <button type="button" class="s3d-btn ${selected.detached ? 'success' : 'danger'}" data-action-detach="${escapeHtml(selected.id)}">
            ${selected.detached ? 'Установить на место' : 'Снять деталь'}
          </button>
          <button type="button" class="s3d-btn" data-action-focus="${escapeHtml(selected.id)}">Фокус камеры</button>
        </div>
      </div>
    ` : '';

    const listHtml = `
      <div class="s3d-sec-label">
        <span>Узлы и детали</span>
        <span class="s3d-count-pill">${activeParts.length} шт.</span>
      </div>
      <div class="s3d-parts-list">
        ${activeParts.map(p => `
          <div class="s3d-part-row ${p.id === (selected && selected.id) ? 'is-selected' : ''} ${p.detached ? 'is-detached' : ''}" data-row-part="${escapeHtml(p.id)}">
            <span class="s3d-part-dot" aria-hidden="true"></span>
            <div class="s3d-part-row-info">
              <div class="s3d-part-row-name">${escapeHtml(p.name)}</div>
              <div class="s3d-part-row-cat">${escapeHtml(p.category)}</div>
            </div>
            <button type="button" class="s3d-part-toggle ${p.detached ? 'is-detached' : ''}" data-toggle-part="${escapeHtml(p.id)}">
              ${p.detached ? 'Вернуть' : 'Снять'}
            </button>
          </div>
        `).join('')}
      </div>
    `;

    panelBody.innerHTML = headerHtml + cardHtml + listHtml;

    panelBody.querySelectorAll('[data-action-detach]').forEach(btn => {
      btn.addEventListener('click', () => toggleDetachPart(btn.getAttribute('data-action-detach')));
    });
    panelBody.querySelectorAll('[data-action-focus]').forEach(btn => {
      btn.addEventListener('click', () => selectPart(btn.getAttribute('data-action-focus'), true));
    });
    panelBody.querySelectorAll('[data-row-part]').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target && e.target.closest('[data-toggle-part]')) return;
        selectPart(row.getAttribute('data-row-part'), true);
      });
    });
    panelBody.querySelectorAll('[data-toggle-part]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleDetachPart(btn.getAttribute('data-toggle-part'));
      });
    });
  }

  function bindGlobalControls() {
    document.querySelectorAll('.s3d-prof-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        loadProfession(btn.getAttribute('data-studio'));
      });
    });

    const expRange = document.getElementById('s3d-explode-range');
    if (expRange) {
      expRange.addEventListener('input', () => setExplode(Number(expRange.value) / 100));
    }

    const btnDis = document.getElementById('s3d-btn-disassemble');
    if (btnDis) {
      btnDis.addEventListener('click', () => {
        if (activeModule && typeof activeModule.onDisassembleAll === 'function') {
          activeModule.onDisassembleAll();
        } else {
          setExplode(1);
          activeParts.forEach(p => { p.detached = true; });
          updatePartsCounter();
          if (activeModule && typeof activeModule.onPartsChanged === 'function') {
            activeModule.onPartsChanged(activeParts, selectedPartId);
          }
        }
      });
    }

    const btnAsm = document.getElementById('s3d-btn-assemble');
    if (btnAsm) {
      btnAsm.addEventListener('click', () => {
        if (activeModule && typeof activeModule.onAssembleAll === 'function') {
          activeModule.onAssembleAll();
        } else {
          setExplode(0);
          activeParts.forEach(p => { p.detached = false; });
          updatePartsCounter();
          if (activeModule && typeof activeModule.onPartsChanged === 'function') {
            activeModule.onPartsChanged(activeParts, selectedPartId);
          }
        }
      });
    }

    const btnXray = document.getElementById('s3d-btn-xray');
    if (btnXray) {
      btnXray.addEventListener('click', () => setXRay(!xrayEnabled));
    }

    const btnRot = document.getElementById('s3d-btn-rotate');
    if (btnRot) {
      btnRot.addEventListener('click', () => {
        autoRotate = !autoRotate;
        btnRot.setAttribute('aria-pressed', String(autoRotate));
        btnRot.classList.toggle('is-active', autoRotate);
      });
    }

    const btnLight = document.getElementById('s3d-btn-light');
    if (btnLight) {
      btnLight.addEventListener('click', () => applyLightPreset(lightIdx + 1));
    }

    const btnReset = document.getElementById('s3d-btn-reset');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        if (activeModule && typeof activeModule.resetCamera === 'function') {
          activeModule.resetCamera();
        } else {
          setCameraView([4.5, 2.7, 5.2], [0, 0.8, 0]);
        }
      });
    }
  }

  function boot() {
    if (!initEngine()) return;
    bindGlobalControls();
    const params = new URLSearchParams(window.location.search);
    const req = (params.get('studio') || params.get('specialty') || 'automechanic').toLowerCase();
    const known = Array.from(document.querySelectorAll('.s3d-prof-tab')).map(b => b.getAttribute('data-studio'));
    const initial = known.includes(req) || modules[req] ? req : 'automechanic';
    if (modules[initial]) loadProfession(initial);
    else pendingKey = initial; // загрузится, как только модуль зарегистрируется
  }

  // defer-скрипты модулей выполняются до DOMContentLoaded, поэтому
  // ждём это событие всегда, кроме случая уже полностью загруженной страницы.
  if (document.readyState === 'complete') {
    setTimeout(boot, 0);
  } else {
    document.addEventListener('DOMContentLoaded', boot);
  }

  const api = {
    registerModule,
    get THREE() { return window.THREE; },
    get scene() { return scene; },
    get root() { return rootGroup; },
    get renderer() { return renderer; },
    get camera() { return camera; },
    get parts() { return activeParts; },
    get selectedPartId() { return selectedPartId; },
    registerPart,
    selectPart,
    toggleDetachPart,
    setExplode,
    setXRay,
    setCameraView,
    setBadge,
    setPanelHeader,
    getPanelBody,
    addAnimCallback,
    createMetalTexture,
    loadGLB,
    renderDefaultInspector,
    escapeHtml,
    loadProfession
  };

  return api;
})();
