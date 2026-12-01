-- TIU 26 — S3: o tutor agenda, cancela e remarca pelo app. Espelha agendarPeloApp/cancelarPeloApp/
-- remarcarPeloApp de src/lib/agenda.ts. O tutor não tem permissão de escrever na tabela de agendamentos:
-- tudo passa por estas funções, que aplicam as regras (pet dele, serviço do app, antecedência, prazo,
-- horário de funcionamento, bloqueios, intervalo, preço pela tabela).

-- o mesmo pet nunca em dois atendimentos ao mesmo tempo (ex.: banho e consulta)
alter table public.agendamentos add constraint pet_sem_sobreposicao exclude using gist (
  pet_id with =, tstzrange(inicio, fim) with &&
) where (status not in ('cancelado', 'faltou'));

-- as funções do app mudam status/horário em nome do tutor: o gatilho de validação deixa passar
create or replace function public.validar_agendamento() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  permitido boolean;
begin
  if new.status is distinct from old.status then
    permitido := case old.status
      when 'agendado' then new.status in ('confirmado', 'chegou', 'cancelado', 'faltou')
      when 'confirmado' then new.status in ('chegou', 'cancelado', 'faltou', 'agendado')   -- 'agendado': remarcado pelo app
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
  if current_setting('tiu.pelo_app', true) = '1' then return new; end if;
  if not public.eh_recepcao_ou_admin() then
    if old.profissional_id is distinct from public.meu_membro_id()
       or new.status not in ('em_atendimento', 'pronto', 'finalizado')
       or (new.pet_id, new.servico_id, new.profissional_id, new.inicio, new.fim, new.preco_centavos)
          is distinct from (old.pet_id, old.servico_id, old.profissional_id, old.inicio, old.fim, old.preco_centavos) then
      raise exception 'confirmar, cancelar, marcar falta e remarcar ficam com a recepção';
    end if;
  end if;
  return new;
end $$;

-- (parâmetro com prefixo: "nome" sozinho seria a coluna clinica.nome)
create function public.regra(p_nome text) returns integer
language sql stable security definer set search_path = '' as $$
  select (c.regras ->> p_nome)::integer from public.clinica c where c.id = 1
$$;

/** null se o horário serve para o profissional e o pet; senão, o motivo. */
create function public.motivo_indisponivel(p_prof uuid, p_pet uuid, p_inicio timestamptz, p_fim timestamptz, p_ignorar uuid default null)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  fuso text := (select fuso from public.clinica where id = 1);
  local_ini timestamp := p_inicio at time zone fuso;
  local_fim timestamp := p_fim at time zone fuso;
  h public.horarios_funcionamento;
  folga interval := make_interval(mins => public.regra('intervalo_min'));
begin
  if local_ini::date <> local_fim::date then return 'o atendimento precisa começar e terminar no mesmo dia'; end if;
  select * into h from public.horarios_funcionamento where dia = extract(dow from local_ini);
  if h.abre is null then return 'a clínica está fechada neste dia'; end if;
  if local_ini::time < h.abre or local_fim::time > h.fecha then return 'fora do horário de funcionamento'; end if;
  if exists (select 1 from public.bloqueios b where (b.membro_id is null or b.membro_id = p_prof) and b.inicio < p_fim and p_inicio < b.fim) then
    return 'horário bloqueado';
  end if;
  if exists (select 1 from public.agendamentos a where a.id is distinct from p_ignorar and a.pet_id = p_pet
             and a.status not in ('cancelado', 'faltou') and a.inicio < p_fim and p_inicio < a.fim) then
    return 'o pet já tem outro atendimento nesse horário';
  end if;
  if exists (select 1 from public.agendamentos a where a.id is distinct from p_ignorar and a.profissional_id = p_prof
             and a.status not in ('cancelado', 'faltou') and a.inicio < p_fim + folga and p_inicio - folga < a.fim) then
    return 'horário ocupado';
  end if;
  return null;
end $$;

/** Confere pet do tutor + serviço do app e devolve a variação (duração/preço) para o pet. */
create function public.variacao_do_app(p_pet uuid, p_servico uuid) returns public.servico_variacoes
language plpgsql stable security definer set search_path = '' as $$
declare
  pet public.pets;
  v public.servico_variacoes;
