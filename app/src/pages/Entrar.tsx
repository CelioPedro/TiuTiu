import { type FormEvent, useState } from "react";
import { Navigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { CODIGO_DEMO, restaurar } from "../lib/demo/banco";
import { enviarCodigo } from "../lib/mensagens";
import { useSessao } from "../lib/sessao";
import { exibirTelefone, mascararTelefone, normalizarTelefone } from "../lib/telefone";

/** Atalhos para apresentar o sistema sem digitar: um perfil de cada tipo. */
const ATALHOS = [
  { rotulo: "Mariana", detalhe: "tutora do Thor", telefone: "+5534999990001" },
  { rotulo: "Bia", detalhe: "recepção", telefone: "+5534900000002" },
  { rotulo: "Carlos", detalhe: "tosador", telefone: "+5534900000004" },
  { rotulo: "Lúcia", detalhe: "dona da clínica", telefone: "+5534900000001" },
];

/** Entrar sem senha: número do WhatsApp → código de 6 dígitos. */
export function Entrar() {
  const { perfil, entrar } = useSessao();
  const [telefone, setTelefone] = useState("");
  const [enviadoPara, setEnviadoPara] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  if (perfil) return <Navigate to="/" replace />;

  async function pedirCodigo(e: FormEvent) {
    e.preventDefault();
    const e164 = normalizarTelefone(telefone);
    if (!e164) return setErro("Confira o número: DDD + celular, por exemplo (34) 99999-8888.");
    setErro(null);
    await enviarCodigo(e164);   // na demonstração, a mensagem aparece aqui embaixo (e no WhatsApp simulado)
    setEnviadoPara(e164);
  }

  async function confirmar(e: FormEvent) {
    e.preventDefault();
    try {
      await entrar(enviadoPara!, codigo);
    } catch {
      setErro("Código inválido. Confira e tente de novo.");
    }
  }

  function restaurarDados() {
    if (confirm("Voltar aos dados de exemplo? O que foi cadastrado nesta demonstração será apagado deste aparelho.")) {
      restaurar();
      location.reload();
    }
  }

  return (
    <main className="centro">
      <div className="pilha" style={{ width: "min(100%, 400px)", "--gap": "1.75rem" } as React.CSSProperties}>
        <Logo />
        <div className="pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
          <h1>
            Oi! Bora
            <br />
            <span className="laranja">entrar?</span>
          </h1>
          <p className="suave">Agende banho, tosa e consultas e acompanhe o seu pet. Sem senha: a gente manda um código no seu WhatsApp.</p>
        </div>

        {!enviadoPara ? (
          <form className="pilha" onSubmit={pedirCodigo} noValidate>
            <div className="campo">
              <label htmlFor="tel">Seu WhatsApp</label>
              <input
                id="tel" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(34) 99999-8888"
                value={telefone} onChange={(e) => { setTelefone(mascararTelefone(e.target.value)); setErro(null); }}
                aria-invalid={Boolean(erro)} aria-describedby={erro ? "tel-erro" : undefined}
              />
              {erro && <span id="tel-erro" className="erro" role="alert">{erro}</span>}
            </div>
            <button className="botao largo">Receber código</button>
          </form>
        ) : (
          <form className="pilha" onSubmit={confirmar} noValidate>
            <div className="campo">
              <label htmlFor="cod">Código enviado para {exibirTelefone(enviadoPara)}</label>
              <input
                id="cod" className="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000"
                value={codigo} onChange={(e) => { setCodigo(e.target.value.replace(/\D/g, "")); setErro(null); }} autoFocus
                aria-invalid={Boolean(erro)} aria-describedby={erro ? "cod-erro" : "cod-ajuda"}
              />
              {erro ? (
                <span id="cod-erro" className="erro" role="alert">{erro}</span>
              ) : (
                <span id="cod-ajuda" className="ajuda">Confira o WhatsApp deste número.</span>
              )}
            </div>
            <div className="notificacao-whats" role="status">
              <span className="app">WhatsApp · agora <small>(simulação)</small></span>
              <strong>TIU 26</strong>
              <span>Seu código de acesso à TIU 26 é <b>{CODIGO_DEMO}</b>. Não compartilhe com ninguém.</span>
            </div>
            <button className="botao largo" disabled={codigo.length !== 6}>Entrar</button>
            <button type="button" className="botao secundario largo" onClick={() => { setEnviadoPara(null); setCodigo(""); setErro(null); }}>
              Trocar número
            </button>
          </form>
        )}

        <section className="cartao pilha" style={{ "--gap": "0.75rem" } as React.CSSProperties} aria-labelledby="atalhos">
          <div>
            <h2 id="atalhos" className="titulo" style={{ fontSize: "1.1rem" }}>Demonstração</h2>
            <p className="suave pequeno">Dados fictícios, guardados só neste aparelho. Entre direto como:</p>
          </div>
          <div className="atalhos">
            {ATALHOS.map((a) => (
              <button key={a.telefone} className="atalho" onClick={() => entrar(a.telefone, CODIGO_DEMO)}>
                <strong>{a.rotulo}</strong>
                <span>{a.detalhe}</span>
              </button>
            ))}
          </div>
          <button className="link" onClick={restaurarDados}>Restaurar dados de exemplo</button>
        </section>
      </div>
    </main>
  );
}
