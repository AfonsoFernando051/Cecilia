import { formatInstant, sharedSetlistLink, useMessages, useSetlistShare } from '@missa/app-core';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { ErrorState, StatusMessage } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';
import { ShareDestinations, shareOrigin } from './share-destinations';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Links do repertório publicado para outro ministério ver, tocar ou usar (BR40). Só aparece
 * para quem publica; o código de um link novo é mostrado uma vez.
 */
export function SetlistShareSection({ eventId, title }: { eventId: string; title?: string }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const share = useSetlistShare(eventId);
  const [stopped, setStopped] = useState(false);
  const status = share.status;
  if (!status?.canShare) return null;

  return (
    <View style={{ gap: spacing[2] }}>
      <Heading>{t.setlistShare.title}</Heading>
      <Muted>{t.setlistShare.intro}</Muted>
      {status.activeLinks > 0 && (
        <Body>
          {t.setlistShare.activeLinks(status.activeLinks)}
          {status.sharedSince &&
            ` ${t.setlistShare.sharedSince(formatInstant(status.sharedSince, LOCAL_TIMEZONE, t))}`}
        </Body>
      )}
      {share.code && <NewLink code={share.code} title={title ?? t.setlistShare.title} />}
      {share.failure !== null && <ErrorState error={share.failure} />}
      {stopped && !share.pending && status.activeLinks === 0 && (
        <StatusMessage>{t.setlistShare.stopped}</StatusMessage>
      )}
      <Button
        label={
          share.pending
            ? t.setlistShare.creating
            : status.activeLinks > 0 || share.code
              ? t.setlistShare.createAnother
              : t.setlistShare.create
        }
        variant="outline"
        disabled={share.pending}
        onPress={() => {
          setStopped(false);
          void share.create();
        }}
      />
      {status.activeLinks > 0 && (
        <ConfirmButton
          label={t.setlistShare.stop}
          variant="outline"
          title={t.setlistShare.stop}
          message={t.setlistShare.stopQuestion}
          confirmLabel={t.setlistShare.confirmStop}
          confirmVariant="destructive"
          disabled={share.pending}
          onConfirm={() =>
            void share.stop().then(() => {
              setStopped(true);
            })
          }
        />
      )}
    </View>
  );
}

/** O link recém-gerado, com os mesmos destinos do convite e da música. */
function NewLink({ code, title }: { code: string; title: string }) {
  const t = useMessages().setlistShare;
  const origin = shareOrigin();
  const link = origin && sharedSetlistLink(origin, code);
  if (!link) return null;
  return (
    <>
      <Muted selectable accessibilityLabel={t.linkLabel}>
        {link}
      </Muted>
      <Muted>
        {t.linkOnce} {t.note}
      </Muted>
      <ShareDestinations
        link={link}
        message={t.message(title)}
        copyLabel={t.copyLink}
        shareLabel={t.shareLink}
      />
    </>
  );
}
