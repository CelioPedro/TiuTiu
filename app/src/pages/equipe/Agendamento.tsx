import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAviso } from "../../components/Aviso";
import { Cabecalho, CampoTexto, ErroFormulario } from "../../components/Campos";
import { type Escolha, SeletorHorario } from "../../components/SeletorHorario";
import {
  criarAgendamento, type EventoAgendamento, hoje, type ItemAgenda, mudarStatus, obterAgendamento, PROXIMOS,
  profissionaisDaAgenda, remarcar,
} from "../../lib/agenda";
import {
  type ClienteResumo, DadoInvalido, listarClientes, listarEquipe, listarPets, listarServicos, type MembroEquipe,
  type ServicoCompleto, variacaoPara,
} from "../../lib/dados";
import { type Mensagem, mensagensDoAgendamento, nomeTipo } from "../../lib/mensagens";
import { useSessao } from "../../lib/sessao";
import { SituacaoMensagem } from "./Mensagens";
import { exibirTelefone } from "../../lib/telefone";
import {
  acaoStatus, concordar, emojiEspecie, type Especie, formatarDuracao, formatarPreco, nomeCategoria, nomeStatus, type Pet, type StatusAgendamento,
} from "../../lib/tipos";

const mensagem = (x: unknown) => (x instanceof Error ? x.message : "Não deu para salvar agora.");
const quando = (inicio: string, fim: string) => {
  const [a, m, d] = inicio.slice(0, 10).split("-").map(Number);
  const dia = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(a, m - 1, d));
  return `${dia.charAt(0).toUpperCase() + dia.slice(1)}, ${inicio.slice(11)} às ${fim.slice(11)}`;
};

