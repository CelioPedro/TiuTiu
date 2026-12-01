// Banco simulado da demonstração. Guarda tudo no próprio navegador (localStorage), então o que for
// cadastrado numa apresentação continua lá depois de recarregar. Mesmo formato das tabelas de
// supabase/migrations, para a troca pelo banco de verdade mexer só em src/lib/dados.ts.
import type { CategoriaServico, Especie, OrigemAgendamento, PapelEquipe, Pelagem, Porte, Sexo, StatusAgendamento } from "../tipos";

export interface MembroEquipe {
  id: string;
  nome: string;
  telefone: string;
  papel: PapelEquipe;
  especialidades: string[];   // texto livre: "veterinário", "tosador"…
  ativo: boolean;
}

export interface Tutor {
  id: string;
  nome: string | null;        // null até completar o cadastro no primeiro acesso
  telefone: string;
  email: string | null;
  lgpdAceiteEm: string | null;
  lgpdVersao: string | null;
  criadoEm: string;
}

export interface PetRegistro {
  id: string;
  tutorId: string;
  nome: string;
  especie: Especie;
  raca: string | null;
  porte: Porte | null;
  pelagem: Pelagem | null;
  nascimento: string | null;  // "AAAA-MM-DD"
  sexo: Sexo | null;
  castrado: boolean | null;
  observacoes: string | null;
  ativo: boolean;
}

export interface Clinica {
  nome: string;
  telefone: string;
  whatsapp: string;
  endereco: string;
}

/** Um dia da semana (0 = domingo … 6 = sábado). Fechado quando abre/fecha são null. */
export interface HorarioDia {
  dia: number;
  abre: string | null;        // "08:00"
  fecha: string | null;       // "20:00"
}

export interface Servico {
  id: string;
  nome: string;
  descricao: string;
  categoria: CategoriaServico;
  agendavelOnline: boolean;   // false: só pela recepção (ex.: cirurgia)
  escolheProfissional: boolean;
  ativo: boolean;
}

/** Duração e preço de um serviço para um porte/pelagem. null = vale para qualquer um. */
export interface VariacaoServico {
  id: string;
  servicoId: string;
  porte: Porte | null;
  pelagem: Pelagem | null;
  duracaoMin: number;
  precoCentavos: number;
}

export interface ProfissionalServico {
  membroId: string;
  servicoId: string;
}

/** Horários guardados como hora local da clínica: "2026-12-01T09:30". */
export interface Agendamento {
  id: string;
  petId: string;
  servicoId: string;
  profissionalId: string;
  inicio: string;
  fim: string;
  status: StatusAgendamento;
  origem: OrigemAgendamento;
  precoCentavos: number;      // preço combinado na hora de agendar (muda a tabela, não muda o que foi marcado)
  observacoes: string | null;
  encaixe: boolean;
  criadoEm: string;
}

export interface EventoAgendamento {
  id: string;
  agendamentoId: string;
  de: StatusAgendamento | null; // null = criado
  para: StatusAgendamento;
  porNome: string;
  em: string;
  detalhe: string | null;       // ex.: "remarcado de 10:00 para 11:00"
}

/** Folga, feriado, reunião. Sem profissional = a clínica toda. */
export interface Bloqueio {
  id: string;
  membroId: string | null;
  inicio: string;
  fim: string;
  motivo: string;
}

export interface Regras {
  intervaloMin: number;             // folga entre atendimentos do mesmo profissional
  antecedenciaMinHoras: number;     // agendamento pelo app (S3)
  limiteCancelamentoHoras: number;  // remarcar/cancelar pelo app (S3)
}

/** Mensagem de WhatsApp (simulada na demonstração; na fase do banco, enviada pela API da Meta). */
export type TipoMensagem = "codigo" | "confirmacao" | "lembrete" | "remarcado" | "pronto" | "cancelado";
export interface Mensagem {
  id: string;
  telefone: string;
  tutorId: string | null;
  agendamentoId: string | null;
  tipo: TipoMensagem;
  texto: string;
  botoes: string[];
  status: "entregue" | "lida" | "respondida";
  resposta: string | null;
  retorno: { texto: string; link?: string } | null;   // o que a clínica respondeu de volta
  criadaEm: string;       // ISO
  respondidaEm: string | null;
}

