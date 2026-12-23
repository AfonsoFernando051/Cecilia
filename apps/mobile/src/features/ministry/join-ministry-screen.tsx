import { queryKeys } from '@missa/api-client';
import {
  describeError,
  useActiveMinistry,
  useApi,
  useApiMode,
  useInvitation,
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
import { InvitationDecision } from './invitation-decision';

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
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/ministry');
  };
  const invitation = useInvitation(leave);

  const create = async () => {
    if (!name.trim()) {
      setError(t.joining.missingMinistryName);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const created = await api.ministries.create({ name });
      select(created.id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.ministries });
      leave();
    } catch (caught) {
      setError(describeError(caught, t).message);
    } finally {
      setPending(false);
    }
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
          error={error}
        />
        <Button label={t.joining.createMinistry} disabled={pending} onPress={() => void create()} />
      </Panel>
      <Panel>
        <Heading>{t.joining.joinTitle}</Heading>
        {invitation.preview ? (
          <InvitationDecision
            preview={invitation.preview}
            pending={invitation.pending}
            error={invitation.error}
            onJoin={invitation.join}
            onDismiss={invitation.dismiss}
          />
        ) : (
          <>
            {demo && <Muted>{`${t.joining.tryTheCode} ${DEMO_INVITATION_CODE}.`}</Muted>}
            <TextField
              label={t.joining.invitationCode}
              value={code}
              onChangeText={setCode}
              autoCapitalize="none"
              error={invitation.error}
            />
            <Button
              label={t.joining.seeInvitation}
              variant="outline"
              disabled={invitation.pending || !code.trim()}
              onPress={() => invitation.open(code.trim())}
            />
          </>
        )}
      </Panel>
    </Screen>
  );
}
