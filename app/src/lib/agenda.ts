// Camada de dados da agenda (junto com dados.ts, é a única porta de acesso aos dados).
// Regras, conferidas aqui e provadas em agenda.test.ts (e no banco futuro, pela restrição de exclusão):
//  • o mesmo profissional nunca tem dois atendimentos ao mesmo tempo, nem sobre um bloqueio;
//  • dentro do horário de funcionamento e com o intervalo entre atendimentos (o encaixe dispensa os dois);
//  • duração e preço vêm da tabela do serviço para o porte/pelagem do pet; quem faz é quem está habilitado;
//  • status só anda pelos caminhos permitidos, e cada mudança fica no histórico;
//  • recepção e admin veem e mexem em tudo; o profissional vê a própria agenda e só avança o atendimento.
import { perfilAtual } from "./autenticacao";
import { variacaoPara, DadoInvalido, SemPermissao } from "./dados";
import {
  type Agendamento, type Bloqueio, type Dados, type EventoAgendamento, gravar, ler, type MembroEquipe, novoId,
} from "./demo/banco";
import { enfileirar } from "./mensagens";
import { agora, hoje, paraTexto, relogio } from "./relogio";
import type { Perfil, Sexo, StatusAgendamento } from "./tipos";

export type { Agendamento, Bloqueio, EventoAgendamento };

// ─── Relógio (src/lib/relogio.ts; trocável nos testes) ───
export { agora, definirRelogio, hoje, paraTexto } from "./relogio";

const dois = (n: number) => String(n).padStart(2, "0");
const minutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (min: number) => `${dois(Math.floor(min / 60))}:${dois(min % 60)}`;
/** "2026-12-01T09:30" + 45 min. */
export function somarMinutos(dataHora: string, min: number) {
  const [d, h] = dataHora.split("T");
  const [a, m, dd] = d.split("-").map(Number);
  return paraTexto(new Date(a, m - 1, dd, 0, minutos(h) + min));
}
export function diaDaSemana(data: string) {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(a, m - 1, d).getDay();
}

const ATIVOS: StatusAgendamento[] = ["agendado", "confirmado", "chegou", "em_atendimento", "pronto", "finalizado"];
const ocupa = (a: Agendamento) => ATIVOS.includes(a.status);

/** Para onde cada status pode ir. "Cancelado → agendado" é reabrir (se o horário ainda estiver livre). */
export const PROXIMOS: Record<StatusAgendamento, StatusAgendamento[]> = {
  agendado: ["confirmado", "chegou", "cancelado", "faltou"],
  confirmado: ["chegou", "cancelado", "faltou"],
  chegou: ["em_atendimento", "cancelado"],
  em_atendimento: ["pronto"],
  pronto: ["finalizado"],
  finalizado: [],
  cancelado: ["agendado"],
  faltou: [],
};
/** O que o profissional pode fazer no próprio atendimento. */
const DO_PROFISSIONAL: StatusAgendamento[] = ["em_atendimento", "pronto", "finalizado"];

// ─── Permissões ───
function exigirEquipe() {
  const p = perfilAtual();
  if (!p) throw new SemPermissao("É preciso entrar.");
  if (p.tipo !== "equipe") throw new SemPermissao("Só para a equipe.");
  return p;
}
function exigirRecepcaoOuAdmin() {
  const p = exigirEquipe();
  if (p.papel === "profissional") throw new SemPermissao("Só a recepção e a administração.");
  return p;
}
type MembroLogado = Extract<Perfil, { tipo: "equipe" }>;
const veTudo = (p: MembroLogado) => p.papel !== "profissional";

// ─── Validação de horário ───
interface Janela {
  profissionalId: string;
  petId?: string;
  inicio: string;
  fim: string;
  ignorarId?: string;
  encaixe?: boolean;
}

