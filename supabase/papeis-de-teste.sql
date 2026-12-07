-- SÓ PARA TESTES: recria no PostgreSQL comum os papéis que o Supabase já tem.
-- Não rode isto no Supabase (lá esses papéis já existem).
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
-- O PostgreSQL comum deixa qualquer papel criar objetos em "public"; o Supabase também restringe isso.
revoke create on schema public from public;
-- Como no Supabase: tudo o que for criado em "public" já nasce liberado para o site.
-- (O schema.sql precisa tirar essas permissões; os testes conferem que tira.)
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
grant usage on schema public to anon, authenticated;
