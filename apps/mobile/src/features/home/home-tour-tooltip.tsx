import { placeTourPanel, useMessages } from '@missa/app-core';
import { useEffect, useRef } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useCopilot, type TooltipProps } from 'react-native-copilot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Body, Heading, Muted } from '../../ui/text';
import { isHomeTourStep } from './home-tour-steps';

/** Girar ou desdobrar o aparelho muda a posição de tudo: o destaque precisa ser medido de novo. */
function useMeasureAgainOnResize(measure: () => void) {
  const { width, height } = useWindowDimensions();
  const size = `${width}x${height}`;
  const measured = useRef(size);
  useEffect(() => {
    if (measured.current === size) return;
    measured.current = size;
    measure();
  }, [measure, size]);
}

type Step = ReturnType<typeof useCopilot>['currentStep'];

const CHECK_EVERY_MS = 150;
const CHECKS = 10;
/** O Copilot deixa dois pontos de folga em volta do controle; o resto é arredondamento. */
const TOLERANCE = 4;

/**
 * O Copilot rola a tela e mede o controle uma vez, logo depois. No aparelho a medida pode ainda ser
 * a de antes da rolagem: confere-se por um instante se o controle está mesmo no destaque.
 */
function useMeasureAgainWhenMoved(
  step: Step,
  target: TooltipProps['target'] | undefined,
  measureAgain: () => void,
) {
  const latest = useRef({ step, target, measureAgain });
  useEffect(() => {
    latest.current = { step, target, measureAgain };
  });
  const name = step?.name;
  useEffect(() => {
    let checks = 0;
    let watching = true;
    const timer = setInterval(() => {
      checks += 1;
      if (checks >= CHECKS) clearInterval(timer);
      void latest.current.step?.measure().then((control) => {
        const { target: highlight, measureAgain: again } = latest.current;
        if (!watching || !highlight) return;
        const moved =
          Math.abs(highlight.y - control.y) > TOLERANCE ||
          Math.abs(highlight.x - control.x) > TOLERANCE;
        if (moved) again();
      });
    }, CHECK_EVERY_MS);
    return () => {
      watching = false;
      clearInterval(timer);
    };
  }, [name]);
}

/**
 * O cartão do passo. Ocupa a tela inteira do Copilot, sem cor, e põe o cartão onde a regra comum à
 * web diz: o Copilot o encolheria conforme o lugar do destaque, até esconder os botões.
 */
export function HomeTourTooltip({ target }: Partial<TooltipProps>) {
  const t = useMessages().homeTour;
  const { colors, spacing, radius, touchTarget } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const {
    currentStep,
    currentStepNumber,
    totalStepsNumber,
    isFirstStep,
    isLastStep,
    goToPrev,
    goToNext,
    goToNth,
    stop,
  } = useCopilot();
  const measureAgain = () => void goToNth(currentStepNumber);
  useMeasureAgainOnResize(measureAgain);
  useMeasureAgainWhenMoved(currentStep, target, measureAgain);

  const name = currentStep?.name;
  const title = isHomeTourStep(name) ? t.steps[name].title : null;
  const handleStop = () => void stop();
  const place = placeTourPanel({
    screen: { width, height },
    insets,
    target: target ?? null,
    targetEnd: target ? target.y + target.height : 0,
    textScale: fontScale,
  });

  return (
    <View
      pointerEvents="box-none"
      style={{
        flex: 1,
        justifyContent: place.side === 'foot' ? 'flex-end' : 'center',
        paddingTop: insets.top,
        paddingBottom: place.side === 'foot' ? place.bottom : insets.bottom,
      }}
    >
      <View
        testID="home-tour-card"
        accessibilityViewIsModal
        style={{
          marginLeft: place.left,
          width: place.width,
          maxHeight: place.maxHeight,
          gap: spacing[2],
          padding: spacing[4],
          paddingTop: spacing[2],
          borderRadius: radius.xxl,
          backgroundColor: colors.card,
        }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Muted accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
            {t.step(currentStepNumber, totalStepsNumber)}
          </Muted>
          {isLastStep ? (
            <View style={{ minHeight: touchTarget }} />
          ) : (
            <View style={{ marginRight: -spacing[4] }}>
              <Button label={t.skip} variant="ghost" onPress={handleStop} />
            </View>
          )}
        </View>
        {/* Só o texto rola quando falta altura: os botões ficam sempre à vista. */}
        <ScrollView
          key={name}
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={{ gap: spacing[2] }}
        >
          {title && <Heading accessibilityLiveRegion="polite">{title}</Heading>}
          <Body accessibilityLiveRegion="polite">{currentStep?.text}</Body>
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: spacing[2], marginTop: spacing[1] }}>
          {!isFirstStep && (
            <View style={{ flex: 1 }}>
              <Button label={t.back} variant="outline" onPress={() => void goToPrev()} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            {isLastStep ? (
              <Button label={t.finish} onPress={handleStop} />
            ) : (
              <Button label={t.next} onPress={() => void goToNext()} />
            )}
          </View>
        </View>
      </View>
    </View>
  );
}
