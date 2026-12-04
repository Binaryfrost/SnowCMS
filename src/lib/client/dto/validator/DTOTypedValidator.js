/**
 * @template T
 */
export default class DTOTypedValidator {
  #required;
  #value;
  #name;

  /**
   * @param {import('./DTOValidator').default} validator
   * @param {boolean} skipValidation Whether to skip validation. The subclass must implement validation if true. Defaults to false.
   */
  constructor(validator, skipValidation = false) {
    this.#required = validator.isRequired();
    this.#value = validator.getValue();
    this.#name = validator.getName();

    if (!skipValidation) {
      this.validate();
    }
  }

  getName() {
    return this.#name;
  }

  // TODO: Figure out way to add null to type if not required
  /** @returns {T} */
  getValue() {
    return this.#value;
  }

  isRequired() {
    return this.#required;
  }

  isNullAndNotRequired() {
    return !this.isRequired() && (this.getValue() === null || this.getValue() === undefined);
  }

  /** @abstract */
  validate() {}
}
