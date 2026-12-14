import {
  useActiveMinistry,
  useApiMode,
  useFeatures,
  useIsModerator,
  usePreferences,
  useSession,
  useSignOut,
  useMessages,
} from '@missa/app-core';
import { paletteNames } from '@missa/design-tokens';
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
import { GoogleLinkSection } from './google-link-section';
import { DemoTools } from './demo-tools';

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export function ProfileScreen() {
  const t = useMessages();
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
    <Screen title={t.profile.title}>
      {!user ? (
        <LoadingState />
      ) : (
        <Panel>
          <Strong>{user.displayName}</Strong>
          <Muted>{user.email}</Muted>
          {ministries.map((m) => (
            <Muted key={m.ministry.id}>
              {m.ministry.kind === 'group' ? `${m.ministry.name} · ${m.roleName}` : m.ministry.name}
            </Muted>
          ))}
        </Panel>
      )}
      <Panel>
        <Heading>{t.profile.preferences}</Heading>
        <SelectField
          label={t.profile.theme}
          value={preference}
          options={THEMES.map((value) => ({ value, label: t.profile.themes[value] }))}
          onChange={setPreference}
        />
        <SelectField
          label={t.profile.colors}
          value={theme.palette}
          options={paletteNames.map((value) => ({ value, label: t.profile.palettes[value] }))}
          onChange={setPalette}
        />
        {features.setlists && (
          <SwitchRow
            label={t.profile.showChords}
            value={preferences.showChords}
            onChange={preferences.setShowChords}
          />
        )}
      </Panel>
      {features.liturgy && (
        <Button
          label={t.navigation.calendar}
          variant="outline"
          onPress={() => router.push('/calendar')}
        />
      )}
      {features.downloads && (
        <Button
          label={t.navigation.downloads}
          variant="outline"
          onPress={() => router.push('/downloads')}
        />
      )}
      {features.plans && (
        <Button
          label={t.navigation.plans}
          variant="outline"
          onPress={() => router.push('/plans')}
        />
      )}
      {isModerator && features.moderation && (
        <Button
          label={t.navigation.moderation}
          variant="outline"
          onPress={() => router.push('/moderation')}
        />
      )}
      {demo && <DemoTools />}
      {user && <GoogleLinkSection email={user.email} />}
      <Button
        label={t.account.signOut}
        variant="outline"
        disabled={pending}
        onPress={() => void signOut()}
      />
      {error && <AlertMessage>{error}</AlertMessage>}
      <DeleteAccount />
    </Screen>
  );
}
