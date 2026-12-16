import { useApiMode, useDeleteAccount, useGoogleLink, useMessages } from '@missa/app-core';
import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import { Church, LogOut, Trash2, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { PasswordField } from '../../ui/password-field';
import { AlertMessage } from '../../ui/states';
import { Body, Muted, Strong } from '../../ui/text';

/** Pedido de exclusão da conta, o último item do Perfil, com o que acontece dito antes (ADR-022). */
export function DeleteAccount() {
  const t = useMessages();
  const { colors, touchTarget } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.account.deleteMine}
        onPress={() => setOpen(true)}
        style={{
          alignSelf: 'center',
          justifyContent: 'center',
          minHeight: touchTarget,
          paddingHorizontal: 8,
        }}
      >
        <Strong style={{ color: colors.destructive, fontSize: 14 }}>{t.account.deleteMine}</Strong>
      </Pressable>
      {/* Montado só com a folha aberta: fechar esquece a senha digitada e a recusa anterior. */}
      {open && (
        <BottomSheet
          title={t.account.deleteMine}
          closeLabel={t.common.back}
          onClose={() => setOpen(false)}
        >
          <View style={{ gap: 16 }}>
            <WhatHappens />
            <DeletionForm />
          </View>
        </BottomSheet>
      )}
    </>
  );
}

/** O que sai agora, o que é apagado depois, o que fica e como desistir. */
function WhatHappens() {
  const t = useMessages();
  const { colors, radius } = useTheme();
  const { now, later, staying } = t.account.deletionSteps;
  const steps = [
    { icon: LogOut, ...now },
    { icon: Trash2, ...later(ACCOUNT_DELETION_GRACE_DAYS) },
    { icon: Church, ...staying },
  ];
  return (
    <>
      <View style={{ gap: 12 }}>
        {steps.map(({ icon: Icon, when, what }) => (
          <View key={when} style={{ flexDirection: 'row', gap: 12 }}>
            <Icon size={20} strokeWidth={1.75} color={colors.mutedForeground} />
            <Body style={{ flex: 1, fontSize: 15, lineHeight: 22 }}>
              <Strong>{when}</Strong> {what}
            </Body>
          </View>
        ))}
      </View>
      <View
        style={{
          flexDirection: 'row',
          gap: 12,
          padding: 12,
          borderRadius: radius.lg,
          backgroundColor: colors.secondary,
        }}
      >
        <Undo2 size={20} strokeWidth={1.75} color={colors.secondaryForeground} />
        <Body style={{ flex: 1, fontSize: 14, color: colors.secondaryForeground }}>
          {t.account.deletionChangeOfMind(ACCOUNT_DELETION_GRACE_DAYS)}
        </Body>
      </View>
    </>
  );
}

/**
 * A senha confirma o pedido de quem tem uma; quem entra só com o Google não tem o que digitar.
 * Sem saber como a conta entra, o campo fica livre e quem decide é o servidor.
 */
function usePasswordNeed(): 'required' | 'optional' | 'none' {
  const { loading, unknown, hasPassword } = useGoogleLink();
  if (loading || unknown) return 'optional';
  return hasPassword ? 'required' : 'none';
}

function DeletionForm() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  const need = usePasswordNeed();
  const { requestDeletion, pending, error } = useDeleteAccount();
  const [password, setPassword] = useState('');

  const confirm = async () => {
    if (!(await requestDeletion(password || undefined))) return;
    // Um alerta do sistema continua na tela depois que a sessão acaba e a rota muda.
    Alert.alert(t.account.deletionRequested, t.account.cancelWithin(ACCOUNT_DELETION_GRACE_DAYS));
  };

  return (
    <View style={{ gap: 12 }}>
      {need !== 'none' && (
        <PasswordField
          label={t.account.yourPassword}
          hint={need === 'optional' ? t.account.googleOnlyHint : undefined}
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
        />
      )}
      {error && <AlertMessage>{error}</AlertMessage>}
      <Button
        label={t.account.confirmDeletion}
        variant="destructive"
        disabled={pending}
        onPress={() => void confirm()}
      />
      {demo && <Muted>{t.account.deletionSimulated}</Muted>}
    </View>
  );
}
