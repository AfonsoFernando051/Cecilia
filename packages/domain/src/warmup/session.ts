import type { WarmupStep } from './warmup';

/** Onde a pessoa está numa rotina. Depois do último passo, `index` é o número de passos. */
export interface WarmupSession {
  readonly index: number;
  /** Segundos já feitos do passo atual. */
  readonly elapsed: number;
  readonly running: boolean;
  /** Se a pessoa já tocou em "Começar"; antes disso, o tempo espera. */
  readonly started: boolean;
  /** Segundos em que o tempo correu, somando os passos; o que foi pulado não entra. */
  readonly practiced: number;
}

/** `tick` é um segundo que passou; `toggle` começa, pausa ou continua; `pause` só pausa. */
export type SessionAction = 'tick' | 'toggle' | 'pause' | 'skip';

/** O começo de uma rotina: no primeiro passo, com o tempo parado. */
export const startSession = (): WarmupSession => ({
  index: 0,
  elapsed: 0,
  running: false,
  started: false,
  practiced: 0,
});

function goToNext(session: WarmupSession, steps: readonly WarmupStep[]): WarmupSession {
  const index = session.index + 1;
  return { ...session, index, elapsed: 0, running: session.running && index < steps.length };
}

/** O andamento da rotina: o tempo só corre depois de começar e passa sozinho ao próximo passo. */
export function nextSession(
  session: WarmupSession,
  action: SessionAction,
  steps: readonly WarmupStep[],
): WarmupSession {
  const step = steps[session.index];
  if (!step) return session;
  if (action === 'toggle') return { ...session, running: !session.running, started: true };
  if (action === 'pause') return session.running ? { ...session, running: false } : session;
  if (action === 'skip') return goToNext(session, steps);
  if (!session.running) return session;
  const elapsed = session.elapsed + 1;
  const practicing = { ...session, elapsed, practiced: session.practiced + 1 };
  return elapsed < step.seconds ? practicing : goToNext(practicing, steps);
}
