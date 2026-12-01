// S4 — mensagens de WhatsApp (simuladas). Relógio: segunda, 7/1/2030, 08:00.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as agenda from "./agenda";
import { entrar } from "./autenticacao";
import { DadoInvalido, SemPermissao } from "./dados";
import { CODIGO_DEMO, gravar, ler, usarArmazenamento } from "./demo/banco";
import * as msg from "./mensagens";

const MARIANA = "+5534999990001";
const PAULA = "+5534999990004";
const BIA = "+5534900000002";
const CARLOS = "+5534900000004";
const LUCIA = "+5534900000001";
const TER = "2030-01-08";

let horaAgora = new Date(2030, 0, 7, 8, 0);
beforeEach(() => {
  usarArmazenamento();
  horaAgora = new Date(2030, 0, 7, 8, 0);
  agenda.definirRelogio(() => horaAgora);
  gravar((d) => { d.mensagens = []; });
});
afterAll(() => agenda.definirRelogio(() => new Date()));

const doTipo = (tipo: string) => ler().mensagens.filter((m) => m.tipo === tipo);

describe("mensagens geradas pela agenda", () => {
  it("confirmação ao agendar (pelo app ou pela recepção), com as variáveis trocadas", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    const a = await agenda.agendarPeloApp({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T09:00` });
    const [m] = doTipo("confirmacao");
    expect(m).toMatchObject({ telefone: MARIANA, tutorId: "tu-mariana", agendamentoId: a.id, status: "entregue" });
    expect(m.texto).toBe(`Oi, Mariana! 🐾 Banho de Thor agendado para terça, 8/1 às 09:00, na TIU 26. Precisa mudar? ${msg.ENDERECO_APP}/app/agenda/${a.id}`);
    entrar(BIA, CODIGO_DEMO);
    await agenda.criarAgendamento({ petId: "pet-luna", servicoId: "sv-vacina", inicio: `${TER}T10:00` });
    expect(doTipo("confirmacao").map((x) => x.telefone)).toEqual([MARIANA, PAULA]);
  });

  it("pronto (no feminino quando é fêmea), cancelado pela clínica e remarcado", async () => {
    entrar(BIA, CODIGO_DEMO);
    const luna = await agenda.criarAgendamento({ petId: "pet-luna", servicoId: "sv-vacina", inicio: `${TER}T10:00` });
    for (const s of ["chegou", "em_atendimento", "pronto"] as const) await agenda.mudarStatus(luna.id, s);
    expect(doTipo("pronto")[0].texto).toBe("Luna está pronta para ir para casa! 🛁 Pode vir buscar na TIU 26 quando quiser.");
    const thor = await agenda.criarAgendamento({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T09:00` });
    await agenda.remarcar(thor.id, { inicio: `${TER}T14:00` });
    expect(doTipo("remarcado")[0].texto).toContain("Banho de Thor agora é terça, 8/1 às 14:00");
    await agenda.mudarStatus(thor.id, "cancelado");
    expect(doTipo("cancelado")[0].texto).toContain("A TIU 26 precisou cancelar Banho de Thor de terça, 8/1 às 14:00");
  });

  it("quando o próprio tutor cancela, não manda aviso para ele mesmo", async () => {
    entrar(MARIANA, CODIGO_DEMO);
    const a = await agenda.agendarPeloApp({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T09:00` });
    await agenda.cancelarPeloApp(a.id);
    expect(doTipo("cancelado")).toHaveLength(0);
  });

  it("usa o texto editado pela dona", async () => {
    entrar(LUCIA, CODIGO_DEMO);
    await msg.salvarModelos({ ...msg.MODELOS_PADRAO, pronto: "Ebaa! {pet} está {pronto}." });
    entrar(BIA, CODIGO_DEMO);
    const a = await agenda.criarAgendamento({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T09:00` });
    for (const s of ["chegou", "em_atendimento", "pronto"] as const) await agenda.mudarStatus(a.id, s);
    expect(doTipo("pronto")[0].texto).toBe("Ebaa! Thor está pronto.");
  });
});

