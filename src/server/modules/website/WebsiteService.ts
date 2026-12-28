import type CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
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
import MediaRepository from '../media/MediaRepository';
import MediaSettingsRepository from '../media/MediaSettingsRepository';
import ApiKeyRepository from '../user/api-key/ApiKeyRepository';
import UserCacheService from '../user/UserCacheService';
import UserRepository from '../user/UserRepository';
import CollectionService from '../collection/CollectionService';
import WebsiteModel from './WebsiteModel';
import WebsiteRepository from './WebsiteRepository';

export default class WebsiteService extends Service {
  private websiteRepo: WebsiteRepository;
  private collectionService: CollectionService;
  private mediaService: IMediaService;
  private mediaRepo: MediaRepository;
  private userRepo: UserRepository;
  private apiKeyRepo: ApiKeyRepository;
  private transactionService: DatabaseTransactionService;
  private userCacheService: UserCacheService;
  private encryption: EncryptionService;
  private mediaSettingsRepo: MediaSettingsRepository | undefined;

  /*
   * The Media, Media Settings, User, and API Key repositories are used to
   * delete a website's related data atomically with the website and its
   * Collections. They are external repositories, but importing them here keeps
   * the cascade in one database transaction.
   */
  constructor(
    websiteRepo: WebsiteRepository,
    collectionService: CollectionService,
    mediaService: IMediaService,
    mediaRepo: MediaRepository,
    userRepo: UserRepository,
    apiKeyRepo: ApiKeyRepository,
    transactionService: DatabaseTransactionService,
    userCacheService: UserCacheService,
    encryption: EncryptionService,
    mediaSettingsRepo?: MediaSettingsRepository
  ) {
    super();
    this.websiteRepo = websiteRepo;
    this.collectionService = collectionService;
    this.mediaService = mediaService;
    this.mediaRepo = mediaRepo;
    this.userRepo = userRepo;
    this.apiKeyRepo = apiKeyRepo;
    this.transactionService = transactionService;
    this.userCacheService = userCacheService;
    this.encryption = encryption;
    this.mediaSettingsRepo = mediaSettingsRepo;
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
      console.error('Failed to decrypt website hook:', e);
      return null;
    }
  }

  async delete(id: string): Promise<void> {
    const website = await this.websiteRepo.getWebsite(id);
    if (!website) {
      throw new NotFoundError('Website not found');
    }

    const dto = new WebsiteDTO(
      id,
      website.getName(),
      await this.decryptHook(website.getHook())
    );
    await this.callHook('beforeWebsiteDeleteHook', { website: dto });

    const collectionIds: string[] = [];
    let page = 1;
    let pages = 1;
    do {
      // eslint-disable-next-line no-await-in-loop
      const result = await this.collectionService.getAllCollections(id, {
        limit: 100,
        page
      });
      pages = result._metadata.pages;
      collectionIds.push(...result.collections.map((collection) => collection.id));
      page += 1;
    } while (page <= pages);

    const deletedCollections: CollectionDTO[] = [];
    let affectedUserIds: string[] = [];

    await this.transactionService.run(async (trx) => {
      for (const collectionId of collectionIds) {
        // eslint-disable-next-line no-await-in-loop
        const collection = await this.collectionService.deleteInTransaction(trx, collectionId, id);
        deletedCollections.push(collection);
      }

      affectedUserIds = await this.userRepo.withTransaction(trx).getUserIdsForWebsite(id);

      await this.mediaRepo.withTransaction(trx).deleteAllMediaForWebsite(id);
      await this.mediaSettingsRepo?.withTransaction(trx).deleteMediaSettingsForWebsite(id);
      await this.userRepo.withTransaction(trx).removeWebsiteAccess(id);
      await this.apiKeyRepo.withTransaction(trx).removeWebsiteAccess(id);
      await this.websiteRepo.withTransaction(trx).delete(id);
    });

    await Promise.all(
      affectedUserIds.map((userId) => this.userCacheService.invalidateCachedUser(userId))
    );

    for (const collection of deletedCollections) {
      // eslint-disable-next-line no-await-in-loop
      await this.callHook('afterCollectionDeleteHook', { collection });
    }

    await this.callHook('afterWebsiteDeleteHook', { website: dto });

    // S3 cannot participate in the database transaction. Delete the files after
    // the website has been removed and log if cleanup fails.
    if (this.mediaService.isEnabled()) {
      try {
        await this.mediaService.deleteAllMediaFilesForWebsite(id);
      } catch (e) {
        console.warn(`Failed to delete media files for website ${id}: ${e}`);
      }
    }
  }
}
