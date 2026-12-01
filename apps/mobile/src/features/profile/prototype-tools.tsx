import { demoUsers } from '@missa/api-client/mock';
import { useDownloads, useMockControls, useMockSettings, useSession } from '@missa/app-core';
import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Muted } from '../../ui/text';

/** Painel para demonstrar estados do protótipo. Não existe no produto final. */
export function PrototypeTools() {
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
      <Heading>Ferramentas do protótipo</Heading>
      <Badge label="Mock" tone="mock" />
      <Muted>Simulam situações do servidor para validar estados da interface.</Muted>
      <SelectField
        label="Conta em uso"
        value={user?.id ?? ''}
        options={demoUsers.map((demo) => ({ value: demo.id, label: demo.displayName }))}
        onChange={(userId) => void switchUser(userId)}
      />
      <SwitchRow
        label="Simular sem conexão"
        value={settings.offline}
        onChange={(offline) => toggle({ offline })}
      />
      <SwitchRow
        label="Catálogo vazio"
        value={settings.emptyCatalog}
        onChange={(emptyCatalog) => toggle({ emptyCatalog })}
      />
      <Button label="Restaurar dados fictícios" variant="outline" onPress={() => void reset()} />
    </Panel>
  );
}
