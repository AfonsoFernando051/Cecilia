import { ptBR } from '@missa/i18n';
import { formatDayAndMonth } from '@missa/app-core';
import { fireEvent, screen } from '@testing-library/react-native';

const MONTHS_TO_SEARCH = 24;

/** Nome que o leitor de tela dá a um dia do seletor de data. */
export const dayName = (day: string) => `${formatDayAndMonth(day, ptBR)} de ${day.slice(0, 4)}`;

/** Abre o campo de data e escolhe o dia (AAAA-MM-DD), navegando pelos meses. */
export async function pickDate(field: string, day: string) {
  await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${field}:`) }));
  const find = () => screen.queryByRole('button', { name: dayName(day) });
  for (const [button, steps] of [
    ['Próximo mês', MONTHS_TO_SEARCH],
    ['Mês anterior', MONTHS_TO_SEARCH * 2],
  ] as const) {
    for (let step = 0; step < steps && !find(); step += 1) {
      await fireEvent.press(screen.getByRole('button', { name: button }));
    }
  }
  await fireEvent.press(screen.getByRole('button', { name: dayName(day) }));
}

/** Abre o campo de horário e escolhe hora e minuto (HH:MM). */
export async function pickTime(field: string, time: string) {
  const [hour = '', minute = ''] = time.split(':');
  await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${field}:`) }));
  await fireEvent.press(screen.getByRole('radio', { name: `${hour} horas` }));
  await fireEvent.press(screen.getByRole('radio', { name: `${minute} minutos` }));
  await fireEvent.press(screen.getByRole('button', { name: `Usar ${time}` }));
}
