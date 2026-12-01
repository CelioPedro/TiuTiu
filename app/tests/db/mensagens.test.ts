// S4 no banco futuro: o próprio banco gera as mensagens na fila, os lembretes e trata as respostas.
import { beforeEach, describe, expect, it } from "vitest";
import { type Banco, como, comoDono, ids, novoBanco, semear } from "./helpers";

let db: Banco;
let thor: string, banho: string, tosador: string;

beforeEach(async () => {
  db = await novoBanco();
  await semear(db);
  await comoDono(db);
  thor = (await db.query<{ id: string }>("select id from public.pets where nome = 'Thor'")).rows[0].id;
  tosador = (await db.query<{ id: string }>("select id from public.membros_equipe where papel = 'profissional'")).rows[0].id;
  banho = (await db.query<{ id: string }>("insert into public.servicos (nome, categoria) values ('Banho', 'estetica') returning id")).rows[0].id;
  await db.query("update public.pets set porte = 'grande' where id = $1", [thor]);
  await db.query("insert into public.servico_variacoes (servico_id, porte, duracao_min, preco_centavos) values ($1, 'grande', 90, 12000)", [banho]);
  await db.query("insert into public.profissional_servicos (membro_id, servico_id) values ($1, $2)", [tosador, banho]);
});

const marcar = (inicio: string) =>
  db.query<{ id: string }>(
    "insert into public.agendamentos (pet_id, servico_id, profissional_id, inicio, fim, preco_centavos) values ($1, $2, $3, $4, $4::timestamptz + interval '90 minutes', 12000) returning id",
    [thor, banho, tosador, inicio],
  );
const mensagens = async () =>
  (await db.query<{ tipo: string; texto: string; status: string; telefone: string }>("select tipo, texto, status, telefone from public.mensagens order by criada_em, tipo")).rows;

describe("fila de mensagens gerada pelo banco", () => {
  it("confirmação ao agendar, com o texto montado e status pendente (para o serviço de envio)", async () => {
    await como(db, ids.recepcao);
    const id = (await marcar("2030-01-08 09:00-03")).rows[0].id;
    const [m] = await mensagens();
    expect(m).toEqual({
      tipo: "confirmacao", status: "pendente", telefone: "+5534999990001",
      texto: `Oi, Ana! 🐾 Banho de Thor agendado para terça, 8/1 às 09:00, na TIU 26. Precisa mudar? https://app.tiu26.com.br/app/agenda/${id}`,
    });
  });

  it("pronto, remarcado e cancelado pela clínica; o tutor cancelando não recebe aviso", async () => {
    await como(db, ids.recepcao);
    const id = (await marcar("2030-01-08 09:00-03")).rows[0].id;
    await db.query("update public.agendamentos set inicio = '2030-01-08 14:00-03', fim = '2030-01-08 15:30-03' where id = $1", [id]);
    for (const s of ["chegou", "em_atendimento", "pronto"]) await db.query("update public.agendamentos set status = $2 where id = $1", [id, s]);
    const tipos = (await mensagens()).map((m) => m.tipo);
    expect(tipos).toEqual(expect.arrayContaining(["confirmacao", "remarcado", "pronto"]));
    expect((await mensagens()).find((m) => m.tipo === "pronto")?.texto).toBe("Thor está pronto para ir para casa! 🛁 Pode vir buscar na TIU 26 quando quiser.");

    const outro = (await marcar("2030-01-09 09:00-03")).rows[0].id;
    await db.query("update public.agendamentos set status = 'cancelado' where id = $1", [outro]);
    expect((await mensagens()).filter((m) => m.tipo === "cancelado")).toHaveLength(1);
    const doApp = (await marcar("2030-01-10 09:00-03")).rows[0].id;
    await como(db, ids.ana);
    await db.query("select public.cancelar_pelo_app($1)", [doApp]);
    expect((await (await como(db, ids.recepcao), mensagens())).filter((m) => m.tipo === "cancelado")).toHaveLength(1);
  });
});

describe("lembretes e respostas", () => {
  it("lembrete só para não confirmados nas próximas 24 h, uma vez; só o agendador chama", async () => {
    await comoDono(db);
    await db.query("update public.horarios_funcionamento set abre = '00:00', fecha = '23:59'");   // qualquer hora vale
    await marcar(new Date(Date.now() + 5 * 3600e3).toISOString());
    await marcar(new Date(Date.now() + 30 * 3600e3).toISOString());
    expect((await db.query<{ n: number }>("select public.enfileirar_lembretes() as n")).rows[0].n).toBe(1);
    expect((await db.query<{ n: number }>("select public.enfileirar_lembretes() as n")).rows[0].n).toBe(0);
    await como(db, ids.recepcao);
    await expect(db.query("select public.enfileirar_lembretes()")).rejects.toThrow(/permission denied/);
  });

  it('"Confirmo" confirma o atendimento; o tutor vê só as mensagens dele', async () => {
    await comoDono(db);
    const id = (await marcar(new Date(Date.now() + 5 * 3600e3).toISOString())).rows[0].id;
    await db.query("select public.enfileirar_lembretes()");
    const lembrete = (await db.query<{ id: string }>("select id from public.mensagens where tipo = 'lembrete'")).rows[0].id;
    await como(db, ids.bruno);
    expect((await db.query("select * from public.mensagens")).rows).toHaveLength(0);
    await expect(db.query("select public.responder_mensagem($1, 'Confirmo')", [lembrete])).rejects.toThrow(/não encontrada/);
    await como(db, ids.ana);
    expect((await db.query("select * from public.mensagens")).rows).toHaveLength(2);
    await expect(db.query("select public.responder_mensagem($1, 'Talvez')", [lembrete])).rejects.toThrow(/inválida/);
    expect((await db.query<{ r: string }>("select public.responder_mensagem($1, 'Confirmo') as r", [lembrete])).rows[0].r).toBe("confirmado");
    expect((await db.query<{ status: string }>("select status from public.agendamentos where id = $1", [id])).rows[0].status).toBe("confirmado");
  });

  it("textos: só a admin edita", async () => {
    await como(db, ids.recepcao);
    expect((await db.query("update public.mensagem_modelos set texto = 'x' where tipo = 'pronto'")).affectedRows).toBe(0);
    await como(db, ids.admin);
    expect((await db.query("update public.mensagem_modelos set texto = '{pet} pronto!' where tipo = 'pronto'")).affectedRows).toBe(1);
  });
});
