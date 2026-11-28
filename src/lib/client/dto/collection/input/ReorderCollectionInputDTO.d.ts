export default class ReorderCollectionInputDTO {
  get order(): number;
  set order(value: number);

  constructor(order: number);

  static fromJSON(json: any): ReorderCollectionInputDTO;
  clone(): ReorderCollectionInputDTO;
  toJSON(): {
    order: number
  };
}
