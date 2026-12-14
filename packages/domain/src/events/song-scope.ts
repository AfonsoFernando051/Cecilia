import type { SongTheme } from '../catalog/themes';
import type { EventType } from './types';

/**
 * A categoria de música que o repertório de um evento oferece, ou `undefined` quando oferece
 * todas. O evento de Resenha/Fraternidade só oferece as músicas dessa categoria (BR30).
 */
export function songThemeOfEvent(type: EventType): SongTheme | undefined {
  return type === 'fellowship' ? 'fellowship' : undefined;
}
