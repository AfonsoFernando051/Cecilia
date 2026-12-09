import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it, vi } from 'vitest';
import { protectiveHeaders } from './response-headers';

function run() {
  const headers = new Map<string, string>();
  const response = { setHeader: (name: string, value: string) => headers.set(name, value) };
  const next = vi.fn();
  protectiveHeaders({} as IncomingMessage, response as unknown as ServerResponse, next);
  return { headers, next };
}

describe('protectiveHeaders', () => {
  it('stops browsers from guessing a type for the JSON the API sends', () => {
    expect(run().headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('keeps account data out of shared and browser caches unless a route says otherwise', () => {
    expect(run().headers.get('Cache-Control')).toBe('no-store');
  });

  it('passes the request on', () => {
    expect(run().next).toHaveBeenCalledOnce();
  });
});
