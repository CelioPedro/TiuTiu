// S3 — agendamento pelo app do tutor. Relógio: segunda, 7/1/2030, 08:00. Regras: antecedência 2h, prazo 12h.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as agenda from "./agenda";
import { entrar } from "./autenticacao";
import { DadoInvalido, SemPermissao } from "./dados";
import { CODIGO_DEMO, ler, usarArmazenamento } from "./demo/banco";

const MARIANA = "+5534999990001";  // Thor (golden, grande, pelo longo)
const PAULA = "+5534999990004";    // Luna, Nina, Pantera
const BIA = "+5534900000002";
const LUCIA = "+5534900000001";
const SEG = "2030-01-07";
const TER = "2030-01-08";

let horaAgora = new Date(2030, 0, 7, 8, 0);
beforeEach(() => {
  usarArmazenamento();
  horaAgora = new Date(2030, 0, 7, 8, 0);
  agenda.definirRelogio(() => horaAgora);
  entrar(MARIANA, CODIGO_DEMO);
});
afterAll(() => agenda.definirRelogio(() => new Date()));

const banhoThor = (inicio: string) => agenda.agendarPeloApp({ petId: "pet-thor", servicoId: "sv-banho", inicio });

describe("horários livres no app", () => {
  it("só a partir de agora + 2 horas", async () => {
    const livres = await agenda.horariosLivres({ petId: "pet-thor", servicoId: "sv-banho", data: SEG });
    expect(livres[0].inicio).toBe(`${SEG}T10:00`);
  });

  it("só o próprio pet e só serviços do app", async () => {
    await expect(agenda.horariosLivres({ petId: "pet-luna", servicoId: "sv-banho", data: TER })).rejects.toThrow(SemPermissao);
    await expect(agenda.horariosLivres({ petId: "pet-thor", servicoId: "sv-castracao", data: TER })).rejects.toThrow(/direto com a clínica/);
  });

  it("o profissional escolhido só conta se o serviço deixa escolher", async () => {
    // banho não deixa escolher: pedir o Dr. Rafael é ignorado e vêm os horários do Carlos
    const banho = await agenda.horariosLivres({ petId: "pet-thor", servicoId: "sv-banho", data: TER, profissionalId: "eq-rafael" });
    expect(new Set(banho.map((h) => h.profissionalId))).toEqual(new Set(["eq-carlos"]));
    const consulta = await agenda.horariosLivres({ petId: "pet-thor", servicoId: "sv-consulta", data: TER, profissionalId: "eq-rafael" });
    expect(new Set(consulta.map((h) => h.profissionalId))).toEqual(new Set(["eq-rafael"]));
  });
});

