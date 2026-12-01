// Camada de dados: o resto do app só fala com estas funções.
// Hoje lê e grava no banco simulado (src/lib/demo/banco.ts). Quando o projeto for para o banco de
// verdade, só este arquivo muda — as telas continuam iguais.
//
// As regras de acesso são as mesmas do RLS de supabase/migrations: o tutor só enxerga e altera o que é
// dele; a equipe enxerga e cadastra clientes e pets; configurações (clínica, horários, serviços, equipe)
// são só do admin. Aqui elas são conferidas em código, e os testes (dados.test.ts) provam cada uma.
import { perfilAtual, sair } from "./autenticacao";
import {
  type Clinica, type Dados, gravar, type HorarioDia, ler, type MembroEquipe, novoId,
  type PetRegistro, type Servico, type Tutor, type VariacaoServico, VERSAO_TERMOS,
} from "./demo/banco";
import { normalizarTelefone } from "./telefone";
import type { Perfil, Pet, PetEntrada } from "./tipos";

export type { Clinica, HorarioDia, MembroEquipe, Servico, Tutor, VariacaoServico };

export class SemPermissao extends Error {}
/** Erro de validação, com a mensagem pronta para mostrar na tela. */
export class DadoInvalido extends Error {}

// ─── Quem pode o quê ───
function exigirPerfil(): Perfil {
  const p = perfilAtual();
  if (!p) throw new SemPermissao("É preciso entrar.");
  return p;
}
function exigirTutor() {
  const p = exigirPerfil();
  if (p.tipo !== "tutor") throw new SemPermissao("Só para tutores.");
  return p;
}
function exigirEquipe() {
  const p = exigirPerfil();
  if (p.tipo !== "equipe") throw new SemPermissao("Só para a equipe.");
  return p;
}
function exigirAdmin() {
  const p = exigirEquipe();
  if (p.papel !== "admin") throw new SemPermissao("Só a administração pode alterar isto.");
  return p;
}

// ─── Validações ───
const texto = (v: string | null | undefined) => (v ?? "").trim() || null;

function exigirTexto(v: string | null | undefined, campo: string, max = 80) {
  const t = texto(v);
  if (!t) throw new DadoInvalido(`Preencha ${campo}.`);
  if (t.length > max) throw new DadoInvalido(`${campo[0].toUpperCase() + campo.slice(1)} pode ter até ${max} caracteres.`);
  return t;
}

function exigirTelefone(v: string) {
  const t = normalizarTelefone(v);
  if (!t) throw new DadoInvalido("Confira o telefone: DDD + número, por exemplo (34) 99999-8888.");
  return t;
}

function validarEmail(v: string | null | undefined) {
  const e = texto(v);
  if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new DadoInvalido("Confira o e-mail.");
  return e?.toLowerCase() ?? null;
}

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function validarPet(e: PetEntrada): Omit<PetRegistro, "id" | "tutorId" | "ativo"> {
  const nascimento = texto(e.nascimento);
  if (nascimento && (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento) || nascimento > hojeISO())) {
    throw new DadoInvalido("A data de nascimento não pode ser no futuro.");
  }
  const comPorte = e.especie === "cao" || e.especie === "gato";
  return {
    nome: exigirTexto(e.nome, "o nome do pet", 40),
    especie: e.especie,
    raca: texto(e.raca),
    porte: comPorte ? e.porte : null,
    pelagem: comPorte ? e.pelagem : null,
    nascimento,
    sexo: e.sexo,
    castrado: e.castrado,
    observacoes: texto(e.observacoes)?.slice(0, 500) ?? null,
  };
}

const paraPet = ({ ativo: _a, ...p }: PetRegistro): Pet => p;
const porNome = (a: { nome: string | null }, b: { nome: string | null }) => (a.nome ?? "").localeCompare(b.nome ?? "", "pt-BR");

// ═══ Tutor ═══════════════════════════════════════════════════════════════

