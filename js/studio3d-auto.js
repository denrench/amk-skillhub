/**
 * AMK SkillHub × NyVor · 3D Studio: World-Class High-Poly CAD Automotive & Powertrain Lab
 * 6 interactive showroom-grade 3D CAD benches with studio PBR materials, concentric kinematics,
 * live RPM/Boost/Brake-pressure telemetry, and full step-by-step disassembly:
 *  1) "Corvette C8 (Авто)": real CAD Corvette C8 (Haris3D, CC BY 4.0) — clearcoat paint, LED optics, doors, lids,
 *     cabin, mid-mounted V8 bay, wheels, brakes, suspension and live 12V/CAN wiring harness.
 *  2) "ДВС (19 дет.)": 19-part CAD Engine (mech-cylinder.glb) — concentric rotating crankshaft/cams,
 *     reciprocating pistons, live RPM throttle (850–6500 об/мин), oil pressure & torque specs.
 *  3) "Турбина": 6-part CAD Turbocharger & Intercooler (mech-turbo.glb) — 160k RPM rotor spin,
 *     live boost pressure & thermal glow on cast-iron hot turbine housing under load!
 *  4) "КПП": 6-part CAD Quattro Transmission (mech-transmission.glb) — concentric input/output/diff
 *     shafts, machined brass synchro rings & X-Ray bell housing.
 *  5) "Тормоза": 7-part CAD RS Brake Assembly (mech-brakes.glb) — machined drilled rotor, glossy
 *     RS red 6-piston caliper, live pedal pressure (0–120 bar) & rotor thermal telemetry.
 *  6) "Подвеска": 7-part CAD Suspension & EPS Steering Rack (mech-suspension.glb) — live road-load
 *     compression/rebound kinematics & alignment geometry telemetry.
 */
