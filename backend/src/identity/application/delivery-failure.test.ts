import { describe, expect, it } from 'vitest';
import { describeDeliveryFailure } from './delivery-failure';

describe('describeDeliveryFailure', () => {
  it('keeps the error code and the server reply code, which say why the mail did not go', () => {
    const error = Object.assign(new Error('Invalid login: 535 5.7.8 for ana@exemplo.invalid'), {
      code: 'EAUTH',
      responseCode: 535,
    });

    expect(describeDeliveryFailure('Password reset delivery failed', error)).toBe(
      'Password reset delivery failed (EAUTH 535)',
    );
  });

  it('never repeats the message, which may hold the address or the link', () => {
    const error = Object.assign(new Error('ana@exemplo.invalid https://x/#token=abc'), {
      code: 'bad code with ana@exemplo.invalid',
    });

    expect(describeDeliveryFailure('Password reset delivery failed', error)).toBe(
      'Password reset delivery failed',
    );
  });

  it('works with anything thrown', () => {
    expect(describeDeliveryFailure('Notice failed', 'oops')).toBe('Notice failed');
    expect(describeDeliveryFailure('Notice failed', { code: 'ETIMEDOUT' })).toBe(
      'Notice failed (ETIMEDOUT)',
    );
  });
});
