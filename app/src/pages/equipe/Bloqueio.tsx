import { type FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAviso } from "../../components/Aviso";
import { Cabecalho, Campo, Chave, ErroFormulario } from "../../components/Campos";
import { criarBloqueio, hoje, profissionaisDaAgenda } from "../../lib/agenda";
import type { MembroEquipe } from "../../lib/dados";

/** Folga, feriado, reunião, dedetização… de um profissional ou da clínica toda. */
export function NovoBloqueio() {
  const navegar = useNavigate();
  const avisar = useAviso();
  const [params] = useSearchParams();
  const [profissionais, setProfissionais] = useState<MembroEquipe[]>([]);
  const [membroId, setMembroId] = useState<string>("");
  const [data, setData] = useState(params.get("data") ?? hoje());
  const [diaTodo, setDiaTodo] = useState(false);
  const [inicio, setInicio] = useState("12:00");
  const [fim, setFim] = useState("13:00");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => { profissionaisDaAgenda().then(setProfissionais); }, []);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      const r = await criarBloqueio({
        membroId: membroId || null, motivo,
        inicio: `${data}T${diaTodo ? "00:00" : inicio}`, fim: `${data}T${diaTodo ? "23:59" : fim}`,
      });
      avisar(r.conflitos ? `Bloqueado. Atenção: ${r.conflitos} atendimento(s) já marcado(s) nesse horário.` : "Horário bloqueado.");
      navegar(`/equipe?data=${data}`, { replace: true });
    } catch (x) {
      setErro(x instanceof Error ? x.message : "Não deu para salvar.");
    }
  }

  return (
    <form className="pilha estreita formulario" onSubmit={enviar} noValidate>
      <Cabecalho titulo="Bloquear horário" voltar={() => navegar(-1)} />
      <fieldset className="escolha">
        <legend>De quem</legend>
        <div className="pilulas">
          <label className={membroId === "" ? "marcada" : ""}><input type="radio" name="quem" checked={membroId === ""} onChange={() => setMembroId("")} />Clínica toda</label>
          {profissionais.map((m) => (
            <label key={m.id} className={membroId === m.id ? "marcada" : ""}><input type="radio" name="quem" checked={membroId === m.id} onChange={() => setMembroId(m.id)} />{m.nome}</label>
          ))}
        </div>
      </fieldset>
      <Campo rotulo="Motivo" placeholder="Folga, feriado, almoço, reunião…" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={60} />
      <Campo rotulo="Dia" type="date" min={hoje()} value={data} onChange={(e) => setData(e.target.value)} />
      <Chave rotulo="Dia inteiro" marcado={diaTodo} aoMudar={setDiaTodo} />
      {!diaTodo && (
        <div className="linha">
          <Campo rotulo="Das" type="time" step={900} value={inicio} onChange={(e) => setInicio(e.target.value)} />
          <Campo rotulo="Até" type="time" step={900} value={fim} onChange={(e) => setFim(e.target.value)} />
        </div>
      )}
      <ErroFormulario erro={erro} />
      <button className="botao">Bloquear</button>
    </form>
  );
}
