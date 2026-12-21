"""Базовые проверки плеера: открытие уроков, оценки, синхронизация с облаком."""
import json
from harness import Ctx, check

SPECS = ['it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic']
USER = {'id': 'u-test', 'email': 'student@test.local'}


def lesson_url(spec, n):
    return f'lesson_player.html?catalog=1&specialty={spec}&task={n}&preview=1&legacy=1'


def t_open_all_specs(browser, base):
    for spec in SPECS:
        c = Ctx(browser, base)
        try:
            p = c.goto(lesson_url(spec, 1))
            p.wait_for_selector('#lp-block-canvas', timeout=15000)
            p.wait_for_timeout(800)
            txt = p.inner_text('main')
            check(len(txt) > 200, f'{spec}: пустой урок')
            errs = c.real_errors()
            check(not errs, f'{spec}: ошибки консоли {errs[:3]}')
            check(not c.failed, f'{spec}: битые запросы {c.failed[:3]}')
        finally:
            c.close()


def t_quiz_keeps_practice(browser, base):
    c = Ctx(browser, base)
    try:
        p = c.goto(lesson_url('hvac', 2))
        p.wait_for_selector('#lp-block-canvas', timeout=15000)
        recs = p.evaluate("""() => {
            savePracticumGradeRecord('hvac', 2, 'T', 5, 92, 300, 'ok', 'Мой ответ', {kind:'practical', provider:'Gemini', verdict_title:'Зачтено', strengths:['a'], improvements:[]});
            savePracticumGradeRecord('hvac', 2, 'T', 3, 70, 10, 'Тест', '', {kind:'quiz', provider:'Автопроверка теста'});
            return JSON.parse(localStorage.getItem('amk_practicum_grades_v1'));
        }""")
        r = [x for x in recs if x['id'] == 'hvac:2'][0]
        check(r['answer_text'] == 'Мой ответ', 'ответ практики потерян')
        check(r['grade_5'] == 5 and r['ai_report']['kind'] == 'practical', f'практика затёрта тестом: {r}')
        check(r.get('quiz_grade_5') == 3, 'оценка теста не сохранена рядом')
        bad = p.evaluate("""() => { savePracticumGradeRecord('hvac', 3, 'T', NaN, undefined, 0, '', '', null);
            return JSON.parse(localStorage.getItem('amk_practicum_grades_v1')).filter(x=>x.id==='hvac:3').length; }""")
        check(bad == 0, 'некорректная оценка сохранена как 4/80')
    finally:
        c.close()


def t_cloud_sync(browser, base):
    c = Ctx(browser, base, user=USER)
    try:
        p = c.goto(lesson_url('automechanic', 4))
        p.wait_for_selector('#lp-block-canvas', timeout=15000)
        p.wait_for_function('window.AMKCloud && AMKCloud.user && AMKCloud.user()', timeout=10000)
        p.evaluate("""() => savePracticumGradeRecord('automechanic', 4, 'Смазка', 4, 81, 600, 'fb', 'Ответ студента', {kind:'practical', provider:'Gemini', verdict_title:'v'})""")
        res = p.evaluate('() => AMKCloud.syncProgress()')
        check(res and res.get('ok'), f'синхронизация не прошла: {res}')
        db = p.evaluate("() => JSON.parse(localStorage.getItem('__fakedb'))")
        rows = [r for r in db.get('lesson_progress', []) if r['specialty'] == 'automechanic' and r['lesson'] == 4]
        check(rows and rows[0]['grade_5'] == 4 and rows[0]['answer_text'] == 'Ответ студента', f'в облаке нет записи: {rows}')
    finally:
        c.close()


def t_mobile_layout(browser, base):
    c = Ctx(browser, base, viewport=(375, 812))
    try:
        p = c.goto(lesson_url('autoelectric', 5))
        p.wait_for_selector('#lp-block-canvas', timeout=15000)
        p.wait_for_timeout(500)
        sw = p.evaluate('document.documentElement.scrollWidth')
        check(sw <= 380, f'горизонтальная прокрутка на мобильном: {sw}px')
    finally:
        c.close()


TESTS = [
    ('плеер: урок 1 каждой специальности без ошибок', t_open_all_specs),
    ('оценки: тест не затирает практику, нет 4/80 по умолчанию', t_quiz_keeps_practice),
    ('облако: оценка и ответ уходят в lesson_progress', t_cloud_sync),
    ('мобильный: нет горизонтальной прокрутки', t_mobile_layout),
]
