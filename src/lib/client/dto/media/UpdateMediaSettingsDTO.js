import DTO from '../DTO.js';
import MediaFilterDTO from './MediaFilterDTO.js';

export default class UpdateMediaSettingsDTO extends DTO {
  #mediaFilter;

  /**
   * @param {import('./MediaFilterDTO').default | { type: 'allow' | 'block', mimeTypes: string[] } | null} [mediaFilter]
   */
  constructor(mediaFilter) {
    super();
    this.mediaFilter = mediaFilter;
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
    return new UpdateMediaSettingsDTO(this.mediaFilter);
  }

  static fromJSON(json) {
    return new UpdateMediaSettingsDTO(json.mediaFilter);
  }

  toJSON() {
    return {
      mediaFilter: this.mediaFilter ? this.mediaFilter.toJSON() : null
    };
  }
}
