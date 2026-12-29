'use client';

import { messageWithLink, presentationUrl } from '@missa/app-core';
import { interfaceMessages, type Messages } from '@missa/i18n';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { useHydrated } from '../../components/ui/use-hydrated';

/** Os textos vêm de quem usa: o Perfil segue o idioma do app; a apresentação, o público. */
export function RecommendCecilia({ labels: t }: { readonly labels: Messages['recommend'] }) {
  const [feedback, setFeedback] = useState('');
  const canShare = useHydrated() && typeof navigator.share === 'function';

  async function share() {
    setFeedback('');
    try {
      await navigator.share({
        title: interfaceMessages.common.appName,
        text: t.message,
        url: presentationUrl,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setFeedback(t.shareFailed);
    }
  }

  async function copy(content: string, done: string) {
    try {
      await navigator.clipboard.writeText(content);
      setFeedback(done);
    } catch {
      setFeedback(t.copyFailed);
    }
  }

  return (
    <section aria-label={t.title} className="grid gap-3">
      <h2 className="text-xl">{t.title}</h2>
      <p className="text-muted-foreground">{t.note}</p>
      <p className="select-all break-all">{presentationUrl}</p>
      <div className="flex flex-wrap gap-3">
        {canShare && <Button onClick={() => void share()}>{t.share}</Button>}
        <Button
          variant="outline"
          onClick={() => void copy(messageWithLink(presentationUrl, t.message), t.copiedMessage)}
        >
          {t.copyMessage}
        </Button>
        <Button variant="outline" onClick={() => void copy(presentationUrl, t.copied)}>
          {t.copy}
        </Button>
      </div>
      {feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
