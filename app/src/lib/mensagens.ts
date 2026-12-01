// Mensagens de WhatsApp. Na demonstração ficam guardadas e aparecem no "WhatsApp simulado" do app do
// tutor; na fase do banco, a mesma fila é enviada pela API oficial da Meta (só muda `entregar`).
//
// Quando sai mensagem (gerada pelas funções da agenda, na mesma gravação da mudança):
//   confirmacao  agendamento criado (pela recepção ou pelo app)
//   remarcado    horário mudou
//   pronto       status "pronto para buscar"
//   cancelado    a clínica cancelou (quando o próprio tutor cancela, não precisa avisar)
//   lembrete     24 h antes, com os botões "Confirmo" / "Preciso remarcar" (processarLembretes)
//   codigo       código de login
import { perfilAtual } from "./autenticacao";
import { DadoInvalido, SemPermissao } from "./dados";
import { type Agendamento, CODIGO_DEMO, type Dados, gravar, ler, type Mensagem, MODELOS_PADRAO, novoId, type TipoMensagem } from "./demo/banco";
import { agora, hoje, relogio } from "./relogio";

export type { Mensagem, TipoMensagem };
export { MODELOS_PADRAO };

/** Endereço do app nas mensagens (o WhatsApp simulado transforma em link interno). */
export const ENDERECO_APP = "https://app.tiu26.com.br";
export const BOTOES_LEMBRETE = ["Confirmo", "Preciso remarcar"];

export const VARIAVEIS: Record<TipoMensagem, string[]> = {
  codigo: ["clinica", "codigo"],
  confirmacao: ["tutor", "pet", "servico", "data", "hora", "clinica", "link"],
  lembrete: ["tutor", "pet", "servico", "quando", "hora", "clinica"],
  remarcado: ["tutor", "pet", "servico", "data", "hora", "clinica", "link"],
  pronto: ["pet", "pronto", "clinica"],
  cancelado: ["tutor", "pet", "servico", "data", "hora", "clinica", "link"],
};

