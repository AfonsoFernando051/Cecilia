import type { ManualApi } from '../ports';
import { requester, type Send } from './http';
import { file } from './responses';

export function createHttpManualApi(send: Send): ManualApi {
  const ask = requester(send);
  return { pdf: () => ask('/manual/pdf', file, { fileType: 'application/pdf' }) };
}
