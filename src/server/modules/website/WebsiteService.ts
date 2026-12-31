import type { Knex } from 'knex';
import CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import CreateUpdateWebsiteDTO from '@binaryfrost/snowcms-client/dto/website/CreateUpdateWebsiteDTO';
import UserDTO from '@binaryfrost/snowcms-client/dto/user/UserDTO';
import WebsiteDTO from '@binaryfrost/snowcms-client/dto/website/WebsiteDTO';
import WebsiteListDTO from '@binaryfrost/snowcms-client/dto/website/WebsiteListDTO';
import NotFoundError from '../../../common/errors/base/NotFoundError';
import PaginatedQuery, { PaginatedQueryOpts } from '../../database/PaginatedQuery';
import Service from '../Service';
import DatabaseTransactionService from '../common/DatabaseTransactionService';
import EncryptionService from '../common/EncryptionService';
import type { IMediaService } from '../media/MediaService';
import MediaSettingsService from '../media/MediaSettingsService';
import ApiKeyService from '../user/api-key/ApiKeyService';
import UserCacheService from '../user/UserCacheService';
import UserService from '../user/UserService';
import CollectionService from '../collection/CollectionService';
import WebsiteModel from './WebsiteModel';
import WebsiteRepository from './WebsiteRepository';

export interface DeletedWebsiteResult {
  website: WebsiteDTO
  deletedCollections: CollectionDTO[]
  affectedUserIds: string[]
}

export default class WebsiteService extends Service {
  private websiteRepo: WebsiteRepository;
  private collectionService: CollectionService;
  private mediaService: IMediaService;
  private mediaSettingsService: MediaSettingsService;
  private userService: UserService;
  private apiKeyService: ApiKeyService;
  private transactionService: DatabaseTransactionService;
  private userCacheService: UserCacheService;
  private encryption: EncryptionService;

  constructor(
    websiteRepo: WebsiteRepository,
    collectionService: CollectionService,
    mediaService: IMediaService,
    mediaSettingsService: MediaSettingsService,
    userService: UserService,
    apiKeyService: ApiKeyService,
    transactionService: DatabaseTransactionService,
    userCacheService: UserCacheService,
    encryption: EncryptionService
  ) {
    super();
    this.websiteRepo = websiteRepo;
    this.collectionService = collectionService;
    this.mediaService = mediaService;
    this.mediaSettingsService = mediaSettingsService;
    this.userService = userService;
    this.apiKeyService = apiKeyService;
    this.transactionService = transactionService;
    this.userCacheService = userCacheService;
    this.encryption = encryption;
  }

  async getWebsite(id: string): Promise<WebsiteDTO | null> {
    const website = await this.websiteRepo.getWebsite(id);
    if (!website) return null;
    return new WebsiteDTO(
      website.getId(),
      website.getName(),
      await this.decryptHook(website.getHook())
    );
  }

  async getAllWebsites(opts?: PaginatedQueryOpts): Promise<WebsiteListDTO> {
    const paginatedClient = await this.websiteRepo.getAllWebsites(opts);
    return this.adaptToDTO(opts?.page || 1, paginatedClient);
  }

  async getAllWebsitesAccessibleBy(
    user: UserDTO, opts?: PaginatedQueryOpts
  ): Promise<WebsiteListDTO> {
    const { websites, role } = user;

    const paginatedClient = role === 'ADMIN' ?
      await this.websiteRepo.getAllWebsites(opts) :
      await this.websiteRepo.getWebsitesWithIds(websites, opts);

    return this.adaptToDTO(opts?.page || 1, paginatedClient);
  }

  private async adaptToDTO(
    page: number,
    paginatedClient: PaginatedQuery<WebsiteModel>
  ): Promise<WebsiteListDTO> {
    const { pages } = await paginatedClient.metadata();
    const websites = await paginatedClient.getPage(page);

    return new WebsiteListDTO(
      page,
      pages,
      await Promise.all(websites.map(async (website) => new WebsiteDTO(
        website.getId(),
        website.getName(),
        await this.decryptHook(website.getHook())
      )))
    );
  }

  async create(website: CreateUpdateWebsiteDTO): Promise<string> {
    const dto = new WebsiteDTO(
      WebsiteModel.generateId(),
      website.name,
      website.hook
    );

    await this.callHook('beforeWebsiteCreateHook', { website: dto });
    await this.websiteRepo.create(await this.toModel(dto));
    await this.callHook('afterWebsiteCreateHook', { website: dto });
    return dto.id;
  }

