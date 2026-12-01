import { useEffect, useState } from "react";
import { diaDaSemana, hoje, type HorarioLivre, horariosLivres } from "../lib/agenda";
import { type HorarioDia, listarHorarios } from "../lib/dados";

function somarDias(data: string, n: number) {
  const [a, m, d] = data.split("-").map(Number);
  const x = new Date(a, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}
const semana = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/**
 * App do tutor: faixa com os próximos 21 dias (fechados desabilitados) e os horários livres do dia
 * escolhido. Se o dia não tiver horário, sugere o próximo que tiver.
 */
export function EscolhaDiaHora({ petId, servicoId, profissionalId, ignorarId, valor, aoMudar }: {
  petId: string;
  servicoId: string;
  profissionalId?: string;
  ignorarId?: string;
  valor: HorarioLivre | null;
  aoMudar: (h: HorarioLivre | null) => void;
}) {
  const dias = Array.from({ length: 21 }, (_, i) => somarDias(hoje(), i));
  const [horarios, setHorarios] = useState<HorarioDia[]>([]);
  const [data, setData] = useState<string | null>(null);
  const [livres, setLivres] = useState<HorarioLivre[] | null>(null);
  const aberto = (d: string) => Boolean(horarios.find((h) => h.dia === diaDaSemana(d))?.abre);

  useEffect(() => { listarHorarios().then(setHorarios); }, []);

  // começa no primeiro dia (a partir de hoje) que tiver horário livre
  useEffect(() => {
    if (!horarios.length || data) return;
    let cancelado = false;
    (async () => {
      for (const d of dias.filter(aberto)) {
        const l = await horariosLivres({ petId, servicoId, data: d, profissionalId, ignorarId });
        if (cancelado) return;
        if (l.length) { setData(d); setLivres(l); return; }
      }
      setData(dias.find(aberto) ?? dias[0]);
      setLivres([]);
    })();
    return () => { cancelado = true; };
  }, [horarios]);   // eslint-disable-line react-hooks/exhaustive-deps

  function escolherDia(d: string) {
    setData(d);
    setLivres(null);
    aoMudar(null);
    horariosLivres({ petId, servicoId, data: d, profissionalId, ignorarId }).then(setLivres);
  }

  // um botão por horário (se mais de um profissional estiver livre, o primeiro atende)
  const unicos = [...new Map((livres ?? []).map((l) => [l.inicio, l])).values()];
  const faixas = [
    { nome: "Manhã", ate: "12:00" },
    { nome: "Tarde", ate: "18:00" },
    { nome: "Noite", ate: "24:00" },
  ];

  return (
    <div className="pilha" style={{ "--gap": "1.1rem" } as React.CSSProperties}>
      <div className="faixa-dias" role="radiogroup" aria-label="Dia">
        {dias.map((d) => {
          const [, m, dd] = d.split("-").map(Number);
          return (
            <button
              key={d} type="button" role="radio" aria-checked={data === d} disabled={!aberto(d)}
              className={`dia ${data === d ? "marcado" : ""}`} onClick={() => escolherDia(d)}
              aria-label={`${semana[diaDaSemana(d)]}, ${dd} de ${meses[m - 1]}${aberto(d) ? "" : " (fechado)"}`}
            >
              <span>{d === hoje() ? "hoje" : semana[diaDaSemana(d)]}</span>
              <strong>{dd}</strong>
              <small>{meses[m - 1]}</small>
            </button>
          );
        })}
      </div>

      <div aria-live="polite" className="pilha" style={{ "--gap": "0.8rem" } as React.CSSProperties}>
        {livres === null && <p className="suave">Procurando horários…</p>}
        {livres?.length === 0 && <p className="aviso">Sem horários livres neste dia. Tente outro dia.</p>}
        {faixas.map((f, i) => {
          const de = i ? faixas[i - 1].ate : "00:00";
          const daFaixa = unicos.filter((u) => u.inicio.slice(11) >= de && u.inicio.slice(11) < f.ate);
          if (!daFaixa.length) return null;
          return (
            <fieldset key={f.nome} className="escolha">
              <legend>{f.nome}</legend>
              <div className="grade-horarios">
                {daFaixa.map((u) => (
                  <button
                    key={u.inicio} type="button" className={`horario ${valor?.inicio === u.inicio ? "marcado" : ""}`}
                    aria-pressed={valor?.inicio === u.inicio} onClick={() => aoMudar(u)}
                  >
                    {u.inicio.slice(11)}
                  </button>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
