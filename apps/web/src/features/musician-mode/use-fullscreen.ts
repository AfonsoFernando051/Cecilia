'use client';

import { useEffect, useState } from 'react';

/** Tela cheia pela Fullscreen API; `supported` é falso onde o navegador não oferece. */
export function useFullscreen() {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    setSupported(typeof document.documentElement.requestFullscreen === 'function');
    const sync = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggle = () => {
    const request = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    // O navegador pode recusar sem gesto do usuário; o botão continua disponível.
    void request.catch(() => setActive(Boolean(document.fullscreenElement)));
  };

  return { supported, active, toggle };
}
