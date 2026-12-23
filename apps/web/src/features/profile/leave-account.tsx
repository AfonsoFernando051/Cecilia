'use client';

import { useMessages, useSignOut } from '@missa/app-core';
import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '../../components/ui/button';
import { DeleteAccountDialog } from './delete-account-dialog';
import { LegalLinks } from '../legal/legal-links';

/** Sair da conta e excluí-la, no fim da tela. No computador, sair está na barra lateral. */
export function LeaveAccount() {
  const t = useMessages();
  return (
    <div className="grid justify-items-center gap-3 sm:justify-items-start lg:flex lg:flex-wrap lg:items-center lg:border-t lg:pt-5">
      <LegalLinks labels={t.legal} />
      <SignOut />
      <DeleteAccountDialog />
      <p className="hidden text-sm text-muted-foreground lg:block">
        {t.account.deletionGrace(ACCOUNT_DELETION_GRACE_DAYS)}
      </p>
    </div>
  );
}

function SignOut() {
  const t = useMessages();
  const { signOut, pending, error } = useSignOut();
  const router = useRouter();

  const leave = async () => {
    if (await signOut()) router.replace('/sign-in');
  };

  return (
    <div className="grid w-full gap-3 sm:w-auto lg:hidden">
      <Button variant="outline" disabled={pending} onClick={() => void leave()}>
        <LogOut aria-hidden strokeWidth={1.75} />
        {t.account.signOut}
      </Button>
      {error && (
        <p role="alert" className="notice notice-danger">
          {error}
        </p>
      )}
    </div>
  );
}
