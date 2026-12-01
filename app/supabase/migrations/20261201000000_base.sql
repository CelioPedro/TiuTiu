-- TIU 26 — S0: tabelas base, perfis e regras de acesso (RLS).
-- Roda no Supabase (auth.users, auth.uid(), papéis anon/authenticated já existem lá).
-- Nos testes locais (PGlite) esses itens do Supabase são simulados em tests/db/supabase-stub.sql.

-- ─── Tipos ────────────────────────────────────────────────────────────────
create type public.papel_equipe as enum ('recepcao', 'profissional', 'admin');
create type public.especie as enum ('cao', 'gato', 'coelho', 'roedor', 'ave', 'outro');
create type public.porte as enum ('mini', 'pequeno', 'medio', 'grande', 'gigante');
create type public.pelagem as enum ('curta', 'longa');
create type public.sexo as enum ('macho', 'femea');

-- ─── Utilitário: updated_at automático ────────────────────────────────────
create function public.tocar_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ─── Clínica (uma linha só: configurações gerais) ─────────────────────────
create table public.clinica (
  id          smallint primary key default 1 check (id = 1),
  nome        text not null default 'TIU 26',
  telefone    text,
  whatsapp    text,
  fuso        text not null default 'America/Sao_Paulo',
  -- regras de agendamento (antecedência, limite de cancelamento, intervalo...) entram na S2/S3
  regras      jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
insert into public.clinica (id) values (1);

-- ─── Equipe ───────────────────────────────────────────────────────────────
create table public.membros_equipe (
  id             uuid primary key default gen_random_uuid(),
  -- a administração cadastra pelo telefone; a conta é ligada quando a pessoa entra no app (vincular_minha_conta)
  user_id        uuid unique references auth.users (id) on delete set null,
  telefone       text not null unique check (telefone ~ '^\+[1-9][0-9]{7,14}$'),
  nome           text not null,
  papel          public.papel_equipe not null,
  especialidades text[] not null default '{}',   -- ex.: {veterinário}, {tosador, banhista}
  ativo          boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ─── Tutores (clientes) ───────────────────────────────────────────────────
-- Pode existir sem conta: a recepção cadastra quem liga ou chega no balcão (user_id nulo).
-- Quando a pessoa entra no app com o mesmo telefone, a conta é ligada a este cadastro (S1).
create table public.tutores (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid unique references auth.users (id) on delete set null,
  nome           text check (nome is null or length(trim(nome)) > 0),  -- vazio até o primeiro acesso
  telefone       text not null unique check (telefone ~ '^\+[1-9][0-9]{7,14}$'),  -- formato E.164: +5534999998888
  email          text,
  endereco       jsonb,
  lgpd_aceite_em timestamptz,
  lgpd_versao    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ─── Pets ─────────────────────────────────────────────────────────────────
create table public.pets (
  id          uuid primary key default gen_random_uuid(),
  tutor_id    uuid not null references public.tutores (id) on delete cascade,
  nome        text not null check (length(trim(nome)) > 0),
  especie     public.especie not null,
  raca        text,
  porte       public.porte,
  pelagem     public.pelagem,
  nascimento  date check (nascimento <= current_date),
  sexo        public.sexo,
  castrado    boolean,
  observacoes text,             -- ex.: "tem medo de secador"
  foto_path   text,             -- caminho no Storage (S1)
  ativo       boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index pets_tutor_idx on public.pets (tutor_id);

create trigger clinica_updated before update on public.clinica for each row execute function public.tocar_updated_at();
create trigger membros_updated before update on public.membros_equipe for each row execute function public.tocar_updated_at();
create trigger tutores_updated before update on public.tutores for each row execute function public.tocar_updated_at();
create trigger pets_updated before update on public.pets for each row execute function public.tocar_updated_at();

-- ─── Quem é o usuário logado ──────────────────────────────────────────────
-- security definer: leem membros_equipe/tutores sem passar pelo RLS (evita recursão nas políticas).
create function public.papel_atual() returns public.papel_equipe
language sql stable security definer set search_path = '' as $$
  select papel from public.membros_equipe where user_id = auth.uid() and ativo
$$;

create function public.eh_equipe() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros_equipe where user_id = auth.uid() and ativo)
$$;

create function public.eh_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros_equipe where user_id = auth.uid() and ativo and papel = 'admin')
$$;

create function public.meu_tutor_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.tutores where user_id = auth.uid()
$$;

-- ─── Acesso: ninguém anônimo; logados só pelo RLS ─────────────────────────
revoke all on public.clinica, public.membros_equipe, public.tutores, public.pets from anon;
grant select, insert, update, delete on public.clinica, public.membros_equipe, public.tutores, public.pets to authenticated;
grant execute on function public.papel_atual(), public.eh_equipe(), public.eh_admin(), public.meu_tutor_id() to authenticated;

alter table public.clinica enable row level security;
alter table public.membros_equipe enable row level security;
alter table public.tutores enable row level security;
alter table public.pets enable row level security;

-- clínica: todo logado lê (nome, telefone, regras); só admin altera
create policy clinica_ler on public.clinica for select to authenticated using (true);
create policy clinica_admin on public.clinica for update to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- equipe: a equipe vê a equipe; cada um vê a si mesmo; só admin cadastra, altera e remove
create policy equipe_ler on public.membros_equipe for select to authenticated
  using (public.eh_equipe() or user_id = auth.uid());
create policy equipe_admin_inserir on public.membros_equipe for insert to authenticated with check (public.eh_admin());
create policy equipe_admin_alterar on public.membros_equipe for update to authenticated using (public.eh_admin()) with check (public.eh_admin());
create policy equipe_admin_remover on public.membros_equipe for delete to authenticated using (public.eh_admin());

-- tutores: o tutor vê e edita só o próprio cadastro; a equipe vê e edita todos; só admin remove
create policy tutores_ler on public.tutores for select to authenticated
  using (user_id = auth.uid() or public.eh_equipe());
create policy tutores_inserir on public.tutores for insert to authenticated
  with check (user_id = auth.uid() or public.eh_equipe());
create policy tutores_alterar on public.tutores for update to authenticated
  using (user_id = auth.uid() or public.eh_equipe())
  with check (user_id = auth.uid() or public.eh_equipe());
create policy tutores_remover on public.tutores for delete to authenticated using (public.eh_admin());

-- pets: o tutor vê e mexe só nos próprios; a equipe em todos
create policy pets_ler on public.pets for select to authenticated
  using (tutor_id = public.meu_tutor_id() or public.eh_equipe());
create policy pets_inserir on public.pets for insert to authenticated
  with check (tutor_id = public.meu_tutor_id() or public.eh_equipe());
create policy pets_alterar on public.pets for update to authenticated
  using (tutor_id = public.meu_tutor_id() or public.eh_equipe())
  with check (tutor_id = public.meu_tutor_id() or public.eh_equipe());
create policy pets_remover on public.pets for delete to authenticated
  using (tutor_id = public.meu_tutor_id() or public.eh_admin());

-- O tutor não pode trocar o próprio user_id nem o telefone por conta própria (o telefone é o login):
create function public.proteger_tutor() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eh_equipe() then
    if new.user_id is distinct from old.user_id then
      raise exception 'não é permitido alterar a conta vinculada';
    end if;
    if new.telefone is distinct from old.telefone then
      raise exception 'o telefone só pode ser alterado pela clínica';
    end if;
  end if;
  return new;
end $$;
create trigger tutores_protecao before update on public.tutores for each row execute function public.proteger_tutor();
