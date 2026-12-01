-- TIU 26 — S4: mensagens de WhatsApp. Espelha src/lib/mensagens.ts.
-- O banco gera as mensagens (gatilho nos agendamentos + função de lembretes) numa fila com status
-- 'pendente'. Um serviço de envio (Edge Function com a API oficial da Meta) pega as pendentes, envia e
-- atualiza o status (enviada → entregue → lida), e grava as respostas dos botões via responder_mensagem.

create type public.tipo_mensagem as enum ('codigo', 'confirmacao', 'lembrete', 'remarcado', 'pronto', 'cancelado');

create table public.mensagem_modelos (
  tipo  public.tipo_mensagem primary key,
  texto text not null check (length(trim(texto)) > 0 and length(texto) <= 600)
);
insert into public.mensagem_modelos (tipo, texto) values
  ('codigo', 'Seu código de acesso à {clinica} é {codigo}. Não compartilhe com ninguém.'),
  ('confirmacao', 'Oi, {tutor}! 🐾 {servico} de {pet} agendado para {data} às {hora}, na {clinica}. Precisa mudar? {link}'),
  ('lembrete', 'Oi, {tutor}! Passando para lembrar: {servico} de {pet} é {quando} às {hora}. Você confirma?'),
  ('remarcado', 'Oi, {tutor}! {servico} de {pet} agora é {data} às {hora}. Qualquer dúvida, é só responder aqui.'),
  ('pronto', '{pet} está {pronto} para ir para casa! 🛁 Pode vir buscar na {clinica} quando quiser.'),
  ('cancelado', 'Oi, {tutor}. A {clinica} precisou cancelar {servico} de {pet} de {data} às {hora}. Desculpe! Escolha outro horário: {link}');

create table public.mensagens (
  id             uuid primary key default gen_random_uuid(),
  telefone       text not null,
  tutor_id       uuid references public.tutores (id) on delete cascade,
  agendamento_id uuid references public.agendamentos (id) on delete set null,
  tipo           public.tipo_mensagem not null,
  texto          text not null,
  botoes         text[] not null default '{}',
  status         text not null default 'pendente' check (status in ('pendente', 'enviada', 'entregue', 'lida', 'respondida', 'falhou')),
  resposta       text,
  id_externo     text,              -- id da mensagem na Meta
  criada_em      timestamptz not null default now(),
  enviada_em     timestamptz,
  respondida_em  timestamptz
);
create index mensagens_pendentes_idx on public.mensagens (criada_em) where status = 'pendente';
create unique index um_lembrete_por_agendamento on public.mensagens (agendamento_id) where tipo = 'lembrete';

-- ─── Texto da mensagem: modelo + variáveis do agendamento ───
create function public.montar_texto(p_modelo text, p_vars jsonb) returns text
language plpgsql immutable as $$
declare
  k text;
  resultado text := p_modelo;
begin
  for k in select jsonb_object_keys(p_vars) loop
    resultado := replace(resultado, '{' || k || '}', p_vars ->> k);
  end loop;
  return resultado;
end $$;

create function public.variaveis_agendamento(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tutor', coalesce(split_part(t.nome, ' ', 1), 'tudo bem'),
    'pet', p.nome,
    'servico', s.nome,
    'data', (array['domingo','segunda','terça','quarta','quinta','sexta','sábado'])[extract(dow from a.inicio at time zone c.fuso)::int + 1]
            || ', ' || to_char(a.inicio at time zone c.fuso, 'FMDD/FMMM'),
    'quando', case (a.inicio at time zone c.fuso)::date - (now() at time zone c.fuso)::date
                when 0 then 'hoje' when 1 then 'amanhã'
                else to_char(a.inicio at time zone c.fuso, 'FMDD/FMMM') end,
    'hora', to_char(a.inicio at time zone c.fuso, 'HH24:MI'),
    'clinica', c.nome,
    'link', 'https://app.tiu26.com.br/app/agenda/' || a.id,
    'pronto', case when p.sexo = 'femea' then 'pronta' else 'pronto' end
  )
  from public.agendamentos a
  join public.pets p on p.id = a.pet_id
  join public.tutores t on t.id = p.tutor_id
  join public.servicos s on s.id = a.servico_id
  cross join public.clinica c
  where a.id = p_id and c.id = 1
