import { interfaceMessages as t } from '@missa/i18n';
import { ArrowRight } from 'lucide-react';
import { guides, type GuidePath } from './guides';

export function GuideLinks({ current }: { current?: GuidePath }) {
  return (
    <nav id="guias" aria-labelledby="guides-title" className="grid gap-5">
      <h2 id="guides-title" className="text-2xl lg:text-3xl">
        {current ? t.guides.related : t.guides.title}
      </h2>
      <div className={current ? 'grid gap-4' : 'grid gap-4 lg:grid-cols-3'}>
        {guides
          .filter((guide) => guide.path !== current)
          .map(({ path, content }) => (
            <a
              key={path}
              href={path}
              className="flex items-center justify-between gap-4 rounded-2xl border bg-card p-5 font-semibold hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              {content.title}
              <ArrowRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
            </a>
          ))}
      </div>
    </nav>
  );
}
