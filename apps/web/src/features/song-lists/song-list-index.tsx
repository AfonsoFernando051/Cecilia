import type { PublicSongFilter, PublicSongLists } from '@missa/api-client';
import { interfaceMessages as t } from '@missa/i18n';
import Link from 'next/link';
import { PageHeader } from '../../components/page-header';
import { pathOf } from './list-address';
import { AccountInvitation, SongListFrame } from './song-list-frame';

interface ListLink {
  readonly name: string;
  readonly filter: PublicSongFilter;
}

/** Todas as listas abertas que têm música (RF50). */
export function SongListIndex({ lists }: { readonly lists: PublicSongLists }) {
  const moments = lists.moments.map((moment) => ({ name: t.moments[moment], filter: { moment } }));
  const seasons = lists.seasons.map((season) => ({ name: t.seasons[season], filter: { season } }));
  return (
    <SongListFrame>
      <PageHeader title={t.songLists.title} description={t.songLists.intro} />
      {moments.length + seasons.length === 0 && <p>{t.songLists.empty}</p>}
      <ListGroup id="by-moment" title={t.songLists.byMoment} links={moments} />
      <ListGroup id="by-season" title={t.songLists.bySeason} links={seasons} />
      <AccountInvitation />
    </SongListFrame>
  );
}

function ListGroup({
  id,
  title,
  links,
}: {
  readonly id: string;
  readonly title: string;
  readonly links: readonly ListLink[];
}) {
  if (links.length === 0) return null;
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <h2 id={id} className="text-2xl">
        {title}
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {links.map(({ name, filter }) => (
          <li key={name}>
            <Link
              href={pathOf(filter)}
              className="panel flex min-h-13 items-center px-4 py-3 font-semibold hover:underline"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
