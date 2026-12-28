import type { PaginatedQueryClient, PaginatedQueryOpts } from './PaginatedQueryClient';
import type BaseClient from './BaseClient';
import type DTO from './dto/DTO';
import type {
  ApiKeyDTO,
  CollectionDTO,
  CollectionEntryDTO,
  CollectionEntryDraftListDTO,
  CollectionEntryDraftWithDataDTO,
  CollectionEntryWithDataDTO,
  CollectionEntryWithMetadataDTO,
  CollectionEntryWithRenderedDataDTO,
  CollectionInputDTO,
  ConfirmMediaUploadDTO,
  ConfirmMediaUploadResponseDTO,
  CreateApiKeyResponseDTO,
  CreateCollectionDTO,
  CreateCollectionEntryDraftResponseDTO,
  CreateCollectionEntryResponseDTO,
  CreateCollectionInputResponseDTO,
  CreateCollectionResponseDTO,
  CreateUpdateApiKeyDTO,
  CreateUpdateCollectionEntryDTO,
  CreateUpdateCollectionEntryDraftDTO,
  CreateUpdateCollectionInputDTO,
  CreateUpdateWebsiteDTO,
  CreateUserDTO,
  CreateUserResponseDTO,
  CreateWebsiteResponseDTO,
  DeleteApiKeyResponseDTO,
  DeleteCollectionEntryDraftResponseDTO,
  DeleteCollectionEntryResponseDTO,
  DeleteCollectionInputResponseDTO,
  DeleteCollectionResponseDTO,
  DeleteMediaResponseDTO,
  DeleteUserResponseDTO,
  DeleteWebsiteResponseDTO,
  MediaConfigDTO,
  MediaSettingsDTO,
  MediaWithUrlsDTO,
  ReorderCollectionInputDTO,
  ReorderCollectionInputResponseDTO,
  ResetApiKeyResponseDTO,
  SafeUrlResultDTO,
  TimezonesResponseDTO,
  UpdateApiKeyResponseDTO,
  UpdateCollectionDTO,
  UpdateCollectionEntryDraftResponseDTO,
  UpdateCollectionEntryResponseDTO,
  UpdateCollectionInputResponseDTO,
  UpdateCollectionResponseDTO,
  UpdateMediaSettingsDTO,
  UpdateMediaSettingsResponseDTO,
  UpdateUserDTO,
  UpdateUserResponseDTO,
  UpdateWebsiteResponseDTO,
  UploadMediaDTO,
  UploadMediaResponseDTO,
  UserDTO,
  WebsiteDTO
} from './dto/index';

export * from './dto/index';
export { PaginatedQueryClient } from './PaginatedQueryClient';
export type { PaginatedQueryOpts } from './PaginatedQueryClient';

type DTOJson<T extends DTO> = ReturnType<T['toJSON']>;
type DTOPayload<T extends DTO> = T | DTOJson<T>;

export default class SnowCMSClient extends BaseClient {
  constructor(url: string, websiteId: string, apiKey: string);

  // System
  healthcheck(): Promise<{ status: string }>;
  getTimezones(): Promise<DTOJson<TimezonesResponseDTO>>;
  checkUrl(url: string): Promise<DTOJson<SafeUrlResultDTO>>;

  // Collections
  getCollections(opts?: PaginatedQueryOpts): PaginatedQueryClient<DTOJson<CollectionDTO>>;
  getCollection(collection: string): Promise<DTOJson<CollectionDTO>>;
  createCollection(
    collection: DTOPayload<CreateCollectionDTO>
  ): Promise<DTOJson<CreateCollectionResponseDTO>>;

  updateCollection(
    collectionId: string,
    collection: DTOPayload<UpdateCollectionDTO>
  ): Promise<DTOJson<UpdateCollectionResponseDTO>>;

  deleteCollection(collectionId: string): Promise<DTOJson<DeleteCollectionResponseDTO>>;

  // Collection Inputs
  getCollectionInputs(collectionId: string): Promise<DTOJson<CollectionInputDTO>[]>;
  createCollectionInput(
    collectionId: string,
    input: DTOPayload<CreateUpdateCollectionInputDTO>
  ): Promise<DTOJson<CreateCollectionInputResponseDTO>>;

  updateCollectionInput(
    collectionId: string,
    inputId: string,
    input: DTOPayload<CreateUpdateCollectionInputDTO>
  ): Promise<DTOJson<UpdateCollectionInputResponseDTO>>;

