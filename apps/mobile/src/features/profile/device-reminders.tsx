import { useDeviceReminders, useMessages } from '@missa/app-core';
import { BellOff, BellRing } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { AlertMessage, LoadingState } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';

/**
 * Ativar e desativar os avisos neste aparelho, em "Neste aparelho" (BR45). A permissão do
 * sistema só é pedida pelo toque em "Ativar neste aparelho".
 */
export function DeviceReminders() {
  const t = useMessages();
  const text = t.notifications.device;
  const { colors } = useTheme();
  const { state, pending, activate, deactivate, notice, openSettings } = useDeviceReminders();

  const body = (() => {
    switch (state) {
      case 'loading':
        return <LoadingState />;
      case 'unavailable':
        return <Muted>{text.unavailable}</Muted>;
      case 'unsupported':
        return <Muted>{text.unsupported}</Muted>;
      case 'unknown':
        return <Muted>{t.notifications.loadFailed}</Muted>;
      case 'on':
      case 'off': {
        const on = state === 'on';
        const Icon = on ? BellRing : BellOff;
        return (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon
                size={20}
                strokeWidth={1.75}
                color={on ? colors.success : colors.mutedForeground}
              />
              <Body style={{ flex: 1 }}>{on ? text.on : text.off}</Body>
            </View>
            <Button
              label={pending && !on ? text.activating : on ? text.deactivate : text.activate}
              variant={on ? 'outline' : 'primary'}
              disabled={pending}
              onPress={() => void (on ? deactivate() : activate())}
            />
          </>
        );
      }
    }
  })();

  return (
    <View style={{ gap: 12 }}>
      <Heading>{text.title}</Heading>
      <Panel>
        {body}
        {notice && <AlertMessage>{notice}</AlertMessage>}
        {openSettings && (
          <Button label={text.openSettings} variant="outline" onPress={() => void openSettings()} />
        )}
      </Panel>
    </View>
  );
}
