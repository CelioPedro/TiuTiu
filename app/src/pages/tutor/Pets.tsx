import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAviso } from "../../components/Aviso";
import { Cabecalho } from "../../components/Campos";
import { CartaoPet } from "../../components/CartaoPet";
import { FormPet } from "../../components/FormPet";
import { desativarPet, listarPets, obterPet, salvarPet } from "../../lib/dados";
import { concordar, type Pet } from "../../lib/tipos";

export function PetsTutor() {
  const [pets, setPets] = useState<Pet[] | null>(null);
  useEffect(() => { listarPets().then(setPets); }, []);
  return (
    <main className="pilha">
      <Cabecalho titulo="Meus pets" acao={<Link className="botao pequeno" to="/app/pets/novo">+ Adicionar</Link>} />
      {pets?.length === 0 && (
        <Link to="/app/pets/novo" className="cartao vazio clicavel">
          <strong>Nenhum pet por aqui ainda</strong>
          <span>Toque para cadastrar o primeiro.</span>
        </Link>
      )}
      {pets?.map((p) => <CartaoPet key={p.id} pet={p} para={`/app/pets/${p.id}`} />)}
    </main>
  );
}

/** /app/pets/novo e /app/pets/:id */
export function EditarPetTutor() {
  const { id } = useParams();
  const navegar = useNavigate();
  const avisar = useAviso();
  const [pet, setPet] = useState<Pet | null | undefined>(id ? undefined : null);

  useEffect(() => {
    if (id) obterPet(id).then(setPet);
  }, [id]);

  if (pet === undefined) return null;
  if (id && !pet) {
    return (
      <main className="pilha">
        <Cabecalho titulo="Pet não encontrado" voltar={() => navegar("/app/pets")} />
        <p className="suave">Ele pode ter sido removido.</p>
      </main>
    );
  }

  return (
    <main className="pilha">
      <Cabecalho titulo={pet ? pet.nome : "Novo pet"} voltar={() => navegar(-1)} />
      <FormPet
        pet={pet}
        rotuloSalvar={pet ? "Salvar alterações" : "Cadastrar pet"}
        aoSalvar={async (p) => {
          const salvo = await salvarPet(p);
          avisar(pet ? "Alterações salvas!" : `${salvo.nome} foi ${concordar("cadastrado", salvo.sexo)}!`);
          navegar("/app/pets", { replace: true });
        }}
        aoRemover={pet ? async () => {
          await desativarPet(pet.id);
          avisar(`${pet.nome} foi ${concordar("removido", pet.sexo)}.`);
          navegar("/app/pets", { replace: true });
        } : undefined}
      />
    </main>
  );
}
