import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ENDERECO_APP, marcarLidas, type Mensagem, minhasMensagens, responder } from "../../lib/mensagens";

/** Transforma links do app em links internos; o resto do texto fica como está. */
function comLinks(texto: string): ReactNode[] {
  return texto.split(/(https:\/\/\S+)/g).map((parte, i) =>
    parte.startsWith(ENDERECO_APP)
      ? <Link key={i} to={parte.slice(ENDERECO_APP.length)}>{parte.replace("https://", "")}</Link>
      : <Fragment key={i}>{parte}</Fragment>,
  );
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });

/**
 * Simulação da conversa no WhatsApp com a clínica. No sistema real, estas mensagens chegam no WhatsApp
 * do cliente (API oficial da Meta) e os botões funcionam do mesmo jeito.
 */
export function WhatsApp() {
  const navegar = useNavigate();
  const [msgs, setMsgs] = useState<Mensagem[] | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const fim = useRef<HTMLDivElement>(null);

  const carregar = () => minhasMensagens().then(setMsgs);
  useEffect(() => { carregar().then(() => marcarLidas()); }, []);
  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [msgs]);

  async function tocar(m: Mensagem, botao: string) {
    setEnviando(m.id);
    try { await responder(m.id, botao); } finally { setEnviando(null); carregar(); }
  }

  let ultimoDia = "";
  return (
    <div className="whats">
      <header className="whats-topo">
        <button type="button" className="whats-voltar" onClick={() => navegar(-1)} aria-label="Voltar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div className="whats-avatar" aria-hidden>26</div>
        <div><h1 className="whats-nome">TIU 26</h1><small>Conta comercial</small></div>
      </header>
      <p className="whats-aviso">Simulação para a demonstração: no sistema real, estas mensagens chegam no seu WhatsApp.</p>

      <div className="whats-conversa" aria-live="polite">
        {msgs?.length === 0 && <p className="whats-vazio">Nenhuma mensagem ainda. Quando você agendar, a confirmação chega aqui.</p>}
        {msgs?.map((m) => {
          const d = dia(m.criadaEm);
          const separador = d !== ultimoDia ? <div className="whats-dia">{(ultimoDia = d)}</div> : null;
          return (
            <Fragment key={m.id}>
              {separador}
              <div className="bolha clinica">
                <p>{comLinks(m.texto)}</p>
                <span className="hora">{hora(m.criadaEm)}</span>
              </div>
              {m.botoes.length > 0 && !m.resposta && (
                <div className="whats-botoes">
                  {m.botoes.map((b) => (
                    <button key={b} type="button" disabled={enviando === m.id} onClick={() => tocar(m, b)}>{b}</button>
                  ))}
                </div>
              )}
              {m.resposta && (
                <div className="bolha cliente">
                  <p>{m.resposta}</p>
                  <span className="hora">{m.respondidaEm && hora(m.respondidaEm)} ✓✓</span>
                </div>
              )}
              {m.retorno && (
                <div className="bolha clinica">
                  <p>{m.retorno.texto}{m.retorno.link && <> {comLinks(m.retorno.link)}</>}</p>
                  <span className="hora">{m.respondidaEm && hora(m.respondidaEm)}</span>
                </div>
              )}
            </Fragment>
          );
        })}
        <div ref={fim} />
      </div>
    </div>
  );
}
