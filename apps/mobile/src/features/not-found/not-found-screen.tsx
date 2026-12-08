import { useMessages } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { Body } from '../../ui/text';

/** Link para um endereço que o app não tem. Não mostra dado nenhum, com ou sem sessão. */
export function NotFoundScreen() {
  const t = useMessages();
  const router = useRouter();
  return (
    <Screen title={t.navigation.notFound}>
      <Body>{t.navigation.notFoundHint}</Body>
      {/* O início leva à entrada quem não tem sessão: as guardas decidem. */}
      <Button label={t.navigation.goHome} onPress={() => router.replace('/')} />
    </Screen>
  );
}
