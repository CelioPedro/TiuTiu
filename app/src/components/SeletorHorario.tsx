import { useEffect, useState } from "react";
import { hoje, type HorarioLivre, horariosLivres } from "../lib/agenda";
import type { MembroEquipe } from "../lib/dados";
import { Chave } from "./Campos";

export interface Escolha {
  inicio: string;
  profissionalId?: string;
  encaixe: boolean;
}

/**
 * Dia + horários livres (manhã/tarde/noite) para um serviço e um pet, com opção de encaixe
 * (horário livre digitado, fora da grade). Usado no novo agendamento e no remarcar.
 */
export function SeletorHorario({ petId, servicoId, profissionalId, profissionais, dataInicial, horaInicial, ignorarId, valor, aoMudar }: {
  petId: string;
  servicoId: string;
  profissionalId?: string;
  profissionais: MembroEquipe[];
  dataInicial: string;
  horaInicial?: string;
  ignorarId?: string;
  valor: Escolha | null;
  aoMudar: (e: Escolha | null) => void;
}) {
  const [data, setData] = useState(dataInicial < hoje() ? hoje() : dataInicial);
  const [livres, setLivres] = useState<HorarioLivre[] | null>(null);
  const [encaixe, setEncaixe] = useState(false);
  const [horaEncaixe, setHoraEncaixe] = useState(horaInicial ?? "");
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    setLivres(null);
    setErro(null);
    horariosLivres({ petId, servicoId, data, profissionalId, ignorarId }).then(setLivres, (x) => { setErro(x.message); setLivres([]); });
  }, [petId, servicoId, data, profissionalId, ignorarId]);

  // horário vindo do clique na agenda: já escolhe se estiver livre
  useEffect(() => {
    if (!livres || valor || !horaInicial) return;
    const l = livres.find((x) => x.inicio === `${data}T${horaInicial}` && (!profissionalId || x.profissionalId === profissionalId));
    if (l) aoMudar({ inicio: l.inicio, profissionalId: l.profissionalId, encaixe: false });
  }, [livres]);   // eslint-disable-line react-hooks/exhaustive-deps

  // sem profissional escolhido: um botão por horário (o primeiro profissional livre)
  const porHorario = new Map<string, HorarioLivre>();
  for (const l of livres ?? []) if (!porHorario.has(l.inicio)) porHorario.set(l.inicio, l);
  const opcoes = [...porHorario.values()];
  const faixas = [
    { nome: "Manhã", de: "00:00", ate: "12:00" },
    { nome: "Tarde", de: "12:00", ate: "18:00" },
    { nome: "Noite", de: "18:00", ate: "24:00" },
  ];
  const nome = (id: string) => profissionais.find((m) => m.id === id)?.nome.split(" ").slice(0, 2).join(" ");

  return (
    <div className="pilha" style={{ "--gap": "0.9rem" } as React.CSSProperties}>
      <div className="campo">
        <label htmlFor="dia">Dia</label>
        <input id="dia" type="date" min={hoje()} value={data} onChange={(e) => { if (e.target.value) { setData(e.target.value); aoMudar(null); } }} />
      </div>

      {!encaixe && (
        <div className="pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties} aria-live="polite">
          {livres === null && <p className="suave pequeno">Procurando horários…</p>}
          {erro && <p className="erro">{erro}</p>}
          {livres && !erro && opcoes.length === 0 && <p className="aviso pequeno">Nenhum horário livre neste dia. Tente outro dia ou use o encaixe.</p>}
          {faixas.map((f) => {
            const daFaixa = opcoes.filter((o) => o.inicio.slice(11) >= f.de && o.inicio.slice(11) < f.ate);
            if (!daFaixa.length) return null;
            return (
              <fieldset key={f.nome} className="escolha">
                <legend>{f.nome}</legend>
                <div className="pilulas horarios-livres">
                  {daFaixa.map((o) => {
                    const marcado = valor?.inicio === o.inicio && !valor.encaixe;
                    return (
                      <label key={o.inicio} className={marcado ? "marcada" : ""}>
                        <input type="radio" name="horario" checked={marcado} onChange={() => aoMudar({ inicio: o.inicio, profissionalId: o.profissionalId, encaixe: false })} />
                        {o.inicio.slice(11)}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
          {valor && !valor.encaixe && valor.profissionalId && !profissionalId && (
            <p className="suave pequeno">Com {nome(valor.profissionalId)}.</p>
          )}
        </div>
      )}

      <Chave
        rotulo="Encaixe"
        ajuda="Horário fora da grade: dispensa o horário de funcionamento e o intervalo, mas nunca sobrepõe outro atendimento."
        marcado={encaixe}
        aoMudar={(v) => { setEncaixe(v); aoMudar(v && horaEncaixe ? { inicio: `${data}T${horaEncaixe}`, profissionalId, encaixe: true } : null); }}
      />
      {encaixe && (
        <div className="campo">
          <label htmlFor="hora-encaixe">Horário do encaixe</label>
          <input id="hora-encaixe" type="time" step={300} value={horaEncaixe} onChange={(e) => { setHoraEncaixe(e.target.value); aoMudar(e.target.value ? { inicio: `${data}T${e.target.value}`, profissionalId, encaixe: true } : null); }} />
        </div>
      )}
    </div>
  );
}
