import { beforeEach, describe, expect, it, vi } from 'vitest';
import CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import CollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputDTO';
import CollectionInputListDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputListDTO';
import CreateUpdateCollectionEntryDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CreateUpdateCollectionEntryDTO';
import CollectionEntryService from '../../../../src/server/modules/collection/entry/CollectionEntryService';
import {
  CollectionEntryInputModel,
  CollectionEntryWithMetadataModel
} from '../../../../src/server/modules/collection/entry/CollectionEntryModel';
import InputRegistry from '../../../../src/common/InputRegistry';
import { HookRegistry } from '../../../../src/server/plugins/hooks';
import { collectionDto, entryModel, websiteDto } from '../../helpers/builders';
import { paged } from '../../helpers/mocks';

function inputDto(id = 'i1', fieldName = 'title', required = true) {
  return new CollectionInputDTO(
    id, 'c1', 'text', 'Title', fieldName, '', required, { maxLength: 0 }
  );
}

function listDto(items = [inputDto()]) {
  return new CollectionInputListDTO(items);
}

function setup() {
  const collectionService = {
    getCollection: vi.fn().mockResolvedValue(collectionDto()),
    getCollectionInTransaction: vi.fn().mockResolvedValue(collectionDto())
  };
  const inputService = { getAllCollectionInputs: vi.fn().mockResolvedValue(listDto()) };
  const websiteService = { getWebsite: vi.fn().mockResolvedValue(websiteDto()) };
  const entryRepo = {
    getAllEntries: vi.fn(),
    getEntryForCollection: vi.fn().mockResolvedValue(entryModel()),
    getEntryInputs: vi.fn().mockResolvedValue([new CollectionEntryInputModel('e1', 'i1', 'Title')]),
    getEntryIdBySlug: vi.fn().mockResolvedValue('e1'),
    hasEntryWithSlug: vi.fn().mockResolvedValue(false),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    withTransaction: vi.fn()
  };
  const draftRepo = { deleteByEntryId: vi.fn(), withTransaction: vi.fn() };
  const time = { timestampSec: vi.fn(() => 1234) };
  const transaction = { run: vi.fn(async (cb: any) => cb('trx')) };
  const security = { shouldBlockUrl: vi.fn().mockResolvedValue({ safe: true }) };
  const service = new CollectionEntryService(
    entryRepo as any,
    collectionService as any,
    inputService as any,
    websiteService as any,
    time as any,
    draftRepo as any,
    transaction as any,
    security as any
  );
  return {
    service,
    collectionService,
    inputService,
    websiteService,
    entryRepo,
    draftRepo,
    time,
    transaction,
    security
  };
}

