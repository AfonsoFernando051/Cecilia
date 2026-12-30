import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { TeamNote } from '@missa/domain';

const NOTES: readonly TeamNote[] = [
  { audience: 'everyone', text: 'começa à capela' },
  { audience: 'guitar', text: 'entra só no refrão' },
];

/** Publica a missa de domingo com anotações na primeira música, pela conta da coordenação. */
export async function publishTeamNotes({ client, controls }: MockApiClient): Promise<void> {
  const viewer = (await client.session.me())?.id;
  await controls.signInAs(MOCK_IDS.users.ana);
  const { draft, draftVersion } = await client.setlists.get(MOCK_IDS.events.sundayMass);
  const items = draft.items.map((item, index) => (index === 0 ? { ...item, notes: NOTES } : item));
  await client.setlists.saveDraft(MOCK_IDS.events.sundayMass, { items }, draftVersion);
  await client.setlists.publish(MOCK_IDS.events.sundayMass, 'com-anotacoes');
  if (viewer) await controls.signInAs(viewer);
}
