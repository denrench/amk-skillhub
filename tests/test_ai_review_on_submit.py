# -*- coding: utf-8 -*-
"""
ИИ проверяет каждую сданную студентом работу (/api/tasks/submit).
Провайдер ИИ подменяется заглушкой: тест проверяет, что сервер берёт балл у ИИ,
сохраняет отзыв в работе, а без ИИ — как раньше отправляет работу преподавателю.
Запуск: python -m unittest tests.test_ai_review_on_submit
"""
from __future__ import annotations

import os
import sys
import unittest
from unittest.mock import patch

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import test_m1_foundation as m1  # noqa: E402  (изолированная БД во %TEMP%)
from test_m1_foundation import M1TestBase  # noqa: E402

FAKE_REVIEW = {
    "recommended_score": 78,
    "max_score": 100,
    "criteria_checks": [{"criterion": "Семантическая разметка", "status": "passed", "comment": "header/main/footer на месте"}],
    "draft_feedback": "Разметка корректная, не хватает описаний изображений.",
    "strengths": ["Семантические теги"],
    "improvements": ["Добавьте alt у картинок"],
    "provider": "test",
}

CODE = "<!DOCTYPE html><html><body><header>Шапка</header><main><img src='a.png'></main></body></html>"


def setUpModule():
    m1._bootstrap_isolated_server()


class TestAiReviewOnSubmit(M1TestBase):
    def _submit(self, client, csrf):
        return client.post(
            "/api/tasks/submit",
            json={"specialty_slug": "it", "task_number": 1, "score": 100, "submitted_code": CODE},
            headers={"X-CSRF-Token": csrf},
        )

    def test_ai_sets_score_and_saves_feedback(self):
        c, u, csrf = self.register_and_login(role="student", specialty_slug="it", group_name="ИС-21")
        with patch("eduspace_ai.review_submission_ai", return_value=dict(FAKE_REVIEW)) as fake:
            r = self._submit(c, csrf)
        self.assertEqual(r.status_code, 200, r.get_data(as_text=True))
        d = r.get_json()
        fake.assert_called_once()
        self.assertTrue(d.get("ai_checked"))
        # Клиент прислал score=100, но балл ставит ИИ
        self.assertEqual(d["score"], 78)
        self.assertEqual(d["grade_letter"], "C")
        with m1.server.app.app_context():
            row = m1.server.get_db().execute(
                "SELECT score, teacher_comment FROM task_submissions WHERE user_id = ? AND task_number = 1", (u["id"],)
            ).fetchone()
        self.assertEqual(row["score"], 78)
        self.assertTrue(row["teacher_comment"].startswith("Проверка ИИ:"))
        self.assertIn("Добавьте alt у картинок", row["teacher_comment"])

    def test_without_ai_work_waits_for_teacher(self):
        c, u, csrf = self.register_and_login(role="student", specialty_slug="it", group_name="ИС-21")
        with patch("eduspace_ai.review_submission_ai", side_effect=RuntimeError("no key")):
            r = self._submit(c, csrf)
        self.assertEqual(r.status_code, 200, r.get_data(as_text=True))
        d = r.get_json()
        self.assertFalse(d.get("ai_checked"))
        self.assertEqual(d["score"], 0)
        self.assertEqual(d["status"], "Отправлено на проверку")


if __name__ == "__main__":
    unittest.main()
