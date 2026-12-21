'use client';

import { useMelody, useMessages, useNoteName, type MelodyDraft } from '@missa/app-core';
import {
  fitInKey,
  suggestKeys,
  type KeySuggestion,
  type MelodyRange,
  type VocalSpan,
} from '@missa/domain';
import { MicVocal } from 'lucide-react';
import { useState } from 'react';
import { MelodyNotes } from '../../components/melody-notes';
import { Button, ButtonLink } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { useWarmupSettings } from '../warmup/use-warmup-settings';

interface KeyForMyVoiceProps {
  readonly versionId: string;
  readonly originalKey: string;
  /** O tom em que a pessoa lê agora. */
  readonly currentKey: string;
  readonly melody: MelodyRange | undefined;
  readonly onUse: (key: string) => void;
}

/** O tom em que a melodia cabe na voz de quem lê; muda só a leitura dela (BR54). */
export function KeyForMyVoice({
  versionId,
  originalKey,
  currentKey,
  melody: published,
  onUse,
}: KeyForMyVoiceProps) {
  const t = useMessages().melody.myKey;
  const { span } = useWarmupSettings();
  const { melody, draft } = useMelody(versionId, published);
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <MicVocal aria-hidden strokeWidth={1.75} />
          {t.open}
        </Button>
      </DialogTrigger>
      <DialogContent className="dialog-content">
        <div className="grid gap-1">
          <DialogTitle className="text-xl font-extrabold">{t.open}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {span ? <YourVoice span={span} /> : t.needSpan}
          </DialogDescription>
        </div>
        {!span ? (
          <ButtonLink href="/vocal/span">{t.findSpan}</ButtonLink>
        ) : !melody ? (
          <MelodyForMe originalKey={originalKey} draft={draft} />
        ) : (
          <Suggestions
            song={{ originalKey, melody, span }}
            currentKey={currentKey}
            onUse={(key) => {
              onUse(key);
              setOpen(false);
            }}
          />
        )}
        <DialogClose asChild>
          <Button variant="ghost" className="w-full">
            {t.close}
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

function YourVoice({ span }: { readonly span: VocalSpan }) {
  const t = useMessages().melody.myKey;
  const nameOf = useNoteName();
  const value = useMessages().warmup.span.value;
  return <>{t.yourVoice(value(nameOf(span.lowest), nameOf(span.highest)))}</>;
}

function MelodyForMe({
  originalKey,
  draft,
}: {
  readonly originalKey: string;
  readonly draft: MelodyDraft;
}) {
  const t = useMessages().melody.myKey;
  return (
    <div className="grid w-full gap-3">
      <p>{t.needMelody(originalKey)}</p>
      <MelodyNotes
        lowest={draft.lowest}
        highest={draft.highest}
        onChange={draft.change}
        error={draft.error}
      />
      <Button onClick={draft.use}>{t.use}</Button>
    </div>
  );
}

interface SuggestionsProps {
  readonly song: Parameters<typeof fitInKey>[0];
  readonly currentKey: string;
  readonly onUse: (key: string) => void;
}

function Suggestions({ song, currentKey, onUse }: SuggestionsProps) {
  const t = useMessages().melody.myKey;
  const nameOf = useNoteName();
  const today = fitInKey(song, currentKey);
  const suggestions = suggestKeys({ ...song, currentKey });
  const title = suggestions[0]?.outside ? t.closest : t.suggestions;
  return (
    <>
      {today && (
        <div className="grid w-full gap-1">
          <p className="font-semibold">{t.today(currentKey)}</p>
          <p className="text-sm">
            {today.outside === 0
              ? t.fits(nameOf(today.lowest), nameOf(today.highest))
              : t.passes(nameOf(today.lowest), nameOf(today.highest), today.outside)}
          </p>
        </div>
      )}
      <section className="grid w-full gap-2">
        <h3 className="eyebrow">{title}</h3>
        <ul aria-label={title} className="grid gap-2">
          {suggestions.map((suggestion) => (
            <li key={suggestion.key}>
              <Suggestion
                suggestion={suggestion}
                current={suggestion.key === currentKey}
                onUse={onUse}
              />
            </li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-muted-foreground">{t.onlyYou}</p>
    </>
  );
}

/** O leitor de tela lê o botão de uma vez: sem isto, as linhas sairiam coladas. */
const PAUSE = <span className="sr-only">. </span>;

function Suggestion({
  suggestion: { key, lowest, highest, capo, shape },
  current,
  onUse,
}: {
  readonly suggestion: KeySuggestion;
  readonly current: boolean;
  readonly onUse: (key: string) => void;
}) {
  const t = useMessages().melody.myKey;
  const nameOf = useNoteName();
  const label = current ? `${key} · ${t.current}` : t.useKey(key);
  const range = t.from(nameOf(lowest), nameOf(highest));
  const guitar = capo !== null && shape ? t.guitar(capo, shape) : null;
  return (
    <button
      type="button"
      data-active={current}
      className="capo-suggestion"
      onClick={() => onUse(key)}
    >
      <span className="font-semibold whitespace-nowrap">{label}</span>
      <span className="grid text-sm text-muted-foreground">
        <span>
          {PAUSE}
          {range}
        </span>
        {guitar && (
          <span>
            {PAUSE}
            {guitar}
          </span>
        )}
      </span>
    </button>
  );
}
