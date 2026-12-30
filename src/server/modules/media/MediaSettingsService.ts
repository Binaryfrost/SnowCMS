import type { Knex } from 'knex';
import MediaFilterDTO from '@binaryfrost/snowcms-client/dto/media/MediaFilterDTO';
import MediaSettingsDTO from '@binaryfrost/snowcms-client/dto/media/MediaSettingsDTO';
import UpdateMediaSettingsDTO from '@binaryfrost/snowcms-client/dto/media/UpdateMediaSettingsDTO';
import { isMimeTypeAllowedByMediaFilter } from '../../../common/util';
import Service from '../Service';
import MediaSettingsModel from './MediaSettingsModel';
import MediaSettingsRepository from './MediaSettingsRepository';

export default class MediaSettingsService extends Service {
  private mediaSettingsRepo: MediaSettingsRepository;

  constructor(mediaSettingsRepo: MediaSettingsRepository) {
    super();
    this.mediaSettingsRepo = mediaSettingsRepo;
  }

  async getMediaSettings(websiteId: string): Promise<MediaSettingsDTO> {
    const settings = await this.mediaSettingsRepo.getMediaSettingsForWebsite(websiteId);
    const filter = settings?.getMediaFilter();

    return new MediaSettingsDTO(
      websiteId,
      filter ? new MediaFilterDTO(filter.type, filter.mimeTypes) : null
    );
  }

  async updateMediaSettings(websiteId: string, settings: UpdateMediaSettingsDTO): Promise<void> {
    const filter = settings.mediaFilter;
    const model = new MediaSettingsModel(
      websiteId,
      filter ? { type: filter.type, mimeTypes: filter.mimeTypes } : null
    );

    await this.mediaSettingsRepo.saveMediaSettings(model);
  }

  async isMimeTypeAllowed(websiteId: string, mimeType: string): Promise<boolean> {
    const settings = await this.mediaSettingsRepo.getMediaSettingsForWebsite(websiteId);
    return isMimeTypeAllowedByMediaFilter(mimeType, settings?.getMediaFilter());
  }

  async deleteMediaSettingsForWebsite(websiteId: string): Promise<void> {
    await this.mediaSettingsRepo.deleteMediaSettingsForWebsite(websiteId);
  }

  async deleteMediaSettingsForWebsiteInTransaction(
    trx: Knex.Transaction,
    websiteId: string
  ): Promise<void> {
    await this.mediaSettingsRepo.withTransaction(trx)
      .deleteMediaSettingsForWebsite(websiteId);
  }
}
