'use client';

import { sheetView, useMessages, versionOptions } from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';
import { Check, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useId, useState } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { fromLibrary, useLibraryBack, VIEW_PARAM, withView } from './library-location';

/** Campo "Versões": a que está aberta e, ao tocar, as outras da mesma música (BR58). */
export function SongVersionsField({ detail }: { detail: SongDetail }) {
  const t = useMessages();
  const id = useId();
  const [open, setOpen] = useState(false);
  const library = useLibraryBack();
  const asked = useSearchParams().get(VIEW_PARAM);
  const options = versionOptions(detail, t);
  if (options.length < 2) return null;
  const songPath = `/songs/${detail.song.id}`;
  const selected = sheetView(detail, asked) === 'lyrics' ? 'lyrics' : detail.song.id;
  const current = options.find(({ value }) => value === selected)?.label;
  const hrefOf = (value: string) =>
    fromLibrary(value === 'lyrics' ? withView(songPath, 'lyrics') : `/songs/${value}`, library);

  return (
    <div className="grid gap-1.5 sm:max-w-xl">
      <span id={`${id}-label`} className="font-semibold">
        {t.versions.label}
      </span>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            id={`${id}-button`}
            aria-labelledby={`${id}-label ${id}-button`}
            className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-input bg-card px-4 py-2 text-start hover:bg-accent"
          >
            <span className="min-w-0 break-words">{current}</span>
            <ChevronDown aria-hidden size={20} strokeWidth={1.75} className="shrink-0" />
          </button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>{t.versions.label}</DialogTitle>
          <DialogDescription>{t.versions.of(detail.song.title)}</DialogDescription>
          <ul className="grid gap-1">
            {options.map(({ value, label }) => (
              <li key={value}>
                <Link
                  href={hrefOf(value)}
                  aria-current={value === selected ? 'true' : undefined}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-foreground no-underline hover:bg-accent aria-[current=true]:bg-secondary aria-[current=true]:font-semibold"
                >
                  <span className="min-w-0 break-words">{label}</span>
                  {value === selected && (
                    <Check aria-hidden size={20} strokeWidth={1.75} className="shrink-0" />
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <DialogClose asChild>
            <Button variant="outline">{t.common.close}</Button>
          </DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  );
}
