import { useApiMode, useDeleteAccount } from '@missa/app-core';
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
  const [open, setOpen] = useState(false);
  if (!open) {
    return <Button label="Excluir minha conta" variant="outline" onPress={() => setOpen(true)} />;
  }
  return <DeletionForm onGiveUp={() => setOpen(false)} />;
}

function DeletionForm({ onGiveUp }: { readonly onGiveUp: () => void }) {
  const { requestDeletion, pending, error } = useDeleteAccount();
  const [password, setPassword] = useState('');
  const demo = useApiMode() === 'demo';

  const confirm = async () => {
    // Quem entra só com o Google não tem senha para informar.
    if (!(await requestDeletion(password || undefined))) return;
    // Um alerta do sistema continua na tela depois que a sessão acaba e a rota muda.
    Alert.alert(
      'Pedido de exclusão registrado',
      `Para cancelar, entre de novo em até ${ACCOUNT_DELETION_GRACE_DAYS} dias.`,
    );
  };

  return (
    <Panel>
      <Heading>Excluir minha conta</Heading>
      <Body>
        Sua conta sai dos ministérios agora e os dados pessoais são apagados depois de{' '}
        {ACCOUNT_DELETION_GRACE_DAYS} dias. Se você entrar de novo antes disso, o pedido é
        cancelado. Repertórios e eventos continuam no ministério, sem o seu nome.
      </Body>
      {demo && <Muted>Na demonstração, a exclusão é simulada: nada é apagado.</Muted>}
      <TextField
        label="Sua senha"
        hint="Se você entra só com o Google, deixe em branco."
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        value={password}
        onChangeText={setPassword}
      />
      {error && <AlertMessage>{error}</AlertMessage>}
      <Button
        label="Confirmar exclusão"
        variant="destructive"
        disabled={pending}
        onPress={() => void confirm()}
      />
      <Button label="Voltar" variant="outline" onPress={onGiveUp} />
    </Panel>
  );
}