export async function meuCadastro(): Promise<Tutor> {
  const p = exigirTutor();
  return ler().tutores.find((t) => t.id === p.tutorId)!;
}

/** Primeiro acesso e edição do perfil. O telefone não muda por aqui (é o login). */
export async function salvarMeuCadastro(e: { nome: string; email: string | null; aceitaTermos?: boolean }) {
  const p = exigirTutor();
  const nome = exigirTexto(e.nome, "o seu nome");
  const email = validarEmail(e.email);
  const atual = ler().tutores.find((t) => t.id === p.tutorId)!;
  if (!atual.lgpdAceiteEm && !e.aceitaTermos) throw new DadoInvalido("Para continuar, aceite os termos de uso e a política de privacidade.");
  gravar((d) => {
    const t = d.tutores.find((x) => x.id === p.tutorId)!;
    t.nome = nome;
    t.email = email;
    if (!t.lgpdAceiteEm) {
      t.lgpdAceiteEm = new Date().toISOString();
      t.lgpdVersao = VERSAO_TERMOS;
    }
  });
}

/** LGPD: tudo o que a clínica guarda sobre o tutor, para baixar. */
export async function exportarMeusDados() {
  const p = exigirTutor();
  const d = ler();
  return {
    geradoEm: new Date().toISOString(),
    cadastro: d.tutores.find((t) => t.id === p.tutorId),
    pets: d.pets.filter((x) => x.tutorId === p.tutorId),
  };
}

/** LGPD: apaga o cadastro e os pets do tutor e encerra a sessão. */
export async function excluirMinhaConta() {
  const p = exigirTutor();
  gravar((d) => {
    d.pets = d.pets.filter((x) => x.tutorId !== p.tutorId);
    d.tutores = d.tutores.filter((t) => t.id !== p.tutorId);
  });
  sair();
}

// ═══ Pets (tutor: os próprios; equipe: de qualquer cliente) ══════════════

/** Tutor: os próprios pets. Equipe: todos (ou só os de um cliente). Só ativos, em ordem de nome. */
export async function listarPets(tutorId?: string): Promise<Pet[]> {
  const p = exigirPerfil();
  const dono = p.tipo === "tutor" ? p.tutorId : tutorId;
  return ler().pets.filter((x) => x.ativo && (!dono || x.tutorId === dono)).sort(porNome).map(paraPet);
}

export async function obterPet(id: string): Promise<Pet | null> {
  const p = exigirPerfil();
  const pet = ler().pets.find((x) => x.id === id && x.ativo);
  if (!pet || (p.tipo === "tutor" && pet.tutorId !== p.tutorId)) return null;
  return paraPet(pet);
}

/**
 * Cria (sem id) ou edita (com id) um pet. O tutor só cria para si e só edita os próprios;
 * a equipe informa de qual cliente é. O dono do pet não muda na edição.
 */
export async function salvarPet(e: PetEntrada, tutorId?: string): Promise<Pet> {
  const p = exigirPerfil();
  const campos = validarPet(e);
  const d = ler();
  if (e.id) {
    const atual = d.pets.find((x) => x.id === e.id && x.ativo);
    if (!atual || (p.tipo === "tutor" && atual.tutorId !== p.tutorId)) throw new SemPermissao("Pet não encontrado.");
    gravar((x) => Object.assign(x.pets.find((y) => y.id === e.id)!, campos));
    return paraPet({ ...atual, ...campos });
  }
  const dono = p.tipo === "tutor" ? p.tutorId : tutorId;
  if (!dono || !d.tutores.some((t) => t.id === dono)) throw new DadoInvalido("Escolha o cliente dono do pet.");
  const novo: PetRegistro = { id: novoId("pet"), tutorId: dono, ativo: true, ...campos };
  gravar((x) => void x.pets.push(novo));
  return paraPet(novo);
}

