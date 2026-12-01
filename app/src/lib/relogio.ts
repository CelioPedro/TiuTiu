// Relógio único do app (agenda e mensagens). Nos testes, definirRelogio fixa a data e a hora.
let fonte = () => new Date();
export function definirRelogio(fn: () => Date) { fonte = fn; }
export const relogio = () => fonte();

const dois = (n: number) => String(n).padStart(2, "0");
/** Data/hora local no formato guardado: "2026-12-01T09:30". */
export function paraTexto(d: Date) {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`;
}
export const agora = () => paraTexto(relogio());
export const hoje = () => agora().slice(0, 10);
