import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { useCopilot } from 'react-native-copilot';
import { homeTourStorage } from '../../providers/home-tour-storage';

export function useHomeTour(scroll: RefObject<ScrollViewInstance | null>) {
  const { start, stop, visible, copilotEvents } = useCopilot();
  const [focused, setFocused] = useState(false);
  const [ministryReady, setMinistryReady] = useState(false);
  const [searchReady, setSearchReady] = useState(false);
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
    let mounted = true;
    void homeTourStorage.hasSeen().then(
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
  }, []);

  useEffect(() => {
    function recordStop() {
      if (!running.current) return;
      running.current = false;
      if (saved.current) return;
      saved.current = true;
      void homeTourStorage.markSeen().catch(() => {
        saved.current = false;
      });
    }
    copilotEvents.on('stop', recordStop);
    return () => copilotEvents.off('stop', recordStop);
  }, [copilotEvents]);

  useEffect(() => {
    if (focused || !visible) return;
    running.current = false;
    void stop();
  }, [focused, stop, visible]);

  useEffect(() => {
    if (!focused || !ministryReady || !searchReady || autoStart === null || running.current) return;
    if (!requested && (!autoStart || attempted.current)) return;

    scroll.current?.scrollTo({ y: 0, animated: false });
    const frame = requestAnimationFrame(() => {
      running.current = true;
      attempted.current = true;
      setRequested(false);
      void start('ministry', scroll.current).catch(() => {
        running.current = false;
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [autoStart, focused, ministryReady, requested, scroll, searchReady, start]);

  return {
    layoutMinistry: () => setMinistryReady(true),
    layoutSearch: () => setSearchReady(true),
    replay: () => setRequested(true),
  };
}
