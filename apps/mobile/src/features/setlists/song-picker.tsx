import { queryKeys, type SongDetail } from '@missa/api-client';
import {
  chooseSongLabel,
  distinguishSongs,
  previewLabels,
  songFactsLine,
  useApi,
  useApiMode,
  useMessages,
  useSong,
  type SongDistinction,
} from '@missa/app-core';
import {
  type CatalogSong,
  type LiturgicalMoment,
  type SongTheme,
  type SuggestionReason,
} from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { KeyboardSpace } from '../../ui/keyboard-space';
import { ChordSheet } from '../../ui/chord-sheet';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Heading, Muted, Strong, Title } from '../../ui/text';
import { TextField } from '../../ui/text-field';

const SEARCH_PAGE_SIZE = 8;
const PREVIEW_HEIGHT = 256;
const NO_SONGS: readonly CatalogSong[] = [];

interface SongPickerProps {
  readonly date: string;
  readonly moment: LiturgicalMoment | null;
  /** Momento com nome livre, do retiro: só muda o título, não há sugestões. */
  readonly momentName?: string | null;
  /** Categoria a que a busca no catálogo se limita; sem ela, oferece todas as músicas. */
  readonly theme?: SongTheme | undefined;
  readonly onPick: (detail: SongDetail) => void;
  readonly onClose: () => void;
}

