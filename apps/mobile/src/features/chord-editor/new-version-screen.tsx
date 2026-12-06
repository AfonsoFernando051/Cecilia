import { useApiMode, useVersionProposal } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Nova versão de uma música existente; só quem a enviou chega ao editor (BR06). */
export function NewVersionScreen({ songId }: { songId: string }) {
  const router = useRouter();
  const access = useVersionProposal(songId);
  const demo = useApiMode() === 'demo';
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace(`/songs/${songId}`);
  };

  if (access.state === 'loading' || access.state === 'error') {
    return (
      <Screen title="Nova versão" back>
        {access.state === 'error' ? (
          <ErrorState error={access.error} onRetry={access.retry} />
        ) : (
          <LoadingState label="Carregando a música" />
        )}
      </Screen>
    );
  }

  const { song, latest } = access.detail;
  return (
    <Screen title="Nova versão" eyebrow={song.title} back>
      {demo && <Badge label="Envio simulado" tone="mock" />}
      <Muted>A versão publicada continua valendo até a nova ser aprovada.</Muted>
      {access.state === 'ready' && (
        <ChordEditor
          target={{ kind: 'new-version', songId }}
          initial={{ ...EMPTY_DRAFT, originalKey: latest.originalKey, chordPro: latest.chordPro }}
        />
      )}
      {access.state === 'in-moderation' && (
        <EmptyState
          title="Há uma versão aguardando moderação"
          message="Aguarde a análise antes de propor outra."
          action={<Button label="Voltar à música" onPress={back} />}
        />
      )}
      {access.state === 'not-allowed' && (
        <EmptyState
          title="Você não pode propor uma nova versão"
          message="Só quem enviou a música propõe novas versões."
          action={<Button label="Voltar à música" onPress={back} />}
        />
      )}
    </Screen>
  );
}
