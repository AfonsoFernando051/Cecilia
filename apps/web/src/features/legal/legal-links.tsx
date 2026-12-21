import type { Messages } from '@missa/i18n';
import Link from 'next/link';

export function LegalLinks({ labels }: { readonly labels: Messages['legal'] }) {
  return (
    <nav aria-label={labels.title} className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {(['privacy', 'terms', 'copyright'] as const).map((key) => (
        <Link key={key} href={`/${key}`} className="inline-flex min-h-11 items-center underline">
          {labels[key].title}
        </Link>
      ))}
    </nav>
  );
}
