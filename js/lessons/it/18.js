/*
 * IT · Урок 18. Three.js: камера, свет, материал
 * Картинку рисует настоящий Three.js с теми числами, которые выставил ученик.
 */
(function () {
  const W = 640; const H = 360;
  let rig = null;
  let loading = null;

  const loadThree = () => window.THREE ? Promise.resolve() : (loading = loading || new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'js/vendor/three.min.js?v=1';
    s.onload = ok;
    s.onerror = () => { loading = null; no(new Error('Не загрузился Three.js')); };
    document.head.append(s);
  }));

  async function shoot(v, V) {
    try {
      await loadThree();
      const T = window.THREE;
      if (!rig) rig = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      rig.setPixelRatio(1);
      rig.setSize(W, H, false);
      rig.outputEncoding = T.sRGBEncoding;
      const scene = new T.Scene();
      scene.background = new T.Color('#33415f').convertSRGBToLinear();
      const cam = new T.PerspectiveCamera(v.fov, v.asp === 'ok' ? W / H : 1, 0.1, v.far);
      cam.position.set(0, 0, v.z);
      const color = new T.Color(V.color).convertSRGBToLinear();
      const mat = v.mat === 'basic' ? new T.MeshBasicMaterial({ color }) : new T.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.1 });
      const geo = V.shape === 'sphere' ? new T.SphereGeometry(V.h / 2, 48, 32) : V.shape === 'box' ? new T.BoxGeometry(V.h, V.h, V.h) : new T.CylinderGeometry(V.h / 3, V.h / 3, V.h, 48);
      const m = new T.Mesh(geo, mat);
      m.rotation.set(V.shape === 'box' ? 0 : 0.0, 0.5, 0);
      const sun = new T.DirectionalLight(0xffffff, v.sun);
      sun.position.set(3, 4, 5);
      scene.add(m, sun, new T.AmbientLight(0xffffff, v.amb));
      rig.render(scene, cam);
      const url = rig.domElement.toDataURL('image/jpeg', 0.9);
      geo.dispose(); mat.dispose();
      return url;
    } catch (e) {
      return null;
    }
  }
  const share = (v, V) => V.h / (2 * v.z * Math.tan(v.fov * Math.PI / 360)) * 100;

  AMKLessonV2.define({
    spec: 'it',
    num: 18,
    title: 'Three.js: камера, свет и материал',
    level: 'Продвинутый',
    minutes: 50,
    goal: 'Научиться собирать 3D-сцену на странице: выбирать камеру расчётом, освещать предмет и беречь видеокарту.',
    sources: ['Документация Three.js: PerspectiveCamera, MeshStandardMaterial, Clock', 'MDN: WebGL, requestAnimationFrame, devicePixelRatio', 'WCAG 2.2, критерий 2.2.2: движение можно остановить'],
    blocks: [
      {
        type: 'intro',
        title: 'Чёрный квадрат вместо кроссовка',
        case: { who: 'Заказ №237', where: 'Магазин обуви, просмотр в 3D', text: '«Добавили 3D-модель. На моём компьютере она вытянута, у директора чёрный экран, а на телефоне батарея садится за полчаса».', data: [['aspect камеры', '1'], ['Света в сцене', 'нет'], ['pixelRatio', '3'], ['Вращение', '+0.01 за кадр']] },
        goal: 'Вы соберёте сцену, в которой предмет виден, не искажён и не греет телефон.',
        outcomes: ['называть четыре части сцены;', 'рассчитывать расстояние камеры;', 'понимать, почему предмет чёрный;', 'ограничивать нагрузку на видеокарту.'],
        predict: { q: 'Почему у модели чёрный цвет, хотя материал красный?', options: ['Плохая видеокарта', 'Красный запрещён', 'Модель слишком большая', 'В сцене нет света'] }
      },
      {
        type: 'mission',
        title: 'Витрина в 3D',
        role: 'Разработчик 3D-витрины',
        task: 'Настройте камеру, свет, материал и нагрузку по заданию.',
        deliverable: 'Числа для кода и снимок сцены без искажений.',
        tools: ['Three.js', 'Панель сцены', 'Формула угла обзора'],
        safety: ['Проверяю лицензию 3D-модели.', 'Даю кнопку «Пауза» для вращения.', 'Показываю обычное фото, если WebGL не работает.', 'Не запускаю анимацию на скрытой вкладке.']
      },
      {
        type: 'theory',
        title: 'Съёмочная площадка',
        steps: [
          { h: 'Четыре части', html: '<pre>const scene = new THREE.Scene();\nconst camera = new THREE.PerspectiveCamera(\n  45, width / height, 0.1, 100);\nconst renderer = new THREE.WebGLRenderer();\nconst mesh = new THREE.Mesh(geometry, material);\nscene.add(mesh);</pre><ul><li><b>сцена</b> — площадка;</li><li><b>камера</b> — откуда смотрим;</li><li><b>предмет</b> = форма (geometry) + материал;</li><li><b>renderer</b> — рисует кадр.</li></ul>', check: { q: 'Из чего состоит Mesh?', options: ['Камера и свет', 'Форма и материал', 'HTML и CSS', 'Звук и текст'], correct: 1, why: ['Это отдельные объекты сцены.', 'Геометрия даёт форму, материал — вид.', 'Это про страницу.', 'Их в Mesh нет.'] } },
          { h: 'Камера расчётом', html: '<p><b>fov</b> — угол обзора по вертикали. Видимая высота на расстоянии d:</p><pre>высота = 2 × d × tan(fov ÷ 2)</pre><p>fov 45°, d = 5: 2 × 5 × 0.414 = <b>4.14</b>. Предмет высотой 2 займёт 2 ÷ 4.14 = 48 % кадра.</p><p><b>aspect</b> — ширина ÷ высота окна. Ошиблись — предмет вытянут. При изменении окна обновляют aspect и вызывают <code>updateProjectionMatrix()</code>.</p>', check: { q: 'Камеру отодвинули вдвое дальше. Предмет в кадре станет…', options: ['вдвое ниже', 'вдвое выше', 'таким же', 'невидимым'], correct: 0, why: ['Видимая высота выросла вдвое.', 'Так было бы при приближении.', 'Расстояние меняет размер.', 'Он виден, пока не дальше far.'] } },
          { h: 'Свет и материал', html: '<ul><li><code>MeshBasicMaterial</code> — не замечает света: ровная заливка, объём не виден;</li><li><code>MeshStandardMaterial</code> — отвечает на свет. Без света он <b>чёрный</b>.</li></ul><p>Обычная пара: <code>DirectionalLight</code> (солнце, даёт тени и объём) и слабый <code>AmbientLight</code> (чтобы теневая сторона не провалилась в черноту).</p>', check: { q: 'Шар выглядит плоским кругом. Что вероятнее?', options: ['Мало памяти', 'Камера сломана', 'Материал Basic или только рассеянный свет', 'Шар и есть круг'], correct: 2, why: ['На вид это не влияет.', 'Шар виден.', 'Нет разницы между освещённой и теневой стороной.', 'У шара есть объём.'] } },
          { h: 'Кадры и батарея', html: '<p>Точек на экране = ширина × высота × pixelRatio². При ratio 3 их <b>в 9 раз</b> больше, чем при 1. Обычно хватает:</p><pre>renderer.setPixelRatio(\n  Math.min(devicePixelRatio, 2));</pre><p>Скорость считают по времени, а не по кадрам: <code>rotation.y += 0.6 * delta</code>. Иначе на экране 120 Гц предмет крутится вдвое быстрее, чем на 60 Гц.</p>', check: { q: 'pixelRatio 3 вместо 2. Во сколько раз больше точек?', options: ['1.5', '9', '3', '2.25'], correct: 3, why: ['Забыли, что меняются обе стороны.', 'Это сравнение с 1.', 'Проверьте: 9 ÷ 4.', '3² ÷ 2² = 9 ÷ 4.'] } }
        ],
        mentor: { explain: 'Вы фотограф в студии. Сцена — комната, предмет — товар на столе, камера — фотоаппарат, свет — лампы. Выключили лампы — чёрный снимок. Сел батарейный блок — потому что снимали 120 кадров огромного размера.', exercise: 'Посчитайте: какую высоту видит камера с fov 60° на расстоянии 4? tan 30° = 0.577.' }
      },
      {
        type: 'lab',
        title: 'Лаборатория: настройте сцену',
        caption: 'Кадр рисует настоящий Three.js с вашими числами',
        task: 'Выполните задание. Предмет высотой H стоит в центре, камера смотрит прямо на него.',
        panel: {
          fields: [
            { id: 'fov', t: 'fov — угол обзора', type: 'num', min: 10, max: 120, unit: '°', group: 'PerspectiveCamera' }, { id: 'z', t: 'camera.position.z', type: 'num', min: 0.5, max: 40, step: 0.1, group: 'PerspectiveCamera' },
            { id: 'asp', t: 'aspect', type: 'sel', options: [['one', '1'], ['ok', 'width / height']], group: 'PerspectiveCamera' }, { id: 'far', t: 'far — дальняя граница', type: 'num', min: 1, max: 1000, group: 'PerspectiveCamera' },
            { id: 'mat', t: 'Материал', type: 'sel', options: [['basic', 'MeshBasicMaterial'], ['std', 'MeshStandardMaterial']], group: 'Предмет и свет' }, { id: 'sun', t: 'DirectionalLight', type: 'num', min: 0, max: 5, step: 0.1, group: 'Предмет и свет' }, { id: 'amb', t: 'AmbientLight', type: 'num', min: 0, max: 3, step: 0.1, group: 'Предмет и свет' },
            { id: 'pr', t: 'Предел pixelRatio', type: 'num', min: 1, max: 4, step: 0.5, group: 'Нагрузка' }, { id: 'spin', t: 'Вращение', type: 'sel', options: [['frame', '+= 0.01 за кадр'], ['delta', '+= 0.6 * delta']], group: 'Нагрузка' }
          ],
          start: () => ({ fov: 100, z: 9, asp: 'one', far: 5, mat: 'std', sun: 0, amb: 0, pr: 3, spin: 'frame' }),
          measure: async (v, V) => ({ url: await shoot(v, V), part: share(v, V) }),
          render: (v, V, m) => (m.url ? `<img src="${m.url}" alt="Кадр сцены" style="display:block;width:100%;aspect-ratio:16/9">` : '<p style="padding:32px;font:600 17px/1.5 system-ui;color:#16181d">WebGL в этом браузере не работает, поэтому снимка нет. Числа ниже верны: по ним можно выполнить задание.</p>'),
          readouts: (v, V, m) => [['H предмета', String(V.h)], ['Видимая высота', (2 * v.z * Math.tan(v.fov * Math.PI / 360)).toFixed(2)], ['Предмет занимает', `${m.part.toFixed(0)} % кадра`], ['Точек в кадре 640×360', `${(W * H * v.pr * v.pr / 1e6).toFixed(2)} млн`]],
          checks: [
            { id: 'asp', t: 'Предмет не вытянут', hint: 'aspect должен равняться отношению сторон окна.', ok: (v) => v.asp === 'ok' || 'Окно 16:9, а камера считает его квадратным' },
            { id: 'fov', t: (V) => `Угол обзора ${V.fov}°, как у остальных товаров`, hint: 'Первое поле.', ok: (v, V) => v.fov === V.fov || `Сейчас ${v.fov}°. Широкий угол искажает края` },
            { id: 'z', t: (V) => `Предмет занимает ${V.part[0]}–${V.part[1]} % высоты кадра`, hint: 'd = H ÷ (2 × tan(fov ÷ 2) × доля). Начните с доли 0.6.', ok: (v, V, m) => (m.part >= V.part[0] && m.part <= V.part[1]) || `Сейчас ${m.part.toFixed(0)} %` },
            { id: 'far', t: 'Предмет внутри границы far', hint: 'far должен быть больше, чем расстояние плюс размер предмета.', ok: (v, V) => v.far >= v.z + V.h || 'Предмет дальше границы: камера его не рисует' },
            { id: 'li', t: 'Виден объём: материал отвечает на свет, есть солнце и слабый рассеянный свет', hint: 'Standard, DirectionalLight 1–3, AmbientLight 0.1–0.8.', ok: (v) => (v.mat !== 'std' ? 'Basic не замечает света' : v.sun < 1 || v.sun > 3 ? 'Солнце: нужно от 1 до 3' : v.amb < 0.1 ? 'Теневая сторона чёрная' : v.amb <= 0.8 || 'Рассеянного света слишком много: объём пропадает') },
            { id: 'pr', t: 'Телефон не греется: pixelRatio не больше 2', hint: 'Math.min(devicePixelRatio, 2)', ok: (v) => (v.pr >= 1 && v.pr <= 2) || `При ${v.pr} точек в ${(v.pr * v.pr / 4).toFixed(2)} раза больше, чем при 2` },
            { id: 'sp', t: 'Скорость одинакова на 60 и 120 Гц', hint: 'Умножайте скорость на delta — время с прошлого кадра.', ok: (v) => v.spin === 'delta' || 'На 120 Гц предмет крутится вдвое быстрее' }
          ],
          solution: (V) => ({ fov: V.fov, z: Math.round(V.h / (2 * Math.tan(V.fov * Math.PI / 360) * (V.part[0] + V.part[1]) / 200) * 10) / 10, asp: 'ok', far: 100, mat: 'std', sun: 2, amb: 0.4, pr: 2, spin: 'delta' }),
          variants: [{ shape: 'sphere', h: 2, fov: 45, part: [55, 65], color: '#ff6a2b' }, { shape: 'box', h: 1.5, fov: 35, part: [45, 55], color: '#22c55e' }, { shape: 'cyl', h: 3, fov: 50, part: [60, 72], color: '#38bdf8' }],
          questions: (V) => [
            { kind: 'calc', title: 'Видимая высота', cfg: { q: `fov ${V.fov}°, расстояние 6. Какую высоту видит камера? tan(${V.fov / 2}°) = ${Math.tan(V.fov * Math.PI / 360).toFixed(3)}`, unit: '', answer: 12 * Math.tan(V.fov * Math.PI / 360), tolPct: 2, hint: '2 × d × tan(fov ÷ 2)', solution: `2 × 6 × ${Math.tan(V.fov * Math.PI / 360).toFixed(3)} = ${(12 * Math.tan(V.fov * Math.PI / 360)).toFixed(2)}.` } },
            { kind: 'quiz', title: 'Окно изменили', cfg: { q: 'Телефон повернули, и предмет вытянулся. Чего не хватает?', options: ['camera.aspect и updateProjectionMatrix() в обработчике resize', 'Второй камеры', 'Ещё одной лампы', 'Нового материала'], correct: 0, why: ['Камера должна узнать новые пропорции окна.', 'Хватает одной.', 'Свет форму не меняет.', 'Материал форму не меняет.'] } }
          ],
          after: (V) => `Запись в коде: new THREE.PerspectiveCamera(${V.fov}, width / height, 0.1, 100).`
        },
        mentor: { hints: ['Почему экран пустой? Сравните far и расстояние.', 'Потом свет: материал Standard без него чёрный.', 'Расстояние посчитайте по формуле, а не наугад.'] }
      },
      {
        type: 'workshop3d',
        title: '3D-мастерская: сцена изнутри',
        caption: 'Эта мастерская сама сделана на Three.js',
        lead: 'Вращайте модель и найдите части сцены.',
        scene: {
          title: 'Камера, предмет и свет', zoom: 0.8, flow: true,
          web: {
            nodes: [
              { id: 'web18_cam', name: 'Камера', desc: 'PerspectiveCamera: fov, aspect, near, far', at: [-1.35, 0.95, 0.3], size: [0.5, 0.36, 0.36], c: '#334155', t: 'camera' },
              { id: 'web18_near', name: 'near', desc: 'Ближе этой границы не рисуется', at: [-0.8, 0.95, 0.15], size: [0.26, 0.24, 0.04], shape: 'frame', th: 0.035, c: '#22d3ee' },
              { id: 'web18_mesh', name: 'Предмет (Mesh)', desc: 'Форма + материал', at: [0.15, 0.95, 0], size: [0.55, 0.55, 0.55], c: '#ff6a2b', spin: true },
              { id: 'web18_far', name: 'far', desc: 'Дальше этой границы не рисуется', at: [1.15, 0.95, -0.2], size: [1.0, 1.0, 0.04], shape: 'frame', th: 0.11, c: '#22d3ee', t: 'far' },
              { id: 'web18_sun', name: 'DirectionalLight', desc: 'Солнце: объём и тени', at: [-0.35, 1.78, 0.3], size: [0.26, 0.26, 0.26], shape: 'sphere', c: '#fde047', t: 'свет' }
            ],
            links: [['web18_cam', 'web18_near', '#22d3ee', true], ['web18_near', 'web18_mesh', '#22d3ee', true], ['web18_mesh', 'web18_far', '#22d3ee', false], ['web18_sun', 'web18_mesh', '#fde047', true]]
          },
          steps: [
            { t: 'Камера', d: 'Кадр — это то, что попало в её пирамиду обзора.', hl: ['web18_cam'] },
            { t: 'Границы', d: 'Рисуется только то, что между near и far.', hl: ['web18_near', 'web18_far'] },
            { t: 'Предмет', d: 'Форма и материал. Он вращается по времени, а не по кадрам.', hl: ['web18_mesh'] },
            { t: 'Свет', d: 'Без него Standard-материал чёрный.', hl: ['web18_sun'] }
          ]
        },
        tasks: [
          { t: 'Предмет красный, а в кадре чёрный. Чего не хватает?', part: 'web18_sun', explain: 'Standard-материал виден только при свете.', why: 'Цвет предмета верный.', options: [{ id: 'web18_near', name: 'near' }, { id: 'web18_sun', name: 'DirectionalLight' }, { id: 'web18_cam', name: 'Камера' }] },
          { t: 'Предмет исчез, когда его отодвинули. Какая граница виновата?', part: 'web18_far', explain: 'Он оказался дальше far.', why: 'Он стал дальше от камеры, а не ближе.', options: [{ id: 'web18_near', name: 'near' }, { id: 'web18_sun', name: 'DirectionalLight' }, { id: 'web18_far', name: 'far' }] },
          { t: 'Чему сообщают новые пропорции окна?', part: 'web18_cam', explain: 'camera.aspect и updateProjectionMatrix().', why: 'Кто решает, что попадёт в кадр?', options: [{ id: 'web18_cam', name: 'Камера' }, { id: 'web18_mesh', name: 'Предмет' }, { id: 'web18_far', name: 'far' }] }
        ]
      },
      {
        type: 'challenge',
        title: 'Испытание: пустой экран',
        brief: 'Сцена не видна. Проверьте по порядку.',
        kind: 'diagnosis',
        cfg: {
          brief: 'Вместо кроссовка тёмный прямоугольник. В консоли ошибок нет.',
          budget: 15,
          tests: [
            { id: 'bas', t: 'Поставить временно MeshBasicMaterial', min: 2, result: 'Кроссовок появился, плоский', useful: true, required: true },
            { id: 'cam', t: 'Проверить положение камеры и far', min: 2, result: 'z = 5, far = 100, предмет в центре', useful: true },
            { id: 'lst', t: 'Вывести scene.children', min: 1, result: 'Один Mesh, источников света нет', useful: true, required: true },
            { id: 'mdl', t: 'Скачать другую модель', min: 20, result: 'Она тоже чёрная', useful: false },
            { id: 'drv', t: 'Переустановить драйвер', min: 30, result: 'Без изменений', useful: false }
          ],
          answers: [
            { t: 'Камера внутри предмета', ok: false, explain: 'Она стоит на расстоянии 5.' },
            { t: 'В сцене нет света', ok: true, explain: 'С Basic предмет виден, в списке нет источников света.' },
            { t: 'Файл модели повреждён', ok: false, explain: 'С Basic он показан целиком.' },
            { t: 'Браузер не умеет WebGL', ok: false, explain: 'Тогда не нарисовался бы и Basic.' }
          ],
          explain: 'Замена материала на Basic — быстрый способ отделить проблему света от проблемы камеры.'
        }
      },
      {
        type: 'practice',
        title: 'Практика: разбор витрины',
        task: '<p>Напишите разбор заказа №237:</p><ol><li>Почему модель вытянута и как исправить.</li><li>Почему экран чёрный.</li><li>Расстояние камеры: предмет 2, fov 45°, доля 60 %.</li><li>Почему садится батарея: расчёт точек.</li><li>Что увидит человек без WebGL и как остановить вращение.</li></ol>',
        data: [['tan 22.5°', '0.414'], ['aspect', '1 при окне 16:9'], ['pixelRatio', '3'], ['Вращение', 'не останавливается']],
        criteria: [
          { text: 'aspect = ширина ÷ высота, updateProjectionMatrix', keys: ['aspect|пропорц|ширин', 'высот|width|16'], need: 1 },
          { text: 'Нет света для Standard-материала', keys: ['свет', 'standard|материал|нет|чёрн|черн'], need: 1 },
          { text: 'd = 2 ÷ (0.828 × 0.6) ≈ 4', keys: ['4.0|4,0|4.02|4,02|≈ 4|= 4|около 4|примерно 4'], need: 1 },
          { text: 'pixelRatio 3 даёт в 2.25 раза больше точек, чем 2', keys: ['2.25|2,25|9 раз|в 9', 'точ|пиксел|ratio'], need: 1 },
          { text: 'Фото вместо 3D и кнопка паузы', keys: ['фото|картин|изображ', 'пауз|останов|стоп'], need: 1 }
        ],
        rubric: { expected: 'aspect, свет, d ≈ 4, 2.25 раза, фото и пауза', must_not: 'купить новый телефон' },
        hints: ['На что делят ширину?', '2 × 0.414 × 0.6 = 0.497.', 'Сравните 3² и 2².'],
        min_words: 45,
        placeholder: '1. Вытянута: …\n2. Чёрный экран: …\n3. Расстояние: …\n4. Батарея: …\n5. Без WebGL и пауза: …'
      },
      {
        type: 'review',
        title: 'Итог урока',
        questions: [
          { q: 'Что делает renderer?', options: ['Хранит модели', 'Рисует кадр сцены глазами камеры', 'Загружает шрифты', 'Освещает'], correct: 1, why: ['Их хранит сцена.', 'renderer.render(scene, camera).', 'Шрифты — дело страницы.', 'Это делают источники света.'] },
          { q: 'Зачем requestAnimationFrame?', options: ['Браузер зовёт функцию перед каждым кадром и останавливает на скрытой вкладке', 'Чтобы замедлить', 'Чтобы сохранить картинку', 'Для звука'], correct: 0, why: ['Кадры в ритме экрана, батарея цела.', 'Он подстраивается под экран.', 'Он ничего не сохраняет.', 'К звуку не относится.'] },
          { q: 'Предмет крутится вдвое быстрее на игровом мониторе. Причина?', options: ['Мощная видеокарта', 'Большой экран', 'Прибавка за кадр, а не за время', 'Другой цвет'], correct: 2, why: ['Мощность сама скорость не меняет.', 'Размер ни при чём.', '120 кадров вместо 60. Нужна delta.', 'Цвет ни при чём.'] },
          { q: 'Модель весит 60 МБ. Что сделать первым?', options: ['Ничего', 'Добавить света', 'Поднять pixelRatio', 'Упростить сетку и сжать текстуры'], correct: 3, why: ['Посетитель уйдёт.', 'На вес не влияет.', 'Станет только тяжелее.', 'Обычно вес — в текстурах и лишних полигонах.'] },
          { q: 'fov увеличили с 45 до 90, камера на месте. Предмет в кадре…', options: ['стал меньше', 'стал больше', 'исчез', 'не изменился'], correct: 0, why: ['Камера видит больше, доля предмета меньше.', 'Наоборот.', 'Он в поле зрения.', 'Угол меняет видимую высоту.'] }
        ],
        predict_reveal: 'MeshStandardMaterial отражает свет. Нет света — отражать нечего, предмет чёрный.',
        repeat: [{ t: 'Камера расчётом — шаг 2', block: 'theory' }, { t: 'Настройте сцену', block: 'lab' }]
      }
    ]
  });
})();
