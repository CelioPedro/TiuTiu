import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAviso } from "../../components/Aviso";
import { Cabecalho, ErroFormulario } from "../../components/Campos";
import { EscolhaDiaHora } from "../../components/EscolhaDiaHora";
import {
  cancelarPeloApp, type HorarioLivre, lerRegras, meusAgendamentos, type MeuAgendamento, obterMeuAgendamento, remarcarPeloApp,
} from "../../lib/agenda";
import { baixarIcs, gerarIcs } from "../../lib/calendario";
import { type Clinica, dadosClinica } from "../../lib/dados";
import { emojiEspecie, type Especie, formatarPreco, nomeStatus } from "../../lib/tipos";
import { linkWhatsClinica, quandoPorExtenso } from "./Agendar";

/** Cartão de agendamento (lista e início). */
export function CartaoAgendamento({ a }: { a: MeuAgendamento }) {
  return (
    <Link to={`/app/agenda/${a.id}`} className="cartao agendamento clicavel">
      <div className="data-bloco" aria-hidden>
        <strong>{a.inicio.slice(8, 10)}</strong>
        <span>{["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(a.inicio.slice(5, 7)) - 1]}</span>
      </div>
      <div className="info">
        <strong>{emojiEspecie[a.pet.especie as Especie]} {a.pet.nome} · {a.servico.nome}</strong>
        <span className="suave pequeno">{quandoPorExtenso(a.inicio)}</span>
        <span className={`selo-status st-${a.status}`}>{nomeStatus[a.status]}</span>
      </div>
    </Link>
  );
}

export function MeusAgendamentos() {
  const [dados, setDados] = useState<Awaited<ReturnType<typeof meusAgendamentos>> | null>(null);
  useEffect(() => { meusAgendamentos().then(setDados); }, []);
  return (
    <main className="pilha" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <Cabecalho titulo="Agenda" acao={<Link className="botao pequeno" to="/app/agendar">+ Agendar</Link>} />
      {dados?.proximos.length === 0 && (
        <Link to="/app/agendar" className="cartao vazio clicavel">
          <strong>Nenhum horário marcado</strong>
          <span>Banho, tosa, consulta ou vacina: leva um minutinho.</span>
        </Link>
      )}
      {dados?.proximos.map((a) => <CartaoAgendamento key={a.id} a={a} />)}
      {dados && dados.anteriores.length > 0 && (
        <details className="anteriores">
          <summary>Anteriores ({dados.anteriores.length})</summary>
          <div className="pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
            {dados.anteriores.map((a) => <CartaoAgendamento key={a.id} a={a} />)}
          </div>
        </details>
      )}
    </main>
  );
}

export function MeuAgendamentoDetalhe() {
  const { id } = useParams();
  const navegar = useNavigate();
  const avisar = useAviso();
  const [a, setA] = useState<MeuAgendamento | null | undefined>(undefined);
  const [clinica, setClinica] = useState<Clinica | null>(null);
  const [limite, setLimite] = useState(12);
  const [remarcando, setRemarcando] = useState(false);
  const [novo, setNovo] = useState<HorarioLivre | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => { obterMeuAgendamento(id!).then(setA); }, [id, versao]);
  useEffect(() => { dadosClinica().then(setClinica); lerRegras().then((r) => setLimite(r.limiteCancelamentoHoras)); }, []);

  if (a === undefined) return null;
  if (!a) return <main className="pilha"><Cabecalho titulo="Não encontrado" voltar={() => navegar("/app/agenda")} /></main>;

  const emAberto = ["agendado", "confirmado", "chegou", "em_atendimento", "pronto"].includes(a.status);
  const antesDeChegar = a.status === "agendado" || a.status === "confirmado";

  async function cancelar() {
    if (!confirm(`Cancelar ${a!.servico.nome.toLowerCase()} de ${a!.pet.nome} em ${quandoPorExtenso(a!.inicio).toLowerCase()}?`)) return;
    setErro(null);
    try {
      await cancelarPeloApp(a!.id);
      avisar("Agendamento cancelado.");
      setVersao((v) => v + 1);
    } catch (x) { setErro(x instanceof Error ? x.message : "Não deu para cancelar."); }
  }

  async function salvarRemarcacao() {
    setErro(null);
    try {
      await remarcarPeloApp(a!.id, { inicio: novo!.inicio, profissionalId: novo!.profissionalId });
      avisar("Remarcado!");
      setRemarcando(false);
      setNovo(null);
      setVersao((v) => v + 1);
    } catch (x) { setErro(x instanceof Error ? x.message : "Não deu para remarcar."); }
  }

  return (
    <main className="pilha" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <Cabecalho titulo={`${emojiEspecie[a.pet.especie as Especie]} ${a.pet.nome}`} voltar={() => navegar("/app/agenda")} />
      <span className={`selo-status st-${a.status}`} style={{ justifySelf: "start" }}>{nomeStatus[a.status]}</span>
      {a.status === "pronto" && <p className="aviso"><strong>{a.pet.nome} está pronto para buscar!</strong> Pode vir quando quiser.</p>}

      <section className="cartao pilha" style={{ "--gap": "0.8rem" } as React.CSSProperties}>
        <div><div className="suave pequeno">Quando</div><strong>{quandoPorExtenso(a.inicio)}</strong> <span className="suave">(até {a.fim.slice(11)})</span></div>
        <div><div className="suave pequeno">Serviço</div><strong>{a.servico.nome}</strong> <span className="suave">com {a.profissional.nome}</span></div>
        <div className="linha entre"><span className="suave">Valor (pago na clínica)</span><strong>{formatarPreco(a.precoCentavos)}</strong></div>
        {a.observacoes && <div><div className="suave pequeno">Seu recado</div>{a.observacoes}</div>}
        {clinica && <div><div className="suave pequeno">Onde</div>{clinica.endereco}</div>}
      </section>

      <ErroFormulario erro={erro} />

      {emAberto && (
        <button className="botao secundario largo" onClick={() => baixarIcs(gerarIcs({
          id: a.id, inicio: a.inicio, fim: a.fim, titulo: `${a.servico.nome} — ${a.pet.nome} (TIU 26)`, local: clinica?.endereco ?? "TIU 26",
        }), "tiu26-agendamento.ics")}>Adicionar à agenda do celular</button>
      )}

      {antesDeChegar && a.podeAlterar && !remarcando && (
        <div className="linha">
          <button className="botao" style={{ flex: 1 }} onClick={() => setRemarcando(true)}>Remarcar</button>
          <button className="botao perigo" style={{ flex: 1 }} onClick={cancelar}>Cancelar</button>
        </div>
      )}
      {antesDeChegar && !a.podeAlterar && (
        <p className="aviso pequeno">
          Faltam menos de {limite} horas: para remarcar ou cancelar, <a href={linkWhatsClinica(clinica, `Oi! Preciso remarcar ${a.servico.nome.toLowerCase()} de ${a.pet.nome} (${quandoPorExtenso(a.inicio).toLowerCase()}).`)} target="_blank" rel="noreferrer">fale com a clínica pelo WhatsApp</a>.
        </p>
      )}

      {remarcando && (
        <section className="pilha" style={{ "--gap": "1rem" } as React.CSSProperties}>
          <h2>Novo horário</h2>
          <EscolhaDiaHora petId={a.petId} servicoId={a.servicoId} ignorarId={a.id} valor={novo} aoMudar={setNovo} />
          <div className="barra-acao linha">
            <button className="botao secundario" onClick={() => { setRemarcando(false); setNovo(null); }}>Voltar</button>
            <button className="botao" style={{ flex: 1 }} disabled={!novo} onClick={salvarRemarcacao}>
              {novo ? `Remarcar para ${novo.inicio.slice(8, 10)}/${novo.inicio.slice(5, 7)} às ${novo.inicio.slice(11)}` : "Escolha um horário"}
            </button>
          </div>
        </section>
      )}

      <a className="link" href={linkWhatsClinica(clinica)} target="_blank" rel="noreferrer">Dúvidas? Fale com a clínica</a>
    </main>
  );
}
