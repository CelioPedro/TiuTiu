// Login da demonstração: número do WhatsApp + código. No app de verdade o código chega pelo WhatsApp
// (fase do banco); aqui o código aceito é sempre CODIGO_DEMO e a tela mostra isso.
import { CODIGO_DEMO, type Dados, gravar, gravarSessao, ler, lerSessao, novoId } from "./demo/banco";
import type { Perfil } from "./tipos";

export class CodigoInvalido extends Error {}

function perfilDe(d: Dados, tipo: "tutor" | "equipe", id: string): Perfil | null {
  if (tipo === "equipe") {
    const m = d.equipe.find((x) => x.id === id && x.ativo);
    return m ? { tipo: "equipe", membroId: m.id, papel: m.papel, nome: m.nome } : null;
  }
  const t = d.tutores.find((x) => x.id === id);
  // completo = tem nome e aceitou os termos (quem a recepção cadastrou ainda precisa aceitar)
  return t ? { tipo: "tutor", tutorId: t.id, nome: t.nome, cadastroCompleto: Boolean(t.nome && t.lgpdAceiteEm) } : null;
}

/** Quem está logado neste aparelho (ou null). Membro desativado perde o acesso na hora. */
export function perfilAtual(): Perfil | null {
  const s = lerSessao();
  if (!s) return null;
  const p = perfilDe(ler(), s.tipo, s.id);
  if (!p) gravarSessao(null);
  return p;
}

/**
 * Entra com telefone (já normalizado, +55...) e código.
 * Telefone de membro ativo da equipe → painel da equipe. Qualquer outro → tutor; se o número ainda não
 * existe, cria o cadastro do tutor (o nome é pedido no primeiro acesso, S1). Se a recepção já tinha
 * cadastrado esse telefone, a pessoa entra no cadastro existente — como será com o banco.
 */
export function entrar(telefone: string, codigo: string): Perfil {
  if (codigo !== CODIGO_DEMO) throw new CodigoInvalido("código inválido");
  const d = ler();
  const membro = d.equipe.find((m) => m.telefone === telefone && m.ativo);
  if (membro) {
    gravarSessao({ tipo: "equipe", id: membro.id });
    return perfilDe(d, "equipe", membro.id)!;
  }
  let tutor = d.tutores.find((t) => t.telefone === telefone);
  if (!tutor) {
    const novo = { id: novoId("tu"), nome: null, telefone, email: null, lgpdAceiteEm: null, lgpdVersao: null, criadoEm: new Date().toISOString() };
    gravar((x) => void x.tutores.push(novo));
    tutor = novo;
  }
  gravarSessao({ tipo: "tutor", id: tutor.id });
  return perfilDe(ler(), "tutor", tutor.id)!;
}

export function sair() {
  gravarSessao(null);
}
