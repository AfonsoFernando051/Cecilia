import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { passwordResetEmail } from './password-reset-email';

const message = {
  to: 'pessoa@exemplo.invalid',
  link: 'https://app.invalid/reset-password?token=abc',
  minutes: 30,
};

describe('passwordResetEmail', () => {
  it('writes the subject and the body from the catalog of the chosen language', () => {
    const { subject, text } = passwordResetEmail(message, pseudoMessages(ptBR));

    expect(textsOutsideTheCatalog([subject, ...text.split('\n')], [message.link])).toEqual([]);
  });

  it('carries the link alone on its line and says how long it lasts', () => {
    const { text } = passwordResetEmail(message, ptBR);

    expect(text.split('\n')).toContain(message.link);
    expect(text).toContain('30 minutos');
  });
});
