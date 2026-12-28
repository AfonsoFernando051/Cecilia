import { useMessages } from '@missa/app-core';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useCopilot } from 'react-native-copilot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Body, Heading, Muted } from '../../ui/text';
import { isHomeTourStep } from './home-tour-steps';

export function HomeTourTooltip() {
  const t = useMessages().homeTour;
  const { spacing } = useTheme();
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const maxHeight = Math.max(spacing[12], (height - top - bottom) / 2 - spacing[6]);
  const {
    currentStep,
    currentStepNumber,
    totalStepsNumber,
    isFirstStep,
    isLastStep,
    goToPrev,
    goToNext,
    stop,
  } = useCopilot();

  const name = currentStep?.name;
  const title = isHomeTourStep(name) ? t.steps[name].title : null;
  const handleStop = () => void stop();

  return (
    <View accessibilityViewIsModal>
      <ScrollView style={{ maxHeight }} contentContainerStyle={{ gap: spacing[2] }}>
        <Muted accessibilityLiveRegion="polite">
          {t.step(currentStepNumber, totalStepsNumber)}
        </Muted>
        {title && <Heading accessibilityLiveRegion="polite">{title}</Heading>}
        <Body accessibilityLiveRegion="polite">{currentStep?.text}</Body>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] }}>
          <Button label={t.skip} variant="ghost" onPress={handleStop} />
          {!isFirstStep && (
            <Button label={t.back} variant="outline" onPress={() => void goToPrev()} />
          )}
          {isLastStep ? (
            <Button label={t.finish} onPress={handleStop} />
          ) : (
            <Button label={t.next} onPress={() => void goToNext()} />
          )}
        </View>
      </ScrollView>
    </View>
  );
}
