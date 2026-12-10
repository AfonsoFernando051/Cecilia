'use client';

import type { MinistryDetail } from '@missa/api-client';
import { CAPABILITIES } from '@missa/domain';
import { type MinistryActions, useMessages } from '@missa/app-core';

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
  const t = useMessages();
  return (
    <section className="grid gap-3" aria-labelledby="roles-title">
      <h2 id="roles-title">{t.ministries.rolesTitle}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {detail.roles.map((role) => (
          <fieldset key={role.id} className="panel grid content-start gap-1 p-4">
            <legend className="float-left mb-2 font-semibold">{role.name}</legend>
            {CAPABILITIES.map((capability) => (
              <label key={capability} className="flex min-h-11 items-center gap-3 font-normal">
                <input
                  type="checkbox"
                  checked={role.capabilities.includes(capability)}
                  onChange={(e) => {
                    const capabilities = e.currentTarget.checked
                      ? [...role.capabilities, capability]
                      : role.capabilities.filter((c) => c !== capability);
                    void run(
                      (api) =>
                        api.ministries.applyChange(ministryId, {
                          kind: 'set-role-capabilities',
                          roleId: role.id,
                          capabilities,
                        }),
                      t.ministries.capabilitiesUpdated,
                    );
                  }}
                />
                {t.capabilities[capability]}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </section>
  );
}
