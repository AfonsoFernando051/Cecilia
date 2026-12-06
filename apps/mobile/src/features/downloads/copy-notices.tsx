import { describeCopyNotice, useDownloads } from '@missa/app-core';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { AlertMessage } from '../../ui/states';

export function CopyNotices() {
  const { notices, dismissNotice } = useDownloads();
  const notice = notices[0];
  if (!notice) return null;

  return (
    <SafeAreaView edges={['top', 'left', 'right']}>
      <Panel>
        <AlertMessage>{describeCopyNotice(notice)}</AlertMessage>
        <Button label="Entendi" variant="outline" onPress={() => dismissNotice(notice.eventId)} />
      </Panel>
    </SafeAreaView>
  );
}
