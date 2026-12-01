import { Link } from "react-router-dom";
import { emojiEspecie, idade, nomeEspecie, nomePorte, type Pet } from "../lib/tipos";

/** Linha de pet clicável (lista do tutor e ficha do cliente). */
export function CartaoPet({ pet, para }: { pet: Pet; para: string }) {
  const detalhes = [
    pet.raca ?? nomeEspecie[pet.especie],
    pet.porte && `porte ${nomePorte[pet.porte].toLowerCase()}`,
    idade(pet.nascimento),
  ].filter(Boolean).join(" · ");
  return (
    <Link to={para} className="cartao pet clicavel">
      <div className="avatar" aria-hidden>{emojiEspecie[pet.especie]}</div>
      <div className="info">
        <div className="nome">{pet.nome}</div>
        <div className="suave pequeno">{detalhes}</div>
        {pet.observacoes && <div className="obs pequeno">⚠ {pet.observacoes}</div>}
      </div>
      <svg className="seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
    </Link>
  );
}
