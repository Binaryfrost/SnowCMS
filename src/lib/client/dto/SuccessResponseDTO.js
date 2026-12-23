import DTO from './DTO.js';

export class SuccessResponseDTOBuilder {
  /** @param {string} message  */
  withMessage(message) {
    this.message = message;
    return this;
  }

  /** @param {string} id */
  withId(id) {
    this.id = id;
    return this;
  }

  /** @returns {SuccessResponseDTO} */
  build() {
    return new SuccessResponseDTO(this.message, this.id);
  }
}

/**
 * Base response DTO for operations that return a message and, optionally, an ID.
 */
export default class SuccessResponseDTO extends DTO {
  #message;
  #id;

  /**
   * @param {string} message
   * @param {string | null} [id]
   */
  constructor(message, id) {
    super();
    this.#message = this.validator(message, 'message').required().string().getValue();
    this.#id = this.validator(id, 'id').string().getValue();
  }

  get message() {
    return this.#message;
  }

  get id() {
    return this.#id;
  }

  clone() {
    return new this.constructor(this.message, this.id);
  }

  static fromJSON(json) {
    return new this(json.message, json.id);
  }

  toJSON() {
    const obj = {
      message: this.message
    };

    if (this.id) {
      obj.id = this.id;
    }

    return obj;
  }
}
