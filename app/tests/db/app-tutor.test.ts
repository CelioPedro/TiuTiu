// S3 no banco futuro: o tutor só agenda/cancela/remarca pelas funções do app, que aplicam as regras.
import { beforeEach, describe, expect, it } from "vitest";
import { type Banco, como, comoDono, ids, novoBanco, semear } from "./helpers";

let db: Banco;
let thor: string, frajola: string, banho: string, castracao: string, tosadorId: string;
const TER_9 = "2030-01-08 09:00-03";   // terça, 9h em São Paulo

beforeEach(async () => {
  db = await novoBanco();
  await semear(db);
  await comoDono(db);
  const pets = await db.query<{ id: string; nome: string }>("select id, nome from public.pets");
  thor = pets.rows.find((p) => p.nome === "Thor")!.id;
  frajola = pets.rows.find((p) => p.nome === "Frajola")!.id;
  const tosador = (await db.query<{ id: string }>("select id from public.membros_equipe where papel = 'profissional'")).rows[0].id;
  tosadorId = tosador;
  banho = (await db.query<{ id: string }>("insert into public.servicos (nome, categoria) values ('Banho', 'estetica') returning id")).rows[0].id;
  castracao = (await db.query<{ id: string }>("insert into public.servicos (nome, categoria, agendavel_online) values ('Castração', 'clinica', false) returning id")).rows[0].id;
  await db.query("update public.pets set porte = 'grande', pelagem = 'longa' where id = $1", [thor]);
  await db.query(
    `insert into public.servico_variacoes (servico_id, porte, pelagem, duracao_min, preco_centavos) values
      ($1, 'grande', 'longa', 90, 12000), ($1, 'pequeno', null, 45, 6500), ($2, null, null, 120, 65000)`,
    [banho, castracao],
  );
  await db.query("insert into public.profissional_servicos (membro_id, servico_id) values ($1, $2), ($1, $3)", [tosador, banho, castracao]);
});

const agendar = (pet: string, servico: string, inicio: string) =>
  db.query<{ id: string }>("select public.agendar_pelo_app($1, $2, $3) as id", [pet, servico, inicio]);

describe("agendar pelo app", () => {
  it("cria com origem app, duração e preço da tabela para o porte do pet", async () => {
    await como(db, ids.ana);
    const id = (await agendar(thor, banho, TER_9)).rows[0].id;
    const a = await db.query<{ origem: string; preco_centavos: number; minutos: number }>(
      "select origem, preco_centavos, (extract(epoch from fim - inicio) / 60)::int as minutos from public.agendamentos where id = $1", [id],
    );
    expect(a.rows[0]).toEqual({ origem: "app", preco_centavos: 12000, minutos: 90 });
  });

  it("recusa pet de outro tutor, serviço da recepção, fora do horário e sem antecedência", async () => {
    await como(db, ids.ana);
    await expect(agendar(frajola, banho, TER_9)).rejects.toThrow(/pet não encontrado/);
    await expect(agendar(thor, castracao, TER_9)).rejects.toThrow(/direto com a clínica/);
    await expect(agendar(thor, banho, "2030-01-08 19:00-03")).rejects.toThrow(/indisponível/);   // terminaria 20:30
    await expect(agendar(thor, banho, "2030-01-13 10:00-03")).rejects.toThrow(/indisponível/);   // domingo
    await expect(agendar(thor, banho, new Date(Date.now() + 3600e3).toISOString())).rejects.toThrow(/antecedência/);
  });

  it("respeita o intervalo do profissional e o mesmo pet em dois lugares", async () => {
    await como(db, ids.ana);
    await agendar(thor, banho, TER_9);   // até 10:30
    await comoDono(db);
    await db.query("update public.pets set porte = 'pequeno' where id = $1", [frajola]);
    await como(db, ids.bruno);
    await expect(agendar(frajola, banho, "2030-01-08 10:30-03")).rejects.toThrow(/indisponível/);   // sem os 15 min de intervalo
    await agendar(frajola, banho, "2030-01-08 10:45-03");
    await como(db, ids.admin);   // mesmo pela tabela, o banco recusa o mesmo pet sobreposto
    await expect(db.query("insert into public.agendamentos (pet_id, servico_id, profissional_id, inicio, fim, preco_centavos) select $1, $2, id, '2030-01-08 09:30-03', '2030-01-08 10:00-03', 0 from public.membros_equipe where papel = 'admin'", [thor, banho])).rejects.toThrow(/pet_sem_sobreposicao/);
  });

  it("tutor não escreve direto na tabela", async () => {
    await como(db, ids.ana);
    await expect(db.query("insert into public.agendamentos (pet_id, servico_id, profissional_id, inicio, fim, preco_centavos) values ($1, $2, $3, $4, $4::timestamptz + interval '1 hour', 0)", [thor, banho, tosadorId, TER_9])).rejects.toThrow(/row-level security/);
  });
});

describe("cancelar e remarcar pelo app", () => {
  it("cancela e remarca dentro do prazo; o histórico registra", async () => {
    await como(db, ids.ana);
    const id = (await agendar(thor, banho, TER_9)).rows[0].id;
    await db.query("select public.remarcar_pelo_app($1, '2030-01-08 14:00-03')", [id]);
    await db.query("select public.cancelar_pelo_app($1)", [id]);
    const ev = await db.query<{ para: string; detalhe: string | null }>("select para, detalhe from public.agendamento_eventos where agendamento_id = $1 order by em, para", [id]);
    expect(ev.rows.map((e) => e.para)).toEqual(expect.arrayContaining(["agendado", "cancelado"]));
    expect(ev.rows.some((e) => e.detalhe?.startsWith("remarcado de 08/01"))).toBe(true);
  });

  it("fora do prazo, ou o de outro tutor: recusa", async () => {
    await comoDono(db);
    const tosador = (await db.query<{ id: string }>("select id from public.membros_equipe where papel = 'profissional'")).rows[0].id;
    const perto = await db.query<{ id: string }>(
      "insert into public.agendamentos (pet_id, servico_id, profissional_id, inicio, fim, preco_centavos) values ($1, $2, $3, now() + interval '5 hours', now() + interval '6 hours', 0) returning id",
      [thor, banho, tosador],
    );
    await como(db, ids.ana);
    await expect(db.query("select public.cancelar_pelo_app($1)", [perto.rows[0].id])).rejects.toThrow(/fora do prazo/);
    const id = (await agendar(thor, banho, TER_9)).rows[0].id;
    await como(db, ids.bruno);
    await expect(db.query("select public.cancelar_pelo_app($1)", [id])).rejects.toThrow(/não encontrado/);
  });
});
