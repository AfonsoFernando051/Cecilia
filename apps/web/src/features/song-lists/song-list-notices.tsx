import { interfaceMessages as t } from '@missa/i18n';
import { PageHeader } from '../../components/page-header';
import { Button, ButtonLink } from '../../components/ui/button';
import { LISTS_PATH } from './list-address';
import { SongListFrame } from './song-list-frame';

/** O endereço não é de uma lista, ou a página pedida passou da última. */
export function SongListMissing() {
  return (
    <SongListFrame>
      <div>
        <PageHeader title={t.songLists.missingTitle} description={t.songLists.missing} />
        <ButtonLink href={LISTS_PATH}>{t.songLists.allLists}</ButtonLink>
      </div>
    </SongListFrame>
  );
}

export function SongListFailure({ onRetry }: { readonly onRetry: () => void }) {
  return (
    <SongListFrame>
      <div>
        <PageHeader title={t.songLists.failedTitle} description={t.songLists.failed} />
        <Button onClick={onRetry}>{t.songLists.retry}</Button>
      </div>
    </SongListFrame>
  );
}