export interface Dados {
  versao: 4;
  clinica: Clinica;
  horarios: HorarioDia[];
  equipe: MembroEquipe[];
  tutores: Tutor[];
  pets: PetRegistro[];
  servicos: Servico[];
  variacoes: VariacaoServico[];
  profissionalServicos: ProfissionalServico[];
  regras: Regras;
  agendamentos: Agendamento[];
  eventos: EventoAgendamento[];
  bloqueios: Bloqueio[];
  mensagens: Mensagem[];
  modelos: Record<TipoMensagem, string>;
}

/** Textos padrão das mensagens. {variáveis} são trocadas na hora de enviar (ver src/lib/mensagens.ts). */
export const MODELOS_PADRAO: Record<TipoMensagem, string> = {
  codigo: "Seu código de acesso à {clinica} é {codigo}. Não compartilhe com ninguém.",
  confirmacao: "Oi, {tutor}! 🐾 {servico} de {pet} agendado para {data} às {hora}, na {clinica}. Precisa mudar? {link}",
  lembrete: "Oi, {tutor}! Passando para lembrar: {servico} de {pet} é {quando} às {hora}. Você confirma?",
  remarcado: "Oi, {tutor}! {servico} de {pet} agora é {data} às {hora}. Qualquer dúvida, é só responder aqui.",
  pronto: "{pet} está {pronto} para ir para casa! 🛁 Pode vir buscar na {clinica} quando quiser.",
  cancelado: "Oi, {tutor}. A {clinica} precisou cancelar {servico} de {pet} de {data} às {hora}. Desculpe! Escolha outro horário: {link}",
};

/** Código de acesso aceito na demonstração (no app de verdade ele chega pelo WhatsApp). */
export const CODIGO_DEMO = "123456";
/** Versão dos termos de uso e da política de privacidade aceitos no cadastro. */
export const VERSAO_TERMOS = "2026-12";

const CHAVE = "tiu26-demo";

function pet(id: string, tutorId: string, nome: string, especie: Especie, raca: string, porte: Porte | null, extra: Partial<PetRegistro> = {}): PetRegistro {
  return { id, tutorId, nome, especie, raca, porte, pelagem: null, nascimento: null, sexo: null, castrado: null, observacoes: null, ativo: true, ...extra };
}

const PORTES: Porte[] = ["mini", "pequeno", "medio", "grande", "gigante"];

/** Variações por porte × pelagem a partir de uma tabela [curta, longa] por porte: [min, R$]. */
function porPorteEPelagem(servicoId: string, tabela: Record<Porte, [[number, number], [number, number]]>): VariacaoServico[] {
  return PORTES.flatMap((porte) =>
    (["curta", "longa"] as const).map((pelagem, i) => ({
      id: `${servicoId}-${porte}-${pelagem}`, servicoId, porte, pelagem,
      duracaoMin: tabela[porte][i][0], precoCentavos: tabela[porte][i][1] * 100,
    })),
  );
}

function unica(servicoId: string, duracaoMin: number, reais: number): VariacaoServico {
  return { id: `${servicoId}-unica`, servicoId, porte: null, pelagem: null, duracaoMin, precoCentavos: reais * 100 };
}

