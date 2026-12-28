'use client';

import { useMainSongSearch, useMessages, type VersionDraft } from '@missa/app-core';
import { SHEET_KINDS, type MainSong, type SheetKind } from '@missa/domain';
import { ErrorState } from './states';
import { Button } from './ui/button';
import { SelectField, TextField } from './ui/field';

interface VersionOfFieldProps {
  /** Ausente quando a música é a principal. */
  readonly value: VersionDraft | null;
  readonly onChange: (value: VersionDraft | null) => void;
  /** O título da música, por onde a busca da principal começa. */
  readonly title: string;
  /** A própria música, que não pode ser versão dela mesma. */
  readonly songId?: string;
  readonly error?: string | null | undefined;
}

/** Principal, ou versão de outra música da Biblioteca (BR58). */
export function VersionOfField({ value, onChange, title, songId, error }: VersionOfFieldProps) {
  const t = useMessages();
  const texts = t.versions.choice;
  return (
    <div className="grid gap-3">
      <SelectField
        label={texts.label}
        hint={texts.hint}
        value={value ? 'version' : 'principal'}
        onChange={(e) =>
          onChange(e.currentTarget.value === 'version' ? { main: null, kind: 'complete' } : null)
        }
      >
        <option value="principal">{texts.principal}</option>
        <option value="version">{texts.version}</option>
      </SelectField>
      {value && (
        <>
          {value.main ? (
            <div className="flex flex-wrap items-center gap-3">
              <p role="status" className="font-semibold">
                {texts.chosen(value.main.title, value.main.artist)}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onChange({ ...value, main: null })}
              >
                {texts.change}
              </Button>
            </div>
          ) : (
            <MainSongSearch
              title={title}
              songId={songId}
              error={error}
              onChoose={(main) => onChange({ ...value, main })}
            />
          )}
          <SelectField
            label={texts.kind}
            value={value.kind}
            onChange={(e) => onChange({ ...value, kind: e.currentTarget.value as SheetKind })}
          >
            {SHEET_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {t.versions.kinds[kind]}
              </option>
            ))}
          </SelectField>
        </>
      )}
    </div>
  );
}

function MainSongSearch({
  title,
  songId,
  error,
  onChoose,
}: {
  readonly title: string;
  readonly songId: string | undefined;
  readonly error: string | null | undefined;
  readonly onChoose: (main: MainSong) => void;
}) {
  const t = useMessages();
  const texts = t.versions.choice;
  const { text, change, submit, songs, found } = useMainSongSearch(title, songId);
  return (
    <div className="grid gap-2">
      <TextField
        label={texts.search}
        type="search"
        value={text}
        error={error ?? null}
        onChange={(e) => change(e.currentTarget.value)}
        // Dentro do formulário de envio, Enter busca em vez de enviar a cifra.
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          submit();
        }}
      />
      {found.isError && <ErrorState error={found.error} onRetry={() => void found.refetch()} />}
      {found.isSuccess && songs.length === 0 && <p role="status">{texts.none}</p>}
      {songs.length > 0 && (
        <ul aria-label={texts.results} className="grid gap-1">
          {songs.map(({ id, title: name, artist }) => (
            <li key={id}>
              <button
                type="button"
                aria-label={texts.choose(name, artist)}
                onClick={() => onChoose({ id, title: name, artist })}
                className="grid min-h-11 w-full cursor-pointer rounded-lg border border-border bg-card px-3 py-2 text-start hover:bg-accent"
              >
                <span className="font-semibold break-words">{name}</span>
                <span className="text-sm break-words text-muted-foreground">{artist}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
