// AMK SkillHub · ИИ-наставник и проверка практики (Supabase Edge Function, Deno)
//
// Развёртывание (один раз, из корня репозитория):
//   supabase login
//   supabase link --project-ref <ref проекта>
//   supabase secrets set GEMINI_API_KEY=<ключ Google AI Studio>
//   supabase functions deploy ai-mentor
// Необязательно: GEMINI_MODEL (по умолчанию gemini-2.5-flash), AI_DAILY_LIMIT (по умолчанию 120).
//
// Кто может звать: только вошедший пользователь (JWT сессии в заголовке Authorization, его
// подставляет supabase-js). Ключ модели живёт в секретах и в браузер не попадает.
// Лимит: таблица public.ai_usage (см. supabase/schema.sql), пишет её только эта функция.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SPEC_NAMES: Record<string, string> = {
  it: 'веб-разработка',
  graphic_design: 'графический и мультимедийный дизайн',
  autoelectric: 'автоэлектрика',
  hvac: 'холодильное оборудование и HVAC',
  automechanic: 'автомеханика',
};

const MODES = new Set(['ping', 'evaluate', 'chat', 'explain', 'hint', 'mistake', 'exercise', 'recommend']);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

const clip = (v: unknown, n: number) => String(v ?? '').slice(0, n);

function mentorSystem(spec: string) {
  return [
    `Ты — наставник колледжа по специальности «${SPEC_NAMES[spec] || spec}». Отвечаешь студенту прямо во время урока.`,
    'Правила:',
    '1. Пиши по-русски, коротко: 3–8 предложений или короткий список. Без вступлений и похвалы ради похвалы.',
    '2. Опирайся на контекст урока ниже. Если вопрос вне темы урока — ответь кратко и верни к теме.',
    '3. Не выдумывай цифры, нормы и марки. Если точное значение зависит от производителя или модели — так и скажи и подскажи, где его смотреть (руководство по ремонту, паспорт оборудования, документация).',
    '4. Никогда не давай готовый ответ на текущее задание, тест или практику: только наводящие вопросы, принцип, следующий шаг.',
    '5. Безопасность: если речь о высоком напряжении, хладагентах, подъёмнике, горячем двигателе — одной фразой напомни про меры безопасности.',
  ].join('\n');
}

const MODE_TASK: Record<string, string> = {
  chat: 'Ответь на вопрос студента.',
  explain: 'Объясни текущий шаг урока другими словами, чем в учебнике: через пример из мастерской/производства. Закончи одним вопросом на понимание.',
  hint: 'Дай подсказку к текущему заданию. Уровень подсказки указан в hint_level: 1 — только направление мысли, 2 — какой принцип/параметр проверить, 3 — первый шаг решения. Готовый ответ запрещён.',
  mistake: 'Студент ошибся. Разбери, почему выбранный ответ неверен и какое рассуждение привело к ошибке. Правильный ответ прямо не называй — подведи к нему вопросом.',
  exercise: 'Придумай одно короткое упражнение по теме урока (с конкретными данными из контекста, без выдуманных норм) и скажи, как студент сам проверит себя. Решение не давай.',
  recommend: 'По списку ошибок студента скажи, какие 2–3 темы повторить и в каком порядке, и почему. Опирайся только на темы урока из контекста.',
};

function lessonContext(b: any) {
  const l = b.lesson || {};
  const parts = [
    `Урок: ${clip(l.title, 200)} (специальность ${clip(l.spec, 30)}, №${Number(l.num) || ''}).`,
  ];
  if (b.block) parts.push(`Текущий блок урока: ${clip(b.block.type, 30)} — ${clip(b.block.title, 200)}.`);
  if (b.focus) parts.push('Контекст блока (JSON):\n' + clip(JSON.stringify(b.focus), 3500));
  return parts.join('\n');
}

