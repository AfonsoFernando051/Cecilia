import type { MomentTemplate } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  FixedClock,
  RecordingTransactions,
  refusalOf,
  SequentialIds,
} from '../../kernel/application/fakes';
import { InMemorySubmissions, templatesOf } from './fakes';
import { TemplateReview } from './template-review';
import { TemplateSharing } from './template-sharing';

const templateNamed = (id: string, name = 'Retiro curto'): MomentTemplate => ({
  id,
  type: 'retreat',
  name,
  description: '',
  moments: ['Acolhida', 'Envio'],
  revision: 1,
  updatedAt: '2026-12-30T12:00:00.000Z',
});

let owned: Map<string, MomentTemplate>;
let submissions: InMemorySubmissions;
let sharing: TemplateSharing;
let review: TemplateReview;

const statuses = () => submissions.stored.map(({ id, status }) => [id, status]);

beforeEach(() => {
  owned = new Map([['ana-1', templateNamed('ana-1')]]);
  submissions = new InMemorySubmissions();
  review = new TemplateReview(submissions);
  sharing = new TemplateSharing({
    templates: templatesOf('ana', owned),
    submissions,
    ids: new SequentialIds('sent'),
    clock: new FixedClock(new Date('2027-01-01T12:00:00.000Z')),
    transactions: new RecordingTransactions(),
  });
});

describe('TemplateSharing (BR78)', () => {
  it('sends a copy that later edits do not touch', async () => {
    await sharing.submit('ana', 'ana-1');
    owned.set('ana-1', templateNamed('ana-1', 'Outro nome'));

    expect(submissions.stored).toMatchObject([
      { id: 'sent-1', templateId: 'ana-1', name: 'Retiro curto', status: 'pending' },
    ]);
  });

  it('holds one submission per template and five per account', async () => {
    await sharing.submit('ana', 'ana-1');
    expect(await refusalOf(sharing.submit('ana', 'ana-1'))).toEqual({
      kind: 'conflict',
      code: 'template-in-review',
    });
    for (let n = 2; n <= 6; n++) owned.set(`ana-${n}`, templateNamed(`ana-${n}`));
    for (let n = 2; n <= 5; n++) await sharing.submit('ana', `ana-${n}`);

    expect(await refusalOf(sharing.submit('ana', 'ana-6'))).toEqual({
      kind: 'invalid',
      code: 'template-review-limit',
    });
  });

  it('answers another account as if the template did not exist', async () => {
    for (const attempt of [
      sharing.submit('bruno', 'ana-1'),
      sharing.cancel('bruno', 'ana-1'),
      sharing.stop('bruno', 'ana-1'),
    ]) {
      expect(await refusalOf(attempt)).toMatchObject({ kind: 'not-found' });
    }
  });

  it('replaces the public copy only when the update is approved', async () => {
    await sharing.submit('ana', 'ana-1');
    await review.approve('sent-1');
    expect(await refusalOf(sharing.submit('ana', 'ana-1'))).toEqual({
      kind: 'invalid',
      code: 'template-already-shared',
    });
    owned.set('ana-1', templateNamed('ana-1', 'Retiro novo'));
    await sharing.submit('ana', 'ana-1');

    expect((await sharing.listPublic()).map(({ name }) => name)).toEqual(['Retiro curto']);
    await review.approve('sent-2');
    expect(await sharing.listPublic()).toEqual([
      {
        id: 'sent-2',
        type: 'retreat',
        name: 'Retiro novo',
        description: '',
        moments: ['Acolhida', 'Envio'],
      },
    ]);
    expect(statuses()).toEqual([
      ['sent-2', 'approved'],
      ['sent-1', 'replaced'],
    ]);
  });

  it('stops sharing the public copy and the update that was waiting', async () => {
    expect(await refusalOf(sharing.stop('ana', 'ana-1'))).toMatchObject({
      code: 'template-not-shared',
    });
    await sharing.submit('ana', 'ana-1');
    await review.approve('sent-1');
    owned.set('ana-1', templateNamed('ana-1', 'Retiro novo'));
    await sharing.submit('ana', 'ana-1');

    await sharing.stop('ana', 'ana-1');

    expect(statuses()).toEqual([
      ['sent-2', 'cancelled'],
      ['sent-1', 'withdrawn'],
    ]);
  });

  it('cancels only what is waiting', async () => {
    await sharing.submit('ana', 'ana-1');
    await sharing.cancel('ana', 'ana-1');

    expect(statuses()).toEqual([['sent-1', 'cancelled']]);
    expect(await refusalOf(sharing.cancel('ana', 'ana-1'))).toMatchObject({
      code: 'template-not-in-review',
    });
  });
});

describe('TemplateReview (BR78)', () => {
  it('decides only what waits, and takes down only what is public', async () => {
    await sharing.submit('ana', 'ana-1');
    expect(await refusalOf(review.takeDown('sent-1', 'x'))).toMatchObject({
      code: 'template-not-shared',
    });
    await review.reject('sent-1', 'Repetido');

    expect(submissions.stored).toMatchObject([{ status: 'rejected', reason: 'Repetido' }]);
    expect(await refusalOf(review.approve('sent-1'))).toMatchObject({
      code: 'template-not-in-review',
    });
    expect(await refusalOf(review.reject('sent-9', 'x'))).toMatchObject({ kind: 'not-found' });
  });
});
