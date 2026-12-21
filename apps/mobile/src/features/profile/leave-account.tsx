import { useMessages, useSignOut } from '@missa/app-core';
import { LogOut } from 'lucide-react-native';
import { View } from 'react-native';
import { Button } from '../../ui/button';
import { AlertMessage } from '../../ui/states';
import { DeleteAccount } from './delete-account';
import { LegalInfo } from '../legal/legal-info';

/** Sair da conta e, por último, excluí-la. */
export function LeaveAccount() {
  const t = useMessages();
  const { signOut, pending, error } = useSignOut();
  return (
    <View style={{ gap: 12 }}>
      <LegalInfo />
      <Button
        label={t.account.signOut}
        variant="outline"
        icon={LogOut}
        disabled={pending}
        onPress={() => void signOut()}
      />
      {error && <AlertMessage>{error}</AlertMessage>}
      <DeleteAccount />
    </View>
  );
}
