import { type FormEvent, useState } from "react";
import { DadoInvalido } from "../lib/dados";
import {
  emojiEspecie, ESPECIES, nomeEspecie, nomePelagem, nomePorte, nomeSexo, type Pet, type PetEntrada, PORTES, temPorte,
} from "../lib/tipos";
import { Campo, CampoTexto, Chave, ErroFormulario, Escolha } from "./Campos";

const vazio: PetEntrada = {
  nome: "", especie: "cao", raca: null, porte: null, pelagem: null, nascimento: null, sexo: null, castrado: null, observacoes: null,
};

/** Formulário de pet, o mesmo para o tutor e para a recepção. */
export function FormPet({ pet, aoSalvar, aoRemover, rotuloSalvar = "Salvar" }: {
  pet?: Pet | null;
  aoSalvar: (p: PetEntrada) => Promise<void>;
  aoRemover?: () => Promise<void>;
  rotuloSalvar?: string;
}) {
  const [p, setP] = useState<PetEntrada>(pet ? { ...pet } : vazio);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const muda = <K extends keyof PetEntrada>(k: K, v: PetEntrada[K]) => setP((x) => ({ ...x, [k]: v }));
  const hoje = new Date().toISOString().slice(0, 10);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      await aoSalvar(p);
    } catch (x) {
      setErro(x instanceof DadoInvalido ? x.message : "Não deu para salvar agora. Tente de novo.");
      setSalvando(false);
    }
  }

  return (
    <form className="pilha formulario" onSubmit={enviar} noValidate>
      <Escolha
        rotulo="Espécie"
        opcoes={ESPECIES.map((e) => ({ valor: e, rotulo: `${emojiEspecie[e]} ${nomeEspecie[e]}` }))}
        valor={p.especie}
        aoMudar={(v) => muda("especie", v ?? "cao")}
      />
      <Campo rotulo="Nome" value={p.nome} onChange={(e) => muda("nome", e.target.value)} maxLength={40} autoComplete="off" required />
      <Campo rotulo="Raça" ajuda="Opcional. Sem raça definida? Escreva SRD." value={p.raca ?? ""} onChange={(e) => muda("raca", e.target.value)} maxLength={40} autoComplete="off" />
      {temPorte(p.especie) && (
        <>
          <Escolha rotulo="Porte" opcoes={PORTES.map((x) => ({ valor: x, rotulo: nomePorte[x] }))} valor={p.porte} aoMudar={(v) => muda("porte", v)} permiteVazio />
          <Escolha rotulo="Pelagem" opcoes={(["curta", "longa"] as const).map((x) => ({ valor: x, rotulo: nomePelagem[x] }))} valor={p.pelagem} aoMudar={(v) => muda("pelagem", v)} permiteVazio />
        </>
      )}
      <Escolha rotulo="Sexo" opcoes={(["macho", "femea"] as const).map((x) => ({ valor: x, rotulo: nomeSexo[x] }))} valor={p.sexo} aoMudar={(v) => muda("sexo", v)} permiteVazio />
      <Campo rotulo="Nascimento" ajuda="Opcional. Se não souber o dia, uma data aproximada já ajuda." type="date" max={hoje} value={p.nascimento ?? ""} onChange={(e) => muda("nascimento", e.target.value || null)} />
      <Chave rotulo="Castrado" marcado={p.castrado === true} aoMudar={(v) => muda("castrado", v)} />
      <CampoTexto
        rotulo="Algo que a equipe precisa saber?"
        ajuda="Medos, alergias, se morde, remédios… Ex.: tem medo de secador."
        valor={p.observacoes ?? ""} aoMudar={(v) => muda("observacoes", v)} max={500}
      />
      <ErroFormulario erro={erro} />
      <button className="botao largo" disabled={salvando}>{salvando ? "Salvando…" : rotuloSalvar}</button>
      {aoRemover && (
        <button
          type="button" className="botao perigo largo"
          onClick={async () => { if (confirm(`Remover ${pet?.nome ?? "este pet"} da lista? O histórico de atendimentos continua guardado.`)) await aoRemover(); }}
        >
          Remover pet
        </button>
      )}
    </form>
  );
}
