import DTO from '../DTO.js';

export default class LoginRequestDTO extends DTO {
  #email;
  #password;

  /**
   * @param {string} email
   * @param {string} password
   */
  constructor(email, password) {
    super();
    this.email = email;
    this.password = password;
  }

  get email() {
    return this.#email;
  }

  set email(email) {
    this.#email = this.validator(email, 'email').required().string().getValue();
  }

  get password() {
    return this.#password;
  }

  set password(password) {
    this.#password = this.validator(password, 'password').required().string().getValue();
  }

  clone() {
    return new LoginRequestDTO(this.email, this.password);
  }

  static fromJSON(json) {
    return new LoginRequestDTO(json.email, json.password);
  }

  toJSON() {
    return {
      email: this.email,
      password: this.password
    };
  }
}
