'use client';

import type { ApiErrorKind } from '@missa/api-client';
import { demoUsers } from '@missa/api-client/mock';
import { useQueryClient } from '@tanstack/react-query';
import { Wrench } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { SelectField } from '../../components/ui/field';
import {
  useActiveMinistry,
  useDownloads,
  useMockControls,
  useMockSettings,
  useSession,
  useMessages,
} from '@missa/app-core';

const FAILURES = [
  { value: '', name: 'none' },
  { value: 'server', name: 'server' },
  { value: 'forbidden', name: 'forbidden' },
  { value: 'conflict', name: 'conflict' },
] as const;

/** Painel para demonstrar estados do protótipo. Não existe no produto final. */
export function PrototypeTools() {
  const t = useMessages();
  const controls = useMockControls();
  const settings = useMockSettings();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { user } = useSession();
  const { select } = useActiveMinistry();
  const downloads = useDownloads();
  const [open, setOpen] = useState(false);

  const refresh = () => void queryClient.invalidateQueries();

  /**
   * Nada da conta anterior pode ficar em tela. `resetQueries` apaga os dados e atualiza
   * quem continua montado (um `clear()` os deixaria presos ao que já tinham).
   */
  const forgetAccountData = async () => {
    await downloads.clearAll();
    select(null);
    await queryClient.resetQueries();
  };

  const switchUser = async (userId: string) => {
    setOpen(false);
    await controls.signInAs(userId);
    await forgetAccountData();
    router.replace('/');
  };

  const resetData = async () => {
    setOpen(false);
    controls.reset();
    await forgetAccountData();
    router.replace('/sign-in');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={t.prototypeTools.title}>
          <Wrench aria-hidden size={16} />
          <span className="hidden sm:inline">{t.prototypeTools.shortTitle}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <MockBadge />
        <DialogTitle className="text-xl">{t.prototypeTools.title}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {t.prototypeTools.explanation}
        </DialogDescription>
        <div className="grid w-full gap-4">
          <SelectField
            label={t.prototypeTools.accountInUse}
            value={user?.id ?? ''}
            onChange={(e) => void switchUser(e.currentTarget.value)}
          >
            {demoUsers.map((demo) => (
              <option key={demo.id} value={demo.id}>
                {demo.displayName}
              </option>
            ))}
          </SelectField>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={settings.offline}
              onChange={(e) => {
                controls.set({ offline: e.currentTarget.checked });
                refresh();
              }}
            />
            {t.prototypeTools.simulateOffline}
          </label>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={settings.emptyCatalog}
              onChange={(e) => {
                controls.set({ emptyCatalog: e.currentTarget.checked });
                refresh();
              }}
            />
            {t.prototypeTools.emptyCatalog}
          </label>
          <SelectField
            label={t.prototypeTools.failNextCall}
            value={settings.failNext ?? ''}
            onChange={(e) => {
              const value = e.currentTarget.value as ApiErrorKind | '';
              controls.set({ failNext: value === '' ? null : value });
            }}
          >
            {FAILURES.map((failure) => (
              <option key={failure.value} value={failure.value}>
                {t.prototypeTools.failures[failure.name]}
              </option>
            ))}
          </SelectField>
          <Button variant="outline" onClick={() => void resetData()}>
            {t.prototypeTools.restore}
          </Button>
        </div>
        <DialogClose asChild>
          <Button>{t.common.close}</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
