import DTO from '../../DTO.js';

export default class ReorderCollectionInputDTO extends DTO {
  #order;

  /**
   * @param {number} order
   */
  constructor(order) {
    super();
    this.order = order;
  }

  get order() {
    return this.#order;
  }

  set order(order) {
    this.#order = this.validator(order, 'order').required().integer().getValue();
  }

  clone() {
    return new ReorderCollectionInputDTO(this.order);
  }

  static fromJSON(json) {
    return new ReorderCollectionInputDTO(json.order);
  }

  toJSON() {
    return {
      order: this.order
    };
  }
}
