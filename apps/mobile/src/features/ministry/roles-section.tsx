import type { MinistryDetail } from '@missa/api-client';
import type { MinistryActions } from '@missa/app-core';
import { CAPABILITIES, capabilityLabels } from '@missa/domain';
import { Panel } from '../../ui/panel';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Strong } from '../../ui/text';

/** Permissões configuráveis por papel (RF04, BR02). */
export function RolesSection({
  ministryId,
  detail,
  run,
}: {
  ministryId: string;
  detail: MinistryDetail;
  run: MinistryActions;
}) {
  return (
    <>
      <Heading>Papéis e permissões</Heading>
      {detail.roles.map((role) => (
        <Panel key={role.id}>
          <Strong>{role.name}</Strong>
          {CAPABILITIES.map((capability) => (
            <SwitchRow
              key={capability}
              label={capabilityLabels[capability]}
              accessibilityLabel={`${role.name}: ${capabilityLabels[capability]}`}
              value={role.capabilities.includes(capability)}
              onChange={(granted) =>
                void run((api) =>
                  api.ministries.applyChange(ministryId, {
                    kind: 'set-role-capabilities',
                    roleId: role.id,
                    capabilities: granted
                      ? [...role.capabilities, capability]
                      : role.capabilities.filter((c) => c !== capability),
                  }),
                )
              }
            />
          ))}
        </Panel>
      ))}
    </>
  );
}
