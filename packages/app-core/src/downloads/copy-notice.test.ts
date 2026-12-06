import { describe, expect, it } from 'vitest';
import { describeCopyNotice } from './copy-notice';

describe('describeCopyNotice', () => {
  it('says which repertoire lost the access and that the copy is gone', () => {
    expect(
      describeCopyNotice({
        eventId: 'e1',
        eventTitle: 'Missa das 10h',
        reason: 'access_revoked',
      }),
    ).toBe('Seu acesso a "Missa das 10h" foi retirado. A cópia foi apagada deste aparelho.');
  });

  it('says that a song was withdrawn and how to get the repertoire back', () => {
    expect(
      describeCopyNotice({
        eventId: 'e1',
        eventTitle: 'Missa das 10h',
        reason: 'content_withdrawn',
      }),
    ).toBe(
      'Uma música de "Missa das 10h" foi retirada. A cópia foi apagada deste aparelho; baixe de novo para ter o repertório sem ela.',
    );
  });
});
