export type GuidePath = 'group' | 'personal';
type GuideStep = 'choose' | 'ministry' | 'event' | 'setlist' | 'done' | 'waiting';

export interface GuideProgress {
  readonly hidden: boolean;
  readonly path: GuidePath | null;
}

export interface FirstStepsStore {
  read(userId: string): Promise<string | null>;
  write(userId: string, value: string): Promise<void>;
}

export function readGuide(value: string | null): GuideProgress {
  const [visibility, path] = value?.split(':') ?? [];
  return {
    hidden: visibility === 'hidden',
    path: path === 'group' || path === 'personal' ? path : null,
  };
}

export function writeGuide({ hidden, path }: GuideProgress): string {
  return [hidden ? 'hidden' : 'visible', path ?? ''].join(':');
}

/** Undefined means the data is unavailable. Null means a successful lookup found no event. */
export function guideStep(
  path: GuidePath | null,
  hasMinistry: boolean,
  eventId: string | null | undefined,
  hasSongs: boolean | undefined,
): GuideStep {
  if (!path) return 'choose';
  if (!hasMinistry) return path === 'group' ? 'ministry' : 'waiting';
  if (eventId === undefined) return 'waiting';
  if (!eventId) return 'event';
  if (hasSongs === undefined) return 'waiting';
  return hasSongs ? 'done' : 'setlist';
}
