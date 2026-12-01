import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { listarHorarios, resumoHorario } from "../lib/dados";
import { contarNaoLidas } from "../lib/mensagens";
import { useSessao } from "../lib/sessao";
import { nomePapel } from "../lib/tipos";
import { Logo } from "./Logo";

const Icone = {
  inicio: <path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z" />,
  pets: <><circle cx="6" cy="10" r="2" /><circle cx="10" cy="5.5" r="2" /><circle cx="14" cy="5.5" r="2" /><circle cx="18" cy="10" r="2" /><path d="M12 11c-3 0-5.5 3.5-5.5 6 0 1.7 1.3 2.5 2.8 2.5 1.2 0 1.8-.6 2.7-.6s1.5.6 2.7.6c1.5 0 2.8-.8 2.8-2.5 0-2.5-2.5-6-5.5-6z" /></>,
  perfil: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  agenda: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
};

function Aba({ para, icone, rotulo, fim }: { para: string; icone: keyof typeof Icone; rotulo: string; fim?: boolean }) {
  return (
    <NavLink to={para} end={fim} className={({ isActive }) => (isActive ? "ativa" : "")}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{Icone[icone]}</svg>
      {rotulo}
    </NavLink>
  );
}

/** Atalho para o WhatsApp simulado, com o número de mensagens não lidas. */
function BotaoWhats() {
  const { pathname } = useLocation();
  const [naoLidas, setNaoLidas] = useState(0);
  useEffect(() => {
    const ver = () => contarNaoLidas().then(setNaoLidas);
    ver();
    const t = setInterval(ver, 3000);
    return () => clearInterval(t);
  }, [pathname]);
  return (
    <NavLink to="/app/whatsapp" className="botao-whats" aria-label={`WhatsApp da clínica${naoLidas ? `, ${naoLidas} não lidas` : ""}`}>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z" /></svg>
      {naoLidas > 0 && <span className="contador">{naoLidas}</span>}
    </NavLink>
  );
}

/** Área do tutor: logo + horário no topo, abas embaixo. */
export function LayoutTutor() {
  const [horario, setHorario] = useState("");
  useEffect(() => { listarHorarios().then((h) => setHorario(resumoHorario(h))); }, []);
  return (
    <div className="app-tutor">
      <header className="topo">
        <NavLink to="/app" aria-label="Início"><Logo /></NavLink>
        {horario && <span className="etiqueta laranja">{horario}</span>}
      </header>
      <Outlet />
      <BotaoWhats />
      <nav className="abas" aria-label="Navegação">
        <Aba para="/app" icone="inicio" rotulo="Início" fim />
        <Aba para="/app/agenda" icone="agenda" rotulo="Agenda" />
        <Aba para="/app/pets" icone="pets" rotulo="Pets" />
        <Aba para="/app/perfil" icone="perfil" rotulo="Perfil" />
      </nav>
    </div>
  );
}

/** Painel da equipe: menu lateral no computador, barra no topo no celular. */
export function LayoutEquipe() {
  const { perfil, sair } = useSessao();
  const membro = perfil?.tipo === "equipe" ? perfil : null;
  const { pathname } = useLocation();
  const classe = ({ isActive }: { isActive: boolean }) => (isActive ? "ativa" : "");
  // atendimentos e bloqueios fazem parte da agenda
  const naAgenda = pathname === "/equipe" || /^\/equipe\/(agendamentos|bloqueios)/.test(pathname);
  // no celular o menu rola de lado: mantém visível o item da página atual
  useEffect(() => {
    // depois das fontes: antes delas os itens ainda não têm a largura final
    document.fonts.ready.then(() => {
      const nav = document.querySelector<HTMLElement>(".lateral nav");
      const ativa = nav?.querySelector<HTMLElement>("a.ativa");
      if (nav && ativa && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = ativa.offsetLeft - nav.offsetLeft - (nav.clientWidth - ativa.offsetWidth) / 2;
    });
  }, [pathname]);
  return (
    <div className="app-equipe">
      <aside className="lateral">
        <Logo />
        <nav aria-label="Painel">
          <NavLink to="/equipe" end className={() => (naAgenda ? "ativa" : "")}>Agenda</NavLink>
          <NavLink to="/equipe/clientes" className={classe}>Clientes e pets</NavLink>
          {membro && membro.papel !== "profissional" && <NavLink to="/equipe/mensagens" className={classe}>Mensagens</NavLink>}
          {membro?.papel === "admin" && <NavLink to="/equipe/config" className={classe}>Configurações</NavLink>}
        </nav>
        <div className="rodape">
          {membro && (
            <div className="quem">
              <strong>{membro.nome}</strong>
              <div style={{ opacity: 0.7 }}>{nomePapel[membro.papel]}</div>
            </div>
          )}
          <button className="botao secundario pequeno" onClick={sair}>Sair</button>
        </div>
      </aside>
      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  );
}
