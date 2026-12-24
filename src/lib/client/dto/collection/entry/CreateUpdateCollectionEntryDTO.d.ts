import DTO from '../../DTO';

export default class CreateUpdateCollectionEntryDTO<
  T extends Record<string, any> = Record<string, string>
> extends DTO {
  data: T;

  constructor(data: T);

  static fromJSON<U extends Record<string, any> = Record<string, string>>(
    json: any
  ): CreateUpdateCollectionEntryDTO<U>;

  clone(): CreateUpdateCollectionEntryDTO<T>;
  toJSON(): {
    data: T
  };
}
