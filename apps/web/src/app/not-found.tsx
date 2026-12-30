import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { PageHeader } from '../components/page-header';
import { ButtonLink } from '../components/ui/button';

export const metadata: Metadata = { title: t.navigation.notFound };

/** Um endereço que não existe, ou que o app deixou de ter: diz isso e leva de volta. */
export default function NotFound() {
  return (
    <main id="content" className="frame py-12">
      <PageHeader
        eyebrow={t.common.appName}
        title={t.navigation.notFound}
        description={t.navigation.notFoundHint}
      />
      <ButtonLink href="/">{t.navigation.goHome}</ButtonLink>
    </main>
  );
}
