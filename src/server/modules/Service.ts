import ReadOnlyObject from '@binaryfrost/snowcms-client/dto/ReadOnlyObject';
import type { CollectionDTO, WebsiteDTO } from '@binaryfrost/snowcms-client';
import {
  type BeforeWebsiteHookCalledHook,
  callHook as callHookRegistry,
  callHttpHook as callHttpHookRegistry,
  Hooks
} from '../plugins/hooks';
import MvcObject from './MvcObject';
import SecurityService from './common/SecurityService';

export default class Service extends MvcObject {
  protected async callHook<K extends keyof Hooks>(
    name: K,
    data: Parameters<NonNullable<Hooks[K]>>[0]
  ): Promise<void> {
    const payload = name.startsWith('after') ? ReadOnlyObject(data) : data;
    return callHookRegistry(name, payload as any);
  }

  protected async callHttpHook(
    securityService: SecurityService,
    website: WebsiteDTO,
    collection: CollectionDTO,
    reason: BeforeWebsiteHookCalledHook['reason'],
    skipPluginHookCall: boolean = false
  ): Promise<void> {
    if (!website.hook) return;
    const safeUrlResult = await securityService.shouldBlockUrl(website.hook);
    if (!safeUrlResult.safe) {
      // Only log the hostname as the rest of the URL could contain sensitive information
      this.getLogger().log(`Webhook request to ${safeUrlResult.hostname || 'unparseable URL'} for website ${website.id} blocked by SSRF filter`);
      return;
    }
    await callHttpHookRegistry(website, collection, reason, skipPluginHookCall);
  }
}
