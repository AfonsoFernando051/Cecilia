import { momentKey } from '../setlists/moments';
import type { MomentTemplateContent } from './moment-template';

/** Da versão pública para a atualização em análise. */
export interface TemplateChanges {
  /** O texto anterior, só quando mudou. */
  readonly name: string | null;
  readonly description: string | null;
  readonly added: readonly string[];
  readonly removed: readonly string[];
  /** Os momentos que ficaram mudaram de ordem entre si. */
  readonly reordered: boolean;
}

export function templateChanges(
  before: MomentTemplateContent,
  after: MomentTemplateContent,
): TemplateChanges {
  const keysOf = ({ moments }: MomentTemplateContent) => moments.map(momentKey);
  const [old, current] = [keysOf(before), keysOf(after)];
  const keptBefore = old.filter((key) => current.includes(key));
  const keptAfter = current.filter((key) => old.includes(key));
  return {
    name: before.name === after.name ? null : before.name,
    description: before.description === after.description ? null : before.description,
    added: after.moments.filter((moment) => !old.includes(momentKey(moment))),
    removed: before.moments.filter((moment) => !current.includes(momentKey(moment))),
    reordered: keptBefore.some((key, index) => key !== keptAfter[index]),
  };
}

/** O mesmo texto e os mesmos momentos, na mesma ordem. */
export const isSameTemplate = (a: MomentTemplateContent, b: MomentTemplateContent): boolean =>
  a.name === b.name &&
  a.description === b.description &&
  a.moments.length === b.moments.length &&
  a.moments.every((moment, index) => moment === b.moments[index]);
