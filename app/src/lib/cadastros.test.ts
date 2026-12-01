// S1 — cadastros: quem pode criar e alterar o quê, e as validações.
import { beforeEach, describe, expect, it } from "vitest";
import { entrar, perfilAtual } from "./autenticacao";
import * as dados from "./dados";
import { DadoInvalido, SemPermissao } from "./dados";
import { CODIGO_DEMO, ler, usarArmazenamento } from "./demo/banco";
import type { PetEntrada } from "./tipos";

const MARIANA = "+5534999990001";
const PAULA = "+5534999990004";
const BIA = "+5534900000002";       // recepção
const CARLOS = "+5534900000004";    // profissional
const LUCIA = "+5534900000001";     // admin
const NOVO = "+5534988887777";

const pet = (extra: Partial<PetEntrada> = {}): PetEntrada => ({
  nome: "Bolinha", especie: "cao", raca: null, porte: "pequeno", pelagem: "longa",
  nascimento: null, sexo: "femea", castrado: false, observacoes: null, ...extra,
});

beforeEach(() => usarArmazenamento());

describe("primeiro acesso do tutor", () => {
  it("pede nome e aceite dos termos; grava a data e a versão do aceite", async () => {
    entrar(NOVO, CODIGO_DEMO);
    await expect(dados.salvarMeuCadastro({ nome: "Rita", email: null })).rejects.toThrow(/aceite os termos/);
    await expect(dados.salvarMeuCadastro({ nome: "  ", email: null, aceitaTermos: true })).rejects.toThrow(DadoInvalido);
    await dados.salvarMeuCadastro({ nome: " Rita Gomes ", email: "Rita@Email.com", aceitaTermos: true });
    const eu = await dados.meuCadastro();
    expect(eu).toMatchObject({ nome: "Rita Gomes", email: "rita@email.com", lgpdVersao: "2026-12" });
    expect(eu.lgpdAceiteEm).toBeTruthy();
    expect(perfilAtual()).toMatchObject({ nome: "Rita Gomes" });
  });

  it("recusa e-mail inválido", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    await expect(dados.salvarMeuCadastro({ nome: "Mariana", email: "mariana@" })).rejects.toThrow(/e-mail/);
  });
});

describe("pets do tutor", () => {
  it("cadastra, edita e remove o próprio pet", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    const novo = await dados.salvarPet(pet());
    expect((await dados.listarPets()).map((p) => p.nome)).toEqual(["Bolinha", "Thor"]);
    await dados.salvarPet({ ...pet({ nome: "Bolinha II" }), id: novo.id });
    expect((await dados.obterPet(novo.id))?.nome).toBe("Bolinha II");
    await dados.desativarPet(novo.id);
    expect((await dados.listarPets()).map((p) => p.nome)).toEqual(["Thor"]);
  });

  it("ignora o 'dono' informado: tutor sempre cadastra para si", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    const novo = await dados.salvarPet(pet(), "tu-paula");
    expect(novo.tutorId).toBe("tu-mariana");
  });

  it("não vê, não edita e não remove pet de outro tutor", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    expect(await dados.obterPet("pet-luna")).toBeNull();
    await expect(dados.salvarPet({ ...pet(), id: "pet-luna" })).rejects.toThrow(SemPermissao);
    await expect(dados.desativarPet("pet-luna")).rejects.toThrow(SemPermissao);
    expect(ler().pets.find((p) => p.id === "pet-luna")).toMatchObject({ nome: "Luna", ativo: true });
  });

  it("valida nome e nascimento; porte e pelagem só para cães e gatos", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    await expect(dados.salvarPet(pet({ nome: "" }))).rejects.toThrow(/nome do pet/);
    await expect(dados.salvarPet(pet({ nascimento: "2999-01-01" }))).rejects.toThrow(/futuro/);
    const coelho = await dados.salvarPet(pet({ nome: "Floquinho", especie: "coelho", porte: "grande", pelagem: "longa" }));
    expect(coelho).toMatchObject({ porte: null, pelagem: null });
  });
});