begin
  select * into pet from public.pets where id = p_pet and ativo and tutor_id = public.meu_tutor_id();
  if not found then raise exception 'pet não encontrado'; end if;
  if not exists (select 1 from public.servicos where id = p_servico and ativo and agendavel_online) then
    raise exception 'este serviço é agendado direto com a clínica';
  end if;
  select * into v from public.servico_variacoes x
   where x.servico_id = p_servico and (x.porte is null or x.porte = pet.porte) and (x.pelagem is null or x.pelagem = pet.pelagem)
   order by (x.porte is not null)::int * 2 + (x.pelagem is not null)::int desc limit 1;
  if not found then raise exception 'sem preço deste serviço para o porte do pet'; end if;
  return v;
end $$;

create function public.agendar_pelo_app(p_pet uuid, p_servico uuid, p_inicio timestamptz, p_profissional uuid default null, p_observacoes text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v public.servico_variacoes := public.variacao_do_app(p_pet, p_servico);
  v_fim timestamptz := p_inicio + make_interval(mins => v.duracao_min);
  escolhe boolean := (select escolhe_profissional from public.servicos where id = p_servico);
  prof uuid;
  novo uuid;
begin
  if p_inicio < now() + make_interval(hours => public.regra('antecedencia_min_horas')) then
    raise exception 'pelo app, é preciso agendar com antecedência';
  end if;
  select ps.membro_id into prof
    from public.profissional_servicos ps join public.membros_equipe m on m.id = ps.membro_id and m.ativo
   where ps.servico_id = p_servico and (not escolhe or p_profissional is null or ps.membro_id = p_profissional)
     and public.motivo_indisponivel(ps.membro_id, p_pet, p_inicio, v_fim) is null
   order by m.nome limit 1;
  if prof is null then raise exception 'horário indisponível'; end if;
  perform set_config('tiu.pelo_app', '1', true);
  insert into public.agendamentos (pet_id, servico_id, profissional_id, inicio, fim, origem, preco_centavos, observacoes)
  values (p_pet, p_servico, prof, p_inicio, v_fim, 'app', v.preco_centavos, left(nullif(trim(p_observacoes), ''), 300))
  returning id into novo;
  return novo;
end $$;

/** Agendamento do tutor logado, ainda alterável pelo app (antes de chegar e dentro do prazo). */
create function public.meu_agendamento_alteravel(p_id uuid) returns public.agendamentos
language plpgsql stable security definer set search_path = '' as $$
declare
  a public.agendamentos;
begin
  select * into a from public.agendamentos where id = p_id and pet_id in (select id from public.pets where tutor_id = public.meu_tutor_id());
  if not found then raise exception 'agendamento não encontrado'; end if;
  if a.status not in ('agendado', 'confirmado') then raise exception 'este atendimento não pode mais ser alterado'; end if;
  if a.inicio < now() + make_interval(hours => public.regra('limite_cancelamento_horas')) then
    raise exception 'fora do prazo: fale com a clínica';
  end if;
  return a;
end $$;

create function public.cancelar_pelo_app(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.meu_agendamento_alteravel(p_id);
  perform set_config('tiu.pelo_app', '1', true);
  update public.agendamentos set status = 'cancelado' where id = p_id;
end $$;

create function public.remarcar_pelo_app(p_id uuid, p_inicio timestamptz, p_profissional uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a public.agendamentos := public.meu_agendamento_alteravel(p_id);
  v_fim timestamptz := p_inicio + (a.fim - a.inicio);
  escolhe boolean := (select escolhe_profissional from public.servicos where id = a.servico_id);
  prof uuid;
begin
  if p_inicio < now() + make_interval(hours => public.regra('antecedencia_min_horas')) then
    raise exception 'pelo app, o novo horário precisa ter antecedência';
  end if;
  -- prefere manter o mesmo profissional
  select ps.membro_id into prof
    from public.profissional_servicos ps join public.membros_equipe m on m.id = ps.membro_id and m.ativo
   where ps.servico_id = a.servico_id and (not escolhe or p_profissional is null or ps.membro_id = p_profissional)
     and public.motivo_indisponivel(ps.membro_id, a.pet_id, p_inicio, v_fim, a.id) is null
   order by (ps.membro_id = a.profissional_id) desc, m.nome limit 1;
  if prof is null then raise exception 'horário indisponível'; end if;
  perform set_config('tiu.pelo_app', '1', true);
  update public.agendamentos set inicio = p_inicio, fim = v_fim, profissional_id = prof, status = 'agendado' where id = p_id;
end $$;

grant execute on function public.agendar_pelo_app(uuid, uuid, timestamptz, uuid, text), public.cancelar_pelo_app(uuid),
  public.remarcar_pelo_app(uuid, timestamptz, uuid), public.motivo_indisponivel(uuid, uuid, timestamptz, timestamptz, uuid) to authenticated;
