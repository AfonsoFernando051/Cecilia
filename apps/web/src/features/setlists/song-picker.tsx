'use client';

import { queryKeys, type SongDetail } from '@missa/api-client';
import {
  type CatalogSong,
  type LiturgicalMoment,
  type SongTheme,
  type SuggestionReason,
} from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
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
import { useApi, useApiMode, useMessages } from '@missa/app-core';

const SEARCH_PAGE_SIZE = 8;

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
  onChoose,
}: {
  song: CatalogSong;
  reasons?: readonly SuggestionReason[];
  onChoose: (songId: string) => void;
}) {
  const t = useMessages();
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div className="min-w-0">
        <p className="font-semibold">{song.title}</p>
        <p className="text-sm text-muted-foreground">{song.artist}</p>
        {reasons && (
          <p className="text-sm text-rubric">
            {reasons.map((reason) => t.suggestionReasons[reason]).join(' · ')}
          </p>
        )}
      </div>
      <Button
        variant="outline"
        size="sm"
        aria-label={t.songPicker.chooseSong(song.title)}
        onClick={() => onChoose(song.id)}
      >
        {t.songPicker.choose}
      </Button>
    </li>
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
          <SongChoice key={song.id} song={song} reasons={reasons} onChoose={onChoose} />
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
            <SongChoice key={song.id} song={song} onChoose={onChoose} />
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
