/*
 * AMK SkillHub · прогресс студента: XP, уровни, ранги, достижения, цепочки, карта навыков, история
 *
 * Ничего не хранит отдельно: всё вычисляется из данных, которые уже синхронизируются с облаком
 * (lesson_progress через js/amk-cloud.js):
 *   skillhub.academy.completed.v1 — прочитанные главы / пройденная теория;
 *   amk_practicum_grades_v1       — оценки уроков (grade_5, score_100, ai_report.trust_score, updated_at);
 *   amk_lesson_stars_v1           — звёзды за уроки старого плеера.
 * Поэтому XP одинаковый на всех устройствах и не накручивается отдельно от оценок.
 *
 * window.AMKProgress = { compute(), lessonXp(rec, read), level(xp), SPECS }
 */
(function () {
  'use strict';
  const READ_KEY = 'skillhub.academy.completed.v1';
  const GRADES_KEY = 'amk_practicum_grades_v1';
  const SPECS = {
    it: { name: 'Web-разработка', short: 'WEB' },
    graphic_design: { name: 'Графический дизайн', short: 'ДИЗ' },
    autoelectric: { name: 'Автоэлектрика', short: 'АЭЛ' },
    hvac: { name: 'Холодильное оборудование и HVAC', short: 'HVAC' },
    automechanic: { name: 'Автомеханика', short: 'АМХ' }
  };
  const LESSONS_PER_SPEC = 20;

  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };

  // XP за урок: теория 20 + оценка (3 → 60, 4 → 90, 5 → 120) + до 30 за баллы сверх 70%
  function lessonXp(rec, isRead) {
    let xp = isRead ? 20 : 0;
    if (rec && rec.grade_5 >= 3) {
      xp += 30 * (rec.grade_5 - 1);
      xp += Math.max(0, Math.min(30, Math.round(((rec.score_100 || 0) - 70))));
    }
    return xp;
  }

  // Уровень: каждый следующий требует на 15% больше XP; ранги — по уровню
  const RANKS = [
    [1, 'Стажёр'], [3, 'Ученик мастера'], [6, 'Младший специалист'], [10, 'Специалист'], [15, 'Старший специалист'], [21, 'Мастер'], [28, 'Эксперт']
  ];
  function level(xp) {
    let lvl = 1;
    let need = 150;
    let base = 0;
    while (xp >= base + need) { base += need; lvl++; need = Math.round(need * 1.15); }
    const rank = RANKS.filter((r) => lvl >= r[0]).pop()[1];
    return { level: lvl, rank, into: xp - base, need, pct: Math.round((xp - base) / need * 100) };
  }

  const ACH = [
    { id: 'first', t: 'Первый допуск', d: 'Сдать первый урок на 3 и выше', test: (s) => s.passed >= 1 },
    { id: 'five', t: 'Пятёрка', d: 'Получить 5 за урок', test: (s) => s.fives >= 1 },
    { id: 'clean', t: 'Чистая работа', d: 'Сдать практику с честностью 100%', test: (s) => s.clean >= 1 },
    { id: 'streak3', t: 'Три дня подряд', d: 'Сдавать уроки три дня подряд', test: (s) => s.bestStreak >= 3 },
    { id: 'chain5', t: 'Цепочка', d: 'Пройти 5 уроков одной специальности подряд, без пропусков', test: (s) => s.bestChain >= 5 },
    { id: 'ten', t: 'Десять допусков', d: 'Сдать 10 уроков', test: (s) => s.passed >= 10 },
    { id: 'all5', t: 'Отличник курса', d: 'Сдать все уроки специальности на 5', test: (s) => s.specAllFive },
    { id: 'spec', t: 'Курс пройден', d: 'Сдать все 20 уроков специальности', test: (s) => s.specComplete },
    { id: 'wide', t: 'Широкий профиль', d: 'Сдать уроки трёх специальностей', test: (s) => s.specsTouched >= 3 }
  ];

  function compute() {
    const readSet = new Set(read(READ_KEY, []));
    const grades = read(GRADES_KEY, []).filter((g) => g && SPECS[g.specialty]);
    const byKey = {};
    grades.forEach((g) => { byKey[g.id] = g; });
    let xp = 0;
    const perSpec = {};
    Object.keys(SPECS).forEach((s) => { perSpec[s] = { done: 0, fives: 0, xp: 0, avg: 0, sum: 0, chain: 0, bestChain: 0, lessons: [] }; });
    Object.keys(SPECS).forEach((s) => {
      const p = perSpec[s];
      for (let n = 1; n <= LESSONS_PER_SPEC; n++) {
        const k = `${s}:${n}`;
        const r = byKey[k];
        const lx = lessonXp(r, readSet.has(k));
        xp += lx;
        p.xp += lx;
        const ok = r && r.grade_5 >= 3;
        p.lessons.push({ n, grade: r ? r.grade_5 : null, read: readSet.has(k), xp: lx });
        if (ok) { p.done++; p.sum += r.grade_5; if (r.grade_5 === 5) p.fives++; p.chain++; p.bestChain = Math.max(p.bestChain, p.chain); } else p.chain = 0;
      }
      p.avg = p.done ? Math.round(p.sum / p.done * 10) / 10 : 0;
    });
    // Дни сдачи → серии
    const days = [...new Set(grades.filter((g) => g.grade_5 >= 3 && g.updated_at).map((g) => g.updated_at.slice(0, 10)))].sort();
    let streak = 0;
    let bestStreak = 0;
    let prev = null;
    days.forEach((d) => {
      const t = Date.parse(d + 'T00:00:00Z');
      streak = prev != null && t - prev === 86400000 ? streak + 1 : 1;
      bestStreak = Math.max(bestStreak, streak);
      prev = t;
    });
    const today = new Date().toISOString().slice(0, 10);
    const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const currentStreak = days.length && (days[days.length - 1] === today || days[days.length - 1] === yest) ? streak : 0;
    const stats = {
      passed: grades.filter((g) => g.grade_5 >= 3).length,
      fives: grades.filter((g) => g.grade_5 === 5).length,
      clean: grades.filter((g) => g.answer_text && g.ai_report && g.ai_report.trust_score === 100 && g.grade_5 >= 3).length,
      bestStreak,
      bestChain: Math.max(...Object.values(perSpec).map((p) => p.bestChain)),
      specComplete: Object.values(perSpec).some((p) => p.done === LESSONS_PER_SPEC),
      specAllFive: Object.values(perSpec).some((p) => p.fives === LESSONS_PER_SPEC),
      specsTouched: Object.values(perSpec).filter((p) => p.done > 0).length
    };
    const history = grades.filter((g) => g.updated_at).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 30)
      .map((g) => ({ id: g.id, spec: g.specialty, n: g.lesson_num, title: g.title, grade: g.grade_5, at: g.updated_at, xp: lessonXp(g, readSet.has(g.id)) }));
    return {
      xp, lvl: level(xp), stats, perSpec, history, currentStreak,
      achievements: ACH.map((a) => ({ id: a.id, t: a.t, d: a.d, got: !!a.test(stats) }))
    };
  }

  window.AMKProgress = { compute, lessonXp, level, SPECS, ACH };
})();
