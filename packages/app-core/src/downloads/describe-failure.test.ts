import { describe, expect, it } from 'vitest';
import { describeDownloadFailure } from './describe-failure';

describe('describeDownloadFailure', () => {
  it.each([
    ['network', 'Sem conexão para baixar.'],
    ['integrity', 'O arquivo chegou incompleto e foi descartado.'],
    ['storage', 'Não foi possível gravar no aparelho (espaço ou permissão).'],
    ['access_revoked', 'Seu acesso a este repertório foi retirado.'],
  ] as const)('explains %s', (reason, message) => {
    expect(describeDownloadFailure(reason)).toBe(message);
  });
});