describe("LGPD do tutor", () => {
  it("exporta só os próprios dados", async () => {
    entrar(PAULA, CODIGO_DEMO);
    const x = await dados.exportarMeusDados();
    expect(x.cadastro?.nome).toBe("Paula Almeida");
    expect(x.pets.map((p) => p.nome).sort()).toEqual(["Luna", "Nina", "Pantera"]);
  });

  it("excluir a conta apaga cadastro e pets e encerra a sessão", async () => {
    entrar(PAULA, CODIGO_DEMO);
    await dados.excluirMinhaConta();
    expect(perfilAtual()).toBeNull();
    const d = ler();
    expect(d.tutores.some((t) => t.id === "tu-paula")).toBe(false);
    expect(d.pets.some((p) => p.tutorId === "tu-paula")).toBe(false);
  });
});

describe("clientes (equipe)", () => {
  it("tutor não lista clientes", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    await expect(dados.listarClientes()).rejects.toThrow(SemPermissao);
  });

  it("busca por nome sem acento, por telefone e pelo nome do pet", async () => {
    entrar(BIA, CODIGO_DEMO);
    expect((await dados.listarClientes("antonio")).map((c) => c.nome)).toEqual(["Antônio Costa"]);
    expect((await dados.listarClientes("99999-0004")).map((c) => c.nome)).toEqual(["Paula Almeida"]);
    expect((await dados.listarClientes("paçoca")).map((c) => c.nome)).toEqual(["Família Ribeiro"]);
    expect(await dados.listarClientes()).toHaveLength(5);
  });

  it("recepção cadastra cliente e pet dele; telefone repetido é recusado", async () => {
    entrar(BIA, CODIGO_DEMO);
    const c = await dados.salvarCliente({ nome: "Carla Dias", telefone: "(34) 98888-1111", email: null });
    expect(c.telefone).toBe("+5534988881111");
    await dados.salvarPet(pet({ nome: "Fubá" }), c.id);
    expect((await dados.listarPets(c.id)).map((p) => p.nome)).toEqual(["Fubá"]);
    await expect(dados.salvarCliente({ nome: "Outra", telefone: "34999990001", email: null })).rejects.toThrow(/já é de Mariana Lopes/);
  });

  it("quem a recepção cadastrou entra no app no mesmo cadastro e só aceita os termos", async () => {
    entrar(BIA, CODIGO_DEMO);
    const c = await dados.salvarCliente({ nome: "Carla Dias", telefone: "34988881111", email: null });
    await dados.salvarPet(pet({ nome: "Fubá" }), c.id);
    expect(entrar("+5534988881111", CODIGO_DEMO)).toMatchObject({ tipo: "tutor", tutorId: c.id, nome: "Carla Dias" });
    expect((await dados.listarPets()).map((p) => p.nome)).toEqual(["Fubá"]);
    expect((await dados.meuCadastro()).lgpdAceiteEm).toBeNull();
  });

  it("equipe precisa dizer de quem é o pet novo", async () => {
    entrar(BIA, CODIGO_DEMO);
    await expect(dados.salvarPet(pet())).rejects.toThrow(/cliente dono/);
  });
});

