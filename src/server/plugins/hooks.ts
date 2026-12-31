import WebsiteDTO from '@binaryfrost/snowcms-client/dto/website/WebsiteDTO';
import CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import CollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputDTO';
import CollectionEntryWithDataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryWithDataDTO';
import CollectionEntryDraftDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CollectionEntryDraftDTO';
import MediaDTO from '@binaryfrost/snowcms-client/dto/media/MediaDTO';
import MediaCreateDTO from '@binaryfrost/snowcms-client/dto/media/MediaCreateDTO';
import MediaWithUrlsDTO from '@binaryfrost/snowcms-client/dto/media/MediaWithUrlsDTO';
import { PluginConfig } from '../../config';
import { loadPlugins } from '../../common/plugins/plugins';
import { UNSAFE_SOURCE_HEADER } from '../../common/constants';
import ExpressError from '../../common/errors/base/ExpressError';
import Logger from '../../common/Logger';

const logger = new Logger('PluginHooks');

interface ServerStartHook {
  port: number
}

interface BeforeAfterMediaCreateHook {
  media: MediaCreateDTO
}

interface BeforeAfterMediaDeleteHook {
  media: MediaDTO
}

interface AfterMediaConfirmHook {
  media: MediaWithUrlsDTO
}

export enum WebsiteHookCallReasons {
  COLLECTION_ENTRY_CREATED,
  COLLECTION_ENTRY_MODIFIED,
  COLLECTION_ENTRY_DELETED,
  COLLECTION_INPUT_MODIFIED,
  COLLECTION_INPUT_DELETED,
  COLLECTION_DELETED
}

export enum WebsiteHookCallTargets {
  COLLECTION,
  COLLECTION_ENTRY,
  COLLECTION_INPUT
}

export interface BeforeWebsiteHookCalledHook {
  reason: {
    target: {
      type: WebsiteHookCallTargets;
      id: string;
    };
    reason: WebsiteHookCallReasons;
  };
  website: WebsiteDTO;
  collection: CollectionDTO;
  /** Prevents the POST request from being sent */
  cancel(): void;
}

type BeforeAfterHookKey<K extends string, A extends string> =
  `before${K}${A}Hook` | `after${K}${A}Hook`;

type BeforeAfterCreateHook<K extends string> = BeforeAfterHookKey<K, 'Create'>;
type BeforeAfterModifyHook<K extends string> = BeforeAfterHookKey<K, 'Modify'>;
type BeforeAfterDeleteHook<K extends string> = BeforeAfterHookKey<K, 'Delete'>;

type CombinedBeforeAfterHook<K extends string> =
  BeforeAfterCreateHook<K> | BeforeAfterModifyHook<K> | BeforeAfterDeleteHook<K>;

type BeforeAfterHook<K extends string, H> = {
  [x in CombinedBeforeAfterHook<K>]?: (hook: H) => void | Promise<void>;
};

type AllBeforeAfterHooks =
  BeforeAfterHook<'Website', { website: WebsiteDTO; }> &
  BeforeAfterHook<'Collection', { collection: CollectionDTO; }> &
  BeforeAfterHook<'CollectionInput', { collectionInput: CollectionInputDTO; }> &
  BeforeAfterHook<'CollectionEntry', { collectionEntry: CollectionEntryWithDataDTO; }> &
  BeforeAfterHook<'CollectionEntryDraft', { collectionEntryDraft: CollectionEntryDraftDTO; }>;

// TODO: Move doc comments to docs site
export interface Hooks extends AllBeforeAfterHooks {
  /** Called server-side */
  serverStart?: (hook: ServerStartHook) => void | Promise<void>;
  beforeMediaCreateHook?: (hook: BeforeAfterMediaCreateHook) => void | Promise<void>;
  afterMediaCreateHook?: (hook: BeforeAfterMediaCreateHook) => void | Promise<void>;
  afterMediaConfirmHook?: (hook: AfterMediaConfirmHook) => void | Promise<void>;
  beforeMediaDeleteHook?: (hook: BeforeAfterMediaDeleteHook) => void | Promise<void>;
  afterMediaDeleteHook?: (hook: BeforeAfterMediaDeleteHook) => void | Promise<void>;
  /** Called server-side before a POST request is sent to the website hook */
  beforeWebsiteHookCalled?: (hook: BeforeWebsiteHookCalledHook) => void | Promise<void>;
}

type HookRegistryFunction<T> = (props: T) => void | Promise<void>;

export const HookRegistry = new Map<keyof Hooks,
  HookRegistryFunction<Parameters<NonNullable<Hooks[keyof Hooks]>>[0]>[]>();
const ignoreThrowFromHooks: (keyof Hooks)[] = [
  'serverStart',
  'beforeWebsiteHookCalled'
];

export async function callHook<T extends keyof Hooks>(name: T, data: Parameters<NonNullable<Hooks[T]>>[0]) {
  if (!HookRegistry.has(name)) return;
  const hooks = HookRegistry.get(name)!;
  for await (const hook of hooks) {
    try {
      await hook(data);
    } catch (e: any) {
      if (ignoreThrowFromHooks.includes(name) || name.startsWith('after')) {
        logger.warn(`Hook ${name} attempted to throw error from hook that does not allow errors`);
        continue;
      }

      const error = new ExpressError(e.message || e.name, e.status || 500);
      (error as Error & { cause?: unknown }).cause = e;
      throw error;
    }
  }
}

function httpHookFetchError(website: WebsiteDTO) {
  return `Failed to send POST request to website ${website.id}`;
}

export async function callHttpHook(
  website: WebsiteDTO,
  collection: CollectionDTO,
  reason: BeforeWebsiteHookCalledHook['reason'],
  skipPluginHookCall: boolean = false
) {
  if (!website.hook || !collection.callHook) return;

  if (!skipPluginHookCall) {
    let cancelled = false;
    await callHook('beforeWebsiteHookCalled', {
      cancel: () => cancelled = true,
      website,
      collection,
      reason
    });
    if (cancelled) return;
  }

  try {
    const resp = await fetch(website.hook, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        [UNSAFE_SOURCE_HEADER]: 'webhook'
      }
    });

    if (resp.status >= 300) {
      logger.error(`${httpHookFetchError(website)}. Response status: ${resp.status}`);
    }
  } catch (e) {
    logger.error(`${httpHookFetchError(website)}. Error: ${e}`);
  }
}

export default function loadHooks(config: PluginConfig<Hooks>) {
  loadPlugins(config, 'hooks', (hooks) => {
    let hook: keyof Hooks;
    for (hook in hooks) {
      if (Object.prototype.hasOwnProperty.call(hooks, hook)) {
        const hookFn = hooks[hook]!;

        if (!HookRegistry.has(hook)) {
          HookRegistry.set(hook, []);
        }

        HookRegistry.get(hook)!.push(hookFn as any);
      }
    }
  });
}
