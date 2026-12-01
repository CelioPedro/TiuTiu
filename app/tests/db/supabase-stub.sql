-- Simula o que o Supabase já traz pronto, para rodar as migrações num Postgres local (PGlite).
-- Não vai para produção: lá o Supabase fornece tudo isto.
create role anon nologin;
create role authenticated nologin;
create schema auth;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
create table auth.users (id uuid primary key, phone text);
-- igual ao Supabase: o id do usuário vem do token (aqui, de uma configuração da sessão)
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated;
