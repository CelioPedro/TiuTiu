// S2 — regras da agenda. Relógio fixo: segunda-feira, 7/1/2030, 08:00 (a clínica abre seg–sáb 8h–20h).
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as agenda from "./agenda";
import { entrar } from "./autenticacao";
import { DadoInvalido, SemPermissao } from "./dados";
import { CODIGO_DEMO, gravar, ler, usarArmazenamento } from "./demo/banco";

const BIA = "+5534900000002";     // recepção
const CARLOS = "+5534900000004";  // tosador (profissional)
const RAFAEL = "+5534900000003";  // veterinário (profissional)
const LUCIA = "+5534900000001";   // admin
const MARIANA = "+5534999990001"; // tutora

const SEG = "2030-01-07";
const TER = "2030-01-08";
const DOM = "2030-01-13";

beforeEach(() => {
  usarArmazenamento();
  agenda.definirRelogio(() => new Date(2030, 0, 7, 8, 0));
  entrar(BIA, CODIGO_DEMO);
});
afterAll(() => agenda.definirRelogio(() => new Date()));

const banhoThor = (inicio: string, extra = {}) =>
  agenda.criarAgendamento({ petId: "pet-thor", servicoId: "sv-banho", inicio, ...extra });

describe("criar agendamento", () => {
  it("usa duração e preço da tabela para o porte e a pelagem do pet", async () => {
    const a = await banhoThor(`${TER}T09:00`);   // golden, grande, pelo longo: 90 min, R$ 120
    expect(a).toMatchObject({ fim: `${TER}T10:30`, precoCentavos: 12000, profissionalId: "eq-carlos", status: "agendado", origem: "recepcao" });
    const ev = ler().eventos.filter((e) => e.agendamentoId === a.id);
    expect(ev).toEqual([expect.objectContaining({ de: null, para: "agendado", porNome: "Bia Souza" })]);
  });

  it("nunca dois atendimentos ao mesmo tempo para o mesmo profissional", async () => {
    await banhoThor(`${TER}T09:00`);
    await expect(agenda.criarAgendamento({ petId: "pet-mel", servicoId: "sv-banho", inicio: `${TER}T10:00` })).rejects.toThrow(/já tem Thor das 09:00 às 10:30/);
  });

  it("respeita o intervalo de 15 min entre atendimentos; o encaixe dispensa o intervalo, mas não a sobreposição", async () => {
    await banhoThor(`${TER}T09:00`);   // até 10:30
    await expect(agenda.criarAgendamento({ petId: "pet-mel", servicoId: "sv-banho", inicio: `${TER}T10:30` })).rejects.toThrow(/já tem Thor/);
    const ok = await agenda.criarAgendamento({ petId: "pet-mel", servicoId: "sv-banho", inicio: `${TER}T10:45` });
    expect(ok.inicio).toBe(`${TER}T10:45`);
    const enc = await agenda.criarAgendamento({ petId: "pet-pipoca", servicoId: "sv-tosa-higienica", inicio: `${TER}T08:30`, encaixe: true });
    expect(enc).toMatchObject({ fim: `${TER}T09:00`, encaixe: true });
    await expect(agenda.criarAgendamento({ petId: "pet-pipoca", servicoId: "sv-tosa-higienica", inicio: `${TER}T08:45`, encaixe: true })).rejects.toThrow(/já tem/);
  });

  it("fora do horário de funcionamento, no domingo ou em dia passado: não", async () => {
    await expect(banhoThor(`${TER}T19:00`)).rejects.toThrow(/Fora do horário/);         // terminaria 20:30
    await expect(banhoThor(`${DOM}T10:00`)).rejects.toThrow(/fechada neste dia/);
    await expect(banhoThor("2030-01-04T10:00")).rejects.toThrow(/já passou/);
    const encaixe = await banhoThor(`${TER}T19:00`, { encaixe: true });                  // a recepção pode estender o dia
    expect(encaixe.fim).toBe(`${TER}T20:30`);
  });

  it("respeita bloqueios do profissional e da clínica toda", async () => {
    gravar((d) => d.bloqueios.push(
      { id: "b1", membroId: "eq-carlos", inicio: `${TER}T12:00`, fim: `${TER}T13:00`, motivo: "Almoço" },
      { id: "b2", membroId: null, inicio: "2030-01-09T08:00", fim: "2030-01-09T20:00", motivo: "Feriado" },
    ));
    await expect(banhoThor(`${TER}T11:00`)).rejects.toThrow(/bloqueado: Almoço/);
    await expect(banhoThor("2030-01-09T10:00", { encaixe: true })).rejects.toThrow(/Feriado/);
  });

  it("porte sem preço, profissional não habilitado e pet sem porte", async () => {
    await expect(agenda.criarAgendamento({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T09:00`, profissionalId: "eq-rafael" })).rejects.toThrow(/não faz este serviço/);
    gravar((d) => { d.variacoes = d.variacoes.filter((v) => !(v.servicoId === "sv-banho" && v.porte === "grande")); });
    await expect(banhoThor(`${TER}T09:00`)).rejects.toThrow(/não tem preço para porte grande/);
    gravar((d) => { d.pets.find((p) => p.id === "pet-mel")!.porte = null; });
    await expect(agenda.criarAgendamento({ petId: "pet-mel", servicoId: "sv-banho-tosa", inicio: `${TER}T09:00` })).rejects.toThrow(/Informe o porte de Mel/);
  });

  it("sem profissional escolhido, pega o primeiro livre", async () => {
    const a = await agenda.criarAgendamento({ petId: "pet-luna", servicoId: "sv-vacina", inicio: `${TER}T10:00` });
    const b = await agenda.criarAgendamento({ petId: "pet-nina", servicoId: "sv-vacina", inicio: `${TER}T10:00` });
    expect(new Set([a.profissionalId, b.profissionalId])).toEqual(new Set(["eq-lucia", "eq-rafael"]));
    await expect(agenda.criarAgendamento({ petId: "pet-pantera", servicoId: "sv-vacina", inicio: `${TER}T10:00` })).rejects.toThrow(DadoInvalido);
  });

  it("profissional e tutor não marcam pela agenda da equipe", async () => {
    entrar(CARLOS, CODIGO_DEMO);
    await expect(banhoThor(`${TER}T09:00`)).rejects.toThrow(SemPermissao);
    entrar(MARIANA, CODIGO_DEMO);
    await expect(banhoThor(`${TER}T09:00`)).rejects.toThrow(SemPermissao);
  });
});

describe("horários livres", () => {
  it("de 15 em 15 min, só onde cabe o serviço inteiro, sem conflitos nem bloqueios", async () => {
    await banhoThor(`${TER}T09:00`);   // Carlos ocupado 09:00–10:30 (+15 de intervalo de cada lado)
    gravar((d) => d.bloqueios.push({ id: "b1", membroId: "eq-carlos", inicio: `${TER}T12:00`, fim: `${TER}T13:00`, motivo: "Almoço" }));
    const livres = (await agenda.horariosLivres({ petId: "pet-pipoca", servicoId: "sv-tosa-higienica", data: TER })).map((h) => h.inicio.slice(11));
    expect(livres.slice(0, 3)).toEqual(["08:00", "08:15", "10:45"]);   // 30 min + 15 de intervalo antes das 09:00
    expect(livres).not.toContain("11:45");                             // terminaria 12:15, no almoço
    expect(livres).toContain("13:00");
    expect(livres.at(-1)).toBe("19:30");                               // termina 20:00
  });

  it("hoje, só a partir de agora; domingo e dias passados, nada", async () => {
    agenda.definirRelogio(() => new Date(2030, 0, 7, 14, 7));
    const hoje = await agenda.horariosLivres({ petId: "pet-pipoca", servicoId: "sv-tosa-higienica", data: SEG });
    expect(hoje[0].inicio).toBe(`${SEG}T14:15`);
    expect(await agenda.horariosLivres({ petId: "pet-pipoca", servicoId: "sv-tosa-higienica", data: DOM })).toEqual([]);
    expect(await agenda.horariosLivres({ petId: "pet-pipoca", servicoId: "sv-tosa-higienica", data: "2030-01-05" })).toEqual([]);
  });

  it("serviço com mais de um profissional devolve o horário para cada um livre", async () => {
    const livres = await agenda.horariosLivres({ petId: "pet-luna", servicoId: "sv-consulta", data: TER });
    expect(livres.filter((h) => h.inicio === `${TER}T08:00`).map((h) => h.profissionalId).sort()).toEqual(["eq-lucia", "eq-rafael"]);
  });
});

describe("status", () => {
  it("anda pelo caminho do atendimento e registra cada passo", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    for (const s of ["confirmado", "chegou", "em_atendimento", "pronto", "finalizado"] as const) await agenda.mudarStatus(a.id, s);
    const passos = ler().eventos.filter((e) => e.agendamentoId === a.id).map((e) => e.para);
    expect(passos).toEqual(["agendado", "confirmado", "chegou", "em_atendimento", "pronto", "finalizado"]);
    await expect(agenda.mudarStatus(a.id, "cancelado")).rejects.toThrow(/Não dá para passar/);
  });

  it("não pula etapas", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    await expect(agenda.mudarStatus(a.id, "pronto")).rejects.toThrow(DadoInvalido);
  });

  it("cancelar libera o horário; reabrir só se continuar livre", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    await agenda.mudarStatus(a.id, "cancelado");
    const outro = await agenda.criarAgendamento({ petId: "pet-mel", servicoId: "sv-banho", inicio: `${TER}T09:00` });
    await expect(agenda.mudarStatus(a.id, "agendado")).rejects.toThrow(/reabrir.*Mel/);
    await agenda.mudarStatus(outro.id, "cancelado");
    await agenda.mudarStatus(a.id, "agendado");
    expect(ler().agendamentos.find((x) => x.id === a.id)?.status).toBe("agendado");
  });

  it("profissional avança só o próprio atendimento; confirmar, cancelar e falta ficam com a recepção", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    await agenda.mudarStatus(a.id, "chegou");
    entrar(RAFAEL, CODIGO_DEMO);
    await expect(agenda.mudarStatus(a.id, "em_atendimento")).rejects.toThrow(SemPermissao);   // é do Carlos
    entrar(CARLOS, CODIGO_DEMO);
    await agenda.mudarStatus(a.id, "em_atendimento");
    await agenda.mudarStatus(a.id, "pronto");
    const b = await (entrar(BIA, CODIGO_DEMO), banhoThor(`${TER}T14:00`));
    entrar(CARLOS, CODIGO_DEMO);
    await expect(agenda.mudarStatus(b.id, "cancelado")).rejects.toThrow(/recepção/);
  });
});

describe("remarcar", () => {
  it("move para outro horário livre, ignorando a si mesmo, e anota no histórico", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    await agenda.remarcar(a.id, { inicio: `${TER}T09:30` });   // sobrepõe o horário antigo dele mesmo: pode
    const x = ler().agendamentos.find((y) => y.id === a.id)!;
    expect(x).toMatchObject({ inicio: `${TER}T09:30`, fim: `${TER}T11:00` });
    expect(ler().eventos.at(-1)?.detalhe).toBe("remarcado de 08/01 09:00 para 08/01 09:30");
  });

  it("não remarca em cima de outro, nem depois de o pet chegar", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    await agenda.criarAgendamento({ petId: "pet-mel", servicoId: "sv-banho", inicio: `${TER}T14:00` });
    await expect(agenda.remarcar(a.id, { inicio: `${TER}T14:30` })).rejects.toThrow(/já tem Mel/);
    await agenda.mudarStatus(a.id, "chegou");
    await expect(agenda.remarcar(a.id, { inicio: `${TER}T16:00` })).rejects.toThrow(/antes de o pet chegar/);
  });
});

describe("leitura e bloqueios", () => {
  it("o profissional vê só a própria agenda; a recepção vê tudo", async () => {
    await banhoThor(`${TER}T09:00`);
    await agenda.criarAgendamento({ petId: "pet-luna", servicoId: "sv-consulta", inicio: `${TER}T09:00`, profissionalId: "eq-rafael" });
    expect(await agenda.listarAgenda(TER, TER)).toHaveLength(2);
    entrar(CARLOS, CODIGO_DEMO);
    const meus = await agenda.listarAgenda(TER, TER);
    expect(meus.map((a) => a.pet.nome)).toEqual(["Thor"]);
    expect((await agenda.profissionaisDaAgenda()).map((m) => m.nome)).toEqual(["Carlos Lima"]);
    entrar(MARIANA, CODIGO_DEMO);
    await expect(agenda.listarAgenda(TER, TER)).rejects.toThrow(SemPermissao);
  });

  it("bloqueio avisa quantos atendimentos já marcados caem nele; profissional não cria bloqueio", async () => {
    await banhoThor(`${TER}T09:00`);
    const r = await agenda.criarBloqueio({ membroId: null, inicio: `${TER}T08:00`, fim: `${TER}T12:00`, motivo: "Dedetização" });
    expect(r.conflitos).toBe(1);
    await expect(agenda.criarBloqueio({ membroId: null, inicio: `${TER}T12:00`, fim: `${TER}T11:00`, motivo: "X" })).rejects.toThrow(/depois do início/);
    entrar(CARLOS, CODIGO_DEMO);
    await expect(agenda.criarBloqueio({ membroId: "eq-carlos", inicio: `${TER}T15:00`, fim: `${TER}T16:00`, motivo: "Dentista" })).rejects.toThrow(SemPermissao);
  });

  it("resumo do dia: contagens e faturamento previsto (sem cancelados)", async () => {
    const a = await banhoThor(`${TER}T09:00`);
    const b = await agenda.criarAgendamento({ petId: "pet-luna", servicoId: "sv-consulta", inicio: `${TER}T09:00`, profissionalId: "eq-rafael" });
    await agenda.mudarStatus(b.id, "cancelado");
    await agenda.mudarStatus(a.id, "chegou");
    entrar(LUCIA, CODIGO_DEMO);
    expect(await agenda.resumoDoDia(TER)).toMatchObject({ total: 1, naClinica: 1, cancelados: 1, previstoCentavos: 12000 });
  });
});