/** null se o horário serve; senão, o motivo (texto pronto para a tela). */
export function motivoIndisponivel(d: Dados, j: Janela): string | null {
  if (j.fim <= j.inicio) return "O horário de término precisa ser depois do início.";
  if (j.inicio.slice(0, 10) !== j.fim.slice(0, 10)) return "O atendimento precisa começar e terminar no mesmo dia.";
  const data = j.inicio.slice(0, 10);
  if (!j.encaixe) {
    const h = d.horarios.find((x) => x.dia === diaDaSemana(data));
    if (!h?.abre) return "A clínica está fechada neste dia.";
    if (j.inicio.slice(11) < h.abre || j.fim.slice(11) > h.fecha!) return `Fora do horário de funcionamento (${h.abre} às ${h.fecha}).`;
  }
  const bloqueio = d.bloqueios.find((b) => (b.membroId === null || b.membroId === j.profissionalId) && b.inicio < j.fim && j.inicio < b.fim);
  if (bloqueio) return `Horário bloqueado: ${bloqueio.motivo}.`;
  // o mesmo pet não pode estar em dois atendimentos ao mesmo tempo (ex.: banho e consulta)
  const doPet = j.petId && d.agendamentos.find((a) => a.id !== j.ignorarId && ocupa(a) && a.petId === j.petId && a.inicio < j.fim && j.inicio < a.fim);
  if (doPet) {
    const nomePet = d.pets.find((p) => p.id === j.petId)?.nome ?? "O pet";
    const servico = d.servicos.find((s) => s.id === doPet.servicoId)?.nome.toLowerCase() ?? "outro atendimento";
    return `${nomePet} já tem ${servico} das ${doPet.inicio.slice(11)} às ${doPet.fim.slice(11)}.`;
  }
  const folga = j.encaixe ? 0 : d.regras.intervaloMin;
  const choque = d.agendamentos.find(
    (a) => a.id !== j.ignorarId && ocupa(a) && a.profissionalId === j.profissionalId &&
      a.inicio < somarMinutos(j.fim, folga) && somarMinutos(j.inicio, -folga) < a.fim,
  );
  if (choque) {
    const nome = d.pets.find((p) => p.id === choque.petId)?.nome ?? "outro pet";
    return `O profissional já tem ${nome} das ${choque.inicio.slice(11)} às ${choque.fim.slice(11)}.`;
  }
  return null;
}

