import { type ReactNode, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { LayoutEquipe, LayoutTutor } from "./components/Layouts";
import { processarLembretes } from "./lib/mensagens";
import { useSessao } from "./lib/sessao";
import { Entrar } from "./pages/Entrar";
import { FichaCliente, EditarPetEquipe, ListaClientes, NovoCliente } from "./pages/equipe/Clientes";
import { Configuracoes, EditarMembro, EditarServico } from "./pages/equipe/Config";
import { Agenda } from "./pages/equipe/Agenda";
import { DetalheAgendamento, NovoAgendamento } from "./pages/equipe/Agendamento";
import { NovoBloqueio } from "./pages/equipe/Bloqueio";
import { Termos } from "./pages/Termos";
import { InicioTutor } from "./pages/tutor/Inicio";
import { Agendar } from "./pages/tutor/Agendar";
import { MeuAgendamentoDetalhe, MeusAgendamentos } from "./pages/tutor/Agendamentos";
import { BoasVindas, PerfilTutor } from "./pages/tutor/Perfil";
import { EditarPetTutor, PetsTutor } from "./pages/tutor/Pets";
import { WhatsApp } from "./pages/tutor/WhatsApp";
import { Mensagens } from "./pages/equipe/Mensagens";

/**
 * Só deixa passar o perfil certo (a camada de dados confere de novo, em src/lib/dados.ts).
 * Tutor com cadastro incompleto vai para as boas-vindas antes de qualquer outra tela.
 */
function Exige({ tipo, admin, recepcao, children }: { tipo: "tutor" | "equipe"; admin?: boolean; recepcao?: boolean; children: ReactNode }) {
  const { perfil } = useSessao();
  const { pathname } = useLocation();
  if (!perfil) return <Navigate to="/entrar" replace />;
  if (perfil.tipo !== tipo) return <Navigate to="/" replace />;
  if (admin && (perfil.tipo !== "equipe" || perfil.papel !== "admin")) return <Navigate to="/equipe" replace />;
  if (recepcao && (perfil.tipo !== "equipe" || perfil.papel === "profissional")) return <Navigate to="/equipe" replace />;
  if (perfil.tipo === "tutor" && !perfil.cadastroCompleto && pathname !== "/app/boas-vindas") return <Navigate to="/app/boas-vindas" replace />;
  return children;
}

function Raiz() {
  const { perfil } = useSessao();
  if (!perfil) return <Navigate to="/entrar" replace />;
  return <Navigate to={perfil.tipo === "equipe" ? "/equipe" : "/app"} replace />;
}

export function App() {
  // lembretes de 24 h: no sistema real, o agendador do banco roda de hora em hora;
  // na demonstração, quando o app abre e a cada minuto
  useEffect(() => {
    processarLembretes();
    const t = setInterval(processarLembretes, 60_000);
    return () => clearInterval(t);
  }, []);
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || undefined}>
      <Routes>
        <Route path="/" element={<Raiz />} />
        <Route path="/entrar" element={<Entrar />} />
        <Route path="/termos" element={<Termos />} />

        <Route path="/app/boas-vindas" element={<Exige tipo="tutor"><BoasVindas /></Exige>} />
        <Route path="/app/whatsapp" element={<Exige tipo="tutor"><WhatsApp /></Exige>} />
        <Route path="/app" element={<Exige tipo="tutor"><LayoutTutor /></Exige>}>
          <Route index element={<InicioTutor />} />
          <Route path="pets" element={<PetsTutor />} />
          <Route path="pets/novo" element={<EditarPetTutor />} />
          <Route path="pets/:id" element={<EditarPetTutor />} />
          <Route path="perfil" element={<PerfilTutor />} />
          <Route path="agendar" element={<Agendar />} />
          <Route path="agenda" element={<MeusAgendamentos />} />
          <Route path="agenda/:id" element={<MeuAgendamentoDetalhe />} />
        </Route>

        <Route path="/equipe" element={<Exige tipo="equipe"><LayoutEquipe /></Exige>}>
          <Route index element={<Agenda />} />
          <Route path="agendamentos/novo" element={<Exige tipo="equipe" recepcao><NovoAgendamento /></Exige>} />
          <Route path="agendamentos/:id" element={<DetalheAgendamento />} />
          <Route path="bloqueios/novo" element={<Exige tipo="equipe" recepcao><NovoBloqueio /></Exige>} />
          <Route path="mensagens" element={<Exige tipo="equipe" recepcao><Mensagens /></Exige>} />
          <Route path="clientes" element={<ListaClientes />} />
          <Route path="clientes/novo" element={<NovoCliente />} />
          <Route path="clientes/:id" element={<FichaCliente />} />
          <Route path="clientes/:id/pets/novo" element={<EditarPetEquipe />} />
          <Route path="pets/:petId" element={<EditarPetEquipe />} />
          <Route path="config" element={<Exige tipo="equipe" admin><Configuracoes /></Exige>} />
          <Route path="config/servicos/novo" element={<Exige tipo="equipe" admin><EditarServico /></Exige>} />
          <Route path="config/servicos/:id" element={<Exige tipo="equipe" admin><EditarServico /></Exige>} />
          <Route path="config/equipe/novo" element={<Exige tipo="equipe" admin><EditarMembro /></Exige>} />
          <Route path="config/equipe/:id" element={<Exige tipo="equipe" admin><EditarMembro /></Exige>} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
