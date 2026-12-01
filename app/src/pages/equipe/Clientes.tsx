import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAviso } from "../../components/Aviso";
import { Cabecalho, Campo, ErroFormulario } from "../../components/Campos";
import { CartaoPet } from "../../components/CartaoPet";
import { FormPet } from "../../components/FormPet";
import {
  type ClienteResumo, DadoInvalido, desativarPet, listarClientes, listarPets, obterCliente, obterPet, salvarCliente, salvarPet, type Tutor,
} from "../../lib/dados";
import { exibirTelefone, mascararTelefone } from "../../lib/telefone";
import { concordar, type Pet } from "../../lib/tipos";

const linkWhats = (tel: string) => `https://wa.me/${tel.replace(/\D/g, "")}`;

export function ListaClientes() {
  const [busca, setBusca] = useState("");
  const [clientes, setClientes] = useState<ClienteResumo[] | null>(null);

  useEffect(() => {
    const t = setTimeout(() => listarClientes(busca).then(setClientes), 150);
    return () => clearTimeout(t);
  }, [busca]);

  return (
    <div className="pilha" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <Cabecalho titulo="Clientes e pets" acao={<Link className="botao pequeno" to="/equipe/clientes/novo">+ Novo cliente</Link>} />
      <div className="campo busca">
        <label htmlFor="busca" className="sr-only">Buscar</label>
        <input id="busca" type="search" placeholder="Buscar por nome, telefone ou pet…" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" />
      </div>
      {clientes && (
        <p className="suave pequeno" aria-live="polite">
          {clientes.length === 0 ? "Ninguém encontrado." : `${clientes.length} ${clientes.length === 1 ? "cliente" : "clientes"}`}
        </p>
      )}
      <div className="lista">
        {clientes?.map((c) => (
          <Link key={c.id} to={`/equipe/clientes/${c.id}`} className="linha-lista">
            <div>
              <strong>{c.nome ?? <em className="suave">Sem nome (ainda não completou o cadastro)</em>}</strong>
              <div className="suave pequeno">{exibirTelefone(c.telefone)}</div>
            </div>
            <div className="pequeno pets-resumo">{c.pets.length ? c.pets.join(", ") : <span className="suave">sem pets</span>}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function FormCliente({ inicial, aoSalvar, rotulo }: { inicial?: Tutor; aoSalvar: (t: Tutor) => void; rotulo: string }) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [telefone, setTelefone] = useState(inicial ? exibirTelefone(inicial.telefone) : "");
  const [email, setEmail] = useState(inicial?.email ?? "");
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      aoSalvar(await salvarCliente({ id: inicial?.id, nome, telefone, email: email || null }));
    } catch (x) {
      setErro(x instanceof DadoInvalido ? x.message : "Não deu para salvar agora.");
    }
  }

  return (
    <form className="pilha formulario" onSubmit={enviar} noValidate>
      <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoComplete="off" />
      <Campo rotulo="WhatsApp" type="tel" inputMode="tel" placeholder="(34) 99999-8888" value={telefone} onChange={(e) => setTelefone(mascararTelefone(e.target.value))} ajuda="É com este número que o cliente entra no app." />
      <Campo rotulo="E-mail" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} ajuda="Opcional." />
      <ErroFormulario erro={erro} />
      <button className="botao">{rotulo}</button>
    </form>
  );
}

export function NovoCliente() {
  const navegar = useNavigate();
  const avisar = useAviso();
  return (
    <div className="pilha estreita">
      <Cabecalho titulo="Novo cliente" voltar={() => navegar("/equipe/clientes")} />
      <p className="suave">Para quem liga ou chega no balcão. Quando a pessoa entrar no app com este WhatsApp, cai direto neste cadastro.</p>
      <FormCliente rotulo="Cadastrar e adicionar pet" aoSalvar={(t) => { avisar("Cliente cadastrado!"); navegar(`/equipe/clientes/${t.id}/pets/novo`, { replace: true }); }} />
    </div>
  );
}

export function FichaCliente() {
  const { id } = useParams();
  const navegar = useNavigate();
  const avisar = useAviso();
  const [cliente, setCliente] = useState<Tutor | null | undefined>(undefined);
  const [pets, setPets] = useState<Pet[]>([]);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    obterCliente(id!).then(setCliente);
    listarPets(id!).then(setPets);
  }, [id]);

  if (cliente === undefined) return null;
  if (!cliente) return <Cabecalho titulo="Cliente não encontrado" voltar={() => navegar("/equipe/clientes")} />;

  return (
    <div className="pilha estreita" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <Cabecalho titulo={cliente.nome ?? "Cliente sem nome"} voltar={() => navegar("/equipe/clientes")} />

      {editando ? (
        <section className="cartao">
          <FormCliente inicial={cliente} rotulo="Salvar" aoSalvar={(t) => { setCliente(t); setEditando(false); avisar("Cliente atualizado!"); }} />
        </section>
      ) : (
        <section className="cartao pilha" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
          <div className="linha entre">
            <div>
              <div className="suave pequeno">WhatsApp</div>
              <strong>{exibirTelefone(cliente.telefone)}</strong>
            </div>
            <a className="botao secundario pequeno" href={linkWhats(cliente.telefone)} target="_blank" rel="noreferrer">Chamar</a>
          </div>
          {cliente.email && <div><div className="suave pequeno">E-mail</div>{cliente.email}</div>}
          <div className="suave pequeno">
            {cliente.lgpdAceiteEm ? `Usa o app · aceitou os termos em ${new Date(cliente.lgpdAceiteEm).toLocaleDateString("pt-BR")}` : "Ainda não entrou no app"}
          </div>
          <button className="link" onClick={() => setEditando(true)}>Editar dados</button>
        </section>
      )}

      <section className="pilha">
        <div className="linha entre">
          <h2>Pets</h2>
          <Link className="botao secundario pequeno" to={`/equipe/clientes/${cliente.id}/pets/novo`}>+ Adicionar pet</Link>
        </div>
        {pets.length === 0 && <div className="cartao vazio">Nenhum pet cadastrado.</div>}
        {pets.map((p) => <CartaoPet key={p.id} pet={p} para={`/equipe/pets/${p.id}`} />)}
      </section>
    </div>
  );
}

