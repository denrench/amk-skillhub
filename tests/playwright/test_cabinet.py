"""Личный кабинет и журнал оценок студента на Supabase."""
import json
from harness import Ctx, check

USER = {'id': 'u1', 'email': 's@test.local'}


def row(uid, lesson, grade=None, read=True, **kw):
    r = {'user_id': uid, 'specialty': 'automechanic', 'lesson': lesson, 'chapter_read': read, 'grade_5': grade,
         'score_100': grade and grade * 20, 'title': f'Тема {lesson}', 'feedback': None, 'answer_text': None, 'ai_report': None,
         'elapsed_seconds': 60, 'updated_at': f'2026-12-{10 + lesson}T10:00:00Z'}
    r.update(kw)
    return r


def db(role='student', group=True):
    return {
        'profiles': [{'id': 'u1', 'first_name': 'Айгерим', 'last_name': 'Тест', 'role': role, 'specialty_slug': 'automechanic', 'student_number': 'KZ-1'}],
        'lesson_progress': [
            row('u1', 1, 5, feedback='Отлично <img src=x onerror="window.__xss=1">', ai_report={'strengths': ['Точный расчёт'], 'improvements': []}),
            row('u1', 2, 2, feedback='Не указан зазор'), row('u1', 3), row('u2', 4, 4, title='Чужая работа')],
        'memberships': [{'workspace_id': 'w1', 'user_id': 'u1', 'role': 'student', 'group_id': 'g1'}] if group else [],
        'workspaces': [{'id': 'w1', 'name': 'Колледж АМК'}],
        'workspace_groups': [{'id': 'g1', 'workspace_id': 'w1', 'name': 'АМ-21'}],
    }


def page(browser, base, path, user=USER, data=None, viewport=(1440, 900), fail=None):
    st = {'__fakedb': json.dumps(data or db())}
    if fail:
        st['__fake_fail'] = json.dumps(fail)
    c = Ctx(browser, base, user=user, webgl=False, viewport=viewport, storage=st)
    c.goto(path, wait='domcontentloaded')
    return c, c.page


def no_api(c):
    bad = [f for f in c.failed if '/api/' in f]
    check(not bad, f'обращения к старому серверу: {bad}')
    check(not c.real_errors(), f'ошибки: {c.real_errors()[:3]}')


def t_cabinet(browser, base):
    for vp in ((1440, 900), (375, 812)):
        c, p = page(browser, base, 'student.html', viewport=vp)
        try:
            p.wait_for_selector('[data-dashboard]:not([hidden]) [data-group-list] li', timeout=15000)
            t = p.inner_text('[data-dashboard]')
            for s in ('Айгерим', '1 / 20', 'Тема 2', 'Пересдать урок', 'Ждут сдачи: 2', 'Средняя оценка 3,5', 'АМ-21', 'Колледж АМК'):
                check(s in t, f'в кабинете нет «{s}»')
            check('Чужая работа' not in t, 'видна чужая работа')
            check(p.get_attribute('[data-continue]', 'href') == 'lesson.html?spec=automechanic&n=2', 'ссылка «продолжить» ведёт не туда')
            check(p.evaluate('window.__xss') is None, 'комментарий исполнился как HTML')
            check(p.evaluate('document.documentElement.scrollWidth - innerWidth') <= 2, f'горизонтальная прокрутка {vp}')
            no_api(c)
        finally:
            c.close()


def t_cabinet_states(browser, base):
    for kw, sel, text in (
        ({'user': None}, '[data-gate-actions]:not([hidden])', 'Войдите'),
        ({'fail': ['lesson_progress']}, '[data-reload]:not([hidden])', 'Не удалось'),
        ({'data': db(group=False)}, '[data-group-join]:not([hidden])', 'не в группе')):
        c, p = page(browser, base, 'student.html', **kw)
        try:
            p.wait_for_selector(sel, timeout=15000)
            check(text in p.inner_text('#student-main'), f'нет текста «{text}»')
        finally:
            c.close()
    c, p = page(browser, base, 'student.html', data=db(role='teacher'))
    try:
        p.wait_for_url('**/teach.html', timeout=15000)
    finally:
        c.close()


def t_local_result_reaches_cabinet(browser, base):
    c = Ctx(browser, base, user=USER, webgl=False, storage={
        '__fakedb': json.dumps(db()), 'amk_progress_owner': 'u1',
        'amk_practicum_grades_v1': json.dumps([{'id': 'automechanic:5', 'specialty': 'automechanic', 'lesson_num': 5, 'title': 'Сдано здесь', 'grade_5': 4, 'score_100': 80}])})
    try:
        p = c.goto('gradebook.html', wait='domcontentloaded')
        p.wait_for_selector('tr[data-key="automechanic:5"]', timeout=15000)
        rows = p.evaluate("JSON.parse(localStorage.getItem('__fakedb')).lesson_progress")
        check(any(r['user_id'] == 'u1' and r['lesson'] == 5 and r['grade_5'] == 4 for r in rows), 'оценка с устройства не ушла в облако')
        check(any(r['user_id'] == 'u1' and r['lesson'] == 1 and r['grade_5'] == 5 for r in rows), 'старая оценка пропала')
    finally:
        c.close()


