import ValidationError from '../errors/ValidationError.js';
import DTOTypedValidator from './DTOTypedValidator.js';

export default class DTOUnionValidator extends DTOTypedValidator {
  #consts;

  /**
   * @param {import('./DTOValidator').default} validator
   * @param {import('utility-types').Primitive[]} consts
   */
  constructor(validator, consts) {
    super(validator);
    this.#consts = consts;
    // The superclass' validate() skips validation before #consts is set, so
    // run it again now that the allowed values are available.
    this.validate();
  }

  validate() {
    let consts;
    try {
      consts = this.#consts;
    } catch {
      // #consts has not been initialized yet (called from the super constructor)
      return;
    }

    if (!consts) return;
    if (this.isNullAndNotRequired()) return;

    const value = this.getValue();
    if (!consts.includes(value)) {
      throw ValidationError.withMessage(
        `${this.getName()} must be one of ${consts.join(' | ')}`
      );
    }
  }
}