/** Dados de exemplo: a mesma clínica e os mesmos tutores dos depoimentos da landing. */
export function dadosIniciais(): Dados {
  const criadoEm = "2026-11-01T12:00:00.000Z";
  const tutor = (id: string, nome: string, telefone: string): Tutor =>
    ({ id, nome, telefone, email: null, lgpdAceiteEm: criadoEm, lgpdVersao: VERSAO_TERMOS, criadoEm });
  return {
    versao: 4,
    clinica: { nome: "TIU 26", telefone: "+553432260026", whatsapp: "+5534999260026", endereco: "Rua dos Bichos, 26 — Centro" },
    horarios: [0, 1, 2, 3, 4, 5, 6].map((dia) => (dia === 0 ? { dia, abre: null, fecha: null } : { dia, abre: "08:00", fecha: "20:00" })),
    equipe: [
      { id: "eq-lucia", nome: "Lúcia Martins", telefone: "+5534900000001", papel: "admin", especialidades: ["veterinária"], ativo: true },
      { id: "eq-bia", nome: "Bia Souza", telefone: "+5534900000002", papel: "recepcao", especialidades: [], ativo: true },
      { id: "eq-rafael", nome: "Dr. Rafael Nunes", telefone: "+5534900000003", papel: "profissional", especialidades: ["veterinário"], ativo: true },
      { id: "eq-carlos", nome: "Carlos Lima", telefone: "+5534900000004", papel: "profissional", especialidades: ["tosador", "banhista"], ativo: true },
    ],
    tutores: [
      tutor("tu-mariana", "Mariana Lopes", "+5534999990001"),
      tutor("tu-antonio", "Antônio Costa", "+5534999990002"),
      tutor("tu-juliana", "Juliana Prado", "+5534999990003"),
      tutor("tu-paula", "Paula Almeida", "+5534999990004"),
      tutor("tu-ribeiro", "Família Ribeiro", "+5534999990005"),
    ],
    pets: [
      pet("pet-thor", "tu-mariana", "Thor", "cao", "Golden retriever", "grande", { pelagem: "longa", sexo: "macho", castrado: true, nascimento: "2021-03-14", observacoes: "Tem medo de secador." }),
      pet("pet-mel", "tu-antonio", "Mel", "cao", "Labrador", "grande", { pelagem: "curta", sexo: "femea", castrado: true, nascimento: "2019-08-02" }),
      pet("pet-pipoca", "tu-juliana", "Pipoca", "cao", "Chihuahua", "mini", { pelagem: "curta", sexo: "femea", nascimento: "2022-01-20" }),
      pet("pet-biscoito", "tu-juliana", "Biscoito", "gato", "SRD laranja", "pequeno", { pelagem: "curta", sexo: "macho", castrado: true }),
      pet("pet-luna", "tu-paula", "Luna", "gato", "Siamês", "pequeno", { pelagem: "curta", sexo: "femea", castrado: true }),
      pet("pet-nina", "tu-paula", "Nina", "gato", "SRD", "pequeno", { pelagem: "curta", sexo: "femea", castrado: true }),
      pet("pet-pantera", "tu-paula", "Pantera", "gato", "SRD preto", "pequeno", { pelagem: "curta", sexo: "macho", castrado: true }),
      pet("pet-pacoca", "tu-ribeiro", "Paçoca", "cao", "SRD caramelo", "medio", { pelagem: "curta", sexo: "macho", castrado: true, nascimento: "2020-05-10", observacoes: "Adotado adulto, fica nervoso no começo." }),
    ],
    servicos: [
      { id: "sv-consulta", nome: "Consulta veterinária", descricao: "Check-up ou aquele “ele está estranho hoje”.", categoria: "clinica", agendavelOnline: true, escolheProfissional: true, ativo: true },
      { id: "sv-vacina", nome: "Vacinação", descricao: "Vacinas do protocolo, com a carteirinha em dia.", categoria: "clinica", agendavelOnline: true, escolheProfissional: false, ativo: true },
      { id: "sv-castracao", nome: "Castração", descricao: "Agendada pela clínica depois da consulta e dos exames.", categoria: "clinica", agendavelOnline: false, escolheProfissional: true, ativo: true },
      { id: "sv-banho", nome: "Banho", descricao: "Banho, secagem, escovação, ouvidos e unhas.", categoria: "estetica", agendavelOnline: true, escolheProfissional: false, ativo: true },
      { id: "sv-banho-tosa", nome: "Banho e tosa", descricao: "Banho completo com tosa na máquina ou na tesoura.", categoria: "estetica", agendavelOnline: true, escolheProfissional: true, ativo: true },
      { id: "sv-tosa-higienica", nome: "Tosa higiênica", descricao: "Patinhas, barriga e região íntima.", categoria: "estetica", agendavelOnline: true, escolheProfissional: false, ativo: true },
      { id: "sv-creche", nome: "Creche (diária)", descricao: "Dia inteiro de brincadeira com supervisão.", categoria: "hotel", agendavelOnline: false, escolheProfissional: false, ativo: true },
    ],
    variacoes: [
      unica("sv-consulta", 40, 180),
      unica("sv-vacina", 20, 120),
      unica("sv-castracao", 120, 650),
      ...porPorteEPelagem("sv-banho", {
        mini: [[40, 55], [50, 65]], pequeno: [[45, 65], [60, 75]], medio: [[60, 80], [75, 95]],
        grande: [[75, 100], [90, 120]], gigante: [[90, 130], [120, 160]],
      }),
      ...porPorteEPelagem("sv-banho-tosa", {
        mini: [[60, 80], [75, 95]], pequeno: [[75, 95], [90, 110]], medio: [[90, 120], [105, 140]],
        grande: [[105, 150], [120, 180]], gigante: [[120, 190], [150, 230]],
      }),
      ...PORTES.map((porte, i) => ({ id: `sv-tosa-higienica-${porte}`, servicoId: "sv-tosa-higienica", porte, pelagem: null, duracaoMin: 30 + i * 5, precoCentavos: (40 + i * 10) * 100 })),
      unica("sv-creche", 600, 90),
    ],
    profissionalServicos: [
      ...["sv-consulta", "sv-vacina", "sv-castracao"].flatMap((servicoId) => [{ membroId: "eq-lucia", servicoId }, { membroId: "eq-rafael", servicoId }]),
      ...["sv-banho", "sv-banho-tosa", "sv-tosa-higienica"].map((servicoId) => ({ membroId: "eq-carlos", servicoId })),
    ],
    regras: { intervaloMin: 15, antecedenciaMinHoras: 2, limiteCancelamentoHoras: 12 },
    ...agendaDeExemplo(),
    mensagens: [],
    modelos: { ...MODELOS_PADRAO },
  };
}

