import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Cabecalho } from "../../components/Campos";
import { listarMensagens, type Mensagem, type MensagemDetalhada, nomeTipo, type TipoMensagem } from "../../lib/mensagens";
import { exibirTelefone } from "../../lib/telefone";

const TIPOS: TipoMensagem[] = ["confirmacao", "lembrete", "remarcado", "pronto", "cancelado", "codigo"];
const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function SituacaoMensagem({ m }: { m: Mensagem }) {
  if (m.status === "respondida") return <span className="selo ok">Respondeu: {m.resposta}</span>;
  return <span className="selo">{m.status === "lida" ? "Lida ✓✓" : "Entregue ✓"}</span>;
}

/** Registro do que saiu pelo WhatsApp (recepção e admin). */
export function Mensagens() {
  const [params, setParams] = useSearchParams();
  const tipo = (TIPOS.find((t) => t === params.get("tipo")) ?? undefined) as TipoMensagem | undefined;
  const [lista, setLista] = useState<MensagemDetalhada[] | null>(null);
  useEffect(() => {
    listarMensagens(tipo).then(setLista);
    const t = setInterval(() => listarMensagens(tipo).then(setLista), 4000);
    return () => clearInterval(t);
  }, [tipo]);

  return (
    <div className="pilha estreita" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <Cabecalho titulo="Mensagens" />
      <p className="suave">
        Tudo o que o sistema mandou para os clientes pelo WhatsApp, e o que eles responderam.
        Na demonstração o envio é simulado: as mensagens aparecem no “WhatsApp” do app do cliente.
      </p>
      <div className="abas-pagina" role="tablist" aria-label="Tipo">
        <button role="tab" aria-selected={!tipo} className={!tipo ? "ativa" : ""} onClick={() => setParams({}, { replace: true })}>Todas</button>
        {TIPOS.map((t) => (
          <button key={t} role="tab" aria-selected={tipo === t} className={tipo === t ? "ativa" : ""} onClick={() => setParams({ tipo: t }, { replace: true })}>{nomeTipo[t]}</button>
        ))}
      </div>
      {lista?.length === 0 && <div className="cartao vazio">Nenhuma mensagem {tipo ? "deste tipo " : ""}ainda.</div>}
      <div className="pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
        {lista?.map((m) => (
          <article key={m.id} className="cartao mensagem-registro">
            <div className="linha entre">
              <div>
                <strong>{m.tutorNome ?? exibirTelefone(m.telefone)}</strong>
                <span className="suave pequeno"> · {nomeTipo[m.tipo]} · {quando(m.criadaEm)}</span>
              </div>
              <SituacaoMensagem m={m} />
            </div>
            <p className="texto-msg">{m.texto}</p>
            {m.agendamentoId && <Link className="link" to={`/equipe/agendamentos/${m.agendamentoId}`}>Ver atendimento</Link>}
          </article>
        ))}
      </div>
    </div>
  );
}
