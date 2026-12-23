const GROUPS = 8;
/** Um provedor entrega ao cliente ao menos um /64: os quatro primeiros grupos. */
const NETWORK_GROUPS = 4;

/** Os oito grupos em hexadecimal, sem zeros à esquerda; `null` se não for IPv6. */
function groupsOf(address: string): string[] | null {
  const [bare = ''] = address.split('%');
  const url = `http://[${bare}]`;
  if (!bare.includes(':') || !URL.canParse(url)) return null;
  // O URL normaliza a escrita: minúsculas, zeros e o IPv4 embutido em hexadecimal.
  const [head = '', tail] = new URL(url).hostname.slice(1, -1).split('::');
  const before = head ? head.split(':') : [];
  const after = tail ? tail.split(':') : [];
  const zeros = Array<string>(GROUPS - before.length - after.length).fill('0');
  return [...before, ...zeros, ...after];
}

function mappedIpv4(groups: readonly string[]): string | null {
  if (groups.slice(0, 6).join(':') !== '0:0:0:0:0:ffff') return null;
  return groups
    .slice(6)
    .map((group) => Number.parseInt(group, 16))
    .flatMap((value) => [value >> 8, value & 0xff])
    .join('.');
}

/**
 * A rede de quem chama, para os limites de tentativas. Em IPv6 é o bloco /64: quem tem um bloco
 * troca de endereço à vontade e contornaria um limite por endereço. Em IPv4, o próprio endereço.
 */
export function clientNetwork(address: string): string {
  const groups = groupsOf(address);
  if (!groups) return address;
  return mappedIpv4(groups) ?? `${groups.slice(0, NETWORK_GROUPS).join(':')}::/64`;
}
