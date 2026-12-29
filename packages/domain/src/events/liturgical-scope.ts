import type { EventType } from './types';

/**
 * Se o evento mostra o dia do calendário litúrgico. Só a missa segue o dia litúrgico; ensaio,
 * louvor e adoração, retiro, resenha/fraternidade, novena e casamento não mostram celebração, tempo nem cor
 * (BR32).
 */
export function followsLiturgicalCalendar(type: EventType): boolean {
  return type === 'mass';
}
