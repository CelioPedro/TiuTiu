import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Cabecalho, CampoTexto, ErroFormulario } from "../../components/Campos";
import { EscolhaDiaHora } from "../../components/EscolhaDiaHora";
import { agendarPeloApp, type Agendamento, type HorarioLivre, lerRegras, profissionaisDoServico } from "../../lib/agenda";
import { baixarIcs, gerarIcs } from "../../lib/calendario";
import { type Clinica, dadosClinica, listarPets, listarServicos, type ServicoCompleto, variacaoPara } from "../../lib/dados";
import { emojiEspecie, formatarDuracao, formatarPreco, nomeCategoria, type Pet } from "../../lib/tipos";

export const linkWhatsClinica = (c: Clinica | null, texto = "Oi! Preciso de ajuda com o meu pet.") =>
  c ? `https://wa.me/${c.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}` : "#";

export function quandoPorExtenso(inicio: string) {
  const [a, m, d] = inicio.slice(0, 10).split("-").map(Number);
  const t = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(a, m - 1, d));
  return `${t.charAt(0).toUpperCase() + t.slice(1)}, às ${inicio.slice(11)}`;
}

type Passo = "pet" | "servico" | "profissional" | "horario" | "revisao" | "pronto";

/** Agendar em passos: pet → serviço → (profissional) → dia e horário → revisão → pronto. */
export function Agendar() {
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [servicos, setServicos] = useState<ServicoCompleto[]>([]);
  const [clinica, setClinica] = useState<Clinica | null>(null);
  const [regras, setRegras] = useState<{ antecedenciaMinHoras: number; limiteCancelamentoHoras: number } | null>(null);
  const [passo, setPasso] = useState<Passo>("pet");
  const [pet, setPet] = useState<Pet | null>(null);
  const [servico, setServico] = useState<ServicoCompleto | null>(null);
  const [profs, setProfs] = useState<{ id: string; nome: string }[]>([]);
  const [prof, setProf] = useState<string | undefined>(undefined);
  const [horario, setHorario] = useState<HorarioLivre | null>(null);
  const [obs, setObs] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [criado, setCriado] = useState<Agendamento | null>(null);

  useEffect(() => {
    listarPets().then((p) => {
      setPets(p);
      const pre = p.find((x) => x.id === params.get("pet")) ?? (p.length === 1 ? p[0] : null);
      if (pre) { setPet(pre); setPasso("servico"); }
    });
    listarServicos().then(setServicos);
    dadosClinica().then(setClinica);
    lerRegras().then(setRegras);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const variacao = pet && servico ? variacaoPara(servico.variacoes, pet) : null;
  const ordem: Passo[] = ["pet", "servico", ...(servico?.escolheProfissional && profs.length > 1 ? ["profissional" as const] : []), "horario", "revisao"];
  const voltar = () => {
    const i = ordem.indexOf(passo);
    if (i <= 0 || passo === "pronto") navegar("/app");
    else setPasso(ordem[i - 1]);
  };

  async function escolherServico(s: ServicoCompleto) {
    setServico(s);
    setHorario(null);
    setProf(undefined);
    const lista = s.escolheProfissional ? await profissionaisDoServico(s.id) : [];
    setProfs(lista);
    setPasso(s.escolheProfissional && lista.length > 1 ? "profissional" : "horario");
  }

  async function confirmar() {
    setErro(null);
    setEnviando(true);
    try {
      setCriado(await agendarPeloApp({ petId: pet!.id, servicoId: servico!.id, inicio: horario!.inicio, profissionalId: prof, observacoes: obs }));
      setPasso("pronto");
    } catch (x) {
      setErro(x instanceof Error ? x.message : "Não deu para agendar agora.");
      setEnviando(false);
    }
  }

  const titulos: Record<Passo, string> = {
    pet: "Para quem?", servico: "O que vamos fazer?", profissional: "Com quem?", horario: "Quando?", revisao: "Tudo certo?", pronto: "Agendado!",
  };
  const indice = ordem.indexOf(passo);

  return (
    <main className="pilha" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      {passo !== "pronto" && (
        <>
          <Cabecalho titulo={titulos[passo]} voltar={voltar} />
          <div className="progresso" aria-label={`Passo ${indice + 1} de ${ordem.length}`}>
            {ordem.map((p, i) => <span key={p} className={i <= indice ? "feito" : ""} />)}
          </div>
        </>
      )}

      {passo === "pet" && (
        <div className="pilha">
          {pets?.length === 0 && (
            <Link to="/app/pets/novo" className="cartao vazio clicavel">
              <strong>Cadastre o seu pet primeiro</strong>
              <span>Com o porte e a pelagem, a gente já mostra o preço certinho.</span>
            </Link>
          )}
          {pets?.map((p) => (
            <button key={p.id} className="cartao pet clicavel opcao-grande" onClick={() => { setPet(p); setServico(null); setPasso("servico"); }}>
              <div className="avatar" aria-hidden>{emojiEspecie[p.especie]}</div>
              <div className="info"><div className="nome">{p.nome}</div><div className="suave pequeno">{p.raca ?? ""}</div></div>
            </button>
          ))}
        </div>
      )}

      {passo === "servico" && pet && (
        <div className="pilha" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
          <p className="suave">Para <strong>{emojiEspecie[pet.especie]} {pet.nome}</strong>{pets && pets.length > 1 && <> · <button className="link" onClick={() => setPasso("pet")}>trocar</button></>}</p>
          {servicos.map((s) => {
            const v = variacaoPara(s.variacoes, pet);
            return (
              <button key={s.id} className="cartao servico clicavel" disabled={!v} onClick={() => escolherServico(s)}>
                <div className="info">
                  <span className="categoria">{nomeCategoria[s.categoria]}</span>
                  <strong>{s.nome}</strong>
                  <span className="suave pequeno">{s.descricao}</span>
                </div>
                <div className="preco">
                  {v ? <><strong>{formatarPreco(v.precoCentavos)}</strong><span className="suave">{formatarDuracao(v.duracaoMin)}</span></> : <span className="suave pequeno">{pet.porte ? "não atende este porte" : "informe o porte do pet"}</span>}
                </div>
              </button>
            );
          })}
          <a className="cartao urgencia" href={linkWhatsClinica(clinica, `Oi! É urgente: preciso de atendimento para ${pet.nome}.`)} target="_blank" rel="noreferrer">
            <strong>É urgente?</strong>
            <span>Não espere o agendamento: fale agora com a clínica pelo WhatsApp.</span>
          </a>
        </div>
      )}

      {passo === "profissional" && servico && (
        <div className="pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
          <button className="cartao clicavel opcao-grande" onClick={() => { setProf(undefined); setPasso("horario"); }}>
            <strong>Sem preferência</strong><span className="suave pequeno">Mostra mais horários.</span>
          </button>
          {profs.map((m) => (
            <button key={m.id} className="cartao clicavel opcao-grande" onClick={() => { setProf(m.id); setPasso("horario"); }}>
              <strong>{m.nome}</strong>
            </button>
          ))}
        </div>
      )}

      {passo === "horario" && pet && servico && (
        <div className="pilha">
          <p className="suave">{servico.nome} para {pet.nome}{prof && ` com ${profs.find((m) => m.id === prof)?.nome}`} · {formatarDuracao(variacao!.duracaoMin)}</p>
          <EscolhaDiaHora key={`${servico.id}-${prof}`} petId={pet.id} servicoId={servico.id} profissionalId={prof} valor={horario} aoMudar={setHorario} />
          <div className="barra-acao">
            <button className="botao largo" disabled={!horario} onClick={() => setPasso("revisao")}>Continuar</button>
          </div>
        </div>
      )}

      {passo === "revisao" && pet && servico && horario && variacao && (
        <div className="pilha" style={{ "--gap": "1rem" } as React.CSSProperties}>
          <section className="cartao contorno resumo-agendamento">
            <div className="linha"><span className="avatar" aria-hidden>{emojiEspecie[pet.especie]}</span><div><strong>{pet.nome}</strong><div className="suave pequeno">{servico.nome}{prof && ` · ${profs.find((m) => m.id === prof)?.nome}`}</div></div></div>
            <div><span className="suave pequeno">Quando</span><strong>{quandoPorExtenso(horario.inicio)}</strong></div>
            <div className="linha entre"><span className="suave">Valor (pago na clínica)</span><strong className="valor">{formatarPreco(variacao.precoCentavos)}</strong></div>
          </section>
          <CampoTexto rotulo="Algum recado para a equipe?" valor={obs} aoMudar={setObs} linhas={2} max={300} ajuda="Opcional. Ex.: vou buscar às 17h." />
          {regras && (
            <p className="suave pequeno">Você pode remarcar ou cancelar pelo app até {regras.limiteCancelamentoHoras} horas antes. Depois disso, é só falar com a gente pelo WhatsApp.</p>
          )}
          <ErroFormulario erro={erro} />
          {erro && <button className="botao secundario largo" onClick={() => { setErro(null); setHorario(null); setPasso("horario"); }}>Escolher outro horário</button>}
          <button className="botao largo" disabled={enviando} onClick={confirmar}>{enviando ? "Agendando…" : "Confirmar agendamento"}</button>
        </div>
      )}

      {passo === "pronto" && criado && pet && servico && (
        <div className="pilha sucesso" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
          <div className="selo-sucesso" aria-hidden>✓</div>
          <h1>Tudo <span className="laranja">certo!</span></h1>
          <p><strong>{servico.nome}</strong> para <strong>{pet.nome}</strong></p>
          <p className="destaque">{quandoPorExtenso(criado.inicio)}</p>
          <p className="suave pequeno">A gente manda um lembrete no WhatsApp na véspera. (Na demonstração, as mensagens entram na fase S4.)</p>
          <button className="botao secundario largo" onClick={() => baixarIcs(gerarIcs({
            id: criado.id, inicio: criado.inicio, fim: criado.fim,
            titulo: `${servico.nome} — ${pet.nome} (TIU 26)`, local: clinica?.endereco ?? "TIU 26",
          }), "tiu26-agendamento.ics")}>Adicionar à agenda do celular</button>
          <Link className="botao largo" to="/app/agenda">Ver meus agendamentos</Link>
          <Link className="link" to="/app">Voltar ao início</Link>
        </div>
      )}
    </main>
  );
}
