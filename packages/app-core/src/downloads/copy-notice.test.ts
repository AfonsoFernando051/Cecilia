import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { describeCopyNotice } from './copy-notice';

describe('describeCopyNotice', () => {
  it('says which repertoire lost the access and that the copy is gone', () => {
    expect(
      describeCopyNotice(
        {
          eventId: 'e1',
          eventTitle: 'Missa das 10h',
          reason: 'access_revoked',
        },
        ptBR,
      ),
    ).toBe('Seu acesso a "Missa das 10h" foi retirado. A cópia foi apagada deste aparelho.');
  });

  it('says that a song was withdrawn and how to get the repertoire back', () => {
    expect(
      describeCopyNotice(
        {
          eventId: 'e1',
          eventTitle: 'Missa das 10h',
          reason: 'content_withdrawn',
        },
        ptBR,
      ),
    ).toBe(
      'Uma música de "Missa das 10h" foi retirada. A cópia foi apagada deste aparelho; baixe de novo para ter o repertório sem ela.',
    );
  });

  it('says that a playlist was deleted, not that access was withdrawn', () => {
    expect(
      describeCopyNotice(
        { eventId: 'p1', eventTitle: 'Ensaio', reason: 'access_revoked', kind: 'playlist' },
        ptBR,
      ),
    ).toBe('A playlist "Ensaio" foi excluída. A cópia foi apagada deste aparelho.');
  });
});
