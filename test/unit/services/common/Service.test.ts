import { describe, expect, it, vi } from 'vitest';
import Service from '../../../../src/server/modules/Service';
import { HookRegistry } from '../../../../src/server/plugins/hooks';

class TestService extends Service {
  callTestHook(name: any, data: any) {
    return this.callHook(name, data);
  }

  callTestHttpHook(securityService: any, website: any, collection: any, reason: any) {
    return this.callHttpHook(securityService, website, collection, reason);
  }
}

describe('Service', () => {
  it('passes mutable payload to before hooks', async () => {
    const payload = { value: 1 };
    const hook = vi.fn((data: any) => {
      // eslint-disable-next-line no-param-reassign
      data.value = 2;
    });
    HookRegistry.set('beforeCollectionCreateHook', [hook]);
    const service = new TestService();

    await service.callTestHook('beforeCollectionCreateHook', payload as any);

    expect(hook).toHaveBeenCalledWith(payload);
    expect(payload.value).toBe(2);
  });

  it('passes a read-only proxy to after hooks', async () => {
    const payload = { value: 1 };
    const hook = vi.fn((data: any) => {
      expect(data.value).toBe(1);
      // eslint-disable-next-line no-param-reassign
      expect(() => { data.value = 2; }).toThrow('cannot be modified');
    });
    HookRegistry.set('afterCollectionCreateHook', [hook]);
    const service = new TestService();

    await service.callTestHook('afterCollectionCreateHook', payload as any);

    expect(hook).toHaveBeenCalledOnce();
  });

  it('skips HTTP hooks when no website hook is configured', async () => {
    const security = { shouldBlockUrl: vi.fn() };
    const service = new TestService();
    await service.callTestHttpHook(
      security,
      { id: 'w1', hook: null },
      { id: 'c1' },
      { reason: 'test' }
    );
    expect(security.shouldBlockUrl).not.toHaveBeenCalled();
  });

  it('blocks unsafe HTTP hook URLs', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const security = { shouldBlockUrl: vi.fn().mockResolvedValue({ safe: false, hostname: 'localhost' }) };
    const service = new TestService();

    await service.callTestHttpHook(
      security,
      { id: 'w1', hook: 'http://localhost/hook' },
      { id: 'c1' },
      { reason: 'test' }
    );

    expect(log).toHaveBeenCalledWith('[TestService]', expect.stringContaining('blocked by SSRF filter'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('cancels HTTP hooks through beforeWebsiteHookCalled', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    HookRegistry.set('beforeWebsiteHookCalled', [
      ({ cancel }: any) => cancel()
    ]);
    const security = { shouldBlockUrl: vi.fn().mockResolvedValue({ safe: true }) };
    const service = new TestService();

    await service.callTestHttpHook(
      security,
      { id: 'w1', hook: 'https://example.com/hook' },
      { id: 'c1', callHook: true },
      { reason: 'test' }
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends safe HTTP hooks with redirects disabled and logs errors', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue({ status: 302 });
    vi.stubGlobal('fetch', fetchMock);
    const security = { shouldBlockUrl: vi.fn().mockResolvedValue({ safe: true }) };
    const service = new TestService();

    await service.callTestHttpHook(
      security,
      { id: 'w1', hook: 'https://example.com/hook' },
      { id: 'c1', callHook: true },
      { reason: 'test' }
    );

    expect(fetchMock).toHaveBeenCalledWith('https://example.com/hook', expect.objectContaining({
      method: 'POST',
      redirect: 'manual'
    }));
    expect(error).toHaveBeenCalledWith('[PluginHooks]', expect.stringContaining('Response status: 302'));
  });
});
