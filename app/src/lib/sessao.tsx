import { createContext, type ReactNode, useCallback, useContext, useState } from "react";
import * as auth from "./autenticacao";
import type { Perfil } from "./tipos";

interface Sessao {
  perfil: Perfil | null;
  /** Lança CodigoInvalido se o código não confere. */
  entrar: (telefone: string, codigo: string) => Promise<Perfil>;
  sair: () => void;
  /** Relê o perfil (ex.: depois que o tutor completa o cadastro ou exclui a conta). */
  atualizar: () => void;
}

const Ctx = createContext<Sessao | null>(null);

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState<Perfil | null>(() => auth.perfilAtual());

  const entrar = useCallback(async (telefone: string, codigo: string) => {
    const p = auth.entrar(telefone, codigo);
    setPerfil(p);
    return p;
  }, []);

  const sair = useCallback(() => {
    auth.sair();
    setPerfil(null);
  }, []);

  const atualizar = useCallback(() => setPerfil(auth.perfilAtual()), []);

  return <Ctx.Provider value={{ perfil, entrar, sair, atualizar }}>{children}</Ctx.Provider>;
}

export function useSessao() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSessao fora do SessaoProvider");
  return s;
}
