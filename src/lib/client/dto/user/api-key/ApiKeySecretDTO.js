import CreateResponseDTO from '../../CreateResponseDTO.js';

export default class ApiKeySecretDTO extends CreateResponseDTO {
  #key;

  /**
   * @param {string} message
   * @param {string} id
   * @param {string} key
   */
  constructor(message, id, key) {
    super(message, id);
    this.#key = this.validator(key, 'key').required().string().getValue();
  }

  get key() {
    return this.#key;
  }

  clone() {
    return new this.constructor(this.message, this.id, this.key);
  }

  static fromJSON(json) {
    return new this(json.message, json.id, json.key);
  }

  toJSON() {
    return {
      ...super.toJSON(),
      key: this.key
    };
  }
}