  reorderCollectionInput(
    collectionId: string,
    inputId: string,
    order: DTOPayload<ReorderCollectionInputDTO> | number
  ): Promise<DTOJson<ReorderCollectionInputResponseDTO>>;

  deleteCollectionInput(
    collectionId: string,
    inputId: string
  ): Promise<DTOJson<DeleteCollectionInputResponseDTO>>;

  // Collection Entries
  getCollectionEntry<
    T extends Record<string, any> = Record<string, any>
  >(collection: string, entry: string, opts?: { render?: true }): Promise<DTOJson<CollectionEntryWithRenderedDataDTO<T>>>;

  getCollectionEntry(
    collection: string,
    entry: string,
    opts: { render: false }
  ): Promise<DTOJson<CollectionEntryWithDataDTO>>;

  getCollectionEntry<
    T extends Record<string, any> = Record<string, any>
  >(
    collection: string,
    entry: string,
    opts: { render: boolean }
  ): Promise<DTOJson<CollectionEntryWithRenderedDataDTO<T>> | DTOJson<CollectionEntryWithDataDTO>>;

  getCollectionEntryBySlug<
    T extends Record<string, any> = Record<string, any>
  >(collection: string, slug: string, opts?: { render?: true }): Promise<DTOJson<CollectionEntryWithRenderedDataDTO<T>>>;

  getCollectionEntryBySlug(
    collection: string,
    slug: string,
    opts: { render: false }
  ): Promise<DTOJson<CollectionEntryWithDataDTO>>;

  getCollectionEntryBySlug<
    T extends Record<string, any> = Record<string, any>
  >(
    collection: string,
    slug: string,
    opts: { render: boolean }
  ): Promise<DTOJson<CollectionEntryWithRenderedDataDTO<T>> | DTOJson<CollectionEntryWithDataDTO>>;

  getCollectionEntries<
    T extends DTOJson<CollectionEntryWithMetadataDTO> = DTOJson<CollectionEntryWithMetadataDTO>
  >(collection: string, opts?: PaginatedQueryOpts): PaginatedQueryClient<T>;

  createCollectionEntry<
    T extends Record<string, any> = Record<string, any>
  >(
    collection: string,
    entry: DTOPayload<CreateUpdateCollectionEntryDTO<T>>,
    opts?: { createdAt?: string | number }
  ): Promise<DTOJson<CreateCollectionEntryResponseDTO>>;

  updateCollectionEntry<
    T extends Record<string, any> = Record<string, any>
  >(
    collection: string,
    entryId: string,
    entry: DTOPayload<CreateUpdateCollectionEntryDTO<T>>
  ): Promise<DTOJson<UpdateCollectionEntryResponseDTO>>;

  deleteCollectionEntry(
    collection: string,
    entryId: string
  ): Promise<DTOJson<DeleteCollectionEntryResponseDTO>>;

  getCollectionEntriesData<T extends Record<string, any> = Record<string, any>>(
    entries: DTOPayload<CollectionEntryDTO>[]
  ): Promise<DTOJson<CollectionEntryWithRenderedDataDTO<T>>[]>;

  // Collection Entry Drafts
  getCollectionEntryDrafts(
    collection: string,
    opts?: PaginatedQueryOpts
  ): PaginatedQueryClient<DTOJson<CollectionEntryDraftListDTO['drafts'][number]>>;

  getCollectionEntryDraft(
    collection: string,
    draftId: string
  ): Promise<DTOJson<CollectionEntryDraftWithDataDTO>>;

  createCollectionEntryDraft<
    T extends Record<string, any> = Record<string, any>
  >(
    collection: string,
    draft: DTOPayload<CreateUpdateCollectionEntryDraftDTO<T>>,
    opts?: { entry?: string }
  ): Promise<DTOJson<CreateCollectionEntryDraftResponseDTO>>;

  updateCollectionEntryDraft<
    T extends Record<string, any> = Record<string, any>
  >(
    collection: string,
    draftId: string,
    draft: DTOPayload<CreateUpdateCollectionEntryDraftDTO<T>>
  ): Promise<DTOJson<UpdateCollectionEntryDraftResponseDTO>>;

  deleteCollectionEntryDraft(
    collection: string,
    draftId: string
  ): Promise<DTOJson<DeleteCollectionEntryDraftResponseDTO>>;

