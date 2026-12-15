'use client';

import {
  AUTO_SCROLL_SPEEDS,
  useMessages,
  usePreferences,
  type AutoScrollController,
} from '@missa/app-core';
import {
  AArrowDown,
  AArrowUp,
  AudioLines,
  Maximize,
  Minimize,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { KeyStepper } from '../../components/key-stepper';
import { Button, ButtonLink, buttonVariants } from '../../components/ui/button';
import { tunerPath } from '../tuner/back-path';
import { tunerEnabled } from '../tuner/tuner-enabled';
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
  readonly onShowControls: () => void;
}

export function StageHeader({
  exit,
  summary,
  tunerBackTo,
  focused,
  onShowControls,
}: StageHeaderProps) {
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
          <Button variant="outline" size="sm" onClick={onShowControls}>
            {t.musician.showControls}
          </Button>
        ) : (
          <div className="flex items-center">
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
  readonly rehearsing: boolean;
  readonly onRehearsingChange: (rehearsing: boolean) => void;
  readonly onFocus: () => void;
  /** Rolagem automática da página, ligada só pela pessoa (BR38). */
  readonly autoScroll: AutoScrollController;
  /** Linhas abaixo dos controles: aviso de tom pessoal e navegação. */
  readonly children?: ReactNode;
}

/**
 * Barra de controles da leitura: tom, fonte, acordes, desenhos dos acordes, riffs, rolagem
 * automática, Modo ensaio e foco.
 */
export function StageControls({
  displayKey,
  referenceKey,
  onKeyChange,
  rehearsing,
  onRehearsingChange,
  onFocus,
  autoScroll,
  children,
}: StageControlsProps) {
  const t = useMessages();
  const preferences = usePreferences();
  return (
    <footer className="sticky bottom-0 border-t bg-background px-4 py-3">
      <div className="mx-auto grid max-w-4xl gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <KeyStepper
            label={t.musician.key}
            value={displayKey}
            originalKey={referenceKey}
            onChange={onKeyChange}
          />
          <div className="flex items-center gap-1">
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
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={preferences.showChords}
              onChange={(e) => preferences.setShowChords(e.currentTarget.checked)}
            />
            {t.musician.showChords}
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={preferences.showChordDiagrams}
              onChange={(e) => preferences.setShowChordDiagrams(e.currentTarget.checked)}
            />
            {t.musician.showChordDiagrams}
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={preferences.showRiffs}
              onChange={(e) => preferences.setShowRiffs(e.currentTarget.checked)}
            />
            {t.musician.showRiffs}
          </label>
          {autoScroll.available && <AutoScrollControls autoScroll={autoScroll} />}
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={rehearsing}
              onChange={(e) => onRehearsingChange(e.currentTarget.checked)}
            />
            {t.musician.rehearsalMode}{' '}
          </label>
          <Button variant="ghost" size="sm" onClick={onFocus}>
            {t.musician.focusMode}
          </Button>
        </div>
        {children}
      </div>
    </footer>
  );
}

/** Liga e desliga a rolagem automática e escolhe a velocidade, lembrada como a fonte. */
function AutoScrollControls({ autoScroll }: { readonly autoScroll: AutoScrollController }) {
  const t = useMessages();
  const { autoScrollSpeed, changeAutoScrollSpeed } = usePreferences();
  const Icon = autoScroll.active ? Pause : Play;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant={autoScroll.active ? 'default' : 'outline'}
        size="sm"
        aria-pressed={autoScroll.active}
        onClick={autoScroll.toggle}
      >
        <Icon aria-hidden strokeWidth={1.75} />
        {t.musician.autoScroll}
      </Button>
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
          {t.musician.scrollSpeed(autoScrollSpeed + 1, AUTO_SCROLL_SPEEDS.length)}
        </span>
        <Button
          variant="outline"
          size="icon"
          aria-label={t.musician.fasterScroll}
          disabled={autoScrollSpeed === AUTO_SCROLL_SPEEDS.length - 1}
          onClick={() => changeAutoScrollSpeed(1)}
        >
          <Plus aria-hidden strokeWidth={1.75} />
        </Button>
      </div>
    </div>
  );
}
