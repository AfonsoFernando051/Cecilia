import { describe, expect, it } from 'vitest';
import { ENTITLEMENTS, PLAN_IDS, entitlementsOf, type Entitlement } from './entitlements';

/** O que o BR14 e o PRD mandam manter gratuito em qualquer cenário. */
const ESSENTIAL: readonly Entitlement[] = ['core_journey', 'public_catalog', 'liturgy', 'offline'];

/** Liberados para todos por decisão do usuário (DECISIONS.md, 15 e 16/12/2026). */
const RELEASED_BY_DECISION: readonly Entitlement[] = ['export', 'auto_scroll'];

describe('entitlementsOf (BR47)', () => {
  it('names each entitlement once', () => {
    expect(new Set(ENTITLEMENTS).size).toBe(ENTITLEMENTS.length);
  });

  // "Organização em escala" e "personalização", do PRD, entram quando houver recurso definido.
  it('lists the essential entitlements and the ones released by decision, no others', () => {
    expect(ENTITLEMENTS).toEqual([...ESSENTIAL, ...RELEASED_BY_DECISION]);
  });

  it('gives the free plan every entitlement while there is no commercial decision', () => {
    expect(entitlementsOf('free')).toEqual({ planId: 'free', entitlements: ENTITLEMENTS });
  });

  it('keeps the essential journey and offline access in the free plan (BR14)', () => {
    expect(entitlementsOf('free').entitlements).toEqual(expect.arrayContaining([...ESSENTIAL]));
  });

  it('keeps export and auto-scroll in the free plan, as decided', () => {
    expect(entitlementsOf('free').entitlements).toEqual(
      expect.arrayContaining([...RELEASED_BY_DECISION]),
    );
  });

  it.each(PLAN_IDS)('never gives the %s plan less than the free one', (planId) => {
    expect(entitlementsOf(planId).entitlements).toEqual(
      expect.arrayContaining([...entitlementsOf('free').entitlements]),
    );
  });
});
