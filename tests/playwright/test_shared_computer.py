"""Один компьютер — несколько студентов: прогресс не переходит из аккаунта в аккаунт."""
import json
from harness import Ctx, check

G = 'amk_practicum_grades_v1'
R = 'skillhub.academy.completed.v1'


def rec(n, grade=5):
    return {'id': f'hvac:{n}', 'specialty': 'hvac', 'lesson_num': n, 'title': f'T{n}', 'grade_5': grade, 'score_100': grade * 19}


def login(p, base, uid, path='gradebook.html'):
    p.evaluate("u => localStorage.setItem('__fake_user', JSON.stringify({id:u,email:u+'@t'}))", uid)
    p.goto(f'{base}/{path}', wait_until='domcontentloaded')
    p.wait_for_function("u => window.AMKCloud && AMKCloud.user() && AMKCloud.user().id === u", arg=uid, timeout=15000)
    p.wait_for_timeout(500)


def add(p, *recs):
    p.evaluate("([k, r]) => localStorage.setItem(k, JSON.stringify(JSON.parse(localStorage.getItem(k) || '[]').concat(r)))", [G, list(recs)])


def logout(p):
    p.evaluate("() => { AMKCloud.signOut(); }")
    p.wait_for_url('**/index.html', timeout=15000, wait_until='domcontentloaded')


def cloud(p, uid):
    rows = json.loads(p.evaluate("localStorage.getItem('__fakedb')") or '{}').get('lesson_progress', [])
    return sorted((r['lesson'], r['grade_5']) for r in rows if r['user_id'] == uid)


def local(p):
    return sorted(x['lesson_num'] for x in p.evaluate(f"JSON.parse(localStorage.getItem('{G}') || '[]')"))


def session(browser, base):
    c = Ctx(browser, base, webgl=False)
    c.goto('404.html')
    return c, c.page


def t_switch(browser, base):
    c, p = session(browser, base)
    try:
        login(p, base, 'A')
        add(p, rec(1))
        p.evaluate("localStorage.setItem('amk_lesson_v2:automechanic:3', '{\"cur\":4}')")
        logout(p)
        check(cloud(p, 'A') == [(1, 5)], f'оценка A не отправлена при выходе: {cloud(p, "A")}')
        check(local(p) == [], 'после выхода прогресс A виден следующему')
        login(p, base, 'B')
        check(cloud(p, 'B') == [] and local(p) == [], f'оценки A попали к B: {cloud(p, "B")}')
        check(p.evaluate("localStorage.getItem('amk_lesson_v2:automechanic:3')") is None, 'B видит начатый урок A')
        add(p, rec(2, 4))
        logout(p)
        login(p, base, 'A')
        check(cloud(p, 'A') == [(1, 5)] and cloud(p, 'B') == [(2, 4)], 'оценки перемешались')
        check(local(p) == [1], f'прогресс A не вернулся: {local(p)}')
        check(p.evaluate("localStorage.getItem('amk_lesson_v2:automechanic:3')") == '{"cur":4}', 'начатый урок A потерян')
        check(not c.real_errors(), f'ошибки: {c.real_errors()[:3]}')
    finally:
        c.close()


def t_no_logout(browser, base):
    """Сессия A кончилась без выхода, сети не было; B входит — работа A не теряется и не уходит B."""
    c, p = session(browser, base)
    try:
        login(p, base, 'A')
        add(p, rec(1))
        p.evaluate("localStorage.setItem('__fake_fail', JSON.stringify(['lesson_progress']))")
        p.evaluate("localStorage.removeItem('__fake_user')")
        login(p, base, 'B')
        p.evaluate("localStorage.removeItem('__fake_fail')")
        login(p, base, 'B')
        check(cloud(p, 'B') == [] and local(p) == [], f'оценки A у B: {cloud(p, "B")}')
        login(p, base, 'A')
        p.wait_for_function("() => (JSON.parse(localStorage.getItem('__fakedb') || '{}').lesson_progress || []).some(r => r.user_id === 'A')", timeout=10000)
        check(cloud(p, 'A') == [(1, 5)], 'неотправленная оценка A потеряна')
    finally:
        c.close()


