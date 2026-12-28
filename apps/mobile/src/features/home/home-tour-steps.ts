import type { Messages } from '@missa/i18n';

/**
 * O tour no app, na ordem em que os controles aparecem no Início. As abas ficam fora do alcance do
 * destaque: o último passo fala delas.
 */
export const HOME_TOUR_STEPS = [
  'space',
  'events',
  'calendar',
  'library',
  'downloads',
  'instrument',
  'vocal',
  'sections',
] as const satisfies ReadonlyArray<keyof Messages['homeTour']['steps']>;
export type HomeTourStepName = (typeof HOME_TOUR_STEPS)[number];

export const isHomeTourStep = (name: string | undefined): name is HomeTourStepName =>
  (HOME_TOUR_STEPS as readonly (string | undefined)[]).includes(name);

/** Nome, posição e texto de um passo, como o Copilot os pede. */
export const homeTourStep = (name: HomeTourStepName, t: Messages) => ({
  name,
  order: HOME_TOUR_STEPS.indexOf(name) + 1,
  text: t.homeTour.steps[name].text,
});