/** "AAAA-MM-DD" de hoje + n dias, no horário local. */
export function diaRelativo(n: number, base = new Date()) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Agenda movimentada a partir do dia em que a demonstração é aberta (domingo pula para segunda). */
function agendaDeExemplo(): Pick<Dados, "agendamentos" | "eventos" | "bloqueios"> {
  const hoje = new Date();
  const desloc = hoje.getDay() === 0 ? 1 : 0;
  const dia = (n: number) => {
    let d = diaRelativo(n + desloc, hoje);
    if (new Date(d + "T12:00").getDay() === 0) d = diaRelativo(n + desloc + 1, hoje);   // nunca no domingo
    return d;
  };
  const somar = (hhmm: string, min: number) => {
    const t = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) + min;
    return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  };
  // [dia, hora, pet, serviço, variação, profissional, status, minutos, R$, origem]
  const lista: [number, string, string, string, string, string, StatusAgendamento, number, number, OrigemAgendamento][] = [
    [0, "08:00", "pet-thor", "sv-banho", "sv-banho-grande-longa", "eq-carlos", "finalizado", 90, 120, "app"],
    [0, "09:45", "pet-pacoca", "sv-banho-tosa", "sv-banho-tosa-medio-curta", "eq-carlos", "em_atendimento", 90, 120, "recepcao"],
    [0, "13:30", "pet-pipoca", "sv-tosa-higienica", "sv-tosa-higienica-mini", "eq-carlos", "confirmado", 30, 40, "app"],
    [0, "15:00", "pet-biscoito", "sv-banho", "sv-banho-pequeno-curta", "eq-carlos", "agendado", 45, 65, "app"],
    [0, "09:00", "pet-mel", "sv-consulta", "sv-consulta-unica", "eq-rafael", "chegou", 40, 180, "recepcao"],
    [0, "10:00", "pet-luna", "sv-vacina", "sv-vacina-unica", "eq-rafael", "confirmado", 20, 120, "app"],
    [0, "16:00", "pet-nina", "sv-consulta", "sv-consulta-unica", "eq-rafael", "agendado", 40, 180, "app"],
    [0, "11:00", "pet-pantera", "sv-vacina", "sv-vacina-unica", "eq-lucia", "agendado", 20, 120, "recepcao"],
    [1, "08:30", "pet-mel", "sv-banho", "sv-banho-grande-curta", "eq-carlos", "agendado", 75, 100, "app"],
    [1, "14:00", "pet-thor", "sv-consulta", "sv-consulta-unica", "eq-lucia", "agendado", 40, 180, "app"],
    [2, "10:00", "pet-pacoca", "sv-castracao", "sv-castracao-unica", "eq-rafael", "agendado", 120, 650, "recepcao"],
    [3, "09:00", "pet-pipoca", "sv-banho-tosa", "sv-banho-tosa-mini-curta", "eq-carlos", "agendado", 60, 80, "app"],
  ];
  const criadoEm = new Date(hoje.getTime() - 3 * 864e5).toISOString();
  const agendamentos: Agendamento[] = lista.map(([n, hora, petId, servicoId, , profissionalId, status, min, reais, origem], i) => ({
    id: `ag-${i + 1}`, petId, servicoId, profissionalId, status, origem, encaixe: false, observacoes: null, criadoEm,
    inicio: `${dia(n)}T${hora}`, fim: `${dia(n)}T${somar(hora, min)}`, precoCentavos: reais * 100,
  }));
  // histórico coerente com o status atual: criado + cada passo até ele
  const caminho: StatusAgendamento[] = ["agendado", "confirmado", "chegou", "em_atendimento", "pronto", "finalizado"];
  const eventos: EventoAgendamento[] = agendamentos.flatMap((a) => {
    const passos = caminho.slice(0, caminho.indexOf(a.status) + 1);
    return passos.map((para, i) => ({
      id: `ev-${a.id}-${i}`, agendamentoId: a.id, de: i ? passos[i - 1] : null, para, detalhe: null,
      em: i ? `${a.inicio}:00` : criadoEm,
      porNome: i === 0 ? (a.origem === "app" ? "Cliente, pelo app" : "Bia Souza") : ["em_atendimento", "pronto", "finalizado"].includes(para) ? (a.profissionalId === "eq-carlos" ? "Carlos Lima" : "Dr. Rafael Nunes") : "Bia Souza",
    }));
  });
  const bloqueios: Bloqueio[] = [
    { id: "bl-almoco-carlos", membroId: "eq-carlos", inicio: `${dia(0)}T12:00`, fim: `${dia(0)}T13:00`, motivo: "Almoço" },
    { id: "bl-congresso", membroId: "eq-rafael", inicio: `${dia(4)}T08:00`, fim: `${dia(4)}T20:00`, motivo: "Congresso" },
  ];
  return { agendamentos, eventos, bloqueios };
}