function Choice({
  song,
  reasons,
  distinction,
  onChoose,
}: {
  song: CatalogSong;
  reasons?: readonly SuggestionReason[];
  /** O que separa a música de outra da lista com o mesmo título. */
  distinction: SongDistinction | undefined;
  onChoose: (songId: string) => void;
}) {
  const t = useMessages();
  const { colors, spacing, fontSize } = useTheme();
  const facts = songFactsLine(distinction, t);
  return (
    <View style={{ gap: spacing[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
        <View style={{ flex: 1 }}>
          <Strong>{song.title}</Strong>
          <Muted>{song.artist}</Muted>
          {facts && <Body style={{ fontSize: fontSize.sm }}>{facts}</Body>}
          {reasons && (
            <Muted style={{ color: colors.rubric }}>
              {reasons.map((reason) => t.suggestionReasons[reason]).join(' · ')}
            </Muted>
          )}
        </View>
        <Button
          label={t.songPicker.choose}
          accessibilityLabel={chooseSongLabel(song, distinction, t)}
          variant="outline"
          onPress={() => onChoose(song.id)}
        />
      </View>
      {distinction?.preview && <ChordSheetPreview song={song} distinction={distinction} />}
    </View>
  );
}

/**
 * Quando nem tom nem versão separam duas cifras, a prévia mostra qual é qual. A cifra só é
 * buscada ao abrir, com a mesma chave que a escolha usa depois.
 */
function ChordSheetPreview({
  song,
  distinction,
}: {
  song: CatalogSong;
  distinction: SongDistinction;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const labels = previewLabels(song, distinction, t);
  return (
    <View style={{ gap: spacing[2] }}>
      <View style={{ alignSelf: 'flex-start' }}>
        <Button
          label={t.lookalikes.showPreview}
          accessibilityLabel={labels.toggle}
          variant="ghost"
          expanded={open}
          onPress={() => setOpen((shown) => !shown)}
        />
      </View>
      {open && (
        <View accessibilityLabel={labels.region}>
          <PreviewSheet songId={song.id} />
        </View>
      )}
    </View>
  );
}

function PreviewSheet({ songId }: { songId: string }) {
  const t = useMessages();
  const { colors, spacing, radius } = useTheme();
  const detail = useSong(songId);
  if (detail.isPending) return <LoadingState label={t.song.loading} />;
  if (detail.isError) return <ErrorState error={detail.error} />;
  const { chordPro, originalKey } = detail.data.latest;
  return (
    <ScrollView
      nestedScrollEnabled
      style={{
        maxHeight: PREVIEW_HEIGHT,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.xl,
        backgroundColor: colors.card,
      }}
      contentContainerStyle={{ padding: spacing[3] }}
    >
      <ChordSheet source={chordPro} originalKey={originalKey} displayKey={originalKey} />
    </ScrollView>
  );
}

function Suggestions({
  date,
  moment,
  onChoose,
}: {
  date: string;
  moment: LiturgicalMoment;
  onChoose: (songId: string) => void;
}) {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const { spacing } = useTheme();
  const suggestions = useQuery({
    queryKey: queryKeys.suggestions(date, moment),
    queryFn: () => api.liturgy.suggestions({ date, moment }),
  });
  const distinctions = distinguishSongs(
    suggestions.data?.map((suggestion) => suggestion.song) ?? NO_SONGS,
  );
  return (
    <View style={{ gap: spacing[3] }}>
      <Heading>{t.songPicker.suggestions}</Heading>
      {demo && <Badge label={t.common.mock} tone="mock" />}
      {suggestions.isPending && <LoadingState label={t.songPicker.searchingSuggestions} />}
      {suggestions.isError && <ErrorState error={suggestions.error} />}
      {suggestions.data?.length === 0 && <Muted>{t.songPicker.noSuggestions}</Muted>}
      {suggestions.data?.map(({ song, reasons }) => (
        <Choice
          key={song.id}
          song={song}
          reasons={reasons}
          distinction={distinctions.get(song.id)}
          onChoose={onChoose}
        />
      ))}
    </View>
  );
}

/** Sem sugestões na tela, lista o catálogo mesmo antes de digitar. */
function CatalogSearch({
  browseWithoutQuery,
  theme,
  onChoose,
}: {
  browseWithoutQuery: boolean;
  theme: SongTheme | undefined;
  onChoose: (songId: string) => void;
}) {
  const t = useMessages();
  const api = useApi();
  const { spacing } = useTheme();
  const [query, setQuery] = useState('');
  const active = browseWithoutQuery || query.trim() !== '';
  const input = { query, ...(theme ? { theme } : {}), page: 1, pageSize: SEARCH_PAGE_SIZE };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    enabled: active,
  });
  const distinctions = distinguishSongs(active ? (results.data?.items ?? NO_SONGS) : NO_SONGS);
  return (
    <View style={{ gap: spacing[3] }}>
      <TextField label={t.songPicker.searchCatalog} value={query} onChangeText={setQuery} />
      {active && results.isPending && <LoadingState label={t.songPicker.searching} />}
      {results.isError && <ErrorState error={results.error} />}
      {active && results.data?.total === 0 && <Muted>{t.songPicker.nothingFound}</Muted>}
      {active &&
        results.data?.items.map((song) => (
          <Choice
            key={song.id}
            song={song}
            distinction={distinctions.get(song.id)}
            onChoose={onChoose}
          />
        ))}
    </View>
  );
}

/** Escolha de música: sugestões explicadas por momento e busca manual sempre disponível. */
export function SongPicker({ date, moment, momentName, theme, onPick, onClose }: SongPickerProps) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const { colors, spacing } = useTheme();
  const [failure, setFailure] = useState<unknown>(null);

  const choose = async (songId: string) => {
    setFailure(null);
    try {
      const detail = await queryClient.fetchQuery({
        queryKey: queryKeys.song(songId),
        queryFn: () => api.songs.get(songId),
      });
      onPick(detail);
      onClose();
    } catch (caught) {
      setFailure(caught);
    }
  };
  const onChoose = (songId: string) => void choose(songId);
  const label = moment ? t.moments[moment] : momentName;

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <KeyboardSpace>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: spacing[4], padding: spacing[4] }}
          >
            <Title>{label ? t.setlist.addSongTitle(label) : t.setlist.addSong}</Title>
            <Muted>{t.songPicker.onlyPublished}</Muted>
            {failure !== null && <ErrorState error={failure} />}
            {moment && <Suggestions date={date} moment={moment} onChoose={onChoose} />}
            <CatalogSearch browseWithoutQuery={!moment} theme={theme} onChoose={onChoose} />
            <Button label={t.common.cancel} variant="outline" onPress={onClose} />
          </ScrollView>
        </SafeAreaView>
      </KeyboardSpace>
    </Modal>
  );
}
