/* eslint-disable prefer-destructuring */
import { timingSafeEqual } from 'crypto';
import type { Knex } from 'knex';
import UserDTO from '@binaryfrost/snowcms-client/dto/user/UserDTO';
import ApiKeyDTO from '@binaryfrost/snowcms-client/dto/user/api-key/ApiKeyDTO';
import ApiKeyListDTO from '@binaryfrost/snowcms-client/dto/user/api-key/ApiKeyListDTO';
import CreateApiKeyResponseDTO from '@binaryfrost/snowcms-client/dto/user/api-key/CreateApiKeyResponseDTO';
import ResetApiKeyResponseDTO from '@binaryfrost/snowcms-client/dto/user/api-key/ResetApiKeyResponseDTO';
import CreateUpdateApiKeyDTO from '@binaryfrost/snowcms-client/dto/user/api-key/CreateUpdateApiKeyDTO';
import { ROLE_HIERARCHY } from '../../../../common/users';
import NotFoundError from '../../../../common/errors/base/NotFoundError';
import ForbiddenError from '../../../../common/errors/base/ForbiddenError';
import BadRequestError from '../../../../common/errors/base/BadRequestError';
import InvalidApiKeyFormatError from '../../../../common/errors/InvalidApiKeyFormatError';
import PaginatedQuery, { PaginatedQueryOpts } from '../../../database/PaginatedQuery';
import Service from '../../Service';
import EncryptionService from '../../common/EncryptionService';
import { Role } from '../UserRepository';
import ApiKeyModel from './ApiKeyModel';
import DatabaseTransactionService from '../../common/DatabaseTransactionService';
import ApiKeyRepository from './ApiKeyRepository';

export default class ApiKeyService extends Service {
  private apiKeyRepo: ApiKeyRepository;
  private encryption: EncryptionService;
  private transactionService: DatabaseTransactionService;

  constructor(
    apiKeyRepo: ApiKeyRepository,
    encryption: EncryptionService,
    transactionService: DatabaseTransactionService
  ) {
    super();
    this.apiKeyRepo = apiKeyRepo;
    this.encryption = encryption;
    this.transactionService = transactionService;
  }

  async getAllApiKeys(opts?: PaginatedQueryOpts): Promise<ApiKeyListDTO> {
    const query = await this.apiKeyRepo.getApiKeys(opts);
    return this.adaptToDTO(opts?.page || 1, query);
  }

  async getAllUserApiKeys(
    user: UserDTO | string,
    opts?: PaginatedQueryOpts
  ): Promise<ApiKeyListDTO> {
    const userId = typeof user === 'string' ? user : user.id;
    const query = await this.apiKeyRepo.getUserApiKeys(userId, opts);
    return this.adaptToDTO(opts?.page || 1, query);
  }

  private async adaptToDTO(
    page: number,
    paginatedClient: PaginatedQuery<ApiKeyModel>
  ): Promise<ApiKeyListDTO> {
    const { pages } = await paginatedClient.metadata();
    const apiKeys = await paginatedClient.getPage(page);
    const websites = await this.apiKeyRepo.getWebsitesForApiKeys(
      apiKeys.map((apiKey) => apiKey.getId())
    );

    return new ApiKeyListDTO(
      page,
      pages,
      apiKeys.map((apiKey) => new ApiKeyDTO(
        apiKey.getId(),
        apiKey.getUserId(),
        apiKey.getName(),
        apiKey.getRole(),
        apiKey.isActive(),
        websites[apiKey.getId()] || []
      ))
    );
  }

  async getApiKey(id: string): Promise<ApiKeyDTO> {
    const apiKey = await this.apiKeyRepo.getApiKeyById(id);
    if (!apiKey) throw new NotFoundError('API key does not exist');

    return new ApiKeyDTO(
      apiKey.getId(),
      apiKey.getUserId(),
      apiKey.getName(),
      apiKey.getRole(),
      apiKey.isActive(),
      await this.apiKeyRepo.getApiKeyWebsites(id)
    );
  }

  async getApiKeyForUser(userId: string, id: string): Promise<ApiKeyDTO> {
    const apiKey = await this.getOwnedApiKey(id, userId);
    return new ApiKeyDTO(
      apiKey.getId(),
      apiKey.getUserId(),
      apiKey.getName(),
      apiKey.getRole(),
      apiKey.isActive(),
      await this.apiKeyRepo.getApiKeyWebsites(id)
    );
  }

  private async getOwnedApiKey(
    id: string,
    userId: string,
    apiKeyRepo: ApiKeyRepository = this.apiKeyRepo
  ): Promise<ApiKeyModel> {
    const apiKey = await apiKeyRepo.getApiKeyById(id);
    if (!apiKey || apiKey.getUserId() !== userId) {
      throw new NotFoundError('API key does not exist');
    }

    return apiKey;
  }

  async validateSecret(id: string, secret: string): Promise<boolean> {
    const apiKey = await this.apiKeyRepo.getApiKeyById(id);
    if (!apiKey) return false;

    const key = await this.decryptKey(apiKey.getKey());
    if (!key) return false;
    return this.secureCompare(secret, key);
  }

  private async encryptKey(key: string): Promise<string> {
    return this.encryption.encryptAsString(key);
  }

  private async decryptKey(key?: string | null): Promise<string | null | undefined> {
    if (!key) return key;
    return this.encryption.decryptIfEncrypted(key);
  }

  private secureCompare(a: string, b: string): boolean {
    if (!a || !b) return false;

    const bufferA = Buffer.from(a);
    const bufferB = Buffer.from(b);

    if (bufferA.length !== bufferB.length) return false;

    return timingSafeEqual(bufferA, bufferB);
  }

