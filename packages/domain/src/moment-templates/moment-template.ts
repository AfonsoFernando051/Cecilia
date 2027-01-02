import { hasNamedMoments, type MomentsType } from '../events/song-scope';
import type { EventType } from '../events/types';
import { LITURGICAL_MOMENTS } from '../liturgy/types';
import {
  liturgicalMomentsOf,
  MOMENT_NAME_MAX_LENGTH,
  momentKey,
  normalizeMomentName,
} from '../setlists/moments';
import { fail, ok, type Result } from '../shared/result';
import type { TemplateSharing } from './template-sharing';

/** Limites do template (BR73); o servidor os aplica. */
export const TEMPLATE_NAME_MAX = 60;
export const TEMPLATE_DESCRIPTION_MAX = 200;
export const TEMPLATE_MOMENTS_MAX = 40;
export const TEMPLATES_PER_ACCOUNT_MAX = 50;

/** Os tipos de evento que têm template. */
export const MOMENT_TEMPLATE_TYPES = [
  'mass',
  'retreat',
  'wedding',
] as const satisfies readonly MomentsType[];
export type MomentTemplateType = (typeof MOMENT_TEMPLATE_TYPES)[number];

/** Os templates que um evento aceita: os do tipo dele e, no ensaio, todos (BR74). */
export function templateTypesOf(type: EventType): readonly MomentTemplateType[] {
  if (type === 'rehearsal') return MOMENT_TEMPLATE_TYPES;
  return hasNamedMoments(type) ? [type] : [];
}

export interface MomentTemplateContent {
  readonly name: string;
  /** Vazia quando a pessoa não escreveu nada. */
  readonly description: string;
  /** Nomes livres ou, no template de missa, os códigos dos momentos do rito. */
  readonly moments: readonly string[];
}

/** Lista de momentos da conta, para começar um repertório (BR73). O tipo não muda. */
export interface MomentTemplate extends MomentTemplateContent {
  readonly id: string;
  readonly type: MomentTemplateType;
  /** Sobe uma unidade a cada mudança. */
  readonly revision: number;
  readonly updatedAt: string;
  /** Como está para os outros (BR78). Ausente fora da lista e em servidores anteriores. */
  readonly sharing?: TemplateSharing;
}

/** Um template aprovado, para todos: sem o autor, que só a moderação vê (BR78). */
export interface PublicMomentTemplate extends MomentTemplateContent {
  readonly id: string;
  readonly type: MomentTemplateType;
}

export type MomentTemplateError =
  | 'invalid-template-name'
  | 'invalid-template-description'
  | 'invalid-template-moments'
  | 'duplicate-template-moment';

const fits = (text: string, max: number) => text.length > 0 && text.length <= max;

/** O conteúdo arrumado, ou por que ele não serve. */
export function checkMomentTemplate(
  type: MomentTemplateType,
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
  if (type !== 'mass') return ok({ name, description, moments });
  if (liturgicalMomentsOf(moments).length < moments.length) return fail('invalid-template-moments');
  const inOrder = LITURGICAL_MOMENTS.filter((moment) => moments.includes(moment));
  return ok({ name, description, moments: inOrder });
}
