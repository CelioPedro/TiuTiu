import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAviso } from "../../components/Aviso";
import { Cabecalho, Campo, CampoTexto, Chave, ErroFormulario, Escolha } from "../../components/Campos";
import {
  type Clinica, DadoInvalido, dadosClinica, type HorarioDia, listarEquipe, listarHorarios, listarServicos, type MembroEquipe,
  obterServico, salvarClinica, salvarHorarios, salvarMembro, salvarServico, type ServicoCompleto, type ServicoEntrada,
} from "../../lib/dados";
import { lerRegras, salvarRegras } from "../../lib/agenda";
import { lerModelos, MODELOS_PADRAO, montarTexto, nomeTipo, salvarModelos, type TipoMensagem, VARIAVEIS } from "../../lib/mensagens";
import { exibirTelefone, mascararTelefone } from "../../lib/telefone";
import {
  type CategoriaServico, formatarDuracao, formatarPreco, lerPreco, nomeCategoria, nomeDia, nomePapel, nomePelagem, nomePorte,
  type PapelEquipe, type Pelagem, type Porte, PORTES,
} from "../../lib/tipos";

const mensagem = (x: unknown) => (x instanceof DadoInvalido ? x.message : "Não deu para salvar agora.");

const ABAS = [
  { id: "servicos", rotulo: "Serviços" },
  { id: "equipe", rotulo: "Equipe" },
  { id: "horarios", rotulo: "Horários" },
  { id: "regras", rotulo: "Regras" },
  { id: "mensagens", rotulo: "Mensagens" },
  { id: "clinica", rotulo: "Clínica" },
] as const;

