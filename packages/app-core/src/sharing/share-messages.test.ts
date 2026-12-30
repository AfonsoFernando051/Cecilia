import type { MinistryEvent } from '@missa/domain';
import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { eventInvitationMessage, setlistShareMessage } from './share-messages';

const NOW = new Date('2026-12-01T12:00:00Z');
const event: MinistryEvent = {
  id: 'event-1',
  ministryId: 'ministry-1',
  type: 'mass',
  title: 'Missa das 10h',
  startsAt: '2026-12-06T13:00:00Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Capela do bairro',
  status: 'scheduled',
  version: 1,
};

describe('the message that goes with an event invitation (BR62)', () => {
  it('says what the event is, when, where and what the link does', () => {
    expect(eventInvitationMessage(event, NOW, ptBR)).toBe(
      [
        'Convido você para tocar em “Missa das 10h”.',
        'Missa · Domingo, 6 de dezembro · 10:00',
        'Local: Capela do bairro',
        '',
        'Abra o link para ver o convite. Para aceitar, entre ou crie uma conta. Depois, as músicas do evento ficam no Cecília, app de repertórios e cifras.',
      ].join('\n'),
    );
  });

  it('leaves out the place when the event has none', () => {
    expect(eventInvitationMessage({ ...event, location: ' ' }, NOW, ptBR)).not.toContain('Local');
  });

  it('shows the whole period of a retreat', () => {
    const retreat = {
      ...event,
      type: 'retreat',
      endDate: '2026-12-08',
      endTime: '16:00',
    } as const;
    expect(eventInvitationMessage(retreat, NOW, ptBR)).toContain(
      'Retiro · Domingo, 6 de dezembro a terça-feira, 8 de dezembro · 10:00, término às 16:00',
    );
  });
});

describe('the message that goes with a setlist link (BR40)', () => {
  it('says which setlist it is and that no account is needed, without the place', () => {
    const message = setlistShareMessage(event, NOW, ptBR);
    expect(message).toBe(
      [
        'Este é o repertório de “Missa das 10h”.',
        'Missa · Domingo, 6 de dezembro',
        '',
        'Abra o link para ver as músicas e tocar, mesmo sem conta, no Cecília, app de repertórios e cifras.',
      ].join('\n'),
    );
    expect(message).not.toContain('Capela');
  });
});

describe('the messages of songs and ministries', () => {
  it('names the song, the artist and what is needed to open it', () => {
    expect(ptBR.song.share.message('Luz da Manhã', 'Banda Exemplo')).toBe(
      [
        'Veja a música “Luz da Manhã”, de Banda Exemplo.',
        '',
        'Ela está no Cecília, app de repertórios e cifras. Para abrir o link, entre ou crie uma conta.',
      ].join('\n'),
    );
    expect(ptBR.song.share.message('Luz da Manhã', '')).toContain('“Luz da Manhã”.\n');
  });

  it('names the ministry and what to do with the link', () => {
    expect(ptBR.ministries.invitations.linkMessage('Coro Exemplo')).toBe(
      [
        'Convido você para entrar no ministério “Coro Exemplo”.',
        '',
        'Nossos eventos e repertórios ficam no Cecília, app de repertórios e cifras. Abra o link, entre ou crie uma conta e confirme.',
      ].join('\n'),
    );
  });
});
