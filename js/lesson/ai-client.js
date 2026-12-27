/*
 * AMK SkillHub · клиент ИИ (проверка практики и наставник урока)
 *
 * ИИ работает только на сервере: Supabase Edge Function `ai-mentor` (supabase/functions/ai-mentor).
 * Модель работает в Cloudflare Workers AI, её ключ хранится в секретах Supabase, в браузер не попадает. Функция пускает только
 * вошедших пользователей (JWT сессии) и считает лимит запросов.
 *
 * Если функция не развёрнута, пользователь не вошёл или лимит исчерпан:
 *   evaluate() → честная проверка по критериям задания (provider «Проверка по критериям, без ИИ»);
 *   mentor()   → { ok:false, reason } — интерфейс показывает подсказки, написанные автором урока.
 *
 * window.AMKAI = { status(), evaluate(payload), mentor(payload), offlineCheck(answer, criteria), isAiProvider(p) }
 */
(function () {
  'use strict';
  const FN = 'ai-mentor';
  const STATUS_KEY = 'amk.ai.status.v1';
  const STATUS_TTL = 5 * 60 * 1000;

  // Служебные слова критериев («проверено», «оформление»…) не считаются признаком раскрытого пункта
  const STOP = new Set(('проверено проверен проверена наличие описана описано описан измерено измерен выполнено выполнен ' +
    'соблюдены соблюдено стандарты стандарт оформления оформление регламент сдачи сдача также который которые которая ' +
    'этого этой этом через после перед между более менее всех всего очень можно нужно должен должна должны ' +
    'работы работа задания задание урока данного данные согласно является будет были было есть амк').split(/\s+/));

  function stem(w) { return w.length > 6 ? w.slice(0, w.length > 8 ? 6 : 5) : w; }
  function tokens(text) {
    return String(text || '').toLowerCase().replace(/ё/g, 'е')
      .split(/[^a-zа-я0-9+.,]+/i).map((t) => t.replace(/[.,]+$/, ''))
      .filter((t) => t && (/\d/.test(t) ? t.length >= 2 : t.length >= 4) && !STOP.has(t));
  }

  // Критерий может быть строкой или объектом { text, keys:[...] } — ключевые слова, по которым видно, что пункт раскрыт
  function offlineCheck(answer, criteria) {
    const ansStems = new Set(tokens(answer).map(stem));
    const low = String(answer || '').toLowerCase().replace(/ё/g, 'е');
    const words = String(answer || '').trim().split(/\s+/).filter(Boolean).length;
    const coveredList = [];
    const missedList = [];
    let techTotal = 0;
    let techCovered = 0;
    const generic = [];
    (criteria || []).forEach((c) => {
      const text = typeof c === 'string' ? c : String(c && c.text || '');
      if (!text) return;
      if (c && Array.isArray(c.keys) && c.keys.length) {
        techTotal++;
        // Ключ — вариант через «|»: достаточно любого синонима
        const hit = c.keys.filter((k) => String(k).toLowerCase().replace(/ё/g, 'е').split('|').some((v) => v && low.includes(v.trim()))).length;
        const ok = hit >= Math.max(1, Math.ceil(c.keys.length * (c.need || 0.5)));
        if (ok) techCovered++;
        (ok ? coveredList : missedList).push(text);
        return;
      }
      const keys = [...new Set(tokens(text).map(stem))];
      if (!keys.length) { generic.push(text); return; }
      techTotal++;
      const hits = keys.filter((k) => ansStems.has(k)).length;
      const ok = hits >= Math.min(2, keys.length) || hits / keys.length >= 0.5;
      if (ok) techCovered++;
      (ok ? coveredList : missedList).push(text);
    });
    generic.forEach((c) => ((techCovered > 0 && words >= 25) ? coveredList : missedList).push(c));
    const cov = techTotal ? techCovered / techTotal : (words >= 20 ? 0.5 : 0);
    let grade5 = cov >= 0.75 && words >= 25 ? 5 : cov >= 0.5 && words >= 15 ? 4 : cov >= 0.34 && words >= 12 ? 3 : 2;
    if (words < 8) grade5 = 2;
    const score100 = Math.max(20, Math.min(100, Math.round(25 + cov * 65 + Math.min(10, words / 5))));
    return { words, covered: coveredList.length, total: (criteria || []).length || 1, coveredList, missedList, grade5, score100 };
  }

  function isAiProvider(p) {
    const s = String(p || '');
    return !!s && !/без ИИ|Rubric|рубрик|Автопроверка|критери/i.test(s);
  }

  async function client() {
    if (!window.AMKCloud) return null;
    try { await window.AMKCloud.ready; } catch (e) { return null; }
    const c = window.AMKCloud.client && window.AMKCloud.client();
    const u = window.AMKCloud.user && window.AMKCloud.user();
    return c && u && c.functions ? c : null;
  }

  async function invoke(body, timeoutMs) {
    const c = await client();
    if (!c) return { ok: false, reason: 'signed-out' };
    const timer = new Promise((res) => setTimeout(() => res({ ok: false, reason: 'timeout' }), timeoutMs || 30000));
    const call = c.functions.invoke(FN, { body }).then(({ data, error }) => {
      if (error) {
        const st = error.context && error.context.status;
        return { ok: false, reason: ({ 404: 'not-deployed', 429: 'rate-limit', 503: 'no-key', 401: 'signed-out', 502: 'model-error' })[st] || (data && data.error) || error.message || 'error' };
      }
      if (!data || data.ok === false) return { ok: false, reason: (data && data.error) || 'empty' };
      return Object.assign({ ok: true }, data);
    }).catch((e) => ({ ok: false, reason: String(e && e.message || e) }));
    return Promise.race([call, timer]);
  }

  function readStatus() {
    try {
      const s = JSON.parse(sessionStorage.getItem(STATUS_KEY) || 'null');
      if (s && Date.now() - s.at < STATUS_TTL) return s;
    } catch (e) {}
    return null;
  }

  let statusP = null;
  // { ok, reason, model } — один ping на 5 минут, чтобы не тратить лимит
  function status(force) {
    if (!force) {
      const s = readStatus();
      if (s) return Promise.resolve(s);
      if (statusP) return statusP;
    }
    statusP = invoke({ mode: 'ping' }, 12000).then((r) => {
      const s = { ok: !!r.ok, reason: r.ok ? '' : r.reason, model: r.model || '', at: Date.now() };
      // «не вошёл» не кешируем: после входа статус должен обновиться сразу
      if (r.reason !== 'signed-out') { try { sessionStorage.setItem(STATUS_KEY, JSON.stringify(s)); } catch (e) {} }
      return s;
    }).finally(() => { statusP = null; });
    return statusP;
  }

  function reasonText(r) {
    return ({
      'signed-out': 'Войдите в аккаунт — ИИ доступен только вошедшим студентам.',
      'not-deployed': 'ИИ-сервис ещё не подключён администратором.',
      'rate-limit': 'Лимит запросов к ИИ на сегодня исчерпан.',
      'no-key': 'ИИ-сервис не настроен: нет ключа модели.',
      'model-error': 'ИИ сейчас не отвечает, попробуйте позже.',
      timeout: 'ИИ не ответил вовремя.'
    })[r] || 'ИИ сейчас недоступен.';
  }

  function capByTrust(g5, s100, trust) {
    if (trust < 45) return [2, Math.min(s100, 45)];
    if (trust < 70) return [Math.min(g5, 3), Math.min(s100, 68)];
    if (trust < 85) return [Math.min(g5, 4), Math.min(s100, 84)];
    return [g5, s100];
  }

  /*
   * payload: { spec, num, title, task, criteria[], rubric?, solution, elapsed, integrity, context? }
   * → evaluation { grade_5, score_100, passed, trust_score, integrity_report, verdict_title, time_analysis,
   *                feedback, strengths[], improvements[], provider, criteria_report[]? }
   */
  async function evaluate(payload) {
    const integrity = payload.integrity || (window.AMKAntiCheat && window.AMKAntiCheat.getReport && window.AMKAntiCheat.getReport()) || null;
    const trust = integrity && Number.isFinite(Number(integrity.trust_score)) ? Number(integrity.trust_score) : 100;
    const mins = Math.floor((payload.elapsed || 0) / 60);
    const secs = (payload.elapsed || 0) % 60;
    const r = await invoke({
      mode: 'evaluate',
      lesson: { spec: payload.spec, num: payload.num, title: payload.title },
      task: payload.task,
      criteria: (payload.criteria || []).map((c) => (typeof c === 'string' ? c : c.text)),
      rubric: payload.rubric || null,
      solution: String(payload.solution || '').slice(0, 8000),
      elapsed_seconds: payload.elapsed || 0,
      integrity: integrity ? { trust_score: trust, events: integrity.events || integrity.summary || null } : null,
      context: payload.context || null
    }, 60000);
    if (r.ok && r.evaluation) {
      const ev = r.evaluation;
      const [g5, s100] = capByTrust(Math.max(2, Math.min(5, Math.round(Number(ev.grade_5) || 2))), Math.max(0, Math.min(100, Math.round(Number(ev.score_100) || 0))), trust);
      return Object.assign({}, ev, {
        grade_5: g5, score_100: s100, passed: g5 >= 3, trust_score: trust,
        integrity_report: ev.integrity_report || (trust >= 85 ? 'Контроль самостоятельности пройден чисто.' : `Индекс честности ${trust}%.`),
        time_analysis: ev.time_analysis || `Затрачено времени: ${mins} мин ${secs} сек.`,
        provider: r.model ? `ИИ · ${r.model}` : 'ИИ'
      });
    }
    const crit = offlineCheck(payload.solution, payload.criteria);
    const [g5, s100] = capByTrust(crit.grade5, crit.score100, trust);
    return {
      grade_5: g5,
      score_100: s100,
      passed: g5 >= 3,
      trust_score: trust,
      integrity_report: trust >= 85 ? 'Контроль самостоятельности пройден чисто.' : `Индекс честности ${trust}% — зафиксированы нарушения режима самостоятельности.`,
      verdict_title: trust < 45 ? 'Работа не зачтена: признаки списывания'
        : (g5 < 3 ? 'Пока не зачтено: раскройте больше пунктов' : (g5 >= 4 ? 'Хорошее самостоятельное решение' : 'Зачтено, можно дополнить')),
      time_analysis: `Затрачено времени: ${mins} мин ${secs} сек.`,
      feedback: `Раскрыто пунктов: ${crit.covered} из ${crit.total}.` + (r.reason && r.reason !== 'signed-out' ? ` ${reasonText(r.reason)}` : ''),
      strengths: crit.coveredList.map((c) => `Раскрыто: ${c}`),
      improvements: crit.missedList.map((c) => `Не раскрыто: ${c}`),
      provider: 'Проверка по критериям (без ИИ)',
      offline_reason: r.reason
    };
  }

  /*
   * payload: { mode: 'explain'|'hint'|'mistake'|'exercise'|'recommend'|'chat', lesson:{spec,num,title},
   *            block:{type,title}, focus:{...}, message?, history?[], hint_level? }
   * → { ok:true, reply, model } | { ok:false, reason, reasonText }
   */
  async function mentor(payload) {
    const r = await invoke(Object.assign({}, payload, { mode: payload.mode || 'chat' }), 30000);
    if (r.ok && r.reply) return { ok: true, reply: String(r.reply), model: r.model || '' };
    if (r.reason === 'not-deployed' || r.reason === 'no-key') {
      try { sessionStorage.setItem(STATUS_KEY, JSON.stringify({ ok: false, reason: r.reason, at: Date.now() })); } catch (e) {}
    }
    return { ok: false, reason: r.reason || 'error', reasonText: reasonText(r.reason) };
  }

  window.AMKAI = { status, evaluate, mentor, offlineCheck, isAiProvider, reasonText };
})();
