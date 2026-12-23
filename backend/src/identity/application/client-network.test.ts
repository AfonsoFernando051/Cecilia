import { describe, expect, it } from 'vitest';
import { clientNetwork } from './client-network';

describe('clientNetwork', () => {
  it('keeps an IPv4 address whole', () => {
    expect(clientNetwork('203.0.113.7')).toBe('203.0.113.7');
  });

  it('is the same for every IPv6 address of a /64 block, however it is written', () => {
    const network = clientNetwork('2001:db8:1:2::1');

    for (const address of [
      '2001:db8:1:2:ffff:ffff:ffff:ffff',
      '2001:0DB8:0001:0002:0000:0000:0000:0001',
      '2001:db8:1:2:a:b:192.0.2.1',
    ]) {
      expect(clientNetwork(address)).toBe(network);
    }
  });

  it('tells apart neighbouring /64 blocks', () => {
    expect(clientNetwork('2001:db8:1:3::1')).not.toBe(clientNetwork('2001:db8:1:2::1'));
    expect(clientNetwork('2001:db8::1')).not.toBe(clientNetwork('2001:db8:0:1::1'));
  });

  it('reads an IPv4 address mapped to IPv6 as the IPv4 one', () => {
    expect(clientNetwork('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(clientNetwork('::ffff:cb00:7107')).toBe('203.0.113.7');
  });

  it('ignores the zone of a local address', () => {
    expect(clientNetwork('fe80::1%eth0')).toBe(clientNetwork('fe80::2'));
  });

  it('leaves what is not an address as it came', () => {
    for (const other of ['', 'desconhecido', 'a:b', '1:2:3'])
      expect(clientNetwork(other)).toBe(other);
  });
});