(function () {
  'use strict';

  const PAINT_COLORS = [
    { id: 'nardo', label: 'Nardo Grey', hex: 0x717985 },
    { id: 'rosso', label: 'Rosso Corsa', hex: 0xc81e1e },
    { id: 'mythos', label: 'Mythos Black', hex: 0x111827 },
    { id: 'ultra', label: 'Ultra Blue', hex: 0x1d4ed8 },
    { id: 'silver', label: 'Silverstone', hex: 0xcbd5e1 }
  ];

  const CAD_PART_META = {
    // mech-cylinder.glb
    part_valve_cover: { name: 'Клапанная крышка DOHC', cat: 'ГБЦ', spec: 'Момент 10 Н·м · Прокладка NBR', desc: 'Герметизирует верх головки блока цилиндров и закрывает распредвалы. Затягивается от центра к краям.', exp: [0, 1.0, 0], mat: 'anodized_dark' },
    part_camshaft_intake: { name: 'Впускной распредвал (Intake Cam)', cat: 'ГРМ', spec: '½ об. КВ · Зазор 0.20 ± 0.03 мм', desc: 'Управляет фазами открытия впускных клапанов с гидрофазорегулятором VVT.', exp: [-0.55, 0.75, 0], mat: 'machined_steel' },
    part_camshaft_exhaust: { name: 'Выпускной распредвал (Exhaust Cam)', cat: 'ГРМ', spec: '½ об. КВ · Зазор 0.30 ± 0.03 мм', desc: 'Управляет открытием выпускных клапанов, отводя отработавшие газы в коллектор.', exp: [0.55, 0.75, 0], mat: 'machined_steel' },
    part_cylinder_head: { name: 'Головка блока цилиндров (ГБЦ)', cat: 'ГБЦ', spec: '40 Н·м → +90° → +90° · Плоскость ≤ 0.05 мм', desc: 'Алюминиевая 16-клапанная ГБЦ с камерами сгорания, каналами охлаждения и седлами клапанов.', exp: [0, 0.5, 0], mat: 'cast_alum' },
    part_gasket_head: { name: 'Многослойная прокладка ГБЦ (MLS)', cat: 'ГБЦ', spec: 'Сталь-медь 3 слоя · Одноразовая', desc: 'Обеспечивает герметичность камер сгорания (до 90 бар), масляных и водяных каналов.', exp: [0, 0.28, 0], mat: 'copper_gasket' },
    part_cylinder_block: { name: 'Блок цилиндров (Рентген)', cat: 'Остов ДВС', spec: 'Хонингованные гильзы · Эллипсность ≤ 0.02 мм', desc: 'Силовой блок двигателя 2.0L TFSI. Включите «Рентген», чтобы видеть ход поршней и коленвал внутри.', exp: [-1.1, 0, -1.3], isShell: true, mat: 'cast_iron' },
    part_piston_01: { name: 'Поршень №1 с кольцами и шатуном', cat: 'КШМ', spec: 'Зазор колец 0.25–0.40 мм · Кованый Al-Si', desc: 'Воспринимает давление газов в камере сгорания и передаёт усилие через шатун на коленвал.', exp: [0.95, 0.35, 0], mat: 'bright_alum' },
    part_piston_02: { name: 'Поршень №2 с кольцами и шатуном', cat: 'КШМ', spec: 'Палец Ø21 мм · Момент шатуна 45 Н·м + 90°', desc: 'Работает в противофазе для уравновешивания инерционных сил второго порядка.', exp: [0.95, 0.35, 0], mat: 'bright_alum' },
    part_piston_03: { name: 'Поршень №3 с кольцами и шатуном', cat: 'КШМ', spec: 'Зазор колец 0.25–0.40 мм · Кованый Al-Si', desc: 'Движется в фазе с поршнем №2: порядок работы цилиндров 1-3-4-2.', exp: [0.95, 0.35, 0], mat: 'bright_alum' },
    part_piston_04: { name: 'Поршень №4 с кольцами и шатуном', cat: 'КШМ', spec: 'Палец Ø21 мм · Момент шатуна 45 Н·м + 90°', desc: 'Движется в фазе с поршнем №1 и уравновешивает силы инерции первого порядка.', exp: [0.95, 0.35, 0], mat: 'bright_alum' },
    part_crankshaft: { name: 'Коленчатый вал с противовесами', cat: 'КШМ', spec: 'Кованая сталь 42CrMo4 · Биение ≤ 0.03 мм', desc: 'Преобразует возвратно-поступательное движение поршней во вращение трансмиссии.', exp: [0, 0.05, 0], mat: 'machined_steel' },
    // mech-turbo.glb
    part_air_intake: { name: 'Впускной патрубок и фильтр', cat: 'Наддув', spec: 'Подача холодного воздуха · Ø76 мм', desc: 'Направляет очищенный воздух на вход компрессорного колеса турбины с минимальным сопротивлением.', exp: [-0.85, 0.35, 0.4], mat: 'anodized_blue' },
    part_compressor_housing: { name: 'Холодная улитка компрессора (Al)', cat: 'Наддув', spec: 'Наддув до 1.45 бар · A/R 0.60', desc: 'Литой алюминиевый корпус сжимает поступающий воздух и подаёт его в интеркулер.', exp: [-0.65, 0.2, 0], mat: 'bright_alum' },
    part_chra_cartridge: { name: 'Картридж турбины (CHRA) с валом', cat: 'Наддув', spec: 'До 160 000 об/мин · Масляный клин 3.5 бар', desc: 'Центральный корпус с подшипниками скольжения, водяным охлаждением и балансировкой ротора ≤ 0.5 г·мм.', exp: [0, 0.15, 0], mat: 'machined_steel' },
    part_turbine_housing: { name: 'Горячая улитка турбины (Чугун)', cat: 'Выпуск', spec: 't° газов до 950°C · Нирезист Ni-Resist', desc: 'Принимает энергию выхлопных газов для раскрутки вала турбины. При высокой нагрузке раскаляется докрасна.', exp: [0.75, 0.2, 0], mat: 'hot_iron' },
    part_wastegate_actuator: { name: 'Актуатор вестгейта (Байпас)', cat: 'Регулировка', spec: 'Давление открытия 0.8–1.2 бар · ШИМ N75', desc: 'Сбрасывает избыток выхлопных газов мимо турбины для точного контроля наддува и защиты от передува.', exp: [0.3, 0.85, 0.35], mat: 'brass_gold' },
    part_intercooler: { name: 'Интеркулер охлаждения наддува', cat: 'Охлаждение', spec: 'Снижение t° воздуха на 50–70°C · Al Tube&Fin', desc: 'Охлаждает сжатый турбиной воздух для повышения плотности заряда и защиты от детонации.', exp: [0, -0.65, 0.65], mat: 'cast_alum' },
    // mech-transmission.glb
    part_bell_housing: { name: 'Картер сцепления (Колокол КПП)', cat: 'Трансмиссия', spec: 'Литой алюминий AlSi9Cu3 · Момент 65 Н·м', desc: 'Соединяет коробку передач с блоком двигателя и закрывает маховик со сцеплением.', exp: [0, 0.45, 0.85], isShell: true, mat: 'cast_alum' },
    part_input_shaft: { name: 'Первичный (ведущий) вал КПП', cat: 'Трансмиссия', spec: 'Шлицевое соединение · Масло 75W-90 GL-4', desc: 'Принимает крутящий момент от ведомого диска сцепления и передаёт его на блок шестерён.', exp: [-0.65, 0.25, 0.45], mat: 'machined_steel' },
    part_synchro_hub: { name: 'Муфта и синхронизатор передач', cat: 'Трансмиссия', spec: 'Латунные кольца · Износ зазора ≤ 0.5 мм', desc: 'Выравнивает угловые скорости шестерён за счёт трения конусных колец для безударного переключения.', exp: [0, 0.65, 0], mat: 'brass_gold' },
    part_output_shaft: { name: 'Вторичный (ведомый) вал с шестернями', cat: 'Трансмиссия', spec: 'Косозубые шестерни · Прямая/повышающая', desc: 'Передаёт преобразованный крутящий момент на главную пару и межосевой дифференциал Quattro.', exp: [0.65, 0.25, -0.25], mat: 'machined_steel' },
    part_differential: { name: 'Межколёсный дифференциал', cat: 'Привод', spec: 'Главная пара 3.91 · Сателлиты конические', desc: 'Позволяет ведущим колёсам вращаться с разными скоростями в поворотах без проскальзывания шин.', exp: [0, -0.2, -0.85], mat: 'bright_alum' },
    part_gearbox_pan: { name: 'Поддон КПП с магнитом стружки', cat: 'Смазка', spec: 'Объём масла 2.4 л · Магнитный уловитель', desc: 'Собирает трансмиссионное масло и улавливает металлическую микростружку износа шестерён.', exp: [0, -0.8, 0], mat: 'anodized_dark' },
    // mech-brakes.glb
    part_wheel_hub: { name: 'Ступица колеса с подшипником', cat: 'Ходовая', spec: '5×112 мм · Болт ступицы 200 Н·м + 180°', desc: 'Опорный узел вращения колеса на поворотном кулаке с магнитным энкодером ABS.', exp: [-0.75, 0, 0], mat: 'machined_steel' },
    part_brake_rotor: { name: 'Вентилируемый тормозной диск RS', cat: 'Тормоза', spec: 'Ø 380 мм · Биение ≤ 0.05 мм · Мин. толщина 34 мм', desc: 'Перфорированный чугунный диск с направленной вентиляцией, рассеивающий энергию торможения в тепло.', exp: [0, 0, 0], mat: 'machined_steel' },
    part_brake_pads: { name: 'Тормозные колодки (Фрикционные)', cat: 'Тормоза', spec: 'Мин. остаток 3 мм · Датчик износа 12В', desc: 'Прижимаются поршнями суппорта к диску, создавая тормозной момент без фейдинга до 600°C.', exp: [0.35, 0.55, 0.35], mat: 'anodized_dark' },
    part_caliper_body: { name: '6-поршневой суппорт', cat: 'Тормоза', spec: '6 поршней · DOT-4 · Давление до 120 бар', desc: 'Моноблочный алюминиевый суппорт преобразует давление жидкости в равномерный прижим колодок.', exp: [0.65, 0.45, 0.2], mat: 'rs_red' },
    part_caliper_bolts: { name: 'Направляющие и болты крепления суппорта', cat: 'Крепёж', spec: 'Момент 115 Н·м · Синий фиксатор резьбы', desc: 'Надёжно фиксируют скобу и корпус суппорта на поворотном кулаке.', exp: [0.95, 0.65, 0.3], mat: 'bright_alum' },
    part_abs_line: { name: 'Армированный шланг и датчик ABS', cat: 'Гидравлика / ABS', spec: 'Тефлон PTFE · Импульсный датчик Холла', desc: 'Подаёт тормозную жидкость без раздутия шланга и считывает скорость колеса для ABS/ESP.', exp: [0.55, 0.85, -0.45], mat: 'anodized_blue' },
    part_master_cylinder: { name: 'Главный тормозной цилиндр (ГТЦ)', cat: 'Гидравлика', spec: 'Двухконтурная диагональная схема · DOT-4', desc: 'Создаёт давление в обоих контурах тормозной системы при нажатии педали тормоза.', exp: [-0.55, 0.85, -0.55], mat: 'cast_alum' },
    // mech-suspension.glb
    part_strut_top_mount: { name: 'Верхняя опора стойки с подшипником', cat: 'Подвеска', spec: 'Опорный подшипник · 3 болта 40 Н·м', desc: 'Крепит амортизационную стойку к стакану кузова и обеспечивает плавный поворот стойки.', exp: [0, 1.05, 0], mat: 'anodized_dark' },
    part_coil_spring: { name: 'Винтовая пружина RS Sport', cat: 'Подвеска', spec: 'Пружинная сталь 55CrSi · Прогрессивный шаг', desc: 'Воспринимает вес кузова и сглаживает неровности дорожного покрытия.', exp: [0, 0.55, 0.35], mat: 'rs_red' },
    part_shock_absorber: { name: 'Газомасляный амортизатор (Bilstein)', cat: 'Подвеска', spec: 'Двухтрубный · Газ N₂ 25 бар', desc: 'Гасит вертикальные раскачивания пружины, сохраняя постоянный контакт шины с дорогой.', exp: [0, 0.2, -0.25], mat: 'anodized_blue' },
    part_control_arm: { name: 'Нижний поперечный рычаг подвески', cat: 'Подвеска', spec: 'Кованый алюминий · Сайлентблоки 70 Н·м + 90°', desc: 'Удерживает геометрию развала-схождения и воспринимает боковые нагрузки в поворотах.', exp: [0, -0.65, 0.2], mat: 'cast_alum' },
    part_ball_joint: { name: 'Шаровая опора поворотного кулака', cat: 'Подвеска', spec: 'Люфт 0 мм · Неопреновый пыльник', desc: 'Шарнирное соединение рычага и кулака, обеспечивающее свободный поворот и ход колеса.', exp: [0.55, -0.55, 0.35], mat: 'machined_steel' },
    part_steering_rack: { name: 'Рулевая рейка с ЭУР (EPS)', cat: 'Рулевое', spec: 'Электроусилитель 48В · Переменный шаг', desc: 'Преобразует вращение рулевого вала в линейное перемещение рулевых тяг с адаптивным усилием.', exp: [-0.55, -0.45, -0.65], mat: 'anodized_dark' },
    part_tie_rod: { name: 'Рулевая тяга и наконечник', cat: 'Рулевое', spec: 'Регулировка схождения +0°08′ ± 0°05′', desc: 'Передаёт усилие от рулевой рейки на поворотный кулак колеса.', exp: [0.65, -0.25, -0.55], mat: 'machined_steel' }
  };

  const SUB_VIEWS = [
    { id: 'car', label: 'Corvette C8', glb: 'assets/models/real/corvette-c8.glb' },
    { id: 'engine', modes: ['automechanic'], label: 'ДВС 1.8 R4', glb: 'assets/models/mech-cylinder.glb', title: 'ДВС Toyota 1ZZ-FE 1.8 DOHC · Разборка', sub: 'Реальная CAD-модель: 209 деталей — блок, ГБЦ, ГРМ, КШМ, смазка, навесное и весь крепёж', switchLabel: 'Вращение КШМ и валов', sliderLabel: 'Обороты ДВС', hasXray: true },
    { id: 'turbo', modes: ['automechanic'], label: 'Турбина', glb: 'assets/models/mech-turbo.glb', title: 'Турбокомпрессор и впуск', sub: 'Горячая/холодная улитки, картридж CHRA, вестгейт и интеркулер', switchLabel: 'Вращение ротора CHRA', sliderLabel: 'Нагрузка / Наддув', hasXray: false },
    { id: 'gearbox', modes: ['automechanic'], label: 'КПП', glb: 'assets/models/mech-transmission.glb', title: '5-ст. МКПП и привод колеса · Разборка', sub: 'Реальная CAD-модель: валы, шестерни 1–5, синхронизаторы, вилки, дифференциал, ШРУСы, тормоз и стойка', switchLabel: 'Вращение валов КПП', sliderLabel: 'Передача / Скорость', hasXray: true },
    { id: 'brakes', modes: ['automechanic'], label: 'Тормоза', glb: 'assets/models/mech-brakes.glb', title: 'Дисковый тормоз и ступица · Разборка', sub: 'Реальная CAD-модель: диск со ступицей, суппорт с поршнем, 4 колодки и поворотный кулак (колесо снято)', switchLabel: 'Вращение диска', sliderLabel: 'Нажатие педали', hasXray: false },
    { id: 'suspension', modes: ['automechanic'], label: 'Подвеска', glb: 'assets/models/mech-suspension.glb', title: 'Передняя подвеска МакФерсон · Разборка', sub: 'Реальная CAD-модель: стойка с амортизатором, пружина, кулак, шаровая, ступица, тормоз и колесо', switchLabel: 'Тест хода стойки', sliderLabel: 'Нагрузка дороги', hasXray: false },
    { id: 'exhaust', modes: ['automechanic'], label: 'Выхлоп', glb: 'assets/models/real/exhaust-manifold-421.glb', title: 'Выпускная система · Разборка', sub: 'Реальные CAD-модели: коллектор 4-2-1, каталитический нейтрализатор с сотами, глушители и насадки', switchLabel: 'Поток выхлопных газов', sliderLabel: 'Обороты / расход газов', hasXray: true },
    { id: 'battery', modes: ['autoelectric'], label: 'АКБ', title: 'Аккумулятор 12 В в разрезе', sub: 'Банки, пластины PbO₂/Pb, сепараторы, электролит, клеммы и мультиметр на выводах', switchLabel: 'Ток в проводах', sliderLabel: 'Ток нагрузки', hasXray: true },
    { id: 'starter', modes: ['autoelectric'], label: 'Стартер', title: 'Стартер 12 В · Разборка', sub: 'Реальная CAD-модель: втягивающее реле, бендикс, корпус привода, электродвигатель, щёточный узел', switchLabel: 'Прокрутка стартера', sliderLabel: 'Нагрузка (компрессия)', hasXray: true },
    { id: 'alternator', modes: ['autoelectric'], label: 'Генератор', title: 'Генератор 14 В · Разборка', sub: 'Реальная CAD-модель: шкив, крышки, статор с обмотками, ротор с контактными кольцами, диодный мост и регулятор', switchLabel: 'Вращение ротора', sliderLabel: 'Обороты / нагрузка сети', hasXray: true },
    { id: 'ignition', modes: ['autoelectric'], label: 'Зажигание', title: 'Зажигание COP: катушки и свечи', sub: '4 индивидуальные катушки, наконечники, свечи в разрезе ГБЦ · искра по порядку 1-3-4-2', switchLabel: 'Искрообразование', sliderLabel: 'Обороты', hasXray: true },
    { id: 'scope', modes: ['autoelectric'], label: 'Осциллограф', title: 'Осциллограф, мультиметр и ДПКВ', sub: 'Живая осциллограмма датчика коленвала на экране · задающий диск 60-2', switchLabel: 'Вращение диска 60-2', sliderLabel: 'Обороты', hasXray: false },
    { id: 'relays', modes: ['autoelectric'], label: 'Реле', title: 'Реле, предохранители и цепь фары', sub: 'Монтажный блок, реле ISO в разрезе (30 · 85 · 86 · 87), предохранитель F12, фара H7 и контрольная лампа', switchLabel: 'Выключатель фар', sliderLabel: 'Яркость / ток нагрузки', hasXray: true },
    { id: 'can', modes: ['autoelectric'], label: 'CAN / OBD', title: 'Шина CAN, разъём OBD-II и LIN', sub: 'ECM, ABS, BCM и панель приборов на витой паре · терминаторы 120 Ом · сканер с живым экраном · LIN к двери', switchLabel: 'Команды по LIN', sliderLabel: 'Экран сканера: коды → CAN → LIN', hasXray: false },
    { id: 'safety', modes: ['autoelectric'], label: 'ABS / SRS', title: 'Датчик ABS, гидроблок и подушка безопасности', sub: 'Ступица с магнитным кольцом 48 полюсов, активный датчик 7/14 мА, блок ABS, руль с подушкой, спиральный кабель и блок SRS', switchLabel: 'Вращение колеса', sliderLabel: 'Скорость (выше 80 % — работа ABS)', hasXray: true },
    { id: 'lighting', modes: ['autoelectric'], label: 'Свет / ШИМ', title: 'LED-оптика и ШИМ от блока кузова', sub: 'LED-фара: ДХО, проекторы, бегущий поворотник · задний фонарь · BCM · осциллограф на выходе', switchLabel: 'ДХО (выкл — ближний)', sliderLabel: 'Скважность ШИМ', hasXray: true },
    { id: 'immo', modes: ['autoelectric'], label: 'Иммобилайзер', title: 'Иммобилайзер и бесключевой доступ', sub: 'Смарт-ключ с транспондером, кнопка Start с катушкой, LF-антенны 125 кГц, приёмник 433 МГц, иммобилайзер и ECM', switchLabel: 'Ключ рядом с машиной', sliderLabel: 'Справа — севшая батарейка ключа', hasXray: true },
    { id: 'hv', modes: ['autoelectric'], label: 'HV 400 В', title: 'Высоковольтная система электромобиля', sub: 'Тяговая батарея, сервисный разъём, PDU, инвертор, DC-DC и оранжевые кабели', switchLabel: 'Поток энергии', sliderLabel: 'Мощность', hasXray: false },
  ];

  function createAutomotivePBR(T, preset) {
    switch (preset) {
      case 'machined_steel':
        return new T.MeshStandardMaterial({ color: 0xdbe4ee, metalness: 0.92, roughness: 0.18 });
      case 'bright_alum':
        return new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.24 });
      case 'cast_alum':
        return new T.MeshStandardMaterial({ color: 0xb8c4d0, metalness: 0.72, roughness: 0.36 });
      case 'cast_iron':
        return new T.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.48 });
      case 'hot_iron':
        return new T.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.42, emissive: 0xdc2626, emissiveIntensity: 0.12 });
      case 'rs_red':
        return new T.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.48, roughness: 0.2 });
      case 'brass_gold':
        return new T.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.24 });
      case 'copper_gasket':
        return new T.MeshStandardMaterial({ color: 0xb45309, metalness: 0.88, roughness: 0.3 });
      case 'anodized_blue':
        return new T.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.65, roughness: 0.26 });
      case 'anodized_dark':
        return new T.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.38 });
      default:
        return null;
    }
  }

  function makeTube(T, pts, radius, color, emissive) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.TubeGeometry(curve, 32, radius, 10, false);
    const mat = new T.MeshStandardMaterial({
      color,
      roughness: 0.28,
      metalness: 0.65,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? 0.4 : 0
    });
    return { mesh: new T.Mesh(geo, mat), curve };
  }

  function makeStandPedestal(T, root) {
    const stand = new T.Group();
    const base = new T.Mesh(
      new T.CylinderGeometry(1.18, 1.32, 0.12, 48),
      new T.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 })
    );
    base.position.set(0, 0.06, 0);
    stand.add(base);
    const rim = new T.Mesh(
      new T.TorusGeometry(1.18, 0.015, 10, 48),
      new T.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85, roughness: 0.2 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.122, 0);
    stand.add(rim);
    const post = new T.Mesh(
      new T.CylinderGeometry(0.08, 0.11, 0.32, 20),
      new T.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25 })
    );
    post.position.set(0, 0.26, 0);
    post.name = 'stand_post';
    stand.add(post);
    root.add(stand);
    return stand;
  }

  function buildAutoModule(mode) {
    const VIEWS = SUB_VIEWS.filter((v) => !v.modes || v.modes.includes(mode));
    let apiRef = null;
    let viewMode = 'car';
    let paintId = 'rosso';
    let showCurrent = mode === 'autoelectric';
    let lightsOn = true;
    let motionOn = true;
    let xrayLocal = false;
    let loadFactor = 0.45; // 0..1 live RPM / Boost / Pedal / Road Load slider
    let bodyPaintMats = [];
    let lightMats = [];
    let hotTurboMat = null;
    let brakeRotorMat = null;
    let currentParticles = [];
    let currentCurves = [];
    let rotatingObjects = [];
    let bouncingObjects = [];
    let lastCadView = null; // камера, наведённая на текущую CAD-сборку
    let realCtl = null; // кинематика реальной CAD-модели (AMKMechReal)

    function applyPaint(id) {
      paintId = id;
      const pc = PAINT_COLORS.find(c => c.id === id) || PAINT_COLORS[0];
      bodyPaintMats.forEach(m => {
        m.color.setHex(pc.hex);
        m.needsUpdate = true;
      });
    }

    function applyLights() {
      lightMats.forEach(m => {
        m.emissiveIntensity = lightsOn ? 1.45 : 0.05;
        m.needsUpdate = true;
      });
    }

    function getLiveTelemetry(sv) {
      const f = loadFactor;
      if (sv.id === 'engine') {
        const rpm = motionOn ? Math.round(850 + f * 5650) : 0;
        const oil = motionOn ? (1.8 + f * 3.1).toFixed(1) : '0.0';
        return { k1: 'Обороты ДВС', v1: `${rpm} об/мин`, k2: 'Давление масла', v2: `${oil} бар · OK` };
      }
      if (sv.id === 'turbo') {
        const krpm = motionOn ? Math.round(28 + f * 132) : 0;
        const boost = motionOn ? (0.1 + f * 1.35).toFixed(2) : '0.00';
        const egt = motionOn ? Math.round(420 + f * 510) : 45;
        return { k1: 'Наддув / Ротор', v1: `${boost} бар · ${krpm}k об`, k2: 't° газов (EGT)', v2: `${egt}°C · ΔT -58°C` };
      }
      if (sv.id === 'gearbox') {
        const gear = Math.min(6, Math.max(1, Math.round(1 + f * 5)));
        const ratios = ['3.66', '2.05', '1.42', '1.06', '0.84', '0.68'];
        return { k1: 'Передача / Пара', v1: `${gear}-я · i=${ratios[gear - 1]}`, k2: 'Главная пара', v2: '3.91 · Quattro' };
      }
      if (sv.id === 'brakes') {
        const bar = Math.round(f * 120);
        const temp = Math.round(65 + f * 360);
        return { k1: 'Давление DOT-4', v1: `${bar} бар · 6 поршн.`, k2: 't° диска Ø380', v2: `${temp}°C · ABS OK` };
      }
      if (sv.id === 'exhaust') {
        const egt = motionOn ? Math.round(380 + f * 520) : 40;
        const cat = motionOn ? Math.round(egt * 0.82) : 40;
        return { k1: 't° газов в коллекторе', v1: `${egt}°C`, k2: 'Катализатор', v2: `${cat}°C · ${cat >= 300 ? 'работает' : 'прогрев'}` };
      }
      if (sv.id === 'battery') {
        const amps = motionOn ? Math.round(5 + f * 195) : 0;
        const volts = (12.65 - f * 1.9).toFixed(2);
        return { k1: 'Ток нагрузки', v1: `${amps} А`, k2: 'Напряжение на клеммах', v2: `${volts} В` };
      }
      if (sv.id === 'ignition') {
        const rpm = motionOn ? Math.round(800 + f * 5200) : 0;
        return { k1: 'Обороты / порядок', v1: `${rpm} об/мин · 1-3-4-2`, k2: 'Вторичное напряжение', v2: `${Math.round(18 + f * 14)} кВ` };
      }
      if (sv.id === 'scope') {
        const rpm = motionOn ? Math.round(300 + f * 5700) : 0;
        return { k1: 'Сигнал ДПКВ', v1: `${(0.6 + f * 9).toFixed(1)} В пик · ${rpm} об/мин`, k2: 'Частота зубьев', v2: `${Math.round(rpm / 60 * 60)} Гц` };
      }
      if (sv.id === 'relays') {
        const amps = motionOn ? (4.2 * (0.3 + f * 0.7)).toFixed(1) : '0.0';
        return { k1: 'Ток через 30 → 87', v1: `${amps} А · F12 15 А`, k2: 'Обмотка 85–86', v2: motionOn ? '0,16 А · реле ВКЛ' : 'обесточена' };
      }
      if (sv.id === 'can') {
        const scr = f < 0.34 ? 'коды и данные' : (f < 0.67 ? 'CAN-H / CAN-L' : 'LIN');
        return { k1: 'Шина CAN', v1: '500 кбит/с · 60 Ом', k2: 'Экран сканера', v2: `${scr}${motionOn ? ' · LIN активна' : ''}` };
      }
      if (sv.id === 'safety') {
        const kmh = motionOn ? Math.round(5 + f * 115) : 0;
        return { k1: 'Скорость колеса', v1: `${kmh} км/ч · ${Math.round(kmh * 48 / 3.6 / 1.95)} Гц`, k2: 'ABS', v2: motionOn && f > 0.8 ? 'регулирование' : 'ожидание' };
      }
      if (sv.id === 'lighting') {
        const duty = Math.round(5 + f * 95);
        return { k1: 'Режим', v1: motionOn ? `ДХО · ШИМ ${duty} %` : 'Ближний · 100 %', k2: 'Среднее напряжение', v2: `${(motionOn ? duty / 100 * 13.8 : 13.8).toFixed(1)} В` };
      }
      if (sv.id === 'immo') {
        const where = !motionOn ? 'вне машины' : (f > 0.66 ? 'у кнопки Start' : 'в салоне');
        return { k1: 'Ключ', v1: where, k2: 'Запуск', v2: motionOn ? 'разрешён' : 'запрещён' };
      }
      if (sv.id === 'hv') {
        const kw = motionOn ? Math.round(f * 150) : 0;
        return { k1: 'Мощность / ток', v1: `${kw} кВт · ${Math.round(kw * 1000 / 380)} А`, k2: 'Напряжение HV', v2: '380 В DC · изоляция OK' };
      }
      if (sv.id === 'starter') {
        const amps = motionOn ? Math.round(110 + f * 140) : 0;
        const volts = motionOn ? (11.2 - f * 1.6).toFixed(1) : '12.6';
        return { k1: 'Ток прокрутки', v1: `${amps} А`, k2: 'Напряжение АКБ', v2: `${volts} В · ${Number(volts) >= 9.6 ? 'норма' : 'просадка'}` };
      }
      if (sv.id === 'alternator') {
        const rpm = motionOn ? Math.round(2000 + f * 12000) : 0;
        const amps = motionOn ? Math.round(18 + f * 112) : 0;
        const volts = motionOn ? (14.6 - f * 0.55).toFixed(1) : '12.4';
        return { k1: 'Ротор / ток отдачи', v1: `${rpm} об/мин · ${amps} А`, k2: 'Напряжение сети', v2: `${volts} В · ${motionOn ? 'заряд' : 'АКБ'}` };
      }
      if (sv.id === 'suspension') {
        const travel = Math.round(15 + f * 55);
        return { k1: 'Ход стойки', v1: `±${travel} мм · N₂`, k2: 'Развал / Схожд.', v2: '-0°45′ / +0°08′' };
      }
      return { k1: 'Платформа', v1: 'Corvette C8 · V8 6.2', k2: 'Сетка 3D', v2: '263 683 полиг.' };
    }

    function updateLiveTelemetryDOM() {
      const sv = VIEWS.find(x => x.id === viewMode) || SUB_VIEWS[0];
      if (sv.id === 'car') return;
      const tel = getLiveTelemetry(sv);
      const v1 = document.getElementById('s3d-tel-v1');
      const v2 = document.getElementById('s3d-tel-v2');
      if (v1) v1.textContent = tel.v1;
      if (v2) v2.textContent = tel.v2;
      if (hotTurboMat) {
        hotTurboMat.emissiveIntensity = motionOn ? (0.08 + loadFactor * 1.15) : 0.02;
      }
      if (brakeRotorMat) {
        brakeRotorMat.emissive.setHex(0xea580c);
        brakeRotorMat.emissiveIntensity = loadFactor > 0.55 ? (loadFactor - 0.55) * 1.1 : 0;
      }
    }

    function renderPanel() {
      if (!apiRef) return;
      const body = apiRef.getPanelBody();
      const isCar = viewMode === 'car';

      const subTabsHtml = `
        <div class="s3d-sec-label"><span>Стенд и агрегаты (${VIEWS.length} 3D-моделей)</span></div>
        <div class="s3d-tray">
          ${VIEWS.map(sv => `<button type="button" class="s3d-tray-btn ${viewMode === sv.id ? 'is-active' : ''}" data-cad-view="${sv.id}">${sv.label}</button>`).join('')}
        </div>
      `;

      const sv = VIEWS.find(x => x.id === viewMode) || SUB_VIEWS[0];
      const tel = getLiveTelemetry(sv);

      const ctrlHtml = isCar ? `
        <div class="s3d-ctrl-card">
          <div class="s3d-ctrl-row">
            <span>Цвет кузова</span>
            <div class="s3d-swatches">
              ${PAINT_COLORS.map(c => `<button type="button" class="s3d-swatch ${paintId === c.id ? 'is-active' : ''}" style="background:#${c.hex.toString(16).padStart(6, '0')};" data-car-paint="${c.id}" title="${c.label}" aria-label="${c.label}"></button>`).join('')}
            </div>
          </div>
          <div class="s3d-ctrl-row">
            <span>Оптика LED / ДХО</span>
            <button type="button" class="s3d-switch ${lightsOn ? 'is-on' : ''}" id="s3d-cad-lights" role="switch" aria-checked="${lightsOn}" aria-label="Фары LED"></button>
          </div>
          <div class="s3d-ctrl-row">
            <span>Поток тока 12В / CAN</span>
            <button type="button" class="s3d-switch ${showCurrent ? 'is-on' : ''}" id="s3d-cad-curr" role="switch" aria-checked="${showCurrent}" aria-label="Показать ток 12В и CAN"></button>
          </div>
          <div class="s3d-ctrl-row">
            <span>Прозрачный кузов (Рентген)</span>
            <button type="button" class="s3d-switch ${xrayLocal ? 'is-on' : ''}" id="s3d-cad-xray" role="switch" aria-checked="${xrayLocal}" aria-label="Прозрачный кузов"></button>
          </div>
        </div>
      ` : `
        <div class="s3d-telemetry-grid">
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${tel.k1}</span>
            <span class="s3d-tel-v" id="s3d-tel-v1">${tel.v1}</span>
          </div>
          <div class="s3d-tel-box">
            <span class="s3d-tel-k">${tel.k2}</span>
            <span class="s3d-tel-v" id="s3d-tel-v2">${tel.v2}</span>
          </div>
        </div>
        <div class="s3d-ctrl-card">
          <div class="s3d-ctrl-row">
            <span>${sv.switchLabel || 'Анимация работы'}</span>
            <button type="button" class="s3d-switch ${motionOn ? 'is-on' : ''}" id="s3d-cad-motion" role="switch" aria-checked="${motionOn}" aria-label="${sv.switchLabel || 'Анимация работы'}"></button>
          </div>
          <div class="s3d-ctrl-row" style="gap:0.75rem;">
            <span style="white-space:nowrap;">${sv.sliderLabel || 'Нагрузка'}</span>
            <input type="range" id="s3d-cad-load" min="0" max="100" value="${Math.round(loadFactor * 100)}" style="flex:1;accent-color:#0ea5e9;cursor:pointer;" aria-label="${sv.sliderLabel || 'Нагрузка'}">
          </div>
          ${sv.hasXray ? `
          <div class="s3d-ctrl-row">
            <span>Прозрачный корпус (Рентген)</span>
            <button type="button" class="s3d-switch ${xrayLocal ? 'is-on' : ''}" id="s3d-cad-xray" role="switch" aria-checked="${xrayLocal}" aria-label="Прозрачный корпус"></button>
          </div>` : ''}
        </div>
      `;

      apiRef.renderDefaultInspector(body, { topHtml: subTabsHtml + ctrlHtml });

      body.querySelectorAll('[data-cad-view]').forEach(btn => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-cad-view');
          if (next !== viewMode) {
            viewMode = next;
            xrayLocal = false;
            apiRef.loadProfession(mode);
          }
        });
      });

      body.querySelectorAll('[data-car-paint]').forEach(btn => {
        btn.addEventListener('click', () => {
          applyPaint(btn.getAttribute('data-car-paint'));
          renderPanel();
        });
      });

      const lBtn = document.getElementById('s3d-cad-lights');
      if (lBtn) lBtn.addEventListener('click', () => {
        lightsOn = !lightsOn;
        applyLights();
        renderPanel();
      });

      const cBtn = document.getElementById('s3d-cad-curr');
      if (cBtn) cBtn.addEventListener('click', () => {
        showCurrent = !showCurrent;
        currentParticles.forEach(p => { p.mesh.visible = showCurrent; });
        renderPanel();
      });

      const mBtn = document.getElementById('s3d-cad-motion');
      if (mBtn) mBtn.addEventListener('click', () => {
        motionOn = !motionOn;
        updateLiveTelemetryDOM();
        renderPanel();
      });

      const loadInp = document.getElementById('s3d-cad-load');
      if (loadInp) loadInp.addEventListener('input', () => {
        loadFactor = Number(loadInp.value) / 100;
        updateLiveTelemetryDOM();
      });

      const xBtn = document.getElementById('s3d-cad-xray');
      if (xBtn) xBtn.addEventListener('click', () => {
        xrayLocal = !xrayLocal;
        apiRef.setXRay(xrayLocal);
        renderPanel();
      });
    }

    function mountFullCar(api) {
      const T = api.THREE;
      const root = api.root;
      let disposed = false;

      api.setBadge(mode === 'autoelectric'
        ? 'Автоэлектрика · Corvette C8 · Проводка 12 В и CAN'
        : 'Автомеханика · Corvette C8 · Разборка по узлам');
      api.setPanelHeader(
        mode === 'autoelectric' ? 'Corvette C8 · Автоэлектрика' : 'Corvette C8 · Автомеханика',
        '3D-модель: Haris3D, Sketchfab · CC BY 4.0 · Кузов, двери, салон, мотор V8 за сиденьями, колёса, тормоза и проводка'
      );

      // Жгуты 12В / CAN под кузовом (наглядный ток для автоэлектрики)
      const pipesGrp = new T.Group();
      const cableDefs = [
        { pts: [[0.42, 0.42, 1.95], [0.5, 0.3, 0.25], [0.3, 0.55, -1.9]], r: 0.014, col: 0xef4444, em: 0xdc2626 }, // +12V
        { pts: [[-0.42, 0.42, 1.95], [-0.5, 0.3, 0.25], [-0.3, 0.55, -1.9]], r: 0.012, col: 0x38bdf8, em: 0x0284c7 } // CAN
      ];
      cableDefs.forEach((cd) => {
        const res = makeTube(T, cd.pts, cd.r, cd.col, cd.em);
        pipesGrp.add(res.mesh);
        currentCurves.push({ curve: res.curve, color: cd.col });
      });
      currentCurves.forEach((cc, idx) => {
        const mGeo = new T.SphereGeometry(0.028, 10, 10);
        const mMat = new T.MeshBasicMaterial({ color: cc.color });
        for (let k = 0; k < 2; k++) {
          const m = new T.Mesh(mGeo, mMat);
          m.visible = showCurrent;
          pipesGrp.add(m);
          currentParticles.push({ mesh: m, curve: cc.curve, phase: (idx * 0.22 + k * 0.5) % 1 });
        }
      });
      root.add(pipesGrp);
      api.registerPart({
        id: 'cad_pipes_wiring', name: 'Жгуты 12 В и шина CAN', category: 'Автоэлектрика · Проводка',
        spec: '+12 В · CAN 500 кбит/с',
        desc: 'Силовой провод и шина CAN идут вдоль днища от передних фар и блока предохранителей к заднему моторному отсеку.',
        group: pipesGrp, explodeVec: [0, -0.55, -0.35]
      });

      // «2019 Chevrolet Corvette C8 Stingray» by Hari Prasath R (Haris3D), Sketchfab, CC BY 4.0
      api.loadGLB('assets/models/real/corvette-c8.glb').then((gltfScene) => {
        if (disposed || !api.root) return;
        // В модели нос смотрит в −Z, в студии — в +Z
        gltfScene.rotation.y = Math.PI;
        gltfScene.updateMatrixWorld(true);
        const b0 = new T.Box3().setFromObject(gltfScene);
        const sz = b0.getSize(new T.Vector3());
        const scale = 4.63 / Math.max(sz.x, sz.y, sz.z, 0.01);
        gltfScene.scale.setScalar(scale);
        gltfScene.updateMatrixWorld(true);
        const b1 = new T.Box3().setFromObject(gltfScene);
        const c1 = b1.getCenter(new T.Vector3());
        gltfScene.position.set(-c1.x, -b1.min.y, -c1.z);
        gltfScene.updateMatrixWorld(true);

        const G = {};
        ['body', 'glass', 'lights', 'trim', 'cabin', 'wheels', 'brakes', 'suspension', 'engine', 'frunk', 'engine_lid', 'door_l', 'door_r']
          .forEach((k) => { G[k] = new T.Group(); root.add(G[k]); });

        const paint = new T.MeshPhysicalMaterial({ color: 0x717985, metalness: 0.62, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.06 });
        bodyPaintMats.push(paint);

        const meshes = [];
        gltfScene.traverse((o) => { if (o.isMesh) meshes.push(o); });
        // Имена узлов GLTFLoader приводит к виду с «_» вместо пробелов
        const nameOf = (o) => (o.name || '').replace(/_/g, ' ').toLowerCase();
        meshes.forEach((mesh) => {
          const n = nameOf(mesh);
          const chain = [];
          for (let p = mesh; p && p !== gltfScene; p = p.parent) chain.push(nameOf(p));
          const has = (re) => chain.some((x) => re.test(x));
          let g;
          if (/glass|windshield/.test(n)) g = /door glass/.test(n) ? (/^left/.test(n) ? G.door_l : G.door_r) : (/trunk glass/.test(n) ? G.engine_lid : G.glass);
          else if (has(/^right door|^right indicator \[?mirror/)) g = G.door_r;
          else if (has(/^left door|^left indicator \[?mirror/)) g = G.door_l;
          else if (/light|indicator/.test(n)) g = G.lights;
          else if (/brake caliper|brake disc/.test(n)) g = G.brakes;
          else if (has(/wheel$/) && !/steering/.test(n)) g = G.wheels;
          else if (/^frunk/.test(n)) g = G.frunk;
          else if (/^trunk/.test(n)) g = G.engine_lid;
          else if (/^6 ?2l|engine bay/.test(n)) g = G.engine;
          else if (/suspension/.test(n)) g = G.suspension;
          else if (/^interior|^steering wheel|^speedo|^roof interior/.test(n)) g = G.cabin;
          else if (/body color/.test(n)) g = G.body;
          else g = G.trim;

          if (/body color/.test(n)) {
            mesh.material = paint;
          } else if (g === G.lights && mesh.material) {
            mesh.material = mesh.material.clone();
            const red = /tail|brake light/.test(n);
            const amber = /indicator|turnlight/.test(n);
            mesh.material.emissive = new T.Color(red ? 0xef4444 : (amber ? 0xf59e0b : 0xe0f2fe));
            mesh.material.emissiveIntensity = lightsOn ? 1.45 : 0.05;
            lightMats.push(mesh.material);
          } else if (/brake caliper/.test(n)) {
            mesh.material = createAutomotivePBR(T, 'rs_red');
          }
          mesh.castShadow = true;
          g.attach(mesh);
        });

        applyPaint(paintId);
        applyLights();

        // Двери раздвигаем в свою сторону
        const sideOf = (grp) => Math.sign(new T.Box3().setFromObject(grp).getCenter(new T.Vector3()).x) || 1;
        const reg = (id, grp, name, category, spec, desc, explodeVec, isShell) => {
          if (!grp.children.length) return;
          api.registerPart({ id, name, category, spec, desc, group: grp, explodeVec, isShell: !!isShell });
        };
        reg('c8_body', G.body, 'Кузов Corvette C8', 'Кузов (экстерьер)', '4,63 м · Стеклопластик и углепластик · Прозрачный лак', 'Кузов среднемоторного спорткара. Снимите его или включите «Рентген», чтобы увидеть салон, мотор за спинками сидений и подвеску.', [0, 1.55, 0], true);
        reg('c8_door_l', G.door_l, 'Левая дверь', 'Кузов · Двери', 'Бескаркасное стекло · Электрозамок', 'Дверь с зеркалом, обивкой и стеклом. Электрический замок открывается кнопкой — без механической ручки.', [sideOf(G.door_l) * 1.05, 0.15, 0], true);
        reg('c8_door_r', G.door_r, 'Правая дверь', 'Кузов · Двери', 'Бескаркасное стекло · Электрозамок', 'Дверь с зеркалом, обивкой и стеклом.', [sideOf(G.door_r) * 1.05, 0.15, 0], true);
        reg('c8_frunk', G.frunk, 'Крышка переднего багажника (frunk)', 'Кузов · Крышки', 'Спереди нет мотора — там багажник', 'У среднемоторной машины спереди багажник, а не двигатель.', [0, 0.85, 0.55], true);
        reg('c8_engine_lid', G.engine_lid, 'Крышка моторного отсека со стеклом', 'Кузов · Крышки', 'Стекло — двигатель видно снаружи', 'Задняя крышка открывает моторный отсек и багажник за ним.', [0, 1.05, -0.65], true);
        reg('c8_glass', G.glass, 'Остекление (лобовое и заднее)', 'Кузов · Стёкла', 'Триплекс', 'Лобовое и заднее стёкла.', [0, 1.95, 0.15], true);
        reg('c8_lights', G.lights, 'Фары, ДХО, поворотники и фонари', 'Автоэлектрика · Оптика', '12 В · LED', 'Головной свет, дневные огни, указатели поворота, стоп-сигналы и свет заднего хода. Включаются переключателем «Оптика».', [0, 0.6, 1.35]);
        reg('c8_trim', G.trim, 'Обвес, решётки, днище и эмблемы', 'Аэродинамика', 'Сплиттер, диффузор, воздухозаборники', 'Решётки радиаторов, боковые воздухозаборники охлаждения мотора, зеркала, днище и эмблемы.', [0, 0.45, 0.95], true);
        reg('c8_cabin', G.cabin, 'Салон: сиденья, торпедо, руль, приборы', 'Интерьер', 'Цифровая панель приборов', 'Двухместный салон с рулём, приборной панелью и сиденьями.', [0, 0.95, 0.15]);
        reg('c8_engine', G.engine, 'Двигатель 6.2 V8 LT2 и моторный отсек', 'Автомеханика · Двигатель', '495 л.с. · 637 Н·м · Сухой картер', 'Двигатель стоит за спинками сидений, перед задней осью — среднемоторная компоновка. Устройство ДВС по деталям — во вкладке «ДВС».', [0, 1.3, -0.55]);
        reg('c8_wheels', G.wheels, 'Колёса и шины (4 шт.)', 'Колёса и шины', 'Спереди 245/35 R19 · Сзади 305/30 R20', 'Колёса разного размера: задние шире — они ведущие. Снимите колёса, чтобы увидеть тормоза.', [0, -0.35, 0.65]);
        reg('c8_brakes', G.brakes, 'Тормозные диски и суппорты', 'Автомеханика · Тормоза', 'Брембо · 4 поршня спереди', 'Тормозные механизмы четырёх колёс (разборка до колодок — во вкладке «Тормоза»).', [0, -0.15, 0.35]);
        reg('c8_suspension', G.suspension, 'Подвеска и рычаги', 'Автомеханика · Ходовая', 'Двойные поперечные рычаги', 'Рычаги и амортизаторы передней и задней подвески (разборка — во вкладке «Подвеска»).', [0, -0.45, 0.15]);

        if (mode === 'autoelectric') {
          xrayLocal = true;
          api.setXRay(true);
        }
        // Проводка строится раньше, чем загружается машина, и регистрируется первой.
        // В карточке по умолчанию должна быть сама машина: в автоэлектрике — оптика, в механике — кузов.
        const firstId = mode === 'autoelectric' ? 'c8_lights' : 'c8_body';
        if (api.parts.some((p) => p.id === firstId)) api.selectPart(firstId, false);
        renderPanel();
      }).catch((e) => console.warn('[studio3d-auto] Corvette C8:', e));

      api.setCameraView([4.3, 2.15, 4.3], [0, 0.65, 0]);
      return () => { disposed = true; };
    }

    function mountCadAssembly(api, subView) {
      const T = api.THREE;
      const root = api.root;
      let disposed = false;

      api.setBadge(`${mode === 'autoelectric' ? 'Автоэлектрика' : 'Автомеханика'} · CAD-Стенд: ${subView.title || subView.label}`);
      api.setPanelHeader(
        subView.title || `3D CAD · ${subView.label}`,
        subView.sub || 'Интерактивная разборка узла по деталям'
      );

      // Studio brushed-steel workshop pedestal
      makeStandPedestal(T, root);

      // 1) Реальная CAD-модель с поузловой разборкой (js/studio3d-mech-real.js)
      if (window.AMKMechReal && window.AMKMechReal.has(subView.id)) {
        window.AMKMechReal.mount(api, subView.id, () => disposed).then((ctl) => {
          if (!ctl || disposed) return;
          realCtl = ctl;
          lastCadView = ctl.view;
          if (ctl.credit) api.setPanelHeader(subView.title || subView.label, `${subView.sub || ''} · ${ctl.credit}`);
          api.setCameraView(ctl.view[0], ctl.view[1]);
          updateLiveTelemetryDOM();
          if (api.parts.length) api.selectPart(api.parts[0].id, false);
          renderPanel();
        }).catch((err) => {
          console.warn('[AMK 3D] реальная модель не загрузилась, показываю процедурную', err);
          if (!disposed) mountProcedural();
        });
        api.setCameraView([3.0, 2.1, 3.25], [0, 1.2, 0]);
        return () => { disposed = true; };
      }

      mountProcedural();
      api.setCameraView([3.0, 2.1, 3.25], [0, 1.2, 0]);
      return () => { disposed = true; };

      function mountProcedural() {
      // Детальная процедурная CAD-сборка (js/studio3d-mech-cad.js); GLB — запасной вариант
      const procScene = window.AMKMechCAD ? window.AMKMechCAD.build(T, subView.id) : null;
      const source = procScene ? Promise.resolve(procScene) : api.loadGLB(subView.glb);

      source.then((gltfScene) => {
        if (disposed || !api.root) return;
        gltfScene.updateMatrixWorld(true);
        const b0 = new T.Box3().setFromObject(gltfScene);
        const sz = b0.getSize(new T.Vector3());
        const scale = (procScene ? 1.95 : 2.15) / Math.max(sz.x, sz.y, sz.z, 0.01);
        gltfScene.scale.setScalar(scale);
        gltfScene.updateMatrixWorld(true);
        const b1 = new T.Box3().setFromObject(gltfScene);
        const c1 = b1.getCenter(new T.Vector3());
        if (procScene) {
          // Ставим сборку на постамент (верх стойки ≈ 0.42) и наводим камеру на её центр
          const STAND_TOP = 0.44;
          gltfScene.position.set(-c1.x, STAND_TOP - b1.min.y, -c1.z);
          const midY = STAND_TOP + (b1.max.y - b1.min.y) / 2;
          lastCadView = [[3.0, midY + 0.95, 3.25], [0, midY, 0]];
          api.setCameraView(lastCadView[0], lastCadView[1]);
        } else {
          gltfScene.position.set(-c1.x, 1.24 - c1.y, -c1.z);
        }
        gltfScene.updateMatrixWorld(true);

        const childrenToExtract = [];
        if (procScene) {
          // Детали — дочерние группы верхнего уровня с именами part_*
          gltfScene.children.slice().forEach((obj) => { if (obj.name) childrenToExtract.push(obj); });
        } else {
          gltfScene.traverse((obj) => {
            if (obj.isMesh && obj.name) childrenToExtract.push(obj);
          });
        }

        let boltCount = 0;
        const boltsGroup = new T.Group();

        childrenToExtract.forEach((mesh, idx) => {
          const key = mesh.name;
          if (key.startsWith('part_bolt_')) {
            if (boltCount === 0) root.add(boltsGroup);
            if (!procScene) mesh.material = createAutomotivePBR(T, 'machined_steel');
            boltsGroup.attach(mesh);
            boltCount++;
            return;
          }

          const meta = CAD_PART_META[key] || {
            name: key.replace(/^part_/, '').replace(/_/g, ' '),
            cat: subView.label,
            spec: 'CAD-узел АМК',
            desc: 'Съемная деталь узла.',
            exp: [((idx % 3) - 1) * 0.55, 0.35 + (idx % 2) * 0.4, 0.25]
          };

          // Apply world-class automotive PBR material per part
          if (procScene) {
            // Процедурные детали несут собственные многослойные материалы
            if (mesh.userData.hotMat) hotTurboMat = mesh.userData.hotMat;
            if (mesh.userData.rotorMat) brakeRotorMat = mesh.userData.rotorMat;
          } else if (meta.mat) {
            const pbr = createAutomotivePBR(T, meta.mat);
            if (pbr) {
              mesh.material = pbr;
              if (key === 'part_turbine_housing') hotTurboMat = pbr;
              if (key === 'part_brake_rotor') brakeRotorMat = pbr;
            }
          }

          const g = new T.Group();
          root.add(g);

          const isRot = (
            key === 'part_crankshaft' || key === 'part_camshaft_intake' || key === 'part_camshaft_exhaust' ||
            key === 'part_chra_cartridge' || key === 'part_input_shaft' || key === 'part_output_shaft' ||
            key === 'part_synchro_hub' || key === 'part_differential' || key === 'part_brake_rotor' || key === 'part_wheel_hub'
          );

          if (isRot) {
            // Center pivot around the mesh's true bounding box center for laser-true concentric spin!
            mesh.updateMatrixWorld(true);
            let mc;
            if (procScene && Array.isArray(mesh.userData.pivot)) {
              // Точная ось вращения, заданная в сборке
              mc = gltfScene.localToWorld(new T.Vector3().fromArray(mesh.userData.pivot));
            } else {
              mc = new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
            }
            const pivot = new T.Group();
            pivot.position.copy(mc);
            g.add(pivot);
            pivot.attach(mesh);
            rotatingObjects.push({
              obj: pivot,
              axis: key.includes('rotor') || key.includes('hub') ? 'x' : 'z',
              baseSpeed: key.includes('chra') ? 10.5 : (key.includes('camshaft') ? 1.8 : 3.6),
              isBrake: key.includes('rotor') || key.includes('hub')
            });
          } else {
            g.attach(mesh);
          }

          if (key.startsWith('part_piston_') || key === 'part_coil_spring' || key === 'part_shock_absorber') {
            bouncingObjects.push({
              obj: mesh,
              baseY: mesh.position.y,
              amp: key.includes('piston') ? 0.048 : 0.058,
              // Рядная «четвёрка»: 1 и 4 цилиндры в фазе, 2 и 3 — в противофазе
              phase: (key.endsWith('02') || key.endsWith('03')) ? Math.PI : 0
            });
          }

          api.registerPart({
            id: key,
            name: meta.name,
            category: meta.cat,
            spec: meta.spec,
            desc: meta.desc,
            group: g,
            explodeVec: meta.exp,
            isShell: !!meta.isShell
          });
        });

        if (boltCount > 0) {
          api.registerPart({
            id: 'part_head_bolts',
            name: `Болты крепления ГБЦ (${boltCount} шт.)`,
            category: 'Крепёж ГБЦ',
            spec: 'Схема затяжки «улиткой» от центра · 40 Н·м + 2×90°',
            desc: 'Высокопрочные болты ГБЦ, затягиваются строго в определённой последовательности от центра к краям.',
            group: boltsGroup,
            explodeVec: [0, 1.3, 0]
          });
        }

        updateLiveTelemetryDOM();
        if (api.parts.length) api.selectPart(api.parts[0].id, false);
        renderPanel();
      }).catch(() => {});
      }
    }

    let cleanupFn = null;

    function mount(api) {
      apiRef = api;
      bodyPaintMats = [];
      lightMats = [];
      hotTurboMat = null;
      brakeRotorMat = null;
      currentParticles = [];
      currentCurves = [];
      rotatingObjects = [];
      bouncingObjects = [];
      lastCadView = null;
      realCtl = null;
      showCurrent = mode === 'autoelectric';

      const sv = VIEWS.find(x => x.id === viewMode) || SUB_VIEWS[0];
      if (sv.id === 'car') cleanupFn = mountFullCar(api);
      else cleanupFn = mountCadAssembly(api, sv);

      api.addAnimCallback((dt, elapsed) => {
        if (showCurrent && currentParticles.length) {
          currentParticles.forEach(cp => {
            const t = (elapsed * 0.55 + cp.phase) % 1;
            cp.mesh.position.copy(cp.curve.getPointAt(t));
          });
        }
        if (motionOn && viewMode !== 'car') {
          const speedMult = viewMode === 'brakes'
            ? Math.max(0.05, 1.3 - loadFactor * 1.25) // Pressing brake pedal slows the rotor!
            : (0.45 + loadFactor * 2.1);
          if (realCtl && realCtl.hooks && realCtl.hooks.studio) realCtl.hooks.studio(loadFactor, motionOn);
          if (realCtl) realCtl.update(dt, speedMult);
          rotatingObjects.forEach(r => {
            r.obj.rotation[r.axis] -= dt * r.baseSpeed * speedMult;
          });
          bouncingObjects.forEach(b => {
            const freq = 2.4 + loadFactor * 5.2;
            const ampScale = viewMode === 'suspension' ? (0.45 + loadFactor * 0.9) : 1;
            b.obj.position.y = b.baseY + Math.sin(elapsed * freq + b.phase) * b.amp * ampScale;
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
        if (viewMode === 'car') apiRef.setCameraView([4.3, 2.15, 4.3], [0, 0.65, 0]);
        else if (lastCadView) apiRef.setCameraView(lastCadView[0], lastCadView[1]);
        else apiRef.setCameraView([3.0, 2.1, 3.25], [0, 1.2, 0]);
      }
    };
  }

  if (window.AMKStudio3D) {
    window.AMKStudio3D.registerModule('automechanic', buildAutoModule('automechanic'));
    window.AMKStudio3D.registerModule('autoelectric', buildAutoModule('autoelectric'));
  }
})();
