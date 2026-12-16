import DTO from '../../DTO';
import type CollectionInputDTO from './CollectionInputDTO';

export default class CollectionInputListDTO extends DTO {
  readonly inputs: CollectionInputDTO[];

  constructor(inputs: CollectionInputDTO[]);

  static fromJSON(json: any): CollectionInputListDTO;
  clone(): CollectionInputListDTO;
  toJSON(): {
    inputs: ReturnType<CollectionInputDTO['toJSON']>[]
  };
}
