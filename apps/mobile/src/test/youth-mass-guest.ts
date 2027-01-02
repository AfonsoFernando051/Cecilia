import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';

const { events, users } = MOCK_IDS;

/** O Bruno aceita o convite para a missa do coral jovem, de um ministério de que não participa. */
export async function acceptYouthMass({ client, controls }: MockApiClient): Promise<void> {
  await controls.signInAs(users.carla);
  const { code } = await client.guests.createLink(events.youthMass);
  await controls.signInAs(users.bruno);
  await client.guests.accept(code);
}
