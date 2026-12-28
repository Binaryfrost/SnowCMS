import DTO from '../DTO.js';
import MediaFilterDTO from './MediaFilterDTO.js';

export default class MediaSettingsDTO extends DTO {
  #websiteId;
  #mediaFilter;

  /**
   * @param {string} websiteId
   * @param {import('./MediaFilterDTO').default | { type: 'allow' | 'block', mimeTypes: string[] } | null} mediaFilter
   */
  constructor(websiteId, mediaFilter) {
    super();
    this.#websiteId = this.validator(websiteId, 'websiteId').required().string().getValue();
    this.mediaFilter = mediaFilter;
  }

  get websiteId() {
    return this.#websiteId;
  }

  get mediaFilter() {
    return this.#mediaFilter;
  }

  set mediaFilter(mediaFilter) {
    if (mediaFilter === null || mediaFilter === undefined) {
      this.#mediaFilter = null;
      return;
    }

    if (mediaFilter instanceof MediaFilterDTO) {
      this.#mediaFilter = mediaFilter.clone();
      return;
    }

    this.validator(mediaFilter, 'mediaFilter').required().object().getValue();
    this.#mediaFilter = MediaFilterDTO.fromJSON(mediaFilter);
  }

  clone() {
    return new MediaSettingsDTO(this.websiteId, this.mediaFilter);
  }

  static fromJSON(json) {
    return new MediaSettingsDTO(json.websiteId, json.mediaFilter);
  }

  toJSON() {
    return {
      websiteId: this.websiteId,
      mediaFilter: this.mediaFilter ? this.mediaFilter.toJSON() : null
    };
  }
}
