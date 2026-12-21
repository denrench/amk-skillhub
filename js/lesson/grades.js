/*
 * AMK SkillHub · зачётка практикума (единственное место записи оценок урока)
 *
 * localStorage['amk_practicum_grades_v1'] — массив записей { id:"spec:num", specialty, lesson_num, title,
 *   grade_5, score_100, elapsed_seconds, feedback, answer_text?, ai_report?, quiz_grade_5?, updated_at }.
 * js/amk-cloud.js синхронизирует его с таблицей lesson_progress (лучшая оценка побеждает),
 * review.html показывает answer_text и ai_report проверяющему.
 *
 * window.AMKGrades = { save(...), get(spec, num), all() }
 * Глобальная savePracticumGradeRecord оставлена для старого плеера (тот же код).
 */
(function () {
  'use strict';
  const KEY = 'amk_practicum_grades_v1';

  function all() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }

  function get(spec, num) {
    return all().find((x) => x && x.id === `${spec}:${Number(num)}`) || null;
  }

  function save(spec, num, title, grade5, score100, elapsedSec, feedback, answerText, evaluation) {
    try {
      const list = all();
      const id = `${spec}:${num}`;
      const g5 = Number(grade5);
      const s100 = Number(score100);
      if (!Number.isFinite(g5) || !Number.isFinite(s100)) return false;
      const kind = (evaluation && evaluation.kind) || (answerText ? 'practical' : 'quiz');
      const prevIdx = list.findIndex((x) => x && x.id === id);
      const prev = prevIdx >= 0 ? list[prevIdx] : null;
      // Тест не затирает уже сданную практику: ответ, разбор и оценка практики остаются
      if (kind === 'quiz' && prev && (prev.answer_text || (prev.ai_report && prev.ai_report.kind === 'practical'))) {
        prev.quiz_grade_5 = Math.max(2, Math.min(5, Math.round(g5)));
        prev.quiz_score_100 = Math.max(0, Math.min(100, Math.round(s100)));
        localStorage.setItem(KEY, JSON.stringify(list));
        return true;
      }
      const rec = {
        id,
        specialty: spec,
        lesson_num: Number(num),
        title: String(title || `Урок ${num}`).replace(/^Урок\s*\d+\.\s*/i, ''),
        grade_5: Math.max(2, Math.min(5, Math.round(g5))),
        score_100: Math.max(0, Math.min(100, Math.round(s100))),
        elapsed_seconds: Number(elapsedSec || 0),
        feedback: String(feedback || ''),
        updated_at: new Date().toISOString()
      };
      if (answerText) rec.answer_text = String(answerText).slice(0, 20000);
      if (evaluation && typeof evaluation === 'object') {
        const arr = (v) => (Array.isArray(v) ? v.slice(0, 12).map((x) => String(x).slice(0, 400)) : []);
        rec.ai_report = {
          verdict: String(evaluation.verdict_title || '').slice(0, 300),
          strengths: arr(evaluation.strengths),
          improvements: arr(evaluation.improvements),
          trust_score: Number.isFinite(Number(evaluation.trust_score)) ? Number(evaluation.trust_score) : null,
          integrity: String(evaluation.integrity_report || '').slice(0, 600),
          time: String(evaluation.time_analysis || '').slice(0, 200),
          provider: String(evaluation.provider || 'Проверка').slice(0, 120),
          kind
        };
        // Урок v2: из чего сложилась итоговая оценка (теория, лаборатория, испытание, тест)
        if (evaluation.breakdown && typeof evaluation.breakdown === 'object') {
          const b = {};
          Object.keys(evaluation.breakdown).slice(0, 10).forEach((k) => {
            const v = Number(evaluation.breakdown[k]);
            if (Number.isFinite(v)) b[String(k).slice(0, 30)] = Math.round(v);
          });
          rec.ai_report.breakdown = b;
        }
        if (evaluation.practice_grade_5) rec.ai_report.practice_grade_5 = Number(evaluation.practice_grade_5);
      }
      if (prev && prev.quiz_grade_5 && kind !== 'quiz') rec.quiz_grade_5 = prev.quiz_grade_5;
      if (prevIdx >= 0) list[prevIdx] = rec;
      else list.push(rec);
      list.sort((a, b) => (a.specialty === b.specialty ? a.lesson_num - b.lesson_num : String(a.specialty).localeCompare(b.specialty)));
      localStorage.setItem(KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  window.AMKGrades = { save, get, all, KEY };
})();
