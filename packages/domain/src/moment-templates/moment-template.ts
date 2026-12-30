import type { NamedMomentsEvent } from '../events/song-scope';
import { MOMENT_NAME_MAX_LENGTH, momentKey, normalizeMomentName } from '../setlists/moments';
import { fail, ok, type Result } from '../shared/result';

/** Limites do template (BR73); o servidor os aplica. */
export const TEMPLATE_NAME_MAX = 60;
export const TEMPLATE_DESCRIPTION_MAX = 200;
export const TEMPLATE_MOMENTS_MAX = 40;
export const TEMPLATES_PER_ACCOUNT_MAX = 50;

/** Os tipos de evento que têm template. */
export const MOMENT_TEMPLATE_TYPES = [
  'retreat',
  'wedding',
] as const satisfies readonly NamedMomentsEvent[];
export type MomentTemplateType = (typeof MOMENT_TEMPLATE_TYPES)[number];

export interface MomentTemplateContent {
  readonly name: string;
  /** Vazia quando a pessoa não escreveu nada. */
  readonly description: string;
  readonly moments: readonly string[];
}

/** Lista de momentos da conta, para começar um repertório (BR73). O tipo não muda. */
export interface MomentTemplate extends MomentTemplateContent {
  readonly id: string;
  readonly type: MomentTemplateType;
  /** Sobe uma unidade a cada mudança. */
  readonly revision: number;
  readonly updatedAt: string;
}

export type MomentTemplateError =
  | 'invalid-template-name'
  | 'invalid-template-description'
  | 'invalid-template-moments'
  | 'duplicate-template-moment';

const fits = (text: string, max: number) => text.length > 0 && text.length <= max;

/** O conteúdo arrumado, ou por que ele não serve. */
export function checkMomentTemplate(
  content: MomentTemplateContent,
): Result<MomentTemplateContent, MomentTemplateError> {
  const name = normalizeMomentName(content.name);
  const description = content.description.trim();
  const moments = content.moments.map(normalizeMomentName);
  if (!fits(name, TEMPLATE_NAME_MAX)) return fail('invalid-template-name');
  if (description.length > TEMPLATE_DESCRIPTION_MAX) return fail('invalid-template-description');
  if (moments.length === 0 || moments.length > TEMPLATE_MOMENTS_MAX) {
    return fail('invalid-template-moments');
  }
  if (!moments.every((moment) => fits(moment, MOMENT_NAME_MAX_LENGTH))) {
    return fail('invalid-template-moments');
  }
  if (new Set(moments.map(momentKey)).size !== moments.length) {
    return fail('duplicate-template-moment');
  }
  return ok({ name, description, moments });
}
