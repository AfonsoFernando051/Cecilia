import type {
  AuditAction,
  Capability,
  Entitlement,
  EventStatus,
  EventType,
  LiturgicalColorName,
  LiturgicalMoment,
  LiturgicalSeason,
  SongStatus,
  SuggestionReason,
} from '@missa/domain';

/**
 * Catálogo em português, referência dos demais: o tipo `Messages` sai dele. Um idioma que
 * não tiver todos os textos não compila.
 */
export const ptBR = {
  moments: {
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
  } satisfies Record<LiturgicalMoment, string>,
  seasons: {
    advent: 'Advento',
    christmas: 'Natal',
    ordinary: 'Tempo Comum',
    lent: 'Quaresma',
    triduum: 'Tríduo Pascal',
    easter: 'Tempo Pascal',
  } satisfies Record<LiturgicalSeason, string>,
  liturgicalColors: {
    green: 'Verde',
    purple: 'Roxo',
    white: 'Branco',
    red: 'Vermelho',
    rose: 'Rosa',
  } satisfies Record<LiturgicalColorName, string>,
  capabilities: {
    manage_members: 'Gerenciar membros e permissões',
    manage_events: 'Gerenciar eventos',
    manage_setlists: 'Editar repertórios',
    publish_setlists: 'Publicar repertórios',
  } satisfies Record<Capability, string>,
  eventTypes: {
    mass: 'Missa',
    rehearsal: 'Ensaio',
    retreat: 'Retiro',
  } satisfies Record<EventType, string>,
  eventStatuses: {
    scheduled: 'Agendado',
    cancelled: 'Cancelado',
  } satisfies Record<EventStatus, string>,
  songStatuses: {
    published: 'Publicada',
    pending: 'Em moderação',
    rejected: 'Recusada',
    removed: 'Retirada',
  } satisfies Record<SongStatus, string>,
  auditActions: {
    'version-approved': 'Cifra aprovada',
    'version-rejected': 'Cifra recusada',
    'song-taken-down': 'Música retirada',
    'reports-dismissed': 'Denúncias arquivadas',
    'links-changed': 'Links alterados',
  } satisfies Record<AuditAction, string>,
  suggestionReasons: {
    moment: 'Indicada para o momento',
    season: 'Adequada ao tempo litúrgico',
    celebration: 'Marcada para esta celebração',
  } satisfies Record<SuggestionReason, string>,
  entitlements: {
    core_journey: 'Preparar e publicar repertórios',
    public_catalog: 'Biblioteca pública de cifras autorizadas',
    liturgy: 'Calendário litúrgico e sugestões',
    offline: 'Acesso offline ao repertório baixado',
    export: 'Exportação',
    auto_scroll: 'Rolagem automática',
    advanced_organization: 'Organização em escala',
    personalization: 'Personalização avançada',
  } satisfies Record<Entitlement, string>,
  /** O que as telas dizem de um calendário que ninguém conferiu ainda (ADR-023). */
  unreviewedCalendarNote:
    'Calculado e ainda não revisado. Não inclui datas nem transferências próprias do Brasil ou da diocese: o domingo celebrado pode ser outro.',
};
