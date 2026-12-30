import { describe, expect, it } from 'vitest';
import { ptBR } from './messages';

function textsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(textsOf);
}

const { manual, ...interfaceTexts } = ptBR;
const manualTexts = textsOf(manual);

describe('the user manual', () => {
  it('quotes only labels that exist in the interface, so renaming a button shows up here', () => {
    const labels = new Set(textsOf(interfaceTexts));
    const quoted = manualTexts.flatMap((text) =>
      [...text.matchAll(/“([^”]+)”/g)].map(([, label]) => label ?? ''),
    );

    expect(quoted.length).toBeGreaterThan(50);
    expect(quoted.filter((label) => !labels.has(label))).toEqual([]);
  });

  it('covers every section a musician can reach', () => {
    const { navigation: n } = ptBR;
    const everything = manualTexts.join('\n');
    const sections = [
      n.home,
      n.events,
      n.library,
      n.playlists,
      n.ministry,
      n.profile,
      n.calendar,
      n.downloads,
      n.tuner,
      n.metronome,
      n.warmup,
      n.support,
      n.androidApp,
      ptBR.momentTemplates.title,
    ];

    expect(sections.filter((section) => !everything.includes(section))).toEqual([]);
  });

  it('gives each chapter its own address and something to read', () => {
    const ids = manual.chapters.map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => !/^[a-z]+(-[a-z]+)*$/.test(id))).toEqual([]);
    for (const { topics } of manual.chapters) {
      expect(topics.length).toBeGreaterThan(0);
      for (const { text, steps } of topics) expect(text || steps?.length).toBeTruthy();
    }
  });
});
