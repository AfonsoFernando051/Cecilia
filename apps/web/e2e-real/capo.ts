import { expect, type Page } from '@playwright/test';

const chip = (fret: number) => (fret === 0 ? 'Sem capo' : `Capo ${fret}`);
const option = (fret: number) => (fret === 0 ? 'Sem capotraste' : `${fret}ª casa`);

/** A cifra soa em D nos dois cenários. Conferimos a casa antes e depois da escolha. */
export async function changeCapo(
  page: Page,
  from: number,
  to: number,
  shapes: string,
  label = 'Capotraste',
) {
  const trigger = (fret: number) =>
    page.getByRole('button', { name: `${label}: ${chip(fret)}`, exact: true });
  await trigger(from).click();
  const dialog = page.getByRole('dialog', { name: 'Capotraste' });
  const neck = dialog.getByRole('radiogroup', { name: 'Casa do capotraste' });
  const radio = (fret: number) => neck.getByRole('radio', { name: option(fret), exact: true });
  await expect(radio(from)).toBeChecked();
  // O input fica visualmente oculto. Clique na casa visível, como no celular.
  await neck.getByText(to === 0 ? 'Sem capo' : String(to), { exact: true }).click();
  await expect(radio(to)).toBeChecked();
  await expect(dialog.getByText('A música continua soando em D.')).toBeVisible();
  const result = dialog.locator('.capo-result');
  await expect(result).toBeVisible();
  await expect(result.locator('b')).toHaveText(['D', shapes]);
  await expect(result.getByText(`Você toca as formas de ${shapes}`, { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Pronto', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger(to)).toHaveText(chip(to));
}
