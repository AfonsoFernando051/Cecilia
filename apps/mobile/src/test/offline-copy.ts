import { mockHash } from '@missa/api-client/mock';
import { createInMemoryOfflineStore, installRevision } from '@missa/sync';

/** Um aparelho que já guardou o repertório do evento, com a cópia valendo até `validUntil`. */
export async function storeKeptUntil(eventId: string, validUntil: string) {
  const store = createInMemoryOfflineStore();
  await installRevision({
    store,
    hash: mockHash,
    downloadedAt: '2026-11-30T12:00:00.000Z',
    payloads: { 'copy-v1': '[G]Luz da cópia' },
    manifest: {
      eventId,
      eventTitle: 'Missa das 10h',
      revision: 1,
      validUntil,
      items: [
        {
          itemKey: 'copy-1',
          songVersionId: 'copy-v1',
          hash: mockHash('[G]Luz da cópia'),
          songTitle: 'Canção da cópia',
          originalKey: 'G',
          eventKey: 'G',
          moment: 'entrance',
          momentName: null,
          referenceUrl: null,
        },
      ],
    },
  });
  return store;
}
