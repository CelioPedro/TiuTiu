// S0 — regras de acesso: cada perfil vê e altera só o que pode, garantido pelo banco (RLS).
import { beforeEach, describe, expect, it } from "vitest";
import { type Banco, como, ids, novoBanco, semear } from "./helpers";

let db: Banco;
let tutor: { Ana: string; Bruno: string };

beforeEach(async () => {
  db = await novoBanco();
  tutor = await semear(db);
});

const nomes = async (sql: string, p: unknown[] = []) =>
  (await db.query<{ nome: string }>(sql, p)).rows.map((r) => r.nome).sort();

describe("visitante sem login", () => {
  it("não lê nada", async () => {
    await como(db, null);
    await expect(db.query("select * from public.pets")).rejects.toThrow(/permission denied/);
    await expect(db.query("select * from public.tutores")).rejects.toThrow(/permission denied/);
  });
});

describe("tutor", () => {
  it("vê só o próprio cadastro e os próprios pets", async () => {
    await como(db, ids.ana);
    expect(await nomes("select nome from public.tutores")).toEqual(["Ana"]);
    expect(await nomes("select nome from public.pets")).toEqual(["Thor"]);
  });

  it("não vê a equipe (só a si mesmo, e ele não é da equipe)", async () => {
    await como(db, ids.ana);
    expect(await nomes("select nome from public.membros_equipe")).toEqual([]);
  });

  it("não consegue ler o pet de outro tutor nem pelo id", async () => {
    await como(db, ids.ana);
    const r = await db.query("select * from public.pets where tutor_id = $1", [tutor.Bruno]);
    expect(r.rows).toHaveLength(0);
  });

  it("cadastra pet para si, mas não para outro tutor", async () => {
    await como(db, ids.ana);
    await db.query("insert into public.pets (tutor_id, nome, especie) values ($1, 'Mel', 'cao')", [tutor.Ana]);
    expect(await nomes("select nome from public.pets")).toEqual(["Mel", "Thor"]);
    await expect(
      db.query("insert into public.pets (tutor_id, nome, especie) values ($1, 'Intruso', 'cao')", [tutor.Bruno]),
    ).rejects.toThrow(/row-level security/);
  });

  it("não altera nem apaga o pet de outro tutor (a operação não atinge nenhuma linha)", async () => {
    await como(db, ids.ana);
    const up = await db.query("update public.pets set nome = 'Hackeado' where tutor_id = $1", [tutor.Bruno]);
    const del = await db.query("delete from public.pets where tutor_id = $1", [tutor.Bruno]);
    expect(up.affectedRows).toBe(0);
    expect(del.affectedRows).toBe(0);
  });

  it("não transfere o próprio pet para outro tutor", async () => {
    await como(db, ids.ana);
    await expect(db.query("update public.pets set tutor_id = $1 where nome = 'Thor'", [tutor.Bruno])).rejects.toThrow(
      /row-level security/,
    );
  });

  it("edita o próprio nome, mas não o telefone (que é o login) nem a conta vinculada", async () => {
    await como(db, ids.ana);
    await db.query("update public.tutores set nome = 'Ana Paula' where id = $1", [tutor.Ana]);
    expect(await nomes("select nome from public.tutores")).toEqual(["Ana Paula"]);
    await expect(db.query("update public.tutores set telefone = '+5534911112222' where id = $1", [tutor.Ana])).rejects.toThrow(
      /telefone/,
    );
    await expect(db.query("update public.tutores set user_id = $1 where id = $2", [ids.bruno, tutor.Ana])).rejects.toThrow(
      /conta vinculada/,
    );
  });

  it("não se promove a membro da equipe", async () => {
    await como(db, ids.ana);
    await expect(
      db.query("insert into public.membros_equipe (user_id, telefone, nome, papel) values ($1, '+5534911110000', 'Ana', 'admin')", [ids.ana]),
    ).rejects.toThrow(/row-level security/);
  });

  it("não altera as configurações da clínica", async () => {
    await como(db, ids.ana);
    const r = await db.query("update public.clinica set nome = 'Outra'");
    expect(r.affectedRows).toBe(0);
  });
});

describe("recepção", () => {
  it("vê todos os tutores e pets", async () => {
    await como(db, ids.recepcao);
    expect(await nomes("select nome from public.tutores")).toEqual(["Ana", "Bruno"]);
    expect(await nomes("select nome from public.pets")).toEqual(["Frajola", "Thor"]);
  });

  it("cadastra cliente sem conta (quem liga ou chega no balcão) e o pet dele", async () => {
    await como(db, ids.recepcao);
    const t = await db.query<{ id: string }>(
      "insert into public.tutores (nome, telefone) values ('Carla', '+5534999990003') returning id",
    );
    await db.query("insert into public.pets (tutor_id, nome, especie) values ($1, 'Paçoca', 'cao')", [t.rows[0].id]);
    expect(await nomes("select nome from public.pets")).toEqual(["Frajola", "Paçoca", "Thor"]);
  });

  it("corrige o telefone de um cliente", async () => {
    await como(db, ids.recepcao);
    const r = await db.query("update public.tutores set telefone = '+5534911112222' where id = $1", [tutor.Ana]);
    expect(r.affectedRows).toBe(1);
  });

  it("não cadastra membros da equipe nem apaga clientes (só o admin)", async () => {
    await como(db, ids.recepcao);
    await expect(
      db.query("insert into public.membros_equipe (user_id, telefone, nome, papel) values ($1, '+5534911110001', 'X', 'admin')", [ids.ana]),
    ).rejects.toThrow(/row-level security/);
    const del = await db.query("delete from public.tutores where id = $1", [tutor.Ana]);
    expect(del.affectedRows).toBe(0);
  });
});

describe("admin", () => {
  it("cadastra membro da equipe e altera a clínica", async () => {
    await como(db, ids.admin);
    await db.query("insert into public.membros_equipe (user_id, telefone, nome, papel) values ($1, '+5534911110002', 'Ana', 'recepcao')", [ids.ana]);
    const r = await db.query("update public.clinica set whatsapp = '+5534999990000'");
    expect(r.affectedRows).toBe(1);
  });

  it("membro desativado perde o acesso da equipe", async () => {
    await como(db, ids.admin);
    await db.query("update public.membros_equipe set ativo = false where user_id = $1", [ids.recepcao]);
    await como(db, ids.recepcao);
    expect(await nomes("select nome from public.tutores")).toEqual([]);
  });
});

describe("dados válidos", () => {
  it("recusa telefone fora do formato internacional", async () => {
    await como(db, ids.recepcao);
    await expect(db.query("insert into public.tutores (nome, telefone) values ('X', '34 99999-0000')")).rejects.toThrow(
      /check/,
    );
  });

  it("recusa nascimento no futuro", async () => {
    await como(db, ids.ana);
    await expect(
      db.query("insert into public.pets (tutor_id, nome, especie, nascimento) values ($1, 'X', 'cao', current_date + 1)", [
        tutor.Ana,
      ]),
    ).rejects.toThrow(/check/);
  });
});
