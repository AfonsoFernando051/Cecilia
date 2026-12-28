import { codeFromFragment, codeLink } from '../sharing/code-link';

/** O link que convida alguém a tocar num evento (BR62). */
export const eventInvitationLink = (origin: string, code: string): string | null =>
  codeLink(origin, '/event-invite', code);

export const eventInvitationCodeFromFragment = codeFromFragment;
