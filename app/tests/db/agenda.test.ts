// S2 no banco futuro: o próprio Postgres impede sobreposição, controla os status e grava o histórico.
import { beforeEach, describe, expect, it } from "vitest";
import { type Banco, como, comoDono, ids, novoBanco, semear } from "./helpers";

let db: Banco;
let thor: string, frajola: string, tosador: string, servico: string;

beforeEach(async () => {
  db = await novoBanco();
  await semear(db);
  await comoDono(db);
  const pets = await db.query<{ id: string; nome: string }>("select id, nome from public.pets");
  thor = pets.rows.find((p) => p.nome === "Thor")!.id;
  frajola = pets.rows.find((p) => p.nome === "Frajola")!.id;
  tosador = (await db.query<{ id: string }>("select id from public.membros_equipe where papel = 'profissional'")).rows[0].id;
  servico = (await db.query<{ id: string }>("insert into public.servicos (nome, categoria) values ('Banho', 'estetica') returning id")).rows[0].id;
});

const marcar = (pet: string, inicio: string, fim: string) =>
  db.query<{ id: string }>(
    "insert into public.agendamentos (pet_id, servico_id, profissional_id, inicio, fim, preco_centavos) values ($1, $2, $3, $4, $5, 10000) returning id",
    [pet, servico, tosador, inicio, fim],
  );

describe("sem sobreposição (garantido pelo banco)", () => {
  it("recusa dois atendimentos do mesmo profissional ao mesmo tempo, mesmo para o admin", async () => {
    await como(db, ids.admin);
    await marcar(thor, "2030-01-08 09:00-03", "2030-01-08 10:30-03");
    await expect(marcar(frajola, "2030-01-08 10:00-03", "2030-01-08 11:00-03")).rejects.toThrow(/sem_sobreposicao/);
    await marcar(frajola, "2030-01-08 10:30-03", "2030-01-08 11:00-03");   // encostado, sem sobrepor: pode
  });

  it("cancelado não ocupa o horário", async () => {
    await como(db, ids.recepcao);
    const a = await marcar(thor, "2030-01-08 09:00-03", "2030-01-08 10:30-03");
    await db.query("update public.agendamentos set status = 'cancelado' where id = $1", [a.rows[0].id]);
    await marcar(frajola, "2030-01-08 09:00-03", "2030-01-08 10:00-03");
  });
});

describe("quem vê e quem mexe", () => {
  beforeEach(async () => {
    await como(db, ids.recepcao);
    await marcar(thor, "2030-01-08 09:00-03", "2030-01-08 10:30-03");
    await marcar(frajola, "2030-01-08 11:00-03", "2030-01-08 12:00-03");
  });

  it("tutor vê só os atendimentos dos próprios pets e não marca pela agenda da equipe", async () => {
    await como(db, ids.ana);
    expect((await db.query("select * from public.agendamentos")).rows).toHaveLength(1);
    await expect(marcar(thor, "2030-01-09 09:00-03", "2030-01-09 10:00-03")).rejects.toThrow(/row-level security/);
  });

  it("profissional vê os próprios e avança o atendimento, mas não cancela nem remarca", async () => {
    await como(db, ids.tosador);
    const r = await db.query<{ id: string; status: string }>("select id, status from public.agendamentos order by inicio");
    expect(r.rows).toHaveLength(2);
    const id = r.rows[0].id;
    await expect(db.query("update public.agendamentos set status = 'cancelado' where id = $1", [id])).rejects.toThrow(/recepção/);
    await expect(db.query("update public.agendamentos set inicio = inicio + interval '1 hour', fim = fim + interval '1 hour' where id = $1", [id])).rejects.toThrow(/recepção/);
    await como(db, ids.recepcao);
    await db.query("update public.agendamentos set status = 'chegou' where id = $1", [id]);
    await como(db, ids.tosador);
    await db.query("update public.agendamentos set status = 'em_atendimento' where id = $1", [id]);
    await db.query("update public.agendamentos set status = 'pronto' where id = $1", [id]);
  });

  it("status não pula etapas, e cada mudança vai para o histórico sozinha", async () => {
    await como(db, ids.recepcao);
    const id = (await db.query<{ id: string }>("select id from public.agendamentos order by inicio limit 1")).rows[0].id;
    await expect(db.query("update public.agendamentos set status = 'finalizado' where id = $1", [id])).rejects.toThrow(/não dá para passar/);
    await db.query("update public.agendamentos set status = 'confirmado' where id = $1", [id]);
    // 09:00 → 13:00 (horário vazio; +1h bateria no Frajola das 11:00, e o banco recusaria)
    await db.query("update public.agendamentos set inicio = inicio + interval '4 hours', fim = fim + interval '4 hours' where id = $1", [id]);
    const ev = await db.query<{ de: string | null; para: string; detalhe: string | null }>(
      "select de, para, detalhe from public.agendamento_eventos where agendamento_id = $1 order by em, de nulls first", [id],
    );
    expect(ev.rows.map((e) => [e.de, e.para])).toEqual([[null, "agendado"], ["agendado", "confirmado"], ["confirmado", "confirmado"]]);
    expect(ev.rows[2].detalhe).toMatch(/^remarcado de 08\/01 \d{2}:00 para 08\/01 \d{2}:00$/);
  });

  it("bloqueios: profissional vê os dele e os da clínica, mas não cria", async () => {
    await como(db, ids.recepcao);
    await db.query("insert into public.bloqueios (membro_id, inicio, fim, motivo) values ($1, '2030-01-08 12:00-03', '2030-01-08 13:00-03', 'Almoço'), (null, '2030-01-09 08:00-03', '2030-01-09 20:00-03', 'Feriado')", [tosador]);
    await como(db, ids.tosador);
    expect((await db.query("select * from public.bloqueios")).rows).toHaveLength(2);
    await expect(db.query("insert into public.bloqueios (membro_id, inicio, fim, motivo) values ($1, '2030-01-10 12:00-03', '2030-01-10 13:00-03', 'X')", [tosador])).rejects.toThrow(/row-level security/);
  });
});
