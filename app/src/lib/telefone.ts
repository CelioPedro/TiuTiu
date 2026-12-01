/**
 * Telefones: a pessoa digita como está acostumada ("(34) 99999-8888"), o banco e o login guardam
 * no formato internacional ("+5534999998888"). Sem DDI, assume Brasil.
 */
export function normalizarTelefone(entrada: string): string | null {
  const digitos = entrada.replace(/\D/g, "");
  if (entrada.trim().startsWith("+")) return /^[1-9]\d{7,14}$/.test(digitos) ? `+${digitos}` : null;
  const local = digitos.replace(/^0+/, "");                       // "034..." → "34..."
  const comPais = local.length === 10 || local.length === 11 ? `55${local}` : local;
  if (!/^55\d{10,11}$/.test(comPais)) return null;
  const ddd = Number(comPais.slice(2, 4));
  if (ddd < 11 || ddd > 99) return null;
  if (comPais.length === 13 && comPais[4] !== "9") return null;   // celular com 9 dígitos começa com 9
  return `+${comPais}`;
}

/** Máscara enquanto digita: "34999998888" → "(34) 99999-8888". */
export function mascararTelefone(entrada: string): string {
  const d = entrada.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Para mostrar: "+5534999998888" → "(34) 99999-8888". */
export function exibirTelefone(e164: string): string {
  return e164.startsWith("+55") ? mascararTelefone(e164.slice(3)) : e164;
}
