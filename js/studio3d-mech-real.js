/**
 * AMK SkillHub — реальные CAD-модели для 3D-студии автомеханика.
 *
 * Двигатель: «Car Engine 4 Cylinder - Toyota 1ZZ-FE» by zarrarabbas73 (Sketchfab, CC BY 4.0),
 * https://sketchfab.com/3d-models/car-engine-4-cylinder-toyota-1zz-fe-3442d69b82b6416389eff8e961dfe333
 *
 * Модель хранит каждую деталь отдельным узлом (209 шт.: блок, ГБЦ, ГРМ, КШМ, навесное и весь
 * крепёж). Здесь узлы собираются в учебные группы, а коленвал, шатуны, поршни и распредвалы
 * получают настоящую кинематику кривошипно-шатунного механизма.
 *
 * API: window.AMKMechReal = { has(id), mount(api, id, isDisposed) → Promise<ctl|null> }
 *   ctl = { view: [camPos, target], update(dt, speedMult), rpm(speedMult) }
 */
(function () {
  'use strict';

  // Геометрия КШМ 1ZZ-FE в единицах модели (метры): ход 91.5 мм, шатун 147.5 мм
  const ENGINE = {
    credit: '3D-модель: zarrarabbas73, Sketchfab · CC BY 4.0',
    fit: 2.0,
    speed: [1.2, 5.2],
    view: [[3.9, 1.45, 4.5], [0, 0.3, 0]],
    url: 'assets/models/real/engine-1zz-fe.glb',
    crankAxis: [0.178, 0.024],          // [y, z] оси коленвала
    r: 0.0455,
    L: 0.1475,
    // Порядок работы 1-3-4-2: 1 и 4 в ВМТ, 2 и 3 в НМТ
    phase: { 1: 0, 2: Math.PI, 3: Math.PI, 4: 0 },
    groups: [
      { id: 'part_block', re: /^block/, name: 'Блок цилиндров 1ZZ-FE', cat: 'Остов ДВС',
        spec: 'Алюминий, чугунные гильзы Ø79 мм · Эллипсность ≤ 0.02 мм',
        desc: 'Лёгкий алюминиевый блок с залитыми гильзами. Включите «Рентген», чтобы увидеть работу поршней и коленвала внутри.',
        exp: [0, 0, 0], shell: true },
      { id: 'part_head', re: /^cylinder_head/, name: 'Головка блока цилиндров (ГБЦ) 16V', cat: 'ГБЦ',
        spec: 'Алюминий · Неплоскостность ≤ 0.05 мм',
        desc: 'Головка с 16 клапанами, камерами сгорания и рубашкой охлаждения. Снимается после крышки, распредвалов и болтов ГБЦ.',
        exp: [0, 0.34, 0], shell: true },
      { id: 'part_head_bolts', re: /^head_bolt_/, name: 'Болты ГБЦ', cat: 'Крепёж ГБЦ',
        spec: '49 Н·м → +90° → +90° · Затяжка от центра «улиткой»',
        desc: 'Болты растяжения, крепящие головку к блоку. Откручиваются от краёв к центру, затягиваются от центра к краям; повторно не используются.',
        exp: [0, 1.15, 0] },
      { id: 'part_head_gasket', re: /^head_gasket/, name: 'Прокладка ГБЦ (MLS)', cat: 'ГБЦ',
        spec: 'Многослойная сталь · Одноразовая',
        desc: 'Герметизирует камеры сгорания, масляные и водяные каналы между блоком и головкой.',
        exp: [0, 0.2, 0] },
      { id: 'part_cam_intake', re: /^camshaft_intake/, name: 'Впускной распредвал с VVT-i', cat: 'ГРМ',
        spec: 'Вращается в 2 раза медленнее коленвала · Зазор 0.15–0.25 мм',
        desc: 'Открывает впускные клапаны. Муфта VVT-i меняет фазы газораспределения в зависимости от оборотов.',
        exp: [0, 0.72, -0.55], spin: [0.508, -0.034], ratio: 0.5 },
      { id: 'part_cam_exhaust', re: /^camshaft_exhaust/, name: 'Выпускной распредвал', cat: 'ГРМ',
        spec: 'Вращается в 2 раза медленнее коленвала · Зазор 0.25–0.35 мм',
        desc: 'Открывает выпускные клапаны и выпускает отработавшие газы в коллектор.',
        exp: [0, 0.72, 0.55], spin: [0.508, 0.082], ratio: 0.5 },
      { id: 'part_cam_caps', re: /^cam_cap/, name: 'Крышки постелей распредвалов с болтами', cat: 'ГРМ',
        spec: '13 Н·м · Не путать местами (маркировка I/E)',
        desc: 'Прижимают распредвалы к постелям ГБЦ. Каждая крышка имеет своё место: E — выпуск, I — впуск.',
        exp: [0, 0.92, 0] },
      { id: 'part_lifters', re: /^lifter_/, name: 'Толкатели клапанов', cat: 'ГРМ',
        spec: 'Регулировка зазора подбором толкателя',
        desc: 'Передают усилие от кулачков распредвалов на клапаны. Зазоры проверяются щупом на холодном двигателе.',
        exp: [0, 0.58, 0] },
      { id: 'part_head_cover', re: /^head_cover|^oil_filler_cap/, name: 'Клапанная крышка с прокладкой', cat: 'ГБЦ',
        spec: '10 Н·м · Резиновая прокладка',
        desc: 'Закрывает распредвалы сверху. В крышке — горловина для заливки масла.',
        exp: [0, 1.25, 0], shell: true },
      { id: 'part_coils', re: /^ignition_coil_|^coil_bolt_/, name: 'Катушки зажигания (4 шт.)', cat: 'Зажигание',
        spec: 'Индивидуальные катушки · 9 Н·м',
        desc: 'Каждая катушка даёт высокое напряжение на свою свечу — без высоковольтных проводов.',
        exp: [0, 1.55, 0] },
      { id: 'part_spark_plugs', re: /^spark_plug_/, name: 'Свечи зажигания (4 шт.)', cat: 'Зажигание',
        spec: 'Зазор 1.0–1.1 мм · 25 Н·м',
        desc: 'Поджигают топливовоздушную смесь в конце такта сжатия.',
        exp: [0, 1.3, 0.8] },
      { id: 'part_crankshaft', re: /^crankshaft|^crank_pulley|^crank_sprocket|^crank_sensor_plate/, name: 'Коленвал со шкивом и звёздочкой', cat: 'КШМ',
        spec: 'Кованая сталь · 5 коренных опор · Шкив 138 Н·м',
        desc: 'Преобразует движение поршней во вращение. Спереди — звёздочка цепи ГРМ, шкив привода навесного и задающий диск датчика положения.',
        exp: [0, -0.22, 0], spin: [0.178, 0.024], ratio: 1 },
      { id: 'part_ladder', re: /^bearing_cap_ladder|^ladder_bolt_|^main_cap_bolt_/, name: 'Постель коленвала («лестница») с болтами', cat: 'КШМ',
        spec: 'Коренные болты 22 Н·м + 90°',
        desc: 'Цельная рамка коренных крышек — держит коленвал и добавляет жёсткости нижней части блока.',
        exp: [0, -0.4, 0] },
      { id: 'part_cyl_1', re: /^(piston|connecting_rod|rod_cap)_1$|^rod_cap_bolt_1_/, cyl: 1, name: 'Поршень №1 с шатуном', cat: 'КШМ',
        spec: 'Ø79 мм · Шатунные болты 20 Н·м + 90°',
        desc: 'Поршень с кольцами, шатун и крышка шатуна. Цилиндр №1 — со стороны цепи ГРМ.',
        exp: [0, 0.25, 1.0] },
      { id: 'part_cyl_2', re: /^(piston|connecting_rod|rod_cap)_2$|^rod_cap_bolt_2_/, cyl: 2, name: 'Поршень №2 с шатуном', cat: 'КШМ',
        spec: 'Ø79 мм · Шатунные болты 20 Н·м + 90°',
        desc: 'Работает в противофазе с цилиндрами 1 и 4. Порядок работы 1-3-4-2.',
        exp: [0, 0.25, 1.0] },
      { id: 'part_cyl_3', re: /^(piston|connecting_rod|rod_cap)_3$|^rod_cap_bolt_3_/, cyl: 3, name: 'Поршень №3 с шатуном', cat: 'КШМ',
        spec: 'Ø79 мм · Шатунные болты 20 Н·м + 90°',
        desc: 'Движется вместе с поршнем №2, но рабочий ход у них разнесён на один оборот.',
        exp: [0, 0.25, 1.0] },
      { id: 'part_cyl_4', re: /^(piston|connecting_rod|rod_cap)_4$|^rod_cap_bolt_4_/, cyl: 4, name: 'Поршень №4 с шатуном', cat: 'КШМ',
        spec: 'Ø79 мм · Шатунные болты 20 Н·м + 90°',
        desc: 'Движется вместе с поршнем №1. Цилиндр №4 — со стороны коробки передач.',
        exp: [0, 0.25, 1.0] },
      { id: 'part_timing_chain', re: /^timing_chain|^chain_|^damper_bolt_|^slipper_bolt_|^tensioner_nut_/, name: 'Цепь ГРМ, успокоитель, башмак и натяжитель', cat: 'ГРМ',
        spec: 'Однорядная цепь · Гидронатяжитель',
        desc: 'Связывает коленвал с распредвалами. Перед снятием выставляют метки ВМТ цилиндра №1.',
        exp: [0.6, 0.05, 0] },
      { id: 'part_timing_cover', re: /^timing_cover/, name: 'Крышка цепи ГРМ', cat: 'ГРМ',
        spec: 'Герметик + болты 11–24 Н·м',
        desc: 'Закрывает привод ГРМ спереди; в ней установлены сальник коленвала и помпа.',
        exp: [1.05, 0.05, 0], shell: true },
      { id: 'part_water_pump', re: /^water_pump/, name: 'Водяной насос (помпа)', cat: 'Охлаждение',
        spec: '11 Н·м · Привод ремнём',
        desc: 'Прокачивает охлаждающую жидкость через блок, головку и радиатор.',
        exp: [1.45, 0.25, -0.35] },
      { id: 'part_oil_pump', re: /^oil_pump/, name: 'Масляный насос', cat: 'Смазка',
        spec: 'Шестерённый, на носке коленвала · 9 Н·м',
        desc: 'Подаёт масло под давлением к коренным и шатунным подшипникам, распредвалам и VVT-i.',
        exp: [0.85, -0.3, 0.25] },
      { id: 'part_crank_sensor', re: /^crank_position_sensor|^crank_sensor_bolt_/, name: 'Датчик положения коленвала', cat: 'Датчики',
        spec: 'Индуктивный · Зазор 0.5–1.5 мм',
        desc: 'Считывает зубья задающего диска: по нему ЭБУ определяет обороты и момент зажигания.',
        exp: [0.95, -0.35, 0.7] },
      { id: 'part_oil_pan', re: /^oil_pan|^drain_plug/, name: 'Масляный поддон с пробкой', cat: 'Смазка',
        spec: 'Пробка 37 Н·м · Масло 3.7 л 5W-30',
        desc: 'Резервуар для масла. Сливная пробка — при каждой замене масла с новой шайбой.',
        exp: [-1.55, -0.25, 0], shell: true },
      { id: 'part_oil_strainer', re: /^oil_strainer|^strainer_nut_/, name: 'Маслоприёмник с сеткой', cat: 'Смазка',
        spec: 'Сетка грубой очистки · 9 Н·м',
        desc: 'Забирает масло со дна поддона и отсекает крупные частицы.',
        exp: [-1.0, -0.2, 0] },
      { id: 'part_oil_filter', re: /^oil_filter/, name: 'Масляный фильтр', cat: 'Смазка',
        spec: 'Полнопоточный · Затяжка рукой + ¾ оборота',
        desc: 'Очищает масло после насоса. Меняется при каждой замене масла.',
        exp: [0.2, -0.1, -0.8] },
      { id: 'part_intake', re: /^intake_manifold/, name: 'Впускной коллектор', cat: 'Впуск',
        spec: 'Пластик · Гайки 30 Н·м',
        desc: 'Распределяет воздух по четырём цилиндрам.',
        exp: [0, 0.3, -1.0], shell: true },
      { id: 'part_exhaust', re: /^exhaust_manifold/, name: 'Выпускной коллектор', cat: 'Выпуск',
        spec: 'Сталь · Гайки 37 Н·м · Новая прокладка',
        desc: 'Собирает горячие отработавшие газы из цилиндров и направляет их в выпускную систему.',
        exp: [0, 0.3, 1.55], shell: true }
    ]
  };

  /*
   * КПП: «Manual Transmission Gearbox With Differential» by avredu (Sketchfab, CC BY 4.0),
   * https://sketchfab.com/3d-models/manual-transmission-gearbox-with-differential-d48d46543d844857b31475e56f941410
   * Открытая 5-ступенчатая механика без картера + дифференциал, привод, ступица, тормоз и стойка.
   * Все валы вращаются вокруг оси X; оси заданы как [y, z] в координатах модели.
   */
  const GEARBOX = {
    credit: '3D-модель: avredu, Sketchfab · CC BY 4.0',
    fit: 2.9,
    speed: [1.0, 5.0],
    view: [[-2.0, 1.25, 4.9], [0.35, -0.2, 0]],
    base: 0.125,
    url: 'assets/models/real/gearbox-differential.glb',
    groups: [
      { id: 'part_input_shaft', re: /^Clutch[ _]Shaft|^Input[ _]Shaft|^Bearing\.?001/, name: 'Первичный вал КПП', cat: 'КПП',
        spec: 'Шлицы под диск сцепления · Подшипники качения',
        desc: 'Получает крутящий момент от двигателя через сцепление и вращает шестерни вторичного вала.',
        exp: [0, 0.34, 0.34], spin: [9.412, 11.427], ratio: 1 },
      { id: 'part_gears', re: /^(1ST|2ND|3RD|4TH|5TH)-A/, name: 'Шестерни 1–5 передач', cat: 'КПП',
        spec: 'Косозубые · Постоянное зацепление',
        desc: 'Пары шестерён разного диаметра дают пять передаточных чисел: от 1-й (большое усилие) до 5-й (высокая скорость).',
        exp: [0, 0.19, 0.59], spin: [7.407, 9.953], ratio: -0.78 },
      { id: 'part_synchros', re: /^SYNC/, name: 'Синхронизаторы и муфты включения', cat: 'КПП',
        spec: 'Латунные блокирующие кольца · 3 муфты',
        desc: 'Выравнивают скорости вала и шестерни перед включением, чтобы передача входила без удара и хруста.',
        exp: [0, 0.53, 0.43], spin: [7.407, 9.953], ratio: -0.78 },
      { id: 'part_main_shaft', re: /^MAIN[ _]SHAFT|^BEARING(-2)?_|^Gear[ _]Shaft/, name: 'Вторичный вал с подшипниками', cat: 'КПП',
        spec: 'Шлицевые посадки муфт · Масло 75W-90 GL-4',
        desc: 'Несёт шестерни передач и синхронизаторы; через ведущую шестерню главной пары передаёт момент на дифференциал.',
        exp: [0, -0.09, 0.53], spin: [7.407, 9.953], ratio: -0.78 },
      { id: 'part_reverse', re: /^Reverse/, name: 'Блок заднего хода', cat: 'КПП',
        spec: 'Промежуточная шестерня на своей оси',
        desc: 'Промежуточная шестерня меняет направление вращения вторичного вала — так получается задний ход.',
        exp: [0, 0.68, 0.22] },
      { id: 'part_shift_forks', re: /^YOLK|^Yolk[ _]Shift/, name: 'Вилки и штоки переключения', cat: 'Привод КПП',
        spec: 'Стальные вилки · Фиксаторы штоков',
        desc: 'Перемещают муфты синхронизаторов вдоль вала, включая выбранную передачу.',
        exp: [0, 0.84, 0.03] },
      { id: 'part_shift_linkage', re: /^GEAR[ _]CHANGE|^Gear[ _]Change/, name: 'Кулиса и тяга переключения', cat: 'Привод КПП',
        spec: 'Тяга от рычага в салоне',
        desc: 'Передаёт движение рычага КПП из салона на штоки переключения.',
        exp: [0, -0.06, -0.43] },
      { id: 'part_differential', re: /^Ring[ _]Gear|^DIFF_|^Housing|^Pinion|^Differ|^Bolts_|^Bearing_10/, name: 'Дифференциал с главной парой', cat: 'Привод',
        spec: 'Ведомая шестерня главной пары · 2 сателлита',
        desc: 'Делит момент между колёсами и позволяет им вращаться с разной скоростью в повороте.',
        exp: [0, 0.22, -0.22], spin: [8.371, 6.544], ratio: 0.2 },
      { id: 'part_axles', re: /Axle[ _]Shaft|^CV-JOINT|^D-SHAFT/, name: 'Полуоси и ШРУСы', cat: 'Привод',
        spec: 'Шарниры равных угловых скоростей · Пыльники',
        desc: 'Передают вращение от дифференциала к колёсам при любом ходе подвески и угле поворота.',
        exp: [0, -0.22, -0.34], spin: [8.378, 6.531], ratio: 0.2 },
      { id: 'part_wheel', re: /^Wheel_\d+$|^TYRE|^WHEEL|^WH-|^VALVE|^NUT-1-/, name: 'Колесо с шиной', cat: 'Колесо',
        spec: 'Колёсные гайки — крест-накрест',
        desc: 'Диск, шина, вентиль и колёсные гайки. Снимите колесо, чтобы открыть тормоз и ступицу.',
        exp: [0.81, 0, 0], spin: [8.378, 6.531], ratio: 0.2, shell: true },
      { id: 'part_brake_disc', re: /^DISK-|^HUB-LH/, name: 'Тормозной диск и ступица', cat: 'Тормоза',
        spec: 'Биение диска ≤ 0.05 мм',
        desc: 'Ступица вращает колесо, диск зажимается колодками при торможении.',
        paint: [0x8b939c, 0.82, 0.38], exp: [0.46, 0, 0], spin: [8.378, 6.531], ratio: 0.2 },
      { id: 'part_caliper', re: /^CALIP|^CYLIN|^NUT-4/, name: 'Суппорт с поршнем', cat: 'Тормоза',
        spec: 'Плавающая скоба · Жидкость DOT-4',
        desc: 'Давление тормозной жидкости выдвигает поршень и прижимает колодки к диску.',
        exp: [0.37, 0.34, 0.22] },
      { id: 'part_pads', re: /^PAD-/, name: 'Тормозные колодки', cat: 'Тормоза',
        spec: 'Минимальная толщина накладки 2 мм',
        desc: 'Фрикционные накладки, которые трутся о диск и замедляют колесо.',
        exp: [0.28, 0.53, 0.31] },
      { id: 'part_knuckle', re: /^HUB[ _]CAR|^BALL-J|^NUT-3/, name: 'Поворотный кулак и шаровая опора', cat: 'Подвеска',
        spec: 'Люфт шаровой — не допускается',
        desc: 'Кулак держит ступицу и поворачивается рулём; шаровая опора связывает его с рычагом.',
        paint: [0x5b6470, 0.6, 0.5], exp: [0.22, -0.28, 0.28] },
      { id: 'part_strut', re: /^MAC-|^ROD-|^NUT-2/, name: 'Амортизаторная стойка МакФерсон', cat: 'Подвеска',
        spec: 'Масляный/газовый амортизатор · Верхняя опора',
        desc: 'Гасит колебания кузова и одновременно служит осью поворота колеса.',
        paint: [0x374151, 0.55, 0.42], exp: [0.06, 0.34, 0.34] },
      { id: 'part_spring', re: /^SPRING-/, name: 'Пружина и чашки стойки', cat: 'Подвеска',
        spec: 'Сжимать только стяжкой!',
        desc: 'Держит вес автомобиля. Снимается только со стяжкой пружин — иначе опасно.',
        exp: [0.15, 0.59, 0.5] }
    ]
  };

  // Тормоза и подвеска — угол автомобиля из той же модели: показываем только нужные детали
  const pick = (ids, over) => ids.map((id) => Object.assign({}, GEARBOX.groups.find((g) => g.id === id), over[id] || {}));
  // Колесо снято — как на подъёмнике: виден диск, суппорт, колодки и кулак
  const BRAKES = {
    fit: 1.9, subset: true,
    speed: [1.0, 5.0],
    view: [[3.9, 1.35, 3.5], [0, 0.05, 0]],
    url: GEARBOX.url,
    credit: GEARBOX.credit,
    groups: pick(['part_brake_disc', 'part_caliper', 'part_pads', 'part_knuckle'], {
      part_brake_disc: { exp: [0.6, 0, 0], ratio: 1 },
      part_caliper: { exp: [0.2, 0.1, 0.62] },
      part_pads: { exp: [0.4, 0.35, 0.95] },
      part_knuckle: { exp: [-0.55, 0, 0] }
    })
  };
  const SUSPENSION = {
    fit: 2.7, base: 0.125, subset: true,
    speed: [1.0, 5.0],
    view: [[-3.4, 1.45, 3.4], [0.25, 0.1, 0]],
    url: GEARBOX.url,
    credit: GEARBOX.credit,
    groups: pick(['part_spring', 'part_strut', 'part_knuckle', 'part_brake_disc', 'part_caliper', 'part_pads', 'part_wheel'], {
      part_strut: { exp: [0, 0.35, -0.55] },
      part_spring: { exp: [0, 0.3, 0.85] },
      part_knuckle: { exp: [-0.35, -0.05, 0.55] },
      part_wheel: { exp: [1.3, 0, 0], ratio: 1 },
      part_brake_disc: { exp: [0.7, 0, 0], ratio: 1 },
      part_caliper: { exp: [0.45, 0.55, 0.5] },
      part_pads: { exp: [0.3, 0.9, 0.7] }
    })
  };

  /*
   * Выпускная система — собрана из трёх моделей (Sketchfab, CC BY 4.0):
   *  «B series exhaust manifold 4 2 1» by erfet,
   *  «Catalytic Converter» by kerouac9,
   *  «Valvetronic Quad Exhaust System» by Silver10211.
   * Газы идут слева направо: коллектор → катализатор → резонатор и глушители → насадки.
   */
  const EXHAUST = {
    assembly: true,
    credit: '3D-модели: erfet, kerouac9, Silver10211 · Sketchfab · CC BY 4.0',
    speed: [0.25, 1.1],
    base: 0.125,
    view: [[4.3, 1.35, 3.2], [0, -0.1, 0]],
    items: [
      // Выходной фланец коллектора в модели смотрит в −X; поворачиваем его к катализатору (+Z)
      { url: 'assets/models/real/exhaust-manifold-421.glb', size: 0.95, pos: [0, 0, -1.45], rot: [0, Math.PI / 2, 0],
        ports: { out: ['z', 1] },
        parts: [{ id: 'part_ex_manifold', name: 'Выпускной коллектор 4-2-1 («паук»)', cat: 'Выпуск',
          spec: 'Нержавеющая сталь · Фланец ГБЦ · Гайки 37 Н·м',
          desc: 'Четыре трубы от цилиндров сводятся попарно (1+4 и 2+3), а потом в одну. Так импульсы газов не мешают друг другу и цилиндры лучше очищаются.',
          exp: [-0.45, 0.35, 0], paint: [0x9a8f86, 0.85, 0.42] }] },
      { url: 'assets/models/real/catalytic-converter.glb', size: 1.0, pos: [0, 0, -0.15], rot: [0, 0, 0],
        ports: { in: ['z', -1], out: ['z', 1] },
        parts: [
          { id: 'part_ex_cat_shell', re: /^honeycomb\.?000/, name: 'Корпус каталитического нейтрализатора', cat: 'Нейтрализация',
            spec: 'Нержавеющая сталь · Теплоизоляционный мат',
            desc: 'Металлический корпус с конусами на входе и выходе. Включите «Рентген», чтобы увидеть соты внутри.',
            exp: [0, 0.45, 0], shell: true },
          { id: 'part_ex_cat_core', re: /^honeycomb\.?00[13]/, name: 'Керамические соты катализатора', cat: 'Нейтрализация',
            spec: 'Платина, палладий, родий · Рабочая t° 400–800 °C',
            desc: 'Тонкие каналы покрыты драгметаллами: CO и CH догорают до CO₂ и воды, NOx восстанавливается до азота. Лямбда-зонды до и после следят за его работой.',
            exp: [0, -0.32, 0.35] }
        ] },
      { url: 'assets/models/real/exhaust-rear-quad.glb', size: 1.55, pos: [0, -0.05, 1.3], rot: [0, 0, 0],
        ports: { in: ['z', -1], tips: ['z', 1] },
        parts: [{ id: 'part_ex_rear', name: 'Резонатор, глушители и насадки', cat: 'Глушение шума',
          spec: 'Два глушителя · 4 насадки · Подвесы на резине',
          desc: 'Камеры и перфорированные трубы гасят звуковые волны. Подвешивается на резиновых подушках — проверяйте их при осмотре снизу.',
          exp: [0.55, 0, 0] }] }
    ],
    // Узлы выстраиваются соосно по патрубкам и соединяются трубами с фланцами
    gap: 0.3,
    pipe: { id: 'part_ex_pipes', name: 'Соединительные трубы и фланцы', cat: 'Выпуск',
      spec: 'Нержавеющая сталь Ø50 мм · Фланцы с прокладками · Гайки 40–50 Н·м',
      desc: 'Приёмная труба соединяет коллектор с катализатором, промежуточная — катализатор с глушителями. На стыках — фланцы с прокладками или кольцами; при замене кольца и гайки ставят новые.',
      exp: [0, -0.3, 0] }
  };

  /*
   * Генератор переменного тока — «Alternator» by Rickoseptian (Sketchfab, CC BY 4.0).
   * Ось вала — X модели (y ≈ 1.07, z ≈ 0). Слева шкив, справа задняя крышка с регулятором.
   */
  const ALTERNATOR = {
    url: 'assets/models/real/alternator.glb',
    credit: '3D-модель: Rickoseptian · Sketchfab · CC BY 4.0',
    fit: 2.3,
    speed: [0.8, 9],
    view: [[2.6, 0.9, 2.9], [0, 0, 0]],
    // В исходной модели узлы разнесены вдоль оси — собираем генератор (сдвиги в единицах модели)
    moves: [
      [/^Cylinder\.?006$/, [0.66, 0, 0]],
      [/^Cylinder\.?000$/, [0.49, 0, 0]],
      [/^Cylinder\.?001$/, [0.23, 0, 0]],
      [/^Cylinder\.?00[25]$/, [-0.62, 0, 0]],
      [/^Cylinder$/, [-0.33, 0, 0]],
      [/^Cylinder\.?004$/, [-1.94, 0, 0]],
      [/^Cylinder\.?013$/, [-2.6, 0, 0]],
      [/^Cube$/, [-2.55, 0.35, -0.3]],
      [/^Cylinder\.?007$/, [-2.55, 0.35, -0.95]]
    ],
    groups: [
      { id: 'part_alt_pulley', re: /^Cylinder\.?00[06]$/, name: 'Шкив и гайка вала', cat: 'Привод',
        spec: 'Ручьевой шкив под поликлиновой ремень · Гайка 80 Н·м',
        desc: 'Ремень от коленвала крутит генератор примерно в 2,5–3 раза быстрее двигателя. На многих машинах стоит обгонная муфта шкива — она гасит рывки ремня.',
        exp: [-0.95, 0, 0], spin: [1.073, 0.001], paint: [0x3f4650, 0.75, 0.35] },
      { id: 'part_alt_front', re: /^Cylinder\.?001$/, name: 'Передняя крышка с подшипником', cat: 'Корпус',
        spec: 'Алюминиевый сплав · Шариковый подшипник 6203',
        desc: 'Держит передний подшипник вала и крепёжные лапы. Через окна прогоняется воздух крыльчаткой — генератору нужно охлаждение.',
        exp: [-0.6, 0, 0], shell: true, paint: [0xc3c9d1, 0.82, 0.34] },
      { id: 'part_alt_stator', re: /^Cylinder\.?003$/, name: 'Статор с тремя обмотками', cat: 'Электрическая часть',
        spec: '3 фазы · Соединение «звезда» или «треугольник» · Пакет стальных пластин',
        desc: 'Неподвижные обмотки. Вращающийся магнит ротора наводит в них переменный ток — три фазы со сдвигом 120°. Проверка: сопротивление между фазами одинаковое, на корпус — бесконечность.',
        exp: [0, 0.62, 0] },
      { id: 'part_alt_rotor', re: /^Cylinder\.?00[25]$/, name: 'Ротор (когтеобразный магнит) и контактные кольца', cat: 'Электрическая часть',
        spec: 'Обмотка возбуждения 2–4 Ом · Ток 3–5 А · Контактные кольца',
        desc: 'Через щётки и контактные кольца на обмотку ротора подаётся ток возбуждения — ротор становится электромагнитом. Регулятор меняет этот ток и так держит 13,8–14,7 В.',
        exp: [-0.15, -0.62, 0], spin: [1.073, 0.001] },
      { id: 'part_alt_bridge', re: /^Cylinder$/, name: 'Диодный мост (выпрямитель)', cat: 'Электрическая часть',
        spec: '6 силовых диодов (+3 дополнительных) · Радиатор',
        desc: 'Превращает переменный ток трёх фаз в постоянный для АКБ. Пробитый диод даёт пульсации и разряд АКБ на стоянке — на осциллографе видно как «провал» в гребёнке напряжения.',
        exp: [0.7, 0.42, 0] },
      { id: 'part_alt_rear', re: /^Cylinder\.?004$/, name: 'Задняя крышка', cat: 'Корпус',
        spec: 'Алюминиевый сплав · Задний подшипник',
        desc: 'Задняя опора вала. На ней крепятся щёточный узел, диодный мост и регулятор.',
        exp: [0.5, 0, 0], shell: true, paint: [0xc3c9d1, 0.82, 0.34] },
      { id: 'part_alt_bolts', re: /^Cylinder\.?013$/, name: 'Стяжные болты корпуса', cat: 'Крепёж',
        spec: '4 шт. · М5 · 5–6 Н·м',
        desc: 'Стягивают переднюю и заднюю крышки со статором между ними. При разборке их выкручивают первыми.',
        exp: [1.0, 0.3, 0], paint: [0xd6dbe1, 0.9, 0.25] },
      { id: 'part_alt_regulator', re: /^(Cube|Cylinder\.?007)$/, name: 'Реле-регулятор со щётками и разъём', cat: 'Электрическая часть',
        spec: 'Выводы B+, D+/L, S, DFM/LIN · 14,4 В',
        desc: 'Регулятор следит за напряжением сети и меняет ток возбуждения. Клемма B+ — силовой выход на АКБ, L — лампа заряда, на новых машинах управление идёт по LIN.',
        exp: [0.9, -0.25, 0.5], paint: [0x2b3038, 0.15, 0.55] }
    ]
  };

  /*
   * Стартер — «ELECTRIC STARTER MOTOR + ANIMATED» by menarzuw (Sketchfab, CC BY 4.0).
   * Сетка упрощена (1,37 млн → 81 тыс. треугольников) и разложена на узлы по положению.
   * Ось вала — Z, шестерня бендикса впереди (+Z), тяговое реле сверху (+Y).
   */
  const STARTER = {
    url: 'assets/models/real/starter-motor.glb',
    credit: '3D-модель: menarzuw · Sketchfab · CC BY 4.0',
    fit: 2.4,
    speed: [0.6, 14],
    view: [[2.7, 0.9, 2.6], [0, 0, 0]],
    groups: [
      { id: 'part_st_solenoid', re: /^solenoid_/, name: 'Втягивающее реле (соленоид)', cat: 'Электрическая часть',
        spec: 'Клеммы 30 (+АКБ), 50 (управление), M (на мотор) · 2 обмотки',
        desc: 'При повороте ключа ток идёт на клемму 50. Реле толкает бендикс к венцу маховика и мощным контактом замыкает +АКБ на мотор. Щелчок без вращения — подгорели контакты реле или просела АКБ.',
        exp: [0, 0.7, 0.1] },
      { id: 'part_st_nose', re: /^nose_/, name: 'Передняя крышка (корпус привода)', cat: 'Корпус',
        spec: 'Алюминий · Фланец крепления к картеру сцепления',
        desc: 'Крепится к коробке передач. Внутри — рычаг (вилка) привода, через окно шестерня бендикса входит в зацепление с маховиком.',
        exp: [0, 0, 0.75], shell: true },
      { id: 'part_st_pinion', re: /^(pinion_|Cylinder\.?007|Gear)/, name: 'Бендикс: обгонная муфта и шестерня', cat: 'Привод',
        spec: '9–11 зубьев · Роликовая обгонная муфта',
        desc: 'Шестерня выдвигается и крутит венец маховика. Когда двигатель завёлся, обгонная муфта не даёт маховику раскрутить стартер. Изношенные зубья — визг и проскальзывание при пуске.',
        exp: [0, -0.15, 1.3], spinZ: [0, 0] },
      { id: 'part_st_yoke', re: /^yoke_/, name: 'Корпус электродвигателя (статор)', cat: 'Электрическая часть',
        spec: 'Постоянные магниты или обмотки возбуждения · 1,2–2,2 кВт',
        desc: 'Внутри — якорь с коллектором. На прокрутке мотор берёт 120–250 А, поэтому падение напряжения на АКБ при пуске не должно уходить ниже 9,6 В.',
        exp: [0, -0.45, 0] },
      { id: 'part_st_endcap', re: /^endcap_/, name: 'Задняя крышка и щёточный узел', cat: 'Электрическая часть',
        spec: 'Графитовые щётки · Втулка вала',
        desc: 'Держит щётки, которые подают ток на коллектор якоря. Стёртые щётки — стартер крутит вяло или «через раз».',
        exp: [0, 0, -0.8], shell: true },
      { id: 'part_st_bolts', re: /^bolts_/, name: 'Стяжные шпильки', cat: 'Крепёж',
        spec: '2 шт. · М5',
        desc: 'Стягивают крышки и корпус двигателя. Откручиваются первыми при разборке.',
        exp: [0.7, -0.3, 0], paint: [0xd6dbe1, 0.9, 0.25] }
    ]
  };

  const CONFIGS = { engine: ENGINE, gearbox: GEARBOX, brakes: BRAKES, suspension: SUSPENSION, exhaust: EXHAUST, alternator: ALTERNATOR, starter: STARTER };

  // Сборка стенда из нескольких отдельных моделей
  function mountAssembly(api, cfg, isDisposed) {
    const T = api.THREE;
    return Promise.all(cfg.items.map((it) => api.loadGLB(it.url))).then((models) => {
      if (isDisposed() || !api.root) return null;
      const root = api.root;
      const rig = new T.Group();
      const holders = [];
      models.forEach((m, i) => {
        const it = cfg.items[i];
        const holder = new T.Group();
        holder.add(m);
        m.rotation.set(...(it.rot || [0, 0, 0]));
        m.updateMatrixWorld(true);
        const sz = new T.Box3().setFromObject(m).getSize(new T.Vector3());
        m.scale.setScalar(it.size / Math.max(sz.x, sz.y, sz.z, 1e-6));
        m.updateMatrixWorld(true);
        const c = new T.Box3().setFromObject(m).getCenter(new T.Vector3());
        m.position.sub(c);
        holder.position.set(...it.pos);
        rig.add(holder);
        holders.push(holder);
      });

      // Патрубок: центр торца детали вдоль оси и его радиус (по вершинам сетки)
      const portOf = (obj, axis, sign, side) => {
        rig.updateMatrixWorld(true);
        const pts = [];
        const v = new T.Vector3();
        obj.traverse((o) => {
          if (!o.isMesh) return;
          const pos = o.geometry.attributes.position;
          const step = Math.max(1, Math.floor(pos.count / 30000));
          for (let k = 0; k < pos.count; k += step) pts.push(v.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld).clone());
        });
        const use = side ? pts.filter((q) => Math.sign(q.x) === side) : pts;
        let ext = sign > 0 ? -Infinity : Infinity;
        use.forEach((q) => { ext = sign > 0 ? Math.max(ext, q[axis]) : Math.min(ext, q[axis]); });
        const sel = use.filter((q) => Math.abs(q[axis] - ext) < 0.03);
        const c = new T.Vector3();
        sel.forEach((q) => c.add(q));
        c.divideScalar(Math.max(1, sel.length));
        const o2 = ['x', 'y', 'z'].filter((a) => a !== axis);
        let r = 0;
        sel.forEach((q) => { r = Math.max(r, Math.hypot(q[o2[0]] - c[o2[0]], q[o2[1]] - c[o2[1]])); });
        return { p: c, r, axis, sign };
      };
      // Цепочка: каждый следующий узел встаёт входом напротив выхода предыдущего
      const ports = cfg.items.map(() => ({}));
      const gap = cfg.gap || 0.3;
      cfg.items.forEach((it, i) => {
        const P = it.ports || {};
        if (i > 0 && P.in && ports[i - 1].out) {
          const pin = portOf(holders[i], ...P.in);
          const prev = ports[i - 1].out.p;
          holders[i].position.add(new T.Vector3(prev.x - pin.p.x, prev.y - pin.p.y, prev.z + gap - pin.p.z));
        }
        if (P.in) ports[i].in = portOf(holders[i], ...P.in);
        if (P.out) ports[i].out = portOf(holders[i], ...P.out);
        if (P.tips) {
          ports[i].tipL = portOf(holders[i], P.tips[0], P.tips[1], -1);
          ports[i].tipR = portOf(holders[i], P.tips[0], P.tips[1], 1);
        }
      });

      rig.updateMatrixWorld(true);
      const rb = new T.Box3().setFromObject(rig);
      const rc = rb.getCenter(new T.Vector3());
      const STAND_TOP = cfg.base !== undefined ? cfg.base : 0.44;
      const LIFT = 0.16;
      rig.position.set(-rc.x, STAND_TOP + LIFT - rb.min.y, -rc.z);
      root.add(rig);
      rig.updateMatrixWorld(true);
      if (STAND_TOP < 0.4) {
        const post = root.getObjectByName('stand_post');
        if (post) post.visible = false;
      }
      // Соединительные трубы с фланцами между патрубками
      const W = (port) => port.p.clone().add(rig.position);
      const pipeG = new T.Group();
      pipeG.name = cfg.pipe ? cfg.pipe.id : 'pipes';
      const steel = new T.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.9, roughness: 0.28, envMapIntensity: 1.2 });
      const flangeMat = new T.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.85, roughness: 0.4 });
      const joints = [];
      for (let i = 1; i < cfg.items.length; i++) {
        const a = ports[i - 1].out;
        const b = ports[i].in;
        if (!a || !b) continue;
        const pa = W(a);
        const pb = W(b);
        const r = Math.min(0.055, Math.max(0.03, Math.min(a.r, b.r) * 0.9));
        // Труба заходит внутрь патрубков, чтобы стык выглядел сплошным
        const p0 = pa.clone().add(new T.Vector3(0, 0, -0.05));
        const p1 = pb.clone().add(new T.Vector3(0, 0, 0.05));
        const len = p0.distanceTo(p1);
        const tube = new T.Mesh(new T.CylinderGeometry(r, r, len, 32, 1, true), steel);
        tube.position.copy(p0).add(p1).multiplyScalar(0.5);
        tube.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
        tube.castShadow = true;
        pipeG.add(tube);
        joints.push(pa, pb);
        // Фланцевый стык посередине трубы
        [-0.012, 0.012].forEach((dz) => {
          const fl = new T.Mesh(new T.CylinderGeometry(r * 1.75, r * 1.75, 0.018, 32), flangeMat);
          fl.position.copy(tube.position).add(new T.Vector3(0, 0, dz));
          fl.rotation.x = Math.PI / 2;
          fl.castShadow = true;
          pipeG.add(fl);
        });
      }
      // Хомуты на стыках трубы с узлами
      joints.forEach((pt, k) => {
        const cl = new T.Mesh(new T.TorusGeometry(0.058, 0.011, 10, 32), flangeMat);
        cl.position.copy(pt).add(new T.Vector3(0, 0, k % 2 ? -0.02 : 0.02));
        pipeG.add(cl);
      });
      root.add(pipeG);
      if (cfg.pipe) {
        api.registerPart({
          id: cfg.pipe.id, name: cfg.pipe.name, category: cfg.pipe.cat, spec: cfg.pipe.spec, desc: cfg.pipe.desc,
          group: pipeG, explodeVec: cfg.pipe.exp, isShell: false
        });
      }

      // Опорные стойки под каждым узлом
      const supMat = new T.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
      rig.children.forEach((h) => {
        const hb = new T.Box3().setFromObject(h);
        const hc = hb.getCenter(new T.Vector3());
        const hgt = Math.max(0.02, hb.min.y - STAND_TOP);
        const rod = new T.Mesh(new T.CylinderGeometry(0.022, 0.03, hgt, 16), supMat);
        rod.position.set(hc.x, STAND_TOP + hgt / 2, hc.z);
        const foot = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 0.025, 24), supMat);
        foot.position.set(hc.x, STAND_TOP + 0.0125, hc.z);
        root.add(rod, foot);
      });

      models.forEach((m, i) => {
        const it = cfg.items[i];
        it.parts.forEach((def) => {
          const g = new T.Group();
          g.name = def.id;
          root.add(g);
          const list = [];
          m.traverse((o) => {
            if (!o.isMesh) return;
            if (def.re) {
              let hit = false;
              for (let n = o; n && n !== m && !hit; n = n.parent) hit = def.re.test(n.name || '');
              if (!hit) return;
            }
            list.push(o);
          });
          const copies = new Map();
          list.forEach((o) => {
            if (o.material && !copies.has(o.material)) {
              const c = o.material.clone();
              c.envMapIntensity = 1.2;
              if (def.paint && c.color) {
                c.color.setHex(def.paint[0]);
                c.metalness = def.paint[1];
                c.roughness = def.paint[2];
              }
              copies.set(o.material, c);
            }
            if (o.material) o.material = copies.get(o.material);
            o.castShadow = true;
            g.attach(o);
          });
          api.registerPart({
            id: def.id, name: def.name, category: def.cat, spec: def.spec, desc: def.desc,
            group: g, explodeVec: def.exp, isShell: !!def.shell
          });
        });
      });
      root.remove(rig);

      // Поток газов: светящиеся частицы остывают от оранжевого к серо-голубому
      const pts0 = [];
      const mb = new T.Box3().setFromObject(holders[0]);
      const head = new T.Vector3((mb.min.x + mb.max.x) / 2, mb.max.y - 0.05, (mb.min.z + mb.max.z) / 2).add(rig.position);
      pts0.push(head);
      const add = (port, dz) => { if (port) pts0.push(W(port).add(new T.Vector3(0, 0, dz || 0))); };
      add(ports[0].out, -0.12);
      add(ports[0].out);
      for (let i = 1; i < ports.length; i++) {
        add(ports[i].in);
        if (ports[i].out) {
          const mid = W(ports[i].in).add(W(ports[i].out)).multiplyScalar(0.5);
          pts0.push(mid);
          add(ports[i].out);
        }
      }
      const last = ports[ports.length - 1];
      const branch = (tip) => {
        const inP = W(last.in);
        const t = W(tip);
        return new T.CatmullRomCurve3(pts0.concat([
          inP.clone().add(new T.Vector3(0, 0, 0.12)),
          new T.Vector3(t.x * 0.7, (inP.y + t.y) / 2, (inP.z + t.z) / 2),
          t.clone().add(new T.Vector3(0, 0, 0.12))
        ]));
      };
      const curves = ((last.tipL && last.tipR) ? [branch(last.tipL), branch(last.tipR)] : [new T.CatmullRomCurve3(pts0)])
        .map((cv) => {
          // Без повторов и пустых точек, иначе сплайн даёт NaN
          const clean = [];
          cv.points.forEach((q) => {
            if (![q.x, q.y, q.z].every(Number.isFinite)) return;
            if (clean.length && clean[clean.length - 1].distanceTo(q) < 1e-3) return;
            clean.push(q);
          });
          if (window.AMK_DEBUG_FLOW) console.log('[exhaust flow]', clean.map((q) => q.toArray().map((x) => +x.toFixed(2))));
          return new T.CatmullRomCurve3(clean, false, 'catmullrom', 0.5);
        });
      const flowG = new T.Group();
      flowG.name = 'exhaust_flow';
      root.add(flowG);
      const geo = new T.SphereGeometry(0.022, 10, 8);
      const hot = new T.Color(0xff6a1a);
      const cold = new T.Color(0x93c5fd);
      const dots = [];
      for (let k = 0; k < 34; k++) {
        const mat = new T.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.85, depthWrite: false });
        const d = new T.Mesh(geo, mat);
        flowG.add(d);
        dots.push({ d, u: (k >> 1) / 17, c: curves[k % curves.length], j: (Math.random() - 0.5) * 0.02 });
      }
      const ctl = { cyl: [], spins: [], theta: 0, S: 1, credit: cfg.credit || '' };
      const sp = cfg.speed || [0.3, 1];
      ctl.apply = () => {};
      ctl.update = (dt, speedMult) => {
        const v = dt * (sp[0] + speedMult * sp[1]) * 0.25;
        dots.forEach((p) => {
          p.u = (((p.u + v) % 1) + 1) % 1;
          p.c.getPointAt(p.u, p.d.position);
          p.d.position.y += p.j;
          p.d.position.z += p.j * 0.6;
          p.d.material.color.copy(hot).lerp(cold, Math.min(1, Math.max(0, (p.u - 0.35) / 0.45)));
          p.d.scale.setScalar(1 + p.u * 0.6);
        });
        flowG.visible = speedMult > 0.001 || sp[0] > 0;
      };
      ctl.update(0, 0);
      const midY = STAND_TOP + LIFT + (rb.max.y - rb.min.y) / 2;
      const vv = cfg.view;
      ctl.view = [[vv[0][0], midY + vv[0][1], vv[0][2]], [vv[1][0], midY + vv[1][1], vv[1][2]]];
      return ctl;
    });
  }

  function mountModel(api, cfg, isDisposed) {
    const T = api.THREE;
    return api.loadGLB(cfg.url).then((model) => {
      if (isDisposed() || !api.root) return null;
      const root = api.root;

      // Сдвиги узлов в координатах модели (для моделей, разложенных «взрывом»)
      if (cfg.moves) {
        model.updateMatrixWorld(true);
        const todo = [];
        model.traverse((n) => {
          const mv = cfg.moves.find((m) => m[0].test(n.name || ''));
          if (mv && n.parent) todo.push([n, mv[1]]);
        });
        todo.forEach(([n, d]) => {
          const wp = n.getWorldPosition(new T.Vector3()).add(new T.Vector3(...d));
          n.position.copy(n.parent.worldToLocal(wp));
        });
        model.updateMatrixWorld(true);
      }
      // Каждую сетку относим к группе по ближайшему предку, чьё имя подходит под шаблон
      const byGroup = new Map(cfg.groups.map((g) => [g.id, { meshes: [], items: new Set() }]));
      const leftovers = new Set();
      const meshes = [];
      model.traverse((o) => { if (o.isMesh) meshes.push(o); });
      meshes.forEach((m) => {
        let n = m;
        let hit = null;
        while (n && n !== model && !hit) {
          const nm = n.name || '';
          const def = cfg.groups.find((g) => g.re.test(nm));
          if (def) hit = { def, node: n };
          n = n.parent;
        }
        if (!hit) { leftovers.add((m.parent && m.parent.name) || m.name); return; }
        const slot = byGroup.get(hit.def.id);
        slot.meshes.push(m);
        slot.items.add(hit.node);
      });
      if (leftovers.size && !cfg.subset) console.warn('[AMKMechReal] не распределены:', [...leftovers]);

      // Масштаб под стенд и посадка на постамент
      // Габарит считаем только по показываемым деталям (стенд может брать часть модели)
      const boxOf = () => {
        model.updateMatrixWorld(true);
        const b = new T.Box3();
        byGroup.forEach((slot) => slot.meshes.forEach((m) => b.expandByObject(m)));
        return b;
      };
      const b0 = boxOf();
      const sz = b0.getSize(new T.Vector3());
      const S = (cfg.fit || 2.0) / Math.max(sz.x, sz.y, sz.z, 0.01);
      model.scale.setScalar(S);
      const b1 = boxOf();
      const c1 = b1.getCenter(new T.Vector3());
      // base — высота опоры: верх стойки постамента (0.44) или его платформа (0.125),
      // если узел стоит колесом; тогда центральную стойку прячем
      const STAND_TOP = cfg.base !== undefined ? cfg.base : 0.44;
      if (STAND_TOP < 0.4) {
        const post = root.getObjectByName('stand_post');
        if (post) post.visible = false;
      }
      model.position.set(-c1.x, STAND_TOP - b1.min.y, -c1.z);
      model.updateMatrixWorld(true);
      const W = (x, y, z) => model.localToWorld(new T.Vector3(x, y, z));

      const ctl = { cyl: [], spins: [], theta: 0, S };

      cfg.groups.forEach((def) => {
        const slot = byGroup.get(def.id);
        if (!slot.meshes.length) return;
        const g = new T.Group();
        g.name = def.id;
        root.add(g);

        // Свои копии материалов, чтобы «Рентген» и подсветка касались только этой детали
        const matCopies = new Map();
        slot.meshes.forEach((o) => {
          if (!o.material) return;
          const src = o.material;
          if (!matCopies.has(src)) {
            const c = src.clone();
            if (c.metalness !== undefined) c.envMapIntensity = 1.15;
            // paint: [цвет, металличность, шероховатость] — для деталей, у которых в модели «пластиковая» заливка
            if (def.paint && c.color) {
              c.color.setHex(def.paint[0]);
              c.metalness = def.paint[1];
              c.roughness = def.paint[2];
            }
            matCopies.set(src, c);
          }
          o.material = matCopies.get(src);
        });

        if (def.spinZ) {
          const pivot = new T.Group();
          pivot.position.copy(W(def.spinZ[0], def.spinZ[1], 0));
          pivot.position.z = 0;
          g.add(pivot);
          slot.meshes.forEach((m) => pivot.attach(m));
          ctl.spins.push({ obj: pivot, ratio: def.ratio || 1, axis: 'z' });
        } else if (def.spin) {
          const pivot = new T.Group();
          pivot.position.copy(W(0, def.spin[0], def.spin[1]));
          // Ось X модели в мировых координатах (модель не повёрнута, но считаем честно)
          g.add(pivot);
          slot.meshes.forEach((m) => pivot.attach(m));
          ctl.spins.push({ obj: pivot, ratio: def.ratio || 1 });
        } else if (def.cyl) {
          const pistonG = new T.Group();
          g.add(pistonG);
          const piston = slot.meshes.filter((m) => /^piston_/.test(m.name) || /^piston_/.test((m.parent && m.parent.name) || ''));
          const rest = slot.meshes.filter((m) => !piston.includes(m));
          piston.forEach((m) => pistonG.attach(m));
          // Ось поршневого пальца ≈ центр поршня (в ВМТ: r + L над осью коленвала)
          const ph = cfg.phase[def.cyl] || 0;
          const pinY = cfg.crankAxis[0] + cfg.r * Math.cos(ph) + cfg.L;
          let pinX = 0;
          if (piston.length) {
            const pb = new T.Box3();
            piston.forEach((m) => pb.expandByObject(m));
            pinX = model.worldToLocal(pb.getCenter(new T.Vector3())).x;
          }
          const rodPivot = new T.Group();
          rodPivot.position.copy(W(pinX, pinY, cfg.crankAxis[1]));
          g.add(rodPivot);
          rest.forEach((m) => rodPivot.attach(m));
          ctl.cyl.push({ ph, pistonG, rodPivot, rodBase: rodPivot.position.clone() });
        } else {
          slot.meshes.forEach((m) => g.attach(m));
        }

        const count = slot.items.size;
        const name = def.id === 'part_head_bolts' ? `${def.name} (${count} шт.)` : def.name;
        api.registerPart({
          id: def.id, name, category: def.cat, spec: def.spec, desc: def.desc,
          group: g, explodeVec: def.exp, isShell: !!def.shell
        });
      });

      // Кинематика КШМ: x = r·cosθ + √(L² − r²·sin²θ), угол шатуна β = asin(−r·sinθ / L)
      const r = cfg.r || 0;
      const L = cfg.L || 1;
      const pinHeight = (a) => r * Math.cos(a) + Math.sqrt(L * L - (r * Math.sin(a)) ** 2);
      ctl.apply = () => {
        const th = ctl.theta;
        ctl.spins.forEach((sp) => { sp.obj.rotation[sp.axis || 'x'] = th * sp.ratio; });
        ctl.cyl.forEach((c) => {
          const a = th + c.ph;
          const dy = (pinHeight(a) - pinHeight(c.ph)) * S;
          c.pistonG.position.y = dy;
          c.rodPivot.position.y = c.rodBase.y + dy;
          c.rodPivot.rotation.x = Math.asin((-r * Math.sin(a)) / L);
        });
      };
      const sp = cfg.speed || [1.2, 5.2];
      ctl.update = (dt, speedMult) => {
        // Визуально замедлено: на экране видно каждое движение
        ctl.theta += dt * (sp[0] + speedMult * sp[1]);
        ctl.apply();
      };
      ctl.apply();

      const midY = STAND_TOP + (b1.max.y - b1.min.y) / 2;
      const v = cfg.view || [[3.9, 1.45, 4.5], [0, 0.3, 0]];
      ctl.credit = cfg.credit || '';
      ctl.view = [[v[0][0], midY + v[0][1], v[0][2]], [v[1][0], midY + v[1][1], v[1][2]]];
      return ctl;
    });
  }

  window.AMKMechReal = {
    has: (id) => Object.prototype.hasOwnProperty.call(CONFIGS, id),
    mount: (api, id, isDisposed) => {
      const cfg = CONFIGS[id];
      if (!cfg) return Promise.resolve(null);
      const dis = isDisposed || (() => false);
      if (cfg.custom) return cfg.custom(api, cfg, dis);
      return (cfg.assembly ? mountAssembly : mountModel)(api, cfg, dis);
    },
    // Дополнительные стенды из других модулей (js/studio3d-elec.js): { custom(api, cfg, isDisposed) → Promise<ctl> }
    register: (id, cfg) => { CONFIGS[id] = cfg; }
  };
})();
