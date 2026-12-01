'use client';

import { createContext, use, type ReactNode } from 'react';

export type Clock = () => Date;

const systemClock: Clock = () => new Date();
const ClockContext = createContext<Clock>(systemClock);

/** Relógio injetável, para telas e testes não dependerem da hora real. */
export function ClockProvider({ clock, children }: { clock?: Clock; children: ReactNode }) {
  return <ClockContext value={clock ?? systemClock}>{children}</ClockContext>;
}

export const useClock = (): Clock => use(ClockContext);
