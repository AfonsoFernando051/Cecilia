import { useSession, useSignOut } from '@missa/app-core';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { AlertMessage, LoadingState } from '../../ui/states';
import { Body, Muted, Strong } from '../../ui/text';

/**
 * Tela da conta no modo real, enquanto só a identidade está ligada à API (DEM-010). Deixa
 * a fronteira explícita em vez de mostrar dados fictícios sob uma conta de verdade.
 */
export function AccountScreen() {
  const { user } = useSession();
  const { signOut, pending, error } = useSignOut();

  return (
    <Screen title="Sua conta" eyebrow="Missa Música">
      {!user ? (
        <LoadingState />
      ) : (
        <>
          <Panel>
            <Strong>{user.displayName}</Strong>
            <Muted>{user.email}</Muted>
          </Panel>
          <Body>
            Sua conta está conectada. Ministérios, eventos, cifras e as demais áreas ainda não estão
            ligados à API.
          </Body>
          {/* A volta ao acesso acontece pela guarda de rotas quando a sessão muda. */}
          <Button
            label="Sair da conta"
            variant="outline"
            disabled={pending}
            onPress={() => void signOut()}
          />
          {error && <AlertMessage>{error}</AlertMessage>}
        </>
      )}
    </Screen>
  );
}
