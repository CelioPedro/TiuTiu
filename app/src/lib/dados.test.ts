// Login simulado e regras de acesso da camada de dados (as mesmas do RLS em tests/db).
import { beforeEach, describe, expect, it } from "vitest";
import { CodigoInvalido, entrar, perfilAtual, sair } from "./autenticacao";
import { contarCadastros, listarPets, SemPermissao } from "./dados";
import { CODIGO_DEMO, gravar, ler, usarArmazenamento } from "./demo/banco";

const MARIANA = "+5534999990001";
const PAULA = "+5534999990004";
const BIA = "+5534900000002";

beforeEach(() => usarArmazenamento());

const nomes = async () => (await listarPets()).map((p) => p.nome);

describe("login", () => {
  it("recusa código errado e não deixa ninguém logado", () => {
    expect(() => entrar(MARIANA, "000000")).toThrow(CodigoInvalido);
    expect(perfilAtual()).toBeNull();
  });

  it("telefone de tutor entra como tutor; de membro da equipe, como equipe", () => {
    expect(entrar(MARIANA, CODIGO_DEMO)).toMatchObject({ tipo: "tutor", nome: "Mariana Lopes" });
    expect(entrar(BIA, CODIGO_DEMO)).toMatchObject({ tipo: "equipe", papel: "recepcao" });
  });

  it("número novo vira tutor sem nome (completa o cadastro no primeiro acesso)", () => {
    const antes = ler().tutores.length;
    expect(entrar("+5534988887777", CODIGO_DEMO)).toMatchObject({ tipo: "tutor", nome: null });
    expect(ler().tutores).toHaveLength(antes + 1);
    entrar("+5534988887777", CODIGO_DEMO);   // segunda vez: mesmo cadastro, não duplica
    expect(ler().tutores).toHaveLength(antes + 1);
  });

  it("a sessão continua depois de recarregar e some ao sair", () => {
    entrar(MARIANA, CODIGO_DEMO);
    expect(perfilAtual()).toMatchObject({ tipo: "tutor" });
    sair();
    expect(perfilAtual()).toBeNull();
  });

  it("membro desativado perde o acesso, mesmo já logado", () => {
    entrar(BIA, CODIGO_DEMO);
    gravar((d) => { d.equipe.find((m) => m.telefone === BIA)!.ativo = false; });
    expect(perfilAtual()).toBeNull();
    // e ao tentar de novo, o número passa a ser tratado como tutor comum, sem acesso ao painel
    expect(entrar(BIA, CODIGO_DEMO)).toMatchObject({ tipo: "tutor" });
  });
});

describe("regras de acesso", () => {
  it("sem login, nada", async () => {
    await expect(listarPets()).rejects.toThrow(SemPermissao);
  });

  it("tutor vê só os próprios pets", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    expect(await nomes()).toEqual(["Thor"]);
    entrar(PAULA, CODIGO_DEMO);
    expect(await nomes()).toEqual(["Luna", "Nina", "Pantera"]);
  });

  it("equipe vê todos os pets, em ordem alfabética", async () => {
    entrar(BIA, CODIGO_DEMO);
    expect(await nomes()).toEqual(["Biscoito", "Luna", "Mel", "Nina", "Paçoca", "Pantera", "Pipoca", "Thor"]);
  });

  it("pet desativado some das listas", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    gravar((d) => { d.pets.find((p) => p.nome === "Thor")!.ativo = false; });
    expect(await nomes()).toEqual([]);
  });

  it("contadores do painel são só da equipe", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    await expect(contarCadastros()).rejects.toThrow(SemPermissao);
    entrar(BIA, CODIGO_DEMO);
    expect(await contarCadastros()).toEqual({ tutores: 5, pets: 8 });
  });
});
