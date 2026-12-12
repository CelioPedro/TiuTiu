import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CartaoPet } from "../../components/CartaoPet";
import { meusAgendamentos, type MeuAgendamento } from "../../lib/agenda";
import { listarPets } from "../../lib/dados";
import { CartaoAgendamento } from "./Agendamentos";
import { useSessao } from "../../lib/sessao";
import type { Pet } from "../../lib/tipos";

export function InicioTutor() {
  const { perfil } = useSessao();
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [erro, setErro] = useState(false);
  const [proximos, setProximos] = useState<MeuAgendamento[] | null>(null);
  const nome = perfil?.tipo === "tutor" && perfil.nome ? perfil.nome.split(" ")[0] : null; // "Paula Almeida" → "Paula"

  useEffect(() => {
    listarPets().then(setPets, () => setErro(true));
    meusAgendamentos().then((m) => setProximos(m.proximos));
  }, []);

  return (
    <main className="pilha inicio" style={{ "--gap": "1.75rem" } as React.CSSProperties}>
      <h1>
        Oi{nome ? "," : ""}
        <br />
        <span className="laranja">{nome ?? "tudo bem?"}</span>
      </h1>

      {/* no computador: próximos e pets lado a lado */}
      <div className="inicio-colunas">
      <section className="pilha" aria-labelledby="prox">
        <div className="linha entre">
          <h2 id="prox">{proximos && proximos.length > 1 ? "Próximos" : "Próximo"}</h2>
          {proximos && proximos.length > 2 && <Link className="link" to="/app/agenda">Ver todos</Link>}
        </div>
        {proximos?.length === 0 && (
          <div className="cartao contorno pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
            <p className="suave">Nenhum horário marcado por enquanto.</p>
          </div>
        )}
        {proximos?.slice(0, 2).map((a) => <CartaoAgendamento key={a.id} a={a} />)}
        <Link className="botao largo" to="/app/agendar">Agendar banho, tosa ou consulta</Link>
      </section>

      <section className="pilha" aria-labelledby="pets">
        <div className="linha entre">
          <h2 id="pets">Meus pets</h2>
          <Link className="botao secundario pequeno" to="/app/pets/novo">+ Adicionar</Link>
        </div>
        {erro && <p className="aviso">Não conseguimos carregar seus pets. Tente de novo.</p>}
        {pets?.length === 0 && (
          <Link to="/app/pets/novo" className="cartao vazio clicavel">
            <strong>Cadastre o seu primeiro pet</strong>
            <span>Leva menos de um minuto e agiliza o atendimento.</span>
          </Link>
        )}
        {pets?.map((p) => <CartaoPet key={p.id} pet={p} para={`/app/pets/${p.id}`} />)}
      </section>
      </div>
    </main>
  );
}
