'use client';

import { useSession, useSignOut } from '@missa/app-core';
import { useRouter } from 'next/navigation';
import { LogoMark } from '../../components/brand/logo-mark';
import { PageHeader } from '../../components/page-header';
import { LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';

/**
 * Tela da conta no modo real, enquanto só a identidade está ligada à API (DEM-010). Deixa
 * a fronteira explícita em vez de mostrar dados fictícios sob uma conta de verdade.
 */
export function AccountScreen() {
  const { user } = useSession();
  const { signOut, pending, error } = useSignOut();
  const router = useRouter();

  const leave = async () => {
    if (await signOut()) router.replace('/sign-in');
  };

  return (
    <main id="content" className="frame grid max-w-xl gap-6 py-10">
      <p className="flex items-center gap-3 text-xl font-bold">
        <LogoMark size={36} />
        Missa Música
      </p>
      {!user ? (
        <LoadingState />
      ) : (
        <div>
          <PageHeader title="Sua conta" />
          <div className="grid justify-items-start gap-4">
            <section className="panel grid w-full gap-1 p-4" aria-label="Conta">
              <p className="text-lg font-semibold">{user.displayName}</p>
              <p className="text-muted-foreground">{user.email}</p>
            </section>
            <p className="notice">
              Sua conta está conectada. Ministérios, eventos, cifras e as demais áreas ainda não
              estão ligados à API.
            </p>
            <Button variant="outline" disabled={pending} onClick={() => void leave()}>
              Sair da conta
            </Button>
            {error && (
              <p role="alert" className="notice notice-danger">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
