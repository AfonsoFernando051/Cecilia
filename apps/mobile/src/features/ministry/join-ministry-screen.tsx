import { queryKeys } from '@missa/api-client';
import {
  describeError,
  describeInvitationError,
  useActiveMinistry,
  useApi,
  useApiMode,
  useMessages,
} from '@missa/app-core';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

type Form = 'create' | 'join';

const DEMO_INVITATION_CODE = 'invitation-pending';

/** Criar um ministério ou entrar por convite, quando a pessoa quiser (RF02, RF03). */
export function JoinMinistryScreen() {
  const t = useMessages();
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { select } = useActiveMinistry();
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
      if (router.canGoBack()) router.back();
      else router.replace('/ministry');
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
      setError({ form: 'create', message: t.joining.missingMinistryName });
      return;
    }
    void enter('create', () => api.ministries.create({ name }));
  };

  return (
    <Screen title={t.ministries.createOrJoinMinistry} eyebrow={t.navigation.ministries} back>
      <Panel>
        <Heading>{t.joining.createMinistry}</Heading>
        <Muted>{t.joining.creatorRole}</Muted>
        <TextField
          label={t.joining.ministryName}
          value={name}
          onChangeText={setName}
          error={error?.form === 'create' ? error.message : null}
        />
        <Button label={t.joining.createMinistry} disabled={pending} onPress={create} />
      </Panel>
      <Panel>
        <Heading>{t.joining.joinTitle}</Heading>
        {demo && <Muted>{`${t.joining.tryTheCode} ${DEMO_INVITATION_CODE}.`}</Muted>}
        <TextField
          label={t.joining.invitationCode}
          value={code}
          onChangeText={setCode}
          autoCapitalize="none"
          error={error?.form === 'join' ? error.message : null}
        />
        <Button
          label={t.joining.joinMinistry}
          variant="outline"
          disabled={pending || !code.trim()}
          onPress={() => void enter('join', () => api.ministries.acceptInvitation(code.trim()))}
        />
      </Panel>
    </Screen>
  );
}
