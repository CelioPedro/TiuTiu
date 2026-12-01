// "Adicionar à agenda do celular": arquivo .ics que o Google Agenda, o Calendário do iPhone e o
// Outlook abrem. Horário local da clínica (sem fuso), que é como o tutor pensa no horário.

const limpar = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
const quando = (dataHora: string) => dataHora.replace(/[-:]/g, "") + "00"; // "2026-12-01T09:30" → "20261201T093000"

export function gerarIcs(e: { id: string; inicio: string; fim: string; titulo: string; local: string; descricao?: string }) {
  const agora = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TIU 26//Agendamento//PT-BR",
    "BEGIN:VEVENT",
    `UID:${e.id}@tiu26`,
    `DTSTAMP:${agora}`,
    `DTSTART:${quando(e.inicio)}`,
    `DTEND:${quando(e.fim)}`,
    `SUMMARY:${limpar(e.titulo)}`,
    `LOCATION:${limpar(e.local)}`,
    ...(e.descricao ? [`DESCRIPTION:${limpar(e.descricao)}`] : []),
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${limpar(e.titulo)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function baixarIcs(conteudo: string, nomeArquivo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nomeArquivo });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
