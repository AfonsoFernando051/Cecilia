import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { songData } from './song-data';

/** Datas ainda saem do formatador em `pt-BR`; passam a seguir o idioma na última parte. */
export function dateWords(): string[] {
  const names = (options: Intl.DateTimeFormatOptions, count: number, dayOf: number) =>
    Array.from({ length: count }, (_, index) =>
      new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: 'UTC' }).format(
        new Date(Date.UTC(2026, dayOf === 0 ? index : 1, dayOf === 0 ? 15 : index + 1)),
      ),
    );
  const words = [...names({ month: 'long' }, 12, 0), ...names({ weekday: 'long' }, 7, 1)];
  const capitalized = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1));
  // A faixa das datas do evento mostra mês e dia da semana abreviados, sem o ponto.
  const short = [...names({ month: 'short' }, 12, 0), ...names({ weekday: 'short' }, 7, 1)].map(
    (word) => word.replace('.', ''),
  );
  return [...words, ...capitalized, ...short, 'de', 'às'];
}

/** O que as telas de eventos mostram e não se traduz: agenda, calendário e acervo. */
export async function eventData(mock: MockApiClient): Promise<string[]> {
  const events = await mock.client.events.list(MOCK_IDS.ministries.parish);
  const days = [
    ...(await mock.client.liturgy.month(2026, 11)),
    ...(await mock.client.liturgy.month(2026, 12)),
  ];
  const ministries = await mock.client.ministries.listMine();
  return [
    ...(await songData(mock)),
    ...dateWords(),
    ...events.flatMap((event) => [event.title, event.location]),
    ...days.flatMap((day) => [day.celebration, day.notice ?? '']),
    ...ministries.flatMap((summary) => [summary.ministry.name, summary.roleName]),
    // Nomes que os testes digitam.
    'Adoração',
  ].filter(Boolean);
}
