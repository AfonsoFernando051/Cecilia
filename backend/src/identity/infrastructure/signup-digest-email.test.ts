import { interfaceMessages } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { signupDigestEmail } from './signup-digest-email';

const email = (names: string[]) =>
  signupDigestEmail(
    { to: 'admin@example.test', day: '2026-12-29', names },
    'https://app.example.test/admin',
    interfaceMessages,
  );

describe('signupDigestEmail (BR85)', () => {
  it('lists the accounts of the day and links to the administration area', () => {
    expect(email(['Maria S.', ''])).toEqual({
      subject: '2 contas novas no Cecília',
      text: [
        'Em 29/12/2026, 2 pessoas criaram conta no Cecília:',
        '',
        '- Maria S.',
        '- Alguém',
        '',
        'Veja as contas na área de administração:',
        'https://app.example.test/admin',
        '',
        'Para não receber este resumo, desligue-o na mesma área, em “Contas novas”.',
      ].join('\n'),
    });
  });

  it('stays short on a busy day', () => {
    const { subject, text } = email(Array.from({ length: 100 }, () => 'Ana'));

    expect(subject).toBe('100 contas novas no Cecília');
    expect(text.match(/- Ana/g)).toHaveLength(30);
    expect(text).toContain('e mais 70');
  });
});
