'use client';

import { useReferenceEditor } from '@missa/app-core';
import {
  MEDIA_REFERENCE_MAX_LENGTH,
  type SetlistDraftAction,
  type SetlistItem,
} from '@missa/domain';
import { Link2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

interface ReferenceFieldProps {
  readonly item: SetlistItem;
  readonly title: string;
  readonly dispatch: (action: SetlistDraftAction) => void;
}

/** Gravação que o grupo ouve para ensaiar este item (ADR-026). */
export function ReferenceField({ item, title, dispatch }: ReferenceFieldProps) {
  const reference = useReferenceEditor(item, dispatch);

  if (reference.editing) {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      reference.confirm();
    };
    return (
      <form className="flex flex-wrap items-end gap-2" onSubmit={submit} noValidate>
        <div className="min-w-0 grow">
          <TextField
            label={`Link de referência de ${title}`}
            hint="Vídeo do YouTube ou faixa do Spotify."
            type="url"
            maxLength={MEDIA_REFERENCE_MAX_LENGTH}
            value={reference.text}
            error={reference.error}
            onChange={(e) => reference.change(e.currentTarget.value)}
          />
        </div>
        <Button type="submit" size="sm">
          Usar link
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={reference.cancel}>
          Cancelar
        </Button>
      </form>
    );
  }

  if (!reference.provider) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="justify-self-start"
        aria-label={`Adicionar link de referência de ${title}`}
        onClick={reference.open}
      >
        <Link2 aria-hidden size={16} />
        Link de referência
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="badge">Referência: {reference.provider}</span>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Alterar link de ${title}`}
        onClick={reference.open}
      >
        Alterar
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Remover link de ${title}`}
        onClick={reference.remove}
      >
        Remover
      </Button>
    </div>
  );
}
