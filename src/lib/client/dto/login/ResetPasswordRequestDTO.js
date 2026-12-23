import DTO from '../DTO.js';

export default class ResetPasswordRequestDTO extends DTO {
  #password;

  /**
   * @param {string} password
   */
  constructor(password) {
    super();
    this.password = password;
  }

  get password() {
    return this.#password;
  }

  set password(password) {
    this.#password = this.validator(password, 'password').required().string().getValue();
  }

  clone() {
    return new ResetPasswordRequestDTO(this.password);
  }

  static fromJSON(json) {
    return new ResetPasswordRequestDTO(json.password);
  }

  toJSON() {
    return {
      password: this.password
    };
  }
}
