import { queryKeys, type SongDetail } from '@missa/api-client';
import { useApi, useApiMode, useMessages } from '@missa/app-core';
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
import { ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong, Title } from '../../ui/text';
import { TextField } from '../../ui/text-field';

const SEARCH_PAGE_SIZE = 8;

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
  onChoose,
}: {
  song: CatalogSong;
  reasons?: readonly SuggestionReason[];
  onChoose: (songId: string) => void;
}) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
      <View style={{ flex: 1 }}>
        <Strong>{song.title}</Strong>
        <Muted>{song.artist}</Muted>
        {reasons && (
          <Muted style={{ color: colors.rubric }}>
            {reasons.map((reason) => t.suggestionReasons[reason]).join(' · ')}
          </Muted>
        )}
      </View>
      <Button
        label={t.songPicker.choose}
        accessibilityLabel={t.songPicker.chooseSong(song.title)}
        variant="outline"
        onPress={() => onChoose(song.id)}
      />
    </View>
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
  return (
    <View style={{ gap: spacing[3] }}>
      <Heading>{t.songPicker.suggestions}</Heading>
      {demo && <Badge label={t.common.mock} tone="mock" />}
      {suggestions.isPending && <LoadingState label={t.songPicker.searchingSuggestions} />}
      {suggestions.isError && <ErrorState error={suggestions.error} />}
      {suggestions.data?.length === 0 && <Muted>{t.songPicker.noSuggestions}</Muted>}
      {suggestions.data?.map(({ song, reasons }) => (
        <Choice key={song.id} song={song} reasons={reasons} onChoose={onChoose} />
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
  return (
    <View style={{ gap: spacing[3] }}>
      <TextField label={t.songPicker.searchCatalog} value={query} onChangeText={setQuery} />
      {active && results.isPending && <LoadingState label={t.songPicker.searching} />}
      {results.isError && <ErrorState error={results.error} />}
      {active && results.data?.total === 0 && <Muted>{t.songPicker.nothingFound}</Muted>}
      {active &&
        results.data?.items.map((song) => <Choice key={song.id} song={song} onChoose={onChoose} />)}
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
    </Modal>
  );
}