/** Onde guardar: localStorage no navegador; memória nos testes. */
export interface Armazenamento {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

function memoria(): Armazenamento {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

let armazenamento: Armazenamento = typeof localStorage !== "undefined" ? localStorage : memoria();
let cache: Dados | null = null;

/** Só para os testes: começa de um armazenamento vazio. */
export function usarArmazenamento(a: Armazenamento = memoria()) {
  armazenamento = a;
  cache = null;
}

export function ler(): Dados {
  if (cache) return cache;
  try {
    const bruto = armazenamento.getItem(CHAVE);
    const d = bruto ? (JSON.parse(bruto) as Dados) : null;
    // versão antiga da demonstração: volta aos dados de exemplo
    cache = d?.versao === 4 ? d : dadosIniciais();
  } catch {
    cache = dadosIniciais();
  }
  return cache;
}

/** Altera os dados e grava (só src/lib/dados.ts e src/lib/autenticacao.ts chamam isto). */
export function gravar(alterar: (d: Dados) => void) {
  const d = structuredClone(ler());
  alterar(d);
  cache = d;
  armazenamento.setItem(CHAVE, JSON.stringify(d));
}

/** Volta aos dados de exemplo (útil antes de uma apresentação). */
export function restaurar() {
  armazenamento.removeItem(CHAVE);
  armazenamento.removeItem("tiu26-demo-v1");
  cache = null;
}

// ─── Sessão da demonstração (quem está logado neste aparelho) ───
export interface SessaoGuardada {
  tipo: "tutor" | "equipe";
  id: string;
}
const CHAVE_SESSAO = "tiu26-demo-sessao";

export function lerSessao(): SessaoGuardada | null {
  try {
    return JSON.parse(armazenamento.getItem(CHAVE_SESSAO) ?? "null");
  } catch {
    return null;
  }
}

export function gravarSessao(s: SessaoGuardada | null) {
  if (s) armazenamento.setItem(CHAVE_SESSAO, JSON.stringify(s));
  else armazenamento.removeItem(CHAVE_SESSAO);
}

export function novoId(prefixo: string) {
  return `${prefixo}-${crypto.randomUUID().slice(0, 8)}`;
}
