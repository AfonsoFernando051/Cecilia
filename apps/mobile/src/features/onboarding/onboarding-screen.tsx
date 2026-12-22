import { useMessages } from '@missa/app-core';
import {
  ONBOARDING_CHOICES,
  ONBOARDING_STEPS,
  type OnboardingChoice,
  type OnboardingStep,
} from '@missa/domain';
import {
  AudioLines,
  CalendarDays,
  ListMusic,
  Mic,
  MonitorPlay,
  Music,
  Search,
} from 'lucide-react-native';
import { useEffect, useRef, useState, type Ref, type RefObject } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
  type TextInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import appIcon from '../../../assets/icon.png';
import { fonts } from '../../theme/theme';

type FeatureStep = Exclude<OnboardingStep, 'welcome' | 'start'>;
const STEP_ICONS = {
  setlists: CalendarDays,
  library: Search,
  playlists: ListMusic,
  chords: Music,
  stage: MonitorPlay,
  warmup: Mic,
  instrument: AudioLines,
} as const;

/** Marinho e dourado do ícone, em qualquer tema: é a identidade do produto, como no acesso. */
const BRAND = {
  navy: '#13213E',
  gold: '#E9B748',
  goldSoft: '#F3D48A',
  text: '#F4EFE3',
  muted: '#AEB8CC',
  line: 'rgba(244, 239, 227, 0.2)',
  goldTint: 'rgba(233, 183, 72, 0.14)',
} as const;

/**
 * Apresentação do Cecília a quem abre o app pela primeira vez (BR52): a ideia, as principais
 * funcionalidades e como começar.
 */