/** Profissionais que aparecem na agenda: ativos, que fazem algum serviço. O profissional vê só a si. */
export async function profissionaisDaAgenda(): Promise<MembroEquipe[]> {
  const p = exigirEquipe();
  const d = ler();
  return d.equipe
    .filter((m) => m.ativo && d.profissionalServicos.some((x) => x.membroId === m.id))
    .filter((m) => veTudo(p) || m.id === p.membroId)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Duração e preço do serviço para o pet (ou o motivo de não dar). */
function orcamento(d: Dados, petId: string, servicoId: string) {
  const pet = d.pets.find((x) => x.id === petId && x.ativo);
  if (!pet) throw new DadoInvalido("Pet não encontrado.");
  const servico = d.servicos.find((s) => s.id === servicoId && s.ativo);
  if (!servico) throw new DadoInvalido("Serviço não encontrado ou inativo.");
  const v = variacaoPara(d.variacoes.filter((x) => x.servicoId === servicoId), pet);
  if (!v) {
    throw new DadoInvalido(pet.porte ? `${servico.nome} não tem preço para porte ${pet.porte}${pet.pelagem ? ` e pelo ${pet.pelagem}` : ""}.` : `Informe o porte de ${pet.nome} para ver o preço de ${servico.nome}.`);
  }
  return { pet, servico, variacao: v };
}

export interface HorarioLivre {
  inicio: string;
  profissionalId: string;
}

/** A partir de quando o tutor pode marcar pelo app (agora + antecedência mínima). */
export function inicioMinimoApp(d: Dados = ler()) {
  return somarMinutos(agora(), d.regras.antecedenciaMinHoras * 60);
}

/** O tutor ainda pode remarcar/cancelar pelo app? (antes de o pet chegar e dentro do prazo) */
export function podeAlterarPeloApp(a: Pick<Agendamento, "status" | "inicio">, d: Dados = ler()) {
  return (a.status === "agendado" || a.status === "confirmado") && somarMinutos(agora(), d.regras.limiteCancelamentoHoras * 60) <= a.inicio;
}

/** Confere que o pet é do tutor logado e o serviço pode ser marcado pelo app. */
function exigirPetEServicoDoApp(d: Dados, tutorId: string, petId: string, servicoId: string) {
  if (!d.pets.some((x) => x.id === petId && x.ativo && x.tutorId === tutorId)) throw new SemPermissao("Pet não encontrado.");
  const s = d.servicos.find((x) => x.id === servicoId && x.ativo);
  if (!s) throw new DadoInvalido("Serviço não encontrado.");
  if (!s.agendavelOnline) throw new DadoInvalido(`${s.nome} é agendado direto com a clínica. Fale com a gente pelo WhatsApp.`);
  return s;
}

/**
 * Horários livres de um serviço para um pet num dia, de 15 em 15 minutos, por profissional habilitado
 * (ou só o escolhido). Equipe: a partir de agora. Tutor: só o próprio pet, serviços do app, a partir de
 * agora + antecedência mínima, e o profissional só conta se o serviço deixa escolher.
 */
export async function horariosLivres(e: { petId: string; servicoId: string; data: string; profissionalId?: string; ignorarId?: string }): Promise<HorarioLivre[]> {
  const p = perfilAtual();
  if (!p) throw new SemPermissao("É preciso entrar.");
  const d = ler();
  let profissionalId = e.profissionalId;
  let minimo = agora();
  if (p.tipo === "tutor") {
    const s = exigirPetEServicoDoApp(d, p.tutorId, e.petId, e.servicoId);
    if (!s.escolheProfissional) profissionalId = undefined;
    if (e.ignorarId && !d.agendamentos.some((a) => a.id === e.ignorarId && d.pets.find((x) => x.id === a.petId)?.tutorId === p.tutorId)) throw new SemPermissao("Agendamento não encontrado.");
    minimo = inicioMinimoApp(d);
  }
  const { variacao } = orcamento(d, e.petId, e.servicoId);
  const h = d.horarios.find((x) => x.dia === diaDaSemana(e.data));
  if (!h?.abre || e.data < hoje()) return [];
  const habilitados = d.profissionalServicos
    .filter((x) => x.servicoId === e.servicoId && (!profissionalId || x.membroId === profissionalId))
    .map((x) => x.membroId)
    .filter((id) => d.equipe.some((m) => m.id === id && m.ativo));
  const livres: HorarioLivre[] = [];
  for (let t = minutos(h.abre); t + variacao.duracaoMin <= minutos(h.fecha!); t += 15) {
    const inicio = `${e.data}T${hhmm(t)}`;
    if (inicio < minimo) continue;
    const fim = somarMinutos(inicio, variacao.duracaoMin);
    for (const prof of habilitados) {
      if (!motivoIndisponivel(d, { profissionalId: prof, petId: e.petId, inicio, fim, ignorarId: e.ignorarId })) livres.push({ inicio, profissionalId: prof });
    }
  }
  return livres;
}

function registrar(x: Dados, agendamentoId: string, de: StatusAgendamento | null, para: StatusAgendamento, porNome: string, detalhe: string | null = null) {
  x.eventos.push({ id: novoId("ev"), agendamentoId, de, para, porNome, em: new Date(relogio()).toISOString(), detalhe });
}

/** Recepção/admin marcam um atendimento (telefone ou balcão). Sem profissional: o primeiro livre. */
export async function criarAgendamento(e: {
  petId: string; servicoId: string; inicio: string; profissionalId?: string; observacoes?: string | null; encaixe?: boolean;
}): Promise<Agendamento> {
  const p = exigirRecepcaoOuAdmin();
  const d = ler();
  const { variacao } = orcamento(d, e.petId, e.servicoId);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e.inicio)) throw new DadoInvalido("Escolha dia e horário.");
  if (e.inicio.slice(0, 10) < hoje()) throw new DadoInvalido("Não dá para agendar num dia que já passou.");
  const fim = somarMinutos(e.inicio, variacao.duracaoMin);
  const habilitados = d.profissionalServicos.filter((x) => x.servicoId === e.servicoId).map((x) => x.membroId)
    .filter((id) => d.equipe.some((m) => m.id === id && m.ativo));
  if (e.profissionalId && !habilitados.includes(e.profissionalId)) throw new DadoInvalido("Este profissional não faz este serviço.");
  const candidatos = e.profissionalId ? [e.profissionalId] : habilitados;
  if (!candidatos.length) throw new DadoInvalido("Ninguém da equipe está habilitado para este serviço.");
  let motivo: string | null = null;
  const profissionalId = candidatos.find((id) => !(motivo = motivoIndisponivel(d, { profissionalId: id, petId: e.petId, inicio: e.inicio, fim, encaixe: e.encaixe })));
  if (!profissionalId) throw new DadoInvalido(motivo ?? "Horário indisponível.");

  const novo: Agendamento = {
    id: novoId("ag"), petId: e.petId, servicoId: e.servicoId, profissionalId, inicio: e.inicio, fim,
    status: "agendado", origem: "recepcao", precoCentavos: variacao.precoCentavos,
    observacoes: e.observacoes?.trim() || null, encaixe: Boolean(e.encaixe), criadoEm: new Date(relogio()).toISOString(),
  };
  gravar((x) => {
    x.agendamentos.push(novo);
    registrar(x, novo.id, null, "agendado", p.nome, e.encaixe ? "encaixe" : null);
    enfileirar(x, "confirmacao", novo);
  });
  return novo;
}

