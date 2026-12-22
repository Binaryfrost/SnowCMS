import UserDTO from '@binaryfrost/snowcms-client/dto/user/UserDTO';
import WebsiteDTO from '@binaryfrost/snowcms-client/dto/website/WebsiteDTO';
import CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import CollectionModel from '../../../src/server/modules/collection/CollectionModel';
import WebsiteModel from '../../../src/server/modules/website/WebsiteModel';
import UserModel from '../../../src/server/modules/user/UserModel';
import CollectionInputModel from '../../../src/server/modules/collection/input/CollectionInputModel';
import CollectionEntryModel from '../../../src/server/modules/collection/entry/CollectionEntryModel';
import CollectionEntryDraftModel from '../../../src/server/modules/collection/entry/draft/CollectionEntryDraftModel';
import MediaModel from '../../../src/server/modules/media/MediaModel';
import ApiKeyModel from '../../../src/server/modules/user/api-key/ApiKeyModel';
import type { Role } from '../../../src/server/modules/user/UserRepository';

export function userDto(overrides: Partial<{
  id: string; email: string; role: Role; active: boolean; websites: string[]
}> = {}) {
  return new UserDTO(
    overrides.id ?? 'user-1',
    overrides.email ?? 'user@example.com',
    overrides.role ?? 'USER',
    overrides.active ?? true,
    overrides.websites ?? ['w1']
  );
}

export function websiteDto(id = 'w1', name = 'Website', hook: string | null = null) {
  return new WebsiteDTO(id, name, hook);
}

export function collectionDto(id = 'c1', websiteId = 'w1') {
  return new CollectionDTO(id, websiteId, 'Posts', false, null, null, false);
}

export function collectionModel(overrides: Partial<{
  id: string; websiteId: string; name: string; callHook: boolean; title: string | null;
  slug: string | null; backdatingEnabled: boolean
}> = {}) {
  return new CollectionModel(
    overrides.id ?? 'c1',
    overrides.websiteId ?? 'w1',
    overrides.name ?? 'Posts',
    overrides.callHook ?? false,
    overrides.title ?? null,
    overrides.slug ?? null,
    overrides.backdatingEnabled ?? false
  );
}

export function websiteModel(id = 'w1', name = 'Website', hook: string | null = null) {
  return new WebsiteModel(id, name, hook ?? undefined);
}

export function userModel(overrides: Partial<{
  id: string; email: string; hash: string; role: Role; active: boolean
}> = {}) {
  return new UserModel(
    overrides.id ?? 'user-1',
    overrides.email ?? 'user@example.com',
    overrides.hash ?? 'hash',
    overrides.role ?? 'USER',
    overrides.active ?? true
  );
}

export function inputModel(overrides: Partial<{
  id: string; collectionId: string; input: string; name: string; fieldName: string;
  required: boolean; inputConfig: Record<string, any>; order: number
}> = {}) {
  return new CollectionInputModel(
    overrides.id ?? 'i1',
    overrides.collectionId ?? 'c1',
    overrides.input ?? 'text',
    overrides.name ?? 'Title',
    overrides.fieldName ?? 'title',
    '',
    overrides.required ?? true,
    overrides.inputConfig ?? { maxLength: 0 },
    overrides.order ?? 0
  );
}

export function entryModel(overrides: Partial<{
  id: string; collectionId: string; createdAt: number; updatedAt: number
}> = {}) {
  return new CollectionEntryModel(
    overrides.id ?? 'e1',
    overrides.collectionId ?? 'c1',
    overrides.createdAt ?? 100,
    overrides.updatedAt ?? 200
  );
}

export function draftModel(overrides: Partial<{
  id: string; entryId: string | null; collectionId: string; data: Record<string, string>;
  createdAt: number; updatedAt: number
}> = {}) {
  return new CollectionEntryDraftModel(
    overrides.id ?? 'd1',
    overrides.entryId ?? null,
    overrides.collectionId ?? 'c1',
    overrides.createdAt ?? 100,
    overrides.updatedAt ?? 200,
    overrides.data ?? { title: 'Draft' }
  );
}

export function mediaModel(overrides: Partial<{
  id: string; websiteId: string; origFileName: string; fileName: string; size: number;
  type: string; timestamp: number; thumbName: string | null
}> = {}) {
  return new MediaModel(
    overrides.id ?? 'm1',
    overrides.websiteId ?? 'w1',
    overrides.origFileName ?? 'file.txt',
    overrides.fileName ?? '2026/01/abc-file.txt',
    overrides.size ?? 12,
    overrides.type ?? 'text/plain',
    overrides.timestamp ?? 1234,
    overrides.thumbName ?? undefined
  );
}

export function apiKeyModel(overrides: Partial<{
  id: string; key: string; userId: string; name: string; role: Role; active: boolean
}> = {}) {
  return new ApiKeyModel(
    overrides.id ?? 'key-1',
    overrides.key ?? 'secret',
    overrides.userId ?? 'user-1',
    overrides.name ?? 'Key',
    overrides.role ?? 'VIEWER',
    overrides.active ?? true
  );
}
