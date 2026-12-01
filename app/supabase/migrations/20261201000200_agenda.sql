-- TIU 26 — S2: agenda da equipe. Espelha src/lib/agenda.ts (protótipo com dados simulados).
-- O banco garante sozinho: nada de dois atendimentos sobrepostos do mesmo profissional (restrição de
-- exclusão), status só pelos caminhos permitidos, o que o profissional pode mudar, e o histórico de
-- cada mudança (gravado por gatilho, não pelo app). Horário de funcionamento, intervalo, bloqueios e
-- preço pela tabela ficam na função de agendar (S3) e na camada do app.

create extension if not exists btree_gist;

create type public.status_agendamento as enum
  ('agendado', 'confirmado', 'chegou', 'em_atendimento', 'pronto', 'finalizado', 'cancelado', 'faltou');
create type public.origem_agendamento as enum ('app', 'recepcao');

update public.clinica set regras = '{"intervalo_min": 15, "antecedencia_min_horas": 2, "limite_cancelamento_horas": 12}'::jsonb;

create function public.meu_membro_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.membros_equipe where user_id = auth.uid() and ativo
$$;
create function public.eh_recepcao_ou_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.papel_atual() in ('recepcao', 'admin'), false)
$$;
grant execute on function public.meu_membro_id(), public.eh_recepcao_ou_admin() to authenticated;

create table public.agendamentos (
  id              uuid primary key default gen_random_uuid(),
  pet_id          uuid not null references public.pets (id),
  servico_id      uuid not null references public.servicos (id),
  profissional_id uuid not null references public.membros_equipe (id),
  inicio          timestamptz not null,
  fim             timestamptz not null,
  status          public.status_agendamento not null default 'agendado',
  origem          public.origem_agendamento not null default 'recepcao',
  preco_centavos  integer not null check (preco_centavos >= 0),   -- combinado na hora de agendar
  observacoes     text,
  encaixe         boolean not null default false,
  criado_em       timestamptz not null default now(),
  check (fim > inicio),
  -- o mesmo profissional nunca em dois atendimentos ao mesmo tempo (cancelados e faltas não ocupam)
  constraint sem_sobreposicao exclude using gist (
    profissional_id with =, tstzrange(inicio, fim) with &&
  ) where (status not in ('cancelado', 'faltou'))
);
create index agendamentos_dia_idx on public.agendamentos (inicio);
create index agendamentos_pet_idx on public.agendamentos (pet_id);

create table public.agendamento_eventos (
  id             uuid primary key default gen_random_uuid(),
  agendamento_id uuid not null references public.agendamentos (id) on delete cascade,
  de             public.status_agendamento,          -- nulo = criado
  para           public.status_agendamento not null,
  por            uuid,
  em             timestamptz not null default now(),
  detalhe        text
);

create table public.bloqueios (
  id        uuid primary key default gen_random_uuid(),
  membro_id uuid references public.membros_equipe (id) on delete cascade,   -- nulo = clínica toda
  inicio    timestamptz not null,
  fim       timestamptz not null,
  motivo    text not null check (length(trim(motivo)) > 0),
  check (fim > inicio)
);

-- ─── Status: caminhos permitidos e o que o profissional pode fazer ───
create function public.validar_agendamento() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  permitido boolean;
begin
  if new.status is distinct from old.status then
    permitido := case old.status
      when 'agendado' then new.status in ('confirmado', 'chegou', 'cancelado', 'faltou')
      when 'confirmado' then new.status in ('chegou', 'cancelado', 'faltou')
      when 'chegou' then new.status in ('em_atendimento', 'cancelado')
      when 'em_atendimento' then new.status = 'pronto'
      when 'pronto' then new.status = 'finalizado'
      when 'cancelado' then new.status = 'agendado'
      else false
    end;
    if not permitido then
      raise exception 'não dá para passar de % para %', old.status, new.status;
    end if;
  end if;
  if not public.eh_recepcao_ou_admin() then
    -- profissional: só o próprio atendimento, só avançar o atendimento, e nada além do status
    if old.profissional_id is distinct from public.meu_membro_id()
       or new.status not in ('em_atendimento', 'pronto', 'finalizado')
       or (new.pet_id, new.servico_id, new.profissional_id, new.inicio, new.fim, new.preco_centavos)
          is distinct from (old.pet_id, old.servico_id, old.profissional_id, old.inicio, old.fim, old.preco_centavos) then
      raise exception 'confirmar, cancelar, marcar falta e remarcar ficam com a recepção';
    end if;
  end if;
  return new;
end $$;
create trigger agendamentos_validar before update on public.agendamentos for each row execute function public.validar_agendamento();

-- ─── Histórico automático ───
create function public.registrar_evento() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.agendamento_eventos (agendamento_id, de, para, por, detalhe)
    values (new.id, null, new.status, auth.uid(), case when new.encaixe then 'encaixe' end);
  elsif new.status is distinct from old.status or new.inicio is distinct from old.inicio or new.profissional_id is distinct from old.profissional_id then
    insert into public.agendamento_eventos (agendamento_id, de, para, por, detalhe)
    values (new.id, old.status, new.status, auth.uid(),
            case when new.inicio is distinct from old.inicio then 'remarcado de ' || to_char(old.inicio, 'DD/MM HH24:MI') || ' para ' || to_char(new.inicio, 'DD/MM HH24:MI') end);
  end if;
  return new;
end $$;
create trigger agendamentos_historico after insert or update on public.agendamentos for each row execute function public.registrar_evento();

-- ─── Acesso ───
revoke all on public.agendamentos, public.agendamento_eventos, public.bloqueios from anon;
grant select, insert, update on public.agendamentos to authenticated;
grant select on public.agendamento_eventos to authenticated;
grant select, insert, delete on public.bloqueios to authenticated;
alter table public.agendamentos enable row level security;
alter table public.agendamento_eventos enable row level security;
alter table public.bloqueios enable row level security;

-- recepção/admin: tudo; profissional: os próprios; tutor: os dos próprios pets
create policy agendamentos_ler on public.agendamentos for select to authenticated using (
  public.eh_recepcao_ou_admin()
  or profissional_id = public.meu_membro_id()
  or pet_id in (select id from public.pets where tutor_id = public.meu_tutor_id())
);
create policy agendamentos_inserir on public.agendamentos for insert to authenticated with check (public.eh_recepcao_ou_admin());
create policy agendamentos_alterar on public.agendamentos for update to authenticated
  using (public.eh_recepcao_ou_admin() or profissional_id = public.meu_membro_id())
  with check (public.eh_recepcao_ou_admin() or profissional_id = public.meu_membro_id());

create policy eventos_ler on public.agendamento_eventos for select to authenticated
  using (exists (select 1 from public.agendamentos a where a.id = agendamento_id));   -- herda a visibilidade

create policy bloqueios_ler on public.bloqueios for select to authenticated
  using (public.eh_recepcao_ou_admin() or membro_id is null or membro_id = public.meu_membro_id());
create policy bloqueios_criar on public.bloqueios for insert to authenticated with check (public.eh_recepcao_ou_admin());
create policy bloqueios_remover on public.bloqueios for delete to authenticated using (public.eh_recepcao_ou_admin());
