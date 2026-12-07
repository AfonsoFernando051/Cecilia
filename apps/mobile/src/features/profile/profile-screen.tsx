import {
  useActiveMinistry,
  useApiMode,
  useFeatures,
  useIsModerator,
  usePreferences,
  useSession,
  useSignOut,
} from '@missa/app-core';
import { paletteLabels, paletteNames } from '@missa/design-tokens';
import { useRouter } from 'expo-router';
import { useThemeContext, type ThemePreference } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { AlertMessage, LoadingState } from '../../ui/states';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Muted, Strong } from '../../ui/text';
import { DeleteAccount } from './delete-account';
import { PrototypeTools } from './prototype-tools';

const THEMES: ReadonlyArray<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: 'Do sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
];

const PALETTES = paletteNames.map((value) => ({ value, label: paletteLabels[value] }));

export function ProfileScreen() {
  const router = useRouter();
  const { user } = useSession();
  const { signOut, pending, error } = useSignOut();
  const { ministries } = useActiveMinistry();
  const preferences = usePreferences();
  const { theme, preference, setPreference, setPalette } = useThemeContext();
  const isModerator = useIsModerator();
  const features = useFeatures();
  const demo = useApiMode() === 'demo';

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
        <SelectField label="Cores" value={theme.palette} options={PALETTES} onChange={setPalette} />
        {features.setlists && (
          <SwitchRow
            label="Mostrar acordes no modo músico"
            value={preferences.showChords}
            onChange={preferences.setShowChords}
          />
        )}
      </Panel>
      {features.liturgy && (
        <Button label="Calendário" variant="outline" onPress={() => router.push('/calendar')} />
      )}
      {features.downloads && (
        <Button label="Downloads" variant="outline" onPress={() => router.push('/downloads')} />
      )}
      {features.plans && (
        <Button label="Planos" variant="outline" onPress={() => router.push('/plans')} />
      )}
      {isModerator && features.moderation && (
        <Button label="Moderação" variant="outline" onPress={() => router.push('/moderation')} />
      )}
      {demo && <PrototypeTools />}
      <Button
        label="Sair da conta"
        variant="outline"
        disabled={pending}
        onPress={() => void signOut()}
      />
      {error && <AlertMessage>{error}</AlertMessage>}
      <DeleteAccount />
    </Screen>
  );
}
