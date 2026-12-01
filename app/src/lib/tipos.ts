// Tipos do domínio, iguais às tabelas de supabase/migrations (o banco de verdade, para depois).
export type PapelEquipe = "recepcao" | "profissional" | "admin";
export type Especie = "cao" | "gato" | "coelho" | "roedor" | "ave" | "outro";
export type Porte = "mini" | "pequeno" | "medio" | "grande" | "gigante";
export type Pelagem = "curta" | "longa";
export type Sexo = "macho" | "femea";
export type CategoriaServico = "clinica" | "estetica" | "hotel";
export type StatusAgendamento = "agendado" | "confirmado" | "chegou" | "em_atendimento" | "pronto" | "finalizado" | "cancelado" | "faltou";
export type OrigemAgendamento = "app" | "recepcao";

export const nomeStatus: Record<StatusAgendamento, string> = {
  agendado: "Agendado", confirmado: "Confirmado", chegou: "Chegou", em_atendimento: "Em atendimento",
  pronto: "Pronto", finalizado: "Finalizado", cancelado: "Cancelado", faltou: "Faltou",
};
/** Rótulo do botão que leva a cada status. */
export const acaoStatus: Record<StatusAgendamento, string> = {
  agendado: "Reabrir", confirmado: "Confirmar", chegou: "Chegou", em_atendimento: "Iniciar atendimento",
  pronto: "Pronto para buscar", finalizado: "Finalizar", cancelado: "Cancelar", faltou: "Marcar falta",
};

export const nomeCategoria: Record<CategoriaServico, string> = {
  clinica: "Clínica", estetica: "Banho e tosa", hotel: "Hotel e creche",
};
export const nomePelagem: Record<Pelagem, string> = { curta: "Pelo curto", longa: "Pelo longo" };
export const nomeSexo: Record<Sexo, string> = { macho: "Macho", femea: "Fêmea" };
export const nomeDia = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const PORTES: Porte[] = ["mini", "pequeno", "medio", "grande", "gigante"];
export const ESPECIES: Especie[] = ["cao", "gato", "coelho", "roedor", "ave", "outro"];
/** Espécies em que porte e pelagem fazem sentido para banho/tosa e preço. */
export const temPorte = (e: Especie) => e === "cao" || e === "gato";

export function formatarPreco(centavos: number) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
/** "120", "120,50", "R$ 1.200,00" → centavos; null se não for um valor. */
export function lerPreco(s: string): number | null {
  const limpo = s.replace(/[R$\s.]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(limpo)) return null;
  return Math.round(Number(limpo) * 100);
}
export function formatarDuracao(min: number) {
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`;
}

export interface Pet {
  id: string;
  tutorId: string;
  nome: string;
  especie: Especie;
  raca: string | null;
  porte: Porte | null;
  pelagem: Pelagem | null;
  nascimento: string | null;
  sexo: Sexo | null;
  castrado: boolean | null;
  observacoes: string | null;
}

/** O que um formulário de pet envia (sem id: novo; com id: edição). */
export type PetEntrada = Omit<Pet, "id" | "tutorId"> & { id?: string };

/** "2 anos", "8 meses", "recém-nascido". */
export function idade(nascimento: string | null, hoje = new Date()): string | null {
  if (!nascimento) return null;
  const n = new Date(nascimento + "T12:00:00");
  let meses = (hoje.getFullYear() - n.getFullYear()) * 12 + hoje.getMonth() - n.getMonth();
  if (hoje.getDate() < n.getDate()) meses--;
  if (meses < 1) return "menos de 1 mês";
  if (meses < 12) return `${meses} ${meses === 1 ? "mês" : "meses"}`;
  const anos = Math.floor(meses / 12);
  return `${anos} ${anos === 1 ? "ano" : "anos"}`;
}

export type Perfil =
  | { tipo: "tutor"; tutorId: string; nome: string | null; cadastroCompleto: boolean }
  | { tipo: "equipe"; membroId: string; papel: PapelEquipe; nome: string };

export const nomeEspecie: Record<Especie, string> = {
  cao: "Cão", gato: "Gato", coelho: "Coelho", roedor: "Roedor", ave: "Ave", outro: "Outro",
};
export const emojiEspecie: Record<Especie, string> = {
  cao: "🐶", gato: "🐱", coelho: "🐰", roedor: "🐹", ave: "🐦", outro: "🐾",
};
export const nomePorte: Record<Porte, string> = {
  mini: "Mini", pequeno: "Pequeno", medio: "Médio", grande: "Grande", gigante: "Gigante",
};
export const nomePapel: Record<PapelEquipe, string> = {
  recepcao: "Recepção", profissional: "Profissional", admin: "Administração",
};

/** "cadastrado"/"cadastrada" conforme o sexo do pet (sem sexo informado: masculino genérico). */
export const concordar = (palavra: string, sexo: Sexo | null) => (sexo === "femea" ? palavra.replace(/o$/, "a") : palavra);
