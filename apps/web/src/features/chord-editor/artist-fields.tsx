'use client';

import { useArtistSuggestions, useMessages } from '@missa/app-core';
import { MAX_SONG_ARTISTS } from '@missa/domain';
import { useId } from 'react';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

interface ArtistFieldsProps {
  readonly value: readonly string[];
  readonly onChange: (artists: readonly string[]) => void;
  readonly error?: string | undefined;
}

/** Um campo por artista, com sugestão dos já cadastrados (ADR-030). */
export function ArtistFields({ value, onChange, error }: ArtistFieldsProps) {
  const t = useMessages();
  const replace = (position: number, name: string) =>
    onChange(value.map((current, index) => (index === position ? name : current)));
  const remove = (position: number) => onChange(value.filter((_, index) => index !== position));

  return (
    <div className="grid gap-3">
      {value.map((name, position) => (
        // A posição é a identidade do campo: não há outra, e a ordem é o crédito.
        <ArtistField
          key={position}
          label={position === 0 ? t.editor.artist : t.editor.artistN(position + 1)}
          name={name}
          error={position === 0 ? error : undefined}
          onChange={(next) => replace(position, next)}
          onRemove={
            value.length > 1
              ? { label: t.editor.removeArtist(position + 1), run: () => remove(position) }
              : undefined
          }
        />
      ))}
      {value.length < MAX_SONG_ARTISTS && (
        <div>
          <Button type="button" variant="outline" onClick={() => onChange([...value, ''])}>
            {t.editor.addArtist}
          </Button>
        </div>
      )}
    </div>
  );
}

interface ArtistFieldProps {
  readonly label: string;
  readonly name: string;
  readonly error: string | undefined;
  readonly onChange: (name: string) => void;
  readonly onRemove: { readonly label: string; readonly run: () => void } | undefined;
}

function ArtistField({ label, name, error, onChange, onRemove }: ArtistFieldProps) {
  const listId = useId();
  const suggestions = useArtistSuggestions(name);
  return (
    <>
      <TextField
        label={label}
        value={name}
        maxLength={200}
        autoComplete="off"
        list={listId}
        onChange={(e) => onChange(e.currentTarget.value)}
        error={error}
        trailing={
          onRemove && (
            <Button type="button" variant="outline" onClick={onRemove.run}>
              {onRemove.label}
            </Button>
          )
        }
      />
      <datalist id={listId}>
        {suggestions.map((suggestion) => (
          <option key={suggestion} value={suggestion} />
        ))}
      </datalist>
    </>
  );
}
