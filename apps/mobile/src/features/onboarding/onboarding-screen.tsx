import { queryKeys } from '@missa/api-client';
import {
  describeError,
  describeInvitationError,
  useActiveMinistry,
  useApi,
  useApiMode,
  useSession,
  useMessages,
} from '@missa/app-core';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { AlertMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

type Form = 'create' | 'join' | 'alone';

const DEMO_INVITATION_CODE = 'invitation-pending';

/**
 * Criar um ministério ou entrar por convite (RF02, RF03): no primeiro acesso ou,
 * com `additional`, para participar de mais um.
 */
export function OnboardingScreen({ additional = false }: { additional?: boolean }) {
  const t = useMessages();
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { select, ministries, loaded } = useActiveMinistry();
  const hasSpace = ministries.some((mine) => mine.ministry.kind === 'personal');
  const { signOut } = useSession();
  const demo = useApiMode() === 'demo';
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<{ form: Form; message: string } | null>(null);
  const [pending, setPending] = useState(false);

  const enter = async (form: Form, action: () => Promise<{ id: string }>) => {
    setPending(true);
    setError(null);
    try {
      const joined = await action();
      select(joined.id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.ministries });
      // No primeiro acesso a guarda de rotas navega sozinha.
      if (additional) router.back();
    } catch (caught) {
      const message =
        form === 'join' ? describeInvitationError(caught, t) : describeError(caught, t).message;
      setError({ form, message });
    } finally {
      setPending(false);
    }
  };

  const create = () => {
    if (!name.trim()) {
      setError({ form: 'create', message: t.onboarding.missingMinistryName });
      return;
    }
    void enter('create', () => api.ministries.create({ name }));
  };

  return (
    <Screen
      title={additional ? t.onboarding.otherMinistry : t.onboarding.welcome}
      eyebrow={additional ? t.navigation.ministries : t.onboarding.firstSteps}
      back={additional}
    >
      <Panel>
        <Heading>{t.onboarding.createMinistry}</Heading>
        <Muted>{t.onboarding.creatorRole}</Muted>
        <TextField
          label={t.onboarding.ministryName}
          value={name}
          onChangeText={setName}
          error={error?.form === 'create' ? error.message : null}
        />
        <Button label={t.onboarding.createMinistry} disabled={pending} onPress={create} />
      </Panel>
      <Panel>
        <Heading>{t.onboarding.joinTitle}</Heading>
        {demo && <Muted>{`${t.onboarding.tryTheCode} ${DEMO_INVITATION_CODE}.`}</Muted>}
        <TextField
          label={t.onboarding.invitationCode}
          value={code}
          onChangeText={setCode}
          autoCapitalize="none"
          error={error?.form === 'join' ? error.message : null}
        />
        <Button
          label={t.onboarding.joinMinistry}
          variant="outline"
          disabled={pending || !code.trim()}
          onPress={() => void enter('join', () => api.ministries.acceptInvitation(code.trim()))}
        />
      </Panel>
      {loaded && !hasSpace && (
        <Panel>
          <Heading>{t.onboarding.aloneTitle}</Heading>
          <Muted>{t.onboarding.aloneDescription}</Muted>
          {error?.form === 'alone' && <AlertMessage>{error.message}</AlertMessage>}
          <Button
            label={t.onboarding.useAlone}
            variant="outline"
            disabled={pending}
            onPress={() => void enter('alone', () => api.ministries.openPersonalSpace())}
          />
        </Panel>
      )}
      {!additional && (
        <Button label={t.account.signOut} variant="ghost" onPress={() => void signOut()} />
      )}
    </Screen>
  );
}
