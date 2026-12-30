/** O texto que explica o link, seguido dele: o que se cola numa conversa. */
export const messageWithLink = (link: string, message: string): string => `${message}\n${link}`;

/** Destinos de mensagem que recebem o texto e o link por endereço, sem SDK. */
export function messageShareLinks(link: string, message: string) {
  return {
    whatsApp: `https://wa.me/?text=${encodeURIComponent(messageWithLink(link, message))}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(message)}`,
  };
}
