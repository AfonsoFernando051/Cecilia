import { act, cleanup } from '@testing-library/react';
import type { ReactElement } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from './button';
import { TextAreaField, TextField } from './field';

/**
 * O que a pessoa digita antes de o React assumir a página some quando ele assume, e um
 * envio nesse intervalo recarrega a página sem nada. O HTML do servidor não aceita os dois,
 * sem mudar a aparência: o botão de envio não fica apagado, só não envia.
 */
const form = (
  <form>
    <TextField label="Nome" value="" onChange={() => undefined} />
    <TextAreaField label="Observação" value="" onChange={() => undefined} />
    <Button type="submit">Criar conta</Button>
    <Button>Mostrar</Button>
  </form>
);

let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  cleanup();
});

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement {
  const found = [...container.querySelectorAll('button')].find((b) => b.textContent === name);
  if (!found) throw new Error(`botão ${name} não encontrado`);
  return found;
}

function serverHtml(ui: ReactElement) {
  const container = document.createElement('div');
  container.innerHTML = renderToString(ui);
  return container;
}

describe('fields and buttons before the page is ready', () => {
  it('come from the server read-only, with a submit button that does not send', () => {
    const html = serverHtml(form);
    const send = buttonNamed(html, 'Criar conta');

    expect(html.querySelector('input')?.readOnly).toBe(true);
    expect(html.querySelector('textarea')?.readOnly).toBe(true);
    expect(send.type).toBe('button');
    expect(send.disabled).toBe(false);
  });

  it('accept text and sending once React takes over the page', async () => {
    const container = serverHtml(form);
    document.body.append(container);

    await act(async () => {
      root = hydrateRoot(container, form);
    });

    expect(container.querySelector('input')?.readOnly).toBe(false);
    expect(container.querySelector('textarea')?.readOnly).toBe(false);
    expect(buttonNamed(container, 'Criar conta').type).toBe('submit');
  });

  it('keep a field read-only and a button off when the screen asks for it', async () => {
    const asked = (
      <form>
        <TextField label="Código" readOnly value="ABC" />
        <Button type="submit" disabled>
          Enviar
        </Button>
      </form>
    );
    const container = serverHtml(asked);
    document.body.append(container);

    await act(async () => {
      root = hydrateRoot(container, asked);
    });

    expect(container.querySelector('input')?.readOnly).toBe(true);
    expect(container.querySelector('button')?.disabled).toBe(true);
  });
});
