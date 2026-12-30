import { interfaceMessages as t } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { shareFile } from '../../providers/share-file';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { ManualScreen } from './manual-screen';

jest.mock('../../providers/share-file', () => ({ shareFile: jest.fn(async () => {}) }));

const [first, second] = t.manual.chapters;

describe('ManualScreen (BR70)', () => {
  it('lists the chapters closed, and opens the one that was touched', async () => {
    await renderApp(<ManualScreen />);

    expect(screen.getByRole('header', { name: t.manual.title })).toBeTruthy();
    expect(screen.queryByText(first?.topics[0]?.title ?? '')).toBeNull();

    await fireEvent.press(
      screen.getByRole('button', { name: second?.title ?? '', expanded: false }),
    );

    expect(screen.getByText(second?.topics[0]?.title ?? '')).toBeTruthy();
    expect(screen.getByRole('button', { name: second?.title ?? '', expanded: true })).toBeTruthy();
  });

  it('hands the PDF to the device', async () => {
    const bytes = new ArrayBuffer(8);
    await renderRealApp(<ManualScreen />, {
      sendPublic: async () => ({ status: 200, body: bytes }),
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Baixar em PDF' }));

    await waitFor(() =>
      expect(shareFile).toHaveBeenCalledWith(bytes, 'manual-cecilia.pdf', 'application/pdf'),
    );
  });

  it('tells when the PDF does not come', async () => {
    await renderRealApp(<ManualScreen />, {
      sendPublic: async () => ({ status: 503, body: undefined }),
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Baixar em PDF' }));

    expect(await screen.findByText(t.manual.downloadFailed)).toBeTruthy();
  });

  it('offers no PDF where there is no server to make it', async () => {
    await renderApp(<ManualScreen />);

    expect(screen.queryByRole('button', { name: 'Baixar em PDF' })).toBeNull();
  });
});
