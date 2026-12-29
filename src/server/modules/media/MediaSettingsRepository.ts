import type { Knex } from 'knex';
import Repository from '../Repository';
import MediaSettingsModel, { MediaFilter } from './MediaSettingsModel';

export interface MediaSettingsTable {
  websiteId: string
  mediaFilter: MediaFilter | string | null
}

export default class MediaSettingsRepository extends Repository {
  constructor(db: Knex) {
    super(db, 'media_settings');
  }

  private parseMediaFilter(mediaFilter: MediaFilter | string | null): MediaFilter | null {
    if (!mediaFilter) return null;

    if (typeof mediaFilter === 'string') {
      try {
        return JSON.parse(mediaFilter);
      } catch {
        return null;
      }
    }

    return mediaFilter;
  }

  async getMediaSettingsForWebsite(websiteId: string): Promise<MediaSettingsModel | null> {
    const result = await this.db<MediaSettingsTable>(this.table)
      .select('websiteId', 'mediaFilter')
      .where({
        websiteId
      })
      .first();

    if (!result) return null;

    return new MediaSettingsModel(
      result.websiteId,
      this.parseMediaFilter(result.mediaFilter)
    );
  }

  async saveMediaSettings(settings: MediaSettingsModel): Promise<void> {
    const mediaFilter = settings.getMediaFilter();

    await this.db<MediaSettingsTable>(this.table)
      .insert({
        websiteId: settings.getWebsiteId(),
        mediaFilter: mediaFilter ? JSON.stringify(mediaFilter) as any : null
      })
      .onConflict('websiteId')
      .merge();
  }

  async deleteMediaSettingsForWebsite(websiteId: string): Promise<void> {
    await this.db<MediaSettingsTable>(this.table)
      .where({
        websiteId
      })
      .delete();
  }
}
