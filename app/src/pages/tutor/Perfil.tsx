import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAviso } from "../../components/Aviso";
import { Cabecalho, Campo, ErroFormulario } from "../../components/Campos";
import { Logo } from "../../components/Logo";
import { DadoInvalido, excluirMinhaConta, exportarMeusDados, meuCadastro, salvarMeuCadastro, type Tutor } from "../../lib/dados";
import { useSessao } from "../../lib/sessao";
import { exibirTelefone } from "../../lib/telefone";

/** Formulário de nome + e-mail, usado no primeiro acesso e no perfil. */
function FormCadastro({ inicial, primeiroAcesso, aoSalvar }: { inicial: Tutor; primeiroAcesso?: boolean; aoSalvar: () => void }) {
  const [nome, setNome] = useState(inicial.nome ?? "");
  const [email, setEmail] = useState(inicial.email ?? "");
  const [aceita, setAceita] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      await salvarMeuCadastro({ nome, email: email || null, aceitaTermos: aceita });
      aoSalvar();
    } catch (x) {
      setErro(x instanceof DadoInvalido ? x.message : "Não deu para salvar agora. Tente de novo.");
    }
  }

  return (
    <form className="pilha formulario" onSubmit={enviar} noValidate>
      <Campo rotulo="Seu nome" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={80} autoFocus={primeiroAcesso} />
      <Campo rotulo="E-mail" ajuda="Opcional. Para receber recibos." type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Campo rotulo="WhatsApp" ajuda="É o seu login. Para trocar, fale com a clínica." value={exibirTelefone(inicial.telefone)} readOnly disabled />
      {primeiroAcesso && !inicial.lgpdAceiteEm && (
        <label className="aceite">
          <input type="checkbox" checked={aceita} onChange={(e) => setAceita(e.target.checked)} />
          <span>Li e aceito os <Link to="/termos" target="_blank">termos de uso e a política de privacidade</Link>.</span>
        </label>
      )}
      <ErroFormulario erro={erro} />
      <button className="botao largo">{primeiroAcesso ? "Continuar" : "Salvar"}</button>
    </form>
  );
}

/** Primeiro acesso: nome e aceite dos termos (também para quem a recepção cadastrou). */
export function BoasVindas() {
  const { atualizar } = useSessao();
  const navegar = useNavigate();
  const [eu, setEu] = useState<Tutor | null>(null);
  useEffect(() => { meuCadastro().then(setEu); }, []);
  if (!eu) return null;
  return (
    <main className="centro">
      <div className="pilha" style={{ width: "min(100%, 420px)", "--gap": "1.5rem" } as React.CSSProperties}>
        <Logo />
        <h1>Que bom ter <span className="laranja">você aqui!</span></h1>
        <p className="suave">
          {eu.nome ? `A clínica já tinha o seu cadastro, ${eu.nome.split(" ")[0]}. Confira os dados e aceite os termos para continuar.` : "Antes de tudo: como podemos te chamar?"}
        </p>
        <FormCadastro inicial={eu} primeiroAcesso aoSalvar={() => { atualizar(); navegar("/app", { replace: true }); }} />
      </div>
    </main>
  );
}

export function PerfilTutor() {
  const { atualizar, sair } = useSessao();
  const avisar = useAviso();
  const [eu, setEu] = useState<Tutor | null>(null);
  useEffect(() => { meuCadastro().then(setEu); }, []);

  async function baixar() {
    const dados = await exportarMeusDados();
    const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "meus-dados-tiu26.json" });
    a.click();
    URL.revokeObjectURL(url);
  }

  async function excluir() {
    if (!confirm("Excluir a sua conta? O seu cadastro e o dos seus pets serão apagados e não dá para desfazer.")) return;
    await excluirMinhaConta();
    atualizar();
  }

  if (!eu) return null;
  return (
    <main className="pilha" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <Cabecalho titulo="Perfil" />
      <FormCadastro inicial={eu} aoSalvar={() => { atualizar(); avisar("Dados salvos!"); }} />
      <section className="cartao pilha" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
        <h2 className="titulo" style={{ fontSize: "1.1rem" }}>Seus dados</h2>
        <p className="suave pequeno">Você pode baixar tudo o que a clínica guarda sobre você e seus pets, ou excluir a conta.</p>
        <button className="botao secundario" onClick={baixar}>Baixar meus dados</button>
        <button className="botao perigo" onClick={excluir}>Excluir minha conta</button>
      </section>
      <button className="botao escuro largo" onClick={sair}>Sair</button>
      <Link to="/termos" className="link">Termos de uso e política de privacidade</Link>
    </main>
  );
}
