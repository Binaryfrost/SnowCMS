import ValidationError from '../errors/ValidationError.js';
import DTOTypedValidator from './DTOTypedValidator.js';

export default class DTOUnionValidator extends DTOTypedValidator {
  #consts;

  /**
   * @param {import('./DTOValidator').default} validator
   * @param {import('utility-types').Primitive[]} consts
   */
  constructor(validator, consts) {
    super(validator, true);
    this.#consts = consts;
    // We skip the superclass' validate() call to set #consts, so run it again now that it's set
    this.validate();
  }

  validate() {
    // We need to skip the superclass' validation so we can initialize this value first
    if (!(#consts in this) || !this.#consts) return;
    if (this.isNullAndNotRequired()) return;

    const value = this.getValue();
    if (!this.#consts.includes(value)) {
      throw ValidationError.withType(this.getName(), `union ${this.#consts.join(' | ')}`);
    }
  }
}
