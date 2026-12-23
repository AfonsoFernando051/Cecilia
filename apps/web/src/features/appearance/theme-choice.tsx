'use client';

import { useMessages } from '@missa/app-core';
import type { ThemeName } from '@missa/design-tokens';
import { Check } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useHydrated } from '../../components/ui/use-hydrated';
import { cn } from '../../lib/utils';
import { ChoiceCard } from './choice-card';

/** O que cada opção mostra: o claro, o escuro ou, seguindo o aparelho, os dois. */
const OPTIONS = [
  { value: 'system', shows: ['light', 'dark'] },
  { value: 'light', shows: ['light'] },
  { value: 'dark', shows: ['dark'] },
] as const satisfies ReadonlyArray<{ value: string; shows: readonly ThemeName[] }>;

/** Claro, escuro ou como o aparelho estiver. O next-themes guarda a escolha neste navegador. */
export function ThemeChoice() {
  const t = useMessages();
  const { theme, setTheme } = useTheme();
  // O tema só é conhecido no navegador; evita divergência na hidratação.
  const chosen = useHydrated() ? (theme ?? 'system') : 'system';
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">{t.profile.shortTheme}</legend>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map(({ value, shows }) => (
          <ChoiceCard
            key={value}
            group="theme"
            checked={chosen === value}
            onChoose={() => setTheme(value)}
            className="min-h-34 flex-col gap-2 px-2 pt-2 pb-2.5 text-center"
          >
            <span
              aria-hidden
              className="flex min-h-16 w-full flex-1 overflow-hidden rounded-lg border"
            >
              {shows.map((mode) => (
                <PagePreview key={mode} mode={mode} withLines={shows.length === 1} />
              ))}
            </span>
            {t.profile.themes[value]}
            {chosen === value && (
              <span className="absolute top-0.5 right-0.5 grid size-5.5 place-items-center rounded-full bg-primary text-primary-foreground">
                <Check aria-hidden size={14} strokeWidth={2} />
              </span>
            )}
          </ChoiceCard>
        ))}
      </div>
    </fieldset>
  );
}

interface PagePreviewProps {
  readonly mode: ThemeName;
  readonly withLines: boolean;
}

/** Um pedaço de página nas cores reais do claro ou do escuro, seja qual for o tema em uso. */
function PagePreview({ mode, withLines }: PagePreviewProps) {
  return (
    <span
      data-preview
      className={cn(
        mode,
        'flex min-w-0 flex-1 items-center justify-center gap-2 bg-background',
        withLines ? 'px-3' : 'px-2',
      )}
    >
      <span className="w-5.5 shrink-0 overflow-hidden rounded-[5px] border bg-card">
        <span className="block h-2 bg-primary" />
        <span className="mx-auto mt-1 mb-[5px] block h-[7px] w-2 rounded-xs bg-foreground" />
      </span>
      {withLines && (
        <span className="grid min-w-0 flex-1 gap-[5px]">
          <span className="h-1.5 rounded-full bg-foreground" />
          <span className="h-[5px] w-3/5 rounded-full bg-muted-foreground" />
        </span>
      )}
    </span>
  );
}
