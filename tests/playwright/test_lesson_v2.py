"""Уроки v2 (lesson.html): прохождение всех блоков, оценка, облако, наставник, 3D, мобильная версия."""
import json
import os
import re

from answers_autoelectric import AUTOELECTRIC
from answers_hvac import HVAC
from answers_it import IT
from answers_design import DESIGN
from harness import Ctx, check

SHOTS = os.environ.get('AMK_SHOTS')  # папка для скриншотов (необязательно)
USER = {'id': 'u-v2', 'email': 'v2@test.local'}


def shot(p, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        p.screenshot(path=os.path.join(SHOTS, name + '.png'), full_page=False)


def v2_lessons():
    src = open(os.path.join(os.path.dirname(__file__), '..', '..', 'js', 'learning-path.js'), encoding='utf-8').read()
    block = re.search(r'const V2 = \{(.*?)\};', src, re.S).group(1)
    found = re.findall(r"'([a-z_]+):(\d+)'", block)
    only = os.environ.get('AMK_ONLY')  # например AMK_ONLY=automechanic:4,automechanic:5
    return [x for x in found if not only or f'{x[0]}:{x[1]}' in only.split(',')]


def open_lesson(c, spec, n, mobile=False):
    p = c.goto(f'lesson.html?spec={spec}&n={n}')
    p.wait_for_selector('.lv-block', timeout=15000)
    return p


def click_correct_quiz(p, scope, correct):
    opts = p.locator(scope + ' .lk-opt')
    opts.nth(correct).click()


# Эталонные ответы практики живут только в тестах: в коде урока их нет, чтобы студент не нашёл их в исходниках
PRACTICE_ANSWERS = {
    ('automechanic', 1): ('1. Компрессия: цилиндр 2 даёт 7.0 бар — ниже минимума 10 бар для 1ZZ-FE, разброс с остальными 6.8 бар при допуске 1 бар. '
                '2. Масляная проба: давление почти не выросло (7.0 → 7.3), значит кольца не причина. '
                '3. Пневмотест: утечка 45% — большая; воздух уходит в систему охлаждения: пузыри в расширительном бачке, во впуске и выпуске тихо, значит клапаны и кольца исключены. '
                '4. Диагноз: пробой прокладки ГБЦ в рубашку охлаждения у цилиндра 2 после перегрева, возможна трещина головки. Подтверждаем тестом на CO2 (выхлопные газы) в охлаждающей жидкости реагентом. '
                '5. Ремонт: снять головку, проверить плоскостность головки и блока линейкой и щупом, проверить на трещины опрессовкой, заменить прокладку и болты по руководству, затянуть по схеме моментом.'),
    ('automechanic', 2): ('1. Вне нормы два клапана: выпуск 2 — 0.44 мм (больше нормы 0.25–0.35), выпуск 4 — 0.12 мм (меньше нормы). '
                          'Большой зазор даёт цоканье и износ кулачка, маленький опаснее: клапан не закрывается, прогар и падение компрессии. '
                          '2. Расчёт: выпуск 2 N = 5.400 + (0.44 − 0.30) = 5.540 мм; выпуск 4 N = 5.640 + (0.12 − 0.30) = 5.460 мм. '
                          '3. Треск на холодную и P0016 — растянутая цепь: плунжер натяжителя выдвинут почти до упора, башмак изношен, OCV VVT-i проверен и исправен. '
                          '4. Меняем комплект: цепь, натяжитель, башмак, успокоитель, звёздочки при износе. После сборки проверяем метки, проворачиваем коленвал на 2 оборота рукой и делаем повторный замер зазоров. '
                          '5. Клиенту: менять масло по регламенту, нужной вязкости, не превышать интервал.'),
    ('automechanic', 4): ('1. Давление ниже нормы на обоих режимах: на холостом 0.18 бар при норме не менее 0.29, на 3000 об/мин 2.2 бар при норме 2.94–5.39. '
                          '2. Причина — износ вкладышей коленвала, возможно и насоса: глухой стук снизу, металлическая взвесь в масле, низкое давление везде. '
                          '3. Эксплуатировать нельзя: без масляного клина вкладыши провернёт, будет задир шеек — только эвакуатор. '
                          '4. План: снять поддон, осмотреть сетку маслоприёмника и вкладыши, замер шеек микрометром и зазоров пластигейджем, проверить насос. '
                          '5. После ремонта промывка, новое масло и фильтр, контроль давления манометром. Клиенту: соблюдать интервал замены масла и вязкость.'),
    ('automechanic', 5): ('1. Пробуксовка — изношенный диск сцепления: до заклёпок 0.10 мм при карте не менее 0.3. Гул на нейтрали при отпущенной педали — подшипник первичного вала. Хруст 2-й передачи — изношено блокирующее кольцо синхронизатора 2-й. '
                          '2. Биение диска 0.5 и биение маховика 0.06 в допуске, маховик с пятнами перегрева проверить и при необходимости проточить. '
                          '3. Причина износа: нет свободного хода педали, привод нужно регулировать, диск постоянно поджат и буксует. '
                          '4. Работы: комплект сцепления — диск, корзина, выжимной подшипник; подшипник первичного вала; кольцо синхронизатора 2-й; свежее масло КПП. '
                          '5. После сборки — свободный ход педали и проверка на ходу.'),
    ('automechanic', 6): ('1. Гул — правый передний ступичный подшипник: в правом повороте правое колесо разгружается и гул стихает, люфт 12–6 пропадает с нажатым тормозом. '
                          '2. Стук — левая стойка стабилизатора, люфт в шарнире. '
                          '3. Передние амортизаторы: ПЛ 34 % меньше минимума 40 %, разница (55 − 34) ÷ 55 ≈ 38 % больше 20 % — замена пары. Задние 62 % и 59 % в норме. '
                          '4. Работы: подшипник, стойки стабилизатора парой, передние амортизаторы парой. Пятнистый износ шины — колесо прыгает из-за амортизатора. '
                          '5. После ремонта развал-схождение и повторная проверка на стенде.'),
    ('automechanic', 7): ('1. Вне допуска схождение правого колеса: −0.30° — расхождение. Оно даёт износ внутреннего края «пилой», и руль стоит криво, потому что тягу не выставили после замены наконечника. '
                          '2. Суммарное схождение: +0.05 + (−0.30) = −0.25°. '
                          '3. Порядок: руль ровно и зафиксировать, регулировать каждое колесо своей тягой в середину допуска около +0.05°, затянуть контргайки. '
                          '4. Развал и кастер в допуске; проверить люфты и пыльники, тест-драйв. Шину с остатком 2.1 мм оценить: предложить замену или перестановку.'),
    ('automechanic', 8): ('1. Биение руля и педали — разнотолщинность левого диска: 21.14 − 21.09 = 0.05 мм больше 0.015, торцевое биение 0.08 больше 0.05. '
                          '2. Причина биения — ржавчина на ступице под диском. '
                          '3. Увод и нагрев справа — закисла направляющая правого суппорта, внутренняя колодка 3 мм, наружная 8 мм. '
                          '4. Тормозную жидкость заменить: влажность 3.5 %, температура кипения снижена. '
                          '5. Работы: диски и колодки парой на ось, очистка ступиц, обслуживание направляющих, замена жидкости с прокачкой; затяжка колёс динамометрическим ключом крест-накрест, проверка на ходу.'),
    ('automechanic', 9): ('1. Балансировка выравнивает массу колеса, но не проверяет форму: некруглое колесо трясёт и после нуля на станке. '
                          '2. Нашли биение диска переднего левого 1.2 мм при допуске 0.5, измерили индикатором на станке. '
                          '3. Сделали правку или замену диска и повторную балансировку, проверка на ходу. '
                          '4. Маркировка 195/65 R15 91H: ширина 195 мм, профиль 65 %, радиальная, диаметр 15 дюймов, нагрузка 91 — 615 кг, скорость H — 210 км/ч. Код 3423 — 34-я неделя 2023 года, протектор 7.8 мм в норме.'),
    ('automechanic', 10): ('Автомобиль: Toyota Corolla, пробег 60 200 км, жалоб нет. Выполнено по регламенту: замена масла и фильтра, воздушного и салонного фильтров, свечей. '
                           'Срочно: замена тормозной жидкости — влажность 2.8 % больше 2 %; антифриз −24 °C довести до −35 °C перед поездкой в горы. '
                           'Рекомендации: АКБ 12.42 В — зарядить и проверить нагрузкой; колодки 4.0 и 5.5 мм — наблюдать. '
                           'Стоимость: 2.6 × 9 000 = 23 400 ₸, 23 400 + 41 200 + 1 800 = 66 400 ₸. Дополнительные работы — только после согласия клиента.'),
    ('automechanic', 11): ('1. Люфт 15° больше требования 10° по ТР ТС, эксплуатация запрещена. '
                           '2. Изношены левая рулевая тяга (осевой люфт 0.8 мм) и втулка рейки, наконечники без люфта. '
                           '3. Тяжёлый руль и вой — изношенный насос ГУР, низкий уровень, перегретая жидкость, давление ниже нормы. '
                           '4. План: замена тяги, втулки или ремонт рейки, насос, замена жидкости ГУР с прокачкой. '
                           '5. После ремонта — развал-схождение и повторный замер люфта.'),
    ('automechanic', 12): ('Двигатель: компрессия 12.5–12.9 бар в норме, давление масла в норме. ГРМ: треск и P0016 — растянутая цепь, дорого, замена комплекта. '
                           'Тормоза: передние диски 19.7 и 19.8 ниже MIN TH 20.0 — опасно, замена парой с колодками до эксплуатации. '
                           'Подвеска: задний левый 35 % меньше 40 % — замена пары задних. Рулевое: люфт 6° в норме; шины 5.5 мм в норме — наблюдать. '
                           'Вывод: до эксплуатации обязательно сделать тормоза, это вопрос безопасности. В цене учесть замену цепи ГРМ с натяжителем и задние амортизаторы — это повод торговаться с продавцом.'),
    ('automechanic', 13): ('1. Сканер: P0299 — недодув, фактический наддув 0.6 бар при запрошенном 1.15 бар. '
                           '2. Опрессовка дымом: утечка — трещина патрубка у интеркулера, падение 0.4 бар за 30 с. '
                           '3. Турбина в норме: осевого люфта нет, касаний нет, тонкая плёнка масла — норма. Актуатор в норме, 0.7 бар. '
                           '4. Работы: замена патрубка и хомутов, повторная запись разгона сканером. '
                           '5. Советы: масло по регламенту, после нагрузки дать поработать на холостом ходу перед остановкой.'),
    ('automechanic', 14): ('1. Причина: форсунка №3 стравливает топливо в обратный слив, при медленной прокрутке стартером давление пуска не набирается. '
                           '2. Тест обратного слива: 6, 7, 20, 6 мл — 20 мл больше чем 2 × 6 = 12 мл. Пузырей воздуха нет, свечи накала исправны, фильтр с водой заменён. '
                           '3. ТНВД менять не нужно: давления не хватает из-за утечки через форсунку. '
                           '4. Работы: форсунку №3 на стенд, ремонт или замена, повторный тест и проверка давления при пуске. '
                           '5. Клиенту: качественное топливо на проверенных заправках, фильтр по регламенту, слив воды.'),
    ('automechanic', 15): ('1. Прошлое обслуживание: залита жидкость без допуска производителя, уровень не проверен по процедуре при нужной температуре по сканеру. '
                           '2. Уровень был низким: при 40 °C из пробки не текло, долито 0.7 л. '
                           '3. План: две частичные замены жидкостью с допуском, после двух замен около 67 % свежей. '
                           '4. После замены: проверка уровня в окне температуры, адаптация сканером, проверка на ходу. '
                           '5. Если толчки останутся — диагностика гидроплиты и соленоидов, ремонт.'),
    ('automechanic', 16): ('1. Прошлый отчёт не учитывал заднюю ось, линия тяги не измерялась. '
                           '2. Угол тяги: (0.30 − (−0.14)) ÷ 2 = 0.22°, больше 0.10°. '
                           '3. Задняя балка не регулируется, ЗП вне допуска — проверить балку и кронштейн на деформацию после удара. '
                           '4. Сделано: переднее схождение выставлено относительно линии тяги, руль ровно. Рекомендация: правка или замена балки, затем повторный замер.'),
    ('automechanic', 17): ('1. Компрессия во 2-м цилиндре 8.1 бар. Пневмотест: 2-й цилиндр 44 % при 6–8 % у остальных, воздух шипит в выхлопной трубе. '
                           '2. Неисправность: прогар выпускного клапана 2-го цилиндра, подтверждено эндоскопом. '
                           '3. Исключены кольца — масляная проба 8.3 бар без роста, хон виден; прокладка — пузырей в бачке нет. '
                           '4. Ремонт: снятие головки ГБЦ, замена и притирка клапана — не капремонт двигателя.'),
    ('automechanic', 18): ('1. Утечка: течь сальника помпы у дренажного отверстия, на горячем двигателе антифриз испаряется — поэтому луж нет. '
                           '2. Термостат открывается при 66 °C, раньше нормы 80–84 °C — отсюда долгий прогрев и слабая печка. '
                           '3. Исключены: прокладка ГБЦ — газов в антифризе нет, крышка держит давление. '
                           '4. План: замена помпы и термостата, антифриз нужного типа и концентрации вместо −18, удаление воздуха, повторная опрессовка.'),
    ('automechanic', 19): ('1. Катализатор не работает: задний датчик повторяет передний, амплитуда 0.7 В. '
                           '2. Нет тяги — засор: противодавление 0.58 бар больше 0.2 бар. '
                           '3. Первопричина: пропуски в 4-м цилиндре из-за изношенной свечи и треснувшей катушки, соты оплавились от перегрева. '
                           '4. План: сначала замена свечи и катушки, затем замена катализатора, сброс ошибок и проверка на ходу.'),
    ('automechanic', 20): ('1. Головка годна: неплоскостность 0.03 мм в допуске 0.05, клапаны — притирка. ЦПГ изношена: конусность 0.05–0.07 и зазор в замке колец 0.85–0.95 больше карты — ремонт ЦПГ с заменой колец, вкладыши заменить. '
                           '2. Расход масла и низкая компрессия — износ колец и цилиндров, масляная проба дала рост. '
                           '3. Сборка: чистота, смазка, новые прокладки, болты ГБЦ от центра по схеме моментом и углом. '
                           '4. Первый пуск: прокачка масла, давление, течи; обкатка и замена масла.'),
    ('automechanic', 3): ('1. Эллипсность: пояс I |0.014 − 0.039| = 0.025 мм, больше допуска 0.020. Конусность: плоскость B 0.039 − 0.008 = 0.031 мм, тоже больше 0.020. '
                          '2. Зазор поршень–цилиндр: 79.039 − 78.950 = 0.089 мм, больше 0.080. '
                          '3. Кольца: зазор в замке 0.78 мм больше 0.70 — изношены, замена комплекта. '
                          '4. Решение: цилиндр вне допуска — ремонт: ремонтный размер или гильзовка, если двигатель позволяет, иначе замена блока; поршень и кольца — замена. '
                          '5. Из-за износа цилиндра и колец масло попадает в камеру сгорания и сгорает — отсюда расход и сизый дым.'),
}

PRACTICE_ANSWERS.update(AUTOELECTRIC)
PRACTICE_ANSWERS.update(HVAC)
PRACTICE_ANSWERS.update(IT)
PRACTICE_ANSWERS.update(DESIGN)


def pass_block(p, spec, n, btype, lesson):
    """Проходит текущий блок «как студент», зная правильные ответы из файла урока."""
    if btype == 'intro':
        if p.locator('.lv-predict .lk-opt').count():
            p.locator('.lv-predict .lk-opt').first.click()
        else:
            p.locator('.lv-block-body .lv-nav--primary').click()
    elif btype == 'mission':
        for cb in p.locator('.lv-safety input[type=checkbox]').all():
            cb.check()
        p.locator('.lv-block-body .lv-nav--primary').click()
        return 'advanced'
    elif btype == 'theory':
        blk = [b for b in lesson['blocks'] if b['type'] == 'theory'][0]
        for i, s in enumerate(blk['steps']):
            p.wait_for_selector(f'#t-{i}', timeout=5000)
            if s.get('check'):
                p.locator(f'#t-{i} .lk-opt').nth(s['check']['correct']).click()
                p.wait_for_timeout(450)
            else:
                p.locator(f'#t-{i} .lv-nav').click()
    elif btype == 'lab':
        idx = [b['type'] for b in lesson['blocks']].index('lab', 0)
        labs = [i for i, b in enumerate(lesson['blocks']) if b['type'] == 'lab']
        cur = p.evaluate("() => AMKLessonV2.get().blocks.findIndex(b => b.id === new URLSearchParams(location.search).get('b'))")
        if lesson['blocks'][cur].get('bench') is not None:
            solve_bench(p)
            return None
        if any(lesson['blocks'][cur].get(k) is not None for k in ('circuit', 'scope')):
            solve_electro(p)
            return None
        if any(lesson['blocks'][cur].get(k) is not None for k in ('code', 'panel')):
            solve_web(p)
            return None
        ok = p.evaluate("""async (i) => {
            const b = AMKLessonV2.get().blocks[i];
            if (!b.autotest) return 'нет autotest у лаборатории';
            const t = { until: (f, ms = 10000) => new Promise((res, rej) => { const t0 = Date.now(); const k = () => { if (f()) return res(); if (Date.now() - t0 > ms) return rej(new Error('timeout')); setTimeout(k, 50); }; k(); }),
                        sleep: (ms) => new Promise((r) => setTimeout(r, ms)) };
            await b.autotest(document.querySelector('.lv-lab-stage'), t);
            return 'ok';
        }""", cur)
        check(ok == 'ok', f'лаборатория: {ok}')
    elif btype == 'workshop3d':
        blk = [b for b in lesson['blocks'] if b['type'] == 'workshop3d'][0]
        # Ждём модель (или фолбэк), затем выполняем задания через событие выбора детали
        p.wait_for_function('() => document.querySelector(".lv-3d-q, .l3d canvas, .l3d--nogl") !== null', timeout=40000)
        for t in blk['tasks']:
            if p.locator('.lv-3d-task .lk-opt').count():
                names = [o['name'] for o in t['options']]
                idx = [o['id'] for o in t['options']].index(t['part'])
                p.locator('.lv-3d-task .lk-opt').nth(idx).click()
            else:
                p.wait_for_selector('.l3d canvas', timeout=40000)
                p.wait_for_function('() => !document.querySelector(".l3d-load")', timeout=60000)
                p.evaluate('(id) => document.querySelector(".lv-3d-mount").__pick({ id, name: id })', t['part'])
            p.wait_for_timeout(200)
    elif btype == 'challenge':
        cur = p.evaluate("() => AMKLessonV2.get().blocks.findIndex(b => b.id === new URLSearchParams(location.search).get('b'))")
        blk = lesson['blocks'][cur]
        if blk.get('timed'):
            p.locator('.lv-challenge .lv-nav--primary').click()
        parts = blk.get('parts') or [{'kind': blk['kind'], 'cfg': blk['cfg']}]
        for k, part in enumerate(parts):
            root = p.locator('.lv-challenge .lv-ch-part').nth(k)
            root.wait_for(timeout=5000)
            solve_kind(p, root, part['kind'], part['cfg'])
    elif btype == 'practice':
        text = PRACTICE_ANSWERS[(spec, int(n))]
        p.fill('.lv-answer', text)
        p.locator('.lv-block-body .lv-nav--primary').click()
        p.wait_for_selector('.lv-verdict-card', timeout=20000)
    elif btype == 'review':
        blk = [b for b in lesson['blocks'] if b['type'] == 'review'][0]
        for i, q in enumerate(blk['questions']):
            p.locator('.lv-rq').nth(i).locator('.lk-opt').nth(q['correct']).click()
            p.wait_for_timeout(100)
        p.wait_for_selector('.lv-final', timeout=5000)
    return None


def solve_kind(p, root, kind, cfg):
    """Решает интерактив LKit по его конфигурации — через интерфейс."""
    if kind == 'diagnosis':
        for i, t in enumerate(cfg['tests']):
            if t.get('useful'):
                root.locator('.lk-test').nth(i).click()
        ok = [i for i, a in enumerate(cfg['answers']) if a['ok']][0]
        root.locator('.lk-diag-final .lk-opt').nth(ok).click()
    elif kind == 'quiz':
        root.locator('.lk-opt').nth(cfg['correct']).click()
    elif kind == 'scenario':
        node = cfg['start']
        while True:
            n = cfg['nodes'][node]
            if n.get('end'):
                break
            ok = [i for i, o in enumerate(n['options']) if o.get('ok')][0]
            root.locator('.lk-scn-node').last.locator('.lk-opt').nth(ok).click()
            p.wait_for_timeout(350)
            node = n['options'][ok]['to']
    elif kind == 'order':
        items = cfg['items']
        for target in range(len(items)):
            texts = [t.strip() for t in root.locator('.lk-order-t').all_inner_texts()]
            want = p.evaluate('(h) => { const d = document.createElement("div"); d.innerHTML = h; return d.textContent.trim(); }', items[target])
            pos = texts.index(want)
            for _ in range(pos - target):
                root.locator('.lk-order-item').nth(pos).locator('.lk-mini').first.click()
                pos -= 1
        root.locator('.lk-order .lk-btn--primary').click()
    elif kind == 'calc':
        root.locator('.lk-input').fill(str(cfg['answer']))
        root.locator('.lk-calc .lk-btn--primary').click()
    elif kind == 'match':
        rights = [t.strip() for t in root.locator('.lk-match-col').nth(1).locator('.lk-chip').all_inner_texts()]
        for i, pair in enumerate(cfg['pairs']):
            want = p.evaluate('(h) => { const d = document.createElement("div"); d.innerHTML = h; return d.textContent.trim(); }', pair[1])
            root.locator('.lk-match-col').nth(0).locator('.lk-chip').nth(i).click()
            root.locator('.lk-match-col').nth(1).locator('.lk-chip').nth(rights.index(want)).click()
    else:
        raise AssertionError('неизвестный тип интерактива ' + kind)


def solve_bench(p):
    """Стенд: подготовка, все точки замера, затем вопросы по замерам — через интерфейс."""
    for b in p.locator('.lk-bench-setup .lk-chip').all():
        b.click()
    n = p.locator('.lk-bench-pt').count()
    for i in range(n):
        p.locator('.lk-bench-pt').nth(i).click()
        p.wait_for_function('(i) => document.querySelectorAll(".lk-bench-pt.is-done").length > i', arg=i, timeout=5000)
    qs = p.evaluate('() => document.querySelector(".lk-bench").__bench.q')
    for k, q in enumerate(qs):
        root = p.locator('.lk-bench-q').nth(k)
        root.wait_for(timeout=5000)
        solve_kind(p, root, q['kind'], q['cfg'])


def solve_web(p):
    """Редактор кода и панель свойств: сначала проверка заготовки, затем решение и вопросы."""
    root = '.lv-lab-stage :is(.lk-code, .lk-panel)'
    p.wait_for_selector(root)
    btn = p.locator(root).get_by_role('button', name='Проверить', exact=True)
    btn.click()
    p.wait_for_selector(root + ' .is-bad', timeout=20000)
    p.evaluate('(s) => document.querySelector(s).__set()', root)
    btn.click()
    p.wait_for_function('(s) => { const r = document.querySelector(s); return !r.querySelector(".is-bad") && r.querySelector(".lk-bench-q"); }', arg=root, timeout=30000)
    for k, q in enumerate(p.evaluate('(s) => document.querySelector(s).__bench.q', root)):
        box = p.locator(root + ' .lk-bench-q').nth(k)
        box.wait_for(timeout=5000)
        solve_kind(p, box, q['kind'], q['cfg'])


def solve_electro(p):
    """Схема с мультиметром и осциллограф: те же кнопки, точки и курсоры, что у студента."""
    if p.locator('.lk-circ').count():
        tasks = p.evaluate('() => document.querySelector(".lk-circ").__tasks')
        for i, t in enumerate(tasks):
            for k, want in t['ctl'].items():
                if p.evaluate('(k) => !!document.querySelector(".lk-circ").__ctl[k]', k) != want:
                    p.locator(f'.lk-circ [data-ctl="{k}"]').click()
            p.locator(f'.lk-circ [data-mode="{t["mode"]}"]').click()
            if t['mode'] == 'A':
                p.locator(f'.lk-ce-part[data-part="{t["part"]}"]').dispatch_event('click')
            else:
                p.locator(f'.lk-ce-node[data-node="{t["a"]}"]').click()
                p.locator(f'.lk-ce-node[data-node="{t["b"]}"]').click()
            done = p.locator('.lk-circ tbody tr').nth(i).inner_text()
            check('✓' in done, f'замер {i} не записан: {done!r} / {p.locator(".lk-circ .lk-bench-msg").inner_text()}')
        root_sel = '.lk-circ'
    else:
        for i, (a, b) in enumerate(p.evaluate('() => document.querySelector(".lk-scope").__auto')):
            p.locator('.lk-el-task').nth(i).click()
            for k, v in ((0, a), (1, b)):
                p.locator('.lk-osc-r').nth(k).evaluate('(r, v) => { r.value = v; r.dispatchEvent(new Event("input")); }', v)
            p.locator('.lk-scope > .lk-row .lk-btn--primary').click()
            done = p.locator('.lk-scope tbody tr').nth(i).inner_text()
            check('✓' in done, f'курсоры {i} не записаны: {done!r} / {p.locator(".lk-scope .lk-bench-msg").inner_text()}')
        root_sel = '.lk-scope'
    qs = p.evaluate('(s) => document.querySelector(s).__bench.q', root_sel)
    for k, q in enumerate(qs):
        root = p.locator('.lk-bench-q').nth(k)
        root.wait_for(timeout=5000)
        solve_kind(p, root, q['kind'], q['cfg'])


def lesson_json(p):
    return p.evaluate("""() => JSON.parse(JSON.stringify(AMKLessonV2.get(), (k, v) => typeof v === 'function' ? undefined : v))""")


def t_full_pass(browser, base):
    for spec, n in v2_lessons():
        c = Ctx(browser, base, user=USER)
        try:
            p = open_lesson(c, spec, n)
            lesson = lesson_json(p)
            for i, b in enumerate(lesson['blocks']):
                cur = p.locator('.lv-block').get_attribute('data-type')
                check(cur == b['type'], f'{spec}:{n} блок {i}: ожидали {b["type"]}, открыт {cur}')
                res = pass_block(p, spec, n, b['type'], lesson)
                shot(p, f'{spec}-{n}-{i}-{b["type"]}')
                state = p.evaluate(f"() => JSON.parse(localStorage.getItem('amk_lesson_v2:{spec}:{n}'))")
                bid = b.get('id') or f'{b["type"]}{i}'
                check(state['blocks'].get(bid, {}).get('done'), f'{spec}:{n} блок {b["type"]} не засчитан')
                if i < len(lesson['blocks']) - 1 and res != 'advanced':
                    p.locator('.lv-foot .lv-nav--primary').click()
                p.wait_for_timeout(250)
            rec = p.evaluate(f"() => AMKGrades.get('{spec}', {n})")
            check(rec and rec['grade_5'] >= (5 if spec in ('autoelectric', 'hvac', 'it', 'graphic_design') else 3), f'оценка не записана или занижена: {rec}')
            check(rec.get('answer_text') and rec['ai_report']['kind'] == 'practical', 'нет ответа практики в зачётке')
            check('breakdown' in rec['ai_report'], 'нет раскладки оценки')
            res = p.evaluate('() => AMKCloud.syncProgress()')
            check(res.get('ok'), f'облако: {res}')
            db = p.evaluate("() => JSON.parse(localStorage.getItem('__fakedb'))")
            row = [r for r in db['lesson_progress'] if r['specialty'] == spec and r['lesson'] == int(n)]
            check(row and row[0]['grade_5'] == rec['grade_5'], 'оценка не ушла в облако')
            read = p.evaluate("() => JSON.parse(localStorage.getItem('skillhub.academy.completed.v1') || '[]')")
            check(f'{spec}:{n}' in read, 'теория не отметила главу прочитанной')
            errs = c.real_errors()
            check(not errs, f'ошибки консоли: {errs[:4]}')
            check(not c.failed, f'битые запросы: {c.failed[:4]}')
        finally:
            c.close()


def t_redirect_from_player(browser, base):
    for spec, n in v2_lessons()[:1]:
        c = Ctx(browser, base)
        try:
            p = c.goto(f'lesson_player.html?catalog=1&specialty={spec}&task={n}')
            p.wait_for_url(re.compile(r'lesson\.html'), timeout=10000)
            p.wait_for_selector('.lv-block', timeout=15000)
            p2 = c.goto(f'lesson_player.html?catalog=1&specialty={spec}&task={n}&legacy=1&preview=1')
            p2.wait_for_selector('#lp-block-canvas', timeout=15000)
            check('lesson_player' in p2.url, 'legacy=1 не открывает старый плеер')
        finally:
            c.close()


def t_mentor_offline_and_online(browser, base):
    spec, n = v2_lessons()[0]
    # Без входа: наставник честно недоступен и отдаёт авторскую подсказку
    c = Ctx(browser, base, viewport=(1440, 900))
    try:
        p = open_lesson(c, spec, n)
        p.wait_for_selector('.lv-mentor.is-open .lv-m-status.is-off', timeout=10000)
        p.locator('.lv-m-chip', has_text='Объясни').click()
        p.wait_for_selector('.lv-m-msg.is-bot', timeout=5000)
        txt = p.locator('.lv-m-msg.is-bot').last.inner_text()
        check('Войдите' in txt or 'материалов урока' in txt or 'нет готовой' in txt, f'ответ без ИИ: {txt[:120]}')
    finally:
        c.close()
    # С входом и «развёрнутой» функцией: запрос уходит с контекстом урока, ответ показывается
    c = Ctx(browser, base, user=USER)
    try:
        c.ctx.add_init_script("""window.__fakeFunctions = { 'ai-mentor': (b) => b.mode === 'ping' ? { ok: true, model: 'gemini-test' } :
            { ok: true, model: 'gemini-test', reply: 'Подумайте, **какая деталь** отделяет цилиндр от рубашки. Режим: ' + b.mode } };""")
        p = open_lesson(c, spec, n)
        p.wait_for_selector('.lv-m-status.is-on', timeout=10000)
        p.locator('.lv-m-input').fill('Почему пузыри в бачке?')
        p.locator('.lv-m-send').click()
        p.wait_for_function("() => [...document.querySelectorAll('.lv-m-msg.is-bot')].some(m => m.textContent.includes('Режим: chat'))", timeout=8000)
        call = p.evaluate("() => window.__fakeCalls.filter(c => c.fn === 'ai-mentor' && c.body.mode === 'chat').pop()")
        check(call['body']['lesson']['spec'] == spec and call['body']['block'], f'нет контекста урока: {call}')
        check('<b>какая деталь</b>' in p.locator('.lv-m-msg.is-bot').last.inner_html(), 'markdown не отрисован')
    finally:
        c.close()


def t_ai_evaluate_used(browser, base):
    """Когда функция ai-mentor доступна, практика оценивается ею, провайдер помечен как ИИ."""
    spec, n = v2_lessons()[0]
    c = Ctx(browser, base, user=USER)
    try:
        c.ctx.add_init_script("""window.__fakeFunctions = { 'ai-mentor': (b) => b.mode === 'evaluate'
            ? { ok: true, model: 'gemini-test', evaluation: { grade_5: 4, score_100: 82, verdict_title: 'Хорошо', feedback: 'fb', strengths: ['a'], improvements: ['b'], criteria_report: [{criterion: 'c1', met: true, comment: ''}] } }
            : { ok: true, model: 'gemini-test', reply: 'ok' } };""")
        p = open_lesson(c, spec, n)
        ev = p.evaluate("""() => AMKAI.evaluate({ spec: 'automechanic', num: 1, title: 't', task: 'x', criteria: ['a'], solution: 'текст решения', elapsed: 60 })""")
        check(ev['grade_5'] == 4 and 'gemini-test' in ev['provider'], f'оценка не от функции: {ev}')
        check(p.evaluate('(p) => AMKAI.isAiProvider(p)', ev['provider']), 'провайдер не распознан как ИИ')
    finally:
        c.close()


def state_before(browser, base, spec, n, btype):
    """Состояние урока, в котором пройдено всё до первого блока btype."""
    c = Ctx(browser, base)
    try:
        p = open_lesson(c, spec, n)
        ids = p.evaluate('() => AMKLessonV2.get().blocks.map(b => [b.id, b.type])')
    finally:
        c.close()
    k = [t for _, t in ids].index(btype)
    st = {'blocks': {bid: {'done': True, 'score': 1, 'mistakes': [], 'data': {}} for bid, _ in ids[:k]}, 'cur': k, 'elapsed': 0, 'mistakes': []}
    return {f'amk_lesson_v2:{spec}:{n}': st}


def t_no_webgl_fallback(browser, base):
    spec, n = v2_lessons()[0]
    c = Ctx(browser, base, webgl=False, storage=state_before(browser, base, spec, n, 'workshop3d'))
    try:
        p = open_lesson(c, spec, n)
        p.wait_for_selector('.l3d--nogl', timeout=10000)
        check(p.locator('.lv-3d-task .lk-opt').count() > 0, 'без WebGL нет заданий выбором')
        check(not c.real_errors(), f'ошибки: {c.real_errors()[:3]}')
    finally:
        c.close()


def t_mobile_v2(browser, base):
    spec, n = v2_lessons()[0]
    c = Ctx(browser, base, viewport=(375, 812))
    try:
        p = open_lesson(c, spec, n)
        p.wait_for_timeout(400)
        sw = p.evaluate('document.documentElement.scrollWidth')
        check(sw <= 380, f'горизонтальная прокрутка: {sw}')
        shot(p, 'mobile-intro')
        p.locator('.lv-mentor-btn').click()
        p.wait_for_selector('.lv-mentor.is-open', timeout=3000)
        box = p.locator('.lv-mentor').bounding_box()
        check(box['width'] <= 376, f'наставник шире экрана: {box}')
    finally:
        c.close()


def t_reduced_motion(browser, base):
    spec, n = v2_lessons()[0]
    c = Ctx(browser, base, reduced_motion=True)
    try:
        p = open_lesson(c, spec, n)
        dur = p.evaluate("getComputedStyle(document.querySelector('.lv-block')).transitionDuration")
        check(dur in ('0.001s', '1e-03s') or dur.startswith('0.001'), f'анимации не отключены: {dur}')
    finally:
        c.close()


TESTS = [
    ('v2: полное прохождение урока, оценка и облако', t_full_pass),
    ('v2: старый плеер перенаправляет, legacy=1 оставляет', t_redirect_from_player),
    ('v2: наставник без ИИ и с ИИ', t_mentor_offline_and_online),
    ('v2: проверка практики через функцию ИИ', t_ai_evaluate_used),
    ('v2: 3D без WebGL — запасной вид', t_no_webgl_fallback),
    ('v2: мобильная версия', t_mobile_v2),
    ('v2: prefers-reduced-motion', t_reduced_motion),
]