describe('CollectionEntryService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists paginated entries scoped by website', async () => {
    const { service, entryRepo, collectionService } = setup();
    entryRepo.getAllEntries.mockResolvedValue(paged([
      new CollectionEntryWithMetadataModel('e1', 'c1', 100, 200, 'Title', 'slug')
    ], 3));

    const dto = await service.getAllEntries('c1', 'w1', 'search', { page: 2, limit: 10 });
    expect(collectionService.getCollection).toHaveBeenCalledWith('c1');
    expect(entryRepo.getAllEntries).toHaveBeenCalledWith('c1', 'search', { page: 2, limit: 10 });
    expect(dto.toJSON()).toEqual({
      _metadata: { page: 2, pages: 3 },
      entries: [{
        id: 'e1',
        collectionId: 'c1',
        createdAt: 100,
        updatedAt: 200,
        title: 'Title',
        slug: 'slug'
      }]
    });

    collectionService.getCollection.mockResolvedValue(collectionDto('c1', 'w2'));
    await expect(service.getAllEntries('c1', 'w1')).rejects.toThrow('Collection not found');
  });

  it('checks entry existence with website and collection scoping', async () => {
    const { service, entryRepo, collectionService } = setup();
    await expect(service.entryExists('e1', 'c1', 'w1')).resolves.toBe(true);
    expect(entryRepo.getEntryForCollection).toHaveBeenCalledWith('e1', 'c1');

    entryRepo.getEntryForCollection.mockResolvedValue(null);
    await expect(service.entryExists('e1', 'c1', 'w1')).resolves.toBe(false);

    collectionService.getCollection.mockResolvedValue(collectionDto('c1', 'w2'));
    await expect(service.entryExists('e1', 'c1', 'w1')).resolves.toBe(false);
    entryRepo.getEntryForCollection.mockResolvedValue(entryModel());
  });

  it('gets entries with data or rendered output', async () => {
    const { service, entryRepo, inputService } = setup();
    const dto = await service.getEntry('e1', 'c1', 'w1', {} as any, false);
    expect(dto.toJSON()).toEqual({
      id: 'e1',
      collectionId: 'c1',
      createdAt: 100,
      updatedAt: 200,
      data: [{ entryId: 'e1', inputId: 'i1', data: 'Title' }]
    });

    const fakeInput = {
      defaultSettings: {},
      deserialize: (v: string) => v,
      renderHtml: vi.fn().mockResolvedValue('<b>Title</b>'),
      isVisualOnly: false
    };
    vi.spyOn(InputRegistry, 'getInput').mockReturnValue(fakeInput as any);
    inputService.getAllCollectionInputs.mockResolvedValue(listDto());
    const rendered = await service.getEntry('e1', 'c1', 'w1', {} as any, true);
    expect(rendered.toJSON()).toEqual({
      id: 'e1',
      collectionId: 'c1',
      createdAt: 100,
      updatedAt: 200,
      data: { title: '<b>Title</b>' }
    });

    entryRepo.getEntryForCollection.mockResolvedValue(null);
    await expect(service.getEntry('e1', 'c1', 'w1', {} as any, false)).rejects.toThrow('Collection Entry not found');
  });

  it('gets entries by slug and validates collection slug configuration', async () => {
    const { service, collectionService, entryRepo } = setup();
    const withSlug = new CollectionDTO('c1', 'w1', 'Posts', false, null, 'i1', false);
    collectionService.getCollection.mockResolvedValue(withSlug);

    const dto = await service.getEntryBySlug('c1', 'w1', 'hello', {} as any, false);
    expect(entryRepo.getEntryIdBySlug).toHaveBeenCalledWith('i1', 'hello');
    expect(dto.toJSON().id).toBe('e1');

    entryRepo.getEntryIdBySlug.mockResolvedValue(null);
    await expect(service.getEntryBySlug('c1', 'w1', 'none', {} as any, false))
      .rejects.toThrow('Collection Entry not found');

    collectionService.getCollection.mockResolvedValue(collectionDto());
    await expect(service.getEntryBySlug('c1', 'w1', 'slug', {} as any, false))
      .rejects.toThrow('not configured');
  });

  it('creates entries, transforms inputs, validates required fields, and fires hooks', async () => {
    const { service, entryRepo, websiteService } = setup();
    const registryInput = {
      defaultSettings: { maxLength: 0 },
      isAllowed: vi.fn(() => true),
      validate: vi.fn(),
      transform: vi.fn((value: string) => value.toUpperCase()),
      validateSettings: vi.fn()
    };
    const getInput = vi.spyOn(InputRegistry, 'getInput').mockReturnValue(registryInput as any);
    const events: string[] = [];
    HookRegistry.set('beforeCollectionEntryCreateHook', [() => { events.push('before'); }]);
    HookRegistry.set('afterCollectionEntryCreateHook', [() => { events.push('after'); }]);

    const id = await service.create(
      'c1', 'w1', CreateUpdateCollectionEntryDTO.fromJSON({ data: { title: 'hello' } }), undefined, {} as any
    );

    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(registryInput.validate).toHaveBeenCalled();
    expect(entryRepo.create).toHaveBeenCalled();
    expect(events).toEqual(['before', 'after']);
    expect(websiteService.getWebsite).toHaveBeenCalledWith('w1');

    await expect(service.create(
      'c1', 'w1', CreateUpdateCollectionEntryDTO.fromJSON({ data: { unknown: 'x' } }), undefined, {} as any
    )).rejects.toThrow('does not exist');

    getInput.mockReturnValue(undefined);
    await expect(service.create(
      'c1', 'w1', CreateUpdateCollectionEntryDTO.fromJSON({ data: { title: '' } }), undefined, {} as any
    )).resolves.toEqual(expect.any(String));
  });

  it('rejects missing required values and duplicate slugs', async () => {
    const { service, entryRepo, collectionService } = setup();
    const registryInput = {
      defaultSettings: {}, validate: vi.fn(), transform: vi.fn((v: string) => v)
    };
    vi.spyOn(InputRegistry, 'getInput').mockReturnValue(registryInput as any);
    collectionService.getCollection.mockResolvedValue(
      new CollectionDTO('c1', 'w1', 'Posts', false, null, 'i1', false)
    );
    entryRepo.hasEntryWithSlug.mockResolvedValue(true);

    await expect(service.create(
      'c1', 'w1', CreateUpdateCollectionEntryDTO.fromJSON({ data: { title: 'slug' } }), undefined, {} as any
    )).rejects.toThrow('slug already exists');

    entryRepo.hasEntryWithSlug.mockResolvedValue(false);
    await expect(service.create(
      'c1', 'w1', CreateUpdateCollectionEntryDTO.fromJSON({ data: { title: '' } }), undefined, {} as any
    )).rejects.toThrow('Required input');
  });

  it('updates entries with scoping and profanity hook rejection', async () => {
    const { service, entryRepo } = setup();
    vi.spyOn(InputRegistry, 'getInput').mockReturnValue({
      defaultSettings: {}, validate: vi.fn()
    } as any);
    const data = CreateUpdateCollectionEntryDTO.fromJSON({ data: { title: 'Updated' } });

    await service.update('e1', 'c1', 'w1', data, {} as any);
    expect(entryRepo.update).toHaveBeenCalled();

    HookRegistry.set('beforeCollectionEntryModifyHook', [() => {
      throw new Error('profanity');
    }]);
    entryRepo.update.mockClear();
    await expect(service.update('e1', 'c1', 'w1', data, {} as any)).rejects.toThrow('profanity');
    expect(entryRepo.update).not.toHaveBeenCalled();

    entryRepo.getEntryForCollection.mockResolvedValue(null);
    await expect(service.update('missing', 'c1', 'w1', data, {} as any))
      .rejects.toThrow('Collection Entry not found');
  });

  it('deletes entries and drafts in one transaction with hooks', async () => {
    const { service, entryRepo, draftRepo, transaction } = setup();
    entryRepo.withTransaction.mockReturnValue(entryRepo);
    draftRepo.withTransaction.mockReturnValue(draftRepo);
    const events: string[] = [];
    HookRegistry.set('beforeCollectionEntryDeleteHook', [() => { events.push('before'); }]);
    HookRegistry.set('afterCollectionEntryDeleteHook', [() => { events.push('after'); }]);

    await service.delete('e1', 'c1', 'w1');

    expect(draftRepo.deleteByEntryId).toHaveBeenCalledWith('e1');
    expect(entryRepo.delete).toHaveBeenCalledWith('e1', 'c1');
    expect(transaction.run).toHaveBeenCalled();
    expect(events).toEqual(['before', 'after']);

    entryRepo.getEntryForCollection.mockResolvedValue(null);
    await expect(service.delete('missing', 'c1', 'w1')).rejects.toThrow('Collection Entry not found');
  });

  it('skips HTTP hooks when no website/collection hook is available', async () => {
    const { service, websiteService, security } = setup();
    websiteService.getWebsite.mockResolvedValue(null);
    vi.spyOn(InputRegistry, 'getInput').mockReturnValue({ defaultSettings: {} } as any);
    await expect(service.update(
      'e1', 'c1', 'w1', CreateUpdateCollectionEntryDTO.fromJSON({ data: { title: 'x' } }), {} as any
    )).resolves.toBeUndefined();
    expect(security.shouldBlockUrl).not.toHaveBeenCalled();
  });

  it('calls website hooks when a website hook URL is configured', async () => {
    const { service, websiteService, security, collectionService } = setup();
    websiteService.getWebsite.mockResolvedValue(websiteDto('w1', 'Site', 'https://hook'));
    collectionService.getCollection.mockResolvedValue(
      new CollectionDTO('c1', 'w1', 'Posts', true, null, null, false)
    );
    const fetchMock = vi.fn().mockResolvedValue({ status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(InputRegistry, 'getInput').mockReturnValue({ defaultSettings: {} } as any);

    await service.update(
      'e1', 'c1', 'w1', CreateUpdateCollectionEntryDTO.fromJSON({ data: { title: 'x' } }), {} as any
    );

    expect(security.shouldBlockUrl).toHaveBeenCalledWith('https://hook');
    expect(fetchMock).toHaveBeenCalledWith('https://hook', expect.any(Object));
  });
});