export const nomeTipo: Record<TipoMensagem, string> = {
  codigo: "Código de acesso", confirmacao: "Confirmação", lembrete: "Lembrete", remarcado: "Remarcação", pronto: "Pronto para buscar", cancelado: "Cancelamento",
};

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
function diaPorExtenso(data: string) {
  const [a, m, d] = data.split("-").map(Number);
  return `${SEMANA[new Date(a, m - 1, d).getDay()]}, ${d}/${m}`;
}
function quandoRelativo(data: string) {
  if (data === hoje()) return "hoje";
  const t = relogio();
  const amanha = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1);
  const amanhaTxt = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, "0")}-${String(amanha.getDate()).padStart(2, "0")}`;
  return data === amanhaTxt ? "amanhã" : diaPorExtenso(data);
}

/** Troca {variáveis} pelo valor; variável desconhecida fica como está (para a dona perceber o erro). */
export function montarTexto(modelo: string, vars: Record<string, string>) {
  return modelo.replace(/\{(\w+)\}/g, (inteiro, nome) => vars[nome] ?? inteiro);
}

function variaveis(d: Dados, a: Agendamento): Record<string, string> {
  const pet = d.pets.find((p) => p.id === a.petId);
  const tutor = d.tutores.find((t) => t.id === pet?.tutorId);
  const servico = d.servicos.find((s) => s.id === a.servicoId);
  const data = a.inicio.slice(0, 10);
  return {
    tutor: tutor?.nome?.split(" ")[0] ?? "tudo bem",
    pet: pet?.nome ?? "seu pet",
    servico: servico?.nome ?? "Atendimento",
    data: diaPorExtenso(data),
    quando: quandoRelativo(data),
    hora: a.inicio.slice(11),
    clinica: d.clinica.nome,
    link: `${ENDERECO_APP}/app/agenda/${a.id}`,
    pronto: pet?.sexo === "femea" ? "pronta" : "pronto",
  };
}

/** Ponto único de entrega: na demonstração só marca como entregue; no sistema real chama a API da Meta. */
function entregar(m: Omit<Mensagem, "status" | "resposta" | "respondidaEm" | "retorno">): Mensagem {
  return { ...m, status: "entregue", resposta: null, respondidaEm: null, retorno: null };
}

/** Gera a mensagem de um agendamento dentro de uma gravação (chamada pelas funções da agenda). */
export function enfileirar(d: Dados, tipo: Exclude<TipoMensagem, "codigo">, a: Agendamento): Mensagem | null {
  const pet = d.pets.find((p) => p.id === a.petId);
  const tutor = d.tutores.find((t) => t.id === pet?.tutorId);
  if (!tutor) return null;
  const m = entregar({
    id: novoId("msg"), telefone: tutor.telefone, tutorId: tutor.id, agendamentoId: a.id, tipo,
    texto: montarTexto(d.modelos[tipo] ?? MODELOS_PADRAO[tipo], variaveis(d, a)),
    botoes: tipo === "lembrete" ? BOTOES_LEMBRETE : [],
    criadaEm: relogio().toISOString(),
  });
  d.mensagens.push(m);
  return m;
}

/** Código de login (tela de entrar). Na demonstração o código é sempre CODIGO_DEMO. */
export async function enviarCodigo(telefone: string) {
  gravar((d) => {
    const tutor = d.tutores.find((t) => t.telefone === telefone);
    d.mensagens.push(entregar({
      id: novoId("msg"), telefone, tutorId: tutor?.id ?? null, agendamentoId: null, tipo: "codigo",
      texto: montarTexto(d.modelos.codigo ?? MODELOS_PADRAO.codigo, { clinica: d.clinica.nome, codigo: CODIGO_DEMO }),
      botoes: [], criadaEm: relogio().toISOString(),
    }));
  });
}

/**
 * Lembretes: para cada atendimento ainda não confirmado que começa nas próximas 24 h e não recebeu
 * lembrete, gera um. Idempotente. No sistema real roda de hora em hora (agendador do banco);
 * na demonstração, quando o app abre e a cada minuto. Devolve quantos gerou.
 */
export function processarLembretes(): number {
  const d = ler();
  const agoraTxt = agora();
  const t = relogio();
  const limite = new Date(t.getTime() + 24 * 3600e3);
  const limiteTxt = `${limite.getFullYear()}-${String(limite.getMonth() + 1).padStart(2, "0")}-${String(limite.getDate()).padStart(2, "0")}T${String(limite.getHours()).padStart(2, "0")}:${String(limite.getMinutes()).padStart(2, "0")}`;
  const jaLembrados = new Set(d.mensagens.filter((m) => m.tipo === "lembrete").map((m) => m.agendamentoId));
  const pendentes = d.agendamentos.filter((a) => a.status === "agendado" && a.inicio > agoraTxt && a.inicio <= limiteTxt && !jaLembrados.has(a.id));
  if (!pendentes.length) return 0;
  gravar((x) => { for (const a of pendentes) enfileirar(x, "lembrete", a); });
  return pendentes.length;
}

// ─── Tutor: o "WhatsApp" dele com a clínica ───
function exigirTutor() {
  const p = perfilAtual();
  if (!p || p.tipo !== "tutor") throw new SemPermissao("Só para tutores.");
  return p;
}
const doTutor = (d: Dados, tutorId: string) => {
  const tel = d.tutores.find((t) => t.id === tutorId)?.telefone;
  return (m: Mensagem) => m.tutorId === tutorId || (tel !== undefined && m.telefone === tel);
};

export async function minhasMensagens(): Promise<Mensagem[]> {
  const p = exigirTutor();
  const d = ler();
  return d.mensagens.filter(doTutor(d, p.tutorId)).sort((a, b) => a.criadaEm.localeCompare(b.criadaEm));
}

export async function contarNaoLidas(): Promise<number> {
  const p = perfilAtual();
  if (!p || p.tipo !== "tutor") return 0;
  const d = ler();
  return d.mensagens.filter(doTutor(d, p.tutorId)).filter((m) => m.status === "entregue").length;
}

export async function marcarLidas() {
  const p = exigirTutor();
  gravar((d) => { for (const m of d.mensagens.filter(doTutor(d, p.tutorId))) if (m.status === "entregue") m.status = "lida"; });
}

/**
 * Resposta pelos botões do lembrete. "Confirmo" confirma o atendimento (se ainda estiver só agendado);
 * "Preciso remarcar" devolve o link do atendimento no app. Devolve o texto que a clínica responde.
 */
export async function responder(mensagemId: string, resposta: string): Promise<{ texto: string; link?: string }> {
  const p = exigirTutor();
  const d = ler();
  const m = d.mensagens.find((x) => x.id === mensagemId);
  if (!m || !doTutor(d, p.tutorId)(m)) throw new SemPermissao("Mensagem não encontrada.");
  if (!m.botoes.includes(resposta)) throw new DadoInvalido("Resposta inválida.");
  if (m.resposta) throw new DadoInvalido("Você já respondeu esta mensagem.");
  const a = d.agendamentos.find((x) => x.id === m.agendamentoId);
  const pet = d.pets.find((x) => x.id === a?.petId)?.nome ?? "seu pet";
  let retorno: { texto: string; link?: string };
  gravar((x) => {
    const msg = x.mensagens.find((y) => y.id === mensagemId)!;
    Object.assign(msg, { resposta, status: "respondida", respondidaEm: relogio().toISOString() });
    const ag = x.agendamentos.find((y) => y.id === m.agendamentoId);
    if (resposta === "Confirmo") {
      if (ag?.status === "agendado") {
        ag.status = "confirmado";
        x.eventos.push({ id: novoId("ev"), agendamentoId: ag.id, de: "agendado", para: "confirmado", porNome: `${p.nome ?? "Cliente"} (WhatsApp)`, em: relogio().toISOString(), detalhe: null });
        retorno = { texto: `Obrigado! Está confirmado. Até ${quandoRelativo(ag.inicio.slice(0, 10))}, ${pet}! 🐾` };
      } else {
        retorno = { texto: ag?.status === "confirmado" ? "Já estava confirmado. Até lá! 🐾" : "Esse atendimento mudou desde o lembrete. Confira no app:", link: ag ? `${ENDERECO_APP}/app/agenda/${ag.id}` : undefined };
      }
    } else {
      // dentro do prazo, o próprio tutor remarca pelo app; perto demais, a recepção chama
      // (ela vê "Respondeu: Preciso remarcar" no registro de mensagens)
      const t = new Date(relogio().getTime() + x.regras.limiteCancelamentoHoras * 3600e3);
      const prazo = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}T${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
      const pelaApp = ag && (ag.status === "agendado" || ag.status === "confirmado") && prazo <= ag.inicio;
      retorno = pelaApp
        ? { texto: "Sem problema! Escolha outro horário por aqui:", link: `${ENDERECO_APP}/app/agenda/${ag!.id}` }
        : { texto: "Combinado! Como está em cima da hora, a nossa equipe vai te chamar aqui para remarcar. 🐾" };
    }
    msg.retorno = retorno;
  });
  return retorno!;
}

// ─── Equipe: registro do que foi enviado ───
function exigirRecepcaoOuAdmin() {
  const p = perfilAtual();
  if (!p || p.tipo !== "equipe") throw new SemPermissao("Só para a equipe.");
  if (p.papel === "profissional") throw new SemPermissao("Só a recepção e a administração.");
  return p;
}

export interface MensagemDetalhada extends Mensagem {
  tutorNome: string | null;
}

export async function listarMensagens(tipo?: TipoMensagem): Promise<MensagemDetalhada[]> {
  exigirRecepcaoOuAdmin();
  const d = ler();
  return d.mensagens
    .filter((m) => !tipo || m.tipo === tipo)
    .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
    .map((m) => ({ ...m, tutorNome: d.tutores.find((t) => t.id === m.tutorId)?.nome ?? null }));
}

export async function mensagensDoAgendamento(agendamentoId: string): Promise<Mensagem[]> {
  const p = perfilAtual();
  if (!p || p.tipo !== "equipe") throw new SemPermissao("Só para a equipe.");
  return ler().mensagens.filter((m) => m.agendamentoId === agendamentoId).sort((a, b) => a.criadaEm.localeCompare(b.criadaEm));
}

// ─── Admin: textos das mensagens ───
export async function lerModelos(): Promise<Record<TipoMensagem, string>> {
  exigirRecepcaoOuAdmin();
  return { ...MODELOS_PADRAO, ...ler().modelos };
}

export async function salvarModelos(modelos: Record<TipoMensagem, string>) {
  const p = exigirRecepcaoOuAdmin();
  if (p.papel !== "admin") throw new SemPermissao("Só a administração pode alterar os textos.");
  for (const [tipo, texto] of Object.entries(modelos) as [TipoMensagem, string][]) {
    if (!texto.trim()) throw new DadoInvalido(`O texto de "${nomeTipo[tipo]}" não pode ficar vazio.`);
    if (texto.length > 600) throw new DadoInvalido(`O texto de "${nomeTipo[tipo]}" pode ter até 600 caracteres.`);
    const desconhecidas = [...texto.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).filter((v) => !VARIAVEIS[tipo].includes(v));
    if (desconhecidas.length) throw new DadoInvalido(`"${nomeTipo[tipo]}" usa {${desconhecidas[0]}}, que não existe nesta mensagem. Disponíveis: ${VARIAVEIS[tipo].map((v) => `{${v}}`).join(", ")}.`);
    if (tipo === "codigo" && !texto.includes("{codigo}")) throw new DadoInvalido("A mensagem do código precisa ter {codigo}.");
  }
  gravar((d) => { d.modelos = { ...modelos }; });
}
