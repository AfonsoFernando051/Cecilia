import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from './dialog';

type Content = ComponentProps<typeof DialogContent>;

const Confirmation = (props: Omit<Content, 'children'>) => (
  <DialogContent {...props}>
    <DialogTitle>Confirmar</DialogTitle>
    <DialogDescription>Não dá para desfazer.</DialogDescription>
    <DialogClose>Voltar</DialogClose>
  </DialogContent>
);

/** Aberto por um estado da tela, sem `DialogTrigger`, como nos menus de ações. */
function OpenedByTheScreen(props: Omit<Content, 'children'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Excluir</button>
      <button>Outro</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <Confirmation {...props} />
      </Dialog>
    </>
  );
}

const button = (name: string) => screen.getByRole('button', { name });
const focused = () => document.activeElement;
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

describe('DialogContent', () => {
  it('gives the focus back to what had it when the screen opened the dialog', async () => {
    const user = userEvent.setup();
    render(<OpenedByTheScreen />);

    await user.click(button('Excluir'));
    expect(focused()).toBe(button('Voltar'));
    await user.keyboard('{Escape}');

    await closed();
    await waitFor(() => expect(focused()).toBe(button('Excluir')));
  });

  it('gives it back to the trigger that did not take it, as in Safari', async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger>Abrir</DialogTrigger>
        <Confirmation />
      </Dialog>,
    );

    // No Safari, clicar num botão não dá o foco a ele.
    fireEvent.click(button('Abrir'));
    expect(focused()).toBe(button('Voltar'));
    await user.keyboard('{Escape}');

    await closed();
    await waitFor(() => expect(focused()).toBe(button('Abrir')));
  });

  it('lets the screen choose another place for it', async () => {
    const user = userEvent.setup();
    render(
      <OpenedByTheScreen
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          button('Outro').focus();
        }}
      />,
    );

    await user.click(button('Excluir'));
    await user.keyboard('{Escape}');

    await closed();
    await waitFor(() => expect(focused()).toBe(button('Outro')));
  });
});
