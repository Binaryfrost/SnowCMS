import { isIP, BlockList } from 'net';
import SecurityConfigProvider from '../config/SecurityConfigProvider';
import Service from '../Service';
import { SafeUrlResult, UnsafeIpFunction } from '../../ssrf';
import { lookup } from '../../dns';

export default class SecurityService extends Service {
  private securityConfigProvider: SecurityConfigProvider;
  private ipBlocklist = new BlockList();
  private unsafeIpFunctions: UnsafeIpFunction[] = [];

  constructor(securityConfigProvider: SecurityConfigProvider) {
    super();
    this.securityConfigProvider = securityConfigProvider;

    securityConfigProvider.getSsrfIps().forEach((ip) => {
      if (typeof ip === 'function') {
        this.unsafeIpFunctions.push(ip);
      } else if (ip.type === 'ip') {
        this.ipBlocklist.addAddress(ip.ip, ip.family);
      } else {
        this.ipBlocklist.addSubnet(ip.ip, ip.prefix, ip.family);
      }
    });
  }

  async shouldBlockUrl(url: string): Promise<SafeUrlResult> {
    if (!this.securityConfigProvider.isSsrfEnabled()) {
      return {
        safe: true
      };
    }

    try {
      const { hostname } = new URL(url);
      const safe = this.isDomain(hostname) ?
        await this.isSafeDomain(hostname) : this.isSafeIp(hostname);
      return {
        safe,
        hostname
      };
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (_) {
      return {
        safe: false
      };
    }
  }

  private normalizeIp(ip: string): string {
    if (ip.charAt(0) === '[' && ip.charAt(ip.length - 1) === ']') {
      return ip.substring(1, ip.length - 1);
    }

    return ip;
  }

  private isSafeIp(ip: string): boolean {
    const normalizedIp = this.normalizeIp(ip);
    const family = isIP(normalizedIp) === 4 ? 'ipv4' : 'ipv6';
    const safe = !this.ipBlocklist.check(normalizedIp, family);
    if (!safe) return false;
    return this.unsafeIpFunctions.every((fn) => !fn(normalizedIp));
  }

  private async isSafeDomain(domain: string): Promise<boolean> {
    const addresses = await lookup(domain);
    return addresses
      .map((addr) => this.isSafeIp(addr.address))
      .every(Boolean);
  }

  private isDomain(hostname: string): boolean {
    return isIP(this.normalizeIp(hostname)) === 0;
  }
}
