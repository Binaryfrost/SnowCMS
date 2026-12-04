import DTO from '../DTO.js';

export default class PasswordResetRequestDTO extends DTO {
  #email;

  /**
   * @param {string} email
   */
  constructor(email) {
    super();
    this.email = email;
  }

  get email() {
    return this.#email;
  }

  set email(email) {
    this.#email = this.validator(email, 'email').required().string().getValue();
  }

  clone() {
    return new PasswordResetRequestDTO(this.email);
  }

  static fromJSON(json) {
    return new PasswordResetRequestDTO(json.email);
  }

  toJSON() {
    return {
      email: this.email
    };
  }
}
