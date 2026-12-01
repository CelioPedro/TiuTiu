// S1 no banco futuro: serviços, horários, ligação da conta pelo telefone e exclusão da conta.
import { beforeEach, describe, expect, it } from "vitest";
import { type Banco, como, comoDono, ids, novoBanco, semear } from "./helpers";

let db: Banco;
beforeEach(async () => {
  db = await novoBanco();
  await semear(db);
  await comoDono(db);
  await db.exec(`
    insert into public.servicos (id, nome, categoria, agendavel_online) values
      ('11111111-0000-0000-0000-000000000001', 'Banho', 'estetica', true),
      ('11111111-0000-0000-0000-000000000002', 'Castração', 'clinica', false);
    insert into public.servico_variacoes (servico_id, porte, pelagem, duracao_min, preco_centavos) values
      ('11111111-0000-0000-0000-000000000001', 'grande', 'longa', 90, 12000),
      ('11111111-0000-0000-0000-000000000002', null, null, 120, 65000);
  `);
});

const nomes = async (sql: string) => (await db.query<{ nome: string }>(sql)).rows.map((r) => r.nome).sort();

describe("serviços", () => {
  it("tutor vê só os agendáveis online, e só as variações deles", async () => {
    await como(db, ids.ana);
    expect(await nomes("select nome from public.servicos")).toEqual(["Banho"]);
    expect((await db.query("select * from public.servico_variacoes")).rows).toHaveLength(1);
  });

  it("recepção vê todos, mas não altera; admin altera", async () => {
    await como(db, ids.recepcao);
    expect(await nomes("select nome from public.servicos")).toEqual(["Banho", "Castração"]);
    expect((await db.query("update public.servicos set nome = 'X'")).affectedRows).toBe(0);
    await expect(db.exec("insert into public.servicos (nome, categoria) values ('Y', 'hotel')")).rejects.toThrow(/row-level security/);
    await como(db, ids.admin);
    expect((await db.query("update public.servicos set descricao = 'ok'")).affectedRows).toBe(2);
  });

  it("nome único sem diferenciar maiúsculas; preço repetido para o mesmo porte/pelagem é recusado", async () => {
    await como(db, ids.admin);
    await expect(db.exec("insert into public.servicos (nome, categoria) values ('banho', 'estetica')")).rejects.toThrow(/servicos_nome_unico/);
    await expect(
      db.exec("insert into public.servico_variacoes (servico_id, duracao_min, preco_centavos) values ('11111111-0000-0000-0000-000000000002', 60, 1)"),
    ).rejects.toThrow(/duplicate key/);
  });
});

describe("horários", () => {
  it("todos leem; só admin altera; fechamento depois da abertura", async () => {
    await como(db, ids.ana);
    expect((await db.query("select * from public.horarios_funcionamento")).rows).toHaveLength(7);
    expect((await db.query("update public.horarios_funcionamento set fecha = '14:00' where dia = 6")).affectedRows).toBe(0);
    await como(db, ids.admin);
    expect((await db.query("update public.horarios_funcionamento set fecha = '14:00' where dia = 6")).affectedRows).toBe(1);
    await expect(db.exec("update public.horarios_funcionamento set fecha = '07:00' where dia = 1")).rejects.toThrow(/check/);
  });
});

describe("ligar a conta pelo telefone", () => {
  const novo = "00000000-0000-0000-0000-0000000000c1";

  it("cliente cadastrado pela recepção entra no mesmo cadastro, com os pets dele", async () => {
    await como(db, ids.recepcao);
    const t = await db.query<{ id: string }>("insert into public.tutores (nome, telefone) values ('Carla', '+5534988881111') returning id");
    await db.query("insert into public.pets (tutor_id, nome, especie) values ($1, 'Fubá', 'cao')", [t.rows[0].id]);
    await comoDono(db);
    await db.query("insert into auth.users (id, phone) values ($1, '5534988881111')", [novo]);   // Supabase guarda sem o "+"
    await como(db, novo);
    expect((await db.query<{ r: string }>("select public.vincular_minha_conta() as r")).rows[0].r).toBe("tutor");
    expect(await nomes("select nome from public.pets")).toEqual(["Fubá"]);
  });

  it("número novo vira tutor sem nome; membro da equipe é ligado ao cadastro da equipe", async () => {
    await comoDono(db);
    await db.query("insert into auth.users (id, phone) values ($1, '5534977776666')", [novo]);
    await db.query("insert into public.membros_equipe (telefone, nome, papel) values ('+5534900000009', 'Dani', 'profissional')");
    await db.query("insert into auth.users (id, phone) values ('00000000-0000-0000-0000-0000000000d1', '5534900000009')");
    await como(db, novo);
    expect((await db.query<{ r: string }>("select public.vincular_minha_conta() as r")).rows[0].r).toBe("tutor");
    expect((await db.query<{ nome: string | null }>("select nome from public.tutores")).rows).toEqual([{ nome: null }]);
    await como(db, "00000000-0000-0000-0000-0000000000d1");
    expect((await db.query<{ r: string }>("select public.vincular_minha_conta() as r")).rows[0].r).toBe("equipe");
    expect((await db.query<{ e: boolean }>("select public.eh_equipe() as e")).rows[0].e).toBe(true);
  });

  it("não rouba o cadastro de quem já tem conta ligada", async () => {
    await comoDono(db);
    await db.query("insert into auth.users (id, phone) values ($1, '5534999990001')", [novo]);   // telefone da Ana, que já tem conta
    await como(db, novo);
    await expect(db.query("select public.vincular_minha_conta()")).rejects.toThrow(/duplicate key|unique/);
    await como(db, ids.ana);
    expect(await nomes("select nome from public.pets")).toEqual(["Thor"]);
  });
});

describe("excluir a conta (LGPD)", () => {
  it("apaga só o próprio cadastro e os próprios pets", async () => {
    await como(db, ids.ana);
    await db.query("select public.excluir_minha_conta()");
    expect((await db.query("select * from public.tutores")).rows).toHaveLength(0);
    await como(db, ids.recepcao);
    expect(await nomes("select nome from public.tutores")).toEqual(["Bruno"]);
    expect(await nomes("select nome from public.pets")).toEqual(["Frajola"]);
  });
});
