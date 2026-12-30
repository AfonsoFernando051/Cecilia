import { shapeKey } from '@missa/chords';
import type { SharedSetlistDto } from '@missa/api-client';
import {
  formatInstant,
  isNotOpening,
  useFormatEventDate,
  useMessages,
  useSaveSharedAsPlaylist,
  useSharedSetlist,
} from '@missa/app-core';
import { momentTitle } from '@missa/domain';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { onAndroidBack } from '../../navigation/android-back';
import { fonts, useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Body, Heading, Muted, Rubric, Strong } from '../../ui/text';
import { SharedMusicianScreen } from '../musician/musician-screen';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Quem abriu o link sem conta: vê e toca, e entra para usar as músicas. */
interface Visitor {
  readonly onSignIn: () => void;
  readonly onCreateAccount: () => void;
}

/**
 * O repertório que um link abre, para ver, tocar e, com uma conta, usar (BR40). O modo músico
 * abre sobre esta tela e volta a ela.
 */
export function SharedSetlistScreen({
  code,
  visitor = null,
}: {
  code: string;
  visitor?: Visitor | null;
}) {
  const t = useMessages();
  const shared = useSharedSetlist(code);
  const [playing, setPlaying] = useState(false);
  // O modo músico não está na pilha: sem isto, o voltar do Android pularia esta tela.
  useFocusEffect(
    useCallback(() => (playing ? onAndroidBack(() => setPlaying(false)) : undefined), [playing]),
  );
  if (playing) {
    return (
      <SharedMusicianScreen
        code={code}
        signedIn={visitor === null}
        onExit={() => setPlaying(false)}
      />
    );
  }
  return (
    <Screen
      title={shared.data?.event.title ?? t.sharedSetlist.title}
      eyebrow={t.sharedSetlist.title}
      // Quem chegou pelo link sem conta não tem tela anterior no app.
      back={visitor === null}
    >
      {shared.isPending && <LoadingState label={t.sharedSetlist.opening} />}
      {isNotOpening(shared.error) ? (
        <EmptyState
          title={t.sharedSetlist.notFoundTitle}
          message={t.sharedSetlist.notFoundMessage}
        />
      ) : (
        shared.isError && <ErrorState error={shared.error} onRetry={() => void shared.refetch()} />
      )}
      {shared.data && (
        <SharedSetlistDetails
          shared={shared.data}
          onPlay={() => setPlaying(true)}
          visitor={visitor}
        />
      )}
    </Screen>
  );
}

function SharedSetlistDetails({
  shared,
  onPlay,
  visitor,
}: {
  shared: SharedSetlistDto;
  onPlay: () => void;
  visitor: Visitor | null;
}) {
  const t = useMessages();
  const { spacing, colors } = useTheme();
  const formatDate = useFormatEventDate();
  const { event, source, items } = shared;
  return (
    <>
      <Body>
        {source.personal
          ? t.sharedSetlist.fromPerson(source.name)
          : t.sharedSetlist.from(source.name)}
      </Body>
      <Strong>
        {t.eventTypes[event.type]} · {formatDate(event.startsAt, event.timezone, event.endDate)}
      </Strong>
      <Muted>
        {t.sharedSetlist.revision(
          shared.revision,
          formatInstant(shared.publishedAt, LOCAL_TIMEZONE, t),
        )}
      </Muted>
      {items.length > 0 && <Button label={t.sharedSetlist.play} onPress={onPlay} />}
      <Heading>{t.sharedSetlist.songsHeading}</Heading>
      {items.length === 0 ? (
        <Body>{t.sharedSetlist.empty}</Body>
      ) : (
        <View accessibilityLabel={t.sharedSetlist.songsLabel} style={{ gap: spacing[2] }}>
          {items.map((item) => (
            <View
              key={item.itemKey}
              style={{
                gap: spacing[1],
                paddingVertical: spacing[2],
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              {momentTitle(item, t.moments) && <Rubric>{momentTitle(item, t.moments)}</Rubric>}
              <View
                style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing[2] }}
              >
                <Strong style={{ flex: 1 }}>{item.songTitle}</Strong>
                <Muted style={{ flexShrink: 1, fontFamily: fonts.mono }}>
                  {item.capo
                    ? t.capo.summary(item.eventKey, item.capo, shapeKey(item.eventKey, item.capo))
                    : t.sharedSetlist.keyOf(item.eventKey)}
                </Muted>
              </View>
            </View>
          ))}
        </View>
      )}
      {items.length > 0 &&
        (visitor ? <InviteVisitor visitor={visitor} /> : <UseShared shared={shared} />)}
    </>
  );
}

function InviteVisitor({ visitor }: { visitor: Visitor }) {
  const t = useMessages();
  return (
    <Panel>
      <Heading>{t.sharedSetlist.visitor.heading}</Heading>
      <Muted>{t.sharedSetlist.visitor.hint}</Muted>
      <Button label={t.auth.createAccount} onPress={visitor.onCreateAccount} />
      <Button label={t.about.haveAccount} variant="outline" onPress={visitor.onSignIn} />
    </Panel>
  );
}

/** Copiar para um evento novo ou guardar numa playlist; a cópia segue separada. */
function UseShared({ shared }: { shared: SharedSetlistDto }) {
  const t = useMessages();
  const router = useRouter();
  const saving = useSaveSharedAsPlaylist();
  const [saved, setSaved] = useState<{ id: string; name: string } | null>(null);
  return (
    <>
      <Heading>{t.sharedSetlist.useHeading}</Heading>
      <Muted>{t.sharedSetlist.useHint}</Muted>
      <Button
        label={t.sharedSetlist.newEvent}
        variant="outline"
        onPress={() => router.push(`/events/new?shared=${shared.code}`)}
      />
      <Button
        label={saving.pending ? t.sharedSetlist.savingPlaylist : t.sharedSetlist.saveAsPlaylist}
        variant="outline"
        disabled={saving.pending}
        onPress={() => void saving.save(shared).then(setSaved)}
      />
      {saving.failure !== null && <ErrorState error={saving.failure} />}
      {saved && (
        <>
          <StatusMessage>{t.sharedSetlist.savedPlaylist(saved.name)}</StatusMessage>
          <Button
            label={t.sharedSetlist.openPlaylist}
            variant="ghost"
            onPress={() => router.push(`/playlists/${saved.id}`)}
          />
        </>
      )}
    </>
  );
}
