import { describe, expect, it } from "vitest";
import { exibirTelefone, mascararTelefone, normalizarTelefone } from "./telefone";

describe("normalizarTelefone", () => {
  it.each([
    ["(34) 99999-8888", "+5534999998888"],
    ["34999998888", "+5534999998888"],
    ["034 99999 8888", "+5534999998888"],
    ["+55 34 99999-8888", "+5534999998888"],
    ["(11) 3333-4444", "+551133334444"],        // fixo com 8 dígitos
    ["+351 912 345 678", "+351912345678"],      // estrangeiro com DDI
  ])("%s → %s", (entrada, esperado) => expect(normalizarTelefone(entrada)).toBe(esperado));

  it.each(["", "9999-8888", "(00) 99999-8888", "(34) 89999-8888", "abc", "+0123"])("recusa %j", (entrada) =>
    expect(normalizarTelefone(entrada)).toBeNull(),
  );
});

describe("máscara", () => {
  it("formata enquanto digita", () => {
    expect(mascararTelefone("3")).toBe("(3");
    expect(mascararTelefone("34999")).toBe("(34) 999");
    expect(mascararTelefone("3433334444")).toBe("(34) 3333-4444");
    expect(mascararTelefone("34999998888")).toBe("(34) 99999-8888");
    expect(mascararTelefone("349999988889999")).toBe("(34) 99999-8888");
  });
  it("exibe o formato do banco", () => expect(exibirTelefone("+5534999998888")).toBe("(34) 99999-8888"));
});
