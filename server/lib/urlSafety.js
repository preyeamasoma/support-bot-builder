import dns from 'node:dns/promises';
import net from 'node:net';

export const URL_FETCH_TIMEOUT_MS = 10_000;

const BLOCKED_IPV4 = new net.BlockList();
[
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
].forEach(([address, prefix]) => BLOCKED_IPV4.addSubnet(address, prefix, 'ipv4'));

const BLOCKED_IPV6 = new net.BlockList();
[
  ['::', 128],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['2001:db8::', 32],
  ['2001:10::', 28],
  ['2001::', 32], // Teredo (can embed an IPv4 address)
  ['2002::', 16], // 6to4 (can embed an IPv4 address)
  ['64:ff9b::', 96], // NAT64 well-known prefix
  ['64:ff9b:1::', 48], // NAT64 local-use prefix
  ['100::', 64],
].forEach(([address, prefix]) => BLOCKED_IPV6.addSubnet(address, prefix, 'ipv6'));

export function isPrivateIp(ip) {
  const normalized = String(ip || '').trim().replace(/^\[|\]$/g, '').split('%')[0];
  const version = net.isIP(normalized);
  if (version === 4) return BLOCKED_IPV4.check(normalized, 'ipv4');
  if (version === 6) {
    // BlockList also evaluates IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1) against IPv4 rules.
    if (BLOCKED_IPV4.check(normalized, 'ipv6')) return true;
    return BLOCKED_IPV6.check(normalized, 'ipv6');
  }
  return true;
}

/**
 * Validates one outbound hop: only http(s), no local hostnames, and every
 * resolved IPv4/IPv6 address must be public. Callers should re-run this on
 * every redirect hop (URL import) or retry attempt (webhooks).
 */
export async function validatePublicHttpUrl(url) {
  if (!['http:', 'https:'].includes(url.protocol)) {
    return 'Only http and https URLs are supported.';
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '');
  if (!hostname) {
    return 'Please enter a valid http(s) URL.';
  }
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return 'Cannot use private or local network addresses.';
  }
  if (net.isIP(hostname) && isPrivateIp(hostname)) {
    return 'Cannot use private or local network addresses.';
  }

  let addresses;
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    return 'Could not resolve hostname.';
  }
  if (!addresses.length) {
    return 'Could not resolve hostname.';
  }
  if (addresses.some(({ address }) => isPrivateIp(address))) {
    return 'Cannot use private or local network addresses.';
  }
  return null;
}
