import { describe, expect, it } from 'vitest';
import { eventInvitationCodeFromFragment, eventInvitationLink } from './event-invitation-link';

const CODE = 'Abc123_-Abc123_-Abc123_-Abc123_-';

describe('links that invite to an event (BR62)', () => {
  it('keeps the code in the fragment and reads it back', () => {
    const link = eventInvitationLink('https://cecilia.example/events', CODE);
    expect(link).toBe(`https://cecilia.example/event-invite#code=${CODE}`);
    expect(eventInvitationCodeFromFragment(new URL(link ?? '').hash)).toBe(CODE);
  });

  it('refuses an incomplete code', () => {
    expect(eventInvitationLink('https://cecilia.example', 'short')).toBeNull();
    expect(eventInvitationCodeFromFragment('#code=short')).toBeNull();
  });
});
