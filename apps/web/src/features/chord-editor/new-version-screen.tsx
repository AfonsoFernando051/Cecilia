'use client';

import { useApiMode, useVersionProposal } from '@missa/app-core';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Nova versão de uma música existente; só quem a enviou chega ao editor (BR06). */
export function NewVersionScreen({ songId }: { songId: string }) {
  const access = useVersionProposal(songId);
  const demo = useApiMode() === 'demo';
  if (access.state === 'loading') return <LoadingState label="Carregando a música" />;
  if (access.state === 'error') return <ErrorState error={access.error} onRetry={access.retry} />;

  const { song, latest } = access.detail;
  const back = <ButtonLink href={`/songs/${songId}`}>Voltar à música</ButtonLink>;
  return (
    <>
      <PageHeader
        eyebrow={song.title}
        title="Nova versão"
        description={
          <p className="flex flex-wrap items-center gap-2">
            {demo && <MockBadge label="Envio simulado" />}A versão publicada continua valendo até a
            nova ser aprovada.
          </p>
        }
      />
      {access.state === 'ready' && (
        <ChordEditor
          target={{ kind: 'new-version', songId }}
          initial={{
            ...EMPTY_DRAFT,
            originalKey: latest.originalKey,
            chordPro: latest.chordPro,
          }}
        />
      )}
      {access.state === 'in-moderation' && (
        <EmptyState
          title="Há uma versão aguardando moderação"
          message="Aguarde a análise antes de propor outra."
          action={back}
        />
      )}
      {access.state === 'not-allowed' && (
        <EmptyState
          title="Você não pode propor uma nova versão"
          message="Só quem enviou a música propõe novas versões."
          action={back}
        />
      )}
    </>
  );
}