describe("configurações (só admin)", () => {
  it("recepção e profissional não alteram clínica, horários, serviços nem equipe", async () => {
    for (const quem of [BIA, CARLOS]) {
      entrar(quem, CODIGO_DEMO);
      await expect(dados.salvarClinica(ler().clinica)).rejects.toThrow(SemPermissao);
      await expect(dados.salvarHorarios(ler().horarios)).rejects.toThrow(SemPermissao);
      await expect(dados.salvarServico({ ...(await dados.obterServico("sv-banho"))! })).rejects.toThrow(SemPermissao);
      await expect(dados.salvarMembro({ ...ler().equipe[0] })).rejects.toThrow(SemPermissao);
    }
  });

  it("horários: fechamento depois da abertura e pelo menos um dia aberto", async () => {
    entrar(LUCIA, CODIGO_DEMO);
    const h = ler().horarios;
    await expect(dados.salvarHorarios(h.map((x) => (x.dia === 1 ? { ...x, fecha: "07:00" } : x)))).rejects.toThrow(/depois da abertura/);
    await expect(dados.salvarHorarios(h.map((x) => ({ ...x, abre: null, fecha: null })))).rejects.toThrow(/pelo menos um dia/);
    await dados.salvarHorarios(h.map((x) => (x.dia === 6 ? { ...x, fecha: "14:00" } : x)));
    expect(ler().horarios[6].fecha).toBe("14:00");
  });

  it("resumo do horário para o topo do app", () => {
    const h = ler().horarios;
    expect(dados.resumoHorario(h)).toBe("Seg a sáb · 8h–20h");
    const sabadoCurto = h.map((x) => (x.dia === 6 ? { ...x, fecha: "14:00" } : x));
    expect(dados.resumoHorario(sabadoCurto, new Date(2026, 11, 5))).toBe("Hoje · 8h–14h");    // um sábado
    expect(dados.resumoHorario(sabadoCurto, new Date(2026, 11, 6))).toBe("Fechado hoje");     // um domingo
    expect(dados.resumoHorario(h.map((x) => ({ ...x, abre: "09:30", fecha: "18:00" })))).toBe("Dom a sáb · 9h30–18h");
  });

  it("serviço novo com preço por porte; nome repetido e preço duplicado são recusados", async () => {
    entrar(LUCIA, CODIGO_DEMO);
    const base = {
      nome: "Hidratação", descricao: "", categoria: "estetica" as const, agendavelOnline: true,
      escolheProfissional: false, ativo: true, profissionais: ["eq-carlos"],
      variacoes: [{ porte: "pequeno" as const, pelagem: null, duracaoMin: 30, precoCentavos: 4000 }, { porte: "grande" as const, pelagem: null, duracaoMin: 45, precoCentavos: 6000 }],
    };
    const s = await dados.salvarServico(base);
    expect(s.variacoes).toHaveLength(2);
    await expect(dados.salvarServico({ ...base, nome: "banho" })).rejects.toThrow(/Já existe/);
    await expect(dados.salvarServico({ ...base, nome: "X", variacoes: [base.variacoes[0], base.variacoes[0]] })).rejects.toThrow(/repetidos/);
    await expect(dados.salvarServico({ ...base, nome: "Y", variacoes: [] })).rejects.toThrow(/pelo menos uma/);
  });

  it("tutor só vê serviços ativos e agendáveis online", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    const nomes = (await dados.listarServicos()).map((s) => s.nome);
    expect(nomes).toContain("Banho");
    expect(nomes).not.toContain("Castração");
    expect(nomes).not.toContain("Creche (diária)");
  });

  it("preço para o pet: escolhe a variação mais específica", () => {
    const v = ler().variacoes.filter((x) => x.servicoId === "sv-banho");
    expect(dados.variacaoPara(v, { porte: "grande", pelagem: "longa" })?.precoCentavos).toBe(12000);
    const consulta = ler().variacoes.filter((x) => x.servicoId === "sv-consulta");
    expect(dados.variacaoPara(consulta, { porte: null, pelagem: null })?.precoCentavos).toBe(18000);
    expect(dados.variacaoPara(v, { porte: null, pelagem: null })).toBeNull();
  });

  it("equipe: telefone único e o admin não tira o próprio acesso", async () => {
    entrar(LUCIA, CODIGO_DEMO);
    await expect(dados.salvarMembro({ nome: "X", telefone: "34900000002", papel: "recepcao", especialidades: [], ativo: true })).rejects.toThrow(/outro membro/);
    const eu = ler().equipe.find((m) => m.id === "eq-lucia")!;
    await expect(dados.salvarMembro({ ...eu, papel: "recepcao" })).rejects.toThrow(/próprio acesso/);
    await expect(dados.salvarMembro({ ...eu, ativo: false })).rejects.toThrow(/próprio acesso/);
    const novo = await dados.salvarMembro({ nome: "Dani", telefone: "34900000009", papel: "profissional", especialidades: [" banhista ", ""], ativo: true });
    expect(novo.especialidades).toEqual(["banhista"]);
    expect(entrar("+5534900000009", CODIGO_DEMO)).toMatchObject({ tipo: "equipe", papel: "profissional" });
  });
});
