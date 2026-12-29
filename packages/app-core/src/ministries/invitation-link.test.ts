import { describe, expect, it } from 'vitest';
import { messageShareLinks } from '../sharing/share-links';
import { invitationCodeFromFragment, invitationLink } from './invitation-link';

describe('invitation links', () => {
  it('keeps the invitation code in the fragment and uses only the configured origin', () => {
    const link = invitationLink('https://cecilia.example/api/v1', 'demo-code_123');
    expect(link).toBe('https://cecilia.example/invite#code=demo-code_123');
    expect(invitationCodeFromFragment(new URL(link ?? '').hash)).toBe('demo-code_123');
  });

  it('rejects malformed codes and unsupported origins', () => {
    expect(invitationCodeFromFragment('#code=with+spaces')).toBeNull();
    expect(invitationCodeFromFragment('#code=one&code=two')).toBeNull();
    expect(invitationCodeFromFragment('')).toBeNull();
    expect(invitationLink('javascript:alert(1)', 'demo-code')).toBeNull();
  });

  it('encodes the full link for WhatsApp and Telegram, including the fragment', () => {
    const link = 'https://cecilia.example/invite#code=abc';
    const share = messageShareLinks(link, 'Convite de teste');
    expect(new URL(share.whatsApp).searchParams.get('text')).toContain(link);
    expect(new URL(share.telegram).searchParams.get('url')).toBe(link);
  });
});
