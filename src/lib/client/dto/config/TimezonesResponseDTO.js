import DTO from '../DTO.js';

export default class TimezonesResponseDTO extends DTO {
  #timezones;

  /**
   * @param {string[]} timezones
   */
  constructor(timezones) {
    super();
    this.#timezones = this.validator(timezones, 'timezones').required().array()
      .of((elem, name) => this.validator(elem, name).required().string())
      .getValue();
  }

  get timezones() {
    return this.#timezones;
  }

  clone() {
    return new TimezonesResponseDTO([...this.timezones]);
  }

  static fromJSON(json) {
    return new TimezonesResponseDTO(json.timezones);
  }

  toJSON() {
    return {
      timezones: this.timezones
    };
  }
}
