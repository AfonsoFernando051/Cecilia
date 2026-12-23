'use client';

import { useApiMode, useMessages } from '@missa/app-core';
import { defaultPaletteName } from '@missa/design-tokens';
import { CalendarDays, CloudDownload, Music } from 'lucide-react';
import type { ReactNode } from 'react';
import { LogoMark } from '../../components/brand/logo-mark';
import { MockBadge } from '../../components/mock-badge';

const HIGHLIGHT_ICONS = { setlists: CalendarDays, keys: Music, offline: CloudDownload } as const;

/** Alturas dos tubos do órgão que decoram o painel da marca no computador, em px. */
const ORGAN_PIPES = [70, 110, 150, 176, 140, 100, 70] as const;

/**
 * Moldura das telas de acesso. O painel da marca traz o ícone completo do aplicativo (Santa
 * Cecília ao órgão) no marinho e dourado do ícone, em qualquer paleta: é a identidade do
 * produto, não um destaque escolhido. No celular ele fica acima do formulário, compacto; no
 * computador, ao lado, com o que o app faz. O formulário também fica na paleta Cecília, mesmo
 * que outra tenha sido escolhida neste navegador.
 */
export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  return (
    // A paleta escolhida vale depois de entrar; o acesso fica na identidade do produto.
    <main
      id="content"
      data-palette={defaultPaletteName}
      className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-2"
    >
      <section className="brand-panel relative flex flex-col items-center gap-4 overflow-hidden px-6 pt-10 pb-8 text-center lg:items-start lg:justify-center lg:gap-7 lg:px-16 lg:text-start">
        <div aria-hidden="true" className="organ hidden lg:flex">
          {ORGAN_PIPES.map((height, index) => (
            <span key={index} style={{ height }} />
          ))}
        </div>
        <img
          src="/brand/cecilia-medalhao.webp"
          alt={t.auth.iconDescription}
          width={192}
          height={192}
          className="medallion relative size-28 lg:size-48"
        />
        <div className="relative grid gap-2">
          <p className="text-4xl font-extrabold tracking-tight text-[var(--brand-gold-soft)] lg:text-6xl">
            {t.common.appName}
          </p>
          <p className="text-sm text-[var(--brand-muted)] lg:max-w-sm lg:text-lg">
            {t.common.appTagline}
          </p>
        </div>
        <ul aria-label={t.auth.highlightsLabel} className="relative hidden max-w-md gap-4 lg:grid">
          {(Object.keys(HIGHLIGHT_ICONS) as Array<keyof typeof HIGHLIGHT_ICONS>).map((topic) => {
            const Icon = HIGHLIGHT_ICONS[topic];
            const highlight = t.auth.highlights[topic];
            return (
              <li key={highlight.title} className="flex items-start gap-3">
                <Icon
                  aria-hidden="true"
                  size={20}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[var(--brand-gold)]"
                />
                <span>
                  <b className="block text-[0.9375rem]">{highlight.title}</b>
                  <span className="text-sm text-[var(--brand-muted)]">{highlight.text}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <div className="grid place-items-center px-4 py-10 lg:px-6">
        <div className="grid w-full max-w-md gap-6">
          <p className="hidden items-center gap-3 text-sm font-semibold text-muted-foreground lg:flex">
            <LogoMark size={28} />
            {t.common.appName}
          </p>
          <div className="grid gap-2">
            <h1 className="text-3xl">{title}</h1>
            {demo && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <MockBadge label={t.common.demo} />
                {t.auth.simulatedInBrowser}
              </p>
            )}
          </div>
          <div aria-hidden className="staff" />
          {children}
        </div>
      </div>
    </main>
  );
}