/** Remove o pet das listas (fica guardado, como no banco: o histórico de atendimentos aponta para ele). */
export async function desativarPet(id: string) {
  const p = exigirPerfil();
  const pet = ler().pets.find((x) => x.id === id && x.ativo);
  if (!pet || (p.tipo === "tutor" && pet.tutorId !== p.tutorId)) throw new SemPermissao("Pet não encontrado.");
  gravar((d) => { d.pets.find((x) => x.id === id)!.ativo = false; });
}

// ═══ Clientes (equipe) ═══════════════════════════════════════════════════

export interface ClienteResumo extends Tutor {
  pets: string[];
}

/** Busca por nome, telefone (com ou sem máscara) ou nome do pet. */
export async function listarClientes(busca = ""): Promise<ClienteResumo[]> {
  exigirEquipe();
  const d = ler();
  const q = busca.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu, "");
  const digitos = busca.replace(/\D/g, "");
  const sem = (s: string) => s.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu, "");
  return d.tutores
    .map((t) => ({ ...t, pets: d.pets.filter((x) => x.ativo && x.tutorId === t.id).map((x) => x.nome).sort() }))
    .filter((t) => !q || sem(t.nome ?? "").includes(q) || t.pets.some((n) => sem(n).includes(q)) || (digitos.length >= 3 && t.telefone.includes(digitos)))
    .sort(porNome);
}

export async function obterCliente(id: string): Promise<Tutor | null> {
  exigirEquipe();
  return ler().tutores.find((t) => t.id === id) ?? null;
}

/** Cadastro pela recepção (quem liga ou chega no balcão). O aceite dos termos fica para o primeiro acesso no app. */
export async function salvarCliente(e: { id?: string; nome: string; telefone: string; email: string | null }): Promise<Tutor> {
  exigirEquipe();
  const nome = exigirTexto(e.nome, "o nome do cliente");
  const telefone = exigirTelefone(e.telefone);
  const email = validarEmail(e.email);
  const d = ler();
  const dono = d.tutores.find((t) => t.telefone === telefone && t.id !== e.id);
  if (dono) throw new DadoInvalido(`Este telefone já é de ${dono.nome ?? "outro cliente"}.`);
  if (e.id) {
    if (!d.tutores.some((t) => t.id === e.id)) throw new DadoInvalido("Cliente não encontrado.");
    gravar((x) => Object.assign(x.tutores.find((t) => t.id === e.id)!, { nome, telefone, email }));
    return ler().tutores.find((t) => t.id === e.id)!;
  }
  const novo: Tutor = { id: novoId("tu"), nome, telefone, email, lgpdAceiteEm: null, lgpdVersao: null, criadoEm: new Date().toISOString() };
  gravar((x) => void x.tutores.push(novo));
  return novo;
}

/** Contadores do painel (só equipe). */
export async function contarCadastros(): Promise<{ tutores: number; pets: number }> {
  exigirEquipe();
  const d = ler();
  return { tutores: d.tutores.length, pets: d.pets.filter((x) => x.ativo).length };
}

// ═══ Clínica e horários (todos leem; admin altera) ═══════════════════════

export async function dadosClinica(): Promise<Clinica> {
  return ler().clinica;
}

export async function salvarClinica(e: Clinica) {
  exigirAdmin();
  const c: Clinica = {
    nome: exigirTexto(e.nome, "o nome da clínica", 60),
    telefone: exigirTelefone(e.telefone),
    whatsapp: exigirTelefone(e.whatsapp),
    endereco: exigirTexto(e.endereco, "o endereço", 120),
  };
  gravar((d) => { d.clinica = c; });
}

export async function listarHorarios(): Promise<HorarioDia[]> {
  return ler().horarios;
}

export async function salvarHorarios(horarios: HorarioDia[]) {
  exigirAdmin();
  if (horarios.length !== 7) throw new DadoInvalido("Informe os 7 dias da semana.");
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const h of horarios) {
    if ((h.abre === null) !== (h.fecha === null)) throw new DadoInvalido("Informe abertura e fechamento, ou marque o dia como fechado.");
    if (h.abre && (!hora.test(h.abre) || !hora.test(h.fecha!) || h.abre >= h.fecha!)) {
      throw new DadoInvalido("O horário de fechamento precisa ser depois da abertura.");
    }
  }
  if (horarios.every((h) => !h.abre)) throw new DadoInvalido("A clínica precisa abrir em pelo menos um dia.");
  gravar((d) => { d.horarios = [...horarios].sort((a, b) => a.dia - b.dia); });
}