describe("agendar pelo app", () => {
  it("cria com origem app, preço da tabela e aparece na agenda da equipe", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    expect(a).toMatchObject({ origem: "app", precoCentavos: 12000, profissionalId: "eq-carlos", status: "agendado", encaixe: false });
    expect(ler().eventos.find((e) => e.agendamentoId === a.id)?.porNome).toBe("Mariana Lopes (pelo app)");
    entrar(BIA, CODIGO_DEMO);
    expect((await agenda.listarAgenda(TER, TER)).map((x) => [x.pet.nome, x.origem])).toEqual([["Thor", "app"]]);
  });

  it("recusa sem antecedência, pet de outro, serviço da recepção e fora do horário", async () => {
    await expect(banhoThor(`${SEG}T09:00`)).rejects.toThrow(/2 horas de antecedência/);
    await expect(agenda.agendarPeloApp({ petId: "pet-luna", servicoId: "sv-banho", inicio: `${TER}T09:00` })).rejects.toThrow(SemPermissao);
    await expect(agenda.agendarPeloApp({ petId: "pet-thor", servicoId: "sv-castracao", inicio: `${TER}T09:00` })).rejects.toThrow(/direto com a clínica/);
    await expect(banhoThor(`${TER}T19:00`)).rejects.toThrow(/Fora do horário/);
  });

  it("horário que alguém acabou de pegar: avisa em vez de sobrepor", async () => {
    entrar(BIA, CODIGO_DEMO);
    await agenda.criarAgendamento({ petId: "pet-mel", servicoId: "sv-banho", inicio: `${TER}T09:00` });
    entrar(MARIANA, CODIGO_DEMO);
    await expect(banhoThor(`${TER}T09:30`)).rejects.toThrow(/acabou de ser ocupado/);
  });

  it("o mesmo pet não fica em dois atendimentos ao mesmo tempo", async () => {
    await banhoThor(`${TER}T09:00`);   // até 10:30, com o Carlos
    await expect(agenda.agendarPeloApp({ petId: "pet-thor", servicoId: "sv-consulta", inicio: `${TER}T10:00` })).rejects.toThrow(/Thor já tem banho das 09:00 às 10:30/);
    const livres = await agenda.horariosLivres({ petId: "pet-thor", servicoId: "sv-consulta", data: TER });
    expect(livres.some((h) => h.inicio === `${TER}T10:00`)).toBe(false);
    expect(livres.some((h) => h.inicio === `${TER}T10:30`)).toBe(true);
  });

  it("tutor não usa as funções da equipe e a equipe não usa as do app", async () => {
    await expect(agenda.criarAgendamento({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T09:00` })).rejects.toThrow(SemPermissao);
    entrar(BIA, CODIGO_DEMO);
    await expect(banhoThor(`${TER}T09:00`)).rejects.toThrow(SemPermissao);
  });
});

describe("meus agendamentos, cancelar e remarcar", () => {
  it("lista só os dos meus pets, separando próximos e anteriores", async () => {
    await banhoThor(`${TER}T09:00`);
    entrar(PAULA, CODIGO_DEMO);
    await agenda.agendarPeloApp({ petId: "pet-luna", servicoId: "sv-vacina", inicio: `${TER}T10:00` });
    const meus = await agenda.meusAgendamentos();
    expect(meus.proximos.map((a) => a.pet.nome)).toEqual(["Luna"]);
    expect(meus.proximos[0].podeAlterar).toBe(true);
  });

  it("cancela dentro do prazo e libera o horário; depois do prazo, só falando com a clínica", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    await agenda.cancelarPeloApp(a.id);
    expect(ler().agendamentos.find((x) => x.id === a.id)?.status).toBe("cancelado");
    const b = await banhoThor(`${TER}T09:00`);
    horaAgora = new Date(2030, 0, 7, 22, 0);   // faltam 11h
    expect((await agenda.obterMeuAgendamento(b.id))?.podeAlterar).toBe(false);
    await expect(agenda.cancelarPeloApp(b.id)).rejects.toThrow(/menos de 12 horas.*fale com a clínica/);
  });

  it("não cancela o de outro tutor nem depois de o pet chegar", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    entrar(PAULA, CODIGO_DEMO);
    await expect(agenda.cancelarPeloApp(a.id)).rejects.toThrow(SemPermissao);
    expect(await agenda.obterMeuAgendamento(a.id)).toBeNull();
    entrar(BIA, CODIGO_DEMO);
    await agenda.mudarStatus(a.id, "chegou");
    entrar(MARIANA, CODIGO_DEMO);
    await expect(agenda.cancelarPeloApp(a.id)).rejects.toThrow(DadoInvalido);
  });

  it("remarca para um horário livre, mantendo o profissional, e volta para 'agendado'", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    entrar(BIA, CODIGO_DEMO);
    await agenda.mudarStatus(a.id, "confirmado");
    entrar(MARIANA, CODIGO_DEMO);
    await agenda.remarcarPeloApp(a.id, { inicio: `${TER}T14:00` });
    expect(ler().agendamentos.find((x) => x.id === a.id)).toMatchObject({ inicio: `${TER}T14:00`, fim: `${TER}T15:30`, status: "agendado", profissionalId: "eq-carlos" });
    await expect(agenda.remarcarPeloApp(a.id, { inicio: `${SEG}T09:00` })).rejects.toThrow(/antecedência/);
  });
});

describe("regras ajustáveis", () => {
  it("só a admin muda; os limites valem na hora", async () => {
    entrar(BIA, CODIGO_DEMO);
    await expect(agenda.salvarRegras({ intervaloMin: 0, antecedenciaMinHoras: 0, limiteCancelamentoHoras: 0 })).rejects.toThrow(SemPermissao);
    entrar(LUCIA, CODIGO_DEMO);
    await expect(agenda.salvarRegras({ intervaloMin: 15, antecedenciaMinHoras: 100, limiteCancelamentoHoras: 12 })).rejects.toThrow(/0 a 72/);
    await agenda.salvarRegras({ intervaloMin: 15, antecedenciaMinHoras: 0, limiteCancelamentoHoras: 12 });
    entrar(MARIANA, CODIGO_DEMO);
    const livres = await agenda.horariosLivres({ petId: "pet-thor", servicoId: "sv-banho", data: SEG });
    expect(livres[0].inicio).toBe(`${SEG}T08:00`);
  });
});
