import { useFirstSteps, useMessages, useSession } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { firstStepsStore } from '../../providers/first-steps-store';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Heading, Muted } from '../../ui/text';

export function FirstStepsCard() {
  const { user } = useSession();
  return user ? <Guide key={user.id} userId={user.id} /> : null;
}

function Guide({ userId }: { userId: string }) {
  const t = useMessages().firstSteps;
  const router = useRouter();
  const { spacing, colors, radius } = useTheme();
  const guide = useFirstSteps(userId, firstStepsStore);
  const { progress, step } = guide;
  if (!progress) return null;

  if (progress.hidden) {
    return (
      <Button
        label={t.resume}
        variant="ghost"
        onPress={() => guide.update({ ...progress, hidden: false })}
      />
    );
  }

  function openEventForm() {
    guide.selectTarget();
    router.push('/events/new');
  }

  return (
    <View
      style={{
        gap: spacing[3],
        padding: spacing[4],
        backgroundColor: colors.card,
        borderColor: colors.input,
        borderWidth: 1,
        borderRadius: radius.xxl,
      }}
    >
      <Heading>{t.title}</Heading>
      <Muted accessibilityLiveRegion="polite">
        {step === 'setlist' && !guide.canEditSetlist ? t.noEdit : t[step]}
      </Muted>
      {guide.storageError && <Muted accessibilityLiveRegion="polite">{t.storageError}</Muted>}
      {step === 'choose' && (
        <>
          <Button label={t.group} onPress={() => guide.update({ hidden: false, path: 'group' })} />
          <Button
            label={t.personal}
            variant="outline"
            onPress={() => guide.update({ hidden: false, path: 'personal' })}
          />
        </>
      )}
      {step === 'ministry' && (
        <Button label={t.openMinistry} onPress={() => router.push('/join')} />
      )}
      {step === 'event' && <Button label={t.openEvent} onPress={openEventForm} />}
      {step === 'setlist' && guide.eventId && guide.canEditSetlist && (
        <Button
          label={t.openSetlist}
          onPress={() =>
            router.push({ pathname: '/events/[id]', params: { id: guide.eventId ?? '' } })
          }
        />
      )}
      {guide.dataError && <Button label={t.retry} variant="outline" onPress={guide.retry} />}
      {progress.path && (
        <Button
          label={t.change}
          variant="ghost"
          onPress={() => guide.update({ hidden: false, path: null })}
        />
      )}
      <Button
        label={t.dismiss}
        variant="ghost"
        onPress={() => guide.update({ ...progress, hidden: true })}
      />
    </View>
  );
}
