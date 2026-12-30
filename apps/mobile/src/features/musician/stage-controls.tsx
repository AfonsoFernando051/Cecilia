import {
  AUTO_SCROLL_SPEEDS,
  READING_INSTRUMENTS,
  useMessages,
  usePreferences,
  type AutoScrollController,
} from '@missa/app-core';
import { musicianFontSizes } from '@missa/design-tokens';
import {
  AArrowDown,
  AArrowUp,
  Settings,
  SkipForward,
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  Scan,
  Sun,
  X,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { SwitchRow } from '../../ui/switch-row';
import { Body, Muted, Rubric, Strong } from '../../ui/text';
import { Choices } from '../vocal/choices';

/** Liga e pausa a rolagem automática com um toque (BR38). */
export function ScrollButton({ autoScroll }: { readonly autoScroll: AutoScrollController }) {
  const t = useMessages();
  if (!autoScroll.available) return null;
  const { active } = autoScroll;
  return (
    <Button
      label={active ? t.musician.pauseShort : t.musician.scrollShort}
      accessibilityLabel={active ? t.musician.pauseAutoScroll : t.musician.startAutoScroll}
      icon={active ? Pause : Play}
      variant={active ? 'primary' : 'outline'}
      onPress={autoScroll.toggle}
    />
  );
}

/** Sair, a posição no repertório (quando há), o afinador e os ajustes de leitura. */
export function StageTopBar(props: {
  readonly onExit: () => void;
  /** Ausente quando o afinador não está ao alcance de quem lê. */
  readonly onOpenTuner?: (() => void) | undefined;
  readonly onOpenSettings: () => void;
  readonly children?: ReactNode;
}) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[1],
        paddingHorizontal: spacing[2],
        paddingVertical: spacing[1],
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}
    >
      <Button label={t.musician.exit} variant="ghost" icon={X} iconOnly onPress={props.onExit} />
      <View style={{ flex: 1, alignItems: 'center' }}>{props.children}</View>
      {props.onOpenTuner && (
        <Button
          label={t.tuner.open}
          variant="ghost"
          icon={AudioLines}
          iconOnly
          onPress={props.onOpenTuner}
        />
      )}
      <Button
        label={t.musician.readingSettings}
        variant="ghost"
        icon={Settings}
        iconOnly
        onPress={props.onOpenSettings}
      />
    </View>
  );
}

/** Posição no repertório e momento litúrgico, sempre visíveis (design). */
export function StagePosition(props: {
  readonly position: string;
  readonly moment: string | null;
}) {
  return (
    <View style={{ alignItems: 'center' }} accessibilityLiveRegion="polite">
      <Strong style={{ fontFamily: fonts.monoBold }}>{props.position}</Strong>
      {props.moment && <Rubric>{props.moment}</Rubric>}
    </View>
  );
}

/**
 * Uma linha só embaixo: anterior, tom, rolar e próxima. O resto fica nos ajustes, para a
 * cifra ter a tela (design de 16/12/2026).
 */
export function StageBottomBar(props: {
  readonly keyStepper: ReactNode;
  readonly autoScroll: AutoScrollController;
  readonly navigation?: {
    readonly isFirst: boolean;
    readonly isLast: boolean;
    readonly previous: () => void;
    readonly next: () => void;
  };
  /** Na última música do momento que se toca, o nome do seguinte (BR82). */
  readonly nextMoment?: string | null;
  /** Aviso do tom pessoal, acima da linha. */
  readonly notice?: ReactNode;
}) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  const { navigation, nextMoment } = props;
  return (
    <View
      style={{
        gap: spacing[2],
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}
    >
      {props.notice}
      {/* O botão muda de ícone; esta linha diz, sem precisar tocar, que o momento acabou. */}
      {nextMoment && (
        <Muted numberOfLines={1} style={{ textAlign: 'right' }}>
          {t.musician.upNext(nextMoment)}
        </Muted>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        {navigation && (
          <Button
            label={t.musician.previous}
            variant="outline"
            icon={ChevronLeft}
            iconOnly
            disabled={navigation.isFirst}
            onPress={navigation.previous}
          />
        )}
        <View style={{ flex: 1, alignItems: 'center' }}>{props.keyStepper}</View>
        <ScrollButton autoScroll={props.autoScroll} />
        {navigation && (
          <Button
            label={nextMoment ? t.musician.nextMomentNamed(nextMoment) : t.musician.next}
            icon={nextMoment ? SkipForward : ChevronRight}
            variant={nextMoment ? 'outline' : 'primary'}
            iconOnly
            disabled={navigation.isLast}
            onPress={navigation.next}
          />
        )}
      </View>
    </View>
  );
}

/** No modo foco só a cifra fica na tela; rolar e voltar aos controles flutuam no canto. */
export function FocusControls(props: {
  readonly autoScroll: AutoScrollController;
  readonly onShowControls: () => void;
}) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        position: 'absolute',
        right: spacing[4],
        bottom: spacing[4] + insets.bottom,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
        padding: spacing[1],
        borderRadius: 999,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.card,
      }}
    >
      <ScrollButton autoScroll={props.autoScroll} />
      <Button
        label={t.musician.showControls}
        variant="ghost"
        icon={Scan}
        iconOnly
        onPress={props.onShowControls}
      />
    </View>
  );
}

