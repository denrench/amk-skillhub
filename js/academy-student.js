/*
 * AMK SkillHub · личный кабинет студента (student.html).
 * Все данные — из Supabase: профиль, lesson_progress (главы и оценки), группа студента.
 * Перед чтением отправляем в облако то, что сдано на этом устройстве (AMKCloud.syncProgress).
 */
(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const PASS = 3; // оценка, с которой урок зачтён

  function addListItem(list, title, subtitle, href) {
    const item = document.createElement('li');
    const heading = document.createElement(href ? 'a' : 'strong');
    if (href) heading.href = href;
    heading.textContent = title;
    const text = document.createElement('p');
    text.className = 'muted';
    text.textContent = subtitle;
    item.append(heading, text);
    list.append(item);
  }

  const shorten = (s, n) => (s.length > n ? s.slice(0, n).trimEnd() + '…' : s);
  const fmtDate = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };

  function gate(text, { signIn = false, retry = false } = {}) {
    $('[data-dashboard]').hidden = true;
    $('[data-gate]').hidden = false;
    $('[data-gate-status]').textContent = text;
    $('[data-gate-actions]').hidden = !signIn;
    $('[data-reload]').hidden = !retry;
  }

  function showReading(slug, course, rows) {
    const lessons = window.AcademyLessons[slug];
    const byLesson = new Map(rows.filter((r) => r.specialty === slug).map((r) => [r.lesson, r]));
    const nums = lessons.map((_, i) => i + 1);
    const passed = nums.filter((n) => (byLesson.get(n)?.grade_5 || 0) >= PASS);
    const next = nums.find((n) => !passed.includes(n));
    const progress = $('[data-progress]');
    progress.max = lessons.length;
    progress.value = passed.length;
    progress.hidden = false;
    $('[data-count]').textContent = `${passed.length} / ${lessons.length}`;
    const status = $('[data-reading-status]');
    const link = $('[data-continue]');
    if (!next) {
      $('[data-lesson-title]').textContent = course;
      status.textContent = 'Все уроки направления сданы. Можно вернуться к учебнику и повторить темы.';
      link.href = `learn.html?course=${slug}`;
      link.textContent = 'Повторить материал';
      return;
    }
    const row = byLesson.get(next);
    const LP = window.LearningPath;
    $('[data-lesson-title]').textContent = (row && row.title) || lessons[next - 1][0];
    status.textContent = `Урок ${next} · ${course}`;
    // Глава прочитана или урок уже сдавали — сразу в урок, иначе по маршруту «учебник → урок»
    const toLesson = LP.hasV2(slug, next) || (row && (row.chapter_read || row.grade_5));
    link.href = toLesson ? LP.lessonHref(slug, next) : LP.chapterHref(slug, next);
    link.textContent = row && row.grade_5 ? 'Пересдать урок' : toLesson ? 'Открыть урок' : 'Читать главу';
  }

  function showPractice(slug, rows) {
    const list = $('[data-practice-list]');
    const LP = window.LearningPath;
    $('[data-practice-link]').href = `tasks.html?specialty=${slug}`;
    const title = (r) => r.title || (window.AcademyLessons[r.specialty]?.[r.lesson - 1] || [])[0] || `Урок ${r.lesson}`;
    const todo = rows
      .filter((r) => (r.grade_5 ? r.grade_5 < PASS : r.chapter_read))
      .sort((a, b) => (b.grade_5 ? 1 : 0) - (a.grade_5 ? 1 : 0) || a.lesson - b.lesson);
    list.replaceChildren();
    todo.slice(0, 5).forEach((r) => addListItem(list, `Урок ${r.lesson}. ${title(r)}`,
      r.grade_5 ? `Оценка ${r.grade_5} — не зачтено, нужно пересдать` : 'Глава прочитана, урок ещё не сдан',
      LP.lessonHref(r.specialty, r.lesson)));
    $('[data-practice-status]').textContent = todo.length
      ? `Ждут сдачи: ${todo.length}`
      : 'Долгов нет: всё, что вы начали, сдано.';
  }

  function showGrades(rows) {
    const graded = rows.filter((r) => r.grade_5).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    const list = $('[data-grades-list]');
    list.replaceChildren();
    graded.slice(0, 4).forEach((r) => addListItem(list, `${r.grade_5} · ${r.title || `Урок ${r.lesson}`}`,
      [fmtDate(r.updated_at), r.feedback ? shorten(r.feedback, 140) : ''].filter(Boolean).join(' · ')));
    const avg = graded.reduce((s, r) => s + r.grade_5, 0) / (graded.length || 1);
    $('[data-grades-status]').textContent = graded.length
      ? `Средняя оценка ${avg.toFixed(1).replace('.', ',')} · работ: ${graded.length}`
      : 'Оценок пока нет. Они появятся после первого сданного урока.';
  }

  async function showGroup(client, userId) {
    const status = $('[data-group-status]');
    const join = $('[data-group-join]');
    try {
      const { data: mine, error } = await client.from('memberships').select('workspace_id, group_id').eq('user_id', userId).eq('role', 'student');
      if (error) throw error;
      if (!mine.length) {
        status.textContent = 'Вы пока не в группе. Возьмите код у преподавателя — тогда он увидит ваши оценки.';
        join.hidden = false;
        return;
      }
      const [ws, gr] = await Promise.all([
        client.from('workspaces').select('id, name').in('id', mine.map((m) => m.workspace_id)),
        client.from('workspace_groups').select('id, name').in('id', mine.map((m) => m.group_id).filter(Boolean))
      ]);
      if (ws.error || gr.error) throw ws.error || gr.error;
      const name = (res, id) => (res.data.find((x) => x.id === id) || {}).name;
      const list = $('[data-group-list]');
      list.replaceChildren();
      mine.forEach((m) => addListItem(list, name(gr, m.group_id) || 'Без группы', name(ws, m.workspace_id) || ''));
      status.textContent = 'Преподаватель видит ваши работы и оценки.';
    } catch {
      status.textContent = 'Не удалось загрузить группу. Обновите страницу.';
    }
  }

  async function start() {
    const cloud = window.AMKCloud;
    const client = cloud && await cloud.ready;
    if (!client) return gate('Не удалось подключиться к серверу аккаунтов. Проверьте интернет.', { retry: true });
    const user = cloud.user();
    if (!user) return gate('Войдите, чтобы увидеть свой прогресс и оценки.', { signIn: true });
    if (cloud.isTeacher()) { location.replace('teach.html'); return; }

    const sync = await cloud.syncProgress();
    const { data: rows, error } = await client.from('lesson_progress')
      .select('specialty, lesson, chapter_read, grade_5, title, feedback, updated_at').eq('user_id', user.id);
    if (error) return gate('Не удалось загрузить прогресс. Попробуйте ещё раз.', { retry: true });

    const p = cloud.profile() || {};
    const slug = Object.hasOwn(window.AcademyLessons, p.specialty_slug) ? p.specialty_slug : 'it';
    const course = (window.EDU_COURSES.find((c) => c.slug === slug) || {}).short_title || 'Текущий курс';
    const name = p.first_name && p.first_name !== '—' ? p.first_name : String(user.email || '').split('@')[0];
    $('[data-greeting]').textContent = `Здравствуйте, ${name}!`;
    $('[data-context]').textContent = [course, p.student_number].filter(Boolean).join(' · ');
    showReading(slug, course, rows);
    showPractice(slug, rows);
    showGrades(rows);
    const note = $('[data-dashboard-status]');
    note.textContent = sync && sync.ok ? '' : 'Последние результаты с этого устройства ещё не отправлены в облако. Они сохранены здесь и отправятся, когда появится связь.';
    note.hidden = !note.textContent;
    $('[data-gate]').hidden = true;
    $('[data-dashboard]').hidden = false;
    $('[data-logout]').hidden = false;
    await showGroup(client, user.id);
    // Вход или выход в другой вкладке — показываем кабинет нужного человека
    document.addEventListener('amk:auth', () => { if ((cloud.user() || {}).id !== user.id) location.reload(); });
  }

  $('[data-reload]').addEventListener('click', () => location.reload());
  $('[data-logout]').addEventListener('click', (e) => { e.currentTarget.disabled = true; window.AMKCloud.signOut(); });
  const run = () => start().catch(() => gate('Не удалось загрузить кабинет. Попробуйте ещё раз.', { retry: true }));
  // amk-cloud.js подключён последним, поэтому ждём готовности документа
  if (document.readyState === 'complete') run(); else document.addEventListener('DOMContentLoaded', run);
})();
