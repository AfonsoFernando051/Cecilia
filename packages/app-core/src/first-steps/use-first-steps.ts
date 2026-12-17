'use client';

import { queryKeys } from '@missa/api-client';
import { isEventEditable, seriesIdOf } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useMinistryEvents } from '../events/queries';
import { useActiveMinistry } from '../ministries/active-ministry';
import { useFeatures } from '../platform/features';
import { useApi } from '../platform/services';
import {
  guideStep,
  readGuide,
  writeGuide,
  type FirstStepsStore,
  type GuideProgress,
} from './progress';

/** Local preferences only. Ministries, events and saved songs are read from existing queries. */
export function useFirstSteps(userId: string, store: FirstStepsStore) {
  const { active, ministries, select } = useActiveMinistry();
  const api = useApi();
  const features = useFeatures();
  const [progress, setProgress] = useState<GuideProgress>();
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    let mounted = true;
    void store.read(userId).then(
      (value) => {
        if (mounted) setProgress(readGuide(value));
      },
      () => {
        if (!mounted) return;
        setStorageError(true);
        setProgress(readGuide(null));
      },
    );
    return () => {
      mounted = false;
    };
  }, [store, userId]);

  const matchesPath = (item: (typeof ministries)[number]) =>
    item.ministry.kind === progress?.path && item.capabilities.includes('manage_events');
  const target = active && matchesPath(active) ? active : ministries.find(matchesPath);
  const events = useMinistryEvents(progress?.hidden ? undefined : target?.ministry.id);
  const event = events.data
    ?.filter(isEventEditable)
    .sort(
      (first, second) =>
        first.startsAt.localeCompare(second.startsAt) || first.id.localeCompare(second.id),
    )[0];
  const setlistId = event ? seriesIdOf(event) : undefined;
  const setlist = useQuery({
    queryKey: queryKeys.setlist(setlistId ?? ''),
    queryFn: () => api.setlists.get(setlistId ?? ''),
    enabled: features.setlists && !progress?.hidden && setlistId !== undefined,
  });

  const hasSongs = features.setlists
    ? setlist.data &&
      (setlist.data.draft.items.length > 0 || !!setlist.data.published?.items.length)
    : true;

  function update(value: GuideProgress) {
    setProgress(value);
    void store.write(userId, writeGuide(value)).then(
      () => setStorageError(false),
      () => setStorageError(true),
    );
  }

  return {
    progress,
    storageError,
    update,
    step: guideStep(
      progress?.path ?? null,
      !!target,
      events.data ? (event?.id ?? null) : undefined,
      hasSongs,
    ),
    eventId: event?.id,
    canEditSetlist: setlist.data?.canEdit,
    dataError: events.isError || setlist.isError,
    retry: () => {
      if (events.isError) void events.refetch();
      if (setlist.isError) void setlist.refetch();
    },
    selectTarget: () => {
      if (target) select(target.ministry.id);
    },
  };
}