export async function mudarStatus(id: string, para: StatusAgendamento): Promise<void> {
  const p = exigirEquipe();
  const d = ler();
  const a = d.agendamentos.find((x) => x.id === id);
  if (!a || (!veTudo(p) && a.profissionalId !== p.membroId)) throw new SemPermissao("Atendimento não encontrado.");
  if (!PROXIMOS[a.status].includes(para)) throw new DadoInvalido(`Não dá para passar de "${a.status}" para "${para}".`);
  if (!veTudo(p) && !DO_PROFISSIONAL.includes(para)) throw new SemPermissao("Confirmar, cancelar e marcar falta ficam com a recepção.");
  if (a.status === "cancelado") {
    const motivo = motivoIndisponivel(d, { ...a, ignorarId: a.id, encaixe: true });
    if (motivo) throw new DadoInvalido(`Não dá para reabrir: ${motivo}`);
  }
  gravar((x) => {
    const ag = x.agendamentos.find((y) => y.id === id)!;
    ag.status = para;
    registrar(x, id, a.status, para, p.nome);
    // avisos ao tutor: pronto para buscar, cancelado pela clínica, reaberto
    if (para === "pronto") enfileirar(x, "pronto", ag);
    if (para === "cancelado") enfileirar(x, "cancelado", ag);
    if (a.status === "cancelado" && para === "agendado") enfileirar(x, "confirmacao", ag);
  });
}