async function gemini(key: string, model: string, system: string, contents: unknown[], jsonMode: boolean) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: {
        temperature: jsonMode ? 0.2 : 0.5,
        maxOutputTokens: jsonMode ? 1400 : 700,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });
  if (!res.ok) throw new Error(`gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('').trim();
  if (!text) throw new Error('gemini: пустой ответ');
  return text;
}

function evaluatePrompt(b: any) {
  const crit = (Array.isArray(b.criteria) ? b.criteria : []).slice(0, 12).map((c: unknown, i: number) => `${i + 1}. ${clip(c, 300)}`).join('\n');
  const system = [
    `Ты — экзаменатор колледжа по специальности «${SPEC_NAMES[b.lesson?.spec] || ''}». Проверяешь письменное практическое решение студента.`,
    'Оцени строго по критериям. Не придумывай требований сверх критериев. Фактическая ошибка в профессиональном содержании снижает оценку, даже если пункт формально упомянут.',
    'Если решение пустое, не по теме или набор слов — оценка 2.',
    'Шкала: 5 — все критерии раскрыты верно и конкретно; 4 — раскрыто большинство, мелкие неточности; 3 — раскрыта половина или есть существенная ошибка; 2 — меньше половины или грубые ошибки.',
    'Ответ — только JSON: {"grade_5":int,"score_100":int,"verdict_title":str,"feedback":str,"strengths":[str],"improvements":[str],"criteria_report":[{"criterion":str,"met":bool,"comment":str}]}.',
    'feedback — 2–4 предложения по делу. improvements — конкретно, что дописать или исправить, без готового текста ответа.',
  ].join('\n');
  const user = [
    `Урок: ${clip(b.lesson?.title, 200)}`,
    `Задание:\n${clip(b.task, 2500)}`,
    `Критерии:\n${crit || '—'}`,
    b.rubric ? `Дополнительно для проверяющего (эталонные признаки, студент их не видит):\n${clip(JSON.stringify(b.rubric), 2000)}` : '',
    `Время работы: ${Math.round((Number(b.elapsed_seconds) || 0) / 60)} мин.`,
    `Решение студента:\n"""\n${clip(b.solution, 8000)}\n"""`,
  ].filter(Boolean).join('\n\n');
  return { system, user };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const key = Deno.env.get('GEMINI_API_KEY') || '';
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
  const limit = Number(Deno.env.get('AI_DAILY_LIMIT') || 120);

  const auth = req.headers.get('Authorization') || '';
  const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ ok: false, error: 'signed-out' }, 401);

  let b: any;
  try { b = await req.json(); } catch { return json({ ok: false, error: 'bad-json' }, 400); }
  const mode = String(b?.mode || 'chat');
  if (!MODES.has(mode)) return json({ ok: false, error: 'bad-mode' }, 400);
  if (!key) return json({ ok: false, error: 'no-key' }, 503);
  if (mode === 'ping') return json({ ok: true, model });

  // Лимит на сутки: атомарный счётчик в БД (функция public.ai_take)
  const admin = createClient(url, service);
  const { data: allowed, error: limErr } = await admin.rpc('ai_take', { p_user: user.id, p_limit: limit, p_kind: mode === 'evaluate' ? 'evaluate' : 'mentor' });
  if (limErr) return json({ ok: false, error: 'limit-check' }, 500);
  if (!allowed) return json({ ok: false, error: 'rate-limit' }, 429);

  try {
    if (mode === 'evaluate') {
      const { system, user: u } = evaluatePrompt(b);
      const raw = await gemini(key, model, system, [{ role: 'user', parts: [{ text: u }] }], true);
      let ev: any;
      try { ev = JSON.parse(raw); } catch { throw new Error('ответ модели не JSON'); }
      const g = Math.max(2, Math.min(5, Math.round(Number(ev.grade_5) || 2)));
      const s = Math.max(0, Math.min(100, Math.round(Number(ev.score_100) || 0)));
      const arr = (v: unknown) => (Array.isArray(v) ? v.slice(0, 8).map((x) => clip(x, 300)) : []);
      return json({
        ok: true, model,
        evaluation: {
          grade_5: g, score_100: s,
          verdict_title: clip(ev.verdict_title, 200),
          feedback: clip(ev.feedback, 1200),
          strengths: arr(ev.strengths),
          improvements: arr(ev.improvements),
          criteria_report: Array.isArray(ev.criteria_report)
            ? ev.criteria_report.slice(0, 12).map((c: any) => ({ criterion: clip(c?.criterion, 300), met: !!c?.met, comment: clip(c?.comment, 300) }))
            : [],
        },
      });
    }

    const history = (Array.isArray(b.history) ? b.history : []).slice(-6).map((h: any) => ({
      role: h?.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: clip(h?.content, 1500) }],
    }));
    const ask = [
      lessonContext(b),
      `Задача наставника: ${MODE_TASK[mode]}`,
      mode === 'hint' ? `hint_level: ${Math.max(1, Math.min(3, Number(b.hint_level) || 1))}` : '',
      b.message ? `Сообщение студента: ${clip(b.message, 1500)}` : '',
    ].filter(Boolean).join('\n\n');
    const reply = await gemini(key, model, mentorSystem(String(b.lesson?.spec || '')), [...history, { role: 'user', parts: [{ text: ask }] }], false);
    return json({ ok: true, model, reply: clip(reply, 4000) });
  } catch (e) {
    console.error('ai-mentor', mode, String(e));
    return json({ ok: false, error: 'model-error' }, 502);
  }
});
