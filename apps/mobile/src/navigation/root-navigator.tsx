import { useAccess } from '@missa/app-core';
import { Stack } from 'expo-router';
import { Screen } from '../ui/screen';
import { ErrorState, LoadingState } from '../ui/states';

const MEMBER_ROUTES = [
  '(tabs)',
  'events/new',
  'events/[id]',
  'events/[id]/edit',
  'songs/new',
  'songs/[id]',
  'songs/[id]/new-version',
  'play/[eventId]',
  'downloads',
  'calendar',
  'plans',
  'moderation',
  'moderation/[id]',
  'join',
] as const;

/** Guarda de rotas pela sessão (UX; o servidor decide o acesso). */
export function RootNavigator() {
  const access = useAccess();

  if (access.state === 'loading' || access.state === 'error') {
    return (
      <Screen title="Missa Música">
        {access.state === 'error' ? (
          <ErrorState error={access.error} onRetry={access.retry} />
        ) : (
          <LoadingState label="Abrindo o Missa Música" />
        )}
      </Screen>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={access.state === 'signed-out'}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="recover" />
      </Stack.Protected>
      <Stack.Protected guard={access.state === 'account'}>
        <Stack.Screen name="account" />
      </Stack.Protected>
      <Stack.Protected guard={access.state === 'onboarding'}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={access.state === 'ready'}>
        {MEMBER_ROUTES.map((name) => (
          <Stack.Screen key={name} name={name} />
        ))}
      </Stack.Protected>
    </Stack>
  );
}
