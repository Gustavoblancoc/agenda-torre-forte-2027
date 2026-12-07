-- =====================================================================
-- Agenda Torre Forte 2027 · banco de dados (Supabase / PostgreSQL)
--
-- Como usar: no painel do Supabase, abra "SQL Editor", cole este arquivo
-- inteiro e clique em "Run". Depois defina a senha da equipe:
--
--   select privado.definir_senha('uma-senha-forte-aqui');
--
-- Regra de ouro deste banco:
--   * QUALQUER pessoa pode LER as áreas e os eventos (a agenda é pública);
--   * NINGUÉM grava direto nas tabelas. Toda gravação passa por uma função
--     que confere a senha da equipe, valida os dados e só então grava.
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Tabelas públicas (somente leitura para o site)
-- ---------------------------------------------------------------------
create table if not exists public.areas (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null check (char_length(nome) between 1 and 40),
  cor       text not null check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  ordem     int  not null default 99,
  criado_em timestamptz not null default now()
);
create unique index if not exists areas_nome_unico on public.areas (lower(nome));

create table if not exists public.eventos (
  id         uuid primary key default gen_random_uuid(),
  data       date not null check (data between date '2027-01-01' and date '2027-12-31'),
  horario    text not null check (horario ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  titulo     text not null check (char_length(titulo) between 1 and 80),
  autor      text not null check (char_length(autor) between 1 and 40),
  local      text not null check (char_length(local) between 1 and 120),
  area_id    uuid not null references public.areas (id) on delete restrict,
  criado_em  timestamptz not null default now(),
  editado_em timestamptz
);
create index if not exists eventos_data on public.eventos (data);

-- Row Level Security: sem uma regra que permita, nada é permitido.
alter table public.areas   enable row level security;
alter table public.eventos enable row level security;

drop policy if exists "leitura publica" on public.areas;
drop policy if exists "leitura publica" on public.eventos;
create policy "leitura publica" on public.areas   for select to anon, authenticated using (true);
create policy "leitura publica" on public.eventos for select to anon, authenticated using (true);

-- Segunda trava: mesmo que alguém crie uma regra por engano, o site não tem
-- permissão de gravar direto nas tabelas.
revoke all on public.areas, public.eventos from anon, authenticated;
grant select on public.areas, public.eventos to anon, authenticated;

-- ---------------------------------------------------------------------
-- Parte privada: senha e registro de tentativas. O site não enxerga.
-- ---------------------------------------------------------------------
create schema if not exists privado;
revoke all on schema privado from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema privado from anon, authenticated';
  end if;
end $$;

create table if not exists privado.config (
  id         boolean primary key default true check (id),
  senha_hash text not null
);

create table if not exists privado.tentativas (
  origem text        not null,
  em     timestamptz not null default now()
);
create index if not exists tentativas_em on privado.tentativas (em);
-- Terceira trava: RLS ligado e sem nenhuma regra = ninguém de fora lê nem grava.
alter table privado.config     enable row level security;
alter table privado.tentativas enable row level security;

-- Guarda só o "resumo" bcrypt da senha, nunca a senha em si.
create or replace function privado.definir_senha(p_senha text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_senha is null or char_length(p_senha) < 10 then
    raise exception 'A senha precisa ter pelo menos 10 caracteres.';
  end if;
  insert into privado.config (id, senha_hash)
  values (true, extensions.crypt(p_senha, extensions.gen_salt('bf', 10)))
  on conflict (id) do update set senha_hash = excluded.senha_hash;
  delete from privado.tentativas;
end $$;
revoke all on function privado.definir_senha(text) from public;

-- Confere a senha com limite de tentativas.
-- Devolve 'ok', 'senha_incorreta' ou 'muitas_tentativas'.
-- (Não usa "raise exception" no erro: isso desfaria o registro da tentativa.)
create or replace function privado.conferir_senha(p_senha text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_cabecalhos json := nullif(current_setting('request.headers', true), '')::json;
  v_origem text := left(coalesce(
      nullif(trim(v_cabecalhos ->> 'cf-connecting-ip'), ''),
      nullif(trim(split_part(v_cabecalhos ->> 'x-forwarded-for', ',', 1)), ''),
      'desconhecido'), 64);
begin
  delete from privado.tentativas where em < now() - interval '1 day';

  -- Limite por aparelho (10 erros em 15 min) e limite geral (50 erros em 15 min).
  if (select count(*) from privado.tentativas where origem = v_origem and em > now() - interval '15 minutes') >= 10
     or (select count(*) from privado.tentativas where em > now() - interval '15 minutes') >= 50 then
    return 'muitas_tentativas';
  end if;

  if p_senha is null or char_length(p_senha) > 200 or not exists (
       select 1 from privado.config c where c.senha_hash = extensions.crypt(p_senha, c.senha_hash)) then
    insert into privado.tentativas (origem) values (v_origem);
    return 'senha_incorreta';
  end if;
  return 'ok';
end $$;
revoke all on function privado.conferir_senha(text) from public;

-- Limpa um texto: tira espaços nas pontas e recusa caracteres de controle
-- (quebras de linha, tabulação etc.) e caracteres invisíveis de inversão de texto.
create or replace function privado.texto(p text, p_max int)
returns text language sql immutable set search_path = '' as $$
  select case
    when p is null then null
    when p ~ '[[:cntrl:]]' or p ~ '[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]' then null
    when char_length(btrim(p)) between 1 and p_max then btrim(p)
    else null
  end
$$;

-- ---------------------------------------------------------------------
-- Funções que o site chama (a única forma de gravar)
-- Todas devolvem JSON: {"ok": true, ...} ou {"ok": false, "erro": "..."}
-- ---------------------------------------------------------------------
create or replace function public.entrar(p_senha text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v text := privado.conferir_senha(p_senha);
begin
  return case when v = 'ok' then jsonb_build_object('ok', true)
              else jsonb_build_object('ok', false, 'erro', v) end;
end $$;

create or replace function public.salvar_evento(
  p_senha text, p_id uuid, p_data date, p_horario text,
  p_titulo text, p_autor text, p_local text, p_area uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_senha  text := privado.conferir_senha(p_senha);
  v_titulo text := privado.texto(p_titulo, 80);
  v_autor  text := privado.texto(p_autor, 40);
  v_local  text := privado.texto(p_local, 120);
  v_id uuid;
begin
  if v_senha <> 'ok' then return jsonb_build_object('ok', false, 'erro', v_senha); end if;
  if v_titulo is null or v_autor is null or v_local is null
     or p_data is null or p_data not between date '2027-01-01' and date '2027-12-31'
     or p_horario is null or p_horario !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    return jsonb_build_object('ok', false, 'erro', 'dados_invalidos');
  end if;
  if not exists (select 1 from public.areas where id = p_area) then
    return jsonb_build_object('ok', false, 'erro', 'area_inexistente');
  end if;

  if p_id is null then
    insert into public.eventos (data, horario, titulo, autor, local, area_id)
    values (p_data, p_horario, v_titulo, v_autor, v_local, p_area)
    returning id into v_id;
  else
    update public.eventos
       set data = p_data, horario = p_horario, titulo = v_titulo, autor = v_autor,
           local = v_local, area_id = p_area, editado_em = now()
     where id = p_id
    returning id into v_id;
    if v_id is null then return jsonb_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.excluir_evento(p_senha text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_senha text := privado.conferir_senha(p_senha);
begin
  if v_senha <> 'ok' then return jsonb_build_object('ok', false, 'erro', v_senha); end if;
  delete from public.eventos where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.salvar_area(p_senha text, p_id uuid, p_nome text, p_cor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_senha text := privado.conferir_senha(p_senha);
  v_nome  text := privado.texto(p_nome, 40);
  v_id uuid;
begin
  if v_senha <> 'ok' then return jsonb_build_object('ok', false, 'erro', v_senha); end if;
  if v_nome is null or p_cor is null or p_cor !~ '^#[0-9A-Fa-f]{6}$' then
    return jsonb_build_object('ok', false, 'erro', 'dados_invalidos');
  end if;
  if exists (select 1 from public.areas where lower(nome) = lower(v_nome) and id is distinct from p_id) then
    return jsonb_build_object('ok', false, 'erro', 'nome_repetido');
  end if;

  if p_id is null then
    insert into public.areas (nome, cor, ordem)
    values (v_nome, p_cor, coalesce((select max(ordem) from public.areas where ordem < 99), 0) + 1)
    returning id into v_id;
  else
    update public.areas set nome = v_nome, cor = p_cor where id = p_id returning id into v_id;
    if v_id is null then return jsonb_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.excluir_area(p_senha text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_senha text := privado.conferir_senha(p_senha);
begin
  if v_senha <> 'ok' then return jsonb_build_object('ok', false, 'erro', v_senha); end if;
  if exists (select 1 from public.eventos where area_id = p_id) then
    return jsonb_build_object('ok', false, 'erro', 'area_em_uso');
  end if;
  delete from public.areas where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- Só estas cinco funções ficam abertas para o site.
revoke all on function public.entrar(text) from public;
revoke all on function public.salvar_evento(text, uuid, date, text, text, text, text, uuid) from public;
revoke all on function public.excluir_evento(text, uuid) from public;
revoke all on function public.salvar_area(text, uuid, text, text) from public;
revoke all on function public.excluir_area(text, uuid) from public;
revoke all on function privado.texto(text, int) from public;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema public to anon, authenticated';
    execute 'grant execute on function public.entrar(text) to anon, authenticated';
    execute 'grant execute on function public.salvar_evento(text, uuid, date, text, text, text, text, uuid) to anon, authenticated';
    execute 'grant execute on function public.excluir_evento(text, uuid) to anon, authenticated';
    execute 'grant execute on function public.salvar_area(text, uuid, text, text) to anon, authenticated';
    execute 'grant execute on function public.excluir_area(text, uuid) to anon, authenticated';
  end if;
end $$;

-- Áreas iniciais (só entram se a tabela estiver vazia)
insert into public.areas (nome, cor, ordem)
select * from (values ('Culto', '#2F6FE4', 1), ('Congresso', '#7B3FD1', 2),
                      ('Orla', '#E0559B', 3), ('Porto', '#1B2A5C', 4)) as v(nome, cor, ordem)
where not exists (select 1 from public.areas);
