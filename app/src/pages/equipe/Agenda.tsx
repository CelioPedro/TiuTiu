import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAviso } from "../../components/Aviso";
import {
  agora, type Bloqueio, diaDaSemana, hoje, type ItemAgenda, listarAgenda, listarBloqueios, profissionaisDaAgenda,
  removerBloqueio, resumoDoDia,
} from "../../lib/agenda";
import { listarHorarios, type HorarioDia, type MembroEquipe } from "../../lib/dados";
import { useSessao } from "../../lib/sessao";
import { emojiEspecie, type Especie, formatarPreco, nomeStatus } from "../../lib/tipos";

const PX_POR_MIN = 1.1;
const minutos = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const hora = (dataHora: string) => dataHora.slice(11, 16);

function somarDias(data: string, n: number) {
  const [a, m, d] = data.split("-").map(Number);
  const x = new Date(a, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}
function rotuloData(data: string, opcoes: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  const [a, m, d] = data.split("-").map(Number);
  const t = new Intl.DateTimeFormat("pt-BR", opcoes).format(new Date(a, m - 1, d));
  return t.charAt(0).toUpperCase() + t.slice(1);
}
/** Segunda-feira da semana da data. */
const inicioSemana = (data: string) => somarDias(data, -((diaDaSemana(data) + 6) % 7));

export function Agenda() {
  const { perfil } = useSessao();
  const [params, setParams] = useSearchParams();
  const data = params.get("data") ?? hoje();
  const visao = params.get("visao") === "semana" ? "semana" : "dia";
  const podeMarcar = perfil?.tipo === "equipe" && perfil.papel !== "profissional";
  const ir = (novo: Record<string, string>) => setParams({ data, visao, ...novo }, { replace: true });
  const passo = visao === "semana" ? 7 : 1;

  return (
    <div className="pilha agenda" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <div className="agenda-topo">
        <div className="pilha" style={{ "--gap": "0.35rem" } as React.CSSProperties}>
          <span className="suave">{visao === "semana" ? `Semana de ${rotuloData(inicioSemana(data), { day: "numeric", month: "long" })}` : rotuloData(data)}</span>
          <h1>{visao === "semana" ? "Semana" : data === hoje() ? <>Agenda de <span className="laranja">hoje</span></> : "Agenda"}</h1>
        </div>
        {podeMarcar && (
          <div className="linha acoes-topo">
            <Link className="botao secundario pequeno" to={`/equipe/bloqueios/novo?data=${data}`}>Bloquear horário</Link>
            <Link className="botao pequeno" to={`/equipe/agendamentos/novo?data=${data}`}>+ Agendar</Link>
          </div>
        )}
      </div>

      <div className="linha entre barra-agenda">
        <div className="linha navegar-dias">
          <button className="voltar" aria-label={visao === "semana" ? "Semana anterior" : "Dia anterior"} onClick={() => ir({ data: somarDias(data, -passo) })}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button className="botao secundario pequeno" disabled={data === hoje()} onClick={() => ir({ data: hoje() })}>Hoje</button>
          <button className="voltar" aria-label={visao === "semana" ? "Próxima semana" : "Próximo dia"} onClick={() => ir({ data: somarDias(data, passo) })}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          <input type="date" className="escolher-dia" aria-label="Ir para o dia" value={data} onChange={(e) => e.target.value && ir({ data: e.target.value })} />
        </div>
        <div className="abas-pagina" role="tablist" aria-label="Visão">
          <button role="tab" aria-selected={visao === "dia"} className={visao === "dia" ? "ativa" : ""} onClick={() => ir({ visao: "dia" })}>Dia</button>
          <button role="tab" aria-selected={visao === "semana"} className={visao === "semana" ? "ativa" : ""} onClick={() => ir({ visao: "semana" })}>Semana</button>
        </div>
      </div>

      {visao === "dia" ? <VisaoDia data={data} podeMarcar={podeMarcar} /> : <VisaoSemana data={data} aoEscolherDia={(d) => ir({ data: d, visao: "dia" })} />}
    </div>
  );
}

function Resumo({ data }: { data: string }) {
  const [r, setR] = useState<Awaited<ReturnType<typeof resumoDoDia>> | null>(null);
  useEffect(() => { resumoDoDia(data).then(setR, () => setR(null)); }, [data]);
  if (!r) return null;
  return (
    <div className="resumo-dia" aria-label="Resumo do dia">
      <span><strong>{r.total}</strong> atendimentos</span>
      <span><strong>{r.aguardando}</strong> a chegar</span>
      <span><strong>{r.naClinica}</strong> na clínica</span>
      <span><strong>{r.finalizados}</strong> finalizados</span>
      {r.faltas > 0 && <span><strong>{r.faltas}</strong> faltas</span>}
      <span className="previsto">{formatarPreco(r.previstoCentavos)} previstos</span>
    </div>
  );
}

function VisaoDia({ data, podeMarcar }: { data: string; podeMarcar: boolean }) {
  const navegar = useNavigate();
  const avisar = useAviso();
  const [profissionais, setProfissionais] = useState<MembroEquipe[]>([]);
  const [itens, setItens] = useState<ItemAgenda[]>([]);
  const [bloqueios, setBloqueios] = useState<Bloqueio[]>([]);
  const [horarios, setHorarios] = useState<HorarioDia[]>([]);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    profissionaisDaAgenda().then(setProfissionais);
    listarHorarios().then(setHorarios);
  }, []);
  useEffect(() => {
    listarAgenda(data, data).then(setItens);
    listarBloqueios(data, data).then(setBloqueios);
  }, [data, versao]);

  const h = horarios.find((x) => x.dia === diaDaSemana(data));
  // a grade cobre o horário de funcionamento e qualquer atendimento/encaixe fora dele
  const [ini, fim] = useMemo(() => {
    let a = h?.abre ? minutos(h.abre) : 8 * 60;
    let b = h?.fecha ? minutos(h.fecha) : 20 * 60;
    for (const i of itens) { a = Math.min(a, minutos(hora(i.inicio))); b = Math.max(b, minutos(hora(i.fim))); }
    return [Math.floor(a / 60) * 60, Math.ceil(b / 60) * 60];
  }, [h, itens]);
  const altura = (fim - ini) * PX_POR_MIN;
  const y = (dataHora: string) => (minutos(hora(dataHora)) - ini) * PX_POR_MIN;
  const agoraMin = data === hoje() ? minutos(agora().slice(11)) : null;

  function clicarVazio(membroId: string, e: React.MouseEvent<HTMLDivElement>) {
    if (!podeMarcar || e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    const min = Math.floor(((e.clientY - r.top) / PX_POR_MIN + ini) / 15) * 15;
    const hhmm = `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
    navegar(`/equipe/agendamentos/novo?data=${data}&hora=${hhmm}&prof=${membroId}`);
  }

  async function tirarBloqueio(b: Bloqueio) {
    if (!podeMarcar) return;
    if (!confirm(`Remover o bloqueio "${b.motivo}" (${hora(b.inicio)}–${hora(b.fim)})?`)) return;
    await removerBloqueio(b.id);
    avisar("Bloqueio removido.");
    setVersao((v) => v + 1);
  }

  return (
    <div className="pilha" style={{ "--gap": "1rem" } as React.CSSProperties}>
      {podeMarcar && <Resumo data={data} />}
      {!h?.abre && <p className="aviso">A clínica não abre neste dia{itens.length ? ", mas há encaixes marcados" : ""}.</p>}
      <div className="grade-dia" style={{ "--colunas": profissionais.length } as React.CSSProperties}>
        <div className="grade-cabeca">
          <span />
          {profissionais.map((m) => (
            <span key={m.id}><strong>{m.nome}</strong><small>{m.especialidades.join(", ")}</small></span>
          ))}
        </div>
        <div className="grade-corpo" style={{ height: altura }}>
          <div className="grade-horas">
            {Array.from({ length: (fim - ini) / 60 }, (_, i) => (
              <span key={i} style={{ top: i * 60 * PX_POR_MIN }}>{String((ini / 60 + i)).padStart(2, "0")}:00</span>
            ))}
          </div>
          {profissionais.map((m) => (
            <div key={m.id} className={`grade-coluna ${podeMarcar ? "marcavel" : ""}`} onClick={(e) => clicarVazio(m.id, e)} title={podeMarcar ? "Clique num espaço vazio para agendar" : undefined}>
              {h?.abre && (
                <>
                  <div className="fora" style={{ top: 0, height: Math.max(0, (minutos(h.abre) - ini) * PX_POR_MIN) }} />
                  <div className="fora" style={{ top: (minutos(h.fecha!) - ini) * PX_POR_MIN, bottom: 0 }} />
                </>
              )}
              {bloqueios.filter((b) => b.membroId === m.id || b.membroId === null).map((b) => {
                const top = Math.max(0, b.inicio.slice(0, 10) < data ? 0 : y(b.inicio));
                const base = b.fim.slice(0, 10) > data ? altura : y(b.fim);
                return (
                  <button key={b.id} className="bloqueio" style={{ top, height: Math.max(18, base - top) }} onClick={() => tirarBloqueio(b)} disabled={!podeMarcar} title={podeMarcar ? "Remover bloqueio" : b.motivo}>
                    {b.motivo}
                  </button>
                );
              })}
              {itens.filter((i) => i.profissionalId === m.id).map((i) => (
                <Link
                  key={i.id} to={`/equipe/agendamentos/${i.id}`}
                  className={`atendimento st-${i.status} ${minutos(hora(i.fim)) - minutos(hora(i.inicio)) <= 30 ? "curto" : ""}`}
                  style={{ top: y(i.inicio), height: Math.max(24, y(i.fim) - y(i.inicio) - 2) }}
                >
                  <span className="quando">{hora(i.inicio)}{minutos(hora(i.fim)) - minutos(hora(i.inicio)) > 30 && `–${hora(i.fim)}`}{i.encaixe && " · encaixe"}</span>
                  <strong>{emojiEspecie[i.pet.especie as Especie]} {i.pet.nome}{i.pet.observacoes && <span className="alerta" title={i.pet.observacoes}> ⚠</span>}</strong>
                  <span className="oque">{i.servico.nome}</span>
                  <span className="status">{nomeStatus[i.status]}</span>
                </Link>
              ))}
              {agoraMin !== null && agoraMin >= ini && agoraMin <= fim && <div className="agora" style={{ top: (agoraMin - ini) * PX_POR_MIN }} aria-hidden />}
            </div>
          ))}
        </div>
      </div>
      {profissionais.length === 0 && <p className="cartao vazio">Ninguém da equipe faz serviços ainda. Configure em Configurações → Serviços.</p>}
    </div>
  );
}

function VisaoSemana({ data, aoEscolherDia }: { data: string; aoEscolherDia: (d: string) => void }) {
  const seg = inicioSemana(data);
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(seg, i));
  const [itens, setItens] = useState<ItemAgenda[]>([]);
  const [bloqueios, setBloqueios] = useState<Bloqueio[]>([]);
  const [horarios, setHorarios] = useState<HorarioDia[]>([]);
  useEffect(() => { listarHorarios().then(setHorarios); }, []);
  useEffect(() => {
    listarAgenda(dias[0], dias[6]).then(setItens);
    listarBloqueios(dias[0], dias[6]).then(setBloqueios);
  }, [dias[0]]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="grade-semana">
      {dias.map((d) => {
        const doDia = itens.filter((i) => i.inicio.startsWith(d));
        const aberto = horarios.find((x) => x.dia === diaDaSemana(d))?.abre;
        const bl = bloqueios.filter((b) => b.inicio.slice(0, 10) <= d && b.fim.slice(0, 10) >= d);
        const ativos = doDia.filter((i) => i.status !== "cancelado" && i.status !== "faltou").length;
        return (
          <section key={d} className={`dia-semana ${d === hoje() ? "hoje" : ""} ${aberto ? "" : "fechado"}`}>
            <button className="dia-cabeca" onClick={() => aoEscolherDia(d)}>
              <span>{rotuloData(d, { weekday: "short" }).replace(".", "")}</span>
              <strong>{d.slice(8)}</strong>
              <small>{aberto ? `${ativos} ${ativos === 1 ? "atendimento" : "atendimentos"}` : "fechado"}</small>
            </button>
            {bl.map((b) => <div key={b.id} className="mini bloqueio-mini">⛔ {b.motivo}</div>)}
            {doDia.map((i) => (
              <Link key={i.id} to={`/equipe/agendamentos/${i.id}`} className={`mini st-${i.status}`}>
                <span>{hora(i.inicio)}</span> {i.pet.nome} <small>· {i.servico.nome}</small>
              </Link>
            ))}
          </section>
        );
      })}
    </div>
  );
}
