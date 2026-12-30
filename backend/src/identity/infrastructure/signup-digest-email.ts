import type { Messages } from '@missa/i18n';
import type { SignupDigestEmail } from '../application/ports';

/** O e-mail fica curto mesmo num dia de muitos cadastros. */
const LISTED = 30;

export const signupDigestEmail = (
  { day, names }: SignupDigestEmail,
  adminUrl: string,
  t: Messages,
) => {
  const text = t.server.signups;
  const [year, month, date] = day.split('-');
  const listed = names.slice(0, LISTED).map((name) => `- ${name || text.unnamed}`);
  const others = names.length - listed.length;
  return {
    subject: text.digestSubject(names.length),
    text: [
      text.digestIntro(names.length, `${date}/${month}/${year}`),
      '',
      ...listed,
      ...(others > 0 ? [text.digestOthers(others)] : []),
      '',
      text.digestOpen,
      adminUrl,
      '',
      text.digestTurnOff,
    ].join('\n'),
  };
};
