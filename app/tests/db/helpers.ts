import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..");

/** Banco novo em memória com o stub do Supabase + todas as migrações, na ordem. */
export async function novoBanco() {
  const db = new PGlite({ extensions: { btree_gist } });
  await db.exec(readFileSync(join(root, "tests/db/supabase-stub.sql"), "utf8"));
  const dir = join(root, "supabase/migrations");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, f), "utf8"));
  }
  return db;
}

export type Banco = Awaited<ReturnType<typeof novoBanco>>;

/** Volta a ser o dono do banco (ignora RLS) — só para preparar os dados do teste. */
export async function comoDono(db: Banco) {
  await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
}

/** Passa a agir como um usuário logado do app (RLS valendo), ou como visitante sem login. */
export async function como(db: Banco, userId: string | null) {
  await db.exec("reset role;");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
  await db.exec(userId ? "set role authenticated;" : "set role anon;");
}

export const ids = {
  admin: "00000000-0000-0000-0000-00000000000a",
  recepcao: "00000000-0000-0000-0000-00000000000b",
  tosador: "00000000-0000-0000-0000-00000000000c",
  ana: "00000000-0000-0000-0000-0000000000a1",
  bruno: "00000000-0000-0000-0000-0000000000b1",
};

/** Clínica de exemplo: admin, recepção, tosador e dois tutores (Ana e Bruno), cada um com um pet. */
export async function semear(db: Banco) {
  await comoDono(db);
  for (const id of Object.values(ids)) await db.query("insert into auth.users (id) values ($1)", [id]);
  await db.query(
    `insert into public.membros_equipe (user_id, telefone, nome, papel, especialidades) values
      ($1, '+5534900000001', 'Dona da clínica', 'admin', '{}'),
      ($2, '+5534900000002', 'Recepção', 'recepcao', '{}'),
      ($3, '+5534900000004', 'Tosador', 'profissional', '{tosador}')`,
    [ids.admin, ids.recepcao, ids.tosador],
  );
  const t = await db.query<{ id: string; nome: string }>(
    `insert into public.tutores (user_id, nome, telefone) values
      ($1, 'Ana', '+5534999990001'), ($2, 'Bruno', '+5534999990002') returning id, nome`,
    [ids.ana, ids.bruno],
  );
  const tutor = Object.fromEntries(t.rows.map((r) => [r.nome, r.id])) as { Ana: string; Bruno: string };
  await db.query(
    `insert into public.pets (tutor_id, nome, especie, porte) values
      ($1, 'Thor', 'cao', 'grande'), ($2, 'Frajola', 'gato', 'pequeno')`,
    [tutor.Ana, tutor.Bruno],
  );
  return tutor;
}