def t_live_switch(browser, base):
    """Смена пользователя событием, без ручной перезагрузки; прежняя версия хранила владельца только в снимке."""
    c, p = session(browser, base)
    try:
        p.evaluate("([g, r]) => { localStorage.setItem(g, JSON.stringify([r])); localStorage.setItem('amk_cloud_synced_v1', JSON.stringify({user:'A',rows:{}})); }", [G, rec(1)])
        login(p, base, 'A')
        check(p.locator('#amk-guest-progress').count() == 0, 'владельца спросили зря')
        check(cloud(p, 'A') == [(1, 5)], 'прежний прогресс A не отправлен')
        p.evaluate("() => { window.__old = 1; __fakeAuth({id:'B',email:'b@t'}); }")
        p.wait_for_function("() => !window.__old && window.AMKCloud && AMKCloud.user() && AMKCloud.user().id === 'B'", timeout=15000)
        p.wait_for_timeout(500)
        check(cloud(p, 'B') == [] and local(p) == [], 'после смены события оценки A у B')
    finally:
        c.close()


def t_guest(browser, base):
    for answer, want in (('[data-mine]', [(1, 5)]), ('[data-foreign]', [])):
        c, p = session(browser, base)
        try:
            add(p, rec(1))
            login(p, base, 'B')
            p.wait_for_selector('#amk-guest-progress', timeout=10000)
            check(cloud(p, 'B') == [], 'отправлено до ответа')
            p.evaluate('window.__old = 1')
            p.click(answer)
            p.wait_for_function("() => !window.__old && window.AMKCloud && AMKCloud.user()", timeout=15000)
            p.wait_for_timeout(500)
            check(cloud(p, 'B') == want, f'{answer}: в облаке {cloud(p, "B")}')
            check(p.locator('#amk-guest-progress').count() == 0, 'вопрос повторился')
            if not want:
                check(p.evaluate("Object.keys(localStorage).some(k => k.startsWith('amk_progress_stash:guest-'))"), 'чужая работа удалена')
        finally:
            c.close()


def t_quota(browser, base):
    c, p = session(browser, base)
    try:
        login(p, base, 'A')
        add(p, rec(1))
        # Место занято: старая копия уже в облаке — её можно убрать, неотправленную — нельзя
        p.evaluate("""() => { localStorage.setItem('amk_progress_stash:old', JSON.stringify({at:1,synced:true,data:{x:'y'.repeat(3000000)}}));
            localStorage.setItem('amk_progress_stash:keep', JSON.stringify({at:0,synced:false,data:{z:'1'}}));
            let n = 2000000; while (n > 10) { try { localStorage.setItem('fill' + n, 'x'.repeat(n)); } catch (e) {} n = Math.floor(n / 2); } }""")
        logout(p)
        keys = p.evaluate("Object.keys(localStorage)")
        check('amk_progress_stash:old' not in keys and 'amk_progress_stash:keep' in keys, f'убрано не то: {keys}')
        check(local(p) == [], 'прогресс A не отложен')
    finally:
        c.close()


def t_lesson_page(browser, base):
    """Страница урока при закрытии сохраняет состояние из памяти — оно не должно достаться другому."""
    key = 'amk_lesson_v2:automechanic:5'
    for how in ('event', 'logout'):
        c, p = session(browser, base)
        try:
            login(p, base, 'A')
            p.evaluate("k => localStorage.setItem(k, JSON.stringify({blocks:{},cur:0,elapsed:777,mistakes:[]}))", key)
            login(p, base, 'A', 'lesson.html?spec=automechanic&n=5')
            p.wait_for_selector('.lv-page', timeout=15000)
            if how == 'event':
                p.evaluate("() => { window.__old = 1; __fakeAuth({id:'B',email:'b@t'}); }")
                p.wait_for_function("() => !window.__old && window.AMKCloud && AMKCloud.user() && AMKCloud.user().id === 'B'", timeout=15000)
            else:
                logout(p)
                check(p.evaluate("k => localStorage.getItem(k)", key) is None, 'урок A остался после выхода')
            got = p.evaluate("k => (JSON.parse(localStorage.getItem(k)) || {}).elapsed || 0", key)
            check(got < 700, f'{how}: состояние урока A досталось другому')
            login(p, base, 'A')
            got = p.evaluate("k => (JSON.parse(localStorage.getItem(k)) || {}).elapsed || 0", key)
            check(got >= 777, f'{how}: состояние урока A потеряно ({got})')
        finally:
            c.close()


TESTS = [
    ('общий компьютер: открытый урок не достаётся другому', t_lesson_page),
    ('общий компьютер: выход и вход другого студента', t_switch),
    ('общий компьютер: вход без выхода и без сети', t_no_logout),
    ('общий компьютер: смена пользователя на открытой странице', t_live_switch),
    ('общий компьютер: работа без входа — спросить, чья', t_guest),
    ('общий компьютер: закончилось место в браузере', t_quota),
]
