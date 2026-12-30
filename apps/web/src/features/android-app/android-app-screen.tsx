'use client';

import { useMessages } from '@missa/app-core';
import { Download } from 'lucide-react';
import { useId } from 'react';
import { PageHeader } from '../../components/page-header';
import { ButtonLink } from '../../components/ui/button';
import { androidApp } from '../public-site/android-app';

/** De onde baixar o app Android, para quem já está na web; a loja substitui o APK (BR80). */
export function AndroidAppScreen() {
  const messages = useMessages();
  const t = messages.androidApp;
  const titleId = useId();
  const android = androidApp(
    process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL,
    process.env.NEXT_PUBLIC_ANDROID_APK_URL,
  );

  return (
    <>
      <PageHeader title={messages.navigation.androidApp} description={<p>{t.intro}</p>} />
      <section className="panel grid max-w-xl gap-4 p-4" aria-labelledby={titleId}>
        <h2 id={titleId}>{t.title}</h2>
        {android.from === 'store' && (
          <ButtonLink href={android.url} className="justify-self-start">
            {messages.about.googlePlay}
          </ButtonLink>
        )}
        {android.from === 'apk' && (
          <>
            <p>{t.soonWithApk}</p>
            <ButtonLink href={android.url} className="justify-self-start">
              <Download aria-hidden size={18} />
              {messages.about.androidApk}
            </ButtonLink>
            <p className="text-sm text-muted-foreground">{messages.about.androidApkHint}</p>
          </>
        )}
        {android.from === 'nowhere' && <p>{t.soon}</p>}
      </section>
      <p className="mt-4 max-w-xl text-muted-foreground">{t.otherDevices}</p>
    </>
  );
}
