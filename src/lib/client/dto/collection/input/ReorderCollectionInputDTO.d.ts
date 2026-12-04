import DTO from '../../DTO';
export default class ReorderCollectionInputDTO extends DTO {
  get order(): number;
  set order(value: number);

  constructor(order: number);

  static fromJSON(json: any): ReorderCollectionInputDTO;
  clone(): ReorderCollectionInputDTO;
  toJSON(): {
    order: number
  };
}
