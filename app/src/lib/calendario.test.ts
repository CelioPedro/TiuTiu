import { describe, expect, it } from "vitest";
import { gerarIcs } from "./calendario";

describe("arquivo da agenda do celular", () => {
  it("gera um evento com horário local, lembrete 2h antes e texto escapado", () => {
    const ics = gerarIcs({ id: "ag-1", inicio: "2026-12-01T09:30", fim: "2026-12-01T11:00", titulo: "Banho do Thor, TIU 26", local: "Rua dos Bichos, 26; Centro" });
    const linhas = ics.split("\r\n");
    expect(linhas).toContain("DTSTART:20261201T093000");
    expect(linhas).toContain("DTEND:20261201T110000");
    expect(linhas).toContain("SUMMARY:Banho do Thor\\, TIU 26");
    expect(linhas).toContain("LOCATION:Rua dos Bichos\\, 26\\; Centro");
    expect(linhas).toContain("TRIGGER:-PT2H");
    expect(linhas[0]).toBe("BEGIN:VCALENDAR");
    expect(linhas.at(-1)).toBe("END:VCALENDAR");
  });
});
