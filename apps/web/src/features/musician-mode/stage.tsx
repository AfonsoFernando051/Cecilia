'use client';

import {
  AUTO_SCROLL_SPEEDS,
  isBass,
  READING_INSTRUMENTS,
  useMessages,
  usePreferences,
  type AutoScrollController,
} from '@missa/app-core';
import {
  AArrowDown,
  AArrowUp,
  Settings,
  SkipForward,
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
import { useId, useState, type ReactNode } from 'react';
import { Button, ButtonLink, buttonVariants } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { tunerPath } from '../tuner/back-path';
import { tunerEnabled } from '../tuner/tuner-enabled';
import { Choices } from '../warmup/choices';
import { useFullscreen } from './use-fullscreen';
import { useStagePanel } from './use-stage-panel';

/** Palco do modo músico: tema próprio, sem mudar o tema do app. */
export function Stage({ children }: { children: ReactNode }) {
  const { stageTheme } = usePreferences();
  return (
    <div
      data-testid="stage"
      data-canvas={stageTheme}
      className={`${stageTheme} stage flex min-h-dvh flex-col bg-background text-foreground`}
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
  /** Escrever o lembrete particular desta música (BR72). */
  readonly note: ReactNode;
  /** Ajustes de leitura, na ponta. */
  readonly settings: ReactNode;
}

export function StageHeader({
  exit,
  summary,
  tunerBackTo,
  focused,
  note,
  settings,
}: StageHeaderProps) {
  const t = useMessages();
  return (
    <header className="sticky top-0 z-20 border-b bg-background px-2 py-1.5 md:px-4">
      <div className="mx-auto flex max-w-4xl items-center gap-1">
        {exit}
        <div className="min-w-0 flex-1">{summary}</div>
        {!focused && (
          <div className="flex items-center">
            {/* Primeiro: aparece quando os lembretes chegam, sem empurrar os outros. */}
            {note}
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
            {settings}
          </div>
        )}
      </div>
    </header>
  );
}

/** O título da música e, no Modo Baixo, para que baixo a cifra está escrita. */
export function StageTitle({
  title,
  capo,
  lyricsOnly = false,
  children,
}: {
  readonly title: string;
  /** O capotraste da leitura: com o controle no painel do tom, quem toca precisa vê-lo aqui. */
  readonly capo: number;
  readonly lyricsOnly?: boolean;
  /** Selos da música. */
  readonly children?: ReactNode;
}) {
  const t = useMessages();
  const { instrument } = usePreferences();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h1 className="stage-title">{title}</h1>
      {children}
      {!lyricsOnly && isBass(instrument) && (
        <span className="ms-auto text-sm text-muted-foreground">
          {t.musician.instruments[instrument]}
        </span>
      )}
      {!lyricsOnly && !isBass(instrument) && capo > 0 && (
        <span className="badge ms-auto">{t.capo.short(capo)}</span>
      )}
    </div>
  );
}

interface StageControlsProps {
  /** O botão "Tom", com o painel dele. */
  readonly keyPanel: ReactNode;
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
    /** Na última música do momento que se toca, o nome do seguinte (BR82). */
    readonly nextMoment: string | null;
  };
}

/**
 * Barra de controles da leitura numa linha: anterior, tom, rolagem e próxima; na tela larga,
 * também fonte, velocidade e foco, que nas outras ficam em "Ajustes de leitura". Com o celular
 * deitado ela vira uma coluna à direita, e a cifra fica com a altura da tela.
 */
