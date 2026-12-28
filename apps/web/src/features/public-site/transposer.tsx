'use client';

import { transposeSheetText } from '@missa/chords';
import { interfaceMessages } from '@missa/i18n';
import { Check, Copy, Minus, Plus, RotateCcw } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../../components/ui/button';
import { SelectField, TextAreaField } from '../../components/ui/field';

const t = interfaceMessages.transposer;
const sheetStyle = 'w-full min-w-0 h-40 resize-y font-mono lg:h-80 text-base leading-7';

export function Transposer() {
  const [source, setSource] = useState('');
  const [offset, setOffset] = useState(0);
  const [flats, setFlats] = useState(false);
  const [feedback, setFeedback] = useState('');
  const output = useRef<HTMLTextAreaElement>(null);
  const { text, chordCount } = transposeSheetText(source, offset, flats ? 'flats' : 'sharps');
  const ready = chordCount > 0;

  function adjust(value: number) {
    setOffset(value);
    setFeedback('');
  }
  function reset() {
    adjust(0);
    setFlats(false);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(t.copied);
    } catch {
      output.current?.focus();
      output.current?.select();
      setFeedback(t.manual);
    }
  }

  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
        <div className="grid min-w-0 gap-3">
          <TextAreaField
            label={t.source}
            placeholder={t.placeholder}
            className={sheetStyle}
            value={source}
            rows={9}
            wrap="off"
            spellCheck={false}
            autoCorrect="off"
            autoComplete="off"
            autoCapitalize="off"
            onChange={(event) => {
              setSource(event.currentTarget.value);
              setFeedback('');
            }}
            hint={t.sourceHint}
          />
          <Button
            variant="ghost"
            className="justify-self-start"
            disabled={!source}
            onClick={() => {
              setSource('');
              reset();
            }}
          >
            {t.clear}
          </Button>
        </div>
        <div className="grid gap-3 rounded-2xl border bg-card p-4 lg:col-span-2 lg:row-start-1 lg:grid-cols-2 lg:items-center lg:gap-12">
          <div className="flex items-center justify-between gap-2">
            <Button
              size="icon"
              aria-label={t.down}
              disabled={offset <= -11}
              onClick={() => adjust(offset - 1)}
            >
              <Minus aria-hidden="true" />
            </Button>
            <output className="font-semibold tabular-nums">
              {offset === 0 ? t.original : t.offset(offset)}
            </output>
            <Button
              size="icon"
              aria-label={t.up}
              disabled={offset >= 11}
              onClick={() => adjust(offset + 1)}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-2 sm:items-center">
            <SelectField
              label={t.spelling}
              value={flats ? 'flats' : 'sharps'}
              onChange={(event) => {
                setFlats(event.currentTarget.value === 'flats');
                setFeedback('');
              }}
            >
              <option value="sharps">{t.sharps}</option>
              <option value="flats">{t.flats}</option>
            </SelectField>
            <Button variant="ghost" className="px-2" onClick={reset}>
              <RotateCcw aria-hidden="true" />
              {t.reset}
            </Button>
          </div>
        </div>
        <div className="grid min-w-0 gap-3">
          <TextAreaField
            ref={output}
            label={t.result}
            placeholder={t.empty}
            value={ready ? text : ''}
            readOnly
            spellCheck={false}
            wrap="off"
            rows={9}
            className={sheetStyle}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!ready} onClick={() => void copy()}>
              {feedback === t.copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {t.copy}
            </Button>
            <p role="status" className="text-sm">
              {source.trim() && !ready ? t.noChords : feedback}
            </p>
          </div>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{t.note}</p>
    </div>
  );
}
