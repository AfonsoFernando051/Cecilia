'use client';

import { useEffect, useRef, useState } from 'react';
import type { TunerDescription } from './describe-tuner';

/** No máximo um anúncio a cada 1,5 s, para o leitor de tela não falar sem parar (ADR-033). */
const ANNOUNCEMENT_INTERVAL_MS = 1500;

interface Announcement {
  /** Nota e ação (o afinado é uma delas): o desvio sozinho não gera anúncio. */
  readonly key: string;
  readonly text: string;
}

function announcementOf(description: TunerDescription | null): Announcement | null {
  // A leitura que ficou na tela depois que o som parou não é novidade.
  if (description?.kind !== 'note' || !description.sounding) return null;
  return { key: `${description.note} ${description.action}`, text: description.announcement };
}

const isSilence = (description: TunerDescription | null) =>
  description === null || description.kind === 'waiting';

/**
 * O que o leitor de tela deve anunciar da leitura do afinador: muda só quando muda a nota, a
 * ação ou o afinado, no máximo a cada 1,5 s, e a mudança que chega antes disso espera e sai
 * com a leitura mais nova. No silêncio fica vazio, para a mesma corda ser anunciada de novo.
 * A web põe o texto numa região viva; o app o passa ao leitor de tela do sistema.
 */
export function useTunerAnnouncement(description: TunerDescription | null): string {
  const [text, setText] = useState('');
  const announcedKey = useRef<string | null>(null);
  const held = useRef<Announcement | null>(null);
  const interval = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = useRef((announcement: Announcement) => {
    announcedKey.current = announcement.key;
    setText(announcement.text);
    interval.current = setTimeout(() => {
      interval.current = null;
      const next = held.current;
      held.current = null;
      if (next) announce.current(next);
    }, ANNOUNCEMENT_INTERVAL_MS);
  });

  const silence = isSilence(description);
  const next = announcementOf(description);
  const nextKey = next?.key ?? null;
  const nextText = next?.text ?? '';

  useEffect(() => {
    if (silence) {
      announcedKey.current = null;
      held.current = null;
      setText('');
      return;
    }
    if (nextKey === null) return;
    if (nextKey === announcedKey.current) {
      held.current = null;
      return;
    }
    const announcement = { key: nextKey, text: nextText };
    if (interval.current) held.current = announcement;
    else announce.current(announcement);
  }, [silence, nextKey, nextText]);

  useEffect(
    () => () => {
      if (interval.current) clearTimeout(interval.current);
    },
    [],
  );

  return text;
}
