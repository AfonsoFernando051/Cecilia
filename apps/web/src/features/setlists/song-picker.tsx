'use client';

import { queryKeys, type SongDetail } from '@missa/api-client';
import {
  type CatalogSong,
  type LiturgicalMoment,
  type SongTheme,
  type SuggestionReason,
} from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { MockBadge } from '../../components/mock-badge';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';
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

const SEARCH_PAGE_SIZE = 8;
const NO_SONGS: readonly CatalogSong[] = [];

interface SongPickerProps {
  readonly date: string;
  readonly moment: LiturgicalMoment | null;
  /** Momento com nome livre, do retiro: só muda o título, não há sugestões. */
  readonly momentName?: string;
  /** Categoria a que a busca no catálogo se limita; sem ela, oferece todas as músicas. */
  readonly theme?: SongTheme;
  readonly trigger: ReactNode;
  readonly onPick: (detail: SongDetail) => void;
}

function SongChoice({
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
  const facts = songFactsLine(distinction, t);
  return (
    <li className="grid gap-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{song.title}</p>
          <p className="text-sm text-muted-foreground">{song.artist}</p>
          {facts && <p className="text-sm">{facts}</p>}
          {reasons && (
            <p className="text-sm text-rubric">
              {reasons.map((reason) => t.suggestionReasons[reason]).join(' · ')}
            </p>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          aria-label={chooseSongLabel(song, distinction, t)}
          onClick={() => onChoose(song.id)}
        >
          {t.songPicker.choose}
        </Button>
      </div>
      {distinction?.preview && <ChordSheetPreview song={song} distinction={distinction} />}
    </li>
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
  const [open, setOpen] = useState(false);
  const regionId = useId();
  const labels = previewLabels(song, distinction, t);
  return (
    <div className="grid gap-2">
      <Button
        variant="ghost"
        size="sm"
        className="justify-self-start"
        aria-label={labels.toggle}
        aria-expanded={open}
        aria-controls={regionId}
        onClick={() => setOpen((shown) => !shown)}
      >
        {t.lookalikes.showPreview}
      </Button>
      <div id={regionId} role="region" aria-label={labels.region} hidden={!open}>
        {open && <PreviewSheet songId={song.id} />}
      </div>
    </div>
  );
}

function PreviewSheet({ songId }: { songId: string }) {
  const t = useMessages();
  const detail = useSong(songId);
  if (detail.isPending) return <LoadingState label={t.song.loading} />;
  if (detail.isError) return <ErrorState error={detail.error} />;
  const { chordPro, originalKey } = detail.data.latest;
  return (
    <div className="panel max-h-64 overflow-y-auto p-3">
      <TransposedChordSheet source={chordPro} originalKey={originalKey} displayKey={originalKey} />
    </div>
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
  const suggestions = useQuery({
    queryKey: queryKeys.suggestions(date, moment),
    queryFn: () => api.liturgy.suggestions({ date, moment }),
  });
  const distinctions = distinguishSongs(
    suggestions.data?.map((suggestion) => suggestion.song) ?? NO_SONGS,
  );

  return (
    <section className="grid w-full gap-1" aria-label={t.songPicker.suggestions}>
      <p className="flex items-center gap-2 text-lg font-semibold">
        {t.songPicker.suggestions} {demo && <MockBadge />}
      </p>
      {suggestions.isPending && <LoadingState label={t.songPicker.searchingSuggestions} />}
      {suggestions.isError && <ErrorState error={suggestions.error} />}
      {suggestions.data?.length === 0 && (
        <p className="text-muted-foreground">{t.songPicker.noSuggestions}</p>
      )}
      <ul className="divided">
        {suggestions.data?.map(({ song, reasons }) => (
          <SongChoice
            key={song.id}
            song={song}
            reasons={reasons}
            distinction={distinctions.get(song.id)}
            onChoose={onChoose}
          />
        ))}
      </ul>
    </section>
  );
}

function CatalogSearch({
  browseWithoutQuery,
  theme,
  onChoose,
}: {
  /** Sem sugestões na tela, lista o catálogo mesmo antes de digitar. */
  browseWithoutQuery: boolean;
  theme: SongTheme | undefined;
  onChoose: (songId: string) => void;
}) {
  const t = useMessages();
  const api = useApi();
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
    <section className="grid w-full gap-2" aria-label={t.songPicker.catalogSearch}>
      <TextField
        label={t.songPicker.searchCatalog}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
      />
      {active && results.isPending && <LoadingState label={t.songPicker.searching} />}
      {results.isError && <ErrorState error={results.error} />}
      {results.data?.total === 0 && (
        <p className="text-muted-foreground">{t.songPicker.nothingFound}</p>
      )}
      <ul className="divided">
        {active &&
          results.data?.items.map((song) => (
            <SongChoice
              key={song.id}
              song={song}
              distinction={distinctions.get(song.id)}
              onChoose={onChoose}
            />
          ))}
      </ul>
    </section>
  );
}

/** Escolha de música: sugestões explicadas por momento e busca manual sempre disponível. */
export function SongPicker({ date, moment, momentName, theme, trigger, onPick }: SongPickerProps) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);

  const choose = async (songId: string) => {
    setFailure(null);
    try {
      const detail = await queryClient.fetchQuery({
        queryKey: queryKeys.song(songId),
        queryFn: () => api.songs.get(songId),
      });
      onPick(detail);
      setOpen(false);
    } catch (caught) {
      setFailure(caught);
    }
  };

  const onChoose = (songId: string) => void choose(songId);
  const label = moment ? t.moments[moment] : momentName;
  const title = label ? t.setlist.addSongTitle(label) : t.setlist.addSong;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="dialog-content dialog-scroll">
        <DialogTitle className="text-xl">{title}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {t.songPicker.onlyPublished}
        </DialogDescription>
        {failure !== null && <ErrorState error={failure} />}
        {moment && <Suggestions date={date} moment={moment} onChoose={onChoose} />}
        <CatalogSearch browseWithoutQuery={!moment} theme={theme} onChoose={onChoose} />
        <DialogClose asChild>
          <Button variant="outline">{t.common.cancel}</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