$$;

create function public.enfileirar_mensagem(p_tipo public.tipo_mensagem, p_agendamento uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.mensagens (telefone, tutor_id, agendamento_id, tipo, texto, botoes)
  select t.telefone, t.id, a.id, p_tipo,
         public.montar_texto((select texto from public.mensagem_modelos where tipo = p_tipo), public.variaveis_agendamento(a.id)),
         case when p_tipo = 'lembrete' then array['Confirmo', 'Preciso remarcar'] else '{}'::text[] end
  from public.agendamentos a
  join public.pets p on p.id = a.pet_id
  join public.tutores t on t.id = p.tutor_id
  where a.id = p_agendamento
$$;

-- ─── Gatilho: cada mudança relevante na agenda gera a mensagem ───
create function public.mensagens_da_agenda() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform public.enfileirar_mensagem('confirmacao', new.id);
  elsif new.status is distinct from old.status and new.status = 'pronto' then
    perform public.enfileirar_mensagem('pronto', new.id);
  elsif new.status is distinct from old.status and new.status = 'cancelado'
        and coalesce(current_setting('tiu.pelo_app', true), '') <> '1' then   -- o tutor cancelou: não avisa ele mesmo
    perform public.enfileirar_mensagem('cancelado', new.id);
  elsif new.inicio is distinct from old.inicio then
    perform public.enfileirar_mensagem('remarcado', new.id);
  end if;
  return new;
end $$;
create trigger agendamentos_mensagens after insert or update on public.agendamentos for each row execute function public.mensagens_da_agenda();

-- ─── Lembretes 24 h antes (agendador do banco, de hora em hora) ───
create function public.enfileirar_lembretes() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  with novos as (
    select a.id from public.agendamentos a
     where a.status = 'agendado' and a.inicio > now() and a.inicio <= now() + interval '24 hours'
       and not exists (select 1 from public.mensagens m where m.agendamento_id = a.id and m.tipo = 'lembrete')
  )
  select count(*) into n from novos, lateral (select public.enfileirar_mensagem('lembrete', novos.id)) x;
  return n;
end $$;
revoke execute on function public.enfileirar_lembretes() from public, authenticated;   -- só o agendador

-- ─── Resposta do tutor pelos botões ───
create function public.responder_mensagem(p_id uuid, p_resposta text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  m public.mensagens;
  st public.status_agendamento;
begin
  select * into m from public.mensagens where id = p_id and tutor_id = public.meu_tutor_id();
  if not found then raise exception 'mensagem não encontrada'; end if;
  if not (p_resposta = any (m.botoes)) then raise exception 'resposta inválida'; end if;
  if m.resposta is not null then raise exception 'você já respondeu esta mensagem'; end if;
  update public.mensagens set resposta = p_resposta, status = 'respondida', respondida_em = now() where id = p_id;
  if p_resposta = 'Confirmo' then
    select status into st from public.agendamentos where id = m.agendamento_id;
    if st = 'agendado' then
      perform set_config('tiu.pelo_app', '1', true);
      update public.agendamentos set status = 'confirmado' where id = m.agendamento_id;
      return 'confirmado';
    end if;
    return coalesce(st::text, 'sem agendamento');
  end if;
  return 'remarcar';
end $$;
grant execute on function public.responder_mensagem(uuid, text) to authenticated;

-- ─── Acesso ───
revoke all on public.mensagens, public.mensagem_modelos from anon;
grant select on public.mensagens to authenticated;
grant select, update on public.mensagem_modelos to authenticated;
alter table public.mensagens enable row level security;
alter table public.mensagem_modelos enable row level security;

create policy mensagens_ler on public.mensagens for select to authenticated
  using (tutor_id = public.meu_tutor_id() or public.eh_recepcao_ou_admin());
create policy modelos_ler on public.mensagem_modelos for select to authenticated using (public.eh_recepcao_ou_admin());
create policy modelos_admin on public.mensagem_modelos for update to authenticated using (public.eh_admin()) with check (public.eh_admin());
