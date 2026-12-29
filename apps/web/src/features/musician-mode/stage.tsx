'use client';

import {
  AUTO_SCROLL_SPEEDS,
  READING_INSTRUMENTS,
  useMessages,
  usePreferences,
  type AutoScrollController,
} from '@missa/app-core';
import {
  AArrowDown,
  AArrowUp,
  Settings,
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  Scan,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { KeyStepper } from '../../components/key-stepper';
import { Button, ButtonLink, buttonVariants } from '../../components/ui/button';
import { tunerPath } from '../tuner/back-path';
import { tunerEnabled } from '../tuner/tuner-enabled';
import { Choices } from '../warmup/choices';
import { useFullscreen } from './use-fullscreen';

/** Palco do modo músico: tema próprio, sem mudar o tema do app. */
export function Stage({ children }: { children: ReactNode }) {
  const { stageTheme } = usePreferences();
  return (
    <div
      data-testid="stage"
      data-canvas={stageTheme}
      className={`${stageTheme} flex min-h-dvh flex-col bg-background text-foreground`}
    >
      {children}
    </div>
  );
}

/**
 * Sair do modo músico: link do app, documento inteiro quando a saída é uma página estática, ou
 * botão quando o modo músico abriu na própria página (repertório compartilhado, BR40).
 */
export function StageExit({
  href,
  fullPageLoad = false,
  onExit,
}: {
  href?: string;
  fullPageLoad?: boolean;
  onExit?: () => void;
}) {
  const t = useMessages();
  const icon = <X aria-hidden strokeWidth={1.75} />;
  if (onExit || !href) {
    return (
      <Button variant="ghost" size="icon" aria-label={t.musician.exit} onClick={onExit}>
        {icon}
      </Button>
    );
  }
  if (fullPageLoad) {
    return (
      <a
        href={href}
        className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        aria-label={t.musician.exit}
      >
        {icon}
      </a>
    );
  }
  return (
    <ButtonLink href={href} variant="ghost" size="icon" aria-label={t.musician.exit}>
      {icon}
    </ButtonLink>
  );
}

interface StageHeaderProps {
  readonly exit: ReactNode;
  /** Posição e momento litúrgico, quando a leitura está num repertório. */
  readonly summary?: ReactNode;
  /** Para onde o "Voltar" do afinador leva. */
  readonly tunerBackTo: string;
  readonly focused: boolean;
  /** Ajustes de leitura, ao lado do afinador. */
  readonly settings: ReactNode;
}

export function StageHeader({ exit, summary, tunerBackTo, focused, settings }: StageHeaderProps) {
  const t = useMessages();
  const preferences = usePreferences();
  const fullscreen = useFullscreen();
  const otherTheme = preferences.stageTheme === 'dark' ? 'light' : 'dark';
  const ThemeIcon = otherTheme === 'light' ? Sun : Moon;

  return (
    <header className="sticky top-0 z-10 border-b bg-background px-4 py-2">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
        {exit}
        {summary ?? <div />}
        {focused ? (
          <div />
        ) : (
          <div className="flex items-center">
            {settings}
            {/* Documento inteiro: sem rede, o service worker entrega o afinador guardado. */}
            {tunerEnabled() && (
              <a
                href={tunerPath(tunerBackTo)}
                className={buttonVariants({ variant: 'ghost', size: 'icon' })}
                aria-label={t.tuner.open}
              >
                <AudioLines aria-hidden strokeWidth={1.75} />
              </a>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label={otherTheme === 'light' ? t.musician.lightTheme : t.musician.darkTheme}
              onClick={() => preferences.setStageTheme(otherTheme)}
            >
              <ThemeIcon aria-hidden strokeWidth={1.75} />
            </Button>
            {fullscreen.supported && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={fullscreen.active ? t.musician.exitFullScreen : t.musician.fullScreen}
                onClick={fullscreen.toggle}
              >
                {fullscreen.active ? (
                  <Minimize aria-hidden strokeWidth={1.75} />
                ) : (
                  <Maximize aria-hidden strokeWidth={1.75} />
                )}
              </Button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

interface StageControlsProps {
  readonly displayKey: string;
  /** Tom de referência do seletor: o do evento no repertório, o original na música avulsa. */
  readonly referenceKey: string;
  readonly onKeyChange: (key: string) => void;
  readonly onFocus: () => void;
  /** Rolagem automática da página, ligada só pela pessoa (BR38). */
  readonly autoScroll: AutoScrollController;
  /** Anterior e próxima, nas pontas da barra, quando a leitura é de um repertório. */
  readonly navigation?: {
    readonly label: string;
    readonly isFirst: boolean;
    readonly isLast: boolean;
    readonly previous: () => void;
    readonly next: () => void;
  };
  /** Aviso do tom pessoal, acima da barra. */
  readonly notice?: ReactNode;
}

/**
 * Barra de controles da leitura numa linha (design de 16/12/2026): anterior, tom, fonte,
 * rolagem, foco e próxima. Os interruptores ficam em "Ajustes de leitura", no alto; em telas
 * estreitas, também a fonte, a velocidade e o modo foco, e a barra fica como a do app.
 */
export function StageControls({
  displayKey,
  referenceKey,
  onKeyChange,
  onFocus,
  autoScroll,
  navigation,
  notice,
}: StageControlsProps) {
  const t = useMessages();
  const preferences = usePreferences();
  const controls = (
    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2 gap-y-2 md:gap-x-3">
      <KeyStepper
        label={t.musician.key}
        value={displayKey}
        originalKey={referenceKey}
        onChange={onKeyChange}
      />
      <div className="flex items-center gap-1 max-md:hidden">
        <Button
          variant="outline"
          size="icon"
          aria-label={t.musician.smallerFont}
          onClick={() => preferences.changeFontSize(-1)}
        >
          <AArrowDown aria-hidden strokeWidth={1.75} />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label={t.musician.largerFont}
          onClick={() => preferences.changeFontSize(1)}
        >
          <AArrowUp aria-hidden strokeWidth={1.75} />
        </Button>
      </div>
      {autoScroll.available && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <ScrollToggle autoScroll={autoScroll} />
          <div className="max-md:hidden">
            <ScrollSpeed />
          </div>
        </div>
      )}
      <Button variant="ghost" className="max-md:hidden" onClick={onFocus}>
        <Scan aria-hidden strokeWidth={1.75} />
        {t.musician.focusMode}
      </Button>
    </div>
  );
  return (
    <footer className="sticky bottom-0 border-t bg-background px-4 py-3">
      <div className="mx-auto grid max-w-6xl gap-2">
        {notice}
        {navigation ? (
          <nav aria-label={navigation.label} className="flex items-center gap-2 md:gap-3">
            <Button
              variant="outline"
              disabled={navigation.isFirst}
              className="max-sm:w-11 max-sm:px-0"
              onClick={navigation.previous}
            >
              <ChevronLeft aria-hidden strokeWidth={1.75} />
              <span className="max-sm:sr-only">{t.musician.previous}</span>
            </Button>
            {controls}
            <Button
              className="max-sm:w-11 max-sm:px-0"
              disabled={navigation.isLast}
              onClick={navigation.next}
            >
              <span className="max-sm:sr-only">{t.musician.next}</span>
              <ChevronRight aria-hidden strokeWidth={1.75} />
            </Button>
          </nav>
        ) : (
          controls
        )}
      </div>
    </footer>
  );
}

/** Liga e pausa a rolagem automática (BR38). */
function ScrollToggle({ autoScroll }: { readonly autoScroll: AutoScrollController }) {
  const t = useMessages();
  const Icon = autoScroll.active ? Pause : Play;
  return (
    <Button
      variant={autoScroll.active ? 'default' : 'outline'}
      className="max-md:px-3"
      aria-label={autoScroll.active ? t.musician.pauseAutoScroll : t.musician.startAutoScroll}
      onClick={autoScroll.toggle}
    >
      <Icon aria-hidden strokeWidth={1.75} />
      {autoScroll.active ? t.musician.pauseShort : t.musician.scrollShort}
    </Button>
  );
}

/** A velocidade, lembrada como a fonte. */
function ScrollSpeed() {
  const t = useMessages();
  const { autoScrollSpeed, changeAutoScrollSpeed } = usePreferences();
  const total = AUTO_SCROLL_SPEEDS.length;
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="outline"
        size="icon"
        aria-label={t.musician.slowerScroll}
        disabled={autoScrollSpeed === 0}
        onClick={() => changeAutoScrollSpeed(-1)}
      >
        <Minus aria-hidden strokeWidth={1.75} />
      </Button>
      <span className="font-mono text-sm whitespace-nowrap" aria-live="polite">
        <span className="sr-only">{t.musician.scrollSpeedLabel}: </span>
        {t.musician.scrollSpeedValue(autoScrollSpeed + 1, total)}
      </span>
      <Button
        variant="outline"
        size="icon"
        aria-label={t.musician.fasterScroll}
        disabled={autoScrollSpeed === total - 1}
        onClick={() => changeAutoScrollSpeed(1)}
      >
        <Plus aria-hidden strokeWidth={1.75} />
      </Button>
    </div>
  );
}

/** O que a cifra mostra e o Modo ensaio, num painel que abre abaixo do botão. */
export function ReadingSettings({
  lyricsOnly = false,
  rehearsing,
  onRehearsingChange,
  autoScroll,
  onFocus,
}: {
  /** Só a letra na tela: não há acorde nem riff para mostrar ou esconder. */
  readonly lyricsOnly?: boolean;
  readonly rehearsing: boolean;
  readonly onRehearsingChange: (rehearsing: boolean) => void;
  readonly autoScroll: AutoScrollController;
  readonly onFocus: () => void;
}) {
  const t = useMessages();
  const preferences = usePreferences();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    root.current?.querySelector<HTMLInputElement>('input')?.focus();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const hintId = useId();
  const option = (
    label: string,
    checked: boolean,
    onChange: (on: boolean) => void,
    hint?: string,
  ) => (
    <div className="grid">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
        {label}
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={checked}
          aria-describedby={hint ? hintId : undefined}
          onChange={(e) => onChange(e.currentTarget.checked)}
        />
      </label>
      {hint && (
        <p id={hintId} className="-mt-2 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <Button
        ref={button}
        variant="ghost"
        size="icon"
        aria-label={t.musician.readingSettings}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <Settings aria-hidden strokeWidth={1.75} />
      </Button>
      {open && (
        <div
          id={panelId}
          role="group"
          aria-label={t.musician.readingSettings}
          className="absolute top-full right-0 z-30 mt-2 grid max-h-[calc(100dvh-5rem)] w-80 max-md:fixed max-md:inset-x-4 max-md:top-16 max-md:mt-0 max-md:w-auto gap-1 overflow-y-auto rounded-2xl border border-border bg-card p-4 text-foreground shadow-lg"
        >
          {/* Em telas estreitas a barra de baixo fica só com o essencial; o resto vem para cá. */}
          <div className="grid gap-2 border-b border-border pb-3 md:hidden">
            <div className="flex min-h-11 items-center justify-between gap-3">
              <span>{t.musician.fontSize}</span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t.musician.smallerFont}
                  onClick={() => preferences.changeFontSize(-1)}
                >
                  <AArrowDown aria-hidden strokeWidth={1.75} />
                </Button>
                <span className="min-w-12 text-center font-mono text-sm">
                  {t.musician.fontSizeValue(preferences.fontSize)}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t.musician.largerFont}
                  onClick={() => preferences.changeFontSize(1)}
                >
                  <AArrowUp aria-hidden strokeWidth={1.75} />
                </Button>
              </div>
            </div>
            {autoScroll.available && (
              <div className="flex min-h-11 items-center justify-between gap-3">
                <span>{t.musician.scrollSpeedLabel}</span>
                <ScrollSpeed />
              </div>
            )}
          </div>
          {!lyricsOnly && (
            <Choices
              label={t.musician.instrument}
              options={READING_INSTRUMENTS}
              nameOf={(instrument) => t.musician.instruments[instrument]}
              chosen={preferences.instrument}
              onChoose={preferences.setInstrument}
            />
          )}
          <p className="rubric mt-1">{t.musician.showSection}</p>
          {!lyricsOnly && (
            <>
              {option(t.musician.showChords, preferences.showChords, preferences.setShowChords)}
              {option(
                t.musician.showChordDiagrams,
                preferences.showChordDiagrams,
                preferences.setShowChordDiagrams,
              )}
              {option(t.musician.showRiffs, preferences.showRiffs, preferences.setShowRiffs)}
            </>
          )}
          {option(
            t.musician.rehearsalMode,
            rehearsing,
            onRehearsingChange,
            t.musician.rehearsalHint,
          )}
          <Button
            variant="secondary"
            className="mt-2 md:hidden"
            onClick={() => {
              setOpen(false);
              onFocus();
            }}
          >
            <Scan aria-hidden strokeWidth={1.75} />
            {t.musician.enterFocus}
          </Button>
        </div>
      )}
    </div>
  );
}

/** No modo foco só a cifra fica na tela; rolar e voltar aos controles flutuam no canto. */
export function FocusControls({
  autoScroll,
  onShowControls,
}: {
  readonly autoScroll: AutoScrollController;
  readonly onShowControls: () => void;
}) {
  const t = useMessages();
  return (
    <div className="fixed right-4 bottom-4 z-20 flex items-center gap-2 rounded-full border border-border bg-card p-1.5 shadow-lg">
      {autoScroll.available && <ScrollToggle autoScroll={autoScroll} />}
      <Button variant="ghost" onClick={onShowControls}>
        <Scan aria-hidden strokeWidth={1.75} />
        {t.musician.showControls}
      </Button>
    </div>
  );
}
