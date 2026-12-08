import { demoUsers } from '@missa/api-client/mock';
import {
  useDownloads,
  useMockControls,
  useMockSettings,
  useSession,
  useMessages,
} from '@missa/app-core';
import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Muted } from '../../ui/text';

/** Painel para demonstrar estados do protótipo. Não existe no produto final. */
export function PrototypeTools() {
  const t = useMessages();
  const controls = useMockControls();
  const settings = useMockSettings();
  const queryClient = useQueryClient();
  const downloads = useDownloads();
  const { user, signIn, signOut } = useSession();

  const toggle = (next: Parameters<typeof controls.set>[0]) => {
    controls.set(next);
    void queryClient.invalidateQueries();
  };

  const switchUser = async (userId: string) => {
    const target = demoUsers.find((demo) => demo.id === userId);
    if (!target) return;
    await downloads.clearAll();
    await signIn(target.email, 'demonstracao');
  };

  const reset = async () => {
    await downloads.clearAll();
    await signOut();
    controls.reset();
  };

  return (
    <Panel>
      <Heading>{t.prototypeTools.title}</Heading>
      <Badge label={t.common.mock} tone="mock" />
      <Muted>{t.prototypeTools.explanation}</Muted>
      <SelectField
        label={t.prototypeTools.accountInUse}
        value={user?.id ?? ''}
        options={demoUsers.map((demo) => ({ value: demo.id, label: demo.displayName }))}
        onChange={(userId) => void switchUser(userId)}
      />
      <SwitchRow
        label={t.prototypeTools.simulateOffline}
        value={settings.offline}
        onChange={(offline) => toggle({ offline })}
      />
      <SwitchRow
        label={t.prototypeTools.emptyCatalog}
        value={settings.emptyCatalog}
        onChange={(emptyCatalog) => toggle({ emptyCatalog })}
      />
      <Button label={t.prototypeTools.restore} variant="outline" onPress={() => void reset()} />
    </Panel>
  );
}
