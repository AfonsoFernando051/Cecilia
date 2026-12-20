import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Abre o capotraste pelo nome do controle, escolhe a casa no braço e fecha o diálogo. */
export async function chooseCapo(user: UserEvent, controlName: string, fret: number) {
  await user.click(
    await screen.findByRole('button', { name: new RegExp(`^${escaped(controlName)}: `) }),
  );
  const dialog = screen.getByRole('dialog', { name: 'Capotraste' });
  await user.click(
    within(dialog).getByRole('radio', { name: fret === 0 ? 'Sem capotraste' : `${fret}ª casa` }),
  );
  await user.click(within(dialog).getByRole('button', { name: 'Pronto' }));
}
