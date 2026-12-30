import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { useCopilot } from 'react-native-copilot';
import { homeTourStorage } from '../../providers/home-tour-storage';

/** `accountId` nulo enquanto a sessão carrega: o tour espera. */
export function useHomeTour(
  scroll: RefObject<ScrollViewInstance | null>,
  accountId: string | null,
) {
  const { start, stop, visible, copilotEvents } = useCopilot();
  const [focused, setFocused] = useState(false);
  const [spaceReady, setSpaceReady] = useState(false);
  const [shortcutsReady, setShortcutsReady] = useState(false);
  const [autoStart, setAutoStart] = useState<boolean | null>(null);
  const [requested, setRequested] = useState(false);
  const running = useRef(false);
  const attempted = useRef(false);
  const saved = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    if (!accountId) return;
    let mounted = true;
    void homeTourStorage.hasSeen(accountId).then(
      (seen) => {
        if (!mounted) return;
        saved.current = seen;
        setAutoStart(!seen);
      },
      () => {
        if (mounted) setAutoStart(false);
      },
    );
    return () => {
      mounted = false;
    };
  }, [accountId]);

  useEffect(() => {
    function recordStop() {
      if (!running.current) return;
      running.current = false;
      if (saved.current || !accountId) return;
      saved.current = true;
      void homeTourStorage.markSeen(accountId).catch(() => {
        saved.current = false;
      });
    }
    copilotEvents.on('stop', recordStop);
    return () => copilotEvents.off('stop', recordStop);
  }, [accountId, copilotEvents]);

  useEffect(() => {
    if (focused || !visible) return;
    running.current = false;
    void stop();
  }, [focused, stop, visible]);

  useEffect(() => {
    if (!focused || !spaceReady || !shortcutsReady || autoStart === null || running.current) return;
    if (!requested && (!autoStart || attempted.current)) return;

    scroll.current?.scrollTo({ y: 0, animated: false });
    const frame = requestAnimationFrame(() => {
      running.current = true;
      attempted.current = true;
      setRequested(false);
      void start('space', scroll.current).catch(() => {
        running.current = false;
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [autoStart, focused, spaceReady, requested, scroll, shortcutsReady, start]);

  return {
    running: Boolean(visible),
    layoutSpace: () => setSpaceReady(true),
    layoutShortcuts: () => setShortcutsReady(true),
    replay: () => setRequested(true),
  };
}
