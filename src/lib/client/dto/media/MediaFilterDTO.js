import ValidationError from '../errors/ValidationError.js';
import DTO from '../DTO.js';

const FILTER_TYPES = ['allow', 'block'];
const MIME_REGEX = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/(?:\*|[a-z0-9][a-z0-9!#$&^_.+-]*)$/i;

export default class MediaFilterDTO extends DTO {
  #type;
  #mimeTypes;

  /**
   * @param {'allow' | 'block'} type
   * @param {string[]} mimeTypes
   */
  constructor(type, mimeTypes) {
    super();
    this.type = type;
    this.mimeTypes = mimeTypes;
  }

  get type() {
    return this.#type;
  }

  set type(type) {
    const value = this.validator(type, 'type').required().string().getValue();
    if (!FILTER_TYPES.includes(value)) {
      throw ValidationError.withMessage(`Provided value for type must be one of ${FILTER_TYPES.join(', ')}`);
    }

    this.#type = value;
  }

  get mimeTypes() {
    return [...this.#mimeTypes];
  }

  set mimeTypes(mimeTypes) {
    const value = this.validator(mimeTypes, 'mimeTypes').required().array().getValue();

    for (let i = 0; i < value.length; i++) {
      const mime = this.validator(value[i], `mimeTypes[${i}]`).required().string().getValue();
      if (!MIME_REGEX.test(mime)) {
        throw ValidationError.withMessage(
          `Provided value for mimeTypes[${i}] is not a valid mime type`
        );
      }
    }

    this.#mimeTypes = [...value];
  }

  clone() {
    return new MediaFilterDTO(this.type, this.mimeTypes);
  }

  static fromJSON(json) {
    return new MediaFilterDTO(json.type, json.mimeTypes);
  }

  toJSON() {
    return {
      type: this.type,
      mimeTypes: this.mimeTypes
    };
  }
}