export function OnboardingScreen({
  onSignIn,
  onFinish,
}: {
  onSignIn: () => void;
  onFinish: (choice: OnboardingChoice) => void;
}) {
  const messages = useMessages();
  const t = messages.onboarding;
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<OnboardingChoice>('invite');
  const heading = useRef<TextInstance>(null);
  const moved = useRef(false);
  const step = ONBOARDING_STEPS[index] ?? 'welcome';
  const last = ONBOARDING_STEPS.length - 1;

  // Ao mudar de passo, o leitor de tela vai ao título novo.
  useEffect(() => {
    if (!moved.current || !heading.current) return;
    const node = findNodeHandle(heading.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, [index]);
  const goTo = (next: number) => {
    moved.current = true;
    setIndex(Math.max(0, Math.min(last, next)));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: BRAND.navy }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          width: '100%',
          maxWidth: 560,
          alignSelf: 'center',
          gap: 24,
          padding: 24,
          justifyContent: 'center',
        }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Text style={{ color: BRAND.muted, fontFamily: fonts.regular, fontSize: 14 }}>
            {t.progress(index + 1, ONBOARDING_STEPS.length)}
          </Text>
          {index > 0 && index < last && (
            <BrandButton label={t.skip} variant="ghost" onPress={() => goTo(last)} />
          )}
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', gap: 6 }}
        >
          {ONBOARDING_STEPS.map((item, position) => (
            <View
              key={item}
              style={{
                width: position === index ? 24 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: position === index ? BRAND.gold : 'rgba(244, 239, 227, 0.25)',
              }}
            />
          ))}
        </View>
        {step === 'welcome' ? (
          <View style={{ gap: 16, alignItems: 'center' }}>
            <Image
              source={appIcon}
              accessible
              accessibilityLabel={messages.auth.iconDescription}
              style={{
                width: 128,
                height: 128,
                borderRadius: 64,
                borderWidth: 1,
                borderColor: BRAND.gold,
              }}
            />
            <Heading ref={heading} centered>
              {t.welcome.title}
            </Heading>
            <Muted centered>{t.welcome.text}</Muted>
          </View>
        ) : step === 'start' ? (
          <StartStep heading={heading} choice={choice} onChoose={setChoice} />
        ) : (
          <FeatureStepView step={step} heading={heading} />
        )}
        <View style={{ gap: 8 }}>
          {step === 'welcome' ? (
            <>
              <BrandButton label={t.welcome.start} onPress={() => goTo(1)} />
              <BrandButton label={t.welcome.haveAccount} variant="ghost" onPress={onSignIn} />
            </>
          ) : (
            <>
              <BrandButton
                label={step === 'start' ? t.start.choices[choice].action : t.next}
                onPress={() => (step === 'start' ? onFinish(choice) : goTo(index + 1))}
              />
              <BrandButton label={t.back} variant="outline" onPress={() => goTo(index - 1)} />
              {step === 'start' && (
                <BrandButton label={t.welcome.haveAccount} variant="ghost" onPress={onSignIn} />
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function FeatureStepView({
  step,
  heading,
}: {
  step: FeatureStep;
  heading: RefObject<TextInstance | null>;
}) {
  const content = useMessages().onboarding.steps[step];
  const Icon = STEP_ICONS[step];
  return (
    <View style={{ gap: 14 }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: BRAND.goldTint,
        }}
      >
        <Icon size={28} color={BRAND.gold} strokeWidth={1.75} />
      </View>
      <Eyebrow>{content.eyebrow}</Eyebrow>
      <Heading ref={heading}>{content.title}</Heading>
      <Muted>{content.text}</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {Object.values(content.features).map((feature) => (
          <Text
            key={feature}
            style={{
              color: BRAND.text,
              fontFamily: fonts.regular,
              fontSize: 14,
              borderWidth: 1,
              borderColor: 'rgba(233, 183, 72, 0.35)',
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 4,
            }}
          >
            {feature}
          </Text>
        ))}
      </View>
    </View>
  );
}

function StartStep({
  heading,
  choice,
  onChoose,
}: {
  heading: RefObject<TextInstance | null>;
  choice: OnboardingChoice;
  onChoose: (choice: OnboardingChoice) => void;
}) {
  const t = useMessages().onboarding.start;
  return (
    <View style={{ gap: 14 }}>
      <Eyebrow>{t.eyebrow}</Eyebrow>
      <Heading ref={heading}>{t.title}</Heading>
      <View accessibilityRole="radiogroup" accessibilityLabel={t.label} style={{ gap: 8 }}>
        {ONBOARDING_CHOICES.map((option) => {
          const checked = choice === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={`${t.choices[option].title}. ${t.choices[option].text}`}
              accessibilityState={{ checked }}
              onPress={() => onChoose(option)}
              style={{
                minHeight: 44,
                gap: 2,
                borderWidth: 1,
                borderRadius: 14,
                paddingHorizontal: 16,
                paddingVertical: 14,
                borderColor: checked ? BRAND.gold : BRAND.line,
                backgroundColor: checked ? 'rgba(233, 183, 72, 0.1)' : 'transparent',
              }}
            >
              <Text style={{ color: BRAND.text, fontFamily: fonts.bold, fontSize: 16 }}>
                {t.choices[option].title}
              </Text>
              <Muted>{t.choices[option].text}</Muted>
            </Pressable>
          );
        })}
      </View>
      <Muted>{t.text}</Muted>
    </View>
  );
}

function Heading({
  ref,
  centered = false,
  children,
}: {
  ref: Ref<TextInstance>;
  centered?: boolean;
  children: string;
}) {
  return (
    <Text
      ref={ref}
      accessibilityRole="header"
      style={{
        color: BRAND.text,
        fontFamily: fonts.bold,
        fontSize: 28,
        lineHeight: 34,
        textAlign: centered ? 'center' : 'left',
      }}
    >
      {children}
    </Text>
  );
}

function Muted({ centered = false, children }: { centered?: boolean; children: string }) {
  return (
    <Text
      style={{
        color: BRAND.muted,
        fontFamily: fonts.regular,
        fontSize: 15,
        lineHeight: 22,
        textAlign: centered ? 'center' : 'left',
      }}
    >
      {children}
    </Text>
  );
}

function Eyebrow({ children }: { children: string }) {
  return (
    <Text
      style={{
        color: BRAND.gold,
        fontFamily: fonts.bold,
        fontSize: 13,
        letterSpacing: 0.8,
        textTransform: 'uppercase',
      }}
    >
      {children}
    </Text>
  );
}

function BrandButton({
  label,
  onPress,
  variant = 'primary',
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'ghost';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 12,
        paddingHorizontal: 16,
        borderWidth: variant === 'outline' ? 1 : 0,
        borderColor: 'rgba(244, 239, 227, 0.35)',
        backgroundColor:
          variant === 'primary'
            ? pressed
              ? BRAND.goldSoft
              : BRAND.gold
            : pressed
              ? 'rgba(244, 239, 227, 0.1)'
              : 'transparent',
      })}
    >
      <Text
        style={{
          color: variant === 'primary' ? BRAND.navy : BRAND.text,
          fontFamily: fonts.bold,
          fontSize: 16,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
