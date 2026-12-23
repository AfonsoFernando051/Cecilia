'use client';

import { capoFrets, useMessages } from '@missa/app-core';
import { openShapeCapos, shapeKey } from '@missa/chords';
import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';

/** Até onde as sugestões vão: acima da 7ª casa o braço fica curto demais para tocar. */
const SUGGESTION_MAX_FRET = 7;
/** Casas marcadas no braço do violão, como as bolinhas do instrumento. */
const MARKED_FRETS: ReadonlySet<number> = new Set([3, 5, 7, 9, 12]);

interface CapoControlProps {
  /** Nome do controle para o leitor de tela, ex.: "Capotraste de Luz da Manhã". */
  readonly accessibleLabel?: string;
  /** Tom em que a música soa; o capotraste não o muda. */
  readonly soundKey: string;
  readonly value: number;
  readonly onChange: (fret: number) => void;
  /** `field`: rótulo e resumo ao lado (cifra, modo músico); `chip`: só o botão, em listas. */
  readonly variant?: 'field' | 'chip';
}

/**
 * Capotraste num botão curto que abre o braço do violão: a pessoa escolhe a casa, vê o tom que
 * continua soando e as formas que vai tocar, e recebe as casas em que a música cabe em formas
 * abertas. Substitui a lista de opções que ocupava a linha inteira do repertório.
 */
export function CapoControl({
  accessibleLabel,
  soundKey,
  value,
  onChange,
  variant = 'field',
}: CapoControlProps) {
  const t = useMessages().capo;
  const name = useId();
  const label = (n: number) => (n === 0 ? t.none : t.fret(n));
  const summary = value > 0 ? t.summary(soundKey, value, shapeKey(soundKey, value)) : null;
  const suggestions = openShapeCapos(soundKey, SUGGESTION_MAX_FRET);
  const active = value > 0;
  const chipText = active ? t.short(value) : t.noneShort;

  return (
    <div className={cn('grid gap-1', variant === 'chip' && 'justify-items-start')}>
      <Dialog>
        <div className="grid justify-items-start gap-1">
          {variant === 'field' && (
            <span aria-hidden="true" className="text-sm font-semibold">
              {t.label}
            </span>
          )}
          <DialogTrigger asChild>
            <button
              type="button"
              // O nome falado traz o texto que se vê, depois do nome do controle (WCAG 2.5.3).
              aria-label={`${t.buttonPrefix(accessibleLabel ?? t.label)}${chipText}`}
              data-active={active}
              className="capo-chip"
            >
              {chipText}
              <ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} />
            </button>
          </DialogTrigger>
        </div>
        <DialogContent className="dialog-content capo-dialog">
          <div className="grid gap-1">
            <DialogTitle className="text-xl font-extrabold">{t.label}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {t.soundsIn(soundKey)}
            </DialogDescription>
          </div>

          <div role="radiogroup" aria-label={t.neck} className="capo-neck">
            {capoFrets.map((fret) => (
              <label
                key={fret}
                className={cn(
                  'capo-fret',
                  fret === 0 && 'capo-open',
                  MARKED_FRETS.has(fret) && 'capo-marked',
                )}
              >
                <input
                  type="radio"
                  name={name}
                  className="sr-only"
                  checked={value === fret}
                  onChange={() => onChange(fret)}
                />
                <span className="sr-only">{label(fret)}</span>
                <span aria-hidden="true" className="capo-fret-number">
                  {fret === 0 ? t.noneShort : fret}
                </span>
              </label>
            ))}
          </div>

          <div className="capo-result" aria-live="polite">
            <span>
              <span className="capo-result-label">{t.soundsLabel}</span>
              <b className="font-mono text-xl">{soundKey}</b>
            </span>
            <span>
              <span className="capo-result-label">{t.playsLabel}</span>
              <b className="font-mono text-xl text-chord">{shapeKey(soundKey, value)}</b>
            </span>
            <span className="sr-only">{t.playsShapes(shapeKey(soundKey, value))}</span>
          </div>

          {suggestions.length > 0 && (
            <section className="grid w-full gap-2">
              <h3 className="eyebrow">{t.openShapes}</h3>
              <ul aria-label={t.openShapes} className="grid gap-2">
                {suggestions.map((fret) => (
                  <li key={fret}>
                    <button
                      type="button"
                      data-active={value === fret}
                      className="capo-suggestion"
                      onClick={() => onChange(fret)}
                    >
                      <span className="font-semibold">{label(fret)}</span>
                      <span className="text-sm text-muted-foreground">
                        {t.shapesOf(shapeKey(soundKey, fret))}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <DialogClose asChild>
            <Button className="w-full">{t.done}</Button>
          </DialogClose>
        </DialogContent>
      </Dialog>
      {summary && variant === 'field' && (
        <p aria-live="polite" className="text-sm font-medium">
          {summary}
        </p>
      )}
    </div>
  );
}