export function StageControls({ keyPanel, onFocus, autoScroll, navigation }: StageControlsProps) {
  const t = useMessages();
  const preferences = usePreferences();
  const controls = (
    <div className="flex min-w-0 flex-1 items-center justify-center gap-2 md:gap-3 short:w-full short:flex-none short:flex-col">
      {keyPanel}
      <div className="flex items-center gap-1 max-md:hidden short:hidden">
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
        <div className="stage-scroll">
          <ScrollToggle
            autoScroll={autoScroll}
            className="max-md:w-full short:h-14 short:w-full short:flex-col short:gap-0.5 short:px-0 short:text-sm"
          />
          <div className="max-md:hidden short:hidden">
            <ScrollSpeed />
          </div>
        </div>
      )}
      <Button variant="ghost" className="max-md:hidden short:hidden" onClick={onFocus}>
        <Scan aria-hidden strokeWidth={1.75} />
        {t.musician.focusMode}
      </Button>
    </div>
  );
  const step = 'max-sm:w-11 max-sm:px-0 short:h-14 short:w-full short:px-0';
  const stepLabel = 'max-sm:sr-only short:sr-only';
  return (
    <footer className="stage-controls">
      <div className="mx-auto w-full max-w-6xl short:h-full">
        {/* O botão muda de ícone; esta linha diz, sem precisar tocar, que o momento acabou. */}
        {navigation?.nextMoment && (
          <p className="truncate pb-2 text-end text-sm text-muted-foreground short:hidden">
            {t.musician.upNext(navigation.nextMoment)}
          </p>
        )}
        {navigation ? (
          <nav
            aria-label={navigation.label}
            className="flex items-center gap-2 md:gap-3 short:h-full short:flex-col short:justify-between"
          >
            <Button
              variant="outline"
              disabled={navigation.isFirst}
              className={step}
              onClick={navigation.previous}
            >
              <ChevronLeft aria-hidden strokeWidth={1.75} />
              <span className={stepLabel}>{t.musician.previous}</span>
            </Button>
            {controls}
            {navigation.nextMoment ? (
              <Button
                variant="secondary"
                className={step}
                aria-label={t.musician.nextMomentNamed(navigation.nextMoment)}
                onClick={navigation.next}
              >
                <span className={cn(stepLabel, 'max-lg:sr-only')}>{t.musician.nextMoment}</span>
                <SkipForward aria-hidden strokeWidth={1.75} />
              </Button>
            ) : (
              <Button className={step} disabled={navigation.isLast} onClick={navigation.next}>
                <span className={stepLabel}>{t.musician.next}</span>
                <ChevronRight aria-hidden strokeWidth={1.75} />
              </Button>
            )}
          </nav>
        ) : (
          controls
        )}
      </div>
    </footer>
  );
}

/** Liga e pausa a rolagem automática (BR38). */
function ScrollToggle({
  autoScroll,
  className,
}: {
  readonly autoScroll: AutoScrollController;
  readonly className?: string;
}) {
  const t = useMessages();
  const Icon = autoScroll.active ? Pause : Play;
  return (
    <Button
      variant={autoScroll.active ? 'default' : 'outline'}
      className={cn('max-md:px-3', className)}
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
  const panel = useStagePanel({ open, onOpenChange: setOpen });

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
    <div ref={panel.root} className="relative" onKeyDown={panel.onKeyDown}>
      <Button
        {...panel.trigger}
        variant="ghost"
        size="icon"
        aria-label={t.musician.readingSettings}
      >
        <Settings aria-hidden strokeWidth={1.75} />
      </Button>
      {open && (
        <div
          id={panel.panelId}
          role="group"
          aria-label={t.musician.readingSettings}
          className="stage-drop grid gap-1"
        >
          {/* Em telas estreitas a barra de baixo fica só com o essencial; o resto vem para cá. */}
          <div className="grid gap-2 border-b border-border pb-3 md:hidden short:grid">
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
          <StageLook />
          <Button
            variant="secondary"
            className="mt-1 md:hidden short:inline-flex"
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

/** Claro ou escuro e a tela cheia: mudam pouco, e no cabeçalho tomavam o lugar da música. */
function StageLook() {
  const t = useMessages().musician;
  const { stageTheme, setStageTheme } = usePreferences();
  const fullscreen = useFullscreen();
  const otherTheme = stageTheme === 'dark' ? 'light' : 'dark';
  const ThemeIcon = otherTheme === 'light' ? Sun : Moon;
  const ScreenIcon = fullscreen.active ? Minimize : Maximize;
  return (
    <div className="mt-2 grid gap-2">
      <Button variant="outline" onClick={() => setStageTheme(otherTheme)}>
        <ThemeIcon aria-hidden strokeWidth={1.75} />
        {otherTheme === 'light' ? t.lightTheme : t.darkTheme}
      </Button>
      {fullscreen.supported && (
        <Button variant="outline" onClick={fullscreen.toggle}>
          <ScreenIcon aria-hidden strokeWidth={1.75} />
          {fullscreen.active ? t.exitFullScreen : t.fullScreen}
        </Button>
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