describe("lembrete 24 h antes", () => {
  it("só para os não confirmados que começam nas próximas 24 h, uma vez só", async () => {
    entrar(BIA, CODIGO_DEMO);
    const amanha9 = await agenda.criarAgendamento({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T07:30`, encaixe: true });   // em 23h30
    const amanha10 = await agenda.criarAgendamento({ petId: "pet-luna", servicoId: "sv-vacina", inicio: `${TER}T10:00` });                 // em 26h: ainda não
    const confirmado = await agenda.criarAgendamento({ petId: "pet-mel", servicoId: "sv-consulta", inicio: `2030-01-07T15:00` });
    await agenda.mudarStatus(confirmado.id, "confirmado");
    expect(msg.processarLembretes()).toBe(1);
    expect(msg.processarLembretes()).toBe(0);   // não repete
    const [l] = doTipo("lembrete");
    expect(l).toMatchObject({ agendamentoId: amanha9.id, botoes: ["Confirmo", "Preciso remarcar"] });
    expect(l.texto).toBe("Oi, Mariana! Passando para lembrar: Banho de Thor é amanhã às 07:30. Você confirma?");
    horaAgora = new Date(2030, 0, 7, 11, 0);
    expect(msg.processarLembretes()).toBe(1);
    expect(doTipo("lembrete").map((m) => m.agendamentoId)).toEqual([amanha9.id, amanha10.id]);
  });
});

describe("respostas pelo WhatsApp", () => {
  async function lembreteDoThor() {
    entrar(BIA, CODIGO_DEMO);
    const a = await agenda.criarAgendamento({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T07:30`, encaixe: true });
    msg.processarLembretes();
    entrar(MARIANA, CODIGO_DEMO);
    return { a, lembrete: doTipo("lembrete")[0] };
  }

  it('"Confirmo" confirma o atendimento e anota no histórico', async () => {
    const { a, lembrete } = await lembreteDoThor();
    const r = await msg.responder(lembrete.id, "Confirmo");
    expect(r.texto).toMatch(/confirmado/);
    expect(ler().agendamentos.find((x) => x.id === a.id)?.status).toBe("confirmado");
    expect(ler().eventos.at(-1)).toMatchObject({ para: "confirmado", porNome: "Mariana Lopes (WhatsApp)" });
    expect(ler().mensagens.find((m) => m.id === lembrete.id)).toMatchObject({ status: "respondida", resposta: "Confirmo" });
    await expect(msg.responder(lembrete.id, "Confirmo")).rejects.toThrow(/já respondeu/);
  });

  it('"Preciso remarcar" não muda nada e manda o link do atendimento', async () => {
    const { a, lembrete } = await lembreteDoThor();
    const r = await msg.responder(lembrete.id, "Preciso remarcar");
    expect(r.link).toBe(`${msg.ENDERECO_APP}/app/agenda/${a.id}`);
    expect(ler().agendamentos.find((x) => x.id === a.id)?.status).toBe("agendado");
  });

  it('"Preciso remarcar" em cima da hora: avisa que a equipe vai chamar (o app não deixa remarcar)', async () => {
    const { lembrete } = await lembreteDoThor();   // atendimento amanhã 07:30
    horaAgora = new Date(2030, 0, 7, 21, 0);       // faltam 10h30
    const r = await msg.responder(lembrete.id, "Preciso remarcar");
    expect(r.link).toBeUndefined();
    expect(r.texto).toMatch(/equipe vai te chamar/);
  });

  it("só o dono responde, e só com os botões da mensagem", async () => {
    const { lembrete } = await lembreteDoThor();
    await expect(msg.responder(lembrete.id, "Talvez")).rejects.toThrow(DadoInvalido);
    entrar(PAULA, CODIGO_DEMO);
    await expect(msg.responder(lembrete.id, "Confirmo")).rejects.toThrow(SemPermissao);
  });
});

describe("caixa do tutor e registro da equipe", () => {
  it("tutor vê só as dele; não lidas viram lidas ao abrir", async () => {
    entrar(BIA, CODIGO_DEMO);
    await agenda.criarAgendamento({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T09:00` });
    await agenda.criarAgendamento({ petId: "pet-luna", servicoId: "sv-vacina", inicio: `${TER}T10:00` });
    entrar(MARIANA, CODIGO_DEMO);
    expect((await msg.minhasMensagens()).map((m) => m.tipo)).toEqual(["confirmacao"]);
    expect(await msg.contarNaoLidas()).toBe(1);
    await msg.marcarLidas();
    expect(await msg.contarNaoLidas()).toBe(0);
  });

  it("código de login chega no número, mesmo de quem ainda não tem cadastro", async () => {
    await msg.enviarCodigo("+5534977776666");
    expect(doTipo("codigo")[0]).toMatchObject({ telefone: "+5534977776666", tutorId: null, texto: "Seu código de acesso à TIU 26 é 123456. Não compartilhe com ninguém." });
    entrar("+5534977776666", CODIGO_DEMO);   // cadastro novo: vê o código que recebeu antes de existir
    expect((await msg.minhasMensagens()).map((m) => m.tipo)).toEqual(["codigo"]);
  });

  it("registro: recepção e admin veem tudo; profissional e tutor não", async () => {
    entrar(BIA, CODIGO_DEMO);
    const a = await agenda.criarAgendamento({ petId: "pet-thor", servicoId: "sv-banho", inicio: `${TER}T09:00` });
    expect(await msg.listarMensagens()).toHaveLength(1);
    expect((await msg.listarMensagens("confirmacao"))[0].tutorNome).toBe("Mariana Lopes");
    entrar(CARLOS, CODIGO_DEMO);
    await expect(msg.listarMensagens()).rejects.toThrow(SemPermissao);
    expect(await msg.mensagensDoAgendamento(a.id)).toHaveLength(1);   // no detalhe do atendimento, pode ver
    entrar(MARIANA, CODIGO_DEMO);
    await expect(msg.listarMensagens()).rejects.toThrow(SemPermissao);
  });

  it("textos: só a admin edita; variável errada e código sem {codigo} são recusados", async () => {
    entrar(BIA, CODIGO_DEMO);
    await expect(msg.salvarModelos(msg.MODELOS_PADRAO)).rejects.toThrow(SemPermissao);
    entrar(LUCIA, CODIGO_DEMO);
    await expect(msg.salvarModelos({ ...msg.MODELOS_PADRAO, pronto: "{pet} pronto às {hora}" })).rejects.toThrow(/\{hora\}, que não existe/);
    await expect(msg.salvarModelos({ ...msg.MODELOS_PADRAO, codigo: "Seu código chegou" })).rejects.toThrow(/precisa ter \{codigo\}/);
  });
});
