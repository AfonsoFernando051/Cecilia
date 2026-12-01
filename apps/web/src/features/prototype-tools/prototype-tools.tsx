'use client';

import type { ApiErrorKind } from '@missa/api-client';
import { demoUsers } from '@missa/api-client/mock';
import { useQueryClient } from '@tanstack/react-query';
import { Wrench } from 'lucide-react';
import { useRouter } from 'next/navigation';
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
import { useMockControls } from '../../providers/data-provider';
import { useDownloads } from '../downloads/downloads';
import { useActiveMinistry } from '../ministries/active-ministry';
import { useSession } from '../session/session';
import { useMockSettings } from './mock-settings';

const FAILURES: ReadonlyArray<{ value: ApiErrorKind | ''; label: string }> = [
  { value: '', label: 'Nenhuma' },
  { value: 'server', label: 'Erro do servidor' },
  { value: 'forbidden', label: 'Sem permissão' },
  { value: 'conflict', label: 'Conflito de edição' },
];

/** Painel para demonstrar estados do protótipo. Não existe no produto final. */
export function PrototypeTools() {
  const controls = useMockControls();
  const settings = useMockSettings();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { user } = useSession();
  const { select } = useActiveMinistry();
  const downloads = useDownloads();

  const refresh = () => void queryClient.invalidateQueries();

  const switchUser = async (userId: string) => {
    await controls.signInAs(userId);
    await downloads.clearAll();
    select(null);
    queryClient.clear();
    await queryClient.invalidateQueries();
    router.replace('/');
  };

  const resetData = async () => {
    controls.reset();
    await downloads.clearAll();
    queryClient.clear();
    router.replace('/sign-in');
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" compact aria-label="Ferramentas do protótipo">
          <Wrench aria-hidden size={16} />
          <span className="hidden sm:inline">Ferramentas</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="flex items-center gap-2 text-xl">
          Ferramentas do protótipo <MockBadge />
        </DialogTitle>
        <DialogDescription className="text-sm text-text-muted">
          Simulam situações do servidor para validar estados da interface.
        </DialogDescription>
        <div className="grid w-full gap-4">
          <SelectField
            label="Conta em uso"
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
            Simular sem conexão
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
            Catálogo vazio
          </label>
          <SelectField
            label="Fazer a próxima chamada falhar"
            value={settings.failNext ?? ''}
            onChange={(e) => {
              const value = e.currentTarget.value as ApiErrorKind | '';
              controls.set({ failNext: value === '' ? null : value });
            }}
          >
            {FAILURES.map((failure) => (
              <option key={failure.value} value={failure.value}>
                {failure.label}
              </option>
            ))}
          </SelectField>
          <Button variant="secondary" onClick={() => void resetData()}>
            Restaurar dados fictícios
          </Button>
        </div>
        <DialogClose asChild>
          <Button>Fechar</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