  /**
   * Parses the API key ID from a full API key in the format `a:${id}.${secret}`.
   * @param apiKey Full API key
   */
  parseIdFromKey(apiKey: string): string {
    const apiKeyParts = apiKey.split(':');
    if (apiKeyParts.length !== 2 || apiKeyParts[0] !== 'a') {
      throw new InvalidApiKeyFormatError();
    }

    const [id] = apiKeyParts[1].split('.');
    if (!id) throw new InvalidApiKeyFormatError();

    return id;
  }

  parseSecretFromKey(apiKey: string): string {
    const apiKeyParts = apiKey.split(':');
    if (apiKeyParts.length !== 2 || apiKeyParts[0] !== 'a') {
      throw new InvalidApiKeyFormatError();
    }

    const [, secret] = apiKeyParts[1].split('.');
    if (!secret) throw new InvalidApiKeyFormatError();

    return secret;
  }

  async getApiKeyWebsites(apiKey: string): Promise<string[]> {
    const id = await this.parseIdFromKey(apiKey);
    return this.apiKeyRepo.getApiKeyWebsites(id);
  }

  async changeApiKeyWebsites(apiKeyId: string, websites: string[]): Promise<void> {
    const userWebsites = await this.apiKeyRepo.getApiKeyWebsites(apiKeyId);
    const websitesToAdd = websites.filter((website) => !userWebsites.includes(website));
    const websitesToRemove = userWebsites.filter((website) => !websites.includes(website));

    if (websitesToAdd.length > 0) {
      await this.apiKeyRepo.addApiKeyWebsites(apiKeyId, websitesToAdd);
    }

    if (websitesToRemove.length > 0) {
      await this.apiKeyRepo.deleteApiKeyWebsites(apiKeyId, websitesToRemove);
    }
  }

  async validateWebsites(user: UserDTO, websites: string[]): Promise<void> {
    if (!Array.isArray(websites)) {
      throw new BadRequestError('Websites must be an array');
    }

    if (user.role !== 'ADMIN' && !websites.every((w) => user.websites.includes(w))) {
      throw new ForbiddenError('User does not have access to one or more websites');
    }
  }

  async create(
    userId: string,
    accountUser: UserDTO,
    loggedInUser: UserDTO,
    apiKey: CreateUpdateApiKeyDTO
  ): Promise<CreateApiKeyResponseDTO> {
    if (!(apiKey.role in ROLE_HIERARCHY)) {
      throw new BadRequestError('Invalid role');
    }

    await this.validateWebsites(accountUser, apiKey.websites);

    if (ROLE_HIERARCHY[apiKey.role as Role] > ROLE_HIERARCHY[loggedInUser.role]) {
      throw new ForbiddenError('API key cannot have higher role than user');
    }

    const apiKeyId = ApiKeyModel.generateId();
    const key = ApiKeyModel.generateKey();
    const model = new ApiKeyModel(
      apiKeyId,
      await this.encryptKey(key),
      userId,
      apiKey.name,
      apiKey.role as Role,
      apiKey.active
    );
    await this.apiKeyRepo.create(model);
    await this.changeApiKeyWebsites(apiKeyId, apiKey.websites);
    return new CreateApiKeyResponseDTO('Created API key', apiKeyId, key);
  }

  async update(
    id: string,
    userId: string,
    accountUser: UserDTO,
    loggedInUser: UserDTO,
    apiKey: CreateUpdateApiKeyDTO
  ): Promise<void> {
    await this.getOwnedApiKey(id, userId);

    if (!(apiKey.role in ROLE_HIERARCHY)) {
      throw new BadRequestError('Invalid role');
    }

    await this.validateWebsites(accountUser, apiKey.websites);

    if (ROLE_HIERARCHY[apiKey.role as Role] > ROLE_HIERARCHY[loggedInUser.role]) {
      throw new ForbiddenError('API key cannot have higher role than user');
    }

    const model = new ApiKeyModel(
      id,
      // Usually the key wouldn't be nullable, but there's special handling for updates
      null,
      null,
      apiKey.name,
      apiKey.role as Role,
      apiKey.active
    );
    await this.apiKeyRepo.update(model);
    await this.changeApiKeyWebsites(id, apiKey.websites);
  }

  async resetApiKey(id: string, userId: string): Promise<ResetApiKeyResponseDTO> {
    await this.getOwnedApiKey(id, userId);

    const newKey = ApiKeyModel.generateKey();
    await this.apiKeyRepo.updateKey(id, await this.encryptKey(newKey));
    return new ResetApiKeyResponseDTO('Reset API key', id, newKey);
  }

  async delete(id: string, userId: string): Promise<void> {
    await this.transactionService.run((trx) => this.deleteInTransaction(trx, id, userId));
  }

  async deleteInTransaction(trx: Knex.Transaction, id: string, userId: string): Promise<void> {
    const apiKeyRepo = this.apiKeyRepo.withTransaction(trx);
    await this.getOwnedApiKey(id, userId, apiKeyRepo);
    await apiKeyRepo.delete(id);
  }

  async deleteAllForUserInTransaction(trx: Knex.Transaction, userId: string): Promise<void> {
    await this.apiKeyRepo.withTransaction(trx).deleteAllForUser(userId);
  }

  async removeWebsiteAccess(websiteId: string): Promise<void> {
    await this.transactionService.run(
      (trx) => this.removeWebsiteAccessInTransaction(trx, websiteId)
    );
  }

  async removeWebsiteAccessInTransaction(
    trx: Knex.Transaction,
    websiteId: string
  ): Promise<void> {
    await this.apiKeyRepo.withTransaction(trx).removeWebsiteAccess(websiteId);
  }
}
