import { liturgicalMomentsOf, type MomentsType } from '@missa/domain';
import type { Messages } from '@missa/i18n';

/** O nome de um momento na tela: o livre, como escrito, ou o do rito, pelo código dele. */
export function momentLabel(t: Messages, type: MomentsType | null | undefined, moment: string) {
  const [liturgical] = type === 'mass' ? liturgicalMomentsOf([moment]) : [];
  return liturgical ? t.moments[liturgical] : moment;
}