  async update(id: string, website: CreateUpdateWebsiteDTO): Promise<void> {
    const existing = await this.websiteRepo.getWebsite(id);
    if (!existing) {
      throw new NotFoundError('Website not found');
    }

    const dto = new WebsiteDTO(id, website.name, website.hook);
    await this.callHook('beforeWebsiteModifyHook', { website: dto });
    await this.websiteRepo.update(await this.toModel(dto));
    await this.callHook('afterWebsiteModifyHook', { website: dto });
  }

  private async toModel(dto: WebsiteDTO): Promise<WebsiteModel> {
    return new WebsiteModel(dto.id, dto.name, await this.encryptHook(dto.hook));
  }

  private async encryptHook(hook?: string | null): Promise<string | null | undefined> {
    if (!hook) return hook;
    return this.encryption.encryptAsString(hook);
  }

  private async decryptHook(hook?: string | null): Promise<string | null | undefined> {
    if (!hook) return hook;

    try {
      return await this.encryption.decryptIfEncrypted(hook);
    } catch (e) {
      this.getLogger().error('Failed to decrypt website hook:', e);
      return null;
    }
  }

  async delete(id: string): Promise<void> {
    const dto = await this.prepareDelete(id);
    const result = await this.transactionService.run(
      (trx) => this.deleteInTransaction(trx, id, dto)
    );

    await Promise.all(
      result.affectedUserIds.map((userId) => this.userCacheService.invalidateCachedUser(userId))
    );

    for (const collection of result.deletedCollections) {
      // eslint-disable-next-line no-await-in-loop
      await this.callHook('afterCollectionDeleteHook', { collection });
    }

    await this.callHook('afterWebsiteDeleteHook', { website: result.website });

    // S3 cannot participate in the database transaction. Delete the files after
    // the website has been removed and log if cleanup fails.
    if (this.mediaService.isEnabled()) {
      try {
        await this.mediaService.deleteAllMediaFilesForWebsite(id);
      } catch (e) {
        this.getLogger().warn(`Failed to delete media files for website ${id}: ${e}`);
      }
    }
  }

  private async prepareDelete(
    id: string,
    trx?: Knex.Transaction
  ): Promise<WebsiteDTO> {
    const websiteRepo = trx ? this.websiteRepo.withTransaction(trx) : this.websiteRepo;
    const website = await websiteRepo.getWebsite(id);
    if (!website) {
      throw new NotFoundError('Website not found');
    }

    const dto = new WebsiteDTO(
      id,
      website.getName(),
      await this.decryptHook(website.getHook())
    );
    await this.callHook('beforeWebsiteDeleteHook', { website: dto });
    return dto;
  }

  async deleteInTransaction(
    trx: Knex.Transaction,
    id: string,
    prepared?: WebsiteDTO
  ): Promise<DeletedWebsiteResult> {
    const websiteRepo = this.websiteRepo.withTransaction(trx);
    let dto = prepared;
    if (dto) {
      const website = await websiteRepo.getWebsite(id);
      if (!website) {
        throw new NotFoundError('Website not found');
      }
    } else {
      dto = await this.prepareDelete(id, trx);
    }

    const collectionIds: string[] = [];
    let page = 1;
    let pages = 1;
    do {
      // eslint-disable-next-line no-await-in-loop
      const result = await this.collectionService.getAllCollectionsInTransaction(trx, id, {
        limit: 100,
        page
      });
      pages = result._metadata.pages;
      collectionIds.push(...result.collections.map((collection) => collection.id));
      page += 1;
    } while (page <= pages);

    const deletedCollections: CollectionDTO[] = [];
    for (const collectionId of collectionIds) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const collection = await this.collectionService.deleteInTransaction(
          trx,
          collectionId,
          id
        );
        deletedCollections.push(collection);
      } catch (e) {
        if (!(e instanceof NotFoundError)) throw e;
      }
    }

    const affectedUserIds = await this.userService
      .getUserIdsForWebsiteInTransaction(trx, id);

    await this.mediaService.deleteAllMediaForWebsiteInTransaction(trx, id);
    await this.mediaSettingsService.deleteMediaSettingsForWebsiteInTransaction(trx, id);
    await this.userService.removeWebsiteAccessInTransaction(trx, id);
    await this.apiKeyService.removeWebsiteAccessInTransaction(trx, id);
    await websiteRepo.delete(id);

    return { website: dto, deletedCollections, affectedUserIds };
  }
}
