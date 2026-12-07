/** Divide as células de uma grade em linhas do tamanho dado. */
export const rowsOf = <Cell>(cells: readonly Cell[], size: number): Cell[][] =>
  Array.from({ length: Math.ceil(cells.length / size) }, (_, row) =>
    cells.slice(row * size, (row + 1) * size),
  );