def t_gradebook(browser, base):
    c, p = page(browser, base, 'gradebook.html')
    try:
        p.wait_for_selector('tr[data-key]', timeout=15000)
        check(p.locator('tr[data-key]').count() == 2, 'в журнале должны быть 2 свои работы')
        k = [p.inner_text('#kpi-' + i) for i in ('total', 'graded', 'pending', 'avg')]
        check(k == ['2', '1', '1', '3,5'], f'показатели: {k}')
        p.click('tr[data-key="automechanic:1"]')
        check('Точный расчёт' in p.inner_text('#gb-detail'), 'комментарий не раскрылся')
        check(p.evaluate('window.__xss') is None, 'комментарий исполнился как HTML')
        p.fill('#gb-search', 'тема 2')
        check(p.locator('tr[data-key]').count() == 1, 'поиск не работает')
        p.fill('#gb-search', '')
        p.select_option('#gb-spec', 'hvac')
        check('ничего не найдено' in p.inner_text('#gb-tbody'), 'фильтр не работает')
        no_api(c)
    finally:
        c.close()
    for kw, text in (({'user': None}, 'Войдите'), ({'data': db(role='teacher')}, 'Журнал студентов'), ({'fail': ['lesson_progress']}, 'Не удалось загрузить')):
        c, p = page(browser, base, 'gradebook.html', **kw)
        try:
            p.wait_for_function('t => document.querySelector("#gradebook-main").innerText.includes(t)', arg=text, timeout=15000)
        finally:
            c.close()


def t_tutor_window(browser, base):
    """Окно «AI Тьютор» в практикуме: ответ приходит от функции ai-mentor, без старого сервера и без почты студента."""
    for works in (True, False):
        c, p = page(browser, base, 'tasks.html?specialty=automechanic')
        try:
            p.wait_for_function('window.AMKCloud && AMKCloud.user() && window.openAiTutorModal', timeout=15000)
            if works:
                p.evaluate("() => { __fakeFunctions['ai-mentor'] = (b) => b.mode === 'ping' ? {ok:true, model:'m'} : {ok:true, model:'m', reply:'Проверьте зазор'}; }")
            p.evaluate('() => { openAiTutorModal(); }')
            p.fill('#edu-ai-chat-input', 'Как мерить?')
            p.press('#edu-ai-chat-input', 'Enter')
            want = 'Проверьте зазор' if works else 'ещё не подключён'
            p.wait_for_function('t => document.querySelector("#edu-ai-chat-box").innerText.includes(t)', arg=want, timeout=10000)
            sent = p.evaluate("JSON.stringify(__fakeCalls.filter(x => x.fn === 'ai-mentor'))")
            check('s@test.local' not in sent, 'почта студента ушла в ИИ')
            check(not [f for f in c.failed if '/api/ai' in f], 'запрос к старому серверу')
        finally:
            c.close()


def t_curator(browser, base):
    """«AI-Куратор» в тренажёре: отвечает через ai-mentor, видит задание, при сбое говорит честно."""
    for works in (True, False):
        c, p = page(browser, base, 'simulator.html?specialty=automechanic&task=2')
        try:
            p.wait_for_function('window.AMKCloud && AMKCloud.user() && window.AMKAI', timeout=15000)
            if works:
                p.evaluate("() => { __fakeFunctions['ai-mentor'] = (b) => b.mode === 'ping' ? {ok:true, model:'m'} : {ok:true, model:'m', reply:'Смотрите <b>зазор</b>'}; }")
            p.click('#btn-ai-toggle')
            p.wait_for_function('document.querySelector("#ai-chat-messages").innerText.includes("Здравствуйте")', timeout=5000)
            want = 'Смотрите <b>зазор</b>' if works else 'ещё не подключён'
            has = 't => document.querySelector("#ai-chat-messages").innerText.includes(t)'
            p.evaluate("() => { document.getElementById('solution-code').value = ''; sendAiQuickPrompt('bug'); }")
            p.wait_for_function(has, arg='Черновик пока пустой', timeout=5000)
            for i in range(5 if works else 1):  # раньше после 3 вопросов куратор замолкал навсегда
                p.fill('#ai-chat-input', f'Вопрос {i}')
                p.press('#ai-chat-input', 'Enter')
                p.wait_for_function('([t, n]) => !aiBusy && document.querySelector("#ai-chat-messages").innerText.split(t).length > n', arg=[want, i + 1], timeout=10000)
            calls = p.evaluate("__fakeCalls.filter(x => x.fn === 'ai-mentor')")
            check('s@test.local' not in str(calls), 'почта студента ушла в ИИ')
            asks = p.evaluate("JSON.stringify(__fakeCalls.filter(x => x.fn === 'ai-mentor' && !JSON.stringify(x).includes('ping')))")
            check('"task":""' not in asks and '"task"' in asks, 'куратор не видит задание')
            check(not [f for f in c.failed if '/api/ai' in f], 'запрос к старому серверу')
        finally:
            c.close()


TESTS = [
    ('ИИ: куратор в тренажёре', t_curator),
    ('ИИ: окно наставника в практикуме', t_tutor_window),
    ('кабинет: прогресс, долги, оценки, группа', t_cabinet),
    ('кабинет: гость, ошибка, без группы, преподаватель', t_cabinet_states),
    ('журнал: оценка с устройства уходит в облако', t_local_result_reaches_cabinet),
    ('журнал: оценки, поиск, фильтр, доступ', t_gradebook),
]
