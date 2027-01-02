import { TEMPLATES_PER_ACCOUNT_MAX, type MomentTemplate } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import { InMemorySubmissions } from './fakes';
import { MomentTemplates } from './moment-templates';
import type { MomentTemplateRepository } from './ports';

type Stored = MomentTemplate & { ownerId: string };

class InMemoryTemplates implements MomentTemplateRepository {
  stored: Stored[] = [];
  locked: string[] = [];
  listOf(ownerId: string) {
    return Promise.resolve(this.stored.filter((t) => t.ownerId === ownerId));
  }
  lockOwner(ownerId: string) {
    this.locked.push(ownerId);
    return Promise.resolve();
  }
  count(ownerId: string) {
    return Promise.resolve(this.stored.filter((t) => t.ownerId === ownerId).length);
  }
  find(id: string, ownerId: string) {
    return Promise.resolve(this.stored.find((t) => t.id === id && t.ownerId === ownerId) ?? null);
  }
  insert(template: MomentTemplate, ownerId: string) {
    this.stored.push({ ...template, ownerId });
    return Promise.resolve();
  }
  replace(template: MomentTemplate) {
    this.stored = this.stored.map((t) => (t.id === template.id ? { ...t, ...template } : t));
    return Promise.resolve();
  }
  delete(id: string) {
    this.stored = this.stored.filter((t) => t.id !== id);
    return Promise.resolve();
  }
  deleteAllOf(ownerId: string) {
    this.stored = this.stored.filter((t) => t.ownerId !== ownerId);
    return Promise.resolve();
  }
}

const NOW = new Date('2026-12-30T12:00:00.000Z');
const input = {
  type: 'retreat',
  name: ' Retiro  curto ',
  description: '',
  moments: ['Acolhida', 'Envio'],
} as const;

let templates: InMemoryTemplates;
let submissions: InMemorySubmissions;
let useCase: MomentTemplates;

const refusalOf = async (work: Promise<unknown>) => {
  const error = await work.then(
    () => null,
    (caught: unknown) => caught,
  );
  if (!(error instanceof ApplicationError)) throw new Error('expected a refusal');
  return { kind: error.kind, code: error.code };
};

beforeEach(() => {
  templates = new InMemoryTemplates();
  submissions = new InMemorySubmissions();
  let next = 0;
  useCase = new MomentTemplates({
    templates,
    submissions,
    ids: { next: () => `template-${++next}` },
    clock: { now: () => NOW },
    transactions: { run: (work) => work() },
  });
});

describe('MomentTemplates (BR73)', () => {
  it('creates a tidy template at revision 1, serialized by account', async () => {
    const created = await useCase.create('ana', input);

    expect(created).toEqual({
      id: 'template-1',
      type: 'retreat',
      name: 'Retiro curto',
      description: '',
      moments: ['Acolhida', 'Envio'],
      revision: 1,
      updatedAt: NOW.toISOString(),
    });
    expect(templates.locked).toEqual(['ana']);
    expect(await useCase.list('ana')).toHaveLength(1);
    expect(await useCase.list('bruno')).toEqual([]);
  });

  it('refuses an invalid template and the one above the limit', async () => {
    expect(await refusalOf(useCase.create('ana', { ...input, moments: [] }))).toEqual({
      kind: 'invalid',
      code: 'invalid-template-moments',
    });
    for (let n = 0; n < TEMPLATES_PER_ACCOUNT_MAX; n++) await useCase.create('ana', input);

    expect(await refusalOf(useCase.create('ana', input))).toEqual({
      kind: 'invalid',
      code: 'template-limit',
    });
  });

  it('saves over the revision the person saw, and keeps the type', async () => {
    const { id } = await useCase.create('ana', input);
    const change = { name: 'Outro', description: 'Dois dias', moments: ['Envio'], revision: 1 };

    const saved = await useCase.save('ana', id, change);

    expect(saved).toMatchObject({
      type: 'retreat',
      name: 'Outro',
      moments: ['Envio'],
      revision: 2,
    });
    expect(await refusalOf(useCase.save('ana', id, change))).toEqual({
      kind: 'conflict',
      code: 'stale-template',
    });
  });

  it('answers another account as if the template did not exist', async () => {
    const { id } = await useCase.create('ana', input);

    const change = { ...input, revision: 1 };
    expect((await refusalOf(useCase.save('bruno', id, change))).kind).toBe('not-found');
    expect((await refusalOf(useCase.remove('bruno', id))).kind).toBe('not-found');
    expect(templates.stored).toHaveLength(1);
  });

  it('removes one, and all of them with the account', async () => {
    const { id } = await useCase.create('ana', input);
    await useCase.create('ana', input);
    await useCase.create('bruno', input);

    await useCase.remove('ana', id);
    expect(await useCase.list('ana')).toHaveLength(1);
    await useCase.eraseOf('ana');

    expect(submissions.released).toEqual(['ana']);
    expect(templates.stored.map((t) => t.ownerId)).toEqual(['bruno']);
  });
});
