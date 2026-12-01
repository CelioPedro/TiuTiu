import { useNavigate } from "react-router-dom";
import { Cabecalho } from "../components/Campos";

/** Rascunho dos termos para a demonstração. O texto final precisa ser revisado por um advogado. */
export function Termos() {
  const navegar = useNavigate();
  return (
    <main className="app-tutor pilha texto-longo">
      <Cabecalho titulo="Termos e privacidade" voltar={() => navegar(-1)} />
      <p className="aviso pequeno"><strong>Rascunho para a demonstração.</strong> O texto final será revisado pela clínica e por um advogado antes do lançamento.</p>
      <h2>O que guardamos</h2>
      <p>Seu nome, telefone (que é o seu login), e-mail se você informar, e os dados dos seus pets: nome, espécie, raça, porte, nascimento e observações de cuidado. Quando houver atendimentos, guardamos também o histórico deles.</p>
      <h2>Para quê</h2>
      <p>Para agendar e realizar os atendimentos, mandar confirmações e lembretes pelo WhatsApp e manter o histórico de saúde do seu pet. Não vendemos nem compartilhamos seus dados para publicidade.</p>
      <h2>Quem vê</h2>
      <p>Só a equipe da clínica, cada um com o acesso que a função pede. Dados de saúde ficam restritos aos veterinários.</p>
      <h2>Seus direitos</h2>
      <p>A qualquer momento você pode baixar seus dados, corrigir o que estiver errado ou excluir a sua conta, pelo app (Perfil) ou falando com a clínica.</p>
    </main>
  );
}
