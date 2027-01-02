'use client';

import { MAX_VIDEO_LINKS, useMessages, type SongImport, type TextOrigin } from '@missa/app-core';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { SelectField, TextAreaField } from '../../components/ui/field';
import { SheetImport } from '../sheet-import/sheet-import';

/** De onde as músicas entram no lote: vídeos do YouTube, texto colado e arquivo. */
export function ImportSources({ batch }: { readonly batch: SongImport }) {
  const t = useMessages();
  const busy = batch.sending !== null;
  return (
    <section className="grid gap-4" aria-labelledby="sources-title">
      <h2 id="sources-title">{t.songImport.sources}</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <VideoLinks batch={batch} busy={busy} />
        <PastedSheet batch={batch} busy={busy} />
      </div>
      <fieldset disabled={busy} className="panel grid gap-2 p-4">
        <legend className="sr-only">{t.songImport.file}</legend>
        <SheetImport onImport={batch.addFile} onUndo={null} />
      </fieldset>
    </section>
  );
}

interface SourceProps {
  readonly batch: SongImport;
  readonly busy: boolean;
}

function VideoLinks({ batch, busy }: SourceProps) {
  const t = useMessages();
  const [links, setLinks] = useState('');
  const { reading, linkFailures, tooManyLinks } = batch;

  return (
    <div className="panel grid content-start gap-3 p-4">
      <TextAreaField
        label={t.songImport.links}
        hint={t.songImport.linksHint(MAX_VIDEO_LINKS)}
        rows={6}
        spellCheck={false}
        value={links}
        onChange={(e) => setLinks(e.currentTarget.value)}
        error={tooManyLinks ? t.songImport.tooManyLinks(MAX_VIDEO_LINKS) : null}
      />
      <Button
        type="button"
        className="justify-self-start"
        disabled={busy || reading !== null || links.trim() === ''}
        onClick={() => void batch.addVideos(links)}
      >
        {t.songImport.readLinks}
      </Button>
      {reading && (
        <p role="status" aria-busy="true" className="field-hint">
          {t.songImport.readingLinks(reading.done, reading.total)}
        </p>
      )}
      {linkFailures.length > 0 && (
        <div role="alert" className="notice notice-warning grid gap-1">
          <p id="link-failures" className="font-semibold">
            {t.songImport.failedLinks}
          </p>
          <ul aria-labelledby="link-failures" className="grid gap-1">
            {linkFailures.map(({ link, reason }, index) => (
              <li key={index} className="[overflow-wrap:anywhere]">
                {t.songImport.linkFailure(link, t.songImport.linkFailures[reason])}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const ORIGINS: readonly TextOrigin[] = ['sheet', 'video'];

function PastedSheet({ batch, busy }: SourceProps) {
  const t = useMessages();
  const [text, setText] = useState('');
  const [origin, setOrigin] = useState<TextOrigin>('sheet');
  const [refused, setRefused] = useState(false);

  const add = () => {
    const added = batch.addText(text, origin);
    setRefused(!added);
    if (added) setText('');
  };

  return (
    <div className="panel grid content-start gap-3 p-4">
      <TextAreaField
        label={t.songImport.paste}
        hint={t.songImport.pasteHint}
        rows={6}
        className="font-mono"
        // Sem quebra de linha, os acordes ficam sobre a letra como na fonte.
        wrap="off"
        spellCheck={false}
        value={text}
        onChange={(e) => {
          setText(e.currentTarget.value);
          setRefused(false);
        }}
        error={refused ? t.songImport.emptyPaste : null}
      />
      <SelectField
        label={t.songImport.pasteOrigin}
        value={origin}
        onChange={(e) => setOrigin(e.currentTarget.value === 'video' ? 'video' : 'sheet')}
      >
        {ORIGINS.map((option) => (
          <option key={option} value={option}>
            {t.songImport.pasteOrigins[option]}
          </option>
        ))}
      </SelectField>
      <Button type="button" className="justify-self-start" disabled={busy} onClick={add}>
        {t.songImport.addPaste}
      </Button>
    </div>
  );
}