export function Configuracoes() {
  const [params, setParams] = useSearchParams();
  const aba = ABAS.find((a) => a.id === params.get("aba"))?.id ?? "servicos";
  return (
    <div className="pilha" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <Cabecalho titulo="Configurações" />
      <div className="abas-pagina" role="tablist">
        {ABAS.map((a) => (
          <button key={a.id} role="tab" aria-selected={aba === a.id} className={aba === a.id ? "ativa" : ""} onClick={() => setParams({ aba: a.id }, { replace: true })}>
            {a.rotulo}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {aba === "servicos" && <AbaServicos />}
        {aba === "equipe" && <AbaEquipe />}
        {aba === "horarios" && <AbaHorarios />}
        {aba === "regras" && <AbaRegras />}
        {aba === "mensagens" && <AbaMensagens />}
        {aba === "clinica" && <AbaClinica />}
      </div>
    </div>
  );
}

// ─── Serviços ───
function faixa(valores: number[], fmt: (n: number) => string) {
  const min = Math.min(...valores), max = Math.max(...valores);
  return min === max ? fmt(min) : `${fmt(min)} a ${fmt(max)}`;
}

function AbaServicos() {
  const [servicos, setServicos] = useState<ServicoCompleto[]>([]);
  useEffect(() => { listarServicos(true).then(setServicos); }, []);
  const categorias = (["clinica", "estetica", "hotel"] as CategoriaServico[]).filter((c) => servicos.some((s) => s.categoria === c));
  return (
    <div className="pilha" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <div className="linha entre">
        <p className="suave">Duração e preço de cada serviço, por porte e pelagem. É daqui que sai o horário livre e o preço no agendamento.</p>
        <Link className="botao pequeno" to="/equipe/config/servicos/novo">+ Novo serviço</Link>
      </div>
      {categorias.map((c) => (
        <section key={c} className="pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
          <h2 className="titulo" style={{ fontSize: "1.2rem" }}>{nomeCategoria[c]}</h2>
          <div className="lista">
            {servicos.filter((s) => s.categoria === c).map((s) => (
              <Link key={s.id} to={`/equipe/config/servicos/${s.id}`} className={`linha-lista ${s.ativo ? "" : "inativo"}`}>
                <div>
                  <strong>{s.nome}</strong>
                  <div className="suave pequeno">
                    {faixa(s.variacoes.map((v) => v.precoCentavos), formatarPreco)} · {faixa(s.variacoes.map((v) => v.duracaoMin), formatarDuracao)}
                  </div>
                </div>
                <div className="etiquetas">
                  {!s.ativo && <span className="selo">Inativo</span>}
                  {s.ativo && !s.agendavelOnline && <span className="selo">Só pela recepção</span>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

type Modo = "unica" | "porte" | "portePelagem";
type Celula = { duracao: string; preco: string };
const chave = (porte: Porte | null, pelagem: Pelagem | null) => `${porte}|${pelagem}`;

function linhasDoModo(modo: Modo): { porte: Porte | null; pelagem: Pelagem | null; rotulo: string }[] {
  if (modo === "unica") return [{ porte: null, pelagem: null, rotulo: "Qualquer pet" }];
  if (modo === "porte") return PORTES.map((p) => ({ porte: p, pelagem: null, rotulo: nomePorte[p] }));
  return PORTES.flatMap((p) => (["curta", "longa"] as const).map((pel) => ({ porte: p, pelagem: pel, rotulo: `${nomePorte[p]} · ${nomePelagem[pel].toLowerCase()}` })));
}

export function EditarServico() {
  const { id } = useParams();
  const navegar = useNavigate();
  const avisar = useAviso();
  const [equipe, setEquipe] = useState<MembroEquipe[]>([]);
  const [s, setS] = useState<Omit<ServicoEntrada, "variacoes"> | null>(null);
  const [modo, setModo] = useState<Modo>("unica");
  const [tabela, setTabela] = useState<Record<string, Celula>>({});
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    listarEquipe().then(setEquipe);
    if (!id) {
      setS({ nome: "", descricao: "", categoria: "estetica", agendavelOnline: true, escolheProfissional: false, ativo: true, profissionais: [] });
      return;
    }
    obterServico(id).then((x) => {
      if (!x) return;
      const { variacoes, ...resto } = x;
      setS(resto);
      setModo(variacoes.some((v) => v.pelagem) ? "portePelagem" : variacoes.some((v) => v.porte) ? "porte" : "unica");
      setTabela(Object.fromEntries(variacoes.map((v) => [chave(v.porte, v.pelagem), { duracao: String(v.duracaoMin), preco: (v.precoCentavos / 100).toFixed(2).replace(".", ",") }])));
    });
  }, [id]);

  if (!s) return null;
  const muda = <K extends keyof typeof s>(k: K, v: (typeof s)[K]) => setS({ ...s, [k]: v });
  const linhas = linhasDoModo(modo);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const variacoes = [];
    for (const l of linhas) {
      const c = tabela[chave(l.porte, l.pelagem)];
      if (!c?.duracao && !c?.preco) continue;   // linha vazia: esse porte não é atendido
      const precoCentavos = lerPreco(c.preco ?? "");
      const duracaoMin = Number(c.duracao);
      if (precoCentavos === null || !c.duracao) return setErro(`Preencha duração e preço de "${l.rotulo}" (ou deixe a linha toda vazia).`);
      variacoes.push({ porte: l.porte, pelagem: l.pelagem, duracaoMin, precoCentavos });
    }
    try {
      await salvarServico({ ...s!, variacoes });
      avisar("Serviço salvo!");
      navegar("/equipe/config?aba=servicos", { replace: true });
    } catch (x) {
      setErro(mensagem(x));
    }
  }

  return (
    <form className="pilha estreita formulario" onSubmit={enviar} noValidate>
      <Cabecalho titulo={id ? s.nome || "Serviço" : "Novo serviço"} voltar={() => navegar("/equipe/config?aba=servicos")} />
      <Campo rotulo="Nome" value={s.nome} onChange={(e) => muda("nome", e.target.value)} maxLength={60} />
      <CampoTexto rotulo="Descrição" ajuda="Aparece para o cliente na hora de agendar." valor={s.descricao} aoMudar={(v) => muda("descricao", v)} linhas={2} max={200} />
      <Escolha rotulo="Categoria" opcoes={(["clinica", "estetica", "hotel"] as const).map((c) => ({ valor: c, rotulo: nomeCategoria[c] }))} valor={s.categoria} aoMudar={(v) => v && muda("categoria", v)} />

      <fieldset className="escolha">
        <legend>Duração e preço</legend>
        <div className="pilulas">
          {([["unica", "Igual para todos"], ["porte", "Por porte"], ["portePelagem", "Por porte e pelagem"]] as const).map(([m, r]) => (
            <label key={m} className={modo === m ? "marcada" : ""}>
              <input type="radio" name="modo" checked={modo === m} onChange={() => setModo(m)} />{r}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="tabela-precos" role="table" aria-label="Duração e preço">
        <div role="row" className="cabeca"><span role="columnheader">Pet</span><span role="columnheader">Minutos</span><span role="columnheader">Preço (R$)</span></div>
        {linhas.map((l) => {
          const k = chave(l.porte, l.pelagem);
          const c = tabela[k] ?? { duracao: "", preco: "" };
          const set = (campo: keyof Celula, v: string) => setTabela({ ...tabela, [k]: { ...c, [campo]: v } });
          return (
            <div role="row" key={k}>
              <span role="cell">{l.rotulo}</span>
              <span role="cell"><input inputMode="numeric" aria-label={`Minutos — ${l.rotulo}`} value={c.duracao} onChange={(e) => set("duracao", e.target.value.replace(/\D/g, ""))} placeholder="—" /></span>
              <span role="cell"><input inputMode="decimal" aria-label={`Preço — ${l.rotulo}`} value={c.preco} onChange={(e) => set("preco", e.target.value.replace(/[^\d,]/g, ""))} placeholder="—" /></span>
            </div>
          );
        })}
      </div>
      <p className="ajuda">Linha vazia = esse porte não é atendido neste serviço.</p>

      <Chave rotulo="Cliente agenda pelo app" ajuda="Desligado: só a recepção marca (ex.: cirurgias)." marcado={s.agendavelOnline} aoMudar={(v) => muda("agendavelOnline", v)} />
      <Chave rotulo="Cliente escolhe o profissional" marcado={s.escolheProfissional} aoMudar={(v) => muda("escolheProfissional", v)} />
      <fieldset className="escolha">
        <legend>Quem faz</legend>
        <div className="marcaveis">
          {equipe.filter((m) => m.ativo && m.papel !== "recepcao").map((m) => (
            <label key={m.id}>
              <input
                type="checkbox" checked={s.profissionais.includes(m.id)}
                onChange={(e) => muda("profissionais", e.target.checked ? [...s.profissionais, m.id] : s.profissionais.filter((x) => x !== m.id))}
              />
              {m.nome} <span className="suave pequeno">{m.especialidades.join(", ")}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Chave rotulo="Serviço ativo" ajuda="Desligado: some do app e da agenda, mas o histórico continua." marcado={s.ativo} aoMudar={(v) => muda("ativo", v)} />
      <ErroFormulario erro={erro} />
      <button className="botao">Salvar serviço</button>
    </form>
  );
}

// ─── Equipe ───
function AbaEquipe() {
  const [equipe, setEquipe] = useState<MembroEquipe[]>([]);
  useEffect(() => { listarEquipe().then(setEquipe); }, []);
  return (
    <div className="pilha">
      <div className="linha entre">
        <p className="suave">Cada pessoa entra no app com o próprio WhatsApp e vê o que a função permite.</p>
        <Link className="botao pequeno" to="/equipe/config/equipe/novo">+ Adicionar pessoa</Link>
      </div>
      <div className="lista">
        {equipe.map((m) => (
          <Link key={m.id} to={`/equipe/config/equipe/${m.id}`} className={`linha-lista ${m.ativo ? "" : "inativo"}`}>
            <div>
              <strong>{m.nome}</strong>
              <div className="suave pequeno">{exibirTelefone(m.telefone)}{m.especialidades.length ? ` · ${m.especialidades.join(", ")}` : ""}</div>
            </div>
            <div className="etiquetas">
              <span className="selo">{nomePapel[m.papel]}</span>
              {!m.ativo && <span className="selo">Sem acesso</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

const DESCRICAO_PAPEL: Record<PapelEquipe, string> = {
  recepcao: "Agenda de todos, clientes e pets.",
  profissional: "A própria agenda e o status dos atendimentos.",
  admin: "Tudo, inclusive serviços, preços, equipe e horários.",
};

export function EditarMembro() {
  const { id } = useParams();
  const navegar = useNavigate();
  const avisar = useAviso();
  const [m, setM] = useState<(Omit<MembroEquipe, "id"> & { id?: string }) | null>(null);
  const [especialidades, setEspecialidades] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return setM({ nome: "", telefone: "", papel: "profissional", especialidades: [], ativo: true });
    listarEquipe().then((lista) => {
      const x = lista.find((y) => y.id === id);
      if (x) { setM({ ...x, telefone: exibirTelefone(x.telefone) }); setEspecialidades(x.especialidades.join(", ")); }
    });
  }, [id]);

  if (!m) return null;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      await salvarMembro({ ...m!, especialidades: especialidades.split(",") });
      avisar("Equipe atualizada!");
      navegar("/equipe/config?aba=equipe", { replace: true });
    } catch (x) {
      setErro(mensagem(x));
    }
  }

  return (
    <form className="pilha estreita formulario" onSubmit={enviar} noValidate>
      <Cabecalho titulo={id ? m.nome : "Nova pessoa"} voltar={() => navegar("/equipe/config?aba=equipe")} />
      <Campo rotulo="Nome" value={m.nome} onChange={(e) => setM({ ...m, nome: e.target.value })} maxLength={60} />
      <Campo rotulo="WhatsApp" type="tel" inputMode="tel" value={m.telefone} onChange={(e) => setM({ ...m, telefone: mascararTelefone(e.target.value) })} ajuda="É com este número que a pessoa entra no painel." />
      <Escolha rotulo="Função" opcoes={(["recepcao", "profissional", "admin"] as const).map((p) => ({ valor: p, rotulo: nomePapel[p] }))} valor={m.papel} aoMudar={(v) => v && setM({ ...m, papel: v })} />
      <p className="ajuda" style={{ marginTop: "-0.5rem" }}>{DESCRICAO_PAPEL[m.papel]}</p>
      <Campo rotulo="Especialidades" ajuda="Separadas por vírgula. Ex.: tosador, banhista." value={especialidades} onChange={(e) => setEspecialidades(e.target.value)} />
      <Chave rotulo="Acesso liberado" ajuda="Desligado: a pessoa deixa de entrar no painel na hora." marcado={m.ativo} aoMudar={(v) => setM({ ...m, ativo: v })} />
      <ErroFormulario erro={erro} />
      <button className="botao">Salvar</button>
    </form>
  );
}

// ─── Horários ───
function AbaHorarios() {
  const avisar = useAviso();
  const [h, setH] = useState<HorarioDia[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => { listarHorarios().then(setH); }, []);
  const muda = (dia: number, x: Partial<HorarioDia>) => setH(h.map((d) => (d.dia === dia ? { ...d, ...x } : d)));
  const ordem = [1, 2, 3, 4, 5, 6, 0];   // começa na segunda

  async function salvar() {
    setErro(null);
    try { await salvarHorarios(h); avisar("Horários salvos!"); } catch (x) { setErro(mensagem(x)); }
  }

  return (
    <div className="pilha estreita">
      <p className="suave">Os horários livres do agendamento respeitam estes horários.</p>
      <div className="lista horarios">
        {ordem.map((dia) => h.find((d) => d.dia === dia)).filter(Boolean).map((d) => (
          <div key={d!.dia} className="linha-lista">
            <strong style={{ minWidth: 80 }}>{nomeDia[d!.dia]}</strong>
            {d!.abre ? (
              <span className="linha">
                <input type="time" aria-label={`${nomeDia[d!.dia]}: abre`} value={d!.abre} onChange={(e) => muda(d!.dia, { abre: e.target.value })} />
                <span className="suave">às</span>
                <input type="time" aria-label={`${nomeDia[d!.dia]}: fecha`} value={d!.fecha!} onChange={(e) => muda(d!.dia, { fecha: e.target.value })} />
              </span>
            ) : <span className="suave">Fechado</span>}
            <label className="linha pequeno">
              <input type="checkbox" checked={Boolean(d!.abre)} onChange={(e) => muda(d!.dia, e.target.checked ? { abre: "08:00", fecha: "18:00" } : { abre: null, fecha: null })} />
              Aberto
            </label>
          </div>
        ))}
      </div>
      <ErroFormulario erro={erro} />
      <button className="botao" onClick={salvar}>Salvar horários</button>
    </div>
  );
}

// ─── Regras do agendamento ───
function AbaRegras() {
  const avisar = useAviso();
  const [r, setR] = useState<{ intervaloMin: string; antecedenciaMinHoras: string; limiteCancelamentoHoras: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    lerRegras().then((x) => setR({ intervaloMin: String(x.intervaloMin), antecedenciaMinHoras: String(x.antecedenciaMinHoras), limiteCancelamentoHoras: String(x.limiteCancelamentoHoras) }));
  }, []);
  if (!r) return null;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      await salvarRegras({ intervaloMin: Number(r!.intervaloMin), antecedenciaMinHoras: Number(r!.antecedenciaMinHoras), limiteCancelamentoHoras: Number(r!.limiteCancelamentoHoras) });
      avisar("Regras salvas!");
    } catch (x) { setErro(mensagem(x)); }
  }
  const num = (v: string) => v.replace(/\D/g, "").slice(0, 3);

  return (
    <form className="pilha estreita formulario" onSubmit={enviar} noValidate>
      <Campo rotulo="Intervalo entre atendimentos (minutos)" inputMode="numeric" value={r.intervaloMin} onChange={(e) => setR({ ...r, intervaloMin: num(e.target.value) })}
        ajuda="Folga do profissional entre um atendimento e outro, para limpar a mesa e preparar o próximo. O encaixe da recepção ignora." />
      <Campo rotulo="Antecedência mínima para agendar pelo app (horas)" inputMode="numeric" value={r.antecedenciaMinHoras} onChange={(e) => setR({ ...r, antecedenciaMinHoras: num(e.target.value) })}
        ajuda="Com 2, quem abre o app às 10h vê horários a partir do meio-dia. Antes disso, só pela recepção." />
      <Campo rotulo="Prazo para o cliente remarcar ou cancelar pelo app (horas antes)" inputMode="numeric" value={r.limiteCancelamentoHoras} onChange={(e) => setR({ ...r, limiteCancelamentoHoras: num(e.target.value) })}
        ajuda="Depois disso, o app pede para falar com a clínica pelo WhatsApp." />
      <ErroFormulario erro={erro} />
      <button className="botao">Salvar regras</button>
    </form>
  );
}

// ─── Textos das mensagens de WhatsApp ───
const EXEMPLO: Record<string, string> = {
  tutor: "Mariana", pet: "Thor", servico: "Banho", data: "terça, 8/12", quando: "amanhã", hora: "09:00",
  clinica: "TIU 26", link: "https://app.tiu26.com.br/app/agenda/…", pronto: "pronto", codigo: "123456",
};
const ORDEM_TIPOS: TipoMensagem[] = ["confirmacao", "lembrete", "remarcado", "pronto", "cancelado", "codigo"];

function AbaMensagens() {
  const avisar = useAviso();
  const [m, setM] = useState<Record<TipoMensagem, string> | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => { lerModelos().then(setM); }, []);
  if (!m) return null;

  async function salvar() {
    setErro(null);
    try { await salvarModelos(m!); avisar("Textos salvos!"); } catch (x) { setErro(mensagem(x)); }
  }

  return (
    <div className="pilha estreita" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <p className="suave">
        Os textos que o sistema manda no WhatsApp. As palavras entre chaves são trocadas na hora: {"{pet}"} vira o nome do pet, e assim por diante.
        No sistema real, a Meta precisa aprovar cada texto antes do primeiro envio (leva de minutos a 1 dia).
      </p>
      {ORDEM_TIPOS.map((t) => (
        <section key={t} className="cartao pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
          <div className="linha entre">
            <h3 className="titulo" style={{ fontSize: "1.1rem" }}>{nomeTipo[t]}</h3>
            {m[t] !== MODELOS_PADRAO[t] && <button type="button" className="link" onClick={() => setM({ ...m, [t]: MODELOS_PADRAO[t] })}>Voltar ao padrão</button>}
          </div>
          <CampoTexto rotulo="Texto" valor={m[t]} aoMudar={(v) => setM({ ...m, [t]: v })} linhas={3} max={600}
            ajuda={`Pode usar: ${VARIAVEIS[t].map((v) => `{${v}}`).join(" ")}`} />
          <div className="previa-whats" aria-label="Prévia">
            <span className="suave pequeno">Prévia</span>
            <p>{montarTexto(m[t], EXEMPLO)}</p>
            {t === "lembrete" && <div className="whats-botoes estatico"><span>Confirmo</span><span>Preciso remarcar</span></div>}
          </div>
        </section>
      ))}
      <ErroFormulario erro={erro} />
      <button className="botao" onClick={salvar}>Salvar textos</button>
    </div>
  );
}

// ─── Clínica ───
function AbaClinica() {
  const avisar = useAviso();
  const [c, setC] = useState<Clinica | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => { dadosClinica().then((x) => setC({ ...x, telefone: exibirTelefone(x.telefone), whatsapp: exibirTelefone(x.whatsapp) })); }, []);
  if (!c) return null;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try { await salvarClinica(c!); avisar("Dados da clínica salvos!"); } catch (x) { setErro(mensagem(x)); }
  }

  return (
    <form className="pilha estreita formulario" onSubmit={enviar} noValidate>
      <Campo rotulo="Nome" value={c.nome} onChange={(e) => setC({ ...c, nome: e.target.value })} />
      <Campo rotulo="Telefone" type="tel" value={c.telefone} onChange={(e) => setC({ ...c, telefone: mascararTelefone(e.target.value) })} />
      <Campo rotulo="WhatsApp" type="tel" value={c.whatsapp} onChange={(e) => setC({ ...c, whatsapp: mascararTelefone(e.target.value) })} ajuda="Para onde vai o botão “é urgente? fale agora”." />
      <Campo rotulo="Endereço" value={c.endereco} onChange={(e) => setC({ ...c, endereco: e.target.value })} />
      <ErroFormulario erro={erro} />
      <button className="botao">Salvar</button>
    </form>
  );
}