function StepperRow(props: {
  readonly label: string;
  readonly value: string;
  readonly valueLabel?: string;
  readonly less: {
    readonly label: string;
    readonly icon: typeof Minus;
    readonly disabled: boolean;
  };
  readonly more: {
    readonly label: string;
    readonly icon: typeof Minus;
    readonly disabled: boolean;
  };
  readonly onStep: (step: -1 | 1) => void;
}) {
  const { spacing, touchTarget } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing[3],
        minHeight: touchTarget,
      }}
    >
      <Body style={{ flex: 1 }}>{props.label}</Body>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <Button
          label={props.less.label}
          variant="outline"
          icon={props.less.icon}
          iconOnly
          disabled={props.less.disabled}
          onPress={() => props.onStep(-1)}
        />
        <Strong
          accessibilityLabel={props.valueLabel}
          accessibilityLiveRegion="polite"
          style={{ minWidth: 56, textAlign: 'center', fontFamily: fonts.monoBold }}
        >
          {props.value}
        </Strong>
        <Button
          label={props.more.label}
          variant="outline"
          icon={props.more.icon}
          iconOnly
          disabled={props.more.disabled}
          onPress={() => props.onStep(1)}
        />
      </View>
    </View>
  );
}

/** Tudo o que ajusta a leitura e não precisa ficar à mão enquanto se toca. */
export function ReadingSettings(props: {
  readonly onClose: () => void;
  readonly autoScroll: AutoScrollController;
  /** Só a letra na tela: não há acorde nem riff para mostrar ou esconder. */
  readonly lyricsOnly?: boolean;
  readonly rehearsing: boolean;
  readonly onRehearsingChange: (rehearsing: boolean) => void;
  readonly onFocus: () => void;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  const preferences = usePreferences();
  const { fontSize, autoScrollSpeed } = preferences;
  const total = AUTO_SCROLL_SPEEDS.length;
  return (
    <BottomSheet
      title={t.musician.readingSettings}
      onClose={props.onClose}
      testID="reading-settings"
    >
      <View style={{ gap: spacing[2] }}>
        <StepperRow
          label={t.musician.fontSize}
          value={t.musician.fontSizeValue(fontSize)}
          less={{
            label: t.musician.smallerFont,
            icon: AArrowDown,
            disabled: fontSize <= Math.min(...musicianFontSizes),
          }}
          more={{
            label: t.musician.largerFont,
            icon: AArrowUp,
            disabled: fontSize >= Math.max(...musicianFontSizes),
          }}
          onStep={preferences.changeFontSize}
        />
        {props.autoScroll.available && (
          <StepperRow
            label={t.musician.scrollSpeedLabel}
            value={t.musician.scrollSpeedValue(autoScrollSpeed + 1, total)}
            valueLabel={t.musician.scrollSpeed(autoScrollSpeed + 1, total)}
            less={{ label: t.musician.slowerScroll, icon: Minus, disabled: autoScrollSpeed === 0 }}
            more={{
              label: t.musician.fasterScroll,
              icon: Plus,
              disabled: autoScrollSpeed === total - 1,
            }}
            onStep={preferences.changeAutoScrollSpeed}
          />
        )}
        {!props.lyricsOnly && (
          <Choices
            label={t.musician.instrument}
            options={READING_INSTRUMENTS}
            nameOf={(instrument) => t.musician.instruments[instrument]}
            chosen={preferences.instrument}
            onChoose={preferences.setInstrument}
          />
        )}
        <Rubric style={{ marginTop: spacing[2] }}>{t.musician.showSection}</Rubric>
        {!props.lyricsOnly && (
          <>
            <SwitchRow
              label={t.musician.showChords}
              value={preferences.showChords}
              onChange={preferences.setShowChords}
            />
            <SwitchRow
              label={t.musician.showChordDiagrams}
              value={preferences.showChordDiagrams}
              onChange={preferences.setShowChordDiagrams}
            />
            <SwitchRow
              label={t.musician.showRiffs}
              value={preferences.showRiffs}
              onChange={preferences.setShowRiffs}
            />
          </>
        )}
        <SwitchRow
          label={`${t.musician.rehearsalMode}. ${t.musician.rehearsalHint}`}
          accessibilityLabel={t.musician.rehearsalMode}
          value={props.rehearsing}
          onChange={props.onRehearsingChange}
        />
        <View style={{ gap: spacing[2], marginTop: spacing[2] }}>
          <Body>{t.musician.stageTheme}</Body>
          <View style={{ flexDirection: 'row', gap: spacing[2] }}>
            <Button
              label={t.musician.themeLight}
              accessibilityLabel={t.musician.lightTheme}
              variant="outline"
              icon={Sun}
              grow
              selected={preferences.stageTheme === 'light'}
              onPress={() => preferences.setStageTheme('light')}
            />
            <Button
              label={t.musician.themeDark}
              accessibilityLabel={t.musician.darkTheme}
              variant="outline"
              icon={Moon}
              grow
              selected={preferences.stageTheme === 'dark'}
              onPress={() => preferences.setStageTheme('dark')}
            />
          </View>
        </View>
        <View style={{ marginTop: spacing[2] }}>
          <Button
            label={t.musician.enterFocus}
            variant="outline"
            icon={Scan}
            onPress={() => {
              props.onClose();
              props.onFocus();
            }}
          />
        </View>
      </View>
    </BottomSheet>
  );
}
