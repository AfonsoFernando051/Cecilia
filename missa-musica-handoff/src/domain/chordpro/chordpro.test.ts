import { describe, expect, it } from "vitest";

import {
  isValidChord,
  parseChordPro,
  prefersFlats,
  semitonesBetween,
  transposeChord,
  transposeKey,
} from "./index";

// Letra fictícia, escrita para o protótipo.
const SOURCE = [
  "{title: Vem, Senhor, com Tua Paz}",
  "{key: D}",
  "",
  "{start_of_chorus}",
  "[D]Vem, Se[A/C#]nhor, com Tua [Bm]paz,",
  "[G]mostra o ca[D]minho que nos [A]traz",
  "{end_of_chorus}",
  "",
  "{comment: Estrofe 1}",
  "[D]Escuto a voz que [G]fala de [D]paz",
  "[Dm]dá-nos a [E7]paz.[Am]",
].join("\n");

describe("transposeKey", () => {
  it("sobe e desce pelo caminho pedido", () => {
    expect(transposeKey("D", 2)).toBe("E");
    expect(transposeKey("A", -2)).toBe("G");
  });

  it("usa a grafia usual do tom de destino", () => {
    expect(transposeKey("A", 1)).toBe("Bb");
    expect(transposeKey("E", -1)).toBe("Eb");
    expect(transposeKey("G", -1)).toBe("F#");
    expect(transposeKey("Am", 1)).toBe("Bbm");
  });

  it("mantém o modo menor", () => {
    expect(transposeKey("Em", 2)).toBe("F#m");
  });

  it("devolve valores inválidos sem alteração", () => {
    expect(transposeKey("H", 2)).toBe("H");
  });
});

describe("semitonesBetween", () => {
  it("calcula o deslocamento mais curto", () => {
    expect(semitonesBetween("D", "E")).toBe(2);
    expect(semitonesBetween("A", "G")).toBe(-2);
    expect(semitonesBetween("C", "B")).toBe(-1);
    expect(semitonesBetween("C", "F#")).toBe(-6);
  });
});

describe("prefersFlats", () => {
  it("segue a armadura do tom", () => {
    expect(prefersFlats("F")).toBe(true);
    expect(prefersFlats("Dm")).toBe(true);
    expect(prefersFlats("E")).toBe(false);
    expect(prefersFlats("F#m")).toBe(false);
  });
});

describe("transposeChord", () => {
  it("preserva sufixo e baixo", () => {
    expect(transposeChord("A/C#", 2, false)).toBe("B/D#");
    expect(transposeChord("F#m7(11)", 1, false)).toBe("Gm7(11)");
  });

  it("escreve com bemóis quando o tom de destino pede", () => {
    expect(transposeChord("A", 1, true)).toBe("Bb");
    expect(transposeChord("E/G#", 1, true)).toBe("F/A");
  });

  it("aceita a notação brasileira", () => {
    expect(transposeChord("A7/9", 2, false)).toBe("B7/9");
    expect(transposeChord("C7M", 2, false)).toBe("D7M");
    expect(transposeChord("Bº", 1, false)).toBe("Cº");
  });

  it("mantém a grafia original sem deslocamento efetivo", () => {
    expect(transposeChord("Gb", 0, false)).toBe("Gb");
    expect(transposeChord("Gb", 12, false)).toBe("Gb");
  });

  it("não altera o que não é acorde", () => {
    expect(transposeChord("N.C.", 3, false)).toBe("N.C.");
  });
});

describe("isValidChord", () => {
  it("aceita as formas comuns", () => {
    for (const chord of ["D", "Bm", "F#m7(11)", "A7/9", "C/E", "Bbmaj7", "Dsus4", "C7M", "Bº", "N.C."]) {
      expect(isValidChord(chord)).toBe(true);
    }
  });

  it("recusa o que não é acorde", () => {
    for (const chord of ["Hx", "", "D/Z", "do"]) {
      expect(isValidChord(chord)).toBe(false);
    }
  });
});

describe("parseChordPro", () => {
  const song = parseChordPro(SOURCE);

  it("lê os metadados", () => {
    expect(song.title).toBe("Vem, Senhor, com Tua Paz");
    expect(song.key).toBe("D");
  });

  it("separa refrão e estrofes com seus rótulos", () => {
    expect(song.sections.map((section) => [section.kind, section.label])).toEqual([
      ["chorus", "Refrão"],
      ["verse", "Estrofe 1"],
    ]);
  });

  it("prende o acorde à sílaba sem partir a palavra", () => {
    const firstLine = song.sections[0]?.lines[0];
    expect(firstLine?.words[1]?.segments).toEqual([
      { chord: null, text: "Se" },
      { chord: "A/C#", text: "nhor, " },
    ]);
  });

  it("mantém o acorde do fim da linha como segmento sem texto", () => {
    const lastLine = song.sections[1]?.lines[1];
    const lastWord = lastLine?.words[lastLine.words.length - 1];
    expect(lastWord?.segments).toEqual([
      { chord: "E7", text: "paz." },
      { chord: "Am", text: "" },
    ]);
  });

  it("gera a letra corrida para leitores de tela", () => {
    expect(song.sections[0]?.lines[0]?.lyrics).toBe("Vem, Senhor, com Tua paz,");
  });

  it("aponta problemas com o número da linha", () => {
    const broken = parseChordPro(["[D]Vem, [Hx]Senhor", "{start_of_chorus}", "[]sem acorde"].join("\n"));
    expect(broken.diagnostics.map((d) => [d.line, d.severity])).toEqual([
      [1, "error"],
      [3, "error"],
      [2, "warning"],
    ]);
  });
});
