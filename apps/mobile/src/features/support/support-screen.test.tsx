import { partnerPix, supportPix } from '@missa/app-core';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { SupportScreen } from './support-screen';

const mockCopy = jest.fn();
jest.mock('../../providers/copy-text', () => ({ copyText: (text: string) => mockCopy(text) }));

describe('SupportScreen (BR79)', () => {
  it('asks for a voluntary contribution, with the QR Code and who receives it', async () => {
    await renderApp(<SupportScreen />);

    expect(await screen.findByRole('header', { name: 'Apoiar o Cecília' })).toBeTruthy();
    expect(screen.getByLabelText('QR Code do Pix do Cecília')).toBeTruthy();
    expect(screen.getByText(supportPix.key).props.selectable).toBe(true);
    expect(screen.getByText(supportPix.receiver)).toBeTruthy();
    expect(screen.getByText(/nada muda na sua conta/)).toBeTruthy();
  });

  it('copies the Pix code, and points to the key when it cannot', async () => {
    await renderApp(<SupportScreen />);
    const copy = await screen.findByRole('button', { name: 'Copiar Pix do Cecília' });

    await fireEvent.press(copy);
    expect(mockCopy).toHaveBeenCalledWith(supportPix.code);
    expect(await screen.findByText(/Código Pix copiado\./)).toBeTruthy();

    mockCopy.mockRejectedValueOnce(new Error());
    await fireEvent.press(copy);
    expect(await screen.findByText(/use a chave Pix/)).toBeTruthy();
  });

  it('keeps the donation to the partner apart, with its own code (BR81)', async () => {
    await renderApp(<SupportScreen />);

    expect(
      await screen.findByRole('header', { name: 'Doar à Aliança de Misericórdia' }),
    ).toBeTruthy();
    expect(screen.getByText(/vai direto para ela, não para o Cecília/)).toBeTruthy();
    expect(screen.getByLabelText(/QR Code do Pix da Aliança/)).toBeTruthy();
    expect(screen.getByText(partnerPix.key).props.selectable).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar Pix da Aliança' }));

    expect(mockCopy).toHaveBeenLastCalledWith(partnerPix.code);
  });
});
