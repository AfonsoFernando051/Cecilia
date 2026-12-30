import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

/** O botão "Tom" da barra do modo músico, com o tom em uso. */
export const keyButton = () => screen.findByRole('button', { name: /^Tom [A-G][#b]?m?/ });

/** Abre o painel com tom, capotraste, "Dar o tom" e "Tom para a minha voz". */
export async function openKeyPanel(user: UserEvent) {
  await user.click(await keyButton());
  return screen.getByRole('group', { name: 'Tom e capotraste' });
}
