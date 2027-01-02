import type { TemplateSharing } from '@missa/domain';
import { interfaceMessages as t } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { describeTemplateSharing } from './template-sharing';

const sharing = (change: Partial<TemplateSharing> = {}): TemplateSharing => ({
  published: false,
  review: 'none',
  reason: null,
  ...change,
});

describe('describeTemplateSharing (BR78)', () => {
  it('says nothing when the server does not tell', () => {
    expect(describeTemplateSharing(undefined, t)).toBeNull();
  });

  it.each([
    [sharing(), 'Só para você', 'Compartilhar com todos'],
    [sharing({ review: 'pending' }), 'Em análise', null],
    [sharing({ published: true }), 'Disponível para todos', 'Enviar atualização'],
    [
      sharing({ published: true, review: 'pending' }),
      'Disponível para todos · atualização em análise',
      null,
    ],
  ])('names the state and what to send next: %o', (state, status, send) => {
    expect(describeTemplateSharing(state, t)).toMatchObject({ status, send, reason: null });
  });

  it('carries the reason of the moderation', () => {
    expect(
      describeTemplateSharing(sharing({ review: 'rejected', reason: 'Repetido' }), t),
    ).toMatchObject({ status: 'Recusado', reason: 'Motivo: Repetido' });
    expect(
      describeTemplateSharing(
        sharing({ published: true, review: 'rejected', reason: 'Repetido' }),
        t,
      ),
    ).toMatchObject({ status: 'Disponível para todos · atualização recusada' });
    expect(
      describeTemplateSharing(sharing({ review: 'taken-down', reason: 'Nomes' }), t),
    ).toMatchObject({ status: 'Retirado pela moderação', reason: 'Motivo: Nomes' });
  });

  it('lets the author cancel what waits and stop what is public', () => {
    expect(
      describeTemplateSharing(sharing({ published: true, review: 'pending' }), t),
    ).toMatchObject({ canCancel: true, canStop: true });
    expect(describeTemplateSharing(sharing(), t)).toMatchObject({
      canCancel: false,
      canStop: false,
    });
  });
});
