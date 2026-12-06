import { randomUUID } from 'node:crypto';
import type { SetlistState } from '@missa/api-client';
import { publishRevision } from '@missa/domain';
import type { Capability, MinistryEvent, SetlistItem } from '@missa/domain';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  PreconditionFailedException,
} from '@nestjs/common';
import { CatalogReferences } from '../catalog';
import { Database } from '../database/database';
import type { Queryable } from '../database/database';
import { Events } from '../events';
import { MinistryAccess } from '../ministries';
import {
  draftItems,
  draftVersion,
  insertRevision,
  latestRevision,
  lockSetlist,
  replaceDraft,
  wasPublished,
} from './setlist-store';

/** Validador forte do rascunho para `If-Match`. */
export const etagOf = (version: number) => `"${version}"`;

@Injectable()
export class Setlists {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(Events) private readonly events: Events,
    @Inject(MinistryAccess) private readonly access: MinistryAccess,
    @Inject(CatalogReferences) private readonly catalog: CatalogReferences,
  ) {}

  async state(userId: string, eventId: string): Promise<SetlistState> {
    const event = await this.events.get(userId, eventId);
    const capabilities = await this.access.capabilitiesOf(userId, event.ministryId);
    const canEdit = capabilities.includes('manage_setlists');
    return {
      eventId,
      // Rascunho é invisível para quem não edita (US03).
      draft: { items: canEdit ? await draftItems(this.database, eventId) : [] },
      draftVersion: await draftVersion(this.database, eventId),
      published: await latestRevision(this.database, eventId),
      canEdit,
      canPublish: capabilities.includes('publish_setlists'),
    };
  }

  /** Última revisão publicada, para quem participa do ministério do evento. */
  async published(userId: string, eventId: string) {
    const event = await this.events.get(userId, eventId);
    return { event, revision: await latestRevision(this.database, eventId) };
  }

  async saveDraft(
    userId: string,
    eventId: string,
    ifMatch: string | undefined,
    items: readonly SetlistItem[],
  ): Promise<SetlistState> {
    await this.permitted(userId, eventId, 'manage_setlists');
    if (ifMatch === undefined) {
      throw new HttpException('precondition-required', HttpStatus.PRECONDITION_REQUIRED);
    }
    await this.database.transaction(async (tx) => {
      const version = await lockSetlist(tx, eventId);
      if (ifMatch !== etagOf(version)) throw new PreconditionFailedException('stale-draft');
      await this.requireUsable(tx, items, await draftItems(tx, eventId));
      await replaceDraft(tx, eventId, items);
    });
    return this.state(userId, eventId);
  }

  /** A mesma chave de idempotência nunca cria uma segunda revisão. */
  async publish(userId: string, eventId: string, idempotencyKey: string): Promise<SetlistState> {
    await this.permitted(userId, eventId, 'publish_setlists');
    await this.database.transaction(async (tx) => {
      await lockSetlist(tx, eventId);
      if (await wasPublished(tx, eventId, idempotencyKey)) return;
      const result = publishRevision({
        draft: { items: await draftItems(tx, eventId) },
        previous: await latestRevision(tx, eventId),
        id: randomUUID(),
        publishedAt: new Date().toISOString(),
        publishedBy: userId,
      });
      if (!result.ok) throw new BadRequestException(result.error);
      await insertRevision(tx, eventId, result.value, idempotencyKey);
    });
    return this.state(userId, eventId);
  }

  private async permitted(
    userId: string,
    eventId: string,
    capability: Capability,
  ): Promise<MinistryEvent> {
    const event = await this.events.get(userId, eventId);
    await this.access.requireCapability(userId, event.ministryId, capability);
    return event;
  }

  /**
   * Cada item aponta uma versão da música indicada. Só entra conteúdo publicado, e um tom
   * diferente do original exige a transposição concedida (ADR-014). Um item já presente
   * continua, mesmo que a música tenha sido retirada ou a concessão tenha acabado.
   */
  private async requireUsable(
    tx: Queryable,
    items: readonly SetlistItem[],
    current: readonly SetlistItem[],
  ): Promise<void> {
    const found = await this.catalog.versions(
      tx,
      items.map((item) => item.songVersionId),
    );
    const kept = new Set(current.map((item) => `${item.itemKey} ${item.songVersionId}`));
    const keptInKey = new Set(
      current.map((item) => `${item.itemKey} ${item.songVersionId} ${item.eventKey}`),
    );
    for (const item of items) {
      const version = found.get(item.songVersionId);
      if (version?.songId !== item.songId) throw new BadRequestException('unknown-version');
      if (!version.publishable && !kept.has(`${item.itemKey} ${item.songVersionId}`)) {
        throw new BadRequestException('unpublished-version');
      }
      const transposed = item.eventKey !== version.originalKey;
      const inKey = `${item.itemKey} ${item.songVersionId} ${item.eventKey}`;
      if (transposed && !version.permissions.transposition && !keptInKey.has(inKey)) {
        throw new BadRequestException('transposition-not-allowed');
      }
    }
  }
}
