/*
 * Подключение к Supabase (аккаунты AMK SkillHub).
 *
 * url     — Project URL из Supabase: Project Settings → API.
 * anonKey — ключ «anon» / «publishable» оттуда же. Он публичный и рассчитан
 *           на то, чтобы лежать в коде сайта: доступ к данным ограничивают
 *           правила RLS из supabase/schema.sql.
 *
 * Никогда не кладите сюда ключ service_role — он обходит все правила доступа.
 */
window.AMK_SUPABASE = {
  url: 'https://bbvfvncmpqltjzxoxxuz.supabase.co',
  anonKey: 'sb_publishable_zVJeV_t0hhY60dSvFPFprA_V17Soom8'
};
