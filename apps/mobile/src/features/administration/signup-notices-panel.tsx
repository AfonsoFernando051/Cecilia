import { useMessages, useSignupNotices } from '@missa/app-core';
import { View } from 'react-native';
import { Panel } from '../../ui/panel';
import { AlertMessage, ErrorState, LoadingState } from '../../ui/states';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Muted } from '../../ui/text';

/** Por onde quem administra a plataforma sabe das contas novas (BR85). */
export function SignupNoticesPanel() {
  const text = useMessages().signupNotices;
  const { status, preferences, change, failure } = useSignupNotices();
  return (
    <View style={{ gap: 12 }}>
      <Heading>{text.title}</Heading>
      <Muted>{text.description}</Muted>
      {status.isPending && <LoadingState label={text.loading} />}
      {status.isError && !preferences && (
        <ErrorState error={status.error} onRetry={() => void status.refetch()} />
      )}
      {preferences && (
        <Panel>
          <SwitchRow
            label={text.push}
            value={preferences.push}
            onChange={(push) => change({ push })}
          />
          <Muted>{text.pushNote}</Muted>
          <SwitchRow
            label={text.email}
            value={preferences.email}
            onChange={(email) => change({ email })}
          />
          <Muted>{text.emailNote}</Muted>
        </Panel>
      )}
      {failure && <AlertMessage>{failure}</AlertMessage>}
    </View>
  );
}