/** /equipe/clientes/:id/pets/novo e /equipe/pets/:petId */
export function EditarPetEquipe() {
  const { id, petId } = useParams();
  const navegar = useNavigate();
  const avisar = useAviso();
  const [pet, setPet] = useState<Pet | null | undefined>(petId ? undefined : null);
  const [dono, setDono] = useState<Tutor | null>(null);

  useEffect(() => {
    if (petId) obterPet(petId).then((p) => { setPet(p); if (p) obterCliente(p.tutorId).then(setDono); });
    else obterCliente(id!).then(setDono);
  }, [id, petId]);

  if (pet === undefined || !dono) return null;
  const voltar = () => navegar(`/equipe/clientes/${dono.id}`, { replace: true });

  return (
    <div className="pilha estreita">
      <Cabecalho titulo={pet ? pet.nome : "Novo pet"} voltar={voltar} />
      <p className="suave">De <strong>{dono.nome ?? exibirTelefone(dono.telefone)}</strong></p>
      <FormPet
        pet={pet}
        rotuloSalvar={pet ? "Salvar alterações" : "Cadastrar pet"}
        aoSalvar={async (p) => {
          const salvo = await salvarPet(p, dono.id);
          avisar(pet ? "Alterações salvas!" : `${salvo.nome} foi ${concordar("cadastrado", salvo.sexo)}!`);
          voltar();
        }}
        aoRemover={pet ? async () => { await desativarPet(pet.id); avisar(`${pet.nome} foi ${concordar("removido", pet.sexo)}.`); voltar(); } : undefined}
      />
    </div>
  );
}