/**
 * Etiqueta do topo do app: "Seg a sáb · 8h–20h" quando os dias abertos são seguidos e com o mesmo
 * horário; senão, o horário de hoje ("Hoje · 8h–14h" ou "Fechado hoje").
 */
export function resumoHorario(horarios: HorarioDia[], hoje = new Date()): string {
  const abr = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const h = (s: string) => `${Number(s.slice(0, 2))}h${s.endsWith(":00") ? "" : s.slice(3)}`; // "09:30" → "9h30"
  const abertos = horarios.filter((x) => x.abre);
  if (!abertos.length) return "Fechado";
  const iguais = abertos.every((x) => x.abre === abertos[0].abre && x.fecha === abertos[0].fecha);
  const seguidos = abertos.every((x, i) => i === 0 || x.dia === abertos[i - 1].dia + 1);
  if (iguais && seguidos) {
    const dias = abertos.length === 1 ? abr[abertos[0].dia] : `${abr[abertos[0].dia]} a ${abr[abertos.at(-1)!.dia]}`;
    return `${dias[0].toUpperCase() + dias.slice(1)} · ${h(abertos[0].abre!)}–${h(abertos[0].fecha!)}`;
  }
  const dia = horarios.find((x) => x.dia === hoje.getDay());
  return dia?.abre ? `Hoje · ${h(dia.abre)}–${h(dia.fecha!)}` : "Fechado hoje";
}

// ═══ Serviços (todos leem; admin altera) ═════════════════════════════════

export interface ServicoCompleto extends Servico {
  variacoes: VariacaoServico[];
  profissionais: string[];  // ids dos membros que fazem o serviço
}

function completar(d: Dados, s: Servico): ServicoCompleto {
  return {
    ...s,
    variacoes: d.variacoes.filter((v) => v.servicoId === s.id),
    profissionais: d.profissionalServicos.filter((x) => x.servicoId === s.id).map((x) => x.membroId),
  };
}

/** Tutor vê só os ativos e agendáveis online; equipe vê todos (inativos só com `incluirInativos`). */
export async function listarServicos(incluirInativos = false): Promise<ServicoCompleto[]> {
  const p = exigirPerfil();
  const d = ler();
  return d.servicos
    .filter((s) => (p.tipo === "tutor" ? s.ativo && s.agendavelOnline : s.ativo || incluirInativos))
    .map((s) => completar(d, s));
}

export async function obterServico(id: string): Promise<ServicoCompleto | null> {
  exigirEquipe();
  const d = ler();
  const s = d.servicos.find((x) => x.id === id);
  return s ? completar(d, s) : null;
}

export type ServicoEntrada = Omit<Servico, "id"> & {
  id?: string;
  variacoes: Omit<VariacaoServico, "id" | "servicoId">[];
  profissionais: string[];
};

