import { queryKeys } from '@missa/api-client';
import {
  describeError,
  describeInvitationError,
  useActiveMinistry,
  useApi,
  useSession,
} from '@missa/app-core';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

type Form = 'create' | 'join';

/**
 * Criar um ministério ou entrar por convite (RF02, RF03): no primeiro acesso ou,
 * com `additional`, para participar de mais um.
 */
export function OnboardingScreen({ additional = false }: { additional?: boolean }) {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { select } = useActiveMinistry();
  const { signOut } = useSession();
  const [name, setName] = useState('');
  const [community, setCommunity] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<{ form: Form; message: string } | null>(null);
  const [pending, setPending] = useState(false);

  const enter = async (form: Form, action: () => Promise<{ id: string }>) => {
    setPending(true);
    setError(null);
    try {
      const joined = await action();
      select(joined.id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.ministries });
      // No primeiro acesso a guarda de rotas navega sozinha.
      if (additional) router.back();
    } catch (caught) {
      const message =
        form === 'join' ? describeInvitationError(caught) : describeError(caught).message;
      setError({ form, message });
    } finally {
      setPending(false);
    }
  };

  const create = () => {
    if (!name.trim()) {
      setError({ form: 'create', message: 'Informe o nome do ministério.' });
      return;
    }
    void enter('create', () => api.ministries.create({ name, community }));
  };

  return (
    <Screen
      title={additional ? 'Outro ministério' : 'Bem-vindo ao Missa Música'}
      eyebrow={additional ? 'Ministérios' : 'Primeiros passos'}
      back={additional}
    >
      <Panel>
        <Heading>Criar ministério</Heading>
        <Muted>Você será a coordenação, com todas as permissões.</Muted>
        <TextField
          label="Nome do ministério"
          value={name}
          onChangeText={setName}
          error={error?.form === 'create' ? error.message : null}
        />
        <TextField label="Comunidade" value={community} onChangeText={setCommunity} />
        <Button label="Criar ministério" disabled={pending} onPress={create} />
      </Panel>
      <Panel>
        <Heading>Entrar com convite</Heading>
        <Muted>Para testar, use o código invitation-pending.</Muted>
        <TextField
          label="Código do convite"
          value={code}
          onChangeText={setCode}
          autoCapitalize="none"
          error={error?.form === 'join' ? error.message : null}
        />
        <Button
          label="Entrar no ministério"
          variant="outline"
          disabled={pending || !code.trim()}
          onPress={() => void enter('join', () => api.ministries.acceptInvitation(code.trim()))}
        />
      </Panel>
      {!additional && (
        <Button label="Sair da conta" variant="ghost" onPress={() => void signOut()} />
      )}
    </Screen>
  );
}
