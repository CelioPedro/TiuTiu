-- TIU 26 — S1: cadastros da clínica (horários, serviços, preços, quem faz o quê),
-- ligação da conta pelo telefone e exclusão da conta pelo tutor (LGPD).
-- Espelha src/lib/dados.ts (protótipo com dados simulados): mesmas tabelas e mesmas regras.

alter table public.clinica add column endereco text;

-- ─── Horário de funcionamento (0 = domingo … 6 = sábado; fechado = abre/fecha nulos) ───
create table public.horarios_funcionamento (
  dia    smallint primary key check (dia between 0 and 6),
  abre   time,
  fecha  time,
  check ((abre is null) = (fecha is null)),
  check (abre is null or abre < fecha)
);
insert into public.horarios_funcionamento (dia, abre, fecha)
select d, case when d = 0 then null else time '08:00' end, case when d = 0 then null else time '20:00' end
from generate_series(0, 6) d;

-- ─── Serviços ───
create type public.categoria_servico as enum ('clinica', 'estetica', 'hotel');

create table public.servicos (
  id                   uuid primary key default gen_random_uuid(),
  nome                 text not null check (length(trim(nome)) > 0),
  descricao            text not null default '',
  categoria            public.categoria_servico not null,
  agendavel_online     boolean not null default true,   -- false: só pela recepção (ex.: cirurgia)
  escolhe_profissional boolean not null default false,
  ativo                boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create unique index servicos_nome_unico on public.servicos (lower(nome));
create trigger servicos_updated before update on public.servicos for each row execute function public.tocar_updated_at();

-- duração e preço por porte/pelagem; nulo = vale para qualquer um
create table public.servico_variacoes (
  id             uuid primary key default gen_random_uuid(),
  servico_id     uuid not null references public.servicos (id) on delete cascade,
  porte          public.porte,
  pelagem        public.pelagem,
  duracao_min    integer not null check (duracao_min between 5 and 1440),
  preco_centavos integer not null check (preco_centavos >= 0),
  unique nulls not distinct (servico_id, porte, pelagem)
);

create table public.profissional_servicos (
  membro_id  uuid not null references public.membros_equipe (id) on delete cascade,
  servico_id uuid not null references public.servicos (id) on delete cascade,
  primary key (membro_id, servico_id)
);

-- ─── Acesso ───
revoke all on public.horarios_funcionamento, public.servicos, public.servico_variacoes, public.profissional_servicos from anon;
grant select, insert, update, delete on public.horarios_funcionamento, public.servicos, public.servico_variacoes, public.profissional_servicos to authenticated;
alter table public.horarios_funcionamento enable row level security;
alter table public.servicos enable row level security;
alter table public.servico_variacoes enable row level security;
alter table public.profissional_servicos enable row level security;

create policy horarios_ler on public.horarios_funcionamento for select to authenticated using (true);
create policy horarios_admin on public.horarios_funcionamento for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- tutor vê só serviços ativos e agendáveis online; a equipe vê todos
create policy servicos_ler on public.servicos for select to authenticated
  using (public.eh_equipe() or (ativo and agendavel_online));
create policy servicos_admin on public.servicos for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

create policy variacoes_ler on public.servico_variacoes for select to authenticated
  using (exists (select 1 from public.servicos s where s.id = servico_id));   -- herda a visibilidade do serviço
create policy variacoes_admin on public.servico_variacoes for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

create policy prof_servicos_ler on public.profissional_servicos for select to authenticated using (true);
create policy prof_servicos_admin on public.profissional_servicos for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- ─── Ligar a conta ao cadastro pelo telefone (chamada logo depois do login) ───
-- Membro ativo da equipe com esse telefone → liga ao membro. Senão, tutor com esse telefone (cadastrado
-- pela recepção) → liga ao tutor. Senão, cria o tutor sem nome (completa no primeiro acesso).
create or replace function public.proteger_tutor() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('tiu.vinculando', true) = '1' then return new; end if;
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

create function public.vincular_minha_conta() returns text
language plpgsql security definer set search_path = '' as $$
declare
  fone text;
begin
  if auth.uid() is null then raise exception 'é preciso entrar'; end if;
  select '+' || ltrim(u.phone, '+') into fone from auth.users u where u.id = auth.uid();
  if fone is null then raise exception 'conta sem telefone'; end if;
  perform set_config('tiu.vinculando', '1', true);

  update public.membros_equipe set user_id = auth.uid()
   where telefone = fone and ativo and (user_id is null or user_id = auth.uid());
  if found then return 'equipe'; end if;

  update public.tutores set user_id = auth.uid()
   where telefone = fone and (user_id is null or user_id = auth.uid());
  if not found then
    insert into public.tutores (user_id, telefone) values (auth.uid(), fone);
  end if;
  return 'tutor';
end $$;
grant execute on function public.vincular_minha_conta() to authenticated;

-- ─── LGPD: o tutor exclui a própria conta (cadastro e pets) ───
create function public.excluir_minha_conta() returns void
language sql security definer set search_path = '' as $$
  delete from public.tutores where user_id = auth.uid();   -- pets saem junto (on delete cascade)
$$;
grant execute on function public.excluir_minha_conta() to authenticated;
