import type { SongStatus } from './catalog/types';
import type { EventStatus, EventType } from './events/types';
import type { LiturgicalColorName, LiturgicalMoment, LiturgicalSeason } from './liturgy/types';
import type { Capability } from './ministries/permissions';
import type { AuditAction } from './moderation/audit';
import type { Entitlement } from './plans/types';
import type { SuggestionReason } from './suggestions/suggest-songs';

/** Rótulos de interface (pt-BR) para os valores do domínio. */
export const momentLabels: Readonly<Record<LiturgicalMoment, string>> = {
  entrance: 'Entrada',
  penitential: 'Ato penitencial',
  gloria: 'Glória',
  psalm: 'Salmo',
  gospel_acclamation: 'Aclamação ao Evangelho',
  offertory: 'Ofertório',
  holy: 'Santo',
  lamb_of_god: 'Cordeiro de Deus',
  communion: 'Comunhão',
  thanksgiving: 'Ação de graças',
  final: 'Final',
};

export const seasonLabels: Readonly<Record<LiturgicalSeason, string>> = {
  advent: 'Advento',
  christmas: 'Natal',
  ordinary: 'Tempo Comum',
  lent: 'Quaresma',
  triduum: 'Tríduo Pascal',
  easter: 'Tempo Pascal',
};

export const liturgicalColorLabels: Readonly<Record<LiturgicalColorName, string>> = {
  green: 'Verde',
  purple: 'Roxo',
  white: 'Branco',
  red: 'Vermelho',
  rose: 'Rosa',
};

export const capabilityLabels: Readonly<Record<Capability, string>> = {
  manage_members: 'Gerenciar membros e permissões',
  manage_events: 'Gerenciar eventos',
  manage_setlists: 'Editar repertórios',
  publish_setlists: 'Publicar repertórios',
};

export const eventTypeLabels: Readonly<Record<EventType, string>> = {
  mass: 'Missa',
  rehearsal: 'Ensaio',
  retreat: 'Retiro',
};

export const eventStatusLabels: Readonly<Record<EventStatus, string>> = {
  scheduled: 'Agendado',
  cancelled: 'Cancelado',
};

export const songStatusLabels: Readonly<Record<SongStatus, string>> = {
  published: 'Publicada',
  pending: 'Em moderação',
  rejected: 'Recusada',
  removed: 'Retirada',
};

export const auditActionLabels: Readonly<Record<AuditAction, string>> = {
  'version-approved': 'Cifra aprovada',
  'version-rejected': 'Cifra recusada',
  'song-taken-down': 'Música retirada',
  'reports-dismissed': 'Denúncias arquivadas',
  'links-changed': 'Links alterados',
};

export const suggestionReasonLabels: Readonly<Record<SuggestionReason, string>> = {
  moment: 'Indicada para o momento',
  season: 'Adequada ao tempo litúrgico',
  celebration: 'Marcada para esta celebração',
};

export const entitlementLabels: Readonly<Record<Entitlement, string>> = {
  core_journey: 'Preparar e publicar repertórios',
  public_catalog: 'Biblioteca pública de cifras autorizadas',
  liturgy: 'Calendário litúrgico e sugestões',
  offline: 'Acesso offline ao repertório baixado',
  export: 'Exportação',
  auto_scroll: 'Rolagem automática',
  advanced_organization: 'Organização em escala',
  personalization: 'Personalização avançada',
};

/** O que as telas dizem de um calendário que ninguém conferiu ainda (ADR-023). */
export const UNREVIEWED_CALENDAR_NOTE =
  'Calculado e ainda não revisado. Não inclui datas nem transferências próprias do Brasil ou da diocese: o domingo celebrado pode ser outro.';
