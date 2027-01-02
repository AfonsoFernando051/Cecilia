import type { User } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecordingTransactions } from '../../kernel/application/fakes';
import type {
  ReviewableTemplate,
  TemplateAuditLog,
  TemplateDecision,
  TemplatesForReview,
} from './ports';
import { TemplateModerationDesk } from './template-moderation';

const moderator: User = {
  id: 'mod-1',
  displayName: 'Moderação',
  email: 'm@x.test',
  isModerator: true,
  isAdmin: false,
};
const sent = (id: string, templateId: string | null, authorId: string | null) => ({
  template: { id, type: 'wedding', name: id, description: '', moments: ['Entrada'] } as const,
  templateId,
  authorId,
  submittedAt: '2027-01-01T12:00:00.000Z',
});

class FakeTemplates implements TemplatesForReview {
  readonly calls: string[] = [];
  waiting: ReviewableTemplate[] = [];
  shared: ReviewableTemplate[] = [];
  pending = () => Promise.resolve(this.waiting);
  published = () => Promise.resolve(this.shared);
  names = () => Promise.resolve(new Map([['known', 'Casamento']]));
  approve = (id: string) => this.call(`approve ${id}`);
  reject = (id: string, reason: string) => this.call(`reject ${id}: ${reason}`);
  takeDown = (id: string, reason: string) => this.call(`take down ${id}: ${reason}`);

  private call(what: string) {
    this.calls.push(what);
    return Promise.resolve();
  }
}

class FakeAudit implements TemplateAuditLog {
  readonly recorded: unknown[] = [];
  decisions: TemplateDecision[] = [];
  recordTemplate(decision: unknown) {
    this.recorded.push(decision);
    return Promise.resolve();
  }
  recentTemplates = () => Promise.resolve(this.decisions);
}

let templates: FakeTemplates;
let audit: FakeAudit;
let desk: TemplateModerationDesk;

beforeEach(() => {
  templates = new FakeTemplates();
  audit = new FakeAudit();
  desk = new TemplateModerationDesk({
    templates,
    audit,
    accounts: {
      displayNames: () =>
        Promise.resolve(
          new Map([
            ['mod-1', 'Moderação'],
            ['ana', 'Ana'],
          ]),
        ),
    },
    transactions: new RecordingTransactions(),
    removedAccountName: 'Conta removida',
    approvedNote: 'Aprovado.',
  });
});

describe('TemplateModerationDesk (BR78)', () => {
  it('shows who sent each one, and the public copy an update would replace', async () => {
    templates.shared = [sent('public', 't-1', 'ana'), sent('orphan', null, null)];
    templates.waiting = [sent('update', 't-1', 'ana'), sent('mine', 't-2', 'mod-1')];

    const { submissions, published } = await desk.describe(moderator);

    expect(submissions).toMatchObject([
      { authorName: 'Ana', ownSubmission: false, published: { id: 'public' } },
      { authorName: 'Moderação', ownSubmission: true, published: null },
    ]);
    expect(published.map(({ authorName }) => authorName)).toEqual(['Ana', null]);
  });

  it('keeps the decision in the history after the template is gone', async () => {
    const decision = {
      actorId: 'gone',
      action: 'template-approved',
      note: 'Aprovado.',
      occurredAt: new Date('2027-01-01T12:00:00.000Z'),
    } as const;
    audit.decisions = [
      { ...decision, id: 'a', submissionId: 'known' },
      { ...decision, id: 'b', submissionId: 'deleted' },
    ];

    const { history } = await desk.describe(moderator);

    expect(history).toMatchObject([
      { actorName: 'Conta removida', templateName: 'Casamento' },
      { templateName: null },
    ]);
  });

  it('records each decision with its reason', async () => {
    await desk.review(moderator, 's-1', { kind: 'approve' });
    await desk.review(moderator, 's-2', { kind: 'reject', reason: 'Repetido' });
    await desk.takeDown(moderator, 's-3', 'Nome de pessoas');

    expect(templates.calls).toEqual([
      'approve s-1',
      'reject s-2: Repetido',
      'take down s-3: Nome de pessoas',
    ]);
    expect(audit.recorded).toEqual([
      { actorId: 'mod-1', action: 'template-approved', submissionId: 's-1', note: 'Aprovado.' },
      { actorId: 'mod-1', action: 'template-rejected', submissionId: 's-2', note: 'Repetido' },
      {
        actorId: 'mod-1',
        action: 'template-taken-down',
        submissionId: 's-3',
        note: 'Nome de pessoas',
      },
    ]);
  });
});
