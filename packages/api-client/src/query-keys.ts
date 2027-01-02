import type { ArtistSearchInput, SongSearchInput, UserSearchInput } from './ports';

/** Chaves de cache compartilhadas pelos apps (React Query). */
export const queryKeys = {
  me: ['me'] as const,
  /** Com o que a conta entra (ADR-029). */
  signInMethods: ['sign-in-methods'] as const,
  /** Quando cada aviso sai, para a conta (BR44). */
  notificationPreferences: ['notification-preferences'] as const,
  /** Os canais de push do servidor e se o aparelho desta sessão recebe (BR45). */
  pushDevice: ['push-device'] as const,
  ministries: ['ministries'] as const,
  ministry: (ministryId: string) => ['ministries', ministryId] as const,
  events: (ministryId: string) => ['events', ministryId] as const,
  /** As repetições que ainda valem no ministério (BR42). */
  recurrences: (ministryId: string) => ['recurrences', ministryId] as const,
  recurrence: (recurrenceId: string) => ['recurrence', recurrenceId] as const,
  /** Prefixo de todas as buscas de locais do ministério. */
  locationsOf: (ministryId: string) => ['locations', ministryId] as const,
  locations: (ministryId: string, search: string) => ['locations', ministryId, search] as const,
  /** Prefixo de todos os eventos abertos. */
  anyEvent: ['event'] as const,
  event: (eventId: string) => ['event', eventId] as const,
  songs: (input: SongSearchInput) => ['songs', input] as const,
  artists: (input: ArtistSearchInput) => ['artists', input] as const,
  artist: (artistId: string) => ['artist', artistId] as const,
  song: (songId: string) => ['song', songId] as const,
  songVersion: (versionId: string) => ['song-version', versionId] as const,
  liturgyDay: (date: string) => ['liturgy', 'day', date] as const,
  liturgyMonth: (year: number, month: number) => ['liturgy', 'month', year, month] as const,
  suggestions: (date: string, moment: string) => ['liturgy', 'suggestions', date, moment] as const,
  /** O repertório é um só para todas as datas do evento: a chave é `seriesIdOf` (BR39). */
  setlist: (setlistId: string) => ['setlist', setlistId] as const,
  offlineManifest: (eventId: string) => ['offline-manifest', eventId] as const,
  /** A escala de uma data; o prefixo com o evento não a inclui, porque muda à parte (BR59). */
  anyRoster: ['roster'] as const,
  roster: (eventId: string) => ['roster', eventId] as const,
  rosterInvitations: ['roster-invitations'] as const,
  /** Convidados e links de um evento, para quem gerencia eventos (BR62). */
  eventGuests: (eventId: string) => ['event-guests', eventId] as const,
  /** Os eventos em que a pessoa é convidada. */
  guestEvents: ['guest-events'] as const,
  eventInvitation: (code: string) => ['event-invitation', code] as const,
  setlistShare: (eventId: string) => ['setlist-share', eventId] as const,
  sharedSetlist: (code: string) => ['shared-setlist', code] as const,
  /** Os lembretes particulares da conta (BR72). */
  songNotes: ['song-notes'] as const,
  momentTemplates: ['moment-templates'] as const,
  /** Sob a chave de cima: compartilhar ou retirar um atualiza as duas listas. */
  publicMomentTemplates: ['moment-templates', 'public'] as const,
  playlists: ['playlists'] as const,
  playlist: (playlistId: string) => ['playlists', playlistId] as const,
  offlinePlaylist: (playlistId: string) => ['offline-playlist', playlistId] as const,
  moderation: ['moderation'] as const,
  templateModeration: ['template-moderation'] as const,
  moderationCase: (songId: string) => ['moderation', songId] as const,
  /** Prefixo de todas as buscas de contas. */
  allAdminUsers: ['admin-users'] as const,
  adminUsers: (input: UserSearchInput) => ['admin-users', input] as const,
  linkFill: ['link-fill'] as const,
  usage: ['usage'] as const,
  signupNotices: ['signup-notices'] as const,
};
