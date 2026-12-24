import DTO from '../../DTO';

export default class CreateUpdateCollectionEntryDTO<T = Record<string, string>> extends DTO {
  data: T;

  constructor(data: T);

  static fromJSON<U = Record<string, string>>(json: any): CreateUpdateCollectionEntryDTO<U>;
  clone(): CreateUpdateCollectionEntryDTO<T>;
  toJSON(): {
    data: T
  };
}
