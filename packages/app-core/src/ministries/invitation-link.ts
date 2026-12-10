const CODE = /^[A-Za-z0-9_-]{1,200}$/;

export function invitationCodeFromFragment(fragment: string): string | null {
  const values = new URLSearchParams(fragment.replace(/^#/, '')).getAll('code');
  const code = values[0];
  return values.length === 1 && code && CODE.test(code) ? code : null;
}

export function invitationLink(origin: string, code: string): string | null {
  if (!CODE.test(code)) return null;
  try {
    const base = new URL(origin);
    if (base.protocol !== 'https:' && base.protocol !== 'http:') return null;
    return `${base.origin}/invite#code=${code}`;
  } catch {
    return null;
  }
}

export function invitationShareLinks(link: string, message: string) {
  return {
    whatsApp: `https://wa.me/?text=${encodeURIComponent(`${message}\n${link}`)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(message)}`,
  };
}
