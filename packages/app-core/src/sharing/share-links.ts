/** Destinos de mensagem que recebem o texto e o link por endereço, sem SDK. */
export function messageShareLinks(link: string, message: string) {
  return {
    whatsApp: `https://wa.me/?text=${encodeURIComponent(`${message}\n${link}`)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(message)}`,
  };
}