  // Media
  getMediaList(opts?: PaginatedQueryOpts): PaginatedQueryClient<DTOJson<MediaWithUrlsDTO>>;
  getMediaConfig(): Promise<DTOJson<MediaConfigDTO>>;
  getMediaSettings(): Promise<DTOJson<MediaSettingsDTO>>;
  updateMediaSettings(
    settings: DTOPayload<UpdateMediaSettingsDTO>
  ): Promise<DTOJson<UpdateMediaSettingsResponseDTO>>;
  getMedia(mediaId: string): Promise<DTOJson<MediaWithUrlsDTO>>;
  uploadMedia(media: DTOPayload<UploadMediaDTO>): Promise<DTOJson<UploadMediaResponseDTO>>;
  confirmMediaUpload(
    upload: DTOPayload<ConfirmMediaUploadDTO>
  ): Promise<DTOJson<ConfirmMediaUploadResponseDTO>>;

  deleteMedia(mediaId: string): Promise<DTOJson<DeleteMediaResponseDTO>>;

  // Websites
  getWebsites(opts?: PaginatedQueryOpts): PaginatedQueryClient<DTOJson<WebsiteDTO>>;
  getWebsite(websiteId: string): Promise<DTOJson<WebsiteDTO>>;
  createWebsite(
    website: DTOPayload<CreateUpdateWebsiteDTO>
  ): Promise<DTOJson<CreateWebsiteResponseDTO>>;

  updateWebsite(
    websiteId: string,
    website: DTOPayload<CreateUpdateWebsiteDTO>
  ): Promise<DTOJson<UpdateWebsiteResponseDTO>>;

  deleteWebsite(websiteId: string): Promise<DTOJson<DeleteWebsiteResponseDTO>>;

  // Accounts
  getAccounts(opts?: PaginatedQueryOpts): PaginatedQueryClient<DTOJson<UserDTO>>;

  /**
   * Fetches the authenticated principal. With API-key authentication this is
   * the key's synthetic principal, not the owning user account.
   */
  getCurrentPrincipal(): Promise<DTOJson<UserDTO>>;

  /**
   * Fetches an account by ID. Non-admin API keys cannot manage accounts.
   */
  getAccount(userId: string): Promise<DTOJson<UserDTO>>;
  /**
   * Creates an account. Requires admin authority.
   */
  createAccount(account: DTOPayload<CreateUserDTO>): Promise<DTOJson<CreateUserResponseDTO>>;

  /**
   * Updates a user account. Requires admin authority, or dashboard-session
   * authority for a user updating their own account. Non-admin API keys cannot
   * update user accounts.
   */
  updateAccount(
    userId: string,
    account: DTOPayload<UpdateUserDTO>
  ): Promise<DTOJson<UpdateUserResponseDTO>>;

  /**
   * Deletes an account. Requires admin authority.
   */
  deleteAccount(userId: string): Promise<DTOJson<DeleteUserResponseDTO>>;

  // API Keys

  /**
   * Lists API keys for an account. Non-admin API keys cannot manage account keys.
   */
  getApiKeys(
    userId: string,
    opts?: PaginatedQueryOpts
  ): PaginatedQueryClient<DTOJson<ApiKeyDTO>>;

  /**
   * Fetches an API key. Non-admin API keys cannot manage account keys.
   */
  getApiKey(userId: string, keyId: string): Promise<DTOJson<ApiKeyDTO>>;

  /**
   * Creates an API key. Non-admin API keys cannot manage account keys.
   */
  createApiKey(
    userId: string,
    apiKey: DTOPayload<CreateUpdateApiKeyDTO>
  ): Promise<DTOJson<CreateApiKeyResponseDTO>>;

  /**
   * Updates an API key. Non-admin API keys cannot manage account keys.
   */
  updateApiKey(
    userId: string,
    keyId: string,
    apiKey: DTOPayload<CreateUpdateApiKeyDTO>
  ): Promise<DTOJson<UpdateApiKeyResponseDTO>>;

  /**
   * Resets an API key secret. Non-admin API keys cannot manage account keys.
   *
   * The server replaces the stored secret before responding and reset is not
   * idempotent. Preserve independent authorized recovery access before rotating
   * a key used by an integration; if the response is lost, the old secret is no
   * longer valid and another authorized reset is required.
   */
  resetApiKey(userId: string, keyId: string): Promise<DTOJson<ResetApiKeyResponseDTO>>;

  /**
   * Deletes an API key. Non-admin API keys cannot manage account keys.
   */
  deleteApiKey(userId: string, keyId: string): Promise<DTOJson<DeleteApiKeyResponseDTO>>;
}