export async function salvarServico(e: ServicoEntrada): Promise<ServicoCompleto> {
  exigirAdmin();
  const nome = exigirTexto(e.nome, "o nome do serviço", 60);
  if (!e.variacoes.length) throw new DadoInvalido("Informe pelo menos uma duração e preço.");
  const chaves = new Set<string>();
  for (const v of e.variacoes) {
    if (!Number.isInteger(v.duracaoMin) || v.duracaoMin < 5 || v.duracaoMin > 24 * 60) throw new DadoInvalido("A duração vai de 5 minutos a 24 horas.");
    if (!Number.isInteger(v.precoCentavos) || v.precoCentavos < 0) throw new DadoInvalido("Confira os preços.");
    const k = `${v.porte}|${v.pelagem}`;
    if (chaves.has(k)) throw new DadoInvalido("Há preços repetidos para o mesmo porte e pelagem.");
    chaves.add(k);
  }
  const d = ler();
  if (d.servicos.some((s) => s.nome.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR") && s.id !== e.id)) {
    throw new DadoInvalido("Já existe um serviço com esse nome.");
  }
  const membros = new Set(d.equipe.map((m) => m.id));
  if (e.profissionais.some((m) => !membros.has(m))) throw new DadoInvalido("Profissional não encontrado.");
  if (e.escolheProfissional && !e.profissionais.length) throw new DadoInvalido("Escolha quem faz o serviço, já que o cliente pode escolher o profissional.");

  const id = e.id ?? novoId("sv");
  if (e.id && !d.servicos.some((s) => s.id === e.id)) throw new DadoInvalido("Serviço não encontrado.");
  const servico: Servico = {
    id, nome, descricao: texto(e.descricao)?.slice(0, 200) ?? "", categoria: e.categoria,
    agendavelOnline: e.agendavelOnline, escolheProfissional: e.escolheProfissional, ativo: e.ativo,
  };
  gravar((x) => {
    x.servicos = e.id ? x.servicos.map((s) => (s.id === id ? servico : s)) : [...x.servicos, servico];
    x.variacoes = [
      ...x.variacoes.filter((v) => v.servicoId !== id),
      ...e.variacoes.map((v) => ({ ...v, id: `${id}-${v.porte ?? "todos"}-${v.pelagem ?? "todas"}`, servicoId: id })),
    ];
    x.profissionalServicos = [
      ...x.profissionalServicos.filter((ps) => ps.servicoId !== id),
      ...e.profissionais.map((membroId) => ({ membroId, servicoId: id })),
    ];
  });
  return completar(ler(), servico);
}

/**
 * Preço e duração de um serviço para um pet: a variação mais específica que serve
 * (porte e pelagem iguais > só porte > só pelagem > qualquer). null se não houver.
 */
export function variacaoPara(variacoes: VariacaoServico[], pet: Pick<Pet, "porte" | "pelagem">): VariacaoServico | null {
  const serve = (v: VariacaoServico) => (v.porte === null || v.porte === pet.porte) && (v.pelagem === null || v.pelagem === pet.pelagem);
  const peso = (v: VariacaoServico) => (v.porte ? 2 : 0) + (v.pelagem ? 1 : 0);
  return variacoes.filter(serve).sort((a, b) => peso(b) - peso(a))[0] ?? null;
}

// ═══ Equipe (equipe lê; admin altera) ════════════════════════════════════

export async function listarEquipe(): Promise<MembroEquipe[]> {
  exigirEquipe();
  return [...ler().equipe].sort(porNome);
}

export async function salvarMembro(e: Omit<MembroEquipe, "id"> & { id?: string }): Promise<MembroEquipe> {
  const eu = exigirAdmin();
  const nome = exigirTexto(e.nome, "o nome", 60);
  const telefone = exigirTelefone(e.telefone);
  const d = ler();
  if (d.equipe.some((m) => m.telefone === telefone && m.id !== e.id)) throw new DadoInvalido("Este telefone já é de outro membro da equipe.");
  const atual = e.id ? d.equipe.find((m) => m.id === e.id) : undefined;
  if (e.id && !atual) throw new DadoInvalido("Membro não encontrado.");
  if (atual?.id === eu.membroId && (!e.ativo || e.papel !== "admin")) {
    throw new DadoInvalido("Você não pode tirar o seu próprio acesso de administração.");
  }
  const membro: MembroEquipe = {
    id: e.id ?? novoId("eq"), nome, telefone, papel: e.papel, ativo: e.ativo,
    especialidades: e.especialidades.map((s) => s.trim()).filter(Boolean),
  };
  gravar((x) => {
    x.equipe = e.id ? x.equipe.map((m) => (m.id === e.id ? membro : m)) : [...x.equipe, membro];
  });
  return membro;
}