// ═══ Novo agendamento (recepção/admin) ═══════════════════════════════════
export function NovoAgendamento() {
  const navegar = useNavigate();
  const avisar = useAviso();
  const [params] = useSearchParams();
  const [busca, setBusca] = useState("");
  const [clientes, setClientes] = useState<ClienteResumo[]>([]);
  const [cliente, setCliente] = useState<ClienteResumo | null>(null);
  const [pets, setPets] = useState<Pet[]>([]);
  const [pet, setPet] = useState<Pet | null>(null);
  const [servicos, setServicos] = useState<ServicoCompleto[]>([]);
  const [servico, setServico] = useState<ServicoCompleto | null>(null);
  const [profissionais, setProfissionais] = useState<MembroEquipe[]>([]);
  const [profissionalId, setProfissionalId] = useState<string>(params.get("prof") ?? "");
  const [horario, setHorario] = useState<Escolha | null>(null);
  const [obs, setObs] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => { listarServicos().then(setServicos); profissionaisDaAgenda().then(setProfissionais); }, []);
  useEffect(() => {
    if (cliente) return;
    const t = setTimeout(() => listarClientes(busca).then((c) => setClientes(c.slice(0, 8))), 120);
    return () => clearTimeout(t);
  }, [busca, cliente]);
  useEffect(() => {
    if (!cliente) return;
    listarPets(cliente.id).then((p) => { setPets(p); if (p.length === 1) setPet(p[0]); });
  }, [cliente]);

  const habilitados = servico ? profissionais.filter((m) => servico.profissionais.includes(m.id)) : [];
  useEffect(() => { if (servico && profissionalId && !servico.profissionais.includes(profissionalId)) setProfissionalId(""); }, [servico]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setHorario(null), [pet, servico, profissionalId]);

  async function confirmar() {
    setErro(null);
    try {
      const a = await criarAgendamento({
        petId: pet!.id, servicoId: servico!.id, inicio: horario!.inicio,
        profissionalId: horario!.profissionalId || profissionalId || undefined, observacoes: obs, encaixe: horario!.encaixe,
      });
      avisar(`${pet!.nome} ${concordar("agendado", pet!.sexo)} para ${a.inicio.slice(11)}!`);
      navegar(`/equipe?data=${a.inicio.slice(0, 10)}`, { replace: true });
    } catch (x) {
      setErro(x instanceof DadoInvalido ? x.message : mensagem(x));
    }
  }

  const variacao = pet && servico ? variacaoPara(servico.variacoes, pet) : null;

  return (
    <div className="pilha estreita" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <Cabecalho titulo="Novo agendamento" voltar={() => navegar(-1)} />

      <section className="passo">
        <h2><span>1</span> Cliente e pet</h2>
        {cliente ? (
          <div className="pilha" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
            <div className="linha entre escolhido">
              <div><strong>{cliente.nome ?? "Sem nome"}</strong> <span className="suave pequeno">{exibirTelefone(cliente.telefone)}</span></div>
              <button className="link" onClick={() => { setCliente(null); setPet(null); setPets([]); }}>Trocar</button>
            </div>
            {pets.length === 0 ? (
              <p className="aviso pequeno">Este cliente não tem pets. <Link to={`/equipe/clientes/${cliente.id}/pets/novo`}>Cadastrar pet</Link></p>
            ) : (
              <div className="pilulas">
                {pets.map((p) => (
                  <label key={p.id} className={pet?.id === p.id ? "marcada" : ""}>
                    <input type="radio" name="pet" checked={pet?.id === p.id} onChange={() => setPet(p)} />
                    {emojiEspecie[p.especie]} {p.nome}
                  </label>
                ))}
              </div>
            )}
            {pet?.observacoes && <p className="aviso pequeno">⚠ {pet.observacoes}</p>}
          </div>
        ) : (
          <div className="pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
            <div className="campo busca">
              <label htmlFor="b" className="sr-only">Buscar cliente</label>
              <input id="b" type="search" autoFocus placeholder="Nome, telefone ou nome do pet…" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
            <div className="lista">
              {clientes.map((c) => (
                <button key={c.id} className="linha-lista" onClick={() => setCliente(c)}>
                  <div><strong>{c.nome ?? "Sem nome"}</strong><div className="suave pequeno">{exibirTelefone(c.telefone)}</div></div>
                  <div className="pequeno pets-resumo">{c.pets.join(", ")}</div>
                </button>
              ))}
            </div>
            <Link className="link" to="/equipe/clientes/novo">Cliente novo? Cadastrar</Link>
          </div>
        )}
      </section>

      {pet && (
        <section className="passo">
          <h2><span>2</span> Serviço</h2>
          <div className="lista">
            {servicos.map((s) => {
              const v = variacaoPara(s.variacoes, pet);
              return (
                <label key={s.id} className={`linha-lista opcao ${servico?.id === s.id ? "marcada" : ""} ${v ? "" : "inativo"}`}>
                  <input type="radio" name="servico" disabled={!v} checked={servico?.id === s.id} onChange={() => setServico(s)} />
                  <div style={{ flex: 1 }}>
                    <strong>{s.nome}</strong>
                    <div className="suave pequeno">{nomeCategoria[s.categoria]}{!s.agendavelOnline && " · só pela recepção"}</div>
                  </div>
                  <div className="pequeno" style={{ textAlign: "right" }}>
                    {v ? <><strong>{formatarPreco(v.precoCentavos)}</strong><div className="suave">{formatarDuracao(v.duracaoMin)}</div></> : <span className="suave">sem preço para este porte</span>}
                  </div>
                </label>
              );
            })}
          </div>
        </section>
      )}

      {pet && servico && (
        <section className="passo">
          <h2><span>3</span> Quando e com quem</h2>
          {habilitados.length > 1 && (
            <div className="pilulas">
              <label className={profissionalId === "" ? "marcada" : ""}>
                <input type="radio" name="prof" checked={profissionalId === ""} onChange={() => setProfissionalId("")} />Qualquer um
              </label>
              {habilitados.map((m) => (
                <label key={m.id} className={profissionalId === m.id ? "marcada" : ""}>
                  <input type="radio" name="prof" checked={profissionalId === m.id} onChange={() => setProfissionalId(m.id)} />{m.nome}
                </label>
              ))}
            </div>
          )}
          <SeletorHorario
            key={`${pet.id}-${servico.id}-${profissionalId}`}
            petId={pet.id} servicoId={servico.id} profissionalId={profissionalId || undefined} profissionais={profissionais}
            dataInicial={params.get("data") ?? hoje()} horaInicial={params.get("hora") ?? undefined}
            valor={horario} aoMudar={setHorario}
          />
        </section>
      )}

      {pet && servico && horario && (
        <section className="passo">
          <h2><span>4</span> Confirmar</h2>
          <div className="cartao contorno pilha" style={{ "--gap": "0.3rem" } as React.CSSProperties}>
            <strong>{emojiEspecie[pet.especie]} {pet.nome} · {servico.nome}</strong>
            <span>{quando(horario.inicio, horario.inicio.slice(0, 11) + somar(horario.inicio.slice(11), variacao!.duracaoMin))}</span>
            <span className="suave">{formatarPreco(variacao!.precoCentavos)}{horario.encaixe && " · encaixe"}</span>
          </div>
          <CampoTexto rotulo="Observações para a equipe" valor={obs} aoMudar={setObs} linhas={2} max={300} ajuda="Opcional. Ex.: vem buscar às 17h." />
          <ErroFormulario erro={erro} />
          <button className="botao largo" onClick={confirmar}>Confirmar agendamento</button>
        </section>
      )}
    </div>
  );
}

