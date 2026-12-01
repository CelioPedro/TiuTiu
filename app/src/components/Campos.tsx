import { type InputHTMLAttributes, type ReactNode, useId } from "react";

/** Campo de texto com rótulo, ajuda e erro ligados por aria. */
export function Campo({ rotulo, ajuda, erro, ...input }: { rotulo: string; ajuda?: ReactNode; erro?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <input id={id} aria-invalid={Boolean(erro)} aria-describedby={erro || ajuda ? `${id}-info` : undefined} {...input} />
      {erro ? <span id={`${id}-info`} className="erro" role="alert">{erro}</span> : ajuda && <span id={`${id}-info`} className="ajuda">{ajuda}</span>}
    </div>
  );
}

export function CampoTexto({ rotulo, valor, aoMudar, ajuda, linhas = 3, max }: { rotulo: string; valor: string; aoMudar: (v: string) => void; ajuda?: string; linhas?: number; max?: number }) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <textarea id={id} rows={linhas} maxLength={max} value={valor} onChange={(e) => aoMudar(e.target.value)} aria-describedby={ajuda ? `${id}-a` : undefined} />
      {ajuda && <span id={`${id}-a`} className="ajuda">{ajuda}</span>}
    </div>
  );
}

/** Escolha única em "pílulas" (radio por baixo, acessível pelo teclado). */
export function Escolha<T extends string>({ rotulo, opcoes, valor, aoMudar, permiteVazio }: {
  rotulo: string;
  opcoes: { valor: T; rotulo: string }[];
  valor: T | null;
  aoMudar: (v: T | null) => void;
  permiteVazio?: boolean;
}) {
  const nome = useId();
  return (
    <fieldset className="escolha">
      <legend>{rotulo}</legend>
      <div className="pilulas">
        {opcoes.map((o) => (
          <label key={o.valor} className={valor === o.valor ? "marcada" : ""}>
            <input
              type="radio" name={nome} value={o.valor} checked={valor === o.valor}
              onChange={() => aoMudar(o.valor)}
              onClick={() => permiteVazio && valor === o.valor && aoMudar(null)}
            />
            {o.rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Liga/desliga (checkbox com cara de chave). */
export function Chave({ rotulo, ajuda, marcado, aoMudar }: { rotulo: string; ajuda?: string; marcado: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <label className="chave">
      <input type="checkbox" role="switch" checked={marcado} onChange={(e) => aoMudar(e.target.checked)} />
      <span className="trilho" aria-hidden />
      <span>
        <span className="rotulo">{rotulo}</span>
        {ajuda && <span className="ajuda">{ajuda}</span>}
      </span>
    </label>
  );
}

export function ErroFormulario({ erro }: { erro: string | null }) {
  return erro ? <p className="aviso erro-form" role="alert">{erro}</p> : null;
}

/** Título da página com link de voltar. */
export function Cabecalho({ titulo, voltar, acao }: { titulo: ReactNode; voltar?: () => void; acao?: ReactNode }) {
  return (
    <div className="cabecalho">
      {voltar && (
        <button type="button" className="voltar" onClick={voltar} aria-label="Voltar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
      )}
      <h1 className="titulo-pagina">{titulo}</h1>
      {acao}
    </div>
  );
}
