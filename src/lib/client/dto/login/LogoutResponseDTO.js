import DTO from '../DTO.js';

export default class LogoutResponseDTO extends DTO {
  #redirect;

  /**
   * @param {string} redirect
   */
  constructor(redirect) {
    super();
    this.#redirect = this.validator(redirect, 'redirect').required().string().getValue();
  }

  get redirect() {
    return this.#redirect;
  }

  clone() {
    return new LogoutResponseDTO(this.redirect);
  }

  static fromJSON(json) {
    return new LogoutResponseDTO(json.redirect);
  }

  toJSON() {
    return {
      redirect: this.redirect
    };
  }
}