function somar(hhmm: string, min: number) {
  const t = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) + min;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

// ═══ Detalhe do atendimento ══════════════════════════════════════════════
export function DetalheAgendamento() {
  const { id } = useParams();
  const navegar = useNavigate();
  const avisar = useAviso();
  const { perfil } = useSessao();
  const [a, setA] = useState<(ItemAgenda & { eventos: EventoAgendamento[] }) | null | undefined>(undefined);
  const [equipe, setEquipe] = useState<MembroEquipe[]>([]);
  const [servicos, setServicos] = useState<ServicoCompleto[]>([]);
  const [remarcando, setRemarcando] = useState(false);
  const [nova, setNova] = useState<Escolha | null>(null);
  const [novoProf, setNovoProf] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);
  const recepcao = perfil?.tipo === "equipe" && perfil.papel !== "profissional";

  const [msgs, setMsgs] = useState<Mensagem[]>([]);
  useEffect(() => { obterAgendamento(id!).then(setA); mensagensDoAgendamento(id!).then(setMsgs); }, [id, versao]);
  useEffect(() => { listarEquipe().then(setEquipe); listarServicos(true).then(setServicos); }, []);

  if (a === undefined) return null;
  if (!a) return <Cabecalho titulo="Atendimento não encontrado" voltar={() => navegar("/equipe")} />;

  const proximos = PROXIMOS[a.status].filter((s) => recepcao || ["em_atendimento", "pronto", "finalizado"].includes(s));
  const principal = proximos.find((s) => !["cancelado", "faltou"].includes(s));
  const secundarios = proximos.filter((s) => s !== principal);
  // no remarcar, só quem faz este serviço
  const quemFaz = servicos.find((x) => x.id === a.servicoId)?.profissionais ?? [];
  const habilitados = equipe.filter((m) => m.ativo && quemFaz.includes(m.id));

  async function mudar(s: StatusAgendamento) {
    if ((s === "cancelado" || s === "faltou") && !confirm(`${acaoStatus[s]}: ${a!.pet.nome}, ${a!.inicio.slice(11)}?`)) return;
    setErro(null);
    try {
      await mudarStatus(a!.id, s);
      avisar(s === "pronto" ? `${a!.pet.nome} está ${concordar("pronto", a!.pet.sexo)}! O tutor recebeu o aviso no WhatsApp.` : s === "cancelado" ? "Cancelado. O tutor foi avisado no WhatsApp." : `Status: ${nomeStatus[s]}`);
      setVersao((v) => v + 1);
    } catch (x) {
      setErro(mensagem(x));
    }
  }

  async function salvarRemarcacao() {
    setErro(null);
    try {
      await remarcar(a!.id, { inicio: nova!.inicio, profissionalId: nova!.profissionalId || novoProf || undefined, encaixe: nova!.encaixe });
      avisar("Atendimento remarcado!");
      setRemarcando(false);
      setNova(null);
      setVersao((v) => v + 1);
    } catch (x) {
      setErro(mensagem(x));
    }
  }

  const whats = `https://wa.me/${a.tutor.telefone.replace(/\D/g, "")}`;

  return (
    <div className="pilha estreita" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <Cabecalho titulo={`${emojiEspecie[a.pet.especie as Especie]} ${a.pet.nome}`} voltar={() => navegar(`/equipe?data=${a.inicio.slice(0, 10)}`)} />
      <div className="linha" style={{ flexWrap: "wrap" }}>
        <span className={`selo-status st-${a.status}`}>{nomeStatus[a.status]}</span>
        {a.encaixe && <span className="selo">Encaixe</span>}
        <span className="selo">{a.origem === "app" ? "Marcado pelo app" : "Marcado pela recepção"}</span>
      </div>

      <section className="cartao pilha" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
        <div><div className="suave pequeno">Quando</div><strong>{quando(a.inicio, a.fim)}</strong></div>
        <div className="linha entre">
          <div><div className="suave pequeno">Serviço</div><strong>{a.servico.nome}</strong> <span className="suave">com {a.profissional.nome}</span></div>
          <strong>{formatarPreco(a.precoCentavos)}</strong>
        </div>
        {a.pet.observacoes && <p className="aviso pequeno">⚠ {a.pet.observacoes}</p>}
        {a.observacoes && <div><div className="suave pequeno">Observações</div>{a.observacoes}</div>}
        <div className="linha entre">
          <div>
            <div className="suave pequeno">Tutor</div>
            {recepcao ? <Link className="link-forte" to={`/equipe/clientes/${a.tutor.id}`}><strong>{a.tutor.nome ?? "Sem nome"}</strong></Link> : <strong>{a.tutor.nome ?? "Sem nome"}</strong>}
            <div className="suave pequeno">{exibirTelefone(a.tutor.telefone)}</div>
          </div>
          <a className="botao secundario pequeno" href={whats} target="_blank" rel="noreferrer">Chamar</a>
        </div>
      </section>

      <ErroFormulario erro={erro} />
      {(principal || secundarios.length > 0) && (
        <div className="pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
          {principal && <button className="botao largo" onClick={() => mudar(principal)}>{acaoStatus[principal]}</button>}
          <div className="linha" style={{ flexWrap: "wrap" }}>
            {secundarios.map((s) => (
              <button key={s} className={`botao pequeno ${s === "cancelado" || s === "faltou" ? "perigo" : "secundario"}`} onClick={() => mudar(s)}>{acaoStatus[s]}</button>
            ))}
            {recepcao && (a.status === "agendado" || a.status === "confirmado") && !remarcando && (
              <button className="botao secundario pequeno" onClick={() => { setRemarcando(true); setNovoProf(a.profissionalId); }}>Remarcar</button>
            )}
          </div>
        </div>
      )}

      {remarcando && (
        <section className="cartao pilha" style={{ "--gap": "1rem" } as React.CSSProperties}>
          <h2 className="titulo" style={{ fontSize: "1.2rem" }}>Remarcar</h2>
          <div className="pilulas">
            {habilitados.length > 1 && habilitados.map((m) => (
              <label key={m.id} className={novoProf === m.id ? "marcada" : ""}>
                <input type="radio" name="novo-prof" checked={novoProf === m.id} onChange={() => { setNovoProf(m.id); setNova(null); }} />{m.nome}
              </label>
            ))}
          </div>
          <SeletorHorario
            key={novoProf}
            petId={a.petId} servicoId={a.servicoId} profissionalId={novoProf || undefined} profissionais={equipe}
            dataInicial={a.inicio.slice(0, 10)} ignorarId={a.id} valor={nova} aoMudar={setNova}
          />
          <div className="linha">
            <button className="botao" disabled={!nova} onClick={salvarRemarcacao}>Salvar novo horário</button>
            <button className="botao secundario" onClick={() => { setRemarcando(false); setNova(null); setErro(null); }}>Desistir</button>
          </div>
        </section>
      )}

      {msgs.length > 0 && (
        <section className="pilha" style={{ "--gap": "0.5rem" } as React.CSSProperties}>
          <h2 className="titulo" style={{ fontSize: "1.2rem" }}>Mensagens para o tutor</h2>
          {msgs.map((m) => (
            <div key={m.id} className="cartao mensagem-registro">
              <div className="linha entre">
                <span className="suave pequeno">{nomeTipo[m.tipo]} · {new Date(m.criadaEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
                <SituacaoMensagem m={m} />
              </div>
              <p className="texto-msg">{m.texto}</p>
            </div>
          ))}
        </section>
      )}

      <section className="pilha" style={{ "--gap": "0.5rem" } as React.CSSProperties}>
        <h2 className="titulo" style={{ fontSize: "1.2rem" }}>Histórico</h2>
        <ol className="historico">
          {a.eventos.map((e) => (
            <li key={e.id}>
              <strong>{e.de === null ? "Agendado" : e.detalhe?.startsWith("remarcado") ? "Remarcado" : nomeStatus[e.para]}</strong>
              {e.detalhe && !e.detalhe.startsWith("remarcado") && <span className="suave"> · {e.detalhe}</span>}
              {e.detalhe?.startsWith("remarcado") && <span className="suave"> · {e.detalhe.replace("remarcado ", "")}</span>}
              <div className="suave pequeno">{new Date(e.em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} · {e.porNome}</div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
