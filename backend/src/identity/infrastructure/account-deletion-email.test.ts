import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { accountDeletionEmail } from './account-deletion-email';

const notice = { to: 'pessoa@exemplo.invalid', graceDays: 15 };

describe('accountDeletionEmail', () => {
  it('writes the subject and the body from the catalog of the chosen language', () => {
    const { subject, text } = accountDeletionEmail(notice, pseudoMessages(ptBR));

    expect(textsOutsideTheCatalog([subject, ...text.split('\n')], [])).toEqual([]);
  });

  it('says how long there is to give up and how', () => {
    const { text } = accountDeletionEmail(notice, ptBR);

    expect(text).toContain('15 dias');
    expect(text).toContain('entrar de novo');
    expect(text).toContain('Se não foi você');
  });
});
