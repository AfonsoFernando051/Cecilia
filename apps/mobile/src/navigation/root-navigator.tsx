import { isApiError } from '@missa/api-client';
import {
  useAccess,
  type Access,
  useApiMode,
  useFeatures,
  useSession,
  type Features,
  useMessages,
} from '@missa/app-core';
import { Stack, usePathname } from 'expo-router';
import { View } from 'react-native';
import { CopyNotices } from '../features/downloads/copy-notices';
import { OfflineLibrary } from '../features/downloads/offline-library';
import { isStoreBuild } from '../providers/store-build';
import { ReminderTaps } from './reminder-taps';
import { Screen } from '../ui/screen';
import { ErrorState, LoadingState } from '../ui/states';

/** Rotas de quem participa de um ministério; `area` é o que precisa estar ligado (ADR-013). */
const MEMBER_ROUTES: ReadonlyArray<{ name: string; area?: keyof Features }> = [
  { name: '(tabs)' },
  { name: 'events/new' },
  { name: 'events/[id]' },
  { name: 'events/[id]/edit' },
  // "Mudar a repetição" a partir de uma ocorrência (BR43).
  { name: 'events/[id]/recurrence' },
  // Transformar o ensaio no evento que ele prepara (BR77).
  { name: 'events/[id]/conversion', area: 'setlists' },
  { name: 'songs/new', area: 'catalog' },
  { name: 'songs/[id]', area: 'catalog' },
  { name: 'songs/[id]/new-version', area: 'catalog' },
  { name: 'artists/[id]', area: 'catalog' },
  { name: 'play/[eventId]', area: 'setlists' },
  // Música avulsa da Biblioteca (BR28): não depende de evento nem de repertório.
  { name: 'play/song/[songId]', area: 'catalog' },
  // Playlists da conta (BR33, BR35): a partir da Biblioteca, sem evento.
  { name: 'playlists/[id]', area: 'catalog' },
  { name: 'play/playlist/[playlistId]', area: 'catalog' },
  // Templates de momentos da conta (BR73), a partir do Perfil ou do repertório.
  { name: 'moment-templates/index', area: 'setlists' },
  { name: 'moment-templates/[id]', area: 'setlists' },
  { name: 'downloads', area: 'downloads' },
  { name: 'calendar', area: 'liturgy' },
  { name: 'moderation', area: 'moderation' },
  { name: 'moderation/[id]', area: 'moderation' },
  // Usuários (BR24) e Uso (BR57): a tela confere o papel, e o servidor decide.
  { name: 'users' },
  { name: 'usage' },
  { name: 'join' },
  // O afinador funciona no aparelho, sem área do servidor (BR27, ADR-033).
  { name: 'tuner' },
  // O metrônomo e o Treino vocal também (BR55, BR50).
  { name: 'metronome' },
  { name: 'vocal/index' },
  { name: 'vocal/span' },
  { name: 'vocal/[id]' },
  // O manual vem com o app (BR70); só o PDF pede o servidor.
  { name: 'manual' },
];

/** Guarda de rotas pela sessão (UX; o servidor decide o acesso). */
export function RootNavigator() {
  return (
    <View style={{ flex: 1 }}>
      <CopyNotices />
      <AccessNavigator />
    </View>
  );
}

function AccessNavigator() {
  const t = useMessages();
  const access = useAccess();
  const features = useFeatures();
  const { status } = useSession();
  const real = useApiMode() === 'real';
  const onInvitation = ['/invite', '/event-invite'].includes(usePathname());

  if (
    !onInvitation &&
    access.state === 'error' &&
    real &&
    features.downloads &&
    status === 'signed-in' &&
    isApiError(access.error) &&
    (access.error.kind === 'network' || access.error.kind === 'server')
  ) {
    return <OfflineLibrary onRetry={access.retry} />;
  }

  if (!onInvitation && (access.state === 'loading' || access.state === 'error')) {
    return (
      <Screen title={t.common.appName}>
        {access.state === 'error' ? (
          <ErrorState error={access.error} onRetry={access.retry} />
        ) : (
          <LoadingState label={t.navigation.openingApp} />
        )}
      </Screen>
    );
  }

  return (
    <>
      <AccessStack access={access} features={features} />
      {/* Depois das rotas, para o toque num aviso só navegar com elas montadas. */}
      {access.state === 'ready' && <ReminderTaps />}
    </>
  );
}

/** As rotas e as guardas de cada uma. */
function AccessStack({ access, features }: { access: Access; features: Features }) {
  // Sem destino indicado, o Expo Router escolhe sozinho entre as rotas liberadas ("recover").
  const toSignIn = access.state === 'signed-out' ? '/sign-in' : undefined;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={access.state === 'signed-out'}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="recover" />
      </Stack.Protected>
      <Stack.Protected guard={access.state === 'ready'} redirectTo={toSignIn}>
        {/* Área desligada fica declarada atrás de uma guarda fechada: rota que não se declara, o
            Expo Router inclui sem guarda nenhuma. */}
        {MEMBER_ROUTES.map(({ name, area }) => (
          <Stack.Protected key={name} guard={!area || features[area]}>
            <Stack.Screen name={name} />
          </Stack.Protected>
        ))}
        {/* O Pix também vem com o app (BR79), menos no da loja (BR84). */}
        <Stack.Protected guard={!isStoreBuild()}>
          <Stack.Screen name="support" />
        </Stack.Protected>
      </Stack.Protected>
      {/* Links que chegam de fora: a própria tela pede a entrada sem perder o código. */}
      <Stack.Screen name="invite" />
      <Stack.Screen name="event-invite" />
      <Stack.Screen name="shared-setlist" />
    </Stack>
  );
}
