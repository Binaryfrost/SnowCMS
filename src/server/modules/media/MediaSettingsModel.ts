import Model from '../Model';

export type MediaFilterType = 'allow' | 'block';

export interface MediaFilter {
  type: MediaFilterType
  mimeTypes: string[]
}

export default class MediaSettingsModel extends Model {
  private websiteId: string;
  private mediaFilter: MediaFilter | null;

  constructor(websiteId: string, mediaFilter?: MediaFilter | null) {
    super();
    this.websiteId = websiteId;
    this.mediaFilter = mediaFilter ? {
      type: mediaFilter.type,
      mimeTypes: [...mediaFilter.mimeTypes]
    } : null;
  }

  getWebsiteId(): string {
    return this.websiteId;
  }

  getMediaFilter(): MediaFilter | null {
    return this.mediaFilter ? {
      type: this.mediaFilter.type,
      mimeTypes: [...this.mediaFilter.mimeTypes]
    } : null;
  }

  setMediaFilter(mediaFilter: MediaFilter | null): void {
    this.mediaFilter = mediaFilter ? {
      type: mediaFilter.type,
      mimeTypes: [...mediaFilter.mimeTypes]
    } : null;
  }
}