/** Muda dia/horário e/ou profissional. Só antes de o pet chegar. */
export async function remarcar(id: string, e: { inicio: string; profissionalId?: string; encaixe?: boolean }): Promise<void> {
  const p = exigirRecepcaoOuAdmin();
  const d = ler();
  const a = d.agendamentos.find((x) => x.id === id);
  if (!a) throw new DadoInvalido("Atendimento não encontrado.");
  if (a.status !== "agendado" && a.status !== "confirmado") throw new DadoInvalido("Só dá para remarcar antes de o pet chegar.");
  if (e.inicio.slice(0, 10) < hoje()) throw new DadoInvalido("Não dá para remarcar para um dia que já passou.");
  const profissionalId = e.profissionalId ?? a.profissionalId;
  if (!d.profissionalServicos.some((x) => x.servicoId === a.servicoId && x.membroId === profissionalId)) throw new DadoInvalido("Este profissional não faz este serviço.");
  const duracao = minutos(a.fim.slice(11)) - minutos(a.inicio.slice(11));
  const fim = somarMinutos(e.inicio, duracao);
  const motivo = motivoIndisponivel(d, { profissionalId, petId: a.petId, inicio: e.inicio, fim, ignorarId: id, encaixe: e.encaixe });
  if (motivo) throw new DadoInvalido(motivo);
  const fmt = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)} ${s.slice(11)}`;
  gravar((x) => {
    const ag = Object.assign(x.agendamentos.find((y) => y.id === id)!, { inicio: e.inicio, fim, profissionalId, encaixe: Boolean(e.encaixe) });
    registrar(x, id, a.status, a.status, p.nome, `remarcado de ${fmt(a.inicio)} para ${fmt(e.inicio)}`);
    if (e.inicio !== a.inicio) enfileirar(x, "remarcado", ag);
  });
}

// ─── Leitura ───
export interface ItemAgenda extends Agendamento {
  pet: { nome: string; especie: string; porte: string | null; sexo: Sexo | null; observacoes: string | null };
  tutor: { id: string; nome: string | null; telefone: string };
  servico: { nome: string; categoria: string };
  profissional: { nome: string };
}

function enriquecer(d: Dados, a: Agendamento): ItemAgenda {
  const pet = d.pets.find((x) => x.id === a.petId)!;
  const tutor = d.tutores.find((t) => t.id === pet?.tutorId);
  const servico = d.servicos.find((s) => s.id === a.servicoId)!;
  return {
    ...a,
    pet: { nome: pet?.nome ?? "Pet removido", especie: pet?.especie ?? "outro", porte: pet?.porte ?? null, sexo: pet?.sexo ?? null, observacoes: pet?.observacoes ?? null },
    tutor: { id: tutor?.id ?? "", nome: tutor?.nome ?? null, telefone: tutor?.telefone ?? "" },
    servico: { nome: servico?.nome ?? "Serviço removido", categoria: servico?.categoria ?? "" },
    profissional: { nome: d.equipe.find((m) => m.id === a.profissionalId)?.nome ?? "—" },
  };
}

/** Atendimentos entre duas datas (inclusive). O profissional recebe só os dele. */
export async function listarAgenda(de: string, ate: string): Promise<ItemAgenda[]> {
  const p = exigirEquipe();
  const d = ler();
  return d.agendamentos
    .filter((a) => a.inicio.slice(0, 10) >= de && a.inicio.slice(0, 10) <= ate && (veTudo(p) || a.profissionalId === p.membroId))
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .map((a) => enriquecer(d, a));
}

export async function obterAgendamento(id: string): Promise<(ItemAgenda & { eventos: EventoAgendamento[] }) | null> {
  const p = exigirEquipe();
  const d = ler();
  const a = d.agendamentos.find((x) => x.id === id);
  if (!a || (!veTudo(p) && a.profissionalId !== p.membroId)) return null;
  return { ...enriquecer(d, a), eventos: d.eventos.filter((e) => e.agendamentoId === id).sort((x, y) => x.em.localeCompare(y.em)) };
}

/** Bloqueios entre duas datas. O profissional vê os dele e os da clínica toda. */
export async function listarBloqueios(de: string, ate: string): Promise<Bloqueio[]> {
  const p = exigirEquipe();
  return ler().bloqueios.filter(
    (b) => b.inicio.slice(0, 10) <= ate && b.fim.slice(0, 10) >= de && (veTudo(p) || b.membroId === null || b.membroId === p.membroId),
  );
}

/** Cria um bloqueio. Devolve quantos atendimentos já marcados caem nele (para avisar a recepção). */
export async function criarBloqueio(e: Omit<Bloqueio, "id">): Promise<{ bloqueio: Bloqueio; conflitos: number }> {
  exigirRecepcaoOuAdmin();
  const motivo = e.motivo.trim();
  if (!motivo) throw new DadoInvalido("Diga o motivo (folga, feriado, reunião…).");
  if (!(e.fim > e.inicio)) throw new DadoInvalido("O fim do bloqueio precisa ser depois do início.");
  const d = ler();
  if (e.membroId && !d.equipe.some((m) => m.id === e.membroId)) throw new DadoInvalido("Profissional não encontrado.");
  const bloqueio: Bloqueio = { ...e, motivo, id: novoId("bl") };
  const conflitos = d.agendamentos.filter((a) => ocupa(a) && a.status !== "finalizado" && (e.membroId === null || a.profissionalId === e.membroId) && a.inicio < e.fim && e.inicio < a.fim).length;
  gravar((x) => void x.bloqueios.push(bloqueio));
  return { bloqueio, conflitos };
}

export async function removerBloqueio(id: string) {
  exigirRecepcaoOuAdmin();
  gravar((x) => { x.bloqueios = x.bloqueios.filter((b) => b.id !== id); });
}

/** Números do dia para a recepção/admin. */
export async function resumoDoDia(data: string) {
  exigirRecepcaoOuAdmin();
  const doDia = ler().agendamentos.filter((a) => a.inicio.slice(0, 10) === data);
  const conta = (s: StatusAgendamento[]) => doDia.filter((a) => s.includes(a.status)).length;
  return {
    total: conta(ATIVOS),
    aguardando: conta(["agendado", "confirmado"]),
    naClinica: conta(["chegou", "em_atendimento", "pronto"]),
    finalizados: conta(["finalizado"]),
    faltas: conta(["faltou"]),
    cancelados: conta(["cancelado"]),
    previstoCentavos: doDia.filter(ocupa).reduce((s, a) => s + a.precoCentavos, 0),
  };
}

// ═══ App do tutor (S3) ═══════════════════════════════════════════════════
function exigirTutor() {
  const p = perfilAtual();
  if (!p) throw new SemPermissao("É preciso entrar.");
  if (p.tipo !== "tutor") throw new SemPermissao("Só para tutores.");
  return p;
}

const fmtPrazo = (h: number) => `${h} ${h === 1 ? "hora" : "horas"}`;

/** O tutor marca pelo app: só os próprios pets, serviços do app, com antecedência e sem encaixe. */
export async function agendarPeloApp(e: { petId: string; servicoId: string; inicio: string; profissionalId?: string; observacoes?: string | null }): Promise<Agendamento> {
  const p = exigirTutor();
  const d = ler();
  const s = exigirPetEServicoDoApp(d, p.tutorId, e.petId, e.servicoId);
  const { variacao } = orcamento(d, e.petId, e.servicoId);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e.inicio)) throw new DadoInvalido("Escolha dia e horário.");
  if (e.inicio < inicioMinimoApp(d)) throw new DadoInvalido(`Pelo app, é preciso agendar com pelo menos ${fmtPrazo(d.regras.antecedenciaMinHoras)} de antecedência. Para hoje, fale com a clínica.`);
  const fim = somarMinutos(e.inicio, variacao.duracaoMin);
  const habilitados = d.profissionalServicos.filter((x) => x.servicoId === e.servicoId).map((x) => x.membroId)
    .filter((id) => d.equipe.some((m) => m.id === id && m.ativo));
  const escolhido = s.escolheProfissional ? e.profissionalId : undefined;
  if (escolhido && !habilitados.includes(escolhido)) throw new DadoInvalido("Este profissional não faz este serviço.");
  let motivo: string | null = null;
  const profissionalId = (escolhido ? [escolhido] : habilitados).find((id) => !(motivo = motivoIndisponivel(d, { profissionalId: id, petId: e.petId, inicio: e.inicio, fim })));
  if (!profissionalId) throw new DadoInvalido(motivo ? `Esse horário acabou de ser ocupado. ${motivo}` : "Horário indisponível.");
  const novo: Agendamento = {
    id: novoId("ag"), petId: e.petId, servicoId: e.servicoId, profissionalId, inicio: e.inicio, fim,
    status: "agendado", origem: "app", precoCentavos: variacao.precoCentavos,
    observacoes: e.observacoes?.trim().slice(0, 300) || null, encaixe: false, criadoEm: new Date(relogio()).toISOString(),
  };
  gravar((x) => {
    x.agendamentos.push(novo);
    registrar(x, novo.id, null, "agendado", `${p.nome ?? "Cliente"} (pelo app)`);
    enfileirar(x, "confirmacao", novo);
  });
  return novo;
}

export interface MeuAgendamento extends ItemAgenda {
  podeAlterar: boolean;
}

function doTutor(d: Dados, tutorId: string, id: string) {
  const a = d.agendamentos.find((x) => x.id === id);
  if (!a || d.pets.find((x) => x.id === a.petId)?.tutorId !== tutorId) throw new SemPermissao("Agendamento não encontrado.");
  return a;
}

/** Agendamentos dos pets do tutor: próximos (do mais perto ao mais longe) e anteriores (do mais recente). */
export async function meusAgendamentos(): Promise<{ proximos: MeuAgendamento[]; anteriores: MeuAgendamento[] }> {
  const p = exigirTutor();
  const d = ler();
  const meusPets = new Set(d.pets.filter((x) => x.tutorId === p.tutorId).map((x) => x.id));
  const todos = d.agendamentos.filter((a) => meusPets.has(a.petId)).map((a) => ({ ...enriquecer(d, a), podeAlterar: podeAlterarPeloApp(a, d) }));
  const agoraTxt = agora();
  // próximo = ainda não terminou, ou é de hoje e está em andamento na clínica
  const proximo = (a: Agendamento) =>
    (["agendado", "confirmado"].includes(a.status) && a.fim >= agoraTxt) ||
    (["chegou", "em_atendimento", "pronto"].includes(a.status) && (a.fim >= agoraTxt || a.inicio.slice(0, 10) === hoje()));
  return {
    proximos: todos.filter(proximo).sort((a, b) => a.inicio.localeCompare(b.inicio)),
    anteriores: todos.filter((a) => !proximo(a)).sort((a, b) => b.inicio.localeCompare(a.inicio)),
  };
}

export async function obterMeuAgendamento(id: string): Promise<MeuAgendamento | null> {
  const p = exigirTutor();
  const d = ler();
  try {
    const a = doTutor(d, p.tutorId, id);
    return { ...enriquecer(d, a), podeAlterar: podeAlterarPeloApp(a, d) };
  } catch {
    return null;
  }
}

function exigirPrazo(d: Dados, a: Agendamento, acao: string) {
  if (a.status !== "agendado" && a.status !== "confirmado") throw new DadoInvalido(`Este atendimento não pode mais ser ${acao}.`);
  if (!podeAlterarPeloApp(a, d)) throw new DadoInvalido(`Faltam menos de ${fmtPrazo(d.regras.limiteCancelamentoHoras)}: para ${acao === "cancelado" ? "cancelar" : "remarcar"}, fale com a clínica pelo WhatsApp.`);
}

export async function cancelarPeloApp(id: string): Promise<void> {
  const p = exigirTutor();
  const d = ler();
  const a = doTutor(d, p.tutorId, id);
  exigirPrazo(d, a, "cancelado");
  gravar((x) => {
    x.agendamentos.find((y) => y.id === id)!.status = "cancelado";
    registrar(x, id, a.status, "cancelado", `${p.nome ?? "Cliente"} (pelo app)`);
  });
}

export async function remarcarPeloApp(id: string, e: { inicio: string; profissionalId?: string }): Promise<void> {
  const p = exigirTutor();
  const d = ler();
  const a = doTutor(d, p.tutorId, id);
  exigirPrazo(d, a, "remarcado");
  const s = exigirPetEServicoDoApp(d, p.tutorId, a.petId, a.servicoId);
  if (e.inicio < inicioMinimoApp(d)) throw new DadoInvalido(`Pelo app, o novo horário precisa ser com pelo menos ${fmtPrazo(d.regras.antecedenciaMinHoras)} de antecedência.`);
  const duracao = minutos(a.fim.slice(11)) - minutos(a.inicio.slice(11));
  const fim = somarMinutos(e.inicio, duracao);
  const habilitados = d.profissionalServicos.filter((x) => x.servicoId === a.servicoId).map((x) => x.membroId).filter((m) => d.equipe.some((y) => y.id === m && y.ativo));
  const escolhido = s.escolheProfissional && e.profissionalId ? e.profissionalId : undefined;
  if (escolhido && !habilitados.includes(escolhido)) throw new DadoInvalido("Este profissional não faz este serviço.");
  // prefere manter o mesmo profissional, se ele estiver livre
  const ordem = escolhido ? [escolhido] : [a.profissionalId, ...habilitados.filter((m) => m !== a.profissionalId)].filter((m) => habilitados.includes(m));
  let motivo: string | null = null;
  const profissionalId = ordem.find((m) => !(motivo = motivoIndisponivel(d, { profissionalId: m, petId: a.petId, inicio: e.inicio, fim, ignorarId: id })));
  if (!profissionalId) throw new DadoInvalido(motivo ?? "Horário indisponível.");
  const fmt = (x: string) => `${x.slice(8, 10)}/${x.slice(5, 7)} ${x.slice(11)}`;
  gravar((x) => {
    const ag = Object.assign(x.agendamentos.find((y) => y.id === id)!, { inicio: e.inicio, fim, profissionalId, status: "agendado" as const });
    registrar(x, id, a.status, "agendado", `${p.nome ?? "Cliente"} (pelo app)`, `remarcado de ${fmt(a.inicio)} para ${fmt(e.inicio)}`);
    enfileirar(x, "remarcado", ag);
  });
}

// ═══ Regras da agenda (todos leem; admin altera) ═════════════════════════
export async function lerRegras() {
  return ler().regras;
}

export async function salvarRegras(r: { intervaloMin: number; antecedenciaMinHoras: number; limiteCancelamentoHoras: number }) {
  const p = exigirEquipe();
  if (p.papel !== "admin") throw new SemPermissao("Só a administração pode alterar isto.");
  const inteiro = (v: number, min: number, max: number, nome: string) => {
    if (!Number.isInteger(v) || v < min || v > max) throw new DadoInvalido(`${nome} vai de ${min} a ${max}.`);
    return v;
  };
  const regras = {
    intervaloMin: inteiro(r.intervaloMin, 0, 60, "O intervalo entre atendimentos (min)"),
    antecedenciaMinHoras: inteiro(r.antecedenciaMinHoras, 0, 72, "A antecedência mínima (horas)"),
    limiteCancelamentoHoras: inteiro(r.limiteCancelamentoHoras, 0, 72, "O prazo para remarcar/cancelar (horas)"),
  };
  gravar((x) => { x.regras = regras; });
}

/** Quem faz um serviço (só nome), para o tutor escolher quando o serviço permite. */
export async function profissionaisDoServico(servicoId: string): Promise<{ id: string; nome: string }[]> {
  if (!perfilAtual()) throw new SemPermissao("É preciso entrar.");
  const d = ler();
  return d.profissionalServicos
    .filter((x) => x.servicoId === servicoId)
    .map((x) => d.equipe.find((m) => m.id === x.membroId && m.ativo))
    .filter((m): m is MembroEquipe => Boolean(m))
    .map((m) => ({ id: m.id, nome: m.nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
