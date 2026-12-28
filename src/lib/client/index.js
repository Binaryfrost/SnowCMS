import BaseClient from './BaseClient.js';
import { PaginatedQueryClient } from './PaginatedQueryClient.js';
import {
  ApiKeyDTO,
  ApiKeyListDTO,
  CollectionDTO,
  CollectionEntryDraftListDTO,
  CollectionEntryDraftWithDataDTO,
  CollectionEntryListDTO,
  CollectionEntryWithDataDTO,
  CollectionEntryWithRenderedDataDTO,
  CollectionInputListDTO,
  CollectionListDTO,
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
  MediaListDTO,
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
  UserListDTO,
  WebsiteDTO,
  WebsiteListDTO
} from './dto/index.js';

const seg = (value) => encodeURIComponent(value);

function parseDto(DTOClass, json) {
  return DTOClass.fromJSON(json).toJSON();
}

function serializeDto(DTOClass, value) {
  return DTOClass.fromJSON(value).toJSON();
}

export default class SnowCMSClient extends BaseClient {
  #websiteId;

  constructor(url, websiteId, apiKey) {
    super(url, apiKey);
    this.#websiteId = websiteId;
  }

  #websitePath(path) {
    return `/api/websites/${this.#websiteId}${path}`;
  }

  async #websiteRequest(path, opts = {}) {
    const { method = 'GET', ...rest } = opts;
    return this.request(method, this.#websitePath(path), rest);
  }

  // System

  async healthcheck() {
    const raw = await this.request('GET', '/api/healthcheck');
    return { status: raw.status };
  }

  async getTimezones() {
    const raw = await this.request('GET', '/api/config/timezones');
    return parseDto(TimezonesResponseDTO, raw);
  }

  async checkUrl(url) {
    const raw = await this.request('POST', '/api/security/ssrf/check-url', {
      body: { url }
    });
    return parseDto(SafeUrlResultDTO, raw);
  }

  // Collections

  getCollections(opts) {
    return new PaginatedQueryClient(
      this,
      this.#websitePath('/collections'),
      opts,
      'collections',
      CollectionListDTO
    );
  }

  async getCollection(collection) {
    const raw = await this.#websiteRequest(`/collections/${seg(collection)}`);
    return parseDto(CollectionDTO, raw);
  }

  async createCollection(collection) {
    const body = serializeDto(CreateCollectionDTO, collection);
    const raw = await this.#websiteRequest('/collections', {
      method: 'POST',
      body
    });
    return parseDto(CreateCollectionResponseDTO, raw);
  }

  async updateCollection(collectionId, collection) {
    const body = serializeDto(UpdateCollectionDTO, collection);
    const raw = await this.#websiteRequest(`/collections/${seg(collectionId)}`, {
      method: 'PUT',
      body
    });
    return parseDto(UpdateCollectionResponseDTO, raw);
  }

  async deleteCollection(collectionId) {
    const raw = await this.#websiteRequest(`/collections/${seg(collectionId)}`, {
      method: 'DELETE'
    });
    return parseDto(DeleteCollectionResponseDTO, raw);
  }

  // Collection Inputs

  async getCollectionInputs(collectionId) {
    const path = `/collections/${seg(collectionId)}/inputs`;
    const raw = await this.#websiteRequest(path);
    return parseDto(CollectionInputListDTO, raw).inputs;
  }

  async createCollectionInput(collectionId, input) {
    const body = serializeDto(CreateUpdateCollectionInputDTO, input);
    const raw = await this.#websiteRequest(`/collections/${seg(collectionId)}/inputs`, {
      method: 'POST',
      body
    });
    return parseDto(CreateCollectionInputResponseDTO, raw);
  }

  async updateCollectionInput(collectionId, inputId, input) {
    const body = serializeDto(CreateUpdateCollectionInputDTO, input);
    const raw = await this.#websiteRequest(
      `/collections/${seg(collectionId)}/inputs/${seg(inputId)}`,
      {
        method: 'PUT',
        body
      }
    );
    return parseDto(UpdateCollectionInputResponseDTO, raw);
  }

  async reorderCollectionInput(collectionId, inputId, order) {
    const value = typeof order === 'number' ? { order } : order;
    const body = serializeDto(ReorderCollectionInputDTO, value);
    const raw = await this.#websiteRequest(
      `/collections/${seg(collectionId)}/inputs/${seg(inputId)}/order`,
      {
        method: 'PATCH',
        body
      }
    );
    return parseDto(ReorderCollectionInputResponseDTO, raw);
  }

  async deleteCollectionInput(collectionId, inputId) {
    const raw = await this.#websiteRequest(
      `/collections/${seg(collectionId)}/inputs/${seg(inputId)}`,
      { method: 'DELETE' }
    );
    return parseDto(DeleteCollectionInputResponseDTO, raw);
  }

  // Collection Entries

  async getCollectionEntry(collection, entry, opts) {
    const render = opts?.render !== false;
    const raw = await this.#websiteRequest(
      `/collections/${seg(collection)}/entries/${seg(entry)}`,
      { query: { render: render ? 'true' : 'false' } }
    );
    const DTOClass = render
      ? CollectionEntryWithRenderedDataDTO
      : CollectionEntryWithDataDTO;
    return parseDto(DTOClass, raw);
  }

  async getCollectionEntryBySlug(collection, slug, opts) {
    const render = opts?.render !== false;
    const raw = await this.#websiteRequest(
      `/collections/${seg(collection)}/entries/slug/${seg(slug)}`,
      { query: { render: render ? 'true' : 'false' } }
    );
    const DTOClass = render
      ? CollectionEntryWithRenderedDataDTO
      : CollectionEntryWithDataDTO;
    return parseDto(DTOClass, raw);
  }

  getCollectionEntries(collection, opts) {
    return new PaginatedQueryClient(
      this,
      this.#websitePath(`/collections/${seg(collection)}/entries`),
      opts,
      'entries',
      CollectionEntryListDTO
    );
  }

  async createCollectionEntry(collection, entry, opts) {
    const body = serializeDto(CreateUpdateCollectionEntryDTO, entry);
    const query = opts?.createdAt !== undefined
      ? { createdAt: opts.createdAt }
      : undefined;
    const raw = await this.#websiteRequest(
      `/collections/${seg(collection)}/entries`,
      {
        method: 'POST',
        query,
        body
      }
    );
    return parseDto(CreateCollectionEntryResponseDTO, raw);
  }

  async updateCollectionEntry(collection, entryId, entry) {
    const body = serializeDto(CreateUpdateCollectionEntryDTO, entry);
    const raw = await this.#websiteRequest(
      `/collections/${seg(collection)}/entries/${seg(entryId)}`,
      {
        method: 'PATCH',
        body
      }
    );
    return parseDto(UpdateCollectionEntryResponseDTO, raw);
  }

  async deleteCollectionEntry(collection, entryId) {
    const raw = await this.#websiteRequest(
      `/collections/${seg(collection)}/entries/${seg(entryId)}`,
      { method: 'DELETE' }
    );
    return parseDto(DeleteCollectionEntryResponseDTO, raw);
  }

  async getCollectionEntriesData(entries) {
    if (entries.length === 0) return [];

    return Promise.all(
      entries.map((entry) => this.getCollectionEntry(entry.collectionId, entry.id))
    );
  }

  // Collection Entry Drafts

  getCollectionEntryDrafts(collection, opts) {
    return new PaginatedQueryClient(
      this,
      this.#websitePath(`/collections/${seg(collection)}/drafts`),
      opts,
      'drafts',
      CollectionEntryDraftListDTO
    );
  }

  async getCollectionEntryDraft(collection, draftId) {
    const raw = await this.#websiteRequest(
      `/collections/${seg(collection)}/drafts/${seg(draftId)}`
    );
    return parseDto(CollectionEntryDraftWithDataDTO, raw);
  }

  async createCollectionEntryDraft(collection, draft, opts) {
    const body = serializeDto(CreateUpdateCollectionEntryDraftDTO, draft);
    const query = opts?.entry !== undefined ? { entry: opts.entry } : undefined;
    const raw = await this.#websiteRequest(
      `/collections/${seg(collection)}/drafts`,
      {
        method: 'POST',
        query,
        body
      }
    );
    return parseDto(CreateCollectionEntryDraftResponseDTO, raw);
  }

  async updateCollectionEntryDraft(collection, draftId, draft) {
    const body = serializeDto(CreateUpdateCollectionEntryDraftDTO, draft);
    const raw = await this.#websiteRequest(
      `/collections/${seg(collection)}/drafts/${seg(draftId)}`,
      {
        method: 'PUT',
        body
      }
    );
    return parseDto(UpdateCollectionEntryDraftResponseDTO, raw);
  }

  async deleteCollectionEntryDraft(collection, draftId) {
    const raw = await this.#websiteRequest(
      `/collections/${seg(collection)}/drafts/${seg(draftId)}`,
      { method: 'DELETE' }
    );
    return parseDto(DeleteCollectionEntryDraftResponseDTO, raw);
  }

  // Media

  getMediaList(opts) {
    return new PaginatedQueryClient(
      this,
      this.#websitePath('/media'),
      opts,
      'media',
      MediaListDTO
    );
  }

  async getMediaConfig() {
    const raw = await this.#websiteRequest('/media/config');
    return parseDto(MediaConfigDTO, raw);
  }

  async getMediaSettings() {
    const raw = await this.#websiteRequest('/media/settings');
    return parseDto(MediaSettingsDTO, raw);
  }

  async updateMediaSettings(settings) {
    const body = serializeDto(UpdateMediaSettingsDTO, settings);
    const raw = await this.#websiteRequest('/media/settings', {
      method: 'PUT',
      body
    });
    return parseDto(UpdateMediaSettingsResponseDTO, raw);
  }

  async getMedia(mediaId) {
    const raw = await this.#websiteRequest(`/media/${seg(mediaId)}`);
    return parseDto(MediaWithUrlsDTO, raw);
  }

  async uploadMedia(media) {
    const body = serializeDto(UploadMediaDTO, media);
    const raw = await this.#websiteRequest('/media/upload', {
      method: 'POST',
      body
    });
    return parseDto(UploadMediaResponseDTO, raw);
  }

  async confirmMediaUpload(upload) {
    const body = serializeDto(ConfirmMediaUploadDTO, upload);
    const raw = await this.#websiteRequest('/media/upload/confirm', {
      method: 'POST',
      body
    });
    return parseDto(ConfirmMediaUploadResponseDTO, raw);
  }

  async deleteMedia(mediaId) {
    const raw = await this.#websiteRequest(`/media/${seg(mediaId)}`, {
      method: 'DELETE'
    });
    return parseDto(DeleteMediaResponseDTO, raw);
  }

  // Websites

  getWebsites(opts) {
    return new PaginatedQueryClient(
      this,
      '/api/websites',
      opts,
      'websites',
      WebsiteListDTO
    );
  }

  async getWebsite(websiteId) {
    const raw = await this.request('GET', `/api/websites/${seg(websiteId)}`);
    return parseDto(WebsiteDTO, raw);
  }

  async createWebsite(website) {
    const body = serializeDto(CreateUpdateWebsiteDTO, website);
    const raw = await this.request('POST', '/api/websites', { body });
    return parseDto(CreateWebsiteResponseDTO, raw);
  }

  async updateWebsite(websiteId, website) {
    const body = serializeDto(CreateUpdateWebsiteDTO, website);
    const raw = await this.request('PUT', `/api/websites/${seg(websiteId)}`, { body });
    return parseDto(UpdateWebsiteResponseDTO, raw);
  }

  async deleteWebsite(websiteId) {
    const raw = await this.request('DELETE', `/api/websites/${seg(websiteId)}`);
    return parseDto(DeleteWebsiteResponseDTO, raw);
  }

  // Accounts

  getAccounts(opts) {
    return new PaginatedQueryClient(
      this,
      '/api/accounts',
      opts,
      'users',
      UserListDTO
    );
  }

  /**
   * Fetches the authenticated principal. With API-key authentication this is
   * the key's synthetic principal, not the owning user account.
   */
  async getCurrentPrincipal() {
    const raw = await this.request('GET', '/api/accounts/me');
    return parseDto(UserDTO, raw);
  }

  /**
   * Fetches an account by ID. Non-admin API keys cannot manage accounts.
   * @param {string} userId
   */
  async getAccount(userId) {
    const raw = await this.request('GET', `/api/accounts/${seg(userId)}`);
    return parseDto(UserDTO, raw);
  }

  /**
   * Creates an account. Requires admin authority.
   * @param {object} account
   */
  async createAccount(account) {
    const body = serializeDto(CreateUserDTO, account);
    const raw = await this.request('POST', '/api/accounts', { body });
    return parseDto(CreateUserResponseDTO, raw);
  }

  /**
   * Updates a user account. Requires admin authority, or dashboard-session
   * authority for a user updating their own account. Non-admin API keys cannot
   * update user accounts.
   * @param {string} userId
   * @param {object} account
   */
  async updateAccount(userId, account) {
    const body = serializeDto(UpdateUserDTO, account);
    const raw = await this.request('PUT', `/api/accounts/${seg(userId)}`, { body });
    return parseDto(UpdateUserResponseDTO, raw);
  }

  /**
   * Deletes an account. Requires admin authority.
   * @param {string} userId
   */
  async deleteAccount(userId) {
    const raw = await this.request('DELETE', `/api/accounts/${seg(userId)}`);
    return parseDto(DeleteUserResponseDTO, raw);
  }

  // API Keys

  /**
   * Lists API keys for an account. Non-admin API keys cannot manage account keys.
   * @param {string} userId
   * @param {object} [opts]
   */
  getApiKeys(userId, opts) {
    return new PaginatedQueryClient(
      this,
      `/api/accounts/${seg(userId)}/keys`,
      opts,
      'apiKeys',
      ApiKeyListDTO
    );
  }

  /**
   * Fetches an API key. Non-admin API keys cannot manage account keys.
   * @param {string} userId
   * @param {string} keyId
   */
  async getApiKey(userId, keyId) {
    const raw = await this.request(
      'GET',
      `/api/accounts/${seg(userId)}/keys/${seg(keyId)}`
    );
    return parseDto(ApiKeyDTO, raw);
  }

  /**
   * Creates an API key. Non-admin API keys cannot manage account keys.
   * @param {string} userId
   * @param {object} apiKey
   */
  async createApiKey(userId, apiKey) {
    const body = serializeDto(CreateUpdateApiKeyDTO, apiKey);
    const raw = await this.request(
      'POST',
      `/api/accounts/${seg(userId)}/keys`,
      { body }
    );
    return parseDto(CreateApiKeyResponseDTO, raw);
  }

  /**
   * Updates an API key. Non-admin API keys cannot manage account keys.
   * @param {string} userId
   * @param {string} keyId
   * @param {object} apiKey
   */
  async updateApiKey(userId, keyId, apiKey) {
    const body = serializeDto(CreateUpdateApiKeyDTO, apiKey);
    const raw = await this.request(
      'PUT',
      `/api/accounts/${seg(userId)}/keys/${seg(keyId)}`,
      { body }
    );
    return parseDto(UpdateApiKeyResponseDTO, raw);
  }

  /**
   * Resets an API key secret. Non-admin API keys cannot manage account keys.
   *
   * The server replaces the stored secret before responding and reset is not
   * idempotent. Preserve independent authorized recovery access before rotating
   * a key used by an integration; if the response is lost, the old secret is no
   * longer valid and another authorized reset is required.
   * @param {string} userId
   * @param {string} keyId
   */
  async resetApiKey(userId, keyId) {
    const raw = await this.request(
      'POST',
      `/api/accounts/${seg(userId)}/keys/${seg(keyId)}/reset`
    );
    return parseDto(ResetApiKeyResponseDTO, raw);
  }

  /**
   * Deletes an API key. Non-admin API keys cannot manage account keys.
   * @param {string} userId
   * @param {string} keyId
   */
  async deleteApiKey(userId, keyId) {
    const raw = await this.request(
      'DELETE',
      `/api/accounts/${seg(userId)}/keys/${seg(keyId)}`
    );
    return parseDto(DeleteApiKeyResponseDTO, raw);
  }
}

export * from './dto/index.js';
export { PaginatedQueryClient } from './PaginatedQueryClient.js';
