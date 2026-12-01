import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from "react";

/** Aviso rápido no rodapé ("Pet salvo!"). Some sozinho e é lido por leitores de tela. */
const Ctx = createContext<(msg: string) => void>(() => {});

export function AvisoProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number>(undefined);
  const avisar = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 2600);
  }, []);
  return (
    <Ctx.Provider value={avisar}>
      {children}
      <div className="toast-area" role="status" aria-live="polite">
        {msg && <div className="toast">{msg}</div>}
      </div>
    </Ctx.Provider>
  );
}

export const useAviso = () => useContext(Ctx);
