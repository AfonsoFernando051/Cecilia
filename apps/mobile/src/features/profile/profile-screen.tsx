import {
  useActiveMinistry,
  useDownloads,
  useIsModerator,
  usePreferences,
  useSession,
} from '@missa/app-core';
import { useRouter } from 'expo-router';
import { useThemeContext, type ThemePreference } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { LoadingState } from '../../ui/states';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Muted, Strong } from '../../ui/text';
import { PrototypeTools } from './prototype-tools';

const THEMES: ReadonlyArray<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: 'Do sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
];

export function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useSession();
  const { ministries } = useActiveMinistry();
  const preferences = usePreferences();
  const downloads = useDownloads();
  const { preference, setPreference } = useThemeContext();
  const isModerator = useIsModerator();

  const leave = async () => {
    await downloads.clearAll();
    await signOut();
  };

  return (
    <Screen title="Perfil">
      {!user ? (
        <LoadingState />
      ) : (
        <Panel>
          <Strong>{user.displayName}</Strong>
          <Muted>{user.email}</Muted>
          {ministries.map((m) => (
            <Muted key={m.ministry.id}>
              {m.ministry.name} · {m.roleName}
            </Muted>
          ))}
        </Panel>
      )}
      <Panel>
        <Heading>Preferências deste aparelho</Heading>
        <SelectField
          label="Tema do aplicativo"
          value={preference}
          options={THEMES}
          onChange={setPreference}
        />
        <SwitchRow
          label="Mostrar acordes no modo músico"
          value={preferences.showChords}
          onChange={preferences.setShowChords}
        />
      </Panel>
      <Button label="Calendário" variant="outline" onPress={() => router.push('/calendar')} />
      <Button label="Downloads" variant="outline" onPress={() => router.push('/downloads')} />
      <Button label="Planos" variant="outline" onPress={() => router.push('/plans')} />
      {isModerator && (
        <Button label="Moderação" variant="outline" onPress={() => router.push('/moderation')} />
      )}
      <PrototypeTools />
      <Button label="Sair da conta" variant="outline" onPress={() => void leave()} />
      <Muted>A exclusão de conta ainda não está disponível neste protótipo.</Muted>
    </Screen>
  );
}
