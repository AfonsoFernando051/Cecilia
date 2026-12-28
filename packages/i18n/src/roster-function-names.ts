import type { RosterFunctions } from '@missa/domain';
import type { Messages } from './messages';

/** As funções de uma pessoa na escala, numa linha; as criadas, como foram escritas. */
export const rosterFunctionNames = (
  { functions, customFunctions }: RosterFunctions,
  t: Messages,
): string => [...functions.map((name) => t.roster.functions[name]), ...customFunctions].join(', ');
