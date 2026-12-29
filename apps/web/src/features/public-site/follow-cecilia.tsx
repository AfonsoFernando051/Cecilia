import { officialProfiles } from '@missa/app-core';
import type { Messages } from '@missa/i18n';
import { BrandIcon } from '../../components/brand/brand-icon';
import { ButtonLink } from '../../components/ui/button';

/** Os textos vêm de quem usa, como em RecommendCecilia. */
export function FollowCecilia({ labels: t }: { readonly labels: Messages['follow'] }) {
  return (
    <section aria-label={t.title} className="grid gap-3">
      <h2 className="text-xl">{t.title}</h2>
      <p className="text-muted-foreground">{t.note}</p>
      <div className="flex flex-wrap gap-3">
        {officialProfiles.map(({ brand, name, url }) => (
          <ButtonLink
            key={brand}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            variant="outline"
          >
            <BrandIcon brand={brand} />
            {name}
          </ButtonLink>
        ))}
      </div>
    </section>
  );
}
