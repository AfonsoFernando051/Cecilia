import { isVocalTrack, isWarmupId } from '@missa/domain';
import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TrackScreen } from '../../../../features/warmup/track-screen';
import { WarmupPlayer } from '../../../../features/warmup/warmup-player';

export const metadata: Metadata = { title: t.warmup.title };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ event?: string }>;
}) {
  const [{ id }, { event }] = await Promise.all([params, searchParams]);
  if (isVocalTrack(id)) return <TrackScreen track={id} />;
  if (!isWarmupId(id)) notFound();
  return <WarmupPlayer id={id} eventId={event} />;
}
