import type { SongTheme } from '../catalog/themes';
import type { EventType } from './types';

/**
 * A categoria de música que o repertório de um evento oferece, ou `undefined` quando oferece
 * todas. O evento de Resenha/Fraternidade só oferece as músicas dessa categoria (BR30).
 */
export function songThemeOfEvent(type: EventType): SongTheme | undefined {
  return type === 'fellowship' ? 'fellowship' : undefined;
}

/**
 * Só o evento de lista livre aceita uma playlist (BR34): a missa pede momentos, o retiro e o
 * casamento, nomes de momento, e a playlist não os tem.
 */
export function eventAcceptsPlaylist(type: EventType): boolean {
  return (
    type === 'rehearsal' ||
    type === 'praise-adoration' ||
    type === 'fellowship' ||
    type === 'novena'
  );
}

/** Os tipos em que a equipe dá nome aos momentos (BR17, BR63), no lugar dos da missa. */
export type NamedMomentsEvent = Extract<EventType, 'retreat' | 'wedding'>;

/** Como o repertório se divide: nos momentos do rito ou em nomes dados pela equipe (BR76). */
export type MomentsType = 'mass' | NamedMomentsEvent;

export function hasNamedMoments(type: EventType): type is NamedMomentsEvent {
  return type === 'retreat' || type === 'wedding';
}
