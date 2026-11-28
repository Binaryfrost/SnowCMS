import CreateResponseDTO from '../../CreateResponseDTO.js';

export default class CreateApiKeyResponseDTO extends CreateResponseDTO {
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
    return new CreateApiKeyResponseDTO(this.message, this.id, this.key);
  }

  static fromJSON(json) {
    return new CreateApiKeyResponseDTO(json.message, json.id, json.key);
  }

  toJSON() {
    return {
      ...super.toJSON(),
      key: this.key
    };
  }
}
