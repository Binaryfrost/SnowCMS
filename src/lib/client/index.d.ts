import type { PaginatedQueryClient, PaginatedQueryOpts } from './PaginatedQueryClient';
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

export default class SnowCMSClient {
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
    T extends CollectionEntryWithRenderedDataDTO = CollectionEntryWithRenderedDataDTO
  >(collection: string, entry: string, opts?: { render?: true }): Promise<T>;

  getCollectionEntry(
    collection: string,
    entry: string,
    opts: { render: false }
  ): Promise<DTOJson<CollectionEntryWithDataDTO>>;

  getCollectionEntry(
    collection: string,
    entry: string,
    opts: { render: boolean }
  ): Promise<DTOJson<CollectionEntryWithRenderedDataDTO> | DTOJson<CollectionEntryWithDataDTO>>;

  getCollectionEntryBySlug<
    T extends CollectionEntryWithRenderedDataDTO = CollectionEntryWithRenderedDataDTO
  >(collection: string, slug: string, opts?: { render?: true }): Promise<T>;

  getCollectionEntryBySlug(
    collection: string,
    slug: string,
    opts: { render: false }
  ): Promise<DTOJson<CollectionEntryWithDataDTO>>;

  getCollectionEntryBySlug(
    collection: string,
    slug: string,
    opts: { render: boolean }
  ): Promise<DTOJson<CollectionEntryWithRenderedDataDTO> | DTOJson<CollectionEntryWithDataDTO>>;

  getCollectionEntries<
    T extends CollectionEntryWithMetadataDTO = CollectionEntryWithMetadataDTO
  >(collection: string, opts?: PaginatedQueryOpts): PaginatedQueryClient<T>;

  createCollectionEntry(
    collection: string,
    entry: DTOPayload<CreateUpdateCollectionEntryDTO>,
    opts?: { createdAt?: string | number }
  ): Promise<DTOJson<CreateCollectionEntryResponseDTO>>;

  updateCollectionEntry(
    collection: string,
    entryId: string,
    entry: DTOPayload<CreateUpdateCollectionEntryDTO>
  ): Promise<DTOJson<UpdateCollectionEntryResponseDTO>>;

  deleteCollectionEntry(
    collection: string,
    entryId: string
  ): Promise<DTOJson<DeleteCollectionEntryResponseDTO>>;

  getCollectionEntriesData(
    entries: CollectionEntryDTO[]
  ): Promise<CollectionEntryWithRenderedDataDTO[]>;

  // Collection Entry Drafts
  getCollectionEntryDrafts(
    collection: string,
    opts?: PaginatedQueryOpts
  ): PaginatedQueryClient<DTOJson<CollectionEntryDraftListDTO['drafts'][number]>>;

  getCollectionEntryDraft(
    collection: string,
    draftId: string
  ): Promise<DTOJson<CollectionEntryDraftWithDataDTO>>;

  createCollectionEntryDraft(
    collection: string,
    draft: DTOPayload<CreateUpdateCollectionEntryDraftDTO>,
    opts?: { entry?: string }
  ): Promise<DTOJson<CreateCollectionEntryDraftResponseDTO>>;

  updateCollectionEntryDraft(
    collection: string,
    draftId: string,
    draft: DTOPayload<CreateUpdateCollectionEntryDraftDTO>
  ): Promise<DTOJson<UpdateCollectionEntryDraftResponseDTO>>;

  deleteCollectionEntryDraft(
    collection: string,
    draftId: string
  ): Promise<DTOJson<DeleteCollectionEntryDraftResponseDTO>>;

  // Media
  getMediaList(opts?: PaginatedQueryOpts): PaginatedQueryClient<DTOJson<MediaWithUrlsDTO>>;
  getMediaConfig(): Promise<DTOJson<MediaConfigDTO>>;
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
  getCurrentAccount(): Promise<DTOJson<UserDTO>>;
  getAccount(userId: string): Promise<DTOJson<UserDTO>>;
  createAccount(account: DTOPayload<CreateUserDTO>): Promise<DTOJson<CreateUserResponseDTO>>;
  updateAccount(
    userId: string,
    account: DTOPayload<UpdateUserDTO>
  ): Promise<DTOJson<UpdateUserResponseDTO>>;

  deleteAccount(userId: string): Promise<DTOJson<DeleteUserResponseDTO>>;

  // API Keys
  getApiKeys(userId: string, opts?: PaginatedQueryOpts): PaginatedQueryClient<DTOJson<ApiKeyDTO>>;
  getApiKey(userId: string, keyId: string): Promise<DTOJson<ApiKeyDTO>>;
  createApiKey(
    userId: string,
    apiKey: DTOPayload<CreateUpdateApiKeyDTO>
  ): Promise<DTOJson<CreateApiKeyResponseDTO>>;

  updateApiKey(
    userId: string,
    keyId: string,
    apiKey: DTOPayload<CreateUpdateApiKeyDTO>
  ): Promise<DTOJson<UpdateApiKeyResponseDTO>>;

  resetApiKey(userId: string, keyId: string): Promise<DTOJson<ResetApiKeyResponseDTO>>;
  deleteApiKey(userId: string, keyId: string): Promise<DTOJson<DeleteApiKeyResponseDTO>>;
}
