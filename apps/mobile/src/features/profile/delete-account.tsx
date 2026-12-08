import { useApiMode, useDeleteAccount, useMessages } from '@missa/app-core';
import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import { useState } from 'react';
import { Alert } from 'react-native';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { AlertMessage } from '../../ui/states';
import { TextField } from '../../ui/text-field';
import { Body, Heading, Muted } from '../../ui/text';

/** Pedido de exclusão da conta, com o que acontece dito antes (ADR-022). */
export function DeleteAccount() {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  if (!open) {
    return <Button label={t.account.deleteMine} variant="outline" onPress={() => setOpen(true)} />;
  }
  return <DeletionForm onGiveUp={() => setOpen(false)} />;
}

function DeletionForm({ onGiveUp }: { readonly onGiveUp: () => void }) {
  const t = useMessages();
  const { requestDeletion, pending, error } = useDeleteAccount();
  const [password, setPassword] = useState('');
  const demo = useApiMode() === 'demo';

  const confirm = async () => {
    // Quem entra só com o Google não tem senha para informar.
    if (!(await requestDeletion(password || undefined))) return;
    // Um alerta do sistema continua na tela depois que a sessão acaba e a rota muda.
    Alert.alert(t.account.deletionRequested, t.account.cancelWithin(ACCOUNT_DELETION_GRACE_DAYS));
  };

  return (
    <Panel>
      <Heading>{t.account.deleteMine}</Heading>
      <Body>{t.account.deletionWarning(ACCOUNT_DELETION_GRACE_DAYS)}</Body>
      {demo && <Muted>{t.account.deletionSimulated}</Muted>}
      <TextField
        label={t.account.yourPassword}
        hint={t.account.googleOnlyHint}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        value={password}
        onChangeText={setPassword}
      />
      {error && <AlertMessage>{error}</AlertMessage>}
      <Button
        label={t.account.confirmDeletion}
        variant="destructive"
        disabled={pending}
        onPress={() => void confirm()}
      />
      <Button label={t.common.back} variant="outline" onPress={onGiveUp} />
    </Panel>
  );
}
